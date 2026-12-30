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
  if(/[\u2080-\u209f]/u.test(raw))invalid();
  const source=raw.replace(/[¼½¾⅐-⅞]/gu,s=>'\\frac{'+s.normalize('NFKC').replace('⁄','}{')+'}')
    .replace(/[^\s[\]［］]+/gu,notation)
    .replace(/［/g,'[').replace(/］/g,']').replace(/[⁄∕]/g,'/').replace(/∙/g,'*')
    .replace(/[’‘]/g,"'").replace(/\\(?:left|right)(?=\s*[()[\]|])/g,'')
    .replace(/\\[,;! ]/g,' ');
  // A mixed numeral isn't implicit multiplication. Check after folding TeX spacing.
  if(/[\d.]\s*\\[dt]?frac\s*\{\s*\d+\s*\}\s*\{\s*\d+\s*\}/i.test(source))invalid();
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
const symbol=(x,name)=>!x.bottom.length&&x.top.length===1&&x.top[0].name===name;
const plusC=x=>x.n===1n&&x.d===1n&&symbol(x,'c');
const halfPi=x=>x.d===2n&&(x.n===1n||x.n===-1n)&&symbol(x,'pi');
const quarterPi=product(1n,4n,[{name:'pi'}]);
function summands(x){
  const parts=single(x)?.terms;
  return parts?(x.n<0n?parts.map(neg):parts):[x];
}

// On the real principal branches, asin and atan are odd; acos is neither.
function trigCall(fn,x){
  if(x.n>=0n||fn==='arccos')return call(fn,x);
  const reflected=call(fn,neg(x));
  return fn==='cos'||fn==='sec'?reflected:neg(reflected);
}

// Keep the sign of both π/2 − acos(u) and acos(u) − π/2.
// Only a whole primitive with +C may discard the π/2 offset.
function complement(terms,primitive=false){
  if(terms.length!==2)return;
  const i=terms.findIndex(primitive?plusC:halfPi);
  if(i<0)return;
  const a=terms[1-i],b=terms[i],f=single(a);
  if(f?.fn!=='arccos'&&f?.fn!=='arcsin')return;
  if(primitive?f.fn!=='arccos':a.n!==-b.n)return;
  const other=trigCall(f.fn==='arccos'?'arcsin':'arccos',f.arg);
  const signed=a.n<0n?other:neg(other);
  return primitive?add([b,signed]):signed;
}

// Recognise u·π/2 − u·acos(t) after a learner distributes u. Only factor a
// single common symbol; don't expand products, or cancel any denominator.
function foldArcProduct(terms){
  const pi=terms.find(t=>t.d===2n&&!t.bottom.length&&t.top.length===2&&t.top.some(f=>f.name==='pi'));
  if(!pi)return;
  const common=pi.top.find(f=>/^[a-z]$/.test(f.name));
  if(!common)return;
  const mate=terms.find(t=>unit(t)&&t.n===-pi.n&&!t.bottom.length&&t.top.length===2&&
    t.top.some(f=>f.name===common.name)&&t.top.some(f=>f.fn==='arccos'||f.fn==='arcsin'));
  if(!mate)return;
  const rest=t=>product(t.n,t.d,t.top.filter(f=>f.name!==common.name));
  const folded=complement([rest(pi),rest(mate)]);
  if(folded){
    terms.splice(terms.indexOf(pi),1);
    terms[terms.indexOf(mate)]=product(folded.n,folded.d,[common,...folded.top],folded.bottom);
  }
}

function add(items){
  if(items.length===1)return items[0];
  if(items.every(scalar))return items.reduce((a,b)=>product(a.n*b.d+b.n*a.d,a.d*b.d));
  const terms=items.flatMap(summands);
  foldArcProduct(terms);
  if(terms.length===1)return terms[0];
  const arc=complement(terms);
  if(arc)return arc;
  // Choose one orientation for a sum and keep its sign OUTSIDE the factor.
  // Thus (a-b)/(c-d) agrees with (b-a)/(d-c), not (b-a)/(c-d).
  const signature=xs=>xs.map(key).sort().join(',');
  const flipped=terms.map(neg),a=signature(terms),b=signature(flipped);
  return a<=b?atom('sum('+a+')',{terms}):neg(atom('sum('+b+')',{terms:flipped}));
}

