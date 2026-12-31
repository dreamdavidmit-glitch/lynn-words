// The left side of the page is a problem, not a transcript of its pronunciation.
// These are display instructions only; grading and saved card IDs stay separate.
import {m,op,row,expression as expr,typeset} from './notation.js?v=swell91';
import {question} from './coach.js?v=math69';

// An untracked application of the integration-by-parts card. It has no server ID.
export const byParts={
  id:'i-arcsin',group:'分部积分',question:'∫ arcsin(x) dx',
  answer:'x arcsin(x) + √(1−x²) + C',aliases:[],
  voice:'Find the indefinite integral of arcsin(x).',
  cue:'令 u = arcsin(x)，dv = dx。分部积分后，第二项的两个负号相抵，所以根号前是加号。'
};
// These are function values, not a variable times a parenthesized factor.
const at=(name,x)=>row(m('mi',name),op('⁡'),expr('('+x+')'));
const d=()=>m('mi','d');
const differential=v=>row(d(),m('mi',v));
const derivative=x=>row(m('mfrac',d(),differential('x')),op('['),x,op(']'));
const log=(base,x)=>row(m('msub',m('mi','log'),expr(base)),op('⁡'),expr(x));
function integral(f,v='x',lo,hi){
  const symbol=op('∫');
  symbol.setAttribute('largeop','true');
  const gap=m('mspace');gap.setAttribute('width','0.2em');
  return row(lo==null?symbol:m('msubsup',symbol,expr(lo),expr(hi)),expr(f),gap,differential(v));
}
function limit(v,to,f){
  const approach=row(expr(v),op('→'),to==='∞'?row(op('+'),m('mi','∞')):expr(to));
  return row(m('munder',m('mi','lim'),approach),typeof f==='function'?f():expr(f));
}
// Keep the signs visible: ∫ v du is already negative.
export function partsWork(){
  return [
    typeset('x arcsin(x) − ∫ x/√(1−x²) dx',()=>row(expr('x arcsin(x)'),op('−'),integral('x/√(1−x²)'))),
    typeset('∫ x/√(1−x²) dx = −√(1−x²) + C',()=>row(integral('x/√(1−x²)'),op('='),expr('−√(1−x²)+C')))
  ];
}
const limits={
  powerlim:['x','∞','C/xⁿ'],slim:['x','0','sin(x)/x'],clim:['x','0','(cos x−1)/x'],
  elim:['x','∞','(1+1/x)ˣ'],llim:['t','0','ln(1+t)/t'],
  'bc-cont':['x','a','f(x)'],'bc-hole':['x','2','(x²−4)/(x−2)'],
  'bc-squeeze':['x','0','f(x)'],'bc-hop':['x','0','(e^(2x)−1)/x'],
  'bc-capacity':['t','∞',()=>at('P','t')]
};
const conditions={
  constant:'C is constant',expa:'a > 0',log:'x > 0, b > 0, b ≠ 1',ln:'x > 0',natural:'x > 0',
  asin:'|x| < 1',acos:'|x| < 1',iasin:'|x| < 1',iacos:'|x| < 1','bc-sepint':'y ≠ 0',
  inv:'f′ ≠ 0 at the preimage',rt:'sin x ≠ 0, cos x ≠ 0','i-arcsin':'|x| < 1',
  'bc-quot':'v ≠ 0','bc-logcos':'cos x > 0','bc-power':'n ≠ −1',
  'bc-iabs':'x ≠ 0',ia:'a > 0, a ≠ 1',inu:'a > 0',iroot:'a > 0, |x| < a',powerlim:'n > 0',
  'bc-cont':'f is continuous at a','bc-squeeze':'−x² ≤ f(x) ≤ x²',
  'bc-capacity':'P′ = 0.4P(1 − P/800), P(0) > 0'
};
const identities={
  qt:'Use sine and cosine.',rs:'Write as a reciprocal.',rc:'Write as a reciprocal.',rt:'Write as a reciprocal.',
  py:'Simplify.',pt:'Simplify.',pc:'Simplify.',ds:'Expand the double angle.',dc:'Expand the double angle.',
  sp:'Expand the sum.',sm:'Expand the difference.',cp:'Expand the sum.',cm:'Expand the difference.'
};
// English carries the givens for applied problems. The expression is always the
// actual quantity to find; no misleading "=" after a yes/no or theorem question.
const applied={
  inv:['Differentiate the inverse function.',()=>row(m('msup',expr('(f⁻¹)'),op('′')),expr('(x)'))],
  linear:['Linearize f at x = a.',()=>at('L','x')],
  natural:['Write as a natural logarithm.',()=>log('e','x')],
  diff:['Write the difference quotient in h.',()=>row(expr('f′(x)'),op('='),limit('h','0','□')),'→'],
  'bc-def':['Write the difference quotient in x and a.',()=>row(expr('f′(a)'),op('='),limit('x','a','□')),'→'],
  inc:['If f′(x) > 0 on an interval, how does f change?'],
  dec:['If f′(x) < 0 on an interval, how does f change?'],
  cup:['If f′ is increasing, what is the concavity of f?'],
  cdn:['If f′ is decreasing, what is the concavity of f?'],
  cscperiod:['Find the fundamental period of csc x.','T'],
  secperiod:['Find the fundamental period of sec x.','T'],
  cotperiod:['Find the fundamental period of cot x.','T'],
  secva:['Locate the vertical asymptote of sec x in (0, π).','x'],
  cotzero:['Find the zero of cot x in (0, π).','x'],
  cscva:['Locate the vertical asymptote of csc x in (−π, π).','x'],
  'bc-slope':['For y′ = x − y, find the slope at (2, 3).','y′'],
  'bc-flat':['Where does y′ = x − y give a horizontal segment?','y'],
  'bc-sep':['Separate y′ = 2xy for y ≠ 0. Fill in the box.',()=>row(m('mfrac',differential('y'),expr('y')),op('='),expr('□'),differential('x')),'→'],
  'bc-ivp':['Solve y′ = 2xy with y(0) = 3.',()=>at('y','x')],
  'bc-check':['For y = x² + C and y(2) = 7, find C.','C'],
  'bc-step':['Euler’s method: y′ = f(x, y), step size h.',()=>row(m('mi','Δ'),expr('y')),'≈'],
  'bc-e1':['Euler’s method: y′ = x + y, y(0) = 1, h = 0.5.',()=>at('y','0.5'),'≈'],
  'bc-e2':['Euler’s method: y′ = x + y, y(0.5) = 1.5, h = 0.5.',()=>at('y','1'),'≈'],
  'bc-back':['Take one step to the left from (2, 5) with slope 3.',()=>at('y','1.8'),'≈'],
  'bc-growth':['Solve dy/dt = ky with y(0) = A.',()=>at('y','t')],
  'bc-double':['For dy/dt = ky, k > 0 and y(0) > 0, find the doubling time.','T'],
  'bc-logistic':['Fill in the remaining capacity when the limit is M.',()=>row(expr('P′'),op('='),expr('kP(□)')),'→'],
  'bc-peak':['For P′ = kP(M − P), k, M > 0, where is growth fastest?','P'],
  'bc-rate':['Find the maximum growth rate for P′ = 0.02P(80 − P).',()=>row(m('mi','max'),op('⁡'),expr('P′'))],
  'bc-ivt':['f is continuous on [a, b] and f(a) < 0 < f(b). Which theorem guarantees a zero?'],
  'bc-rateavg':['Find the average rate of change of f on [a, b].',()=>m('mfrac',row(m('mi','Δ'),expr('y')),row(m('mi','Δ'),expr('x')))],
  'bc-implicit':['Differentiate x² + y² = 25 for y ≠ 0.',()=>m('mfrac',differential('y'),differential('x'))],
  'bc-speed':['Find the speed when v(t) = −5.',()=>row(op('|'),at('v','t'),op('|'))],
  'bc-faster':['If v < 0 and a < 0, is speed increasing or decreasing?'],
  'bc-approx':['Use the tangent line at x = 2. Given f(2) = 5, f′(2) = 3.','f(2.1)','≈'],
  'bc-mvt':['Apply the Mean Value Theorem on [a, b].','f′(c)'],
  'bc-rolle':['Under Rolle’s theorem, what value is guaranteed?','f′(c)'],
  'bc-evt':['Which theorem guarantees absolute extrema for a continuous function on [a, b]?'],
  'bc-local':['f is continuous at c. If f′ changes from + to −, what extremum occurs at c?'],
  'bc-inflect':['For f(x) = x⁴, is x = 0 a point of inflection?'],
  'bc-width':['Split [a, b] into n equal parts. Find the width.',()=>row(m('mi','Δ'),expr('x'))],
  'bc-trap':['Use one trapezoid with f(0) = 1 and f(2) = 5.',()=>integral('f(x)','x','0','2'),'≈'],
  'bc-ftc':['Evaluate the integral if f is continuous and F′ = f.',()=>integral('f(x)','x','a','b')],
  'bc-bound':['Differentiate the integral.',()=>derivative(integral('sin(t)','t','0','x²'))],
  'bc-lower':['Differentiate the integral.',()=>derivative(integral('e^t','t','x','1'))],
  'bc-parts':['Complete integration by parts.',()=>row(integral('u','v'),op('='),expr('uv'),op('−'),integral('□','u')),'→'],
  'bc-partial':['1 / [(x − 1)(x + 1)] = A / (x − 1) + B / (x + 1). Find A.','A']
};

