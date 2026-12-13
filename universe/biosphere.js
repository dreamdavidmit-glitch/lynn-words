import * as T from '../vendor/three/three.module.min.js';
import {V,C,put,instance,group,tau,orb,hoop,paint,glow} from './forms.js';
import {random} from './objects.js';

const noise=`
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.54+n(p*2.14)*.27+n(p*4.7)*.14+n(p*10.7)*.06;}
`;
const vtx=`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const atm=`uniform float seconds;uniform vec3 sun,horizon,zenith,ray;varying vec3 w;
vec3 air(vec3 dir){
  vec3 c=mix(horizon,zenith,smoothstep(0.,.8,max(0.,dir.y)));
  float scatter=max(0.,dot(dir,sun));
  return c+ray*(.36*pow(scatter,5.)+.63*pow(scatter,69.)+1.9*pow(scatter,1398.));
}`;
const clouds=atm+noise+`
uniform float polar;
void main(){
  vec3 v=normalize(w-cameraPosition);vec3 c=air(v);
  vec2 q=v.xz/(max(.0,v.y)+.078)*1.45+seconds*.012;
  float d=fb(q+fb(q*1.67));float mask=smoothstep(.47,.72,d)*smoothstep(.012,.25,v.y);
  c=mix(c,horizon*.74+ray*(.035+max(0.,d-.47))*.89,mask*.72);
  if(polar>.5){
    float a=atan(v.x,-v.z);
    float wave=.31+.065*sin(a*5.+seconds*.035)+.027*sin(a*16.+seconds*.084);
    float h=v.y-wave;
    float ribbon=exp(-abs(h)*16.)*smoothstep(-.035,.015,h)*(.21+.79*fb(vec2(a*125.,seconds*.093)));
    c+=mix(vec3(.07,.54,.45),vec3(.38,.13,.65),smoothstep(0.,.14,h))*ribbon*(1.-smoothstep(-.29,.13,sun.y));
  }
  c+=max(0.,.26-sun.y)*step(.996,hash(floor(v.xy*615.)))*smoothstep(0.,.24,v.y);
  gl_FragColor=vec4(c,1.);
}`;
const water=atm+noise+`
uniform sampler2D mirror;uniform mat4 project;uniform float reflections;
void main(){
  vec3 v=normalize(w-cameraPosition);
  vec2 q=w.xz*vec2(1.5,4.);
  float a=fb(q+seconds*.29)-.5,b=fb(q*.91-seconds*.37)-.5;
  vec3 N=normalize(vec3(a*.29,1.,b*.27));vec3 r=reflect(v,N);
  vec3 reflected=air(r);
  if(reflections>.5){
    vec4 clip=project*vec4(w,1.);
    vec2 uv=clip.xy/clip.w*.5+.5+N.xz*.08;
    reflected=mix(reflected,texture2D(mirror,clamp(uv,0.,1.)).rgb,.83);
  }
  float fres=.13+.78*pow(1.-clamp(-dot(N,v),0.,1.),3.);
  vec3 base=vec3(.024,.21,.245)*(.18+sun.y);
  vec3 c=mix(base,reflected,fres)+ray*pow(max(0.,dot(r,sun)),235.)*.62;
  c+=vec3(.013,.043,.04)*smoothstep(.45,.88,a+b+.22);
  gl_FragColor=vec4(c,1.);
}`;
export const heightAt=(x,z,desert=false)=>{
  const bank=z+6.4+2.6*Math.sin(.24*x)+.96*Math.sin(.54*x);
  const h=.19*Math.cos(z*.48+x*.22)+.27*Math.sin(x*.27)*Math.cos(z*.31)+.06*Math.sin(x*.81+z*.41);
  return desert?.74+h*1.45+.031*Math.abs(x)+.3*Math.sin(.38*z):Math.min(1.12+h,bank*.22+.07*h);
};
export function biosphere({scene,cam,settings,low,data,own,renderer}){
  const dune=data.place==='knowledge',ice=data.place==='mood'||data.sky==='christmas',rand=random(dune?41:ice?88:70);
  const height=(x,z)=>heightAt(x,z,dune);
  const sun=new T.DirectionalLight('#ffcb94',2.8),hem=new T.HemisphereLight('#cdb6e7','#957678',1.14);
  scene.add(sun,hem);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-31,right:31,bottom:-31,top:31,near:1,far:135});sun.shadow.camera.updateProjectionMatrix();
  const resolution=low?768:1536;sun.shadow.mapSize.set(resolution,resolution);sun.shadow.normalBias=.026;sun.shadow.bias=-.00024;
  const u={polar:{value:ice?1:0},seconds:{value:0},sun:{value:new V()},ray:{value:new C()},zenith:{value:new C()},horizon:{value:new C()},
    reflections:{value:0},project:{value:new T.Matrix4()},mirror:{value:null}};
  const sky=put(scene,new T.SphereGeometry(231,48,26),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:vtx,fragmentShader:clouds}));sky.renderOrder=-12;
  const fog=scene.fog=new T.FogExp2('#ecd0ca',dune?.0125:.0138);
  const palette=dune?['#d6a67c','#ab6f54','#f4ca90']:ice?['#e6ebfb','#afaec8','#faffff']:['#62945e','#385f50','#b1aa67'];
  const terrain=new T.PlaneGeometry(142,144,low?100:192,low?105:200);terrain.rotateX(-Math.PI/2);
  const a=terrain.attributes.position,colors=[];
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i),h=height(x,z);a.setY(i,h);
    const c=new C(palette[0]).lerp(new C(palette[1]),.3+Math.sin(x*.9+z*.32)*.12+rand()*.23);
    c.lerp(new C(palette[2]),Math.max(0,Math.sin(z*.82)*.36));
    if(!ice&&!dune&&h<.73)c.lerp(new C('#e3bc83'),.83);
    if(Math.abs(x-1.4*Math.sin(z*.48))<1.21)c.lerp(new C('#bd9c79'),.58);
    colors.push(...c.toArray());
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
  const ground=put(scene,terrain,paint(0xffffff,.96,.01,{vertexColors:true}));ground.castShadow=false;
  const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(512,320);
  own(target);let surface,renderTick=0;
  if(!dune){
    surface=put(scene,new T.PlaneGeometry(142,114),new T.ShaderMaterial({uniforms:u,vertexShader:vtx,fragmentShader:water}),0,0,-36);
    surface.rotation.x=-Math.PI/2;surface.castShadow=surface.receiveShadow=false;
    u.mirror.value=target.texture;
  }
  // One displaced ridge grid with snow caps, scree, shaded folds and strata.
  const ridge=new T.PlaneGeometry(1,1,228,30),rpos=ridge.attributes.position,tints=[];
  for(let i=0;i<rpos.count;i++){
    const q=(rpos.getX(i)+.5)*tau,y=rpos.getY(i)+.5;
    const crest=12+Math.sin(q*7)*5+Math.cos(q*13+1)*3.1+Math.sin(q*21)*1.7+Math.sin(q*41)*.78;
    const r=37+29*y+Math.cos(q*9+.6*y)*4+Math.sin(q*27)*1.5+rand()*.75;
    const h=(crest+rand()*.88)*(ice?1.38:1)*Math.pow(y,1.45)-1.8;
    rpos.setXYZ(i,r*Math.sin(q),h,-r*Math.cos(q));
    const crag=new C(dune?'#ab6651':'#544e72').lerp(new C(dune?'#db9c74':'#a88f9e'),rand()*.51);
    if(!dune&&h>(ice?7:11)+Math.cos(q*29)*1.3+rand()*2.9)crag.lerp(new C('#fbf3f6'),.88);
    tints.push(...crag.toArray());
  }
  ridge.setAttribute('color',new T.Float32BufferAttribute(tints,3));ridge.computeVertexNormals();
  put(scene,ridge,paint('#ffffff',.96,0,{flatShading:true,side:T.DoubleSide,vertexColors:true}));
  const trunks=[],boughs=[],tufts=[],rocks=[],caps=[];
  for(let i=0;i<410;i++){
    const x=rand()*81-40,z=rand()*44-6,y=height(x,z),r=.64+rand()*1.81;
    if(y<=.31||Math.abs(x)<6.1&&z<14||Math.abs(z-3)<3||Math.abs(x+9)<3||Math.abs(x-9)<3)continue;
    if(dune){rocks.push([x,y,z,r*.9,r*(rand()*2+.35),r,rand()*4]);continue;}
    trunks.push([x,y+.82*r,z,.117*r,1.91*r,.117*r]);
    for(let j=0;j<4;j++){
      const w=(.79-.13*j)*r;
      boughs.push([x,y+r*(1.18+.57*j),z,w,1.59*r,w,i+j,j%2?'#236257':'#234b47']);
      if(ice)caps.push([x,y+r*(1.49+.57*j),z,w*.81,r*1.01,w*.81,i+j]);
    }
  }
  for(let i=0;i<(low?1800:5600);i++){
    const x=rand()*52-26,z=rand()*40-12,h=height(x,z),r=.051+rand()*.19;
    if(!dune&&h>.56&&Math.abs(x-1.4*Math.sin(z*.48))>1.48)
      tufts.push([x,h+r*.38,z,r*.18,r*1.64,r*.18,rand()*tau,ice?'#cbd9ec':i%9?'#80a255':'#f5d889']);
    if(i%11===0&&h<.83)rocks.push([x,h,z,r*2,r*1.3,r*2.1,rand()*4]);
  }
  if(rocks.length)instance(scene,new T.DodecahedronGeometry(1),paint(dune?'#9a604e':'#807b83',.98),rocks);
  const wind={value:0};
  const leaf=paint('#ffffff',.88);
  leaf.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=wind;
    shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.x+=sin(elapsed*1.8+instanceMatrix[3].x*.56+instanceMatrix[3].z)*(.5+position.y)*.083;');
  };
  if(!dune){
    instance(scene,new T.CylinderGeometry(.62,1,1,6),paint('#705043'),trunks);
    instance(scene,new T.ConeGeometry(1,1,8),leaf,boughs);
    instance(scene,new T.ConeGeometry(1,1,4),leaf,tufts);
    if(caps.length)instance(scene,new T.ConeGeometry(1,1,8),paint('#dce6f6'),caps);
  }
  const points=new T.BufferGeometry(),buf=new Float32Array(low?1200:3300);
  for(let i=0;i<buf.length;i++)buf[i]=(rand()-.5)*52;
  points.setAttribute('position',new T.BufferAttribute(buf,3));
  const flakes=new T.Points(points,new T.PointsMaterial({color:ice?'#ecf6ff':'#fdd894',size:ice?.063:.038,transparent:true,opacity:.69,depthWrite:false}));
  scene.add(flakes);flakes.frustumCulled=false;
  const lightLevels={night:-.67,sunset:.096,day:.86};
  const startPhase=ice?-.41:dune?.08:.24;
  return {height,update(t,dt){
    const k=lightLevels[data.light]??Math.sin(t*.018+startPhase);
    const day=Math.max(.045,Math.min(1,k*1.36+.52)),gold=1-Math.min(1,Math.abs(k)*1.25);
    const weather=data.weather==='auto'?(Math.sin(.062*t)>.66?'mist':'clear'):data.weather;
    u.horizon.value.set(ice?'#473a83':'#352e63').lerp(new C(dune?'#ffca93':'#add6ff'),day).lerp(new C('#ffb286'),gold*(ice?.36:.66));
    u.zenith.value.set('#090929').lerp(new C('#516dbe'),day*.73);
    u.sun.value.set(-.49,k,-.88).normalize();u.seconds.value=wind.value=t;
    u.ray.value.set('#ffcd8d').multiplyScalar(day*1.4);
    sky.position.copy(cam.position);fog.color.copy(u.horizon.value);fog.density=weather==='mist'?.036:.0123;
    sun.position.copy(u.sun.value).multiplyScalar(62);sun.intensity=day*2.76;hem.intensity=.31+day*.86;
    flakes.visible=weather!=='clear'||ice||dune;
    const att=points.attributes.position;
    if(flakes.visible)for(let i=0;i<att.count;i++){
      let y=att.getY(i)-dt*(weather==='shower'?5.44:1.16);
      att.setY(i,y<-.7?14:y);
    }
    att.needsUpdate=true;flakes.position.x=Math.sin(t*.28)*1.62;
    if(surface&&!low&&renderTick++%3===0){
      mirror.copy(cam);mirror.position.y*=-1;mirror.up.set(0,-1,0);
      const dir=cam.getWorldDirection(new V());dir.y*=-1;
      mirror.lookAt(mirror.position.clone().add(dir));mirror.updateMatrixWorld();
      u.project.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      u.reflections.value=1;surface.visible=false;
      renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null);surface.visible=true;
    }
  }};
}
