/* ---------- Stats: Explore your logs, Ranking and Explorer (Phase 4) ----------
   Three widgets for the Stats page, all read-only and all computed from your notes through the property roles (rating, cost, date) that
   Log uses. Nothing here is saved to a note.

   P.ui.xlog = { metric: 'count'|'rating'|'spend', range: 3|6|12, kinds: [names], split: 'kind' | any property code,
                 sort: 'k'|'n'|'r'|'c', dir: 1|-1, all: bool }
   Ranking uses the same kinds, period and split as Explore your logs, so the two always agree. */
function xlogData() {
  let X = P.ui.xlog;
  if (!X || typeof X !== 'object' || Array.isArray(X)) X = P.ui.xlog = {};
  if (['count', 'rating', 'spend'].indexOf(X.metric) < 0) X.metric = 'count';
  if ([3, 6, 12].indexOf(X.range) < 0) X.range = 6;
  X.kinds = (Array.isArray(X.kinds) ? X.kinds : []).filter((s) => typeof s === 'string' && s);
  if (typeof X.split !== 'string' || !X.split) X.split = 'kind';
  if (['k', 'n', 'r', 'c'].indexOf(X.sort) < 0) X.sort = 'n';
  if (X.dir !== 1) X.dir = -1;
  if (typeof X.all !== 'boolean') X.all = false;
  return X;
}
const X_NONE = 'No value', X_HUES = ['sky', 'sage', 'butter', 'rose', 'teal'];
/* What counts as logged: a note of one of your Log kinds, or any note that carries a rating. Chartroom's own notes and people are left out. */
function loggedAll() {
  const kinds = logKinds(), own = [decisionsFolder(), footprintsFolder(), lettersFolder()];
  return P.store.notes().filter((n) => !isOwnFile(n.path) && !isPerson(n) && !own.some((f) => inFolder(n, f)) && (kinds.some((k) => ofKind(n, k)) || noteRating(n) != null));
}
/* The months of the period (back = 0) or of the period before it (back = 1), oldest first. */
function xMonths(range, back) {
  const td = D(todayKey()), out = [];
  for (let i = range * (back + 1) - 1; i >= range * back; i--) { const d = new Date(td.getFullYear(), td.getMonth() - i, 1); out.push({ m: d.getFullYear() + '-' + pad(d.getMonth() + 1), l: MONTHS[d.getMonth()].slice(0, 3), name: MONTHS[d.getMonth()] + ' ' + d.getFullYear() }); }
  return out;
}
/* One number for a list of notes. Average rating is null when none of them has a rating. */
function xMetric(list, metric) {
  if (metric === 'count') return list.length;
  if (metric === 'rating') { const r = list.map(noteRating).filter((x) => x != null); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null; }
  return list.reduce((a, n) => a + (noteCost(n) || 0), 0);
}
const xFmt = (metric, v) => (v == null ? '–' : metric === 'rating' ? v.toFixed(1) : metric === 'spend' ? fmtNum(Math.round(v)) : String(Math.round(v)));
const X_LABEL = { count: 'Things logged', rating: 'Average rating', spend: 'Spend' };
const splitValues = (n, code) => { if (code === 'kind') return [kindOf(n).name]; const v = vals(n, code); return v.length ? v : [X_NONE]; };
const splitLabel = (code) => (code === 'kind' ? 'Kind' : propLabel(code));
/* Everything the three widgets draw. */
function xData() {
  const X = xlogData(), all = loggedAll(), base = all.filter((n) => !X.kinds.length || X.kinds.indexOf(kindOf(n).name) >= 0);
  const months = xMonths(X.range, 0), prev = xMonths(X.range, 1), cm = new Set(months.map((x) => x.m)), pm = new Set(prev.map((x) => x.m));
  const cur = base.filter((n) => cm.has(noteDay(n).slice(0, 7))), old = base.filter((n) => pm.has(noteDay(n).slice(0, 7)));
  const first = (n) => splitValues(n, X.split)[0], cnt = {};
  cur.forEach((n) => { const k = first(n); cnt[k] = (cnt[k] || 0) + 1; });
  const keys = Object.keys(cnt).filter((k) => k !== X_NONE).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1)).slice(0, X_HUES.length), other = cur.some((n) => keys.indexOf(first(n)) < 0);
  const cols = months.map((mo) => {
    const inM = cur.filter((n) => noteDay(n).slice(0, 7) === mo.m), segs = keys.map((k, i) => ({ k, hue: X_HUES[i], v: xMetric(inM.filter((n) => first(n) === k), X.metric) }));
    if (other) segs.push({ k: keys.length ? 'Other' : 'All', hue: keys.length ? 'stone' : 'sky', v: xMetric(inM.filter((n) => keys.indexOf(first(n)) < 0), X.metric) });
    return { mo, segs, total: xMetric(inM, X.metric), n: inM.length };
  });
  /* ranking: a note counts under each of its values, so a dinner with two people counts for both */
  const byV = new Map(); cur.forEach((n) => splitValues(n, X.split).forEach((v) => { if (!byV.has(v)) byV.set(v, []); byV.get(v).push(n); }));
  const num = (x) => (x == null ? -1 : x);
  const rows = Array.from(byV.entries()).map(([k, l]) => ({ k, n: l.length, r: xMetric(l, 'rating'), c: xMetric(l, 'spend'), list: l }))
    .sort((a, b) => (X.sort === 'k' ? X.dir * a.k.localeCompare(b.k) : X.dir * (num(a[X.sort]) - num(b[X.sort])) || a.k.localeCompare(b.k)));
  const total = xMetric(cur, X.metric), prevT = xMetric(old, X.metric);
  let delta = null;
  if (total != null && prevT != null) delta = X.metric === 'rating' ? total - prevT : prevT ? Math.round((100 * (total - prevT)) / prevT) : null;
  return { X, all, cur, old, months, cols, keys, other, rows, total, prevT, delta };
}
/* Opens Views filtered to what a ranking row stands for. Kind rows filter on the type spellings the notes use. */
function openRow(r, src) {
  const X = xlogData();
  if (r.k === X_NONE) { filterViews(X.split === 'kind' ? 'ty' : X.split, EMPTY, src); return; }
  if (X.split === 'kind') {
    const k = logKinds().find((x) => x.name === r.k), t = new Set();
    r.list.forEach((n) => n.ty.forEach((x) => { if (k ? kindTypes(k).indexOf(typeNorm(x)) >= 0 : x === r.k) t.add(x); }));
    filterViews('ty', t.size ? Array.from(t) : [r.k], src); return;
  }
  filterViews(X.split, r.k, src);
}
function xSplitSelect() {
  const X = xlogData(), codes = groupCodes(80);
  return h('label', { class: 'hub-xsel', 'data-tip': 'Split the bars and the ranking by any property. Kind is the type of note, as in your Log kinds.' }, 'Split by ',
    h('select', { 'aria-label': 'Split by', onchange: (e) => { X.split = e.target.value; P.saveUi(); P.refresh(); } },
      h('option', { value: 'kind', text: 'Kind', selected: X.split === 'kind' ? true : null }), codes.map((c) => h('option', { value: c.code, text: c.label, selected: X.split === c.code ? true : null }))));
}
function xRange() {
  const X = xlogData();
  return h('label', { class: 'hub-xsel' }, 'Last ', seg([{ v: 3, l: '3 mo' }, { v: 6, l: '6 mo' }, { v: 12, l: '12 mo' }], X.range, (v) => { X.range = v; P.saveUi(); P.refresh(); }));
}
function xEmpty(msg, withLog) {
  const rs = [logRole('rating'), logRole('cost'), logRole('date')];
  return h('div', { class: 'hub-empty' }, ico('compass'), msg, withLog ? h('div', { class: 'hub-gap2' }, h('button', { class: 'hub-btn', 'data-tip': 'Open Capture, Log tab, to log a restaurant, film, book or anything else', onclick: () => openPageTab('capture', 'log') }, 'Log something')) : null,
    withLog ? emptyNeeds({ reads: rs, have: emNotesWith(rs), hint: 'Stats counts notes that carry these properties. Which names it picked is on the Vault system page, under Properties Chartroom found.' }) : null);
}
function exploreWidget() {
  const d = xData(), X = d.X, kindNames = new Map(); d.all.forEach((n) => { const k = kindOf(n); kindNames.set(k.name, (kindNames.get(k.name) || 0) + 1); });
  const kinds = Array.from(kindNames.entries()).sort((a, b) => b[1] - a[1]).slice(0, 14);
  const body = h('div', { class: 'hub-xlog' });
  if (!d.all.length) { body.append(xEmpty('Nothing logged yet. Log a meal, a film or a book on Capture, Log tab, and this fills in.', true)); return section({ hue: 'sage', icon: 'sliders', title: 'Explore your logs', count: 'filter, split, compare', body }); }
  const kind = (name) => { const on = name === '' ? !X.kinds.length : X.kinds.indexOf(name) >= 0;
    return h('button', { class: 'hub-lens' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-tip': name ? 'Show only ' + name.toLowerCase() + ' notes. Click more than one to combine.' : 'Every kind of note', onclick: () => { if (!name) X.kinds = []; else { const i = X.kinds.indexOf(name); if (i >= 0) X.kinds.splice(i, 1); else X.kinds.push(name); } P.saveUi(); P.refresh(); } },
      name ? ico(typeLook(name).icon) : null, name || 'All kinds'); };
  body.append(h('div', { class: 'hub-tb hub-xctl' }, h('label', { class: 'hub-xsel' }, 'Show ', seg([{ v: 'count', l: 'Count' }, { v: 'rating', l: 'Rating' }, { v: 'spend', l: 'Spend' }], X.metric, (v) => { X.metric = v; P.saveUi(); P.refresh(); })), xRange(), xSplitSelect()),
    h('div', { class: 'hub-chips hub-xkinds' }, kind(''), kinds.map(([k]) => kind(k))));
  const dl = d.delta, up = dl != null && dl >= 0, dtxt = dl == null ? '–' : X.metric === 'rating' ? (up ? '+' : '') + dl.toFixed(1) + ' points' : (up ? '+' : '') + dl + '%';
  body.append(h('div', { class: 'hub-tiles hub-xtiles' },
    h('div', { class: 'hub-tile', 'data-hue': 'sage', 'data-tip': X.metric === 'rating' ? 'Average of the ' + logRole('rating') + ' property over the period' : X.metric === 'spend' ? 'The ' + logRole('cost') + ' property added up over the period' : 'How many notes you logged in the period' }, h('span', { text: X_LABEL[X.metric] + ', last ' + X.range + ' months' }), h('b', { text: xFmt(X.metric, d.total) })),
    h('div', { class: 'hub-tile', 'data-hue': dl == null ? 'stone' : up ? 'sage' : 'rose', 'data-tip': dl == null ? 'There is nothing from the months before to compare with' : 'Compared with the ' + X.range + ' months before: ' + xFmt(X.metric, d.prevT) }, h('span', { text: 'Versus the ' + X.range + ' months before' }), h('b', { text: dtxt }))));
  if (!d.cur.length) { body.append(xEmpty('Nothing matches in the last ' + X.range + ' months' + (X.kinds.length ? ' for these kinds' : '') + '. Try a longer period or All kinds.', false)); return section({ hue: 'sage', icon: 'sliders', title: 'Explore your logs', count: 'filter, split, compare', body }); }
  const peak = Math.max(1, ...d.cols.map((c) => (X.metric === 'rating' ? 10 : d.keys.length || d.other ? c.segs.reduce((a, s) => a + (s.v || 0), 0) : c.total || 0)));
  const chart = h('div', { class: 'hub-xchart' + (X.metric === 'rating' ? ' cluster' : ''), role: 'img', 'aria-label': X_LABEL[X.metric] + ' by month, split by ' + splitLabel(X.split).toLowerCase() });
  d.cols.forEach((c) => {
    const bars = h('div', { class: 'bars' });
    c.segs.forEach((s) => { if (!s.v) return; const i = h('i', { 'data-hue': s.hue, 'data-tip': c.mo.name + ' · ' + s.k + ': ' + xFmt(X.metric, s.v) + (X.metric === 'count' ? (s.v === 1 ? ' note' : ' notes') : '') }); i.setCssProps({ '--v': Math.max(2, Math.round((100 * s.v) / peak)) + '%' }); bars.append(i); });
    chart.append(h('div', { class: 'c', 'data-tip': c.mo.name + (c.n ? ': ' + xFmt(X.metric, c.total) + ' (' + c.n + ' ' + (c.n === 1 ? 'note' : 'notes') + ')' : ': nothing logged') }, bars, h('span', { class: 'l', text: c.mo.l })));
  });
  const legend = d.keys.map((k, i) => h('span', { class: 'hub-lg', 'data-hue': X_HUES[i] }, h('i'), k)).concat(d.other ? [h('span', { class: 'hub-lg', 'data-hue': d.keys.length ? 'stone' : 'sky' }, h('i'), d.keys.length ? 'Other' : 'All')] : []);
  body.append(chart, h('div', { class: 'hub-foot' }, h('div', { class: 'hub-chips' }, legend), h('span', { class: 'hub-faint hub-small', text: 'Each note sits under its first ' + splitLabel(X.split).toLowerCase() + '. Hover a bar for its value.' })));
  return section({ hue: 'sage', icon: 'sliders', title: 'Explore your logs', count: 'filter, split, compare', body });
}
function rankingWidget() {
  const d = xData(), X = d.X, body = h('div', { class: 'hub-rankw' });
  body.append(h('div', { class: 'hub-tb hub-xctl' }, xRange(), xSplitSelect()));
  if (!d.all.length) { body.append(xEmpty('Nothing logged yet. Log a few things and they are ranked here.', true)); return section({ hue: 'butter', icon: 'table', title: 'Ranking by ' + splitLabel(X.split).toLowerCase(), body }); }
  if (!d.rows.length) { body.append(xEmpty('Nothing matches in the last ' + X.range + ' months. Change the period or the kinds in Explore your logs.', false)); return section({ hue: 'butter', icon: 'table', title: 'Ranking by ' + splitLabel(X.split).toLowerCase(), body }); }
  const th = (k, l, tip) => h('th', { class: 'hub-rth' + (k === 'k' ? '' : ' num'), 'aria-sort': X.sort === k ? (X.dir > 0 ? 'ascending' : 'descending') : 'none' },
    h('button', { type: 'button', class: 'hub-rsort', 'data-tip': tip, onclick: () => { if (X.sort === k) X.dir = -X.dir; else { X.sort = k; X.dir = k === 'k' ? 1 : -1; } P.saveUi(); P.refresh(); } }, l + (X.sort === k ? (X.dir < 0 ? ' ↓' : ' ↑') : '')));
  const tbl = h('table', { class: 'hub-tbl hub-rktbl' }), tb = h('tbody'), rows = X.all ? d.rows : d.rows.slice(0, 12);
  tbl.append(h('thead', null, h('tr', null, th('k', splitLabel(X.split), 'Sort by ' + splitLabel(X.split).toLowerCase()), th('n', 'Count', 'Sort by how many notes'), th('r', 'Avg rating', 'Sort by average rating. Notes without a rating are left out of the average.'), th('c', 'Spend', 'Sort by the cost property added up'))));
  rows.forEach((r) => {
    const go = (e) => openRow(r, e.currentTarget);
    tb.append(h('tr', { class: 'hub-rrow', tabindex: '0', role: 'link', 'data-tip': 'Open everything with ' + splitLabel(X.split) + ' = ' + r.k + ' in Views', onclick: go, onkeydown: (e) => { if (e.key === 'Enter') go(e); } },
      h('td', null, h('b', { text: r.k })), h('td', { class: 'num', text: String(r.n) }), h('td', { class: 'num', text: r.r == null ? '–' : r.r.toFixed(1) }), h('td', { class: 'num', text: r.c ? fmtNum(Math.round(r.c)) : '–' })));
  });
  tbl.append(tb);
  body.append(h('div', { class: 'hub-tblwrap' }, tbl), h('div', { class: 'hub-foot' }, h('span', { text: d.rows.length + ' ' + (d.rows.length === 1 ? 'value' : 'values') + ' in the last ' + X.range + ' months. A note with several values counts under each.' }),
    d.rows.length > 12 ? h('button', { class: 'hub-btn flat', text: X.all ? 'Show the top 12' : 'Show all ' + d.rows.length, onclick: () => { X.all = !X.all; P.saveUi(); P.refresh(); } }) : null));
  return section({ hue: 'butter', icon: 'table', title: 'Ranking by ' + splitLabel(X.split).toLowerCase(), count: 'click a row to open it in Views', body });
}
/* ----- Explorer: rating against cost ----- */
const svgEl = (tag, a, text) => { const e = activeDocument.createElementNS(SVGNS, tag); Object.keys(a || {}).forEach((k) => e.setAttribute(k, a[k])); if (text != null) e.textContent = text; return e; };
const EXPLORER_MIN = 15;
function explorerNotes() { return P.store.notes().filter((n) => !isOwnFile(n.path) && !isPerson(n) && noteRating(n) != null && noteCost(n) != null && noteCost(n) >= 0); }
function explorerWidget() {
  const list = explorerNotes(), body = h('div', { class: 'hub-explorer' });
  if (list.length < EXPLORER_MIN) {
    body.append(h('div', { class: 'hub-empty' }, ico('compass'), 'Needs at least ' + EXPLORER_MIN + ' notes with both a ' + logRole('rating') + ' and a ' + logRole('cost') + '. You have ' + list.length + '.',
      h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Log a few more with both filled in, or pick other property names in Set up Log.' }),
      emptyNeeds({ reads: [logRole('rating'), logRole('cost')], tail: 'You have ' + list.length + ' with both.', have: list.length })));
    return section({ hue: 'stone', icon: 'compass', title: 'Explorer', count: 'rating vs cost', body });
  }
  const W = 240, H = 130, x0 = 30, x1 = 232, y0 = 118, yk = 10.5, mc = Math.max(1, ...list.map(noteCost));
  const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', class: 'hub-xsvg', role: 'img', 'aria-label': 'Rating against cost, ' + list.length + ' notes' });
  [2, 4, 6, 8, 10].forEach((v) => { svg.append(svgEl('line', { x1: x0, x2: x1, y1: y0 - v * yk, y2: y0 - v * yk, class: 'gl' }), svgEl('text', { x: 4, y: y0 - v * yk + 3, class: 'ax' }, String(v))); });
  [0, 0.5, 1].forEach((f) => svg.append(svgEl('text', { x: x0 + 4 + f * (x1 - x0 - 8), y: H - 3, class: 'ax', 'text-anchor': f === 0 ? 'start' : f === 1 ? 'end' : 'middle' }, fmtNum(Math.round(mc * f)))));
  list.forEach((n) => {
    const c = svgEl('circle', { cx: x0 + 4 + (noteCost(n) / mc) * (x1 - x0 - 8), cy: y0 - noteRating(n) * yk, r: 4.5, class: 'hub-xdot', 'data-hue': kindOf(n).hue, tabindex: '0', role: 'button', 'aria-label': n.t, 'data-tip': n.t + ': rated ' + noteRating(n) + ', ' + fmtNum(noteCost(n)) + '. Click to open its page.' });
    c.addEventListener('click', (e) => openNode(n, e.currentTarget)); /* Enter and Space on a role=button are turned into a click by the page-wide handler in 09-main.js */
    svg.append(c);
  });
  body.append(svg, h('div', { class: 'hub-foot' }, h('span', { text: 'Rating (up) against ' + logRole('cost') + ' (across), ' + list.length + ' notes. Click a dot.' })));
  return section({ hue: 'stone', icon: 'compass', title: 'Explorer', count: 'rating vs cost', body });
}
STATS_REG.splice(1, 0,
  { id: 'explore', label: 'Explore your logs', span: 'w12', tip: 'Choose what to count, for how long, which kinds, and what to split by. Bars compare with the months before. Nothing is written.', build: () => exploreWidget() },
  { id: 'ranking', label: 'Ranking', span: 'w6', tip: 'The same period and kinds as Explore your logs, ranked by any property. Click a column to sort, a row to open its notes in Views.', build: () => rankingWidget() },
  { id: 'explorer', label: 'Explorer', span: 'w6', off: true, tip: 'Rating against cost, one dot per note. Needs at least ' + EXPLORER_MIN + ' notes with both, so it stays quiet until then.', build: () => explorerWidget() });
/* v5: a row of tidy tiles with a sparkline and a streak, above everything else */
STATS_REG.unshift({ id: 'overview', label: 'Overview', span: 'w12', tip: 'Notes, the last 30 days of activity, words written and your streak, as one row', build: () => {
  const ns = P.store.notes(), days = dayKeys(30), act = dayCounts('notes'), series = days.map((d) => act[d] || 0), touched = ns.filter((n) => dayDiff(todayKey(), n.md) <= 30).length;
  const made = ns.filter((n) => dayDiff(todayKey(), n.cr) <= 30).length, words = days.reduce((a, d) => a + ((HABIT().hist[d] || {}).w || 0), 0), streak = habitStreak('any');
  const tile = (n, l, hue, extra) => h('div', { class: 'hub-wr-stat big', 'data-hue': hue }, h('b', { text: n }), h('span', { text: l }), extra || null);
  return h('div', { class: 'hub-wr-ovr hub-u6-ovr' }, tile(ns.length, 'notes in the vault', 'teal'), tile(touched, 'touched in 30 days', 'sky', wrSpark(series, 150, 38)), tile(made, 'created in 30 days', 'rose'), tile(words.toLocaleString(), 'words in 30 days', 'butter'), tile(streak + (streak === 1 ? ' day' : ' days'), 'current streak', 'sage'));
} });
