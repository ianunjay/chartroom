/* ---------- LP: shared parts and the data tabs Food, Money, Gym, Body (prefix lp) ----------
   Each tab returns its holder at once and fills it from cached reads (lpFill). Everything is a view: nothing here writes a note.
   Every entry row opens the Daily note at the line it was logged on. */
const LP_RANGES = [{ v: 7, l: '7 days' }, { v: 30, l: '30 days' }, { v: 90, l: '3 months' }, { v: 365, l: '1 year' }];
const LP_FIELDS = { kcal: ' kcal', protein: 'g protein', carbs: 'g carbs', fat: 'g fat', sets: ' sets', volume: ' kg volume', top: ' kg top' };
const lpAllFrom = () => addDays(todayKey(), -800); /* the engine summarises older reads; two years and more stay cheap */
const lpIsIncome = (e) => lpNorm(e.fields.category) === 'income';
const lpPlace = (e) => lpS(e.fields.place).trim();
const lpSum = (es, f) => es.reduce((a, e) => a + lpN(e.fields[f]), 0);
const lpAvg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const lpDayOpen = (k, heading) => ({ label: 'Open day', tip: 'Open this day in your notes', run: () => lpOpenAt({ date: k, heading: heading || '', domain: '' }) });

/* ----- the top row of a tab: what it is, a range choice, and the Log button (which only opens the assistant) ----- */
function lpTop(id, o) {
  o = o || {}; const def = LP_SECTIONS.find((s) => s[0] === id) || [id, id, ''];
  return h('div', { class: 'hub-lp-top' }, h('span', { class: 'hub-muted hub-small hub-lp-desc', text: def[2] }), h('span', { class: 'sp' }),
    o.range ? seg(LP_RANGES, lpRange(id, o.range), (v) => { lpU().range[id] = v; P.saveUi(); P.refresh(); }) : null, o.extra || null,
    o.log === false ? null : h('button', { class: 'hub-btn pri hub-lp-log', 'data-tip': 'Opens the assistant: type what happened in plain words', onclick: () => lifeOpenAssistant() }, ico('spark'), h('span', { text: 'Log something' })));
}
function lpTile(o) {
  const t = h('div', { class: 'hub-tile hub-lp-tile', 'data-hue': o.hue || 'sage', 'data-tip': o.tip || null },
    o.ring != null ? h('span', { class: 'hub-lp-tr' }, lpRing(o.ring, { size: 62, text: o.ringText, over: o.over, label: o.label })) : null,
    h('span', { class: 'hub-lp-tb' }, h('b', { text: o.value }), h('span', { text: o.label }), o.sub ? h('span', { class: 'hub-lp-ts', text: o.sub }) : null));
  if (o.spark) t.append(o.spark);
  return t;
}
const lpTiles = (list) => h('div', { class: 'hub-tiles hub-lp-tiles' }, list.filter(Boolean));
function lpCard(o, body) { return section({ hue: o.hue || 'sage', icon: o.icon || 'spark', title: o.title, count: o.count != null ? o.count : null, body: [o.note ? h('div', { class: 'hub-muted hub-small hub-lp-note', text: o.note }) : null, body] }); }
/* Domain switched off in the engine: say so, once. */
async function lpOff(id) {
  const ds = await lpRead('domains'); if (!Array.isArray(ds)) return null;
  const d = ds.find((x) => x && x.id === id);
  return d && d.enabled === false ? h('div', { class: 'hub-lp-state', 'data-kind': 'none' }, h('b', { text: (d.name || LP_DOMAIN[id] || id) + ' is switched off' }), h('span', { class: 'hub-muted', text: 'Turn it on in its domain note in your Life settings and it shows up here.' })) : null;
}
/* A series (one value per day) as chart points. Up to a month is one bar per day; three months is weekly; a year is monthly. Weekly and monthly bars show the average per logged day. */
function lpBucket(series, days, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), unit = o.unit || '', what = o.what || '', heading = o.heading || '';
  const mean = o.mean !== false;
  if (days <= 31) {
    return series.map((p, i) => ({ k: p.date, tipLabel: lpDay(p.date, true), l: days <= 7 ? D(p.date).toLocaleDateString(undefined, { weekday: 'short' }) : (i === 0 || p.date.slice(8) === '01' ? D(p.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : p.date.slice(8)), value: p.value, tip: lpDay(p.date, true) + ': ' + (p.value > 0 ? f(p.value) + (unit ? ' ' + unit : '') : 'nothing logged'), open: lpDayOpen(p.date, heading) }));
  }
  const grp = new Map();
  series.forEach((p) => { const g = days <= 100 ? lpWeekStart(p.date) : p.date.slice(0, 7) + '-01', a = grp.get(g) || { k: g, vals: [], days: 0 }; a.days++; if (p.value > 0) a.vals.push(p.value); grp.set(g, a); });
  return Array.from(grp.values()).map((g) => {
    const v = mean ? lpAvg(g.vals) : g.vals.reduce((a, b) => a + b, 0), lab = days <= 100 ? 'Week of ' + lpDay(g.k) : D(g.k).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    return { k: g.k, tipLabel: lab, l: days <= 100 ? D(g.k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : D(g.k).toLocaleDateString(undefined, { month: 'short' }), value: v, sub: g.vals.length + ' of ' + g.days + ' days logged' + (mean ? ', ' + (what || 'average per logged day') : ''), tip: lab + ': ' + (v > 0 ? f(v) + (unit ? ' ' + unit : '') : 'nothing') };
  });
}

/* ----- entry rows, day groups, search ----- */
function lpChips(e) {
  const out = [], f = e.fields, seen = new Set();
  const add1 = (k, text, tip) => { if (!text || seen.has(k)) return; seen.add(k); out.push(h('span', { class: 'hub-lp-fc', 'data-k': k, 'data-tip': tip || null, text })); };
  if (e.domain === 'money' || f.amount != null) { /* the amount is the row's number; category and place are chips */
    if (f.category != null && lpS(f.category)) add1('category', lpS(f.category));
    if (lpPlace(e)) add1('place', '@ ' + lpPlace(e));
  }
  Object.keys(LP_FIELDS).forEach((k) => { if (f[k] != null && lpN(f[k]) !== 0) add1(k, lpFmt(f[k]) + LP_FIELDS[k]); });
  Object.keys(f).forEach((k) => { if (['amount', 'category', 'place', 'est', 'value'].indexOf(k) < 0 && !(k in LP_FIELDS) && out.length < 6 && lpS(f[k])) add1(k, k + ' ' + lpS(f[k])); });
  if (e.est) add1('est', 'estimated', 'The assistant guessed a number in this entry. Press Edit to correct it.');
  const chips = out.slice(0, 7);
  if (e.est) chips.push(h('button', { class: 'hub-lp-fc hub-lp-edit', type: 'button', 'aria-label': 'Edit ' + e.label, 'data-tip': 'Open the assistant with a correction ready to finish', text: 'Edit', onclick: (ev) => { ev.stopPropagation(); lifeOpenAssistant('change ' + lpClip(e.label, 40) + ' to '); } }));
  return h('span', { class: 'hub-lp-chips' }, chips);
}
function lpRow(e, o) {
  o = o || {};
  return h('div', { class: 'hub-lp-er' + (o.date ? ' dated' : ''), role: 'button', tabindex: '0', 'data-tip': 'Open ' + lpDay(e.date) + ' in your notes, at this line', onclick: () => lpOpenAt(e) },
    h('span', { class: 'hub-lp-et', text: o.date ? lpDay(e.date) : e.time || '' }),
    h('span', { class: 'hub-lp-em' }, h('span', { class: 'hub-lp-el', text: lpClip(e.label, 80) }), e.text ? h('span', { class: 'hub-lp-ex2', text: lpClip(e.text, 200) }) : null, lpChips(e)),
    h('span', { class: 'hub-lp-ev', text: o.val ? (e.est ? '~ ' : '') + o.val : '' }));
}
/* Entries grouped by day, newest day first, a few days at a time. o: { val(e), total(es), page, date (show the date on each row, for search results) } */
function lpDayList(entries, o) {
  o = o || {}; const page = o.page || 10, box = h('div', { class: 'hub-lp-days' });
  const days = new Map(); entries.forEach((e) => { (days.get(e.date) || days.set(e.date, []).get(e.date)).push(e); });
  const keys = Array.from(days.keys()).sort().reverse(); let shown = 0;
  const more = h('button', { class: 'hub-btn hub-lp-more', onclick: () => draw() });
  const draw = () => {
    keys.slice(shown, shown + page).forEach((k) => {
      const es = days.get(k).slice().sort(lpCmp), tot = o.total ? o.total(es) : '';
      const hd = h('div', { class: 'hub-lp-dh' }, h('b', { text: lpDay(k) }), h('span', { class: 'hub-muted hub-small', text: es.length + (es.length === 1 ? ' entry' : ' entries') }), h('span', { class: 'sp' }), tot ? h('span', { class: 'hub-lp-dt', text: tot }) : null,
        h('button', { class: 'hub-btn flat sm', 'data-tip': 'Open this day in your notes', 'aria-label': 'Open ' + lpDay(k), onclick: () => lpOpenAt({ date: k, heading: o.heading || '' }) }, ico('clip')));
      box.insertBefore(h('section', { class: 'hub-lp-dg' }, hd, es.map((e) => lpRow(e, { val: o.val ? o.val(e) : '', date: o.date }))), more);
    });
    shown = Math.min(keys.length, shown + page);
    more.classList.toggle('hub-hide', shown >= keys.length); more.textContent = 'Show ' + Math.min(page, keys.length - shown) + ' more days';
  };
  box.append(more); draw();
  return box;
}
/* Search box plus the list. Typing filters what was read for the range; "all time" reads the engine's cached history once. */
/* The text in a search box survives a redraw of the page (any note change redraws it) but not leaving the tab or a minute away, so coming back shows the latest days. */
function lpQuery(id, set) {
  const now = Date.now(); if (now - (LP.qt || 0) > 60000 || LP.qtab !== P.ui.tabs.life) LP.qv = {}; LP.qt = now; LP.qtab = P.ui.tabs.life; LP.qv = LP.qv || {};
  if (set !== undefined) LP.qv[id] = set; return LP.qv[id] || '';
}
function lpBrowse(id, domain, o) {
  const wrap = h('div', { class: 'hub-lp-browse' }), listH = h('div', { class: 'hub-lp-listh' });
  const input = h('input', { type: 'search', class: 'hub-askin hub-lp-search', placeholder: o.placeholder, 'aria-label': 'Search ' + (LP_DOMAIN[domain] || domain).toLowerCase(), value: lpQuery(id) });
  const info = h('div', { class: 'hub-muted hub-small hub-lp-sinfo' });
  let token = 0, all = null;
  const run = async () => {
    const q = lpNorm(input.value), t = ++token; lpQuery(id, input.value);
    let list = o.entries, scope = 'Showing ' + o.scope + '. Type to search all time.';
    if (q) {
      if (!all) { listH.empty(); listH.append(h('div', { class: 'hub-lp-load' }, h('span', { class: 'hub-lp-pulse' }), h('span', { class: 'hub-muted hub-small', text: 'Searching all time…' }))); all = await lpEntries(domain, lpAllFrom(), todayKey()); }
      if (t !== token) return;
      const words = q.split(' ');
      list = (all || []).filter((e) => { const hay = lpNorm(e.label + ' ' + e.text + ' ' + lpS(e.fields.category) + ' ' + lpPlace(e) + ' ' + lpS(e.date)); return words.every((w) => hay.indexOf(w) >= 0); });
      scope = list.length + (list.length === 1 ? ' entry' : ' entries') + ' across all time';
    }
    info.textContent = scope; listH.empty();
    if (!list.length) listH.append(h('div', { class: 'hub-lp-state', 'data-kind': 'empty' }, h('span', { class: 'hub-muted', text: q ? 'Nothing matches "' + lpClip(input.value.trim(), 40) + '".' : 'Nothing in this range.' })));
    else listH.append(lpDayList(list, o));
    if (typeof applyTips === 'function') applyTips(listH);
  };
  const deb = debounce(run, 220); input.addEventListener('input', deb);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { input.value = ''; run(); } });
  wrap.append(h('div', { class: 'hub-lp-sbar' }, ico('search'), input), info, listH);
  wrap.setQuery = (v) => { input.value = v; run(); try { input.focus(); } catch (e) { /* no focus */ } };
  run();
  return wrap;
}
/* Shared head for a data tab: handles "no engine", "domain off", "never logged anything", and read failure. Returns { stop } with a node, or the entries. */
async function lpGate(id, domain, example, icon) {
  if (!lpLife()) return { stop: lpNoEngine() };
  const off = await lpOff(domain); if (off) return { stop: off };
  const to = todayKey(), all = await lpEntries(domain, lpAllFrom(), to);
  if (all === null) return { stop: lpErrBox(() => { lpBump(); P.refresh(); }) };
  if (!all.length) return { stop: lpFirst(LP_DOMAIN[domain] || domain, example, icon) };
  return { all };
}
const lpTabHost = (id) => h('div', { class: 'hub-lp-tab', 'data-tab': id });

