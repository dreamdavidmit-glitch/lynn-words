import * as T from './vendor/three/three.module.min.js';

const clamp=T.MathUtils.clamp;
const fract=x=>x-Math.floor(x);
const rim=.156;
const ringCount=26,beadCount=14;

// Both effects are instanced. Nothing is spawned or disposed while frames are running.
export function buildOilSizzle(pan){
  const root=new T.Group();root.name='pan-oil-sizzle';root.visible=false;pan.add(root);
  const rings=new T.InstancedMesh(new T.TorusGeometry(1,.098,5,12),new T.MeshPhysicalMaterial({
    color:0xf6dcac,roughness:.29,clearcoat:.36,transparent:true,opacity:.36,depthWrite:false
  }),ringCount);
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshStandardMaterial({
    color:0xdcb668,roughness:.24,transparent:true,opacity:.56,depthWrite:false
  }),beadCount);
  rings.name='sizzle-contact-rings';drops.name='sizzle-oil-beads';
  for(const m of [rings,drops]){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;root.add(m);}
  rings.renderOrder=3;drops.renderOrder=4;
  const o=new T.Object3D(),point=new T.Vector2();
  let amount=0;
  function hide(){root.visible=false;rings.count=0;drops.count=0;}
  function reset(){amount=0;hide();}
  function tick({seconds,dt,temperature,oiled,wet,served,sources,level,agitation,reducedMotion}){
    if(!oiled||wet||served||!sources.length){reset();return;}
    const heat=T.MathUtils.smoothstep(temperature,113,177);
    const desired=heat*(.24+.76*clamp(sources.length/5,0,1));
    amount+=(desired-amount)*(1-Math.exp(-dt*(desired>amount?8:4)));
    if(amount<.018){hide();return;}
    root.visible=true;
    rings.count=Math.max(2,Math.round(ringCount*amount));
    rings.material.opacity=.30+.39*amount;
    function location(source,angle,d){
      point.set(source.x+Math.cos(angle)*d,source.z+Math.sin(angle)*d);
      if(point.lengthSq()>rim*rim)point.setLength(rim);
    }
    for(let i=0;i<rings.count;i++){
      const seed=fract(i*.61803399+.11),src=sources[i%sources.length];
      const life=reducedMotion?.28+.42*seed:fract(seconds*(1.35+.96*seed)+seed+i*.07);
      location(src,i*2.399963+.31*seed,(src.sizzleRadius??src.radius)*(.85+.48*seed));
      const radius=(.0016+(.0019+.0027*seed)*life)*Math.sin(Math.PI*Math.sqrt(life))*(.66+.34*amount);
      o.position.set(point.x,level+.0018+.0007*seed,point.y);
      o.rotation.set(-Math.PI/2,0,i*.73);o.scale.set(radius,radius*.86,radius);
      o.updateMatrix();rings.setMatrixAt(i,o.matrix);
    }
    rings.instanceMatrix.needsUpdate=true;
    drops.count=reducedMotion?0:Math.round(beadCount*amount*clamp((agitation-.13)*1.7,0,.85));
    drops.material.opacity=.32+.19*amount;
    for(let i=0;i<drops.count;i++){
      const seed=fract(.21+i*.75487),src=sources[i%sources.length],life=fract(seconds*(2.2+seed*.7)+i*.381);
      location(src,i*2.399963,(src.sizzleRadius??src.radius)*.84+.020*life);
      const size=(.00070+seed*.00115)*(1-life)*(.7+.3*amount);
      o.position.set(point.x,level+.002+(.016+.023*seed)*4*life*(1-life),point.y);
      o.rotation.set(0,0,i);o.scale.set(size,size*(1.05+.42*life),size);o.updateMatrix();drops.setMatrixAt(i,o.matrix);
    }
    if(drops.count)drops.instanceMatrix.needsUpdate=true;
  }
  reset();return {tick,reset};
}
