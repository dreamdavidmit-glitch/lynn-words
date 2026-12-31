// Lynn 的小词窝 · 离线缓存
// HTML 和未固定版本的资源优先联网；当前版本的静态入口脚本和样式可直接用已校验的安装缓存。
// 词典分片和识别组件体积大、基本不变，用缓存优先。
// 读音 mp3 不经过这里，交给浏览器自己处理（iPad Safari 播放音频需要分段请求）。
// 如果以后改了 dictionary/ 或 vendor/ 里的文件，把下面的 VERSION 改一下即可清掉旧缓存。
const VERSION = 'lynn-orbit-92-voice-660bcbda1234';
// Static code shared by both home pages. Do not cache any Care response at runtime.
const SHARED_WISH_SCRIPT = 'care-furniture.js?v=oneMoon1';
// Only the lock, the everyday workspace and its small navigation assets
// belong in the installer. Cache a festival illustration, recording index,
// example corpus, importer or listening lesson only if actually requested.
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'apple-touch-icon.png',
  'assets/nest-mark.svg', 'assets/atlas-stops.svg?v=port1', 'mascot.svg',
  'gate-home.css?v=eae848bf3de8', 'gate-paper.css?v=13974d8d83f8', 'gate-sky.css?v=9ae018e8ede7',
  'app.css?v=lynn2', 'lynn.css?v=timeline73', 'nest.css?v=20261213-week1',
  'studio.css?v=studio8', 'folio.css?v=reply77', 'valley.css?v=swell91',
  'orbit.css?v=voyage1', 'yearlight.css?v=lake84',
  'orbit.js?v=orbit1', 'workspace.js?v=flow86', 'dataload.js?v=lynn1',
  'weekly.js?v=timeline73', 'model.js?v=flow86', 'sync.js?v=flow86', 'app.js?v=flow86',
  'christmas.js?v=almanac1', 'festival.js?v=flow86', 'yearlight.js?v=swell91',
  'together.css?v=letter81', 'daily.css?v=swell91', 'weekly.css?v=timeline73',
  'universe/entry.css?v=sky15', 'noel.css?v=apple18', 'study-desk.css?v=swell91',
  'mail-history.css?v=mail66', 'paper-post.css?v=post76',
  'together.js?v=gift78', 'curve.js?v=pair1', 'two-stars.js?v=letter82',
  SHARED_WISH_SCRIPT, 'daily.js?v=swell91', 'letter-drafts.js?v=paper1',
  'mail-faces.js?v=flow70', 'mail-history.js?v=swell91', 'messages.js?v=flow86',
  'room-photo-dates.js?v=1', 'room-album.js?v=shared72', 'room-photo-upload.js?v=shared72',
  'paper-post.js?v=post76', 'companion.js?v=focus92', 'word-report.js?v=reply77',
  'word-forms.js?v=flow86', 'speech.js?v=days1', 'device-marks.js?v=journal63',
  'release.js?v=journal82', 'welcome.js?v=journal63', 'listening-entry.js?v=swell91',
  'universe/entry.js?v=flow70'
];
// Only exact release-pinned shell URLs, never arbitrary query strings or API paths.
const PINNED = new Set(CORE.filter(url => /\.(?:js|css)\?v=/.test(url)));

// Never evict a usable shell for a partial one. Gate scripts, study state,
// spelling and speech setup must work even if a decoration is unavailable.
const BOOT = ['app.js','model.js','sync.js','dataload.js','weekly.js','workspace.js',
  // Calendar and entry logic must travel together. Illustrations and theme CSS remain optional.
  'christmas.js','festival.js','yearlight.js',
  'word-forms.js','speech.js','app.css','lynn.css','gate-home.css','gate-paper.css','gate-sky.css'];
function bootType(name) {
  if (name === '' || name === 'index.html') return 'html';
  if (name === 'listening/' || name === 'listening/index.html') return 'listen';
  if (BOOT.includes(name)) return name.endsWith('.css') ? 'css' : 'js';
}
function validBoot(response, type) {
  if (response.status !== 200 || response.redirected || response.headers.get('content-length') === '0') return false;
  const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type === 'js') return /^(?:text|application)\/(?:x-)?(?:java|ecma)script$/.test(mime);
  return mime === 'text/' + type;
}

