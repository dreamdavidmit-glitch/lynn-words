import assert from 'node:assert/strict';
import {createHmac,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from '../cloudflare/src/worker.js';

// Exercise the real routes, authentication and migrations on an in-memory store.
const db=new DatabaseSync(':memory:');
const dir=new URL('../cloudflare/migrations/',import.meta.url);
for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort()) {
  db.exec(readFileSync(new URL(name,dir),'utf8'));
}
const origin='https://inbox.test';
const plans=[];
const env={SESSION_SECRET:randomBytes(32).toString('hex'),ALLOWED_ORIGIN:origin,DB:{
  prepare(sql) {
    const s=db.prepare(sql);
    function bind(...args){
      return {
        all:async()=>{
          if(sql.includes('totals.unread'))plans.push(...db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(row=>row.detail));
          return {results:s.all(...args)};
        },
        run:async()=>({meta:s.run(...args)}),
        first:async()=>s.get(...args)??null
      };
    }
    return Object.assign(bind(),{bind});
  }
}};
const stamp=Math.floor(Date.now()/1000);
const auth=role=>{
  const payload=Buffer.from(JSON.stringify({role,iat:stamp,exp:stamp+180,generation:1})).toString('base64url');
  return 'Bearer '+payload+'.'+createHmac('sha256',env.SESSION_SECRET).update(payload).digest('base64url');
};
async function request(role,path,body,expected=body?201:200){
  const headers=new Headers({Origin:origin});
  if(role)headers.set('Authorization',auth(role));
  if(body)headers.set('content-type','application/json');
  const r=await worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify({body}):undefined}),env);
  assert.equal(r.status,expected,path);
  assert.match(r.headers.get('cache-control'),/no-store/);
  return r.json();
}
const count=()=>db.prepare('SELECT COUNT(*) n FROM messages').get().n;
const list='/messages',desk='/care/messages';
try {
  for(const [role,path] of [[null,list],[null,desk],['user',desk],['care',list],['david-words',desk]]){
    const rejected=await request(role,path+'?before=300',null,401);
    assert.equal(rejected.messages,undefined);
  }
  for(const arg of ['before=','before=0','before=-2','before=3.5','before=99999999999999999','before=9&before=8','since=0','before=10&since=3']) {
    await request('user',list+'?'+arg,null,400);
  }
  const empty=await request('user',list);
  assert.deepEqual(empty.messages,[]);
  assert.equal(empty.nextBefore,null);
  const t=new Date(Date.now()-80000).toISOString();
  db.prepare(`INSERT INTO room_photos(object_key,content_type,created_at,wall_slot,owner) VALUES('test-only','image/jpeg',?,0,'lynn')`).run(t);
  const first=await request('user',list,'第一封。\n下一行 <img src=x> ');
  for(let i=0;i<410;i++)await request(i%2?'user':'care',i%2?list:desk,'合成测试 '+i);
  assert.equal(count(),412);
  assert.equal((await request('care',desk)).unread,207);
  const l=await request('care',desk+'?read=1');
  assert.equal(l.unread,1);assert.equal(l.unreadPhotos,1);
  assert.equal(l.messages.length,100);
  assert.equal(l.nextBefore,313);
  const latest=l.messages.at(-1).id;
  for(const table of ['scheduled_messages','david_scheduled_messages']){
    db.prepare(`INSERT INTO ${table}(body,scheduled_for,created_at) VALUES(?,?,?)`).run(table,t,t);
  }
  const before=await request('user',list+'?read=1&before=313');
  assert.equal(count(),412,'paging must not deliver scheduled letters');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM messages WHERE sender='owner' AND read_at IS NULL").get().n,205,'paging does not change read receipts');
  assert.equal(before.messages.at(-1).id,312);
  const delta=await request('user',list+'?read=1&since='+latest);
  assert.equal(delta.messages.length,2);
  assert.deepEqual(delta.messages.map(m=>m.body),['scheduled_messages','david_scheduled_messages']);
  assert.equal(delta.unread,0);
  assert.equal(count(),414);
  const poll=await request('user',list+'?since=414');
  assert.equal(poll.messages.length,0);assert.equal(poll.receipts.length,100);
  assert.ok(poll.receipts.some(([id,time])=>id===413 && !!time));
  assert.ok(!JSON.stringify(poll).includes('合成测试'));
  const seen=[...l.messages];
  let cursor=l.nextBefore,pages=1;
  while(cursor){
    assert.ok(pages<7);
    const older=await request('care',desk+'?before='+cursor);
    assert.ok(older.messages.every(m=>m.id<cursor));
    seen.unshift(...older.messages);
    cursor=older.nextBefore;pages++;
    if(pages===2)await request('user',list,'翻页时新送达的信');
  }
  assert.deepEqual(seen.map(m=>m.id),Array.from({length:412},(_,i)=>i+1));
  assert.equal(seen[0].photoId,1);assert.equal(seen[1].body,first.message.body);
  assert.equal((await request('user',list+'?before=101')).nextBefore,null);
  assert.deepEqual((await request('user',list+'?before=1')).messages,[]);
  await request('care','/messages/photo/1/read','read',200);
  assert.equal((await request('care',desk+'?read=1')).unread,0);
  assert.equal(count(),415);
  assert.ok(plans.some(p=>p.includes('messages_pending_by_sender')));
  assert.ok(plans.every(p=>!p.includes('TEMP B-TREE')));
  console.log('Mailbox: 415 retained, 5 pages, scheduled delivery both ways, photo read, cursor and receipt checks, auth isolation, indexed unread OK');
} finally { db.close(); }
