import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './universe_fixture.mjs';
import {moodLinks,linkedMood} from '../universe/mood-star.js';

test('daily stars keep date, version, owner and audience and leave manual stars alone',async()=>{
  const {db,call}=fixture(),date='2026-11-12';
  db.prepare("INSERT INTO moods VALUES(1,?,NULL,'good','after school','2026-11-12')").run(date);
  db.prepare("INSERT INTO david_daily_moods VALUES(?,'okay','sunset','2026-11-12')").run(date);
  function client(role){
    async function send(path,method,body){
      const r=await call(role,path,method,body);
      const result=await r.json();
      if(!r.ok)throw Object.assign(Error(result.error),{status:r.status});
      return result;
    }
    const api={
      state:()=>send('universe/state'),
      calendar:q=>send((role==='care'?'care/':'')+'daily/david?'+q),
      save:o=>send('universe/items/'+o.id,'PUT',o),
      del:o=>send('universe/items/'+o.id,'DELETE',{version:o.version,op:crypto.randomUUID()}),
      item:id=>send('universe/items/'+id)
    };
    return {...api,...moodLinks(role==='user'?'lynn':'david',api)};
  }
  const l=client('user'),d=client('care');
  await l.sync(date,'off');
  assert.equal((await l.state()).items.length,0);
  await l.save({id:crypto.randomUUID(),op:crypto.randomUUID(),name:'manual',version:0,event:date,kind:'star',audience:'private',style:{moodDay:date,tags:['心情']}});
  await l.sync(date,'private');
  const one=await l.find(date);
  assert.ok(linkedMood(one));assert.deepEqual(one.style.tags,['心情']);
  assert.equal((await d.state()).items.length,0);
  await d.sync(date,'shared');
  assert.equal((await l.item((await d.find(date)).id)).detail.text,'sunset');
  db.prepare("INSERT INTO moods VALUES(2,?,NULL,'excited','rainbow','2026-11-13')").run(date);
  await l.sync(date,'shared',one);
  const newer=await l.find(date);
  assert.equal(newer.id,one.id);assert.equal(newer.version,2);
  assert.equal((await d.item(one.id)).detail.text,'rainbow');
  await assert.rejects(l.sync(date,'off',one),/别处修改/);
  await l.sync(date,'private',newer);
  await assert.rejects(d.item(one.id),{status:404});
  await l.sync(date,'off');
  assert.equal(await l.find(date),undefined);
  await l.sync(date,'private');
  assert.notEqual((await l.find(date)).id,one.id);
  assert.deepEqual((await l.state()).items.filter(i=>!linkedMood(i)).map(i=>i.name),['manual']);
});
