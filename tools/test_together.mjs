import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {fixture} from './universe_fixture.mjs';
import {beijingWeather} from '../cloudflare/src/together.js';
const id=()=>crypto.randomUUID();
test('long capsule fields survive invitation, draft, seal, reveal, replies and legacy letters',async()=>{
  const {api}=setup(),real=Date.now;let t=real();Date.now=()=>t;
  try{
    const key=id(),view='paired&id='+key,opens=t+120000;
    const title='未来🌙'.repeat(100),note='邀请'.repeat(600),mood='好多话'.repeat(180);
    const body='长信🌙\n'.repeat(24000)+'末尾';
    const act=(role,action,extra={})=>api(role,'paired',{id:key,action,...extra});
    await act('user','invite',{title,note,theme:'iris',opens});
    const invitation=(await api('care',view)).row;
    a.equal(invitation.title,title);a.equal(invitation.invitation,note);
    await act('care','accept');
    const msg={body,mood,photo:'',rev:0};
    await act('user','draft',msg);
    a.equal(JSON.parse((await api('user',view)).row.draft).body,body);
    a.equal((await api('care',view)).row.draft,null);
    await act('user','seal',{...msg,rev:1});await act('care','seal',msg);
    const old=id();
    await api('care','twins',{id:old,action:'seal',opens,body});
    await api('user','twins',{id:old,action:'join',body});
    t+=120001;await act('user','ready');await act('care','ready');t+=4001;
    const r=(await api('user',view)).row;
    a.equal(JSON.parse(r.david).mood,mood);a.equal(JSON.parse(r.lynn).body,body);
    await act('care','reply',{body});a.equal((await api('user',view)).row.david_reply,body);
    const [legacy]=(await api('user','twins')).rows;
    a.equal(legacy.first_letter,body);a.equal(legacy.second_letter,body);
  }finally{Date.now=real;}
});

