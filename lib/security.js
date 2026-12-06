import crypto from 'node:crypto';
export function hashPassword(password,salt=crypto.randomBytes(16).toString('hex')){return salt+':'+crypto.scryptSync(password,salt,64).toString('hex')}
export function verifyPassword(password,record){
 if(typeof password!=='string'||password.length<1||password.length>128||typeof record!=='string')return false;
 const match=/^([a-f0-9]{32}):([a-f0-9]{128})$/i.exec(record);
 if(!match)return false;
 try{
  const candidate=crypto.scryptSync(password,match[1],64),stored=Buffer.from(match[2],'hex');
  return stored.length===candidate.length&&crypto.timingSafeEqual(stored,candidate);
 }catch{return false}
}
export function newToken(){return crypto.randomBytes(32).toString('hex')}
export function tokenHash(token){const key=process.env.SESSION_SECRET||'legwork-local-dev-session-key-not-for-production';return crypto.createHmac('sha256',key).update(token).digest('hex')}
export function safeExternalUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!['localhost','127.0.0.1','0.0.0.0'].includes(u.hostname)&&!u.hostname.endsWith('.local')}catch{return false}}
export function cleanText(value,max=1000){return String(value??'').trim().slice(0,max)}

/** Only canonical HTTPS YouTube video URLs are valid paid lesson sources. */
export function youtubeVideoId(value){
 if(typeof value!=='string'||value.length>1200)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  const host=u.hostname.toLowerCase();
  let id=null;
  if(['youtu.be','www.youtu.be'].includes(host)){
   const segments=u.pathname.split('/').filter(Boolean);
   if(segments.length!==1)return null;
   id=segments[0];
  }else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)){
   if(u.pathname==='/watch')id=u.searchParams.get('v');
   else{
    const matched=/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})\/?$/.exec(u.pathname);
    id=matched?.[1]||null;
   }
  }
  return id&&/^[a-zA-Z0-9_-]{11}$/.test(id)?id:null;
 }catch{return null}
}

/** Require the exact cookie name and a single, complete session token. */
export function sessionToken(header){
 if(typeof header!=='string')return null;
 const matches=header.split(';').map(part=>part.trim()).filter(part=>part.startsWith('legwork_session='));
 if(matches.length!==1)return null;
 const value=matches[0].slice('legwork_session='.length);
 return /^[a-f0-9]{64}$/.test(value)?value:null;
}

/** Account-scoped backstop for distributed credential and MFA guessing.
 * One fixed window per known account: blocked attempts never extend the window.
 * Store only user ID, count and deadline, not supplied credentials or addresses.
 */
export function createAccountLoginGuard(db,{limit=12,windowMs=15*60*1000,clock=Date.now}={}){
 db.exec('CREATE TABLE IF NOT EXISTS account_login_failures(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, failures INTEGER NOT NULL, expires_at INTEGER NOT NULL)');
 const get=db.prepare('SELECT failures,expires_at FROM account_login_failures WHERE user_id=?');
 const save=db.prepare('INSERT INTO account_login_failures(user_id,failures,expires_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET failures=excluded.failures,expires_at=excluded.expires_at');
 const clear=db.prepare('DELETE FROM account_login_failures WHERE user_id=?');
 const retryAfter=id=>{
  const row=get.get(id),time=clock();
  return row&&row.expires_at>time&&row.failures>=limit?Math.ceil((row.expires_at-time)/1000):0;
 };
 const fail=db.transaction(id=>{
  const row=get.get(id),time=clock();
  if(row&&row.expires_at>time){
   if(row.failures<limit)save.run(id,row.failures+1,row.expires_at);
  }else save.run(id,1,time+windowMs);
 });
 return {retryAfter,fail,clear:id=>clear.run(id)};
}
