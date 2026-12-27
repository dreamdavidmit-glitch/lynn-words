(async () => {
  const room=document.querySelector('.david-room');
  const stage=room.querySelector('.room-3d-stage');
  const message=room.querySelector('.david-room-message');
  const season=window.LynnFestivals?.previewQuery?.();
  const back=document.querySelector('.david-room-page header a[href="care.html"]');
  if (back && season) back.search=season;
  const params=new URLSearchParams(location.search);
  const preview=params.get('local-room')==='1' && (location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname));
  document.title=document.querySelector('[data-david-title]').textContent='David 的 3D 房间';
  stage.classList.add('is-loading');
  const endpoint='https://lynn-words-sync.lynn-words-work.workers.dev';
  const adminToken=()=>{try {return sessionStorage.getItem('lynn:careAdminToken');} catch (_) {return null;}};
  // Fetch only the authorised catalogue while the engine is downloading.
  // No photo bodies, no persistent cache, no change to the kitchen access check.
  const session=!preview && adminToken();
  const catalogue=session ? api('/room/photos',{signal:AbortSignal.timeout(20000),cache:'no-store'})
    .then(response=>response.json()).catch(()=>null) : null;
  if(!window.LynnRoom3D)await new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='room3d.bundle.js?v=almanac1';
    script.onload=resolve;script.onerror=()=>reject(Error('房间的 3D 资源暂时没读到。'));document.head.append(script);
  }).catch(async error=>{
    if(!/^https?:$/.test(location.protocol))throw error;
    window.LynnRoom3D=await import('./room3d.js?v=almanac1');
  });
  const engine=window.LynnRoom3D;
  if (!engine?.supportsRoom3D()) {
    stage.classList.remove('is-loading');
    message.textContent='当前浏览器打不开 3D 房间。';
    message.hidden=false;
    return;
  }
  async function api(path,options={}) {
    const credential=adminToken();
    if (!credential) throw Error('请登录关心面板。');
    const response=await fetch(endpoint+path,{
      signal:options.keepalive ? undefined : AbortSignal.timeout(6000),...options,
      headers:{Authorization:`Bearer ${credential}`,...options.headers}
    });
    if (!response.ok) {
      const error=await response.json().catch(()=>null);
      throw Object.assign(Error(error?.error || '房间连接暂时不可用。'),{status:response.status});
    }
    return response;
  }
  if(window.Duo&&!preview)window.Duo.request=async(path,body)=>(await api(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})).json();
  const exchange=preview ? engine.createPreviewRoomExchange('david')
    : adminToken() ? async (body,{leave=false}={})=>{
      const response=await api('/care/room/live',{
        method:leave ? 'DELETE' : 'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),keepalive:leave
      });
      return response.json();
    } : null;
  const getPhoto=async id=>preview ? LynnPreviewPhotos.roomPhoto(id)
    : (await api('/room/photos/'+id,{signal:AbortSignal.timeout(30000),cache:'no-store'})).blob();
  const readNotes=preview ? LynnPreviewPhotos.notes : async (id,before)=>{
    const response=await api(`/room/photos/${id}/notes`+(before ? '?before='+before : ''));
    return response.json();
  };
  const postNote=preview ? (...args)=>LynnPreviewPhotos.post('david',...args) : async(id,body,clientId)=>{
    const response=await api(`/room/photos/${id}/notes`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body,clientId})
    });
    return response.json();
  };
  let photos=[], davidPhotos=[], kitchenAuthorized=false;
  if (preview || session) {
    try {
      if (preview) {
        photos=await LynnPreviewPhotos.list();
      } else {
        const result=await catalogue;
        if(!result || session!==adminToken()) throw Error('请重新载入房间。');
        photos=result.photos || [];
        davidPhotos=result.davidPhotos || [];
        kitchenAuthorized=Array.isArray(result.davidPhotos);
      }
    } catch (_) {
      const status=document.querySelector('.david-photo-status');
      status.hidden=false;
      status.querySelector('button').onclick=()=>location.reload();
    }
  }
  const wall=LynnRoomAlbum.createWall(document.querySelector('.david-room-page header'),getPhoto);
  engine.mountRoom3D(stage,{
    together:!preview&&adminToken()?window.Duo?.request:null,exchange, localPreview:preview, liveSpeech:!preview, kitchenEnabled:!preview&&kitchenAuthorized,
    kitchenMail:!preview&&kitchenAuthorized ? async (path,options={})=>
      (await api(path,{...options,headers:options.body?{'Content-Type':'application/json'}:undefined})).json() : null, role:'david', outboxKey:'lynn:glass-outbox:'+(preview?'preview:':'')+'david',
    photoCatalog:[...photos,...davidPhotos],loadPhotoURL:wall.loadFrame,
    photos,davidPhotos,
    onPhoto:photo=>LynnRoomAlbum.open(photo,{photos:photo.owner==='david' ? davidPhotos : photos,loadURL:wall.loadURL,retryPhoto:wall.forget,readNotes,postNote,draftScope:preview ? 'preview-david' : 'david'}),
    startAt:kitchenAuthorized&&params.get('room-look')==='kitchen-door' ? 'kitchen-door' : params.get('room-style')==='christmas' ? 'david-festival' : preview && ['david-festival','david-window','david-sofa','lynn-sofa','fog-window','david-fog-window','entry','entry-inside','hall-board','shared-dusk'].includes(params.get('room-look')) ? params.get('room-look') : 'david',
    owned:['bed','lamp','rug','plant','outfit'],
    theme:params.get('room-style')==='christmas' ? 'christmas' : preview && params.get('room-style')==='everyday' ? ''
      : window.LynnChristmas?.info?.() ? 'christmas' : window.LynnFestivals?.info?.()?.slug || ''
  });
  stage.classList.remove('is-loading');
  window.addEventListener('pagehide',event=>{
    if(!event.persisted) wall.destroy();
  });
})().catch(error=>{
  document.querySelector('.room-3d-stage')?.classList.remove('is-loading');
  const message=document.querySelector('.david-room-message');
  message.textContent=error.message || '房间暂时没打开。';
  message.hidden=false;
});
