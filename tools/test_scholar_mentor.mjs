// Offline, synthetic data only. Run from source: node --test tools/test_scholar_mentor.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ideas, insights } from '../scholar/mentor.js';

const day = '2027-01-01'; // Friday; Monday in the preceding year.
const topics = ['competition', 'project', 'enrichment', 'exam', 'application'];
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const item = (n, kind, data = {}) => ({ id: uuid(n), kind, title: '虚构计划' + n, ...data });
const zeros = { weekDone: 0, weekTotal: 0, dueSoon: 0, missingEvidence: 0, overdue: 0 };
const pick = (x, options = {}) => ideas([x], { day, limit: 1, ...options })[0];

function shape(cards) {
  assert.ok(Array.isArray(cards));
  assert.equal(new Set(cards.map(x => x.key)).size, cards.length);
  assert.equal(new Set(cards.map(x => x.title)).size, cards.length);
  for (const v of cards) {
    const fields = ['key','kind','title','question','reason','notes','duration','tag'];
    if (v.relatedId) fields.push('relatedId');
    assert.deepEqual(Object.keys(v).sort(), fields.sort());
    assert.match(v.key, /^[a-zA-Z0-9:._-]{1,64}$/);
    assert.ok(['task','competition','project','enrichment','exam'].includes(v.kind));
    if (v.relatedId) {
      assert.equal(v.kind, 'task');
      assert.ok(v.key.includes(v.relatedId));
    }
    for (const [k, length] of Object.entries({ title:80, question:180, reason:280, notes:500, tag:12 })) {
      assert.equal(typeof v[k], 'string');
      assert.match(v[k], /\p{Script=Han}/u);
      assert.ok(v[k].length <= length && v[k].isWellFormed(), k + ': ' + v[k]);
    }
    assert.match(v.question, /？$/);
    assert.match(v.notes, /①.+\n②.+\n产出：.+/);
    assert.ok(Number.isInteger(v.duration) && v.duration >= 15 && v.duration <= 90);
  }
}

test('Monday–Sunday and rolling seven-day windows are different, including across years', () => {
  const rows = [
    item(1,'task',{date:'2026-12-27'}), item(2,'task',{date:'2026-12-28',status:'done'}),
    item(3,'competition',{date:'2026-12-31',progress:99}), item(4,'exam',{date:day}),
    item(5,'project',{date:'2027-01-02',progress:100,status:'doing'}),
    item(6,'enrichment',{date:'2027-01-03',status:'done',progress:0,result:' \t '}),
    item(7,'competition',{date:'2027-01-03',status:'done',result:'虚构作品说明'}),
    item(8,'exam',{date:'2027-01-04'}), item(9,'task',{date:'2027-01-07'}),
    item(10,'enrichment',{date:'2027-01-08'}), item(11,'competition',{status:'done'}),
    item(12,'task'), item(13,'exam',{progress:100}), item(14,'task',{status:'done'}),
  ];
  const expected = {weekDone:4, weekTotal:6, dueSoon:3, missingEvidence:3, overdue:2};
  assert.deepEqual(insights(rows,day), expected);
  const excluded = [item(15,'university',{date:day}),item(16,'course',{date:'2026-12-31'}),
    item(17,'course',{date:day,status:'done'}),item(18,'university',{date:day,progress:100})];
  assert.deepEqual(insights([...rows,...excluded],day),expected);
  assert.deepEqual(insights(excluded,day),zeros);
  assert.deepEqual(insights([],day),zeros);
});

test('leap day, Monday rollover, invalid dates, and undated missing evidence', () => {
  const items = [
    item(1,'task',{date:'2028-02-28'}), item(2,'project',{date:'2028-02-29'}),
    item(3,'enrichment',{date:'2028-03-05',progress:100}), item(4,'exam',{date:'2028-03-06'}),
    item(5,'exam',{date:'2028-03-07'}), item(6,'task',{date:'2028-02-30'}),
    item(7,'project',{date:'2027-02-29',status:'done'}), item(8,'exam',{date:'2028-02-29T12:00:00Z'}),
  ];
  assert.deepEqual(insights(items,'2028-02-29'),{weekDone:1,weekTotal:3,dueSoon:2,missingEvidence:2,overdue:1});
  assert.deepEqual(insights(items,'2028-03-05'),{weekDone:1,weekTotal:3,dueSoon:2,missingEvidence:2,overdue:2});
  assert.deepEqual(insights(items,'2028-03-06'),{weekDone:0,weekTotal:2,dueSoon:2,missingEvidence:2,overdue:2});
  assert.deepEqual(insights(items,'not-a-date'),{...zeros,missingEvidence:2});
});

