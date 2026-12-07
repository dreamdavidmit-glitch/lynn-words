import * as T from './vendor/three/three.module.min.js';

const clamp=T.MathUtils.clamp;
function bloomTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  const g=ctx.createRadialGradient(63,63,3,64,64,62);
  for(const [t,a] of [[0,.87],[.23,.61],[.51,.30],[.76,.12],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export function buildSeasoningBloom(pot){
  const g=new T.PlaneGeometry(2,2),map=bloomTexture();
  const tint={soy:0x875039,vinegar:0xc39c63},layers=[];
  const dryCenter=new T.Vector2(),a=new T.Vector2();
  let dryMass=0;
  for(const kind of ['soy','vinegar']){
    const mat=new T.MeshBasicMaterial({color:tint[kind],map,transparent:true,opacity:0,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2});
    const m=new T.Mesh(g,mat);m.rotation.x=-Math.PI/2;m.visible=false;
    m.name='sauce-bloom-'+kind;m.renderOrder=3;pot.add(m);
    layers.push({kind,node:m,point:new T.Vector2(),mass:0,last:0,spread:0});
  }
  function reset(){
    dryMass=0;dryCenter.set(0,0);
    for(const b of layers){b.mass=b.last=b.spread=0;b.point.set(0,0);b.node.visible=false;}
  }
  function tick({soy,vinegar,impact,water,level,flow,dt,served}){
    const amounts={soy,vinegar};
    if(soy+vinegar<.0001||served){reset();return {center:dryCenter,freshSoy:0,freshVinegar:0};}
    const speed=flow.brush?clamp(Math.hypot(flow.dx,flow.dz)*1.1,0,1):0;
    const drift=clamp((.14+Math.abs(flow.speed||0)*.08+speed*.20)*dt,0,1);
    dryCenter.multiplyScalar(Math.exp(-dt*(.025+speed*1.05)));
    for(const [index,b] of layers.entries()){
      const amount=amounts[b.kind];
      const add=Math.max(0,amount-b.last);
      b.last=amount;
      if(add>.0001&&impact?.id===b.kind){
        a.set(impact.x,impact.z);
        if(a.lengthSq()>.137**2)a.setLength(.137);
        dryCenter.lerp(a,add/(add+Math.max(.22,dryMass*.62)));
        dryMass+=add;
        b.point.lerp(a,add/(add+Math.max(.012,b.mass*.70)));
        b.spread*=b.mass/(b.mass+add);
        b.mass+=add;
      }
      b.mass=Math.min(amount,b.mass)*Math.exp(-dt*(.46+speed*1.35));
      b.spread=Math.min(.12,b.spread+dt*(.019+speed*.038));
      b.point.multiplyScalar(1-drift).rotateAround({x:0,y:0},clamp((flow.speed||0)*dt*.21,-.11,.11));
      const node=b.node;
      node.visible=water&&b.mass>.026;
      if(!node.visible)continue;
      const radius=clamp(.023+.023*Math.sqrt(b.mass)+b.spread,.025,.175);
      const maxDist=Math.max(.013,.149-radius*.58);
      if(b.point.lengthSq()>maxDist**2)b.point.setLength(maxDist);
      node.position.set(b.point.x,level+.0018+index*.00035,b.point.y);
      node.scale.set(radius,radius*(.68+speed*.16),1);node.rotation.z=b.spread*5.4;
      node.material.opacity=clamp(b.mass/(1.1+b.mass)*(.68-b.spread*2.7),0,.41);
    }
    return {center:dryCenter,freshSoy:layers[0].mass,freshVinegar:layers[1].mass};
  }
  return {tick,reset};
}
