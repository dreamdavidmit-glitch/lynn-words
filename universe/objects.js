import * as T from '../vendor/three/three.module.min.js';
import {haven} from './haven.js';
import {vessel,companion} from './craft.js?v=quiet1';
import * as S from './light.js?v=quiet1';
import {hash,position} from './world.js';
const V=T.Vector3, C=T.Color, TAU=Math.PI*2;
export function random(seed=33){
  let v=seed>>>0;
  return ()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296;};
}
export function grainMap(){
  const rnd=random(),data=new Uint8Array(256*256*4);
  for(let k=0;k<data.length;k+=4)data[k]=rnd()*256;
  for(let i=0;i<65536;i++){
    const at=((i+37)&255)+256*(((i>>8)+17)&255);
    data[i*4+1]=data[at*4];data[i*4+3]=255;
  }
  const map=new T.DataTexture(data,256,256);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
const uni=obj=>Object.fromEntries(Object.entries(obj).map(([k,value])=>[k,{value}]));
export function shader(uniforms,fragmentShader,options={}){
  return new T.ShaderMaterial({uniforms,fragmentShader,vertexShader:S.vertex,...options});
}
function mesh(parent,g,m,x=0,y=0,z=0){
  const obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj;
}
const matte=(color,light=0)=>new T.MeshStandardMaterial({color,metalness:.035,roughness:.87,emissive:light});
function block(parent,dims,col,pos=[0,0,0],light=0){
  return mesh(parent,new T.BoxGeometry(...dims),matte(col,light),...pos);
}
function cylinder(parent,top,bottom,h,col,pos=[0,0,0],segments=18){
  return mesh(parent,new T.CylinderGeometry(top,bottom,h,segments),matte(col),...pos);
}
function sphere(parent,r,col,pos=[0,0,0]){return mesh(parent,new T.SphereGeometry(r,20,12),matte(col),...pos);}
// Share unit meshes across distant stars. Their materials and orbital transforms are independent.
const globes=new Map();
function lod(parent,r,material){
  const o=new T.LOD();
  for(const [res,distance] of [[112,0],[56,5.5],[24,13],[12,32]]){
    if(!globes.has(res)){
      const unit=new T.SphereGeometry(1,res,res/2);unit.userData.shared=true;globes.set(res,unit);
    }
    const mesh=new T.Mesh(globes.get(res),material);mesh.scale.setScalar(r);o.addLevel(mesh,distance*r);
  }
  parent.add(o);return o;
}
export function dispose(g){
  const materials=new Set(),geometries=new Set();
  g.traverse(o=>{o.shadow?.dispose();if(o.material)materials.add(o.material);if(o.geometry&&!o.geometry.userData.shared)geometries.add(o.geometry);o.isInstancedMesh&&o.dispose();});
  materials.forEach(m=>{
    for(const t of new Set([m.map,m.normalMap,m.bumpMap]))if(t?.userData?.own)t.dispose();
    m.dispose();
  });geometries.forEach(b=>b.dispose());
  g.removeFromParent();
}
function particles(parent,positions,colors,sizes,{opacity=1,glow=true}={}){
  const g=new T.BufferGeometry();
  for(const [key,list,size] of [['position',positions,3],['tint',colors,3],['diameter',sizes,1]])
    g.setAttribute(key,new T.Float32BufferAttribute(list,size));
  const m=new T.ShaderMaterial({
    uniforms:uni({opacity}),transparent:true,depthWrite:false,
    blending:glow?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`attribute vec3 tint;attribute float diameter;varying vec3 c;
      void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;
      gl_PointSize=clamp(diameter/(-q.z),1.,12.);c=tint;}`,
    fragmentShader:`uniform float opacity;varying vec3 c;void main(){
      float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
      gl_FragColor=vec4(c,(1.-smoothstep(.08,1.,d))*opacity);}`
  });
  const points=new T.Points(g,m);parent.add(points);return points;
}
function haze(parent,radius,tint,strength,spikes=false){
  const mat=new T.ShaderMaterial({
    uniforms:uni({tint:new C(tint),strength,spikes:spikes?1:0}),
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;
      vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);
      q.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*q;}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float strength,spikes;
      void main(){float d=length(v)*2.;float a=pow(max(0.,1.-d),4.);
      float rays=exp(-abs(v.x)*216.)+exp(-abs(v.y)*164.);
      gl_FragColor=vec4(tint,(a+spikes*.12*rays*max(0.,1.-d))*strength);}`
  });
  return mesh(parent,new T.PlaneGeometry(radius*2,radius*2),mat);
}
function annulus(parent,r,color,angle=0){
  const phase=Math.abs(Math.round(angle*49))%113;
  const g=new T.RingGeometry(r*1.3,r*2.22,144,4);g.rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,(Math.hypot(p.getX(i),p.getZ(i))/r-1.3)/.92,0);
  const mat=new T.ShaderMaterial({uniforms:uni({tint:new C(color),intensity:.98,phase}),
    transparent:true,depthWrite:false,side:T.DoubleSide,fragmentShader:S.rings,
    vertexShader:`varying vec2 u;varying vec3 w;void main(){u=uv;w=mat3(modelMatrix)*position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`});
  const group=new T.Group();parent.add(group);mesh(group,g,mat);
  const pts=[],cols=[],ds=[],rnd=random(72+phase),c=new C(color);
  for(let i=0;i<1300;i++){
    const a=TAU*rnd(),l=r*(1.32+(.2+.52*rnd()+.16*Math.sin(i*.5))*.91);
    pts.push(l*Math.cos(a),(rnd()-.5)*r*.024,l*Math.sin(a));cols.push(c.r,c.g,c.b);ds.push(r*(rnd()*12+2));
  }
  particles(group,pts,cols,ds,{opacity:.124});
  group.rotation.x=.24;return group;
}

// A little island, cedar grove and observatory on the rotating globe. Local Y points up.
function settlement(parent,build,forest,color){
  const island=new T.Group();parent.add(island);
  const randomF=random(19);
  const dome=(x,y,z,r,col,sy=1)=>{const a=sphere(island,r,col,[x,y,z]);a.scale.y=sy;return a;};
  dome(0,-.058,0,.29,0x75759a,.28);
  dome(-.015,-.023,.01,.264,0x658c89,.21);
  for(let i=0;i<11;i++){
    const x=randomF()*.39-.2;
    const a=mesh(island,new T.DodecahedronGeometry(.038+randomF()*.056),matte(i%2?0xcac7e0:0x8281ab),x,.014,-.07-randomF()*.09);
    a.scale.y=1.7;
  }
  if(forest){
    for(let i=0;i<23;i++){
      const a=i*2.4,l=.125+randomF()*.105,x=l*Math.sin(a),z=l*Math.cos(a);
      const h=.04+.071*randomF();
      cylinder(island,.003,.005,.045,0x644b54,[x,.031,z],7);
      cylinder(island,0,h*.25,h,i%2?0x235957:0x376e68,[x,.043+h*.4,z],8);
      cylinder(island,0,h*.17,h*.76,i%2?0x649c93:0x95ada6,[x,.053+h*.64,z],8);
    }
  }
  if(build){
    block(island,[.158,.089,.108],0xe3ccac,[0,.081,.046]);
    const gable=new T.Shape();
    gable.moveTo(-.081,0);gable.lineTo(.081,0);gable.lineTo(0,.066);gable.closePath();
    mesh(island,new T.ExtrudeGeometry(gable,{depth:.109,bevelEnabled:false}),matte(0xb58268),0,.124,-.008);
    for(const side of [-1,1]){
      const roof=block(island,[.121,.009,.139],color,[.044*side,.16,.048]);roof.rotation.z=-side*.67;
      const beam=block(island,[.122,.005,.006],0x704550,[.044*side,.156,.119]);beam.rotation.z=roof.rotation.z;
      block(island,[.006,.086,.006],0x70505c,[side*.074,.083,.104]);
    }
    block(island,[.015,.061,.019],0x925f56,[.054,.164,.01]);
    block(island,[.019,.005,.022],0x663e41,[.054,.193,.01]);
    const loft=cylinder(island,.014,.014,.006,0xffcf79,[0,.144,.103]);
    loft.rotation.x=Math.PI/2;loft.material.emissive.setHex(0xb46427);
    block(island,[.028,.06,.01],0x5b4160,[0,.067,.103]);
    for(const x of [-.051,.051])block(island,[.028,.031,.006],0xffd48c,[x,.088,.103],0xe79633);
    cylinder(island,.049,.054,.11,0xf5ddc2,[-.093,.09,-.011]);
    dome(-.093,.15,-.011,.054,0x7b5d9e,.87);
    const tube=cylinder(island,.011,.015,.084,0xc6aa72,[-.115,.188,.02]);tube.rotation.x=.84;tube.rotation.z=.5;
    const mast=cylinder(island,.002,.002,.09,0xf7dfbd,[.01,.222,.04]);
    block(island,[.038,.024,.003],0xb898ff,[mast.position.x+.02,.25,.04],0x42247b);
    for(let i=0;i<6;i++)block(island,[.031,.008,.013],0xdcc5b4,[0,.032-i*.0024,.115+i*.02]);
  }
  return island;
}
function machinery(g,k,a,r){
  g.scale.setScalar(r);
  if(k==='building'){settlement(g,true,true,a.color).scale.setScalar(3.8);return;}
  if(k==='station'){haven(g,a.color);return;}
  const hull=a.material==='brushed'?0xb6a9a6:0xe3dfea;
  cylinder(g,.25,.25,1.14,hull);block(g,[2.6,.075,.075],0xafa8bb);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)block(g,[.174,.66,.046],i%2?0x323b6c:0x475984,[s*(.48+.194*i),0,0]);
    cylinder(g,.29,.21,.14,a.color,[0,s*.48,0]);
  }
  mesh(g,new T.SphereGeometry(.38,24,10,0,TAU,0,1.28),matte(a.color),0,.61,0).scale.y=.4;
}

function debris(parent,r,col,belt=true){
  const count=belt?360:98,rnd=random(7),dummy=new T.Object3D();
  const mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1),matte(col),count);
  for(let i=0;i<count;i++){
    const a=rnd()*TAU,dist=r*(belt?1.38+rnd()*.66:1.14+rnd()*.21);
    dummy.position.set(Math.sin(a)*dist,r*(rnd()-.5)*.17,Math.cos(a)*dist);
    dummy.rotation.set(a,rnd()*6,rnd()*2);
    dummy.scale.setScalar(r*(.006+rnd()**3*(belt?.064:.014)));dummy.scale.y*=.6;
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new C(col).multiplyScalar(.4+rnd()));
  }
  parent.add(mesh);
}
function galaxy(parent,r,col,count,seed){
  const rnd=random(seed),pts=[],colors=[],sizes=[];
  const c=new C(col),warm=new C('#ffe2b0');
  for(let i=0;i<count;i++){
    const l=r*Math.pow(rnd(),1.55),a=l*5/r+(i%3)*TAU/3+(rnd()+rnd()-1)*1.3;
    pts.push(l*Math.cos(a),(rnd()-.5)*r*.12,l*Math.sin(a));
    colors.push(...c.clone().lerp(warm,Math.exp(-5*l/r)).multiplyScalar(.25+rnd()*.9).toArray());
    sizes.push(r*(.5+rnd()*5));
  }
  particles(parent,pts,colors,sizes,{opacity:.72});
  haze(parent,r*.79,col,.65);
}
export function environment(scene,grain,low){
  const skyMat=shader(uni({grain,detail:low?3:5,festivalColor:0,density:.75,t:0}),S.sky,{side:T.BackSide,depthWrite:false});
  const dome=mesh(scene,new T.SphereGeometry(550,42,32),skyMat);dome.renderOrder=-10;
  const field=new T.Group();scene.add(field);
  const rnd=random(977),layers=[];
  for(let j=0;j<3;j++){
    const xyz=[],cols=[],size=[],N=[8200,4900,480][j]*(low?.54:1);
    for(let i=0;i<N;i++){
      const d=[260,118,37][j]*(.7+.55*rnd()),v=new V().randomDirection();
      if(j===1)v.set(v.x,v.x*.39+(rnd()+rnd()-1)*.35,v.z).normalize();
      xyz.push(...v.multiplyScalar(d).toArray());
      const c=new C([0xb3c3ff,0xffdfb4,0xf9ecff,0x8cacee][i%4]);
      const bright=rnd()**7;
      cols.push(...c.multiplyScalar(.14+bright*2.1).toArray());size.push(d*(.9+bright*2.8));
    }
    layers.push(particles(field,xyz,cols,size,{opacity:j===2?.3:.78}));
  }
  for(const [x,y,z,r] of [[54,31,-99,13],[-49,-18,-74,7],[-67,18,78,16],[137,-28,38,23]]){
    const group=new T.Group();group.position.set(x,y,z);field.add(group);
    galaxy(group,r,'#aab8ff',low?850:2400,19+x);
    group.rotation.set(.27,.38,-.42);
  }
  const meteor=new T.Group();scene.add(meteor);
  trail(meteor,1.1,'#ffe4b8');
  return (camera,t,settings,quiet=false)=>{
    dome.position.copy(camera.position);
    skyMat.uniforms.festivalColor.value=settings.season==='christmas'?1:0;skyMat.uniforms.t.value=t;skyMat.uniforms.density.value=settings.density*(quiet?.49:1);
    for(const [i,layer] of layers.entries())layer.material.uniforms.opacity.value=(i===2?.3:.78)*(quiet?.59:1);
    field.position.copy(camera.position).multiplyScalar(.58);
    layers[1].rotation.z=Math.sin(t*.008)*.021;
    layers[2].rotation.y=t*.0018;
    const q=(t%29)/3.6;
    meteor.visible=!quiet&&q<1&&!settings.reduce;
    meteor.position.set(-36+q*69,21-20*q,-35);meteor.rotation.z=-.27;
  };
}
function trail(g,r,col){
  const xyz=[],colors=[],sizes=[],rnd=random(43);
  for(let i=0;i<480;i++){
    const l=rnd()**1.7;
    xyz.push(-r*l*8,(rnd()+rnd()-1)*l*r*.53+.6*r*l*l,(rnd()-.5)*l*r*.6);
    colors.push(...new C(col).multiplyScalar(1-l).toArray());sizes.push((1-l)*r*62);
  }
  haze(g,r*1.7,col,2,true);
  particles(g,xyz,colors,sizes);
}
// The local +X and -X limbs face the same sunrise. The orbits are rendered in
// world space, so the ring can pass both in front of and behind the larger body.
const twinClouds=`
  uniform sampler2D grain;
  uniform float t,seed,companion,detail;
  varying vec3 p,n,wp;
  float marble(vec3 q){
    vec3 a=floor(q),b=fract(q);
    b=b*b*(3.-2.*b);
    vec2 st=a.xy+vec2(37.,17.)*a.z+b.xy;
    vec2 pair=texture2D(grain,(st+.5)/256.).rg;
    return mix(pair.x,pair.y,b.z);
  }
  float filaments(vec3 q){
    float v=0.,w=.54;
    for(int i=0;i<5;i++){
      v+=marble(q)*w;
      if(float(i)>=detail)break;
      q=vec3(q.z,.8*q.y+.6*q.x,.8*q.x-.6*q.y)*2.16+2.43;
      w*=.48;
    }
    return v;
  }
  void main(){
    vec3 P=normalize(p),N=normalize(n),eye=normalize(cameraPosition-wp);
    float edge=pow(1.-max(0.,dot(N,eye)),3.4);
    vec3 light=normalize(vec3(1.-2.*companion,.23*companion-.05,.36));
    float sun=dot(light,N);
    float a=filaments(P*3.2+seed);
    float b=filaments(P*8.2+2.7*a+vec3(0.,t*.014,0.));
    float c=filaments(P*22.+a*6.3+b*3.6);
    float v=P.y+.24*a+.087*b+.024*c;
    float band=.50+.20*sin(v*17.)+.11*sin(v*53.)+.07*cos(102.*v)+.22*(c-.4);
    vec3 lilac=mix(vec3(.055,.026,.21),vec3(.78,.42,.98),smoothstep(.24,.84,band));
    vec3 rose=mix(vec3(.34,.064,.11),vec3(1.,.48,.19),smoothstep(.18,.78,a+.64*(b-.44)));
    vec3 surface=mix(lilac,rose,companion);
    float veil=smoothstep(.57,.86,c*.4+b*.6);
    surface=mix(surface,vec3(1.,.86,.67),veil*.69);
    vec3 radiance=surface*(.28+.95*smoothstep(-.44,.94,sun));
    radiance+=vec3(1.12,.49,.28)*pow(max(0.,sun),6.);
    radiance+=edge*mix(vec3(.24,.2,.6),vec3(2.05,1.45,.92),smoothstep(-.5,.82,sun));
    gl_FragColor=vec4(radiance,1.);
  }`;
function doubleWorld(tilt,u,r){
  const worlds=[];
  for(const side of [0,1]){
    const body=new T.Group();tilt.add(body);
    body.position.set((side?.805:-.37)*r,(side?.058:.04)*r,side?.07*r:0);
    const radius=r*(side?.365:.645);
    const world=lod(body,radius,shader({...u,companion:{value:side}},twinClouds));
    worlds.push(world);
    haze(body,radius*1.95,side?'#ffc893':'#ac85fb',.63);
    if(!side){
      const belt=annulus(body,radius*.84,'#ffdfcc',15);
      belt.rotation.x=.37;belt.rotation.z=-.155;
    }
  }
  const dawn=haze(tilt,r*.40,'#ffe4ba',3.5,true);
  dawn.position.set(.353*r,.011*r,.06*r);
  // Only transform the existing meshes. No per-frame textures, lights or allocations.
  return time=>{
    worlds[0].rotation.y=time*.048;
    worlds[1].rotation.y=-time*.071;
    dawn.material.uniforms.strength.value=3.5+.35*Math.sin(time*1.35);
  };
}
export function makeBody(data,grain,low=false){
  const {id,kind:k,style:a}=data;
  const star=['star','comet','signal','wish'].includes(k);
  const group=new T.Group(),tilt=new T.Group(),spin=new T.Group();group.add(tilt);tilt.add(spin);
  tilt.rotation.z=T.MathUtils.degToRad(a.tilt||0);
  const seed=a.seed??hash(id)%127;
  const r=(position[id]?.[3]||(star?(k==='star'?.29:.18):k==='moon'?.39:k==='planet'?.94:.64))*a.size;
  const u=uni({grain,seed,ringed:a.rings?1:0,ringAxis:new V(0,1,0),t:0,illumination:a.lux??1,reflectivity:a.metalness??.05,matte:a.roughness??.74,radiance:a.emissive??0,
    lightHue:new C(a.lamp||'#fff9f1'),surfaceTex:null,useImage:0,detail:low?3:6,tint:new C(a.color),sea:new C(a.sea),air:new C(a.air),
    water:a.water,cloud:a.cloud,power:a.power,aurora:+!!a.polar,kind:Math.max(0,['garden','ice','desert','basalt','gas'].indexOf(a.material)),
    variant:a.material==='pearl'?1:0});
  let clouds,halo,ring,land,flare;
  const satellites=[];
  let ship,friend,updatePair;
  tilt.rotation.x=T.MathUtils.degToRad(a.rotationX||0);tilt.rotation.y=T.MathUtils.degToRad(a.rotationY||0);
  if(data.twin&&id.startsWith('twin:')){
    updatePair=doubleWorld(tilt,u,r);
  }else if(k==='vessel'||k==='ship'){
    ship=vessel(spin,a);ship.hull.scale.setScalar(r*.67);ship.hull.rotation.y=2.51;
  }else if(k==='creature'){
    friend=companion(spin,a);friend.g.scale.setScalar(r);friend.g.rotation.y=Math.PI;
  }else if(star){
    lod(spin,r,shader(u,S.plasma));
    halo=haze(group,r*(a.material==='flare'?6.4:4.8),a.color,a.power*1.7,true);
    if(k!=='star')trail(tilt,r*1.54,a.color);
    const rnd=random(seed),xyz=[],cs=[],ds=[];
    for(let i=0;i<(a.count??(low?66:174));i++){
      const angle=rnd()*TAU,rad=(1.1+rnd()**3*1.1)*r;
      xyz.push(Math.cos(angle)*rad,(rnd()-.5)*1.47*r,Math.sin(angle)*rad);
      cs.push(...new C(a.color).toArray());ds.push(r*(3+rnd()*10));
    }
    particles(spin,xyz,cs,ds,{opacity:.65});
    flare=mesh(spin,new T.TorusGeometry(.24*r,.009*r,6,38,Math.PI),
      new T.MeshBasicMaterial({color:a.color,transparent:true,depthWrite:false}),0,r*.97,0);
  }else if(['station','satellite','building'].includes(k)){
    const craft=new T.Group();spin.add(craft);machinery(craft,k,a,r);
  }else if(k==='nebula'){galaxy(spin,r*2,a.color,1700,seed);}
  else if(k==='belt')debris(tilt,r,a.color);
  else if(k==='ring')ring=annulus(tilt,r,a.color,a.tilt);
  else{
    lod(spin,r,shader(u,S.surface));
    if(a.cloud>.01)clouds=lod(tilt,r*1.012,shader(u,S.clouds,{transparent:true,depthWrite:false}));
    lod(tilt,r*(1+.049*(a.atmosphere??1)),shader(u,S.rim,{side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    if(a.rings){
      ring=annulus(tilt,r,a.air,a.tilt);
      u.ringAxis.value.applyQuaternion(ring.quaternion).applyQuaternion(tilt.quaternion);
    }
    if(a.buildings||a.forest){
      const base=new T.Group();spin.add(base);
      const anchor=new V(-.34,.58,.74).normalize();
      base.position.copy(anchor).multiplyScalar(r*.999);base.quaternion.setFromUnitVectors(new V(0,1,0),anchor);
      land=settlement(base,a.buildings,a.forest,a.color);land.scale.setScalar(r*.37);
    }
    for(let i=0;i<a.moons;i++){
      const moon=sphere(tilt,r*(.096+.018*i),i%2?0x9987ae:0xc3b3a7);
      satellites.push(moon);
    }
  }
  const radius=updatePair?r*1.29:['ring','belt','nebula'].includes(k)?r*2.1:r;
  if(a.lamp&&a.lux>0&&k!=='star')group.add(new T.PointLight(a.lamp,a.lux*r*2.1,r*5));
  return {id,group,tilt,spin,land,r:radius,data,u,star,halo,clouds,satellites,
    update(time,dist){
      u.t.value=time;u.detail.value=dist<r*6?(low?4:6):dist<r*16?4:2;
      spin.rotation.y=a.dayLength?time*TAU/a.dayLength:time*a.spin*.084;
      friend?.animate(time);updatePair?.(time);
      if(clouds)clouds.rotation.y=spin.rotation.y*1.12+time*.009;
      if(ring)ring.rotation.y=time*.007;
      if(land)land.visible=dist<r*14;
      if(halo){
        halo.material.uniforms.strength.value=a.power*(.78+Math.min(1,dist/(r*12))*.58+.045*Math.sin(time*.72+seed));
        flare.material.opacity=Math.pow(Math.max(0,Math.sin(time*.36+seed)),7)*.72;
      }
      satellites.forEach((m,i)=>{
        const f=time*(.084+i*.015)+seed+i*.93;
        m.position.set(Math.cos(f),Math.sin(f)*.2,Math.sin(f)).multiplyScalar(r*((a.rings?2.47:1.55)+i*.34));
      });
    }};
}
