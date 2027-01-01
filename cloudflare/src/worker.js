import {ingestDraft, draftInbox} from './ai-drafts.js';
import {together} from './together.js';
import {writeDiary} from './diary.js';
import {littleDays} from './little-days.js';
import {universeRoute} from './universe.js';
import {mathProgress} from './math.js';
import {scholar} from './scholar.js';
import {schoolFacts} from './scholar-facts.js';
import {kitchenMail} from './kitchen-sharing.js';
import {lynnListeningState,lynnListeningCatalog,listeningCareTrack,cet4CareTrack,listeningPack} from './listening-progress.js';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_PAYLOAD = 1_900_000;
const MAX_DECOMPRESSED_PAYLOAD = 24_000_000;
const PASSWORD_ITERATIONS = 600_000;
const ADMIN_PASSWORD_ITERATIONS = 600_000;
const USER_TOKEN_LIFETIME_SECONDS = 12 * 60 * 60;
const ADMIN_TOKEN_LIFETIME_SECONDS = 15 * 60;
const CARE_TOKEN_LIFETIME_SECONDS = 30 * 60;
const FRESH_ADMIN_SECONDS = 5 * 60;
const SETUP_TOKEN_LIFETIME_SECONDS = 15 * 60;
const RATE_WINDOW_SECONDS = 15 * 60;
const RATE_MAX_FAILURES = 5;
const RATE_BLOCK_STEPS = [5 * 60, 15 * 60, 60 * 60, 5 * 60 * 60];
const MAX_MONITORED_SITES = 10;
const MAX_ROOM_PHOTO = 1_500_000;
const ROOM_FRAME_STYLES = new Set(['walnut', 'champagne', 'black']);

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function constantTimeEqual(left, right) {
  const a = encoder.encode(String(left));
  const b = encoder.encode(String(right));
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index++) difference |= (a[index % Math.max(1, a.length)] || 0) ^ (b[index % Math.max(1, b.length)] || 0);
  return difference === 0;
}

async function passwordHash(password, salt, iterations = PASSWORD_ITERATIONS) {
  let material = encoder.encode(password), remaining = Math.max(1, Number(iterations) || PASSWORD_ITERATIONS), round = 0;
  while (remaining > 0) {
    const count = Math.min(100_000, remaining);
    const roundSalt = round === 0 ? salt : (() => {
      const combined = new Uint8Array(salt.length + 4);
      combined.set(salt);
      new DataView(combined.buffer).setUint32(salt.length, round);
      return combined;
    })();
    const key = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits']);
    material = new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: roundSalt, iterations: count}, key, 256));
    remaining -= count;
    round++;
  }
  return material;
}

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

async function issueToken(secret, claims, lifetimeSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const payload = bytesToBase64Url(encoder.encode(JSON.stringify({iat: now, exp: now + lifetimeSeconds, nonce: bytesToBase64Url(crypto.getRandomValues(new Uint8Array(12))), ...claims})));
  return `${payload}.${bytesToBase64Url(await hmac(secret, payload))}`;
}

async function verifyToken(secret, token) {
  try {
    const [payload, signature, extra] = String(token || '').split('.');
    if (!payload || !signature || extra) return null;
    const expected = bytesToBase64Url(await hmac(secret, payload));
    if (!constantTimeEqual(signature, expected)) return null;
    const data = JSON.parse(decoder.decode(base64UrlToBytes(payload)));
    return Number.isSafeInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000) ? data : null;
  } catch (_) { return null; }
}

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin === env.ALLOWED_ORIGIN || /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin)) return origin;
  if (origin && origin===env.DAVID_WORDS_ORIGIN && ['/david/word-session','/david/word-state','/david/word-presence','/word-reports','/together'].includes(new URL(request.url).pathname)) return origin;
  return env.ALLOWED_ORIGIN;
}

function headers(request, env, extra = {}) {
  return {'Access-Control-Allow-Origin': allowedOrigin(request, env), 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Base-Revision, X-Device-Id, X-Payload-Encoding, X-Photo-Caption, X-Photo-Taken-At', 'Access-Control-Expose-Headers': 'X-Revision, X-Updated-At, X-Device-Id, X-Payload-Encoding', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', 'Vary': 'Origin', 'X-Content-Type-Options': 'nosniff', ...extra};
}

function json(request, env, data, status = 200) {
  return new Response(JSON.stringify(data), {status, headers: headers(request, env, {'Content-Type': 'application/json; charset=utf-8'})});
}

function blobValue(value) {
  if (value instanceof ArrayBuffer) return value;
  if (ArrayBuffer.isView(value)) return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
  if (value && typeof value === 'object' && Array.isArray(value.data)) return Uint8Array.from(value.data).buffer;
  return Uint8Array.from(value || []).buffer;
}

async function stateFromPayload(payload, encoding) {
  const bytes = blobValue(payload);
  let text;
  if (encoding === 'gzip') {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), chunks = [];
    let total = 0;
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      total += value.byteLength;
      if (total > MAX_DECOMPRESSED_PAYLOAD) { await reader.cancel(); throw new Error('快照解压后超过安全大小。'); }
      chunks.push(value);
    }
    const combined = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.byteLength; }
    text = decoder.decode(combined);
  } else text = decoder.decode(bytes);
  const parsed = JSON.parse(text), state = parsed?.state;
  if (!state || !Array.isArray(state.decks)) throw new Error('快照中的学习记录无法读取。');
  return state;
}

async function stateSummaryFromPayload(payload, encoding) {
  const state = await stateFromPayload(payload, encoding);
  let words = 0, seen = 0, attempts = 0, remembered = 0;
  for (const deck of state.decks) {
    words += Array.isArray(deck.words) ? deck.words.length : 0;
    for (const progress of Object.values(deck.progress || {})) {
      if (progress?.seen) seen++;
      attempts += Number(progress?.attempts) || 0;
      if ((Number(progress?.longTermSuccesses) || 0) > 0) remembered++;
    }
  }
  const studyDates = [...new Set([...(Array.isArray(state.studyDays)?state.studyDays:[]),
    ...Object.keys(state.wordMakeups||{})].filter(value=>validDay(value)&&value<=dailyClock().day))].sort();
  let streak = 0;
  if (studyDates.length) {
    let cursor = studyDates[studyDates.length - 1];
    const known = new Set(studyDates);
    while (known.has(cursor)) { streak++; const date = new Date(cursor + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() - 1); cursor = date.toISOString().slice(0, 10); }
  }
  return {decks: state.decks.length, words, seen, attempts, remembered, studyDays: studyDates.length, streak};
}

function overviewFromState(state, revision, updatedAt) {
  const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
  const studyDays = new Set(Array.isArray(state.studyDays) ? state.studyDays.filter(value => dayPattern.test(value)) : []);
  const daily = new Map();
  const ensureDay = date => {
    if (!dayPattern.test(date)) return null;
    if (!daily.has(date)) daily.set(date, {date, activeMinutes: 0, attempts: 0, correct: 0, wrong: 0, newWords: 0, remembered: 0, rescueDone: 0, studied: false});
    return daily.get(date);
  };
  for (const date of studyDays) {
    const item = ensureDay(date);
    if (item) item.studied = true;
  }
  for (const [date, entry] of Object.entries(state.dailyLog || {})) {
    const item = ensureDay(date);
    if (!item || !entry || typeof entry !== 'object') continue;
    item.activeMinutes = Math.max(0, Math.round((Number(entry.activeMs) || 0) / 60000));
    item.attempts = Math.max(0, Number(entry.attempts) || 0);
    item.correct = Math.max(0, Number(entry.correct) || 0);
    item.wrong = Math.max(0, Number(entry.wrong) || 0);
    item.rescueDone = Array.isArray(entry.rescueDone) ? Math.min(100, entry.rescueDone.length) : 0;
    item.studied ||= item.activeMinutes > 0 || item.attempts > 0 || item.rescueDone > 0;
  }

  let words = 0, seen = 0, attempts = 0, remembered = 0;
  const deckSummaries = [];
  for (const deck of state.decks) {
    const deckWords = Array.isArray(deck.words) ? deck.words.length : 0;
    let deckSeen = 0, deckRemembered = 0;
    words += deckWords;
    for (const progress of Object.values(deck.progress || {})) {
      if (!progress || typeof progress !== 'object') continue;
      if (progress.seen) { seen++; deckSeen++; }
      attempts += Math.max(0, Number(progress.attempts) || 0);
      if ((Number(progress.longTermSuccesses) || 0) > 0) { remembered++; deckRemembered++; }
      if (dayPattern.test(progress.firstSeenDate || '')) {
        const item = ensureDay(progress.firstSeenDate);
        if (item) { item.newWords++; item.studied = true; }
      }
      if (dayPattern.test(progress.lastLongTermSuccessDate || '')) {
        const item = ensureDay(progress.lastLongTermSuccessDate);
        if (item) { item.remembered++; item.studied = true; }
      }
    }
    deckSummaries.push({title: String(deck.title || '未命名词本').slice(0, 80), words: deckWords, seen: deckSeen, remembered: deckRemembered, active: deck.id === state.activeDeckId});
  }

  const days = [...daily.values()].sort((left, right) => left.date.localeCompare(right.date)).slice(-70);
  const latestStudyDate = [...days].reverse().find(item => item.studied)?.date || '';
  return {
    revision: Number(revision) || 0,
    updatedAt: updatedAt || '',
    totals: {decks: state.decks.length, words, seen, attempts, remembered, studyDays: studyDays.size},
    latestStudyDate,
    dailyPlan: state.dailyPlan && dayPattern.test(state.dailyPlan.date || '') ? {date: state.dailyPlan.date, mode: state.dailyPlan.mode || '', target: Math.max(0, Number(state.dailyPlan.target) || 0)} : null,
    decks: deckSummaries.sort((left, right) => Number(right.active) - Number(left.active)).slice(0, 20),
    days
  };
}

function presenceFromRow(row, now = Date.now()) {
  if (!row?.last_seen_at) return {state: 'offline', studying: false, lastSeenAt: ''};
  const lastSeen = Date.parse(row.last_seen_at);
  const age = Number.isFinite(lastSeen) ? Math.max(0, now - lastSeen) : Infinity;
  let state = 'offline';
  if (row.status !== 'offline' && age <= 130_000) state = row.status === 'away' || !Number(row.active) ? 'away' : 'online';
  else if (row.status !== 'offline' && age <= 180_000) state = 'away';
  return {state, studying: state === 'online' && !!Number(row.studying), lastSeenAt: row.last_seen_at};
}

function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T12:00:00Z'));
}

function companionFromRow(row, now = Date.now()) {
  const until = row?.active_until || '';
  return {active: !!until && Date.parse(until) > now, activeUntil: until, updatedAt: row?.updated_at || ''};
}

async function syncMilestones(env, state, achievedAt = new Date().toISOString()) {
  const overview = overviewFromState(state, 0, achievedAt);
  const totals = overview.totals;
  const completeDeck = overview.decks.find(deck => deck.words > 0 && deck.seen >= deck.words);
  const candidates = [
    [totals.studyDays >= 1, 'first-study', '第一次认真出现', '从这一天开始，陌生的词慢慢变成了老朋友。'],
    [totals.seen >= 100, 'seen-100', '和第 100 个词见面', '已经认识 100 个单词，第一小段路好好走完了。'],
    [totals.seen >= 500, 'seen-500', '和第 500 个词见面', '五百次见面，已经足够装满小紫怪的一层书架。'],
    [totals.seen >= 1000, 'seen-1000', '认识了 1000 个词', '四位数的词汇旅程，从每一次小小开始攒起来。'],
    [totals.remembered >= 100, 'remembered-100', '真正记住 100 个词', '不是见过而已，是经过复习后真的留下来了。'],
    [totals.remembered >= 500, 'remembered-500', '真正记住 500 个词', '五百个词已经在记忆里拥有自己的位置。'],
    [totals.studyDays >= 7, 'study-days-7', '认真出现过 7 天', '不用天天拼命，愿意一次次回来就很了不起。'],
    [totals.studyDays >= 30, 'study-days-30', '认真出现过 30 天', '三十个认真出现过的日子，被小词窝好好收了起来。'],
    [!!completeDeck, 'first-deck', '第一次走完一本词书', completeDeck ? `《${completeDeck.title}》里的每个词都已经见过面。` : '']
  ].filter(([ready]) => ready);
  if (!candidates.length) return;
  await env.DB.batch(candidates.map(([, code, title, detail]) => env.DB.prepare('INSERT OR IGNORE INTO milestones (code, title, detail, achieved_at) VALUES (?, ?, ?, ?)').bind(code, title, detail, achievedAt)));
}

const moodBuckets={exhausted:'tired',tired:'tired',low:'tired',okay:'okay',good:'good',excited:'good'};
const moodBucket=value=>Object.hasOwn(moodBuckets,value)?moodBuckets[value]:null;
async function syncLatestMood(env, state) {
  const entries = Object.entries(state?.moodLog || {}).filter(([date, entry]) => validDay(date) && entry && ['tired', 'okay', 'good'].includes(entry.level));
  if (!entries.length) return;
  entries.sort(([left], [right]) => left.localeCompare(right));
  const [moodDate, mood] = entries.at(-1), note = typeof mood.note === 'string' ? mood.note.trim() : '';
  const feeling=mood.feeling!==mood.level&&moodBucket(mood.feeling)===mood.level?mood.feeling:null;
  const latest = await env.DB.prepare('SELECT level, note, feeling FROM moods WHERE mood_date = ? ORDER BY id DESC LIMIT 1').bind(moodDate).first();
  if (latest?.level === mood.level && latest?.note === note && (!feeling||latest.feeling===feeling)) return;
  const createdAt = Number.isFinite(Number(mood.createdAt)) ? new Date(Number(mood.createdAt)).toISOString() : new Date().toISOString();
  await env.DB.prepare('INSERT INTO moods (mood_date, level, note, created_at, feeling) VALUES (?, ?, ?, ?, ?)').bind(moodDate, mood.level, note, createdAt, feeling).run();
  await env.DB.prepare('DELETE FROM moods WHERE id NOT IN (SELECT id FROM moods ORDER BY id DESC LIMIT 400)').run();
}

async function deliverScheduledMessages(env) {
  const now = new Date(Date.now()).toISOString();
  const due = await env.DB.prepare('SELECT id FROM scheduled_messages WHERE delivered_at IS NULL AND scheduled_for <= ? ORDER BY scheduled_for LIMIT 20').bind(now).all();
  let delivered = 0;
  for (const row of due.results || []) {
    const claimed = await env.DB.prepare('UPDATE scheduled_messages SET delivered_at = ? WHERE id = ? AND delivered_at IS NULL RETURNING body, scheduled_for').bind(now, row.id).first();
    if (!claimed) continue;
    await env.DB.prepare('INSERT INTO messages (sender, body, created_at, read_at) VALUES (?, ?, ?, NULL)').bind('owner', claimed.body, claimed.scheduled_for).run();
    delivered++;
  }
  return delivered + await deliverDavidScheduled(env,now);
}

async function deliverDavidScheduled(env,now=new Date().toISOString()) {
  const result=await env.DB.prepare(`UPDATE david_scheduled_messages SET delivered_at=?
    WHERE delivered_at IS NULL AND id IN (SELECT id FROM david_scheduled_messages
      WHERE delivered_at IS NULL AND scheduled_for<=? ORDER BY scheduled_for,id LIMIT 20)`).bind(now,now).run();
  return Number(result.meta?.changes)||0;
}

async function bodyJSON(request) {
  if (Number(request.headers.get('Content-Length') || 0) > 4096) throw new Error('请求内容过大。');
  return request.json();
}

class TextRequestError extends Error {
  constructor(message,status) {
    super(message);
    this.status=status;
  }
}

async function writtenTextJSON(request,maxBytes=MAX_PAYLOAD) {
  const tooLarge=()=>new TextRequestError('提交内容超过了服务器的单次传输容量。',413);
  if (Number(request.headers.get('Content-Length'))>maxBytes) throw tooLarge();
  const reader=request.body?.getReader();
  if (!reader) throw new TextRequestError('请填写要提交的内容。',400);
  const utf8=new TextDecoder();
  let total=0,text='';
  while (true) {
    const {done,value}=await reader.read();
    if (done) break;
    total+=value.byteLength;
    if (total>maxBytes) {
      await reader.cancel().catch(()=>{});
      throw tooLarge();
    }
    text+=utf8.decode(value,{stream:true});
  }
  try {
    const content=JSON.parse(text+utf8.decode());
    if (!content || typeof content!=='object' || Array.isArray(content)) throw new Error();
    return content;
  } catch (_) {
    throw new TextRequestError('提交内容的格式不正确。',400);
  }
}

function bearer(request) {
  return request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1] || '';
}

async function currentGeneration(env) {
  const row = await env.DB.prepare('SELECT generation FROM auth_control WHERE id = 1').first();
  return Number(row?.generation) || 1;
}

async function userAuthorized(request, env) {
  const data = await verifyToken(env.SESSION_SECRET, bearer(request));
  return !!data && data.role === 'user' && Number(data.generation) === await currentGeneration(env);
}

async function adminAuthorized(request, env, maxAgeSeconds = ADMIN_TOKEN_LIFETIME_SECONDS) {
  const data = await verifyToken(env.SESSION_SECRET, bearer(request));
  const now = Math.floor(Date.now() / 1000);
  return !!data && data.role === 'admin' && Number.isSafeInteger(data.iat) && data.iat <= now && now - data.iat <= maxAgeSeconds;
}

