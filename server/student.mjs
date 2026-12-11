import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {samples,sample,compare} from './synthetic-faces.mjs';
const RP=process.env.WEBAUTHN_RP_ID||'localhost';
const ORIGIN=process.env.WEBAUTHN_ORIGIN||'http://localhost:'+Number(process.env.PORT||3001);
const demoSubjects=['Programação de Dispositivos Móveis','Banco de Dados','Desenvolvimento de Sistemas'];
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const previous=()=>new Date(Date.now()-86400000).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
async function library(){return import('@simplewebauthn/server').catch(()=>{throw Object.assign(new Error('Execute npm install para habilitar a verificação do dispositivo.'),{status:503})})}
export async function studentRoutes(c){
 const {req,res,path,m,u,db,get,all,run,body,send,check,error,hash,throttle}=c;
 if(!path.startsWith('/api/student/'))return false;
 check(u.role==='aluno',403,'Apenas alunos.');
 db.exec(`CREATE TABLE IF NOT EXISTS student_devices(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,public_key BLOB NOT NULL,counter INTEGER NOT NULL,transports TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS student_challenges(session_hash TEXT NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,purpose TEXT NOT NULL,lesson_id INTEGER NOT NULL,challenge TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(session_hash,purpose,lesson_id));
 CREATE TABLE IF NOT EXISTS student_lessons(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,subject TEXT NOT NULL,date TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('pendente','presente','falta')),verified_at TEXT,reason TEXT,UNIQUE(user_id,subject,date));`);
 if(!all('PRAGMA table_info(student_lessons)').some(x=>x.name==='demo_confirmed_at'))db.exec('ALTER TABLE student_lessons ADD COLUMN demo_confirmed_at TEXT');
 if(!all('PRAGMA table_info(student_lessons)').some(x=>x.name==='synthetic_confirmed_at'))db.exec('ALTER TABLE student_lessons ADD COLUMN synthetic_confirmed_at TEXT');
 db.exec("CREATE TABLE IF NOT EXISTS student_synthetic_face(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,sample_id TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
 if(!all('PRAGMA table_info(student_lessons)').some(x=>x.name==='local_face_demo_at'))db.exec('ALTER TABLE student_lessons ADD COLUMN local_face_demo_at TEXT');
 const done=(status,data)=>{send(res,status,data);return true};
 const devices=()=>all('SELECT * FROM student_devices WHERE user_id=?',u.id);
 const lessons=()=>all('SELECT * FROM student_lessons WHERE user_id=? ORDER BY date DESC,id ASC',u.id).map(r=>({...r,justification_id:r.reason?r.id:null,justification_status:r.reason?'enviada':null,teacher_name:'Aula de demonstração',verification_method:r.verified_at?'passkey':r.local_face_demo_at?'local_face_demo':r.synthetic_confirmed_at?'synthetic_demo':r.demo_confirmed_at?'camera_demo':null}));
 const lesson=id=>{const x=get('SELECT * FROM student_lessons WHERE id=? AND user_id=?',id,u.id);check(x,404,'Aula não encontrada.');return x};
 const passwordOK=p=>typeof p==='string'&&p.length<=128&&timingSafeEqual(scryptSync(p,u.salt,64),Buffer.from(u.password,'hex'));
 const save=(purpose,id,challenge)=>{run('DELETE FROM student_challenges WHERE expires<=?',Date.now());run('INSERT INTO student_challenges VALUES (?,?,?,?,?) ON CONFLICT(session_hash,purpose,lesson_id) DO UPDATE SET challenge=excluded.challenge,expires=excluded.expires',hash(u.token),purpose,id,challenge,Date.now()+120000)};
 const take=(purpose,id)=>{const v=get('DELETE FROM student_challenges WHERE session_hash=? AND purpose=? AND lesson_id=? RETURNING challenge,expires',hash(u.token),purpose,id);check(v&&v.expires>Date.now(),409,'Verificação expirada. Tente novamente.');return v.challenge};
 if(path==='/api/student/lessons'&&m==='GET'){run("UPDATE student_lessons SET status='falta' WHERE user_id=? AND date<? AND status='pendente'",u.id,today());return done(200,lessons())}
 if(path==='/api/student/demo'&&m==='POST'){
   for(const subject of demoSubjects)run("INSERT OR IGNORE INTO student_lessons(user_id,subject,date,status) VALUES (?,?,?,'pendente')",u.id,subject,today());
   run("INSERT OR IGNORE INTO student_lessons(user_id,subject,date,status) VALUES (?,?,?,'falta')",u.id,'Banco de Dados',previous());
   return done(200,lessons())
 }
 if(path==='/api/student/face/samples'&&m==='GET')return done(200,samples);
 if(path==='/api/student/face'&&m==='GET'){
   const enrolled=get('SELECT sample_id,created FROM student_synthetic_face WHERE user_id=?',u.id);
   return done(200,{registered:!!enrolled,profile:enrolled||null,mode:'synthetic_demo'})
 }
 if(path==='/api/student/face'&&m==='PUT'){
   throttle(req);const b=await body(req);
   check(Object.keys(b).length===1&&typeof b.sampleId==='string'&&sample(b.sampleId),400,'Escolha somente um rosto fictício do catálogo.');
   run('INSERT INTO student_synthetic_face(user_id,sample_id) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET sample_id=excluded.sample_id,created=CURRENT_TIMESTAMP',u.id,b.sampleId);
   return done(200,{registered:true,profile:get('SELECT sample_id,created FROM student_synthetic_face WHERE user_id=?',u.id),mode:'synthetic_demo'})
 }
 if(path==='/api/student/face'&&m==='DELETE'){
   run('DELETE FROM student_synthetic_face WHERE user_id=?',u.id);return done(200,{registered:false,mode:'synthetic_demo'})
 }
 if(path==='/api/student/devices'&&m==='GET')return done(200,devices().map(({id,created})=>({id,created})));
 if(path==='/api/student/devices/options'&&m==='POST'){
   throttle(req);const b=await body(req);check(passwordOK(b.password),403,'Senha incorreta.');const ks=devices();check(ks.length<5,409,'Limite de cinco chaves.');
   const {generateRegistrationOptions}=await library(),options=await generateRegistrationOptions({rpName:'Reconhece AI',rpID:RP,userID:new TextEncoder().encode('student:'+u.id),userName:u.email,userDisplayName:u.name,timeout:60000,attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},excludeCredentials:ks.map(k=>({id:k.id,transports:JSON.parse(k.transports)}))});
   save('register',0,options.challenge);return done(200,options)
 }
 if(path==='/api/student/devices/verify'&&m==='POST'){
   throttle(req);const b=await body(req),expectedChallenge=take('register',0);const {verifyRegistrationResponse}=await library();let v;
   try{v=await verifyRegistrationResponse({response:b.credential,expectedChallenge,expectedOrigin:ORIGIN,expectedRPID:RP,requireUserVerification:true})}catch{throw error(403,'Verificação do dispositivo recusada.')}
   check(v.verified&&v.registrationInfo,403,'Não verificado.');const k=v.registrationInfo.credential;check(devices().length<5,409,'Limite de chaves.');check(!get('SELECT id FROM student_devices WHERE id=?',k.id),409,'Chave já cadastrada.');
   run('INSERT INTO student_devices(id,user_id,public_key,counter,transports) VALUES (?,?,?,?,?)',k.id,u.id,Buffer.from(k.publicKey),k.counter,JSON.stringify(k.transports||[]));return done(201,{verified:true})
 }
 if(path==='/api/student/devices'&&m==='DELETE'){
   throttle(req);const b=await body(req);check(passwordOK(b.password),403,'Senha incorreta.');check(typeof b.id==='string',400,'Chave inválida.');check(run('DELETE FROM student_devices WHERE id=? AND user_id=?',b.id,u.id).changes,404,'Chave não encontrada.');return done(200,{ok:true})
 }
 const match=path.match(/^\/api\/student\/lessons\/(\d+)\/(options|verify|justification|camera-demo|face-demo|local-face-demo)$/);if(!match)throw error(404,'Rota não encontrada.');
 const id=Number(match[1]),action=match[2],r=lesson(id);
 if(action==='justification'&&['POST','PUT','DELETE'].includes(m)){
   check(r.status==='falta',409,'Apenas faltas podem ser justificadas.');
   if(m==='DELETE'){check(r.reason,404,'Sem justificativa.');run('UPDATE student_lessons SET reason=NULL WHERE id=?',id)}
   else{const b=await body(req),reason=typeof b.reason==='string'?b.reason.trim():'';check(reason&&reason.length<=1500,400,'Informe um motivo de até 1500 caracteres.');check(m==='POST'?!r.reason:!!r.reason,409,'Atualize a lista de justificativas.');run('UPDATE student_lessons SET reason=? WHERE id=?',reason,id)}
   return done(200,lessons().find(x=>x.id===id))
 }
 if(action==='camera-demo'&&m==='POST')throw error(410,'A webcam agora apenas demonstra detecção. Confirme a aula com um rosto fictício cadastrado.');
 if(action==='local-face-demo'&&m==='POST'){
   throttle(req);const b=await body(req);check(Object.keys(b).length===1&&b.demo===true,400,'Envie somente a confirmação de demonstração, nunca dados faciais.');
   check(run("UPDATE student_lessons SET status='presente',local_face_demo_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND status='pendente' AND date=?",id,u.id,today()).changes,409,'Aula encerrada ou presença já registrada.');
   return done(200,lessons().find(x=>x.id===id))
 }
 if(action==='face-demo'&&m==='POST'){
   throttle(req);const b=await body(req);
   check(Object.keys(b).length===1&&typeof b.sampleId==='string'&&sample(b.sampleId),400,'Apenas amostras fictícias do catálogo são aceitas.');
   const enrolled=get('SELECT sample_id FROM student_synthetic_face WHERE user_id=?',u.id);
   check(enrolled&&sample(enrolled.sample_id),409,'Cadastre um rosto fictício primeiro.');
   check(r.status==='pendente'&&r.date===today(),409,'Aula encerrada ou presença já registrada.');
   const result=compare(sample(enrolled.sample_id),sample(b.sampleId));
   check(result.match,403,'A amostra fictícia não corresponde ao cadastro. Presença não registrada.');
   check(run("UPDATE student_lessons SET status='presente',synthetic_confirmed_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND status='pendente' AND date=?",id,u.id,today()).changes,409,'Aula encerrada ou presença já registrada.');
   return done(200,{lesson:lessons().find(x=>x.id===id),comparison:result,mode:'synthetic_demo'})
 }
 check(m==='POST'&&['options','verify'].includes(action),404,'Rota não encontrada.');throttle(req);
 check(r.status==='pendente'&&r.date===today(),409,'Aula encerrada ou presença já registrada.');
 if(action==='options'){
   const ks=devices();check(ks.length,409,'Cadastre o dispositivo primeiro.');const {generateAuthenticationOptions}=await library();
   const options=await generateAuthenticationOptions({rpID:RP,timeout:60000,userVerification:'required',allowCredentials:ks.map(k=>({id:k.id,transports:JSON.parse(k.transports)}))});save('checkin',id,options.challenge);return done(200,options)
 }
 const b=await body(req),expectedChallenge=take('checkin',id);check(b.credential&&typeof b.credential.id==='string',400,'Credencial inválida.');
 const k=get('SELECT * FROM student_devices WHERE id=? AND user_id=?',b.credential.id,u.id);check(k,403,'Chave não cadastrada para esta conta.');
 const {verifyAuthenticationResponse}=await library();let v;try{v=await verifyAuthenticationResponse({response:b.credential,expectedChallenge,expectedOrigin:ORIGIN,expectedRPID:RP,credential:{id:k.id,publicKey:new Uint8Array(k.public_key),counter:k.counter,transports:JSON.parse(k.transports)},requireUserVerification:true})}catch{throw error(403,'Assinatura inválida.')}
 check(v.verified,403,'Verificação recusada.');db.exec('BEGIN IMMEDIATE');try{
   check(run('UPDATE student_devices SET counter=? WHERE id=? AND user_id=? AND counter=?',v.authenticationInfo.newCounter,k.id,u.id,k.counter).changes,409,'Chave alterada. Tente novamente.');
   check(run("UPDATE student_lessons SET status='presente',verified_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND status='pendente' AND date=?",id,u.id,today()).changes,409,'Aula alterada ou encerrada.');db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return done(200,lessons().find(x=>x.id===id))
}
