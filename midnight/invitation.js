import {mountSky, DURATION} from './sky.js?v=lamps87';

const $ = id => document.getElementById(id);
const cover=$('cover'), theatre=$('theatre'), letter=$('letter'), sharing=$('sharing');
const invitationTitle=$('heading').textContent;
const target=Date.parse('2027-01-01T00:00:00+08:00');
const coastCycle=16.8, previewDuration=14;
// Some in-app browsers drop URL fragments. Default to the invitation that
// was sent to Lynn; an explicit #David still opens the opposite shore.
const host=location.hash.toLowerCase()==='#david';
const personal=!!$('keepsake');
const address=new URL('./',location.href);
address.hash='Lynn';
const greeting='新年快乐，'+(host?'David':'Lynn');
if(personal){
  $('recipient').textContent='For Lynn';
  letter.classList.add('personal');
  $('note').replaceWith($('keepsake').content);
  $('share-heading').textContent=host?'寄给 Lynn':'分享这封邀请函';
  $('blurb').textContent='你在 '+(host?'David':'Lynn')+' 这一岸。请分别从两岸进入，才能看见彼此亮灯。';
  $('other-link').onclick=()=>{
    address.hash=address.hash==='#Lynn'?'David':'Lynn';
    showAddress();
  };
}
function showAddress(){
  const lynn=address.hash==='#Lynn';
  $('link').value=address.href;
  $('copy').textContent='复制 '+(lynn?'Lynn':'David')+' 的邀请链接';
  $('other-link').textContent='换成 '+(lynn?'David':'Lynn')+' 的入口';
  $('result').textContent='';
}
const text=(id,value)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
// Reading is local to this page. The lake stays reachable without finishing the letter.
if (personal) {
  const reader=$('reader'), turn=$('turn');
  turn.hidden=false;
  const atEnd=()=>reader.scrollHeight-reader.scrollTop-reader.clientHeight<2;
  function markPage(){
    if(!letter.open)return;
    const end=atEnd();
    if(turn.classList.contains('back')===end)return;
    turn.classList.toggle('back',end);
    turn.querySelector('span').textContent=end?'回到开头':'继续读';
  }
  turn.onclick=()=>{
    const overlap=parseFloat(getComputedStyle(reader).lineHeight)*1.25;
    const top=atEnd()?0:reader.scrollTop+Math.max(1,reader.clientHeight-overlap);
    reader.scrollTo({top,behavior:motion.matches?'auto':'smooth'});
  };
  reader.addEventListener('scroll',markPage,{passive:true});
  if('ResizeObserver' in window)new ResizeObserver(markPage).observe(reader);
  else window.addEventListener('resize',markPage);
}
const formatTime=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  .map(x=>String(x).padStart(2,'0')).join(' : ');
let shore=null, precision=false;
let skew=0, sampledAt=0, checking=false, active=true, replay=null, demo=null, chapter=-1;
let watching=false, state='', timer=0, notice=0, sky=null, locked=false;
const current=()=>Date.now()+skew;
const relative=()=> (current()-target)/1000;
const local=()=>performance.now()/1000;
const since=local();
const announce=value=>text('announce',value);
function toast(value){
  clearTimeout(notice);announce(value);text('toast',value);
  $('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,3400);
}
// A fresh same-origin date header corrects badly set device clocks. Never
// block the letter, poll an account endpoint, or step a running finale back.
async function checkClock(){
  if(precision || checking || !active || document.hidden || navigator.onLine===false) return;
  const start=Date.now(), t=relative();
  if(start-sampledAt<30000 || (t>=-14 && t<DURATION))return;
  checking=true;sampledAt=start;
  const abort=new AbortController(), cancel=setTimeout(()=>abort.abort(),2200);
  try{
    // This 355-byte same-origin asset also works on proxies which terminate
    // HEAD responses early. Consume it so no abandoned request is left.
    const res=await fetch('./seal.svg?time='+start,{cache:'no-store',credentials:'omit',signal:abort.signal});
    if(!res.ok || !(await res.arrayBuffer()).byteLength)return;
    const end=Date.now(), stamp=Date.parse(res.headers.get('Date'));
    if(!Number.isFinite(stamp) || end-start>1800 || Number(res.headers.get('Age'))>0) return;
    if(precision || (relative()>=-14 && relative()<DURATION))return;
    const offset=stamp+500-(start+end)*.5;
    skew=Math.abs(offset)>950?offset:0;
    update();
  }catch{/* The UTC target still works offline on the device clock. */}
  finally{checking=false;clearTimeout(cancel);}
}
function sample(){
  const t=relative();
  if(!watching)return {kind:'cover',time:precision?((t%16.9)+16.9)%16.9:local()-since+1.15};
  if(t>=-10 && t<DURATION)return {kind:'show',time:t};
  if(replay!==null)return {kind:'show',time:local()-replay};
  if(demo!==null)return {kind:'preview',time:local()-demo};
  return {kind:'coast',time:((t+coastCycle)%coastCycle+coastCycle)%coastCycle};
}
function enter(focus=true){
  if(watching)return;
  watching=true;
  cover.hidden=true;theatre.hidden=false;
  document.body.dataset.view='watch';
  text('post','看邀请函');$('mail').setAttribute('aria-label','再读邀请函');
  window.scrollTo(0,0);
  if(focus)$('tap').focus({preventScroll:true});
  shore?.visit();
}
function closePaper(d){
  if(d.open)d.close();
}
function go(){
  closePaper(letter);
  enter();
  if(relative()>=DURATION && replay===null && !shore?.play('replay'))replay=local()+1.20;
  update(true);
}
function openPaper(d){
  if(d.open)return;
  if(d===letter){
    const t=relative();
    text('join-label',watching?'回到湖边':t>=DURATION?'重看零点的烟花':t>=-10?'去看烟花':host?'去湖边等她':'一起等零点');
  }
  if(d===sharing) {
    address.hash='Lynn';
    showAddress();
  }
  if(!d.showModal){if(d===letter)go();else window.prompt('复制邀请链接',address.href);return;}
  d.showModal();d.scrollTop=0;sky?.pause(true);echo?.pause();shore?.visit();
}
for (const d of [letter,sharing]){
  d.querySelector('.exit').onclick=()=>closePaper(d);
  d.addEventListener('click',e=>{if(e.target===d)closePaper(d);});
  d.addEventListener('close',()=>{if(!letter.open&&!sharing.open){sky?.pause(false);shore?.visit();}});
}
$('mail').onclick=$('open').onclick=()=>openPaper(letter);
$('share').onclick=()=>openPaper(sharing);
$('jump').onclick=go;
$('join').onclick=()=>watching?closePaper(letter):go();
$('link').onclick=()=>$('link').select();
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(address.href);
    text('result','邀请链接已复制，粘贴到聊天里就好。');
  }catch{
    $('link').focus();$('link').select();$('link').setSelectionRange(0,address.href.length);
    text('result','已选中链接，请长按或用 Ctrl / ⌘ + C 复制。');
  }
};
if(navigator.share) {
  $('native').hidden=false;
  $('native').onclick=async()=>{
    try{
      await navigator.share({title:invitationTitle,text:relative()<0?'12 月 31 日 23:59，湖边见。':'一起重看零点的烟花吧。',url:address.href});
      if(sharing.open)closePaper(sharing);
    }catch(e){if(e.name!=='AbortError')text('result','这里暂时打不开分享菜单，请复制链接。');}
  };
}
function update(repaint=false){
  clearTimeout(timer);
  if(!active||document.hidden)return;
  const t=relative(), near=t>=-10 && t<DURATION;
  if (near && (!locked || (t>=0 && state==='last'))) {
    locked=true;
    closePaper(sharing);closePaper(letter);
    demo=replay=null;sky?.clearTaps();
    enter(document.activeElement!==document.body);repaint=true;
  }
  if(!near)locked=false;
  if(letter.open)text('join-label',watching?'回到湖边':t>=DURATION?'重看零点的烟花':host?'去湖边等她':'一起等零点');
  if(replay!==null && local()-replay>=DURATION)replay=null;
  if(demo!==null && local()-demo>=previewDuration)demo=null;
  if(!watching) {
    if(t>=DURATION){
      text('heading','再看一次烟花吧');
      text('when','2027 · 那一晚的零点，留在了这里');
      text('open-label','读跨年邀请函');text('fast','重看零点的烟花');
      $('jump').removeAttribute('aria-label');
    } else {
      text('heading',invitationTitle);
      text('when',t>=-86400?'今晚 23:59 · 北京时间':'12 月 31 日 · 北京时间 23:59');
      text('open-label','拆开邀请函');text('fast',sky?'直接去湖边':'去湖边倒数');
    }
  }
  const playing=sample();
  const beat=!watching?'cover':playing.kind==='show'?(playing.time<0?'last':'show'):
    t>=DURATION?'after':playing.kind==='preview'?'preview':'waiting';
  const changed=beat!==state;
  if(changed) {state=beat;document.body.dataset.beat=beat;}
  if(watching){
    const last=beat==='last',show=beat==='show',after=beat==='after';
    const sec=Math.max(0,Math.ceil(-t));
    const rehearsal=demo!==null, again=replay!==null;
    let cap='',headline='',words='';
    if(last) {
      cap=again?'重看零点':'和你一起倒数';
      headline=String(Math.ceil(-playing.time));
    }else if(show||after){
      cap=again?'2027 · 零点回放':'2027 · 元旦';
      headline=greeting;
      if(after||playing.time>=36)words='明年见，变成了今天见。';
    }else{
      cap='距离 2027 · 北京时间零点';
      headline=sec>86400?Math.floor(sec/86400)+' 天 '+formatTime(sec%86400):formatTime(sec);
    }
    text('caption',cap);text('clock',headline);text('afterword',words);
    shore?.beat(last);
    $('play').hidden=last||show&&!again||!sky;
    text('play-label',again?'结束回放':after?'重看零点烟花':rehearsal?'结束试放':'试放一场烟花');
    $('hint').hidden=last||show||rehearsal||!sky;
    if(!last&&!show)text('hint',after?'轻点夜空，放一朵烟花':'轻点夜空放烟花 · 零点自动开场');
    if(changed)announce(last?cap:show?greeting:after?'跨年烟花可以重看了':'已到湖边，零点自动开始。');
  }
  if(motion.matches && beat==='show'){
    const frame=playing.time<14.55?0:playing.time<21.68?1:playing.time<27?2:3;
    if(frame!==chapter){repaint=true;chapter=frame;}
  }
  if(changed||repaint)sky?.refresh();
  if(t>=-90 && t<-85)checkClock();
  // Each tick realigns to a full second. Bounded background use, with no
  // chain of accumulated frame deltas even after the phone sleeps.
  const next=(!watching && t>=DURATION)?0:(!watching && t<-90)?Math.min(60000,(-90-t)*1000):
    Math.max(24,1008-((playing.kind==='show'&&replay!==null?(local()-replay)*1000:current())%1000+1000)%1000);
  if(next)timer=setTimeout(update,Math.max(next,28));
}
$('play').onclick=()=>{
  const t=relative();
  if(t>=-10&&t<DURATION)return;
  if(shore?.play(replay!==null||demo!==null?'stop':t>=DURATION?'replay':'preview'))return;
  if(t>=DURATION)replay=replay===null?local()+1.2:null;
  else demo=demo===null?local()+1.1:null;
  sky?.clearTaps();
  if(motion.matches)sky?.vary();
  update(true);
};
let tapStamp=-999;
$('tap').onclick=e=>{
  if(!sky || performance.now()-tapStamp<205) return;
  tapStamp=performance.now();
  const rect=$('sky').getBoundingClientRect();
  const u=e.detail?(e.clientX-rect.left)/rect.width:.5, v=e.detail?(e.clientY-rect.top)/rect.height:.4;
  if(shore?.tap(u,v*rect.height/(sky.waterline()||rect.height)))return;
  sky.send(u,v);
  if(motion.matches)boom('peony');
};