// A planner owner is David's signed Care session, not a site admin or Words-only token.
async function scholarOwner(request, env) {
  return (await verifyToken(env.SESSION_SECRET, bearer(request)))?.role === 'care';
}

async function careAuthorized(request, env) {
  const data = await verifyToken(env.SESSION_SECRET, bearer(request));
  return !!data && (data.role === 'care' || data.role === 'admin');
}

async function validAdminPassword(password, env) {
  if (!env.ADMIN_PASSWORD_HASH || !env.ADMIN_PASSWORD_SALT || !password || password.length > 128) return false;
  const iterations = Number(env.ADMIN_PASSWORD_ITERATIONS) || ADMIN_PASSWORD_ITERATIONS;
  const candidate = bytesToBase64Url(await passwordHash(password, base64UrlToBytes(env.ADMIN_PASSWORD_SALT), iterations));
  return constantTimeEqual(candidate, env.ADMIN_PASSWORD_HASH);
}

async function requestFingerprint(request, env, scope, credential = '') {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return bytesToBase64Url(await hmac(env.SESSION_SECRET, `${scope}:${ip}:${credential}`)).slice(0, 32);
}

async function rateStatus(request, env, scope, credential = '') {
  const fingerprint = await requestFingerprint(request, env, scope, credential);
  const row = await env.DB.prepare('SELECT failures, window_started, blocked_until FROM auth_attempts WHERE scope = ? AND fingerprint = ?').bind(scope, fingerprint).first();
  const now = Math.floor(Date.now() / 1000);
  return {fingerprint, now, blocked: Number(row?.blocked_until || 0) > now, row};
}

async function rateStatuses(request, env, scope, password) {
  const credential = bytesToBase64Url(await hmac(env.SESSION_SECRET, String(password || ''))).slice(0, 20);
  return Promise.all([
    rateStatus(request, env, `${scope}:ip`),
    rateStatus(request, env, `${scope}:credential`, credential)
  ]);
}

async function recordFailure(env, scope, status) {
  const withinWindow = status.row && status.now - Number(status.row.window_started) < RATE_WINDOW_SECONDS;
  const failures = withinWindow ? Number(status.row.failures) + 1 : 1;
  const windowStarted = withinWindow ? Number(status.row.window_started) : status.now;
  const step = Math.max(0, Math.min(RATE_BLOCK_STEPS.length - 1, Math.floor((failures - RATE_MAX_FAILURES) / 3)));
  const blockedUntil = failures >= RATE_MAX_FAILURES ? status.now + RATE_BLOCK_STEPS[step] : 0;
  await env.DB.prepare(`INSERT INTO auth_attempts (scope, fingerprint, failures, window_started, blocked_until) VALUES (?, ?, ?, ?, ?) ON CONFLICT(scope, fingerprint) DO UPDATE SET failures = excluded.failures, window_started = excluded.window_started, blocked_until = excluded.blocked_until`).bind(scope, status.fingerprint, failures, windowStarted, blockedUntil).run();
  return {failures, blockedUntil, now: status.now};
}

async function clearFailures(env, scope, fingerprint) {
  await env.DB.prepare('DELETE FROM auth_attempts WHERE scope = ? AND fingerprint = ?').bind(scope, fingerprint).run();
}

async function failedLogin(request, env, scope, statuses, error) {
  const recorded = await Promise.all(statuses.map((status, index) => recordFailure(env, `${scope}:${index ? 'credential' : 'ip'}`, status)));
  const blockedUntil = Math.max(...recorded.map(item => item.blockedUntil || 0));
  if (blockedUntil > recorded[0].now) {
    const minutes = Math.max(1, Math.ceil((blockedUntil - recorded[0].now) / 60));
    return json(request, env, {error: `错误尝试较多，请 ${minutes} 分钟后再试；正确密码仍可直接进入。`}, 429);
  }
  return json(request, env, {error}, 401);
}

async function clearLoginFailures(env, scope, statuses) {
  await Promise.all(statuses.map((status, index) => clearFailures(env, `${scope}:${index ? 'credential' : 'ip'}`, status.fingerprint)));
}

function strongCarePassword(password) {
  const groups = [/[a-z]/.test(password), /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z\d]/.test(password)].filter(Boolean).length;
  return password.length >= 12 && password.length <= 128 && groups >= 3;
}

async function adminSession(request, env) {
  if (!env.ADMIN_PASSWORD_HASH || !env.ADMIN_PASSWORD_SALT) return json(request, env, {error: '管理员认证尚未配置。'}, 503);
  const body = await bodyJSON(request);
  const password = typeof body.password === 'string' ? body.password : '';
  const statuses = await rateStatuses(request, env, 'admin', password);
  const valid = await validAdminPassword(password, env);
  if (!valid) return failedLogin(request, env, 'admin', statuses, '管理员密码不正确。');
  await clearLoginFailures(env, 'admin', statuses);
  return json(request, env, {token: await issueToken(env.SESSION_SECRET, {role: 'admin'}, ADMIN_TOKEN_LIFETIME_SECONDS), expiresIn: ADMIN_TOKEN_LIFETIME_SECONDS});
}

async function careSession(request, env, wordsOnly=false) {
  const body = await bodyJSON(request), password = typeof body.password === 'string' ? body.password : '';
  const statuses = await rateStatuses(request, env, 'care', password);
  const row = await env.DB.prepare('SELECT salt, password_hash, iterations FROM care_auth WHERE id = 1').first();
  let valid = false;
  if (row && password && password.length <= 128) {
    const candidate = bytesToBase64Url(await passwordHash(password, base64UrlToBytes(row.salt), row.iterations));
    valid = constantTimeEqual(candidate, row.password_hash);
  }
  if (!row && !valid) valid = await validAdminPassword(password, env);
  if (!valid) return failedLogin(request, env, 'care', statuses, row ? '进入密码不正确。' : '请先使用管理员密码进入并设置独立密码。');
  await clearLoginFailures(env, 'care', statuses);
  if (row && Number(row.iterations) < PASSWORD_ITERATIONS) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await passwordHash(password, salt);
    await env.DB.prepare('UPDATE care_auth SET salt = ?, password_hash = ?, iterations = ?, updated_at = ? WHERE id = 1')
      .bind(bytesToBase64Url(salt), bytesToBase64Url(hash), PASSWORD_ITERATIONS, new Date().toISOString()).run();
  }
  return json(request, env, {token: await issueToken(env.SESSION_SECRET, {role: wordsOnly?'david-words':'care'}, CARE_TOKEN_LIFETIME_SECONDS), expiresIn: CARE_TOKEN_LIFETIME_SECONDS, usingAdminPassword: !row});
}

async function setCarePassword(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  const body = await bodyJSON(request), password = typeof body.password === 'string' ? body.password : '';
  if (!strongCarePassword(password)) return json(request, env, {error: '进入密码至少 12 位，并需要包含大小写字母、数字、符号中的至少三类。'}, 400);
  if (await validAdminPassword(password, env)) return json(request, env, {error: '陪伴端密码不能与管理员密码相同。'}, 400);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await passwordHash(password, salt);
  const updatedAt = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO care_auth (id, salt, password_hash, iterations, updated_at) VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET salt = excluded.salt, password_hash = excluded.password_hash,
      iterations = excluded.iterations, updated_at = excluded.updated_at`)
    .bind(bytesToBase64Url(salt), bytesToBase64Url(hash), PASSWORD_ITERATIONS, updatedAt).run();
  return json(request, env, {ok: true, token: await issueToken(env.SESSION_SECRET, {role: 'care'}, CARE_TOKEN_LIFETIME_SECONDS), updatedAt});
}

function publicIPv4(host) {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || !parts.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) return null;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) || (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0 && c === 113)) return false;
  return true;
}

function ipv6Value(host) {
  let value = host.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!value.includes(':') || !/^[0-9a-f:.]+$/.test(value) || (value.match(/::/g) || []).length > 1) return null;
  if (value.includes('.')) {
    const tail = value.slice(value.lastIndexOf(':') + 1), publicTail = publicIPv4(tail);
    if (publicTail === null) return null;
    const parts = tail.split('.').map(Number);
    value = `${value.slice(0, value.lastIndexOf(':'))}:${((parts[0] << 8) | parts[1]).toString(16)}:${((parts[2] << 8) | parts[3]).toString(16)}`;
  }
  const halves = value.split('::'), left = halves[0] ? halves[0].split(':') : [], right = halves[1] ? halves[1].split(':') : [];
  if (halves.length === 1 && left.length !== 8 || halves.length === 2 && left.length + right.length >= 8) return null;
  const groups = halves.length === 2 ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.reduce((result, group) => result << 16n | BigInt(`0x${group}`), 0n);
}

function ipv6Prefix(value, network, bits) {
  const shift = BigInt(128 - bits);
  return value >> shift === ipv6Value(network) >> shift;
}

function publicIPv6(host) {
  const value = ipv6Value(host);
  if (value === null) return null;
  if (value <= 1n || ipv6Prefix(value, '::', 96) || ipv6Prefix(value, '::ffff:0:0', 96) ||
      ipv6Prefix(value, '64:ff9b::', 96) || ipv6Prefix(value, '100::', 64) ||
      ipv6Prefix(value, 'fc00::', 7) || ipv6Prefix(value, 'fe80::', 10) || ipv6Prefix(value, 'ff00::', 8) ||
      ipv6Prefix(value, '2001::', 32) || ipv6Prefix(value, '2001:2::', 48) ||
      ipv6Prefix(value, '2001:10::', 28) || ipv6Prefix(value, '2001:20::', 28) ||
      ipv6Prefix(value, '2001:db8::', 32) || ipv6Prefix(value, '2002::', 16)) return false;
  return true;
}

function publicAddress(host) {
  const ipv4 = publicIPv4(host);
  if (ipv4 !== null) return ipv4;
  const ipv6 = publicIPv6(host);
  return ipv6 === null ? null : ipv6;
}

async function budgetedFetch(input, init, budget) {
  if (budget && budget.remaining <= 0) throw new Error('Subrequest budget exhausted');
  if (budget) budget.remaining--;
  return fetch(input, init);
}

async function publicDNSHost(host, context = {}) {
  const direct = publicAddress(host);
  if (direct !== null) return direct;
  const blockedSuffixes = ['.localhost', '.local', '.internal', '.lan', '.home', '.home.arpa', '.test', '.example', '.invalid', '.nip.io', '.sslip.io'];
  if (!host || host === 'localhost' || blockedSuffixes.some(suffix => host.endsWith(suffix)) || host === 'localtest.me' || host.endsWith('.localtest.me')) return false;
  if (context.dns?.has(host)) return context.dns.get(host);
  const lookup = (async () => {
  try {
    const lookups = await Promise.all([1, 28].map(async type => {
      const endpoint = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`;
      const response = await budgetedFetch(endpoint, {headers:{Accept:'application/dns-json'}, redirect:'manual'}, context.budget);
      if (!response.ok) throw new Error('DNS lookup failed');
      const data = await response.json();
      return (data.Answer || []).filter(answer => Number(answer.type) === type).map(answer => String(answer.data || '').replace(/^\[|\]$/g, ''));
    }));
    const addresses = lookups.flat();
    return addresses.length > 0 && addresses.every(address => publicAddress(address) === true);
  } catch (_) { return false; }
  })();
  context.dns?.set(host, lookup);
  return lookup;
}

async function safeSiteURL(value, context = {}) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' || url.port && url.port !== '443' || url.username || url.password || url.href.length > 500) return null;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!await publicDNSHost(host, context)) return null;
    url.hash = '';
    return url.href;
  } catch (_) { return null; }
}

async function careSites(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT id, name, url, created_at FROM monitored_sites ORDER BY id').all();
    return json(request, env, {sites: (rows.results || []).map(row => ({id:Number(row.id), name:row.name, url:row.url, createdAt:row.created_at}))});
  }
  const body = await bodyJSON(request);
  const name = String(body.name || '').trim().slice(0, 60), url = await safeSiteURL(body.url, {dns:new Map(), budget:{remaining:4}});
  if (!name || !url) return json(request, env, {error: '请填写名称和有效的公开网站地址。'}, 400);
  const count = await env.DB.prepare('SELECT COUNT(*) AS count FROM monitored_sites').first();
  if (Number(count?.count) >= MAX_MONITORED_SITES) return json(request, env, {error: `最多可以添加 ${MAX_MONITORED_SITES} 个网站。`}, 400);
  try {
    const result = await env.DB.prepare('INSERT INTO monitored_sites (name, url, created_at) VALUES (?, ?, ?)').bind(name, url, new Date().toISOString()).run();
    return json(request, env, {ok:true, id:Number(result.meta?.last_row_id) || 0, name, url}, 201);
  } catch (_) { return json(request, env, {error:'这个网站已经在列表里了。'}, 409); }
}

async function removeCareSite(request, env, id) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error:'网站编号无效。'}, 400);
  const result = await env.DB.prepare('DELETE FROM monitored_sites WHERE id = ?').bind(id).run();
  return json(request, env, {ok:true, removed:Number(result.meta?.changes) || 0});
}

async function checkSite(row, context) {
  const started = Date.now(), controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 5000);
  try {
    let target = await safeSiteURL(row.url, context);
    if (!target) throw new Error('Blocked target');
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await budgetedFetch(target, {method:'GET', redirect:'manual', signal:controller.signal, headers:{Accept:'text/html,application/json;q=0.9,*/*;q=0.1'}}, context.budget);
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('Location');
        response.body?.cancel().catch(() => {});
        if (!location || redirects === 3) throw new Error('Unsafe redirect');
        target = await safeSiteURL(new URL(location, target).href, context);
        if (!target) throw new Error('Unsafe redirect');
        continue;
      }
      response.body?.cancel().catch(() => {});
      return {id:Number(row.id), name:row.name, url:row.url, ok:response.status < 500, status:response.status, latency:Date.now() - started, checkedAt:new Date().toISOString()};
    }
    throw new Error('Too many redirects');
  } catch (error) {
    return {id:Number(row.id), name:row.name, url:row.url, ok:false, status:0, latency:Date.now() - started, checkedAt:new Date().toISOString(), error:error?.name === 'AbortError' ? '检查超时' : '无法连接'};
  } finally { clearTimeout(timeout); }
}

async function careSiteStatus(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  const rows = await env.DB.prepare(`SELECT id, name, url FROM monitored_sites ORDER BY id LIMIT ${MAX_MONITORED_SITES}`).all();
  const pending = rows.results || [], sites = new Array(pending.length), context = {dns:new Map(), budget:{remaining:48}};
  let cursor = 0;
  async function worker() {
    while (cursor < pending.length) {
      const index = cursor++;
      sites[index] = await checkSite(pending[index], context);
    }
  }
  await Promise.all(Array.from({length:Math.min(2, pending.length)}, worker));
  return json(request, env, {sites});
}

async function messageThread(request, env, role) {
  const authorized = role === 'owner' ? await careAuthorized(request, env) : await userAuthorized(request, env);
  if (!authorized) return json(request, env, {error: role === 'owner' ? '请重新验证进入密码。' : '请先连接云端进度。'}, 401);
  const other = role === 'owner' ? 'lynn' : 'owner';
  const query = new URL(request.url).searchParams;
  const cursor = key => !query.has(key) || (query.getAll(key).length === 1 &&
    /^[1-9]\d*$/.test(query.get(key)) && Number.isSafeInteger(Number(query.get(key))));
  if (!cursor('before') || !cursor('since') || (query.has('before') && query.has('since'))) {
    return json(request, env, {error:'留言位置无效，请重新打开信箱。'},400);
  }
  const before = Number(query.get('before')), since = Number(query.get('since'));
  // History navigation is strictly read-only, including for stale clients sending read=1.
  if (!before) {
    await deliverScheduledMessages(env);
    if (query.get('read') === '1') {
      await env.DB.prepare('UPDATE messages SET read_at = ? WHERE sender = ? AND read_at IS NULL AND photo_id IS NULL').bind(new Date().toISOString(), other).run();
    }
  }
  // Row IDs, not dates or offsets: a scheduled letter can arrive with an earlier date.
  // Polls transmit receipts but never retransmit the text of already loaded letters.
  const pageSize = 100;
  const statement = before
    ? env.DB.prepare('SELECT id,sender,body,created_at,read_at,photo_id FROM messages WHERE id < ? ORDER BY id DESC LIMIT ?').bind(before,pageSize+1)
    : env.DB.prepare(`SELECT id,sender,CASE WHEN id > ? THEN body END AS body,created_at,read_at,photo_id,
        totals.unread, totals.photos FROM messages CROSS JOIN (
          SELECT COUNT(*) AS unread, COUNT(photo_id) AS photos
          FROM messages WHERE sender=? AND read_at IS NULL
        ) AS totals ORDER BY id DESC LIMIT ?`).bind(since,other,pageSize+1);
  const rows = (await statement.all()).results;
  const page = rows.slice(0,pageSize).reverse();
  const nextBefore = rows.length > pageSize ? Number(page[0].id) : null;
  const messages = page.filter(row => row.id > since).map(row => ({
    id:Number(row.id),sender:row.sender,body:row.body,createdAt:row.created_at,
    readAt:row.read_at || '',...(row.photo_id ? {photoId:Number(row.photo_id)} : {})
  }));
  if (before) return json(request,env,{messages,nextBefore});
  const receipts = since ? page.filter(row => row.id <= since)
    .map(row => [Number(row.id), row.read_at || '', Number(row.photo_id) || 0]) : undefined;
  return json(request,env,{messages,nextBefore,receipts,
    unread:Number(rows[0]?.unread || 0),unreadPhotos:Number(rows[0]?.photos || 0)});
}

