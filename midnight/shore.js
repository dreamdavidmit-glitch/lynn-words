// A small light in the post office, not a chat transcript. Each effect is
// identified by a throw-away cue id, so a repeated snapshot can't fire it twice.
export function joinShores({host,atLake,setClock,play,burst,boom,toast,announce,connectLake}){
  const $=id=>document.getElementById(id);
  const peer=host?'Lynn':'David', wish=$('wish'),input=$('words'),form=$('compose');
  const lights=document.querySelectorAll('[data-shore]');
  let flowers,loading,channel,latest,sequence=0,lastPlay,writing=false,locked=false;
  let connectedOnce=false, paired=false, fetchCount=0;
  const seen=new Map(), scheduled=new Set();
  const time=()=>channel?.current() || Date.now();
  const receipt=value=>{$('receipt').textContent=value;};
  const count=()=>Array.from(input.value.trim()).length;
  function edit(){
    const n=count();
    $('length').textContent=n+' / 16';
    input.setAttribute('aria-invalid',n>16?'true':'false');
    $('light').disabled=writing||n>16||!n;
    if(!writing)receipt(n>16?'短一点，星星会更清楚。':'只在夜空停留片刻');
  }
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
    // Never turn a private preview into a send while someone is typing.
    const solo=wish.open&&!paired;
    $('who').textContent=solo&&watching?peer+' 到湖边了。这次仍只给自己看，收起再打开可一起放。':watching?peer+' 也在湖边。你们会看见同一句话。':
      online?peer+' 已打开请柬。等对方也来到湖边，再一起放。':
      expired?'这张入场券已过期，刷新后再输入通行码。':ready?'等 '+peer+' 也来到湖边，就可以一起放。':'还没连上另一边，可以先自己试放。';
    $('light').textContent=(wish.open?paired:watching)?'一起放':'自己试放';
  }
  function loadFlowers(){
    if(!loading)loading=import('./petals.js?v=lamps87'+(fetchCount?'&retry='+fetchCount:'')).then(({mountPetals})=>{
      const canvas=$('blossom');
      canvas.hidden=false;
      flowers=mountPetals(canvas,{boom});
      return flowers;
    }).catch(error=>{loading=null;fetchCount++;throw error;});
    return loading;
  }
  function bloom(action,startsAt){
    const show=()=>{
      if(action.id)scheduled.delete(action.id);
      // If still reading, the next visit can catch the live tail.
      if(!atLake() || document.hidden || performance.now()>startsAt+6800)return;
      if(action.id)seen.set(action.id,action.until);
      const phrase='烟花写着：'+action.text;
      announce(phrase);
      setTimeout(()=>{
        if($('announce').textContent===phrase)announce('');
      },Math.max(0,startsAt+6800-performance.now()));
      loadFlowers().then(f=>f.show(action.text,action.seed,startsAt)).catch(()=>toast('烟花写着：'+action.text));
    };
    const wait=startsAt-performance.now();
    if(wait>12){
      if(action.id)scheduled.add(action.id);
      setTimeout(show,wait);
    }
    else show();
  }
  function apply(packet,now){
    latest=packet;
    if(!atLake()||document.hidden)return;
    const cue=packet.play;
    if(cue && cue.until>now && lastPlay!==cue.id){
      lastPlay=cue.id;
      play(cue.mode,performance.now()+cue.start-now);
    }
    for(const [id,end] of seen)if(end<=now)seen.delete(id);
    for(const event of packet.events || []){
      if(seen.has(event.id)||scheduled.has(event.id)||event.until<=now)continue;
      const at=performance.now()+event.start-now;
      if(event.kind==='tap'){
        seen.set(event.id,event.until);
        burst(event.u,event.v,event.seed,at);
      }
      if(event.kind==='wish')bloom(event,at);
    }
  }
  function visit(){
    channel.visit();
    if(!atLake())return;
    if(latest)apply(latest,time());
    if(!flowers)loadFlowers().catch(()=>{});
    $('write').hidden=locked;
  }
  function beat(last){
    locked=last;
    $('write').hidden=!atLake()||last;
    if(last && wish.open)wish.close();
  }
  function compose(){
    if(!atLake()||locked||wish.open)return;
    if(!wish.showModal){toast('当前浏览器打不开写字窗口，可以换个浏览器再试。');return;}
    paired=!!channel.state().watching;
    showStatus(channel.state());
    edit();
    wish.showModal();
    input.focus({preventScroll:true});
    const fit=()=>{
      const v=window.visualViewport;
      if(!v)return;
      wish.style.setProperty('--vh',v.height+'px');
      wish.style.setProperty('--vy',v.offsetTop+'px');
    };
    fit();
    window.visualViewport?.addEventListener('resize',fit);
    window.visualViewport?.addEventListener('scroll',fit);
    wish.addEventListener('close',()=>{
      window.visualViewport?.removeEventListener('resize',fit);
      window.visualViewport?.removeEventListener('scroll',fit);
    },{once:true});
  }
  $('write').onclick=compose;
  wish.querySelector('.exit').onclick=()=>wish.close();
  wish.addEventListener('click',e=>{if(e.target===wish)wish.close();});
  input.addEventListener('input',edit);
  form.onsubmit=async e=>{
    e.preventDefault();
    if(writing||!count()||count()>16||locked)return;
    const text=input.value.trim();
    const together=paired;
    if(together&&!channel.state().watching){
      receipt('等对方也在湖边时再放，字还在。');return;
    }
    const turn=++sequence;
    writing=true;input.readOnly=true;edit();
    receipt('正在点亮…');
    let result='lost';
    try{
      await loadFlowers();
      if(!wish.open||turn!==sequence)return;
      if(together)result=await channel.send({kind:'wish',text});
      else {
        result='preview';
        bloom({text,seed:Math.floor(Math.random()*0x7fffffff)},performance.now()+420);
      }
    }catch{result='effects';}
    finally{writing=false;input.readOnly=false;edit();}
    if(result==='ok'||result==='preview'){
      if(result==='ok')input.value='';
      if(wish.open)wish.close();
      const queued=latest?.events?.findLast?.(e=>e.kind==='wish' && e.text===text);
      if(queued && queued.start>time()+1550)toast('下一朵已经排好，约 '+Math.ceil((queued.start-time())/1000)+' 秒后绽放。');
    }else{
      const error=result==='busy'?'等上一朵烟花落下，再试一次。':
        result==='effects'?'花瓣没加载好，请重试。':result==='invalid'?'换一句简短的文字吧。':
        result==='alone'?peer+' 暂时离开了，字还留在这里。':'没收到确认，字还在这里。请检查网络。';
      if(wish.open)receipt(error);else toast(error);
    }
  };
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
