import * as T from './vendor/three/three.module.min.js';
import {noodleBowl} from './room-keepsakes.js?v=dine1';

const X=-4.14, Z=-3.47, bites=4;
const day=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export function dinnerSeat(role){
  const side=role==='lynn'?-1:1;
  return {dinner:true,side,facing:side*Math.PI/2,
    eye:new T.Vector3(X+side*.94,1.25,Z),exit:new T.Vector3(X+side*.95,1.56,Z+.85)};
}

// Use the same short-lived, authenticated viewing channel as the projector.
// The offset makes older clients ignore the event instead of starting a sunset.
export function dinnerSession(role,send,store){
  const peer=role==='lynn'?'david':'lynn',other=dinnerSeat(peer);
  let date='',count=0,theirs=0,here=false,there=false,refreshAt=0,card='',saved=true;
  const key=()=> 'lynn:dinner:'+role+':'+date;
  const album='lynn:dinner:first:'+role;
  function reset(){
    date=day();there=false;count=theirs=0;
    try{
      const n=Number(store.getItem(key()));
      if(Number.isInteger(n)&&n>=0&&n<=bites)count=n;
      card=store.getItem(album)||'';
    }catch{saved=false;}
  }
  reset();
  function publish(){
    refreshAt=Date.now()+180000;
    send({dusk:{id:'dinner-'+date+'-'+count,room:role,start:Date.now()-120000}});
  }
  function finish(){
    if(!here||!there||count!==bites||theirs!==bites||card)return;
    card=date;
    try{store.setItem(album,card);}catch{saved=false;}
  }
  return {
    get date(){return date;},get count(){return count;},get theirs(){return theirs;},get card(){return card;},
    get otherSeated(){return there;},get paired(){return here&&there;},get saved(){return saved;},get here(){return here;},
    tick(){
      if(day()!==date){reset();if(here)publish();}
      else if(here&&Date.now()>=refreshAt)publish();
    },
    sit(){this.tick();here=true;publish();finish();},
    leave(){if(here){here=false;send(null);}},
    receive(p){
      const cue=p?.cues?.dusk,a=p?.pose;
      there=false;
      if(p?.role!==peer||cue?.room!==peer||!a||a[6]<.99||
        Math.hypot(a[0]-other.eye.x,a[2]-other.eye.z)>.08||
        Math.abs(Date.now()-cue.start-120000)>360000)return;
      const match=/^dinner-(\d{4}-\d\d-\d\d)-([0-4])$/.exec(cue.id);
      if(!match||match[1]!==date)return;
      there=true;theirs=Number(match[2]);finish();
    },
    eat(){
      this.tick();
      if(!this.paired||count>=bites)return false;
      count++;
      try{store.setItem(key(),String(count));}catch{saved=false;}
      publish();finish();return true;
    }
  };
}

function placeSetting(parent,side,festival,template){
  const g=new T.Group();parent.add(g);g.position.set(X+side*.94,0,Z);g.rotation.y=side*Math.PI/2;
  const oak=new T.MeshStandardMaterial({color:0xb47e59,roughness:.7});
  const cloth=new T.MeshStandardMaterial({color:festival?0x9e3545:side<0?0xb68db1:0x809bb4});
  const china=new T.MeshStandardMaterial({color:0xffedcf});
  function part(geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;
  }
  const block=(mat,x,y,z,w,h,d)=>part(new T.BoxGeometry(w,h,d),mat,x,y,z);
  for(const x of [-.195,.195])for(const z of [-.18,.18])
    block(oak,x,z>0?.48:.22,z,.035,z>0?.96:.44,.035);
  block(oak,0,.846,.185,.43,.164,.038);
  const pad=part(new T.SphereGeometry(1,22,12),cloth,0,.433,0);pad.scale.set(.269,.06,.243);
  block(cloth,0,.869,-.52,.36,.005,.39);
  const bowl=template.clone();g.add(bowl);bowl.position.set(0,.873,-.515);
  const food=bowl.children.filter(m=>m.name.startsWith('keepsake:noodles:'));
  part(new T.CylinderGeometry(.05,.039,.117,20),china,-.112*side,.931,-.77);
  part(new T.CylinderGeometry(.044,.044,.003,20),new T.MeshStandardMaterial({color:0x97451d}),-.112*side,.99,-.77);
  const sticks=new T.Group();g.add(sticks);
  for(const x of [-.011,.011]){
    const stick=new T.Mesh(new T.CylinderGeometry(.004,.002,.245,8),oak);
    stick.position.x=x;stick.rotation.z=-x*4;sticks.add(stick);
  }
  const strand=new T.Mesh(new T.CylinderGeometry(.003,.003,1,6),new T.MeshStandardMaterial({color:0xffba4c}));
  g.add(strand);
  return {bowl,update(n,lift){
    for(const m of food){
      m.visible=n<bites;
      const s=1-n*.135;
      m.scale.set(s,s,s);m.position.y=128*(1-s);
    }
    sticks.position.set(.15-.09*lift,.879+.34*lift,-.50+.31*lift);
    sticks.rotation.set(-Math.PI/2-.62*lift,0,-.28*lift,'YXZ');
    strand.visible=lift>.25;
    strand.scale.y=.09*lift;
    strand.position.copy(sticks.position);strand.position.y-=.116*lift;strand.position.z-=.10;
  }};
}

