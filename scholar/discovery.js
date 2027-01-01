// Exploration prompts, not programme, admissions or subject-ranking predictions.
// No user text is interpolated: interests select fixed phrases on this device.
const text = v => typeof v === 'string' ? v.trim() : '';
const key = v => text(v).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const schoolId = v => text(v).replace(/^https:\/\/ror\.org\/(0[a-z0-9]{6}\d\d)\/?$/, '$1');
const regions = new Map([
  ['美国','us','usa','unitedstates','unitedstatesofamerica'], ['英国','uk','gb','unitedkingdom'],
  ['中国','cn','china','中国大陆'], ['加拿大','ca','canada'], ['澳大利亚','au','australia','澳洲'],
  ['新加坡','sg','singapore'], ['中国香港','香港','hk','hongkong'], ['中国澳门','澳门','mo','macao'],
  ['中国台湾','台湾','tw','taiwan'], ['新西兰','nz','newzealand'], ['瑞士','ch','switzerland']
].flatMap(([label,...aliases]) => aliases.map(alias => [alias,label])));
const region = v => regions.get(key(v)) || key(v);

// The second pattern only detects words in a public institutional name. It
// suggests a place to look, never whether a particular degree is offered.
const topics = [
  ['计算机与数据', /计算机|编程|软件|信息学|算法|数据科学|人工智能|\b(cs|ai|computer|computing|informatics|programming|software|data science|machine learning|artificial intelligence)\b/i,
    /信息|科技|理工|计算机|智能|technology|computing|informatics|artificial intelligence/i, '编程、算法或数据分析'],
  ['工程', /工程|机械|电子|电气|机器人|自动化|土木|航空|材料|\b(engineering|robotics?|frc|vex|ee|mech|mechanical|electrical|civil|materials)\b/i,
    /工程|理工|工业|科技|电子|engineering|technolog|technical|polytech/i, '设计、搭建或工程实验'],
  ['经济与管理', /经济|金融|商科|商业|工商|管理|会计|营销|\b(business|economics?|finance|accounting|management|marketing)\b/i,
    /经济|金融|商学|管理|business|economics?|management|finance/i, '经济、财务或管理案例'],
  ['生命与健康', /医学|药学|护理|健康|生物|生命科学|\b(medicine|medical|biology|biological|health|nursing|pharmacy)\b/i,
    /医科|医学|健康|生物|medical|medicine|health|biology/i, '生命科学、健康或实验方法'],
  ['人文与社会', /社会|教育|语言|历史|政治|文学|心理|法律|法学|\b(social|humanities|history|education|psychology|law|literature|politics)\b/i,
    /教育|社会|法律|education|social|humanities|\blaw\b/i, '文本研读、调查或社会议题'],
  ['自然科学与数学', /数学|物理|化学|统计|科学|环境|地质|天文|\b(math|mathematics|physics|chemistry|statistics|stats|science|environmental)\b/i,
    /科学|科技|理工|science|technolog/i, '实验、建模或定量分析'],
  ['艺术与设计', /艺术|美术|设计|建筑|音乐|传媒|绘画|\b(arts?|design|architecture|music|media|film)\b/i,
    /艺术|设计|建筑|音乐|\barts?\b|design|architecture|music/i, '创作、设计或作品评议']
];
const topicFor = value => topics.find(t => t[1].test(text(value).normalize('NFKC')));
const experiences = new Set(['course','project','competition','enrichment']);

function preferences(items, rows, focus) {
  const names = new Map();
  // Legacy manual goals have no schoolId. Never guess between ambiguous aliases.
  for (const [id,s] of rows) {
    for (const label of [s.name,s.zh,s.localName,...(Array.isArray(s.aliases) ? s.aliases : [])]) {
      const k = key(label);
      if (k) names.set(k, names.has(k) && names.get(k) !== id ? null : id);
    }
  }
  const enrolled = new Set(), countries = new Set(), majors = new Map(), background = new Map();
  let projects = false;
  for (const x of items) {
    const goal = x?.kind === 'university';
    if (goal) {
      const id = schoolId(x.schoolId) || names.get(key(x.title));
      if (id) enrolled.add(id);
      const c = region(rows.get(id)?.country || x.country);
      if (c) countries.add(c);
    } else if (!experiences.has(x?.kind)) continue;
    else if (x.kind === 'project' || x.kind === 'competition') projects = true;
    const t = topicFor(goal ? x.major : x.title);
    const counts = goal ? majors : background;
    if (t) counts.set(t, (counts.get(t) || 0) + 1);
  }
  const explicit = topicFor(focus);
  let topic = explicit, best = 0;
  if (!explicit) {
    for (const t of topics) {
      const weight = (majors.get(t) || 0) * 3 + Math.min(2, background.get(t) || 0);
      if (weight > best) { best = weight; topic = t; }
    }
  }
  return {enrolled, countries, topic, projects, fromExperience: !explicit && topic && !majors.has(topic)};
}

function calendarDay(day) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text(day))) return NaN;
  const ms = Date.parse(text(day) + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === text(day) ? ms : NaN;
}