test('every topic has two distinct starter groups, bounded copy and clear deliverables', () => {
  const all = ideas([], {day,limit:500});
  shape(all);
  assert.ok(all.length>=40);
  assert.equal(ideas([], {day}).length,4);
  assert.equal(new Set(ideas([],{day}).map(x=>x.tag)).size,4);
  for (const focus of ['all',...topics]) {
    const a=ideas([],{day,focus}), b=ideas([],{day,focus,offset:1});
    assert.equal(a.length,4);assert.equal(b.length,4);
    shape([...a,...b]);
    if (focus!=='all') {
      assert.ok([...a,...b].every(v=>v.kind===(focus==='application'?'task':focus)));
      assert.equal(new Set([...a,...b].map(v=>v.tag)).size,1);
    }
    assert.deepEqual(a,ideas([],{day:'2027-01-02',focus,offset:0}));
  }
  assert.deepEqual(ideas([],{day,focus:'unknown'}),ideas([],{day}));
  assert.deepEqual(ideas([],{limit:0}),[]);
  assert.equal(ideas([],{limit:2,offset:1})[0].key,all[2].key);
  assert.deepEqual(ideas([],{day,offset:-2}),ideas([],{day}));
});

test('completed competition, project and enrichment records prompt evidence, never duplicate tracks', () => {
  for (const [i,focus] of ['competition','project','enrichment'].entries()) {
    const x=item(i+1,focus,{progress:100,result:'  '});
    const a=ideas([x],{day,focus,limit:30});
    shape(a);
    assert.equal(a[0].relatedId,x.id);
    assert.match(a[0].title,/成果凭证/);
    assert.match(a[0].notes,/成果栏/);
    assert(a.every(y=>y.kind==='task'));
    assert.equal(insights([x],day).missingEvidence,1);
    const done={...x,result:'一份虚构材料'};
    assert.equal(insights([done],day).missingEvidence,0);
    assert.ok(!ideas([done],{day,focus,limit:30}).some(y=>y.key===a[0].key));
    if (focus==='competition') assert.match(pick(done).title,/复盘/);
  }
});

test('prioritises near items, unresolved work and missing proof over distant items', () => {
  const future=item(1,'project',{date:'2027-05-02',progress:20});
  const proof=item(2,'competition',{status:'done'});
  const recent=item(3,'exam',{date:'2027-01-04'});
  const late=item(4,'enrichment',{date:'2026-12-31'});
  const items=[future,proof,recent,late,item(5,'course',{date:day})];
  const a=ideas(items,{day});
  shape(a);
  assert.deepEqual(new Set(a.slice(0,2).map(v=>v.relatedId)),new Set([late.id,recent.id]));
  assert.equal(a[2].relatedId,proof.id);
  assert.equal(a[3].relatedId,future.id);
  assert.match(a[0].notes,/若已完成/);
  assert.match(a[1].title,/诊断/);
  assert.match(a[3].title,/对照验证/);
  assert.equal(ideas(items,{day,focus:'project'})[0].relatedId,future.id);
  assert.ok(!ideas(items,{day,focus:'application'}).some(x=>x.relatedId));
  assert.deepEqual(ideas([items.at(-1)],{day}),ideas([],{day}));
});

test('different stages change the action, not the original record or the number of contests', () => {
  const p=item(1,'project');
  assert.match(pick(p).title,/动手验证/);
  assert.match(pick({...p,progress:55}).title,/对照验证/);
  assert.match(pick({...p,progress:95}).title,/演示/);
  const c=item(2,'competition',{date:'2027-01-02'});
  assert.match(pick(c).title,/提交/);
  assert.match(pick({...c,date:'2027-01-21'}).title,/赛题/);
  const all=ideas([c],{day,limit:500});
  assert.equal(all.filter(v=>v.kind==='competition').length,0);
  const scheduled={...item(3,all[0].kind),title:all[0].title,notes:all[0].notes};
  assert.equal([c,scheduled].filter(x=>x.kind==='competition').length,1);
  const more=ideas([c,scheduled],{day,limit:500});
  assert.ok(!more.some(v=>v.key===all[0].key || v.title===scheduled.title || v.relatedId===scheduled.id));
  assert.match(pick(item(4,'task',{date:day})).title,/小步骤/);
});

