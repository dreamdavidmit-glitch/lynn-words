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

cases('Principal inverses respect reflection, coefficients and domain holes',[
  ['iasin',['-asin(-x)+C','C+acos(-x)','-sin⁻¹(-x)+C','π/2+acos(-x)+C'],
    ['asin(-x)+C','-acos(-x)+C','-sin(-x)⁻¹+C','-asin(-x)','acos(-x)-C','asin(1/(1/x))+C']],
  ['iacos',['asin(-x)+C','C-acos(-x)','π/2+asin(-x)+C'],['acos(-x)+C','-asin(-x)+C']],
  ['iroot',['acos(-x/a)+C','-asin(x/(-a))+C'],['-acos(-x/a)+C','asin(1/(a/x))+C']],
  ['inu',['atan(-x/a)/(-a)+C','C-atan(-x/a)/a'],['atan(-x/a)/a+C','atan(1/(a/x))/a+C']],
  ['bc-itan',['-tan^{-1}(-x)+C'],['atan(-x)+C','-tan(-x)^(-1)+C','-atan(-x)+2C']],
  ['i-arcsin',['-x*(acos(x)-π/2)+√(1-x²)+C','C+√(1-x²)+x*(acos(-x)-π/2)'],
    ['x*acos(-x)+√(1-x²)+C','x*(acos(x)-π/2)+√(1-x²)+C','x*(C-acos(x))+√(1-x²)+C']],
  ['sin',['cos(-x)'],['-cos(-x)']],['cos',['sin(-x)'],['-sin(-x)']],
  ['sec',['-tan(-x)*sec(-x)'],['tan(-x)*sec(-x)']],
  ['csc',['-cot(-x)csc(-x)'],['cot(-x)csc(-x)']],
  ['is',['ln|tan(x)+sec(-x)|+C'],['ln|tan(-x)+sec(x)|+C']],
  ['ic',['ln|tan(-x/2)|+C'],['ln|csc x-cot(-x)|+C']]
]);

cases('Real absolute values, not signed square roots or cancellation',[
  ['bc-speed',['|-5|','abs(-10/2)','||−5||','|v(t)|=5'],['-5','-|-5|','v(t)=5','|5x|']],
  ['bc-iabs',['ln||x||+C','ln(√(x²))+C','ln|x²|/2+C','ln(|x|²)/2+C'],
    ['ln(-x)+C','ln|x²|+C','ln(√x)+C','ln(√(-x²))+C','ln|x|+C+0/x']],
  ['bc-sepint',['ln(abs(-abs(y)))+C','ln((y²)^(1/2))+C'],['ln(y)+C','|ln y|+C']],
  ['bc-flat',[],['√(x²)','|x|','(x*x)^(1/2)','1/(1/x)']],
  ['bc-implicit',['-x/y'],['-1/(y/x)']],
  ['atan',['1/(1+|x|²)'],['1/(1+|x|)','1/(1+(1/(1/x))²)']]
]);

cases('Match only the displayed quantity and its approximation sign',[
  ['bc-step',['Δy≈f(x,y)h','Δy=h*f(x,y)'],['Δx≈h*f(x,y)','Δy≈h*f(y,x)','Δy≈h*f(x,y)=1']],
  ['bc-width',['Δx=(b-a)/n'],['Δy=(b-a)/n','Δx≈(b-a)/n','Δx=(a-b)/n']],
  ['bc-rateavg',['Δy/Δx=(f(a)-f(b))/(a-b)'],['Δx/Δy=(f(a)-f(b))/(a-b)']],
  ['bc-rate',['max P′=32'],['P′=32']],['bc-e1',['y(0.5)≈3/2'],['y(0 .5)=1.5','y(1)≈1.5']],
  ['bc-e2',['y[1]≈5/2'],['y(1]=5/2','y[1)=5/2']],
  ['bc-approx',['f(2.1)≈53/10'],['f(2. 1)=5.3','f(2.1)≈5.31']],
  ['bc-partial',['½','1×½','1*\\frac{1}{2}'],['1\\,½','１\\;½','1 \\frac{1}{2}','1\\tfrac{1}{2}']]
]);