function setup(){
  const {db,call}=fixture();
  for(const file of ['0034_room_kitchen_mail','0037_word_reports_days','0038_together','0039_paired_capsules','0041_paired_rewrite_windows','0044_paired_reseal_grants']){
    const sql=readFileSync(new URL('../cloudflare/migrations/'+file+'.sql',import.meta.url),'utf8');db.exec(sql);db.exec(sql);
  }
  const api=async(role,view,body,status=200)=>{
    const res=await call(role,view.startsWith('word-reports')?view:'together?view='+view,body?'POST':'GET',body);
    a.equal(res.headers.get('cache-control'),'no-store');const data=await res.json();
    a.equal(res.status,status,JSON.stringify(data));return data;
  };
  return {api,db,call};
}
test('paired: private drafts, both seals, concurrent readiness lease and server countdown',async()=>{
  const {api,db}=setup(),real=Date.now;
  let t=Date.now();Date.now=()=>t;
  try{
    const key=id(),view='paired&id='+key,invite={action:'invite',sender:'lynn',title:'spring',theme:'iris',opens:t+70000,id:key,note:'hello'};
    const act=(role,action,extra={},status=200)=>api(role,'paired',{id:key,action,...extra},status);
    await api(null,'paired',null,401);await api('david-words','paired',null,403);
    await api('care','paired',invite);
    const alerts=async role=>(await api(role,'paired&alerts=1')).alerts;
    a.equal((await alerts('care')).length,0);
    a.equal((await alerts('user'))[0].id,key);
    a.doesNotMatch(JSON.stringify(await alerts('user')),/hello|spring/);
    a.equal((await api('user',view)).row.sender,'david');
    const msg={body:'PRIVATE',photo:'',mood:'test',rev:0};
    await act('care','accept',{},409);await act('care','seal',msg,409);
    await act('user','accept');await act('user','decline',{},409);
    await act('care','draft',msg);await act('care','draft',msg,409);
    a.match((await api('care',view)).row.draft,/PRIVATE/);
    a.doesNotMatch(JSON.stringify(await api('user',view)),/PRIVATE/);
    await act('care','seal',{...msg,rev:1});await act('care','draft',{...msg,rev:2},409);
    a.equal((await api('user','today')).souvenirs.glass.lynn_seal,null);
    await act('user','seal',{...msg,body:'SECOND'});
    await act('care','ready',{},409);t+=71000;
    for(const role of ['user','care']){
      const [r]=await alerts(role);
      a.ok(r.accepted&&r.david_seal&&r.lynn_seal&&r.opens<=t);
      a.doesNotMatch(JSON.stringify(r),/PRIVATE|SECOND/);
    }
    await act('care','ready');t+=61000;
    await act('user','ready');a.equal((await api('user',view)).row.reveal,null);
    await act('care','ready');await act('care','ready',{},409);
    a.equal((await alerts('care')).length,0);
    t+=3999;
    for(const who of ['care','user'])for(const path of [view,view+'&status=1','paired','today','twins']){
      a.doesNotMatch(JSON.stringify(await api(who,path)),/PRIVATE|SECOND/);
    }
    t+=1;
    for(const who of ['care','user']){
      const r=(await api(who,view)).row;
      a.equal(JSON.parse(r.david).body,'PRIVATE');a.equal(JSON.parse(r.lynn).body,'SECOND');
      await act(who,'reply',{body:'thanks'});await act(who,'reply',{body:'again'},409);
    }
    const other={...invite,id:id(),opens:t+80000};
    await api('user','paired',other);await act('care','decline',{id:other.id});await act('care','accept',{id:other.id},409);
  }finally{Date.now=real;db.close();}
});
test('rewrite: explicit owner read only; one atomic reseal per original revision, then joint reveal',async()=>{
  const {db,api,call:session}=setup(),real=Date.now;
  let t=real()+86400000;Date.now=()=>t;
  try{
    const key=id(),end=t+60000,opens=t+180000,view='paired&id='+key;
    const edit=view+'&edit=1',photo='data:image/jpeg;base64,/9j/AAAA';
    const act=(role,action,extra={},status=200)=>api(role,'paired',{id:key,action,...extra},status);
    const old=(body)=>({body,mood:body+' mood',photo:'',rev:0});
    const invite={title:'test',note:'visible',theme:'sea',opens};
    await act('care','invite',invite);await act('user','accept');
    await act('care','seal',{...old('davidPrivate'),photo});await act('user','seal',old('lynnPrivate'));
    const before=db.prepare('SELECT * FROM paired_capsules WHERE id=?').get(key);
    const change=(author,body)=>({author,body,mood:'edited',photo:'',rev:1});
    const david=change('david','newDavid'),lynn=change('lynn','newLynn');
    await api('user',edit,null,409);await act('care','reseal',david,409);
    // This insert is an operator action, never accessible from the API.
    const grant=db.prepare('INSERT INTO paired_rewrite_windows VALUES(?,?,?,?,?,?)');
    grant.run(key,'david',before.david_seal,1,t+1,end);
    grant.run(key,'lynn',before.lynn_seal,1,t+1,end);
    await api('care',edit,null,409);t+=2;
    const another=id();await act('user','invite',{...invite,id:another});
    await act('care','accept',{id:another});
    await act('user','seal',{...old('anotherLynn'),id:another});await act('care','seal',{...old('anotherDavid'),id:another});
    await api('care','paired&id='+another+'&edit=1',null,409);
    await act('care','reseal',{...david,id:another},409);
    await api(null,edit,null,401);await api('david-words',edit,null,403);
    await act(null,'reseal',david,401);await act('david-words','reseal',david,403);
    for(const role of ['user','care']){
      for(const path of ['paired','paired&alerts=1',view,view+'&status=1&edit=1','today']){
        const out=await api(role,path);
        a.doesNotMatch(JSON.stringify(out),/davidPrivate|lynnPrivate|anotherLynn|anotherDavid|image\/jpeg/);
      }
      a.equal((await api(role,view)).row.edit_until,end);
      const own=await api(role,edit+'&author='+(role==='user'?'david':'lynn'));
      a.equal(JSON.parse(own.row.draft).body,role==='user'?'lynnPrivate':'davidPrivate');
      a.equal(JSON.parse(own.row.draft).photo,role==='user'?'':photo);
      a.doesNotMatch(JSON.stringify(own),role==='user'?/davidPrivate|image\/jpeg/:/lynnPrivate/);
    }
    await act('user','reseal',david,409);
    await act('care','reseal',{...david,rev:0},409);
    await act('care','reseal',{...david,body:' '},400);
    await act('user','seal',lynn,409);await act('care','draft',david,409);
    await act('user','ready',{},409);
    a.deepEqual(db.prepare('SELECT * FROM paired_capsules WHERE id=?').get(key),before);
    const race=await Promise.all([0,1].map(()=>setupCall('care',david)));
    async function setupCall(role,changes){
      const res=await session(role,'together?view=paired','POST',{id:key,action:'reseal',...changes});
      return res.status;
    }
    a.deepEqual(race.sort(),[200,409]);
    await api('care',edit,null,409);await act('care','reseal',{...david,rev:2},409);
    a.equal((await api('care',view)).row.edit_until,null);
    a.equal((await api('user',view)).row.edit_until,end);
    a.doesNotMatch(JSON.stringify(await api('user',edit)),/newDavid/);
    a.equal(db.prepare('SELECT lynn_letter FROM paired_capsules WHERE id=?').get(key).lynn_letter,before.lynn_letter);
    await act('user','reseal',lynn);await api('user',edit,null,409);
    for(const role of ['user','care']){
      const row=(await api(role,view)).row;
      a.equal(row.opens,opens);a.equal(row.reveal,null);a.equal(row.draft,null);
      a.doesNotMatch(JSON.stringify(row),/newDavid|newLynn/);
    }
    t=opens;await act('user','ready');await act('care','ready');t+=4000;
    const opened=(await api('user',view)).row;
    a.equal(JSON.parse(opened.david).body,david.body);
    a.equal(JSON.parse(opened.lynn).body,lynn.body);
  }finally{Date.now=real;db.close();}
});

