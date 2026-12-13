import * as T from '../vendor/three/three.module.min.js';
import {vessel,cabin} from './craft.js';
import {group,V} from './forms.js';
import {dispose} from './objects.js';
import {clamp} from './world.js';

const up=new V(0,1,0),smooth=(x)=>x*x*(3-2*x);
export function pilot({parent,cam,center,catalog,keys,settings,ship,onStatus,peerStyle}){
  const root=group(parent),craft=vessel(root,ship.style,true),cockpit=cabin(root,ship.style);
  const partner=vessel(root,peerStyle,true);partner.hull.visible=false;
  const body=craft.hull,pos=body.position,velocity=new V(),aim=new V(),heading=new V(0,0,-1);
  const camDir=cam.getWorldDirection(new V());
  pos.copy(cam.position).addScaledVector(camDir,3.5);
  body.scale.setScalar(.38);partner.hull.scale.setScalar(.38);
  let yaw=Math.atan2(-camDir.x,-camDir.z),pitch=Math.asin(camDir.y);
  let dx=0,dy=0,orbit=null,view='chase',automatic=null,warp=null,peer=null,link='',zoom=1,turn=0,
    seats=false,photo=false,azimuth=.3,elevation=.21,age=0,since=-1;
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const dash=group(root),lines=new Float32Array(1080);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(lines,3));
  const streak=new T.LineSegments(geo,new T.LineBasicMaterial({color:'#bda4ff',transparent:true,depthWrite:false}));
  dash.add(streak);streak.frustumCulled=false;
  function manual(){automatic=null;orbit=null;warp=null;link='';}
  function to(id,jump=false){
    const target=catalog.get(id);if(!target)return;
    manual();automatic=id;
    if(jump&&!settings.reduce){
      const base=target.group.position,dist=target.r*(target.data.style.rings?3.3:2.5)+2;
      warp={a:pos.clone(),b:base.clone().add(new V(.23,.25,1).normalize().multiplyScalar(dist)),t:0};
    }else if(jump)pos.copy(target.group.position).add(new V(0,.5,target.r*3+2));
  }
  function avoid(){
    for(const o of catalog.values()){
      if(['belt','nebula','ring','wish','signal','comet'].includes(o.data.kind))continue;
      const d=pos.clone().sub(o.group.position),r=o.r*(o.data.style.rings?2.32:1.08)+.58;
      if(d.length()<r){if(!d.lengthSq())d.z=1;d.normalize();pos.copy(o.group.position).addScaledVector(d,r);
        velocity.addScaledVector(d,-Math.min(0,d.dot(velocity)));}
    }
    if(pos.length()>152){pos.setLength(152);velocity.multiplyScalar(.5);}
  }
  function update(dt,t){
    age+=dt;
    const pitchCmd=axis('ArrowUp','ArrowDown')+dy,yawCmd=axis('KeyA','KeyD')+axis('ArrowLeft','ArrowRight')-dx;
    const throttle=axis('KeyW','KeyS'),lift=axis('KeyE','KeyQ');
    if(throttle||lift||yawCmd||pitchCmd||keys.has('Space'))manual();
    const target=catalog.get(automatic),dest=target?.group.position;
    if(automatic&&!target)manual();
    const desire=new V();
    if(warp){
      warp.t=clamp(warp.t+dt*.61,0,1);pos.lerpVectors(warp.a,warp.b,smooth(warp.t));
      velocity.set(0,0,0);aim.copy(dest).sub(pos);
      if(warp.t===1)warp=null;
    }else if(link&&peer){
      const p=peer.ship,forward=new V(...p.slice(3)),offset=new V().crossVectors(forward,up).normalize();
      const goal=new V(...p.slice(0,3)).addScaledVector(offset,link==='formation'?1.85:0);
      if(link==='formation')goal.addScaledVector(forward,-.76);
      desire.copy(goal).sub(pos).multiplyScalar(3.2).clampLength(0,20);aim.copy(forward);
      if(link==='board'){pos.lerp(goal,1-Math.exp(-dt*6));velocity.set(0,0,0);desire.set(0,0,0);}
    }else if(target){
      const diff=dest.clone().sub(pos),distance=diff.length(),r=target.r*(target.data.style.rings?3.32:2.45)+1.8;
      if(!orbit&&distance<r+.45)orbit={a:Math.atan2(-diff.x,-diff.z)};
      if(orbit){
        orbit.a+=dt*(settings.reduce?.034:.127);
        const q=dest.clone().add(new V(Math.sin(orbit.a)*r,.16*r,Math.cos(orbit.a)*r));
        desire.copy(q).sub(pos).multiplyScalar(2).clampLength(0,6);aim.copy(diff);
      }else{
        desire.copy(diff).normalize().multiplyScalar(Math.min(11,(distance-r)*1.29));
        aim.copy(diff);
      }
    }else{
      yaw+=yawCmd*dt*1.39;pitch=clamp(pitch+pitchCmd*dt*1.13,-1.31,1.31);
      aim.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
      desire.copy(aim).multiplyScalar(throttle*(keys.has('ShiftLeft')?17:7)).addScaledVector(up,lift*4);
    }
    if((target||link)&&aim.lengthSq()){
      aim.normalize();
      const next=Math.atan2(-aim.x,-aim.z);
      yaw+=clamp(Math.atan2(Math.sin(next-yaw),Math.cos(next-yaw)),-2.1*dt,2.1*dt);
      pitch+=clamp(Math.asin(clamp(aim.y,-.98,.98))-pitch,-dt*1.65,dt*1.65);
    }
    heading.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    velocity.lerp(desire,1-Math.exp(-dt*(keys.has('Space')?10:target?5:3.3)));
    pos.addScaledVector(velocity,dt);if(!warp)avoid();
    turn+=(yawCmd*.22-turn)*(1-Math.exp(-6*dt));
    body.rotation.set(pitch,yaw,turn,'YXZ');
    const v=velocity.length();
    craft.step(t,warp?1:Math.min(v/7+.066,1));
    const localUp=up.clone().applyAxisAngle(new V(Math.cos(yaw),0,-Math.sin(yaw)),pitch);
    const first=view==='cabin'||link==='board';
    cockpit.visible=first;body.visible=!first;
    if(first)cockpit.userData.instrument(v);
    const desired=pos.clone();
    if(first)desired.addScaledVector(localUp,.137).addScaledVector(heading,.21);
    else if(view==='camera')desired.add(new V().setFromSphericalCoords(3.8*zoom,Math.PI/2-elevation,azimuth));
    else desired.addScaledVector(heading,-2.95*zoom).addScaledVector(localUp,1.12*zoom);
    cam.position.lerp(desired,first?1:1-Math.exp(-dt*(warp?15:7)));
    const gaze=pos.clone().addScaledVector(heading,first?9:view==='camera'?0:1.37);
    center.lerp(gaze,first?1:1-Math.exp(-dt*8));
    cam.lookAt(center);cockpit.position.copy(cam.position);cockpit.quaternion.copy(cam.quaternion);
    dash.visible=!!warp;
    if(warp){
      dash.position.copy(cam.position);dash.quaternion.copy(cam.quaternion);streak.material.opacity=.77*Math.sin(Math.PI*warp.t);
      for(let i=0;i<180;i++){
        const phi=i*2.398,r=1+i%21*.29,z=(i*.233+t*1.8)%1;
        for(let j=0;j<2;j++)geo.attributes.position.setXYZ(2*i+j,r*Math.cos(phi),r*Math.sin(phi),-2-z*14-j*1.7);
      }geo.attributes.position.needsUpdate=true;
    }
    partner.hull.visible=!!peer&&link!=='board';
    if(peer){
      partner.hull.position.lerp(new V(...peer.ship),1-Math.exp(-dt*4));
      partner.hull.quaternion.setFromUnitVectors(new V(0,0,-1),new V(...peer.ship.slice(3)).normalize());
      partner.step(t,.44);
    }
    if(age-since>.14){
      since=age;
      onStatus({view,link,seats,photo,v,route:target?.data.name||'',stage:warp?'跃迁':orbit?'环绕':target?'自动导航':link==='formation'?'编队':link?'同乘':'手动'});
    }
  }
  return {update,to,manual,get position(){return pos;},get view(){return view;},
    look(x,y){
      if(view==='camera'){azimuth-=x*.006;elevation=clamp(elevation+y*.006,-1.29,1.29);}
      else {manual();yaw-=x*.004;pitch=clamp(pitch-y*.004,-1.31,1.31);}
    },
    zoom(f){zoom=clamp(zoom*f,.62,2.5);},stick(x,y){dx=x;dy=-y;},
    camera(v){view=v;},toggleSeat(){seats=!seats;return seats;},togglePhoto(){photo=!photo;return photo;},
    peer(value){peer=value;if(!peer||link==='board'&&!peer.seats)link='';},
    join(mode){manual();if(peer&&(mode==='formation'||peer.seats))link=mode;},
    transmit(){return {target:automatic,flight:{ship:[...pos.toArray(),...heading.toArray()],seats,photo}};},
    destroy(){keys.clear();dispose(root);}
  };
}
