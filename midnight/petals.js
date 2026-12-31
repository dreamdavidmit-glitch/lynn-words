// Two shores, one blossom. Only the clock supplied by the page drives the score.
const LIFE = 6800, TAU = 2 * Math.PI;
const clamp = (x, lo=0, hi=1) => Math.max(lo, Math.min(hi, x));
function ease(x, a, b) {
  const u = clamp((x-a)/(b-a));
  return u*u*(3-2*u);
}
function random(key) {
  let n = 2166136261;
  for (const ch of String(key)) n = Math.imul(n ^ ch.codePointAt(0), 16777619);
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}
function light(color, mist=false) {
  const c=surface(64,64), g=c.getContext('2d');
  const s=g.createRadialGradient(32,32,0,32,32,32);
  s.addColorStop(0, mist ? color : '#fffef2');
  if (!mist) {
    s.addColorStop(.14, '#fff6db');
    s.addColorStop(.29, color+'da');
    s.addColorStop(.55, color+'40');
  }
  if (color==='#080927') s.addColorStop(.53,color+'bf');
  s.addColorStop(1, color+'00');
  g.fillStyle=s;
  g.fillRect(0,0,64,64);
  return c;
}

// Both a loose, notched petal and the five-petal flower use this same stamp.
function sakura(whole) {
  const c=surface(96,96), g=c.getContext('2d');
  g.translate(48,whole ? 48 : 86);
  if (!whole) g.scale(1.85,1.85);
  const silk=g.createLinearGradient(0,-43,8,0);
  silk.addColorStop(0,'#fff6f2');
  silk.addColorStop(.42,'#ffbcd6');
  silk.addColorStop(1,'#ee629a');
  for (let i=0; i<(whole?5:1); i++) {
    g.fillStyle=silk;
    g.beginPath();
    g.moveTo(0,0);
    g.bezierCurveTo(-17,-9,-25,-40,-6,-43);
    g.quadraticCurveTo(-2,-42,0,-36);
    g.quadraticCurveTo(4,-46,10,-42);
    g.bezierCurveTo(24,-33,13,-7,0,0);
    g.fill();
    g.fillStyle='#fff5f599';
    g.beginPath();
    g.moveTo(0,-4);g.quadraticCurveTo(-3,-16,-4,-30);
    g.quadraticCurveTo(1,-16,0,-4);g.fill();
    g.rotate(TAU/5);
  }
  if (whole) {
    g.fillStyle='#fff5bf';
    for(let i=0;i<10;i++){
      g.beginPath();g.arc(0,i%2?-10:-6,1.8,0,TAU);g.fill();g.rotate(TAU/10);
    }
  }
  return c;
}
function phrase(text) {
  let s='', n=0;
  for (const ch of String(text ?? '')) {
    if (++n>16) break;
    s+=ch;
  }
  return s.replace(/\s+/gu,' ').trim().replace(/\u200d+$/u,'');
}
function letters(text) {
  if (typeof Intl.Segmenter==='function') {
    return Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text), part=>part.segment);
  }
  const out=[];
  for(const ch of text) {
    if(out.length && (/[\u200d\uFE0F\u0300-\u036f\u{1f3fb}-\u{1f3ff}]/u.test(ch) || out[out.length-1].endsWith('\u200d')))
      out[out.length-1]+=ch;
    else out.push(ch);
  }
  return out;
}
const font = size => '600 '+size+'px Georgia,"Songti SC","Noto Serif SC","STSong","SimSun","PingFang SC","Microsoft YaHei","Apple Color Emoji","Segoe UI Emoji",serif';

