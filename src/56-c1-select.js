/* ---------- assistant polish: a styled dropdown and the shared menu keyboard (classes hub-as-sel, hub-as-opt) ---------- */
/* Up/Down/Home/End move between the rows of a menu; Up from the first row goes back to the search box. Enter and Space press the focused row natively. */
function c1MenuKeys(p) {
  p.addEventListener('keydown', (e) => {
    const k = e.key, inInput = e.target && e.target.tagName === 'INPUT';
    if (k !== 'ArrowDown' && k !== 'ArrowUp' && ((k !== 'Home' && k !== 'End') || inInput)) return;
    const rows = Array.from(p.querySelectorAll('.hub-as-opt:not(:disabled)'));
    if (!rows.length) return;
    const i = rows.indexOf(activeDocument.activeElement); let n;
    if (k === 'Home') n = 0; else if (k === 'End') n = rows.length - 1; else if (k === 'ArrowDown') n = i < 0 ? 0 : Math.min(rows.length - 1, i + 1); else n = i < 0 ? rows.length - 1 : i - 1;
    e.preventDefault();
    if (n < 0) { const s = p.querySelector('input'); if (s) s.focus(); return; }
    rows[n].focus(); try { rows[n].scrollIntoView({ block: 'nearest' }); } catch (x) { /* detached */ }
  });
}
/* Put a menu next to its button: above it for the composer controls, below it elsewhere, flipping when there is no room. */
function c1PlaceMenu(btn, p, up) {
  try {
    const r = btn.getBoundingClientRect(), w = p.offsetWidth || 300, hgt = p.offsetHeight || 260, vh = window.innerHeight || 800, vw = window.innerWidth || 1000;
    const above = up ? r.top - hgt - 6 >= 8 || r.top > vh - r.bottom : r.bottom + hgt + 6 > vh - 8 && r.top > vh - r.bottom;
    p.setCssProps({ left: Math.max(8, Math.min(r.left, vw - w - 8)) + 'px', top: Math.max(8, above ? r.top - hgt - 6 : Math.min(r.bottom + 6, vh - hgt - 8)) + 'px' });
  } catch (e) { /* detached */ }
}
/* A menu row: title, optional hint, a check on the selected one. */
function c1Opt(label, hint, on, fn, o) {
  o = o || {};
  return h('button', { type: 'button', class: 'hub-as-opt' + (on ? ' on' : '') + (o.cls ? ' ' + o.cls : ''), role: 'option', 'aria-selected': on ? 'true' : 'false', disabled: o.off ? true : null, 'data-tip': o.tip || null, onclick: fn },
    o.icon ? h('span', { class: 'oi' }, ico(o.icon)) : null,
    h('span', { class: 'ot' }, h('b', { text: label }), hint ? h('small', { text: hint }) : null),
    on ? h('span', { class: 'ok' }, ico('check')) : null);
}
/* Replaces a native select. items = [value, label, hint?]. The returned button has .value, and onChange(value) runs on a pick. */
function c1Select(items, value, onChange, o) {
  o = o || {};
  const btn = h('button', { type: 'button', class: 'hub-as-sel' + (o.cls ? ' ' + o.cls : ''), 'aria-haspopup': 'listbox', 'aria-label': o.label || null }), lab = h('span', { class: 'tl' });
  btn.append(lab, ico('down'));
  let val = value; Object.defineProperty(btn, 'value', { get: () => val, set: (v) => { val = v; paint(); } });
  const paint = () => { const c = items.find((it) => String(it[0]) === String(val)); lab.textContent = c ? c[1] : (o.placeholder || String(btn.value || 'Choose')); };
  paint();
  btn.addEventListener('click', () => {
    pop(btn, (p) => {
      p.classList.add('hub-as-menu'); p.setAttribute('role', 'listbox');
      const list = h('div', { class: 'hub-as-ml' });
      items.forEach((it) => list.append(c1Opt(it[1], it[2], String(it[0]) === String(val), () => { val = it[0]; paint(); closePop(); try { btn.focus(); } catch (x) { /* gone */ } if (onChange) onChange(it[0]); })));
      p.append(list); c1MenuKeys(p);
    });
    if (openPop) { openPop.setCssProps({ 'min-width': Math.max(180, btn.offsetWidth) + 'px' }); c1PlaceMenu(btn, openPop, false); const on = openPop.querySelector('.hub-as-opt.on'); if (on) { try { on.focus(); on.scrollIntoView({ block: 'nearest' }); } catch (x) { /* detached */ } } }
  });
  return btn;
}
