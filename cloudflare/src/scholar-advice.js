// An inbox is not a calendar. Only a signed Care web session may make the
// transition, and only an explicit acceptance has access to a board write.
import {createCoachCard, knownSchool, retryDelay} from './scholar-coach.js';
import {slotConflicts} from '../../scholar/slots.js';

export const adviceRoutes = [
  ['/scholar/inbox', ['GET']], ['/scholar/suggest', ['POST']],
  ['/scholar/decide', ['POST']], ['/scholar/coach', ['POST']]
];
const nextRev = '(SELECT coalesce(max(revision),0)+1 FROM scholar_advice)';
const openLimit = "(SELECT count(*) FROM scholar_advice WHERE status IN ('pending','later')) < 96";
const full = '待决定和暂存已满 96 条，先处理几条建议。';
const changed = '建议或课表已有变化，已保留原安排，请刷新后重新确认。';
const fields = new Set(['id','kind','question','reason','title','notes','duration','date','start','end','schoolId']);
const categories = new Set(['task','competition','project','enrichment','exam']);
const statuses = {accept:'accepted',later:'later',dismiss:'dismissed',reopen:'pending'};
const minute = s => Number(s.slice(0,2))*60+Number(s.slice(3));
const lengthOK = n => Number.isInteger(n)&&n>=10&&n<=180;
const uuid4 = (v,h) => h.validId(v) && v[14]==='4' && v===v.toLowerCase();

function normalize(raw,h) {
  const {only,requireThat:ok,checkText,checkItem}=h;
  only(raw,fields);
  ok(uuid4(raw.id,h)&&categories.has(raw.kind),'请使用新的小写 UUID v4 和可排期的建议类别。');
  const card={id:raw.id,kind:raw.kind};
  for(const [key,n] of Object.entries({question:240,title:160,reason:600,notes:1200})){
    if(raw[key]===undefined && ['notes','reason'].includes(key))continue;
    checkText(raw[key],n,key);
    const value=raw[key].trim();
    if(value)card[key]=value;
  }
  ok(card.question&&card.title,'请同时填写问题和要排入日历的事项。');
  if(raw.schoolId!==undefined){
    ok(knownSchool(raw.schoolId),'这所学校不在当前目录，请省略 schoolId 或选择目录里的院校。');
    card.schoolId=raw.schoolId;
  }
  const {date='',start='',end=''}=raw;
  checkItem({id:card.id,title:card.title,kind:card.kind,date,start,end});
  ok(!!date===!!start&&!!start===!!end,'请同时给出建议日期、开始和结束时间，或全部留空。');
  const duration=start?minute(end)-minute(start):raw.duration===undefined?30:raw.duration;
  ok(lengthOK(duration)&&(raw.duration===undefined||raw.duration===duration),'时长须为 10 至 180 分钟的整数，并与起止时间一致。');
  card.duration=duration;
  if(date)card.date=date;
  if(start)Object.assign(card,{start,end});
  return card;
}

const cardOf = row => ({
  ...JSON.parse(row.payload),origin:row.origin,revision:row.revision,status:row.status,
  createdAt:row.created_at,...(row.decided_at?{decidedAt:row.decided_at}:{}),
  ...(row.plan_id?{planId:row.plan_id}:{})
});

// The overview and minute poll don't need private message bodies or old history.
async function summary(db,actor,h){
  const {hash}=actor;
  const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const row=await db.prepare(
    'SELECT (SELECT coalesce(max(revision),0) FROM scholar_advice) AS version,'+
    "(SELECT count(*) FROM scholar_advice WHERE status='pending') AS pending,"+
    "(SELECT count(*) FROM scholar_advice WHERE status='later') AS later,"+
    '(SELECT count(*)>=2 OR coalesce(max(started_at),0)>? OR count(a.id)>0 FROM scholar_coach_use c '+
    "LEFT JOIN scholar_advice a ON a.id=c.request_id AND a.origin='claudy' WHERE day=? AND daily=1) AS daily "+
    'WHERE '+h.access
  ).bind(Date.now()-retryDelay,day,hash,hash,Date.now()).first();
  h.requireThat(row,'规划配对已失效，请重新配对。',401);
  return {...row,day,daily:Boolean(row.daily)};
}

