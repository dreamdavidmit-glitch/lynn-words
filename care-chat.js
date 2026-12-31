(function () {
  'use strict';

  const ENDPOINT = 'https://lynn-words-sync.lynn-words-work.workers.dev';
  const TOKEN_KEY = 'lynn:careAdminToken';
  const mail=LynnMailbox({mine:'owner',earlier:before=>api('/care/messages?before='+before)});
  let loading = false, queued = false;
  let error = '';
  let sending = false;
  let sendError = '';
  let generation = 0;
  let loadedToken = '', poll;

  const token = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } };
  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (token()) headers.set('Authorization', `Bearer ${token()}`);
    const response = await fetch(ENDPOINT + path, {signal:AbortSignal.timeout(16000),...options, headers, cache:'no-store'});
    if (!response.ok) {
      let message = `请求失败（${response.status}）`;
      try { message = (await response.json()).error || message; } catch (_) {}
      throw new Error(message);
    }
    return response.json();
  }

  function panelHTML() {
    return `<section class="paper-panel owner-chat-panel"><div class="owner-chat-heading"><div><span>LEAVE A LITTLE NOTE</span><h2>给 Lynn 的留言 <small class="daily-photo-badge" hidden></small></h2><p>不必同时在线。你们的留言，都留在这里。</p></div><i>💌</i></div><div class="site-warning" role="status" hidden></div><div class="mail-window"><div class="owner-chat-thread"></div></div><form class="owner-chat-form"><textarea name="body" rows="2" placeholder="写一句想留给 Lynn 的话…" aria-label="留言内容" required></textarea><button type="submit" ${loading ? 'disabled' : ''}>${loading ? '正在送信…' : '送进小词窝'}<span>→</span></button></form><small class="owner-chat-hint">本浏览器自动留存草稿 · 只有你和 Lynn 可以看到</small></section>`;
  }

  function inject() {
    const content = document.querySelector('.care-content');
    const target = content?.querySelector('.sites-panel') || content?.querySelector('.dashboard-grid');
    if (!content || !target) return;
    let panel = content.querySelector('.owner-chat-panel');
    if (!panel) {
      target.insertAdjacentHTML('beforebegin',panelHTML());
      panel = content.querySelector('.owner-chat-panel');
      LynnLetters.mount(panel.querySelector('form'),'owner');
    }
    const badge=panel.querySelector('.daily-photo-badge');
    const unread=mail.photos;
    badge.hidden=!unread;
    badge.textContent=unread ? unread+' 张新照片' : '';
    const status = panel.querySelector('.site-warning');
    status.textContent = sendError || error;
    status.hidden = !status.textContent;
    panel.querySelector('textarea').readOnly = sending;
    const button = panel.querySelector('button[type="submit"]');
    button.disabled = sending;
    button.firstChild.textContent = sending ? '正在送信…' : '送进小词窝';
    // Keep the draft and badge live; only build and paint the visible inbox.
    if (!document.hidden && panel.closest('.care-page[data-view="letters"]')) {
      mail.attach(panel.querySelector('.mail-window'),loading);
    }
  }

  async function load() {
    const current=token();
    if (!current || sending || document.hidden) return;
    if (loading) {queued=true;return;}
    clearTimeout(poll);
    const id = ++generation;
    loading = true; error = ''; inject();
    try {
      // The overview can show a lit window without opening the actual letter.
      // Use the existing receipt flag only while the inbox is on screen.
      const thread=document.querySelector('#care-app .care-page[data-view="letters"] .owner-chat-thread');
      const reading=thread?.clientHeight>0 && !document.querySelector('dialog[open]');
      const result=await api('/care/messages?read='+(reading?'1':'0')+(mail.cursor?'&since='+mail.cursor:''));
      if (id===generation && current===token()) {mail.merge(result);loadedToken=current;}
    }
    catch (reason) { if (id === generation) error = reason.message || '暂时收不到留言。'; }
    finally {
      loading=false;
      if (current===token()) inject();
      if (queued) {queued=false;void load();} else planPoll();
    }
  }

  function planPoll(){
    clearTimeout(poll);
    if(token()&&!document.hidden)poll=setTimeout(load,8000);
  }
  function forgetInbox() {
    clearTimeout(poll);
    mail.reset();loadedToken=error=sendError='';sending=queued=false;generation++;
  }
  document.addEventListener('click',event=>{
    if (event.target.closest('#care-app [data-action="logout"]')) forgetInbox();
    else if (event.target.closest('#care-app .view-picker [data-view="letters"]')) {
      // load() only queues during an overview fetch. Mount before care.js focuses the draft.
      if (loading) inject();
      void load();
    }
  });
  window.addEventListener('lynn-care-rendered', () => {
    if (loadedToken && loadedToken!==token()) forgetInbox();
    inject();if(token()!==loadedToken&&!loading)load();
  });

  document.addEventListener('submit', async event => {
    const form = event.target.closest('.owner-chat-form');
    if (!form) return;
    event.preventDefault();
    const body = String(new FormData(form).get('body') || '').trim();
    const current=token();
    if (!body || !current || sending) return;
    const submittedDraft = LynnLetters.read('owner');
    let delivered=false;
    sending = true; sendError = ''; const id=++generation; inject();
    try {
      const result = await api('/care/messages', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({body})});
      if (id!==generation || current!==token()) return;
      mail.sent(result.message);delivered=true;
      LynnLetters.clear('owner', submittedDraft);
      if (form.elements.body.value.trim()===body) form.reset();
    } catch (reason) { if (id===generation && current===token()) sendError = reason.message || '留言没有送出去，请再试一次。'; }
    finally {
      if (id===generation) {
        sending=false;
        if (current===token()) inject();
        if (delivered) void load(); else planPoll();
      }
    }
  });

  window.addEventListener('lynn-photo-notice-read',load);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); else planPoll(); });
  window.addEventListener('online',load);
})();