test('rewrite: deadline, opening time and mismatched grants fail closed, preserving original contents',async()=>{
  const {db,api}=setup(),real=Date.now;
  let t=real()+86400000;Date.now=()=>t;
  try{
    const start=t,opens=t+90000,key=id(),view='paired&id='+key,edit=view+'&edit=1';
    const act=(role,action,extra={},status=200)=>api(role,'paired',{id:key,action,...extra},status);
    const msg={body:'still sealed',mood:'',photo:'',rev:0};
    await act('user','invite',{title:'test',note:'',theme:'iris',opens});await act('care','accept');
    await act('user','seal',msg);await act('care','seal',msg);
    const original=db.prepare('SELECT * FROM paired_capsules WHERE id=?').get(key);
    const grant=db.prepare('INSERT INTO paired_rewrite_windows VALUES(?,?,?,?,?,?)');
    grant.run(key,'lynn',t,1,t,t+1000);grant.run(key,'david',t,1,t,t+120000);
    const post={...msg,rev:1,body:'not saved',author:'lynn'};
    t+=999;a.equal((await api('user',edit)).row.edit_until,start+1000);
    a.equal((await api('care',edit)).row.edit_until,opens);
    t++;await api('user',edit,null,409);await act('user','reseal',post,409);
    a.equal((await api('user',view)).row.edit_until,null);
    db.exec("UPDATE paired_rewrite_windows SET sealed_rev=2 WHERE author='david'");
    await api('care',edit,null,409);
    db.exec("UPDATE paired_rewrite_windows SET sealed_rev=1,sealed_at=sealed_at-1 WHERE author='david'");
    await api('care',edit,null,409);
    db.exec("UPDATE paired_rewrite_windows SET sealed_at=sealed_at+1 WHERE author='david'");
    t=opens;await api('care',edit,null,409);await act('care','reseal',{...post,author:'david'},409);
    a.deepEqual(db.prepare('SELECT * FROM paired_capsules WHERE id=?').get(key),original);
  }finally{Date.now=real;db.close();}
});

