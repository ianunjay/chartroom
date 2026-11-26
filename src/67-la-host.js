/* ---------- LA: the Life agent, host side (prefix la) ----------
   The Life engine (65-life-engine.js, global LifeEngine) does the thinking. This file is what the engine stands on: the model settings,
   the change cards (so note edits obey the rulebook and the property dictionary), routine ticks, the rulebook, and the Life module note.
   Nothing here throws into the engine; a failure comes back as a plain sentence. */
const LA = { ovr: 0, booted: false };
const LA_DEFAULTS = { mode: 'ask', autoSafe: true, dictateSend: false, maxActions: 8, tier: 'fast', provider: '', model: '' };
/* One three-way choice replaces the old Auto / Ask switch plus "apply log lines without asking". `mode` and `autoSafe` stay in the settings, kept in step, because the engine reads them. */
const LA_APPROVAL = [
  { v: 'all', l: 'Apply everything', hint: 'Everything is written now, each with an Undo. Rewriting text inside your own notes still waits for you.' },
  { v: 'notes', l: 'Ask for notes only', hint: 'Food, money, reminders, lists and "where is it" lines are written now. Anything that changes one of your own notes waits for you.' },
  { v: 'everything', l: 'Ask for everything', hint: 'Every change waits for your Approve, even a simple log line.' }
];
const laApprovalOf = (c) => (c.approval === 'all' || c.approval === 'notes' || c.approval === 'everything' ? c.approval : c.mode === 'auto' ? 'all' : c.autoSafe === false ? 'everything' : 'notes');
function laSyncApproval(c, v) { c.approval = v; c.mode = v === 'all' ? 'auto' : 'ask'; c.autoSafe = v !== 'everything'; c.approvalSig = c.mode + '|' + c.autoSafe; }
/* The Life settings live in P.settings.life, next to whatever the engine keeps there (usage counters and so on). */
function laCfg() {
  const S = P.settings;
  if (!S.life || typeof S.life !== 'object') S.life = {};
  const c = S.life;
  Object.keys(LA_DEFAULTS).forEach((k) => { if (c[k] === undefined) c[k] = LA_DEFAULTS[k]; });
  if (c.mode !== 'auto' && c.mode !== 'ask') c.mode = 'ask';
  /* if something else changed mode or autoSafe since we last wrote them, those win (an older build, a test, a hand edit) */
  const old = c.mode === 'auto' ? 'all' : c.autoSafe === false ? 'everything' : 'notes';
  laSyncApproval(c, c.approval && c.approvalSig === c.mode + '|' + c.autoSafe ? laApprovalOf(c) : old);
  c.maxActions = Math.max(1, Math.min(30, Number(c.maxActions) || 8));
  return c;
}
async function laSetCfg(patch) {
  const c = laCfg(); patch = Object.assign({}, patch);
  if (patch.approval === undefined && (patch.mode !== undefined || patch.autoSafe !== undefined)) { const m = patch.mode !== undefined ? patch.mode : c.mode, a = patch.autoSafe !== undefined ? patch.autoSafe : c.autoSafe; patch.approval = m === 'auto' ? 'all' : a === false ? 'everything' : 'notes'; }
  if (patch.approval) { laSyncApproval(c, patch.approval); delete patch.approval; delete patch.mode; delete patch.autoSafe; }
  Object.assign(c, patch); try { await P.savePlugin(); } catch (e) { /* kept in memory until the next save */ } }
const laEngine = () => (typeof P !== 'undefined' && P && P.life && typeof P.life.run === 'function' ? P.life : null);
/* A module is the Life agent when its note says run: life. "lifelog" is the older word and routes the same way. */
const laIsLife = (m) => !!m && ['life', 'lifelog'].indexOf(String(m.run || '').trim().toLowerCase()) >= 0;
const laLifeMod = () => P.modules().find((m) => laIsLife(m) && m.name.toLowerCase() === 'life') || P.modules().find(laIsLife) || null;

