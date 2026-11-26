/* ---------- Editor and navigation (prefix e1): editor and navigation features that work in ordinary notes
   Sidebar sub-tabs registry, previous-tab (MRU) switching, extra commands, note trail, typewriter mode, backlinks card.
   Everything here is guarded: a failure in one feature never stops the plugin from loading. ---------- */
const E1_DEFAULTS = { e1Trail: true, e1TrailParents: false, e1TrailMax: 12, e1Tw: false, e1TwPos: 50, e1TwDim: 'off', e1TwDimAmt: 60, e1TwOn: 'typing', e1Bl: true, e1BlSeen: false, e1BlPos: 'below', e1BlMentions: false, e1BlOpen: false, e1BlProps: true, e1BlUnl: true, e1BlRel: true, e1BlIgnore: '' };
const E1_TABBED = ['capture', 'library', 'garden', 'review']; /* pages known to use tabPage; any page that calls tabPage is added automatically */
const VIEW_E1_BL = 'hub-e1-backlinks';
let e1Probe = false;
const E1 = { tabs: {}, mru: [], closed: [], cyc: null, cycTimer: 0, suppress: false, trails: new WeakMap(), lastPath: new WeakMap(), fromTrail: '', twRefresh: null, blTimer: 0 };

/* ----- sub-tab registry, filled by tabPage() every time a tabbed page is built (see 27-nav.js) ----- */
function e1RegTabs(key, tabs) { try { E1.tabs[key] = tabs.map((t) => [t[0], t[1], t[2] || '']); } catch (e) { /* ignore */ } }
function e1ProbePage(key, B) {
  if (B && B.page === key && E1.tabs[key]) return;
  const fn = typeof PAGE_FN !== 'undefined' ? PAGE_FN[key] : null; if (!fn) return;
  e1Probe = true;
  try { fn({ page: key, go() { /* probe only */ }, forceArrived: false }); } catch (e) { /* the real render reports errors */ } finally { e1Probe = false; }
}
/* Adds a chevron to a page entry in the side nav and, under it, the page's sub-tabs. */
function e1NavDecorate(nav, B, page) {
  try {
    if (E1_TABBED.indexOf(page) < 0 && !E1.tabs[page]) return;
    e1ProbePage(page, B);
    let tabs = E1.tabs[page]; if (!tabs || !tabs.length) return;
    /* Views has its own sidebar entry, so Library's sub-list does not repeat it. */
    if (page === 'library' && PAGE_DEFS.some((x) => x[0] === 'lenses')) tabs = tabs.filter((t) => t[0] !== 'views');
    if (!tabs.length) return;
    const A = P.ui.e1.navOpen, a = nav.lastChild; if (!a) return;
    const open = A[page] !== undefined ? !!A[page] : (B.page === page && !(page === 'library' && P.ui.tabs.library === 'views' && PAGE_DEFS.some((x) => x[0] === 'lenses')));
    const subs = h('div', { class: 'hub-e1-subs' + (open ? '' : ' hub-hide'), role: 'group', 'aria-label': (a.textContent || page) + ' tabs' });
    if (page === 'library' && typeof d1PinnedViews === 'function') { try { d1PinnedViews().forEach((pv) => subs.append(h('a', { class: 'hub-e1-sub', 'data-tip': 'Saved view: ' + pv.name, onclick: () => { d1LoadView(pv); B.forceArrived = true; B.go('library'); } }, '★ ' + pv.name))); } catch (e) { /* pinned views are optional */ } }
    tabs.forEach(([v, l, tip]) => subs.append(h('a', { class: 'hub-e1-sub' + (B.page === page && P.ui.tabs[page] === v ? ' on' : ''), 'data-tip': tip || null, onclick: () => { P.ui.tabs[page] = v; P.saveUi(); B.forceArrived = true; B.go(page); } }, l)));
    const chev = h('span', { class: 'hub-e1-chev' + (open ? ' open' : ''), role: 'button', tabindex: '0', 'aria-label': 'Show or hide the tabs of this page', 'aria-expanded': String(open), 'data-tip': 'Show or hide the tabs inside this page', onclick: (e) => { e.stopPropagation(); const o = subs.classList.contains('hub-hide'); subs.classList.toggle('hub-hide', !o); chev.classList.toggle('open', o); chev.setAttribute('aria-expanded', String(o)); A[page] = o; P.saveUi(); } }, ico('chev'));
    a.append(chev); nav.append(subs);
  } catch (e) { /* the side nav still works without sub-tabs */ }
}

