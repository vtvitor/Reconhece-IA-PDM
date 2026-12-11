import {statSync,readFileSync} from 'node:fs';
const base=new URL('../node_modules/@vladmandic/face-api/',import.meta.url);
let errors=0;
function exists(path){try{const file=new URL(path,base);if(statSync(file).size===0)throw Error('vazio');console.log('OK: '+path);return file}catch{console.error('FALTA: '+path);errors++;return null}}
exists('dist/face-api.esm.js');
for(const name of ['tiny_face_detector','face_landmark_68','face_recognition']){
 const path='model/'+name+'_model-weights_manifest.json',file=exists(path);
 if(file)try{const manifest=JSON.parse(readFileSync(file,'utf8'));for(const group of manifest)for(const item of group.paths){if(item!==name+'_model.bin'){console.error('Arquivo de modelo inesperado: '+item);errors++}else exists('model/'+item)}}catch(e){console.error('Manifesto inválido: '+path);errors++}
}
if(errors){console.error('Modelos ausentes ou inválidos. Execute npm install.');process.exitCode=1}else console.log('Todos os arquivos faciais locais encontrados. A webcam ainda precisa de teste no navegador.');
