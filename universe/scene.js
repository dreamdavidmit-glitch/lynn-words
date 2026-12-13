import * as T from '../vendor/three/three.module.min.js';
import {environment,grainMap,makeBody,dispose} from './objects.js';
import {post} from './light.js';
import {position,clamp,hash} from './world.js';
const V=T.Vector3,deg=T.MathUtils.degToRad,up=new V(0,1,0);
const zero=()=>new V();
function stroke(group,color,alpha,n=1){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*6),3));
  const line=new T.LineSegments(geo,new T.LineBasicMaterial({color,opacity:alpha,transparent:true,depthWrite:false}));
  line.frustumCulled=false;group.add(line);return line;
}
function segment(line,i,a,b){
  const p=line.geometry.attributes.position;
  p.setXYZ(i*2,a.x,a.y,a.z);p.setXYZ(i*2+1,b.x,b.y,b.z);p.needsUpdate=true;
}
function lens(renderer){
  const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const uniforms={frame:{value:target.texture},zbuf:{value:target.depthTexture}};
  for(const k of ['exposure','bloom','aperture','focus','aspect','filterId'])uniforms[k]={value:0};
  const screen=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:post
  }));
  screen.add(quad);
  return {draw(scene,cam,values){
    const w=renderer.domElement.width,h=renderer.domElement.height;
    target.setSize(w,h);
    for(const k of ['exposure','bloom','aperture','focus','filterId'])uniforms[k].value=values[k];
    uniforms.aspect.value=w/h;
    renderer.setRenderTarget(target);renderer.render(scene,cam);
    renderer.setRenderTarget(null);renderer.render(screen,camera);
  },free(){target.dispose();dispose(quad);}};
}
export function createScene(canvas,labels,settings,onPick,preview=false) {
  const low=settings.quality==='low'||(settings.quality!=='high'&&matchMedia('(pointer:coarse)').matches);
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:low?'low-power':'high-performance'});
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.04,900);
  const map=grainMap(),sky=environment(scene,map,low),pass=lens(renderer);
  const sun=new T.DirectionalLight(0xffeed7,2.84);sun.position.set(-9,6,4);
  scene.add(sun,new T.HemisphereLight(0xb8cbff,0x705690,.61));
  const catalog=new Map(),routes=new T.Group(),connections=new T.Group();scene.add(routes,connections);
  const center=zero(),spherical=new T.Spherical(),pointers=new Map(),keys=new Set(),abort=new AbortController();
  const opts={signal:abort.signal},photo={aperture:0,focus:20,filterId:0,paused:false,exposure:settings.exposure,bloom:settings.bloom};
  const referenceTime=Date.now();
  let time=0,last=performance.now(),frame,selected=null,animation,mode='orbit',tracking=false,freeze=false,
    lastTick=0,manual=false,zoom=1,pointerOrigin,routeKey='',destroyed=false,guide=null,guideStep=0,nextStop=0;
  let otherPose=null,lastFocus=zero(),surface=[],offsetX=0,offsetY=0,offsetStamp='';
  function dates(list=[],select){
    surface.forEach(p=>p.tag.remove());
    surface=list.map((date,i)=>{
      const tag=document.createElement('button');tag.type='button';tag.className='moon-date';
      tag.textContent=+date.slice(-2);tag.setAttribute('aria-label','月面日期 '+date);
      tag.onclick=()=>select(date);labels.append(tag);
      const count=Math.ceil(Math.sqrt(list.length)),row=Math.floor(i/count);
      const x=(i%count-(Math.min(count,list.length-row*count)-1)/2)*1.36/count;
      const y=(Math.floor((list.length-1)/count)*.5-row)*1.34/count;
      return {tag,dir:new V(x,y,Math.sqrt(Math.max(.08,1-x*x-y*y)))};
    });
  }
  function positionDates(){
    const obj=catalog.get('mood');if(!obj||!surface.length)return;
    const face=new T.Quaternion().setFromUnitVectors(new V(0,0,1),cam.position.clone().sub(obj.group.position).normalize());
    for(const pt of surface){
      const p=pt.dir.clone().applyQuaternion(face).multiplyScalar(obj.r*1.055).add(obj.group.position).project(cam);
      pt.tag.hidden=p.z>1||p.z<0||cam.position.distanceTo(obj.group.position)>obj.r*12;
      pt.tag.style.transform='translate('+((p.x*.5+.5)*canvas.clientWidth)+'px,'+((.5-p.y*.5)*canvas.clientHeight)+'px) translate(-50%,-50%)';
    }
  }
  function composition(){
    if(preview)return;
    const panel=canvas.parentElement.querySelector('#panel');
    let x=0,y=0;
    if(!panel.hidden&&!panel.matches('.atlas,.camera,.editing')){
      if(canvas.clientWidth>700)x=panel.offsetWidth*.53;
      else y=panel.offsetHeight*.48;
    }
    if(settings.reduce){offsetX=x;offsetY=y;}
    offsetX+=(x-offsetX)*.14;offsetY+=(y-offsetY)*.14;
    const w=canvas.clientWidth,h=canvas.clientHeight,stamp=[w,h,offsetX|0,offsetY|0].join(':');
    if(stamp!==offsetStamp){cam.setViewOffset(w,h,offsetX|0,offsetY|0,w,h);offsetStamp=stamp;}
  }
  const wide=()=>cam.aspect>=.92;
  const portrait={home:[-.72,.4,0],mood:[-5.1,4.45,1.2],knowledge:[4.35,5.48,-4],
    memory:[2.83,-5.12,1.65],lynn:[-.6,9.62,-2.2],david:[-4.63,-4.9,-1],dawn:[-5.4,10.6,1.6]};
  const anchor=id=>wide()?position[id]:portrait[id]||position[id];
  function resize(){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    const scale=Math.min(devicePixelRatio,preview?1.4:low?1.12:1.72,
      Math.sqrt((low?1350000:3400000)/(canvas.clientWidth*canvas.clientHeight)));
    renderer.setSize(Math.round(scale*canvas.clientWidth),Math.round(scale*canvas.clientHeight),false);
    cam.aspect=canvas.clientWidth/canvas.clientHeight;cam.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  const overview=()=>wide()?new V(-.3,2.5,Math.max(24,34/cam.aspect)):new V(0,2,Math.max(36,18.4/cam.aspect));
  function view(to,look,ms=1050,done){
    guide=null;otherPose=null;mode='orbit';
    animation={start:performance.now(),from:cam.position.clone(),before:center.clone(),to,look,ms:settings.reduce||preview?0:ms,done};
  }
  function full(intro=false){
    if(intro&&!settings.reduce)cam.position.set(14,11,72);
    cam.fov=43;cam.updateProjectionMatrix();
    selected=null;tracking=false;manual=false;
    view(overview(),new V(-.7,0,0),intro?2300:930);
  }
  const cameraHome=id=>{
    const o=catalog.get(id);if(!o)return null;
    const pos=o.group.position.clone(),dist=o.r*(o.data.style.rings?6.15:4.05)/Math.min(1,cam.aspect*.99);
    const toward=new V(.06,.23,1).normalize().multiplyScalar(preview?Math.max(.95,dist/Math.pow(o.data.style.size,.57)*1.24):Math.max(dist,1.38));
    return [pos.clone().add(toward),pos];
  };
  function focus(id,ms=1150){
    const loc=cameraHome(id);if(!loc)return;
    if(!preview){cam.fov=43;cam.updateProjectionMatrix();}
    selected=id;tracking=true;manual=false;lastFocus.copy(loc[1]);
    view(...loc,ms);
  }
  function skip(){
    if(animation){const a=animation;animation=null;cam.position.copy(a.to);center.copy(a.look);a.done?.();}
  }
  function enter(back,done){
    const home=catalog.get('home');
    if(!home?.land||settings.reduce){if(back)full();done();return;}
    freeze=true;tracking=false;selected='home';
    home.group.updateMatrixWorld(true);
    const anchor=home.land.getWorldPosition(zero()),normal=anchor.clone().sub(home.group.position).normalize();
    const roof=anchor.clone().addScaledVector(normal,.11);
    const front=new V(0,0,1).applyQuaternion(home.land.getWorldQuaternion(new T.Quaternion()));
    const landing=roof.clone().addScaledVector(normal,.108).addScaledVector(front,.57);
    const high=anchor.clone().addScaledVector(normal,3.6).addScaledVector(front,.76);
    if(back){
      cam.position.copy(landing);center.copy(roof);
      view(high,anchor,1100,()=>{freeze=false;full();done();});
    }else view(high,anchor,1350,()=>view(landing,roof,1850,()=>{freeze=false;done();}));
  }
  function axis(obj,t){
    const {data:d}=obj,a=d.style;
    if(preview)return zero();
    const base=anchor(obj.id),region=anchor(a.region)||anchor('home');
    const v=new V(...(base||region).slice(0,3));
    if(base&&!a.orbit)return v;
    const rate=a.speed*.009;
    const epoch=preview?0:Math.max(0,((d.updated||d.created)?(referenceTime-(d.updated||d.created))*.001:0));
    const phase=deg(a.angle)+rate*(t+epoch);
    if(['signal','comet','wish'].includes(d.kind)){
      const start=hash(obj.id)%180;
      const x=(t*(d.kind==='wish'?.029:.071)+start);
      const m=a.motion==='spiral'?x*2:x;
      return new V(Math.sin(x)*10,Math.cos(m)*3.7+(a.motion==='rain'?Math.sin(m*2):1.3),2+Math.cos(x)*3);
    }
    // A structure locked to a surface follows that body's rotation.
    const host=catalog.get(a.region);
    if(d.kind==='building'&&host){
      const point=new V(Math.sin(phase),a.height*.16,Math.cos(phase)).normalize().multiplyScalar(host.r);
      point.applyQuaternion(host.spin.quaternion).applyQuaternion(host.tilt.quaternion);
      obj.group.quaternion.setFromUnitVectors(up,point.clone().normalize());
      return host.group.position.clone().add(point);
    }
    const origin=base?v:host?.group.position.clone()||v;
    if(['ring','belt'].includes(d.kind)&&host&&a.orbit<.2)return origin;
    return origin.add(new V(Math.sin(phase)*a.orbit,a.height+Math.cos(phase)*a.orbit*.21,Math.cos(phase)*a.orbit));
  }
  function rebuildPaths(items,lines){
    dispose(routes);routes.clear();scene.add(routes);
    for(const item of items){
      const a=item.style;if(!a.orbit||(!a.speed&&item.kind!=='moon')||['signal','comet','wish','building'].includes(item.kind))continue;
      const orbit=stroke(routes,a.air,.17,96),p=anchor(item.id)||anchor(a.region);
      if(!p)continue;
      const point=i=>{const f=i*Math.PI/48;return new V(p[0]+Math.sin(f)*a.orbit,p[1]+a.height+Math.cos(f)*a.orbit*.21,p[2]+Math.cos(f)*a.orbit);};
      for(let i=0;i<96;i++)segment(orbit,i,point(i),point(i+1));
    }
    dispose(connections);connections.clear();scene.add(connections);
    for(const part of lines){
      const style=part.style;
      const pairs=(style.edges||[]).filter(([a,b])=>catalog.has(a)&&catalog.has(b));
      if(!pairs.length)continue;
      const line=stroke(connections,style.color,style.alpha,pairs.length);
      line.userData={pairs,alpha:style.alpha,draft:!!part.draft};
    }
  }
  function remove(id){
    const old=catalog.get(id);
    if(old){dispose(old.group);old.label?.remove();catalog.delete(id);}
  }
  function set(items,lines=[],born){
    const keep=new Set(items.map(o=>o.id));
    for(const key of catalog.keys())if(!keep.has(key))remove(key);
    for(const d of items){
      const mark=JSON.stringify([d.kind,d.style,d.name]);
      if(catalog.get(d.id)?.mark===mark)continue;
      remove(d.id);
      const o=makeBody(d,map,low);o.mark=mark;catalog.set(o.id,o);scene.add(o.group);
      if(!preview){
        const tag=document.createElement('button');tag.type='button';tag.className='sky-label';tag.textContent=d.name;
        tag.style.setProperty('--star',d.style.color);tag.onclick=()=>onPick(d.id);labels.append(tag);o.label=tag;
        if(born===d.id&&!settings.reduce)o.born=time;
      }
      o.group.position.copy(axis(o,time));
    }
    const signature=JSON.stringify([items.map(d=>[d.id,d.style.orbit,d.style.region,d.style.speed,d.style.height]),lines]);
    if(signature!==routeKey){rebuildPaths(items,lines);routeKey=signature;}
    if(preview&&items.length){focus(items[0].id);skip();}
    else if(selected&&!keep.has(selected))full();
  }
  function project(o,places){
    if(!o.label)return;
    const pos=o.group.position.clone(),p=pos.clone().project(cam),w=canvas.clientWidth,h=canvas.clientHeight;
    const rad=o.r/Math.max(.01,cam.position.distanceTo(pos))*h*.5/Math.tan(deg(cam.fov/2));
    const x=(p.x*.5+.5)*w,y=(.5-p.y*.5)*h+rad*(o.data.style.rings?1.26:1)+9;
    const tag=o.label;
    let show=p.z<1&&p.z>-1&&y>62&&y<h-88&&x>28&&x<w-28&&
      (o.data.base||o.id===selected||o.born!=null||['comet','signal'].includes(o.data.kind)||rad>9||catalog.size<22);
    if(show&&o.id!==selected)show=!places.some(pt=>Math.abs(pt[0]-x)<100&&Math.abs(pt[1]-y)<31);
    if(show){
      places.push([x,y]);tag.style.transform=`translate3d(${Math.round(clamp(x,52,w-52))}px,${Math.round(y)}px,0) translateX(-50%)`;
      tag.classList.toggle('chosen',selected===o.id);
    }
    tag.hidden=!show;
  }
  function aim(){
    guide=null;animation=null;otherPose=null;manual=true;
  }
  function rotate(dx,dy){
    aim();
    const free=mode==='free',diff=free?center.clone().sub(cam.position):cam.position.clone().sub(center);
    spherical.setFromVector3(diff);spherical.theta-=dx*.005;spherical.phi=clamp(spherical.phi+(free?1:-1)*dy*.005,.07,3.07);
    (free?center:cam.position).copy(free?cam.position:center).add(diff.setFromSpherical(spherical));
  }
  function move(x,y,z){
    const f=center.clone().sub(cam.position).normalize(),right=f.clone().cross(up).normalize();
    const v=f.multiplyScalar(z).addScaledVector(right,x).addScaledVector(up,y);
    cam.position.add(v);center.add(v);
  }
  function scale(factor){
    aim();
    if(mode==='free'){move(0,0,(1-factor)*5);return;}
    const diff=cam.position.clone().sub(center);
    const bound=catalog.get(selected)?.r||.1;
    cam.position.copy(center).add(diff.setLength(clamp(diff.length()*factor,bound*1.24,144)));
  }
  function pick(x,y){
    const rect=canvas.getBoundingClientRect(),ndc=new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height);
    const ray=new T.Raycaster();ray.setFromCamera(ndc,cam);
    const hits=[];
    for(const o of catalog.values()){
      const dist=cam.position.distanceTo(o.group.position),radius=Math.max(o.r,dist*15/rect.height);
      const point=ray.ray.intersectSphere(new T.Sphere(o.group.position,radius),zero());
      if(point)hits.push([point.distanceTo(cam.position),o.id]);
    }
    hits.sort((a,b)=>a[0]-b[0]);onPick(hits[0]?.[1]||null);
  }
  function pinch(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);}
  canvas.addEventListener('pointerdown',e=>{
    if(preview)return;
    canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    pointerOrigin=pointers.size===1?[e.clientX,e.clientY]:null;
    if(pointers.size===2)zoom=pinch();
  },opts);
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(pointerOrigin&&Math.hypot(e.clientX-pointerOrigin[0],e.clientY-pointerOrigin[1])>6)pointerOrigin=null;
    if(pointers.size===2){
      const d=pinch();if(d>4&&zoom>4)scale(zoom/d);zoom=d;
    }else if(!pointerOrigin&&!freeze){
      if(e.shiftKey||e.buttons===2){aim();tracking=false;const f=cam.position.distanceTo(center)*.0014;move(-dx*f,dy*f,0);}
      else rotate(dx,dy);
    }
  },opts);
  canvas.addEventListener('pointerup',e=>{
    if(pointerOrigin&&!freeze)pick(e.clientX,e.clientY);
    pointers.delete(e.pointerId);pointerOrigin=null;
  },opts);
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);pointerOrigin=null;},opts);
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(!freeze)scale(Math.exp(clamp(e.deltaY,-160,160)*.0017));},{...opts,passive:false});
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  const release=()=>keys.clear();
  window.addEventListener('blur',release,opts);
  canvas.addEventListener('blur',release,opts);
  canvas.addEventListener('keydown',e=>{
    if(/^Key[WASDQE]$|^Arrow/.test(e.code)){e.preventDefault();aim();keys.add(e.code);}
    if(e.code==='Home')full();
  },opts);
  window.addEventListener('keyup',e=>keys.delete(e.code),opts);
  const held=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  function step(now){
    if(destroyed)return;
    frame=requestAnimationFrame(step);
    if(document.hidden||!canvas.clientWidth||now-lastTick<(preview?40:low?30:13))return;
    lastTick=now;
    const dt=Math.min(.065,(now-last)*.001);last=now;
    if(!photo.paused&&!freeze&&!settings.reduce)time+=dt;
    const elapsed=time;composition();
    for(const o of catalog.values()){
      o.group.position.copy(axis(o,elapsed));
      const dist=cam.position.distanceTo(o.group.position);
      o.update(elapsed,dist);
      if(o.born!=null){
        const f=clamp((time-o.born)/1.55,0,1);
        o.group.scale.setScalar(.01+.99*f*f*(3-2*f));
        if(f===1)o.born=null;
      }
    }
    const target=catalog.get(selected);
    if(guide&&now>=nextStop){
      const id=guide[guideStep++],list=guide;
      if(id){focus(id,1450);guide=list;nextStop=now+5100;}
      else guide=null;
    }
    if(animation){
      const a=animation,x=a.ms?clamp((now-a.start)/a.ms,0,1):1,k=x*x*x*(10+x*(-15+6*x));
      cam.position.lerpVectors(a.from,a.to,k);center.lerpVectors(a.before,a.look,k);
      if(target)lastFocus.copy(target.group.position);
      if(x>=1)skip();
    }else if(otherPose){
      cam.position.lerp(new V(...otherPose.slice(0,3)),.12);center.lerp(new V(...otherPose.slice(3)),.12);
    }else if(target&&tracking&&!freeze){
      const delta=target.group.position.clone().sub(lastFocus);
      cam.position.add(delta);center.add(delta);lastFocus.copy(target.group.position);
    }
    if(keys.size&&!freeze){
      if(held('ArrowRight','ArrowLeft')||held('ArrowUp','ArrowDown'))rotate(held('ArrowRight','ArrowLeft')*dt*180,held('ArrowDown','ArrowUp')*dt*180);
      tracking=false;
      move(held('KeyD','KeyA')*dt*6,held('KeyE','KeyQ')*dt*6,held('KeyW','KeyS')*dt*6);
    }
    if(!freeze&&!preview){
      for(const body of catalog.values()){
        if(['ring','belt','nebula'].includes(body.data.kind))continue;
        const gap=cam.position.clone().sub(body.group.position),bound=body.r*1.11;
        if(gap.lengthSq()<bound*bound)cam.position.copy(body.group.position).add(gap.lengthSq()?gap.setLength(bound):new V(0,0,bound));
      }
      if(cam.position.length()>220)cam.position.setLength(220);
    }
    cam.lookAt(center);cam.updateMatrixWorld();
    sky(cam,elapsed,settings);
    routes.visible=settings.lines;
    for(const line of connections.children){
      const l=line.userData;let dist=0;
      l.pairs.forEach(([a,b],i)=>{
        const av=catalog.get(a).group.position,bv=catalog.get(b).group.position;
        segment(line,i,av,bv);dist+=cam.position.distanceTo(av);
      });
      line.visible=settings.lines||l.draft;
      line.material.opacity=l.draft?1:l.alpha*clamp(1.5-dist/l.pairs.length/98,.1,1);
    }
    if(!preview){
      positionDates();const places=[];
      if(target)project(target,places);
      for(const o of catalog.values())if(o!==target)project(o,places);
    }
    pass.draw(scene,cam,photo);
  }
  async function capture(w,h){
    const max=low?2560:4096,limit=low?3900000:9000000;
    const f=Math.min(1,max/w,max/h,Math.sqrt(limit/(w*h)),renderer.capabilities.maxTextureSize/Math.max(w,h));
    w=Math.floor(w*f);h=Math.floor(h*f);
    try{
      cam.clearViewOffset();offsetStamp='';renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
      pass.draw(scene,cam,photo);
      return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('无法导出，请降低分辨率。')),'image/jpeg',.96));
    }finally{resize();}
  }
  full(!preview);frame=requestAnimationFrame(step);
  return {set,focus,full,skip,photo,capture,enter,dates,
    get busy(){return !!animation;},
    get mode(){return mode;},
    setMode(m){aim();mode=m;tracking=m==='orbit';if(m==='free')canvas.focus();},
    fly(key,down){aim();tracking=false;down?keys.add(key):keys.delete(key);},
    guide(list){guide=list.filter(id=>catalog.has(id));guideStep=0;nextStop=0;},
    stop(){guide=null;keys.clear();},
    fov(v){if(v!==undefined){cam.fov=v;cam.updateProjectionMatrix();}return cam.fov;},
    pose(){return [...cam.position.toArray(),...center.toArray()];},
    follow(p){otherPose=p;if(p){tracking=false;animation=null;}},
    color(id,value){const o=catalog.get(id);if(o)o.u.tint.value.set(value);},
    destroy(){destroyed=true;cancelAnimationFrame(frame);abort.abort();observer.disconnect();map.dispose();pass.free();dispose(scene);renderer.dispose();renderer.forceContextLoss();labels?.replaceChildren();}
  };
}
