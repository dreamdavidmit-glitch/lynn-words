import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './universe_fixture.mjs';
import {locationFor,visibleSky,nearest} from '../universe/window-sky.js';
import {formulaPoints,formulasFor} from '../universe/formula-sky.js';
import {progressId,publish} from '../math/share.js';
import {buildTelescope} from '../room-telescope.js';
import {Group} from '../vendor/three/three.module.min.js';

test('window has stable, selectable coordinates and only unopened incoming mail',()=>{
  const id=crypto.randomUUID();
  const record=(kind,author='lynn',opened=false)=>({id,kind,author,style:{color:'#ddccff'},opened});
  const sky=visibleSky([record('star'),record('signal'),record('signal','david'),record('comet','lynn',true)],'david');
  assert.equal(sky.mail.length,1);
  const {x,y}=locationFor(id);
  assert.equal(nearest(sky.stars,x,y,.01).id,id);
  assert.equal(nearest(sky.stars,x+1,y,.01),null);
  assert.deepEqual(visibleSky([record('comet'),record('star')],'david').stars,sky.stars);
  const prefs={kind:'settings',author:'david',style:{reduce:true,quiet:true}};
  assert.equal(visibleSky([prefs],'david').quiet,true);
  assert.equal(visibleSky([prefs],'lynn').reduce,false);
});

test('both telescopes have finite, nondegenerate optics and stands',()=>{
  for(let i=0;i<2;i++){
    const group=buildTelescope(new Group());
    let n=0;
    group.traverse(o=>{
      if(!o.geometry)return;
      o.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(o.geometry.boundingSphere.radius)&&o.geometry.boundingSphere.radius>0);
      n++;
    });
    assert.ok(n>30);
  }
});

test('only the owner gets formula identities, revocation removes anonymous lights',async t=>{
  assert.deepEqual(formulaPoints({sin:{streak:2},cos:{streak:1}}).map(p=>p.card.id),['sin']);
  const {call,db}=fixture(),old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;delete globalThis.location;delete globalThis.sessionStorage;delete globalThis.window;db.close();});
  globalThis.location={pathname:'/care.html'};
  globalThis.sessionStorage={getItem:()=> 'mock'};
  globalThis.fetch=(url,o)=>call('care',new URL(url).pathname.slice(1),o.method,o.body&&JSON.parse(o.body));
  globalThis.window={LynnSync:{connected:()=>true,universe:p=>call('user','universe'+p)}};
  const state={shared:0},date='2026-12-18',text='AP Calculus BC · '+date+'\n累计练过 5 题 · 已掌握 3 / 50 题';
  await publish(state,text,date,'first');
  const items=(await (await call('user','universe/state')).json()).items;
  assert.ok(items.some(o=>o.id===progressId));
  location.pathname='/index.html';
  const stars=await formulasFor({me:'lynn'},items);
  assert.equal(stars.length,3);
  assert.ok(stars.every(p=>!p.card));
  location.pathname='/care.html';
  await publish(state,text,date,'off');
  location.pathname='/index.html';
  assert.deepEqual(await formulasFor({me:'lynn'},items),[]);
  assert.equal(visibleSky((await (await call('user','universe/state')).json()).items,'lynn').stars.length,0);
});
