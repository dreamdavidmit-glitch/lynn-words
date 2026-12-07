import * as T from './vendor/three/three.module.min.js';
import {davidRoomX,suiteZone} from './room-suite.js';
import {buildRoomMeal} from './room-kitchen-model.js';

export const deliveryBounds=Object.freeze([-4.82,-3.47,-3.97,-3.23]);
export function mountRoomDelivery(scene,camera,box,dispose,role,reducedMotion=false){
  const furniture=new T.Group();scene.add(furniture);
  const walnut=new T.MeshStandardMaterial({color:0x886377,roughness:.65});
  const trim=new T.MeshStandardMaterial({color:0xae8f70,roughness:.42,metalness:.28});
  const mat=new T.MeshStandardMaterial({color:0x887297,roughness:.91});
  const deskX=-4.14,deskZ=-3.59;
  box(furniture,[1.35,.065,.70],walnut,[deskX,.8325,deskZ]);
  box(furniture,[1.28,.053,.062],walnut,[deskX,.773,deskZ+.29]);
  for(const x of [deskX-.56,deskX+.56])for(const z of [deskZ-.25,deskZ+.25]){
    box(furniture,[.059,.808,.061],walnut,[x,.408,z]);
    box(furniture,[.063,.040,.065],trim,[x,.027,z]);
  }
  const roomSpots={
    lynn:{own:new T.Vector3(deskX-.238,.871,deskZ+.035),gift:new T.Vector3(deskX+.241,.871,deskZ+.035)},
    david:{own:new T.Vector3(davidRoomX+2.25,.879,2.465),gift:new T.Vector3(davidRoomX+2.78,.879,2.46)}
  };
  const wovenEdge=new T.MeshStandardMaterial({color:0xb09ba7,roughness:.96});
  for(const {own,gift} of Object.values(roomSpots)){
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
    const hit=box(furniture,[1.13,.48,.67],new T.MeshBasicMaterial({visible:false}),
      [(own.x+gift.x)/2,own.y+.10,own.z]);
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
  function sync(plate,position,incoming,outgoing,inKitchen){
    const carried=position==='carried',visible=!inKitchen;
    if(carried&&visible){
      hand.set(.247,-.445,-.94).applyQuaternion(camera.quaternion).add(camera.position);
    }
    display('local',carried||position==='desk'?plate:null,carried?hand:roomSpots[role].own,visible);
    const dish=plates.get('local')?.mesh;
    if(dish){
      facing.setFromQuaternion(camera.quaternion,'YXZ');
      dish.rotation.set(carried&&!reducedMotion?T.MathUtils.clamp(facing.x*.13,-.07,.07):0,carried?facing.y:0,0,'YXZ');
    }
    display('incoming',incoming,roomSpots[role].gift,visible);
    display('outgoing',outgoing,roomSpots[other].gift,visible);
  }
  function near(free,point=null){
    const zone=suiteZone(camera.position.x);
    if(!free||zone==='hall')return null;
    const at=roomSpots[zone].own;
    if(camera.position.distanceToSquared(at)>2.25**2)return null;
    if(point){
      camera.updateMatrixWorld();look.setFromCamera(ndc.set(point.x,point.y),camera);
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
  return {sync,near,roomSpots,taste,endTaste,destroy(){
    endTaste();
    for(const {mesh} of plates.values()){mesh.removeFromParent();dispose(mesh);}
    plates.clear();furniture.removeFromParent();dispose(furniture);
  }};
}
