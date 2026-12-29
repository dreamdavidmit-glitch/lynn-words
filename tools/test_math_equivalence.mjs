import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cards} from '../math/daily-formulas.js';
import {matches,notation,readableFormula,rightSide} from '../math/check.js';
import {byParts,problem} from '../math/paper.js';

// Grade the real extra question without expanding the synced ID set.
const deck=new Map([...cards,byParts].map(c=>[c.id,c]));
test('Visual practice covers the existing deck; the extra integral stays local',()=>{
  assert.equal(cards.length,113);
  assert.equal(deck.size,cards.length+1);
  assert.equal(byParts.id,'i-arcsin');
  assert.equal(deck.get('iasin').answer,'arcsin x + C');
  for(const c of deck.values()){
    const p=problem(c);
    assert.ok(p.title.trim()&&p.zh.trim(),c.id);
    assert.equal(Boolean(p.face),!/[\u4e00-\u9fff]/.test(c.answer),c.id);
    assert.equal(p.constant,/\+\s*C$/.test(c.answer),c.id);
    for(const s of [c.answer,...c.aliases]){
      assert.ok(matches(c,s),c.id+': '+s);
      if(p.face)assert.ok(readableFormula(rightSide(c,s)),c.id+': '+s);
    }
  }
  for(const bad of ['√(x','|x','1/(1+x+)','3^()','sin','x+','1/□'])assert.equal(readableFormula(bad),false,bad);
});

function cases(title,rows){
  const n=rows.reduce((sum,[,yes,no])=>sum+yes.length+no.length,0);
  test(title+' ('+n+')',()=>{
    const errors=[];
    for(const [id,yes,no] of rows){
      const card=deck.get(id);
      assert.ok(card,id);
      for(const [expected,inputs] of [[true,yes],[false,no]]){
        for(const input of inputs){
          if(matches(card,input)!==expected)errors.push([expected?'FN':'FP',id,input]);
        }
      }
    }
    assert.deepEqual(errors,[]);
  });
}

cases('Prefix and wording agree with the question that is visible',[
  ['bc-ftc',['F(b)-F(a)'],['F(B)-F(A)','f(b)-f(a)']],
  ['bc-growth',['y(t)=Ae^(kt)'],['Ae^(kx)','y(x)=Ae^(kt)']],
  ['bc-logistic',['M-P'],['1-P/M']],
  ['bc-isin',['-cos(x)+C'],['-cos(x)+K']],
  ['bc-ivp',['y=3e^(x²)','y(x)＝3exp(x²)'],['t=3e^(x²)','y=x=3e^(x²)']],
  ['secva',['x=π/2'],['t=π/2']],
  ['iasin',['asin(x)+π/2+C'],['a sin(x)+C']],
  ['bc-ivt',['零点存在定理'],['最值定理']],
  ['bc-evt',['闭区间最值定理'],['零点定理']],
  ['bc-local',['局部极大值'],['局部极小值']],
  ['inc',['严格单调递增'],['单调递减']],
  ['dec',['单调递减'],['严格单调递增']],
  ['cup',['concave upwards'],['concave downward']],
  ['cdn',['concave downward'],['concave upward']]
]);

cases('Precedence, reciprocal and root scope',[
  ['atan',['(1+x²)^(-1)','(x²+1)⁻¹','1÷[x*x+1]','１／（１＋ｘ²）','1/(1-(-x²))',
    '\\frac{1}{1+x^{2}}','\\dfrac{1}{\\left(x^2+1\\right)}'],
    ['1/1+x²','1/1+x^2','(1+x)^(-2)','1/(1-x²)','(1+x²)^1','1/(1+x²]','1/[1+x²)','1/(1+x₂)','1/(1−x)²']],
  ['asin',['1/(1-x²)^.5','1/((1-x^2)^(1/2))','(1-x²)^(-0.5)','(1-x²)^{-1/2}',
    '1/√(1-x*x)','(√(1−x²))⁻¹','1/(1-x²)^½','(1-x²)^{-\\frac{1}{2}}','\\frac{1}{\\sqrt{1-x^2}}'],
    ['(1-x²)^-1/2','1/(1-x²)^1/2','1/√1-x²','√(1-x²)','1/√(1+x²)','1/√(x²-1)','1/(1-x²)','-1/√(1-x²)']],
  ['acos',['1/(-√(1-x²))','-(1-x²)^(-1/2)','-1 / (1-x²)^0.50'],
    ['1/√(1-x²)','(-1+x²)^(-1/2)','(-√(1-x²))²']],
  ['pow',['xⁿ⁻¹·n','n(x^{n-1})','x^(-1+n)*n'],['nx^n-1','n(xⁿ)-1','n*x^(-n+1)']],
  ['apply',['20*x*x*x','x³×20'],['20*x^2','(20x)^3','20x₃']]
]);

