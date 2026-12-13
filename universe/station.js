import * as T from '../vendor/three/three.module.min.js';
import {group,put,orb,box,rod,hoop,cyl,glass,glow,paint,grain,sign,shade,light,tau,V,instance} from './forms.js';
import {vessel} from './craft.js';
import {environment,grainMap,makeBody} from './objects.js';
import {initial} from './world.js';
import {docked} from './coordinates.js';

export function createStation({scene,cam,low,settings,data,hot,spot,own,texture}){
  const {sky,me,items,exhibit}=data;
  const map=grainMap();own(map);
  const space=environment(scene,map,low);
  const planet=makeBody(initial[0],map,low);
  planet.group.scale.setScalar(4.45);planet.group.position.set(-9,-2.7,-38);scene.add(planet.group);
  const wood=grain('#b8805b','wood',3),timber=grain('#754742','wood',4),wool=grain('#8d7aa6','woven',3);
  const bronze=grain('#bf9169','metal',3),shell=grain('#443e59','metal',4),ink=paint('#1f2034',.76,.26);
  const mint=glow('#82d9ec',1.55),white=glow('#ffdeae',1.5),milk=paint('#eedaca'),pink=paint('#a65975');
  const wall=paint('#4c425c',.86),sage=grain('#799589','woven',2);
  const torus=(p,r,t,m,y)=>{const a=hoop(p,r,t,m,0,y,0);a.rotation.x=Math.PI/2;return a;};
  scene.add(new T.HemisphereLight('#ede6ff','#af8197',1.07));
  const key=new T.DirectionalLight('#ffe5c3',1.98);key.position.set(-6,10,-9);scene.add(key);
  if(!low){
    key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.028;
    Object.assign(key.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:36});key.shadow.camera.updateProjectionMatrix();
  }
  light(scene,0xffc58c,52,0,4.3,0,13);light(scene,0xc7abff,38,6,3,5,12);
  light(scene,0xffc481,38,-6,2.75,4,12);
  const decks=group(scene);
  cyl(decks,13.7,13.85,.38,ink,0,-.215,0,72);
  const floor=paint('#666078',.63,.27);
  cyl(decks,12.7,13,.14,floor,0,-.07,0,96);
  for(const r of [3.07,3.24,6.9,7.04,10.91,12.54])torus(decks,r,.022,r===7.04?white:bronze,.009);
  for(let i=0;i<36;i++){
    const beam=group(decks);beam.rotation.y=i*tau/36;
    box(beam,.016,.009,9.44,shell,0,.008,7.94);
    if(i%3===0)box(beam,.065,.01,.67,white,0,.012,5.48);
  }
  const glazing=glass(0xa4b2d0,.085),skylight=glass(0x73658f,.12);
  for(let i=-10;i<10;i++){
    const frame=group(scene),angle=i*tau/20;frame.rotation.y=angle;
    const open=Math.abs(i)<4;
    const sill=group(frame,0,0,-12.75);
    box(sill,4.1,.57,.55,wall,0,.27,0,.063);
    box(sill,4.12,.099,.7,wood,0,.61,.036,.028);
    box(sill,3.8,.035,.028,white,0,.42,.294);
    box(sill,4.07,5.42,.096,open?glazing:wall,0,3.24,-.25);
    box(sill,4.19,.99,.93,ink,0,5.64,0,.08);
    box(sill,4.11,.072,.11,white,0,5.17,.46,.019);
    if(!open){
      box(sill,3.64,3.84,.14,shell,0,2.92,-.056,.087);
      for(let j=-3;j<=3;j++)box(sill,.037,3.41,.045,wood,j*.48,2.96,.049);
    }
    const rib=group(scene);rib.rotation.y=angle+Math.PI/20;
    const path=[[0,.06,-12.02],[0,.74,-12.53],[0,4.27,-12.53],[0,5.68,-11.64],[0,6.39,-9.77],[0,6.86,-6.23],[0,6.88,-3.03]];
    for(let j=1;j<path.length;j++){
      rod(rib,path[j-1],path[j],.124,shell,8);
      const edge=q=>[.057,q[1]-.045,q[2]+.079];
      rod(rib,edge(path[j-1]),edge(path[j]),.038,j===4?white:bronze,8);
    }
  }
  cyl(scene,12.65,12.72,.18,shell,0,6.99,0,64);
  for(const [r,y,t,m] of [[3.04,6.72,.22,ink],[3.13,6.53,.058,white],[7.12,6.48,.085,bronze],[11.18,5.73,.066,white],[1.5,4.7,.038,white],[1.58,4.79,.078,bronze]])torus(scene,r,t,m,y);
  cyl(scene,1.48,1.52,.04,skylight,0,4.77,0);
  function radial(angle,r){
    const mount=group(scene);mount.rotation.y=angle;return group(mount,0,0,-r);
  }
  function plant(p,x,z){
    const g=group(p,x,0,z);cyl(g,.31,.236,.51,milk,0,.255,0);cyl(g,.29,.29,.018,timber,0,.52,0);
    for(let i=0;i<12;i++){
      const leaf=group(g);leaf.rotation.y=i*2.399;
      orb(leaf,.115,.43,.047,i%2?sage:paint('#43736b'),0,.85+i%5*.079,.17,10).rotation.x=.36+i%3*.21;
    }
  }
  function seat(p,x,z){
    const g=group(p,x,0,z);
    shade(g,0,.022,0,4.8,2);box(g,3.24,.3,1.08,timber,0,.26,0,.11);
    box(g,3.33,.71,.3,wool,0,.75,-.409,.14).rotation.x=-.14;
    for(const s of [-1,1]){
      box(g,1.38,.236,.81,wool,.701*s,.514,.079,.1);
      box(g,.26,.59,1.09,wood,s*1.527,.537,.01,.1);
      box(g,.52,.48,.24,s>0?sage:pink,s*1.056,.845,-.097,.112).rotation.z=s*.23;
    }
  }
  function control(p,x,z,label,act,id=''){
    const desk=group(p,x,.06,z);box(desk,1.43,.71,.65,ink,0,.36,0,.117);
    box(desk,1.65,.075,.85,wood,0,.736,0,.03);
    const front=group(desk,0,1.021,-.07);front.rotation.x=-.34;
    box(front,1.19,.58,.1,shell,0,0,0,.04);box(front,1.08,.47,.014,ink,0,0,.056);
    sign(front,label,1,.22,0,.033,.066);
    for(let i=0;i<10;i++)box(front,.045,.021,.01,i<5?mint:bronze,-.354+i*.077,-.136,.066);
    hot(front,label,act,id,[0,.48,0]);
  }
  const bodies=[],fleet=[];
  function zone(name,angle,action,n){
    const p=radial(angle,12.19);
    box(p,3.84,.76,.175,ink,0,3.59,.11,.076);sign(p,'0'+n+'    /    '+name,2.83,.56,0,3.6,.209);
    for(const s of [-1,1]){box(p,.05,2.48,.09,bronze,1.75*s,1.88,.08);box(p,.034,1.68,.06,white,1.66*s,1.73,.131);}
    spot(name,p,[0,1.58,5.9],[0,1.84,0]);
    if(action)control(p,0,1.28,name,action);
    return p;
  }
  function artwork(p,doc,i){
    const mount=group(p,0,1.98,.39);
    const trim=paint(exhibit?.style.color||'#cc956a',.6,.16);
    box(mount,2.76,1.87,.11,trim,0,0,0,.042);
    const f=box(mount,2.56,1.68,.04,ink,0,0,.065);
    if(doc){
      const medal=orb(mount,.453,.453,.14,paint(doc.style.color||'#b384ef',.54),0,.01,.12);
      const rim=hoop(mount,.63,.011,white,0,.01,.123);
      texture(doc,tex=>{
        medal.visible=rim.visible=false;f.material=new T.MeshBasicMaterial({map:tex});
        const ratio=tex.image.width/tex.image.height/(2.56/1.68);
        f.scale.set(Math.min(1,ratio),Math.min(1,1/ratio),1);
      });
      sign(mount,doc.name,2.76,.32,0,-1.158,.137);
      hot(mount,doc.name,'open',doc.id,[0,.36,.21]);
    }
  }
  if(exhibit){
    const theme=glow(exhibit.style.color,.92);
    torus(scene,5.8,.054,theme,.047);
    data.shows.forEach((doc,i)=>{
      const rows=data.shows.length,arc=exhibit.style.layout==='arc';
      const mount=arc?radial(tau*(i%16)/Math.min(rows,16),10.6-3.55*Math.floor(i/16)):
        group(scene,(i%6-2.5)*3.14,0,-8.21+Math.floor(i/6)*3.31);
      box(mount,2.98,3.47,.22,wall,0,1.75,.013,.084);
      box(mount,2.72,.029,.23,theme,0,3.29,.122);
      artwork(mount,doc,i);spot(doc.name,mount,[0,1.65,3.13],[0,1.85,.01]);
    });
  }else{
    const desk=group(scene);spot('The Atrium',desk,[0,1.81,5.52],[0,1.5,0]);
    shade(desk,0,.026,0,5.9,5.9);
    cyl(desk,1.55,1.66,.13,ink,0,.08,0,72);
    torus(desk,1.57,.013,white,.144);
    cyl(desk,1.07,1.48,.52,shell,0,.4,0,72);
    const ribs=Array.from({length:64},(_,i)=>{
      const q=tau*i/64;
      return [1.15*Math.sin(q),.66,1.15*Math.cos(q),.045,.16,.18,q];
    });
    instance(desk,new T.BoxGeometry(),bronze,ribs);
    for(const [r,y,m] of [[1.48,.17,bronze],[1.4,.26,ink],[1.26,.43,bronze],[1.13,.588,mint],[1.46,.737,bronze]])torus(desk,r,.017,m,y);
    cyl(desk,1.55,1.48,.127,wood,0,.79,0,48);
    torus(desk,1.51,.023,white,.854);cyl(desk,1.36,1.36,.02,ink,0,.866,0,64);
    for(let i=1;i<5;i++)torus(desk,i*.29,.007,i===3?mint:bronze,.895);
    const ticks=Array.from({length:72},(_,i)=>{
      const q=tau*i/72;
      return [1.244*Math.sin(q),.887,1.244*Math.cos(q),.012,.006,i%6?.081:.164,q];
    });
    instance(desk,new T.BoxGeometry(),white,ticks);
    const haze=new T.MeshBasicMaterial({color:'#8fcfff',transparent:true,opacity:.106,blending:T.AdditiveBlending,depthWrite:false});
    cyl(desk,.28,.071,.75,haze,0,1.26,0,26);
    for(const [r,h] of [[.85,1.28],[1.36,1.49]]){
      const orbit=torus(desk,r,.005,glow('#9073bd',1.38),h);orbit.rotation.x+=.17;orbit.rotation.y=.21;
    }
    const major=data.bodies.filter(o=>!['signal','comet','wish'].includes(o.kind)).slice(0,24);
    major.forEach((o,i)=>{
      const phi=i*2.39,r=i?.42+i/major.length*.92:0,b=i?.09:.197;
      const hue=o.style.color||'#b5a7fc';
      const mat=paint(hue,.68,.04,{emissive:hue,emissiveIntensity:.26});
      const p=orb(desk,b,b,b,mat,Math.sin(phi)*r,1.39+Math.cos(phi*2.5)*.274,Math.cos(phi)*r);
      const y=p.position.y-.886;
      cyl(desk,.008,.023,y,haze,p.position.x,.886+y*.5,p.position.z,6);
      if(o.style.rings||!i){
        const ring=hoop(p,b*1.55,.009,i?white:mint);ring.rotation.x=1.33;ring.rotation.y=.34;
      }
      bodies.push([p,p.position.y]);hot(p,o.name,'locate',o.id,[0,.21,0],1.9);
    });
    hot(desk,'展开全息星图','map','',[0,2.34,0]);
    const observatory=radial(0,11.7);spot('Skydeck',observatory,[0,1.56,4.1],[-2,2.42,0]);control(observatory,2.67,.18,'宇宙摄影','photo');
    plant(observatory,-3.35,.34);
    const archive=zone('The Archive',Math.PI*.5,'archive',3);
    for(const s of [-1,1]){
      const p=group(archive,2.72*s,0,.6);box(p,1.76,2.86,.32,timber,0,1.51,0);
      for(let j=0;j<4;j++){
        box(p,1.78,.062,.5,wood,0,.563+j*.56,.113);
        for(let k=0;k<8;k++)box(p,.14,.36+.08*Math.sin(k+j),.281,[sage,pink,milk,wool][(j+k)%4],-.68+.18*k,.821+j*.56,.21);
      }
    }
    for(const [i,o] of data.shows.slice(0,2).entries())artwork(radial(Math.PI*.5+(i?1:-1)*.61,11.99),o,i);
    const comm=zone('Relay',-Math.PI*.51,'mail',4);
    for(const s of [-1,1]){
      const g=group(comm,2.66*s,1.92,.528);hoop(g,1.007,.067,bronze);hoop(g,.87,.015,mint);
      for(let i=0;i<9;i++)box(g,.047,.11+.48*Math.abs(Math.sin(i*.63)),.05,mint,(i-4)*.145,0,0);
    }
    const hangar=zone('Hangar',Math.PI,'hangar',5);
    for(const [i,id] of ['lynn','david'].entries()){
      const ship=items.find(v=>v.kind==='vessel'&&v.author===id)||docked(id);
      const p=group(hangar,i?3.1:-3.1,0,2.01);cyl(p,1.83,2,.225,shell,0,.111,0,48);torus(p,1.82,.025,mint,.235);
      const craft=vessel(p,ship.style);craft.hull.position.y=1.08;craft.hull.rotation.y=2.44+i*.9;
      fleet.push(craft);hot(p,ship.name,'hangar','',[0,1.88,0]);
    }
    const rest=zone('The Lounge',-2.21,'lounge',6);seat(rest,-.081,.65);
    spot('Window Seat',rest,[-.24,1.21,.96],[-5.7,1.7,17],true);
    hot(rest,'坐下看星空','restSeat','',[0,1.3,.83],4.2);
    for(const j of [-1,1])plant(rest,j*2.36,.82);
    orb(rest,.13,.16,.13,mint,-.39,.949,1.28);
    if(sky==='christmas'){
      const tree=group(rest,1.86,0,2.37);
      for(let i=0;i<4;i++)cyl(tree,.02,.92-i*.154,1.55,paint('#356558'),0,1.12+i*.487,0,18);
      for(let i=0;i<48;i++)orb(tree,.047,.047,.047,i%2?white:pink,Math.sin(i*2.4)*(.77-i*.012),.61+i*.046,Math.cos(i*2.4)*(.77-i*.012),8);
      put(tree,new T.OctahedronGeometry(.17),white,0,3.31,0);
    }
  }
  const passer=vessel(scene,{color:'#ceb9ea'},true);passer.hull.rotation.y=-1.13;
  return {limit:12,eye:1.66,block:exhibit?0:1.83,update(t,dt){
    planet.update(t,28);space(cam,t,settings);
    passer.hull.position.set(Math.sin(t*.057)*17,3.47+Math.sin(.216*t),-18.3);passer.step(t,.57);
    for(const [p,y] of bodies)p.position.y=y+.059*Math.sin(t*1.2+p.id);
    fleet.forEach((o,i)=>o.hull.position.y=1.08+.061*Math.sin(t+i));
  }};
}
