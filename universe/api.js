import {uid} from './world.js';
const api='https://lynn-words-sync.lynn-words-work.workers.dev';
export function connect(onExpire){
  const care=/(?:^|\/)(?:care|david-room)\.html$/.test(location.pathname),controller=new AbortController();
  const initial=care?sessionStorage.getItem('lynn:careAdminToken'):null;
  const checked=()=>care?initial&&sessionStorage.getItem('lynn:careAdminToken')===initial:window.LynnSync?.connected?.();
  async function send(path,init={},external=false){
    if(!checked()){onExpire();throw Error('请先重新登录。');}
    const url=(external?'':'/universe')+path,headers=new Headers(init.headers);
    const timeout=new AbortController(),alarm=setTimeout(()=>timeout.abort(),30000);
    const abort=()=>timeout.abort();
    controller.signal.addEventListener('abort',abort,{once:true});
    try{
      const options={...init,signal:timeout.signal,headers,cache:'no-store',referrerPolicy:'no-referrer'};
      if(care)headers.set('Authorization','Bearer '+initial);
      const res=care?await fetch(api+url,options):external?await window.LynnSync.dailyRequest(url,options):await window.LynnSync.universe(path,options);
      if(res.status===401)onExpire();
      if(!res.ok){
        const message=(await res.json().catch(()=>null))?.error;
        throw Object.assign(Error(message||'暂时无法连接小小宇宙。'),{status:res.status});
      }
      return res;
    }finally{clearTimeout(alarm);controller.signal.removeEventListener('abort',abort);}
  }
  async function json(path,data,method='POST'){
    const init=data===undefined?{}:{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)};
    return (await send(path,init)).json();
  }
  async function state(previous=''){
    const page=await json('/state?since='+encodeURIComponent(previous));
    if(page.unchanged)return page;
    let after=page.next;
    while(after){
      const next=await json('/state?after='+after);
      if(next.revision!==page.revision)throw Error('星图正在变化，稍后将重新同步。');
      page.items.push(...next.items);after=next.next;
    }
    return page;
  }
  async function upload(file,id=uid()){
    if(file.type.startsWith('image/')&&window.LynnRoomPhotoUpload)file=(await window.LynnRoomPhotoUpload.prepare(file)).blob;
    if(file.size>6291456)throw Error('每个视频或音频上限 6 MB，请缩短片段或改用 HTTPS 链接。');
    const res=await send('/files/'+id,{method:'POST',headers:{'Content-Type':file.type},body:file});
    return (await res.json()).id;
  }
  return {state,json,checked,upload,
    item:id=>json('/items/'+id),
    save:doc=>json('/items/'+doc.id,doc,'PUT'),
    del:item=>json('/items/'+item.id,{version:item.version,op:uid()},'DELETE'),
    mark:(id,action,value)=>json('/items/'+id,{action,value},'PATCH'),
    file:async(item,file)=>(await send('/files/'+file+'/'+item)).blob(),
    calendar:async key=>(await send((care?'/care':'')+'/daily/david?'+key,{},true)).json(),
    album:async()=>(await send('/room/photos',{},true)).json(),
    photo:async id=>(await send('/room/photos/'+Number(id),{},true)).blob(),
    async albumSave(blob,date,id){
      if(window.LynnRoomPhotoUpload)blob=(await window.LynnRoomPhotoUpload.prepare(blob)).blob;
      if(!care)return window.LynnSync.uploadRoomPhoto(blob,'小小宇宙',date,id);
      return send('/room/photos?upload='+id,{method:'POST',headers:{'Content-Type':'image/jpeg',
        'X-Photo-Caption':encodeURIComponent('小小宇宙'),'X-Photo-Taken-At':date},body:blob},true);
    },
    close(){controller.abort();}
  };
}
