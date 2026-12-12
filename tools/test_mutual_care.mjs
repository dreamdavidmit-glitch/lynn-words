import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/src/worker.js';

const db=new DatabaseSync(':memory:'),migrations=new URL('../cloudflare/migrations/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
const DB={prepare(sql){
  const stmt=db.prepare(sql);
  function bind(...values){return {first:async()=>stmt.get(...values)??null,
    all:async()=>({results:stmt.all(...values)}),run:async()=>({meta:stmt.run(...values)})};}
  return Object.assign(bind(),{bind});
}};
const SESSION_SECRET='local-reverse-care-test',origin='https://lynn.test',env={DB,SESSION_SECRET,ALLOWED_ORIGIN:origin};
const lynn='/daily/david/care/',david='/care'+lynn,save='/david/word-state';
let now=Date.parse('2026-12-03T05:00:00Z');
const realNow=Date.now;
Date.now=()=>now;
function token(role){
  const stamp=Math.floor(now/1000),data=Buffer.from(JSON.stringify({iat:stamp,exp:stamp+180,role,generation:1})).toString('base64url');
  return data+'.'+createHmac('sha256',SESSION_SECRET).update(data).digest('base64url');
}
async function req(role,path,method='GET',body,status=200){
  const headers=new Headers({Origin:origin});
  if(role)headers.set('Authorization','Bearer '+token(role));
  const image=body instanceof Uint8Array;
  if(body)headers.set('Content-Type',image?'image/webp':'application/json');
  const r=await worker.fetch(new Request(origin+path,{method,headers,body:image?body:body?JSON.stringify(body):undefined}),env);
  assert.equal(r.status,status,`${role} ${method} ${path}: ${await r.clone().text()}`);
  return r.headers.get('Content-Type')?.startsWith('image/')?new Uint8Array(await r.arrayBuffer()):r.json();
}
try{
  const day='2026-11-30',calendar='/daily/david',own='/care'+calendar;
  const edit={day,note:'November',level:'good',calendarEdit:true};
  await req('care',own,'PUT',{...edit,calendarEdit:false},409);
  await req('care',own,'PUT',edit);
  await req('care',own,'PUT',{...edit,note:'edited'});
  await req('user',own,'PUT',edit,401);
  for(const bad of ['2026-12-04','2026-02-30']){
    await req('care',own,'PUT',{...edit,day:bad},400);
    await req('user','/mood','POST',{date:bad,level:'good'},400);
  }
  for(const note of ['first','second'])await req('user','/mood','POST',{date:day,level:'low',note},201);
  const past=await req('user',calendar+'?day='+day);
  assert.equal(past.entries.lynn.note,'second');assert.equal(past.entries.david.note,'edited');
  assert.equal((await req('care',own)).mood,null);
  assert.deepEqual((await req('care',own+'?month=2026-11')).days,{david:[day],lynn:[day]});
  await req(null,lynn+'overview','GET',null,401);
  await req('user',david+'inbox','GET',null,401);
  await req('david-words',david+'inbox','GET',null,401);
  await req('care',lynn+'company','POST',{active:true},401);
  await req('user',lynn+'company','POST',{active:true});
  assert.equal((await req('care',david+'inbox')).companion.active,true);
  assert.equal((await req('care','/care/companion')).companion.active,false);
  const scheduledFor=new Date(now+60000).toISOString();
  await req('user',lynn+'note','POST',{body:'明天也慢慢来。',scheduledFor},201);
  await req('user',lynn+'note','POST',{body:'这封撤回。',scheduledFor},201);
  const items=(await req('user',lynn+'overview')).notes;
  await req('user',lynn+'note/'+items.find(x=>x.body==='这封撤回。').id,'DELETE');
  assert.equal((await req('care','/care/messages')).messages.length,0);
  now+=65000;
  await Promise.all([req('care','/care/messages'),req('care','/care/messages')]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM messages WHERE body=? AND sender='lynn'").get('明天也慢慢来。').n,1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM messages').get().n,1);
  await req('user',lynn+'surprise','POST',{body:'打开以后才会出现的正文',gift:'🎁',unlockDate:'2026-12-04'},201);
  const id=(await req('user',lynn+'overview')).letters[0].id;
  await req('care',david+'surprise/'+id,'POST',null,409);
  const bytes=new Uint8Array(readFileSync(new URL('../assets/checkin/checkin-01.webp',import.meta.url)));
  await req('user',lynn+'card?date=2026-12-03','PUT',bytes,409);
  await req('user',lynn+'card?date=2026-12-04','PUT',bytes);
  assert.deepEqual(await req('user',lynn+'image?date=2026-12-04'),bytes);
  await req('care',david+'image?date=2026-12-04','GET',null,409);
  assert.equal((await req('care','/care/daily/card')).card.custom,false);
  now=Date.parse('2026-12-03T16:00:00Z');
  const hidden=await req('care',david+'inbox');
  assert.equal(hidden.letters.length,1);assert(!JSON.stringify(hidden).includes('打开以后'));
  assert.equal(hidden.companion.active,false);
  await req('user',david+'surprise/'+id,'POST',null,401);
  await req('care',david+'surprise/'+id,'POST',null,409);
  await req('care',david+'image?date=2026-12-04','GET',null,409);
  const checked=await req('care',david+'check-in','POST');
  assert.equal(checked.card.custom,true);
  assert.equal((await req('care',david+'check-in','POST')).checkedAt,checked.checkedAt);
  assert.deepEqual(await req('care',david+'image?date=2026-12-04'),bytes);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM daily_checkins').get().n,0);
  const progress={app:'reading30',state:{version:2,startDate:'2026-12-03',lists:{},activity:{},words:Object.fromEntries(Array.from({length:100},(_,i)=>['w'+i,{attempts:1,correct:1,firstLearnedOn:'2026-12-04'}]))}};
  progress.state.words.w0.firstLearnedOn='2026-12-03';
  progress.state.words.w0.firstLearnedReportOn='2026-12-04';
  await req('david-words',save,'PUT',{revision:0,progress});
  const stats=await req('user','/daily/david/words');
  assert.equal(stats.days.at(-1).newWords,stats.readingGoal);
  assert.equal((await req('care',david+'inbox')).goalDone,true);
  assert.equal((await req('care',david+'surprise/'+id,'POST')).letter.body,'打开以后才会出现的正文');
  await req('user',lynn+'surprise/'+id,'DELETE',null,409);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM surprise_letters').get().n,0);
  const wish={body:'David 想添一个书架',requestKey:'4ce8ed24-a923-41b3-89ac-9c4c1d1c7b0e'};
  const newWish=(await req('care',david+'wishes','POST',wish,201)).wish;
  assert.equal((await req('care',david+'wishes','POST',wish,201)).wish.id,newWish.id);
  await req('care',david+'wishes/'+newWish.id,'POST',{status:'approved',cost:30},405);
  await req('user',lynn+'wishes/'+newWish.id,'POST',{status:'approved',cost:101},409);
  await req('user',lynn+'wishes/'+newWish.id,'POST',{status:'approved',cost:30});
  await req('user',lynn+'wishes/'+newWish.id,'POST',{status:'approved',cost:30});
  const wallet=await req('care',david+'wishes');
  assert.equal(wallet.available,70);
  assert.equal(wallet.spent,30);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM room_wishes').get().n,0);
  console.log('PASS: reciprocal auth, companionship, exactly-once schedule, cancellation, check-in picture, saved-goal surprise gate and independent wishlist balance');
}finally{Date.now=realNow;db.close();}
