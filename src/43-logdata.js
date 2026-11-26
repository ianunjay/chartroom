/* ---------- Log: structured notes in a few taps (data and rules) ----------
   Log is the second tab of Capture. Each kind (Restaurant, Film, Book, Coffee, Idea, Trip, or your own) asks for the properties you choose and,
   when you press Save, creates ONE new note in the kind's folder. Existing notes are only read: their property names and values feed the
   quick-pick chips, and nothing here ever edits them.

   P.ui.log = {
     kinds:  [{ id, name, type, category, folder, hue, icon, on, fields[] }]    null until the first visit, then the defaults below
     props:  { rating, cost, place, date }     which of your property names play each role; empty means detected from the vault
     custom: [{ k, kind }]                      property names you added yourself in Set up Log (kind: text, multi, number)
     cur:    id of the kind shown
     forms:  { kindId: { title, date, body, why, v: { property: value | [values] } } }   what you are typing now, kept between visits
     last:   { path, title, name, at, size }    the receipt of the last save
     made:   [path]                              notes this page created, so Undo only ever touches those
     setup:  bool, edit: kind id being edited
   } */
Object.assign(ICONS, {
  fork: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  coffee: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.2-.8-2-2-2H4c-1.2 0-2 .8-2 2v6c0 1.2.8 2 2 2h4"/><path d="M15 21c3 0 7-1 7-8V5c0-1.2-.8-2-2-2h-4c-1.2 0-2 .8-2 2v6c0 1.2.8 2 2 2h4"/>'
});
function initLogData() {
  const U = P.ui, L = U.log = Object.assign({ kinds: null, props: {}, custom: [], cur: '', forms: {}, last: null, made: [], setup: false, edit: '' }, U.log);
  if (L.kinds !== null && !Array.isArray(L.kinds)) L.kinds = null;
  if (Array.isArray(L.kinds)) L.kinds = L.kinds.filter((k) => k && typeof k === 'object' && typeof k.id === 'string' && typeof k.name === 'string' && k.name.trim()).map((k) => Object.assign({ type: k.name, category: '', folder: '', hue: hashHue(k.name), icon: 'bulb', on: true, fields: [] }, k, { fields: Array.isArray(k.fields) ? k.fields.filter((x) => typeof x === 'string' && x) : [] }));
  ['props', 'forms'].forEach((k) => { if (!L[k] || typeof L[k] !== 'object' || Array.isArray(L[k])) L[k] = {}; });
  L.custom = (Array.isArray(L.custom) ? L.custom : []).filter((c) => c && typeof c.k === 'string' && c.k.trim());
  if (!Array.isArray(L.made)) L.made = [];
  if (!L.last || typeof L.last !== 'object' || typeof L.last.path !== 'string') L.last = null;
  P.capParse = capParse; P.capCommit = capCommit; P.capSubmit = capSubmit; /* v8c: the one capture parser, shared by Home, Capture and the jump box (see 71-c-parse.js) */
  /* Decide keeps its presets in P.ui.decide; it is cleaned in 45-decide.js */
}
const logData = () => P.ui.log;
const logFolderFor = (k) => cleanFolder((k && k.folder) || P.settings.logFolder || '');

