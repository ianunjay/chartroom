/* ---------- the native sidebar menu and the breadcrumb bar ----------
   ChartroomNavView is an ItemView in Obsidian's left sidebar. It shows exactly what the inline rail shows, because it calls the same
   buildNav(B) with a stand-in page object: pages in their groups, the sub-tabs of each page, lenses, saved searches and the footer
   buttons. Clicking an entry moves the open Chartroom page (HubBlock.go); with no Chartroom page open, Home is opened first.
   Setting P.settings.v8sNav = 'sidebar' (default) | 'inline'. With 'sidebar' the inline rail is not built and the page uses the full
   width; with 'inline' the rail works as before. A plugin cannot set the width of Obsidian's sidebar: drag its edge. Nothing here
   writes to a note. */
const VIEW_V8S_NAV = 'hub-v8s-nav';
const V8S = { force: false, failed: false, lastRow: '', lastRowT: 0, crumbExtra: [], inline: null, redraw: 0 };
const v8sMobile = () => !!(activeDocument.body && activeDocument.body.classList.contains('is-mobile'));
const v8sSidebarOn = () => !!(typeof P !== 'undefined' && P && P.settings) && P.settings.v8sNav !== 'inline' && !V8S.failed;
const v8sViewLeaf = () => { try { return P.app.workspace.getLeavesOfType(VIEW_V8S_NAV)[0] || null; } catch (e) { return null; } };

/* A stand-in for a page block, so buildNav and e1NavDecorate can draw the menu without a page of their own. */
function v8sProxy() {
  return {
    isV8sProxy: true, containerEl: null,
    get page() { const b = blockFor(null); return b ? b.page : ''; },
    set forceArrived(v) { V8S.force = !!v; }, get forceArrived() { return V8S.force; },
    go(page, o) { return v8sGo(page, o); }, render() { v8sNavRedraw(); }
  };
}
/* Moves the open Chartroom page to `page`. With none open, opens Home first, then goes. */
async function v8sGo(page, o) {
  let B = blockFor(null);
  if (!B || !B.containerEl || !B.containerEl.isConnected) {
    B = null;
    try { await P.app.workspace.openLinkText(P.settings.folder + '/Home', '', false); } catch (e) { /* the toast below says so */ }
    for (let i = 0; i < 14 && !(B = blockFor(null)); i++) await sleep(150);
  }
  if (!B) { toast('Open your ' + NAME() + ' Home note first, then choose a page.'); return false; }
  if (V8S.force) { B.forceArrived = true; V8S.force = false; }
  B.go(page, o);
  v8sCloseDrawer();
  return true;
}
function v8sCloseDrawer() { try { if (v8sMobile() && P.app.workspace.leftSplit && P.app.workspace.leftSplit.collapse) P.app.workspace.leftSplit.collapse(); } catch (e) { /* the drawer stays open */ } }
function v8sNavRedraw() { try { P.app.workspace.getLeavesOfType(VIEW_V8S_NAV).forEach((l) => { if (l.view && l.view.draw) l.view.draw(); }); } catch (e) { /* the menu catches up on the next change */ } }
function v8sNavRedrawSoon() { window.clearTimeout(V8S.redraw); V8S.redraw = window.setTimeout(v8sNavRedraw, 80); }

