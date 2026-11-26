/* ---------- tabbed pages ----------
   Ten pages instead of fourteen, with nothing removed. Library holds the board, views, calendar and work; Garden holds revisit,
   links and quotes; Review holds the week, stats and the guided review. The old page ids still work as aliases,
   so existing page notes and every B.go('board') keep landing in the right tab. */
const PAGE_ALIAS = {
  board: ['library', 'board'], lenses: ['library', 'views'], calendar: ['library', 'calendar'], work: ['library', 'work'],
  maturity: ['garden', 'revisit'], /* the Maturity tab is gone; old links open Old notes */
  weave: ['garden', 'links'], links: ['garden', 'links'], /* the tab was called Links; both names still open Weave */ revisit: ['garden', 'revisit'], cards: ['garden', 'revisit'], today: ['garden', 'revisit'], /* v8: the Garden Today tab and the recall cards are gone; old links (garden/today, cards) land on Old notes */
  stats: ['review', 'stats'], reviewweek: ['review', 'week'], guided: ['review', 'guided'],
  months: ['library', 'calendar'], brag: ['library', 'work'], /* Month by month and the Brag sheet live on the Calendar and Work tabs */
  log: ['capture', 'log'], quotes: ['garden', 'quotes'],
  routines: ['life', 'habits'], habits: ['life', 'habits'], upkeep: ['life', 'upkeep'] /* lp: the Routines page became Life; its old names open the Habits tab */
};
/* Turns a page name into a real page and, for an alias, selects its tab. */
function resolvePage(name) {
  const a = PAGE_ALIAS[name];
  if (a) { P.ui.tabs[a[0]] = a[1]; if (name === 'months') P.ui.calView = 'months'; else if (name === 'calendar') P.ui.calView = 'cal'; return a[0]; }
  return PAGE_FN[name] ? name : 'home';
}
function onPage(B, name) { const a = PAGE_ALIAS[name]; return a ? B.page === a[0] && P.ui.tabs[a[0]] === a[1] : B.page === name; }
/* A tab bar above the body of one page. The body keeps its own actions; only its big title is hidden. */
const TAB_SUB = {
  'garden.revisit': 'Old notes, brought back a few a day so good ideas do not get lost', 'garden.links': 'Weave: notes that mention each other by name without a link, so you can connect them', 'garden.quotes': 'Lines you saved from your notes, with the author and a link back',
  'library.board': 'Your notes as columns by status. Drag a card to change its status', 'library.views': 'The same notes as a table, cards or a list, filtered and sorted by any property', 'library.calendar': 'Your notes, deadlines and finished tasks, by day', 'library.work': 'Your work folder in one place',
  'review.week': 'What you finished, made and worked on in the last seven days', 'review.guided': 'A short weekly review that ends with one new note', 'review.stats': 'Habits, goals and charts about your notes',
  'capture.capture': 'Write it down now, sort it later. Inbox lines wait under Needs sorting', 'capture.log': 'Log one thing properly, such as a film or a meal, and save it as a new note'
};
function tabPage(B, key, tabs, fns, fallback) {
  e1RegTabs(key, tabs); if (e1Probe) return h('div');
  const T = P.ui.tabs;
  if (!tabs.some((t) => t[0] === T[key])) T[key] = fallback;
  const bar = h('div', { class: 'hub-tabbar', role: 'tablist', 'data-tour': 'tabs-' + key }, tabs.map(([v, l, tip, n]) => h('button', { class: 'hub-tab' + (v === T[key] ? ' on' : ''), role: 'tab', 'aria-selected': String(v === T[key]), 'data-tip': tip || null, onclick: () => { if (v !== T[key]) { T[key] = v; B.forceArrived = true; P.saveUi(); P.refresh(); } } }, l, n ? h('em', { text: n }) : null)));
  if (key === 'life') { bar.append(h('button', { type: 'button', class: 'hub-lp-edtabs', 'aria-label': 'Show or hide Life tabs', 'data-tip': 'Show or hide Life tabs, such as Food or Money', onclick: () => P.openSettings('life') }, ico('sliders'))); lpFitTabs(bar); }
  const HEAD = { capture: ['Capture', 'Write a thought down now, sort it later. Or log something properly'], library: ['Library', 'Your notes, shown as a board, views, a calendar and a work page'], garden: ['Garden', 'Old notes and ideas, brought back a few at a time'], review: ['Review', 'Look back at your week, then decide what comes next'], life: ['Life', 'Habits and upkeep, and everything you log: gym, weight, reminders, lists, where things are'] }[key];
  /* A plainer line for the open tab, where the tab name alone is jargon. */
  const sub = TAB_SUB[key + '.' + T[key]] || (HEAD && HEAD[1]);
  return h('div', { class: 'hub-page hub-tabpage' }, HEAD ? h('div', { class: 'hub-tabhead' }, h('h1', { class: 'hub-title', text: HEAD[0] }), h('span', { class: 'hub-muted hub-small hub-nc-sub', text: sub })) : null, bar, h('div', { class: 'hub-subpage' }, fns[T[key]](B)));
}
function pageLibrary(B) {
  const hasWork = !!(P.settings.workFolder || '').trim();
  v8pLibApply(P.ui.tabs.library || 'board'); /* v8 P: the Objects browser's category/type choice is applied to the tab that opens (75-p-library.js) */
  const pg = tabPage(B, 'library', [['board', 'Board', 'Your notes as columns. Drag a card to change its status'], ['views', 'Views', 'Table, cards or list over any set of notes, filtered and sorted by any property'], ['calendar', 'Calendar', 'Notes, deadlines and finished tasks by day']].concat(hasWork ? [['work', 'Work', 'Your work folder as a cockpit']] : []),
    { board: (B) => { closeNodeState(); return pageBoard(B); }, views: (B) => (nodeNote() ? pageNode(B) : pageLenses(B)), calendar: (B) => { closeNodeState(); return pageCalendarTab(B); }, work: (B) => { closeNodeState(); return pageWork(B); } }, 'board');
  const bar = pg.querySelector && pg.querySelector(':scope > .hub-tabbar'), tabNow = P.ui.tabs.library;
  if (bar && tabNow !== 'work' && !(tabNow === 'views' && nodeNote())) bar.before(v8pObjects(B)); /* v8 P: Browse by category band above the tabs */
  return pg;
}
function pageGarden(B) {
  const rv = revisitToday().filter((n) => !P.ui.revisit.today.done[n.path]).length;
  return tabPage(B, 'garden', [['revisit', 'Old notes', 'Old notes brought back on purpose, a few a day, as cards you swipe through, with the reason each came up', rv || null], ['links', 'Weave', 'Where notes name each other without a link, hubs to create, notes with no links. You can leave categories, types, topics and folders out of the scan'], ['quotes', 'Quotes', 'Lines you saved: every [!quote] callout in your notes, with the author and a link back to where it lives']],
    { revisit: pageRevisit, links: pageWeave, quotes: pageQuotes }, 'revisit');
}
function pageReview(B) {
  return tabPage(B, 'review', [['week', 'Summary', 'What you finished, made and worked on in the last seven days'], ['guided', 'Guided review', 'A short step by step weekly review that saves one new note'], ['stats', 'Stats', 'Habits, goals, charts and vault health. You choose the widgets']],
    { week: pageReviewWeek, guided: pageGuided, stats: pageStats }, 'week');
}

