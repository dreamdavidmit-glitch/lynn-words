// WeChat public platform: we-emoji v1.3.10. Only plain [表情名] goes into a letter.
// The static asset path comes from the catalogue, never from user input.
'use strict';
window.LynnMailFaces = (() => {
  const root = 'https://res.wx.qq.com/t/wx_fed/we-emoji/res/v1.3.10/assets/';
  const classic = `微笑 撇嘴 色 发呆 得意 流泪 害羞 闭嘴 睡 大哭
    尴尬 发怒 调皮 呲牙 惊讶 难过 酷 囧 抓狂 吐
    偷笑 愉快 白眼 傲慢 饥饿 困 惊恐 流汗 憨笑 悠闲
    奋斗 咒骂 疑问 嘘 晕 疯了 衰 骷髅 敲打 再见
    擦汗 抠鼻 鼓掌 糗大了 坏笑 左哼哼 右哼哼 哈欠 鄙视 委屈
    快哭了 阴险 亲亲 吓 可怜 菜刀 西瓜 啤酒 篮球 乒乓
    咖啡 饭 猪头 玫瑰 凋谢 嘴唇 爱心 心碎 蛋糕 闪电
    炸弹 刀 足球 瓢虫 便便 月亮 太阳 礼物 拥抱 强
    弱 握手 胜利 抱拳 勾引 拳头 差劲 爱你 NO OK
    爱情 飞吻 跳跳 发抖 怄火 转圈 磕头 回头 跳绳 投降
    激动 乱舞 献吻 左太极 右太极`.split(/\s+/);
  // Salute (smiley_83b) and Fight (Expression_84) are identical. Show 抱拳 once.
  const modern = {
    奸笑:'2_02', 嘿哈:'2_04', 捂脸:'2_05', 机智:'2_06', 茶:'2_07', 红包:'2_09',
    蜡烛:'2_10', 耶:'2_11', 皱眉:'2_12', 鸡:'2_14', 福:'2_15', 挥手:'smiley_39b',
    發:'2_16', 小狗:'2_17', 吃瓜:'Watermelon', 加油:'Addoil', 汗:'Sweat',
    天啊:'Shocked', Emm:'Cold', 社会社会:'Social', 旺柴:'Yellowdog', 好的:'NoProb',
    打脸:'Slap', 哇:'Wow', 加油加油:'KeepFighting', 翻白眼:'Boring', 666:'666',
    让我看看:'LetMeSee', 叹气:'Sigh', 苦涩:'Hurt', 裂开:'Broken', 脸红:'Flushed',
    开心:'Happy', 破涕为笑:'Lol', 烟花:'Fireworks', 爆竹:'Firecracker', 庆祝:'Party',
    恐惧:'Terror', 无语:'Duh', 失望:'LetDown', 生病:'Sick', 合十:'Worship'
  };
  const faces = new Map();
  function register(name, path) {
    faces.set(name, {id:faces.size+1, name, code:'['+name+']', url:root+path});
  }
  classic.forEach((name,i)=>register(name,'Expression/Expression_'+(i+1)+'@2x.png'));
  for (const [name,file] of Object.entries(modern)) register(name,'newemoji/'+file+'.png');

  const gestures = [...classic.slice(78), '挥手','合十'];
  const things = [...classic.slice(55,78), '茶','红包','蜡烛','鸡','福','發','小狗','烟花','爆竹','庆祝'];
  const groups = [
    ['常用','微笑 捂脸 破涕为笑 旺柴 爱心 拥抱 呲牙 害羞 偷笑 让我看看 亲亲 玫瑰 嘿哈 耶 吃瓜 加油 强 合十 可怜 苦涩 裂开 叹气 月亮 庆祝'.split(' ').map(name=>faces.get(name))],
    ['笑脸',Array.from(faces.values()).filter(f=>!gestures.includes(f.name) && !things.includes(f.name))],
    ['动作',gestures.map(name=>faces.get(name))],
    ['生活',things.map(name=>faces.get(name))]
  ];

  // Start only on first use. Request the same list (popular first), regardless of
  // message content. No credentials, referrer, external scripts or per-send URLs.
  const order = [...new Set(groups.flatMap(([,items])=>items))];
  const side=96, bytes=side*side*4;
  const sheet=new Map();
  let started=false, loading=false;
  function paint(ctx, picture) {
    if (picture instanceof ImageData) ctx.putImageData(picture,0,0);
    else ctx.drawImage(picture,0,0,side,side);
  }
  function draw(node, picture) {
    if (!picture || node.firstElementChild) return;
    const tile=document.createElement('canvas');
    tile.width=tile.height=side;
    tile.setAttribute('aria-hidden','true');
    const ctx=tile.getContext('2d');
    if (!ctx) return;
    paint(ctx,picture);
    node.append(tile);
    node.classList.add('inked');
  }
  function ready(face,picture) {
    sheet.set(face.id,picture);
    document.querySelectorAll('.letter-face[data-stamp="'+face.id+'"]:not(.inked)').forEach(n=>draw(n,picture));
  }

  // Optional, separate local cache of the public pixels only. Each batch is
  // independent so the first 24 survive a short visit. Never cache mail or picks.
  const batches=[];
  for (let i=0;i<order.length;i+=24) batches.push(order.slice(i,i+24));
  const tag=items=>items.map(f=>f.url).join('|');
  let artCache;
  function readArt() {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('little-mail-art',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('sheets');
      request.onerror=request.onblocked=reject;
      request.onsuccess=()=>{
        const db=artCache=request.result;
        db.onversionchange=()=>{db.close();artCache=null;};
        const read=db.transaction('sheets').objectStore('sheets').getAll();
        read.onsuccess=()=>resolve(read.result);
        read.onerror=reject;
      };
    });
  }
  const convert=(data,codec)=>new Response(new Blob([data]).stream().pipeThrough(codec)).arrayBuffer();
  async function restore(items,records) {
    try {
      const id=tag(items), hit=records.find(record=>record.tag===id);
      if (!hit) return;
      const pixels=await convert(hit.data,new DecompressionStream('gzip'));
      if (pixels.byteLength!==items.length*bytes) return;
      items.forEach((face,i)=>ready(face,new ImageData(new Uint8ClampedArray(pixels,i*bytes,bytes),side,side)));
    } catch { /* A corrupt or evicted sheet is just a cache miss. */ }
  }
  async function remember(items) {
    try {
      const tile=document.createElement('canvas');
      tile.width=tile.height=side;
      const ctx=tile.getContext('2d',{willReadFrequently:true});
      const pixels=new Uint8Array(items.length*bytes);
      items.forEach((face,i)=>{
        ctx.clearRect(0,0,side,side);
        paint(ctx,sheet.get(face.id));
        pixels.set(ctx.getImageData(0,0,side,side).data,i*bytes);
      });
      const data=await convert(pixels,new CompressionStream('gzip'));
      const tx=artCache.transaction('sheets','readwrite');
      tx.objectStore('sheets').put({tag:tag(items),data},batches.indexOf(items));
    } catch { /* Never block a letter on a storage error. */ }
  }

  async function loadSheet(retry=false) {
    if (loading || (started && !retry) || sheet.size===order.length) return;
    loading=true;
    try {
      if (!started && window.CompressionStream && window.DecompressionStream) {
        try {
          const records=await Promise.race([readArt(),new Promise(resolve=>setTimeout(()=>resolve([]),900))]);
          await Promise.all(batches.map(items=>restore(items,records)));
        } catch { /* Private browsing can disable storage. */ }
      }
      started=true;
      if (navigator.onLine===false) return;
      const queue=order.filter(face=>!sheet.has(face.id));
      let misses=0;
      async function lane() {
        while(queue.length && misses<12) {
          const face=queue.shift(), image=new Image();
          image.crossOrigin='anonymous';
          image.referrerPolicy='no-referrer';
          if (!groups[0][1].includes(face)) image.fetchPriority='low';
          const ok=await new Promise(resolve=>{
            image.onload=()=>resolve(image.naturalWidth===128 && image.naturalHeight===128);
            image.onerror=()=>resolve(false);
            image.src=face.url;
          });
          if (!ok) { misses++; continue; }
          misses=0;
          ready(face,image);
          if (artCache) {
            const items=batches.find(batch=>batch.includes(face));
            if (items.every(f=>sheet.has(f.id))) void remember(items);
          }
        }
      }
      await Promise.all(Array.from({length:12},lane));
    } finally {loading=false;}
  }
  window.addEventListener('online',()=>{if(started)loadSheet(true);});

  function stamp(face, forButton=false) {
    const el=document.createElement('bdi');
    el.className='letter-face';
    el.dataset.stamp=face.id;
    el.title=face.name;
    el.textContent=forButton ? face.name : face.code;
    if (forButton) el.setAttribute('aria-hidden','true');
    else {el.setAttribute('role','img');el.setAttribute('aria-label',face.name);}
    return el;
  }

  // Keep the original text for search, copy, old clients and unavailable artwork.
  // Only exact codes are interpreted. Never interpolate a letter as HTML.
  const pattern=/\[([^\[\]\s]{1,8})\]/g;
  function render(p, body, from=-1, to=-1) {
    if (from<0 && !body.includes('[')) {
      p.classList.remove('faces-only');p.textContent=body;return;
    }
    const out=document.createDocumentFragment();
    let count=0, only=true, next=0;
    function mark(value) {
      const highlight=document.createElement('mark');
      highlight.append(value);
      out.append(highlight);
    }
    function plain(a,b) {
      if (a===b) return;
      if (body.slice(a,b).trim()) only=false;
      if (to<=a || from>=b) {out.append(body.slice(a,b));return;}
      const left=Math.max(from,a), right=Math.min(b,to);
      out.append(body.slice(a,left));
      mark(body.slice(left,right));
      out.append(body.slice(right,b));
    }
    for (const match of body.matchAll(pattern)) {
      const face=faces.get(match[1]);
      if (!face) continue;
      plain(next,match.index);
      next=match.index+match[0].length;
      const icon=stamp(face);
      if (from<next && to>match.index) mark(icon); else out.append(icon);
      count++;
    }
    plain(next,body.length);
    p.classList.toggle('faces-only',only && count>0 && count<=3);
    p.replaceChildren(out);
    if (count) p.querySelectorAll('.letter-face').forEach(n=>draw(n,sheet.get(+n.dataset.stamp)));
  }

  // Treat one bracket code as one character when replacing or deleting a range.
  function range(value,start,end,direction=0) {
    const collapsed=start===end, base=Math.max(0,start-10);
    for (const m of value.slice(base,end+10).matchAll(pattern)) {
      if (!faces.has(m[1])) continue;
      const a=base+m.index, b=a+m[0].length;
      if (collapsed && !direction && start>a && start<b) return [b,b];
      if ((collapsed && ((direction<0 && b===start) || (direction>0 && a===start))) ||
          (start<b && end>a)) {
        start=Math.min(start,a); end=Math.max(end,b);
      }
    }
    return [start,end];
  }

  function button(cls,label,icon='') {
    const btn=document.createElement('button');
    btn.type='button';btn.className=cls;
    btn.setAttribute('aria-label',label);
    if (icon) btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg>';
    else btn.textContent=label;
    return btn;
  }
  function mount(panel) {
    const field=panel?.querySelector('form textarea[name="body"]');
    const foot=panel?.querySelector('.window-foot');
    if (!field || !foot) return;
    const form=field.form, inCare=panel.classList.contains('owner-chat-panel');
    const toggle=button('face-toggle','表情','<circle cx="12" cy="12" r="9.5"/><path d="M8.5 10v.75m7-.75v.75M8 14c1.8 3 6.2 3 8 0"/>');
    toggle.append('表情');
    const deck=document.createElement('span'), tabs=document.createElement('span'), grid=document.createElement('span');
    deck.id=inCare?'care-faces':'reply-faces';
    deck.className='face-deck';deck.hidden=true;
    deck.setAttribute('role','group');deck.setAttribute('aria-label','选择表情');
    toggle.setAttribute('aria-controls',deck.id);
    toggle.setAttribute('aria-expanded','false');
    tabs.className='face-tabs';grid.className='face-grid';grid.setAttribute('role','group');
    const erase=button('face-erase','退格','<path d="m2 12 6.5-8H20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8.5L2 12Zm9-3 6 6m0-6-6 6"/>');
    const preview=document.createElement('span');
    preview.className='face-preview';
    preview.setAttribute('aria-hidden','true');
    const status=document.createElement('span');
    status.className='face-status';status.setAttribute('role','status');
    deck.append(tabs,grid,erase,status);
    foot.prepend(toggle);foot.append(preview,deck);
    const events=new AbortController();
    const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:events.signal});
    let active=-1, visible=false, checkVisibility=0;
    const blocked=()=>field.disabled || field.readOnly;
    // Show intact stamps when the paper is at rest or choosing. Focus goes
    // straight back to the native textarea for IME, copy, selection and undo.
    function alignPreview() {
      if (!preview.firstChild) return;
      const paper=field.getBoundingClientRect(), anchor=foot.getBoundingClientRect();
      if (!paper.width || !anchor.width) return;
      Object.assign(preview.style,{
        left:(paper.left-anchor.left)+'px',top:(paper.top-anchor.top)+'px',
        width:paper.width+'px',height:paper.height+'px'
      });
      field.toggleAttribute('data-face-preview',true);
      // Rotation reflows the native text independently of the shorter stamps.
      // A tap on the final line must not jump halfway up a long draft.
      if (field.selectionStart===field.value.length) field.scrollTop=field.scrollHeight;
      const caret=preview.querySelector('.face-caret');
      const lines=Math.max(1,Math.floor((preview.clientHeight-14)/24));
      const line=Math.floor((caret.offsetTop-8)/24);
      preview.scrollTop=Math.max(0,line+1-lines)*24;
    }
    function echo() {
      preview.replaceChildren();
      field.removeAttribute('data-face-preview');
      if (field===document.activeElement || !field.value.includes('[')) return;
      const value=field.value;
      const [at]=range(value,field.selectionStart,field.selectionEnd);
      // Only paint the neighbourhood of the caret, even in a very long letter.
      const before=document.createElement('span'), after=document.createElement('span');
      render(before,value.slice(Math.max(0,at-512),at));
      render(after,value.slice(at,at+512));
      if (!before.querySelector('.letter-face') && !after.querySelector('.letter-face')) return;
      const caret=document.createElement('i');
      caret.className='face-caret';
      preview.append(before,caret,after);
      alignPreview();
    }
    const layout=new ResizeObserver(alignPreview);
    for (const el of [form,field,foot]) layout.observe(el);
    on(field,'input',echo);
    on(field,'focus',echo);
    on(field,'blur',echo);
    echo();
    function change(text,start,end) {
      if (blocked()) return;
      field.setRangeText(text,start,end,'end');
      field.dispatchEvent(new Event('input',{bubbles:true}));
      if (!preview.firstChild && field.selectionEnd===field.value.length) field.scrollTop=field.scrollHeight;
    }
    function remove(direction,fromKey=false) {
      if (blocked()) return false;
      const text=field.value;
      let [a,b]=range(text,field.selectionStart,field.selectionEnd,direction);
      if (a===b) {
        if (fromKey || a===0) return false;
        // The palette also has a backspace key. Don't split native emoji or combining marks.
        a=Intl.Segmenter ? new Intl.Segmenter().segment(text).containing(b-1).index
          : b-Array.from(text.slice(0,b)).at(-1).length;
      } else if (fromKey && a===field.selectionStart && b===field.selectionEnd) return false;
      change('',a,b);
      return true;
    }
    on(field,'beforeinput',event=>{
      if (!event.cancelable || event.isComposing) return;
      const dir=event.inputType==='deleteContentBackward' ? -1 : event.inputType==='deleteContentForward' ? 1 : 0;
      if (dir && remove(dir,true)) event.preventDefault();
    });
    on(erase,'click',()=>{if (remove(-1)) status.textContent='已删除';});

    function pick(face) {
      if (blocked()) return;
      change(face.code,...range(field.value,field.selectionStart,field.selectionEnd));
      status.textContent='已添加'+face.name;
    }
    function category(i) {
      if (i===active) return;
      active=i;
      [...tabs.children].forEach((tab,n)=>tab.setAttribute('aria-pressed',String(n===i)));
      const [name,items]=groups[i];
      grid.setAttribute('aria-label',name);
      grid.replaceChildren(...items.map((face,index)=>{
        const btn=button('face-pick',face.name);
        btn.title=face.name;btn.tabIndex=index ? -1 : 0;
        const icon=stamp(face,true);
        btn.replaceChildren(icon);
        draw(icon,sheet.get(face.id));
        btn.onclick=()=>pick(face);
        return btn;
      }));
      grid.scrollTop=0;
    }
    groups.forEach(([name],i)=>{
      const tab=button('face-tab',name);
      tab.onclick=()=>category(i);
      tabs.append(tab);
    });
    on(grid,'keydown',event=>{
      const buttons=[...grid.children], current=buttons.indexOf(event.target);
      if (current<0) return;
      const cols=Math.max(1,Math.round(grid.clientWidth/buttons[0].getBoundingClientRect().width));
      const next={ArrowLeft:current-1, ArrowRight:current+1, ArrowUp:current-cols, ArrowDown:current+cols,
        Home:0, End:buttons.length-1}[event.key];
      if (next===undefined) return;
      event.preventDefault();
      buttons[next]?.focus();
    });
    on(grid,'focusin',event=>{
      const prev=grid.querySelector('[tabindex="0"]');
      if (prev) prev.tabIndex=-1;
      event.target.tabIndex=0;
    });

    function show(open,focus=false) {
      if (open && blocked()) return;
      if (open) {
        if (document.activeElement===field) field.blur();
        category(active<0 ? 0 : active);
        loadSheet(true);
      }
      deck.hidden=!open;
      // Focus, blur and edits already update the draft. Toggling only changes its geometry.
      alignPreview();
      toggle.setAttribute('aria-expanded',String(open));
      if (focus) (open ? grid.querySelector('[tabindex="0"]') : toggle)?.focus({preventScroll:true});
    }
    on(toggle,'click',event=>show(deck.hidden,event.detail===0));
    // WebKit can leave focus on <body> after a pointer click. Keep Escape
    // scoped to this palette instead of bubbling straight to the mailbox.
    on(foot,'click',event=>{
      if (deck.hidden || document.activeElement!==document.body) return;
      const key=event.target.closest('button');
      if (key===toggle || deck.contains(key)) key.focus({preventScroll:true});
    });
    on(panel,'keydown',event=>{
      if (deck.hidden || event.key!=='Escape' || event.isComposing || event.keyCode===229) return;
      event.preventDefault();event.stopPropagation();show(false,true);
    });
    on(panel,'focusin',event=>{
      if (!deck.hidden && (event.target===field || event.target.matches('.mail-finder input'))) show(false);
    });
    on(form,'reset',()=>queueMicrotask(()=>{
      if (events.signal.aborted) return;
      echo();show(false);
    }));
    function sync() {
      toggle.disabled=blocked();
      if (blocked() && !deck.hidden) show(false);
      if (visible && !started && panel.querySelector('.mail-window .letter-face')) loadSheet();
    }
    const observer=new IntersectionObserver(entries=>{
      visible=entries.at(-1).isIntersecting;
      // A rotation can report an offscreen letter before the viewport has
      // refitted it. Only dismiss when the panel really left the screen.
      cancelAnimationFrame(checkVisibility);
      if (!visible && !deck.hidden) checkVisibility=requestAnimationFrame(()=>{
        const rect=panel.getBoundingClientRect();
        if (rect.bottom<=0 || rect.top>=innerHeight) show(false);
      });
      sync();
    });
    observer.observe(panel);
    return {sync,stop(){
      observer.disconnect();layout.disconnect();events.abort();cancelAnimationFrame(checkVisibility);
      field.removeAttribute('data-face-preview');
      toggle.remove();preview.remove();deck.remove();
    }};
  }
  return {mount,render};
})();
