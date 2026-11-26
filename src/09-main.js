/* ---------- plugin ---------- */
/* ---------- per-device state ----------
   data.json is shared by every device through sync, so anything that is about THIS device (which key name it uses, what was open last,
   the assistant's call counter) made it change on every sync and flip back and forth between devices. Those parts now live in
   local.json next to data.json, which is meant to stay out of sync (add it to .gitignore or your sync tool's ignore list).
   Everything else (settings, layout, filters you saved, habit history) still lives in data.json and syncs as before.
   A device that has no local.json yet reads these values from data.json once, then moves them out on its next save. */
const LOCAL_SETTINGS = ['secretIds', 'life.usage', 'life.trace', 'life.undo'];
/* '*' stands for any key, so 'layout.*.collapsed' covers the collapsed sections of every page. */
const LOCAL_UI = ['v8s', 'recent', 'search.hist', 'search.recent', 'search.q', 'cal.sel', 'cal.stamp', 'calView', 'node', 'module', 'modRecent', 'lensKey', 'draft', 'skip', 'todaySkip', 'capStage', 'setTab', 'setOpen', 'hmOpen', 'asstSel', 'asstTab', 'tabs', 'd1.opened', 'revisit.today', 'mletter.text', 'mletter.gen', 'people.rec', 'people.stepSnz', 'tk.filters', 'tk.open', 'layout.*.collapsed', 'lens.*.collapsed', 'a1.open', 'lp.pick', 'lp.range', 'comp.saved', 'comp.open', 'weave.copied', 'f1.logFilter', 'e1.navOpen', 'navMin', 'hmEdit', 'stNote', 'pgEdit', 'v8h.qMore', 'v8h.deck', 'gym', 'v8p', 'v8c', 'nc'];
const lcKeys = (p) => (Array.isArray(p) ? p : p.split('.'));
const lcGet = (o, path) => lcKeys(path).reduce((a, k) => (a && typeof a === 'object' ? a[k] : undefined), o);
function lcSet(o, path, v) { const ks = lcKeys(path); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (!a[ks[i]] || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }
function lcDel(o, path) { const ks = lcKeys(path); let a = o; for (let i = 0; i < ks.length - 1; i++) { a = a && a[ks[i]]; if (!a || typeof a !== 'object') return; } delete a[ks[ks.length - 1]]; }
/* Turns a pattern with '*' into the real key paths present in o. */
function lcExpand(o, pat) {
  let cur = [{ n: o, p: [] }];
  lcKeys(pat).forEach((k) => {
    const nxt = [];
    cur.forEach((c) => { if (!c.n || typeof c.n !== 'object') return; if (k === '*') Object.keys(c.n).forEach((x) => nxt.push({ n: c.n[x], p: c.p.concat(x) })); else nxt.push({ n: c.n[k], p: c.p.concat(k) }); });
    cur = nxt;
  });
  return cur.map((c) => c.p);
}
/* Takes the per-device parts out of a copy of settings and ui; returns what was taken, in the same shape. */
function lcSplit(settings, ui) {
  const local = { settings: {}, ui: {} };
  const take = (src, dst, pats) => pats.forEach((pat) => lcExpand(src, pat).forEach((p) => { const v = lcGet(src, p); if (v !== undefined) { lcSet(dst, p, JSON.parse(JSON.stringify(v))); lcDel(src, p); if (v && typeof v === 'object') lcSet(src, p, Array.isArray(v) ? [] : {}); } }));
  take(settings, local.settings, LOCAL_SETTINGS); take(ui, local.ui, LOCAL_UI);
  return local;
}
/* Puts this device's values over the ones read from data.json. */
function lcMerge(saved, local) {
  if (!local || typeof local !== 'object') return;
  saved.settings = saved.settings || {}; saved.ui = saved.ui || {};
  const put = (src, dst, pats) => pats.forEach((pat) => lcExpand(src || {}, pat).forEach((p) => { const v = lcGet(src, p); if (v !== undefined) lcSet(dst, p, v); }));
  put(local.settings, saved.settings, LOCAL_SETTINGS); put(local.ui, saved.ui, LOCAL_UI);
}
/* A data.json from an older build, or one a sync brought in, may still carry per-device keys: drop them. */
function lcStrip(data) { if (data && typeof data === 'object') lcSplit(data.settings || {}, data.ui || {}); return data; }

/* ---------- surviving sync ----------
   data.json is shared, so two devices can change it between syncs. Three things keep that harmless:
   1. when git leaves conflict markers in the file, both halves are read and combined instead of the plugin failing to load;
   2. before every save the file on disk is compared with what this device last read or wrote, and anything another device
      changed (and this one did not) is kept, instead of being overwritten by this device's older copy;
   3. a copy of the last good file is kept (data.backup.json, not synced), and a file that cannot be read is set aside, never overwritten. */
const JM_UNION = /^ui\.(donelog|habit\.sessions)$/, JM_MAX = /^ui\.(habit\.(hist|read)|events)\./;
const jmEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const jmObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/* Three-way merge by key path. Where both sides changed the same value: counters keep the larger, logs keep both, anything else keeps this device's. */
function jsonMerge3(base, ours, theirs, path) {
  if (jmEq(ours, theirs)) return ours;
  if (jmEq(ours, base)) return theirs;
  if (jmEq(theirs, base)) return ours;
  if (jmObj(ours) && jmObj(theirs)) {
    const b = jmObj(base) ? base : {}, out = {};
    Object.keys(ours).concat(Object.keys(theirs).filter((k) => !(k in ours))).forEach((k) => { const v = jsonMerge3(b[k], ours[k], theirs[k], path ? path + '.' + k : k); if (v !== undefined) out[k] = v; });
    return out;
  }
  if (typeof ours === 'number' && typeof theirs === 'number' && JM_MAX.test(path + '.')) return Math.max(ours, theirs);
  if (Array.isArray(ours) && Array.isArray(theirs) && JM_UNION.test(path)) { const seen = new Set(ours.map((x) => JSON.stringify(x))); return ours.concat(theirs.filter((x) => !seen.has(JSON.stringify(x)))); }
  return ours === undefined ? theirs : ours;
}
/* Reads a file that git left with conflict markers (<<<<<<< ======= >>>>>>>) by parsing each side and merging them. Returns null if it cannot. */
function jsonResolveConflicts(text) {
  if (typeof text !== 'string' || !/^<{7} /m.test(text)) return null;
  const ours = [], theirs = []; let mode = 0; /* 0 both, 1 ours, 2 theirs, 3 common ancestor (skipped) */
  text.split('\n').forEach((ln) => {
    if (/^<{7} /.test(ln)) { mode = 1; return; }
    if (mode && /^\|{7}( |$)/.test(ln)) { mode = 3; return; }
    if (mode && /^={7}\s*$/.test(ln)) { mode = 2; return; }
    if (mode && /^>{7} /.test(ln)) { mode = 0; return; }
    if (mode === 0 || mode === 1) ours.push(ln);
    if (mode === 0 || mode === 2) theirs.push(ln);
  });
  const parse = (l) => { try { const v = JSON.parse(l.join('\n')); return jmObj(v) ? v : null; } catch (e) { return null; } };
  const o = parse(ours), t = parse(theirs);
  return o && t ? jsonMerge3({}, o, t, '') : (o || t);
}

class HubPlugin extends Plugin {
  async onload() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
    P = this;
    this.app.workspace.onLayoutReady(() => startMarkers());
    const saved = (await this.readData()) || {};
    await this.readLocal(saved);
    const sv = Object.assign({}, saved.settings || {});
    const firstRun = !saved.settings;
    this.inferred = new Set();
    if (typeof migrateLegacy === 'function') migrateLegacy(sv);
    this.settings = Object.assign({}, DEFAULT_SETTINGS, sv);
    ['models', 'customModel', 'secretIds', 'catalog', 'catalogAt', 'aiAllow', 'myModels'].forEach((k) => { this.settings[k] = Object.assign({}, DEFAULT_SETTINGS[k], sv[k] || {}); });
    this.settings.customProviders = cleanProviders(sv.customProviders);
    syncProviders(this.settings);
    this.ui = Object.assign({ lens: {}, cal: { mode: 'month', by: 'cr', cats: [] }, mins: 30, eng: 2, skip: 0, density: 'comfortable', dens: 'compact', module: '', asstSel: '', kind: 0, lensKey: 'pipeline', calNative: true, focus: null, coach: 0, rs: 'stalled', shuffle: 0 }, saved.ui || {});
    this.ui.search = Object.assign({ q: '', saved: [], hist: [], recent: [] }, this.ui.search);
    this.ui.learn = Object.assign({ done: {}, tourDone: false, dismissed: false }, this.ui.learn);
    this.ui.tk = Object.assign({ view: 'open', group: 'note', sortField: 'order', sortDir: 1, filters: [], saved: [], q: '', limit: 20, open: {}, hidden: {}, hiddenNotes: {} }, this.ui.tk); if (!Array.isArray(this.ui.tk.filters)) this.ui.tk.filters = []; if (!Array.isArray(this.ui.tk.saved)) this.ui.tk.saved = []; if (this.ui.tk.sort && !this.ui.tk.sortField) this.ui.tk.sortField = this.ui.tk.sort === 'priority' ? 'pri' : this.ui.tk.sort;
    this.ui.weave = Object.assign({ tab: 'mentions', skip: [], sort: 'best', cat: '', src: '', q: '', limit: 8, open: {}, copied: null }, this.ui.weave);
    this.ui.tidy = Object.assign({ q: 'cat', cur: '', skip: [] }, this.ui.tidy);
    if (!Array.isArray(this.ui.donelog)) this.ui.donelog = [];
    this.ui.habit = Object.assign({ hist: {}, read: {}, sessions: [] }, this.ui.habit);
    this.ui.habit.goals = Object.assign({ words: 300, read: 15, tasks: 3 }, this.ui.habit.goals);
    this.ui.layout = this.ui.layout || {};
    if (firstRun && !(saved.ui && saved.ui.layout && saved.ui.layout.home)) hmSeedStarter(this.ui); /* fresh install: calm Starter Home. Saved layouts are never replaced */
    if (firstRun && !this.ui.nc) this.ui.nc = { w: '' }; /* fresh install on this device: the welcome card asks once (79-newcomer.js). Existing installs have no nc and are never asked */
    /* Per-device maps live in local.json, so a device without one (a fresh phone) must still get empty maps, never undefined. */
    Object.keys(this.ui.layout).forEach((k) => { const l = this.ui.layout[k]; if (l && typeof l === 'object' && (!l.collapsed || typeof l.collapsed !== 'object')) l.collapsed = {}; });
    this.ui.lens = this.ui.lens || {}; Object.keys(this.ui.lens).forEach((k) => { const l = this.ui.lens[k]; if (l && typeof l === 'object' && (!l.collapsed || typeof l.collapsed !== 'object')) l.collapsed = {}; });
    this.ui.a1 = this.ui.a1 || {}; if (!this.ui.a1.open || typeof this.ui.a1.open !== 'object') this.ui.a1.open = {};
    this.ui.revisit = Object.assign({ items: {}, today: { d: '', list: [], done: {}, why: {} } }, this.ui.revisit); this.ui.revisit.today = Object.assign({ d: '', list: [], done: {}, why: {} }, this.ui.revisit.today);
    this.ui.outcomes = this.ui.outcomes || {}; this.ui.close = this.ui.close || { d: '' }; this.ui.guided = Object.assign({ step: 0, text: '', last: '' }, this.ui.guided); this.ui.content = Object.assign({ items: [] }, this.ui.content); if (!Array.isArray(this.ui.content.items)) this.ui.content.items = []; this.mine = new Set(); this.ui.events = this.ui.events || {}; if (!Array.isArray(this.ui.cards)) this.ui.cards = []; if (!Array.isArray(this.ui.recent)) this.ui.recent = []; this.ui.comp = Object.assign({ as: 'inbox', due: '', min: 0, energy: '', cat: '', section: '' }, this.ui.comp);
    initPeopleData();
    initFutureData();
    initLogData();
    initDecideData();
    initQuoteData();
    d1InitData();
    this.ui.tabs = Object.assign({ library: 'board', garden: 'revisit', review: 'week', capture: 'capture' }, this.ui.tabs);
    this.ui.stats = Object.assign({ metric: 'notes', range: 14 }, this.ui.stats);
    this.ui.wk = Object.assign({ q: '' }, this.ui.wk);
    this.ui.asst = Object.assign({ provider: '', model: '' }, this.ui.asst);
    this.ui.chats = this.ui.chats || {};
    this.ui.write = Object.assign({ pi: 0, ii: 0, qi: 0 }, this.ui.write);
    this.ui.draft = Object.assign({ title: '', text: '' }, this.ui.draft);
    this.ui.fw = Object.assign({ end: 0, min: 10 }, this.ui.fw);
    this.wc = new Map(); this.wcTimers = {};
    this.search = new SearchIndex();
    this.blocks = new Set(); this._mods = []; this.assistantContext = null;
    this.store = new Store(this.app, () => this.settings);
    this.saveUi = debounce(() => this.savePlugin(), 600);
    this.refresh = () => { this.blocks.forEach((b) => b.render()); };
    this.refreshSoon = debounce(() => { this.store.invalidate(); this.refresh(); }, 700);
    this.fillDefaults();
    applyStatuses(this.settings.statuses);
    buildLenses();

    const hostBlock = (source, el, ctx) => {
      const params = {}; source.split('\n').forEach((l) => { const m = /^\s*(\w+)\s*:\s*(.+?)\s*$/.exec(l); if (m) params[m[1]] = m[2]; });
      el.empty(); el.addClass('hub-host');
      ctx.addChild(new HubBlock(el, params));
    };
    this.registerMarkdownCodeBlockProcessor(this.manifest.id, hostBlock);
    if (this.manifest.id !== 'chartroom') this.registerMarkdownCodeBlockProcessor('chartroom', hostBlock);
    this.registerView(VIEW_ASSISTANT, (leaf) => new AssistantView(leaf));
    this.registerView(VIEW_CONNECTIONS, (leaf) => new ConnectionsView(leaf));
    this.addRibbonIcon('telescope', NAME() + ' search', () => openSearch(''));
    this.addRibbonIcon('sparkles', NAME() + ' assistant', () => this.openAssistant());
    this.addRibbonIcon('link-2', NAME() + ' connections', () => openConnections());
    this.statusEl = this.addStatusBarItem(); this.statusEl.addClass('hub-status'); this.statusEl.addClass('hub-hide');
    this.habitEl = this.addStatusBarItem(); this.habitEl.addClass('hub-status'); this.habitEl.addClass('hub-hide');
    this.habitEl.addEventListener('click', () => this.app.workspace.openLinkText(this.settings.folder + '/Stats', '', false));
    this.registerInterval(window.setInterval(() => readingTick(), 15000));
    this.registerEvent(this.app.vault.on('modify', (f) => trackWriting(f)));
    this.registerEvent(this.app.workspace.on('file-open', (f) => baselineWords(f)));
    this.registerEvent(this.app.workspace.on('file-open', (f) => d1NoteOpened(f)));
    this.statusEl.addEventListener('click', () => this.app.workspace.openLinkText(this.settings.folder + '/Home', '', false));
    this.registerInterval(window.setInterval(() => { focusTick(); fwTick(); }, 1000));
    this.refreshConnections = debounce(() => this.app.workspace.getLeavesOfType(VIEW_CONNECTIONS).forEach((l) => { if (l.view && l.view.draw) l.view.draw(); }), 500);
    try { nvRegister(this); } catch (e) { console.error(NAME() + ' note view commands', e); }
    this.addCommand({ id: 'search', name: 'Search', callback: () => openSearch('') });
    this.addCommand({ id: 'search-page', name: 'Open search page', callback: () => this.app.workspace.openLinkText(this.settings.folder + '/Search', '', false) });
    this.addCommand({ id: 'connections', name: 'Open connections for this note', callback: () => openConnections() });
    this.addCommand({ id: 'start-focus', name: 'Start a focus session on the next task', callback: () => focusNext() });
    this.addCommand({ id: 'start-pomodoro', name: 'Start a pomodoro', callback: async () => { await this.store.load(); pomoStart(fitsNow().fits[0] || null); } });
    this.addCommand({ id: 'distill', name: 'Distill the selection into a new note', editorCallback: (editor, view) => { const sel = editor.getSelection(); if (!sel.trim()) { new Notice('Select some text first'); return; } new DistillModal(this.app, { text: sel, source: view && view.file ? view.file.basename : '' }).open(); } });
    this.addCommand({ id: 'open-inbox', name: 'Open the inbox note', callback: () => openFilePath(this.settings.inboxPath, null) });
    this.addCommand({ id: 'open-queue', name: 'Open the task queue note', callback: () => openFilePath(this.settings.readyPath, null) });
    this.addCommand({ id: 'open-archive', name: 'Open the inbox archive note', callback: () => openFilePath(this.settings.archivePath, null) });
    this.addCommand({ id: 'daily-close', name: 'Close the day', callback: () => new CloseModal(this.app).open() });
    this.addCommand({ id: 'guided-review', name: 'Start the guided weekly review', callback: () => openPageTab('review', 'guided') });
    this.addCommand({ id: 'revisit', name: 'Revisit a few old notes', callback: () => openPageTab('garden', 'revisit') });
    this.addCommand({ id: 'setup', name: 'Detect settings from my vault', callback: () => new SetupModal(this.app).open() });
    this.addCommand({ id: 'start-tour', name: 'Start the tour', callback: () => startTour('grand') });
    this.addCommand({ id: 'open-learn', name: 'Open the Learn page', callback: () => this.app.workspace.openLinkText(this.settings.folder + '/Learn', '', false) });
    this.addCommand({ id: 'open-assistant', name: 'Open assistant', callback: () => this.openAssistant() });
    this.addCommand({ id: 'quick-capture', name: 'Quick capture to inbox', callback: () => new AskModal(this.app, { title: 'Capture', placeholder: 'A thought, or a task: call Sam ~15m @fri', cta: 'Save', onSubmit: (v) => captureText(v) }).open() });
    this.addCommand({ id: 'open-people', name: 'Open People', callback: () => openPageAnyhow('people') });
    this.addCommand({ id: 'log-something', name: 'Log something (restaurant, film, book...)', callback: () => b1OpenLog() });
    this.addCommand({ id: 'open-decide', name: 'Open Decide', callback: () => openPageAnyhow('decide') });
    this.addCommand({ id: 'open-quotes', name: 'Open saved quotes', callback: () => openPageTab('garden', 'quotes') });
    this.addCommand({ id: 'open-future', name: 'Open Future me', callback: () => openPageAnyhow('future') });
    this.addCommand({ id: 'seal-letter', name: 'Write a letter to future me', callback: () => openPageAnyhow('future') });
    this.addCommand({ id: 'log-decision', name: 'Log a decision', callback: () => new DecisionModal(this.app).open() });
    this.addCommand({ id: 'year-in-sentences', name: 'Write the year in sentences', callback: () => new YearModal(this.app).open() });
    f1Commands(this); /* work log, reminders, vault system: see 58e-f1-register.js */
    this.addCommand({ id: 'add-routine', name: 'Add a routine or habit', callback: () => new RoutineModal(this.app).open() });
    this.addCommand({ id: 'open-home', name: 'Open home page', callback: () => this.app.workspace.openLinkText(this.settings.folder + '/Home', '', false) });
    this.addCommand({ id: 'create-starter-notes', name: 'Create starter notes', callback: async () => { const made = await this.scaffold(); new Notice(made.length ? 'Created ' + made.length + ' notes in ' + this.settings.folder : 'Everything is already there'); } });
    this.addSettingTab(new HubSettingTab(this.app, this));
    try { e1Init(this); } catch (err) { console.error(NAME() + ' editor features', err); }
    try { v8sInit(this); } catch (err) { console.error(NAME() + ' sidebar and shortcuts', err); } /* sidebar menu, jump box, shortcuts */
    this.registerDomEvent(document, 'mouseover', onTipOver); this.registerDomEvent(document, 'focusin', onTipFocus);
    ['mouseout', 'mousedown', 'keydown', 'wheel'].forEach((ev) => this.registerDomEvent(document, ev, ev === 'mouseout' || ev === 'mousedown' ? () => { if (!(r6Shown && Date.now() - r6Shown < 900)) hideTip(); } : hideTip));
    this.registerDomEvent(document, 'touchstart', r6TouchStart, { passive: true }); this.registerDomEvent(document, 'touchmove', r6TouchMove, { passive: true });
    this.registerDomEvent(document, 'touchend', r6TouchEnd); this.registerDomEvent(document, 'touchcancel', r6TouchEnd); this.registerDomEvent(document, 'click', r6Click, true);
    /* Elements that act like buttons but are not <button> (rings, tiles, rows, chart dots) press with Enter or Space, like a real button; text links made from <a> press with Enter */
    this.registerDomEvent(document, 'keydown', (e) => { const t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t && t.hasAttribute && t.getAttribute && (t.hasAttribute('data-kb') ? e.key === 'Enter' : t.getAttribute('role') === 'button' && t.tagName !== 'BUTTON' && t.hasAttribute('tabindex')) && !e.defaultPrevented) { e.preventDefault(); t.dispatchEvent(new ((t.ownerDocument && t.ownerDocument.defaultView) || window).MouseEvent('click', { bubbles: true, cancelable: true })); } });

    const changed = (f) => {
      if (!f || !f.path || f.path.startsWith(this.app.vault.configDir)) return;
      this.refreshSoon(); this.refreshConnections();
      if (f.path.startsWith(this.settings.modulesFolder + '/')) this.reloadModules();
    };
    this.registerEvent(this.app.metadataCache.on('changed', changed));
    this.registerEvent(this.app.vault.on('create', changed));
    this.registerEvent(this.app.vault.on('delete', changed));
    this.registerEvent(this.app.vault.on('rename', (file, old) => { migratePath(old, file && file.path); changed(file); }));
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.refreshConnections()));
    this.registerEvent(this.app.workspace.on('file-open', () => this.refreshConnections()));
    /* Dashboard notes open in reading view so the page renders instead of its source. */
    this.registerEvent(this.app.workspace.on('file-open', async (f) => {
      if (!f || !f.path.startsWith(this.settings.folder + '/') || f.path.startsWith(this.settings.modulesFolder + '/')) return;
      const v = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (v && v.file === f && v.getMode && v.getMode() === 'source') { try { await v.setState(Object.assign({}, v.getState(), { mode: 'preview' }), { history: false }); } catch (e) { /* leave as is */ } }
    }));
    this.app.workspace.onLayoutReady(() => {
      inferSettings(); this.applySettings(); loadHubRecords(); a1Boot(); p6Boot(); lpBoot(); lifeBoot(); /* weekly outcomes live in Chartroom Hub/Outcomes.md */ /* habits and routines live in Chartroom Hub/Habits.md */ /* letters, decisions and finished days live in notes; this reads Chartroom Hub/Finished.md and Chartroom Hub/Lessons.md */
      (async () => { try { if ((this.ui.modSeed || 0) < 2) { await seedModules(); this.ui.modSeed = 2; this.saveUi(); await this.reloadModules(); } } catch (e) { /* the modules folder may be missing */ } })();
      this.reloadModules(); habitBarTick(); baselineWords(this.app.workspace.getActiveFile());
      (async () => { try { await sleep(3500); await f1RemindStartup(); } catch (e) { /* the notice is optional */ } })();
      (async () => { try { await this.search.ensure(); await sleep(2500); weaveSuggestions(false); } catch (e) { /* the first search will try again */ } })();
      if (this.ui.nc && this.ui.nc.w === '') this.ncWelcomeT = window.setTimeout(() => { try { if (this.ui.nc && this.ui.nc.w === '') new WelcomeModal(this.app).open(); } catch (e) { /* the Home row still offers Set up */ } }, 1200); /* one-time welcome; writes nothing to notes */
    });
  }
  onunload() { stopMarkers(); try { window.clearTimeout(this.ncWelcomeT); } catch (e) { /* closing anyway */ } try { if (typeof v8sUnwatch === 'function') v8sUnwatch(); } catch (e) { /* closing anyway */ } try { if (this.life && typeof this.life.dispose === 'function') this.life.dispose(); } catch (e) { /* closing anyway */ } closePop(); closeTour(); hideTip(); try { this.savePlugin(); } catch (e) { /* closing anyway */ } }
  /* Called wherever you do something a mission asks for. Marks it done once, and says so. */
  learn(id) {
    if ((id === 'capture' || id === 'triage') && this.ui && this.ui.events) this.logEvent(id); /* personal analytics counts every one, not only the first */
    const m = MISSION_BY_ID[id], L = this.ui && this.ui.learn;
    if (!m || !L || L.done[id]) return;
    L.done[id] = todayKey(); this.saveUi();
    if (TOUR.name === 'mission:' + id) closeTour();
    const n = Object.keys(L.done).length;
    window.setTimeout(() => toast('Mission done: ' + m.title + ' · ' + n + ' of ' + MISSIONS.length), 400);
    this.refresh();
  }
  /* A small ledger of finished tasks, so the weekly review has something to look back on. */
  logDone(text) {
    const d = todayKey(), L = this.ui.donelog;
    if (L.some((x) => x.d === d && x.t === text)) return;
    L.push({ d, t: text }); if (L.length > 400) L.splice(0, L.length - 400);
    this.saveUi();
  }
  unlogDone(text) {
    const L = this.ui.donelog, i = L.map((x) => x.t).lastIndexOf(text);
    if (i >= 0 && L[i].d === todayKey()) { L.splice(i, 1); this.saveUi(); }
  }
  habitTick() { habitBarTick(); }
  /* A tiny per-day tally of what you did, for the analytics widget. */
  logEvent(type) { const d = todayKey(), E = this.ui.events, day = E[d] || (E[d] = {}); day[type] = (day[type] || 0) + 1; this.saveUi(); }
  focusStart(t) { focusStart(t); }
  focusNext() { return focusNext(); }
  focusTick() { focusTick(); }
  startTour(name, B) { return startTour(name, B); }
  openConnections() { return openConnections(); }
  fillDefaults() {
    const S = this.settings;
    if (!S.folder) S.folder = 'Chartroom Hub';
    if (!S.modulesFolder) S.modulesFolder = S.folder + '/Assistant';
    if (!S.basesFolder) S.basesFolder = S.folder + '/Bases';
  }
  applySettings() {
    this.fillDefaults(); applyStatuses(this.settings.statuses); buildLenses(); this.store.invalidate();
    this.reloadModules();
  }
  scaffold() { return scaffoldVault(); }
  async reloadModules() { try { await loadModules(); this.refresh(); } catch (e) { /* the modules folder may not exist yet */ } }
  modules() { return this._mods; }
  /* Only your own choices are saved. A setting that follows the detection is stored as its default, so it keeps following. */
  /* local.json: this device's own state. Without a plugin folder (tests, odd setups) everything stays in data.json as before. */
  localPath() { const d = this.manifest && this.manifest.dir; return d ? d + '/local.json' : ''; }
  async readLocal(saved) {
    try {
      const path = this.localPath(), ad = this.app && this.app.vault && this.app.vault.adapter; if (!path || !ad) return;
      if (!(await ad.exists(path))) return;
      lcMerge(saved, JSON.parse(await ad.read(path)));
    } catch (e) { /* a missing or damaged local.json only means this device starts from data.json */ }
  }
  dataPath() { const d = this.manifest && this.manifest.dir; return d ? d + '/data.json' : ''; }
  /* Reads data.json itself so a damaged file is repaired or set aside instead of stopping the plugin from loading. */
  async readData() {
    const ad = this.app && this.app.vault && this.app.vault.adapter, path = this.dataPath();
    this.diskText = null; this.baseShared = null; this.diskPure = false;
    if (!ad || !path || typeof ad.read !== 'function' || typeof ad.write !== 'function') return (await this.loadData()) || {};
    const bak = path.replace(/data\.json$/, 'data.backup.json'), dmg = path.replace(/data\.json$/, 'data.damaged.json');
    let text = '', data = null, note = '';
    try { if (await ad.exists(path)) text = await ad.read(path); } catch (e) { text = ''; }
    try { const v = JSON.parse(text); if (jmObj(v)) data = v; } catch (e) { data = null; }
    if (data) {
      this.diskText = text; this.diskPure = true; this.baseShared = lcStrip(JSON.parse(text));
      try { await ad.write(bak, text); } catch (e) { /* the backup is a convenience */ }
      return data;
    }
    if (text.trim()) {
      data = jsonResolveConflicts(text);
      if (data) note = 'Chartroom repaired its data file after a sync conflict. Both versions were combined.';
      else { try { await ad.write(dmg, text); } catch (e) { /* keep going */ } }
    }
    if (!data) {
      try { if (await ad.exists(bak)) { const v = JSON.parse(await ad.read(bak)); if (jmObj(v)) { data = v; note = text.trim() ? 'Chartroom could not read its data file, so it restored the last good copy. The damaged file is kept as data.damaged.json.' : ''; } } } catch (e) { data = null; }
    }
    if (!data) { if (text.trim()) toast('Chartroom could not read its data file and found no backup. It is kept as data.damaged.json and the plugin started with defaults.'); return {}; }
    const fixed = JSON.stringify(data, null, 2);
    try { await ad.write(path, fixed); this.diskText = fixed; this.diskPure = true; this.baseShared = lcStrip(JSON.parse(fixed)); } catch (e) { /* the next save writes it */ }
    if (note) toast(note);
    return data;
  }
  /* Writes data.json, first folding in anything another device changed since this one last read or wrote it. */
  async writeShared(out) {
    const ad = this.app && this.app.vault && this.app.vault.adapter, path = this.dataPath();
    if (!path || !ad || typeof ad.read !== 'function' || typeof ad.write !== 'function') { await this.saveData(out); return; }
    try {
      let disk = null;
      try { disk = (await ad.exists(path)) ? await ad.read(path) : null; } catch (e) { disk = null; }
      let merged = out, pure = true;
      if (disk !== null && !(disk === this.diskText && this.diskPure)) {
        let theirs = null;
        try { const v = JSON.parse(disk); theirs = jmObj(v) ? v : null; } catch (e) { theirs = jsonResolveConflicts(disk); }
        if (theirs) { merged = jsonMerge3(this.baseShared || {}, out, lcStrip(theirs), ''); pure = jmEq(merged, out); }
      }
      const text = JSON.stringify(merged, null, 2);
      if (text !== disk) await ad.write(path, text);
      this.diskText = text; this.diskPure = pure; this.baseShared = JSON.parse(JSON.stringify(out));
    } catch (e) { await this.saveData(out); }
  }
  async savePlugin() {
    const s = Object.assign({}, this.settings);
    this.inferred.forEach((k) => { s[k] = DEFAULT_SETTINGS[k]; });
    const path = this.localPath(), ad = this.app && this.app.vault && this.app.vault.adapter;
    if (!path || !ad || typeof ad.write !== 'function') { await this.saveData({ settings: s, ui: this.ui }); return; }
    const set2 = JSON.parse(JSON.stringify(s)), ui2 = JSON.parse(JSON.stringify(this.ui)), local = lcSplit(set2, ui2), text = JSON.stringify(local);
    try { if (text !== this.lastLocal) { await ad.write(path, text); this.lastLocal = text; } }
    catch (e) { await this.saveData({ settings: s, ui: this.ui }); return; } /* could not write local.json: keep everything in data.json rather than lose it */
    await this.writeShared({ settings: set2, ui: ui2 });
  }
  getKey(provider) { if (PROVIDERS[provider] && PROVIDERS[provider].keyless) return NO_KEY; try { const ss = this.app.secretStorage; return ss ? ss.getSecret(this.settings.secretIds[provider]) : null; } catch (e) { return null; } }
  calendarBasesOn() { try { const pls = this.app.plugins; return !!(pls && pls.enabledPlugins && pls.enabledPlugins.has('calendar-bases')); } catch (e) { return false; } }
  /* Opens Obsidian settings on this plugin's tab, then jumps to a section id from SETTINGS_SECTIONS. app.setting.open/openTabById are undocumented: if they are missing we say where to click. */
  openSettings(sectionId) {
    this._pendingSection = sectionId && SETTINGS_SECTIONS[sectionId] ? sectionId : null;
    try {
      const st = this.app.setting; st.open(); st.openTabById(this.manifest.id);
      if (this._pendingSection) window.setTimeout(() => { try { const t = st.activeTab; if (this._pendingSection && t && typeof t.applyPending === 'function') t.applyPending(); } catch (e) { /* the jump is a nicety */ } }, 120);
    } catch (e) { this._pendingSection = null; toast('Open Settings and choose ' + NAME() + (sectionId ? ', then look for the ' + sectionId.replace(/-/g, ' ') + ' section' : '')); }
  }
  async openBase(name) {
    const f = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.basesFolder + '/' + name));
    if (f) await this.app.workspace.getLeaf(true).openFile(f); else toast(name + ' was not found in ' + this.settings.basesFolder + '. Run "Create starter notes".');
  }
  toggleTheme() {
    try {
      const dark = activeDocument.body.classList.contains('theme-dark'), c = this.app.commands;
      const id = dark ? 'theme:use-light' : 'theme:use-dark';
      if (c.commands[id]) { c.executeCommandById(id); return; }
      this.app.vault.setConfig('theme', dark ? 'moonstone' : 'obsidian'); this.app.workspace.trigger('css-change');
    } catch (e) { toast('Could not switch the theme here. Use Settings > Appearance.'); }
  }
  async openAssistant(moduleId, opts) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_ASSISTANT)[0];
    if (!leaf) { leaf = this.app.workspace.getRightLeaf(false); if (!leaf) { toast('Could not open the sidebar here'); return; } await leaf.setViewState({ type: VIEW_ASSISTANT, active: true }); }
    this.app.workspace.revealLeaf(leaf);
    if (moduleId && leaf.view && leaf.view.setModule) await leaf.view.setModule(moduleId);
    this.assistantExtra = opts && opts.extra ? opts.extra : (opts && opts.keep ? this.assistantExtra : null);
    if (opts && opts.ask && leaf.view && leaf.view.submit) await leaf.view.submit(opts.ask);
  }
}
