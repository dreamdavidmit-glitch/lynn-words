import {arrange,mapDistance,starField} from './overview.js';
import * as T from '../vendor/three/three.module.min.js';
import {environment,grainMap,makeBody,dispose} from './objects.js?v=quiet1';
import {post} from './light.js?v=quiet1';
import {position,clamp,hash} from './world.js?v=sky5';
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
import {assets,photoBlob,retire} from './assets.js';
import {pilot} from './flight.js';
import {genesis,festival} from './phenomena.js';
import {companion} from './craft.js?v=quiet1';
import {coords,track} from './coordinates.js?v=sky5';
// The home button and travel readout share the top corner on narrow screens.
function watchTravel(canvas){
  const host=canvas.parentElement;
  if(!host||host.classList.contains('training'))return;
  const home=host.querySelector('.explore-home'),hud=host.querySelector('#travel');
  if(!home||!hud)return;
  const observer=new ResizeObserver(()=>{
    const info=hud.querySelector('#telemetry');
    if(!info||!hud.clientWidth)return;
    info.style.marginTop='';
    const a=home.getBoundingClientRect(),b=info.getBoundingClientRect();
    if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)
      info.style.marginTop=Math.ceil(a.bottom-b.top+6)+'px';
  });
  observer.observe(hud);
  return observer;
}
export function lens(renderer){
  const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const uniforms={frame:{value:target.texture},zbuf:{value:target.depthTexture}};
  for(const k of ['exposure','bloom','aperture','focus','aspect','filterId'])uniforms[k]={value:0};
  const screen=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:post
  }));
  screen.add(quad);
  const travel=watchTravel(renderer.domElement);
  // Compile for the same offscreen color space as draw(), not the output canvas.
  return {prepare(scene,cam){
    const prior=renderer.getRenderTarget();
    try{renderer.setRenderTarget(target);renderer.compile(scene,cam);}
    finally{renderer.setRenderTarget(prior);}
  },draw(scene,cam,values){
    const w=renderer.domElement.width,h=renderer.domElement.height;
    target.setSize(w,h);
    for(const k of ['exposure','bloom','aperture','focus','filterId'])uniforms[k].value=values[k];
    uniforms.aspect.value=w/h;
    renderer.setRenderTarget(target);renderer.render(scene,cam);
    renderer.setRenderTarget(null);renderer.render(screen,camera);
  },free(){travel?.disconnect();target.dispose();dispose(quad);}};
}
export function createScene(canvas,labels,settings,onPick,preview=false,ctx=null) {
  const low=settings.quality==='low'||(settings.quality!=='high'&&matchMedia('(pointer:coarse)').matches);
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:low?'low-power':'high-performance'});
  let arc,key='';
  function mathStars(points){
    const next=JSON.stringify(points.map(p=>p.xyz));
    if(next===key)return;
    key=next;if(arc){dispose(arc);arc=null;}
    if(!points.length)return;
    arc=new T.Group();scene.add(arc);
    const verts=[],edges=[],shades=[];
    const colors=[0xf8d898,0xe2c4ff,0xade4ff,0xffc3af];
    points.forEach(({xyz,group},i)=>{
      verts.push(...xyz);shades.push(...new T.Color(colors[group%4]).multiplyScalar(2.1).toArray());
      if(i&&points[i-1].group===group)edges.push(...points[i-1].xyz,...xyz);
    });
    const geometry=coords=>new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(coords,3));
    const dots=geometry(verts).setAttribute('color',new T.Float32BufferAttribute(shades,3));
    const lines=new T.LineSegments(geometry(edges),new T.LineBasicMaterial({color:0xf4d6ff,transparent:true,opacity:.57,depthWrite:false}));
    const glow=new T.ShaderMaterial({transparent:true,vertexColors:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec3 shade;void main(){
        shade=color;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;gl_PointSize=clamp(142./max(1.,-p.z),11.,29.);}`,
      fragmentShader:`varying vec3 shade;void main(){
        vec2 d=abs(gl_PointCoord-.5)*2.;float r=length(d);
        float rays=exp(-min(d.x,d.y)*41.)*max(0.,1.-r);
        gl_FragColor=vec4(shade,exp(-6.*r)+.48*rays);}`});
    arc.add(lines,new T.Points(dots,glow));
  }
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,1,.04,900);
  const map=grainMap(),sky=environment(scene,map,low),pass=lens(renderer);
  const sun=new T.DirectionalLight(0xffeed7,2.84);sun.position.set(-9,6,4);
  scene.add(sun,new T.HemisphereLight(0xb8cbff,0x705690,.61));
  const catalog=new Map(),routes=new T.Group(),connections=new T.Group();scene.add(routes,connections);
  const center=zero(),spherical=new T.Spherical(),pointers=new Map(),keys=new Set(),abort=new AbortController();
  const opts={signal:abort.signal},photo={aperture:0,focus:20,filterId:0,paused:false,exposure:settings.exposure,bloom:settings.bloom};
  const referenceTime=ctx?.now()??Date.now(),cache=assets(ctx?.api,()=>!destroyed);
  let helm=null,travel=false,season='',skyEvent,pet,petKey,rest=false,progress=0,ceremony=null;
  function endBirth(){
    if(!ceremony)return;
    ceremony.anim.release();ceremony=null;ctx?.birth?.(null);
  }
  function birth(id,force=false){
    const o=catalog.get(id);if(!o||o.data.kind==='constellation'||settings.reduce||preview)return;
    endBirth();ceremony={o,anim:genesis(o,low),progress:0};
    if(!force)ctx?.birth?.(o.data);
  }
  function stopFlight(){
    helm?.destroy();helm=null;keys.clear();travel=false;mode='orbit';tracking=false;cam.fov=43;cam.updateProjectionMatrix();
  }
  function flyShip(options){
    if(helm)return helm;
    endBirth();aim();selected=null;travel=true;tracking=false;mode='ship';keys.clear();
    cam.fov=53;cam.updateProjectionMatrix();canvas.focus();
    helm=pilot({parent:scene,cam,center,catalog,keys,settings,...options});
    return helm;
  }
  let time=0,last=performance.now(),frame=null,selected=null,animation,mode='orbit',tracking=false,freeze=false,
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
  const projected=zero(),gap=zero();
  function positionDates(w,h){
    const obj=catalog.get('mood');if(!obj||!surface.length)return;
    const face=new T.Quaternion().setFromUnitVectors(new V(0,0,1),cam.position.clone().sub(obj.group.position).normalize());
    for(const pt of surface){
      const p=projected.copy(pt.dir).applyQuaternion(face).multiplyScalar(obj.r*1.055).add(obj.group.position).project(cam);
      const hidden=p.z>1||p.z<0||cam.position.distanceTo(obj.group.position)>obj.r*12;
      if(pt.tag.hidden!==hidden)pt.tag.hidden=hidden;
      pt.tag.style.transform='translate('+((p.x*.5+.5)*w)+'px,'+((.5-p.y*.5)*h)+'px) translate(-50%,-50%)';
    }
  }
  const quiet=()=>!!ctx?.simple;
  const cover=()=>quiet()&&!ctx.solo;
  let field;
  function arrangeMap(){
    if(field){dispose(field);field=null;}
    if(cover()){
      arrange(canvas,catalog);
      const stars=Array.from(catalog.values()).filter(o=>o.batched);
      if(stars.length){field=starField(T,stars,canvas.height);scene.add(field);}
    }
    else for(const o of catalog.values()){o.mapPosition=null;o.group.scale.setScalar(1);}
  }
  function composition(w,h){
    if(preview)return;
    const panel=canvas.parentElement.querySelector('#panel');
    let x=0,y=0;
    if(!cover()&&!panel.hidden&&!panel.matches('.atlas,.camera,.editing')){
      if(w>700)x=panel.offsetWidth*.53;
      else y=panel.offsetHeight*.48;
    }
    if(settings.reduce||cover()){offsetX=x;offsetY=y;}
    offsetX+=(x-offsetX)*.14;offsetY+=(y-offsetY)*.14;
    const stamp=[w,h,offsetX|0,offsetY|0].join(':');
    if(stamp!==offsetStamp){cam.setViewOffset(w,h,offsetX|0,offsetY|0,w,h);offsetStamp=stamp;}
  }
  const wide=()=>cam.aspect>=.92;
  const portrait={home:[-.72,.4,0],mood:[-5.1,4.45,1.2],knowledge:[4.35,5.48,-4],
    memory:[2.83,-5.12,1.65],lynn:[-.6,9.62,-2.2],david:[-4.63,-4.9,-1],dawn:[-5.4,10.6,1.6],haven:[-4.2,-9.34,-4]};
  const anchor=id=>wide()||travel?position[id]:portrait[id]||position[id];
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const scale=Math.min(devicePixelRatio,preview?1.4:low?1.12:1.72,Math.sqrt((low?1350000:3400000)/(w*h)));
    const width=Math.round(scale*w),height=Math.round(scale*h);
    // The HUD can resize without changing the drawing buffer.
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    const previous=wide();
    cam.aspect=w/h;cam.updateProjectionMatrix();
    if(previous!==wide())routeKey='';
    if(cover())arrangeMap();
    if(cover()&&!manual&&!selected){cam.position.set(0,0,mapDistance);center.set(0,0,0);animation=null;}
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  if(ctx){
    observer.observe(canvas.parentElement.querySelector('#welcome'));
    observer.observe(canvas.parentElement.querySelector('.quiet-top'));
  }
  resize();
  const overview=()=>wide()?new V(-.3,2.5,Math.max(24,34/cam.aspect)):new V(0,2,Math.max(36,18.4/cam.aspect));
  function view(to,look,ms=1050,done){
    guide=null;otherPose=null;mode='orbit';
    animation={start:performance.now(),from:cam.position.clone(),before:center.clone(),to,look,ms:settings.reduce||preview?0:quiet()?Math.min(ms,540):ms,done};
  }
  function full(intro=false){
    if(!intro){stopFlight();endBirth();}
    if(intro&&!settings.reduce&&!quiet())cam.position.set(14,11,72);
    cam.fov=43;cam.updateProjectionMatrix();
    selected=null;tracking=false;manual=false;
    if(quiet()){view(new V(0,0,mapDistance),zero(),0);finishCam();return;}
    view(overview(),new V(-.7,0,0),intro?2300:930);
  }
  const cameraHome=id=>{
    const o=catalog.get(id);if(!o)return null;
    // The same star may already exist in the cover at a different display position.
    if(quiet())o.group.position.copy(axis(o,time));
    const pos=o.group.position.clone(),dist=o.r*(o.data.style.rings?6.15:4.05)/Math.min(1,cam.aspect*.99);
    const toward=new V(.06,.23,1).normalize().multiplyScalar(preview?Math.max(.64,dist/Math.pow(o.data.style.size,.57)*1.07):Math.max(dist,quiet()?.58:1.38));
    return [pos.clone().add(toward),pos];
  };
  function focus(id,ms=1150){
    if(helm){helm.to(id);return;}
    const loc=cameraHome(id);if(!loc)return;
    if(quiet()&&settings.reduce){
      canvas.parentElement.classList.add('shifting');
      setTimeout(()=>canvas.parentElement?.classList.remove('shifting'),110);
    }
    if(!preview){cam.fov=43;cam.updateProjectionMatrix();}
    selected=id;tracking=true;manual=false;lastFocus.copy(loc[1]);
    view(...loc,ms);
  }
  function skip(){endBirth();finishCam();}
  function finishCam(){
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
  function axis(obj,t,standard=false){
    const {data:d}=obj,a=d.style;
    if(preview||quiet()&&!standard)return cover()&&obj.mapPosition||zero();
    const originOf=standard?id=>position[id]:anchor;
    const base=originOf(obj.id),region=originOf(a.region)||originOf('home');
    const v=new V(...(base||region).slice(0,3));
    if(base&&!a.orbit)return v;
    const rate=a.period?Math.PI*2/a.period:a.speed*.009;
    const epoch=preview?0:Math.max(0,((d.created||d.updated)?(referenceTime-(d.created||d.updated))*.001:0));
    const phase=deg(a.angle)+rate*(t+epoch);
    if(a.xyz){
      const p=new V(...a.xyz);
      return rate?p.add(new V(...track(a,phase))).sub(new V(...track(a,deg(a.angle)))):p;
    }
    if(['signal','comet','wish'].includes(d.kind)){
      const start=hash(obj.id)%180;
      const x=(t*(d.kind==='wish'?.029:.071)+start);
      const m=a.motion==='spiral'?x*2:x;
      return new V(Math.sin(x)*10,Math.cos(m)*3.7+(a.motion==='rain'?Math.sin(m*2):1.3),2+Math.cos(x)*3);
    }
    // A structure locked to a surface follows that body's rotation.
    const host=catalog.get(a.region);
    const hostPoint=()=>standard&&position[host.id]?axis(host,t,true):host.group.position.clone();
    if(d.kind==='building'&&host){
      const point=new V(Math.sin(phase),a.height*.16,Math.cos(phase)).normalize().multiplyScalar(host.r);
      point.applyQuaternion(host.spin.quaternion).applyQuaternion(host.tilt.quaternion);
      if(!standard)obj.group.quaternion.setFromUnitVectors(up,point.clone().normalize());
      return hostPoint().add(point);
    }
    const origin=base||!host?v:hostPoint();
    if(['ring','belt'].includes(d.kind)&&host&&a.orbit<.2)return origin;
    return origin.add(new V(...track(a,phase)));
  }
  function rebuildPaths(items,lines){
    dispose(routes);routes.clear();scene.add(routes);
    for(const item of items){
      const a=item.style;if(!a.orbit||(!a.speed&&item.kind!=='moon')||['signal','comet','wish','building'].includes(item.kind))continue;
      const orbit=stroke(routes,a.air,.17,96),p=anchor(item.id)||anchor(a.region);
      if(!p)continue;
      const point=i=>new V(...(a.xyz||p)).add(new V(...track(a,i*Math.PI/48))).sub(a.xyz?new V(...track(a,deg(a.angle))):zero());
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
    if(old){if(ceremony?.o===old)endBirth();dispose(old.group);old.label?.remove();catalog.delete(id);}
  }
  function set(items,lines=[],born){
    if(!preview){
      const nextSeason=quiet()?'plain':settings.season||'plain';
      if(season!==nextSeason){
        season=nextSeason;skyEvent?.destroy();
        skyEvent=quiet()?null:festival(scene,season,settings);
      }
      const v=!quiet()&&ctx?.pet?.(),key=v?.id+'-'+v?.version;
      if(key!==petKey){if(pet)dispose(pet.g);pet=v?companion(scene,v.style):null;petKey=key;}
    }
    const keep=new Set(items.map(o=>o.id));
    for(const key of catalog.keys())if(!keep.has(key))remove(key);
    const dense=cover()&&items.filter(d=>d.kind==='star'&&!d.base).length>24;
    let previousLabel=null;
    for(const d of items){
      const batched=dense&&d.kind==='star'&&!d.base;
      // The editor preview has no label. Typing a name must not rebuild its meshes.
      const mark=JSON.stringify([d.kind,d.style,preview?null:d.name,batched]);
      if(catalog.get(d.id)?.mark===mark){
        const existing=catalog.get(d.id);existing.data=d;
        if(existing.label)previousLabel=existing.label;
        if(quiet())existing.group.position.copy(axis(existing,time));
        continue;
      }
      remove(d.id);
      const o=batched?{id:d.id,data:d,r:1,group:new T.Group(),batched}:makeBody(d,map,low);
      o.mark=mark;catalog.set(o.id,o);
      if(batched)continue;
      scene.add(o.group);
      if(ctx&&d.style.model){
        const model=new T.Group();o.spin.add(model);
        cache.model(d,model,2*o.r).then(()=>{
          if(!model.children.length||catalog.get(d.id)!==o)return;
          for(const child of o.spin.children)if(child!==model)child.visible=false;
        }).catch(()=>{});
      }
      if(ctx&&d.style.texture)cache.texture(d,tex=>{
        if(catalog.get(d.id)!==o)return;
        o.u.surfaceTex.value=tex;o.u.useImage.value=1;
      });
      if(!preview){
        const tag=document.createElement('button');tag.type='button';tag.className='sky-label';tag.textContent=d.name;
        tag.style.setProperty('--star',d.style.color);tag.onclick=()=>onPick(d.id);
        // Restore the chart's Tab order around any body retained from a solo view.
        labels.insertBefore(tag,previousLabel?previousLabel.nextSibling:labels.firstChild);
        previousLabel=o.label=tag;
        if(born===d.id&&['star','planet','moon','personal','occasion'].includes(d.kind))birth(d.id);
      }
      o.group.position.copy(axis(o,time));
    }
    arrangeMap();
    const signature=JSON.stringify([items.map(d=>[d.id,d.style.orbit,d.style.region,d.style.speed,d.style.height,d.style.inclination,d.style.xyz]),lines]);
    if(signature!==routeKey){rebuildPaths(items,lines);routeKey=signature;}
    if(preview&&items.length){focus(items[0].id);skip();}
    else if(selected&&!keep.has(selected))full();
  }
  function project(o,places,w,h){
    if(!o.label)return;
    const pos=o.group.position,p=projected.copy(pos).project(cam);
    const rad=o.r*o.group.scale.x/Math.max(.01,cam.position.distanceTo(pos))*h*.5/Math.tan(deg(cam.fov/2));
    const map=cover(),x=(p.x*.5+.5)*w,y=(.5-p.y*.5)*h+rad*(o.data.style.rings&&!map?1.26:1)+(map?1:9);
    const tag=o.label;
    let show=p.z<1&&p.z>-1&&y>62&&y<h-88&&x>28&&x<w-28&&
      (o.data.base||o.id===selected||o.born!=null||['comet','signal'].includes(o.data.kind)||rad>9||catalog.size<22);
    if(map)show=p.z<1&&p.z>-1&&y>35&&y<h-33&&x>14&&x<w-14&&(o.data.base||catalog.size<=18||rad>13);
    if(show&&o.id!==selected&&(!map||manual||!o.data.base))show=!places.some(pt=>Math.abs(pt[0]-x)<100&&Math.abs(pt[1]-y)<31);
    if(show){
      places.push([x,y]);tag.style.transform=`translate3d(${Math.round(clamp(x,52,w-52))}px,${Math.round(y)}px,0) translateX(-50%)`;
      tag.classList.toggle('chosen',selected===o.id);
    }
    const hidden=!show;
    if(tag.hidden!==hidden)tag.hidden=hidden;
  }
  function aim(){
    if(cover())canvas.parentElement.classList.add('manual-view');
    guide=null;animation=null;otherPose=null;manual=true;
  }
  function rotate(dx,dy){
    if(helm){helm.look(dx,dy);return;}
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
    if(helm){helm.zoom(factor);return;}
    aim();
    if(mode==='free'){move(0,0,(1-factor)*5);return;}
    const diff=cam.position.clone().sub(center);
    const bound=catalog.get(selected)?.r||(cover()?7:.1);
    cam.position.copy(center).add(diff.setLength(clamp(diff.length()*factor,bound*1.24,144)));
  }
  function pick(x,y){
    const rect=canvas.getBoundingClientRect(),ndc=new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height);
    const ray=new T.Raycaster();ray.setFromCamera(ndc,cam);
    const hits=[];
    for(const o of catalog.values()){
      const dist=cam.position.distanceTo(o.group.position),radius=Math.max(o.r*o.group.scale.x,dist*(cover()?17:15)/rect.height);
      const point=ray.ray.intersectSphere(new T.Sphere(o.group.position,radius),zero());
      if(point){
        const gap=ray.ray.distanceToPoint(o.group.position)/dist;
        hits.push([cover()?gap:point.distanceTo(cam.position),o.id]);
      }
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
      if(!helm&&!quiet()){const scaleXY=cam.position.distanceTo(center)*.00081;tracking=false;move(-dx*scaleXY,dy*scaleXY,0);}
    }else if(!pointerOrigin&&!freeze){
      if(!quiet()&&(e.shiftKey||e.buttons===2)){aim();tracking=false;const f=cam.position.distanceTo(center)*.0014;move(-dx*f,dy*f,0);}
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
    if(quiet())return;
    if(/^Key[WASDQE]$|^Arrow|^ShiftLeft$|^Space$/.test(e.code)){e.preventDefault();aim();keys.add(e.code);}
    if(e.code==='Home'&&!helm)full();
  },opts);
  window.addEventListener('keyup',e=>keys.delete(e.code),opts);
  const held=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  function step(now){
    if(destroyed)return;
    frame=requestAnimationFrame(step);
    const idleCover=quiet()&&!animation&&!pointers.size&&!ceremony;
    const panelOpen=quiet()&&canvas.parentElement.classList.contains('open');
    if(now-lastTick<(preview?50:idleCover?(panelOpen?70:32):low?30:13))return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    lastTick=now;
    const dt=Math.min(.065,(now-last)*.001);last=now;
    if(!photo.paused&&!freeze&&!settings.reduce)time+=dt*(photo.speed??1);
    const elapsed=time;composition(w,h);
    for(const o of catalog.values()){
      if(o.batched)continue;
      o.group.position.copy(axis(o,elapsed));
      const dist=cam.position.distanceTo(o.group.position);
      o.update(elapsed,dist);
      if(!preview&&catalog.size>60&&!o.data.base&&o.id!==selected){
        const distant=dist>o.r*114;
        for(const k of o.spin.children)if(k.isPoints||k.geometry?.type==='TorusGeometry')k.visible=!distant;
      }
    }
    if(ceremony){
      const c=ceremony;c.progress=clamp(c.progress+dt/(quiet()?1.25:3.75),0,1);c.anim.apply(c.progress);
      if(c.progress>=1||settings.reduce)endBirth();
    }
    skyEvent?.step(elapsed);
    if(helm)helm.update(dt,elapsed);
    if(pet){
      const pivot=helm?.position||catalog.get('lynn')?.group.position||center;
      const u=elapsed*.52;
      pet.g.scale.setScalar(helm?.23:.43);
      pet.g.position.copy(pivot).add(new V(Math.sin(u)*(helm?1.6:2.97),.57+.18*Math.sin(2*u),Math.cos(u)*(helm?1.74:2.91)));
      pet.g.rotation.y=u+Math.PI*.5;pet.animate(elapsed,ctx?.rest);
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
      if(x>=1)finishCam();
    }else if(otherPose){
      cam.position.lerp(new V(...otherPose.slice(0,3)),.12);center.lerp(new V(...otherPose.slice(3)),.12);
    }else if(target&&tracking&&!freeze){
      const delta=target.group.position.clone().sub(lastFocus);
      cam.position.add(delta);center.add(delta);lastFocus.copy(target.group.position);
    }
    if(keys.size&&!freeze&&!helm){
      if(held('ArrowRight','ArrowLeft')||held('ArrowUp','ArrowDown'))rotate(held('ArrowRight','ArrowLeft')*dt*180,held('ArrowDown','ArrowUp')*dt*180);
      tracking=false;
      move(held('KeyD','KeyA')*dt*6,held('KeyE','KeyQ')*dt*6,held('KeyW','KeyS')*dt*6);
    }
    if(!freeze&&!preview&&!helm){
      for(const body of catalog.values()){
        if(['ring','belt','nebula'].includes(body.data.kind))continue;
        gap.subVectors(cam.position,body.group.position);
        const bound=body.r*body.group.scale.x*1.11;
        if(gap.lengthSq()<bound*bound)cam.position.copy(body.group.position).add(gap.lengthSq()?gap.setLength(bound):new V(0,0,bound));
      }
      if(cam.position.length()>220)cam.position.setLength(220);
    }
    cam.lookAt(center);
    ctx?.director?.frame?.(cam,photo,now,dt,{catalog,center,birth,endBirth,lines:connections,sun,scene,keys,sky},'orbit');
    if(arc){
      const planet=catalog.get('knowledge');
      arc.visible=!!planet&&selected==='knowledge'&&!helm;
      if(arc.visible){
        arc.position.copy(planet.group.position);arc.quaternion.copy(cam.quaternion);
        arc.scale.setScalar(planet.r);arc.children[0].visible=settings.lines;
      }
    }
    cam.updateMatrixWorld();
    sky(cam,elapsed,settings,quiet()||preview);
    routes.visible=!quiet()&&settings.lines;
    for(const line of connections.children){
      const l=line.userData;let dist=0;
      l.pairs.forEach(([a,b],i)=>{
        const av=catalog.get(a).group.position,bv=catalog.get(b).group.position;
        segment(line,i,av,bv);dist+=cam.position.distanceTo(av);
      });
      line.visible=settings.lines||l.draft;
      line.material.opacity=(cover()?.35:1)*(l.draft?1:l.alpha*clamp(1.5-dist/l.pairs.length/98,.1,1))*(connections.userData.fade??1);
    }
    if(!preview){
      positionDates(w,h);
      const places=[];
      if(cover()){
        if(!panelOpen){
          for(const o of catalog.values())if(o.data.base)project(o,places,w,h);
          for(const o of catalog.values())if(!o.data.base)project(o,places,w,h);
        }
      }else if(quiet()){
        for(const o of catalog.values())if(!o.label.hidden)o.label.hidden=true;
      }else{
        if(target)project(target,places,w,h);
        for(const o of catalog.values())if(o!==target)project(o,places,w,h);
      }
    }
    const exposure=photo.exposure,bloom=photo.bloom;
    if(cover()){photo.exposure=exposure*.91;photo.bloom=Math.min(bloom,.13);}
    pass.draw(scene,cam,photo);photo.exposure=exposure;photo.bloom=bloom;ctx?.director?.paint?.(canvas);
  }
  function capture(w,h){
    return photoBlob(renderer,low,cam,()=>pass.draw(scene,cam,photo),()=>{offsetStamp='';resize();},w,h);
  }
  // Pause the covered chart and scrolled-out editor without losing their WebGL state.
  let inView=true;
  function syncLoop(){
    if(destroyed)return;
    if(document.hidden||!inView){
      if(frame!==null)cancelAnimationFrame(frame);
      frame=null;
    }else if(frame===null)frame=requestAnimationFrame(step);
  }
  const visibility=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    inView=entries[entries.length-1].isIntersecting;syncLoop();
  }):null;
  visibility?.observe(canvas);
  document.addEventListener('visibilitychange',syncLoop,opts);
  full(!preview);syncLoop();
  return {set,mathStars,focus,full,skip,photo,capture,enter,dates,flyShip,stopFlight,
    get helm(){return helm;},
    stick(x,y){helm?.stick(x,y);},
    direct(flag){travel=flag;tracking=false;aim();routeKey='';},
    positionOf(id){const o=catalog.get(id);return o?axis(o,time,true).toArray():null;},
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
    destroy(lose=true){destroyed=true;endBirth();cache.free();cancelAnimationFrame(frame);abort.abort();observer.disconnect();visibility?.disconnect();map.dispose();pass.free();dispose(scene);retire(renderer,lose);labels?.replaceChildren();}
  };
}
