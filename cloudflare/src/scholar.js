// One shared planning board: Care and its paired computers edit; Lynn only reads.
// All requests use the main Worker's JSON/CORS wrapper. No client-supplied role.
import {advice, adviceRoutes} from './scholar-advice.js';
const routes = new Map([
  ...adviceRoutes,
  ['/scholar/board', ['GET']],
  ['/scholar/changes', ['POST']],
  ['/scholar/devices', ['GET', 'POST']],
  ['/scholar/devices/revoke', ['POST']]
]);
const day = 86400000;
const encoder = new TextEncoder();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const kinds = new Set(['task', 'project', 'competition', 'enrichment', 'exam', 'university', 'course']);
const textLimits = {
  title: 160, notes: 4000, location: 160, score: 60, target: 60, result: 400,
  schoolId: 260, qsSlug: 260, csrName: 260, major: 160, country: 100, url: 600,
  csRank: 5, csPeriod: 9, majorRank: 11, majorYear: 4
};
const itemKeys = new Set(['id', 'kind', 'date', 'start', 'end', 'progress', 'status', ...Object.keys(textLimits)]);
const conflict = '规划已变化，请先刷新、比较两边的内容，再决定如何保存。';
const expired = '规划配对已失效，请从关心面板重新配对。';

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireThat(ok, message, status = 400) {
  if (!ok) throw new Problem(status, message);
}
function only(obj, allowed) {
  requireThat(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k => allowed.has(k)), '格式不正确或含有不支持的字段。');
}
const validId = id => typeof id === 'string' && uuid.test(id);

async function readBody(request, maxBytes) {
  const large = '单次提交过大，请分批提交。';
  requireThat(!(Number(request.headers.get('Content-Length')) > maxBytes), large, 413);
  const reader = request.body?.getReader();
  requireThat(reader, '请填写要提交的内容。');
  const utf8 = new TextDecoder('utf-8', {fatal: true});
  let size = 0, text = '';
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Problem(413, large);
      }
      text += utf8.decode(value, {stream: true});
    }
    return JSON.parse(text + utf8.decode());
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw new Problem(400, '请提交完整的 UTF-8 JSON 内容。');
  }
}

function checkText(value, limit, name) {
  requireThat(typeof value === 'string' && value.length <= 2 * limit &&
    [...value].length <= limit && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(value),
    name + ' 请填写不超过 ' + limit + ' 字的文本。');
  // Keep pairing keys, signed sessions and credential-bearing links out of shared text.
  requireThat(!/lwplan_|eyJ[\w-]{12,}\.[\w-]{32,}|\bBearer\s+\S+|[?&#](?:access_token|refresh_token|token|auth|key|api[_-]?key|password|secret|sig|signature|x-amz-signature)=/i.test(value),
    '请移除内容中的登录凭据或私有令牌。');
}

function checkUrl(value) {
  let url;
  try { url = new URL(value); } catch { /* invalid below */ }
  requireThat(/^https:\/\/[^/\s]/i.test(value) && !/[\s\\]/.test(value) &&
    url?.protocol === 'https:' && url.hostname && !url.username && !url.password,
    '院校链接请使用不含账号或密码的完整 https 地址。');
  try { checkText(decodeURIComponent(value), 600, 'url'); }
  catch { throw new Problem(400, '院校链接格式错误或含有私有令牌。'); }
}

function checkItem(item) {
  only(item, itemKeys);
  requireThat(validId(item.id) && kinds.has(item.kind), '请检查条目标识和类型。');
  for (const [key, limit] of Object.entries(textLimits)) {
    if (Object.hasOwn(item, key)) checkText(item[key], limit, key);
  }
  requireThat(item.title?.trim(), '请填写标题。');
  if (item.url) checkUrl(item.url);
  // This manually checked CSRankings pair is distinct from any live QS data.
  const {csRank = '', csPeriod = ''} = item;
  requireThat((csRank === '' && csPeriod === '') ||
    (/^[1-9]\d{0,4}$/.test(csRank) && /^(?!0000)\d{4}[-–]\d{4}$/.test(csPeriod) &&
      Number(csPeriod.slice(0,4)) <= Number(csPeriod.slice(5))),
    '请同时填写 CSRankings 名次（1–99999）和统计区间（YYYY–YYYY，起年不晚于止年），或同时留空。');
  const {majorRank = '', majorYear = ''} = item;
  if (majorRank !== '' || majorYear !== '') {
    const band = /^([1-9]\d{0,4})-([1-9]\d{0,4})$/.exec(majorRank);
    const valid = /^(?:=?[1-9]\d{0,4}|[1-9]\d{0,4}\+)$/.test(majorRank) ||
      (band && Number(band[1]) < Number(band[2]));
    requireThat(item.major?.trim() && valid && /^\d{4}$/.test(majorYear),
      '专业排名请同时填写专业名、名次（如 12、=12、51-100 或 1501+）和四位年份。');
  }
  const {date = '', start = '', end = '', progress = '', status = ''} = item;
  if (date !== '') {
    requireThat(typeof date === 'string' && /^(?!0000)\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date,
      '请填写有效日期，格式为 YYYY-MM-DD。');
  }
  for (const time of [start, end]) {
    requireThat(typeof time === 'string' && (time === '' || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)),
      '时间格式应为 HH:mm。');
  }
  requireThat(!start || date, '填写开始时间时，请同时选择日期。');
  requireThat(!end || (start && start < end), '结束时间须晚于同一天的开始时间。');
  requireThat(item.kind !== 'course' || (date && start && end && start < end),
    '课程须有日期和起止时间，结束应晚于开始。');
  requireThat(progress === '' || (Number.isInteger(progress) && progress >= 0 && progress <= 100),
    '进度须为 0 到 100 的整数。');
  requireThat(['', 'todo', 'doing', 'done'].includes(status), '请检查完成状态。');
  // Stable ordering makes a retry independent of JSON object property order.
  return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]));
}

