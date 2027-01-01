import {page,timeSheet,coachSheet,topics,fields} from './advice-view.js?v=admit2';
import {suggestSlots,checkSlot} from './slots.js?v=admit2';
import {ideas} from './mentor.js?v=admit2';
import {discover} from './discovery.js?v=admit2';
import {today} from './plan.js?v=admit1';

const automatic='care:scholar:daily-school:v2';
const subject='care:scholar:school-interest:v2';
const preference=key=>{try{return localStorage.getItem(key);}catch{return null;}};
const fieldOf=value=>Object.hasOwn(fields,value)?value:'explore';
const uuid=()=>crypto.randomUUID();
const normalize=x=>String(x||'').normalize('NFKC').trim().toLowerCase();
const roll=(items,step,n=3)=>{
  if(!items.length)return [];
  const i=step*Math.min(3,n)%items.length;
  return items.slice(i).concat(items.slice(0,i)).slice(0,n);
};
export function advisor(host) {
  const {s,api,alive,select,view,sheet,main}=host;
  const active=()=>alive()&&s.page==='ask';
  const config={auto:preference(automatic)==='on',field:fieldOf(preference(subject)),focus:'university',duration:30,stage:'start'};
  const state={
    list:[],mode:'pending',loading:true,error:'',card:null,slot:null,problem:'',answer:null,moved:null,
    suggestions:[],matches:[],country:'',countries:[],field:config.field,focus:'all',limit:8,
    loaded:false,catalogError:'',auto:config.auto,working:false,notice:'',bad:false
  };
  let catalog,request,opening,attempt='',manual=null,revision=null,epoch=0;
  let chosen='',ideaOffset=0,schoolOffset=0,editing,times=[],dailyDay='',retryDailyAt=0;
  const localIds=new Map(),slots=new Map();
  const localId=key=>{
    if(!localIds.has(key))localIds.set(key,uuid());
    return localIds.get(key);
  };
  const getCard=id=>[...state.list,...state.suggestions,...state.matches].find(c=>c.id===id)||
    (state.card?.id===id?state.card:null);
  const pick=(key='')=>{chosen=key;state.answer=null;state.moved=null;state.limit=8;};
  const label=(text='',bad=false)=>{state.notice=text;state.bad=bad;};
  const mark=(selector)=>{
    const el=select(selector);
    if(!el||!host.ready())return;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest'});
  };
  function moveToQuestion(){
    main.scrollTop=0;
    const head=select('.qa-heading h2');
    if(head&&host.ready())head.focus({preventScroll:true});
  }
  function refreshCards(data){
    if(!data||!Number.isSafeInteger(data.version)||!Array.isArray(data.items))throw Error('建议没有完整加载，请重试。');
    if(data.version<(revision??0))return;
    revision=data.version;
    const previous=state.card;
    state.list=data.items;
    const remote=previous&&state.list.find(c=>c.id===previous.id);
    // A late arrival should never put a different Accept button under a finger.
    if(!state.answer&&remote&&remote.status!==previous.status){
      state.moved=remote;
      chosen='';
    }
    if(state.answer){
      const newer=data.items.find(x=>x.id===state.answer.item.id);
      if(newer&&newer.status!==state.answer.item.status){
        state.answer=null;
        state.moved=newer;
      }
    }
    state.error='';
    host.updateCount(data);
  }
  async function sync(){
    if(!alive())return;
    if(request?.epoch===epoch)return request.promise;
    const token=request={epoch},current=epoch;
    token.promise=(async()=>{
      try{
        const data=await api('/inbox');
        if(!alive()||epoch!==current)return;
        const changed=revision!==data.version||!!state.error;
        refreshCards(data);
        state.loading=false;
        if(active()&&changed)render();
      }catch(err){
        if(!alive()||epoch!==current)return;
        state.loading=false;
        state.error=host.explain(err)+' 日历与本机推荐仍可单独使用。';
        if(active())render();
      }finally{if(request===token)request=null;}
    })();
    return token.promise;
  }
  // Use V1's cached directory. No second download or external search per card.
  async function loadCatalog(){
    if(catalog)return catalog;
    if(!opening)opening=(async()=>{
      try{
        const u=await host.universities();
        if(!alive())return;
        if(!u.count())await u.search('');
        if(!alive())return;
        if(!u.count())throw Error('院校目录还没准备好，原来的目标没有变化。');
        catalog=u;
        state.countries=[...new Set(u.catalog().schools.map(x=>x.country).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
        state.loaded=true;
        state.catalogError='';
        return u;
      }catch(e){
        state.catalogError=host.explain(e);
      }finally{
        opening=null;
        if(active())render();
      }
    })();
    return opening;
  }
  function schoolOptions(limit,offset,field,country=''){
    if(!catalog)return [];
    // Keep rankings in the school detail view with its date and source.
    const {schools,cs}=catalog.catalog();
    return discover(schools,s.board.items,{day:s.day,country,cs,limit,offset,
      focus:field==='explore'?'':fields[field],exclude:state.list.map(c=>c.schoolId).filter(Boolean)});
  }
  function localOptions(){
    const used=new Set([...s.board.items,...state.list].map(x=>normalize(x.title)));
    const pool=ideas(s.board.items,{day:s.day,focus:state.focus,limit:120}).filter(x=>!used.has(normalize(x.title)));
    // A prep task is not evidence of having sat an exam or entered a competition.
    state.suggestions=roll(pool,ideaOffset,4).map(c=>({
      ...c,id:localId('step:'+c.key),kind:'task',origin:'guide',status:'pending',revision:0,
      question:'想用 '+c.duration+' 分钟，'+c.title.split('｜')[0]+'吗？'
    }));
    state.matches=schoolOptions(3,schoolOffset,state.field,state.country).map(({school,question,taskTitle,notes,reason})=>({
      school,schoolId:school.id,id:localId('visit:'+school.id),title:taskTitle,question,reason,notes,duration:30,
      origin:'guide',status:'pending',revision:0,kind:'task',tag:'院校调研'
    }));
  }
  function currentCard(){
    if(state.answer||state.moved||state.mode==='history')return null;
    const saved=state.list.filter(c=>c.status===state.mode);
    const local=state.mode==='pending'?[...state.suggestions,...state.matches]:[];
    const current=state.card;
    if(state.mode==='pending'&&current&&!current.revision&&current.id===chosen&&
       !state.list.some(x=>x.id===current.id)&&!s.board.items.some(x=>x.title===current.title||
          (current.schoolId&&x.schoolId===current.schoolId)))return current;
    return [...saved,...local].find(c=>c.id===chosen)||saved[0]||
      (state.loading&&!state.error?null:local[0])||null;
  }
  function render(){
    if(!active()||host.saving())return;
    if(!catalog&&!opening&&!state.catalogError)loadCatalog();
    state.items=s.board.items;state.day=s.day;
    localOptions();
    const c=currentCard();
    state.card=c;
    if(c&&!state.working)chosen=c.id;
    // Once a time is on screen a background poll may invalidate, never replace it.
    if(c&&!slots.has(c.id)){
      const slot=suggestSlots(state.items,c,{limit:1})[0];
      if(slot)slots.set(c.id,slot);
    }
    state.slot=c?slots.get(c.id):null;
    state.problem=state.slot?checkSlot(state.items,state.slot):'';
    const prior=view.getRootNode().activeElement;
    const field=view.contains(prior)?prior:null;
    const notes=select('.qa-notes');
    const keepOpen=notes?.open&&notes.closest('[data-question]')?.dataset.question===c?.id;
    const at=main.scrollTop;
    // A full repaint must not reset a focused control or move a keyboard user.
    view.innerHTML=page(state);
    if(keepOpen&&select('.qa-notes'))select('.qa-notes').open=true;
    if(field&&host.ready()){
      const next=[...view.querySelectorAll('button,select,summary,[tabindex]')].find(el=>
        field.tagName===el.tagName&&field.name===el.name&&field.dataset.act===el.dataset.act&&field.dataset.value===el.dataset.value);
      next?.focus({preventScroll:true});
    }
    main.scrollTop=at;
  }
  const readSlot=()=>Object.fromEntries(['date','start','end'].map(x=>[x,sheet.querySelector('[name="qa-'+x+'"]')?.value||'']));
  function checkTime(){
    const error=checkSlot(s.board.items,readSlot());
    const hint=sheet.querySelector('[data-error]');
    if(hint)hint.textContent=error;
    return error;
  }
  function input(field){
    if(field.closest('[data-qa-form="time"]'))checkTime();
  }
  function change(field){
    if(field.name==='qa-focus'){
      state.focus=field.value;ideaOffset=0;render();
    }else if(field.name==='qa-field'||field.name==='qa-country'){
      if(field.name==='qa-field')state.field=fieldOf(field.value);
      else state.country=field.value;
      schoolOffset=0;render();
    }
  }
  function editTime(id){
    const c=state.card;if(!c||id!==c.id)return;
    editing={id,revision:c.revision};
    chosen=id;
    times=suggestSlots(s.board.items,c,{limit:3});
    host.show('换一个时间',timeSheet(c,state.slot,times,today()));
    if(state.slot)checkTime();
  }
  function finishTime(id,slot){
    if(id!==editing?.id||state.card?.id!==id||state.card.revision!==editing.revision){
      host.inline('问题已经变了，请关闭并重新选择。这里没有改动日历。');return;
    }
    const problem=checkSlot(s.board.items,slot);
    if(problem){host.inline(problem);return;}
    slots.set(id,slot);chosen=id;
    host.clearSheet();render();mark('[data-act="qa-accept"]');
  }

  async function decide(action,id){
    const c=getCard(id);
    if(!host.ready()||!c||action!=='reopen'&&c.id!==state.card?.id)return;
    const data={id,decision:action,revision:c.revision};
    if(!c.revision){
      const {title,kind,question,reason,notes,duration,schoolId}=c;
      data.proposal={id,title,kind,question,reason,notes,duration,schoolId};
    }
    if(action==='accept'){
      const problem=checkSlot(s.board.items,state.slot);
      if(problem){render();editTime(id);host.inline(problem);return;}
      Object.assign(data,state.slot,{baseVersion:s.board.version});
    }
    const current=++epoch;
    try{
      const answer=await host.decide(data);
      if(!alive()||current!==epoch)return;
      refreshCards(answer.inbox);
      state.loading=false;
      state.answer={item:answer.item};state.moved=null;chosen='';
      label();render();moveToQuestion();
    }catch(e){
      if(!alive())return;
      // A lost reply can follow a successful commit. Always retry with the
      // existing proposal ID. A changed version needs a new human decision.
      const conflict=e.status===409;
      label(conflict?host.explain(e):e.status&&e.status<500?host.explain(e):
        '还没有确认保存结果。可以刷新核对，或用原来的问题重试。',true);
      state.loading=false;
      render();moveToQuestion();
      if(conflict){await host.refresh();await sync();}
    }
  }
  const get=name=>sheet.querySelector('[name="qa-'+name+'"]')?.value;
  async function generate(options,daily=false){
    if(!alive()||state.working)return;
    const {focus,stage,field,duration}=options;
    state.working=true;
    if(!daily)label();
    else if(!chosen&&state.card)chosen=state.card.id;
    if(active())render();
    try{
      let schools=[];
      if(focus==='university'){
        await Promise.all([loadCatalog(),sync()]);
        if(!alive())return;
        if(state.error||revision===null)throw Error('还没核对已有建议，请先刷新。');
        schools=schoolOptions(8,0,field).map(x=>x.school.id);
        if(!schools.length)throw Error(state.catalogError||'当前目录里没有新的候选学校，请换个方向。');
      }
      if(daily&&(!config.auto||document.hidden||preference(automatic)!=='on'))return;
      const data={focus,field,stage,duration,schools,daily};
      const signature=JSON.stringify(data);
      if(!manual||manual.signature!==signature)manual={signature,requestId:uuid()};
      let result;
      try{result=await api('/coach',{...data,requestId:manual.requestId});}
      catch(err){if(err.status)manual=null;throw err;}
      manual=null;
      if(!alive())return;
      if(!result?.item)throw Error('还没有收到完整建议，请刷新问答板。');
      const c=result.item;
      if(daily)dailyDay=today();
      // Never switch a question out from under someone about to press Confirm.
      const bring=!daily&&host.ready()&&active()&&attempt===chosen&&state.mode==='pending'&&!state.answer&&!state.moved;
      if(!state.list.some(x=>x.id===c.id)&&c.revision>(revision??0))state.list.unshift(c);
      if(bring&&c.status==='pending')pick(c.id);
      else if(c.status==='pending'&&!state.bad)label('Claudy 的建议到了，已放在「待决定」。');
      // A poll started before the generation completed is not a refresh.
      if(request)await request.promise;
      if(alive())await sync();
    }catch(err){
      if(alive()&&(!daily||!state.bad))label(host.explain(err)+' 也可以直接挑选本机建议。',true);
    }finally{
      state.working=false;
      if(active())render();
    }
  }
  async function daily(day){
    if(!host.ready()||!config.auto||dailyDay===day||state.working||document.hidden||Date.now()<retryDailyAt||
      preference(automatic)!=='on')return;
    retryDailyAt=Date.now()+300000;
    await generate({focus:'university',field:config.field,stage:'start',duration:30},true);
  }
  function saveSettings(){
    const field=fieldOf(get('cloud-field'));
    const enabled=sheet.querySelector('[name="qa-auto"]').checked;
    try{
      if(enabled){
        localStorage.setItem(subject,field);
        localStorage.setItem(automatic,'on');
      }else{
        localStorage.removeItem(automatic);localStorage.removeItem(subject);
      }
    }catch{
      host.inline('浏览器没有保存设置，请允许本机存储，或改为手动生成建议。');return;
    }
    config.auto=state.auto=enabled;
    if(enabled)config.field=field;
    host.clearSheet();label(enabled?'每日 AI 选校已开启，每天最多收到一条。':'已关闭这台设备上的每日 AI 选校。');
    render();moveToQuestion();
    if(enabled)daily(today());
  }
  async function action(a,id){
    if(!active())return;
    if(['later','accept','dismiss','reopen'].includes(a))return decide(a,id);
    if(a==='time')return editTime(id);
    if(a==='pick')return finishTime(editing?.id,times[Number(id)]);
    if(a==='slot')return finishTime(id,readSlot());
    if(a==='calendar'){
      const item=s.board.items.find(x=>x.id===id);if(item?.date)host.navigateDate(item.date);
      return;
    }
    if(a==='school')return host.chooseSchool(id);
    if(a==='proof'){
      // Open the original V1 editor so progress and evidence stay together.
      host.editProof(id);
      return;
    }
    if(a==='refresh'){await host.refresh();return sync();}
    if(a==='directory'){state.catalogError='';return loadCatalog();}
    if(a==='settings'||a==='coach'){
      const settings=a==='settings';
      if(!settings&&state.working)return;
      host.show(settings?'每日 AI 选校':'请 Claudy 推荐',coachSheet({...config,
        field:settings?config.field:state.field==='explore'?config.field:state.field},settings));
      return;
    }
    if(a==='save')return saveSettings();
    if(a==='generate'){
      if(state.working)return;
      const focus=get('topic');
      if(!Object.hasOwn(topics,focus))return;
      const opts={focus,field:fieldOf(get('cloud-field')),stage:get('stage'),duration:Number(get('duration'))};
      config.focus=focus;config.stage=opts.stage;config.duration=opts.duration;
      host.clearSheet();pick();state.mode='pending';attempt=chosen;moveToQuestion();
      return generate(opts);
    }
    if(a==='tab'){state.mode=id;pick();label();}
    if(a==='more'){state.limit+=10;render();return;}
    if(a==='open'){
      const c=getCard(id);if(!c)return;
      state.mode=c.status==='later'?'later':'pending';pick(id);label();
    }
    if(a==='next'){pick();label();}
    if(a==='ideas'||a==='schools'){
      if(a==='ideas')ideaOffset++;else schoolOffset++;
      render();mark('[data-act="qa-'+a+'"]');return;
    }
    render();moveToQuestion();
  }
  return {action,render,sync,change,input,daily,version:()=>state.error?null:revision};
}
