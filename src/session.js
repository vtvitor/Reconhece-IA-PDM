import React,{createContext,useContext,useEffect,useState} from 'react';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import {Platform} from 'react-native';
const KEY='reconhece_session_v1';
const host=Constants.expoConfig?.hostUri?.split(':')[0];
export const API_URL=(process.env.EXPO_PUBLIC_API_URL||(host&&!host.includes('exp.direct')?'http://'+host+':3001':Platform.OS==='android'?'http://10.0.2.2:3001':'http://localhost:3001')).replace(/\/$/,'');
export async function request(path,{method='GET',body,token}={}){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),10000);
  try{const res=await fetch(API_URL+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:controller.signal});const data=await res.json();if(!res.ok)throw Object.assign(new Error(data.error||'Erro da API.'),{status:res.status});return data;}
  catch(e){if(e.status)throw e;throw new Error('Não foi possível acessar a API em '+API_URL+'. Verifique o servidor e a rede.');}finally{clearTimeout(timer);}
}
const Context=createContext(null);
export function SessionProvider({children}){
  const [session,setSession]=useState(null),[ready,setReady]=useState(false);
  useEffect(()=>{let active=true;(async()=>{try{const s=JSON.parse(await SecureStore.getItemAsync(KEY)||'null');if(s?.token&&s?.user){try{await request('/api/me',{token:s.token});if(active)setSession(s);}catch(e){if(e.status===401)await SecureStore.deleteItemAsync(KEY);else if(active)setSession(s);}}}catch(e){console.warn(e.message);}finally{if(active)setReady(true);}})();return()=>{active=false;};},[]);
  const enter=async(path,body)=>{const s=await request(path,{method:'POST',body});await SecureStore.setItemAsync(KEY,JSON.stringify(s));setSession(s);};
  const api=async(path,options={})=>{try{return await request(path,{...options,token:session?.token});}catch(e){if(e.status===401){await SecureStore.deleteItemAsync(KEY);setSession(null);}throw e;}};
  const logout=async()=>{try{const pushToken=await SecureStore.getItemAsync('reconhece_push_token');if(pushToken){await api('/api/push-token',{method:'DELETE',body:{token:pushToken}});await SecureStore.deleteItemAsync('reconhece_push_token');}await api('/api/logout',{method:'POST'});}catch(e){console.warn(e.message);}finally{await SecureStore.deleteItemAsync(KEY);setSession(null);}};
  return <Context.Provider value={{user:session?.user,ready,api,login:b=>enter('/api/login',b),register:b=>enter('/api/register',b),logout}}>{children}</Context.Provider>;
}
export const useSession=()=>useContext(Context);
