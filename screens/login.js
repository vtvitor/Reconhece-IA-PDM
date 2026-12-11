import React,{useState} from 'react';
import {Text,View} from 'react-native';
import {useSession,API_URL} from '../src/session';
import {Page,Card,Field,Btn,styles,Notice} from '../src/ui';
export default function Login(){const {login,register}=useSession();const [create,setCreate]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
const enter=async()=>{setBusy(true);setError('');try{if(create)await register({name,email,password,role:'aluno'});else await login({email,password});}catch(e){setError(e.message);}finally{setBusy(false);}};
return <Page><View style={{marginTop:50}}><Text style={styles.title}>RECONHECE AI</Text><Text style={styles.text}>Chamada inteligente</Text></View><Card><Text style={styles.subtitle}>{create?'Criar conta de demonstração':'Entrar'}</Text>{create&&<><Field label="Nome" value={name} onChangeText={setName}/></>}<Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"/><Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"/><Notice loading={busy} error={error}/><Btn title={create?'Cadastrar':'Entrar'} onPress={enter} disabled={busy}/><Btn title={create?'Já tenho uma conta':'Criar conta'} secondary onPress={()=>{setCreate(!create);setError('');}}/></Card><Text style={styles.muted}>API: {API_URL}</Text><Text style={styles.muted}>Protótipo escolar: use dados fictícios.</Text></Page>;
}