async function readPhotoNotice(request,env,id) {
  const owner=await roomPhotoOwner(request,env);
  if (!owner) return json(request,env,{error:'请先登录。'},401);
  if (!Number.isSafeInteger(id) || id<1) return json(request,env,{error:'照片编号无效。'},400);
  await env.DB.prepare('UPDATE messages SET read_at=? WHERE photo_id=? AND sender=? AND read_at IS NULL')
    .bind(new Date().toISOString(),id,owner==='david' ? 'lynn' : 'owner').run();
  return json(request,env,{ok:true});
}

async function sendMessage(request, env, sender) {
  const authorized = sender === 'owner' ? await careAuthorized(request, env) : await userAuthorized(request, env);
  if (!authorized) return json(request, env, {error: sender === 'owner' ? '请重新验证进入密码。' : '请先连接云端进度。'}, 401);
  const body = await writtenTextJSON(request), text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) return json(request, env, {error:'请填写留言。'}, 400);
  const createdAt = new Date().toISOString();
  const result = await env.DB.prepare('INSERT INTO messages (sender, body, created_at, read_at) VALUES (?, ?, ?, NULL)').bind(sender, text, createdAt).run();
  return json(request, env, {ok:true, message:{id:Number(result.meta?.last_row_id) || 0, sender, body:text, createdAt, readAt:''}}, 201);
}


const dailyMs=86_400_000;
const dailyOffset=8*3_600_000;
const dailyTemplateCount=12;
function dailyClock(now=Date.now()) {
  const local=new Date(now+dailyOffset).toISOString();
  return {
    now, day:local.slice(0,10), time:local.slice(11,16),
    tomorrow:new Date(now+dailyOffset+dailyMs).toISOString().slice(0,10)
  };
}
function fallbackDailyTemplate(day) {
  return ((Math.floor(Date.parse(day+'T00:00:00Z')/dailyMs)%dailyTemplateCount+dailyTemplateCount)%dailyTemplateCount)+1;
}
async function dailyCard(env,day,table='daily_cards') {
  const row=await env.DB.prepare(`SELECT template,content_type FROM ${table} WHERE day=?`).bind(day).first();
  return {day, template:row?.template ?? fallbackDailyTemplate(day), custom:!!row?.content_type, configured:!!row};
}
async function davidDaily(request,env,care,clock,query){
  const reply=(body,status=200)=>json(request,env,body,status);
  const db=env.DB;
  if(care&&request.method==='POST'){
    await db.prepare('INSERT INTO david_care_presence (id,last_seen_ms) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET last_seen_ms=MAX(last_seen_ms,excluded.last_seen_ms)').bind(clock.now).run();
    return reply({ok:true});
  }
  if(care&&request.method==='PUT'){
    const body=await writtenTextJSON(request);
    const target=body?.day;
    if(body?.calendarEdit===true){
      if(!validDay(target)||target>clock.day||new Date(target+'T12:00:00Z').toISOString().slice(0,10)!==target)
        return reply({error:'请选择今天或过去的日期。'},400);
    }else if(target!==clock.day)return reply({error:'已经跨到新的一天。下面的草稿还在，请确认后再保存。',day:clock.day},409);
    if(typeof body.note!=='string')return reply({error:'请填写有效的心情文字。'},400);
    const note=body.note.trim(),level=body.level??null;
    if(level!==null&&(!moodBucket(level)||typeof level!=='string'))return reply({error:'请选择有效的心情。'},400);
    if(new TextEncoder().encode(note).byteLength>512*1024)return reply({error:'这次记录太长，超出了单条存储容量。'},413);
    if(!note&&level===null){
      await db.prepare('DELETE FROM david_daily_moods WHERE day=?').bind(target).run();
      return reply({day:target,mood:null});
    }
    const updatedAt=new Date(clock.now).toISOString();
    const row=await db.prepare('INSERT INTO david_daily_moods(day,note,updated_at,level) VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET note=excluded.note,updated_at=excluded.updated_at,level=CASE WHEN ? THEN excluded.level ELSE david_daily_moods.level END RETURNING day,note,updated_at AS updatedAt,level').bind(target,note,updatedAt,level,Object.hasOwn(body,'level')?1:0).first();
    return reply({day:target,mood:row});
  }
  if(request.method!=='GET')return reply({error:'不支持此操作。'},405);
  const monthQuery=query.get('month'), month=monthQuery==='current'?clock.day.slice(0,7):monthQuery, selected=query.get('day');
  if(month!==null&&selected!==null)return reply({error:'请只查询月份或日期。'},400);
  if(month!==null){
    if(!/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(month)||month>clock.day.slice(0,7))return reply({error:'要查看的月份无效。'},400);
    const lower=month+'-01',upper=month+'-31';
    const [david,lynn]=await Promise.all([
      db.prepare('SELECT day FROM david_daily_moods WHERE day BETWEEN ? AND ?').bind(lower,upper).all(),
      db.prepare('SELECT DISTINCT mood_date AS day FROM moods WHERE mood_date BETWEEN ? AND ?').bind(lower,upper).all(),
    ]);
    return reply({today:clock.day,month,days:{david:david.results.map(row=>row.day),lynn:lynn.results.map(row=>row.day)}});
  }
  if(selected!==null){
    if(!validDay(selected)||new Date(selected+'T12:00:00Z').toISOString().slice(0,10)!==selected||selected>clock.day)return reply({error:'要查看的日期无效。'},400);
    const [david,lynn]=await Promise.all([
      db.prepare('SELECT level,note,updated_at AS updatedAt FROM david_daily_moods WHERE day=?').bind(selected).first(),
      db.prepare('SELECT COALESCE(feeling,level) AS level,note,created_at AS updatedAt FROM moods WHERE mood_date=? ORDER BY id DESC LIMIT 1').bind(selected).first(),
    ]);
    return reply({today:clock.day,day:selected,entries:{david:david||null,lynn:lynn||null}});
  }
  if(care){
    const row=await db.prepare('SELECT day,level,note,updated_at AS updatedAt FROM david_daily_moods WHERE day=?').bind(clock.day).first();
    return reply({day:clock.day,mood:row||null});
  }
  const from=new Date(clock.now+dailyOffset-6*dailyMs).toISOString().slice(0,10);
  const [presence,history]=await Promise.all([
    db.prepare('SELECT last_seen_ms FROM david_care_presence WHERE id=1').first(),
    db.prepare('SELECT day,level,note,updated_at AS updatedAt FROM david_daily_moods WHERE day BETWEEN ? AND ? ORDER BY day DESC').bind(from,clock.day).all()
  ]);
  const last=presence?.last_seen_ms;
  return reply({day:clock.day,online:!!last&&clock.now-last<145000,lastSeenAt:last?new Date(last).toISOString():null,moods:history.results});
}

const DAVID_READING_GOAL=100;
function davidReadingDay(word){
  const date=/^\d{4}-\d{2}-\d{2}$/;
  if(typeof word?.firstLearnedReportOn==='string'&&date.test(word.firstLearnedReportOn))return word.firstLearnedReportOn;
  return typeof word?.firstLearnedOn==='string'&&date.test(word.firstLearnedOn)?word.firstLearnedOn:null;
}
async function davidWords(request,env,path) {
  const reply=(body,status=200)=>json(request,env,body,status);
  const token=await verifyToken(env.SESSION_SECRET,bearer(request));
  const owner=['david-words','care','admin'].includes(token?.role);
  const summary=path==='/daily/david/words';
  const activity=path==='/david/word-presence';
  if (!(summary ? await userAuthorized(request,env) : owner)) return reply({error:'请先登录。'},401);
  if (summary && request.method!=='GET' || activity && request.method!=='POST' ||
      !summary && !activity && !['GET','PUT'].includes(request.method)) return reply({error:'操作不支持。'},405);
  const db=env.DB, clock=dailyClock();
  if(activity){
    await db.prepare('INSERT INTO david_word_presence(id,last_seen) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET last_seen=MAX(last_seen,excluded.last_seen)').bind(clock.now).run();
    return reply({ok:true});
  }
  const read=()=>db.prepare('SELECT revision,updated_at,payload FROM david_word_progress WHERE id=1').first();
  if (summary) {
    const [row,presence]=await Promise.all([read(),db.prepare('SELECT last_seen FROM david_word_presence WHERE id=1').first()]);
    const state=row ? JSON.parse(row.payload).state : null;
    const counts=new Map(),from=new Date(clock.now+dailyOffset-30*dailyMs).toISOString().slice(0,10);
    const tracks={reading:{practiced:0,remembered:0,groups:0},listening:{practiced:0,remembered:0,groups:0}};
    let total=0,remembered=0;
    for(const [id,word] of Object.entries(state?.words||{})){
      if(!word || !(word.attempts>0))continue;
      total++;
      const track=state?.custom?.[id]?.track || (/^\d+-/.test(id)?'reading':/^[AB]\d+-/.test(id)?'listening':null);
      const kept=word.longTermSuccesses>0;
      if(kept)remembered++;
      if(track==='reading'||track==='listening'){
        tracks[track].practiced++;
        if(kept)tracks[track].remembered++;
      }
      const learnedDay=track==='listening'?null:davidReadingDay(word);
      if(learnedDay&&learnedDay>=from&&learnedDay<=clock.day)
        counts.set(learnedDay,(counts.get(learnedDay)||0)+1);
    }
    for(const [id,part] of Object.entries(state?.lists||{})){
      const track=/^\d+$/.test(id)?'reading':/^[AB]\d+$/.test(id)?'listening':null;
      if(track&&Array.isArray(part?.groups))tracks[track].groups+=new Set(part.groups.filter(n=>Number.isInteger(n)&&n>=0&&n<100)).size;
    }
    const count=(n,max)=>Number.isSafeInteger(n)&&n>=0?Math.min(max,n):0;
    const days=Array.from({length:31},(_,i)=>{
      const date=new Date(clock.now+dailyOffset-(30-i)*dailyMs).toISOString().slice(0,10);
      const actions=Number.isSafeInteger(state?.activity?.[date])?Math.max(0,state.activity[date]):0;
      const row={date,newWords:counts.get(date)||0,actions};
      const entry=state?.studyLog?.[date];
      if(entry&&typeof entry==='object'){
        const attempts=count(entry.attempts,20000),correct=count(entry.correct,attempts),activeMs=count(entry.activeMs,86400000);
        if(attempts||activeMs)row.study={attempts,correct,seconds:Math.floor(activeMs/1000)};
      }
      return row;
    });
    const last=presence?.last_seen;
    return reply({day:clock.day,online:!!last&&clock.now-last<145000,lastSeenAt:last?new Date(last).toISOString():null,
      updatedAt:row?.updated_at??null,readingGoal:DAVID_READING_GOAL,total,remembered,tracks,days});
  }
  if(request.method==='GET'){
    const row=await read();
    return reply({revision:row?.revision??0,progress:row?JSON.parse(row.payload):null});
  }
  const {revision,progress}=await writtenTextJSON(request), s=progress?.state;
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  if(!Number.isSafeInteger(revision)||revision<0||progress?.app!=='reading30'||![1,2].includes(s?.version)||
     !object(s.words)||!object(s.lists)||!object(s.activity)||!/^\d{4}-\d{2}-\d{2}$/.test(s.startDate))
    return reply({error:'进度格式不正确。'},400);
  const payload=JSON.stringify({app:'reading30',version:s.version,state:s}), at=new Date(clock.now).toISOString();
  const write=revision===0
    ? db.prepare('INSERT OR IGNORE INTO david_word_progress(id,revision,updated_at,payload) VALUES (1,1,?,?)').bind(at,payload)
    : db.prepare('UPDATE david_word_progress SET revision=revision+1,updated_at=?,payload=? WHERE id=1 AND revision=?').bind(at,payload,revision);
  const result=await write.run();
  if(!result.meta.changes)return reply({error:'另一台设备有更新，请先导出这台设备的进度，再手动读取云端。'},409);
  return reply({revision:revision+1,updatedAt:at});
}

async function manageDailyCard(request,env,url,day,table='daily_cards'){
  const reply=(body,status=200)=>json(request,env,body,status),method=request.method;
    if (method==='GET') return reply({card:await dailyCard(env,day,table)});
    if (!['PUT','DELETE'].includes(method)) return reply({error:'操作未找到。'},404);
    if (url.searchParams.get('date')!==day) return reply({error:'已跨天，请刷新明天的日期后重试。'},409);
    if (method==='DELETE') {
      await env.DB.prepare(`DELETE FROM ${table} WHERE day=?`).bind(day).run();
      return reply({card:await dailyCard(env,day,table)});
    }
    const type=(request.headers.get('Content-Type') || '').split(';')[0].toLowerCase();
    let number=null, data=null;
    if (type==='application/json') {
      const body=await bodyJSON(request);
      number=body?.template;
      if (!Number.isInteger(number) || number<1 || number>dailyTemplateCount) return reply({error:'请选择一张默认插画。'},400);
    } else {
      if (!['image/jpeg','image/png','image/webp'].includes(type)) return reply({error:'请选择 JPG、PNG 或 WebP 图片。'},415);
      if (Number(request.headers.get('Content-Length'))>MAX_ROOM_PHOTO) return reply({error:'压缩后的图片最多 1.5 MB。'},413);
      data=new Uint8Array(await request.arrayBuffer());
      if (!data.length || data.length>MAX_ROOM_PHOTO) return reply({error:'压缩后的图片最多 1.5 MB。'},413);
    }
    await env.DB.prepare(`INSERT INTO ${table}(day,template,content_type,blob_data) VALUES (?,?,?,?) ON CONFLICT(day) DO UPDATE SET template=excluded.template,content_type=excluded.content_type,blob_data=excluded.blob_data`)
      .bind(day,number,data ? type : null,data).run();
    return reply({card:await dailyCard(env,day,table)});
}

