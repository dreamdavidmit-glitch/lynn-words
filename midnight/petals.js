import { graphemes, splitWishes } from './verses.js?v=verses88';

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
  if (color==='#080927') s.addColorStop(.56,color+'d3');
  else if (mist) s.addColorStop(.52,color+'40');
  s.addColorStop(1, color+'00');
  g.fillStyle=s;
  g.fillRect(0,0,64,64);
  return c;
}

// The edge of a petal is a thread of light; the interior stays transparent.
function petal(color) {
  const c=surface(64,104), g=c.getContext('2d');
  const silk=g.createLinearGradient(12,0,44,99);
  silk.addColorStop(0,'#fcfbff');
  silk.addColorStop(.31,color+'cc');silk.addColorStop(1,color+'04');
  g.fillStyle=silk;
  g.beginPath();g.moveTo(29,100);
  g.bezierCurveTo(32,74,1,48,22,9);g.quadraticCurveTo(26,4,32,16);
  g.quadraticCurveTo(41,1,48,7);g.bezierCurveTo(59,49,26,64,29,100);
  g.fill();
  g.beginPath();g.moveTo(29,91);g.quadraticCurveTo(47,44,44,16);
  g.quadraticCurveTo(51,29,29,91);g.fillStyle='#fffaff85';g.fill();
  return c;
}
const font = size => (size<26?'400 ':'300 ')+size+'px "Avenir Next","Segoe UI Light","Helvetica Neue","PingFang SC","Microsoft YaHei Light","Microsoft YaHei","Noto Sans CJK SC","Apple Color Emoji","Segoe UI Emoji",sans-serif';

