import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
const uid=()=>crypto.randomUUID();
function setup(){
 const {call,db}=fixture();
 const sql=readFileSync(new URL('../cloudflare/migrations/0037_word_reports_days.sql',import.meta.url),'utf8');
 db.exec(sql);db.exec(sql);
 const api=async(who,path,body,status=200)=>{
  const r=await call(who,path,body?'POST':'GET',body);
  assert.equal(r.status,status,path+' '+r.status+(r.status!==status?' '+await r.clone().text():''));
  assert.equal(r.headers.get('cache-control'),'no-store');return r.json();
 };
 return {call,api,db};
}
test('feedback role, validation, retries, reopen and privacy',async()=>{
 const {api}=setup(),p='word-reports',d={id:uid(),book:'四级',ref:'cet4-3',word:'minute',reason:'重音不对',playback:'本站录音',note:'<b>test</b>'};
 await api(null,p,d,401);await api('user',p,null,403);await api('david-words',p,d,403);
 await api('user',p,{...d,reason:'other'},400);
 await api('user',p,d);await api('user',p,d);
 await api('user',p,{...d,note:'different'},409);
 await api('user',p,{...d,id:uid(),book:'小窝听力'});
 await api('david-words',p,{...d,id:uid(),book:'词序阅读',author:'lynn'});
 const rows=(await api('care',p)).rows;assert.equal(rows.length,3);
 assert.equal(rows.find(x=>x.book==='词序阅读').author,'david');
 for(const role of ['user','david-words'])await api(role,p,{id:d.id,resolve:true},403);
 await api('care',p,{id:d.id,resolve:true});assert.equal((await api('care',p+'?closed=1')).rows.length,1);
 await api('care',p,{id:d.id,resolve:false});assert.equal((await api('care',p)).rows.length,3);
});
test('Beijing boundary, real counters, no backfill, immediate revocation',async()=>{
 const {api,db}=setup(),p='universe/days',old=Date.now;
 let t=Date.parse('2026-12-20T15:59:59Z');Date.now=()=>t;
 try{
  db.prepare('INSERT INTO david_word_progress VALUES(1,?)').run(JSON.stringify({state:{words:{x:{firstLearnedOn:'2026-12-20'},y:{firstLearnedOn:'2026-12-19'}}}}));
  await api(null,p,null,401);await api('david-words',p,null,403);
  await api('user',p+'?date=2026-12-20',null,400);
  await api('care',p,{share:true});
  assert.equal((await api('user',p)).counts.david,undefined);
  t+=1000;
  const a=await api('user',p);assert.equal(a.date,'2026-12-20');assert.deepEqual(a.counts,{lynn:0,david:1});
  assert.deepEqual((await api('care',p)).counts,{david:1});
  await api('care',p,{share:false});assert.deepEqual((await api('user',p)).counts,{lynn:0});
  await api('user',p+'?date=2026-02-30',null,400);
 }finally{Date.now=old;}
});
test('capsule: time only, no metadata, private photo, delivery and withdrawal',async()=>{
 const {api,call}=setup(),old=Date.now;
 let t=Date.parse('2026-12-20T15:59:59Z');Date.now=()=>t;
 try{
  const id=uid(),f=uid(),url='universe/items/'+id,file='universe/files/'+f+'/'+id;
  const doc={id,version:0,op:uid(),kind:'comet',capsule:true,mode:'date',delivery:t+2000,event:'2026-12-20',name:'secret-name',style:{},detail:{text:'private-story',files:[f]}};
  assert.equal((await call('care','universe/files/'+f,'POST',new Uint8Array([255,216,255,1,2,3,4,5,6,7,8,9]))).status,200);
  assert.equal((await call('care',url,'PUT',doc)).status,200);
  const box=await api('user','universe/days');assert.deepEqual(box.pending,[t+2000]);
  assert(!JSON.stringify(box).includes('secret-name'));assert(!JSON.stringify(box).includes(f));
  assert.equal((await api('user','universe/state')).items.length,0);
  await api('user',url,null,404);await api('user',file,null,404);
  t+=2000;const item=await api('user',url);assert.equal(item.detail.text,'private-story');assert.equal(item.style.capsule,true);
  assert.equal((await call('user',file)).status,200);
  assert.equal((await call('care',url,'DELETE',{op:uid(),version:item.version})).status,200);
  await api('user',file,null,404);await api('user',url,null,404);
 }finally{Date.now=old;}
});