/* ================= MONEY ================= */
const LP_INCOME = 'income';
function lpMoneyTab() {
  const host = lpTabHost('money'), days = lpRange('money', 30);
  return lpFill(host, async () => {
    const g = await lpGate('money', 'money', 'spent 12 on lunch at the cafe', 'briefcase'); if (g.stop) return [lpTop('money'), g.stop];
    const to = todayKey(), from = addDays(to, -(days - 1)), budget = lpBudget();
    const es = await lpEntries('money', from, to); if (es === null) return [lpTop('money', { range: 30 }), lpErrBox(() => { lpBump(); P.refresh(); })];
    const exp = es.filter((e) => !lpIsIncome(e)), inc = es.filter(lpIsIncome), spent = lpSum(exp, 'amount'), earned = lpSum(inc, 'amount'), dayN = Math.max(1, Math.min(days, dayDiff(to, from) + 1));
    const wkE = await lpEntries('money', lpWeekStart(to), to), wkSpent = lpSum((wkE || []).filter((e) => !lpIsIncome(e)), 'amount');
    const out = [lpTop('money', { range: 30 })];
    const mb = await lpRead('monthBudget'), mbOk = mb && typeof mb === 'object' && lpN(mb.budget) > 0;
    out.push(lpTiles([
      lpTile({ hue: 'rose', value: lpMoney(spent), label: 'Spent', sub: lpMoney(spent / dayN) + ' a day', tip: 'Everything except income, in this range' }),
      lpTile({ hue: 'sage', value: lpMoney(earned), label: 'Income', sub: inc.length ? inc.length + (inc.length === 1 ? ' entry' : ' entries') : 'none logged', tip: 'Entries with category Income' }),
      lpTile({ hue: earned - spent >= 0 ? 'sage' : 'butter', value: (earned - spent < 0 ? '−' : '') + lpMoney(Math.abs(earned - spent)), label: 'Net', sub: earned || spent ? (earned >= spent ? 'in the black' : 'spent more than came in') : '', tip: 'Income minus spending' }),
      mbOk ? lpTile({ hue: mb.over ? 'butter' : 'teal', ring: lpN(mb.pct) > 1.5 ? lpN(mb.pct) / 100 : lpN(mb.pct), ringText: Math.round(lpN(mb.pct) > 1.5 ? lpN(mb.pct) : lpN(mb.pct) * 100) + '%', over: true, value: (lpN(mb.left) < 0 ? '−' : '') + lpMoney(Math.abs(lpN(mb.left))), label: lpN(mb.left) < 0 ? 'Over this month' : 'Left this month', sub: lpMoney(lpN(mb.spent)) + ' of ' + lpMoney(lpN(mb.budget)), tip: 'Monthly budget minus what you spent this month' }) : null,
      budget ? lpTile({ hue: wkSpent > budget ? 'butter' : 'teal', ring: wkSpent / budget, ringText: Math.round((wkSpent / budget) * 100) + '%', over: true, value: lpMoney(wkSpent), label: 'This week', sub: 'of ' + lpMoney(budget) + ' budget', tip: 'Spending since Monday against your weekly budget' }) : lpTile({ hue: 'teal', value: lpMoney(wkSpent), label: 'This week', sub: 'no weekly budget set', tip: 'Spending since Monday. Set a weekly budget in Settings, Life.' })]));
    /* by category over time */
    const cats = await lpBreakdown('money', from, to, 'category', exp, (e) => ({ k: lpS(e.fields.category) || 'Uncategorised', v: lpN(e.fields.amount) }));
    const catRows = (cats || []).filter((c) => lpNorm(c.k) !== LP_INCOME && c.v > 0), top = catRows.slice(0, 6).map((c) => c.k), mode = days <= 7 ? 'day' : days <= 100 ? 'week' : 'month';
    const per = new Map();
    exp.forEach((e) => { const k = mode === 'day' ? e.date : mode === 'week' ? lpWeekStart(e.date) : e.date.slice(0, 7) + '-01', c = lpS(e.fields.category) || 'Uncategorised', cat = top.indexOf(c) >= 0 ? c : 'Other', a = per.get(k) || {}; a[cat] = (a[cat] || 0) + lpN(e.fields.amount); per.set(k, a); });
    const stackCats = top.concat(catRows.length > 6 ? ['Other'] : []), periods = [];
    for (let c = mode === 'day' ? from : mode === 'week' ? lpWeekStart(from) : from.slice(0, 7) + '-01'; c <= to; c = mode === 'day' ? addDays(c, 1) : mode === 'week' ? addDays(c, 7) : addDays(c.slice(0, 7) + '-28', 8).slice(0, 7) + '-01') {
      periods.push({ k: c, tipLabel: mode === 'day' ? lpDay(c, true) : mode === 'week' ? 'Week of ' + lpDay(c) : D(c).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), l: mode === 'day' ? D(c).toLocaleDateString(undefined, { weekday: 'short' }) : mode === 'week' ? D(c).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : D(c).toLocaleDateString(undefined, { month: 'short' }), parts: per.get(c) || {} });
    }
    if (catRows.length) {
      const st = lpStack(periods, stackCats, { fmt: (v) => lpMoney(v), label: 'Spending by category', goal: mode === 'week' && budget ? budget : 0, goalName: 'Weekly budget' });
      out.push(lpCard({ hue: 'rose', icon: 'board', title: 'Where it went', count: mode === 'day' ? 'by day' : mode === 'week' ? 'by week' : 'by month', note: 'Each bar is split by category. The six biggest categories are named; the rest are Other.' }, [st, st.legend]));
    }
    /* income against spending, by month */
    const mFrom = addDays(to.slice(0, 7) + '-01', -(days === 365 ? 335 : 150)).slice(0, 7) + '-01', mEs = await lpEntries('money', mFrom, to), pairs = [];
    if (mEs) {
      for (let c = mFrom, i = 0; c <= to && i < 14; i++, c = addDays(c.slice(0, 7) + '-28', 8).slice(0, 7) + '-01') {
        const m = mEs.filter((e) => e.date.slice(0, 7) === c.slice(0, 7)); pairs.push({ k: D(c).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), tipLabel: D(c).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), l: D(c).toLocaleDateString(undefined, { month: 'short' }), a: lpSum(m.filter(lpIsIncome), 'amount'), b: lpSum(m.filter((e) => !lpIsIncome(e)), 'amount') });
      }
      const hasInc = pairs.some((p) => p.a > 0), pc = lpPairs(pairs, { fmt: (v) => lpMoney(v), label: 'Income against spending, by month' });
      out.push(lpCard({ hue: 'sage', icon: 'refresh', title: 'Income against spending', count: pairs.length + ' months', note: hasInc ? 'The last ' + pairs.length + ' months, whatever range is chosen above.' : 'No income logged yet. Type "got paid 50000" in the assistant and it appears here.' }, [pc, pc.legend]));
    }
    /* breakdowns */
    const cols = h('div', { class: 'hub-lp-cols' });
    let browse = null; const setQ = (v) => () => { if (browse) browse.setQuery(v); };
    if (catRows.length) { const tot = catRows.reduce((a, c) => a + c.v, 0); cols.append(lpCard({ hue: 'rose', icon: 'group', title: 'By category', count: lpMoney(tot), note: 'Tap a category to list its entries.' },
      h('div', { class: 'hub-lp-donutrow' }, lpDonut(catRows.slice(0, 8).map((c) => ({ l: c.k, v: c.v })), { label: 'Spending by category', center: lpFmt(tot), centerSub: lpCur() }),
        lpRank(catRows.slice(0, 10).map((c, i) => ({ label: c.k, value: c.v, ci: i, text: lpMoney(c.v), sub: Math.round((c.v / tot) * 100) + '%' + (c.n ? ' · ' + c.n + '×' : ''), onclick: setQ(c.k) })), { label: 'Spending by category' })))); }
    const places = await lpBreakdown('money', from, to, 'place', exp, (e) => (lpPlace(e) ? { k: lpPlace(e), v: lpN(e.fields.amount) } : null));
    if (places && places.length) cols.append(lpCard({ hue: 'butter', icon: 'compass', title: 'By place', count: places.length + (places.length === 1 ? ' place' : ' places'), note: 'Where you paid. Entries without a place are not counted here.' }, lpRank(places.slice(0, 10).map((p) => ({ label: p.k, value: p.v, text: lpMoney(p.v), sub: p.n + (p.n === 1 ? ' time' : ' times'), onclick: setQ(p.k) })), { label: 'Spending by place', ci: 1 })));
    const byItem = new Map(); exp.forEach((e) => { const k = lpNorm(e.label), a = byItem.get(k) || { name: e.label, v: 0, n: 0 }; a.v += lpN(e.fields.amount); a.n++; byItem.set(k, a); });
    const items = Array.from(byItem.values()).sort((a, b) => b.v - a.v).slice(0, 8);
    if (items.length) cols.append(lpCard({ hue: 'sky', icon: 'cards', title: 'Top items', note: 'What you spent the most on, by what it was called.' }, lpRank(items.map((x) => ({ label: x.name, value: x.v, text: lpMoney(x.v), sub: x.n + (x.n === 1 ? ' time' : ' times'), onclick: setQ(x.name) })), { label: 'Top items', ci: 3 })));
    const big = exp.slice().sort((a, b) => lpN(b.fields.amount) - lpN(a.fields.amount)).slice(0, 5);
    if (big.length > 1) cols.append(lpCard({ hue: 'stone', icon: 'flag', title: 'Largest single spends' }, h('div', { class: 'hub-lp-days' }, big.map((e) => lpRow(e, { val: lpMoney(e.fields.amount), date: true })))));
    if (cols.childNodes.length) out.push(cols);
    browse = lpBrowse('money', 'money', { entries: es, scope: days === 365 ? 'the last year' : 'the last ' + days + ' days', placeholder: 'Search: lunch, cafe, Food, a date…', val: (e) => (e.fields.amount != null ? (lpIsIncome(e) ? '+' : '') + lpMoney(e.fields.amount) : ''), total: (es2) => { const s = lpSum(es2.filter((e) => !lpIsIncome(e)), 'amount'), i = lpSum(es2.filter(lpIsIncome), 'amount'); return lpMoney(s) + ' spent' + (i ? ' · ' + lpMoney(i) + ' in' : ''); }, heading: 'Money' });
    out.push(lpCard({ hue: 'stone', icon: 'list', title: 'Every entry', note: 'Newest first. Each row opens the Daily note at that line.' }, browse));
    return out;
  });
}