// The open snapshot is keyed by bare ROR ID: [Wikidata QID, QS edition, world rank].
// Report verified values only. No comparisons across editions or use as a score.
function worldFact(world, id) {
  if (world?.source !== 'https://www.wikidata.org/wiki/Q1790510' ||
      !Number.isFinite(calendarDay(world.asOf))) return '';
  if (!/^0[a-z0-9]{6}\d\d$/.test(id) || !Object.hasOwn(world.rows || {}, id)) return '';
  const row = world.rows[id];
  if (!Array.isArray(row) || row.length !== 3) return '';
  const [qid, year, rank] = row;
  const asOf = Number(world.asOf.slice(0, 4));
  if (!/^Q[1-9]\d+$/.test(text(qid)) || !Number.isInteger(year) || year < 2004 ||
      year > asOf + 1 || !Number.isInteger(rank) || rank < 1 || rank >= 10000) return '';
  return '开放记录中，QS ' + year + ' 版综合第 ' + rank + ' 位，仅作校级参考。';
}

function describe(entry, pref, slot, options) {
  const {school, id, familiar} = entry;
  const label = text(school.zh) || text(school.name);
  const topic = pref.topic;
  const area = topic ? topic[0] + '相关的' : '本科';
  const route = pref.projects ? [1,0,2] : [0,1,2];
  const [tag, ask, step] = [
    ['入门课程', '有没有适合初学者的课', '在本科课程目录里找一门感兴趣的课，核对开课年级和先修要求'],
    ['实践机会', '的本科生怎样参与实际项目', '在院系或本科项目页面找一个实践机会，查明参与条件和成果形式'],
    ['选课路径', '第一年有哪些选课限制', '找一份本科培养方案，沿着一门进阶课反查前置课程和选课限制']
  ][route[slot % 3]];
  const place = [text(school.country),text(school.city)].filter(Boolean).join(' · ');
  const context = familiar ? '和已有目标同在' + text(school.country) + '，可以对照' :
    pref.fromExperience ? '从已有经历延伸，可以了解' :
    place ? '这所学校位于' + place + '，可以先查查' : '可以先了解';
  const reason = context + area + tag + '。' + worldFact(options.world, id);
  const question = '愿意留出约 30 分钟，看看' + label + ask + '吗？';
  const taskTitle = '探索' + (label.length > 32 ? label.slice(0, 31) + '…' : label) + '：' + tag;
  const interest = topic ? '，以' + topic[3] + '为检索线索' : '';
  const aid = topic === topics[0] && options.cs?.mode === 'link-only' && text(school.csrName)
    ? '另可在 CSRankings 原站查计算机科研记录，不代表本科教学质量。' : '';
  const notes = '用 5 分钟在学校官网确认校区和学年' + interest + '。再用 20 分钟' + step +
    '。最后用 5 分钟记下链接、一条发现和一个待确认的问题；查不到的标为待核实。' + aid;
  return {school, reason, question, taskTitle, notes};
}

// day is supplied by the caller (V1 today() uses Beijing time). No ambient
// clock or randomness. offset is a page, with a partial last page before wrap.
export function discover(schools, items, options = {}) {
  if (!Array.isArray(schools)) return [];
  options ??= {};
  const {day, offset = 0, limit = 3, country, exclude} = options;
  if (!Number.isSafeInteger(limit) || limit < 1) return [];
  const rows = new Map();
  for (const school of schools) {
    const id = schoolId(school?.id);
    if (id && !rows.has(id) && (text(school.name) || text(school.zh))) rows.set(id, school);
  }
  const pref = preferences(Array.isArray(items) ? items : [], rows, options.focus);
  const skip = new Set(Array.isArray(exclude) ? exclude.map(schoolId) : []);
  const filter = region(country), tiers = new Map();
  for (const [id,school] of rows) {
    const c = region(school.country);
    if (pref.enrolled.has(id) || skip.has(id) || (filter && filter !== c)) continue;
    const familiar = pref.countries.has(c);
    const cue = pref.topic?.[2].test(text(school.name) + ' ' + text(school.zh));
    const priority = (familiar ? 4 : 0) + (cue ? 2 : 0);
    if (!tiers.has(priority)) tiers.set(priority, []);
    tiers.get(priority).push({school, id, c, familiar, cue, priority});
  }
  const ordinal = (calendarDay(day) || 0) / 86400000;
  const pool = [];
  for (const group of [...tiers.values()].sort((a,b) => b[0].priority - a[0].priority)) {
    group.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    // A stride coprime to the group size lets every school lead over a cycle.
    const n = group.length, stride = n % 3 ? 3 : n % 5 ? 5 : 1;
    const start = ((ordinal * stride) % n + n) % n;
    pool.push(...group.slice(start), ...group.slice(0, start));
  }
  if (!pool.length) return [];
  const pages = Math.ceil(pool.length / limit);
  const page = Number.isSafeInteger(offset) && offset > 0 ? offset % pages : 0;
  for (let p = 0; p <= page; p++) {
    const used = new Map(), batch = [];
    let usedCue = false;
    while (pool.length && batch.length < limit) {
      // A second school in a preferred region may still win. Cold starts
      // visit different countries before repeating any within the page.
      let best = -Infinity, at = 0;
      for (const [i,entry] of pool.entries()) {
        // A name hint is weak evidence: leave room for general universities.
        const score = entry.priority - 3 * (used.get(entry.c) || 0) - (usedCue && entry.cue ? 3 : 0);
        if (score > best) { best = score; at = i; }
      }
      const [picked] = pool.splice(at, 1);
      used.set(picked.c, (used.get(picked.c) || 0) + 1);
      if (picked.cue) usedCue = true;
      batch.push(picked);
    }
    if (p === page) return batch.map((entry, i) => describe(entry, pref, i, options));
  }
}
