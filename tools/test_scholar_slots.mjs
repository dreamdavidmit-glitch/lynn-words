// Offline: node --test tools/test_scholar_slots.mjs. No accounts, clock locale or network required.
import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestSlots, slotConflicts, checkSlot} from '../scholar/slots.js';
import {parseTimetable} from '../scholar/timetable.js';

const monday = '2027-01-04';
const stamp = (date, time) => Date.parse(date + 'T' + time + '+08:00');
const now = stamp(monday, '08:00');
const dateAt = n => new Date(Date.parse(monday) + n * 86400000).toISOString().slice(0, 10);
const slot = (start, end, date = monday) => ({date, start, end});
const task = (start, end, date = monday) => ({kind:'task', title:'模拟任务', ...slot(start, end, date)});
const dayBlock = date => task('00:00', '23:59', date);
const minutes = s => Number(s.slice(0,2)) * 60 + Number(s.slice(3));
const text = n => new Date(n * 60000).toISOString().slice(11,16);
const first = (items, p, time = now) => suggestSlots(items, p, {now:time, limit:1})[0];

test('half-open intersections preserve object identity, order and completed reservations', () => {
  const lesson = {...task('09:00','09:40'), kind:'course'};
  const done = {...task('09:25','10:00'), status:'done', progress:100};
  const nested = {...task('09:28','09:29'), kind:'exam'};
  const rows = [task('08:00','09:20'),done,lesson,task('09:30','10:00'),nested,task('09:00','11:00',dateAt(1))];
  const found = slotConflicts(rows, slot('09:20','09:30'));
  assert.deepEqual(found, [done,lesson,nested]);
  assert.equal(found[0], done);
  assert.equal(found[1], lesson);
  assert.equal(checkSlot([lesson], slot('09:40','09:50'), now), '');
  assert.match(checkSlot([done], slot('09:59','10:09'), now), /冲突/);
});

test('only dated starts reserve time; missing or empty end reserves exactly 30 minutes', () => {
  const a = {date:monday,start:'10:15'}, b = task('10:10','');
  const rows = [null, {}, {date:monday}, {date:monday,end:'10:45'}, {start:'10:30'},
    task('09:99','11:00'),task('11:00','10:00'),a,b];
  assert.deepEqual(slotConflicts(rows,slot('10:30','10:40')), [a,b]);
  assert.deepEqual(slotConflicts(rows,slot('10:40','11:00')), [a]);
  assert.deepEqual(slotConflicts(rows,slot('10:45','11:00')), []);
  assert.deepEqual(slotConflicts(rows,slot('11:00','10:00')), []);
  assert.deepEqual(slotConflicts(rows,null), []);
});

test('a 30-minute reservation carries across Beijing midnight, year and leap day', () => {
  for (const [prev,day] of [['2027-12-31','2028-01-01'],['2028-02-29','2028-03-01']]) {
    const x = task('23:50', undefined, prev);
    assert.deepEqual(slotConflicts([x],slot('00:19','00:29',day)), [x]);
    assert.equal(checkSlot([x],slot('00:20','00:30',day),now),'');
    assert.deepEqual(slotConflicts([{start:'23:59'}],slot('00:00','00:10',day)), []);
  }
});

test('manual: strict calendar/clock, same day and duration in [10, 180]', () => {
  for (const d of ['', '0000-01-01','2027-02-29','2027-04-31','2100-02-29','2027-1-04','2027-13-01',123]) {
    assert.match(checkSlot([],slot('18:00','18:30',d),now),/日期/);
  }
  for (const t of ['', '8:00','24:00','12:60','-1:00','13:2','12:30:15',42,null]) {
    assert.match(checkSlot([],slot(t,'21:00'),now),/时间/);
    assert.match(checkSlot([],slot('08:00',t),now),/时间/);
  }
  for (const s of [slot('12:00','12:00'),slot('23:55','00:05')]) {
    assert.match(checkSlot([],s,now),/晚于/);
  }
  for (const s of [slot('08:00','08:09'),slot('08:00','11:01')]) {
    assert.match(checkSlot([],s,now),/10.*180/);
  }
  for (const s of [slot('08:00','08:10'),slot('08:00','11:00'),slot('23:49','23:59'),
    slot('00:00','00:10','2028-02-29'),slot('03:00','03:30','2037-01-01')]) {
    assert.equal(checkSlot([],s,now),'');
  }
});

test('manual start expires at the first past millisecond, not at a local date change', t => {
  const s = slot('08:00','08:30');
  t.mock.method(Date,'now',()=>now);
  assert.equal(checkSlot([],s),'');
  assert.equal(checkSlot([],s,now-1),'');
  assert.match(checkSlot([],s,now+1),/过期/);
  assert.match(checkSlot([],slot('23:00','23:30',dateAt(-1)), now),/过期/);
  assert.equal(checkSlot([],slot('00:00','00:30','1970-01-02'),0),'');
  assert.match(checkSlot([],s,NaN),/时间/);
  assert.match(checkSlot(null,s,now),/日程/);
  assert.deepEqual(suggestSlots([]),suggestSlots([],{}, {now}));
});

