// The Worker is the source of truth. Only the pages actually visited live in this session.
'use strict';
window.LynnMailbox = function createMailbox({mine, earlier}) {
  const owner = mine === 'owner';
  const rows = new Map(), boundaries = new Set(), nodes = new Map();
  let sequence = 0, cursor = 0, box, list, bar, resize, pending = 0, dirty = true;
  let latest = [], tail = true, unseen = 0, lastDay = '', failure = false, photos = 0;
  let jumpVersion=0;
  const time = new Intl.DateTimeFormat('zh-CN', {hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'long',day:'numeric'});
  const valid = id => Number.isSafeInteger(id) && id > 0;

  function merge(page, before = 0) {
    const batch = page.messages || [], receipts = page.receipts || [];
    const first = receipts[0]?.[0] || batch[0]?.id;
    const last = batch.at(-1)?.id || receipts.at(-1)?.[0];
    const oldCount=boundaries.size;
    if (before) {
      // A stale server returning the latest page is not a successful history load.
      if (batch.some(row => !valid(row.id) || row.id >= before)) throw Error('cursor');
      boundaries.delete(before);
      dirty = true;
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
    if (boundaries.size!==oldCount) dirty=true;
    for (const [id,readAt,photoId] of receipts) {
      const prev=rows.get(id);
      if (prev && (readAt!==prev.readAt || photoId!==(prev.photoId||0))) {
        rows.set(id,{...prev,readAt,photoId});dirty = true;
      }
    }
    for (const row of batch) {
      if (!valid(row.id)) continue;
      const prev = rows.get(row.id);
      if (!prev && !before && !tail && row.sender !== mine) unseen++;
      if (prev && prev.readAt === row.readAt && prev.photoId === row.photoId && prev.body === row.body) continue;
      if (prev && (prev.body!==row.body || prev.photoId!==row.photoId)) nodes.delete(row.id);
      rows.set(row.id,row);dirty = true;
    }
  }

  function sent(message) {
    if (valid(message?.id)) {
      if (!rows.has(message.id) && !rows.has(message.id-1) && message.id>1) boundaries.add(message.id);
      rows.set(message.id,message);
      dirty = true;
    }
    jumpVersion++;tail = true;unseen = 0;
  }

  const part = (type,cls,text) => {
    const el=document.createElement(type);
    el.className=cls;el.textContent=text;
    return el;
  };

  function bubble(row) {
    const ours = row.sender === mine;
    const cls = owner ? 'owner-message '+(ours?'mine':'reply') : 'message-bubble '+(ours?'mine':'theirs');
    const el=part('article',cls,'');
    el.dataset.letterId=row.id;
    el.append(part('span','',ours?'我':owner?'Lynn':'David'), part('p','',row.body));
    if (valid(row.photoId)) {
      const link=part('button','daily-photo-link','查看记忆照片 →');
      link.type='button';link.dataset.memoryPhoto=row.photoId;el.append(link);
    }
    el.append(document.createElement('small'));
    return el;
  }

  function labelBar() {
    if (!box) return;
    bar.hidden=!rows.size;
    const back=bar.querySelector('[data-mail-back]'), jump=bar.querySelector('[data-mail-latest]');
    const label = pending ? '正在翻找…' : failure ? '重试加载' : boundaries.size ? '更早留言' : '最早一条';
    if (back.textContent!==label) back.textContent=label;
    back.setAttribute('aria-disabled',String(!!pending));
    const count=bar.querySelector('[role=status]');
    const hint=failure?'暂未载入':rows.size+' 条已载入';
    if (hint!==count.textContent) count.textContent=hint;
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
    if (!dirty && lastDay===day) {labelBar();return;}
    const yesterday=new Date(today);
    yesterday.setDate(yesterday.getDate()-1);
    lastDay=day;dirty=false;
    const oldTop=list.scrollTop, oldHeight=list.scrollHeight;
    const batch=[...rows.values()].sort((a,b)=>a.id-b.id);
    const parts=[];
    let priorDay='', prior;
    for (const item of batch) {
      const when=new Date(item.createdAt);
      const group=when.toDateString(), gap=boundaries.has(item.id) && !!prior;
      let el=nodes.get(item.id);
      if (!el || (el.querySelector('[data-memory-photo]')?.dataset.memoryPhoto||'')!==String(item.photoId||'')) {
        el=bubble(item);nodes.set(item.id,el);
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
      el.classList.toggle('mail-continuation',quick);
      const receipt=item.sender!==mine?'':item.readAt?(owner?' · Lynn 已读':' · 已读'):owner?' · 等待查看':'';
      const line=time.format(when)+receipt;
      if (el.lastElementChild.textContent!==line) el.lastElementChild.textContent=line;
      parts.push(el);priorDay=group;prior=item;
    }
    if (!batch.length) parts.push(part('div',owner?'owner-chat-empty':'message-empty','信箱还是空的。写下第一句吧。'));
    // Keep old bubbles in the DOM. In particular, a receipt should not
    // interrupt text selection, keyboard navigation or a focused photo link.
    const keep=new Set(parts);
    for (let child=list.firstElementChild;child;) {
      const next=child.nextElementSibling;
      if (!keep.has(child)) child.remove();
      child=next;
    }
    let anchor=list.firstElementChild;
    for (const child of parts) {
      if (child===anchor) anchor=anchor.nextElementSibling;
      else list.insertBefore(child,anchor);
    }
    if (list.clientHeight) {
      if (tail) list.scrollTop=list.scrollHeight;
      else list.scrollTop=oldHeight?oldTop:0;
    }
    labelBar();
  }

  async function previous(id) {
    if (!list || pending) return;
    if (!id) {
      list.scrollTop=0;tail=false;
      return;
    }
    const current=sequence, position=jumpVersion;
    pending=id;failure=false;labelBar();
    try {
      const page=await earlier(id);
      if (current!==sequence) return;
      const target=nodes.get(id);
      // Anchor by ID, not a guessed bubble height. New arrivals can overlap this request.
      const offset=target?.getBoundingClientRect().top-list.getBoundingClientRect().top;
      const atStart=offset>=-60 && offset<=list.clientHeight;
      merge(page,id);
      // A later explicit jump to the latest message or a successful send
      // always wins over a slower history request.
      if (position!==jumpVersion) {paint();return;}
      tail=false;paint();
      if (target?.isConnected && list.clientHeight) {
        const now=target.getBoundingClientRect().top-list.getBoundingClientRect().top;
        list.scrollTop+=now-(atStart?offset:list.clientHeight*.62);
      }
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
    let frame=0;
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
      if (zoomed || document.activeElement!==field || !field.isConnected) return;
      const form=field.form, rect=form.getBoundingClientRect();
      // Leave room for Care's fixed bottom navigation on small layouts.
      const edge=innerWidth<=960 ? 80 : 16;
      if (rect.bottom<=top+height-edge && rect.top>=top+12) return;
      if (inset>95) window.scrollBy({top:rect.bottom-top-height+edge,behavior:'instant'});
      else form.scrollIntoView({block:'center',behavior:'instant'});
    };
    const queue=()=>{if (!frame) frame=requestAnimationFrame(update);};
    field.addEventListener('focus',queue);
    window.addEventListener('resize',queue);
    vv?.addEventListener('resize',queue);
    if (modal) vv?.addEventListener('scroll',queue);
    queue();
    return ()=>{
      cancelAnimationFrame(frame);
      field.removeEventListener('focus',queue);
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
      bar.innerHTML='<button type="button" data-mail-back></button><span role="status"></span><button type="button" data-mail-latest></button>';
      box.prepend(bar);
      bar.querySelector('[data-mail-back]').onclick=()=>previous(Math.max(0,...boundaries));
      bar.querySelector('[data-mail-latest]').onclick=end;
      list.onclick=e=>{
        const id=Number(e.target.closest('.mail-gap')?.dataset.before);
        if (valid(id)) previous(id);
      };
      list.onscroll=()=>{
        if (!list?.clientHeight) return;
        tail=list.scrollHeight-list.scrollTop-list.clientHeight<32;
        if (tail && unseen) {unseen=0;labelBar();}
      };
      resize=new ResizeObserver(()=>{if(tail && list?.clientHeight) list.scrollTop=list.scrollHeight;});
      resize.observe(list);
      stopFitting=fitComposer();
    }
    paint();
    const empty=list.querySelector('.owner-chat-empty,.message-empty');
    if (empty) empty.textContent=loading?'正在打开信箱…':'信箱还是空的。写下第一句吧。';
  }

  function detach() {
    sequence++;resize?.disconnect();stopFitting?.();stopFitting=null;
    if (box) {
      bar.remove();list.onscroll=list.onclick=null;list.replaceChildren();
    }
    box=list=bar=null;nodes.clear();
    dirty=tail=true;unseen=pending=0;failure=false;
  }
  function reset() {
    detach();rows.clear();boundaries.clear();latest=[];cursor=photos=0;
  }
  return {attach,detach,reset,merge,sent,get cursor(){return cursor;},
    get photos(){return photos;},recent:()=>latest.map(id=>rows.get(id)).filter(Boolean)};
};