function squareBase(x){
  if(x.n===1n&&x.d===1n&&!x.bottom.length&&x.top.length===2&&x.top[0].name===x.top[1].name)
    return product(1n,1n,[x.top[0]]);
}
function absolute(x){
  if(x.n<0n)x=neg(x);
  return scalar(x)||single(x)?.fn==='abs'||squareBase(x)?x:call('abs',x);
}
// Do not approximate a radical: only an exact integer square can collapse.
function exactRoot(n){
  if(n<2n)return n;
  let k=1n<<BigInt(Math.ceil(n.toString(2).length/2));
  for(let y=(k+n/k)/2n;y<k;y=(k+n/k)/2n)k=y;
  return k*k===n?k:null;
}
function squareRoot(x){
  if(scalar(x)){
    if(x.n<0n)invalid();
    const a=exactRoot(x.n),b=exactRoot(x.d);
    if(a!==null&&b!==null)return product(a,b);
  }
  const u=squareBase(x);
  return u?absolute(u):call('sqrt',x); // √(u²) = |u|, not u
}
function logarithm(x,nonzero){
  // ln(1/|u|) and −ln|u| have the same holes. Never drop the modulus.
  if(x.n===1n&&x.d===1n&&!x.top.length&&x.bottom.length===1&&x.bottom[0].fn==='abs')
    return neg(logarithm(product(1n,1n,x.bottom),nonzero));
  // ln(u²) = 2 ln|u| for real nonzero u, NOT (ln u)².
  const base=squareBase(x);
  if(base)x=absolute(base);
  // Half-angle forms only inside ln|...|: the log excludes the extra zeros
  // of tan(u/2), cot(u/2) and tan(π/4 ± u/2) at the original poles.
  const arg=single(x);
  if(x.n===1n&&arg?.fn==='abs'){
    const u=arg.arg;
    if(unit(u)&&u.top.length+u.bottom.length===1){
      const variable=u.top[0]||u.bottom[0];
      if(/^[a-z]$/.test(variable.name)){
        nonzero.add(variable.name);
        if(u.bottom.length){
          const inverted=call('ln',absolute(product(1n,1n,[variable])));
          return {...inverted,n:base?-2n:-1n};
        }
      }
    }
    const pair=summands(u);
    if(pair.length===2){
      const [a,b]=['csc','sec'].includes(single(pair[0])?.fn)?pair:[pair[1],pair[0]];
      const f=single(a),g=single(b);
      if(f?.arg&&g?.arg&&key(f.arg)===key(g.arg)){
        const u=f.arg,half=product(u.n,u.d*2n,u.top,u.bottom);
        const same=a.n===b.n;
        if(f.fn==='csc'&&g.fn==='cot')x=absolute(trigCall(same?'cot':'tan',half));
        if(f.fn==='sec'&&g.fn==='tan')x=absolute(trigCall('tan',add([quarterPi,same?half:neg(half)])));
      }
    }
  }
  const value=call('ln',x);
  return base?{...value,n:2n}:value;
}

