(async function(){'use strict';
const A=document.getElementById('app');
function entryError(message){
  const wait=A.querySelector('.entry-wait');
  if(!wait){ A.textContent=message; return; }
  wait.classList.add('failed');
  wait.querySelector('[role=status]').textContent=message;
}
// Do not fall through to the local study view if a required script was interrupted.
if(!window.PublicModel || !window.StudyWeek || !window.LynnData || !window.LynnSync || !window.LynnAssets){
  entryError('入口没有加载完整，请检查网络后重试。');
  return;
}
const M=window.PublicModel;
let state,route='home',draft=null,editId=null,page=0,busy=false,controller,file,error='',saving=Promise.resolve(),partyDone=false,pokes=0,cheer='',logoTaps=0,logoTimer=0,mood='',advanceTimer=0,activeSince=Date.now(),questionKey='',questionStartedAt=Date.now(),installPrompt=null;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=(text,action,attrs='',kind='')=>`<button type="button" class="btn ${kind}" data-action="${action}" ${attrs}>${text}</button>`;
const pick=list=>list[Math.floor(Math.random()*list.length)];
const deck=()=>state.decks.find(d=>d.id===state.activeDeckId),word=(d,id)=>d.words.find(w=>w.id===id);
const nice=m=>String(m||'').replace(/\[[^\]]{1,6}\]\s*/g,'').replace(/\s*；\s*/g,'；').replace(/^；+|；+$/g,'').trim();
const short=m=>nice(m).split('；').filter(Boolean).slice(0,2).join('；');
const POS=/^((?:vt|vi|v|n|a|adj|adv|ad|prep|conj|pron|num|int|interj|art|aux|abbr|pl|phr)\.(?:\s*(?:&|\/)\s*(?:vt|vi|v|n|a|adj|adv|ad)\.)*)\s*/i;
function meaningHTML(m){let parts=nice(m).split('；').filter(Boolean);return `<div class="meaning-lines">${parts.map(p=>{let x=p.match(POS);return `<p>${x?`<span class="pos">${E(x[1])}</span>`:''}${E(x?p.slice(x[0].length):p)}</p>`;}).join('')}</div>`;}
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const local={get(k){try{return localStorage.getItem('lynn:'+k);}catch(_){return null;}},set(k,v){try{localStorage.setItem('lynn:'+k,String(v));}catch(_){}}};
function why(err){let m=String(err?.message||err||'');return /Failed to fetch|NetworkError|Load failed|network error/i.test(m)?'网络开小差了，有个文件没读到。检查一下网络，刷新再试试～':m||'出了点小问题，刷新一下试试～';}
function toast(t){let el=document.getElementById('toast');el.textContent=t;el.className='show';clearTimeout(toast.t);toast.t=setTimeout(()=>el.className='',4200);}
let retryBuiltin=false;
let committed=null, failedSave=null, failedReplacement=null, replacing=false, saveSequence=0;
const saveNotice=document.createElement('section');
saveNotice.className='panel notice';saveNotice.hidden=true;
saveNotice.setAttribute('aria-label','本机保存');
const saveMessage=document.createElement('p');saveMessage.setAttribute('role','status');
const saveButtons=document.createElement('div');saveButtons.className='tip-actions';
saveNotice.append(saveMessage,saveButtons);A.before(saveNotice);
function saveFeedback(){
  saveNotice.hidden=!failedSave&&!failedReplacement;
  saveMessage.textContent=[failedSave?.message,failedReplacement&&('恢复内容还留在当前页面。'+failedReplacement.error.message)].filter(Boolean).join(' ');
  saveButtons.replaceChildren();
  function button(label,run,disabled=false){
    const b=document.createElement('button');b.type='button';b.className='btn secondary compact';b.textContent=label;b.disabled=disabled||replacing;
    b.onclick=async()=>{try{await run();}catch(e){toast(why(e));}};saveButtons.append(b);
  }
  if(failedSave){
    button('重试保存',async()=>{if(await save())toast('本机进度已保存 ✓');},failedSave.code==='storage-conflict');
    button('导出备份',()=>saveFile(`Lynn-词本备份-${M.day()}.json`,M.exportBackup(state),'application/json'));
  }
  if(failedReplacement){
    const pending=failedReplacement;
    button('重试保存恢复内容',async()=>{
      if(JSON.stringify(state)!==pending.base||failedSave){
        toast('本页进度已变化，请先导出恢复内容，再决定是否重新导入。');return;
      }
      if(pending.retry)await pending.retry();
      else if(pending.upload)await replaceLocal(pending.next,pending);
      else window.LynnSync?.open();
    },pending.error.code==='storage-conflict');
    button('导出待恢复备份',()=>saveFile(`Lynn-待恢复词本-${M.day()}.json`,M.exportBackup(pending.next),'application/json'));
    button('取消这次恢复',()=>{failedReplacement=null;saveFeedback();});
  }
}
// Together is registered when the study desk is requested, not at lock time.
function connectDuo(){
  if(!window.Duo)return;
  Duo.forecast=()=>({words:deck()?.progress||{},title:'当前词本',days:Array.from({length:7},(_,i)=>M.addDays(M.day(),i))});
  Duo.onCurve=()=>{if(route!=='study')render();};
  Duo.saveWord=async({word,meaning})=>{
    const next=M.validate(state),tag='private:duo-v1';
    let d=next.decks.find(d=>d.sourceName===tag);
    const row={word,meaning};
    if(d){
      if(d.words.some(w=>w.word.trim().toLowerCase()===word.trim().toLowerCase()))return '已经在「两个人的词」里。';
      // Append rather than replace: the deck may contain an unfinished session.
      d.words.push(M.createDeck(d.title,[row]).words[0]);d.updatedAt=Date.now();
    }else{
      d=M.createDeck('两个人的词',[row]);d.sourceName=tag;next.decks.push(d);
      if(!next.activeDeckId)next.activeDeckId=d.id;
    }
    await replaceLocal(next,{upload:true});return '已加入「两个人的词」，原来的练习保留。';
  };
}
function save(){
  if(replacing)return Promise.resolve(null);
  const attempt=++saveSequence;
  saving=saving.then(async()=>{
    try{
      if(state.wordGoal?.daily&&state.wordGoal.date!==M.beijingDay(Date.now())){
        state.dailyPlan={date:M.beijingDay(Date.now()),mode:'custom',target:state.wordGoal.daily};
      }
      const snapshot=await M.save(state);
      committed=snapshot;
      if(attempt===saveSequence&&failedSave){failedSave=null;saveFeedback();}
      window.LynnSync?.schedule(snapshot);
      return snapshot;
    }catch(e){if(attempt===saveSequence){failedSave=e;saveFeedback();toast(why(e));}return null;}
  });
  return saving;
}
async function replaceLocal(next,{upload=false,retry,success}={}){
  if(replacing)throw new Error('正在保存另一份记录，请稍候再试。');
  const candidate=M.validate(next);
  const wasInert=A.inert;
  replacing=true;A.inert=true;clearAdvance();
  const base=JSON.stringify(state);
  try{
    await saving;
    if(failedSave)throw new Error('请先重试保存当前学习进度，再恢复另一份记录。');
    const snapshot=await M.save(candidate);
    committed=snapshot;state=M.validate(snapshot);failedReplacement=null;
  }catch(e){failedReplacement={next:candidate,base,upload,retry,success,error:e};throw e;}
  finally{replacing=false;A.inert=wasInert;saveFeedback();}
  if(upload)window.LynnSync?.schedule(committed);
  if(success)success();
  // The initial sync is followed by the first home render, not a second mount.
  if(renderedDay)render();
  return committed;
}
function visible(){let d=deck(),s=d?.session;if(route==='study'&&s){if(s.phase==='learn'&&s.revealed||s.phase==='quiz'&&s.selected!==null)M.see(d,s.ids[s.index],state.settings);if(s.phase==='repair')s.wrongIds.forEach(id=>M.see(d,id,state.settings));}}
window.addEventListener('lynn-goal-cards',async ({detail})=>{
  if(!state||replacing||!M.applyGoalCards(state,detail))return;
  if(!await save())return;
  if(route==='home')render();
  toast(state.wordGoal.today?'新词目标已更新为 '+state.wordGoal.today+' 个，已学进度保留':'已恢复智能推荐，已学进度保留');
});
function previewGoal(f){
  const value=f.elements.count.valueAsNumber,done=Number(f.dataset.done),left=Math.max(0,value-done);
  f.querySelector('output').textContent=f.elements.count.validity.valid
    ? '已学 '+done+' 个 · '+(left?'还要学 '+left+' 个，约 '+Math.ceil(left/state.settings.batchSize)+' 组':'今天已达标，进度都会保留')
    : '请填写 5 到 200 之间的整数';
}
A.addEventListener('input',e=>{
  if(e.target.form?.id==='set-today')previewGoal(e.target.form);
});
A.addEventListener('click',async e=>{
  const btn=e.target.closest('#set-today button[type=button]');
  if(!btn)return;
  const f=btn.form;
  if(btn.hasAttribute('data-auto-goal')){
    M.setWordGoal(state,0,'auto');
    if(await save()){render();toast('已恢复智能推荐，已学进度保留');}
    return;
  }
  f.elements.count.value=Math.max(5,Math.min(200,(Number(f.elements.count.value)||Number(f.dataset.target))+Number(btn.dataset.delta)));
  previewGoal(f);
});
A.addEventListener('submit',async e=>{
  if(e.target.id!=='set-today')return;
  e.preventDefault();
  const f=e.target;
  if(f.dataset.day!==M.beijingDay(Date.now())){render();return toast('已经是新的一天，请重新确认目标');}
  try{
    const value=Number(f.elements.count.value);
    M.setWordGoal(state,value,'today');
    if(await save()){render();toast('今天共 '+value+' 个新词，已学进度保留 ✓');}
  }catch(error){toast(error.message);}
});
function planInfo(){let d=deck();return d?M.dailyPlan(state,d,state.settings):null;}
function todaySettings(){let plan=planInfo();return plan?{...state.settings,dailyTarget:plan.target}:state.settings;}
function captureStudyTime(force=false){let now=Date.now(),elapsed=now-activeSince;activeSince=now;if(route==='study'&&(!document.hidden||force)&&elapsed>0)M.recordStudyTime(state,elapsed,now);}
function heading(title,sub='',eyebrow='LYNN’S LITTLE STUDY CLUB'){return `<header class="page-heading"><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${sub}</p></header>`;}
function birthday(date=new Date()){return new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit'}).format(date)==='10/08';}window.LynnBirthday={isBirthday:birthday};
function daysToBirthday(date=new Date()){let p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,+x.value||x.value]));let today=Date.UTC(p.year,p.month-1,p.day),next=Date.UTC(p.year,9,8);if(next<today)next=Date.UTC(p.year+1,9,8);return Math.round((next-today)/86400000);}
const christmas=()=>window.LynnChristmas?.info?.()||null;
const festival=()=>window.LynnFestivals?.info?.()||null;
const mascot=()=>birthday()?'mascot-bday.svg':christmas()?.mascot||festival()?.mascot||'mascot.svg';
const MOODS=['今日份努力，已加载 ✨','背完这组就去喝奶茶 🧋','小紫怪正在盯着你 👀','单词不会自己跑进脑子里','今天的你也很可以','手机放下，单词拿起','一个词一个词，慢慢来'];
function greeting(){let x=window.LynnChristmas?.topGreeting?.()||window.LynnFestivals?.topGreeting?.();if(x)return x;let h=new Date().getHours();if(birthday())return '🎂 今天是 Lynn 的生日';if(h>=23||h<5)return '这么晚还在背？背完早点睡 🌙';if(h<9)return '早上好 Lynn，早起的人记性好 ☀️';return mood||(mood=pick(MOODS));}
function dailyWelcome(force=false){
  const d=deck(),settings=todaySettings(),stats=d?M.stats(d,settings):null,st=M.streak(state);
  const x=christmas(),f=x?null:festival();
  window.LynnWelcome?.show({stats,streak:st.count,dailyTarget:settings.dailyTarget,batchSize:state.settings.batchSize,
    hasSession:!!(d?.session&&d.session.phase!=='done'),birthday:birthday(),christmas:x,occasion:x||f},{date:x?.date||f?.date,force});
}
function openingWelcome(){
  if(location.hash.startsWith('#sync-setup=')||new URL(location.href).searchParams.get('module')==='listening')return;
  const resume=A.querySelector('.learning-focus [data-action=resume]');
  if(resume){
    if(document.activeElement===document.body&&!document.querySelector('[aria-modal=true]'))resume.focus({preventScroll:true});
    return;
  }
  dailyWelcome();
}
function deskLetters(){
  if(!window.LynnWelcome)return '';
  const release=window.LYNN_RELEASE;
  const unread=!!release&&!LynnWelcome.hasSeenRelease?.(release);
  return `<div class="desk-letters" role="group" aria-label="小窝来信">
    <button type="button" data-action="show-greeting" aria-haspopup="dialog"><span aria-hidden="true">${navGlyph('together')}</span>今日问候</button>
    ${release?`<button type="button" data-action="show-release" aria-haspopup="dialog"${unread?' data-unread aria-description="有新内容，打开后标为已读"':''}><span aria-hidden="true">${navGlyph('library')}</span>更新说明</button>`:''}
  </div>`;
}
const POKES=['干嘛戳我！快去背单词 😤','我只是一只小怪兽，不会帮你背的','再戳我就把 abandon 念给你听','嘿嘿，痒～','你戳我十下，就要多背十个词哦','好啦好啦，陪你一起背 💜','Lynn 是全世界最棒的 Lynn！','我的角是用来顶住困意的'];
const RIGHT=['答对啦！小紫怪原地转圈 🎉','漂亮！这个词已经是你的人了','对！你的大脑今天很在线','稳了稳了，下一个','好厉害，奖励一个虚拟摸摸头','完美，就是这个意思'];
const WRONG=['没关系，它等下还会来找你','这个词有点调皮，再见一次就好','错一次，记得更牢','小紫怪帮你记在小本本上了'];
const SIDE=[['再坚持一点点 💜','不用默写，看到英文能想起中文就赢了。猜的要老实标记哦。'],['小紫怪悄悄说','背单词就像养小怪兽，每天喂一点，它就长大了。'],['记忆小妙招','跟着读一遍出声，耳朵和嘴巴会一起帮你记。'],['偷偷告诉你','做完这一组，可以理直气壮地刷五分钟手机。'],['今日小提醒','想不起来就点“投降”，诚实比猜对更有用。'],['记忆小妙招','先想再看答案，比直接看答案记得牢得多。']];
const NAV=[['home','今日学习','今日'],['review','到期复习','复习'],['library','我的词本','词本'],['report','学习周报','周报'],['import','导入 PDF','导入 PDF'],['settings','学习设置','学习设置']];
function panelTitle(icon,label){
  return `<h2 class="paper-title"><span aria-hidden="true">${navGlyph(icon)}</span>${E(label)}</h2>`;
}
function navGlyph(id) {
  const paths = {
    date:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 10h18M8 15h1m5 0h1',
    together:'M12 20C8 17 2 13 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 5-6 9-10 12Z',
    room:'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    audio:'M3 14v-4H7l5-5v14l-5-5z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
    save:'M5 3h14a1 1 0 0 1 1 1v4H4V4a1 1 0 0 1 1-1Z M5 8v12h14V8 M10 12h4',
    bookmark:'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4z',
    review:'M3 5v6h6 M3 11a9 9 0 1 1 2 7 M12 7v5l3 2',
    library:'M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    report:'M3 3v18h18 M8 16v-5 M13 16V5 M18 16V9',
    import:'M4 15v5h16v-5 M12 16V3m-5 5 5-5 5 5',
    settings:'M3 7h4m4 0h10M3 17h10m4 0h4 M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
  };
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+paths[id]+'"/></svg>';
}
function mainNavigation(due){
  const active=route==='study'?'home':route;
  const item=([id,label,short],extra='')=>`<button type="button" class="${active===id?'active ':''}${extra}" data-action="nav" data-page="${id}" ${active===id?'aria-current="page"':''} aria-label="${label}${id==='review'&&due?`，${due} 个待复习`:''}"><span class="nav-icon" aria-hidden="true">${navGlyph(id)}</span><span class="nav-label"><span class="nav-long">${label}</span><span class="nav-short">${short}</span></span>${id==='review'&&due?`<span class="badge" aria-hidden="true">${Math.min(due,99)}${due>99?'+':''}</span>`:''}</button>`;
  return `<nav class="nav" aria-label="学习导航">${NAV.slice(0,4).map(x=>item(x)).join('')}${NAV.slice(4).map(x=>item(x,'nav-desktop')).join('')}<div class="side-spaces"><span>小窝</span><button type="button" data-space="together">${navGlyph('together')}彼此</button><button type="button" data-space="room">${navGlyph('room')}3D 房间</button><button type="button" data-universe="home"><span>✧</span>小小宇宙</button></div><details class="nav-more"><summary class="${active==='import'||active==='settings'?'active':''}"><span class="nav-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.85"/><circle cx="12" cy="12" r="1.85"/><circle cx="19" cy="12" r="1.85"/></svg></span><span>更多</span></summary><div class="nav-extra">${NAV.slice(4).map(x=>item(x)).join('')}</div></details></nav>`;
}
function shell(content){let x=window.LynnChristmas?.apply?.(),f=window.LynnFestivals?.apply?.(),soon=daysToBirthday(),due=renderedDue,st=M.streak(state),note=x?`<strong>${x.label}</strong>${x.signOff}`:f?`<strong>${f.icon} ${f.label}</strong>${f.signOff}`:birthday()?'<strong>🎂 今天是你的生日！</strong>小紫怪戴上了派对帽，今天你最大。':soon<=14?`<strong>🤫 小紫怪有个秘密</strong>还有 ${soon} 天，就是某个很重要的日子了……`:st.count>=2?`<strong>🔥 已经连续打卡 ${st.count} 天</strong>${st.today?'今天也打卡啦，真棒！':'今天也可以从一小组开始。'}`:'<strong>再背一个，就奖励自己一下。</strong>词本和进度会先保存在这台设备，再同步到云端。';
A.innerHTML=`<div data-route="${route}" class="shell ${birthday()?'is-birthday':''}"><aside class="sidebar"><button class="brand" data-action="nav" data-page="home" data-logo="1"><span class="brand-mark" aria-hidden="true"></span><span><strong>Lynn的小词窝</strong><small>WORDS & LITTLE MONSTERS</small></span></button>${mainNavigation(due)}<div class="sidebar-note"><img src="${mascot()}" width="120" height="120" loading="lazy" decoding="async" alt="小紫怪"><p>${note}</p></div></aside><main class="main"><div class="topline"><span class="study-signature">Lynn’s <em>Little World</em></span><span class="edition">${E(greeting())}</span></div>${error?`<div class="saving-warning notice error">${E(error)}</div>`:''}${content}<footer class="footer"><span>For Lynn · 认真背词，也要开心生活 💜</span><span>小紫怪陪你背单词 · 原创形象</span></footer></main></div>`;}
function birthdayBanner(){return `<section class="birthday panel"><div class="bday-cake" data-action="blow" role="button" tabindex="0" aria-label="吹蜡烛"><span class="flames">🕯️🕯️🕯️</span><span class="cake">🎂</span><small>点我吹蜡烛</small></div><div class="bday-text"><span class="bday-tag">10 / 08 · 今日特别版</span><h1>生日快乐，Lynn！</h1><p>童雯凌，又长大一岁啦！愿你新的一岁：考试全会、单词全对、奶茶永远有位子、烦恼统统 abandon。</p><p class="bday-small">今天允许你先吃蛋糕，再背单词。小紫怪特批，不接受反驳 💜</p><p class="bday-sign">—— 黄科源 &amp; 小紫怪 敬上 💌</p><div class="wish" id="wish" hidden>🌟 愿望已收到！小紫怪会帮你保密，一个字都不说 🤫<br><span>黄科源也偷偷补一句：生日快乐，新的一岁也要闪闪发光 ✨</span></div></div></section>`;}
function tips(t){let out='';if(isIOS&&!standalone()&&!local.get('a2hs'))out+=`<div class="notice tip"><span>📲 在 ${/iPhone|iPod/.test(navigator.userAgent)?'iPhone':'iPad'} 上，点浏览器的<b>分享</b>按钮 → <b>添加到主屏幕</b>，就能像 App 一样打开，学习记录也更不容易被清掉。</span>${B('知道了','dismiss-tip','data-tip="a2hs"','ghost compact')}</div>`;let last=+local.get('backupAt')||0,snooze=+local.get('backupSnooze')||0;if(t&&t.seen>=30&&Date.now()-last>14*864e5&&Date.now()>snooze)out+=`<div class="notice tip"><span>💾 已经背了 ${t.seen} 个词啦！记得导出一份备份，换设备或清理浏览器都不怕丢。</span><span class="tip-actions">${B('现在备份','export','','compact')}${B('过几天再说','snooze-backup','','ghost compact')}</span></div>`;return out;}
function recentStudy(streak) {
  const today=M.beijingDay(Date.now());
  const days=new Set(state.studyDays || []);
  const buttons=Array.from({length:7},(_,i)=>{
    const date=M.addDays(today,i-6);
    const week='日一二三四五六'[new Date(date+'T12:00:00Z').getUTCDay()];
    const recorded=days.has(date);
    const manual=state.wordMakeups?.[date]?.count;
    const status=recorded?'已学习':manual?'已补记':'暂无记录';
    return `<button type="button" data-log-day="${date}" class="${recorded?'studied':manual?'made-up':''}" aria-pressed="${i===6}" aria-label="${date} 周${week}，${status}">
      <span>${i===6?'今':week}</span><b>${Number(date.slice(8))}</b><i aria-hidden="true"></i></button>`;
  });
  return `<section class="recent-study" aria-label="近七天学习记录">
    <div class="recent-title"><h2>近七天</h2><span>${streak.count?'连续学习 '+streak.count+' 天':'按自己的节奏来'}</span></div>
    <div class="recent-days">${buttons.join('')}</div>
    <div class="recent-detail"><output aria-live="polite"></output>
    <button type="button" data-action="nav" data-page="report" data-log-link>学习日历</button></div>
  </section>`;
}
function showStudyDate(section,date){
  const today=M.beijingDay(Date.now()), yesterday=M.addDays(today,-1);
  const entry=state.dailyLog?.[date],manual=state.wordMakeups?.[date]?.count;
  const recorded=state.studyDays?.includes(date);
  const label=date===today?'今天':date===yesterday?'昨天':Number(date.slice(5,7))+' 月 '+Number(date.slice(8))+' 日';
  const parts=[];
  if(entry?.attempts)parts.push('练习 '+entry.attempts+' 题');
  if(entry?.activeMs)parts.push(entry.activeMs<60000?'不足 1 分钟':Math.round(entry.activeMs/60000)+' 分钟');
  if(manual)parts.push('补记 '+manual+' 词');
  if(!parts.length)parts.push(recorded?'已学习':'暂无记录');
  section.querySelector('output').textContent=label+' · '+parts.join(' · ');
  for(const day of section.querySelectorAll('[data-log-day]')){
    day.setAttribute('aria-pressed',String(day.dataset.logDay===date));
  }
  const link=section.querySelector('[data-log-link]');
  const offer=date===yesterday && !recorded;
  link.toggleAttribute('data-show-makeup',offer);
  link.textContent=offer?(manual?'修改补记':'补记昨天'):'学习日历';
}
A.addEventListener('click',event=>{
  const day=event.target.closest('[data-log-day]');
  if(day)showStudyDate(day.closest('.recent-study'),day.dataset.logDay);
});
function home(){
  const d=deck(),plan=d?planInfo():null,settings=plan?{...state.settings,dailyTarget:plan.target}:state.settings,t=d&&M.stats(d,settings),st=M.streak(state);
  const goal=!!t&&t.newToday>=settings.dailyTarget,remaining=t?Math.max(0,settings.dailyTarget-t.newToday):0;
  const nextCount=t&&remaining?(t.missingMeanings?M.nextNewWords(d,settings,Date.now(),settings.batchSize).length:Math.min(remaining,settings.batchSize,t.unseen)):0;
  const session=d?.session?.phase!=='done'?d?.session:null;
  const position=session?`${session.phase==='repair'?'错词巩固':session.phase==='quiz'?'词义小测':'认识新词'} · 第 ${session.index+1} / ${session.ids.length} 个`:'';
  const review=t?.due?B(`复习 ${t.due} 个到期词`,'review-start','','secondary'):'';
  const primary=!d?B(retryBuiltin?'重新加载四级词库':'加入四级词库','cet4','','focus-cta'):session?B('继续上次练习','resume','','focus-cta'):t.due?B(`开始复习 · ${t.due} 词`,'review-start','','focus-cta'):nextCount?B('开始今天的学习','learn','','focus-cta'):B(goal?'看看学习周报':'去我的词本','nav',`data-page="${goal?'report':'library'}"`,'focus-cta');
  const secondary=!d?B('导入 PDF','nav','data-page="import"','secondary'):session?review:t.due&&nextCount?B('先学新词','learn','','secondary'):'';
  const copy=!d?(retryBuiltin?'已登录，四级词库暂时没加载好。网络恢复后可以直接重试。':'打开内置四级词本，或导入自己的词表。'):session?position:goal?'今天的新词目标已完成，可以安心休息。':t.due?(nextCount?'可以先巩固到期词，也可以先学新词。':'今天还有到期词需要复习。'):nextCount?`先认识 ${nextCount} 个新词，慢慢来。`:'这本词本暂时没有可学的新词。';
  const focus=`<section class="panel learning-focus" aria-labelledby="learning-title">
    <div class="focus-copy">
      <div class="focus-label"><span aria-hidden="true">${navGlyph("date")}</span>${new Date().toLocaleDateString("zh-CN",{timeZone:"Asia/Shanghai",month:"long",day:"numeric",weekday:"long"})}</div>
      <h1 id="learning-title">${d?E(d.title).replace(/ · CET-4$/,' <span class="title-code">CET-4</span>'):'今天，从一小组开始'}</h1>
      <p class="focus-context"${retryBuiltin&&!d?' role="status"':''}>${copy}</p>
    </div>
    ${t?`<div class="focus-progress"><div class="focus-progress-label"><span>今日新词</span><strong>${t.newToday}<span> / ${settings.dailyTarget} 词</span></strong></div><span class="focus-rail" style="--earned:${Math.min(100,t.newToday*100/Math.max(1,settings.dailyTarget))}%"><progress max="${settings.dailyTarget}" value="${Math.min(t.newToday,settings.dailyTarget)}" aria-label="今日新词目标"></progress></span><small>${goal?'目标达成':`还差 ${remaining} 词`}${st.count?` · 连续 ${st.count} 天`:''}</small></div>`:''}
    <div class="focus-actions">${primary}${secondary}</div>
  </section>`;
  const planner=plan?`<section class="panel daily-planner"><div class="planner-head"><div><h2>今天的节奏</h2><p>${E(plan.reason)}</p></div></div>
    <form id="set-today" data-target="${plan.target}" data-day="${M.beijingDay(Date.now())}" data-done="${t.newToday}">
      <div class="goal-row"><label>今天背 <input type="number" name="count" min="5" max="200" step="1" required inputmode="numeric" value="${plan.target}"> 个</label>
      <button type="submit" class="btn primary">只改今天</button></div>
      <div class="goal-steps"><button type="button" data-delta="-5">−5</button><button type="button" data-delta="5">＋5</button><button type="button" data-delta="10">＋10</button><button type="button" data-plus-words data-delta="35">＋35</button></div>
      <output aria-live="polite">已学 ${t.newToday} 个 · ${remaining?'还要学 '+remaining+' 个，约 '+Math.ceil(remaining/state.settings.batchSize)+' 组':'今天已达标，进度都会保留'}</output>
      ${state.wordGoal?.daily||plan.selected==='custom'?'<button type="button" data-auto-goal>恢复智能推荐</button>':''}
    </form>
    <div class="plan-options">${plan.plans.map(item=>`<button type="button" class="plan-option ${plan.selected===item.mode?'active':''}" data-action="daily-plan" data-mode="${item.mode}" aria-pressed="${plan.selected===item.mode}"><span>${item.name}${plan.recommended===item.mode?'<i>推荐</i>':''}</span><strong>${item.target} 个</strong><small>约 ${item.estimatedMinutes} 分钟</small></button>`).join('')}</div></section>`:'';
  const stats=t?`<div class="stats">${[['见过面的词',t.seen],['今天新认识',t.newToday],['等你复习',t.due],['长期记住',t.longTerm]].map(([a,b])=>`<div class="stat"><p>${a}</p><strong>${b}</strong><small>词</small></div>`).join('')}</div><div class="weekly-teaser"><div><span>全部词本</span><small>查看每周练习与易错词。</small></div>${B('查看本周报告','nav','data-page="report"','secondary compact')}</div>${t.nextDelayedAt?`<div class="notice">⏰ ${new Date(t.nextDelayedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})} 左右，有几个词会回到「到期复习」。</div>`:''}`:'';
  const hello=`<section class="hero home-hello"><div class="hero-copy"><div class="eyebrow">小紫怪陪你背单词</div><h2>每天一点，把陌生词变成老朋友。</h2><p>${E(greeting())}</p></div><div class="mascot"><button class="mascot-btn" data-action="poke" aria-label="戳一戳小紫怪"><img src="${mascot()}" width="80" height="80" loading="lazy" decoding="async" alt="抱着单词本的小紫怪"></button><div class="bubble" id="bubble">${pokes?E(pick(POKES)):'戳戳我试试？'}</div></div></section>`;
  shell('<div class="study-desk"><div class="daily-scenes">'+focus+`<world-portals destination="home"><span class="valley-art" aria-hidden="true"><img src="${christmas()?.mascot||'mascot-room-3d-v1.webp'}" width="760" height="760" alt=""></span></world-portals>`+deskLetters()+'</div>'+planner+(t?'<div class="study-notebook">'+recentStudy(st)+stats+'</div>':'')+'</div>'+(birthday()?birthdayBanner():'')+tips(t)+hello+`<details class="how-to"><summary>第一次背词？看看练习流程</summary><div class="steps"><div class="step"><div class="num">01</div><h3>听一听，看一看</h3><p>四级词库已经备好，读音可以随时重听。</p></div><div class="step"><div class="num">02</div><h3>先想，再对答案</h3><p>选项先藏起来。看了选项才认出来，可以标记为不确定。</p></div><div class="step"><div class="num">03</div><h3>过一会儿，再见面</h3><p>旧词会混进来检查，隔天还能复习。</p></div></div></details>`);
  window.dispatchEvent(new Event('lynn-home-rendered'));
  if(birthday()&&!partyDone){partyDone=true;setTimeout(confetti,300);}
}
function library(activeStats){
  const builtIn=state.decks.some(d=>d.sourceType==='builtin-cet4');
  const cards=state.decks.map(d=>{
    const current=d.id===state.activeDeckId;
    const st=current?activeStats:M.stats(d,state.settings);
    const resume=d.session&&d.session.phase!=='done';
    const id=`data-id="${E(d.id)}"`;
    const action=resume?'继续练习':current?'回到学习':'选用这本';
    return `<section class="deck-card ${current?'active':''}">
      <span class="tag">${d.words.length} 词</span>${current?'<span class="tag current">正在背</span>':''}
      <h3>${E(d.title)}</h3>
      <p>已见 ${st.seen} 词 · 剩余 ${st.unseen} 词${st.mistakes?` · 错过 ${st.mistakes} 词`:''}</p>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.round(100*st.seen/Math.max(1,st.total))}%"></div></div>
      <div class="toolbar" style="margin-top:16px">${B(action,'select',id,'compact')}${B('编辑词表','edit',id,'compact secondary')}${B('导出词表','csv',id,'compact ghost')}</div>
    </section>`;
  }).join('');
  const lookup=state.decks.length?`<div class="shelf-find" role="search" aria-label="在我的词本里查词">
    <div class="shelf-field">
      <svg width="20" height="20" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>
      <input type="text" inputmode="search" enterkeyhint="search" aria-label="查英文或中文释义" placeholder="查英文或中文释义" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-controls="shelf-matches">
      <button type="button" data-shelf-clear hidden aria-label="清空查词">清空</button>
    </div>
    <div class="shelf-summary" role="status"></div>
    <div id="shelf-matches"></div>
    <button type="button" class="btn secondary" data-shelf-more aria-controls="shelf-matches" hidden>查看更多</button>
  </div>`:'';
  shell(heading('Lynn 的词本书架','查词不计入练习，进度不变。','MY BOOKS')+lookup+
    `<div class="shelf-books"><div class="shelf-heading"><h2>我的词本 <small>${state.decks.length} 本</small></h2><div class="toolbar">${builtIn?'':B('加入四级词库','cet4')}${B('导入 PDF 词表','nav','data-page="import"','secondary')}</div></div>
      <div class="deck-grid section-head">${cards}</div></div>`);
  if(lookup)bindShelf(A.querySelector('.shelf-find'));
}

