import {plan,due,when} from './schedule.js';
import {hint} from './coach.js?v=math69';
import {byParts,partsWork,problem} from './paper.js?v=swell91';
import {units} from './ap7.js';
import {cards,daily,specials} from './daily-formulas.js';
import {formula,answerFormula,templates} from './notation.js?v=swell91';
import {matches,rightSide,readableFormula} from './check.js?v=math80';
import {attempt,stamp} from './progress.js';
import {defaults,prepareMath} from './transfer.js?v=flow86';
export {prepareMath}; // Also support a cached Care entry importing this module directly.
const day=()=>stamp(Date.now());
const order=[7,1,2,3,4,5,6,0];
const catalog=order.map(unit=>({
  unit,title:(unit?'U'+unit+' · ':'')+units[unit],
  list:cards.filter(c=>c.unit===unit)
}));
const source=c=>c===byParts?'独立加练':(c.voice?'老师公式表':'原笔记')+'第 '+c.page+' 页';
const oldLayout='1 + x ² − ( ) / ^ √ sin cos tan sec csc cot ln π 2 ′';
const dialog=document.createElement('dialog');
dialog.className='formula';
dialog.setAttribute('aria-label','背数学');
let state,book;
function el(tag,label,cls){
  const n=document.createElement(tag);
  if(label)n.textContent=label;
  if(cls)n.className=cls;
  return n;
}
function button(label,run,cls){
  const b=el('button',label,cls);b.type='button';b.onclick=run;return b;
}
const stat=c=>state.items[c.id]||{};
const mastered=c=>stat(c).streak>=2;
const today=()=>state.today.date===day()?state.today:{date:day(),tries:0,right:0};
const syncBar=el('section',null,'fm-sync'),label=el('div'),saveTitle=el('strong'),saveDetail=el('small');
const retry=button('重新同步',()=>book.sync());
const enable=button('开启跨设备同步',()=>book.enable());
const toggle=button('',()=>book.toggle()),shareStatus=el('small');
const retryShare=button('重试更新统计',()=>book.sync());
const status=el('small',null,'fm-saved');
status.role=label.role=shareStatus.role='status';
label.append(saveTitle,saveDetail);syncBar.append(label,enable,retry);
syncBar.setAttribute('aria-label','我的数学进度');
function showStatus(refresh=false){
  const {local,problem,busy,merge,shareProblem,blocked,conflict}=book.view;
  const linked=!!state.link,queued=state.link?.queue.length>0;
  const warn=!!(local||problem);
  const headline=local?'请留在当前页面':conflict?'两份进度需要合并':problem?(queued?'待同步 · 进度已存本机':'暂未连上进度服务'):
    busy?(queued?'正在保存进度':'正在核对进度'):merge?'两台设备各有练习记录':
    linked?'我的进度已同步':'我的进度在本机';
  const detail=local||problem||(merge?'保留已有答题记录，续练位置以云端为准。':
    linked?'复习时间和学习位置会跟着你，答案不上传。':'开启后可以换设备接着练，只同步进度，不上传答案。');
  if(saveTitle.textContent!==headline)saveTitle.textContent=headline;
  if(saveDetail.textContent!==detail)saveDetail.textContent=detail;
  syncBar.classList.toggle('fm-warn',warn);
  const combine=(merge||conflict)&&!local;
  enable.hidden=!combine&&(linked||warn);retry.hidden=!enable.hidden;
  enable.textContent=combine?'合并本机进度':'开启跨设备同步';
  enable.disabled=retry.disabled=toggle.disabled=retryShare.disabled=busy;
  toggle.hidden=blocked;
  retryShare.hidden=!shareProblem||state.autoOff||merge||blocked;
  toggle.textContent=state.stopPending?'重试停止分享':state.shared?'停止分享':state.autoOff?'开启自动分享':'关闭自动分享';
  shareStatus.textContent=shareProblem||(state.stopPending?'等待联网后停止分享。':state.autoOff?'没有自动分享统计。':
    state.shared?'Lynn 只能看到练习次数与掌握总数。':'首次练习后自动向 Lynn 分享统计。');
  status.textContent=local||((problem?headline+' · '+problem:busy?'':headline)+(shareProblem?'　'+shareProblem:''));
  // Never rebuild the editor or discard an answer when a request completes.
  if(refresh&&dialog.open&&syncBar.isConnected){
    const focused=document.activeElement,fromSync=syncBar.contains(focused);
    home();
    if(fromSync&&focused.isConnected&&!focused.hidden&&!focused.disabled)focused.focus();
  }
}
// Never place editor input in the notebook or its cross-device queue.
// The extra integral remains in memory only.
const sheets=new Map();
let homeTimer,onHome,draftKey;
function forgetDraft(){
  try{if(draftKey)sessionStorage.removeItem(draftKey);}catch{}
}
function readDraft(key){
  if(!draftKey||!book.auth())return;
  try{
    const saved=JSON.parse(sessionStorage.getItem(draftKey)),d=saved?.draft;
    const valid=a=>Array.isArray(a)&&typeof a[0]==='string'&&a[0].length<=128&&
      Number.isInteger(a[1])&&Number.isInteger(a[2])&&a[1]>=0&&a[2]>=a[1]&&a[2]<=a[0].length&&
      ['none','forward','backward'].includes(a[3]);
    if(saved?.key===key&&valid(d?.original)&&(!d.top||(valid(d.top)&&valid(d.bottom))))return d;
    if(saved)forgetDraft();
  }catch{forgetDraft();}
}
function sheet(card,r){
  const slot=r?'round':'extra';
  const key=JSON.stringify([card.id,r?.phase,r?.index,r?.ids,r?.rest,stat(card).tries,stat(card).last]);
  if(sheets.get(slot)?.key!==key)sheets.set(slot,{key});
  return sheets.get(slot);
}
function page(title,back){
  clearInterval(homeTimer);
  const head=el('header'),body=el('div',null,'fm-body'),step=el('small',title);
  onHome=null;
  head.append(back?button('‹ 首页',()=>{onHome?.();home();}):el('strong','背数学'),step,button('关闭',()=>dialog.close()));
  dialog.replaceChildren(head,body);
  dialog.scrollTop=0;
  if(back){step.tabIndex=-1;step.focus({preventScroll:true});}
  return body;
}
const byId=id=>cards.find(c=>c.id===id);
const batch=3;
function home(){
  const root=page('AP CALCULUS BC'),hero=el('div',null,'fm-hero'),t=today();
  const {ready,fresh,upcoming}=plan(cards,state.items,Date.now());
  const misses=cards.filter(c=>stat(c).tries&&!stat(c).streak);
  const resume=state.round,limit=state.dailyLimit===1?1:2;
  const task=daily(state.items,limit,Date.now());
  const reviewFirst=task.review.length>0;
  const dueNow=!reviewFirst&&!task.fresh.length&&ready.length>0;
  const list=reviewFirst?task.review:dueNow?ready.slice(0,batch):task.fresh;
  const pair=list[0]?.pair;
  const title=resume?'Continue':dueNow?'Ready for review':reviewFirst?(task.catchUp?'Catch up':'Yesterday’s review'):!list.length?'All done for today':pair?.en||'Today’s formulas';
  const detail=resume?'继续上次的'+(resume.phase==='learn'?'带背':'默写')+' · '+byId(resume.ids[resume.index]).group:
    dueNow?'今天的新公式学完了，另有 '+ready.length+' 条到了复习时间。':
    reviewFirst?(task.catchUp?'补背之前漏掉的 ':'先默写昨天新学的 ')+list.length+' 条，再学今天的。':
    list.length?'今天新学 '+list.length+' 条 · 先看公式，再凭记忆写出答案。':'今天的任务完成了。明天先复习，再学新的。';
  hero.append(el('small','DAVID   /   DAILY RECALL'),el('h2',title),el('p',detail));
  if(resume||list.length)hero.append(button(resume?'继续学习':dueNow?'复习到期题':reviewFirst?(task.catchUp?'补一次复习':'复习昨天'):'开始带背',
    ()=>resume?run():start(list,!reviewFirst&&!dueNow),'fm-main'));
  const picks=el('div',null,'fm-actions fm-pace');
  for(const n of [1,2]){
    const opt=button('每天 '+n+' 条',()=>{state.dailyLimit=n;book.changed('pace');home();},limit===n?'fm-main':'');
    opt.setAttribute('aria-pressed',String(limit===n));picks.append(opt);
  }
  const priority=button('Special derivatives & integrals · '+specials.filter(mastered).length+'\u00a0/\u00a0'+specials.length,
    ()=>topic('特殊导数与积分',specials),'fm-special');
  const counts=el('div',null,'fm-stats');
  for(const [label,value] of [['今日答对',t.right+' / '+t.tries],['待复习',String(ready.length)],['已掌握',cards.filter(mastered).length+' / '+cards.length]]){
    const item=el('div');item.append(el('strong',value),el('small',label));counts.append(item);
  }
  const schedule=el('details',null,'fm-notes');
  schedule.append(el('summary','复习安排'+(upcoming.length?'　·　下次 '+when(due(stat(upcoming[0]))):'')),
    el('p','每天先复习前一天新学的公式。其他旧题可在这里加练。首次答对后，隔 10 分钟、1 天、3 天、7 天、14 天、30 天复习。到期答对才延长间隔，写错或看答案后改为 10 分钟。连续独立答对两次计为掌握。时间按北京时间显示。'));
  if(ready.length)schedule.append(button('复习到期题',()=>start(ready.slice(0,batch),false),'fm-main'));
  for(const c of [...ready,...upcoming]){
    const row=promptButton(c,()=>start([c],false));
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
  showStatus();
  const lessons=el('div',null,'fm-heading');
  lessons.append(el('h3','按单元学习'),button('公式速览',review));
  const shortcuts=el('div',null,'fm-actions');
  if(misses.length)shortcuts.append(button('错题重练 · '+misses.length,()=>start(misses,false)));
  shortcuts.append(button('自由默写',()=>start([...new Set([...task.review,...ready,...task.fresh,...fresh,...upcoming])].slice(0,5),false)));
  const later=el('details',null,'fm-notes');
  later.append(el('summary','还没学到 · 暂不出题'),el('p','U8 积分应用与体积 · U9 参数、极坐标与向量 · U10 无穷级数与泰勒展开。老师表中的这些内容不计入当前进度。'));
  const sharePanel=el('section',null,'fm-share');
  sharePanel.append(el('h3','分享给 Lynn'),el('p','只在关心面板和数学手记显示统计。停止分享不影响自己换设备续练。'),shareStatus,toggle,retryShare);
  root.append(hero,picks,priority,quickPractice(),counts,schedule,shortcuts,lessons,grid,later,syncBar,sharePanel);
  if(syncBar.classList.contains('fm-warn')||book.view.merge)hero.after(syncBar);
  const primary=hero.querySelector('button')||priority;
  primary.autofocus=true;
  if(dialog.open)primary.focus({preventScroll:true});
  // A due time may pass while the home screen is open.
  {
    homeTimer=setInterval(()=>{
      if(!root.isConnected){clearInterval(homeTimer);return;}
      if((t.date!==day()||(upcoming.length&&due(stat(upcoming[0]))<=Date.now()))&&!schedule.open&&!later.open&&!document.hidden){
        clearInterval(homeTimer);home();
      }
    },15000);
  }
}
function quickPractice(){
  const b=button('',practiceByParts,'fm-extra');
  const copy=el('span','分部积分');
  copy.append(el('small','加练 · 不计进度'));
  b.append(copy,problem(byParts).face(),el('span','试写 →'));
  b.setAttribute('aria-label','加练：∫ arcsin(x) dx，不计进度');
  return b;
}
function promptButton(c,run){
  const p=problem(c),b=button('',run,'fm-due');
  b.setAttribute('aria-label',c.question);
  const text=el('span',null,'fm-brief');
  if(p.face&&/^(?:∫|d\/dx|lim\s*\()/.test(c.question))text.append(p.face());
  else text.textContent=c.question;
  b.append(text);
  return b;
}
function topic(group,list){
  const root=page('专项练习',true);
  root.append(el('h2',group),el('p','点题目直接默写，或选「带背」先看公式。每次带背最多三题。'));
  const both=el('div',null,'fm-actions');
  both.append(button('带背这一组',()=>start(list),'fm-main'),button('直接默写',()=>start(list,false)));
  root.append(both);
  if(list===specials||list.some(c=>c.id==='bc-parts'))root.append(quickPractice());
  for(const section of new Set(list.map(c=>c.group))){
    const part=list.filter(c=>c.group===section);
    const heading=el('div',null,'fm-heading');
    heading.append(el('h3',section),button('练这 '+part.length+' 题',()=>start(part)));
    root.append(heading);
    for(const c of part){
      const line=el('div',null,'fm-choose');
      const b=promptButton(c,()=>start([c],false));
      b.append(el('small',stat(c).tries?when(due(stat(c)))+' 复习':'默写'));
      const learn=button('带背',()=>start([c]));
      learn.setAttribute('aria-label','带背：'+c.question);
      line.append(b,learn);root.append(line);
    }
  }
}
function round(ids,learn=true){
  return {ids:learn?ids.slice(0,batch):ids,rest:learn?ids.slice(batch):[],index:0,
    phase:learn?'learn':'dictate',right:0,retry:[]};
}
function start(list,learn=true){
  if(state.round&&!confirm('开始新一轮？已作答的进度会保留。'))return;
  forgetDraft();sheets.delete('round');
  state.round=round(list.map(c=>c.id),learn);
  book.changed('move');run();
}
function bilingual(p,onTranslate,notes){
  const block=el('div',null,'fm-prompt'),en=el('h3',p.title),zh=el('p',p.zh);
  en.lang='en';zh.hidden=true;
  const translate=button('查看中文',()=>{
    zh.hidden=!zh.hidden;
    if(notes)notes.translated=!zh.hidden;
    translate.textContent=zh.hidden?'查看中文':'收起中文';
    translate.setAttribute('aria-expanded',String(!zh.hidden));onTranslate?.(!zh.hidden);
  });
  translate.setAttribute('aria-expanded','false');
  block.append(en,translate,zh);
  if(notes?.translated)translate.click();
  return block;
}
function equation(p,right){
  const line=el('div',null,'fm-equation');
  if(p.face){
    const left=el('div',null,'fm-left');
    left.append(p.face(),el('span',p.sign,'fm-equals'));
    line.append(left);
  }
  line.append(right);
  return line;
}
function sample(c){
  const answer=el('div',null,'fm-solution');
  answer.append(problem(c).face?formula(c.answer):el('strong',c.answer));
  return answer;
}
function run(){
  if(!state.round)return home();
  const r=state.round,c=byId(r.ids[r.index]);
  const learn=r.phase==='learn';
  const root=page((learn?'带背':'看题默写')+'　'+(r.index+1)+' / '+r.ids.length,true);
  root.classList.add('fm-session');
  const meter=el('progress');
  meter.max=r.ids.length;meter.value=r.index+1;
  meter.setAttribute('aria-label','本组进度');
  const entry=learn?root:el('div',null,'fm-entry');
  entry.append(meter,el('small',c.group+'　·　'+source(c)));
  if(!learn){root.append(entry);dictate(root,entry,c,r);return;}
  const p=problem(c),paper=el('div',null,'fm-paper'),answer=sample(c),notes=sheet(c,r);
  const cue=el('p',hint(c)),lead=el('strong',c.pair?'Memory cue':'记住这一点');
  const recall=button('遮住答案，试着背',()=>{
    const hide=!answer.hidden;
    answer.hidden=cue.hidden=notes.hidden=hide;blank.hidden=!hide;
    recall.textContent=hide?'对照答案':'遮住答案，试着背';
    recall.setAttribute('aria-expanded',String(!hide));
    lead.textContent=hide?'试着回忆，再对照答案。':c.pair?'Memory cue':'记住这一点';
  });
  recall.setAttribute('aria-expanded','true');
  const blank=el('span','?','fm-blank');blank.hidden=true;
  const left=equation(p,answer);left.append(blank);
  const memory=()=>c.pair?c.pair.cue+(p.constant?' Add + C.':''):hint(c);
  cue.textContent=memory();
  paper.append(bilingual(p,translated=>{
    if(c.pair)cue.textContent=translated?c.pair.tip:memory();
  },notes),left,lead,cue,recall);
  if(notes.hidden)recall.click();
  const last=r.index===r.ids.length-1;
  const forward=button(last?'背好了，开始默写':'记住了，下一题',()=>{
    if(last){
      r.phase='dictate';r.index=0;
      for(let i=r.ids.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [r.ids[i],r.ids[j]]=[r.ids[j],r.ids[i]];
      }
    }else r.index++;
    state.round=r;book.changed('move');run();
  },'fm-main');
  root.append(paper,forward);
  if(r.index)root.append(button('上一题',()=>{r.index--;state.round=r;book.changed('move');run();}));
  root.append(el('p',last?'接下来看左边的题，写出答案。':'这组背完后，打乱顺序再默写。'));
  root.append(status);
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
      const p=problem(card);
      row.append(bilingual(p),equation(p,sample(card)),el('small',hint(card)+' · '+source(card)));
      if(card.id==='dc')row.append(el('small','也等于 1 − 2sin²x 或 2cos²x − 1'));
      section.append(row);
    }
    section.append(button('默写这一组',()=>start(list,false),'fm-main'));
    root.append(section);
    }
  }
}
function keyboard(root,editor){
  const pad=el('div',null,'fm-pad'),edit=el('details'),extra=el('input');
  // Old stock layouts duplicate the template keys and leave out C and arc.
  // Change the displayed defaults only, not saved or user-defined layouts.
  let layout=state.keys.join(' ')===oldLayout?defaults:state.keys;
  function render(){
    pad.replaceChildren();
    for(const k of layout){
      const b=button(k,()=>{
        if(k==='/'&&!editor.field().closest('.fm-stack'))return editor.fraction();
        editor.write(k);
      });
      b.onmousedown=e=>e.preventDefault();
      pad.append(b);
    }
  }
  extra.value=layout.join(' ');extra.maxLength=180;
  extra.setAttribute('aria-label','用空格分隔符号');
  edit.append(el('summary','自定义符号键'),el('p','用空格分隔，最多 24 个键。删掉不常用的，或加上 √(、x² 等组合。'),extra,
    button('保存按键',()=>{
      const keys=[...new Set(extra.value.trim().split(/\s+/))];
      if(!keys[0]||keys.length>24||keys.some(k=>k.length>12)){extra.setCustomValidity('请设置 1–24 个键，每键最多 12 个字符');extra.reportValidity();return;}
      state.keys=layout=keys;render();book.save();edit.open=false;
    }),button('恢复默认',()=>{state.keys=layout=[...defaults];extra.value=defaults.join(' ');render();book.save();edit.open=false;}));
  extra.oninput=()=>extra.setCustomValidity('');
  render();root.append(pad,edit);
}
// Standalone practice never replaces a resumable round or enters the sync queue.
function practiceByParts(){
  const root=page('看题默写',true),entry=el('div',null,'fm-entry');
  root.classList.add('fm-session');
  entry.append(el('small','分部积分 · 加练不计进度'));
  root.append(entry);dictate(root,entry,byParts,null);
}
function explainParts(){
  const box=el('div',null,'fm-steps'),[split,integrated]=partsWork();
  box.append(el('strong','为什么是加号？'),
    el('p','① 分部积分。令 u = arcsin(x)，dv = dx，先写出 uv，再减去剩下的积分。'),
    split,el('p','② 第二个积分换元，令 t = 1 − x²，此时 dt = −2x dx。'),integrated,
    el('p','因此剩下的积分是负的根号。减去负数变成加，最后补上 + C。'));
  return box;
}
// Only follow an edit or a keyboard resize, not a user scrolling to other keys.
let pendingFrame;
function revealEditor(){
  if(pendingFrame)return;
  pendingFrame=requestAnimationFrame(()=>{
    pendingFrame=null;
    const field=document.activeElement;
    if(!dialog.open||!field?.matches('.fm-writing input')||!dialog.contains(field))return;
    const top=dialog.querySelector('header').getBoundingClientRect().bottom+3;
    const bottom=dialog.getBoundingClientRect().bottom-3;
    let box=(field.closest('.fm-stack')||field).getBoundingClientRect();
    if(box.height>bottom-top)box=field.getBoundingClientRect();
    // Keep the first key row reachable too, but never at the expense of the caret.
    const key=dialog.querySelector('.fm-pad button')?.getBoundingClientRect();
    const end=key&&key.bottom-box.top<=bottom-top?Math.max(box.bottom,key.bottom):box.bottom;
    const tools=dialog.querySelector('.fm-templates')?.getBoundingClientRect();
    const start=tools&&end-tools.top<=bottom-top?Math.min(tools.top,box.top):box.top;
    if(start<top)dialog.scrollTop+=Math.floor(start-top);
    else if(end>bottom)dialog.scrollTop+=Math.ceil(end-bottom);
  });
}
function fitEditor(){
  if(!dialog.open||!dialog.querySelector('.fm-writing'))return;
  const v=window.visualViewport;
  // Some keyboards shrink only the visual viewport. Leave pinch zoom alone.
  const raised=v&&v.scale===1&&v.height<innerHeight-1;
  dialog.classList.toggle('fm-raised',!!raised);
  if(raised){
    dialog.style.setProperty('--fm-height',v.height+'px');
    dialog.style.setProperty('--fm-top',v.offsetTop+'px');
  }
  if(!v||v.scale===1)revealEditor();
}
// WebKit can report the new viewport a frame before the dialog actually shrinks.
// Follow the settled box as well; scrolling within it does not resize the box.
const editorSize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(dialog.open&&(!window.visualViewport||window.visualViewport.scale===1))revealEditor();
}):null;
window.addEventListener('resize',fitEditor);
window.visualViewport?.addEventListener('resize',fitEditor);
window.visualViewport?.addEventListener('scroll',fitEditor);
function dictate(root,entry,card,r){
  const input=el('input'),feedback=el('div',null,'fm-result'),actions=el('div',null,'fm-actions');
  feedback.role='status';input.size=1;input.maxLength=128;input.spellcheck=false;input.autocapitalize='off';input.autocomplete='off';
  input.setAttribute('aria-label','默写答案');
  input.setAttribute('autocorrect','off');input.enterKeyHint='done';
  feedback.id='fm-feedback';input.setAttribute('aria-describedby',feedback.id);
  const notes=sheet(card,r);
  const p=problem(card),task=el('div',null,'fm-task'),prompt=bilingual(p,null,notes);
  const preview=el('div',null,'fm-preview'),writing=el('div',null,'fm-writing');
  const editor=templates(input,button,preview,value=>rightSide(card,value)??value,
    ()=>warn('分数合并后超过 '+input.maxLength+' 个字符，请先精简。'));
  function remember(){
    if(onHome!==remember||!book.auth())return;
    notes.draft=editor.capture();
    if(!r||!draftKey)return;
    if(!input.value&&!notes.draft.top){forgetDraft();return;}
    try{sessionStorage.setItem(draftKey,JSON.stringify({key:notes.key,draft:notes.draft}));}
    catch{forgetDraft();}
  }
  onHome=remember;
  input.placeholder=p.face?'写下答案':'输入中文或英文';
  prompt.querySelector('h3').id='fm-instruction';
  input.setAttribute('aria-describedby','fm-instruction fm-feedback');
  if(p.face)writing.append(preview);
  writing.append(input);
  writing.addEventListener('focusin',revealEditor);
  writing.addEventListener('input',revealEditor);
  // “跳出” can move only the selection, without a focus or input event.
  editor.bar.addEventListener('click',revealEditor);
  prompt.querySelector('button').onmousedown=e=>{
    if(writing.contains(document.activeElement))e.preventDefault();
  };
  const line=equation(p,writing);
  task.append(prompt,line);entry.append(task,feedback);
  input.addEventListener('input',()=>{feedback.textContent='';});
  root.append(actions);
  if(p.face){root.append(editor.bar);keyboard(root,editor);}
  if(r)root.append(status);
  if(r&&!notes.draft)notes.draft=readDraft(notes.key);
  if(notes.draft)editor.resume(notes.draft);
  if(r)input.addEventListener('input',remember);
  function warn(message){
    feedback.textContent=message;
    feedback.scrollIntoView({block:'nearest'});
  }
  function incomplete(){
    const value=input.value.trim();
    if(!value){input.focus();warn('先写下答案，再核对。');return true;}
    if(value.length>input.maxLength){warn('公式过长，请精简后再核对。');return true;}
    if(!p.face)return false;
    if(/\(\s*\)/.test(value)){
      if(input.hidden)editor.focusBlank();
      else{
        const pos=input.value.search(/\(\s*\)/)+1;input.focus();input.setSelectionRange(pos,pos);
      }
      warn('括号里还是空的，请填完再核对。');return true;
    }
    if(value.includes('□')){
      editor.focusBlank();
      const part=editor.field();
      warn(part!==input&&!part.value.trim()?'还差'+part.placeholder+'，填好再核对。':'还有空格没填，请填完再核对。');
      return true;
    }
    const rhs=rightSide(card,value);
    if(rhs==null){warn('题目已写在左边，只写右边的答案就好。这次不计错。');return true;}
    for(const part of preview.querySelectorAll('.fm-stack input')){
      if(/[+−\-*/÷×^√=]$/.test(part.value.trim())){
        part.focus();warn(part.placeholder+'还没写完，补全后再核对。');return true;
      }
    }
    const delimiters=[];
    for(const ch of value.normalize('NFKC')){
      const open={')':'(',']':'[','}':'{'}[ch];
      if(open&&delimiters.pop()!==open){delimiters.push('!');break;}
      if('([{'.includes(ch))delimiters.push(ch);
    }
    if(delimiters.length||/[+−\-*/÷×^√=]$/.test(value)){
      editor.field().focus();
      warn(delimiters.length?'括号还没配对，补好再核对。':'式子还没写完，补全后再核对。');
      return true;
    }
    return false;
  }
  let graded=false;
  function grade(reveal){
    if(graded||!book.auth()||(!reveal&&incomplete()))return;
    const answer=rightSide(card,input.value)??input.value;
    const ok=!reveal&&matches(card,input.value);
    if(!reveal&&!ok&&p.face&&!readableFormula(answer)){
      editor.field().focus();
      warn('还没读懂这个写法。检查括号和运算符，或用下面的公式键。这次不计错。');return;
    }
    if(!ok&&!reveal&&p.constant&&/\+\s*k\s*$/i.test(answer)&&matches(card,answer.replace(/k\s*$/i,'C'))){
      editor.field().focus();warn('常数也可以写 K。为了和公式表一致，请换成 + C，这次不计错。');return;
    }
    if(!ok&&!reveal&&p.constant&&matches(card,input.value+'+C')){
      editor.field().focus();
      warn('还差积分常数。补上 + C 再核对，这次不计错。');return;
    }
    graded=true;onHome=null;
    if(r)forgetDraft();
    sheets.delete(r?'round':'extra');
    line.remove();editor.bar.remove();
    root.querySelectorAll('.fm-pad,details').forEach(n=>n.remove());
    const compare=el('div',null,'fm-compare');
    const key=el('div',null,'fm-key');
    key.append(el('small',ok?'答对了 · 你的答案':'参考答案'),
      equation(p,p.face?answerFormula(ok?answer:card.answer):el('strong',ok?answer:card.answer)));
    compare.append(key);
    if(!reveal&&!ok){
      const mine=el('div',null,'fm-mine');
      mine.append(el('small','你的答案'),p.face?answerFormula(answer):el('strong',answer));compare.append(mine);
    }
    feedback.replaceChildren(compare);
    if(!r){
      if(!ok&&!reveal&&matches(byId('iasin'),input.value))
        feedback.append(el('p','这是 1/√(1−x²) 的原函数。这一题要对反正弦本身积分。'));
      feedback.append(explainParts());
      actions.replaceChildren(button('再写一次',practiceByParts,'fm-main'),button('回首页',home));
      dialog.scrollTop=0;actions.firstChild.focus({preventScroll:true});return;
    }
    const now=Date.now();
    attempt(state,card.id,ok,now);
    if(ok)r.right++;else r.retry.push(card.id);
    const last=++r.index===r.ids.length;
    // Persist the next group before showing feedback, not just in the result button.
    state.round=last?(r.rest.length?round(r.rest):null):r;
    book.changed('grade',{card:card.id,correct:ok,at:now});
    if(!ok){
      const parts=answer.split(/[÷/]/);
      const grouped=parts.length===2&&/[+−-]/.test(parts[1])&&parts[0]+'/('+parts[1]+')';
      const near=grouped&&matches(card,grouped);
      if(!reveal&&near){
        feedback.append(el('strong','分母少了括号'),el('p','横线外的项不属于分母。把整个 '+parts[1]+' 放在横线下，或输入 '+grouped+'。'));
      }else feedback.append(el('p',hint(card)));
      if(!p.face&&card.aliases.length)feedback.append(el('p','也接受 '+card.aliases.join(' 或 ')));
    }
    feedback.append(el('small','下次复习 · '+when(due(stat(card)))));
    const advance=button(last?'查看本轮结果':'下一题 →',last?()=>finish(r):run,'fm-main');
    actions.replaceChildren(advance);
    dialog.scrollTop=0;advance.focus({preventScroll:true});
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat)grade(false);}};
  actions.append(button('核对答案',()=>grade(false),'fm-main'),button('看答案',()=>grade(true)));
  fitEditor();
  if(matchMedia('(pointer:fine)').matches)editor.field().focus({preventScroll:true});
  else{
    // Let touch users read first. A hardware keyboard can type from the step heading.
    dialog.querySelector('header small').onkeydown=e=>{
      if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&e.keyCode!==229)
        editor.field().focus({preventScroll:true});
    };
  }
}
function finish(r){
  const root=page('本轮小结',true),hero=el('div',null,'fm-hero');
  hero.append(el('small','默写完成'),el('h2','答对 '+r.right+' / '+r.ids.length),
    el('p',r.retry.length?'没记牢的题，10 分钟后再复习。':'下一次复习已排好。'));
  root.append(hero);
  const next=daily(state.items,state.dailyLimit===1?1:2,Date.now());
  if(next.review.length)root.append(button(next.catchUp?'补一次复习':'继续复习昨天',()=>start(next.review,false)));
  else if(next.fresh.length)root.append(button('带我学新公式 · '+next.fresh.length+' 条',()=>start(next.fresh),'fm-main'));
  else root.append(el('p','今天的新公式已经练过了，明天再来默写一次。'));
  if(r.retry.length)root.append(button('带我再背错题',()=>start(r.retry.map(byId)),'fm-main'));
  if(r.rest.length)root.append(button('继续下一组',()=>run(),'fm-main'));
  root.append(button('回首页',home),el('h3','下次复习'));
  for(const id of r.ids){
    const c=byId(id),row=promptButton(c,()=>start([c],false));
    row.append(el('small',when(due(stat(c)))));root.append(row);
  }
  root.append(status);
}
window.addEventListener('pagehide',()=>onHome?.());
document.addEventListener('visibilitychange',()=>{
  if(!dialog.open)return;
  if(document.hidden)onHome?.();
  else if(book.auth()&&!book.view.busy)book.sync();
});
export function openMath(checked,request,slot){
  if(!checked()||dialog.open)return;
  book=prepareMath(checked,request);
  state=book.state;book.render=showStatus;draftKey=slot;
  document.body.append(dialog);home();dialog.showModal();
  editorSize?.observe(dialog);
  const timer=setInterval(()=>{if(!checked())dialog.close();},500);
  dialog.onclose=()=>{
    if(checked())onHome?.();
    editorSize?.disconnect();sheets.clear();onHome=null;book.render=null;
    clearInterval(homeTimer);clearInterval(timer);dialog.remove();dialog.replaceChildren();
  };
}
