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
  function twins(focus){
    if(!Number.isInteger(focus?.page)||!focus?.id)focus=null;
    const root=modal('双人时间胶囊');
    function edit(invitation,now,page){
      const id=invitation?.id||crypto.randomUUID(),body=field('留给未来的我们，最多 2000 字',2000),hint=status();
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
      card.append(body,node('small','封存后没有预览或改写。到点两人都能读到已写的信；只收到一封也会打开。'),seal,hint);
      const cancel=button('取消',()=>card.remove());card.append(cancel);
      root.prepend(card);body.focus();
    }
    function show(data){
      const tools=node('div',null,'duo-row');
      tools.append(button('写一颗新胶囊',()=>edit(null,data.now,0),true),button('刷新',()=>load(root,'twins',show,data.page)));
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
  function today(){
    const root=modal('今天的小事');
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
  Object.assign(window.Duo,{twins,today});
})();
