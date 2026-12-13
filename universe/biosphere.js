import * as T from '../vendor/three/three.module.min.js';
import {V,C,put,canvasTex} from './forms.js';
import {random} from './objects.js';
import {clouds,water,vtx} from './skylight.js';
import {heightAt,terrain} from './terrain.js';
import {grove} from './grove.js';

export function biosphere({scene,cam,settings,low,data,own,renderer}){
  const dune=data.place==='knowledge',ice=data.place==='mood'||data.place==='home'&&data.sky==='christmas',rand=random(dune?41:ice?88:70);
  const height=(x,z)=>heightAt(x,z,dune,ice);
  const sun=new T.DirectionalLight('#ffcb94',2.8),hem=new T.HemisphereLight('#cdb6e7','#957678',1.14);
  scene.add(sun,hem);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-31,right:31,bottom:-31,top:31,near:1,far:135});sun.shadow.camera.updateProjectionMatrix();
  const resolution=low?768:1536;sun.shadow.mapSize.set(resolution,resolution);sun.shadow.normalBias=.026;sun.shadow.bias=-.00024;
  const u={polar:{value:ice?1:0},dry:{value:dune?1:0},seconds:{value:0},sun:{value:new V()},ray:{value:new C()},zenith:{value:new C()},horizon:{value:new C()},
    reflections:{value:0},project:{value:new T.Matrix4()},mirror:{value:null}};
  const sky=put(scene,new T.SphereGeometry(231,48,26),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:vtx,fragmentShader:clouds}));sky.renderOrder=-12;
  const fog=scene.fog=new T.FogExp2('#ecd0ca',dune?.0125:.0138);
  const wind={value:0};
  terrain({scene,low,height,dune,ice});
  grove({scene,low,ice,dune,height,wind});
  const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(512,320);
  own(target);let surface,renderTick=0;
  if(!dune){
    surface=put(scene,new T.PlaneGeometry(142,114),new T.ShaderMaterial({uniforms:u,vertexShader:vtx,fragmentShader:water}),0,0,-36);
    surface.rotation.x=-Math.PI/2;surface.castShadow=surface.receiveShadow=false;
    u.mirror.value=target.texture;
  }
  const points=new T.BufferGeometry(),buf=new Float32Array(low?1200:3300);
  for(let i=0;i<buf.length;i++)buf[i]=(rand()-.5)*52;
  points.setAttribute('position',new T.BufferAttribute(buf,3));
  const dust=canvasTex(g=>{
    const spot=g.createRadialGradient(16,16,1,16,16,15);
    spot.addColorStop(0,'white');spot.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=spot;g.fillRect(0,0,32,32);
  },32);
  const flakes=new T.Points(points,new T.PointsMaterial({map:dust,color:ice?'#ecf6ff':'#fdd894',size:ice?.063:.038,transparent:true,opacity:.69,depthWrite:false}));
  scene.add(flakes);flakes.frustumCulled=false;
  const lightLevels={night:-.67,sunset:.096,day:.86};
  const startPhase=ice?-.49:dune?.126:.216;
  return {height,update(t,dt){
    const k=lightLevels[data.light]??Math.sin(t*.009+startPhase);
    const day=Math.max(.045,Math.min(1,k*1.36+.52)),gold=1-Math.min(1,Math.abs(k)*1.25);
    const weather=data.weather==='auto'?(Math.sin(.062*t)>.66?'mist':'clear'):data.weather;
    u.horizon.value.set(ice?'#584d8b':'#352e63').lerp(new C(dune?'#e7b789':'#86b9f6'),day).lerp(new C('#ffb286'),gold*(ice?.14:.51));
    u.zenith.value.set('#060624').lerp(new C('#414996'),day*.63);
    u.sun.value.set(dune?-.044:-.32,k,-.88).normalize();u.seconds.value=wind.value=t;
    u.ray.value.set('#ffcd8d').multiplyScalar(day*1.4);
    sky.position.copy(cam.position);fog.color.copy(u.horizon.value);fog.density=weather==='mist'?.028:.0117;
    sun.position.copy(u.sun.value).multiplyScalar(62);sun.intensity=day*2.84;hem.intensity=.943+day*.68;
    flakes.visible=weather!=='clear'||ice||dune;
    const att=points.attributes.position;
    if(flakes.visible)for(let i=0;i<att.count;i++){
      let y=att.getY(i)-dt*(weather==='shower'?5.44:1.16);
      att.setY(i,y<-.7?14:y);
    }
    att.needsUpdate=true;flakes.position.x=Math.sin(t*.28)*1.62;
    if(surface&&!low&&renderTick++%3===0){
      // The very first reflection pass also creates the depth sampler.
      renderer.shadowMap.autoUpdate=!sun.shadow.map;
      mirror.copy(cam);mirror.position.y*=-1;mirror.up.set(0,-1,0);
      const dir=cam.getWorldDirection(new V());dir.y*=-1;
      mirror.lookAt(mirror.position.clone().add(dir));mirror.updateMatrixWorld();
      u.project.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      u.reflections.value=1;surface.visible=false;
      renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null);surface.visible=true;renderer.shadowMap.autoUpdate=true;
    }
  }};
}