/* Opens one of the page notes on a given tab, from a command. */
function openPageTab(page, tab) {
  if (tab) P.ui.tabs[page] = tab; P.saveUi();
  const blk = blockFor(null);
  if (blk) { blk.go(page); return true; }
  const path = P.settings.folder + '/' + page.charAt(0).toUpperCase() + page.slice(1);
  if (!P.app.vault.getAbstractFileByPath(path + '.md')) { toast('No ' + NAME() + ' page is open to show this on, and the page note ' + path + ' does not exist. Open ' + NAME() + ' Home first.'); return false; }
  P.app.workspace.openLinkText(path, '', false); return true;
}

/* ---------- i6: exact navigation, a "Back to ..." chip, expandable "+N more" lists, one tooltip per control ----------
   i6Go(B, page, { tab, tkView, from: { page, label, tab } }) opens a page on the exact sub-tab or Tasks view a link describes.
   When `from` is given the origin is kept in memory only: P.nav.lastFrom = { block, page, label, tab, to: { page, tab, view } } (`block` is the page block that navigated).
   The chip below shows "Back to <label>" on the destination until the person goes anywhere else. Nothing here is saved or written to a note. */
const i6Nav = () => P.nav || (P.nav = { lastFrom: null, open: {} });
function i6Go(B, page, o) {
  o = o || {};
  const N = i6Nav(), rp = resolvePage(page);
  if (o.tab) P.ui.tabs[rp] = o.tab;
  if (o.tkView) P.ui.tk.view = o.tkView;
  if (o.stage) { P.ui.capStage = o.stage; N6_FOCUS = o.stage; N6_UNTIL = Date.now() + 1500; if (rp === 'capture') P.ui.tabs.capture = o.tab || 'capture'; } /* n6: Capture pipeline stage: 'sort' | 'queue' | 'filed' */
  const fp = o.from && o.from.page;
  N.lastFrom = fp ? { block: B, page: fp, label: o.from.label || 'the previous page', tab: o.from.tab != null ? o.from.tab : (P.ui.tabs[fp] || ''), to: { page: rp, tab: P.ui.tabs[rp] || '', view: rp === 'tasks' ? P.ui.tk.view : '' } } : null;
  P.saveUi(); B.go(page, { keep: !!fp });
}
/* The page the person is looking at, in the same shape as lastFrom.to. */
const i6Where = (B) => ({ page: B.page, tab: P.ui.tabs[B.page] || '', view: B.page === 'tasks' ? P.ui.tk.view : '' });
function i6BackChip(B) {
  try {
    const N = i6Nav(), f = N.lastFrom; if (!f || (f.block && f.block !== B)) return; /* only the page block that navigated shows or clears the chip */
    const w = i6Where(B);
    if (f.to && (f.to.page !== w.page || f.to.tab !== w.tab || f.to.view !== w.view)) { N.lastFrom = null; return; }
    if (f.page === w.page && f.tab === w.tab) return;
    const main = B.containerEl && B.containerEl.querySelector('.hub-main'); if (!main || main.querySelector('.hub-i6-back')) return;
    const chip = h('div', { class: 'hub-chips hub-i6-back' },
      h('button', { class: 'hub-btn flat sm', text: '← Back to ' + f.label, 'data-tip': 'Return to ' + f.label + ' where you were. Nothing is changed', onclick: () => { const t = N.lastFrom; N.lastFrom = null; if (t && t.tab) P.ui.tabs[t.page] = t.tab; P.saveUi(); B.go(t ? t.page : 'home', { noBack: true }); } }),
      h('button', { class: 'hub-btn flat sm', text: 'Dismiss', 'data-tip': 'Hide this shortcut', onclick: () => { N.lastFrom = null; chip.remove(); } }));
    main.prepend(chip); applyTips(chip);
  } catch (e) { /* the chip is a convenience */ }
}
/* HubBlock lives in 06-pages.js and is defined before this file runs: go() drops the origin unless i6Go kept it; render() adds the chip. */
(function i6Wrap() {
  if (typeof HubBlock === 'undefined' || HubBlock.prototype.i6Wrapped) return;
  const go0 = HubBlock.prototype.go, render0 = HubBlock.prototype.render;
  /* Going from one page to another by a button or link inside a page (Work to Tasks) keeps a "Back to ..." chip on the new page. The side
     navigation does not: that is choosing a page, not following a link. */
  const fromBar = () => { try { const t = window.event && window.event.target; return !!(t && t.closest && t.closest('.hub-nav')); } catch (e) { return false; } };
  const whereLabel = (pg, tab) => { const key = Object.keys(PAGE_ALIAS).find((k) => PAGE_ALIAS[k][0] === pg && PAGE_ALIAS[k][1] === tab && PAGE_DEFS.some((x) => x[0] === k)), d = PAGE_DEFS.find((x) => x[0] === (key || pg)); return d ? d[1] : pg; };
  HubBlock.prototype.go = function (page, o) {
    const N = i6Nav(), explicit = !!(o && o.keep), before = this.page, bt = P.ui.tabs[before] || '';
    if (!explicit && (!N.lastFrom || !N.lastFrom.block || N.lastFrom.block === this)) N.lastFrom = null;
    const r = go0.call(this, page), rp = this.page;
    if (!explicit && !(o && o.noBack) && before && (rp !== before || (P.ui.tabs[rp] || '') !== bt) && !fromBar()) N.lastFrom = { block: this, page: before, label: whereLabel(before, bt), tab: bt, to: { page: rp, tab: P.ui.tabs[rp] || '', view: rp === 'tasks' ? P.ui.tk.view : '' } };
    return r;
  };
  HubBlock.prototype.render = async function () { await render0.call(this); i6BackChip(this); };
  HubBlock.prototype.i6Wrapped = true;
})();