test('The visible sign and the accepted prefix agree on every card',()=>{
  for(const c of deck.values())assert.equal(matches(c,'≈'+c.answer),problem(c).sign==='≈',c.id);
  assert.match(problem(deck.get('rt')).title,/sin x ≠ 0.*cos x ≠ 0/);
  assert.match(problem(deck.get('inv')).title,/f′ ≠ 0/);
  assert.match(problem(byParts).title,/\|x\| < 1/);
});

cases('Equivalent squares and half angles keep the sign and the original poles',[
  ['is',['ln((sec x+tan x)²)/2+C','-ln|tan(π/4-x/2)|+C','-ln((tan x-sec x)²)/2+C'],
    ['ln|tan(π/4-x/2)|+C','-ln|tan(π/4+x/2)|+C','ln((sec x-tan x)²)/2+C','-ln(tan(π/4-x/2))+C']],
  ['ic',['ln((cot x-csc x)²)/2+C','-ln|cot(-x/2)|+C','-ln((csc x+cot x)²)/2+C'],
    ['ln|cot(x/2)|+C','ln((csc x+cot x)²)/2+C','-ln|cot(x/2+π/4)|+C','-ln(cot(x/2))+C']],
  ['atan',['1/(1+abs(x)*abs(-x))'],['1/(1-|x|*|x|)','1/(1+abs(x)*x)','1/(1+abs(x)*abs(y))']],
  ['bc-iabs',['ln(abs(x)*abs(-x))/2+C'],['ln(-abs(x)*abs(x))/2+C','ln(x*abs(x))/2+C']]
]);

cases('Exact arithmetic, real scalar roots and non-square neighbours',[
  ['bc-speed',['√25','√(3²+4²)','sqrt(100/4)','√(25.0000)','|v(t)|=sqrt(0.25)*10'],
    ['√24','√(25.0000000000000000001)','√(-25)','-√25','5x/x','5+(1/0)','5.00000000000000001']],
  ['bc-partial',['√(1/4)','0.1+0.4','(1/3)+(1/6)'],['√(1/2)','1/(2-2)','1 ½','0.499999999999999999999']],
  ['bc-e1',['y(0.5)≈1+0.5','1+1/2'],['1/1+2','1.50000000000000001']],
  ['bc-rate',['2^5','2⁵'],['5²','-2^5','√(-1024)']]
]);
cases('Scaled complements are exact without dropping a coefficient or changing the root',[
  ['i-arcsin',['πx/2-x arccos(x)+√(1-x²)+C','C+sqrt(1-x^2)-acos(x)*x+x*pi/2',
    'x*acos(-x)-π*x/2+√(1-x²)+C','C+√(1-x²)-(x acos(x)-xπ/2)'],
    ['π/2-x arccos(x)+√(1-x²)+C','πx/2-x arccos(x)-√(1-x²)+C',
    'πx/2-y arccos(x)+√(1-x²)+C','πx/2+x arccos(x)+√(1-x²)+C',
    'πx/2-x arccos(x)+√(1-x²)','πx/2-x arccos(x)+√(1-x²)+x+C',
    'πx/2-x arccos(x)+√(1-x²)+1/x+C','πx/2-x arccos(y)+√(1-x²)+C']]
]);
cases('A reciprocal logarithm needs the right sign, modulus, variable and domain',[
  ['bc-iabs',['-ln|1/x|+C','C-ln(abs(-1/x))','-ln(1/|x|)+C'],
    ['ln|1/x|+C','-ln(1/x)+C','-ln|1/y|+C','-ln|1/(x+1)|+C','-ln|1/x|','-ln|1/(x/(1/y))|+C']],
  ['bc-sepint',['-ln|1/y|+C'],['ln|1/y|+C','-ln|1/x|+C']],
  ['bc-implicit',['-x/y'],['-1/(y/x)']],
  ['bc-flat',['x'],['1/(1/x)']]
]);

