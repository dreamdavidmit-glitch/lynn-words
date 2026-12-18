import * as THREE from './vendor/three/three.module.min.js';

const tau=Math.PI*2;
const V=(...xyz)=>new THREE.Vector3(...xyz);
const polar=(r,a,y)=>[r*Math.sin(a),y,r*Math.cos(a)];

// One draw per shape/finish, including the multi-coloured parts of the train.
function workshop(host,mat){
  const buckets=new Map(),pose=new THREE.Object3D();
  function part(shape,colour,position,scale,rotation=[0,0,0]){
    if(!buckets.has(shape))buckets.set(shape,[]);
    pose.position.fromArray(position);
    pose.scale.fromArray(scale);
    pose.rotation.set(...rotation);
    pose.updateMatrix();
    buckets.get(shape).push([pose.matrix.clone(),new THREE.Color(colour)]);
  }
  function finish(){
    const batches=[];
    for(const [shape,parts] of buckets){
      const batch=new THREE.InstancedMesh(shape,mat,parts.length);
      parts.forEach(([matrix,c],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,c);});
      batch.receiveShadow=batch.castShadow=true;
      host.add(batch);batches.push(batch);
    }
    buckets.clear();
    return batches;
  }
  return {part,finish};
}

// A strip with a changing normal, pinched at the knot and curled at each end.
function loopGeometry(sign){
  const path=new THREE.CatmullRomCurve3([[0,0,0],[.22,.23,0],[.78,.67,.04],[1,.47,.06],[.82,.14,.03],[.35,.06,0],[0,.1,0]].map(([x,y,z])=>V(x*sign,y,z)));
  const p=[],idx=[];
  for(let i=0;i<=20;i++){
    const t=i/20,q=path.getPoint(t),w=.08+.12*Math.sin(t*Math.PI);
    for(const side of [-1,1])p.push(q.x,q.y+side*w*.36*Math.cos(t*tau),q.z+side*w);
    const k=i*2;
    if(i)idx.push(k-2,k-1,k,k,k-1,k+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}

function foldedStar(){
  const p=[],colors=[];
  const point=(i)=>{const a=i*Math.PI/8,r=i%2?.31:i%4?.67:1;return [r*Math.cos(a),r*Math.sin(a),0];};
  for(const face of [1,-1])for(let i=0;i<16;i++){
    p.push(0,0,face*.34,...point(i),...point(i+face));
    const col=new THREE.Color(i%2?0xffd572:0xd8862a);
    for(let j=0;j<3;j++)colors.push(col.r,col.g,col.b);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  return geo;
}

export function dressFir(group,{material,addMesh,canvasTexture},bulb,david){
  const gold=0xffcc73,cream=0xffe6bc,red=david?0x235184:0xa61931,green=0x155846;
  const cube=new THREE.BoxGeometry(),ball=new THREE.SphereGeometry(1,14,10);
  const pin=new THREE.CylinderGeometry(1,1,1,10);
  const ring=new THREE.TorusGeometry(1,.055,5,24);
  const velvet=material(0xffffff,{roughness:.63,side:THREE.DoubleSide});
  const bright=material(0xffffff,{metalness:.45,roughness:.22});
  const cloth=workshop(group,velvet),ornaments=workshop(group,bright);
  const loops=[loopGeometry(-1),loopGeometry(1)];
  const lightPositions=[],wire=[];
  const lights=workshop(group,bulb);
  const point=t=>{
    const a=t*tau*5.15+.42;
    return polar(.958*(1-t)**.82+.047,a,.58+t*1.82+.046*Math.sin(a*3));
  };
  for(let i=0;i<=300;i++){
    const p=point(i/300);wire.push(V(...p));
    if(i%4===0){
      lights.part(ball,0xffffff,p,[.019,.023,.019]);lightPositions.push(...p);
    }
  }
  addMesh(group,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire),255,.004,5,false),material(0x675129));
  for(let i=0;i<38;i++){
    const t=(i+.5)/38,a=t*tau*5.15+.42,[x,y,z]=point(t);
    const r=(.059+.025*(i%3===0))*(1-.27*t);
    const drop=.032+.028*(i%2),cy=y-drop-r;
    ornaments.part(pin,gold,[x,y-drop*.5,z],[.002,drop,.002]);
    ornaments.part(pin,gold,[x,cy+r,z],[.015,.024,.015]);
    const tone=[red,cream,gold,red,0xc58bb4,gold][i%6];
    ornaments.part(ball,tone,[x,cy,z],[r,r,r]);
    if(i%3===0){
      for(const dy of [-.18,.18])ornaments.part(ring,gold,[x,cy+r*dy,z],[r,r,r],[Math.PI/2,0,0]);
    }
    if(i%4===1 && t+.034<1){
      const [px,py,pz]=point(t+.034),angle=a+.034*tau*5.15;
      for(const loop of loops)cloth.part(loop,red,[px,py,pz],[.111,.111,.111],[0,angle,0]);
      for(const side of [-1,1]){
        cloth.part(cube,red,[px+side*.04*Math.cos(angle),py-.048,pz-side*.04*Math.sin(angle)],[.042,.13,.011],[0,angle,side*.43]);
      }
      ornaments.part(ball,gold,[px,py,pz],[.023,.023,.023]);
    }
  }
  // Gold hoops and a fluted wooden collar conceal the base of the trunk.
  for(let i=0;i<36;i++){
    const a=i*tau/36;
    cloth.part(cube,i%2?0x723824:0x84422c,polar(.289,a,.184),[.048,.34,.019],[.193,a,0]);
  }
  for(const y of [.065,.306,.349]){
    const r=.264+.19*y;
    ornaments.part(ring,gold,[0,y,0],[r,r,.18],[Math.PI/2,0,0]);
  }
  cloth.part(pin,0x302221,[0,.362,0],[.30,.008,.30]);
  const starMat=material(0xffffff,{metalness:.48,roughness:.28,emissive:0xff8f21,emissiveIntensity:.35});
  starMat.vertexColors=true;
  const angle=david?-1.55:2.76;
  const topper=addMesh(group,foldedStar(),starMat,[0,2.56,0],[0,angle,0],[.24,.24,.24]);
  ornaments.part(pin,gold,[0,2.41,0],[.012,.29,.012]);
  for(const dir of [1,-1]){
    const p=polar(.081*dir,angle,2.56);
    lights.part(ball,0xffffff,p,[.037,.037,.037]);lightPositions.push(...p);
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8,r=i%2?.163:.239;
    const p=[r*Math.cos(a)*Math.cos(angle),2.56+r*Math.sin(a),-r*Math.cos(a)*Math.sin(angle)];
    lights.part(ball,0xffffff,p,[.012,.012,.012]);lightPositions.push(...p);
  }
  // Separate lids, wrapping bands, double-sided bows, and folded tails.
  for(const [x,z,w,h,c,ribbon,a] of [
    [.52,-.46,.37,.30,red,gold,-.23],[-.43,-.59,.31,.24,cream,red,.32],
    [.04,-.76,.265,.17,green,gold,-.12],[.71,-.09,.24,.155,cream,red,.19],
    [-.66,-.18,.29,.28,green,cream,.5],[.02,.64,.39,.26,red,cream,-.6]
  ]){
    const base=.045,top=base+h,rot=[0,a,0],d=w*.83;
    cloth.part(cube,c,[x,base+h/2,z],[w,h,d],rot);
    cloth.part(cube,c,[x,top-.024,z],[w+.018,.048,d+.018],rot);
    cloth.part(cube,ribbon,[x,base+h/2,z],[w*.14,h+.005,d+.021],rot);
    cloth.part(cube,ribbon,[x,base+h/2,z],[w+.021,h+.006,w*.14],rot);
    const u=w*.29;
    for(const loop of loops)cloth.part(loop,ribbon,[x,top+.005,z],[u,u,u],rot);
    for(const side of [-1,1])cloth.part(cube,ribbon,[x+side*u*.47,top+.007,z-u*.54],[u*.38,.005,u*1.33],[0,a-side*.55,0]);
    ornaments.part(ball,gold,[x,top+.022,z],[.025,.022,.023]);
  }
  ornaments.finish();cloth.finish();
  const bulbs=lights.finish();bulbs[0].castShadow=false;
  const map=lightMap(canvasTexture);
  const points=new THREE.BufferGeometry();
  points.setAttribute('position',new THREE.Float32BufferAttribute(lightPositions,3));
  const halo=new THREE.Points(points,new THREE.PointsMaterial({size:.24,map,color:0xffdf94,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));
  group.add(halo);
  return {topper,bulbs,halo};
}

// A clockwork locomotive with two coaches on a circular brass track.
export function alpineExpress(group,{material,addMesh,canvasTexture},bulb,david){
  const radius=1.075,gauge=.125,wheel=.042;
  const black=0x231e2a,brass=0xe7a643,cream=0xffdfaa,green=0x14644e,red=david?0x224f81:0xad1930;
  const paint=material(0xffffff,{metalness:.19,roughness:.41});
  const railMat=material(0xbd8d4b,{metalness:.62,roughness:.32});
  const cube=new THREE.BoxGeometry(),cyl=new THREE.CylinderGeometry(1,1,1,14);
  const shadowMap=canvasTexture(64,64,(ctx)=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(0,0,0,.84)');g.addColorStop(.62,'rgba(0,0,0,.54)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  });
  const shadow=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  const underlay=addMesh(group,new THREE.PlaneGeometry(2.65,2.65),shadow,[0,.004,0],[-Math.PI/2,0,0]);
  underlay.castShadow=false;
  const track=workshop(group,paint);
  for(let i=0;i<72;i++){
    const angle=i*tau/72;
    track.part(cube,0x513228,polar(radius,angle,.017),[.045,.026,.214],[0,angle,0]);
  }
  track.finish();
  for(const sign of [-1,1]){
    addMesh(group,new THREE.TorusGeometry(radius+sign*gauge/2,.009,6,100),railMat,[0,.036,0],[Math.PI/2,0,0]);
  }
  const train=new THREE.Group();train.name='alpine-express';group.add(train);
  const body=workshop(train,paint),lamps=workshop(train,bulb);
  // Transform each component from the tangent frame of its carriage into the rotating assembly.
  const base=new THREE.Matrix4(),q=new THREE.Quaternion(),euler=new THREE.Euler();
  const part=(shape,color,x,y,z,w,h,d,rz=0,rx=0,shop=body)=>{
    const p=V(x,y,radius+z).applyMatrix4(base);
    const turn=new THREE.Quaternion().setFromEuler(euler.set(rx,0,rz));
    euler.setFromQuaternion(turn.premultiply(q));
    shop.part(shape,color,p.toArray(),[w,h,d],[euler.x,euler.y,euler.z]);
  };
  const rods=new THREE.Group();train.add(rods);
  for(let i=0;i<3;i++){
    base.makeRotationY(-i*.402);q.setFromRotationMatrix(base);
    const color=i===1?green:red;
    const contact=addMesh(train,new THREE.PlaneGeometry(.61,.34),shadow,
      polar(radius,-i*.402,.007),[-Math.PI/2,0,-i*.402]);
    contact.castShadow=false;
    part(cube,black,0,.128,0,.37,.037,.172);
    part(cube,brass,0,.153,0,.36,.014,.18);
    if(i!==2)part(cube,brass,-.21,.11,0,.09,.018,.023);
    for(const side of [-1,1]){
      for(const x of (i?[-.115,.115]:[-.114,0,.114])){
        part(cyl,black,x,.087,side*.063,wheel,.032,wheel,0,Math.PI/2);
        part(cyl,red,x,.087,side*.082,.033,.009,.033,0,Math.PI/2);
        part(cyl,brass,x,.087,side*.089,.012,.009,.012,0,Math.PI/2);
      }
      if(!i){
        addMesh(rods,cube,railMat,[0,.087,side*.096+radius],[0,0,0],[.24,.011,.009]);
        for(const x of [-.114,0,.114])addMesh(rods,cyl,railMat,[x,.087,side*.097+radius],[Math.PI/2,0,0],[.008,.018,.008]);
      }
    }
    if(!i){
      part(cyl,green,.065,.221,0,.072,.227,.072,Math.PI/2);
      for(const x of [-.02,.061,.157])part(cyl,brass,x,.221,0,.076,.013,.076,Math.PI/2);
      part(cyl,black,.181,.221,0,.067,.018,.067,Math.PI/2);
      part(cyl,brass,.193,.228,0,.034,.021,.034,Math.PI/2);
      part(cyl,cream,.205,.228,0,.024,.008,.024,Math.PI/2,0,lamps);
      part(cyl,black,.116,.324,0,.031,.095,.031);
      part(cyl,brass,.116,.372,0,.043,.019,.043);
      part(cyl,black,.116,.382,0,.032,.004,.032);
      part(cyl,brass,.008,.304,0,.026,.04,.026);
      part(cube,red,-.116,.24,0,.14,.163,.167);
      for(const side of [-1,1])part(cube,cream,-.115,.274,side*.086,.082,.071,.004,0,0,lamps);
      // Cab eaves, brass handrails and a slotted red pilot.
      part(cube,brass,-.116,.32,0,.175,.008,.20);
      part(cube,black,-.116,.331,0,.179,.018,.209);
      part(cube,green,-.116,.344,0,.163,.012,.155);
      for(const side of [-1,1]){
        part(cube,brass,-.115,.274,side*.084,.095,.082,.002);
        part(cube,brass,-.115,.274,side*.089,.005,.072,.005);
        part(cube,brass,.066,.212,side*.079,.215,.006,.006);
        for(const x of [.002,.133])part(cyl,brass,x,.195,side*.079,.004,.04,.004);
      }
      for(let n=-3;n<=3;n++){
        part(cube,red,.201,.084,n*.028,.016,.067,.011,.34);
      }
      part(cube,red,.187,.121,0,.039,.046,.201);
    }else{
      part(cube,color,0,.218,0,.336,.123,.17);
      for(const side of [-1,1]){
        for(let j=-2;j<=2;j++)part(cube,cream,j*.062,.232,side*.087,.044,.056,.004,0,0,lamps);
        part(cube,brass,0,.189,side*.087,.334,.008,.005);
      }
      part(cube,brass,0,.276,0,.361,.008,.192);
      part(cube,black,0,.286,0,.359,.017,.193);
      for(const side of [-1,1]){
        for(let j=-2;j<=2;j++){
          part(cube,brass,j*.062,.232,side*.085,.052,.065,.002);
          part(cube,black,j*.062,.241,side*.09,.044,.004,.004);
        }
      }
      part(cube,cream,0,.302,0,.302,.014,.126);
      for(const x of [-.09,.09])part(cyl,brass,x,.313,0,.013,.014,.013);
    }
  }
  body.finish();lamps.finish();
  // The room caches static shadows. Only the moving contact patches follow the train.
  train.traverse(node=>{if(node.isMesh)node.castShadow=false;});
  rods.position.x=.017;
  const start=david?-1.12:3.14;
  train.rotation.y=start;
  let clock=0,previous=0;
  return {resize(){},update(time){
    const dt=Math.max(0,Math.min(.12,time-previous));previous=time;
    if(!bulb.emissiveIntensity)return;
    clock=(clock+dt)%34;
    // Smooth departure and arrival, with an eight-second station stop.
    const t=Math.max(0,clock-8)/26;
    const angle=tau*t-Math.sin(t*tau);
    train.rotation.y=start+angle;
    const crank=angle*Math.round(radius/wheel);
    rods.position.set(.017*Math.cos(crank),-.017*Math.sin(crank),0);
  }};
}

// Turned brass bells suspended between the stockings and the open view.
export function ringBells(garland,{material},bulb,david){
  const bronze=workshop(garland,material(0xffffff,{metalness:.5,roughness:.26,side:THREE.DoubleSide}));
  const bell=new THREE.LatheGeometry([[.002,.068],[.024,.066],[.046,.052],[.054,.024],
    [.059,-.014],[.07,-.043],[.085,-.053],[.085,-.061],[.076,-.063],[.062,-.055],
    [.045,-.015],[.04,.028],[.019,.052],[.002,.055]].map(p=>new THREE.Vector2(...p)),20);
  const ball=new THREE.SphereGeometry(1,12,8),cord=new THREE.CylinderGeometry(1,1,1,6);
  const loops=[loopGeometry(-1),loopGeometry(1)],gold=0xffc761;
  const bows=workshop(garland,material(david?0x315887:0xb21b30,{side:THREE.DoubleSide,roughness:.48}));
  const lit=workshop(garland,bulb);
  for(const [x,drop] of [[-6.12,.18],[-3.43,.38],[-2.75,.15],[-.93,.24]]){
    const top=3.08-.28*Math.abs(Math.sin(2*Math.PI*(x+6.8)/6.8));
    const y=top-drop;
    bronze.part(cord,gold,[x,top-drop/2,-.145],[.004,drop,.004]);
    for(const sign of [-1,1]){
      bronze.part(bell,gold,[x+sign*.076,y-.086,-.145],[1,1,1],[.18,0,sign*.38]);
      bronze.part(ball,0xad5825,[x+sign*.101,y-.15,-.16],[.022,.024,.022]);
    }
    for(const loop of loops)bows.part(loop,0xffffff,[x,y,-.175],[.14,.15,.16]);
    lit.part(ball,0xffffff,[x,y,-.19],[.019,.019,.019]);
  }
  bronze.finish();bows.finish();
  return lit.finish();
}

// Ten scallops follow the existing post spacing, tucked under the snowy rail.
export function balconyLights(room,right,z,canvasTexture){
  const wire=[],centres=[],socket=new THREE.Matrix4();
  const caps=new THREE.InstancedMesh(new THREE.CylinderGeometry(.013,.016,.033,8),
    new THREE.MeshStandardMaterial({color:0x745239,roughness:.52,metalness:.32}),60);
  const glass=new THREE.InstancedMesh(new THREE.SphereGeometry(.021,12,8),
    new THREE.MeshBasicMaterial({color:0xffe2a8}),60);
  for(let i=0;i<=120;i++){
    const x=right*(i/60-1),t=i%12/12;
    const y=.925-.69*t*(1-t);
    wire.push(V(x,y,z-.06));
    if(i%2===0)continue;
    const n=(i-1)/2;
    caps.setMatrixAt(n,socket.makeTranslation(x,y-.015,z-.06));
    glass.setMatrixAt(n,socket.makeScale(1,1.44,1).setPosition(x,y-.054,z-.06));
    glass.setColorAt(n,new THREE.Color(n%3===0?0xffcb93:0xfff9ed));
    centres.push(x,y-.054,z-.06);
  }
  const cord=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire),180,.006,5,false),
    new THREE.MeshStandardMaterial({color:0x2a3835,roughness:.91}));
  const dots=new THREE.BufferGeometry();
  dots.setAttribute('position',new THREE.Float32BufferAttribute(centres,3));
  const glow=new THREE.Points(dots,new THREE.PointsMaterial({size:.32,map:lightMap(canvasTexture),
    color:0xffcb81,opacity:.58,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  room.add(cord,caps,glass,glow);
}

function lightMap(canvasTexture){
  return canvasTexture(64,64,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fffce1');g.addColorStop(.17,'rgba(255,208,106,.8)');g.addColorStop(.48,'rgba(255,156,54,.26)');g.addColorStop(1,'rgba(255,143,50,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
}

// The shelf and balcony corner sit outside the walkable strip of the suite.
// All small parts share a handful of instanced batches, including the window panes.
export function winterVillage(parent,material,windowBulb,david){
  const scene=new THREE.Group();
  scene.name='christmas-village';
  parent.add(scene);
  const matte=workshop(scene,material(0xffffff,{roughness:.87}));
  const lights=workshop(scene,windowBulb);
  const cube=new THREE.BoxGeometry(),ball=new THREE.SphereGeometry(1,20,14);
  const cone=new THREE.ConeGeometry(1,1,16),post=new THREE.CylinderGeometry(1,1,1,16);
  const side=david?1:-1, snow=0xfff7ee,coal=0x261c28,pine=0x154339;
  const wool=david?0x214e81:0xb32944,gold=0xe2ad61;
  const block=(c,x,y,z,w,h,d,rz=0)=>matte.part(cube,c,[x,y,z],[w,h,d],[0,0,rz]);
  const bead=(c,x,y,z,r,h=r,d=r)=>matte.part(ball,c,[x,y,z],[r,h,d]);
  // Bracketed walnut shelf. Local X is the depth of the building, local Z runs along the street.
  const shelf=1.55,wood=0x794632;
  block(wood,side*6.69,shelf-.036,1.96,.36,.062,3.48);
  block(gold,side*6.506,shelf-.029,1.96,.01,.009,3.46);
  for(const z of [.55,1.96,3.37]){
    block(wood,side*6.83,shelf-.19,z,.06,.26,.062);
    block(wood,side*6.715,shelf-.17,z,.044,.345,.045,side*.79);
  }
  bead(snow,side*6.68,shelf,1.96,.167,.036,1.73);
  const roof=new THREE.Shape();
  roof.moveTo(-.5,0);roof.lineTo(.5,0);roof.lineTo(0,1);roof.closePath();
  const gable=new THREE.ExtrudeGeometry(roof,{depth:1,bevelEnabled:false});
  gable.translate(0,0,-.5);gable.rotateY(Math.PI/2);
  const palette=[wool,0xe1ac65,pine,0xab493c,0xe9c18d];
  for(const [i,z] of [.66,1.29,1.96,2.56,3.25].entries()){
    const height=[.33,.45,.54,.32,.41][i],w=i===2?.43:.37,x=side*6.69,y=shelf+.018;
    const colour=palette[i],peak=w*.6;
    block(colour,x,y+height/2,z,.236,height,w);
    matte.part(gable,colour,[x,y+height,z],[.236,peak,w]);
    for(const dir of [-1,1]){
      const tilt=dir*Math.atan(1.2);
      for(const [offset,c] of [[0,wood],[.03,snow]]){
        matte.part(cube,c,[x,y+height+peak*.46+offset,z+dir*w*.27],[.30,.029,w*.89],[tilt,0,0]);
      }
    }
    block(wood,x,y+height+peak*.84,z+.103,.065,.24,.062);
    block(snow,x,y+height+peak*.84+.12,z+.103,.079,.025,.079);
    block(0x3d2730,x-side*.12,y+.088,z,.012,.17,.076);
    bead(gold,x-side*.132,y+.09,z+.021,.009);
    for(const dz of [-.109,.109]){
      for(const level of [0,1]){
        const cy=y+height*(level?.74:.34);
        block(wood,x-side*.12,cy,z+dz,.015,.107,.081);
        lights.part(cube,0xffffff,[x-side*.13,cy,z+dz],[.009,.088,.062]);
        block(wood,x-side*.137,cy,z+dz,.006,.009,.068);
        block(wood,x-side*.137,cy,z+dz,.006,.09,.007);
      }
    }
    lights.part(ball,0xffffff,[x-side*.121,y+height+.069,z],[.009,.03,.03]);
  }
  for(const [i,z] of [.37,.985,1.61,2.28,2.91,3.56].entries()){
    const h=i%2?.35:.49;
    for(let j=0;j<3;j++){
      const y=shelf+h*(.28+j*.235),r=.125-j*.022;
      matte.part(cone,pine,[side*6.65,y,z],[r,h*.61,r]);
      matte.part(cone,snow,[side*6.65,y+.04,z],[r*.86,h*.55,r*.86]);
    }
  }

  // Folded eight-point paper stars suspended from the garland rail.
  const paper=foldedStar();
  for(const [i,[offset,y,r]] of [[.72,2.28,.245],[1.38,2.58,.15],[3.02,2.31,.205],[5.55,2.32,.20],[6.17,2.57,.13]].entries()){
    const x=side*offset;
    block(wood,x,3.06,4.39,.015,.016,.31);
    block(gold,x,(3.06+y)/2,4.25,.006,3.06-y,.006);
    bead(gold,x,y+r+.035,4.25,.027);
    matte.part(paper,i%2?0xffedbb:gold,[x,y,4.25],[r,r,r],[0,.27*Math.cos(i*2),0]);
    lights.part(ball,0xffffff,[x,y,4.25-r*.33],[.027,.027,.019]);
  }

  // A hand-packed snowman, turned inward to face the room.
  const cx=side*6.80,cz=5.93;
  const point=(x,y,z)=>[cx-side*(x*.6+z*.8),y,cz+(.8*x-.6*z)];
  const round=(c,x,y,z,r,h=r)=>matte.part(ball,c,point(x,y,z),[r,h,r]);
  round(snow,0,.31,0,.34,.38);round(snow,0,.72,0,.266,.292);round(snow,0,1.115,0,.229,.213);
  for(const dx of [-.085,.085])round(coal,dx,1.16,.204,.022);
  for(let i=-2;i<=2;i++)round(coal,i*.038,1.018+i*i*.008,.204-i*i*.001,.012);
  for(const y of [.48,.66,.81])round(coal,0,y,y===.48?.30:.258,.029);
  matte.part(cone,0xe56f22,point(0,1.098,.285),[.042,.186,.042],[-Math.PI/2,side*Math.atan2(.8,.6),0,'YXZ']);
  for(const [y,h,r,c] of [[.927,.092,.224,wool],[.952,.012,.227,gold],[1.28,.032,.252,coal],[1.378,.19,.166,coal],[1.328,.055,.17,wool]]){
    matte.part(post,c,point(0,y,0),[r,h,r]);
  }
  for(const [j,x] of [-.135,-.066].entries()){
    const height=.275-j*.088;
    for(const [offset,h,c] of [[0,height,wool],[height*.36,.018,gold]]){
      matte.part(cube,c,point(x,.932-height/2-offset,.237),[.064,h,.041],[0,side*Math.atan2(.8,.6),0]);
    }
  }
  for(const dir of [-1,1]){
    for(const [x,y,h,angle] of [[.344,.82,.324,-.85],[.417,.953,.15,.12]]){
      matte.part(post,wood,point(x*dir,y,0),[.018,h,.018],[0,side*Math.atan2(.8,.6),-side*dir*angle,'YXZ']);
    }
  }
  matte.finish();
  return lights.finish().map(batch=>{batch.castShadow=false;return batch;});
}
