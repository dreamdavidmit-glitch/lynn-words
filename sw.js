// Lynn 的小词窝 · 离线缓存
// 网页本身（html/js/css/json）优先走网络，没网或网络很慢时用缓存，所以更新后总能拿到新版本。
// 词典分片和识别组件体积大、基本不变，用缓存优先。
// 读音 mp3 不经过这里，交给浏览器自己处理（iPad Safari 播放音频需要分段请求）。
// 如果以后改了 dictionary/ 或 vendor/ 里的文件，把下面的 VERSION 改一下即可清掉旧缓存。
const VERSION = 'lynn-orbit-72';
// Static code shared by both home pages. Do not cache any Care response at runtime.
const SHARED_WISH_SCRIPT = 'care-furniture.js?v=oneMoon1';
const CORE = [
  'valley.css?v=flow70','study-desk.css?v=flow70','listening/notebook.css?v=flow70',
  'assets/valley-dawn.webp','assets/valley-dusk.webp','assets/valley-room.webp','assets/valley-letter.webp',
  'orbit.css?v=voyage1','assets/atlas-stops.svg?v=port1','assets/windowlight.svg?v=lamp1','assets/desk-weather.svg?v=post1','orbit.js?v=orbit1',
  'together.js?v=letters2','curve.js?v=pair1','two-stars.js?v=shared72','together.css?v=shared72','capsule-glass.js','sea-capsule.js?v=shared72','room-keepsakes.js?v=dine1','room-dinner.js?v=dine1','listening/gifts.js?v=pair1', 'folio.css?v=desk4', 'word-report.js?v=desk5', 'universe/little-days.js?v=pair1', './', 'index.html', 'nest.css?v=20261213-week1', 'assets/checkin/checkin-11.webp', 'assets/iris-valley.svg', 'mascot-room-3d-v1.webp', 'assets/checkin/checkin-03.webp', 'assets/checkin/checkin-07.webp', 'assets/checkin/checkin-12.webp', 'daily.css?v=math69', 'daily.js?v=math71', SHARED_WISH_SCRIPT, 'app.css?v=lynn2', 'lynn.css?v=journal63', 'noel.css?v=apple18', 'assets/christmas/winter-hill.svg', 'assets/christmas/peace-apple.svg', 'assets/christmas/lynn-mascot-christmas.webp', 'dataload.js?v=lynn1', 'weekly.css?v=20261213-week1', 'weekly.js?v=weektrail1', 'model.js?v=pair1', 'sync.js?v=flow70', 'letter-drafts.js?v=paper1','mail-faces.js?v=flow70','mail-history.js?v=flow70','mail-history.css?v=mail66', 'messages.js?v=keepsake1', 'paper-post.js?v=paper1','paper-post.css?v=paper1','companion.js?v=flow70', 'room-controls.css?v=polish67', 'room-photo-upload.js?v=shared72', 'room-speech.css?v=polish67', 'room-photo-dates.js?v=1', 'room-album.js?v=shared72', 'extract.js?v=lynn3', 'dictionary.js?v=lynn3', 'speech.js?v=days1', 'importer.js?v=lynn5', 'christmas.js?v=almanac1', 'festival.js?v=ink61', 'yearlight.css?v=shore62', 'yearlight.js?v=shore62', 'year-art.js?v=shore62','season-art.js?v=shore62','season-marks.js?v=almanac1',
  'assets/festivals/mascot-laba.svg', 'assets/festivals/mascot-valentine.svg', 'assets/festivals/mascot-may20.svg', 'assets/festivals/mascot-halloween.svg', 'assets/festivals/mascot-thanks.svg', 'device-marks.js?v=journal63', 'release.js?v=journal63', 'welcome.js?v=journal63', 'app.js?v=flow70', 'universe/entry.js?v=flow70', 'universe/entry.css?v=sky15', 'universe/halo.webp', 'assets/dusk-room.svg', 'assets/nest-mark.svg', 'studio.css?v=studio8', 'mascot.svg', 'mascot-bday.svg', 'word-usage.js?v=ink1', 'cet4.json', 'audio/index.json?v=emma-1', 'manifest.webmanifest', 'apple-touch-icon.png', 'listening-entry.js?v=flow70', 'listening/', 'listening/module.css?v=flow-1', 'listening/boot.js?v=flow70', 'listening/engine.js?v=flow70', 'listening/core.js?v=pair1', 'listening/importer.js?v=2'];

