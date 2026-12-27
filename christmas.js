(function (root) {
  'use strict';

  const TIME_ZONE = 'Asia/Shanghai';
  const APPLE_PREFIX = 'lynn:christmasApple:';
  const MUSIC_KEY = 'lynn:christmasMusicEnabled';
  const MUSIC_SRC = 'assets/christmas/jingle-bells.mp3';
  let music = null;
  let musicArmed = false;
  const DAYS = {
    21: {stage:'week',label:'12 / 21 · 初雪',salutation:'圣诞周到了',name:'Lynn',title:'第一盏灯，留给你点亮',blessing:'窗外的小镇落了雪，树下的小火车也准备出发了。',signOff:'忙完了，来听听雪落下的声音。'},
    22: {stage:'week',label:'12 / 22 · 冬至',salutation:'冬至快乐',name:'Lynn',title:'最长的夜，亮着暖暖的灯',blessing:'冬至记得吃点热乎的。过了今晚，白天就一点点变长了。',signOff:'愿你今天手心暖暖，心里也暖暖。'},
    23: {stage:'week',label:'12 / 23 · 圣诞前奏',salutation:'冬日快乐',name:'Lynn',title:'明晚，有一颗平安果',blessing:'平安果已经包好了。今晚先去阳台看看，山谷里的灯亮了几盏？',signOff:'明天再来拆礼物吧。'},
    24: {stage:'eve',label:'12 / 24 · 平安夜',salutation:'平安夜快乐',name:'童雯凌',title:'今晚，先把平安送给你',blessing:'愿你今晚有热饮、有好梦，也有人把你的平安认真放在心上。',signOff:'平安果已经准备好，只等你收下。'},
    25: {stage:'day',label:'12 / 25 · CHRISTMAS DAY',salutation:'圣诞快乐',name:'Lynn',title:'圣诞节，愿快乐准时抵达',blessing:'愿你的冬天被喜欢的事、想见的人和越来越熟的单词填满。',signOff:'今天可以认真背词，也可以认真开心。'},
    26: {stage:'week',label:'12 / 26 · 圣诞周',salutation:'冬日快乐',name:'童雯凌',title:'把昨天的快乐，再留久一点',blessing:'愿圣诞节过去以后，温暖没有立刻散场，好心情继续陪你向前。',signOff:'节日会过去，认真生活的光不会。'},
    27: {stage:'week',label:'12 / 27 · 圣诞周',salutation:'今天也要开心',name:'Lynn',title:'今天也有一份小小的冬日祝福',blessing:'愿你遇到的难题都有答案，记不住的单词也愿意再回来一次。',signOff:'慢慢来，冬天很长，进步也正在发生。'},
    28: {stage:'week',label:'12 / 28 · 圣诞周',salutation:'冬日安好',name:'童雯凌',title:'给忙碌留一点柔软的位置',blessing:'愿你今天做完该做的事，也给自己留一点发呆、喝热饮和开心的时间。',signOff:'认真努力的人，也值得被温柔照顾。'},
    29: {stage:'week',label:'12 / 29 · 圣诞周',salutation:'晚上好',name:'Lynn',title:'今年快要翻到最后几页了',blessing:'愿这一年的遗憾轻一点，收获多一点，想完成的事情都在慢慢靠近。',signOff:'今天背下的词，也算写给明年的礼物。'},
    30: {stage:'week',label:'12 / 30 · 圣诞周最后一天',salutation:'圣诞周快乐',name:'童雯凌',title:'收好最后一份圣诞周祝福',blessing:'愿你带着这一周的温暖走进新年，平安、自由，也一直有勇气喜欢生活。',signOff:'圣诞装饰明天收起，祝福不会过期。'}
  };

  function parts(date = new Date()) {
    const values = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(part => [part.type, part.value]));
    return {year:Number(values.year),month:Number(values.month),day:Number(values.day)};
  }
  function previewDay() {
    if (!root.location || typeof root.URLSearchParams !== 'function') return null;
    const value = new URLSearchParams(root.location.search).get('christmas-preview');
    if (!value) return null;
    if (value === 'eve') return 24;
    if (value === 'day') return 25;
    if (value === 'week') return 27;
    const n = Number(value);
    return Number.isInteger(n) && Object.hasOwn(DAYS,n) ? n : null;
  }
  function effectiveDate(date) {
    if (date instanceof Date) return date;
    const preview = previewDay();
    if (!preview) return new Date();
    return new Date(Date.UTC(parts(new Date()).year, 11, preview, 4));
  }
  function info(date) {
    // An explicit festival preview takes precedence over the automatic Christmas week only.
    if (!(date instanceof Date) && !previewDay() && root.LynnFestivals?.previewTurn?.()) return null;
    const actual = effectiveDate(date), value = parts(actual), content = value.month === 12 ? DAYS[value.day] : null;
    if (!content) return null;
    const special=value.year===2026;
    if(special ? value.day>28 : value.day<24)return null;
    const last=special&&value.day===28 ? {label:'12 / 28 · 圣诞周最后一天',signOff:'明天收起彩灯，祝福留给你。'} : {};
    const key = `${value.year}-12-${String(value.day).padStart(2,'0')}`;
    return {active:true,...content,...last,preview:!!previewDay(),year:value.year,day:value.day,key,welcomeKey:previewDay()?`preview-${key}`:key,date:actual,dateLabel:new Intl.DateTimeFormat('zh-CN',{timeZone:TIME_ZONE,month:'long',day:'numeric',weekday:'long'}).format(actual),mascot:'assets/christmas/lynn-mascot-christmas.webp'};
  }
  function topGreeting(date) {
    const season = info(date);
    if (!season) return '';
    return season.day === 24 ? '平安夜快乐，Lynn · 平安果已就位' : season.day === 25 ? 'MERRY CHRISTMAS, LYNN!' : `${season.label} · 小紫怪冬日值班中`;
  }
  function appleKey(year) { return APPLE_PREFIX + (previewDay() ? `preview:${year}` : year); }
  function hasApple(date) {
    const season = info(date);
    if (!season) return false;
    try { return root.localStorage?.getItem(appleKey(season.year)) === 'received'; }
    catch (_) { return false; }
  }
  function receiveApple(date) {
    const season = info(date);
    if (!season || season.day<24 || hasApple(season.date)) return false;
    try { root.localStorage?.setItem(appleKey(season.year), 'received'); } catch (_) {return false;}
    return hasApple(season.date);
  }
  function musicEnabled() {
    try { return root.localStorage?.getItem(MUSIC_KEY) !== 'off'; }
    catch (_) { return true; }
  }
  function rememberMusic(enabled) {
    try { root.localStorage?.setItem(MUSIC_KEY, enabled ? 'on' : 'off'); }
    catch (_) {}
  }
  function ensureMusic() {
    if (!music && typeof root.Audio === 'function') {
      music = new root.Audio(MUSIC_SRC);
      music.loop = true;
      music.preload = 'auto';
      music.volume = .24;
      music.setAttribute('playsinline', '');
    }
    return music;
  }
  function isMusicPlaying() {
    return !!music && !music.paused && !music.ended;
  }
  function syncMusicButton() {
    if (!root.document) return;
    const playing = isMusicPlaying();
    root.document.querySelectorAll('[data-action="christmas-music"]').forEach(button => {
      button.classList.toggle('is-playing', playing);
      button.setAttribute('aria-pressed', String(playing));
      button.innerHTML = `<span aria-hidden="true">${playing?'Ⅱ':'♫'}</span>${playing?'暂停圣诞音乐':'播放圣诞音乐'}`;
    });
  }
  async function startMusic(force = false) {
    if (!info()) return false;
    if (force) rememberMusic(true);
    if (!musicEnabled()) return false;
    const player = ensureMusic();
    if (!player) return false;
    if (isMusicPlaying()) { syncMusicButton(); return true; }
    try { await player.play(); syncMusicButton(); return true; }
    catch (_) { return false; }
  }
  function pauseMusic(remember = false) {
    if (music) music.pause();
    if (remember) rememberMusic(false);
    syncMusicButton();
  }
  async function toggleMusic() {
    if (!info()) return false;
    if (isMusicPlaying()) { pauseMusic(true); return false; }
    rememberMusic(true);
    const player = ensureMusic();
    if (!player) return false;
    try { await player.play(); syncMusicButton(); return true; }
    catch (_) { return false; }
  }
  function armMusic() {
    if (musicArmed || isMusicPlaying() || !root.document || !musicEnabled()) return;
    musicArmed = true;
    const resume = event => {
      root.document.removeEventListener('pointerdown', resume, true);
      root.document.removeEventListener('keydown', resume, true);
      musicArmed = false;
      if (event?.target?.closest?.('[data-action="christmas-music"]')) return;
      startMusic();
    };
    root.document.addEventListener('pointerdown', resume, {once:true,capture:true});
    root.document.addEventListener('keydown', resume, {once:true,capture:true});
  }
  function banner() {
    const season = info();
    if (!season) return '';
    const received = hasApple(season.date);
    const playing = isMusicPlaying();
    const apple=season.day>=24?`<div class="christmas-apple">${appleRow(received)}</div>`:'';
    const key='lynn:room-invite:'+(previewDay()?'preview:':'')+season.year;
    let remind=true;
    try{remind=!root.localStorage?.getItem(key);}catch(_){}
    return `<section class="christmas-card" aria-labelledby="christmas-title">
      <div class="noel-meta"><span>✧　${season.label}</span>
        <button type="button" class="christmas-music ${playing?'is-playing':''}" data-action="christmas-music" aria-pressed="${playing}"><span aria-hidden="true">${playing?'Ⅱ':'♫'}</span>${playing?'暂停圣诞音乐':'播放圣诞音乐'}</button>
      </div>
      <div class="fir-invite" data-invite="${key}">
        <div><h2 id="christmas-title">${season.title}</h2>
        ${remind?'<p role="status">Lynn，记得去看看圣诞树和阳台的灯串。</p>':''}</div>
        <button type="button" data-space="room">进入圣诞房间　→</button>
        ${remind?'<button type="button" data-dismiss-invite>知道啦</button>':''}
      </div>${apple}
    </section>`;

  }
  root.document?.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-invite] button');
    if(!button)return;
    const invite=button.closest('[data-invite]');
    try{root.localStorage?.setItem(invite.dataset.invite,'seen');}catch(_){}
    invite.querySelector('p')?.remove();
    invite.querySelector('[data-dismiss-invite]')?.remove();
  });
  function apply(date) {
    const season = info(date);
    if (!root.document) return season;
    root.document.body.classList.remove('christmas-active','christmas-eve','christmas-day','christmas-weekday');
    if (season) {
      root.document.body.classList.add('christmas-active',season.stage==='eve'?'christmas-eve':season.stage==='day'?'christmas-day':'christmas-weekday');
      armMusic();
    } else pauseMusic();
    return season;
  }
  function fruit(){
    return '<button type="button" class="noel-fruit" aria-label="轻轻摇一摇平安果"><img src="assets/christmas/peace-apple.svg" alt="" width="48" height="48"></button>';
  }
  function appleRow(received){
    return `${fruit()}<strong>${received?'平安果已收下':'有一颗平安果留给你'}</strong>
      <button type="button" aria-haspopup="dialog" data-action="${received?'apple-replay':'christmas-apple'}">${received?'重看祝福':'收下平安果'}</button>`;
  }
  function openApple(button){
    const row=button.closest('.christmas-apple');
    if(!row || !info() || info().day<24)return;
    if(!hasApple() && !receiveApple()){
      row.querySelector('strong').textContent='未能保存，请允许网站存储后重试';
      return;
    }
    row.innerHTML=appleRow(true);
    const dialog=root.document.createElement('dialog');
    dialog.className='apple-note';
    dialog.setAttribute('aria-labelledby','apple-greeting');
    dialog.innerHTML=`<div class="apple-night">
      <span>FOR LYNN　 ·　 CHRISTMAS ${info().year}</span>
      ${fruit()}
      <div class="apple-stars" aria-hidden="true">${Array.from({length:12},(_,i)=>`<i style="--a:${i*30}deg;--d:${i%2?88:110}px"></i>`).join('')}</div>
    </div>
    <div class="apple-wish">
      <h2 id="apple-greeting">平安果已收下</h2>
      <p>Lynn，愿你今晚睡个好觉，<br>明天醒来，也有件小事值得开心。</p>
      <form method="dialog"><button autofocus>收好祝福</button></form>
    </div>`;
    root.document.body.append(dialog);
    dialog.addEventListener('close',()=>{
      dialog.remove();
      row.querySelector('[data-action="apple-replay"]')?.focus({preventScroll:true});
    },{once:true});
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
    dialog.showModal();
  }
  root.document?.addEventListener('click',e=>{
    const fruitButton=e.target.closest?.('.noel-fruit');
    if(fruitButton){
      const host=fruitButton.closest('.apple-night,.christmas-apple');
      host.classList.remove('is-shaking');
      void host.offsetWidth;
      host.classList.add('is-shaking');
    }
    const button=e.target.closest?.('.christmas-apple [data-action]');
    if(button)openApple(button);
  });
  root.LynnChristmas = {TIME_ZONE,DAYS,parts,effectiveDate,info,topGreeting,hasApple,receiveApple,musicEnabled,isMusicPlaying,startMusic,pauseMusic,toggleMusic,banner,apply};
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LynnChristmas;
})(typeof window !== 'undefined' ? window : globalThis);
