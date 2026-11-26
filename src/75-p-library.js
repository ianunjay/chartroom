/* ---------- Library, browse by category ----------
   A band above the Library tabs (Board, Views, Calendar; hidden on Work and on a note page): the 12 categories of the vault system as tiles
   with their live note counts, and under the chosen one its types as chips with counts. Clicking a tile or a type filters the tab you are on:
     Board and Views  the current lens gets the filter c (any category of the note) and ty (type, every spelling of it), so the normal filter
                      chips under the toolbar show it too and the Filter button can change it
     Calendar         the calendar's category and type lists (P.ui.cal.cats / types), the same ones as the Calendar Filter button
   The band shows the choice as removable chips, and "All" clears it. Counts come from the note index. Nothing is written to a note and no property
   is new: categories and type are the ones the vault already has. The choice is remembered (P.ui.v8p.lib). */
let V8P_LC = null;
const v8pCatOf = (n) => (n.c && n.c.length ? n.c : n.pc ? [n.pc] : []);
/* 12 tiles in vault-system order: { c, icon, hue, tip, count, types: [{ ty, count, names }] }, plus the number of notes. */
function v8pLibCounts() {
  const notes = P.store.notes();
  if (V8P_LC && V8P_LC.notes === notes) return V8P_LC.out;
  const rows = B1_KINDS.map((k) => ({ c: k.c, icon: k.icon, hue: k.hue, tip: k.tip, count: 0, tm: new Map() }));
  const byName = new Map(rows.map((r) => [r.c.toLowerCase(), r]));
  notes.forEach((n) => {
    const seen = new Set();
    v8pCatOf(n).forEach((c) => { const r = byName.get(String(c).toLowerCase()); if (!r || seen.has(r)) return; seen.add(r); r.count++;
      const used = new Set(); (n.ty || []).forEach((t) => { const k = typeNorm(t); if (!k || used.has(k)) return; used.add(k); const e = r.tm.get(k) || { ty: t, count: 0, names: new Set() }; e.count++; e.names.add(t); r.tm.set(k, e); }); });
  });
  const cats = rows.map((r) => ({ c: r.c, icon: r.icon, hue: r.hue, tip: r.tip, count: r.count, types: Array.from(r.tm.values()).sort((a, b) => b.count - a.count || a.ty.localeCompare(b.ty)).map((e) => ({ ty: e.ty, count: e.count, names: Array.from(e.names) })) }));
  const out = { cats, total: notes.length };
  V8P_LC = { notes, out };
  return out;
}
const v8pLibState = () => v8pS().lib;
const v8pLibOn = () => { const L = v8pLibState(); return !!(L.cat || L.ty); };
/* The spellings of the chosen type under the chosen category, so a filter by Restaurants also finds Restaurant. */
function v8pLibTypeNames() {
  const L = v8pLibState(); if (!L.ty) return [];
  const row = v8pLibCounts().cats.find((c) => c.c === L.cat), t = row && row.types.find((x) => typeNorm(x.ty) === typeNorm(L.ty));
  return t ? t.names : [L.ty];
}
/* The band never overwrites or deletes a filter the user set themselves: what it puts on a filter is remembered (L.set), the user's own value is
   kept (L.back) and put back when the band lets go. */
