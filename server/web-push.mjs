// Web Push for opted-in sessions. No student details in lock-screen messages.
export function validSubscription(s){
 if(!s||typeof s.endpoint!=='string'||s.endpoint.length>2048)return false;
 let url;try{url=new URL(s.endpoint)}catch{return false}
 const h=url.hostname;
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.hash||!(h==='fcm.googleapis.com'||h==='updates.push.services.mozilla.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h==='notify.windows.com'||h.endsWith('.notify.windows.com')))return false;
 const a=s.keys?.auth,k=s.keys?.p256dh;
 return typeof a==='string'&&typeof k==='string'&&/^[A-Za-z0-9_-]{22}$/.test(a)&&/^[A-Za-z0-9_-]{87}$/.test(k)&&Buffer.from(a,'base64url').length===16&&Buffer.from(k,'base64url').length===65&&Buffer.from(k,'base64url')[0]===4;
}
export function createWebPush({db,get,all,run,hash,check,error,body,send,throttle}){
 db.exec(`CREATE TABLE IF NOT EXISTS web_push_keys(id INTEGER PRIMARY KEY CHECK(id=1),public_key TEXT NOT NULL,private_key TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS web_push_subscriptions(endpoint TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,subscription TEXT NOT NULL,last_day TEXT);
 CREATE INDEX IF NOT EXISTS web_push_user ON web_push_subscriptions(user_id);`);
 let library;
 async function setup(){
  if(!library)library=import('web-push').then(m=>m.default).catch(()=>{library=null;throw error(503,'Instale as dependências com npm install.')});
  const wp=await library;let keys=get('SELECT * FROM web_push_keys WHERE id=1');
  if(!keys){const k=wp.generateVAPIDKeys();run('INSERT OR IGNORE INTO web_push_keys VALUES(1,?,?)',k.publicKey,k.privateKey);keys=get('SELECT * FROM web_push_keys WHERE id=1')}
  return {wp,keys}
 }
 const day=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
 async function deliver(row,test=false){
  const s=JSON.parse(row.subscription);if(!validSubscription(s)){run('DELETE FROM web_push_subscriptions WHERE endpoint=? AND session_hash=?',row.endpoint,row.session_hash);return false}
  const {wp,keys}=await setup();
  try{await wp.sendNotification(s,JSON.stringify({title:'Reconhece AI',body:test?'Notificações ativadas.':'Você tem avisos acadêmicos. Abra o portal para consultar.',tag:test?'push-test':'academic-notice'}),{TTL:3600,timeout:8000,vapidDetails:{subject:process.env.VAPID_SUBJECT||'mailto:admin@example.test',publicKey:keys.public_key,privateKey:keys.private_key}});return true}
  catch(e){if([404,410].includes(e.statusCode))run('DELETE FROM web_push_subscriptions WHERE endpoint=? AND session_hash=?',row.endpoint,row.session_hash);else console.warn('Web Push indisponível:',e.statusCode||e.code||'falha de envio');return false}
 }
 let running=false;
 async function sweep(){
  if(running)return;running=true;
  try{
   run('DELETE FROM web_push_subscriptions WHERE session_hash IN (SELECT token_hash FROM sessions WHERE expires<=?)',Date.now());
   if(!get("SELECT name FROM sqlite_master WHERE type='table' AND name='student_lessons'"))return;
   const now=day();
   // Expire pending classes even if the student has not opened the portal.
   run("UPDATE student_lessons SET status='falta' WHERE date<? AND status='pendente'",now);
   const due=all("SELECT w.* FROM web_push_subscriptions w JOIN sessions s ON s.token_hash=w.session_hash WHERE s.expires>? AND (w.last_day IS NULL OR w.last_day<>?) AND EXISTS(SELECT 1 FROM student_lessons l WHERE l.user_id=w.user_id AND ((l.status='pendente' AND l.date=?) OR (l.status='falta' AND (l.reason IS NULL OR l.reason='')))) LIMIT 100",Date.now(),now,now);
   for(const row of due){
    // Recheck opt-in immediately before delivery. Limit retries to one attempt/day.
    const changed=run("UPDATE web_push_subscriptions SET last_day=? WHERE endpoint=? AND session_hash=? AND (last_day IS NULL OR last_day<>?)",now,row.endpoint,row.session_hash,now).changes;
    if(changed)try{await deliver(row)}catch(e){console.warn('Web Push não configurado:',e.status||'erro')}
   }
  }finally{running=false}
 }
 async function route({req,res,path,m,u}){
  if(!path.startsWith('/api/web-push/'))return false;
  check(u.role==='aluno',403,'Apenas alunos.');
  const sid=hash(u.token),done=(status,data)=>{send(res,status,data);return true};
  if(path==='/api/web-push/key'&&m==='GET'){const {keys}=await setup();return done(200,{publicKey:keys.public_key})}
  if(path==='/api/web-push/status'&&m==='GET')return done(200,{enabled:!!get('SELECT endpoint FROM web_push_subscriptions WHERE session_hash=?',sid)});
  if(path==='/api/web-push/subscribe'&&m==='POST'){
   throttle(req);const b=await body(req);check(validSubscription(b),400,'Inscrição de notificações inválida ou navegador incompatível.');await setup();
   // A browser has one subscription for this origin. Switching accounts replaces its previous binding.
   const json=JSON.stringify({endpoint:b.endpoint,keys:{auth:b.keys.auth,p256dh:b.keys.p256dh}});
   db.exec('BEGIN IMMEDIATE');try{run('DELETE FROM web_push_subscriptions WHERE session_hash=? AND endpoint<>?',sid,b.endpoint);run('INSERT INTO web_push_subscriptions(endpoint,user_id,session_hash,subscription,last_day) VALUES(?,?,?,?,NULL) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,session_hash=excluded.session_hash,subscription=excluded.subscription,last_day=NULL',b.endpoint,u.id,sid,json);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
   return done(201,{enabled:true})
  }
  if(path==='/api/web-push/subscribe'&&m==='DELETE'){run('DELETE FROM web_push_subscriptions WHERE session_hash=?',sid);return done(200,{enabled:false})}
  if(path==='/api/web-push/test'&&m==='POST'){throttle(req);const row=get('SELECT * FROM web_push_subscriptions WHERE session_hash=?',sid);check(row,409,'Ative as notificações primeiro.');check(await deliver(row,true),503,'O serviço de notificações não recebeu o envio. Verifique a conexão ou reative as notificações.');return done(200,{accepted:true})}
  throw error(404,'Rota não encontrada.')
 }
 return {route,sweep}
}