/* ================= GYM ================= */
function lpGymTab() {
  if (typeof gGymTab === 'function') return gGymTab(); /* the revamped Gym tab is in 77-g-ui.js; the code below is the old tab, kept as the fallback */
  const host = lpTabHost('gym'), days = lpRange('gym', 90), U = lpU();
  return lpFill(host, async () => {
    const g = await lpGate('gym', 'gym', 'bench press 3 sets of 8 at 60 kg', 'target'); if (g.stop) return [lpTop('gym'), await gwCard().catch(() => null), g.stop];
    const to = todayKey(), from = addDays(to, -(days - 1)), all = g.all, es = all.filter((e) => e.date >= from);
    const out = [lpTop('gym', { range: 90 }), await gwCard().catch((e) => { console.error(NAME() + ' workouts card', e); return null; })], dates = Array.from(new Set(es.map((e) => e.date))).sort();
    const top = (e) => lpN(e.fields.top), vol = (e) => lpN(e.fields.volume), sets = (e) => lpN(e.fields.sets);
    /* personal bests over all history */
    const pb = new Map();
    all.slice().sort(lpCmp).forEach((e) => { const k = lpNorm(e.label), t = top(e), a = pb.get(k) || { name: e.label, best: 0, date: '', prev: 0, n: 0, dates: new Set(), id: null, e: null }; a.n++; a.dates.add(e.date); if (t > a.best) { a.prev = a.best; a.best = t; a.date = e.date; a.e = e; } pb.set(k, a); });
    const inRange = Array.from(pb.values()).filter((x) => x.best > 0 && x.date >= from && x.prev > 0);
    out.push(lpTiles([
      lpTile({ hue: 'sage', value: String(dates.length), label: 'Sessions', sub: dates.length ? 'last ' + lpDay(dates[dates.length - 1]) : 'none in this range', tip: 'Days with at least one exercise logged' }),
      lpTile({ hue: 'butter', value: lpFmt(es.reduce((a, e) => a + sets(e), 0)), label: 'Sets', sub: es.length + ' exercise entries', tip: 'Total sets in this range' }),
      lpTile({ hue: 'sky', value: lpFmt(es.reduce((a, e) => a + vol(e), 0)) + ' kg', label: 'Volume', sub: dates.length ? lpFmt(es.reduce((a, e) => a + vol(e), 0) / dates.length) + ' per session' : '', tip: 'Sets × reps × weight, summed' }),
      lpTile({ hue: 'rose', value: String(inRange.length), label: 'New bests', sub: inRange.length ? inRange.slice(0, 2).map((x) => x.name).join(', ') : 'in this range', tip: 'Exercises whose heaviest weight was beaten in this range' })]));
    /* sessions per week */
    const wk = new Map(); dates.forEach((d) => { const k = lpWeekStart(d); wk.set(k, (wk.get(k) || 0) + 1); });
    const wPts = []; for (let c = lpWeekStart(from); c <= to; c = addDays(c, 7)) wPts.push({ k: c, tipLabel: 'Week of ' + lpDay(c), l: D(c).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), value: wk.get(c) || 0, tip: 'Week of ' + lpDay(c) + ': ' + (wk.get(c) || 0) + ' sessions' });
    const hab = typeof a1Find === 'function' ? a1Find('Gym') : null, wGoal = hab && hab.perWeek ? hab.perWeek : 0;
    out.push(lpCard({ hue: 'sage', icon: 'calendar', title: 'Sessions a week', count: dates.length + ' sessions', note: wGoal ? 'The dashed line is your Gym habit target of ' + wGoal + ' a week.' : 'Days you trained, week by week.' }, lpBars(wPts, { goal: wGoal, goalName: 'Target', mode: 'reach', unit: 'sessions', label: 'Gym sessions per week', hue: 'sage', noun: 'week', fmt: (v) => String(Math.round(v * 10) / 10) })));
    /* volume per session */
    const bySes = dates.map((d) => ({ d, v: es.filter((e) => e.date === d).reduce((a, e) => a + vol(e), 0), n: es.filter((e) => e.date === d).length })).slice(-40);
    if (bySes.some((s) => s.v > 0)) out.push(lpCard({ hue: 'sky', icon: 'board', title: 'Volume per session', count: 'last ' + bySes.length, note: 'Total weight lifted in each session. Tap a bar for the day.' },
      lpBars(bySes.map((s) => ({ k: s.d, tipLabel: lpDay(s.d, true), l: s.d.slice(8) + '/' + s.d.slice(5, 7), value: s.v, sub: s.n + (s.n === 1 ? ' exercise' : ' exercises'), tip: lpDay(s.d, true) + ': ' + lpFmt(s.v) + ' kg', open: lpDayOpen(s.d, 'Gym') })), { unit: 'kg', label: 'Volume per session', hue: 'sky', noun: 'session' })));
    const map = {}, hFrom = addDays(to, -26 * 7); all.forEach((e) => { if (e.date >= hFrom) map[e.date] = (map[e.date] || 0) + 1; });
    const hc = lpHeat(map, { unit: 'exercises', hue: 'sage', label: 'Training days', weeks: 26, baseLabel: 'Training days', openDay: (k) => lpOpenAt({ date: k, heading: 'Gym' }) });
    out.push(lpCard({ hue: 'teal', icon: 'calendar', title: 'Training days, six months', note: 'Each square is a day you trained. Darker means more exercises.' }, h('div', null, hc, hc.legend)));
    /* exercises */
    const ex = Array.from(pb.values()).filter((x) => es.some((e) => lpNorm(e.label) === lpNorm(x.name))).sort((a, b) => b.n - a.n);
    const selK = U.pick.gym && ex.some((x) => lpNorm(x.name) === U.pick.gym) ? U.pick.gym : ex.length ? lpNorm(ex[0].name) : '';
    const prog = h('div', { class: 'hub-lp-prog' }), drawProg = () => {
      prog.empty(); const x = pb.get(selK); if (!x) return;
      const rows = all.filter((e) => lpNorm(e.label) === selK).sort(lpCmp).slice(-60), byD = new Map(); rows.forEach((e) => byD.set(e.date, Math.max(byD.get(e.date) || 0, top(e))));
      const pts = Array.from(byD.entries()).map(([d, v]) => ({ k: d, tipLabel: lpDay(d, true), l: D(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), value: v, tip: lpDay(d, true) + ': ' + lpFmt(v) + ' kg', open: { label: 'Open day', run: () => lpOpenAt(rows.find((r) => r.date === d)) } }));
      prog.append(h('div', { class: 'hub-lp-sub', text: x.name + ': heaviest weight over time' }), pts.length > 1 ? lpArea(pts, { unit: 'kg', label: x.name + ' progress', hue: 'rose', flat: true, fmt: (v) => lpFmt(v) }) : h('div', { class: 'hub-muted hub-small', text: 'One session so far. Progress shows from the second.' }));
    };
    if (ex.length) {
      const list = lpRank(ex.slice(0, 12).map((x) => ({ label: x.name, value: x.n, text: x.best ? lpFmt(x.best) + ' kg' : x.n + '×', sub: x.dates.size + ' sessions' + (x.best ? ' · best ' + lpDay(x.date) : ''), on: lpNorm(x.name) === selK, onclick: () => { U.pick.gym = lpNorm(x.name); P.saveUi(); P.refresh(); } })), { label: 'Exercises by how often', ci: 4 });
      out.push(lpCard({ hue: 'rose', icon: 'target', title: 'Exercises and personal bests', count: ex.length + ' exercises', note: 'The number on the right is your heaviest weight ever. Tap an exercise to see its progress.' }, [list, prog])); drawProg();
    }
    out.push(lpCard({ hue: 'stone', icon: 'list', title: 'Every session' , note: 'Newest first. Each row opens the Daily note at that line.' }, lpBrowse('gym', 'gym', { entries: es, scope: days === 365 ? 'the last year' : 'the last ' + days + ' days', placeholder: 'Search exercises: bench, squat, a date…', val: (e) => (e.fields.top ? lpFmt(e.fields.top) + ' kg' : e.fields.sets ? e.fields.sets + ' sets' : ''), total: (es2) => lpFmt(es2.reduce((a, e) => a + vol(e), 0)) + ' kg · ' + es2.reduce((a, e) => a + sets(e), 0) + ' sets', heading: 'Gym' })));
    return out;
  });
}

