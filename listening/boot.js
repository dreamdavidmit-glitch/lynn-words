(() => {
  const status=document.getElementById('listen-status'),retry=document.getElementById('listen-retry');
  const show=(message='',action=null)=>{status.textContent=message;status.hidden=!message;retry.hidden=!action;retry.onclick=action;};
  const request=(method,body)=>window.parent.LynnListeningGateway(window,method,body);
  const get=async url=>{
    const res=await fetch(url);
    if(!res.ok)throw Error('资源暂时无法读取。');
    return res.json();
  };
  function publicAudioDirectory(path){
    const u=new URL(path,location.href),root=new URL('../',location.href);
    const host='https://lynn-listening-audio.lynn-words-work.workers.dev';
    const local=u.origin===root.origin&&u.pathname.startsWith(root.pathname+'assets/listening-public/');
    const hosted=u.origin===host&&u.pathname.startsWith('/assets/listening-public/');
    if((!local&&!hosted)||u.search||u.hash||u.username||u.password)throw Error('听力资源配置无效。');
    if(!u.pathname.endsWith('/'))throw Error('读音资源目录配置无效。');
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
    const dir=publicAudioDirectory(pack.audioBase);
    const [remote,book]=await Promise.all([request('GET'),request('CATALOG')]);
    if(remote.packId!==pack.id||book.packId!==pack.id||!Array.isArray(book.lists))throw Error('听力资源与账号配置不一致。');
    const keys=new Set(),ids=new Set(),audioKeys=new Map();
    const lists=book.lists.map(list=>{
      if(!/^A(?:[1-9]|[12]\d|3[0-4])$/.test(list.key)||keys.has(list.key)||!Array.isArray(list.words)||!list.words.length)throw Error('听力单元配置无效。');
      keys.add(list.key);
      const words=list.words.map(w=>{
        if(!/^A\d{1,2}-\d{3,4}[a-z]{0,3}$/.test(w.id)||!w.id.startsWith(list.key+'-')||ids.has(w.id)||w.pair||typeof w.word!=='string'||!w.word||typeof w.meaning!=='string')throw Error('听力词条配置无效。');
        if(!/^[a-f0-9]{32}$/.test(w.audioKey||''))throw Error('听力录音映射无效。');
        ids.add(w.id);audioKeys.set(w.id,w.audioKey);
        return {id:w.id,word:w.word.slice(0,120),meaning:w.meaning.slice(0,300),alts:Array.isArray(w.alts)?w.alts.filter(s=>typeof s==='string').slice(0,12):[],
          say:typeof w.say==='string'?w.say.slice(0,120):undefined,phonetic:typeof w.phonetic==='string'?w.phonetic.slice(0,100):undefined,
          note:typeof w.note==='string'?w.note.slice(0,300):undefined,detail:typeof w.detail==='string'?w.detail.slice(0,300):undefined,
          pos:typeof w.pos==='string'?w.pos.slice(0,24):undefined,tags:Array.isArray(w.tags)?w.tags.filter(t=>['连读','吞音'].includes(t)):[]};
      });
      return {key:list.key,name:list.key,kind:'answers',title:typeof list.title==='string'?list.title.slice(0,80):'',words};
    });
    if(!lists.length)throw Error('该听力词表为空。');
    const prefix='lynn.listening.v2.'+pack.id;
    let cached=JSON.parse(localStorage.getItem(prefix+'.sync')||'null');
    // A monotonic empty revision marks an intentional reset, not a missing row.
    if(remote.progress===null&&remote.revision>0&&cached&&cached.revision<remote.revision){
      localStorage.removeItem(prefix+'.sync');localStorage.removeItem(prefix+'.state');
      cached=null;
    }
    const alreadySaved=cached?.dirty===true&&remote.progress&&cached.progress&&JSON.stringify(cached.progress.state)===JSON.stringify(remote.progress.state);
    let dirty=cached?.dirty===true&&!alreadySaved,revision=dirty?cached.revision:remote.revision;
    let blocked=dirty&&revision!==remote.revision,writing=false,timer;
    let progress=dirty?cached.progress:remote.progress,signature=progress?JSON.stringify(progress.state):null;
    const remember=()=>localStorage.setItem(prefix+'.sync',JSON.stringify({revision,dirty,progress}));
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
        show();
      }catch(e){
        // Revision conflict does not advance the local base and never overwrites remote.
        if(/另一台设备/.test(e.message)){blocked=true;conflict();return;}
        show('网络或登录中断，本机进度已保留。',flush);retry.textContent='重试同步';return;
      }finally{writing=false;}
      if(dirty)timer=setTimeout(flush,300);
    }
    window.VOCAB={lists:[]};window.LISTENING={lists,meta:{audio:pack.id}};
    window.ListeningClient={
      key:prefix+'.state',
      demo:pack.demo===true,
      readPdf:(file,options)=>window.parent.ImportEngine.read(file,options),
      lookups:words=>window.parent.Dictionary.lookupMany(words),
      audio(id){const key=audioKeys.get(id);if(!key)throw Error('找不到该词的读音。');return new URL(key+'.'+pack.audioFormat,dir).href},
      save(state,summary,next=JSON.stringify(state),clockPending){
        if(next===signature)return;
        // Initial empty render is not a learning update.
        if(signature===null&&!Object.keys(state.words||{}).length&&!Object.keys(state.lists||{}).length&&!state.session&&!state.settings.plan.start){
          signature=next;return;
        }
        progress={app:'lynn-listening',state:JSON.parse(next),summary};
        dirty=true;
        remember();
        signature=next;
        if(blocked){conflict();return;}
        // A local clock checkpoint must not turn sustained typing into extra PUTs.
        // Answers and explicit flushes never wait on the clock.
        const autoFlush=()=>{
          if(clockPending?.())timer=setTimeout(autoFlush,500);
          else void flush();
        };
        clearTimeout(timer);timer=setTimeout(autoFlush,500);
      },flush,
      async leave(){
        this.prepareClose?.();
        const deadline=Date.now()+1400;
        while(dirty&&!blocked&&Date.now()<deadline){
          if(!writing){await flush();break;}
          await new Promise(resolve=>setTimeout(resolve,80));
        }
      }
    };
    if(progress)localStorage.setItem(window.ListeningClient.key,JSON.stringify(progress.state));
    else localStorage.removeItem(window.ListeningClient.key);
    if(alreadySaved)remember();
    if(blocked)conflict();
    if(dirty&&!blocked)timer=setTimeout(flush,500);
    addEventListener('online',flush);
    // The engine checkpoints both local copies on pagehide. A parent-frame
    // PUT may be cancelled on unload; resume dirty data on boot or pageshow.
    const engine=document.createElement('script');engine.src='engine.js?v=swell91';engine.onload=()=>{if(!blocked&&!retry.onclick)show();};document.head.append(engine);
  }
  start().catch(e=>{show(e.message,()=>location.reload());retry.textContent='重新打开';});
})();
