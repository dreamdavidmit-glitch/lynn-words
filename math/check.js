// Structural comparison only. No code execution, sampling or floating point guesses.
function clean(s){
  return s.toLowerCase().replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁻¹/g,'^(-1)')
    .replace(/ˣ/g,'^x').replace(/ⁿ/g,'^n').normalize('NFKC').replace(/\s/g,'')
    .replace(/[–−]/g,'-').replace(/[·⋅×]/g,'*').replace(/÷/g,'/').replace(/′/g,"'")
    .replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/\[/g,'(').replace(/\]/g,')');
}
function canonical(s){
  const tokens=s.match(/sqrt|sin|cos|tan|cot|sec|csc|ln|pi|\d+(?:\.\d+)?|[a-z]'?|./g)||[];
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  const combine=(op,a,b)=>{
    const parts=x=>x[0]===op?x.slice(1):[x];
    return [op,...[...parts(a),...parts(b)].sort((x,y)=>JSON.stringify(x).localeCompare(JSON.stringify(y)))];
  };
  const neg=a=>a[0]==='/'?['/',neg(a[1]),a[2]]:combine('*','-1',a);
  function atom(){
    const t=take();
    if(t==='('){
      const x=sum();
      if(take()!==')')throw Error();
      return x;
    }
    if((t==='f'||t==='g'||t==="f'"||t==="g'")&&peek()==='(')return [t,atom()];
    if(['sqrt','sin','cos','tan','cot','sec','csc','ln'].includes(t)){
      const p=peek()==='^'?(take(),atom()):null;
      const x=[t,atom()];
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
    while(peek()&&!['+','-',')'].includes(peek())){
      const op=['*','/'].includes(peek())?take():'*';
      const b=power();
      a=op==='*'?combine('*',a,b):['/',a,b];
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
  const s=clean(input);
  return [card.answer,...card.aliases].some(answer=>{
    const key=clean(answer);
    if(key===s)return true;
    if(/[\u4e00-\u9fff]/.test(card.answer))return false;
    try{return canonical(s)===canonical(key);}catch{return false;}
  });
}
