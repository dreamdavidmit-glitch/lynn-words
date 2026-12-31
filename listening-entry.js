(() => {
  const base=new URL('.',document.currentScript.src), moduleUrl=new URL('listening/',base);
  let overlay,frame,closeButton,opener,available=false,closing=false;
  // One explicit return, one resume. Never retain a child document or write the text.
  let copy, revision;
  function forgetCopy(){copy=null;}
  window.addEventListener('pagehide',forgetCopy);
  window.addEventListener('offline',forgetCopy);
  document.addEventListener('submit',e=>{if(e.target.matches?.('[data-sync-form]'))forgetCopy();},true);
  const service='/lynn/listening/state',catalog='/lynn/listening/catalog';
  window.LynnListeningGateway=async (child,method,payload)=>{
    if(!overlay||!frame||child!==frame.contentWindow||!window.LynnSync?.connected())throw Error('请重新登录小词窝。');
    if(!['GET','PUT','CATALOG'].includes(method))throw Error('同步请求无效。');
    const options=method!=='PUT'?{cache:'no-store'}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)};
    const owner=frame;
    if(method==='PUT')revision=null;
    const data=await (await window.LynnSync.dailyRequest(method==='CATALOG'?catalog:service,options)).json();
    if(owner===frame && method!=='CATALOG'){
      revision=data?.revision;
      if(method==='GET' && copy?.revision!==revision)forgetCopy();
    }
    return data;
  };
  function remember(open){
    const u=new URL(location.href);
    if(open)u.searchParams.set('module','listening');else u.searchParams.delete('module');
    history.replaceState(null,'',u);
  }
  async function close(keepCopy=false){
    if(!overlay||closing)return;
    closing=true;
    const prior=overlay;
    closeButton.disabled=true;
    forgetCopy();
    if(keepCopy && navigator.onLine && window.LynnSync?.connected()){
      const detail={};
      frame.contentDocument?.dispatchEvent(new CustomEvent('lynn-copy-leave',{detail}));
      if(detail.key && detail.value)copy=detail;
    }
    try{
      await Promise.race([frame?.contentWindow?.ListeningClient?.leave?.(),new Promise(resolve=>setTimeout(resolve,1500))]);
    }catch{}
    if(copy && Number.isSafeInteger(revision) && revision>0)copy.revision=revision;
    else forgetCopy();
    prior.close();prior.remove();overlay=frame=null;
    closing=false;remember(false);opener?.focus({preventScroll:true});
  }
  function open(button){
    if(!available||overlay||!window.LynnSync?.connected()||document.querySelector('.daily-welcome,.sync-modal,[aria-modal="true"]'))return;
    opener=button;
    overlay=document.createElement('dialog');overlay.setAttribute('aria-label','Lynn 的听力');
    overlay.style.cssText='box-sizing:border-box;border:0;padding:0;width:min(1230px,100%);max-width:none;height:100dvh;max-height:none;background:#faf6fd;color:#4b3b5e;display:grid;grid-template-rows:auto minmax(0,1fr);overflow:hidden';
    overlay.innerHTML='<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;padding:6px clamp(10px,3vw,22px);padding-top:max(6px,env(safe-area-inset-top));border-bottom:1px solid #eadcf0;background:#fcf8ff"><button type="button" class="btn secondary compact" style="min-height:44px;white-space:normal">← 返回小词窝</button><strong style="color:#735397">Lynn · 听力练习</strong></div>';
    closeButton=overlay.querySelector('button');closeButton.onclick=()=>close(true);
    overlay.addEventListener('cancel',e=>{e.preventDefault();close();});
    frame=document.createElement('iframe');frame.title='Lynn 的听力练习';frame.src=moduleUrl;
    frame.style.cssText='display:block;width:100%;height:100%;min-height:0;border:0';
    revision=null;
    frame.addEventListener('lynn-copy-resume',e=>{
      if(closing||e.target!==frame||e.detail?.doc!==frame.contentDocument)return;
      const prior=copy;forgetCopy();
      if(prior && navigator.onLine && window.LynnSync?.connected() &&
         prior.revision===revision && prior.key===e.detail.key)e.detail.value=prior.value;
    },{once:true});
    overlay.append(frame);document.body.append(overlay);overlay.showModal();remember(true);
  }
  // Home owns the button. Watch modal removal only while a deep link is
  // waiting, not every message, animation and word shown during the visit.
  let waiting;
  function scan(){
    waiting?.disconnect();
    const box=document.querySelector('.learning-focus .focus-actions');if(!available||!box)return;
    let button=box.querySelector('[data-lynn-listening]');
    if(!button){button=document.createElement('button');button.type='button';button.className='btn secondary';button.dataset.lynnListening='';
      button.textContent='听力练习';button.onclick=()=>open(button);box.append(button);}
    if(overlay || new URL(location.href).searchParams.get('module')!=='listening')return;
    open(button);
    if(!overlay && document.querySelector('.daily-welcome,.sync-modal,[aria-modal="true"]')){
      waiting ??= new MutationObserver(scan);
      waiting.observe(document.body,{childList:true});
    }
  }
  // An offline launch must not lose the listening entry until the next reload.
  // Check the public switch after authentication, once plus one bounded retry.
  let checked=false, checking=false, cooling=false, attempts=0;
  async function discover(){
    if(checked||checking||cooling||attempts>=2||navigator.onLine===false||!window.LynnSync?.connected())return;
    checking=true;attempts++;
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),10000);
    try{
      const response=await fetch(new URL('resource.json',moduleUrl),{cache:'no-store',signal:request.signal});
      if(!response.ok)throw Error('listening config');
      available=!!(await response.json())?.pack;
      checked=true;
    }catch{
      // A home repaint or sync event must not spend the retry early.
      if(attempts<2 && navigator.onLine!==false){
        cooling=true;
        setTimeout(()=>{cooling=false;discover();},1500);
      }
    }finally{
      clearTimeout(timeout);
      checking=false;
    }
    if(available)scan();
  }
  window.addEventListener('lynn-home-rendered',()=>{scan();discover();});
  window.addEventListener('online',()=>{attempts=0;discover();});
  window.addEventListener('lynn-sync-status',()=>{
    if(!window.LynnSync?.connected()){
      attempts=0;
      forgetCopy();
      if(overlay)close();
    }else if(!checked)discover();
    else if(!overlay && available && new URL(location.href).searchParams.get('module')==='listening')scan();
  });
  discover();
})();
