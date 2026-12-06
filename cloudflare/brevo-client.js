import crypto from 'node:crypto';
import {mailjetConfigured} from './mailjet-client.js';
const email=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
export function brevoConfigured(env){return typeof env.BREVO_API_KEY==='string'&&!!env.BREVO_API_KEY.trim()&&email.test(String(env.BREVO_SENDER_EMAIL||'').trim())}
export function selectCloudflareMail(env){
 const resend=!!(env.RESEND_API_KEY&&env.MAIL_FROM),brevo=brevoConfigured(env);
 if(env.MAIL_PROVIDER==='mailjet')return mailjetConfigured(env)?'mailjet':'disabled';
 if(env.MAIL_PROVIDER==='brevo')return brevo?'brevo':'disabled';
 if(env.MAIL_PROVIDER==='resend')return resend?'resend':'disabled';
 if(env.MAIL_PROVIDER&&env.MAIL_PROVIDER!=='auto')return 'disabled';
 return resend?'resend':brevo?'brevo':'disabled';
}
const keyFor=key=>{const hex=crypto.createHash('sha256').update(key).digest('hex');return hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-a'+hex.slice(17,20)+'-'+hex.slice(20,32)};
const escape=s=>s.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export async function sendBrevoEmail({apiKey,senderEmail,to,subject,text,idempotencyKey,fetchImpl=fetch}){
 if(!brevoConfigured({BREVO_API_KEY:apiKey,BREVO_SENDER_EMAIL:senderEmail})||!email.test(to)||typeof subject!=='string'||!subject.trim()||typeof text!=='string'||!text.trim()||typeof idempotencyKey!=='string'||!idempotencyKey)throw Error('Invalid email configuration or message');
 const response=await fetchImpl('https://api.brevo.com/v3/smtp/email',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'api-key':apiKey,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({sender:{name:'Legwork',email:senderEmail.trim()},to:[{email:to}],subject,textContent:text,htmlContent:'<div style="white-space:pre-wrap">'+escape(text)+'</div>',headers:{IdempotencyKey:keyFor(idempotencyKey)}})});
 if(!response.ok)throw Error('Email provider rejected request (HTTP '+response.status+')');
 const receipt=await response.json().catch(()=>null);
 if(typeof receipt?.messageId!=='string'||!receipt.messageId)throw Error('Email provider returned no delivery receipt');
 return {id:receipt.messageId};
}
