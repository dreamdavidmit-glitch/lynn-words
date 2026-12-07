import * as T from './vendor/three/three.module.min.js';

// Draw only while a pitcher is filling/pouring. One animated mesh, one
// instanced bead pass, and low-alpha rings at the real contact position.
export function buildWaterJet(scene) {
  const group=new T.Group();group.name='water-stream';group.visible=false;scene.add(group);
  const count=20, sides=12, vertexCount=(count+1)*sides;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(new Float32Array(vertexCount*3),3).setUsage(T.DynamicDrawUsage);
  const indices=[];
  for(let i=0;i<count;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;
    indices.push(a,b,c,b,d,c);
  }
  geometry.setAttribute('position',positions);
  geometry.setAttribute('normal',normals);geometry.setIndex(indices);
  const film=new T.MeshPhysicalMaterial({color:0xbdced0,transparent:true,opacity:.47,
    roughness:.14,clearcoat:.56,clearcoatRoughness:.17,side:T.DoubleSide,depthWrite:false});
  film.forceSinglePass=true;
  const body=new T.Mesh(geometry,film);
  body.name='water-jet-body';body.frustumCulled=false;body.renderOrder=4;group.add(body);
  const beads=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({
    color:0xe5ede7,transparent:true,opacity:.59,depthWrite:false
  }),30);
  beads.name='water-beads';beads.frustumCulled=false;beads.renderOrder=5;group.add(beads);
  const rippleGeometry=new T.TorusGeometry(1,.026,5,32);
  const ripples=Array.from({length:3},(_,i)=>{
    const m=new T.Mesh(rippleGeometry,new T.MeshBasicMaterial({color:i%2?0xcbdada:0xf0e9d9,
      transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));
    m.name='water-ripple-'+i;m.rotation.x=-Math.PI/2;m.renderOrder=6;group.add(m);return m;
  });
  const transform=new T.Object3D(),q=new T.Vector3(),lo=new T.Vector3(),hi=new T.Vector3(),tangent=new T.Vector3(),right=new T.Vector3(),front=new T.Vector3(),ref=new T.Vector3(0,0,1);
  const frac=x=>x-Math.floor(x);
  function center(out,a,b,u,clock,fan) {
    const f=u*(.63+.37*u),envelope=Math.sin(Math.PI*u);
    out.lerpVectors(a,b,f);
    out.x+=envelope*fan*(.62*Math.sin(u*7-clock*11)+.25*Math.sin(u*21-clock*25));
    out.z+=envelope*fan*(.41*Math.sin(u*9-clock*14)+.25*Math.cos(u*20-clock*32));
    return out;
  }
  function tick(a,b,seconds,force,pour) {
    group.visible=force>.012;
    if(!group.visible)return;
    film.opacity=.27+force*.25;
    const diameter=pour?.014:.0115;
    const sway=pour?.012:.0045;
    for(let i=0;i<=count;i++){
      const u=i/count;
      center(q,a,b,u,seconds,sway);
      center(lo,a,b,Math.max(0,u-.012),seconds,sway);
      center(hi,a,b,Math.min(1,u+.012),seconds,sway);
      tangent.subVectors(hi,lo).normalize();right.crossVectors(ref,tangent).normalize();front.crossVectors(tangent,right).normalize();
      const base=diameter*(.46+.54*force)*(1-.40*u);
      for(let j=0;j<sides;j++){
        const angle=j/sides*Math.PI*2,k=i*sides+j;
        const x=Math.cos(angle),z=Math.sin(angle);
        const pulse=1+.11*Math.sin(u*33-seconds*38+angle*1.9)*Math.sin(Math.PI*u);
        positions.setXYZ(k,q.x+base*pulse*(right.x*x+front.x*z*.88),q.y+base*pulse*(right.y*x+front.y*z*.88),q.z+base*pulse*(right.z*x+front.z*z*.88));
        normals.setXYZ(k,right.x*x+front.x*z,right.y*x+front.y*z,right.z*x+front.z*z);
      }
    }
    positions.needsUpdate=true;normals.needsUpdate=true;
    for(let i=0;i<beads.count;i++){
      const seed=frac(i*.6180339887);
      if(i<17) {
        const u=frac(seconds*(2.6+seed*.53)+seed+i*.11);
        center(q,a,b,u,seconds,sway);
        const angle=i*2.39996;
        q.x+=Math.cos(angle)*diameter*.79;q.z+=Math.sin(angle)*diameter*.75;
        transform.position.copy(q);
        const r=(.0012+seed*.0018)*force;
        transform.scale.set(r,r*(1.4+u*2.7),r);
      }else{
        const life=frac(seconds*(2.45+seed*.9)+seed+i*.07),angle=i*2.39996+seconds*.68;
        const reach=(pour?.060:.041)*life*(.50+seed*.8)*force;
        transform.position.set(b.x+Math.cos(angle)*reach,b.y+.001+(pour?.050:.032)*life*(1-life)*4*force,b.z+Math.sin(angle)*reach);
        const r=(.0014+seed*.0024)*(1-life)*force;
        transform.scale.set(r,r*1.5,r);
      }
      transform.updateMatrix();beads.setMatrixAt(i,transform.matrix);
    }
    beads.instanceMatrix.needsUpdate=true;
    for(let i=0;i<ripples.length;i++){
      const life=frac(seconds*(pour?2.65:3.7)+i/3);
      const m=ripples[i],r=.012+life*(pour?.095:.043);
      m.position.set(b.x,b.y+.0028+i*.00035,b.z);m.scale.setScalar(r);
      m.material.opacity=(1-life)**1.45*(.25+force*.15);
    }
  }
  return {tick,hide(){group.visible=false;}};
}
