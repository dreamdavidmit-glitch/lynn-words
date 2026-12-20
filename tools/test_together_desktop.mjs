import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import {Group,Box3} from '../vendor/three/three.module.min.js';
import {keepsakeShelf,weatherMood} from '../room-keepsakes.js';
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
test('no empty display case; both shelves face into the room below eye level, clear of furniture and walking space',()=>{
  for(const side of [-1,1]){
    const room=new Group();a.equal(keepsakeShelf(room,side,{}),null);
    const shelf=keepsakeShelf(room,side,{book:1,photo:1,meal:1,twins:1});
    const bounds=new Box3().setFromObject(shelf);
    a.ok(bounds.min.y>1 && bounds.max.y<1.75);
    a.ok(bounds.min.z>=-4.55 && bounds.max.z< -4.05);
    a.equal(Math.sign(shelf.position.x),side);
    a.equal(shelf.rotation.y,0);
    a.ok(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))<=6.87);
    a.ok(Math.min(Math.abs(bounds.min.x),Math.abs(bounds.max.x))>4.82);
    a.ok(shelf.children.length>10);
  }
  a.deepEqual([0,2,3,45,51,61,71,85,95].map(weatherMood),['晴','多云','阴','雾','雨','雨','雪','雪','雨']);
});
