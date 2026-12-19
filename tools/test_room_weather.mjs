import assert from 'node:assert/strict';
import {beijingSky,dressWindows} from '../room-weather.js';
import {Group} from '../vendor/three/three.module.min.js';
const sky=t=>beijingSky(Date.parse('2026-12-21T'+t+':00+08:00'));
for(const [t,label] of [['04:59','深夜'],['06:30','晨光'],['12:00','午后'],['17:45','黄昏'],['20:00','夜色'],['23:59','深夜']])
  assert.equal(sky(t).label,label);
assert.equal(sky('12:00').noon,1);
assert.equal(sky('00:00').phase,1);
assert.equal(sky('12:00').phase,0);
assert.equal(sky('08:00').east,1);
assert.equal(sky('17:00').east,0);
for(const reduced of [true,false]){
  const rooms=['Lynn','David'].map(name=>Object.assign(new Group(),{name}));
  const step=dressWindows(rooms,reduced);
  const [pane,cloth]=rooms[0].children,pos=cloth.geometry.attributes.position;
  const start=pos.getX(pos.count-1);
  step(3,true,{david:true});
  assert.equal(pane.visible,true);
  assert.equal(rooms[1].children[0].visible,false);
  assert.equal(pos.getX(pos.count-1)===start,reduced);
  step(4,false,{});
  assert.equal(pane.visible,false);
}
