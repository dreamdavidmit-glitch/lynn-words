import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
import {cards} from '../math/daily-formulas.js';
import {matches} from '../math/check.js';
import {notebook} from '../math/transfer.js';
import {snapshot,emptyProgress,stamp,statistics} from '../math/progress.js';
import {progressId,publish} from '../math/share.js';
import {formulaPoints,formulasFor} from '../universe/formula-sky.js';

const sql=readFileSync(new URL('../cloudflare/migrations/0043_david_math_progress.sql',import.meta.url),'utf8');
const path='care/math-progress';
const now=Date.now()-10000;
const move=(index=0,at=now)=>({type:'move',op:randomUUID(),at,
  round:{ids:['atan','bc-itan'],rest:[],index,phase:'learn',right:0,retry:[]}});
const answer=(card='atan',correct=true,at=now)=>({type:'grade',op:randomUUID(),at,card,correct,round:null});
const send=(events,client=randomUUID(),after=0)=>({client,after,events});
function setup(t){
  const {db,call}=fixture();
  t.after(()=>db.close());
  db.exec(sql);db.exec(sql);
  const api=async (data,status=200)=>{
    const r=await call('care',path,data?'PUT':'GET',data);
    assert.equal(r.status,status);
    assert.equal(r.headers.get('cache-control'),'no-store');
    return r.json();
  };
  return {call,db,api};
}

test('math: private Care endpoint, no client role override or unrelated storage',async t=>{
  const {call,db,api}=setup(t);
  const request=send([answer()]);
  assert.deepEqual(await api(),{revision:0,progress:null,note:{mode:'missing'}});
  for(const role of [null,'user','david-words','guest']){
    for(const method of ['GET','PUT']){
      const r=await call(role,path+'?role=care',method,method==='PUT'?{...request,role:'care'}:undefined);
      assert.equal(r.status,401);assert.equal(r.headers.get('cache-control'),'no-store');
    }
  }
  assert.equal((await call('care',path,'DELETE')).status,405);
  assert.equal((await api()).revision,0);
  await api(send([answer('invalid')]),400);
  await api(send([{...answer(),correct:1}]),400);
  await api(send([{...move(),round:{...move().round,index:9}}]),400);
  await api(send([{...move(),round:{...move().round,ids:['atan','atan']}}]),400);
  await api({...request,oversize:'x'.repeat(66000)},413);
  await api(send([answer()],request.client,2),409);
  const p=await api(request);
  assert.equal(p.progress.today.tries,1);
  for(const name of ['universe_items','david_word_progress','sync_state'])
    assert.equal(db.prepare('SELECT COUNT(*) n FROM '+name).get().n,0);
  assert.equal((await call('user',path)).status,401);
  assert.equal((await call('user','universe/items/'+progressId)).status,404);
});

test('math: lost response, duplicate prefix, concurrent devices and late offline grade',async t=>{
  const {api}=setup(t);
  const a=randomUUID(),b=randomUUID(),first=answer(),second=answer('atan',true,now+1000);
  const sent=await api(send([first],a));
  assert.deepEqual(await api(send([first],a)),sent);
  const p=await api(send([first,second],a));
  assert.equal(p.progress.items.atan.tries,2);assert.equal(p.progress.today.right,2);
  assert.equal(p.progress.items.atan.due,now+600000);
  await api(send([answer()],a,1),409);
  await Promise.all([
    api(send([answer('sin',false,now+2000),move(1,now+3000)],a,2)),
    api(send([answer('cos',true,now+2000)],b))
  ]);
  const before=await api();
  assert.equal(before.progress.today.tries,4);
  assert.equal(before.progress.round.index,1);
  const after=await api(send([answer('atan',false,now-86400000)],b,1));
  assert.equal(after.progress.items.atan.last,now+1000);
  assert.equal(after.progress.items.atan.streak,2);
  assert.equal(after.progress.items.atan.tries,3);
  assert.deepEqual(after.progress.round,before.progress.round);
  assert.deepEqual(after.progress.today,before.progress.today);
  assert.equal(after.revision,5);
});

