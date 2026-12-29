import {formulasFor} from './formula-sky.js';
import {initial,names,kinds,defaults,sceneData,day,stamp,historical,uid,escape as E} from './world.js?v=sky5';
import {top,button as b,note} from './components.js?v=quiet1';
import {connect} from './api.js';
import {soundscape} from './audio.js';
import {edit} from './editor.js?v=polish67';
import {inspect} from './details.js?v=polish67';
import * as panels from './panels.js?v=sky13';
import {journeys} from './journeys.js?v=polish67';
import {extended} from './coordinates.js?v=sky5';
import {completed,introduction} from './first-visit.js?v=polish67';
import {everyday,welcome,mapBodies} from './everyday.js?v=pair1';
const loadScene=()=>import('./scene.js?v=sky13');
const payload=(o)=>o.key||o.id;
const wait=n=>new Promise(resolve=>setTimeout(resolve,n));
export async function openUniverse(fromRoom=false,deep='',trip=''){
  if(document.querySelector('dialog.little-universe'))return;
  const dialog=document.createElement('dialog');
  dialog.className='little-universe';dialog.setAttribute('aria-label','小小宇宙 · Our Little Universe');
  const shell=document.createElement('div'),root=shell.attachShadow({mode:'open'});
  dialog.append(shell);document.body.append(dialog);
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./universe.css?v=quiet1',import.meta.url);
  const ready=new Promise(done=>{css.onload=done;css.onerror=done;});
  const basic=document.createElement('link');basic.rel='stylesheet';basic.href=new URL('./daily.css?v=polish67',import.meta.url);
  const basicReady=new Promise(done=>{basic.onload=done;basic.onerror=done;});
  root.append(css,basic);
  const el=document.createElement('main');el.innerHTML=top+welcome;el.className='simple';root.append(el);
  const get=selector=>root.querySelector(selector);
  const panel=get('#panel'),canvas=get('#cosmos'),notice=get('#notice'),bar=get('#status');
  const heading=get('#heading'),caption=get('#kicker'),panelBody=get('#content');
  let shelfOrigin=null;
  const settings={...defaults,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches};
  const audio=soundscape(settings);
  const abort=new AbortController(),opts={signal:abort.signal},urls=new Set();
  let alive=true,available=false,closeTimer=0,clockOffset=0,revision='',entries=[],timer,coTimer,polling,
    sessionBusy=false,photoURL,initialSettings=true,landed=false,wasOnline=false,coBusy=false;
  const c={get,loadScene,settings,audio,editor:null,scene:null,filters:{},recent:[],timer:0,timeline:null,placing:false,
    waiting:[],invitation:null,joined:null,following:false,viewing:null,panelUpdate:null,
    show,closePanel,dismiss,fold,refresh,draw,notify,media,url,download,pick,create,callout,
    now:()=>Date.now()+clockOffset,
    items:()=>entries.filter(o=>o.kind!=='settings'&&(!c.timeline||historical(o,c.timeline.axis,c.timeline.end,c.timeline.scope))),
    browse:()=>c.chart().concat(c.items().filter(o=>o.kind==='constellation'||Object.hasOwn(extended,o.kind)&&o.kind!=='occasion')),
    find:id=>c.browse().find(o=>o.id===id||o.key===id)||c.items().find(o=>o.id===id),
    error(err){
      if(!alive)return;
      if(err.status===401)return expire();
      if(err.status===404){if(!c.editor)closePanel();refresh(true).catch(()=>{});}
      notify(err.message||'连接暂不可用，请稍后再试。');
    }
  };
  const api=c.api=connect(expire);
  c.savePref=savePref;
  const practice=replay=>introduction({who:c.me,host:el,signal:abort.signal,loadScene,settings,exit,replay});
  c.replayIntro=kind=>practice(kind);
  c.command=(a,id='')=>{if(alive&&!c.switching)action(a,id).catch(c.error);};
  const trips=journeys(c,el,abort.signal);
  c.run=action;c.stopTravel=trips.stop;c.daily=everyday(c,el,opts);
  function notify(text){
    if(!alive)return;
    clearTimeout(closeTimer);notice.textContent=text;notice.hidden=false;
    closeTimer=setTimeout(()=>notice.hidden=true,4200);
  }
  function expire(){if(!alive)return;exit(true);window.alert('登录状态已失效，请重新登录后进入小小宇宙。');}
  function url(blob){const u=URL.createObjectURL(blob);urls.add(u);return u;}
  function clearMedia(){for(const s of urls)URL.revokeObjectURL(s);urls.clear();}
  function download(blob,name){
    const a=document.createElement('a'),href=URL.createObjectURL(blob);
    a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),60000);
  }
  async function media(parent,promise){
    const frame=document.createElement('div');parent.append(frame);
    try{
      const blob=await promise;if(!frame.isConnected||!alive)return;
      const type=blob.type.split('/')[0];
      if(!['image','audio','video'].includes(type))return;
      const view=document.createElement(type==='image'?'img':type);
      if(type!=='image'){view.controls=true;view.preload='metadata';view.playsInline=true;}
      else view.alt='回忆照片';
      view.src=url(blob);frame.append(view);
    }catch{frame.textContent='附件已撤回或暂时无法加载。';}
  }
  function canLeave(){
    if(c.editor?.working){notify('正在保存，请稍等。');return false;}
    return !c.editor?.dirty||confirm('当前修改还没有保存。放弃这些修改？');
  }
  function closePanel(){
    c.dayDispose?.();c.dayDispose=null;trips.beforeClose();notice.hidden=true;
    c.scene?.dates();clearMedia();c.viewing=null;c.panelUpdate=null;
    if(heading.parentNode!==caption.parentNode)caption.after(heading);
    panelBody.replaceChildren();panel.hidden=true;
    el.classList.remove('open','folded');panel.className='';
    canvas.focus({preventScroll:true});
  }
  function dismiss(force=false){
    if(!force&&!canLeave())return false;
    const editing=!!c.editor;c.editor?.dispose();c.editor=null;c.placing=false;
    closePanel();if(editing)draw();
    if(!c.scene&&available&&!c.simple)panels.atlas(c);
    return true;
  }
  function show(title,kicker,html,kind=''){
    if(!alive)return document.createElement('div');
    closePanel();panel.className=kind;
    heading.textContent=title;caption.textContent=kicker;
    const content=document.createElement('div');content.innerHTML=html;panelBody.append(content);
    // A memory's full title reads with the story, not in the two-line navigation slot.
    if(c.simple&&kind==='detail'&&kicker===kinds.star)content.prepend(heading);
    panel.hidden=false;el.classList.add('open');panelBody.scrollTop=0;
    heading.focus({preventScroll:true});return content;
  }
  function fold(place){
    c.placing=place;panel.hidden=true;el.classList.remove('open');el.classList.add('folded');
    get('#callout').innerHTML=b('unfold','继续编辑','edit','','primary');
    draw();if(place)c.scene?.focus(c.editor.draft().id);
  }
  function callout(){
    if(c.editor&&panel.hidden)return;
    const signal=c.items().find(i=>['signal','comet'].includes(i.kind)&&i.author!==c.me&&!i.opened);
    const inv=c.invitation;
    const box=get('#callout');
    box.innerHTML=c.timeline?'':inv&&inv.host!==c.me&&!inv.accepted?b('mode','一起看星空','eye'):
      c.joined?b('mode','共同探索','mode'):!settings.quiet&&signal?b('open',signal.kind==='comet'?'打开彗星信':'打开星光','star',signal.id):
      c.waiting.length&&!settings.quiet?b('mail','查看日期邀请','time'):'';
  }
  // A transient map marker, not an editable universe item or part of exports.
  let latestTwin;
  function twinMarker(star){
    const seed=parseInt(star.id.slice(0,6),16);
    return {id:'twin:'+star.id,kind:'planet',name:'双子星',created:star.opens,twin:true,
      style:{...initial.find(o=>o.id==='memory').style,xyz:[1.4,-5.2,-1.65],size:.96,
        seed:seed%113,tilt:-10-seed%7,color:'#be97ff',rings:true,moons:0,speed:0}};
  }
  function draw(born){
    if(!alive)return;
    const visible=c.items();
    trips.sky();el.classList.toggle('basic',!settings.journeys);
    const lines=visible.filter(i=>i.kind==='constellation'),bodies=c.chart().slice();
    if(c.editor){
      const obj=c.editor.draft();
      const items=obj.kind==='constellation'?lines:c.placing?bodies:null;
      if(items){
        const i=items.findIndex(o=>o.id===obj.id);if(i>=0)items.splice(i,1);
        items.push({...obj,draft:true});
      }
    }
    if(latestTwin&&!c.editor&&!c.timeline&&!c.solo&&!c.director)bodies.push(twinMarker(latestTwin));
    if(settings.quiet)for(let i=bodies.length-1;i>=0;i--)if(['signal','comet'].includes(bodies[i].kind))bodies.splice(i,1);
    if(c.simple&&c.scene&&!c.timeline){
      c.daily.reconcile();
      const solo=c.solo&&bodies.find(o=>o.id===c.solo);
      const frame=solo?[solo]:mapBodies(bodies);
      c.scene.set(frame,solo?[]:lines,born);
    }else c.scene?.set(bodies,lines,born);
    c.scene?.mathStars?.(c.timeline?[]:c.formulas||[]);
    el.classList.toggle('reduced',settings.reduce);callout();
  }
  async function refresh(force=false,born=null){
    if(polling){await polling.catch(()=>{});if(!force||!alive)return;}
    polling=(async()=>{
      const result=await api.state(force?'':revision);if(!alive)return;
      clockOffset=result.now-Date.now();bar.textContent='已同步 · 北京时间';
      el.classList.remove('offline');wasOnline=true;
      if(result.unchanged){
        if(trips.dateChanged()){trips.changes(false,true);draw();}
        return;
      }
      if(c.me&&c.me!==result.who)return expire();
      c.me=result.who;c.other=c.me==='lynn'?'david':'lynn';c.daily.init();
      const old=new Map(entries.map(i=>[i.id,i.version]));
      const current=new Map(result.items.map(i=>[i.id,i.version]));
      const changed=entries.some(i=>current.get(i.id)!==i.version);
      const signal=result.items.find(i=>!old.has(i.id)&&i.author!==c.me&&['signal','comet'].includes(i.kind)&&!i.opened);
      revision=result.revision;entries=result.items;c.waiting=result.waiting;
      c.invitation=result.invitation;
      if(!c.invitation||c.invitation.nonce!==c.joined){trips.receive(null);c.joined=null;c.following=false;c.scene?.follow(null);}
      const prefs=entries.find(i=>i.kind==='settings');
      if(prefs&&(initialSettings||prefs.version!==old.get(prefs.id))){
        const sound=settings.sound;
        Object.assign(settings,prefs.style,{sound});
        if(c.scene)Object.assign(c.scene.photo,{exposure:settings.exposure,bloom:settings.bloom});
        audio.mix();
      }
      initialSettings=false;
      trips.changes(changed,result.items.some(o=>!old.has(o.id)));
      if(!c.editor&&changed&&!panel.hidden&&!c.panelUpdate){
        closePanel();if(c.simple)c.solo=null;
      }
      if(c.editor&&!c.editor.working){
        const target=c.editor.draft();
        if(target.version&&!current.has(c.editor.id)){
          dismiss(true);notify('这条内容已删除。');
        }else c.editor.reconcile();
      }
      c.formulas=await formulasFor(c,entries).catch(()=>[]);
      if(!alive)return;
      draw(born);c.panelUpdate?.();
      if(c.viewing&&entries.some(i=>i.parent===c.viewing&&!old.has(i.id)))pick(c.viewing);
      if(signal&&!settings.quiet&&!c.timeline){
        audio.cue(signal.kind);el.classList.remove('arrival');requestAnimationFrame(()=>el.classList.add('arrival'));
      }
    })();
    try{await polling;}finally{polling=null;}
  }
  function offline(){
    if(!alive)return;
    bar.textContent='连接中断 · 正在重试';el.classList.add('offline');
    if(wasOnline){
      c.formulas=[];wasOnline=false;revision='';
      // A disconnected client cannot verify continued sharing. Hide received data until revalidation.
      entries=entries.filter(o=>o.author===c.me);c.waiting=[];c.invitation=null;
      trips.receive(null);trips.changes(true,false);
      if(!c.editor){closePanel();if(c.simple)c.solo=null;}else c.editor.reconcile();
      c.joined=null;c.following=false;c.scene?.follow(null);
      draw();
    }
  }
  function changeMode(m){
    c.scene?.setMode(m);get('#flight').hidden=m!=='free';
  }
  function pick(id){
    if(!alive||c.director||c.switching)return;
    if(el.classList.contains('observing')){action('restore');return;}
    if(latestTwin&&id==='twin:'+latestTwin.id&&!c.editor){window.Duo.twins(latestTwin);return;}
    const obj=c.find(id);
    if(c.editor)return c.editor.pick(obj);
    if(!obj){if(panel.classList.contains('detail'))c.simple?c.command('back'):dismiss();return;}
    if(c.simple){get('#look').hidden=true;c.daily.select(obj);}
    if(c.timeline&&c.timer){clearInterval(c.timer);c.timer=0;get('[data-u=play]').textContent='播放';}
    const target=obj.kind==='constellation'?obj.style.edges?.[0]?.[0]:obj.id;
    if(target&&!c.scene?.helm)c.scene?.focus(target);
    c.recent=[id,...c.recent.filter(v=>v!==id)].slice(0,8);
    get('#flight').hidden=true;
    audio.cue(id);
    inspect(c,obj).catch(c.error);
  }
  function create(kind,seed={}){
    if(c.timeline)return notify('历史浏览为只读，请先回到现在。');
    if(!kinds[kind]||c.editor)return;
    if(kind==='constellation'&&entries.filter(i=>i.kind==='star').length<2)return notify('创建或共享两颗恒星后，就可以连成星座。');
    edit(c,kind,null,seed);
  }
  async function savePref(){
    const p=entries.find(i=>i.kind==='settings');
    await api.save({id:p?.id||uid(),kind:'settings',event:day(c.now()),version:p?.version||0,op:uid(),name:'偏好',
      audience:'private',style:{...settings,sound:false},detail:{}});
    await refresh(true);notify('偏好已保存。声音每次进入都要由你开启。');
  }
  function present(){
    clearInterval(c.timer);c.timer=0;c.timeline=null;el.classList.remove('time');
    get('#timeline').hidden=true;get('#timeline').replaceChildren();draw();
    if(c.simpleHistory){
      c.simpleHistory=false;c.daily.mode(true);draw();c.scene?.full();c.scene?.skip();
      return c.daily.handle('more');
    }
    if(!c.scene)panels.atlas(c);else if(!panel.hidden)closePanel();
  }
  function skip(){if(landed){c.scene?.skip();c.scene?.skip();}else c.scene?.skip();get('#skip').hidden=true;}
  function room(){
    if(!alive)return;
    el.classList.add('fade-out');
    setTimeout(()=>{
      const david=c.me==='david';exit(true);
      if(david){
        if(location.pathname.endsWith('/david-room.html'))document.querySelector('.room-3d-stage')?.scrollIntoView({block:'center'});
        else location.href='david-room.html'+(window.LynnFestivals?.previewQuery?.()||'');
      }else{
        document.querySelector('.view-picker [data-view="room"]')?.click();
        const stage=document.querySelector('.room-3d-stage');
        if(!stage?.querySelector('canvas'))document.querySelector('[data-companion-action="open-room"]')?.click();
        stage?.scrollIntoView({block:'center',behavior:settings.reduce?'instant':'smooth'});
      }
    },settings.reduce?0:380);
  }
  async function join(action){
    const nonce=action==='invite'?uid():c.invitation?.nonce;
    if(!nonce)return;
    await api.json('/camera',{action,nonce});
    c.joined=action==='leave'?null:nonce;c.following=false;c.scene?.follow(null);
    await refresh(true);c.panelUpdate?.();
  }
  async function co(){
    if(!alive||document.hidden||!c.scene||coBusy||!c.joined||!c.invitation?.accepted)return;
    const sent=trips.send();if(!sent)return;
    const nonce=c.joined;coBusy=true;
    try{
      const result=await api.json('/camera',{action:'pose',nonce,...sent});
      if(!alive||!nonce||nonce!==c.joined)return;trips.receive(result);
      if(c.following&&result.pose)c.scene?.follow(result.pose);
    }catch{trips.receive(null);c.joined=null;c.following=false;c.scene?.follow(null);callout();}
    finally{coBusy=false;}
  }
  async function action(a,id,btn){
    if(a==='exit')return exit();
    if(a==='skip')return skip();
    if(a==='retry')return boot();
    if(a==='dismiss'||a==='back'||a==='homePage'){
      if(!available)return exit();
      if(a==='dismiss'&&!c.simple)return dismiss();
      if(!canLeave())return;
      if(a==='homePage')shelfOrigin=null;
      const handled=await c.daily.handle(a==='dismiss'?'back':a,id);
      if(shelfOrigin&&panel.classList.contains('library')){
        // Use the same row, even if a hint disappeared or another memory arrived.
        const {star,offset}=shelfOrigin;shelfOrigin=null;
        const row=get('#shelf .memory-item[data-id="'+CSS.escape(star)+'"]');
        if(row){
          const targetY=Math.max(0,Math.min(offset,panelBody.clientHeight-row.offsetHeight));
          panelBody.scrollTop+=row.getBoundingClientRect().top-panelBody.getBoundingClientRect().top-targetY;
          row.focus({preventScroll:true});
        }
      }
      return handled;
    }
    if(a==='unfold'){
      c.editor?.capture?.();c.placing=false;draw();el.classList.remove('folded');el.classList.add('open');
      panel.hidden=false;callout();return;
    }
    if(c.editor){
      if(a==='full')c.scene?.full();
      return;
    }
    if(!available)return;
    if(c.timeline&&['new','build','edit','delete','revoke','pin','personal','perspective','realize','settings','mail','land','invite','accept'].includes(a))return notify('请先结束只读历史浏览。');
    if(await c.daily.handle(a,id))return;
    if(!c.timeline&&await trips.action(a,id))return;
    if(c.scene?.local&&['history','tour','walk','land','closer','free','orbit'].includes(a))await c.goView('orbit');
    if(c.scene?.helm&&['history','tour','walk','land','closer','free','orbit'].includes(a))trips.stop();
    if(a==='restore'){
      el.classList.remove('observing');get('#restore').hidden=true;return;
    }
    if(a==='observe'){
      if(!c.scene)return panels.atlas(c);
      closePanel();el.classList.add('observing');get('#restore').hidden=false;
      canvas.focus();return;
    }
    if(a==='atlas'||a==='text'){if(a==='text')el.classList.add('readable');return panels.atlas(c);}
    if(a==='memories'){c.filters={kind:'star'};return panels.atlas(c);}
    if(a==='mail')return panels.postOffice(c);
    if(a==='build')return panels.construction(c);
    if(a==='settings'){panels.preferences(c);return;}
    if(a==='savePref')return savePref();
    if(a==='export'||a==='mine')return panels.mine(c,a==='export');
    if(a==='photo')return panels.photography(c);
    if(a==='mode')return panels.modes(c);
    if(a==='history'){
      if(c.timeline){present();return;}
      el.classList.add('time');return panels.timeline(c);
    }
    if(a==='present')return present();
    if(a==='full'&&c.simple)return c.daily.handle('homePage');
    if(a==='full'){
      c.scene?.follow(null);closePanel();el.classList.remove('readable');get('#flight').hidden=true;c.following=false;
      if(c.scene)c.scene.full();else panels.atlas(c);return;
    }
    if(a==='open'){
      if(btn?.matches('#shelf .memory-item')){
        shelfOrigin={star:id,offset:btn.getBoundingClientRect().top-panelBody.getBoundingClientRect().top};
      }
      return pick(id);
    }
    if(a==='orbit'||a==='free'||a==='freePhoto'){
      if(a==='freePhoto'&&(c.scene?.local||c.scene?.helm)){c.scene.helm?.camera('camera');canvas.focus();return;}
      changeMode(a==='orbit'?'orbit':'free');if(a!=='freePhoto')closePanel();canvas.focus();return;
    }
    if(a==='closer'){closePanel();c.scene?.focus('home');c.scene?.fov(29);return;}
    if(a==='tour'||a==='walk'){
      const selected=a==='tour'?[...panel.querySelectorAll('.tour input:checked')].map(input=>c.find(input.name.slice(5))):[c.find(id)];
      const route=selected.filter(Boolean).flatMap(o=>o.kind==='constellation'?o.style.edges.flat():[o.id]);
      if(!route.length)return notify('请先选择导览目的地。');
      closePanel();c.scene?.guide([...new Set(route)]);notify('自动导览中，拖动星空即可停止。');return;
    }
    if(a==='mood'){if(c.simple){c.solo='mood';draw();}c.scene?.focus('mood');return panels.moon(c,c.timeline?.end||day(c.now()));}
    if(a==='knowledge'){
      if(c.simple){c.solo='knowledge';draw();}
      c.scene?.focus('knowledge');
      return panels.knowledge(c);
    }
    if(a==='land'){
      closePanel();landed=true;audio.cue('land');get('#skip').hidden=false;
      if(c.scene)c.scene.enter(false,room);else room();return;
    }
    if(a==='new')return create(id);
    if(a==='personal'){
      const o=entries.find(i=>i.kind==='personal'&&i.author===c.me);
      const doc=o&&await api.item(o.id);
      if(!alive||c.editor||doc&&!c.find(o.id))return;
      if(c.simple){c.solo=c.me;draw();c.scene?.focus(c.me);}
      return doc?edit(c,'personal',doc):create('personal');
    }
    if(a==='edit'){
      const doc=await api.item(id);if(doc.author===c.me)edit(c,doc.kind,doc);return;
    }
    if(a==='revoke'||a==='delete'){
      const o=c.find(id);if(!o||o.author!==c.me)return;
      if(!confirm(a==='delete'?'要移除这条内容和附件吗？删除后不能恢复。':'撤回分享后，对方将不能继续查看。确定吗？'))return;
      if(a==='delete')await api.del({...o,id});
      else{
        const doc=await api.item(id);
        if(doc.version!==o.version)return notify('内容已更新，请重新打开。');
        await api.save({...doc,op:uid(),audience:'private'});
      }
      closePanel();await refresh(true);if(c.simple)await c.daily.back();notify(a==='delete'?'内容已移除。':'分享已撤回。');return;
    }
    if(a==='perspective')return create('entry',{name:names[c.me]+'’s Perspective',parent:id,event:c.find(id).event});
    if(a==='realize'){
      const wish=await api.item(id);
      return create('star',{name:wish.name,style:{color:wish.style.color,category:'成长'},
        detail:{text:wish.detail.text+'\n\n实现的过程\n',files:[],url:wish.detail.url},wish:id,wishVersion:wish.version});
    }
    if(a==='pin'){
      const o=c.find(id);
      await api.mark(id,'pin',!o.pinned);await refresh(true);pick(id);return;
    }
    if(a==='agree'){
      if(!confirm('同意在这个北京时间开启信件？'))return;
      await api.mark(id,'agree');await refresh(true);notify('约定日期已确认。');return;
    }
    if(['accept','invite','leave'].includes(a))return join(a);
    if(a==='follow'){
      c.following=!c.following;if(!c.following)c.scene?.follow(null);
      c.panelUpdate?.();return;
    }
  }
  function exit(force=false){
    if(!alive||(!force&&!canLeave()))return;
    alive=false;
    if(c.joined&&api.checked())api.json('/camera',{action:'leave',nonce:c.joined}).catch(()=>{});
    trips.destroy();abort.abort();clearTimeout(timer);clearTimeout(closeTimer);clearInterval(coTimer);clearInterval(c.timer);
    c.dayDispose?.();c.editor?.dispose();c.scene?.destroy();audio.close();clearMedia();
    entries=[];c.recent=[];dialog.close();dialog.remove();
    document.documentElement.classList.remove('in-universe');
    window.dispatchEvent(new Event('lynn-universe-closed'));
    if(!c.joined)api.close();else setTimeout(()=>api.close(),2000);
  }
  el.addEventListener('click',event=>{
    const btn=event.target.closest('[data-u]');if(!btn||btn.disabled)return;
    const {u,id}=btn.dataset;
    if(c.director||c.switching||(sessionBusy&&u!=='exit')||landed&&u!=='skip'&&u!=='exit')return;
    action(u,id,btn).catch(c.error);
  },opts);
  for(const btn of get('#flight').querySelectorAll('button')){
    btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);c.scene?.fly(btn.dataset.id,true);};
    btn.onlostpointercapture=()=>c.scene?.fly(btn.dataset.id,false);
  }
  function stepBack(){
    if(el.inert){exit();return;}
    if(c.director){c.director.stop();return;}
    if(panel.hidden&&(c.scene?.helm||c.scene?.local)&&!el.classList.contains('observing')&&!c.editor){c.command('returnSky');return;}
    if(el.classList.contains('observing'))return action('restore');
    if(el.classList.contains('folded'))return action('unfold');
    if(c.simple&&(!panel.hidden||!get('#look').hidden)){c.command('back');return;}
    if(!panel.hidden&&c.scene)dismiss();else if(c.timeline)present();else exit();
  }
  // A browser can stop honouring preventDefault on successive dialog cancels.
  // Walk the nested history one keypress at a time, before native dismissal.
  dialog.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
    const field=e.composedPath()[0];
    if(field?.type==='search'&&field.value)return;
    e.preventDefault();
    if(!e.repeat)stepBack();
  },opts);
  dialog.addEventListener('cancel',e=>{
    e.preventDefault();
    stepBack();
  },opts);
  dialog.addEventListener('close',()=>{
    if(!alive||dialog.open)return;
    // Native back may have closed the sheet despite a cancelled discard prompt.
    if(c.editor?.dirty||c.editor?.working){dialog.showModal();return;}
    exit();
  },opts);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&c.joined){join('leave').catch(()=>{});}
    if(!document.hidden){if(!api.checked())expire();else refresh().catch(offline);}
  },opts);
  window.addEventListener('pagehide',()=>exit(true),opts);
  window.addEventListener('online',()=>refresh(true).catch(offline),opts);
  canvas.addEventListener('webglcontextrestored',()=>{
    if(alive&&!c.scene&&!c.editor&&!c.switching)c.goView('orbit',{recover:true}).catch(c.error);
  },opts);
  canvas.addEventListener('webglcontextlost',event=>{
    if(!alive)return;
    event.preventDefault();c.director?.stop(false);trips.stop();
    const lost=c.scene;c.scene=null;el.classList.add('text-only');
    lost?.destroy(false);if(!c.editor&&!c.simple)panels.atlas(c);
    notify('三维画面已暂停，仍可从图鉴浏览。');
  },opts);
  let failures=0;
  async function poll(){
    if(!alive)return;
    if(document.hidden){timer=setTimeout(poll,6000);return;}
    try{await refresh();failures=0;}catch{failures++;offline();}
    if(alive)timer=setTimeout(poll,Math.min(35000,4500*2**failures));
  }
  async function boot(){
    if(sessionBusy||!alive)return;
    sessionBusy=true;el.setAttribute('aria-busy','true');closePanel();bar.textContent='正在连接…';
    try{
      await refresh(true);if(!alive)return;
      const trained=await completed(c.me);
      if(!alive)return;
      if(!trained){
        if(!await practice(false)||!alive)return false;
        if(!api.checked()){expire();return false;}
        // The user may have stayed in practice while a shared link was withdrawn.
        await refresh(true);if(!alive)return false;
      }
      available=true;
      if(trip&&trip!=='moon')c.daily.mode(true);get('#skip').hidden=c.simple;
      try{
        const {createScene}=await loadScene();if(!alive)return;
        c.scene=createScene(canvas,get('#labels'),settings,pick,false,c);draw();
        if(window.Duo?.twins&&window.Duo.request)window.Duo.api('star').then(({star})=>{
          if(!alive||!star)return;
          latestTwin=star;draw();
        }).catch(()=>{});
        if(fromRoom){c.scene.skip();if(trip!=='moon'&&trip!=='math'&&!deep)c.scene.enter(true,()=>{});}
        canvas.focus({preventScroll:true});
      }catch(err){
        console.warn('Universe renderer unavailable',err);
        el.classList.add('text-only');if(!c.simple)panels.atlas(c);
      }
      if(!deep&&trip==='math')await action('knowledge');
      else if(!deep&&trip==='mail')await action('mail');
      else if(!deep&&trip==='moon')await action('mood');
      else if(!deep&&trip==='memories')await c.daily.handle('memories');
      else if(!deep&&trip==='write'){c.daily.track('memories');c.daily.track('new','star');create('star');}
      if(deep){
        if(c.find(deep))pick(deep);else notify('此内容目前不可见或已撤回。');
      }
      timer=setTimeout(poll,4800);coTimer=setInterval(co,1400);
      setTimeout(()=>{if(!landed&&!c.simple)get('#skip').hidden=true;},2700);
    }catch(e){
      if(!alive)return;
      offline();get('#skip').hidden=true;
      show('星图暂时未能连接','Our Little Universe',note(e.message)+b('retry','重新连接','star')+b('exit','返回'));
    }finally{sessionBusy=false;el.removeAttribute('aria-busy');}
  }
  await Promise.all([ready,basicReady]);document.documentElement.classList.add('in-universe');window.dispatchEvent(new Event('lynn-universe-opened'));dialog.showModal();return boot();
}