/* ================= BODY ================= */
const LP_UNITS = { Weight: 'kg' };
function lpBodyTab() {
  const host = lpTabHost('body'), days = lpRange('body', 30);
  return lpFill(host, async () => {
    const g = await lpGate('body', 'body', 'weighed 72.4 kg', 'target'); if (g.stop) return [lpTop('body'), g.stop];
    const to = todayKey(), from = addDays(to, -(days - 1)), es = g.all.filter((e) => e.date >= from);
    const wS = await lpSeries('body', 'Weight', days, 'Weight');
    if (!wS) return [lpTop('body', { range: 30 }), lpErrBox(() => { lpBump(); P.refresh(); })];
    const out = [lpTop('body', { range: 30 })], have = (s) => s.filter((p) => p.value > 0);
    const wv = have(wS), lastW = wv.length ? wv[wv.length - 1] : null, firstW = wv.length ? wv[0] : null;
    out.push(lpTiles([
      lpTile({ hue: 'sky', value: lastW ? lpFmt(lastW.value, 1) + ' kg' : 'no weigh-in', label: 'Weight', sub: lastW ? (wv.length > 1 ? (lastW.value - firstW.value > 0 ? '+' : lastW.value - firstW.value < 0 ? '−' : '') + lpFmt(Math.abs(lastW.value - firstW.value), 1) + ' kg over the range' : lpDay(lastW.date)) : 'in this range', spark: lpSpark(wS.map((p) => p.value), { w: 92, h: 26 }), tip: 'Latest weigh-in in this range, and the change since the first' })]));
    out.push(lpCard({ hue: 'sky', icon: 'target', title: 'Weight', count: wv.length + ' weigh-ins', note: 'The thick line is the 7-day average; thin dots are single weigh-ins. The scale does not start at zero, so small changes show.' },
      lpArea(wS.map((p) => ({ k: p.date, tipLabel: lpDay(p.date, true), l: days <= 7 ? D(p.date).toLocaleDateString(undefined, { weekday: 'short' }) : D(p.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), value: p.value > 0 ? p.value : null, tip: lpDay(p.date, true) + ': ' + (p.value > 0 ? lpFmt(p.value, 1) + ' kg' : 'no weigh-in'), open: lpDayOpen(p.date, 'Body') })), { unit: 'kg', label: 'Weight', avg: 7, hue: 'sky', fmt: (v) => lpFmt(v, 1) })));
    out.push(lpCard({ hue: 'stone', icon: 'list', title: 'Every reading', note: 'Newest first. Each row opens the Daily note at that line.' }, lpBrowse('body', 'body', { entries: es, scope: days === 365 ? 'the last year' : 'the last ' + days + ' days', placeholder: 'Search weigh-ins or a date…', val: (e) => (e.fields.value != null ? lpFmt(e.fields.value, 1) + ' ' + (LP_UNITS[e.label] || '') : ''), heading: 'Body' })));
    return out;
  });
}
