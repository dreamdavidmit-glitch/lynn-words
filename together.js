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
    const root=modal('我们的词汇收藏夹');
    function show(data){
      const tools=node('div',null,'duo-row');
      const cards=node('div',null,'duo-body'),empty=node('small','这一页还没有星标。');
      let only=false;
      const filter=button('本页星标',()=>{
        only=!only;filter.setAttribute('aria-pressed',String(only));filter.textContent=only?'查看全部':'本页星标';refresh();
      });
      function refresh(){
        let count=0;
        for(const card of cards.children){card.hidden=only&&!card.pinned;if(!card.hidden)count++;}
        empty.hidden=!!count||!only;
      }
      tools.append(filter,button('刷新',()=>load(root,'words',show,data.page)));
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
          await api('words',{action:'star',id:r.id,value:!card.pinned});
          card.pinned=!card.pinned;paint();star.disabled=false;refresh();return '星标只对自己可见。';
        });
        function paint(){star.textContent=card.pinned?'★ 已收藏':'☆ 收藏';star.setAttribute('aria-pressed',String(card.pinned));}
        paint();tools.append(star);
        if(Duo.saveWord&&/[a-z]/i.test(r.word)&&r.meaning)tools.append(action('加入我的词本',hint,()=>Duo.saveWord(r)));
        card.append(node('small',name(r.sender)+' · '+stamp(r.created)),node('strong',r.word),node('p',r.meaning));
        if(r.note)card.append(node('blockquote',r.note));
        if(r.answer)card.append(node('p','回信 · '+r.answer));
        else if(data.who!==r.sender){
          const reply=field('回一句',300);
          const send=action('送出回信',hint,async()=>{
            const note=reply.value.trim();if(!note)throw Error('先写一句话吧。');
            await api('words',{action:'answer',id:r.id,note});reply.replaceWith(node('p','回信 · '+note));send.remove();return '已送出。';
          });
          const open=button('回一句',()=>{open.remove();tools.before(reply);tools.append(send);reply.focus();});
          tools.append(open);
        }
        card.append(tools,hint);cards.append(card);
      }
    }
    load(root,'words',show);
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
