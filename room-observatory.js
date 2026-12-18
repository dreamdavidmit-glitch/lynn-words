import * as T from './vendor/three/three.module.min.js';
import {connect} from './universe/api.js';
import {visibleSky,nearest} from './universe/window-sky.js';
const tau=2*Math.PI;
const color=s=>/^#[0-9a-f]{6}$/i.test(s)?s:'#ffe7b7';
function point(g,x,y,tint,r){
  const glow=g.createRadialGradient(x,y,0,x,y,6*r);
  glow.addColorStop(0,tint);glow.addColorStop(.19,tint+'70');glow.addColorStop(.46,tint+'15');glow.addColorStop(1,tint+'00');
  g.fillStyle=glow;g.fillRect(x-6*r,y-6*r,12*r,12*r);
  g.fillStyle='#fffbea';g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  g.strokeStyle=tint;g.lineWidth=.75;g.beginPath();
  g.moveTo(x-r*3,y);g.lineTo(x+r*3,y);g.moveTo(x,y-r*4);g.lineTo(x,y+r*4);g.stroke();
}
export function starLayer(){
  const plate=document.createElement('canvas');plate.width=1536;plate.height=576;
  const map=new T.CanvasTexture(plate);
  map.colorSpace=T.SRGBColorSpace;
  return {memorySky:{value:map},streak:{value:-1},streakColor:{value:new T.Color()}};
}
export function observatory(stage,links,layer,role,reduced){
  const dialog=document.createElement('dialog');dialog.className='sky-finder';
  dialog.setAttribute('aria-label','阳台望远镜');
  dialog.innerHTML='<header><strong>阳台望远镜</strong><button type="button">回房间</button></header>'+
    '<canvas width="960" height="510" aria-label="拖动星空调整方向，点击星星打开回忆"></canvas>'+
    '<label>倍率 <input type="range" min="1" max="5" value="1" step=".25"><output>1×</output></label>'+
    '<div class="lens-links"></div><p role="status">正在寻找回忆…</p><div class="lens-stars"></div>';
  stage.append(dialog);
  const find=s=>dialog.querySelector(s),canvas=find('canvas'),slider=find('input'),list=find('.lens-stars');
  dialog.addEventListener('close',()=>{drag=null;});
  const g=canvas.getContext('2d'),tex=layer.memorySky.value,plate=tex.image,ctx=plate.getContext('2d');
  const api=connect(()=>clear());
  const trigger=document.createElement('button');trigger.type='button';trigger.textContent='阳台望远镜';links.prepend(trigger);
  const portal=(text,id,trip)=>{
    const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.universe='room';
    if(id)b.dataset.star=id;
    if(trip)b.dataset.trip=trip;
    b.onclick=()=>dialog.close();return b;
  };
  const inbox=portal('查看来信',null,'mail');
  find('.lens-links').append(portal('心情月球',null,'moon'),portal('回忆图鉴',null,'memories'),portal('数学星座',null,'math'),inbox);
  let sky=visibleSky([],role),revision='',ended=false,busy=false,epoch=0,elapsed=0,active='',last=0,previous=0;
  const seen=new Set(),buttons=new Map();
  let x=0,y=.45,zoom=1,drag=null;
  function draw(){
    const w=canvas.width,h=canvas.height,k=600*zoom;
    const bg=g.createRadialGradient(w*.5,h*.42,20,w*.5,h*.5,w*.65);
    bg.addColorStop(0,'#372c61');bg.addColorStop(.65,'#171635');bg.addColorStop(1,'#060619');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    for(let i=1;i<480;i++){
      const u=(Math.sin(i*13.89)*.8-x)*k+w/2,v=(y-.45+Math.cos(i*48.32)*.48)*k+h/2;
      g.fillStyle=i%4?'#d6c9ff60':'#fff0da9a';g.fillRect(u,v,i%3+1,1.5);
    }
    g.strokeStyle='#e3d5ff45';g.lineWidth=1.4;
    g.beginPath();g.arc(w/2,h/2,203,0,tau);g.stroke();
    g.beginPath();g.moveTo(454,255);g.lineTo(506,255);g.moveTo(480,229);g.lineTo(480,281);g.stroke();
    const mx=480+(.155-x)*k,my=255+(y-.347)*k;
    g.fillStyle='#f1e6cd';g.beginPath();g.arc(mx,my,15*zoom,0,tau);g.fill();
    for(const star of sky.stars){
      const a=480+(star.x-x)*k,b=255+(y-star.y)*k;
      if(a<-30||a>990||b<-30||b>540)continue;
      point(g,a,b,color(star.color),2.8+zoom*.7);
    }
    const closest=nearest(sky.stars,x,y,.038/zoom);
    if(closest){g.fillStyle='white';g.font='24px system-ui';g.textAlign='center';g.fillText(closest.name,480,322,760);}
  }
  function refreshView(){
    ctx.clearRect(0,0,1536,576);buttons.clear();list.replaceChildren();
    for(const s of sky.stars){
      point(ctx,768+s.x*960,288+(.45-s.y)*960,color(s.color),2.1);
      const row=document.createElement('div'),focus=document.createElement('button');
      focus.type='button';focus.textContent='定位';
      focus.onclick=()=>{x=s.x;y=s.y;zoom=+slider.value||1;draw();canvas.scrollIntoView({block:'nearest'});};
      const open=portal(s.name,s.id);buttons.set(s.id,open);
      row.append(open,focus);list.append(row);
    }
    tex.needsUpdate=true;
    inbox.textContent=sky.mail.length&&!sky.quiet?'打开来信':'星光信箱';
    inbox.dataset.trip='mail';delete inbox.dataset.star;
    if(sky.mail.length&&!sky.quiet)inbox.dataset.star=sky.mail[0].id;
    find('p').textContent=sky.stars.length?'拖动观测，点亮星或下方名字读回忆。':'还没有回忆恒星。去回忆图鉴写下第一件小事吧。';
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
  function open(){
    if(!dialog.open){
      if(paused())clear();
      dialog.showModal();draw();poll();
    }
  }
  trigger.onclick=open;find('header button').onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  slider.oninput=()=>{zoom=+slider.value;find('output').textContent=zoom+'×';draw();};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);drag={a:e.clientX,b:e.clientY,x,y,moved:false};
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const k=canvas.clientWidth*zoom/1.6,dx=e.clientX-drag.a,dy=e.clientY-drag.b;
    if(Math.hypot(dx,dy)>4)drag.moved=true;
    if(!drag.moved)return;
    x=T.MathUtils.clamp(drag.x-dx/k,-.74,.74);y=T.MathUtils.clamp(drag.y+dy/k,.16,.74);draw();
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerup=e=>{
    const moved=drag?.moved;drag=null;if(moved||paused())return;
    const r=canvas.getBoundingClientRect(),u=x+((e.clientX-r.left)/r.width-.5)*1.6/zoom;
    const v=y-((e.clientY-r.top)/r.height-.5)*.85/zoom;
    const star=nearest(sky.stars,u,v,.053/zoom);
    if(star)buttons.get(star.id)?.click();
    else if(Math.hypot(u-.155,v-.347)<.04+.025/zoom)find('.lens-links button').click();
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
      ended=true;clearInterval(timer);api.close();dialog.close();dialog.remove();tex.dispose();
      document.removeEventListener('visibilitychange',poll);
      window.removeEventListener('lynn-universe-opened',suspend);
      window.removeEventListener('lynn-universe-closed',poll);
    }
  };
}