export function mountDinner({scene,hud,role,send,festival,reduced,steam}){
  let store;
  try{store=localStorage;}catch{}
  const state=dinnerSession(role,send,store);
  const group=new T.Group();scene.add(group);group.name='Dinner for two';
  const bowl=noodleBowl();
  const mine=placeSetting(group,dinnerSeat(role).side,festival,bowl);
  const other=placeSetting(group,-dinnerSeat(role).side,festival,bowl);
  if(festival){
    const candle=new T.Mesh(new T.CylinderGeometry(.044,.044,.1,18),new T.MeshStandardMaterial({color:0xffdfbc}));
    candle.position.set(X,.921,Z-.14);group.add(candle);
    const flame=new T.Mesh(new T.SphereGeometry(.014,10,8),new T.MeshBasicMaterial({color:0xffce72}));
    flame.position.set(X,.995,Z-.14);flame.scale.y=1.8;group.add(flame);
    const green=new T.MeshStandardMaterial({color:0x28624a});
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,leaf=new T.Mesh(new T.ConeGeometry(.017,.085,7),green);
      leaf.rotation.set(Math.PI/2,a,0,'YXZ');leaf.position.set(X+.065*Math.sin(a),.886,Z-.14+.065*Math.cos(a));group.add(leaf);
    }
  }
  const action=document.createElement('button');
  action.type='button';action.className='room-seat-action';action.hidden=true;
  action.style.cssText='left:50%;right:auto;transform:translateX(-50%);bottom:62px;max-width:calc(100% - 26px);width:max-content;min-height:44px;font-size:13px;white-space:normal';
  hud.append(action);
  const card=document.createElement('dialog');card.className='duo-sheet';
  card.setAttribute('aria-label','我们的第一顿面');
  card.innerHTML='<header><strong>我们的第一顿面</strong><button type="button">收好</button></header><p></p><p>虽然隔着屏幕，但今天，David 和 Lynn 坐在了同一张桌子前。</p><small></small>';
  card.querySelector('button').onclick=()=>card.close();
  function read(today=false){
    if(!state.card||card.open)return;
    const date=today?state.date:state.card;
    card.querySelector('strong').textContent=date===state.card?'我们的第一顿面':'今天的两碗面';
    card.querySelector('p').textContent=date.replaceAll('-','.')+(date.endsWith('-12-24')?' · 平安夜':' · 一起吃晚饭');
    card.querySelector('small').textContent=state.saved?'第一顿面的纪念卡已保存在这台设备上':'设备未能保存，请截屏留念';
    (document.fullscreenElement||document.body).append(card);card.showModal();
  }
  let at=-Infinity,peerAt=-Infinity,shown=false,next=0;
  const motion=[0,0];
  action.onclick=()=>{
    if(state.card&&state.count===bites&&state.theirs===bites)return read(true);
    if(performance.now()-at>=1900&&state.eat())at=performance.now();
  };
  const lift=(t)=>reduced||t<0||t>=1900?0:Math.sin(Math.PI*t/1900)**2;
  return {
    state,read,
    receive(peer){
      const n=state.theirs;state.receive(peer);
      if(state.paired&&state.theirs>n)peerAt=performance.now();
    },
    update(now,sitting,near){
      if(now>=next){const date=state.date;state.tick();if(state.date!==date)shown=false;next=now+1000;}
      if(sitting!==state.here){if(sitting)state.sit();else state.leave();}
      action.hidden=!sitting;
      if(sitting){
        const complete=state.card&&state.count===bites&&state.theirs===bites;
        const text=complete?'看晚餐纪念卡':!state.paired?'等 '+(role==='lynn'?'David':'Lynn')+' 入座':state.count===bites?'慢慢等对方吃完':state.count?'再吃一口 · 剩 '+(bites-state.count)+' 口':'人到齐啦，趁热吃吧';
        if(action.textContent!==text)action.textContent=text;
        action.disabled=!complete&&(!state.paired||state.count===bites||now-at<1900);
        if(complete&&!shown&&now-at>=1900&&now-peerAt>=1900){shown=true;read(true);}
      }
      const a=lift(now-at),b=lift(now-peerAt);
      mine.update(state.count,a);other.update(state.theirs,b);
      steam(mine.bowl,other.bowl,near&&state.count<bites,near&&state.theirs<bites,now);
      motion[0]=a;motion[1]=b;return motion;
    },
    destroy(){card.close();card.remove();action.remove();}
  };
}
