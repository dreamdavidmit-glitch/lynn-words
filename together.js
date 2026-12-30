(() => {
  'use strict';
  const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  function button(label,fn,primary=false){
    const b=node('button',label,primary?'duo-primary':'');b.type='button';b.onclick=fn;return b;
  }
  const name=who=>who==='lynn'?'Lynn':'David';
  const stamp=ms=>new Date(ms+28800000).toISOString().slice(5,16).replace('T',' ');
  function modal(title){
    const d=node('dialog',null,'duo-sheet'),head=node('header'),body=node('div',null,'duo-body');
    d.setAttribute('aria-label',title);
    const close=button('×',()=>d.close());close.setAttribute('aria-label','关闭');
    head.append(node('strong',title),close);
    d.append(head,body);
    d.onclose=()=>d.remove();d.onkeydown=e=>e.stopPropagation();
    document.body.append(d);d.showModal();return body;
  }
  function field(label,limit,value=''){
    const input=node('textarea');if(limit!==undefined)input.maxLength=limit;input.value=value;input.placeholder=label;
    input.setAttribute('aria-label',label);input.rows=2;return input;
  }
  const status=()=>{const n=node('small');n.role='status';return n;};
  function action(label,hint,task,primary=false){
    const b=button(label,async()=>{
      if(b.disabled)return;
      b.disabled=true;hint.textContent='请稍候…';
      try{const message=await task();if(message)hint.textContent=message;}
      catch(e){b.disabled=false;hint.textContent=e.message||'连接中断，内容还在，请重试。';}
    },primary);
    return b;
  }
  const api=(view,body,page=0)=>Duo.request('/together?view='+view+'&page='+page,body);
  async function load(body,view,display,page=0){
    const hint=status();body.replaceChildren(hint);hint.textContent='正在打开…';
    try{
      const data=await api(view,null,page);
      if(!hint.isConnected)return;
      body.replaceChildren();display(data);
      const pages=node('div',null,'duo-row');
      if(page)pages.append(button('上一页',()=>load(body,view,display,page-1)));
      if(data.more)pages.append(button('下一页',()=>load(body,view,display,page+1)));
      if(pages.childNodes.length)body.append(pages);
    }catch(e){body.replaceChildren(node('p',e.message||'暂时读不到。'),button('重试',()=>load(body,view,display,page)));}
  }
  function compose(word,meaning){
    const root=modal('送一个词'),id=crypto.randomUUID(),hint=status();
    const desc=field('释义（可修改）',500,meaning.slice(0,500)),note=field('为什么想送这个词？',300);
    const send=action('送给对方',hint,async()=>{
      const data=await api('words',{action:'gift',id,word,meaning:desc.value.trim(),note:note.value.trim()});
      root.replaceChildren(node('strong','已送给 '+name(data.who==='lynn'?'david':'lynn')),button('翻开收藏夹',()=>{root.closest('dialog').close();words();}));
    },true);
    root.append(node('strong',word),desc,note,node('small','只分享这张词卡和附言，不发送学习记录。'),send,hint);
  }
  function words(){
    const root=modal('我们的词汇收藏夹'),dialog=root.closest('dialog');
    dialog.classList.add('words-sheet');
    // Drafts belong to this open dialog and recipient, never the page position.
    const drafts=new Map();
    let who,page,only=false;
    function refocus(target){
      const active=document.activeElement;
      if(dialog.open&&(active===document.body||active===dialog))target.focus();
    }
    async function read(next=0){
      const hint=status();
      hint.textContent='正在打开…';root.replaceChildren(hint);
      try{
        const data=await api('words',null,next);
        if(!dialog.open||!hint.isConnected)return;
        const same=who===data.who&&page===data.page;
        if(who!==data.who)drafts.clear();
        if(!same)only=false;
        who=data.who;page=data.page;
        root.replaceChildren();show(data,same);
      }catch(e){
        if(!dialog.open||!root.isConnected)return;
        const retry=button('重试',()=>read(next));
        root.replaceChildren(node('p',e.message||'暂时读不到。'),retry);
        refocus(retry);
      }
    }
    function show(data,same){
      // A refresh/page read during a write could reopen an already answered card.
      const navigation=[];
      let pending=0;
      function link(label,next){
        const b=button(label,()=>read(next));navigation.push(b);return b;
      }
      async function write(payload){
        pending++;
        for(const b of navigation)b.disabled=true;
        try{await api('words',payload);}
        finally{
          pending--;
          if(!pending)for(const b of navigation)b.disabled=false;
        }
      }
      const tools=node('div',null,'duo-row');
      const cards=node('div',null,'duo-body'),empty=node('small','这一页还没有星标。');
      const filter=button('',()=>{only=!only;refresh();}),reload=link('刷新',data.page);
      function refresh(){
        filter.setAttribute('aria-pressed',String(only));
        filter.textContent=only?'查看全部':'本页星标';
        let count=0;
        for(const card of cards.children){card.hidden=only&&!card.pinned;if(!card.hidden)count++;}
        empty.hidden=!!count||!only;
      }
      tools.append(filter,reload);
      root.append(tools);
      if(data.fixes?.length){
        const details=node('details');details.append(node('summary','我的纠错回音 · 最近已处理'));
        for(const f of data.fixes)details.append(node('p',f.word+' · '+f.reason+' · '+stamp(f.resolved)));
        root.append(details);
      }
      if(!data.rows.length)root.append(node('p','打开学习词卡，点「送词」，把今天想到的第一个词送给对方吧。'));
      root.append(cards,empty);
      for(const r of data.rows){
        const card=node('article'),hint=status(),tools=node('div',null,'duo-row');
        card.pinned=!!r.starred;
        const star=action('',hint,async()=>{
          try{
            await write({action:'star',id:r.id,value:!card.pinned});
            card.pinned=!card.pinned;paint();refresh();return '星标只对自己可见。';
          }finally{
            star.disabled=false;refocus(card.hidden?filter:star);
          }
        });
        function paint(){star.textContent=card.pinned?'★ 已收藏':'☆ 收藏';star.setAttribute('aria-pressed',String(card.pinned));}
        paint();tools.append(star);
        if(Duo.saveWord&&/[a-z]/i.test(r.word)&&r.meaning)tools.append(action('加入我的词本',hint,()=>Duo.saveWord(r)));
        card.append(node('small',name(r.sender)+' · '+stamp(r.created)),node('strong',r.word),node('p',r.meaning));
        if(r.note)card.append(node('blockquote',r.note));
        if(r.answer||data.who===r.sender)drafts.delete(r.id);
        if(r.answer)card.append(node('p','回信 · '+r.answer));
        else if(data.who!==r.sender){
          const reply=field('回一句',300,drafts.get(r.id));
          reply.oninput=()=>drafts.set(r.id,reply.value);
          const send=action('送出回信',hint,async()=>{
            const note=reply.value.trim();
            if(!note){reply.focus();throw Error('先写一句话吧。');}
            reply.readOnly=true;
            try{await write({action:'answer',id:r.id,note});}
            catch(e){reply.readOnly=false;refocus(reply);throw e;}
            drafts.delete(r.id);
            const sent=node('p','回信 · '+note);sent.tabIndex=-1;
            reply.replaceWith(sent);send.remove();refocus(sent);return '已送出。';
          });
          if(drafts.has(r.id)){card.append(reply);tools.append(send);}
          else{
            const open=button('回一句',()=>{open.remove();tools.before(reply);tools.append(send);reply.focus();});
            tools.append(open);
          }
        }
        card.append(tools,hint);cards.append(card);
      }
      const pages=node('div',null,'duo-row');
      if(data.page)pages.append(link('上一页',data.page-1));
      if(data.more)pages.append(link('下一页',data.page+1));
      if(pages.childNodes.length)root.append(pages);
      refresh();
      refocus(same?reload:filter);
    }
    read();
  }
  function mount(host,full=true){
    const bar=node('div',null,'duo-bar');
    bar.append(button('词汇收藏夹',words));
    if(full&&Duo.twins){bar.prepend(button('今天的小事',Duo.today));bar.append(button('双人胶囊',Duo.twins));}
    if(Duo.curve)bar.append(button('复习节奏',Duo.curve));
    host.append(bar);return bar;
  }
  const Duo=window.Duo={node,button,name,stamp,modal,field,status,action,api,load,compose,words,mount};
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('[data-gift]');
    if(!btn)return;
    e.preventDefault();e.stopPropagation();
    const [word,meaning]=JSON.parse(decodeURIComponent(btn.dataset.gift));compose(word,meaning);
  },true);
})();
