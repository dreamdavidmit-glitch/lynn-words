import * as T from './vendor/three/three.module.min.js';
import {firmament} from './room-firmament.js';

// Share only a short-lived viewing cue. No personal stars, camera or content go over the wire.
export function mountProjector({rooms,hud,panel,festive,shared,role,reduced,publish,closePanel}){
  let enabled=false,invite=null,peer=null,paired=false,view=false,sky=null,drag=null;
  const beams=[],pan=new T.Vector2();
  function setup(){
    sky=firmament(festive,reduced);
    for(const room of rooms){
      const mesh=sky.lid.clone();
      mesh.raycast=()=>{};mesh.name='star-projection';room.add(mesh);beams.push(mesh);
    }
  }
  function press(e){
    if(!view||e.target!==hud||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:pan.clone()};
    hud.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!view||drag?.id!==e.pointerId)return;
    pan.set(drag.from.x+(drag.x-e.clientX)/hud.clientWidth*1.65,
      drag.from.y+(e.clientY-drag.y)/hud.clientHeight*1.65).clampScalar(-1,1);
  }
  function release(e){if(drag?.id===e.pointerId)drag=null;}
  const events={pointerdown:press,pointermove:move,lostpointercapture:release};
  for(const [name,fn] of Object.entries(events))hud.addEventListener(name,fn);
  const controls=document.createElement('div');
  controls.className='night-projector';
  controls.innerHTML='<button type="button" data-stars>星空投影</button><button type="button" data-pair>双人共看</button><button type="button" data-up>抬头看投影</button>';
  const [power,pair,up]=controls.children;
  panel.prepend(controls);
  const status=document.createElement('button');
  status.className='night-status room-light-trigger';status.type='button';const actions=document.createElement('div'),exit=document.createElement('button');
  actions.className='night-actions';exit.className='room-light-trigger';exit.type='button';exit.textContent='关闭投影';
  actions.append(status,exit);hud.append(actions);exit.onclick=leave;
  function paint(){
    paired=!!(invite&&peer);
    hud.classList.toggle('watching-stars',view);
    actions.hidden=!enabled&&!peer;exit.hidden=!enabled;
    if(enabled&&!sky)setup();
    if(!view){drag=null;pan.set(0,0);}
    for(const mesh of beams)mesh.visible=enabled;
    power.textContent=enabled?'关闭星空投影':'开启星空投影';
    power.setAttribute('aria-pressed',String(enabled));
    pair.hidden=!shared;
    pair.textContent=paired?'退出双人共看':invite?'取消邀请':peer?'加入双人共看':'邀请一起看';
    up.hidden=!enabled;
    status.hidden=!view&&!enabled&&!peer;
    status.textContent=(paired?'双人星空 · ':invite?'等待对方 · ':'')+
      (view?'回到房间':enabled?'抬头看投影':'对方邀请你看星空 · 加入');

  }
  function leave(){
    if(invite){publish(null);if(paired)peer=null;}
    invite=null;enabled=view=false;paint();
  }
  function look(){
    view=true;enabled=true;paint();
    closePanel();
    status.focus({preventScroll:true});
  }
  power.onclick=()=>{if(enabled)leave();else look();};
  pair.onclick=()=>{
    if(invite){leave();return;}
    // Older rooms ignore expired sunset invitations (100 s). Presence retains cues for 10 min.
    invite={id:'stars-'+crypto.randomUUID(),room:role,start:Date.now()-120000};
    publish({dusk:invite});look();
  };
  up.onclick=look;
  status.onclick=()=>{
    if(view){view=false;paint();}
    else if(!enabled&&peer)pair.click();
    else look();
  };
  actions.onkeydown=e=>{if(e.key==='Escape')leave();};
  paint();
  return {
    peer(cue){
      const was=paired;
      const next=shared&&cue?.id?.startsWith('stars-')?cue:null;
      if(next?.id===peer?.id)return;
      peer=next;
      if(was&&!peer){invite=null;publish(null);}
      paint();
    },
    cancel(){if(invite)leave();},
    step(now,aspect,room,renderer,observer){
      if(invite&&now-invite.start>=540000){invite.start=now-120000;publish({dusk:invite});}
      if(enabled)sky.render(renderer,now,aspect,view,paired,pan,observer,room);
    },
    get screen(){return view?sky.screen:null;},
    get camera(){return view?sky.viewer:null;},
    destroy(){
      for(const [name,fn] of Object.entries(events))hud.removeEventListener(name,fn);
      sky?.destroy();actions.remove();controls.remove();
    }
  };
}
