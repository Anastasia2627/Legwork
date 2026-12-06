import test from 'node:test';
import assert from 'node:assert/strict';
import {mailjetConfigured,sendMailjetEmail} from '../cloudflare/mailjet-client.js';
import {selectCloudflareMail} from '../cloudflare/brevo-client.js';
const env={MAILJET_API_KEY:'fixture-key',MAILJET_API_SECRET:'fixture-secret',MAILJET_SENDER_EMAIL:'sender@example.org'};
test('Mailjet is explicit opt-in only and incomplete credentials fail closed',()=>{
 assert.equal(mailjetConfigured(env),true);
 assert.equal(selectCloudflareMail(env),'disabled');
 assert.equal(selectCloudflareMail({...env,MAIL_PROVIDER:'mailjet'}),'mailjet');
 assert.equal(selectCloudflareMail({...env,MAIL_PROVIDER:'mailjet',MAILJET_API_SECRET:'',BREVO_API_KEY:'fixture',BREVO_SENDER_EMAIL:'sender@example.org'}),'disabled');
 assert.equal(selectCloudflareMail({...env,MAIL_PROVIDER:'brevo',BREVO_API_KEY:'fixture',BREVO_SENDER_EMAIL:'sender@example.org'}),'brevo');
});
const args={apiKey:env.MAILJET_API_KEY,apiSecret:env.MAILJET_API_SECRET,senderEmail:env.MAILJET_SENDER_EMAIL,to:'student@example.org',subject:'Verify account',text:'Use https://example.org/#/verify-email/test',idempotencyKey:'fixture-event'};
test('Mailjet HTTPS request uses basic auth, plain text, stable deduplication and disables tracking',async()=>{
 const calls=[];const fetchImpl=async(url,init)=>{calls.push({url,init});return {ok:true,json:async()=>({Messages:[{Status:'success',To:[{Email:args.to,MessageUUID:'fixture-receipt',MessageID:123}]}]})}};
 assert.deepEqual(await sendMailjetEmail({...args,fetchImpl}),{id:'fixture-receipt'});
 await sendMailjetEmail({...args,fetchImpl});
 assert.equal(calls[0].url,'https://api.mailjet.com/v3.1/send');
 assert.equal(calls[0].init.redirect,'error');
 assert.equal(calls[0].init.headers.Authorization,'Basic '+Buffer.from('fixture-key:fixture-secret').toString('base64'));
 const msg=JSON.parse(calls[0].init.body).Messages[0];
 assert.equal(msg.TextPart,args.text);assert.equal(msg.DeduplicateCampaign,true);assert.equal(msg.TrackClicks,'disabled');assert.equal(msg.TrackOpens,'disabled');
 assert.equal(msg.CustomCampaign,JSON.parse(calls[1].init.body).Messages[0].CustomCampaign);
});
test('Rejects HTTP failures, per-message errors and missing acceptance receipt',async()=>{
 await assert.rejects(sendMailjetEmail({...args,fetchImpl:async()=>({ok:false,status:403})}),/HTTP 403/);
 for(const body of [{Messages:[{Status:'error'}]},{Messages:[{Status:'success',To:[{Email:args.to}]}]},{Messages:[{Status:'success',To:[{Email:'wrong@example.org',MessageUUID:'uuid'}]}]}]){
  await assert.rejects(sendMailjetEmail({...args,fetchImpl:async()=>({ok:true,json:async()=>body})}),/no acceptance receipt/);
 }
});
