(function (root) {
  'use strict';

  const ENDPOINT = 'https://lynn-words-sync.lynn-words-work.workers.dev';
  const LEGACY_TOKEN_KEY = 'lynn:syncToken';
  const META_KEY = 'lynn:syncMeta';
  const DEVICE_KEY = 'lynn:syncDevice';
  const ADMIN_TOKEN_KEY = 'lynn:adminToken';
  const SETUP_TOKEN_KEY = 'lynn:setupToken';
  const CLAIM_TOKEN_KEY = 'lynn:claimToken';
  const CLAIM_PREFIX = '#sync-setup=';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let model, getState, getSavedState, applyState, getPresence, notify, timer = 0, presenceTimer = 0, claimOpenTimer = 0, ready = false, busy = false, pendingRemote = null, adminMode = '', adminSnapshots = null, snapshotPreview = null;
  let queuedPush = false;
  let accessToken = '', accessRequired = false, accessResolve = null;
  let lastInteractionAt = Date.now();
  let status = {kind: 'disconnected', text: '仅保存在本机'};

  const storage = {
    get(key) { try { return root.localStorage?.getItem(key) || ''; } catch (_) { return ''; } },
    set(key, value) { try { root.localStorage?.setItem(key, value); } catch (_) {} },
    remove(key) { try { root.localStorage?.removeItem(key); } catch (_) {} }
  };
  const session = {
    get(key) { try { return root.sessionStorage?.getItem(key) || ''; } catch (_) { return ''; } },
    set(key, value) { try { root.sessionStorage?.setItem(key, value); } catch (_) {} },
    remove(key) { try { root.sessionStorage?.removeItem(key); } catch (_) {} }
  };
  const token = () => accessToken;
  const adminToken = () => session.get(ADMIN_TOKEN_KEY);
  const setupToken = () => session.get(SETUP_TOKEN_KEY);
  const meta = () => { try { return JSON.parse(storage.get(META_KEY)) || {}; } catch (_) { return {}; } };
  const setMeta = value => storage.set(META_KEY, JSON.stringify(value));
  const deviceId = () => {
    let value = storage.get(DEVICE_KEY);
    if (!value) { value = root.crypto?.randomUUID?.() || `device-${Date.now()}-${Math.random().toString(36).slice(2)}`; storage.set(DEVICE_KEY, value); }
    return value;
  };
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

  function setStatus(kind, text, detail = '') {
    status = {kind, text, detail};
    renderBadge();
    root.dispatchEvent?.(new CustomEvent('lynn-sync-status', {detail: status}));
  }

  function friendlyTime(value) {
    if (!value) return '';
    try { return new Date(value).toLocaleTimeString('zh-CN', {hour: '2-digit', minute: '2-digit'}); }
    catch (_) { return ''; }
  }

  function changeText(changes = {}) {
    const items = [['seen', '已学词'], ['remembered', '真正记住'], ['attempts', '练习次数'], ['studyDays', '学习天数']];
    const parts = items.filter(([key]) => Number(changes[key])).map(([key, label]) => `${label}${changes[key] > 0 ? '多' : '少'} ${Math.abs(changes[key])}`);
    return parts.length ? `与当前相比：${parts.join('，')}` : '与当前记录没有统计差异';
  }

  function renderBadge() {
    let button = root.document?.querySelector('.sync-pill');
    if (!button && root.document?.body) {
      button = root.document.createElement('button');
      button.type = 'button'; button.className = 'sync-pill'; button.dataset.syncOpen = '1';
      root.document.body.appendChild(button);
    }
    if (!button) return;
    const icon = status.kind === 'synced' ? '☁️' : status.kind === 'syncing' ? '↻' : status.kind === 'conflict' ? '⚠️' : status.kind === 'offline' ? '⌁' : '☁︎';
    button.className = `sync-pill is-${status.kind}`;
    button.innerHTML = `<span>${icon}</span><span>${escapeHTML(status.text)}</span>`;
    button.title = status.detail || '打开云端同步';
  }

  function payloadFor(state) {
    return JSON.stringify({app: model.APP_ID, version: model.VERSION, state: model.validate(state)});
  }

  async function digest(text) {
    const hash = await crypto.subtle.digest('SHA-256', encoder.encode(text));
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function encodePayload(text) {
    if (typeof CompressionStream === 'function') {
      const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
      return {body: await new Response(stream).arrayBuffer(), encoding: 'gzip'};
    }
    return {body: encoder.encode(text), encoding: 'json'};
  }

  async function decodePayload(buffer, encoding) {
    if (encoding === 'gzip') {
      if (typeof DecompressionStream !== 'function') throw new Error('这个浏览器太旧，暂时无法读取云端进度。');
      const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).text();
    }
    return decoder.decode(buffer);
  }

  async function api(path, options = {}) {
    const {auth = true, tokenOverride = '', ...fetchOptions} = options;
    const requestToken = token();
    const headers = new Headers(fetchOptions.headers || {});
    if (tokenOverride) headers.set('Authorization', `Bearer ${tokenOverride}`);
    else if (auth && requestToken) headers.set('Authorization', `Bearer ${requestToken}`);
    const response = await fetch(ENDPOINT + path, {...fetchOptions, headers});
    if (response.status === 401 && auth && !tokenOverride && requestToken === token()) {
      accessToken = ''; ready = false; pendingRemote = null; accessRequired = true; setStatus('disconnected', '请输入同步密码'); open();
    }
    return response;
  }

  async function kitchenMail(path,options={}){
    if(!token())throw Object.assign(new Error('请先登录。'),{status:401});
    const response=await api(path,{...options,headers:options.body?{'Content-Type':'application/json'}:undefined,signal:AbortSignal.timeout(7500)});
    if(!response.ok)throw Object.assign(new Error(await errorMessage(response)),{status:response.status});
    return response.json();
  }

  async function roomLive(body,{leave=false}={}) {
    if (!token()) throw new Error('请先登录。');
    const response=await api('/room/live',{
      method:leave ? 'DELETE' : 'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),keepalive:leave,signal:leave ? undefined : AbortSignal.timeout(6000)
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function errorMessage(response) {
    try { const data = await response.json(); return data.error || `同步失败（${response.status}）`; }
    catch (_) { return `同步失败（${response.status}）`; }
  }

  async function reportPresence(statusOverride = '') {
    if (!token() || !ready) return false;
    const hidden = !!root.document?.hidden;
    const status = statusOverride || (hidden ? 'away' : 'online');
    const context = typeof getPresence === 'function' ? getPresence() || {} : {};
    try {
      const response = await api('/presence', {method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({status, studying: status === 'online' && !!context.studying, active: status === 'online' && Date.now() - lastInteractionAt < 120_000})});
      return response.ok;
    } catch (_) { return false; }
  }

  async function dailyRequest(path, options = {}) {
    if (!token()) throw new Error('请先登录小词窝。');
    const response=await api(path,{signal:AbortSignal.timeout(20000),...options});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response;
  }

  async function messages(markRead = false, {before, since} = {}) {
    if (!token()) throw new Error('先连接云端进度，才能收取留言。');
    const params = new URLSearchParams();
    if (before) params.set('before',before);
    else {
      if (markRead) params.set('read','1');
      if (since) params.set('since',since);
    }
    const query = params.toString();
    const response = await api('/messages'+(query?'?'+query:''),{signal:AbortSignal.timeout(16000)});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function reply(body) {
    if (!token()) throw new Error('先连接云端进度，才能回复留言。');
    const response = await api('/messages', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({body})});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function companion() {
    if (!token()) throw new Error('先连接云端进度，才能打开陪伴空间。');
    const response = await api('/companion');
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function saveMood(level, note, date) {
    if (!token()) return null;
    const response = await api('/mood', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({level, note, date})});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function openSurprise(id) {
    const response = await api(`/surprises/${Number(id)}/open`, {method:'POST'});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function submitRoomWish(body, requestKey) {
    const response = await api('/room/wishes', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({body,requestKey})});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function uploadRoomPhoto(blob, caption = '', takenAt = null, uploadId = null) {
    if (!token()) throw new Error('先连接云端进度，才能把照片放进房间。');
    const headers = {'Content-Type':blob.type || 'image/jpeg', 'X-Photo-Caption':encodeURIComponent(String(caption).slice(0, 120))};
    if (takenAt) headers['X-Photo-Taken-At'] = takenAt;
    const response = await api('/room/photos'+(uploadId?'?upload='+encodeURIComponent(uploadId):''), {method:'POST', headers, body:blob,signal:AbortSignal.timeout(35000)});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function roomPhoto(id) {
    const response = await api(`/room/photos/${Number(id)}`, {signal:AbortSignal.timeout(30000),cache:'no-store'});
    if (!response.ok) throw Object.assign(new Error(await errorMessage(response)),{status:response.status});
    const blob = await response.blob();
    if (!blob.size) throw new Error('云端照片是空的，请重新上传。');
    if (!/^image\/(jpeg|png|webp)$/.test(blob.type || '')) throw new Error('云端照片格式不正确。');
    return blob;
  }

  async function roomPhotoNotes(id,before) {
    const response=await api(`/room/photos/${Number(id)}/notes`+(before ? '?before='+before : ''));
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }
  async function postRoomPhotoNote(id,body,clientId) {
    const response=await api(`/room/photos/${Number(id)}/notes`,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({body,clientId})
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function removeRoomPhoto(id) {
    const response = await api(`/room/photos/${Number(id)}`, {method:'DELETE'});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  async function patchRoomPhoto(id, changes) {
    const response = await api(`/room/photos/${Number(id)}`, {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)});
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  }

  const updateRoomPhotoLayout = (id, wallSlot, frameStyle) => patchRoomPhoto(id,{wallSlot,frameStyle});
  const updateRoomPhotoDate = (id, takenAt) => patchRoomPhoto(id,{takenAt});
  const updateRoomPhotoCaption = (id, caption) => patchRoomPhoto(id,{caption});

  async function readRemote() {
    const response = await api('/state');
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(await errorMessage(response));
    const text = await decodePayload(await response.arrayBuffer(), response.headers.get('X-Payload-Encoding') || 'json');
    return {
      revision: Number(response.headers.get('X-Revision')) || 0,
      updatedAt: response.headers.get('X-Updated-At') || '',
      deviceId: response.headers.get('X-Device-Id') || '',
      text,
      state: model.importBackup(text)
    };
  }

  function saveRemoteMeta(remote, hash) {
    const value = {revision: remote.revision, lastHash: hash, lastSyncAt: Date.now(), updatedAt: remote.updatedAt || new Date().toISOString()};
    setMeta(value); setStatus('synced', `已同步 ${friendlyTime(value.lastSyncAt)}`, `云端版本 ${value.revision}`);
  }

  function activity(state) {
    let score = Array.isArray(state.studyDays) ? state.studyDays.length : 0;
    for (const deck of state.decks || []) {
      score += Object.keys(deck.progress || {}).length;
      if (deck.sourceType !== 'builtin-cet4') score += 10;
    }
    return score;
  }

  function stateSummary(state) {
    let words = 0, seen = 0, attempts = 0, remembered = 0;
    for (const deck of state?.decks || []) {
      words += deck.words?.length || 0;
      for (const progress of Object.values(deck.progress || {})) { if (progress.seen) seen++; attempts += progress.attempts || 0; if (progress.longTermSuccesses > 0) remembered++; }
    }
    return {decks: state?.decks?.length || 0, words, seen, attempts, remembered, studyDays: state?.studyDays?.length || 0};
  }

  async function push(state, baseRevision, force = false) {
    state = getSavedState();
    if (!state) return false;
    const requestToken = token();
    if (!requestToken || pendingRemote || (!ready && !force)) return false;
    if (busy) { queuedPush = true; return false; }
    busy = true; queuedPush = false; clearTimeout(timer); timer = 0;
    setStatus('syncing', '正在同步…');
    try {
      const text = payloadFor(state), hash = await digest(text), old = meta();
      if (requestToken !== token()) return false;
      if (!force && old.lastHash === hash) { setStatus('synced', `已同步 ${friendlyTime(old.lastSyncAt)}`); return true; }
      const encoded = await encodePayload(text);
      if (requestToken !== token()) return false;
      const response = await api('/state', {method: 'PUT', body: encoded.body, headers: {
        'Content-Type': 'application/octet-stream', 'X-Base-Revision': String(baseRevision),
        'X-Device-Id': deviceId(), 'X-Payload-Encoding': encoded.encoding
      }});
      if (requestToken !== token()) return false;
      if (response.status === 409) {
        const remote = await readRemote();
        if (requestToken !== token()) return false;
        if (!remote) throw new Error('暂时读不到另一台设备的进度，请重试。');
        pendingRemote = remote;
        setStatus('conflict', '发现另一台设备的进度', '点这里选择保留哪一份'); open(); return false;
      }
      if (!response.ok) throw new Error(await errorMessage(response));
      const result = await response.json();
      if (requestToken !== token()) return false;
      saveRemoteMeta(result, hash);
      return true;
    } catch (error) {
      if (requestToken === token()) {
        setStatus(navigator.onLine ? 'error' : 'offline', navigator.onLine ? '同步失败，点此重试' : '离线中，等待同步', error.message);
      }
      return false;
    } finally {
      busy = false;
      if (queuedPush) {
        queuedPush = false;
        if (navigator.onLine) schedule(null, true);
      }
    }
  }

  async function reconcile(localState, firstConnection = false) {
    setStatus('syncing', '正在读取云端…');
    const remote = await readRemote();
    const localText = payloadFor(localState), localHash = await digest(localText), old = meta();
    if (!remote) { ready = true; await push(localState, 0, true); return localState; }
    const remoteHash = await digest(remote.text);
    if (firstConnection && activity(localState) > 0 && !old.revision) {
      pendingRemote = remote; ready = true; setStatus('conflict', '请选择首次同步方式'); open(); return localState;
    }
    if (remote.revision > (old.revision || 0)) {
      if (old.lastHash && old.lastHash !== localHash) {
        pendingRemote = remote; ready = true; setStatus('conflict', '两台设备都有新进度'); open(); return localState;
      }
      await applyState(remote.state);
      saveRemoteMeta(remote, remoteHash); ready = true; return getState();
    }
    ready = true;
    if (localHash !== old.lastHash) schedule(localState, true);
    else setStatus('synced', `已同步 ${friendlyTime(old.lastSyncAt)}`);
    return localState;
  }

  // Start verifying right away, but publish the session only once subscribers
  // can receive the first sync and the workspace styles have arrived.
  const entryReady = root.document && new Promise(resolve => {
    const panels = [...root.document.querySelectorAll('link[data-panel]')];
    const activate = () => {
      // Images are not prerequisites for studying. Load is only the fallback
      // if a blocked sheet never reports a successful load.
      const check = () => {
        if (panels.every(link => link.sheet)) resolve();
      };
      for (const link of panels) {
        link.media = 'all';
        link.addEventListener('load', check, {once:true});
      }
      if (root.document.readyState === 'complete') resolve();
      else {
        root.addEventListener('load', () => resolve(), {once:true});
        root.requestAnimationFrame(check);
      }
    };
    if (root.document.readyState === 'complete') activate();
    else root.document.addEventListener('DOMContentLoaded', activate, {once:true});
  });
  async function authenticate(password, claimToken = '', onPreparing) {
    const claiming = !!claimToken || !!setupToken();
    const path = claiming ? '/claim' : '/session';
    const authorization = claiming ? (setupToken() || adminToken()) : '';
    const response = await api(path, {method: 'POST', auth: !claiming, tokenOverride: authorization, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(claiming ? {password, claimToken} : {password})});
    if (!response.ok) throw Object.assign(new Error(await errorMessage(response)), {status:response.status});
    const result = await response.json();
    if (entryReady) {
      onPreparing?.();
      await entryReady;
    }
    accessToken = result.token; ready = true;
    return result;
  }

  async function authenticateAdmin(password) {
    const response = await api('/admin/session', {method: 'POST', auth: false, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({password})});
    if (!response.ok) throw new Error(await errorMessage(response));
    const result = await response.json(); session.set(ADMIN_TOKEN_KEY, result.token); return result;
  }

  async function resetUserPassword() {
    const response = await api('/admin/reset', {method: 'POST', auth: false, tokenOverride: adminToken()});
    if (!response.ok) throw new Error(await errorMessage(response));
    const result = await response.json();
    session.set(SETUP_TOKEN_KEY, result.setupToken);
    session.remove(ADMIN_TOKEN_KEY);
    accessToken = ''; storage.remove(LEGACY_TOKEN_KEY); storage.remove(META_KEY);
    ready = false; pendingRemote = null; adminMode = '';
    return result;
  }

  async function loadAdminSnapshots() {
    const response = await api('/admin/snapshots', {auth: false, tokenOverride: adminToken()});
    if (!response.ok) throw new Error(await errorMessage(response));
    adminSnapshots = await response.json(); snapshotPreview = null; return adminSnapshots;
  }

  async function previewAdminSnapshot(id) {
    const response = await api(`/admin/snapshots/${id}/preview`, {auth: false, tokenOverride: adminToken()});
    if (!response.ok) throw new Error(await errorMessage(response));
    snapshotPreview = await response.json(); return snapshotPreview;
  }

  async function restoreCloudToDevice(announce = true) {
    const sessionToken = token(), remote = await readRemote();
    if (!sessionToken || sessionToken !== token()) throw new Error('同步登录已变化，请重新验证。');
    if (!remote) throw new Error('云端还没有进度。');
    const hash = await digest(remote.text);
    if (sessionToken !== token()) throw new Error('同步登录已变化，请重新验证。');
    await applyState(remote.state,{retry:()=>restoreCloudToDevice(announce)});
    if (sessionToken !== token()) return;
    saveRemoteMeta(remote, hash);
    if (announce) { close(); notify('已经恢复到云端进度 ✓'); }
  }

  async function restoreAdminSnapshot(id) {
    const response = await api('/admin/snapshots/restore', {method: 'POST', auth: false, tokenOverride: adminToken(), headers: {'Content-Type': 'application/json'}, body: JSON.stringify({id})});
    if (!response.ok) throw new Error(await errorMessage(response));
    const result = await response.json();
    if (token()) {
      try { await restoreCloudToDevice(false); }
      catch (err) { throw new Error('云端快照已恢复，但本机尚未更新。'+err.message); }
    } else storage.remove(META_KEY);
    adminSnapshots = null; return result;
  }

  function claimTokenFromURL() {
    if (root.location?.hash.startsWith(CLAIM_PREFIX)) {
      try {
        const value = decodeURIComponent(root.location.hash.slice(CLAIM_PREFIX.length));
        if (value) session.set(CLAIM_TOKEN_KEY, value);
      } catch (_) {}
      root.history?.replaceState(null, '', root.location.pathname + root.location.search);
    }
    return session.get(CLAIM_TOKEN_KEY);
  }

  claimTokenFromURL();

  function modalHTML() {
    const claimToken = claimTokenFromURL();
    if (pendingRemote) { const localSummary = stateSummary(getState()), cloudSummary = stateSummary(pendingRemote.state); return `<div class="sync-dialog sync-conflict" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">两台设备</div><h2 id="sync-title">发现两份学习进度</h2><p>云端最后更新于 ${escapeHTML(new Date(pendingRemote.updatedAt).toLocaleString('zh-CN'))}。先比较，再决定怎么继续。</p><div class="conflict-compare"><article><span>这台设备</span><strong>${localSummary.seen} 个已学</strong><small>${localSummary.attempts} 次练习</small></article><article><span>云端记录</span><strong>${cloudSummary.seen} 个已学</strong><small>${cloudSummary.attempts} 次练习</small></article></div><div class="sync-choice sync-choice-stack"><button class="btn" data-sync-action="merge">自动合并两份记录</button><button class="btn secondary" data-sync-action="use-cloud">只使用云端进度</button><button class="btn secondary" data-sync-action="use-device">只保留这台设备</button></div><small>自动合并会保留两边不同单词的进度；同一个词同时变化时，采用最近练习较多的一份。</small></div>`; }
    if (adminMode === 'history') {
      if (!adminToken()) return `<form class="sync-dialog" data-sync-form="admin-auth" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button type="button" class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">🛟</div><span class="tag">管理员权限</span><h2 id="sync-title">打开云端进度保险箱</h2><p>验证后可以查看最近 7 次自动快照，并把 Lynn 的进度恢复到其中任意一次。</p><label class="field">管理员密码<input name="password" type="password" maxlength="128" autocomplete="current-password" required></label><button class="btn" type="submit">验证并查看历史</button><small>连续输错 5 次会暂时锁定 15 分钟。</small></form>`;
      if (!adminSnapshots) return `<div class="sync-dialog" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">🛟</div><h2 id="sync-title">正在读取进度快照…</h2><p>小紫怪正在检查最近 7 次云端记录。</p></div>`;
      const snapshots = adminSnapshots.snapshots || [];
      const preview = snapshotPreview ? `<section class="snapshot-preview"><span>恢复前预览</span><h3>${escapeHTML(new Date(snapshotPreview.createdAt).toLocaleString('zh-CN'))}</h3><div><p><strong>${snapshotPreview.seen}</strong>已学单词</p><p><strong>${snapshotPreview.remembered}</strong>真正记住</p><p><strong>${snapshotPreview.streak}</strong>连续天数</p><p><strong>${snapshotPreview.attempts}</strong>练习次数</p></div><p class="snapshot-changes">${escapeHTML(changeText(snapshotPreview.changes))}</p><small>${snapshotPreview.decks} 本词本 · 共 ${snapshotPreview.words} 个词 · 累计学习 ${snapshotPreview.studyDays} 天 · 版本 ${snapshotPreview.revision}</small>${snapshotPreview.current?'<em>这就是当前云端进度</em>':`<button class="btn" data-sync-action="admin-restore-snapshot" data-id="${snapshotPreview.id}">确认恢复这一份</button>`}</section>`:'';
      return `<div class="sync-dialog sync-history" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">进度保险箱</div><span class="tag">云端进度保护</span><h2 id="sync-title">最近 7 次自动快照</h2><p>先查看内容，再决定是否恢复。恢复学习进度不会重置同步密码。当前云端版本是 ${adminSnapshots.currentRevision || 0}。</p>${snapshots.length?`<div class="snapshot-list">${snapshots.map((item,index)=>`<article class="${snapshotPreview?.id===item.id?'selected':''}"><div><strong>${item.current?'当前进度':`历史记录 ${index+1}`}</strong><span>${escapeHTML(new Date(item.createdAt).toLocaleString('zh-CN'))} · 版本 ${item.revision}</span></div><button class="btn secondary compact" data-sync-action="admin-preview-snapshot" data-id="${item.id}">${snapshotPreview?.id===item.id?'已预览':'查看内容'}</button></article>`).join('')}</div>${preview}`:'<div class="sync-warning">还没有快照。第一次成功同步后会自动开始保留。</div>'}<small>每次成功上传都会生成一份，超过 7 次后自动删除最旧的一份。</small></div>`;
    }
    if (adminMode === 'reset') {
      if (!adminToken()) return `<form class="sync-dialog" data-sync-form="admin-auth" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button type="button" class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">🔐</div><span class="tag">管理员权限</span><h2 id="sync-title">验证后重置密码</h2><p>这里只重置 Lynn 的同步密码；已经上传的学习进度会继续保留。</p><label class="field">管理员密码<input name="password" type="password" maxlength="128" autocomplete="current-password" required></label><button class="btn" type="submit">验证管理员身份</button><small>连续输错 5 次会暂时锁定 15 分钟。</small></form>`;
      return `<div class="sync-dialog" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">🔐</div><span class="tag">管理员已验证</span><h2 id="sync-title">确认重置同步密码？</h2><p>旧密码和所有旧设备的登录凭证都会立即失效，云端学习进度不会删除。</p><div class="sync-warning">重置后请把设备交给 Lynn，让她在 15 分钟内设置新密码。</div><div class="sync-choice"><button class="btn" data-sync-action="admin-reset-confirm">确认重置</button><button class="btn secondary" data-sync-action="close">先不重置</button></div></div>`;
    }
    if (claimToken && !adminToken() && !setupToken()) return `<form class="sync-dialog" data-sync-form="admin-auth" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button type="button" class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">🔐</div><span class="tag">第一步 · 管理员确认</span><h2 id="sync-title">请管理员先解锁</h2><p>网站是公开的，所以必须先由管理员确认，之后 Lynn 才能设置自己的同步密码。</p><label class="field">管理员密码<input name="password" type="password" maxlength="128" autocomplete="current-password" required></label><button class="btn" type="submit">管理员确认并继续</button><small>管理员密码只用于验证，不会保存到这台设备。</small></form>`;
    if (claimToken || setupToken()) {
      const resetting = !!setupToken();
      return `<form class="sync-dialog" data-sync-form="claim" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button type="button" class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">☁️</div><span class="tag">${resetting ? '重新设置' : '第二步 · Lynn 设置'}</span><h2 id="sync-title">${resetting ? '设置新的同步密码' : '开启 Lynn 的云端进度'}</h2><p>请由 Lynn 设置一个至少 8 位的同步密码。以后换设备时，用它就能接着学习。</p><label class="field">设置同步密码<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><label class="field">再输入一次<input name="confirm" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><button class="btn" type="submit">保存密码并同步这台设备的进度</button><small>管理员验证已经通过；两个密码彼此独立。</small></form>`;
    }
    if (!token()) return `<section class="sync-dialog sync-required" role="dialog" aria-modal="true" aria-labelledby="sync-title" aria-describedby="sync-login-description">${accessRequired ? '' : '<button type="button" class="sync-close" data-sync-action="close" aria-label="关闭">×</button>'}<div class="nest-sky" aria-hidden="true"><nest-orbit tone="plum"></nest-orbit></div><div class="sync-entry-brand"><span aria-hidden="true">L</span> Lynn 的小词窝</div><h2 id="sync-title">欢迎回来，Lynn</h2><p id="sync-login-description">从上次停下的地方继续吧。每次进入都要验证密码。</p><form class="sync-login-form" data-sync-form="login"><label class="field">同步密码<input name="password" type="password" minlength="8" maxlength="128" autocomplete="current-password" aria-describedby="sync-login-error" enterkeyhint="go" required autofocus></label><button class="btn sync-login-main" type="submit">进入小词窝　→</button><div class="gate-reply"><p class="sync-login-status" data-sync-login-status role="status">等待验证</p><p class="sync-login-error" id="sync-login-error" data-sync-login-error role="alert"></p></div></form><details class="sync-login-help"><summary>遇到问题？管理员帮助</summary><p>下面的操作仍需验证管理员身份。</p><div><button class="sync-admin-link" type="button" data-sync-action="admin-history-open">管理员恢复历史进度</button><button class="sync-admin-link" type="button" data-sync-action="admin-reset-open">管理员重置同步密码</button></div></details></section>`;
    const old = meta();
    return `<div class="sync-dialog" role="dialog" aria-modal="true" aria-labelledby="sync-title"><button class="sync-close" data-sync-action="close" aria-label="关闭">×</button><div class="sync-cloud">${status.kind === 'synced' ? '☁️✓' : '☁️'}</div><h2 id="sync-title">云端进度已连接</h2><p>${escapeHTML(status.text)}${old.revision ? ` · 云端版本 ${old.revision}` : ''}</p><div class="sync-choice"><button class="btn" data-sync-action="sync-now">立即同步</button><button class="btn secondary" data-sync-action="restore">从云端恢复</button></div><button class="sync-admin-link" data-sync-action="admin-history-open">管理员恢复最近 7 次进度</button><button class="sync-admin-link" data-sync-action="admin-reset-open">管理员重置同步密码</button><button class="sync-disconnect" data-sync-action="disconnect">断开这台设备</button><small>本地记录始终保留；断网时会等网络恢复后再上传。</small></div>`;
  }

  let detachLoginViewport;
  function open() {
    if (!root.document?.body) return;
    close(); const layer = root.document.createElement('div'); layer.className = 'sync-modal'; layer.innerHTML = modalHTML();
    root.document.body.appendChild(layer); root.document.body.classList.add('sync-open');
    if(layer.querySelector('.sync-required')){
      layer.classList.add('sync-entry-layer');
      const dialog=layer.querySelector('.sync-required');
      const viewport=root.visualViewport;
      const keepVisible=el=>root.requestAnimationFrame(()=>{
        if(!el||!dialog.contains(el)||!el.isConnected)return;
        // This theme scrolls the outer layer, not the paper. If possible,
        // show the action and its result along with the focused field.
        if(viewport?.scale>1.05)return;
        const scroller=dialog.scrollHeight>dialog.clientHeight && getComputedStyle(dialog).overflowY==='auto'?dialog:layer;
        const box=scroller.getBoundingClientRect(), control=el.getBoundingClientRect();
        const top=Math.max(box.top,viewport?.offsetTop||0)+8;
        const bottom=Math.min(box.bottom,viewport?viewport.offsetTop+viewport.height:root.innerHeight)-8;
        const group=el.closest('.sync-login-form');
        const first=group?.querySelector('input').getBoundingClientRect().top;
        const end=group?.getBoundingClientRect().bottom;
        const fits=group && end-first<=bottom-top;
        const startY=fits?first:control.top, endY=fits?end:control.bottom;
        if(startY<top)scroller.scrollTop+=startY-top;
        else if(endY>bottom)scroller.scrollTop+=endY-bottom;
      });
      layer.addEventListener('focusin',event=>keepVisible(event.target));
      const form=dialog.querySelector('.sync-login-form');
      form?.addEventListener('input',event=>{
        if(!form.querySelector('[data-sync-login-error]').textContent)return;
        event.target.removeAttribute('aria-invalid');
        form.querySelector('[data-sync-login-error]').textContent='';
        form.querySelector('[data-sync-login-status]').textContent='等待验证';
      });
      const app=root.document.getElementById('app'),wasInert=app?.inert;
      if(app)app.inert=true;
      layer.addEventListener('keydown',event=>{
        if(event.key!=='Tab'||event.altKey||event.ctrlKey||event.metaKey)return;
        const controls=[...layer.querySelectorAll('input:not(:disabled),button:not(:disabled),summary')]
          .filter(el=>el.getClientRects().length);
        if(!controls.length)return;
        const current=controls.indexOf(root.document.activeElement);
        const next=controls[current<0?(event.shiftKey?controls.length-1:0):(current+(event.shiftKey?-1:1)+controls.length)%controls.length];
        event.preventDefault();next.focus();
      });
      let clearViewport;
      if(viewport){
        const fit=()=>{
          layer.style.setProperty('--sync-view-top',viewport.offsetTop+'px');
          layer.style.setProperty('--sync-view-height',viewport.height+'px');
          layer.classList.toggle('has-small-viewport',viewport.height<490);
          keepVisible(root.document.activeElement);
        };
        fit();viewport.addEventListener('resize',fit);viewport.addEventListener('scroll',fit);
        clearViewport=()=>{viewport.removeEventListener('resize',fit);viewport.removeEventListener('scroll',fit);};
      }
      detachLoginViewport=()=>{clearViewport?.();if(app)app.inert=wasInert;};
    }
    root.requestAnimationFrame(() => layer.classList.add('is-ready'));
    layer.querySelector('input')?.focus({preventScroll: true});
  }

  function openAfterWelcome() {
    clearTimeout(claimOpenTimer);
    const showWhenClear = () => {
      if (!claimTokenFromURL()) return;
      if (root.document?.querySelector('.daily-welcome')) {
        claimOpenTimer = setTimeout(showWhenClear, 180);
        return;
      }
      open();
    };
    claimOpenTimer = setTimeout(showWhenClear, 350);
  }

  function close() { detachLoginViewport?.();detachLoginViewport=null;root.document?.querySelector('.sync-modal')?.remove(); root.document?.body?.classList.remove('sync-open'); }

  function schedule(_state, immediate = false) {
    if (!token() || !ready || pendingRemote) return;
    if (busy) { queuedPush = true; return; }
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      push(getState(), meta().revision || 0);
    }, immediate ? 80 : 8000);
  }

  async function bootstrap() {
    accessToken = ''; storage.remove(LEGACY_TOKEN_KEY); renderBadge();
    accessRequired = true;
    setStatus('disconnected', claimTokenFromURL() ? '完成首次云端设置' : '请输入同步密码');
    open();
    return new Promise(resolve => { accessResolve = resolve; });
  }

  async function resolveConflict(action, button) {
    if (!pendingRemote || busy) return;
    const remote = pendingRemote, requestToken = token();
    for (const choice of button?.parentElement?.querySelectorAll('button') || []) choice.disabled = true;
    const retry = () => resolveConflict(action);
    try {
      if (action === 'use-cloud') {
        const hash = await digest(remote.text);
        if (requestToken !== token()) return;
        await applyState(remote.state,{retry});
        if (requestToken !== token()) return;
        pendingRemote = null;
        saveRemoteMeta(remote, hash);
        notify('已经使用云端进度 ✓');
      } else {
        if (action === 'merge') await applyState(model.mergeStates(getState(), remote.state),{retry});
        if (requestToken !== token()) return;
        pendingRemote = null;
        if (!await push(getState(), remote.revision, true)) {
          if (requestToken === token() && !pendingRemote) { pendingRemote = remote; open(); }
          return;
        }
        notify(action === 'merge' ? '两台设备的学习记录已经合并 ✓' : '这台设备的进度已上传 ✓');
      }
      close();
    } catch (error) {
      if (requestToken === token()) open();
      notify(error.message);
    }
  }

  function init(options) {
    model = options.model; getState = options.getState; getSavedState = options.getSavedState || options.getState; applyState = options.applyState; getPresence = options.getPresence; notify = options.notify || (() => {});
    root.document.addEventListener('click', event => {
      const openButton = event.target.closest('[data-sync-open]'); if (openButton) { open(); return; }
      const button = event.target.closest('[data-sync-action]'); if (!button) return;
      const action = button.dataset.syncAction;
      if (action === 'close') { adminMode = ''; adminSnapshots = null; snapshotPreview = null; session.remove(ADMIN_TOKEN_KEY); if (accessRequired) open(); else close(); }
      else if (action === 'disconnect') { reportPresence('offline'); accessToken = ''; storage.remove(LEGACY_TOKEN_KEY); storage.remove(META_KEY); session.remove(ADMIN_TOKEN_KEY); session.remove(SETUP_TOKEN_KEY); ready = false; pendingRemote = null; accessRequired = true; setStatus('disconnected', '请输入同步密码'); open(); notify('这台设备已断开云端，请输入同步密码后重新进入。'); }
      else if (action === 'admin-reset-open') { adminMode = 'reset'; session.remove(ADMIN_TOKEN_KEY); open(); }
      else if (action === 'admin-history-open') { adminMode = 'history'; adminSnapshots = null; snapshotPreview = null; session.remove(ADMIN_TOKEN_KEY); open(); }
      else if (action === 'admin-preview-snapshot') {
        const id = Number(button.dataset.id); button.disabled = true; button.textContent = '正在读取…';
        previewAdminSnapshot(id).then(open).catch(error => { notify(error.message); button.disabled = false; button.textContent = '查看内容'; });
      }
      else if (action === 'admin-restore-snapshot') {
        const id = Number(button.dataset.id);
        if (!snapshotPreview || snapshotPreview.id !== id) { notify('请先预览这份记录。'); return; }
        if (!confirm('确定把云端学习进度恢复到这一份吗？当前进度也已经在最近快照里，可以再次恢复。')) return;
        button.disabled = true; button.textContent = '正在恢复…';
        restoreAdminSnapshot(id).then(() => { adminMode = ''; session.remove(ADMIN_TOKEN_KEY); const locked = accessRequired; if (locked) open(); else close(); notify(locked ? '云端进度已经恢复，请输入同步密码后进入 ✓' : '云端进度已经恢复，当前设备也已更新 ✓'); }).catch(error => { notify(error.message); adminSnapshots = null; loadAdminSnapshots().then(open).catch(() => { session.remove(ADMIN_TOKEN_KEY); open(); }); });
      }
      else if (action === 'admin-reset-confirm') {
        button.disabled = true; button.textContent = '正在安全重置…';
        resetUserPassword().then(result => { setStatus('disconnected', '请设置新的同步密码'); open(); notify(result.preservedProgress ? '旧密码已失效，云端进度已保留 ✓' : '旧密码已失效，现在请设置新密码 ✓'); }).catch(error => { notify(error.message); session.remove(ADMIN_TOKEN_KEY); adminMode = 'reset'; open(); });
      }
      else if (action === 'sync-now') { push(getState(), meta().revision || 0, true).then(ok => { if (ok) { close(); notify('云端进度同步好啦 ✓'); } }); }
      else if (action === 'restore') { restoreCloudToDevice().catch(error => notify(error.message)); }
      else if (['use-cloud', 'use-device', 'merge'].includes(action)) resolveConflict(action, button);
    });
    root.document.addEventListener('submit', event => {
      const form = event.target.closest('[data-sync-form]'); if (!form) return; event.preventDefault();
      if (form.querySelector('[type="submit"]')?.disabled) return;
      const data = new FormData(form), password = String(data.get('password') || ''), mode = form.dataset.syncForm;
      if (mode === 'claim' && password !== String(data.get('confirm') || '')) { notify('两次输入的密码不一样。'); return; }
      const submit = form.querySelector('[type="submit"]'); submit.disabled = true; submit.textContent = '正在连接…';
      const loginStatus=form.querySelector('[data-sync-login-status]'),loginError=form.querySelector('[data-sync-login-error]'),loginField=form.querySelector('[name="password"]');
      let passwordVerified=false;
      if(loginStatus){
        loginStatus.textContent='正在验证密码…';loginError.textContent='';loginField.removeAttribute('aria-invalid');
        submit.textContent='正在验证…';
      }
      if (mode === 'admin-auth') {
        authenticateAdmin(password).then(async () => { if (adminMode === 'history') await loadAdminSnapshots(); open(); notify(adminMode === 'reset' ? '管理员身份已确认 ✓' : adminMode === 'history' ? '最近 7 次进度已经读取 ✓' : '管理员确认完成，请交给 Lynn 设置密码 ✓'); }).catch(error => { notify(error.message); submit.disabled = false; submit.textContent = adminMode === 'reset' ? '验证管理员身份' : adminMode === 'history' ? '验证并查看历史' : '管理员确认并继续'; });
        return;
      }
      authenticate(password, mode === 'claim' ? claimTokenFromURL() : '', () => {
        if (loginStatus && root.document.readyState !== 'complete') {
          loginStatus.textContent='密码已通过，正在准备学习区…';submit.textContent='正在准备…';
        }
      }).then(async () => {
        passwordVerified=true;
        if(loginStatus){loginStatus.textContent='密码已通过，正在读取学习进度…';submit.textContent='正在读取进度…';}
        if (mode === 'claim') {
          session.remove(ADMIN_TOKEN_KEY); session.remove(SETUP_TOKEN_KEY);
          session.remove(CLAIM_TOKEN_KEY);
        }
        const next = await reconcile(getState(), mode !== 'claim');
        if (accessResolve) {
          const resolve = accessResolve; accessResolve = null; accessRequired = false;
          if (!pendingRemote) close();
          resolve(next);
        } else {
          accessRequired = false;
          if (!pendingRemote) close();
          if (next !== getState()) await applyState(next);
        }
        reportPresence('online');
        if (mode === 'claim') notify('云端同步已经开启 ✓');
      }).catch(error => {
        submit.disabled=false;
        if(!loginStatus){notify(error.message);submit.textContent='保存密码并同步这台设备的进度';return;}
        // The existing 401 path rebuilds the locked dialog; write to the visible form.
        const visibleForm=form.isConnected?form:root.document.querySelector('[data-sync-form="login"]');
        if(!visibleForm)return;
        const feedback=visibleForm.querySelector('[data-sync-login-error]'),progress=visibleForm.querySelector('[data-sync-login-status]');
        const network=error?.name==='TypeError'||error?.name==='NetworkError'||error?.name==='AbortError'||error?.name==='TimeoutError';
        const rejected=!passwordVerified&&[401,403].includes(error?.status);
        const input=visibleForm.querySelector('[name="password"]'),retry=visibleForm.querySelector('[type="submit"]');
        progress.textContent='';
        feedback.textContent=network?(passwordVerified?'验证已通过，但进度未加载。请检查网络后重试。':'连接中断，尚未验证。请检查网络后重试。'):
          passwordVerified?'验证已通过，但进度未加载。'+error.message:error.message||'验证未通过，请重试。';
        if(rejected)input.setAttribute('aria-invalid','true');
        retry.textContent='进入小词窝　→';
        const active=root.document.activeElement;
        if(active===root.document.body || active===retry || rejected && active===input)
          (rejected?input:retry).focus({preventScroll:true});
      });
    });
    root.addEventListener('online', () => { schedule(getState(), true); reportPresence('online'); });
    root.addEventListener('offline', () => setStatus('offline', '离线中，等待同步'));
    for (const eventName of ['pointerdown', 'keydown', 'touchstart']) root.document.addEventListener(eventName, () => { lastInteractionAt = Date.now(); }, {passive: true});
    root.document.addEventListener('visibilitychange', () => {
      if (root.document.hidden && token() && ready) { reportPresence('away'); push(getState(), meta().revision || 0); }
      else { lastInteractionAt = Date.now(); reportPresence('online'); }
    });
    root.addEventListener('pagehide', () => reportPresence('offline'));
    clearInterval(presenceTimer); presenceTimer = root.setInterval(() => { if (!root.document.hidden) reportPresence('online'); }, 55_000);
  }

  root.LynnSync = {init, bootstrap,
    universe:(path,options={})=>api('/universe'+path,options), schedule, showSetup: openAfterWelcome, flush: () => push(getState(), meta().revision || 0, true), open, messages, reply, dailyRequest, companion, saveMood, openSurprise, submitRoomWish, uploadRoomPhoto, roomPhoto, roomPhotoNotes, postRoomPhotoNote, removeRoomPhoto, updateRoomPhotoLayout, updateRoomPhotoDate, updateRoomPhotoCaption, roomLive, kitchenMail, connected: () => !!token(), status: () => ({...status})};
})(typeof window !== 'undefined' ? window : globalThis);
