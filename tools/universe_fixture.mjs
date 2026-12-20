// Isolated fixture. No remote URLs, bindings, real credentials or persistent storage.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHmac,randomUUID} from 'node:crypto';
import worker from '../cloudflare/src/worker.js';
export function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE auth_control(id INTEGER,generation INTEGER); INSERT INTO auth_control VALUES(1,7);');
  const sql=readFileSync(new URL('../cloudflare/migrations/0035_universe.sql',import.meta.url),'utf8');
  db.exec(sql);db.exec(sql);
  db.exec(`CREATE TABLE sync_state(id INTEGER,payload BLOB,encoding TEXT);
    CREATE TABLE milestones(title TEXT,achieved_at TEXT);
    CREATE TABLE david_word_progress(id INTEGER,payload TEXT);
    CREATE TABLE moods(id INTEGER,mood_date TEXT,feeling TEXT,level TEXT,note TEXT,created_at TEXT);
    CREATE TABLE david_daily_moods(day TEXT,level TEXT,note TEXT,updated_at TEXT);
    CREATE TABLE room_photos(id INTEGER PRIMARY KEY,owner TEXT,caption TEXT,content_type TEXT,created_at TEXT,taken_at TEXT,
      wall_slot INTEGER DEFAULT -1,frame_style TEXT,object_key TEXT,blob_data BLOB);
  `);
  function prepare(query){
    const stmt=db.prepare(query);
    const run=(args=[])=>({
      bind(...values){return run(values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v));},
      first(){return stmt.get(...args)||null;},
      all(){return {results:stmt.all(...args)};},
      run(){return {meta:stmt.run(...args)};},
      invoke(){return stmt.columns().length?this.all():this.run();}
    });
    return run();
  }
  const secret=randomUUID();
  const env={SESSION_SECRET:secret,ALLOWED_ORIGIN:'http://localhost',DB:{prepare,batch(stmts){
    db.exec('BEGIN');
    try{const out=stmts.map(s=>s.invoke());db.exec('COMMIT');return out;}
    catch(e){db.exec('ROLLBACK');throw e;}
  }}};
  function token(role){
    const payload=Buffer.from(JSON.stringify({role,generation:7,iat:Math.floor(Date.now()/1000),
      exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');
    return payload+'.'+createHmac('sha256',secret).update(payload).digest('base64url');
  }
  function call(who,path,method='GET',body,extra={}){
    const headers=new Headers(extra);
    if(who)headers.set('Authorization','Bearer '+token(who));
    if(body!=null&&!ArrayBuffer.isView(body)){headers.set('Content-Type','application/json');body=JSON.stringify(body);}
    return worker.fetch(new Request('http://localhost/'+path,{method,headers,body}),env);
  }
  return {db,call,env};
}
