// node --test tools/test_scholar.mjs
// Real worker.fetch + original signed sessions. The fixture owns its random
// secret and D1 adapter; only an in-memory SQLite database and fictional data.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash, createHmac, randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/src/worker.js';
import {fixture} from './universe_fixture.mjs';

const migration = readFileSync(new URL('../cloudflare/migrations/0045_scholar.sql', import.meta.url), 'utf8');
const item = (more = {}) => ({id: randomUUID(), kind: 'task', title: '虚构的展示作业', ...more});
const put = item => ({action: 'put', item});
const del = id => ({action: 'delete', id});
const restore = id => ({action: 'restore', id});
const packet = (baseVersion, ...changes) => ({baseVersion, opId: randomUUID(), changes});
const authorization = token => ({Authorization: 'Bearer ' + token});
const device = token => ({token});
const day = 86400000;

async function check(response, status = 200) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const result = await response.json();
  if (status >= 400) {
    assert.deepEqual(Object.keys(result), ['error']);
    assert.ok(typeof result.error === 'string' && result.error.length > 0);
  }
  return result;
}

function setup(t) {
  const {db, env, call} = fixture();
  t.after(() => db.close());
  assert.ok(db instanceof DatabaseSync);
  db.exec(migration);
  const send = (who, route, method = 'GET', body, extra = {}) =>
    call(who?.token ? null : who, 'scholar/' + route, method, body,
      who?.token ? {...extra, ...authorization(who.token)} : extra);
  const api = async (who, path, method, body, status) => check(await send(who, path, method, body), status);
  const board = (who = 'care', status) => api(who, 'board', 'GET', undefined, status);
  const save = (data, status, who = 'care') => api(who, 'changes', 'POST', data, status);
  const issue = (label = '虚构电脑', status) => api('care', 'devices', 'POST', {label}, status);
  const revoke = (id, status) => api('care', 'devices/revoke', 'POST', {id}, status);
  const counts = () => ({...db.prepare(
    'SELECT version, json_array_length(items) AS live, json_array_length(trash) AS removed,' +
    ' (SELECT count(*) FROM scholar_ops) AS receipts FROM scholar_board'
  ).get()});
  return {db, env, call, send, api, board, save, issue, revoke, counts};
}

// Place an actual second request between the first request's read and D1 batch.
// The DB adapter still executes all SQL statements, in order, in one transaction.
function beforeCommit(env, compete) {
  const batch = env.DB.batch;
  env.DB.batch = async statements => {
    env.DB.batch = batch;
    await compete();
    return batch(statements);
  };
}

test('migration only creates scholar storage, can be replayed over an existing board', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(migration);
  db.exec("UPDATE scholar_board SET version=2,updated_at=10,items='[{}]' WHERE id=1");
  db.exec(migration);
  assert.deepEqual(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all().map(r => r.name),
    ['scholar_board', 'scholar_devices', 'scholar_ops']);
  assert.deepEqual({...db.prepare('SELECT * FROM scholar_board').get()},
    {id: 1, version: 2, updated_at: 10, items: '[{}]', trash: '[]'});
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
});

test('main Worker dispatch, actual Care-only vs user generation, CORS, no role override', async t => {
  const {api, board, env, send, counts} = setup(t);
  const initial = {role: 'david', version: 0, updatedAt: 0, items: [], trash: []};
  assert.deepEqual(await board(), initial);
  assert.deepEqual(await api('user', 'board?role=care'), {...initial, role: 'lynn'});
  for (const who of [null, 'admin', 'david-words', 'guest', device('invalid'), device('lwplan_' + 'a'.repeat(43))]) {
    for (const [path, method] of [['board', 'GET'], ['changes', 'POST'], ['devices', 'GET'],
      ['devices', 'POST'], ['devices/revoke', 'POST']]) {
      await api(who, path + '?role=care', method, method === 'POST' ? {role: 'care'} : undefined, 401);
    }
  }
  // Negative checks with the actual fixture signer: stale generation or expired.
  for (const [role, generation, ttl] of [['user', 6, 60], ['care', 7, -1]]) {
    const claims = Buffer.from(JSON.stringify({role, generation, exp: Math.floor(Date.now()/1000) + ttl})).toString('base64url');
    const signature = createHmac('sha256', env.SESSION_SECRET).update(claims).digest('base64url');
    await board(device(claims + '.' + signature), 401);
  }
  for (const [path, method] of [['changes', 'POST'], ['devices', 'GET'], ['devices', 'POST'], ['devices/revoke', 'POST']]) {
    await api('user', path + '?role=care', method, method === 'POST' ? {role: 'care'} : undefined, 403);
  }
  await api('care', 'ranking', 'GET', undefined, 404);
  await api('care', 'board/', 'GET', undefined, 404);
  await api('care', 'board', 'POST', {}, 405);
  await api('care', 'changes', 'GET', undefined, 405);
  await api('care', 'devices/revoke', 'GET', undefined, 405);
  const preflight = await send(null, 'changes', 'OPTIONS', undefined, {Origin: 'http://127.0.0.1:7766'});
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'http://127.0.0.1:7766');
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Authorization/);
  const other = await send('care', 'board', 'GET', undefined, {Origin: 'https://elsewhere.invalid'});
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), env.ALLOWED_ORIGIN);
  assert.equal(other.headers.get('Vary'), 'Origin');
  assert.deepEqual(counts(), {version: 0, live: 0, removed: 0, receipts: 0});
});

