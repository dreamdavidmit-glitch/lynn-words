import {findSchools,onlineSchools,onlineSchoolProfile} from './schools.js?v=admit1';
import {esc,icon,link,btn,round,empty,title} from './ui.js?v=admit1';
import {input,area,formEnd} from './forms.js?v=admit1';

export const subjects={cs:'计算机科学',ai:'数据科学与人工智能',ee:'电子电气工程',chemical:'化学工程',civil:'土木工程',
  materials:'材料科学',mech:'机械工程',math:'数学',physics:'物理',biology:'生物',economics:'经济学',
  marketing:'市场营销','field-engineering':'工程与技术（大类）',architecture:'建筑学',environment:'环境科学',
  stats:'统计学',sports:'体育',psychology:'心理学',mining:'矿业工程',nursing:'护理学',education:'教育学',
  english:'英语语言文学',philosophy:'哲学',communication:'传媒',politics:'政治学',anatomy:'解剖与生理学',
  anthropology:'人类学',geography:'地理学','modern-languages':'现代语言','field-arts':'艺术与人文（大类）',
  art:'艺术与设计',finance:'会计与金融',sociology:'社会学',history:'历史学',dentistry:'牙医学',music:'音乐',
  chemistry:'化学',business:'商业与管理',law:'法学',medicine:'医学',pharmacy:'药学',vet:'兽医学',
  petroleum:'石油工程',geology:'地质学',geophysics:'地球物理',earth:'地球与海洋科学'};
// The official chart rolls forward each January. No identifiers or credentials in the URL.
export const researchURL='https://csrankings.org/#/index?all&world';
const credit='CSRankings — Emery Berger & contributors · DBLP';
const displayRank=rank=>String(rank).startsWith('=')?'并列 '+esc(String(rank).slice(1)):'#'+esc(rank);
const registry=id=>/^https:\/\/ror\.org\/(0[0-9a-z]{6}[0-9]{2})$/.exec(id)?.[1]||'';
async function within(ms,read) {
  const cancel=new AbortController();
  const timer=setTimeout(()=>cancel.abort(),ms);
  try{return await read(cancel.signal);}finally{clearTimeout(timer);}
}
const localJSON=name=>within(5500,async signal=>{
  const r=await fetch(new URL('./'+name+'.json',import.meta.url),{cache:'no-cache',credentials:'omit',signal});
  if (!r.ok) throw Error('院校资料暂时没有加载好。');
  return r.json();
});
const primary=x=>x.zh||x.name;
export function schoolFrom(item,row) {
  // ROR translations and identifiers supplement the saved details, never
  // replace the title/URL the owner explicitly saved last time.
  const same=row&&item.schoolId===row.id;
  const snapshot=same?row:{};
  const school={...snapshot,id:item.schoolId||'',name:item.title,country:item.country||snapshot.country,
    url:item.url||snapshot.url,city:item.location||snapshot.city,qsSlug:snapshot.qsSlug||'',csrName:item.csrName||snapshot.csrName||''};
  if(!same||['city','name','url','country'].some(k=>school[k]!==row[k]))school.source={saved:true};
  return school;
}
const day=stamp=>new Date(stamp).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'});
const place=x=>[x.country,x.city].filter(Boolean).join(' · ');
const key=x=>x.id||'title:'+x.name;
export function combineFacts({school,open}={},record,stamp,prior={}) {
  const known=record?{year:String(record[1]),rank:String(record[2]),url:'https://www.wikidata.org/wiki/'+record[0]+'#P1352',source:'开放记录',date:stamp}:null;
  const refs=[
    school?.world&&{...school.world,source:'校方公布'},
    open?.world&&{...open.world,source:'开放记录',date:day(open.checkedAt)},
    known,prior.world
  ].filter(Boolean).sort((a,b)=>Number(b.year)-Number(a.year));
  const world=refs[0];
  return {world,subjects:school?.subjects||prior.subjects||[],
    checked:open?.checkedAt||prior.checked,stale:!!open?.unavailable||!school};
}

