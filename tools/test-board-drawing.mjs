import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {drawingPostAllowed,meteorDrawing,parseDrawing} from '../board-drawing.mjs';
import {run} from './lynn-draft.mjs';
const meteor=meteorDrawing(),serialized=JSON.stringify(meteor);
assert.deepEqual(parseDrawing(serialized),meteor);
const parse=value=>parseDrawing(JSON.stringify(value));
assert.throws(()=>parseDrawing('x'.repeat(16385)));
assert.throws(()=>parse({...meteor,role:'lynn'}));
const full={...meteor,strokes:Array.from({length:180},()=>({color:3,points:Array(256).fill(1023)}))};
assert.deepEqual(parse(full),full);
assert.throws(()=>parse({...full,strokes:[...full.strokes,meteor.strokes[0]]}));
assert.throws(()=>parseDrawing(' '.repeat(1024*1024)+serialized));
for(const bad of [{color:4,points:[1,2]},{color:2,points:[-1,2]},{color:2,points:[1,2,3]},
  {color:2,points:[1.5,2]},{color:2,points:[1,1024]},{color:2,points:[1,'2']},{color:2,points:[1,2],url:'https://example.com'}]){
  assert.throws(()=>parse({...meteor,strokes:[bad]}));
}
const state={role:'david',shared:true,ready:true,offline:false,queued:0,records:170,strokes:8};
assert(drawingPostAllowed(state));
assert(drawingPostAllowed({...state,strokes:9}));
assert(drawingPostAllowed({...state,records:180,capacity:360,strokes:180}));
for(const change of [{role:'lynn'},{shared:false},{ready:false},{offline:true},{queued:1},{records:173},{strokes:181}]){
  assert(!drawingPostAllowed({...state,...change}));
}
const dir=await mkdtemp(join(tmpdir(),'lynn-board-'));
try{
  const local=join(dir,'meteor.json'),custom=join(dir,'custom.json'),copied=join(dir,'copy.json');
  const opts={env:{},fetcher(){throw Error('draw must never use network')},out(){}};
  await run(['draw','meteor',local],opts);
  assert.deepEqual(parseDrawing(await readFile(local,'utf8')),meteor);
  await assert.rejects(run(['draw','meteor',local],opts),err=>err.code==='EEXIST');
  await writeFile(custom,JSON.stringify(full));
  await run(['draw','from',custom,copied],opts);
  assert.deepEqual(parseDrawing(await readFile(copied,'utf8')),full);
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Local drawing generation and validation, non-overwriting export, and sharing guards passed.');