test('full replacements, lossless trash, Lynn read-only, restored data survives migration replay', async t => {
  const {db, save, board, counts} = setup(t);
  const first = item({kind: 'university', title: '虚构试验大学', notes: '保留换行\n第二行', score: '9', target: '10',
    schoolId: 'demo-id', qsSlug: 'sample-university', csrName: 'Sample', major: 'CS', country: '示例',
    csRank: '1', csPeriod: '2020–2025', url: 'https://example.invalid/info', result: '虚构成果',
    date: '2028-02-29', start: '00:00', end: '23:59', location: '示例教室', progress: 100, status: 'done'});
  const another = item({notes: 'replace this field'});
  const one = await save(packet(0, put(first), put(another)));
  assert.ok(Number.isSafeInteger(one.updatedAt) && one.updatedAt > 0);
  assert.deepEqual(one.items, [first, another]);
  const replacement = item({id: another.id, kind: 'exam', score: 'A', target: 'A+'});
  const two = await save(packet(1, put(replacement), del(first.id)));
  assert.deepEqual(two.items, [replacement]);
  assert.deepEqual(two.trash, [first]);
  assert.deepEqual(await board('user'), {...two, role: 'lynn', trash: []});
  await save(packet(2, restore(first.id)), 403, 'user');
  await save(packet(2, put(first)), 409);
  await save(packet(2, put(item()), del(randomUUID())), 409);
  assert.deepEqual(await board(), two);
  const restoreRequest = packet(2, restore(first.id));
  const three = await save(restoreRequest);
  assert.deepEqual(three.items, [replacement, first]);
  assert.deepEqual(three.trash, []);
  db.exec(migration);
  assert.deepEqual(await save(restoreRequest), three);
  assert.deepEqual(await board('user'), {...three, role: 'lynn'});
  assert.deepEqual(counts(), {version: 3, live: 2, removed: 0, receipts: 3});
  for (const name of ['sync_state', 'universe_items', 'david_word_progress', 'room_photos'])
    assert.equal(db.prepare('SELECT count(*) n FROM ' + name).get().n, 0);
});

