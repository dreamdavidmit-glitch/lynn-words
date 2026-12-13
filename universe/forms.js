import * as T from '../vendor/three/three.module.min.js';
export const tau=Math.PI*2,V=T.Vector3,C=T.Color;
export function group(p,x=0,y=0,z=0){
  const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;
}
export const paint=(color,roughness=.78,metalness=.035,options={})=>new T.MeshStandardMaterial({color,roughness,metalness,...options});
export const glow=(c,intensity=1)=>new T.MeshBasicMaterial({color:new C(c).multiplyScalar(intensity)});
export function glass(color=0x91adca,opacity=.18){
  return new T.MeshPhysicalMaterial({color,transparent:true,opacity,depthWrite:false,roughness:.26,metalness:0,
    clearcoat:.42,clearcoatRoughness:.24,transmission:.32,ior:1.45,thickness:.08,side:T.DoubleSide});
}
export function put(g,geo,mat,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,mat?.isMaterial?mat:paint(mat));mesh.position.set(x,y,z);g.add(mesh);
  mesh.receiveShadow=mesh.castShadow=!mesh.material.transparent&&!mesh.material.isMeshBasicMaterial;return mesh;
}
// Radius is in local units. Rounded edges keep broad, unsaturated highlights.
export function box(p,w,h,d,m,x=0,y=0,z=0,r=0){
  const n=r?5:1,geo=new T.BoxGeometry(w,h,d,n,n,n);
  if(r){
    r=Math.min(w*.46,h*.46,d*.46,r);
    const a=geo.attributes.position,b=geo.attributes.normal,q=new V(),o=new V(),extent=new V(w/2-r,h/2-r,d/2-r),min=extent.clone().negate();
    for(let i=0;i<a.count;i++){
      q.fromBufferAttribute(a,i);o.copy(q).clamp(min,extent);q.sub(o).normalize();
      b.setXYZ(i,q.x,q.y,q.z);q.multiplyScalar(r).add(o);a.setXYZ(i,q.x,q.y,q.z);
    }
  }
  return put(p,geo,m,x,y,z);
}
export const cyl=(p,r,s,h,m,x=0,y=0,z=0,n=24)=>put(p,new T.CylinderGeometry(r,s,h,n),m,x,y,z);
export function orb(p,w,h,d,m,x=0,y=0,z=0,n=24){
  const o=put(p,new T.SphereGeometry(1,n,Math.max(6,n/2)),m,x,y,z);o.scale.set(w,h,d);return o;
}
export function hoop(p,r,t,m,x=0,y=0,z=0,a=tau){
  return put(p,new T.TorusGeometry(r,t,8,60,a),m,x,y,z);
}
export function rod(p,a,b,r,m,n=12){
  const v=new V(...a),d=new V(...b).sub(v),mid=v.addScaledVector(d,.5);
  const o=cyl(p,r,r,d.length(),m,...mid.toArray(),n);o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());return o;
}
export function light(p,color,intensity,x,y,z,range=10){
  const l=new T.PointLight(color,intensity,range,2);l.position.set(x,y,z);p.add(l);return l;
}
export function canvasTex(draw,w=256,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.userData.own=true;return tex;
}
export function grain(color,type='wood',repeat=1){
  const tex=canvasTex((g,w)=>{
    let s=42;const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    const d=g.createImageData(w,w);
    for(let i=0;i<w*w;i++){
      const x=i%w,y=i/w|0,a=rand();
      const b=type==='wood'?Math.sin(y*.67+Math.sin(x*.024+y*.06)*3)*9+Math.sin(y*.11+Math.cos(x*.024))*13:
        type==='woven'?((x%3?3:-10)+(y%3?3:-10)):type==='metal'?Math.sin(y*7)*6:0;
      const c=220+b+(a-.5)*(type==='stone'?54:27);d.data.set([c,c,c,255],i*4);
    }g.putImageData(d,0,0);
  });
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeat,repeat);tex.anisotropy=4;
  return paint(color,type==='metal'?.54:.82,type==='metal'?.38:0,{map:tex,bumpMap:tex,bumpScale:type==='metal'?.009:.027});
}
export function sign(p,text,w,h,x,y,z,color='#ffe2b3'){
  const map=canvasTex((g,W,H)=>{
    g.fillStyle=color;g.font='500 '+Math.round(H*.62)+'px system-ui';g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,W/2,H*.53,W*.94);
  },512,112);
  return put(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z);
}
export function shade(p,x,y,z,w,d){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 a;void main(){a=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 a;void main(){gl_FragColor=vec4(.018,.011,.027,.57*pow(max(0.,1.-length(a-.5)*2.),1.44));}'});
  const mesh=put(p,new T.PlaneGeometry(w,d),mat,x,y,z);mesh.rotation.x=-Math.PI/2;return mesh;
}
export function instance(p,geo,mat,list){
  const inst=new T.InstancedMesh(geo,mat,list.length),dummy=new T.Object3D();
  list.forEach(([x,y,z,w,h=w,d=w,yaw=0,tint],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,0);
    dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
    if(tint)inst.setColorAt(i,new C(tint));
  });p.add(inst);inst.receiveShadow=inst.castShadow=true;return inst;
}