// Fit graphemes, not UTF-16 code units. Prefer a breath at a space or a
// punctuation mark. Keep full joined scripts and the emoji joiner intact.
function compose(text,seed,w,h,room,small) {
  const plate=surface(1,1),g=plate.getContext('2d',{willReadFrequently:true});
  const han=/[\u3040-\u30ff\u3400-\u9fff]/u.test(text);
  const joined=/[\u0590-\u0fff]/u.test(text);
  const track=joined?0:han?.092:.012;
  const punct=/^[，、。；：！？”’]/u, icons=[];
  g.font=font(100);
  const chars=graphemes(text).map(ch=>({ch,em:punct.test(ch)?.60:g.measureText(ch).width/100}));
  const span=row=>row.reduce((n,v)=>n+v.em+track,-track);
  const width=Math.min(w*(w<h?.818:.756),962);
  const height=Math.min(h*.21,room);
  const ideal=Math.min(w*(han?.138:.151),h*.112,94);
  const fit=rows=>Math.min(ideal,width/Math.max(...rows.map(span),.2),height/(rows.length===1?1.09:2.48));
  let rows=[chars],size=fit(rows),score=size;
  const trim=row=>row.filter((c,i)=>i&&i<row.length-1||/\S/u.test(c.ch));
  if(size<ideal*.81 && chars.length>3){
    for(let i=1;i<chars.length;i++){
      const a=trim(chars.slice(0,i)),b=trim(chars.slice(i));
      if(!a.length||!b.length||/^[，。、！：！？；,.!?;:…）】]/u.test(b[0].ch)||/^[“‘（【]/u.test(a[a.length-1].ch))continue;
      const cut=/[a-z0-9]/i.test(chars[i-1].ch)&&/[a-z0-9]/i.test(chars[i].ch);
      const pause=/[\s,.!?;，。！、？]/u.test(chars[i-1].ch)||/^\s/u.test(chars[i].ch);
      const s=fit([a,b]), mark=s*(cut?.58:pause?.93:.818)-Math.abs(span(a)-span(b))*.56;
      if(mark>score){rows=[a,b];size=s;score=mark;}
    }
  }
  const line=1.43*size;
  const tw=Math.max(.2,...rows.map(span))*size,th=size+(rows.length-1)*line;
  const scale=Math.min(2.75,1810/(tw+size*.52),446/(th+size*.52));
  plate.width=Math.ceil((tw+size*.52)*scale);
  plate.height=Math.ceil((th+size*.52)*scale);
  const pw=plate.width,ph=plate.height;
  g.setTransform(scale,0,0,scale,pw/2,ph/2);
  g.font=font(size);g.textAlign='center';g.textBaseline='alphabetic';
  rows.forEach((row,j)=>{
    const y=(j-(rows.length-1)/2)*line;
    const tint=g.createLinearGradient(0,y-size*.55,0,y+size*.55);
    tint.addColorStop(0,'#e0eaff');tint.addColorStop(.47,'#fffbf8');tint.addColorStop(1,'#ffdbdc');
    g.fillStyle=tint;
    const str=row.map(c=>c.ch).join(''),box=g.measureText(str);
    const baseline=y+((box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2||.355*size);
    if(joined){g.fillText(str,0,baseline,width);return;}
    let x=-span(row)*size/2;
    for(const {ch,em} of row){
      if(/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(ch))icons.push({x,y,end:x+em*size});
      g.fillText(ch,x+(punct.test(ch)?.49:em/2)*size,baseline);
      x+=size*(em+track);
    }
  });

  // A stratified reservoir covers thin strokes, dots and punctuation without
  // giving the first half of a long message all the fireflies.
  const dots=[], limit=small?500:820, pick=random(seed+':mask');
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
    p.phase=rng()*TAU;p.delay=rng();p.tone=p.x<0?(rng()<.71?0:1):(rng()<.71?2:1);
    p.size=.54+rng()*.77;
    p.icon=icons.some(c=>p.x>=c.x && p.x<=c.end && Math.abs(p.y-c.y)<size*.57);
  }
  // Bake the diffusion once, offscreen. The moving scene only composites
  // the cached wash; the sharp glyph mask above it remains at native scale.
  const halo=surface(pw,ph), ink=halo.getContext('2d');
  ink.shadowBlur=size*scale*.13;
  ink.shadowColor='#b1beff';
  ink.shadowOffsetX=pw;
  ink.drawImage(plate,-pw,0);
  return {plate,halo,dots,size,tw,th,pw:pw/scale,ph:ph/scale};
}
function painter(g, canvas, text, seed, show) {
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
  // Let the clock fade finish above the first line, including tall accents.
  const fadeEnd=top+6;
  const guard=last ? g.createLinearGradient(0,top-5,0,fadeEnd) : null;
  if(guard){guard.addColorStop(0,'#000');guard.addColorStop(1,'#0000');}
  const bottom=last ? Math.min(horizon-.085*h,.672*h) : .58*h;
  const room=Math.max(16,bottom-top);
  const {plate,halo,dots,size,tw,th,pw,ph}=compose(text,seed,w,h,room,small);
  // Leave the upper field to the clock and the hand-drawn year during a show.
  const cx=w/2, cy=last ? Math.max(.545*h,fadeEnd+th*.50+size*.08) : h*(show?.597:.48);
  const unit=clamp(Math.min(w,h)/420,.78,1.67);
  const rx=Math.min(w*.44,Math.max(w*.24,tw*.57,h*.18));
  const ry=Math.min(h*(last ? .115 : .216),rx*.76);
  const diameter=clamp(size*.086,2.8,7.4);
  const tone=['#93caff','#dacbff','#ffbba4'];
  const tips=tone.map(color=>light(color));
  const haze=tone.map(color=>light(color,true));
  const night=light('#080927',true);
  const silk=tone.map(petal);
  const rng=random(seed+':aurora');
  const rays=Array.from({length:small?54:80},(_,i)=>{
    const a=TAU*i*.618, r=(.57+rng()*.48)*(.85+.14*Math.cos(a*7));
    return {x:Math.cos(a)*r*rx,y:Math.sin(a)*r*ry,phase:rng()*TAU,life:.76+rng()*.53};
  });
  // Send light up from the two cabin windows. The petals settle along
  // complementary arcs above and below the line, never in front of a glyph.
  const petals=Array.from({length:small?14:20},(_,i)=>{
    const side=i%2?1:-1, q=i<2?.86:rng()*1.76-.84;
    const span=Math.min(w*.435,tw*.50+size*.49), gap=(i<2?26:16+26*rng())*unit;
    const x=side*q*span;
    const y=side*(th*.5+gap+side*x*.046);
    const a=TAU*i*.618;
    return {x,y,phase:rng()*TAU,delay:rng(),u:Math.cos(a)*rx,v:Math.sin(a)*ry,
      land:(rng()-.5)*w*.32,spin:(rng()-.5)*1.85,scale:.65+rng()*.69};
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
  function rise(t) {
    const span=Math.min(w*(narrow?.32:.29),h*.72);
    for(const side of [-1,1]){
      const tint=side<0?0:2;
      let x,y;
      for(let j=0;j<29;j++){
        const q=(t-j*.014)/.64;
        if(q>1)continue;
        if(q<0)break;
        const u=1-q, fade=(1-j/29)**1.65*ease(q,0,.16);
        const px=cx+side*span*u*(1+.64*Math.sin(q*Math.PI));
        const py=cy+(horizon-cy)*u*u-Math.sin(q*Math.PI)*ry*(side<0?.31:.66);
        if(j===0){
          stamp(haze[tint],px,py,unit*52,.58*fade);
          stamp(tips[tint],px,py,unit*17,fade);
          glint(px,py,unit*7,fade);
        }
        if(x!==undefined){
          g.globalAlpha=fade*.87;g.lineWidth=(.35+fade*1.22)*unit;
          g.strokeStyle=tone[tint];g.beginPath();g.moveTo(x,y);g.lineTo(px,py);g.stroke();
        }
        stamp(tips[tint],px+Math.sin(j*2+t)*j*.28,py,unit*5,fade);
        x=px;y=py;
      }
    }
  }
  function peony(t) {
    const radius=1-Math.exp(-t*5.32);
    const tail=1-Math.exp(-Math.max(0,t-.29)*5.32);
    const flash=Math.exp(-t*7.4);
    stamp(haze[1],cx,cy,rx*1.94,.47*flash+.19*(1-ease(t,.2,1.2)),ry*2.1);
    stamp(tips[1],cx,cy,unit*114,flash);
    glint(cx,cy,unit*42,flash);
    g.lineCap='round';g.lineWidth=unit*.90;
    for(let i=0;i<rays.length;i++){
      const p=rays[i], a=1-ease(t,.14,p.life);
      if(!a)continue;
      const col=i%4===0?1:p.x<0?0:2;
      const x=cx+p.x*radius, y=cy+p.y*radius+ry*.19*t*t;
      g.strokeStyle=tone[col];g.globalAlpha=a*.61;
      g.beginPath();g.moveTo(cx+p.x*tail,cy+p.y*tail+ry*.19*Math.max(0,t-.25)**2);
      g.quadraticCurveTo(x-p.x*.09+p.y*.09,y-p.y*.09-p.x*.07-ry*.1*t,x,y);g.stroke();
      const scatter=tail+(radius-tail)*(.5+.38*Math.sin(p.phase));
      stamp(tips[col],cx+p.x*scatter,cy+p.y*scatter+ry*.1*t*t,unit*5,a*.74);
      stamp(tips[col],x,y,unit*12,a);
      if(i%5===0)glint(x,y,unit*5,a);
    }
  }
  function lettering(t) {
    const hold=ease(t,1.24,1.77)*(1-ease(t,4.61,5.28));
    const sweep=ease(t,1.45,3.58);
    const wrap=Math.min(w*1.42,tw*1.7+size*2.3);
    g.globalCompositeOperation='source-over';
    stamp(night,cx,cy,wrap,hold*.91,th*2.45+size*.8);
    for(const s of [-1,1]){
      stamp(haze[1+s],cx+s*tw*.3,cy+s*th*.19,tw*.92+size,.13*hold,th*2.16);
    }
    stamp(halo,cx,cy,pw,hold*.68,ph);
    stamp(plate,cx,cy,pw,hold,ph);
    g.globalCompositeOperation='lighter';
    const wave=(sweep-.5)*(tw+size*.9);
    const open=Math.max(0,t-.64),launch=1-Math.exp(-open*5);
    const rest=ease(t,1.72,2.02)*(1-ease(t,4.35,4.68));
    for(let i=0;i<dots.length;i++){
      const p=dots[i],j=p.tone;
      const fine=p.icon||i%17!==0;
      if(fine&&rest===1)continue;
      const gather=ease(open,.095+.18*p.delay,.89+.49*p.delay);
      const leave=ease(t,4.55+.28*p.delay+.3*(p.x/tw+.5),6.30+.44*p.delay);
      const fall=leave*leave, arc=launch*(1-gather);
      const land=i%31===0;
      const x=cx+p.x*gather+p.u*rx*arc+leave*(land?-p.x+w*.11*p.u:p.u*rx*.33+Math.sin(p.phase+t*2.5)*size*.26);
      const y=cy+p.y*gather+p.v*ry*arc+fall*(horizon-cy-p.y)*(land?1:.21+.69*p.delay)+p.v*ry*leave*(1-leave)*.74;
      const wink=.5+.5*Math.cos(p.phase+t*4.2);
      const shine=clamp(1-Math.abs(p.x-wave)/(.67*size));
      const a=(.43+.22*gather)*(.61+.39*wink)*(land?1-fall:1-leave)*
        (1-rest*(fine?1:.88-.75*shine))*(p.icon?1-.92*gather*(1-leave):1);
      const d=diameter*p.size*(.79+.3*wink+.37*shine);
      stamp(tips[j],x,y,d,a);
      if(!fine)glint(x,y,d*(.65+.57*shine),a*(wink**3+shine));
    }
  }
  function drift(t) {
    const open=t-.64,spread=1-Math.exp(-open*4.3);
    g.globalCompositeOperation='source-over';
    const off=ease(t,4.28,5.34);
    const breathe=ease(t,1.22,2.22)*(1-off);
    // Two fine, opposing sweeps. The glints turn through, rather than
    // cutting across, the blank space that frames the sentence.
    if(breathe>.005){
      const span=Math.min(w*.42,tw*.51+size*.52);
      for(const s of [-1,1]){
        const u=ease(t,1.37,4.93), r=clamp(u-.39),c=1+s;
        const edge=th*.5+unit*18;
        for(let i=0;i<=20;i++){
          const f=u+(r-u)*i*.05, a=(1-i*.05)**1.32*breathe;
          const x=cx+s*(f*2-1)*span,y=cy+s*(edge+unit*13*Math.sin(Math.PI*f));
          stamp(tips[c],x,y,(i===0?11:3)*unit,a*.82);
          if(!i)glint(x,y,5*unit,a*.92);
        }
      }
    }
    for(let i=0;i<petals.length;i++){
      const p=petals[i], c=i%4===0?1:i%2?2:0;
      const f=ease(open,.28,1.09+p.delay*.32);
      const elapsed=t-4.29-p.delay*.38;
      const out=clamp(elapsed/1.73);
      const x=cx+p.u*spread*(1-f)+p.x*f;
      const y=cy+p.v*spread*(1-f)+p.y*f;
      const wobble=Math.sin(t*2.3+p.phase), end=horizon+h*.024;
      const px=x+(cx+p.land-x)*ease(out,0,1)+unit*10*wobble*(1-out);
      const py=y+(end-y)*out*out+unit*7*Math.sin(p.phase+t*1.35)*(1-out);
      const a=ease(open,.03,.58)*(1-ease(out,.73,1))*(.47+.35*wobble*wobble)*(last?ease(py,top-2,top+12):1);
      if(a>.004){
        const d=unit*p.scale*(i<2?17:10);
        stamp(haze[c],px,py,d*2.46,a*.16);
        g.save();g.translate(px,py);g.rotate(p.phase+t*p.spin);
        stamp(silk[c],0,0,d*(.28+.34*Math.abs(wobble)),a,d);
        g.restore();
        if(i%4===0)glint(px+unit*9*Math.cos(t+p.phase),py+unit*10*wobble,unit*4.5,a);
      }else if(i%2===0&&out===1&&elapsed<2.25){
        const since=elapsed-1.73,r=unit*(1.5+since*35);
        g.strokeStyle=tone[c];g.globalAlpha=.42*(1-since/.52);g.lineWidth=.84;
        g.beginPath();g.ellipse(cx+p.land,end,r,r*.2,0,0,TAU);g.stroke();
      }
    }
  }
  function water(t) {
    const band=Math.min(w*.235,tw*.62+size), depth=h-horizon;
    g.globalCompositeOperation='source-over';
    const power=(.23+.29*Math.exp(-t*1.5)+.11*ease(t,5,6))*(1-ease(t,6.12,6.8));
    stamp(haze[0],cx,horizon+.28*depth,band*1.7,power*.44,depth*.63);
    stamp(haze[2],cx,horizon+.22*depth,band*.65,power*.31,depth*.49);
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
    if(t<1.08)rise(t);
    if(t>=.64){
      if(t<1.94)peony(t-.64);
      lettering(t);
      drift(t);
    }
    water(t);
    g.globalAlpha=1;
    if(guard){
      g.globalCompositeOperation='destination-out';
      g.fillStyle=guard;
      g.fillRect(0,0,w,fadeEnd+1);
      g.globalCompositeOperation='source-over';
    }
  };
}

// The host owns positioning, clock sync and audio. startsAt is in this
// page's performance.now() domain. clear() is reusable and detaches all hooks.
export function mountPetals(canvas, {boom=()=>{}}={}) {
  const g=canvas.getContext('2d');
  if(!g)return {show(){return false;},clear(){}};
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
    canvas.removeAttribute('data-lit');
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
    if(!current.lit){
      canvas.setAttribute('data-lit','');
      current.lit=true;
    }
    if(!current.sounded&&(motion.matches||age>=640)){
      const event=current;
      event.sounded=true;
      try { if(age<920)boom('peony'); } catch { /* Audio must never block the sky. */ }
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
      // Keep this verse on one baseline if a preview or replay starts or ends.
      // Only the large final countdown needs a separate protective layout.
      if(document.body?.dataset.beat==='last')current.show=true;
      paint=painter(g,canvas,current.text,current.seed,current.show);
    } else if(force!==true)return;
    stop();previous=-Infinity;tick();
  }
  function show(text,seed,startsAt=performance.now()) {
    // Each call paints one screen. Scheduling the remaining pages belongs to the host.
    const value=splitWishes(text)[0], key=String(seed??0);
    if(!value || !Number.isFinite(startsAt) || performance.now()-startsAt>=LIFE)return;
    if(current && current.start===startsAt && current.seed===key && current.text===value)return;
    clear();
    current={text:value,seed:key,start:startsAt,lit:false,sounded:false,show:document.body?.dataset.beat==='show'};
    observer?.observe(canvas);
    if(document.body)beat.observe(document.body,{attributes:true,attributeFilter:['data-beat']});
    window.addEventListener('resize',layout);
    window.addEventListener('pagehide',stop);
    window.addEventListener('pageshow',wake);
    document.addEventListener('visibilitychange',wake);
    motion.addEventListener('change',wake);
    wake();
    if(!paint || g.isContextLost?.()){clear();return false;}
    return true;
  }
  return {show,clear};
}