test('Beijing UTC+8 rollover in either hemisphere, 14 calendar dates including today', () => {
  const midnight = Date.parse('2027-01-03T16:00:00Z');
  assert.equal(checkSlot([],slot('00:00','00:30'),midnight), '');
  assert.match(checkSlot([],slot('00:00','00:30'),midnight+1),/过期/);
  assert.equal(first([],{},midnight-1).date,monday);
  assert.equal(first([],{},midnight).date,monday);
  assert.equal(first([],{},stamp('2028-02-28','23:59')).date,'2028-02-29');
  const all = Array.from({length:14},(_,i)=>dayBlock(dateAt(i)));
  assert.deepEqual(suggestSlots(all,{}, {now}),[]);
  assert.equal(first(all.slice(0,13),{}).date,dateAt(13));
});

test('defaults: weekday evenings and weekend daylight, spread dates, strict output shape', () => {
  const r = suggestSlots([],{}, {now});
  assert.equal(r.length,3);
  assert.equal(new Set(r.map(s=>s.date)).size,3);
  assert.deepEqual(r[0],slot('19:00','19:30'));
  const weekend = suggestSlots([],{}, {now:stamp(dateAt(5),'07:00'),limit:2});
  assert.deepEqual(weekend.map(s=>s.date),[dateAt(5),dateAt(6)]);
  for (const s of weekend) assert.ok(s.start>='09:00' && s.end<='18:00');
  for (const s of [...r,...weekend]) {
    assert.deepEqual(Object.keys(s).sort(),['date','end','start']);
    assert.equal(minutes(s.end)-minutes(s.start),30);
  }
});

test('preferred minute, flexible range, end-only hint and fallback after a new class', () => {
  const p = {date:monday,start:'15:07',end:'16:40',duration:37};
  const original = first([],p);
  assert.deepEqual(original,slot('15:07','15:44'));
  const rows = [{kind:'course',...slot('14:30','15:13')},task('16:10','17:00')];
  assert.match(checkSlot(rows,original,now),/冲突/);
  assert.deepEqual(first(rows,p),slot('15:23','16:00'));
  assert.deepEqual(first([],{end:'16:35',duration:45}),slot('15:50','16:35'));
  assert.deepEqual(first([],{start:'12:23'}),slot('12:23','12:53'));
  assert.equal(first([],{date:dateAt(3)}).date,dateAt(3));
});

test('ten minutes lead with seconds, ten minutes either side, manual boundaries remain legal', () => {
  const p = {date:monday,start:'19:00'};
  const base = stamp(monday,'18:50');
  assert.equal(first([],p,base).start,'19:00');
  assert.ok(stamp(monday,first([],p,base+1).start)>=base+1+600000);
  assert.equal(first([],p,stamp(monday,'21:21')).date,dateAt(1));
  const busy = [task('17:00','18:50'),task('19:40','20:00')];
  assert.deepEqual(first(busy,p),slot('19:00','19:30'));
  assert.equal(checkSlot(busy,slot('18:50','19:40'),now),'');
  assert.notEqual(first([task('18:21',undefined)],p).start,'19:00');
  assert.notEqual(first([task('19:39','21:00')],p).start,'19:00');
});

test('past, impossible or absurdly remote preferences recover; night hints stay daytime', () => {
  for (const date of ['2020-02-29','2027-02-30','9999-12-31']) {
    assert.equal(first([],{date,start:'11:50'}).date,monday);
  }
  for (const start of ['00:15','04:00','23:00','24:00']) {
    const r = first([],{start,duration:180});
    assert.ok(r.start>='08:00' && r.end<='22:00');
    assert.equal(minutes(r.end)-minutes(r.start),180);
  }
  assert.deepEqual(suggestSlots([],{}, {now:stamp('9999-12-31','23:59')}),[]);
});

test('reasonable far-away date receives its own bounded neighborhood', () => {
  const p = {date:'2030-09-01',start:'13:07',end:'13:52',duration:45};
  const choices = suggestSlots([],p,{now});
  assert.deepEqual(choices[0],slot(p.start,p.end,p.date));
  assert.deepEqual(choices.map(x=>x.date),[p.date,'2030-09-02','2030-08-31']);
  assert.equal(first([dayBlock(p.date)],p).date,'2030-09-02');
});

test('bad options do not coerce fields or invent a free board', () => {
  for (const duration of [0,9,10.5,181,Infinity,NaN,'30',null]) {
    assert.deepEqual(suggestSlots([],{duration},{now}),[]);
  }
  for (const limit of [0,-1,NaN,Infinity,1.5,'3']) {
    assert.deepEqual(suggestSlots([],{}, {now,limit}),[]);
  }
  assert.deepEqual(suggestSlots([],{}, {now:NaN}),[]);
  assert.deepEqual(suggestSlots(null,{}, {now}),[]);
  assert.equal(suggestSlots([],{}, {now:0,limit:1}).length,1);
});

