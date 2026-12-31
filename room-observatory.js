import {winterStars} from './room-weather.js';
import {optics,reticle} from './room-eyepiece.js?v=oneMoon1';
import * as T from './vendor/three/three.module.min.js';
import {connect} from './universe/api.js';
import {visibleSky,nearest} from './universe/window-sky.js';
const tau=2*Math.PI;
const color=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#ffe7b7';
function magnitude(id){
  let h=17;
  for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);
  return .62+.61*((h>>>0)%997)/997;
}
function point(g,x,y,tint,r){
  const glow=g.createRadialGradient(x,y,0,x,y,6*r);
  glow.addColorStop(0,tint);glow.addColorStop(.19,tint+'52');glow.addColorStop(.46,tint+'15');glow.addColorStop(1,tint+'00');
  g.fillStyle=glow;g.fillRect(x-6*r,y-6*r,12*r,12*r);
  g.fillStyle='#fffbea';g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  if(r<2.25)return;
  g.strokeStyle=tint+'94';g.lineWidth=.75;g.beginPath();
  g.moveTo(x-r*3,y);g.lineTo(x+r*3,y);g.moveTo(x,y-r*4);g.lineTo(x,y+r*4);g.stroke();
}
export function starLayer(){
  const plate=document.createElement('canvas');plate.width=1536;plate.height=576;
  const map=new T.CanvasTexture(plate);
  map.colorSpace=T.SRGBColorSpace;
  return {memorySky:{value:map},streak:{value:-1},streakColor:{value:new T.Color()}};
}
export function observatory(stage,links,layer,role,reduced,festive=false,photoMoon=null,closeTools){
  const dialog=document.createElement('dialog');dialog.className='sky-finder';
  dialog.setAttribute('aria-label','阳台望远镜');
  dialog.innerHTML=`<canvas aria-label="拖动观测，双指缩放，点月亮或亮星打开内容"></canvas>
    <header><div><small>THE OBSERVATORY</small><strong>阳台望远镜</strong></div><button type="button">回房间</button></header>
    <div class="lens-target"></div>
    <div class="lens-base"><div class="lens-zoom"><button aria-label="缩小">−</button><input aria-label="观测倍率" type="range" min="1" max="5" value="1" step=".25"><button aria-label="放大">＋</button><output>1×</output><button>归位</button></div>
    <div class="lens-links"></div></div>
    <section hidden><div><strong>回忆星图</strong><button>收起</button></div><p role="status">正在寻找回忆…</p><div class="lens-stars"></div></section>`;
  stage.append(dialog);
  const find=s=>dialog.querySelector(s),canvas=find('canvas'),slider=find('input'),list=find('.lens-stars'),drawer=find('section');
  const g=canvas.getContext('2d'),tex=layer.memorySky.value,plate=tex.image,ctx=plate.getContext('2d');
  if(festive){winterStars(ctx,768-.35*960,288-.027*960,.153*960);tex.needsUpdate=true;}
  const api=connect(()=>clear());
  const trigger=document.createElement('button');trigger.type='button';trigger.textContent='阳台望远镜';links.prepend(trigger);
  const portal=(text,id,trip)=>{
    const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.universe='room';
    if(id)b.dataset.star=id;
    if(trip)b.dataset.trip=trip;
    b.onclick=()=>dialog.close();return b;
  };
  const inbox=portal('星光信箱',null,'mail'),moon=portal('心情月球 ↗',null,'moon');
  // Lynn's room can itself be inside a section. Bind the drawer's own
  // button, not the first button matching an ancestor outside the dialog.
  const fold=drawer.querySelector('button'),chart=document.createElement('button');
  chart.type=fold.type='button';chart.textContent='回忆星图';
  function showChart(open){
    drawer.hidden=!open;
    chart.setAttribute('aria-expanded',String(open));
  }
  showChart(false);
  chart.onclick=()=>{showChart(drawer.hidden);if(!drawer.hidden)fold.focus();};
  function foldChart(){showChart(false);chart.focus({preventScroll:true});}
  fold.onclick=foldChart;
  let menuKey,returnKey;
  dialog.oncancel=e=>{
    if(!drawer.hidden){e.preventDefault();fold.click();}
    else if(!e.defaultPrevented)returnKey=menuKey;
  };
  find('.lens-links').append(chart,portal('回忆图鉴',null,'memories'),portal('数学星座',null,'math'),inbox);
  const target=find('.lens-target'),caption=document.createElement('small');
  target.append(caption,moon);
  let sky=visibleSky([],role),revision='',ended=false,busy=false,epoch=0,elapsed=0,active='',last=0,previous=0;
  const seen=new Set(),buttons=new Map(),pointers=new Map();
  let x=0,y=0,zoom=1,drag=null,glass,frame=0,w,h,k,cx,cy,r,activeStar;
  const project=s=>{
    const a=s.x-.155,b=s.y-.347,d=Math.hypot(a,b);
    const scale=1+.195*Math.max(0,1-d/.95)/d;
    return {u:a*scale,v:b*scale};
  };
  function draw(){
    if(!dialog.open||!glass)return;
    const mx=cx-x*k,my=cy+y*k;
    glass.paint(g,w,h,mx,my,r,x,y,zoom);
    if(festive)winterStars(g,mx-.505*k,my-.13*k,.153*k);
    reticle(g,cx,cy,Math.min(w*.41,h*.305));
    let best=32;activeStar=null;
    for(const star of sky.stars){
      const {u,v}=project(star),a=cx+(u-x)*k,b=cy+(y-v)*k;
      if(a<-30||a>w+30||b<-30||b>h+30)continue;
      const dist=Math.hypot(a-cx,b-cy);
      if(dist<best){best=dist;activeStar=star;}
      point(g,a,b,color(star.color),magnitude(star.id)*(1.95+zoom*.28));
    }
    target.hidden=!activeStar&&(Math.hypot(x,y)*k>r*.42||cy+r+78>h-(h<541?90:158));
    target.style.top=(cy+(activeStar?25:r+14))+'px';
    if(!target.hidden){
      caption.textContent=activeStar?'MEMORY STAR':glass.phase.label+'   /   MOOD MOON';
      moon.textContent=(activeStar?.name||'心情月球')+' ↗';
      if(activeStar)moon.dataset.star=activeStar.id;else delete moon.dataset.star;
    }
  }
  function render(){
    if(!dialog.open)return;
    w=canvas.clientWidth;h=canvas.clientHeight;
    const dpr=Math.min(2,devicePixelRatio,2200/Math.max(w,h));
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    g.setTransform(dpr,0,0,dpr,0,0);
    cx=w/2;cy=h*.423;
    k=Math.min(w*.84,h*.85)*zoom;
    r=k*.177;
    slider.value=zoom;find('output').textContent=zoom+'×';
    slider.style.setProperty('--level',(zoom-1)*25+'%');
    draw();
  }
  const observer=new ResizeObserver(render);
  function update(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});
  }
  function magnify(z){
    zoom=Math.min(5,Math.max(1,Math.round(z*4)/4));render();
  }
  const [less,more,reset]=dialog.querySelectorAll('.lens-zoom button');
  less.onclick=()=>magnify(zoom-.5);more.onclick=()=>magnify(zoom+.5);
  reset.onclick=()=>{x=y=0;showChart(false);magnify(1);};
  canvas.onwheel=e=>{e.preventDefault();magnify(zoom-Math.sign(e.deltaY)*.25);};
  // A hidden menu opener can't take native dialog focus. Its replacement
  // is only for normal exits; the final blur can arrive after close.
  function restoreMenuFocus(){
    if(!returnKey||dialog.open||dialog.contains(document.activeElement))return;
    const key=returnKey;returnKey=null;
    if(ended||paused()||!document.hasFocus()||document.activeElement!==document.body||
       document.body.classList.contains('message-open')||document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])'))return;
    if(key.getAttribute('aria-expanded')==='false'&&key.getClientRects().length&&
       key.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false)key.focus({preventScroll:true});
  }
  dialog.addEventListener('focusout',e=>{
    if(dialog.open||!returnKey)return;
    if(e.relatedTarget)returnKey=null;else queueMicrotask(restoreMenuFocus);
  });
  dialog.addEventListener('close',()=>{
    pointers.clear();drag=null;observer.disconnect();showChart(false);
    glass=null;canvas.width=canvas.height=1;
    restoreMenuFocus();
  });
  function refreshView(){
    ctx.clearRect(0,0,1536,576);
    if(festive)winterStars(ctx,768-.35*960,288-.027*960,.153*960);
    buttons.clear();list.replaceChildren();
    for(const s of sky.stars){
      point(ctx,768+s.x*960,288+(.45-s.y)*960,color(s.color),1.91*magnitude(s.id));
      const row=document.createElement('div'),focus=document.createElement('button');
      focus.type='button';focus.textContent='定位';
      focus.onclick=()=>{const {u,v}=project(s);x=u;y=v;foldChart();render();};
      const open=portal(s.name,s.id);buttons.set(s.id,open);
      row.append(open,focus);list.append(row);
    }
    tex.needsUpdate=true;
    inbox.textContent=sky.mail.length&&!sky.quiet?'打开来信':'星光信箱';
    inbox.dataset.trip='mail';delete inbox.dataset.star;
    if(sky.mail.length&&!sky.quiet)inbox.dataset.star=sky.mail[0].id;
    find('p').textContent=sky.stars.length?'拖动星空，点选亮星或下方的名字查看回忆。':'还没有回忆恒星。去回忆图鉴写下第一件小事吧。';
    if(dialog.open)draw();
  }
  function clear(){
    epoch++;revision='';sky=visibleSky([],role);layer.streak.value=-1;active='';refreshView();
    find('p').textContent='星空暂时未连接，稍后自动重试。';
  }
  function paused(){return document.hidden||!api.checked()||document.documentElement.classList.contains('in-universe');}
  async function poll(){
    if(ended||!stage.isConnected)return;
    if(paused()){if(revision||busy)clear();return;}
    if(busy)return;
    busy=true;const turn=epoch;
    try{
      const result=await api.state(revision);
      if(ended||turn!==epoch||paused())return;
      if(result.who!==role){clear();return;}
      if(result.unchanged)return;
      sky=visibleSky(result.items,role);revision=result.revision;
      if(sky.quiet||sky.reduce||!sky.mail.some(m=>m.id===active)){active='';layer.streak.value=-1;}
      refreshView();
    }catch{if(!ended&&turn===epoch)clear();}finally{busy=false;}
  }
  function open(event){
    if(!dialog.open){
      menuKey=returnKey=null;
      if(paused())clear();
      dialog.showModal();
      // A touch tap need not focus its button, so focusout alone won't
      // always collapse the menu that brought us here.
      if(event?.currentTarget===trigger)menuKey=closeTools?.();
      glass=optics(layer,photoMoon);observer.observe(canvas);x=y=0;zoom=1;render();poll();
    }
  }
  trigger.onclick=open;find(':scope > header > button').onclick=()=>{returnKey=menuKey;dialog.close();};
  dialog.onkeydown=e=>e.stopPropagation();
  slider.oninput=()=>magnify(+slider.value);
  function span(){
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  }
  canvas.onpointerdown=e=>{
    if(!drawer.hidden){showChart(false);return;}
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);
    if(pointers.size===1)drag={a:e.clientX,b:e.clientY,x,y,moved:false};
    else drag={pinch:span(),zoom,moved:true};
  };
  canvas.onpointermove=e=>{
    if(!drag||!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,e);
    if(drag.pinch){if(pointers.size===2)magnify(drag.zoom*span()/drag.pinch);return;}
    const dx=e.clientX-drag.a,dy=e.clientY-drag.b;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    if(!drag.moved)return;
    x=T.MathUtils.clamp(drag.x-dx/k,-.98,.85);y=T.MathUtils.clamp(drag.y+dy/k,-.5,.58);update();
  };
  canvas.onpointercancel=()=>{pointers.clear();drag=null;};
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);
    const tap=drag&&!drag.moved;if(!pointers.size)drag=null;
    if(!tap||paused())return;
    const rect=canvas.getBoundingClientRect(),a=e.clientX-rect.left-cx,b=e.clientY-rect.top-cy;
    if(Math.hypot(a+x*k,b-y*k)<r+4){delete moon.dataset.star;moon.click();return;}
    let best=23,hit;
    for(const s of sky.stars){
      const {u,v}=project(s),d=Math.hypot(a-(u-x)*k,b-(y-v)*k);
      if(d<best){best=d;hit=s;}
    }
    if(hit)buttons.get(hit.id)?.click();
  };
  const suspend=()=>{dialog.close();clear();};
  document.addEventListener('visibilitychange',poll);
  window.addEventListener('lynn-universe-opened',suspend);
  window.addEventListener('lynn-universe-closed',poll);
  const timer=setInterval(()=>{
    if(!stage.getClientRects().length){if(revision)clear();return;}
    poll();
  },12000);
  setTimeout(poll,0);
  return {open,
    has:(u,v)=>!!nearest(sky.stars,u,v,.021),
    hit(u,v){
      if(paused())return false;
      const star=nearest(sky.stars,u,v,.021);
      if(star)buttons.get(star.id)?.click();
      return !!star;
    },
    tick(now,cam){
      if(!api.checked()){if(revision)clear();return;}
      if(active){
        // A slow first shader compilation must not consume the entire flight.
        elapsed+=Math.min(135,Math.max(0,now-previous));previous=now;
        const t=elapsed/2700;
        layer.streak.value=t>=1?-1:t;
        if(t>=1){active='';last=now;}
      }else if(sky.mail.length&&!reduced&&!sky.reduce&&!sky.quiet&&!dialog.open&&
        (!last||now-last>6000)&&Math.cos(cam.rotation.y)<-.81&&cam.rotation.x>-.15){
        const signal=sky.mail.find(m=>!seen.has(m.id));
        if(!signal)return;
        seen.add(signal.id);active=signal.id;elapsed=0;previous=now;layer.streak.value=0;
        layer.streakColor.value.set(color(signal.color));
      }
    },
    destroy(){
      ended=true;observer.disconnect();cancelAnimationFrame(frame);clearInterval(timer);api.close();dialog.close();dialog.remove();tex.dispose();
      document.removeEventListener('visibilitychange',poll);
      window.removeEventListener('lynn-universe-opened',suspend);
      window.removeEventListener('lynn-universe-closed',poll);
    }
  };
}
