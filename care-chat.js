(function () {
  'use strict';

  const ENDPOINT = 'https://lynn-words-sync.lynn-words-work.workers.dev';
  const TOKEN_KEY = 'lynn:careAdminToken';
  let messages = [];
  let loading = false;
  let error = '';
  let sending = false;
  let sendError = '';
  let generation = 0;
  let loadedToken = '', poll;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const token = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } };
  const time = value => new Date(value).toLocaleString('zh-CN', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'});

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (token()) headers.set('Authorization', `Bearer ${token()}`);
    const response = await fetch(ENDPOINT + path, {...options, headers, cache:'no-store'});
    if (!response.ok) {
      let message = `请求失败（${response.status}）`;
      try { message = (await response.json()).error || message; } catch (_) {}
      throw new Error(message);
    }
    return response.json();
  }

  function threadHTML() {
    if (loading && !messages.length) return '<div class="owner-chat-empty">正在打开留言信箱…</div>';
    if (!messages.length) return '<div class="owner-chat-empty">还没有留言。你写下的第一句话会在 Lynn 下次打开网站时出现。</div>';
    return messages.filter((m,i)=>i>=messages.length-12 || (m.sender==='lynn' && m.photoId && !m.readAt)).map(message => `<article class="owner-message ${message.sender === 'owner' ? 'mine' : 'reply'}"><span>${message.sender === 'owner' ? '你发给 Lynn' : 'Lynn 的回复'}</span><p>${escape(message.body)}</p>${Number.isSafeInteger(message.photoId) && message.photoId>0 ? `<button type="button" class="daily-photo-link" data-memory-photo="${message.photoId}">查看记忆照片 →</button>` : ''}<small>${time(message.createdAt)}${message.sender === 'owner' ? message.readAt ? ' · Lynn 已读' : ' · 等待查看' : ''}</small></article>`).join('');
  }

  function panelHTML() {
    return `<section class="paper-panel owner-chat-panel"><div class="owner-chat-heading"><div><span>LEAVE A LITTLE NOTE</span><h2>给 Lynn 的留言 <small class="daily-photo-badge" hidden></small></h2><p>她不在线也没关系，留言会留在小词窝；她的回复也会回到这里。</p></div><i>💌</i></div><div class="site-warning" role="status" hidden></div><div class="owner-chat-thread">${threadHTML()}</div><form class="owner-chat-form"><textarea name="body" rows="2" placeholder="写一句想留给 Lynn 的话…" aria-label="留言内容" required></textarea><button type="submit" ${loading ? 'disabled' : ''}>${loading ? '正在送信…' : '送进小词窝'}<span>→</span></button></form><small class="owner-chat-hint">本浏览器自动留存草稿 · 只有你和 Lynn 可以看到</small></section>`;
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
    const unread=messages.filter(m=>m.sender==='lynn' && m.photoId && !m.readAt).length;
    badge.hidden=!unread;
    badge.textContent=unread ? unread+' 张新照片' : '';
    const status = panel.querySelector('.site-warning');
    status.textContent = sendError || error;
    status.hidden = !status.textContent;
    panel.querySelector('textarea').readOnly = sending;
    const button = panel.querySelector('button[type="submit"]');
    button.disabled = sending;
    button.firstChild.textContent = sending ? '正在送信…' : '送进小词窝';
    LynnLetters.updateThread(panel.querySelector('.owner-chat-thread'),threadHTML());
  }

  async function load() {
    const current=token();
    if (!current || loading || sending || document.hidden) return;
    clearTimeout(poll);
    const id = ++generation;
    loading = true; error = ''; inject();
    try { const result = await api('/care/messages?read=1'); if (id === generation && current===token()){messages=result.messages||[];loadedToken=current;} }
    catch (reason) { if (id === generation) error = reason.message || '暂时收不到留言。'; }
    finally { loading = false; inject(); planPoll(); }
  }

  function planPoll(){
    clearTimeout(poll);
    if(token()&&!document.hidden)poll=setTimeout(load,8000);
  }
  window.addEventListener('lynn-care-rendered', () => {
    if(loadedToken&&loadedToken!==token()){messages=[];loadedToken='';generation++;}
    inject();if(token()!==loadedToken&&!loading)load();
  });

  document.addEventListener('submit', async event => {
    const form = event.target.closest('.owner-chat-form');
    if (!form) return;
    event.preventDefault();
    const body = String(new FormData(form).get('body') || '').trim();
    if (!body || sending) return;
    const submittedDraft = LynnLetters.read('owner');
    sending = true; sendError = ''; generation++; inject();
    try {
      const result = await api('/care/messages', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({body})});
      if (result.message) messages = [...messages.filter(m=>m.id!==result.message.id),result.message];
      LynnLetters.clear('owner', submittedDraft);
      form.reset();
    } catch (reason) { sendError = reason.message || '留言没有送出去，请再试一次。'; }
    finally { sending = false; inject(); planPoll(); }
  });

  window.addEventListener('lynn-photo-notice-read',load);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); else planPoll(); });
  window.addEventListener('online',load);
})();
