// Local-only timetable reader. No uploads, storage, executable spreadsheet content or remote calendars.
const DAY = 86400000;
const MINUTE = 60000;
const MAX_FILE = 5 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_CELLS = 60000;
const MAX_FIELD = 8192;
const MAX_VISITS = 12000;
const MAX_ITEMS = 800;
const OVERSIZE = Symbol('oversize cell');
const FIELD_LIMITS = { title: ['标题', 160], location: ['教室', 160], notes: ['备注', 4000] };

class InputError extends Error {}
class VisitLimit extends Error {}
class ClockGap extends InputError {}
class CourseFieldError extends InputError {}
function fail(reason) { throw new InputError(reason); }
function reason(error) {
  return error instanceof InputError ? error.message : '文件无法读取，请检查文件是否完整，或另存为 UTF-8 CSV 后重试。';
}
const pad = n => String(n).padStart(2, '0');
const dateText = day => new Date(day).toISOString().slice(0, 10);
const timeText = minutes => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
const midnight = ms => Math.floor(ms / DAY) * DAY;
const weekday = day => new Date(day).getUTCDay();
const clean = value => String(value ?? '').trim();
const monday = day => day - ((weekday(day) + 6) % 7) * DAY;

// Match the server's code-point limits before expanding a row/event into many changes.
// Never include source text (in particular private notes) in diagnostics.
function validateCourse(course) {
  const errors = [];
  for (const [key, [label, limit]] of Object.entries(FIELD_LIMITS)) {
    const value = course[key];
    if (value === OVERSIZE || value.length > limit * 2 ||
        (value.length > limit && [...value].length > limit)) errors.push(label + '不能超过 ' + limit + ' 字');
    else if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(value)) errors.push(label + '含无效控制字符');
  }
  if (errors.length) throw new CourseFieldError(errors.join('；') + '。');
}

// Civil dates use UTC midnight as a day number, never the host's current day or local zone.
function dateValue(value, epoch) {
  if (epoch != null && typeof value === 'number' && !/^\d{8}$/.test(String(value))) {
    const serial = Math.floor(value);
    if (serial < 0 || serial > 2958465 || (epoch === 1900 && serial === 60)) return NaN;
    const base = epoch === 1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
    const ms = base + serial * DAY;
    return new Date(ms).getUTCFullYear() <= 9999 ? ms : NaN;
  }
  let text = clean(value).normalize('NFKC');
  const trailingYear = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (trailingYear) {
    const [, a, b, y] = trailingYear.map(Number);
    // Never silently choose between e.g. 3 July and March 7.
    if (a <= 12 && b <= 12 && a !== b) return NaN;
    text = y + '-' + (a > 12 ? b : a) + '-' + (a > 12 ? a : b);
  }
  const match = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:[T ]00:00(?::00(?:\.0+)?)?)?$/.exec(text)
    || /^(\d{4})(\d\d)(\d\d)$/.exec(text);
  if (!match) return NaN;
  const [, y, m, d] = match.map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const actual = new Date(ms);
  return y >= 1000 && actual.getUTCFullYear() === y && actual.getUTCMonth() === m - 1
    && actual.getUTCDate() === d ? ms : NaN;
}

function timeValue(value, epoch, day) {
  if (epoch != null && typeof value === 'number') {
    // Excel may display a full date-time as hh:mm. Only strip a matching day.
    if (value >= 1) {
      if (dateValue(value, epoch) !== day) fail('时间单元格的日期与上课日期不一致，请核对或改为纯时间。');
      value -= Math.floor(value);
    }
    return value >= 0 ? Math.round(value * 86400) / 60 : NaN;
  }
  let text = clean(value).normalize('NFKC').toLowerCase();
  const full = /^(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})[t ]+(.+)$/.exec(text);
  if (full) {
    if (dateValue(full[1]) !== day) fail('时间单元格的日期与上课日期不一致。');
    text = full[2];
  }
  text = text.replace(/\s/g, '');
  const match = /^(上午|下午)?(\d{1,2})[:时点](\d\d)分?(?::([0-5]\d)(?:\.0+)?)?(am|pm)?$/.exec(text);
  if (!match) return NaN;
  let hour = Number(match[2]);
  const period = match[1] || match[5];
  if (period) {
    if (hour < 1 || hour > 12 || (match[1] && match[5])) return NaN;
    hour = hour % 12 + (period === 'pm' || period === '下午' ? 12 : 0);
  }
  return hour < 24 && +match[3] < 60 ? hour * 60 + +match[3] + Number(match[4] || 0) / 60 : NaN;
}

function decode(bytes, xml = false) {
  const [a, b] = bytes;
  const encoding = a === 255 && b === 254 ? 'utf-16le' : a === 254 && b === 255 ? 'utf-16be' : 'utf-8';
  const read = type => new TextDecoder(type, { fatal: true }).decode(bytes);
  try { return read(encoding); } catch {
    if (!xml && encoding === 'utf-8' && !(a === 239 && b === 187 && bytes[2] === 191)) {
      try { return read('gb18030'); } catch { /* use the Chinese diagnostic below */ }
    }
    fail('文字编码无法识别，请另存为 UTF-8 格式。');
  }
}