/* "+N more" that opens in place. The first `max` elements show; the rest are in the page but hidden until "Show all N". Open state is
   kept in memory by key, so a refresh does not close it. `parent` may be a list (the button goes in its own row) or any box. */
function i6More(parent, els, max, key, what) {
  const N = i6Nav(), extra = els.slice(max);
  els.forEach((e, i) => { if (i < max) parent.append(e); });
  if (!extra.length) return parent;
  extra.forEach((e) => { e.classList.add('hub-i6-x'); parent.append(e); });
  const btn = h('button', { type: 'button', class: 'hub-btn flat sm hub-i6-more' }), list = /^(UL|OL)$/.test(parent.tagName);
  const set = () => { const open = !!N.open[key]; extra.forEach((e) => { e.hidden = !open; }); btn.textContent = open ? 'Show fewer' : 'Show all ' + els.length + ' (' + extra.length + ' more)'; btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('data-tip', open ? 'Hide the extra ' + (what || 'items') + ' again' : 'Show the other ' + extra.length + ' ' + (what || 'items') + ' here, without leaving the page'); };
  btn.addEventListener('click', () => { N.open[key] = !N.open[key]; set(); });
  parent.append(list ? h('li', { class: 'hub-i6-morerow' }, btn) : btn); set();
  return parent;
}

