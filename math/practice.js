import {gradeItem,plan,due,when} from './schedule.js';
import {hint,speak,stopAudio} from './coach.js?v=ap7';
import {cards,units} from './ap7.js';
import {matches} from './check.js';
import {publish} from './share.js?v=12';
const storage='lynn:david:math:v1';
const day=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
const order=[7,1,2,3,4,5,6,0];
const catalog=order.map(unit=>({
  unit,title:(unit?'U'+unit+' · ':'')+units[unit],
  list:cards.filter(c=>c.unit===unit)
}));
const source=c=>(c.voice?'老师公式表':'原笔记')+'第 '+c.page+' 页';
const defaults=['−','(',')','/','^','²','√','π','sin','cos','tan','sec','csc','cot','ln','′'];
const dialog=document.createElement('dialog');
dialog.className='formula';
dialog.setAttribute('aria-label','背数学');
let state,auth,busy=false,pending=false,notice='';
function el(tag,label,cls){
  const n=document.createElement(tag);
  if(label)n.textContent=label;
  if(cls)n.className=cls;
  return n;
}
function button(label,run,cls){
  const b=el('button',label,cls);b.type='button';b.onclick=run;return b;
}
const status=el('small');
status.role='status';
function persist(){
  try{localStorage.setItem(storage,JSON.stringify(state));}
  catch{notice='本机存储不可用，关闭页面后进度可能丢失。';}
  status.textContent=notice||(busy?'正在更新…':state.shared?'本机进度已分享给 Lynn':state.autoOff?'仅保存在本机':'首次练习后自动向 Lynn 分享统计');
}
const stat=c=>state.items[c.id]||{};
const mastered=c=>stat(c).streak>=2;
const today=()=>state.today.date===day()?state.today:{date:day(),tries:0,right:0};
function summary(){
  const t=today();
  return 'AP Calculus BC · '+t.date+'\n当日默写 '+t.tries+' 次 · 答对 '+t.right+' 次\n累计练过 '+cards.filter(c=>stat(c).tries).length+' 题 · 已掌握 '+cards.filter(mastered).length+' / '+cards.length+' 题';
}
const toggle=button('',()=>{
  if(state.shared)return sync('off');
  state.autoOff=!state.autoOff;
  sharing();persist();
  if(!state.autoOff&&cards.some(c=>stat(c).tries))sync('on');
});
function sharing(){
  toggle.disabled=busy;
  toggle.textContent=state?.shared?'停止分享':state?.autoOff?'开启自动分享':'关闭自动分享';
}
async function sync(action='auto'){
  if(!auth())return;
  if(action==='auto'&&!state.shared){
    if(state.autoOff||!cards.some(c=>stat(c).tries))return;
    action='first';
  }
  if(busy){pending=true;return;}
  busy=true;notice='';sharing();persist();
  try{await publish(state,summary(),day(),action);}
  catch(e){notice='同步失败 · '+e.message;}
  finally{
    busy=false;sharing();persist();
    if(pending){pending=false;sync();}
  }
}
function page(title,back){
  stopAudio();
  const head=el('header'),body=el('div',null,'fm-body');
  head.append(back?button('‹ 首页',home):el('strong','背数学'),el('small',title),button('关闭',()=>dialog.close()));
  dialog.replaceChildren(head,body);
  dialog.scrollTop=0;
  return body;
}
const byId=id=>cards.find(c=>c.id===id);
const batch=3;
function home(){
  const root=page('AP CALCULUS BC'),hero=el('div',null,'fm-hero'),t=today();
  const {ready,fresh,upcoming}=plan(cards,state.items,Date.now());
  fresh.sort((a,b)=>Number(b.unit===7)-Number(a.unit===7));
  const misses=cards.filter(c=>stat(c).tries&&!stat(c).streak);
  const resume=state.round;
  const list=(ready.length?ready:fresh).slice(0,batch);
  const title=resume?'接着上次学':ready.length?'复习时间到了':fresh.length?list[0].unit===7?'第 7 单元 · 微分方程':'今天，记一点数学':'这一轮都练过了';
  const detail=resume?(resume.phase==='learn'?'带背':'听写')+' · '+resume.ids.map(byId)[resume.index].group:
    ready.length?'有 '+ready.length+' 题到期，先试着回忆。':fresh.length?'先带背 '+list.length+' 题，再听写。':'下次复习 · '+when(due(stat(upcoming[0])));
  hero.append(el('small','DAVID   /   AP BC · 学到 U7'),el('h2',title),el('p',detail),
    button(resume?'继续学习':ready.length?'开始复习':fresh.length?'开始带背':'自由听写',
      ()=>resume?run():ready.length?start(list,false):fresh.length?start(list):start(upcoming.slice(0,batch),false),'fm-main'));
  const counts=el('div',null,'fm-stats');
  for(const [label,value] of [['今日答对',t.right+' / '+t.tries],['待复习',String(ready.length)],['已掌握',cards.filter(mastered).length+' / '+cards.length]]){
    const item=el('div');item.append(el('strong',value),el('small',label));counts.append(item);
  }
  const schedule=el('details',null,'fm-notes');
  schedule.append(el('summary','复习安排'+(upcoming.length?'　·　下次 '+when(due(stat(upcoming[0]))):'')),
    el('p','首次答对后，隔 10 分钟、1 天、3 天、7 天、14 天、30 天复习。到期答对才延长间隔，写错或看答案后改为 10 分钟。连续独立答对两次计为掌握。时间按北京时间显示。'));
  if(ready.length)schedule.append(button('复习到期题',()=>start(ready.slice(0,batch),false),'fm-main'));
  for(const c of [...ready,...upcoming]){
    const row=button(c.question,()=>start([c],false),'fm-due');
    row.append(el('small',when(due(stat(c)))));schedule.append(row);
  }
  const grid=el('div',null,'fm-grid');
  for(const {unit,title,list:set} of catalog){
    const count=set.filter(mastered).length;
    const b=button('',()=>topic(title,set));
    const words=el('span',units[unit]),pending=set.filter(c=>ready.includes(c)).length;
    words.append(el('small',pending?pending+' 题到期':'掌握 '+count+' / '+set.length));
    b.append(el('i',unit?'U'+unit:'π'),words,el('span','›'));grid.append(b);
  }
  sharing();persist();
  const lessons=el('div',null,'fm-heading');
  lessons.append(el('h3','按单元学习'),button('公式速览',review));
  const shortcuts=el('div',null,'fm-actions');
  if(misses.length)shortcuts.append(button('错题重练 · '+misses.length,()=>start(misses,false)));
  shortcuts.append(button('直接听写',()=>start([...ready,...fresh,...upcoming].slice(0,5),false)));
  const later=el('details',null,'fm-notes');
  later.append(el('summary','还没学到 · 暂不出题'),el('p','U8 积分应用与体积 · U9 参数、极坐标与向量 · U10 无穷级数与泰勒展开。老师表中的这些内容不计入当前进度。'));
  root.append(hero,counts,schedule,shortcuts,lessons,grid,later,el('p','自动分享开启时，Lynn 可在关心面板和「David 的数学手记」看到本机统计。作答内容不会上传。'),toggle,status);
  if(!state.autoOff)root.append(button('重新同步',()=>sync()));
  // A due time may pass while the home screen is open.
  if(upcoming.length){
    const refresh=setInterval(()=>{
      if(!root.isConnected){clearInterval(refresh);return;}
      if(due(stat(upcoming[0]))<=Date.now()&&!schedule.open&&!document.hidden){
        clearInterval(refresh);home();
      }
    },15000);
  }
}
function topic(group,list){
  const root=page('专项练习',true);
  root.append(el('h2',group),el('p','每次最多带背三题，背完一组就听写一组。也可以点一道题单独练。'),
    button('带背这一组',()=>start(list),'fm-main'),button('直接听写',()=>start(list,false)));
  for(const group of new Set(list.map(c=>c.group))){
    const part=list.filter(c=>c.group===group);
    const heading=el('div',null,'fm-heading');
    heading.append(el('h3',group),button('练这 '+part.length+' 题',()=>start(part)));
    root.append(heading);
    for(const c of part){
    const b=button(c.question,()=>start([c]),'fm-due');
    b.append(el('small',stat(c).tries?when(due(stat(c)))+' 复习':'未练习'));root.append(b);
    }
  }
}
function start(list,learn=true){
  if(state.round&&!confirm('开始新一轮？已作答的进度会保留。'))return;
  const ids=list.map(c=>c.id);
  state.round={ids:learn?ids.slice(0,batch):ids,rest:learn?ids.slice(batch):[],index:0,
    phase:learn?'learn':'dictate',right:0,retry:[]};
  run();
}
function run(){
  const r=state.round,c=byId(r.ids[r.index]);
  const learn=r.phase==='learn';
  const root=page((learn?'带背':'听写')+'　'+(r.index+1)+' / '+r.ids.length,true);
  root.classList.add('fm-session');
  const meter=el('progress');
  meter.max=r.ids.length;meter.value=r.index+1;
  meter.setAttribute('aria-label','本组进度');
  root.append(meter,el('small',c.group+'　·　'+source(c)));
  persist();
  if(!learn){dictate(root,c,r);return;}
  const paper=el('div',null,'fm-paper'),answer=el('h2',c.answer),cue=el('p',hint(c));
  const recall=button('遮住答案，试着背',()=>{
    const hide=!answer.hidden;
    answer.hidden=cue.hidden=hide;
    recall.textContent=hide?'对照答案':'遮住答案，试着背';
    lead.textContent=hide?'想一想，刚才的式子怎么写？':'记住这一点';
  });
  const lead=el('strong','记住这一点');
  paper.append(el('h3',c.question),answer,lead,cue,recall);
  const last=r.index===r.ids.length-1;
  const forward=button(last?'背好了，开始听写':'记住了，下一题',()=>{
    if(last){
      r.phase='dictate';r.index=0;
      for(let i=r.ids.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [r.ids[i],r.ids[j]]=[r.ids[j],r.ids[i]];
      }
    }else r.index++;
    run();
  },'fm-main');
  root.append(paper,forward);
  if(r.index)root.append(button('上一题',()=>{r.index--;run();}));
  root.append(el('p',last?(state.silent?'接下来静音看题，自己写出答案。':'接下来用英语读题，你来写答案。可以重听或看题。'):'这一组背完后，再打乱顺序听写。'));
}
function review(){
  const root=page('公式速览',true);
  root.append(el('p','点开一个知识点复习。看公式不会改变掌握进度。'));
  for(const {title,list:unitCards} of catalog){
    root.append(el('h3',title));
    for(const group of new Set(unitCards.map(c=>c.group))){
    const list=unitCards.filter(c=>c.group===group),section=el('details',null,'fm-notes');
    section.append(el('summary',group+'　·　'+list.length+' 题'));
    for(const card of list){
      const row=el('div');
      row.append(el('small',card.question),el('strong',card.answer),el('small',hint(card)+' · '+source(card)));
      if(card.id==='dc')row.append(el('small','也等于 1 − 2sin²x 或 2cos²x − 1'));
      section.append(row);
    }
    section.append(button('默写这一组',()=>start(list,false),'fm-main'));
    root.append(section);
    }
  }
}
function keyboard(root,input){
  const pad=el('div',null,'fm-pad'),edit=el('details'),extra=el('input');
  function render(){
    pad.replaceChildren();
    for(const k of state.keys){
      const b=button(k,()=>{
        if(input.value.length-input.selectionEnd+input.selectionStart+k.length>input.maxLength)return;
        input.setRangeText(k,input.selectionStart,input.selectionEnd,'end');
        input.focus();
      });
      b.onmousedown=e=>e.preventDefault();
      pad.append(b);
    }
  }
  extra.value=state.keys.join(' ');extra.maxLength=180;
  extra.setAttribute('aria-label','用空格分隔符号');
  edit.append(el('summary','自定义符号键'),el('p','用空格分隔，最多 24 个键。删掉不常用的，或加上 √(、x² 等组合。'),extra,
    button('保存按键',()=>{
      const keys=[...new Set(extra.value.trim().split(/\s+/))];
      if(!keys[0]||keys.length>24||keys.some(k=>k.length>12)){extra.setCustomValidity('请设置 1–24 个键，每键最多 12 个字符');extra.reportValidity();return;}
      state.keys=keys;render();persist();edit.open=false;
    }),button('恢复默认',()=>{state.keys=[...defaults];extra.value=defaults.join(' ');render();persist();edit.open=false;}));
  extra.oninput=()=>extra.setCustomValidity('');
  render();root.append(pad,edit);
}
function dictate(root,card,r){
  const input=el('input'),feedback=el('div',null,'fm-result'),actions=el('div',null,'fm-actions');
  feedback.role='status';input.maxLength=128;input.spellcheck=false;input.autocapitalize='off';input.autocomplete='off';
  input.placeholder='写下答案';input.setAttribute('aria-label','默写答案');
  const prompt=el('h2',card.question),audio=el('div',null,'fm-audio'),note=el('small');
  const show=button('看题',()=>{prompt.hidden=!prompt.hidden;show.textContent=prompt.hidden?'看题':'隐藏题目';});
  function play(){
    note.textContent='';
    speak(card,()=>{prompt.hidden=false;show.textContent='隐藏题目';note.textContent='暂时无法朗读，可以看题默写。';});
  }
  const mode=button('',()=>{
    state.silent=!state.silent;persist();configure();
  });
  function configure(){
    stopAudio();note.textContent='';
    prompt.hidden=!state.silent;show.hidden=!!state.silent;show.textContent='看题';
    mode.textContent=state.silent?'开启听写':'静音看题';
    repeat.hidden=!!state.silent;
    if(!state.silent)play();
  }
  const repeat=button('▶ 重听',play);
  audio.append(repeat,show,mode);
  root.append(audio,note,prompt,input);
  configure();keyboard(root,input);
  root.append(feedback,actions,status);
  let graded=false;
  function grade(reveal){
    if(graded||!auth())return;
    if(!reveal&&!input.value.trim()){input.focus();feedback.textContent='先写下答案，再核对。';return;}
    graded=true;input.readOnly=true;
    stopAudio();audio.remove();note.remove();prompt.hidden=false;
    root.querySelectorAll('.fm-pad,details').forEach(n=>n.remove());
    const ok=!reveal&&matches(card,input.value);
    state.items[card.id]=gradeItem(stat(card),ok,Date.now());
    state.today=today();state.today.tries++;
    if(ok){r.right++;state.today.right++;}else r.retry.push(card.id);
    const last=++r.index===r.ids.length;
    if(last)state.round=null;
    persist();sync();
    feedback.replaceChildren(el('strong',ok?'答对了':reveal?'再记一遍':'对照一下参考式'),el('h3',card.answer));
    if(!ok){
      feedback.append(el('p',hint(card)));
      if(card.aliases.length)feedback.append(el('p','也接受 '+card.aliases.join(' 或 ')));
    }
    feedback.append(el('small','下次复习 · '+when(due(stat(card)))));
    const advance=button(last?'查看本轮结果':'下一题 →',last?()=>finish(r):run,'fm-main');
    actions.replaceChildren(advance);advance.focus();
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();grade(false);}};
  actions.append(button('核对答案',()=>grade(false),'fm-main'),button('不会，查看答案',()=>grade(true)));
  if(matchMedia('(pointer:fine)').matches)input.focus();
}
function finish(r){
  const root=page('本轮小结',true),hero=el('div',null,'fm-hero');
  hero.append(el('small','听写完成'),el('h2','答对 '+r.right+' / '+r.ids.length),
    el('p',r.retry.length?'没记牢的题，10 分钟后再复习。':'下一次复习已排好。'));
  root.append(hero);
  if(r.retry.length)root.append(button('带我再背错题',()=>start(r.retry.map(byId)),'fm-main'));
  if(r.rest.length)root.append(button('继续下一组',()=>start(r.rest.map(byId)),'fm-main'));
  root.append(button('回首页',home),el('h3','下次复习'));
  for(const id of r.ids){
    const c=byId(id),row=el('div',null,'fm-due');
    row.append(el('span',c.question),el('small',when(due(stat(c)))));root.append(row);
  }
  root.append(status);
}
export function prepareMath(checked){
  if(!checked()||dialog.open)return;
  auth=checked;
  if(!busy){
    try{state=JSON.parse(localStorage.getItem(storage));}catch{}
    state||={keys:[...defaults],items:{},today:{},shared:0};
  }
  sync();
}
window.addEventListener('online',()=>{
  if(!busy&&auth?.()&&!state.autoOff){
    if(dialog.open)sync();
    else prepareMath(auth);
  }
});
export function openMath(checked){
  if(!checked()||dialog.open)return;
  prepareMath(checked);
  document.body.append(dialog);home();dialog.showModal();
  const timer=setInterval(()=>{if(!auth())dialog.close();},500);
  dialog.onclose=()=>{stopAudio();clearInterval(timer);dialog.remove();dialog.replaceChildren();};
}
