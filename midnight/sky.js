// The show is a score, not a queue: sample it at the current instant on both
// shores. Rejoining after a pause never fires all the missing shells at once.
const TAU = Math.PI * 2;
const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, n));
const mod = (t, period) => (t % period + period) % period;
function random(seed) {
  let x = seed >>> 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}
// Pearl cores, a cool rim and an afterglow the colour of the cabin windows.
const ink = ['255,173,112','162,146,255','105,180,255','255,128,161','101,227,219','255,239,209','198,216,255','255,187,166'];
const gold=0, purple=1, blue=2, blush=3, mint=4, ivory=5, frost=6, peach=7;
const pair=[peach,blush,mint,peach,blue,gold,purple,ivory];
const mist=[gold,purple,blue,blush,mint,peach,blue,blush];
const rgb = (n,a) => 'rgba('+ink[n]+','+a+')';
const solid = ink.map((_,i)=>rgb(i,1));
function smooth(a,b,t) {
  const p=clamp((t-a)/(b-a));
  return p*p*(3-2*p);
}
const show = [
  // Time of flowering, x, height as a fraction of sky, radius, colour, form.
  [0,.50,.51,1.08,gold,'crown'],[1.48,.23,.62,.68,blue,'peony'],[1.76,.77,.57,.77,purple,'peony'],
  [3.64,.47,.43,1.19,ivory,'willow'],[5.18,.67,.58,.61,blush,'ring'],
  [6.94,.24,.57,.80,purple,'ring'],[7.20,.76,.49,.88,blue,'ring'],[8.92,.49,.39,1.07,gold,'crown'],
  [10.29,.32,.60,.56,mint,'peony'],[10.58,.68,.59,.59,ivory,'peony'],
  [12.02,.51,.50,1.04,blush,'willow'],[14.55,.5,.49,1.10,blush,'heart'],
  [16.45,.16,.41,.41,blue,'peony'],[16.70,.84,.41,.45,purple,'peony'],
  [18.48,.33,.60,.72,gold,'willow'],[18.82,.67,.59,.71,ivory,'willow'],
  [21.32,.14,.43,.48,purple,'ring'],[21.32,.86,.43,.48,blue,'ring'],
  [22.64,.22,.29,.37,blush,'peony'],[22.92,.76,.735,.42,blue,'peony'],
  [25.55,.16,.61,.45,blush,'peony'],[25.73,.84,.61,.45,mint,'peony'],
  [27.86,.50,.46,1.08,ivory,'willow'],[29.74,.22,.40,.64,blue,'crown'],
  [30.01,.79,.43,.70,purple,'crown'],[31.85,.41,.60,.57,blush,'ring'],
  [32.25,.61,.55,.62,blue,'ring'],[33.62,.30,.42,.88,ivory,'willow'],
  [33.97,.70,.43,.88,gold,'willow'],[35.48,.5,.40,1.27,gold,'crown']
];
export const DURATION=40;
const preshow = [
  [0,.31,.55,.87,blue,'peony'],[.66,.69,.51,.87,purple,'peony'],
  [2.80,.49,.43,1.14,gold,'willow'],[5.37,.24,.50,.67,blush,'ring'],
  [6.02,.72,.56,.83,blue,'crown'],[8.43,.49,.41,1.09,ivory,'willow']
];
const quiet = [
  [0,.24,.49,.72,gold,'willow'],[3.82,.75,.51,.79,purple,'peony'],
  [7.97,.53,.41,.86,blue,'ring'],[11.54,.26,.54,.72,blush,'peony'],
  [12.27,.73,.46,.77,ivory,'willow']
];
const cover = [
  [0,.166,.395,.81,gold,'willow'],[.51,.818,.32,.64,purple,'peony'],
  [4.44,.857,.501,.74,blue,'crown'],[5.83,.136,.53,.48,blush,'ring'],
  [8.47,.188,.34,.74,purple,'peony'],[9.22,.834,.42,.73,ivory,'willow'],
  [12.55,.14,.5,.55,blue,'ring'],[13.33,.82,.31,.62,gold,'peony']
];
const card = [
  [.0,.47,.36,.9,gold,'crown'],[.48,.24,.49,.58,blush,'peony'],[.70,.73,.40,.68,purple,'willow'],
  [3.6,.64,.40,.76,blue,'peony'],[4.03,.33,.38,.92,gold,'willow']
];

