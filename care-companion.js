(function(){'use strict';
const ENDPOINT='https://lynn-words-sync.lynn-words-work.workers.dev',TOKEN_KEY='lynn:careAdminToken';let overview=null,scheduled=[],surprises=[],loading=false,error='';
const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const token=()=>{try{return sessionStorage.getItem(TOKEN_KEY)||''}catch(_){return''}};const moodNames={exhausted:'超级累',tired:'有点累',low:'心情低落',okay:'还可以',good:'状态很好',excited:'超开心'},moodIcons={exhausted:'😴',tired:'🌙',low:'🌧️',okay:'☁️',good:'✨',excited:'🌈'};
async function api(path,options={}){const headers=new Headers(options.headers||{});if(token())headers.set('Authorization',`Bearer ${token()}`);const response=await fetch(ENDPOINT+path,{...options,headers,cache:'no-store'});if(!response.ok){let message=`请求失败（${response.status}）`;try{message=(await response.json()).error||message}catch(_){}throw Error(message)}return response.json()}
const time=value=>new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const localInput=(hours=1)=>new Date(Date.now()+hours*3600_000-new Date().getTimezoneOffset()*60_000).toISOString().slice(0,16);
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60_000).toISOString().slice(0,10);
function panelHTML(){const active=!!overview?.companion?.active,mood=overview?.mood,milestones=overview?.milestones||[],pending=scheduled.filter(x=>!x.deliveredAt).sort((a,b)=>a.scheduledFor.localeCompare(b.scheduledFor)),waiting=surprises.filter(x=>!x.openedAt).sort((a,b)=>a.unlockDate.localeCompare(b.unlockDate));return `<section class="paper-panel care-companion-panel"><div class="panel-heading companion-admin-heading"><div><span>GENTLE COMPANY</span><h2>陪伴、心情与小惊喜</h2></div><button class="companion-toggle ${active?'active':''}" data-companion-admin="toggle" data-active="${active?'0':'1'}" ${loading?'disabled':''}><i></i>${active?'正在陪她':'我在陪你'}</button></div><div class="site-warning" role="status" hidden></div><div class="care-companion-summary"><article class="care-mood"><span>LYNN TODAY</span>${mood?`<div><i>${moodIcons[mood.feeling||mood.level]}</i><h3>${moodNames[mood.feeling||mood.level]}</h3></div><p>${E(mood.note||'她只选择了心情，没有留下文字。')}</p><small>${E(mood.date)} · ${time(mood.createdAt)}</small>`:'<h3>今天还没有写下心情</h3><p>她写下后会安静地同步到这里。</p>'}</article><article class="care-milestones"><span>MEMORY BOOK</span><h3>${milestones.length} 个纪念时刻</h3>${milestones.length?`<p>最近一条：${E(milestones[0].title)}</p><small>${time(milestones[0].achievedAt)}</small>`:'<p>第一条纪念还在路上。</p>'}</article></div><div class="care-tools-grid"><section><div class="care-tool-title"><div><span>SCHEDULED NOTES</span><h3>定时投递留言</h3></div><b>${pending.length} 封等待中</b></div><form data-companion-form="schedule" class="care-soft-form"><textarea name="body" rows="3" placeholder="例如：早安，今天也慢慢来。" required></textarea><label>投递时间<input name="scheduledFor" type="datetime-local" value="${localInput()}" required></label><button type="submit" ${loading?'disabled':''}>安排投递</button></form><div class="care-mini-list">${pending.length?pending.slice(0,6).map(item=>`<article><div><strong>${E(item.body)}</strong><small>${time(item.scheduledFor)} 自动进入信箱</small></div><button data-companion-admin="delete-scheduled" data-id="${item.id}">取消</button></article>`).join(''):'<p>还没有等待投递的留言。</p>'}</div></section><section class="post-office"><div class="care-tool-title"><div><span>ONE WORD · ONE LETTER</span><h3>一词一信</h3></div><b>${waiting.length} 封等待中</b></div>
  <form data-companion-form="surprise" class="care-soft-form">
    ${window.LynnPost?.formFields() || '<label>写给 Lynn<textarea name="body" rows="3" required></textarea></label><label>小礼物<select name="gift"><option>💜</option><option>🎁</option><option>🍎</option><option>🌷</option><option>⭐</option><option>🧋</option></select></label>'}
    <label class="post-day">生效日期<input name="unlockDate" type="date" value="${today()}" required></label>
    <div class="post-buttons">
      ${window.LynnPost?'<button type="button" data-preview-letter aria-haspopup="dialog">预览信笺</button>':''}
      <button type="submit" ${loading?'disabled':''}>藏进小词窝</button>
    </div>
    <output data-post-status role="status"></output>
  </form><div class="care-mini-list">${waiting.length?waiting.slice(0,6).map(item=>`<article><div><strong>${E(item.gift)} ${E(item.body)}</strong><small>${E(item.unlockDate)} · 完成当天目标后解锁</small></div><button data-companion-admin="delete-surprise" data-id="${item.id}">移除</button></article>`).join(''):'<p>还没有等待解锁的惊喜信。</p>'}</div></section></div></section>`}
let loaded = false;
let refreshFurniture;
let fetching = false;
let generation = 0;

function inject() {
  const content = document.querySelector('.care-content');
  const target = content?.querySelector('.owner-chat-panel,.sites-panel,.dashboard-grid');
  if (!target || !overview) return;
  const template = document.createElement('template');
  template.innerHTML = panelHTML();
  const next = template.content.firstElementChild;
  let panel = content.querySelector('.care-companion-panel');
  if (!panel) {
    target.before(next);
    panel = next;
    for (const form of panel.querySelectorAll('form')) LynnLetters.mount(form, form.dataset.companionForm);
    const composer=panel.querySelector('[data-companion-form="surprise"]');
    window.LynnPost?.mount(composer);
    composer.addEventListener('input',()=>{composer.querySelector('[data-post-status]').textContent='';});
  } else {
    for (const selector of ['.companion-admin-heading','.care-companion-summary','.care-tool-title','.care-mini-list']) {
      const fresh = next.querySelectorAll(selector);
      panel.querySelectorAll(selector).forEach((node,i) => {
        if (node.outerHTML !== fresh[i].outerHTML) node.replaceWith(fresh[i]);
      });
    }
  }
  const heading=content.querySelector('.owner-chat-heading');
  if (heading && !heading.querySelector('[data-write-surprise]')) {
    const shortcut=document.createElement('button');
    shortcut.type='button';shortcut.dataset.writeSurprise='';
    shortcut.textContent='写惊喜信 ↘';
    shortcut.onclick=()=>{
      const form=panel.querySelector('[data-companion-form="surprise"]');
      form.elements.gift.focus({preventScroll:true});
      form.closest('.post-office').scrollIntoView({block:'start',behavior:'instant'});
    };
    heading.appendChild(shortcut);
  }
  const status = panel.querySelector('.site-warning');
  status.textContent = error; status.hidden = !error;
  for (const button of panel.querySelectorAll('form button')) button.disabled = loading;
}

async function readLists() {
  const id = ++generation;
  const [notes,letters] = await Promise.all([api('/care/scheduled'),api('/care/surprises')]);
  if (id !== generation) return;
  scheduled = notes.messages || []; surprises = letters.letters || []; loaded = true;
}

async function load() {
  if (!token() || loading || fetching) return;
  fetching = true;
  try { await readLists(); }
  catch (reason) { error = reason.message || '暂时读不到陪伴设置。'; }
  finally { fetching = false; inject(); }
}

let activeLogin = '';
window.addEventListener('lynn-care-letters', event => {
  const session = token();
  if (!session) return;
  if (activeLogin !== session) {
    activeLogin = session;
    ++generation;
    scheduled = []; surprises = []; loaded = false; error = '';
  }
  overview = event.detail?.overview || null;
  inject();
  if (!loaded || scheduled.some(note => !note.deliveredAt && Date.parse(note.scheduledFor) <= Date.now())) load();
});

window.addEventListener('lynn-care-manage', () => {
  const main = document.querySelector('.care-content');
  if (main && !main.querySelector('.wish-admin')) {
    const panel = document.createElement('section');
    panel.className = 'paper-panel wish-admin';
    main.querySelector('.dashboard-grid').before(panel);
    refreshFurniture = window.LynnCareFurniture?.mount(panel,api);
  } else if (!main?.querySelector('.wish-admin :focus')) refreshFurniture?.();
});

async function update(action) {
  loading = true; error = ''; generation++; inject();
  try { await action(); await readLists(); }
  catch (reason) { error = reason.message || '暂时无法更新，请稍后再试。'; }
  finally { loading = false; inject(); }
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-companion-admin]');
  if (!button || loading) return;
  await update(async () => {
    const action = button.dataset.companionAdmin;
    if (action === 'toggle') {
      const result = await api('/care/companion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({active:button.dataset.active==='1',minutes:45})});
      overview.companion = result.companion;
    } else if (action === 'delete-scheduled') await api(`/care/scheduled/${button.dataset.id}`,{method:'DELETE'});
    else if (action === 'delete-surprise') await api(`/care/surprises/${button.dataset.id}`,{method:'DELETE'});
  });
});