test('one-time reseal survives opening date; each account retains only its own turn',async()=>{
  const {api,db,call}=setup(),real=Date.now;
  const start=real(),opens=start+120000;
  let t=start;Date.now=()=>t;
  try{
    const key=id(),view='paired&id='+key,edit=view+'&edit=1';
    const roles=[['care','david','lynn'],['user','lynn','david']];
    const act=(role,action,fields={},status=200)=>api(role,'paired',{id:key,action,...fields},status);
    const letter=author=>({rev:0,body:'private-'+author,mood:'glad',photo:''});
    const replace=author=>({...letter(author),body:'changed-'+author,author,rev:1});
    const grant=db.prepare('INSERT INTO paired_reseal_grants(capsule_id,author,sealed_at,sealed_rev,issued_at) VALUES(?,?,?,?,?)');
    await act('care','invite',{title:'sealed',note:'',theme:'sea',opens});
    await act('user','accept');
    for(const [role,who] of roles)await act(role,'seal',letter(who));
    const original=()=>db.prepare('SELECT * FROM paired_capsules WHERE id=?').get(key);
    const before=original();
    await api('care',edit,null,409);
    await act('care','grant',{},400);
    for(const [,who] of roles)grant.run(key,who,t,1,t);
    a.throws(()=>grant.run(key,'lynn',t,1,t));
    await api(null,edit,null,401);
    await api('david-words',edit,null,403);
    for(const delta of [0,86400001,40*86400000]){
      t=start+delta;
      for(const [role,who,other] of roles){
        for(const path of ['paired','paired&alerts=1',view,view+'&status=1&edit=1']){
          const meta=await api(role,path);
          a.doesNotMatch(JSON.stringify(meta),/private-|changed-/);
        }
        a.equal((await api(role,'paired&alerts=1')).alerts.length,0);
        const mine=(await api(role,edit+'&author='+other)).row;
        a.equal(mine.rewrite_once,1);a.equal(mine.edit_until,null);
        a.equal(JSON.parse(mine.draft).body,'private-'+who);
        a.doesNotMatch(JSON.stringify(mine),new RegExp('private-'+other));
        await act(role,'reseal',replace(other),409);
        await act(role,'reseal',{...replace(who),rev:0},409);
        await act(role,'draft',letter(who),409);
        await act(role,'ready',{},409);
      }
    }
    a.deepEqual(original(),before);
    const attempts=await Promise.all([1,2].map(()=>call('care','together?view=paired','POST',
      {id:key,action:'reseal',...replace('david')})));
    a.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
    t+=86400001;
    await api('care',edit,null,409);
    await act('care','reseal',{...replace('david'),rev:2},409);
    a.equal((await api('care',view)).row.rewrite_once,0);
    a.equal((await api('care',view)).row.partner_rewrite_once,1);
    a.equal(JSON.parse((await api('user',edit)).row.draft).body,'private-lynn');
    a.equal(original().lynn_letter,before.lynn_letter);
    for(const [role] of roles)await act(role,'ready',{},409);
    await act('user','reseal',replace('lynn'));
    for(const [role] of roles){
      await api(role,edit,null,409);
      const r=(await api(role,view)).row;
      a.equal(r.opens,opens);a.equal(r.reveal,null);
      a.equal(r.rewrite_once,0);a.equal(r.partner_rewrite_once,0);
      a.equal((await api(role,'paired&alerts=1')).alerts[0].id,key);
      a.equal(r.lynn,null);a.equal(r.david,null);
    }
    await act('user','ready');await act('care','ready');
    t+=3999;a.equal((await api('user',view)).row.david,null);
    t++;const row=(await api('user',view)).row;
    a.equal(JSON.parse(row.david).body,'changed-david');
    a.equal(JSON.parse(row.lynn).body,'changed-lynn');
  }finally{Date.now=real;db.close();}
});

