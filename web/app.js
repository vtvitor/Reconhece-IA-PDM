'use strict';
const $=id=>document.getElementById(id), page=$('page'), KEY='reconhece-web-session';
let session=null, records=[], creating=false, current='home', mediaStream=null, recorder=null, month=new Date(), selectedDate=day(), mediaUrls=[], mediaEpoch=0, mediaDB=null, noticeTimer=null, signature=null;
function day(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function dateLabel(s){return s.split('-').reverse().join('/')}
function node(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function append(parent,...children){parent.append(...children);return parent}
function card(...children){return append(node('div',undefined,'card'),...children)}
function msg(t='',error=false){$('message').textContent=t;$('message').className=error?'error':''}
function fail(e){msg(e.message||String(e),true)}
function btn(label,fn,cls){const b=node('button',label,cls);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){fail(e)}finally{b.disabled=false}};return b}
function input(label,name,type='text',value='',required=true){const l=node('label',label),i=document.createElement('input');i.name=name;i.type=type;i.value=value;i.required=required;l.append(i);return l}
function form(fields,label,fn){const f=append(node('form'),...fields),b=node('button',label);b.type='submit';f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await fn(Object.fromEntries(new FormData(f)));}catch(e){fail(e)}finally{b.disabled=false}};return f}
async function api(path,method='GET',body){const res=await fetch(path,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(session?{Authorization:'Bearer '+session.token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});const data=await res.json();if(!res.ok){if(res.status===401&&session){clearSession()}throw new Error(data.error||'Erro da API')}return data}
function authMode(){const f=$('authForm');$('auth').querySelector('h1').textContent=creating?'Criar conta':'Entrar';$('nameField').hidden=!creating;f.elements.name.required=creating;f.elements.password.autocomplete=creating?'new-password':'current-password';$('authSubmit').textContent=creating?'Cadastrar':'Entrar';$('switchAuth').textContent=creating?'Já tenho conta':'Criar conta'}
$('switchAuth').onclick=()=>{creating=!creating;authMode();msg()};
$('authForm').onsubmit=async e=>{e.preventDefault();$('authSubmit').disabled=true;try{const b=Object.fromEntries(new FormData(e.target));session=await api(creating?'/api/register':'/api/login','POST',b);try{sessionStorage.setItem(KEY,JSON.stringify(session))}catch{}e.target.reset();showApp();await refresh();render();msg('Conectado.')}catch(e){fail(e)}finally{$('authSubmit').disabled=false}};
function showApp(){if(session.user.role!=='aluno'){clearSession();throw new Error('Esta versão é exclusiva para alunos.')} $('auth').hidden=true;$('app').hidden=false;$('greeting').textContent='Olá, '+session.user.name;$('role').textContent=session.user.role==='professor'?'Professor':'Aluno';current=new URLSearchParams(location.search).get('page')==='notice'?'notice':'home'}
let cameraCleanup=null;
function stopMedia(){if(cameraCleanup){cameraCleanup();cameraCleanup=null}mediaEpoch++;if(recorder&&recorder.state!=='inactive'){recorder.onstop=null;recorder.stop()}if(mediaStream)mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null;recorder=null;mediaUrls.forEach(URL.revokeObjectURL);mediaUrls=[]}
function clearSession(){stopMedia();clearInterval(noticeTimer);noticeTimer=null;signature=null;try{sessionStorage.removeItem(KEY)}catch{}session=null;records=[];page.replaceChildren();$('app').hidden=true;$('auth').hidden=false;creating=false;authMode()}
$('logout').onclick=async()=>{try{await api('/api/logout','POST')}catch{}finally{try{const reg=await navigator.serviceWorker?.getRegistration('/');await (await reg?.pushManager.getSubscription())?.unsubscribe()}catch{}clearSession();msg('Sessão encerrada.')}};
async function refresh(){records=await api('/api/student/lessons');return records}
async function mutate(path,method,body){await api(path,method,body);await refresh();render();msg('Registro salvo no banco de dados.')}
$('nav').onclick=async e=>{const p=e.target.closest('button[data-page]')?.dataset.page;if(!p)return;stopMedia();current=p;msg();try{if(['home','attendance','calendar','checkin','notice'].includes(p))await refresh();render()}catch(e){fail(e)}};
function render(){if(!session)return;stopMedia();page.replaceChildren();document.querySelectorAll('#nav button').forEach(b=>{const active=b.dataset.page===current;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});({home,attendance,calendar,checkin,faceProfile:localFaceProfile,devices,notice,map:locationPage}[current])()}
function home(){const p=records.filter(r=>r.status==='presente').length,f=records.filter(r=>r.status==='falta').length;page.append(node('h2','Painel de frequência'));const grid=node('div',undefined,'grid metric-grid');for(const [name,val] of [['Frequência geral',p+f?(100*p/(p+f)).toFixed(1)+'%':'—'],['Presenças',p],['Faltas',f],['Pendentes',records.length-p-f]])grid.append(card(node('h3',name),node('div',val,'metric')));page.append(grid);for(const subject of [...new Set(records.map(r=>r.subject))]){const a=records.filter(r=>r.subject===subject),x=a.filter(r=>r.status==='presente').length,y=a.filter(r=>r.status==='falta').length,b=node('div',undefined,'bar'),s=node('span');s.style.width=(x+y?100*x/(x+y):0)+'%';b.append(s);page.append(card(node('h3',subject),node('p',x+' presenças · '+y+' faltas'),...(x+y?[b]:[])))}if(!records.length)page.append(card(node('h3','Nenhuma aula cadastrada'),node('p','Carregue as aulas de teste para iniciar o acompanhamento.'),btn('Carregar aulas de teste',()=>mutate('/api/student/demo','POST',{}))));else page.append(btn('Carregar aulas de hoje',()=>mutate('/api/student/demo','POST',{}),'secondary'));page.append(btn('Atualizar',async()=>{await refresh();render()},'secondary'))}
function rowCard(r){
 const c=card();c.classList.add('lesson-card','status-'+r.status);
 const info=append(node('div'),node('h3',r.subject),node('div',dateLabel(r.date),'lesson-meta'));
 const labels={presente:'Presente',falta:'Falta',pendente:'Pendente'};
 c.append(append(node('div',undefined,'lesson-head'),info,node('span',labels[r.status]||r.status,'status-pill '+r.status)));
 const method=r.verified_at?'Dispositivo verificado':r.local_face_demo_at?'Comparação facial local':r.synthetic_confirmed_at?'Amostra de teste':r.demo_confirmed_at?'Câmera · sem verificação de identidade':null;
 if(method)c.append(node('p',method,'verification-note'));
 if(r.reason)c.append(append(node('div',undefined,'justification'),node('strong','Justificativa enviada · aguarda revisão'),node('p',r.reason)));
 return c
}
function attendance(){
 page.append(node('h2','Minha frequência'),node('p','Consulte suas presenças e faltas e envie justificativas.'));
 for(const r of records){
  const c=rowCard(r),path='/api/student/lessons/'+r.id+'/justification';
  if(r.status==='falta'){
   const controls=node('div',undefined,'just-controls');
   function showForm(){
    const t=node('textarea');t.name='reason';t.required=true;t.maxLength=1500;t.value=r.reason||'';
    controls.replaceChildren(form([append(node('label','Motivo da falta'),t)],r.reason?'Salvar alteração':'Enviar justificativa',b=>mutate(path,r.reason?'PUT':'POST',b)));
    if(r.reason)controls.append(btn('Cancelar',showSaved,'secondary'));
    t.focus();
   }
   function showSaved(){controls.replaceChildren(btn('Editar justificativa',showForm,'secondary'))}
   if(r.reason)showSaved();
   else{
    const t=node('textarea');t.name='reason';t.required=true;t.maxLength=1500;
    controls.append(form([append(node('label','Motivo da falta'),t)],'Enviar justificativa',b=>mutate(path,'POST',b)));
   }
   c.append(controls)
  }
  page.append(c)
 }
 if(!records.length)page.append(node('p','Nenhum registro de frequência.'))
}
function decode64(s){const t=s.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(t.padEnd(Math.ceil(t.length/4)*4,'=')),c=>c.charCodeAt(0))}
function encode64(b){let s='';for(const c of new Uint8Array(b))s+=String.fromCharCode(c);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
async function credential(options,registration){
 if(!window.isSecureContext||!window.PublicKeyCredential||!navigator.credentials)throw new Error('Use http://localhost:3001 em navegador compatível. A escola pode bloquear esta função.');
 const pk={...options,challenge:decode64(options.challenge)};
 if(registration){pk.user={...pk.user,id:decode64(pk.user.id)};pk.excludeCredentials=(pk.excludeCredentials||[]).map(k=>({...k,id:decode64(k.id)}))}
 else pk.allowCredentials=(pk.allowCredentials||[]).map(k=>({...k,id:decode64(k.id)}));
 let c;try{c=registration?await navigator.credentials.create({publicKey:pk}):await navigator.credentials.get({publicKey:pk})}catch(e){if(['NotAllowedError','NotSupportedError','ConstraintError'].includes(e.name))throw new Error('Verificação cancelada ou dispositivo incompatível. Escolha uma chave de acesso disponível em um dispositivo autorizado. Se a escola bloquear esse recurso, consulte o responsável de TI.');throw e}if(!c)throw new Error('Verificação cancelada.');
 if(typeof c.toJSON==='function')return c.toJSON();
 const r=c.response,response={clientDataJSON:encode64(r.clientDataJSON)};
 if(registration){response.attestationObject=encode64(r.attestationObject);if(r.getTransports)response.transports=r.getTransports()}
 else{response.authenticatorData=encode64(r.authenticatorData);response.signature=encode64(r.signature);if(r.userHandle)response.userHandle=encode64(r.userHandle)}
 return {id:c.id,rawId:encode64(c.rawId),type:c.type,response,clientExtensionResults:c.getClientExtensionResults(),authenticatorAttachment:c.authenticatorAttachment||undefined}
}
async function devices(){const user=session.user.id,list=node('div');page.append(node('h2','Meu dispositivo'),node('p','Cadastre uma chave de acesso. O sistema do computador pode confirmar por rosto (Windows Hello/Face ID), digital ou PIN. O aplicativo não captura nem armazena rostos. Use um dispositivo autorizado e uma conta de teste.'),card(form([input('Confirme sua senha','password','password')],'Cadastrar dispositivo',async b=>{const options=await api('/api/student/devices/options','POST',b),c=await credential(options,true);await api('/api/student/devices/verify','POST',{credential:c});msg('Dispositivo cadastrado.');await show()})),list);
 async function show(){const ks=await api('/api/student/devices');if(current!=='devices'||session?.user.id!==user)return;list.replaceChildren(node('h3','Chaves cadastradas: '+ks.length));for(const k of ks)list.append(card(node('p','Cadastrada em '+k.created),form([input('Senha para remover','password','password')],'Remover chave',async b=>{await api('/api/student/devices','DELETE',{id:k.id,password:b.password});await show();msg('Chave removida.')})))}
 try{await show()}catch(e){fail(e)}
}
// Draw cartoon robots from the server's finite synthetic catalog.
function avatar(sample){
 const c=node('canvas');c.width=160;c.height=160;c.className='robot-avatar';c.setAttribute('aria-label',sample.name);c.setAttribute('role','img');
 const g=c.getContext('2d'),[x,y,z,t]=sample.features;
 g.fillStyle='#eef2ff';g.fillRect(0,0,160,160);
 g.fillStyle=sample.color;g.beginPath();g.roundRect(25,25,110,110,12+z*32);g.fill();
 g.fillStyle='#fff';for(const dx of [-1,1]){g.beginPath();g.arc(80+dx*(13+x*23),49+y*14,9,0,Math.PI*2);g.fill()}
 g.fillStyle='#172554';g.fillRect(80-(13+t*17),98+z*12,26+t*34,6+z*6);
 g.strokeStyle=sample.color;g.lineWidth=5;g.beginPath();g.moveTo(80,25);g.lineTo(80,12);g.stroke();g.beginPath();g.arc(80,10,5,0,Math.PI*2);g.fillStyle=sample.color;g.fill();return c
}
function sampleChoices(list,fn,label){
 const grid=node('div',undefined,'grid');for(const s of list)grid.append(card(avatar(s),node('h3',s.name),btn(label,()=>fn(s))));return grid
}
async function faceProfile(){
 const uid=session.user.id,container=node('div');page.append(node('h2','Cadastrar rosto fictício'),node('p','Simulação de cadastro facial: escolha um robô do catálogo. A API salva apenas seu identificador sintético, sem fotografias nem biometria real.'),container);
 try{const [profile,samples]=await Promise.all([api('/api/student/face'),api('/api/student/face/samples')]);if(current!=='faceProfile'||session?.user.id!==uid)return;
 if(profile.registered){const selected=samples.find(x=>x.id===profile.profile.sample_id);container.append(card(node('h3','Rosto fictício cadastrado'),...(selected?[avatar(selected),node('p',selected.name)]:[]),node('small','Salvo no SQLite em '+profile.profile.created),btn('Remover cadastro',async()=>{if(confirm('Remover o rosto fictício cadastrado?')){await api('/api/student/face','DELETE');render();msg('Cadastro removido.')}},'danger')))}
 container.append(node('h3',profile.registered?'Trocar rosto fictício':'Escolher rosto fictício'),sampleChoices(samples.filter(x=>x.id.endsWith('-original')),async s=>{await api('/api/student/face','PUT',{sampleId:s.id});render();msg('Rosto fictício cadastrado e salvo no banco.')},'Cadastrar rosto'))
 }catch(e){fail(e)}
}
async function compareFace(r){
 const uid=session.user.id;stopMedia();const epoch=mediaEpoch;page.replaceChildren(node('h2','Comparar rosto fictício'),node('h3',r.subject),node('p','Escolha uma amostra de teste. A API compara os valores geométricos inventados com o cadastro. Uma amostra diferente deve ser recusada. Não é reconhecimento de pessoas reais.'),btn('Voltar',()=>render(),'secondary'));
 try{const [profile,samples]=await Promise.all([api('/api/student/face'),api('/api/student/face/samples')]);if(current!=='checkin'||mediaEpoch!==epoch||session?.user.id!==uid)return;
 if(!profile.registered){page.append(card(node('p','Nenhum rosto fictício cadastrado.'),btn('Cadastrar rosto fictício',()=>{current='faceProfile';render()})));return}
 page.append(sampleChoices(samples.filter(x=>x.id.endsWith('-alternativo')),async s=>{await api('/api/student/lessons/'+r.id+'/face-demo','POST',{sampleId:s.id});await refresh();render();msg('Comparação fictícia aprovada. Presença de demonstração salva no banco.')},'Comparar e registrar'))
 }catch(e){fail(e)}
}
async function detectorForCamera(){
 if('FaceDetector' in window){try{const d=new window.FaceDetector({fastMode:true,maxDetectedFaces:2});await d.detect(document.createElement('canvas'));return {detect:async video=>(await d.detect(video)).length,close:()=>{}}}catch{}}
 const {FaceDetector,FilesetResolver}=await import('/web/vision/vision_bundle.mjs');
 const vision=await FilesetResolver.forVisionTasks('/web/vision/wasm');
 const d=await FaceDetector.createFromOptions(vision,{baseOptions:{modelAssetPath:'/web/vision/model.tflite',delegate:'CPU'},runningMode:'VIDEO',minDetectionConfidence:.65});
 return {detect:video=>d.detectForVideo(video,performance.now()).detections.length,close:()=>d.close()};
}
async function openCamera(r){
 stopMedia();const epoch=mediaEpoch;const user=session.user.id,valid=()=>session?.user.id===user&&epoch===mediaEpoch&&current==='checkin';
 const video=node('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.className='camera-preview';
 const status=node('p','Solicitando acesso à webcam…'),frame=node('div',undefined,'camera-frame');
 const close=btn('Fechar câmera',()=>render(),'secondary');const confirmButton=btn('Continuar para comparação fictícia',async()=>{if(!valid()||streak<3||performance.now()-lastFace>700)throw new Error('Posicione o rosto na câmera novamente.');await compareFace(r)});
 confirmButton.disabled=true;frame.append(video);page.replaceChildren(node('h2','Chamada pela câmera'),node('h3',r.subject),node('p','Demonstração: o detector procura a presença de um rosto, sem comparar identidades. Nenhuma foto é salva ou enviada. Use somente a sua imagem, em dispositivo autorizado.'),card(frame,status,append(node('div',undefined,'actions'),close,confirmButton)));
 let stream=null,detector=null,raf=0,streak=0,lastFace=0,last=0,closed=false;
 cameraCleanup=()=>{closed=true;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());video.srcObject=null;try{detector?.close()}catch{}confirmButton.disabled=true};
 try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('Webcam indisponível. Abra http://localhost:3001 e use um dispositivo autorizado.');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
   if(!valid()||closed){stream.getTracks().forEach(t=>t.stop());return}
   video.srcObject=stream;await video.play();status.textContent='Carregando detector facial…';
   detector=await detectorForCamera();if(!valid()||closed){detector.close();return}
   status.textContent='Posicione um rosto diante da webcam.';
   const tick=async now=>{if(closed||!valid())return;
     if(now-last>=180&&video.readyState>=2){last=now;try{
       const count=await detector.detect(video);if(closed||!valid())return;
       streak=count===1?Math.min(streak+1,3):0;if(count===1)lastFace=performance.now();
       confirmButton.disabled=streak<3;frame.classList.toggle('detected',streak>=3);
       status.textContent=count===1?(streak>=3?'Rosto detectado. Você pode continuar para a comparação fictícia.':'Detectando rosto…'):count>1?'Mantenha somente um rosto na câmera.':'Nenhum rosto detectado.';
     }catch(e){stopMedia();status.textContent='Não foi possível executar o detector. '+e.message;return}}
     if(!closed&&valid())raf=requestAnimationFrame(tick)
   };raf=requestAnimationFrame(tick)
 }catch(e){if(valid()){stopMedia();status.textContent='Não foi possível abrir a chamada pela câmera. '+(e.name==='NotAllowedError'?'Permissão de câmera negada. Consulte o responsável pelo computador.':e.message);}}
}
async function localFaceProfile(){
 const epoch=mediaEpoch,user=session.user;page.append(node('h2','Meu rosto'),node('p','Cadastre seu rosto em um computador pessoal autorizado. A referência é criptografada neste navegador; nenhuma foto é armazenada ou enviada.'));
 try{const lib=await import('/web/local-face.mjs');if(epoch!==mediaEpoch||session?.user.id!==user.id)return;
 const registered=lib.enrolled(user);page.append(card(node('h3',registered?'Cadastro facial ativo':'Cadastro facial pendente'),btn(registered?'Recadastrar meu rosto':'Cadastrar meu rosto',()=>launchLocalFace(null)),...(registered?[btn('Apagar minha referência',()=>{if(confirm('Apagar definitivamente o cadastro facial local?')){lib.remove(user);render();msg('Referência local apagada.')}},'danger')]:[])));
 }catch(e){fail(e)}
 // The synthetic test tools remain separate from the student interface.
}
async function launchLocalFace(lesson){
 stopMedia();const epoch=mediaEpoch,user=session.user;page.replaceChildren(node('h2',lesson?'Confirmação facial':'Cadastrar meu rosto'),...(lesson?[node('h3',lesson.subject)]:[]),node('p','Use somente seu rosto. A comparação é local e não comprova identidade ou presença física.'));
 try{const lib=await import('/web/local-face.mjs');if(epoch!==mediaEpoch||session?.user.id!==user.id)return;
 if(lesson&&!lib.enrolled(user)){page.append(card(node('p','Cadastre sua referência neste navegador antes de comparar.'),btn('Cadastrar meu rosto',()=>{current='faceProfile';render()})));return}
 lib.cameraForm({host:page,user,mode:lesson?'compare':'register',onCleanup:fn=>{cameraCleanup=fn},onBack:()=>render(),onError:fail,onSave:async()=>{
  if(epoch!==mediaEpoch||session?.user.id!==user.id)return;
  if(lesson){await api('/api/student/lessons/'+lesson.id+'/local-face-demo','POST',{demo:true});await refresh();render();msg('Comparação aprovada. Registro de teste salvo.')}
  else{render();msg('Cadastro facial concluído.')}
 }});
 }catch(e){fail(e);page.append(btn('Voltar',()=>render(),'secondary'))}
}
function checkin(){page.append(node('h2','Registrar presença'),node('p','Selecione a disciplina e confirme a presença pela câmera. Os dados faciais permanecem no navegador.'),btn('Cadastrar meu rosto',()=>{current='faceProfile';render()},'secondary'));
 for(const r of records.filter(r=>r.status==='pendente'))page.append(card(node('h3',r.subject),node('p',dateLabel(r.date)),append(node('div',undefined,'actions'),btn('Confirmar presença com meu rosto',()=>launchLocalFace(r)))));
 if(!records.some(r=>r.status==='pendente'))page.append(node('p','Nenhuma aula pendente.'))}
