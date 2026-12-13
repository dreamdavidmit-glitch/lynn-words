import * as T from '../vendor/three/three.module.min.js';
import {C,paint,tau,instance,put} from './forms.js';
import {noise,trail} from './terrain.js';
import {random} from './objects.js';

function leaves(){
  const positions=[],colors=[];
  return {
    tri(a,b,c,tint){
      positions.push(...a,...b,...c);
      for(let k=0;k<3;k++)colors.push(tint.r,tint.g,tint.b);
    },
    end(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
    }
  };
}
// Each whorl has drooping, split branch tips and a different crown radius.
export function spruce(snow=false,far=false){
  const m=leaves(),rng=random(813);
  for(let layer=0;layer<8;layer+=far?2:1){
    const y=.63+layer*.354,r=(1-layer*.103),count=far?7:12-Math.floor(layer*.72);
    for(let j=0;j<count;j++){
      const a=j*tau/count+layer*2.394+.08*rng();
      const length=r*(.82+rng()*.29);
      const at=(angle,s,h)=>[Math.cos(angle)*length*s,y+h,Math.sin(angle)*length*s];
      const crown=at(a,.04,.88-layer*.028);
      if(far){
        const col=new C(snow?'#8192b1':'#345659').multiplyScalar(.61+.47*rng());
        const top=at(a,0,1.36-layer*.04);
        m.tri(top,at(a-.54,1,.02),at(a,1,-.14),col);
        m.tri(top,at(a,1,-.14),at(a+.54,1,.12),col);continue;
      }
      const c=new C(snow?'#bfcee9':'#467666').multiplyScalar(.51+rng()*.62);
      const shade=new C(snow?'#3e5569':'#173f3e');
      for(let i=-1;i<=1;i++){
        const mid=a+i*.23;
        const tip=at(mid,(i?.85:1)+rng()*.085,-.13+rng()*.17);
        const left=at(mid-.16,.78,.064),right=at(mid+.16,.78,.064);
        const ridge=at(mid,.56,.29);
        m.tri(crown,ridge,left,c);m.tri(crown,right,ridge,c);
        m.tri(left,ridge,tip,c);m.tri(ridge,right,tip,c.clone().multiplyScalar(.81));
        m.tri(left,tip,at(mid,.44,-.08),shade);
      }
    }
  }
  return m.end();
}
function bunch(dune){
  const m=leaves(),rng=random(21);
  for(let i=0;i<9;i++){
    const a=i*2.399,dx=Math.sin(a),dz=Math.cos(a),w=.026+rng()*.026;
    const h=.43+.6*rng(),b=.14+.34*rng();
    const p=(k,y,v)=>[dx*k+dz*v,h*y,dz*k-dx*v];
    const shade=new C(dune?'#a4955e':'#597f45');
    const light=new C(dune?'#fadd8e':'#bfd070').multiplyScalar(.62+.41*rng());
    m.tri(p(.08,0,-w),p(.08,0,w),p(b*.53,.64,w),shade);
    m.tri(p(.08,0,-w),p(b*.53,.64,w),p(b*.53,.64,-w),shade);
    m.tri(p(b*.53,.64,-w),p(b*.53,.64,w),p(b,1,0),light);
  }
  return m.end();
}
function windMaterial(clock,scale){
  const m=paint(0xffffff,.92,.01,{side:T.DoubleSide,vertexColors:true});
  m.customProgramCacheKey=()=>'wind'+scale;
  m.onBeforeCompile=s=>{
    s.uniforms.elapsed=clock;
    s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      float phase=elapsed*1.65+instanceMatrix[3].x*.64+instanceMatrix[3].z*1.28;
      transformed.x+=(sin(phase)+.22*cos(phase*1.83))*max(0.,position.y)*${scale.toFixed(3)};`);
  };
  return m;
}
export function grove({scene,low,ice,dune,height,wind}){
  const rand=random(ice?843:dune?361:148),trees=[],back=[],trunks=[],rocks=[],blades=[],petals=[],stems=[],hearts=[];
  const close=(x,z)=>Math.hypot(x-9.27,z+.464)<3.45||Math.abs(x+6.93)<2.94&&Math.abs(z-1.17)<3.06||
    z<-1.15&&z>-6.19&&Math.abs(x)<2.68||z>13&&x<1&&x>-18;
  function tree(x,z,r){
    const y=height(x,z);if(y<.36||close(x,z))return;
    (Math.hypot(x,z)>17?back:trees).push([x,y-.24,z,r,r*(1+rand()*.21),r,rand()*tau,rand()>.5?'#dce5f8':'#fff4ed']);
    trunks.push([x,y+.72*r-.21,z,.106*r,r*1.86,.106*r]);
  }
  if(!dune){
    for(let i=0;i<(low?370:530);i++){
      const x=rand()*84-42,z=rand()*52-14;
      if(Math.abs(x)<11.3&&z<14&&z>-7||noise(x*.139,z*.13)<.28)continue;
      tree(x,z,.57+rand()**1.25*1.84);
    }
    for(const [x,z,r] of [[-10.2,1.6,2.2],[-9.8,4,1.27],[-4.85,-2.96,1.66],[-6,-3.31,1.82],[5.8,-3,1.83],[7,-4.36,1.36],[10.71,3.84,1.76],[10.18,5.26,1.12],[-10.73,6.97,1.26]])tree(x,z,r);
    instance(scene,new T.CylinderGeometry(.59,1,1,8),paint('#594340'),trunks);
    instance(scene,spruce(ice),windMaterial(wind,.011),trees);
    instance(scene,spruce(ice,true),windMaterial(wind,.009),back).castShadow=false;
  }
  for(let i=0;i<(low?3100:6400);i++){
    const angle=rand()*tau,d=rand()**1.36*22;
    const x=Math.sin(angle)*d,z=4+Math.cos(angle)*d;
    if(close(x,z)||Math.abs(x-trail(z))<1+rand()*.59)continue;
    const y=height(x,z),clump=noise(x*.65,z*.69);
    if(y<.17||clump<.33||dune&&rand()<.77)continue;
    const h=(.11+rand()*.24+clump*.15)*(ice?.57:1);
    if(!ice)blades.push([x,y-.049,z,h,h,h,rand()*tau,rand()>.64?'#ffe7bd':'#dae5f7']);
    if(ice||dune||rand()<.62||clump<.55)continue;
    const k=rand(),tone=k<.26?'#fff8d4':k<.85?'#c48aff':'#ee93bb';
    const cy=y+h*1.15,r=.026+rand()*.032;
    stems.push([x,(y+cy)*.5,z,.007,cy-y,.007]);
    hearts.push([x,cy+.008,z,r*.62,r*.42,r*.62]);
    for(let j=0;j<5;j++){
      const a=j*tau/5;
      petals.push([x+Math.sin(a)*r,cy,z+Math.cos(a)*r,.69*r,.42*r,r,a,tone]);
    }
  }
  if(blades.length)instance(scene,bunch(dune),windMaterial(wind,.148),blades).castShadow=false;
  if(stems.length){
    const bud=new T.OctahedronGeometry(1);
    instance(scene,new T.CylinderGeometry(1,1,1,4),paint('#577947'),stems).castShadow=false;
    instance(scene,bud,paint(0xffffff),petals).castShadow=false;
    instance(scene,bud,paint('#ffb447',.84,.01,{emissive:'#64360e'}),hearts).castShadow=false;
  }
  const crag=new T.DodecahedronGeometry(1,0),att=crag.attributes.position;
  for(let i=0;i<att.count;i++){
    const x=att.getX(i),y=att.getY(i),z=att.getZ(i),a=.83+.35*noise(x*3+y,z*3);
    att.setXYZ(i,x*a,Math.sign(y)*Math.pow(Math.abs(y),.69)*a,z*a);
  }
  crag.computeVertexNormals();
  for(let i=0;i<610;i++){
    const x=rand()*55-27.5,z=rand()*32-15,y=height(x,z);
    if(y<-.74||close(x,z)||Math.hypot(x-4.41,z+1.25)<1.34||Math.abs(x-trail(z))<1.33)continue;
    const r=(y<.6?.71:Math.abs(x)>12?1.19:.24)*(.16+rand()**2);
    rocks.push([x,y-r*.21,z,r*1.46,r*(.46+rand()*.55),r,rand()*tau,ice?'#cbccdc':dune?'#b97756':rand()>.5?'#8d7e78':'#716d78']);
  }
  for(let i=0;i<50;i++){
    const z=i*.43-1.29,x=trail(z)+(rand()-.5)*.37;
    for(let j of [-1,1]){
      const u=x+j*(.26+rand()*.23);
      rocks.push([u,height(u,z)-.011,z,(ice?.27:.37)+rand()*.17,.039,.29,rand()*.73,ice?'#b2adbe':dune?'#c18b64':'#bea48b']);
    }
  }
  instance(scene,crag,paint(0xffffff,.98),rocks);
}