export function makeUniversities(api,alive,updated) {
  let index,csr,claims,local=[],started=false,active=0,bySchool,discovering;
  const facts=new Map(),directory=new Map(),queue=[],requests=new Map();
  const pending=new Set();
  const refresh=x=>alive() && updated(x);
  async function init() {
    if(started)return;
    started=true;
    // Optional sources should not keep a student waiting to open the directory.
    for(const [file,assign] of [['world',v=>index=v],['csrankings',v=>csr=v],['research-notes',v=>claims=v]]){
      localJSON(file).then(v=>{assign(v);refresh();}).catch(()=>{});
    }
    local=await within(5200,signal=>findSchools('',{limit:10000,signal})).catch(()=>[]);
    for(const x of local)directory.set(x.id,x);
  }
  const lookup=x=>schoolFrom(x,directory.get(x.schoolId));
  function cached(x){
    const id=key(x), row=facts.get(id);
    const record=index?.rows?.[registry(x.id)];
    if(!row)return combineFacts({},record,index?.asOf);
    // The public snapshot may arrive after the live request has already failed.
    // Keep the live status/subjects, but do not bury newer local evidence.
    if(!record||Number(row.world?.year||0)>=Number(record[1]))return row;
    return {...row,world:combineFacts({},record,index.asOf).world};
  }
  async function discover(){
    if(bySchool)return true;
    if(!discovering){
      discovering=api('/rank?scope=subjects').then(value=>{
        const items=value?.bySchool;
        if(!items||typeof items!=='object'||Array.isArray(items))return false;
        bySchool=new Map(Object.entries(items).filter(([k,rows])=>Array.isArray(rows)&&rows.length));
        return bySchool.size>0;
      }).catch(()=>false).finally(()=>{discovering=null;});
    }
    return discovering;
  }
  const programs=x=>bySchool?.get(x.qsSlug)||[];
  function choices() {
    const counts=new Map();
    let covered=0;
    for(const x of local) {
      const rows=programs(x);
      if(rows.length)covered++;
      for(const r of rows)counts.set(r.id,(counts.get(r.id)||0)+1);
    }
    return `<option value="">全部院校</option>`+(covered?
      `<option value="any">有 QS 学科资料 · ${covered} 所</option>`+Object.keys(subjects).filter(k=>counts.has(k))
        .map(k=>`<option value="${esc(k)}">${esc(subjects[k])} · ${counts.get(k)} 所</option>`).join(''):'');
  }
  async function pump(){
    while (active<2 && queue.length && alive()) {
      const {x,resolve}=queue.shift(), id=key(x);
      active++;
      const params=new URLSearchParams();
      const r=registry(x.id);
      if (r) params.set('ror',r);
      if (x.qsSlug) params.set('slug',x.qsSlug);
      const packet=params.size ? api('/rank?'+params).catch(()=>null):Promise.resolve(null);
      packet.then(v=>{
        const row=combineFacts(v||{},index?.rows?.[r],index?.asOf,cached(x));
        facts.set(id,row);resolve(row);
      }).finally(()=>{active--;pending.delete(id);requests.delete(id);refresh(x);pump();});
    }
  }
  function load(x,force=false,priority=false) {
    const id=key(x);
    if (requests.has(id)) return requests.get(id);
    if (!force && facts.has(id)) return Promise.resolve(cached(x));
    if (!registry(x.id) && !x.qsSlug) return Promise.resolve(cached(x));
    const result=new Promise(resolve=>queue[priority?'unshift':'push']({x,resolve}));
    requests.set(id,result);pending.add(id);pump();
    return result;
  }
  async function search(q,online=false,signal,subject='') {
    if(online) {
      const names=await onlineSchools(q,{signal,limit:18});
      for(const x of names)directory.set(x.id,x);
      return names;
    }
    // Register both local and remote results (including after a failed first load).
    if(!local.length){
      local=await findSchools('',{limit:10000,signal});
      for(const x of local)directory.set(x.id,x);
    }
    const names=q.trim()?await findSchools(q,{limit:10000,signal}):local;
    return subject?names.filter(x=>programs(x).some(v=>subject==='any'||v.id===subject)):names;
  }
  async function renew(x,signal) {
    const p=await onlineSchoolProfile(x.id,{signal});
    if (!p) throw Error('未找到这条 ROR 记录，原资料仍然保留。');
    // Only the draft sees changed details until the owner confirms.
    load(p,true,true);
    return p;
  }
  const selected=goals=>[...new Map(goals.map(lookup).filter(x=>registry(x.id)||x.qsSlug).map(x=>[key(x),x])).values()];
  const warm=(goals,force=false)=>Promise.all(selected(goals).map(x=>load(x,force)));
  const tag=value=>`<span class="tag">${esc(value)}</span>`;
  function sheet(x,item,canEdit) {
    const info=cached(x), waiting=pending.has(key(x)), manual=!!item?.majorRank;
    const subrows=info.subjects;
    const match=subrows.find(v=>v.name===item?.major);
    const source=x.source?.saved?'已保存的院校资料':x.source?.fetchedAt?'ROR 联网 · '+day(x.source.fetchedAt):x.source?.updatedAt?'ROR 记录 · '+x.source.updatedAt:'';
    const csnote=claims?.find(v=>v.ror===x.id);
    return `<div class="university">
      <div class="institute"><span class="seal">${icon('school',26)}</span><div>
       <h2>${esc(primary(x))}</h2>${x.zh?`<p lang="en">${esc(x.name)}</p>`:''}
       <p>${esc(place(x))}</p></div></div>
      <div class="actions">${link(x.url,'学校官网')}${registry(x.id)?link(x.id,'ROR 档案'):''}
        ${registry(x.id)?btn('refresh-school','更新资料','refresh','link'):''}</div>
      <p class="tiny" data-profile-status>${esc(source)}</p>
      <div data-rank-zone><div class="facts">
       <div><small>QS 世界大学排名</small>${rankText(info.world,waiting)}
        ${info.world?link(info.world.url,info.world.source):link('https://www.topuniversities.com/','去 QS 官网')}</div>
       <div><small>CSRankings · 科研</small>
        ${item?.csRank?`<strong>#${esc(item.csRank)}</strong><small>${esc(item.csPeriod)} · David 核对</small>`:
          csnote?`<strong>#${esc(csnote.rank)}</strong><small>${csnote.from}–${csnote.to} · ${link(csnote.url,'校方历史自述')}</small>`:
          '<strong class="unranked">待核对</strong>'}
        ${btn('cs','查看官方榜','out','link')}
       </div>
      </div>
      ${waiting?'<p class="tiny" role="status">正在核对新版次…</p>':info.stale&&registry(x.id)?'<p class="tiny">在线核对暂未完成，保留已知资料。</p>':''}
      <h3>QS 学科排名</h3>
      ${subrows.length?`<label>选择专业或学科大类<select data-subject><option value="">查看已核实的 ${subrows.length} 个方向</option>
        ${subrows.map(v=>`<option value="${esc(v.id)}" ${match?.id===v.id?'selected':''}>${esc(subjects[v.id]||v.name)} · ${displayRank(v.rank)}</option>`).join('')}</select></label>`:
        `<p class="tiny">${waiting?'正在读取各专业的来源…':'暂无已核实的学科数据，不代表该校未上榜。'}</p>`}
      <div data-subject-rank>${subjectResult(match)}</div>
      ${manual?`<p class="tiny" data-manual-info>David 核对：${esc(item.major)} · ${esc(item.majorYear)} 版 ${displayRank(item.majorRank)}</p>`:''}
      <p class="tiny">只列有明确出处的学科，名次可能并列或为区间。其他方向可自行记录。${link('https://www.topuniversities.com/','QS 官网')}</p>
      </div>
      ${item?.notes&&!canEdit?`<h4>选校笔记</h4><p class="memo">${esc(item.notes)}</p>`:''}
    </div>`;
  }
  function form(x,item,owner,initial='',count=0) {
    const existing=!!item, editing=owner;
    const free=!x.id;
    const major=item?.major||initial;
    return `<form data-form="school">
      <div data-sheet>${free?'':sheet(x,item||{major},owner)}</div>
      ${count&&owner?`<p class="tiny">你已保存这所大学的 ${count} 个方向。${btn('another','另加一个专业','add','link')}</p>`:''}
      ${free&&editing?input('title','院校名称 *',x.name,'maxlength="160" required autofocus')+
        input('country','国家或地区',x.country,'maxlength="100"')+input('url','学校官网',x.url,'type="url" maxlength="600" placeholder="https://"'):''}
      ${free&&!editing?`<h2>${esc(x.name)}</h2><p>${esc(place(x))} ${link(x.url,'官网')}</p><p class="memo">${esc(item?.notes)}</p>`:''}
      ${editing?`${input('major','意向专业',major,'maxlength="160" placeholder="从上方选择，也可自行填写"')}
      <details class="manual" ${item?.majorRank||item?.csRank?'open':''}><summary>记录自己核对的排名</summary>
        <p class="tiny">只记这个专业的 QS 名次。更换专业时会清空这两格，校方来源不受影响。</p>
        <div class="pair">${input('majorRank','QS 专业名次',item?.majorRank,'maxlength="11" placeholder="如 51-100"')}${input('majorYear','学科版次',item?.majorYear,'inputmode="numeric" maxlength="4" placeholder="年份"')}</div>
        <p class="tiny">CSRankings 按全球、全部领域填写。${link(researchURL,'打开原榜')}</p>
        <div class="pair">${input('csRank','科研名次',item?.csRank,'inputmode="numeric" maxlength="5"')}${input('csPeriod','统计区间',item?.csPeriod,`maxlength="9" placeholder="起年-止年"`)}</div></details>
      ${area('notes','选校笔记',item?.notes,4000,'想读这个专业的原因，或需要准备的材料…')}
      ${formEnd(item?.id,existing?'保存目标':'加入目标')}`:
      `${major?`<p>意向专业 · ${esc(major)}</p>`:''}<div data-error role="alert"></div><footer>${btn('dismiss','返回','','paper')}</footer>`}
    </form>`;
  }
  function card(x) {
    const e=lookup(x), r=cached(e), subject=r.subjects.find(t=>t.name===x.major),csnote=claims?.find(v=>v.ror===e.id);
    return `<button type="button" class="college" data-act="item" data-value="${esc(x.id)}"><span class="sectionbar">
      <span class="seal">${icon('school',21)}</span><span class="row-text"><strong>${esc(primary(e))}</strong>
        <small>${esc(x.major||place(e)||'方向待定')}</small></span>${icon('next',17)}</span>
      <span class="miniranks"><span><small>QS 综合</small>${rankText(r.world,pending.has(key(e)))}</span>
      <span><small>QS 学科</small>${rankText(subject|| (x.majorRank?{rank:x.majorRank,year:x.majorYear,manual:true}:null),!!x.major&&pending.has(key(e)))}</span>
      <span><small>CSRankings</small><b>${x.csRank?'#'+esc(x.csRank):csnote?'#'+csnote.rank:'查原榜'}</b>
        <small>${x.csRank?esc(x.csPeriod)+' · 手记':csnote?csnote.from+'–'+csnote.to+' · 历史':'全球科研'}</small></span>
      </span></button>`;
  }
  function explore(list,goals,online=false,limit=18,filter=''){
    if(!list.length)return empty('没有匹配的学校',online?'换个英文校名再查，或自己填写。':
      filter?'试试其他名称或切回全部院校。筛选只涵盖已有出处的学科。':'试试英文名、所在城市，或主动联网查询。');
    const entries=list.slice(0,limit).map(x=>{
      const n=programs(x).length, picked=goals.some(g=>g.schoolId===x.id);
      return `<button class="schoolrow" type="button" data-act="pick" data-value="${esc(x.id)}">
       <span class="row-text"><b>${esc(primary(x))}</b>${x.zh?`<small lang="en">${esc(x.name)}</small>`:''}
       <small>${esc(place(x))}${n?' · '+n+' 个学科有资料':''}</small></span>${picked?tag('已选'):''}${icon('next',16)}</button>`;
    }).join('');
    return entries+(list.length>limit?btn('more-schools','再看 '+Math.min(list.length-limit,24)+' 所','add','soft'):'');
  }
  const cards=goals=>goals.map(card).join('')||empty('还没有目标院校','从院校目录中选一所，看看综合和专业排名。');
  function page(goals,owner) {
    return `${title('DREAM UNIVERSITIES', '目标院校',(goals.length?btn('jump-schools','找大学','search','soft'):'')+(owner?btn('manual','手动添加','add','paper'):''))}
    <div class="columns searchcols${goals.length?' has-goals':''}">
    <div><section class="picker">
      <div class="sectionbar"><h3>院校目录</h3><span class="caption" data-index-count>${local.length?'本地 '+local.length+' 所':'可联网搜索'}</span></div>
      <form data-form="search" role="search"><label class="search">${icon('search')}<input type="search" name="query" aria-label="搜索院校" placeholder="中文、英文名或缩写" maxlength="120"></label></form>
      <label class="subject-filter" hidden>按 QS 学科找学校<select name="direction">${choices()}</select></label>
      <div class="actions">${btn('online','在 ROR 联网查找','out','link')}<span class="tiny" data-search-status role="status"></span></div>
      <p class="tiny">仅点击联网时提交搜索框全文，请只填校名。专业筛选只看有来源的学科。</p>
      <p class="tiny" data-search-note role="status"></p>
      <div data-results class="results" aria-label="院校列表">${local.length?explore(local,goals):btn('retry-list','重新加载目录','refresh','soft')}</div>
      </section></div>
    <div class="goals"><div class="sectionbar"><h3>David 的选校单 <small>${goals.length}</small></h3>${selected(goals).length?btn('rank-refresh','核对排名','refresh','link'):''}</div>
      <p class="tiny" data-rank-status role="status"></p>
      <div data-targets>${cards(goals)}</div>
      <p class="tiny">打开规划板时按院校核对开放记录。QS 学科为校方公布的部分方向，具体版次见详情。CSRankings 独立按年份与领域统计。</p>
      <details><summary>资料来源与更新</summary><p class="tiny">院校资料来自 ${link('https://ror.org/','ROR')}，可在详情里更新。登录后打开规划时仅用院校公开标识查询排名，不发送成绩或笔记。校方公布的名次为已核实快照，亦参考 ${link('https://www.wikidata.org/wiki/Q1790510','Wikidata · CC0')}${index?'（底本 '+esc(index.asOf)+'）':''}。无记录不等于未上榜，旧版不等于最新。</p>
      <p class="tiny">${esc(csr?.attribution||credit)}。${link(csr?.licenseUrl||'https://creativecommons.org/licenses/by-nc-nd/4.0/',csr?.license||'CC BY-NC-ND 4.0')}　${link(csr?.methodology||'https://csrankings.org/faq.html','统计方法')}　${link(researchURL,'官方榜单')}</p></details>
    </div></div>`;
  }
  function compare(x,previous='') {
    return `<div class="stack"><h3>${esc(x.csrName||x.name)}</h3>
     <p>复制英文校名，在原站用「在页面中查找」定位学校。请确认地区为全球（the world）、领域为全部（All Areas），按实际起止年份记录。</p>
     ${previous?`<small>上次记录：${esc(previous)}。原站默认年份可能已变动。</small>`:''}
     <div class="actions">${link(researchURL,'新窗口打开','primary')}${btn('copy-name','复制校名','copy','paper')}</div>
     <small>手机建议用新窗口。若榜单空白、年份不全或地区变化，请在原站重新选择。${esc(csr?.attribution||credit)}。</small>
     <details><summary>复制原站网址</summary><code>${esc(researchURL)}</code>${btn('copy-research','复制网址','copy','link')}</details>
     <div data-live-site>${btn('load-cs','在这里载入官方榜单','out','primary')}</div>
     <div data-error role="alert"></div><footer>${btn('back-school','返回院校','prev','soft')}</footer></div>`;
  }
  return {init,lookup,load,warm,search,renew,page,cards,card,explore,compare,sheet,form,cached,discover,choices,programs,
    count:()=>local.length,
    // Share the existing public directory and optional snapshots with Q&A.
    catalog:()=>({schools:local,world:index,cs:csr}),
    get:id=>directory.get(id),csURL:researchURL};
}
function rankText(r,waiting) {
  if (!r) return `<b class="unranked">${waiting?'核对中':'暂无资料'}</b>`;
  return `<b${String(r.rank).length>6||String(r.rank).startsWith('=')?' class="rank-range"':''}>${displayRank(r.rank)}</b><small>${esc(r.year)} 版${r.manual?' · 手记':''}</small>`;
}
export function subjectResult(subject) {
  return subject?`<div class="subject"><strong>${displayRank(subject.rank)}</strong><div><b>${esc(subject.name)}</b><small>QS ${esc(subject.year)} 版 · ${link(subject.url,'校方出处')}</small></div></div>`:'';
}