/* ----- helpers ----- */
const e1Settings = () => P.settings;
function e1MainLeaves() {
  const ws = P.app.workspace, out = [];
  if (!ws.iterateAllLeaves) return out;
  ws.iterateAllLeaves((l) => { try { const r = l.getRoot(); if (r !== ws.leftSplit && r !== ws.rightSplit) out.push(l); } catch (e) { /* skip */ } });
  return out;
}
function e1LeafPath(l) { try { return (l.view && l.view.file && l.view.file.path) || ''; } catch (e) { return ''; } }
function e1Hotkey(ids) {
  const hm = P.app.hotkeyManager, mac = Platform.isMacOS, nm = { Mod: mac ? 'Cmd' : 'Ctrl', Ctrl: 'Ctrl', Meta: mac ? 'Cmd' : 'Win', Shift: 'Shift', Alt: mac ? 'Option' : 'Alt' };
  let list = null; try { list = hm.getHotkeys(ids) || hm.getDefaultHotkeys(ids); } catch (e) { /* fall through */ }
  if (!list || !list.length) return 'not set';
  return list.map((k) => (k.modifiers || []).map((m) => nm[m] || m).concat([String(k.key).length === 1 ? String(k.key).toUpperCase() : k.key]).join('+')).join(' or ');
}
function e1OpenHotkeys() {
  try {
    const s = P.app.setting; s.open(); s.openTabById('hotkeys');
    const t = s.activeTab; if (t && t.searchComponent) { t.searchComponent.setValue(NAME()); if (t.searchComponent.onChanged) t.searchComponent.onChanged(); }
  } catch (e) { toast('Open Settings, then Hotkeys, and search for ' + NAME()); }
}

/* ----- previous tab (most recently used order) ----- */
function e1Prune() {
  const live = e1MainLeaves();
  E1.mru.forEach((l) => { if (live.indexOf(l) < 0) { const p = E1.lastPath.get(l); if (p) { E1.closed = E1.closed.filter((x) => x !== p); E1.closed.push(p); if (E1.closed.length > 20) E1.closed.shift(); } } });
  E1.mru = E1.mru.filter((l) => live.indexOf(l) >= 0);
  live.forEach((l) => { if (E1.mru.indexOf(l) < 0) E1.mru.push(l); });
  live.forEach((l) => { const p = e1LeafPath(l); if (p) E1.lastPath.set(l, p); });
}
function e1Touch(leaf) {
  if (E1.suppress || !leaf) return;
  if (e1MainLeaves().indexOf(leaf) < 0) return;
  E1.mru = E1.mru.filter((l) => l !== leaf); E1.mru.unshift(leaf);
}
function e1PrevTab() {
  /* A true toggle: always go to the tab you were on before this one, and make it the newest at once, so the next press comes back. */
  e1Prune();
  if (E1.mru.length < 2) { toast('There is no other open tab'); return; }
  const cur = P.app.workspace.getMostRecentLeaf(), ci = E1.mru.indexOf(cur), leaf = E1.mru[ci === 0 ? 1 : 0] || E1.mru[1];
  try { P.app.workspace.setActiveLeaf(leaf, { focus: true }); } catch (e) { /* leaf may have closed */ }
  E1.mru = E1.mru.filter((l) => l !== leaf); E1.mru.unshift(leaf);
}
async function e1ReopenClosed() {
  e1Prune(); const open = new Set(e1MainLeaves().map(e1LeafPath));
  while (E1.closed.length) {
    const p = E1.closed.pop(), f = P.app.vault.getAbstractFileByPath(p);
    if (f && !open.has(p)) { await P.app.workspace.getLeaf('tab').openFile(f); return; }
  }
  toast('No recently closed tab to reopen');
}
async function e1JumpEdited(dir) {
  const files = P.app.vault.getMarkdownFiles().slice().sort((a, b) => b.stat.mtime - a.stat.mtime).slice(0, 60);
  if (!files.length) return;
  const cur = P.app.workspace.getActiveFile(), i = cur ? files.findIndex((f) => f.path === cur.path) : -1;
  const j = i < 0 ? 0 : Math.min(files.length - 1, Math.max(0, i + dir));
  if (j === i) { toast(dir > 0 ? 'This is the oldest of the recently edited notes' : 'This is the most recently edited note'); return; }
  await P.app.workspace.getLeaf(false).openFile(files[j]);
  toast(files[j].basename + ' · ' + (j + 1) + ' of ' + files.length + ' recently edited');
}
function e1OpenToday() {
  try { const c = P.app.commands; if (c.commands['daily-notes']) { c.executeCommandById('daily-notes'); return; } } catch (e) { /* fall through */ }
  toast('Turn on the Daily notes core plugin to use this');
}

