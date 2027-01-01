// Public institutional metadata only. Source / reproducible build: tools/scholar-schools.py.
const SNAPSHOT = 'v2.17-2026-12-14';
const API = 'https://api.ror.org/v2/organizations';
const INDEX = new URL('./schools.json', import.meta.url);
const BASE32 = '0123456789abcdefghjkmnpqrstvwxyz';
const NO_IDENTITY = {credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'};

function rorId(value) {
  if (typeof value !== 'string') return '';
  const m = /^(?:https:\/\/ror\.org\/)?(0[0-9a-hjkmnp-tv-z]{6}[0-9]{2})$/.exec(value.trim());
  if (!m) return '';
  let n = 0;
  for (const ch of m[1].slice(0, 7)) n = n * 32 + BASE32.indexOf(ch);
  return 98 - (n * 100) % 97 === Number(m[1].slice(-2)) ? m[1] : '';
}

function checkAbort(signal) {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
}

// A cancelled caller must not break a concurrent search sharing the static file.
function cancellable(promise, signal) {
  if (!signal) return promise;
  checkAbort(signal);
  return new Promise((resolve, reject) => {
    const cancel = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', cancel, {once: true});
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}

// The shared static request has its own deadline. Individual callers can stop
// waiting without cancelling everyone else. Bound JSON parsing waits as well.
async function bounded(ms, task, signal) {
  checkAbort(signal);
  const ctrl = new AbortController();
  const stop = () => ctrl.abort(signal.reason);
  signal?.addEventListener('abort', stop, {once: true});
  const timer = setTimeout(() => ctrl.abort(new DOMException('院校查询超时', 'TimeoutError')), ms);
  try {
    return await cancellable(task(ctrl.signal), ctrl.signal);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

const fold = s => s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]/gu, '');
const cap = (limit, max) => Number.isFinite(limit) ? Math.min(max, Math.max(0, Math.trunc(limit))) : 0;

function home(value, domains) {
  if (typeof value !== 'string' || value.length > 512 ||
      !/^https:\/\/(?:[a-z\d-]+\.)+[a-z]{2,}(?:\/[a-z\d._~/-]*)?$/i.test(value)) return '';
  try {
    const {hostname} = new URL(value);
    if (/(?:^|\.)(?:localhost|internal|local|invalid|test|onion|arpa)$/.test(hostname)) return '';
    if (domains?.length && !domains.some(d => typeof d === 'string' &&
        (hostname === d.toLowerCase() || hostname.endsWith('.' + d.toLowerCase())))) return '';
    return value;
  } catch { return ''; }
}

function result(row, fetchedAt = '') {
  const {updatedAt, ...school} = row;
  return {...school, aliases: [...row.aliases], rorId: rorId(row.id),
    source: {provider: 'ROR', url: row.id, updatedAt, fetchedAt, snapshot: fetchedAt ? '' : SNAPSHOT}};
}

async function load(signal) {
  let data;
  if (INDEX.protocol === 'file:') {
    data = (await import('./schools.json', {with: {type: 'json'}})).default;
  } else {
    const get = cache => fetch(INDEX, {...NO_IDENTITY, mode: 'same-origin', signal, cache});
    let response;
    try { response = await get('no-cache'); }
    catch (error) {
      checkAbort(signal);
      if (error?.name !== 'TypeError') throw error;
    }
    // One retry on transport/gateway errors, never on permission or rate limits.
    if (!response || [500, 502, 503, 504].includes(response.status)) {
      checkAbort(signal);
      response = await get('reload');
    }
    if (!response.ok) throw new Error('本地院校目录加载失败，请重试');
    data = await response.json();
  }
  if (!Array.isArray(data) || !data.length) throw new Error('本地院校目录为空');
  const byId = new Map(), bySlug = new Map(), byName = new Map(), shortNames = new Map();
  const entries = data.map(row => {
    const code = rorId(row.id);
    if (!code || byId.has(code) || !home(row.url) ||
        ![row.name, row.zh, row.localName, row.city, row.country].every(v => typeof v === 'string' && v) ||
        !Array.isArray(row.aliases) || (row.qsSlug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.qsSlug))) {
      throw new Error('本地院校目录格式异常');
    }
    byId.set(code, row);
    if (row.qsSlug) bySlug.set(row.qsSlug, row);
    if (row.csrName) byName.set(row.csrName.toLowerCase(), row);
    const names = [...new Set([row.name, row.zh, row.localName, ...row.aliases, row.csrName].filter(Boolean).map(fold))];
    // Exact romanized abbreviations beat incidental substrings (MIT vs RMIT).
    // An abbreviation may belong to several institutions, e.g. NTU.
    for (const name of names) {
      if (!/^[a-z0-9]{2,6}$/.test(name)) continue;
      if (!shortNames.has(name)) shortNames.set(name, []);
      shortNames.get(name).push(row);
    }
    const initials = row.name.match(/\b[A-Z]/g)?.join('').toLowerCase() || '';
    return {row, names, initials, place: [fold(row.country), fold(row.city)]};
  });
  return {entries, byId, bySlug, byName, shortNames};
}

let loading;
function catalog(signal) {
  checkAbort(signal);
  if (!loading) loading = bounded(3500, load).catch(error => { loading = undefined; throw error; });
  return cancellable(loading, signal);
}

function score({names, initials, place}, key, words) {
  if (names.includes(key)) return 0;
  if (names.some(n => n.startsWith(key))) return 1;
  if (initials === key) return 2;
  if (names.some(n => n.includes(key))) return 3;
  if (place.includes(key)) return 4;
  if (words.length > 1 && words.every(w => names.some(n => n.includes(w)) || place.some(p => p.includes(w)))) return 5;
  return place.some(p => p.includes(key)) ? 6 : -1;
}

/** Local only, including arbitrary keystrokes. ID and exact mapping lookups use maps. */
export async function findSchools(query, {signal, limit = 20} = {}) {
  checkAbort(signal);
  const q = typeof query === 'string' ? query.trim() : '';
  const n = cap(limit, Number.MAX_SAFE_INTEGER);
  if (!n || q.length > 260) return [];
  const {entries, byId, bySlug, byName, shortNames} = await catalog(signal);
  checkAbort(signal);
  if (!q) return entries.slice(0, n).map(e => result(e.row));
  const code = rorId(q);
  const key = fold(q);
  const matches = shortNames.get(key);
  if (matches) return matches.slice(0, n).map(row => result(row));
  const exact = code ? byId.get(code) : bySlug.get(q.toLowerCase()) || byName.get(q.toLowerCase());
  if (exact) return [result(exact)];
  if (code || q.includes('://')) return [];
  if (!key) return [];
  const words = q.split(/\s+/).map(fold).filter(Boolean);
  return entries.map(e => ({row: e.row, rank: score(e, key, words)}))
    .filter(e => e.rank >= 0).sort((a, b) => a.rank - b.rank).slice(0, n).map(e => result(e.row));
}

// Public ROR v2; no caller-selected origin, path, credentials, headers or redirect.
async function request(code, query, signal) {
  checkAbort(signal);
  const url = new URL(API);
  if (code) url.pathname += '/' + code;
  else {
    url.searchParams.set('query', query);
    url.searchParams.set('filter', 'types:education');
  }
  const res = await fetch(url, {...NO_IDENTITY, mode: 'cors', cache: 'no-store', signal});
  checkAbort(signal);
  if (code && res.status === 404) return null;
  if (res.status === 429) throw new Error('ROR 查询太频繁，请稍后重试');
  if (!res.ok || res.redirected || (res.url && new URL(res.url).origin !== url.origin) ||
      !/^application\/json(?:;|$)/i.test(res.headers.get('content-type') || '')) {
    throw new Error('ROR 暂时无法提供院校信息，请稍后重试');
  }
  const json = await res.json();
  checkAbort(signal);
  return json;
}

// Start the optional local join in parallel. ROR is authoritative for the
// returned institution; an unavailable snapshot must not discard a valid hit.
async function registry(code, query, signal) {
  const optional = catalog(signal).catch(() => null);
  const json = await bounded(9000, s => request(code, query, s), signal);
  const fetchedAt = new Date().toISOString();
  const index = await bounded(150, () => optional, signal).catch(() => null);
  checkAbort(signal);
  return {json, fetchedAt, byId: index?.byId};
}

const text = (v, max = 220) => typeof v === 'string' && v.length <= max &&
  !/[\u0000-\u001f\u007f<>]/.test(v) ? v.trim() : '';

function region(geo) {
  const code = geo.country_code;
  if (typeof code !== 'string' || !/^[A-Z]{2}$/.test(code)) return '';
  const fixed = {HK: '中国香港', MO: '中国澳门', TW: '中国台湾'};
  if (fixed[code]) return fixed[code];
  try { return new Intl.DisplayNames('zh-CN', {type: 'region', fallback: 'none'}).of(code) || ''; }
  catch { return text(geo.country_name); }
}

function fromRegistry(r, local, fetchedAt) {
  const code = rorId(r?.id);
  if (!code || r.id !== 'https://ror.org/' + code || r.status !== 'active' ||
      !Array.isArray(r.types) || !r.types.includes('education') || !Array.isArray(r.names) ||
      !Array.isArray(r.locations) || !Array.isArray(r.links)) return null;
  const geo = r.locations[0]?.geonames_details;
  const city = text(geo?.name), country = geo && region(geo);
  const names = r.names.filter(n => text(n?.value) && Array.isArray(n.types));
  const label = lang => text(names.find(n => n.lang === lang && n.types.includes('label'))?.value);
  const display = text(names.find(n => n.types.includes('ror_display'))?.value);
  const name = label('en') || local?.name || display;
  if (!name || !display || !city || !country) return null;
  const zh = local?.zh || label('zh');
  const aliases = new Set(local?.aliases || []);
  for (const n of names) {
    if (n.types.includes('acronym') || n.lang === 'zh' || n.lang === 'en') aliases.add(text(n.value));
  }
  aliases.delete(name);
  aliases.delete(zh);
  const website = r.links.find(l => l?.type === 'website')?.value;
  const url = home(website, Array.isArray(r.domains) ? r.domains : []) || local?.url || '';
  const date = r.admin?.last_modified?.date;
  const updatedAt = typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date ? date : '';
  // Never transfer a mapping to an online hit merely because two names look alike.
  return result({id: r.id, name, zh, localName: local?.localName || display, country, city, url,
    qsSlug: local?.qsSlug || '', csrName: local?.csrName || '', aliases: [...aliases].slice(0, 24), updatedAt}, fetchedAt);
}

// Reject the entire paste rather than stripping a URL / secret into plausible
// search tokens. Allow common initials and abbreviations, not arbitrary dots.
function schoolQuery(value) {
  const raw = value.normalize('NFKC').trim().replace(/[‐‑‒–—]/g, '-')
    .replace(/(\p{Script=Han})·(?=\p{Script=Han})/gu, '$1 ').replace(/ +/g, ' ');
  if (!/^[\p{L}\p{M}\p{N} .,'’&()\-]+$/u.test(raw) || !/\p{L}/u.test(raw)) return '';
  const name = raw.replace(/\b(?:[a-z]\.){2,}(?=[a-z]?(?: |$))/gi, word => word.replaceAll('.', ''))
    .replace(/\b(st|ste|mt|ft|dr|prof|univ|inst|dept|[a-z])\.(?= |$)/gi, '$1');
  if (name.includes('.') || (name.match(/\p{N}/gu) || []).length > 4 ||
      /^0[a-z0-9]{6}[0-9]{2}$/i.test(name) || /[a-f0-9]{16}|[a-z0-9]{28}/i.test(name)) return '';
  if (/\b(?:bearer|authorization|password|passwd|secret|token|cookie|session|sk-|xox[baprs]-|(?:api|client|access|refresh)[ -]?(?:id|key|secret|token))/i.test(name) ||
      /\b(?:pwd|otp|jwt|basic|key|verification code)\b/i.test(name) ||
      /密码|口令|密钥|秘钥|私钥|令牌|验证码|凭证|授权码|准考证|学号|身份证|手机号/.test(name)) return '';
  if (/(?:\b(?:gpa|sat|act|ielts|toefl|gre)|绩点|托福|雅思|成绩) *\p{N}/iu.test(name)) return '';
  const q = name.replace(/[,&()\-]+/g, ' ').replace(/ +/g, ' ').trim();
  return fold(q).length >= 2 ? q : '';
}

/** Manual search only. Do not wire this to a typeahead, login or background refresh. */
export async function onlineSchools(query, {signal, limit = 15} = {}) {
  checkAbort(signal);
  const n = cap(limit, 20);
  if (!n || typeof query !== 'string' || query.length > 120) return [];
  const code = rorId(query);
  if (code) {
    // A canonical ROR URL is an identifier, never a query or a fetch target.
    const profile = await onlineSchoolProfile(code, {signal});
    return profile ? [profile] : [];
  }
  const q = schoolQuery(query);
  if (!q) return [];
  const {json, fetchedAt, byId} = await registry('', q, signal);
  if (!Array.isArray(json?.items)) throw new Error('ROR 返回的院校列表格式异常');
  const found = new Map();
  for (const item of json.items.slice(0, 20)) {
    const row = fromRegistry(item, byId?.get(rorId(item?.id)), fetchedAt);
    if (row) found.set(row.id, row);
    if (found.size >= n) break;
  }
  return [...found.values()];
}

/** Explicit refresh, even when the institution is already in the local snapshot. */
export async function onlineSchoolProfile(id, {signal} = {}) {
  checkAbort(signal);
  const code = rorId(id);
  if (!code) return null;
  const {json, fetchedAt, byId} = await registry(code, '', signal);
  if (json === null) return null;
  if (json?.id !== 'https://ror.org/' + code) throw new Error('ROR 返回的院校标识不一致');
  return fromRegistry(json, byId?.get(code), fetchedAt);
}

/** Local-first. Only a valid, unlisted public ROR ID requires an online lookup. */
export async function schoolProfile(id, {signal} = {}) {
  checkAbort(signal);
  const code = rorId(id);
  if (!code) return null;
  const {byId} = await catalog(signal);
  checkAbort(signal);
  const row = byId.get(code);
  return row ? result(row) : onlineSchoolProfile(code, {signal});
}
