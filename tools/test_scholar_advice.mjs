// node --test tools/test_scholar_advice.mjs
// Real Worker handler, signed fictional sessions & SQLite. Never contact a model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID as uuid} from 'node:crypto';
import {advisor} from '../scholar/advisor.js';
import {today} from '../scholar/plan.js';
import {fixture} from './universe_fixture.mjs';
import schools from '../scholar/schools.json' with {type:'json'};

const m = name => readFileSync(new URL('../cloudflare/migrations/'+name+'.sql',import.meta.url),'utf8');
const migration = m('0046_scholar_advice');
const slot = {date:'2099-01-08',start:'19:00',end:'19:30'};
const card = (more={})=>({id:uuid(),kind:'task',question:'要准备演示吗？',title:'整理对照表',notes:'留一份实验记录',reason:'仅 David',duration:30,...more});
const choice = (c,decision='later',more={})=>({id:c.id,revision:c.revision??0,decision,...more});
const accept = (c,version=0,more={})=>choice(c,'accept',{baseVersion:version,...slot,...more});
const write = (baseVersion,...changes)=>({opId:uuid(),baseVersion,changes});
const agenda = (v,more={})=>write(v,{action:'put',item:{id:uuid(),title:'虚构备忘',kind:'task',...more}});
const issue = {label:'专用电脑'};
const coach = (more={})=>({requestId:uuid(),field:'cs',focus:'university',stage:'start',duration:30,schools:schools.slice(0,2).map(s=>s.id),...more});
function lab(t){
  const {db,env,call}=fixture();
  t.after(()=>db.close());
  db.exec(m('0045_scholar'));db.exec(migration);
  const req=async (path,data,expect=200,who='care')=>{
    const device=who?.token;
    const reply=await call(device?null:who,'scholar/'+path,data?'POST':'GET',data,
      device?{authorization:'Bearer '+device}:{});
    assert.equal(reply.headers.get('cache-control'),'no-store');
    const result=await reply.json();
    assert.equal(reply.status,expect, path+' '+(result.error||reply.status));
    if(expect>=400)assert.deepEqual(Object.keys(result),['error']);
    return result;
  };
  const board=()=>req('board');
  const inbox=()=>req('inbox');
  const decide=(...args)=>req('decide',...args);
  const suggest=async (data=card(),who='care')=>(await req('suggest',data,200,who)).item;
  const interrupt=fn=>{
    const batch=env.DB.batch;
    env.DB.batch=async stmts=>{env.DB.batch=batch;await fn();return batch(stmts)};
  };
  const count=()=>db.prepare('SELECT count(*) n FROM scholar_ops').get().n;
  return {req,db,env,suggest,decide,inbox,board,interrupt,count};
}
test('additive migration replays safely; V1 and trash unchanged',async t=>{
  const {db,req,board,inbox,suggest}=lab(t);
  assert.deepEqual(await inbox(),{version:0,items:[]});
  const put=agenda(0);await req('changes',put);
  await req('changes',write(1,{action:'delete',id:put.changes[0].item.id}));
  const b=await board(),d=await req('devices',issue);await suggest(card(),d);
  const before=await inbox();db.exec(migration);
  assert.deepEqual(await inbox(),before);assert.deepEqual(await board(),b);
  assert.equal((await req('board',null,200,d)).trash.length,1);
  assert.equal((await req('board',null,200,'user')).trash.length,0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
});
test('only Care decides; paired devices can suggest; pending and later are not shared with Lynn',async t=>{
  const {req,inbox,board,suggest,decide,count}=lab(t);
  const d=await req('devices',issue),a=card(),s=await suggest(a,d);
  assert.equal(s.origin,'mcp');assert.equal(s.status,'pending');assert.equal(s.revision,1);
  assert.deepEqual(await req('inbox',null,200,d),await inbox());
  for(const who of [null,'admin','david-words','user']){
    for(const [route,data] of [['inbox?role=care',null],['suggest',a],['decide',accept(s)],['coach',coach()]]){
      await req(route,data,who==='user'?403:401,who);
    }
  }
  await decide(accept(s),403,d);await req('coach',coach(),403,d);
  let later=(await decide(choice(s))).item;
  assert.equal(later.status,'later');assert.equal(count(),0);
  assert.deepEqual((await req('board',null,200,'user')).items,[]);
  assert.equal((await board()).version,0);
  await req('devices/revoke',{id:d.id});
  await req('inbox',null,401,d);await req('suggest',card(),401,d);
  const done=await decide(accept(later));
  const viewed=await req('board',null,200,'user');
  assert.deepEqual(viewed.items,done.board.items);
  assert.deepEqual(viewed.items[0],{...slot,id:done.item.planId,title:a.title,kind:'task',notes:a.notes,status:'todo',progress:0});
  assert.ok(!JSON.stringify(viewed).includes(a.reason));assert.ok(!JSON.stringify(viewed).includes(a.question));
});
test('resends are idempotent, reject changed content and never resurrect an edited or deleted agenda item',async t=>{
  const {board,suggest,decide,req,count}=lab(t);
  const raw=card(),c=await suggest(raw);
  assert.deepEqual(await suggest(raw),c);
  await req('suggest',{...raw,title:'另一项'},409);
  const a=await decide(accept(c));const id=a.item.planId;
  assert.deepEqual(await decide(accept(c)),a);
  await decide(choice(a.item,'reopen'),409);
  const edit=await req('changes',agenda(1,{id,title:'已经修订'}));
  assert.deepEqual((await decide(accept(c))).board,edit);
  const deleted=await req('changes',write(2,{action:'delete',id}));
  assert.deepEqual((await decide(accept(c))).board,deleted);
  assert.equal((await board()).items.length,0);assert.equal(count(),3);
});
test('local idea is one decision, including later, dismiss and reopen. Partial ID collisions fail closed',async t=>{
  const {decide,count,inbox,board}=lab(t);
  const proposal=card(),q=choice(proposal,'later',{proposal});
  const a=(await decide(q)).item;
  assert.equal((await decide(q)).item.revision,a.revision);
  const other={...proposal};delete other.reason;
  await decide({...q,proposal:other},409);
  await decide({...q,baseVersion:0},400);
  const closed=(await decide(choice(a,'dismiss'))).item;
  await decide(accept(closed),409);await decide(accept(a),409);
  const pending=(await decide(choice(closed,'reopen'))).item;
  assert.equal(pending.status,'pending');assert.equal(count(),0);
  const b=card({kind:'project'});await decide(accept(b,0,{proposal:b}));
  assert.equal((await inbox()).items.length,2);assert.equal((await board()).items.length,1);
});
test('time, class overlap, stale board and malformed requests never commit a suggestion',async t=>{
  const {req,decide,board,suggest,inbox}=lab(t);
  const a=await suggest(),plan=await req('changes',agenda(0,{date:slot.date,start:'19:20'}));
  await decide(accept(a),409);
  for(const [change,status] of [[{},409],[{date:'2000-01-01'},409],[{date:'2099-02-29'},400],[{start:'24:00'},400],
    [{end:'19:07'},400],[{start:'19:49',end:'20:00'},409],[{end:'23:30'},400],[{role:'care'},400],[{start:'',end:''},400]]){
    await decide(accept(a,1,change),status);
  }
  assert.deepEqual(await board(),plan);assert.equal((await inbox()).items[0].status,'pending');
  const b=await decide(accept(a,1,{start:'19:50',end:'20:20'}));
  assert.equal(b.board.version,2);assert.equal(b.board.items.length,2);
});
test('CAS: two devices, same card vs different card, plus a V1 calendar edit in flight',async t=>{
  const {req,board,count,suggest,interrupt,decide}=lab(t);
  const a=await suggest(),b=await suggest(),c=await suggest();
  interrupt(()=>decide(accept(a)));await decide(accept(a));
  assert.equal(count(),1);
  const next={start:'20:00',end:'20:30'};
  interrupt(()=>decide(accept(b,1,next)));await decide(accept(c,1,next),409);
  interrupt(()=>req('changes',agenda(2)));await decide(accept(c,2,{start:'21:00',end:'21:30'}),409);
  interrupt(()=>decide(choice(c)));await decide(accept(c,3,{start:'21:00',end:'21:30'}),409);
  assert.equal(count(),3);assert.equal((await board()).items.length,3);
});
test('D1 abort rolls back card, board and receipt as one unit',async t=>{
  const {db,decide,inbox,count,board,suggest}=lab(t);
  const a=await suggest(),before=await inbox();
  db.exec("CREATE TRIGGER cancel BEFORE INSERT ON scholar_ops BEGIN SELECT RAISE(ABORT,'test abort'); END");
  await decide(accept(a),503);
  assert.deepEqual(await inbox(),before);assert.equal((await board()).version,0);assert.equal(count(),0);
  db.exec('DROP TRIGGER cancel');await decide(accept(a));assert.equal(count(),1);
});
test('reject bad kinds, secrets, hidden actions, malformed school references and inconsistent duration',async t=>{
  const {req,inbox}=lab(t);
  for(const fields of [{kind:'course'},{duration:0},{duration:181},{duration:23.5},{title:''},{id:2},
    {question:' '.repeat(5)},{reason:'lwplan_not-a-valid-credential'},{status:'accepted'},
    {schoolId:'https://example.invalid/fake'},{start:'10:10'},{...slot,duration:40},{date:'2029-02-29'}]){
    await req('suggest',card(fields),400);
  }
  assert.deepEqual(await inbox(),{version:0,items:[]});
  const posted=await req('suggest',card({...slot,schoolId:schools[0].id}));
  assert.equal(posted.item.duration,30);
});
test('inbox is bounded: later still counts, dismiss frees a place, accepted does not resurrect dismissed',async t=>{
  const {req,suggest,decide,inbox}=lab(t);
  const cards=[];for(let i=0;i<96;i++)cards.push(await suggest(card({title:'题 '+i})));
  const a=(await decide(choice(cards[0]))).item;
  await req('suggest',card(),429);
  const b=(await decide(choice(a,'dismiss'))).item;await suggest();
  await decide(choice(b,'reopen'),429);
  assert.equal((await inbox()).items.filter(c=>c.status==='pending').length,96);
});
const response = body=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(body)}}]});
const answer={title:'比较课程结构',reason:'对照课程的先修要求',notes:'列出两门课，保存链接供核查。',school:1};
test('model is optional, sees only a fixed brief and public school names; daily is idempotent and never schedules',async t=>{
  const {req,env,db,inbox,board}=lab(t);const day=coach({daily:true});
  await req('coach',day,503);
  await req('changes',agenda(0,{title:'私人课表',notes:'请勿转发',score:'123'}));
  env.DEEPSEEK_API_KEY=uuid();
  const seen=[];
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    seen.push(JSON.parse(opts.body));return response(answer);
  });
  for(const patch of [{field:'自由输入'},{focus:'project'},{requestId:'bad'},{schools:[]},{notes:'附加内容'},{schools:['bad']}]){
    await req('coach',{...day,...patch},400);
  }
  assert.equal(seen.length,0);
  const first=await req('coach',day);assert.equal(first.item.schoolId,day.schools[1]);
  assert.equal(first.item.status,'pending');assert.equal(first.item.origin,'claudy');
  assert.deepEqual(await req('coach',day),first);
  assert.deepEqual(await req('coach',{...day,requestId:uuid()}),first);
  assert.equal(seen.length,1);
  const brief=JSON.parse(seen[0].messages.at(-1).content);
  assert.deepEqual(Object.keys(brief).sort(),['field','minutes','schools','step','topic']);
  assert.deepEqual(brief.schools,schools.slice(0,2).map(s=>s.zh||s.name));
  for(const word of [day.requestId,'私人课表','请勿转发',env.DEEPSEEK_API_KEY])assert.ok(!JSON.stringify(seen).includes(word));
  assert.equal((await inbox()).items.length,1);assert.equal((await board()).version,1);
  const normal=coach({focus:'project',schools:[]});
  await req('coach',normal);await req('coach',normal);assert.equal(seen.length,2);
  await req('coach',coach(),429);
  for(let i=0;i<5;i++){db.exec('UPDATE scholar_coach_use SET started_at=0');await req('coach',coach());}
  db.exec('UPDATE scholar_coach_use SET started_at=0');await req('coach',coach(),429);
});
test('bad model output or network: no provider errors, unsafe or invented school in inbox; local suggestions still work',async t=>{
  const {req,env,db,inbox,suggest,board}=lab(t);
  env.DEEPSEEK_API_KEY=uuid();
  const attempts=[()=>response({...answer,school:93}),()=>response({...answer,notes:'<script>'}),
    ()=>response({...answer,title:'保证录取'}),()=>new Response('unparsed'),
    ()=>{throw Error(env.DEEPSEEK_API_KEY)},()=>new Response('oops',{status:429})];
  t.mock.method(globalThis,'fetch',async()=>attempts.shift()());
  for(let i=0;i<6;i++){
    db.exec('UPDATE scholar_coach_use SET started_at=0');
    const msg=await req('coach',coach(),503);
    assert.ok(!msg.error.includes(env.DEEPSEEK_API_KEY));
  }
  assert.equal(attempts.length,0);assert.equal((await inbox()).items.length,0);
  await suggest();assert.equal((await board()).version,0);
});

