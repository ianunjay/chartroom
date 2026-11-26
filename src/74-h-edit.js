/* ---------- Edit layout on Home ----------
   One button, "Edit layout", turns Home into a live editor: every section gets a bar with a drag handle (also arrow keys and up and down
   buttons for touch), S / M / L size, and an eye to hide it. A Hidden bar under the sections brings hidden ones back. The side drawer
   (homeDrawer in 20-ui.js) holds the Customize options: presets, columns, density, descriptions, accent colour.
   Everything is saved where Home layouts have always been saved: P.ui.layout.home (order, hidden, size). Nothing touches a note. */
const V8_SIZES = [['s', 'S', 'Small: one column, a few rows'], ['m', 'M', 'Medium: one column, the normal size'], ['l', 'L', 'Large: the full width of the page']];
function v8hSize(L, id) {
  const v = L && L.size && L.size[id];
  if (v === 's' || v === 'm' || v === 'l') return v;
  return HM_WIDE.indexOf(id) >= 0 ? 'l' : 'm';
}
function v8hToggleEdit() {
  const U = P.ui; U.hmEdit = !U.hmEdit; U.hmOpen = U.hmEdit; P.saveUi(); P.learn('customize'); P.refresh();
}
/* Pure: where `id` lands when it is dropped on `onto`. Only sections in the same group (top strip or columns) swap places. */
function v8hMoveOrder(order, id, onto, group) {
  const a = order.indexOf(id), b = order.indexOf(onto);
  if (a < 0 || b < 0 || a === b) return order.slice();
  if (group && (group.indexOf(id) < 0 || group.indexOf(onto) < 0)) return order.slice();
  const out = order.slice(); out.splice(a, 1); out.splice(out.indexOf(onto) + (a < b ? 1 : 0), 0, id);
  return out;
}
function v8hEditChrome(out, items, L) {
  const save = () => { P.saveUi(); P.learn('customize'); P.refresh(); };
  const groupOf = (x) => items.filter((y) => y.top === x.top).map((y) => y.r.id);
  let drag = null;
  const refocus = (id) => window.setTimeout(() => { const g = activeDocument.querySelector('.hub-hm [data-sec="' + id + '"] .v8h-grip'); if (g) g.focus(); }, 80);
  const move = (x, to) => { const g = groupOf(x), i = g.indexOf(x.r.id), j = i + to; if (j < 0 || j >= g.length) return; L.order = v8hMoveOrder(L.order, x.r.id, g[j], g); save(); refocus(x.r.id); };
  items.forEach((x) => {
    const id = x.r.id, box = x.box;
    const grip = h('span', { class: 'v8h-grip', tabindex: '0', role: 'button', 'aria-label': 'Reorder ' + x.r.label + '. Arrow keys move it.', 'data-tip': 'Drag to reorder, or focus and press the arrow keys',
      onkeydown: (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); move(x, -1); } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); move(x, 1); } },
      onpointerdown: () => { box.draggable = true; } }, ico('grip'));
    const sizes = x.top ? null : h('span', { class: 'v8h-sz', role: 'group', 'aria-label': 'Size of ' + x.r.label }, V8_SIZES.map(([v, l, tip]) => h('button', { type: 'button', class: 'v8h-szb' + (v8hSize(L, id) === v ? ' on' : ''), 'aria-pressed': String(v8hSize(L, id) === v), 'data-tip': tip, text: l, onclick: () => { L.size[id] = v; save(); } })));
    const bar = h('div', { class: 'v8h-bar' }, grip, h('span', { class: 'v8h-lb', text: x.r.label }), sizes,
      h('button', { type: 'button', class: 'hub-btn flat v8h-mv', 'aria-label': 'Move ' + x.r.label + ' earlier', 'data-tip': 'Move earlier', text: '↑', onclick: () => move(x, -1) }),
      h('button', { type: 'button', class: 'hub-btn flat v8h-mv', 'aria-label': 'Move ' + x.r.label + ' later', 'data-tip': 'Move later', text: '↓', onclick: () => move(x, 1) }),
      h('button', { type: 'button', class: 'hub-btn flat v8h-eye', 'aria-label': 'Hide ' + x.r.label, 'data-tip': 'Hide this section. It waits in the Hidden bar below', onclick: () => { if (L.hidden.indexOf(id) < 0) L.hidden.push(id); save(); } }, ico('eye')));
    box.prepend(bar);
    box.addEventListener('dragstart', (e) => { drag = x; box.classList.add('v8h-drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch (err) { /* ok */ } });
    box.addEventListener('dragend', () => { drag = null; box.draggable = false; out.querySelectorAll('.v8h-drag, .v8h-over').forEach((n) => n.classList.remove('v8h-drag', 'v8h-over')); });
    box.addEventListener('dragover', (e) => { if (!drag || drag === x || drag.top !== x.top) return; e.preventDefault(); box.classList.add('v8h-over'); });
    box.addEventListener('dragleave', () => box.classList.remove('v8h-over'));
    box.addEventListener('drop', (e) => { e.preventDefault(); if (!drag || drag === x || drag.top !== x.top) return; L.order = v8hMoveOrder(L.order, drag.r.id, id, groupOf(x)); drag = null; save(); });
  });
  /* the Hidden bar */
  const hid = L.order.filter((id) => L.hidden.indexOf(id) >= 0).map((id) => HOME_REG.find((r) => r.id === id)).filter(Boolean);
  out.append(h('div', { class: 'v8h-hidden', role: 'region', 'aria-label': 'Hidden sections' }, h('span', { class: 'hub-over', text: 'Hidden' }),
    hid.length ? hid.map((r) => h('button', { type: 'button', class: 'hub-tgl v8h-hid', 'data-tip': 'Show ' + r.label + ' again. ' + (r.tip || ''), 'aria-label': 'Show ' + r.label, onclick: () => { L.hidden.splice(L.hidden.indexOf(r.id), 1); save(); } }, ico('eye'), r.label))
      : h('span', { class: 'hub-muted hub-small', text: 'Nothing is hidden. Use the eye on a section to tuck it away here.' })));
}