class ChartroomNavView extends ItemView {
  constructor(leaf) { super(leaf); this.proxy = v8sProxy(); this.host = null; this.jumpBox = null; this.navBox = null; }
  getViewType() { return VIEW_V8S_NAV; }
  getDisplayText() { return NAME(); }
  getIcon() { return 'layout-dashboard'; }
  async onOpen() {
    this.contentEl.addClass('v8s-navview');
    this.draw();
    const ws = P.app.workspace;
    this.registerEvent(ws.on('active-leaf-change', () => v8sNavRedrawSoon()));
    this.registerEvent(ws.on('layout-change', () => v8sNavRedrawSoon()));
  }
  draw() {
    const el = this.contentEl; if (!el) return;
    if (!this.host) {
      this.host = h('div', { class: 'hub-root v8s-navhost' }); this.jumpBox = v8sJumpBox({ where: 'sidebar' }); this.navBox = h('div', { class: 'v8s-navbox' });
      this.host.append(this.jumpBox.el, this.navBox); el.empty(); el.append(this.host);
    }
    this.host.className = 'hub-root v8s-navhost hub-dens-' + (P.ui.dens === 'comfortable' ? 'comfortable' : 'compact');
    const top = el.scrollTop; let nav;
    try { nav = buildNav(this.proxy, true); } catch (e) { console.error(NAME() + ' menu error', e); nav = h('div', { class: 'hub-empty', text: 'The menu could not load.' }); }
    this.navBox.empty(); this.navBox.append(nav); applyTips(this.navBox);
    el.scrollTop = top;
  }
  async onClose() { this.host = null; this.jumpBox = null; }
}
/* Opens (and optionally shows) the sidebar view. Returns the leaf, or null when this Obsidian has no left sidebar to put it in. */
async function v8sEnsureView(reveal) {
  const ws = P.app.workspace; let leaf = v8sViewLeaf();
  if (!leaf) {
    try { leaf = ws.getLeftLeaf(false); } catch (e) { leaf = null; }
    if (!leaf) { V8S.failed = true; return null; }
    await leaf.setViewState({ type: VIEW_V8S_NAV, active: !!reveal });
  }
  if (reveal) { try { ws.revealLeaf(leaf); } catch (e) { /* already visible */ } }
  return leaf;
}
async function v8sToggleSidebar() {
  const ws = P.app.workspace, leaf = v8sViewLeaf(), ls = ws.leftSplit;
  const shown = !!(leaf && ls && !ls.collapsed && leaf.view && leaf.view.containerEl && leaf.view.containerEl.isConnected && leaf.view.containerEl.offsetParent !== null);
  if (shown && ls.collapse) { ls.collapse(); return 'closed'; }
  await v8sEnsureView(true); return 'opened';
}
/* Applies a change of the Navigation setting: opens the sidebar view, or leaves it be, then redraws every page. */
async function v8sApplyNav() {
  if (v8sSidebarOn()) { V8S.failed = false; await v8sEnsureView(!v8sMobile() && !(P.ui.v8s && P.ui.v8s.shown)); if (P.ui.v8s) { P.ui.v8s.shown = true; P.saveUi(); } }
  P.refresh();
}

/* ---------- breadcrumbs: Chartroom > page > tab > open note ----------
   Each crumb goes back to that level with B.go(page, { noBack: true }), the flag i6Go in 27-nav.js already uses so that moving UP does not
   leave a "Back to ..." chip. Other streams add deeper crumbs (a person, a workout) with v8sCrumbProvider(fn): fn(B) returns [{ label, go }]
   and the last one is the current place. */
