/* ---------- Views, the node page and "Columns from" (Phase 4) ----------
   Views gets kind chips and, when you filter by a place, person, project or topic, an "At a glance" overview. Clicking a note opens its
   node page: the note, every property by what kind of value it is, the notes linked to it, notes that share a property with it, a
   month-grouped Timeline, Compare, Open in Obsidian and Write about this. The page only reads. The one thing it can write is a
   brand-new note, and only when you press Write about this.

   P.ui.node = { path, by, view, trail[], back?, from: { page, tab } }
     path   the note shown; empty means the Views list
     by     how "Linked to this" is grouped: 'via' (the property that links) or any property code
     view   'list' or 'board'
     trail  earlier notes on the way here, so Back retraces your steps
     from   where you were when you opened the first node, so the last Back returns there */
Object.assign(ICONS, {
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>'
});
function nodeData() {
  let N = P.ui.node;
  if (!N || typeof N !== 'object' || Array.isArray(N)) N = P.ui.node = {};
  if (typeof N.path !== 'string') N.path = '';
  if (typeof N.by !== 'string' || !N.by) N.by = 'via';
  if (N.view !== 'board') N.view = 'list';
  N.trail = (Array.isArray(N.trail) ? N.trail : []).filter((x) => typeof x === 'string' && x).slice(-20);
  if (!N.from || typeof N.from !== 'object' || typeof N.from.page !== 'string') N.from = { page: 'library', tab: 'views' };
  if (typeof N.from.tab !== 'string') N.from.tab = 'views';
  return N;
}
const nodeNote = () => { const N = nodeData(), n = N.path ? P.store.notes().find((x) => x.path === N.path) || null : null; if (N.path && !n) { N.path = ''; N.trail = []; } return n; }; /* a note that was deleted or renamed drops you back on the list */
const closeNodeState = () => { const N = nodeData(); if (N.path || N.trail.length) { N.path = ''; N.trail = []; } };

/* ----- every property, as a Views code ----- */
let PCODES = null;
/* The built-in properties, then every other property in the vault by how many notes use it. d is how many different values it has. */
function propCodes() {
  const notes = P.store.notes();
  if (PCODES && PCODES.notes === notes) return PCODES.list;
  const wt = (P.settings.workTypeProp || '').trim(), base = [['s', 'Status'], ['pc', 'Category'], ['ty', 'Type'], ['tp', 'Topics'], ['pe', 'People'], ['org', 'Org']].concat(wt ? [['wt', wtLabel()]] : []);
  const cnt = {}, see = (c, v) => { if (!v.length) return; const e = cnt[c] || (cnt[c] = { n: 0, set: new Set() }); e.n++; v.forEach((x) => e.set.add(x)); };
  notes.forEach((n) => { base.forEach(([c]) => see(c, vals(n, c))); Object.keys(n.x).forEach((k) => see('x:' + k, n.x[k])); });
  const list = base.map(([c, l]) => ({ code: c, label: l, n: cnt[c] ? cnt[c].n : 0, d: cnt[c] ? cnt[c].set.size : 0 }))
    .concat(Object.keys(cnt).filter((c) => c.slice(0, 2) === 'x:').sort((a, b) => cnt[b].n - cnt[a].n || (a < b ? -1 : 1)).map((c) => ({ code: c, label: c.slice(2), n: cnt[c].n, d: cnt[c].set.size })));
  PCODES = { notes, list };
  return list;
}
/* Properties that make sensible groups or columns: not one value per note. */
const groupCodes = (maxD) => propCodes().filter((c) => c.n > 0 && c.d <= (maxD || 40) && c.d >= 1);
const labelOfCode = (c) => propLabel(c);
/* The code a frontmatter key has in Views, or '' when a note's value cannot be filtered on. */
function codeFor(n, key) {
  const lk = String(key).toLowerCase(), wt = (P.settings.workTypeProp || '').trim();
  if (lk === 'status') return 's'; if (lk === 'categories' || lk === 'category') return 'pc'; if (lk === 'type') return 'ty'; if (lk === 'topics') return 'tp'; if (lk === 'people') return 'pe'; if (lk === 'org') return 'org';
  if (wt && key === wt) return 'wt';
  return n.x && n.x[key] ? 'x:' + key : '';
}
/* Which kind of thing a note is: one of your Log kinds, else its type, else just a note. */
function kindOf(n) {
  const k = logKinds().find((x) => ofKind(n, x));
  if (k) return { name: k.name, hue: k.hue || hashHue(k.name), icon: k.icon || 'bulb' };
  const t = n.ty[0];
  return t ? { name: t, hue: hashHue(t), icon: 'layers' } : { name: 'Note', hue: 'stone', icon: 'layers' };
}
function typeLook(t) {
  const k = logKinds().find((x) => kindTypes(x).indexOf(typeNorm(t)) >= 0);
  return k ? { hue: k.hue || hashHue(k.name), icon: k.icon || 'bulb' } : { hue: hashHue(t), icon: 'layers' };
}
/* A date that may be ahead of today: "in 3 days" as well as "3 days ago". */
function relDay(s) {
  if (!s || !okDate(s)) return '';
  const d = dayDiff(todayKey(), s); if (d >= 0) return rel(s);
  const f = -d; return f === 1 ? 'tomorrow' : f < 14 ? 'in ' + f + ' days' : f < 60 ? 'in ' + Math.round(f / 7) + ' weeks' : 'in ' + Math.round(f / 30) + ' months';
}
const scoreEl = (v, hue) => v8pPip(v); /* v8 P: one pip for every rating (75-p-pip.js); the kind colour no longer picks the ring colour */
const ratingChip = (n) => { const r = noteRating(n); return r == null ? (typeof g1OverallChip === 'function' ? g1OverallChip(n) : null) : scoreEl(r, kindOf(n).hue); };
/* Which open page a click came from: an element inside it, or the page itself. */
function blockFor(src) {
  if (src && src.page && src.go) return src;
  const all = Array.from(P.blocks), here = src && src.nodeType ? all.find((b) => b.containerEl && b.containerEl.contains(src)) : null;
  if (here) return here.containerEl.isConnected ? here : null;
  /* From a modal or a command there is no element to go by. Never take just the first block: it can be the Home page in a background tab, and the page you are looking at would not change. */
  const live = all.filter((b) => b.containerEl && b.containerEl.isConnected), shown = live.filter(blockShown);
  const act = P.activeBlock && shown.indexOf(P.activeBlock) >= 0 ? P.activeBlock : null;
  return act || shown[shown.length - 1] || null;
}
/* A block you can actually see: attached, and no hidden tab or pane around it. */
function blockShown(b) {
  try { for (let el = b.containerEl; el && el.nodeType === 1; el = el.parentElement) { if (el.hidden || (window.getComputedStyle(el).display === 'none')) return false; } return !!b.containerEl.isConnected; } catch (e) { return !!(b.containerEl && b.containerEl.isConnected); }
}