/* ----- host.llm: the provider and key you already set up ----- */
function laLlm() {
  try {
    const S = P.settings, c = laCfg(), provider = c.provider && PROVIDERS[c.provider] ? c.provider : S.provider, pv = PROVIDERS[provider];
    if (!pv) return null;
    const key = P.getKey(provider);
    if (!key && !pv.keyless) return null;
    const format = pv.custom ? pv.format : provider;
    const base = pv.custom ? pv.baseUrl : format === 'anthropic' ? 'https://api.anthropic.com' : format === 'openai' ? 'https://api.openai.com/v1' : 'https://generativelanguage.googleapis.com/v1beta';
    const typed = String(c.model || '').trim(), model = typed || resolveModel(S, provider, c.tier === 'balanced' ? 'balanced' : c.tier === 'default' ? '' : 'fast');
    return { provider, format, baseUrl: base, apiKey: key === NO_KEY ? '' : String(key || ''), model };
  } catch (e) { return null; }
}

/* ----- host.changes: the existing change cards, so a property edit is cleaned by the rulebook and the dictionary ----- */
const laRows = (rows) => rows.map(([k, t]) => ({ t: k === 'a' ? '+' : k === 'd' ? '-' : ' ', s: String(t).replace(/^[-+ ] ?/, '') }));
const laBadPath = (p) => { const s = String(p || '').replace(/\\/g, '/'); return !s || /^\/|^[a-z]:/i.test(s) || s.split('/').some((x) => x === '..' || x.charAt(0) === '.'); };
async function laLoadNotes() { try { await P.store.load(); } catch (e) { /* the cache may already be there */ } }
function laFindNote(ch) {
  const ns = P.store.notes();
  if (ch.path) { const n = ns.find((x) => x.path === ch.path); if (n) return n; }
  const ref = ch.note || ch.title || ''; return ref ? P.store.findNote(ref) : null;
}
/* One change object, in the same shape the chat's hub-changes block uses: {op:'props'|'edit'|'append'|'status'|'note', note|path, ...}. */
async function laResolve(ch) {
  await laLoadNotes();
  const op = String((ch && ch.op) || '').toLowerCase();
  if (op === 'note') {
    if (!ch.title) return { err: 'A new note needs a title.' };
    return { c: { op: 'note', title: String(ch.title), category: ch.category ? String(ch.category) : '', status: ch.status ? String(ch.status) : '', body: ch.body || ch.text ? String(ch.body || ch.text).slice(0, 6000) : '', set: ch.set && typeof ch.set === 'object' ? ch.set : null, folder: ch.folder ? String(ch.folder) : '' } };
  }
  const n = laFindNote(ch || {});
  if (!n) return { err: 'I could not find the note "' + String((ch && (ch.note || ch.path || ch.title)) || '') + '".' };
  if (op === 'status') {
    const to = STATUS_ORDER.find((s) => s.toLowerCase() === String(ch.to || ch.status || '').trim().toLowerCase());
    if (!to) return { err: '"' + String(ch.to || ch.status || '') + '" is not one of your statuses (' + STATUS_ORDER.join(', ') + ').' };
    if (n.s === to) return { noop: 'The note is already ' + to + '.', n };
    return { c: { op: 'status', n, from: n.s, to } };
  }
  if (op === 'props' && ch.set && typeof ch.set === 'object' && Object.keys(ch.set).some((k) => /^status$/i.test(k))) {
    /* a status goes through the same list as the status op: "Banana" or "complete" never reaches the note as typed */
    const sk = Object.keys(ch.set).find((k) => /^status$/i.test(k)), raw = [].concat(ch.set[sk])[0], to = STATUS_ORDER.find((s) => s.toLowerCase() === String(raw == null ? '' : raw).trim().toLowerCase());
    if (!to) return { err: '"' + String(raw == null ? '' : raw) + '" is not one of your statuses (' + STATUS_ORDER.join(', ') + ').' };
    const rest = Object.assign({}, ch.set); delete rest[sk];
    if (!Object.keys(rest).length) return n.s === to ? { noop: 'The note is already ' + to + '.', n } : { c: { op: 'status', n, from: n.s, to } };
    ch = Object.assign({}, ch, { set: rest });
  }
  if (op === 'props' || op === 'edit' || op === 'append') {
    const c = c1ParseChange(Object.assign({}, ch, { op, note: n.t }));
    if (!c) return { noop: op === 'props' ? 'Nothing to change: the properties already have those values, or the rulebook does not allow them.' : 'Nothing to change.', n };
    return { c };
  }
  if (op === 'card') return { err: 'Recall cards were removed from Chartroom, so I did not make one. Nothing was written.' };
  return { err: 'I could not do this: Chartroom does not have an action called "' + op + '". Nothing was written.' };
}
async function laPrepare(ch) {
  try {
    const r = await laResolve(ch);
    if (r.err) return { lines: [], warns: [r.err], bad: true };
    if (r.noop) return { lines: [], warns: [r.noop], noop: true };
    const c = r.c; await c1Prepare([c]);
    const warns = (c.warns || []).slice(); if (c.bad) warns.push(c.bad);
    let lines;
    if (c.op === 'note') lines = [{ t: '+', s: 'New note: ' + c.title + (c.category ? ' (' + c.category + ')' : '') }].concat(String(c.body || '').split('\n').filter((x) => x.trim()).slice(0, 14).map((s) => ({ t: '+', s })));
    else lines = laRows(changeLines(c));
    return { lines, warns, bad: !!c.bad, path: c.n ? c.n.path : '' };
  } catch (e) { return { lines: [], warns: ['Could not prepare that change: ' + ((e && e.message) || String(e))], bad: true }; }
}
/* A new note with properties: only values the rulebook allows are written. */
async function laCreateNote(c) {
  let extra = [], category = c.category;
  if (c.set) {
    const r = c1Clean({ c: [], pc: '', ty: [], tp: [] }, c.set);
    if (r.set.categories && r.set.categories[0]) category = r.set.categories[0];
    if (r.set.type && r.set.type.length) extra.push('type:', ...r.set.type.map((v) => '  - "[[' + v + ']]"'));
    if (r.set.topics && r.set.topics.length) extra.push('topics:', ...r.set.topics.map((v) => '  - "[[' + v + ']]"'));
  }
  const folder = c.folder && !laBadPath(c.folder) ? c.folder : '';
  const f = await P.store.createNote({ title: c.title, category, status: c.status, body: c.body, folder, extra });
  return async () => { await P.app.vault.trash(f, true); P.store.invalidate(); };
}
async function laApply(ch) {
  const r = await laResolve(ch);
  if (r.err) throw new Error(r.err);
  if (r.noop) return { undo: async () => {} };
  const c = r.c; await c1Prepare([c]);
  if (c.bad) throw new Error(c.bad);
  const undo = c.op === 'note' ? await laCreateNote(c) : await applyChange(c);
  P.store.invalidate();
  return { undo: async () => { if (undo) await undo(); P.store.invalidate(); } };
}

