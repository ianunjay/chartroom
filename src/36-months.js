/* ---------- Calendar: Calendar | Month by month ----------
   The calendar itself is untouched. This adds a switch above it and one more view: a list of notes, tasks and finished things grouped by
   month, newest first, with the same filters the calendar has (Created, Modified, Due, Finished and the category chips). */
const MONTH_OPEN = new Set();
function pageCalendarTab(B) {
  const U = P.ui, mode = U.calView === 'months' ? 'months' : 'cal';
  const bar = h('div', { class: 'hub-calsw' }, seg([{ v: 'cal', l: 'Calendar' }, { v: 'months', l: 'Month by month' }], mode, (v) => { U.calView = v; P.saveUi(); P.refresh(); }));
  bar.querySelectorAll('button').forEach((b, i) => b.setAttribute('data-tip', i === 0 ? 'Month, week, year and agenda views of the days' : 'Every note, task and finished thing in a list, one month after another, newest first'));
  const frag = activeDocument.createDocumentFragment();
  frag.append(bar, mode === 'months' ? pageMonths(B) : pageCalendar(B));
  return frag;
}
/* The same layers and category filter the calendar uses, shared with it. */
function monthFilters() {
  const c = calState(), save = () => { P.saveUi(); P.refresh(); };
  const L = [['cr', 'Created', 'Notes in the month you created them'], ['md', 'Modified', 'Notes in the month you last changed them'], ['due', 'Due', 'Tasks with a due date, from your queue and from your notes'], ['done', 'Finished', 'Tasks you ticked off in your queue']];
  const m = {}; P.store.notes().forEach((n) => { if (n.pc) m[n.pc] = (m[n.pc] || 0) + 1; });
  const top = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 6);
  return h('div', { class: 'hub-chips hub-gap hub-layers hub-mfilters' }, h('span', { class: 'hub-small hub-muted', text: 'Show' }),
    L.map(([k, l, tip]) => h('button', { class: 'hub-tgl' + (c.layers[k] ? ' on' : ''), 'aria-pressed': String(!!c.layers[k]), 'data-tip': tip + '. The same choice as on the calendar.', text: l, onclick: () => { c.layers[k] = !c.layers[k]; save(); } })),
    h('span', { class: 'hub-sp' }),
    top.map((k) => h('button', { class: 'hub-tgl' + (c.cats.indexOf(k) >= 0 ? ' on' : ''), 'aria-pressed': String(c.cats.indexOf(k) >= 0), 'data-tip': 'Show only ' + k + ' notes. The same choice as on the calendar.', text: k, onclick: () => { const i = c.cats.indexOf(k); if (i >= 0) c.cats.splice(i, 1); else c.cats.push(k); save(); } })), v8pCalFilterBtn(save, false));
}
/* Events grouped by month, newest month first; inside a month newest day first. */
function monthsData() {
  const map = calDayMap(), by = {};
  Object.keys(map).forEach((d) => { const m = d.slice(0, 7); (by[m] = by[m] || []).push.apply(by[m], map[d]); });
  const order = { due: 0, done: 1, created: 2, modified: 3, prop: 4 };
  return Object.keys(by).sort().reverse().map((ym) => ({ ym, ev: by[ym].slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : order[a.kind] - order[b.kind])) }));
}
function monthRow(e) {
  const late = e.kind === 'due' && e.d < todayKey();
  let title;
  if (e.note) title = h('a', { class: 'hub-wl', text: e.t, 'data-tip': 'Preview this note', onclick: () => new PeekModal(P.app, e.note).open() });
  else if (e.vt) title = h('a', { class: 'hub-wl', text: e.t, 'data-tip': 'Open the note this box is in', onclick: () => openNote(e.vt.n) });
  else title = h('span', { text: e.t });
  return h('div', { class: 'hub-mrw' + (late ? ' late' : ''), 'data-hue': e.hue }, h('span', { class: 'd hub-muted', text: e.d.slice(5) }), h('i', { 'aria-hidden': 'true' }), h('span', { class: 'tx' }, title),
    h('span', { class: 'k hub-muted hub-small', text: evLabel(e) + (e.cat && e.kind !== 'done' ? ' · ' + e.cat : '') + (late ? ' · ' + dayDiff(todayKey(), e.d) + ' days late' : '') }));
}
function pageMonths(B) {
  const U = P.ui, c = calState(), p = h('div', { class: 'hub-page hub-monthspage' }), all = monthsData(), lim = U.calMonths > 0 ? U.calMonths : 6, shown = all.slice(0, lim);
  p.append(monthFilters());
  if (!all.length) p.append(h('div', { class: 'hub-empty', text: c.layers.cr || c.layers.md || c.layers.due || c.layers.done ? 'Nothing matches these filters. Turn on another layer or clear the category.' : 'Every layer is off. Turn on Created, Modified, Due or Finished.' }));
  shown.forEach(({ ym, ev }) => {
    const open = MONTH_OPEN.has(ym), rows = (open ? ev : ev.slice(0, 25)), y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1, cnt = (k) => ev.filter((e) => e.kind === k).length, parts = [['created', 'created'], ['modified', 'changed'], ['due', 'due'], ['done', 'finished'], ['prop', 'dated']].filter((x) => cnt(x[0])).map((x) => cnt(x[0]) + ' ' + x[1]);
    const body = [h('div', { class: 'hub-mlist' }, rows.map(monthRow))];
    if (ev.length > 25) body.push(h('div', { class: 'hub-foot' }, h('span', { text: 'Showing ' + rows.length + ' of ' + ev.length }), h('button', { class: 'hub-btn', text: open ? 'Show fewer' : 'Show all ' + ev.length, 'data-tip': 'Expand or shrink this month', onclick: () => { if (open) MONTH_OPEN.delete(ym); else MONTH_OPEN.add(ym); P.refresh(); } })));
    const sec = section({ hue: 'sage', icon: 'list', title: MONTHS[m] + ' ' + y, count: parts.join(' · ') || ev.length + ' items', body });
    sec.querySelector('.hd h2').setAttribute('data-tip', 'Everything dated in ' + MONTHS[m] + ' ' + y + ', newest day first');
    p.append(sec);
  });
  if (all.length > shown.length) p.append(h('div', { class: 'hub-more' }, 'Showing ' + shown.length + ' of ' + all.length + ' months', h('button', { class: 'hub-btn', text: 'Show 6 earlier months', 'data-tip': 'Load six more months, going back in time', onclick: () => { U.calMonths = lim + 6; P.saveUi(); P.refresh(); } })));
  return p;
}
TIPS.push({ sel: '.hub-mrw .tx a', tip: 'Preview this note' }, { sel: '.hub-mrw .d', tip: 'Month and day' }, { sel: '.hub-calsw .hub-seg', tip: 'Switch between the calendar and the month by month list' });