// One locally made lake echo, loaded only on request. A regular media element
// also works on devices without AudioContext. Do not stack sound on rapid taps.
let echo, audible=false, lastBoom=-2, localClip='', recovering=null, soundVersion=0;
function soundState(enabled) {
  audible=enabled;
  $('audio').setAttribute('aria-pressed',String(enabled));
  $('audio').title=enabled?'关闭烟花声音':'打开烟花声音';
  if(!enabled){soundVersion++;echo?.pause();}
}
function quietFailure(){
  soundState(false);
  toast('这里暂时没有声音，烟花照常绽放。');
}
const canSound=()=>audible&&active&&!document.hidden&&!letter.open&&!sharing.open;
async function downloadClip(){
  // A few players require byte ranges even for a small WAV. If direct
  // playback failed, give the same player the same bytes as a seekable blob.
  const stop=new AbortController(), cancel=setTimeout(()=>stop.abort(),7000);
  try{
    const r=await fetch('./distant.wav',{credentials:'omit',signal:stop.signal});
    if(!r.ok)throw new Error('Audio unavailable');
    const raw=await r.blob();
    if(!raw.size || !raw.type.startsWith('audio/'))throw new Error('Audio unavailable');
    localClip=URL.createObjectURL(raw);
    echo.src=localClip;
  }finally{clearTimeout(cancel);recovering=null;}
}
async function playEcho(){
  const id=soundVersion;
  try{
    if(recovering)await recovering;
    if(!canSound()||id!==soundVersion)return;
    if(echo.currentTime>0)echo.currentTime=0;
    try{await echo.play();}
    catch(error){
      if(error.name==='AbortError'||!canSound()||id!==soundVersion)return;
      if(localClip||error.name==='NotAllowedError')throw error;
      recovering=downloadClip();
      await recovering;
      if(!canSound()||id!==soundVersion)return;
      await echo.play();
    }
    return true;
  }catch(error){
    if(id===soundVersion&&canSound())quietFailure();
    return false;
  }
}
function boom() {
  if(!canSound()||recovering||local()-lastBoom<.56)return;
  lastBoom=local();
  playEcho();
}
function prepareEcho(){
  if(!echo)echo=new Audio('./distant.wav');
}
// Start decoding on the explicit sound gesture, not on page load. Avoid an
// initial seek while the player is still finding the start of a local clip.
$('audio').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)prepareEcho();});
$('audio').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')prepareEcho();});
$('audio').onclick=async()=>{
  if(audible){
    soundState(false);toast('已静音');return;
  }
  prepareEcho();
  soundState(true);
  lastBoom=local();
  if(echo.error)echo.load();
  if(await playEcho()&&canSound())toast('已打开轻柔的烟花声');
};
function wake(){
  clearTimeout(timer);
  const sleep=!active||document.hidden;
  sky?.pause(sleep||letter.open||sharing.open);
  if(sleep)echo?.pause();
  if(!sleep){update(true);checkClock();}
}
window.addEventListener('pagehide',e=>{
  active=false;wake();
  if(!e.persisted&&localClip){URL.revokeObjectURL(localClip);localClip='';}
});
window.addEventListener('pageshow',()=>{active=true;wake();});
document.addEventListener('visibilitychange',wake);
window.addEventListener('online',checkClock);
try{
  sky=mountSky($('sky'),{sample,boom,water:()=>{
    const scenery=$('lake').querySelector('picture');
    const edge=matchMedia('(max-aspect-ratio: 9/10)').matches?.821:.786;
    return 1-(1-edge)*scenery.clientHeight/Math.max(1,$('sky').clientHeight);
  }});
}catch{/* The invitation and countdown remain available without a canvas. */}
if(!sky){
  $('tap').disabled=true;
  text('fast','去湖边倒数');
  toast('暂时画不出烟花，仍可读信和倒数。');
}
update(true);
checkClock();

