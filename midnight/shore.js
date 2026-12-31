import {makeVerses} from './lines.js?v=verses88';

export function joinShores({host,atLake,setClock,play,burst,boom,toast,announce,connectLake}){
  const $=id=>document.getElementById(id);
  const peer=host?'Lynn':'David';
  const lights=document.querySelectorAll('[data-shore]');
  let loading,channel,latest,lastPlay;
  let connectedOnce=false, fetchCount=0;
  const seen=new Map();
  const time=()=>channel?.current() || Date.now();
  // An invitation already open during a release may still have the old paper.
  const verses=$('verse') && makeVerses({lake:()=>channel,atLake,peer,toast,announce,loadFlowers});
  function showStatus({ready,online,watching,expired}){
    if(ready)connectedOnce=true;
    const mark=expired?'expired':!ready?'joining':online?'lit':'dim';
    const value=expired?'请重新开信':!ready?(navigator.onLine===false?'暂时离线':connectedOnce?'重连中':'连线中'):
      peer+(online?' 在线':' 离线');
    for(const el of lights){
      if(el.textContent!==value)el.textContent=value;
      el.dataset.state=mark; el.hidden=false;
      el.title=online?(watching?peer+' 正在湖边':peer+' 已打开请柬'):value;
    }
    verses?.status({ready,online,watching,expired,canInvite:channel?.state().canInvite});
  }
  function loadFlowers(){
    if(!loading)loading=import('./petals.js?v=verses88'+(fetchCount?'&retry='+fetchCount:'')).then(({mountPetals})=>{
      const canvas=$('blossom');
      canvas.hidden=false;
      return mountPetals(canvas,{boom});
    }).catch(error=>{loading=null;fetchCount++;throw error;});
    return loading;
  }
  function apply(packet,now,redraw=false){
    if(!redraw){latest=packet;verses?.sync(packet.verse,packet.ended);}
    if(!atLake()||document.hidden)return;
    const cue=packet.play;
    if(cue && cue.until>now && lastPlay!==cue.id){
      lastPlay=cue.id;
      play(cue.mode,performance.now()+cue.start-now);
    }
    for(const [id,end] of seen)if(end<=now)seen.delete(id);
    for(const event of packet.events || []){
      if(seen.has(event.id)||event.until<=now)continue;
      const at=performance.now()+event.start-now;
      if(event.kind==='tap'){
        seen.set(event.id,event.until);
        burst(event.u,event.v,event.seed,at);
      }
    }
  }
  function visit(){
    channel.visit();
    verses?.visit();
    if(atLake()&&latest)apply(latest,time(),true);
  }
  function beat(last){verses?.beat(last);}
  function feedback(result){
    if(result==='lost')toast('连接中断，等灯亮了再试一次。');
    if(result==='busy')toast('慢一点，让上一朵先绽放。');
    if(result==='clock'||result==='midnight')toast('快到零点啦，先一起看烟花吧。');
  }
  channel=connectLake({
    side:host?'w':'e',isWatching:atLake,onState:showStatus,
    onScore:apply,onTime:setClock
  });
  showStatus(channel.state());
  if(atLake())visit();
  return {visit,beat,
    play(mode) {
      if(!channel.state().ready)return false;
      channel.send({kind:'play',mode}).then(feedback);
      return true;
    },
    tap(u,v) {
      if(!channel.state().ready)return false;
      channel.send({kind:'tap',u,v}).then(feedback);
      return true;
    }
  };
}
