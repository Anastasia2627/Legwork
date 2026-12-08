import crypto from 'node:crypto';

/**
 * Marketing preferences are per purpose, not one row per email.
 * An address may request a free lesson and separately opt into school news.
 * Subscriptions never create an account or automatically enroll a customer.
 */
export function registerMarketingRoutes(app,db,{auth,admin,mail}){
 const purposes=new Set(['newsletter','free-lesson','book']);
 const emailPattern=/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
 const randomToken=()=>crypto.randomBytes(32).toString('hex');
 const digest=t=>crypto.createHash('sha256').update(t).digest('hex');
 db.exec("CREATE TABLE IF NOT EXISTS marketing_signups(email TEXT NOT NULL,purpose TEXT NOT NULL CHECK(purpose IN ('newsletter','free-lesson','book')),consent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,unsubscribe_hash TEXT NOT NULL UNIQUE,unsubscribed_at TEXT,PRIMARY KEY(email,purpose))");
 db.exec("CREATE TABLE IF NOT EXISTS newsletter_campaigns(id INTEGER PRIMARY KEY,subject TEXT NOT NULL,body TEXT NOT NULL,lang TEXT NOT NULL CHECK(lang IN ('en','es')),status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','queued')),revision INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,created_by INTEGER NOT NULL REFERENCES users(id)); CREATE TABLE IF NOT EXISTS newsletter_campaign_recipients(campaign_id INTEGER NOT NULL REFERENCES newsletter_campaigns(id),email TEXT NOT NULL,consent_hash TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,event_key TEXT NOT NULL UNIQUE,PRIMARY KEY(campaign_id,email))");
 // Preserve old waiting-list data without reviving anyone who later unsubscribed.
 if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='email_waitlist'").get()){
  const insert=db.prepare('INSERT OR IGNORE INTO marketing_signups(email,purpose,consent_at,unsubscribe_hash) VALUES(?,?,?,?)');
  db.transaction(()=>{
   for(const row of db.prepare('SELECT email,purpose,consent_at FROM email_waitlist').all()){
    if(purposes.has(row.purpose)&&emailPattern.test(row.email))insert.run(row.email,row.purpose,row.consent_at,digest(randomToken()));
   }
  })();
 }
 const get=db.prepare('SELECT email,purpose,unsubscribed_at FROM marketing_signups WHERE email=? AND purpose=?');
 const put=db.prepare('INSERT INTO marketing_signups(email,purpose,consent_at,unsubscribe_hash,unsubscribed_at) VALUES(?,?,CURRENT_TIMESTAMP,?,NULL) ON CONFLICT(email,purpose) DO UPDATE SET consent_at=CURRENT_TIMESTAMP,unsubscribe_hash=excluded.unsubscribe_hash,unsubscribed_at=NULL');
 const origin=process.env.SITE_ORIGIN||'http://localhost:3000';
 app.post('/api/subscribe',(req,res)=>{
  const email=String(req.body?.email||'').trim().toLowerCase();
  const purpose=String(req.body?.purpose||'');
  if(email.length>254||!emailPattern.test(email)||!purposes.has(purpose)||req.body?.consent!==true)return res.status(400).json({error:'Valid email, subscription type and explicit consent are required'});
  const row=get.get(email,purpose);
  // Avoid repeated confirmation emails for the same consent; no data is disclosed.
  const fresh=!row||Boolean(row.unsubscribed_at);
  if(fresh){
   const token=randomToken(),hash=digest(token);
   db.transaction(()=>put.run(email,purpose,hash))();
   const purposeText=purpose==='newsletter'?'school news':purpose==='book'?'book updates':'free-lesson updates';
   const unsubscribeUrl=new URL('/#/unsubscribe/'+token,origin).toString();
   mail.notify(email,'marketing:consent:'+purpose+':'+hash,'Legwork · Subscription preference saved','You signed up to receive '+purposeText+' from Legwork.\n\nIf this was not you, or you no longer want these emails, unsubscribe here:\n'+unsubscribeUrl);
  }
  res.status(fresh?201:200).json({ok:true,delivery_enabled:mail.enabled,message:mail.enabled?'Your email preference was saved. Please check your inbox for a confirmation.':'Your request was saved. Outgoing emails will be available once the school configures its mail service.'});
 });
 app.post('/api/subscriptions/unsubscribe',(req,res)=>{
  const token=req.body?.token;
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return res.status(400).json({error:'Invalid unsubscribe link'});
  // Keep a non-personal tombstone to prevent an outdated migration from re-enabling consent.
  db.transaction(()=>{
   const hash=digest(token);
   db.prepare('UPDATE marketing_signups SET unsubscribed_at=CURRENT_TIMESTAMP WHERE unsubscribe_hash=? AND unsubscribed_at IS NULL').run(hash);
   const recipient=db.prepare('SELECT email,consent_hash FROM newsletter_campaign_recipients WHERE token_hash=?').get(hash);
   if(recipient)db.prepare("UPDATE marketing_signups SET unsubscribed_at=CURRENT_TIMESTAMP WHERE email=? AND purpose='newsletter' AND unsubscribe_hash=? AND unsubscribed_at IS NULL").run(recipient.email,recipient.consent_hash);
  })();
  res.json({ok:true,message:'If this subscription was active, it has now been cancelled.'});
 });
 // Account owners may withdraw only their own recorded consent, not re-subscribe here.
 const verifiedAddress=(req,res)=>{const u=db.prepare('SELECT email,email_verified_at FROM users WHERE id=?').get(req.user.id);if(!u?.email_verified_at){res.status(403).json({error:'Verify your email before managing subscriptions'});return null}return u.email};
 app.get('/api/account/email-preferences',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');const email=verifiedAddress(req,res);if(!email)return;
  res.json({entries:db.prepare('SELECT purpose,consent_at,unsubscribed_at FROM marketing_signups WHERE email=? ORDER BY purpose').all(email)});
 });
 app.post('/api/account/email-preferences/withdraw',auth,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');const email=verifiedAddress(req,res);if(!email)return;
  const purpose=req.body?.purpose;if(!purposes.has(purpose)||req.body?.confirm!==true)return res.status(400).json({error:'Confirm subscription withdrawal'});
  db.prepare('UPDATE marketing_signups SET unsubscribed_at=CURRENT_TIMESTAMP WHERE email=? AND purpose=? AND unsubscribed_at IS NULL').run(email,purpose);res.json({ok:true});
 });
 app.get('/api/admin/waitlist',auth,admin,(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.json({entries:db.prepare('SELECT email,purpose,consent_at FROM marketing_signups WHERE unsubscribed_at IS NULL ORDER BY consent_at DESC LIMIT 500').all()});
 });
 const audienceSql=" FROM marketing_signups m WHERE m.purpose='newsletter' AND m.unsubscribed_at IS NULL AND NOT EXISTS(SELECT 1 FROM email_suppressions s WHERE s.email=m.email)";
 const audience=()=>db.prepare('SELECT COUNT(*) n'+audienceSql).get().n;
 const campaignId=v=>Number.isSafeInteger(v)&&v>0;
 const noStore=res=>res.setHeader('Cache-Control','private, no-store');
 const campaignContent=b=>{
  if(typeof b.subject!=='string'||!b.subject.trim()||b.subject.length>140||/[\r\n\u0000]/.test(b.subject)||typeof b.body!=='string'||!b.body.trim()||b.body.length>6000||/\u0000/.test(b.body)||!['en','es'].includes(b.lang))return null;
  return {subject:b.subject.trim(),body:b.body.trim(),lang:b.lang};
 };
 const campaignStatus=id=>db.prepare("SELECT COALESCE(SUM(CASE WHEN o.status='pending' THEN 1 ELSE 0 END),0) pending,COALESCE(SUM(CASE WHEN o.status='sent' THEN 1 ELSE 0 END),0) accepted,COALESCE(SUM(CASE WHEN o.status='failed' THEN 1 ELSE 0 END),0) failed,COALESCE(SUM(CASE WHEN o.status='cancelled' THEN 1 ELSE 0 END),0) cancelled FROM newsletter_campaign_recipients r LEFT JOIN mail_outbox o ON o.event_key=r.event_key WHERE r.campaign_id=?").get(id);
 app.get('/api/admin/newsletter-campaigns',auth,admin,(req,res)=>{
  noStore(res);res.json({audience:audience(),mail_enabled:mail.enabled,campaigns_enabled:!!mail.campaignsEnabled?.(),max_recipients:100,campaigns:db.prepare("SELECT * FROM newsletter_campaigns ORDER BY id DESC LIMIT 50").all().map(c=>({...c,delivery:campaignStatus(c.id)}))});
 });
 app.post('/api/admin/newsletter-campaigns',auth,admin,(req,res)=>{
  if(!mail.campaignsEnabled?.())return res.status(409).json({error:'Marketing campaigns are paused'});
  noStore(res);const c=campaignContent(req.body||{});if(!c)return res.status(400).json({error:'Invalid subject, message or language'});
  const now=Date.now(),r=db.prepare('INSERT INTO newsletter_campaigns(subject,body,lang,created_at,updated_at,created_by) VALUES(?,?,?,?,?,?)').run(c.subject,c.body,c.lang,now,now,req.user.id);
  res.status(201).json({id:Number(r.lastInsertRowid)});
 });
 app.put('/api/admin/newsletter-campaigns/:id',auth,admin,(req,res)=>{
  if(!mail.campaignsEnabled?.())return res.status(409).json({error:'Marketing campaigns are paused'});
  noStore(res);const id=Number(req.params.id),b=req.body||{},c=campaignContent(b);
  if(!campaignId(id)||!c||!campaignId(b.expected_revision))return res.status(400).json({error:'Invalid campaign update'});
  const r=db.prepare("UPDATE newsletter_campaigns SET subject=?,body=?,lang=?,revision=revision+1,updated_at=? WHERE id=? AND status='draft' AND revision=?").run(c.subject,c.body,c.lang,Date.now(),id,b.expected_revision);
  if(!r.changes)return res.status(409).json({error:'Campaign changed or already queued'});
  res.json({ok:true});
 });
 app.post('/api/admin/newsletter-campaigns/:id/queue',auth,admin,(req,res)=>{
  noStore(res);const id=Number(req.params.id),b=req.body||{};
  if(!mail.campaignsEnabled?.())return res.status(409).json({error:'Marketing campaigns are paused'});
  if(!mail.enabled)return res.status(503).json({error:'Configure and verify email delivery first'});
  if(!campaignId(id)||!campaignId(b.expected_revision)||!campaignId(b.expected_count)||b.expected_count>100||b.confirm_send!==true)return res.status(400).json({error:'Confirm an exact audience of 1–100 newsletter subscribers'});
  try{
   const queued=db.transaction(()=>{
    const campaign=db.prepare("SELECT * FROM newsletter_campaigns WHERE id=? AND status='draft' AND revision=?").get(id,b.expected_revision);
    if(!campaign)throw Error('Campaign changed or already queued');
    const count=audience();
    if(count!==b.expected_count||count>100||count<1)throw Error('Audience changed. Review again before sending.');
    const recipients=db.prepare('SELECT m.email,m.unsubscribe_hash'+audienceSql+' ORDER BY m.email LIMIT 101').all();
    const insert=db.prepare('INSERT INTO newsletter_campaign_recipients(campaign_id,email,consent_hash,token_hash,event_key) VALUES(?,?,?,?,?)');
    for(const r of recipients){
     const token=randomToken(),event='newsletter:campaign:'+id+':'+digest(r.email),url=new URL('/#/unsubscribe/'+token,origin).toString();
     insert.run(id,r.email,r.unsubscribe_hash,digest(token),event);
     const footer=campaign.lang==='es'?'Recibes este mensaje porque te suscribiste a las noticias de Legwork. Cancelar suscripción:':'You received this message because you subscribed to Legwork news. Unsubscribe:';
     if(!mail.notify(r.email,event,campaign.subject,campaign.body+'\n\n'+footer+'\n'+url))throw Error('A recipient is no longer eligible. No campaign messages were queued.');
    }
    db.prepare("UPDATE newsletter_campaigns SET status='queued',revision=revision+1,updated_at=? WHERE id=?").run(Date.now(),id);
    return count;
   })();
   res.status(201).json({queued});
  }catch(e){res.status(409).json({error:e.message})}
 });
 app.get('/api/admin/marketing-stats',auth,admin,(req,res)=>{
  res.json({by_purpose:db.prepare("SELECT purpose,COUNT(*) AS active FROM marketing_signups WHERE unsubscribed_at IS NULL GROUP BY purpose").all()});
 });
}
