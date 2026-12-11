import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { studentRoutes } from './student.mjs';
import { createWebPush } from './web-push.mjs';

const file = resolve(process.env.DB_PATH || 'server/data/chamada.sqlite');
mkdirSync(dirname(file), { recursive: true });
const db = new DatabaseSync(file);
db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('aluno','professor')));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attendance(id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES users(id), teacher_id INTEGER NOT NULL REFERENCES users(id), subject TEXT NOT NULL, date TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('presente','falta','pendente')), code TEXT, code_expires INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(student_id,teacher_id,subject,date));
CREATE TABLE IF NOT EXISTS justifications(id INTEGER PRIMARY KEY, attendance_id INTEGER NOT NULL UNIQUE REFERENCES attendance(id) ON DELETE CASCADE, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'enviada' CHECK(status IN ('enviada','aceita','recusada')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS push_tokens(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS attendance_student ON attendance(student_id,date);
CREATE INDEX IF NOT EXISTS attendance_teacher ON attendance(teacher_id,date);`);
const get = (sql,...params) => db.prepare(sql).get(...params);
const all = (sql,...params) => db.prepare(sql).all(...params);
const run = (sql,...params) => db.prepare(sql).run(...params);
const hash = x => createHash('sha256').update(x).digest('hex');
const clean = (x,max) => typeof x === 'string' && x.trim().length <= max ? x.trim() : '';
const emailOf = x => clean(x,180).toLowerCase();
const error = (status,message) => Object.assign(new Error(message),{status});
const check = (ok,status,msg) => { if(!ok) throw error(status,msg); };
const userPublic = ({id,name,email,role})=>({id,name,email,role});
function issue(user){ const token=randomBytes(32).toString('hex'); run('DELETE FROM sessions WHERE expires < ?',Date.now()); run('INSERT INTO sessions VALUES (?,?,?)',hash(token),user.id,Date.now()+7*86400000); return {token,user:userPublic(user)}; }
function auth(req){ const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]; check(token,401,'Entre novamente.'); const u=get('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>?',hash(token),Date.now()); check(u,401,'Sessão expirada. Entre novamente.'); return {...u,token}; }
function validDate(s){ if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false; const d=new Date(s+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===s; }
function teacher(u){check(u.role==='professor',403,'Apenas professores.');}
function record(u,id){ const r=get('SELECT * FROM attendance WHERE id=? AND '+(u.role==='professor'?'teacher_id':'student_id')+'=?',id,u.id);check(r,404,'Registro não encontrado.');return r; }
function rows(u){ const teacherView=u.role==='professor';return all(`SELECT a.id,a.student_id,a.subject,a.date,a.status,a.created_at,${teacherView?'a.code,a.code_expires,':''} s.name AS student_name,s.email AS student_email,t.name AS teacher_name,j.id AS justification_id,j.reason,j.status AS justification_status FROM attendance a JOIN users s ON s.id=a.student_id JOIN users t ON t.id=a.teacher_id LEFT JOIN justifications j ON j.attendance_id=a.id WHERE a.${teacherView?'teacher_id':'student_id'}=? ORDER BY a.date DESC,a.id DESC`,u.id); }
async function push(userId,body){const tokens=all('SELECT token FROM push_tokens WHERE user_id=?',userId); if(!tokens.length)return; try {const res=await fetch('https://exp.host/--/api/v2/push/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(tokens.map(({token})=>({to:token,title:'Reconhece AI',body,sound:'default'}))),signal:AbortSignal.timeout(5000)});if(!res.ok) console.warn('Push HTTP',res.status);else {const data=await res.json();for(const [i,ticket] of (Array.isArray(data.data)?data.data:[]).entries())if(ticket.details?.error==='DeviceNotRegistered')run('DELETE FROM push_tokens WHERE token=?',tokens[i].token);}}catch(e){console.warn('Push indisponível:',e.message);} }
async function body(req){let length=0;const chunks=[];for await(const c of req){length+=c.length;check(length<=65536,413,'Requisição muito grande.');chunks.push(c);}try{const b=JSON.parse(Buffer.concat(chunks).toString()||'{}');check(b&&typeof b==='object'&&!Array.isArray(b),400,'JSON inválido.');return b;}catch(e){throw error(400,'JSON inválido.');}}
const attempts=new Map();
function throttle(req){const key=req.socket.remoteAddress;const now=Date.now();if(attempts.size>10000)attempts.clear();let x=attempts.get(key);if(!x||now-x.start>60000)x={start:now,n:0};x.n++;attempts.set(key,x);check(x.n<=30,429,'Muitas tentativas. Aguarde um minuto.');}
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const webPush=createWebPush({db,get,all,run,hash,check,error,body,send,throttle});
let faceModel;
async function serveFaceAsset(req,res,path,m){
  if(m!=='GET'&&m!=='HEAD')return false;
  const localFace=path.match(/^\/web\/local-face-assets\/(dist\/face-api\.esm\.js|model\/(?:tiny_face_detector|face_landmark_68|face_recognition)_model(?:-weights_manifest\.json|\.bin))$/);
  if(localFace){
    let data;try{data=readFileSync(new URL('../node_modules/@vladmandic/face-api/'+localFace[1],import.meta.url))}catch{throw error(503,'Biblioteca facial não instalada. Execute npm install.')}
    res.writeHead(200,{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':path.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});
    res.end(m==='HEAD'?undefined:data);return true;
  }
  if(path==='/web/vision/model.tflite'){
    if(!faceModel)faceModel=(async()=>{const r=await fetch('https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Modelo indisponível');const b=Buffer.from(await r.arrayBuffer());if(b.length<1000||b.length>2000000)throw Error('Modelo inválido');return b})().catch(e=>{faceModel=null;throw e});
    let data;try{data=await faceModel}catch{throw error(503,'Não foi possível carregar o detector facial. Verifique a rede autorizada.')}
    res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});res.end(m==='HEAD'?undefined:data);return true;
  }
  const match=path.match(/^\/web\/vision\/(vision_bundle\.mjs|wasm\/vision_wasm_(?:nosimd_)?internal\.(?:js|wasm))$/);
  if(!match)return false;
  let data;try{data=readFileSync(new URL('../node_modules/@mediapipe/tasks-vision/'+match[1],import.meta.url))}catch{throw error(503,'Detector não instalado. Execute npm install.')}
  res.writeHead(200,{'Content-Type':path.endsWith('.wasm')?'application/wasm':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});res.end(m==='HEAD'?undefined:data);return true;
}
async function route(req,res){const path=new URL(req.url,'http://localhost').pathname,m=req.method;
  if(await serveFaceAsset(req,res,path,m))return;
  const webFiles = {'/':['index.html','text/html; charset=utf-8'],'/web/style.css':['style.css','text/css; charset=utf-8'],'/web/app.js':['app.js','text/javascript; charset=utf-8'],'/web/local-face.mjs':['local-face.mjs','text/javascript; charset=utf-8'],'/sw.js':['sw.js','text/javascript; charset=utf-8']};
  if((m==='GET'||m==='HEAD')&&Object.hasOwn(webFiles,path)){
    const [filename,type]=webFiles[path];
    const content=readFileSync(new URL('../web/'+filename,import.meta.url));
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src https://www.openstreetmap.org; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'});
    return res.end(m==='HEAD'?undefined:content);
  }
  if(m==='GET'&&path==='/health')return send(res,200,{ok:true,database:'sqlite'});
  if(m==='POST'&&path==='/api/register'){
    throttle(req);const b=await body(req),name=clean(b.name,100),email=emailOf(b.email),password=b.password,role=b.role||'aluno';
    check(name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&typeof password==='string'&&password.length>=8&&password.length<=128,400,'Informe nome, e-mail válido e senha de 8 a 128 caracteres.');
    check(['aluno','professor'].includes(role),400,'Perfil inválido.');
    if(role==='professor')check(process.env.TEACHER_KEY&&typeof b.teacherKey==='string'&&b.teacherKey.length<=200&&hash(b.teacherKey)===hash(process.env.TEACHER_KEY),403,'Código de professor inválido.');
    check(!get('SELECT id FROM users WHERE email=?',email),409,'E-mail já cadastrado.');
    const salt=randomBytes(16).toString('hex'),digest=scryptSync(password,salt,64).toString('hex');
    const r=run('INSERT INTO users(name,email,salt,password,role) VALUES(?,?,?,?,?)',name,email,salt,digest,role);
    return send(res,201,issue(get('SELECT * FROM users WHERE id=?',Number(r.lastInsertRowid))));
  }
  if(m==='POST'&&path==='/api/login'){
    throttle(req);const b=await body(req),u=get('SELECT * FROM users WHERE email=?',emailOf(b.email));check(typeof b.password==='string'&&b.password.length<=128,400,'Senha inválida.');
    const digest=scryptSync(b.password,u?.salt||'invalid-salt',64);check(u&&timingSafeEqual(digest,Buffer.from(u.password,'hex')),401,'E-mail ou senha incorretos.');return send(res,200,issue(u));
  }
  const u=auth(req);
  if(await webPush.route({req,res,path,m,u}))return;
  if(await studentRoutes({req,res,path,m,u,db,get,all,run,body,send,check,error,hash,throttle,rows}))return;
  if(m==='GET'&&path==='/api/me')return send(res,200,userPublic(u));
  if(m==='POST'&&path==='/api/logout'){run('DELETE FROM sessions WHERE token_hash=?',hash(u.token));return send(res,200,{ok:true});}
  if(m==='POST'&&path==='/api/push-token'){const b=await body(req);check(typeof b.token==='string'&&/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/.test(b.token),400,'Token inválido.');run('INSERT INTO push_tokens VALUES (?,?) ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id',b.token,u.id);return send(res,200,{ok:true});}
  if(m==='DELETE'&&path==='/api/push-token'){const b=await body(req);run('DELETE FROM push_tokens WHERE token=? AND user_id=?',clean(b.token,200),u.id);return send(res,200,{ok:true});}
  if(path==='/api/attendance'&&m==='GET')return send(res,200,rows(u));
  if(path==='/api/attendance'&&m==='POST'){
    teacher(u);const b=await body(req),student=get("SELECT id FROM users WHERE email=? AND role='aluno'",emailOf(b.email)),subject=clean(b.subject,80),date=clean(b.date,10),status=b.status||'pendente';
    check(student,404,'Aluno não cadastrado.');check(subject&&validDate(date)&&['presente','falta','pendente'].includes(status),400,'Disciplina, data ou situação inválida.');
    check(!get('SELECT id FROM attendance WHERE student_id=? AND teacher_id=? AND subject=? AND date=?',student.id,u.id,subject,date),409,'Já existe uma chamada desse aluno, disciplina e data.');
    const code=status==='pendente'?String(randomInt(100000,1000000)):null;
    const result=run('INSERT INTO attendance(student_id,teacher_id,subject,date,status,code,code_expires) VALUES(?,?,?,?,?,?,?)',student.id,u.id,subject,date,status,code,code?Date.now()+15*60000:null);
    void push(student.id,'Uma nova chamada foi registrada.');return send(res,201,rows(u).find(r=>r.id===Number(result.lastInsertRowid)));
  }
  let match=path.match(/^\/api\/attendance\/(\d+)(?:\/(checkin|justification))?$/);
  if(match){const id=Number(match[1]),action=match[2],r=record(u,id);
    if(!action&&m==='PUT'){
      teacher(u);const b=await body(req),status=b.status??r.status,subject=b.subject===undefined?r.subject:clean(b.subject,80),date=b.date===undefined?r.date:clean(b.date,10);
      check(subject&&validDate(date)&&['presente','falta','pendente'].includes(status),400,'Dados inválidos.');
      check(!get('SELECT id FROM attendance WHERE student_id=? AND teacher_id=? AND subject=? AND date=? AND id<>?',r.student_id,u.id,subject,date,id),409,'Já existe uma chamada nesta data.');
      const code=status==='pendente'?String(randomInt(100000,1000000)):null;run('UPDATE attendance SET subject=?,date=?,status=?,code=?,code_expires=? WHERE id=?',subject,date,status,code,code?Date.now()+15*60000:null,id);
      if(status!=='falta')run('DELETE FROM justifications WHERE attendance_id=?',id);
      void push(r.student_id,'Uma chamada foi atualizada.');return send(res,200,rows(u).find(x=>x.id===id));
    }
    if(!action&&m==='DELETE'){teacher(u);run('DELETE FROM attendance WHERE id=?',id);return send(res,200,{ok:true});}
    if(action==='checkin'&&m==='POST'){
      check(u.role==='aluno',403,'Apenas o aluno da chamada.');throttle(req);const b=await body(req);
      check(r.status==='pendente'&&r.code_expires>Date.now(),409,'Chamada fechada ou código expirado.');check(typeof b.code==='string'&&b.code===r.code,403,'Código incorreto.');
      throw error(403,'A confirmação pelo aluno agora exige verificação WebAuthn na versão web.');
    }
    if(action==='justification'&&['POST','PUT','DELETE'].includes(m)){
      check(u.role==='aluno',403,'Apenas o aluno pode enviar justificativa.');check(r.status==='falta',409,'A chamada não está marcada como falta.');
      const j=get('SELECT * FROM justifications WHERE attendance_id=?',id);check(!j||j.status==='enviada',409,'Justificativa já avaliada.');
      if(m==='DELETE'){check(j,404,'Justificativa não encontrada.');run('DELETE FROM justifications WHERE attendance_id=?',id);return send(res,200,{ok:true});}
      const b=await body(req),reason=clean(b.reason,1500);check(reason,400,'Informe um motivo de até 1500 caracteres.');
      if(m==='POST'){check(!j,409,'Já existe justificativa. Edite a existente.');run('INSERT INTO justifications(attendance_id,reason) VALUES(?,?)',id,reason);}else{check(j,404,'Justificativa não encontrada.');run('UPDATE justifications SET reason=? WHERE attendance_id=?',reason,id);}
      void push(r.teacher_id,'Uma justificativa está aguardando revisão.');return send(res,m==='POST'?201:200,rows(u).find(x=>x.id===id));
    }
    if(action==='justification'&&m==='PATCH'){teacher(u);const b=await body(req);check(['aceita','recusada'].includes(b.status),400,'Situação inválida.');check(run('UPDATE justifications SET status=? WHERE attendance_id=?',b.status,id).changes,404,'Justificativa não encontrada.');void push(r.student_id,'Sua justificativa foi avaliada.');return send(res,200,rows(u).find(x=>x.id===id));}
  }
  throw error(404,'Rota não encontrada.');
}
const server=createServer((req,res)=>{route(req,res).catch(e=>{if(!e.status)console.error(e);if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'Erro interno.'});});});
setInterval(()=>webPush.sweep().catch(e=>console.warn('Avisos:',e.message)),60000).unref();
server.listen(Number(process.env.PORT||3001),'0.0.0.0',()=>console.log('API Reconhece AI em',server.address().port));
