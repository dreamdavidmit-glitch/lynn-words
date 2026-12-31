// The Worker is the source of truth. Only the pages actually visited live in this session.
'use strict';
window.LynnMailbox = function createMailbox({mine, earlier}) {
  const owner = mine === 'owner';
  const rows = new Map(), boundaries = new Set(), nodes = new Map();
  let sequence = 0, cursor = 0, box, list, bar, resize, pending = 0;
  // Only an uninterrupted run of new IDs can extend the rendered tail.
  // null means the order, gaps or existing bubbles need a full reconciliation.
  let additions=null, lastLit={};
  let latest = [], tail = true, unseen = 0, lastDay = '', failure = false, photos = 0;
  let jumpVersion=0, finder, picker;
  // A partially updated/offline page must still be able to display and search plain mail.
  const renderBody=window.LynnMailFaces?.render || ((p,body,start=-1,end=-1)=>{
    if (start<0) p.textContent=body;
    else p.replaceChildren(body.slice(0,start),part('mark','',body.slice(start,end)),body.slice(end));
  });
  const time = new Intl.DateTimeFormat('zh-CN', {hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'long',day:'numeric'});
  const valid = id => Number.isSafeInteger(id) && id > 0;

  function receipt(el,row,when=new Date(row.createdAt)) {
    const status=row.sender!==mine?'':row.readAt?(owner?' · Lynn 已读':' · 已读'):owner?' · 等待查看':'';
    el.lastElementChild.textContent=time.format(when)+status;
  }

  function store(row) {
    const prev=rows.get(row.id);
    if (prev && prev.body===row.body && (prev.photoId||0)===(row.photoId||0) &&
        prev.sender===row.sender && prev.createdAt===row.createdAt) {
      if (prev.readAt===row.readAt) return;
      rows.set(row.id,row);
      const el=nodes.get(row.id);
      if (el && row.sender===mine) receipt(el,row);
      return;
    }
    if (prev) {nodes.delete(row.id);additions=null;}
    else additions?.push(row.id);
    rows.set(row.id,row);
  }

  function merge(page, before = 0) {
    const batch = page.messages || [], receipts = page.receipts || [];
    const first = receipts[0]?.[0] || batch[0]?.id;
    const last = batch.at(-1)?.id || receipts.at(-1)?.[0];
    const oldCount=boundaries.size;
    if (before) {
      // A stale server returning the latest page is not a successful history load.
      if (batch.some(row => !valid(row.id) || row.id >= before)) throw Error('cursor');
      boundaries.delete(before);
      additions=null;
    } else {
      photos = page.unreadPhotos ?? batch.filter(m=>m.sender!==mine && m.photoId && !m.readAt).length;
      if (valid(last)) cursor = last;
      latest = [...receipts.map(r=>r[0]),...batch.map(m=>m.id)];
    }
    if (valid(first)) {
      // Retain a second gap if more than one whole page arrived while away.
      for (const id of boundaries) if (id > first && id <= last) boundaries.delete(id);
      if (!page.nextBefore || rows.has(first-1)) boundaries.delete(first);
      else if (!rows.has(first)) boundaries.add(first);
    }
    if (boundaries.size!==oldCount) additions=null;
    for (const [id,readAt,photoId] of receipts) {
      const prev=rows.get(id);
      if (prev && (readAt!==prev.readAt || photoId!==(prev.photoId||0))) {
        store({...prev,readAt,photoId});
      }
    }
    for (const row of batch) {
      if (!valid(row.id)) continue;
      const prev = rows.get(row.id);
      if (!prev && !before && !tail && row.sender !== mine) unseen++;
      store(row);
    }
    if(!before)lightPage(latest);
  }

  function sent(message) {
    finder?.close(false);
    if (valid(message?.id)) {
      if (!rows.has(message.id) && !rows.has(message.id-1) && message.id>1) boundaries.add(message.id);
      store(message);
      // A second POST can succeed before the inbox GET recovers. Include both
      // acknowledgements without advancing the inbox cursor past unseen mail.
      lightPage([...lightIds,message.id].slice(-100));
    }
    jumpVersion++;tail = true;unseen = 0;
  }

  const part = (type,cls,text) => {
    const el=document.createElement(type);
    el.className=cls;el.textContent=text;
    return el;
  };

  // A light is an ordinary, signed letter with an exact, visible first line.
  // Old clients still show the greeting. No second send, new storage or read signal.
  const greeting = {owner:'✦ 给 Lynn 留一盏灯',lynn:'✦ 给 David 留一盏灯'};
  const other=owner?'lynn':'owner', friend=owner?'Lynn':'David', dayMs=86400000;
  const hasGreeting=(body,who)=>typeof body==='string' &&
    (body===greeting[who] || body.startsWith(greeting[who]+'\n'));
  function lampTime(row) {
    if (!row || row.photoId || (row.sender!==mine && row.sender!==other) ||
        !hasGreeting(row.body,row.sender)) return 0;
    return Date.parse(row.createdAt)||0;
  }

  // The welcome scene reflects the current inbox page only. Browsing older pages
  // must never light it up again. The illustrations in the thread don't expire.
  let lamps={}, lightIds=[], welcome, expiry, compose;
  function lightPage(ids) {
    lightIds=ids;
    lamps={};
    for (const id of ids) {
      const row=rows.get(id), at=lampTime(row);
      if (at>0 && at<=Date.now()+60000 && at>=(lamps[row.sender]?.at||0))
        lamps[row.sender]={id,at};
    }
    showWelcome();
  }
  function showWelcome() {
    clearTimeout(expiry);
    const now=Date.now();
    for(const who of [mine,other])if(lamps[who] && lamps[who].at+dayMs<=now)delete lamps[who];
    compose?.sync();
    const incoming=lamps[other], outgoing=lamps[mine];
    if (!incoming && !outgoing) {
      welcome?.remove();welcome=null;
      return;
    }
    const until=Math.min(incoming?.at??Infinity,outgoing?.at??Infinity)+dayMs;
    expiry=setTimeout(showWelcome,Math.max(1,until-now));
    const host=document.querySelector(owner?'.care-content .care-portals':'.study-desk .daily-scenes');
    if (!host) {welcome=null;return;}
    if (!welcome) {
      welcome=part('button','window-welcome','');
      welcome.type='button';
      const stamp=part('span','window-stamp','');
      stamp.setAttribute('aria-hidden','true');
      stamp.innerHTML=`<span class="window-valley"></span>
        <svg class="window-seal" viewBox="0 0 84 50" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="60" cy="25" r="22"/><circle cx="60" cy="25" r="18" stroke-dasharray="2 2"/>
          <path d="M60 34c-2-3-11-7-11-12a6 6 0 0 1 11-3a6 6 0 0 1 11 3c0 5-9 9-11 12Z"/>
          <path d="M1 17C14 10 21 24 35 17M1 24C14 17 21 31 35 24M1 31C14 24 21 38 35 31"/>
        </svg>`;
      welcome.append(stamp,part('strong','',''),part('span','window-link',''));
      if(!owner) {
        welcome.dataset.messageAction='open';
        welcome.setAttribute('aria-haspopup','dialog');
      }
      welcome.onclick=()=>{
        const letter=(lamps[other]||lamps[mine])?.id;
        if(owner)document.querySelector('.view-picker [data-view="letters"]')?.click();
        // Lynn's existing open handler runs on the same click. Wait for layout,
        // not a new network request, and don't focus the keyboard.
        requestAnimationFrame(()=>visitLight(letter));
      };
    }
    const glow=incoming && outgoing?'both':incoming?other:mine;
    if(welcome.dataset.glow!==glow){
      welcome.dataset.glow=glow;
      welcome.querySelector('strong').textContent=glow==='both'?'两扇窗都亮了':
        incoming?friend+' 给你留了盏灯':'给 '+friend+' 的灯亮着';
      welcome.lastChild.textContent=incoming?'看 '+friend+' 的留言':'看看寄出的那句话';
    }
    if(welcome.parentNode!==host)host.insertBefore(welcome,host.querySelector(':scope > .christmas-card'));
  }
  window.addEventListener(owner?'lynn-care-rendered':'lynn-home-rendered',showWelcome);
  function visitLight(id) {
    const node=nodes.get(id);
    if(!node?.isConnected || !list?.clientHeight)return;
    finder?.close(false);
    jumpVersion++;tail=false;
    const item=node.getBoundingClientRect();
    list.scrollTop+=item.top-list.getBoundingClientRect().top-Math.max(5,(list.clientHeight-item.height)/2);
    node.tabIndex=-1;
    node.focus({preventScroll:true});
  }

  function mountLight() {
    const panel=box.closest('.message-dialog,.owner-chat-panel');
    const field=panel?.querySelector('form textarea[name="body"]');
    const foot=panel?.querySelector('.message-privacy,.owner-chat-hint');
    if(!field || !foot)return;
    const toggle=part('button','window-switch','');
    toggle.type='button';
    toggle.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
      <path d="M7 4h10l4 10H3ZM12 14v6m-4 0h8m1-6v3"/><path d="M9 14a3 3 0 0 0 6 0" fill="#ffc26e"/>
    </svg><span></span>`;
    const hint=part('span','window-hint','');
    foot.classList.add('window-foot');
    foot.replaceChildren(toggle,hint);
    const title=greeting[mine], label=toggle.lastChild;
    function sync(){
      const set=hasGreeting(field.value,mine);
      toggle.disabled=field.disabled || field.readOnly;
      const text=set?'取消留灯':lamps[other]&&!lamps[mine]?'也留一盏':'留一盏灯';
      const note=set?'寄出后亮灯':field.value?'本机草稿':'仅彼此可见';
      if (hint.textContent!==note) hint.textContent=note;
      if(label.textContent===text)return;
      label.textContent=text;
      toggle.setAttribute('aria-pressed',String(set));
      toggle.title=set?'只去掉灯，保留你写的字':'只修改草稿。寄出后，最近 100 条留言里的灯会在首页亮 24 小时。';
      hint.title=set?'点'+(owner?'「送进小词窝」':'「回复」')+'才寄出，可添一句话':'草稿留在本机 · 仅彼此可见';
    }
    function resetDraft(){queueMicrotask(sync);}
    toggle.onclick=()=>{
      if (field.readOnly || field.disabled)return;
      if (hasGreeting(field.value,mine))field.setRangeText('',0,Math.min(title.length+1,field.value.length),'preserve');
      else {
        const start=field.selectionStart, end=field.selectionEnd, tag=title+'\n';
        field.setRangeText(tag,0,0,'end');
        field.setSelectionRange(start+tag.length,end+tag.length);
      }
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus();
    };
    field.addEventListener('input',sync);
    field.form.addEventListener('reset',resetDraft);
    return {sync,stop(){
      field.removeEventListener('input',sync);
      field.form?.removeEventListener('reset',resetDraft);
      toggle.onclick=null;
    }};
  }

  function showPostcard(el,who,paired) {
    const glow=paired?'both':who;
    if(el.dataset.glow===glow)return;
    let art=el.querySelector('.window-valley');
    if(!art){
      art=part('div','window-valley','');
      art.setAttribute('role','img');
      el.querySelector('p').before(art);
    }
    el.dataset.glow=glow;
    art.setAttribute('aria-label',paired?'两扇窗都亮了，山谷间连起一颗心':
      (who==='owner'?'David 的蓝屋':'Lynn 的紫屋')+'亮了灯');
  }

  function bubble(row,when) {
    const ours = row.sender === mine;
    const cls = owner ? 'owner-message '+(ours?'mine':'reply') : 'message-bubble '+(ours?'mine':'theirs');
    const el=part('article',cls,'');
    el.dataset.letterId=row.id;
    const body=part('p','','');
    renderBody(body,row.body);
    el.append(part('span','',ours?'我':owner?'Lynn':'David'),body);
    if (valid(row.photoId)) {
      const link=part('button','daily-photo-link','查看记忆照片 →');
      link.type='button';link.dataset.memoryPhoto=row.photoId;el.append(link);
    }
    el.append(document.createElement('small'));
    receipt(el,row,when);
    return el;
  }

  // Search only the letters already in this signed-in view. Nothing goes into the
  // URL, storage or network. Loading another page uses the existing ID cursor.
  function makeFinder(trigger) {
    const panel=part('div','mail-finder','');
    panel.hidden=true;
    panel.setAttribute('role','search');
    panel.innerHTML=`<div class="mail-find-row">
      <input type="text" placeholder="查找留言" aria-label="查找已载入的留言" enterkeyhint="search" inputmode="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
      <button type="button" data-find-older aria-label="上一个匹配，更早" title="更早 · Enter"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m4 13 6-6 6 6"/></svg></button>
      <button type="button" data-find-newer aria-label="下一个匹配，更新" title="更新 · Shift + Enter"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m4 7 6 6 6-6"/></svg></button>
      <button type="button" data-find-close aria-label="退出查找" title="退出查找 · Esc"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 5 10 10m0-10L5 15"/></svg></button>
    </div><div class="mail-find-meta"><span role="status"></span>
      <button type="button" data-find-lights aria-pressed="false" title="只在已载入的留灯留言里查找"><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17"><path d="M7 4h10l4 10H3ZM12 14v6m-4 0h8m1-6v3"/></svg>只找灯</button>
      <button type="button" data-find-more></button></div>`;
    box.insertBefore(panel,list);
    const input=panel.querySelector('input'), meta=panel.querySelector('[role=status]');
    const older=panel.querySelector('[data-find-older]'), newer=panel.querySelector('[data-find-newer]');
    const more=panel.querySelector('[data-find-more]');
    const filter=panel.querySelector('[data-find-lights]'), prompt=input.placeholder;
    let matches=[], index=-1, marked, needle='', lightsOnly=false;
    function toggleFilter(on){
      lightsOnly=on;
      input.placeholder=on?'查找灯下的话':prompt;
      filter.setAttribute('aria-pressed',String(on));
    }
    function unmark() {
      if(!marked)return;
      marked.removeAttribute('aria-current');
      const text=marked.querySelector('p');
      if(text.querySelector('mark'))renderBody(text,text.textContent);
      marked=null;
    }
    function status(){
      if(panel.hidden)return;
      const note=!needle&&!lightsOnly?'':matches.length?`${index+1} / ${matches.length}${lightsOnly?' 盏':''} · `:'未找到 · ';
      const label=failure?'较早留言加载失败':note+`已载入 ${rows.size} 条`;
      if(meta.textContent!==label)meta.textContent=label;
      more.hidden=!boundaries.size;
      more.setAttribute('aria-disabled',String(!!pending));
      const title=pending?'正在加载…':failure?'重新加载':'再找更早';
      if(more.textContent!==title)more.textContent=title;
      older.disabled=newer.disabled=matches.length<2;
    }
    function point(scroll){
      const node=nodes.get(matches[index]);
      if(node!==marked){
        unmark();
        if(node){
          marked=node;node.setAttribute('aria-current','true');
          const p=node.querySelector('p'), text=p.textContent, lower=text.toLowerCase(), at=lower.indexOf(needle);
          if(needle && at>=0 && lower.length===text.length){
            renderBody(p,text,at,at+needle.length);
          }
        }
      }
      status();
      if(scroll&&node){
        jumpVersion++;
        tail=false;
        const item=(node.querySelector('mark')||node).getBoundingClientRect();
        list.scrollTop+=item.top-list.getBoundingClientRect().top-Math.max(5,(list.clientHeight-item.height)/2);
      }
    }
    function scan(explicit=false){
      if(panel.hidden)return;
      const prev=matches[index];
      if(explicit){
        const next=input.value.trim().toLowerCase();
        if(next!==needle)unmark();
        needle=next;
      }
      matches=[];
      if(needle || lightsOnly){
        for(const row of rows.values()){
          if(lightsOnly && !lampTime(row))continue;
          if(!needle || row.body?.toLowerCase().includes(needle))matches.push(row.id);
        }
        matches.sort((a,b)=>b-a);
      }
      index=matches.length?Math.max(0,explicit?0:matches.indexOf(prev)):-1;
      point(explicit||!prev);
    }
    function step(delta){
      if(matches.length<2)return;
      index=(index+delta+matches.length)%matches.length;
      point(true);
    }
    function close(focus){
      if(panel.hidden)return;
      unmark();input.value=needle='';matches=[];index=-1;toggleFilter(false);
      panel.hidden=true;bar.hidden=!rows.size;
      tail=!unseen && list.scrollHeight-list.scrollTop-list.clientHeight<32;
      labelBar();
      if(focus)trigger.focus({preventScroll:true});
    }
    trigger.onclick=()=>{
      bar.hidden=true;panel.hidden=false;
      status();input.focus();
    };
    filter.onclick=()=>{toggleFilter(!lightsOnly);scan(true);};
    older.onclick=()=>step(1);
    newer.onclick=()=>step(-1);
    panel.querySelector('[data-find-close]').onclick=()=>close(true);
    input.oninput=e=>{if(!e.isComposing)scan(true);};
    input.oncompositionend=()=>scan(true);
    panel.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close(true);}
      if(e.key==='Enter'&&e.target===input){
        e.preventDefault();e.stopPropagation();
        if(matchMedia('(pointer:coarse)').matches){input.blur();point(true);}
        else step(e.shiftKey?-1:1);
      }
    };
    more.onclick=async()=>{
      if(pending||!boundaries.size)return;
      const before=Math.max(...boundaries), was=needle, mode=lightsOnly, current=matches[index];
      const loaded=await previous(before);
      if(!panel.isConnected||panel.hidden||failure||was!==needle||mode!==lightsOnly)return;
      if(!loaded)return;
      if (more.hidden && (document.activeElement===more || document.activeElement===document.body))
        input.focus({preventScroll:true});
      if(current!=null&&current!==matches[index])return;
      const added=new Set(loaded.map(item=>item.id));
      const found=matches.findIndex(id=>added.has(id));
      if(found!==-1){index=found;point(true);}
      else if((needle||lightsOnly)&&matches.length)point(true);
    };
    return {panel,input,status,scan,close,get filtering(){return !!needle||lightsOnly;}};
  }

  function labelBar() {
    if (!box) return;
    finder.status();
    bar.hidden=!rows.size||!finder.panel.hidden;
    const back=bar.querySelector('[data-mail-back]'), jump=bar.querySelector('[data-mail-latest]');
    const label = pending ? '正在翻找…' : failure ? '重试加载' : boundaries.size ? '更早留言' : '最早一条';
    if (back.textContent!==label) back.textContent=label;
    back.setAttribute('aria-disabled',String(!!pending));
    const count=bar.querySelector('[role=status]');
    const hint=failure?'暂未载入':rows.size+' 条已载入';
    if (hint!==count.textContent) count.textContent=hint;
    count.closest('button').title='查找留言 · '+hint;
    const next = unseen ? (unseen>99?'99+':unseen)+' 条新留言' : '最新';
    if (jump.textContent!==next) jump.textContent=next;
    jump.classList.toggle('has-new',!!unseen);
  }

  function end() {
    jumpVersion++;tail=true;unseen=0;
    if (list?.clientHeight) list.scrollTop=list.scrollHeight;
    labelBar();
  }

  function paint() {
    if (!list || !list.isConnected) return;
    const today=new Date(), day=today.toDateString();
    if (additions?.length===0 && lastDay===day) {picker?.sync();labelBar();return;}
    const yesterday=new Date(today);
    yesterday.setDate(yesterday.getDate()-1);
    const last=rows.get(Number(list.lastElementChild?.dataset.letterId));
    const append=additions && last && lastDay===day && additions.every(id=>id>last.id);
    const batch=(append ? additions.map(id=>rows.get(id)) : [...rows.values()]).sort((a,b)=>a.id-b.id);
    lastDay=day;additions=[];
    const oldTop=list.scrollTop, parts=[];
    let prior=append ? last : null, priorDay=prior ? new Date(prior.createdAt).toDateString() : '';
    let lit=append ? lastLit : {};
    for (const item of batch) {
      const when=new Date(item.createdAt);
      const group=when.toDateString(), gap=boundaries.has(item.id) && !!prior;
      let el=nodes.get(item.id);
      if (!el) {
        el=bubble(item,when);nodes.set(item.id,el);
      }
      if(gap)lit={};
      const stamp=lampTime(item);
      if(stamp){
        const from=lit[item.sender===mine?other:mine];
        showPostcard(el,item.sender,from && stamp>=from && stamp-from<dayMs);
        lit[item.sender]=stamp;
      }
      if (group!==priorDay || gap) {
        const previous=el.previousElementSibling;
        const divider=previous?.classList.contains('mail-date') ? previous : part('div','mail-date','');
        if (gap) {
          const priorGap=divider.previousElementSibling;
          const load=priorGap?.classList.contains('mail-gap') ? priorGap : part('button','mail-gap','中间还有留言 · 点击补齐');
          load.dataset.before=item.id;load.type='button';parts.push(load);
        }
        const title=group===day?'今天':group===yesterday.toDateString()?'昨天':date.format(when);
        if (divider.textContent!==title) divider.textContent=title;
        parts.push(divider);
      }
      const quick=group===priorDay && !gap && prior?.sender===item.sender &&
        Math.abs(when-new Date(prior.createdAt))<300000;
      el.classList.toggle('mail-continuation',quick && !stamp);
      parts.push(el);priorDay=group;prior=item;
    }
    if (!batch.length) parts.push(part('div',owner?'owner-chat-empty':'message-empty','信箱还是空的。写下第一句吧。'));
    lastLit=lit;
    if (append) list.append(...parts);
    else reconcile(parts);
    // The first batch makes the history toolbar visible, reducing the list height.
    labelBar();
    if (list.clientHeight) {
      if (tail) list.scrollTop=list.scrollHeight;
      else if (!append) list.scrollTop=oldTop;
    }
    picker?.sync();
    finder.scan();
  }

  function reconcile(parts) {
    // Keep old bubbles in the DOM. In particular, a receipt should not
    // interrupt text selection, keyboard navigation or a focused photo link.
    const keep=new Set(parts);
    for (let child=list.firstElementChild;child;) {
      const next=child.nextElementSibling;
      if (!keep.has(child)) {
        if (child.contains(document.activeElement)) list.focus({preventScroll:true});
        child.remove();
      }
      child=next;
    }
    // Batch adjacent insertions without disconnecting the bubbles being read.
    const insert=document.createDocumentFragment();
    let anchor=list.firstElementChild;
    for (const child of parts) {
      if (child===anchor) {
        if (insert.firstChild) list.insertBefore(insert,anchor);
        anchor=anchor.nextElementSibling;
      } else insert.append(child);
    }
    if (insert.firstChild) list.append(insert);
  }

  async function previous(id) {
    if (!list || pending) return;
    if (!id) {
      list.scrollTop=0;tail=false;
      return;
    }
    const current=sequence, position=jumpVersion, startTop=list.scrollTop, followed=tail;
    pending=id;failure=false;labelBar();
    try {
      const page=await earlier(id);
      if (current!==sequence) return;
      // The reader may have scrolled or selected a search hit while waiting.
      // Anchor the text, not the sender label: joining pages can hide that label.
      const version=jumpVersion;
      // Auto-following new mail at the bottom is not a change of reading position.
      const moved=!(followed && tail) && Math.abs(list.scrollTop-startTop)>1;
      const changed=version!==position || moved;
      const node=nodes.get(id), rect=node?.getBoundingClientRect(), view=list.getBoundingClientRect();
      const atStart=rect && rect.top<=view.bottom && (rect.top>=view.top-60 || rect.bottom>view.top);
      const keep=atStart || finder.filtering || changed;
      const target=keep ? node?.querySelector('p') : node;
      const offset=target?.getBoundingClientRect().top-view.top;
      merge(page,id);
      // An explicit jump to latest or a successful send still wins.
      if (changed && tail) {paint();return;}
      tail=false;paint();
      // No correction for a gap below the reader or a new match selected by paint().
      if (version===jumpVersion && target?.isConnected && list.clientHeight && (!keep || rect.top<=view.bottom)) {
        const now=target.getBoundingClientRect().top-list.getBoundingClientRect().top;
        list.scrollTop+=now-(keep ? offset : list.clientHeight*.62);
      }
      if (!changed) return page.messages||[];
    } catch (_) {
      if (current===sequence) failure=true;
    } finally {
      if (current===sequence) {pending=0;labelBar();}
    }
  }

  // A software keyboard may resize only the visual viewport. Keep the fixed
  // inbox inside that rectangle; on Care scroll the page, not the thread.
  let stopFitting;
  function fitComposer() {
    const modal=box.closest('.message-modal'), panel=modal || box.closest('.owner-chat-panel');
    const field=panel?.querySelector('form textarea');
    if (!field) return;
    const vv=window.visualViewport;
    const foot=panel.querySelector('.owner-chat-hint');
    const nav=panel.closest('.care-page')?.querySelector('.view-picker');
    let frame=0, moved=null;
    const update=()=>{
      frame=0;
      const zoomed=vv && Math.abs(vv.scale-1)>.02;
      const height=vv?.height || innerHeight, top=vv?.offsetTop || 0;
      const inset=zoomed ? 0 : Math.max(0,innerHeight-height);
      if (modal) {
        modal.toggleAttribute('data-mail-compact',inset>95);
        if (inset>95) {
          modal.style.setProperty('--mail-visible',height+'px');
          modal.style.setProperty('--mail-top',top+'px');
        }
        return;
      }
      panel.style.setProperty('--mail-inset',inset>95 ? inset+'px' : '0px');
      if(zoomed||!field.isConnected)return;
      // Care's navigation is fixed in portrait but moves into the page in landscape.
      const edge=Math.min(top+height,nav && getComputedStyle(nav).position==='fixed'
        ? nav.getBoundingClientRect().top : Infinity)-10;
      const choosing=foot?.querySelector('.face-deck:not([hidden])');
      if (!choosing && moved) {
        // Undo only our own displacement, never a scroll made by the reader.
        if (Math.abs(window.scrollY-moved.to)<1) window.scrollTo({top:moved.from,behavior:'instant'});
        moved=null;
      }
      if(document.activeElement===finder.input){
        const rect=finder.panel.getBoundingClientRect();
        if(rect.top<top+12||rect.bottom>edge)window.scrollBy({top:rect.top-top-16,behavior:'instant'});
        return;
      }
      if(!choosing && document.activeElement!==field)return;
      const rect=field.form.getBoundingClientRect(), bottom=foot?.getBoundingClientRect().bottom;
      // Move only the obscured part. Centering the form can hide the last reply.
      const end=bottom && bottom-rect.top<=edge-top-8 ? bottom : rect.bottom;
      const heading=choosing && panel.querySelector('.owner-chat-heading')?.getBoundingClientRect();
      const startY=heading && end-heading.top<=edge-top-8 ? heading.top : rect.top;
      const delta=startY<top+8 ? startY-top-8 : Math.max(0,end-edge);
      if (Math.abs(delta)<.75) return;
      const start=window.scrollY;
      window.scrollBy({top:delta,behavior:'instant'});
      if (choosing) moved={from:moved?.from??start,to:window.scrollY};
    };
    const queue=()=>{if (!frame) frame=requestAnimationFrame(update);};
    const footerSize=new ResizeObserver(queue);
    if (foot) footerSize.observe(foot);
    field.addEventListener('focus',queue);
    finder.input.addEventListener('focus',queue);
    window.addEventListener('resize',queue);
    vv?.addEventListener('resize',queue);
    if (modal) vv?.addEventListener('scroll',queue);
    queue();
    return ()=>{
      cancelAnimationFrame(frame);footerSize.disconnect();
      field.removeEventListener('focus',queue);
      finder.input.removeEventListener('focus',queue);
      window.removeEventListener('resize',queue);
      vv?.removeEventListener('resize',queue);
      vv?.removeEventListener('scroll',queue);
      modal?.removeAttribute('data-mail-compact');
      panel.style.removeProperty('--mail-inset');
    };
  }

  function attach(node,loading) {
    if (box!==node) {
      detach();
      box=node;
      list=box.querySelector('.message-thread,.owner-chat-thread');
      list.tabIndex=0;list.setAttribute('role','region');list.setAttribute('aria-label','聊天记录');
      bar=part('div','mail-toolbar','');
      bar.innerHTML=`<button type="button" data-mail-back></button>
        <button type="button" data-mail-find aria-label="查找留言">
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.8"/><path d="m13 13 5 5"/></svg>
          查找<span role="status"></span>
        </button>
        <button type="button" data-mail-latest></button>`;
      box.prepend(bar);
      finder=makeFinder(bar.querySelector('[data-mail-find]'));
      bar.querySelector('[data-mail-back]').onclick=()=>previous(Math.max(0,...boundaries));
      bar.querySelector('[data-mail-latest]').onclick=end;
      list.onclick=e=>{
        const id=Number(e.target.closest('.mail-gap')?.dataset.before);
        if (valid(id)) previous(id);
      };
      list.onscroll=()=>{
        if (!list?.clientHeight) return;
        tail=!finder.filtering && list.scrollHeight-list.scrollTop-list.clientHeight<32;
        if (tail && unseen) {unseen=0;labelBar();}
      };
      resize=new ResizeObserver(()=>{if(tail && list?.clientHeight) list.scrollTop=list.scrollHeight;});
      resize.observe(list);
      stopFitting=fitComposer();
      compose=mountLight();
      picker=window.LynnMailFaces?.mount(box.closest('.message-dialog,.owner-chat-panel'));
    }
    compose?.sync();
    paint();
    const empty=!rows.size && list.querySelector('.owner-chat-empty,.message-empty');
    if (empty) empty.textContent=loading?'正在打开信箱…':'信箱还是空的。写下第一句吧。';
  }

  function detach() {
    picker?.stop();picker=null;
    compose?.stop();compose=null;
    sequence++;resize?.disconnect();stopFitting?.();stopFitting=null;
    if (box) {
      finder.panel.remove();finder=null;
      bar.remove();list.onscroll=list.onclick=null;list.replaceChildren();
    }
    box=list=bar=null;nodes.clear();
    additions=null;lastLit={};tail=true;unseen=pending=0;failure=false;
  }
  function reset() {
    detach();rows.clear();boundaries.clear();latest=[];cursor=photos=0;
    lightPage([]);
  }
  return {attach,detach,reset,merge,sent,get cursor(){return cursor;},
    get photos(){return photos;},recent:()=>latest.map(id=>rows.get(id)).filter(Boolean)};
};