// Rasterize a tightly cropped, local-font mask only at layout time. Keep
// whole emoji together, and balance two lines rather than shrinking 16 Hanzi.
function compose(text, seed, w, h, room, small) {
  const plate=surface(1,1), g=plate.getContext('2d',{willReadFrequently:true});
  g.font=font(100);
  const icons=[];
  const chars=letters(text).map(ch=>({ch,em:/^[，、。；：]/u.test(ch) ? .52 : g.measureText(ch).width/100}));
  const track=/[\u3400-\u9fff]/u.test(text) ? .075 : .024;
  const span=row=>row.reduce((n,v)=>n+v.em+track,-track);
  const width=Math.min(w*(w<h ? .84 : .74),940);
  const height=Math.min(h*.178,room);
  const ideal=Math.min(w*.15,h*.112,88);
  const fit=rows=>Math.min(ideal,width/Math.max(...rows.map(span),.1),height/(rows.length===1?1.05:2.35));
  let rows=[chars], size=fit(rows), score=size;
  if (size<ideal*.78 && chars.length>3) {
    for(let i=1;i<chars.length;i++){
      const a=chars.slice(0,i), b=chars.slice(i);
      if(a[a.length-1].ch===' ')a.pop();
      if(b[0].ch===' ')b.shift();
      if(!a.length || !b.length || /^[，。、！：！？；,.!?;:…）】]/u.test(b[0].ch))continue;
      const s=fit([a,b]);
      const cut=/[a-z0-9]/i.test(chars[i-1].ch) && /[a-z0-9]/i.test(chars[i].ch);
      const mark=s*(cut ? .58 : .82)-Math.abs(span(a)-span(b))*.35;
      if(mark>score){rows=[a,b];size=s;score=mark;}
    }
  }
  const line=1.29*size;
  const tw=Math.max(...rows.map(span))*size, th=size+(rows.length-1)*line;
  const scale=Math.min(2.5,1630/(tw+size*.4),384/(th+size*.4));
  plate.width=Math.ceil((tw+size*.4)*scale);
  plate.height=Math.ceil((th+size*.4)*scale);
  const pw=plate.width, ph=plate.height;
  g.setTransform(scale,0,0,scale,pw/2,ph/2);
  g.font=font(size);g.textAlign='center';g.textBaseline='alphabetic';
  rows.forEach((row,j)=>{
    const y=(j-(rows.length-1)/2)*line;
    const tint=g.createLinearGradient(0,y-size*.5,0,y+size*.5);
    tint.addColorStop(0,'#fff2f7');tint.addColorStop(.47,'#ffdcab');tint.addColorStop(1,'#ffafca');
    g.fillStyle=tint;
    let x=-span(row)*size/2;
    for (const {ch,em} of row) {
      if(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(ch))icons.push({x,y,end:x+em*size});
      g.fillText(ch,x+(/^[，、。；：]/u.test(ch) ? .5 : em/2)*size,y+size*.36);
      x+=size*(em+track);
    }
  });

  // A stratified reservoir covers thin strokes, dots and punctuation without
  // giving the first half of a long message all the fireflies.
  const dots=[], limit=small?620:960, pick=random(seed+':mask');
  let pixels;
  try { pixels=g.getImageData(0,0,pw,ph).data; }
  catch { /* A privacy-restricted canvas can still display the glyph layer. */ }
  if (pixels) {
    const step=Math.max(3,Math.round(size*scale*.051));
    let seen=0;
    for(let y=0;y<ph;y+=step)for(let x=0;x<pw;x+=step){
      let px,py,best=0;
      for(let b=y;b<Math.min(y+step,ph);b++)for(let a=x;a<Math.min(x+step,pw);a++){
        const alpha=pixels[(b*pw+a)*4+3];
        if(alpha<55)continue;
        const rank=alpha*(.45+pick());
        if(rank>best){best=rank;px=a;py=b;}
      }
      if(!best)continue;
      const i=++seen<=limit?seen-1:Math.floor(pick()*seen);
      if(i<limit)dots[i]={x:(px+.5-pw/2)/scale,y:(py+.5-ph/2)/scale};
    }
  }
  const rng=random(seed+':sparks');
  for(const p of dots){
    const a=rng()*TAU, r=.36+rng()*.72;
    p.u=Math.cos(a)*r;p.v=Math.sin(a)*r;
    p.phase=rng()*TAU;p.delay=rng();p.tone=Math.floor(rng()*3);
    p.size=.54+rng()*.77;
    p.icon=icons.some(c=>p.x>=c.x && p.x<=c.end && Math.abs(p.y-c.y)<size*.57);
  }
  return {plate,dots,size,tw,th,pw:pw/scale,ph:ph/scale};
}
function painter(g, canvas, text, seed) {
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if(!w || !h)return null;
  const narrow=w/h<=.9, small=Math.min(w,h)<600;
  // Keep the high-resolution type mask, but bound the transparent full-screen layer.
  const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1500000/(w*h)));
  canvas.width=Math.max(1,Math.floor(w*ratio));
  canvas.height=Math.max(1,Math.floor(h*ratio));
  g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);

  const picture=document.querySelector('#lake picture');
  const horizon=h-(picture?.clientHeight || h)*(narrow ? .179 : .214);
  // The large final ten-second counter moves down from the header.
  const last=document.body?.dataset.beat==='last';
  const timer=last && document.querySelector('#theatre #clock');
  const top=last ? Math.max(.41*h,(timer?.getBoundingClientRect().bottom || .51*h)+6) : .39*h;
  // A faint falling petal can reach higher than the text itself on rotation.
  const guard=last ? g.createLinearGradient(0,top-4,0,top+4) : null;
  if(guard){guard.addColorStop(0,'#000');guard.addColorStop(1,'#0000');}
  const bottom=last ? Math.min(horizon-.085*h,.672*h) : .58*h;
  const room=Math.max(16,bottom-top);
  const {plate,dots,size,tw,th,pw,ph}=compose(text,seed,w,h,room,small);
  const cx=w/2, cy=last ? Math.max(.545*h,top+th*.50) : h*.48;
  const unit=clamp(Math.min(w,h)/420,.78,1.67);
  const rx=Math.min(w*.44,Math.max(w*.24,tw*.57,h*.18));
  const ry=Math.min(h*(last ? .115 : .216),rx*.76);
  const diameter=clamp(size*.086,2.8,7.4);
  const tone=['#ff75b0','#fff0d0','#ffc466'];
  const tips=tone.map(color=>light(color));
  const pink=light('#f879ad',true), amber=light('#ffa450',true), night=light('#080927',true);
  const petal=sakura(false), flower=sakura(true);
  const rng=random(seed+':petals');
  const rays=Array.from({length:small?44:68},(_,i)=>{
    const a=TAU*(i+rng()*.6)/(small?44:68), r=.52+rng()*.52;
    return {x:Math.cos(a)*r*rx,y:Math.sin(a)*r*ry,phase:rng()*TAU,life:.77+rng()*.48};
  });
  // Staggered branches follow opposite corners instead of crowding the
  // gutters of a narrow screen. Hold the centre clear for the digits above.
  const petals=Array.from({length:small?18:26},(_,i)=>{
    const side=i%2?1:-1;
    const bend=i<2 ? .66+.21*i : i===2 ? 1.41 : -.33+((i*.309+rng()*.07)%1)*2.12;
    const gap=unit*(i<3?22:13+28*rng());
    const x=side*Math.min(w*.5-16*unit,tw*.5+gap)*Math.sin(bend);
    const y=side*(th*.5+gap)*Math.sign(Math.cos(bend))*Math.sqrt(Math.abs(Math.cos(bend)));
    const a=TAU*i*.618;
    return {x,y,phase:rng()*TAU,delay:rng(),
      u:Math.cos(a)*rx,v:Math.sin(a)*ry,drift:(rng()-.5)*.27*w,
      land:(rng()-.5)*.218*w,spin:rng()*5-2.5,scale:.55+rng()*.64};
  });

  function stamp(image,x,y,width,alpha,height=width) {
    if(alpha<.004)return;
    g.globalAlpha=Math.min(1,alpha);
    g.drawImage(image,x-width/2,y-height/2,width,height);
  }
  function glint(x,y,r,a) {
    if(a<.03)return;
    g.globalAlpha=clamp(a);g.fillStyle='#fff9dc';
    g.beginPath();
    g.moveTo(x,y-r); g.lineTo(x+.62,y-.6);g.lineTo(x+r*.72,y);
    g.lineTo(x+.62,y+.54);g.lineTo(x,y+r);
    g.lineTo(x-.62,y+.54);g.lineTo(x-r*.72,y);g.lineTo(x-.62,y-.6);
    g.closePath();g.fill();
  }
  function peony(t) {
    const radius=1-Math.exp(-t*4.9);
    const tail=1-Math.exp(-Math.max(0,t-.34)*4.9);
    const flash=Math.exp(-t*7);
    stamp(pink,cx,cy,rx*1.72,.52*flash+.18*(1-ease(t,.28,1.2)),ry*2);
    stamp(tips[1],cx,cy,unit*116,flash);
    glint(cx,cy,unit*44,flash);
    g.lineCap='round';g.lineWidth=unit*.94;
    for(let i=0;i<rays.length;i++){
      const p=rays[i], a=1-ease(t,.13,p.life);
      if(!a)continue;
      const x=cx+p.x*radius, y=cy+p.y*radius+ry*.21*t*t;
      g.strokeStyle=tone[i%3];g.globalAlpha=a*.56;
      g.beginPath();g.moveTo(cx+p.x*tail,cy+p.y*tail+ry*.21*Math.max(0,t-.26)**2);
      g.quadraticCurveTo(x-p.x*.09,y-p.y*.09-ry*.09*t,x,y);g.stroke();
      const scatter=tail+(radius-tail)*(.5+.38*Math.sin(p.phase));
      stamp(tips[(i+1)%3],cx+p.x*scatter,cy+p.y*scatter+ry*.1*t*t,unit*5,a*.74);
      stamp(tips[i%3],x,y,unit*11,a);
      if(i%5===0)glint(x,y,unit*5,a);
    }
  }
  function lettering(t) {
    const hold=ease(t,1.04,1.72)*(1-ease(t,4.46,5.2));
    // Local contrast only; the surrounding mountains and cabins stay untouched.
    g.globalCompositeOperation='source-over';
    const wrap=Math.min(w*1.32,tw*1.74+size*2.1);
    stamp(night,cx,cy,wrap,hold*.88,th*2.4+size*.64);
    stamp(pink,cx,cy,tw*1.53+size,.15*hold,th*2.05);
    stamp(plate,cx,cy,pw,hold*(dots.length ? .73 : .97),ph);
    g.globalCompositeOperation='lighter';
    const launch=1-Math.exp(-t*4.5);
    const wave=(t-2.22)*tw*.6;
    // During the reading hold the mask carries the finest strokes. Let the
    // faintest motes sleep instead of drawing hundreds of subpixel tips.
    const rest=ease(t,1.72,2.03)*(1-ease(t,4.1,4.4));
    for(let i=0;i<dots.length;i++){
      const p=dots[i];
      const fine=p.icon || (p.size<.82 && i%19!==0);
      if(fine && rest===1)continue;
      const gather=ease(t,.26+.35*p.delay,1.28+.48*p.delay);
      const leave=ease(t,4.4+.46*p.delay+.33*(p.x/tw+.5),6.61+.18*p.delay);
      const fall=leave*leave;
      const arc=launch*(1-gather);
      const land=i%41===0;
      const x=cx+p.x*gather+p.u*rx*arc+leave*(land ? -p.x+w*.11*p.u : p.u*rx*.34+Math.sin(p.phase+t*4)*size*.23);
      const y=cy+p.y*gather+p.v*ry*arc+fall*(horizon-cy-p.y)*(land ? 1 : .32+.6*p.delay)+p.v*ry*leave*(1-leave)*.74;
      if(i%7===0 && gather>0 && gather<1){
        g.globalAlpha=.19*Math.sin(gather*Math.PI);g.strokeStyle=tone[p.tone];g.lineWidth=.86*unit;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+.13*(p.u*rx-p.x),y+.13*(p.v*ry-p.y));g.stroke();
      }
      const wink=.5+.5*Math.cos(p.phase+t*5.4);
      const shimmer=Math.max(0,1-Math.abs(p.x-wave)/(size*.8));
      const a=(.35+gather*.32)*(.62+.38*wink)*(land?1-fall:1-leave)*(p.icon?1-.82*gather*(1-leave):1);
      const d=diameter*p.size*(.81+.28*wink+.35*shimmer);
      stamp(tips[p.tone],x,y,d,fine?a*(1-rest):a);
      if(!p.icon && i%19===0) glint(x,y,d*(.72+.55*shimmer),a*(wink**3+shimmer));
    }
  }
  function drift(t) {
    const spread=1-Math.exp(-t*4.1);
    g.globalCompositeOperation='source-over';
    for(let i=0;i<petals.length;i++){
      const p=petals[i], full=i<3, toLake=i>=3 && i<10;
      const f=ease(t,.46,1.84+p.delay*.35);
      const out=clamp((t-4.41-.48*p.delay)/(1.51+.24*p.delay));
      const x=cx+p.u*spread*(1-f)+p.x*f;
      const y=cy+p.v*spread*(1-f)+p.y*f;
      const wobble=Math.sin(t*2.37+p.phase);
      const dx=toLake ? (cx+p.land-x)*ease(out,0,1) : p.drift*out;
      const end=toLake ? horizon+h*.024 : y+h*(.11+.16*p.delay);
      const px=x+dx+unit*8*wobble*(1-out);
      const py=y+(end-y)*out*out+unit*6*Math.sin(p.phase+t*1.55)*(1-out);
      const a=ease(t,.055,.53)*(1-ease(out,toLake ? .91 : .76,1))*(.59+.33*wobble*wobble)*(last?ease(py,top-2,top+12):1);
      if(a>.005){
        const d=unit*(full?(i===2?13:20):p.scale*11);
        stamp(pink,px,py,d*2.45,a*.28);
        g.save();g.translate(px,py);g.rotate(p.phase+t*p.spin*(full ? .18 : 1));
        stamp(full?flower:petal,0,0,d*(full?1:.39+.57*Math.abs(wobble)),a,d);
        g.restore();
        if(f>.6){
          const sx=px+unit*11*Math.cos(t+p.phase), sy=py+unit*13*wobble;
          stamp(tips[i%3],sx,sy,unit*6,a*.83);
          if(i%4===0)glint(sx,sy,unit*5,a*wobble*wobble);
        }
      }
      if(toLake && out===1){
        const since=t-5.92-.72*p.delay;
        if(since<0 || since>.64)continue;
        const r=unit*(3+since*32);
        g.strokeStyle='#ffd3dc';g.globalAlpha=.47*(1-since/.64);g.lineWidth=.85;
        g.beginPath();g.ellipse(cx+p.land,end,r,r*.19,0,0,TAU);g.stroke();
      }
    }
  }
  function water(t) {
    const band=Math.min(w*.235,tw*.62+size), depth=h-horizon;
    g.globalCompositeOperation='source-over';
    const power=(.23+.29*Math.exp(-t*1.5)+.11*ease(t,5,6))*(1-ease(t,6.12,6.8));
    stamp(pink,cx,horizon+.28*depth,band*1.7,power*.44,depth*.63);
    stamp(amber,cx,horizon+.22*depth,band*.65,power*.31,depth*.49);
    for(let i=0;i<34;i++){
      const k=i/34, u=Math.sin(73.4*i+.31*Math.sin(2*t+i));
      const x=cx+u*band*(.17+.41*k), y=horizon+depth*(.018+.66*k);
      const d=band*(.085+.22*Math.sin(i*32+t*1.8)**2);
      stamp(tips[i%3],x,y,d,power*(1-k*.86)*.92,unit*(3+2*k));
    }
  }
  return t=>{
    g.clearRect(0,0,w,h);
    g.globalCompositeOperation='lighter';
    if(t<1.25)peony(t);
    lettering(t);
    water(t);
    drift(t);
    g.globalAlpha=1;
    if(guard){
      g.globalCompositeOperation='destination-out';
      g.fillStyle=guard;
      g.fillRect(0,0,w,top+5);
      g.globalCompositeOperation='source-over';
    }
  };
}