/* ----- note trail (breadcrumb of the notes you followed in this tab) ----- */
const e1Base = (p) => String(p).replace(/^.*\//, '').replace(/\.md$/, '');
function e1Vals(v) { return (Array.isArray(v) ? v : v == null ? [] : [v]).map((x) => String(x).replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()).filter(Boolean); }
function e1TrailSync(leaf) {
  const view = leaf.view; if (!(view instanceof MarkdownView) || !view.file) return;
  const S = e1Settings(), p = view.file.path;
  let tr = E1.trails.get(leaf); if (!tr) { tr = { list: [], cur: -1 }; E1.trails.set(leaf, tr); }
  /* a note that was moved or renamed leaves its old path in the trail: drop paths that no longer exist, and any other entry with the same title as this note, so one note never shows twice */
  if (tr.list.length) { const keep = [], cp = tr.list[tr.cur]; let nc = -1; tr.list.forEach((q, i) => { const stale = q !== p && (!P.app.vault.getAbstractFileByPath(q) || e1Base(q) === e1Base(p)); if (stale && i !== 0) return; if (stale && i === 0 && tr.list.length > 1) return; if (keep.indexOf(q) >= 0) return; keep.push(q); if (q === cp) nc = keep.length - 1; }); tr.list = keep; tr.cur = nc < 0 ? Math.min(tr.cur, keep.length - 1) : nc; }
  if (tr.list[tr.cur] !== p) {
    const idx = tr.list.indexOf(p);
    if (E1.fromTrail === p && idx >= 0) { tr.cur = idx; E1.fromTrail = ''; } /* a pill click: keep the notes after it, so you can go back and forward */
    else if (idx >= 0) { tr.list = tr.list.slice(0, idx + 1); tr.cur = idx; } /* followed a link or search back to a note already in the trail: cut everything after it, like browser history */
    else { tr.list = tr.list.slice(0, tr.cur + 1); tr.list.push(p); tr.cur = tr.list.length - 1; const max = Math.max(3, S.e1TrailMax || 12); while (tr.list.length > max) { tr.list.splice(1, 1); tr.cur--; } } /* the origin (first note) stays pinned; the oldest note after it drops out */
  }
  e1TrailDraw(leaf, tr);
}
const E1_TRAIL_SHOW = 6;
function e1TrailClear(leaf, tr) { const p = leaf.view && leaf.view.file ? leaf.view.file.path : tr.list[tr.cur]; tr.list = p ? [p] : []; tr.cur = p ? 0 : -1; E1.fromTrail = ''; e1TrailDraw(leaf, tr); toast('Trail cleared. Your notes were not changed'); }
function e1TrailDraw(leaf, tr) {
  const view = leaf.view, S = e1Settings(), host = view.containerEl;
  const old = host.querySelector(':scope > .hub-e1-trail'); if (old) old.remove();
  if (!S.e1Trail) return;
  const cache = P.app.metadataCache.getFileCache(view.file), fm = (cache && cache.frontmatter) || {};
  const proj = e1Vals(fm.project), cats = e1Vals(fm.categories || fm.category);
  const showTrail = new Set(tr.list.map(e1Base)).size >= 2, showParents = S.e1TrailParents && (proj.length || cats.length);
  if (!showTrail && !showParents) return;
  const wrap = h('div', { class: 'hub-e1-trail', role: 'navigation', 'aria-label': 'Notes you followed in this tab' });
  const goTo = (p) => { const f = P.app.vault.getAbstractFileByPath(p); if (!f) { toast('That note no longer exists'); return; } E1.fromTrail = p; leaf.openFile(f); };
  const menuAt = (e, extra) => { const m = new obsidian.Menu(); if (extra) extra(m); m.addItem((it) => it.setTitle('Clear trail').setIcon('x').onClick(() => e1TrailClear(leaf, tr))); if (e.clientX != null) m.showAtPosition({ x: e.clientX, y: e.clientY }); else m.showAtMouseEvent(e); };
  /* right-click anywhere on a pill, or press and hold on a phone, opens the menu */
  const holdMenu = (el, extra) => {
    let t = 0, sx = 0, sy = 0, held = false;
    const stop = () => { if (t) { window.clearTimeout(t); t = 0; } };
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); menuAt(e, extra); });
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; held = false; sx = e.clientX; sy = e.clientY; stop(); t = window.setTimeout(() => { t = 0; held = true; menuAt({ clientX: sx, clientY: sy }, extra); }, 550); });
    el.addEventListener('pointermove', (e) => { if (t && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => el.addEventListener(n, stop));
    el.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  };
  /* One quiet line of plain text: the notes you came through, then (optionally) this note's project and categories. No boxes. The current note is not repeated: its title is right below. */
  const row = h('div', { class: 'hub-e1-row hub-e1b', 'data-tip': 'The notes you came through in this tab, oldest first. Click one to go back to it. Right-click or press and hold for Clear trail. Turn this off in ' + NAME() + ' settings.' });
  const curBase = e1Base(tr.list[tr.cur] || ''), seen = new Set([curBase]), items = [];
  if (showTrail) tr.list.forEach((p, i) => { const b = e1Base(p); if (i === tr.cur || seen.has(b)) return; seen.add(b); items.push({ p, b, fwd: i > tr.cur }); });
  const keep = activeDocument.body.classList.contains('is-mobile') ? 2 : 4, hidden = items.length > keep ? items.slice(0, items.length - keep) : [], shown = items.slice(hidden.length);
  const sep = () => h('span', { class: 'hub-e1-sep', 'aria-hidden': 'true', text: '›' });
  if (hidden.length) {
    const gap = h('button', { type: 'button', class: 'hub-e1-ln hub-e1-gap', text: '…', 'aria-label': hidden.length + ' earlier notes in the trail', 'data-tip': hidden.length + ' earlier notes. Click to see them',
      onclick: (e) => { const m = new obsidian.Menu(); hidden.forEach((x) => m.addItem((it) => it.setTitle(x.b).setIcon('file-text').onClick(() => goTo(x.p)))); m.showAtMouseEvent(e); } });
    holdMenu(gap); row.append(gap, sep());
  }
  shown.forEach((x, k) => {
    const ln = h('button', { type: 'button', class: 'hub-e1-ln' + (x.fwd ? ' fwd' : ''), text: x.b, 'data-tip': (x.fwd ? 'Go forward to ' : 'Go back to ') + x.b, onclick: () => goTo(x.p) });
    holdMenu(ln); row.append(ln); if (k < shown.length - 1) row.append(sep());
  });
  if (showParents) {
    if (items.length) row.append(h('span', { class: 'hub-e1-dot', 'aria-hidden': 'true', text: '·' }));
    proj.forEach((v) => row.append(h('span', { class: 'hub-e1-lab', text: 'Project' }), h('button', { type: 'button', class: 'hub-e1-ln hub-e1-par', text: v, onclick: () => P.app.workspace.openLinkText(v, view.file.path, false) })));
    cats.forEach((v) => row.append(h('span', { class: 'hub-e1-lab', text: 'Category' }), h('button', { type: 'button', class: 'hub-e1-ln hub-e1-par', text: v, onclick: () => openSearch('cat:' + quoteVal(v) + ' ') })));
  }
  if (showTrail) row.append(h('button', { type: 'button', class: 'hub-e1-more', text: '× Clear', 'aria-label': 'Clear trail', 'data-tip': 'Clear the trail and stay on this note. Your notes are not changed', onclick: () => e1TrailClear(leaf, tr) }));
  wrap.append(row);
  const vc = host.querySelector(':scope > .view-content');
  if (vc) host.insertBefore(wrap, vc); else host.append(wrap);
}
function e1TrailAll() { e1MainLeaves().forEach((l) => { try { e1TrailSync(l); } catch (e) { /* one tab failing must not stop the rest */ } }); }