/* ----- host.habits: ticks a routine you already have, once per date, and can take the tick back ----- */
LA.ticks = new Map(); LA.tickToast = null;
/* One toast for a batch of ticks ("Gym and Stretch ticked from Life"), with an Undo that takes them all back. */
function laTickToast(name, d) {
  const b = LA.tickToast || (LA.tickToast = { items: [] }); b.items.push({ name, d });
  if (b.timer) return;
  b.timer = window.setTimeout(() => {
    LA.tickToast = null; const items = b.items, names = items.map((x) => x.name);
    try { toast((names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]) + ' ticked from Life', async () => { for (const x of items) await laUntick(x.name, x.d); }); } catch (e) { /* the tick stands without a toast */ }
  }, 120);
}
async function laTick(name, date, note) {
  try {
    if (!A1.ready) await a1Reload();
    const want = String(name || '').trim().toLowerCase(); if (!want) return false;
    const o = A1.habits.find((x) => x.def && x.name.trim().toLowerCase() === want);
    if (!o) return false;
    const d = okDate(date) || todayKey();
    if (d > todayKey() || o.log.some((x) => x.d === d)) return false;
    const text = 'from Life' + (a1Clean(note) ? ': ' + a1Clean(note) : '');
    await a1LogHabit(o.name, d, text, null, true);
    const after = a1Find(o.key), ok = !!(after && after.log.some((x) => x.d === d));
    if (ok) { LA.ticks.set(o.name.trim().toLowerCase() + '|' + d, a1LogLine(d, o.name, text)); laTickToast(o.name, d); }
    return ok;
  } catch (e) { return false; }
}
/* Takes back a tick that Life made (only a line whose note starts with "from Life"; a tick you made yourself is never touched). */
async function laUntick(name, date) {
  try {
    if (!A1.ready) await a1Reload();
    const want = String(name || '').trim().toLowerCase(); if (!want) return false;
    const o = A1.habits.find((x) => x.def && x.name.trim().toLowerCase() === want);
    if (!o) return false;
    const d = okDate(date) || todayKey(), mk = want + '|' + d;
    let line = LA.ticks.get(mk) || '';
    if (!line) { const e = o.log.find((x) => x.d === d && /^from life/i.test(String(x.note || ''))); if (e) line = a1LogLine(d, o.name, e.note); }
    if (!line) return false;
    await a1Undo(line); LA.ticks.delete(mk); LP.ticked.delete(o.key + '|' + d);
    const after = a1Find(o.key);
    return !(after && after.log.some((x) => x.d === d && /^from life/i.test(String(x.note || ''))));
  } catch (e) { return false; }
}