function makeContext(options) {
  const result = { items: [], warnings: [], skipped: 0 };
  let hidden = 0, overflow = 0, visits = 0;
  const fieldErrors = new Map();
  const requested = options.maxItems ?? MAX_ITEMS;
  if (!Number.isSafeInteger(requested) || requested < 1) fail('导入条数上限须为正整数，最多 800 条。');
  const limit = Math.min(requested, MAX_ITEMS);
  const bound = value => {
    if (value == null || value === '') return null;
    const day = dateValue(value);
    if (!Number.isFinite(day)) fail('学期日期无效，请使用 YYYY-MM-DD。');
    return day;
  };
  const from = bound(options.startDate), to = bound(options.endDate);
  if (from != null && to != null && from > to) fail('学期结束日期不能早于开始日期。');
  const warn = message => {
    if (result.warnings.length < 24) result.warnings.push(message);
    else hidden++;
  };
  const skip = message => { result.skipped++; if (message) warn(message); };
  function reject(label, error) {
    if (error instanceof VisitLimit) throw error;
    if (!(error instanceof CourseFieldError)) return skip(label + '：' + reason(error));
    // Keep the precise source labels even if more than 24 rows fail validation.
    if (!fieldErrors.has(error.message)) fieldErrors.set(error.message, []);
    fieldErrors.get(error.message).push(label);
    skip();
  }
  function add(course, day, start, end, label) {
    if (!(day >= Date.UTC(1000, 0, 1) && day < Date.UTC(10000, 0, 1))) return skip(label + '：日期超出支持范围。');
    if ((from != null && day < from) || (to != null && day > to)) return skip(label + '：日期不在所选学期内。');
    // Preserve occupied minutes: dropping the last 30 seconds can hide a real overlap.
    if (start >= 0 && end > start && (!Number.isInteger(start) || !Number.isInteger(end))) {
      warn(label + '：原时间含秒，开始向下、结束向上取整到分钟。');
      start = Math.floor(start);
      end = Math.ceil(end);
    }
    if (!(start >= 0 && end > start && end < 1440)) return skip(label + '：请检查起止时间，暂不支持跨日课程。');
    if (result.items.length >= limit) { overflow++; return skip(); }
    const item = { kind: 'course', title: course.title, date: dateText(day), start: timeText(start), end: timeText(end) };
    if (course.location) item.location = course.location;
    if (course.notes) item.notes = course.notes;
    result.items.push(item);
  }
  function visit() {
    if (++visits > MAX_VISITS) throw new VisitLimit();
  }
  function finish(incomplete = false) {
    for (const [message, labels] of fieldErrors) {
      const step = labels.length <= 24 ? 1 : 24;
      for (let i = 0; i < labels.length; i += step) {
        result.warnings.push(labels.slice(i, i + step).join('、') + '：' + message);
      }
    }
    if (incomplete) result.warnings.unshift('已达到展开次数上限，预览不完整，请缩短学期或拆分文件。');
    if (overflow) result.warnings.push('本次最多导入 ' + limit + ' 条，另有 ' + overflow + ' 条超出上限，已跳过。按文件顺序在去重前截取，请分批导入。');
    if (hidden) result.warnings.push('还有 ' + hidden + ' 条提示未逐一列出。');
    if (!result.items.length && !result.warnings.length) warn('没有可导入的课程，请检查取消状态、日期范围和文件内容。');
    return result;
  }
  return { from, to, zone: options.timeZone || 'Asia/Shanghai', warn, skip, reject, add, visit, finish };
}

const columns = {
  title: '课程名称 课程名 课程 标题 课名 学科 科目 名称 课程标题 主题 课程主题 事件主题 科目名称 学科名称 活动名称 course coursename coursetitle class classname subject title summary name',
  date: '日期 上课日期 具体日期 课程日期 开课日 授课日期 date classdate coursedate',
  when: '日期星期 星期日期 日期或星期 日期周几 日期星期几 day dateweekday dateorday',
  days: '星期 星期几 周几 礼拜 周 上课星期 上课日 周几上课 授课星期 星期名称 weekday weekdays days dayofweek daysoftheweek dow',
  start: '开始 开始时间 上课时间 开课时间 起始时间 起时 开始时刻 上课开始时间 上课起始时间 start starttime begin begintime from',
  end: '结束 结束时间 下课时间 结束时刻 止时 上课结束时间 终止时间 end endtime finish finishtime to',
  range: '时段 时间 时间段 上课时段 起止时间 time timerange timeslot period',
  location: '地点 教室 教室号 上课地点 上课教室 教学地点 场地 位置 课程地点 授课地点 上课位置 classroom room roomnumber location venue place',
  notes: '备注 说明 课程备注 备注信息 描述 课程说明 课程描述 事件描述 note notes memo description comments comment',
  from: '开始日期 起始日期 学期开始 学期开始日期 开课日期 startdate termstart semesterstart',
  to: '结束日期 截止日期 学期结束 学期结束日期 结课日期 enddate termend semesterend',
  zone: '时区 课程时区 上课时区 timezone tzid',
  startZone: '开始时区 起始时区 starttimezone',
  endZone: '结束时区 终止时区 endtimezone',
  weeks: '周次 教学周 上课周次 上课周 week weeks weeknumber weeknumbers'
};
const headers = new Map(Object.entries(columns).flatMap(([key, names]) => names.split(' ').map(name => [name, key])));
function mapHeader(cells) {
  const map = {};
  cells.forEach((cell, index) => {
    const text = clean(cell).normalize('NFKC').toLowerCase().replace(/\([^()]*\)/g, '').replace(/[\s_:*./-]/g, '');
    const key = headers.get(text);
    if (key && map[key] == null) map[key] = index;
  });
  if (map.end == null && map.start != null && map.range == null) {
    map.range = map.start;
    delete map.start;
  }
  return map.title != null && (map.date != null || map.days != null || map.from != null || map.when != null)
    && (map.range != null || map.start != null && map.end != null) ? map : null;
}