/* ----- typewriter mode (CodeMirror 6 extension) ----- */
function e1TwApplyBody() {
  const S = e1Settings(), on = !!S.e1Tw, b = activeDocument.body;
  b.classList.toggle('hub-e1-tw', on);
  if (b.setCssProps) b.setCssProps({ '--hub-e1-dim': String(Math.max(0.05, 1 - (S.e1TwDimAmt || 60) / 100)), '--hub-e1-twtop': (S.e1TwPos || 50) + 'vh', '--hub-e1-twbot': (100 - (S.e1TwPos || 50)) + 'vh' });
}
function e1TwRefresh() {
  e1TwApplyBody();
  try { P.app.workspace.iterateAllLeaves((l) => { const cm = l.view && l.view.editor && l.view.editor.cm; if (cm && E1.twRefresh) cm.dispatch({ effects: [E1.twRefresh.of(null)] }); }); } catch (e) { /* editor not ready */ }
}
function e1TwExtension() {
  let V, St;
  try { V = require('@codemirror/view'); St = require('@codemirror/state'); } catch (e) { return null; }
  const { ViewPlugin, Decoration } = V, { RangeSetBuilder, StateEffect } = St;
  E1.twRefresh = StateEffect.define();
  const dimLine = Decoration.line({ class: 'hub-e1-dim' });
  const build = (view) => {
    const S = e1Settings(); if (!S.e1Tw || S.e1TwDim === 'off') return Decoration.none;
    const doc = view.state.doc, al = doc.lineAt(view.state.selection.main.head);
    let a = al.number, b = al.number;
    if (S.e1TwDim === 'paragraph' && al.text.trim()) { while (a > 1 && doc.line(a - 1).text.trim()) a--; while (b < doc.lines && doc.line(b + 1).text.trim()) b++; }
    const bl = new RangeSetBuilder(); let last = -1;
    for (const r of view.visibleRanges) { let pos = r.from; while (pos <= r.to) { const ln = doc.lineAt(pos); if (ln.from > last) { if (ln.number < a || ln.number > b) bl.add(ln.from, ln.from, dimLine); last = ln.from; } pos = ln.to + 1; } }
    return bl.finish();
  };
  return ViewPlugin.fromClass(class {
    constructor(view) { this.decorations = build(view); }
    update(u) {
      try {
        const S = e1Settings();
        if (!S.e1Tw) { if (this.decorations !== Decoration.none) this.decorations = Decoration.none; return; }
        const forced = u.transactions.some((t) => t.effects.some((e) => e.is(E1.twRefresh)));
        if (u.docChanged || u.selectionSet || u.viewportChanged || forced) this.decorations = build(u.view);
        const typed = u.docChanged && u.transactions.some((t) => t.isUserEvent('input') || t.isUserEvent('delete'));
        const sel = S.e1TwOn === 'both' && u.selectionSet && !u.docChanged && u.transactions.some((t) => t.isUserEvent('select'));
        if ((typed || sel) && u.view.hasFocus) {
          u.view.requestMeasure({
            read: (view) => { const c = view.coordsAtPos(view.state.selection.main.head); return c ? { c, r: view.scrollDOM.getBoundingClientRect() } : null; },
            write: (m, view) => { if (!m) return; const d = (m.c.top + m.c.bottom) / 2 - (m.r.top + m.r.height * ((e1Settings().e1TwPos || 50) / 100)); if (Math.abs(d) > 2) view.scrollDOM.scrollTop += d; }
          });
        }
      } catch (e) { /* never break typing */ }
    }
  }, { decorations: (v) => v.decorations });
}

