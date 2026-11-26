/* ---------- Edit layout on every page that has movable sections ----------
   One shared button, "Edit layout", for Work, Stats, Write, Future me, Review, Garden, Capture, Library, People and Life (per tab, tiles on
   Life > Overview). It replaces each page's old Customize popover: the same things (show or hide, reorder, size, reset) now live in one panel
   plus live handles on the sections: drag handle, S / M / L, up and down, an eye, and a Hidden bar. Home has its own version (74-h-edit.js).
   Pages register nothing: after a page renders, its top-level sections are found in the page, given an id (data-sec or the title) and the
   saved layout is applied. A page with fewer than two sections gets no button. Layouts are saved where they always were: P.ui.layout.<page>
   (order, hidden, span or size); a tabbed page keeps one layout per tab: layout["garden:quotes"]. First-run defaults are untouched until you change something. */
const V8P_PAGES = ['work', 'stats', 'write', 'future', 'review', 'garden', 'capture', 'library', 'people', 'life'];
const V8P_TABBED = ['capture', 'library', 'garden', 'review', 'life'];
const V8P_REG = () => ({ work: WORK_REG, stats: STATS_REG, write: WRITE_REG, future: FUTURE_REG });
const V8P_SPAN = { s: 'w4', m: 'w6', l: 'w12' };
const v8pKey = (page) => (V8P_TABBED.indexOf(page) >= 0 && P.ui.tabs && P.ui.tabs[page] ? page + ':' + P.ui.tabs[page] : page);
const v8pSlug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
/* Pure. Sorts the units of one parent by the saved order (units not in the order keep their place after the ones that are). */
function v8pSortIds(domIds, order) { const at = (id) => { const i = order.indexOf(id); return i < 0 ? 1e6 + domIds.indexOf(id) : i; }; return domIds.slice().sort((a, b) => at(a) - at(b)); }
/* Pure. Which size a unit shows, from its saved size, else its grid classes. */
function v8pSizeOf(saved, cls) { if (saved === 's' || saved === 'm' || saved === 'l') return saved; if (/\bw4\b/.test(cls || '')) return 's'; if (/\bw12\b/.test(cls || '')) return 'l'; return 'm'; }
function v8pLayout(page, key, ids) {
  const reg = V8P_REG()[page];
  if (reg) return layoutOf(page, reg.map((r) => r.id));
  const L = P.ui.layout[key] || (P.ui.layout[key] = {});
  ['order', 'hidden'].forEach((k) => { if (!Array.isArray(L[k])) L[k] = []; });
  ['size', 'span', 'collapsed'].forEach((k) => { if (!L[k] || typeof L[k] !== 'object') L[k] = {}; });
  (ids || []).forEach((id) => { if (L.order.indexOf(id) < 0) L.order.push(id); }); /* a unit that is not on screen right now keeps its saved place and its hidden flag */
  return L;
}
function v8pUnits(page, main) {
  const sub = main.querySelector('.hub-subpage') || main.querySelector('.hub-page') || main;
  if (page === 'life' && P.ui.tabs.life === 'overview') {
    return Array.from(sub.querySelectorAll('.v8l-grid > .v8l-tile')).map((u) => ({ u, id: u.getAttribute('data-id') || v8pSlug(u.textContent), label: ((u.querySelector('.v8l-tl') || {}).textContent || 'Tile'), grid: true, tile: true }));
  }
  const secs = Array.from(sub.querySelectorAll('.hub-sec')).filter((s) => !s.parentElement.closest('.hub-sec') && !s.closest('.hub-pop, .hub-modal, .v8p-panel, .hub-hm'));
  const seen = new Set(), out = [];
  secs.forEach((s) => {
    let u = s; while (u.parentElement && u.parentElement !== sub && u.parentElement.children.length === 1 && !u.parentElement.classList.contains('hub-grid')) u = u.parentElement;
    if (seen.has(u)) return; seen.add(u);
    const h2 = s.querySelector('.hd h2'); let id = u.getAttribute('data-sec') || v8pSlug(h2 ? h2.textContent : ''), n = 2; const base = id; while (out.some((x) => x.id === id)) id = base + '-' + (n++);
    out.push({ u, id, label: h2 ? h2.textContent : id, grid: u.parentElement && u.parentElement.classList.contains('hub-grid') });
  });
  return out;
}
/* The button. Pages that already have a row of actions call this directly; the others get it from v8pApply. */
function v8pBtn(page) {
  const key = v8pKey(page), on = P.ui.pgEdit === key;
  return h('button', { type: 'button', class: 'hub-btn v8p-btn' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-tip': 'Edit layout: drag sections to reorder, set S, M or L, hide with the eye. The panel has show or hide, reset and density', onclick: () => { P.ui.pgEdit = P.ui.pgEdit === key ? '' : key; P.saveUi(); P.refresh(); } }, ico('sliders'), 'Edit layout');
}
function v8pApply(B) {
  const page = B.page; if (V8P_PAGES.indexOf(page) < 0) return;
  const main = B.containerEl && B.containerEl.querySelector('.hub-main'); if (!main) return;
  main.querySelectorAll('.v8p-ubar, .v8p-panel').forEach((n) => n.remove());
  main.querySelectorAll('.v8h-hidden').forEach((n) => n.remove());
  const T0 = P.ui.tabs || {}, rk = page === 'library' && T0.library === 'work' ? 'work' : page === 'review' && T0.review === 'stats' ? 'stats' : page; /* the Work and Stats tabs are the Work and Stats section pages */
  const key = rk === page ? v8pKey(page) : rk, reg = V8P_REG()[rk], units = v8pUnits(page, main), lifeOv = page === 'life' && P.ui.tabs.life === 'overview';
  if (units.length < 2 && !reg) return; /* nothing to move: no button */
  const L = v8pLayout(rk, key, reg ? null : units.map((x) => x.id)), editing = P.ui.pgEdit === key, save = () => { P.saveUi(); P.learn('customize'); P.refresh(); };
  const regLabel = (id) => { const r = reg && reg.find((x) => x.id === id); return r ? r.label : id; };
  /* apply the saved layout (registry pages did it while building) */
  if (!reg) {
    const parents = new Map(); units.forEach((x) => { if (!parents.has(x.u.parentElement)) parents.set(x.u.parentElement, []); parents.get(x.u.parentElement).push(x); });
    parents.forEach((list) => {
      const sorted = v8pSortIds(list.map((x) => x.id), L.order), marks = list.map((x) => { const c = activeDocument.createComment(''); x.u.before(c); return c; });
      sorted.forEach((id, i) => { marks[i].replaceWith(list.find((x) => x.id === id).u); });
    });
    units.forEach((x) => {
      x.u.classList.add('v8p-unit'); x.u.setAttribute('data-v8p', x.id);
      if (L.hidden.indexOf(x.id) >= 0) x.u.classList.add('v8p-hidden');
      const sv = L.size[x.id]; if (sv) { x.u.setAttribute('data-v8p-size', sv); if (x.grid && !x.tile) { x.u.classList.remove('w4', 'w6', 'w8', 'w12'); x.u.classList.add(V8P_SPAN[sv]); } }
    });
  } else units.forEach((x) => { x.u.classList.add('v8p-unit'); x.u.setAttribute('data-v8p', x.id); const sp = L.span[x.id]; x.u.setAttribute('data-v8p-size', v8pSizeOf('', sp || (reg.find((r) => r.id === x.id) || {}).span)); });
  /* the button (once) */
  const sub = main.querySelector('.hub-subpage') || main.querySelector('.hub-page') || main;
  if (!main.querySelector('.v8p-btn')) { const bar = h('div', { class: 'v8p-bar' }, h('span', { class: 'v8p-sp' }), v8pBtn(page)); sub.prepend(bar); }
  if (!editing) return;
  const sizeOf = (x) => v8pSizeOf(reg ? '' : L.size[x.id], reg ? (L.span[x.id] || (reg.find((r) => r.id === x.id) || {}).span) : x.u.className);
  const setSize = (x, v) => { if (reg) L.span[x.id] = V8P_SPAN[v]; else L.size[x.id] = v; save(); };
  const hide = (id, off) => { if (lifeOv) { lvToggle(id, !off).then(() => P.refresh()); return; } const i = L.hidden.indexOf(id); if (off && i < 0) L.hidden.push(id); else if (!off && i >= 0) L.hidden.splice(i, 1); save(); };
  const order = () => (reg ? L.order : L.order);
  const move = (x, to) => { const sibs = units.filter((y) => y.u.parentElement === x.u.parentElement).map((y) => y.id), i = sibs.indexOf(x.id), j = i + to; if (j < 0 || j >= sibs.length) return; L.order = v8hMoveOrder(L.order, x.id, sibs[j], sibs); save(); };
  const isHidX = (x) => (lifeOv ? false : L.hidden.indexOf(x.id) >= 0);
  let drag = null;
  units.forEach((x) => {
    if (isHidX(x)) return;
    const u = x.u; u.classList.add('v8p-ed');
    const grip = h('span', { class: 'v8h-grip', tabindex: '0', role: 'button', 'aria-label': 'Reorder ' + x.label + '. Arrow keys move it.', 'data-tip': 'Drag to reorder, or focus and press the arrow keys', onkeydown: (e) => { if (/Arrow(Up|Left)/.test(e.key)) { e.preventDefault(); move(x, -1); } else if (/Arrow(Down|Right)/.test(e.key)) { e.preventDefault(); move(x, 1); } }, onpointerdown: () => { u.draggable = true; } }, ico('grip'));
    const bar = h('div', { class: 'v8h-bar v8p-ubar' }, grip, h('span', { class: 'v8h-lb', text: x.label }),
      h('span', { class: 'v8h-sz', role: 'group', 'aria-label': 'Size of ' + x.label }, V8_SIZES.map(([v, l, tip]) => h('button', { type: 'button', class: 'v8h-szb' + (sizeOf(x) === v ? ' on' : ''), 'aria-pressed': String(sizeOf(x) === v), 'data-tip': tip, text: l, onclick: () => setSize(x, v) }))),
      h('button', { type: 'button', class: 'hub-btn flat v8h-mv', 'aria-label': 'Move ' + x.label + ' earlier', text: '↑', onclick: () => move(x, -1) }), h('button', { type: 'button', class: 'hub-btn flat v8h-mv', 'aria-label': 'Move ' + x.label + ' later', text: '↓', onclick: () => move(x, 1) }),
      h('button', { type: 'button', class: 'hub-btn flat v8h-eye', 'aria-label': 'Hide ' + x.label, 'data-tip': 'Hide this section. It waits in the Hidden bar', onclick: () => hide(x.id, true) }, ico('eye')));
    u.prepend(bar);
    if (u._v8pUn) u._v8pUn(); /* a second pass must not stack a second set of listeners on the same section */
    const hs = {
      dragstart: (e) => { drag = x; u.classList.add('v8h-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.id); } catch (err) { /* ok */ } },
      dragend: () => { drag = null; u.draggable = false; main.querySelectorAll('.v8h-drag, .v8h-over').forEach((n) => n.classList.remove('v8h-drag', 'v8h-over')); },
      dragover: (e) => { if (!drag || drag === x || drag.u.parentElement !== u.parentElement) return; e.preventDefault(); u.classList.add('v8h-over'); },
      dragleave: () => u.classList.remove('v8h-over'),
      drop: (e) => { e.preventDefault(); if (!drag || drag === x || drag.u.parentElement !== u.parentElement) return; const sibs = units.filter((y) => y.u.parentElement === u.parentElement).map((y) => y.id); L.order = v8hMoveOrder(L.order, drag.id, x.id, sibs); drag = null; save(); },
    };
    Object.keys(hs).forEach((k) => u.addEventListener(k, hs[k])); u._v8pUn = () => { Object.keys(hs).forEach((k) => u.removeEventListener(k, hs[k])); u._v8pUn = null; };
  });
  /* the panel: the old Customize content (show or hide, order, reset) plus density */
  const ovIds = lifeOv ? LV_TILES.filter((t) => lpShown(t[0])).map((t) => t[0]) : [], isHid = (id) => (lifeOv ? !lvOn(id) : L.hidden.indexOf(id) >= 0);
  const hidIds = lifeOv ? ovIds.filter(isHid) : L.hidden.filter((id) => reg ? !!reg.find((r) => r.id === id) : units.some((x) => x.id === id));
  const labelOf = (id) => (lifeOv ? (LV_TILES.find((t) => t[0] === id) || [0, id])[1] : reg ? regLabel(id) : (units.find((x) => x.id === id) || {}).label || id);
  const rows = (lifeOv ? ovIds : reg ? L.order.filter((id) => reg.find((r) => r.id === id)) : units.map((x) => x.id)).map((id) => { const on = !isHid(id); return h('li', { class: 'v8p-row' + (on ? '' : ' off') }, h('span', { class: 'lb', text: labelOf(id) }), h('button', { type: 'button', class: 'hub-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': (on ? 'Hide ' : 'Show ') + labelOf(id), 'data-tip': on ? 'Showing. Click to hide it' : 'Hidden. Click to show it', onclick: () => hide(id, on) }, h('i'))); });
  const panel = h('aside', { class: 'v8p-panel', 'aria-label': 'Edit layout' },
    h('div', { class: 'v8p-ph' }, h('div', null, h('b', { text: 'Edit layout' }), h('div', { class: 'hub-muted hub-small', text: 'Drag the sections below, set a size, or hide with the eye. Changes apply as you go.' })), h('button', { type: 'button', class: 'hub-btn pri', text: 'Done', onclick: () => { P.ui.pgEdit = ''; P.saveUi(); P.refresh(); } })),
    h('ul', { class: 'v8p-rows' }, rows),
    h('div', { class: 'v8p-pf' }, h('span', { class: 'hub-small hub-muted', text: 'Density' }), seg([{ v: 'comfortable', l: 'Comfortable' }, { v: 'compact', l: 'Compact' }], P.ui.dens === 'comfortable' ? 'comfortable' : 'compact', (v) => { P.ui.dens = v; save(); }), h('span', { class: 'hub-muted hub-small', text: 'applies to every page' }), h('span', { class: 'v8p-sp' }),
      h('button', { type: 'button', class: 'hub-btn', 'data-tip': 'Back to the default sections, order and sizes for this page', onclick: () => { delete P.ui.layout[key]; P.ui.pgEdit = ''; P.saveUi(); P.refresh(); } }, ico('refresh'), 'Reset')));
  const bar = main.querySelector('.v8p-bar') || main.querySelector('.hub-top'); (bar && bar.parentElement ? bar : sub).after(panel);
  if (!hidIds.length) return;
  const first = units.find((x) => !isHid(x.id)), host = first ? first.u.parentElement : sub;
  host.after(h('div', { class: 'v8h-hidden', role: 'region', 'aria-label': 'Hidden sections' }, h('span', { class: 'hub-over', text: 'Hidden' }), hidIds.map((id) => h('button', { type: 'button', class: 'hub-tgl v8h-hid', 'aria-label': 'Show ' + labelOf(id), 'data-tip': 'Show ' + labelOf(id) + ' again', onclick: () => hide(id, false) }, ico('eye'), labelOf(id)))));
}
(function v8pWrap() {
  if (typeof HubBlock === 'undefined' || HubBlock.prototype.v8pWrapped) return;
  const r0 = HubBlock.prototype.render;
  HubBlock.prototype.render = async function () {
    await r0.call(this);
    try { v8pApply(this); } catch (e) { console.error(NAME() + ' edit layout', e); }
    /* tiles and cards that fill in later (Life > Overview) are laid out when they arrive */
    try {
      const main = this.containerEl.querySelector('.hub-main'); if (!main || V8P_PAGES.indexOf(this.page) < 0) return;
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
      const self = this; let t = 0; const needs = () => v8pUnits(self.page, main).some((x) => !x.u.hasAttribute('data-v8p'));
      const mo = new MutationObserver(() => { window.clearTimeout(t); t = window.setTimeout(() => { if (!main.isConnected) { mo.disconnect(); return; } if (!needs()) return; mo.disconnect(); try { v8pApply(self); } catch (e) { /* later */ } mo.observe(main, { childList: true, subtree: true }); }, 200); });
      if (needs() || self.page === 'life') mo.observe(main, { childList: true, subtree: true });
    } catch (e) { /* late tiles keep their default layout */ }
  };
  HubBlock.prototype.v8pWrapped = true;
})();
