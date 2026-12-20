import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
import {anniversary,writeDiary} from '../cloudflare/src/diary.js';
const url='together?view=diary';
function setup(){
 const f=fixture();
 const sql=readFileSync(new URL('../cloudflare/migrations/0040_shared_diary.sql',import.meta.url),'utf8');
 f.db.exec(sql);f.db.exec(sql);
 return f;
}
const answer=()=>Response.json({choices:[{finish_reason:'stop',message:{content:'微光\n测试日记'}}]});
test('calendar uses the same month and day, no invented leap day',()=>{
 a.equal(anniversary('2028-02-29'),null);
 a.equal(anniversary('2029-03-01'),'2028-03-01');
});
test('independent opt in, gated reads, scoped prompts, concurrent delivery and anniversary',async()=>{
 const {call,env,db}=setup(),before=Date.now;
 let t=Date.parse('2026-12-20T02:00:00Z');Date.now=()=>t;
 try{
  a.equal((await call(null,url)).status,401);
  a.equal((await call('david-words',url)).status,403);
  a.equal((await call('care',url,'POST',{allow:true})).status,503);
  env.DEEPSEEK_API_KEY='mock';
  const enable=role=>call(role,url,'POST',{allow:true,actor:'lynn'});
  a.equal((await (await enable('care')).json()).both,false);
  let calls=0;
  const mock=async(_,opts)=>{a.equal(opts.redirect,'manual');calls++;const data=JSON.parse(opts.body).messages[1].content;
    a.match(data,/虚构A/);a.match(data,/虚构B/);a.doesNotMatch(data,/earlier|hidden|mock/);return answer();};
  const run=()=>writeDiary(env,Date.parse('2026-12-20T16:05:00Z'),mock);
  a.equal(await run(),'disabled');
  await enable('user');a.equal(await run(),'empty');
  db.exec(`INSERT INTO moods VALUES(1,'2026-12-20',NULL,'okay','earlier','2026-12-20T01:00:00.000Z'),
    (2,'2026-12-20','low','tired','虚构A','2026-12-20T03:00:00.000Z'),
    (3,'2026-12-21','good','good','hidden','2026-12-20T16:01:00.000Z');
    INSERT INTO david_daily_moods VALUES('2026-12-20','good','虚构B','2026-12-20T04:00:00.000Z')`);
  const outcomes=await Promise.all([run(),run()]);a.ok(outcomes.includes('saved'));a.equal(calls,1);
  t=Date.parse('2026-12-20T16:08:00Z');
  for(const role of ['care','user']){
    const doc=await (await call(role,url)).json();a.match(doc.story,/测试日记/);
    a.doesNotMatch(JSON.stringify(doc),/虚构|mock/);
  }
  t=Date.parse('2027-12-20T09:00:00Z');
  const home=await (await call('user',url+'&home=1')).json();
  a.deepEqual(home.dates,[home.prior]);a.equal(home.prior,'2026-12-20');
  a.equal(home.story,undefined);
 }finally{Date.now=before;}
});
test('single author, bounded failures and opt-out during generation',async()=>{
 const {db,env}=setup();env.DEEPSEEK_API_KEY='mock';
 db.exec(`INSERT INTO diary_consent VALUES('lynn',1),('david',1);
 INSERT INTO david_daily_moods VALUES('2026-12-20','okay','sample','2026-12-20T12:00:00.000Z')`);
 const t=Date.parse('2026-12-20T16:05:00Z');let payload;
 a.equal(await writeDiary(env,t,async(_,o)=>{payload=JSON.parse(o.body).messages[1].content;return new Response('',{status:503});}),'retry');
 a.match(payload,/David/);a.doesNotMatch(payload,/Lynn/);
 a.equal(await writeDiary(env,t+1,answer),'done');
 a.equal(await writeDiary(env,t+900000,async()=>{db.exec("DELETE FROM diary_consent WHERE actor='lynn'");return answer();}),'paused');
 a.equal(db.prepare('SELECT story FROM shared_diary').get().story,null);
 a.equal(await writeDiary(env,t+1800000,answer),'disabled');
});
