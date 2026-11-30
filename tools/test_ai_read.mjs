import assert from 'node:assert/strict';
import {randomBytes,createHmac} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/src/worker.js';

const db=new DatabaseSync(':memory:');
const migrations=new URL('../cloudflare/migrations/',import.meta.url);
for(const f of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(f,migrations),'utf8'));
const day='2026-11-29', when=day+'T09:00:00Z', hidden='PRIVATE-FIXTURE-NOT-FOR-AI';
const token=randomBytes(32).toString('hex'),contentToken=randomBytes(32).toString('hex'),secret='fixture-site-session-secret';
const env={AI_READ_TOKEN:token,AI_CONTENT_TOKEN:contentToken,SESSION_SECRET:secret,ALLOWED_ORIGIN:'https://site.example',DB:{prepare(sql){
  const s=db.prepare(sql);
  const bind=(...values)=>({first:async()=>s.get(...values),all:async()=>({results:s.all(...values)})});
  return {...bind(),bind};
}}};
const url='https://worker.example/ai/v1/context';
const request=(key=token,query='',method='GET',e=env)=>worker.fetch(new Request(url+query,{
  method,headers:{Origin:'https://site.example',...(key?{Authorization:'Bearer '+key}:{})}
}),e);
db.prepare('INSERT INTO sync_state VALUES(1,4,?,?,?,?)').run(when,hidden,'identity',new TextEncoder().encode(JSON.stringify({
  state:{activeDeckId:'test',decks:[{id:'test',title:hidden,words:[{id:'a',word:hidden}],progress:{a:{seen:true,attempts:4,longTermSuccesses:1,firstSeenDate:day}}}],studyDays:[day]}
})));
db.prepare('INSERT INTO daily_checkins VALUES(?,?)').run(day,when);
db.prepare('INSERT INTO milestones(code,title,detail,achieved_at) VALUES(?,?,?,?)').run('first-study',hidden,hidden,when);
db.prepare('INSERT INTO messages(sender,body,created_at) VALUES(?,?,?)').run('lynn',hidden,when);
db.prepare('INSERT INTO moods(mood_date,level,note,created_at) VALUES(?,?,?,?)').run(day,'good',hidden,when);
db.prepare('INSERT INTO messages(sender,body,created_at) VALUES(?,?,?)').run('owner','second',when);
const board=db.prepare('INSERT INTO room_hall_board(client_id,author,kind,data) VALUES(?,?,?,?)');
board.run('a','lynn','note',JSON.stringify('晚上一起看窗景'));
board.run('b','david','stroke',JSON.stringify({color:'#fff',points:[[0,0],[1,1]]}));
board.run('c','lynn','erase',JSON.stringify('a'));
const photo=new Uint8Array(readFileSync(new URL('../assets/checkin/checkin-01.webp',import.meta.url)));
db.prepare('INSERT INTO room_photos(object_key,content_type,caption,created_at,blob_data) VALUES(?,?,?,?,?)')
  .run('server-storage-location','image/webp','相册图片',when,photo);
db.prepare('INSERT INTO room_corners(author,private_note,exhibit_note) VALUES(?,?,?)').run('lynn',hidden,'两人可见');
db.exec('PRAGMA query_only=ON');
const noDb={prepare(){throw Error('authorization must precede DB');}};
assert.equal((await request(token,'','GET',{...env,AI_READ_TOKEN:undefined,DB:noDb})).status,404);
assert.equal((await request(null,'','GET',{...env,DB:noDb})).status,401);
assert.equal((await request('f'.repeat(64),'','GET',{...env,DB:noDb})).status,401);
const iat=Math.floor(Date.now()/1000);
const payload=Buffer.from(JSON.stringify({role:'admin',iat,exp:iat+60,nonce:'fixture'})).toString('base64url');
const admin=payload+'.'+createHmac('sha256',secret).update(payload).digest('base64url');
assert.equal((await request(admin)).status,401);
assert.equal((await request(token,'','POST',{...env,DB:noDb})).status,405);
assert.equal((await request(token,'?section=messages')).status,400);
assert.equal((await request(token,'?section=status&section=learning')).status,400);
assert.equal((await request(null,'?token='+token)).status,401);
const reply=await request();
assert.equal(reply.status,200);
assert.equal(reply.headers.get('cache-control'),'no-store');
assert.equal(reply.headers.get('access-control-allow-origin'),null);
const text=await reply.text();
assert.ok(!text.includes(hidden) && !text.includes(token));
const data=JSON.parse(text);
assert.deepEqual(data.status,{service:'lynn-words-sync',ok:true});
assert.equal(data.learning.totals.remembered,1);
assert.equal(data.learning.days.find(d=>d.date===day).newWords,1);
assert.deepEqual(data.learning.decks,[{words:1,seen:1,remembered:1,active:true}]);
assert.deepEqual(data.milestones,[{code:'first-study',achievedAt:when}]);
assert.deepEqual(data.checkins,[day]);
assert.deepEqual(Object.keys(await (await request(token,'?section=status')).json()),['schemaVersion','generatedAt','status']);
const privacy=(path='',key=contentToken,method='GET',e=env)=>worker.fetch(new Request('https://worker.example/ai/v1/content'+path,{
  method,headers:key?{Authorization:'Bearer '+key}:{}
}),e);
assert.equal((await privacy('',contentToken,'GET',{...env,AI_CONTENT_TOKEN:token,DB:noDb})).status,404);
assert.equal((await privacy('/messages',token,'GET',{...env,DB:noDb})).status,401);
assert.equal((await privacy('/messages',admin,'GET',{...env,DB:noDb})).status,401);
assert.equal((await request(contentToken)).status,401);
for(const method of ['POST','PUT','PATCH','DELETE']){
  assert.equal((await privacy('/board',contentToken,method,{...env,DB:noDb})).status,405);
  assert.equal((await privacy('/messages',contentToken,method,{...env,DB:noDb})).status,405);
}
assert.equal((await privacy('/board?limit=51')).status,400);
assert.equal((await privacy('/auth')).status,404);
const sections=(await (await privacy()).json()).collections;
assert.ok(sections.includes('board')&&sections.includes('messages'));
for(const section of sections)assert.equal((await privacy('/'+section)).status,200,section);
const page1=await (await privacy('/messages?limit=1')).json();
assert.equal(page1.entries[0].body,'second');
const page2=await (await privacy('/messages?limit=1&before='+page1.nextBefore)).json();
assert.equal(page2.entries[0].body,hidden);
assert.equal(page2.nextBefore,null);
assert.equal(db.prepare('SELECT count(*) AS seen FROM messages WHERE read_at IS NOT NULL').get().seen,0);
const events=(await (await privacy('/board')).json()).entries.reverse();
assert.deepEqual(events.map(e=>e.kind),['note','stroke','erase']);
assert.equal(events[0].data,'晚上一起看窗景');
assert.equal(events[2].data,events[0].eventId);
assert.deepEqual(events[1].data.points,[[0,0],[1,1]]);
assert.ok(!(await (await privacy('/exhibits')).text()).includes(hidden));
const files=await (await privacy('/photos')).text();assert.ok(!files.includes('server-storage-location'));
const binary=await privacy('/photos/1');
assert.equal(binary.headers.get('content-type'),'image/webp');
assert.deepEqual(new Uint8Array(await binary.arrayBuffer()),photo);
db.close();
console.log('PASS AI read: disabled by default, dedicated token, no writes, no private content, scoped summaries');
console.log('PASS AI content: separate token, cursor history, board replay, photo bytes, no read receipts or writes');