/* ----- your property names, read from the vault ----- */
/* A friendly label for a property name: Loc becomes Location, my_mood becomes My mood. The raw name stays in the hover. */
const PROP_NICE = { loc: 'Location', loc_: 'Location', cuisine: 'Cuisine', bill: 'Bill', pe: 'People', org: 'Organisation', tp: 'Topics', dir: 'Director', yr: 'Year', ep: 'Episodes', pg: 'Pages' };
function niceProp(p) {
  const raw = String(p || ''), lo = raw.toLowerCase();
  if (PROP_NICE[lo]) return PROP_NICE[lo];
  const t = raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : raw;
}
/* Properties that belong to other plugins or are plain bookkeeping: left out of the Set up Log lists unless this kind already uses them. */
const LOG_JUNK = /^(excalidraw|imdb|ur$|url$|dg-|kanban|obsidian|templater|tp_|plugin|banner|cover|image|thumbnail|link$|links$|source$|id$|uid|uuid|_)|plugin$|^(pre-?|post-?)?(date-)?(created|modified|updated)/i;
const LOG_SKIP = ['created', 'modified', 'tags', 'tag', 'cssclasses', 'cssclass', 'aliases', 'alias', 'position', 'publish', 'permalink', 'categories', 'type', 'banner', 'cover', 'banner_y'];
const typeNorm = (s) => String(s == null ? '' : s).toLowerCase().trim().replace(/ies$/, 'y').replace(/s$/, '');
const kindTypes = (k) => [k.type, k.name].filter(Boolean).map(typeNorm);
const ofKind = (n, k) => { const t = kindTypes(k); return n.ty.some((x) => t.indexOf(typeNorm(x)) >= 0); };
let PIDX = null;
/* One pass over the notes: for every property name, how many notes use it, what its values look like and which values are common. */
function propIndex() {
  const notes = P.store.notes();
  if (PIDX && PIDX.notes === notes) return PIDX;
  const keys = new Map(), idx = { notes, keys, typeArr: 0, typeLink: 0, typeN: 0 };
  notes.forEach((n) => {
    const c = n.file ? P.app.metadataCache.getFileCache(n.file) : null, fm = c && c.frontmatter; if (!fm) return;
    const tv = fm.type; if (tv != null && tv !== '') { idx.typeN++; if (Array.isArray(tv)) idx.typeArr++; if ([].concat(tv).some((x) => /^\[\[/.test(String(x)))) idx.typeLink++; }
    const tn = n.ty.length ? typeNorm(n.ty[0]) : '';
    Object.keys(fm).forEach((k) => {
      if (LOG_SKIP.indexOf(k.toLowerCase()) >= 0) return;
      const v = fm[k]; if (v == null || v === '') return;
      const list = (Array.isArray(v) ? v : [v]).filter((x) => x != null && x !== '' && typeof x !== 'object'); if (!list.length) return;
      let i = keys.get(k); if (!i) keys.set(k, i = { key: k, n: 0, arr: 0, num: 0, link: 0, bool: 0, date: 0, items: 0, vals: new Map(), byType: new Map() });
      i.n++; if (Array.isArray(v)) i.arr++;
      list.forEach((x) => {
        const s = String(x).trim(); if (!s) return;
        i.items++;
        if (typeof x === 'boolean') i.bool++; else if (typeof x === 'number' || /^-?\d+(\.\d+)?$/.test(s)) i.num++; else if (/^\d{4}-\d{2}-\d{2}/.test(s)) i.date++;
        if (/^\[\[/.test(s)) i.link++;
        const cv = typeof x === 'boolean' ? (x ? 'yes' : 'no') : stripLink(s);
        i.vals.set(cv, (i.vals.get(cv) || 0) + 1);
        if (tn) { let m = i.byType.get(tn); if (!m) i.byType.set(tn, m = new Map()); m.set(cv, (m.get(cv) || 0) + 1); }
      });
    });
  });
  keys.forEach((i) => { const m = Math.max(1, i.items); i.kind = i.bool / m > .5 ? 'bool' : i.num / m > .6 ? 'number' : i.date / m > .6 ? 'date' : 'text'; i.multi = i.arr / Math.max(1, i.n) > .5 && i.kind === 'text'; i.isLink = i.link / m > .5; });
  return (PIDX = idx);
}
function propInfo(k) {
  const i = propIndex().keys.get(k); if (i) return i;
  const lk = String(k).toLowerCase(), alt = [...propIndex().keys.values()].find((x) => x.key.toLowerCase() === lk); if (alt) return alt;
  const cu = logData().custom.find((c) => c.k === k);
  return { key: k, n: 0, arr: 0, vals: new Map(), byType: new Map(), kind: cu && cu.kind === 'number' ? 'number' : 'text', multi: !!cu && cu.kind === 'multi', isLink: false, custom: true };
}
/* Every property name worth offering: the ones in your vault by how often they are used, then the ones you added. */
function logPropNames() {
  const idx = propIndex(), out = [...idx.keys.values()].sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1)).map((i) => ({ k: i.key, n: i.n }));
  logData().custom.forEach((c) => { if (!out.some((o) => o.k.toLowerCase() === c.k.toLowerCase())) out.push({ k: c.k, n: 0 }); });
  return out;
}
/* Quick-pick values: the common ones among this kind's own notes first, then the rest of the vault. */
function logValues(k, kind, limit) {
  const i = propInfo(k), top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((e) => e[0]), out = [];
  if (kind) kindTypes(kind).forEach((t) => { const m = i.byType.get(t); if (m) top(m).forEach((v) => { if (out.indexOf(v) < 0) out.push(v); }); });
  top(i.vals).forEach((v) => { if (out.indexOf(v) < 0) out.push(v); });
  return out.slice(0, limit || 60);
}

/* ----- which property plays which part ----- */
const ROLE_CANDS = { rating: ['rating', 'score', 'stars', 'my rating'], cost: ['cost', 'bill', 'spent', 'spend', 'amount', 'price'], place: ['place', 'loc', 'location', 'where', 'city'], date: ['date', 'visited', 'watched', 'day'] };
const ROLE_LABEL = { rating: 'Rating', cost: 'Cost', place: 'Place', date: 'Date' };
function logRole(role) {
  const set = logData().props[role]; if (set) return set;
  const idx = propIndex(); let best = null;
  ROLE_CANDS[role].forEach((c) => { if (best) return; idx.keys.forEach((i) => { if (!best && i.key.toLowerCase() === c) best = i; }); }); /* the first name on the list that your notes use: bill beats price */
  return best ? best.key : ROLE_CANDS[role][0];
}
/* A number at the start of a value. A currency symbol or code in front is allowed ($12.50, ₹1,200, Rs. 500, EUR 40), so a cost written that way still counts. */
const numOf = (s) => { const t = String(s == null ? '' : s).replace(/,/g, '').trim().replace(/^(-?)\s*(?:us\$|[$€£¥₹]|rs\.?|inr|usd|eur|gbp)\s*/i, '$1'), m = /^-?\d+(\.\d+)?/.exec(t); return m ? Number(m[0]) : NaN; };
/* One property of a note as a list of plain values. The common ones live on the note itself, the rest in n.x. */
function noteVals(n, k) {
  const lk = String(k).toLowerCase();
  if (lk === 'status') return n.s ? [n.s] : [];
  if (lk === 'people') return n.pe; if (lk === 'topics') return n.tp; if (lk === 'org') return n.org;
  const hit = Object.keys(n.x || {}).find((x) => x.toLowerCase() === lk);
  return hit ? n.x[hit] : [];
}
const noteRating = (n) => { const v = numOf(noteVals(n, logRole('rating'))[0]); return isFinite(v) && v >= 0 && v <= 10 ? v : null; };
const noteCost = (n) => { const v = numOf(noteVals(n, logRole('cost'))[0]); return isFinite(v) ? v : null; };
const notePlace = (n) => noteVals(n, logRole('place'))[0] || '';
/* The day something was logged: the date property if it has a real date, otherwise the day the note was created. */
const noteDay = (n) => okDate(noteVals(n, logRole('date'))[0]) || n.cr;

/* ----- the kinds ----- */
function defaultKinds() {
  const rt = logRole('rating'), co = logRole('cost'), pl = logRole('place');
  return [
    { id: 'k-restaurant', name: 'Restaurant', type: 'Restaurants', category: 'Places', folder: '', hue: 'rose', icon: 'fork', on: true, fields: [pl, 'cuisine', rt, co, 'people'] },
    { id: 'k-film', name: 'Film', type: 'Movies', category: 'Media', folder: '', hue: 'sky', icon: 'film', on: true, fields: ['genre', rt, 'status', 'people'] },
    { id: 'k-book', name: 'Book', type: 'Books', category: 'Media', folder: '', hue: 'butter', icon: 'book', on: true, fields: ['author', 'genre', 'status', rt] },
    { id: 'k-coffee', name: 'Coffee', type: 'Drinks', category: 'Food', folder: '', hue: 'stone', icon: 'coffee', on: true, fields: [pl, rt, co] },
    { id: 'k-idea', name: 'Idea', type: '', category: 'Ideas', folder: '', hue: 'sage', icon: 'bulb', on: true, fields: ['project', 'topics'] },
    { id: 'k-trip', name: 'Trip', type: 'Trips', category: 'Events', folder: '', hue: 'teal', icon: 'pin', on: true, fields: [pl, 'people', co] }
  ];
}
/* The kinds, seeded on first use so the fields match your own property names. */
function logKinds() {
  const L = logData();
  if (!L.kinds) { L.kinds = defaultKinds(); P.saveUi(); }
  return L.kinds;
}
const logOn = () => logKinds().filter((k) => k.on);
function curKind() { const on = logOn(), L = logData(); return on.find((k) => k.id === L.cur) || on[0] || null; }
const blankForm = () => ({ title: '', date: '', body: '', why: '', v: {} });
function formOf(k) {
  const L = logData(); let f = L.forms[k.id];
  if (!f || typeof f !== 'object') f = L.forms[k.id] = blankForm(); /* the same object every time, so the form, the preview and Save all see one state */
  ['title', 'date', 'body', 'why'].forEach((x) => { if (typeof f[x] !== 'string') f[x] = ''; });
  if (!f.v || typeof f.v !== 'object' || Array.isArray(f.v)) f.v = {};
  return f;
}
/* How many of a kind in the last 30 days, and per month for six months (oldest first). */
function kindStats(k) {
  const td = todayKey(), mon = [], now = D(td);
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); mon.push({ m: d.getFullYear() + '-' + pad(d.getMonth() + 1), v: 0, l: MONTHS[d.getMonth()].slice(0, 3) }); }
  let n30 = 0, total = 0;
  P.store.notes().forEach((n) => {
    if (!ofKind(n, k)) return; total++;
    const d = noteDay(n), ago = dayDiff(td, d); if (ago >= 0 && ago <= 30) n30++;
    const mm = mon.find((x) => x.m === d.slice(0, 7)); if (mm) mm.v++;
  });
  return { n30, total, bars: mon };
}

