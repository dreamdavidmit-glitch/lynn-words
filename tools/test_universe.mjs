import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './universe_fixture.mjs';
import {historical,day,matches} from '../universe/world.js';
const uid=()=>crypto.randomUUID();
test('scheduled time capsule long title and body stay private until delivery',async()=>{
  const {make,save,get}=session(),real=Date.now;let t=real();Date.now=()=>t;
  try{
    const name='很久以后的我们'.repeat(50),text='写给未来的你🌙'.repeat(5000);
    const letter=make('comet',{mode:'date',capsule:true,name,delivery:t+86400000,detail:{text,files:[]}});
    await save(letter);await get(letter,'care',404);t+=86400001;
    const r=await get(letter,'care');assert.equal(r.name,name);assert.equal(r.detail.text,text);
  }finally{Date.now=real;}
});

function session(){
  const {db,call}=fixture();
  async function api(role,path,method,data,status=200){
    const r=await call(role,'universe/'+path,method,data);
    assert.equal(r.status,status,role+' '+path+' '+r.status+(r.status!==status?' '+await r.clone().text():''));
    assert.equal(r.headers.get('cache-control'),'no-store');
    return r.headers.get('content-type').includes('application/json')?r.json():r.blob();
  }
  const make=(kind='star',extra={})=>({name:'New body',event:'2026-12-01',id:uid(),op:uid(),version:0,
    kind,audience:'private',style:{color:'#bbaaff',tags:['test']},detail:{text:'hello',files:[]},...extra});
  const save=(o,role='user',status=200)=>api(role,'items/'+o.id,'PUT',o,status);
  const state=(role='care')=>api(role,'state');
  const get=(o,who='care',status=200)=>api(who,'items/'+o.id,'GET',undefined,status);
  const update=(o,v,patch={})=>({...o,...patch,op:uid(),version:v});
  return {call,db,api,make,save,get,state,update};
}
test('authenticated identity, overrides, private searches and stale changes',async()=>{
  const {api,db,make,save,state,get,update}=session();
  const star=make('star',{author:'david'});
  for(const role of [null,'david-words'])await api(role,'state','GET',undefined,401);
  await save(star);await save(star); // same operation
  assert.equal((await state('user')).items.length,1);
  assert.equal((await get(star,'user')).author,'lynn');
  for(const role of ['care','admin']){
    await get(star,role,404);await save(update(star,1),role,404);
    assert.equal((await state(role)).items.length,0);
    assert.deepEqual((await api(role,'search','POST',{name:'body'})).ids,[]);
    await api(role,'items/'+star.id,'DELETE',{op:uid(),version:1},404);
  }
  await save(update(star,1,{audience:'david'}));await save(update(star,1),'user',409);
  assert.equal((await get(star)).detail.text,'hello');
  assert.equal((await api('care','search','POST',{tag:'test'})).ids[0],star.id);
  assert.equal((await api('care','history','POST',{to:'2026-11-30'})).ids.length,0);
  const r=await state();assert.equal((await api('care','state?since='+r.revision)).unchanged,true);
  db.exec('UPDATE auth_control SET generation=8');
  await get(star,'user',401);
});
test('author scopes on entries, live privacy on links, deletion, files and history',async()=>{
  const {db,make,api,save,state,get,update,call}=session();
  const id=uid(),buf=new Uint8Array(512000);buf.set([255,216,255]);
  assert.equal((await call('user','universe/files/'+id,'POST',buf)).status,200);
  const star=make('star',{detail:{text:'mine',files:[id]}}),b=make('star',{audience:'shared'});
  const file='files/'+id+'/'+star.id;
  await save(star);await save(b);
  assert.equal((await api('user',file)).size,buf.length);
  await api('care',file,'GET',undefined,404);
  await save(make('star',{detail:star.detail}),'care',400);
  await save(update(star,1,{audience:'shared'}));
  assert.equal((await api('care',file)).size,buf.length);
  const view=make('entry',{audience:'shared',parent:star.id});
  await save(view,'care');await save(update(view,1),'user',404);
  const group=make('constellation',{style:{edges:[[star.id,b.id]]},audience:'shared'});
  await save(group,'care');assert.equal((await get(group)).style.edges.length,1);
  await save(update(star,2));await get(star,'care',404);await get(view,'care',404);
  assert.equal((await get(group)).style.edges.length,0);
  await api('care',file,'GET',undefined,404);
  assert.ok(!(await state()).items.find(i=>i.id===star.id));
  assert.ok((await api('care','mine')).items.find(i=>i.id===view.id));
  await api('user','items/'+star.id,'DELETE',{op:uid(),version:3});
  assert.equal(db.prepare('SELECT count(*) AS n FROM universe_parts').get().n,0);
  assert.equal(db.prepare('SELECT detail FROM universe_items WHERE id=?').get(star.id).detail,'{}');
});
test('delivery and agreement enforced on data and media by the server, not the requesting clock',async()=>{
  const {api,make,save,get,state,call}=session();
  const real=Date.now;let t=real(); Date.now=()=>t;
  try{
    const f=uid();
    await call('care','universe/files/'+f,'POST',new Uint8Array([255,216,255,1,2,3,4,5,6,7,8,9]));
    const letter=make('comet',{mode:'agreement',delivery:t+90000,name:'Hidden',detail:{text:'Secret',files:[f]}});
    await save(letter,'care');
    const r=await state('user');
    assert.equal(r.items.length,0);assert.equal(r.waiting[0].delivery,t+90000);
    assert.doesNotMatch(JSON.stringify(r),/Hidden|Secret/);
    await api('user','files/'+f+'/'+letter.id,'GET',undefined,404);
    await get(letter,'user',404);
    await api('user','items/'+letter.id,'PATCH',{action:'agree'});
    await get(letter,'user',404);
    t+=90000;
    assert.equal((await get(letter,'user')).detail.text,'Secret');
    assert.equal((await api('user','files/'+f+'/'+letter.id)).size,12);
    const cancel=make('comet',{mode:'date',delivery:t+1000});
    await save(cancel);await api('user','items/'+cancel.id,'DELETE',{op:uid(),version:1});
    t+=1001;await get(cancel,'care',404);
  }finally{Date.now=real;}
});
test('wish completion is atomic, marks are viewer-specific, private planets are independent',async()=>{
  const {api,make,save,state,get}=session();
  const wish=make('wish');await save(wish);
  const star=make('star',{audience:'shared',wish:wish.id,wishVersion:1});
  await save(star);await save(star);
  await save({...star,id:uid(),op:uid()},'user',409);
  assert.equal((await get(wish,'user')).style.link,star.id);
  await api('care','items/'+star.id,'PATCH',{action:'pin',value:true});
  assert.ok((await get(star)).pinned);assert.ok(!(await get(star,'user')).pinned);
  await save(make('personal'));await save(make('personal'),'user',409);
  await save(make('personal'),'care');
  assert.equal((await state()).items.length,2);
  await save(make('star',{detail:{url:'javascript:alert(1)'}}),'care',400);
});
test('no pose without a live two-person invitation; exit clears pose',async()=>{
  const {api,db}=session();const nonce=uid(),pose=[1,2,3,4,5,6];
  const doIt=(who,action,status)=>api(who,'camera','POST',{nonce,action,pose},status);
  await doIt('care','pose',404);
  await doIt('care','invite');await doIt('care','accept',404);
  await doIt('user','accept');await doIt('care','pose');
  assert.deepEqual((await doIt('user','pose')).pose,pose);
  await doIt('care','leave');await doIt('user','pose',404);
  assert.equal(db.prepare('SELECT count(*) AS n FROM universe_cameras').get().n,0);
});
test('Beijing midnight, two history axes and atlas matching',()=>{
  const created=Date.parse('2026-12-01T16:00:00Z'),o={created,event:'2026-11-23',name:'冬日',style:{tags:['雪']}};
  assert.equal(day(created),'2026-12-02');
  assert.ok(historical(o,'event','2026-11-30','month'));
  assert.ok(!historical(o,'created','2026-12-01','all'));
  assert.ok(matches(o,{word:'雪'}));
});