cases('Function inverse is not a reciprocal; integrals need +C',[
  ['iasin',['arcsin(x)+C','asin x+c','sin^{-1} x+C','sin^(-1)(x)+C','sin⁻¹x+C',
    'C+arc sin (x)','\\sin^{-1}\\left(x\\right)+C'],
    ['a sin(x)+C','a*sin(x)+C','(sin(x))^-1+C','sin(x)⁻¹+C','1/sin(x)+C','sin^-10(x)+C',
      'arcsin(x)','arcsin x-C','arcsin x±C','arcsin x+C+C','arcsin(x+C)','x arcsin x+√(1−x²)+C']],
  ['iacos',['-asin x + c','cos^{-1}x+C','-sin^(-1)(x)+C','C−arcsin(x)'],
    ['a cos(x)+C','sin^{-1}x+C','-arccos(x)+C','cos(x)^-1+C']],
  ['bc-itan',['atan x+C','tan^{-1}(x)+C','C+tan⁻¹ x'],
    ['a tan(x)+C','tan(x)^(-1)+C','1/tan x+C','atan(x)','tan^-1(x)+2C']],
  ['i-arcsin',['x arcsin(x) + √(1−x²) + C','x asin x + sqrt(1-x^2)+c',
    'sin^(-1)(x)*x+(1-x^2)^(1/2)+C','C + (1−x²)^0.5 + xsin⁻¹x',
    'x·sin^{-1}(x)+(1-x²)^{\\frac{1}{2}}+C','\\frac{x\\arcsin(x)}{1}+\\sqrt{1-x^{2}}+C',
    '(asin(x) x)+((1-x²)^((2)/(4)))+C'],
    ['asin(x)+C','1/√(1-x²)','x a sin(x)+√(1-x²)+C','x sin(x)^(-1)+√(1-x²)+C',
      'x arcsin(x)−√(1-x²)+C','x arcsin(x)+√(1+x²)+C','x arcsin(x)+1/√(1-x²)+C',
      'x arcsin(x)+√(1-x²)','x arcsin(x)+√(1-x²+C)','x arcsin(x)+(1-x²)^1/2+C','x arcsin(x)+√1-x²+C']]
]);

cases('Exact fractional coefficients, nested fractions and sign',[
  ['log',['(1/x)*(1/ln(b))','(x ln b)⁻¹','1/ln b/x','(1/ln b)/x','\\frac{\\frac{1}{x}}{\\ln b}'],
    ['1/x ln b','1/(x/ln b)','1/(x*ln(b)+1)','ln b / x']],
  ['bc-implicit',['x/(-y)','x*(-1/y)','-(x/y)','(-2x)/(2y)'],['x/y','-y/x','-x/(-y)']],
  ['bc-logcos',['-sin(x)/cos(x)/ln(2)','tan x/(-ln 2)'],['-sin(x)/cos(x)*ln 2','tan x/ln 2']],
  ['bc-iexp',['exp(3*x)/3+C','1/3*e^(3x)+C','e^(3x)/(3/1)+C','2e^{x*3}/6+C',
    '\\frac{1}{3}e^{3x}+C','C+e^(3x)*((1/2)/(3/2))'],
    ['e^3x/3+C','3e^(3x)+C','e^(3x)/(3+C)','e^(3x)/3','0.3333333333333333e^(3x)+C']],
  ['inu',['atan((x)/(a))*(1/a)+C','(1/a)tan^{-1}(x/a)+C',
    '\\frac{\\arctan\\left(\\frac{x}{a}\\right)}{a}+C'],
    ['arctan(x/a)+C','arctan(x)/a+C','a tan(x/a)/a+C','atan(x/a)*a+C','atan(a/x)/a+C']],
  ['iroot',['asin(x/a)+C','sin^{-1}((1/a)x)+C'],['asin(x/a)/a+C','asin x/a+C']],
  ['bc-power',['C+xⁿ⁺¹/(1+n)','(1/(n+1))x^(n+1)+C','\\frac{x^{n+1}}{n+1}+C'],
    ['x^(n+1)/n+1+C','x^n+1/(n+1)+C','x^(n+1)/(n+1+C)']],
  ['secva',['pi*1/2','½π','(3π/2)/3','π/(6/3)'],['1/(2π)','2/pi','π/0']],
  ['bc-partial',['2/4','.5000','1/(4/2)','(1/4)/(1/2)','-5/-10'],['0.50000000000000001','2/0','0/0','1/(2/0)']]
]);