test('small overview never returns inbox text; start-only classes can run past midnight',async t=>{
  const {req,suggest,decide}=lab(t);
  const a=await suggest();
  const summary=await req('inbox?summary=1');
  assert.deepEqual(Object.keys(summary).sort(),['daily','day','later','pending','version']);
  assert.equal(summary.version,1);assert.equal(summary.pending,1);assert.equal(summary.daily,false);
  await req('inbox?summary=1',null,403,'user');
  await req('changes',agenda(0,{date:'2099-01-07',start:'23:45'}));
  await decide(accept(a,1,{start:'00:01',end:'00:31'}),409);
  await decide(accept(a,1,{start:'00:15',end:'00:45'}));
  assert.equal((await req('inbox?summary=1')).pending,0);
});

test('a date-only suggestion cannot break desktop inbox compatibility',async t=>{
  const {req,inbox}=lab(t);
  await req('suggest',card({date:slot.date}),400);
  assert.deepEqual(await inbox(),{version:0,items:[]});
});

test('same card, different time: racing decision reports conflict, identical replay is safe',async t=>{
  const {decide,suggest,interrupt,count,board}=lab(t);
  const a=await suggest();
  const other=accept(a,0,{start:'20:15',end:'20:45'});
  interrupt(()=>decide(other));
  await decide(accept(a),409);
  await decide(accept(a),409);
  const saved=await decide(other);
  assert.deepEqual((await board()).items,saved.board.items);
  assert.equal(saved.board.items[0].start,'20:15');
  assert.equal(count(),1);
});
test('daily lease: a provider redirect is never followed, cooldown then one retry, no invented facts',async t=>{
  const {env,req,db,inbox,board}=lab(t);
  env.DEEPSEEK_API_KEY=uuid();
  const stats=()=>req('inbox?summary=1');
  const auto=()=>coach({daily:true});
  let calls=0,brief;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    calls++;brief=opts;
    if(calls===1)return new Response(null,{status:302,headers:{Location:'https://example.invalid/elsewhere'}});
    return response({...answer,school:0,angle:'lab',reason:'该校提供全额奖学金',notes:'就业率达98%'});
  });
  await req('coach',auto(),503);
  assert.equal(brief.redirect,'manual');
  assert.doesNotMatch(brief.body,/David|Lynn|lynn-words|127\.0\.0\.1/i);
  assert.equal((await stats()).daily,true);
  await req('coach',auto(),409);assert.equal(calls,1);
  db.exec('UPDATE scholar_coach_use SET started_at=0');
  assert.equal((await stats()).daily,false);
  const second=await req('coach',auto());
  assert.equal((await stats()).daily,true);
  assert.equal(calls,2);
  assert.match(second.item.title,/实践机会/);
  assert.doesNotMatch(JSON.stringify(second),/98%|奖学金/);
  db.exec('UPDATE scholar_coach_use SET started_at=0');
  assert.deepEqual(await req('coach',auto()),second);
  assert.equal(calls,2);assert.equal((await inbox()).items.length,1);assert.equal((await board()).version,0);
});
test('even if the provider stays down, a daily card cannot keep spending requests',async t=>{
  const {env,req,db,inbox}=lab(t);env.DEEPSEEK_API_KEY=uuid();
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('offline')});
  for(const status of [503,503,429]){
    db.exec('UPDATE scholar_coach_use SET started_at=0');
    await req('coach',coach({daily:true}),status);
  }
  assert.equal(calls,2);assert.equal((await inbox()).items.length,0);
  assert.equal((await req('inbox?summary=1')).daily,true);
});