function delimited(text, delimiter) {
  const rows = [];
  let cells = [], field = '', quoted = false, closed = false, count = 0, line = 1, first = 1;
  function cell() {
    if (++count > MAX_CELLS || cells.length >= 128) fail('课表列数或单元格过多，请仅保留课程相关列。');
    cells.push(field.length > MAX_FIELD ? OVERSIZE : field.trim());
    field = '';
    closed = false;
  }
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined) fail('第 ' + first + ' 行：引号没有闭合。');
      if (c === '"' && text[i + 1] === '"') { if (field.length <= MAX_FIELD) field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else { if (c === '\n') line++; if (field.length <= MAX_FIELD) field += c; }
    } else if (c === delimiter) {
      cell();
    } else if (c === '\n' || c === undefined) {
      cell();
      if (cells.some(Boolean)) rows.push({ number: first, cells });
      if (rows.length > MAX_ROWS) fail('课表超过 5000 行，请拆分后导入。');
      cells = [];
      first = ++line;
    } else if (closed) {
      if (!/\s/.test(c)) fail('第 ' + first + ' 行：引号后应有分隔符。');
    } else if (c === '"' && !field) {
      quoted = true;
    } else if (c === '"') {
      fail('第 ' + first + ' 行：请用双引号包围含引号的字段，内部引号写两次。');
    } else if ((field || c !== ' ') && field.length <= MAX_FIELD) field += c;
  }
  return rows;
}

