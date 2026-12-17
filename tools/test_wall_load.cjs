const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const window=new EventTarget();
let bar;
const host={after(node){bar=node}};
const document={createElement(){return {setAttribute(){},append(...nodes){this.children=nodes},remove(){this.removed=true}}}};
const timers=[];
const Image=class { set src(value){queueMicrotask(()=>value==='broken'?this.onerror():this.onload());} };
const URL={createObjectURL:b=>b.url,revokeObjectURL(){}};
vm.runInNewContext(fs.readFileSync(require.resolve('../room-album.js'),'utf8'),
  {window,document,URL,Image,setTimeout(fn){timers.push(fn)},clearTimeout(){}});
(async()=>{
  let active=0,max=0;
  const counts={};
  const wall=window.LynnRoomAlbum.createWall(host,async id=>{
    active++;max=Math.max(max,active);
    await wait();active--;
    const n=counts[id]=(counts[id]||0)+1;
    if(id===1&&n===1)throw Error('timeout');
    if(id===2&&n<=3)throw Object.assign(Error('busy'),{status:503});
    if(id===3&&n===1)throw Object.assign(Error('denied'),{status:401});
    return {size:100,type:'image/jpeg',url:id===4&&n===1?'broken':'blob:'+id};
  });
  const frames=Array.from({length:12},(_,i)=>wall.loadFrame(i+1));
  assert.equal(wall.loadFrame(1),frames[0]);
  await Promise.all(frames.slice(4));
  await wait();
  assert.equal(max,3);
  while(timers.length){timers.shift()();await wait();await wait()}
  assert.equal(counts[3],1);
  assert.equal(counts[2],3);
  assert.equal(counts[4],2);
  assert.equal(bar.hidden,false);
  assert.equal(await wall.loadURL(3),'blob:3');
  assert.equal(await frames[2],'blob:3');
  bar.children[1].onclick();
  (await Promise.all(frames)).forEach((v,i)=>assert.equal(v,'blob:'+(i+1)));
  assert.equal(bar.hidden,true);
  assert.equal(counts[2],4);
  assert.equal(counts[1],2);
  const pending=wall.loadFrame(20);
  wall.destroy();
  assert.equal(await pending,null);
  assert.ok(bar.removed);
  console.log('Wall queue, album recovery, decoding, manual retry and cleanup OK');
})().catch(e=>{console.error(e);process.exitCode=1});
