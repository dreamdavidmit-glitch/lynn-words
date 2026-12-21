import * as T from './vendor/three/three.module.min.js';
import {davidRoomX,suiteZone} from './room-suite.js';
import {buildRoomMeal} from './room-kitchen-model.js';

export const deliveryBounds=Object.freeze([-4.82,-3.47,-3.97,-3.23]);
const deskX=-4.14,deskZ=-3.59;
export function buildLynnMealPendant(scene){
  const mount=new T.Group();scene.add(mount);
  const brass=new T.MeshStandardMaterial({color:0xae8961,roughness:.49,metalness:.39});
  const shadeMat=new T.MeshStandardMaterial({color:0x9e829e,roughness:.74,side:T.DoubleSide});
  const diffuser=new T.MeshStandardMaterial({color:0xffe7cb,emissive:0xffca96,emissiveIntensity:.27,roughness:.78});
  const lampX=deskX+.06,lampZ=deskZ;
  function part(geometry,mat,y){
    const piece=new T.Mesh(geometry,mat);piece.position.set(lampX,y,lampZ);mount.add(piece);return piece;
  }
  part(new T.CylinderGeometry(.064,.064,.030,18),brass,6.624);
  part(new T.CylinderGeometry(.006,.006,4.21,8),brass,4.502);
  const shade=part(new T.LatheGeometry([new T.Vector2(.136,0),new T.Vector2(.139,.005),new T.Vector2(.107,.047),new T.Vector2(.062,.085),new T.Vector2(.037,.10)],24),shadeMat,2.30);
  const lens=part(new T.CylinderGeometry(.126,.126,.012,24),diffuser,2.302);
  const lamp=new T.SpotLight(0xffd3ac,2.7,1.91,.47,.73,2);
  lamp.position.set(lampX,2.28,lampZ);lamp.target.position.set(deskX,.85,deskZ);
  mount.add(lamp,lamp.target);
  return {label:'Lynn 餐桌吊灯',light:lamp,material:diffuser,onIntensity:.27,fixtures:[shade,lens]};
}
export function mountRoomDelivery(scene,camera,box,dispose,role,reducedMotion=false){
  const furniture=new T.Group();scene.add(furniture);
  function slab(w,d,r,h,material,x,y,z,turn=0){
    const s=new T.Shape(),a=w/2,b=d/2;
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    const mesh=new T.Mesh(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:7}),material);
    mesh.rotation.set(-Math.PI/2,turn,0,'YXZ');mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;furniture.add(mesh);return mesh;
  }
  const oak=new T.MeshStandardMaterial({color:0xc79970,roughness:.59});
  const lip=new T.MeshStandardMaterial({color:0xe0b78b,roughness:.57});
  const linen=new T.MeshStandardMaterial({color:0xa891ae,roughness:1});
  slab(1.29,.64,.088,.036,oak,deskX,.814,deskZ);
  slab(1.35,.70,.104,.016,lip,deskX,.850,deskZ);
  for(const dx of [-.49,.49])for(const dz of [-.215,.215]){
    const leg=new T.Mesh(new T.CylinderGeometry(.027,.016,.814,10),oak);
    leg.position.set(deskX+dx,.41,deskZ+dz);
    leg.rotation.set(-Math.sign(dz)*.07,0,Math.sign(dx)*.085);
    leg.castShadow=leg.receiveShadow=true;furniture.add(leg);
  }
  slab(.37,.27,.035,.004,linen,deskX+.31,.867,deskZ-.184,-.06);
  const roomSpots={
    lynn:{own:new T.Vector3(deskX-.32,.867,deskZ-.184),gift:new T.Vector3(deskX+.31,.872,deskZ-.184)},
    david:{own:new T.Vector3(davidRoomX+2.25,.879,2.465),gift:new T.Vector3(davidRoomX+2.78,.879,2.46)}
  };
  const mat=new T.MeshStandardMaterial({color:0x887297,roughness:.91});
  const wovenEdge=new T.MeshStandardMaterial({color:0xb09ba7,roughness:.96});
  for(const {own,gift} of [roomSpots.david]){
    for(const at of [own,gift]){
      const g=new T.Group();g.position.copy(at);furniture.add(g);
      const center=new T.Mesh(new T.CylinderGeometry(.199,.199,.0025,56),mat);
      const hem=new T.Mesh(new T.TorusGeometry(.194,.0012,5,48),wovenEdge);
      center.position.y=-.0025;center.receiveShadow=true;hem.position.y=-.0011;hem.rotation.x=-Math.PI/2;
      g.add(center,hem);
    }
  }
  const other=role==='lynn'?'david':'lynn',look=new T.Raycaster(),ndc=new T.Vector2(),hand=new T.Vector3(),facing=new T.Euler(0,0,0,'YXZ');
  const zones={};
  for(const [id,{own,gift}] of Object.entries(roomSpots)){
    const hit=box(furniture,[id==='lynn'?1.57:1.39,.46,.94],new T.MeshBasicMaterial({visible:false}),
      [id==='lynn'?deskX:(own.x+gift.x)/2,own.y-.04,id==='lynn'?deskZ:own.z]);
    hit.castShadow=false;hit.receiveShadow=false;zones[id]=hit;
  }
  const plates=new Map();
  function display(key,meal,point,visible=true){
    const previous=plates.get(key),signature=meal?(previous?.ref===meal?previous.signature:JSON.stringify([meal.dish,meal.food,meal.visual])):null;
    if(previous&&previous.signature!==signature){previous.mesh.removeFromParent();dispose(previous.mesh);plates.delete(key);}
    if(!meal)return;
    let slot=plates.get(key);
    if(!slot){
      const mesh=buildRoomMeal(scene,meal);mesh.name='room-meal-'+key;
      slot={signature,mesh};plates.set(key,slot);
    }
    slot.ref=meal;slot.mesh.visible=visible;
    if(point)slot.mesh.position.copy(point);
  }
  let roomSteam=null,kitchenSteam=null,vapour=null;
  const steamAt=new T.Vector3();
  function plume(parent){
    if(!vapour){
      const c=document.createElement('canvas');c.width=c.height=64;
      const ctx=c.getContext('2d');
      if(!ctx)return null;
      const g=ctx.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'rgba(255,252,245,.90)');g.addColorStop(.52,'rgba(255,252,245,.32)');
      g.addColorStop(1,'rgba(255,252,245,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
      vapour=new T.CanvasTexture(c);vapour.colorSpace=T.SRGBColorSpace;
    }
    const group=new T.Group();parent.add(group);
    for(let i=0;i<6;i++)group.add(new T.Sprite(new T.SpriteMaterial({map:vapour,transparent:true,depthWrite:false,toneMapped:false})));
    return group;
  }
  function updatePlume(group,origin,now,heat){
    if(!group)return;
    group.visible=!!origin&&heat>0;
    if(!group.visible)return;
    group.position.copy(origin);
    for(const [i,puff] of group.children.entries()){
      const t=reducedMotion?(i+.9)/7:(now*.00066+i*.17)%1;
      const a=i*2.4+t*2.8;
      puff.position.set(Math.cos(a)*(.021+.04*t),.11+t*.23,Math.sin(a)*(.019+.024*t));
      puff.scale.set(.047+t*.069,.068+t*.115,1);
      puff.material.opacity=(reducedMotion?.08:.22)*heat*Math.sin(Math.PI*t);
    }
  }
  function sync(plate,position,deskRoom,incoming,outgoing,inKitchen,now,heat){
    const carried=position==='carried',visible=!inKitchen;
    if(carried&&visible){
      hand.set(.247,-.445,-.94).applyQuaternion(camera.quaternion).add(camera.position);
    }
    display('local',carried||position==='desk'?plate:null,carried?hand:roomSpots[deskRoom||role].own,visible);
    const dish=plates.get('local')?.mesh;
    if(dish){
      facing.setFromQuaternion(camera.quaternion,'YXZ');
      dish.rotation.set(carried&&!reducedMotion?T.MathUtils.clamp(facing.x*.13,-.07,.07):0,carried?facing.y:0,0,'YXZ');
    }
    if(dish&&visible&&heat>0)roomSteam||=plume(scene);
    updatePlume(roomSteam,visible?dish?.position:null,now,heat);
    display('incoming',incoming,roomSpots[role].gift,visible);
    display('outgoing',outgoing,roomSpots[other].gift,visible);
  }
  function steamInKitchen(world,eye,bowl,held,now,heat){
    let origin=null;
    if(held)origin=steamAt.set(.27,-.245,-.63).applyQuaternion(eye.quaternion).add(eye.position);
    else if(bowl?.visible)origin=bowl.getWorldPosition(steamAt);
    if(origin&&heat>0)kitchenSteam||=plume(world);
    updatePlume(kitchenSteam,origin,now,heat);
  }
  function near(free,point=null){
    const zone=suiteZone(camera.position.x);
    if(!free||zone==='hall')return null;
    const at=zones[zone].position;
    if(Math.hypot(camera.position.x-at.x,camera.position.z-at.z)>2.55)return null;
    if(point){
      camera.updateMatrixWorld();look.setFromCamera(ndc.set(point.x,point.y),camera);
      zones[zone].updateWorldMatrix(true,false);
      if(!look.intersectObject(zones[zone]).length)return null;
    }
    return zone;
  }
  let taster=null;
  function endTaste(){if(taster){taster.removeFromParent();dispose(taster);taster=null;}}
  function taste(meal,eye,world,u){
    if(!taster){
      taster=buildRoomMeal(world,meal);taster.name='tasting-bowl';
    }
    taster.position.set(.17-.11*u,-.29+.11*u,-.65+.29*u).applyQuaternion(eye.quaternion).add(eye.position);
    facing.setFromQuaternion(eye.quaternion,'YXZ');
    const tilt=meal.dish==='kitchen-fry'?.30:.15;
    taster.rotation.set(T.MathUtils.clamp(facing.x*.22,-.13,.13)+tilt*u,facing.y,0,'YXZ');
    taster.scale.setScalar(.86);
  }
  let leftSteam,rightSteam;
  const hot=[new T.Vector3(),new T.Vector3()];
  function dinnerSteam(left,right,a,b,now){
    if(a)leftSteam||=plume(scene);
    if(b)rightSteam||=plume(scene);
    updatePlume(leftSteam,a?left.getWorldPosition(hot[0]):null,now,1.65);
    updatePlume(rightSteam,b?right.getWorldPosition(hot[1]):null,now,1.65);
  }
  return {sync,near,roomSpots,steamInKitchen,dinnerSteam,taste,endTaste,destroy(){
    endTaste();
    for(const group of [roomSteam,kitchenSteam,leftSteam,rightSteam])if(group){
      group.removeFromParent();for(const puff of group.children)puff.material.dispose();
    }
    vapour?.dispose();
    for(const {mesh} of plates.values()){mesh.removeFromParent();dispose(mesh);}
    plates.clear();furniture.removeFromParent();dispose(furniture);
  }};
}
