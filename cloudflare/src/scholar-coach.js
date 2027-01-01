// Optional, owner-triggered cloud coaching. No board rows, notes, raw user
// prompts, scores, courses, personal identifiers or private URLs leave the Worker.
import schools from '../../scholar/schools.json' with {type:'json'};
const catalog=new Map(schools.map(s=>[s.id,s.zh||s.name]));
export const knownSchool=id=>typeof id==='string'&&catalog.has(id);
// The model chooses a school and research angle. School names and instructions
// are always assembled here; no generated claim becomes a university fact.
export const retryDelay=5*60*1000;
const paths={
  curriculum:['比较入门课','先看看自己想学什么，再对照专业名称。','在本科培养方案里找到一门感兴趣的课，核对先修要求和开课年级。'],
  lab:['找一个实践机会','把兴趣变成一个能亲手试一试的问题。','在本科项目或社团页面找一个实践机会，查清参与门槛和产出。'],
  costs:['列一份费用清单','先确认预算由哪些部分组成。','分别找学费、住宿和资助的官方页面，标明币种、学年和适用身份。'],
  requirements:['核对申请条件','区分必须提交的材料和可选材料，少走弯路。','查本科招生页面，按你适用的申请身份标出一条材料要求和一条待问的问题。'],
  direction:['比较专业路径','研究课程选择的弹性，比只看一个名次更有用。','找一个同方向专业，对照核心课、选修课和入学后的选择条件。']
};
function schoolTask(id,answer,field,stage){
  const text=answer.title+' '+answer.notes;
  const route=Object.hasOwn(paths,answer.angle)?answer.angle:/费用|预算/.test(text)?'costs':
    /实践|实习|社团|实验室/.test(text)?'lab':/申请|材料/.test(text)?'requirements':
    /专业路径|选修/.test(text)?'direction':'curriculum';
  const [title,reason,step]=paths[route],name=catalog.get(id);
  const result=stage==='start'?'留下一条来源和一个问题。':stage==='deepen'?'再挑一所学校做一行对照。':'写下你的发现和它对选校的影响。';
  return {schoolId:id,title:name+' · '+title,reason,
    notes:(field==='explore'?'':'关注方向：'+areas[field]+'。\n')+step+'\n'+result+' 附上官网链接与适用学年，查不到的先标为待核实。'};
}
const areas={
  explore:'不限方向',cs:'计算机与数据',engineering:'工程与技术',science:'数学与自然科学',
  arts:'艺术与设计',humanities:'人文与社会科学',business:'商科与经济',health:'生命与健康'
};
const topics={
  project:'个人项目',competition:'竞赛准备',enrichment:'背景提升与实践',
  exam:'标化准备',application:'申请准备',university:'院校调研'
};
const steps={start:'找到第一步',deepen:'推进一次实验或练习',evidence:'整理可验证的成果'};
const beijing=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const plain=(s,n)=>typeof s==='string'&&!!s.trim()&&[...s].length<=n&&
  !/(?:https?:|www\.|mailto:|lwplan_|[<>]|保证录取|保录|录取率|录取概率|截止日期为|排名第|[0-9]{4}[-年/.])/i.test(s);