test('one-time reseal is specific to the seal, revocable and never a shortcut to early opening',async()=>{
  const {api,db}=setup(),t=Date.now();
  try{
    const key=id(),view='paired&id='+key,edit=view+'&edit=1';
    const act=(role,action,fields={},status=200)=>api(role,'paired',{id:key,action,...fields},status);
    const msg={rev:0,body:'original',mood:'',photo:''};
    await act('user','invite',{title:'independent',note:'',theme:'iris',opens:t+86400000});
    await act('care','accept');
    await act('user','seal',msg);
    db.prepare("INSERT INTO paired_reseal_grants(capsule_id,author,sealed_at,sealed_rev,issued_at) SELECT id,'lynn',lynn_seal,lynn_rev,? FROM paired_capsules WHERE id=?").run(t,key);
    await api('user',edit,null,409);
    await act('care','seal',msg);
    await api('care',edit,null,409);
    const change={...msg,rev:1,author:'lynn'};
    await api('user',edit);
    for(const [disable,restore] of [['sealed_rev=2','sealed_rev=1'],['sealed_at=sealed_at+1','sealed_at=sealed_at-1'],['revoked_at=1','revoked_at=NULL']]){
      db.exec('UPDATE paired_reseal_grants SET '+disable);
      await api('user',edit,null,409);await act('user','reseal',change,409);
      db.exec('UPDATE paired_reseal_grants SET '+restore);
    }
    await act('user','reseal',change);
    await api('user',edit,null,409);
    await act('user','ready',{},409);
    a.equal((await api('care',view)).row.lynn,null);
  }finally{db.close();}
});

test('paired alerts: reminders follow only my current seal; viewing is not completion',async()=>{
  const {api,db}=setup(),start=Date.now(),key=id(),normal=id(),real=Date.now;
  let t=start;Date.now=()=>t;
  const path='paired&alerts=1&rewrites=1';
  const event=async(role,action,more={})=>api(role,'paired',{id:key,action,...more});
  const check=async(role,rewrites,events)=>{
    const payload=await api(role,path);
    a.deepEqual(payload.rewrites,rewrites);
    a.deepEqual(payload.alerts.map(e=>e.id),events);
    for(const row of payload.alerts)a.deepEqual(Object.keys(row).sort(),['accepted','david_seal','id','lynn_seal','opens','sender']);
    const legacy=await api(role,'paired&alerts=1');
    a.deepEqual(payload,{...legacy,rewrites});
    a.ok(!('rewrites' in legacy));
    a.doesNotMatch(JSON.stringify(payload),/PRIVATE|letter|draft|mood|photo|theme|title|invitation|partner_rewrite/i);
  };
  try{
    await api(null,path,null,401);await api('david-words',path,null,403);
    const invite={title:'PRIVATE title',note:'PRIVATE note',theme:'dusk',opens:t+90000};
    await event('user','invite',invite);
    await event('care','accept');
    const msg={rev:0,body:'PRIVATE letter',mood:'PRIVATE mood',photo:''};
    await event('user','seal',msg);await event('care','seal',msg);
    await event('care','invite',{...invite,id:normal,opens:t+200*86400000});
    const grant=db.prepare('INSERT INTO paired_reseal_grants(capsule_id,author,sealed_at,sealed_rev,issued_at) VALUES(?,?,?,?,?)');
    grant.run(key,'lynn',t,1,t);
    await check('user',[key],[normal]);await check('care',[],[]);
    a.deepEqual((await api('care',path+'&author=lynn')).rewrites,[]);
    db.exec('UPDATE paired_reseal_grants SET revoked_at=1');
    a.deepEqual((await api('user',path)).rewrites,[]);
    db.exec('UPDATE paired_reseal_grants SET revoked_at=NULL, sealed_rev=2');
    a.deepEqual((await api('user',path)).rewrites,[]);
    db.exec('UPDATE paired_reseal_grants SET sealed_rev=1');
    grant.run(key,'david',t,1,t);
    t+=45*86400000;
    for(const role of ['care','user']){
      await api(role,'paired&id='+key+'&edit=1');
      await check(role,[key],role==='care'?[]:[normal]);
    }
    await event('user','reseal',{...msg,author:'lynn',rev:1});
    await check('user',[],[normal]);await check('care',[key],[]);
    await event('care','reseal',{...msg,author:'david',rev:1});
    await check('care',[],[key]);
    a.deepEqual((await api('user',path)).rewrites,[]);
    a.deepEqual((await api('user',path)).alerts.map(r=>r.id).sort(),[key,normal].sort());
  }finally{db.close();Date.now=real;}
});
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
