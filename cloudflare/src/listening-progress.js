const limit=2_000_000;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
export const listeningPack=env=>env.LYNN_LISTENING_ENABLED==='1'&&/^[a-z0-9-]{1,64}$/.test(env.LYNN_LISTENING_PACK_ID||'')?env.LYNN_LISTENING_PACK_ID:null;
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=30000?n:null;
function metric(x){
  const done=count(x?.done),total=count(x?.total);
  return done!==null&&total!==null&&done<=total?{done,total}:null;
}
const validDay=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function cleanSummary(raw){
  const cumulative=metric(raw?.cumulative);
  if(!cumulative)return null;
  if(raw.plan===null)return {cumulative,plan:null};
  if(!record(raw.plan)||Object.keys(raw.plan).length>60)return null;
  const plan={};
  for(const [d,x] of Object.entries(raw.plan)){
    const m=metric(x);
    if(!validDay(d)||!m||m.total>34)return null;
    plan[d]=m;
  }
  return {cumulative,plan};
}
const row=(db,id)=>db.prepare('SELECT revision,updated_at,payload,summary FROM lynn_listening_progress WHERE pack_id = ?').bind(id).first();
export async function lynnListeningState(request,env,authorized,reply){
  if(!await authorized(request,env))return reply({error:'请先登录 Lynn 的小词窝。'},401);
  const packId=listeningPack(env);
  if(!packId)return reply({error:'听力资源尚未启用。'},404);
  if(request.method==='GET'){
    const value=await row(env.DB,packId);
    return reply(value?{packId,revision:value.revision,progress:JSON.parse(value.payload)}:{packId,revision:0,progress:null});
  }
  if(request.method!=='PUT')return reply({error:'不支持此操作。'},405);
  const body=await request.arrayBuffer();
  if(!body.byteLength||body.byteLength>limit)return reply({error:'听力记录体积无效。'},413);
  let data;
  try{data=JSON.parse(new TextDecoder().decode(body));}catch{return reply({error:'听力记录格式无效。'},400);}
  const {revision,progress}=data||{},state=progress?.state,summary=cleanSummary(progress?.summary);
  if(data?.packId!==packId||progress?.app!=='lynn-listening'||!Number.isSafeInteger(revision)||revision<0||
    state?.version!==2||!record(state.words)||!record(state.lists)||!summary)
    return reply({error:'听力资源或记录版本不匹配。'},400);
  const payload=JSON.stringify({app:'lynn-listening',state,summary}),stamp=new Date().toISOString();
  const stmt=revision===0?
    env.DB.prepare('INSERT OR IGNORE INTO lynn_listening_progress (pack_id,revision,updated_at,payload,summary) VALUES (?,1,?,?,?)').bind(packId,stamp,payload,JSON.stringify(summary)):
    env.DB.prepare('UPDATE lynn_listening_progress SET revision=revision+1,updated_at=?,payload=?,summary=? WHERE pack_id=? AND revision=?').bind(stamp,payload,JSON.stringify(summary),packId,revision);
  if(!(await stmt.run()).meta?.changes)return reply({error:'另一台设备已有更新；本机记录未覆盖。'},409);
  return reply({revision:revision+1});
}
export async function listeningCareTrack(env,day){
  const id=listeningPack(env);
  if(!id)return null;
  const value=await row(env.DB,id);
  if(!value)return {done:0,total:0,label:'听力 · 未开始'};
  const data=cleanSummary(JSON.parse(value.summary));
  if(!data)return null;
  const current=data.plan?data.plan[day]:data.cumulative;
  return {...(current||{done:0,total:0}),label:data.plan?'今日完成单元':'词库累计'};
}
export function cet4CareTrack(state,day){
  const decks=(state.decks||[]).filter(d=>d.sourceType==='builtin-cet4');
  const deck=decks.find(d=>d.id===state.activeDeckId)||decks[0];
  if(!deck)return {done:0,total:0,label:'今日新词'};
  const done=Object.values(deck.progress||{}).filter(p=>p?.firstSeenDate===day).length;
  const plan=state.dailyPlan;
  const total=plan?.date===day&&Number.isSafeInteger(plan.target)&&plan.target>0?plan.target:15;
  return {done,total,label:'今日新词'};
}

export async function lynnListeningCatalog(request,env,authorized,reply){
  if(!await authorized(request,env))return reply({error:'请先登录 Lynn 的小词窝。'},401);
  const packId=listeningPack(env);
  if(!packId||(!env.LYNN_LISTENING_CATALOG&&env.LYNN_LISTENING_CATALOG_D1!=='1'))return reply({error:'听力资源尚未启用。'},404);
  if(request.method!=='GET')return reply({error:'不支持此操作。'},405);
  if(!env.LYNN_LISTENING_CATALOG){
    const {results}=await env.DB.prepare(
      'SELECT unit_key,payload FROM lynn_listening_catalog WHERE pack_id=? ORDER BY CAST(SUBSTR(unit_key,2) AS INTEGER)'
    ).bind(packId).all();
    if(!results?.length||results.length>34)return reply({error:'听力词表未配置。'},404);
    if(results.reduce((n,row)=>n+row.payload.length,0)>4_000_000)return reply({error:'听力词表配置过大。'},503);
    const lists=results.map(row=>JSON.parse(row.payload));
    if(lists.some((l,i)=>!/^A(?:[1-9]|[12]\d|3[0-4])$/.test(l.key)||l.key!==results[i].unit_key||!Array.isArray(l.words)))return reply({error:'听力词表配置不匹配。'},503);
    return reply({packId,lists});
  }
  const asset=await env.LYNN_LISTENING_CATALOG.get(packId+'/manifest.json');
  if(!asset||asset.size<1||asset.size>4_000_000)return reply({error:'听力词表未配置。'},404);
  const value=await asset.json();
  if(value?.packId!==packId||!Array.isArray(value.lists))return reply({error:'听力词表配置不匹配。'},503);
  return reply({packId,lists:value.lists});
}