/* Obsidian shows its own tooltip for any aria-label, on top of the plugin's data-tip. Where a control has both, the label moves into a
   visually hidden span, so screen readers keep the name and only one tooltip appears. Inputs keep their aria-label (they need it). */
function i6OneTip(root) {
  try {
    if (!root || !root.querySelectorAll || !tipsOn()) return;
    root.querySelectorAll('[data-tip][aria-label]').forEach((el) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName) || el.namespaceURI === SVGNS || el.closest('svg')) return;
      const lab = (el.getAttribute('aria-label') || '').trim(); el.removeAttribute('aria-label');
      if (lab && !(el.textContent || '').trim()) el.append(h('span', { class: 'hub-i6-sr', text: lab })); /* controls with visible text keep that text as their name: no duplicate */
    });
  } catch (e) { /* tooltips are cosmetic */ }
}

/* ---------- phone: the page bar stays at the top, solid ----------
   On a phone the bar of pages (Home, Capture, ...) sticks while you scroll. Where it sticks depends on Obsidian's own header: on newer
   versions the header floats over the page, so the bar must sit just below it; on older ones the header is above the page and the bar can
   stick right under it. This measures both and sets --hub-stick (the stick line) on the bar. CSS paints the area above it solid, so
   no text shows through. Nothing here writes to a note. */
function hubStickNav(root) {
  try {
    if (!activeDocument.body.classList.contains('is-mobile') || !root || !root.querySelector) return;
    const nav = root.querySelector('.hub-shell > .hub-nav:not(.v8s-nonav),'); if (!nav) return; /* the crumb bar measures itself: v8sStick in 72-s-nav.js */
    const measure = () => {
      if (!nav.isConnected) return;
      let sc = nav.parentElement;
      while (sc && sc !== activeDocument.body) { const o = getComputedStyle(sc).overflowY; if (o === 'auto' || o === 'scroll') break; sc = sc.parentElement; }
      const top = sc && sc !== activeDocument.body ? sc.getBoundingClientRect().top : 0;
            const probe = h('div', { class: 'hub-sa-probe' }); nav.append(probe);
      const safe = parseFloat(getComputedStyle(probe).paddingTop) || 0; probe.remove();
      /* the bar sticks just below the status bar; where the scrolling area already starts below the header it sticks at the top */
      const off = Math.max(safe - top, 0);
      nav.setCssProps({ '--hub-stick': Math.round(off) + 'px' });
    };
    measure(); window.setTimeout(measure, 350); window.setTimeout(measure, 1200);
    if (!nav.dataset.stickBound) { nav.dataset.stickBound = '1'; window.addEventListener('resize', measure); }
  } catch (e) { /* the bar still sticks, at the top */ }
}