function readTextTable(text) {
  const lines = text.slice(0, 32768).split('\n', 20);
  const separators = [',', '\t', ';'];
  for (const line of lines) {
    for (const sep of separators) {
      if (line.includes(sep) && mapHeader(line.split(sep).map(v => v.replace(/"/g, '')))) {
        return delimited(text, sep);
      }
    }
  }
  fail('找不到课表表头。请包含课程名称、日期或星期、开始时间和结束时间，或使用 CSV 模板。');
}

const weekdays = [
  ['0', '7', '日', '天', 'su', 'sun', 'sunday'],
  ['1', '一', 'mo', 'mon', 'monday'], ['2', '二', 'tu', 'tue', 'tues', 'tuesday'],
  ['3', '三', 'we', 'wed', 'wednesday'], ['4', '四', 'th', 'thu', 'thur', 'thurs', 'thursday'],
  ['5', '五', 'fr', 'fri', 'friday'], ['6', '六', 'sa', 'sat', 'saturday']
];
function readDays(value) {
  const days = new Set();
  const text = clean(value).normalize('NFKC').toLowerCase().replace(/(?:星期|周|礼拜)\s*/g, '').replace(/\./g, '');
  for (const part of text.split(/[\s,、;/]+/)) {
    const n = weekdays.findIndex(names => names.includes(part));
    if (n < 0) fail('星期格式不明，请用周一至周日、1–7 或 Mon、Tue 等。');
    days.add(n);
  }
  return days;
}

function weekFilter(value, anchor) {
  if (!value) return () => true;
  if (anchor == null) fail('含周次的课表需要学期开始日期。');
  const text = value.normalize('NFKC').replace(/[\s第周()]/g, '').toLowerCase();
  if (['每', '全', 'all', 'every'].includes(text)) return () => true;
  const allowed = new Set();
  for (const part of text.split(/[,、;]+/)) {
    const match = /^(?:(\d{1,2})(?:[-~至](\d{1,2}))?)?(单|双|odd|even)?$/.exec(part);
    if (!part || !match) fail('无法识别周次，请用 1-16周 或 1-16周(单)。');
    const start = +(match[1] ?? 1), end = +(match[2] ?? match[1] ?? 99);
    if (start < 1 || end < start) fail('请检查周次范围。');
    const odd = ['单', 'odd'].includes(match[3]);
    for (let i = start; i <= end; i++) if (!match[3] || (i % 2 === 1) === odd) allowed.add(i);
  }
  return day => allowed.has(1 + Math.floor((day - monday(anchor)) / (7 * DAY)));
}

function readTable(rows, ctx, epoch, hidden = false) {
  const index = rows.slice(0, 20).findIndex(row => mapHeader(row.cells));
  if (index < 0) fail((hidden ? '已忽略隐藏行列。' : '') + '前 20 行未找到可用课表表头，请参考 CSV 模板。');
  const map = mapHeader(rows[index].cells);
  const mapped = Object.entries(map);
  let clock;
  for (const row of rows.slice(index + 1)) {
    const label = '第 ' + row.number + ' 行';
    const get = key => row.cells[map[key]];
    const str = key => clean(get(key));
    try {
      if (!epoch && row.cells.length > rows[index].cells.length && row.cells.slice(rows[index].cells.length).some(Boolean)) {
        fail('列数超过表头，含分隔符的内容请用双引号包围。');
      }
      for (const [key, col] of mapped) {
        if (row.unsafe?.has(col)) fail('含公式或错误单元格，请粘贴为值后导入。');
        if (row.cells[col] === OVERSIZE && !FIELD_LIMITS[key]) fail('单元格内容过长，请检查分隔符和课程字段。');
      }
      const text = key => get(key) === OVERSIZE ? OVERSIZE : str(key);
      const course = { title: text('title'), location: text('location'), notes: text('notes') };
      if (!course.title) fail('缺少课程名称。');
      validateCourse(course);

      const when = str('when');
      const isDate = /^\d{4}|^\d{1,2}\/\d{1,2}\//.test(when);
      const dayField = str('date') ? 'date' : isDate ? 'when' : !str('days') && !when && str('from') ? 'from' : null;
      const date = dayField ? dateValue(get(dayField), epoch) : null;
      if (dayField && !Number.isFinite(date)) fail('日期无效，请用 YYYY-MM-DD，检查月份及天数。');
      if (dayField === 'from' && str('to') && dateValue(get('to'), epoch) !== date) fail('多日课程请补充星期，或拆成单日。');
      const times = str('range').normalize('NFKC').split(/[-~–—至]|to/i);
      const range = !str('start') && !str('end') && times.length === 2;
      const start = timeValue(range ? times[0] : get('start'), epoch, date);
      const end = timeValue(range ? times[1] : get('end'), epoch, date);
      if (!(start >= 0 && end < 1440 && end > start)) fail('时间无效，请填写同一天的起止时间，如 08:00–09:30。');

      const zone = str('startZone') || str('zone') || str('endZone');
      if (str('endZone') && str('endZone') !== zone) fail('起止时区不同，请先统一时区。');
      if (zone) clock ||= calendarClock(ctx.zone);
      let matched = false;
      function emit(day) {
        if (!zone) { matched = true; ctx.add(course, day, start, end, label); return; }
        const toLocal = minutes => clock.display(clock.instant(day + Math.round(minutes * MINUTE), zone));
        const a = toLocal(start), b = toLocal(end), localDay = midnight(a);
        if ((ctx.from != null && localDay < ctx.from) || (ctx.to != null && localDay > ctx.to)) return;
        matched = true;
        if (localDay !== midnight(b)) { ctx.skip(label + '：转换后跨日，请拆为单日课程。'); return; }
        ctx.add(course, localDay, (a - localDay) / MINUTE, (b - localDay) / MINUTE, label);
      }
      if (date != null) emit(date);
      else {
        if (!str('days') && !when) fail('缺少日期或星期。');
        const days = readDays(str('days') || when);
        const a = str('from') ? dateValue(get('from'), epoch) : ctx.from;
        const b = str('to') ? dateValue(get('to'), epoch) : ctx.to;
        if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) fail('按星期重复需要有效的学期起止日期。');
        // Filtering a semester must not renumber its weeks. Intersect after conversion.
        const padDays = zone ? 2 * DAY : 0;
        const first = Math.max(a, ctx.from == null ? a : ctx.from - padDays);
        const last = Math.min(b, ctx.to == null ? b : ctx.to + padDays);
        if (last - first > 1098 * DAY) fail('学期跨度超过三年，请缩小日期范围。');
        const inWeek = weekFilter(str('weeks'), a);
        for (let day = first; day <= last; day += DAY) {
          if (!days.has(weekday(day))) continue;
          ctx.visit();
          if (!inWeek(day)) continue;
          try { emit(day); }
          catch (error) {
            if (!(error instanceof ClockGap)) throw error;
            matched = true;
            ctx.skip(label + '（' + dateText(day) + '）：' + error.message);
          }
        }
      }
      if (!matched) ctx.skip(label + '：所选日期范围内没有匹配的上课日。');
    } catch (error) { ctx.reject(label, error); }
  }
}

// iCalendar: convert local wall clocks using the browser's time-zone database.
// Recurrence is expanded in the event's own zone, not in the destination zone.
function calendarClock(target, defaultZone) {
  const aliases = new Map([
    ['China Standard Time', 'Asia/Shanghai'], ['Tokyo Standard Time', 'Asia/Tokyo'],
    ['Eastern Standard Time', 'America/New_York'], ['Pacific Standard Time', 'America/Los_Angeles'],
    ['Central Standard Time', 'America/Chicago'], ['Mountain Standard Time', 'America/Denver'],
    ['北京时间', 'Asia/Shanghai'], ['中国标准时间', 'Asia/Shanghai'], ['UTC+08:00', 'Asia/Shanghai'],
    ['GMT Standard Time', 'Europe/London'], ['UTC', 'UTC'], ['GMT', 'UTC']
  ]);
  const formats = new Map();
  function wall(ms, zone) {
    if (zone === 'UTC') return ms;
    if (/^(CST|IST)$/i.test(zone)) fail('时区缩写含义不明确，请使用城市时区名称，例如 Asia/Shanghai。');
    if (!formats.has(zone)) {
      if (formats.size >= 32) fail('时区种类过多，请拆分日历。');
      try {
        formats.set(zone, new Intl.DateTimeFormat('en-GB', {
          timeZone: aliases.get(zone) || zone, hourCycle: 'h23',
          year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
        }));
      } catch { fail('时区无法识别，请改用标准 IANA 时区或 UTC。'); }
    }
    const parts = {};
    for (const { type, value } of formats.get(zone).formatToParts(ms)) parts[type] = +value;
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  }
  function instant(local, zone) {
    let guess = local;
    for (let n = 0; n < 4; n++) {
      const delta = local - wall(guess, zone);
      if (!delta) return guess;
      guess += delta;
    }
    throw new ClockGap('时间落在夏令时跳过的时段，请检查原日历。');
  }
  function stamp(prop, fallback = defaultZone || target, allowDate = false) {
    const m = /^(\d{8})(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/i.exec(prop?.value || '');
    if (!m) fail('日历日期或时间无效。');
    const day = dateValue(m[1]);
    if (!Number.isFinite(day)) fail('日历日期不存在。');
    if (!m[2]) {
      if (allowDate) return { day };
      fail('全天事件没有上课时段，请填写具体时间。');
    }
    if (+m[2] > 23 || +m[3] > 59 || +(m[4] || 0) > 59) fail('日历时间无效。');
    const local = day + (+m[2] * 60 + +m[3]) * MINUTE + +(m[4] || 0) * 1000;
    const zone = m[5] ? 'UTC' : prop.zone || fallback;
    return { local, zone, ms: instant(local, zone) };
  }
  wall(0, target);
  return { stamp, instant, displayIn: wall, display: ms => wall(ms, target) };
}

const unescapeText = s => s.replace(/\\([\\,;nN])/g, (_, c) => /[nN]/.test(c) ? '\n' : c).trim();
const propValue = (event, name) => event[name]?.[0]?.value || '';
const canceled = event => event && /^CANCEL{1,2}ED$/i.test(propValue(event, 'STATUS'));

// Quoted iCalendar parameters may themselves contain a colon (e.g. TZID="UTC+08:00").
function propertyColon(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (!quoted && line[i] === ':') return i;
  }
  return -1;
}

function calendarEvents(text) {
  const lines = text.replace(/\n[ \t]/g, '').split('\n', 60001);
  if (lines.length > 60000) fail('日历行数过多，请只导出需要的学期。');
  const groups = new Map();
  let event, nested = 0, count = 0, method = '', defaultZone;
  for (const line of lines) {
    if (line.length > MAX_FIELD * 4) {
      if (/^(?:ATTACH|X-)/i.test(line)) continue;
      // Text fields are checked per event: one long description must not drop its neighbours.
      if (!/^(?:SUMMARY|LOCATION|DESCRIPTION)[:;]/i.test(line)) fail('日历单行过长，请移除大段描述或附件。');
    }
    const colon = propertyColon(line);
    if (colon < 1) continue;
    const [raw, ...params] = line.slice(0, colon).split(';');
    const key = raw.toUpperCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'BEGIN' && /^VEVENT$/i.test(value)) {
      if (event) fail('日历事件缺少结束标记。');
      if (++count > MAX_ROWS) fail('日历事件超过 5000 条，请分批导入。');
      event = Object.create(null);
      nested = 0;
    } else if (!event) {
      if (key === 'METHOD') method = value.toUpperCase();
      if (key === 'X-WR-TIMEZONE') defaultZone = value;
    } else if (key === 'END' && /^VEVENT$/i.test(value)) {
      if (nested) fail('日历事件包含未闭合的子组件。');
      const uid = propValue(event, 'UID') || Symbol();
      if (!groups.has(uid)) groups.set(uid, []);
      groups.get(uid).push(event);
      event = null;
    } else if (key === 'BEGIN') nested++;
    else if (key === 'END') nested--;
    else if (!nested && /^(?:DTSTART|DTEND|DURATION|SUMMARY|LOCATION|DESCRIPTION|STATUS|UID|SEQUENCE|DTSTAMP|LAST-MODIFIED|RRULE|RDATE|EXDATE|EXRULE|RECURRENCE-ID)$/.test(key)) {
      const tz = params.find(p => /^TZID=/i.test(p));
      const zone = tz?.slice(5).replace(/^"|"$/g, '');
      const range = params.some(p => /^RANGE=/i.test(p));
      (event[key] ||= []).push({ value, zone, range });
    }
  }
  if (event) fail('日历事件不完整，缺少 END:VEVENT。');
  if (method === 'CANCEL') fail('这是取消通知，没有可新增的课程。');
  if (!count) fail('日历中没有找到 VEVENT 课程事件。');
  return { groups, defaultZone };
}

// Resolve revisions only after the master zone is known. A UTC and a TZID spelling
// of the same original start identify one occurrence, even when it was moved.
function latest(old, event) {
  if (!old) return event;
  const revision = e => Number(propValue(e, 'SEQUENCE')) || 0;
  const stamp = e => propValue(e, 'LAST-MODIFIED') || propValue(e, 'DTSTAMP');
  if (revision(old) !== revision(event)) return revision(old) > revision(event) ? old : event;
  if (stamp(old) && stamp(event) && stamp(old) !== stamp(event)) return stamp(old) > stamp(event) ? old : event;
  return canceled(old) ? old : event;
}

function revisions(events, clock) {
  let main;
  const changed = new Map();
  for (const event of events) if (!event['RECURRENCE-ID']) main = latest(main, event);
  if (canceled(main)) return { main, changed: [] };
  let zone;
  for (const event of events) {
    const rid = event['RECURRENCE-ID']?.[0];
    if (!rid) continue;
    if (rid.range) fail('暂不支持批量改期 THISANDFUTURE，已跳过整组重复事件。');
    if (event['RECURRENCE-ID'].length !== 1 || !rid.value) fail('重复事件标识无效，已跳过该组。');
    if (main && !zone) zone = clock.stamp(main.DTSTART?.[0]).zone;
    const when = clock.stamp(rid, zone, true);
    const key = when.day == null ? when.ms : 'day:' + when.day;
    changed.set(key, latest(changed.get(key), event));
  }
  return { main, changed: [...changed.values()] };
}

function weeklyRule(text, start, clock, ctx) {
  const values = Object.create(null);
  for (const part of text.toUpperCase().split(';')) {
    if (!part) continue;
    const [key, value, extra] = part.split('=');
    if (extra != null || !value || values[key] || !/^(FREQ|INTERVAL|BYDAY|COUNT|UNTIL|WKST|BYHOUR|BYMINUTE|BYSECOND)$/.test(key)) {
      fail('含未支持的重复规则，请改用简单的每周循环；相关改期也已跳过。');
    }
    values[key] = value;
  }
  if (values.FREQ !== 'WEEKLY') fail('暂时只支持每周循环，其他频率请展开为单次课程，相关改期也已跳过。');
  // Some exporters repeat DTSTART's clock fields verbatim. Do not invent extra
  // occurrences when they differ or when several hours/minutes are specified.
  const time = new Date(start.local);
  for (const [key, value] of [['BYHOUR', time.getUTCHours()], ['BYMINUTE', time.getUTCMinutes()], ['BYSECOND', time.getUTCSeconds()]]) {
    if (values[key] && (!/^\d{1,2}$/.test(values[key]) || +values[key] !== value)) {
      fail('重复规则 ' + key + ' 不支持多个时段或改变开始时刻，已跳过该组。');
    }
  }
  const number = value => {
    if (!/^[1-9]\d{0,7}$/.test(value)) fail('重复次数或间隔无效。');
    return +value;
  };
  const interval = number(values.INTERVAL || '1');
  const count = values.COUNT ? number(values.COUNT) : Infinity;
  const until = values.UNTIL ? clock.stamp({ value: values.UNTIL }, start.zone, true) : null;
  if (!until && count === Infinity && ctx.to == null) fail('每周循环没有结束条件，请设置学期结束日期。');
  const dayCode = s => {
    const n = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(s);
    if (n < 0) fail('每周循环中的星期无效。');
    return n;
  };
  const wkst = dayCode(values.WKST || 'MO');
  const origin = start.local - ((weekday(start.local) - wkst + 7) % 7) * DAY;
  const days = values.BYDAY ? values.BYDAY.split(',').map(dayCode) : [weekday(start.local)];
  const offsets = [...new Set(days.map(n => (n - wkst + 7) % 7))].sort((a, b) => a - b);
  const stop = Math.min(Date.UTC(9999, 11, 31), ctx.to == null ? Infinity : ctx.to + 2 * DAY,
    until?.day ?? (until ? until.ms + 2 * DAY : Infinity));
  return function expand(emit, onGap) {
    // Jump over complete weeks outside the requested window. Account for COUNT,
    // including a partial first week; allow two days for zone and date-line shifts.
    const stride = 7 * interval * DAY;
    const jump = ctx.from == null ? 0 : Math.max(0, Math.floor((ctx.from - 2 * DAY - midnight(origin)) / stride));
    const beforeFirst = offsets.filter(n => origin + n * DAY < start.local).length;
    let n = jump ? jump * offsets.length - beforeFirst : 0;
    for (let week = origin + jump * stride; midnight(week) <= stop && n < count; week += stride) {
      for (const offset of offsets) {
        const local = week + offset * DAY;
        if (local < start.local) continue;
        if (midnight(local) > stop || n >= count) return;
        ctx.visit();
        let ms;
        try { ms = clock.instant(local, start.zone); }
        catch (error) {
          if (!(error instanceof ClockGap)) throw error;
          // Omit just this unavailable slot without discarding the following weeks.
          n++;
          onGap(error);
          continue;
        }
        if (until?.ms != null && ms > until.ms) return;
        n++;
        emit(ms, local);
      }
    }
  };
}

function readEvent(event, exceptions, label, clock, ctx) {
  if (canceled(event)) { ctx.skip(label + '：已取消。'); return; }
  const field = key => unescapeText(propValue(event, key));
  const course = { title: field('SUMMARY'), location: field('LOCATION'), notes: field('DESCRIPTION') };
  if (!course.title) fail('缺少课程名称 SUMMARY。');
  validateCourse(course);
  if (!event.DTSTART) fail('缺少开始时间 DTSTART。');
  if (event.EXRULE || event.RRULE?.length > 1 || event.DTSTART.length > 1) fail('含不支持的复合重复规则。');
  const start = clock.stamp(event.DTSTART[0]);
  let duration;
  if (event.DTEND) duration = clock.stamp(event.DTEND[0], start.zone).ms - start.ms;
  else {
    const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(propValue(event, 'DURATION'));
    if (!match) fail('请提供结束时间 DTEND 或课长 DURATION。');
    duration = ((+(match[1] || 0) * 60 + +(match[2] || 0)) * 60 + +(match[3] || 0)) * 1000;
  }
  if (!(duration > 0 && duration < DAY)) fail('课程时长无效或超过一天。');
  const excluded = new Set(), dates = new Set(), additions = [];
  for (const prop of [...(event.EXDATE || []), ...exceptions]) {
    for (const value of prop.value.split(',')) {
      ctx.visit();
      const when = clock.stamp({ ...prop, value }, start.zone, true);
      if (when.day != null) dates.add(when.day);
      else excluded.add(when.ms);
    }
  }
  for (const prop of event.RDATE || []) {
    for (const value of prop.value.split(',')) {
      ctx.visit();
      additions.push(clock.stamp({ ...prop, value }, start.zone).ms);
    }
  }
  const emitted = new Set();
  let matched = false;
  function emit(ms, local) {
    if (emitted.has(ms)) return;
    emitted.add(ms);
    const a = clock.display(ms);
    const day = midnight(a);
    if ((ctx.from != null && day < ctx.from) || (ctx.to != null && day > ctx.to)) return;
    matched = true;
    if (excluded.has(ms) || dates.has(midnight(local))) { ctx.skip(); return; }
    const b = clock.display(ms + duration);
    if (day !== midnight(b)) { ctx.skip(label + '：转换后跨日，请拆为单日课程。'); return; }
    ctx.add(course, day, (a - day) / MINUTE, (b - day) / MINUTE, label);
  }
  if (event.RRULE) {
    const expand = weeklyRule(propValue(event, 'RRULE'), start, clock, ctx);
    expand(emit, error => { matched = true; ctx.skip(label + '：' + error.message); });
  } else emit(start.ms, start.local);
  for (const ms of additions) emit(ms, clock.displayIn(ms, start.zone));
  if (!matched) ctx.skip(label + '：所选学期没有匹配的上课日。');
}

function readCalendar(text, ctx) {
  const { groups, defaultZone } = calendarEvents(text);
  const clock = calendarClock(ctx.zone, defaultZone);
  let number = 0;
  for (const group of groups.values()) {
    const label = '日历事件 ' + (++number);
    let main, changed;
    try {
      ({ main, changed } = revisions(group, clock));
      if (main) readEvent(main, changed.map(event => event['RECURRENCE-ID'][0]), label, clock, ctx);
    } catch (error) {
      // An unsupported master must not turn its detached edits into standalone lessons.
      ctx.reject(label, error);
      continue;
    }
    for (const event of changed) {
      if (main && canceled(event)) continue;
      const exceptionLabel = label + '（例外）';
      try { readEvent(event, [], exceptionLabel, clock, ctx); }
      catch (error) { ctx.reject(exceptionLabel, error); }
    }
  }
}

// XLSX is a ZIP of XML parts. Index the directory, but inflate only the small allowlisted parts.
// Never follow hyperlinks, external relationships or formula references.
function crc32(bytes) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let bits = i;
    for (let j = 0; j < 8; j++) bits = (bits >>> 1) ^ (bits & 1 ? 0xedb88320 : 0);
    table[i] = bits;
  }
  let crc = -1;
  for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
  return (crc ^ -1) >>> 0;
}

