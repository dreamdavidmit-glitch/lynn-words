// node --test tools/test_scholar_discovery.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { discover } from '../scholar/discovery.js';

function freeze(object) {
  if (object && typeof object === 'object' && !Object.isFrozen(object)) {
    Object.values(object).forEach(freeze);
    Object.freeze(object);
  }
  return object;
}
const load = name => freeze(JSON.parse(readFileSync(
  new URL('../scholar/' + name + '.json', import.meta.url), 'utf8'
)));
const schools = load('schools'), world = load('world'), cs = load('csrankings');
const day = '2027-01-01';
const ids = picks => picks.map(p => p.school.id);
const bare = school => school.id.split('/').at(-1);
const byAlias = alias => schools.find(s => s.aliases.includes(alias));
const goal = (school, major) => ({kind:'university', schoolId:school.id, major});
const sample = freeze([
  {id:'a', name:'Meadow University', country:'加拿大', zh:'草甸大学'},
  {id:'b', name:'Lake Institute of Technology', country:'加拿大', zh:'湖畔理工学院'},
  {id:'c', name:'Meadow School of Music', country:'加拿大', zh:'草甸音乐学院'},
  {id:'d', name:'Pine College of Engineering', country:'英国', zh:'松林工程学院'},
  {id:'e', name:'Bay University', country:'英国', zh:'海湾大学'}
]);

test('实际目录：冷启动、纯函数、原引用及问题/待办契约', t => {
  assert.ok(schools.length > 100);
  for (const [target,method] of [[globalThis,'fetch'], [Date,'now'], [Math,'random']]) {
    t.mock.method(target, method, () => assert.fail(method + ' outside pure contract'));
  }
  const options = freeze({day, world, cs});
  const picks = discover(schools, freeze([]), options);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map(p => p.school.country)).size, 3);
  assert.deepEqual(picks, discover([...schools].reverse(), [], options));
  assert.deepEqual(discover(schools, []), discover(schools, [], {}));
  for (const p of picks) {
    assert.ok(schools.includes(p.school));
    assert.deepEqual(Object.keys(p).sort(), ['notes','question','reason','school','taskTitle']);
    assert.match(p.reason, /^[^。]+。(?:[^。]+。)?$/);
    assert.match(p.question, /愿意.*约\s*30\s*分钟.*吗？$/);
    assert.ok(p.question.includes(p.school.zh));
    assert.match(p.taskTitle, /^探索.{2,40}$/);
    assert.match(p.notes, /官网.*20 分钟.*链接.*待核实/);
  }
});

test('逐日轮换：每校都能成为首选，小池和完整目录均覆盖', () => {
  for (const n of [2, 3, 6, 10, 15, schools.length]) {
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      const date = new Date(Date.UTC(2027,0,1+i)).toISOString().slice(0,10);
      const pick = discover(schools.slice(0,n), [], {day:date, limit:1});
      seen.add(pick[0].school.id);
    }
    assert.equal(seen.size,n);
  }
  assert.notDeepEqual(ids(discover(schools, [], {day})),
    ids(discover(schools, [], {day:'2027-01-02'})));
});

test('实际目录：换一组为整页，翻到底无重复/遗漏，余页后循环', () => {
  const items = freeze([goal(byAlias('MIT'),'CS'),goal(byAlias('MIT'),'工程')]);
  const exclude = freeze([byAlias('UBC').id, bare(byAlias('Waterloo'))]);
  const pool = [null,...schools,schools[0],{...schools[0],id:bare(schools[0])}];
  const expected = schools.filter(s => ![...exclude,items[0].schoolId].includes(s.id)
    && !exclude.includes(bare(s)));
  const page = offset => ids(discover(pool,items,{day,limit:7,offset,exclude}));
  const pages = Math.ceil(expected.length/7);
  assert.equal(new Set([...page(0),...page(1)]).size,14);
  const all = Array.from({length:pages}, (_,i) => page(i)).flat();
  assert.deepEqual(all.sort(), expected.map(s => s.id).sort());
  assert.deepEqual(page(pages),page(0));
});

