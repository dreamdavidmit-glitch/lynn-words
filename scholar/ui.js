import {groups, dayText, dayName, percent, finished, stats, tracks, schedule, monthCells, clashes, chronological} from './plan.js?v=admit1';

const paths = {
  orbit:'M3 19 13 4l2 13 6-6M5 18a10 4 150 1 0 13-12M9 15l7 3',
  star:'m12 2 2.7 6.3 6.8.7-5.1 4.6 1.4 6.9-5.8-3.6-5.8 3.6 1.4-6.9L2.5 9l6.8-.7z',
  spark:'M10 4q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8zM19 2v6m-3-3h6',
  add:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6', next:'m9 5 7 7-7 7',
  prev:'m15 5-7 7 7 7', arrow:'M3 12h17m-7-7 7 7-7 7',
  refresh:'M20 9A8.5 8.5 0 0 0 4 10m16-7v6h-6M4 15a8.5 8.5 0 0 0 16-1M4 21v-6h6',
  home:'m3 10 9-7 9 7v10H3zM10 20v-7h4v7',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  calendar:'M4 5h16v16H4zM8 3v5m8-5v5M4 10h16M8 14h2m4 0h2m-8 3h2',
  school:'M2 9 12 3l10 6-10 6zM6 12v5q6 6 12 0v-5m3-2v7',
  book:'M3 4q5-1 9 3 4-4 9-3v15q-5-1-9 2-4-3-9-2zM12 7v14',
  cup:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-4 0h8',
  check:'m5 12 4.4 4.5L20 6', layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  chart:'M4 20h16M5 16v-4m7 4V8m7 8V4',
  edit:'m5 15-1 5 5-1L21 7l-4-4zM14 6l4 4', undo:'M8 4 3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3',
  trash:'M3 6h18M6 6l1 15h10l1-15m-8 4v7m4-7v7M9 6V3h6v3',
  monitor:'M3 4h18v13H3zM12 17v4m-4 0h8', download:'M12 3v12m-6-6 6 6 6-6M4 16v5h16v-5',
  upload:'M12 15V3m-6 6 6-6 6 6M4 16v5h16v-5',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6', out:'M6 18 18 6M7 6h11v11',
  lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4m-4 4v3',
  copy:'M8 8h12v13H8zM4 16V3h12',
  eye:'M2 12q10-15 20 0-10 15-20 0zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
};
export const icon=(name,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.star}"/></svg>`;
export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export function link(url,label,className='link') {
  try {
    const target=new URL(url);
    if (target.protocol==='https:' && !target.username && !target.password)
      return `<a class="${className}" href="${esc(target.href)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)} ${icon('out',15)}</a>`;
  } catch { /* ignore invalid URLs */ }
  return '';
}
export const btn=(action,name,glyph,style='quiet',value='',attrs='')=>`<button type="button" class="${style}" data-act="${action}" data-value="${esc(value)}" ${attrs}>${glyph?icon(glyph):''}${esc(name)}</button>`;
export const round=(a,n,g,v='')=>btn(a,'',g,'circle',v,`title="${esc(n)}" aria-label="${esc(n)}"`);
export const add=(name,k='task')=>btn('add',name,'add','primary',k);
export const eyebrow=txt=>`<small class="kicker">${esc(txt)}</small>`;
export const title=(sub,name,extra='')=>`<div class="blockhead"><div>${eyebrow(sub)}<h2>${esc(name)}</h2></div><div class="actions">${extra}</div></div>`;
export const empty=(head,sub,action='')=>`<div class="empty">${icon('spark',24)}<b>${esc(head)}</b>${sub?`<p>${esc(sub)}</p>`:''}${action}</div>`;
export const tab=(action,value,name,selected,glyph)=>btn(action,name,glyph,'segment',value,`aria-pressed="${value===selected}"`);
export const timeOf=x=>x.start?x.start+(x.end?'–'+x.end:''):'';
const when=(x,day)=>x.date===day?'今天':x.date?x.date.replaceAll('-','.'):'待定';
export function scoreLine(x){
  return `<span class="score"><b>${esc(x.score||'未出分')}</b>${x.target?' / 目标 '+esc(x.target):''}</span>`;
}
export function itemRow(x,day,{mode='',conflict=false,owner=false}={}) {
  const [label,glyph]=groups[x.kind];
  const done=finished(x);
  const todo=owner && x.kind==='task';
  const info=[mode==='agenda'?'':when(x,day),timeOf(x),x.location].filter(Boolean).join(' · ');
  const bar=mode==='track' && x.kind!=='exam';
  return `<div class="item ${x.kind}">
    ${todo?btn('toggle','',done?'check':'','tick',x.id,`aria-label="${esc((done?'改为未完成：':'标记完成：')+x.title)}" aria-pressed="${done}"`):''}
    <button type="button" class="row" data-act="item" data-value="${esc(x.id)}">
     ${todo?'':`<span class="seal">${icon(glyph,18)}</span>`}
     <span class="row-text"><span class="caption">${label}${info?' · '+esc(info):''}</span>
       <strong class="${x.kind==='task'&&done?'strike':''}">${esc(x.title)}</strong>
       ${x.kind==='exam'?scoreLine(x):''}
       ${bar?`<span class="meter"><i style="width:${percent(x)}%"></i></span>`:''}
       ${x.result?`<span class="caption result">成果 · ${esc(x.result)}</span>`:''}
       ${conflict?'<span class="flag">时间重叠</span>':''}
     </span>
     ${done?'<span class="fine">完成</span>':bar?`<span class="number">${percent(x)}%</span>`:x.date && x.date<day && !['course','exam'].includes(x.kind)?'<span class="flag">已到期</span>':''}
     ${icon('next',15)}
    </button></div>`;
}

