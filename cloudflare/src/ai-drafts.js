// A write-only ingestion credential and a separate owner-only inbox.
const tokenFormat = /^[a-f0-9]{64}$/;
const requestIdFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const kinds = new Set(['mood', 'letter', 'note']);
const bodyLimit = 32768;
const retention = 7 * 86400000;
const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex', ...extra}
});

async function readDraft(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return [415, 'expected_json'];
  if (!request.body) return [400, 'invalid_draft'];
  const reader = request.body.getReader(), wire = new Uint8Array(bodyLimit);
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > bodyLimit) {
        await reader.cancel().catch(() => {});
        return [413, 'draft_too_large'];
      }
      wire.set(value, size);
      size += value.byteLength;
    }
    const draft = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(wire.subarray(0,size)));
    if (!draft || Object.keys(draft).sort().join(',') !== 'kind,requestId,text' ||
        typeof draft.requestId !== 'string' || !requestIdFormat.test(draft.requestId) || !kinds.has(draft.kind) ||
        typeof draft.text !== 'string' || !draft.text.trim() ||
        [...draft.text].length > 3000 || /[\x00]/.test(draft.text)) return [400,'invalid_draft'];
    return [200,draft];
  } catch { return [400,'invalid_draft']; }
  finally { reader.releaseLock(); }
}

export async function ingestDraft(request, env, url, bearer, equal, now = Date.now()) {
  if (!tokenFormat.test(env.AI_DRAFT_TOKEN || '') ||
      [env.AI_READ_TOKEN, env.AI_CONTENT_TOKEN, env.SESSION_SECRET].includes(env.AI_DRAFT_TOKEN)) return reply({error:'not_found'},404);
  const key = bearer(request);
  if (!tokenFormat.test(key) || !equal(key, env.AI_DRAFT_TOKEN)) {
    return reply({error:'unauthorized'},401,{'WWW-Authenticate':'Bearer realm="lynn-ai-drafts"'});
  }
  if (request.method !== 'POST') return reply({error:'method_not_allowed'},405,{'Allow':'POST'});
  if (url.search) return reply({error:'unexpected_query'},400);
  const [status,draft] = await readDraft(request);
  if (status !== 200) return reply({error:draft},status);
  const {requestId,kind,text} = draft;
  const since = now - retention;
  const [,insert,select] = await env.DB.batch([
    env.DB.prepare('DELETE FROM david_ai_drafts WHERE created_at <= ?').bind(since),
    env.DB.prepare(`INSERT INTO david_ai_drafts (id, kind, text, created_at)
      SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM david_ai_drafts) < 100
      ON CONFLICT(id) DO NOTHING RETURNING id`).bind(requestId,kind,text,now),
    env.DB.prepare('SELECT id,kind,text,created_at FROM david_ai_drafts WHERE id=?').bind(requestId)
  ]);
  const row = select.results?.[0];
  if (!row) return reply({error:'inbox_full'},429);
  if (row.kind !== kind || row.text !== text) return reply({error:'request_id_conflict'},409);
  return reply({id:row.id,kind:row.kind,status:'draft',createdAt:row.created_at},insert.results?.length ? 201 : 200);
}

export async function draftInbox(request, env, url, ownerAuthorized, json, now = Date.now()) {
  if (!await ownerAuthorized(request,env)) return json(request,env,{error:'请先登录关心面板。'},401);
  if (request.method !== 'GET') return json(request,env,{error:'method_not_allowed'},405);
  if (url.search) return json(request,env,{error:'unexpected_query'},400);
  const {results} = await env.DB.prepare(`SELECT id,kind,text,created_at AS createdAt
    FROM david_ai_drafts WHERE created_at > ? ORDER BY created_at DESC,id DESC LIMIT 100`).bind(now-retention).all();
  return json(request,env,{drafts:results ?? []});
}
