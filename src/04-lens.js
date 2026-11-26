/* ---------- lenses: one engine for table, cards, list and kanban ----------
   Filters, sorting and grouping work on any property. Built-in short codes are
   t name, pc category, s status, ty type, tp topics, org, pe people, wt work type, cr created, md modified.
   Any other frontmatter property is "x:name". */
let LENSES = {};
const PROPS = { t: 'Name', pc: 'Category', s: 'Status', ty: 'Type', tp: 'Topics', org: 'Org', pe: 'People', wt: 'Work type', cr: 'Created', md: 'Modified' };
const wtLabel = () => { const w = (P.settings.workTypeProp || '').trim(); return w ? w.charAt(0).toUpperCase() + w.slice(1) : 'Work type'; }; /* the label follows whatever property you chose, e.g. Project */
const propLabel = (k) => (k === 'wt' ? wtLabel() : k === 'c' ? 'Category' : PROPS[k]) || (k === 'with' ? 'With' : k.slice(0, 2) === 'x:' ? k.slice(2) : k);
const VIEW_ICON = { Kanban: 'board', Cards: 'cards', Table: 'table', List: 'list' };
const EMPTY = '(empty)';
const DRAGGABLE = (g) => g === 's' || g === 'pc' || g === 'ty' || g.slice(0, 2) === 'x:';

