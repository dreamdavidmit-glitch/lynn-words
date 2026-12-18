// Stable keys are independent of lesson order. Only public mathematical facts.
export const cards=[];
function lesson(group,page,rows){
  for(const [id,question,answer,...aliases] of rows)
    cards.push({id,group,page,question,answer,aliases});
}
lesson('三角函数求导',6,[
  ['cos','cos x','−sin x'],['sin','sin x','cos x'],
  ['tan','tan x','sec²x','1/cos²x','1+tan²x'],
  ['cot','cot x','−csc²x','-1/sin²x','-1-cot²x'],
  ['sec','sec x','sec x tan x','sin x/cos²x'],
  ['csc','csc x','−csc x cot x','-cos x/sin²x']
].map(([k,q,...a])=>[k,'d/dx ( '+q+' )',...a]));
lesson('基础求导法则',6,[
  ['pow','d/dx ( xⁿ )','n x^(n−1)'],
  ['apply','d/dx ( 5x⁴ )','20x³'],
  ['product','d/dx ( f(x) · g(x) )','f′(x)g(x) + f(x)g′(x)',"f'g+fg'"],
  ['constant','d/dx ( C )　C 为常数','0'],['x','d/dx ( x )','1'],
  ['exp','d/dx ( eˣ )','e^x'],['ln','d/dx ( ln x )','1/x','x^(-1)'],
  ['expa','d/dx ( aˣ )　a > 0','a^x ln a'],
  ['log','d/dx ( logᵦ x )　b > 0，b ≠ 1','1/(x ln b)','1/x/ln b']
]);
lesson('反函数与近似',7,[
  ['asin','d/dx ( arcsin x )','1/√(1−x²)','(1-x²)^(-1/2)'],
  ['acos','d/dx ( arccos x )','−1/√(1−x²)','-(1-x²)^(-1/2)'],
  ['atan','d/dx ( arctan x )','1/(1+x²)'],
  ['inv','(f⁻¹)′(x)　用反函数表示','1/f′(f^(-1)(x))',"1/f'(f^-1(x))"],
  ['linear','在 a 处线性近似，L(x)','f(a) + f′(a)(x−a)']
]);
lesson('恒等式与倍角',1,[
  ['natural','logₑ x','ln x'],
  ['qt','tan x　用 sin 和 cos 表示','sin x / cos x'],
  ['rs','sec x　写成倒数','1/cos x'],['rc','csc x　写成倒数','1/sin x'],
  ['rt','cot x　写成倒数','1/tan x','cos x/sin x'],
  ['py','cos²x + sin²x','1'],['pt','1 + tan²x','sec²x','1/cos²x'],
  ['pc','1 + cot²x','csc²x','1/sin²x'],
  ['ds','sin(2x)　展开','2 sin x cos x'],
  ['dc','cos(2x)　写出一种倍角展开','cos²x − sin²x','1-2sin²x','2cos²x-1']
]);
lesson('和差角展开','2–3',[
  ['sp','sin(x + y)','sin x cos y + cos x sin y'],
  ['sm','sin(x − y)','sin x cos y − cos x sin y'],
  ['cp','cos(x + y)','cos x cos y − sin x sin y'],
  ['cm','cos(x − y)','cos x cos y + sin x sin y']
]);
lesson('特殊极限',5,[
  ['powerlim','lim (x→+∞) C/xⁿ，n > 0','0'],
  ['slim','lim (x→0) sin(x)/x','1'],
  ['clim','lim (x→0) (cos x − 1)/x','0'],
  ['elim','lim (x→+∞) (1 + 1/x)ˣ','e'],
  ['llim','lim (t→0) ln(1+t)/t','1']
]);
lesson('变化率与凹凸性',4,[
  ['diff','f′(x) = lim (h→0) □　写出差商','(f(x+h)−f(x))/h'],
  ['inc','f′(x) > 0，f 在区间上怎样变化？','递增','increasing','单调递增','严格递增','增'],
  ['dec','f′(x) < 0，f 在区间上怎样变化？','递减','decreasing','单调递减','严格递减','减'],
  ['cup','f′ 递增，f 的凹向？','凹向上','concave up','向上','开口向上'],
  ['cdn','f′ 递减，f 的凹向？','凹向下','concave down','向下','开口向下']
]);
lesson('三角函数图像',8,[
  ['cscperiod','csc x 的最小正周期','2π'],['secperiod','sec x 的最小正周期','2π'],
  ['cotperiod','cot x 的最小正周期','π'],
  ['secva','sec x 在 (0, π) 的竖直渐近线，x = ?','π/2','0.5π'],
  ['cotzero','cot x 在 (0, π) 的零点','π/2','0.5π'],
  ['cscva','csc x 在 (−π, π) 的竖直渐近线，x = ?','0']
]);
