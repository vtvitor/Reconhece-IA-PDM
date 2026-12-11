// Local, voluntary, personal 1:1 demo. No images or biometric descriptors leave the browser.
let modelPromise;
const utf8=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const keyName=user=>'reconhece-local-face-v1:'+user.id+':'+user.email.toLowerCase();
function assertLocal(){if(!window.isSecureContext||!['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw Error('Use o site local em um computador pessoal autorizado.');if(!crypto.subtle)throw Error('Criptografia indisponível no navegador.')}
async function models(){
 if(!modelPromise)modelPromise=(async()=>{
  let f;try{f=await import('/web/local-face-assets/dist/face-api.esm.js')}catch(e){throw Error('Falha ao carregar Face-API. Execute npm run check:face. ('+e.message+')')}
  try{if(!await f.tf.setBackend('cpu'))throw Error('Backend CPU indisponível');await f.tf.ready()}catch(e){throw Error('Falha ao iniciar TensorFlow: '+e.message)}
  const path='/web/local-face-assets/model';
  for(const [name,net] of [['detector',f.nets.tinyFaceDetector],['pontos faciais',f.nets.faceLandmark68Net],['comparação',f.nets.faceRecognitionNet]]){try{if(!net.isLoaded)await net.loadFromUri(path)}catch(e){throw Error('Falha no modelo de '+name+': '+e.message)}}
  return f
 })().catch(e=>{modelPromise=null;throw e});
 return modelPromise;
}
async function derive(password,salt){if(typeof password!=='string'||password.length<12)throw Error('Use uma frase secreta local com pelo menos 12 caracteres.');const base=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const validDescriptor=v=>Array.isArray(v)&&v.length===128&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
export function enrolled(user){return !!localStorage.getItem(keyName(user))}
export function remove(user){localStorage.removeItem(keyName(user))}
async function save(user,password,vector){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(keyName(user))},key,utf8.encode(JSON.stringify(vector)));
 localStorage.setItem(keyName(user),JSON.stringify({v:1,salt:b64(salt),iv:b64(iv),data:b64(data)}))
}
async function read(user,password){
 const record=JSON.parse(localStorage.getItem(keyName(user))||'null');if(!record||record.v!==1)throw Error('Cadastre seu rosto neste navegador primeiro.');
 const key=await derive(password,un64(record.salt));let decoded;try{decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(record.iv),additionalData:utf8.encode(keyName(user))},key,un64(record.data))}catch{throw Error('Frase secreta incorreta ou cadastro inválido.')}
 const vector=JSON.parse(new TextDecoder().decode(decoded));if(!validDescriptor(vector))throw Error('Cadastro inválido.');return vector
}
function el(tag,text){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x}
export function cameraForm({host,user,mode,onSave,onBack,onCleanup,onError}){
 assertLocal();const box=el('div');box.className='card';const video=el('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.className='camera-preview';
 const frame=el('div');frame.className='camera-frame';frame.append(video);
 const status=el('p','A câmera ainda está desligada.');
 const permission=el('label'),consent=el('input');permission.style.display='block';consent.type='checkbox';consent.style.width='auto';permission.append(consent,document.createTextNode(' Estou em um dispositivo pessoal autorizado, uso somente meu rosto e entendo que este é um teste local.'));
 const password=el('input');password.type='password';password.minLength=12;password.maxLength=128;password.autocomplete='off';password.placeholder=mode==='register'?'Crie uma frase secreta (12+ caracteres)':'Digite a mesma frase do cadastro';
 const label=el('label','Frase secreta local (não é enviada ao servidor)');label.append(password);
 const open=el('button','Abrir câmera'),snap=el('button',mode==='register'?'Capturar e cadastrar':'Capturar e comparar'),back=el('button','Cancelar');back.className='secondary';snap.disabled=true;
 const actions=el('div');actions.className='actions';actions.append(open,snap,back);
 box.append(permission,label,frame,status,actions);host.append(box);
 let stream=null,closed=false,faceapi=null,busy=false;
 function close(){closed=true;stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;password.value='';snap.disabled=true}
 onCleanup(close);back.onclick=()=>{close();onBack()};
 function error(e){if(closed)return;status.textContent=e.message||String(e);onError?.(e)}
 open.onclick=async()=>{
  if(busy||closed)return;if(!consent.checked){error(Error('Marque a autorização de uso pessoal.'));return}
  busy=true;open.disabled=true;
  try{
   assertLocal();if(!navigator.mediaDevices?.getUserMedia)throw Error('Webcam indisponível neste navegador.');
   status.textContent='1/2 — Solicitando permissão para a webcam…';
   let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false})}
   catch(e){throw Error(({NotAllowedError:'Permissão da câmera negada. Se for bloqueio da escola, consulte o responsável.',NotFoundError:'Nenhuma webcam encontrada.',NotReadableError:'A webcam está ocupada ou indisponível.'})[e.name]||e.message)}
   if(closed){st.getTracks().forEach(t=>t.stop());return}
   stream=st;video.srcObject=st;await video.play();if(closed)return;
   status.textContent='2/2 — Webcam aberta. Carregando os modelos faciais…';
   faceapi=await models();if(closed)return;
   snap.disabled=false;status.textContent=mode==='register'?'Pronto. Crie sua frase secreta e clique em Capturar e cadastrar.':'Pronto. Digite a mesma frase secreta e clique em Capturar e comparar.';
  }catch(e){stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;stream=null;error(e);if(!closed)open.disabled=false}
  finally{busy=false}
 };

 snap.onclick=async()=>{if(busy||closed)return;if(!consent.checked){error(Error('Confirme o uso voluntário.'));return}busy=true;snap.disabled=true;let reference=null,descriptor=null;try{
   if(password.value.length<12)throw Error('Digite a frase secreta local.');
   if(mode==='compare')reference=await read(user,password.value);
   if(closed)return;
   if(video.readyState<2||!stream?.getVideoTracks().some(t=>t.readyState==='live'))throw Error('Abra a câmera primeiro.');
   status.textContent='Analisando o quadro localmente…';await new Promise(requestAnimationFrame);if(closed)return;
   const faces=await faceapi.detectAllFaces(video,new faceapi.TinyFaceDetectorOptions({inputSize:320,scoreThreshold:.6})).withFaceLandmarks().withFaceDescriptors();
   if(closed)return;
   if(faces.length!==1)throw Error(faces.length?'Mantenha apenas um rosto na imagem.':'Nenhum rosto encontrado. Ajuste a iluminação.');
   descriptor=Array.from(faces[0].descriptor);if(!validDescriptor(descriptor))throw Error('Não foi possível gerar a referência.');
   if(mode==='register'){await save(user,password.value,descriptor);if(closed)return;close();await onSave();return}
   const distance=Math.sqrt(reference.reduce((sum,x,i)=>sum+(x-descriptor[i])**2,0));
   if(distance>.5){status.textContent='A comparação não correspondeu. Nenhuma presença foi registrada.';return}
   if(closed)return;close();await onSave();
 }catch(e){if(!closed)error(e);else onError?.(e)}finally{reference?.fill(0);descriptor?.fill(0);busy=false;if(!closed)snap.disabled=false}};
}
