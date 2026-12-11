import React from 'react';
import {View,Text} from 'react-native';
import {PieChart} from 'react-native-gifted-charts';
import {useSession} from '../src/session';
import {useRecords} from '../src/records';
import {Page,Card,Btn,Notice,styles} from '../src/ui';
export default function PaginaInicial(){const {user,logout}=useSession();const {rows,loading,error,refresh}=useRecords();const subjects=[...new Set(rows.map(r=>r.subject))];const present=rows.filter(r=>r.status==='presente').length,absent=rows.filter(r=>r.status==='falta').length,total=present+absent;
return <Page><Text style={styles.title}>Olá, {user.name}</Text><Text style={styles.muted}>{user.role==='professor'?'Visão do professor':'Sua frequência'}</Text><Notice loading={loading} error={error}/><Card><Text style={styles.subtitle}>Frequência geral</Text><Text style={styles.title}>{total?(100*present/total).toFixed(1)+'%':'—'}</Text><Text style={styles.text}>{present} presenças • {absent} faltas • {rows.length-total} pendentes</Text></Card><Text style={styles.subtitle}>Disciplinas</Text>{!subjects.length&&<Text style={styles.muted}>Nenhuma chamada cadastrada.</Text>}{subjects.map(subject=>{const group=rows.filter(r=>r.subject===subject),p=group.filter(r=>r.status==='presente').length,f=group.filter(r=>r.status==='falta').length;return <Card key={subject}><Text style={styles.subtitle}>{subject}</Text><View style={{alignItems:'center'}}>{p+f>0&&<PieChart data={[{value:p,color:'#005CA9'},{value:f,color:'#E30613'}].filter(x=>x.value>0)} radius={45} donut innerRadius={27}/>}</View><Text style={styles.text}>{p} presenças • {f} faltas</Text></Card>;})}<Btn title="Atualizar" onPress={refresh}/><Btn title="Sair" secondary onPress={logout}/></Page>;
}
