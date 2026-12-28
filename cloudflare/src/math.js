// Single David Care principal, separate from vocabulary, mail and the shared sky.
// Only the existing summary's status/version is returned, never its private content.
import {attempt,cursor,emptyProgress,known,mergeLegacy,snapshot,statistics,time} from '../../math/progress.js';

const mathStar='2ef5f904-318d-46db-8cc5-9d812345d220';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const limit=n=>n===1||n===2;
function validEvent(e,now){
  if(!object(e)||!uuid(e.op)||!time(e.at)||e.at>now+86400000)return false;
  if(e.type==='pace')return limit(e.value);
  if(e.type==='import'){
    const v=e.value;
    if(!object(v)||!object(v.items)||!limit(v.dailyLimit))return false;
    const p=snapshot(v);
    return Object.keys(p.items).length===Object.keys(v.items).length&&
      Object.values(p.items).every(item=>item.last<=now+86400000)&&
      (!v.today?.tries||p.today.tries===v.today.tries)&&(!v.round||!!p.round);
  }
  if(e.round!==null&&!cursor(e.round))return false;
  return e.type==='move'||(e.type==='grade'&&known(e.card)&&typeof e.correct==='boolean');
}
function apply(book,e){
  const p=book.progress;
  if(e.type==='import'){
    const legacy=snapshot(e.value);
    if(!book.started){
      book.progress=legacy;
      book.moved=book.paced=e.at;
    }else mergeLegacy(p,legacy);
  }else if(e.type==='pace'){
    if(e.at>=book.paced){p.dailyLimit=e.value;book.paced=e.at;}
  }else{
    if(e.type==='grade')attempt(p,e.card,e.correct,e.at);
    if(e.at>=book.moved){p.round=cursor(e.round);book.moved=e.at;}
  }
  book.started=true;
}
async function noteStatus(db){
  const row=await db.prepare("SELECT version,deleted,audience,title,kind,detail FROM universe_items WHERE id=? AND author='david'").bind(mathStar).first();
  if(!row)return {mode:'missing'};
  if(row.deleted)return {mode:'deleted'};
  if(row.audience!=='lynn')return {mode:'private'};
  let detail;
  try{detail=JSON.parse(row.detail);}catch{return {mode:'edited'};}
  if(row.kind!=='star'||row.title!=='David 的数学手记'||detail?.files?.length||detail?.url||
    typeof detail?.text!=='string'||!detail.text.startsWith('AP Calculus BC · '))return {mode:'edited'};
  const date=detail.text.match(/^AP Calculus BC · (\d{4}-\d\d-\d\d)\n/)?.[1];
  return {mode:'shared',version:row.version,date,matches:p=>!!(p&&date&&detail.text===statistics(p,date))};
}
export async function mathProgress(db,data,reply){
  const bad=()=>reply({error:'数学进度格式不完整。请保留本机记录。'},400);
  const conflict=()=>reply({error:'设备记录有变化，请保留本机进度并重新同步。'},409);
  // Pin only an existing, active, verbatim auto-summary. After a concurrent
  // grade it can be brought forward, without adopting an edited/revoked note.
  function result(revision,book,note){
    const progress=book.started?book.progress:null;
    if(note.mode==='shared')note={mode:'shared',version:note.version,date:note.date,aligned:note.matches(progress),
      previous:book.summaryVersion===note.version};
    return reply({revision,progress,note});
  }
  const now=Date.now();
  if(data){
    if(!uuid(data.client)||!Number.isSafeInteger(data.after)||data.after<0||data.after>1e9||
      !Array.isArray(data.events)||!data.events.length||data.events.length>16||
      !data.events.every((e,i)=>validEvent(e,now)&&(e.type!=='import'||data.after+i===0)))return bad();
  }
  // Receipts and the resulting progress commit together. If a response was lost,
  // a repeated prefix is skipped, not counted again. A competing tab never wins
  // by replacing the whole snapshot: retry its events against the current row.
  for(let tries=0;tries<4;tries++){
    const row=await db.prepare('SELECT revision,payload FROM david_math_progress WHERE id=1').first();
    const revision=row?.revision||0;
    const book=row?JSON.parse(row.payload):{progress:emptyProgress(),started:false,moved:0,paced:0,receipts:{}};
    const note=await noteStatus(db);
    if(!data)return result(revision,book,note);
    const {client,after,events}=data;
    const receipt=book.receipts[client],skip=(receipt?.through||0)-after;
    if(skip<0||skip>events.length||(skip&&events[skip-1].op!==receipt.op))return conflict();
    if(!receipt&&Object.keys(book.receipts).length>=512)return reply({error:'已达到设备数量上限。'},429);
    if(skip===events.length)return result(revision,book,note);
    if(note.mode!=='shared')book.summaryVersion=0;
    else if(book.started&&note.matches(book.progress))book.summaryVersion=note.version;
    for(const e of events.slice(skip))apply(book,e);
    book.receipts[client]={through:after+events.length,op:events.at(-1).op};
    const payload=JSON.stringify(book);
    const write=row?
      db.prepare('UPDATE david_math_progress SET payload=?,updated_at=?,revision=revision+1 WHERE id=1 AND revision=?').bind(payload,now,revision):
      db.prepare('INSERT INTO david_math_progress(id,revision,payload,updated_at) VALUES(1,1,?,?) ON CONFLICT(id) DO NOTHING').bind(payload,now);
    if((await write.run()).meta.changes===1)return result(revision+1,book,note);
  }
  // Temporary write contention is safe to retry, unlike a divergent client receipt.
  return reply({error:'正在处理另一台设备的进度，请稍后再试。'},503);
}