// Match release keys, not just filenames. Extra pins are on-demand, not install requests.
const revisions = new Map([
  'room3d.bundle.js?v=focus92', 'room3d.js?v=focus92', 'word-usage.js?v=flow86',
  'david-room.js?v=focus92', 'listening/boot.js?v=swell91', 'listening/engine.js?v=swell91',
  'math/practice.js?v=swell91', 'math/transfer.js?v=flow86', 'math/share.js?v=math64',
  'math/coach.js?v=math69', 'math/notation.js?v=swell91', 'math/check.js?v=math80', 'math/paper.js?v=swell91',
  'listening/module.css?v=flow-1', 'listening/notebook.css?v=flow70', 'listening/core.js?v=pair1',
  'listening/importer.js?v=2', 'listening/gifts.js?v=pair1', 'universe/little-days.js?v=pair1',
  'extract.js?v=lynn3', 'importer.js?v=lynn5', 'dictionary.js?v=lynn3',
  'year-art.js?v=shore62', 'season-art.js?v=shore62', 'season-marks.js?v=almanac1',
  'room-controls.css?v=polish67', 'room-speech.css?v=polish67', 'sea-capsule.js?v=shared72',
  'room-keepsakes.js?v=dine1', 'room-dinner.js?v=dine1',
  ...CORE.filter(key => key.includes('?v='))
].map(key => [key.split('?')[0], key]));

// A static host ignores ?v=. Check only the login, workspace and lesson bootstrap
// on network reads. Update these SHA-256 (published LF bytes) with their revisions.
const entryHashes = new Map([
  ['app.js','kmu5XRB/1WZvC6ZHaIptT8kx2W7mDmPlImnC6DfmDzs='],
  ['workspace.js','dcF1zEhR1DkhxPsWjjzL6KJFH40mxpoUOal+YIc7DX8='],
  ['sync.js','FaoNgitDR+7WAVAElFGfl3EhLZZt+nT77evFjCPe6Ac='],
  ['listening/boot.js','W7nSy0evJv1Ei3Q8v6bWgCo8IMb6ICyTGcxI3YPL8Ro='],
  ['model.js','QURsJPNQSHzdHhwJ7RWNgYR0/KWbFQZ/SgZOG93JG84='],
]);
// Only active head scripts count. A preload, comment or inert template cannot
// stand in for the three executable tags that protect an uncontrolled first load.
function lockedHome(page) {
  const locked = ['model.js','sync.js','app.js'];
  const needed = new Set(locked);
  const head = page.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(title|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .split(/<template\b|<\/head\s*>|<body\b/i, 1)[0];
  for (const [,attrs] of head.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi)) {
    const fields = new Map();
    for (const [,key,a,b,c] of attrs.matchAll(/\s+([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      const attr = key.toLowerCase();
      if (fields.has(attr)) return false;
      fields.set(attr, a ?? b ?? c ?? '');
    }
    const src = (fields.get('src') || '').replace(/^\.\//, '');
    const name = src.split('?')[0];
    if (!locked.includes(name)) continue;
    if (!needed.delete(name) || src !== revisions.get(name) || fields.has('type') || fields.has('nomodule') ||
        fields.get('integrity') !== 'sha256-' + entryHashes.get(name)) return false;
  }
  return !needed.size;
}
async function matchesHash(bytes, expected) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return btoa(String.fromCharCode(...new Uint8Array(digest))) === expected;
}
async function validPayload(response, type, name) {
  const lesson = type === 'listen';
  if (!validBoot(response, lesson ? 'html' : type) || !response.body) return false;
  if (type === 'html' || lesson) {
    // Both launchers must be complete and belong to this worker, including ../ links.
    const page = await response.clone().text();
    if (!lesson && !lockedHome(page)) return false;
    if (!/<\/html\s*>/i.test(page) || !/\bid=["']app["']/i.test(page)) return false;
    const required = new Set(lesson ? ['listening/boot.js','listening/core.js','word-forms.js','word-usage.js'] : BOOT);
    const scope = self.registration.scope;
    const base = lesson ? scope + 'listening/' : scope;
    for (const [,tag,src] of page.matchAll(/<(script|link)\b[^>]*?\s(?:src|href|data-href)\s*=\s*["']([^"']+)["']/gi)) {
      const href = new URL(src, base).href;
      if (!href.startsWith(scope)) continue;
      const key = href.slice(scope.length);
      const name = key.split('?')[0];
      if (revisions.has(name) && revisions.get(name) !== key) return false;
      if (tag.toLowerCase() === (name.endsWith('.css') ? 'link' : 'script')) required.delete(name);
    }
    return !required.size;
  }
  if (entryHashes.has(name)) {
    const bytes = await response.clone().arrayBuffer();
    return matchesHash(bytes, entryHashes.get(name));
  }
  // A CDN may send its HTML error page with a JS/CSS MIME. Read only to
  // the first non-space character (including a possible split UTF-8 BOM).
  const reader = response.clone().body.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) return false;
      const start = decoder.decode(value, {stream:true}).trimStart();
      if (start) return start[0] !== '<';
    }
  } finally { reader.cancel().catch(() => {}); }
}

// Versioned URLs can reuse fresh HTTP entries. Revalidate the rest.
// Leave connections available to the learner's next tap, even on HTTP/1.1.
async function warmShell(cache) {
  const missing = new Set(BOOT);
  const controller = new AbortController();
  const essential = [], entries = [], extras = [];
  for (const url of CORE) {
    const name = url === './' ? '' : url.split('?')[0];
    const type = bootType(name);
    const bucket = !type ? extras : type === 'html' ? entries : essential;
    bucket.push({url, name, type});
  }
  // Don't spend an outage waiting for decorative requests before checking the login shell.
  // Fetch the two revalidated documents last: a mid-download disconnect must not
  // promote a mostly empty cache just because the first few scripts succeeded.
  const queue = [...essential, ...extras, ...entries];
  let cursor = 0, hasEntry = false;
  async function lane() {
    while (!controller.signal.aborted && cursor < queue.length) {
      const {url, name, type} = queue[cursor++];
      try {
        const mode = url.includes('?v=') ? 'default' : 'no-cache';
        const request = new Request(url, {cache:mode, priority:'low', signal:controller.signal});
        const response = await fetch(request);
        const expected = type || (PINNED.has(url) && (name.endsWith('.css') ? 'css' : 'js'));
        if (expected ? !await validPayload(response, expected, name) : !response.ok) throw new Error('Invalid shell asset');
        await cache.put(request, response);
        if (type === 'html') hasEntry = true;
        else missing.delete(name);
      } catch {
        // Either HTML route is sufficient. Other essential failures invalidate this install.
        if (type && type !== 'html') controller.abort();
      }
    }
  }
  const reuse = caches.keys().then(keys => retainVoiceMap(
    keys.filter(key => key.startsWith('lynn-orbit-') && key !== VERSION)
  )).catch(() => {});
  await Promise.all([reuse, ...Array.from({length:4}, lane)]);
  if (!hasEntry || missing.size) throw new Error('Incomplete app shell');
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const existed = await caches.has(VERSION);
    try {
      await warmShell(await caches.open(VERSION));
    } catch (error) {
      // Only remove our new, partial cache. A previous controller must keep its own.
      if (!existed) await caches.delete(VERSION);
      throw error;
    }
    await self.skipWaiting();
  })());
});

