import crypto from 'node:crypto';
const email=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const credential=value=>typeof value==='string'&&value.length>0&&value.length<=512&&/^[A-Za-z0-9_-]+$/.test(value);
export function mailjetConfigured(env){
 return credential(env.MAILJET_API_KEY)&&credential(env.MAILJET_API_SECRET)&&email.test(String(env.MAILJET_SENDER_EMAIL||'').trim());
}
export async function sendMailjetEmail({apiKey,apiSecret,senderEmail,to,subject,text,idempotencyKey,fetchImpl=fetch}){
 if(!mailjetConfigured({MAILJET_API_KEY:apiKey,MAILJET_API_SECRET:apiSecret,MAILJET_SENDER_EMAIL:senderEmail})||typeof to!=='string'||!email.test(to)||typeof subject!=='string'||!subject.trim()||typeof text!=='string'||!text.trim()||typeof idempotencyKey!=='string'||!idempotencyKey)throw Error('Invalid email configuration or message');
 // The same logical message uses the same deduplicated campaign, never a shared campaign for different auth links.
 const reference='legwork-'+crypto.createHash('sha256').update(idempotencyKey).digest('hex');
 const response=await fetchImpl('https://api.mailjet.com/v3.1/send',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{Authorization:'Basic '+Buffer.from(apiKey+':'+apiSecret).toString('base64'),'Content-Type':'application/json','Accept':'application/json'},
  body:JSON.stringify({Messages:[{From:{Email:senderEmail.trim(),Name:'Legwork'},To:[{Email:to}],Subject:subject,TextPart:text,CustomID:reference,CustomCampaign:reference,DeduplicateCampaign:true,TrackOpens:'disabled',TrackClicks:'disabled'}]})
 });
 if(!response.ok)throw Error('Email provider rejected request (HTTP '+response.status+')');
 const receipt=await response.json().catch(()=>null),messages=receipt?.Messages;
 const message=Array.isArray(messages)&&messages.length===1?messages[0]:null;
 const recipient=Array.isArray(message?.To)&&message.To.length===1?message.To[0]:null;
 // Use UUID rather than numeric MessageID (provider IDs can exceed JS safe integer range).
 if(message?.Status!=='success'||recipient?.Email?.toLowerCase()!==to.toLowerCase()||typeof recipient?.MessageUUID!=='string'||!recipient.MessageUUID.trim())throw Error('Email provider returned no acceptance receipt');
 return {id:recipient.MessageUUID};
}