cases('Card semantics, arguments and domain guards',[
  ['tan',['cos(x)^(-2)','sec(x)*sec(x)','1/(cos(x)cos(x))'],['sec x²','1/cos(x²)','cos⁻¹(x)²']],
  ['bc-sub',['sin(x*x)+C','C+sin x²'],['sin² x+C','sin(x)^2+C','sin x*C']],
  ['bc-iabs',['ln(abs(x))+C','ln|−x|+C'],['ln x+C','|ln x|+C','ln|x+C|','ln|x|']],
  ['is',['ln|tan x+sec x|+C','-ln|tan(x)-sec(x)|+C'],['ln(sec x+tan x)+C','ln|sec x-tan x|+C']],
  ['bc-step',['(h)f(x,y)','f(x,y)·h'],['h*f(y,x)','h*f(xy)','h*f(x,)']],
  ['inv',["1/f′(f⁻¹(x))","(f'(f^(-1)(x)))^-1"],["1/f'(x/f)","1/f'(1/f(x))","1/f(x)"]],
  ['bc-mvt',['(f(a)-f(b))/(a-b)','-(f(b)-f(a))/(a-b)'],['(f(a)-f(b))/(b-a)','f(b)-f(a)/(b-a)']],
  ['bc-ftc',['-F(a)+F(b)','-(F(a)-F(b))'],['f(b)-f(a)','F(b)-f(a)','F(a)-F(b)','F(b)-F(a)+C']],
  ['inc',['increasing','严格递增'],['decreasing','increase','ing*increas']],
  ['bc-ivt',['Intermediate Value Theorem','ivt'],['MVT','value intermediate theorem']],
  ['bc-rate',['32.00','64/2'],['3 2','3.2','32..0','32.0.1','3²','3₂']],
  ['x',['1.0'],['₁','1/0','x/x','(1-x)/(1-x)','0^0','1.0.1','1+','()','1□','1'.repeat(129)]],
  ['bc-flat',['x','+x'],['1/(1/x)','√(x²)','x*y/y','x/0','x+0/0','x;alert(1)','x()']]
]);

test('Shared presentation notation stays unchanged',()=>{
  assert.equal(notation(' [ −x² ÷ π ] ⋅ eˣ '),'(-x^2/π)*e^x');
  assert.equal(notation('sin⁻¹ x + C'),'sin^(-1)x+C');
  assert.equal(notation('sin^{-1}(x)+C'),'sin^{-1}(x)+C');
});

cases('Keep function boundaries and reject incomplete or ambiguous expressions',[
  ['bc-ivp',['3*exp(x^2)','exp(x*x)·3'],['3*e*x*p*x^2','3 e x p(x²)','3*exp+x²','3*exp(x)²']],
  ['bc-growth',['A*exp(k*t)','exp(tk)A'],['A*e*x*p*k*t','Aexp(k+x)','Aexp(kx)']],
  ['inv',["1/f'(f^{-1}(x))"],["1/f'(x*f^(-1))","1/f'(f^(-1)*x)"]],
  ['bc-step',['f(x,y)*h','(h f(x,y))','(f(x,y)h)'],['f(y,x)*h','h*f(x,y,z)']],
  ['sin',['cos(+x)'],['cos+x','cosx1']],
  ['bc-partial',['½'],['1 ½','１½','1½']],
  ['iroot',['asin(x/a)+C'],['a sin(x/a)+C','a\\,sin(x/a)+C']],
  ['iasin',['asin(+x)+C'],['sin^-1+x+C','arcsin+x+C','arcsin x+C1','arcsin x+K','sin^-1+C']]
]);

cases('Real log identities and principal inverses keep their scope',[
  ['iasin',['-arccos(x)+C','C-cos⁻¹(x)'],['arccos(x)+C','-acos(x)','-acos(x)*x+C','-acos(x+C)']],
  ['iroot',['-acos(x/a)+C'],['-acos(x/a)/a+C','-acos(x)+C']],
  ['i-arcsin',['x*(pi/2-arccos(x))+sqrt(1-x^2)+C'],
    ['-x*acos(x)+sqrt(1-x^2)+C','x*(π/2+acos(x))+√(1-x²)+C','x*(C-acos(x))+√(1-x²)+C']],
  ['bc-iabs',['ln(x²)/2+C','C+0.5ln(x*x)'],['ln(x)^2/2+C','ln(x²)+C','ln(-x²)/2+C','ln(x²)/2']],
  ['bc-sepint',['ln(y^2)/2+C'],['ln(x^2)/2+C','ln(y)/2+C']],
  ['ic',['ln|tan(x/2)|+C'],['ln(tan(x/2))+C','ln|tan(x/2+π/4)|+C','ln|csc x−cot y|+C']],
  ['is',['ln|tan(π/4+x/2)|+C'],['ln|tan(x/2)|+C','ln(tan(x/2+π/4))+C','ln|tan(x/2-π/4)|+C','ln|sec x+tan y|+C']]
]);