/* ----- opening a note's page, and opening Views filtered ----- */
function openNode(n, src) {
  const blk = blockFor(src);
  if (!blk) { openNoteView(n, null); return; }
  const N = nodeData();
  if (N.path && N.path !== n.path && blk.page === 'library') N.trail.push(N.path);
  if (!N.path || blk.page !== 'library') { N.trail = []; N.from = { page: blk.page, tab: P.ui.tabs.library || 'views' }; }
  N.path = n.path; P.ui.tabs.library = 'views'; P.saveUi();
  blk.go('library');
}
function nodeBack(B) {
  const N = nodeData();
  if (N.trail.length) { N.path = N.trail.pop(); P.saveUi(); P.refresh(); return; }
  const f = N.from; N.path = ''; if (f.page === 'library') P.ui.tabs.library = f.tab || 'views';
  P.saveUi(); B.go(f.page || 'library');
}
/* Library, Views, filtered to one value of one property. EMPTY means "notes without it". */
function filterViews(code, value, src) {
  const st = lensState('everything'), def = LENSES.everything;
  st.f = {}; st.f[code] = Array.isArray(value) ? value : [value]; st.extra = (st.extra || []).filter((k) => k !== code).concat(def.filters.indexOf(code) >= 0 ? [] : [code]); st.q = '';
  P.ui.lensKey = 'everything'; closeNodeState(); P.saveUi();
  const blk = blockFor(src);
  if (blk) blk.go('lenses'); else openPageTab('library', 'views');
}

