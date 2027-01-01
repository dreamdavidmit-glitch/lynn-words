// David's private inbox. Keep markup and presentation separate from writes.
import {esc as e,icon,btn,tab,empty} from './ui.js?v=admit1';
import {groups,dayName,dayText,addDays,weekday,finished} from './plan.js?v=admit1';
import {insights} from './mentor.js?v=admit2';
export const topics={university:'院校调研',competition:'竞赛准备',project:'个人项目',enrichment:'背景提升',exam:'标化准备',application:'申请材料'};
export const fields={explore:'不限方向',cs:'计算机与数据',engineering:'工程与技术',science:'数学与自然科学',
  arts:'艺术与设计',humanities:'人文与社会科学',business:'商科与经济',health:'生命与健康'};
const stages={start:'找到第一步',deepen:'继续深入',evidence:'整理成果'};
const origin={claudy:'Claudy',mcp:'电脑 AI',guide:'本机建议'};
const options=(list,value)=>Object.entries(list).map(([key,name])=>`<option value="${e(key)}"${key===String(value)?' selected':''}>${e(name)}</option>`).join('');
const option=(field,label,dict,value)=>`<label>${e(label)}<select name="${field}">${options(dict,value)}</select></label>`;
const when=(date,day)=>date===day?'今天':date===addDays(day,1)?'明天':
  (date.slice(0,4)!==day.slice(0,4)?date.slice(0,4)+' 年 ':'')+dayText(date);
const time=({date,start,end},day)=>when(date,day)+' · '+dayName(date)+' '+start+'–'+end;
const small=(a,label,glyph,id)=>btn('qa-'+a,label,glyph,'link',id);
const schoolLink=c=>c.schoolId?small('school','查看院校','school',c.schoolId):'';
const stamp=(c,duration=c.duration)=>[origin[c.origin]||'本机建议',c.schoolId?'院校调研':c.tag||groups[c.kind]?.[0],duration+' 分钟'].filter(Boolean).join(' · ');
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const tagline=txt=>`<small class="qa-overline">${icon('spark',16)}${e(txt)}</small>`;
const action=(act,label,id,style='soft',glyph='',attrs='')=>btn('qa-'+act,label,glyph,style,id,attrs);

