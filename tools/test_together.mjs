import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
import {beijingWeather} from '../cloudflare/src/together.js';
const id=()=>crypto.randomUUID();
function setup(){
  const {db,call}=fixture();
  for(const file of ['0034_room_kitchen_mail','0037_word_reports_days','0038_together']){
    const sql=readFileSync(new URL('../cloudflare/migrations/'+file+'.sql',import.meta.url),'utf8');db.exec(sql);db.exec(sql);
  }
  const api=async(role,view,body,status=200)=>{
    const res=await call(role,view.startsWith('word-reports')?view:'together?view='+view,body?'POST':'GET',body);
    a.equal(res.headers.get('cache-control'),'no-store');const data=await res.json();
    a.equal(res.status,status,JSON.stringify(data));return data;
  };
  return {api,db};
}
test('shared words: verified sender, retries, separate stars, reply once',async()=>{
  const {api}=setup(),word={id:id(),action:'gift',sender:'lynn',word:'attic',meaning:'阁楼',note:'<b>a</b>'};
  await api(null,'words',word,401);await api('david-words','today',null,403);
  await api('david-words','words',word);await api('david-words','words',word);
  await api('care','words',{...word,note:'changed'},409);
  const rows=(await api('user','words')).rows;a.equal(rows.length,1);a.equal(rows[0].sender,'david');
  await api('user','words',{action:'star',id:word.id,value:true});
  a.equal((await api('care','words')).rows[0].starred,0);a.equal((await api('user','words')).rows[0].starred,1);
  const reply={action:'answer',id:word.id,note:'ok'};
  await api('care','words',reply,409);await api('user','words',reply);await api('user','words',reply,409);
  a.equal((await api('care','words')).rows[0].answer,'ok');
});
test('sealed pair, no plaintext and no early joins by sender; clock, midnight, wall only',async()=>{
  const {api,db}=setup(),real=Date.now;let t=Date.parse('2026-12-21T15:55:00Z');Date.now=()=>t;
  try{
    const seal={id:id(),action:'seal',opens:t+120000,body:'PRIVATE FIRST'};
    await api('david-words','twins',seal,403);await api('user','twins',seal);await api('user','twins',seal);
    const join={action:'join',id:seal.id,body:'PRIVATE OTHER'};
    await api('user','twins',join,409);await api('care','twins',join);await api('care','twins',join,409);
    db.prepare('INSERT INTO room_photos(owner,created_at,wall_slot,caption) VALUES(?,?,?,?)').run('lynn',new Date(t).toISOString(),-1,'PRIVATE');
    for(const role of ['care','user'])for(const view of ['today','twins']){
      const data=await api(role,view);a.ok(!JSON.stringify(data).includes('PRIVATE'));
      if(view==='today'){a.equal(data.souvenirs.twins,0);a.equal(data.events.length,2);a.equal(data.souvenirs.photo,0);}
    }
    a.equal((await api('care','star')).star,null);
    await api('david-words','star',null,403);
    t=seal.opens;
    a.deepEqual((await api('care','star')).star,{id:seal.id,opens:t,page:0});
    for(const role of ['care','user']){
      const letter=(await api(role,'twins')).rows[0];a.equal(letter.first_letter,seal.body);a.equal(letter.second_letter,join.body);
      a.equal((await api(role,'today')).souvenirs.twins,1);
    }
    t+=180000;a.equal((await api('care','today')).events.length,0);
  }finally{Date.now=real;}
});
test('today stays within D1 compound limits and merges all six kinds into the latest 24',async()=>{
  const {api,db}=setup(),real=Date.now,prepare=db.prepare.bind(db);
  const midnight=Date.parse('2026-12-20T16:00:00.000Z'),now=midnight+60000;
  const iso=offset=>new Date(midnight+offset).toISOString();
  // Desktop SQLite accepts more than five compound SELECT terms, unlike production D1.
  db.prepare=sql=>{
    if((sql.match(/\bUNION\s+ALL\b/gi)||[]).length>=5)throw Error('too many terms in compound SELECT');
    return prepare(sql);
  };
  Date.now=()=>now;
  try{
    await api(null,'today',null,401);
    await api('david-words','today',null,403);
    a.deepEqual((await api('care','today')).events,[]);
    const word=db.prepare("INSERT INTO gift_words(id,sender,word,meaning,note,created) VALUES(?,'lynn','word','meaning','PRIVATE',?)");
    word.run(id(),midnight-1);word.run(id(),midnight);
    db.prepare("INSERT INTO twin_letters(id,sender,created,opens,first_letter,joined,second_letter) VALUES(?,'david',?,?,'PRIVATE',?,'PRIVATE')")
      .run(id(),midnight+1000,midnight+3000,midnight+2000);
    db.prepare("INSERT INTO room_kitchen_mail(sender,request_id,packet,created_at,taken_at) VALUES('lynn',?,'PRIVATE',?,?)")
      .run(id(),iso(59000),iso(60000));
    db.prepare("INSERT INTO room_photos(owner,created_at,wall_slot,caption) VALUES('david',?,11,'PRIVATE'),('lynn',?, -1,'PRIVATE')")
      .run(iso(58000),iso(57000));
    for(const role of ['care','user']){
      const data=await api(role,'today');
      a.deepEqual(data.events.map(e=>e.kind),['meal','photo','twin','joined','invite','word']);
      a.equal(data.events[3].sender,'lynn');
      a.equal(data.events.at(-1).at,midnight);
      a.deepEqual(data.souvenirs,{book:1,twins:1,meal:1,photo:1});
      a.ok(!JSON.stringify(data).includes('PRIVATE'));
    }
    for(let i=0;i<25;i++){word.run(id(),midnight+4000+i);word.run(id(),now+1+i);}
    const {events}=await api('care','today');
    a.equal(events.length,24);
    a.deepEqual(events.map(e=>e.at),[midnight+59000,midnight+58000,...Array.from({length:22},(_,i)=>midnight+4024-i)]);
  }finally{Date.now=real;db.prepare=prepare;db.close();}
});
test('report triage: Care only, batch, undo and only own receipts',async()=>{
  const {api}=setup(),ids=[id(),id()];
  for(const key of ids)await api('user','word-reports',{id:key,book:'四级',word:'rose',ref:'cet4:rose',reason:'机械音明显',playback:'demo',note:''});
  await api('user','word-reports',{ids,stage:'done'},403);
  for(const stage of ['review','done','todo']){
    await api('care','word-reports',{ids,stage});
    a.equal((await api('care','word-reports?stage='+stage)).rows.length,2);
    a.equal((await api('user','words')).fixes.length,stage==='done'?2:0);
    a.equal((await api('david-words','words')).fixes.length,0);
  }
});
test('fixed public city weather: rejects stale reading and caches valid station data',async()=>{
  const now=Date.parse('2026-12-20T16:00:00Z');
  const stub=time=>async url=>{a.ok(url.startsWith('https://api.open-meteo.com/'));return Response.json({current:{weather_code:61,temperature_2m:3,time}});};
  await a.rejects(beijingWeather(now,stub(1)));
  a.equal((await beijingWeather(now,stub(now/1000))).code,61);
  a.equal((await beijingWeather(now+3000,()=>a.fail())).celsius,3);
});