// All expensive randomness and angular sampling happen once. The small star
// sprite is reused for tips, tails, light reflected on the water and snow.
function brush(color, point) {
  const tip=document.createElement('canvas');
  tip.width=tip.height=point?32:96;
  const g=tip.getContext('2d'), r=tip.width*.5;
  const wash=g.createRadialGradient(r,r,0,r,r,r);
  wash.addColorStop(0,point?'#fffaf1':rgb(color,.8));
  wash.addColorStop(point?.09:.22,rgb(color,point?.98:.53));
  wash.addColorStop(point?.24:.52,rgb(color,point?.39:.18));
  wash.addColorStop(.73,rgb(color,.052));
  wash.addColorStop(1,rgb(color,0));
  g.fillStyle=wash;g.fillRect(0,0,tip.width,tip.height);
  return tip;
}
// Keep the same composition at both densities. Small screens omit the
// second half of the low-discrepancy sequence, never a whole petal.
function trajectories(kind, seed, fine) {
  const rng=random(seed*379+17), orbit=kind==='ring', heart=kind==='heart';
  const willow=kind==='willow', flower=kind==='peony';
  const count=Math.round((fine?158:104)*(orbit?.93:willow?1.02:heart?1.16:1));
  const rotation=seed*.73, lobes=seed%2?8:7;
  return Array.from({length:count},(_,i)=>{
    const q=i*.61803399%1, a=q*TAU, phase=rng()*TAU;
    const inner=i%5===0, dust=i%3===1;
    let vx,vy,turn=0;
    if(heart){
      // Two interlacing sprays; their tips meet at the bottom.
      const angle=Math.acos(1-2*q);
      const r=(inner?.88:1)+.044*(rng()-.5);
      vx=(i%2?1:-1)*Math.sin(angle)**3*r;
      vy=-(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle)+2)*r/16;
    }else if(orbit){
      const ring=i%2===0, plane=ring?.39:-.39;
      const x=Math.cos(a)*(ring?1:.88), y=Math.sin(a)*(ring?.38:.54);
      vx=x*Math.cos(plane)-y*Math.sin(plane);vy=x*Math.sin(plane)+y*Math.cos(plane);
      turn=ring?.46:-.37;
    }else{
      let theta=a+rotation;
      let r;
      if(flower){
        // A double dahlia: an inner whorl turns against the outer one.
        const petal=Math.pow(.5+.5*Math.cos(lobes*theta+(inner?Math.PI:0)),.58);
        r=(inner?.43:.73)*(.74+.64*petal)*(.92+.11*rng());
        turn=inner?-.44:.34;
      }else if(willow){
        r=.48+.56*Math.sqrt(rng());
        turn=.085*Math.cos(theta);
      }else{
        r=inner?.31+rng()*.19:dust?.70+.18*rng():.94+.08*rng();
        // Curl a pair of flanks into each petal, leaving the ivory heart free.
        const petal=lobes*theta+rotation, flank=Math.sin(petal);
        if(!inner){
          theta-=.056*flank;
          r*=.948+.077*Math.cos(petal);
        }
        turn=inner?-.25:.35*flank+.08*Math.cos(phase);
      }
      vx=r*Math.cos(theta);
      vy=r*Math.sin(theta)*(willow?.91:1)-(willow?.24:0);
    }
    const life=(heart?3.15:willow?3.81:orbit?2.45:flower?2.46:2.68)*(.78+.22*rng());
    return {vx,vy,life,turn,phase,inner,dust,sx:Math.cos(phase),sy:Math.sin(phase),
      delay:inner&&!heart&&!orbit?.19+.12*rng():.055*rng(),
      fall:(.79+.34*rng())*(heart?.018:willow?.136:orbit?.052:.085),
      fade:.68+.32*rng(),w:.56+1.01*rng(),step:q};
  });
}
function score(list, fine, start) {
  return list.map(([at,u,v,r,c,kind],i)=>({at,u,v,r,c,kind,
    rise:1.04+.17*(i%3),drift:Math.cos(i*27.21+2)*.11,
    rays:trajectories(kind,i+start,fine)}));
}
// Single-line numerals cut for this lake. Sample the cubic strokes by arc
// length once so the writing tip doesn't race through turns on small screens.
function constellation() {
  const rng=random(2027), two=[[.018,.23],[.074,-.142,.613,-.061,.566,.23],
    [.543,.394,.409,.527,.023,.965],[.01,.982,.013,1,.045,1],[.16,1,.441,1,.61,1]];
  const zero=[[.31,0],[.111,0,.014,.218,.014,.5],[.014,.782,.111,1,.31,1],
    [.509,1,.606,.782,.606,.5],[.606,.218,.509,0,.31,0]];
  const seven=[[0,0],[.16,0,.433,0,.604,0],[.620,0,.627,.009,.618,.023],
    [.49,.283,.255,.678,.148,1]];
  return [two,zero,two,seven].map((path,k)=>{
    const pts=[], offset=(k-1.5)*.825-.305;
    let [a,b]=path[0],len=0;
    for(const [c,d,e,f,x,y] of path.slice(1)){
      const n=Math.ceil(8+Math.hypot(x-a,y-b)*54);
      for(let i=0;i<n;i++){
        const t=i/n,u=1-t, v=pts[pts.length-1];
        const px=offset+a*u**3+3*c*u*u*t+3*e*u*t*t+x*t**3;
        const py=b*u**3+3*d*u*u*t+3*f*u*t*t+y*t**3-.5;
        if(v)len+=Math.hypot(px-v.x,py-v.y);
        pts.push({x:px,y:py,len,phase:rng()*TAU,drift:rng()-.5});
      }
      a=x;b=y;
    }
    for(const p of pts)p.part=p.len/len;
    return pts;
  });
}
const reducedQuery='(prefers-reduced-motion: reduce)';
const fuseMs=640, tailMs=4100;
function tap(u,v,seed,at) {
  const kind=['peony','willow','ring','heart','crown'][seed%5];
  return {tap:true,at,seed,u,v,r:.5+(seed%3)*.10,c:seed%5,
    drift:(seed%2?1:-1)*.25,rise:fuseMs/1000,kind,rays:trajectories(kind,seed,false)};
}