/* ----- the note text, as plain readable blocks ----- */
const cleanInline = (s) => String(s).replace(/!\[\[[^\]]*\]\]/g, '').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|~~|`)/g, '').trim();
function noteBlocks(n) {
  const doc = P.search.docs.get(n.path), lines = String(doc ? doc.text : '').split(/\r?\n/), out = [];
  let para = [], list = null, cut = false;
  const flush = () => {
    if (para.length) { out.push(h('p', { text: clip(cleanInline(para.join(' ')), 700) })); para = []; }
    if (list) { out.push(h('ul', null, list.map((x) => h('li', { text: clip(x, 240) })))); list = null; }
  };
  for (let i = 0; i < lines.length; i++) {
    if (out.length >= 24) { cut = true; break; }
    const t = lines[i].trim(); let m;
    if (!t || /^-{3,}$/.test(t)) { flush(); continue; }
    if ((m = /^>\s*\[!(\w+)\][+-]?\s*(.*)$/.exec(t)) || /^>/.test(t)) {
      flush(); const q = []; while (i + 1 < lines.length && /^>/.test(lines[i + 1].trim())) q.push(lines[++i].trim().replace(/^>\s?/, ''));
      const quote = m && m[1].toLowerCase() === 'quote', title = m ? m[2] : '', plain = !m ? t.replace(/^>\s?/, '') : '';
      out.push(h('blockquote', { class: 'hub-nquote' }, clip(cleanInline((plain ? [plain] : []).concat(q).concat(!quote && title ? [title] : []).join(' ')), 420), quote && title ? h('small', { text: title }) : null));
      continue;
    }
    if ((m = /^#{1,6}\s+(.*)$/.exec(t))) { flush(); out.push(h('h4', { class: 'hub-nh', text: clip(cleanInline(m[1]), 120) })); continue; }
    if ((m = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(t))) { if (para.length) { out.push(h('p', { text: clip(cleanInline(para.join(' ')), 700) })); para = []; } (list = list || []).push(cleanInline(m[1])); continue; }
    if (list) flush();
    para.push(t);
  }
  flush();
  if (!out.length) return [h('p', { class: 'hub-muted', text: 'There is no text in this note yet.' })];
  if (cut) out.push(h('p', { class: 'hub-muted hub-small', text: 'This is the start of the note. Open it in Obsidian to read the rest.' }));
  return out;
}

/* ----- what links to a note ----- */
/* Every other note where any property holds this note's title, plus notes that link to it in their text. */
function linkedTo(n) {
  const key = n.t.toLowerCase(), rl = noteLinkGraph(), out = [];
  P.store.notes().forEach((m) => {
    if (m.path === n.path) return;
    const via = [], chk = (c, l) => { if (l.some((v) => { const s = String(v).toLowerCase(); return s === key || s.replace(/^.*\//, '') === key; })) via.push(c); };
    chk('pe', m.pe); chk('tp', m.tp); chk('org', m.org); chk('ty', m.ty); chk('pc', m.c); if (m.s) chk('s', [m.s]); if (m.wt) chk('wt', m.wt);
    Object.keys(m.x).forEach((k) => chk('x:' + k, m.x[k]));
    const text = !via.length && !!(rl[m.path] && rl[m.path][n.path]);
    if (via.length || text) out.push({ n: m, via, text });
  });
  return out.sort((a, b) => (noteDay(a.n) < noteDay(b.n) ? 1 : -1));
}
function nodeGroups(rev, by) {
  const m = new Map(), put = (k, r) => { if (!m.has(k)) m.set(k, []); m.get(k).push(r.n); };
  rev.forEach((r) => {
    if (by === 'via') { if (r.via.length) r.via.forEach((c) => put(propLabel(c), r)); else put('Mentioned in the text', r); }
    else put(vals(r.n, by)[0] || 'No value', r);
  });
  return Array.from(m.entries()).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
}
/* Other notes that hold one of this note's values in a property, such as the same topic or the same author. */
function sharedWith(n) {
  const notes = P.store.notes(), codes = propCodes().filter((c) => c.n && ['s', 'pc', 'ty'].indexOf(c.code) < 0 && (c.code.slice(0, 2) !== 'x:' || propInfo(c.code.slice(2)).kind === 'text'));
  const mine = {}; codes.forEach((c) => { const v = vals(n, c.code); if (v.length) mine[c.code] = new Set(v); });
  const hit = {};
  notes.forEach((m) => {
    if (m.path === n.path) return;
    Object.keys(mine).forEach((c) => vals(m, c).forEach((v) => { if (mine[c].has(v)) ((hit[c] = hit[c] || {})[v] = (hit[c][v] || [])).push(m); }));
  });
  const out = [];
  Object.keys(hit).forEach((c) => Object.keys(hit[c]).forEach((v) => { const l = hit[c][v]; if (l.length <= 40) out.push({ code: c, value: v, list: l }); }));
  return out.sort((a, b) => a.list.length - b.list.length || (a.code < b.code ? -1 : 1));
}

/* ----- the properties panel: each value shown by what kind it is ----- */
const PANEL_SKIP = ['position', 'cssclasses', 'cssclass', 'tags', 'tag', 'aliases', 'alias', 'publish', 'permalink', 'banner', 'banner_y', 'cover', 'created', 'modified'];
function frontmatterOf(n) { const c = n.file ? P.app.metadataCache.getFileCache(n.file) : null; return (c && c.frontmatter) || {}; }
function propRow(n, key, raw, src) {
  const items = (Array.isArray(raw) ? raw : [raw]).filter((x) => x != null && x !== '' && typeof x !== 'object');
  if (!items.length) return null;
  const shown = items.map((x) => (typeof x === 'boolean' ? (x ? 'yes' : 'no') : stripLink(String(x)))).filter(Boolean); if (!shown.length) return null;
  const lk = key.toLowerCase(), code = codeFor(n, key), allNum = shown.every((s) => /^-?[\d,]+(\.\d+)?$/.test(s)), allDate = shown.every((s) => !!okDate(s));
  let body;
  if (lk === logRole('rating').toLowerCase() && shown.length === 1 && allNum && numOf(shown[0]) >= 0 && numOf(shown[0]) <= 10) {
    const v = numOf(shown[0]), mini = h('span', { class: 'hub-sbar hub-nbar', 'data-hue': kindOf(n).hue, 'data-tip': 'Rating as a share of 10' }, h('i'));
    mini.querySelector('i').setCssProps({ '--v': Math.round(v * 10) + '%' });
    body = h('span', { class: 'hub-nrate' }, scoreEl(v, kindOf(n).hue), mini);
  } else if (allNum && shown.length === 1) body = h('span', { class: 'hub-num', text: fmtNum(numOf(shown[0])) + (lk === 'cadence' ? ' days' : '') });
  else if (allDate && shown.length === 1) body = h('span', null, shown[0].slice(0, 10), h('span', { class: 'hub-muted hub-small', text: ' ' + relDay(shown[0].slice(0, 10)) }));
  else {
    const hue = (v) => (code === 's' ? STATUS_HUE[v] || 'stone' : code === 'pc' ? hueCat(v) : code === 'ty' ? typeLook(v).hue : code === 'pe' ? 'rose' : code === 'tp' ? 'butter' : 'stone');
    body = h('div', { class: 'hub-chips' }, shown.map((v) => (code
      ? h('button', { type: 'button', class: 'hub-pchip', 'data-hue': hue(v), text: v, 'data-tip': 'Show every note with ' + key + ' = ' + v + ' in Views', onclick: (e) => filterViews(code, v, e.currentTarget) })
      : h('span', { class: 'hub-pchip plain', 'data-hue': 'stone', text: v }))));
  }
  return h('div', { class: 'hub-nkv' }, h('span', { class: 'k', text: key }), h('div', { class: 'v' }, body));
}
function propsPanel(n) {
  const fm = frontmatterOf(n), rows = [], order = ['type', 'categories', 'status'];
  const keys = Object.keys(fm).filter((k) => PANEL_SKIP.indexOf(k.toLowerCase()) < 0).sort((a, b) => { const x = order.indexOf(a.toLowerCase()), y = order.indexOf(b.toLowerCase()); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y); });
  keys.forEach((k) => { const r = propRow(n, k, fm[k]); if (r) rows.push(r); });
  const dated = (k, v) => h('div', { class: 'hub-nkv' }, h('span', { class: 'k', text: k }), h('div', { class: 'v' }, h('span', null, v, h('span', { class: 'hub-muted hub-small', text: ' ' + relDay(v) }))));
  if (!rows.length) rows.push(h('div', { class: 'hub-muted', text: 'This note has no properties yet. Add some in Obsidian and they appear here.' }));
  if (typeof g1PropRows === 'function') g1PropRows(n).forEach((r) => rows.push(r));
  rows.push(dated('Created', n.cr), dated('Modified', n.md));
  return rows;
}

/* ----- the node page ----- */
function nodeLinkedBody(n, rev, N) {
  const wrap = h('div'), more = {}, redraw = () => { wrap.empty(); draw(); applyTips(wrap); };
  const codes = groupCodes(40);
  const row = (m) => { const k = kindOf(m), r = noteRating(m);
    return h('li', { class: 'hub-nrow' }, h('span', { class: 'ic', 'data-hue': k.hue, 'data-tip': k.name }, ico(k.icon)),
      h('div', { class: 'tx' }, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: m.t, 'data-tip': 'Open this note\'s page', onclick: (e) => openNode(m, e.currentTarget), onkeydown: (e) => { if (e.key === 'Enter') openNode(m, e.currentTarget); } }), h('span', { class: 'sub', text: ' ' + k.name + (m.s ? ' · ' + m.s : '') })),
      r != null ? scoreEl(r, k.hue) : null, h('span', { class: 'hub-muted hub-small hub-nd', text: noteDay(m).slice(5), 'data-tip': noteDay(m) })); };
  function draw() {
    const groups = nodeGroups(rev, N.by);
    wrap.append(h('div', { class: 'hub-tb hub-nctl' },
      h('label', { class: 'hub-nsel', 'data-tip': 'Group the linked notes by any property, or by the property that links them to this note' }, 'Group by ', h('select', { 'aria-label': 'Group linked notes by', onchange: (e) => { N.by = e.target.value; P.saveUi(); redraw(); } },
        h('option', { value: 'via', text: 'How it is linked', selected: N.by === 'via' ? true : null }), codes.map((c) => h('option', { value: c.code, text: c.label, selected: N.by === c.code ? true : null })))),
      seg([{ v: 'list', l: 'List', i: 'list' }, { v: 'board', l: 'Board', i: 'board' }], N.view, (v) => { N.view = v; P.saveUi(); redraw(); })));
    if (N.view === 'board') {
      const board = h('div', { class: 'hub-board hub-nboard' });
      groups.forEach(([name, list], i) => {
        const col = h('div', { class: 'hub-kcol', 'data-hue': HUE_LIST[(i + 2) % HUE_LIST.length] }); col.append(h('h3', null, h('i'), name, h('span', { text: list.length })));
        list.slice(0, more[name] ? 200 : 8).forEach((m) => col.append(h('div', { class: 'hub-kc' }, h('div', { class: 't' }, h('a', { class: 'hub-wl', text: m.t, 'data-tip': 'Open this note\'s page', onclick: (e) => openNode(m, e.currentTarget) })),
          h('div', { class: 'mt' }, ratingChip(m), chip(kindOf(m).name, kindOf(m).hue), h('span', { text: noteDay(m).slice(5) })))));
        if (list.length > 8 && !more[name]) col.append(h('button', { class: 'hub-newc', text: '+' + (list.length - 8) + ' more', onclick: () => { more[name] = true; redraw(); } }));
        board.append(col);
      });
      wrap.append(board);
    } else {
      groups.forEach(([name, list]) => {
        wrap.append(h('div', { class: 'hub-gh hub-ngh' }, name, h('span', { text: list.length })));
        const ul = h('ul', { class: 'hub-nrows' }); list.slice(0, more[name] ? 200 : 8).forEach((m) => ul.append(row(m))); wrap.append(ul);
        if (list.length > 8 && !more[name]) wrap.append(h('button', { class: 'hub-btn flat', text: 'Show ' + (list.length - 8) + ' more', onclick: () => { more[name] = true; redraw(); } }));
      });
    }
  }
  draw();
  return wrap;
}
function writeAboutNode(n) {
  const link = '[[' + n.path.replace(/\.md$/, '') + '|' + n.t + ']]';
  new TextModal(P.app, { title: 'Write about ' + n.t, intro: 'Creates one new note that links to "' + n.t + '". That note is not touched. Leave the box empty to start with a blank page.', optional: true, rows: 5, placeholder: 'What do you want to say about it?', cta: 'Create the note', ctaTip: 'Creates one new note linked to this one and opens it',
    onSubmit: (text) => guardedSave('about:' + n.path, async () => {
      const f = await P.store.createNote({ title: 'About ' + n.t, category: categoryGuess('Thoughts', 'Journal'), extra: ['tags:', '  - written-about', 'about: ' + yamlStr(link)], body: '# About ' + n.t + '\n\nWriting about ' + link + '.\n\n' + (text ? text + '\n' : '') });
      P.saveUi(); P.refresh();
      toast('Created "' + f.basename + '", linked to this note. The note itself was not changed.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
      openFilePath(f.path, null);
    }) }).open();
}
/* Overall rating (derived, never written to notes) as a ring in the node header. Nothing is drawn when the note has no rating. */
function wgRatingRing(n) {
  let o = null; try { o = typeof g1Derived === 'function' ? g1Derived(n).overall : null; } catch (e) { o = null; }
  if (o == null) return null;
  return h('div', { class: 'hub-wg-rate', 'data-tip': 'Overall rating, worked out from your visits and ratings. Not saved in the note.' }, h('span', { class: 'hub-rgw', 'data-hue': 'butter' }, progressRing(Math.max(0, Math.min(1, o / 10)), 64), h('b', { class: 'pc', text: String(Math.round(o * 10) / 10) })), h('span', { class: 'hub-over', text: 'Overall' }));
}
function pageNode(B) {
  const n = nodeNote(); if (!n) { closeNodeState(); return pageLenses(B); }
  const N = nodeData(), kd = kindOf(n), rev = linkedTo(n), sh = sharedWith(n), p = h('div', { class: 'hub-page hub-nodepage' });
  p.append(nvHeader(B, n, N, kd, sh));
  const main = h('div', { class: 'hub-colmain' }), side = h('div', { class: 'hub-colside' });
  main.append(nvPreview(n, kd));
  if (typeof g1NodeExtras === 'function') g1NodeExtras(n, main, p.querySelector('.hub-nhead .tx'));
  const nvT = nvTasks(n); if (nvT) main.append(nvT);
  if (rev.length) main.append(section({ hue: 'sky', icon: 'link', title: 'Linked to ' + clip(n.t, 40), count: rev.length + (rev.length === 1 ? ' note' : ' notes'), body: nodeLinkedBody(n, rev, N) }));
  else main.append(h('div', { class: 'hub-muted hub-small hub-nolinks', 'data-tip': 'Notes that hold this title in a property, or link to it in their text, will appear in a Linked to card.' }, ico('link'), 'Nothing links here yet. Notes that hold this title in a property, or link to it in their text, will appear here.'));
  side.append(section({ hue: kd.hue, icon: 'tag', title: 'Properties', count: Object.keys(frontmatterOf(n)).filter((k) => PANEL_SKIP.indexOf(k.toLowerCase()) < 0).length || null, body: h('div', { class: 'hub-nprops' }, nvPropsPanel(n)) }));
  const nvO = nvLinksOut(n); if (nvO) side.append(nvO);
  if (rev.length) side.append(v8pTimelineSection(rev, n.t)); /* v8 P: was the Activity bar chart; now a month-grouped Timeline of the same linked notes */
  if (sh.length) side.append(section({ hue: 'butter', icon: 'link', title: 'Shares a property with', body: h('div', { class: 'hub-nshare' }, sh.slice(0, 5).map((s) => h('div', { class: 'hub-nsh' },
    h('div', { class: 'hd2' }, h('span', { class: 'hub-muted hub-small', text: propLabel(s.code) }), h('button', { type: 'button', class: 'hub-pchip', 'data-hue': 'stone', text: s.value, 'data-tip': 'Show every note with ' + propLabel(s.code) + ' = ' + s.value + ' in Views', onclick: (e) => filterViews(s.code, s.value, e.currentTarget) })),
    h('div', { class: 'sub hub-small' }, s.list.slice(0, 3).map((m, i) => [i ? ', ' : '', h('a', { class: 'hub-wl', text: m.t, onclick: (e) => openNode(m, e.currentTarget) })]), s.list.length > 3 ? ' and ' + (s.list.length - 3) + ' more' : '')))) }));
  p.append(h('div', { class: 'hub-cols hub-ncols' }, main, side));
  return p;
}
/* The note most like this one, for Compare: the one that appears under most of its shared properties, else another of the same kind. */
function similarNote(n, sh) {
  const c = new Map(); (sh || sharedWith(n)).forEach((s) => s.list.forEach((m) => c.set(m, (c.get(m) || 0) + 1)));
  const best = Array.from(c.entries()).sort((a, b) => b[1] - a[1])[0];
  if (best) return best[0];
  const kn = kindOf(n).name;
  return P.store.notes().find((m) => m.path !== n.path && kindOf(m).name === kn) || P.store.notes().find((m) => m.path !== n.path) || n;
}
class CompareModal extends Modal {
  constructor(app, a, b) { super(app); this.a = a; this.b = b; }
  onOpen() {
    const a = this.a, b = this.b, el = this.contentEl; this.modalEl.addClass('hub-modal'); el.empty(); el.addClass('hub-peek');
    const notes = P.store.notes().slice().sort((x, y) => x.t.localeCompare(y.t));
    const pick = (cur, set, label) => h('select', { 'aria-label': label, 'data-tip': label, onchange: (e) => { const m = P.store.notes().find((x) => x.path === e.target.value); if (m) { set(m); this.onOpen(); } } }, notes.map((m) => h('option', { value: m.path, text: m.t, selected: m.path === cur.path ? true : null })));
    const fa = frontmatterOf(a), fb = frontmatterOf(b), keys = Object.keys(fa).concat(Object.keys(fb).filter((k) => !(k in fa))).filter((k) => PANEL_SKIP.indexOf(k.toLowerCase()) < 0);
    const list = (f, k) => (k in f ? (Array.isArray(f[k]) ? f[k] : [f[k]]) : []).filter((x) => x != null && x !== '' && typeof x !== 'object').map((x) => (typeof x === 'boolean' ? (x ? 'yes' : 'no') : stripLink(String(x))));
    const lowWins = (k) => k.toLowerCase() === logRole('cost').toLowerCase(), isRate = (k) => k.toLowerCase() === logRole('rating').toLowerCase();
    const tbl = h('table', { class: 'hub-tbl hub-cmp' }), shared = [];
    tbl.append(h('thead', null, h('tr', null, h('th', { text: '' }), h('th', { text: a.t }), h('th', { text: b.t }))));
    const tb = h('tbody');
    keys.forEach((k) => {
      const x = list(fa, k), y = list(fb, k); if (!x.length && !y.length) return;
      const nx = x.length === 1 ? numOf(x[0]) : NaN, ny = y.length === 1 ? numOf(y[0]) : NaN; let wa = false, wb = false;
      if (isFinite(nx) && isFinite(ny) && nx !== ny && (isRate(k) || lowWins(k))) { const aw = lowWins(k) ? nx < ny : nx > ny; wa = aw; wb = !aw; }
      const cellOf = (l, win) => h('td', { class: win ? 'win' : '' }, l.length ? l.join(', ') : h('span', { class: 'hub-faint', text: '–' }), win ? h('span', { class: 'hub-muted hub-small', text: isRate(k) ? ' higher' : ' lower' }) : null);
      tb.append(h('tr', null, h('td', { class: 'hub-muted', text: k }), cellOf(x, wa), cellOf(y, wb)));
      x.forEach((v) => { if (y.indexOf(v) >= 0 && ['created', 'modified'].indexOf(k.toLowerCase()) < 0 && !/^\d{4}-\d{2}-\d{2}/.test(v) && !/^-?[\d,.]+$/.test(v) && shared.indexOf(v) < 0) shared.push(v); });
    });
    if (!tb.children.length) tb.append(h('tr', null, h('td', { colspan: '3', class: 'hub-muted', text: 'Neither note has properties to compare.' })));
    tb.append(h('tr', null, h('td', { class: 'hub-muted', text: 'In common' }), h('td', { colspan: '2' }, shared.length ? h('div', { class: 'hub-chips' }, shared.slice(0, 12).map((v) => chip(v, 'sage'))) : h('span', { class: 'hub-faint', text: 'nothing' }))));
    tbl.append(tb);
    add(el, [h('h2', { text: 'Compare' }), h('div', { class: 'hub-cmpsel' }, pick(a, (m) => { this.a = m; }, 'First note'), h('span', { class: 'hub-muted', text: 'vs' }), pick(b, (m) => { this.b = m; }, 'Second note')),
      h('div', { class: 'hub-tblwrap' }, tbl), h('div', { class: 'hub-muted hub-small', text: 'The better rating and the lower cost are marked. Nothing is changed in either note.' }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn', text: 'Close', onclick: () => this.close() }))]);
    applyTips(el);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- Views: kind chips and At a glance ----- */
function viewsExtras(key, st, items, kc, gl, redo) {
  const base = lensItems(key, true), m = new Map();
  base.forEach((n) => n.ty.forEach((t) => m.set(t, (m.get(t) || 0) + 1)));
  if (m.size >= 2) {
    const cur = st.f.ty && st.f.ty.length === 1 ? st.f.ty[0] : '', pick = (t) => { if (t) st.f.ty = [t]; else delete st.f.ty; redo(); };
    kc.append(h('div', { class: 'hub-chips hub-kindchips' }, h('button', { class: 'hub-lens' + (!(st.f.ty || []).length ? ' on' : ''), 'data-tip': 'Every kind of note', onclick: () => pick('') }, 'All', h('em', { text: base.length })),
      Array.from(m.entries()).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 12).map(([t, c]) => { const lk = typeLook(t);
        return h('button', { class: 'hub-lens' + (cur === t ? ' on' : ''), 'data-tip': 'Only notes of type ' + t + (cur === t ? '. Click again to show all.' : ''), onclick: () => pick(cur === t ? '' : t) }, ico(lk.icon), t, h('em', { text: c })); })));
  }
  const g = glanceFilter(st);
  if (g && items.length) gl.append(glanceView(g, items));
}
const GLANCE_KEY = /place|loc|location|where|city|person|people|project|topic|client|company|trip|with/i;
/* The first filter that is a place, person, project or topic: the one this overview is about. */
function glanceFilter(st) {
  const codes = Object.keys(st.f || {});
  for (const c of codes) {
    const v = (st.f[c] || []).filter((x) => x !== EMPTY); if (!v.length) continue;
    if (c === 'pe' || c === 'tp' || c === 'with' || (c.slice(0, 2) === 'x:' && (GLANCE_KEY.test(c.slice(2)) || c.slice(2).toLowerCase() === logRole('place').toLowerCase()))) return { code: c, values: v };
  }
  return null;
}
function glanceView(g, items) {
  const rs = items.map(noteRating).filter((x) => x != null), costs = items.map(noteCost).filter((x) => x != null), spent = costs.reduce((a, b) => a + b, 0);
  const lastDay = items.map(noteDay).sort().pop(), name = g.values.length > 1 ? g.values[0] + ' +' + (g.values.length - 1) : g.values[0];
  const tile = (l, v, tip, hue, small) => h('div', { class: 'hub-tile', 'data-hue': hue, 'data-tip': tip }, h('span', { class: 'hub-muted hub-small', text: l }), h('b', { class: small ? 'sm' : '', text: v }));
  const tiles = h('div', { class: 'hub-tiles hub-glt' }, tile('Notes', String(items.length), 'How many notes match the filter', 'teal'), tile('Average rating', rs.length ? (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(1) : '–', 'Average of the ' + logRole('rating') + ' property, over the ' + rs.length + ' notes that have one', 'sage'),
    tile('Spent', costs.length ? fmtNum(Math.round(spent)) : '–', 'The ' + logRole('cost') + ' property added up, over ' + costs.length + ' notes', 'butter'), tile('Last', lastDay ? rel(lastDay) : '–', 'The most recent date among these notes: ' + (lastDay || 'none'), 'rose', true));
  /* a ribbon: one row for each kind, one column for each of the last twelve months, a dot for each note */
  const td = D(todayKey()), months = []; for (let i = 11; i >= 0; i--) { const d = new Date(td.getFullYear(), td.getMonth() - i, 1); months.push({ m: d.getFullYear() + '-' + pad(d.getMonth() + 1), l: MONTHS[d.getMonth()].slice(0, 1), name: MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() }); }
  const kinds = new Map(); items.forEach((n) => { const k = kindOf(n); if (!kinds.has(k.name)) kinds.set(k.name, { k, list: [] }); kinds.get(k.name).list.push(n); });
  const rows = Array.from(kinds.values()).sort((a, b) => b.list.length - a.list.length).slice(0, 6), ribbon = h('div', { class: 'hub-ribbon', role: 'group', 'aria-label': 'When you logged things in the last twelve months' });
  add(ribbon, [h('span'), months.map((x) => h('span', { class: 'hub-rmon', text: x.l, 'data-tip': x.name }))]);
  rows.forEach((r) => {
    ribbon.append(h('span', { class: 'hub-rkind', 'data-hue': r.k.hue }, ico(r.k.icon), r.k.name));
    months.forEach((x) => {
      const here = r.list.filter((n) => noteDay(n).slice(0, 7) === x.m).sort((a, b) => (noteRating(b) || 0) - (noteRating(a) || 0));
      ribbon.append(h('span', { class: 'hub-rcell' }, here.slice(0, 4).map((n) => h('button', { type: 'button', class: 'hub-rdot', 'data-hue': r.k.hue, 'data-s': noteRating(n) == null ? '1' : noteRating(n) >= 8 ? '3' : noteRating(n) >= 5 ? '2' : '1', 'aria-label': n.t,
        'data-tip': n.t + ' · ' + noteDay(n) + (noteRating(n) != null ? ' · rated ' + noteRating(n) : '') + '. Click to open its page.', onclick: (e) => openNode(n, e.currentTarget) })), here.length > 4 ? h('span', { class: 'hub-rmore', text: '+' + (here.length - 4), 'data-tip': here.length + ' notes in ' + x.name }) : null));
    });
  });
  const best = items.filter((n) => noteRating(n) != null).sort((a, b) => noteRating(b) - noteRating(a)).slice(0, 3), skip = new Set(g.values.map((v) => v.toLowerCase())), pc = {};
  items.forEach((n) => n.pe.forEach((x) => { if (!skip.has(x.toLowerCase())) pc[x] = (pc[x] || 0) + 1; }));
  const ppl = Object.keys(pc).sort((a, b) => pc[b] - pc[a] || (a < b ? -1 : 1)).slice(0, 4);
  const foot = h('div', { class: 'hub-foot hub-glfoot' },
    h('div', { class: 'hub-chips' }, best.length ? h('span', { class: 'hub-muted hub-small', text: 'Best rated' }) : null, best.map((n) => h('button', { type: 'button', class: 'hub-pchip', 'data-hue': kindOf(n).hue, text: '★ ' + clip(n.t, 28) + ' ' + noteRating(n), 'data-tip': 'Rated ' + noteRating(n) + ' out of 10. Click to open its page.', onclick: (e) => openNode(n, e.currentTarget) }))),
    h('div', { class: 'hub-chips' }, ppl.length ? h('span', { class: 'hub-muted hub-small', text: 'Most often with' }) : null, ppl.map((x) => h('button', { type: 'button', class: 'hub-pchip', 'data-hue': 'rose', text: x + ' ×' + pc[x], 'data-tip': x + ' is in ' + pc[x] + ' of these notes. Click to see everything with ' + x + '.', onclick: (e) => filterViews('pe', x, e.currentTarget) }))));
  return section({ hue: 'teal', icon: 'eye', title: 'At a glance: ' + name, count: 'last 12 months', body: [tiles, rows.length ? ribbon : null, foot] });
}
/* "Columns from" for the Board: any property with a sensible number of values. */
function columnsFrom(st) {
  const codes = propCodes().filter((c) => c.n > 0 && (c.code.slice(0, 2) !== 'x:' || c.d <= 80)), have = codes.some((c) => c.code === st.group);
  const sel = h('select', { class: 'hub-colsel', 'aria-label': 'Columns from', onchange: (e) => { st.group = e.target.value; P.saveUi(); P.refresh(); } },
    (have || st.group === 'none' ? [] : [h('option', { value: st.group, text: propLabel(st.group), selected: true })]), codes.map((c) => h('option', { value: c.code, text: c.label + (c.n ? ' (' + c.d + ')' : ''), selected: st.group === c.code ? true : null })));
  return h('label', { class: 'hub-colsfrom', 'data-tip': 'The columns can be any property. Status is your Kanban. A note with several values sits in the column of its first one.' }, 'Columns from ', sel);
}