function buildLenses() {
  const S = P.settings, L = {};
  const wk = (S.workFolder || '').trim(), rf = (S.readingFolder || '').trim(), rt = (S.readLaterTag || '').trim();
  L.pipeline = { label: 'Pipeline', base: 'Pipeline.base', hue: 'sage', f: (n) => n.s !== '', views: ['Kanban', 'Cards', 'Table', 'List'], group: 's', props: ['t', 'pc', 's', 'ty', 'md'], filters: ['s', 'pc', 'ty', 'tp'] };
  if (wk) L.work = { label: 'Work', base: 'Work.base', hue: 'teal', f: (n) => inFolder(n, wk), views: ['Table', 'Cards', 'List', 'Kanban'], group: 'none', props: ['t'].concat((S.workTypeProp || '').trim() ? ['wt'] : [], ['pe', 'md']), filters: ['wt', 'pe', 'ty', 'tp'] };
  if (rf || rt) L.reading = { label: 'Reading', base: 'Reading.base', hue: 'rose', f: (n) => (rt && n.tg.indexOf(rt) >= 0) || (rf && inFolder(n, rf)), views: ['Cards', 'List', 'Table'], group: 'none', props: ['t', 'tp', 'cr'], filters: ['pc', 'tp', 'ty'] };
  /* Custom lenses: one per line, "Name | folder:X | tag:Y | category:A,B | status:S | has:property". All parts must match. */
  String(S.customLenses || '').split('\n').forEach((line, i) => {
    const parts = line.split('|').map((x) => x.trim()).filter(Boolean);
    if (parts.length < 1) return;
    const name = parts.shift(), rules = parts.map((p) => { const j = p.indexOf(':'); return j > 0 ? [p.slice(0, j).trim().toLowerCase(), p.slice(j + 1).trim()] : null; }).filter(Boolean);
    const f = (n) => rules.every(([k, v]) => {
      if (k === 'folder') return inFolder(n, v);
      if (k === 'tag') return csv(v).some((t) => n.tg.indexOf(t.replace(/^#/, '')) >= 0);
      if (k === 'category') return csv(v).some((c) => n.c.indexOf(c) >= 0);
      if (k === 'status') return csv(v).some((s) => n.s.toLowerCase() === s.toLowerCase());
      if (k === 'has') return csv(v).every((p) => (PROPS[p] ? vals(n, p).length : (n.x[p] || []).length) > 0);
      return true;
    });
    L['c' + (i + 1)] = { label: name, base: null, hue: HUE_LIST[(i + 3) % HUE_LIST.length], f, views: ['Table', 'Cards', 'List', 'Kanban'], group: 'none', props: ['t', 'pc', 's', 'md'], filters: ['pc', 's', 'ty', 'tp'], custom: true };
  });
  L.everything = { label: 'Everything', base: 'Everything.base', hue: 'stone', f: () => true, views: ['Table', 'Cards', 'List'], group: 'none', props: ['t', 'pc', 's', 'md'], filters: ['pc', 's', 'ty', 'tp', 'org'] };
  if (typeof d1AddKindLenses === 'function') d1AddKindLenses(L); /* one lens per kind of thing: Restaurants, Books, Movies... (56-d1-views.js) */
  LENSES = L;
  Object.keys(P.ui.lens || {}).forEach((k) => { if (!L[k]) delete P.ui.lens[k]; });
  if (!L[P.ui.lensKey]) P.ui.lensKey = 'pipeline';
}
function lensState(k) {
  const L = P.ui.lens;
  if (!L[k]) { const def = LENSES[k]; L[k] = { view: def.views[0], f: {}, extra: [], sortK: 'md', dir: -1, group: def.group, props: def.props.slice(), q: '', collapsed: {}, limit: 60 }; }
  const s = L[k], def2 = LENSES[k] || {}; /* a saved state from an older version may lack a field: fill in only what is missing */
  if (!s.view) s.view = (def2.views || ['Table'])[0];
  if (!s.f || typeof s.f !== 'object') s.f = {};
  if (!s.sortK) s.sortK = 'md';
  if (s.dir !== 1 && s.dir !== -1) s.dir = -1;
  if (s.group == null) s.group = def2.group || 'none';
  if (!Array.isArray(s.props)) s.props = (def2.props || []).slice();
  if (typeof s.q !== 'string') s.q = '';
  if (!(s.limit > 0)) s.limit = 60;
  if (!L[k].extra) L[k].extra = [];
  if (!L[k].collapsed || typeof L[k].collapsed !== 'object') L[k].collapsed = {};
  return L[k];
}
/* Which properties exist on the notes of a lens, for the filter and group pickers. */
function lensPropKeys(key) {
  const base = lensItems(key, true), seen = {};
  base.forEach((n) => Object.keys(n.x).forEach((k) => { (seen[k] = seen[k] || new Set()); n.x[k].forEach((v) => seen[k].add(v)); }));
  return Object.keys(seen).filter((k) => seen[k].size >= 1 && seen[k].size <= 80).sort().map((k) => 'x:' + k);
}
/* Every property on the notes of a lens, most used first, for Group by. */
function lensAllKeys(key) {
  const c = {}; lensItems(key, true).forEach((n) => Object.keys(n.x).forEach((k) => { c[k] = (c[k] || 0) + 1; }));
  return Object.keys(c).sort((a, b) => c[b] - c[a] || (a < b ? -1 : 1)).map((k) => 'x:' + k);
}
function lensItems(k, noFilter) {
  const def = LENSES[k], st = lensState(k), q = (st.q || '').toLowerCase();
  const out = P.store.notes().filter((n) => {
    if (!def.f(n)) return false;
    if (noFilter) return true;
    if (q && n.t.toLowerCase().indexOf(q) < 0) return false;
    for (const f in st.f) {
      const a = st.f[f];
      if (!a || !a.length) continue;
      const v = vals(n, f);
      const ci = f === 'with' ? a.map((x) => String(x).toLowerCase()) : null; /* Everything with a person ignores capital letters, like the counts on the People card */
      if (!(a.indexOf(EMPTY) >= 0 && !v.length) && !v.some((x) => (ci ? ci.indexOf(String(x).toLowerCase()) >= 0 : a.indexOf(x) >= 0))) return false;
    }
    return true;
  });
  const kk = st.sortK, d = st.dir;
  out.sort((a, b) => {
    if (kk === 't') return d * a.t.localeCompare(b.t);
    let x, y;
    if (kk === 's') { x = STATUS_ORDER.indexOf(a.s); y = STATUS_ORDER.indexOf(b.s); }
    else if (kk.slice(0, 2) === 'x:') { x = (vals(a, kk)[0] || ''); y = (vals(b, kk)[0] || ''); if (/^-?\d+(\.\d+)?$/.test(x) && /^-?\d+(\.\d+)?$/.test(y)) { x = Number(x); y = Number(y); } } /* numbers sort as numbers, so 10 comes after 9 */
    else { x = a[kk] || ''; y = b[kk] || ''; if (Array.isArray(x)) x = x[0] || ''; if (Array.isArray(y)) y = y[0] || ''; }
    return x < y ? -d : x > y ? d : 0;
  });
  return out;
}
function groupVal(n, g) { if (g === 'none') return ''; const v = vals(n, g)[0]; return v || (g === 's' ? 'No status' : 'No value'); }
const groupHue = (g, v) => (g === 's' ? STATUS_HUE[v] || 'stone' : g === 'pc' ? hueCat(v) : hashHue(v));
function grouped(items, st) {
  const m = {}, order = [];
  items.forEach((n) => { const g = groupVal(n, st.group); if (!m[g]) { m[g] = []; order.push(g); } m[g].push(n); });
  if (st.group === 's') order.sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b));
  return { m, order };
}
function inboxNotes() { return P.store.notes().filter((n) => n.s === 'Inbox' || n.s === STATUS_ORDER[0]).sort((a, b) => (a.cr < b.cr ? 1 : -1)); }

/* Move a note by changing the grouped property. Writes to the note's properties. */
async function moveNote(n, g, val) {
  let undo;
  try {
    const none = val === 'No status' || val === 'No value';
    if (g === 's') undo = await P.store.setStatus(n, none ? '' : val);
    else if (g === 'pc') undo = none ? await P.store.setProp(n, 'categories', [], () => { n.pc = ''; n.c = []; }) : await P.store.setCategory(n, val);
    else if (g === 'ty') undo = none ? await P.store.setProp(n, 'type', [], () => { n.ty = []; }) : await P.store.setType(n, val);
    else if (g.slice(0, 2) === 'x:') undo = await P.store.setGeneric(n, g.slice(2), none ? '' : val);
    else { toast('This property cannot be changed by dragging'); return; }
  } catch (e) { if (!(e instanceof ReadOnlyError)) toast('Could not write the property: ' + e.message); return; }
  P.learn('drag'); P.refresh();
  toast('Moved "' + (n.t.length > 30 ? n.t.slice(0, 29) + '…' : n.t) + '" to ' + val, async () => { await undo(); P.refresh(); });
}

function cell(n, k, node) {
  if (k === 't') return h('a', { class: 'hub-wl', text: n.t, onclick: node ? (e) => { const el = e.currentTarget; twiceOpen(n, () => openNode(n, el)); } : (e) => v8sNoteClick(n, e.currentTarget) }); /* v8s: single click = Chartroom view, double = note */
  if (k === 's') return n.s ? chip(n.s, STATUS_HUE[n.s]) : h('span');
  if (k === 'pc') return n.pc ? chip(n.pc, hueCat(n.pc)) : h('span');
  if (k === 'cr' || k === 'md') return h('span', { class: 'hub-muted hub-num', text: rel(n[k]), title: n[k] });
  return h('div', { class: 'hub-chips' }, vals(n, k).slice(0, 3).map((x) => chip(x)));
}
function openNote(n, newTab) { P.app.workspace.getLeaf(!!newTab).openFile(n.file); }

function lensView(key, o) {
  o = o || {};
  const def = LENSES[key], st = lensState(key);
  const root = h('div', { class: P.ui.density === 'compact' ? 'hub-compact' : '' }), tb = h('div', { class: 'hub-tb' }), fc = h('div', { class: 'hub-fchips' }), kc = h('div', { class: 'hub-kindrow' }), gl = h('div', { class: 'hub-glance' }), body = h('div');
  root.append(tb, fc, kc, gl, body);
  const cnt = h('span', { class: 'hub-cnt' });
  const filterCount = () => Object.keys(st.f).reduce((c, f) => c + (st.f[f] || []).length, 0);
  const save = () => P.saveUi();
  const redo = (r) => { save(); r(); drawTb(); drawBody(); };

  function drawTb() {
    tb.empty();
    tb.append(seg(def.views.map((v) => ({ v, l: v, i: VIEW_ICON[v] })), st.view, (v) => {
      P.learn('view'); st.view = v; if (v === 'Kanban' && st.group === 'none') st.group = key === 'work' && (P.settings.workTypeProp || '').trim() ? 'wt' : 'pc';
      save(); drawTb(); drawBody(); if (o.onView) o.onView(v);
    }));
    if (!o.compact) tb.append(h('label', { class: 'hub-search' }, ico('search'), h('input', { placeholder: 'Search names', value: st.q || '', 'aria-label': 'Search names', oninput: (e) => { st.q = e.target.value; drawBody(); } })));
    tb.append(h('button', { class: 'hub-btn' + (filterCount() ? ' on' : ''), onclick: (e) => pop(e.currentTarget, filterPop) }, ico('filter'), 'Filter', filterCount() ? h('b', { text: filterCount() }) : null));
    if (!o.compact) {
      tb.append(h('button', { class: 'hub-btn', onclick: (e) => pop(e.currentTarget, sortPop) }, ico('sort'), 'Sort: ' + propLabel(st.sortK) + (st.dir > 0 ? ' ↑' : ' ↓')));
      if (!(st.view === 'Kanban' && o.colsHeader)) tb.append(h('button', { class: 'hub-btn' + (st.group !== 'none' ? ' on' : ''), onclick: (e) => pop(e.currentTarget, groupPop) }, ico('group'), (st.view === 'Kanban' ? 'Columns from: ' : 'Group: ') + (st.group === 'none' ? 'none' : propLabel(st.group)))); /* the Board page has its own Columns from control in the card header */
      if (st.view !== 'Kanban') tb.append(h('button', { class: 'hub-btn', onclick: (e) => pop(e.currentTarget, propsPop) }, ico('sliders'), 'Properties'));
    }
    tb.append(h('span', { class: 'hub-sp' }), cnt);
  }
  /* Filter by any property: the lens's own filters first, then any property you add. */
  function filterPop(p, again) {
    const base = lensItems(key, true), active = (k) => ((st.f[k] || []).length ? 0 : 1), shown = def.filters.concat(st.extra.filter((k) => def.filters.indexOf(k) < 0)).sort((a, b) => active(a) - active(b));
    shown.forEach((f) => {
      const m = {}; let empty = 0;
      base.forEach((n) => { const v = vals(n, f); if (!v.length) empty++; v.forEach((x) => { m[x] = (m[x] || 0) + 1; }); });
      const ks = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 16); (st.f[f] || []).forEach((v) => { if (m[v] && ks.indexOf(v) < 0) ks.push(v); }); /* a chosen value always stays visible */
      if (!ks.length && !empty) return;
      const toggle = (v) => { const a = st.f[f] || (st.f[f] = []), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); P.learn('filter'); redo(again); };
      const head = h('h4', null, propLabel(f), st.extra.indexOf(f) >= 0 ? h('button', { class: 'hub-x', 'aria-label': 'Remove this filter', text: '×', onclick: () => { st.extra.splice(st.extra.indexOf(f), 1); delete st.f[f]; redo(again); } }) : null);
      p.append(head, h('div', { class: 'hub-chips' }, ks.map((v) => h('button', { class: 'hub-tgl' + ((st.f[f] || []).indexOf(v) >= 0 ? ' on' : ''), text: v + ' ' + m[v], onclick: () => toggle(v) })),
        empty ? h('button', { class: 'hub-tgl' + ((st.f[f] || []).indexOf(EMPTY) >= 0 ? ' on' : ''), text: EMPTY + ' ' + empty, onclick: () => toggle(EMPTY) }) : null));
    });
    const more = Object.keys(PROPS).filter((k) => k !== 't' && k !== 'cr' && k !== 'md' && shown.indexOf(k) < 0 && (k !== 'wt' || (P.settings.workTypeProp || '').trim())).concat(lensPropKeys(key).filter((k) => shown.indexOf(k) < 0));
    if (more.length) {
      const sel = h('select', { 'aria-label': 'Filter by another property', onchange: (e) => { if (e.target.value) { st.extra.push(e.target.value); redo(again); } } }, h('option', { value: '', text: 'Filter by another property…' }), more.map((k) => h('option', { value: k, text: propLabel(k) })));
      p.append(h('h4', { text: 'More' }), sel);
    }
    p.append(h('button', { class: 'hub-btn', text: 'Clear all', onclick: () => { st.f = {}; redo(again); } }));
  }
  function sortPop(p, again) {
    p.append(h('h4', { text: 'Sort by' }));
    ['md', 'cr', 't', 's', 'pc'].concat(lensPropKeys(key).slice(0, 12)).forEach((k) => p.append(h('button', { class: 'hub-btn flat start', onclick: () => { st.sortK = k; redo(again); } }, (st.sortK === k ? '● ' : '○ ') + propLabel(k))));
    p.append(h('h4', { text: 'Order' }), seg([{ v: 1, l: 'Ascending' }, { v: -1, l: 'Descending' }], st.dir, (v) => { st.dir = v; redo(again); }));
  }
  function groupPop(p, again) {
    p.append(h('h4', { text: 'Group by' }));
    ['none', 's', 'pc', 'ty', 'tp', 'pe'].concat((P.settings.workTypeProp || '').trim() ? ['wt'] : [], ['org'], lensAllKeys(key)).forEach((k) => p.append(h('button', { class: 'hub-btn flat start', onclick: () => { st.group = k; if (k === 'none' && st.view === 'Kanban') st.view = def.views[1]; redo(again); } }, (st.group === k ? '● ' : '○ ') + (k === 'none' ? 'None' : propLabel(k)))));
  }
  function propsPop(p) {
    p.append(h('h4', { text: 'Show properties' }));
    Object.keys(PROPS).filter((k) => k !== 't').concat(lensPropKeys(key)).forEach((k) => {
      const on = st.props.indexOf(k) >= 0;
      p.append(h('label', { class: 'hub-opt' + (on ? ' on' : '') }, h('input', { type: 'checkbox', class: 'hub-cb', checked: on ? true : null, onchange: () => { const i = st.props.indexOf(k); if (i >= 0) st.props.splice(i, 1); else st.props.push(k); save(); drawBody(); } }), propLabel(k)));
    });
  }
  /* The filters that are on, as chips you can remove one by one. Not shown in the small Home board. */
  function drawChips() {
    fc.empty(); if (o.compact) return;
    Object.keys(st.f).forEach((f) => (st.f[f] || []).forEach((v) => fc.append(h('button', { type: 'button', class: 'hub-chip hub-fchip', 'data-hue': 'sky', 'aria-label': 'Remove the filter ' + propLabel(f) + ': ' + (v === EMPTY ? 'none' : v), 'data-tip': 'Showing only notes with ' + propLabel(f) + ' = ' + (v === EMPTY ? 'nothing set' : v) + '. Click to remove this filter.',
      onclick: () => { const a = st.f[f] || []; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); if (!a.length) delete st.f[f]; P.learn('filter'); redo(() => {}); } }, propLabel(f) + ': ' + (v === EMPTY ? 'none' : v), h('span', { class: 'x', 'aria-hidden': 'true', text: '×' })))));
    if (fc.children.length > 1) fc.append(h('button', { type: 'button', class: 'hub-btn flat', text: 'Clear all', 'data-tip': 'Remove every filter', onclick: () => { st.f = {}; redo(() => {}); } }));
  }
  function drawBody() {
    drawChips(); body.empty(); kc.empty(); gl.empty();
    const items = lensItems(key), total = lensItems(key, true).length;
    if (o.kinds) viewsExtras(key, st, items, kc, gl, () => { save(); drawTb(); drawBody(); });
    cnt.textContent = 'Showing ' + (st.view === 'Kanban' ? items.length : Math.min(items.length, st.limit)) + ' of ' + total;
    if (!items.length) { body.append(h('div', { class: 'hub-empty', text: 'Nothing matches these filters. Clear a filter to see more.' })); return; }
    if (st.view === 'Kanban') body.append(kanban(key, items, st, drawBody, o));
    else if (st.view === 'Table') body.append(tableView(items, st, drawBody, o));
    else if (st.view === 'Cards') body.append(cardsView(items, st, drawBody, o));
    else body.append(listView(items, st, drawBody, o));
    if (st.view !== 'Kanban' && items.length > st.limit) body.append(h('div', { class: 'hub-more' }, 'Showing ' + st.limit + ' of ' + items.length, h('button', { class: 'hub-btn', text: 'Show 60 more', onclick: () => { st.limit += 60; drawBody(); } })));
  }
  drawTb(); drawBody();
  return root;
}

