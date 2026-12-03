import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/src/worker.js';

const db=new DatabaseSync(':memory:');
const migrations=new URL('../cloudflare/migrations/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(new URL(file,migrations),'utf8'));
const DB={prepare(sql){
  const stmt=db.prepare(sql);
  const bind=(...args)=>({first:async()=>stmt.get(...args)??null,run:async()=>({meta:{changes:stmt.run(...args).changes}})});
  return Object.assign(bind(),bind(),{bind});
}};
const env={DB,SESSION_SECRET:'isolated-david-word-test',ALLOWED_ORIGIN:'https://lynn.example',DAVID_WORDS_ORIGIN:'https://david.example'};
const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
function token(role){
  const now=Math.floor(Date.now()/1000);
  const data=Buffer.from(JSON.stringify({role,generation:1,iat:now,exp:now+600})).toString('base64url');
  return data+'.'+createHmac('sha256',env.SESSION_SECRET).update(data).digest('base64url');
}
const full='/david/word-state', summary='/daily/david/words';
async function request(role,path,method='GET',body,origin=env.ALLOWED_ORIGIN){
  const response=await worker.fetch(new Request('https://sync.example'+path,{method,headers:{Origin:origin,...(role?{Authorization:'Bearer '+token(role)}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
  return [response.status,response.headers.get('Access-Control-Allow-Origin'),response.status===204?null:await response.json()];
}
const data=async(...args)=>(await request(...args))[2];
const progress={app:'reading30',version:2,state:{version:2,startDate:day,words:{secretVocabulary:{attempts:2,firstLearnedOn:day}},lists:{demo:{done:1}},activity:{[day]:7},custom:{privateDraft:'PRIVATE'}}};
assert.equal((await request(null,summary))[0],401);
assert.equal((await request('user',full))[0],401);
assert.equal((await request('user',full,'PUT',{revision:0,progress}))[0],401);
assert.equal((await request('user',summary,'PUT',{}))[0],405);
assert.equal((await request('david-words','/care/overview'))[0],401);
assert.equal((await request('david-words','/state'))[0],401);
assert.equal((await request(null,full,'OPTIONS',null,env.DAVID_WORDS_ORIGIN))[1],env.DAVID_WORDS_ORIGIN);
assert.equal((await request(null,'/care/overview','OPTIONS',null,env.DAVID_WORDS_ORIGIN))[1],env.ALLOWED_ORIGIN);
assert.deepEqual(await data('david-words',full),{revision:0,progress:null});
const empty=await data('user',summary);
assert.equal(empty.updatedAt,null);
assert.equal(empty.days.at(-1).newWords,0);
assert.equal(empty.readingGoal,100);
assert.equal((await request('david-words',full,'PUT',{revision:0,progress:{app:'not-reading30'}}))[0],400);
assert.equal((await data('david-words',full,'PUT',{revision:0,progress})).revision,1);
assert.deepEqual(await data('david-words',full),{revision:1,progress});
assert.equal((await request('david-words',full,'PUT',{revision:0,progress}))[0],409);
assert.equal((await data('david-words',full,'PUT',{revision:1,progress})).revision,2);
assert.equal((await request('david-words','/david/word-presence','POST'))[0],200);
const result=await data('user',summary);
assert.equal(result.total,1); assert.equal(result.online,true);
assert.deepEqual(result.days.at(-1),{date:day,newWords:1,actions:7});
assert(!/secretVocabulary|privateDraft|PRIVATE/.test(JSON.stringify(result)));
assert.deepEqual(await data('care','/care/david/words-link'),{url:'https://david.example/'});
assert.equal((await request('user','/care/david/words-link'))[0],401);
assert.equal((await request(null,'/care/david/words-link','POST'))[0],401);
assert.equal((await request('user','/care/david/words-link','POST'))[0],401);
const grant=await data('care','/care/david/words-link','POST');
assert.equal(grant.origin,env.DAVID_WORDS_ORIGIN);
const claims=JSON.parse(Buffer.from(grant.token.split('.')[0],'base64url'));
assert.equal(claims.role,'david-words');
assert(claims.exp-claims.iat<=600);
async function usingGrant(path){
  return worker.fetch(new Request('https://sync.example'+path,{headers:{Authorization:'Bearer '+grant.token,Origin:env.DAVID_WORDS_ORIGIN}}),env);
}
assert.equal((await usingGrant(full)).status,200);
assert.equal((await usingGrant('/care/overview')).status,401);
assert.equal((await usingGrant(summary)).status,401);
const studyProgress=structuredClone(progress);
const previous=result.days.at(-2).date;
studyProgress.state.words['1-A4']={attempts:4,correct:3,longTermSuccesses:1,firstLearnedOn:previous,firstLearnedReportOn:day};
studyProgress.state.words['A2-001']={attempts:2,firstLearnedReportOn:day};
studyProgress.state.lists['1']={groups:[0,0,1]};
studyProgress.state.studyLog={[day]:{attempts:8,correct:6,activeMs:181500}};
assert.equal((await data('david-words',full,'PUT',{revision:2,progress:studyProgress})).revision,3);
const report=await data('user',summary);
assert.deepEqual(report.days.at(-1).study,{attempts:8,correct:6,seconds:181});
assert.equal(report.days.at(-1).newWords,2); // Beijing reading day wins, listening never moves the ring.
assert.equal(report.days.at(-2).newWords,0);
assert.equal(report.days.at(-2).study,undefined); // Old dates never get fabricated metrics.
assert.equal(report.remembered,1);
assert.deepEqual(report.tracks.reading,{practiced:1,remembered:1,groups:2});
assert.equal(report.tracks.listening.practiced,1);
assert(!/secretVocabulary|1-A4|A2-001|privateDraft/.test(JSON.stringify(report)));
console.log('PASS: isolated David storage, second-device load, stale-write 409, presence, summary privacy, Care link and origin boundaries');