test('math: import v1 with allowed fields only; overlap does not replace schedules or preferences',async t=>{
  const {api,db}=setup(t);
  const legacy={items:{atan:{tries:3,streak:1,last:now,field:'never stored'}},
    today:{date:stamp(now),tries:2,right:1},round:move().round,dailyLimit:1,keys:['never stored'],silent:true};
  const seed=value=>send([{op:randomUUID(),type:'import',at:now,value}]);
  let p=await api(seed(legacy));
  assert.deepEqual(p.progress,snapshot(legacy));
  const again={...legacy,round:null,dailyLimit:2,items:{atan:{tries:2,streak:0,last:now-20000},sin:{tries:1,streak:1,last:now}}};
  p=await api(seed(again));
  assert.equal(p.progress.items.atan.tries,3);assert.equal(p.progress.items.atan.streak,1);
  assert.equal(p.progress.items.sin.tries,1);assert.equal(p.progress.dailyLimit,1);
  assert.equal(p.progress.today.tries,2);assert.deepEqual(p.progress.round,move().round);
  assert.doesNotMatch(db.prepare('SELECT payload FROM david_math_progress').get().payload,/never stored|silent|keys|answer/);
  const all=emptyProgress();
  for(const c of cards)all.items[c.id]={tries:3,streak:3,last:now};
  const full=await api(seed(all));
  assert.equal(Object.keys(full.progress.items).length,cards.length);
});

test('math: disjoint v1 attempts add, snapshots of the same history never double count',async t=>{
  const {api}=setup(t);
  const seed=card=>send([{op:randomUUID(),type:'import',at:now,value:{
    ...emptyProgress(),today:{date:stamp(now),tries:1,right:1},items:{[card]:{tries:1,streak:1,last:now}}
  }}]);
  await api(seed('atan'));
  const {progress}=await api(seed('sin'));
  assert.equal(progress.today.tries,2);assert.equal(progress.today.right,2);
  assert.deepEqual((await api(seed('sin'))).progress,progress);
});

test('math: legacy and current public totals light anonymous stars, never expose individual cards',async t=>{
  const {call,api,db}=setup(t);
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;delete globalThis.location;delete globalThis.sessionStorage;delete globalThis.window;});
  globalThis.location={pathname:'/care.html'};
  globalThis.sessionStorage={getItem:()=> 'mock'};
  globalThis.fetch=(url,o)=>call('care',new URL(url).pathname.slice(1),o.method,o.body&&JSON.parse(o.body));
  globalThis.window={LynnSync:{connected:()=>true,universe:p=>call('user','universe'+p)}};
  const book=await api(send([answer('bc-itan'),answer('bc-itan')]));
  const day=stamp(now),s={shared:0};
  assert.equal(formulaPoints(book.progress.items)[0].card.id,'bc-itan');
  await publish(s,statistics(book.progress,day),day,'first',book.note);
  const {note}=await api();
  assert.equal(note.mode,'shared');assert.equal(note.aligned,true);
  const items=(await (await call('user','universe/state')).json()).items;
  const lights=async()=>{
    location.pathname='/index.html';
    try{return await formulasFor({me:'lynn'},items);}finally{location.pathname='/care.html';}
  };
  const stars=await lights();
  assert.equal(stars.length,1);
  assert.deepEqual(Object.keys(stars[0]).sort(),['group','xyz']);
  const publicNote=await (await call('user','universe/items/'+progressId)).text();
  assert.doesNotMatch(publicNote,/bc-itan|dailyLimit|streak|receipts|round/);
  await publish(s,'AP Calculus BC · '+day+'\n已掌握 5 / 50 题',day,'auto');
  assert.equal((await lights()).length,5);
  await publish(s,'',day,'off');assert.equal((await api()).note.mode,'private');
  assert.equal((await lights()).length,0);
  const {version}=db.prepare('SELECT version FROM universe_items WHERE id=?').get(progressId);
  assert.equal((await call('care','universe/items/'+progressId,'DELETE',{version,op:randomUUID()})).status,200);
  assert.equal((await api()).note.mode,'deleted');
  assert.equal((await api()).progress.items['bc-itan'].tries,2);
});

