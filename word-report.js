(() => {
 'use strict';
 const issues=['发音错误','重音不对','开头被截断','像其他语言','机械音明显','释义有误','例句不自然'];
 const played=new Map();
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text||'';return n;};
 function btn(text,fn){
   const a=el('button',text);a.type='button';a.onclick=fn;
   a.className='btn secondary';
   return a;
 }
 // Restore the keyboard target after async controls are disabled or replaced.
 function reveal(target,notice=target){
   if(!target.closest('dialog[open]'))return;
   target.focus({preventScroll:true});
   notice.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function box(title){
   const d=el('dialog');d.setAttribute('aria-label',title);
   d.className='cx-report';
   const body=el('div');body.className='cx-fields';
   const head=el('div');head.className='cx-heading';
   const close=btn('×',()=>d.close());close.setAttribute('aria-label','关闭');close.className='cx-close';
   head.append(el('strong',title),close);body.append(head);
   d.append(body);d.addEventListener('keydown',e=>e.stopPropagation());
   d.onclose=()=>d.remove();document.body.append(d);d.showModal();return body;
 }
 function button(book,ref,word,meaning=''){
   if(!word||!ref)return '';
   const key=encodeURIComponent(JSON.stringify([book,ref,word]));
   const pair=encodeURIComponent(JSON.stringify([word,String(meaning||'')]));
   return (meaning===null?'':'<button type="button" data-gift="'+pair+'" aria-label="送一个词">送词</button>')+'<button type="button" class="cx-flag" data-report="'+key+'" title="反馈读音、释义或例句问题"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4c5-5 9 4 15 0v10c-6 4-10-5-15 0"/></svg>纠错</button>';

 }
 document.addEventListener('click',e=>{
   const target=e.target.closest?.('[data-report]');if(!target)return;
   e.preventDefault();e.stopPropagation();
   const [book,ref,word]=JSON.parse(decodeURIComponent(target.dataset.report));
   const playback=played.get(book==='四级'?word:ref)||'本页尚未记录播放';
   const body=box('词卡纠错');
   const pick=el('select'),note=el('textarea'),message=el('div');
   pick.setAttribute('aria-label','反馈类型');note.setAttribute('aria-label','补充说明');
   for(const label of issues)pick.add(new Option(label,label));
   note.maxLength=300;note.rows=3;note.placeholder='可选，比如：应该读作动词，重音在后面';
   const type=el('label','问题类型'),desc=el('label','补充说明（选填）');type.append(pick);desc.append(note);
   message.role='status';message.className='cx-notice';message.tabIndex=-1;
   let last='',id;
   const send=btn('提交给 David',async()=>{
     const key=JSON.stringify([pick.value,note.value]);
     if(last!==key){id=crypto.randomUUID();last=key;}
     const data={id,book,ref:String(ref),word,reason:pick.value,note:note.value.trim(),playback};
     send.disabled=pick.disabled=note.disabled=true;message.textContent='正在发送…';
     try{
       if(book.startsWith('词序'))await window.CloudProgress.report(data);
       else await window.parent.LynnSync.dailyRequest('/word-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
       message.textContent='收到啦，已记入纠错清单。';send.remove();reveal(message);
     }catch(err){
       message.textContent='这次没送到，请检查网络和登录状态后重试。';
       send.disabled=pick.disabled=note.disabled=false;send.textContent='重试提交';
       reveal(send,message);
     }
   });
   send.className='btn primary';
   const info=el('div');info.className='cx-info';
   if(word.length>24)info.classList.add('cx-long');
   info.append(el('strong',word),el('small',book+' · '+playback.split(' · ')[0]));
   body.append(info,type,desc,el('small','仅发送词卡、播放来源和你的反馈，不含学习记录。'),send,message);
 },true);
 function manage(request){
   const root=box('词卡纠错'),tabs=el('div'),rows=el('div');
   const dialog=root.parentElement;
   tabs.className='cx-tabs';root.append(tabs,rows);
   let context,stopCurrent=()=>{};
   const clearPlayers=()=>{
     for(const item of rows.children)item.release?.();
     stopCurrent=()=>{};
   };
   dialog.addEventListener('close',()=>{clearPlayers();context?.close().catch(()=>{});},{once:true});
   let serial=0,stage='todo',audioIndex;
   const modes={todo:'待处理',review:'复核中',done:'已处理'};
   const batch=el('div');batch.className='duo-row cx-batch';tabs.after(batch);
   tabs.style.flexWrap='wrap';
   async function original(r){
     if(r.book==='四级'){
       audioIndex ||= await fetch('audio/index.json?v=emma-1').then(res=>res.json());
       const hit=audioIndex[r.word.toLowerCase()],file=typeof hit==='string'?hit:hit?.file;
       if(typeof file==='string'&&/^[a-z0-9_/-]+\.mp3$/i.test(file))return 'audio/'+file+(file==='em84eeb8492554774f02.mp3'?'?v=occasion-us1':'');
     }
     if(r.book==='小窝听力'){
       const key=r.playback.match(/ · ([0-9a-f]{32}\.mp3)$/)?.[1];
       if(key)return 'https://lynn-listening-audio.lynn-words-work.workers.dev/assets/listening-public/lynn-cixu-a-v1/'+key;
     }
     if(['词序阅读','词序听力'].includes(r.book)&&/^[a-z0-9_-]+$/i.test(r.ref))return 'https://david-cixu.pages.dev/audio/'+(r.book==='词序阅读'&&r.playback==='本站录音 · Emma1'?'emma/':'')+r.ref+'.mp3';
     throw Error('旧反馈没有可定位的录音，仍可选择本机文件。');
   }
   async function load(closed,page=0,focusIndex=null){
     const n=++serial;clearPlayers();rows.textContent='正在读取…';
     batch.replaceChildren();
     if(!tabs.childElementCount){
       tabs.setAttribute('role','group');
       tabs.setAttribute('aria-label','反馈状态');
       for(const [key,label] of Object.entries(modes)){
         const tab=btn(label,()=>{stage=key;load(key==='done');});
         tab.dataset.stage=key;
         tabs.append(tab);
       }
     }
     for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.stage===stage));
     try{
       const data=await request('?page='+page+'&closed='+Number(closed)+'&stage='+stage);
       if(!dialog.open||n!==serial)return;
       rows.textContent=data.rows.length?'':'这里还没有反馈。';
       const picks=new Map(),count=el('small'),error=el('small');
       count.tabIndex=-1;error.role='status';error.className='cx-notice';
       // Keep this page and its selections intact until the mutation settles.
       const controls=[...tabs.children];
       function action(label,fn){
         const b=btn(label,fn);controls.push(b);return b;
       }
       let busy=false;
       const key=r=>JSON.stringify([r.book,r.ref,r.playback]),groups=new Map();
       for(const r of data.rows){
         const source=key(r);
         if(!groups.has(source))groups.set(source,[]);
         groups.get(source).push(r.id);
       }
       function refresh(){
         const size=[...picks.values()].filter(c=>c.checked).length;
         count.textContent='第 '+(page+1)+' 页 · 本页已选 '+size;
         for(const b of batch.querySelectorAll('button'))b.disabled=busy||!size;
       }
       function lock(value){
         busy=value;
         for(const control of controls)control.disabled=value;
         refresh();
       }
       async function change(ids,next,source,index=-1){
         if(!dialog.open||n!==serial||!ids.length||busy)return;
         lock(true);
         (source.closest('.cx-ticket')||batch).append(error);
         error.textContent='正在处理…';
         try{
           await request('',{ids,stage:next});
         }catch{
           lock(false);
           error.textContent='未确认更新，请检查网络后重试。';
           reveal(source,error);
           return;
         }
         lock(false);
         if(!dialog.open||n!==serial)return;
         const back=data.rows.length===ids.length&&page>0;
         await load(closed,back?page-1:page,back?-1:index);
       }
       const selected=()=>[...picks].filter(([,c])=>c.checked).map(([id])=>id);
       if(data.rows.length)batch.append(count,...Object.keys(modes).filter(k=>k!==stage).map(k=>btn('转为'+modes[k],e=>change(selected(),k,e.currentTarget))),error);
       for(const [index,r] of data.rows.entries()){
         const item=el('section');item.className='cx-ticket';
         const status=el('small');status.role='status';
         const check=el('input');check.type='checkbox';check.setAttribute('aria-label','选择 '+r.word);check.onchange=refresh;
         controls.push(check);picks.set(r.id,check);
         const title=el('label');title.className='cx-choice';
         title.append(check,el('strong',r.word+' · '+r.reason));item.append(title);
         const group=groups.get(key(r));
         if(group.length>1)item.append(action('选中本页同源 '+group.length+' 条',()=>{for(const id of group)picks.get(id).checked=true;refresh();}));
         item.append(el('small',r.book+' · '+r.ref+' · '+r.playback),
           el('small',r.author+' · '+new Date(r.created).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})));
         if(r.note){const note=el('div',r.note);note.className='cx-note';item.append(note);}
         const toggle=action(closed?'重新打开':'标记已处理',e=>change([r.id],closed?'todo':'done',e.currentTarget,index));
         const compare=el('details');
         compare.append(el('summary','新旧录音对听'),el('small','选择本机文件试听，不会上传或替换网站录音。'));
         const release=[];
         const listen=el('div');listen.className='duo-row';compare.append(listen);
         let audio,utterance,turn=0;
         function stop(){
           turn++;audio?.pause();audio?.remove();audio=null;
           if(utterance){window.speechSynthesis?.cancel();utterance=null;}
           status.textContent='';
         }
         release.push(stop);
         listen.append(btn('网站录音',async()=>{
           stopCurrent();stopCurrent=stop;const stamp=++turn;
           try{
             status.textContent='正在读取录音…';
             const url=await original(r);if(turn!==stamp||!compare.open||!dialog.open)return;
             // Use the source URL: some WebKit media backends reject object URLs for valid MP3s.
             audio=new Audio(url);audio.controls=true;audio.setAttribute('playsinline','');
             audio.style.cssText='width:100%;min-width:0;height:42px';
             audio.setAttribute('aria-label','网站录音 · '+r.word);
             audio.onplaying=()=>{if(turn===stamp){audio.dataset.started='yes';status.textContent='正在播放。';}};
             audio.onended=()=>{if(turn===stamp)status.textContent='播放完毕。';};
             audio.onerror=()=>{if(turn===stamp)status.textContent='录音播放失败，请重试或选择本机文件。';};
             listen.append(audio);
             try{await audio.play();}
             catch(e){if(e.name!=='NotAllowedError')throw e;if(turn===stamp)status.textContent='请点播放器上的播放键。';}
           }catch(e){if(turn===stamp)status.textContent=e.message?.startsWith('旧反馈')?e.message:'播放失败，可重试或选择本机文件。';}
         }));
         for(const [lang,label] of [['en-GB','英式'],['en-US','美式']])listen.append(btn('系统'+label,()=>{
           stopCurrent();stopCurrent=stop;
           const synth=window.speechSynthesis,voice=synth?.getVoices().find(v=>v.lang===lang&&v.localService);
           if(!voice){status.textContent='本机还没有就绪的'+label+'语音。';return;}
           utterance=new SpeechSynthesisUtterance(r.word);utterance.lang=lang;utterance.voice=voice;
           utterance.onerror=()=>{if(utterance)status.textContent='系统语音暂不可用。';};
           synth.speak(utterance);
         }));
         function add(label){
           const field=el('div'),file=el('input'),state=el('small');
           file.type='file';file.accept='audio/*';file.setAttribute('aria-label',label);
           field.style='display:grid;gap:6px;margin-top:10px;min-width:0';
           file.style='width:100%;min-width:0;max-width:100%';
           state.role='status';
           let epoch=0,node,audio,url;
           function stop(){
             epoch++;
             if(node){node.onended=null;node.stop();node.disconnect();node=null;}
             audio?.pause();audio=null;
             if(url)URL.revokeObjectURL(url);url='';
             state.textContent='';
           }
           release.push(stop);
           const play=btn('播放'+label,async()=>{
             stopCurrent();stopCurrent=stop;
             const input=file.files[0],turn=++epoch;
             if(!input||input.size>8*1024*1024){state.textContent='请选择 8 MB 以内的录音';return;}
             state.textContent='正在读取…';
             try{
               context??=new (window.AudioContext||window.webkitAudioContext)();
               await context.resume();
               const data=await context.decodeAudioData(await input.arrayBuffer());
               if(turn!==epoch||!compare.open||!dialog.open)return;
               node=context.createBufferSource();node.buffer=data;node.connect(context.destination);
               node.onended=()=>{if(turn===epoch)state.textContent='播放完毕';};
               node.start();state.textContent='正在播放';
             }catch{
               if(turn!==epoch||!compare.open||!dialog.open)return;
               try{
                 url=URL.createObjectURL(input);audio=new Audio(url);
                 audio.onended=()=>{if(turn===epoch)state.textContent='播放完毕';};
                 await audio.play();if(turn===epoch)state.textContent='正在播放';
               }catch{if(turn===epoch)state.textContent='此处无法播放，请换浏览器或录音再试。仍可处理反馈。';}
             }
           });
           play.disabled=true;file.onchange=()=>{stop();play.disabled=!file.files.length;};
           field.append(el('small',label),file,play,state);compare.append(field);
         }
         item.release=()=>release.forEach(fn=>fn());
         compare.ontoggle=()=>{
           if(!compare.open){item.release();return;}
           if(!compare.querySelector('input')){add('原录音');add('候选录音');}
         };
         item.append(compare,toggle,status);rows.append(item);
       }
       refresh();
       if(page||data.more){
         const pager=el('div');pager.className='cx-pager';
         if(page)pager.append(action('上一页',()=>load(closed,page-1,-1)));
         if(data.more)pager.append(action('下一页',()=>load(closed,page+1,-1)));
         rows.append(pager);
       }
       if(focusIndex!==null){
         const next=data.rows[Math.min(focusIndex,data.rows.length-1)];
         if(next)reveal(picks.get(next.id));
         else{
           dialog.scrollTop=0;
           reveal(data.rows.length?count:tabs.querySelector('[aria-pressed=true]'));
         }
       }
     }catch{
       if(!dialog.open||n!==serial)return;
       const retry=btn('读取失败，重试',()=>load(closed,page,focusIndex??-1));
       rows.replaceChildren(retry);reveal(retry);
     }
   }
   load(false);
 }
 window.WordReport={button,manage,heard:(key,v)=>played.set(key,v.slice(0,96))};
})();