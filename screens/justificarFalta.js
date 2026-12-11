import React,{useState} from 'react';
import {Text,Alert} from 'react-native';
import {useSession} from '../src/session';
import {dateLabel} from '../src/records';
import {Page,Card,Field,Btn,Notice,styles,confirm,fail} from '../src/ui';
export default function JustificarFalta({route,navigation}){const {api}=useSession();const r=route.params?.record;const [reason,setReason]=useState(r?.reason||''),[busy,setBusy]=useState(false);if(!r)return <Page><Text>Selecione uma falta na frequência.</Text></Page>;
const action=async(method)=>{setBusy(true);try{await api('/api/attendance/'+r.id+'/justification',{method,body:method==='DELETE'?undefined:{reason}});Alert.alert('Sucesso',method==='DELETE'?'Justificativa excluída.':'Justificativa salva no servidor.');navigation.goBack();}catch(e){fail(e);}finally{setBusy(false);}};
return <Page><Text style={styles.title}>Justificar falta</Text><Card><Text style={styles.subtitle}>{r.subject} • {dateLabel(r.date)}</Text><Field label="Motivo da ausência" value={reason} onChangeText={setReason} multiline maxLength={1500}/><Notice loading={busy}/><Btn title="Salvar justificativa" disabled={busy||!reason.trim()} onPress={()=>action(r.justification_id?'PUT':'POST')}/>{!!r.justification_id&&<Btn title="Excluir justificativa" disabled={busy} danger onPress={()=>confirm('Excluir','Remover a justificativa?',()=>action('DELETE'))}/>}</Card><Text style={styles.muted}>Use dados fictícios. Fotos e áudios da área Multimídia são locais e não são enviados ao servidor.</Text></Page>;
}