// Drive the same controller as the shadow DOM. Only the view container and
// browser host are stubbed; the inbox and decisions use the signed Worker.
async function privateDesk(api) {
  const view={getRootNode:()=>({}),contains:()=>false};
  const s={page:'ask',board:await api.board(),day:today()};
  const saves=[];
  const host={s,view,main:{scrollTop:0},alive:()=>true,saving:()=>false,ready:()=>true,
    select:()=>null,updateCount:()=>{},explain:e=>e.message,
    universities:async()=>({count:()=>schools.length,catalog:()=>({schools})}),
    api:()=>api.inbox(),refresh:async()=>{s.board=await api.board();},
    decide:async data=>{
      saves.push(data);
      const answer=await api.decide(data);
      if(answer.board)s.board=answer.board;
      return answer;
    }};
  const ui=advisor(host);
  await ui.sync();
  return {host,ui,saves,markup:()=>view.innerHTML,visible:()=>view.innerHTML.match(/data-question="([^"]+)"/)?.[1]};
}
test('private desk: a new suggestion cannot replace the focused choice; Later never includes a time',async t=>{
  const api=lab(t);
  const original=await api.suggest(card({question:'试一下 <img onerror=alert(1)> 吗？'}));
  const {ui,saves,markup,visible}=await privateDesk(api);
  assert.equal(visible(),original.id);
  assert.doesNotMatch(markup(),/<img onerror/);
  const another=await api.suggest(card({title:'另一件事'}));
  await ui.sync();
  assert.equal(visible(),original.id);
  assert.match(markup(),/另一件事/);
  await ui.action('later',original.id);
  assert.deepEqual(saves,[choice(original)]);
  assert.match(markup(),/已暂存，日历不变/);
  assert.equal((await api.board()).version,0);
  await ui.action('next');
  assert.equal(visible(),another.id);
});
test('private desk: stale device conflict never displays a local success receipt',async t=>{
  const api=lab(t);
  const a=await api.suggest();
  const {ui,host,markup,visible}=await privateDesk(api);
  assert.equal(visible(),a.id);
  host.decide=async data=>{
    const other=data.start==='19:00'?{...slot,start:'20:15',end:'20:45'}:slot;
    await api.decide(accept(a,0,other));
    const e=await api.decide(data,409);
    throw Object.assign(Error(e.error),{status:409});
  };
  await ui.action('accept',a.id);
  assert.match(markup(),/其他时间/);
  assert.doesNotMatch(markup(),/qa-thanks/);
  assert.match(markup(),/核对日历/);
  assert.equal((await api.board()).items.length,1);
});
test('private desk: inbox read in flight before a choice cannot undo its acknowledgement',async t=>{
  const api=lab(t),a=await api.suggest();
  const {ui,markup}=await privateDesk(api);
  const stale=await api.inbox();
  let finish;
  const read=api.inbox;
  api.inbox=()=>new Promise(resolve=>{finish=resolve;});
  const pending=ui.sync();
  api.inbox=read;
  await ui.action('dismiss',a.id);
  finish(stale);await pending;
  assert.match(markup(),/已略过，日历不变/);
  assert.equal(ui.version(),(await api.inbox()).version);
  assert.equal((await api.board()).items.length,0);
});