// A read-only view. No query, history or search index leaves this screen.
function bindShelf(root){
  const input=root.querySelector('input'), clear=root.querySelector('[data-shelf-clear]');
  const results=root.querySelector('#shelf-matches'), more=root.querySelector('[data-shelf-more]');
  const hint=root.querySelector('[role=status]'), books=A.querySelector('.shelf-books');
  const fold=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
  let entries, lexicon, query='', matches=[], count=0;
  const page=8;
  function append(rows,start){
    const html=rows.map(({w,d},i)=>{
      const title=E(window.VocabUsage?.display(w.word)||w.word);
      return `<article class="shelf-match" data-shelf-index="${start+i}">
        <header><div><h3 lang="en">${title}</h3>${w.phonetic?`<span class="phonetic">/${E(w.phonetic)}/</span>`:''}</div>
          <div class="shelf-plays"><button type="button" data-shelf-play="normal" aria-label="听读音：${title}">听读音</button><button type="button" data-shelf-play="slow" aria-label="慢读：${title}">慢读</button></div>
        </header>
        ${meaningHTML(w.meaning)}${usageHTML(w,d.id)}
        <small>${E(d.title)}</small>
      </article>`;
    }).join('');
    results.insertAdjacentHTML('beforeend',html);
  }
  function showMatches(next,start=0){
    const rows=next.slice(start,start+page);
    // An unchanged first page can keep its cards, but the next page may differ.
    const reuse=!start && lexicon && count===rows.length && rows.every((item,i)=>item===matches[i]);
    if(!reuse){
      if(!start)results.replaceChildren();
      if(rows.length)append(rows,start);
    }
    matches=next;
    count=start+rows.length;
    const left=matches.length-count;
    more.hidden=!left;
    if(left){
      const label=left<=page?`查看剩余 ${left} 条`:`再看 ${page} 条`;
      if(more.textContent!==label)more.textContent=label;
    }
    const summary=!query?'':!count?'词本里没找到，试试更短的拼写或释义。':
      `找到 ${matches.length} 条`+(left?` · 已显示 ${count} 条`:'');
    if(hint.textContent!==summary)hint.textContent=summary;
  }
  function find(){
    const q=fold(input.value);
    clear.hidden=!input.value;
    // Some IMEs send both compositionend and input. Keep retrying if usage hasn't loaded.
    if(q===query && count<=page && lexicon?.html && lexicon===window.VocabUsage)return;
    query=q;
    books.hidden=!!q;
    if(!q)return showMatches([]);
    // Build once on first use. Prefer exact spelling and prefixes to substring matches.
    if(!entries||lexicon!==window.VocabUsage){
      lexicon=window.VocabUsage;
      entries=state.decks.flatMap(d=>d.words.map(w=>({
        d,w,term:fold(lexicon?.display(w.word)||w.word),raw:fold(w.word),meaning:fold(w.meaning)
      })));
    }
    const groups=[[],[],[],[]];
    for(const item of entries){
      const {term,raw,meaning}=item;
      if(term===q||raw===q)groups[0].push(item);
      else if(term.startsWith(q)||raw.startsWith(q))groups[1].push(item);
      else if(term.includes(q)||raw.includes(q))groups[2].push(item);
      else if(meaning.includes(q))groups[3].push(item);
    }
    showMatches(groups.flat());
  }
  input.addEventListener('input',e=>{if(!e.isComposing)find();});
  input.addEventListener('compositionend',find);
  input.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'&&input.value){e.preventDefault();clear.click();}
    if(e.key==='Enter'){e.preventDefault();input.blur();}
  });
  clear.onclick=()=>{input.value='';find();input.focus();};
  more.onclick=()=>{
    const next=count;
    showMatches(matches,next);
    results.children[next]?.querySelector('button')?.focus({preventScroll:true});
    results.children[next]?.scrollIntoView({block:'nearest'});
  };
  results.onclick=e=>{
    const button=e.target.closest('[data-shelf-play]');
    if(!button)return;
    const item=matches[Number(button.closest('[data-shelf-index]').dataset.shelfIndex)];
    if(item)speak(item.w.word,button.dataset.shelfPlay==='slow');
  };
}
const weekView = {};
function report() {
  shell(heading('学习周报','看看这一周学了哪些词，还有哪些需要再见一面。','WEEKLY REVIEW') +
    '<div class="week-report wk-lynn"></div>');
  window.StudyWeek.mount(A.querySelector('.week-report'), {
    escape: E, lynn: true, view: weekView,
    read: offset => M.weeklyReport(state, Date.now(), offset),
    practice: items => start('weekly', items)
  });
}
async function ensureImportTools(){
  if(!await window.LynnAssets.load('import-tools') || !window.ExtractWords || !window.ImportEngine || !window.Dictionary)
    throw Error('导入工具还没下载好。请检查网络，再点一次。');
}
// Keep the user's actual fields (including FileList) until a draft is ready.
let importPanel, importNotice;
function importer(){
  if(busy){shell(heading('小紫怪正在认真读你的单词表…')+`<section class="panel processing"><div class="spinner"></div><h3 id="job-message">正在处理…</h3><p>别关这个页面哦。读完以后可以一行行检查。</p>${B('不读了，取消','cancel','','secondary')}</section>`);return;}if(draft){preview();return;}shell(heading('把单词表喂给小紫怪','上传 PDF、图片，或直接粘贴词表。识别后可以逐条核对。','IMPORT')+(LynnData.fileMode?`<div class="notice tip"><span>📌 你现在是<b>双击打开</b>的网页：背单词、听读音、复习都正常。不过<b>读 PDF 和照片</b>要用网址打开才行；<b>粘贴单词</b>可以直接用，会用四级词库补中文。</span></div>`:'')+`<div class="import-grid"><section class="panel"><label class="dropzone" for="pdf-file"><div class="file-ink" aria-hidden="true">${navGlyph("import")}</div><h2>选词表，或拍照导入</h2><p>PDF、PNG、JPG 或 WebP，最大 40 MB。<br>也可以把文件拖到这里。</p><input id="pdf-file" type="file" accept=".pdf,application/pdf,image/png,image/jpeg,image/webp" aria-label="选择词表文件"><span class="filename">${E(file?`已选择：${file.name}`:'')}</span></label><div class="fields-row"><label class="field">起始页<input id="from-page" type="number" inputmode="numeric" min="1" value="1"></label><label class="field">结束页<input id="to-page" placeholder="默认到最后" type="number" inputmode="numeric" min="1"></label></div><label class="check"><input id="force-ocr" type="checkbox">遇到乱码时，按扫描件识别</label><div class="toolbar" style="margin-top:20px">${B('开始识别 ✨','parse-file')}</div><details class="paste-area"${LynnData.fileMode?' open':''}><summary>没有文件？直接粘贴单词也行</summary><label class="field"><textarea id="paste-text" placeholder="abandon 放弃&#10;take into account 考虑到&#10;resilient" aria-label="粘贴单词表"></textarea></label>${B('整理粘贴的文字','parse-text','','secondary')}</details></section><aside class="side-info"><h3>📝 先检查，再开背</h3><p>PDF 里有中文就优先用它的；只有英文的话，小紫怪会用内置词典补上常见意思。识别结果都能改。</p><div class="divider"></div><p>扫描页一次最多识别 30 页，太长的文件可以分几段导入。拍照时尽量拍正、拍清楚，复杂表格可能需要手动修一修。</p><div class="divider"></div><p>🔒 文件只在你自己的浏览器里处理，不会上传到任何地方。</p></aside></div>`);
  const panel=A.querySelector('.import-grid .panel');
  if(importPanel){
    importPanel.querySelector('.filename').textContent=panel.querySelector('.filename').textContent;
    panel.replaceWith(importPanel);
  }else importPanel=panel;
}
function cancelImport(){
  const old=controller;
  controller=null;busy=false;
  old?.abort();
}
async function runImport(task){
  if(busy)return;
  if(importNotice && importNotice===toast.t)document.getElementById('toast').classList.remove('show');
  const job=controller=new AbortController();
  busy=true;render();
  try{await task(job.signal);}
  catch(err){
    if(!job.signal.aborted && err.name!=='AbortError'){toast(why(err));importNotice=toast.t;}
  }
  finally{
    // A cancelled download may finish after another attempt, or on a different page.
    if(controller===job){controller=null;busy=false;render();}
  }
}
function preview(){let rows=draft.rows,selected=rows.filter(w=>w.selected!==false),pending=selected.filter(w=>w.needsReview&&!w.confirmed),list=(draft.reviewOnly?rows.map((w,index)=>({w,index})).filter(x=>x.w.needsReview&&!x.w.confirmed):rows.map((w,index)=>({w,index}))),start=page*60,pages=Math.max(1,Math.ceil(list.length/60));if(page>=pages){page=pages-1;start=page*60;}shell(heading('检查一下，小紫怪有没有认错','低把握、重复合并和可能错位的内容已经标出来；确认完再保存。')+`<section class="panel"><label class="field">给词本起个名字<input id="draft-title" value="${E(draft.title)}" maxlength="200"></label><div class="import-audit"><div><strong>${rows.length}</strong><span>整理后单词</span></div><div><strong>${rows.reduce((n,w)=>n+Math.max(0,(w.duplicateCount||1)-1),0)}</strong><span>重复词已合并</span></div><div class="${pending.length?'needs-attention':''}"><strong>${pending.length}</strong><span>还需 Lynn 确认</span></div></div><div class="preview-toolbar"><p class="help">已选 ${selected.length} 条 · 缺中文 ${selected.filter(w=>!w.meaning).length} 条</p><div class="toolbar">${B(draft.reviewOnly?'查看全部':'只看需确认','toggle-review','','secondary compact')}${pending.length?B('确认当前页','confirm-page','','secondary compact'):''}${B('自动补中文','fill','','secondary compact')}${B('添加一行','add-row','','secondary compact')}</div></div>${list.length?`<table class="preview-table audit-table"><thead><tr><th>选</th><th>英文 / 词组</th><th>中文意思</th><th>状态</th><th>听</th></tr></thead><tbody>${list.slice(start,start+60).map(({w,index})=>`<tr class="confidence-${w.confidence}"><td><input type="checkbox" data-row="${index}" data-field="selected" ${w.selected!==false?'checked':''} aria-label="保留第 ${index+1} 词"></td><td><input data-row="${index}" data-field="word" value="${E(window.VocabUsage?.display(w.word)||w.word)}" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="第 ${index+1} 词英文"><div class="source-line">${E(w.sourceLine||'')}</div></td><td class="${!w.meaning?'missing':''}"><textarea data-row="${index}" data-field="meaning" aria-label="第 ${index+1} 词中文" placeholder="还没有中文，可以手动填">${E(w.meaning)}</textarea></td><td><span class="confidence-badge ${w.confidence}">${w.confidence==='high'?'看起来稳妥':w.confidence==='medium'?'已自动合并':w.confirmed?'已确认':'需要确认'}</span><div class="issue-list">${(w.issues||[]).map(issue=>`<small>${E(issue)}</small>`).join('')}</div>${w.needsReview&&!w.confirmed?B('确认这一条','confirm-row',`data-index="${index}"`,'ghost compact'):''}</td><td>${B('🔊','draft-speak',`data-index="${index}" aria-label="听读音"`,'ghost compact')}</td></tr>`).join('')}</tbody></table><div class="pagination">${B('上一页','prev',page?'':'disabled','secondary compact')}<span>${page+1} / ${pages}</span>${B('下一页','next',start+60<list.length?'':'disabled','secondary compact')}</div>`:'<div class="empty"><div class="drop-emoji">✅</div><h3>需要确认的内容都看完啦</h3><p>切回“查看全部”，再扫一眼整份词表就可以保存。</p></div>'}</section><div class="sticky-actions"><p>${pending.length?`还有 ${pending.length} 条需要确认；这是为了避免把错位内容直接放进词本。`:'检查完成，可以放心保存到词本。'}</p><div class="toolbar">${B('算了，不要了','discard','','secondary')}${B(`保存 ${selected.length} 个词 💾`,'save-deck',pending.length?'disabled':'')}</div></div>`);}
function mistakes(d){let score=w=>{let p=d.progress[w.id];return p?p.wrong*2+p.lapses*2-p.correct:0;};return d.words.filter(w=>w.meaning.trim()&&d.progress[w.id]?.wrong>0&&score(w)>0).sort((a,b)=>score(b)-score(a));}
function review(){let d=deck(),due=d?M.dueWords(d):[],bad=d?mistakes(d):[];shell(heading('到期复习','先回想词义，再翻开答案。','REVIEW')+(d?`<div class="review-spread"><section class="panel review-queue">${panelTitle('review','今天要复习的词')}<div class="toolbar" style="margin:16px 0 8px">${due.length?B(`开始复习 · ${due.length} 词`,'review-start'):''}</div><div class="word-list">${due.slice(0,100).map(w=>`<div class="word-row"><strong>${E(window.VocabUsage?.display(w.word)||w.word)}</strong>${B('🔊','speak',`data-id="${E(w.id)}" aria-label="听读音"`,'secondary compact')}</div>`).join('')}</div>${!due.length?'<div class="empty"><div class="drop-emoji">🎉</div><h3>暂时没有要复习的词</h3><p>先歇一会儿吧。到时间后，词卡会自动出现在这里。</p></div>':''}</section><section class="panel mistakes-panel">${panelTitle('bookmark','错词本')}<p class="help">答错过的词都记在这里，越容易错的越靠前。点一下单词可以偷看中文。</p>${bad.length?`<div class="toolbar" style="margin:16px 0">${B(`错词强化练习 · ${Math.min(20,bad.length)} 词`,'mistakes-start')}</div><div class="mistake-list">${bad.slice(0,40).map(w=>`<details class="mistake"><summary><strong>${E(window.VocabUsage?.display(w.word)||w.word)}</strong><span class="miss-count">错 ${d.progress[w.id].wrong} 次</span></summary><div>${meaningHTML(w.meaning)}${B('🔊 听读音','speak',`data-id="${E(w.id)}"`,'secondary compact')}</div></details>`).join('')}</div>`:'<div class="empty"><div class="drop-emoji">🌈</div><h3>错词本空空的</h3><p>还没有答错过的词，继续保持！</p></div>'}</section></div>`:'<p>先加入一个词本吧。</p>'));}
function beginQuiz(d,s){
  if(s.round===0&&s.kind==='learn'){
    const now=Date.now(),today=M.day(now),used=new Set(s.allIds);
    const extra=M.reviewBatch(d,s.allIds.length+3,now).filter(w=>!used.has(w.id)).slice(0,3).map(w=>w.id);
    for(const id of extra) used.add(id);
    if(extra.length<3){
      const older=d.words.filter(w=>w.meaning.trim()&&d.progress[w.id]?.firstSeenDate<today&&!used.has(w.id));
      extra.push(...M.shuffle(older).slice(0,3-extra.length).map(w=>w.id));
    }
    s.allIds.push(...extra);s.ids=[...s.allIds];
  }
  s.phase='quiz';s.ids=M.shuffle(s.ids);s.index=0;s.recalled=false;s.selected=null;s.options=null;s.guessed=false;
}
function clearAdvance(){clearTimeout(advanceTimer);advanceTimer=0;}
function prepareChoices(d,s){
  if(s.phase==='quiz'&&!s.options)s.options=M.chooseOptions(word(d,s.ids[s.index]),d.words);
}
async function showSavedStep(s,button){
  // A refresh as soon as the new card appears must resume at that card.
  // Persist the new choices too, without waiting for any network request.
  if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
  prepareChoices(deck(),s);
  const {phase,index}=s;
  await save(); // On failure saveFeedback keeps the pending step available for retry/export.
  if(route!=='study'||deck()?.session!==s||s.phase!==phase||s.index!==index)return;
  render();autoSpeak();window.scrollTo(0,0);
}
function autoSpeak(){let d=deck(),s=d?.session;if(route==='study'&&s&&s.phase==='learn'&&state.settings.autoPlay)quietSpeak(word(d,s.ids[s.index]).word);}
function prefetchNext(){
  const d=deck(),s=d?.session;
  if(!d||state.settings.accent==='en-GB')return;
  if(route!=='study'||!s||!['learn','quiz'].includes(s.phase))return;
  const words=s.ids.slice(s.index,s.index+2).map(id=>word(d,id)).filter(Boolean);
  Pronunciation.prefetch?.([...new Set(words.map(w=>w.word))]);
}
function quietSpeak(text){try{Pronunciation.speak(text,state.settings).catch(()=>{});}catch(_){}}
function studyResult(d,s){
  const settings=todaySettings(),score=Math.round(100*s.firstCorrect/Math.max(1,s.firstTotal)),t=M.stats(d,settings);
  const more=s.kind==='learn'&&M.nextNewWords(d,settings).length;
  const goal=s.kind==='learn'&&s.phase==='done'&&t.newToday>=settings.dailyTarget,st=M.streak(state);
  const retry=s.phase==='repair', recovered=s.firstTotal-s.firstCorrect;
  // Only show a word from a completed retry, never an untested or guessed one.
  const last=!retry && s.round>0 && recovered>0 && !s.wrongIds.length && !s.guessed &&
    s.selected===s.ids[s.index] ? word(d,s.selected)?.word : '';
  const name=last && (window.VocabUsage?.display(last)||last);
  const keepsake=name && name.length<=28;
  const title=retry?`还有 ${s.wrongIds.length} 个词，我们慢慢来`:
    goal?`今天的 ${settings.dailyTarget} 个新词，全部拿下！🎉`:
    birthday()?'生日当天还在背单词，Lynn 你也太厉害了吧！🎂':
    last?'这一组，最后都答对了。':score>=90?'这组完美拿下，Lynn！🎉':'这组拿下啦，Lynn！🎉';
  const caughtUp=s.round>0?s.ids.length-s.wrongIds.length:0;
  const note=retry?(caughtUp>0?`这一遍又答对了 ${caughtUp} 个。剩下的，不用急。`:
    s.wrongIds.length===1?'这一轮只看它。想一想，再翻开答案。':'只把刚才没把握的词留给下一轮。'):
    goal?`今天做到这里就可以休息啦。${st.count?` 已经连续打卡 ${st.count} 天。`:''}`:
    `约 ${state.settings.delayMinutes} 分钟后，这组词会回来和你见面，隔天还会再见。`;
  const again=last?`分数只记第一遍。你后来答对的<span>这 ${recovered} 个词</span>，小紫怪也记得。`:'';
  shell(heading(E(d.title))+`<section class="panel result ${goal?'goal':''}">
    <div class="result-landscape"><div>
      <small>首次答对 · ${s.firstCorrect} / ${s.firstTotal} 词${keepsake?' · '+score+'%':''}</small>
      ${keepsake?`<div class="result-kept"><bdi lang="en">${E(name)}</bdi><svg viewBox="0 0 26 24" role="img" aria-label="这次答对了"><path d="M2 12q3 2 6 9Q15 8 24 3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`:
        `<div class="result-score">${score}<span>%</span></div>`}
    </div><img class="result-mascot" src="${mascot()}" alt=""></div>
    <h2>${title}</h2>${again?`<p class="result-again">${again}</p>`:''}<p>${note}</p>
    <div class="card-actions">${retry?B('把错词再过一遍','retry'):(more?B(goal?'还想再背一组 →':'趁热再来一组 →','learn'):'')+B('回到首页','nav','data-page="home"',more?'secondary':'')}</div>
  </section>`);
  if(s.phase==='done'&&(goal||score>=80))confetti(goal?120:40);
}
function study(){let d=deck(),s=d?.session;if(!s){route='home';home();return;}if(['repair','done'].includes(s.phase))return studyResult(d,s);let w=word(d,s.ids[s.index]);prepareChoices(d,s);let answered=s.selected!==null,[sideTitle,sideText]=SIDE[(s.index+s.round)%SIDE.length],label=s.name||(s.kind==='learn'?(s.phase==='learn'?'认识新词':'小测验'):'到期复习');
const completed=s.index+Number(s.phase==='quiz'&&answered);
shell(heading(E(d.title),`${E(label)} · ${s.index+1} / ${s.ids.length}${s.allIds.length>s.primaryIds.length&&s.phase==='quiz'?' · 混进了几个旧词 👀':''}`)+`<div class="session-progress"><div class="progress-track" role="progressbar" aria-label="当前阶段已完成" aria-valuemin="0" aria-valuemax="${s.ids.length}" aria-valuenow="${completed}"><div class="progress-fill" style="width:${100*completed/s.ids.length}%"></div></div>${B('先歇会儿','nav','data-page="home"','ghost compact')}</div><div class="study-layout" data-phase="${s.phase}"><section><div class="word-card"><div class="word-face"><div class="word-tools">${d.sourceType==='builtin-cet4'?(window.WordReport?.button('四级','cet4:'+w.word.toLowerCase(),w.word,s.phase==='quiz'&&!answered?null:w.meaning)||''):''}<span class="word-label">${s.phase==='learn'?'听读音，记词义':'先在心里想中文，再对答案'}</span></div>
    <h2 class="word" lang="en">${E(window.VocabUsage?.display(w.word)||w.word)}</h2>${w.phonetic?`<p class="phonetic">/${E(w.phonetic)}/</p>`:''}<div class="word-playback">${B('听读音','speak',`data-id="${E(w.id)}"`,'secondary pronounce-btn')}${B('慢读','speak-slow',`data-id="${E(w.id)}" title="慢速播放 · Shift + R"`,'secondary word-slow')}</div></div> ${s.phase==='learn'?(s.revealed?`<div class="meaning">${meaningHTML(w.meaning)}${usageHTML(w)}</div><div class="card-actions">${B(s.index+1===s.ids.length?'进入回想自测 →':'下一个单词 →','learn-next')}</div>`:`<div class="card-actions">${B('查看释义','reveal')}</div>`):''}</div>${s.phase==='quiz'?(!s.recalled&&!answered?`<div class="recall-card"><h3>在心里默念它的中文意思～</h3><p>别急，给大脑三秒钟。</p><div class="card-actions">${B('想好了，显示选项','recall')}${B('还没想起来，看看释义','unknown','','secondary')}</div></div>`:`${s.options.length===1&&!answered?`<div class="recall-card"><p>词本太小，没法出选择题，那就自己判断：</p>${meaningHTML(w.meaning)}<div class="card-actions">${B('刚才真的想对了','self-right')}${B('没想起来','unknown','','secondary')}</div></div>`:`<div class="choices">${s.options.map((o,i)=>B(`<span class="letter">${'ABCD'[i]}</span><span class="choice-text">${E(short(o.text))}</span>`,'answer',`data-id="${E(o.id)}" ${answered?'disabled':''}`,`choice ${answered?(o.id===w.id?'correct':o.id===s.selected?'wrong':''):''}`)).join('')}</div>`}${answered?`<div role="status" class="feedback ${s.selected===w.id&&!s.guessed?'':'error'}"><strong>${E(cheer)}</strong>${meaningHTML(w.meaning)}${usageHTML(w)}</div><div class="card-actions">${B(s.index+1<s.ids.length?'下一题 →':'看看成绩','quiz-next')}</div>`:`<label class="check guess-check"><input id="guessed" type="checkbox" ${s.guessed?'checked':''}>我是看了选项才认出来的 / 不太确定</label>`}`):''}<p class="kbd-hint" aria-label="快捷键"><span><kbd>空格</kbd> 继续</span>${s.phase==='quiz'&&s.recalled&&!answered?'<span><kbd>1–4</kbd> 选答案</span>':''}<span><kbd>R</kbd> 听读音</span><span><kbd>Shift</kbd> + <kbd>R</kbd> 慢读</span></p></section><aside class="study-side"><img src="${mascot()}" width="100%" alt="小紫怪"><h3>${sideTitle}</h3><p>${sideText}</p></aside></div>`);}
function settings(){let v=state.settings; shell(heading('按你的节奏来','这里设置长期目标。每天的学习量仍可在首页调整。','PREFERENCES')+`<form id="settings-form" class="settings-grid"><section class="panel">${panelTitle('date','学习安排')}${[['dailyTarget','每日新词数',5,200],['batchSize','每组几个词',5,30],['delayMinutes','多少分钟后突击复测',5,120]].map(([k,l,min,max])=>`<label class="field">${l}<input name="${k}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${k==='dailyTarget'?(state.wordGoal?.daily||v[k]):v[k]}" required></label>`).join('')}<p class="help"><label><input type="checkbox" name="fixedGoal" ${state.wordGoal?.daily?'checked':''}> 从今天起每天固定这个数量</label><br>不勾选时按学习情况推荐。只想今天加量，可以在首页「今天的节奏」修改。</p></section><section class="panel">${panelTitle('audio','读音')}<label class="check big-check"><input name="autoPlay" type="checkbox" ${v.autoPlay!==false?'checked':''}>翻到新词、答完题时自动读一遍</label><label class="field">口音<select name="accent"><option value="en-US" ${v.accent==='en-US'?'selected':''}>美式英语（用内置读音）</option><option value="en-GB" ${v.accent==='en-GB'?'selected':''}>英式英语（用浏览器自带朗读）</option></select></label><label class="field">语速<select name="rate">${[[.75,'慢一点'],[1,'正常'],[1.15,'快一点']].map(([r,n])=>`<option ${r===v.rate?'selected':''} value="${r}">${n}（${r} 倍）</option>`).join('')}</select></label><label class="field">浏览器朗读声音<select name="voiceURI"><option value="">自动选择</option>${Pronunciation.voices().map(w=>`<option value="${E(w.voiceURI)}" ${w.voiceURI===v.voiceURI?'selected':''}>${E(w.name)}</option>`).join('')}</select></label><p class="help">四级词库每个词都有内置美式读音；自己导入的词如果没有内置读音，会用浏览器自带的朗读。</p></section><div class="toolbar"><button type="submit" class="btn">保存设置</button>${B('试听一下','voice-test','','secondary')}</div></form><section class="panel" style="margin-top:25px">${panelTitle('save','备份你的词本')}<p class="help">云端同步会帮助 Lynn 在不同设备继续学习；也建议偶尔导出一份完整备份，把词本、设置、打卡和进度另外保存一份。${isIOS?'在 iPad 上导出时会弹出分享面板，选“存储到文件”就好。':''}</p><div class="toolbar" style="margin-top:17px">${B('导出完整备份','export')}${B('导入备份','import-backup','','secondary')}<input hidden type="file" id="backup-file" accept="application/json,.json"></div></section><div class="about"><p>中文释义和四级标记来自 ECDICT（MIT），内置四级词库 3,849 词，不代表所有考试资料完全一样。<a href="ECDICT-LICENSE.txt">词典许可</a>。读音是微软 Edge 朗读的 Emma 美式神经语音合成，不是真人录音。</p><p>复习用的是自适应间隔：刚学完过一会儿突击复测，隔天到期再测。同一天反复答对、刚看过答案就答对，都不会直接拉长复习间隔。</p></div>`);}
const plainShell=shell;
shell=function(content){let x=christmas(),f=x?null:festival();if(route==='home'){let active=deck(),settings=todaySettings(),stats=active&&M.stats(active,settings);const banner=x?window.LynnChristmas?.banner?.(stats,settings):f?window.LynnFestivals?.banner?.(stats,settings):'';if(banner)content=content.replace('<section class="hero home-hello">',()=>banner+'<section class="hero home-hello">');}return plainShell(content);};
function companionContext(stats){const d=deck(),plan=d?planInfo():null;return{route,lessonFinished:route==='study'&&d?.session?.phase==='done',date:M.day(),mood:state.moodLog?.[M.beijingDay(Date.now())]||null,plan:plan?{target:plan.target,selected:plan.selected,reason:plan.reason}:null,goalDone:!!(stats&&plan&&stats.newToday>=plan.target),newToday:stats?.newToday||0};}
let renderedDay='', renderedDue=0;
 // Keep home and report panels mounted while switching views so draft inputs survive.
let homeView=new URLSearchParams(location.search).get('room-style')==='christmas'?'room':'today', reportView='week', studyOrigin='home';
function viewPicker(group, options, current) {
  const bar=document.createElement('div');
  bar.className='view-picker';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label',group);
  for(const [id,title] of options){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.view=id;
    button.textContent=title;
    if (group==='首页分区') button.insertAdjacentHTML('afterbegin',navGlyph(id==='today'?'home':id));
    button.setAttribute('aria-pressed',String(id===current));
    bar.append(button);
  }
  return bar;
}
function updateReportTitle(main,view){
  const heading=main.querySelector('.page-heading');
  const copy={
    week:['学习周报','看看这一周学了哪些词，还有哪些需要再见一面。'],
    activity:['学习日历','查看每天的练习量，也可以补记昨天学过的词。'],
    mood:['心情日历','选中一天，回看彼此的记录，或补写自己的心情。']
  };
  heading.querySelector('.eyebrow').textContent={week:'WEEKLY REVIEW',activity:'LEARNING CALENDAR',mood:'OUR LITTLE DAYS'}[view];
  heading.querySelector('h1').textContent=copy[view][0];
  heading.querySelector('p').textContent=copy[view][1];
}
function syncSpaces(){
  const selected=route==='home'?homeView:'';
  if(selected==='room')window.LynnAssets.load('room-styles');
  const home=A.querySelector('nav [data-page=home]');
  if(route==='home' && home){
    if(selected==='today')home.setAttribute('aria-current','page');
    else home.removeAttribute('aria-current');
  }
  for(const button of A.querySelectorAll('[data-space]')){
    const current=button.dataset.space===selected;
    button.classList.toggle('active',current);
    if(current)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  A.querySelector('.shell').dataset.spaceView=selected;
}
function layoutPage(){
  syncSpaces();
  const main=A.querySelector('.main');
  if(route==='home'){
    main.dataset.view=homeView;
    const recent=main.querySelector('.recent-study');
    if(recent)showStudyDate(recent,M.beijingDay(Date.now()));
    const picker=viewPicker('首页分区',[['today','今日学习'],['together','彼此'],['room','3D 房间']],homeView);
    main.querySelector('.study-desk').before(picker);
    const invitation=main.querySelector('.christmas-card');
    // Keep the next lesson first, including in the keyboard reading order.
    if(invitation?.querySelector('[data-dismiss-invite]'))(main.querySelector('.desk-letters')||main.querySelector('.learning-focus')).after(invitation);
    const checkIn=main.querySelector('.daily-home');
    if(checkIn)main.querySelector('.home-hello')?.before(checkIn);
    const shortcuts=document.createElement('div');
    shortcuts.className='together-actions';
    if(main.querySelector('.mood-card')){
      const write=document.createElement('button');
      write.type='button';
      write.className='btn';
      write.textContent=state.moodLog?.[M.beijingDay(Date.now())]?'查看今日心情':'写下今天的心情';
      write.onclick=()=>{
        const card=main.querySelector('.mood-card');
        if(!card)return;
        card.tabIndex=-1;
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'start'});
      };
      shortcuts.append(write);
    }
    if(window.LynnSync?.connected?.()){
      shortcuts.insertAdjacentHTML('beforeend',B('心情日历','nav','data-page="report" data-open-mood','secondary'));
    }
    shortcuts.insertAdjacentHTML('beforeend','<button type="button" class="btn secondary" data-universe="home">✧ 小小宇宙</button>');
    picker.after(shortcuts);
    if(!window.LynnSync?.connected?.()){
      picker.querySelector('[data-view=together]').textContent='我的心情';
    }
  }else if(route==='report'){
    const sections=[['week','每周回顾'],['activity','学习日历']];
    if(main.querySelector('.mood-calendar')) sections.push(['mood','心情日历']);
    if(!sections.some(([key])=>key===reportView)) reportView='week';
    main.dataset.view=reportView;
    main.querySelector('.page-heading').after(viewPicker('周报分区',sections,reportView));
    updateReportTitle(main,reportView);
  }else if(route==='study'){
    const session=deck()?.session;
    if(!session)return;
    const phase=session.phase;
    const stages=session.kind==='learn'?['认识新词','回想自测','本组小结']:['回想自测','本组小结'];
    const step=phase==='learn'?0:phase==='quiz'?stages.length-2:stages.length-1;
    if(phase==='repair')stages[step]='错词巩固';
    const flow=document.createElement('ol');
    flow.className='study-path';
    flow.setAttribute('aria-label','本组学习进度');
    stages.forEach((title,i)=>{
      const item=document.createElement('li');
      item.textContent=(i<step?'✓':i+1)+'  '+title;
      if(i===step)item.setAttribute('aria-current','step');
      if(i<step)item.className='passed';
      flow.append(item);
    });
    main.querySelector('.page-heading')?.before(flow);
    const back=main.querySelector('.session-progress [data-page=home]');
    if(back && ['library','review','report'].includes(studyOrigin)){
      back.dataset.page=studyOrigin;
      back.textContent=studyOrigin==='report'?'返回周报':studyOrigin==='review'?'返回复习':'返回词本';
    }
    const result=main.querySelector('.result .card-actions');
    if (result && phase==='done' && studyOrigin==='report') {
      result.insertAdjacentHTML('afterbegin',B('返回周报','nav','data-page="report"','secondary'));
    }
    if(result && phase==='done' && studyOrigin==='review'){
      result.insertAdjacentHTML('afterbegin',B('返回复习','nav','data-page="review"','secondary'));
    }
  }else if(route==='review'){
    const session=deck()?.session;
    if(session && session.kind!=='learn' && session.phase!=='done'){
      const resume=document.createElement('div');
      resume.className='review-resume';
      resume.innerHTML='<strong>上次复习还没结束</strong>'+B('继续上次复习','resume');
      main.querySelector('.page-heading').after(resume);
    }
  }else if(route==='import'){
    if(!busy)main.querySelector('.page-heading')?.insertAdjacentHTML('beforebegin',B('← 返回词本','nav','data-page="library"','ghost compact'));
  }
}
A.addEventListener('click',event=>{
  const space=event.target.closest('[data-space]');
  if(space){
    const destination=space.dataset.space;
    if(route!=='home')A.querySelector('nav [data-page=home]')?.click();
    A.querySelector('.view-picker [data-view="'+destination+'"]')?.click();
    const target=destination==='room'?'.room-copy h2':'.view-picker [data-view="'+destination+'"]';
    const title=A.querySelector(target);
    const focus=title?.getClientRects().length?title:A.querySelector(destination==='today'?'.orbit-room':'nav [data-space="'+destination+'"]');
    focus?.focus({preventScroll:true});
    return;
  }
  const button=event.target.closest('.view-picker [data-view]');
  if(!button)return;
  const main=button.closest('.main');
  if(route==='home'){homeView=button.dataset.view;syncSpaces();}
  if(route==='report'){reportView=button.dataset.view;updateReportTitle(main,reportView);}
  main.dataset.view=button.dataset.view;
  if(route==='home'&&homeView==='room'){
    main.querySelector('.room-load-idle:not([hidden]) [data-companion-action="open-room"]')?.click();
  }
  for(const other of button.parentElement.children)other.setAttribute('aria-pressed',String(other===button));
  window.scrollTo(0,0);
});
function render(){
  if(busy && route!=='import')cancelImport();
  renderedDay=M.day();
  // Only share this render's counts. The daily target still comes from planInfo().
  const active=deck(), stats=active?M.stats(active,state.settings):null;
  renderedDue=stats?.due??0;
  ({home:homeV2,report:reportV2,library:()=>library(stats),import:importer,review:reviewV2,study,settings:settingsV2}[route]||homeV2)();
  A.querySelector('main .topline')?.after(saveNotice);
  if(route==='study'){prefetchNext();loadUsage();}
  trackQuestion();restoreStudyFocus();
  window.LynnCompanion?.render?.(companionContext(stats));
  window.LynnDaily?.render(route);layoutPage();
}
function confetti(n=90){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let box=document.createElement('div');box.className='confetti';box.setAttribute('aria-hidden','true');let colors=['#b48fdc','#ff8fb8','#ffd27a','#9fd8ff','#c9a8ef','#fff'];for(let i=0;i<n;i++){let p=document.createElement('i');p.style.left=Math.random()*100+'vw';p.style.background=pick(colors);p.style.animationDelay=Math.random()*1.2+'s';p.style.animationDuration=2.6+Math.random()*2+'s';p.style.transform=`rotate(${Math.random()*360}deg)`;if(Math.random()<.3)p.style.borderRadius='50%';box.appendChild(p);}document.body.appendChild(box);setTimeout(()=>box.remove(),5500);}
async function cet4(button){
  if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
  const original=state;
  const existing=state.decks.find(d=>d.sourceType==='builtin-cet4');
  try{
    if(existing)state.activeDeckId=existing.id;
    else{
      const rows=await LynnData.json('cet4.json');
      if(replacing||original!==state||(button&&!button.isConnected))return;
      const d=M.createDeck('大学英语四级 · CET-4',rows);
      d.sourceType='builtin-cet4';state.decks.push(d);state.activeDeckId=d.id;
    }
    retryBuiltin=false;
  }catch(err){
    if(button)throw err;
    retryBuiltin=true;
    render();
    A.querySelector('.learning-focus [data-action=cet4]')?.focus({preventScroll:true});
    return;
  }finally{
    if(button){button.disabled=false;button.removeAttribute('aria-busy');}
  }
  const stored=await save();route='home';render();return stored;
}
async function fill(rows=draft.rows,signal=controller?.signal){
  const missing=rows.filter(w=>!w.meaning&&w.word);
  if(missing.length){
    const results=await Dictionary.lookupMany(missing,{signal,onProgress:p=>{
      const el=document.getElementById('job-message');
      if(el&&!signal?.aborted)el.textContent=`正在补充中文 ${p.completed} / ${p.total}`;
    }});
    if(signal?.aborted)return;
    missing.forEach((w,i)=>{if(results[i]){w.meaning=results[i].meaning;w.phonetic=results[i].phonetic;}});
  }
  ExtractWords.audit(rows);
}
async function parse(text,title,signal){
  const rows=ExtractWords.audit(ExtractWords.parse(text,{mode:'wordlist'}));
  if(!rows.length)throw Error('没找到英文单词 😢 检查一下页码，或者勾选“强制当成扫描件识别”，也可以直接粘贴文字。');
  try{await fill(rows,signal);}
  catch(e){
    if(signal.aborted||e.name==='AbortError')throw e;
    toast('自动补中文没成功（'+why(e)+'），可以稍后点“自动补中文”再试。');
    ExtractWords.audit(rows);
  }
  if(signal.aborted)return;
  draft={title,rows,reviewOnly:false};editId=null;page=0;importPanel=null;
  fillNote();
}
function fillNote(){if(!LynnData.fileMode||!draft)return;let n=draft.rows.filter(w=>w.selected!==false&&w.word&&!w.meaning).length;if(n)toast(`双击打开时只能用四级词库补中文，还有 ${n} 个词要手动填一下（用网址打开能自动补全）。`);}
function download(name,text,type){let u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
async function saveFile(name,text,type){if(isIOS&&navigator.canShare&&typeof File==='function'){let f=new File([text],name,{type});if(navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return true;}catch(e){if(e.name==='AbortError')return false;}}}download(name,text,type);return true;}
async function speak(text,slow=false){
  const options=slow?{...state.settings,rate:state.settings.rate<=.75 ? .6 : .75}:state.settings;
  try{await Pronunciation.speak(text,options);}catch(e){toast(e.message||'这个设备暂时没法朗读');}
}
function tapLogo(){clearTimeout(logoTimer);logoTimer=setTimeout(()=>logoTaps=0,1600);if(++logoTaps>=5){logoTaps=0;toast('🤫 被你发现了！这个小词窝是黄科源专门给 Lynn 做的，背单词辛苦啦 💜');confetti(60);}}
A.addEventListener('click',e=>{let el=e.target.closest('[data-action]');if(!el)return;let action=el.dataset.action;if(!['rescue-start','quiz-next','install-app'].includes(action))return;e.stopImmediatePropagation();if(action==='rescue-start')start('rescue');else if(action==='quiz-next')nextQuiz();else if(action==='install-app'){if(standalone())return toast('小词窝已经安装好啦 ✓');if(!installPrompt)return toast(isIOS?'请点 Safari 的分享按钮，再选“添加到主屏幕”。':'请打开浏览器菜单，选择“安装应用”或“创建快捷方式”。');let prompt=installPrompt;installPrompt=null;prompt.prompt();prompt.userChoice.then(result=>{if(result.outcome==='accepted')toast('小词窝已经放到桌面啦 💜');else render();}).catch(()=>render());}},{capture:true});
A.addEventListener('click',e=>{if(e.target.closest('[data-action="nav"]')){clearAdvance();captureStudyTime();activeSince=Date.now();}},{capture:true});
A.addEventListener('click',async e=>{let el=e.target.closest('[data-action]');if(!el)return;let action=el.dataset.action;if(!['daily-plan','toggle-review','confirm-row','confirm-page','add-row','save-deck','edit'].includes(action))return;e.stopImmediatePropagation();try{if(action==='daily-plan'){let plan=M.setDailyPlan(state,el.dataset.mode,deck(),state.settings);if(!await save())return;render();toast(`今天按“${plan.plans.find(x=>x.mode===plan.selected).name}”节奏走，做到目标就休息 💜`);}else if(action==='toggle-review'){draft.reviewOnly=!draft.reviewOnly;page=0;render();}else if(action==='confirm-row'){draft.rows[+el.dataset.index].confirmed=true;render();}else if(action==='confirm-page'){let list=(draft.reviewOnly?draft.rows.filter(w=>w.needsReview&&!w.confirmed):draft.rows).slice(page*60,page*60+60);list.forEach(row=>{if(row.needsReview)row.confirmed=true;});render();}else if(action==='add-row'){let row={word:'',meaning:'',selected:true,confirmed:false};ExtractWords.audit([row]);draft.rows.push(row);draft.reviewOnly=false;page=Math.floor((draft.rows.length-1)/60);render();}else if(action==='save-deck'){let pending=draft.rows.filter(w=>w.selected!==false&&w.needsReview&&!w.confirmed);if(pending.length)return toast(`还有 ${pending.length} 条需要确认后才能保存。`);let rows=draft.rows.filter(w=>w.selected!==false&&w.word.trim());if(!rows.length)throw Error('至少留一个词吧～');const next=M.validate(state);let target=next.decks.find(d=>d.id===editId);if(target){M.updateDeckWords(target,rows);target.title=draft.title;}else{target=M.createDeck(draft.title,rows);next.decks.push(target);}next.activeDeckId=target.id;next.dailyPlan=null;await replaceLocal(next,{upload:true,success:()=>{draft=null;route='home';toast('词本存好啦，可以开背了 📚');}});}else if(action==='edit'){
  el.disabled=true;
  try{await ensureImportTools();}
  catch(err){if(el.isConnected)throw err;return;}
  finally{el.disabled=false;}
  if(!el.isConnected)return;
  let target=state.decks.find(d=>d.id===el.dataset.id),rows=target.words.map(w=>({...w,selected:true,confirmed:true}));ExtractWords.audit(rows);rows.forEach(w=>w.confirmed=true);draft={title:target.title,rows,reviewOnly:false};editId=target.id;page=0;route='import';render();}}catch(err){toast(why(err));}});
A.addEventListener('click',async e=>{let el=e.target.closest('[data-action]');if(!el||el.disabled)return;let action=el.dataset.action,d=deck(),s=d?.session;visible();try{
if(action==='show-greeting'||action==='show-release'){
  el.focus({preventScroll:true});
  if(action==='show-greeting')dailyWelcome(true);
  else window.LynnWelcome?.showRelease?.(window.LYNN_RELEASE,null,{force:true});
  return;
}
if(action==='nav'){if(el.dataset.logo)tapLogo();
const fromKeyboardNav=keyboardUI && el.closest('nav.nav');
if(el.dataset.page==='home')homeView='today';
if(el.dataset.page==='report' && route!=='study') weekView.offset=0;
if(el.dataset.page==='report')reportView=el.hasAttribute('data-open-mood')?'mood':el.hasAttribute('data-log-link')?'activity':'week';
route=el.dataset.page;Pronunciation.stop();save();render();if(!el.dataset.logo)window.scrollTo(0,0);
if(fromKeyboardNav){
  // Rendering replaces the whole sidebar. Continue at the chosen page, not the logo.
  const start=A.querySelector('main .page-heading h1')||A.querySelector('main');
  if(start){start.tabIndex=-1;start.focus({preventScroll:true});}
}
if(el.hasAttribute('data-show-makeup')){
  const card=A.querySelector('.makeup-card');
  if(card){
    card.open=true;
    card.scrollIntoView({block:'center'});
    card.querySelector('input')?.focus({preventScroll:true});
  }
}}else if(action==='cet4')await cet4(el);else if(action==='select'){
  const selected=state.decks.find(d=>d.id===el.dataset.id);
  if(!selected)return;
  const buttons=A.querySelectorAll('[data-action=select]');
  buttons.forEach(btn=>{btn.disabled=true;});
  el.setAttribute('aria-busy','true');
  state.activeDeckId=selected.id;
  // Opening a different book must also survive a refresh at the first visible card.
  const stored=await save();
  buttons.forEach(btn=>{btn.disabled=false;});
  el.removeAttribute('aria-busy');
  if(!el.isConnected||deck()!==selected)return;
  if(!stored){render();return;} // Keep the pending choice for the existing retry/export controls.
  homeView='today';
  if(selected.session && selected.session.phase!=='done'){
    studyOrigin='library';route='study';render();autoSpeak();
  }else{route='home';render();toast('词本已选好，按今天的节奏开始吧');}
  window.scrollTo(0,0);
}else if(action==='learn')start('learn');else if(action==='review-start')start('review');else if(action==='mistakes-start')start('mistakes');else if(action==='resume'){studyOrigin=route;route='study';render();autoSpeak();window.scrollTo(0,0);}else if(action==='speak'||action==='speak-slow')await speak(word(d,el.dataset.id).word,action==='speak-slow');else if(action==='voice-test')await speak('Happy learning, Lynn!');else if(action==='draft-speak')await speak(draft.rows[+el.dataset.index].word);else if(action==='poke'){pokes++;let b=document.getElementById('bubble');if(b){b.textContent=pokes===10?'好啦，被你戳出秘密了：是黄科源派我来盯着你背单词的 🤫':pokes>10?'你已经戳了我 '+pokes+' 下了！说好的背单词呢 😤':pick(POKES);b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');}el.classList.remove('wiggle');void el.offsetWidth;el.classList.add('wiggle');}else if(action==='blow'){el.classList.add('blown');let w=document.getElementById('wish');if(w)w.hidden=false;confetti(120);}else if(action==='dismiss-tip'){local.set(el.dataset.tip,1);render();}else if(action==='snooze-backup'){local.set('backupSnooze',Date.now()+3*864e5);render();}else if(action==='reveal'){s.revealed=true;M.see(d,s.ids[s.index],state.settings);M.markStudyDay(state);save();render();}else if(action==='learn-next'){if(s?.phase!=='learn'||!s.revealed)return;if(++s.index>=s.ids.length)beginQuiz(d,s);else s.revealed=false;await showSavedStep(s,el);}else if(action==='recall'){s.recalled=true;save();render();}else if(action==='unknown'){s.recalled=true;submit(s.ids[s.index],true);}else if(action==='self-right'){submit(s.ids[s.index],false);}else if(action==='answer'&&s.recalled)submit(el.dataset.id,s.guessed);else if(action==='retry'){if(s?.phase!=='repair')return;s.ids=[...s.wrongIds];s.wrongIds=[];s.round++;s.index=0;s.phase='learn';s.revealed=false;s.selected=null;s.options=null;s.recalled=false;await showSavedStep(s,el);}else if(action==='parse-file'||action==='parse-text'){
  if(action==='parse-file'&&!file)return toast('先选一个 PDF 或图片哦');
  const opts={fromPage:+document.getElementById('from-page').value||1,toPage:+document.getElementById('to-page').value||null,forceOCR:document.getElementById('force-ocr').checked};
  const text=action==='parse-text'?document.getElementById('paste-text').value:null;
  if(text!==null&&!text.trim())return toast('先粘贴一些单词进来吧');
  await runImport(async signal=>{
    await ensureImportTools();
    if(signal.aborted)return;
    const result=text!==null?{text}:await ImportEngine.read(file,{...opts,signal,onProgress:p=>{
      const el=document.getElementById('job-message');
      if(el&&!signal.aborted)el.textContent=p.message||'正在识别…';
    }});
    if(signal.aborted)return;
    await parse(result.text,text!==null?'我的单词表':file.name.replace(/\.[^.]+$/,'')||'我的单词表',signal);
    if(!signal.aborted&&result.warnings?.length)toast(result.warnings.join('；'));
  });
}else if(action==='cancel'){cancelImport();render();}
else if(action==='fill'){await runImport(async signal=>{await fill();if(!signal.aborted)fillNote();});}
else if(action==='add-row'){draft.rows.push({word:'',meaning:'',selected:true});page=Math.floor((draft.rows.length-1)/60);render();}else if(action==='prev'||action==='next'){page+=action==='next'?1:-1;render();}else if(action==='discard'){if(confirm('不要这份词表了吗？改过的内容不会保存。')){draft=null;editId=null;render();}}else if(action==='csv'){let target=state.decks.find(d=>d.id===el.dataset.id),q=s=>'"'+String(s).replace(/"/g,'""')+'"';await saveFile(target.title.replace(/[\\/:*?"<>|]+/g,'-').slice(0,80)+'.csv','﻿英文,中文\r\n'+target.words.map(w=>[q(w.word),q(w.meaning)].join(',')).join('\r\n'),'text/csv');}else if(action==='export'){if(await saveFile(`Lynn-词本备份-${M.day()}.json`,M.exportBackup(state),'application/json')){local.set('backupAt',Date.now());toast('备份好啦 💾 记得把文件存到安全的地方');if(route==='home')render();}}else if(action==='import-backup')document.getElementById('backup-file').click();}catch(err){if(err.name!=='AbortError')toast(why(err));}});
A.addEventListener('click',e=>{let el=e.target.closest('[data-action="festival-gift"]');if(!el)return;let gift=window.LynnFestivals?.receive?.();if(gift){confetti(70);render();toast(gift.toast);}});
A.addEventListener('click',async e=>{let el=e.target.closest('[data-action="christmas-music"]');if(!el)return;let playing=await window.LynnChristmas?.toggleMusic?.();render();toast(playing?'圣诞音乐响起来啦 🎄':'圣诞音乐暂停了');});
A.addEventListener('keydown',e=>{if(e.target.dataset?.action==='blow'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.target.click();}});
A.addEventListener('change',async e=>{let t=e.target;if(t.id==='pdf-file'){file=t.files[0];render();}else if(t.dataset.row!==undefined){let row=draft.rows[+t.dataset.row];row[t.dataset.field]=t.type==='checkbox'?t.checked:t.value;}else if(t.id==='draft-title')draft.title=t.value;else if(t.id==='guessed'){deck().session.guessed=t.checked;save();}else if(t.id==='backup-file'){try{let f=t.files[0];if(!f)return;if(f.size>30*1024*1024)throw Error('备份文件太大了');let next=M.importBackup(await f.text());if(confirm('导入会替换这台设备上的全部词本和进度。确定吗？')){await replaceLocal(next,{upload:true,success:()=>toast('备份恢复好啦 ✓')});}}catch(err){toast(why(err));}finally{t.value='';}}});
A.addEventListener('change',e=>{let t=e.target;if(t.dataset.row===undefined||!['word','meaning'].includes(t.dataset.field)||!draft)return;let row=draft.rows[+t.dataset.row];row.confirmed=false;ExtractWords.audit([row]);render();});
A.addEventListener('submit',async e=>{if(e.target.id!=='settings-form')return;e.preventDefault();e.stopImmediatePropagation();try{let f=new FormData(e.target);state.settings=M.validatedSettings({dailyTarget:+f.get('dailyTarget'),batchSize:+f.get('batchSize'),delayMinutes:+f.get('delayMinutes'),rate:+f.get('rate'),accent:f.get('accent'),voiceURI:f.get('voiceURI'),autoPlay:f.get('autoPlay')==='on',autoAdvance:f.get('autoAdvance')==='on'});const fixed=f.has('fixedGoal');
if(fixed&&state.wordGoal?.daily!==state.settings.dailyTarget)M.setWordGoal(state,state.settings.dailyTarget,'daily');
else if(!fixed&&state.wordGoal?.daily)M.setWordGoal(state,0,'auto');
if(await save()){render();toast(fixed?'每天固定 '+state.settings.dailyTarget+' 个新词，今天起生效':'设置保存好啦 ✓');}}catch(err){toast(err.message);}},{capture:true});
document.addEventListener('dragover',e=>{if(route==='import'&&!busy&&!draft&&e.dataTransfer?.types?.includes('Files')){e.preventDefault();document.querySelector('.dropzone')?.classList.add('dragover');}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.querySelector('.dropzone')?.classList.remove('dragover');});
document.addEventListener('drop',e=>{if(route!=='import'||busy||draft)return;e.preventDefault();let f=e.dataTransfer?.files?.[0];if(f){file=f;render();toast('收到文件啦，点“开始识别”就好 ✨');}});
let keyboardUI=false;
document.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.altKey)keyboardUI=true;},true);
document.addEventListener('pointerdown',e=>{keyboardUI=false;const more=A.querySelector('.nav-more[open]');if(more&&!more.contains(e.target))more.open=false;},true);
document.addEventListener('focusin',e=>{
  const more=A.querySelector('.nav-more[open]');
  if(more&&!more.contains(e.target))more.open=false;
});
function restoreStudyFocus(){
  if(!keyboardUI||route!=='study')return;
  const next=['reveal','learn-next','recall','quiz-next','answer','self-right','retry'].map(a=>A.querySelector(`[data-action="${a}"]:not(:disabled)`)).find(Boolean);
  if(!next)return;
  next.focus({preventScroll:true});
  const box=next.getBoundingClientRect();
  if(box.top<6||box.bottom>innerHeight-(matchMedia('(max-width:800px)').matches?76:12)){
    next.scrollIntoView({block:'nearest',behavior:'instant'});
  }
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&A.querySelector('.nav-more[open]')){const more=A.querySelector('.nav-more');more.open=false;more.querySelector('summary').focus();e.preventDefault();return;}if(e.defaultPrevented||e.repeat||e.isComposing||document.querySelector('[aria-modal="true"]')||route!=='study'||document.body.classList.contains('message-open')||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;let q=sel=>A.querySelector(sel),hit=sel=>{let b=q(sel);if(b&&!b.disabled){e.preventDefault();b.click();return true;}};if(e.key===' '||e.key==='Enter'){if(e.target.closest?.('button,a,summary,[role="button"]'))return;hit('[data-action="reveal"]')||hit('[data-action="learn-next"]')||hit('[data-action="recall"]')||hit('[data-action="quiz-next"]')||hit('[data-action="retry"]');}else if(/^[1-4]$/.test(e.key)){hit(`.choices .choice:nth-child(${e.key})`);}else if(e.key==='r'||e.key==='R'){hit(e.shiftKey?'[data-action="speak-slow"]':'[data-action="speak"]');}});
// Keep keyboard users on the same action when a new day refreshes the desk.
// Do not restore focus across navigation, practice steps, forms or dialogs.
function renderAfterClockChange(){
  // There is no live desk before the first verified render. The startup
  // path reads today's date after the gate is dismissed.
  if(!renderedDay||A.inert)return;
  const active=document.activeElement;
  const primary=route==='home'&&A.querySelector('.focus-cta');
  const slot=route==='home'&&A.contains(active)&&['.focus-cta','.year-open'].find(s=>active.matches(s));
  render();
  // The festival and its opener change at midnight. Keep the delegated
  // study action stable only if the label, action and attributes still match.
  if(primary){
    const next=A.querySelector('.focus-cta');
    if(next?.isEqualNode(primary))next.replaceWith(primary);
  }
  if(slot)queueMicrotask(()=>{
    if(!document.hidden&&route==='home'&&document.activeElement===document.body)
      A.querySelector(slot)?.focus({preventScroll:true});
  });
}
// Until the first study render there is no session to save or redraw. In particular,
// do not write the unopened snapshot on a tab switch while the password is pending.
document.addEventListener('visibilitychange',()=>{
  if(!renderedDay)return;
  if(document.hidden){
    if(replacing)return;
    questionStartedAt=null;captureStudyTime(true);visible();save();window.Pronunciation?.stop();
  }else{
    activeSince=Date.now();
    if(route==='review'||route==='report'||(route==='home'&&(renderedDay!==M.day()||renderedDue!==(deck()?M.stats(deck()).due:0))))renderAfterClockChange();
  }
});
setInterval(()=>{
  if(replacing||!renderedDay||document.hidden)return;
  if(route==='home'&&renderedDay!==M.day()&&homeView==='today'&&!A.querySelector('textarea:focus,input:focus,dialog[open]'))renderAfterClockChange();
  if(route==='study'){captureStudyTime();save();}
  else if(route==='review'&&!A.querySelector('details[open]'))render();
},60000);
if(birthday())document.title='🎂 生日快乐 Lynn！· Lynn的小词窝';
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;if(renderedDay&&route==='home')render();});
window.addEventListener('appinstalled',()=>{installPrompt=null;local.set('installTip',1);if(!renderedDay)return;render();toast('小词窝已经安装到桌面啦 💜');});
 window.addEventListener('lynn-mood-submit',async event=>{if(replacing)return;try{let {level,note,orbit}=event.detail||{};const moodDraft=window.LynnLetters?.read('mood'),now=Date.now(),date=M.beijingDay(now);let entry=M.recordMood(state,level,note,now,date),mode=M.moodMode(level);if(deck()&&planInfo().selected!=='custom')M.setDailyPlan(state,mode,deck(),state.settings);if(!await save())return;window.LynnLetters?.clear('mood',moodDraft);render();try{
    const saved=await window.LynnSync?.saveMood?.(level,entry.note,date);
    if(!saved)return toast('心情已保存在本机，登录后可在心情日历同步星星。');
    const message=await window.LynnMoodStar?.sync(date,...(await orbit||[]));
    if(message)return toast(message);
  }catch(_){return toast('心情已保存在本机，云端和星星未同步，请在心情日历重试。');}toast(mode==='light'?'今天的任务已经变轻，完成这些就可以休息啦 💜':mode==='sprint'?'收到今天的好状态，累了也可以随时停下来。':'按舒服的节奏走，今天不用赶。');}catch(err){toast(why(err));}});
function start(kind, items) {
  clearAdvance();
  const weekly = kind === 'weekly';
  const d = weekly ? state.decks.find(item => item.id === items[0].source) : deck();
  if(!d)return toast('先加入一个词本吧～');if(d.session&&d.session.phase!=='done'&&!confirm('上一组还没练完。要开始新的一组吗？已经记录的进度不会丢。'))return;const settings=todaySettings();
  const ids=weekly ? items.map(item => item.id).filter(id => word(d,id)?.meaning.trim()) :
    (kind==='review'?M.reviewBatch(d,window.DuoCurve?.enabled?10:20):kind==='mistakes'?mistakes(d).slice(0,20):kind==='rescue'?M.rescueWords(state,d).map(item=>item.word):M.nextNewWords(d,settings,Date.now(),state.settings.batchSize)).map(w=>w.id);if(!ids.length)return toast(kind==='review'?'暂时没有要复习的词 🎉':kind==='rescue'?'今天需要急救的词已经处理完啦 ✓':kind==='mistakes'?'错词本是空的，太棒了 🌈':'今天的任务完成啦，可以放心休息 💜');
  if (weekly) state.activeDeckId=d.id;
  if(route!=='study')studyOrigin=route;
  let learn=kind==='learn';d.session={kind:learn?'learn':kind==='rescue'?'rescue':'review',name:weekly?'周报错词回练':kind==='mistakes'?'错词强化':kind==='rescue'?'今日错词急救':'',phase:learn?'learn':'quiz',primaryIds:[...ids],allIds:[...ids],ids:learn?[...ids]:M.shuffle(ids),index:0,revealed:false,recalled:false,selected:null,guessed:false,options:null,wrongIds:[],firstCorrect:0,firstTotal:0,round:0};route='study';activeSince=Date.now();questionKey='';save();render();autoSpeak();window.scrollTo(0,0);}
function nextQuiz(){clearAdvance();let d=deck(),s=d?.session;if(!s||s.phase!=='quiz'||s.selected===null)return;if(s.index+1<s.ids.length){s.index++;s.selected=null;s.recalled=false;s.options=null;s.guessed=false;}else{s.phase=s.wrongIds.length?'repair':'done';if(s.phase==='done'&&s.kind==='rescue')M.markRescueDone(state,s.primaryIds);}return showSavedStep(s,A.querySelector('[data-action="quiz-next"]'));}
function submit(id,guessed=false){let d=deck(),s=d.session,w=word(d,s.ids[s.index]);if(s.phase!=='quiz'||s.selected!==null)return;clearAdvance();let right=id===w.id&&!guessed,now=Date.now(),responseMs=!s.round&&questionStartedAt!==null&&!document.hidden?Math.max(0,now-questionStartedAt):null;s.selected=id||w.id;s.guessed=guessed;cheer=right?pick(RIGHT):guessed?'猜对也算猜，等会儿再考你一次～':pick(WRONG);M.answer(d,w.id,right,state.settings,now,{responseMs,repair:s.round>0,confusedWith:!right&&id!==w.id?id:null});M.recordDailyAnswer(state,right,now,d.id,w.id);if(!s.round){s.firstTotal++;if(right)s.firstCorrect++;}if(!right&&!s.wrongIds.includes(w.id))s.wrongIds.push(w.id);save();render();
if(!right || state.settings.autoAdvance===false){
  const feedback=A.querySelector('.feedback');
  if(feedback && feedback.getBoundingClientRect().bottom>innerHeight-100){
    feedback.scrollIntoView({block:'center'});
  }
}
if(state.settings.autoPlay)quietSpeak(w.word);if(right&&state.settings.autoAdvance!==false){let button=A.querySelector('[data-action="quiz-next"]');if(button){button.disabled=true;button.textContent=s.index+1<s.ids.length?'答对啦，马上下一题…':'答对啦，马上看成绩…';}let answeredIndex=s.index;advanceTimer=setTimeout(()=>{let current=deck()?.session;if(route==='study'&&current===s&&current.phase==='quiz'&&current.index===answeredIndex&&current.selected!==null)nextQuiz();},850);}}
function trackQuestion(){
  if(route!=='study'){questionStartedAt=null;return;}
  const s=deck()?.session;
  if(!s||s.phase!=='quiz'||s.selected!==null)return;
  const key=`${s.round}:${s.index}:${s.ids[s.index]}`;
  if(key!==questionKey){questionKey=key;questionStartedAt=document.hidden?null:Date.now();}
}
function homeV2(){home();let d=deck(),rescue=d?M.rescueWords(state,d):[];if(rescue.length){let section=document.createElement('section');section.className='rescue-card panel';section.innerHTML=`<div class="rescue-icon">🩹</div><div><span class="tag">今日错词急救 · ${rescue.length} 个</span><h2>先把最容易卡住的词照顾好</h2><p>${rescue.slice(0,3).map(item=>`${E(item.word.word)}（${E(item.reasons[0])}）`).join('、')}${rescue.length>3?' 等':''}</p></div>${B('开始急救 →','rescue-start')}`;let target=A.querySelector('.today-card')||A.querySelector('.stats');target?.parentNode.insertBefore(section,target);}if(installPrompt&&!standalone()&&!local.get('installTip')){let tip=document.createElement('div');tip.className='notice tip install-tip';tip.innerHTML=`<span>📲 把小词窝安装到桌面，下次可以从图标打开。</span><span class="tip-actions">${B('安装到桌面','install-app','','compact')}${B('暂时不用','dismiss-tip','data-tip="installTip"','ghost compact')}</span>`;A.querySelector('.hero')?.insertAdjacentElement('beforebegin',tip);}}
function reviewV2(){review();let d=deck(),rescue=d?M.rescueWords(state,d):[];let section=document.createElement('section');section.className=`panel rescue-panel ${rescue.length?'':'is-clear'}`;section.innerHTML=rescue.length?`<div class="section-head"><div><span class="tag">每天只安排 5～10 个</span><h2>错词专项急救</h2><p class="help">连续答错、反应偏慢或总是混淆的词，会自动来到这里。</p></div>${B(`开始急救 · ${rescue.length} 词`,'rescue-start')}</div><div class="rescue-list">${rescue.map(item=>`<article><strong>${E(item.word.word)}</strong><span>${item.reasons.map(E).join(' · ')}</span></article>`).join('')}</div>`:'<h2>今天没有需要急救的词</h2>';const anchor=A.querySelector(rescue.length?'.page-heading':'.review-spread');
  anchor?.insertAdjacentElement('afterend',section);}
window.LynnCalendarSave=async ({level,note,date})=>{
  if(replacing||!state||!window.LynnSync?.saveMood)throw Error('请先登录小词窝。');
  const entry=M.recordMood(state,level,note,Date.now(),date);
  if(date===M.beijingDay(Date.now())&&deck()&&planInfo().selected!=='custom')M.setDailyPlan(state,M.moodMode(level),deck(),state.settings);
  if(!await save())throw Error('本机保存失败，请保留草稿并重试。');
  if(!await window.LynnSync.saveMood(level,entry.note,date))throw Error('请重新登录后重试。');
};
function makeupCard(section){
  const date=M.addDays(M.beijingDay(Date.now()),-1),old=state.wordMakeups?.[date];
  const card=document.createElement('details');
  card.className='makeup-card';
  const recorded=state.studyDays.includes(date);
  card.innerHTML='<summary>🔥 连续 '+M.streak(state).count+' 天 · '+(recorded?'昨天已学习':old?'昨天已补记 '+old.count+' 词':'补记昨天的单词')+'</summary>'+
    '<p class="help">'+date+'（北京时间） · '+(recorded?'已自动记录，无需补记。':'填写昨天实际背过的词数。补记可接续火花，不改变今日目标、答题记录或复习安排。')+'</p>';
  if(!recorded){
    const form=document.createElement('form');
    form.innerHTML='<label>昨天背了 <input type="number" inputmode="numeric" min="1" max="50000" required step="1"> 个词</label><button type="submit">'+(old?'修改补记':'确认补记')+'</button><small role="status"></small>';
    const input=form.querySelector('input'),btn=form.querySelector('button'),status=form.querySelector('small');
    input.value=old?.count||'';
    form.onsubmit=async event=>{
      event.preventDefault();
      if(replacing||btn.disabled)return;
      btn.disabled=true;
      try{
        const count=input.valueAsNumber;
        M.makeUpYesterday(state,date,count);
        if(!await save())throw Error('本机未保存，请重试。');
        if(section.isConnected){
          const pos=window.scrollY;render();window.scrollTo(0,pos);
          toast('已补记 '+date+' 的 '+count+' 词，连续 '+M.streak(state).count+' 天 🔥');
        }
      }catch(e){status.textContent=e.message;}finally{btn.disabled=false;}
    };
    card.append(form);
  }
  section.append(card);
}
function reportV2(){report();let calendar=M.activityCalendar(state),level=cell=>state.wordMakeups?.[cell.date]?'manual':cell.attempts>=30?'high':cell.attempts>=12?'mid':cell.attempts||cell.minutes?'low':'none',section=document.createElement('section');section.className='panel activity-panel';section.innerHTML=`<div class="section-head"><div><span class="tag">${calendar.label}</span><h2>🗓️ 学习趋势日历</h2><p class="help">颜色只表示当天学习量，不排名，也不把休息标成失败。</p></div></div><div class="activity-weekdays">${['日','一','二','三','四','五','六'].map(day=>`<span>${day}</span>`).join('')}</div><div class="activity-calendar">${calendar.cells.map(cell=>`<div class="activity-day ${cell.inMonth?'':'outside'} ${cell.today?'today':''} is-${level(cell)}" title="${cell.date} · ${cell.attempts} 次练习 · 正确率 ${cell.accuracy===null?'—':Math.round(cell.accuracy*100)+'%'} · ${cell.minutes} 分钟"><span>${+cell.date.slice(8,10)}</span>${state.wordMakeups?.[cell.date]?`<small>补记<br>${state.wordMakeups[cell.date].count}词</small>`:cell.attempts?`<small>${cell.attempts}题<br>${cell.accuracy===null?'':Math.round(cell.accuracy*100)+'%'}</small>`:''}</div>`).join('')}</div><div class="calendar-legend"><span>休息</span><i class="low"></i><i class="mid"></i><i class="high"></i><span>练得多一些</span></div>`;makeupCard(section);A.querySelector('.week-report')?.insertAdjacentElement('afterend',section);}
function settingsV2(){settings();
const goalForm=A.querySelector('#settings-form');
goalForm.elements.dailyTarget.oninput=()=>{goalForm.elements.fixedGoal.checked=true;};
let audio=A.querySelector('.settings-grid section:nth-of-type(2)');if(audio){let label=document.createElement('label');label.className='check big-check';label.innerHTML=`<input name="autoAdvance" type="checkbox" ${state.settings.autoAdvance!==false?'checked':''}>答对后自动跳到下一题`;audio.querySelector('.big-check')?.insertAdjacentElement('afterend',label);let help=document.createElement('p');help.className='help';help.textContent='关闭后答案会一直停留，直到手动继续；下一题读音仍会提前缓存。';label.insertAdjacentElement('afterend',help);}let install=document.createElement('section');install.className='panel install-panel';install.innerHTML=`<div><h2>📲 安装到桌面</h2><p class="help">${standalone()?'已经安装好，可以像 App 一样独立打开。':isIOS?'在 Safari 点“分享”，再选“添加到主屏幕”。':installPrompt?'安装后可以从桌面图标打开，进入时仍需验证同步密码。':'可在浏览器菜单中选择“安装应用”或“创建快捷方式”。'}</p></div>${!standalone()?B('安装小词窝','install-app','','secondary'):''}`;A.querySelector('.about')?.insertAdjacentElement('beforebegin',install);}
// Spelling and voice selection are tiny; the example corpus is only needed
// when a card or dictionary match can actually display it.
const usageURL='word-usage.js?v=flow86';
const usageRetry='<button type="button" class="btn secondary compact" style="width:auto;min-width:0;min-height:40px" data-usage-retry>例句未加载 · 重试</button>';
let afterUsage,usageLoading=false,usageFailed=false,failedWord,usedAutomaticRetry=false;
function activeLearningWord(){
  const s=route==='study'&&deck()?.session;
  return s?.phase==='learn'?s.ids[s.index]:null;
}
// No gate, Care or imported deck prefetch. Keep execution on demand.
window.addEventListener('lynn-home-rendered',function prepareUsage(){
  let sw;
  try { sw=navigator.serviceWorker; } catch { return; }
  const eligible=()=>window.LynnSync.connected() && deck()?.sourceType==='builtin-cet4';
  if(!sw || !eligible())return;
  window.removeEventListener('lynn-home-rendered',prepareUsage);
  let sent;
  const prepare=()=>{
    const control=sw.controller;
    if (!control || control===sent || document.hidden || navigator.onLine===false ||
        navigator.connection?.saveData || !eligible() || usageFailed || usageLoading) return;
    // A quick first card can finish before this tab has a worker. Let the
    // new controller adopt the public file, reusing the HTTP cache if present.
    try { control.postMessage({prepareUsage:usageURL}); sent=control; } catch { /* optional */ }
  };
  const idle=()=>{
    sw.addEventListener?.('controllerchange', prepare);
    window.addEventListener('online', prepare);
    document.addEventListener('visibilitychange', prepare);
    afterUsage=prepare;
    prepare();
  };
  if(window.requestIdleCallback)window.requestIdleCallback(idle,{timeout:1500});
  else setTimeout(idle,200);
});
function usageHTML(w,deckId){
  if(window.VocabUsage?.html)return window.VocabUsage.html(w);
  loadUsage();
  return `<div data-await-usage="${E(w.id)}"${deckId?` data-usage-book="${E(deckId)}"`:''}>${usageFailed?usageRetry:''}</div>`;
}
function loadUsage(){
  if(window.VocabUsage?.html||usageLoading)return;
  if(usageFailed){
    // One more opportunity on a new card, never a retry loop on each render.
    const next=activeLearningWord();
    if(usedAutomaticRetry||!failedWord||!next||next===failedWord||
       document.hidden||navigator.onLine===false)return;
    usedAutomaticRetry=true;
    usageFailed=false;
  }
  usageLoading=true;
  const script=document.createElement('script');
  script.src=usageURL;
  script.fetchPriority='low';
  script.onload=script.onerror=()=>{
    usageLoading=false;
    usageFailed=!window.VocabUsage?.html;
    if(usageFailed){failedWord=activeLearningWord();script.remove();}
    else afterUsage?.();
    // Resolve only slots still on screen, never a captured card or a previous answer.
    for(const slot of A.querySelectorAll('[data-await-usage]')){
      if(!window.VocabUsage?.html){
        slot.innerHTML=usageRetry;
        continue;
      }
      const book=slot.dataset.usageBook?state.decks.find(d=>d.id===slot.dataset.usageBook):deck();
      const w=book?.words.find(item=>String(item.id)===slot.dataset.awaitUsage);
      if(w)slot.innerHTML=window.VocabUsage.html(w);
    }
  };
  document.head.append(script);
}
// Not a study action: retry must not call visible(), save(), or submit().
A.addEventListener('click',e=>{
  if(!e.target.closest('[data-usage-retry]')||usageLoading)return;
  for(const button of A.querySelectorAll('[data-usage-retry]')){
    button.disabled=true;button.textContent='正在加载例句…';
  }
  usageFailed=false;
  loadUsage();
});
async function initSync(){
  window.LynnSync.init({model:M,getState:()=>state,getSavedState:()=>replacing||failedReplacement||failedSave?null:committed,getPresence:()=>({studying:route==='study'}),applyState:replaceLocal,notify:toast});
  await window.LynnSync.bootstrap();
  connectDuo();
}
// A local read failure is not an empty deck. Never reconcile a made-up
// snapshot, or register a second set of sync listeners after a network error.
try{state=await M.load();committed=M.validate(state);}
catch{entryError('暂时读不到本机进度，已暂停同步。请检查浏览器的存储权限，关闭其他学习页后重试。');return;}
try{await initSync();}
catch{entryError('验证入口暂时没有准备好，请重新加载。');return;}
if(!state.decks.length)await cet4();else render();
if(!retryBuiltin)openingWelcome();
window.LynnSync?.showSetup?.();
if(birthday()&&!window.LynnYearlight)toast('🎂 今天是 Lynn 的生日！小紫怪准备了一点小惊喜');
if(!/Firefox/.test(navigator.userAgent))navigator.storage?.persist?.().catch(()=>{});
// A failed first install must not require signing in again. Do nothing on
// the password screen or while hidden; never retry on a polling timer.
function arrangeOffline(){
  let sw;
  try { sw=navigator.serviceWorker; } catch { return; }
  if(!sw?.register || !/^https?:$/.test(location.protocol))return;
  const reconnect=()=>window.addEventListener('online',install,{once:true});
  async function install(){
    if(document.hidden)return document.addEventListener('visibilitychange',install,{once:true});
    if(navigator.onLine===false)return reconnect();
    try{
      const reg=await sw.register('sw.js');
      const worker=reg?.installing;
      if(!worker || reg.active)return;
      // Registration can resolve just before the installer loses connectivity.
      function changed(){
        if(worker.state==='installing')return;
        worker.removeEventListener('statechange',changed);
        if(worker.state==='redundant')reconnect();
      }
      worker.addEventListener('statechange',changed);
      changed();
    }catch{reconnect();}
  }
  const later=()=>setTimeout(install,1500);
  if(document.readyState==='complete')later();
  else window.addEventListener('load',later,{once:true});
}
arrangeOffline();
})();
