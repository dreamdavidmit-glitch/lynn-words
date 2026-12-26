// Two windows, one calendar. No account requests, no new saved data;
// only Lynn's explicit "收下" uses the original festival gift flag.
(() => {
  'use strict';
  const calendar = window.LynnFestivals;
  const owner = !!document.getElementById('care-app');
  const root = document.getElementById(owner ? 'care-app' : 'app');
  if (!root || !calendar || !window.HTMLDialogElement || !window.ResizeObserver) return;
  const day = 86400000, zone = 8 * 3600000;
  const friend = owner ? 'Lynn' : 'David';
  const receiver = owner ? 'David' : 'Lynn';
  const hostSelector = owner ? '.care-page[data-view="overview"] .care-portals' : '.shell[data-route="home"][data-space-view="today"] .daily-scenes';
  const config = {
    eve: {
      heading:'跨年夜', title:'两扇窗，一场烟花', call:'放一场烟花',
      line:'这一年的最后几秒，山谷里有两扇窗。隔着一条小河，抬起头，恰好能看见同一朵烟花。',
      left:'愿明年有很多个平常的晚上', right:'，有人把窗外的月亮拍下来，第一件事是想给你看。'
    },
    night: {
      heading:'元旦星夜', title:'新年快乐', call:'接住第一颗星',
      line:'倒数结束了。刚才还叫「明年」的日子，已经落在了你的手心。',
      left:'愿你不必急着成为崭新的自己', right:'，去年的你，也很值得被喜欢。'
    },
    dawn: {
      heading:'元旦', title:'第一束光，给你', call:'拆开晨光来信',
      line:'太阳翻过山的时候，小词窝折了一架纸飞机。从一扇窗飞到另一扇窗，只装得下一句话。',
      left:'愿你新年的第一天，有时间吃完一顿热早饭', right:'，也有一个人，愿意听你慢慢讲完昨晚的梦。'
    },
    feast: {
      heading:'除夕', title:'两碗面，一张桌', call:'点亮团圆灯',
      line:'隔着两扇窗，也能把面端到同一张桌上。今天不催你赶路，等你到了，再把面下进锅里。',
      left:'愿每一句「快到家了」', right:'，都有人回一句「好，水刚烧开」。'
    },
    spring: {
      heading:'正月初一', title:'新岁，灯火可亲', call:'拆开新岁红包',
      line:'小词窝把拜年的第一句话，藏在了两双筷子中间。不是「再努力一点」，也不是「要快一点」。',
      left:'是「趁热吃」。', right:'愿你的每一次出发和回来，都有这样的小事在等你。'
    },
    second: {
      heading:'正月初二', title:'回家的那盏灯', call:'点亮窗边的灯',
      line:'灯笼摇了摇，把回家的小路照亮了一点。门口多摆了一双拖鞋，刚好是你的尺码。',
      left:'愿你走到很远的地方', right:'，也永远有一盏灯，认得你回来的脚步声。'
    },
    third: {
      heading:'正月初三', title:'今天不赶路', call:'收下一点清闲',
      line:'今天的面可以晚一点煮。再靠一会儿窗，再听一会儿喜欢的歌，也不必把安静填满。',
      left:'愿你们有很多很多的以后', right:'，可以一起，什么都不做。'
    }
  };
  // Two sides of a story, both from the nest. No lines attributed to the other person.
  const otherWindow = {
    eve: ['山谷里有两扇窗。烟花升起来的时候，一扇窗的人举起了手机，想把这一秒留住。',
      '愿你拍下的每一轮月亮','，都能等到一句「我也看见啦」。'],
    night: ['过了十二点，桌上那张写着「明年」的便签，忽然变成了「今年」。',
      '愿你有机会把一句「明年见」','，改口说成「今天见」。'],
    dawn: ['山谷里飞来一架纸飞机。落在窗台时，机翼上还沾着对面小屋的第一缕晨光。',
      '愿你新年的第一个早晨','，能听一个人慢慢讲完昨晚那个没头没尾的梦。'],
    feast: ['锅里烧着水。你从筷筒里抽出一双筷子，想了想，又拿了一双，并排放在桌边。',
      '愿每一锅为两个人烧开的水','，都刚好等到那一声「我回来啦」。'],
    spring: ['新年第一碗面，多煎了一颗蛋。两只碗一蓝一紫，摆在同一张桌上。',
      '愿你把好吃的分给别人时','，自己碗里也有人悄悄加了一份。'],
    second: ['傍晚，路上最后一班车开进山谷。远远望去，有一扇窗的灯比星星还好认。',
      '愿你总有地方可以说「我到啦」','，也总有人愿意多等你一会儿。'],
    third: ['今天，窗外的雪落得很慢。桌上摊着两本书，都停在刚才聊到一半的那一页。',
      '愿你们有很多很多的以后','，书可以晚点看，话可以慢慢讲。']
  };
  function sceneFor(f) {
    const key=f.springDay===2?'second':f.springDay===3?'third':f.turn;
    if(!owner) return config[key];
    const [line,left,right]=otherWindow[key];
    return {...config[key],line,left,right};
  }
  const art = () => import('./year-art.js?v=first1');
  let sky, post, tick, observed;
  const q = (node,selector) => node.querySelector(selector);
  const inbox = () => document.querySelector(owner ? '#care-app [data-care-letter]' : 'button.message-pill[data-message-action="open"]');
  const compactTime = seconds =>
    [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(k=>String(k).padStart(2,'0')).join(' : ');
  const skyline = '<div class="year-hills" aria-hidden="true"></div>';
  const seal = `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45">
    <path d="m3 14 13-10 13 10v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM4 27l9-9m15 9-9-9"/>
    <path fill="currentColor" opacity=".16" d="M5 13 16 4l11 9-11 8Z"/>
    <path d="M3 14l11 7q2 1.4 4 0l11-7"/><path d="M16 9q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z" fill="currentColor"/></svg>`;

  // The entry only wears the ornament. No change to forms, credentials or tab order.
  function dress(planet,event,artwork) {
    if (!planet || q(planet,'.year-jewel')) return;
    const [back,front]=artwork.ornament(event.turn,owner);
    planet.insertAdjacentHTML('afterbegin', `<span class="year-jewel year-far" aria-hidden="true">${back}</span>`);
    planet.insertAdjacentHTML('beforeend', `<span class="year-jewel year-near" aria-hidden="true">${front}</span>`);
  }
  function entry(gate) {
    const f=calendar.info();
    if (gate.dataset.turn!==f?.turn) {
      gate.querySelectorAll('.year-jewel').forEach(n=>n.remove());
      if (f?.turn) gate.dataset.turn=f.turn;
      else delete gate.dataset.turn;
      const heading=q(gate,'#sync-title');
      if (heading) heading.textContent=(f?.turn?f.salutation:'欢迎回来')+'，Lynn';
      if (f?.turn) {
        art().then(m=>{
          if (gate.isConnected && gate.dataset.turn===f.turn) dress(q(gate,'nest-orbit'),f,m);
        }).catch(()=>{}); // Optional decoration, never a sign-in dependency.
      }
    }
    nextBoundary(f);
  }

  function paintArt(box, f, dialog) {
    const hills = q(box, '.year-hills');
    let size, view;
    const draw = () => {
      const rect=hills.getBoundingClientRect();
      const aspect=rect.width/rect.height;
      if (!Number.isFinite(aspect) || !aspect || !view || Math.abs(aspect-size)<.018) return;
      size=aspect;
      hills.innerHTML=view.landscape(aspect, f.turn, dialog, owner);
    };
    const watch=new ResizeObserver(draw);
    watch.observe(hills);
    art().then(m => {
      if (!hills.isConnected) return;
      view=m;
      draw();
      if (dialog) return;
      const planet=box.closest('.daily-scenes,.care-content')?.querySelector('nest-orbit');
      dress(planet,f,m);
    }).catch(() => {
      // The letter and the main actions are still usable if offline art is missing.
      if (!hills.isConnected) return;
      hills.classList.add('year-paper-only');
      box.classList.add('year-plain');
      if (!dialog) q(box,'.year-open').innerHTML=seal+'拆开来信 <span aria-hidden="true">↗</span>';
      else if (box.classList.contains('year-unfold')) q(box,'.year-unwrap').textContent='合上信纸';
    });
    return watch;
  }

  // The browser manages the focus trap, Escape and return to the opener.
  function openLetter() {
    if (!sky || post?.open) return;
    const f=sky.event, story=sceneFor(f), spring=f.slug==='spring';
    const saved=!owner && !f.preview && calendar.received(f);
    const dialog=document.createElement('dialog');
    post=dialog;
    dialog.className='year-post';
    dialog.dataset.turn=f.turn;
    dialog.setAttribute('aria-labelledby','year-heading');
    const action=owner||f.preview ? '读下半句' : f.gift.label;
    dialog.innerHTML=`<article class="year-letter">
      <div class="year-plate">${skyline}<button class="year-close" type="button" aria-label="关闭来信">×</button></div>
      <div class="year-letter-body">
        <p class="year-to"><span>${story.heading} · ${f.newYear}${f.preview?' · 预览':''}</span>给 ${receiver}</p>
        <h2 id="year-heading" tabindex="-1" autofocus>${story.title}</h2>
        <p class="year-line">${story.line}</p>
        <p class="year-wish">${story.left}<span hidden>${story.right}</span></p>
        <div class="year-sign"><span class="year-postcode" aria-hidden="true">${owner?'西窗':'东窗'} · ${f.newYear}</span>${seal} 小词窝 · ${spring?'团圆邮局':'新年邮局'}</div>
        <div class="year-actions">
          <button type="button" class="year-unwrap">${action}</button>
          <button type="button" class="year-write" ${inbox()?'':'hidden'}>写给 ${friend} <span aria-hidden="true">→</span></button>
        </div>
        <span class="year-status" role="status"></span>
      </div>
    </article>`;
    document.body.append(dialog);
    const watch=paintArt(dialog,f,true);
    const button=q(dialog,'.year-unwrap');
    function unfold() {
      q(dialog,'.year-wish span').hidden=false;
      dialog.classList.add('year-unfold');
      button.textContent=dialog.classList.contains('year-plain')?'合上信纸':
        spring?'再点一次灯':f.turn==='dawn'?'再飞一次':'再放一场烟花';
    }
    if (saved) unfold();
    button.onclick=()=>{
      if (dialog.matches('.year-plain.year-unfold')) return dialog.close();
      if (!dialog.classList.contains('year-unfold')) {
        unfold();
        if (!owner && !f.preview && calendar.info()?.welcomeKey === f.welcomeKey) {
          calendar.keepGift(f);
          sky?.view.classList.toggle('year-kept',calendar.received(f));
        }
        q(dialog,'.year-status').textContent=story.left+story.right;
      }
      const plate=q(dialog,'.year-plate');
      plate.classList.add('year-rewind');
      void plate.offsetWidth;
      plate.classList.remove('year-rewind');
      // Replay the scene even on a short landscape screen.
      dialog.scrollTop=0;
    };
    q(dialog,'.year-close').onclick=()=>dialog.close();
    dialog.onclick=e=>{if (e.target===dialog) dialog.close();};
    q(dialog,'.year-write').onclick=()=>{
      const mail=inbox();
      if (!mail) {
        q(dialog,'.year-status').textContent='留言暂时连不上，请稍后从留言区再试。';
        q(dialog,'.year-status').classList.add('year-alert');
        return;
      }
      dialog.close('write');
      mail.click();
    };
    dialog.addEventListener('close',()=>{
      watch.disconnect(); dialog.remove();
      if(post===dialog)post=null;
      if (sky && !dialog.returnValue && document.activeElement===document.body) q(sky.view,'.year-open').focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    dialog.scrollTop=0;
  }

  function unmount() {
    if (!sky) return;
    const {page,view,watch,fit}=sky;
    fit.disconnect(); watch.disconnect();
    delete page.dataset.turn;
    page.style.removeProperty('--yl-h');
    page.querySelectorAll('.year-jewel').forEach(n=>n.remove());
    view.remove();
    sky=null;
  }

  function mount(host,f) {
    const page=host.closest('.shell,.care-page');
    const story=sceneFor(f);
    page.dataset.turn=f.turn;
    const view=document.createElement('section');
    view.className='year-view';
    view.setAttribute('aria-label',story.heading+'特别篇');
    const isClock=f.turn==='eve' && !f.preview;
    const title=isClock?'':f.turn==='eve'?`${f.newYear-1} → ${f.newYear}`:story.title;
    view.innerHTML=`${skyline}
      <div class="year-intro">
       <p class="year-issue">${story.heading} · ${isClock?'距离 '+f.newYear+' 还有':f.turn==='eve'?'主题预览':f.newYear+(f.preview?' · 预览':'')}</p>
       <h2 class="year-title" ${isClock?'role="timer" aria-live="off"':''}>${title}</h2>
       <button class="year-open" type="button" aria-haspopup="dialog">${seal}${story.call}<span aria-hidden="true">↗</span></button>
      </div>`;
    view.classList.toggle('year-kept',!owner && !f.preview && calendar.received(f));
    q(view,'.year-open').onclick=openLetter;
    host.insertBefore(view, q(host,'.window-welcome'));
    const watch=paintArt(view,f,false);
    // Let the valley run to both edges of the page even when the content
    // column is capped. The side navigation never sits on top of a window.
    const align=()=>{
      if (!view.isConnected) return;
      const r=view.getBoundingClientRect(), p=page.getBoundingClientRect();
      const edge=owner ? p.left : host.closest('.main').getBoundingClientRect().left;
      const left=Math.min(r.left,edge);
      view.style.setProperty('--yl-l',(left-r.left)+'px');
      view.style.setProperty('--yl-r',Math.min(0,r.right-p.right)+'px');
      page.style.setProperty('--yl-h',Math.round(r.bottom-p.top)+'px');
    };
    const fit=new ResizeObserver(align);
    for(const element of [view,page,host.closest('.daily-scenes,.care-content'),q(page,'.care-header,.sidebar')]) {
      if (element) fit.observe(element);
    }
    align();
    sky={view,page,host,event:f,fit,watch,clock:isClock?q(view,'.year-title'):null};
  }

  function paintDate(host,f) {
    const page = host.closest('.shell,.care-page');
    if (owner) {
      const note=q(page,'.season-note');
      if (f?.turn && note) note.textContent=f.salutation+'，David';
      return;
    }
    const date=q(host,'.focus-label')?.lastChild;
    const current=new Date().toLocaleDateString('zh-CN',{timeZone:calendar.TIME_ZONE,month:'long',day:'numeric',weekday:'long'});
    if (date?.nodeType===Node.TEXT_NODE) date.nodeValue=f?.turn?
      (f.preview?'主题预览':current.replace(/星期.$/,''))+' · '+sceneFor(f).heading:current;
    const edition=q(page,'.edition'), note=q(page,'.sidebar-note p');
    if(f?.turn){
      if(edition) edition.textContent=f.salutation+'，Lynn';
      if(note) {
        const title=document.createElement('strong');
        title.textContent=f.label;
        note.replaceChildren(title,f.signOff);
      }
    }else{
      if(edition) edition.textContent='手机放下，单词拿起';
      if(note) note.textContent='词本和进度会保存在这台设备，再同步到云端。';
    }
  }

  // Only the clock changes once a second. Other scenes sleep until the next
  // civil boundary. Re-read time on return, never rewind or rebuild the desk.
  const localMs = () => (Date.now()+zone)%day;
  function countdown() {
    if (!sky?.clock || document.hidden) return;
    const rest = Date.UTC(sky.event.newYear,0,1) - zone - Date.now();
    if (rest<=0 || rest>day) return refresh();
    sky.clock.textContent=compactTime(Math.ceil(rest/1000));
    tick=setTimeout(rest<=1000?refresh:countdown, (rest-1)%1000+6);
  }
  function nextBoundary(f) {
    const end=f?.turn==='night' && !f.preview ? 6*3600000 : day;
    tick=setTimeout(refresh,Math.max(10,end-localMs()+12));
  }
  function refresh() {
    clearTimeout(tick);
    if (document.hidden) return;
    const page=q(root,owner?'.care-page':'.shell[data-route="home"]');
    if (observed!==page) {
      nav.disconnect();
      if(page)nav.observe(page,{attributes:true,attributeFilter:['data-view','data-space-view']});
      observed=page;
    }
    const host=q(root,hostSelector);
    if (!host) {
      unmount();
      if(post?.open)post.close();
      const gate=document.querySelector(owner?'#care-app .login-wrap':'.sync-entry-layer');
      if(gate) entry(gate);
      return;
    }
    const f=calendar.info();
    const refocus=sky && document.activeElement===q(sky.view,'.year-open');
    const changed=!!sky && (sky.event.turn!==f?.turn || sky.event.key!==f?.key);
    if (sky && (changed || sky.host!==host || !sky.view.isConnected)) {
      unmount();
      if (!owner) calendar.apply();
    }
    if (f?.turn && !sky) {
      if (!owner && document.body.dataset.festival!==f.slug) calendar.apply();
      mount(host,f);
      paintDate(host,f);
      if (refocus) q(sky.view,'.year-open').focus({preventScroll:true});
    } else if (!f?.turn && changed) paintDate(host,f);
    if (sky?.clock) countdown();
    else nextBoundary(f);
  }
  const nav=new MutationObserver(refresh);
  new MutationObserver(refresh).observe(root,{childList:true});
  if(!owner) new MutationObserver(records=>{
    for(const r of records) {
      if([...r.addedNodes,...r.removedNodes].some(n=>n.classList?.contains('sync-entry-layer'))) {
        refresh();
        break;
      }
    }
  }).observe(document.body,{childList:true});
  window.addEventListener(owner?'lynn-care-rendered':'lynn-home-rendered',refresh);
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pagehide',()=>clearTimeout(tick));
  window.LynnYearlight=true;
  refresh();
})();