test('frozen input and repeated calls; reselection excludes a newly saved slot', () => {
  const rows = Object.freeze([Object.freeze(task('18:00','18:30')),Object.freeze({date:monday})]);
  const p = Object.freeze({date:monday,start:'19:00',duration:30});
  const opts = Object.freeze({now,limit:5});
  const one = suggestSlots(rows,p,opts);
  assert.equal(one.length,5);
  assert.deepEqual(one,suggestSlots(rows,p,opts));
  const saved = Object.freeze({...one[0],kind:'task',status:'done'});
  const next = suggestSlots([...rows,saved],p,opts);
  assert.equal(next.length,5);
  assert.ok(next.every(x=>!slotConflicts([saved],x).length));
  assert.equal(checkSlot(rows,one[0],now),'');
});

test('real local CSV parser → imported class plus personal schedule; no status filter', async () => {
  const csv = '课程名称,日期,星期,开始时间,结束时间,教室,备注\n示例课,2027-01-04,,18:55,19:35,教室A,虚构';
  const data = await parseTimetable(new File([csv],'fiction.csv'),{timeZone:'Asia/Shanghai'});
  assert.equal(data.items.length,1);
  const rows = [...data.items,{...task('20:00',undefined),status:'done'}];
  assert.equal(slotConflicts(rows,slot('19:00','19:30'))[0],data.items[0]);
  const choice = first(rows,{date:monday,start:'19:00'});
  assert.ok(choice.end<='18:45' || choice.start>='20:40');
  assert.equal(checkSlot(rows,choice,now),'');
});

test('4000-item board, nested and reversed input: preserve the sole off-grid exact gap', () => {
  const rows = Array.from({length:3998},(_,i)=>dayBlock(dateAt(1+i%13)));
  rows.push(task('00:00','12:07'),task('13:00','23:59'));
  const expected = [slot('12:17','12:50')];
  assert.deepEqual(suggestSlots(rows,{duration:33},{now}),expected);
  assert.deepEqual(suggestSlots(rows.reverse(),{duration:33},{now}),expected);
  assert.deepEqual(suggestSlots(rows,{duration:34},{now}),[]);
  assert.deepEqual(suggestSlots(Array(4000).fill(dayBlock(monday)),{date:monday},{now,limit:1})[0].date,dateAt(1));
});

test('one free date: alternatives do not overlap even for a very large limit', () => {
  const rows = Array.from({length:13},(_,i)=>dayBlock(dateAt(i+1)));
  const results = suggestSlots(rows,{duration:10},{now,limit:Number.MAX_SAFE_INTEGER});
  assert.ok(results.length>=3 && results.length<=42);
  const sorted = results.map(x=>minutes(x.start)).sort((a,b)=>a-b);
  assert.ok(sorted.every((s,i)=>i===0 || s>=sorted[i-1]+20));
});

// Independent oracle: expand every legal minute, not the implementation's gap sweep.
test('seeded calendars agree with minute-by-minute availability and conflict oracle', () => {
  let seed=804;
  const random = n => ((seed=(Math.imul(1664525,seed)+1013904223)>>>0) % n);
  for (const duration of [10,17,30,59,120,180]) {
    const rows=[], open=new Map();
    const epoch=stamp(monday,'11:58:49');
    for (let d=0;d<14;d++) {
      const date=dateAt(d), busy=[];
      for (let j=0;j<d*2;j++) {
        const a=random(1350), b=a+1+random(85);
        const missing=random(4)===0;
        const row=task(text(a),missing?undefined:text(b),date);
        rows.push(row);
        busy.push({a,b:missing?a+30:b,row});
      }
      const starts=new Set();
      for (let t=480;t+duration<=1320;t++) {
        if (d===0 && t<729) continue; // 11:58:49 + ten minutes → 12:09.
        if (busy.every(x=>t+duration+10<=x.a || t>=x.b+10)) starts.add(t);
      }
      if (starts.size) open.set(date,starts);
      const t=480+random(600);
      assert.deepEqual(slotConflicts(rows,slot(text(t),text(t+duration),date)),
        busy.filter(x=>x.a<t+duration && t<x.b).map(x=>x.row));
    }
    const result=suggestSlots(rows,{duration},{now:epoch,limit:14});
    assert.equal(new Set(result.slice(0,open.size).map(x=>x.date)).size,open.size);
    for (const x of result) {
      assert.ok(open.get(x.date)?.has(minutes(x.start)));
      assert.equal(minutes(x.end)-minutes(x.start),duration);
      assert.equal(checkSlot(rows,x,epoch),'');
    }
  }
});
