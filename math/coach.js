// Read the mathematical meaning, never raw markup or the answer.
const prompts={
  cos:['cosine of x','余弦变正弦，前面加负号。想想余弦曲线从最高点往下走。'],
  sin:['sine of x','正弦变余弦。零点处斜率是正一，可以帮你检查符号。'],
  tan:['tangent of x','正切求导得正割的平方。平方写在 sec 上。'],
  cot:['cotangent of x','和正切配对记。换成余割平方，再添负号。'],
  sec:['secant of x','保留正割自己，再乘正切。'],
  csc:['cosecant of x','保留余割自己，乘余切，整体取负。'],
  pow:['x to the power n','指数搬到前面作系数，原指数减一。输入时把 n−1 括起来。'],
  apply:['five times x to the fourth power','五保留，乘上下来的四，指数从四变三。'],
  product:['the product of f of x and g of x','轮流求导再相加。每一项只有一个撇号。'],
  constant:['a constant C','常数的图像是水平线，斜率为零。'],
  x:['x','横向每走一格，纵向也上升一格。'],
  exp:['e to the power x','自然指数函数求导后还是自己。'],
  ln:['the natural logarithm of x','自然对数求导，取自变量的倒数，定义域是正数。'],
  expa:['a to the power x, where a is positive','保留指数函数，再乘底数的自然对数。'],
  log:['log base b of x','换底后是 ln x 除以 ln b。把 x 和 ln b 一起放在分母。'],
  asin:['arc sine of x','分子是一，分母是根号下一减 x 平方。'],
  acos:['arc cosine of x','和反正弦共用分母，最前面多一个负号。'],
  atan:['arc tangent of x','分母用加号，没有根号。'],
  inv:['the inverse function of f at x','先用反函数找到原来的输入，再取原函数在那里的导数的倒数。'],
  linear:['Write the linear approximation of f near a.','从已知高度 f(a) 出发，加上斜率乘水平位移。'],
  natural:['How do you write log base e of x in natural log notation?','以 e 为底的对数，简写成 ln。'],
  qt:['Express tangent of x using sine and cosine.','正弦在上，余弦在下。'],
  rs:['Write secant of x as a reciprocal.','正割配余弦，取倒数。'],
  rc:['Write cosecant of x as a reciprocal.','余割配正弦，取倒数。'],
  rt:['Write cotangent of x as a reciprocal.','余切和正切互为倒数。'],
  py:['Simplify cosine squared x plus sine squared x.','单位圆的横纵坐标平方和，就是半径的平方。'],
  pt:['Simplify one plus tangent squared x.','把勾股恒等式每项都除以余弦平方。'],
  pc:['Simplify one plus cotangent squared x.','把勾股恒等式每项都除以正弦平方。'],
  ds:['Expand sine of two x.','正弦和角公式里两个角都用 x，两项相同就乘二。'],
  dc:['Expand cosine of two x.','余弦平方在前，减正弦平方。用勾股恒等式还可以消去其中一项。'],
  sp:['Expand sine of x plus y.','正余交叉相乘，中间保留加号。'],
  sm:['Expand sine of x minus y.','先写正弦 x 乘余弦 y，交换函数再相减。'],
  cp:['Expand cosine of x plus y.','余余在前，正正在后。和角展开用减号。'],
  cm:['Expand cosine of x minus y.','余余在前，正正在后。差角展开用加号。'],
  powerlim:['As x approaches positive infinity, what is a constant divided by x to a positive power approaching?','分子固定，分母越来越大，整个分数趋向零。'],
  slim:['Find the limit of sine x over x as x approaches zero.','用弧度。靠近零时，正弦曲线贴近直线 y = x。'],
  clim:['Find the limit of cosine x minus one, all divided by x, as x approaches zero.','这是余弦在零点处的导数，切线水平。'],
  elim:['As x approaches positive infinity, find the limit of one plus one over x, all raised to x.','把它想成不断提高复利频率，这是自然常数的极限定义。'],
  llim:['As t approaches zero, find the limit of the natural log of one plus t, divided by t.','这是自然对数在一处的导数。'],
  diff:['Write the difference quotient for the derivative of f at x, using increment h.','新高度减原高度，再除以横向变化量 h。分子整体加括号。'],
  inc:['If the first derivative is positive, how does the function change?','从左往右走，切线向上，函数值增大。'],
  dec:['If the first derivative is negative, how does the function change?','从左往右走，切线向下，函数值减小。'],
  cup:['If the first derivative is increasing, what is the concavity of f?','斜率越来越大，图像像一个向上开的碗。'],
  cdn:['If the first derivative is decreasing, what is the concavity of f?','斜率越来越小，想象拱桥的顶端。'],
  cscperiod:['What is the fundamental period of cosecant x?','取倒数后周期和正弦一样，走完一整圈。'],
  secperiod:['What is the fundamental period of secant x?','取倒数后周期和余弦一样，走完一整圈。'],
  cotperiod:['What is the fundamental period of cotangent x?','横移半圈，正弦和余弦同时变号，商不变。'],
  secva:['Between zero and pi, where is the vertical asymptote of secant x?','找余弦等于零的点，就在区间中点。'],
  cotzero:['Between zero and pi, where is cotangent x zero?','余切的分子是余弦，找它等于零的点。'],
  cscva:['Between negative pi and pi, where is the vertical asymptote of cosecant x?','余割的分母是正弦。排除两端，剩下原点。']
};
export const hint=c=>c.cue||prompts[c.id][1];
export function question(c){
  if(c.voice)return c.voice;
  const text=prompts[c.id][0];
  return /^[A-Z]/.test(text)?text:'What is the derivative of '+text+'?';
}
let active,watchdog;
export function stopAudio(){
  clearTimeout(watchdog);
  if(active){active=null;window.speechSynthesis.cancel();}
}
export function speak(card,fallback){
  stopAudio();
  try{
    const synth=window.speechSynthesis;
    const u=new SpeechSynthesisUtterance(question(card));
    u.lang='en-US';u.rate=.86;
    const en=synth.getVoices().filter(v=>/^en[-_]/i.test(v.lang));
    const voice=en.find(v=>v.localService&&v.lang==='en-US')||en.find(v=>v.localService)||en[0];
    if(voice)u.voice=voice;
    else if(synth.getVoices().length)return fallback();
    active=u;
    u.onstart=()=>{if(active===u)clearTimeout(watchdog);};
    watchdog=setTimeout(()=>{
      if(active===u){stopAudio();fallback();}
    },4500);
    u.onend=()=>{if(active===u)active=null;};
    u.onerror=()=>{if(active===u){active=null;fallback();}};
    synth.speak(u);
  }catch{clearTimeout(watchdog);active=null;fallback();}
}
