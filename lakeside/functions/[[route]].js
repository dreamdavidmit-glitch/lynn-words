// No letter or pairing secret is shipped in static assets. An edge failure
// can at most return the closed envelope. Preview hosts never join this room.
const production = 'two-windows-2027.pages.dev';
const local = name => name === '127.0.0.1' || name === 'localhost' || name === '[::1]';
const blocked = (status=403) => new Response(null,{status,headers:{'Cache-Control':'no-store'}});
const ticket = '__Host-lake87';
const isPost = path => path === '/api/enter' || path === '/api/pulse';
const cookieValue = req => (req.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-lake87=([a-f0-9]{64})(?:;|$)/)?.[1];

// Intermediaries may omit Content-Length on a streamed POST. Enforce
// the same ceiling on bytes actually received before contacting the room.
async function limitedBody(request){
  if (!request.body || Number(request.headers.get('Content-Length'))>1024) return null;
  const bytes = new Uint8Array(1024);
  const reader = request.body.getReader();
  let pos = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return pos ? bytes.subarray(0,pos) : null;
      if (pos+value.byteLength>bytes.length) {
        reader.cancel().catch(()=>{});
        return null;
      }
      bytes.set(value,pos);
      pos += value.byteLength;
    }
  } finally { reader.releaseLock(); }
}

export async function onRequest({request,env,next}) {
  const url = new URL(request.url), path = url.pathname;
  const home = path === '/' || path === '/index.html';
  const dev = local(url.hostname);
  if (!dev && (url.hostname !== production || url.protocol !== 'https:')) return blocked(404);
  const id = cookieValue(request);
  if (home) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return blocked(405);
    // Never give a public gate the cache key of an authenticated invitation.
    if (!id) return next();
  } else {
    if (!isPost(path) && path !== '/api/window') return blocked(404);
    if (request.headers.get('Origin') !== url.origin) return blocked();
    if (isPost(path)) {
      if (request.method !== 'POST') return blocked(405);
      if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return blocked(415);
    } else if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return blocked(426);
    }
    if (!id && path !== '/api/enter') return blocked(401);
  }
  if (!env.WINDOWS) return home ? next() : blocked(503);
  try {
    const body = isPost(path) ? await limitedBody(request) : null;
    if (isPost(path) && !body) return blocked(413);
    const room = env.WINDOWS.get(env.WINDOWS.idFromName(dev ? 'development' : 'new-year-lake'));
    const headers = new Headers();
    if (id) headers.set('X-Ticket',id);
    if (path === '/api/window') headers.set('Upgrade','websocket');
    const result = await room.fetch('https://private.lake'+(home?'/paper':path), {
      method:home?'GET':request.method,
      headers, body
    });
    if (result.status === 101) return result;
    // On an auth outage, the closed gate is more useful than a blank tab.
    if (home && !result.ok) return next();
    const response = new Response(request.method==='HEAD'?null:result.body, result);
    const h = response.headers;
    h.set('Cache-Control','private, no-store, max-age=0');
    h.set('X-Robots-Tag','noindex, nofollow, noarchive');
    h.set('Referrer-Policy','no-referrer');
    h.set('X-Content-Type-Options','nosniff');
    if (home) {
      h.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self' "+(url.protocol==='https:'?'wss://':'ws://')+url.host+"; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
      h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    }
    if (path === '/api/enter') {
      const pass = h.get('X-Admission');
      h.delete('X-Admission');
      if (result.ok && /^[a-f0-9]{64}$/.test(pass || '')) {
        // No Domain, no JS access, no password or ticket in a link.
        h.set('Set-Cookie', ticket+'='+pass+'; HttpOnly; Path=/; Secure; SameSite=Strict');
      }
    }
    return response;
  } catch {
    return home ? next() : blocked(503);
  }
}