function question({card:c,day,slot,problem}) {
  const later=c.status==='later';
  const duration=slot?minutes(slot.end)-minutes(slot.start):c.duration;
  const different=slot&&c.date&&(c.date!==slot.date||c.start!==slot.start||c.end!==slot.end);
  const confirm=slot&&!problem? action('accept','确定排期',c.id,'primary','check','aria-label="确定，排进日历"'):
    action('time','选择时间',c.id,'primary','clock');
  const details=c.notes?`<details class="qa-notes"><summary>预览日历备注</summary><p>${e(c.notes)}</p></details>`:'';
  return `<article class="qa-proposal" data-question="${e(c.id)}">
    <div class="qa-subline qa-first">${tagline(stamp(c,duration))}${action('dismiss','略过',c.id,'quiet')}</div>
    <h3>${e(c.question)}</h3>
    ${c.reason?`<p>${e(c.reason)}</p>`:''}
    <div class="qa-task">
      <div class="qa-subline"><b>${icon(groups[c.kind][1],17)} ${e(c.title)}</b>${schoolLink(c)}</div>
      ${details}
      ${different?`<small class="qa-original">原建议：${e(time(c,day))}，以下方时间为准。</small>`:''}
      <div class="qa-subline qa-when"><span>${icon('calendar',16)} ${slot?e(time(slot,day)):'没有合适的空档'}</span>
       ${slot?small('time','改时间','edit',c.id):''}</div>
      ${problem?`<p class="qa-problem">${e(problem)}</p>`:''}
    </div>
    <div class="qa-answers">
      ${confirm}
      ${later?action('reopen','放回待决定',c.id):action('later','不确定',c.id,'soft','','title="先暂存，不排进日历"')}
    </div>
    <small>北京时间 · 确认后 Lynn 可见日程和备注</small>
  </article>`;
}
function receipt({answer,items,day}) {
  const {item:c}=answer,x=items.find(p=>p.id===c.planId);
  const title=c.status==='accepted'?x?'已排进日历':'已处理，当前日历未找到这项安排':
    c.status==='later'?'已暂存，日历不变':c.status==='dismissed'?'已略过，日历不变':'已放回待决定';
  return `<div class="qa-thanks" role="status">
    <span class="qa-received">${icon(x?'check':c.status==='later'?'clock':'layers',24)}</span>
    <h3>${title}</h3><p>${e(x?.title||c.title)}</p>
    ${x?.date?`<b>${e(x.start&&x.end?time(x,day):when(x.date,day))}</b>`:''}
    <div class="actions">
     ${x?.date?action('calendar','查看日历',x.id,'primary','calendar'):''}
     ${x?btn('item','编辑事项','edit','paper',x.id):''}
     ${c.status==='dismissed'||c.status==='later'?action('reopen','放回待决定',c.id,'soft','undo'):''}
     ${schoolLink(c)}
     ${c.status==='accepted'&&!x?action('refresh','核对日历','','paper','refresh'):''}
     ${action('next','继续看看','','quiet','arrow')}
    </div></div>`;
}
function line(c,mode,items) {
  const done=c.status==='accepted';
  const live=done?items.find(x=>x.id===c.planId):null;
  const status=mode==='history'?(done?(live?'已排进日历':'已移除'):'已略过')+' · ':'';
  const label=`<span><small>${e(status+stamp(c))}</small><strong>${e(live?.title||c.title)}</strong></span>`;
  if(mode==='history')return `<div class="qa-line">${label}<div class="qa-links">${schoolLink(c)}${!done?small('reopen','重新考虑','undo',c.id):
    live?btn('item','查看','next','link',live.id):btn('trash','回收站','trash','link')}</div></div>`;
  return `<button type="button" class="qa-line" data-act="qa-open" data-value="${e(c.id)}">${label}${icon('next',16)}</button>`;
}
function inboxPane(state) {
  const {list,mode,card,items,answer,loading,error,day,limit}=state;
  const pending=list.filter(c=>c.status==='pending'),later=list.filter(c=>c.status==='later');
  const rows=(mode==='pending'?pending:mode==='later'?later:list.filter(c=>['dismissed','accepted'].includes(c.status)))
    .filter(c=>answer||c.id!==card?.id);
  const menu=`<div class="qa-tabs" role="group" aria-label="建议状态">
    ${tab('qa-tab','pending','待决定'+(pending.length?' '+pending.length:''),mode)}
    ${tab('qa-tab','later','暂存'+(later.length?' '+later.length:''),mode)}
    ${tab('qa-tab','history','已处理',mode)}
    </div>`;
  let top='';
  if(state.moved){
    const other=state.moved,task=items.find(x=>x.id===other.planId);
    const subtitle=task?.date?task.title+' · '+(task.start&&task.end?time(task,day):when(task.date,day)):other.title;
    top=empty('这条建议的状态已更新',subtitle,
      (task?.date?action('calendar','核对日历',task.id,'soft','calendar'):'')+action('next','继续看看','','quiet','arrow'));
  }else if(answer)top=receipt({answer,items,day});
  else if(card)top=question(state);
  else if(loading&&!list.length)top='<div class="loading" role="status">正在核对建议…</div>';
  else if(!rows.length&&!error)top=mode==='later'?empty('想好了再决定','点「不确定」的建议会留在这里。'):
    mode==='history'?empty('还没有处理过的建议','已排期和略过的建议会在这里留档。'):
    empty('没有待决定的问题','看看下方的学校和行动建议，也可以请 AI 推荐。');
  const warn=error?`<div class="qa-fail" role="alert">${e(error)}${small('refresh','重新获取','refresh')}</div>`:'';
  return `<section class="qa-inbox">${menu}${warn}${top}
    ${rows.length?`<div class="qa-queue"><small>${mode==='history'?'近期记录':mode==='later'?'暂存的建议':'接着看'}</small>
      ${rows.slice(0,limit).map(c=>line(c,mode,items)).join('')}
      ${limit<rows.length?small('more','展开更多','next'):''}</div>`:''}
  </section>`;
}
function week(items,day) {
  const {weekDone,weekTotal,dueSoon,overdue,missingEvidence}=insights(items,day);
  const monday=addDays(day,-weekday(day)),short=d=>d.slice(5).replace('-','.');
  const dates=items.filter(x=>!['university','course'].includes(x.kind)&&x.date&&!finished(x)).sort((a,b)=>a.date.localeCompare(b.date));
  const soon=dates.filter(x=>x.date>=day&&x.date<addDays(day,7));
  const proof=items.filter(x=>['competition','project','enrichment'].includes(x.kind)&&finished(x)&&!x.result?.trim());
  const row=(n,title,x,iconName,a='item')=>n?`<button type="button" class="qa-proof" data-act="${a}" data-value="${e(x.id)}">
    ${icon(iconName,19)}<span><strong>${title} · ${n}</strong><small>${e(x.title)}</small></span>${icon('next',14)}</button>`:'';
  return `<section class="qa-week"><div class="qa-subline"><h3>这一周</h3><small>${short(monday)} – ${short(addDays(monday,6))}</small></div>
    <div class="qa-weekcount"><strong>${weekDone}</strong> / ${weekTotal} 项已完成</div>
    <div class="meter"><i style="width:${weekTotal?Math.round(100*weekDone/weekTotal):0}%"></i></div>
    <p class="tiny">按安排日期统计，不含课程和目标院校。</p>
    ${row(overdue,'已过期，重新安排',dates[0],'clock')}
    ${row(dueSoon,'未来七天',soon[0],'calendar')}
    ${row(missingEvidence,'补一条成果记录',proof[0],'edit','qa-proof')}
    ${!dueSoon&&!overdue&&!missingEvidence?'<p class="tiny">完成一项经历后，记下你做了什么、怎样验证、留下了什么。</p>':''}
    ${btn('page','打开成长记录','chart','link','track')}</section>`;
}

