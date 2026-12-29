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

const decimal=/^(?:\d*\.)?\d+$/;
const trig=/^(?:arc)?(?:sin|cos|tan)$|^(?:sec|csc|cot)$/;
const open=t=>t==='('||t==='['||t==='{';
const close={'(':')','[':']','{':'}','|':'|'};
function invalid(){throw new SyntaxError('Incomplete or unsupported formula');}

export function tokenize(raw,display=false){
  // Preserve token boundaries and delimiter types BEFORE folding display glyphs.
  // In particular, "a sin(x)" is a product, "asin(x)" an inverse function.
  if(/[\u2080-\u209f]|[\d０-９.．]\s*[¼½¾⅐-⅞]/u.test(raw))invalid();
  const source=raw.replace(/[¼½¾⅐-⅞]/gu,s=>'('+s+')').replace(/[^\s[\]［］]+/gu,notation)
    .replace(/［/g,'[').replace(/］/g,']').replace(/[⁄∕]/g,'/').replace(/∙/g,'*')
    .replace(/[’‘]/g,"'").replace(/\\(?:left|right)(?=\s*[()[\]|])/g,'')
    .replace(/\\[,;! ]/g,' ');
  const parts=source.match(/\\[a-z]+|arc\s*(?:sin|cos|tan)|a?(?:sin|cos|tan)|sec|csc|cot|sqrt|abs|exp|ln|pi|(?:\d*\.)?\d+|[a-z]'?|\S/giu)||[];
  const tokens=[];
  for(const part of parts){
    // F is the antiderivative in the FTC card, not f.
    let t=/^F'?$/.test(part)?part:part.toLowerCase().replace(/\s/g,'');
    if(/^\\[dt]?frac$/.test(t))t='frac';
    else if(/^\\(?:(?:arc)?(?:sin|cos|tan)|sec|csc|cot|sqrt|exp|ln|pi)$/.test(t))t=t.slice(1);
    else if(/^\\[lr]?vert$/.test(t))t='|';
    else if(t==='\\cdot'||t==='\\times')t='*';
    else if(t==='\\div')t='/';
    else if(t==='π')t='pi';
    else if(t==='√')t='sqrt';
    else if(/^a(?:sin|cos|tan)$/.test(t))t='arc'+t.slice(1);
    if(display&&/^[a-z]'?$/i.test(part))t=part;
    // A variable adjacent to a number is not a coefficient (use 2x or x*2).
    const prev=tokens[tokens.length-1];
    if(decimal.test(t)&&(decimal.test(prev)||/^[a-z]'?$/i.test(prev)))invalid();
    if(/^[+-]$/.test(prev)&&/^[+-]$/.test(t))invalid();
    tokens.push(t);
  }
  return tokens;
}

// A product has an exact rational coefficient and two multisets of factors.
// Never cancel symbolic factors (x/x has a hole), or expand a polynomial.
function product(n,d=1n,top=[],bottom=[]){
  if(!d)invalid();
  if(d<0n){n=-n;d=-d;}
  let a=n<0n?-n:n,b=d;
  while(b)[a,b]=[b,a%b];
  return {n:n/a,d:d/a,top,bottom};
}
const atom=(name,props)=>product(1n,1n,[{name,...props}]);
const neg=x=>({...x,n:-x.n});
const scalar=x=>!x.top.length&&!x.bottom.length;
const unit=x=>x.d===1n&&(x.n===1n||x.n===-1n);
const inverse=p=>scalar(p)&&p.n===-1n&&p.d===1n;
function factors(list){
  // Count repetitions rather than copying a nested expression at each square.
  const counts=new Map();
  for(const {name} of list)counts.set(name,(counts.get(name)||0)+1);
  return [...counts.keys()].sort().map(k=>counts.get(k)+':'+k).join('*');
}
const key=x=>x.n+'/'+x.d+'['+factors(x.top)+']['+factors(x.bottom)+']';
const call=(fn,...args)=>atom(fn+'('+args.map(key).join(',')+')',{fn,arg:args[0]});
const single=x=>unit(x)&&!x.bottom.length&&x.top.length===1?x.top[0]:null;
const piOver=d=>product(1n,d,[{name:'pi'}]);
function summands(x){
  const parts=single(x)?.terms;
  return parts?(x.n<0n?parts.map(neg):parts):[x];
}

// Real principal inverses: π/2 - acos(u) = asin(u) and conversely.
// C - acos(u) is equivalent to C + asin(u) ONLY as an entire primitive,
// not under a coefficient, function or power (in particular not x*asin(x)).
function complement(terms,primitive=false){
  if(terms.length!==2)return;
  const [a,b]=terms[0].n<0n?terms:[terms[1],terms[0]];
  const f=single(a);
  if(a.n!==-1n||!(f?.fn==='arccos'||f?.fn==='arcsin'))return;
  if(key(b)!==key(primitive?atom('c'):piOver(2n)))return;
  const other=call(f.fn==='arccos'?'arcsin':'arccos',f.arg);
  return primitive?add([b,other]):other;
}

function add(items){
  if(items.length===1)return items[0];
  const terms=items.flatMap(summands);
  const arc=complement(terms);
  if(arc)return arc;
  // Choose one orientation for a sum and keep its sign OUTSIDE the factor.
  // Thus (a-b)/(c-d) agrees with (b-a)/(d-c), not (b-a)/(c-d).
  const signature=xs=>xs.map(key).sort().join(',');
  const flipped=terms.map(neg),a=signature(terms),b=signature(flipped);
  return a<=b?atom('sum('+a+')',{terms}):neg(atom('sum('+b+')',{terms:flipped}));
}

const absolute=x=>call('abs',x.n<0n?neg(x):x);
function logarithm(x){
  // ln(u²) = 2 ln|u| for real nonzero u, NOT (ln u)².
  if(x.n===1n&&x.d===1n&&!x.bottom.length&&x.top.length===2&&x.top[0].name===x.top[1].name){
    const u=product(1n,1n,[x.top[0]]);
    return {...call('ln',absolute(u)),n:2n};
  }
  // Half-angle forms only inside ln|...|: the log excludes the extra zeros
  // of tan(u/2) and tan(u/2+π/4) at poles of the original expressions.
  const arg=single(x);
  if(x.n===1n&&arg?.fn==='abs'){
    const pair=summands(arg.arg);
    if(pair.length===2){
      const [a,b]=['csc','sec'].includes(single(pair[0])?.fn)?pair:[pair[1],pair[0]];
      const f=single(a),g=single(b);
      if(f?.arg&&g?.arg&&key(f.arg)===key(g.arg)){
        const u=f.arg,half=product(u.n,u.d*2n,u.top,u.bottom);
        if(f.fn==='csc'&&g.fn==='cot'&&a.n!==b.n)x=absolute(call('tan',half));
        if(f.fn==='sec'&&g.fn==='tan'&&a.n===b.n)x=absolute(call('tan',add([half,piOver(4n)])));
      }
    }
  }
  return call('ln',x);
}

function canonical(raw,primitive){
  const tokens=tokenize(raw),nonzero=new Set();
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  function multiply(a,b,divide=false){
    if(divide){
      // Keep even the inner domain restriction of a/(b/c): c must be nonzero.
      for(const f of b.top)nonzero.add(f.name);
      return product(a.n*b.d,a.d*b.n,a.top.concat(b.bottom),a.bottom.concat(b.top));
    }
    return product(a.n*b.n,a.d*b.d,a.top.concat(b.top),a.bottom.concat(b.bottom));
  }
  function raised(x,p){
    if(scalar(p)){
      if(p.n<0n)return multiply(product(1n),raised(x,neg(p)),true);
      if(p.n===1n&&p.d===1n)return x;
      if(p.n===1n&&p.d===2n)return call('sqrt',x);
      // Only small powers of a single unit factor, never arbitrary expansion.
      if(p.d===1n&&(p.n===2n||p.n===3n)&&unit(x)&&x.top.length+x.bottom.length===1){
        const square=multiply(x,x);
        return p.n===2n?square:multiply(square,x);
      }
    }
    return call('power',x,p);
  }
  function group(){
    const start=take(),x=sum();
    if(take()!==close[start])invalid();
    return start==='|'?absolute(x):x;
  }
  function fractionPart(){
    if(peek()!=='{')invalid();
    return group();
  }
  function primary(){
    const t=peek();
    if(open(t)||t==='|')return group();
    take();
    if(t==='frac')return multiply(fractionPart(),fractionPart(),true);
    if(decimal.test(t)){
      const [n,f='']=t.split('.');
      return product(BigInt(n+f),10n**BigInt(f.length));
    }
    if(/^[fgF]'?$/.test(t)&&open(peek())){
      const start=take(),args=[sum()];
      if(peek()===','){take();args.push(sum());}
      if(take()!==close[start])invalid();
      return call(t,...args);
    }
    if(trig.test(t)||t==='sqrt'||t==='abs'||t==='ln'||t==='exp'){
      const p=trig.test(t)&&peek()==='^'?(take(),power()):null;
      if(peek()==='+'||peek()==='-')invalid();
      // sin x² means sin(x²); sin² x and sin(x)² square the function.
      const arg=open(peek())||peek()==='|'?group():power();
      if(t==='abs')return absolute(arg);
      if(t==='ln')return logarithm(arg);
      if(t==='exp')return raised(atom('e'),arg);
      if(p&&inverse(p)&&/^(sin|cos|tan)$/.test(t))return call('arc'+t,arg);
      const fn=call(t,arg);
      return p?raised(fn,p):fn;
    }
    if(!/^(?:[a-zF]'?|pi)$/.test(t))invalid();
    return atom(t);
  }
  function power(){
    if(peek()==='-'){take();return neg(power());}
    if(peek()==='+'){take();return power();}
    const start=i,x=primary();
    if(peek()!=='^')return x;
    const name=i===start+1?tokens[start]:null;
    take();
    const p=power();
    if(/^[fgF]$/.test(name)&&inverse(p)&&open(peek()))return call('inverse:'+name,group());
    return raised(x,p);
  }
  function term(){
    let x=power();
    // Multiplication (including adjacency) and / associate left to right.
    while(peek()&&!['+','-',')',']','}','|',','].includes(peek())){
      const op=peek()==='/'||peek()==='*'?take():'*';
      x=multiply(x,power(),op==='/');
    }
    return x;
  }
  function sum(){
    const terms=[term()];
    while(peek()==='+'||peek()==='-'){
      const sign=take(),x=term();
      terms.push(sign==='-'?neg(x):x);
    }
    return add(terms);
  }
  const result=sum();
  if(i!==tokens.length)invalid();
  let shape=result;
  if(primitive){
    // A standalone numeric offset is absorbed only if +C is present.
    // Never remove a coefficient of x, a domain restriction, or a nested term.
    const terms=summands(result);
    if(terms.some(t=>key(t)===key(atom('c')))){
      const kept=terms.filter(t=>!scalar(t)&&!(t.top.length===1&&t.top[0].name==='pi'&&!t.bottom.length));
      shape=complement(kept,true)??add(kept);
    }
  }
  return key(shape)+'!'+[...nonzero].sort().join(';');
}

// Extra names are scoped to the concept being tested, never mathematical tokens.
const wordForms={
  'bc-ivt':['零点存在定理','零点定理','介值性定理'],
  'bc-evt':['最大最小值定理','最大值最小值定理','闭区间最值定理'],
  'bc-local':['局部极大值','局部最大值','极大'],
  inc:['严格单调递增','单调递增','strictly increasing'],
  dec:['严格单调递减','单调递减','strictly decreasing'],
  cup:['concave upward','concave upwards'],cdn:['concave downward','concave downwards']
};
// A copied equality is only valid when its left side names the requested value.
const leftSides={
  'bc-ivp':['y','y(x)'],'bc-growth':['y','y(t)'],'bc-flat':['y'],'bc-check':['C'],
  'bc-e1':['y(0.5)'],'bc-e2':['y(1)'],'bc-back':['y(1.8)'],'bc-peak':['P'],
  'bc-partial':['A'],'bc-approx':['f(2.1)'],'bc-implicit':['dy/dx',"y'"],
  'bc-mvt':["f'(c)"],'bc-rolle':["f'(c)"],linear:['L(x)'],
  'bc-double':['T'],'bc-slope':["y'"],
  secva:['x'],cscva:['x'],cotzero:['x'],secperiod:['T'],cscperiod:['T'],cotperiod:['T']
};
export function rightSide(card,input){
  const parts=input.normalize('NFC').split(/[=＝]/);
  if(parts.length===1)return input;
  const label=notation(parts[0]);
  if(parts.length===2&&(!label||leftSides[card.id]?.includes(label)))return parts[1].trim();
  return null;
}

// An unfinished/unrecognised expression is an editing issue, not a failed recall.
export function readableFormula(raw){
  if(typeof raw!=='string'||raw.length>128||!raw.trim())return false;
  try{canonical(raw,false);return true;}catch{return false;}
}

export function matches(card,input){
  if(typeof input!=='string'||input.length>128||!input.trim())return false;
  input=rightSide(card,input);
  if(!input)return false;
  const choices=[card.answer,...(card.aliases||[])];
  if(/[\u4e00-\u9fff]/.test(card.answer)){
    const text=notation(input).toLowerCase();
    return [...choices,...(wordForms[card.id]||[])].some(s=>notation(s).toLowerCase()===text);
  }
  // No unparsed string shortcut, no implicit integration constant.
  try{
    if(card.id==='bc-ftc'&&/[AB]/.test(input.normalize('NFKC')))return false;
    const primitive=/\+\s*C\s*$/.test(card.answer);
    const actual=canonical(input,primitive);
    return choices.some(answer=>canonical(answer,primitive)===actual);
  }catch{return false;}
}
