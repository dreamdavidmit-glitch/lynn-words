(() => {
  const base=new URL('.',document.currentScript.src), moduleUrl=new URL('listening/',base);
  let overlay,frame,closeButton,opener,available=false,closing=false;
  const service='/lynn/listening/state',catalog='/lynn/listening/catalog';
  window.LynnListeningGateway=async (child,method,payload)=>{
    if(!overlay||!frame||child!==frame.contentWindow||!window.LynnSync?.connected())throw Error('请重新登录小词窝。');
    if(!['GET','PUT','CATALOG'].includes(method))throw Error('同步请求无效。');
    const options=method!=='PUT'?{cache:'no-store'}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)};
    return (await window.LynnSync.dailyRequest(method==='CATALOG'?catalog:service,options)).json();
  };
  function remember(open){
    const u=new URL(location.href);
    if(open)u.searchParams.set('module','listening');else u.searchParams.delete('module');
    history.replaceState(null,'',u);
  }
  async function close(){
    if(!overlay||closing)return;
    closing=true;
    const prior=overlay;
    closeButton.disabled=true;
    try{
      await Promise.race([frame?.contentWindow?.ListeningClient?.leave?.(),new Promise(resolve=>setTimeout(resolve,1500))]);
    }catch{}
    prior.close();prior.remove();overlay=frame=null;
    closing=false;remember(false);opener?.focus({preventScroll:true});
  }
  function open(button){
    if(!available||overlay||!window.LynnSync?.connected()||document.querySelector('.daily-welcome,.sync-modal,[aria-modal="true"]'))return;
    opener=button;
    overlay=document.createElement('dialog');overlay.setAttribute('aria-label','Lynn 的听力');
    overlay.style.cssText='box-sizing:border-box;border:0;padding:0;width:min(1230px,100%);max-width:none;height:100dvh;max-height:none;background:#faf6fd;color:#4b3b5e;display:grid;grid-template-rows:auto minmax(0,1fr);overflow:hidden';
    overlay.innerHTML='<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;padding:6px clamp(10px,3vw,22px);padding-top:max(6px,env(safe-area-inset-top));border-bottom:1px solid #eadcf0;background:#fcf8ff"><button type="button" class="btn secondary compact" style="min-height:44px;white-space:normal">← 返回小词窝</button><strong style="color:#735397">Lynn · 听力练习</strong></div>';
    closeButton=overlay.querySelector('button');closeButton.onclick=close;
    overlay.addEventListener('cancel',e=>{e.preventDefault();close();});
    frame=document.createElement('iframe');frame.title='Lynn 的听力练习';frame.src=moduleUrl;
    frame.style.cssText='display:block;width:100%;height:100%;min-height:0;border:0';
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
  window.addEventListener('lynn-home-rendered',scan);
  fetch(new URL('resource.json',moduleUrl),{cache:'no-store'})
    .then(r=>r.ok?r.json():null).then(config=>{available=!!config?.pack;scan();}).catch(()=>{});
  window.addEventListener('lynn-sync-status',()=>{
    if(overlay && !window.LynnSync?.connected())close();
    else if(!overlay && available && new URL(location.href).searchParams.get('module')==='listening')scan();
  });
})();
