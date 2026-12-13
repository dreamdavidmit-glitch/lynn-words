import * as T from '../vendor/three/three.module.min.js';
import {put,paint,tau,C} from './forms.js';

// Smooth lattice noise is shared by contact heights, vegetation and the drawn terrain.
const hash=(x,z)=>{
  let n=Math.imul(x,15731)^Math.imul(z,789221);
  n=Math.imul(n^n>>>16,0x45d9f3b);
  return ((n^n>>>16)>>>0)/4294967296;
};
const lerp=(a,b,x)=>a+(b-a)*x;
const ramp=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=ramp(i,i+1,x),v=ramp(j,j+1,z);
  return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v);
}
export const trail=z=>.84*Math.sin((z+2)*.46);
export function heightAt(x,z,dune=false,ice=false){
  const bank=z+6.6+2.26*Math.sin(x*.285)+1.7*Math.sin(x*.61)-1.92*noise(x*.23,z*.32);
  const edge=ramp(9,24,Math.hypot(x,z*.68)),side=ramp(6,20,Math.abs(x));
  const grain=noise(x*.26,z*.26)-.5,land=noise(x*.1-11,z*.092);
  const flat=ramp(1.2,3.8,Math.abs(x-trail(z)));
  const relief=.23*Math.sin(x*.41+z*.29)+.29*grain+.13*Math.cos(.61*z)+flat*.31*(land-.6);
  let h=1.12+relief+side*(land+.14)*1.4;
  if(dune){
    const waves=1.-Math.abs(Math.sin(.25*z+.11*x+land*2.));
    h+=edge*(.44+2.6*waves*waves+1.64*land)+.16*Math.cos(z*.67+x*.18);
  }else{
    const rock=side*(ice?2.7:4.11)*(land+.16);
    h=Math.min(h+edge*(2.38*land+.65),bank*.226+grain*.16+rock);
  }
  // Keep foundations level while preserving the original local coordinate frame.
  const pad=(px,pz,rx,rz)=>Math.max(Math.abs(x-px)/rx,Math.abs(z-pz)/rz);
  h=lerp(1.22,h,ramp(1.,1.53,pad(-6.93,1.17,2.63,2.76)));
  h=lerp(1.19,h,ramp(1.,1.57,pad(9.27,-.464,3.14,3.04)));
  h=lerp(1.01,h,ramp(.98,1.56,pad(4.41,-1.25,1.02,1.09)));
  h=lerp(.69,h,ramp(.74,1.56,pad(0,-3.44,2.5,2.2)));
  return h;
}
function earthShader(mat,dune,ice){
  // World-space grain remains continuous across every triangle, including the banks.
  mat.customProgramCacheKey=()=>dune?'strata':ice?'powder':'moss';
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 earth;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n earth=position;');
    s.fragmentShader=`varying vec3 earth;
    float grit(vec2 p){
      vec3 r=fract(vec3(p.xyx)*vec3(.11369,.13787,.09987));
      r+=dot(r,r.yzx+19.19);return fract((r.x+r.y)*r.z);
    }
    float grain(vec2 p){
      vec2 k=floor(p),t=fract(p);t=t*t*(3.-2.*t);
      return mix(mix(grit(k),grit(k+vec2(1,0)),t.x),mix(grit(k+vec2(0,1)),grit(k+1.),t.x),t.y);
    }
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 g=earth.xz;
      float detail=1.-smoothstep(6.,38.,distance(cameraPosition,earth));
      float broad=grain(g*1.64);
      float fine=grain(g*9.)*.62+grain(g*54.)*.38;
      float ridges=sin(earth.z*34.+earth.x*6.+broad*2.51+sin(earth.x*2.)*.84);
      diffuseColor.rgb*=1.+detail*(${dune?'(fine-.5)*.19+ridges*.092':ice?'(fine-.5)*.12+(broad-.5)*.085':'(fine-.5)*.52+(broad-.5)*.34'});
    `);
  };
}
export function terrain({scene,low,height,dune,ice}){
  const n=low?134:207,geo=new T.PlaneGeometry(2,2,n,n);
  const pos=geo.attributes.position,colors=[];
  const palette=(dune?['#d79862','#a74935','#efbd84']:ice?['#efedff','#999cc7','#c8c4e2']:['#7b9455','#275951','#c9a36f']).map(c=>new C(c));
  const dist=x=>x*(30+45*x*x);
  for(let i=0;i<pos.count;i++){
    const x=dist(pos.getX(i)),z=dist(pos.getY(i)),h=height(x,z);
    pos.setXYZ(i,x,h,z);
    const a=noise(x*.16,z*.18),b=noise(x*1.32,z*1.32);
    const c=palette[0].clone().lerp(palette[1],.07+a*(ice?.38:.66)+.17*b);
    const path=1-ramp(.43,1.28,Math.abs(x-trail(z))+.47*(b-.5));
    c.lerp(palette[2],Math.max(!dune&&!ice?1-ramp(.3,.84,h):0,path*.83));
    if(!ice&&!dune)c.lerp(new C('#31463e'),ramp(8,25,Math.abs(x))*.61);
    colors.push(...c.toArray());
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  // +Y winding on the XZ plane.
  if(geo.attributes.normal.getY(0)<0){
    const idx=geo.index.array;
    for(let i=0;i<idx.length;i+=3){const j=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=j;}
    geo.computeVertexNormals();
  }
  const ground=paint(0xffffff,.98,0,{vertexColors:true});earthShader(ground,dune,ice);
  put(scene,geo,ground).castShadow=false;
  // Two independent ranges cast layered silhouettes. Fold direction runs down the slope.
  for(let band=0;band<2;band++){
    const ridge=new T.PlaneGeometry(1,1,low?281:443,low?19:29),p=ridge.attributes.position,tones=[];
    const shade=new C(dune?'#763e40':ice?'#464577':'#35435a');
    const sunlit=new C(dune?'#ed9463':ice?'#9793ba':'#877686');
    const snow=new C('#fff1e9');
    for(let i=0;i<p.count;i++){
      const q=(p.getX(i)+.5)*tau,y=p.getY(i)+.5;
      const x=Math.sin(q),z=Math.cos(q);
      const fold=(f,offset)=>1-Math.abs(2*noise(x*f+band*63+offset,z*f+y*.88)-1);
      const gap=ramp(.04,.67,Math.abs(x-.09));
      const peak=fold(4.5,.8)*.57+fold(10,.16)*.26+fold(25,.92)*.12+fold(63,.83)*.05;
      const spine=dune?ramp(.31,.7,peak)*.58:peak**1.51;
      const r=32+band*37+(20+band*18)*y+noise(x*7,z*7)*7;
      const h=-2+Math.pow(y,1.26)*((4+gap*5+band*3)+spine*(ice?22:16)*(1+band*.74)*(.47+.65*gap));
      p.setXYZ(i,x*r,h,-z*r);
      const c=shade.clone().lerp(sunlit,peak*.56+fold(29,9)*.15);
      if(!dune)c.lerp(snow,ramp((ice?4:11)+band*4,(ice?6:13)+band*4,h+fold(65,.37)*2+peak));
      tones.push(...c.multiplyScalar(.64+.27*fold(19,.2)+.15*fold(43,.6)).toArray());
    }
    ridge.setAttribute('color',new T.Float32BufferAttribute(tones,3));ridge.computeVertexNormals();
    const m=paint('#ffffff',.97,0,{side:T.DoubleSide,vertexColors:true});
    const range=put(scene,ridge,m);range.castShadow=false;
  }
}
