/* ---------- stats: habits, goals and the shape of your vault ----------
   A page of widgets. Show, hide and reorder them with Customize; goals are editable. Everything is computed from your notes
   and Chartroom's own small log. Nothing here changes a note. */
const dayKeys = (n) => { const out = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(key(d)); } return out; };
/* One number per day, for a few different measures. */
function dayCounts(metric) {
  const m = {}, add = (d, n) => { if (d) m[d] = (m[d] || 0) + (n || 1); };
  if (metric === 'words') Object.keys(HABIT().hist).forEach((d) => add(d, HABIT().hist[d].w));
  else if (metric === 'tasks') P.ui.donelog.forEach((e) => add(e.d));
  else if (metric === 'created') P.store.notes().forEach((n) => add(n.cr));
  else P.store.notes().forEach((n) => { add(n.md); if (n.cr !== n.md) add(n.cr); });
  return m;
}
function barsChart(data, hue, fmt, opts) {
  if (opts) return o6BarsChart(data, hue, fmt, opts);
  const max = Math.max(1, ...data.map((d) => d.v));
  const wrap = h('div', { class: 'hub-bars', 'data-hue': hue });
  data.forEach((d, i) => {
    const bar = h('div', { class: 'b', 'data-tip': d.tip || d.l + ': ' + (fmt ? fmt(d.v) : d.v) }, h('i'), h('span', { class: 'l', text: d.show === false ? '' : d.l }));
    bar.querySelector('i').setCssProps({ '--v': Math.round((d.v / max) * 100) + '%' });
    if (d.v === 0) bar.classList.add('zero');
    wrap.append(bar);
  });
  return wrap;
}
/* ----- o6: bar chart with value labels and a dashed goal or baseline line ----- */
/* Which goal a chart uses. kind 'words' and 'tasks' follow the Habits goals by default; the setting can switch to the rolling average, or (words only) a number you type.
   If the chosen goal is missing, the average of the bars on screen is used and labelled "Average". */
