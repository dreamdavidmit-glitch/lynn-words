(function () {
  'use strict';

  const ENDPOINT = 'https://lynn-words-sync.lynn-words-work.workers.dev';
  const TOKEN_KEY = 'lynn:careAdminToken';
  let statuses = [];
  let configuredSites = [];
  let loading = false;
  let error = '';

  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const token = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } };
  const host = value => { try { return new URL(value).hostname; } catch (_) { return value; } };
  const checkedTime = value => value ? new Date(value).toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'}) : '尚未检查';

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

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function injectPanel() {
    const anchor = document.querySelector('.care-content .dashboard-grid');
    if (!anchor) return;
    let panel = document.querySelector('.care-content .sites-panel');
    if (!panel) {
      panel = document.createElement('section');
      panel.className = 'paper-panel sites-panel';
      panel.id = 'sites';
      panel.innerHTML = `<div class="panel-heading"><div><span>SITE WATCH</span><h2>我的网站状态</h2></div><div class="site-actions"><small></small><button class="mini-button" data-console-action="refresh-sites"></button><button class="mini-button solid" data-console-action="open-settings">管理与密码</button></div></div><div class="site-warning" hidden></div><div class="site-grid"></div><p class="site-hint">状态检查只访问公开网址，不读取网站内容，也不会影响 Lynn 的学习进度。</p>`;
      anchor.before(panel);
    }
    // Keep keyboard focus on the live controls. loadStatuses guards repeat clicks.
    const check = panel.querySelector('[data-console-action="refresh-sites"]');
    check.setAttribute('aria-disabled', String(loading));
    setText(check, loading ? '检查中…' : '重新检查');
    setText(panel.querySelector('.site-actions small'), statuses.length ? statuses.filter(site => site.ok).length+' / '+statuses.length+' 正常' : '等待检查');
    const warning = panel.querySelector('.site-warning');
    warning.hidden = !error || !statuses.length;
    setText(warning, warning.hidden ? '' : error);

    const grid = panel.querySelector('.site-grid');
    if (!statuses.length) {
      grid.innerHTML = loading ? '<div class="site-loading">正在轻轻敲门检查这些网站…</div>' : '<div class="site-empty">'+escape(error || '还没有添加需要查看的网站。')+'</div>';
      return;
    }
    // A check normally changes only the badge and metrics, not the link being read.
    if (loading && grid.querySelector('.site-card')) return;
    grid.querySelector('.site-loading,.site-empty')?.remove();
    // Remove obsolete rows first: moving a surviving link with insertBefore blurs it.
    const siteKey = site => String(site.id ?? site.url);
    const ids = new Set(statuses.map(siteKey));
    const cards = new Map();
    for (const card of [...grid.children]) {
      if (ids.has(card.dataset.site)) cards.set(card.dataset.site, card);
      else card.remove();
    }
    for (const [index, site] of statuses.entries()) {
      const id = siteKey(site);
      let card = cards.get(id);
      if (!card) {
        card = document.createElement('article');
        card.dataset.site = id;
        card.innerHTML = '<div class="site-state"><i></i><span></span></div><h3></h3><a target="_blank" rel="noopener noreferrer"></a><div class="site-meta"><span></span><span></span><span></span></div>';
      }
      if (grid.children[index] !== card) grid.insertBefore(card, grid.children[index] || null);
      const state = site.ok ? 'site-card ok' : 'site-card down';
      if (card.className !== state) card.className = state;
      setText(card.querySelector('.site-state span'), site.ok ? '运行正常' : site.error || '暂时不可用');
      setText(card.querySelector('h3'), site.name);
      const link = card.querySelector('a');
      if (link.getAttribute('href') !== site.url) link.setAttribute('href', site.url);
      setText(link, host(site.url));
      const [status, latency, time] = card.querySelectorAll('.site-meta span');
      setText(status, site.status ? 'HTTP '+site.status : '没有响应');
      setText(latency, site.latency ? site.latency+' ms' : '—');
      setText(time, checkedTime(site.checkedAt));
    }
  }

  async function loadStatuses(force = false) {
    if (!token() || loading) return;
    loading = true; error = ''; injectPanel();
    try {
      const result = await api('/care/sites/status');
      statuses = result.sites || [];
    } catch (reason) { error = reason.message || '暂时无法检查网站状态。'; }
    finally { loading = false; injectPanel(); }
  }

  function settingsHTML(message = '') {
    const rows = configuredSites.length ? configuredSites.map(site => `<article><div><strong>${escape(site.name)}</strong><span>${escape(host(site.url))}</span></div><button type="button" data-console-action="remove-site" data-id="${site.id}" data-name="${escape(site.name)}">移除</button></article>`).join('') : '<p class="settings-empty">还没有添加网站。</p>';
    return `<div class="console-modal" role="dialog" aria-modal="true" aria-labelledby="console-title"><div class="console-dialog"><button class="console-close" type="button" data-console-action="close-settings" aria-label="关闭">×</button><span class="paper-label">PRIVATE CONSOLE</span><h2 id="console-title">网站与进入密码</h2><p class="console-intro">在这里添加需要查看的公开网站，也可以更换这个页面自己的进入密码。</p>${message ? `<div class="console-message">${escape(message)}</div>` : ''}<section><div class="console-section-title"><h3>我的网站</h3><span>最多 10 个</span></div><div class="configured-sites">${rows}</div><form class="console-form site-form" data-console-form="site"><label>网站名称<input name="name" maxlength="60" placeholder="例如：我的作品集" required></label><label>公开网址<input name="url" type="url" maxlength="500" placeholder="https://example.com" required></label><button type="submit">添加并检查</button></form></section><section><div class="console-section-title"><h3>设置进入密码</h3><span>至少 12 位</span></div><form class="console-form password-form" data-console-form="password"><label>新的进入密码<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><label>再输入一次<input name="confirm" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button type="submit">保存新密码</button></form><p class="console-help">请混合大小写字母、数字或符号中的至少三类。设置后只接受这个独立密码，不再接受管理员总密码。</p></section></div></div>`;
  }

  function showSettings(message = '') {
    document.querySelector('.console-modal')?.remove();
    document.body.insertAdjacentHTML('beforeend', settingsHTML(message));
    document.body.classList.add('console-open');
  }

  function closeSettings() {
    document.querySelector('.console-modal')?.remove();
    document.body.classList.remove('console-open');
  }

  async function loadSettings() {
    try {
      const result = await api('/care/sites');
      configuredSites = result.sites || [];
      showSettings();
    } catch (reason) { showSettings(reason.message || '暂时无法读取网站列表。'); }
  }

  window.addEventListener('lynn-care-rendered', () => {
    if (!statuses.length && !loading) loadStatuses();
    else if (!document.querySelector('.care-content .sites-panel')) injectPanel();
  });

  document.addEventListener('click', async event => {
    if (event.target.classList.contains('console-modal')) { closeSettings(); return; }
    const button = event.target.closest('[data-console-action]');
    if (!button) return;
    const action = button.dataset.consoleAction;
    if (action === 'refresh-sites') loadStatuses(true);
    else if (action === 'open-settings') loadSettings();
    else if (action === 'close-settings') closeSettings();
    else if (action === 'remove-site') {
      if (!confirm(`只从状态列表移除“${button.dataset.name}”？网站本身不会被删除。`)) return;
      button.disabled = true;
      try {
        await api(`/care/sites/${button.dataset.id}`, {method:'DELETE'});
        configuredSites = configuredSites.filter(site => String(site.id) !== button.dataset.id);
        showSettings('已经从状态列表移除。');
        await loadStatuses(true);
      } catch (reason) { showSettings(reason.message); }
    }
  });

  document.addEventListener('submit', async event => {
    const form = event.target.closest('[data-console-form]');
    if (!form) return;
    event.preventDefault();
    const data = new FormData(form), mode = form.dataset.consoleForm, submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (mode === 'site') {
        await api('/care/sites', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:data.get('name'), url:data.get('url')})});
        const result = await api('/care/sites'); configuredSites = result.sites || [];
        showSettings('网站已经加入状态检查。');
        await loadStatuses(true);
      } else {
        const password = String(data.get('password') || '');
        if (password !== String(data.get('confirm') || '')) throw new Error('两次输入的密码不一样。');
        const result = await api('/care/password', {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password})});
        if (result.token) sessionStorage.setItem(TOKEN_KEY, result.token);
        showSettings('新的进入密码已经保存，下次请使用它进入。');
      }
    } catch (reason) { showSettings(reason.message || '保存失败，请稍后再试。'); }
  });

  setInterval(() => { if (!document.hidden && token()) loadStatuses(true); }, 120_000);
})();
