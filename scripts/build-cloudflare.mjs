/**
 * Build a Cloudflare-specific entrypoint from the tested Node.js application.
 *
 * This keeps Node and Cloudflare routes in sync without hand-maintaining two
 * large copies of the LEGWORK backend. Fails loudly if the upstream app shape
 * changes, so CI can block accidental deployment of incomplete code.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'cloudflare/generated');
fs.mkdirSync(output, { recursive: true });

const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const write = (name, body) => fs.writeFileSync(path.join(output, name), body);
function change(source, oldText, newText, label) {
  if (!source.includes(oldText)) throw new Error('Cloudflare build contract changed: ' + label);
  return source.replace(oldText, newText);
}

// Copy the shared factory without rewriting route bodies, SQL, or validation logic.
const source = read('server.js');
const sections = source.split(/^\/\/ @school-shared-(?:start|end)\s*$/m);
if (sections.length !== 3 || !sections[1].includes('function createSchoolApp(')) {
  throw new Error('Expected a single shared application factory in server.js');
}
const adapters = new Map([
  ['mailing.js', './mailing.js'],
  ['certificates.js', './certificates.js'],
  ['image-upload.js', '../image-upload.js']
]);
const shared = sections[1].replace(/(from\s+['"])\.\/lib\/([^'"]+)/g,
  (_, prefix, name) => prefix + (adapters.get(name) ?? '../../lib/' + name));
const app = `
import {registerCloudflareBackupRoutes} from '../portable-backup.js';
import {registerCloudflareRecoveryRoutes} from '../recovery.js';
${shared}

function registerMaintenance(app,db,options){
  registerCloudflareBackupRoutes(app,db,options);
  registerCloudflareRecoveryRoutes(app,db,options);
}

export function createCloudflareApp(db,env,ctx,smtpConnect){
const acceptRegistration=email=>env.DEPLOYMENT_STAGE!=='staging'||!env.LEGWORK_PREVIEW_HOST||
  email===String(env.GMAIL_STAGING_RECIPIENT||'').toLowerCase();
const {app,mail}=createSchoolApp({
  db,env,ctx,smtpConnect,dbPath:':durable-object:',registerMaintenance,acceptRegistration
});
registerHealthRoute(app,db);
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body' });
  console.error('Cloudflare API error:', err.code || err.name || 'unknown');
  res.status(500).json({ error: 'Internal server error' });
});
return { app, mail };
}
`;
write('app.js', app);

// Keep transport and background scheduling Worker-compatible. All
// verification/reset token checks and SQL logic stay intact.
let mail = read('lib/mailing.js');
mail = change(mail, "import fs from 'node:fs';\n", '', 'mail fs');
mail = change(mail, "import nodemailer from 'nodemailer';\n", '', 'mail nodemailer');
mail = change(mail, 'export function createMailService(app,db,{auth,hashPassword,cleanText}){',
  'export function createMailService(app,db,{auth,hashPassword,cleanText,env,ctx,smtpConnect}){', 'mail factory');
mail = change(mail,"from './resend-webhook.js'","from '../../lib/resend-webhook.js'",'Resend delivery tracking import');
mail = change(mail, " const campaignsEnabled=()=>process.env.MARKETING_CAMPAIGNS_ENABLED==='true';", " const campaignsEnabled=()=>env.MARKETING_CAMPAIGNS_ENABLED==='true';", 'marketing feature flag');
const testLine = " const inTest=process.env.NODE_ENV==='test'&&!!process.env.MAIL_TEST_OUTBOX_PATH;";
mail = change(mail, testLine, " const inTest=false;", 'mail test mode');
mail = change(mail, " const registrationOpen=process.env.NODE_ENV!=='production'||process.env.REGISTRATION_OPEN!=='false';",
  " const registrationOpen=env.DEPLOYMENT_STAGE==='staging'&&env.LEGWORK_PREVIEW_HOST?(enabled&&!!env.GMAIL_STAGING_RECIPIENT):(process.env.NODE_ENV!=='production'||process.env.REGISTRATION_OPEN!=='false');", 'runtime preview registration');
const smtpLine = " const smtp=!!(process.env.SMTP_HOST&&process.env.SMTP_FROM&&process.env.SMTP_PORT&&((process.env.SMTP_USER&&process.env.SMTP_PASSWORD)||process.env.SMTP_NO_AUTH==='true'));";
mail = change(mail, smtpLine, " const cloudMailProvider=selectCloudflareMail(env); const smtp=cloudMailProvider!=='disabled';", 'mail provider');
mail = change(mail, " const provider=inTest?'test':smtp?'smtp':'disabled';",
  " const provider=cloudMailProvider;", 'provider label');
const transportStart = mail.indexOf(' let transport=null;');
const transportEnd = mail.indexOf(' const from=', transportStart);
if (transportStart === -1 || transportEnd === -1) throw new Error('Cloudflare build contract changed: email transport');
mail = mail.slice(0, transportStart) + `
 const transport={
  async sendMail({to,subject,text,idempotencyKey}){
   if(env.DEPLOYMENT_STAGE==='staging'&&(!env.GMAIL_STAGING_RECIPIENT||to.toLowerCase()!==String(env.GMAIL_STAGING_RECIPIENT).toLowerCase()))throw Error('Staging email recipient is not permitted');
   if(cloudMailProvider==='gmail'){
    return sendGmailEmail({user:env.GMAIL_USER,appPassword:env.GMAIL_APP_PASSWORD,to,subject,text,idempotencyKey,connectImpl:smtpConnect});
   }
   if(cloudMailProvider==='brevo')return sendBrevoEmail({apiKey:env.BREVO_API_KEY,senderEmail:env.BREVO_SENDER_EMAIL,to,subject,text,idempotencyKey});
   return sendResendEmail({apiKey:env.RESEND_API_KEY,from:env.MAIL_FROM,to,subject,text,idempotencyKey});
  }
 };
` + mail.slice(transportEnd);
mail = change(mail, " const from=process.env.SMTP_FROM||'Legwork <test@legwork.example>';",
  " const from=env.MAIL_FROM||'Legwork <test@legwork.example>';", 'from address');
mail = change(mail,
  " const scheduleDispatch=()=>{\n  setImmediate(()=>{dispatch().catch(err=>console.error('Mail outbox worker:',err.code||'query error'))});\n };",
  " const scheduleDispatch=()=>{\n  ctx.waitUntil(Promise.resolve().then(()=>dispatch()).catch(err=>console.error('Mail outbox delivery:',err.code||'query error')));\n  ctx.waitUntil(ctx.storage.setAlarm(Date.now()+60_000));\n };",
  'mail dispatch scheduling');
const sendStart = mail.indexOf('     let receipt=null;');
const sendEnd = mail.indexOf('     const providerId=', sendStart);
if (sendStart === -1 || sendEnd === -1) throw new Error('Cloudflare build contract changed: Resend delivery receipt');
mail = mail.slice(0, sendStart) +
  "     const receipt=await transport.sendMail({from,to:item.recipient,subject,text,idempotencyKey:'legwork-'+crypto.createHash('sha256').update(base+':'+item.event_key).digest('hex')});\n" +
  mail.slice(sendEnd);
const workerStart = mail.indexOf(' if(enabled){const worker=setInterval(');
const workerEnd = mail.indexOf('\n', workerStart);
if (workerStart === -1 || workerEnd === -1) throw new Error('Cloudflare build contract changed: mail worker timer');
mail = mail.slice(0, workerStart) +
  " if(enabled)ctx.waitUntil(dispatch().catch(err=>console.error('Mail outbox startup:',err.code||'query error')));" +
  mail.slice(workerEnd);
write('mailing.js', "import {sendResendEmail} from '../resend-client.js';\nimport {sendBrevoEmail,selectCloudflareMail} from '../brevo-client.js';\nimport {sendGmailEmail} from '../gmail-client.js';\n"+mail);

// PDFKit already generates LEGWORK's certificate template. Replace only its
// Node filesystem font lookup with bundled font data for the Workers runtime.
let certificate = read('lib/certificates.js');
certificate = change(certificate, "import fs from 'node:fs';\n", '', 'certificate fs');
certificate = change(certificate, "import path from 'node:path';\n", '', 'certificate path');
const fontStart = certificate.indexOf('const fonts={');
const fontEnd = certificate.indexOf('\n};', fontStart);
if (fontStart === -1 || fontEnd === -1) throw new Error('Cloudflare build contract changed: fonts');
certificate = certificate.slice(0, fontStart) +
  "import latinFont from '@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff';\n" +
  "import cyrillicFont from '@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff';\n" +
  "const fonts={latin:Buffer.from(latinFont),cyrillic:Buffer.from(cyrillicFont)};" +
  certificate.slice(fontEnd + 3);
certificate = change(certificate,
  " if(!fs.existsSync(fonts.latin)||!fs.existsSync(fonts.cyrillic))throw Error('Noto Sans font dependencies missing');\n",
  '', 'certificate font availability');
write('certificates.js', certificate);
console.log('Cloudflare server, email and certificate adapters generated successfully.');
