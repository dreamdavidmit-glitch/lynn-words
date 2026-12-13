import * as T from '../vendor/three/three.module.min.js';
import {group,V,orb,paint,hoop,glow,tau,C,instance} from './forms.js';
import {random,dispose} from './objects.js';
import {clamp} from './world.js';
function field(g,array,color,size){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.BufferAttribute(array,3));
  const q=new T.Points(geom,new T.PointsMaterial({size,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  q.frustumCulled=false;g.add(q);return q;
}
export function genesis(o,low){
  const r=o.r,group=o.group,n=low?210:620;
  const dust=field(group,new Float32Array(n*3),o.data.style.color,r*.021),rnd=random(83);
  const seed=Array.from({length:n},()=>[rnd()*tau,1.33+3.78*rnd(),rnd()-.5,rnd()]);
  const flash=orb(group,r,r,r,glow(o.data.style.color,2.3));flash.material.transparent=true;flash.material.depthWrite=false;
  const tilt=o.tilt,halo=o.halo,clouds=o.clouds,moons=o.satellites;
  const haloStrength=halo?.material.uniforms.strength;
  const sat=moons.map(m=>m.scale.clone());
  function apply(t){
    const mix=(a,b)=>{const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f);};
    const form=mix(.135,.71);
    tilt.scale.setScalar(.005+.995*form);
    if(clouds)clouds.scale.setScalar(mix(.47,.84));
    if(haloStrength)haloStrength.value*=mix(.21,.84);
    moons.forEach((m,i)=>m.scale.copy(sat[i]).multiplyScalar(mix(.63,.96)));
    flash.scale.setScalar(r*.001+.002+form*1.067);flash.material.opacity=mix(.084,.42)*(1-mix(.48,.78));
    const a=dust.geometry.attributes.position;
    for(let i=0;i<n;i++){
      const [p,dist,y,lag]=seed[i],f=1-mix(.04+lag*.21,.67+lag*.19),b=p+1.72*(1-f);
      const d=r*(.63+f*dist);a.setXYZ(i,Math.cos(b)*d,d*y*.78,Math.sin(b)*d*.51);
    }
    dust.rotation.z=.47;dust.material.opacity=1-mix(.55,.94);a.needsUpdate=true;
  }
  return {apply,release(){apply(1);dispose(dust);dispose(flash);}};
}
export function festival(parent,key,settings){
  const root=group(parent),tree=key==='christmas',birthday=key==='birthday';
  const gold=glow('#ffcb81',2.2);
  const lines=[],dots=[],rnd=random(852);
  if(tree||birthday){
    const anchors=[];
    for(let i=0;i<17;i++){
      let x,y;
      if(tree){x=(i%2?1:-1)*(i/4+.12);y=4-i*.52;}
      else{x=3*Math.sin(i*4*Math.PI/5);y=3*Math.cos(i*4*Math.PI/5);}
      const p=[x,y,Math.sin(i*1.39)*.43];anchors.push(p);dots.push([...p,i===0?.204:.086]);
      if(i)lines.push(...anchors[i-1],...p);
    }
    const atlas=group(root,-15,6,-21);atlas.rotation.z=.12;
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
    atlas.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:'#ffcb93',transparent:true,opacity:.63})));
    instance(atlas,new T.IcosahedronGeometry(1,1),gold,dots);
    if(tree)for(let i=0;i<7;i++){
      const g=hoop(atlas,.91+i*.43,.018,gold,0,2.2-i*.9,0);g.rotation.x=1.42;
    }
  }
  const comet=group(root);orb(comet,.215,.215,.215,gold);
  const dust=new Float32Array(1050);for(let i=0;i<350;i++){
    const l=rnd();dust[i*3]=-l*6;dust[i*3+1]=(rnd()-.5)*l*.83;dust[i*3+2]=(rnd()-.5)*l*.83;
  }
  field(comet,dust,tree?'#ffbd79':'#adbbee',.087);
  const sparks=key==='newyear'?field(root,new Float32Array(1080),'#ffd494',.111):null;
  return {step(t){
    const f=t%(tree?26:61)/(tree?26:61);
    comet.position.set(-33+f*66,13-f*9,-18-9*Math.sin(f*Math.PI));comet.rotation.z=-.153;
    comet.visible=!settings.reduce&&(!sparks);
    if(sparks){
      const frac=(t*.208)%1;
      sparks.position.set(Math.cos(Math.floor(t*.208)*8)*11,7,-9);
      const a=sparks.geometry.attributes.position;
      for(let i=0;i<a.count;i++){
        const y=i/a.count*2-1,q=i*2.399,d=4.6*Math.sqrt(frac),b=Math.sqrt(1-y*y);
        a.setXYZ(i,b*d*Math.sin(q),d*y-frac*frac*2,b*d*Math.cos(q));
      }sparks.material.opacity=Math.sin(Math.PI*frac);a.needsUpdate=true;
    }
  },destroy(){dispose(root);}};
}
