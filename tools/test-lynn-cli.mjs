import assert from 'node:assert/strict';
import {run} from './lynn-draft.mjs';
import {randomUUID} from 'node:crypto';
const tokens={AI_CONTENT_TOKEN:'1'.repeat(64),AI_READ_TOKEN:'2'.repeat(64),LYNN_DRAFT_TOKEN:'3'.repeat(64)};
const receipts=[], requests=[], files=new Map();
let settings={env:tokens,out:text=>receipts.push(text),read:async()=>'<b>样本文字</b>',save:async(file,body,opts)=>{
  assert.equal(opts.flag,'wx');assert.equal(opts.mode,0o600);assert(!files.has(file));files.set(file,body);
},fetcher:async(raw,options)=>{
  const url=new URL(raw);assert.equal(url.origin,'https://lynn-words-sync.lynn-words-work.workers.dev');assert.equal(options.redirect,'error');
  requests.push([url.pathname,options.method,options.headers.Authorization]);
  if(url.pathname.endsWith('/drafts')){
    assert.equal(options.headers.Authorization,'Bearer '+tokens.LYNN_DRAFT_TOKEN);
    const body=JSON.parse(options.body);
    assert.deepEqual(Object.keys(body),['kind','text','requestId']);assert.equal(body.kind,'mood');
    return Response.json({id:body.requestId,status:'draft',createdAt:Date.parse('2026-12-19T16:01Z')},{status:201});
  }
  if(url.pathname.endsWith('/context')){
    assert.equal(options.headers.Authorization,'Bearer '+tokens.AI_READ_TOKEN);
    return Response.json({ok:true});
  }
  assert.equal(options.method,undefined);
  assert.equal(options.headers.Authorization,'Bearer '+tokens.AI_CONTENT_TOKEN);
  if(url.pathname.endsWith('/board')){
    const entries=url.searchParams.has('before') ? [
      {author:'david',eventId:'a',kind:'note',data:'erased'},
      {author:'lynn',eventId:'a',kind:'note',data:'keep'},
      {author:'lynn',eventId:'old',kind:'note',data:'legacy erased'}
    ] : [
      {author:'lynn',kind:'erase',data:{author:'david',id:'a'}},
      {author:'lynn',kind:'erase',data:'old'}
    ];
    return Response.json({section:'board',entries,nextBefore:url.searchParams.has('before')?null:2});
  }
  if(url.pathname.endsWith('/photos/7'))return new Response('fixture',{headers:{'Content-Type':'image/png'}});
  return Response.json({section:'messages',entries:[{id:url.searchParams.has('before')?1:2}],nextBefore:url.searchParams.has('before')?null:2});
}};
await assert.rejects(run(['publish','draft.txt'],settings));
await assert.rejects(run(['read','https://other.test'],settings));
assert.equal(requests.length,0);
await run(['stats','learning'],settings);
await run(['read','messages'],settings);
await run(['export','messages','my-private.json'],settings);
assert.deepEqual(JSON.parse(files.get('my-private.json')).collections.messages,[{id:2},{id:1}]);
await run(['read','board'],settings);
assert.deepEqual(JSON.parse(receipts.at(-1)).entries.map(x=>x.data),['keep']);
await run(['photo','7','picture.png'],settings);
assert(Buffer.isBuffer(files.get('picture.png')));
await run(['mood','today.txt',randomUUID()],settings);
assert.equal(JSON.parse(receipts.at(-1)).day,'2026-12-20');
assert.equal(requests.filter(x=>x[1]==='POST').length,1);
await assert.rejects(run(['read','messages'],{...settings,env:{LYNN_DRAFT_TOKEN:tokens.LYNN_DRAFT_TOKEN}}),/AI_CONTENT_TOKEN/);
console.log('CLI authorization separation, read pagination, owner local export and Beijing draft date passed.');
