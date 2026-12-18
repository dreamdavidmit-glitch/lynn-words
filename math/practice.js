import {cards} from './cards.js';
import {matches} from './check.js';
import {publish} from './share.js';
const storage='lynn:david:math:v1';
const day=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
const groups=[...new Set(cards.map(c=>c.group))];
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
  status.textContent=notice||(busy?'正在更新…':state.shared?'本机进度已分享给 Lynn':'仅保存在本机');
}
const stat=c=>state.items[c.id]||{};
const mastered=c=>stat(c).streak>=2;
const today=()=>state.today.date===day()?state.today:{date:day(),tries:0,right:0};
function summary(){
  const t=today();
  return 'AP Calculus BC · '+t.date+'\n当日默写 '+t.tries+' 次 · 答对 '+t.right+' 次\n累计练过 '+cards.filter(c=>stat(c).tries).length+' 题 · 已掌握 '+cards.filter(mastered).length+' / '+cards.length+' 题';
}
const toggle=button('',()=>sync(state.shared?'off':'on'));
function sharing(){
  toggle.disabled=busy;
  toggle.textContent=state?.shared?'停止分享':'向 Lynn 分享进度';
}
async function sync(action='auto'){
  if(!auth()||(!state.shared&&action==='auto'))return;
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
  const head=el('header'),body=el('div',null,'fm-body');
  head.append(back?button('‹ 题库',home):el('strong','背数学'),el('small',title),button('关闭',()=>dialog.close()));
  dialog.replaceChildren(head,body);
  dialog.scrollTop=0;
  return body;
}
function home(){
  const root=page('AP CALCULUS BC');
  const hero=el('div',null,'fm-hero'),t=today();
  const misses=cards.filter(c=>stat(c).tries&&!stat(c).streak);
  const ordered=[...cards].sort((a,b)=>(stat(a).streak||0)-(stat(b).streak||0)||(stat(a).last||0)-(stat(b).last||0));
  hero.append(el('small','今日默写 '+t.tries+' 次　·　答对 '+t.right+' 次'),
    el('h2','已掌握 '+cards.filter(mastered).length+' / '+cards.length),
    el('p','每道题连续独立答对两次，就算掌握。'),
    button('开始默写  →',()=>practice(ordered.slice(0,10),'综合练习'),'fm-main'));
  if(misses.length)hero.append(button('重练错题 '+misses.length,()=>practice(misses,'错题重练')));
  const grid=el('div',null,'fm-grid');
  for(const group of groups){
    const list=cards.filter(c=>c.group===group);
    const b=button(group,()=>practice(list,group));
    b.append(el('small','已掌握 '+list.filter(mastered).length+' / '+list.length));
    grid.append(b);
  }
  sharing();persist();
  const lessons=el('div',null,'fm-heading');
  lessons.append(el('h3','按知识点练习'),button('先看公式',review));
  root.append(hero,lessons,grid,el('p','开启分享后，小小宇宙中的「David 的数学手记」会同步本机统计到 Lynn 的关心面板。不会上传作答内容。'),toggle,status);
  if(state.shared)root.append(button('重新同步',()=>sync()));
}
function review(){
  const root=page('公式速览',true);
  root.append(el('p','点开一个知识点复习。看公式不会改变掌握进度。'));
  for(const group of groups){
    const list=cards.filter(c=>c.group===group),section=el('details',null,'fm-notes');
    section.append(el('summary',group+'　·　'+list.length+' 题'));
    for(const card of list){
      const row=el('div');
      row.append(el('small',card.question),el('strong',card.answer));
      if(card.id==='dc')row.append(el('small','也等于 1 − 2sin²x 或 2cos²x − 1'));
      section.append(row);
    }
    section.append(button('默写这一组',()=>practice(list,group),'fm-main'));
    root.append(section);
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
function practice(list,title){
  let index=0,right=0;
  const retry=[];
  function next(){
    const card=list[index],root=page(title+' · '+Math.min(index+1,list.length)+' / '+list.length,true);
    if(!card){
      root.append(el('h2','本轮答对 '+right+' / '+list.length),el('p',retry.length?'没写对或看过答案的题，已放进错题。':'这一轮全对了。'),
        retry.length?button('再写一次',()=>practice(retry,'错题重练'),'fm-main'):button('继续巩固',()=>practice(list,title),'fm-main'),
        button('回题库',home),status);return;
    }
    const input=el('input'),feedback=el('div',null,'fm-result'),actions=el('div',null,'fm-actions');
    feedback.role='status';input.maxLength=128;input.spellcheck=false;input.autocapitalize='off';input.autocomplete='off';
    input.placeholder='写下答案';input.setAttribute('aria-label','默写答案');
    root.append(el('small',card.group+'　/　笔记第 '+card.page+' 页'),el('h2',card.question),input);
    keyboard(root,input);
    root.append(feedback,actions,status);
    let graded=false;
    function grade(reveal){
      if(graded||!auth())return;
      if(!reveal&&!input.value.trim()){input.focus();feedback.textContent='先写下答案，再核对。';return;}
      graded=true;input.readOnly=true;
      root.querySelectorAll('.fm-pad,details').forEach(n=>n.remove());
      const ok=!reveal&&matches(card,input.value);
      const prev=stat(card);
      state.items[card.id]={tries:(prev.tries||0)+1,streak:ok?(prev.streak||0)+1:0,last:Date.now()};
      state.today=today();state.today.tries++;
      if(ok){right++;state.today.right++;}else retry.push(card);
      persist();sync();
      feedback.append(el('strong',ok?'答对了':reveal?'记一下，下次再写':'跟参考式不一致'),el('h3',card.answer));
      if(!ok&&card.aliases.length)feedback.append(el('p','也接受 '+card.aliases.join(' 或 ')));
      const advance=button(++index===list.length?'查看本轮结果':'下一题 →',next,'fm-main');
      actions.replaceChildren(advance);advance.focus();
    }
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();grade(false);}};
    actions.append(button('核对答案',()=>grade(false),'fm-main'),button('不会，查看答案',()=>grade(true)));
    if(matchMedia('(pointer:fine)').matches)input.focus();
  }
  next();
}
export function openMath(checked){
  if(!checked()||dialog.open)return;
  auth=checked;
  if(!state){
    try{state=JSON.parse(localStorage.getItem(storage));}catch{}
    state||={keys:[...defaults],items:{},today:{},shared:0};
  }
  document.body.append(dialog);home();dialog.showModal();
  const timer=setInterval(()=>{if(!auth())dialog.close();},500);
  dialog.onclose=()=>{clearInterval(timer);dialog.remove();dialog.replaceChildren();};
  sync();
}