/* ----- backlinks card: see 58-e1-backlinks.js ----- */
class E1BacklinksView extends ItemView {
  getViewType() { return VIEW_E1_BL; }
  getDisplayText() { return 'Backlinks card'; }
  getIcon() { return 'links-coming-in'; }
  async onOpen() { this.draw(); }
  draw() {
    const el = this.contentEl; el.empty(); el.addClass('hub-e1-side');
    const f = P.app.workspace.getActiveFile();
    if (!f) { el.append(h('div', { class: 'hub-muted hub-small', text: 'Open a note to see what links to it.' })); return; }
    const host = h('div', { class: 'hub-bl' }); host._side = true; el.append(h('div', { class: 'hub-e1-sidet', text: f.basename }), host); e1BlFill(host, f, true);
  }
}
function e1BlRefresh() {
  window.clearTimeout(E1.blTimer);
  E1.blTimer = window.setTimeout(() => { try { e1BlMount(); P.app.workspace.getLeavesOfType(VIEW_E1_BL).forEach((l) => l.view && l.view.draw && l.view.draw()); } catch (e) { /* ignore */ } }, 400);
}
async function e1OpenBlSidebar() {
  const ws = P.app.workspace; let leaf = ws.getLeavesOfType(VIEW_E1_BL)[0];
  if (!leaf) { leaf = ws.getRightLeaf(false); if (!leaf) return; await leaf.setViewState({ type: VIEW_E1_BL, active: true }); }
  ws.revealLeaf(leaf);
}
/* Called when a setting changes. */
function e1Apply() { e1TwRefresh(); e1TrailAll(); e1BlRefresh(); if (e1Settings().e1Bl && e1Settings().e1BlPos === 'sidebar') e1OpenBlSidebar(); }

