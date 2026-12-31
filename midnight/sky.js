// The show is a score, not a queue: sample it at the current instant on both
// shores. Rejoining after a pause never fires all the missing shells at once.
const TAU = Math.PI * 2;
const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, n));
const mod = (t, period) => (t % period + period) % period;
function random(seed) {
  let x = seed >>> 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const ink = ['255,191,86','231,154,255','112,195,255','255,132,165','129,240,218','255,231,168'];
const gold=0, purple=1, blue=2, blush=3, mint=4, ivory=5;
const rgb = (n,a) => 'rgba('+ink[n]+','+a+')';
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
  wash.addColorStop(0,point?'#fffce4':rgb(color,.82));
  wash.addColorStop(point?.13:.28,rgb(color,point?.95:.48));
  wash.addColorStop(point?.33:.65,rgb(color,point?.34:.14));
  wash.addColorStop(1,rgb(color,0));
  g.fillStyle=wash;g.fillRect(0,0,tip.width,tip.height);
  return tip;
}
function trajectories(kind, seed, fine) {
  const rng=random(seed*379+17), ring=kind==='ring', heart=kind==='heart', willow=kind==='willow';
  const count=Math.round((fine?176:112)*(ring?.82:willow?1.05:heart?1.24:1));
  return Array.from({length:count},(_,i)=>{
    const a=(i/count+.0012*rng())*TAU, z=1-2*(i+.5)/count;
    const phi=2.39996323*i+seed, inner=!(i%4);
    let vx,vy;
    if (heart) {
      const r=inner?.86:.975+.042*rng();
      vx=(Math.sin(a)**3)*r;
      vy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)*r/16;
    } else if (ring) {
      const r=(inner?.54:.97)+rng()*.04;
      vx=Math.cos(a)*r;vy=Math.sin(a)*r*.82+vx*.16;
    } else if (willow) {
      const theta=TAU*i*.618+seed,rad=(.79+.24*rng())*Math.sqrt(1-z*z);
      vx=rad*Math.cos(theta);
      vy=rad*(.94*Math.sin(theta)-.14)-.08;
    } else {
      const rad=(kind==='crown'&&inner?.49:.9+.18*rng())*Math.sqrt(1-z*z);
      vx=Math.cos(phi)*rad;vy=Math.sin(phi)*rad;
    }
    return {vx,vy,life:(heart?3.32:willow?3.76:2.36)*(.77+.26*rng()),
      fall:(.72+.54*rng())*(heart?.026:willow?.142:.098),fade:.61+.39*rng(),
      w:.78+1.45*rng(),seed:rng()*TAU,inner};
  });
}
function score(list, fine, start) {
  return list.map(([at,u,v,r,c,kind],i)=>({at,u,v,r,c,kind,
    rise:1.04+.17*(i%3),drift:Math.cos(i*27.21+2)*.11,
    rays:trajectories(kind,i+start,fine)}));
}
// A constellation rather than machine-set text. Space the stars evenly along
// each stroke so the two curved digits keep their shape on a 320 px phone.
function constellation() {
  const points=[],rng=random(2027);
  const zero=Array.from({length:53},(_,i)=>[.31+.30*Math.sin(i*TAU/52),.5-.50*Math.cos(i*TAU/52)]);
  const two=[[.01,.19],[.087,.06],[.21,0],[.39,0],[.535,.055],[.60,.16],[.60,.26],[.56,.39],[.03,1],[.61,1],[.62,.89]];
  [two,zero,two,[[0,.12],[0,0],[.62,0],[.165,1]]].forEach((path,k)=>{
    for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1], dx=path[j][0]-x,dy=path[j][1]-y;
      const n=Math.ceil(Math.hypot(dx,dy)*37);
      for(let i=0;i<n;i++){
        points.push({x:x+i/n*dx+k*.90-1.66,y:y+i/n*dy-.5,phase:rng()*TAU,
          drift:rng()-.5,delay:.07*k+rng()*.27});
      }
    }
  });
  return points;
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
  let width,height,line,scale,ratio,raf=0,last=-100,stopped=false,paused=false;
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
    const start=line+1, depth=height-line;
    glow(haze[c],x,start+depth*.30,band*1.33,a*.54,depth/band);
    for (let i=0;i<31;i++) {
      const k=i/31, dx=band*(.12+k*.2)*Math.sin(79.3*i+.35*Math.sin(t*2+i));
      const y=start+depth*k, w=band*(.088+.18*Math.sin(i+1.2*t)**2);
      glow(tips[c],x+dx,y,w,a*(1-k*.61),Math.min(.59,(4+k*3)/w));
    }
  }
  function rocket(b,t,x,y,R) {
    const f=1+t/b.rise, dx=(x/width-.5)*width*.13+b.drift*R*1.8;
    for(let i=0;i<18;i++){
      const k=f-i*.012;
      if(k<0)break;
      const px=x-dx*(1-k)+Math.sin(k*3.14)*R*b.drift,py=line*.96-(line*.96-y)*k*(1.64-.64*k);
      glow(tips[b.c],px+Math.sin(4*i+t*13)*i*.11,py,i===0?16:Math.max(3,8-i*.26),.9*(1-i/18),1.52);
      if(!i)glow(haze[b.c],px,py,18,.32);
    }
  }
  function shell(b,t,coverMode) {
    if (t < -b.rise || t > 4.1) return;
    const {kind,c}=b, willow=kind==='willow',heart=kind==='heart';
    const portrait=width<height, x=width*(b.tap||coverMode||!portrait?b.u:.5+(b.u-.5)*.78);
    const y=line*(portrait&&coverMode?.49+(b.v-.415)*.66:b.v);
    const R=scale*b.r*(coverMode?(portrait?.73:1.03):1);
    if(t<0){rocket(b,t,x,y,R);return;}
    const drag=willow?1.45:heart?3.1:2.15;
    const travel=(1-Math.exp(-drag*t))*R;
    const brio=clamp(t*14)*Math.exp(-t*2.75);
    if(boom && !motion.matches && t<.20 && !b.sounded) {
      b.sounded=true; boom(kind,b.u);
    }
    if(t>.25)b.sounded=false;
    glow(haze[c],x,y,R*3.24,.19*Math.exp(-t*.68)+.54*brio);
    glow(tips[ivory],x,y,R*.71,brio*1.29);
    reflection(x,R*.88,c,brio+Math.exp(-t*.98)*.62,t);
    // Sample a parabolic, tapering tail at three different times. Lantern
    // dust and the pearl head live just longer than the solid fuse.
    const opening=clamp(.03+t*(postcard?3.65:6.15)),tail=heart?.28:willow?.47+.67*clamp(t/1.9):.41+.16*clamp(t);
    const back=Math.max(0,t-tail), h=(1-Math.exp(-drag*back))*R;
    const mid=Math.max(0,t-tail*.42), h2=(1-Math.exp(-drag*mid))*R;
    g.lineCap='round';
    // On a small envelope a full-density shell can collapse into a white
    // disk. Keep the warm sparks distinct even while they are separating.
    const px=postcard?clamp(R/61,.43,.76):clamp(R/130,.52,1.47);
    const radiant=clamp((travel+2)/(postcard?29:63),.15,1);
    for(let i=0;i<b.rays.length;i++){
      const p=b.rays[i];
      if(t>p.life)continue;
      const progress=t/p.life;
      const atX=x+p.vx*travel+b.drift*t*t*R*.105, atY=y+p.vy*travel+p.fall*R*t*t;
      if(atY>line*.935||atX<-15||atX>width+15)continue;
      const flash=.67+.33*Math.cos(15*t+p.seed);
      const alpha=(1-progress)**(willow?.64:.78)*p.fade*opening*radiant*(postcard?.82:1);
      const shade=p.inner?ivory:c;
      const X=x+p.vx*h+b.drift*back*back*R*.105, Y=y+p.vy*h+p.fall*R*back*back;
      const M=x+p.vx*h2+b.drift*mid*mid*R*.105, N=y+p.vy*h2+p.fall*R*mid*mid;
      if((t<1.42||willow||heart)&&t<2.85){
        g.strokeStyle=rgb(shade,1);
        g.globalAlpha=alpha*(willow?.38:.47);
        g.lineWidth=px*.77;
        g.beginPath();g.moveTo(X,Y);g.lineTo(M,N);g.lineTo(atX,atY);g.stroke();
        g.globalAlpha=alpha*(.72+flash*.27);
        g.lineWidth=px*(.62+p.w*.26);
        g.beginPath();g.moveTo(M,N);g.lineTo(atX,atY);g.stroke();
      }
      glow(tips[shade],atX,atY,(5.3+3.37*p.w)*px,alpha*(1.02+flash*.55));
      if(!(i%13))fleck(atX,atY,p.w*1.65*px,alpha*flash);
      if(t>.13){
        const k=p.seed/TAU;
        glow(tips[shade],M+(X-M)*k+Math.sin(t*8+i)*2,N+(Y-N)*k,5.7*px,alpha*flash);
        if(willow||heart||i%3===0){
          glow(tips[ivory],X,Y,4.6*px,flash*alpha*.78);
          glow(tips[shade],atX+(M-atX)*k,atY+(N-atY)*k+Math.cos(i*89)*3,4.9*px,alpha*.87);
        }
      }
      // A secondary pistil blooms inside the shell instead of an empty circle.
      if (i%3===0 && !heart && t<1.48) {
        const f=.48+.12*Math.sin(p.seed),z=clamp(1-t/1.5);
        glow(tips[i%2?c:ivory],x+(atX-x)*f,y+(atY-y)*f,8*px,alpha*z);
      }
    }
  }
  function inscription(t) {
    const h=Math.min(width*.205,line*.281), x=width*.5,y=line*.5;
    for (let i=0;i<digits.length;i++) {
      const point=digits[i], local=t-point.delay;
      if(local<0)continue;
      const drift=clamp((local-3.22)/1.6);
      const up=clamp(1-local/.72)**3;
      const sx=x+h*(point.x*(1-up*.3)+drift*point.drift*.53);
      const sy=y+h*(point.y+drift*drift*(.8+point.drift)+up*.41);
      const a=(1-drift)*(.8+.2*Math.sin(point.phase+local*6.9));
      glow(tips[i%3?gold:ivory],sx,sy,clamp(h*.126,6,21),a);
      if(!(i%9))fleck(sx,sy,3,a*.76);
      if(i%2===0)glow(tips[i%4?ivory:gold],sx+h*.14*point.drift,sy+h*.115*Math.sin(point.phase+t),5.7,a*.84);
    }
    reflection(x,h*2,gold,Math.min(.47,t/3,(5.15-t)/2.2),t);
  }
  function paint(now) {
    if(stopped||paused||document.hidden||!width||!height)return;
    const {kind,time}=sample();
    const reduced=motion.matches, period=periods[kind];
    // Reduced motion is a handful of still postcards, never a moving loop.
    const stillShow=time<0?-2:time<14.55?.83:time<21.68?15.92:time<27?23.64:35.98;
    const elapsed=reduced ? (kind==='show'?stillShow:(kind==='preview'?1.39:kind==='coast'?13.56:1.35)+still) : time;
    g.setTransform(ratio,0,0,ratio,0,0);
    g.globalCompositeOperation='source-over';g.clearRect(0,0,width,height);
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
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibility);
      motion.removeEventListener('change',refresh);
    }
  };
}
