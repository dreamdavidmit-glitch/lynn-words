(function () {
  'use strict';

  const mail=LynnMailbox({mine:'lynn',earlier:before=>window.LynnSync.messages(false,{before})});
  let unread = 0, hasLoaded = false;
  let busy = false;
  let error = '';
  let opened = false, returnTo;
  let generation = 0;
  let sendError = '';
  let poll, loading=false, queuedRead=false;
  const openDraftKey='lynn.mailbox.open';

  function rememberOpen(value) {
    try {
      if (value) sessionStorage.setItem(openDraftKey,'1');
      else sessionStorage.removeItem(openDraftKey);
    } catch (_) {}
  }

  function resumeDraft() {
    try {
      if (!opened && connected() && sessionStorage.getItem(openDraftKey)==='1' && LynnLetters.read('reply')?.body) {
        open();
        return true;
      }
    } catch (_) {}
    return false;
  }

  function connected() { return !!window.LynnSync?.connected?.(); }

  function ensureButton() {
    let button = document.querySelector('.message-pill');
    if (!connected()) { button?.remove(); return null; }
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'message-pill';
      button.dataset.messageAction = 'open';
      button.setAttribute('aria-label', '打开留言信箱');
      document.body.appendChild(button);
    }
    button.classList.toggle('has-new', unread > 0);
    button.innerHTML = `<span class="message-envelope">✉</span><span>留言</span>${unread ? `<b>${Math.min(99, unread)}</b>` : ''}`;
    return button;
  }

  function renderModal() {
    if (!opened) return;
    let layer = document.querySelector('.message-modal');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'message-modal';
      layer.innerHTML = `<section class="message-dialog" role="dialog" aria-modal="true" aria-labelledby="message-title"><header><div><span>LYNN'S LITTLE MAILBOX</span><h2 id="message-title">小词窝留言信箱</h2></div><button type="button" data-message-action="close" aria-label="关闭">×</button></header><div class="message-error" role="status" hidden></div><div class="mail-window"><div class="message-thread"></div></div><form class="message-compose"><textarea name="body" rows="2" placeholder="写下回复…" aria-label="回复内容" required></textarea><button type="submit">回复<span>→</span></button></form><small class="message-privacy">草稿保存在此浏览器，发送后只有你们两人可见。</small></section>`;
      document.body.appendChild(layer);
      document.body.classList.add('message-open');
      LynnLetters.mount(layer.querySelector('form'),'reply');
      layer.querySelector('[data-message-action="close"]').focus({preventScroll:true});
      window.dispatchEvent(new Event('lynn-mailbox-visibility'));
      requestAnimationFrame(() => layer.classList.add('is-ready'));
    }
    const status = layer.querySelector('.message-error');
    status.textContent = sendError || error;
    status.hidden = !status.textContent;
    layer.querySelector('button[type="submit"]').disabled = busy;
    layer.querySelector('textarea').readOnly = busy;
    mail.attach(layer.querySelector('.mail-window'),loading || !mail.cursor && !error && !busy && !hasLoaded);
  }

  function close({remember=false}={}) {
    if (!remember) rememberOpen(false);
    if (!opened) return;
    opened = false;
    mail.detach();
    document.querySelector('.message-modal')?.remove();
    document.body.classList.remove('message-open');
    const origin=returnTo?.isConnected && returnTo.getClientRects().length ? returnTo : document.querySelector('.message-pill');
    returnTo=null;
    origin?.focus({preventScroll:true});
    window.dispatchEvent(new Event('lynn-mailbox-visibility'));
    planPoll();
  }

  function planPoll(){
    clearTimeout(poll);
    if(!document.hidden&&connected())poll=setTimeout(()=>load(opened),opened?6000:20000);
  }

  async function load(markRead = false) {
    // Reconnects and late send callbacks can run while polling is paused.
    // Visibility changes already refresh the inbox when the page returns.
    if (document.hidden) return;
    if (!connected() || busy) { ensureButton(); return; }
    if(loading){queuedRead ||= markRead;return;}
    clearTimeout(poll);loading=true;
    const id = ++generation;
    try {
      const reading = markRead && opened && !document.querySelector('dialog[open]') &&
        document.querySelector('.message-modal .message-thread')?.clientHeight > 0;
      const result = await window.LynnSync.messages(reading,{since:mail.cursor});
      if (id !== generation || !connected()) return;
      mail.merge(result);hasLoaded=true;
      window.dispatchEvent(new CustomEvent('lynn-goal-cards',{detail:mail.recent()}));
      unread = Number(result.unread) || 0;
      error = '';
    } catch (reason) { if (id === generation) error = reason.message || '暂时收不到留言。'; }
    finally{
      loading=false;
      ensureButton();
      if(opened)renderModal();
      const read=queuedRead;queuedRead=false;
      if(read&&opened&&!document.hidden&&!busy&&connected())void load(true);
      else planPoll();
    }
  }

  async function open(source) {
    if (!connected()) { window.LynnSync?.open?.(); return; }
    if(!opened)returnTo=source;
    rememberOpen(true);
    opened = true; error = ''; renderModal();
    await load(true);
  }

  document.addEventListener('click', event => {
    if (event.target.classList.contains('message-modal')) { close(); return; }
    const source = event.target.closest('[data-message-action]');
    const action = source?.dataset.messageAction;
    if (action === 'open') open(source);
    else if (action === 'close') close();
  });

  document.addEventListener('keydown', event => {
    if (!opened || event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const stops = [...document.querySelectorAll('.message-modal :is(button,input,textarea,[tabindex="0"]):not(:disabled)')]
      .filter(node=>node.getClientRects().length);
    const first = stops[0], last = stops[stops.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.addEventListener('submit', async event => {
    const form = event.target.closest('.message-compose');
    if (!form) return;
    event.preventDefault();
    const body = String(new FormData(form).get('body') || '').trim();
    if (!body || busy) return;
    const submittedDraft = LynnLetters.read('reply');
    busy = true; sendError = ''; const id=++generation; renderModal();
    let sent = false;
    try {
      const result = await window.LynnSync.reply(body);
      if (id!==generation || !connected()) return;
      mail.sent(result.message);
      LynnLetters.clear('reply', submittedDraft);
      const current = document.querySelector('.message-compose');
      if (current && current.elements.body.value.trim()===body) current.reset();
      sent = true;
    } catch (reason) { if (id===generation) sendError = reason.message || '回复没有送出去，请再试一次。'; }
    finally { if (id===generation) {busy = false; renderModal();} }
    if (sent) await load(opened);
    else planPoll();
  });

  let wasConnected = false;
  window.addEventListener('lynn-sync-status', () => {
    const online = connected();
    if (online === wasConnected) return;
    wasConnected = online;
    if (online) { ensureButton(); if (!resumeDraft()) load(opened); }
    else { generation++;queuedRead=busy=hasLoaded=false;close({remember:true});mail.reset();unread=0;error=sendError='';ensureButton();planPoll(); }
  });
  window.addEventListener('lynn-photo-notice-read',()=>load(opened));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(opened); else planPoll(); });
  window.addEventListener('online',()=>load(opened));
  // The sync event may already have loaded an empty inbox (no cursor yet).
  setTimeout(() => {
    ensureButton();
    if (!resumeDraft() && !hasLoaded && !loading) load(opened);
  }, 1600);
})();