// The previous shell preloaded the public voice map. Reuse that exact URL
// on upgrade; don't fetch it at install or copy any recording or API data.
const voiceMap = 'audio/index.json?v=emma-1';
const voiceUnavailable = () => new Response(null, {status:503, headers:{'Cache-Control':'no-store'}});
const voiceHeader = res => res?.status === 200 && !res.redirected &&
  /^application\/json\b/i.test(res.headers.get('Content-Type') || '');
async function usableVoiceMap(response) {
  if (!voiceHeader(response)) return false;
  // Allow corrected recordings without binding live lookups to the upgrade hash.
  const data = await response.clone().json().catch(() => null);
  if (!data || Array.isArray(data) || typeof data !== 'object') return false;
  const clips = Object.values(data);
  return clips.length > 0 && clips.every(value =>
    /^[\w.-]+\.mp3$/i.test(typeof value === 'string' ? value : value?.file || ''));
}
async function retainVoiceMap(previous) {
  if (!previous.length) return;
  const url = new URL(voiceMap, self.registration.scope).href;
  const next = await caches.open(VERSION);
  if (await next.match(url)) return;
  for (const key of previous.reverse()) {
    const hit = await caches.match(url, {cacheName:key});
    if (voiceHeader(hit) && hit.url === url) {
      // Migrate only the published map shared by these two releases. Never
      // promote a captive-portal page or a stale file with the same URL.
      const bytes = await hit.clone().arrayBuffer();
      if (!await matchesHash(bytes, 'MWHFcsSWjBdF0UrJ91/Dv6V3cS03U9yA0OaeBEuWliQ=')) continue;
      await next.put(url, hit);
      return;
    }
  }
}
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(key => key.startsWith('lynn-orbit-') && key !== VERSION);
    // An old tab may have finished its first audio lookup during install.
    await retainVoiceMap(previous).catch(() => {});
    await Promise.all(previous.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Safari 不接受 Service Worker 返回“被重定向过”的页面，这里把它复制成普通响应。
async function clean(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {status: response.status, statusText: response.statusText, headers: response.headers});
}

