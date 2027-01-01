// Calendar arithmetic uses Beijing civil minutes. Date objects are UTC day keys,
// never machine-local midnight. All intervals are [start, end).
const MINUTE = 60_000, DAY = 1440, BEIJING = 480;
const OPEN = 8 * 60, CLOSE = 22 * 60, BUFFER = 10, DAYS = 14;
const FIRST = Date.parse('0001-01-01') / (DAY * MINUTE);
const LAST = Date.parse('9999-12-31') / (DAY * MINUTE);
const dateKey = day => new Date(day * DAY * MINUTE).toISOString().slice(0, 10);
const pad = n => String(n).padStart(2, '0');
const clock = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);

function dayOf(date) {
  if (typeof date !== 'string' || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(date)) return NaN;
  const day = Date.parse(date) / (DAY * MINUTE);
  return Number.isInteger(day) && dateKey(day) === date ? day : NaN;
}

function minute(time) {
  if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function occupied(item) {
  const start = minute(item?.start);
  if (!Number.isFinite(start)) return null; // A deadline alone is not a day-long event.
  const end = item.end == null || item.end === '' ? start + 30 : minute(item.end);
  return end > start ? [start, end] : null;
}

export function slotConflicts(items, slot) {
  const day = dayOf(slot?.date), start = minute(slot?.start), end = minute(slot?.end);
  if (!Array.isArray(items) || !Number.isFinite(day) || !(start < end)) return [];
  // A start-only item at 23:50 still reserves 00:00–00:20 the following day.
  const previous = day > FIRST && start < 30 ? dateKey(day - 1) : '';
  return items.filter(item => {
    const same = item?.date === slot.date;
    if (!same && (!previous || item?.date !== previous)) return false;
    const busy = occupied(item);
    const offset = same ? 0 : DAY;
    return busy && busy[0] < end + offset && start + offset < busy[1];
  });
}

function validClock(now) {
  return Number.isFinite(now) && now >= (FIRST * DAY - BEIJING) * MINUTE &&
    now < ((LAST + 1) * DAY - BEIJING) * MINUTE;
}

// Manual placement deliberately has no daytime window, lead time or travel buffer.
export function checkSlot(items, slot, now = Date.now()) {
  const day = dayOf(slot?.date), start = minute(slot?.start), end = minute(slot?.end);
  if (!Number.isFinite(day)) return '请选择有效日期（YYYY-MM-DD）。';
  if (!Number.isFinite(start) || !Number.isFinite(end)) return '请填写有效的开始和结束时间（HH:mm）。';
  if (end <= start) return '结束时间须晚于同一天的开始时间。';
  if (end - start < 10 || end - start > 180) return '时长须为 10 至 180 分钟。';
  if (!validClock(now)) return '当前时间无效，请检查设备时间。';
  if ((day * DAY + start - BEIJING) * MINUTE < now) return '该时段已经开始或已过期，请按北京时间重新选择。';
  if (!Array.isArray(items)) return '日程尚未加载，请稍后重试。';
  if (slotConflicts(items, slot).length) return '与已有课程或日程冲突，请换个时间。';
  return '';
}

// Each band lists the first, last (inclusive) and ideal start minute.
// User hints are preferences, not deadlines. Never shorten the requested duration.
function preference(proposal, duration) {
  const start = minute(proposal.start), end = minute(proposal.end);
  const first = Number.isFinite(start) ? start : end - duration;
  if (!Number.isFinite(first)) return null;
  const last = Number.isFinite(end) ? Math.max(first, end - duration) : first;
  const lo = Math.max(OPEN, first), hi = Math.min(CLOSE - duration, last);
  return lo <= hi ? [[lo, hi, lo]] : null;
}

function regularBands(day, duration) {
  const weekend = [0, 6].includes(new Date(day * DAY * MINUTE).getUTCDay());
  return weekend
    ? [[540, 720 - duration, 600], [840, 1080 - duration, 870]]
    : [[1110, CLOSE - duration, 1140]];
}

// A sweep over sorted reservations merges overlaps and nested classes. Gaps
// contain feasible start minutes, so even a single off-grid start survives.
function freeStarts(busy, earliest, duration) {
  const gaps = [];
  let cursor = Math.max(OPEN, earliest);
  for (const [start, end] of busy.sort((a, b) => a[0] - b[0])) {
    const last = Math.min(CLOSE, start - BUFFER) - duration;
    if (cursor <= last) gaps.push([cursor, last]);
    cursor = Math.max(cursor, end + BUFFER);
    if (cursor + duration > CLOSE) break;
  }
  if (cursor + duration <= CLOSE) gaps.push([cursor, CLOSE - duration]);
  return gaps;
}

function bestStart(day) {
  let best;
  for (const [index, [lo, hi]] of day.gaps.entries()) {
    for (const [first, last, ideal] of day.bands) {
      const inside = lo <= last && hi >= first;
      let a = inside ? Math.max(lo, first) : lo;
      let b = inside ? Math.min(hi, last) : hi;
      // Round only the automatic defaults, never an explicit minute or a tight gap.
      if (!day.hinted && Math.ceil(a / 5) <= Math.floor(b / 5)) {
        a = Math.ceil(a / 5) * 5;
        b = Math.floor(b / 5) * 5;
      }
      const at = Math.max(a, Math.min(b, ideal));
      const miss = Math.max(first - at, at - last, 0);
      const distance = Math.abs(at - ideal);
      if (!best || miss < best.miss || (miss === best.miss && distance < best.distance)) {
        best = {day, index, at, miss, distance};
      }
    }
  }
  return best;
}

function compare(a, b) {
  // Explicit date first, then preferred hours, then nearby dates (future wins a tie).
  return Number(b.day.target) - Number(a.day.target) ||
    Number(a.miss > 0) - Number(b.miss > 0) ||
    a.day.distance - b.day.distance || b.day.number - a.day.number;
}

export function suggestSlots(items, proposal = {}, options = {}) {
  if (!Array.isArray(items) || !proposal || !options) return [];
  const {duration = 30} = proposal;
  const {now = Date.now(), limit = 3} = options;
  if (!validClock(now) || !Number.isInteger(duration) || duration < 10 || duration > 180 ||
      !Number.isSafeInteger(limit) || limit < 1) return [];

  const today = Math.floor((now / MINUTE + BEIJING) / DAY);
  const earliest = Math.ceil(now / MINUTE) + BEIJING + BUFFER;
  const requested = dayOf(proposal.date);
  // Keep a bounded search even for a target several school years away.
  const anchor = requested >= today && requested <= today + 5 * 366 ? requested : today;
  const first = anchor < today + DAYS ? today : anchor - 6;
  const hint = preference(proposal, duration);
  const days = new Map();
  for (let n = first; n < first + DAYS && n <= LAST; n++) {
    const date = dateKey(n);
    days.set(date, {date, number:n, target:n === requested, distance:Math.abs(n - anchor),
      bands:hint || regularBands(n, duration), hinted:!!hint, busy:[]});
  }
  // The only possible midnight spill (30 min + buffer) ends well before OPEN.
  for (const item of items) {
    const day = days.get(item?.date);
    if (!day) continue;
    const span = occupied(item);
    if (span) day.busy.push(span);
  }
  for (const day of days.values()) {
    day.gaps = freeStarts(day.busy, earliest - day.number * DAY, duration);
  }

  // One option per free date before offering another on the same date.
  // Split only the chosen gap; alternate suggestions are mutually disjoint.
  const result = [];
  while (result.length < limit) {
    const round = Array.from(days.values(), bestStart).filter(Boolean).sort(compare);
    if (!round.length) break;
    for (const {day, index, at} of round) {
      result.push({date:day.date, start:clock(at), end:clock(at + duration)});
      if (result.length === limit) return result;
      const [lo, hi] = day.gaps[index];
      const step = duration + BUFFER;
      const rest = [[lo, at - step], [at + step, hi]].filter(([a, b]) => a <= b);
      day.gaps.splice(index, 1, ...rest);
    }
  }
  return result;
}
