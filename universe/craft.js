import * as T from '../vendor/three/three.module.min.js';
import {group,put,orb,box,rod,hoop,cyl,glass,glow,paint,grain,sign,tau,C,V} from './forms.js';
import {defaultsShip} from './coordinates.js';

// The keel faces -Z. Elliptic cross sections leave a narrow, swept bow and twin nacelles.
function loft(p,sections,m){
  const vs=[],ix=[],uv=[],n=32;
  sections.forEach(([z,w,h,y],i)=>{
    for(let j=0;j<n;j++){
      const a=j*tau/n,u=i*n+j,v=i*n+(j+1)%n;
      vs.push(w*Math.cos(a),y+h*Math.sin(a),z);
      uv.push(j/n,(z+1.55)*.42);
      if(i)ix.push(u-n,v-n,u,v-n,v,u);
    }
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(ix);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return put(p,g,m);
}
export function vessel(parent,style={},engine=false){
  const a={...defaultsShip,...style},hull=group(parent);
  const body=grain(a.color,a.finish==='titanium'?'metal':a.finish==='carbon'?'woven':'stone',2);
  body.roughness=a.roughness??(a.finish==='porcelain'?.46:.65);body.metalness=a.metalness??(a.finish==='titanium'?.54:.12);
  const dark=paint('#22253b',.61,.42),gold=paint('#bd9067',.49,.47);
  const cockpit=paint('#1e344d',.32,.26,{emissive:'#0c2034'}),trim=paint(a.sea,.57,.25),hot=glow(a.air,2);
  loft(hull,[[-1.55,.018,.015,0],[-1.36,.19,.072,.01],[-.65,.4,.16,.012],[.06,.53,.26,0],[.77,.43,.21,-.012],[1.05,.31,.13,0],[1.06,.01,.01,0]],body);
  loft(hull,[[-1.4,.01,.01,-.015],[-.61,.32,.082,-.102],[.41,.48,.121,-.122],[.98,.27,.04,-.11]],dark);
  orb(hull,.306,.16,.57,trim,0,.133,-.44);
  orb(hull,.256,a.cabin==='bubble'?.255:.186,.483,cockpit,0,.18,-.42);
  for(const z of a.cabin==='twin'?[-.63,-.39,-.22]:[-.29]){
    const arch=hoop(hull,.258,.013,gold,0,.177,z,Math.PI);arch.scale.y=a.cabin==='bubble'?1:.72;arch.rotation.x=.23;
  }
  const plumes=[];
  // A recessed stern hatch, small running lights and a dorsal heat exchanger.
  for(const [radius,y,z,mat] of [[.244,.097,1.052,dark],[.211,.081,1.061,gold],[.187,.063,1.073,trim]]){
    orb(hull,radius,y,.033,mat,0,.005,z);
  }
  box(hull,.14,.014,.014,hot,0,.021,1.109,.004);
  for(let i=0;i<6;i++){
    const bar=box(hull,.302-.012*i,.026,.037,i===0?gold:dark,0,.227-i*.011,.411+.077*i,.009);
    bar.rotation.x=.17;
  }
  for(const s of [-1,1]){
    // Swept airfoil with an inset ceramic edge and a support running into the drive.
    const shape=new T.Shape();shape.moveTo(.25,-.68);shape.bezierCurveTo(.77,-.01,1.06,.52,1.55,.84);
    shape.lineTo(1.5,1.07);shape.lineTo(.55,.81);shape.lineTo(.24,.64);shape.closePath();
    const wing=put(hull,new T.ExtrudeGeometry(shape,{depth:.037,bevelThickness:.012,bevelSize:.023,bevelSegments:2,curveSegments:9}),body,0,.011,0);
    wing.rotation.x=Math.PI/2;wing.scale.x=s;
    const inlay=new T.Shape();
    inlay.moveTo(.72,.12);inlay.quadraticCurveTo(.991,.542,1.439,.86);
    inlay.lineTo(1.355,.88);inlay.bezierCurveTo(1.028,.779,.861,.46,.72,.12);
    const ridge=put(hull,new T.ExtrudeGeometry(inlay,{depth:.016,bevelEnabled:false,curveSegments:10}),trim,0,.034,0);
    ridge.rotation.x=Math.PI/2;ridge.scale.x=s;
    rod(hull,[s*.65,0,.14],[s*1.44,.015,.92],.023,gold);
    const fin=box(hull,.082,.055,.63,trim,s*1.35,.045,.83,.018);fin.rotation.y=.72*s;
    if(a.trim==='fin'){
      const tail=box(hull,.042,.32,.39,body,s*.92,.156,.76,.018);tail.rotation.x=.55;tail.rotation.z=-s*.37;
      box(hull,.064,.032,.34,gold,s*.98,.28,.844,.012).rotation.x=.54;
    }
    if(a.trim==='pods')orb(hull,.136,.11,.37,trim,s*1.13,-.012,.57);
    const nacelle=group(hull,.641*s,.018,.39);
    loft(nacelle,[[-.9,.01,.01,0],[-.66,.105,.115,0],[-.21,.177,.19,0],[.4,.18,.18,0],[.66,.144,.144,0]],trim);
    for(const [z,r,m] of [[.1,.182,body],[.43,.179,gold],[.58,.166,dark],[.64,.145,body],[.69,.123,gold]]){
      hoop(nacelle,r,.021,m,0,0,z);
    }
    for(let n=0;n<6;n++)box(nacelle,.057,.016,.022,dark,0,.176,-.205+n*.049,.006);
    // Flared nozzles with a shadowed throat and a recessed ceramic liner.
    const bell=new T.LatheGeometry([[.136,.615],[.147,.646],[.135,.727],[.148,.781],[.139,.808],[.12,.807],[.091,.74],[.079,.676]]
      .map(([r,z])=>new T.Vector2(r,z)),32);
    put(nacelle,bell,dark).rotation.x=Math.PI*.5;
    hoop(nacelle,.138,.008,gold,0,0,.797);
    hoop(nacelle,.096,.009,hot,0,0,.756);
    orb(nacelle,.081,.081,.042,hot,0,0,.698);
    if(engine){
      const jet=orb(nacelle,.09,.09,.44,new T.MeshBasicMaterial({color:a.air,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending}),0,0,.76);
      plumes.push(jet);
    }
    orb(hull,.028,.024,.052,hot,s*1.52,.033,.91);
    rod(hull,[s*.19,.09,-1.13],[s*.33,.142,-.52],.013,gold);
    const strake=box(hull,.086,.054,.57,trim,s*.245,.179,.501,.017);strake.rotation.x=.14;
    rod(hull,[s*.236,.235,.245],[s*.232,.151,.823],.013,gold);
    for(let i=0;i<3;i++)box(hull,.033,.012,.038,hot,s*.244,.199-.008*i,.607+.052*i);
    const finTip=box(hull,.062,.046,.214,dark,1.47*s,.013,.927,.016);finTip.rotation.y=s*.48;
  }
  const badge=sign(hull,a.insignia||'✦',.47,.18,0,.264,.286);badge.rotation.x=-Math.PI/2;
  let jet;
  if(engine){
    const geo=new T.BufferGeometry(),xyz=new Float32Array(360);
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    jet=new T.Points(geo,new T.PointsMaterial({color:a.air,size:.027,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    jet.frustumCulled=false;hull.add(jet);
  }
  return {hull,step(t,thrust){
    if(!jet)return;
    for(const p of plumes){p.scale.z=.065+thrust*(.39+.039*Math.sin(t*18));p.position.z=.68+p.scale.z;}
    const att=jet.geometry.attributes.position;
    for(let i=0;i<att.count;i++){
      const l=(i*.61803+t*1.65)%1,phase=i*14.35;
      att.setXYZ(i,(i%2?1:-1)*.641+Math.sin(phase)*(.05+.16*l),.018+Math.cos(phase)*.093,1.08+l*(.3+thrust*1.75));
    }
    jet.material.opacity=.72*thrust;att.needsUpdate=true;
  }};
}
export function cabin(parent,a){
  const g=group(parent),trim=paint(a.sea||'#71537c',.63,.28),light=glow(a.air||'#9ec9fe',1.3),metal=paint('#302c46',.46,.32);
  const wood=grain('#916858');
  const count=a.cabin==='twin'?2:1;
  const brass=paint('#b89573',.67,.38),panel=paint('#132331',.72,.25);
  const rim=hoop(g,.723,.0043,brass,0,-.22,-1.15,Math.PI);
  rim.scale.y=a.cabin==='bubble'?1.16:.91;
  for(let i=0;i<count;i++){
    const arc=hoop(g,.75-i*.066,.027,i?trim:metal,0,-.22,-1.15,Math.PI);
    arc.scale.y=a.cabin==='bubble'?1.16:.91;
  }
  for(const s of [-1,1]){
    rod(g,[s*.51,-.29,-.86],[s*.82,.28,-1.21],.026,trim);
    const wing=box(g,.69,.134,.28,metal,s*.59,-.321,-.811,.034);wing.rotation.z=s*.14;
    box(g,.55,.01,.05,wood,s*.58,-.238,-.866,.005).rotation.z=s*.14;
    for(let i=0;i<6;i++)box(g,.032,.011,.045,i===2?light:trim,s*(.34+i*.047),-.26+i*.006,-.76);
  }
  box(g,.75,.204,.246,metal,0,-.355,-.84,.035);
  const slant=group(g,0,-.24,-.799);slant.rotation.x=-.4;
  box(slant,.395,.084,.023,metal,0,0,0,.009);
  box(slant,.368,.067,.008,panel,0,0,.013,.003);
  const meters=[];
  for(let n=0;n<15;n++){
    const m=box(slant,.007,.016+(n%5===0?.014:0),.003,n%5===0?brass:light,(n-7)*.021,0,.021);
    meters.push(m);
  }
  g.userData.instrument=speed=>meters.forEach((meter,i)=>{
    meter.material=i<=Math.min(14,Math.floor(speed*.9))?light:trim;
  });
  box(g,.47,.081,.013,trim,0,-.31,-.712,.006);
  sign(g,a.insignia||'✦',.204,.06,0,-.307,-.701);
  for(let i=0;i<6;i++)box(g,.012,.006+i*.003,.007,light,-.19+i*.015,-.31,-.703);
  if(a.decor!=='plain'){
    cyl(g,.036,.03,.047,wood,.284,-.232,-.788,10);
    if(a.decor==='gem')put(g,new T.OctahedronGeometry(.037),light,.284,-.177,-.788);
    else for(let i=-2;i<=2;i++)orb(g,.009,.038,.014,paint(i%2?'#54ac92':'#85c08a'),.284+i*.01,-.184,-.788).rotation.z=-i*.39;
  }
  return g;
}
export function companion(parent,a){
  const g=group(parent),fur=paint(a.color,.82,.015,{emissive:new C(a.color).multiplyScalar(.15)}),mint=glow(a.air,1.15);
  orb(g,.32,.244,.457,fur);orb(g,.235,.1,.31,paint('#ffe8d8'),0,-.1,-.125);
  const joints=[];
  for(const s of [-1,1]){
    orb(g,.055,.079,.046,paint('#131733',.3),s*.139,.066,-.388);
    orb(g,.013,.014,.013,mint,s*.14,.078,-.43);
    const wing=group(g,s*.24,0,0),tip=group(wing,s*.3,.037,.045);joints.push([wing,tip,s]);
    orb(wing,.24,.046,.26,fur,s*.143,0,.023);
    orb(tip,.24,.027,a.pattern==='moth'?.31:.128,fur,.12*s,.02,.04);
    for(let i=0;i<4;i++)orb(tip,.024,.014,.025,mint,s*(.05+i*.055),.048,.012);
    const ear=orb(g,.056,.16,.065,fur,s*.153,.194,.03);ear.rotation.z=-s*.31;
  }
  const tail=group(g,0,0,.36);rod(tail,[0,0,0],[0,.08,.51],.021,fur);
  orb(tail,.056,.055,.081,mint,0,.08,.51);
  if(a.pattern==='lace')hoop(g,.29,.014,mint,0,.32,.08).rotation.x=1.44;
  return {g,animate(t,rest=false){
    for(const [wing,tip,s] of joints){
      wing.rotation.z=s*(rest?-.35:Math.sin(t*3.2)*.47);
      tip.rotation.z=s*(rest?-.42:Math.sin(t*3.2-.78)*.44);
    }
    tail.rotation.y=Math.sin(t*2.1)*.38;g.rotation.x=Math.sin(t*2.5)*.12;
  }};
}