function workshop({suggestions,focus,items,card}) {
  const steps=suggestions.filter(c=>c.id!==card?.id).slice(0,3);
  return `<section class="qa-workshop"><div class="qa-subline">
    <div><h3>找一件小事做</h3>
    <p class="tiny">根据已有的规划，在本机拆成小步骤。</p></div>
    <div data-qa-form="workshop" class="qa-focus">${option('qa-focus','方向',{all:'全部',...Object.fromEntries(Object.entries(topics).filter(([v])=>v!=='university'))},focus)}
        ${small('ideas','换一组','refresh')}</div></div>
    <div class="qa-steps">${steps.map(c=>line(c,'guide',items)).join('')||'<p>这一组已看完，试试其他方向。</p>'}</div>
    </section>`;
}
function schools({matches,country,countries,catalogError,auto,loaded,field}){
  const description=auto?'本机已开启每日 AI 选校':'本机每日推荐 · 不会自动加入目标';
  const cards=matches.map(c=>{
    const s=c.school;
    return `<article class="qa-school">
      <small>${e([s.country,s.city].filter(Boolean).join(' · '))}</small>
      <h4>${e(s.zh||s.name)}</h4>${s.zh?`<small lang="en">${e(s.name)}</small>`:''}
      <p>${e(c.reason)}</p>
      <div class="qa-campus-actions">
        ${action('open','看看调研计划',c.id,'soft','calendar')}
        ${schoolLink(c)}
      </div>
    </article>`;
  }).join('');
  return `<section class="qa-schools">
    <div class="qa-subline"><h3>今天认识哪所学校？</h3>${small('schools','换一组','refresh')}</div>
    <p class="tiny">${description}。根据已有目标和兴趣探索，不预测录取结果。</p>
    <div data-qa-form="schools" class="qa-filters">
    ${option('qa-country','地区',{'':'全部地区',...Object.fromEntries(countries.map(x=>[x,x]))},country)}
    ${option('qa-field','兴趣方向',fields,field)}</div>
    ${catalogError?`<div class="qa-fail">${e(catalogError)}${small('directory','重新读取','refresh')}</div>`:
      !loaded?'<p role="status">正在打开院校目录…</p>':
      cards?`<div class="qa-campuses">${cards}</div>`:'<p>这个范围里没有新学校了，换个地区试试。</p>'}
    </section>`;
}
export function page(state){
  const {auto,working,notice,bad,items,day}=state;
  return `<div class="qa" aria-label="升学问答">
    <div class="qa-heading"><div><small class="kicker">DAVID’S ADVISOR</small><h2 tabindex="-1">升学问答</h2></div>
      <div>${action('coach',working?'正在准备':'请 AI 推荐','','soft','spark',working?'disabled':'')}</div></div>
    ${working||notice?`<div class="qa-notice ${bad?'qa-problem':''}" role="status">${working?'Claudy 正在准备建议，你可以继续看计划。':e(notice)}</div>`:''}
    <div class="qa-grid">
      ${inboxPane(state)}
      <aside>${week(items,day)}
        <div class="qa-side qa-daily">
          ${icon('school',24)}
          <div><strong>每日 AI 选校</strong><small>${auto?'已在这台设备开启':'每天打开规划，推荐一所学校'}</small></div>
          ${action('settings',auto?'管理':'设置','','link')}
        </div>
        <div class="qa-side">
          ${icon('monitor',24)}<div><strong>连接电脑 AI</strong><small>把问题发到这里，由你安排</small></div>
          ${btn('page','配对','','link','devices')}
        </div>
      </aside>
      ${workshop(state)}
      ${schools(state)}
    </div>
  </div>`;
}
export function timeSheet(c,slot,times,day) {
  return `<div class="stack" data-qa-form="time">
    <div><h3>${e(c.title)}</h3><p class="tiny">北京时间 · 避开已有课程和日程，日期待办不占整天。</p></div>
    <div class="qa-slots">${times.map((x,i)=>action('pick',time(x,day),i,'paper','clock')).join('')||'<p>没有自动找到合适的时间，可以自己选。</p>'}</div>
    <label>日期<input name="qa-date" type="date" value="${e(slot?.date||day)}" required min="${day}"></label>
    <div class="pair">
      <label>开始<input name="qa-start" type="time" value="${e(slot?.start)}" required></label>
      <label>结束<input name="qa-end" type="time" value="${e(slot?.end)}" required></label>
    </div>
    <div data-error role="alert"></div>
    <p class="tiny">时长 10 至 180 分钟。选好后回到问题，点「确定」才会排期。</p>
    <footer>${btn('dismiss','取消')}${action('slot','使用这个时间',c.id,'primary','check')}</footer>
  </div>`;
}
export function coachSheet(config,settings){
  const {auto,stage,focus,field,duration}=config;
  return `<div class="stack" data-qa-form="coach">
    ${settings?`<p>在这台设备开启后，北京时间每天首次打开升学规划时，Claudy 会从候选学校里选一所，问题会留在问答板里。不发站外消息，也不自动加目标。</p>
    <label class="qa-toggle"><input type="checkbox" name="qa-auto" ${auto?'checked':''}> 每日 AI 选校</label>`:
    `<p>David 的小助理 Claudy 会给你一个具体步骤，由你决定是否排期。</p>
    ${option('qa-topic','这次想推进什么？',topics,focus)}`}
    ${option('qa-cloud-field','兴趣方向',fields,field)}
    ${!settings?`<div class="pair">${option('qa-stage','当前阶段',stages,stage)}
    ${option('qa-duration','可用时间',{20:'20 分钟',30:'30 分钟',45:'45 分钟',60:'60 分钟'},duration)}</div>`:''}
    <div class="qa-privacy">${icon('lock',17)}<div>
      <b>只发送所选条件与候选校名</b>
      <p>不发送成绩、课表或私人笔记。云端生成会使用现有 AI 额度。${settings?'每天最多 1 条。失败后间隔 5 分钟可再试一次。':'每天最多主动生成 6 次。'}</p>
    </div></div><div role="alert" data-error></div>
    <footer>${btn('dismiss','取消')}${settings?action('save','保存设置','','primary','check'):
      action('generate','生成一条建议','','primary','spark')}</footer>
  </div>`;
}
