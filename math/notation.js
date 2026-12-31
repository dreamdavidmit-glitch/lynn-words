import {tokenize} from './check.js?v=math80';
// Presentation only: preserve operation order. Never evaluate user input.
const ns='http://www.w3.org/1998/Math/MathML';
function m(tag,...children){
  const n=document.createElementNS(ns,tag);
  n.append(...children);return n;
}
const row=(...nodes)=>m('mrow',...nodes);
function op(t){
  const sign=m('mo',t);
  // Keep function names distinct from their arguments in compact MathML.
  if(t==='\u2061'||t==='\u2062')sign.setAttribute('rspace',t==='\u2061'?'0.14em':'0.1em');
  return sign;
}
const bare=n=>n.group||n;
export {m,row,op};
const functions=/^(?:(?:arc)?(?:sin|cos|tan)|cot|sec|csc|ln|abs|exp)$/;
export function typeset(label,render){
  const box=document.createElement('span');
  box.className='fm-typeset';
  box.setAttribute('aria-label',label);
  try{
    const math=m('math',render());
    math.setAttribute('display','block');box.append(math);
  }catch{box.textContent=label;}
  return box;
}
export const formula=raw=>typeset(raw,()=>expression(raw));
// Keep the editable preview a single formula. In the result, only an outer
// sum may wrap. Its sign goes with the next term, never on a line by itself.
export function answerFormula(raw){
  const rest=[];
  const box=typeset(raw,()=>expression(raw,rest));
  if(!box.firstElementChild||!rest.length)return box;
  box.classList.add('fm-sum');
  for(const term of rest){
    const math=m('math',term);
    math.setAttribute('display','block');
    box.append(math);
  }
  return box;
}
export function expression(raw,rest){
  const tokens=tokenize(raw,true);
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  const closing={'(':')','[':']','{':'}','|':'|'};
  function group(open){
    let x=sum();
    while(peek()===','){take();x=row(x,op(','),sum());}
    const end=take();
    if(end!==closing[open])throw Error();
    const g=row(op(open==='{'?'(':open),x,op(end==='}'?')':end));
    if(open!=='|')g.group=x;
    return g;
  }
  function fractionPart(){
    if(take()!=='{')throw Error();
    return bare(group('{'));
  }
  function atom(){
    const t=take();
    if(!t)throw Error();
    if(closing[t])return group(t);
    if(t==='frac')return m('mfrac',fractionPart(),fractionPart());
    const argument=()=>closing[peek()]?atom():power();
    if(t==='sqrt')return m('msqrt',bare(argument()));
    if(t==='abs')return row(op('|'),bare(argument()),op('|'));
    if(functions.test(t)){
      let f=m('mi',t);
      if(peek()==='^'){
        take();f=m('msup',f,bare(power()));
      }
      return row(f,op('⁡'),argument());
    }
    if(/^[\d.]/.test(t))return m('mn',t);
    if(!/^(?:[a-z]'?|pi|□)$/i.test(t))throw Error();
    const v=m('mi',t==='pi'?'π':t.replace("'",'′'));
    if(/^[fg]/i.test(t)&&closing[peek()])return row(v,atom());
    return v;
  }
  function power(){
    if(peek()==='-'||peek()==='+')return row(op(take()==='-'?'−':'+'),power());
    const base=atom();
    if(peek()!=='^')return base;
    take();return m('msup',base,bare(power()));
  }
  function product(){
    let x=power();
    while(peek()&&!['+','-',')',']','}','|',','].includes(peek())){
      const sign=['/','*'].includes(peek())?take():'';
      const y=power();
      x=sign==='/'?m('mfrac',bare(x),bare(y)):row(x,op(sign?'·':'⁢'),y);
    }
    return x;
  }
  function sum(tail){
    let x=product();
    while(peek()==='+'||peek()==='-'){
      const sign=op(take()==='+'?'+':'−'),term=product();
      if(tail)tail.push(row(sign,term));
      else x=row(x,sign,term);
    }
    return x;
  }
  const result=sum(rest);
  if(i!==tokens.length)throw Error();
  return result;
}

// A fraction made inside √(…) or an exponent may only take the current
// group as its numerator. Pair off completed groups on the way back.
function numeratorStart(text,end){
  if(!end||/[+\-−*/÷×^(=]$/.test(text.slice(0,end)))return end;
  let depth=0;
  for(let i=end-1;i>=0;i--){
    if(')]}'.includes(text[i]))depth++;
    else if('([{'.includes(text[i])){
      if(!depth)return i+1;
      depth--;
    }else if(!depth&&'=＝,'.includes(text[i]))return i+1;
  }
  return depth?end:0;
}
export function templates(input,button,preview,display=v=>v,tooLong){
  const bar=document.createElement('div');
  bar.className='fm-templates';
  // The two fields are editable; the original input remains the grading source.
  let active=input,advance,captureStack;
  const snapshot=f=>[f.value,f.selectionStart,f.selectionEnd,f.selectionDirection];
  function restore(f,[text,a,b,dir]){
    f.value=text;f.setSelectionRange(a,b,dir);
  }
  // A tap or arrow can collapse the selection onto either edge of a blank.
  function range(field){
    const a=field.selectionStart,b=field.selectionEnd;
    if(a===b){
      if(field.value[a]==='□')return [a,a+1];
      if(field.value[a-1]==='□')return [a-1,a];
    }
    return [a,b];
  }
  function bindSlots(field){
    function selectBlank(){
      if(field.selectionStart!==field.selectionEnd)return;
      const [a,b]=range(field);
      if(a!==b)field.setSelectionRange(a,b);
    }
    field.addEventListener('click',selectBlank);
    field.addEventListener('paste',selectBlank);
    field.addEventListener('keydown',e=>{
      if(!e.isComposing&&e.keyCode!==229&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.length===1)selectBlank();
    });
  }
  bindSlots(input);
  function write(text,[a,b]=range(active)){
    const field=active;
    if(field.value.length-b+a+text.length>field.maxLength)return;
    field.focus({preventScroll:true});
    field.setSelectionRange(a,b);
    // Use the native undo stack where supported. Never insert into another control.
    if(document.activeElement!==field||!document.execCommand?.('insertText',false,text)){
      field.setRangeText(text,a,b,'end');
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const slot=text.indexOf('□');
    if(slot>=0)select(a+slot);
  }
  function place(field){
    field.focus();
    const slot=field.value.indexOf('□');
    if(slot>=0)field.setSelectionRange(slot,slot+1);
  }
  function fraction(saved){
    if(active!==input){place(active);return;}
    const original=snapshot(input),old=input.value;
    let [a,b]=range(input);
    if(a===b)a=numeratorStart(old,a);
    const before=old.slice(0,a),after=old.slice(b);
    const stack=document.createElement('div'),line=document.createElement('div');
    stack.className='fm-stack';line.className='fm-line';
    const top=input.cloneNode(false),bottom=input.cloneNode(false);
    const symbol=s=>/^(?:[a-zπ□]|\d+)$/i.test(s)?s:'('+s+')';
    const expr=()=>symbol(top.value.trim()||'□')+'/('+(bottom.value.trim()||'□')+')';
    function update(){
      input.value=before+expr()+after;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function leave(cancel=false){
      // Both fields may fit the draft separately but not as a single answer.
      if(!cancel&&input.maxLength>=0&&input.value.length>input.maxLength){
        active.focus({preventScroll:true});
        tooLong?.();
        return;
      }
      const end=before.length+expr().length;
      if(cancel)restore(input,original);
      advance=captureStack=null;
      active=input;input.hidden=false;preview.classList.remove('fm-stacked');
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus();
      if(!cancel)input.setSelectionRange(end,end);
      updateNext();
    }
    for(const [part,name] of [[top,'分子'],[bottom,'分母']]){
      part.removeAttribute('id');
      part.value=part===top?old.slice(a,b).replace(/^□$/,''):'';
      part.setAttribute('aria-label',name);part.placeholder=name;
      part.enterKeyHint=part===top?'next':'done';
      part.onfocus=()=>{active=part;refresh();};
      part.oninput=update;
      bindSlots(part);
      part.addEventListener('selectionchange',updateNext);
      part.onkeydown=e=>{
        if(e.isComposing||e.keyCode===229)return;
        if(e.key==='Escape'){e.preventDefault();leave(true);return;}
        if(e.key==='ArrowUp'&&part===bottom){e.preventDefault();place(top);return;}
        if(e.key==='ArrowDown'&&part===top){e.preventDefault();place(bottom);return;}
        if(e.key==='Tab'&&!e.shiftKey&&part.value.indexOf('□',part.selectionEnd)>=0){
          e.preventDefault();next();return;
        }
        if(e.key==='Enter'){
          e.preventDefault();
          if(part===top)place(bottom);else input.onkeydown(e);
        }
      };
    }
    const rule=document.createElement('div');rule.className='fm-rule';
    stack.append(top,rule,bottom);
    if(before)line.append(formula(before));
    line.append(stack);
    if(after)line.append(formula(after));
    const controls=document.createElement('div');controls.className='fm-switch';
    controls.append(button('撤销分数',()=>leave(true)),button('继续在分数后写 →',()=>leave()));
    preview.classList.add('fm-stacked');preview.replaceChildren(line,controls);
    advance=()=>active===top?place(bottom):leave();
    captureStack=()=>({original,top:snapshot(top),bottom:snapshot(bottom),lower:active===bottom});
    input.hidden=true;active=top;
    if(saved){
      restore(top,saved.top);restore(bottom,saved.bottom);
      if(saved.lower)active=bottom;
      update();
    }else{
      update();place(top.value&&!top.value.includes('□')?bottom:top);
    }
    if(before)line.firstChild.scrollLeft=line.firstChild.scrollWidth;
  }
  function focusBlank(){
    if(active===input){place(input);return;}
    const parts=[...preview.querySelectorAll('input')];
    place(parts.find(p=>!p.value.trim()||p.value.includes('□')||/\(\s*\)/.test(p.value))||active);
  }
  function select(at){
    active.focus();active.setSelectionRange(at,at+1);
  }
  function next(){
    const at=active.value.indexOf('□',active.selectionEnd);
    const slot=at<0?active.value.indexOf('□'):at;
    if(slot>=0)select(slot);
    else{
      const close=active.value.indexOf(')',active.selectionEnd);
      if(active!==input&&close<0){advance();return;}
      const end=close<0?active.value.length:close+1;
      active.focus();active.setSelectionRange(end,end);refresh();
    }
  }
  function insert(kind){
    if(kind==='fraction'&&active===input){fraction();return;}
    let [a,b]=range(active);
    const text=active.value;
    if(a===b&&kind!=='root'){
      // Take a preceding complete expression for the numerator; a single base for powers.
      const left=text.slice(0,a);
      if(kind==='fraction')a=numeratorStart(text,a);
      else if(left.endsWith(')')){
        let depth=1,j=a-1;
        while(j>0&&depth){j--;depth+=Number(text[j]===')')-Number(text[j]==='(');}
        if(!depth)a=j;
      }else a-=(left.match(/\d+(?:\.\d+)?$|[a-zπ]$/i)?.[0].length||0);
    }
    const arg=text.slice(a,b)||'□';
    const base=/^(?:\d+|[a-zπ□])$/i.test(arg)?arg:'('+arg+')';
    const part=kind==='fraction'?base+'/(□)':kind==='power'?base+'^(□)':'√('+arg+')';
    write(part,[a,b]);
  }
  for(const [kind,label,expr] of [['fraction','分数','a/b'],['power','指数','x^n'],['root','根号','√x'],['next','下一格','→']]){
    const key=button(label,()=>kind==='next'?next():insert(kind));
    key.prepend(formula(expr));key.onmousedown=e=>e.preventDefault();
    key.setAttribute('aria-label',label);bar.append(key);
  }
  // The preview is replaced on every keystroke. Keep the edited end in view.
  function follow(){
    const view=preview.firstElementChild;
    if(active!==input||!view)return;
    if(input.selectionEnd===input.value.length)view.scrollLeft=view.scrollWidth;
    else if(!input.selectionStart)view.scrollLeft=0;
  }
  input.addEventListener('selectionchange',()=>{follow();updateNext();});
  input.addEventListener('keyup',updateNext);
  input.addEventListener('click',updateNext);
  preview.addEventListener('click',()=>{if(active===input)input.focus();});
  function refresh(){
    if(active===input){
      const offset=preview.firstElementChild?.scrollLeft;
      const written=display(input.value);
      if(written.trim())preview.replaceChildren(formula(written));
      else preview.replaceChildren();
      if(offset&&preview.firstElementChild)preview.firstElementChild.scrollLeft=offset;
      follow();
    }
    updateNext();
  }
  function updateNext(){
    const more=active.value.includes('□'),key=bar.lastChild;
    const first=active===preview.querySelector('input');
    const hasClose=active.value.slice(active.selectionEnd).includes(')');
    const label=more||((first||active===input)&&!hasClose)?'下一格':'跳出';
    if(key.lastChild.textContent!==label){key.lastChild.textContent=label;key.setAttribute('aria-label',label);}
    key.disabled=active===input&&!more&&!hasClose;
  }
  input.addEventListener('input',refresh);
  input.addEventListener('keydown',e=>{
    if(!e.isComposing&&e.keyCode!==229&&e.key==='Tab'&&!e.shiftKey&&input.value.indexOf('□',input.selectionEnd)>=0){
      e.preventDefault();next();
    }
  });
  input.dispatchEvent(new Event('input'));
  return {
    bar,focusBlank,field:()=>active,fraction,write,
    capture:()=>captureStack?captureStack():{original:snapshot(input)},
    resume:saved=>{
      restore(input,saved.original);
      if(saved.top)fraction(saved);else refresh();
    }
  };
}