function canonical(raw,primitive){
  const tokens=tokenize(raw),nonzero=new Set();
  let i=0;
  const peek=()=>tokens[i],take=()=>tokens[i++];
  function multiply(a,b,divide=false){
    if(divide){
      // Keep even the inner domain restriction of a/(b/c): c must be nonzero.
      for(const f of b.top)nonzero.add(f.fn==='abs'&&single(f.arg)?single(f.arg).name:f.name);
      return product(a.n*b.d,a.d*b.n,a.top.concat(b.bottom),a.bottom.concat(b.top));
    }
    // |u|·|u| = u². Use the same bounded rule as powers; never cancel a divisor.
    const f=a.top[0];
    if(f?.fn==='abs'&&single(a)===f&&single(b)?.name===f.name){
      const square=raised(f.arg,product(2n));
      return a.n===b.n?square:neg(square);
    }
    return product(a.n*b.n,a.d*b.d,a.top.concat(b.top),a.bottom.concat(b.bottom));
  }
  function raised(x,p){
    if(scalar(p)){
      if(p.n<0n)return multiply(product(1n),raised(x,neg(p)),true);
      if(p.n===1n&&p.d===1n)return x;
      if(p.n===1n&&p.d===2n)return squareRoot(x);
      // Bound both the exponent and the resulting work for nested powers.
      if(scalar(x)&&p.d===1n&&p.n>=2n&&p.n<=10n&&
          Math.max(x.n.toString(2).length,x.d.toString(2).length)*Number(p.n)<=512)
        return product(x.n**p.n,x.d**p.n);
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
      if(t==='sqrt')return squareRoot(arg);
      if(t==='ln')return logarithm(arg,nonzero);
      if(t==='exp')return raised(atom('e'),arg);
      if(p&&inverse(p)&&/^(sin|cos|tan)$/.test(t))return trigCall('arc'+t,arg);
      const fn=trigCall(t,arg);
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
    if(terms.some(plusC)){
      const kept=terms.filter(t=>!scalar(t)&&!symbol(t,'pi'));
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
  'bc-double':['T'],'bc-slope':["y'"],'bc-step':['Δy'],'bc-width':['Δx'],
  'bc-rateavg':['Δy/Δx'],'bc-rate':["maxP'"],'bc-speed':['|v(t)|'],
  secva:['x'],cscva:['x'],cotzero:['x'],secperiod:['T'],cscperiod:['T'],cotperiod:['T']
};
const estimates=new Set(['bc-step','bc-e1','bc-e2','bc-back','bc-approx','bc-trap']);
export function rightSide(card,input){
  const parts=input.normalize('NFC').split(/[=＝≈]/);
  if(parts.length===1)return input;
  if(input.includes('≈')&&!estimates.has(card.id))return null;
  // Don't repair a split decimal or mismatched brackets while normalizing labels.
  if(/[\d.]\s+[\d.]|\([^)]*\]|\[[^\]]*\)/.test(parts[0].normalize('NFKC')))return null;
  const label=notation(parts[0]);
  if(parts.length===2&&(!label||leftSides[card.id]?.includes(label)))return parts[1].trim();
  return null;
}

// Whole-answer identities, on the real branches used by this deck. Do not
// distribute a square root across arbitrary factors: √a√b needs a,b >= 0.
// Here (1−x)(1+x) >= 0 already implies both factors are nonnegative.
const radicands=['1-x²','(1-x)(1+x)'];
const semicircle=[
  '√((1-x)(1+x))','√(1-x)√(1+x)','cos(arcsin(x))','sin(arccos(x))'
];
// The slope's domain is open: all representations of the radius are
// positive there. Numerator and denominator can be factored independently.
const slopes=[
  ...semicircle.map(u=>'1/('+u+')'),
  ...radicands.flatMap(q=>[
    '√(1/('+q+'))',
    ...['√(1-x²)',...semicircle].map(u=>'('+u+')/('+q+')')
  ]),
  'sec(arcsin(x))','csc(arccos(x))'
];
// Keep the domain of the integrand. E.g. −cos(x)/sin(x) works where
// −1/tan(x) introduces a new hole at π/2. Never cancel a symbolic factor.
const realForms=new Map([
  ['asin',slopes],['acos',slopes.map(s=>'-('+s+')')],
  ['i-arcsin',semicircle.map(u=>'x arcsin(x)+'+u+'+C')],
  ['icsec',['1/cos(x)+C']],['iccot',['-1/sin(x)+C']],
  ['icsc',['-cos(x)/sin(x)+C']],['bc-isec',['sin(x)/cos(x)+C']]
]);
// Only fixed reference forms are cached, never a learner's answer.
const compiled=new Map();
function sameIdentity(id,actual,primitive){
  const forms=realForms.get(id);
  if(!forms)return false;
  if(!compiled.has(id))compiled.set(id,new Set(forms.map(s=>canonical(s,primitive))));
  return compiled.get(id).has(actual);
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
    return choices.some(answer=>canonical(answer,primitive)===actual)||sameIdentity(card.id,actual,primitive);
  }catch{return false;}
}
