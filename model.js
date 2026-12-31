(function (root) {
  'use strict';
  const Week = typeof module !== 'undefined' && module.exports ? require('./weekly.js') : root.StudyWeek;
  const VERSION = 1;
  const APP_ID = 'wordsequence-public';
  const DB_NAME = 'wordsequence-public-v1';
  const STORE_NAME = 'records';
  const LONG_TERM_GAP_MS = 8 * 60 * 60 * 1000;
  const DEFAULT_SETTINGS = Object.freeze({dailyTarget: 30, batchSize: 10, delayMinutes: 20, rate: 1, accent: 'en-US', voiceURI: '', autoPlay: true, autoAdvance: false});
  const MOOD_BUCKETS=Object.freeze({exhausted:'tired',tired:'tired',low:'tired',okay:'okay',good:'good',excited:'good'});
  const moodBucket=key=>own(MOOD_BUCKETS,key)?MOOD_BUCKETS[key]:null;
  const moodMode=key=>({tired:'light',okay:'normal',good:'sprint'})[moodBucket(key)]||'normal';
  const SLOW_RESPONSE_MS = 8000;
  const MAX_WORDS = 50000, MAX_DECK_WORDS = 20000, MAX_DECKS = 100;
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 180 && !['__proto__', 'prototype', 'constructor'].includes(value);
  const validStamp = value => Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000;
  function day(value = Date.now()) { const d = value instanceof Date ? value : new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function validDay(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T12:00:00')) && day(new Date(value + 'T12:00:00')) === value; }
  function addDays(value, count) { const d = new Date(value + 'T12:00:00'); d.setDate(d.getDate() + count); return day(d); }
  function daysBetween(from, to) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000); }
  function checkStamp(now) { if (!validStamp(now)) throw new Error('学习时间无效。'); }
  function uuid(prefix) { return prefix + '-' + (root.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)); }
  function fresh() { return {version: VERSION, decks: [], settings: {...DEFAULT_SETTINGS}, activeDeckId: null, studyDays: [], dailyLog: {}, dailyPlan: null, moodLog: {}}; }
  function markStudyDay(state, now = Date.now()) { checkStamp(now); const today = day(now); if (!Array.isArray(state.studyDays)) state.studyDays = []; if (!state.studyDays.includes(today)) { state.studyDays.push(today); state.studyDays.sort(); if (state.studyDays.length > 3660) state.studyDays.splice(0, state.studyDays.length - 3660); } return state.studyDays; }
  const beijingDay = now => new Date(now+28800000).toISOString().slice(0,10);
  function makeUpYesterday(state,date,count,now=Date.now()){
    checkStamp(now);
    if(date!==addDays(beijingDay(now),-1))throw Error('已跨日，请重新打开学习日历。');
    if(!Number.isInteger(count)||count<1||count>MAX_WORDS)throw Error('请填写昨天实际学习的单词数。');
    if(state.studyDays?.includes(date))throw Error('昨天已有学习记录，无需补记。');
    state.wordMakeups ||= {};
    state.wordMakeups[date]={count,createdAt:now};
    return streak(state,now);
  }
  function streak(state, now = Date.now()) { const days = new Set([...(state.studyDays||[]),...Object.keys(state.wordMakeups||{})]); let cursor = beijingDay(now), count = 0; if (!days.has(cursor)) cursor = addDays(cursor, -1); while (days.has(cursor)) { count++; cursor = addDays(cursor, -1); } return {count, today: days.has(beijingDay(now)), total: days.size}; }
  function dailyEntry(state, now = Date.now()) {
    checkStamp(now); const key = day(now);
    if (!isRecord(state.dailyLog)) state.dailyLog = {};
    if (!isRecord(state.dailyLog[key])) Week?.trim(state.dailyLog, key);
    if (!isRecord(state.dailyLog[key])) state.dailyLog[key] = {activeMs: 0, attempts: 0, correct: 0, wrong: 0, rescueDone: []};
    if (!Array.isArray(state.dailyLog[key].rescueDone)) state.dailyLog[key].rescueDone = [];
    const keys = Object.keys(state.dailyLog).filter(validDay).sort();
    if (keys.length > 400) for (const old of keys.slice(0, keys.length - 400)) delete state.dailyLog[old];
    return state.dailyLog[key];
  }
  function recordStudyTime(state, elapsedMs, now = Date.now()) {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new Error('学习时长无效。');
    const entry = dailyEntry(state, now); entry.activeMs = Math.min(24 * 60 * 60 * 1000, entry.activeMs + Math.min(5 * 60 * 1000, Math.round(elapsedMs)));
    if (elapsedMs >= 5000) markStudyDay(state, now);
    return entry;
  }
  function recordDailyAnswer(state, right, now = Date.now(), deckId, wordId) {
    if (typeof right !== 'boolean') throw new Error('答题结果必须是对或错。');
    const entry = dailyEntry(state, now);
    entry.attempts++;
    if (right) entry.correct++;
    else {
      entry.wrong++;
      if (safeId(deckId) && safeId(wordId)) Week?.miss(entry, deckId, wordId);
    }
    markStudyDay(state, now);
    return entry;
  }
  function recordMood(state, level, note = '', now = Date.now(), date = day(now)) {
    checkStamp(now);
    const bucket=moodBucket(level);
    if(!bucket)throw new Error('请选择今天的心情。');
    const text = cleanText(note, Infinity, '今日心情');
    if (!isRecord(state.moodLog)) state.moodLog = {};
    if(!validDay(date)||date>beijingDay(now))throw Error('只能记录今天或过去的心情。');
    state.moodLog[date] = {level:bucket, ...(bucket!==level?{feeling:level}:{}), note: text, createdAt: now};
    const keys = Object.keys(state.moodLog).filter(validDay).sort();
    if (keys.length > 400) for (const old of keys.slice(0, keys.length - 400)) delete state.moodLog[old];
    if(date===beijingDay(now)&&state.dailyPlan?.mode!=='custom')state.dailyPlan = null;
    return state.moodLog[date];
  }
  function cleanText(value, max, label, empty = true) {
    if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) throw new Error(label + '格式不正确。');
    return value.trim();
  }
  function integer(value, min, max, label) { if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(label + '超出允许范围。'); return value; }
  function normalizedWord(value) { return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US'); }
  function validatedSettings(raw = {}) {
    if (!isRecord(raw)) throw new Error('学习设置格式不正确。');
    const out = {...DEFAULT_SETTINGS};
    for (const [key, min, max] of [['dailyTarget', 5, 200], ['batchSize', 5, 30], ['delayMinutes', 5, 120]]) if (own(raw, key)) out[key] = integer(raw[key], min, max, '学习设置 ' + key);
    if (own(raw, 'rate')) { if (!Number.isFinite(raw.rate) || raw.rate < 0.5 || raw.rate > 1.5) throw new Error('读音速度需在 0.5 到 1.5 倍之间。'); out.rate = raw.rate; }
    if (own(raw, 'accent')) { if (!['en-US', 'en-GB'].includes(raw.accent)) throw new Error('读音口音设置不正确。'); out.accent = raw.accent; }
    if (own(raw, 'voiceURI')) out.voiceURI = cleanText(raw.voiceURI, 1000, '朗读声音');
    if (own(raw, 'autoPlay')) { if (typeof raw.autoPlay !== 'boolean') throw new Error('自动朗读设置不正确。'); out.autoPlay = raw.autoPlay; }
    if (own(raw, 'autoAdvance')) { if (typeof raw.autoAdvance !== 'boolean') throw new Error('自动下一题设置不正确。'); out.autoAdvance = raw.autoAdvance; }
    return out;
  }
  function settingsDelay(settings) { return validatedSettings(settings || DEFAULT_SETTINGS).delayMinutes * 60000; }
  function validateWord(row, id) {
    if (!isRecord(row)) throw new Error('词表中有无法读取的条目。');
    const word = cleanText(row.word, 180, '英文词汇', false).replace(/\s+/g, ' ');
    if (!/[a-zA-Z]/.test(word)) throw new Error('词汇必须包含英文：' + word);
    if (!safeId(id)) throw new Error('词汇编号无效。');
    const out = {id, word, meaning: cleanText(row.meaning ?? '', 2000, '中文释义'), phonetic: cleanText(row.phonetic ?? '', 300, '音标'), sourceLine: cleanText(row.sourceLine ?? '', 6000, '原文行')};
    for (const key of ['meaningSource', 'audioKey']) if (row[key] != null) out[key] = cleanText(row[key], 500, key);
    if (row.page != null) out.page = integer(row.page, 1, 100000, '页码');
    return out;
  }
  function createDeck(title, rows, now = Date.now()) {
    checkStamp(now);
    if (!Array.isArray(rows) || !rows.length || rows.length > MAX_DECK_WORDS) throw new Error('每个词表需要 1 到 20,000 个词。');
    const words = [], seen = new Map();
    for (const row of rows) {
      const item = validateWord(row, uuid('w')), key = normalizedWord(item.word);
      if (seen.has(key)) { const previous = seen.get(key); if (!previous.meaning && item.meaning) previous.meaning = item.meaning; continue; }
      seen.set(key, item); words.push(item);
    }
    return {id: uuid('deck'), title: cleanText(title, 200, '词表名称', false), createdAt: now, updatedAt: now, sourceName: '', sourceType: '', words, progress: {}, session: null};
  }
  function updateDeckWords(deck, rows, now = Date.now()) {
    checkStamp(now);
    if (!Array.isArray(rows) || !rows.length || rows.length > MAX_DECK_WORDS) throw new Error('每个词表需要 1 到 20,000 个词。');
    const oldById = new Map(deck.words.map(w => [w.id, w])), oldByWord = new Map(deck.words.map(w => [normalizedWord(w.word), w]));
    const words = [], progress = {}, usedIds = new Set(), usedWords = new Set();
    for (const row of rows) {
      const prior = oldById.get(row?.id) || (typeof row?.word === 'string' ? oldByWord.get(normalizedWord(row.word)) : null);
      const id = prior?.id || uuid('w'), item = validateWord(row, id), key = normalizedWord(item.word);
      if (usedIds.has(id) || usedWords.has(key)) continue;
      usedIds.add(id); usedWords.add(key); words.push(item);
      if (prior && normalizedWord(prior.word) === key && prior.meaning.trim() === item.meaning && own(deck.progress, id)) progress[id] = deck.progress[id];
    }
    if (!words.length) throw new Error('词表至少需要一个有效英文词汇。');
    deck.words = words; deck.progress = progress; deck.session = null; deck.updatedAt = now;
    return deck;
  }
  function freshProgress() { return {seen: false, firstSeenAt: null, firstSeenDate: null, lastSeenAt: null, attempts: 0, correct: 0, wrong: 0, due: null, repetitions: 0, intervalDays: 0, ease: 2.5, lapses: 0, lastLapseDate: null, lastScheduled: null, lastReviewed: null, delayedDueAt: null, shortDelayMs: 20 * 60000, checkedAt: null, longTermSuccesses: 0, lastLongTermSuccessDate: null, errorStreak: 0, slowStreak: 0, lastResponseMs: null, confusions: {}}; }
  function wordState(deck, id) {
    if (!safeId(id) || !deck.words.some(w => w.id === id)) throw new Error('这个词已不在当前词表中。');
    if (!own(deck.progress, id)) deck.progress[id] = freshProgress();
    return deck.progress[id];
  }
  function markSeen(w, now) { if (!w.seen) { w.seen = true; w.firstSeenAt = now; w.firstSeenDate = day(now); } }
  function see(deck, id, settings = DEFAULT_SETTINGS, now = Date.now()) {
    checkStamp(now); const w = wordState(deck, id); markSeen(w, now); w.lastSeenAt = now;
    if (w.delayedDueAt !== null) { w.shortDelayMs = settingsDelay(settings); w.delayedDueAt = now + w.shortDelayMs; }
    return reviewInfo(deck, id, now);
  }
  function shortReviewAt(w) {
    return w.delayedDueAt == null ? null : Math.max(w.delayedDueAt,(w.lastSeenAt ?? 0)+w.shortDelayMs);
  }
  function dueOnDay(w,today,now) {
    return !!w.due && w.due<=today && !(w.repetitions===0 && w.lastLapseDate===today && shortReviewAt(w)>now);
  }
  function answer(deck, id, right, settings = DEFAULT_SETTINGS, now = Date.now(), meta = {}) {
    checkStamp(now); if (typeof right !== 'boolean') throw new Error('答题结果必须是对或错。');
    const delay = settingsDelay(settings), today = day(now), w = wordState(deck, id);
    const previouslyDue=dueOnDay(w,today,now);
    const gap = w.lastSeenAt === null ? null : now - w.lastSeenAt;
    const shortAt=shortReviewAt(w), shortReady=shortAt!==null && now>=shortAt;
    const longReady=previouslyDue && w.repetitions>0 && w.lastScheduled && w.lastScheduled<today &&
      gap!==null && gap>=LONG_TERM_GAP_MS && !meta.repair;
    markSeen(w, now); w.attempts++; w.correct += right ? 1 : 0; w.wrong += right ? 0 : 1;
    const responseMs = Number.isFinite(meta.responseMs) ? Math.max(0, Math.min(10 * 60 * 1000, Math.round(meta.responseMs))) : null;
    if (responseMs !== null) { w.lastResponseMs = responseMs; w.slowStreak = responseMs >= SLOW_RESPONSE_MS ? Math.min(1000, w.slowStreak + 1) : Math.max(0, w.slowStreak - (right ? 1 : 0)); }
    w.errorStreak = right ? 0 : Math.min(1000, w.errorStreak + 1);
    if (!isRecord(w.confusions)) w.confusions = {};
    if (!right && safeId(meta.confusedWith) && meta.confusedWith !== id && deck.words.some(item => item.id === meta.confusedWith)) {
      const known=Object.keys(w.confusions);
      if (!own(w.confusions,meta.confusedWith) && known.length>=100) {
        const weakest=known.reduce((a,b)=>w.confusions[a]<=w.confusions[b] ? a : b);
        delete w.confusions[weakest];
      }
      w.confusions[meta.confusedWith]=Math.min(1000,(w.confusions[meta.confusedWith] || 0)+1);
    }
    if (right) for (const other of Object.keys(w.confusions)) { w.confusions[other] = Math.max(0, w.confusions[other] - 1); if (!w.confusions[other]) delete w.confusions[other]; }
    if (!right) {
      if (w.lastLapseDate !== today) {
        w.ease=Math.max(1.3,Math.round((w.ease-.24)*100)/100);
        w.lapses++;
        w.lastLapseDate=today;
      }
      w.repetitions=0;
      w.intervalDays=0;
      w.due=addDays(today,1);
      w.lastScheduled=null;
      w.checkedAt=null;
      w.shortDelayMs=delay;
      w.delayedDueAt=now+delay;
    } else {
      if (longReady) {
        const slow=responseMs!==null && responseMs>=SLOW_RESPONSE_MS;
        const fast=responseMs!==null && responseMs>=650 && responseMs<=4500;
        const delta=slow ? -.12 : fast ? .08 : 0;
        w.ease=Math.max(1.3,Math.min(3,Math.round((w.ease+delta)*100)/100));
        const recentLapse=w.lastLapseDate && daysBetween(w.lastLapseDate,today)<=7;
        const growth=slow ? Math.min(1.45,w.ease) : w.ease;
        const lateDays=Math.max(0,daysBetween(w.due,today));
        const credit=slow ? 0 : Math.min(w.intervalDays*.20,lateDays*.20);
        w.intervalDays=w.repetitions===1
          ? Math.max(2,Math.min(7,Math.round(w.ease*2.4)-(slow ? 2 : 0)-(recentLapse ? 1 : 0)))
          : Math.min(36500,Math.ceil((Math.max(1,w.intervalDays)+credit)*growth));
        if(globalThis.DuoCurve?.enabled)w.intervalDays=globalThis.DuoCurve.interval(w,w.intervalDays,null,slow);
        w.repetitions++;
        w.due=addDays(today,w.intervalDays);
        w.lastScheduled=today;
        if (w.lastLongTermSuccessDate!==today) { w.longTermSuccesses++; w.lastLongTermSuccessDate=today; }
      } else if (!w.repetitions || previouslyDue) {
        if (!w.repetitions) { w.repetitions=1; w.intervalDays=1; }
        // Recent exposure confirms recollection, but cannot lengthen the interval.
        w.due=addDays(today,1);
        w.lastScheduled=today;
      }
      if (shortReady) { w.checkedAt=now; w.delayedDueAt=null; }
      else if (shortAt!==null || w.checkedAt===null) {
        w.shortDelayMs=delay;
        w.delayedDueAt=now+delay;
      }
    }
    w.lastSeenAt=now;
    w.lastReviewed = today;
    return reviewInfo(deck, id, now);
  }
  function reviewInfo(deck, id, now = Date.now()) {
    const w = own(deck.progress, id) ? deck.progress[id] : freshProgress(), today = day(now);
    const daysUntil = validDay(w.due) ? daysBetween(today, w.due) : null;
    const shortDueAt=shortReviewAt(w);
    const isDayDue=dueOnDay(w,today,now), isShortDue=shortDueAt!==null && now>=shortDueAt;
    const overdueDays = daysUntil === null ? 0 : Math.max(0, -daysUntil), isDue = isDayDue || isShortDue;
    return {due: w.due, isDue, isDayDue, isShortDue, shortDueAt, shortMinutesUntil: shortDueAt===null ? null : Math.max(0, Math.ceil((shortDueAt-now)/60000)), checkedAt: w.checkedAt, daysUntil, overdueDays, intervalDays: w.intervalDays, repetitions: w.repetitions, ease: w.ease, lapses: w.lapses, longTermSuccesses: w.longTermSuccesses, priority: isDue ? 100000 + overdueDays * 100 + (globalThis.DuoCurve?.priority(w)||0) + (isShortDue ? 50 : 0) + Math.min(49, w.lapses * 3 + w.wrong) : -1};
  }
  function dueWords(deck, now = Date.now()) {
    const today=day(now), due=[];
    for (const word of deck.words) {
      const w=deck.progress[word.id];
      if (!w || !word.meaning.trim()) continue;
      const short=shortReviewAt(w);
      if (!dueOnDay(w,today,now) && (short===null || short>now)) continue;
      due.push({word,priority:reviewInfo(deck,word.id,now).priority,last:w.lastSeenAt || 0});
    }
    return due.sort((a,b)=>b.priority-a.priority || a.last-b.last).map(item=>item.word);
  }
  function reviewBatch(deck,limit=20,now=Date.now()) {
    const due=dueWords(deck,now);
    if (due.length<=limit) return due;
    const short=due.filter(word=>{
      const at=shortReviewAt(deck.progress[word.id]);
      return at!==null && at<=now;
    }).sort((a,b)=>shortReviewAt(deck.progress[a.id])-shortReviewAt(deck.progress[b.id]));
    const reserved=new Set(short.slice(0,Math.floor(limit/3)));
    return [...reserved,...due.filter(word=>!reserved.has(word)).slice(0,limit-reserved.size)];
  }
  function stats(deck, settings = DEFAULT_SETTINGS, now = Date.now()) {
    const today=day(now), config=validatedSettings(settings);
    let seen=0,newToday=0,due=0,delayedPending=0,nextDelayedAt=null,longTerm=0,missingMeanings=0,mistakes=0;
    for (const word of deck.words) {
      const usable=Boolean(word.meaning.trim());
      if (!usable) missingMeanings++;
      const w=deck.progress[word.id];
      if (!w) continue;
      if (w.seen) seen++;
      if (w.firstSeenDate===today) newToday++;
      if (w.longTermSuccesses>0) longTerm++;
      if (w.wrong>0) mistakes++;
      const short=shortReviewAt(w);
      if (usable && (dueOnDay(w,today,now) || (short!==null && short<=now))) due++;
      if (short!==null && short>now) { delayedPending++; nextDelayedAt=Math.min(nextDelayedAt ?? short,short); }
    }
    return {total:deck.words.length,seen,unseen:deck.words.length-seen,newToday,
      remainingToday:Math.max(0,config.dailyTarget-newToday),due,delayedPending,nextDelayedAt,longTerm,missingMeanings,mistakes};
  }
  function nextNewWords(deck, settings = DEFAULT_SETTINGS, now = Date.now(), limit = Infinity) {
    const remaining = Math.min(limit, stats(deck, settings, now).remainingToday), selected = [];
    if (remaining <= 0) return selected;
    for (const word of deck.words) {
      if (!deck.progress[word.id]?.seen && word.meaning.trim()) selected.push(word);
      if (selected.length >= remaining) break;
    }
    return selected;
  }
  function rescueWords(state, deck, now = Date.now(), limit = 10) {
    if (!deck) return [];
    const today=day(now), done=new Set(state.dailyLog?.[today]?.rescueDone || []), critical=[], fallback=[];
    limit=Math.min(limit,10-done.size);
    if (limit<=0) return [];
    for (const word of deck.words) {
      const progress = deck.progress[word.id]; if (!progress?.seen || !word.meaning.trim() || done.has(word.id)) continue;
      const confusion = Math.max(0, ...Object.values(progress.confusions || {}).filter(Number.isFinite));
      const reasons = [];
      if ((progress.errorStreak || 0) >= 2) reasons.push('连续答错');
      if ((progress.slowStreak || 0) >= 2) reasons.push('反应偏慢');
      if (confusion >= 2) reasons.push('容易混淆');
      const score = reasons.length * 100 + (progress.errorStreak || 0) * 12 + (progress.slowStreak || 0) * 8 + confusion * 10 + progress.lapses * 3 + progress.wrong;
      const item = {word, progress, reasons: reasons.length ? reasons : ['最近答错'], score};
      if (reasons.length) critical.push(item);
      else if (progress.errorStreak>0 || (progress.lastLapseDate && daysBetween(progress.lastLapseDate,today)<=7 &&
        (!progress.lastLongTermSuccessDate || progress.lastLongTermSuccessDate<=progress.lastLapseDate))) fallback.push(item);
    }
    critical.sort((a, b) => b.score - a.score); fallback.sort((a, b) => b.score - a.score);
    const picked = critical.slice(0, limit);
    const minimum=Math.min(limit,Math.max(0,5-done.size));
    if (picked.length < minimum) picked.push(...fallback.slice(0, minimum - picked.length));
    return picked;
  }
  function markRescueDone(state, ids, now = Date.now()) {
    const entry = dailyEntry(state, now), known = new Set(entry.rescueDone || []);
    for (const id of ids || []) if (safeId(id)) known.add(id);
    entry.rescueDone = [...known].slice(-100); return entry.rescueDone;
  }
  function recommendDailyPlans(state, deck, settings = DEFAULT_SETTINGS, now = Date.now()) {
    const today = day(now), config = validatedSettings(settings), recent = [];
    for (let offset = 1; offset <= 7; offset++) { const entry = state.dailyLog?.[addDays(today, -offset)]; if (isRecord(entry)) recent.push(entry); }
    const attempts = recent.reduce((sum, entry) => sum + (entry.attempts || 0), 0);
    const correct = recent.reduce((sum, entry) => sum + (entry.correct || 0), 0);
    const accuracy = attempts ? correct / attempts : null;
    const activeDays = recent.filter(entry => (entry.activeMs || 0) >= 60000);
    const averageMinutes = activeDays.length ? activeDays.reduce((sum, entry) => sum + entry.activeMs, 0) / activeDays.length / 60000 : 0;
    const due = deck ? stats(deck,config,now).due : 0;
    let normal = Math.min(25, Math.max(10, Math.round(config.dailyTarget / 5) * 5));
    if (!attempts) normal = 15;
    else if (accuracy >= .88) normal += 5;
    else if (accuracy < .68) normal -= 5;
    if (due >= 20) normal -= 5;
    if (averageMinutes >= 38) normal -= 5;
    normal = Math.min(30, Math.max(10, Math.round(normal / 5) * 5));
    const targets = {light: Math.max(5, normal - 5), normal, sprint: Math.min(40, normal + 10)};
    let recommended = 'normal', reason = '最近节奏比较稳定，今天按适中的量走就刚刚好。';
    if (due >= 20) { recommended = 'light'; reason = `今天有 ${due} 个词等复习，先把旧朋友照顾好，新词少一点也算完成。`; }
    else if (accuracy !== null && accuracy < .68) { recommended = 'light'; reason = '最近正确率有点累，今天少背一点、记牢一点更划算。'; }
    else if (averageMinutes >= 38) { recommended = 'light'; reason = '最近每天花的时间已经不少，今天给大脑留一点余地。'; }
    else if (accuracy !== null && accuracy >= .9 && due < 5 && averageMinutes > 0 && averageMinutes < 25) { recommended = 'sprint'; reason = '最近答得又稳又快，今天状态允许的话可以多走一小段。'; }
    const todayMood = state.moodLog?.[today];
    if (todayMood?.level === 'tired') { recommended = 'light'; reason = '你说今天有点累，所以任务自动变轻。完成这些就可以安心休息。'; }
    else if (todayMood?.level === 'okay') { recommended = 'normal'; reason = '今天状态一般，按适中的节奏走，不赶时间也不硬撑。'; }
    else if (todayMood?.level === 'good') { recommended = 'sprint'; reason = '你说今天状态很好，可以多走一小段；中途累了随时切回轻松。'; }
    if(todayMood?.feeling==='exhausted')reason='今天超级累，按轻松安排就好，早点休息也很好。';
    if(todayMood?.feeling==='low')reason='今天心情有点低落，任务已经调轻一点，不用赶。';
    const names = {light: '轻松', normal: '适中', sprint: '冲刺'};
    const plans = Object.keys(targets).map(mode => ({mode, name: names[mode], target: targets[mode], estimatedMinutes: Math.max(5, Math.round((targets[mode] * 1.1 + Math.min(due, 30) * .3) / 5) * 5)}));
    return {date: today, recommended, reason, accuracy, attempts, averageMinutes: Math.round(averageMinutes), due, plans};
  }
  // An explicit count overrides recommendations without touching the current study session.
  function setWordGoal(state,target,scope,now=Date.now()) {
    if(!['today','daily','auto'].includes(scope))throw Error('请选择生效范围');
    const count=scope==='auto'?0:integer(target,5,200,'新词目标');
    const date=beijingDay(now),prev=state.wordGoal;
    state.wordGoal={date,today:count,daily:scope==='today'?(prev?.daily||0):count,
      changed:now,card:prev?.card||0};
    state.dailyPlan=count?{mode:'custom',date,target:count}:null;
  }
  function applyGoalCards(state,messages,now=Date.now()){
    let changed=false;
    for(const m of messages){
      if(m.sender!=='owner'||m.photoId||!Number.isSafeInteger(m.id)||m.id<=(state.wordGoal?.card||0))continue;
      const reset=/^【小词窝·新词目标】(\d{4}-\d{2}-\d{2}) 恢复智能推荐$/.exec(m.body);
      if(reset&&Number.isFinite(Date.parse(m.createdAt))&&reset[1]===beijingDay(Date.parse(m.createdAt))&&reset[1]<=beijingDay(now)){
        setWordGoal(state,0,'auto',now);state.wordGoal.card=m.id;changed=true;continue;
      }
      const match=/^【小词窝·新词目标】(\d{4}-\d{2}-\d{2}) (仅今天|每天) (\d{1,3}) 个$/.exec(m.body);
      if(!match||!Number.isFinite(Date.parse(m.createdAt))||beijingDay(Date.parse(m.createdAt))!==match[1])continue;
      const [,date,label,value]=match,count=Number(value);
      if(count<5||count>200||date>beijingDay(now)||(label==='仅今天'&&date!==beijingDay(now)))continue;
      setWordGoal(state,count,label==='每天'?'daily':'today',now);
      state.wordGoal.card=m.id;changed=true;
    }
    return changed;
  }
  function dailyPlan(state, deck, settings = DEFAULT_SETTINGS, now = Date.now()) {
    const recommendation = recommendDailyPlans(state, deck, settings, now);
    const policy=state.wordGoal,date=beijingDay(now);
    const count=policy?.date===date?policy.today:policy?.daily;
    if(count)return {...recommendation,date,selected:'custom',target:count,estimatedMinutes:Math.ceil(count*1.1),
      reason:'今天的目标是 '+count+' 个新词。'+(policy.daily?'平时每天 '+policy.daily+' 个。':'明天恢复智能推荐。')};
    const saved = state.dailyPlan;
    if (isRecord(saved) && saved.date === recommendation.date && ['light', 'normal', 'sprint'].includes(saved.mode)) {
      const plan = recommendation.plans.find(item => item.mode === saved.mode);
      if (plan) return {...recommendation, selected: saved.mode, target: plan.target, estimatedMinutes: plan.estimatedMinutes};
    }
    const plan = recommendation.plans.find(item => item.mode === recommendation.recommended) || recommendation.plans[1];
    return {...recommendation, selected: plan.mode, target: plan.target, estimatedMinutes: plan.estimatedMinutes};
  }
  function setDailyPlan(state, mode, deck, settings = DEFAULT_SETTINGS, now = Date.now()) {
    if (!['light', 'normal', 'sprint'].includes(mode)) throw new Error('请选择轻松、适中或冲刺。');
    const recommendation = recommendDailyPlans(state, deck, settings, now), plan = recommendation.plans.find(item => item.mode === mode);
    if(state.wordGoal)state.wordGoal={...state.wordGoal,date:beijingDay(now),today:0,changed:now};
    state.dailyPlan = {date: recommendation.date, mode, target: plan.target}; return dailyPlan(state, deck, settings, now);
  }
  function weeklyReport(state, now = Date.now(), offset = 0) {
    const dates = new Set(state.studyDays), words = [];
    for (const deck of state.decks) for (const word of deck.words) {
      const p = deck.progress?.[word.id];
      if (p) words.push({id: word.id, source: deck.id, group: deck.id, deck: deck.title,
        word: word.word, meaning: word.meaning, attempts: p.attempts,
        first: p.firstSeenDate, remembered: p.lastLongTermSuccessDate, lapse: p.lastLapseDate});
    }
    return Week.build({today: day(now), offset, words, log: state.dailyLog || {},
      activity: date => dates.has(date), makeups: state.wordMakeups});
  }
  function activityCalendar(state, now = Date.now()) {
    const current = new Date(now), year = current.getFullYear(), month = current.getMonth();
    const first = new Date(year, month, 1, 12), last = new Date(year, month + 1, 0, 12), start = addDays(day(first), -first.getDay()), end = addDays(day(last), 6 - last.getDay());
    const allProgress = [];
    for (const deck of state.decks || []) for (const progress of Object.values(deck.progress || {})) allProgress.push(progress);
    const cells = [];
    for (let date = start; date <= end; date = addDays(date, 1)) {
      const entry = state.dailyLog?.[date] || {}, attempts = entry.attempts || 0, correct = entry.correct || 0;
      cells.push({date, inMonth: +date.slice(5, 7) === month + 1, today: date === day(now), minutes: Math.round((entry.activeMs || 0) / 60000), attempts, accuracy: attempts ? correct / attempts : null, newWords: allProgress.filter(p => p.firstSeenDate === date).length, remembered: allProgress.filter(p => p.lastLongTermSuccessDate === date).length});
    }
    return {year, month: month + 1, label: `${year} 年 ${month + 1} 月`, cells};
  }
  function mergeStates(localState, remoteState) {
    const local = validate(localState), remote = validate(remoteState), out = local;
    const deckById = new Map(out.decks.map(deck => [deck.id, deck]));
    const progressTime = progress => Math.max(progress?.lastSeenAt || 0, progress?.firstSeenAt || 0);
    for (const remoteDeck of remote.decks) {
      const target = deckById.get(remoteDeck.id);
      if (!target) { out.decks.push(remoteDeck); deckById.set(remoteDeck.id, remoteDeck); continue; }
      const wordIds = new Set(target.words.map(word => word.id));
      for (const remoteWord of remoteDeck.words) if (!wordIds.has(remoteWord.id)) { target.words.push(remoteWord); wordIds.add(remoteWord.id); }
      for (const [id, remoteProgress] of Object.entries(remoteDeck.progress)) {
        const localProgress = target.progress[id];
        if (!localProgress || progressTime(remoteProgress) > progressTime(localProgress) || (progressTime(remoteProgress) === progressTime(localProgress) && remoteProgress.attempts > localProgress.attempts)) target.progress[id] = remoteProgress;
      }
      if (remoteDeck.updatedAt > target.updatedAt) { target.title = remoteDeck.title; target.updatedAt = remoteDeck.updatedAt; target.sourceName = remoteDeck.sourceName; target.sourceType = remoteDeck.sourceType; }
      target.session = null;
    }
    out.studyDays = [...new Set([...(out.studyDays || []), ...(remote.studyDays || [])])].sort();
    for (const [date, remoteEntry] of Object.entries(remote.dailyLog || {})) {
      const localEntry = out.dailyLog[date] || {activeMs: 0, attempts: 0, correct: 0, wrong: 0, rescueDone: []};
      const localAttempts = localEntry.attempts || 0, remoteAttempts = remoteEntry.attempts || 0, preferred = remoteAttempts > localAttempts ? remoteEntry : localEntry;
      out.dailyLog[date] = {activeMs: Math.max(localEntry.activeMs || 0, remoteEntry.activeMs || 0), attempts: preferred.attempts || 0, correct: preferred.correct || 0, wrong: preferred.wrong || 0, rescueDone: [...new Set([...(localEntry.rescueDone || []), ...(remoteEntry.rescueDone || [])])].slice(-100)};
      // The daily totals and their attributions must come from the same snapshot.
      const details = preferred.misses || (localAttempts === remoteAttempts &&
        localEntry.correct === remoteEntry.correct ? remoteEntry.misses : null);
      if (details) out.dailyLog[date].misses = details;
    }
    for(const [date,item] of Object.entries(remote.wordMakeups||{})){
      out.wordMakeups ||= {};
      if(!out.wordMakeups[date]||out.wordMakeups[date].createdAt<item.createdAt)out.wordMakeups[date]=item;
    }
    for(const date of out.studyDays)if(out.wordMakeups)delete out.wordMakeups[date];
    for (const [date, remoteMood] of Object.entries(remote.moodLog || {})) {
      const localMood = out.moodLog?.[date];
      if (!localMood || remoteMood.createdAt > localMood.createdAt) out.moodLog[date] = remoteMood;
    }
    if (!out.activeDeckId || !out.decks.some(deck => deck.id === out.activeDeckId)) out.activeDeckId = remote.activeDeckId;
    if(remote.wordGoal&&(!out.wordGoal||remote.wordGoal.card>out.wordGoal.card||
      (remote.wordGoal.card===out.wordGoal.card&&remote.wordGoal.changed>out.wordGoal.changed))){
      out.wordGoal=remote.wordGoal;out.dailyPlan=remote.dailyPlan;
    }else if(!out.wordGoal&&!out.dailyPlan&&remote.dailyPlan)out.dailyPlan=remote.dailyPlan;
    return validate(out);
  }
  function shuffle(items, random = Math.random) { const copy = [...items]; for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
  function meaningTokens(s) { return s.replace(/\([^)]*\)|（[^）]*）/g, '').replace(/\b(?:n|v|vt|vi|adj|adv|prep|conj)\./g, '').split(/[；;，,、\n]/).map(t => t.trim().replace(/的$/, '')).filter(t => t.length >= 2); }
  function overlappingTokens(a, b) { return a.some(x => b.some(y => x === y || x.includes(y) || y.includes(x))); }
  function overlap(a, b) { return overlappingTokens(meaningTokens(a), meaningTokens(b)); }
  function chooseOptions(word, words, random = Math.random) {
    if (!word.meaning?.trim()) return [];
    const target = normalizedWord(word.word), pool = words.slice();
    const picked = [{id:word.id, text:word.meaning, gloss:word.meaning.trim(), tokens:meaningTokens(word.meaning)}];
    while (pool.length && picked.length < 4) {
      const i = Math.floor(random() * pool.length), w = pool[i];
      pool[i] = pool.at(-1); pool.pop();
      const gloss = w.meaning?.trim();
      if (!gloss || w.id === word.id || normalizedWord(w.word) === target) continue;
      if (picked.some(p => p.gloss === gloss || p.id === w.id)) continue;
      const tokens = meaningTokens(gloss);
      if (picked.some(p => overlappingTokens(p.tokens, tokens))) continue;
      picked.push({id:w.id, text:w.meaning, gloss, tokens});
    }
    return shuffle(picked.map(({id,text}) => ({id,text})), random);
  }
  function validateProgress(raw) {
    if (!isRecord(raw)) throw new Error('词汇进度损坏。'); const w = freshProgress();
    if (own(raw, 'seen')) { if (typeof raw.seen !== 'boolean') throw new Error('学习状态格式不正确。'); w.seen = raw.seen; }
    for (const key of ['attempts', 'correct', 'wrong', 'repetitions', 'intervalDays', 'lapses', 'longTermSuccesses', 'errorStreak', 'slowStreak']) if (own(raw, key)) w[key] = integer(raw[key], 0, key === 'intervalDays' ? 36500 : 1000000000, '词汇进度');
    if (w.correct + w.wrong !== w.attempts) throw new Error('答题次数与正确、错误次数不一致。');
    for (const key of ['firstSeenAt', 'lastSeenAt', 'delayedDueAt', 'checkedAt']) if (raw[key] != null) { if (!validStamp(raw[key])) throw new Error('学习时间记录无效。'); w[key] = raw[key]; }
    for (const key of ['firstSeenDate', 'due', 'lastScheduled', 'lastReviewed', 'lastLapseDate', 'lastLongTermSuccessDate']) if (raw[key] != null) { if (!validDay(raw[key])) throw new Error('复习日期记录无效。'); w[key] = raw[key]; }
    if (own(raw, 'ease')) { if (!Number.isFinite(raw.ease) || raw.ease < 1.3 || raw.ease > 3) throw new Error('复习难度记录无效。'); w.ease = raw.ease; }
    if (own(raw, 'shortDelayMs')) w.shortDelayMs = integer(raw.shortDelayMs, 5 * 60000, 120 * 60000, '延迟复习间隔');
    if (raw.lastResponseMs != null) w.lastResponseMs = integer(raw.lastResponseMs, 0, 10 * 60 * 1000, '答题反应时间');
    if (raw.confusions != null) {
      if (!isRecord(raw.confusions) || Object.keys(raw.confusions).length > 100) throw new Error('易混淆记录格式不正确。');
      w.confusions = {};
      for (const [id, count] of Object.entries(raw.confusions)) { if (!safeId(id)) throw new Error('易混淆词编号无效。'); w.confusions[id] = integer(count, 1, 1000, '易混淆次数'); }
    }
    if (w.seen && (w.firstSeenAt === null || !w.firstSeenDate)) throw new Error('缺少首次学习时间。');
    if (!w.seen && (w.firstSeenAt !== null || w.firstSeenDate !== null || w.attempts > 0)) throw new Error('首次学习状态不一致。');
    return w;
  }
  function validateSession(raw, words) {
    if (raw == null) return null;
    if (!isRecord(raw) || !['learn', 'review', 'rescue'].includes(raw.kind) || !['learn', 'quiz', 'repair', 'done'].includes(raw.phase)) throw new Error('未完成练习记录损坏。');
    const known = new Map(words.map(w => [w.id, w]));
    function ids(value, label, empty = false) { if (!Array.isArray(value) || (!empty && !value.length) || value.length > MAX_DECK_WORDS || value.some(id => !safeId(id) || !known.has(id)) || new Set(value).size !== value.length) throw new Error(label + '中的词汇编号无效。'); return [...value]; }
    const out = {name: cleanText(raw.name ?? '', 300, '练习名称'), kind: raw.kind, phase: raw.phase, primaryIds: ids(raw.primaryIds, '原始练习'), allIds: ids(raw.allIds, '完整练习'), ids: ids(raw.ids, '当前练习'), index: integer(raw.index, 0, raw.phase === 'done' ? raw.ids.length : raw.ids.length - 1, '当前题号')};
    if (out.primaryIds.some(id => !out.allIds.includes(id)) || out.ids.some(id => !out.allIds.includes(id))) throw new Error('当前练习与词汇范围不一致。');
    for (const key of ['revealed', 'recalled', 'guessed']) { if (raw[key] != null && typeof raw[key] !== 'boolean') throw new Error('练习状态格式不正确。'); out[key] = raw[key] === true; }
    out.selected = raw.selected ?? null; if (out.selected !== null && !known.has(out.selected)) throw new Error('选中的答案编号无效。');
    out.wrongIds = ids(raw.wrongIds ?? [], '错词练习', true); if (out.wrongIds.some(id => !out.allIds.includes(id))) throw new Error('错词超出本轮练习范围。');
    out.options = null;
    if (raw.options != null) { if (!Array.isArray(raw.options) || raw.options.length < 1 || raw.options.length > 4 || raw.options.some(o => !isRecord(o) || !known.has(o.id) || typeof o.text !== 'string' || o.text !== known.get(o.id).meaning) || new Set(raw.options.map(o => o.id)).size !== raw.options.length) throw new Error('选项记录损坏。'); out.options = raw.options.map(o => ({id: o.id, text: o.text})); }
    out.firstCorrect = integer(raw.firstCorrect ?? 0, 0, out.allIds.length, '首次正确数'); out.firstTotal = integer(raw.firstTotal ?? 0, 0, out.allIds.length, '首次作答数');
    if (out.firstCorrect > out.firstTotal) throw new Error('首次正确数不能超过作答数。');
    out.round = integer(raw.round ?? 0, 0, 1000000, '纠错轮数');
    return out;
  }
  function validate(raw) {
    if (!isRecord(raw) || raw.version !== VERSION || !Array.isArray(raw.decks) || raw.decks.length > MAX_DECKS) throw new Error('不是受支持的词序公开版备份。');
    const state = fresh(); state.settings = validatedSettings(raw.settings); const wordsByDeck = new Map(); let total = 0;
    for (const source of raw.decks) {
      if (!isRecord(source) || !safeId(source.id) || wordsByDeck.has(source.id) || !Array.isArray(source.words) || !source.words.length || source.words.length > MAX_DECK_WORDS || !isRecord(source.progress)) throw new Error('词表记录不完整或编号重复。');
      total += source.words.length; if (total > MAX_WORDS) throw new Error('备份超过 50,000 个词的容量上限。');
      const createdAt = source.createdAt; if (!validStamp(createdAt) || (source.updatedAt != null && !validStamp(source.updatedAt))) throw new Error('词表创建时间无效。');
      const d = {id: source.id, title: cleanText(source.title, 200, '词表名称', false), createdAt, updatedAt: source.updatedAt ?? createdAt, sourceName: cleanText(source.sourceName ?? '', 300, '来源文件名'), sourceType: cleanText(source.sourceType ?? '', 100, '来源类型'), words: [], progress: {}, session: null}, wordIds = new Set();
      for (const row of source.words) { const word = validateWord(row, row?.id); if (wordIds.has(word.id)) throw new Error('词汇编号重复。'); wordIds.add(word.id); d.words.push(word); }
      for (const [id, p] of Object.entries(source.progress)) { if (!safeId(id) || !wordIds.has(id)) throw new Error('进度包含不属于当前词表的词。'); d.progress[id] = validateProgress(p); }
      d.session = validateSession(source.session, d.words); state.decks.push(d);
      wordsByDeck.set(d.id, wordIds);
    }
    if (raw.activeDeckId != null && !wordsByDeck.has(raw.activeDeckId)) throw new Error('当前词表已经不存在。');
    state.activeDeckId = raw.activeDeckId ?? null;
    if (raw.studyDays != null) { if (!Array.isArray(raw.studyDays) || raw.studyDays.length > 3660 || raw.studyDays.some(d => !validDay(d))) throw new Error('打卡记录格式不正确。'); state.studyDays = [...new Set(raw.studyDays)].sort(); }
    if(raw.wordMakeups!=null){
      if(!isRecord(raw.wordMakeups)||Object.keys(raw.wordMakeups).length>3660)throw Error('补记格式不正确。');
      state.wordMakeups={};
      for(const [date,item] of Object.entries(raw.wordMakeups)){
        if(!validDay(date)||!validStamp(item?.createdAt)||date!==addDays(beijingDay(item.createdAt),-1))
          throw Error('补记日期不正确。');
        state.wordMakeups[date]={count:integer(item.count,1,MAX_WORDS,'补记词数'),createdAt:item.createdAt};
      }
    }
    if (raw.dailyLog != null) {
      if (!isRecord(raw.dailyLog) || Object.keys(raw.dailyLog).length > 400) throw new Error('每日学习记录格式不正确。');
      state.dailyLog = {};
      for (const [date, entry] of Object.entries(raw.dailyLog)) {
        if (!validDay(date) || !isRecord(entry)) throw new Error('每日学习记录格式不正确。');
        const item = {};
        for (const [key, max] of [['activeMs', 86400000], ['attempts', 1000000], ['correct', 1000000], ['wrong', 1000000]]) item[key] = integer(entry[key] ?? 0, 0, max, '每日学习记录');
        if (item.correct + item.wrong !== item.attempts) throw new Error('每日答题次数记录不一致。');
        if (entry.rescueDone != null) { if (!Array.isArray(entry.rescueDone) || entry.rescueDone.length > 100 || entry.rescueDone.some(id => !safeId(id))) throw new Error('错词急救记录格式不正确。'); item.rescueDone = [...new Set(entry.rescueDone)]; } else item.rescueDone = [];
        Week?.restore(item, entry.misses, (source, id) => wordsByDeck.get(source)?.has(id));
        state.dailyLog[date] = item;
      }
    }
    if(raw.wordGoal!=null){
      const g=raw.wordGoal;
      if(!isRecord(g)||!validDay(g.date)||!validStamp(g.changed)||!Number.isSafeInteger(g.card)||g.card<0)throw Error('新词目标格式不正确');
      const count=v=>v===0?0:integer(v,5,200,'新词目标');
      state.wordGoal={date:g.date,today:count(g.today),daily:count(g.daily),changed:g.changed,card:g.card};
    }
    if (raw.dailyPlan != null) {
      if (!isRecord(raw.dailyPlan) || !validDay(raw.dailyPlan.date) || !['light', 'normal', 'sprint','custom'].includes(raw.dailyPlan.mode)) throw new Error('每日任务选择格式不正确。');
      state.dailyPlan = {date: raw.dailyPlan.date, mode: raw.dailyPlan.mode, target: integer(raw.dailyPlan.target, 5, raw.dailyPlan.mode==='custom'?200:40, '每日任务量')};
    }
    if (raw.moodLog != null) {
      if (!isRecord(raw.moodLog) || Object.keys(raw.moodLog).length > 400) throw new Error('心情记录格式不正确。');
      state.moodLog = {};
      for (const [date, entry] of Object.entries(raw.moodLog)) {
        if (!validDay(date) || !isRecord(entry) || !['tired', 'okay', 'good'].includes(entry.level) || !validStamp(entry.createdAt)) throw new Error('心情记录格式不正确。');
        const feeling=entry.feeling!==entry.level&&moodBucket(entry.feeling)===entry.level?entry.feeling:null;
        state.moodLog[date] = {level: entry.level, ...(feeling?{feeling}:{}), note: cleanText(entry.note ?? '', Infinity, '心情记录'), createdAt: entry.createdAt};
      }
    }
    return state;
  }
  function exportBackup(state) { return JSON.stringify({app: APP_ID, version: VERSION, exportedAt: new Date().toISOString(), state: validate(state)}, null, 2); }
  function importBackup(text) {
    if (typeof text !== 'string' || text.length > 50 * 1024 * 1024) throw new Error('备份文件过大或格式不正确。');
    let data; try { data = JSON.parse(text); } catch (_) { throw new Error('无法读取备份，请选择词序公开版导出的 JSON 文件。'); }
    if (!isRecord(data) || data.app !== APP_ID || data.version !== VERSION) throw new Error('请选择词序公开版导出的学习备份。');
    return validate(data.state);
  }
  let databasePromise, saveQueue = Promise.resolve(), diskFingerprint, diskKnown = false;
  const fingerprint = data => JSON.stringify(data);
  function storageError(error) {
    const name = error?.name;
    const message = name === 'QuotaExceededError' ? '本机存储配额不足，尚未保存。请先导出备份。'
      : ['SecurityError','NotAllowedError','InvalidStateError','ReadOnlyError'].includes(name) ? '浏览器目前不允许写入本机学习记录。请先导出备份。'
      : name === 'AbortError' ? '本机保存被中止，旧记录未被替换。'
      : '本机学习记录写入失败，旧记录未被替换。';
    return Object.assign(new Error(message), {code:name || 'storage-write'});
  }
  function openDatabase() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new Error('当前浏览器不支持本地学习数据存储，请换用新版 Chrome、Edge 或 Safari。')); return; }
      const request = root.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME); };
      request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); databasePromise = null; }; resolve(request.result); };
      request.onerror = () => reject(new Error('无法打开学习记录，请检查浏览器的存储权限。'));
      request.onblocked = () => reject(new Error('学习记录正在其他页面中使用，请关闭旧页面后重试。'));
    }).catch(error => { databasePromise = null; throw error; });
    return databasePromise;
  }
  async function load() {
    const db = await openDatabase();
    const data = await new Promise((resolve, reject) => { const tx = db.transaction(STORE_NAME, 'readonly'), req = tx.objectStore(STORE_NAME).get('main'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(new Error('读取学习记录失败；已有数据不会被覆盖。')); });
    const state = data === undefined ? fresh() : validate(data);
    diskFingerprint = fingerprint(data); diskKnown = true;
    return state;
  }
  function save(state) {
    let snapshot; try { snapshot = validate(state); } catch (error) { return Promise.reject(error); }
    const operation = saveQueue.catch(() => {}).then(async () => {
      if (!diskKnown) throw new Error('还没有读到本机旧记录，暂时不覆盖。请先导出备份。');
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        let tx;
        try { tx = db.transaction(STORE_NAME, 'readwrite'); } catch (err) { reject(storageError(err)); return; }
        const store = tx.objectStore(STORE_NAME), read = store.get('main');
        let fault;
        tx.oncomplete = () => { diskFingerprint = fingerprint(snapshot); resolve(); };
        tx.onabort = () => reject(fault || storageError(tx.error || {name:'AbortError'}));
        tx.onerror = event => { fault ||= storageError(event.target.error || tx.error); };
        read.onsuccess = () => {
          if (fingerprint(read.result) !== diskFingerprint) {
            if (fingerprint(read.result) === fingerprint(snapshot)) return;
            fault = Object.assign(new Error('另一页面已保存更新的进度。请先导出这页的待保存内容，再重新打开比较。'), {code:'storage-conflict'});
            tx.abort(); return;
          }
          try { store.put(snapshot, 'main'); } catch (err) { fault = storageError(err); tx.abort(); }
        };
      });
      return snapshot;
    });
    saveQueue = operation; return operation;
  }
  const api = {setWordGoal,applyGoalCards,VERSION, APP_ID, DB_NAME, DEFAULT_SETTINGS, LONG_TERM_GAP_MS, SLOW_RESPONSE_MS, day, addDays, beijingDay, makeUpYesterday, markStudyDay, streak, recordStudyTime, recordDailyAnswer, recordMood, moodMode, recommendDailyPlans, dailyPlan, setDailyPlan, weeklyReport, activityCalendar, rescueWords, markRescueDone, mergeStates, validDay, daysBetween, fresh, createDeck, updateDeckWords, wordState, see, answer, reviewInfo, dueWords, reviewBatch, nextNewWords, stats, shuffle, overlap, chooseOptions, validate, validatedSettings, exportBackup, importBackup, load, save};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PublicModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