test('手动目标只排除唯一别名，不猜 NTU；国家过滤优先于已有偏好', () => {
  const manual = [' m.i.t. ', 'NTU'].map(title => ({kind:'university', title}));
  const all = discover(schools,manual,{limit:schools.length});
  assert.ok(!ids(all).includes(byAlias('MIT').id));
  assert.ok(all.filter(p => p.school.aliases.includes('NTU')).length >= 2);
  const canada = schools.filter(s => s.country === '加拿大');
  const filtered = discover(schools,[goal(byAlias('MIT'),'CS')],{country:'Canada',limit:999});
  assert.deepEqual(ids(filtered).sort(),canada.map(s => s.id).sort());
  assert.deepEqual(discover(sample,[],{country:'加拿大',exclude:['a','b','c']}),[]);
  assert.deepEqual(discover(sample,[],{country:'不存在的地区'}),[]);
});

test('虚构目标：国家、专业、显式方向、背景分开起效，未推断课程存在', () => {
  const items = freeze([goal(sample[0],'工程'),{kind:'project',title:'音乐会'}]);
  const first = discover(sample,items,{day})[0];
  assert.equal(first.school,sample[1]);
  assert.match(first.reason,/加拿大.*工程/);
  assert.match(first.notes,/实践机会/);
  const music = discover(sample,items,{day,focus:'music'})[0];
  assert.equal(music.school,sample[2]);
  assert.match(music.reason,/艺术与设计/);
  const exp = discover(sample,[{kind:'competition',title:'FRC'}],{country:'英国'})[0];
  assert.equal(exp.school,sample[3]);
  assert.match(exp.reason,/经历.*工程/);
  assert.match(discover(sample,[],{focus:'Social Science'})[0].reason,/人文与社会/);
  const art = [{id:'a',name:'Dartmouth College'},{id:'b',name:'College of Art'}];
  assert.equal(discover(art,[],{focus:'Art'})[0].school,art[1]);
});

test('真实快照逐校对照：只陈述准确 ROR 的 QS 综合版次，不按位次排序', () => {
  const plain = {day,limit:schools.length,focus:'计算机'};
  const rows = discover(schools,[],{...plain,world,cs});
  assert.deepEqual(ids(rows),ids(discover(schools,[],plain)));
  let ranked = 0;
  for (const p of rows) {
    const record = world.rows[bare(p.school)];
    if (record) {
      ranked++;
      assert.ok(p.reason.includes('QS '+record[1]+' 版综合第 '+record[2]+' 位'));
    } else assert.doesNotMatch(p.reason,/QS|第\s*\d/);
    assert.doesNotMatch(p.reason+p.notes,/录取率|保底|冲刺|学科排名|专业排名|开设了|科研第/);
  }
  assert.ok(ranked > 0);
  if (cs.mode === 'link-only') assert.ok(rows.some(p => p.notes.includes('CSRankings 原站')));
});

test('缺失或畸形快照不报排名，CS 原站线索不是名次', () => {
  const school = byAlias('MIT'), id = bare(school);
  const invalid = [null, {}, {...world,source:'wrong'}, {...world,asOf:'2027-02-30'}];
  for (const row of [['Q00',2026,1],['Q123',2026,0],['Q123',2026,1.5],
    ['Q123',2026,'1'],['Q123',3000,1],['Q123',2026,1,'subject']]) {
    invalid.push({...world,rows:{[id]:row}});
  }
  for (const source of invalid) {
    const [p] = discover([school],[],{world:source,cs,focus:'CS'});
    assert.doesNotMatch(p.reason+p.notes,/QS|第\s*\d+\s*位/);
  }
});

test('只输出预定义兴趣分类；经历、成绩、自由文本等不进入推荐文案', () => {
  const marker = 'FICTIONAL_PRIVATE_X91';
  const items = freeze([{...goal(sample[0],'CS '+marker),title:marker,notes:marker},
    {kind:'course',title:'biology '+marker,result:marker},
    {kind:'exam',title:marker,score:marker},{kind:'task',title:marker}]);
  const out = discover(sample,items,freeze({focus:'CS '+marker,day}));
  assert.equal(out.length,3);
  assert.match(out[0].reason,/计算机与数据/);
  assert.ok(!JSON.stringify(out).includes(marker));
});

test('空池、无有效 ID、无效上限、极大 offset 及缺失项', () => {
  for (const input of [null,[],[null,{}, {id:'x'},{name:'Empty'}]]) {
    assert.deepEqual(discover(input,[]),[]);
  }
  for (const limit of [0,-1,Infinity,NaN,2.5]) assert.deepEqual(discover(sample,[],{limit}),[]);
  assert.deepEqual(discover(sample,null,null),discover(sample,[]));
  assert.equal(discover(sample,[null],{offset:Number.MAX_SAFE_INTEGER}).length,2);
});