function packet(input) {
  only(input, new Set(['baseVersion', 'opId', 'changes']));
  const {baseVersion, opId, changes} = input;
  requireThat(Number.isSafeInteger(baseVersion) && baseVersion >= 0, '请先读取规划版本。');
  requireThat(validId(opId) && opId[14] === '4', '每次提交需要一个新的 UUID v4 操作标识。');
  requireThat(Array.isArray(changes) && changes.length && changes.length <= 800, '每次请提交 1 到 800 条变更。');
  const checked = changes.map(change => {
    if (change?.action === 'put') {
      only(change, new Set(['action', 'item']));
      return {action: 'put', item: checkItem(change.item)};
    }
    only(change, new Set(['action', 'id']));
    requireThat(['delete', 'restore'].includes(change.action) && validId(change.id), '请检查操作类型或条目标识。');
    return {action: change.action, id: change.id};
  });
  return {baseVersion, opId, changes: checked};
}

async function digest(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

// The entry point's scholarOwner verifies the signed Care-only web session.
// A queued request might already be past its deadline at SQL execution.
const dbMillis = "CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER)";
const activeDevice = 'SELECT 1 FROM scholar_devices WHERE token_hash=? AND revoked_at IS NULL ' +
  'AND expires_at>max(?,' + dbMillis + ')';
async function identity(request, env, scholarOwner, userAuthorized) {
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  requireThat(token, '请先登录或配对。', 401);
  if (token.startsWith('lwplan_')) {
    requireThat(/^lwplan_[\w-]{43}$/.test(token), expired, 401);
    const hash = await digest(token);
    requireThat(await env.DB.prepare(activeDevice).bind(hash, Date.now()).first(), expired, 401);
    return {role: 'david', hash};
  }
  if (await scholarOwner(request, env)) return {role: 'david', hash: ''};
  if (await userAuthorized(request, env)) return {role: 'lynn', hash: ''};
  throw new Problem(401, '请重新登录小词窝或关心面板。');
}

async function devices(request, db, path) {
  if (request.method === 'GET') {
    const {results} = await db.prepare(
      'SELECT id,label,created_at AS createdAt,expires_at AS expiresAt FROM scholar_devices ' +
      'WHERE revoked_at IS NULL AND expires_at>? ORDER BY created_at DESC,id'
    ).bind(Date.now()).all();
    return {devices: results};
  }
  const data = await readBody(request, 4096);
  if (path === '/scholar/devices/revoke') {
    only(data, new Set(['id']));
    requireThat(validId(data.id), '请指定要撤销的设备。');
    const result = await db.prepare(
      'UPDATE scholar_devices SET revoked_at=coalesce(revoked_at,?) WHERE id=?'
    ).bind(Date.now(), data.id).run();
    requireThat(result.meta.changes, '未找到该设备。', 404);
    return {ok: true};
  }
  only(data, new Set(['label']));
  checkText(data.label, 80, '设备名称');
  const label = data.label.trim();
  requireThat(label && !/[\r\n\t]/.test(label), '请填写单行设备名称。');
  const id = crypto.randomUUID();
  const random = crypto.getRandomValues(new Uint8Array(32));
  const token = 'lwplan_' + btoa(String.fromCharCode(...random)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hash = await digest(token);
  const now = Date.now(), expiresAt = now + 90 * day;
  // Both limits participate in the insert, including concurrent pair requests.
  const row = await db.prepare(
    'INSERT INTO scholar_devices(id,label,token_hash,created_at,expires_at) SELECT ?,?,?,?,? ' +
    'WHERE (SELECT count(*) FROM scholar_devices WHERE revoked_at IS NULL AND expires_at>?) < 8 ' +
    'AND (SELECT count(*) FROM scholar_devices WHERE created_at>?) < 16'
  ).bind(id, label, hash, now, expiresAt, now, now - day).run();
  requireThat(row.meta.changes, '最多同时配对 8 台，24 小时内最多签发 16 次。请撤销旧设备或稍后再试。', 429);
  return {id, token, expiresAt};
}

// Recheck the device inside the actual read/write, not just before a slow upload.
const access = "(?='' OR EXISTS (" + activeDevice + '))';
async function load(db, {role, hash}, opId = '') {
  const row = await db.prepare(
    "SELECT version,updated_at,items,CASE WHEN ?=1 THEN trash ELSE '[]' END AS trash," +
    '(SELECT request_hash FROM scholar_ops WHERE op_id=?) AS receipt FROM scholar_board WHERE id=1 AND ' + access
  ).bind(role === 'david' ? 1 : 0, opId, hash, hash, Date.now()).first();
  if (!row && hash) throw new Problem(401, expired);
  requireThat(row, '规划存储尚未就绪。', 503);
  return {
    receipt: row.receipt,
    board: {role, version: row.version, updatedAt: row.updated_at, items: JSON.parse(row.items), trash: JSON.parse(row.trash)}
  };
}

function apply(board, changes) {
  const items = new Map(board.items.map(item => [item.id, item]));
  const trash = new Map(board.trash.map(item => [item.id, item]));
  for (const {action, item, id} of changes) {
    if (action === 'put') {
      requireThat(!trash.has(item.id), '这项规划在回收站中，请先恢复再修改。', 409);
      items.set(item.id, item);
    } else {
      const [from, to] = action === 'delete' ? [items, trash] : [trash, items];
      requireThat(from.has(id) && !to.has(id), conflict, 409);
      to.set(id, from.get(id));
      from.delete(id);
    }
  }
  requireThat(items.size + trash.size <= 4000, '规划和回收站合计最多 4000 项，请减少新增项目。', 413);
  const next = {role: 'david', version: board.version + 1, updatedAt: Date.now(),
    items: [...items.values()], trash: [...trash.values()]};
  const live = JSON.stringify(next.items), removed = JSON.stringify(next.trash);
  // Reserve the separator that moves between the arrays when one becomes empty.
  const bytes = encoder.encode(live).length + encoder.encode(removed).length + (items.size && trash.size ? 1 : 0);
  requireThat(bytes <= 1800000, '规划和回收站的总容量已满，请缩短内容后重试。', 413);
  return {next, live, removed};
}

async function save(db, actor, {baseVersion, opId, changes}) {
  const fingerprint = await digest(JSON.stringify({baseVersion, changes}));
  const current = await load(db, actor, opId);
  if (current.receipt) {
    requireThat(current.receipt === fingerprint, '该操作标识已用于其他内容，请刷新比较后再提交。', 409);
    return current.board;
  }
  requireThat(current.board.version === baseVersion, conflict, 409);
  const {next, live, removed} = apply(current.board, changes);
  const {hash} = actor;
  // D1 batch is one transaction. Only the winning baseVersion can claim a
  // receipt, and only its matching receipt can advance this exact version.
  const [, write] = await db.batch([
    db.prepare(
      'INSERT INTO scholar_ops(op_id,version,request_hash) SELECT ?,version+1,? FROM scholar_board ' +
      'WHERE id=1 AND version=? AND ' + access + ' ON CONFLICT(op_id) DO NOTHING'
    ).bind(opId, fingerprint, baseVersion, hash, hash, Date.now()),
    db.prepare(
      'UPDATE scholar_board SET version=version+1,updated_at=?,items=?,trash=? ' +
      'WHERE id=1 AND version=? AND EXISTS ' +
      '(SELECT 1 FROM scholar_ops WHERE op_id=? AND version=? AND request_hash=?)'
    ).bind(next.updatedAt, live, removed, baseVersion, opId, next.version, fingerprint)
  ]);
  if (write.meta.changes === 1) return next;
  const winner = await load(db, actor, opId);
  requireThat(winner.receipt === fingerprint, conflict, 409);
  return winner.board;
}

export async function scholar(request, env, url, scholarOwner, userAuthorized, json) {
  const reply = (data, status = 200) => json(request, env, data, status);
  try {
    const path = url.pathname, methods = routes.get(path);
    requireThat(methods, '接口不存在。', 404);
    requireThat(methods.includes(request.method), '操作不支持。', 405);
    const actor = await identity(request, env, scholarOwner, userAuthorized);
    if (path === '/scholar/board') return reply((await load(env.DB, actor)).board);
    requireThat(actor.role === 'david', 'Lynn 可以查看规划，编辑需使用 David 的关心面板。', 403);
    if (adviceRoutes.some(([route]) => path === route)) {
      return reply(await advice(request, env, actor, path, {
        validId, requireThat, only, checkText, checkItem, readBody, load, apply, digest, access, dbMillis
      }));
    }
    if (path === '/scholar/changes') {
      const data = packet(await readBody(request, 1900000));
      return reply(await save(env.DB, actor, data));
    }
    requireThat(!actor.hash, '请在关心面板中管理配对设备。', 403);
    return reply(await devices(request, env.DB, path));
  } catch (error) {
    // Never forward D1/binding errors (or tokens and input) to the client or logs.
    if (error instanceof Problem) return reply({error: error.message}, error.status);
    return reply({error: '规划暂时无法同步，请保留本地修改，稍后用同一操作重试。'}, 503);
  }
}