function o6Goal(kind, vals) {
  const U = P.ui.stats || {}, src = U.goalSrc || 'habit', avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  let g = 0;
  if (src === 'manual' && kind === 'words') g = Number(U.goalVal) || 0;
  else if (src !== 'avg' && (kind === 'words' || kind === 'tasks')) g = Number((HABIT().goals || {})[kind]) || 0;
  if (g > 0) return { v: g, name: 'Goal', avg: false };
  return avg > 0 ? { v: Math.round(avg * 10) / 10, name: 'Average', avg: true } : null;
}
/* Pick which labels to print, from the measured width: the peak and the latest first, then the rest while there is room. */
function o6Pick(vals, w, chars, minGap) {
  const n = vals.length, pitch = Math.max(1, w / Math.max(1, n)), need = Math.max(minGap || 1, Math.ceil((chars * 6.4 + 6) / pitch)), keep = new Set(), ok = (i) => { for (const k of keep) if (Math.abs(k - i) < need) return false; return true; };
  let pk = -1; vals.forEach((v, i) => { if (v > 0 && (pk < 0 || v >= vals[pk])) pk = i; });
  if (pk >= 0) keep.add(pk);
  for (let i = n - 1; i >= 0; i--) if (vals[i] > 0) { if (ok(i)) keep.add(i); break; }
  for (let i = 0; i < n; i++) if (vals[i] > 0 && ok(i)) keep.add(i);
  return keep;
}
function o6BarsChart(data, hue, fmt, o) {
  const U = P.ui.stats || {}, f = (v) => (fmt ? fmt(v) : String(v)), unit = o.unit || '';
  const g = o.goal && o.goal.v > 0 ? o.goal : null, goalOn = !!g && U.goalOn !== false, labOn = U.lab !== false;
  const max = Math.max(1, ...data.map((d) => d.v), goalOn ? g.v : 0), n = data.length;
  const root = h('div', { class: 'hub-o6-bc', 'data-hue': hue });
  const chart = h('div', { class: 'hub-o6-chart' + (goalOn ? ' hasgoal' : '') }), plot = h('div', { class: 'hub-o6-plot' }), bars = h('div', { class: 'hub-o6-bars', role: 'img', 'aria-label': (o.label || 'Bar chart') + ': ' + n + ' bars' + (goalOn ? ', ' + g.name.toLowerCase() + ' ' + f(g.v) : '') });
  const vls = [], axis = h('div', { class: 'hub-o6-axis', 'aria-hidden': 'true' }), als = [];
  data.forEach((d) => {
    let tip = d.tip || d.l + ': ' + f(d.v);
    if (goalOn) { const dl = Math.round((d.v - g.v) * 10) / 10; tip += ' · ' + (dl > 0 ? '+' : dl < 0 ? '−' : '') + f(Math.abs(dl)) + ' vs ' + g.name.toLowerCase() + ' ' + f(g.v) + (g.avg ? ' (the average moves with the range)' : ''); }
    const vl = h('span', { class: 'vl', text: d.v ? f(d.v) : '', 'aria-hidden': 'true' }), i = h('i');
    i.setCssProps({ '--r': (d.v / max).toFixed(4) });
    const bar = h('div', { class: 'b' + (d.v === 0 ? ' zero' : '') + (goalOn && d.v < g.v ? ' below' : ''), 'data-tip': tip, 'aria-label': tip, tabindex: '0', onclick: () => toast(tip) }, vl, i);
    vls.push(vl); bars.append(bar);
    const al = h('span', { text: d.show === false ? '' : d.l }); als.push(al); axis.append(al);
  });
  plot.append(bars);
  if (goalOn) { const ln = h('div', { class: 'hub-o6-goal', 'aria-hidden': 'true' }); ln.setCssProps({ '--g': (g.v / max).toFixed(4) }); plot.append(ln); }
  chart.append(plot);
  if (goalOn) { const gl = h('div', { class: 'gl', 'data-tip': g.name + ' ' + f(g.v) + (unit ? ' ' + unit : '') + (g.avg ? '. The average of the bars shown, so it moves with the range' : '. Set in Habits and focus settings') }, h('span', { text: g.name }), h('b', { text: f(g.v) })); gl.setCssProps({ '--g': (g.v / max).toFixed(4) }); chart.append(h('div', { class: 'hub-o6-gut' }, gl)); }
  chart.append(axis); root.append(chart);
  const thin = () => {
    const w = plot.clientWidth || 320, vals = data.map((d) => d.v), chars = Math.max(1, ...data.map((d) => (d.v ? f(d.v).length : 0)));
    const keep = labOn ? o6Pick(vals, w, chars, n > 16 ? 3 : 1) : new Set();
    vls.forEach((e, i) => e.classList.toggle('hid', !keep.has(i)));
    const al = Math.max(1, ...data.map((d) => String(d.show === false ? '' : d.l).length)), pitch = w / Math.max(1, n), step = Math.max(1, Math.ceil((al * 6 + 6) / pitch));
    als.forEach((e, i) => e.classList.toggle('hid', (n - 1 - i) % step !== 0));
  };
  thin();
  if (typeof ResizeObserver !== 'undefined') { try { new ResizeObserver(thin).observe(plot); } catch (e) { /* no observer: the first pass stands */ } }
  const below = goalOn ? data.filter((d) => d.v >= g.v).length : 0;
  const tg = (k, label, on, tip) => h('button', { class: 'hub-btn flat sm hub-o6-tog hub-o6-tap' + (on ? ' on' : ''), text: label, 'aria-pressed': on ? 'true' : 'false', 'data-tip': tip, onclick: () => { P.ui.stats[k] = !on; P.saveUi(); P.refresh(); } });
  root.append(h('div', { class: 'hub-o6-tools' },
    h('span', { class: 'hub-faint hub-small', text: goalOn ? below + ' of ' + n + (n === 1 ? ' bar is' : ' bars are') + ' at or above the ' + g.name.toLowerCase() + ' of ' + f(g.v) + (g.avg ? '. Half sit below an average by nature' : '') : '' }),
    h('span', { class: 'sp' }), tg('lab', 'Labels', labOn, labOn ? 'Hide the numbers above the bars' : 'Show the numbers above the bars'), g ? tg('goalOn', g.name === 'Average' ? 'Average' : 'Goal', goalOn, goalOn ? 'Hide the dashed ' + g.name.toLowerCase() + ' line' : 'Show the dashed ' + g.name.toLowerCase() + ' line') : null));
  return root;
}
function hbars(items, hue, onclick) {
  const max = Math.max(1, ...items.map((d) => d.v)), wrap = h('div', { class: 'hub-hbars' });
  items.forEach((d) => {
    const row = h('div', { class: 'r', 'data-hue': d.hue || hue, role: onclick ? 'button' : null, tabindex: onclick ? '0' : null, onclick: onclick ? () => onclick(d) : null }, h('span', { class: 'l', text: d.l }), h('span', { class: 'bar' }, h('i')), h('span', { class: 'v', text: d.v }));
    row.querySelector('i').setCssProps({ '--v': Math.round((d.v / max) * 100) + '%' });
    wrap.append(row);
  });
  return wrap;
}
function heatmap(map, weeks) {
  const grid = h('div', { class: 'hub-heat' }), vals = Object.values(map).sort((a, b) => a - b), q = (p) => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))] : 1);
  const t1 = Math.max(1, q(0.25)), t2 = Math.max(t1 + 1, q(0.5)), t3 = Math.max(t2 + 1, q(0.8));
  const end = new Date(), dow = (end.getDay() + 6) % 7, start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - dow - (weeks - 1) * 7), ml = h('div', { class: 'ml' });
  let lastMonth = -1, lastCol = -9;
  for (let w = 0; w < weeks; w++) {
    const mon = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7);
    if (mon.getMonth() !== lastMonth && w - lastCol >= 3) {
      const lab = h('span', { class: 'm', text: MONTHS[mon.getMonth()].slice(0, 3) + (mon.getMonth() === 0 || w === 0 ? ' ' + mon.getFullYear() : '') });
      lab.setCssProps({ '--c': w + 1 }); ml.append(lab); lastCol = w;
    }
    lastMonth = mon.getMonth();
    for (let d = 0; d < 7; d++) {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d), k = key(day), n = map[k] || 0;
      if (day > end) { grid.append(h('span', { class: 'c future' })); continue; }
      grid.append(h('span', { class: 'c', 'data-l': n === 0 ? 0 : n <= t1 ? 1 : n <= t2 ? 2 : n <= t3 ? 3 : 4, 'data-tip': day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ': ' + n, onclick: () => { P.ui.cal.sel = k; P.ui.cal.y = day.getFullYear(); P.ui.cal.m = day.getMonth(); P.saveUi(); } }));
    }
  }
  ml.setCssProps({ '--w': weeks });
  return h('div', { class: 'hub-heatx' }, h('span'), ml, h('div', { class: 'dl' }, ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((t) => h('span', { text: t }))), grid);
}
function goalsEditor() {
  const G = HABIT().goals, row = (k, label, unit) => h('label', { class: 'hub-goal' }, h('span', { text: label }), h('input', { type: 'number', min: '1', max: '99999', value: String(G[k]), 'aria-label': label, onchange: (e) => { const v = Math.max(1, Math.round(Number(e.target.value) || G[k])); G[k] = v; P.saveUi(); P.habitTick(); P.refresh(); } }), h('span', { class: 'hub-muted hub-small', text: unit }));
  return h('div', { class: 'hub-goals' }, row('words', 'Write', 'words a day'), row('read', 'Read', 'minutes a day'), row('tasks', 'Finish', 'tasks a day'));
}
function healthWidget(B) {
  const rows = healthStats(), U = P.ui.rv || (P.ui.rv = { open: {} }), grid = h('div', { class: 'hub-hw' });
  rows.forEach((r) => {
    const o = U.open[r.k];
    grid.append(h('div', { class: 'hc' + (o ? ' open' : ''), 'data-hue': r.hue },
      h('div', { class: 'top' }, h('span', { class: 'hub-rgw', 'data-hue': r.hue }, progressRing(r.pct / 100, 60), h('b', { class: 'pc', text: r.pct + '%' })), h('div', { class: 'tx' }, h('b', { text: r.label }), h('div', { class: 'hub-muted hub-small', text: r.miss.length ? r.miss.length + ' of ' + r.of + ' are missing it' : 'All covered' }))),
      h('div', { class: 'hub-muted hub-small', text: r.tip }),
      h('div', { class: 'hub-chips' }, r.miss.length ? h('button', { class: 'hub-btn', text: o ? 'Hide notes' : 'Show 8 notes', onclick: () => { U.open[r.k] = !o; P.saveUi(); P.refresh(); } }) : null,
        r.k === 'linked' ? h('button', { class: 'hub-btn', text: 'Open Weave', onclick: () => B.go('weave') }) : null, r.k === 'cat' ? aiButton('tidy', null, 'Suggest') : null,
        r.k === 'clip' ? h('button', { class: 'hub-btn', text: 'Open reading', onclick: () => { P.ui.lensKey = 'reading'; B.go('lenses'); } }) : null),
      o ? h('ul', { class: 'hub-rows' }, r.miss.slice(0, 8).map((n) => { const hint = r.k === 'cat' ? hintCategory(n) : ''; return h('li', null, h('span', { class: 'tx' }, cell(n, 't')), hint ? h('span', { class: 'hub-muted hub-small', text: 'looks like ' + hint }) : null, h('span', { class: 'rt', text: rel(n.md) })); })) : null));
  });
  return h('div', null, grid, h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Chartroom only shows this. To fill a gap, open the note and add the property, or ask the assistant to suggest one and approve each change.' }));
}
const STATS_REG = [
  { id: 'rhythm', label: 'Goals and streaks', span: 'w12', tip: 'Today against your writing, reading and finishing goals', build: (B) => {
    const items = rhythmItems(), any = habitStreak('any');
    return section({ hue: 'butter', icon: 'target', title: 'Goals and streaks', count: any ? any + '-day streak' : 'no streak yet', body: [
      h('div', { class: 'hub-bigrings' }, items.map((it) => h('div', { class: 'br', 'data-hue': it.hue }, ringWithIcon(it, 84), h('div', { class: 'tx' }, h('div', { class: 'n' }, h('b', { text: it.val }), ' / ' + it.goal), h('div', { class: 'hub-muted hub-small', text: it.unit + ' today' }), h('div', { class: 'hub-small', text: it.streak ? it.streak + '-day streak' : 'No streak yet' }))))),
      h('div', { class: 'hub-sub3 hub-gap2', text: 'Your daily goals' }), goalsEditor(),
      h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Writing counts words you type in a note you have open. Reading counts time on notes in your reading list and anything you mark read. Finishing counts tasks ticked in your queue. A streak is days in a row that met the goal.' })] });
  } },
  { id: 'activity', label: 'Activity', span: 'w12', tip: 'A calendar heat map of how much you did each day', build: () => {
    const S = P.ui.stats, ms = [{ v: 'notes', l: 'Notes touched' }, { v: 'created', l: 'Notes created' }, { v: 'words', l: 'Words written' }, { v: 'tasks', l: 'Tasks finished' }];
    const map = dayCounts(S.metric), total = Object.values(map).reduce((a, b) => a + b, 0);
    return section({ hue: 'teal', icon: 'calendar', title: 'Activity', count: 'last 52 weeks', body: [h('div', { class: 'hub-heatwrap' }, heatmap(map, 52)), h('div', { class: 'hub-foot' }, h('span', { text: total + ' ' + ms.find((x) => x.v === S.metric).l.toLowerCase() + ' in this period' + (S.metric === 'words' ? ' · tracked since you enabled habits' : '') }), h('span', { class: 'hub-legend' }, 'less', [0, 1, 2, 3, 4].map((l) => h('i', { class: 'c', 'data-l': l })), 'more'))],
      ctl: seg(ms, S.metric, (v) => { S.metric = v; P.saveUi(); P.refresh(); }) });
  } },
  { id: 'words', label: 'Words written', span: 'w6', tip: 'Words you typed, day by day', build: () => {
    const S = P.ui.stats, days = dayKeys(S.range).map((d) => ({ l: d.slice(8), v: (HABIT().hist[d] || { w: 0 }).w, tip: d + ': ' + (HABIT().hist[d] || { w: 0 }).w + ' words' })), tot = days.reduce((a, b) => a + b.v, 0);
    return section({ hue: 'butter', icon: 'pen', title: 'Words written', count: tot + ' in ' + S.range + ' days', body: [barsChart(days, 'butter', null, { goal: o6Goal('words', days.map((d) => d.v)), unit: 'words', label: 'Words written' }), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Goal ' + HABIT().goals.words + ' a day. Counting began when you enabled habits.' })], ctl: seg([{ v: 14, l: '14d' }, { v: 30, l: '30d' }], S.range, (v) => { S.range = v; P.saveUi(); P.refresh(); }) });
  } },
  { id: 'tasks', label: 'Tasks finished', span: 'w6', tip: 'Tasks you ticked in your queue, day by day', build: () => {
    const S = P.ui.stats, days = dayKeys(S.range).map((d) => ({ l: d.slice(8), v: P.ui.donelog.filter((e) => e.d === d).length })), tot = days.reduce((a, b) => a + b.v, 0);
    return section({ hue: 'sage', icon: 'check', title: 'Tasks finished', count: tot + ' in ' + S.range + ' days', body: [barsChart(days, 'sage', null, { goal: o6Goal('tasks', days.map((d) => d.v)), unit: 'tasks', label: 'Tasks finished' }), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Goal ' + HABIT().goals.tasks + ' a day.' })] });
  } },
  { id: 'focus', label: 'Focus and pomodoros', span: 'w6', tip: 'Pomodoros and writing sessions', build: () => {
    const S = P.ui.stats, days = dayKeys(S.range).map((d) => ({ l: d.slice(8), v: (HABIT().hist[d] || {}).p || 0 })), tot = days.reduce((a, b) => a + b.v, 0), ses = HABIT().sessions.filter((x) => x.d >= dayKeys(S.range)[0]);
    return section({ hue: 'sky', icon: 'clock', title: 'Focus and pomodoros', count: tot + ' pomodoros', body: [barsChart(days, 'sky', null, { goal: o6Goal('focus', days.map((d) => d.v)), unit: 'pomodoros', label: 'Pomodoros' }), h('div', { class: 'hub-muted hub-small hub-gap2', text: ses.length ? ses.length + ' writing sessions, ' + ses.reduce((a, b) => a + b.words, 0) + ' words, ' + ses.reduce((a, b) => a + b.min, 0) + ' minutes.' : 'Start a pomodoro or a ten minute writing session from Home.' })] });
  } },
  { id: 'created', label: 'Notes created', span: 'w6', tip: 'How many notes you made each month', build: () => {
    const m = {}; P.store.notes().forEach((n) => { const k = n.cr.slice(0, 7); m[k] = (m[k] || 0) + 1; });
    const months = []; const d = new Date(); d.setDate(1); for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1), k = key(x).slice(0, 7); months.push({ l: MONTHS[x.getMonth()].slice(0, 3), v: m[k] || 0, tip: MONTHS[x.getMonth()] + ' ' + x.getFullYear() + ': ' + (m[k] || 0) }); }
    return section({ hue: 'rose', icon: 'layers', title: 'Notes created', count: 'last 12 months', body: barsChart(months, 'rose', null, { goal: o6Goal('created', months.map((d) => d.v)), unit: 'notes', label: 'Notes created by month' }) });
  } },
  { id: 'cats', label: 'Where your notes live', span: 'w6', tip: 'Your categories by number of notes. Click one to search it', build: (B) => {
    const m = {}; P.store.notes().forEach((n) => { if (n.pc) m[n.pc] = (m[n.pc] || 0) + 1; });
    const items = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 8).map((k) => ({ l: k, v: m[k], hue: hueCat(k) }));
    return section({ hue: 'teal', icon: 'layers', title: 'Where your notes live', count: Object.keys(m).length + ' categories', body: hbars(items, 'teal', (d) => openSearch('cat:' + quoteVal(d.l) + ' ')) });
  } },
  { id: 'status', label: 'Pipeline', span: 'w6', tip: 'How many notes sit at each status', build: (B) => {
    const m = {}; P.store.notes().forEach((n) => { if (n.s) m[n.s] = (m[n.s] || 0) + 1; });
    const items = STATUS_ORDER.filter((s) => m[s]).map((s) => ({ l: s, v: m[s], hue: STATUS_HUE[s] }));
    return section({ hue: 'sage', icon: 'board', title: 'Pipeline', count: items.reduce((a, b) => a + b.v, 0) + ' notes with a status', body: items.length ? hbars(items, 'sage', (d) => openSearch('status:' + quoteVal(d.l) + ' ')) : h('div', { class: 'hub-muted', text: 'No notes have a status yet.' }) });
  } },
  { id: 'topics', label: 'Topics', span: 'w6', tip: 'The topics you write about most', build: () => {
    const m = {}; P.store.notes().forEach((n) => n.tp.forEach((t) => { m[t] = (m[t] || 0) + 1; }));
    const ks = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 24);
    return section({ hue: 'butter', icon: 'bulb', title: 'Topics', count: Object.keys(m).length + ' in total', body: h('div', { class: 'hub-cloud' }, ks.map((k) => h('button', { class: 'hub-tgl', style: null, 'data-sz': m[k] >= 8 ? 3 : m[k] >= 4 ? 2 : 1, text: k + ' ' + m[k], onclick: () => openSearch('topic:' + quoteVal(k) + ' ') }))) });
  } },
  { id: 'links', label: 'Links', span: 'w6', tip: 'How connected your notes are, and the notes everything points to', build: (B) => {
    const { inc, rl } = incomingCounts(), ns = P.store.notes(), linked = ns.filter((n) => inc[n.path]).length, hubs = ns.filter((n) => inc[n.path]).sort((a, b) => inc[b.path] - inc[a.path]).slice(0, 6), outs = ns.reduce((a, n) => a + Object.keys(rl[n.path] || {}).filter((d) => inc[d]).length, 0);
    return section({ hue: 'sky', icon: 'link', title: 'Links', count: outs + ' links between ' + ns.length + ' notes', body: [h('div', { class: 'hub-sub3', text: 'Most linked-to notes' }), h('ul', { class: 'hub-rows' }, hubs.map((n) => h('li', null, h('span', { class: 'tx' }, cell(n, 't')), h('span', { class: 'rt', text: inc[n.path] + ' links in' })))),
      h('div', { class: 'hub-foot' }, h('span', { 'data-tip': LINK_RULE, text: Math.round((100 * linked) / Math.max(1, ns.length)) + '% of notes have something linking to them' }), h('a', { class: 'hub-link', text: 'Open Weave', onclick: () => B.go('weave') }))] });
  } },
  { id: 'analytics', label: 'Your patterns', span: 'w12', tip: 'Inbox age, how much you sort, how long things take to finish, your best writing day', build: () => analyticsWidget() },
  { id: 'titles', label: 'Titles worth fixing', span: 'w6', off: true, tip: 'Notes called things like Untitled or Idea 3. Rename one at a time', build: (B) => titlesWidget(B) },
  { id: 'health', label: 'Vault health', span: 'w12', tip: 'What share of notes have the properties filters and search rely on', build: (B) => section({ hue: 'stone', icon: 'sliders', title: 'Vault health', count: 'what your filters and search depend on', tour: 'health', body: healthWidget(B) }) }
];
function pageStats(B) {
  const p = h('div', { class: 'hub-page' });
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Habits, goals and the shape of your vault · you choose the widgets' }), h('h1', { class: 'hub-title', text: 'Stats' })), h('div', { class: 'hub-actions' }, v8pBtn('stats'))));
  p.append(renderSections('stats', STATS_REG, B, null, 'grid'));
  return p;
}
