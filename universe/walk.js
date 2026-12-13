import * as T from '../vendor/three/three.module.min.js';
import {lens} from './scene.js';
import {assets,photoBlob,retire} from './assets.js';
import {dispose} from './objects.js';
import {clamp} from './world.js';
const V=T.Vector3;
export function createWalk(canvas,labels,settings,c,data,build){
  const low=settings.quality==='low'||settings.quality!=='high'&&matchMedia('(pointer:coarse)').matches;
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.04,900),renderer=new T.WebGLRenderer({canvas,antialias:false});
  const pass=lens(renderer),abort=new AbortController(),opts={signal:abort.signal},keys=new Set(),touch=new Map();
  const photo={aperture:0,focus:7,filterId:0,paused:false,exposure:settings.exposure,bloom:settings.bloom};
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  let live=true,frame,clock=0,last=0,yaw=0,pitch=0,journey=null,stickX=0,stickY=0,velocity=new V(),hands=0;
  const targets=[],sites=[],cleanup=[],toWorld=(p,q)=>p.localToWorld(new V(...q));
  const media=assets(c.api,()=>live);
  function hot(obj,name,act,id='',offset=[0,0,0],distance=10){
    const btn=document.createElement('button');btn.className='waypoint';btn.type='button';btn.textContent=name;btn.hidden=true;
    btn.onclick=()=>c.command(act,id);labels.append(btn);
    targets.push({obj,btn,offset,distance});
  }
  function spot(name,p,where,aim,seated=false){sites.push({name,seated,where:toWorld(p,where),aim:toWorld(p,aim)});}
  const runtime={scene,cam,low,settings,renderer,data,hot,spot,texture:media.texture,model:media.model,own:x=>cleanup.push(x)};
  function release(lose){
    live=false;cancelAnimationFrame(frame);abort.abort();resizeWatch.disconnect();
    labels.replaceChildren();media.free();pass.free();cleanup.forEach(t=>t.dispose());dispose(scene);retire(renderer,lose);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,low?1.03:1.52,Math.sqrt((low?1.1e6:2.56e6)/(w*h)));
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);cam.aspect=w/h;cam.updateProjectionMatrix();
  }
  const resizeWatch=new ResizeObserver(resize);resizeWatch.observe(canvas);resize();
  let zone,seated=false;try{zone=build(runtime);}catch(e){release(false);throw e;}
  const ground=(x,z)=>zone.eye+Math.max(.07,zone.height?.(x,z)??0);
  const dir=()=>new V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  function visit(n,instant=false){
    const site=sites[n];if(!site)return;
    const dest=site.where.clone();seated=site.seated;
    if(!seated)dest.y=Math.max(ground(dest.x,dest.z),dest.y);
    const aim=site.aim.clone().sub(dest).normalize(),dy=Math.atan2(aim.x,-aim.z)-yaw;
    journey={from:cam.position.clone(),dest,yaw,pitch,delta:Math.atan2(Math.sin(dy),Math.cos(dy)),end:Math.asin(aim.y),t:instant||settings.reduce?1:0};
    velocity.set(0,0,0);
  }
  visit(0,true);
  if(data.resume){cam.position.fromArray(data.resume);yaw=data.resume[3];pitch=data.resume[4];journey=null;}
  const held=(p,n)=>Number(keys.has(p))-Number(keys.has(n));
  const distance=()=>{const [a,b]=[...touch.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  const move=(dx,dz,dt)=>{
    if(seated&&Math.hypot(dx,dz)<.08)return;
    if(!dx&&!dz&&velocity.lengthSq()<.00001){velocity.set(0,0,0);return;}
    seated=false;
    const f=new V(Math.cos(yaw)*dx+Math.sin(yaw)*dz,0,Math.sin(yaw)*dx-Math.cos(yaw)*dz);
    velocity.lerp(f.clampLength(0,1).multiplyScalar(keys.has('ShiftLeft')?6.3:3.94),1-Math.exp(-dt*11));
    const p=cam.position.clone().addScaledVector(velocity,dt);
    const r=Math.hypot(p.x,p.z);
    if(r<zone.limit&&r>zone.block&&(!zone.allowed||zone.allowed(p.x,p.z))){
      cam.position.x=p.x;cam.position.z=p.z;
      cam.position.y+=(ground(p.x,p.z)-cam.position.y)*(1-Math.exp(-dt*9));
    }
  };
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);canvas.focus();touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touch.size===2)hands=distance();
  },opts);
  canvas.addEventListener('pointermove',e=>{
    const p=touch.get(e.pointerId);if(!p)return;journey=null;
    const x=e.clientX-p.x,y=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(touch.size===2){
      const d=distance();fov(cam.fov+(hands-d)*.083);hands=d;move(-x*.17,y*.17,.026);
    }else{yaw+=x*.0044;pitch=clamp(pitch-y*.0044,-1.21,1.21);}
  },opts);
  for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,e=>touch.delete(e.pointerId),opts);
  function fov(x){if(x!=null){cam.fov=clamp(x,16,88);cam.updateProjectionMatrix();}return cam.fov;}
  canvas.addEventListener('wheel',e=>{e.preventDefault();fov(cam.fov+e.deltaY*.038);},{...opts,passive:false});
  canvas.addEventListener('keydown',e=>{if(/^Key[WASD]|^Arrow|^Shift/.test(e.code)){e.preventDefault();keys.add(e.code);journey=null;}},opts);
  window.addEventListener('keyup',e=>keys.delete(e.code),opts);
  canvas.addEventListener('blur',()=>keys.clear(),opts);
  function updateTags(){
    const taken=[];
    for(const {obj,btn,offset,distance} of targets){
      const p=toWorld(obj,offset),far=p.distanceTo(cam.position)>distance;
      p.project(cam);
      const x=(.5+p.x*.5)*canvas.clientWidth,y=(.5-.5*p.y)*canvas.clientHeight;
      btn.hidden=far||p.z<0||p.z>1||y<80||y>canvas.clientHeight-105||x<40||x>canvas.clientWidth-40||
        taken.some(a=>Math.abs(a.x-x)<123&&Math.abs(a.y-y)<41);
      if(!btn.hidden){btn.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;taken.push({x,y});}
    }
  }
  function draw(){pass.draw(scene,cam,photo);}
  function step(now){
    if(!live)return;frame=requestAnimationFrame(step);
    if(document.hidden||now-last<(low?32:15))return;
    const dt=Math.min(.075,(now-last)/1000);last=now;
    if(!settings.reduce&&!photo.paused)clock+=dt*(photo.speed??1);
    if(journey){
      const j=journey,t=j.t=Math.min(1,j.t+dt/1.36),u=t*t*(3-2*t);
      yaw=j.yaw+j.delta*u;pitch=j.pitch+(j.end-j.pitch)*u;
      cam.position.lerpVectors(j.from,j.dest,u);if(t>=1)journey=null;
    }else{
      yaw+=dt*1.52*held('ArrowRight','ArrowLeft');pitch=clamp(pitch+dt*held('ArrowUp','ArrowDown'),-1.24,1.24);
      move(held('KeyD','KeyA')+stickX,held('KeyW','KeyS')-stickY,dt);
    }
    cam.lookAt(cam.position.clone().add(dir()));
    c.director?.frame?.(cam,photo,now,dt,null,data.place);
    cam.updateMatrixWorld();zone.update(clock,photo.paused||settings.reduce?0:dt);
    updateTags();draw();c.director?.paint?.(canvas);
  }
  frame=requestAnimationFrame(step);
  return {local:data.place,data,photo,fov,sites,visit,
    coords(){const p=cam.position.clone().addScaledVector(dir(),2.31);return [p.x,p.z].map(n=>+n.toFixed(2));},
    resume:()=>[...cam.position.toArray(),yaw,pitch],pose:()=>[...cam.position.toArray(),...cam.position.clone().add(dir()).toArray()],
    stick(x,y){journey=null;stickX=x;stickY=y;},fly(k,down){journey=null;down?keys.add(k):keys.delete(k);},
    capture:(w,h)=>photoBlob(renderer,low,cam,draw,resize,w,h),destroy:(lose=true)=>release(lose),
    skip(){if(journey)journey.t=1;},set(){},focus(){},dates(){},follow(){},setMode(){},full(){visit(0);},color(){},guide(){},enter(back,done){done();}
  };
}