function workbookParts(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = i => view.getUint16(i, true);
  const u32 = i => view.getUint32(i, true);
  const invalid = () => fail('XLSX 文件损坏、加密或结构不受支持，请另存为普通 XLSX 或 CSV。');
  let end = bytes.length - 22;
  const min = Math.max(0, end - 65535);
  while (end >= min && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
  if (end < min || u32(end + 4) || u16(end + 8) !== u16(end + 10)) invalid();
  const count = u16(end + 10);
  if (count > 512) fail('工作簿内文件太多，请将课表单独另存。');
  let pos = u32(end + 16);
  const directory = pos;
  if (pos + u32(end + 12) !== end) invalid();
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || u32(pos) !== 0x02014b50) invalid();
    const length = u16(pos + 28);
    const next = pos + 46 + length + u16(pos + 30) + u16(pos + 32);
    if (next > end || length > 1024 || u16(pos + 8) & 1) invalid();
    const name = decode(bytes.subarray(pos + 46, pos + 46 + length), true);
    if (/vbaProject\.bin$|^xl\/macrosheets\//i.test(name)) fail('不读取含宏的文件，请导出不含宏的 XLSX 或 CSV。');
    if (entries.has(name)) invalid();
    entries.set(name, pos);
    pos = next;
  }
  let remaining = 8 * 1024 * 1024;
  return async function read(name, optional = false) {
    const entry = entries.get(name);
    if (optional && entry == null) return null;
    if (entry == null) invalid();
    const size = u32(entry + 24), compressed = u32(entry + 20);
    const method = u16(entry + 10), offset = u32(entry + 42);
    if (size > remaining || size > 5 * 1024 * 1024) fail('工作表解压后过大，请精简或拆分文件。');
    remaining -= size;
    if (offset + 30 > directory || u32(offset) !== 0x04034b50 || u16(offset + 8) !== method || u16(offset + 6) & 1) invalid();
    const start = offset + 30 + u16(offset + 26) + u16(offset + 28);
    if (start + compressed > directory || decode(bytes.subarray(offset + 30, offset + 30 + u16(offset + 26)), true) !== name) invalid();
    let data = bytes.subarray(start, start + compressed);
    if (method === 8) {
      let inflater;
      try { inflater = new DecompressionStream('deflate-raw'); }
      catch { fail('此浏览器不支持 XLSX 解压，请在表格软件中另存为 CSV。'); }
      const reader = new Blob([data]).stream().pipeThrough(inflater).getReader();
      const out = new Uint8Array(size);
      let used = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (used + value.length > size) { await reader.cancel(); invalid(); }
          out.set(value, used);
          used += value.length;
        }
      } catch { invalid(); }
      if (used !== size) invalid();
      data = out;
    } else if (method !== 0 || compressed !== size) invalid();
    if (crc32(data) !== u32(entry + 16)) invalid();
    const xml = decode(data, true).replace(/^\s*<\?xml\s[^?]*\?>/i, '');
    if (/<!DOCTYPE|<!ENTITY|<\?/i.test(xml)) fail('工作簿含不支持的 XML 声明或外部实体。');
    let tags = 0;
    for (let i = 0; i < xml.length; i++) {
      if (xml[i] === '<' && ++tags > 250000) fail('工作表内容过多，请拆分后导入。');
    }
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagNameNS('*', 'parsererror').length) invalid();
    return doc;
  };
}