document.addEventListener('submit', async event => {
  const form = event.target.closest('[data-companion-form]');
  if (!form) return;
  event.preventDefault();
  if (loading) return;
  const kind = form.dataset.companionForm;
  const receipt=form.querySelector('[data-post-status]');
  if (kind==='surprise' && window.LynnPost && !LynnPost.validate(form)) return;
  const fields = Object.fromEntries(new FormData(form));
  if(receipt)receipt.textContent='正在寄信…';
  let sent=false;
  const submittedDraft = LynnLetters.read(kind);
  await update(async () => {
    const schedule = kind === 'schedule';
    const body = schedule ? {body:fields.body,scheduledFor:new Date(fields.scheduledFor).toISOString()} :
      (window.LynnPost?.address(fields) || fields);
    await api(schedule ? '/care/scheduled' : '/care/surprises',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    sent=true;
    // Keep anything the writer started changing during the request.
    if (Object.entries(fields).every(([name,value]) => form.elements.namedItem(name).value === value)) {
      form.reset();
      if (schedule) form.elements.scheduledFor.value = localInput();
      else form.elements.unlockDate.value = today();
      LynnLetters.clear(kind, submittedDraft);
    }
  });
  if(receipt && form.isConnected) {
    receipt.textContent=sent ? (error?'信已寄出，列表稍后再刷新。':'已藏好。'+fields.unlockDate+' 起，Lynn 达标后可以拆信。')
      : '还没确认寄出，草稿保留在这里。请先核对等待列表再重试。';
  }
});
})();