/* ----- host.rulebook ----- */
function laRulebook() {
  try {
    const tm = c1TypeMap();
    return { categories: c1CatNames(), types: Object.keys(tm).map((k) => tm[k].name), typesByCategory: C1_BOOK ? Object.keys(C1_BOOK.types).reduce((o, k) => { o[k] = C1_BOOK.types[k].map((t) => t.name); return o; }, {}) : {}, properties: c1Dict().props.map((r) => r.key) };
  } catch (e) { return { categories: [], types: [], properties: [] }; }
}

/* ----- the host, and boot ----- */
function lifeHost() {
  return {
    app: P.app,
    /* While a message runs, the engine sees autoSafe off so that every action comes back as a proposal and THIS side applies it, with the cap and the path check. Writes go to the real settings object. */
    settings: () => new Proxy(laCfg(), { get: (t, k) => (k === 'autoSafe' && LA.ovr > 0 ? false : t[k]) }),
    save: () => P.savePlugin(),
    llm: laLlm,
    hubPath: (name) => hubPath(/\.\w+$/.test(String(name)) ? String(name) : String(name) + '.md'),
    today: () => todayKey(),
    readOnly: () => !!P.settings.readOnly,
    changes: { prepare: laPrepare, apply: laApply },
    habits: { tick: laTick, untick: laUntick },
    rulebook: laRulebook
  };
}
/* Called once from onload. A missing or broken engine leaves the assistant working as a plain chat. */
function lifeBoot() {
  if (LA.booted) return; LA.booted = true;
  try { if (typeof LifeEngine !== 'undefined' && LifeEngine && typeof LifeEngine.create === 'function') P.life = LifeEngine.create(lifeHost(), { locale: { tag: undefined, cur: () => lpCur() } }); else P.life = null; }
  catch (e) { P.life = null; console.error(NAME() + ' could not start the Life engine', e); }
  P.app.workspace.onLayoutReady(() => { (async () => { try { await c1LoadRulebook(); } catch (e) { /* built-in rules are used */ } try { await laSeed(); } catch (e) { console.error(NAME() + ' could not set up the Life module', e); } })(); });
}

/* The Life page's "Open the assistant" buttons: open the chat on the Life agent and put the example text in the box, without sending it. */
async function lifeOpenAssistant(text) {
  try {
    const m = laLifeMod(); await P.openAssistant(m ? m.id : undefined);
    const leaf = P.app.workspace.getLeavesOfType(VIEW_ASSISTANT)[0], v = leaf && leaf.view;
    if (text && v) { v.draft = String(text); if (v.input) { v.input.value = String(text); try { v.input.focus(); } catch (e) { /* no focus here */ } } }
  } catch (e) { toast('Open the assistant from the sidebar and type what you want to log there'); }
}

