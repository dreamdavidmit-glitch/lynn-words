import {gradeItem,plan,due,when} from './schedule.js';
import {question,hint,speak,stopAudio} from './coach.js?v=ap7';
import {units} from './ap7.js';
import {cards,daily,specials,bj} from './daily-formulas.js';
import {formula,templates} from './notation.js?v=stack1';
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
const oldKeys='− ( ) / ^ ² √ π sin cos tan sec csc cot ln ′';
const defaults='1 + x ² − ( ) / ^ √ sin cos tan sec csc cot ln π 2 ′'.split(' ');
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
  catch(e){
    if(e.status===409){
      notice=action==='off'?'停止分享未成功。数学手记有更新，请先核对云端版本。':
        '数学统计未同步：云端版本有变化。请回首页核对分享状态，本次作答按本机记录。';
    }else notice='数学统计暂未同步 · '+e.message;
  }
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
  const misses=cards.filter(c=>stat(c).tries&&!stat(c).streak);
  const resume=state.round,limit=state.dailyLimit===1?1:2;
  const task=daily(state.items,limit,Date.now());
  const reviewFirst=task.review.length>0;
  const list=reviewFirst?task.review:task.fresh;
  const pair=list[0]?.pair;
  const title=resume?'Continue':reviewFirst?(task.catchUp?'Catch up':'Yesterday’s review'):!list.length?'All done for today':pair?.en||'Today’s formulas';
  const detail=resume?'继续上次的'+(resume.phase==='learn'?'带背':'听写')+' · '+byId(resume.ids[resume.index]).group:
    reviewFirst?(task.catchUp?'补背之前漏掉的 ':'先默写昨天新学的 ')+list.length+' 条，再学今天的。':
    list.length?'今天新学 '+list.length+' 条 · 先跟读，再遮住答案默写。':'今天的任务完成了。明天先复习，再学新的。';
  hero.append(el('small','DAVID   /   DAILY RECALL'),el('h2',title),el('p',detail));
  if(resume||list.length)hero.append(button(resume?'继续学习':reviewFirst?(task.catchUp?'补一次复习':'复习昨天'):'开始带背',
    ()=>resume?run():start(list,!reviewFirst),'fm-main'));
  const picks=el('div',null,'fm-actions');
  for(const n of [1,2]){
    const opt=button('每天 '+n+' 条',()=>{state.dailyLimit=n;persist();home();},limit===n?'fm-main':'');
    opt.setAttribute('aria-pressed',String(limit===n));picks.append(opt);
  }
  const priority=button('Special derivatives & integrals · '+specials.filter(mastered).length+' / '+specials.length,
    ()=>topic('特殊导数与积分',specials));
  const counts=el('div',null,'fm-stats');
  for(const [label,value] of [['今日答对',t.right+' / '+t.tries],['待复习',String(ready.length)],['已掌握',cards.filter(mastered).length+' / '+cards.length]]){
    const item=el('div');item.append(el('strong',value),el('small',label));counts.append(item);
  }
  const schedule=el('details',null,'fm-notes');
  schedule.append(el('summary','复习安排'+(upcoming.length?'　·　下次 '+when(due(stat(upcoming[0]))):'')),
    el('p','每天先复习前一天新学的公式。其他旧题可在这里加练。首次答对后，隔 10 分钟、1 天、3 天、7 天、14 天、30 天复习。到期答对才延长间隔，写错或看答案后改为 10 分钟。连续独立答对两次计为掌握。时间按北京时间显示。'));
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
  shortcuts.append(button('自由听写',()=>start([...new Set([...task.review,...ready,...task.fresh,...fresh,...upcoming])].slice(0,5),false)));
  const later=el('details',null,'fm-notes');
  later.append(el('summary','还没学到 · 暂不出题'),el('p','U8 积分应用与体积 · U9 参数、极坐标与向量 · U10 无穷级数与泰勒展开。老师表中的这些内容不计入当前进度。'));
  root.append(hero,picks,priority,counts,schedule,shortcuts,lessons,grid,later,el('p','自动分享开启时，Lynn 可在关心面板和「David 的数学手记」看到本机统计。作答内容不会上传。'),toggle,status);
  if(!state.autoOff)root.append(button('重新同步',()=>sync()));
  // A due time may pass while the home screen is open.
  {
    const refresh=setInterval(()=>{
      if(!root.isConnected){clearInterval(refresh);return;}
      if((t.date!==day()||(upcoming.length&&due(stat(upcoming[0]))<=Date.now()))&&!schedule.open&&!later.open&&!document.hidden){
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
    const b=button(c.pair?question(c):c.question,()=>start([c]),'fm-due');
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
function bilingual(c,onTranslate){
  const block=el('div'),en=el('h3',question(c)),zh=el('p');
  en.lang='en';block.style.overflowWrap='anywhere';
  const integral=c.question.startsWith('∫');
  zh.textContent=integral?'求不定积分：'+c.question+'，记得写积分常数。':
    c.question.startsWith('d/dx')?'对 x 求导：'+c.question.slice(4).trim():c.question;
  if(c.pair){
    const terms={atan:'反正切',asin:'反正弦',acos:'反余弦',tan:'正切',sec:'正割',cot:'余切',csc:'余割',sin:'正弦',cos:'余弦',ln:'自然对数',expa:'指数'};
    if(terms[c.id])zh.textContent='求'+terms[c.id]+'函数 '+c.question.slice(4).trim()+' 对 x 的导数。';
    if(integral)zh.textContent=c.pair.zh+' · '+zh.textContent;
  }
  zh.hidden=true;
  const translate=button('查看中文',()=>{
    zh.hidden=!zh.hidden;translate.textContent=zh.hidden?'查看中文':'收起中文';
    translate.setAttribute('aria-expanded',String(!zh.hidden));onTranslate?.(!zh.hidden);
  });
  translate.setAttribute('aria-expanded','false');
  block.append(en,translate,zh);
  return block;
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
  const paper=el('div',null,'fm-paper'),answer=el('h2'),cue=el('p',hint(c));
  answer.append(formula(c.answer));
  const recall=button('遮住答案，试着背',()=>{
    const hide=!answer.hidden;
    answer.hidden=cue.hidden=hide;
    recall.textContent=hide?'对照答案':'遮住答案，试着背';
    lead.textContent=hide?'Recall it from memory.':c.pair?'Memory cue':'记住这一点';
  });
  const lead=el('strong',c.pair?'Memory cue':'记住这一点');
  const line=el('div',c.question),audioHint=el('small');
  line.style.overflowWrap=answer.style.overflowWrap='anywhere';
  if(c.pair)cue.textContent=c.pair.cue+(c.question.startsWith('∫')?' Add + C.':'');
  const bilingualCard=bilingual(c,translated=>{
    if(c.pair)cue.textContent=translated?c.pair.tip:c.pair.cue+(c.question.startsWith('∫')?' Add + C.':'');
  });
  paper.append(bilingualCard,button('▶ 跟读英文题目',()=>speak(c,()=>audioHint.textContent='设备暂时无法朗读，请看英文题目。')),
    audioHint,line,answer,lead,cue,recall);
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
      row.append(bilingual(card),el('small',card.question),formula(card.answer),el('small',hint(card)+' · '+source(card)));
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
  function render(){
    pad.replaceChildren();
    for(const k of state.keys){
      const b=button(k,()=>{
        const input=editor.field();
        if(k==='/'&&!input.closest('.fm-stack'))return editor.fraction();
        if(input.value.length-input.selectionEnd+input.selectionStart+k.length>input.maxLength)return;
        input.setRangeText(k,input.selectionStart,input.selectionEnd,'end');
        input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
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
  input.setAttribute('aria-label','默写答案');
  const prompt=bilingual(card),audio=el('div',null,'fm-audio'),note=el('small');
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
  const preview=el('div',null,'fm-preview');
  const editor=templates(input,button,preview),tools=editor.bar;
  input.placeholder='写下答案，或点下方符号';
  root.append(audio,note,prompt,preview,input,tools);
  input.addEventListener('input',()=>{feedback.textContent='';});
  configure();keyboard(root,editor);
  root.append(feedback,actions,status);
  let graded=false;
  function grade(reveal){
    if(graded||!auth())return;
    if(!reveal&&!input.value.trim()){input.focus();feedback.textContent='先写下答案，再核对。';return;}
    if(!reveal&&input.value.length>input.maxLength){feedback.textContent='公式过长，请精简后再核对。';return;}
    if(!reveal&&/\(\s*\)/.test(input.value)){
      feedback.textContent='括号里还是空的，请填完再核对。';
      if(input.hidden){editor.focusBlank();return;}
      const pos=input.value.search(/\(\s*\)/)+1;input.focus();input.setSelectionRange(pos,pos);return;
    }
    if(!reveal&&input.value.includes('□')){
      feedback.textContent='还有空格没填。点「下一格」继续。';
      editor.focusBlank();return;
    }
    graded=true;input.remove();preview.remove();tools.remove();
    stopAudio();audio.remove();note.remove();prompt.hidden=false;
    root.querySelectorAll('.fm-pad,details').forEach(n=>n.remove());
    const ok=!reveal&&matches(card,input.value);
    const before=stat(card),now=Date.now();
    state.items[card.id]={...gradeItem(before,ok,now),first:before.first??(before.tries?before.last:now)};
    if(before.first!=null&&bj(before.first)<bj(now)-1&&bj(before.last)===bj(before.first))state.items[card.id].catchUp=bj(now);
    state.today=today();state.today.tries++;
    if(ok){r.right++;state.today.right++;}else r.retry.push(card.id);
    const last=++r.index===r.ids.length;
    if(last)state.round=null;
    persist();sync();
    const compare=el('div',null,'fm-compare');
    function example(label,expr,correct){
      const cell=el('div',null,correct?'fm-key':'fm-mine');
      cell.append(el('small',label),formula(expr));compare.append(cell);
    }
    if(!reveal&&!ok)example('你的答案',input.value,false);
    example(ok?'答对了 · 你的答案':'参考答案',ok?input.value:card.answer,true);
    feedback.replaceChildren(compare);
    if(!ok){
      const parts=input.value.split(/[÷/]/);
      const grouped=parts.length===2&&/[+−-]/.test(parts[1])&&parts[0]+'/('+parts[1]+')';
      const near=grouped&&matches(card,grouped);
      if(!reveal&&near){
        feedback.append(el('strong','分母少了括号'),el('p','横线外的项不属于分母。把整个 '+parts[1]+' 放在横线下，或输入 '+grouped+'。'));
      }else feedback.append(el('p',hint(card)));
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
  const next=daily(state.items,state.dailyLimit===1?1:2,Date.now());
  if(next.review.length)root.append(button(next.catchUp?'补一次复习':'继续复习昨天',()=>start(next.review,false)));
  else if(next.fresh.length)root.append(button('带我学新公式 · '+next.fresh.length+' 条',()=>start(next.fresh),'fm-main'));
  else root.append(el('p','今天的新公式已经练过了，明天再来默写一次。'));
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
    if(state.keys?.join(' ')===oldKeys)state.keys=[...defaults];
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
