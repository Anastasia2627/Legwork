// Playwright starts this once per invocation, not once per worker. Keeping
// allocation here (rather than in config evaluation) also makes --list read-only.
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const port=Number(process.env.PORT);
if(process.env.NODE_ENV!=='test'||!Number.isInteger(port)||port<1||port>65535||process.env.SITE_ORIGIN!=='http://127.0.0.1:'+port)
 throw Error('Browser test server requires NODE_ENV=test and an explicit IPv4 loopback origin');

const directory=mkdtempSync(join(tmpdir(),'legwork-browser-run-'));
process.once('exit',()=>{
 try{rmSync(directory,{recursive:true,force:true})}
 catch(error){console.error('Could not remove browser test fixture:',error.code||'cleanup error');process.exitCode=1}
});
// If the runner stops during imports, exit cleanly. Once server.js installs
// its own handlers, let those close the database and listener before exit.
const bootHandlers=new Map();
for(const signal of ['SIGTERM','SIGINT']){
 const bootAbort=()=>{if(process.listenerCount(signal)===0)process.exit(1)};
 bootHandlers.set(signal,bootAbort);process.once(signal,bootAbort);
}
// Do not read any developer .env or inherited provider credentials. All
// persistent data and uploads belong only to this freshly allocated directory.
for(const key of Object.keys(process.env))if(/^(STRIPE_|WAYFORPAY_|SMTP_|RESEND_|BREVO_|GMAIL_|MAIL_|DOTENV_)/i.test(key))delete process.env[key];
const dotenvPath=join(directory,'browser.env');
writeFileSync(dotenvPath,'',{flag:'wx',mode:0o600});
Object.assign(process.env,{
 DATABASE_PATH:join(directory,'school.sqlite'),MEDIA_UPLOAD_DIR:join(directory,'public-media'),
 DOTENV_CONFIG_PATH:dotenvPath,PAYMENT_PROVIDER:'disabled',SMTP_HOST:'',MAIL_TEST_OUTBOX_PATH:'',
 MARKETING_CAMPAIGNS_ENABLED:'false',TRUST_PROXY_HOPS:'0',SECURITY_AUDIT_RETENTION_DAYS:'180',
 DEPLOYMENT_STAGE:'node',PUBLIC_INDEXING_ENABLED:'false'
});
await import('../server.js');

// Seed playable examples only in the disposable browser database.
const {default:Database}=await import('better-sqlite3');
const fixtures=new Database(join(directory,'school.sqlite'),{fileMustExist:true});
try{
 const ready=fixtures.prepare("UPDATE lessons SET video_url=? WHERE title=? AND free=0 AND COALESCE(video_url,'')=''");
 ready.run('https://youtu.be/abcdefghijk','Knee Circle');
 ready.run('https://youtu.be/12345678901','Leg Wave');
}finally{
 fixtures.close();
}
for(const [signal,bootAbort] of bootHandlers)process.removeListener(signal,bootAbort);
