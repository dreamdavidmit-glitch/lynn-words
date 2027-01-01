import {groups,today,addDays,atMonth,percent,stateOf,envelope,sameChange,clashes} from './plan.js?v=admit1';
import {esc,icon,btn,round,title,tab,empty,dashboard,calendar,tracking} from './ui.js?v=admit1';
import {itemEditor,showItem,formValues,validate,importForm,previewLessons,pairView,pairing,devicesView,pairedList} from './forms.js?v=admit2';

const endpoint='https://lynn-words-sync.lynn-words-work.workers.dev/scholar';
const getToken=()=>sessionStorage.getItem('lynn:careAdminToken');
const put=item=>({action:'put',item}), remove=id=>({action:'delete',id});
const dates=['date','start','end'];
const typeError='暂时连不上规划服务，请检查网络后重试。';
const explain=e=>e?.name==='TimeoutError'?'连接超时，请重试。':e?.name==='TypeError'?typeError:e?.message||typeError;
const initial=()=>({day:today(),date:today(),page:'home',filter:'all'});
const choices={home:['总览','home'],ask:['问答','spark'],calendar:['日历','calendar'],track:['成长','chart'],schools:['选校','school'],devices:['电脑','monitor']};
const makeID=()=>crypto.randomUUID();
const views={home:dashboard,calendar,track:tracking};
const staleError='记录已在另一端更新，原内容没有被覆盖。';
function newDialog(title,kind) {
  const box=document.createElement('dialog');
  box.className=kind;
  box.setAttribute('aria-label',title);
  return box;
}
export async function start({owner,active,done}) {
  const host=document.createElement('div');
  host.setAttribute('data-scholar-host','');
  const root=host.attachShadow({mode:'open'});
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('./board.css?v=admit2',import.meta.url).href;
  const ready=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('请重新加载规划样式。')),11000);
    css.onload=()=>{clearTimeout(timer);resolve();};
    css.onerror=()=>{clearTimeout(timer);reject(Error('请重新加载规划样式。'));};
  });
  root.append(css);
  document.body.append(host);
  try {await ready;} catch(e){host.remove();throw e;}
  if(!active()){host.remove();return null;}

  const s={...initial(),owner,board:null}, abort=new AbortController(), signal=abort.signal;
  const alive=()=>!signal.aborted&&active();
  const select=q=>root.querySelector(q);
  const board=newDialog('David 的升学规划','board');
  const sheet=newDialog('计划详情','sheet');
  const overlay=newDialog('核对操作','overlay');
  root.append(board,sheet,overlay);
  const buttons=Object.keys(choices).filter(id=>owner||(id!=='devices'&&id!=='ask'));
  board.innerHTML=`<header class="mast"><div class="brand"><span>${icon('orbit',22)}</span><div>升学规划<small>DAVID'S JOURNAL</small></div></div>
    <nav aria-label="规划页面" style="--navs:${buttons.length}">${buttons.map(k=>tab('page',k,choices[k][0],s.page,choices[k][1])).join('')}</nav>
    <div class="actions">${owner?round('trash','回收站','trash'):'<span class="readonly">'+icon('eye',15)+'只读</span>'}
      ${round('reload','刷新规划','refresh')}${round('close','退出升学规划','close')}</div></header>
    <main tabindex="-1"><div class="message" role="status" hidden></div>
      <div class="view"><div class="loading">正在打开升学规划…</div></div>
      <div class="footnote"><span data-visibility>${icon('lock',14)}${owner?'仅你能修改 · Lynn 登录后可看':'登录后可看 · 仅 David 可修改'}</span><span data-updated></span></div>
    </main>`;
  const main=select('main'), view=select('.view'), message=select('.message');
  const keepOverflow=document.documentElement.style.overflow;
  document.documentElement.style.overflow='hidden';
  board.showModal();
  let turn=0,reading=0,seq=0,life=0,dirty=false,busy=false,readingFile=false;
  let editor=null,operation=null,preview=null,rollback=null,selectedSchool=null,uni=null,subjectResult;
  let searchReq,universityLoad,pendingAlert,formEpoch=0,profileRequest;
  let listings=[],limit=18,remote=false;
  const find=id=>s.board.items.find(x=>x.id===id);
  const goals=()=>s.board.items.filter(x=>x.kind==='university');

  const dispose=()=>{
    if(signal.aborted)return;
    abort.abort();searchReq?.abort();profileRequest?.abort();clearInterval(life);
    for(const d of [overlay,sheet,board]) if(d.open)d.close();
    host.remove();
    document.documentElement.style.overflow=keepOverflow;
    s.board=null;operation=null;preview=null;rollback=null;editor=null;
    done();
  };
  const report=(text,bad=false,action='')=>{
    message.hidden=!text;
    message.className='message'+(bad?' bad':'');
    message.innerHTML=`<span>${esc(text)}</span>${action}${btn('clear-message','', 'close','circle','','aria-label="收起提示"')}`;
    if(text)main.scrollTop=0;
  };
  const inline=(text,success=false,where=overlay.open?overlay:sheet)=>{
    const line=where.open&&where.querySelector('[data-error]');
    if(!line){report(text,!success);return;}
    line.setAttribute('role',success?'status':'alert');
    line.classList.toggle('ok',success);
    line.textContent=text;
    if(text)line.scrollIntoView({block:'nearest'});
  };
  const stamp=()=>{
    const t=s.board?.updatedAt;
    select('[data-updated]').textContent=t?'更新于 '+new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+' 北京时间':'';
  };
  async function api(part,body) {
    if(!alive())throw Error('请重新登录。');
    const timeout=new AbortController();
    const stop=()=>timeout.abort();
    signal.addEventListener('abort',stop,{once:true});
    const timer=setTimeout(()=>timeout.abort(new DOMException('请求超时','TimeoutError')),18000);
    try{
      const options={cache:'no-store',credentials:'omit',signal:timeout.signal,redirect:'error',referrerPolicy:'no-referrer'};
      if(!owner && body)throw Error('你正在查看 David 的规划。');
      if(body)Object.assign(options,{method:'POST',body:JSON.stringify(body)});
      const result=owner
        ? await fetch(endpoint+part,{...options,headers:{Authorization:'Bearer '+getToken(),...(body?{'Content-Type':'application/json'}:{})}})
        : await window.LynnSync.dailyRequest('/scholar'+part,options);
      const data=await result.json().catch(()=>null);
      if(!alive())throw Error('登录已变化。');
      if(!result.ok || !data){
        if(result.status===401)dispose();
        throw Object.assign(Error(data?.error||'规划服务没有返回完整内容，请重试。'),{status:result.status});
      }
      return data;
    }finally{
      clearTimeout(timer);signal.removeEventListener('abort',stop);
    }
  }
  function check(data) {
    if(data?.role!==(owner?'david':'lynn')||!Number.isSafeInteger(data.version) ||
       !Array.isArray(data.items)||!Array.isArray(data.trash))throw Error('请重新登录后核对规划。');
    return data;
  }
  function alertBox(label,content,wide=false) {
    overlay.setAttribute('aria-label',label);
    overlay.className='overlay'+(wide?' wide':'');
    overlay.innerHTML=`<header><h2>${esc(label)}</h2>${round('no','关闭','close')}</header><div class="inside">${content}</div>`;
    if(!overlay.open)overlay.showModal();
    overlay.scrollTop=0;
  }
  function dismissAlert(yes=false) {
    const cb=pendingAlert;pendingAlert=null;
    overlay.close();overlay.replaceChildren();
    cb?.(yes);
  }
  function ask(label,text,confirm='确认',danger=false) {
    alertBox(label,`<p class="memo">${esc(text)}</p><footer>${btn('no','取消','','soft')}${btn('yes',confirm,'',danger?'danger':'primary')}</footer>`);
    return new Promise(resolve=>{pendingAlert=resolve;});
  }
  function show(label,html) {
    formEpoch++;
    sheet.setAttribute('aria-label',label);
    sheet.innerHTML=`<header><h2>${esc(label)}</h2>${round('dismiss','关闭详情','close')}</header><div class="inside">${html}</div>`;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function clearSheet() {
    if(overlay.open)dismissAlert();
    if(sheet.open)sheet.close();
    profileRequest?.abort();profileRequest=null;
    sheet.replaceChildren();
    editor=null;preview=null;selectedSchool=null;operation=null;
    readingFile=false;dirty=false;formEpoch++;
  }
  async function dismiss(){
    if(busy || (dirty && !await ask('放弃这次编辑？','还没有保存。返回后，这次填入的内容会丢失。','放弃编辑',true)))return;
    clearSheet();
    if(s.board)read(false);
  }
  function pending(value) {
    busy=value;
    for(const box of [sheet,overlay,board]){
      for(const field of box.querySelectorAll('button,input,select,textarea')){
        if(value && !field.disabled){field.disabled=true;field.dataset.held='';}
        if(!value && field.dataset.held!==undefined){field.disabled=false;delete field.dataset.held;}
      }
      box.setAttribute('aria-busy',String(value));
    }
  }

  function showFreshRanks(x) {
    if(!uni||!s.board||!alive())return;
    // Only touch the changed card; never rebuild the form containing the
    // user's draft, or wait on a focused school link to reveal the subjects.
    const grid=select('[data-targets]');
    if(grid){
      for(const card of grid.querySelectorAll('.college')){
        const item=find(card.dataset.value);
        if(!item||(x&&item.schoolId!==x.id))continue;
        const demo=document.createElement('template');
        demo.innerHTML=uni.card(item);
        const old=card.querySelector('.miniranks'), next=demo.content.querySelector('.miniranks');
        if(next&&old&&!next.isEqualNode(old))old.replaceWith(next);
      }
    }
    if(!x||x.id===selectedSchool?.id)paintFacts();
  }
  function paintFacts(profile=false) {
    if(!selectedSchool?.id||!sheet.open||busy||!editor)return;
    const slot=sheet.querySelector('[data-sheet]');
    if(!slot)return;
    const f=slot.closest('form'), focus=root.activeElement;
    const current=owner?formValues(f,editor.value):editor.original;
    const prior=slot.querySelector('[data-subject]')?.value;
    const tpl=document.createElement('template');
    tpl.innerHTML=uni.sheet(selectedSchool,current,owner);
    const old=slot.querySelector('[data-rank-zone]'), next=tpl.content.querySelector('[data-rank-zone]');
    if(profile || !old || !next)slot.replaceChildren(tpl.content);
    else {
      if(old.isEqualNode(next))return;
      // Keep the live controls (and keyboard focus) when nothing about them changed.
      for(const key of ['[data-act=cs]','[data-subject]']){
        const a=old.querySelector(key),b=next.querySelector(key);
        if(a&&b&&a.isEqualNode(b))b.replaceWith(a);
      }
      old.replaceWith(next);
    }
    const sel=slot.querySelector('[data-subject]');
    if(!owner && prior!==undefined&&sel){sel.value=prior;changeSubject(sel,false);}
    if(focus&&!focus.isConnected){
      const target=focus.matches('[data-subject]')?sel:focus.dataset.act?
       Array.from(slot.querySelectorAll('button')).find(b=>b.dataset.act===focus.dataset.act):
       Array.from(slot.querySelectorAll('a')).find(b=>b.href===focus.href);
      target?.focus({preventScroll:true});
    }
  }
  async function universities() {
    if(!universityLoad){
      universityLoad=import('./university.js?v=admit2').then(async mod=>{
        subjectResult=mod.subjectResult;
        const catalog=mod.makeUniversities(api,alive,showFreshRanks);
        await catalog.init();
        uni=catalog;
        return uni;
      }).catch(()=>{universityLoad=null;throw Error('院校目录加载失败，请联网后重试。');});
    }
    return universityLoad;
  }
  // The owner gets a small unread count. Never preload school data for this
  // feature, mount the question UI, or contact a model on Lynn's read-only path.
  let guide, loadingGuide, seen, checkId=0;
  const badge=()=>{
    const nav=select('nav [data-value="ask"]'),line=select('[data-advisor-summary]');
    if(!nav)return;
    nav.classList.toggle('has-questions',!!seen?.pending);
    nav.title=seen?.pending?'问答 · '+seen.pending+' 条待决定':'问答';
    nav.setAttribute('aria-label',nav.title);
    if(line)line.textContent=seen?.pending?seen.pending+' 条建议待你决定':seen?.later?
      seen.later+' 条暂存，想好了再排':'挑一件事，确认后才排进日历';
  };
  function updateCount(data){
    if(!alive()||!data||!Number.isSafeInteger(data.version)||data.version<(seen?.version||0))return;
    if(data.items)seen={...seen,version:data.version,pending:data.items.filter(x=>x.status==='pending').length,
      later:data.items.filter(x=>x.status==='later').length};
    else seen=data;
    badge();
  }
  function openGuide(){
    if(!loadingGuide)loadingGuide=import('./advisor.js?v=admit2').then(({advisor})=>{
      if(!alive())return;
      guide=advisor({
        s,api,alive,view,main,select,show,sheet,report,inline,explain,updateCount,universities,
        saving:()=>busy,
        ready:()=>alive()&&!busy&&!sheet.open&&!overlay.open,
        editProof:id=>{
          const item=find(id);if(!item||sheet.open)return;
          itemView(item);sheet.querySelector('[name="result"]')?.focus();
        },
        chooseSchool:async id=>{
          const u=await universities();
          if(!alive()||s.page!=='ask'||sheet.open)return;
          const goal=goals().find(x=>x.schoolId===id);
          await schoolView(goal?u.lookup(goal):u.get(id),goal);
        },
        navigateDate:date=>{s.date=date;s.page='calendar';message.hidden=true;draw(true);focusDay();},
        decide:async body=>{
          ++seq;pending(true);
          try {
            const data=await api('/decide',body);
            if(data.board){
              const fresh=check(data.board);
              if(fresh.version>=s.board.version)s.board=fresh;
              stamp();
            }
            return data;
          }finally{pending(false);}
        },
        clearSheet,refresh:()=>read(true)
      });
      return guide;
    }).catch(err=>{loadingGuide=null;throw err;});
    return loadingGuide;
  }
  const guideError=()=>{
    if(alive()&&s.page==='ask')view.innerHTML=empty('升学问答暂时没有打开','请检查网络，原计划仍然保留。',btn('page','重试','refresh','primary','ask'));
  };
  async function readCount(force){
    if(!owner||!alive()||!s.board)return;
    const id=++checkId;
    try{
      const info=await api('/inbox?summary=1');
      if(!alive()||id!==checkId)return;
      updateCount(info);
      if(s.page==='ask'&&(force||guide?.version()!==seen?.version))openGuide().then(x=>x?.sync()).catch(guideError);
      if(!info.daily&&info.day===today()&&!document.hidden){
        let enabled=false;
        try{enabled=localStorage.getItem('care:scholar:daily-school:v2')==='on';}catch{/* optional */}
        if(enabled)openGuide().then(x=>x?.daily(info.day)).catch(()=>{});
      }
    }catch{/* The V1 calendar is independent. The question tab has its own retry. */}
  }
  async function refreshDevices() {
    const node=select('[data-devices]');
    if(!node||!owner)return;
    try {
      const d=await api('/devices');
      node.innerHTML=pairedList(d.devices);
    } catch(e) {node.textContent=explain(e);}
  }
  function draw(reset=false) {
    if(!s.board||!alive())return;
    const which=++turn;
    if(owner)select('[data-visibility]').innerHTML=icon('lock',14)+(s.page==='ask'?
      '问答仅你和已配对电脑可看':'仅你能修改 · Lynn 登录后可看');
    for(const b of root.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.value===s.page));
    if(views[s.page]) {
      view.innerHTML=views[s.page](s);
      if(owner&&s.page==='home'){
        view.querySelector('.cover')?.insertAdjacentHTML('afterend',`<button type="button" class="advisor-link" data-act="page" data-value="ask">
          <span>${icon('spark',23)}</span><span><strong>升学问答</strong><small data-advisor-summary></small></span>
          <span>去看看 ${icon('arrow',17)}</span></button>`);
        badge();
      }
    }else if(s.page==='ask'&&owner){
      if(!guide)view.innerHTML='<div class="loading">正在打开升学问答…</div>';
      openGuide().then(x=>{
        if(!x||which!==turn||s.page!=='ask')return;
        x.render();
        if(reset||x.version()===null)x.sync();
      }).catch(guideError);
    }
    else if(s.page==='devices'){
      view.innerHTML=title('WINDOWS & MCP','电脑与本地 AI')+devicesView();
      refreshDevices();
    }else if(s.page==='schools'){
      if(uni){
        view.innerHTML=uni.page(goals(),owner);
        limit=18;remote=false;listings=[];
        enableFilters(which);
        uni.warm(goals());
      }
      else {
        view.innerHTML='<p class="loading">正在打开院校目录…</p>';
        universities().then(()=>{if(which===turn)draw();}).catch(e=>report(explain(e),true,btn('page','重试','','soft','schools')));
      }
    }
    stamp();
    if(reset){main.scrollTop=0;main.focus({preventScroll:true});}
  }
  async function read(force=false) {
    if(!alive()){dispose();return;}
    if(busy||sheet.open||overlay.open||(!force && (reading||document.hidden)))return;
    const id=++seq;
    reading=id;
    select('[data-act="reload"]').setAttribute('aria-busy','true');
    try{
      const b=check(await api('/board'));
      if(id!==seq||busy||!alive()||sheet.open||overlay.open||b.version<(s.board?.version||0))return;
      const changed=b.version!==s.board?.version||s.day!==today();
      const q=select('[name="query"]')?.value;
      const filter=select('[name=direction]')?.value;
      s.board=b;s.day=today();
      if(owner)readCount(force);
      if(changed||force){
        if(force)message.hidden=true;
        draw();
        if((q||filter)&&s.page==='schools'&&select('[name="query"]')){
          if(filter)select('[name=direction]').value=filter;
          select('[name="query"]').value=q;
          search(q);
        }
        if(goals().length)universities().then(u=>{if(alive())u.warm(goals(),force);}).catch(()=>{});
      }
    }catch(e){
      if(id!==seq||!alive())return;
      if(!s.board)view.innerHTML=empty('还没读到规划',explain(e),btn('reload','重试','refresh','primary'));
      else if(force||message.hidden)report(explain(e)+' 当前内容仍然保留。',true,btn('reload','重试','','soft'));
    }finally{
      if(reading===id){reading=0;select('[data-act="reload"]')?.removeAttribute('aria-busy');}
    }
  }

  async function conflict(changes) {
    // The user can close this sheet, start another draft, or receive a newer
    // snapshot while the comparison is loading. A late GET must not own it.
    const epoch=formEpoch, id=++seq, attempted=operation;
    const stillHere=()=>alive()&&id===seq&&epoch===formEpoch&&operation===attempted;
    let newer;
    try {newer=check(await api('/board'));}catch{
      if(stillHere())inline(staleError+' 暂时没读到新版，请稍后重试。');return;
    }
    if(!stillHere()||overlay.open||newer.version<s.board.version)return;
    const change=changes[0];
    if(!editor || changes.length!==1 || change.action!=='put'){
      if(preview && sheet.open){
        s.board=newer;operation=null;draw();
        const next=previewLessons(newer,preview.data);
        preview.changes=next.accepted.map(x=>put({...x,id:makeID()}));
        show('请复核新课表',next.html);
        inline('另一端刚有修改，已按最新课表重新检查重复和冲突。');
      }else{
        clearSheet();s.board=newer;draw();report(staleError+' 已显示新版，请重新操作。',true);
      }
      return;
    }
    const fresh=newer.items.find(x=>x.id===editor.value.id);
    const before=editor.original;
    if(before&&!fresh){
      inline('这项计划已被移入回收站。草稿仍在，先复制内容，关闭后可从回收站恢复。');
      return;
    }
    if(!sameChange(fresh,before)) {
      const map={title:'名称',date:'日期',start:'开始',end:'结束',location:'地点',notes:'备注',score:'成绩',target:'目标',result:'成果',progress:'进度',status:'状态',major:'专业',url:'官网',csRank:'科研名次',csPeriod:'科研年份',majorRank:'专业名次',majorYear:'学科版次',country:'地区'};
      const diff=Object.keys({...fresh,...before}).filter(k=>fresh[k]!==before?.[k]).map(k=>
        (map[k]||k)+' · 新版：'+(fresh[k]??'未填')+'；你的草稿：'+(change.item[k]??'未填')).join('\n');
      const keep=await ask('同一项有新的修改',staleError+'\n\n'+diff+'\n\n保留草稿后需要再次点保存，才会用当前表单替换这一项。','保留当前草稿');
      if(!stillHere())return;
      if(!keep){inline(staleError+' 关闭表单后可查看新版。');return;}
      editor.original=fresh;
    }
    // A new base version and its visible checkboxes must change together.
    s.board=newer;operation=null;draw();
    if(sheet.querySelector('[data-form=item]'))checkTimes();
    inline('已读取最新版本，原草稿还在。请检查内容，再按一次保存。');
  }

  async function save(changes,notice,after,retry=null) {
    if(!owner||!alive()||busy||!changes.length)return;
    // A reconnect may have fetched someone else's newer edit. Never rebase
    // a blind retry onto it. The worker checks the original receipt or CAS.
    const packet=retry||envelope(s.board,changes,operation);
    operation=packet;seq++;
    pending(true);
    try {
      const next=check(await api('/changes',packet));
      if(!alive())return;
      if(next.version<=packet.baseVersion)throw Error('尚未确认保存完成，请重试。');
      s.board=next;
    } catch(e) {
      pending(false);
      if(!alive())return;
      if(e.status===409){await conflict(changes);return;}
      if(sheet.open)inline(explain(e)+' 本次输入仍在，可再次提交。');
      else report(explain(e),true,btn('retry','重试','refresh','paper'));
      return;
    }
    pending(false);
    clearSheet();
    rollback=null;
    let action='';
    if(changes.every(x=>x.action==='put'&&x.item.kind==='course')&&after==='import'){
      rollback=changes.map(x=>x.item);s.page='calendar';s.date=rollback[0].date;
      action=btn('rollback','撤回本次导入','undo','link');
    }else if(changes.length===1&&changes[0].action==='delete'){
      action=btn('restore','撤销','undo','link',changes[0].id);
    }else if(after==='track'){s.page='track';s.filter=changes[0].item.kind;}
    else if(after==='calendar'){s.page='calendar';s.date=changes[0].item.date;}
    else if(after==='schools')s.page='schools';
    draw();report(notice,false,action);
  }

  function itemView(x,isNew=false,carry={}) {
    editor={value:x,original:isNew?null:x,carry};
    const name=groups[x.kind][0];
    show(owner?(isNew?'添加':'编辑')+name:name+'详情',owner?itemEditor(x,!isNew):showItem(x));
    if(owner)checkTimes();
  }
  function checkTimes(){
    const f=sheet.querySelector('[data-form="item"]');
    if(!f||!editor)return;
    const candidate=formValues(f,editor.value);
    const overlapping=clashes([...s.board.items.filter(x=>x.id!==candidate.id),candidate]).has(candidate);
    const box=f.querySelector('[data-clash]');
    box.textContent=overlapping?'这个时段已有安排，仍可以保存。':'';
  }
  async function schoolView(x,original=null,initial='') {
    if(!uni)await universities();
    if(!alive())return;
    if(!x){report('学校资料未读到，请重新搜索。',true);return;}
    const value=original?{...original}:{id:makeID(),title:x.name,kind:'university',schoolId:x.id,qsSlug:x.qsSlug||'',
      country:x.country||'',location:x.city||'',url:x.url||'',csrName:x.csrName||''};
    selectedSchool=x;
    editor={value,original};
    const count=original?.schoolId?goals().filter(v=>original.schoolId===v.schoolId).length:0;
    uni.load(x,false,true);
    show(original?'目标院校':x.id?'院校档案':'手动添加院校',uni.form(x,original,owner,initial,count));
  }
  function changeSubject(element,commit=true) {
    const row=uni.cached(selectedSchool).subjects.find(x=>x.id===element.value);
    sheet.querySelector('[data-subject-rank]').innerHTML=subjectResult(row);
    if(owner&&commit){
      const fields=sheet.querySelector('form').elements;
      const next=row?.name||'';
      if(next!==fields.major.value){
        fields.major.value=next;fields.majorRank.value='';fields.majorYear.value='';
        sheet.querySelector('[data-manual-info]')?.remove();
        dirty=true;
      }
    }
  }
  function filters() {
    const direction=select('[name=direction]');
    if(!direction||!uni)return;
    const prev=direction.value;
    direction.innerHTML=uni.choices();
    direction.closest('label').hidden=direction.options.length<2;
    if(prev)direction.value=prev;
  }
  async function enableFilters(which) {
    const ok=await uni.discover();
    if(!alive()||which!==turn||!select('[data-results]'))return;
    if(ok){
      filters();
      select('[data-search-note]').textContent='';
      if(!searchReq&&!listings.length&&!remote&&!select('[name=query]').value&&!select('[name=direction]').value)search('');
    }else select('[data-search-note]').innerHTML=`学科筛选暂未加载。${btn('retry-fields','重试','refresh','link')}`;
  }
  function renderResults(more=false){
    const results=select('[data-results]');
    if(!results)return;
    const before=results.scrollTop;
    const filter=select('[name=direction]')?.value;
    results.innerHTML=uni.explore(listings,goals(),remote,limit,filter);
    results.scrollTop=more?before:0;
    if(more)results.querySelectorAll('.schoolrow')[limit-24]?.focus({preventScroll:true});
  }
  async function search(q,online=false) {
    if(!uni)return;
    searchReq?.abort();
    const label=select('[data-search-status]'), results=select('[data-results]'),direction=select('[name=direction]');
    if(!label||!results)return;
    const r=new AbortController();searchReq=r;
    const timer=setTimeout(()=>r.abort(),11000);
    label.textContent=online?'查询 ROR…':'';
    try{
      const list=await uni.search(q,online,r.signal,direction.value);
      if(searchReq!==r||!alive()||s.page!=='schools'||!results.isConnected)return;
      if(online)direction.value='';
      if(uni.count() && !online && direction.closest('label').hidden)filters();
      if(uni.count())select('[data-index-count]').textContent='本地 '+uni.count()+' 所';
      listings=list;limit=18;remote=online;
      renderResults();
      label.textContent=online?'ROR · '+list.length+' 所':q||direction.value?'找到 '+list.length+' 所':'';
    } catch(e) {
      if(alive()&&searchReq===r&&label.isConnected){
        label.textContent=online?(e?.name==='TypeError'||e?.name==='AbortError'?'联网失败，原列表已保留。':explain(e)):'目录暂不可用，请重试。';
      }
    } finally{clearTimeout(timer);if(searchReq===r)searchReq=null;}
  }
  function trashView() {
    const rows=s.board.trash.slice().reverse();
    show('回收站',`<p>只有你能看到已移除的记录。恢复后，Lynn 也可以看到。</p><div data-error role="alert"></div>${rows.map(x=>
      `<div class="devicerow"><div><b>${esc(x.title)}</b><small>${groups[x.kind][0]} ${esc([x.major,x.date,x.start].filter(Boolean).join(' '))}</small></div>
         ${btn('restore','恢复','undo','soft',x.id)}</div>`).join('')||empty('没有需要恢复的记录','')}`);
  }
  function startImport() {
    const start=s.page==='calendar'?s.date:s.day;
    show('导入课表',importForm(preview?.from||start,preview?.to));
    preview=null;dirty=false;
  }
  async function submit(form) {
    if(busy||readingFile||!alive())return;
    const label=form.dataset.form;
    if(label==='search'){search(form.elements.query.value);return;}
    if(!owner)return;
    const epoch=formEpoch;
    inline('');
    if(label==='school'||label==='item'){
      const item=formValues(form,editor.value);
      const msg=validate(item,s.board);
      if(msg){inline(msg);return;}
      const to=label==='school'?'schools':item.date&&(s.page==='calendar'||item.kind==='course')?'calendar':
        item.kind==='task'&&item.date===s.day&&s.page==='home'?'home':'track';
      await save([put(item)],editor.original?'修改已保存。':'已加入规划。',to);
    }
    if(label==='import'){
      const from=form.elements.from.value,to=form.elements.to.value,file=form.elements.schedule.files[0];
      if(!file||!from||!to||to<from){inline('请选择课表，并检查日期范围。');return;}
      const button=form.querySelector('[type="submit"]');
      button.disabled=true;button.textContent='正在本机解析…';readingFile=true;
      try{
        const {parseTimetable}=await import('./timetable.js?v=admit1');
        const data=await parseTimetable(file,{startDate:from,endDate:to,timeZone:'Asia/Shanghai',maxItems:800});
        if(!alive()||epoch!==formEpoch)return;
        const {accepted,html}=previewLessons(s.board,data);
        preview={from,to,data,changes:accepted.map(x=>put({...x,id:makeID()}))};
        show('确认课程',html);
      }catch(e){
        if(formEpoch===epoch)inline(e?.name==='TypeError'?'请检查网络与文件格式后重试。':explain(e));
      }finally{
        readingFile=false;button.disabled=false;button.textContent='预览课表';
      }
    }
    if(label==='lessons'&&preview)await save(preview.changes,'已导入 '+preview.changes.length+' 节课。','import');
    if(label==='device'){
      const device=form.elements.label.value.trim();
      if(!device){inline('请先给电脑起个名字。');return;}
      pending(true);
      try{
        const result=await api('/devices',{label:device});
        if(epoch===formEpoch&&alive()){
          dirty=false;show('请在本机完成配对',pairing(result));
        }
      }catch(e){inline(explain(e)+' 若已生成设备但未看到配对码，先撤销该设备，再重新配对。');}
      finally{pending(false);refreshDevices();}
    }
  }
  function focusDay(){
    select('.cell[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  function navigate(where){
    if(!buttons.includes(where))return;
    message.hidden=true;searchReq?.abort();s.page=where;
    if(where==='calendar')s.date=s.day;
    if(where==='track')s.filter='all';
    draw(true);
  }
  async function copy(text,field) {
    try{await navigator.clipboard.writeText(text);inline('已复制到本机剪贴板。',true);}
    catch{if(field){field.type='text';field.select();}
      inline('浏览器未启用剪贴板，请长按或选中文字复制。');}
  }
  const ownerOnly=new Set(['another','add','toggle','import','reimport','manual','retry','rollback','delete','restore','pair','revoke','trash','copy-code','reveal']);
  async function act(a,v,el){
    if(busy||(!owner&&ownerOnly.has(a)))return;
    if(!alive()){dispose();return;}
    if(a==='close'){dispose();return;}
    if(a==='dismiss'){await dismiss();return;}
    if(a==='yes'||a==='no'||a==='back-school'){dismissAlert(a==='yes');return;}
    if(a==='reload'){await read(true);return;}
    if(a==='clear-message'){message.hidden=true;return;}
    if(!s.board)return;
    if(a.startsWith('qa-')){
      if(owner&&guide&&s.page==='ask')await guide.action(a.slice(3),v,el);
      return;
    }
    if(a==='page')navigate(v);
    if(a==='overdue'||a==='category'){s.page='track';s.filter=a==='overdue'?'late':v;message.hidden=true;draw(true);}
    if(a==='today'){s.date=s.day;s.page='calendar';draw();focusDay();}
    if(a==='date'||a==='month'){
      s.date=a==='date'?v:atMonth(s.date,Number(v));
      draw();focusDay();
    }
    if(a==='item'){
      const x=find(v);if(!x)return;
      if(x.kind==='university'){await universities();await schoolView(uni.lookup(x),x);}
      else itemView(x);
    }
    if(a==='add'){
      if(!groups[v]||v==='university')return;
      itemView({id:makeID(),kind:v,title:'',date:s.page==='calendar'?s.date:(v==='task'||v==='course'?s.day:'')},true);
    }
    if(a==='toggle'){
      const x=find(v);
      if(x?.kind!=='task')return;
      const p=percent(x)===100?0:100;
      await save([put({...x,progress:p,status:stateOf(p)})],p?'已标记完成。':'已改为待办。');
    }
    if(a==='import'||a==='reimport')startImport();
    if(a==='trash')trashView();
    if(a==='delete'&&find(v)&&await ask('移入回收站？',find(v).title+'\n你可以稍后恢复这条记录。','移入回收站',true))
      await save([remove(v)],'已移入回收站。');
    if(a==='restore')await save([{action:'restore',id:v}],'这条记录已恢复。');
    if(a==='rollback'&&rollback) {
      if(rollback.some(x=>!sameChange(x,find(x.id)))){report('部分课程已在其他端修改，请逐条核对。',true);return;}
      if(await ask('撤回刚才的导入？','只将本次添加的 '+rollback.length+' 节课移入回收站，不影响原课表。','撤回导入',true))
        await save(rollback.map(x=>remove(x.id)),'已撤回本次导入。');
    }
    if(a==='retry'&&operation)await save(operation.changes,'已确认最新状态。',undefined,operation);
    if(a==='online'){
      const field=select('[name="query"]');
      if(field.value.trim().length<2){field.focus();select('[data-search-status]').textContent='请输入至少两个字。';return;}
      await search(field.value,true);
    }
    if(a==='rank-refresh'){
      const line=select('[data-rank-status]');
      el.disabled=true;
      line.textContent='正在核对已选院校的综合排名…';
      const facts=await uni.warm(goals(),true);
      if(!line.isConnected||!alive())return;
      el.disabled=false;
      const missed=facts.filter(x=>x.stale).length;
      line.textContent=missed?`${facts.length-missed} 所已核对，${missed} 所未能联网，保留已知资料。`:
        `已核对 ${facts.length} 所。资料出自不同版次，请以标注的年份为准。`;
      showFreshRanks();
    }
    if(a==='jump-schools'){
      select('.picker')?.scrollIntoView({block:'start'});
      select('[name=query]')?.focus({preventScroll:true});
    }
    if(a==='more-schools'){limit+=24;renderResults(true);}
    if(a==='retry-list')await search(select('[name=query]').value);
    if(a==='retry-fields')await enableFilters(turn);
    if(a==='pick'){
      const hit=uni.get(v), filter=select('[name=direction]').value;
      const subject=hit&&uni.programs(hit).find(row=>row.id===filter);
      const pick=goals().find(x=>x.schoolId===v&&(!subject||subject.name===x.major));
      await schoolView(pick?uni.lookup(pick):hit,pick,subject?.name||'');
    }
    if(a==='another'&&selectedSchool){
      if(dirty&&!await ask('另选一个专业？','当前表单的修改还没有保存。放弃修改并为同一所大学新建目标？','新建目标'))return;
      if(!alive())return;
      const x=uni.lookup(editor.original);
      clearSheet();await schoolView(x);
    }
    if(a==='manual')await schoolView({id:'',name:''});
    if(a==='refresh-school'&&selectedSchool){
      const revision=formEpoch, controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),12000);
      profileRequest=controller;el.disabled=true;el.textContent='更新中…';
      try{
        const p=await uni.renew(selectedSchool,controller.signal);
        if(!alive()||revision!==formEpoch||busy)return;
        selectedSchool=p;
        if(owner){
          const patch={title:p.name,location:p.city||'',country:p.country||'',url:p.url||editor.value.url};
          if(editor.original&&Object.keys(patch).some(k=>patch[k]!==(editor.value[k]||'')))dirty=true;
          Object.assign(editor.value,patch);
        }
        paintFacts(true);
        inline('已从 ROR 更新院校资料。'+(owner?'保存目标后才会同步。':'仅供本次查看。'),true,sheet);
      }catch{if(revision===formEpoch)inline('更新失败，原有院校资料还在，请稍后重试。',false,sheet);}
      finally{
        clearTimeout(timer);
        if(profileRequest===controller)profileRequest=null;
        el.disabled=false;el.textContent='更新资料';
      }
    }
    if(a==='cs')alertBox('CSRankings · 原站查询',uni.compare(selectedSchool,editor?.original?.csPeriod),true);
    if(a==='copy-name')await copy(selectedSchool.csrName||selectedSchool.name);
    if(a==='copy-research')await copy(uni.csURL);
    if(a==='load-cs'){
      const url=new URL(uni.csURL);
      if(url.origin!=='https://csrankings.org')return;
      const frame=document.createElement('iframe');
      frame.title='CSRankings 原站';frame.referrerPolicy='no-referrer';
      frame.setAttribute('sandbox','allow-scripts allow-same-origin');
      frame.allow="geolocation 'none'; camera 'none'; microphone 'none'";
      frame.src=url.href;
      const live=select('[data-live-site]');
      live.replaceChildren(frame);
      live.insertAdjacentHTML('beforeend',btn('load-cs','重新加载原站','refresh','soft'));
    }
    if(a==='pair')show('配对电脑',pairView());
    if(a==='copy-code'){
      const f=select('[name="paircode"]');if(f)await copy(f.value,f);
    }
    if(a==='reveal'){
      const f=select('[name="paircode"]');
      if(f){f.type=f.type==='password'?'text':'password';el.textContent=f.type==='text'?'隐藏':'显示';}
    }
    if(a==='revoke'&&await ask('撤销这台电脑？','电脑和它连接的 AI 将失去访问权。规划记录会原样保留。','撤销访问',true)){
      pending(true);
      try{await api('/devices/revoke',{id:v});await refreshDevices();report('已撤销设备访问权。');}
      finally{pending(false);}
    }
  }
  root.addEventListener('click',event=>{
    event.stopPropagation();
    const el=event.target.closest('button[data-act]');
    if(!el||el.disabled)return;
    event.preventDefault();
    act(el.dataset.act,el.dataset.value,el).catch(e=>{if(alive())inline(explain(e));});
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();e.stopPropagation();
    submit(e.target).catch(error=>{if(alive())inline(explain(error));});
  });
  root.addEventListener('input',e=>{
    const field=e.target;
    if(field.name==='query'){search(field.value);return;}
    if(owner&&guide&&field.closest('[data-qa-form]')){guide.input(field);return;}
    if(!owner||!sheet.contains(field))return;
    if(field.matches('input,textarea,select')&&field.name!=='paircode')dirty=true;
    const f=field.form;
    if(f?.dataset.form==='item'){
      if(field.type==='range')f.elements.progress.value=field.value;
      if(field.name==='progress')f.querySelector('[type="range"]').value=field.value;
      if(dates.includes(field.name))checkTimes();
    }
    if(f?.dataset.form==='school'&&field.name==='major'){
      const input=field.value.trim();
      f.elements.majorRank.value='';f.elements.majorYear.value='';
      sheet.querySelector('[data-manual-info]')?.remove();
      const sel=f.querySelector('[data-subject]');
      if(sel){
        const match=uni.cached(selectedSchool).subjects.find(x=>x.name===input);
        sel.value=match?.id||'';changeSubject(sel,false);
      }
    }
    if(f?.dataset.form==='school'&&['majorYear','majorRank'].includes(field.name)){
      sheet.querySelector('[data-manual-info]')?.remove();
    }
  });
  root.addEventListener('change',e=>{
    const el=e.target;
    if(owner&&guide&&el.closest('[data-qa-form]')){guide.change(el);return;}
    if(el.name==='direction')search(select('[name=query]').value);
    if(el.matches('[data-subject]'))changeSubject(el);
    if(el.name==='kind'&&!editor.original){
      const next=formValues(el.form,editor.value);
      // Keep temporarily hidden fields in the open form only. Do not submit
      // exam scores or project results as accidental course metadata.
      const carry=editor.carry;
      if(next.kind==='course'&&!next.date)next.date=s.date;
      for(const key of ['score','target','result','status','progress']){
        const exam=key==='score'||key==='target';
        const was=exam?editor.value.kind==='exam':editor.value.kind!=='course';
        if(was)carry[key]=next[key];
        if(exam?next.kind!=='exam':next.kind==='course')delete next[key];
        else if(carry[key]!==undefined)next[key]=carry[key];
      }
      itemView(next,true,carry);select('[name="title"]').focus();
    }
  });
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(!e.target.matches('.cell')||e.altKey||e.metaKey||e.ctrlKey)return;
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
    if(step){e.preventDefault();s.date=addDays(s.date,step);draw();focusDay();}
  });
  for(const d of [board,sheet,overlay])d.addEventListener('cancel',event=>{
    event.preventDefault();
    if(busy)return;
    if(d===overlay)dismissAlert();else if(d===sheet)dismiss();else dispose();
  });
  window.addEventListener('beforeunload',e=>{
    if(dirty||busy){e.preventDefault();e.returnValue='';}
  },{signal});
  const resume=()=>{if(!document.hidden)read();};
  window.addEventListener('online',resume,{signal});
  document.addEventListener('visibilitychange',resume,{signal});
  window.addEventListener('pageshow',resume,{signal});
  life=setInterval(resume,60000);
  read();
  return {dispose};
}
