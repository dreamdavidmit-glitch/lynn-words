import {moonlight} from './universe/moonlight.js';

const tau=Math.PI*2;
function random(seed){
  return ()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296;};
}
const clamp=n=>Math.min(1,Math.max(0,n));
function field(seed){
  const rand=random(seed),data=Float32Array.from({length:65536},rand);
  return (x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
    x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
    return (data[c+a]*(1-x)+data[c+b]*x)*(1-y)+(data[d+a]*(1-x)+data[d+b]*x)*y;
  };
}
function tile(size){
  const surface=document.createElement('canvas');surface.width=surface.height=size;
  return surface.getContext('2d');
}
// Two low-frequency dust lanes with turbulent edges, rendered once per opening.
function galaxy(){
  const n=field(112),w=640,g=tile(w),img=g.createImageData(w,w);
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/w,u=x*6,v=y*6;
    const bend=.16*(n(u,v)-.5)+.061*(n(21*x,21*y)-.5);
    const d=y-.73+x*.48+bend;
    let cloud=0;
    for(let f=1,a=.49;f<=64;f*=2,a*=.6)cloud+=a*(n((u+bend)*f,v*f)-.5);
    const dust=Math.exp(-d*d*94)*(.55+cloud);
    const knots=Math.pow(clamp(.27+cloud),2.1)*Math.exp(-d*d*165);
    const shade=1-.76*Math.exp(-Math.pow((d+cloud*.13)*35,2));
    const blue=n(4*x,3*y),p=(j*w+i)*4;
    const t=shade*dust;
    img.data[p]=7+t*(72-35*blue)+knots*235;
    img.data[p+1]=9+t*49+knots*145;
    img.data[p+2]=26+t*(95+blue*45)+knots*165+cloud*12;
    img.data[p+3]=255;
  }
  g.putImageData(img,0,0);
  const rand=random(971);
  for(let i=0;i<19000;i++){
    const x=rand(),y=.73-.48*x+(rand()+rand()-1)*.18;
    g.fillStyle='rgba(227,213,255,'+rand()*.35+')';g.fillRect(w*x,w*y,.7,.7);
  }
  return g.canvas;
}
// Orthographically projected relief with crater bowls, raised rims and grazing light.
function lunarDisc(phase){
  const w=640,r=w/2,n=field(201),rand=random(78),g=tile(w),img=g.createImageData(w,w);
  const height=new Float32Array(w*w);
  for(let k=0;k<2900;k++){
    const cx=rand()*w,cy=rand()*w,size=1.1+Math.pow(rand(),7)*(k<95?27:7);
    const depth=size*(.12+.15*rand()),s=size*1.37;
    for(let j=Math.max(0,Math.floor(cy-s));j<Math.min(w,cy+s);j++)
      for(let i=Math.max(0,Math.floor(cx-s));i<Math.min(w,cx+s);i++){
        const d=Math.sqrt((i-cx)**2+(j-cy)**2)/size;
        if(d<1.36)height[j*w+i]+=depth*(.48*Math.exp(-((d-.94)**2)*68)-clamp((.91-d)*2.5));
      }
  }
  for(let j=1;j<w-1;j++)for(let i=1;i<w-1;i++){
    const x=(i-r)/r,y=(j-r)/r,s=1-x*x-y*y;
    if(s<0)continue;
    const z=Math.sqrt(s),u=x/(.72+z),v=y/(.72+z),a=j*w+i,p=a*4;
    let noise=0;
    for(let f=5,b=.52;f<400;f*=2,b*=.68)noise+=(n(18+u*f,42+v*f)-.5)*b;
    const mare=clamp((n(8+u*4+noise*.72,v*4+noise*.6)+noise*.54-.48)*5);
    const grit=(n(u*215,v*215)-.5)*.12+(rand()-.5)*.065;
    const terrain=(height[a-1]-height[a+1])*.76;
    const slope=x*phase.x+z*phase.z-y*.105;
    const lit=clamp((slope+terrain*phase.x*.13+grit*.26)*8+.4);
    const albedo=(.93-.31*mare+noise*.37+grit+.22*terrain*phase.x);
    const light=lit*(.78+.27*clamp(slope))*(.95+.05*z);
    const rim=Math.pow(1-z,3);
    img.data[p]=(39+211*light)*albedo+rim*42;
    img.data[p+1]=(40+198*light)*albedo+rim*48;
    img.data[p+2]=(70+156*light)*albedo+rim*80;
    img.data[p+3]=255*clamp(s*r*.5);
  }
  g.putImageData(img,0,0);
  return g.canvas;
}
export function optics(){
  const phase=moonlight(),moon=lunarDisc(phase),sky=galaxy(),rand=random(582);
  const stars=Array.from({length:7100},()=>[rand(),rand(),rand()**6,rand()]);
  return {phase,paint(g,w,h,mx,my,r,dx,dy,zoom){
    const extent=Math.max(w,h)*1.54;
    const x0=(w-extent)/2-dx*extent*.09,y0=(h-extent)/2+dy*extent*.12;
    g.drawImage(sky,x0,y0,extent,extent);
    const span=extent*(.94+.06*zoom);
    for(const [a,b,size,c] of stars){
      const x=(a-.5)*span+w/2-dx*extent*.21,y=(b-.5)*span+h/2+dy*extent*.22;
      if(x<0||x>w||y<0||y>h)continue;
      const d=.45+size*1.38;
      g.globalAlpha=.25+c*.69;
      g.fillStyle=c>.94?'#ffe0bd':c>.6?'#f8faff':'#c8c6ff';
      if(size>.975){
        g.fillRect(x-4,y-.4,8,.8);g.fillRect(x-.4,y-4,.8,8);
      }
      g.beginPath();g.arc(x,y,d*.59,0,tau);g.fill();
    }
    g.globalAlpha=1;
    const edge=g.createRadialGradient(w/2,h*.45,0,w/2,h*.45,Math.hypot(w,h)*.52);
    edge.addColorStop(0,'#04051a00');edge.addColorStop(.62,'#05081d36');edge.addColorStop(1,'#030313ef');
    g.fillStyle=edge;g.fillRect(0,0,w,h);
    const halo=g.createRadialGradient(mx,my,r*.91,mx,my,r*2.38);
    halo.addColorStop(0,'#d5c6ffa6');halo.addColorStop(.12,'#aa9afa3e');halo.addColorStop(.53,'#8b7cff13');halo.addColorStop(1,'#968dff00');
    g.fillStyle=halo;g.fillRect(mx-r*2.4,my-r*2.4,r*4.8,r*4.8);
    g.drawImage(moon,mx-r,my-r,r*2,r*2);
  }};
}

// A brass scale etched at the edge of the field, stationary as the sky moves.
export function reticle(g,cx,cy,radius){
  g.save();g.translate(cx,cy);
  g.lineWidth=.85;
  for(const start of [-.43,.57,1.57,2.57,3.57,4.57]){
    g.beginPath();g.arc(0,0,radius,start,start+.56);g.strokeStyle='#dac9fb42';g.stroke();
  }
  for(let i=0;i<120;i++){
    if(i%30<=8||i%30>=22){
      g.beginPath();g.moveTo(radius+4,0);g.lineTo(radius+(i%5?7:13),0);
      g.strokeStyle=i%5?'#e2d7ff59':'#ffe5bedb';g.stroke();
    }
    g.rotate(tau/120);
  }
  g.restore();
}
