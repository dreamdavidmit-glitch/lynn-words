// The caller authenticates through the existing Lynn / Care token verifier.
// Role names are never accepted from a URL, request body or attachment.
import {extended,canonical} from '../../universe/coordinates.js';
import {decodeModel} from '../../universe/model-data.js';
import {canFrame,extraStyle,flightData} from './expansion.js';
const bodies = ['star','planet','moon','station','satellite','ship','belt','ring','nebula','building','personal'];
const kinds = new Set([...bodies,...Object.keys(extended),'entry','constellation','wish','signal','comet','settings']);
const idOK = id => typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
const fail = (message, status = 400) => { throw Object.assign(new Error(message), {universeStatus: status}); };
const missing = () => fail('内容已撤回、删除或不可见。',404);
const conflict = () => fail('这份内容已有更新。你的草稿还在，请先查看最新版本。',409);
const text = (s,n) => {
  if (s == null) return '';
  if (typeof s !== 'string' || s.length > n) fail('文字过长或格式有误。');
  return s.trim();
};
const pick = (s, list, fallback) => list.includes(s) ? s : fallback;
const num = (n,min,max,base) => Number.isFinite(n) ? Math.min(max,Math.max(min,n)) : base;
const color = (s,base) => /^#[0-9a-f]{6}$/i.test(String(s)) ? String(s) : base;
const day = ms => new Date(ms + 28800000).toISOString().slice(0,10);
const validDay = s => typeof s==='string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const unique = a => [...new Set(a)];
async function body(request,limit=45000,allowCapsule=false) {
  const maxBytes=allowCapsule?900000:limit;
  if (Number(request.headers.get('content-length'))>maxBytes) fail('内容过大。',413);
  const raw=await request.text();
  const bytes=new TextEncoder().encode(raw).length;
  if(bytes>maxBytes) fail('内容过大。',413);
  let value;
  try { value=JSON.parse(raw); } catch { fail('无效的请求。'); }
  if(!value || typeof value!=='object' || Array.isArray(value)) fail('格式有误。');
  if(bytes>limit&&!(allowCapsule&&value.kind==='comet'&&value.capsule===true&&value.mode==='date'))fail('内容过大。',413);
  return value;
}
function appearance(a={},kind) {
  if(!a || typeof a!=='object') fail('外观参数不完整。');
  if(kind==='settings') return {
    journeys:a.journeys!==false, bookmarks:unique((Array.isArray(a.bookmarks)?a.bookmarks:[]).filter(canonical)),quiet:!!a.quiet, reduce:!!a.reduce, lines:a.lines!==false, sound:!!a.sound,
    volume:num(a.volume,0,1,.45), music:num(a.music,0,1,.4), air:num(a.air,0,1,.32),
    fx:num(a.fx,0,1,.5), quality:pick(a.quality,['auto','high','low'],'auto'),
    density:num(a.density,0,1,.75), exposure:num(a.exposure,.35,2,1), bloom:num(a.bloom,0,1,.36)
  };
  const style={
    color:color(a.color,'#c8adff'), air:color(a.air,'#98cfff'), sea:color(a.sea,'#1c487c'),
    size:num(a.size,.3,3,1), power:num(a.power,.3,1.8,1), material:pick(a.material,
      ['garden','ice','desert','basalt','gas','plasma','pearl','flare','brushed'],'garden'),
    region:pick(a.region,['home','mood','knowledge','memory','lynn','david','rim'],'memory'),
    category:text(a.category,24),tags:unique((Array.isArray(a.tags)?a.tags:[]).slice(0,12).map(s=>text(s,24)).filter(Boolean)),
    orbit:num(a.orbit,0,34,5), angle:num(a.angle,-360,360,0), height:num(a.height,-18,18,0),
    speed:num(a.speed,-2,2,0), spin:num(a.spin,-2,2,.35), tilt:num(a.tilt,-180,180,12),
    rings:!!a.rings, moons:Math.floor(num(a.moons,0,4,0)), buildings:!!a.buildings,
    forest:!!a.forest, polar:!!a.polar, cloud:num(a.cloud,0,1,.55), water:num(a.water,0,1,.5),
    alpha:num(a.alpha,.12,1,.62), join:!!a.join, motion:pick(a.motion,['arc','spiral','rain'],'arc'),
    gift:text(a.gift,36), moodDay:validDay(a.moodDay)?a.moodDay:null
  };
  if(kind==='constellation') {
    if(!Array.isArray(a.edges)||!a.edges.length||a.edges.length>80)fail('星座需要 1 至 80 条连线。');
    style.edges=a.edges.map(e=>{
      if(!Array.isArray(e)||e.length!==2||!e.every(idOK)||e[0]===e[1])fail('请选择两颗不同的恒星。');
      return e;
    });
  }
  if(idOK(a.link))style.link=a.link;
  return Object.assign(style,extraStyle(a,kind,{fail,num,pick,color,idOK,text}));
}
function detailData(d={},capsule=false) {
  const href=text(d?.url,1500);
  if(href) {
    let u;
    try {u=new URL(href);} catch { fail('链接格式有误。'); }
    if(u.protocol!=='https:'||u.username||u.password)fail('请使用 HTTPS 网页链接。');
  }
  if(!Array.isArray(d?.files||[]) || (d.files||[]).length>8 || !(d.files||[]).every(idOK))fail('每条最多附 8 份媒体。');
  return {text:text(d?.text,capsule?Infinity:9000),url:href,files:unique(d?.files||[])};
}
// Expressions use only a verified, closed role and the server clock. Parent checks
// apply to stories, media, the atlas, subscriptions and time travel alike.
function acl(who,now) {
  const open = t => `${t}.deleted=0 AND (${t}.author='${who}' OR
    (${t}.audience IN ('shared','${who}') AND ${t}.delivery<=${now} AND ${t}.agreed=1))`;
  return `${open('s')} AND (s.parent IS NULL OR EXISTS (SELECT 1 FROM universe_items p WHERE p.id=s.parent AND ${open('p')}))`;
}
function project(row,visible) {
  const style=JSON.parse(row.style);
  if(style.link&&!visible.has(style.link))delete style.link;
  if(style.frames)style.frames=style.frames.filter(f=>canonical(f.ref)||visible.has(f.ref));
  if(style.edges)style.edges=style.edges.filter(pair=>pair.every(id=>visible.has(id)));
  const result={id:row.id,kind:row.kind,author:row.author,parent:row.parent,audience:row.audience,
    name:row.title,event:row.event_day,created:row.created,updated:row.updated,version:row.version,
    delivery:row.delivery,agreed:!!row.agreed,style,pinned:!!row.pinned,opened:!!row.opened};
  if(row.detail)result.detail=JSON.parse(row.detail);
  return result;
}
function mediaType(bytes,type){
  if(['model/gltf-binary','model/gltf+json'].includes(type)){
    try{return decodeModel(bytes).mime;}catch{fail('请选 4 MB 内的单网格静态 GLB 或内嵌 glTF，最多四万三角面，不含外部资源。');}
  }
  const sig=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n));
  if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
  if(bytes[0]===137&&sig(1,3)==='PNG')return 'image/png';
  if(sig(0,4)==='RIFF'&&sig(8,4)==='WEBP')return 'image/webp';
  if(sig(0,4)==='RIFF'&&sig(8,4)==='WAVE')return 'audio/wav';
  if(sig(0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224))return 'audio/mpeg';
  if(sig(0,4)==='OggS')return 'audio/ogg';
  if(sig(4,4)==='ftyp')return type.startsWith('audio/')?'audio/mp4':'video/mp4';
  if(bytes[0]===26&&bytes[1]===69&&bytes[2]===223&&bytes[3]===163)return type.startsWith('audio/')?'audio/webm':'video/webm';
  fail('暂不支持此媒体格式。');
}