function v8sCrumbProvider(fn) { if (typeof fn === 'function' && V8S.crumbExtra.indexOf(fn) < 0) V8S.crumbExtra.push(fn); }
function v8sPageLabel(page) { const d = PAGE_DEFS.find((x) => x[0] === page); return d ? d[1] : page.charAt(0).toUpperCase() + page.slice(1); }
function v8sCrumbItems(B) {
  const items = [], page = B.page;
  items.push({ label: NAME(), tip: 'Go to Home', go: () => B.go('home', { noBack: true }) });
  items.push({ label: v8sPageLabel(page), tip: 'Go to ' + v8sPageLabel(page), go: () => B.go(page, { noBack: true }) });
  const tabs = E1.tabs[page] || [], cur = tabs.find((t) => t[0] === P.ui.tabs[page]);
  if (cur && page !== 'home' && String(cur[1]).toLowerCase() !== v8sPageLabel(page).toLowerCase()) items.push({ label: cur[1], tip: cur[2] || '', go: () => { P.ui.tabs[page] = cur[0]; P.saveUi(); B.go(page, { noBack: true }); } });
  if (page === 'library' && P.ui.tabs.library === 'views') {
    try {
      const n = nodeNote();
      if (n) {
        const N = nodeData();
        N.trail.slice(-2).forEach((path, i, arr) => { const idx = N.trail.length - arr.length + i, m = P.store.notes().find((x) => x.path === path); if (m) items.push({ label: m.t, tip: 'Back to ' + m.t, go: () => { N.path = path; N.trail = N.trail.slice(0, idx); P.saveUi(); P.refresh(); } }); });
        items.push({ label: n.t });
      }
    } catch (e) { /* the page crumbs are enough */ }
  }
  V8S.crumbExtra.forEach((fn) => { try { (fn(B) || []).forEach((x) => items.push(x)); } catch (e) { /* a broken provider adds nothing */ } });
  return items;
}
function v8sCrumbs(B) {
  try {
    if (!B || e1Probe || P.settings.v8sCrumbs === false) return null;
    const items = v8sCrumbItems(B), bar = h('nav', { class: 'v8s-crumbs', 'aria-label': 'Where you are in ' + NAME(), 'data-tour': 'crumbs' });
    if (v8sSidebarOn() && (v8sMobile() || !v8sViewLeaf())) bar.append(h('button', { type: 'button', class: 'v8s-cr v8s-cr-menu', 'aria-label': 'Show the ' + NAME() + ' menu', 'data-tip': 'Show the ' + NAME() + ' menu in the sidebar', onclick: () => v8sEnsureView(true) }, ico('list')));
    items.forEach((it, i) => {
      if (i) bar.append(h('span', { class: 'v8s-sep', 'aria-hidden': 'true', text: '›' }));
      const last = i === items.length - 1;
      if (last || !it.go) bar.append(h('span', { class: 'v8s-cr cur', 'aria-current': last ? 'page' : null, text: it.label }));
      else bar.append(h('button', { type: 'button', class: 'v8s-cr', text: it.label, 'data-tip': it.tip || null, onclick: it.go }));
    });
    window.setTimeout(() => v8sStick(bar), 0); window.setTimeout(() => v8sStick(bar), 400);
    return bar;
  } catch (e) { console.error(NAME() + ' breadcrumbs', e); return null; }
}
/* Where the bar sticks: just under Obsidian's own view header. The offset is how far that header reaches into the scrolling area (0 when the
   header sits above it), measured from the real boxes, re-measured on scroll, resize and header size change. Falls back to 0. */
let v8sWatched = new WeakSet(); const V8S_UNWATCH = [];
/* Called when the plugin unloads: takes the resize listeners back off. */
function v8sUnwatch() { V8S_UNWATCH.splice(0).forEach((f) => { try { f(); } catch (e) { /* gone */ } }); v8sWatched = new WeakSet(); }
function v8sStick(bar) {
  try {
    if (!bar || !bar.isConnected) return;
    let sc = bar.parentElement;
    while (sc && sc !== activeDocument.body) { const o = getComputedStyle(sc).overflowY; if (o === 'auto' || o === 'scroll') break; sc = sc.parentElement; }
    const leaf = bar.closest('.workspace-leaf-content'), head = leaf && leaf.querySelector('.view-header');
    const set = () => {
      if (!bar.isConnected) return;
      /* position:sticky measures from the scroller's padding edge plus its padding-top, so that padding is taken off; the view header's overlap is added */
      let off = 0;
      if (sc && sc !== activeDocument.body) {
        const over = head ? Math.max(0, Math.round(head.getBoundingClientRect().bottom - sc.getBoundingClientRect().top)) : 0;
        off = (over > 200 ? 0 : over) - (parseFloat(getComputedStyle(sc).paddingTop) || 0);
      }
      bar.style.setProperty('--v8s-top', off + 'px');
    };
    set();
    if (sc && sc !== activeDocument.body && !v8sWatched.has(sc)) {
      v8sWatched.add(sc); let t = 0;
      const again = () => { if (t) return; t = window.requestAnimationFrame(() => { t = 0; const b = sc.querySelector('.v8s-crumbs'); if (b) v8sStick(b); }); };
      sc.addEventListener('scroll', again, { passive: true }); window.addEventListener('resize', again); V8S_UNWATCH.push(() => { sc.removeEventListener('scroll', again); window.removeEventListener('resize', again); });
      if (typeof ResizeObserver !== 'undefined' && head) new ResizeObserver(again).observe(head);
    }
  } catch (e) { /* the bar sticks at 0 */ }
}

