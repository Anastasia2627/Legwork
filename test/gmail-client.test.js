import test from 'node:test';
import assert from 'node:assert/strict';
import {gmailConfigured,sendGmailEmail} from '../cloudflare/gmail-client.js';
import {selectCloudflareMail} from '../cloudflare/brevo-client.js';
const env={GMAIL_USER:'fixture@gmail.com',GMAIL_APP_PASSWORD:'abcd efgh ijkl mnop'};
const args={user:env.GMAIL_USER,appPassword:env.GMAIL_APP_PASSWORD,to:'student@example.org',subject:'Confirmación de cuenta',text:'Click https://example.org/#/verify-email/test',idempotencyKey:'test-event'};
function mock({rejectAuth=false,rejectData=false,stall=false}={}){
 const writes=[];let closed=false,controller;
 const encoder=new TextEncoder();
 const stream=new ReadableStream({start(c){controller=c;if(!stall)c.enqueue(encoder.encode('220 smtp ready\r\n'))}});
 const respond=s=>{const middle=Math.floor(s.length/2);controller.enqueue(encoder.encode(s.slice(0,middle)));controller.enqueue(encoder.encode(s.slice(middle)))};
 const socket={opened:Promise.resolve(),closed:Promise.resolve(),readable:stream,writable:new WritableStream({write(chunk){const value=new TextDecoder().decode(chunk);writes.push(value);
 if(value.startsWith('EHLO '))respond('250-smtp.gmail.com\r\n250-AUTH LOGIN PLAIN\r\n250 OK\r\n');
 else if(value.startsWith('AUTH PLAIN '))respond(rejectAuth?'535 credentials rejected\r\n':'235 authenticated\r\n');
 else if(value.startsWith('MAIL FROM:')||value.startsWith('RCPT TO:'))respond('250 OK\r\n');
 else if(value==='DATA\r\n')respond('354 continue\r\n');
 else respond(rejectData?'550 rejected\r\n':'250 accepted\r\n');
 }}),close(){closed=true;try{controller.close()}catch{}return Promise.resolve()}};
 return {writes,get closed(){return closed},connectImpl(address,options){assert.deepEqual(address,{hostname:'smtp.gmail.com',port:465});assert.equal(options.secureTransport,'on');return socket}};
}
test('Gmail requires complete explicit configuration; existing providers remain unchanged',()=>{
 assert.equal(gmailConfigured(env),true);
 assert.equal(selectCloudflareMail(env),'disabled');
 assert.equal(selectCloudflareMail({...env,MAIL_PROVIDER:'gmail'}),'gmail');
 assert.equal(selectCloudflareMail({...env,GMAIL_APP_PASSWORD:'wrong',MAIL_PROVIDER:'gmail',BREVO_API_KEY:'fixture',BREVO_SENDER_EMAIL:'sender@example.org'}),'disabled');
 assert.equal(selectCloudflareMail({...env,MAIL_PROVIDER:'brevo',BREVO_API_KEY:'fixture',BREVO_SENDER_EMAIL:'sender@example.org'}),'brevo');
});
test('Secure SMTP accepts only after DATA success; encoded MIME and stable message identifier',async()=>{
 const m=mock(),result=await sendGmailEmail({...args,connectImpl:m.connectImpl});
 assert.deepEqual(result,{accepted:true});
 assert.equal(m.closed,true);
 assert.equal(m.writes[1],'AUTH PLAIN '+Buffer.from('\0fixture@gmail.com\0abcdefghijklmnop').toString('base64')+'\r\n');
 assert.equal(m.writes[2],'MAIL FROM:<fixture@gmail.com>\r\n');
 assert.equal(m.writes[3],'RCPT TO:<student@example.org>\r\n');
 assert.match(m.writes[5],/Content-Transfer-Encoding: base64/);
 assert.match(m.writes[5],/Message-ID: <legwork-[a-f0-9]{64}@gmail\.com>/);
 assert.ok(m.writes[5].includes(Buffer.from(args.text).toString('base64')));
 assert.ok(m.writes[5].endsWith('\r\n.\r\n'));
 const again=mock();assert.deepEqual(await sendGmailEmail({...args,connectImpl:again.connectImpl}),result);
 assert.equal(again.writes[5].match(/Message-ID: [^\r\n]+/)[0],m.writes[5].match(/Message-ID: [^\r\n]+/)[0]);
});
test('Rejects SMTP errors, closes sockets, and rejects unsafe recipient addresses',async()=>{
 const auth=mock({rejectAuth:true});await assert.rejects(sendGmailEmail({...args,connectImpl:auth.connectImpl}),/535/);assert.equal(auth.writes.length,2);assert.equal(auth.closed,true);
 const data=mock({rejectData:true});await assert.rejects(sendGmailEmail({...args,connectImpl:data.connectImpl}),/550/);assert.equal(data.closed,true);
 await assert.rejects(sendGmailEmail({...args,to:'student@example.org\r\nRCPT TO:<other@example.org>',connectImpl:()=>{throw Error('must not connect')}}),/Invalid Gmail/);
 const stall=mock({stall:true});await assert.rejects(sendGmailEmail({...args,connectImpl:stall.connectImpl,timeoutMs:15}),/deadline/);assert.equal(stall.closed,true);
});

test('A late TLS connection cannot authenticate after the deadline',async()=>{
 let opened,readers=0,closed=false;
 const socket={opened:new Promise(resolve=>opened=resolve),closed:Promise.resolve(),readable:{getReader(){readers++;throw Error('must not authenticate')}},close(){closed=true;return Promise.resolve()}};
 await assert.rejects(sendGmailEmail({...args,connectImpl:()=>socket,timeoutMs:10}),/deadline/);
 opened();await Promise.resolve();assert.equal(readers,0);assert.equal(closed,true);
});
