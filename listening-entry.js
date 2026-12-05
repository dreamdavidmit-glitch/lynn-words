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
    overlay.style.cssText='border:0;padding:0;width:min(1340px,100%);max-width:none;height:100dvh;max-height:none;background:#faf6fd;color:#4b3b5e';
    overlay.innerHTML='<div style="padding:6px 10px;border-bottom:1px solid #eadcf0"><button type="button" class="btn secondary compact">返回小词窝</button></div>';
    closeButton=overlay.querySelector('button');closeButton.onclick=close;
    overlay.addEventListener('cancel',e=>{e.preventDefault();close();});
    frame=document.createElement('iframe');frame.title='Lynn 的听力练习';frame.src=moduleUrl;
    frame.style.cssText='display:block;width:100%;height:calc(100% - 54px);border:0';
    overlay.append(frame);document.body.append(overlay);overlay.showModal();remember(true);
  }
  let scheduled=false;
  function scan(){
    scheduled=false;
    const box=document.querySelector('.learning-focus .focus-actions');if(!available||!box)return;
    let button=box.querySelector('[data-lynn-listening]');
    if(!button){button=document.createElement('button');button.type='button';button.className='btn secondary';button.dataset.lynnListening='';
      button.textContent='听力练习';button.onclick=()=>open(button);box.append(button);}
    if(new URL(location.href).searchParams.get('module')==='listening')open(button);
  }
  new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}).observe(document.body,{subtree:true,childList:true});
  fetch(new URL('resource.json',moduleUrl),{cache:'no-store'})
    .then(r=>r.ok?r.json():null).then(config=>{available=!!config?.pack;scan();}).catch(()=>{});
  window.addEventListener('lynn-sync-status',()=>{if(overlay&&!window.LynnSync?.connected())close();});
})();