async function fromCache(cache, request, type) {
  if (!cache) return;
  if (type !== 'html' && type !== 'listen') return cache.match(request);
  // Even an exact hit may be an old error page. Only navigate between like aliases.
  const keys = [request];
  const url = new URL(request.url);
  if (request.mode === 'navigate' && !url.searchParams.has('v')) {
    const aliases = type === 'listen' ? ['listening/','listening/index.html'] : ['./','index.html'];
    keys.push(...aliases.filter(key => new URL(key, self.registration.scope).href !== url.href));
  }
  for (const key of keys) {
    const hit = await cache.match(key);
    if (hit && await validPayload(hit, type).catch(() => false)) return hit;
  }
}

// No cached app or lesson? Offer a clean navigation, never a cached failure.
function entryRetry(type, status = 200) {
  const title = type === 'listen' ? '听力练习' : '小词窝';
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
body{margin:15vh 8%;font:17px/1.7 system-ui;text-align:center;color:#513c68;background:#faf6fd}
a{display:inline-block;padding:10px 22px;color:white;background:#765097;border-radius:24px;text-decoration:none}
</style><p id="listen-status" role="status">暂时连不上${title}，请联网后再试。</p>
<a id="listen-retry" href="./">重新打开</a></html>`, {status, headers:{
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"
  }});
}

async function networkFirst(request, name) {
  const type = bootType(name) || (/\.(?:m?js|css)$/.test(name) && (name.endsWith('.css') ? 'css' : 'js'));
  const entry = type === 'html' || type === 'listen';
  const navigation = entry && request.mode === 'navigate';
  const cache = await caches.open(VERSION).catch(() => null);
  // A lesson without its boot script would stay on the waiting screen forever.
  // Prepare it only for a verified lesson navigation; the parser reuses that hit.
  let boot;
  async function launch(response) {
    if (!response || !navigation || type !== 'listen' || !cache) return response;
    const script = 'listening/boot.js';
    boot ??= readAsset(new Request(revisions.get(script)), script).catch(() => null);
    return (await boot)?.ok ? response : entryRetry(type);
  }
  const fallback = () => fromCache(cache, request, type).then(launch).catch(() => null);
  const network = fetch(request).then(async raw => {
    const voice = request.url === self.registration.scope + voiceMap;
    if (voice && (raw.status >= 500 || (raw.ok && !await usableVoiceMap(raw)))) {
      return await fallback() || voiceUnavailable();
    }
    if (type && !await validPayload(raw, type, name)) {
      // Keep authentication errors intact. Never promote a 200 error page.
      if (!raw.redirected && (raw.status >= 500 || raw.status === 200)) {
        const hit = await fallback();
        if (hit && (entry || validBoot(hit, type))) return hit;
        if (navigation) return entryRetry(type, raw.status);
      }
      return raw.ok ? Response.error() : clean(raw);
    }
    const response = await clean(raw);
    if (cache && response.ok && (!entry || !new URL(request.url).search)) {
      const saved = cache.put(request, response.clone()).catch(() => {});
      if (entry || voice) await saved;
    }
    return launch(response);
  });
  network.catch(() => {});
  // A fast response should not wake the worker again to re-read the same file.
  let fallbackTimer;
  const slow = new Promise(resolve => {
    fallbackTimer = setTimeout(() => {
      fallback().then(hit => { if (hit) resolve(hit); });
    }, 4000);
  });
  try {
    return await Promise.race([network, slow]);
  } catch (error) {
    const hit = await fallback();
    if (hit) return hit;
    // The previous release can disappear before this tab has requested
    // the seasonal mascot again. Never persist the default under its URL.
    if (cache && request.destination === 'image' &&
        /^assets\/festivals\/mascot-[a-z0-9-]+\.(?:webp|png|svg)$/.test(name)) {
      const plain = await cache.match('mascot.svg').catch(() => null);
      if (plain?.ok && /^image\/svg\+xml(?:;|$)/i.test(plain.headers.get('content-type') || '')) return plain;
    }
    if (navigation) return entryRetry(type);
    throw error;
  } finally {
    clearTimeout(fallbackTimer);
  }
}

function shellAsset(request, name) {
  if (name === 'word-usage.js') return usageAsset(request).then(response => response.clone());
  return readAsset(request, name);
}

async function readAsset(request, name) {
  // A broken cache must not block a healthy connection. Never store a Pages
  // error document as a script or use a different rev on a cold offline miss.
  const type = name.endsWith('.css') ? 'css' : 'js';
  const cache = await caches.open(VERSION).catch(() => null);
  const hit = cache && await cache.match(request).catch(() => null);
  if (hit && validBoot(hit, type)) return hit;
  const response = await fetch(request);
  if (response.ok && !await validPayload(response, type, name)) return Response.error();
  if (cache && response.ok) {
    const saved = cache.put(request, response.clone()).catch(() => {});
    if (name === 'word-usage.js' || name === 'listening/boot.js') await saved;
  }
  return response;
}

// One public, release-pinned file. An early card and idle preparation share
// the same download, including the gap before cache.put has finished.
let usageTask;
function usageAsset(request) {
  return usageTask ??= readAsset(request, 'word-usage.js').finally(() => { usageTask = null; });
}
self.addEventListener('message', event => {
  const key = revisions.get('word-usage.js');
  if (!key || event.data?.prepareUsage !== key || !event.source?.url?.startsWith(self.registration.scope)) return;
  event.waitUntil(usageAsset(new Request(key, {priority:'low', credentials:'omit'})).catch(() => {}));
});

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range') || request.headers.has('authorization')) return;
  const url = new URL(request.url);
  const scope = self.registration.scope;
  if (!request.url.startsWith(scope)) return;
  const path = url.pathname;
  const key = request.url.slice(scope.length).split('#')[0];
  const name = key.split('?')[0];
  // The public mirror redirects to a different site. Never serve a saved
  // letter or the app shell. Only the homepage's sky module is reusable.
  if (/^(?:midnight|lakeside)(?:\/|$)/i.test(name) && key !== 'midnight/sky.js?v=tide90') {
    event.respondWith(fetch(request, {cache:'no-store'}));
    return;
  }
  if (/\/(?:api|assets\/listening-public)\/|\.(?:mp3|wav|m4a|aac|ogg|opus|flac)$/i.test(path)) return;
  if (/\/assets\/listening\/|\/listening\/resource\.json$|\/__backend\//.test(path)) return;
  if (/\/care(?:-[^/]+)?(?:\.html|\.css|\.js)?$/i.test(path)) {
    if (url.href === new URL(SHARED_WISH_SCRIPT, self.registration.scope).href) {
      event.respondWith(caches.open(VERSION).then(cache => cache.match(request)).then(hit => hit || fetch(request)));
    }
    return;
  }
  if (/\/photo\.(?:jpe?g|png|webp)$/i.test(path) || /\/sw\.js$/.test(path)) return;
  if (key === voiceMap && self.navigator.onLine === false) {
    // Offline, another request for the .js mirror cannot help. Let the
    // pronunciation layer use device speech and retry when reconnected.
    event.respondWith(caches.match(request, {cacheName:VERSION}).catch(() => null)
      .then(hit => hit || voiceUnavailable()));
    return;
  }
  // Static hosts ignore ?v= when resolving files. An old key would otherwise
  // receive *and persist* new bytes even online. Reload the old tab instead.
  if (revisions.has(name) && revisions.get(name) !== key) {
    event.respondWith(Response.error()); return;
  }
  // An explicit reload must not replace pinned bytes with another release.
  if (PINNED.has(key) || (name.startsWith('listening/') && revisions.has(name)) ||
      name === 'room3d.bundle.js' || name === 'word-usage.js' || name === 'midnight/sky.js') {
    event.respondWith(shellAsset(request, name)); return;
  }
  if (/\/(?:dictionary|vendor|assets\/models\/room-character|assets\/room\/photo-valley)\//.test(path)) { event.respondWith(cacheFirst(request)); return; }
  event.respondWith(networkFirst(request, name));
});