async function inbox(db,actor,h){
  const {hash}=actor;
  // Return every open card, plus recent closed history. A sentinel distinguishes
  // an empty inbox from a device revoked between identity() and this query.
  const result=await db.prepare(
    'SELECT a.* FROM (SELECT 1) b LEFT JOIN scholar_advice a ON 1=1 WHERE '+h.access+
    " ORDER BY (status IN ('pending','later')) DESC, revision DESC LIMIT 240"
  ).bind(hash,hash,Date.now()).all();
  h.requireThat(result.results.length,'规划配对已失效，请重新配对。',401);
  const items=result.results.filter(x=>x.id).map(cardOf);
  return {version:Math.max(0,...items.map(x=>x.revision)),items};
}
async function one(db,id,hash,h) {
  const row=await db.prepare('SELECT * FROM scholar_advice WHERE id=? AND '+h.access)
    .bind(id,hash,hash,Date.now()).first();
  return row?cardOf(row):null;
}
const sameCard=(stored,proposed)=>[...fields].every(key=>stored[key]===proposed[key]);

async function propose(db,actor,h,raw,origin){
  const value=normalize(raw,h), {hash}=actor, payload=JSON.stringify(value);
  const row=await db.prepare(
    'INSERT INTO scholar_advice(id,revision,payload,origin,status,created_at) '+
    "SELECT ?,"+nextRev+",?,?,'pending',? WHERE "+h.access+' AND '+openLimit+
    ' ON CONFLICT(id) DO NOTHING'
  ).bind(value.id,payload,origin,Date.now(),hash,hash,Date.now()).run();
  const card=await one(db,value.id,hash,h);
  if(!card&&hash)h.requireThat(await db.prepare('SELECT 1 AS allowed WHERE '+h.access)
    .bind(hash,hash,Date.now()).first(),'该设备配对已失效。',401);
  h.requireThat(card,full,429);
  if(!row.meta.changes)h.requireThat(card.origin===origin&&sameCard(card,value),
    '这条建议编号已用于其他内容。请先检查问答板。',409);
  return {item:card,version:card.revision};
}

function planned(card,input,board,h){
  const {date,start,end}=input;
  const item=h.checkItem({id:crypto.randomUUID(),title:card.title,kind:card.kind,
    date,start,end,progress:0,status:'todo',...(card.notes?{notes:card.notes}:{})});
  h.requireThat(date&&start&&end&&lengthOK(minute(end)-minute(start)),'请选择同一天内 10 至 180 分钟的有效时段。');
  h.requireThat(Date.parse(date+'T'+start+':00+08:00')>=Date.now(),'这个时间已经过去，请重新选时间。',409);
  const blocked=slotConflicts(board.items,item).length;
  h.requireThat(!blocked,'这段时间已有安排，换一个空档再确认。',409);
  return item;
}

