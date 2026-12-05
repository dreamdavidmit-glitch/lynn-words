(() => {
  const status=document.getElementById('listen-status'),retry=document.getElementById('listen-retry');
  const show=(message,action)=>{status.textContent=message;retry.hidden=!action;retry.onclick=action||null;};
  const request=(method,body)=>window.parent.LynnListeningGateway(window,method,body);
  const get=async url=>{
    const res=await fetch(url);
    if(!res.ok)throw Error('资源暂时无法读取。');
    return res.json();
  };
  function allowedAsset(path){
    const u=new URL(path,location.href),root=new URL('../',location.href);
    if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname+'assets/listening/')||u.search||u.hash)throw Error('听力资源配置无效。');
    return u;
  }
  async function start(){
    if(window.parent===window||typeof window.parent.LynnListeningGateway!=='function'){
      const a=document.createElement('a');a.href=new URL('../?module=listening',location.href);a.textContent='从小词窝登录';
      show('请先从小词窝登录后再打开听力。');status.after(a);return;
    }
    const {pack}=await get('resource.json');
    if(!pack){show('听力资源尚未启用。');return;}
    if(!/^[a-z0-9-]{1,64}$/.test(pack.id)||!['mp3','wav','m4a','ogg'].includes(pack.audioFormat))throw Error('听力资源配置无效。');
    const [remote,book]=await Promise.all([request('GET'),get(allowedAsset(pack.manifest))]);
    if(remote.packId!==pack.id||book.packId!==pack.id||!Array.isArray(book.lists))throw Error('听力资源与账号配置不一致。');
    const keys=new Set(),ids=new Set();
    const lists=book.lists.map(list=>{
      if(!/^A(?:[1-9]|[12]\d|3[0-4])$/.test(list.key)||keys.has(list.key)||!Array.isArray(list.words)||!list.words.length)throw Error('听力单元配置无效。');
      keys.add(list.key);
      const words=list.words.map(w=>{
        if(!/^A\d{1,2}-\d{3,4}[a-z]{0,3}$/.test(w.id)||!w.id.startsWith(list.key+'-')||ids.has(w.id)||w.pair||typeof w.word!=='string'||!w.word||typeof w.meaning!=='string')throw Error('听力词条配置无效。');
        ids.add(w.id);
        return {id:w.id,word:w.word.slice(0,120),meaning:w.meaning.slice(0,300),alts:Array.isArray(w.alts)?w.alts.filter(s=>typeof s==='string').slice(0,12):[],
          say:typeof w.say==='string'?w.say.slice(0,120):undefined,phonetic:typeof w.phonetic==='string'?w.phonetic.slice(0,100):undefined,
          note:typeof w.note==='string'?w.note.slice(0,300):undefined,detail:typeof w.detail==='string'?w.detail.slice(0,300):undefined,
          pos:typeof w.pos==='string'?w.pos.slice(0,24):undefined,tags:Array.isArray(w.tags)?w.tags.filter(t=>['连读','吞音'].includes(t)):[]};
      });
      return {key:list.key,name:list.key,kind:'answers',title:typeof list.title==='string'?list.title.slice(0,80):'',words};
    });
    if(!lists.length)throw Error('该听力词表为空。');
    const prefix='lynn.listening.v2.'+pack.id;
    const cached=JSON.parse(localStorage.getItem(prefix+'.sync')||'null');
    let revision=remote.revision,dirty=cached?.dirty===true,blocked=dirty&&cached.revision!==revision,writing=false,timer;
    let progress=dirty?cached.progress:remote.progress,signature=progress?JSON.stringify(progress.state):null;
    const remember=()=>localStorage.setItem(prefix+'.sync',JSON.stringify({revision:blocked?cached.revision:revision,dirty,progress}));
    function download(){
      const u=URL.createObjectURL(new Blob([JSON.stringify(progress,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=u;a.download='Lynn-听力待同步-'+pack.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
    }
    const conflict=()=>{
      show('云端已有新版本；本机记录保留，未覆盖云端。',download);
      retry.textContent='导出本机记录';
    };
    async function flush(){
      clearTimeout(timer);
      if(!dirty||blocked||writing)return;
      writing=true;
      const sent=progress;
      try{
        const data=await request('PUT',{packId:pack.id,revision,progress:sent});
        if(!Number.isSafeInteger(data.revision)||data.revision!==revision+1)throw Error('同步版本回执无效。');
        revision=data.revision;dirty=progress!==sent;remember();
        show(dirty?'正在保存新的听力进度…':'听力进度已同步。');
      }catch(e){
        // Revision conflict does not advance the local base and never overwrites remote.
        if(/另一台设备/.test(e.message)){blocked=true;conflict();return;}
        show('网络或登录中断，本机进度已保留。',flush);retry.textContent='重试同步';return;
      }finally{writing=false;}
      if(dirty)timer=setTimeout(flush,300);
    }
    const dir=allowedAsset(pack.audioBase.endsWith('/')?pack.audioBase:pack.audioBase+'/');
    window.VOCAB={lists:[]};window.LISTENING={lists,meta:{audio:pack.id}};
    window.ListeningClient={
      key:prefix+'.state',
      demo:pack.demo===true,
      readPdf:(file,options)=>window.parent.ImportEngine.read(file,options),
      lookups:words=>window.parent.Dictionary.lookupMany(words),
      audio(id){return new URL(encodeURIComponent(id)+'.'+pack.audioFormat,dir).href},
      save(state,summary){
        const next=JSON.stringify(state);
        if(next===signature)return;
        // Initial empty render is not a learning update.
        if(signature===null&&!Object.keys(state.words||{}).length&&!Object.keys(state.lists||{}).length&&!state.session&&!state.settings.plan.start){
          signature=next;return;
        }
        signature=next;progress={app:'lynn-listening',state:JSON.parse(next),summary};
        dirty=true;
        localStorage.setItem(prefix+'.sync',JSON.stringify({revision:blocked?(cached?.revision??revision):revision,dirty,progress}));
        if(blocked){conflict();return;}
        show('正在保存听力进度…');
        clearTimeout(timer);timer=setTimeout(flush,500);
      },flush
    };
    if(progress)localStorage.setItem(window.ListeningClient.key,JSON.stringify(progress.state));
    else localStorage.removeItem(window.ListeningClient.key);
    if(blocked)conflict();else show(pack.demo===true?'隔离原创样本 · 非正式题库':'听力进度与四级分开保存。');
    if(dirty&&!blocked)timer=setTimeout(flush,500);
    addEventListener('online',flush);
    addEventListener('pagehide',flush);
    const engine=document.createElement('script');engine.src='engine.js?v=2';document.head.append(engine);
  }
  start().catch(e=>{show(e.message,()=>location.reload());retry.textContent='重新打开';});
})();