/* ----- settings section (added to the end of the Customize tab) ----- */
function e1SettingsSection(tab) {
  const pl = P, S = pl.settings, U = pl.ui, el = tab.containerEl, title = 'Navigation and editor';
  const wrap = h('div', { class: 'hub-sg', 'data-level': 'more' }), bd = h('div', { class: 'hub-sgb' });
  const open = U.setOpen[title] !== undefined ? U.setOpen[title] : false;
  const hd = h('button', { class: 'hub-sgh', 'aria-expanded': String(open), onclick: () => { const o = !wrap.classList.contains('open'); wrap.classList.toggle('open', o); hd.setAttribute('aria-expanded', String(o)); U.setOpen[title] = o; pl.saveUi(); } }, ico('chev', 'ch'), h('span', { class: 'hub-as-gi' }, ico(setGroupIcon(title))), h('span', { class: 't', text: title }), h('span', { class: 'd', text: 'Shortcuts, note trail, typewriter mode, backlinks card' }));
  wrap.classList.toggle('open', open); wrap.classList.toggle('hidetab', U.setTab !== 'more');
  add(wrap, [hd, bd]); el.append(wrap);
  const save = async () => { await pl.savePlugin(); e1Apply(); };
  const tg = (name, desc, key) => new Setting(bd).setName(name).setDesc(desc).addToggle((t) => t.setValue(!!S[key]).onChange(async (v) => { S[key] = v; await save(); }));
  const dd = (name, desc, key, opts) => new Setting(bd).setName(name).setDesc(desc).addDropdown((d) => { Object.keys(opts).forEach((k) => d.addOption(k, opts[k])); d.setValue(String(S[key])).onChange(async (v) => { S[key] = typeof E1_DEFAULTS[key] === 'number' ? Number(v) : v; await save(); }); });
  const sl = (name, desc, key, min, max, step) => new Setting(bd).setName(name).setDesc(desc).addSlider((s) => s.setLimits(min, max, step).setValue(S[key]).setDynamicTooltip().onChange(async (v) => { S[key] = v; await save(); }));
  new Setting(bd).setName('Shortcuts').setHeading();
  new Setting(bd).setName('Search shortcut').setDesc('Chartroom search currently opens with ' + e1Hotkey('hub:search') + '. Chartroom does not set a default key. To set one, open Settings, then Hotkeys, and search for Chartroom.').addButton((b) => b.setButtonText('Open hotkeys').onClick(() => e1OpenHotkeys()));
  const list = h('div', { class: 'setting-item-description hub-e1-keys' });
  E1_CMDS.forEach((c) => list.append(h('div', { class: 'hub-e1-key' }, h('span', { text: c.name }), h('kbd', { text: e1Hotkey('hub:' + c.id) }))));
  bd.append(h('p', { class: 'setting-item-description', text: 'Every command below can be rebound in Settings, then Hotkeys. Search for Chartroom, click the plus next to a command and press your keys. Ctrl always means the Control key, also on a Mac.' }), list);
  new Setting(bd).setName('Note trail').setHeading();
  tg('Show the trail above notes', 'When you follow a link, the notes you came through appear above the note as clickable chips, per tab.', 'e1Trail');
  tg('Show project and category row', 'A second row with the note\'s project and categories, read from its properties.', 'e1TrailParents');
  sl('Longest trail', 'Older notes drop off after this many. Long trails fold their middle into a dots button.', 'e1TrailMax', 4, 30, 1);
  new Setting(bd).setName('Typewriter mode').setHeading();
  tg('Typewriter scrolling', 'Keeps the line you are typing at one fixed height as the page scrolls under it. Also available as a command with no shortcut.', 'e1Tw');
  sl('Line position', 'Where the line stays, as a percentage of the editor height: 0 is the top, 50 the middle.', 'e1TwPos', 15, 85, 5);
  dd('Keep centered', 'Only while you type, or also when you click or move the cursor.', 'e1TwOn', { typing: 'Only while typing', both: 'Typing and cursor moves' });
  dd('Dim other text', 'Fade everything except the current line or paragraph.', 'e1TwDim', { off: 'Off', line: 'Current line stays bright', paragraph: 'Current paragraph stays bright' });
  sl('Dim strength', 'How strongly the other text fades.', 'e1TwDimAmt', 10, 90, 5);
}
/* Backlinks get a group of their own so the switch is easy to find. */
function e1BlSettingsSection(tab) {
  const pl = P, S = pl.settings, U = pl.ui, el = tab.containerEl, title = 'Backlinks';
  const wrap = h('div', { class: 'hub-sg', 'data-level': 'more' }), bd = h('div', { class: 'hub-sgb' });
  const open = U.setOpen[title] !== undefined ? U.setOpen[title] : true;
  const hd = h('button', { class: 'hub-sgh', 'aria-expanded': String(open), onclick: () => { const o = !wrap.classList.contains('open'); wrap.classList.toggle('open', o); hd.setAttribute('aria-expanded', String(o)); U.setOpen[title] = o; pl.saveUi(); } }, ico('chev', 'ch'), h('span', { class: 'hub-as-gi' }, ico('link')), h('span', { class: 't', text: title }), h('span', { class: 'd', text: 'A cleaner card of the notes that link to the one you are reading' }));
  wrap.classList.toggle('open', open); wrap.classList.toggle('hidetab', U.setTab !== 'more');
  add(wrap, [hd, bd]); el.append(wrap);
  const save = async () => { await pl.savePlugin(); e1Apply(); };
  bd.append(h('p', { class: 'setting-item-description', text: 'Shows what links to the note you are reading, split by kind: sentences that mention it, links from properties (collapsed), and plain-text mentions on request. Works in Reading view and Live Preview, and never edits a note. Command: Toggle Chartroom backlinks card.' }));
  new Setting(bd).setName('Show the backlinks card').setDesc('On by default. Turn it off if you prefer Obsidian\'s own backlinks pane.').addToggle((t) => t.setValue(!!S.e1Bl).onChange(async (v) => { S.e1Bl = v; await save(); }));
  new Setting(bd).setName('Where it appears').setDesc('Below the note, or in its own sidebar panel.').addDropdown((d) => { d.addOption('below', 'Below the note'); d.addOption('sidebar', 'Sidebar panel'); d.setValue(String(S.e1BlPos)).onChange(async (v) => { S.e1BlPos = v; await save(); }); });
  new Setting(bd).setName('Start expanded').setDesc('Off: only a one-line summary shows under each note. Opening or closing it by hand is remembered.').addToggle((t) => t.setValue(!!S.e1BlOpen).onChange(async (v) => { S.e1BlOpen = v; delete U.e1.blOpen; pl.saveUi(); await save(); }));
  new Setting(bd).setName('Show links from properties').setDesc('Notes that link here through categories, type, topics, project and the like. Collapsed and grouped by property.').addToggle((t) => t.setValue(S.e1BlProps !== false).onChange(async (v) => { S.e1BlProps = v; await save(); }));
  new Setting(bd).setName('Offer unlinked mentions').setDesc('A button to find notes that write this title without linking it. Searches only when you press it.').addToggle((t) => t.setValue(S.e1BlUnl !== false).onChange(async (v) => { S.e1BlUnl = v; await save(); }));
  new Setting(bd).setName('Show related notes').setDesc('Up to five notes that share two or more topics, projects, people, organisations or places with this note but do not link to it.').addToggle((t) => t.setValue(S.e1BlRel !== false).onChange(async (v) => { S.e1BlRel = v; await save(); }));
  new Setting(bd).setName('Ignore folders').setDesc('Notes in these folders never count as backlinks. Comma separated. The Chartroom folder, Inbox and Ready are always ignored.').addText((t) => t.setPlaceholder('Templates, Archive').setValue(String(S.e1BlIgnore || '')).onChange(async (v) => { S.e1BlIgnore = v; await save(); }));
}