async function davidCareRoute(request,env,url,clock,care,action,id) {
  const reply=(body,status=200)=>json(request,env,body,status),db=env.DB,method=request.method;
  const now=new Date(clock.now).toISOString();
  if(action==='wishes')return davidWishes(request,env,care,id);
  if (action==='card' && !care) return manageDailyCard(request,env,url,clock.tomorrow,'david_daily_cards');
  if(action==='image'&&method==='GET'){
    const day=care ? clock.day : clock.tomorrow;
    if(url.searchParams.get('date')!==day)return reply({error:'日期已经变化，请刷新。'},409);
    if(care&&!await db.prepare('SELECT day FROM david_daily_checkins WHERE day=?').bind(day).first())
      return reply({error:'先点今日打卡，再打开图片。'},409);
    const item=await db.prepare('SELECT content_type,blob_data FROM david_daily_cards WHERE day=?').bind(day).first();
    if(!item?.blob_data)return reply({error:'今天没有自定义打卡图。'},404);
    const bytes=blobValue(item.blob_data);
    if(!bytes.byteLength||bytes.byteLength>MAX_ROOM_PHOTO)return reply({error:'图片无法读取。'},422);
    return new Response(bytes,{headers:headers(request,env,{'Content-Type':item.content_type,'Content-Length':String(bytes.byteLength)})});
  }
  if(care){
    if(action==='check-in'&&method==='POST'){
      await db.prepare('INSERT OR IGNORE INTO david_daily_checkins(day,checked_at) VALUES (?,?)').bind(clock.day,now).run();
      const item=await db.prepare('SELECT checked_at FROM david_daily_checkins WHERE day=?').bind(clock.day).first();
      return reply({checkedAt:item.checked_at,card:await dailyCard(env,clock.day,'david_daily_cards')});
    }
    if(action==='inbox'&&method==='GET'||action==='surprise'&&method==='POST'&&id){
      const saved=await db.prepare('SELECT payload FROM david_word_progress WHERE id=1').first();
      const words=saved ? JSON.parse(saved.payload).state.words : {};
      // The Cixu reading plan sets a fixed goal of 100 independently recalled new reading words.
      const goal=DAVID_READING_GOAL,learned=Object.values(words).filter(w=>davidReadingDay(w)===clock.day&&w?.correct>0).length;
      const goalDone=learned>=goal;
      if(action==='surprise'){
        if(!goalDone)return reply({error:'完成今天的词序阅读目标后，才可以打开这封信。'},409);
        const letter=await db.prepare(`UPDATE david_surprise_letters SET opened_at=?
          WHERE id=? AND opened_at IS NULL AND unlock_date<=? RETURNING id,body,gift,opened_at AS openedAt`).bind(now,id,clock.day).first();
        if(letter)return reply({letter});
        const opened=await db.prepare('SELECT id,body,gift,opened_at AS openedAt FROM david_surprise_letters WHERE id=? AND opened_at IS NOT NULL').bind(id).first();
        return opened ? reply({letter:opened}) : reply({error:'这封信还未到开启日期，或已经撤回。'},404);
      }
      const [company,letters,checked]=await Promise.all([
        db.prepare('SELECT active_until,updated_at FROM david_companionship WHERE id=1').first(),
        db.prepare('SELECT id,gift,unlock_date AS unlockDate FROM david_surprise_letters WHERE opened_at IS NULL AND unlock_date<=? ORDER BY unlock_date,id LIMIT 10').bind(clock.day).all(),
        db.prepare('SELECT checked_at AS checkedAt FROM david_daily_checkins WHERE day=?').bind(clock.day).first()
      ]);
      return reply({companion:companionFromRow(company,clock.now),letters:letters.results,goal,learned,goalDone,
        checkedAt:checked?.checkedAt??null,card:checked?await dailyCard(env,clock.day,'david_daily_cards'):null});
    }
    return reply({error:'操作不支持。'},405);
  }
  if(action==='overview'&&method==='GET'){
    await deliverDavidScheduled(env,now);
    const [company,notes,letters]=await Promise.all([
      db.prepare('SELECT active_until,updated_at FROM david_companionship WHERE id=1').first(),
      db.prepare('SELECT id,body,scheduled_for AS scheduledFor,delivered_at AS deliveredAt FROM david_scheduled_messages ORDER BY id DESC LIMIT 50').all(),
      db.prepare('SELECT id,body,gift,unlock_date AS unlockDate,opened_at AS openedAt FROM david_surprise_letters ORDER BY id DESC LIMIT 50').all()
    ]);
    return reply({companion:companionFromRow(company,clock.now),notes:notes.results,letters:letters.results,day:clock.day,time:clock.time});
  }
  if(method==='DELETE'&&id&&(action==='note'||action==='surprise')){
    const [table,done]=action==='note' ? ['david_scheduled_messages','delivered_at'] : ['david_surprise_letters','opened_at'];
    const result=await db.prepare(`DELETE FROM ${table} WHERE id=? AND ${done} IS NULL`).bind(id).run();
    return Number(result.meta?.changes) ? reply({ok:true}) : reply({error:'已送达、已打开或不存在。'},409);
  }
  if(method!=='POST'||!['company','note','surprise'].includes(action)||id)return reply({error:'操作不支持。'},405);
  const body=await writtenTextJSON(request);
  if(action==='company'){
    if(typeof body.active!=='boolean')return reply({error:'陪伴状态无效。'},400);
    const until=body.active?new Date(clock.now+45*60000).toISOString():null;
    await db.prepare(`INSERT INTO david_companionship(id,active_until,updated_at) VALUES (1,?,?)
      ON CONFLICT(id) DO UPDATE SET active_until=excluded.active_until,updated_at=excluded.updated_at`).bind(until,now).run();
    return reply({ok:true});
  }
  const text=typeof body.body==='string'?body.body.trim():'';
  if(!text)return reply({error:'请填写留言或信件正文。'},400);
  if(action==='note'){
    const t=typeof body.scheduledFor==='string'?Date.parse(body.scheduledFor):NaN;
    if(!Number.isFinite(t)||t<clock.now||t>clock.now+366*dailyMs)return reply({error:'请选择未来一年内的有效投递时间。'},400);
    await db.prepare('INSERT INTO david_scheduled_messages(body,scheduled_for,created_at) VALUES (?,?,?)').bind(text,new Date(t).toISOString(),now).run();
  }else{
    const {unlockDate,gift}=body;
    if(!validDay(unlockDate)||unlockDate<clock.day||typeof gift!=='string'||!['💜','🎁','🍎','🌷','⭐','🧋'].includes(gift))
      return reply({error:'请选择小礼物和今天之后的日期。'},400);
    await db.prepare('INSERT INTO david_surprise_letters(body,gift,unlock_date,created_at) VALUES (?,?,?,?)').bind(text,gift,unlockDate,now).run();
  }
  return reply({ok:true},201);
}

async function dailyRoute(request,env,url,care=false) {
  const reply=(body,status=200)=>json(request,env,body,status);
  if (!(care ? await careAuthorized(request,env) : await userAuthorized(request,env))) {
    return reply({error:care?'请先登录关心面板。':'请先登录小词窝。'},401);
  }
  const clock=dailyClock(), {method}=request, path=url.pathname;
  if(path===(care?'/care/daily/david':'/daily/david'))return await davidDaily(request,env,care,clock,url.searchParams);
  const reverse=path.match(/^\/(?:care\/)?daily\/david\/care\/(overview|inbox|company|note|surprise|card|image|check-in|wishes)(?:\/(\d+))?$/);
  if(reverse)return davidCareRoute(request,env,url,clock,care,reverse[1],Number(reverse[2])||null);
  if (path.endsWith('/image') && method==='GET') {
    const day=care ? clock.tomorrow : clock.day;
    if (url.searchParams.get('date')!==day) return reply({error:'日期已经变化，请刷新。'},409);
    const row=await env.DB.prepare('SELECT content_type,blob_data FROM daily_cards WHERE day=?').bind(day).first();
    if (!row?.blob_data) return reply({error:'暂时没有自定义打卡图。'},404);
    const bytes=blobValue(row.blob_data);
    if (!bytes.byteLength || bytes.byteLength>MAX_ROOM_PHOTO) return reply({error:'图片无法读取。'},422);
    return new Response(bytes,{headers:headers(request,env,{'Content-Type':row.content_type,'Content-Length':String(bytes.byteLength)})});
  }
  if (care && path==='/care/daily/card') return await manageDailyCard(request,env,url,clock.tomorrow);
  if (!care && path==='/daily' && method==='GET') {
    const [card,checked,reminders]=await Promise.all([
      dailyCard(env,clock.day),
      env.DB.prepare('SELECT checked_at FROM daily_checkins WHERE day=?').bind(clock.day).first(),
      env.DB.prepare('SELECT id,label,time,dismissed_day AS dismissedDay FROM daily_reminders ORDER BY time,id').all()
    ]);
    return reply({clock,card,checkedAt:checked?.checked_at || null,reminders:reminders.results || []});
  }
  if (!care && path==='/daily/check-in' && method==='POST') {
    await env.DB.prepare('INSERT OR IGNORE INTO daily_checkins(day,checked_at) VALUES (?,?)').bind(clock.day,new Date(clock.now).toISOString()).run();
    const item=await env.DB.prepare('SELECT checked_at FROM daily_checkins WHERE day=?').bind(clock.day).first();
    return reply({checkedAt:item.checked_at,card:await dailyCard(env,clock.day),clock});
  }
  const match=path.match(/^\/daily\/reminders(?:\/(\d+)(\/dismiss)?)?$/);
  if (!care && match) {
    const id=match[1]?Number(match[1]):null;
    if (id!==null && (!Number.isSafeInteger(id) || id<1)) return reply({error:'提醒编号无效。'},400);
    if (id!==null && match[2] && method==='POST') {
      if (url.searchParams.get('date')!==clock.day) return reply({error:'日期已经变化，请刷新提醒。'},409);
      const result=await env.DB.prepare('UPDATE daily_reminders SET dismissed_day=? WHERE id=? AND time<=?').bind(clock.day,id,clock.time).run();
      return result.meta?.changes ? reply({ok:true}) : reply({error:'提醒不存在或还没到时间。'},404);
    }
    if (!match[2] && id!==null && method==='DELETE') {
      await env.DB.prepare('DELETE FROM daily_reminders WHERE id=?').bind(id).run();
      return reply({ok:true});
    }
    if (!match[2] && ((id===null && method==='POST') || (id!==null && method==='PUT'))) {
      const body=await bodyJSON(request);
      const label=typeof body?.label==='string' ? body.label.trim() : '', time=body?.time;
      if (!label || label.length>100 || typeof time!=='string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return reply({error:'填写 1–100 字提醒和有效的北京时间。'},400);
      const row=id===null
        ? await env.DB.prepare('INSERT INTO daily_reminders(label,time) SELECT ?,? WHERE (SELECT COUNT(*) FROM daily_reminders)<12 RETURNING id').bind(label,time).first()
        : await env.DB.prepare('UPDATE daily_reminders SET label=?,time=? WHERE id=? RETURNING id').bind(label,time,id).first();
      if (!row) return reply({error:id===null?'最多可保存 12 条每日提醒。':'这条提醒已移除。'},id===null?409:404);
      return reply({id:Number(row.id)},id===null?201:200);
    }
  }
  return reply({error:'接口不存在。'},404);
}

async function careCompanion(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT active_until, updated_at FROM companionship WHERE id = 1').first();
    return json(request, env, {companion: companionFromRow(row)});
  }
  const body = await bodyJSON(request), active = body.active === true;
  const minutes = Math.max(15, Math.min(120, Number(body.minutes) || 45));
  const updatedAt = new Date().toISOString(), activeUntil = active ? new Date(Date.now() + minutes * 60_000).toISOString() : null;
  await env.DB.prepare(`INSERT INTO companionship (id, active_until, updated_at) VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET active_until = excluded.active_until, updated_at = excluded.updated_at`).bind(activeUntil, updatedAt).run();
  return json(request, env, {ok:true, companion:companionFromRow({active_until:activeUntil, updated_at:updatedAt})});
}

async function careScheduledMessages(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  await deliverScheduledMessages(env);
  if (request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT id, body, scheduled_for, created_at, delivered_at FROM scheduled_messages ORDER BY scheduled_for DESC LIMIT 50').all();
    return json(request, env, {messages:(rows.results || []).map(row => ({id:Number(row.id), body:row.body, scheduledFor:row.scheduled_for, createdAt:row.created_at, deliveredAt:row.delivered_at || ''}))});
  }
  const body = await writtenTextJSON(request), text = typeof body.body === 'string' ? body.body.trim() : '';
  const when = typeof body.scheduledFor === 'string' ? new Date(body.scheduledFor) : new Date(NaN);
  if (!text) return json(request, env, {error:'请填写定时留言。'}, 400);
  if (!Number.isFinite(when.getTime()) || when.getTime() < Date.now() - 60_000 || when.getTime() > Date.now() + 366 * 86400_000) return json(request, env, {error:'请选择未来一年内的有效投递时间。'}, 400);
  const createdAt = new Date().toISOString(), scheduledFor = when.toISOString();
  const result = await env.DB.prepare('INSERT INTO scheduled_messages (body, scheduled_for, created_at, delivered_at) VALUES (?, ?, ?, NULL)').bind(text, scheduledFor, createdAt).run();
  return json(request, env, {ok:true, message:{id:Number(result.meta?.last_row_id) || 0, body:text, scheduledFor, createdAt, deliveredAt:''}}, 201);
}

async function removeScheduledMessage(request, env, id) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error:'定时留言编号无效。'}, 400);
  const result = await env.DB.prepare('DELETE FROM scheduled_messages WHERE id = ? AND delivered_at IS NULL').bind(id).run();
  return json(request, env, {ok:true, removed:Number(result.meta?.changes) || 0});
}

async function careSurprises(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (request.method === 'GET') {
    const rows = await env.DB.prepare('SELECT id, body, gift, unlock_date, created_at, opened_at FROM surprise_letters ORDER BY unlock_date DESC, id DESC LIMIT 50').all();
    return json(request, env, {letters:(rows.results || []).map(row => ({id:Number(row.id), body:row.body, gift:row.gift, unlockDate:row.unlock_date, createdAt:row.created_at, openedAt:row.opened_at || ''}))});
  }
  const body = await writtenTextJSON(request), text = typeof body.body === 'string' ? body.body.trim() : '', gift = typeof body.gift === 'string' ? body.gift.trim() : '💜', unlockDate = String(body.unlockDate || '');
  if (!text) return json(request, env, {error:'请填写惊喜信正文。'}, 400);
  if (!gift || [...gift].length > 4) return json(request, env, {error:'请选择一个简短的礼物图标。'}, 400);
  if (!validDay(unlockDate)) return json(request, env, {error:'惊喜信日期无效。'}, 400);
  const createdAt = new Date().toISOString();
  const result = await env.DB.prepare('INSERT INTO surprise_letters (body, gift, unlock_date, created_at, opened_at) VALUES (?, ?, ?, ?, NULL)').bind(text, gift, unlockDate, createdAt).run();
  return json(request, env, {ok:true, letter:{id:Number(result.meta?.last_row_id) || 0, body:text, gift, unlockDate, createdAt, openedAt:''}}, 201);
}

async function removeSurprise(request, env, id) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error:'惊喜信编号无效。'}, 400);
  const result = await env.DB.prepare('DELETE FROM surprise_letters WHERE id = ? AND opened_at IS NULL').bind(id).run();
  return json(request, env, {ok:true, removed:Number(result.meta?.changes) || 0});
}

function roomWishInfo(row) {
  return {id:Number(row.id), body:row.body, status:row.status, cost:row.cost, createdAt:row.created_at, decidedAt:row.decided_at};
}

async function davidWishes(request,env,care,id){
  const db=env.DB,reply=(body,status=200)=>json(request,env,body,status);
  const at=new Date(Date.now()).toISOString(),table='david_room_wishes';
  const getCredit=async()=>{
    const cloud=await db.prepare('SELECT revision,payload FROM david_word_progress WHERE id=1').first();
    const state=cloud?JSON.parse(cloud.payload).state:{};
    const words=Object.values(state.words||{});
    const learned=words.filter(w=>w?.attempts>0).length,longTerm=words.filter(w=>w?.longTermSuccesses>0).length;
    const days=Object.entries(state.activity||{}).filter(([d,n])=>validDay(d)&&Number.isSafeInteger(n)&&n>0).length;
    return {revision:cloud?.revision??0,earned:learned+2*longTerm+5*days};
  };
  if(request.method==='GET'&&!id){
    const [rows,credit,spent]=await Promise.all([
      db.prepare(`SELECT * FROM ${table} ORDER BY (status='pending') DESC,id DESC LIMIT 100`).all(),
      getCredit(),db.prepare(`SELECT COALESCE(SUM(cost),0) AS points FROM ${table} WHERE status='approved'`).first()
    ]);
    return reply({wishes:rows.results.map(roomWishInfo),earned:credit.earned,spent:spent.points,available:Math.max(0,credit.earned-spent.points)});
  }
  if(request.method!=='POST'||(care?!!id:!id))return reply({error:'操作不支持。'},405);
  const body=await writtenTextJSON(request);
  if(care){
    const text=typeof body.body==='string'?body.body.trim():'';
    if(!text||text.length>180||typeof body.requestKey!=='string'||!/^[-0-9a-f]{36}$/i.test(body.requestKey))
      return reply({error:'请填写不超过 180 字的家具愿望。'},400);
    await db.prepare(`INSERT OR IGNORE INTO ${table}(request_key,body,created_at) VALUES (?,?,?)`).bind(body.requestKey,text,at).run();
    const row=await db.prepare(`SELECT * FROM ${table} WHERE request_key=?`).bind(body.requestKey).first();
    if(row.body!==text)return reply({error:'内容已改变，请重新提交。'},409);
    return reply({wish:roomWishInfo(row)},201);
  }
  const {status,cost}=body,approve=status==='approved';
  if(!Number.isSafeInteger(id)||id<=0||(!approve&&status!=='declined')||(approve&&(!Number.isSafeInteger(cost)||cost<0)))
    return reply({error:'请填写有效的处理方式和星光数量。'},400);
  const credit=await getCredit();
  const updated=await db.prepare(`UPDATE ${table} SET status=?,cost=?,decided_at=? WHERE id=? AND status='pending'
    AND (?=0 OR (COALESCE((SELECT revision FROM david_word_progress WHERE id=1),0)=?
      AND (SELECT COALESCE(SUM(cost),0) FROM ${table} WHERE status='approved')+?<=?))
    RETURNING *`).bind(status,approve?cost:null,at,id,approve?1:0,credit.revision,approve?cost:0,credit.earned).first();
  if(updated)return reply({wish:roomWishInfo(updated)});
  const prior=await db.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first();
  if(prior?.status===status&&(!approve||prior.cost===cost))return reply({wish:roomWishInfo(prior)});
  return reply({error:prior?'已经处理过，或可用星光不足。':'这条愿望不存在。'},prior?409:404);
}

async function listRoomWishes(env) {
  const {results} = await env.DB.prepare(`SELECT id, body, status, cost, created_at, decided_at
    FROM room_wishes ORDER BY (status = 'pending') DESC, id DESC LIMIT 100`).all();
  return (results || []).map(roomWishInfo);
}

async function createRoomWish(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error:'请先输入同步密码。'}, 401);
  const {body, requestKey} = await bodyJSON(request) || {};
  const text = typeof body === 'string' ? body.trim() : '';
  if (!text || text.length > 180 || typeof requestKey !== 'string' || !/^[a-f\d-]{36}$/i.test(requestKey)) {
    return json(request, env, {error:'请写下 1 到 180 字的家具愿望。'}, 400);
  }
  // A retry after a dropped response returns the same wish.
  await env.DB.prepare(`INSERT INTO room_wishes (request_key, body, created_at)
    VALUES (?, ?, ?) ON CONFLICT(request_key) DO NOTHING`).bind(requestKey,text,new Date().toISOString()).run();
  const row = await env.DB.prepare('SELECT * FROM room_wishes WHERE request_key = ?').bind(requestKey).first();
  if (row.body !== text) return json(request, env, {error:'内容已修改，请重新提交。'}, 409);
  return json(request, env, {wish:roomWishInfo(row)},201);
}

