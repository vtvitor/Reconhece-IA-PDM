// These are invented geometry values, not descriptors extracted from people.
const shapes=[
 {id:'A',name:'Robô Azul',color:'#2563eb',features:[0.30,0.72,0.24,0.34]},
 {id:'B',name:'Robô Verde',color:'#059669',features:[0.66,0.31,0.55,0.70]},
 {id:'C',name:'Robô Laranja',color:'#ea580c',features:[0.48,0.86,0.81,0.24]}
];
const variants=[{id:'original',offset:[0,0,0,0]},{id:'alternativo',offset:[0.015,-0.012,0.018,-0.01]}];
export const samples=shapes.flatMap(s=>variants.map(v=>({id:s.id+'-'+v.id,name:s.name+' / '+v.id,color:s.color,features:s.features.map((x,i)=>x+v.offset[i])})));
export const sample=id=>samples.find(x=>x.id===id);
export function compare(a,b){const distance=Math.sqrt(a.features.reduce((sum,x,i)=>sum+(x-b.features[i])**2,0));return {match:distance<=0.08,distance:Number(distance.toFixed(4))}}