export function mountSky(canvas, {sample, water, boom, postcard=false}) {
  const g=canvas.getContext('2d');
  if (!g) return null;
  const motion=matchMedia(reducedQuery), fine=!postcard && innerWidth>=700;
  const tips=ink.map((_,i)=>brush(i,true)), haze=ink.map((_,i)=>brush(i,false));
  const rng=random(7781);
  const stars=Array.from({length:postcard?32:fine?186:99},()=>[rng(),rng(),rng(),rng()*TAU]);
  const scores=postcard ? {card:score(card,false,1)} : {
    show:score(show,fine,7),preview:score(preshow,fine,57),
    coast:score(quiet,fine,71),cover:score(cover,false,94)
  };
  const digits=postcard?[]:constellation();
  const periods={coast:16.8,cover:16.9,card:8.06};
  const own=[], shared=[];
  let wake=0;
  let width,height,line,scale,ratio,raf=0,last=-100,stopped=false,paused=false,headline=0;
  let still=0, nextSeed=128;
  function glow(brush,x,y,d,a,stretch=1) {
    if(a<=.003||d<=0)return;
    g.globalAlpha=Math.min(1,a);
    g.drawImage(brush,x-d*.5,y-d*stretch*.5,d,d*stretch);
  }
  function fleck(x,y,d,a) {
    g.globalAlpha=clamp(a);g.fillStyle='#fffade';
    g.fillRect(x-.45,y-d,.9,2*d);
    g.fillRect(x-d*.68,y-.4,d*1.36,.8);
  }
  function firmament(t) {
    for(let i=0;i<stars.length;i++) {
      const [a,b,c,p]=stars[i], x=a*width,y=b*line*.84;
      const k=.64+.34*Math.sin(t*(1+c)+p);
      if (i%12===0) {
        glow(tips[i%5],x,y,6+c*11,k*.84);
        fleck(x,y,2+c*3,k*.77);
      } else {
        g.globalAlpha=k*(.29+c*.55);g.fillStyle=i%3?'#eadeff':'#fff4c5';
        g.fillRect(x,y,.54+c*1.28,.54+c*1.28);
      }
    }
  }
  function reflection(x,band,c,a,t) {
    if(postcard||a<.006)return;
    const depth=height-line;
    glow(haze[c],x,line+depth*.29,band*1.38,a*.58,depth/band);
    for(let i=0;i<33;i++){
      const k=i/33, z=k*(.55+.45*k), swell=t*2.2+i*1.8;
      const dx=band*(.05+z*.35)*Math.sin(75.4*i+.51*Math.sin(swell));
      const y=line+depth*(.01+.94*z), w=band*(.07+.31*Math.sin(swell*.5)**2);
      glow(tips[i%5?c:ivory],x+dx,y,w,a*(1-k*.63),Math.min(.54,(3+k*3)/w));
    }
  }
  function rocket(b,t,x,y,R) {
    const f=1+t/b.rise, dx=(x/width-.5)*width*.13+b.drift*R*1.8;
    const col=b.c, slope=R*b.drift;
    let prevX,prevY;
    for(let i=0;i<15;i++){
      const k=f-i*.016;
      if(k<0)break;
      const px=x-dx*(1-k)+Math.sin(k*Math.PI)*slope, py=line*.96-(line*.96-y)*k*(1.72-.72*k);
      const a=(1-i/15)**1.5;
      if(i){
        g.globalAlpha=.77*a;g.lineWidth=.35+.92*a;g.strokeStyle=solid[i<4?ivory:col];
        g.beginPath();g.moveTo(prevX,prevY);g.lineTo(px,py);g.stroke();
      }else{
        glow(haze[col],px,py,46,.48);
        glow(tips[ivory],px,py,14,.95,1.68);
      }
      glow(tips[col],px+Math.sin(4*i+t*13)*i*.21,py,i?6:19,.85*a,1.42);
      prevX=px;prevY=py;
    }
  }
  // Write the shaped shells with a pair of moving comets. The body and
  // dust still fall as ballistic particles; this is only the leading edge.
  function tracers(b,x,y,R,t,px) {
    const heart=b.kind==='heart';
    if(postcard||t<.24||t>2.48)return;
    const fade=smooth(.24,.58,t)*(1-smooth(1.57,2.48,t));
    const r=R*(1-Math.exp(-(heart?3.8:2.7)*t));
    const tilt=.39, ax=Math.cos(tilt), ay=Math.sin(tilt);
    const height=y+R*(heart?.018:.052)*t*t;
    for(const side of [-1,1]){
      const shade=heart?(side>0?peach:blush):side>0?pair[b.c]:b.c;
      let fromX,fromY;
      for(let i=0;i<34;i++){
        const f=t-.24-i*.022;
        if(f<0)break;
        let sx,sy;
        if(heart){
          const dir=Math.PI*(1-smooth(0,1.51,f));
          sx=side*Math.sin(dir)**3;
          sy=-(13*Math.cos(dir)-5*Math.cos(2*dir)-2*Math.cos(3*dir)-Math.cos(4*dir)+2)/16;
        }else{
          const dir=side*(.13+f*4.8);
          const tx=Math.cos(dir)*(side>0?1:.88),ty=Math.sin(dir)*(side>0?.38:.54);
          sx=tx*ax-side*ty*ay;sy=side*tx*ay+ty*ax;
        }
        const X=x+r*sx,Y=height+r*sy,light=fade*(1-i/34)**2;
        if(i===0){
          glow(haze[shade],X,Y,38*px,light*.76);
          glow(tips[ivory],X,Y,19*px,light);
          fleck(X,Y,5*px,light);
        }else{
          g.strokeStyle=solid[shade];g.lineWidth=px*(.44+.87*light);
          g.globalAlpha=light*.81;
          g.beginPath();g.moveTo(fromX,fromY);g.lineTo(X,Y);g.stroke();
        }
        fromX=X;fromY=Y;
      }
    }
  }
  function shell(b,t,coverMode) {
    if(t < -b.rise || t > 4.1)return;
    const {kind,c}=b, willow=kind==='willow',heart=kind==='heart',orbit=kind==='ring',crown=kind==='crown';
    const portrait=width<height,x=width*(b.tap||coverMode||!portrait?b.u:.5+(b.u-.5)*.78);
    const R=scale*b.r*(coverMode?(portrait?.73:1.03):1);
    const base=line*(portrait&&coverMode?.49+(b.v-.415)*.66:b.v);
    const safe=portrait&&!coverMode&&!postcard&&!b.tap&&b.r>.96;
    const y=safe?Math.min(line*.61,Math.max(base,Math.min(157,line*.31)+R*.986)):base;
    if(t<0){rocket(b,t,x,y,R);return;}
    if(boom && !motion.matches && t<.20 && !b.sounded) {
      b.sounded=true;boom(kind,b.u);
    }
    if(t>.25)b.sounded=false;
    // Keep just the rocket's pearl while the shell ignites, even at exactly t=0.
    if(t<1/18)glow(tips[ivory],x,y,14,1-smooth(0,1/18,t),1.68);
    const flash=clamp(t*18)*Math.exp(-t*5.7);
    const echo=smooth(.1,.55,t)*(1-smooth(.55,2.07,t));
    const drag=willow?1.63:heart?3.8:orbit?2.7:2.64;
    const shellTint=mist[c];
    const heat=(.53*flash+.47*echo)*Math.min(1,R/84);
    glow(haze[shellTint],x,y,R*3.3,heat*.60);
    glow(tips[ivory],x,y,R*.92,flash);
    const cloud=R*(1-Math.exp(-t*2.6));
    if(!postcard&&heat>.004){
      // Split lighting: cooler smoke on one side, warm dust on the other.
      glow(haze[pair[shellTint]],x-cloud*.32,y-cloud*.09,cloud*1.75,.48*heat,.88);
      glow(haze[shellTint],x+cloud*.41,y+cloud*.16,cloud*1.61,.42*heat,1.13);
    }
    reflection(x,R*.93,c,.9*flash+.67*Math.exp(-t*.84),t);
    const px=postcard?clamp(R/66,.4,.72):clamp(R/144,.56,1.52);
    const tail=heart?.25:willow?.68+.81*clamp(t/1.87):orbit?.34:.57;
    const sway=b.drift*R*.084, near=postcard?26:57;
    const tint=pair[c], style=willow?.48:orbit?.43:.56;
    const rim=line*.966, veil=coverMode?0:headline;
    g.lineCap='round';
    if(heart||orbit)tracers(b,x,y,R,t,px);
    for(let i=0;i<b.rays.length;i++){
      const p=b.rays[i], time=t-p.delay;
      if(time<0||time>=p.life)continue;
      const age=time/p.life, dragTime=drag*time;
      const radius=(1-Math.exp(-dragTime)), lag=tail*(p.dust?.72:1);
      const back=Math.max(0,time-lag), root=1-Math.exp(-drag*back);
      const half=(root+radius)*.5, fall=p.fall*R;
      // Quadratic sweep: the fan unwinds, then the ember falls under its own weight.
      const arc=R*p.turn*radius*(1-radius), start=R*p.turn*root*(1-root);
      const X=x+R*p.vx*radius-p.vy*arc+sway*time*time, Y=y+R*p.vy*radius+p.vx*arc+fall*time*time;
      if(Y>rim||X<-20||X>width+20)continue;
      const horizon=1-smooth(rim-30,rim,Y);
      const overhead=Y<veil+45?.065+.935*smooth(veil,veil+45,Y):1;
      const wink=.5+.5*Math.sin(time*(10+p.phase)+p.phase);
      const alpha=overhead*horizon*(1-smooth(willow?.42:.33,1,age))*p.fade*smooth(0,.13,time)*clamp(R*radius/near,.17,1)*(postcard?.74:1);
      if(alpha<.01)continue;
      const shade=p.inner?ivory:orbit?(i%2?tint:c):p.dust?tint:c;
      const tip=age<.16?ivory:age>.73&&willow?gold:shade;
      const U=x+R*p.vx*root-p.vy*start+sway*back*back;
      const V=y+R*p.vy*root+p.vx*start+fall*back*back;
      const curl=R*p.turn*(half*(1-half)+.25*(radius-root)**2);
      const M=x+R*p.vx*half-p.vy*curl+sway*back*time, N=y+R*p.vy*half+p.vx*curl+fall*back*time;
      const decay=1-smooth(heart?.43:orbit?.78:willow?1.96:.94,willow?3.28:heart?.86:1.71,time);
      if(decay>.01&&!p.dust){
        g.strokeStyle=solid[shade];g.globalAlpha=alpha*style*decay;
        g.lineWidth=px*(.45+.46*p.w);
        g.beginPath();g.moveTo(U,V);g.quadraticCurveTo(M,N,X,Y);g.stroke();
        if(fine||p.w>1.1){
          g.globalAlpha=alpha*decay*(.56+.30*wink);g.lineWidth=px*(.54+p.w*.38);
          g.beginPath();g.moveTo(.12*U+.45*M+.43*X,.12*V+.45*N+.43*Y);g.lineTo(X,Y);g.stroke();
        }
      }
      const shimmer=(1-age)*.66+(.48+.51*wink);
      glow(tips[tip],X,Y,(7.35+5.3*p.w)*px,alpha*shimmer);
      if(!postcard && !p.dust){
        if(i%4===0)glow(haze[mist[shade]],X,Y,(23+17*p.w)*px,alpha*(.14+.28*wink));
        if(i%9===0)fleck(X,Y,p.w*3.1*px,alpha*wink**3);
        // A little train of separate white grains breaks away from each branch.
        const tailLight=alpha*(.28+.66*wink);
        glow(tips[ivory],X+(M-X)*.42,Y+(N-Y)*.42,px*6.4,tailLight);
        if(!orbit&&!heart&&(fine||i%2===0)){
          const spread=R*.07*smooth(.18,1.35,time);
          glow(tips[shade],X+spread*p.sx,Y+spread*p.sy,px*7.4,tailLight);
        }
      }
      if(time<.12)continue;
      // Loose embers follow the same path. No independent per-frame randomness.
      const f=.16+.72*p.step, j=1-f, jitter=px*(willow?3.5:2.4);
      const mx=U*j*j+2*f*j*M+X*f*f+jitter*p.sy;
      const my=V*j*j+2*f*j*N+Y*f*f+jitter*p.sx;
      glow(tips[shade],mx,my,px*(4.5+4*wink),alpha*(.37+.79*wink));
      if((willow||heart||i%3===0)&&back>.05)glow(tips[p.dust?ivory:tint],U,V,px*5,alpha*wink*.78);
      if(crown && !p.dust && echo>.06 && t>.53 && !postcard){
        // Split across the existing grain direction without per-frame trigonometry.
        const d=R*.105*smooth(.53,1.65,t), dx=d*p.sy, dy=d*p.sx;
        glow(tips[tint],X+dx,Y+d*.28-dy,5.7*px,alpha*echo);
        glow(tips[ivory],X-dx,Y+d*.28+dy,4.2*px,alpha*echo*.79);
      }
    }
  }
  function inscription(t) {
    const h=Math.min(width*.204,line*.249), cx=width*.5,cy=line*.5;
    const fade=1-smooth(3.52,4.94,t);
    const focus=smooth(0,.7,t)*fade;
    glow(haze[purple],cx,cy,h*4.6,.31*focus,.49);
    const inkline=g.createLinearGradient(cx-1.46*h,cy-.5*h,cx+1.46*h,cy+.52*h);
    inkline.addColorStop(0,'#c1d5ff');inkline.addColorStop(.43,'#fff8ee');
    inkline.addColorStop(.8,'#fff6de');inkline.addColorStop(1,'#ffbeaa');
    g.lineCap='round';g.lineJoin='round';
    for(let k=0;k<digits.length;k++){
      const points=digits[k],start=t-.128*k;
      if(start<0)continue;
      const end=smooth(0,.85,start),leave=smooth(3.26,4.12,start),dust=smooth(3.24,3.58,start);
      let u,v;
      if(leave<1){
        g.beginPath();
        for(const p of points){
          if(p.part>end)break;
          u=cx+h*p.x;v=cy+h*p.y;g.lineTo(u,v);
        }
        g.globalAlpha=(1-leave)*.16;g.strokeStyle=solid[k<2?purple:peach];
        g.lineWidth=h*.057;g.stroke();
        g.globalAlpha=1-leave;g.strokeStyle=inkline;
        g.lineWidth=h*.021;g.stroke();
        if(end<1){
          glow(tips[k<2?frost:peach],u,v,h*.31,.95);fleck(u,v,h*.086,.96);
        }
      }
      for(let i=0;i<points.length;i++){
        const p=points[i];
        if(p.part>end)break;
        const drift=smooth(3.22+p.part*.32,4.78,start);
        const x=cx+h*(p.x+drift*(.5*p.drift+.14));
        const y=cy+h*(p.y+drift*drift*(.66+p.drift));
        const spark=(.5+.5*Math.cos(p.phase+t*5))**4;
        const density=i%3===0?1:dust*.48;
        if(density>.01)glow(tips[k<2?frost:peach],x,y,clamp(h*.084,5,13),density*(.42+.53*spark)*(1-drift));
        if(i%5===0){
          glow(tips[ivory],x+h*.17*p.drift,y+h*.105*Math.sin(p.phase+t*.86),clamp(h*.049,3,9),(.24+.68*spark)*fade);
          if(i%15===0)fleck(x,y,clamp(h*.046,3,8),spark*fade);
        }
      }
    }
    reflection(cx,h*2,peach,.54*focus,t);
  }
  function paint(now) {
    if(stopped||paused||document.hidden||!width||!height)return;
    const {kind,time}=sample();
    const reduced=motion.matches, period=periods[kind];
    // Reduced motion is a handful of still postcards, never a moving loop.
    const stillShow=time<0?-2:time<14.55?.83:time<21.68?15.92:time<27?23.64:35.98;
    const elapsed=reduced ? (kind==='show'?stillShow:(kind==='preview'?1.39:kind==='coast'?13.56:1.35)+still) : time;
    g.setTransform(ratio,0,0,ratio,0,0);
    g.globalCompositeOperation='source-over';g.clearRect(0,0,width+1/ratio,height+1/ratio); // Cover rounded backing pixels on WebKit.
    g.globalCompositeOperation='lighter';
    firmament(reduced?0:kind==='show'?elapsed:now*.001);
    for(const b of scores[kind]||[]) {
      const t=period?mod(elapsed-b.at+b.rise,period)-b.rise:elapsed-b.at;
      shell(b,t,kind==='cover');
    }
    if(kind==='show' && elapsed>=21.68 && elapsed<26.96)inscription(elapsed-21.68);
    for (let i=own.length-1;i>=0;i--){
      const age=reduced?.82:(now-own[i].at)/1000;
      if(age>4.1)own.splice(i,1);
      else shell(own[i],age,false);
    }
    // The agreed time is the launch, not the moment this client received it.
    // In reduced motion wake only at bloom and expiry, never animate the fuse.
    let next=Infinity;
    for(let i=shared.length-1;i>=0;i--){
      const b=shared[i], ms=now-b.at;
      // A very late join or resume must not turn a still into a brief flash.
      if(ms>=tailMs||(reduced&&!b.shown&&tailMs-ms<400)){shared.splice(i,1);continue;}
      if(!reduced) shell(b,ms/1000,false);
      else {
        if(ms>=0){b.shown=true;shell(b,.82,false);}
        next=Math.min(next,b.at+(ms<0?0:tailMs));
      }
    }
    if(next<Infinity)wake=setTimeout(refresh,Math.min(2147483647,Math.max(1,Math.ceil(next-performance.now()))));
    g.globalAlpha=1;
  }
  function loop(now) {
    raf=0;
    if(stopped||paused||document.hidden)return;
    const limit=postcard?39:fine?15.8:30;
    if(now-last>=limit){paint(now);last=now;}
    if(!motion.matches)raf=requestAnimationFrame(loop);
  }
  function refresh(){
    clearTimeout(wake);
    if (stopped||paused||document.hidden)return;
    cancelAnimationFrame(raf);last=-100;loop(performance.now());
  }
  function resize() {
    if(stopped)return;
    shelter();
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    const pixels=postcard?440000:fine?2300000:1210000;
    ratio=Math.min(devicePixelRatio||1,2.25,Math.sqrt(pixels/(width*height)));
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    line=height*clamp(water?.()??.8,.57,1);
    scale=Math.min(width*(postcard?.21:.36),line*(postcard?.30:.295));
    refresh();
  }
  function visibility(){
    if(document.hidden){cancelAnimationFrame(raf);clearTimeout(wake);own.length=0;}
    else resize();
  }
  // A small phone can put the last line of the greeting in the finale.
  // Measure when the header changes size, not on every particle frame.
  const heading=!postcard&&document.querySelector('#theatre .timing');
  function shelter(){
    const r=heading && heading.getBoundingClientRect();
    headline=r?.height && document.body.dataset.beat!=='last'?r.bottom+2:0;
  }
  const headingSize=heading&&window.ResizeObserver?new ResizeObserver(shelter):null;
  headingSize?.observe(heading);
  const observer=window.ResizeObserver?new ResizeObserver(resize):null;
  observer?.observe(canvas);
  if(!observer)window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',visibility);
  motion.addEventListener('change',refresh);
  resize();
  return {
    refresh,
    vary(){still=(still+.18)%.73;refresh();},
    clearTaps(){
      own.length=0;still=0;
      if(shared.length){shared.length=0;refresh();}
    },
    waterline(){return width&&height?line:0;},
    send(u=.5,v=.4) {
      const reduced=motion.matches;
      if(reduced)own.length=0;
      const seed=nextSeed++;
      if(own.length>=4)own.shift();
      own.push(tap(clamp(u,.1,.9),clamp(v*height/line,.23,.73),seed,performance.now()+(reduced?0:fuseMs)));
      refresh();
    },
    // u is relative to width, v to the waterline. startsAt is on THIS performance clock.
    together(u,v,seed,startsAt) {
      if(stopped||!Number.isFinite(u)||!Number.isFinite(v)||!Number.isFinite(startsAt)||
         u<.10||u>.90||v<.23||v>.73||!Number.isInteger(seed)||seed<1||seed>0x7fffffff)return false;
      const at=startsAt+fuseMs, now=performance.now();
      if(now>=at+tailMs||shared.some(b=>b.seed===seed&&b.at===at))return false;
      const b=tap(u,v,seed,at);
      b.sounded=now>at; // joining during an open bloom must not replay its sound
      shared.push(b);
      shared.sort((a,b)=>a.at-b.at||a.seed-b.seed);
      if(shared.length>8&&shared.shift()===b)return false; // keep the eight most recent
      if(motion.matches||now>=startsAt)refresh();
      return shared.includes(b);
    },
    pause(value){paused=value;cancelAnimationFrame(raf);clearTimeout(wake);if(!paused)resize();},
    destroy(){
      stopped=true;cancelAnimationFrame(raf);clearTimeout(wake);observer?.disconnect();
      headingSize?.disconnect();
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibility);
      motion.removeEventListener('change',refresh);
    }
  };
}