async function roomStarCredit(env) {
  const row = await env.DB.prepare('SELECT revision, encoding, payload FROM sync_state WHERE id = 1').first();
  if (!row) return {earned:0, revision:0};
  const state = await stateFromPayload(row.payload,row.encoding);
  const {seen, remembered, studyDays} = overviewFromState(state,row.revision,'').totals;
  return {earned:seen + 2 * remembered + 5 * studyDays, revision:Number(row.revision)};
}

async function careRoomWishes(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error:'请重新验证进入密码。'}, 401);
  const [wishes, credit, row] = await Promise.all([
    listRoomWishes(env), roomStarCredit(env),
    env.DB.prepare("SELECT COALESCE(SUM(cost),0) AS spent FROM room_wishes WHERE status = 'approved'").first()
  ]);
  const spent = Number(row.spent);
  return json(request, env, {wishes, earned:credit.earned, spent, available:Math.max(0,credit.earned-spent)});
}

async function decideRoomWish(request, env, id) {
  if (!await careAuthorized(request, env)) return json(request, env, {error:'请重新验证进入密码。'}, 401);
  const {status, cost} = await bodyJSON(request) || {};
  const approved = status === 'approved';
  if (!Number.isSafeInteger(id) || id < 1 || (approved ? !Number.isSafeInteger(cost) || cost < 0 : status !== 'declined')) {
    return json(request, env, {error:'请填写有效的星光数。'}, 400);
  }
  const at = new Date().toISOString();
  let row;
  if (approved) {
    const credit = await roomStarCredit(env);
    // Check the progress revision, balance and pending wish in the same write.
    row = await env.DB.prepare(`UPDATE room_wishes SET status = 'approved', cost = ?, decided_at = ?
      WHERE id = ? AND status = 'pending'
      AND COALESCE((SELECT revision FROM sync_state WHERE id = 1), 0) = ?
      AND (? = 0 OR (SELECT COALESCE(SUM(cost),0) FROM room_wishes WHERE status = 'approved') + ? <= ?)
      RETURNING *`).bind(cost,at,id,credit.revision,cost,cost,credit.earned).first();
  } else {
    row = await env.DB.prepare(`UPDATE room_wishes SET status = 'declined', decided_at = ?
      WHERE id = ? AND status = 'pending' RETURNING *`).bind(at,id).first();
  }
  if (row) return json(request, env, {wish:roomWishInfo(row)});
  const current = await env.DB.prepare('SELECT * FROM room_wishes WHERE id = ?').bind(id).first();
  if (!current) return json(request, env, {error:'这条愿望不存在。'},404);
  if (current.status === status && (!approved || current.cost === cost)) return json(request,env,{wish:roomWishInfo(current)});
  return json(request, env, {error:current.status === 'pending' ? '星光不足或进度刚刚更新，请刷新后再试。' : '这条愿望已经处理过了。'},409);
}

async function companionHome(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error:'请先连接云端进度。'}, 401);
  await deliverScheduledMessages(env);
  const stateRow = await env.DB.prepare('SELECT encoding, payload FROM sync_state WHERE id = 1').first();
  if (stateRow) {
    try { await syncMilestones(env, await stateFromPayload(stateRow.payload, stateRow.encoding)); }
    catch (error) { console.error(JSON.stringify({event:'milestone_sync_failed', message:error?.message || String(error)})); }
  }
  const [companion, milestones, surprises, photos, davidPhotos, wishes] = await Promise.all([
    env.DB.prepare('SELECT active_until, updated_at FROM companionship WHERE id = 1').first(),
    env.DB.prepare('SELECT code, title, detail, achieved_at FROM milestones ORDER BY achieved_at DESC LIMIT 30').all(),
    env.DB.prepare('SELECT id, body, gift, unlock_date, created_at, opened_at FROM surprise_letters WHERE opened_at IS NULL ORDER BY unlock_date, id LIMIT 10').all(),
    roomPhotoList(env,'lynn'),
    roomPhotoList(env,'david',true),
    listRoomWishes(env)
  ]);
  return json(request, env, {
    companion:companionFromRow(companion),
    wishes,
    milestones:(milestones.results || []).map(row => ({code:row.code, title:row.title, detail:row.detail, achievedAt:row.achieved_at})),
    surprises:(surprises.results || []).map(row => ({id:Number(row.id), body:row.body, gift:row.gift, unlockDate:row.unlock_date, createdAt:row.created_at, openedAt:row.opened_at || ''})),
    photos, davidPhotos
  });
}

async function recordMood(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error:'请先连接云端进度。'}, 401);
  const body = await writtenTextJSON(request), choice = String(body?.level || ''), note = typeof body?.note === 'string' ? body.note.trim() : '', moodDate = String(body?.date || '');
  const level=moodBucket(choice),feeling=choice!==level?choice:null;
  if (!level || !validDay(moodDate) || moodDate>dailyClock().day || new Date(moodDate+'T12:00:00Z').toISOString().slice(0,10)!==moodDate) return json(request, env, {error:'今天的心情格式不正确。'}, 400);
  const createdAt = new Date().toISOString();
  await env.DB.prepare('INSERT INTO moods (mood_date, level, note, created_at, feeling) VALUES (?, ?, ?, ?, ?)').bind(moodDate, level, note, createdAt, feeling).run();
  await env.DB.prepare('DELETE FROM moods WHERE id NOT IN (SELECT id FROM moods ORDER BY id DESC LIMIT 400)').run();
  return json(request, env, {ok:true, mood:{date:moodDate, level, note, createdAt,...(feeling?{feeling}:{})}}, 201);
}

async function openSurprise(request, env, id) {
  if (!await userAuthorized(request, env)) return json(request, env, {error:'请先连接云端进度。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error:'惊喜信编号无效。'}, 400);
  const openedAt = new Date().toISOString();
  const letter = await env.DB.prepare('UPDATE surprise_letters SET opened_at = ? WHERE id = ? AND opened_at IS NULL RETURNING id, body, gift, unlock_date, created_at, opened_at').bind(openedAt, id).first();
  if (!letter) return json(request, env, {error:'这封惊喜信已经打开或不存在。'}, 404);
  return json(request, env, {ok:true, letter:{id:Number(letter.id), body:letter.body, gift:letter.gift, unlockDate:letter.unlock_date, createdAt:letter.created_at, openedAt:letter.opened_at}});
}

function validRoomPhotoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2})?$/.test(value)) return false;
  const time = value.length === 10 ? value + 'T00:00:00' : value;
  const parsed = new Date(time + 'Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,19) === time;
}

async function roomPhotoOwner(request, env) {
  if (await userAuthorized(request, env)) return 'lynn';
  if (await careAuthorized(request, env)) return 'david';
  return null;
}

async function roomPhotoList(env, owner, wallOnly=false) {
  const rows=await env.DB.prepare('SELECT id,caption,content_type,created_at,taken_at,wall_slot,frame_style FROM room_photos WHERE owner = ? AND (? = 0 OR wall_slot BETWEEN 0 AND 11) ORDER BY CASE WHEN wall_slot<0 THEN 12 ELSE wall_slot END, created_at DESC, id DESC LIMIT 24').bind(owner,wallOnly ? 1 : 0).all();
  return (rows.results || []).map(row=>({
    id:Number(row.id),caption:row.caption,contentType:row.content_type,createdAt:row.created_at,takenAt:row.taken_at || null,
    wallSlot:Number(row.wall_slot),frameStyle:ROOM_FRAME_STYLES.has(row.frame_style) ? row.frame_style : 'walnut',owner
  }));
}

async function uploadRoomPhoto(request, env) {
  const owner = await roomPhotoOwner(request, env);
  if (!owner) return json(request, env, {error:'请登录后管理照片。'}, 401);
  const contentType = (request.headers.get('Content-Type') || '').split(';')[0].toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) return json(request, env, {error:'请选择 JPG、PNG 或 WebP 图片。'}, 415);
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_ROOM_PHOTO) return json(request, env, {error:'压缩后的图片不能超过 1.5 MB。'}, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.byteLength || bytes.byteLength > MAX_ROOM_PHOTO) return json(request, env, {error:'压缩后的图片不能超过 1.5 MB。'}, 413);
  let caption = '';
  try { caption = decodeURIComponent(request.headers.get('X-Photo-Caption') || '').trim().slice(0, 120); }
  catch (_) { return json(request, env, {error:'照片说明格式不正确。'}, 400); }
  const takenAt = request.headers.get('X-Photo-Taken-At') || null;
  if (takenAt !== null && !validRoomPhotoDate(takenAt)) return json(request, env, {error:'拍摄日期格式不正确。'}, 400);
  const uploadId=new URL(request.url).searchParams.get('upload');
  if(uploadId!==null&&!/^[a-f0-9-]{36}$/i.test(uploadId))return json(request,env,{error:'照片上传标识无效。'},400);
  const key = uploadId ? 'd1:'+owner+':'+uploadId : 'd1:' + crypto.randomUUID();
  const findUpload=()=>env.DB.prepare('SELECT id,caption,content_type,created_at,taken_at,wall_slot,frame_style FROM room_photos WHERE object_key=? AND owner=?').bind(key,owner).first();
  const existing=async()=>{
    const x=await findUpload();
    return x?json(request,env,{ok:true,photo:{id:Number(x.id),caption:x.caption,contentType:x.content_type,createdAt:x.created_at,takenAt:x.taken_at,wallSlot:Number(x.wall_slot),frameStyle:x.frame_style,owner}}):null;
  };
  const createdAt = new Date().toISOString();
  const frameStyle = 'walnut';
  // Pick a free slot and enforce the album limit atomically, even across devices.
  const row = await env.DB.prepare(`
    WITH slots(n) AS (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11))
    INSERT OR IGNORE INTO room_photos (object_key, content_type, caption, created_at, blob_data, wall_slot, frame_style, taken_at, owner)
    SELECT ?,?,?,?,?,COALESCE((SELECT MIN(n) FROM slots WHERE n NOT IN (SELECT wall_slot FROM room_photos WHERE owner = ?)), -1),?,?,?
    WHERE (SELECT COUNT(*) FROM room_photos WHERE owner = ?) < 24
    RETURNING id, wall_slot
  `).bind(key,contentType,caption,createdAt,bytes,owner,frameStyle,takenAt,owner,owner).first();
  if (!row) return (uploadId&&await existing())||json(request,env,{error:'相册最多保存 24 张，请先删除不再需要的照片。'},409);
  return json(request,env,{ok:true,photo:{id:Number(row.id),caption,contentType,createdAt,takenAt,wallSlot:Number(row.wall_slot),frameStyle,owner}},201);
}

