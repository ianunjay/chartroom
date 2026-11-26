/* ---------- Calendar filter (which date properties, categories and types show) ----------
   One Filter button in the Calendar toolbar (and on the small Home calendar) opens a popover with three lists:
     Dates      Created, Modified, Due, Finished and every other property that holds a date on your notes (due, remind, birthday, deliver_on...),
                each with how many notes carry it. A property turns on as a layer called "p:<name>" inside P.ui.cal.layers, next to the four
                built-in layers, so Month, Week, Year, Agenda, Month by month and the Home calendar all read it.
     Categories P.ui.cal.cats (the list that already existed). Empty means all.
     Types      P.ui.cal.types. Empty means all.
   All / None sit on each list. Everything is remembered in P.ui.cal (layout settings, data.json). Nothing is written to a note.
   Birthdays and anniversaries repeat every year: they are drawn on the same day in the year before, this year and the year after. */
const V8P_YEARLY = /birth|bday|anniversar/i, V8P_NONE = '\u0000none';
const V8P_DATE_SKIP = ['created', 'modified', 'date created', 'date modified'];
let V8P_CP = null;
/* Every property that holds a calendar date on at least one note, with counts. Recomputed when the note list changes. */
function v8pCalProps() {
  const notes = P.store.notes();
  if (V8P_CP && V8P_CP.notes === notes) return V8P_CP.list;
  const cnt = new Map();
  notes.forEach((n) => Object.keys(n.x || {}).forEach((k) => {
    if (V8P_DATE_SKIP.indexOf(k.toLowerCase()) >= 0) return;
    if ((n.x[k] || []).some((v) => !!okDate(String(v).replace(/\[\[|\]\]/g, '')))) cnt.set(k, (cnt.get(k) || 0) + 1);
  }));
  const list = Array.from(cnt.entries()).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  V8P_CP = { notes, list };
  return list;
}
/* The built-in layers and the property layers, in the order the popover shows them. */
function v8pCalLayerList() {
  const notes = P.store.notes(), taskDue = P.store.tasks.filter((t) => !t.done && t.due).length + ((typeof scanVaultTasks === 'function' ? scanVaultTasks() : []).filter((t) => t.state === 'open' && t.due && !isHidden(t)).length);
  const built = [['cr', 'Created', notes.filter((n) => n.cr).length, 'Notes on the day you created them'], ['md', 'Modified', notes.filter((n) => n.md && n.md !== n.cr).length, 'Notes on the day you last changed them'],
    ['due', 'Due', taskDue, 'Tasks with a due date, from your queue and from your notes'], ['done', 'Finished', P.ui.donelog.length, 'Tasks you ticked off in your queue']].map(([k, l, count, tip]) => ({ k, label: l, count, tip, prop: false }));
  return built.concat(v8pCalProps().map((x) => ({ k: 'p:' + x.key, label: /^(due|done|created|modified)$/i.test(x.key) ? x.key + ' (property)' : x.key, count: x.count, tip: 'Notes with a date in the property ' + x.key + (V8P_YEARLY.test(x.key) ? '. It repeats every year' : ''), prop: true })));
}
const v8pCalNoteCats = (n) => (n.c && n.c.length ? n.c : n.pc ? [n.pc] : []);
/* Does a note pass the category and type choices? */
function v8pCalFilterOk(n, c) {
  c = c || calState();
  if (c.cats && c.cats.length) { const cs = v8pCalNoteCats(n); if (!c.cats.some((x) => cs.indexOf(x) >= 0)) return false; }
  if (c.types && c.types.length) { const ts = (n.ty || []).map(typeNorm); if (!c.types.some((x) => ts.indexOf(typeNorm(x)) >= 0)) return false; }
  return true;
}
const v8pCalActiveProps = (c) => Object.keys(c.layers || {}).filter((k) => k.slice(0, 2) === 'p:' && c.layers[k]).map((k) => k.slice(2));
/* Adds the events of the switched-on date properties for one note. Called from calDayMap. */
function v8pCalNoteProps(n, c, put, base) {
  v8pCalActiveProps(c).forEach((name) => {
    const k = Object.keys(n.x || {}).find((x) => x === name); if (!k) return;
    (n.x[k] || []).forEach((raw) => {
      const d = okDate(String(raw).replace(/\[\[|\]\]/g, '')); if (!d) return;
      const e = Object.assign({}, base('prop', d), { label: name, hue: hashHue(name) });
      if (V8P_YEARLY.test(name)) [c.y - 1, c.y, c.y + 1].forEach((y) => { const dd = y + d.slice(4); if (okDate(dd)) put(dd, Object.assign({}, e, { d: dd })); });
      else put(d, e);
    });
  });
}
/* How many things are switched on, for the button. */
function v8pCalFilterCount(c) {
  c = c || calState();
  const extra = v8pCalActiveProps(c).length, cats = c.cats && c.cats.length ? 1 : 0, ty = c.types && c.types.length ? 1 : 0;
  return extra + cats + ty;
}
function v8pCalSet(c, k, on) { c.layers[k] = !!on; }
/* A list of choices with All / None and one checkbox per row. */
function v8pCalPopSection(p, o) {
  p.append(h('div', { class: 'v8p-fhead' }, h('h4', { text: o.title }), h('span', { class: 'v8p-fall' },
    h('button', { type: 'button', class: 'hub-btn flat', text: 'All', 'data-tip': 'Show all of these', onclick: o.all }), h('button', { type: 'button', class: 'hub-btn flat', text: 'None', 'data-tip': 'Hide all of these', onclick: o.none }))));
  const box = h('div', { class: 'v8p-fbox' });
  o.rows.forEach((r) => box.append(h('label', { class: 'hub-opt v8p-frow' + (r.on ? ' on' : ''), 'data-tip': r.tip || null }, h('input', { type: 'checkbox', class: 'hub-cb', checked: r.on ? true : null, onchange: (e) => r.set(e.target.checked) }),
    h('span', { class: 'v8p-fl', text: r.label }), h('em', { class: 'v8p-fn', text: String(r.count) }))));
  if (!o.rows.length) box.append(h('div', { class: 'hub-muted hub-small', text: o.empty || 'Nothing here yet.' }));
  p.append(box);
}
function v8pCalFilterPop(p, redraw) {
  const c = calState(), layers = v8pCalLayerList(), save = () => { P.saveUi(); redraw(); };
  v8pCalPopSection(p, { title: 'Dates', rows: layers.map((l) => ({ label: l.label, count: l.count, tip: l.tip, on: !!c.layers[l.k], set: (v) => { v8pCalSet(c, l.k, v); save(); } })),
    all: () => { layers.forEach((l) => v8pCalSet(c, l.k, true)); save(); }, none: () => { layers.forEach((l) => v8pCalSet(c, l.k, false)); save(); }, empty: 'No properties with dates yet.' });
  const cm = {}, tm = {}; P.store.notes().forEach((n) => { v8pCalNoteCats(n).forEach((x) => { cm[x] = (cm[x] || 0) + 1; }); (n.ty || []).forEach((x) => { tm[x] = (tm[x] || 0) + 1; }); });
  const top = (m, nmax) => Object.keys(m).sort((a, b) => m[b] - m[a] || a.localeCompare(b)).slice(0, nmax);
  const listOf = (title, arr, m, field, noun) => {
    const cur = c[field] || (c[field] = []), allOn = !cur.length, none = cur.length === 1 && cur[0] === V8P_NONE, pool = top(m, field === 'cats' ? 16 : 20);
    v8pCalPopSection(p, { title, rows: pool.map((x) => ({ label: x, count: m[x], tip: 'Show ' + noun + ' ' + x, on: !none && (allOn || cur.indexOf(x) >= 0),
      set: (v) => { let a = allOn ? pool.slice() : none ? [] : cur.filter((y) => y !== V8P_NONE); if (v) { if (a.indexOf(x) < 0) a.push(x); } else a = a.filter((y) => y !== x); c[field] = a.length === pool.length ? [] : a.length ? a : [V8P_NONE]; save(); } })),
    all: () => { c[field] = []; save(); }, none: () => { c[field] = [V8P_NONE]; save(); }, empty: 'None yet.' });
  };
  listOf('Categories', c.cats, cm, 'cats', 'notes in');
  listOf('Types', c.types, tm, 'types', 'notes of type');
  p.append(h('div', { class: 'hub-muted hub-small v8p-fnote', text: 'Applies to Month, Week, Year, Agenda, Month by month and the Calendar on Home. Remembered. Birthdays repeat every year.' }));
}
function v8pCalFilterBtn(redraw, mini) {
  const c = calState(), n = v8pCalFilterCount(c);
  return h('button', { type: 'button', class: 'hub-btn v8p-calfilter' + (n ? ' on' : ''), 'aria-label': 'Filter the calendar: which date properties, categories and types show' + (n ? ' (' + n + ' on)' : ''), 'data-tip': 'Choose which date properties (due, remind, birthday and others), categories and types show on the calendar. All and None on every list. Remembered.', onclick: (e) => pop(e.currentTarget, (p, again) => v8pCalFilterPop(p, () => { redraw(); if (again) again(); })) },
    ico('filter'), mini ? null : 'Filter', n ? h('b', { text: String(n) }) : null);
}
TIPS.push({ sel: '.v8p-calfilter', tip: 'Choose which date properties, categories and types show on the calendar' });
