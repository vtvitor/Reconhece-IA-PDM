import * as SQLite from 'expo-sqlite';
let pending;
export function database(){
  if(!pending)pending=(async()=>{const db=await SQLite.openDatabaseAsync('reconhece-ai.db');await db.execAsync(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS cache (user_id INTEGER PRIMARY KEY, content TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, type TEXT NOT NULL, uri TEXT NOT NULL, created TEXT NOT NULL);`);return db;})().catch(e=>{pending=null;throw e;});
  return pending;
}
export async function saveRecords(id,rows){await (await database()).runAsync('INSERT INTO cache VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET content=excluded.content,updated=excluded.updated',id,JSON.stringify(rows),new Date().toISOString());}
export async function loadRecords(id){const x=await (await database()).getFirstAsync('SELECT content,updated FROM cache WHERE user_id=?',id);return x?{rows:JSON.parse(x.content),updated:x.updated}:null;}
export async function addMedia(id,type,uri){await (await database()).runAsync('INSERT INTO media(user_id,type,uri,created) VALUES(?,?,?,?)',id,type,uri,new Date().toISOString());}
export async function listMedia(id){return (await database()).getAllAsync('SELECT * FROM media WHERE user_id=? ORDER BY id DESC',id);}
export async function deleteMedia(id,mediaId){await (await database()).runAsync('DELETE FROM media WHERE user_id=? AND id=?',id,mediaId);}
