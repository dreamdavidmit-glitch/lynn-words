import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {ingestDraft,draftInbox} from '../cloudflare/src/ai-drafts.js';
import worker from '../cloudflare/src/worker.js';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0036_david_ai_drafts.sql',import.meta.url),'utf8'));
const db={
  prepare(sql){return {bind(...args){return {sql,args,async all(){return {results:sqlite.prepare(sql).all(...args)}}}}}},
  async batch(batch){
    sqlite.exec('BEGIN');
    try {const result=batch.map(({sql,args})=>({results:sqlite.prepare(sql).all(...args)}));sqlite.exec('COMMIT');return result;}
    catch(e){sqlite.exec('ROLLBACK');throw e;}
  }
};
const token='a'.repeat(64), other='b'.repeat(64);
const env={AI_DRAFT_TOKEN:token,AI_READ_TOKEN:other,DB:db};
const url=new URL('https://example.test/ai/v1/drafts');
const care=new URL('https://example.test/care/ai-drafts');
const data={requestId:randomUUID(),kind:'mood',text:'测试 <script>alert(1)</script>'};
const run=(data,key=token,method='POST',e=env,now=Date.now())=>ingestDraft(
  new Request(url,{method,headers:{authorization:'Bearer '+key,'content-type':'application/json'},
    body:method==='POST'?JSON.stringify(data):undefined}),e,url,r=>r.headers.get('authorization').slice(7),(a,b)=>a===b,now);
const inspect=(owner,now=Date.now())=>draftInbox(new Request(care),env,care,async()=>owner,
  (req,env,data,status)=>Response.json(data,{status}),now);
assert.equal((await run(data,token,'POST',{DB:db})).status,404);
assert.equal((await run(data,token,'POST',{...env,AI_CONTENT_TOKEN:token})).status,404);
assert.equal((await run(data,other)).status,401);
assert.equal((await run(data,token,'GET')).status,405);
assert.equal((await run({...data,sendTo:'lynn'})).status,400);
assert.equal((await run({...data,text:' '})).status,400);
assert.equal((await run({...data,text:'字'.repeat(3001)})).status,400);
assert.equal((await run({...data,text:'字'.repeat(16000)})).status,413);
const first=await run(data);
assert.equal(first.status,201);
assert.equal((await first.json()).text,undefined);
assert.equal((await run(data)).status,200);
assert.equal((await run({...data,text:'不能替换'})).status,409);
assert.equal((await inspect(false)).status,401);
assert.equal((await worker.fetch(new Request(care),env)).status,401);
assert.equal((await worker.fetch(new Request(url),env)).status,401);
const inbox=await (await inspect(true)).json();
assert.equal(inbox.drafts.length,1);
assert.equal(inbox.drafts[0].text,data.text);
assert.deepEqual((await (await inspect(true,Date.now()+8*86400000)).json()).drafts,[]);
const fill=sqlite.prepare('INSERT INTO david_ai_drafts VALUES (?,?,?,?)');
for(let i=1;i<100;i++)fill.run(randomUUID(),'note','fixture',Date.now());
assert.equal((await run({...data,requestId:randomUUID()})).status,429);
assert.equal((await run(data)).status,200);
assert.equal((await run({...data,requestId:randomUUID()},token,'POST',env,Date.now()+8*86400000)).status,201);
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM david_ai_drafts').get().n,1);
console.log('Draft ingestion, authorization, isolation, replay, content limits, and expiry passed.');
