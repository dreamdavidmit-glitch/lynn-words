// No Date.parse of a local time: day keys here are calendar days in Beijing.
export const groups = {
  task: ['待办','check'], competition:['竞赛','cup'], project:['项目','layers'],
  enrichment:['背景提升','spark'], exam:['标化考试','chart'], course:['课程','book'],
  university:['目标院校','school']
};
export const tracks = ['competition','project','enrichment','exam'];
export const iso = n => new Date(n).toISOString().slice(0,10);
export const today = (n = Date.now()) => iso(n + 8 * 3600000);
export const addDays = (d,n) => iso(Date.parse(d)+n*86400000);
export const weekday = d => (new Date(d).getUTCDay()+6)%7;
export const dayName = d => '星期'+'一二三四五六日'[weekday(d)];
export const dayText = d => d ? Number(d.slice(5,7))+' 月 '+Number(d.slice(-2))+' 日' : '未排期';
export function atMonth(d,n) {
  const a = new Date(d.slice(0,7)+'-01');
  a.setUTCMonth(a.getUTCMonth() + n);
  const b = new Date(a);
  b.setUTCMonth(b.getUTCMonth()+1,0);
  a.setUTCDate(Math.min(Number(d.slice(-2)),b.getUTCDate()));
  return iso(a);
}
export function monthCells(d) {
  const first=d.slice(0,7)+'-01', day=addDays(first,-weekday(first));
  const count=(Date.parse(atMonth(first,1))-Date.parse(first))/86400000;
  return Array.from({length:7*Math.ceil((count+weekday(first))/7)},(_,i)=>addDays(day,i));
}
export const percent = item => item.status === 'done' ? 100 : Number.isInteger(item.progress) ? item.progress : 0;
export const finished = item => percent(item) === 100;
export const stateOf = n => n === 100 ? 'done' : n ? 'doing' : 'todo';
export function stats(items, kind) {
  const group = items.filter(x=>x.kind === kind);
  const sum = group.reduce((s,x)=>s+percent(x),0);
  return {total:group.length, done:group.filter(finished).length,
    results:group.filter(x=>x.result?.trim()).length,
    mean:group.length ? Math.round(sum/group.length) : 0};
}
export function chronological(a,b) {
  return (a.date||'z').localeCompare(b.date||'z') || (a.start||'z').localeCompare(b.start||'z')
    || a.title.localeCompare(b.title,'zh-Hans');
}
export function schedule(items) {
  const byDay = new Map();
  for (const x of items.filter(x=>x.date).sort(chronological)) {
    if (!byDay.has(x.date)) byDay.set(x.date,[]);
    byDay.get(x.date).push(x);
  }
  return byDay;
}
const interval = x => !!(x.start && x.end && x.start < x.end);
export function clashes(items) {
  const conflicts = new Set();
  for (const group of schedule(items.filter(interval)).values()) {
    let furthest;
    for (const x of group) {
      if (furthest && x.start < furthest.end) {
        conflicts.add(x);conflicts.add(furthest);
      }
      if (!furthest || x.end > furthest.end) furthest=x;
    }
  }
  return conflicts;
}
export function previewImport(items,courses) {
  const key = x => JSON.stringify([x.date,x.start,x.end,x.title.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()]);
  const accepted=[],changed=[],seen = new Map(items.filter(x=>x.kind==='course').map(x=>[key(x),x]));
  for (const x of courses) {
    const old=seen.get(key(x));
    if (old) {
      if ((old.location||'')!==(x.location||'') || (old.notes||'')!==(x.notes||'')) changed.push({old,incoming:x});
      continue;
    }
    seen.set(key(x),x); accepted.push(x);
  }
  const conflicts = clashes([...items,...accepted]);
  return {accepted:accepted.sort(chronological), duplicate:courses.length-accepted.length,changed,conflicts,
    collisionCount:accepted.filter(x=>conflicts.has(x)).length};
}
export function sameChange(a,b) {
  if (!a || !b) return a === b;
  return Object.keys({...a,...b}).every(key=>a[key]===b[key]);
}
// A failed POST may already have been committed by the time the author retries.
// Reuse the exact opId only for the same snapshot and identical pending changes.
export function envelope(board, changes, pending, uuid = () => crypto.randomUUID()) {
  const key = JSON.stringify(changes);
  if (pending?.baseVersion===board.version && JSON.stringify(pending.changes)===key) return pending;
  return {baseVersion:board.version,opId:uuid(),changes};
}
export function hasDuplicate(items, entry) {
  return entry.kind==='university' && !!entry.schoolId &&
    items.some(x=>x.kind==='university' && x.schoolId===entry.schoolId && x.id!==entry.id &&
      (x.major||'').trim().toLowerCase()===(entry.major||'').trim().toLowerCase());
}