async function storage(request,db,who,path,now,access,reply,fileReply){
  const [,file,item]=path.split('/');
  if(!idOK(file))missing();
  if(request.method==='POST'&&!item){
    const max=6*1024*1024;
    if(Number(request.headers.get('Content-Length'))>max)fail('每份附件上限为 6 MB。',413);
    const bytes=new Uint8Array(await request.arrayBuffer());
    if(bytes.length<12||bytes.length>max)fail('附件大小不合适。',413);
    const mime=mediaType(bytes,request.headers.get('Content-Type')||'');
    const prior=await db.prepare('SELECT id FROM universe_files WHERE id=? AND author=? AND item IS NULL').bind(file,who).first();
    if(prior)return reply({id:file});
    const batch=[
      db.prepare('DELETE FROM universe_files WHERE item IS NULL AND created<?').bind(now-86400000),
      db.prepare('INSERT INTO universe_files(id,author,mime,bytes,created) VALUES (?,?,?,?,?)').bind(file,who,mime,bytes.length,now)
    ];
    const size=384*1024;
    for(let i=0;i<bytes.length;i+=size)batch.push(db.prepare('INSERT INTO universe_parts(file,part,data) VALUES (?,?,?)')
      .bind(file,i/size,bytes.slice(i,i+size).buffer));
    await db.batch(batch);
    return reply({id:file,mime});
  }
  if(request.method==='DELETE'&&!item){
    await db.prepare('DELETE FROM universe_files WHERE id=? AND author=? AND item IS NULL').bind(file,who).run();
    return reply({ok:true});
  }
  if(request.method!=='GET'||!idOK(item))missing();
  const rows=(await db.prepare(`SELECT f.mime,b.data FROM universe_items s
    JOIN universe_files f ON f.item=s.id AND f.author=s.author
    JOIN universe_parts b ON b.file=f.id
    WHERE s.id=? AND f.id=? AND (${access} OR (s.author=? AND s.deleted=0))
    AND f.id IN (SELECT value FROM json_each(s.detail,'$.files')) ORDER BY b.part`).bind(item,file,who).all()).results;
  if(!rows.length)missing();
  return fileReply(new Blob(rows.map(r=>r.data instanceof ArrayBuffer?r.data:new Uint8Array(r.data)),{type:rows[0].mime}));
}
async function camera(request,db,who,other,now,reply){
  const d=await body(request,1500);
  if(!idOK(d.nonce))missing();
  const key=d.nonce;
  if(d.action==='invite'){
    // Only one pair exists. Replacing an invitation also erases its camera positions.
    await db.batch([db.prepare('DELETE FROM universe_invites'),
      db.prepare('INSERT INTO universe_invites(host,nonce,expires) VALUES (?,?,?)').bind(who,key,now+120000)]);
    return reply({ok:true});
  }
  if(d.action==='leave'){
    await db.prepare('DELETE FROM universe_invites WHERE nonce=?').bind(key).run();
    return reply({ok:true});
  }
  if(d.action==='accept'){
    const result=await db.prepare('UPDATE universe_invites SET accepted=1,expires=? WHERE host=? AND nonce=? AND expires>? AND accepted=0')
      .bind(now+45000,other,key,now).run();
    if(!result.meta.changes)missing();
    return reply({ok:true});
  }
  if(d.action!=='pose'||!Array.isArray(d.pose)||d.pose.length!==6||
     d.pose.some(n=>!Number.isFinite(n)||Math.abs(n)>1000))fail('相机位置有误。');
  // Both participants must have joined. Keep only one latest, short-lived pose.
  const live={pose:d.pose,flight:flightData(d.flight)};
  if(idOK(d.target)){
    const exists=await db.prepare(`SELECT s.id FROM universe_items s WHERE s.id=? AND (${acl(who,now)}) AND (${acl(other,now)})`).bind(d.target).first();
    if(exists)live.target=exists.id;
  }else if(canonical(d.target))live.target=d.target;
  const results=await db.batch([
    db.prepare(`UPDATE universe_invites SET expires=CASE WHEN EXISTS (
      SELECT 1 FROM universe_cameras WHERE nonce=? AND author=? AND expires>?
    ) THEN ? ELSE expires END WHERE nonce=? AND accepted=1 AND expires>?`)
      .bind(key,other,now,now+45000,key,now),
    db.prepare(`INSERT INTO universe_cameras(nonce,author,pose,expires)
      SELECT nonce,?,?,? FROM universe_invites WHERE nonce=? AND accepted=1 AND expires>?
      ON CONFLICT(nonce,author) DO UPDATE SET pose=excluded.pose,expires=excluded.expires`)
      .bind(who,JSON.stringify(live),now+5000,key,now),
    db.prepare('SELECT pose FROM universe_cameras WHERE nonce=? AND author=? AND expires>?').bind(key,other,now)
  ]);
  if(!results[0].meta.changes){
    await db.prepare('DELETE FROM universe_invites WHERE nonce=? AND expires<=?').bind(key,now).run();
    missing();
  }
  const peer=JSON.parse(results[2].results[0]?.pose||'null');
  if(!peer||Array.isArray(peer))return reply({pose:peer});
  if(peer.target&&!canonical(peer.target)){
    const visible=await db.prepare(`SELECT s.id FROM universe_items s WHERE s.id=? AND (${acl(who,now)}) AND (${acl(other,now)})`).bind(peer.target).first();
    if(!visible)delete peer.target;
  }
  return reply(peer);
}
export async function universeRoute(request,env,url,who,{reply,fileReply,learning}){
  if(!['lynn','david'].includes(who))return reply({error:'请先登录小词窝或 Care。'},401);
  const db=env.DB,now=Date.now(),other=who==='lynn'?'david':'lynn',access=acl(who,now);
  const path=url.pathname.slice('/universe/'.length),method=request.method;
  const markJoin=`LEFT JOIN universe_marks m ON m.item=s.id AND m.viewer='${who}'`;
  const visibleRows=async()=> (await db.prepare(`SELECT s.id,s.version,m.pinned,m.opened
    FROM universe_items s ${markJoin} WHERE ${access} ORDER BY s.id`).all()).results;
  const readable=id=>db.prepare(`SELECT s.*,m.pinned,m.opened FROM universe_items s ${markJoin}
    WHERE s.id=? AND ${access}`).bind(id).first();
  try {
    if(path.startsWith('files/'))return await storage(request,db,who,path,now,access,reply,fileReply);
    if(path==='camera'&&method==='POST')return await camera(request,db,who,other,now,reply);
    if(path==='learning'&&method==='GET')return reply(await learning(who,day(now)));
    // Keep searches out of request URLs. A query has the same live privacy boundary as a detail fetch.
    if((path==='history'||path==='search')&&method==='POST'){
      const q=await body(request,4000);
      const filters=[access],args=[];
      const clause=(expr,value)=>{filters.push(expr);args.push(value);};
      if(q.author)clause('s.author=?',text(q.author,12));
      if(q.kind)clause('s.kind=?',text(q.kind,24));
      if(q.category)clause("json_extract(s.style,'$.category')=?",text(q.category,24));
      if(q.tag)clause("EXISTS (SELECT 1 FROM json_each(s.style,'$.tags') WHERE value=?)",text(q.tag,24));
      if(q.name)clause('instr(lower(s.title),lower(?))>0',text(q.name,72));
      const axis=q.axis==='created'?"date(s.created/1000,'unixepoch','+8 hours')":'s.event_day';
      for(const [key,sign] of [['from','>='],['to','<=']]){
        if(!q[key])continue;
        if(!validDay(q[key]))fail('日期无效。');
        clause(axis+sign+'?',q[key]);
      }
      if(q.after){if(!idOK(q.after))fail('无效的分页参数。');clause('s.id>?',q.after);}
      const hits=await db.prepare(`SELECT s.id FROM universe_items s WHERE ${filters.join(' AND ')} ORDER BY s.id LIMIT 81`)
        .bind(...args).all();
      return reply({ids:hits.results.slice(0,80).map(o=>o.id),next:hits.results.length>80?hits.results[79].id:null});
    }
    if(path==='state'&&method==='GET'){
      const after=url.searchParams.get('after')||'';
      if(after&&!idOK(after))fail('分页参数无效。');
      const [index,waiting,invitation]=await Promise.all([
        visibleRows(),
        db.prepare(`SELECT id,delivery,author FROM universe_items WHERE kind='comet' AND audience=?
          AND deleted=0 AND agreed=0 ORDER BY delivery LIMIT 50`).bind(who).all(),
        db.prepare('SELECT host,nonce,accepted FROM universe_invites WHERE expires>? ORDER BY accepted DESC,expires DESC LIMIT 1').bind(now).first()
      ]);
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([who,index,waiting.results,invitation])));
      const revision=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
      if(!after&&url.searchParams.get('since')===revision)return reply({unchanged:true,now,who});
      const rows=(await db.prepare(`SELECT s.id,s.kind,s.author,s.parent,s.audience,s.title,s.event_day,s.style,
        s.delivery,s.agreed,s.created,s.updated,s.version,m.pinned,m.opened FROM universe_items s ${markJoin}
        WHERE s.id>? AND ${access} ORDER BY s.id LIMIT 81`).bind(after).all()).results;
      const allowed=new Set(index.map(r=>r.id));
      return reply({who,now,revision,invitation,waiting:waiting.results,
        items:rows.slice(0,80).map(r=>project(r,allowed)),next:rows.length>80?rows[79].id:null});
    }
    if(path==='mine'&&method==='GET'){
      const after=url.searchParams.get('after')||'';
      if(after&&!idOK(after))fail('分页参数无效。');
      const rows=(await db.prepare('SELECT * FROM universe_items WHERE author=? AND deleted=0 AND id>? ORDER BY id LIMIT 41').bind(who,after).all()).results;
      const allowed=new Set((await visibleRows()).map(r=>r.id));
      return reply({items:rows.slice(0,40).map(r=>project(r,allowed)),next:rows.length>40?rows[39].id:null});
    }
    const [section,id,extra]=path.split('/');
    if(section!=='items'||!idOK(id)||extra)missing();
    if(method==='GET'){
      const row=await readable(id);
      if(!row)missing();
      return reply(project(row,new Set((await visibleRows()).map(r=>r.id))));
    }
    const d=await body(request,45000,method==='PUT');
    if(method==='PATCH'){
      if(d.action==='agree'){
        const result=await db.prepare(`UPDATE universe_items SET agreed=1,version=version+1,updated=?
          WHERE id=? AND kind='comet' AND audience=? AND agreed=0 AND deleted=0`).bind(now,id,who).run();
        if(!result.meta.changes)missing();
        return reply({ok:true});
      }
      const row=await readable(id);
      if(!row)missing();
      if(d.action==='pin'&&typeof d.value==='boolean')await db.prepare(`INSERT INTO universe_marks(viewer,item,pinned)
        VALUES(?,?,?) ON CONFLICT(viewer,item) DO UPDATE SET pinned=excluded.pinned`).bind(who,id,+d.value).run();
      else if(d.action==='open'&&row.author!==who&&['signal','comet'].includes(row.kind))
        await db.prepare(`INSERT INTO universe_marks(viewer,item,opened) VALUES(?,?,1)
          ON CONFLICT(viewer,item) DO UPDATE SET opened=1`).bind(who,id).run();
      else fail('无法执行这项操作。');
      return reply({ok:true});
    }
    if(!idOK(d.op)||!Number.isSafeInteger(d.version)||d.version<0)fail('需要有效的版本与操作标识。');
    const prior=await db.prepare('SELECT * FROM universe_items WHERE id=? AND author=?').bind(id,who).first();
    if(prior?.op===d.op)return reply({ok:true,id,version:prior.version});
    if(method==='DELETE'){
      if(!prior||prior.deleted)missing();
      if(prior.version!==d.version)conflict();
      const result=await db.prepare(`UPDATE universe_items SET deleted=1,title='',detail='{}',style='{}',audience='private',
        updated=?,version=version+1,op=? WHERE id=? AND author=? AND version=? AND deleted=0`).bind(now,d.op,id,who,d.version).run();
      if(!result.meta.changes)conflict();
      return reply({ok:true});
    }
    if(method!=='PUT')fail('操作不支持。',405);
    if(d.version&&!prior)missing();
    if((prior?.version||0)!==d.version||prior?.deleted)conflict();
    const kind=d.kind;
    if(!kinds.has(kind)||(prior&&prior.kind!==kind))fail('不支持这种天体。');
    const mail=kind==='comet'||kind==='signal';
    if(mail&&prior)fail('已寄出的内容不可改写，可以撤回后重新发送。');
    const audience=kind==='settings'?'private':mail?other:d.audience;
    if(!['private',other,'shared'].includes(audience))fail('请选择可见范围。');
    const capsule=kind==='comet'&&d.capsule===true;
    const name=text(d.name,capsule?Infinity:72);
    if(!name||!validDay(d.event))fail('请填写名称和有效日期。');
    const style=appearance(d.style,kind),detail=detailData(d.detail,capsule);
    let parent=null,delivery=0,agreed=1;
    if(kind==='entry'){
      if(!idOK(d.parent)||(prior&&prior.parent!==d.parent))missing();
      const host=await readable(d.parent);
      if(!host||!bodies.includes(host.kind))missing();
      parent=host.id;
    }
    if(d.capsule===true&&(kind!=='comet'||d.mode!=='date'))fail('时间胶囊必须指定未来的开启时间。');
    if(kind==='comet'&&d.mode!=='now'){
      if(!['date','holiday','agreement'].includes(d.mode)||!Number.isSafeInteger(d.delivery)||
        d.delivery<=now||d.delivery>253402271999000)fail('请指定一个未来的北京时间。');
      if(d.capsule===true)style.capsule=true;
      delivery=d.delivery;
      agreed=Number(d.mode!=='agreement');
    }
    if(mail&&!detail.text&&!detail.files.length&&!style.link&&!style.gift)fail('请留下文字或附件。');
    const targets=unique((style.frames||[]).map(f=>f.ref).filter(idOK));
    if(targets.length){
      const readableRefs=await db.prepare(`SELECT s.id,s.kind FROM universe_items s WHERE s.id IN
        (SELECT value FROM json_each(?)) AND ${access}`).bind(JSON.stringify(targets)).all();
      if(readableRefs.results.length!==targets.length||readableRefs.results.some(r=>!canFrame(r.kind)))missing();
    }
    for(const key of ['model','texture'])if(style[key]){
      if(!detail.files.includes(style[key]))fail('素材需要附加在这条记录中。');
      const row=await db.prepare('SELECT mime FROM universe_files WHERE id=? AND author=? AND (item IS NULL OR item=?)')
        .bind(style[key],who,id).first();
      if(!row?.mime.startsWith(key==='model'?'model/':'image/'))fail('素材类型不匹配。');
    }
    const refs=unique([...(style.edges?.flat()||[]),...(style.link?[style.link]:[])]);
    if(refs.length){
      const valid=(await db.prepare(`SELECT s.id,s.audience,s.author FROM universe_items s
        WHERE s.kind='star' AND s.id IN (SELECT value FROM json_each(?)) AND ${access}`).bind(JSON.stringify(refs)).all()).results;
      if(valid.length!==refs.length||valid.some(r=>r.audience==='private'&&audience!=='private'))
        fail('请先确认所选恒星已向相应成员开放。');
    }
    if(detail.files.length){
      const f=await db.prepare(`SELECT COUNT(*) AS n FROM universe_files WHERE author=? AND (item IS NULL OR item=?)
        AND id IN (SELECT value FROM json_each(?))`).bind(who,id,JSON.stringify(detail.files)).first();
      if(f.n!==detail.files.length)fail('附件不可用，请重新选择。');
    }
    const values=[audience,name,d.event,JSON.stringify(style),JSON.stringify(detail),now,d.op];
    if(prior){
      const result=await db.prepare(`UPDATE universe_items SET audience=?,title=?,event_day=?,style=?,detail=?,
        updated=?,op=?,version=version+1 WHERE id=? AND author=? AND version=? AND deleted=0`)
        .bind(...values,id,who,d.version).run();
      if(!result.meta.changes)conflict();
    }else{
      const make=`INSERT INTO universe_items (audience,title,event_day,style,detail,updated,op,id,author,
        kind,parent,delivery,agreed,created) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?`;
      const args=[...values,id,who,kind,parent,delivery,agreed,now];
      if(kind==='star'&&d.wish){
        if(!idOK(d.wish)||!Number.isInteger(d.wishVersion))fail('缺少愿望版本。');
        const condition=`id=? AND author=? AND version=? AND deleted=0 AND kind='wish' AND json_extract(style,'$.link') IS NULL`;
        const target=[d.wish,who,d.wishVersion];
        const [made]=await db.batch([
          db.prepare(make+' WHERE EXISTS (SELECT 1 FROM universe_items WHERE '+condition+')').bind(...args,...target),
          db.prepare(`UPDATE universe_items SET style=json_set(style,'$.link',?),version=version+1,updated=? WHERE ${condition}`).bind(id,now,...target)
        ]);
        if(!made.meta.changes)conflict();
      }else if(kind==='vessel'){
        const done=await db.prepare(make+" WHERE NOT EXISTS (SELECT 1 FROM universe_items WHERE author=? AND kind='vessel' AND deleted=0)").bind(...args,who).run();
        if(!done.meta.changes)conflict();
      }else await db.prepare(make).bind(...args).run();
    }
    return reply({id,ok:true,version:d.version+1});
  }catch(err){
    if(err.universeStatus)return reply({error:err.message},err.universeStatus);
    if(/UNIQUE constraint/.test(String(err)))return reply({error:'这条记录已经存在，请刷新后继续。'},409);
    return reply({error:'宇宙暂时无法同步，请稍后重试。'},503);
  }
}
