// Structural comparison only. No code execution, sampling or floating point guesses.
// Decode superscripts before NFKC turns them into ordinary digits. Use the
// same grouping in the typeset preview and the grader.
export function notation(value){
  const from='⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ˣⁿ',to='0123456789-+xn';
  return value.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ˣⁿ]+/gu,part=>{
    const exp=Array.from(part,ch=>to[from.indexOf(ch)]).join('');
    return /^(\d+|x|n)$/.test(exp)?'^'+exp:'^('+exp+')';
  }).normalize('NFKC').replace(/\s/g,'').replace(/[–−]/g,'-').replace(/[·⋅×]/g,'*')
    .replace(/÷/g,'/').replace(/′/g,"'").replace(/\[/g,'(').replace(/\]/g,')');
}
function clean(s){
  return notation(s).toLowerCase().replace(/π/g,'pi').replace(/√/g,'sqrt')
    .replace(/(sin|cos|tan)\^(?:\(-1\)|-1(?![\d.]))/g,'arc$1')
    .replace(/a(sin|cos|tan)(?=\()/g,'arc$1')
    .replace(/(?:\d+\.\d+|\.\d+)/g,n=>n.replace(/^\./,'0.').replace(/0+$/,'').replace(/\.$/,''));
}
function canonical(s){
  const tokens=s.match(/arcsin|arccos|arctan|sqrt|abs|sin|cos|tan|cot|sec|csc|ln|pi|\d+(?:\.\d+)?|[a-z]'?|./g)||[];
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  const combine=(op,a,b)=>{
    const parts=x=>x[0]===op?x.slice(1):[x];
    return [op,...[...parts(a),...parts(b)].sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)))];
  };
  const neg=a=>a[0]==='/'?['/',neg(a[1]),a[2]]:combine('*','-1',a);
  function atom(){
    const t=take();
    if(t==='('||t==='|'){
      const x=sum();
      if(take()!==(t==='('?')':'|'))throw Error();
      return t==='('?x:['abs',x];
    }
    if((t==='f'||t==='g'||t==="f'"||t==="g'")&&peek()==='(')return [t,atom()];
    if(['sqrt','abs','arcsin','arccos','arctan','sin','cos','tan','cot','sec','csc','ln'].includes(t)){
      const p=peek()==='^'?(take(),atom()):null;
      // sin x² = sin(x²), but sin² x and sin(x)² square the function.
      const x=[t,peek()==='('||peek()==='|'?atom():power()];
      return p?['^',x,p]:x;
    }
    if(!t||!/^([a-z]'?|pi|\d+(\.\d+)?)$/.test(t))throw Error();
    return t;
  }
  function power(){
    if(peek()==='-'){take();return neg(power());}
    const a=atom();
    if(peek()!=='^')return a;
    take();return ['^',a,power()];
  }
  function product(){
    let a=power();
    while(peek()&&!['+','-',')','|'].includes(peek())){
      const op=['*','/'].includes(peek())?take():'*';
      const b=power();
      a=op==='*'?(a==='1'?b:b==='1'?a:combine('*',a,b)):['/',a,b];
    }
    return a;
  }
  function sum(){
    let a=product();
    while(peek()==='+'||peek()==='-'){
      const sign=take(),b=product();
      a=combine('+',a,sign==='-'?neg(b):b);
    }
    return a;
  }
  const result=sum();
  if(i!==tokens.length)throw Error();
  return JSON.stringify(result);
}
export function matches(card,input){
  if(!input.trim()||input.length>128)return false;
  // In the fundamental theorem prompt f and its antiderivative F are distinct.
  if(card.id==='bc-ftc'&&/f/.test(notation(input)))return false;
  const s=clean(input);
  return [card.answer,...card.aliases].some(answer=>{
    const key=clean(answer);
    if(key===s)return true;
    if(/[\u4e00-\u9fff]/.test(card.answer))return false;
    try{return canonical(s)===canonical(key);}catch{return false;}
  });
}