if(personal) {
  // Network and special effects are optional enhancements. Never make a
  // connection a prerequisite for opening the already authenticated letter.
  let loading=false, attempts=0, retry=0;
  const attach=async()=>{
    if(shore||loading||document.hidden||navigator.onLine===false)return;
    clearTimeout(retry);
    loading=true;
    const suffix=attempts?'&retry='+attempts:'';
    try{
      // Fetch in parallel and give failed module loads a fresh URL on retry.
      const [{joinShores},{connectLake}]=await Promise.all([
        import('./shore.js?v=verses88'+suffix),import('./lantern.js?v=verses88'+suffix)
      ]);
      shore=joinShores({
        host,boom,toast,announce,connectLake,
        atLake:()=>watching && !letter.open && !sharing.open,
        setClock(value){
          const first=!precision;
          precision=true;
          const change=value-Date.now();
          if(first || Math.abs(change-skew)>8){skew=change;update(true);}
        },
        play(mode,startAt){
          const t=relative();
          if(t>=-10 && t<DURATION)return;
          replay=mode==='replay'?startAt/1000:null;
          demo=mode==='preview'?startAt/1000:null;
          sky?.clearTaps();
          if(motion.matches)sky?.vary();
          update(true);
        },
        burst(u,v,seed,startAt){
          sky?.together(u,v,seed,startAt);
          if(motion.matches)boom('peony');
        }
      });
      shore.beat(state==='last');
      clearTimeout(retry);
    }catch{
      attempts++;
      if(attempts===1)toast('在找对岸的灯，仍可读信和看烟花。');
      if(attempts<4)retry=setTimeout(attach,1500*attempts);
      else toast('暂时没连上对岸，请刷新重试。');
    }finally{loading=false;}
  };
  function restore(){if(!shore&&!document.hidden)attach();}
  addEventListener('online',restore);
  addEventListener('pageshow',restore);
  document.addEventListener('visibilitychange',restore);
  attach();
}
