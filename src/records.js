import {useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useSession} from './session';
import {loadRecords,saveRecords} from './db';
export function useRecords(){
  const {user,api}=useSession();const [rows,setRows]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const refresh=useCallback(async()=>{setLoading(true);setError('');try{const data=await api('/api/attendance');setRows(data);await saveRecords(user.id,data);}catch(e){try{const cached=await loadRecords(user.id);if(cached){setRows(cached.rows);setError('Modo offline: dados de '+new Date(cached.updated).toLocaleString('pt-BR'));}else setError(e.message);}catch{setError(e.message);}}finally{setLoading(false);}},[user.id]);
  useFocusEffect(useCallback(()=>{refresh();},[refresh]));return {rows,error,loading,refresh};
}
export const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export const dateLabel=date=>date?.split('-').reverse().join('/')||'';