cases('The upper unit semicircle has one real branch, including inside a reciprocal',[
  ['asin',[
    '1/√((1-x)(1+x))','1/sqrt((x+1)*(1-x))','((1-x)(x+1))^(-.5)',
    '1/(√(1-x)√(1+x))','1/sqrt(x+1)/sqrt(1-x)',
    '√(1-x²)/(1-x²)','√(1/(1-x²))','\\sqrt{\\frac{1}{(1-x)(1+x)}}',
    '1/cos(asin x)','1/sin(arccos(x))'],[
    '1/√((1-x)(1-x))','1/√((1+x)(x-1))','1/√(1-x)*√(1+x)',
    '1/√(1-x)+√(1+x)','√(1-x²)/(x²-1)','1/(cos(asin x)+1)',
    '1/√((1-x)(1+x))*x/x','1/√(1-x²+1)','1/cos(arccos x)','1/sin(asin x)']],
  ['acos',['-1/√((1+x)(1-x))','-√(1-x²)/(1-x²)','-1/(√(1+x)√(1-x))','-1/cos(asin(-x))'],
    ['1/√((1-x)(1+x))','-√(1-x)/(1+x)','1/(√(1-x)√(1+x))','-1/cos(x)']],
  ['atan',['1/(1+x²)'],['1/√((1-x)(1+x))','1/((1-x)(1+x))','√(1/(1-x²))']]
]);
cases('Integration by parts: equivalent radicals still require x, the plus sign and +C',[
  ['i-arcsin',[
    'x arcsin(x)+√((1-x)(1+x))+C','x asin x+√(1+x)√(1-x)+c',
    'C+sin⁻¹(x)x+√((x+1)(1-x))','x arcsin x+cos(arcsin(x))+C','sin(acos x)+x asin(x)+C',
    'C+√(1-x)√(1+x)+πx/2-x arccos(x)'],[
    'x arcsin(x)−√((1−x)(1+x))+C','x arcsin(x)+√((1−x)(1+x))','arcsin(x)+√((1−x)(1+x))+C',
    'x arcsin x+cos(acos x)+C','x arcsin x+sin(asin x)+C','x arcsin x−sin(acos x)+C',
    'x arcsin(x)+√(1-x)√(1+x)+C+x/x','x arcsin x+√((1-x)(1-y))+C']],
  ['iasin',['arcsin x+C'],['x asin x+sqrt((1-x)(1+x))+C']]
]);
cases('Trig primitives can use a quotient with the same domain, not extra poles',[
  ['icsec',['1/cos x+C','C+1/cos(-x)'],['1/cos x','1/sin x+C','cos⁻¹x+C','(tan x/sin x)+C']],
  ['iccot',['-1/sin x+C','C+1/sin(-x)'],['1/sin x+C','-1/cos x+C','-1/sin x']],
  ['icsc',['-cos x/sin x+C','C+cos(x)/sin(-x)'],['cos x/sin x+C','-1/tan x+C','-cos x/sin x']],
  ['bc-isec',['sin x/cos x+C','C+sin(x)/cos(x)'],['cos x/sin x+C','1/cot x+C','sin x/cos x','sin x/cos x+x/x+C']]
]);
cases('Rationalised slopes: either or both occurrences may be factored on −1 < x < 1',[
  ['asin',['√((1+x)(1-x))/(1−x²)','√(1−x²)/((1+x)(1-x))','√(1−x)√(1+x)/(1−x²)',
    '√(1-x²)/(1-x)/(1+x)','√(1-x²)/(1−x)/(x+1)','√(1+x)√(1-x)/((1−x)(1+x))'],
   ['√(1−x²)/(1-x)*(1+x)','√((1-x)(1+x))/(1+x²)','√(1-x)√(1+x)/(1-x)',
    '√(1−x²)/(1-x)/(x-1)','√(1-x²)/(x²−1)','√(1-x²)/((1-x)(1+x))*x/x']],
  ['acos',['-√((1+x)*(1-x))/(1-x²)','√(1-x²)/(x²−1)','-√(1-x)√(1+x)/(1−x²)'],
   ['√((1+x)(1-x))/(1−x²)','-√(1-x²)/(1+x²)','-√(1-x²)/(1−x)(1+x)']]
]);
