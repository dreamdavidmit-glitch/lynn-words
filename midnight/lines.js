import {splitWishes,graphemes} from './verses.js?v=verses88';

// Keep the manuscript on the writer's device. The first packet is only an
// invitation. Each subsequent line needs a fresh, server-issued permission.
export function makeVerses({lake,atLake,peer,toast,announce,loadFlowers}) {
  const $=id=>document.getElementById(id);
  const panel=$('verse'), go=$('verse-go'), end=$('verse-end'), all=$('verse-all');
  const wish=$('wish'), input=$('words'), light=$('light'), fallback=$('verse-fallback');
  const inflight=new Set();
  let sending=false, paired=false, locked=false, composing=false;
  let author=null, duet=null, solo=null, pausedSolo=null, auto=null, scene=null, flowers=null;
  let serial=0, currentTurn='', waiting=false, lastClick=-Infinity;
  const active=()=>atLake()&&!document.hidden&&!locked;
  const receipt=value=>{$('receipt').textContent=value;};
  const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const prepare=()=>loadFlowers().then(f=>{flowers=f;}).catch(()=>{ /* The caption can stand in for the canvas. */ });
  const connected=()=>lake().state().ready;
  const stopAuto=()=>{auto=null;all.checked=false;};

  function edit(){
    const lines=splitWishes(input.value);
    const n=lines.reduce((sum,line)=>sum+(line.length<=16&&!/[^\u0020-\u007e\u3400-\u9fff\uff01-\uffef]/.test(line) ? line.length:graphemes(line).length),0);
    text('length',n?n+' 字 · '+lines.length+' 幕':'每幕最多 16 字');
    light.disabled=sending||composing||!n||!!duet;
    if(!sending)receipt(duet&&!duet.author?'对方也写了烟花。先收起，草稿会留在这里。':
      paired?'16 字一幕，换行另起。':'仅自己可见。');
    return lines;
  }
  function status(state) {
    const {ready,watching,online,expired,canInvite}=state;
    if(!ready){
      stopAuto();
      if(duet)clearScene();
    }
    const alone=wish.open&&!paired;
    text('who',expired?'请刷新，重新输入通行码。':
      alone&&canInvite?peer+' 到湖边了。这次仍只给自己看，收起再打开可邀请。':
      canInvite?'等 '+peer+' 点「确定」，烟花才会亮起来。':
      watching?peer+' 还在旧版，请一起刷新后再试。':
      online?peer+' 已拆开请柬，等对方也来到湖边就能邀请。':
      ready?'等 '+peer+' 也到湖边，就能邀请对方一起看。':'还没连上另一边，可以先自己试放。');
    text('light',(wish.open?paired:canInvite)?'邀请一起看':'自己试放');
    paint();
  }

  function clearScene(){
    if(!scene)return;
    clearTimeout(scene.begin);clearTimeout(scene.end);
    if($('announce').textContent===scene.phrase)announce('');
    flowers?.clear();
    fallback.hidden=true;fallback.textContent='';
    scene=null;
  }
  function schedule(cue,local=false){
    if(!active() || scene?.id===cue.id)return;
    clearScene();
    const clock=()=>local?performance.now():lake().current();
    const start=performance.now()+cue.start-clock();
    const frame=scene={id:cue.id,phrase:'烟花写着：'+cue.text};
    void prepare();
    const valid=()=>scene===frame&&active()&&(local?!!solo:connected()&&duet?.cue?.id===cue.id);
    frame.begin=setTimeout(()=>{
      if(!valid())return;
      // A sleepy tab must not acknowledge a line it missed.
      if(clock()-cue.start>1800){pause();return;}
      if(clock()>=cue.until)return;
      announce(frame.phrase);
      try{
        if(!flowers?.show(cue.text,cue.seed,start))throw Error();
      }catch{
        fallback.textContent=cue.text;fallback.hidden=false;
      }
      frame.lit=true;
    },Math.max(0,start-performance.now()));
    frame.end=setTimeout(()=>{
      if(!valid())return;
      if(!frame.lit){pause();return;}
      if(local){
        if(++solo.index===solo.total){finishSolo();return;}
        nextSolo();return;
      }
      const d=duet;
      if(auto?.key===d.key)auto.next=d.index+1;
      void send('seen',d,{cue:cue.id});
    },Math.max(0,cue.until-clock()+50));
  }

  function finishSolo(){
    clearScene();solo=null;paint();
  }
  function nextSolo(){
    clearScene();solo.paused=false;
    const t=performance.now()+400;
    schedule({id:lake().nonce(),text:solo.lines[solo.index],seed:Math.floor(Math.random()*0x7fffffff),start:t,until:t+6800},true);
    paint();
  }
  function pause(){
    stopAuto();
    if(solo){solo.paused=true;clearScene();paint();return;}
    if(duet && connected())void send('pause',duet);
  }
  function paint(){
    const d=duet||solo;
    panel.hidden=!d||!active();
    document.body.toggleAttribute('data-verse',!panel.hidden);
    if(panel.hidden)return;
    const local=d===solo, writer=!local && d.author;
    const away=!local && (!connected()||!d.present);
    const invite=!local && d.stage==='wait'&&!writer&&!away;
    const offering=invite&&d.total-d.index>1;
    if(d.turn!==currentTurn){currentTurn=d.turn;all.checked=false;}
    let label;
    if(local)label=d.paused?'试放已暂停':'仅自己可见';
    else if(!connected())label='连接中断 · 正在重连';
    else if(away)label='等 '+peer+' 回到湖边';
    else if(d.stage==='wait'){
      label=writer?'等 '+peer+' 确认':d.paused?'已暂停 · 准备好再看':d.index?'准备好看下一幕了吗？':peer+' 想放烟花给你看';
    }else if(d.cue?.start>lake().current()+2000)label='倒数后，一起看这幕烟花';
    else label=d.stage==='ready'?'正在点亮这幕烟花':'和 '+peer+' 一起看';
    text('verse-status',label);
    text('verse-index',(d.index+1)+' / '+d.total);
    $('verse-choice').hidden=!offering;
    end.disabled=!local&&!connected();
    text('verse-end',local?'结束试放':writer&&d.stage==='wait'?'收回':invite&&!d.index&&!d.paused?'先不看':'结束');
    go.hidden=away||(!local&&d.stage==='wait'&&writer);
    go.disabled=waiting;
    text('verse-go',invite?'确定':local&&d.paused?'继续':'暂停');
    panel.dataset.prompt=String(invite);
  }
  function sync(v,ended){
    const previous=duet;
    duet=v??null;
    if(!duet||duet.key!==previous?.key||duet.paused||!duet.present||!atLake()||document.hidden)stopAuto();
    if(duet && solo){
      clearScene();solo.paused=true;pausedSolo=solo;solo=null;
    }
    if(!duet && pausedSolo){clearScene();solo=pausedSolo;pausedSolo=null;}
    if(!solo && (!active() || !duet?.cue || duet.cue.id!==scene?.id))clearScene();
    if(previous && previous.key!==duet?.key){
      const reason=ended?.key===previous.key?ended.reason:'';
      if(previous.author && author?.key===previous.key){
        if(reason==='done' && input.value===author.value)input.value='';
        author=null;
      }
      if(active())toast(reason==='done'?'这一封烟花，你们一起看完了。':
        previous.author?'这次先收起，文字还在草稿里。':reason==='recalled'?peer+' 收起了这条烟花。':'这一场已收起。');
    }
    if(wish.open && previous?.key!==duet?.key)edit();
    paint();
    if(!duet||!active()||!connected()||!duet.present)return;
    const d=duet;
    if(d.cue){
      schedule(d.cue);
    }else if(d.author && d.permit){
      const line=author?.key===d.key && author.lines[d.index];
      if(line)void send('line',d,{permit:d.permit,text:line});
      else void send('cancel',d);
    }else if(!d.author && d.stage==='wait' && auto?.key===d.key && auto.next===d.index){
      auto.next=-1;
      void send('confirm',d);
    }
  }
  async function send(kind,d,more={}){
    const ref=d.turn+':'+kind;
    if(inflight.has(ref))return;
    inflight.add(ref);
    if(kind==='confirm'){waiting=true;go.disabled=true;}
    const result=await lake().send({kind,key:d.key,index:d.index,turn:d.turn,...more});
    inflight.delete(ref);
    if(kind==='confirm'){waiting=false;paint();}
    if(result==='ok'||d.turn!==duet?.turn)return;
    if(result==='early' && kind==='seen'){
      setTimeout(()=>{if(active() && scene?.id===more.cue)void send(kind,d,more);},380);
      return;
    }
    stopAuto();
    if(kind==='line'||kind==='seen')pause();
    toast(result==='lost'?'连接断了一下，请重新确认。':'这一幕还没放，请再试一次。');
    lake().visit();
  }
  go.onclick=()=>{
    if(!active()||waiting||performance.now()-lastClick<400)return;
    lastClick=performance.now();
    if(solo?.paused){nextSolo();return;}
    if(!duet||duet.stage!=='wait'){pause();return;}
    if(duet.author || !duet.present || !connected())return;
    // Explicit, recipient-only consent. Never remember it for another letter.
    auto=all.checked&&!$('verse-choice').hidden?{key:duet.key,next:-1}:null;
    void send('confirm',duet);
  };
  end.onclick=()=>{
    if(solo){finishSolo();return;}
    stopAuto();
    if(duet)void send('cancel',duet);
  };

  function visit(){
    if(!active()){
      stopAuto();clearScene();
      if(solo)solo.paused=true;
    }else void prepare();
    $('write').hidden=!active();
    paint();
  }
  function beat(last){
    if(last===locked)return;
    locked=last;
    if(last && wish.open)wish.close();
    // A shared line may already be scheduled for just after midnight.
    if(last && scene && duet && duet.cue?.start>lake().current())clearScene();
    if(last && solo){solo.paused=true;clearScene();}
    // Midnight temporarily owns the canvas, not the reader's consent. A
    // real leave, pause or connection loss still revokes consecutive viewing.
    $('write').hidden=!active();
    paint();
    if(!locked && duet && connected())sync(duet);
  }
  function compose(){
    if(!active()||wish.open||solo||duet)return;
    if(!wish.showModal){toast('当前浏览器打不开写字窗口，可以换个浏览器再试。');return;}
    paired=!!lake().state().canInvite;
    wish.showModal();
    status(lake().state());edit();
    input.focus({preventScroll:true});
    const fit=()=>{
      const v=window.visualViewport;
      if(!v)return;
      wish.style.setProperty('--vh',v.height+'px');
      wish.style.setProperty('--vy',v.offsetTop+'px');
      wish.toggleAttribute('data-small',v.height<352);
      wish.toggleAttribute('data-tiny',v.height<235);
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
  wish.addEventListener('close',()=>{serial++;composing=false;});
  input.addEventListener('input',()=>{if(!composing)edit();});
  input.addEventListener('compositionstart',()=>{composing=true;light.disabled=true;});
  input.addEventListener('compositionend',()=>{composing=false;edit();});
  input.addEventListener('keydown',e=>{
    if(!composing && !e.isComposing && e.key==='Enter' && (e.ctrlKey||e.metaKey)){
      e.preventDefault();if(!light.disabled)$('compose').requestSubmit();
    }
  });
  document.addEventListener('visibilitychange',visit);
  window.addEventListener('pageshow',e=>{if(e.persisted)visit();});
  $('compose').onsubmit=async e=>{
    e.preventDefault();
    if(sending||composing||!active()||!wish.open||duet)return;
    const lines=edit();
    if(!lines.length)return;
    const together=paired;
    if(together&&!lake().state().canInvite){receipt('等对方也在湖边时再放，字还在。');return;}
    const turn=++serial;
    sending=true;input.readOnly=true;light.disabled=true;
    receipt(together?'正在递出邀请…':'正在点亮…');
    let result='lost';
    try{
      await prepare();
      if(!wish.open||turn!==serial||!active())return;
      if(together){
        const key=lake().nonce();
        author={key,lines,value:input.value};
        result=await lake().send({kind:'offer',key,total:lines.length});
        if(duet?.key===key)result='ok';
        else if(result!=='ok'&&result!=='lost')author=null;
      }else if(!duet){
        solo={lines,total:lines.length,index:0};
        nextSolo();result='ok';
      }else result='busy';
    }finally{sending=false;input.readOnly=false;edit();}
    if(result==='ok'){
      if(wish.open)wish.close();
    }else{
      const error=result==='busy'?'先看完这场烟花吧，文字还在。':
        result==='alone'?peer+' 暂时离开，文字还在。':
        result==='invalid'?'请两边都刷新，再邀请一起看。':'没收到确认，文字还在。请检查网络。';
      if(wish.open)receipt(error);else toast(error);
    }
  };
  return {status,sync,visit,beat};
}
