// Presentation only: preserve operation order. Never evaluate user input.
const ns='http://www.w3.org/1998/Math/MathML';
function m(tag,...children){
  const n=document.createElementNS(ns,tag);
  n.append(...children);return n;
}
const row=(...nodes)=>m('mrow',...nodes),op=t=>m('mo',t);
const bare=n=>n.group||n;
const functions=/^(?:arc)?(?:sin|cos|tan|cot|sec|csc)$|^ln$/i;
export function formula(raw){
  const box=document.createElement('span');
  box.className='fm-typeset';
  box.setAttribute('aria-label',raw);
  const source=raw.replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁻¹/g,'^(-1)')
    .replace(/ˣ/g,'^x').replace(/ⁿ/g,'^n').replace(/−|–/g,'-').replace(/÷/g,'/')
    .replace(/[·×⋅]/g,'*').replace(/\[/g,'(').replace(/\]/g,')').replace(/\s/g,'');
  const tokens=source.match(/sqrt|(?:arc)?(?:sin|cos|tan|cot|sec|csc)|ln|pi|\d+(?:\.\d+)?|[a-z][′']?|./giu)||[];
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  function group(close){
    let x=sum();
    while(peek()===','){take();x=row(x,op(','),sum());}
    if(take()!==close)throw Error();
    const g=row(op(close===')'?'(':'|'),x,op(close));
    if(close===')')g.group=x;
    return g;
  }
  function atom(){
    const t=take();
    if(!t)throw Error();
    if(t==='('||t==='|')return group(t==='('?')':'|');
    if(t==='√'||/^sqrt$/i.test(t))return m('msqrt',bare(atom()));
    if(functions.test(t)){
      let f=m('mi',t);
      if(peek()==='^'){take();f=m('msup',f,bare(atom()));}
      return row(f,op('⁡'),atom());
    }
    if(/^\d/.test(t))return m('mn',t);
    if(!/^(?:[a-z][′']?|π|pi|□)$/i.test(t))throw Error();
    const v=m('mi',/^pi$/i.test(t)?'π':t.replace("'",'′'));
    if(/^[fg]/i.test(t)&&peek()==='(')return row(v,atom());
    return v;
  }
  function power(){
    if(peek()==='-'){take();return row(op('−'),power());}
    const base=atom();
    if(peek()!=='^')return base;
    take();return m('msup',base,bare(power()));
  }
  function product(){
    let x=power();
    while(peek()&&!['+','-',')','|',','].includes(peek())){
      const sign=['/','*'].includes(peek())?take():'';
      const y=power();
      x=sign==='/'?m('mfrac',bare(x),bare(y)):row(x,op(sign?'·':'⁢'),y);
    }
    return x;
  }
  function sum(){
    let x=product();
    while(peek()==='+'||peek()==='-')x=row(x,op(take()==='+'?'+':'−'),product());
    return x;
  }
  try{
    const expression=sum();
    if(i!==tokens.length)throw Error();
    const math=m('math',expression);
    math.setAttribute('display','block');box.append(math);
  }catch{box.textContent=raw;}
  return box;
}

export function templates(input,button,preview){
  const bar=document.createElement('div');
  bar.className='fm-templates';
  function select(at){
    input.focus();input.setSelectionRange(at,at+1);
  }
  function next(){
    const at=input.value.indexOf('□',input.selectionEnd);
    const slot=at<0?input.value.indexOf('□'):at;
    if(slot>=0)select(slot);
    else{
      const close=input.value.indexOf(')',input.selectionEnd);
      const end=close<0?input.value.length:close+1;
      input.focus();input.setSelectionRange(end,end);
    }
  }
  function insert(kind){
    let a=input.selectionStart,b=input.selectionEnd;
    const text=input.value;
    if(a===b&&text[a]==='□')b++;
    if(a===b&&kind!=='root'){
      // Take a preceding complete expression for the numerator; a single base for powers.
      const left=text.slice(0,a);
      if(kind==='fraction'&&left&&!/[+\-−*/^(]$/.test(left)&&!left.includes('□')&&left.split('(').length===left.split(')').length)a=0;
      else if(left.endsWith(')')){
        let depth=1,j=a-1;
        while(j>0&&depth){j--;depth+=Number(text[j]===')')-Number(text[j]==='(');}
        if(!depth)a=j;
      }else a-=(left.match(/\d+(?:\.\d+)?$|[a-zπ]$/i)?.[0].length||0);
    }
    const arg=text.slice(a,b)||'□';
    const base=/^(?:\d+|[a-zπ□])$/i.test(arg)?arg:'('+arg+')';
    const part=kind==='fraction'?base+'/(□)':kind==='power'?base+'^(□)':'√('+arg+')';
    if(text.length-b+a+part.length>input.maxLength)return;
    input.setRangeText(part,a,b,'end');
    const at=part.indexOf('□');
    if(at>=0)select(a+at);else input.focus();
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  for(const [kind,label,expr] of [['fraction','分数','a/b'],['power','指数','x^n'],['root','根号','√x'],['next','下一格','→']]){
    const key=button(label,()=>kind==='next'?next():insert(kind));
    key.prepend(formula(expr));key.onmousedown=e=>e.preventDefault();
    key.setAttribute('aria-label',label);bar.append(key);
  }
  input.addEventListener('input',()=>{
    preview.replaceChildren(input.value.trim()?formula(input.value):'输入后，这里会显示公式');
    const more=input.value.includes('□'),key=bar.lastChild;
    const label=more||!input.value.includes(')')?'下一格':'跳出';
    key.lastChild.textContent=label;key.setAttribute('aria-label',label);
    key.disabled=!more&&!input.value.includes(')');
  });
  input.addEventListener('keydown',e=>{
    if(!e.isComposing&&e.key==='Tab'&&!e.shiftKey&&input.value.indexOf('□',input.selectionEnd)>=0){
      e.preventDefault();next();
    }
  });
  input.dispatchEvent(new Event('input'));
  return bar;
}