const generic='暂时没有收到完整建议。可以先看本机推荐，日历没有变化。';
const system='你是升学规划小助理 Claudy。给中学生提出一个具体、可验证、在给定时长内能独立完成的小步骤。给出中文 JSON，且只有 {"title":"行动短标题","reason":"为什么值得做","notes":"两三个动词开头的小步骤和一个可保存的结果","school":0,"angle":"curriculum"}。标题最长50字，理由最长100字，行动最长200字。只建议，不假装已安排或已完成。学校调研时仅从给出的有序学校名单选一所，school 用从0开始的数组下标；不要在文本重复校名。angle 从 curriculum（课程）、lab（实践）、costs（费用）、requirements（申请材料）、direction（专业路线）中选一项。其他主题 school 用0。不捏造任何人的经历、成绩、学校的专业、排名、政策、学费、录取概率或截止日期。不输出网址、联系人或 Markdown。把需要查官网的问题留给学生查证。';
export async function createCoachCard(env,data,h,{find,save},send=fetch){
  const {requireThat:ok,only}=h;
  only(data,new Set(['requestId','focus','field','stage','duration','schools','daily']));
  const {requestId,focus,field,stage,duration,schools:list=[],daily=false}=data;
  const valid=(map,key)=>typeof key==='string'&&Object.hasOwn(map,key);
  ok(h.validId(requestId)&&requestId[14]==='4'&&requestId.toLowerCase()===requestId&&
     valid(areas,field)&&valid(topics,focus)&&valid(steps,stage)&&[20,30,45,60].includes(duration)&&
     typeof daily==='boolean'&&(!daily||focus==='university'),'请选择方向、阶段和可用时间。');
  ok(Array.isArray(list)&&list.length<=8&&list.every(knownSchool)&&list.length===new Set(list).size&&
    (focus==='university'?list.length>0:!list.length),'请从当前目录选择候选学校。');
  const db=env.DB,day=beijing();
  const now=Date.now();
  // A lost request must not reserve a whole day. Release a five-minute old
  // lease only if no card exists. A failed lease still counts against the cap.
  if(daily)await db.prepare(
    'UPDATE scholar_coach_use SET expired=1 WHERE day=? AND daily=1 AND expired=0 AND started_at<=? '+
    "AND NOT EXISTS (SELECT 1 FROM scholar_advice WHERE id=scholar_coach_use.request_id AND origin='claudy')"
  ).bind(day,now-retryDelay).run();
  const existing=async()=>{
    const row=await db.prepare('SELECT request_id FROM scholar_coach_use WHERE request_id=? OR (day=? AND daily=1 AND expired=0 AND ?=1) LIMIT 1')
      .bind(requestId,day,daily?1:0).first();
    if(!row)return null;
    const item=await find(row.request_id);
    ok(item?.origin==='claudy','这次请求已经处理过或仍在生成，请刷新问答板。',409);
    return {item,version:item.revision};
  };
  const previous=await existing();
  if(previous)return previous;
  ok(env.DEEPSEEK_API_KEY,'云端建议暂未启用。本机推荐和电脑 AI 仍可用。',503);
  ok(!await find(requestId),'这条建议编号已被占用。',409);
  ok(await db.prepare("SELECT 1 ok WHERE (SELECT count(*) FROM scholar_advice WHERE status IN ('pending','later'))<96").first(),
    '建议已满，先处理几条再生成。',429);
  const claim=await db.prepare('INSERT INTO scholar_coach_use(request_id,day,started_at,daily) '+
    'SELECT ?,?,?,? WHERE (SELECT count(*) FROM scholar_coach_use WHERE day=? AND daily=?)<? '+
    'AND NOT EXISTS (SELECT 1 FROM scholar_coach_use WHERE day=? AND daily=? AND started_at>?) '+
    'ON CONFLICT DO NOTHING').bind(requestId,day,now,daily?1:0,day,daily?1:0,daily?2:6,day,daily?1:0,now-(daily?retryDelay:8000)).run();
  if(!claim.meta.changes){
    const repeat=await existing();if(repeat)return repeat;
    ok(false,daily?'每日选校今天已尝试过，请用主动生成。':'请间隔 8 秒再试。主动生成每天最多 6 次。',429);
  }
  const summary={topic:topics[focus],field:areas[field],step:steps[stage],minutes:duration,schools:list.map(id=>catalog.get(id))};
  let answer;
  try{
    const response=await send('https://api.deepseek.com/chat/completions',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(14000),
      headers:{Authorization:'Bearer '+env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:'deepseek-flash',thinking:{type:'disabled'},response_format:{type:'json_object'},max_tokens:640,
        messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(summary)}]})
    });
    if(response.status===200){
      const choice=(await response.json()).choices?.[0];
      if(choice?.finish_reason==='stop'&&typeof choice.message?.content==='string')answer=JSON.parse(choice.message.content);
    }else await response.body?.cancel();
  }catch{/* Neither model errors nor provider responses are exposed to clients. */}
  ok(plain(answer?.title,80)&&plain(answer.reason,170)&&plain(answer.notes,420),generic,503);
  const card={id:requestId,kind:'task',title:answer.title.trim(),reason:answer.reason.trim(),notes:answer.notes.trim(),duration};
  if(list.length){
    ok(Number.isInteger(answer.school)&&list[answer.school],generic,503);
    Object.assign(card,schoolTask(list[answer.school],answer,field,stage));
  }
  card.question=card.schoolId?'想用 '+duration+' 分钟，了解一下'+catalog.get(card.schoolId)+'吗？':
    '想用 '+duration+' 分钟，'+card.title.replace(/[？?。！!]+$/u,'')+'吗？';
  return save(card);
}