async function updateRoomPhoto(request, env, id) {
  const owner = await roomPhotoOwner(request, env);
  if (!owner) return json(request, env, {error:'请登录后管理照片。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error:'照片编号无效。'}, 400);
  const body = await bodyJSON(request);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json(request, env, {error:'照片更新格式不正确。'}, 400);
  if (Object.hasOwn(body,'caption')) {
    if (Object.keys(body).length !== 1 || typeof body.caption !== 'string' || body.caption.length > 120)
      return json(request, env, {error:'请单独提交 120 字以内的照片配文。'}, 400);
    const updated = await env.DB.prepare('UPDATE room_photos SET caption = ? WHERE id = ? AND owner = ? RETURNING caption').bind(body.caption.trim(),id,owner).first();
    if (!updated) return json(request, env, {error:'照片不存在。'}, 404);
    return json(request, env, {ok:true, photo:{id, caption:updated.caption}});
  }
  if (Object.hasOwn(body,'takenAt')) {
    const {takenAt} = body;
    if (takenAt !== null && !validRoomPhotoDate(takenAt)) return json(request, env, {error:'拍摄日期格式不正确。'}, 400);
    const changed = await env.DB.prepare('UPDATE room_photos SET taken_at = ? WHERE id = ? AND owner = ?').bind(takenAt,id,owner).run();
    if (!Number(changed.meta?.changes)) return json(request, env, {error:'照片不存在。'}, 404);
    return json(request, env, {ok:true, photo:{id, takenAt}});
  }
  const wallSlot = body.wallSlot, frameStyle = String(body.frameStyle || '');
  if (!Number.isInteger(wallSlot) || wallSlot < -1 || wallSlot > 11) return json(request, env, {error:'请选择有效的照片位置。'}, 400);
  if (!ROOM_FRAME_STYLES.has(frameStyle)) return json(request, env, {error:'请选择有效的画框样式。'}, 400);
  const result = await env.DB.prepare(`
    UPDATE room_photos SET wall_slot = ?, frame_style = ?
    WHERE id = ? AND owner = ?
      AND (? < 0 OR NOT EXISTS (SELECT 1 FROM room_photos WHERE owner = ? AND wall_slot = ? AND id <> ?))
  `).bind(wallSlot,frameStyle,id,owner,wallSlot,owner,wallSlot,id).run();
  if (!Number(result.meta?.changes)) {
    const exists = await env.DB.prepare('SELECT id FROM room_photos WHERE id = ? AND owner = ?').bind(id,owner).first();
    return exists ? json(request,env,{error:'这个画框已经放了照片，请选择空位置。'},409)
      : json(request,env,{error:'照片不存在。'},404);
  }
  return json(request, env, {ok:true, photo:{id, wallSlot, frameStyle}});
}

async function roomPhoto(request, env, id) {
  const owner = await roomPhotoOwner(request, env);
  if (!owner) return json(request, env, {error:'没有权限查看这张图片。'}, 401);
  const row = await env.DB.prepare('SELECT content_type, blob_data FROM room_photos WHERE id = ? AND (owner = ? OR wall_slot BETWEEN 0 AND 11)').bind(id,owner).first();
  if (!row?.blob_data) return json(request, env, {error:'图片不存在。'}, 404);
  const bytes = blobValue(row.blob_data);
  if (!bytes.byteLength || bytes.byteLength > MAX_ROOM_PHOTO) return json(request, env, {error:'云端图片数据已损坏，请重新上传。'}, 422);
  return new Response(bytes, {headers:headers(request, env, {'Content-Type':row.content_type, 'Content-Length':String(bytes.byteLength), 'Cache-Control':'private, max-age=300'})});
}

async function listRoomPhotos(request, env) {
  const owner=await roomPhotoOwner(request,env);
  if (!owner) return json(request,env,{error:'请登录后查看照片。'},401);
  const [photos,davidPhotos]=await Promise.all([roomPhotoList(env,'lynn',owner!=='lynn'),roomPhotoList(env,'david',owner!=='david')]);
  return json(request,env,{photos,davidPhotos});
}

async function roomPhotoNotes(request,env,id,url) {
  const author=await roomPhotoOwner(request,env);
  if (!author) return json(request,env,{error:'请登录后查看照片留言。'},401);
  const photo=await env.DB.prepare('SELECT id FROM room_photos WHERE id=? AND (owner=? OR wall_slot BETWEEN 0 AND 11)').bind(id,author).first();
  if (!photo) return json(request,env,{error:'这张照片已移除。'},404);
  if (request.method==='POST') {
    const data=await writtenTextJSON(request);
    const body=typeof data?.body==='string' ? data.body.trim() : '';
    if (!body || !/^[a-zA-Z0-9-]{12,72}$/.test(data.clientId || '')) {
      return json(request,env,{error:body ? '留言编号无效，请重试。' : '请填写留言。'},400);
    }
    await env.DB.prepare(`INSERT INTO room_photo_notes(photo_id,author,client_id,body,created_at)
      SELECT id,?,?,?,? FROM room_photos WHERE id=? AND (owner=? OR wall_slot BETWEEN 0 AND 11)
      ON CONFLICT(photo_id,author,client_id) DO NOTHING`)
      .bind(author,data.clientId,body,new Date().toISOString(),id,author).run();
    const note=await env.DB.prepare('SELECT id,author,body,created_at AS createdAt FROM room_photo_notes WHERE photo_id=? AND author=? AND client_id=?')
      .bind(id,author,data.clientId).first();
    return note ? json(request,env,{note}) : json(request,env,{error:'这张照片已移除。'},404);
  }
  const before=Number(url.searchParams.get('before') || Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(before) || before<1) return json(request,env,{error:'留言页码无效。'},400);
  const rows=await env.DB.prepare('SELECT id,author,body,created_at AS createdAt FROM room_photo_notes WHERE photo_id=? AND id<? ORDER BY id DESC LIMIT 31')
    .bind(id,before).all();
  return json(request,env,{notes:rows.results.slice(0,30).reverse(),more:rows.results.length>30});
}

async function removeRoomPhoto(request, env, id) {
  const owner = await roomPhotoOwner(request, env);
  if (!owner) return json(request, env, {error:'请登录后管理照片。'}, 401);
  const result = await env.DB.prepare('DELETE FROM room_photos WHERE id = ? AND owner = ?').bind(id,owner).run();
  if (!Number(result.meta?.changes)) return json(request,env,{error:'照片不存在。'},404);
  return json(request, env, {ok:true, removed:1});
}

async function claim(request, env) {
  const body = await bodyJSON(request);
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || password.length > 128) return json(request, env, {error: '同步密码需要 8 到 128 个字符。'}, 400);
  const tokenData = await verifyToken(env.SESSION_SECRET, bearer(request));
  const generation = await currentGeneration(env);
  const rawExpiry = String(env.CLAIM_TOKEN_EXPIRES_AT || '');
  const numericExpiry = Number(rawExpiry);
  const claimExpiry = Number.isFinite(numericExpiry) && numericExpiry > 0 ? numericExpiry : Math.floor(Date.parse(rawExpiry) / 1000);
  const claimMatches = !!env.CLAIM_TOKEN && constantTimeEqual(body.claimToken || '', env.CLAIM_TOKEN);
  const initialAccess = tokenData?.role === 'admin' && claimMatches && Number.isFinite(claimExpiry) && claimExpiry > Math.floor(Date.now() / 1000);
  const resetAccess = tokenData?.role === 'setup' && Number(tokenData.generation) === generation;
  if (!initialAccess && !resetAccess) return json(request, env, {error: '请先通过管理员验证。'}, 403);
  const existing = await env.DB.prepare('SELECT id FROM auth WHERE id = 1').first();
  if (existing) return json(request, env, {error: '云端同步已经初始化，请使用同步密码登录。'}, 409);
  let claimHash = '';
  if (initialAccess) {
    claimHash = bytesToBase64Url(await hmac(env.SESSION_SECRET, `claim:${body.claimToken}`));
    const used = await env.DB.prepare('SELECT token_hash FROM claim_uses WHERE token_hash = ?').bind(claimHash).first();
    if (used) return json(request, env, {error: '这个初始化链接已经使用过，请由管理员重新生成。'}, 409);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await passwordHash(password, salt);
  const createdAt = new Date().toISOString();
  const statements = [env.DB.prepare('INSERT INTO auth (id, salt, password_hash, iterations, created_at) VALUES (1, ?, ?, ?, ?)').bind(bytesToBase64Url(salt), bytesToBase64Url(hash), PASSWORD_ITERATIONS, createdAt)];
  if (claimHash) statements.push(env.DB.prepare('INSERT INTO claim_uses (token_hash, used_at) VALUES (?, ?)').bind(claimHash, createdAt));
  await env.DB.batch(statements);
  return json(request, env, {token: await issueToken(env.SESSION_SECRET, {role: 'user', generation}, USER_TOKEN_LIFETIME_SECONDS), expiresIn: USER_TOKEN_LIFETIME_SECONDS});
}

async function login(request, env) {
  const body = await bodyJSON(request);
  const password = typeof body.password === 'string' ? body.password : '';
  const statuses = await rateStatuses(request, env, 'user', password);
  const row = await env.DB.prepare('SELECT salt, password_hash, iterations FROM auth WHERE id = 1').first();
  if (!row) return json(request, env, {error: '云端同步还没有初始化。'}, 409);
  let valid = false;
  if (password && password.length <= 128) {
    const candidate = bytesToBase64Url(await passwordHash(password, base64UrlToBytes(row.salt), row.iterations));
    valid = constantTimeEqual(candidate, row.password_hash);
  }
  if (!valid) return failedLogin(request, env, 'user', statuses, '同步密码不正确。');
  await clearLoginFailures(env, 'user', statuses);
  if (Number(row.iterations) < PASSWORD_ITERATIONS) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await passwordHash(password, salt);
    await env.DB.prepare('UPDATE auth SET salt = ?, password_hash = ?, iterations = ?, created_at = ? WHERE id = 1')
      .bind(bytesToBase64Url(salt), bytesToBase64Url(hash), PASSWORD_ITERATIONS, new Date().toISOString()).run();
  }
  const generation = await currentGeneration(env);
  return json(request, env, {token: await issueToken(env.SESSION_SECRET, {role: 'user', generation}, USER_TOKEN_LIFETIME_SECONDS), expiresIn: USER_TOKEN_LIFETIME_SECONDS});
}

async function adminStatus(request, env) {
  if (!await adminAuthorized(request, env)) return json(request, env, {error: '请重新进行管理员验证。'}, 401);
  const [auth, state, snapshots, generation] = await Promise.all([env.DB.prepare('SELECT COUNT(*) AS count FROM auth').first(), env.DB.prepare('SELECT COUNT(*) AS count FROM sync_state').first(), env.DB.prepare('SELECT COUNT(*) AS count FROM progress_snapshots').first(), currentGeneration(env)]);
  return json(request, env, {initialized: Number(auth?.count) > 0, hasProgress: Number(state?.count) > 0, snapshots: Number(snapshots?.count) || 0, generation});
}

async function adminOverview(request, env) {
  if (!await adminAuthorized(request, env)) return json(request, env, {error: '请重新进行管理员验证。'}, 401);
  return learningOverview(request, env);
}

async function careOverview(request, env) {
  if (!await careAuthorized(request, env)) return json(request, env, {error: '请重新验证进入密码。'}, 401);
  return learningOverview(request, env);
}

async function learningOverview(request, env) {
  const [row, presence, mood, milestones, companion] = await Promise.all([
    env.DB.prepare('SELECT revision, updated_at, encoding, payload FROM sync_state WHERE id = 1').first(),
    env.DB.prepare('SELECT status, studying, active, last_seen_at FROM presence WHERE id = 1').first(),
    env.DB.prepare('SELECT mood_date, level, feeling, note, created_at FROM moods ORDER BY id DESC LIMIT 1').first(),
    env.DB.prepare('SELECT code, title, detail, achieved_at FROM milestones ORDER BY achieved_at DESC LIMIT 30').all(),
    env.DB.prepare('SELECT active_until, updated_at FROM companionship WHERE id = 1').first()
  ]);
  const today=dailyClock().day;
  const listening=listeningPack(env)?await listeningCareTrack(env,today).catch(()=>null):null;
  if (!row && !listening) return json(request, env, {error: '云端还没有学习记录。'}, 404);
  const state = row ? await stateFromPayload(row.payload, row.encoding) : {decks:[]};
  if (row) await syncMilestones(env, state);
  const currentMilestones = await env.DB.prepare('SELECT code, title, detail, achieved_at FROM milestones ORDER BY achieved_at DESC LIMIT 30').all();
  return json(request, env, {
    ...overviewFromState(state, row?.revision||0, row?.updated_at||null),
    ...(listening?{studyTracks:{listening,cet4:cet4CareTrack(state,today)}}:{}),
    presence: presenceFromRow(presence),
    mood:mood ? {date:mood.mood_date, level:mood.level, feeling:mood.feeling, note:mood.note, createdAt:mood.created_at} : null,
    milestones:(currentMilestones.results || milestones.results || []).map(item => ({code:item.code, title:item.title, detail:item.detail, achievedAt:item.achieved_at})),
    companion:companionFromRow(companion)
  });
}

async function updatePresence(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error: '请重新输入同步密码。'}, 401);
  const body = await bodyJSON(request);
  const status = ['online', 'away', 'offline'].includes(body.status) ? body.status : '';
  if (!status) return json(request, env, {error: '在线状态无效。'}, 400);
  const studying = status === 'online' && body.studying === true ? 1 : 0;
  const active = status === 'online' && body.active === true ? 1 : 0;
  const lastSeenAt = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO presence (id, status, studying, active, last_seen_at)
    VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET status = excluded.status, studying = excluded.studying,
      active = excluded.active, last_seen_at = excluded.last_seen_at`)
    .bind(status, studying, active, lastSeenAt).run();
  return json(request, env, {ok: true, presence: presenceFromRow({status, studying, active, last_seen_at: lastSeenAt})});
}

async function adminReset(request, env) {
  if (!await adminAuthorized(request, env, FRESH_ADMIN_SECONDS)) return json(request, env, {error: '为了安全，请重新输入管理员密码后再重置。'}, 401);
  const updatedAt = new Date().toISOString();
  await env.DB.batch([env.DB.prepare('UPDATE auth_control SET generation = generation + 1, updated_at = ? WHERE id = 1').bind(updatedAt), env.DB.prepare('DELETE FROM auth WHERE id = 1')]);
  const generation = await currentGeneration(env);
  const state = await env.DB.prepare('SELECT COUNT(*) AS count FROM sync_state').first();
  return json(request, env, {ok: true, preservedProgress: Number(state?.count) > 0, setupToken: await issueToken(env.SESSION_SECRET, {role: 'setup', generation}, SETUP_TOKEN_LIFETIME_SECONDS), expiresIn: SETUP_TOKEN_LIFETIME_SECONDS});
}

async function adminSnapshots(request, env) {
  if (!await adminAuthorized(request, env)) return json(request, env, {error: '请重新进行管理员验证。'}, 401);
  const [rows, current] = await Promise.all([
    env.DB.prepare('SELECT id, revision, created_at, device_id, reason FROM progress_snapshots ORDER BY created_at DESC, id DESC LIMIT 7').all(),
    env.DB.prepare('SELECT revision FROM sync_state WHERE id = 1').first()
  ]);
  return json(request, env, {currentRevision: Number(current?.revision) || 0, snapshots: (rows.results || []).map(row => ({id: Number(row.id), revision: Number(row.revision), createdAt: row.created_at, deviceId: row.device_id, reason: row.reason, current: Number(row.revision) === Number(current?.revision)}))});
}

async function adminPreviewSnapshot(request, env, id) {
  if (!await adminAuthorized(request, env)) return json(request, env, {error: '请重新进行管理员验证。'}, 401);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error: '历史记录编号无效。'}, 400);
  const [snapshot, current] = await Promise.all([
    env.DB.prepare('SELECT id, revision, created_at, device_id, encoding, payload FROM progress_snapshots WHERE id = ?').bind(id).first(),
    env.DB.prepare('SELECT revision, encoding, payload FROM sync_state WHERE id = 1').first()
  ]);
  if (!snapshot) return json(request, env, {error: '这份历史记录已经不在最近 7 次之内。'}, 404);
  const summary = await stateSummaryFromPayload(snapshot.payload, snapshot.encoding);
  const isCurrent = Number(snapshot.revision) === Number(current?.revision);
  let changes = {seen: 0, remembered: 0, attempts: 0, studyDays: 0};
  if (current && !isCurrent) {
    const currentSummary = await stateSummaryFromPayload(current.payload, current.encoding);
    changes = {seen: summary.seen - currentSummary.seen, remembered: summary.remembered - currentSummary.remembered, attempts: summary.attempts - currentSummary.attempts, studyDays: summary.studyDays - currentSummary.studyDays};
  }
  return json(request, env, {id: Number(snapshot.id), revision: Number(snapshot.revision), createdAt: snapshot.created_at, deviceId: snapshot.device_id, current: isCurrent, changes, ...summary});
}

async function adminRestoreSnapshot(request, env) {
  if (!await adminAuthorized(request, env, FRESH_ADMIN_SECONDS)) return json(request, env, {error: '为了安全，请重新输入管理员密码后再恢复。'}, 401);
  const body = await bodyJSON(request), id = Number(body.id);
  if (!Number.isSafeInteger(id) || id < 1) return json(request, env, {error: '历史记录编号无效。'}, 400);
  const [snapshot, current] = await Promise.all([
    env.DB.prepare('SELECT id, encoding, payload FROM progress_snapshots WHERE id = ?').bind(id).first(),
    env.DB.prepare('SELECT revision FROM sync_state WHERE id = 1').first()
  ]);
  if (!snapshot || !current) return json(request, env, {error: '这份历史记录已经不在最近 7 次之内。'}, 404);
  const nextRevision = Number(current.revision) + 1, updatedAt = new Date().toISOString(), deviceId = 'admin-restore';
  const snapshotPayload = blobValue(snapshot.payload);
  const results = await env.DB.batch([
    env.DB.prepare(`INSERT INTO progress_snapshots (revision, created_at, device_id, encoding, payload, reason)
      SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM sync_state WHERE id = 1 AND revision = ?)`)
      .bind(nextRevision, updatedAt, deviceId, snapshot.encoding, snapshotPayload, `restore:${id}`, current.revision),
    env.DB.prepare('UPDATE sync_state SET revision = ?, updated_at = ?, device_id = ?, encoding = ?, payload = ? WHERE id = 1 AND revision = ?')
      .bind(nextRevision, updatedAt, deviceId, snapshot.encoding, snapshotPayload, current.revision),
    env.DB.prepare('DELETE FROM progress_snapshots WHERE id NOT IN (SELECT id FROM progress_snapshots ORDER BY created_at DESC, id DESC LIMIT 7)')
  ]);
  if (!results[1]?.meta?.changes) return json(request, env, {error: '云端进度刚刚发生变化，请刷新历史记录后再试。'}, 409);
  console.log(JSON.stringify({event: 'snapshot_restored', revision: nextRevision, snapshotId: id}));
  return json(request, env, {ok: true, revision: nextRevision, updatedAt, restoredFrom: id});
}

async function readState(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error: '请重新输入同步密码。'}, 401);
  const row = await env.DB.prepare('SELECT revision, updated_at, device_id, encoding, payload FROM sync_state WHERE id = 1').first();
  if (!row) return json(request, env, {error: '云端还没有学习记录。'}, 404);
  const payload = row.payload instanceof ArrayBuffer ? new Uint8Array(row.payload) : Uint8Array.from(row.payload || []);
  return new Response(payload, {status: 200, headers: headers(request, env, {'Content-Type': 'application/octet-stream', 'Content-Length': String(payload.byteLength), 'X-Revision': String(row.revision), 'X-Updated-At': row.updated_at, 'X-Device-Id': row.device_id, 'X-Payload-Encoding': row.encoding})});
}

async function writeState(request, env) {
  if (!await userAuthorized(request, env)) return json(request, env, {error: '请重新输入同步密码。'}, 401);
  const baseRevision = Number(request.headers.get('X-Base-Revision'));
  const deviceId = (request.headers.get('X-Device-Id') || '').slice(0, 100);
  const encoding = request.headers.get('X-Payload-Encoding') === 'gzip' ? 'gzip' : 'json';
  if (!Number.isSafeInteger(baseRevision) || baseRevision < 0 || !deviceId) return json(request, env, {error: '同步版本信息无效。'}, 400);
  const payload = await request.arrayBuffer();
  if (!payload.byteLength || payload.byteLength > MAX_PAYLOAD) return json(request, env, {error: '学习记录过大，暂时无法同步。'}, 413);
  const current = await env.DB.prepare('SELECT revision, updated_at, device_id FROM sync_state WHERE id = 1').first();
  const updatedAt = new Date().toISOString();
  if (!current) {
    if (baseRevision !== 0) return json(request, env, {error: '云端版本已经变化。', revision: 0}, 409);
    try {
      await env.DB.batch([
        env.DB.prepare('INSERT INTO sync_state (id, revision, updated_at, device_id, encoding, payload) VALUES (1, 1, ?, ?, ?, ?)').bind(updatedAt, deviceId, encoding, payload),
        env.DB.prepare('INSERT INTO progress_snapshots (revision, created_at, device_id, encoding, payload, reason) VALUES (1, ?, ?, ?, ?, ?)').bind(updatedAt, deviceId, encoding, payload, 'sync'),
        env.DB.prepare('DELETE FROM progress_snapshots WHERE id NOT IN (SELECT id FROM progress_snapshots ORDER BY created_at DESC, id DESC LIMIT 7)')
      ]);
    } catch (error) {
      const raced = await env.DB.prepare('SELECT revision, updated_at, device_id FROM sync_state WHERE id = 1').first();
      if (raced) return json(request, env, {error: '另一台设备已经更新了进度。', revision: raced.revision, updatedAt: raced.updated_at, deviceId: raced.device_id}, 409);
      throw error;
    }
    try { const state = await stateFromPayload(payload, encoding); await syncMilestones(env, state, updatedAt); await syncLatestMood(env, state); } catch (error) { console.error(JSON.stringify({event:'companion_sync_failed', message:error?.message || String(error)})); }
    return json(request, env, {revision: 1, updatedAt, deviceId});
  }
  if (current.revision !== baseRevision) return json(request, env, {error: '另一台设备已经更新了进度。', revision: current.revision, updatedAt: current.updated_at, deviceId: current.device_id}, 409);
  const nextRevision = current.revision + 1;
  const results = await env.DB.batch([
    env.DB.prepare(`INSERT INTO progress_snapshots (revision, created_at, device_id, encoding, payload, reason)
      SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM sync_state WHERE id = 1 AND revision = ?)`)
      .bind(nextRevision, updatedAt, deviceId, encoding, payload, 'sync', current.revision),
    env.DB.prepare('UPDATE sync_state SET revision = ?, updated_at = ?, device_id = ?, encoding = ?, payload = ? WHERE id = 1 AND revision = ?').bind(nextRevision, updatedAt, deviceId, encoding, payload, current.revision),
    env.DB.prepare('DELETE FROM progress_snapshots WHERE id NOT IN (SELECT id FROM progress_snapshots ORDER BY created_at DESC, id DESC LIMIT 7)')
  ]);
  if (!results[1]?.meta?.changes) return json(request, env, {error: '另一台设备刚刚更新了进度。'}, 409);
  try { const state = await stateFromPayload(payload, encoding); await syncMilestones(env, state, updatedAt); await syncLatestMood(env, state); } catch (error) { console.error(JSON.stringify({event:'companion_sync_failed', message:error?.message || String(error)})); }
  return json(request, env, {revision: nextRevision, updatedAt, deviceId});
}

async function roomLive(request, env, role) {
  const allowed = role==='david' ? await careAuthorized(request,env) : await userAuthorized(request,env);
  if (!allowed) return json(request,env,{error:'请登录后再进入双人房间。'},401);
  let body;
  try {
    const bytes=Number(request.headers.get('Content-Length')||0);
    if(bytes>300000)throw Error();
    body=await request.json();
    if(bytes>4096&&!body?.drawing)throw Error();
  } catch (_) { return json(request,env,{error:'房间数据无效。'},400); }
  const {visit,sequence,pose,door,seat,gesture,glassSince,mark,ink,boardSince,boardWrite,cornerRead,cornerWrite,cues,speech,speechRead}=body || {};
  if (typeof visit!=='string' || !/^[A-Za-z0-9-]{12,72}$/.test(visit)) {
    return json(request,env,{error:'无效的房间会话。'},400);
  }
  if (request.method==='DELETE') {
    await env.DB.batch([env.DB.prepare('DELETE FROM room_live_players WHERE role=? AND visit=?').bind(role,visit),
      env.DB.prepare('DELETE FROM room_live_speech WHERE role=? AND visit=?').bind(role,visit)]);
    return json(request,env,{ok:true});
  }
  const limits=[[-24.1,6.5],[.9,1.9],[-4.15,7.05],[-7,7],[0,7],[0,1],[0,1],[0,1]];
  const validId=id=>typeof id==='string' && /^[a-zA-Z0-9-]{12,72}$/.test(id);
  const speechText=typeof speech?.text==='string'&&speech.text.length<=280 ? speech.text.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/\s+/g,' ').trim():'';
  if(speechRead!=null&&typeof speechRead!=='boolean'||speech!=null&&(!speechRead||!validId(speech.id)||!speechText||[...speechText].length>90))
    return json(request,env,{error:'请写 1–90 字的房间气泡。'},400);
  const validMark=m=>['lynn','david'].includes(m?.room) && validId(m.id) && Array.isArray(m.points) &&
    m.points.length<=256 && m.points.length%2===0 && m.points.every(n=>Number.isInteger(n)&&n>=0&&n<=1023);
  const drawing=body.drawing;
  if(drawing!=null && (role!=='david'||boardWrite!=null||boardSince==null||
      !validId(drawing.id)||drawing.id.length>60||!Array.isArray(drawing.strokes)||
      drawing.strokes.length<1||drawing.strokes.length>180||
      !drawing.strokes.every(s=>Number.isInteger(s?.color)&&s.color>=0&&s.color<4&&
        validMark({id:drawing.id,room:'lynn',points:s.points})&&s.points.length>0)))
    return json(request,env,{error:'无效的白板画稿。'},400);
  const data=boardWrite?.data;
  const boardKind=boardWrite?.kind;
  const eraseTarget=typeof data==='string'?{author:role,id:data}:
    data && Object.keys(data).sort().join(',')==='author,id' ? data : null;
  const validBoard=boardWrite && validId(boardWrite.id) && (
    (boardKind==='note' && typeof data==='string' && data.trim().length>0 && data.length<=480) ||
    (boardKind==='stroke' && Number.isInteger(data?.color) && data.color>=0 && data.color<4 &&
       validMark({id:boardWrite.id,room:'lynn',points:data.points}) && data.points.length>0) ||
    (boardKind==='erase' && ['david','lynn'].includes(eraseTarget?.author) && validId(eraseTarget?.id) && eraseTarget.id!==boardWrite.id));
  const validCue=cue=>cue==null||(validId(cue.id) && Number.isSafeInteger(cue.start) && Math.abs(Date.now()-cue.start)<=600000 &&
    ['lynn','david'].includes(cue.room));
  const validCorner=cornerWrite==null||(cornerWrite.kind==='note' && typeof cornerWrite.text==='string' && cornerWrite.text.length<=2400)||
    (cornerWrite.kind==='exhibit' && (cornerWrite.photo===null || Number.isSafeInteger(cornerWrite.photo)&&cornerWrite.photo>0) &&
      typeof cornerWrite.text==='string' && cornerWrite.text.length<=200);
  if (!Number.isSafeInteger(sequence) || sequence<1 || !Array.isArray(pose) || ![7,8].includes(pose.length) ||
      !pose.every((value,i)=>Number.isFinite(value) && value>=limits[i][0] && value<=limits[i][1]) ||
      (glassSince!=null && (!Number.isSafeInteger(glassSince) || glassSince<0)) ||
      (mark!=null && (glassSince==null || !validMark(mark))) ||
      (ink!=null && (!validMark(ink) || ink.points.length===0)) ||
      (cornerRead!=null && typeof cornerRead!=='boolean') || !validCorner ||
      (cues!=null && !validCue(cues.dusk)) ||
      (boardSince!=null && (!Number.isSafeInteger(boardSince) || boardSince<0)) ||
      (boardWrite!=null && (boardSince==null || !validBoard)) ||
      (door!=null && (!['lynn','david','entry-lynn','entry-david'].includes(door.room) || typeof door.open!=='boolean')) ||
      (seat!=null && !/^(lynn|david)-(terrace-)?(left|right)$/.test(seat)) ||
      (gesture!=null && (!/^[a-zA-Z0-9-]{12,72}$/.test(gesture.id || '') ||
        !['wave','point','bell-lynn','bell-david','knock-lynn','knock-david'].includes(gesture.kind) ||
        (gesture.kind.startsWith('knock-') && !validId(gesture.replyTo)) || (gesture.kind==='point' &&
          (!Array.isArray(gesture.target) || gesture.target.length!==3 ||
            !gesture.target.every(value=>Number.isFinite(value) && Math.abs(value)<=350)))))) {
    return json(request,env,{error:'房间位置或门状态无效。'},400);
  }
  const now=Date.now();
  const statements=[env.DB.prepare(`
    INSERT INTO room_live_players (role,visit,sequence,pose,updated_at,seat,gesture)
    VALUES (?,?,?,?,?,CASE WHEN NOT EXISTS (
      SELECT 1 FROM room_live_players WHERE role<>? AND seat=? AND updated_at>?
    ) THEN ? END,?)
    ON CONFLICT(role) DO UPDATE SET visit=excluded.visit,sequence=excluded.sequence,
      pose=excluded.pose,updated_at=excluded.updated_at,seat=excluded.seat,gesture=excluded.gesture
    WHERE room_live_players.visit<>excluded.visit OR room_live_players.sequence<excluded.sequence
  `).bind(role,visit,sequence,JSON.stringify(pose),now,role,seat ?? null,now-8500,seat ?? null,
    gesture || ink || cues ? JSON.stringify({
      id:gesture?.id,kind:gesture?.kind,target:gesture?.kind==='point' ? gesture.target : undefined,
      replyTo:gesture?.kind?.startsWith('knock-') ? gesture.replyTo : undefined,
      cues:cues?.dusk ? {dusk:{id:cues.dusk.id,start:cues.dusk.start,room:cues.dusk.room}} : undefined,
      ink:ink ? {room:ink.room,id:ink.id,points:ink.points} : undefined
    }) : null)];
  if (door) {
    // Apply a door action only if its matching movement packet is current.
    statements.push(env.DB.prepare(`
      INSERT INTO ${door.room.startsWith('entry-') ? 'room_entry_states' : 'room_live_doors'} (room,opened)
      SELECT ?,? WHERE EXISTS (SELECT 1 FROM room_live_players WHERE role=? AND visit=? AND sequence=?)
      ON CONFLICT(room) DO UPDATE SET opened=excluded.opened
    `).bind(door.room,Number(door.open),role,visit,sequence));
  }
  if (mark) {
    statements.push(env.DB.prepare('INSERT OR IGNORE INTO room_glass_marks(room,mark,points) VALUES(?,?,?)').bind(mark.room,mark.id,JSON.stringify(mark.points)));
    statements.push(env.DB.prepare('DELETE FROM room_glass_marks WHERE room=? AND seq < (SELECT seq FROM room_glass_marks WHERE room=? ORDER BY seq DESC LIMIT 1 OFFSET 47)').bind(mark.room,mark.room));
  }
  let drawingIndex=-1;
  if(drawing){
    // Only authenticated David can submit a drawing. One statement keeps the
    // board intact if a concurrent post would displace any visible item.
    const strokes=drawing.strokes.map(({color,points})=>({color,points}));
    statements.push(env.DB.prepare(`INSERT INTO room_hall_board(client_id,author,kind,data)
      SELECT ?1 || '-' || j.key,'david','stroke',j.value FROM json_each(?2) j
      WHERE NOT EXISTS (SELECT 1 FROM room_hall_board WHERE author='david' AND client_id=?1||'-0')
      AND NOT EXISTS (
        SELECT 1 FROM (SELECT * FROM room_hall_board ORDER BY seq DESC LIMIT -1 OFFSET ?3) old
        WHERE old.kind<>'erase' AND NOT EXISTS (
          SELECT 1 FROM room_hall_board e WHERE e.kind='erase' AND e.seq>old.seq
          AND coalesce(json_extract(e.data,'$.author'),e.author)=old.author
          AND coalesce(json_extract(e.data,'$.id'),json_extract(e.data,'$'))=old.client_id
        )
      ) ORDER BY j.key`).bind(drawing.id,JSON.stringify(strokes),360-strokes.length));
    drawingIndex=statements.length;
    statements.push(env.DB.prepare("SELECT client_id FROM room_hall_board WHERE author='david' AND client_id=?").bind(drawing.id+'-0'));
  }
  if(boardWrite){
    const stored=JSON.stringify(boardKind==='note'?data.trim():boardKind==='stroke'?{color:data.color,points:data.points}:data);
    if(boardKind==='erase')statements.push(env.DB.prepare(`INSERT OR IGNORE INTO room_hall_board(client_id,author,kind,data)
      SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM room_hall_board WHERE client_id=? AND author=? AND kind IN ('stroke','note'))`)
      .bind(boardWrite.id,role,boardKind,stored,eraseTarget.id,eraseTarget.author));
    else statements.push(env.DB.prepare('INSERT OR IGNORE INTO room_hall_board(client_id,author,kind,data) VALUES(?,?,?,?)')
      .bind(boardWrite.id,role,boardKind,stored));
  }
  if(boardWrite||drawing){
    // Keep only the most recent board events. A removed event is always newer than its target.
    statements.push(env.DB.prepare('DELETE FROM room_hall_board WHERE seq < (SELECT seq FROM room_hall_board ORDER BY seq DESC LIMIT 1 OFFSET 359)'));
  }
  if(cornerWrite?.kind==='note')statements.push(env.DB.prepare(`INSERT INTO room_corners(author,private_note) VALUES(?,?)
    ON CONFLICT(author) DO UPDATE SET private_note=excluded.private_note`).bind(role,cornerWrite.text));
  if(cornerWrite?.kind==='exhibit')statements.push(env.DB.prepare(`INSERT INTO room_corners(author,photo_id,exhibit_note)
    SELECT ?,?,? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM room_photos WHERE id=?)
    ON CONFLICT(author) DO UPDATE SET photo_id=excluded.photo_id,exhibit_note=excluded.exhibit_note`)
    .bind(role,cornerWrite.photo,cornerWrite.text,cornerWrite.photo,cornerWrite.photo));
  const cornerIndex=statements.length;
  if(cornerRead||cornerWrite)statements.push(env.DB.prepare(`SELECT author,photo_id,exhibit_note,
    CASE WHEN author=? THEN private_note END AS private_note FROM room_corners WHERE author=? OR photo_id IS NOT NULL`).bind(role,role));
  const boardIndex=statements.length;
  if(boardSince!=null)statements.push(env.DB.prepare('SELECT seq,client_id,author,kind,data FROM room_hall_board WHERE seq>? ORDER BY seq').bind(boardSince));
  const deltaIndex=statements.length;
  if (glassSince!=null) {
    statements.push(env.DB.prepare('SELECT seq,room,mark,points FROM room_glass_marks WHERE seq>? ORDER BY seq').bind(glassSince));
    statements.push(env.DB.prepare('SELECT room,opened FROM room_entry_states'));
  }
  const speechZone=x=>x < -17.6+6.98 ? 'david' : x < -6.98 ? 'hall' : 'lynn';
  let speechIndex=-1;
  if(speechRead){
    if(speech)statements.push(env.DB.prepare(`INSERT OR IGNORE INTO room_live_speech(role,visit,id,zone,text,sent_at)
      SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM room_live_players WHERE role=? AND visit=? AND sequence=?)`)
      .bind(role,visit,speech.id,speechZone(pose[0]),speechText,now,role,visit,sequence));
    statements.push(env.DB.prepare("DELETE FROM room_live_speech WHERE sent_at<?").bind(now-60000));
    statements.push(env.DB.prepare("UPDATE room_live_speech SET text='' WHERE sent_at<=? AND text<>''").bind(now-6000));
    speechIndex=statements.length;
    statements.push(env.DB.prepare(`SELECT role,visit,id,zone,text,sent_at FROM room_live_speech
      WHERE (role<>? AND zone=? AND sent_at>?) OR (role=? AND visit=? AND id=?) ORDER BY sent_at DESC,id DESC`)
      .bind(role,speechZone(pose[0]),now-6000,role,visit,speech?.id||''));
  }
  statements.push(env.DB.prepare('SELECT role,visit,pose,seat,gesture FROM room_live_players WHERE updated_at>?').bind(now-8500));
  statements.push(env.DB.prepare('SELECT room,opened FROM room_live_doors'));
  const results=await env.DB.batch(statements);
  const players=results.at(-2).results || [];
  const peer=players.find(player=>player.role!==role);
  const own=players.find(player=>player.role===role && player.visit===visit);
  const doors=Object.fromEntries((results.at(-1).results || []).map(row=>[row.room,!!row.opened]));
  const marks=glassSince==null ? undefined : results[deltaIndex].results.map(r=>({seq:r.seq,room:r.room,id:r.mark,points:JSON.parse(r.points)}));
  if (marks) for(const row of results[deltaIndex+1].results) doors[row.room]=!!row.opened;
  const interaction=peer?.gesture ? JSON.parse(peer.gesture) : {};
  const {ink:peerInk,cues:peerCues,...peerGesture}=interaction;
  let corner;
  if(cornerRead||cornerWrite){
    const rows=results[cornerIndex].results||[];
    corner={note:rows.find(r=>r.author===role)?.private_note||'',exhibits:rows.filter(r=>r.photo_id!==null)
      .map(r=>({author:r.author,photo:r.photo_id,text:r.exhibit_note}))};
  }
  const board=boardSince==null ? undefined : results[boardIndex].results.map(
    r=>({seq:r.seq,id:r.client_id,author:r.author,kind:r.kind,data:JSON.parse(r.data)}));
  const said=speechIndex<0?[]:results[speechIndex].results||[];
  const ack=said.find(r=>r.role===role&&r.visit===visit&&r.id===speech?.id);
  const heard=peer&&speechZone(JSON.parse(peer.pose)[0])===speechZone(pose[0])?
    said.find(r=>r.role===peer.role&&r.visit===peer.visit&&r.text):null;
  const bubble=r=>({id:r.id,text:r.text,ttl:Math.max(0,r.sent_at+6000-now)});
  return json(request,env,{marks,board,boardCapacity:360,drawingAccepted:drawingIndex<0?undefined:!!results[drawingIndex].results.length,corner,speechAck:ack?bubble(ack):undefined,peer:peer ? {
    role:peer.role,pose:JSON.parse(peer.pose),...(peer.seat ? {seat:peer.seat} : {}),
    ...(peerGesture.kind ? {gesture:peerGesture} : {}),...(peerInk ? {ink:peerInk} : {}),...(peerCues?.dusk ? {cues:{dusk:peerCues.dusk}} : {}),...(heard?{speech:bubble(heard)}:{})
  } : null,doors,seat:own?.seat || null});
}

async function aiRead(request, env, url) {
  // This interface is for server-side integrations; it does not inherit site CORS or session roles.
  const reply = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {status, headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', ...extra
  }});
  const tokenPattern = /^[a-f0-9]{64}$/;
  if (!tokenPattern.test(env.AI_READ_TOKEN || '')) return reply({error:'not_found'}, 404);
  const key = bearer(request);
  if (!tokenPattern.test(key) || !constantTimeEqual(key, env.AI_READ_TOKEN)) {
    return reply({error:'unauthorized'}, 401, {'WWW-Authenticate':'Bearer realm="lynn-ai-read"'});
  }
  if (request.method !== 'GET') return reply({error:'method_not_allowed'}, 405, {'Allow':'GET'});
  const section = url.searchParams.get('section') ?? 'all';
  if (![...url.searchParams.keys()].every(k=>k==='section') || url.searchParams.getAll('section').length > 1 ||
      !['all','status','learning','milestones','checkins'].includes(section)) return reply({error:'invalid_section'}, 400);
  const wants = name => section === 'all' || section === name;
  const result = {schemaVersion:1, generatedAt:new Date().toISOString()};
  if (wants('status')) {
    result.status = {service:'lynn-words-sync', ok:Number((await env.DB.prepare('SELECT 1 AS ready').first())?.ready) === 1};
  }
  if (wants('learning')) {
    const row = await env.DB.prepare('SELECT revision, updated_at, encoding, payload FROM sync_state WHERE id = 1').first();
    result.learning = null;
    if (row) {
      const o = overviewFromState(await stateFromPayload(row.payload, row.encoding), row.revision, row.updated_at);
      result.learning = {revision:o.revision, updatedAt:o.updatedAt, totals:o.totals, latestStudyDate:o.latestStudyDate,
        days:o.days, decks:o.decks.map(({words,seen,remembered,active})=>({words,seen,remembered,active}))};
    }
  }
  if (wants('milestones')) {
    const rows = await env.DB.prepare('SELECT code, achieved_at FROM milestones ORDER BY achieved_at DESC, code LIMIT 100').all();
    result.milestones = rows.results.map(r=>({code:r.code, achievedAt:r.achieved_at}));
  }
  if (wants('checkins')) {
    const rows = await env.DB.prepare('SELECT day FROM daily_checkins ORDER BY day DESC LIMIT 100').all();
    result.checkins = rows.results.map(r=>r.day);
  }
  return reply(result);
}

// Explicit business-content allow-list. Never allow a caller to select a table or run SQL.
const AI_CONTENT = Object.freeze({
  messages: ['messages','id','id,sender,body,created_at AS createdAt,read_at AS readAt,photo_id AS photoId'],
  board: ['room_hall_board','seq','seq,client_id AS eventId,author,kind,data'],
  'lynn-moods': ['moods','id','id,mood_date AS day,COALESCE(feeling,level) AS feeling,note,created_at AS createdAt'],
  'david-moods': ['david_daily_moods','rowid','day,level AS feeling,note,updated_at AS updatedAt'],
  photos: ['room_photos','id','id,owner,caption,content_type AS contentType,created_at AS createdAt,taken_at AS takenAt,wall_slot AS wallSlot,frame_style AS frameStyle'],
  'photo-notes': ['room_photo_notes','id','id,photo_id AS photoId,author,body,created_at AS createdAt'],
  wishes: ['room_wishes','id','id,body,status,cost,created_at AS createdAt,decided_at AS decidedAt'],
  'glass-marks': ['room_glass_marks','seq','seq,room,mark,points'],
  exhibits: ['room_corners','rowid','author,photo_id AS photoId,exhibit_note AS note']
});

async function aiPrivateRead(request, env, url) {
  const h = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
  const reply=(body,status=200,more={})=>new Response(JSON.stringify(body),{status,headers:{...h,'Content-Type':'application/json; charset=utf-8',...more}});
  const pattern=/^[a-f0-9]{64}$/;
  const token=env.AI_CONTENT_TOKEN;
  if(!pattern.test(token||'')||constantTimeEqual(token,env.AI_READ_TOKEN||''))return reply({error:'not_found'},404);
  const key=bearer(request);
  if(!pattern.test(key)||!constantTimeEqual(key,token))return reply({error:'unauthorized'},401,{'WWW-Authenticate':'Bearer realm="lynn-ai-content"'});
  if(request.method!=='GET')return reply({error:'method_not_allowed'},405,{'Allow':'GET'});
  const path=url.pathname.slice('/ai/v1/content'.length);
  if(path===''&&!url.search)return reply({schemaVersion:1,collections:Object.keys(AI_CONTENT),photoFile:'/ai/v1/content/photos/{id}'});
  const file=path.match(/^\/photos\/([1-9][0-9]{0,15})$/);
  if(file&&!url.search&&Number.isSafeInteger(Number(file[1]))){
    const photo=await env.DB.prepare('SELECT content_type,blob_data FROM room_photos WHERE id=?').bind(Number(file[1])).first();
    if(!photo?.blob_data||!['image/jpeg','image/png','image/webp'].includes(photo.content_type))return reply({error:'not_found'},404);
    return new Response(blobValue(photo.blob_data),{headers:{...h,'Content-Type':photo.content_type}});
  }
  const section=path.slice(1);
  if(!Object.hasOwn(AI_CONTENT,section))return reply({error:'not_found'},404);
  const q=url.searchParams, valid=(k,max)=>q.getAll(k).length<=1&&(!q.has(k)||/^[1-9][0-9]*$/.test(q.get(k))&&Number.isSafeInteger(Number(q.get(k)))&&Number(q.get(k))<=max);
  if(![...q.keys()].every(k=>k==='before'||k==='limit')||!valid('before',Number.MAX_SAFE_INTEGER)||!valid('limit',50))return reply({error:'invalid_pagination'},400);
  const limit=Number(q.get('limit')??20),before=q.has('before')?Number(q.get('before')):null;
  const [table,order,fields]=AI_CONTENT[section];
  const statement=env.DB.prepare('SELECT '+order+' AS page_cursor,'+fields+' FROM '+table+(before===null?'':' WHERE '+order+' < ?')+' ORDER BY '+order+' DESC LIMIT ?');
  const rows=(await (before===null?statement.bind(limit+1):statement.bind(before,limit+1)).all()).results;
  const entries=rows.slice(0,limit).map(({page_cursor,...r})=>{
    if(section==='board')r.data=JSON.parse(r.data);
    if(section==='glass-marks')r.points=JSON.parse(r.points);
    return r;
  });
  return reply({schemaVersion:1,section,entries,nextBefore:rows.length>limit?rows[limit-1].page_cursor:null});
}

// Only return the authenticated learner's aggregate counts and named milestones.
async function universeLearning(env,who,today) {
  if (who==='david') {
    const row=await env.DB.prepare('SELECT payload FROM david_word_progress WHERE id=1').first();
    const state=row?JSON.parse(row.payload).state:{};
    const words=Object.values(state.words||{});
    return {milestones:[],reading:words.filter(w=>(w.firstLearnedReportOn||w.firstLearnedOn)===today).length,
      learned:words.filter(w=>w.correct>0).length,
      listening:Object.entries(state.lists||{}).filter(([id])=>/^[AB]\d+$/.test(id)).reduce((n,[,v])=>n+(v.groups?.length||0),0)};
  }
  const [row,milestones,listening]=await Promise.all([
    env.DB.prepare('SELECT payload,encoding FROM sync_state WHERE id=1').first(),
    env.DB.prepare('SELECT title,achieved_at FROM milestones ORDER BY achieved_at DESC LIMIT 20').all(),
    listeningCareTrack(env,today).catch(()=>null)
  ]);
  const state=row?await stateFromPayload(row.payload,row.encoding):{decks:[]};
  return {milestones:milestones.results,reading:cet4CareTrack(state,today).done,listening:listening?.done??null,
    learned:state.decks.reduce((n,d)=>n+Object.values(d.progress||{}).filter(w=>w.seen).length,0),
    completed:state.decks.filter(d=>d.words?.length&&d.words.every(w=>d.progress?.[w.id]?.seen)).map(d=>d.title)};
}

export default {
  async scheduled(event,env){
    if(event.cron==='5,20,35 16 * * *')await writeDiary(env,event.scheduledTime);
  },
  async fetch(request, env) {
    const aiURL = new URL(request.url);
    if (aiURL.pathname === '/ai/v1/drafts') {
      try { return await ingestDraft(request, env, aiURL, bearer, constantTimeEqual); }
      catch { return new Response('{"error":"data_unavailable"}', {status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}); }
    }
    if (aiURL.pathname === '/ai/v1/content' || aiURL.pathname.startsWith('/ai/v1/content/')) {
      try { return await aiPrivateRead(request, env, aiURL); }
      catch { return new Response('{"error":"data_unavailable"}', {status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}); }
    }
    if (new URL(request.url).pathname === '/ai/v1/context') {
      try { return await aiRead(request, env, new URL(request.url)); }
      catch { return new Response('{"error":"data_unavailable"}', {status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}); }
    }
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: headers(request, env)});
    const url = new URL(request.url);
    try {
      if (url.pathname === '/scholar/rank') {
        if (!await scholarOwner(request,env) && !await userAuthorized(request,env))
          return json(request,env,{error:'请先登录。'},401);
        return await schoolFacts(request,url,(data,status)=>json(request,env,data,status));
      }
      if (url.pathname.startsWith('/scholar/')) {
        return await scholar(request,env,url,scholarOwner,userAuthorized,json);
      }
      if (url.pathname==='/together'||url.pathname==='/word-reports'||url.pathname==='/universe/days'){
        const role=(await verifyToken(env.SESSION_SECRET,bearer(request)))?.role==='david-words'?'words':await roomPhotoOwner(request,env);
        if(url.pathname==='/together')return await together(request,env.DB,url,role,(data,status)=>json(request,env,data,status),!!env.DEEPSEEK_API_KEY);
        return await littleDays(request,env.DB,url,role,(data,status)=>json(request,env,data,status),(id,date)=>universeLearning(env,id,date));
      }
      if (url.pathname.startsWith('/universe/')) {
        return await universeRoute(request,env,url,await roomPhotoOwner(request,env),{
          reply:(data,status)=>json(request,env,data,status),
          fileReply:blob=>new Response(blob,{headers:headers(request,env,{'Content-Type':blob.type,'Content-Length':String(blob.size)})}),
          learning:(role,date)=>universeLearning(env,role,date)
        });
      }
      if (url.pathname==='/david/word-session' && request.method==='POST') return await careSession(request,env,true);
      if (url.pathname==='/care/math-progress') {
        if(!await careAuthorized(request,env))return json(request,env,{error:'请先登录关心面板。'},401);
        if(!['GET','PUT'].includes(request.method))return json(request,env,{error:'操作不支持。'},405);
        const packet=request.method==='PUT'?await writtenTextJSON(request,65536):null;
        return await mathProgress(env.DB,packet,(data,status)=>json(request,env,data,status));
      }
      if (url.pathname==='/care/david/words-link' && ['GET','POST'].includes(request.method)) {
        if(!await careAuthorized(request,env))return json(request,env,{error:'请先登录关心面板。'},401);
        const origin=env.DAVID_WORDS_ORIGIN;
        const target=/^https:\/\/[a-z0-9.-]+$/i.test(origin||'') ? origin : null;
        if(request.method==='GET')return json(request,env,{url:target?target+'/':null});
        if(!target)return json(request,env,{error:'词序入口尚未配置。'},503);
        const session=await verifyToken(env.SESSION_SECRET,bearer(request));
        const expiresIn=Math.min(CARE_TOKEN_LIFETIME_SECONDS,session.exp-Math.floor(Date.now()/1000));
        if(expiresIn<=0)return json(request,env,{error:'请重新登录关心面板。'},401);
        return json(request,env,{origin:target,token:await issueToken(env.SESSION_SECRET,{role:'david-words'},expiresIn)});
      }
      if (['/david/word-state','/david/word-presence','/daily/david/words'].includes(url.pathname)) return await davidWords(request,env,url.pathname);
      if (/^\/(?:care\/)?daily(?:\/|$)/.test(url.pathname)) return await dailyRoute(request,env,url,url.pathname.startsWith('/care/'));
      if (url.pathname === '/release/opening' && request.method === 'GET') {
        return json(request,env,{now:Date.now(),opensAt:Date.parse('2026-11-25T00:00:00+08:00')});
      }
      if (url.pathname === '/lynn/listening/catalog') return await lynnListeningCatalog(request,env,userAuthorized,(body,status)=>json(request,env,body,status));
      if (url.pathname === '/lynn/listening/state') return await lynnListeningState(request,env,userAuthorized,(body,status)=>json(request,env,body,status));
      if (url.pathname === '/health' && request.method === 'GET') return json(request, env, {ok: true, service: 'lynn-words-sync'});
      if (url.pathname === '/admin/session' && request.method === 'POST') return await adminSession(request, env);
      if (url.pathname === '/care/session' && request.method === 'POST') return await careSession(request, env);
      if (url.pathname === '/care/password' && request.method === 'PUT') return await setCarePassword(request, env);
      if (url.pathname === '/care/ai-drafts') return await draftInbox(request,env,url,careAuthorized,json);
      if (url.pathname === '/care/overview' && request.method === 'GET') return await careOverview(request, env);
      if (url.pathname === '/care/sites' && ['GET', 'POST'].includes(request.method)) return await careSites(request, env);
      if (url.pathname === '/care/sites/status' && request.method === 'GET') return await careSiteStatus(request, env);
      if (url.pathname === '/care/messages' && request.method === 'GET') return await messageThread(request, env, 'owner');
      if (url.pathname === '/care/messages' && request.method === 'POST') return await sendMessage(request, env, 'owner');
      if (url.pathname === '/care/room/wishes' && request.method === 'GET') return await careRoomWishes(request,env);
      const wishDecision = url.pathname.match(/^\/care\/room\/wishes\/(\d+)$/);
      if (wishDecision && request.method === 'POST') return await decideRoomWish(request,env,Number(wishDecision[1]));
      if (url.pathname === '/care/companion' && ['GET', 'POST'].includes(request.method)) return await careCompanion(request, env);
      if (url.pathname === '/care/scheduled' && ['GET', 'POST'].includes(request.method)) return await careScheduledMessages(request, env);
      if (url.pathname === '/care/surprises' && ['GET', 'POST'].includes(request.method)) return await careSurprises(request, env);
      const careSiteDelete = url.pathname.match(/^\/care\/sites\/(\d+)$/);
      if (careSiteDelete && request.method === 'DELETE') return await removeCareSite(request, env, Number(careSiteDelete[1]));
      const scheduledDelete = url.pathname.match(/^\/care\/scheduled\/(\d+)$/);
      if (scheduledDelete && request.method === 'DELETE') return await removeScheduledMessage(request, env, Number(scheduledDelete[1]));
      const surpriseDelete = url.pathname.match(/^\/care\/surprises\/(\d+)$/);
      if (surpriseDelete && request.method === 'DELETE') return await removeSurprise(request, env, Number(surpriseDelete[1]));
      if (url.pathname === '/admin/status' && request.method === 'GET') return await adminStatus(request, env);
      if (url.pathname === '/admin/overview' && request.method === 'GET') return await adminOverview(request, env);
      if (url.pathname === '/admin/reset' && request.method === 'POST') return await adminReset(request, env);
      if (url.pathname === '/admin/snapshots' && request.method === 'GET') return await adminSnapshots(request, env);
      const snapshotPreview = url.pathname.match(/^\/admin\/snapshots\/(\d+)\/preview$/);
      if (snapshotPreview && request.method === 'GET') return await adminPreviewSnapshot(request, env, Number(snapshotPreview[1]));
      if (url.pathname === '/admin/snapshots/restore' && request.method === 'POST') return await adminRestoreSnapshot(request, env);
      if (url.pathname === '/claim' && request.method === 'POST') return await claim(request, env);
      if (url.pathname === '/session' && request.method === 'POST') return await login(request, env);
      if (url.pathname === '/presence' && request.method === 'POST') return await updatePresence(request, env);
      if (url.pathname === '/messages' && request.method === 'GET') return await messageThread(request, env, 'lynn');
      if (url.pathname === '/messages' && request.method === 'POST') return await sendMessage(request, env, 'lynn');
      if (url.pathname === '/companion' && request.method === 'GET') return await companionHome(request, env);
      if (url.pathname === '/mood' && request.method === 'POST') return await recordMood(request, env);
      if (['/room/live','/care/room/live'].includes(url.pathname) && ['POST','DELETE'].includes(request.method)) {
        return await roomLive(request,env,url.pathname.startsWith('/care/') ? 'david' : 'lynn');
      }
      if (url.pathname==='/room/kitchen-mail'||url.pathname.startsWith('/room/kitchen-mail/')){
        const session=await verifyToken(env.SESSION_SECRET,bearer(request));
        const actor=session?.role==='care'?'david':session?.role==='user'&&Number(session.generation)===await currentGeneration(env)?'lynn':null;
        return await kitchenMail(request,env,actor,(data,status)=>json(request,env,data,status));
      }
      if (url.pathname === '/room/wishes' && request.method === 'POST') return await createRoomWish(request,env);
      if (url.pathname === '/room/photos' && request.method === 'POST') return await uploadRoomPhoto(request, env);
      if (url.pathname === '/room/photos' && request.method === 'GET') return await listRoomPhotos(request,env);
      const photoRead=url.pathname.match(/^\/messages\/photo\/(\d+)\/read$/);
      if (photoRead && request.method==='POST') return await readPhotoNotice(request,env,Number(photoRead[1]));
      const photoNotesRoute=url.pathname.match(/^\/room\/photos\/(\d+)\/notes$/);
      if (photoNotesRoute && ['GET','POST'].includes(request.method)) return await roomPhotoNotes(request,env,Number(photoNotesRoute[1]),url);
      const surpriseOpen = url.pathname.match(/^\/surprises\/(\d+)\/open$/);
      if (surpriseOpen && request.method === 'POST') return await openSurprise(request, env, Number(surpriseOpen[1]));
      const roomPhotoRoute = url.pathname.match(/^\/room\/photos\/(\d+)$/);
      if (roomPhotoRoute && request.method === 'GET') return await roomPhoto(request, env, Number(roomPhotoRoute[1]));
      if (roomPhotoRoute && request.method === 'PATCH') return await updateRoomPhoto(request, env, Number(roomPhotoRoute[1]));
      if (roomPhotoRoute && request.method === 'DELETE') return await removeRoomPhoto(request, env, Number(roomPhotoRoute[1]));
      if (url.pathname === '/state' && request.method === 'GET') return await readState(request, env);
      if (url.pathname === '/state' && request.method === 'PUT') return await writeState(request, env);
      return json(request, env, {error: '接口不存在。'}, 404);
    } catch (error) {
      if (error instanceof TextRequestError) return json(request,env,{error:error.message},error.status);
      console.error(JSON.stringify({event: 'worker_error', path: new URL(request.url).pathname, message: error?.message || String(error)}));
      return json(request, env, {error: '同步服务暂时出了点问题，请稍后再试。'}, 500);
    }
  }
};