async function decide(db,actor,h,data) {
  const {only,requireThat:ok,load,apply}=h;
  only(data,new Set(['id','decision','proposal','revision','baseVersion','date','start','end']));
  const {id,decision,revision,baseVersion}=data;
  ok(uuid4(id,h)&&typeof decision==='string'&&Object.hasOwn(statuses,decision)&&
    Number.isSafeInteger(revision)&&revision>=0,'请先选择问答卡和操作。');
  const status=statuses[decision],accepting=status==='accepted';
  if(!accepting)ok(['baseVersion','date','start','end'].every(key=>!Object.hasOwn(data,key)),
    '暂存或忽略时请勿提交排期。');
  let proposal;
  if(data.proposal!==undefined){
    proposal=normalize(data.proposal,h);
    ok(proposal.id===id&&revision===0,'建议标识不匹配。');
  }
  const old=await one(db,id,'',h);
  if(!old)ok(proposal&&decision!=='reopen'&&revision===0,changed,409);
  if(old&&proposal)ok(old.origin==='guide'&&sameCard(old,proposal),changed,409);
  // Same card + different time is a competing choice, not a retry. Use the
  // V1 receipt (not today's editable task) so later edits/deletion remain safe.
  const intent=accepting?await h.digest(JSON.stringify([id,data.date,data.start,data.end])):null;
  const response=async()=>{
    const latest=await one(db,id,'',h);
    ok(latest?.status===status,changed,409);
    const result={item:latest,inbox:await inbox(db,actor,h)};
    if(accepting){
      const latestPlan=await load(db,actor,'advice:'+latest.planId);
      ok(latestPlan.receipt===intent,'这条建议已经安排在其他时间，请刷新后查看日历。',409);
      result.board=latestPlan.board;
    }
    return result;
  };
  // An acknowledgement may be lost even after commit. Never recreate a task,
  // including after the task was subsequently edited or moved to the trash.
  if(old?.status===status)return response();
  if(old){
    ok(old.revision===revision,changed,409);
    ok(old.status!=='accepted'&&(old.status!=='dismissed'||decision==='reopen'),changed,409);
    ok(decision!=='reopen'||old.status==='dismissed'||old.status==='later',changed,409);
  }
  const now=Date.now();
  let change,planId=null,guard='1=1',guardArgs=[];
  if(accepting){
    ok(Number.isSafeInteger(baseVersion)&&baseVersion>=0,'请先刷新日历。');
    const {board}=await load(db,actor);
    ok(board.version===baseVersion,changed,409);
    const task=planned(old||proposal,data,board,h);
    planId=task.id;
    change=apply(board,[{action:'put',item:task}]);
    guard='(SELECT version FROM scholar_board WHERE id=1)=? AND ? >= ('+h.dbMillis+')';
    guardArgs=[baseVersion,Date.parse(task.date+'T'+task.start+':00+08:00')];
  }else if(status!=='dismissed'&&(!old||old.status==='dismissed'))guard=openLimit;
  const transition=old?
    db.prepare('UPDATE scholar_advice SET status=?,revision='+nextRev+',decided_at=?,plan_id=? WHERE '+
      'id=? AND revision=? AND '+guard).bind(status,now,planId,id,revision,...guardArgs):
    db.prepare('INSERT INTO scholar_advice(id,revision,payload,origin,status,created_at,decided_at,plan_id) '+
      "SELECT ?,"+nextRev+",?,'guide',?,?,?,? WHERE "+guard+' ON CONFLICT(id) DO NOTHING')
      .bind(id,JSON.stringify(proposal),status,now,now,planId,...guardArgs);
  if(!accepting){
    const {meta}=await transition.run();
    if(!meta.changes&&guard===openLimit&&!(await one(db,id,'',h)))ok(false,full,429);
    if(!meta.changes&&old?.status==='dismissed'&&(await one(db,id,'',h))?.status==='dismissed')ok(false,full,429);
    return response();
  }
  // One D1 transaction. Only the winner has this NEW server-generated planId.
  // Old V1 writers also compare scholar_board.version, so stale agenda writes
  // cannot land between a conflict check and this insert.
  const claimed='EXISTS (SELECT 1 FROM scholar_advice WHERE id=? AND plan_id=?)';
  await db.batch([
    transition,
    db.prepare('UPDATE scholar_board SET version=version+1,updated_at=?,items=? WHERE id=1 AND version=? AND '+claimed)
      .bind(change.next.updatedAt,change.live,baseVersion,id,planId),
    db.prepare('INSERT INTO scholar_ops(op_id,version,request_hash) SELECT ?,?,? WHERE '+claimed)
      .bind('advice:'+planId,baseVersion+1,intent,id,planId)
  ]);
  return response();
}

export async function advice(request,env,actor,path,h){
  const db=env.DB;
  if(path==='/scholar/inbox')return new URL(request.url).searchParams.get('summary')==='1'
    ?summary(db,actor,h):inbox(db,actor,h);
  if(path==='/scholar/suggest')return propose(db,actor,h,await h.readBody(request,16384),actor.hash?'mcp':'guide');
  h.requireThat(!actor.hash,'确认排期或使用云端建议，请由 David 在 Care 网页操作。',403);
  if(path==='/scholar/decide')return decide(db,actor,h,await h.readBody(request,16384));
  return createCoachCard(env,await h.readBody(request,4096),h,{
    find:id=>one(db,id,'',h),save:raw=>propose(db,actor,h,raw,'claudy')
  });
}