export function dashboard(s) {
  const {board:{items},day,owner}=s;
  const plans=items.filter(x=>x.kind!=='university');
  const now=plans.filter(x=>x.date===day).sort(chronological);
  const conflicts=clashes(now);
  const next=plans.filter(x=>x.date>day && !finished(x)).sort(chronological)[0];
  const goals=items.filter(x=>x.kind==='university');
  const overdue=plans.filter(x=>x.date && x.date<day && !finished(x) && !['course','exam'].includes(x.kind)).length;
  const exams=plans.filter(x=>x.kind==='exam').sort(chronological);
  const actions=owner?add('添加计划')+btn('import','导入课表','upload','paper'):btn('page','查看日历','calendar','primary','calendar');
  const count=now.filter(x=>!finished(x)).length;
  return `<div class="cover">
    <div class="covercopy">
      <div class="overline">${icon('spark',16)} ${esc(day)}　${dayName(day)}</div>
      <h1>${!items.length?'从第一步开始':count?(count<now.length?'今天还剩 ':'今天有 ')+count+' 项安排':now.length?'今天的安排已完成':'今天，留一点空白'}</h1>
      <p>${next?`下次安排 · ${dayText(next.date)}　${esc(next.title)}`:!items.length?(owner?'记下想去的大学，再排好这一周。':'等 David 记下他的第一份计划。'):goals.length?`已选 ${goals.length} 个院校方向，按自己的节奏来。`:'把想做的事，一件件变成经历。'}</p>
      <div class="actions">${actions}</div>
    </div></div>
    <div class="columns">
      <div><section>${title('AGENDA','今日安排',btn('page','全部日程','calendar','link','calendar'))}
        ${overdue?btn('overdue',overdue+' 项计划已到期，去整理','clock','warn'):''}
        ${now.length?now.slice(0,5).map(x=>itemRow(x,day,{owner,mode:'agenda',conflict:conflicts.has(x)})).join('')+(now.length>5?btn('today','另有 '+(now.length-5)+' 项','arrow','link'):''):empty('还没有安排',owner?'导入一周的课表，看看剩下的时间。':'有新安排时，这里会一起更新。',owner?btn('add','记一件事','add','link','task'):'')}</section>
        <section>${title('DREAM UNIVERSITIES','目标院校',btn('page',goals.length?'查看全部':'选校','school','link','schools'))}
        ${goals.length?goals.slice(0,3).map(x=>itemRow(x,day)).join(''):empty('想去哪所大学？','按学校搜索，分开看综合与学科排名。',btn('page','浏览院校','search','soft','schools'))}</section>
      </div>
      <div><section>${title('PROGRESS','成长进度',btn('page','全部','arrow','link','track'))}
        <div class="measures">${tracks.slice(0,3).map(k=>{
         const st=stats(items,k);
         return `<button class="measure ${k}" data-act="category" data-value="${k}"><span class="seal">${icon(groups[k][1])}</span>
           <span class="measure-main"><strong>${groups[k][0]}</strong><small>完成 ${st.done} / ${st.total} · ${st.results} 项成果</small>
           <span class="meter"><i style="width:${st.mean}%"></i></span></span>
           <b class="number">${st.total?st.mean+'%':'—'}</b>${icon('next',15)}</button>`;
        }).join('')}</div>
        <p class="tiny">进度为该类计划的平均完成度，按有成果的记录计数。</p></section>
        <section>${title('TEST SCORES','标化成绩',btn('category','查看','chart','link','exam'))}
        ${exams.length?exams.slice(-3).map(x=>itemRow(x,day)).join(''):empty('还没记录成绩',owner?'当前分数和目标分数可以分开填。':'出分后就能看到。',owner?btn('add','添加考试','add','link','exam'):'')}</section>
      </div></div>`;
}