// Versioned URLs can reuse fresh HTTP entries. Revalidate the rest.
// Leave connections available to the learner's next tap, even on HTTP/1.1.
async function warmShell(cache) {
  let cursor = 0;
  async function lane() {
    while (cursor < CORE.length) {
      const url = CORE[cursor++];
      try {
        const mode = url.includes('?v=') ? 'default' : 'no-cache';
        await cache.add(new Request(url, {cache:mode, priority:'low'}));
      } catch {
        // One unavailable optional asset must not block the remaining shell.
      }
    }
  }
  await Promise.all(Array.from({length:4}, lane));
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(warmShell).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('lynn-') && key !== VERSION).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Safari 不接受 Service Worker 返回“被重定向过”的页面，这里把它复制成普通响应。
async function clean(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {status: response.status, statusText: response.statusText, headers: response.headers});
}

async function fromCache(cache, request) {
  // Math imports must come from one generation; never combine stale exports.
  if (/^(?:math\/[^/]+\.js|daily\.(?:js|css))$/.test(request.url.slice(self.registration.scope.length).split('?')[0]))
    return cache.match(request);
  return (await cache.match(request)) || (await cache.match(request, {ignoreSearch: true})) ||
    (/\/listening\/(?:index\.html)?$/.test(new URL(request.url).pathname) ? await cache.match('listening/') : undefined) ||
    (request.mode === 'navigate' ? (await cache.match('index.html')) || (await cache.match('./')) : undefined);
}

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  const network = fetch(request).then(clean).then(response => {
    if (response.ok) cache.put(request, response.clone()).catch(() => {});
    return response;
  });
  network.catch(() => {});
  // A fast response should not wake the worker again to re-read the same file.
  let fallbackTimer;
  const slow = new Promise(resolve => {
    fallbackTimer = setTimeout(() => {
      fromCache(cache, request).then(hit => { if (hit) resolve(hit); }).catch(() => {});
    }, 4000);
  });
  try {
    return await Promise.race([network, slow]);
  } catch (error) {
    const hit = await fromCache(cache, request);
    if (hit) return hit;
    throw error;
  } finally {
    clearTimeout(fallbackTimer);
  }
}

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
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  if (/\/assets\/listening-public\//.test(path)) return;
  if (/\/assets\/listening\/|\/listening\/resource\.json$|\/__backend\//.test(path)) return;
  if (/\/care(?:-[^/]+)?(?:\.html|\.css|\.js)?$/i.test(path)) {
    if (url.href === new URL(SHARED_WISH_SCRIPT, self.registration.scope).href) {
      event.respondWith(caches.open(VERSION).then(cache => cache.match(request)).then(hit => hit || fetch(request)));
    }
    return;
  }
  if (/\/audio\/[^/]+\.mp3$/i.test(path) || /\/photo\.(?:jpe?g|png|webp)$/i.test(path) || /\/sw\.js$/.test(path)) return;
  if (path.endsWith('/room3d.bundle.js') && url.searchParams.get('v')) { event.respondWith(cacheFirst(request)); return; }
  // Only the immutable, versioned example dictionary; never cache user state here.
  if (path.endsWith('/word-usage.js') && url.searchParams.get('v')) { event.respondWith(cacheFirst(request)); return; }
  if (/\/(?:dictionary|vendor|assets\/models\/room-character|assets\/room\/photo-valley)\//.test(path)) { event.respondWith(cacheFirst(request)); return; }
  event.respondWith(networkFirst(request));
});