test('multi-page atlas, search, export and revoked access across pages',async()=>{
  const {api,save,make,update}=session();
  const records=Array.from({length:83},(_,n)=>make('star',{
    name:'Winter '+n,audience:'shared',event:'2020-01-02',
    style:{category:'旅行',tags:['雪地'],join:true}
  })).sort((a,b)=>a.id.localeCompare(b.id));
  for(const item of records)await save(item);
  const first=await api('care','state'),last=await api('care','state?after='+first.next);
  assert.equal(first.revision,last.revision);
  assert.deepEqual([...first.items,...last.items].map(o=>o.id),records.map(o=>o.id));
  assert.equal(last.next,null);
  assert.equal((await api('care','search','POST',{category:'旅行',tag:'雪地',name:'winter',after:first.next})).ids.length,3);
  assert.equal((await api('care','history','POST',{axis:'created',to:'2020-01-02'})).ids.length,0);
  assert.equal((await api('user','mine')).items.length,40);
  assert.equal((await api('care','mine')).items.length,0);
  await save(update(records.at(-1),1,{audience:'private'}));
  const next=await api('care','state?after='+first.next);
  assert.notEqual(first.revision,next.revision);assert.equal(next.items.length,2);
  assert.equal((await api('care','history','POST',{to:'2020-01-02',after:first.next})).ids.length,2);
  await api('care','state?after=invalid','GET',undefined,400);
  await api('care','history','POST',{to:'2026-02-29'},400);
});
test('one active client cannot extend camera sharing alone after a disconnect',async()=>{
  const {api,db}=session(),nonce=uid(),pose=[3,8,2,0,0,1];
  const act=(who,action,status)=>api(who,'camera','POST',{nonce,action,pose},status);
  const real=Date.now;let now=real();Date.now=()=>now;
  try{
    await act('care','invite');await act('user','accept');await act('user','pose');
    await act('care','pose');
    for(let i=0;i<4;i++){now+=10000;assert.equal((await act('care','pose')).pose,null);}
    now+=6000;await act('care','pose',404);
    assert.equal(db.prepare('SELECT count(*) AS n FROM universe_cameras').get().n,0);
  }finally{Date.now=real;}
});
test('learning summaries never return the other profile or raw vocabulary history',async()=>{
  const {api,db}=session();
  db.prepare('INSERT INTO milestones VALUES(?,?)').run('Lynn milestone','2026-12-11T18:00:00Z');
  db.prepare('INSERT INTO david_word_progress VALUES(1,?)').run(JSON.stringify({state:{words:{secret:{correct:1}},lists:{A1:{groups:['first']}}}}));
  const left=await api('user','learning'),right=await api('care','learning');
  assert.equal(left.milestones[0].title,'Lynn milestone');
  assert.equal(right.learned,1);assert.equal(right.listening,1);
  assert.doesNotMatch(JSON.stringify(right),/Lynn|secret/);
  assert.equal(left.learned,0);
});

