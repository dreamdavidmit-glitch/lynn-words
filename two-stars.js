(() => {
  'use strict';
  const {node,button,field,action,load,modal,name,stamp,api,status}=window.Duo;
  const local=t=>new Date(t+28800000).toISOString().slice(0,16);
  function twinMap(r){
    const map=node('div',null,'duo-orbit'),sky=node('img');
    sky.alt='双子星 · 紫罗兰星环与杏色小行星沐浴在同一束星光里';
    sky.width=1923;sky.height=818;sky.loading='lazy';sky.decoding='async';
    sky.onerror=()=>sky.remove();sky.src='duo-orbit.webp';
    map.append(sky);
    const seed=parseInt(r.id.slice(0,6),16);
    // The glint follows the shared sunrise. Each letter gets a different star field.
    for(let i=0;i<7;i++){
      const spark=node('i');spark.setAttribute('aria-hidden','true');
      const n=(seed*(i+11))%997;
      spark.style.left=(i? (i%2?6:75)+n%20 : 56.2)+'%';
      spark.style.top=(i?7+(n*13)%85:50.4)+'%';
      spark.style.animationDelay=-(n%52)/10+'s';
      map.append(spark);
    }
    return map;
  }
  const formStatus=()=>Object.assign(status(),{className:'caps-feedback'});
  // A keyboard can shrink or pan the visual viewport without changing 100dvh.
  function capsuleSheet(){
    const root=modal('双人时间胶囊'),dialog=root.closest('dialog'),vp=window.visualViewport;
    dialog.classList.add('capsule-sheet');
    if(!vp)return root;
    let frame=0;
    function fit(){
      frame=0;
      if(!dialog.open)return;
      const compact=vp.scale===1&&(innerHeight-vp.height>72||vp.height<=340);
      dialog.toggleAttribute('data-compact',compact);
      if(compact){
        dialog.style.setProperty('--caps-top',vp.offsetTop+8+'px');
        dialog.style.setProperty('--caps-height',vp.height-16+'px');
      }
      const field=document.activeElement;
      if(vp.scale!==1||!dialog.contains(field)||!field.matches('input,textarea,select'))return;
      const box=field.getBoundingClientRect(),top=dialog.querySelector('header').getBoundingClientRect().bottom+8;
      const bottom=dialog.getBoundingClientRect().bottom-8;
      if(box.top<top||box.bottom>bottom)dialog.scrollTop+=box.top-top;
    }
    const queue=()=>{if(!frame)frame=requestAnimationFrame(fit);};
    vp.addEventListener('resize',queue);
    vp.addEventListener('scroll',queue);
    dialog.addEventListener('focusin',queue);
    dialog.addEventListener('close',()=>{
      cancelAnimationFrame(frame);
      vp.removeEventListener('resize',queue);
      vp.removeEventListener('scroll',queue);
      dialog.removeEventListener('focusin',queue);
    },{once:true});
    queue();
    return root;
  }
  function twins(focus){
    if(!Number.isInteger(focus?.page)||!focus?.id)focus=null;
    const root=capsuleSheet(),editors=new WeakMap();
    function edit(invitation,now,page){
      const current=editors.get(invitation);
      if(current?.isConnected){current.focus();current.closest('article').scrollIntoView({block:'start'});return;}
      const id=invitation?.id||crypto.randomUUID(),body=field('留给未来的我们'),hint=formStatus();
      const date=node('input');date.type='datetime-local';date.setAttribute('aria-label','北京时间开启');
      date.min=local(now+120000);date.value=local(now+86400000);
      const card=node('article');
      card.append(node('strong',invitation?'写下你的那一半':'选个日子，一起打开'));
      if(!invitation)card.append(node('label','开启时间 · 北京时间'),date);
      else card.append(node('small',stamp(invitation.opens)+' 开启 · 北京时间'));
      const seal=action('确认封存',hint,async()=>{
        const message=body.value.trim();
        if(!message)throw Error('先写一封信吧。');
        if(!invitation&&!date.value)throw Error('请选好开启时间。');
        await api('twins',invitation?{action:'join',id,body:message}:{action:'seal',id,body:message,opens:Date.parse(date.value+':00+08:00')});
        load(root,'twins',show,page);
      },true);
      card.append(body,node('small','封存后没有预览或改写。到点两人都能读到已写的信；只收到一封也会打开。'),hint,seal);
      if(invitation)editors.set(invitation,body);
      card.append(button('取消',()=>{editors.delete(invitation);card.remove();}));
      root.prepend(card);body.focus();
    }
    function show(data){
      const tools=node('div',null,'duo-row');
      tools.append(button('发起双人邀请',()=>{root.closest('dialog').close();paired();},true),button('刷新',()=>load(root,'twins',show,data.page)));
      root.append(tools,node('small','两封信分开写，等北京时间到了再重逢。'));
      if(!data.rows.length)root.append(node('p','这里还很安静。给未来的两个人留一点惊喜吧。'));
      for(const r of data.rows){
        const card=node('article');
        card.append(node('strong',local(r.opens).replace('T',' ')),node('small',name(r.sender)+' 发起 · '+(r.joined?'两封信已合在一起':'一封信')));
        if(data.now>=r.opens){
          const pair=node('div',null,'duo-pair');
          if(r.joined){card.className='duo-kept';card.append(twinMap(r));}
          for(const who of [r.sender,r.sender==='lynn'?'david':'lynn']){
            const text=who===r.sender?r.first_letter:r.second_letter;
            if(!text)continue;
            const col=node('section');col.dataset.author=who;col.append(node('strong',name(who)),node('p',text));pair.append(col);
          }
          card.append(pair);
        }else if(!r.joined&&r.sender!==data.who)card.append(button('写下我的一半',()=>edit(r,data.now,data.page)));
        else card.append(node('p',r.joined?'已封存，等那一天。':'等对方落笔。'));
        root.append(card);
        if(focus?.id===r.id){focus=null;requestAnimationFrame(()=>card.scrollIntoView({block:'center'}));}
      }
    }
    load(root,'twins',show,focus?.page||0);
  }
  function diary(initial){
    const root=modal('我们的今天'),dialog=root.closest('dialog');
    let seq=0;
    async function show(day,body){
      const turn=++seq;
      root.replaceChildren(node('small','正在翻开日记…'));
      let data;
      try{data=await Duo.request('/together?view=diary'+(day?'&day='+encodeURIComponent(day):''),body);}
      catch{
        if(seq===turn)root.replaceChildren(node('p','日记暂时没有连上，请重新查看设置。'),button('重新加载',()=>show(day)));
        return;
      }
      if(seq!==turn||!dialog.open)return;
      const d=data.day;
      dialog.scrollTop=0;root.replaceChildren(node('small',d+' · 北京时间'));
      if(data.story){
        const card=node('article',null,'diary-page');
        const [head,...lines]=data.story.split('\n');
        card.append(node('strong',head),node('p',lines.join('\n').trim()),node('small','由 David 的小助理 Claudy 整理 · 仅你们可见'));
        root.append(card);
      }else root.append(node('p',data.pending?'这一天的日记暂未生成成功。':'这一天没有日记。没有写下心情的日子，就留白吧。'));
      const nav=node('div',null,'duo-row');
      if(data.prev)nav.append(button('‹ 上一篇',()=>show(data.prev)));
      if(data.next)nav.append(button('下一篇 ›',()=>show(data.next)));
      const date=node('input');date.type='date';date.max=new Date(Date.parse(data.today)-86400000).toISOString().slice(0,10);
      date.value=d;date.setAttribute('aria-label','查看往日的日记');
      date.onchange=()=>{if(date.value&&date.validity.valid)show(date.value);};
      root.append(nav,date,node('strong','自动写日记'),node('small',!data.configured?'服务还未配置，暂不生成。':data.both?'双方已开启 · 每天 00:05 整理前一天':data.mine?'你已同意，等待对方开启。':'尚未同意 · 默认关闭'));
      root.append(node('p','双方都同意后，David 的小助理 Claudy 会通过第三方 AI 服务，把你们新写的心情整理成日记。哪怕只有一个人写，也能留下一页。'));
      const privacy=document.createElement('details');
      privacy.append(node('summary','哪些内容会发给 AI？'),node('p','双方开启后，新写的心情和文字会发送给 DeepSeek 生成日记。Lynn 取当天最近 6 条，David 取当天记录，每条最多 1200 字。不发送聊天、照片或胶囊内容。日记保存在小窝里，你们两人都能读。'));
      root.append(privacy);
      if(data.mine)root.append(button('停止后续生成',()=>show(d,{allow:false})),node('small','停止后保留已写好的日记。'));
      else if(data.configured)root.append(button('同意并开启我的心情总结',()=>show(d,{allow:true}),true));
    }
    show(initial);
  }
  let lastCheck=0,dates,loading=false,slot;
  function memory(host){
    slot=host;
    if(!host?.isConnected||document.hidden)return;
    if(!loading&&Date.now()-lastCheck>300000){
      loading=true;lastCheck=Date.now();
      Duo.request('/together?view=diary&home=1').then(r=>{dates=r;memory(slot);})
        .catch(()=>{lastCheck=Date.now()-240000;}).finally(()=>{loading=false;});
    }
    if(!dates)return;
    const day=[dates.prior,dates.yesterday].find(d=>d&&dates.dates.includes(d));
    const existing=host.querySelector('.diary-card');
    if(!day){existing?.remove();return;}
    const key='diary:'+dates.who+':'+dates.today+':'+day;
    try{if(localStorage.getItem(key)){existing?.remove();return;}}catch{}
    if(existing?.dataset.day===day)return;
    existing?.remove();
    const card=node('section',null,'diary-card'),year=day===dates.prior;
    card.dataset.day=day;
    const close=button('×',()=>{card.remove();try{localStorage.setItem(key,'1');}catch{}});
    close.setAttribute('aria-label','今天不再显示日记卡片');
    card.append(close,node('small',day+'　·　OUR LITTLE STORY'),node('strong',year?'还记得一年前的今天吗？':'昨天的故事已经写好了'),
      button(year?'重新看看那一天 →':'翻开昨天的日记 →',()=>diary(day)));
    host.prepend(card);
  }
  window.Duo.memory=memory;
  document.addEventListener('visibilitychange',()=>memory(slot));
  setInterval(()=>memory(slot),60000);
  function today(){
    const root=modal('今天的小事');
    const entry=node('div',null,'duo-body');root.before(entry);entry.append(button('我们的今天 · 日记与设置',()=>{root.closest('dialog').close();diary();},true));
    function show(data){
      root.append(node('small',stamp(data.now).slice(0,5)+' · 北京时间 · 只记录你们主动分享的片段'));
      const events={word:'送来了一张词卡',invite:'封存了第一封信',joined:'补上了另一半信',meal:'留了一份餐点',photo:'把一张照片挂上墙'};
      if(!data.events.length)root.append(node('p','今天还是一张空白的信纸。'));
      for(const e of data.events){
        const row=node('article');
        row.append(node('small',stamp(e.at).slice(-5)),node('p',e.kind==='twin'?'两封信，今天一起打开了。':name(e.sender)+' '+events[e.kind]));
        root.append(row);
      }
      root.append(button('刷新',()=>load(root,'today',show)));
    }
    load(root,'today',show);
  }
  async function compress(file){
    if(!file||file.size>20*1024*1024)throw Error('请选择 20 MB 以内的照片。');
    const img=new Image();
    try{
      const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
      const magic=String.fromCharCode(...bytes);
      const mime=bytes[0]===255&&bytes[1]===216?'image/jpeg':
        magic.startsWith('\x89PNG')?'image/png':magic.startsWith('RIFF')&&magic.endsWith('WEBP')?'image/webp':'';
      if(!mime)throw Error('format');
      img.src=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);reader.onerror=reader.onabort=reject;
        reader.readAsDataURL(file.slice(0,file.size,mime));
      });
      await img.decode();
      const canvas=node('canvas');
      for(const max of [960,720,480]){
        const s=Math.min(1,max/Math.max(img.width,img.height));
        canvas.width=Math.max(1,img.width*s);canvas.height=Math.max(1,img.height*s);
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        const photo=canvas.toDataURL('image/jpeg',.77);
        if(photo.length<=180000)return photo;
      }
    }catch{}
    throw Error('照片处理失败，请换一张 JPEG 或 PNG。');
  }
  const both=r=>r.david_seal&&r.lynn_seal;
  const rewriting=r=>!!(r.rewrite_once||r.partner_rewrite_once);
  const canRewrite=(r,now)=>!!r.rewrite_once||r.edit_until>now;
  const connectionIssue=e=>e?.name==='TypeError'||/failed to fetch|load failed|networkerror/i.test(e?.message||'');
  const moment=t=>local(t).replace('T',' ');
  const deadline=t=>moment(t).endsWith(' 00:00')?moment(t-1).slice(0,10)+' 24:00':moment(t);
  function label(r,who,now){
    if(r.declined)return '这次先不约';
    if(r.reveal)return now>=r.reveal?'一起打开过的信':'即将开启';
    if(r.rewrite_once)return '改写我的信';
    if(r.partner_rewrite_once)return '等对方重新封存';
    if(r.edit_until>now)return '我的信可改写一次';
    if(!both(r)&&now>=r.opens)return '已到期，未共同封存';
    if(!r.accepted)return r.sender===who?'等对方接受':'邀请你一起写';
    if(!both(r))return r[who+'_seal']?'等另一封信':'轮到你写信了';
    return now>=r.opens?'到时间了，一起打开吧':'两封信已封存';
  }
  // Only non-sensitive event identifiers are kept locally, separately for each account.
  function capsuleAlerts(){
    const care=!!document.getElementById('care-app'),who=care?'david':'lynn';
    const other=care?'lynn':'david',key='duo:alerts:1:'+who;
    const active=()=>{
      try{return !!Duo.request&&(care?!!sessionStorage.getItem('lynn:careAdminToken'):!!window.LynnSync?.connected());}
      catch{return false;}
    };
    const read=()=>{try{return new Set(JSON.parse(localStorage.getItem(key)||'[]'));}catch{return new Set();}};
    const seen=read();
    const box=node('aside',null,'glass-alert'),go=button('',()=>{}),dismiss=button('×',()=>{});
    box.hidden=true;box.setAttribute('aria-live','polite');
    dismiss.setAttribute('aria-label','知道了，收起这条提醒');
    box.append(go,dismiss);document.body.append(box);
    // A rewrite is an outstanding action, not a read receipt. Keep dismissal
    // in this view only. Nothing about the letter is stored by the reminder.
    const reminder=node('aside',null,'glass-rewrite'),open=button('',()=>{}),later=button('稍后',()=>{});
    const title=node('strong','可以改信了'),line=node('small','双人胶囊 · 改好再封存');
    reminder.hidden=true;
    reminder.setAttribute('aria-live','polite');
    open.append(title,line);
    later.setAttribute('aria-label','稍后提醒我改信');
    reminder.append(open,later);
    const changed=key+':resealed';
    let rewrites=[],quietUntil=0,version=0;
    let rows=[],offset=0,busy=false,next=0,alarm;
    later.onclick=()=>{quietUntil=Date.now()+30*60000;render();};
    open.onclick=()=>{
      if(active()&&rewrites.length&&!reminder.hidden)paired(null,rewrites[0]);
    };
    function invalidate(){
      version++;rewrites=[];next=0;reminder.hidden=true;
    }
    function remember(ids){
      for(const id of read())seen.add(id);
      for(const id of ids)seen.add(id);
      try{localStorage.setItem(key,JSON.stringify([...seen].slice(-800)));}catch{}
    }
    function render(){
      clearTimeout(alarm);
      if(document.hidden||!active()){
        box.hidden=true;rows=[];quietUntil=0;
        if(busy||rewrites.length)invalidate();
        next=0;return;
      }
      const now=Date.now()+offset,events=[];
      let wake=Infinity;
      for(const r of rows){
        const due=now>=r.opens;
        if(!due)wake=Math.min(wake,r.opens-now);
        if(due&&!both(r))continue;
        const ids=[],texts=[];
        function add(kind,text){
          const id=r.id+':'+kind;
          if(!seen.has(id)){ids.push(id);texts.push(text);}
        }
        if(!r.accepted&&r.sender!==who)add('invite',name(other)+' 邀请你一起写信');
        if(r.accepted&&r.sender===who)add('accept',name(other)+' 接受了你的邀请');
        if(r[other+'_seal'])add('seal',name(other)+' 已封存信件');
        if(due&&!rewriting(r))add('due','到时间了，一起拆信吧');
        if(ids.length)events.push({id:r.id,ids,text:texts.join(' · '),due});
      }
      if(wake<60000)alarm=setTimeout(render,Math.max(20,wake+5));
      const item=events.find(e=>e.due)||events[0];
      if(!item&&!rewrites.length){box.hidden=reminder.hidden=true;return;}
      const occupied=!!document.querySelector('dialog[open],[aria-modal="true"]:not([hidden]),:fullscreen,#app .shell[data-route=study]')||
        !!document.activeElement?.matches('textarea,input,[contenteditable=true]');
      // Put the invitation below navigation, in flow. Never cover a lesson
      // or interrupt typing, and reattach if the home shell was redrawn.
      const anchor=rewrites.length&&Date.now()>=quietUntil&&document.querySelector(care?
        '#care-app .care-page[data-view=overview] > .care-content':
        '#app .main[data-view=today] > .study-desk');
      if(!anchor)reminder.hidden=true;
      else if(!occupied){
        if(reminder.nextElementSibling!==anchor)anchor.before(reminder);
        reminder.hidden=false;
      }
      box.hidden=!item||occupied||!reminder.hidden;
      if(box.hidden)return;
      const label='双人胶囊'+(events.length>1?'（'+events.length+'）':'')+' · '+item.text+' ›';
      if(go.textContent!==label)go.textContent=label;
      dismiss.onclick=()=>{remember(item.ids);render();};
      go.onclick=()=>{if(active()){paired(null,item.id);box.hidden=true;}};
    }
    async function poll(){
      render();
      if(document.hidden||!active()||busy||Date.now()<next)return;
      busy=true;next=Date.now()+30000;
      const request=version;
      try{
        const data=await Duo.request('/together?view=paired&alerts=1&rewrites=1');
        if(request!==version||data.who!==who||!Array.isArray(data.alerts))return;
        rewrites=Array.isArray(data.rewrites)?data.rewrites:[];
        rows=data.alerts;offset=data.now-Date.now();render();
      }catch(e){
        if(request!==version)return;
        if(e?.status===401||e?.status===403){rows=[];invalidate();render();}
        next=Date.now()+15000;
      }finally{busy=false;}
    }
    function resume(){next=0;poll();}
    function revisit(event){
      // On a back/forward restore, revalidate before showing a cached invitation.
      if(event.persisted)invalidate();
      quietUntil=0;resume();
    }
    document.addEventListener('visibilitychange',revisit);
    window.addEventListener('online',resume);
    window.addEventListener('pageshow',revisit);
    window.addEventListener('storage',e=>{
      if(e.key===changed){invalidate();poll();}
      if(e.key===key){for(const id of read())seen.add(id);render();}
    });
    document.addEventListener('close',e=>{
      if(e.target.querySelector?.('.paired'))next=0;
    },true);
    if(!care){
      // The desk is replaced on return. layoutPage sets data-view after the
      // home event; restore the cached reminder before paint, not mid-tap.
      window.addEventListener('lynn-home-rendered',()=>{
        if(rewrites.length)queueMicrotask(render);
      });
      // Switching home tabs reuses the desk instead of rendering it again.
      document.addEventListener('click',event=>{
        if(rewrites.length&&event.target.closest?.('#app .view-picker [data-view]'))render();
      });
    }
    document.addEventListener('focusin',render);
    setInterval(poll,1500);
    function acknowledge(r,now){
      if(!r.rewrite_once&&rewrites.includes(r.id))invalidate();
      const ids=[];
      if(r.sender!==who)ids.push(r.id+':invite');
      if(r.sender===who&&r.accepted)ids.push(r.id+':accept');
      if(r[other+'_seal'])ids.push(r.id+':seal');
      if(both(r)&&!rewriting(r)&&now>=r.opens)ids.push(r.id+':due');
      if(!document.hidden&&ids.some(id=>!seen.has(id)))remember(ids);
      rows=rows.filter(x=>x.id!==r.id);
      render();
    }
    function resealed(){
      // Discard any response started before this commit, including in other tabs.
      invalidate();
      try{localStorage.setItem(changed,String(Date.now()));}catch{}
    }
    return {acknowledge,resealed};
  }
  const {acknowledge,resealed}=capsuleAlerts();
  // Only in-flight decisions, never letters. Reopening a sheet in this tab
  // must wait for its earlier submit before reading the next state.
  const pendingDecisions=new Map();
  function paired(focus,target){
    if(focus?.id)return twins(focus);
    const root=capsuleSheet(),dialog=root.closest('dialog');
    root.classList.add('paired');
    let generation=0,view,timer,forgetEditor,currentPage=0,selected;
    function clear(){
      generation++;clearInterval(timer);view?.dispose();view=null;
      forgetEditor?.();forgetEditor=null;
      root.replaceChildren();dialog.scrollTop=0;
    }
    dialog.addEventListener('close',clear,{once:true});
    const row=(...children)=>{const n=node('div',null,'duo-row');n.append(...children);return n;};
    const back=()=>button('‹ 全部胶囊',()=>list(currentPage));
    function input(title){
      const el=node('input');el.placeholder=title;el.setAttribute('aria-label',title);return el;
    }
    function byline(r){
      const line=node('small',null,'caps-byline');
      line.append(node('span',name(r.sender)+' 发起'),node('span',moment(r.opens)+' 北京时间'));
      return line;
    }
    function list(page=0){
      clear();
      load(root,'paired',data=>{
        currentPage=data.page;
        root.append(row(button('发起邀请',()=>invite(data),true),button('刷新',()=>list(data.page)),button('旧版胶囊',()=>{dialog.close();twins();})),
          node('small','先约一个日子，各写一封信。到那天，两个人都准备好再拆开。'));
        if(!data.rows.length)root.append(node('p','还没有约定。给未来的你们留一个日期吧。'));
        for(const r of data.rows){
          const card=node('article'),open=button(label(r,data.who,data.now),()=>{
            selected=r.id;detail(r.id);
          },canRewrite(r,data.now));
          card.append(node('strong',r.title),byline(r),open);
          root.append(card);
          if(selected===r.id){
            selected=null;
            requestAnimationFrame(()=>{
              if(open.isConnected&&dialog.open){open.focus({preventScroll:true});card.scrollIntoView({block:'nearest'});}
            });
          }
        }
      },page);
    }
    function invite(data){
      clear();
      const title=input('胶囊名称'),note=field('邀请语（对方现在就能看到）'),date=input('北京时间开启'),hint=formStatus(),id=crypto.randomUUID();
      date.type='datetime-local';date.min=local(data.now+120000);date.value=local(data.now+86400000);
      const theme=node('select');theme.setAttribute('aria-label','玻璃背景');
      for(const [v,l] of [['iris','鸢尾星夜'],['sea','深海月光'],['dusk','日落蜜桃']])theme.add(new Option(l,v));
      const send=action('发送邀请',hint,async()=>{
        if(!title.value.trim()||!date.value)throw Error('请填写名称和开启时间。');
        await api('paired',{action:'invite',id,title:title.value.trim(),note:note.value,theme:theme.value,opens:Date.parse(date.value+':00+08:00')});
        if(send.isConnected)detail(id);
      },true);
      root.append(back(),title,note,node('label','约定开启时间 · 北京时间'),date,theme,
        node('small','请在约定时间前各自封存。到时两人都准备好，才能一起拆信。'),hint,send);
      title.focus();
    }
    function write(r,edit=null){
      clear();
      const seq=generation;
      const saved=JSON.parse(r.draft||'{}'),body=field('写给未来的我们',undefined,saved.body||''),mood=input('今天的心情（可选）');
      mood.value=saved.mood||'';body.rows=7;
      let photo=saved.photo||'',rev=r.rev,savedDraft=!!r.draft;
      const file=input('附一张照片',200);file.type='file';file.accept='image/*';
      const img=node('img'),hint=formStatus(),remove=button('取下照片',()=>{photo='';file.value='';changed();preview();hint.textContent='';});
      function preview(){remove.hidden=img.hidden=!photo;if(photo)img.src=photo;else img.removeAttribute('src');}
      function changed(){
        if(!edit&&savedDraft){savedDraft=false;save.disabled=false;hint.textContent='';}
      }
      function lock(v){
        for(const el of [body,mood,file,seal,remove])el.disabled=v;
        save.disabled=v||savedDraft;
      }
      let submitting=false;
      async function store(kind){
        if(kind!=='draft'&&!body.value.trim())throw Error('还没写信呢。');
        const prompt=edit?'确认用现在的内容重新封存？这次改写机会会用完，之后不能再编辑。只有双方都封好、到了约定时间并一起开信，对方才能读到。':'封存后直到一起打开前，自己也不能查看或改写。确定封存吗？';
        if(kind!=='draft'&&!confirm(prompt)){seal.disabled=false;hint.textContent='';return;}
        submitting=true;lock(true);
        try{
          await api('paired',{action:kind,id:r.id,rev,body:body.value,mood:mood.value,photo,...(edit?{author:edit.who}:{})});
          rev++;
          if(kind==='draft'){savedDraft=true;return '草稿已保存，只有你能看到。';}
          if(edit&&r.rewrite_once)resealed();
          if(body.isConnected)detail(r.id,edit?'已重新封存。你的信已锁定。':'');
        }catch(e){
          if(edit&&connectionIssue(e))throw Error('暂未确认是否封存成功。文字还在这里，请联网后重试。');
          throw e;
        }finally{submitting=false;lock(false);}
      }
      const save=action('保存草稿',hint,()=>store('draft')),seal=action(edit?'重新封存我的信':'封存我的信',hint,()=>store(edit?'reseal':'seal'),true);
      file.onchange=async()=>{
        if(!file.files.length)return;
        lock(true);hint.textContent='正在处理照片…';
        try{photo=await compress(file.files[0]);changed();preview();hint.textContent='照片已放入，请保存或封存。';}
        catch(e){hint.textContent=e.message;file.value='';}finally{lock(false);}
      };
      preview();
      if(!edit){
        save.disabled=savedDraft;
        body.oninput=mood.oninput=changed;
        root.append(button('‹ 返回胶囊',()=>detail(r.id)),node('strong',r.title),node('small','离开前请保存草稿。封存后不再预览。'),mood,body,file,img,remove,hint,row(save,seal));
        return;
      }
      // The rewrite lives only in this dialog: never use draft storage or the ordinary seal route.
      for(const el of [mood,body]){el.autocomplete='off';el.spellcheck=false;}
      const dirty=()=>body.value!==saved.body||mood.value!==saved.mood||photo!==saved.photo;
      const once=!!r.rewrite_once;
      const leave=()=>!submitting&&(!dirty()||confirm(once?'放弃本页修改？原信仍然封存，之后可以回来重写。':'放弃这次修改？原信仍然封存，截止前还可以回来改写。'));
      const backBtn=button('‹ 返回胶囊',()=>{if(leave())detail(r.id);});
      const guard=e=>{if(!leave()){e.preventDefault();e.stopImmediatePropagation();}};
      const beforeUnload=e=>{if(dirty()||submitting){e.preventDefault();e.returnValue=true;}};
      const close=dialog.querySelector('header button');
      const hide=()=>{if(seq===generation){clear();dialog.close();}};
      root.append(backBtn,node('strong','改写我的信 · '+name(edit.who)),node('small',r.title),
        node('small',once?'只改你自己的信，没有截止时间。重新封存后，这次改写机会就用完了。':'北京时间 '+deadline(r.edit_until)+' 前可重新封存一次。只改你自己的信，不会提前开信。'),
        node('small',once?'本页不保存草稿。直接退出会保留原信，你可以再回来改。':'本页不保存草稿。退出或超时未封存，会保留原信。'),mood,body,file,img,remove,hint,seal);
      const end=()=>{if(seq===generation)detail(r.id,'改写窗口已关闭。信件仍按约定时间开启。');};
      const checkError='暂时无法确认状态，请检查网络或登录状态。';
      let checking=false;
      async function check(){
        if(checking||submitting||document.hidden||seq!==generation)return;
        checking=true;
        try{
          const data=await Duo.request('/together?view=paired&status=1&id='+encodeURIComponent(r.id));
          if(seq!==generation||submitting)return;
          if(data.who!==edit.who||data.row.id!==r.id||!!data.row.rewrite_once!==once||
            !canRewrite(data.row,data.now)||(!once&&data.row.edit_until!==r.edit_until))end();
          else if(hint.textContent===checkError)hint.textContent='';
        }catch{
          if(seq===generation&&!submitting)hint.textContent=checkError;
        }finally{checking=false;}
      }
      const expiry=once?null:setTimeout(end,Math.max(0,r.edit_until-edit.now));
      timer=setInterval(check,12000);
      document.addEventListener('visibilitychange',check);
      window.addEventListener('pagehide',hide);
      window.addEventListener('beforeunload',beforeUnload);
      dialog.addEventListener('cancel',guard);
      close.addEventListener('click',guard,true);
      forgetEditor=()=>{
        clearTimeout(expiry);
        document.removeEventListener('visibilitychange',check);
        window.removeEventListener('pagehide',hide);
        window.removeEventListener('beforeunload',beforeUnload);
        dialog.removeEventListener('cancel',guard);
        close.removeEventListener('click',guard,true);
        body.value=mood.value=file.value=photo='';img.removeAttribute('src');
      };
    }
    function opened(r,who,showReply){
      const pair=node('div',null,'duo-pair');
      for(const key of ['david','lynn']){
        const msg=JSON.parse(r[key]),section=node('section');section.dataset.author=key;
        section.append(node('strong',name(key)),node('small',msg.mood),node('p',msg.body));
        if(msg.photo){const img=node('img');img.alt='信中的照片';img.src=msg.photo;section.append(img);}
        pair.append(section);
      }
      root.append(pair);
      for(const key of ['david','lynn'])if(r[key+'_reply']){
        const reply=node('blockquote',name(key)+' · '+r[key+'_reply']);
        root.append(reply);
        if(showReply&&key===who)reply.scrollIntoView({block:'center'});
      }
      if(!r[who+'_reply']){
        const box=field('读完后的回信（可写一次）'),hint=formStatus();
        const send=action('留下回信',hint,async()=>{
          if(!box.value.trim())throw Error('先写一句回信吧。');
          await api('paired',{id:r.id,action:'reply',body:box.value});
          if(send.isConnected)detail(r.id,'',true);
        },true);
        root.append(box,hint,send);
      }
    }
    async function detail(id,notice='',showReply=false){
      clear();
      const seq=generation;
      const read=()=>Duo.request('/together?view=paired&id='+encodeURIComponent(id));
      const refresh=button('刷新',()=>detail(id)),hint=status();
      root.append(row(back(),refresh),hint);
      const pending=pendingDecisions.get(id);
      if(pending){
        refresh.disabled=true;hint.textContent='正在确认刚才的操作，可以先返回。';
        try{await pending;}catch{notice='上次操作未确认，已重新读取当前状态。';}
        if(seq!==generation||!dialog.open)return;
        refresh.disabled=false;
      }
      hint.textContent='正在取出胶囊…';
      let data;
      try{data=await read();}catch(e){hint.textContent=e.message;return;}
      if(seq!==generation||!dialog.open)return;
      const {row:r,who,now}=data,other=who==='lynn'?'david':'lynn';
      acknowledge(r,now);
      const offset=now-Date.now(),stage=node('div',null,'glass-stage'),clock=node('output');
      stage.dataset.theme=r.theme;
      const waiting=rewriting(r);
      const note=node('span',waiting?'两封信仍然保密':label(r,who,now));stage.append(note);
      root.append(node('strong',r.title),byline(r),stage,clock);
      if(!waiting&&r.invitation)root.append(node('blockquote',r.invitation));
      if(!waiting&&r.accepted)root.append(node('small',['david','lynn'].map(k=>name(k)+(r[k+'_seal']?' · 已封存':' · 未封存')).join('　　 ')));
      hint.textContent=notice;root.append(hint);
      if(canRewrite(r,now)){
        const change=action('改写我的信',hint,async()=>{
          const own=await Duo.request('/together?view=paired&edit=1&id='+encodeURIComponent(id));
          if(seq!==generation)return;
          if(own.who!==who||own.row.id!==id||!own.row.draft||!canRewrite(own.row,own.now)){
            throw Error('改写状态已变化，请刷新胶囊。');
          }
          write({...own.row,title:r.title},{who,now:own.now});
        },true);
        root.append(change,node('small',r.rewrite_once?'只有你能看到原信。不限时，重新封存后入口关闭。':'仅本人可见 · 北京时间 '+deadline(r.edit_until)+' 截止。重新封存后就不能再改了。'));
      }
      if(waiting){
        root.append(node('small','两封信都重新封存后，最早在约定时间一起打开。'));
        if(r.invitation)root.append(node('blockquote',r.invitation));
      }
      (r.theme==='sea' ? import('./sea-capsule.js?v=shared72') : import('./capsule-glass.js')).then(m=>{
        if(seq===generation){view=m.display(stage,{...r,now});}
      }).catch(()=>{note.textContent+=' · 当前设备使用文字视图';});
      const actions=[];
      let decisionVersion=0,decisionError='';
      function act(title,kind,primary){
        const b=action(title,hint,async()=>{
          if(kind==='decline'&&!confirm('这次先不参加吗？')){
            b.disabled=false;hint.textContent='';return;
          }
          if(pendingDecisions.has(id))return detail(id);
          decisionVersion++;
          refresh.disabled=true;
          for(const choice of actions)choice.disabled=true;
          const request=Promise.resolve().then(()=>api('paired',{id,action:kind}));
          pendingDecisions.set(id,request);
          try{await request;}
          catch(e){
            refresh.disabled=false;
            for(const choice of actions)choice.disabled=false;
            decisionError=connectionIssue(e)?'连接中断，请查看当前状态后重试。':e.message;
            throw Error(decisionError);
          }finally{pendingDecisions.delete(id);}
          if(seq===generation&&dialog.open)detail(id);
        },primary);
        actions.push(b);return b;
      }
      if(r.reveal&&now>=r.reveal){opened(r,who,showReply);return;}
      if(r.declined||(!both(r)&&now>=r.opens))return;
      if(!r.accepted&&who!==r.sender)root.append(row(act('接受邀请','accept',true),act('暂时拒绝','decline')));
      if(r.accepted&&!r[who+'_seal'])root.append(button(r.draft?'继续写信':'写我的信',()=>write(r),true));
      const due=now>=r.opens;
      if(due&&!r.reveal&&!rewriting(r)){
        root.append(node('small','准备有效 60 秒。两人都准备好后自动倒数，一起开信。'));
        if(r[who+'_ready']>now)root.append(node('p','你已准备好，等 '+name(other)+' 来。'));
        else root.append(act('我准备好了','ready',true));
      }
      const retrying='连接暂时中断，正在重试。';
      let busy=false,next=0;
      async function tick(){
        if(seq!==generation||busy||document.hidden||pendingDecisions.has(id))return;
        const version=decisionVersion;
        const t=Date.now()+offset,end=r.reveal||r.opens;
        const seconds=Math.max(0,Math.ceil((end-t)/1000));
        const text=waiting?('你 · '+(r.rewrite_once?'可改写':'已重封')+'　'+name(other)+' · '+(r.partner_rewrite_once?'可改写':'已重封')):
          r.reveal?'一起开启 · '+seconds:due?(r[other+'_ready']>t?name(other)+' 已准备好':'等待两个人准备好'):
          '还有 '+(seconds>=86400?Math.floor(seconds/86400)+' 天 ':'')+[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
        if(clock.textContent!==text)clock.textContent=text;
        if(t<next)return;
        if(view)view.update(t);
        next=t+(due?(r.reveal||r[who+'_ready']>t?950:6000):Math.min(12000,Math.max(500,end-t)));
        busy=true;
        try{
          const fresh=await Duo.request('/together?view=paired&status=1&id='+encodeURIComponent(id));
          // A status read started before a tap must not replace the disabled
          // buttons or erase a failed submission's retry message.
          if(seq!==generation||!dialog.open||version!==decisionVersion)return;
          if(hint.textContent===retrying)hint.textContent=notice;
          if(['accepted','declined','david_seal','lynn_seal','reveal','david_ready','lynn_ready','edit_until','rewrite_once','partner_rewrite_once'].some(k=>r[k]!==fresh.row[k])||
            (!due&&fresh.now>=r.opens)||(r.reveal&&fresh.now>=r.reveal)||
            (r[who+'_ready']>now&&fresh.now>=r[who+'_ready']))detail(id,decisionError);
        }catch{
          if(seq!==generation||version!==decisionVersion||!dialog.open)return;
          if(hint.textContent===notice)hint.textContent=retrying;
          next=t+4500;
        }
        finally{busy=false;}
      }
      next=now+(due?1000:Math.min(12000,r.opens-now));
      timer=setInterval(tick,250);tick();
    }
    if(target)detail(target);else list();
  }
  Object.assign(window.Duo,{twins:paired,today});
})();
