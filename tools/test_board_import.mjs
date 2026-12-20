import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
const {db,call}=fixture();
for(const file of ['0013_room_live','0014_room_together','0017_room_hall_board']){
  db.exec(readFileSync(new URL('../cloudflare/migrations/'+file+'.sql',import.meta.url),'utf8'));
}
let sequence=0;
async function live(role,extra={},expected=200){
  const body={visit:'isolated-visitor',sequence:++sequence,pose:[0,1.6,0,0,0,0,0],boardSince:0,...extra};
  const r=await call(role,role==='user'?'room/live':'care/room/live','POST',body,{'Content-Length':String(Buffer.byteLength(JSON.stringify(body)))});
  assert.equal(r.status,expected);return r.json();
}
const make=()=>({id:crypto.randomUUID(),strokes:Array.from({length:180},(_,i)=>({color:i%4,points:[i,i,...Array(254).fill(1023)]}))});
const drawing=make();
await live(null,{drawing},401);
await live('user',{drawing},400);
await live('care',{drawing:{...drawing,strokes:[...drawing.strokes,drawing.strokes[0]]}},400);
await live('care',{drawing:{...drawing,strokes:[{color:1,points:[1024,0]}]}},400);
assert.equal((await live('care',{drawing})).drawingAccepted,true);
assert.equal((await live('care',{drawing})).board.length,180);
const received=(await live('user')).board;
assert.deepEqual(received.map(v=>v.data),drawing.strokes);
assert(received.every(v=>v.author==='david'));
assert.equal((await live('care',{drawing:make()})).board.length,360);
const rejected=await live('care',{drawing:make()});
assert.equal(rejected.drawingAccepted,false);assert.equal(rejected.board[0].id,received[0].id);
assert.equal((await live('user',{boardWrite:{kind:'erase',id:crypto.randomUUID(),data:{author:'david',id:received[1].id}}})).board.length,360);
assert.equal((await live('care',{drawing:{id:crypto.randomUUID(),strokes:drawing.strokes.slice(0,1)}})).drawingAccepted,true);
db.close();
console.log('PASS authenticated atomic 180, retry, peer replay, full protection, erase and reuse');