/* ---------- shortcut hints on the menu entries ---------- */
function v8sHintNav(nav) {
  try {
    if (!nav || !nav.querySelectorAll || typeof v8sKeyText !== 'function') return;
    const add = (el, id, base) => { const k = v8sKeyText(id); if (!k || k === 'not set') return; const rule = TIPS.find((r) => r.sel === '.hub-nav a[data-page="' + (el.getAttribute('data-page') || '') + '"]'); el.setAttribute('data-tip', (base || (rule ? rule.tip : '') || el.getAttribute('aria-label') || '') + ' (' + k + ')'); };
    [['home', 'v8s-home'], ['tasks', 'v8s-tasks'], ['search', 'search']].forEach(([pg, id]) => { const a = nav.querySelector('a[data-page="' + pg + '"]'); if (a) add(a, id); });
    const foot = (label, id, base) => { const b = Array.from(nav.querySelectorAll('.foot button')).find((x) => x.getAttribute('aria-label') === label); if (b) add(b, id, base); };
    foot('Assistant chat', 'v8s-assistant', 'Open the assistant chat in the sidebar'); foot('Search', 'search', 'Search notes, inbox lines and tasks');
  } catch (e) { /* hints are cosmetic */ }
}

/* ---------- wiring ---------- */
(function v8sWrap() {
  if (typeof HubBlock === 'undefined' || HubBlock.prototype.v8sWrapped) return;
  const r1 = HubBlock.prototype.render;
  HubBlock.prototype.render = async function () { await r1.call(this); try { v8sNavRedrawSoon(); } catch (e) { /* the menu catches up later */ } };
  HubBlock.prototype.v8sWrapped = true;
})();
function v8sNavInit(pl) {
  if (!pl.settings.v8sNav) pl.settings.v8sNav = 'sidebar';
  pl.ui.v8s = Object.assign({ shown: false }, pl.ui.v8s);
  pl.registerView(VIEW_V8S_NAV, (leaf) => new ChartroomNavView(leaf));
  pl.addRibbonIcon('layout-dashboard', 'Open ' + NAME() + ' sidebar', () => v8sEnsureView(true));
  pl.addCommand({ id: 'v8s-open-sidebar', name: 'Open ' + NAME() + ' sidebar', callback: () => v8sEnsureView(true) });
  const r0 = pl.refresh; pl.refresh = () => { r0(); v8sNavRedrawSoon(); };
  pl.registerEvent(pl.app.workspace.on('active-leaf-change', () => v8sNavRedrawSoon()));
  pl.app.workspace.onLayoutReady(() => { try { if (v8sSidebarOn()) v8sApplyNavBoot(); } catch (e) { console.error(NAME() + ' sidebar', e); } });
}
/* First start with the sidebar on: make the view, and show it once on desktop. Later starts: Obsidian restores it with the layout. */
async function v8sApplyNavBoot() {
  const existing = v8sViewLeaf();
  if (existing) { P.refresh(); return; }
  const first = !(P.ui.v8s && P.ui.v8s.shown);
  await v8sEnsureView(first && !v8sMobile());
  if (P.ui.v8s) { P.ui.v8s.shown = true; P.saveUi(); }
  P.refresh();
}