/* ----- commands and start-up ----- */
const E1_CMDS = [
  { id: 'e1-prev-tab', name: 'Switch to the previous tab', callback: () => e1PrevTab() },
  { id: 'e1-reopen', name: 'Reopen the last closed tab', callback: () => e1ReopenClosed() },
  { id: 'e1-edited-older', name: 'Open the next less recently edited note', callback: () => e1JumpEdited(1) },
  { id: 'e1-edited-newer', name: 'Open the next more recently edited note', callback: () => e1JumpEdited(-1) },
  { id: 'e1-trail', name: 'Show or hide the note trail', callback: async () => { P.settings.e1Trail = !P.settings.e1Trail; await P.savePlugin(); e1Apply(); } },
  { id: 'e1-today', name: 'Open today\'s note', callback: () => e1OpenToday() },
  { id: 'e1-typewriter', name: 'Toggle typewriter mode', callback: async () => { P.settings.e1Tw = !P.settings.e1Tw; await P.savePlugin(); e1Apply(); toast('Typewriter mode ' + (P.settings.e1Tw ? 'on' : 'off')); } },
  { id: 'e1-bl-toggle', name: 'Toggle Chartroom backlinks card', callback: async () => { P.settings.e1Bl = !P.settings.e1Bl; await P.savePlugin(); e1Apply(); toast('Backlinks card ' + (P.settings.e1Bl ? 'on' : 'off')); } },
  { id: 'e1-backlinks', name: 'Open the backlinks card panel', callback: () => e1OpenBlSidebar() },
  { id: 'e1-settings', name: 'Open Chartroom settings', callback: () => P.openSettings() }
];
/* One-time notice: older installs saved the card as off, so the first run after this version turns it on and says so. */
function e1BlHint() {
  const S = P.settings; if (S.e1BlSeen) return;
  S.e1BlSeen = true; S.e1Bl = true; P.savePlugin();
  window.setTimeout(() => { try { toast('New: a cleaner backlinks card now sits under notes that have backlinks. Switch it off in Settings, Backlinks.', null, { label: 'Settings', run: () => P.openSettings('backlinks') }); } catch (e) { /* hint only */ } }, 2500);
}
function e1Init(pl) {
  for (const k in E1_DEFAULTS) if (pl.settings[k] === undefined) pl.settings[k] = E1_DEFAULTS[k];
  pl.ui.e1 = Object.assign({ navOpen: {}, blMentions: false }, pl.ui.e1); if (!pl.ui.e1.navOpen) pl.ui.e1.navOpen = {};
  E1_CMDS.forEach((c) => pl.addCommand(c));
  pl.addRibbonIcon('settings', NAME() + ' settings', () => pl.openSettings());
  pl.registerView(VIEW_E1_BL, (leaf) => new E1BacklinksView(leaf));
  const ext = e1TwExtension(); if (ext) pl.registerEditorExtension(ext);
  e1TwApplyBody();
  const ws = pl.app.workspace;
  pl.registerEvent(ws.on('active-leaf-change', (leaf) => { e1Touch(leaf); e1TrailAll(); e1BlRefresh(); }));
  pl.registerEvent(ws.on('file-open', () => { e1Prune(); e1TrailAll(); e1BlRefresh(); }));
  pl.registerEvent(ws.on('layout-change', () => { e1Prune(); e1TrailAll(); e1BlRefresh(); }));
  pl.registerEvent(pl.app.metadataCache.on('resolved', () => { BL.gen++; e1BlRefresh(); })); /* a link added in ANOTHER note changes this note's backlinks */
  pl.registerEvent(pl.app.metadataCache.on('changed', (f) => { const a = ws.getActiveFile(); if (a && f && f.path === a.path) e1BlRefresh(); }));
  ws.onLayoutReady(() => { try { e1BlHint(); e1Prune(); const m = ws.getMostRecentLeaf && ws.getMostRecentLeaf(); if (m) e1Touch(m); e1TrailAll(); e1BlRefresh(); } catch (e) { /* later events will catch up */ } });
}
(function e1PatchSettings() {
  try { const orig = HubSettingTab.prototype.display; HubSettingTab.prototype.display = function () { orig.call(this); try { e1SettingsSection(this); e1BlSettingsSection(this); } catch (e) { console.error('e1 settings', e); } }; } catch (e) { /* settings tab is optional */ }
})();