// The host owns positioning, clock sync and audio. startsAt is in this
// page's performance.now() domain. clear() is reusable and detaches all hooks.
export function mountPetals(canvas, {boom=()=>{}}={}) {
  const g=canvas.getContext('2d');
  if(!g)return {show(){},clear(){}};
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let current=null, paint=null, raf=0, timer=0, previous=-Infinity, bounds='';
  const observer=window.ResizeObserver ? new ResizeObserver(layout) : null;
  const beat=new MutationObserver(layout);

  function stop() {
    cancelAnimationFrame(raf);clearTimeout(timer);
    raf=timer=0;
  }
  function clear() {
    stop();
    current=paint=null;bounds='';
    observer?.disconnect();beat.disconnect();
    window.removeEventListener('resize',layout);
    window.removeEventListener('pagehide',stop);
    window.removeEventListener('pageshow',wake);
    document.removeEventListener('visibilitychange',wake);
    motion.removeEventListener('change',wake);
    // Release the backing store and the last phrase, not just its opacity.
    canvas.width=canvas.height=1;
  }
  function tick() {
    raf=0;
    if(!current || document.hidden)return;
    const now=performance.now(), age=now-current.start;
    if(age>=LIFE){clear();return;}
    if(age<0){
      timer=setTimeout(wake,Math.min(2147483647,Math.ceil(-age)));
      return;
    }
    if(!current.sounded){
      const event=current;
      event.sounded=true;
      try { boom('peony'); } catch { /* Audio must never block the sky. */ }
      if(current!==event)return;
    }
    if(!timer)timer=setTimeout(wake,Math.ceil(LIFE-age));
    if(!paint)return;
    if(motion.matches){paint(2.92);return;}
    if(now-previous>=15){paint(age*.001);previous=now;}
    raf=requestAnimationFrame(tick);
  }
  function wake() {
    stop();
    if(!current || document.hidden)return;
    if(performance.now()-current.start>=LIFE){clear();return;}
    layout(true);
  }
  function layout(force=false) {
    if(!current || document.hidden)return;
    const key=[canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,document.body?.dataset.beat==='last'].join('/');
    if(key!==bounds){
      bounds=key;
      paint=painter(g,canvas,current.text,current.seed);
    } else if(force!==true)return;
    stop();previous=-Infinity;tick();
  }
  function show(text,seed,startsAt=performance.now()) {
    const value=phrase(text), key=String(seed??0);
    if(!value || !Number.isFinite(startsAt) || performance.now()-startsAt>=LIFE)return;
    if(current && current.start===startsAt && current.seed===key && current.text===value)return;
    clear();
    current={text:value,seed:key,start:startsAt,sounded:false};
    observer?.observe(canvas);
    if(document.body)beat.observe(document.body,{attributes:true,attributeFilter:['data-beat']});
    window.addEventListener('resize',layout);
    window.addEventListener('pagehide',stop);
    window.addEventListener('pageshow',wake);
    document.addEventListener('visibilitychange',wake);
    motion.addEventListener('change',wake);
    wake();
  }
  return {show,clear};
}
