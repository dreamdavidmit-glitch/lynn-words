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
  // Opposite ends of one illustration. Both narrators are the nest, never
  // a quotation from the other user. The two texts can be read independently.
  const issues = {
    laba: ['腊八','慢火熬一场雪','去灶边暖暖','搅一搅热粥','再搅一圈','粥铺',
      ['窗上起雾了。用勺子在粥里绕一圈，刚才还躲在碗底的红枣，慢悠悠地浮到了最上面。','热粥要小口吹','，日子也可以一口一口来。'],
      ['昨晚泡好的米，今天煮开了花。盛到第二碗的时候，特意把锅底那颗最甜的红枣捞了出来。','两碗一样满','，不偏心，红枣一人一颗。']],
    valentine: ['情人节','一封会开花的信','拆开花笺','让花开出来','再开一次','花店',
      ['这封信有一点厚，没写收件地址，只在封口压了一颗小小的种子。把它摊在有阳光的地方吧。','有些话写下来只有几个字','，长出来却是一整个春天。'],
      ['原本打算送一束花。走到邮筒前，才发现有一种花，刚好可以折进一封信里。','希望有一天路过花店','，可以直接指给身边的人看。']],
    lantern: ['元宵节','河上有盏猜不透的灯','猜个灯谜','点灯看谜底','再点一次灯','灯市',
      ['桥下的灯写着：住在纸上，走过千里；明明没有嘴，却能替人说一句「我到了」。','猜一样东西','：一封信。就像你正在读的这封。'],
      ['岸边的灯写着：白天收在柜子里，夜里飘在水面上。船儿去得远，它就跟得长。','猜一束光','：船灯的倒影。顺着它就能找到回家的船。']],
    qingming: ['清明','风把春天吹近了','去河堤散步','放飞纸鸢','再放高一点','春邮',
      ['雨停了一小会儿。柳枝垂到水里，燕子从桥洞下穿过去，手里的棉线忽然轻轻动了一下。','想念谁的时候','，就让风替你往那边走一会儿。'],
      ['抬头看见一只风筝。它飞得很远，尾巴上的几片碎布，却和小时候见过的一模一样。','有些日子可以安静地过','，连想念都不必说出声。']],
    dragonboat: ['端午','一江青绿，等一声鼓','去看龙舟','划过水面','再划一程','渡口',
      ['江边的第一面鼓响了。龙舟上几十支桨一起落进水里，岸边有人把粽叶剥开，甜香也追了上来。','今天不必争第一','，和喜欢的人划到同一个渡口，就很好。'],
      ['小船藏在芦苇后面。等到龙头探出来，才发现船上的人一直在往同一个方向使劲。','有人替你掌舵的时候','，你也可以停下来，吃一口刚剥好的粽子。']],
    may20: ['520','词典外的那一页','查一个特别的词','翻到手写释义','再翻一页','书局',
      ['home /həʊm/，名词，家。小词窝的这本字典里，有人用铅笔在这一行旁边添了个小小的星号。','星号旁边写着','：今天发生的小事，第一时间想讲给谁听。'],
      ['home /həʊm/ 的例句旁边，夹着两张书签。它们从不同的页码出发，刚好在这里碰面。','书签背面还写了一行','：想去的地方，也可以是有一个人在的地方。']],
    qixi: ['七夕','银河的两岸','看看鹊桥','放飞一只喜鹊','再飞一次','星桥',
      ['东边的星星往河心走了一点，停下来等。今晚的桥有两头，一头接着你的窗，另一头接着他的。','隔着一条银河','，也能把一句晚安送到对岸。'],
      ['站在西岸看，东边那颗星刚好落在屋檐上。喜鹊衔着一根细线，正等两边的灯亮起来。','原来桥可以从两端','，一起往中间修。']],
    midautumn: ['中秋','把月亮分成两半','坐下赏月','把月光倒进茶里','再斟一杯','桂堂',
      ['小兔把桌上的两只茶杯摆得远远的。倒上茶的时候，窗外那轮月亮竟然同时落进了两只杯子。','月亮不用分','，你们各有完整的一轮。'],
      ['本来准备把月饼一切为二，抬头看看天，又低头看看茶杯，忽然多了个不用切的办法。','把两只杯子都斟满','，今晚的月色就够两个人喝了。']],
    national: ['国庆','开往山河深处','取一张靠窗票','让列车出发','再坐一程','车站',
      ['车窗外的稻田连成一片金色。座位上的两张票，终点相同，一张靠窗，另一张也想看风景。','最好的靠窗位','，是看到漂亮的地方，就有人拍拍你的肩膀。'],
      ['火车穿过隧道的一瞬间，玻璃上先映出两个人的影子。下一秒，田野和远山一下子铺开。','想收藏的风景里','，也有那一秒的倒影。']],
    birthday: ['Lynn 的生日','今天，轮到你许愿','拆开生日小笺','点亮生日蜡烛','再点一次','愿望',
      ['今天的山谷把最亮的一颗星借给了蛋糕。愿望留在心里就好，小词窝只负责替你把蜡烛点亮。','生日快乐，Lynn','。愿你不用先做得很好，才值得被庆祝。'],
      ['蛋糕准备好了。给 Lynn 的那一块，悄悄多放了一颗草莓。还剩一句祝福，最好是你自己写的。','今天庆祝的','，是她来到这个世界，也来到你的世界。']],
    halloween: ['万圣夜','谁在偷偷敲门','看门外是谁','点亮南瓜灯','再找找小猫','糖铺',
      ['咚、咚、咚。门外一双眼睛眨了眨，南瓜灯也跟着眨了眨。到底是谁藏在灯后呢？','是只装扮成小怪兽的黑猫','。举起爪子，递给你口袋里最后一颗糖。'],
      ['小黑猫来借一颗糖。走到路口，又跑回来借了一颗，说是山谷里有两扇门要敲。','一颗给她，一颗给你','。猫的那份，换成小鱼干了。']],
    lidong: ['立冬','围巾织到了窗边','去窗边取暖','点起炉火','再添一把柴','暖炉',
      ['窗玻璃上结了第一层白霜。毛线团从摇椅上滚下来，一直滚到了暖炉边。','围巾织得长了一点','，正好把一双冰凉的手也裹进去。'],
      ['要织多长才合适呢？绕过脖子，还要多留出一截，给忘记戴手套的人藏一藏手。','冬天来了','，问一句「冷不冷」也能暖和好久。']],
    thanks: ['感恩节','枫叶背面的小字','拾一片枫叶','翻到叶子背面','再翻一次','林间',
      ['路边的枫叶落到书页上。翻过来才发现，沿着每一条叶脉，都写着一件容易被忘掉的小事。','比如那句「到家了吗」','，比如你讲了第二遍，对方还是听完了。'],
      ['今天选了一片最大的枫叶当信纸。写完第一件想谢谢她的事，才发现叶脉间还有好多空白。','最想谢谢的也许是','，有人愿意把普通的一天，讲给你听。']],
    dongzhi: ['冬至','最长的夜，慢慢圆','来吃碗汤圆','捞起一颗汤圆','再捞一颗','冬夜',
      ['锅里的汤圆一开始都沉在水底。等窗户蒙上一层薄雾，它们才一颗一颗，浮了起来。','夜到这里就最长了','，明天起，光会慢慢回来。'],
      ['夜很长，刚好够把两碗汤圆端到桌上。小紫怪数了三遍，终于肯定两边的芝麻馅一样多。','最冷的日子里','，愿你也一直有一碗热的。']],
    christmas: ['圣诞季','雪落在末班车上','打开雪夜车票','点亮树顶的星','再亮一次','雪站',
      ['小火车越过最后一座桥，积雪把车轮的声音垫得很轻。终点站有一棵树，树顶还缺一颗星。','等你点亮它','，隔着很远，也能一眼认出回家的方向。'],
      ['最后一班车快到了。山谷里的灯一盏盏亮起来，站台旁那棵树，把最高的一根枝条伸向了你。','给那根枝条挂上星星吧','。让每个晚归的人，都有一盏灯可找。']]
  };
  const season = () => {
    const snow=window.LynnChristmas?.info?.();
    if (snow) return {...snow,slug:'christmas',turn:'christmas',newYear:snow.year};
    const f=calendar.info();
    if (!f || !issues[f.slug]) return f;
    return {...f,turn:f.slug,newYear:calendar.parts(f.date).year};
  };

  function sceneFor(f) {
    if (issues[f.turn]) {
      const [heading,title,call,reveal,again,office,east,west]=issues[f.turn];
      const [line,left,right]=owner ? west : east;
      if (f.turn==='birthday' && owner) {
        return {heading,title:'给她多留一颗草莓',call:'打开祝福小笺',reveal:'为她点亮蜡烛',again,office,line,left,right};
      }
      return {heading:f.turn==='christmas' && f.day===24?'平安夜':heading,title,call,reveal,again,office,line,left,right};
    }
    const key=f.springDay===2?'second':f.springDay===3?'third':f.turn;
    if(!owner) return config[key];
    const [line,left,right]=otherWindow[key];
    return {...config[key],line,left,right};
  }
  // The first signed-in desk can be replaced while its illustration is in flight.
  // Share that request across both mounts, but let a later letter retry a failure.
  const artwork = {};
  function art(f) {
    const key=issues[f.turn]?'season':'year';
    if (!artwork[key]) {
      const request=key==='season' ? import('./season-art.js?v=shore62') : import('./year-art.js?v=shore62');
      artwork[key]=request.finally(()=>{delete artwork[key];});
    }
    return artwork[key];
  }
  let sky, post, tick, observed, gateWatch;
  const q = (node,selector) => node.querySelector(selector);
  const inbox = () => document.querySelector(owner ? '#care-app [data-care-letter]' : 'button.message-pill[data-message-action="open"]');
  const compactTime = seconds =>
    [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(k=>String(k).padStart(2,'0')).join(' : ');
  const skyline = '<div class="year-hills" aria-hidden="true"></div>';
  const seal = `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45">
    <path d="m3 14 13-10 13 10v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM4 27l9-9m15 9-9-9"/>
    <path fill="currentColor" opacity=".16" d="M5 13 16 4l11 9-11 8Z"/>
    <path d="M3 14l11 7q2 1.4 4 0l11-7"/><path d="M16 9q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z" fill="currentColor"/></svg>`;

  // Coalesce hidden resizes into one measurement of the final viewport.
  function watchLayout(paint,...nodes) {
    const update=()=>{
      if (document.hidden) document.addEventListener('visibilitychange',update,{once:true});
      else paint();
    };
    const watch=new ResizeObserver(update);
    for (const node of nodes) if (node) watch.observe(node);
    return {update,disconnect(){
      watch.disconnect();
      document.removeEventListener('visibilitychange',update);
      window.removeEventListener('online',update);
    }};
  }

  // The entry only wears the ornament. No change to forms, credentials or tab order.
  function dress(planet,event,artwork) {
    if (!planet || q(planet,'.year-jewel')) return;
    const [back,front]=artwork.ornament(event.turn,owner,event.springDay);
    planet.insertAdjacentHTML('afterbegin', `<span class="year-jewel year-far" aria-hidden="true">${back}</span>`);
    planet.insertAdjacentHTML('beforeend', `<span class="year-jewel year-near" aria-hidden="true">${front}</span>`);
  }
  function entry(gate) {
    const f=season();
    if (gate.dataset.turn!==f?.turn || gate.dataset.yearSheet!==String(f?.springDay||'') ||
        gate.dataset.yearKey!==(f?.key||'')) {
      gate.dataset.yearKey=f?.key||'';
      gate.dataset.yearSheet=String(f?.springDay||'');
      gate.querySelectorAll('.year-jewel').forEach(n=>n.remove());
      if (f?.turn) gate.dataset.turn=f.turn;
      else delete gate.dataset.turn;
      const heading=q(gate,'#sync-title');
      if (heading) heading.textContent=(f?.turn?f.salutation:'欢迎回来')+'，Lynn';
      gateWatch?.disconnect();
      const planet=f?.turn && q(gate,'nest-orbit');
      if (planet) {
        // Short gates hide the planet. Wait for a real box, including after rotation.
        const current=()=>planet.isConnected && gate.dataset.turn===f.turn && gate.dataset.yearSheet===String(f.springDay||'');
        const load=watchLayout(()=>{
          if (!current() || !planet.getClientRects().length) return;
          // Don't poison the module map with a failed import on a cold offline
          // launch. The form remains usable; the ornament can wait for a signal.
          if (navigator.onLine===false) {
            window.addEventListener('online',load.update,{once:true});
            return;
          }
          load.disconnect();
          art(f).then(m=>{if (current()) dress(planet,f,m);}).catch(()=>{});
        },planet);
        gateWatch=load;
      }
    }
    nextBoundary(f);
  }

  function paintArt(box, f, dialog) {
    const hills = q(box, '.year-hills');
    let size, view;
    const draw = () => {
      if (!view || !hills.isConnected) return;
      const rect=hills.getBoundingClientRect();
      const aspect=rect.width/rect.height;
      if (!Number.isFinite(aspect) || !aspect || Math.abs(aspect-size)<.018) return;
      if (!dialog && !size) dress(box.closest('.daily-scenes,.care-content')?.querySelector('nest-orbit'),f,view);
      size=aspect;
      hills.innerHTML=view.landscape(aspect, f.turn, dialog, owner, f.springDay);
      // Anchor the painted bank even when text wraps. Absorb subpixel
      // rounding at the sky, not as dark seams at the edges of the paper.
      const scene=hills.firstElementChild, bounds=scene?.viewBox?.baseVal;
      if (bounds) {
        const fit=bounds.width/bounds.height/aspect;
        scene.setAttribute('preserveAspectRatio',fit>1.02?'xMidYMax meet':fit<.98?'none':'xMidYMax slice');
      }
    };
    const watch=watchLayout(draw,hills);
    art(f).then(m => {
      if (!hills.isConnected) return;
      view=m;
      watch.update();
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

  // Stamp the letter and, after a real gift was kept, the return path.
  // Reuse the rug's motif; a missing module leaves a working envelope.
  function stamp(icon,f) {
    import('./season-marks.js?v=almanac1').then(({markPath})=>{
      const mark=markPath(f.turn,f.springDay);
      if(!mark || !icon?.isConnected) return;
      icon.setAttribute('viewBox','0 0 48 48');
      icon.setAttribute('stroke-width','2.7');
      icon.setAttribute('stroke-linecap','round');
      icon.setAttribute('stroke-linejoin','round');
      const shape=document.createElementNS('http://www.w3.org/2000/svg','path');
      shape.setAttribute('d',mark);
      icon.replaceChildren(shape);
    }).catch(()=>{});
  }

  function keptPost(view,f) {
    if (owner || f.preview || !f.gift || !calendar.received(f)) return;
    view.classList.add('year-kept');
    const opener=q(view,'.year-open');
    opener.setAttribute('aria-description','这封信已经收好，可以随时重温。');
    stamp(q(opener,'svg'),f);
  }


  // Only the matching edition links to this year's standalone invitation.
  // The fragment picks a salutation, never a session. No referrer or opener.
  const lakeNight = f => !f.preview && f.slug==='newyear' && f.newYear===2027;
  function lakeLink(f,letter=false) {
    const a=document.createElement('a');
    a.className='year-lake';
    a.tabIndex=0; // Keep the invitation after the letter in keyboard navigation.
    a.href='https://two-windows-2027.pages.dev/#'+receiver;
    a.target='_blank';
    a.rel='noopener noreferrer';
    const eve=f.turn==='eve';
    const caption=eve?(letter?'去湖边':'湖边见'):f.turn==='night'?'湖畔烟花':'重看烟花';
    if(eve && !letter) {
      a.classList.add('year-date');
      a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.7 4.8 1.7 6 6 7-4.3.9-5.3 2.1-6 7-.8-4.9-1.8-6.1-6-7 4.2-1 5.2-2.2 6-7Z"/><path d="M3 16h5m8 0h5M6 19.5h12M10 22h4"/></svg>';
      a.append(caption);
    } else {
      a.innerHTML=caption+' <span aria-hidden="true">↗</span>';
    }
    a.setAttribute('aria-label',caption+(eve?'，看零点烟花':'')+'，在新窗口打开跨年邀请函');
    return a;
  }
  function lakeEntry(view,f) {
    if (!lakeNight(f)) return;
    const button=q(view,'.year-open'), pair=document.createElement('div');
    pair.className='year-route';
    button.parentElement.classList.add('paired');
    button.before(pair);
    const title=f.turn==='eve'?'跨年信':f.turn==='night'?'接住星星':'晨光信';
    button.setAttribute('aria-label',title+'，'+sceneFor(f).call);
    button.innerHTML=seal+title;
    pair.append(button,lakeLink(f));
  }
  function letterShow(dialog,f) {
    if(!lakeNight(f))return;
    q(dialog,'.year-postcode').replaceWith(lakeLink(f,true));
    if(f.turn!=='eve')return;
    const plate=q(dialog,'.year-plate');
    let show, start=performance.now();
    // Optional decoration: keep the offline cut-paper fireworks until this
    // single, locally served module has successfully painted the sky.
    import('./midnight/sky.js?v=tide90').then(({mountSky})=>{
      if(!dialog.open||!dialog.isConnected||dialog.classList.contains('year-plain'))return;
      const canvas=document.createElement('canvas');
      canvas.setAttribute('aria-hidden','true');
      canvas.className='year-pyro';
      plate.append(canvas);
      show=mountSky(canvas,{postcard:true,water:()=>.65,
        sample:()=>({kind:'card',time:(performance.now()-start)/1000+.14})});
      if(show)plate.classList.add('has-pyro');
      else canvas.remove();
    }).catch(()=>{});
    return {
      restart(){start=performance.now();show?.vary();},
      close(){show?.destroy();}
    };
  }

  // The browser manages the focus trap, Escape and return to the opener.
  function openLetter() {
    if (!sky || post?.open) return;
    const f=sky.event, story=sceneFor(f), spring=f.slug==='spring';
    const saved=!owner && !!f.gift && !f.preview && calendar.received(f);
    const dialog=document.createElement('dialog');
    post=dialog;
    dialog.className='year-post';
    dialog.dataset.turn=f.turn;
    if (f.springDay) dialog.dataset.yearSheet=f.springDay;
    dialog.setAttribute('aria-labelledby','year-heading');
    const action=story.reveal || ({spring:'打开这封新春信',night:'接住第一颗星',dawn:'放飞纸飞机',feast:'点亮团圆灯',eve:'再看一次烟花'}[f.turn]) || (owner||f.preview ? '读下半句' : f.gift.label);
    dialog.innerHTML=`<article class="year-letter">
      <div class="year-plate">${skyline}<button class="year-close" type="button" aria-label="关闭来信">×</button></div>
      <div class="year-letter-body">
        <p class="year-to"><span>${story.heading} · ${f.newYear}${f.preview?' · 预览':''}</span>给 ${receiver}</p>
        <h2 id="year-heading" tabindex="-1" autofocus>${story.title}</h2>
        <p class="year-line">${story.line}</p>
        <p class="year-wish">${story.left}<span hidden>${story.right}</span></p>
        ${f.turn==='qixi'?'<p class="bridge-note" role="status"></p>':''}
        <div class="year-sign">
          <span class="year-postcode" aria-hidden="true">${owner?'西窗':'东窗'} · ${f.newYear}</span>
          <svg class="year-frank" aria-hidden="true" viewBox="0 0 94 22" fill="none" preserveAspectRatio="none">
            <path pathLength="1" stroke="currentColor" d="M1 6Q13 1 25 6T49 6T73 6Q83 1 93 6M1 11Q13 6 25 11T49 11T73 11Q83 6 93 11M1 16Q13 11 25 16T49 16T73 16Q83 11 93 16"/>
          </svg>
          <span class="year-die" aria-hidden="true">${seal}</span>
          <span>小词窝 · ${story.office || (spring?'团圆邮局':'新年邮局')}</span>
        </div>
        <div class="year-actions">
          <button type="button" class="year-unwrap">${action}</button>
          <button type="button" class="year-write" ${inbox()?'':'hidden'}>写给 ${friend} <span aria-hidden="true">→</span></button>
        </div>
        <span class="year-status" role="status"></span>
      </div>
    </article>`;
    document.body.append(dialog);
    const watch=paintArt(dialog,f,true);
    const fire=letterShow(dialog,f);
    stamp(q(dialog,'.year-die svg'),f);
    const button=q(dialog,'.year-unwrap');
    function unfold() {
      q(dialog,'.year-wish span').hidden=false;
      dialog.classList.add('year-unfold');
      button.textContent=dialog.classList.contains('year-plain')?'合上信纸':
        story.again || ({spring:['','再拆一次','再点一次灯','再看一次'],feast:['再点一次灯']}[f.turn]?.[f.springDay]
          || (f.turn==='dawn'?'再飞一次':f.turn==='night'?'再接一颗星':'再放一场烟花'));
    }
    if (saved) unfold();
    button.onclick=()=>{
      if (dialog.matches('.year-plain.year-unfold')) return dialog.close();
      if (!dialog.classList.contains('year-unfold')) {
        unfold();
        if (!owner && f.gift && !f.preview && calendar.info()?.welcomeKey === f.welcomeKey) {
          calendar.keepGift(f);
          if (sky?.event === f) keptPost(sky.view,f);
        }
        q(dialog,'.year-status').textContent=story.left+story.right;
      }
      fire?.restart();
      // A still postcard has nothing to rewind. Keep the newly revealed line in view.
      if (!matchMedia('(prefers-reduced-motion:no-preference)').matches) return;
      const plate=q(dialog,'.year-plate');
      plate.classList.add('year-rewind');
      void plate.offsetWidth;
      const rewind=dialog.scrollTop && getComputedStyle(plate).position!=='sticky';
      plate.classList.remove('year-rewind');
      if (rewind) dialog.scrollTop=0;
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
      fire?.close();watch.disconnect(); dialog.remove();
      if(post===dialog)post=null;
      if (sky && !dialog.returnValue && document.activeElement===document.body) q(sky.view,'.year-open').focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    sky.bridge?.reflect();
    dialog.scrollTop=0;
  }

  // Read only the existing, already public-to-the-pair lamp state. No chat
  // content, polling, generated messages or new storage. Opening the letter
  // alone is deliberately *not* enough to finish the bridge.
  function bridge(host,page) {
    const words={
      none:'在留言里选「留一盏灯」再寄出。两边的灯同时亮着，鹊桥就会合拢。',
      lynn:'东岸的灯亮了。等 David 也寄出一盏灯，桥就接上了。',
      owner:'西岸的灯亮了。等 Lynn 也寄出一盏灯，桥就接上了。',
      both:'两边的灯都亮了。你们把银河接成了一座桥。'
    };
    function reflect(){
      const value=q(host,'.window-welcome')?.dataset.glow || 'none';
      if(page.dataset.lamps!==value)page.dataset.lamps=value;
      if(post?.dataset.turn!=='qixi'||!post.open)return;
      if(post.dataset.lamps===value)return;
      post.dataset.lamps=value;
      q(post,'.bridge-note').textContent=words[value]||words.none;
    }
    const light=new MutationObserver(reflect);
    light.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['data-glow']});
    reflect();
    return {reflect,stop:()=>{light.disconnect();delete page.dataset.lamps;}};
  }

  function unmount() {
    if (!sky) return;
    const {page,view,watch,fit}=sky;
    sky.bridge?.stop();
    fit.disconnect(); watch.disconnect();
    delete page.dataset.turn;
    delete page.dataset.yearSheet;
    page.style.removeProperty('--yl-h');
    page.querySelectorAll('.year-jewel').forEach(n=>n.remove());
    view.remove();
    sky=null;
  }

  function mount(host,f) {
    const page=host.closest('.shell,.care-page');
    const story=sceneFor(f);
    page.dataset.turn=f.turn;
    if (f.springDay) page.dataset.yearSheet=f.springDay;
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
    lakeEntry(view,f);
    keptPost(view,f);
    q(view,'.year-open').onclick=openLetter;
    host.insertBefore(view, q(host,'.window-welcome'));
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
    const fit=watchLayout(align,view,page,host.closest('.daily-scenes,.care-content'),q(page,'.care-header,.sidebar'));
    align();
    const watch=paintArt(view,f,false);
    sky={view,page,host,event:f,fit,watch,bridge:f.turn==='qixi'?bridge(host,page):null,clock:isClock?q(view,'.year-title'):null};
  }

  function paintDate(host,f) {
    const page = host.closest('.shell,.care-page');
    if (owner) {
      const note=q(page,'.season-note');
      if (f?.turn && note) note.textContent=f.turn==='birthday' ? '今天是 Lynn 的生日' : f.salutation+'，David';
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
    const time=compactTime(Math.ceil(rest/1000));
    if (sky.clock.textContent!==time) sky.clock.textContent=time;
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
    // A daily refresh may redraw the inert study desk behind the sign-in gate.
    // Keep its illustration and timers unmounted until login actually finishes.
    const gate=document.querySelector(owner?'#care-app .login-wrap':'.sync-entry-layer');
    if (!gate && gateWatch) {gateWatch.disconnect();gateWatch=null;}
    // A day change emits home-rendered before layout assigns the space.
    // Let nav observe that assignment; this isn't a departure from the letter.
    if (!gate && !owner && page && !page.hasAttribute('data-space-view')) return;
    const host=!gate && q(root,hostSelector);
    if (!host) {
      unmount();
      if(post?.open)post.close();
      if(gate) entry(gate);
      return;
    }
    const f=season();
    const changed=!!sky && (sky.event.turn!==f?.turn || sky.event.key!==f?.key);
    // A letter belongs to its opening scene. Never replay its actions on a new date.
    if (changed && post?.open) post.close();
    const refocus=sky && document.activeElement===q(sky.view,'.year-open');
    if (!owner && (changed || !sky) &&
        (f?.turn==='christmas' || document.body.classList.contains('christmas-active'))) {
      window.LynnChristmas?.apply?.();
    }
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