export function problem(card){
  const {id,question:q}=card;
  const condition=conditions[id];
  const stem=q.split(/[，　]/)[0];
  let [en,body,sign='=']=applied[id]||[];
  let zh=q,constant=false;
  if(limits[id]){
    en='Find the limit.';
    body=()=>limit(...limits[id]);
  }else if(identities[id]){
    en=identities[id];body=stem;
    zh=stem===q?(en.startsWith('Expand')?'展开：':'化简：')+q:q;
  }else if(!en&&q.startsWith('d/dx')){
    en='Differentiate with respect to x.';
    const arg=stem.slice(4).trim().replace(/^\(\s*(.*)\s*\)$/,'$1').trim();
    body=()=>derivative(id==='log'?log('b','x'):id==='bc-logcos'?log('2','(cos x)'):expr(arg));
    zh='对 x 求导：'+q.slice(4).trim()+'。';
  }else if(!en&&q.startsWith('∫')){
    en='Find the indefinite integral.';
    body=()=>id==='bc-sepint'?integral('1/y','y'):integral(stem.slice(1).replace(/\s*dx$/,'').trim());
    zh='求不定积分，别忘了积分常数。';
    constant=true;
  }
  if(id==='i-arcsin')zh='求反正弦函数 arcsin(x) 的不定积分，写出积分常数。';
  if(id==='asin'||id==='acos'||id==='atan')zh='求'+({asin:'反正弦',acos:'反余弦',atan:'反正切'})[id]+'函数对 x 的导数。';
  if(id==='bc-growth')zh='用 t 作自变量，求解 dy/dt = ky，已知 y(0) = A。';
  if(id==='bc-logistic')zh='承载量为 M。已将增长式写成 kP 乘以剩余容量，请填方框。';
  if(id==='bc-bound'||id==='bc-lower')zh='对变限积分求导，注意 x 在'+(id==='bc-bound'?'上限。':'下限。');
  const title=(en||question(card))+(condition?'  '+condition:'');
  const face=()=>typeset(q,()=>typeof body==='string'?expr(body):body());
  return {title,zh,constant,face:body?face:null,sign:body?sign:''};
}
