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
 function button(book,ref,word){
   if(!word||!ref)return '';
   const key=encodeURIComponent(JSON.stringify([book,ref,word]));
   return '<button type="button" class="cx-flag" data-report="'+key+'" title="反馈读音、释义或例句问题"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4c5-5 9 4 15 0v10c-6 4-10-5-15 0"/></svg>纠错</button>';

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
   message.role='status';let last='',id;
   const send=btn('提交给 David',async()=>{
     const key=JSON.stringify([pick.value,note.value]);
     if(last!==key){id=crypto.randomUUID();last=key;}
     const data={id,book,ref:String(ref),word,reason:pick.value,note:note.value.trim(),playback};
     send.disabled=pick.disabled=note.disabled=true;message.textContent='正在发送…';
     try{
       if(book.startsWith('词序'))await window.CloudProgress.report(data);
       else await window.parent.LynnSync.dailyRequest('/word-reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
       message.textContent='收到啦，已记入纠错清单。';send.remove();
     }catch(err){
       message.textContent='这次没送到，请检查网络和登录状态后重试。';
       send.disabled=pick.disabled=note.disabled=false;send.textContent='重试提交';
     }
   });
   send.className='btn primary';
   const info=el('div');info.className='cx-info';
   info.append(el('strong',word),el('small',book+' · '+playback.split(' · ')[0]));
   body.append(info,type,desc,el('small','仅发送词卡、播放来源和你的反馈，不含学习记录。'),send,message);
 },true);
 function manage(request){
   const root=box('词卡纠错'),tabs=el('div'),rows=el('div');
   tabs.className='cx-tabs';root.append(tabs,rows);
   let context,stopCurrent=()=>{};
   root.parentElement.addEventListener('close',()=>{stopCurrent();context?.close().catch(()=>{});},{once:true});
   const clearPlayers=()=>Array.from(rows.children).forEach(item=>item.release?.());
   root.parentElement.addEventListener('close',clearPlayers,{once:true});
   let serial=0;
   async function load(closed,page=0){
     const n=++serial;clearPlayers();rows.textContent='正在读取…';
     tabs.replaceChildren(...['待处理','已处理'].map((s,i)=>btn((i===+closed?'● ':'')+s,()=>load(!!i))));
     try{
       const data=await request('?page='+page+'&closed='+Number(closed));
       if(!root.isConnected||n!==serial)return;
       rows.textContent=data.rows.length?'':'这里还没有反馈。';
       for(const r of data.rows){
         const item=el('section');item.className='cx-ticket';
         const status=el('small');
         item.append(el('strong',r.word+' · '+r.reason),el('small',r.book+' · '+r.ref+' · '+r.playback),
           el('small',r.author+' · '+new Date(r.created).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})),el('div',r.note));
         const toggle=btn(closed?'重新打开':'标记已处理',async()=>{
           toggle.disabled=true;
           try{await request('',{id:r.id,resolve:!closed});if(n===serial)await load(closed,page);}
           catch{toggle.disabled=false;status.textContent='更新失败，请重试。';}
         });
         const compare=el('details');
         compare.append(el('summary','新旧录音对听'),el('small','选择本机文件试听，不会上传或替换网站录音。'));
         const release=[];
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
               if(turn!==epoch)return;
               node=context.createBufferSource();node.buffer=data;node.connect(context.destination);
               node.onended=()=>{if(turn===epoch)state.textContent='播放完毕';};
               node.start();state.textContent='正在播放';
             }catch{
               if(turn!==epoch)return;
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
         compare.ontoggle=()=>{if(compare.open&&!compare.querySelector('input')){add('原录音');add('候选录音');}};
         item.release=()=>release.forEach(fn=>fn());
         item.append(compare,toggle,status);rows.append(item);
       }
       if(page)rows.append(btn('上一页',()=>load(closed,page-1)));
       if(data.more)rows.append(btn('下一页',()=>load(closed,page+1)));
     }catch{if(n===serial)rows.replaceChildren(btn('读取失败，重试',()=>load(closed,page)));}
   }
   load(false);
 }
 window.WordReport={button,manage,heard:(key,v)=>played.set(key,v.slice(0,96))};
})();