const elements = (node, name) => node.getElementsByTagNameNS('*', name);
function cellText(node) {
  const text = [...elements(node, 't')].map(t => t.textContent).join('');
  return text.length > MAX_FIELD ? OVERSIZE : text;
}

const flag = value => /^(?:1|true|on)$/i.test(clean(value));
const zeroSize = (element, name) => element.hasAttribute(name) && Number(element.getAttribute(name)) === 0;

// Excel's hidden/filtered rows and column spans are not consent to share text.
// Use sheet column coordinates, not the number of visible or non-empty cells.
function hiddenColumns(doc) {
  const hidden = new Uint8Array(128);
  for (const col of elements(doc, 'col')) {
    if (!flag(col.getAttribute('hidden')) && !zeroSize(col, 'width')) continue;
    const first = Number(col.getAttribute('min')), last = Number(col.getAttribute('max'));
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first) {
      fail('工作表的隐藏列范围无效，请先另存为仅含可见课程的新表。');
    }
    hidden.fill(1, first - 1, last);
  }
  return hidden;
}

async function readWorkbook(bytes, ctx) {
  const read = workbookParts(bytes);
  const book = await read('xl/workbook.xml');
  const rels = await read('xl/_rels/workbook.xml.rels');
  const epoch = /^(1|true)$/i.test(elements(book, 'workbookPr')[0]?.getAttribute('date1904')) ? 1904 : 1900;
  const sheets = [...elements(book, 'sheet')];
  const sheet = sheets.find(s => !s.getAttribute('state') || s.getAttribute('state') === 'visible');
  if (!sheet) fail('工作簿没有可见工作表。');
  if (sheets.length > 1) ctx.warn('仅导入第一张可见工作表，其他表请分别导入。');
  const id = [...sheet.attributes].find(a => a.localName === 'id')?.value;
  const rel = [...elements(rels, 'Relationship')].find(r => r.getAttribute('Id') === id);
  const target = rel?.getAttribute('Target')?.replace(/^\/xl\//, '');
  if (!/^worksheets\/[\w-]+\.xml$/.test(target) || /^external$/i.test(rel.getAttribute('TargetMode'))) {
    fail('只支持工作簿内的普通工作表，不读取外部链接。');
  }
  const strings = await read('xl/sharedStrings.xml', true);
  const shared = strings ? [...elements(strings, 'si')] : [];
  const decoded = new Map();
  const doc = await read('xl/' + target);
  const rows = [];
  let count = 0;
  const data = elements(doc, 'sheetData')[0];
  if (!data) fail('工作表缺少数据区域。');
  const hidden = hiddenColumns(doc);
  const defaultHidden = flag(elements(doc, 'sheetFormatPr')[0]?.getAttribute('zeroHeight'));
  let hiddenRows = 0, ordinal = 0;
  if (hidden.includes(1)) ctx.warn('已忽略隐藏列（包括零宽列），其中的内容不会导入。');
  for (const row of data.children) {
    if (row.localName !== 'row') continue;
    ordinal++;
    const visibility = row.getAttribute('hidden');
    if (flag(visibility) || (defaultHidden && visibility == null) || zeroSize(row, 'ht')) {
      if (row.childElementCount) { hiddenRows++; ctx.skip(); }
      continue;
    }
    const cells = [], unsafe = new Set();
    let next = 0;
    for (const cell of row.children) {
      if (cell.localName !== 'c') continue;
      if (++count > MAX_CELLS) fail('工作表单元格过多，请仅保留课程相关列。');
      const ref = cell.getAttribute('r');
      const letters = ref && /^([A-Z]{1,3})\d+$/i.exec(ref)?.[1];
      if (ref && !letters) fail('工作表列坐标无效，请另存为普通 XLSX。');
      const col = letters ? [...letters.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : next;
      next = col + 1;
      if (hidden[col]) continue;
      const type = cell.getAttribute('t');
      const raw = elements(cell, 'v')[0]?.textContent || '';
      if (elements(cell, 'f').length || type === 'e') { unsafe.add(col); continue; }
      if (!raw && type !== 'inlineStr') continue;
      if (col > 127) fail('工作表列数超出范围。');
      if (raw.length > MAX_FIELD) cells[col] = OVERSIZE;
      else if (type === 'inlineStr') cells[col] = cellText(cell);
      else if (type === 's') {
        if (!/^\d+$/.test(raw) || !shared[+raw]) fail('工作簿的共享文本索引无效。');
        // Do not resolve the shared-string content of skipped rows/columns.
        if (!decoded.has(+raw)) decoded.set(+raw, cellText(shared[+raw]));
        cells[col] = decoded.get(+raw);
      } else if ((!type || type === 'n') && Number.isFinite(+raw)) cells[col] = +raw;
      else cells[col] = raw;
    }
    if (unsafe.size || cells.some(c => clean(c))) rows.push({ number: Number(row.getAttribute('r')) || ordinal, cells, unsafe });
    if (rows.length > MAX_ROWS) fail('课表超过 5000 行，请拆分后导入。');
  }
  if (hiddenRows) ctx.warn('已跳过 ' + hiddenRows + ' 个隐藏行（包括筛选隐藏和零高行）。');
  readTable(rows, ctx, epoch, hiddenRows > 0 || hidden.includes(1));
}

/**
 * Parse a user-selected File locally; return a preview only. No IDs, merging or persistence.
 * startDate/endDate are inclusive in the output zone. Week 1 contains startDate (Monday first).
 * skipped counts rejected rows/events, excluded occurrences and overflow; warnings are plain text.
 * A fatal format error returns no items. A bounded preview includes an explicit limit warning.
 */
export async function parseTimetable(file, options = {}) {
  let ctx;
  try {
    ctx = makeContext(options);
    if (!file || typeof file.arrayBuffer !== 'function') fail('请选择 CSV、TSV、ICS 或 XLSX 课表文件。');
    if (!file.size) fail('文件是空的，请重新选择课表。');
    if (file.size > MAX_FILE) fail('课表超过 5 MB，请拆分后再导入。');
    const name = file.name || '';
    if (/\.(xls|xlsm|xlsb|xltm|ods)$/i.test(name)) fail('不读取旧版、宏或其他工作簿，请另存为普通 XLSX 或 CSV。');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== file.size) fail('文件读取不完整，请重新选择。');
    const zip = bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4;
    if (zip || /\.xlsx$/i.test(name)) {
      if (!zip) fail('这不是可读取的 XLSX 文件，请确认未加密或另存为 CSV。');
      await readWorkbook(bytes, ctx);
    } else {
      const text = decode(bytes).replace(/\r\n?/g, '\n').trim();
      if (!text || text.includes('\0')) fail('文件为空或不是文本课表，请检查文件类型。');
      if (/\.(ics|ical|ifb|icalendar)$/i.test(name) || /^BEGIN:(VCALENDAR|VEVENT)/im.test(text)) readCalendar(text, ctx);
      else readTable(readTextTable(text), ctx);
    }
    return ctx.finish();
  } catch (error) {
    if (ctx && error instanceof VisitLimit) {
      ctx.skip();
      return ctx.finish(true);
    }
    return { items: [], warnings: [reason(error)], skipped: 0 };
  }
}
