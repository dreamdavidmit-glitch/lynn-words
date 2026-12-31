(function () {
  'use strict';

  const ENDPOINT = 'https://lynn-words-sync.lynn-words-work.workers.dev';
  const TOKEN_KEY = 'lynn:careAdminToken';
  const app = document.getElementById('care-app');
  // Only the calendar is shared. Never invoke Lynn's rewards, music or dialogs.
  function decorateCare() {
    const winter = window.LynnChristmas?.info?.();
    const event = winter || window.LynnFestivals?.info?.();
    const slug = winter ? 'christmas' : event?.slug;
    const greeting = slug === 'birthday' ? '今天是 Lynn 的生日' : event ? event.salutation + '，David' : '';
    if (slug) document.body.dataset.careSeason = slug;
    else delete document.body.dataset.careSeason;
    const label = app.querySelector('.login-copy .paper-label');
    if (label) label.textContent = event?.label || '只给你看的私人入口';
    const heading = app.querySelector('.login-copy h1');
    if (heading) heading.textContent = greeting || '欢迎回来，David';
    const brand = app.querySelector('.care-header .brand small');
    if (brand) brand.textContent = event?.label || 'CARE · 关心面板';
    const copy = app.querySelector('.presence-copy');
    if (!copy) return;
    let note = copy.querySelector('.season-note');
    if (event) {
      if (!note) {
        note = document.createElement('div');
        note.className = 'season-note';
        copy.prepend(note);
      }
      note.textContent = greeting;
    } else note?.remove();
    const mascot = app.querySelector('.presence-friend img');
    if (mascot) {
      mascot.alt = event ? event.label + '的小紫怪' : '抱着单词本的小紫怪';
      const src = event?.mascot || 'mascot-room-3d-v1.webp';
      if (mascot.getAttribute('src') !== src) mascot.src = src;
    }
  }
  let midnight;
  function scheduleSeason() {
    clearTimeout(midnight);
    decorateCare();
    const dayMs = 86400000;
    midnight = setTimeout(scheduleSeason, dayMs - (Date.now() + 28800000) % dayMs + 100);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSeason(); });
  scheduleSeason();

  let overview = null;
  let busy = false;
  let error = '';
  let lastLoadedAt = 0;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const token = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; } };
  const setToken = value => { if(!value)document.querySelector('dialog[aria-label="词卡纠错"]')?.close();try { value ? sessionStorage.setItem(TOKEN_KEY, value) : sessionStorage.removeItem(TOKEN_KEY); } catch (_) {} };
  const pad = value => String(value).padStart(2, '0');
  const day = value => `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  const addDays = (key, amount) => { const value = new Date(`${key}T12:00:00`); value.setDate(value.getDate() + amount); return day(value); };
  // Match the day boundary used by the study calendar, including when travelling.
  const beijingDay = ms => new Date(ms + 28_800_000).toISOString().slice(0, 10);
  const today = () => beijingDay(Date.now());
  const percent = (correct, attempts) => attempts ? `${Math.round(correct / attempts * 100)}%` : '—';
  const formatDate = key => key ? new Date(`${key}T12:00:00`).toLocaleDateString('zh-CN', {month:'long', day:'numeric', weekday:'short'}) : '还没有记录';
  const friendlyTime = value => {
    if (!value) return '';
    const date = new Date(value), ms = date.getTime();
    if (!Number.isFinite(ms)) return '';
    const now = Date.now(), difference = now - ms, key = beijingDay(ms);
    const clock = {timeZone:'Asia/Shanghai', hour:'2-digit', minute:'2-digit', hourCycle:'h23'};
    if (key === beijingDay(now)) {
      if (difference < 60_000) return '刚刚';
      if (difference < 3_600_000) return `${Math.floor(difference / 60_000)} 分钟前`;
      return `今天 ${date.toLocaleTimeString('zh-CN', clock)}`;
    }
    if (key === beijingDay(now - 86_400_000)) return `昨天 ${date.toLocaleTimeString('zh-CN', clock)}`;
    return date.toLocaleString('zh-CN', {...clock, month:'numeric', day:'numeric'});
  };
  const emptyDay = key => ({date:key, activeMinutes:0, attempts:0, correct:0, wrong:0, newWords:0, remembered:0, rescueDone:0, studied:false});
  const getDay = key => overview?.days?.find(item => item.date === key) || emptyDay(key);
  const range = (end, count) => Array.from({length:count}, (_, index) => getDay(addDays(end, index - count + 1)));

  async function message(response) {
    try { return (await response.json()).error || `请求失败（${response.status}）`; }
    catch (_) { return `请求失败（${response.status}）`; }
  }

  async function login(password) {
    const response = await fetch(`${ENDPOINT}/care/session`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password})});
    if (!response.ok) throw Object.assign(new Error(await message(response)), {status:response.status});
    const result = await response.json();
    setToken(result.token);
    if (!token()) throw new Error('浏览器未能保存本次登录，请允许网站使用会话存储后重试。');
  }

  function connectionError(reason) {
    return ['TypeError','NetworkError','AbortError','TimeoutError'].includes(reason?.name);
  }

  // A late overview (including a 401) belongs to the session that requested it.
  let overviewRequest = 0;
  function leaveCare(notice = '') {
    ++overviewRequest;
    busy = false; overview = null; error = notice;
    setToken('');
    renderLogin();
  }

  async function load({silent = false} = {}) {
    const session = token();
    if (!session) {
      busy = false;
      return renderLogin();
    }
    preparePanels();
    const request = ++overviewRequest;
    const current = () => request === overviewRequest && session === token();
    busy = true; error = '';
    if (!silent) {
      if (!overview) renderDashboard();
      else app.querySelector('.care-header [data-action="refresh"]')?.setAttribute('aria-disabled','true');
    }
    try {
      const response = await fetch(`${ENDPOINT}/care/overview`, {headers:{Authorization:`Bearer ${session}`}, cache:'no-store'});
      if (!current()) return;
      if (response.status === 401) return leaveCare('验证已过期，请重新输入密码。');
      if (!response.ok) throw new Error(await message(response));
      const result = await response.json();
      if (!current()) return;
      overview = result;
      lastLoadedAt = Date.now();
    } catch (reason) {
      if (!current()) return;
      error = connectionError(reason) ? '暂时连不上服务，请检查网络后重试。' : reason.message || '暂时无法读取学习概况。';
    } finally {
      if (request === overviewRequest) busy = false;
    }
    renderDashboard();
  }

  function renderLogin() {
    app.innerHTML = `<main class="login-wrap"><section class="login-paper"><div class="login-brand"><div class="brand-mark">L</div><div><strong>Lynn的小词窝</strong><small>PRIVATE CARE · 关心面板</small></div></div><div class="login-copy"><span class="paper-label">只给你看的私人入口</span><h1>欢迎回来，David</h1><p>看看 Lynn 的学习进度，给她留句话。这里只显示统计，不展示具体答案。</p><form id="login-form"><label class="field">进入密码<input name="password" type="password" maxlength="128" autocomplete="current-password" enterkeyhint="go" aria-describedby="care-login-error" required autofocus></label>
          <button class="primary" type="submit">进入关心面板<span aria-hidden="true">→</span></button>
          <div class="gate-reply"><div class="error" id="care-login-error" role="alert">${escape(error)}</div><small class="privacy-note">首次进入由管理员设置密码。之后，请使用 Care 的独立密码。</small></div></form></div><div class="login-friend" aria-hidden="true"><nest-orbit tone="indigo"></nest-orbit></div></section></main>`;
    decorateCare();
  }

  function presenceView() {
    const presence = overview?.presence || {state:'offline', studying:false, lastSeenAt:''};
    if (presence.state === 'online' && presence.studying) return {kind:'online', eyebrow:'ONLINE NOW', title:'Lynn 正在背单词', note:'她正在小词窝里学习，先不打扰她。', time:'刚刚还在认真'};
    if (presence.state === 'online') return {kind:'online', eyebrow:'ONLINE NOW', title:'Lynn 正在小词窝', note:'她的小词窝正开着。', time:'现在在线'};
    const lastSeen = friendlyTime(presence.lastSeenAt);
    const time = lastSeen ? `上次在线 · ${lastSeen}` : '';
    if (presence.state === 'away') return {kind:'away', eyebrow:'JUST AWAY', title:'Lynn 刚刚离开', note:'她刚才还在小词窝里。', time};
    if (!lastSeen) return {kind:'offline', eyebrow:'LITTLE NEST', title:'等 Lynn 来小词窝', note:'她来学习时，这里会更新。', time};
    return {kind:'offline', eyebrow:'RESTING NOW', title:'Lynn 暂时离线', note:'留句话，她回来时就能看到。', time};
  }

  const sections = [['overview','概览'],['mood','心情'],['letters','留言'],['manage','管理']];
  const sectionIcons = {
    overview:'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M14 3h6v7h-6z M3 14h7v7H3z M14 14h6v7h-6z',
    mood:'M12 20.5C8 17.5 2.5 13 2.5 8.2A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.2c0 4.8-5.5 9.3-9.5 12.3Z',
    letters:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 7l9 6 9-6',
    manage:'M3 7h3m5 0h10M3 17h10m5 0h3 M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0 M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'
  };
  function careNavigation() {
    return '<div class="view-picker" role="group" aria-label="Care 分区">'+sections.map(([id,title])=>
      '<button type="button" data-view="'+id+'" aria-pressed="'+(id==='overview')+'"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="'+sectionIcons[id]+'"/></svg>'+title+'</button>'
    ).join('')+'</div>';
  }
  app.addEventListener('click', event => {
    if(event.target.closest('[data-care-letter]')){
      app.querySelector('.view-picker [data-view="letters"]')?.click();
      app.querySelector('.owner-chat-form textarea')?.focus({preventScroll:true});
      return;
    }
    const button=event.target.closest('.view-picker [data-view]');
    if(!button)return;
    const page=button.closest('.care-page');
    page.dataset.view=button.dataset.view;
    showSection(page);
    for(const other of button.parentElement.children)other.setAttribute('aria-pressed',String(other===button));
    window.scrollTo(0,0);
  });

  // The header and messages stay live. A slow management download must
  // never open a different section, or attach to the next login.
  let sectionId = 0, toolsReady = false;
  async function showSection(page) {
    const id = ++sectionId, view = page.dataset.view;
    const old = page.querySelector('[data-tools-status]');
    if (view !== 'manage') {
      old?.remove();
      if (view === 'mood' || view === 'letters') {
        window.dispatchEvent(new CustomEvent('lynn-care-' + view, {detail:{overview}}));
      }
      return;
    }
    if (!toolsReady) {
      const session = token();
      const note = old || document.createElement('section');
      note.className = 'paper-panel';
      note.dataset.toolsStatus = '';
      note.setAttribute('role','status');
      note.textContent = '正在打开管理工具…';
      if (!old) page.querySelector('.care-content').prepend(note);
      const ok = await window.LynnAssets.load('care-tools');
      if (id !== sectionId || !page.isConnected || !session || token() !== session) return;
      if (!ok) {
        const retry = document.createElement('button');
        retry.type = 'button'; retry.className = 'secondary'; retry.textContent = '重试';
        retry.onclick = () => showSection(page);
        note.replaceChildren('有些工具没能打开，检查网络后再试。 ', retry);
        return;
      }
      toolsReady = true; note.remove();
    }
    window.dispatchEvent(new CustomEvent('lynn-care-manage', {detail:{overview}}));
  }

  // WebKit can scroll the caret into view while the bottom of the note is still under the dock.
  function revealEntryField() {
    const field = document.activeElement;
    if (!field?.matches('#care-app .care-page[data-view=mood] .daily-care textarea, #care-app .care-word-goal .goal-controls input')) return;
    requestAnimationFrame(() => {
      if (field !== document.activeElement || !field.getClientRects().length) return;
      const dock = app.querySelector('.care-page > .view-picker');
      const dockTop = dock && getComputedStyle(dock).position === 'fixed' ? dock.getBoundingClientRect().top : Infinity;
      const viewport = window.visualViewport;
      if (viewport?.scale > 1.05) return;
      const top = viewport?.offsetTop || 0;
      const bottom = Math.min(dockTop, top + (viewport?.height || innerHeight));
      const rect = field.getBoundingClientRect();
      if (rect.bottom + 10 > bottom && rect.height + 20 <= bottom - top)
        window.scrollBy({top:Math.ceil(rect.bottom + 10 - bottom), behavior:'instant'});
    });
  }
  app.addEventListener('focusin', revealEntryField);
  window.visualViewport?.addEventListener('resize', revealEntryField);

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function updateGoalPreview(form) {
    const {count, scope} = form.elements;
    const left = count.valueAsNumber - Number(form.dataset.done);
    setText(form.querySelector('output'), scope.value === '恢复智能推荐' ? '取消固定目标，以后按学习情况推荐'
      : !count.validity.valid ? '请填写 5 到 200 之间的整数'
      : '按 '+count.value+' 个算，'+(left > 0 ? '今天还剩 '+left+' 个' : '今天已达标，已学进度保留'));
  }

  function mountWordGoal(target,done) {
    let form=app.querySelector('.care-word-goal');
    if(!form){
      form=document.createElement('form');
      form.className='care-word-goal';
      form.innerHTML=`<div><strong>四级新词目标</strong><p data-summary></p></div>
        <div class="goal-controls"><label>目标 <input aria-label="新词总数" name="count" type="number" min="5" max="200" step="1" inputmode="numeric" required> 个</label>

        <select aria-label="生效范围" name="scope"><option>仅今天</option><option>每天</option><option>恢复智能推荐</option></select>
        <button type="submit">发送目标卡</button></div>
        <div class="goal-steps"><button type="button" data-delta="-5">−5</button><button type="button" data-delta="5">＋5</button><button type="button" data-delta="10">＋10</button><button type="button" data-delta="35" data-extra>＋35</button></div>
        <output aria-live="polite"></output>
        <button type="button" data-restore hidden></button>
        <small role="status">通过留言发送给 Lynn，连网后自动更新。已学新词会保留。</small>`;
      app.querySelector('.care-portals').after(form);
      const reports=document.createElement('button');
      reports.type='button';reports.className='secondary review-reports';reports.textContent='词卡纠错 · 查看反馈';reports.setAttribute('aria-label',reports.textContent);
      reports.onclick=async()=>{
        if(reports.disabled)return;
        const session=token();
        reports.disabled=true;
        reports.setAttribute('aria-busy','true');
        const ok=await window.LynnAssets.load('care-feedback');
        reports.disabled=false;
        reports.removeAttribute('aria-busy');
        if(!reports.isConnected||!session||session!==token()||!reports.closest('[data-view="overview"]'))return;
        const status=reports.querySelector('small')||reports;
        if(!ok||!window.WordReport){
          status.textContent='反馈未打开，点此重试';
          return;
        }
        if(status!==reports)status.textContent='查看发音反馈';
        window.WordReport.manage(async(q,body)=>{
          if(!session||session!==token())throw Error();
          const res=await fetch(ENDPOINT+'/word-reports'+q,{method:body?'POST':'GET',cache:'no-store',
            headers:{Authorization:'Bearer '+session,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
          if(!res.ok||session!==token())throw Error();
          return res.json();
        });
      };
      form.after(reports);
      const count=form.elements.count,scope=form.elements.scope,info=form.querySelector('small'),submit=form.querySelector('[type=submit]');
      const restore=form.querySelector('[data-restore]');
      function edit(){
        form.dataset.edited='1';submit.disabled=false;
        const auto=scope.value==='恢复智能推荐';
        count.disabled=auto;
        form.querySelector('.goal-steps').hidden=auto;
        for(const button of form.querySelectorAll('[data-delta]'))button.disabled=auto;
        // Only a successful overview refresh can advance the draft to a new day.
        form.dataset.date=beijingDay(lastLoadedAt);
        updateGoalPreview(form);
        info.textContent='通过留言发送给 Lynn，连网后自动更新。';
      }
      form.oninput=edit;scope.onchange=edit;
      for(const button of form.querySelectorAll('[data-delta]'))button.onclick=()=>{
        count.value=Math.max(5,Math.min(200,(Number(count.value)||Number(form.dataset.target))+Number(button.dataset.delta)));edit();
      };
      restore.onclick=()=>{
        count.value=restore.dataset.previous;scope.value='仅今天';edit();count.focus();
        info.textContent='已填入上次的数量，点击发送后只改今天，不撤销每天的设置。';
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        if(submit.disabled||!token()||!form.reportValidity())return;
        const date=today();
        if (form.dataset.date !== date) {
          if (beijingDay(lastLoadedAt) !== date) info.textContent='已跨日，请先刷新面板，再核对目标。';
          else {
            form.dataset.date = date;
            info.textContent='已跨日，草稿已保留。核对后再点一次发送。';
          }
          return;
        }
        const auto=scope.value==='恢复智能推荐';
        const text='【小词窝·新词目标】'+date+' '+scope.value+(auto?'':' '+Number(count.value)+' 个');
        const previous=form.dataset.target;
        for(const el of form.querySelectorAll('button,select,input'))el.disabled=true;
        submit.disabled=true;
        let sent=false;
        try {
          const res=await fetch(ENDPOINT+'/care/messages',{method:'POST',headers:{Authorization:'Bearer '+token(),'Content-Type':'application/json'},body:JSON.stringify({body:text})});
          if(!res.ok)throw Error(await message(res));
          info.textContent='已发送，等待 Lynn 端同步。实际进度以同步后的数字为准。';
          sent=true;
          restore.dataset.previous=previous;restore.textContent='填回之前的 '+previous+' 个';restore.hidden=auto||previous===count.value;
          form.dataset.pending=auto?'auto':count.value;
          form.dataset.sent=String(Date.now());
          form.dataset.edited='';
        }catch(err){info.textContent='发送失败，请核对留言后重试。'+err.message;}
        finally{
          for(const el of form.querySelectorAll('button,select,input'))el.disabled=false;
          count.disabled=auto;submit.disabled=sent;
        }
      };
    }
    form.dataset.target=String(target);form.dataset.done=String(done);
    const currentDay=beijingDay(lastLoadedAt);
    if(form.dataset.date&&form.dataset.date!==currentDay&&!form.dataset.edited){
      form.querySelector('[type=submit]').disabled=false;
      form.dataset.pending='';form.elements.scope.value='仅今天';form.elements.count.disabled=false;
      form.querySelector('[data-restore]').hidden=true;form.querySelector('.goal-steps').hidden=false;
      form.querySelector('small').textContent='新的一天，目标以最新同步为准。';
      form.querySelector('output').textContent='';
    }
    if(form.dataset.pending&&!form.dataset.edited&&Date.parse(overview.updatedAt)>=Number(form.dataset.sent)){
      const auto=form.dataset.pending==='auto';
      if(auto?!overview.dailyPlan:form.dataset.pending===String(target)){
        form.querySelector('small').textContent=auto?'云端已恢复智能推荐':'云端目标已更新为 '+target+' 个';
        form.dataset.pending='';
      }
    }
    if(!form.dataset.edited&&!form.dataset.pending&&document.activeElement!==form.elements.count){
      form.elements.count.value=target;
      form.dataset.date=currentDay;
    }
    if (form.dataset.edited || form.dataset.pending) updateGoalPreview(form);
    else setText(form.querySelector('output'), '');
    setText(form.querySelector('[data-summary]'), '今天已学 '+done+' / '+target+' 个 · '+(done>=target?'已达标':'还剩 '+(target-done)+' 个'));
  }

  // Compare the actual rendered content, not just revision: time and presence change too.
  const renderedPage = new WeakMap();
  // Start panels alongside the session/overview, never on an idle lock.
  // A late response must not replace a newer login or a logged-out screen.
  let panelsReady = false, preparing;
  function preparePanels() {
    if (preparing || panelsReady) return;
    preparing = window.LynnAssets.enter().then(ok => {
      preparing = null;
      panelsReady = ok;
      if (token()) renderDashboard();
    });
  }
  function renderDashboard() {
    if (!panelsReady) {
      if (!token()) return;
      if (preparing && app.querySelector('#login-form')) return;
      app.innerHTML = preparing
        ? '<section class="loading-card"><p role="status">正在打开面板…</p></section>'
        : '<section class="loading-card"><p role="alert">面板没有加载完整，请检查网络后重试。</p><button class="secondary" data-action="refresh">重新加载面板</button> <button class="text-button" data-action="logout">退出</button></section>';
      return;
    }
    if (!overview) {
      const leavingLogin = !!app.querySelector('.login-wrap');
      app.innerHTML = `<section class="loading-card"><span class="pulse">●</span><p>${error ? escape(error) : '小紫怪正在翻找学习脚印…'}</p>${error ? '<button class="secondary" data-action="refresh">再试一次</button>' : ''}</section>`;
      // A short screen can be scrolled to the password box. Don't carry that offset into Care.
      if (leavingLogin) window.scrollTo({top:0, behavior:'instant'});
      return;
    }

    const key = today();
    const todayData = getDay(key);
    const week = range(key, 7);
    const weekAttempts = week.reduce((sum, item) => sum + item.attempts, 0);
    const weekMinutes = week.reduce((sum, item) => sum + item.activeMinutes, 0);
    const weekNew = week.reduce((sum, item) => sum + item.newWords, 0);
    const weekRemembered = week.reduce((sum, item) => sum + item.remembered, 0);
    const weekDays = week.filter(item => item.studied).length;
    const maxScore = Math.max(1, ...week.map(item => item.attempts + item.newWords * 2 + item.activeMinutes / 2));
    const activeDeck = overview.decks?.find(item => item.active) || overview.decks?.[0];
    const todayTarget = overview.dailyPlan?.date === key && overview.dailyPlan.target ? overview.dailyPlan.target : 15;
    const todayProgress = Math.min(100, Math.round(todayData.newWords / Math.max(1, todayTarget) * 100));
    const presence = presenceView();
    const warmLine = weekDays >= 5 ? '她这周来得很稳定。不是每一天都要很用力，愿意一次次回来就已经很好。' : weekDays >= 2 ? '这一周已经留下了好几枚脚印，每一次打开小词窝都算数。' : '这一周还很轻，小紫怪会在这里安静等她，不催促。';

    const pageHTML = `<div class="care-page" data-view="overview"><header class="care-header"><a class="brand" href="care.html"><span class="brand-mark">L</span><span><strong>Lynn的小词窝</strong><small>CARE · 关心面板</small></span></a><div class="header-actions"><button type="button" class="universe-room" data-universe="care" aria-label="小小宇宙" title="小小宇宙">✧ 小小宇宙</button><a class="text-button care-room-link" href="david-room.html${window.LynnFestivals?.previewQuery?.() || ''}" aria-label="3D 房间" title="3D 房间">3D 房间</a><span class="cloud-note">云端版本 ${overview.revision}</span><button class="round-button" data-action="refresh" aria-label="刷新数据" title="刷新数据" aria-disabled="${busy}">↻</button><button class="text-button" data-action="logout" aria-label="退出" title="退出">退出</button></div></header>${careNavigation()}${error ? `<div class="error page-error" role="alert">${escape(error)}</div>` : ''}<main class="care-content"><section class="presence-card ${presence.kind}"><div class="presence-copy"><span class="presence-kicker"><i></i>${presence.eyebrow}</span><h1>${presence.title}</h1><p>${presence.note}</p><div class="presence-actions"><span class="last-seen" title="北京时间">${presence.time}</span><button type="button" class="presence-write" data-care-letter>给 Lynn 留言<span aria-hidden="true">→</span></button></div></div><span class="speech" hidden>${presence.kind === 'online' ? '嘘，她正在认真。' : presence.kind === 'away' ? '刚刚还在这里。' : '等她下次回来。'}</span><div class="today-ring"><svg viewBox="0 0 140 140" role="img" aria-label="今日新词目标完成 ${todayProgress}%"><defs><linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#76549d"/><stop offset=".58" stop-color="#a77aca"/><stop offset="1" stop-color="#e78bab"/></linearGradient></defs><circle class="ring-track" cx="70" cy="70" r="56" pathLength="100"/><circle class="ring-progress" cx="70" cy="70" r="56" pathLength="100" style="--offset:${100 - todayProgress}"/></svg><div class="ring-copy"><small>今日新词</small><strong>${todayData.newWords}<span> / ${todayTarget}</span></strong><em>${todayProgress}%</em></div><span class="ring-note">做到这里就可以休息</span></div></section><div class="care-portals"><world-portals destination="care"><span class="presence-friend" aria-hidden="true"><img src="mascot-room-3d-v1.webp" alt="抱着单词本的小紫怪"></span></world-portals></div><section class="today-strip"><article><span>今天学习</span><strong>${todayData.activeMinutes}<small>分钟</small></strong><em>${todayData.studied ? '认真出现过就算数' : '今天还没有新记录'}</em></article><article><span>完成练习</span><strong>${todayData.attempts}<small>次</small></strong><em>正确率 ${percent(todayData.correct, todayData.attempts)}</em></article><article><span>真正记住</span><strong>${todayData.remembered}<small>个</small></strong><em>经过复习验证的词</em></article><article><span>本周出现</span><strong>${weekDays}<small>天</small></strong><em>没有排名，只有脚印</em></article></section><div class="dashboard-grid"><section class="paper-panel week-panel"><div class="panel-heading"><div><span>THIS WEEK</span><h2>这一周的节奏</h2></div><strong>${weekMinutes}<small> 分钟</small></strong></div><div class="week-chart">${week.map(item => { const score = item.attempts + item.newWords * 2 + item.activeMinutes / 2; const height = Math.max(item.studied ? 10 : 3, Math.round(score / maxScore * 100)); return `<article class="day-column ${item.date === key ? 'today' : ''} ${item.studied ? 'studied' : 'rest'}"><div class="day-bar"><i style="height:${height}%"></i>${item.studied ? '<b>✦</b>' : ''}</div><strong>${new Date(`${item.date}T12:00:00`).toLocaleDateString('zh-CN', {weekday:'short'})}</strong><small>${item.attempts ? `${item.attempts}题` : '休息'}</small></article>`; }).join('')}</div><p class="warm-line">${warmLine}</p></section><section class="paper-panel book-panel"><span class="panel-label">CURRENT BOOK</span><h2>${activeDeck ? escape(activeDeck.title) : '还没有词本'}</h2>${activeDeck ? `<div class="book-progress"><div><i style="width:${activeDeck.words ? Math.min(100, activeDeck.seen / activeDeck.words * 100) : 0}%"></i></div><span>${activeDeck.seen} / ${activeDeck.words}</span></div><div class="book-numbers"><p><strong>${overview.totals.seen}</strong><span>见过的词</span></p><p><strong>${overview.totals.remembered}</strong><span>真正记住</span></p></div>` : '<p class="empty-copy">云端还没有词本记录。</p>'}<div class="week-note"><strong>本周小结</strong><p>新认识 ${weekNew} 个词，完成 ${weekAttempts} 次练习，记住 ${weekRemembered} 个。</p></div></section><section class="paper-panel footprints-panel"><div class="panel-heading"><div><span>LITTLE FOOTPRINTS</span><h2>最近七天的脚印</h2></div><small>空白不是失败，只是休息。</small></div><div class="footprint-list">${[...week].reverse().map(item => `<article><time><strong>${formatDate(item.date)}</strong><small>${item.date}</small></time><div class="footprint-line"><i class="${item.studied ? 'active' : ''}"></i><span></span></div><div class="footprint-detail">${item.studied ? `<strong>${item.activeMinutes} 分钟</strong><span>${item.attempts} 次练习 · ${item.newWords} 个新词${item.rescueDone ? ` · 急救 ${item.rescueDone} 个` : ''}</span>` : '<strong>好好休息</strong><span>这一天安静留白</span>'}</div></article>`).join('')}</div></section></div><footer><span>💜</span><p>这里只收好学习时间和数量，不记录位置、设备，也不展示具体答案。</p><small>最后刷新 ${friendlyTime(overview.updatedAt) || '暂无时间记录'}</small></footer></main></div>`;
    const separate = !!(overview.studyTracks?.cet4 && overview.studyTracks?.listening);
    let page = app.querySelector('.care-page');
    let rings = page?.querySelector('.dual-study-rings');
    if (!page) {
      app.innerHTML = pageHTML;
      page = app.querySelector('.care-page');
    } else if (renderedPage.get(page) !== pageHTML || separate !== !!rings) {
      const next = document.createElement('template');
      next.innerHTML = pageHTML;
      const fresh = selector => next.content.querySelector(selector);
      for (const selector of ['.cloud-note','.care-content > footer small','.presence-card .last-seen']) {
        setText(page.querySelector(selector), fresh(selector).textContent);
      }

      // Leave the write action, live drafts and unchanged selections in place.
      const card = page.querySelector('.presence-card');
      const classes = fresh('.presence-card').className + (separate ? ' presence-separated-rings' : '');
      if (card.className !== classes) card.className = classes;
      if (!separate && !card.querySelector('.today-ring')) card.append(fresh('.today-ring'));
      // The summary, seven chart columns and seven footprints have fixed slots.
      for (const selector of ['.presence-kicker','.presence-copy h1','.presence-copy p',
        '.presence-card .speech','.today-ring','.today-strip > article','.week-panel .panel-heading > strong',
        '.week-chart > article','.week-panel .warm-line','.book-panel','.footprint-list > article']) {
        const replacements = next.content.querySelectorAll(selector);
        page.querySelectorAll(selector).forEach((current, index) => {
          const replacement = replacements[index];
          if (replacement && !current.isEqualNode(replacement)) current.replaceWith(replacement);
        });
      }
      const notice = fresh('.page-error'), previous = page.querySelector('.page-error');
      if (!notice) previous?.remove();
      else if (!previous) page.querySelector('.care-header').after(notice);
      else setText(previous, notice.textContent);
    }
    renderedPage.set(page, pageHTML);
    page.querySelector('.care-header [data-action="refresh"]').setAttribute('aria-disabled', String(busy));
    decorateCare();

    // Listening can change without a new overview revision. Update each meter independently.
    if (!separate) rings?.remove();
    else {
      if (!rings) {
        const presenceCard = page.querySelector('.presence-card');
        presenceCard.querySelector('.today-ring')?.remove();
        presenceCard.classList.add('presence-separated-rings');
        rings = document.createElement('section');
        rings.className = 'dual-study-rings';
        rings.setAttribute('aria-label','Lynn 的学习进度');
        presenceCard.after(rings);
      }
      for (const [key,name] of [['listening','听力'],['cet4','四级单词']]) {
        const tracked=overview.studyTracks[key];
        const done=Math.max(0,Math.trunc(Number(tracked.done)||0)),total=Math.max(0,Math.trunc(Number(tracked.total)||0));
        const percent=total?Math.min(100,Math.round(done*100/total)):0;
        let article = rings.querySelector('[data-track="'+key+'"]');
        if (!article) {
          article=document.createElement('article');
          article.className='port-ring';
          article.dataset.track=key;
          article.innerHTML='<span class="track-meter" aria-hidden="true"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17"/><circle cx="22" cy="22" r="17" pathLength="100"/></svg><span></span></span><div><h3></h3><b></b><small></small></div>';
          article.querySelector('h3').textContent=name;
          rings.append(article);
        }
        const arc = article.querySelector('circle:last-child');
        if (arc.getAttribute('stroke-dasharray') !== percent+' 100') arc.setAttribute('stroke-dasharray',percent+' 100');
        setText(article.querySelector('.track-meter span'), total?percent+'%':'—');
        setText(article.querySelector('b'), done+' / '+total);
        setText(article.querySelector('small'), tracked.label||'学习进度');
      }
    }
    const track=overview.studyTracks?.cet4;
    mountWordGoal(track?.total||todayTarget,track?.done??todayData.newWords);
    mountAIDrafts();
    window.dispatchEvent(new CustomEvent('lynn-care-rendered', {detail:{overview}}));
    if (page.dataset.view === 'manage' && toolsReady) showSection(page);
    else if (page.dataset.view === 'letters') showSection(page);
  }

  function mountAIDrafts() {
    if (app.querySelector('#ai-draft-inbox')) return;
    const section = document.createElement('details');
    section.className = 'care-card';
    section.id = 'ai-draft-inbox';
    const heading = document.createElement('summary');
    heading.textContent = 'GPT 私人草稿';
    const status = document.createElement('p');
    status.setAttribute('role','status');
    const list = document.createElement('div');
    section.append(heading,status,list);
    app.append(section);
    section.addEventListener('toggle', async () => {
      list.replaceChildren();
      if (!section.open) return;
      const session = token();
      if (!session) { status.textContent = '请先登录 Care。'; return; }
      status.textContent = '正在读取草稿…';
      try {
        const res = await fetch(ENDPOINT+'/care/ai-drafts',{headers:{Authorization:'Bearer '+session},cache:'no-store'});
        if (res.status === 401) throw new Error('登录已过期，请重新登录 Care。');
        if (!res.ok) throw new Error('草稿暂时不可用。');
        const {drafts} = await res.json();
        if (!section.isConnected || !section.open || token() !== session) return;
        status.textContent = drafts.length ? '只有 Care 登录后可见，不会发给 Lynn。' : '最近七天没有草稿。';
        const format = new Intl.DateTimeFormat('zh-CN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Shanghai'});
        for (const draft of drafts) {
          const card = document.createElement('article');
          const title = document.createElement('h3');
          title.textContent = ({mood:'心情',letter:'留言',note:'笔记'}[draft.kind] || '草稿') + ' · ' + format.format(draft.createdAt);
          const body = document.createElement('textarea');
          body.readOnly = true;
          body.rows = 5;
          body.setAttribute('aria-label','草稿正文');
          body.value = draft.text;
          const copy = document.createElement('button');
          copy.type = 'button';
          copy.textContent = '复制草稿';
          copy.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(body.value); copy.textContent = '已复制'; }
            catch { body.focus(); body.select(); copy.textContent = '已选中，请手动复制'; }
          });
          card.append(title,body,copy);
          const draftDay=new Date(draft.createdAt+28800000).toISOString().slice(0,10);
          if (draft.kind === 'mood' && draftDay === today()) {
            const use=document.createElement('button');
            use.type='button';
            use.textContent='填入今天的心情（不发布）';
            use.addEventListener('click', () => {
              if (!section.isConnected || token() !== session) return;
              if (draftDay !== today()) { status.textContent = '已过北京时间午夜，请重新读取今天的草稿。'; return; }
              const detail={day:draftDay, text:body.value, accepted:false};
              window.dispatchEvent(new CustomEvent('lynn-use-mood-draft',{detail}));
              status.textContent=detail.accepted ? '已填入编辑框，尚未分享。' : '先展开今日心情并保留现有编辑，再重试；也可直接复制。';
            });
            card.append(use);
          }
          list.append(card);
        }
      } catch (e) { if (section.isConnected && section.open) status.textContent = e.message; }
    });
  }

  function keepLoginVisible() {
    const form = document.getElementById('login-form'), view = window.visualViewport;
    if (!form?.contains(document.activeElement) || (view && view.scale > 1.05)) return;
    const bounds = form.getBoundingClientRect(), top = view?.offsetTop || 0;
    const bottom = top + (view?.height || innerHeight) - 10;
    const first = form.elements.password.getBoundingClientRect().top;
    const end = bounds.bottom - first < bottom - top - 8 ? bounds.bottom : form.querySelector('button').getBoundingClientRect().bottom;
    if (end > bottom && end - first < bottom - top - 8) window.scrollBy({top:end-bottom,behavior:'instant'});
  }
  window.visualViewport?.addEventListener('resize',keepLoginVisible);
  app.addEventListener('focusin',event => {
    if (event.target.form?.id === 'login-form') requestAnimationFrame(keepLoginVisible);
  });
  app.addEventListener('input',event => {
    if (event.target.form?.id !== 'login-form') return;
    event.target.removeAttribute('aria-invalid');
    event.target.form.querySelector('[role=alert]').textContent = '';
  });

  app.addEventListener('submit', async event => {
    if (event.target.id !== 'login-form') return;
    event.preventDefault();
    if (busy) return;
    const form = event.target, field = form.elements.password, button = form.querySelector('button');
    const label = button.firstChild.nodeValue, feedback = form.querySelector('[role=alert]');
    busy = true; error = ''; feedback.textContent = '';
    field.removeAttribute('aria-invalid');
    field.readOnly = button.disabled = true;
    form.setAttribute('aria-busy','true');
    button.firstChild.nodeValue = '正在验证…';
    try {
      preparePanels();
      await login(field.value);
      if (!panelsReady) button.firstChild.nodeValue = '正在打开面板…';
      field.value = '';
      overview = null;
      await load();
    } catch (reason) {
      busy = false;
      if (!form.isConnected) return;
      field.readOnly = button.disabled = false;
      button.firstChild.nodeValue = label;
      form.removeAttribute('aria-busy');
      const rejected = reason.status === 401 || reason.status === 403;
      if (rejected) {
        field.value = '';
        field.setAttribute('aria-invalid','true');
      }
      // A network interruption is not a bad password. Keep the native field
      // in place for a retry, without persisting or copying its contents.
      feedback.textContent = connectionError(reason) ? '连接中断，请检查网络后重试。' : reason.message || '验证失败，请重试。';
      if (document.activeElement === document.body || form.contains(document.activeElement)) {
        (rejected ? field : button).focus({preventScroll:true});
        keepLoginVisible();
      }
    }
  });

  app.addEventListener('click', event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'refresh' && !busy) load();
    else if (action === 'logout') {
      try { for (const name of ['owner','schedule','surprise']) window.LynnLetters?.clear(name); }
      finally { leaveCare(); }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !busy && token() && Date.now() - lastLoadedAt > 30_000) load({silent:true});
  });
  setInterval(() => { if (!document.hidden && token() && !busy) load({silent:true}); }, 45_000);

  if (!window.LynnAssets) {
    const wait = app.querySelector('.entry-wait');
    wait.classList.add('failed');
    wait.querySelector('[role=status]').textContent='入口没有加载完整，请检查网络后重试。';
    return;
  }
  token() ? load() : renderLogin();
})();