test('the same reference is filtered within films, galleries, stories, archive and live flight',async()=>{
  const {state,save,get,make,api,update}=session();
  const star=make('star',{audience:'shared',style:{xyz:[1.3,4,7],serial:'0617'}});
  await save(star);
  const arrangement=[];
  for(const kind of ['film','story','exhibit']){
    const o=make(kind,{audience:'shared',style:{frames:[{ref:star.id,caption:'hidden caption',pose:[1,2,3,4,5,6]},{ref:'home'}]}});
    await save(o,'care');arrangement.push(o);
    assert.equal((await get(o)).style.frames.length,2);
  }
  const nonce=uid();
  const live=(who,action)=>api(who,'camera','POST',{nonce,action,pose:[0,1,3,0,0,0],target:star.id,
    flight:{ship:[0,3,2,0,0,-1],seats:true,secret:'ignored'}});
  await live('user','invite');await live('care','accept');await live('user','pose');
  const first=await live('care','pose');assert.equal(first.target,star.id);assert.ok(first.flight.seats);
  assert.equal(first.flight.secret,undefined);
  await save(update(star,1,{audience:'private'}));
  assert.equal((await live('care','pose')).target,undefined);
  const projected=await state();
  assert.doesNotMatch(JSON.stringify(projected),new RegExp(star.id+'|hidden caption'));
  assert.doesNotMatch(JSON.stringify(await api('care','mine')),new RegExp(star.id+'|hidden caption'));
  for(const o of arrangement)assert.deepEqual((await get(o)).style.frames.map(f=>f.ref),['home']);
  await save({...arrangement[0],id:uid(),op:uid()},'care',404);
});
test('only the owner edits their flight deck, planet, landmarks and memorial dates',async()=>{
  const {make,save,api,state,update,get}=session();
  for(const kind of ['vessel','landmark','occasion','creature']){
    const o=make(kind,{style:{ground:[2,4],site:'knowledge',insignia:'D',festival:'birthday',xyz:[.1,42,0],roughness:.66}});
    await save(o,'care');
    const copy=await get(o);assert.deepEqual(copy.style.xyz,o.style.xyz);assert.equal(copy.style.roughness,.66);
    await save(update(o,1),'user',404);await get(o,'user',404);
    assert.equal((await state('user')).items.length,0);
    if(kind==='vessel')await save({...o,id:uid(),op:uid()},'care',409);
    if(kind==='landmark')await save(update(o,1,{style:{ground:[2,44]}}),'care',400);
  }
  await save(make('planet',{style:{xyz:[0,999,0]}}),'user',400);
  await save(make('film',{style:{frames:[{ref:'home',pose:[1,2,3]}]}}),'user',400);
  await save(make('settings',{audience:'shared',style:{bookmarks:['home','not-a-body']}}));
  const prefs=(await state('user')).items[0];assert.deepEqual(prefs.style.bookmarks,['home']);assert.equal(prefs.audience,'private');
});
test('bounded embedded glTF, private model transport, invalid external resources and excessive geometry',async()=>{
  const {make,save,call,api}=session();
  const file=uid(),mime={'Content-Type':'model/gltf+json'};
  const points=new Float32Array([0,0,0,0,1,0,1,0,0]);
  const doc={asset:{version:'2.0'},buffers:[{byteLength:36,uri:'data:application/octet-stream;base64,'+Buffer.from(points.buffer).toString('base64')}],
    bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,count:3,type:'VEC3',componentType:5126}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}]};
  async function upload(d,id=file){
    const res=await call('user','universe/files/'+id,'POST',Buffer.from(JSON.stringify(d)),mime);
    return res.status;
  }
  assert.equal(await upload({...doc,images:[{uri:'https://assets.example/photo.jpg'}]},uid()),400);
  assert.equal(await upload({...doc,accessors:[{...doc.accessors[0],count:80000}]},uid()),400);
  assert.equal(await upload({...doc,buffers:[{uri:'../secret.bin'}]},uid()),400);
  assert.equal(await upload(doc),200);
  const marker=make('landmark',{style:{ground:[1,1],prop:'custom',model:file},detail:{files:[file]}});
  await save(marker,'care',400);await save(marker);
  await api('care','files/'+file+'/'+marker.id,'GET',undefined,404);
  assert.equal((await api('user','files/'+file+'/'+marker.id)).type,'model/gltf+json');
});