test('math: approved summaries follow both browsers, never opt in a fresh browser on a missing note',async t=>{
  const {api,call}=setup(t);
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const original=globalThis.fetch;
  t.after(()=>{
    globalThis.fetch=original;
    if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage;
    delete globalThis.location;delete globalThis.sessionStorage;
  });
  const local=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>local.get(key)??null,setItem:(key,value)=>local.set(key,value)
  }});
  globalThis.location={pathname:'/care.html'};
  globalThis.sessionStorage={getItem:()=> 'mock'};
  let writes=0;
  globalThis.fetch=(url,o)=>{
    if(o.method==='PUT')writes++;
    return call('care',new URL(url).pathname.slice(1),o.method,o.body&&JSON.parse(o.body));
  };
  const at=Date.now(),day=stamp(at);
  const first=await api(send([answer('atan',true,at)]));
  const device=()=>notebook(()=>true,packet=>api(packet),['/'],()=>{});
  const privateBook=device();
  await privateBook.sync();
  assert.equal(privateBook.state.autoOff,true);
  assert.equal((await api()).note.mode,'missing');
  assert.equal(writes,0);
  const shared={shared:0};
  await publish(shared,statistics(first.progress,day),day,'first',first.note);
  local.clear();
  const device2=device();
  await device2.sync();
  assert.equal(device2.state.shared,shared.shared);
  const next=await api(send([answer('cos',true,at)]));
  assert.equal(next.note.aligned,false);assert.equal(next.note.previous,true);
  await publish(shared,statistics(next.progress,day),day,'auto',next.note);
  const last=await api(send([answer('sin',true,at)]));
  assert.equal(last.note.previous,true);
  assert.notEqual(device2.state.shared,last.note.version);
  await device2.sync();
  const final=await api();
  assert.equal(final.note.aligned,true);
  assert.equal(final.progress.today.tries,3);
  assert.equal(final.note.version,device2.state.shared);
  const v=writes;
  await device2.sync();assert.equal(writes,v);
  await publish(device2.state,'',day,'off');
  await device2.sync();
  assert.equal((await api()).note.mode,'private');
});

test('math: equivalent inverse functions, power grouping, logs, coefficients and all declared answers',()=>{
  for(const c of cards)for(const a of [c.answer,...c.aliases])assert.ok(matches(c,a),c.id+' '+a);
  for(const [id,input,expected] of [
    ['bc-itan','tan⁻¹(x) + C',true],['bc-itan','tan^-1 x + C',true],
    ['bc-itan','tan(x)arc+C',false],['bc-itan','car tan x+C',false],
    ['bc-itan','(tan x)^(-1)+C',false],['bc-itan','arctan(x)',false],
    ['iasin','sin⁻¹ x + C',true],['iacos','cos⁻¹(x)+C',true],
    ['atan','1/(x²+1)',true],['atan','1/1+x²',false],['atan','1/(1+x⁴)',false],
    ['bc-sub','sin x²+C',true],['bc-sub','sin² x+C',false],
    ['tan','sec x²',false],['tan','sec(x)^2',true],['tan','sec² x',true],
    ['is','ln|tan(x)+sec(x)|+C',true],['is','ln(tan(x)+sec(x))+C',false],
    ['bc-iexp','e^(3x)*1/3+C',true],['bc-ftc','f(b)-f(a)',false],['bc-approx','5.30',true]
  ])assert.equal(matches(cards.find(c=>c.id===id),input),expected,id+' '+input);
});
