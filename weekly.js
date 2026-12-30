(function (root) {
  'use strict';

  // Stored alongside each day's totals. Never save definitions or user input.
  const MAX_ITEMS = 80;
  function miss(entry, source, id, count = 1) {
    const list = entry.misses ||= [];
    const row = list.find(item => item[0] === source && item[1] === id);
    if (row) row[2] += count;
    else if (list.length < MAX_ITEMS) list.push([source, id, count]);
  }
  function restore(entry, raw, known) {
    if (!Array.isArray(raw)) return;
    let left = entry.attempts - entry.correct;
    for (const row of raw.slice(0, MAX_ITEMS)) {
      if (!Array.isArray(row) || row.length !== 3) continue;
      const [source, id, n] = row;
      if (!Number.isSafeInteger(n) || n < 1 || n > left || !known(source, id)) continue;
      miss(entry, source, id, n);
      left -= n;
    }
  }
  const shift = (date, n) => new Date(Date.parse(date + 'T00:00Z') + n * 86400000).toISOString().slice(0, 10);
  function trim(log, date) {
    const cutoff = shift(date, -55);
    for (const key of Object.keys(log)) if (key < cutoff) delete log[key].misses;
  }
  const keyOf = (source, id) => JSON.stringify([source, id]);
  const sum = (days, field) => days.reduce((s, d) => s + d[field], 0);
  function totals(days) {
    const attempts = sum(days, 'attempts'), correct = sum(days, 'correct'), activeMs = sum(days, 'activeMs');
    return {days, attempts, correct, activeMs, minutes: Math.round(activeMs / 60000),
      accuracy: attempts ? correct / attempts : null, newWords: sum(days, 'newWords'),
      remembered: sum(days, 'remembered'), madeUp: sum(days, 'madeUp'),
      studyDays: days.filter(d => d.active).length, legacy: days.some(d => d.legacy)};
  }

  // Compare an unfinished week with the same weekdays one week earlier.
  function build({today, offset = 0, log, activity, makeups = {}, words}) {
    const monday = shift(today, -((new Date(today + 'T00:00Z').getUTCDay() + 6) % 7));
    const start = shift(monday, 7 * Math.min(0, Math.trunc(offset)));
    const end = shift(start, 6);
    const rows = new Map(), misses = new Map();
    for (let i = -7; i < 7; i++) {
      const date = shift(start, i), future = date > today;
      const entry = future ? {} : log[date] || {};
      const {attempts = 0, correct = 0, activeMs = 0} = entry;
      const recorded = !future && activity(date);
      const madeUp = !future && !recorded && !attempts && !activeMs ? makeups[date]?.count || 0 : 0;
      rows.set(date, {date, future, attempts, correct, activeMs, activeMinutes: Math.round(activeMs / 60000),
        wrong: attempts - correct, madeUp, newWords: 0, remembered: 0,
        active: !!(recorded || attempts || activeMs || madeUp), legacy: !!recorded && !log[date]});
      if (i >= 0) for (const [source, id, n] of entry.misses || []) {
        const key = keyOf(source, id);
        misses.set(key, (misses.get(key) || 0) + n);
      }
    }
    const mistakes = [];
    let attributed = 0;
    for (const word of words) {
      const first = rows.get(word.first), remembered = rows.get(word.remembered);
      if (first && !first.future) { first.newWords++; first.active = true; }
      if (remembered && !remembered.future) { remembered.remembered++; remembered.active = true; }
      const count = misses.get(keyOf(word.source, word.id)) || 0;
      // A legacy record proves only the date of the last lapse, never a week's count.
      if (count || (word.lapse >= start && word.lapse <= end && word.lapse <= today)) {
        mistakes.push({...word, wrong: count || null});
        attributed += count;
      }
    }
    mistakes.sort((a, b) => b.wrong - a.wrong || a.word.localeCompare(b.word));
    const days = Array.from(rows.values()).slice(7);
    const previous = totals(Array.from(rows.values()).slice(0, days.filter(d => !d.future).length));
    const report = totals(days);
    return {...report, start, end, previous, today, hardest: mistakes.slice(0, 5),
      partial: attributed < report.attempts - report.correct || mistakes.some(w => !w.wrong)};
  }

  const names = ['一','二','三','四','五','六','日'];
  const weekday = (i, current) => `<span class="wk-weekday">${current ? '今<b>天</b>' : '<b>周</b>'+names[i]}</span>`;
  const md = date => `${+date.slice(5,7)}/${+date.slice(8)}`;
  const pct = n => n == null ? '—' : Math.round(n * 100) + '%';
  const minutes = ms => ms > 0 && ms < 60000 ? '<1' : String(Math.round(ms / 60000));
  const duration = ms => ms < 60000 && ms > 0 ? '不足 1 分钟' : `${minutes(ms)} 分钟`;
  function change(r, key) {
    const p = r.previous;
    if (!p.studyDays || p.legacy || r.legacy) return '';
    if (key === 'accuracy' && (r.accuracy === null || p.accuracy === null)) return '暂无可比答题记录';
    const units = {newWords: ' 词', attempts: ' 题', accuracy: ' 个百分点', activeMs: ' 分钟'};
    const value = x => key === 'accuracy' ? Math.round(x * 100) : key === 'activeMs' ? Math.round(x / 60000) : x;
    const delta = value(r[key]) - value(p[key]);
    return !delta ? '与上周同期持平' : `比上周同期 ${delta > 0 ? '+' : '−'}${Math.abs(delta)}${units[key]}`;
  }

  // Day buttons and SVG share the same coordinates, even as the gutter resizes.
  // Height is decorative. Only filled stars denote recorded learning.
  const track = [63, 32, 49, 26, 40, 18, 31];
  const arc = track.reduce((d, y, i) => {
    const x = i * 100 + 50;
    return i ? d + ` C${x-60} ${track[i-1]} ${x-40} ${y} ${x} ${y}` : `M0 78 Q26 ${y} ${x} ${y}`;
  }, '') + ' Q686 31 700 17';
  const trail = `<svg class="wk-ribbon" width="700" height="100" viewBox="0 0 700 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="${arc}" vector-effect="non-scaling-stroke"/>
    <path d="M0 51 Q192 90 384 45 T700 43" vector-effect="non-scaling-stroke"/>
  </svg>`;

  function constellation(days, selected, today) {
    const nodes = days.map((d,i) => {
      const state = d.future ? 'later' : d.madeUp ? 'manual' : d.active ? 'lit' : 'blank';
      const note = d.future ? '尚未开始' : d.madeUp ? '已补记' : d.active ? '有学习记录' : '没有学习记录';
      const current = d.date === today;
      return `<button type="button" class="wk-node" data-week="star${i}" data-light="${state}" style="--orbit-y:${track[i]}%"
        aria-label="${d.date} 周${names[i]}，${note}" aria-pressed="${i===selected}" ${current?'aria-current="date"':''} ${d.future?'disabled':''}>
        <i aria-hidden="true"></i>${weekday(i, current)}
      </button>`;
    }).join('');
    return `<div class="wk-orbit" role="group" aria-label="学习足迹，选择一天查看详情">${trail}${nodes}</div>`;
  }

  function mount(host, {read, practice, escape, lynn = false, view = {}}) {
    const labels = {attempts: '作答', newWords: lynn ? '新认识' : '阅读新词', accuracy: '正确率', activeMs: '学习时长'};
    const unit = {attempts:'题', newWords:'词', accuracy:'', activeMs:'分钟'};
    const metricValue = (d, key) => key === 'accuracy' ? (d.attempts ? d.correct / d.attempts : null) : d[key];
    const display = (v, key) => {
      if (key === 'accuracy') return pct(v);
      if (key === 'activeMs') return minutes(v);
      return v;
    };
    let offset = view.offset || 0, metric = view.metric || 'attempts', selected;
    let r, groups;
    const button = (action, text, attrs = '') => `<button type="button" data-week="${action}" ${attrs}>${text}</button>`;
    // Keep the controls and live region mounted while exploring one report.
    function showDay() {
      const d = r.days[selected];
      const focusDay = d.active ? [
        d.newWords ? `${labels.newWords} ${d.newWords} 词` : '',
        d.attempts ? `答对 ${d.correct}/${d.attempts} 题 · ${pct(d.correct / d.attempts)}` : '',
        d.activeMs ? duration(d.activeMs) : '',
        d.madeUp ? `补记 ${d.madeUp} 词` : ''
      ].filter(Boolean).join('　') || '有学习足迹，暂无答题详情' : '当天没有学习记录';
      for (const detail of host.querySelectorAll('.wk-glimpse, .wk-detail')) {
        detail.querySelector('b').textContent = `${md(d.date)} 周${names[selected]}`;
        detail.querySelector('span').textContent = focusDay;
      }
    }
    function showMetric() {
      const chart = host.querySelector('.wk-bars');
      chart.setAttribute('aria-label', '每日' + labels[metric]);
      const values = r.days.map(day => metricValue(day, metric));
      const maximum = metric === 'accuracy' ? 1 : Math.max(1, ...values);
      r.days.forEach((day, i) => {
        const v = values[i];
        const label = day.future || ((day.legacy || day.madeUp) && !v) ? '—' : display(v, metric);
        const height = v ? Math.max(4, Math.round(v / maximum * 100)) : 0;
        const bar = chart.children[i];
        bar.setAttribute('aria-label', `${day.date}，${day.future ? '尚未开始' : labels[metric]+' '+label+(label === '—' ? '' : unit[metric])}`);
        bar.querySelector('i').style.height = height + '%';
        bar.querySelector('.wk-stick b').textContent = label;
      });
    }
    function draw(focus) {
      const {correct: right, previous} = r;
      const title = offset === 0 ? '本周' : offset === -1 ? '上周' : '那周';
      const metricCards = Object.keys(labels).map(key => {
        const unavailable = (r.legacy || (r.madeUp && !r.attempts && !r.activeMs)) && !r[key] && key !== 'accuracy';
        const value = unavailable ? '—' : display(metricValue(r, key), key);
        return button(key, `<span>${labels[key]}</span><b>${escape(String(value))}<small>${unavailable ? '' : unit[key]}</small></b>
          <span class="wk-diff">${change(r, key)}</span>`, `aria-pressed="${metric === key}"`);
      }).join('');
      const bars = r.days.map((day, i) => button('day'+i,
        `<span class="wk-stick"><i><b></b></i></span>
          ${weekday(i, day.date === r.today)}<small>${md(day.date).replace('/', '/<wbr>')}</small>`,
        `aria-pressed="${selected === i}" ${day.future ? 'disabled' : ''}`)).join('');
      const note = !r.studyDays ? (offset ? '这一周没有学习记录。' : '完成一组练习，回来看看这一周的变化。')
        : r.attempts ? `答对 ${right} / ${r.attempts} 题，正确率 ${pct(r.accuracy)}。`
        : r.madeUp ? `单词补记共 ${r.madeUp} 词。` : '有学习足迹，暂无答题记录。';
      const glimpse = '<b></b><span></span>';
      const help = [lynn ? '新词按各词本首次查看日期统计。' : '新词按阅读组首次答对统计，作答和时长含阅读与听力。',
        r.madeUp ? `补记 ${r.madeUp} 词只计入学习天数。` : '',
        r.legacy ? '部分旧记录仅保留了学习日期。' : '',
        r.remembered ? `有 ${r.remembered} 个词最近一次隔天答对是在这周。` : ''].join('');
      const rows = r.hardest.map((w,i) => `<li><span>0${i+1}</span><div><b>${escape(w.word)}</b>
        <p>${escape(w.meaning)}</p></div><div><strong>${w.wrong ? (r.partial ? '已记错 ' : '错 ')+w.wrong+' 次' : '曾答错'}</strong><small>${escape(w.deck)}</small></div></li>`).join('');
      const actions = groups.map((group,i) => button('review'+i,
        `练${groups.length > 1 ? ' · '+escape(group[0].deck) : '这组'} · ${group.length} 词 ↗`)).join('');
      const top = r.hardest[0];
      const plan = top?.wrong >= 2 ? `下次先练 <b>${escape(top.word)}</b>，隔一天再试着回想词义。` :
        rows ? '先遮住释义回想一遍，明天再试一次。' :
        !r.studyDays ? '先学一小组新词，再试着回想词义。' :
        r.attempts && r.attempts === r.correct ? '这一周全部答对了，下次先试试到期复习。' :
        '下次从到期复习开始，先回想，再看答案。';
      const range = `${startLabel(r.start)} — ${r.start.slice(0,4) !== r.end.slice(0,4) ? startLabel(r.end) : startLabel(r.end).slice(5)}`;
      host.innerHTML = `<div class="wk-toolbar">
        ${button('prev', '‹', 'aria-label="上一周" '+(offset <= -57 ? 'disabled' : ''))}
        <strong aria-live="polite">${range}</strong>
        ${button('next', '›', 'aria-label="下一周" '+(offset === 0 ? 'disabled' : ''))}
        ${button('now', offset ? '回本周' : '本周', offset === 0 ? 'disabled' : '')}
      </div>
      <section class="wk-cover wk-field">
        <div class="wk-summary"><h2>${title}学习了 <em>${r.studyDays}</em> 天</h2><p>${note}</p></div>
        ${constellation(r.days, selected, r.today)}
        <div class="wk-glimpse">${glimpse}</div>
      </section>
      <section class="wk-panel"><div class="wk-label"><h2>每日变化</h2><span>${previous.studyDays && !previous.legacy && !r.legacy ? '对比上周同期' : '点击指标切换图表'}</span></div>
        <div class="wk-metrics" role="group" aria-label="切换图表指标">${metricCards}</div>
        <div class="wk-bars" role="group">${bars}</div>
        <div class="wk-detail" aria-live="polite" aria-atomic="true">${glimpse}</div>
        <p class="wk-help">${help}</p>
      </section>
      <section class="wk-panel"><div class="wk-label"><h2>${rows ? '这一周的易错词' : '下一次练习'}</h2>${rows ? '<span>最多展示 5 词</span>' : ''}</div>
        <p class="wk-plan">${plan}</p>
        ${rows ? `<ol class="wk-list">${rows}</ol><div class="wk-actions">${actions}</div>` : ''}
        ${r.partial ? '<p class="wk-help">部分错题没有逐词记录，仅展示可核实的词和次数。旧记录按最近一次出错日期归入当周。</p>' : ''}
      </section>`;
      showMetric();
      showDay();
      if (focus) {
        const target = host.querySelector(`[data-week="${focus}"]`);
        (target?.disabled ? host.querySelector('[data-week="prev"]:not(:disabled),[data-week="next"]:not(:disabled)') : target)?.focus({preventScroll:true});
      }
    }
    function startLabel(date) { return date.replaceAll('-', '.'); }
    function load(focus) {
      r = read(offset);
      // Returning from a practice group should reopen the day that led to it.
      selected = r.days.findIndex(day => !day.future && day.date === view.returnDate);
      delete view.returnDate;
      if (selected < 0) selected = r.days.findLastIndex(day => day.active);
      if (selected < 0) selected = r.days.findLastIndex(day => !day.future);
      const batches = new Map();
      for (const item of r.hardest) {
        if (!item.meaning && lynn) continue;
        if (!batches.has(item.group)) batches.set(item.group, []);
        batches.get(item.group).push(item);
      }
      groups = Array.from(batches.values());
      draw(focus);
    }
    function select(oldKey, newKey) {
      host.querySelector(`[data-week="${oldKey}"]`).setAttribute('aria-pressed', 'false');
      host.querySelector(`[data-week="${newKey}"]`).setAttribute('aria-pressed', 'true');
    }
    host.onclick = event => {
      const control = event.target.closest('button[data-week]');
      if (!control || control.disabled) return;
      const action = control.dataset.week;
      if (action.startsWith('review')) {
        view.returnDate = r.days[selected].date;
        return practice(groups[+action.slice(6)]);
      }
      if (['prev','next','now'].includes(action)) {
        view.offset = offset = action === 'now' ? 0 : offset + (action === 'prev' ? -1 : 1);
        return load(action);
      }
      if (action.startsWith('day') || action.startsWith('star')) {
        const next = Number(action.at(-1));
        if (selected === next) return;
        select('day'+selected, 'day'+next);
        select('star'+selected, 'star'+next);
        selected = next;
        showDay();
      } else if (metric !== action) {
        select(metric, action);
        view.metric = metric = action;
        showMetric();
      }
    };
    load();
  }

  const api = {miss, restore, trim, build, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StudyWeek = api;
})(typeof window !== 'undefined' ? window : globalThis);
