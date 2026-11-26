/* ---------- garden: keeping notes alive ----------
   Revisit brings back a few old notes a day, chosen by what you are working on now plus one at random, and spaces them out when you
   confirm they still hold.
   All of it is stored in the plugin's own data. Nothing here edits a note. */
const STEPS = [1, 3, 7, 16, 35, 80];
const addDays = (k, n) => { const d = D(k); d.setDate(d.getDate() + n); return key(d); };
const wordsOf = (n) => countWords((P.search.docs.get(n.path) || { text: '' }).text);
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ----- revisit ----- */
function revisitCandidates() {
  const t = todayKey(), R = P.ui.revisit, recent = {}, notes = P.store.notes();
  notes.filter((n) => dayDiff(t, n.md) <= 14 && !isOwnFile(n.path)).forEach((n) => n.tp.concat(n.tg, n.c).forEach((k) => { recent[k] = (recent[k] || 0) + 1; }));
  const SKIP_TAGS = ['daily-close', 'weekly-review', 'digest', 'reading-log'];
  return notes.filter((n) => !isOwnFile(n.path) && n.f !== 'Daily' && !n.tg.some((x) => SKIP_TAGS.indexOf(x) >= 0) && !(R.items[n.path] && R.items[n.path].retired) && !(LENSES.reading && LENSES.reading.f(n) && n.f === (P.settings.readingFolder || '').trim() && P.settings.readingFolder) && !v8hSnoozed(n) && wordsOf(n) >= 60 && (!R.items[n.path] || !R.items[n.path].due || R.items[n.path].due <= t)).map((n) => {
    const shared = n.tp.concat(n.tg, n.c).filter((k) => recent[k]), it = R.items[n.path], age = Math.min(2, dayDiff(t, n.md) / 120);
    return { n, w: 1 + 3 * Math.min(4, shared.length) + (it ? 2 : 0) + age, why: shared.length ? 'Shares "' + shared[0] + '" with notes you edited lately' : it ? 'Due again' : 'Not seen for a while' };
  });
}
function revisitToday() {
  const R = P.ui.revisit, t = todayKey();
  if (R.today.d !== t) {
    const rnd = mulberry(daySeed(7)), c = revisitCandidates();
    if (!c.length) return []; /* nothing to pick yet (index still loading, or an empty vault): do not lock in an empty day */
    const picks = c.map((x) => ({ x, k: Math.log(rnd() + 1e-9) / x.w })).sort((a, b) => b.k - a.k).slice(0, 3).map((p) => p.x), rest = c.filter((x) => picks.indexOf(x) < 0);
    const wild = rest.length ? rest[Math.floor(rnd() * rest.length)] : null;
    R.today = { d: t, list: picks.concat(wild ? [Object.assign({}, wild, { why: 'A wildcard, picked at random' })] : []).map((x) => x.n.path), done: {}, why: {} };
    picks.concat(wild ? [Object.assign({}, wild, { why: 'A wildcard, picked at random' })] : []).forEach((x) => { R.today.why[x.n.path] = x.why; });
    P.saveUi();
  }
  const byPath = new Map(P.store.notes().map((n) => [n.path, n]));
  return R.today.list.map((p) => byPath.get(p)).filter((n) => n && !(R.items[n.path] && R.items[n.path].retired) && !v8hSnoozed(n)); /* a snoozed note leaves too; a retired note leaves today's list at once; Undo or Restore brings it back */
}
/* Bring a retired note back into the pool. Chartroom data only. */
function restoreRevisit(path) {
  const R = P.ui.revisit, it = R.items[path]; if (!it || !it.retired) return () => {};
  const prevDone = R.today.done[path]; it.retired = false; it.due = ''; delete R.today.done[path]; P.saveUi();
  return () => { it.retired = true; if (prevDone) R.today.done[path] = prevDone; P.saveUi(); };
}
/* When a verdict brings the note back, in words. */
function revisitBackTip(path, v) {
  const it = P.ui.revisit.items[path]; if (v === 'retire') return 'Retired: it will not come back unless you restore it from the Retired list on the Old notes tab';
  if (!it || !it.due) return '';
  const d = dayDiff(it.due, todayKey()); return 'Comes back on ' + it.due + (d > 0 ? ' (in ' + d + ' day' + (d === 1 ? '' : 's') + ')' : '') + (v === 'true' ? '. Each Still true spaces it further: ' + STEPS.join(', ') + ' days' : '. Needs revising brings it back after 3 days');
}
function rateRevisit(n, v) {
  const R = P.ui.revisit, t = todayKey(), prev = JSON.stringify(R.items[n.path] || null), prevDone = R.today.done[n.path];
  if (prevDone) return () => {}; /* a double click must not count the same note twice */
  const it = R.items[n.path] || (R.items[n.path] = { n: 0, due: '', last: '', retired: false });
  if (v === 'true') { it.n++; it.due = addDays(t, STEPS[Math.min(it.n - 1, STEPS.length - 1)]); } else if (v === 'revise') it.due = addDays(t, 3); else if (v === 'retire') it.retired = true;
  it.last = t; R.today.done[n.path] = v; P.logEvent('revisit'); P.saveUi(); P.learn('revisit');
  return () => { if (prev === 'null') delete R.items[n.path]; else R.items[n.path] = JSON.parse(prev); if (prevDone) R.today.done[n.path] = prevDone; else delete R.today.done[n.path]; P.saveUi(); };
}
const VERDICT = { true: 'Still true', revise: 'Needs revising', retire: 'Retired' };
function revisitRow(n, again, big, compact) {
  const R = P.ui.revisit, done = R.today.done[n.path], ex = excerptOf(n, big ? 300 : 150), why = R.today.why[n.path] || '';
  const rate = (v) => () => { const undo = rateRevisit(n, v); if (v === 'revise') openAtEnd(n); toast(VERDICT[v] + ': ' + n.t + (v === 'true' ? '. Back in ' + STEPS[Math.min((R.items[n.path].n) - 1, STEPS.length - 1)] + ' days.' : ''), () => { undo(); again(); }); again(); };
  return h('div', { class: 'hub-rv' + (done ? ' done' : '') },
    h('div', { class: 'tt' }, h('a', { class: 'hub-wl ti', text: n.t, onclick: () => openNote(n) }), n.pc ? chip(n.pc, hueCat(n.pc)) : null, h('span', { class: 'hub-muted hub-small', text: wordsOf(n) + ' words · ' + rel(n.md) })),
    why ? h('div', { class: 'hub-faint hub-small', text: why }) : null, ex ? h('div', { class: 'hub-quote2', text: ex + '…' }) : null,
    done ? h('div', { class: 'hub-rvdone', 'data-tip': revisitBackTip(n.path, done) }, chip(VERDICT[done], done === 'true' ? 'sage' : done === 'revise' ? 'butter' : 'stone')) : h('div', { class: 'hub-chips' },
      h('button', { class: 'hub-btn pri', text: 'Still true', 'data-tip': 'It holds. It comes back later: tomorrow, then 3 days, a week, and so on', onclick: rate('true') }),
      h('button', { class: 'hub-btn', text: 'Needs revising', 'data-tip': 'Opens the note now and brings it back in 3 days', onclick: rate('revise') }),
      h('button', { class: 'hub-btn flat', text: 'Retire', 'data-tip': 'Take this note out of Revisit for good. It never comes back unless you restore it from the Retired list below. The note itself is untouched', onclick: rate('retire') }),
      h('button', { class: 'hub-btn flat', text: 'Open', onclick: () => openNote(n) })));
}
/* ----- retired list (t6): shows recent retirements first, older ones behind a chip, capped rows ----- */
const T6R = { view: '', cap: 25 }; /* in memory only: which chip is open and how many rows show */
const RET_PAGE = 25;
/* Forget verdicts for notes that no longer exist, at most once a day, and only when the note index has loaded. Chartroom data only. */
function pruneRevisit() {
  const R = P.ui.revisit, t = todayKey(), notes = P.store.notes(); if (R.pruned === t || notes.length < 20) return 0;
  const have = new Set(notes.map((m) => m.path)); let n = 0;
  Object.keys(R.items).forEach((k) => { if (!have.has(k)) { delete R.items[k]; delete R.today.done[k]; delete R.today.why[k]; n++; } });
  R.pruned = t; if (n) P.saveUi(); return n;
}
function retiredGroups() {
  const R = P.ui.revisit, t = todayKey(), all = Object.keys(R.items).filter((k) => R.items[k].retired).sort((a, b) => ((R.items[b].last || '') < (R.items[a].last || '') ? -1 : 1));
  const age = (k) => (R.items[k].last ? dayDiff(t, R.items[k].last) : 9999);
  return { all, today: all.filter((k) => age(k) <= 0), week: all.filter((k) => age(k) <= 6), older: all.filter((k) => age(k) > 6) };
}
function retiredPanel(again) {
  pruneRevisit(); const R = P.ui.revisit, g = retiredGroups(); if (!g.all.length) return null;
  const byP = new Map(P.store.notes().map((m) => [m.path, m])), v = T6R.view && g[T6R.view] ? T6R.view : (g.today.length ? 'today' : g.week.length ? 'week' : 'older'), list = g[v];
  const set = (x) => () => { T6R.view = x; T6R.cap = RET_PAGE; P.refresh(); };
  const tab = (x, l, tip) => h('button', { type: 'button', class: 'hub-btn sm hub-t6-chip' + (v === x ? ' on' : ''), 'aria-pressed': String(v === x), 'data-tip': tip, onclick: set(x) }, l + ' ', h('span', { class: 'hub-faint', text: String(g[x].length) }));
  const shown = list.slice(0, T6R.cap), rows = h('ul', { class: 'hub-rows' }, shown.map((k) => { const m = byP.get(k), on = R.items[k].last;
    return h('li', null, h('span', { class: 'tx' }, m ? h('a', { class: 'hub-wl', text: m.t, onclick: () => openNote(m) }) : h('span', { class: 'hub-muted', text: k.replace(/\.md$/, '').split('/').pop() + ' (note not found)' })), h('span', { class: 'hub-faint hub-small', text: on ? 'Retired ' + (on === todayKey() ? 'today' : on) : '' }),
      h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Restore', 'data-tip': 'Put this note back in the Revisit pool', onclick: () => { const undo = restoreRevisit(k); toast('Restored: ' + (m ? m.t : k), () => { undo(); again(); }); again(); } }))); }));
  if (list.length > shown.length) rows.append(h('li', { class: 'hub-i6-morerow' }, h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Show ' + Math.min(RET_PAGE, list.length - shown.length) + ' more (' + (list.length - shown.length) + ' left)', 'data-tip': 'Rows are shown ' + RET_PAGE + ' at a time to keep the page light', onclick: () => { T6R.cap += RET_PAGE; P.refresh(); } })));
  return h('details', { class: 'hub-k6-ret hub-t6-ret', open: T6R.open ? '' : null, ontoggle: (e) => { T6R.open = e.currentTarget.open; } }, h('summary', { 'data-tip': 'Notes you retired. They never come back to Revisit unless you restore them here', text: 'Retired (' + g.all.length + ')' }),
    h('div', { class: 'hub-muted hub-small hub-t6-note', text: 'Retire takes a note out of Revisit for good. Only the verdict (a flag and the date) is remembered, in Chartroom\'s own data file. Your note is never changed. Verdicts for notes you delete are cleaned up automatically.' }),
    h('div', { class: 'hub-chips hub-t6-chips' }, tab('today', 'Retired today', 'Notes you retired today'), tab('week', 'This week', 'Retired in the last 7 days, including today'), tab('older', 'Older', 'Retired more than a week ago'), h('button', { type: 'button', class: 'hub-btn flat sm' + (v === 'all' ? ' on' : ''), text: 'Show all ' + g.all.length, 'data-tip': 'Every retired note, newest first', onclick: set('all') })),
    list.length ? rows : h('div', { class: 'hub-muted hub-small', text: v === 'today' ? 'Nothing retired today.' : 'Nothing here.' }));
}
function pageRevisit(B, compact) {
  const p = h('div', { class: 'hub-page' }), R = P.ui.revisit, again = () => P.refresh(), dk = v8hRevisitDeck('rv-page', false), list = dk.list, done = list.filter((n) => R.today.done[n.path]).length;
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'A few old notes a day, chosen by what you are working on, plus one at random. Swipe through them.' }), h('h1', { class: 'hub-title', text: 'Old notes' })),
    h('div', { class: 'hub-actions' }, h('span', { class: 'hub-chip', 'data-hue': done === list.length && list.length ? 'sage' : 'sky', text: done + ' of ' + list.length + ' today' }))));
  const reviewed = Object.keys(R.items).filter((k) => R.items[k].n).length, retired = Object.keys(R.items).filter((k) => R.items[k].retired).length;
  const ret = compact ? null : retiredPanel(again);
  add(p, [dk.el, ret, compact ? null : h('div', { class: 'hub-muted hub-small' }, 'Why this works: notes you keep returning to stay alive, and revising them is how ideas get better. ' + reviewed + ' notes confirmed so far' + (retired ? ', ' + retired + ' retired' : '') + '. Everything here is remembered by the plugin, not written into your notes.')]);
  return p;
}
function revisitSection(B) {
  const R = P.ui.revisit, dk = v8hRevisitDeck('rv-home', true), list = dk.list, done = list.filter((n) => R.today.done[n.path]).length;
  return section({ hue: 'sage', icon: 'bulb', title: 'Revisit', tour: 'revisit', count: done + ' of ' + list.length + ' today', countGo: ['Open the Old notes tab in Garden', () => B.go('revisit')], body: [dk.el, h('div', { class: 'hub-foot' }, h('span', { text: 'Old notes, brought back on purpose' }), h('a', { class: 'hub-link', text: 'Open Garden', onclick: () => B.go('revisit') }))] });
}


/* Icons shared with Views (pin, star). */
Object.assign(ICONS, {
  'wg-pin': '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>',
  'wg-star': '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
});

/* One quiet line on Home: what the Garden has waiting, and a way to close the day. */
function gardenLine() {
  const rv = revisitToday().filter((n) => !P.ui.revisit.today.done[n.path]).length, closed = P.ui.close && P.ui.close.d === todayKey();
  const bits = [];
  if (rv) bits.push(h('a', { class: 'hub-link', text: rv + ' note' + (rv === 1 ? '' : 's') + ' to revisit', 'data-tip': 'Old notes brought back on purpose. Opens Garden', onclick: () => openPageTab('garden', 'revisit') }));
  bits.push(h('a', { class: 'hub-link', text: closed ? 'Day closed' : 'Close the day', 'data-tip': closed ? 'You already closed today. Run it again to add more' : 'Two minutes: what finished, tomorrow\'s first task, one line. Saves one new note', onclick: () => new CloseModal(P.app).open() }));
  const line = h('div', { class: 'hub-gardenline' });
  bits.forEach((b, i) => { if (i) line.append(h('span', { class: 'hub-faint', text: '·' })); line.append(b); });
  return line;
}

/* A note renamed or moved keeps its Garden history: revisit schedule and pipeline links are all keyed by path. */
function migratePath(old, np) {
  if (!old || !np || old === np) return;
  const U = P.ui, R = U.revisit; let hit = false;
  const mv = (o) => { if (o && Object.prototype.hasOwnProperty.call(o, old)) { o[np] = o[old]; delete o[old]; hit = true; } };
  mv(R.items); mv(R.today.done); mv(R.today.why);
  if (Array.isArray(R.today.list)) R.today.list = R.today.list.map((x) => { if (x === old) { hit = true; return np; } return x; });
  ((U.content || {}).items || []).forEach((it) => { if (it.note === old) { it.note = np; hit = true; } });
  if (hit) P.saveUi();
}
