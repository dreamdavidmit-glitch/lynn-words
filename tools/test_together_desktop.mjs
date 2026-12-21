import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import {Group,Box3} from '../vendor/three/three.module.min.js';
import {dinnerSession,dinnerSeat} from '../room-dinner.js';
import {placeMemories,weatherMood} from '../room-keepsakes.js';
const require=createRequire(import.meta.url);
const curve=readFileSync(new URL('../curve.js',import.meta.url),'utf8');
const today='2026-12-17',yesterday='2026-12-16',now=new Date(today+'T12:00:00').getTime();
function mode(enabled){
  const window={addEventListener(){}};
  runInNewContext(curve,{window,document:{},localStorage:{getItem(){return enabled?'on':'off';}}});
  globalThis.DuoCurve=window.DuoCurve;
}
test('CET-4: opt-in only; confusion + slow shortens qualified interval, leaves ordinary stable answer unchanged',()=>{
  const m=require('../model.js');
  function sample(on,hard){
    mode(on);const deck=m.createDeck('demo',[{word:'word',meaning:'字'}],now-86400000);
    const id=deck.words[0].id,w=m.wordState(deck,id);
    Object.assign(w,{seen:true,lastSeenAt:now-86400000,intervalDays:10,repetitions:3,due:today,lastScheduled:yesterday,correct:6,wrong:hard?3:0,lapses:hard?1:0,confusions:hard?{x:2}:{}});
    m.answer(deck,id,true,m.DEFAULT_SETTINGS,now,{responseMs:hard?15000:2200});
    return w.intervalDays;
  }
  a.equal(sample(true,false),sample(false,false));a.ok(sample(true,true)<sample(false,true));
  delete globalThis.DuoCurve;
});
function listen(m,on,evidence,last=now-86400000){
  mode(on);const state=m.fresh(),w=m.wordState(state,'id');
  Object.assign(w,{lastSeenAt:last,intervalDays:8,repetitions:3,due:today,lastScheduled:yesterday,wrong:4,lapses:2,correct:4});
  state.hard.id={r:'spell',d:yesterday};
  const due=w.due;m.reviewInfo(state,'id',today,now);a.equal(w.due,due);
  m.answer(state,'id',true,today,now,evidence);
  return w.intervalDays;
}
test('independent recall adjusts only when enabled; no credit for rehearsal',()=>{
  const m=require('../listening/core.js');
  const orig=listen(m,false,'slow'),smart=listen(m,true,'slow');
  a.ok(smart<orig);a.equal(listen(m,true,'practice'),listen(m,false,'practice'));
  a.equal(listen(m,true,'recall',now-1000),listen(m,false,'recall',now-1000));
  delete globalThis.DuoCurve;
});
test('memories rest on furniture without a wall shelf or extra dinner bowl',()=>{
  const rooms=[new Group(),new Group()];
  a.deepEqual(placeMemories(rooms,{}),[]);
  const pieces=placeMemories(rooms,{book:1,photo:1,meal:1,twins:1});
  a.equal(pieces.length,4);
  const spots={book:[1,1.209],photo:[1,.875],twins:[0,.628]};
  for(const piece of pieces){
    if(piece.name==='memory:meal'){a.equal(piece.visible,false);continue;}
    const [room,top]=spots[piece.name.slice(7)];
    a.equal(piece.parent,rooms[room]);
    const bounds=new Box3().setFromObject(piece);
    a.ok(Math.abs(bounds.min.y-top)<.012,piece.name+' '+bounds.min.y);
    a.ok(bounds.max.y<1.65);
  }
  a.deepEqual([0,2,3,45,51,61,71,85,95].map(weatherMood),['晴','多云','阴','雾','雨','雨','雪','雪','雨']);
});

test('Dinner requires opposite roles at the table; resumes independently and preserves the first card',()=>{
  const make=role=>{
    const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
    const actor={role,pose:[...dinnerSeat(role).eye.toArray(),0,0,0,1]};
    actor.load=()=>actor.meal=dinnerSession(role,v=>actor.cues=v,storage);
    actor.load();return actor;
  };
  const l=make('lynn'),d=make('david');
  l.meal.sit();a.equal(l.meal.eat(),false);d.meal.sit();
  l.meal.receive(l);a.equal(l.meal.paired,false);
  l.meal.receive({...d,pose:l.pose});a.equal(l.meal.paired,false);
  l.meal.receive(d);d.meal.receive(l);a.ok(l.meal.eat());
  d.meal.leave();l.meal.receive(null);a.equal(l.meal.eat(),false);
  l.load();a.equal(l.meal.count,1);a.equal(d.meal.count,0);
  l.meal.sit();d.meal.sit();l.meal.receive(d);d.meal.receive(l);
  for(let i=0;i<3;i++)a.ok(l.meal.eat());
  a.equal(l.meal.eat(),false);a.equal(l.meal.card,'');
  d.meal.receive(l);
  for(let i=0;i<4;i++)a.ok(d.meal.eat());
  l.meal.receive(d);a.ok(d.meal.card);a.equal(l.meal.card,d.meal.card);
  a.equal(d.load().card,l.meal.card);
});

test('authenticated live room echoes dinner only for the other account',async()=>{
  const {fixture}=await import('./universe_fixture.mjs');
  const {db,call}=fixture();
  for(const file of ['0013_room_live','0014_room_together','0017_room_hall_board']){
    db.exec(readFileSync(new URL('../cloudflare/migrations/'+file+'.sql',import.meta.url),'utf8'));
  }
  let seq=0;
  const exchange=async(role,cues,expected=200)=>{
    const chair=dinnerSeat(role);
    const body={visit:'dinner-test-'+role,sequence:++seq,pose:[...chair.eye.toArray(),chair.facing,0,0,1],cues};
    const r=await call(!role?null:role==='lynn'?'user':'care',role==='lynn'?'room/live':'care/room/live','POST',body,{'Content-Length':String(Buffer.byteLength(JSON.stringify(body)))});
    a.equal(r.status,expected);return (await r.json()).peer;
  };
  const cues={},mock={getItem:()=>null,setItem:()=>{}};
  const l=dinnerSession('lynn',v=>cues.l=v,mock),d=dinnerSession('david',v=>cues.d=v,mock);
  l.sit();d.sit();await exchange(null,cues.d,401);
  await exchange('lynn',cues.l);
  d.receive(await exchange('david',cues.d));a.ok(d.eat());
  await exchange('david',cues.d);
  l.receive(await exchange('lynn',cues.l));a.equal(l.theirs,1);a.ok(l.eat());
  await exchange('lynn',cues.l);
  d.receive(await exchange('david',cues.d));a.equal(d.theirs,1);
});