function tableView(items, st, redraw, o) {
  const cols = ['t'].concat(st.props.filter((k) => k !== 't'));
  const wrap = h('div', { class: 'hub-tblwrap' }), t = h('table', { class: 'hub-tbl' }), tr = h('tr');
  cols.forEach((k) => tr.append(h('th', { text: propLabel(k) + (st.sortK === k ? (st.dir > 0 ? ' ↑' : ' ↓') : ''), onclick: () => { if (st.sortK === k) st.dir = -st.dir; else { st.sortK = k; st.dir = 1; } P.saveUi(); redraw(); } })));
  t.append(h('thead', null, tr));
  const tb = h('tbody');
  const rows = (list) => list.slice(0, st.limit).forEach((n) => { const r = h('tr'); cols.forEach((k) => r.append(h('td', { class: k === 't' ? 't' : '' }, cell(n, k, o && o.kinds)))); tb.append(r); });
  if (st.group !== 'none') {
    const g = grouped(items, st);
    g.order.forEach((name) => {
      const closed = st.collapsed['t' + name];
      tb.append(h('tr', { class: 'g' }, h('td', { colspan: cols.length, onclick: () => { st.collapsed['t' + name] = !closed; redraw(); } }, (closed ? '▸ ' : '▾ ') + name, h('span', { text: g.m[name].length }))));
      if (!closed) rows(g.m[name]);
    });
  } else rows(items);
  t.append(tb); wrap.append(t);
  return wrap;
}
function cardsView(items, st, redraw, o) {
  const wrap = h('div');
  const grid = (list) => {
    const g = h('div', { class: 'hub-cards' });
    list.slice(0, st.limit).forEach((n) => g.append(h('div', { class: 'hub-card2 hub-wg-gal', 'data-hue': n.pc ? hueCat(n.pc) : null, onclick: (e) => { const el = e.currentTarget; twiceOpen(n, () => (o && o.kinds ? openNode(n, el) : new PeekModal(P.app, n).open())); } },
      h('div', { class: 'hub-chips' }, n.pc ? chip(n.pc, hueCat(n.pc)) : null, n.s ? chip(n.s, STATUS_HUE[n.s]) : null),
      h('div', { class: 't', text: n.t }),
      n.tp.length ? h('div', { class: 'hub-chips' }, n.tp.slice(0, 2).map((x) => chip(x))) : null,
      h('div', { class: 'f' }, ratingChip(n), 'Modified ' + rel(n.md)))));
    return g;
  };
  if (st.group !== 'none') {
    const g = grouped(items, st);
    g.order.forEach((name) => { const closed = st.collapsed['c' + name]; wrap.append(h('div', { class: 'hub-gh', onclick: () => { st.collapsed['c' + name] = !closed; redraw(); } }, (closed ? '▸ ' : '▾ ') + name, h('span', { text: g.m[name].length }))); if (!closed) wrap.append(grid(g.m[name])); });
  } else wrap.append(grid(items));
  return wrap;
}
function listView(items, st, redraw, o) {
  const wrap = h('div');
  const rows = (list) => { const u = h('ul', { class: 'hub-rows' }); list.slice(0, st.limit).forEach((n) => u.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't', o && o.kinds)), ratingChip(n), n.pc ? chip(n.pc, hueCat(n.pc)) : null, n.s ? chip(n.s, STATUS_HUE[n.s]) : null, h('span', { class: 'rt', text: rel(n.md) })))); return u; };
  if (st.group !== 'none') {
    const g = grouped(items, st);
    g.order.forEach((name) => { const closed = st.collapsed['l' + name]; wrap.append(h('div', { class: 'hub-gh', onclick: () => { st.collapsed['l' + name] = !closed; redraw(); } }, (closed ? '▸ ' : '▾ ') + name, h('span', { text: g.m[name].length }))); if (!closed) wrap.append(rows(g.m[name])); });
  } else wrap.append(rows(items));
  return wrap;
}
function kanban(key, items, st, redraw, opt) {
  const cap = opt && opt.maxPerCol, g = st.group === 'none' ? 'pc' : st.group;
  const board = h('div', { class: 'hub-board' + (cap ? ' small' : '') }), cols = {};
  items.forEach((n) => { const v = groupVal(n, g); (cols[v] = cols[v] || []).push(n); });
  let order;
  if (g === 's') { order = STATUS_ORDER.slice(); if (cols['No status']) order.push('No status'); Object.keys(cols).forEach((k) => { if (order.indexOf(k) < 0) order.push(k); }); /* a status that is not in your list still gets a column, so no note vanishes from the board */ }
  else order = Object.keys(cols).sort((a, b) => cols[b].length - cols[a].length);
  let dragging = null;
  const canDrag = DRAGGABLE(g);
  order.forEach((name) => {
    const list = cols[name] || [], closed = st.collapsed['k' + name];
    const col = h('div', { class: 'hub-kcol' + (closed ? ' collapsed' : ''), 'data-hue': groupHue(g, name) });
    col.append(h('h3', { title: closed ? 'Expand column' : 'Collapse column', onclick: () => { st.collapsed['k' + name] = !closed; P.saveUi(); redraw(); } }, h('i'), name, h('span', { text: list.length })));
    list.forEach((n, idx) => {
      if (cap && idx >= cap) return;
      const c = h('div', { class: 'hub-kc', draggable: canDrag && (!P.settings.readOnly || isPractice(n)) ? 'true' : null },
        h('div', { class: 't' }, h('a', { class: 'hub-wl', text: n.t, onclick: (e) => { const el = e.currentTarget; twiceOpen(n, () => (cap ? new PeekModal(P.app, n).open() : openNode(n, el))); } })),
        h('div', { class: 'mt' }, g !== 'pc' && n.pc ? chip(n.pc, hueCat(n.pc)) : null, g !== 's' && n.s ? chip(n.s, STATUS_HUE[n.s]) : null, n.tp[0] ? chip(n.tp[0]) : null, h('span', { text: rel(n.md) })));
      c.addEventListener('dragstart', (e) => { dragging = n; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', n.t); } catch (x) { /* ignore */ } });
      c.addEventListener('dragend', () => { c.classList.remove('drag'); dragging = null; board.querySelectorAll('.hub-kcol').forEach((x) => x.classList.remove('over')); });
      col.append(c);
    });
    if (!closed && cap && list.length > cap) col.append(h('button', { class: 'hub-newc', text: '+' + (list.length - cap) + ' more on the board', onclick: () => opt.go && opt.go('board') }));
    if (!closed && !cap) col.append(h('button', { class: 'hub-newc', text: '+ New', onclick: async () => {
      const f = await P.store.createNote({ title: 'New note', category: g === 'pc' ? name : '', status: g === 's' && name !== 'No status' ? name : '' });
      await P.app.workspace.getLeaf(true).openFile(f);
    } }));
    col.addEventListener('dragover', (e) => { if (!dragging) return; e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); if (dragging && groupVal(dragging, g) !== name) moveNote(dragging, g, name); });
    board.append(col);
  });
  return board;
}

/* Two quick clicks on the same note link open the note itself; one click does what the link normally does (after a short wait). */
const TWICE = { p: '', t: 0, timer: 0, run: null };
function twiceOpen(n, single) {
  const now = Date.now();
  if (TWICE.p && TWICE.p !== n.path && TWICE.run) { window.clearTimeout(TWICE.timer); const r = TWICE.run; TWICE.run = null; r(); } /* a click on another note: do the first one now, do not lose it */
  if (TWICE.p === n.path && now - TWICE.t < 400) { window.clearTimeout(TWICE.timer); TWICE.p = ''; TWICE.run = null; openNote(n); return; }
  TWICE.p = n.path; TWICE.t = now; window.clearTimeout(TWICE.timer); TWICE.run = single; TWICE.timer = window.setTimeout(() => { TWICE.p = ''; TWICE.run = null; single(); }, 400);
}
/* Note details: edit status, see every property, open, or hand the note to the assistant. */
class PeekModal extends Modal {
  constructor(app, n) { super(app); this.n = n; }
  onOpen() {
    const n = this.n, el = this.contentEl;
    this.modalEl.addClass('hub-modal'); el.empty(); el.addClass('hub-peek');
    const prow = (l, c) => h('div', { class: 'hub-prow' }, h('span', { text: l }), c);
    const sel = h('select', { 'aria-label': 'Status', onchange: async (e) => {
      let undo;
      try { undo = await P.store.setStatus(n, e.target.value); } catch (x) { if (!(x instanceof ReadOnlyError)) toast('Could not write the status: ' + x.message); this.onOpen(); return; }
      P.refresh(); this.onOpen();
      toast('Status set to ' + (n.s || 'none'), async () => { await undo(); P.refresh(); });
    } });
    [''].concat(STATUS_ORDER).forEach((s) => { const o = h('option', { value: s, text: s || 'No status' }); if (s === n.s) o.selected = true; sel.append(o); });
    if (P.settings.readOnly && !isPractice(n)) { sel.disabled = true; sel.title = 'Read-only mode is on. Turn it off in Settings, Chartroom, to change status here.'; }
    const rows = [prow('Status', sel), prow('Category', n.pc ? chip(n.pc, hueCat(n.pc)) : h('span', { class: 'hub-faint', text: 'none' })),
      prow('Type', h('div', { class: 'hub-chips' }, n.ty.map((x) => chip(x)))), prow('Topics', h('div', { class: 'hub-chips' }, n.tp.map((x) => chip(x)))),
      prow('Org', h('div', { class: 'hub-chips' }, n.org.map((x) => chip(x)))), prow('People', h('div', { class: 'hub-chips' }, n.pe.map((x) => chip(x)))), prow('Finish', finishChip(n))];
    Object.keys(n.x).slice(0, 12).forEach((k) => rows.push(prow(k, h('div', { class: 'hub-chips' }, n.x[k].slice(0, 4).map((v) => chip(v))))));
    rows.push(prow('Created', h('span', { text: n.cr + ' · ' + rel(n.cr) })), prow('Modified', h('span', { text: n.md + ' · ' + rel(n.md) })), prow('Folder', h('span', { text: n.f || 'vault root' })));
    add(el, [h('h2', { text: n.t }), h('div', { class: 'hub-chips' }, n.pc ? chip(n.pc, hueCat(n.pc)) : null, n.s ? chip(n.s, STATUS_HUE[n.s]) : null), rows,
      h('div', { class: 'hub-chips' },
        h('button', { class: 'hub-btn pri', text: 'Open as a note', onclick: () => { openNote(n); this.close(); } }),
        h('button', { class: 'hub-btn', text: 'Chartroom view', 'data-tip': 'The Chartroom view of this note: properties, preview, linked notes, tasks and Compare', onclick: () => { this.close(); openNoteView(n, null); } }),
        h('button', { class: 'hub-btn', onclick: () => { P.assistantContext = n; P.openAssistant(); toast('The assistant now has "' + n.t + '" as context'); this.close(); } }, ico('spark'), 'Ask assistant'))]);
  }
  onClose() { this.contentEl.empty(); }
}