test('exam scores are treated as opaque; diagnosis, target, retest, check-in and pending result differ', () => {
  const x=item(1,'exam',{date:'2027-01-05'});
  const score='虚拟当前分值',target='虚拟意向分值';
  const cards=[x,{...x,score},{...x,score,target},{...x,date:day},{...x,status:'done'}].map(v=>pick(v));
  assert.match(cards[0].title,/诊断/);assert.match(cards[1].title,/目标/);
  assert.match(cards[2].title,/复练/);assert.match(cards[3].title,/考试当天/);
  assert.match(cards[4].title,/出分/);
  assert.equal(new Set(cards.map(y=>y.key)).size,cards.length);
  assert.doesNotMatch(JSON.stringify(cards),/虚拟当前分值|虚拟意向分值/);
});

test('application focus checks source, programme and deadlines without claiming school requirements', () => {
  const school=item(1,'university',{title:'示例海岬大学'});
  const linked={...school,url:'https://school.example.invalid/admissions'};
  const complete={...linked,major:'示例信息设计'};
  for(const [x,title] of [[school,/官网/],[linked,/方向/],[complete,/截止日期/]]) {
    const a=pick(x,{focus:'application'});
    assert.equal(a.relatedId,x.id);assert.equal(a.kind,'task');assert.match(a.title,title);
    assert.match(a.notes,/官网/);assert.match(a.notes,/截止|提交/);
    assert.doesNotMatch(a.notes,/example\.invalid|必须提交|最低分|录取率/);
  }
  assert.match(pick(complete).notes,/时区/);
  const list=ideas([complete,school],{day,focus:'application'});
  assert.match(list[0].title,/官网/);
});

test('keys stay stable across days, do not contain private text; strings do not split emoji', () => {
  const x=item(8,'project',{title:'虚构星河'+ '🌙'.repeat(76), notes:'内部备注样例',location:'私有地点示例',result:'个人草稿样例'});
  const a=pick(x);
  shape([a]);
  assert.equal(a.key,pick({...x,title:'改名后的项目'},{day:'2027-01-10'}).key);
  assert.notEqual(a.key,pick({...x,id:uuid(9)}).key);
  assert.doesNotMatch(a.key,/星河|2027|🌙/);
  assert.doesNotMatch(JSON.stringify(a),/内部备注样例|私有地点示例|个人草稿样例/);
  assert.doesNotMatch(a.notes,/虚构星河/);
  const other={...x,id:uuid(9),title:'不同标题'};
  assert.equal(ideas([other,x],{day}).find(y=>y.relatedId===x.id).key,a.key);
});

test('deduplication includes saved titles with whitespace, punctuation and completed status', () => {
  const original=ideas([],{day,focus:'project'})[0];
  const saved=item(1,'task',{title:'  '+original.title.split('').join('　')+'！',status:'done'});
  const more=ideas([saved],{day,focus:'project',limit:40});
  assert.ok(!more.some(v=>v.title===original.title||v.key===original.key));
  const dup=ideas([item(2,'competition',{title:'模拟赛'}),item(3,'competition',{title:'模拟赛'})],{day});
  shape(dup);
  assert.equal(dup.filter(v=>v.relatedId).length,1);
});

test('synchronous and repeatable; no clock or network, no mutation of arguments or cached suggestions', t => {
  t.mock.method(globalThis,'fetch',()=>assert.fail('network'));
  t.mock.method(Date,'now',()=>assert.fail('clock'));
  const options=Object.freeze({day,focus:'all'});
  const rows=Object.freeze([Object.freeze(item(1,'enrichment',{progress:35}))]);
  const a=ideas(rows,options), b=ideas(rows,options);
  assert.deepEqual(a,b);assert.ok(Array.isArray(a));
  a[0].notes='外部改写';a[1].key='fake';a.pop();
  assert.deepEqual(ideas(rows,options),b);
  assert.deepEqual(insights(rows,day),zeros);
  assert.deepEqual(ideas([]),ideas([],{}));
  assert.deepEqual(insights(null,day),zeros);
  assert.equal(globalThis.fetch.mock.callCount(),0);
  assert.equal(Date.now.mock.callCount(),0);
});
