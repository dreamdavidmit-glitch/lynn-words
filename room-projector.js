import * as T from './vendor/three/three.module.min.js';
import {winterStars} from './room-weather.js';

function chart(festive){
  const c=document.createElement('canvas');c.width=1536;c.height=1024;
  const g=c.getContext('2d');
  let seed=104;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.fillStyle='#0d102a';g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<270;i++){
    const x=rand()*1600,y=805-.4*x+(rand()+rand()-1)*227,r=35+rand()*139;
    const fog=g.createRadialGradient(x,y,0,x,y,r);
    fog.addColorStop(0,i%3?'#5141aa15':'#dd735913');fog.addColorStop(1,'#392b7500');
    g.fillStyle=fog;g.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<4800;i++){
    const x=rand()*1536,y=rand()*1024,r=.44+rand()**8*1.98;
    g.globalAlpha=.19+rand()*.77;g.fillStyle=i%5?'#ccdeff':'#ffe4ad';
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  if(festive)winterStars(g,768,512,352);
  else {
    const dots=[[510,540],[605,425],[741,512],[800,430],[904,563],[1012,459]];
    g.strokeStyle='#dacaff88';g.lineWidth=2;g.beginPath();
    for(const [x,y] of dots)g.lineTo(x,y);
    g.stroke();
    for(const [x,y] of dots){
      g.shadowBlur=16;g.shadowColor='#ffcc88';g.fillStyle='#fff1d2';
      g.beginPath();g.arc(x,y,7,0,Math.PI*2);g.fill();
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}

// Share only a short-lived viewing cue. No personal stars, camera or content go over the wire.
export function mountProjector({rooms,hud,panel,festive,shared,role,reduced,publish,closePanel}){
  let enabled=false,invite=null,peer=null,paired=false,view=false,base=0;
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.94,toneMapped:false});
  const surface=new T.PlaneGeometry(13.67,9.02);
  const beams=[],twins=[];
  const lens=document.createElement('canvas');lens.width=lens.height=96;
  const pen=lens.getContext('2d'),halo=pen.createRadialGradient(48,48,0,48,48,48);
  for(const [i,c] of [[0,'#fff'],[.12,'#fff'],[.24,'#ffffff80'],[1,'#ffffff00']])halo.addColorStop(i,c);
  pen.fillStyle=halo;pen.fillRect(0,0,96,96);
  const spark=new T.CanvasTexture(lens);
  const lights=[0xffce82,0xc3a4ff].map(color=>new T.MeshBasicMaterial({
    color,map:spark,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  }));
  const quad=new T.PlaneGeometry(.61,.61);
  for(const room of rooms){
    const ceiling=new T.Mesh(surface,material);
    ceiling.name='star-projection';ceiling.position.y=6.622;ceiling.rotation.x=Math.PI/2;
    ceiling.raycast=()=>{};room.add(ceiling);ceiling.visible=false;
    ceiling.layers.enable(2);beams.push(ceiling);
    for(const light of lights){
      const star=new T.Mesh(quad,light);
      star.layers.enable(2);star.renderOrder=4;star.raycast=()=>{};ceiling.add(star);twins.push(star);
    }
  }
  const viewer=new T.PerspectiveCamera(76,1,.05,40);
  viewer.layers.set(2);viewer.rotation.x=Math.PI/2;
  const controls=document.createElement('div');
  controls.className='night-projector';
  controls.innerHTML='<button type="button" data-stars>星空投影</button><button type="button" data-pair>双人共看</button><button type="button" data-up>抬头看投影</button>';
  const [power,pair,up]=controls.children;
  panel.prepend(controls);
  const status=document.createElement('button');
  status.className='night-status room-light-trigger';status.type='button';const actions=document.createElement('div'),exit=document.createElement('button');
  actions.className='night-actions';exit.className='room-light-trigger';exit.type='button';exit.textContent='关闭投影';
  actions.append(status,exit);hud.append(actions);exit.onclick=leave;
  function paint(){
    paired=!!(invite&&peer);
    hud.classList.toggle('watching-stars',view);
    actions.hidden=!enabled&&!peer;exit.hidden=!enabled;
    for(const point of twins)point.visible=paired;
    for(const mesh of beams)mesh.visible=enabled;
    power.textContent=enabled?'关闭星空投影':'开启星空投影';
    power.setAttribute('aria-pressed',String(enabled));
    pair.hidden=!shared;
    pair.textContent=paired?'退出双人共看':invite?'取消邀请':peer?'加入双人共看':'邀请一起看';
    up.hidden=!enabled;
    status.hidden=!view&&!enabled&&!peer;
    status.textContent=(paired?'双人星空 · ':invite?'等待对方 · ':'')+
      (view?'回到房间':enabled?'抬头看投影':'对方邀请你看星空 · 加入');
    if(enabled&&!material.map){material.map=chart(festive);material.needsUpdate=true;}
  }
  function leave(){
    if(invite){publish(null);if(paired)peer=null;}
    invite=null;enabled=view=false;paint();
  }
  function look(){
    view=true;enabled=true;paint();
    closePanel();
    status.focus({preventScroll:true});
  }
  power.onclick=()=>{if(enabled)leave();else look();};
  pair.onclick=()=>{
    if(invite){leave();return;}
    // Older rooms ignore expired sunset invitations (100 s). Presence retains cues for 10 min.
    invite={id:'stars-'+crypto.randomUUID(),room:role,start:Date.now()-120000};
    publish({dusk:invite});look();
  };
  up.onclick=look;
  status.onclick=()=>{
    if(view){view=false;paint();}
    else if(!enabled&&peer)pair.click();
    else look();
  };
  actions.onkeydown=e=>{if(e.key==='Escape')leave();};
  paint();
  return {
    peer(cue){
      const was=paired;
      const next=shared&&cue?.id?.startsWith('stars-')?cue:null;
      if(next?.id===peer?.id)return;
      peer=next;
      if(was&&!peer){invite=null;publish(null);}
      paint();
    },
    cancel(){if(invite)leave();},
    step(now,aspect,room){
      if(invite&&now-invite.start>=540000){invite.start=now-120000;publish({dusk:invite});}
      if(!enabled)return;
      const t=reduced?0:now*.00012;
      const drift=Math.sin(t)*.045;
      material.map.center.set(.5,.5);material.map.repeat.set(.92,.92);material.map.rotation=drift;
      material.opacity=paired ? .986 : .94;
      if(paired)twins.forEach((point,i)=>{
        const a=t*1.5+(i%2)*Math.PI+.52;
        point.position.set(Math.cos(a)*2.12,Math.sin(a)*1.78,.023);
      });
      viewer.aspect=aspect;viewer.updateProjectionMatrix();
      base=room.position.x;
      viewer.position.set(base,6.622-Math.min(5.22,8.64/aspect),0);
    },
    get camera(){return view?viewer:null;},
    destroy(){actions.remove();controls.remove();}
  };
}
