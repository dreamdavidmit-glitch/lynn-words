import {cards as base} from './ap7.js';
import {due} from './schedule.js';


const extra=[
 ['iasin',14,'∫ 1/√(1−x²) dx','arcsin x + C','Integrate one over the square root of one minus x squared.','根号配减号，反正弦；在 −1 < x < 1 上成立。','arcsin(x)+C','asin(x)+C'],
 ['iacos',14,'∫ −1/√(1−x²) dx','arccos x + C','Integrate negative one over the square root of one minus x squared.','换成负号就能认出反余弦，也可写负的反正弦。','arccos(x)+C','acos(x)+C','-arcsin(x)+C','-arcsin x+C'],
 ['icsec',14,'∫ sec x tan x dx','sec x + C','Integrate secant x times tangent x.','求导 sec 会多出 tan，积分反过来。'],
 ['icsc',14,'∫ csc²x dx','−cot x + C','Integrate cosecant squared x.','余切求导自带负号，所以这里写负余切。'],
 ['iccot',14,'∫ csc x cot x dx','−csc x + C','Integrate cosecant x times cotangent x.','对负余割求导，两个负号抵消。'],
 ['it',10,'∫ tan x dx','−ln|cos x| + C','Integrate tangent x.','写成 sin x / cos x，分母求导差一个负号。','ln|sec x|+C'],
 ['ict',10,'∫ cot x dx','ln|sin x| + C','Integrate cotangent x.','写成 cos x / sin x，分子正是分母的导数。','-ln|csc x|+C'],
 ['is',10,'∫ sec x dx','ln|sec x + tan x| + C','Integrate secant x.','先乘除同一个 sec x + tan x，再看分子是不是分母的导数。','-ln|sec x-tan x|+C'],
 ['ic',10,'∫ csc x dx','ln|csc x − cot x| + C','Integrate cosecant x.','余割配余切。记住里面用减号，或外面负号里面加号。','-ln|csc x+cot x|+C'],
 ['ia',14,'∫ aˣ dx，a > 0 且 a ≠ 1','a^x/ln a + C','Integrate a to the power x, for positive a other than one.','求导乘 ln a，积分就除以 ln a。'],
 ['inu',10,'∫ 1/(a²+x²) dx，a > 0','arctan(x/a)/a + C','Integrate one over a squared plus x squared, where a is positive.','把 x 缩放成 x/a，外面还要乘 1/a。','(1/a)arctan(x/a)+C'],
 ['iroot',14,'∫ 1/√(a²−x²) dx，a > 0','arcsin(x/a) + C','Integrate one over the square root of a squared minus x squared, where a is positive.','根号使缩放系数抵消，外面没有 1/a。']
].map(([id,page,question,answer,voice,cue,...aliases])=>({id,unit:6,group:'特殊积分',page,question,answer,voice:voice+' Include the constant.',cue,aliases}));
export const cards=[...base.map(c=>({...c})),...extra];
const pairs=[
 ['atan','bc-itan','Arctangent','反正切','加号、没有根号。导数是分式；从分式往回积分，补上 + C。'],
 ['asin','iasin','Arcsine','反正弦','减号、有根号。和容易混的 arctan 放在一起比较。'],
 ['acos','iacos','Arccosine','反余弦','沿用反正弦的分母，注意前面的负号。'],
 ['tan','bc-isec','Tangent','正切','正切求导变正割平方，反过来积分回到正切。'],
 ['sec','icsec','Secant','正割','sec 保留自己，再乘 tan。'],
 ['cot','icsc','Cotangent','余切','余切求导为负，积分正的 csc² 得负余切。'],
 ['csc','iccot','Cosecant','余割','余割求导为负，积分正的 csc cot 得负余割。'],
 ['sin','bc-icos','Sine','正弦','正弦求导变余弦。'],
 ['cos','bc-isin','Cosine','余弦','余弦求导有负号，所以正弦积分也有负号。'],
 ['ln','bc-iabs','Natural logarithm','自然对数','求导写 1/x，积分要记得绝对值。'],
 ['expa','ia','Exponential','指数函数','求导乘 ln a，积分除以 ln a。'],
 ['it','ict','Tangent integrals','正切与余切积分','写成分式，看分母的导数与分子是否差一个负号。'],
 ['is','ic','Secant integrals','正割与余割积分','注意对数内的加减号和绝对值。'],
 ['inu','iroot','Scaled forms','带参数的反三角积分','反正切外面有 1/a，反正弦外面没有。']
];
const cues=[
  'Look for a plus sign and no square root. Reverse the derivative to integrate.',
  'A minus sign under a square root points to arcsine.',
  'Same denominator as arcsine, but with a minus sign in front.',
  'Tangent differentiates to secant squared. Read that backwards to integrate.',
  'Keep secant and multiply by tangent.',
  'Cotangent gives negative cosecant squared. Watch the sign going back.',
  'Cosecant keeps itself and picks up negative cotangent.',
  'Sine gives cosine. Reverse the pair to find the antiderivative.',
  'Cosine gives negative sine. Keep the minus sign when integrating sine.',
  'One over x goes back to a logarithm. Remember the absolute value.',
  'Multiply by the natural log of the base to differentiate; divide to integrate.',
  'Rewrite the quotient and compare the numerator with the derivative of the denominator.',
  'Inside the logarithm, pair secant with plus tangent, cosecant with minus cotangent.',
  'Scale x by a. Only the arctangent form needs an extra factor of one over a.'
];
export const specials=pairs.flatMap(([a,b,en,zh,tip],i)=>[a,b].map(id=>{
  const c=cards.find(x=>x.id===id);
  c.pair={en,zh,tip,cue:cues[i]};
  return c;
}));
export const bj=ms=>Math.floor((ms+28800000)/86400000);
export function daily(items,limit,now){
  const today=bj(now),order=[...new Set([...specials,...cards])];
  const learned=c=>items[c.id]?.tries>0;
  const count=order.filter(c=>learned(c)&&bj(items[c.id].first)===today).length;
  const yesterday=order.filter(c=>{
    const s=items[c.id];
    return learned(c)&&bj(s.first??s.last)===today-1&&bj(s.last)<today;
  });
  const fresh=order.filter(c=>!learned(c)).slice(0,Math.max(0,limit-count));
  // On a missed day, recover a small number of overdue first reviews.
  const missed=order.filter(c=>{
    const s=items[c.id];
    return s?.first!=null&&bj(s.first)<today-1&&bj(s.last)===bj(s.first)&&due(s)<=now;
  }).sort((a,b)=>items[a.id].first-items[b.id].first);
  const madeUp=order.filter(c=>items[c.id]?.catchUp===today).length;
  return {review:yesterday.length?yesterday:missed.slice(0,Math.max(0,2-madeUp)),catchUp:!yesterday.length&&missed.length>0,fresh,count};
}
