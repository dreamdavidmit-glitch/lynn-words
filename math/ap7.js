// Independently phrased recall prompts. Page numbers refer to the teacher's 23-page handout.
import {cards as original} from './cards.js';
export const units=['前置 · 三角与对数','极限与连续','导数定义与法则','复合、隐式与反函数','变化率与近似','导数与函数分析','积分与累积','微分方程'];
const prior={'三角函数求导':2,'基础求导法则':2,'反函数与近似':3,'特殊极限':1,'变化率与凹凸性':5};
export const cards=original.map(c=>({...c,unit:c.id==='diff'?2:c.id==='linear'?4:(prior[c.group]||0)}));
function add(unit,topic,rows){
  for(const [id,page,question,answer,voice,cue,...aliases] of rows)
    cards.push({id:'bc-'+id,unit,group:topic,page,question,answer,voice,cue,aliases});
}
add(7,'斜率场与分离变量',[
 ['slope',22,'y′ = x − y，在 (2, 3) 的斜率','−1','For y prime equals x minus y, find the slope at two, three.','代入点的横、纵坐标，算的是斜率，不是函数值。'],
 ['flat',22,'y′ = x − y，水平线段满足 y = ?','x','Where is the slope zero for y prime equals x minus y? Solve for y.','水平表示斜率为零，令右侧等于零。'],
 ['sep',22,'y′ = 2xy，y ≠ 0。分离后 dy/y = □ dx','2x','Separate y prime equals two x y. What multiplies d x after dividing by y?','除以 y 前单独检查 y = 0，它也是解。'],
 ['sepint',6,'∫ dy/y = ?','ln|y| + C','Integrate one over y with respect to y. Include the constant.','绝对值保留负值区间；两边积分只需写一个常数。','ln(abs(y))+C'],
 ['ivp',22,'y′ = 2xy，y(0) = 3，求 y','3e^(x²)','Solve y prime equals two x y, given y of zero equals three.','先得 ln|y| = x² + C，再用初值确定系数。','3exp(x²)'],
 ['check',22,'y = x² + C，y(2) = 7，求 C','3','If y is x squared plus C and y of two is seven, find C.','代初值后还要把解代回原方程核对。']
]);
add(7,'欧拉法 · Euler',[
 ['step',7,'y′ = f(x,y)，步长 h。从 (x,y) 出发，Δy ≈ ?','h f(x,y)','Give the Euler change in y with step h and slope f of x, y.','斜率乘横向步长。这只是改变量，还没加旧的 y。','f(x,y)h','h*f(x,y)'],
 ['e1',7,'y′ = x + y，y(0) = 1。h = 0.5，估算 y(0.5)','1.5','Use Euler with step one half for y prime equals x plus y, starting at zero, one. Estimate y at one half.','从左端取斜率 0 + 1，更新为 1 + 0.5 × 1。','3/2'],
 ['e2',7,'同一方程 y′ = x + y。从 (0.5, 1.5) 再走 0.5，估算 y(1)','2.5','For y prime equals x plus y, step from point five, one point five to x equals one using Euler.','每一步重算斜率：1.5 + 0.5 × (0.5 + 1.5)。','5/2'],
 ['back',7,'y′ = 3，从 (2, 5) 向左走到 x = 1.8，估算 y','4.4','From two, five, use slope three and step back to x equals one point eight. Estimate y.','向左时 h = −0.2，变化量为负。','22/5']
]);
add(7,'指数与 Logistic 模型',[
 ['growth',6,'y′ = ky，y(0) = A，求 y','Ae^(kt)','Solve d y over d t equals k y with initial value A.','相对增长率恒定，系数是 t = 0 的初值。','Aexp(kt)'],
 ['double',6,'y′ = ky，k > 0，正初值翻倍需要多久？','ln(2)/k','Find the doubling time for positive continuous growth rate k.','两边消去初值，解 e^(kt) = 2。','ln2/k'],
 ['logistic',7,'容量 M，按老师的 k 记法，补全 P′ = kP(□)','M − P','In the logistic model k times P times remaining capacity, what is the remaining capacity if the limit is M?','另一写法 rP(1−P/M) 中，r = kM。'],
 ['peak',7,'P′ = kP(M−P)，k、M > 0。增长最快时 P = ?','M/2','At what population is logistic growth fastest with carrying capacity M?','P′ 是关于 P 的开口向下抛物线，顶点在两个零点中间。','0.5M'],
 ['rate',7,'P′ = 0.02P(80−P)，最大增长率是多少？','32','Find the maximum rate for point zero two times P times eighty minus P.','问的是增长率，把 P = 40 代回右边。'],
 ['capacity',7,'P′ = 0.4P(1−P/800)，P(0) > 0。长期极限？','800','Find the limiting population for positive initial data and growth rate point four P times one minus P over eight hundred.','非零平衡解是承载量，别把 0.4 当成容量。']
]);
add(1,'连续与介值定理',[
 ['cont',8,'f 在 a 连续，lim(x→a) f(x) = ?','f(a)','If f is continuous at a, what is its limit as x approaches a?','函数值存在，左右极限都存在，且三者相等。'],
 ['hole',20,'lim(x→2) (x²−4)/(x−2)','4','Find the limit of x squared minus four over x minus two as x approaches two.','先因式分解，再在 x ≠ 2 的附近约分。'],
 ['ivt',1,'f 在 [a,b] 连续，f(a)<0<f(b)。哪条定理保证存在零点？','介值定理','Which theorem guarantees a root for a continuous function with opposite signs at the endpoints?','只保证至少一个零点，不保证唯一。','IVT','intermediate value theorem','中间值定理'],
 ['squeeze',8,'−x² ≤ f(x) ≤ x²，求 x→0 时 f 的极限','0','If f lies between negative x squared and x squared, find its limit at zero.','夹逼定理要求上下界趋向同一个数。']
]);
add(2,'差商与商法则',[
 ['def',1,'f′(a) = lim(x→a) □，写出差商','(f(x)−f(a))/(x−a)','Give the difference quotient using x and a for the derivative at a.','分子、分母要按相同方向相减。'],
 ['quot',9,'d/dx (u/v)，v ≠ 0',"(u′v−uv′)/v²",'Give the quotient rule for u divided by v.','上导乘下减上乘下导，分母整体平方。'],
 ['rateavg',4,'[a,b] 上 f 的平均变化率','(f(b)−f(a))/(b−a)','Give the average rate of change of f from a to b.','这是割线斜率，不是函数的平均值。']
]);
add(3,'链式与隐式求导',[
 ['chain',1,'d/dx f(g(x))','f′(g(x))g′(x)','Differentiate f of g of x.','外层求导保留内层，再乘内层导数。'],
 ['tan2',16,'d/dx tan(2x)','2sec²(2x)','Differentiate tangent of two x.','内层 2x 的导数是 2。','2/cos²(2x)'],
 ['logcos',15,'d/dx log₂(cos x)，cos x > 0','−tan x/ln 2','Differentiate log base two of cosine x.','换底后用链式法则，保留分母 ln 2。','-sin(x)/(cos(x)ln(2))'],
 ['implicit',4,'x² + y² = 25，y ≠ 0，求 dy/dx','−x/y','Find d y over d x on the circle x squared plus y squared equals twenty five.','2x + 2y y′ = 0；对 y² 求导时要乘 y′。']
]);
add(4,'运动与洛必达法则',[
 ['speed',6,'速度 v(t) = −5，速率是多少？','5','If velocity is negative five, find speed.','speed 是速度的绝对值，不带方向。'],
 ['faster',6,'v < 0 且 a < 0，速率在增大还是减小？','增大','When velocity and acceleration are both negative, is speed increasing or decreasing?','速度和加速度同号，速率增大。','increasing','加速','增加','递增'],
 ['approx',4,'f(2)=5，f′(2)=3，线性估算 f(2.1)','5.3','Use linearization at two with value five and slope three to estimate f at two point one.','从已知值出发，加上斜率乘 0.1。','53/10'],
 ['hop',9,'lim(x→0) (e^(2x)−1)/x','2','Find the limit at zero of e to the two x minus one, all over x.','这里是 0/0 型，分子分母分别求导，再取极限。']
]);
add(5,'定理与极值',[
 ['mvt',1,'满足微分中值定理条件，f′(c) = ?（区间 [a,b]）','(f(b)−f(a))/(b−a)','Under the mean value theorem on a to b, what does f prime of c equal?','闭区间连续、开区间可导，某处切线斜率等于割线斜率。'],
 ['rolle',1,'满足罗尔定理条件，可保证存在 c 使 f′(c) = ?','0','Under Rolle’s theorem, what derivative value is guaranteed inside the interval?','在中值定理的条件上再加两端函数值相等。'],
 ['evt',1,'闭区间连续函数必取到最大值、最小值，叫什么定理？','最值定理','Which theorem guarantees both absolute extrema for a continuous function on a closed interval?','求绝对最值时比较端点与区间内部所有临界点的函数值。','EVT','extreme value theorem','极值定理'],
 ['local',21,'f 在 c 连续，f′ 在 c 两侧从正变负，c 处是什么极值？','极大值','If the derivative changes from positive to negative at a continuous point, which local extremum occurs?','先升后降。单凭 f′(c) = 0 还不能下结论。','极大','local maximum','相对极大值','局部最大值'],
 ['inflect',21,'f(x)=x⁴，x=0 是拐点吗？','不是','Is zero an inflection point of x to the fourth?','f″ = 12x²，两侧都凹向上。二阶导数为零并不充分。','否','no','不']
]);
add(6,'原函数与常数',[
 ['power',2,'∫ xⁿ dx，n ≠ −1','x^(n+1)/(n+1) + C','Integrate x to the n for n not equal to negative one. Include the constant.','指数加一再除以新指数，n = −1 单独用对数。'],
 ['isin',2,'∫ sin x dx','−cos x + C','Integrate sine x. Include the constant.','对负余弦求导，负号刚好相消。'],
 ['icos',2,'∫ cos x dx','sin x + C','Integrate cosine x. Include the constant.','可对答案求导验算，不定积分记得常数。'],
 ['isec',14,'∫ sec²x dx','tan x + C','Integrate secant squared x. Include the constant.','从正切函数的导数反推。'],
 ['itan',10,'∫ 1/(1+x²) dx','arctan x + C','Integrate one over one plus x squared. Include the constant.','分母是平方和，不是根号下的平方差。','atan(x)+C','arctan(x)+C'],
 ['iexp',10,'∫ e^(3x) dx','e^(3x)/3 + C','Integrate e to the three x. Include the constant.','内层是线性函数，除以它的斜率 3。','(1/3)e^(3x)+C'],
 ['iabs',10,'∫ 1/x dx，x ≠ 0','ln|x| + C','Integrate one over x on either side of zero. Include the constant.','对数内要有绝对值，结果在不跨零的区间内成立。','ln(abs(x))+C']
]);
add(6,'黎曼和与微积分基本定理',[
 ['width',3,'把 [a,b] 等分为 n 段，Δx = ?','(b−a)/n','Give the width of n equal pieces of the interval from a to b.','区间总长度除以小段数，不是除以端点数。'],
 ['trap',3,'f(0)=1，f(2)=5，用一个梯形估算从 0 到 2 的积分','6','Use one trapezoid from zero to two with endpoint heights one and five. Estimate the integral.','两端高度取平均再乘区间长度；不等宽时分段算。'],
 ['ftc',6,'F′ = f，∫ₐᵇ f(x) dx = ?','F(b)−F(a)','If capital F is an antiderivative of f, evaluate the integral from a to b.','先上限后下限，定积分不加常数。'],
 ['bound',6,'d/dx ∫₀ˣ² sin(t) dt　（上限 x²）','2x sin(x²)','Differentiate the integral of sine t from zero to x squared.','上限代入被积函数，再乘上限的导数。'],
 ['lower',7,'d/dx ∫ₓ¹ eᵗ dt','−e^x','Differentiate the integral of e to the t from x to one.','变量出现在下限，调换积分限带来负号。'],
 ['sub',10,'∫ 2x cos(x²) dx','sin(x²) + C','Integrate two x cosine of x squared. Include the constant.','令 u = x²，则 du = 2x dx。'],
 ['parts',10,'分部积分：∫ u dv = uv − ∫ □ du，填空','v','In integration by parts, what multiplies d u in the remaining integral?','先选便于求导的 u，另一个因子要能求出原函数 v。'],
 ['partial',12,'1/[(x−1)(x+1)] = A/(x−1) + B/(x+1)，求 A','1/2','Find A in the partial fractions of one over x squared minus one, where A is over x minus one.','两边乘原分母，再令 x = 1，得到 1 = 2A。','0.5']
]);