/* ----- the Life module note, and merging the two older ones into it ----- */
const LA_OLD_LOG = 'Type what you did or spent, like "spent 4 on coffee" or "bench 60x8x3". Questions like "how much did I spend this week?" work too.\n\nThis module does not use an AI model. Your words go straight to the Lifelog plugin, and its reply shows here with an Undo button.';
const LA_OLD_COACH = 'Look at the life log you are given and point out patterns across gym, spending, weight and routines.\n\nSay what you see, what might be linked, and one to three small next steps. Use only the numbers and lines you were given. If something is missing or zero, say that nothing was logged instead of guessing. Do not give medical advice.';
MODULE_NOTES['Life'] = { trigger: '/life', run: 'life', reads: ['current', 'search', 'life'], writes: [], model: 'balanced',
  body: 'Log workouts, money and weight, set reminders, keep lists, remember where things are, edit note properties and ask about your logs, all in plain words.\n\n' +
    'Chartroom\'s Life engine handles those messages first. When a message is not something to log or change, it comes here and you answer like a helpful friend who knows the notes you are given.\n\n' +
    'Look at the life log you are given and point out patterns across gym, spending, weight and routines. Say what you see, what might be linked, and one to three small next steps. Use only the numbers and lines you were given. If something is missing or zero, say that nothing was logged instead of guessing. Do not give medical advice.\n' };
const laSame = (a, b) => String(a || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim();
async function laSeed() {
  const S = P.settings, dir = S.modulesFolder.replace(/\/$/, ''), pathLife = normalizePath(dir + '/Life.md'), made = [];
  const files = P.app.vault.getMarkdownFiles().filter((f) => f.path.indexOf(dir + '/') === 0);
  if (!files.some((f) => f.basename.toLowerCase() === 'life') && !P.app.vault.getAbstractFileByPath(pathLife)) {
    if (!P.app.vault.getAbstractFileByPath(dir)) { try { await P.app.vault.createFolder(dir); } catch (e) { /* exists */ } }
    try { await P.app.vault.create(pathLife, moduleText(MODULE_NOTES.Life)); made.push('Life'); } catch (e) { /* appeared meanwhile */ }
  }
  /* Life log and Life coach are merged into Life: an untouched copy is moved to the trash, an edited one is only switched off (your words stay) */
  if (!P.ui.laMerged) {
    for (const f of files.filter((x) => ['life log', 'life coach'].indexOf(x.basename.toLowerCase()) >= 0)) {
      try {
        const body = stripFrontmatter(await P.app.vault.cachedRead(f));
        if (laSame(body, f.basename.toLowerCase() === 'life log' ? LA_OLD_LOG : LA_OLD_COACH)) await P.app.vault.trash(f, true);
        else if ((S.modOff || []).indexOf(f.path) < 0) S.modOff = (S.modOff || []).concat(f.path);
      } catch (e) { /* leave it */ }
    }
    P.ui.laMerged = true;
  }
  await loadModules();
  const life = laLifeMod();
  if (life && !P.ui.laDefaulted) { P.ui.laDefaulted = true; if (!P.ui.module || !P.modules().some((m) => m.id === P.ui.module)) P.ui.module = life.id; }
  P.saveUi(); P.savePlugin().catch(() => {});
  return made;
}

/* ----- the chat fallback: what the Life engine knows, as context for a plain model answer (reads: life) ----- */
async function laContext(push) {
  const eng = P.life; if (!eng) return;
  const hidden = c1Rules().some((r) => r && r.effect === 'hide' && r.by === 'folder' && /^\/?daily\/?$/i.test(String(r.value || '').trim()));
  if (hidden) return;
  try {
    const rows = [], t = todayKey();
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() - i); const k = key(d);
      let s = typeof eng.summary === 'function' ? await eng.summary(k) : null;
      if (s == null || s === '' || (typeof s === 'object' && !Object.keys(s).length)) continue;
      s = typeof s === 'string' ? s : JSON.stringify(s);
      rows.push('- ' + (k === t ? 'today' : k) + ': ' + s.slice(0, 500));
    }
    if (rows.length) push('Life log, last 7 days (newest first)', rows.join('\n'));
  } catch (e) { console.error(NAME() + ' could not read the Life engine for the assistant', e); }
}

/* Starter prompts that talk about a switched-off part of Life (Food, Money) are not offered. */
const laStarterOk = (t) => (lpDomShown('food') || !/\b(dosa|chai|kcal|calories?|breakfast|lunch|dinner|ate|eat)\b/i.test(t)) && (lpDomShown('money') || !/\b(rupees|spent|spend|budget)\b|₹/i.test(t));