window.addEventListener('pagehide',stopMedia);
function calendar(){const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),end=new Date(y,m+1,0).getDate(),grid=node('div',undefined,'days');for(const d of ['D','S','T','Q','Q','S','S'])grid.append(node('strong',d));for(let i=0;i<first.getDay();i++)grid.append(node('span'));for(let i=1;i<=end;i++){const date=day(new Date(y,m,i));grid.append(btn(String(i),()=>{selectedDate=date;render()},records.some(r=>r.date===date)||selectedDate===date?'marked':''))}page.append(node('h2','Calendário'),card(append(node('div',undefined,'actions calendar-heading'),btn('‹',()=>{month=new Date(y,m-1,1);render()}),node('strong',month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})),btn('›',()=>{month=new Date(y,m+1,1);render()})),grid),node('h3',dateLabel(selectedDate)));const a=records.filter(r=>r.date===selectedDate);for(const r of a)page.append(rowCard(r));if(!a.length)page.append(node('p','Sem chamadas nesta data.','empty-state'))}
function locationPage(){
 const epoch=mediaEpoch,uid=session.user.id,valid=()=>current==='map'&&mediaEpoch===epoch&&session?.user.id===uid;
 page.append(node('h2','Localização da chamada'),node('p','Consulte sua posição no mapa. A localização é opcional, não valida a presença e não é armazenada.'));
 const result=node('div'),status=node('p','Localização ainda não consultada.'),panel=card(node('h3','Minha localização'),status);
 function clear(){result.replaceChildren();status.textContent='Localização removida desta tela.'}
 const locate=btn('Consultar minha localização',()=>new Promise((resolve,reject)=>{
  if(!window.isSecureContext||!navigator.geolocation){reject(Error('Localização indisponível. Abra o endereço local em um navegador autorizado.'));return}
  status.textContent='Solicitando permissão e consultando localização…';result.replaceChildren();
  navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!valid()){resolve();return}
   const lat=coords.latitude,lon=coords.longitude,accuracy=coords.accuracy;
   status.textContent='Localização consultada. Não foi salva no servidor.';
   const readout=append(node('div',undefined,'location-readout'),node('strong','Posição aproximada'),node('p','Precisão estimada: '+Math.round(accuracy)+' m'),node('p','Coordenadas: '+lat.toFixed(4)+', '+lon.toFixed(4)));
   const mapArea=node('div');
   const showMap=btn('Exibir mapa OpenStreetMap',()=>{
    if(!valid())return;
    const padding=.012,box=[Math.max(-180,lon-padding),Math.max(-85,lat-padding),Math.min(180,lon+padding),Math.min(85,lat+padding)];
    const frame=node('iframe');frame.className='map-frame';frame.title='Mapa da localização consultada';frame.referrerPolicy='no-referrer';frame.loading='lazy';
    const query=new URLSearchParams({bbox:box.join(','),layer:'mapnik',marker:lat+','+lon});
    frame.src='https://www.openstreetmap.org/export/embed.html?'+query.toString();
    const link=node('a','Abrir mapa em outra aba');link.href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon;link.target='_blank';link.rel='noopener noreferrer';
    mapArea.replaceChildren(frame,link,node('p','Mapa e dados © colaboradores do OpenStreetMap.'));
   },'secondary');
   result.replaceChildren(readout,node('p','Ao exibir o mapa, as coordenadas são enviadas ao OpenStreetMap para posicionar o marcador. Faça isso apenas se concordar.'),append(node('div',undefined,'actions'),showMap,btn('Limpar localização',clear,'secondary')),mapArea);resolve();
  },e=>{if(valid())status.textContent='Não foi possível consultar a localização. '+(e.code===1?'Permissão negada.':e.code===2?'Posição indisponível.':'Tempo de consulta excedido.');resolve()},{enableHighAccuracy:false,timeout:12000,maximumAge:0})
 }));
 panel.append(locate,result);page.append(panel,btn('Ir para registrar presença',()=>{current='checkin';render()},'secondary'));
}
function notificationPanel(){
 const uid=session.user.id,epoch=mediaEpoch,valid=()=>session?.user.id===uid&&current==='notice'&&mediaEpoch===epoch;
 const panel=card(node('h3','Notificações push'),node('p','Receba lembretes de aulas e faltas, mesmo com o site fechado. Os avisos não exibem seus dados pessoais.'));
 const status=node('p','Consultando configurações…'),actions=node('div',undefined,'actions');panel.append(status,actions);page.append(panel);
 if(!window.isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){status.textContent='Este navegador não oferece notificações push.';return}
 let enabled=false;
 async function refreshPush(){const data=await api('/api/web-push/status');if(!valid())return;const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager.getSubscription();enabled=!!(data.enabled&&sub&&Notification.permission==='granted');if(!valid())return;status.textContent=enabled?'Notificações ativadas.':Notification.permission==='denied'?'Notificações bloqueadas nas permissões do navegador.':'Notificações desativadas.';actions.replaceChildren(enabled?btn('Enviar notificação de teste',async()=>{await api('/api/web-push/test','POST',{});msg('Envio aceito pelo serviço de notificações.')}):btn('Ativar notificações',activate),...(enabled?[btn('Desativar',deactivate,'secondary')]:[]))}
 function keyBytes(key){const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
 async function activate(){
  if(Notification.permission==='denied')throw Error('Autorize as notificações nas configurações do navegador, se permitido.');
  const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Permissão de notificação não concedida.');
  if(!valid())return;
  const {publicKey}=await api('/api/web-push/key');
  await navigator.serviceWorker.register('/sw.js',{scope:'/'});
  const reg=await navigator.serviceWorker.ready;if(!valid())return;
  const key=keyBytes(publicKey);let sub=await reg.pushManager.getSubscription();
  if(sub){const prior=sub.options.applicationServerKey;if(!prior||new Uint8Array(prior).join(',')!==key.join(',')){await sub.unsubscribe();sub=null}}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  if(!valid()){await sub.unsubscribe();return}
  await api('/api/web-push/subscribe','POST',sub.toJSON());await refreshPush();msg('Notificações ativadas.')
 }
 async function deactivate(){await api('/api/web-push/subscribe','DELETE');const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager.getSubscription();if(sub)await sub.unsubscribe();await refreshPush();msg('Notificações desativadas.')}
 refreshPush().catch(e=>{if(valid())status.textContent=e.message})
}
function notice(){page.append(node('h2','Avisos acadêmicos'));notificationPanel();const pending=records.filter(r=>r.status==='pendente').length,absent=records.filter(r=>r.status==='falta'&&!r.reason).length;page.append(card(node('h3','Aulas a confirmar'),node('p',pending+' chamada(s) pendente(s).'),btn('Registrar presença',()=>{current='checkin';render()})),card(node('h3','Faltas sem justificativa'),node('p',absent+' falta(s) sem justificativa.'),btn('Ver frequência',()=>{current='attendance';render()})));page.append(btn('Atualizar avisos',async()=>{await refresh();render()},'secondary'))}
(async()=>{authMode();try{const saved=JSON.parse(sessionStorage.getItem(KEY)||'null');if(saved?.token){session=saved;await api('/api/me');showApp();await refresh();render()}}catch(e){clearSession();fail(e)}})();