const v8pSame = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
function v8pOwnPut(L, id, obj, key, val) {
  L.set = L.set || {}; L.back = L.back || {};
  const cur = obj[key];
  if (cur && cur.length && !v8pSame(cur, L.set[id]) && !v8pSame(cur, val)) L.back[id] = cur.slice();
  obj[key] = val.slice(); L.set[id] = val.slice();
}
function v8pOwnDrop(L, id, obj, key, empty) {
  if (!L.set || !L.set[id]) return;
  if (v8pSame(obj[key], L.set[id])) { const b = L.back && L.back[id]; if (b) obj[key] = b; else if (empty) obj[key] = empty; else delete obj[key]; }
  delete L.set[id]; if (L.back) delete L.back[id];
}
/* Pushes the choice onto the tab that is open. Called when the Library draws and after every click. */
function v8pLibApply(tab) {
  const L = v8pLibState();
  const lensSet = (k, st) => {
    if (L.cat) v8pOwnPut(L, 'l:' + k + ':c', st.f, 'c', [L.cat]); else v8pOwnDrop(L, 'l:' + k + ':c', st.f, 'c');
    if (L.ty) v8pOwnPut(L, 'l:' + k + ':ty', st.f, 'ty', v8pLibTypeNames()); else v8pOwnDrop(L, 'l:' + k + ':ty', st.f, 'ty');
  };
  if (tab === 'board' || tab === 'views') {
    const k = LENSES[P.ui.lensKey] ? P.ui.lensKey : 'pipeline'; lensSet(k, lensState(k));
    if (!L.cat && !L.ty) Object.keys(P.ui.lens || {}).forEach((x) => { const st = P.ui.lens[x]; if (st && st.f) { v8pOwnDrop(L, 'l:' + x + ':c', st.f, 'c'); v8pOwnDrop(L, 'l:' + x + ':ty', st.f, 'ty'); } });
  } else if (tab === 'calendar') {
    const c = calState();
    if (L.cat) v8pOwnPut(L, 'cal:cats', c, 'cats', [L.cat]); else v8pOwnDrop(L, 'cal:cats', c, 'cats', []);
    if (L.ty) v8pOwnPut(L, 'cal:types', c, 'types', v8pLibTypeNames()); else v8pOwnDrop(L, 'cal:types', c, 'types', []);
  }
}
function v8pLibSet(B, cat, ty) {
  const L = v8pLibState(), tab = P.ui.tabs.library || 'board';
  L.cat = cat || ''; L.ty = ty || '';
  if (!cat) { /* All: also let go of what this band put on the other lenses and on the calendar (the user's own filters are put back) */
    Object.keys(P.ui.lens || {}).forEach((x) => { const st = P.ui.lens[x]; if (st && st.f) { v8pOwnDrop(L, 'l:' + x + ':c', st.f, 'c'); v8pOwnDrop(L, 'l:' + x + ':ty', st.f, 'ty'); } });
    const c = calState(); v8pOwnDrop(L, 'cal:cats', c, 'cats', []); v8pOwnDrop(L, 'cal:types', c, 'types', []);
  }
  v8pLibApply(tab); P.saveUi(); P.refresh();
}
/* The band. */
function v8pObjects(B) {
  const L = v8pLibState(), D2 = v8pLibCounts(), open = L.open !== false, tab = P.ui.tabs.library || 'board';
  const sel = L.cat ? D2.cats.find((c) => c.c === L.cat) : null;
  const root = h('section', { class: 'v8p-obj' + (open ? '' : ' closed'), 'aria-label': 'Browse by category' });
  const hint = tab === 'calendar' ? 'click to filter the Calendar' : tab === 'views' ? 'click to filter the Views' : 'click to filter the Board. Counts are every note; the Board shows only notes that have a Status';
  root.append(h('div', { class: 'v8p-ohd' }, h('h2', { text: 'Browse by category' }), h('span', { class: 'hub-muted hub-small', text: hint }), h('span', { class: 'hub-sp' }),
    h('button', { type: 'button', class: 'hub-btn flat', 'aria-expanded': String(open), 'data-tip': open ? 'Hide the category tiles. Your choice stays' : 'Show the category tiles', text: open ? 'Hide' : 'Show', onclick: () => { L.open = !open; P.saveUi(); P.refresh(); } })));
  if (L.cat || L.ty) {
    const row = h('div', { class: 'hub-chips v8p-ochips' });
    row.append(h('button', { type: 'button', class: 'hub-chip hub-fchip', 'data-hue': sel ? sel.hue : 'sky', 'data-tip': 'Remove the category filter', 'aria-label': 'Remove the category filter ' + L.cat, onclick: () => v8pLibSet(B, '', '') }, 'Category: ' + L.cat, h('span', { class: 'x', 'aria-hidden': 'true', text: '×' })));
    if (L.ty) row.append(h('button', { type: 'button', class: 'hub-chip hub-fchip', 'data-hue': 'stone', 'data-tip': 'Remove the type filter', 'aria-label': 'Remove the type filter ' + L.ty, onclick: () => v8pLibSet(B, L.cat, '') }, 'Type: ' + L.ty, h('span', { class: 'x', 'aria-hidden': 'true', text: '×' })));
    row.append(h('button', { type: 'button', class: 'hub-btn flat', text: 'All', 'data-tip': 'Clear the category and type filter', onclick: () => v8pLibSet(B, '', '') }));
    root.append(row);
  }
  if (tab === 'board' && !emNotesWith(['status'])) root.append(emptyNeeds({ reads: ['status'], title: 'The board has no cards yet', hint: 'Each column is a status and each card is a note. A note appears here when it has a status property, for example status: Inbox. Chartroom never adds one for you.' }));
  if (!open) return root;
  const grid = h('div', { class: 'v8p-otiles' });
  grid.append(h('button', { type: 'button', class: 'v8p-otile all' + (!L.cat ? ' on' : ''), 'aria-pressed': String(!L.cat), 'data-tip': 'Every note, no category filter', onclick: () => v8pLibSet(B, '', '') }, h('span', { class: 'ic' }, ico('layers')), h('b', { text: 'All' }), h('em', { text: String(D2.total) })));
  D2.cats.forEach((c) => grid.append(h('button', { type: 'button', class: 'v8p-otile' + (L.cat === c.c ? ' on' : ''), 'data-hue': c.hue, 'aria-pressed': String(L.cat === c.c), 'data-tip': c.tip + '. ' + c.count + (c.count === 1 ? ' note' : ' notes') + '. Click to filter by it', onclick: () => v8pLibSet(B, L.cat === c.c ? '' : c.c, '') },
    h('span', { class: 'ic' }, ico(c.icon)), h('b', { text: c.c }), h('em', { text: String(c.count) }))));
  root.append(grid);
  if (sel) {
    const tc = h('div', { class: 'hub-chips v8p-otypes', role: 'group', 'aria-label': 'Types in ' + sel.c });
    tc.append(h('span', { class: 'hub-small hub-muted', text: sel.c + ' types' }), h('button', { type: 'button', class: 'hub-tgl' + (!L.ty ? ' on' : ''), 'aria-pressed': String(!L.ty), text: 'All ' + sel.count, onclick: () => v8pLibSet(B, sel.c, '') }));
    sel.types.slice(0, 24).forEach((t) => tc.append(h('button', { type: 'button', class: 'hub-tgl' + (typeNorm(L.ty) === typeNorm(t.ty) && L.ty ? ' on' : ''), 'aria-pressed': String(!!L.ty && typeNorm(L.ty) === typeNorm(t.ty)), 'data-tip': t.count + (t.count === 1 ? ' note' : ' notes') + ' of type ' + t.ty + ' in ' + sel.c, text: t.ty + ' ' + t.count, onclick: () => v8pLibSet(B, sel.c, typeNorm(L.ty) === typeNorm(t.ty) ? '' : t.ty) })));
    if (!sel.types.length) tc.append(h('span', { class: 'hub-faint hub-small', text: 'No types yet in this category' }));
    root.append(tc);
  }
  return root;
}
TIPS.push({ sel: '.v8p-otile', tip: 'Filter the Library to this category' }, { sel: '.v8p-ohd .hub-btn', tip: 'Show or hide the category tiles' });