test('strict field, date, course, privacy and size validation is all-or-nothing', async t => {
  const {save, counts} = setup(t);
  const valid = item();
  const course = {kind: 'course', date: '2027-01-15', start: '09:00', end: '10:30'};
  const bad = [
    {id: 'invalid'}, {id: 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA'}, {kind: 'rank'}, {title: '  '},
    {title: '字'.repeat(161)}, {notes: '字'.repeat(4001)}, {location: '1'.repeat(161)},
    {score: 60}, {target: 'x'.repeat(61)}, {status: 'closed'}, {progress: '1'}, {progress: 0.5},
    {progress: -1}, {progress: 101}, {result: 'x'.repeat(401)}, {country: 'x'.repeat(101)},
    {schoolId: 'x'.repeat(261)}, {csrName: 'x'.repeat(261)}, {qsSlug: 'x'.repeat(261)},
    {major: 'x'.repeat(161)}, {url: 'https://example.invalid/' + 'x'.repeat(600)},
    {date: '2027-02-29'}, {date: '2026-13-01'}, {date: null}, {start: '24:00'}, {end: '9:00'},
    {start: '09:00'}, {end: '10:10'}, {date: '2027-01-02', end: '10:10'},
    {date:'2027-01-14',start:'13:00',end:'12:00'}, {date:'2027-01-15',start:'16:00',end:'16:00'},
    {...course, date: ''}, {...course, start: ''}, {...course, end: '09:00'}, {...course, end: '08:59'},
    {role: 'care'}, {token: 'redacted'}, {qsRank: 1}, {rank: '1'}, {['__proto__']: {kind: 'exam'}},
    {url: 'http://example.invalid'}, {url: 'javascript:void(0)'}, {url: 'https://reader:pw@example.invalid'},
    {url: 'https://example.invalid/?%74oken=private'}, {notes: 'Bearer not-a-real-session'},
    {notes: 'lwplan_' + 'a'.repeat(43)}, {title: '\u0000'}, {notes: {text: 'not plain text'}}
  ];
  for (const value of bad) await save(packet(0, put(valid), put(item(value))), 400);
  const request = packet(0, put(valid));
  for (const data of [null, [], {...request, role: 'care'}, {...request, baseVersion: -1},
    {...request, baseVersion: 1.5}, {...request, opId: 'not a uuid'}, packet(0), packet(0, null),
    packet(0, {...del(valid.id), force: true}), packet(0, {...put(valid), id: valid.id}),
    packet(0, {action: 'purge', id: valid.id}), packet(0, ...Array(801).fill(put(valid)))])
    await save(data, 400);
  assert.deepEqual(counts(), {version: 0, live: 0, removed: 0, receipts: 0});
  const kinds = ['task', 'project', 'competition', 'enrichment', 'exam', 'university'];
  const items = kinds.map(kind => item({kind, progress: '', status: '', date: '', start: '', end: '', url: ''}));
  items.push(item({...course, title: '😀'.repeat(160), notes: '文'.repeat(4000), status: 'doing', progress: 0}));
  assert.deepEqual((await save(packet(0, ...items.map(put)))).items, items);
});

test('manual CSRankings requires two text fields; en dash and hyphen are preserved, no QS ranking', async t => {
  const {save, board} = setup(t);
  const university = (csRank, csPeriod) => item({kind: 'university', csRank, csPeriod});
  for (const pair of [['1'], [undefined, '2020–2024'], ['', '2020–2024'], ['0','2020-2024'],
    ['01','2020-2024'], ['100000','2020-2024'], [1,'2020-2024'], ['2.5','2020-2024'],
    ['1', 2024], ['1','2020—2024'], ['1','2020–24'], ['1', ''], [null,''],
    ['3','2024-2020'], ['3','2026–2024'], ['8','0000–2001']])
    await save(packet(0, put(university(...pair))), 400);
  const values = [university('1','2020–2024'), university('99999','2021-2026'), university('7','2024–2024'), university('', '')];
  await save(packet(0, ...values.map(put)));
  assert.deepEqual((await board()).items, values);
});

test('manual major rank and year require a named major; ties, bands and open ranks round-trip', async t => {
  const {save, board, counts} = setup(t);
  const university = (majorRank, majorYear, major = '示例专业') =>
    item({kind: 'university', major, majorRank, majorYear});
  for (const fields of [['12'], ['', '2026'], ['=12', '2026', ' '], ['51-100', '2026', ''],
    [12, '2026'], ['12', 2026], ['12', '26'], ['12', '202x'], ['12', null], ['=0', '2026'],
    ['0', '2026'], ['100000', '2026'], ['=100000', '2026'], ['0-10', '2026'], ['12-11', '2026'],
    ['12-12', '2026'], ['9-100000', '2026'], ['100000+', '2026'], ['=15+', '2026'], ['#12', '2026']])
    await save(packet(0, put(university(...fields))), 400);
  await save(packet(0, put(item({kind: 'university', majorRank: '1', majorYear: '2026'}))), 400);
  assert.deepEqual(counts(), {version: 0, live: 0, removed: 0, receipts: 0});
  const entries = ['1', '99999', '=12', '51-100', '1501+', '10000-99999'].map(rank => university(rank, '2026'));
  entries.push(university('', '', ''), {...university('12', '2026'), csRank: '33', csPeriod: '2020-2026'});
  const saved = await save(packet(0, ...entries.map(put)));
  assert.deepEqual(saved.items, entries);
  assert.deepEqual((await board('user')).items, entries);
  const {id} = entries.at(-1);
  assert.deepEqual((await save(packet(1, del(id)))).trash, [entries.at(-1)]);
  assert.deepEqual((await save(packet(2, restore(id)))).items, entries);
});

test('web vs paired computer race: exactly one winner, identical retries, opId collision and lost ACK', async t => {
  const {env, counts, issue, save, board} = setup(t);
  const computer = device((await issue()).token);
  const a = item(), b = item(), first = packet(0, put(a)), second = packet(0, put(b));
  let won;
  beforeCommit(env, async () => { won = await save(second, 200, computer); });
  await save(first, 409);
  assert.deepEqual(won.items, [b]);
  assert.deepEqual(await board(), won);
  await save(first, 409);
  await save({...first, opId: second.opId}, 409);
  await save({...second, baseVersion: 1}, 409);
  const again = {...second, changes: [put({title: b.title, kind: b.kind, id: b.id})]};
  assert.deepEqual(await save(again), won);
  const same = packet(1, put(a));
  beforeCommit(env, async () => { won = await save(same, 200, computer); });
  const copy = await save(same);
  assert.deepEqual(copy, won);
  assert.deepEqual(await save(second), copy);
  const late = packet(2, del(a.id)), batch = env.DB.batch;
  env.DB.batch = statements => {
    env.DB.batch = batch;
    batch(statements);
    throw new Error('fictional response loss');
  };
  await save(late, 503);
  const recovered = await save(late, 200, computer);
  assert.deepEqual(recovered.trash, [a]);
  assert.deepEqual(await board(), recovered);
  assert.deepEqual(counts(), {version: 3, live: 1, removed: 1, receipts: 3});
});

test('an aborted SQLite write leaves neither a receipt nor a partial board; same op is retryable', async t => {
  const {db, counts, save} = setup(t);
  db.exec("CREATE TEMP TRIGGER abort_scholar BEFORE UPDATE ON scholar_board BEGIN SELECT RAISE(ABORT,'fixture failure'); END");
  const p = packet(0, put(item()));
  const error = await save(p, 503);
  assert.ok(!error.error.includes('fixture failure'));
  assert.deepEqual(counts(), {version: 0, live: 0, removed: 0, receipts: 0});
  db.exec('DROP TRIGGER temp.abort_scholar');
  assert.equal((await save(p)).version, 1);
  assert.deepEqual(counts(), {version: 1, live: 1, removed: 0, receipts: 1});
});

test('pair token is shown once, hashed, scoped, never echoed, and invalidated before a racing commit', async t => {
  const {db, env, call, issue, revoke, api, board, save, counts} = setup(t);
  await issue(' ', 400);
  await issue('a'.repeat(81), 400);
  await api('care', 'devices', 'POST', {label: '虚构', role: 'care'}, 400);
  const key = await issue('  演示电脑  '), computer = device(key.token);
  assert.deepEqual(Object.keys(key).sort(), ['expiresAt','id','token']);
  assert.ok(/^lwplan_[\w-]{43}$/.test(key.token));
  const row = db.prepare('SELECT * FROM scholar_devices WHERE id=?').get(key.id);
  assert.ok(row.token_hash === createHash('sha256').update(key.token).digest('hex'));
  assert.ok(!JSON.stringify(row).includes(key.token));
  assert.equal(key.expiresAt - row.created_at, 90 * day);
  assert.deepEqual(await api('care', 'devices'), {devices: [
    {id: key.id, label: '演示电脑', createdAt: row.created_at, expiresAt: key.expiresAt}
  ]});
  await board(device(key.token.slice(0, -1) + (key.token.endsWith('x') ? 'y' : 'x')), 401);
  await api(computer, 'devices', 'GET', undefined, 403);
  await api(computer, 'devices', 'POST', {label: '另一台'}, 403);
  await api(computer, 'devices/revoke', 'POST', {id: key.id}, 403);
  for (const route of ['state', 'care/math-progress', 'care/overview']) {
    const response = await call(null, route, 'GET', undefined, authorization(key.token));
    assert.equal(response.status, 401);
  }
  const saved = await save(packet(0, put(item())), 200, computer);
  assert.deepEqual(await board(), saved);
  assert.deepEqual(await board(computer), saved);
  const blocked = await save(packet(1, put(item({notes: key.token}))), 400, computer);
  assert.ok(!JSON.stringify(blocked).includes(key.token));
  let revoked;
  beforeCommit(env, async () => { revoked = await revoke(key.id); });
  await save(packet(1, put(item())), 401, computer);
  assert.deepEqual(revoked, {ok: true});
  assert.deepEqual(await revoke(key.id), {ok: true});
  await board(computer, 401);
  await save(packet(1, put(item())), 401, computer);
  assert.deepEqual(await api('care', 'devices'), {devices: []});
  assert.deepEqual(counts(), {version: 1, live: 1, removed: 0, receipts: 1});
});

test('device expiry is enforced by the database at execution, not just the bound request clock', async t => {
  // A deliberately lagging worker clock keeps the ordering deterministic even on a busy host.
  const now = Date.now();
  t.mock.timers.enable({apis:['Date'],now:now-day});
  const {db,env,issue,save,board,counts}=setup(t);
  const key=await issue();
  const computer=device(key.token);
  assert.equal((await board(computer)).role,'david');
  let batchReached=false;
  beforeCommit(env,() => {
    batchReached=true;
    const changed=db.prepare('UPDATE scholar_devices SET expires_at=? WHERE id=?').run(now-60000,key.id);
    assert.equal(changed.changes,1);
  });
  await save(packet(0,put(item())),401,computer);
  assert.equal(batchReached,true);
  await board(computer,401);
  assert.deepEqual(counts(),{version:0,live:0,removed:0,receipts:0});
});

test('active device cap is atomic, rolling limit includes revoked devices, expiry is exclusive', async t => {
  t.mock.timers.enable({apis: ['Date'], now: Date.UTC(2027, 0, 1)});
  const {send, issue, revoke, api, board, save} = setup(t);
  const responses = await Promise.all(Array.from({length: 12}, (_, i) =>
    send('care', 'devices', 'POST', {label: '虚构 ' + i})));
  assert.equal(responses.filter(r => r.status === 200).length, 8);
  assert.equal(responses.filter(r => r.status === 429).length, 4);
  const list = (await api('care', 'devices')).devices;
  assert.equal(list.length, 8);
  for (const entry of list) await revoke(entry.id);
  for (let i = 0; i < 8; i++) await revoke((await issue()).id);
  await issue('超额', 429);
  t.mock.timers.tick(day);
  const computer = device((await issue()).token);
  t.mock.timers.tick(90 * day - 1);
  assert.equal((await board(computer)).role, 'david');
  t.mock.timers.tick(1);
  await board(computer, 401);
  await save(packet(0, put(item())), 401, computer);
  assert.deepEqual(await api('care', 'devices'), {devices: []});
});

test('body byte limits work without trustworthy Content-Length and across split UTF-8 chunks', async t => {
  const {env, issue, send, counts} = setup(t);
  await check(await send('care', 'changes', 'POST', {}, {'Content-Length': '1900001'}), 413);
  await check(await send('care', 'devices', 'POST', {label: '字'.repeat(1400)}), 413);
  await check(await send('care', 'changes', 'POST', new Uint8Array([123, 255, 125])), 400);
  const headers = authorization((await issue()).token);
  const stream = chunks => worker.fetch(new Request('http://localhost/scholar/changes', {
    method: 'POST', headers, duplex: 'half', body: new ReadableStream({
      start(controller) { for (const c of chunks) controller.enqueue(c); controller.close(); }
    })
  }), env);
  await check(await stream([new Uint8Array(950000), new Uint8Array(950001)]), 413);
  assert.deepEqual(counts(), {version: 0, live: 0, removed: 0, receipts: 0});
  const entry = item(), bytes = new TextEncoder().encode(JSON.stringify(packet(0, put(entry))));
  const cut = bytes.findIndex(x => x >= 128) + 1;
  assert.ok(cut > 0);
  const result = await check(await stream([bytes.slice(0, cut), bytes.slice(cut)]));
  assert.deepEqual(result.items, [entry]);
});

test('800-course imports, board cap counts recoverable entries; delete and restore still work at capacity', async t => {
  const {save, board, counts} = setup(t);
  let id;
  for (let n = 0; n < 5; n++) {
    const courses = Array.from({length: 800}, (_, i) => item({kind: 'course', title: '虚构课程 ' + (800*n + i),
      date: '2027-03-01', start: '08:20', end: '09:05', location: 'A101 教室', status: 'todo'}));
    const result = await save(packet(n, ...courses.map(put)));
    assert.deepEqual(result.items.slice(-800), courses);
    if (n === 0) id = courses[0].id;
  }
  assert.equal((await board('user')).items.length, 4000);
  await save(packet(5, put(item())), 413);
  await save(packet(5, del(id)));
  await save(packet(6, put(item())), 413);
  await save(packet(6, restore(id)));
  assert.deepEqual(counts(), {version: 7, live: 4000, removed: 0, receipts: 7});
});

test('UTF-8 board byte cap preserves the original snapshot, including trash', async t => {
  const {save, counts, board} = setup(t);
  const many = () => Array.from({length: 100}, () => put(item({notes: '字'.repeat(3700)})));
  const first = many();
  await save(packet(0, ...first));
  const before = await save(packet(1, ...first.map(c => del(c.item.id))));
  await save(packet(2, ...many()), 413);
  assert.deepEqual(await board(), before);
  assert.deepEqual(counts(), {version: 2, live: 0, removed: 100, receipts: 2});
});