/* ----- the note that will be saved ----- */
function yamlScalar(s) {
  s = String(s).replace(/\s+/g, ' ').trim();
  if (/^[A-Za-z0-9][\w .,'&()/+-]*$/.test(s) && !/^(true|false|yes|no|null|on|off|~)$/i.test(s) && !/^[\d.+-]+$/.test(s) && !/\s$/.test(s)) return s;
  return JSON.stringify(s);
}
const yamlKey = (k) => (/^[\w][\w .?-]*$/.test(k) ? k : JSON.stringify(k));
function fmValue(v, info) {
  v = String(v).trim();
  if (info.isLink) return JSON.stringify('[[' + v + ']]');
  if (info.kind === 'number' && /^-?\d+(\.\d+)?$/.test(v.replace(/,/g, ''))) return v.replace(/,/g, '');
  if (info.kind === 'bool' && /^(yes|true|no|false)$/i.test(v)) return /^(yes|true)$/i.test(v) ? 'true' : 'false';
  if (info.kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return yamlScalar(v);
}
function fmLines(k, val, info) {
  const vs = (Array.isArray(val) ? val : [val]).map((x) => String(x == null ? '' : x).trim()).filter(Boolean); if (!vs.length) return [];
  if (info.multi || vs.length > 1) return [yamlKey(k) + ':'].concat(vs.map((v) => '  - ' + fmValue(v, info)));
  return [yamlKey(k) + ': ' + fmValue(vs[0], info)];
}
/* The type as your notes spell it (Restaurants, if that is what you use), otherwise the kind's own word. */
function typeValue(k) {
  const t = kindTypes(k), hit = P.store.notes().map((n) => n.ty.find((x) => t.indexOf(typeNorm(x)) >= 0)).find(Boolean);
  return hit || k.type || k.name;
}
/* Everything the new note will contain. The preview and the save both come from here, so they cannot disagree. */
function logNote(k, f) {
  const idx = propIndex(), roles = { rating: logRole('rating'), date: logRole('date') }, extra = [];
  const title = safeName(f.title || ''), tv = typeValue(k), asList = idx.typeN ? idx.typeArr / idx.typeN > .5 : true, link = idx.typeN ? idx.typeLink / idx.typeN > .5 : false;
  if (k.type || k.name) extra.push(...(asList ? ['type:', '  - ' + (link ? JSON.stringify('[[' + tv + ']]') : yamlScalar(tv))] : ['type: ' + (link ? JSON.stringify('[[' + tv + ']]') : yamlScalar(tv))]));
  const useWhy = !!(String(f.why || '').trim() && needsReason(f.v[roles.rating])); /* the lines Log writes itself: a second one with the same name would break the note's properties */
  k.fields.forEach((p) => {
    if (p.toLowerCase() === roles.date.toLowerCase() || ['type', 'created', 'modified', 'categories'].indexOf(p.toLowerCase()) >= 0 || (useWhy && p.toLowerCase() === 'why')) return;
    const raw = f.v[p]; if (raw == null || raw === '' || (Array.isArray(raw) && !raw.length)) return;
    const info = p === roles.rating ? { kind: 'number', multi: false, isLink: false } : propInfo(p);
    extra.push(...fmLines(p, raw, info));
  });
  /* v8c: properties typed in the capture composer that this kind does not ask for. They are written only into this NEW note, never into an existing one. Tags and the automatic properties are never written. */
  const wrote = new Set(k.fields.map((p) => p.toLowerCase()).concat([roles.date.toLowerCase(), 'type', 'created', 'modified', 'categories', 'tags', 'tag', 'why']));
  Object.keys(f.xp || {}).forEach((p) => {
    const lp = p.toLowerCase(), raw = f.xp[p]; if (wrote.has(lp) || raw == null || raw === '' || (Array.isArray(raw) && !raw.length)) return; wrote.add(lp);
    extra.push(...fmLines(p, raw, p === roles.rating ? { kind: 'number', multi: false, isLink: false } : propInfo(p)));
  });
  extra.push(yamlKey(roles.date) + ': ' + (okDate(f.date) || todayKey()));
  const why = String(f.why || '').replace(/\s+/g, ' ').trim().slice(0, 300), r = f.v[roles.rating];
  if (why && needsReason(r)) extra.push('why: ' + JSON.stringify(why));
  const category = k.category ? categoryGuess(k.category) : '', folder = logFolderFor(k), text = String(f.body || '').trim();
  return { title, category, folder, extra, body: text ? '\n' + text + '\n' : '', why: why && needsReason(r) ? why : '' };
}
function logPath(spec) {
  const dir = spec.folder ? spec.folder + '/' : '';
  let path = normalizePath(dir + spec.title + '.md'), i = 2;
  while (P.app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + spec.title + ' ' + (i++) + '.md');
  return path;
}
/* The note as text, the way createNote will write it. The created line is stamped when you press Save. */
function logPreview(k, f) {
  const s = logNote(k, f), fm = ['---'];
  if (s.category) fm.push('categories:', '  - "[[' + s.category + ']]"');
  s.extra.forEach((x) => fm.push(x));
  fm.push('created: ' + isoNow(), '---');
  return { text: fm.join('\n') + (s.body ? '\n' + s.body.replace(/^\n/, '') : ''), path: logPath(s), spec: s };
}

/* ----- save, receipt, undo ----- */
async function saveLog(k, f, o) {
  return guardedSave('log:' + k.id, async () => {
    if (!safeName(f.title || '').trim() || !String(f.title || '').trim()) { toast('Give it a name first'); return null; }
    const spec = logNote(k, f), file = await P.store.createNote({ title: spec.title, folder: spec.folder, category: spec.category, extra: spec.extra, body: spec.body });
    const L = logData(), undoLog = logCapture({ kind: 'note', text: file.basename, path: file.path, category: spec.category || k.name });
    if (spec.why) saveReason(file.path, spec.why);
    L.made.push(file.path); if (L.made.length > 200) L.made.splice(0, L.made.length - 200);
    LOG_SCROLL = true;
    L.last = { path: file.path, title: file.basename, name: k.name, kid: k.id, at: todayKey(), people: (f.v.people ? [].concat(f.v.people) : []).slice(0, 4), wrote: spec.body.trim().length };
    LOG_UNDO = { path: file.path, undoLog, reasonSaved: !!spec.why };
    if (!(o && o.keepForm)) L.forms[k.id] = blankForm(); /* v8c: a capture-composer save leaves a half-filled Log form alone */
    P.saveUi(); P.logEvent('log'); P.refresh();
    toast('Saved "' + file.basename + '" as a new ' + k.name.toLowerCase() + '. No existing note was changed.', () => undoLogSave(file.path, true), { label: 'Open', run: () => openFilePath(file.path, null) });
    return file;
  });
}
let LOG_UNDO = null, LOG_SCROLL = false, SETUP_MORE = false;
async function undoLogSave(path, fresh) {
  const L = logData(), f = P.store.fileAt(path);
  if (!f || L.made.indexOf(path) < 0) { toast('That note is not there any more, or Log did not create it, so Chartroom left it alone'); return; }
  const go = async () => {
    await P.app.vault.trash(f, true); P.store.invalidate();
    L.made = L.made.filter((x) => x !== path); if (LOG_UNDO && LOG_UNDO.path === path && LOG_UNDO.undoLog) LOG_UNDO.undoLog();
    const fu = fut(); delete fu.reasons[path]; if (L.last && L.last.path === path) L.last = null;
    P.saveUi(); P.refresh(); toast('Undone: the note was moved to the trash.');
  };
  let changed = false;
  try { const body = (await P.app.vault.read(f)).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim(); changed = body.length > ((L.last && L.last.path === path && L.last.wrote) || 0) + 2; } catch (e) { changed = false; }
  if (changed && !fresh) new ConfirmModal(P.app, { title: 'Move the note to the trash?', body: '"' + f.basename + '" has text in it, so you may have written in it since it was saved. Undo moves the whole note to the trash.', yes: 'Move to trash', yesTip: 'Moves this one note to the trash. It can be restored from there.', onYes: go });
  else await go();
}
