import crypto from 'node:crypto';
const mailbox=/^[A-Za-z0-9.!#$%&'*+/=?^_\x60{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,188}[A-Za-z0-9])?\.[A-Za-z]{2,63}$/;
const validAddress=value=>typeof value==='string'&&value.length<=254&&mailbox.test(value)&&!value.includes('..');
const password=value=>typeof value==='string'?value.replace(/ /g,''):'';
export function gmailConfigured(env){
 return validAddress(env.GMAIL_USER)&&/^[a-zA-Z]{16}$/.test(password(env.GMAIL_APP_PASSWORD));
}
const b64=value=>Buffer.from(value,'utf8').toString('base64');
function mime({user,to,subject,text,reference}){
 // Fold encoded words without splitting a UTF-8 character; no user-supplied raw headers.
 const chunks=[];let chunk='';
 for(const char of subject){if(Buffer.byteLength(chunk+char)>42){chunks.push(chunk);chunk=''}chunk+=char}
 if(chunk)chunks.push(chunk);
 const encoded=chunks.map(s=>'=?UTF-8?B?'+b64(s)+'?=').join('\r\n ');
 const body=b64(text).match(/.{1,76}/g)?.join('\r\n')||'';
 return ['From: Legwork <'+user+'>','To: <'+to+'>','Subject: '+encoded,'Date: '+new Date().toUTCString(),'Message-ID: <'+reference+'@'+user.split('@')[1]+'>','MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body].join('\r\n')+'\r\n.\r\n';
}
export async function sendGmailEmail({user,appPassword,to,subject,text,idempotencyKey,connectImpl,timeoutMs=20000}){
 if(!gmailConfigured({GMAIL_USER:user,GMAIL_APP_PASSWORD:appPassword})||!validAddress(to)||typeof subject!=='string'||!subject.trim()||subject.length>500||typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>128*1024||typeof idempotencyKey!=='string'||!idempotencyKey||typeof connectImpl!=='function')throw Error('Invalid Gmail configuration or message');
 const reference='legwork-'+crypto.createHash('sha256').update(idempotencyKey).digest('hex');
 const socket=connectImpl({hostname:'smtp.gmail.com',port:465},{secureTransport:'on',allowHalfOpen:false});
 // A single bounded deadline includes the TLS connection, authentication and DATA acceptance.
 let reader,writer,timer,finished=false;
 socket.closed?.catch(()=>{});
 const run=async()=>{
  await socket.opened;
  if(finished)throw Error('SMTP deadline exceeded');
  reader=socket.readable.getReader();writer=socket.writable.getWriter();
  const decoder=new TextDecoder(),encoder=new TextEncoder();let pending='';
  const line=async()=>{
   while(true){
    const end=pending.indexOf('\r\n');
    if(end>=0){if(end>4096)throw Error('Invalid SMTP response');const value=pending.slice(0,end);pending=pending.slice(end+2);return value}
    if(pending.length>4096)throw Error('Invalid SMTP response');
    const next=await reader.read();if(next.done)throw Error('SMTP connection closed');
    pending+=decoder.decode(next.value,{stream:true});if(pending.length>65536)throw Error('Invalid SMTP response');
   }
  };
  const reply=async(expected)=>{
   let code=null;const messages=[];
   for(let i=0;i<64;i++){
    const value=await line(),m=/^(\d{3})([ -])(.*)$/.exec(value);
    if(!m||(code!==null&&code!==m[1]))throw Error('Invalid SMTP response');
    code=m[1];messages.push(m[3]);
    if(m[2]===' '){
     if(!expected.includes(Number(code)))throw Error('SMTP request rejected (code '+code+')');
     return messages;
    }
   }
   throw Error('Invalid SMTP response');
  };
  const command=async(value,expected)=>{if(finished)throw Error('SMTP deadline exceeded');await writer.write(encoder.encode(value+'\r\n'));return reply(expected)};
  await reply([220]);
  const hello=await command('EHLO legwork.local',[250]);
  if(!hello.some(s=>/^AUTH(?:=| )/i.test(s)&&/\bPLAIN\b/i.test(s)))throw Error('SMTP authentication unavailable');
  await command('AUTH PLAIN '+b64('\0'+user+'\0'+password(appPassword)),[235]);
  await command('MAIL FROM:<'+user+'>',[250]);
  await command('RCPT TO:<'+to+'>',[250,251]);
  await command('DATA',[354]);
  if(finished)throw Error('SMTP deadline exceeded');
  await writer.write(encoder.encode(mime({user,to,subject,text,reference})));
  await reply([250]);
  // SMTP 250 means accepted, not delivered. No second send on a lost QUIT reply.
  // Message-ID is our reference, not a provider-issued identifier.
  return {accepted:true};
 };
 try{return await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('SMTP deadline exceeded')),timeoutMs)})])}
 finally{
  finished=true;clearTimeout(timer);
  try{reader?.releaseLock()}catch{}
  try{writer?.releaseLock()}catch{}
  try{Promise.resolve(socket.close()).catch(()=>{})}catch{}
 }
}