export function calendar(s) {
  const {board:{items},date,day,owner}=s, days=schedule(items), entries=days.get(date)||[], collisions=clashes(items);
  const weekdays=Array.from('一二三四五六日',x=>`<span>${x}</span>`).join('');
  return `${title('CALENDAR','日程日历',owner?btn('import','导入课表','upload','paper')+add('排计划'):'')}
   <div class="columns calcols"><section class="month">
    <div class="sectionbar"><h3>${date.slice(0,4)} 年 ${Number(date.slice(5,7))} 月</h3><div class="actions">
    ${round('month','上个月','prev',-1)}${btn('today','今天','','soft')}${round('month','下个月','next',1)}</div></div>
    <div class="week">${weekdays}</div><div class="grid" aria-label="月历，方向键切换日期">
      ${monthCells(date).map(d=>{
       const list=days.get(d)||[], marks=[...new Set(list.map(x=>x.kind))];
       return `<button type="button" data-act="date" data-value="${d}" tabindex="${d===date?0:-1}" aria-pressed="${d===date}" aria-label="${d} ${dayName(d)}，${list.length} 项" ${d===day?'aria-current="date"':''} class="cell ${d.slice(0,7)!==date.slice(0,7)?'muted':''}">
        <b>${Number(d.slice(-2))}</b><span class="dots">${marks.slice(0,3).map(k=>`<i class="${k}"></i>`).join('')}</span>
        ${list.length?`<small>${list.length} 项</small>`:''}
       </button>`;
      }).join('')}
    </div><div class="legend">${['course','task',...tracks].map(k=>`<span><i class="${k}"></i>${groups[k][0]}</span>`).join('')}</div></section>
    <section class="agenda"><div class="sectionbar"><h3>${dayText(date)}<small>${dayName(date)}</small></h3>${owner?round('add','添加当天安排','add','task'):''}</div>
    ${entries.length?entries.map(x=>itemRow(x,day,{owner,mode:'agenda',conflict:collisions.has(x)})).join(''):empty('这一天还空着',owner?'可以加一节课，或安排一项任务。':'',owner?btn('add','添加课程','add','soft','course'):'')}
    </section></div><p class="tiny">所有时间均按北京时间显示。相邻时段不算冲突。</p>`;
}
export function tracking(s) {
  const {board:{items},filter,day,owner}=s;
  const visible=items.filter(x=>!['course','university'].includes(x.kind) &&
    (filter==='all' || filter===x.kind || (filter==='late' && x.date && x.date<day && !finished(x) && x.kind!=='exam')));
  visible.sort((a,b)=>Number(finished(a))-Number(finished(b))||chronological(a,b));
  const kind=groups[filter]?filter:'project', st=stats(items,kind);
  const filterBar=`<div class="chips">${['all',...tracks,'task','late'].map(k=>tab('category',k,k==='all'?'全部':k==='late'?'已到期':groups[k][0],filter)).join('')}</div>`;
  return `${title('MILESTONES','成长记录',owner?add('添加'+groups[kind][0],kind):'')}${filterBar}
    ${groups[filter] && st.total?`<div class="note ${kind}">累计 ${st.total} 项 · 完成 ${st.done} 项 · 已记录 ${st.results} 项成果${kind!=='exam'?' · 平均进度 '+st.mean+'%':''}</div>`:''}
    <section>${visible.map(x=>itemRow(x,day,{owner,mode:'track'})).join('')||empty('这里还没有记录',owner?'记录下一步要做什么，也别忘了记下完成后的成果。':'')}</section>`;
}
