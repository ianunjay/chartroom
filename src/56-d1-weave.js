/* ---------- Weave scan filters ----------
   Leave categories, types, topics and folders out of the Weave scan (suggestions, hubs and unconnected notes), or leave out work notes
   with one switch. Nothing is excluded by default. The choices are display rules, kept in Chartroom's data (P.ui.weave.ex). */
function d1WeaveEx() {
  const U = P.ui.weave; /* normalise in place: the filter bar and its popover both hold this same object, so it must never be replaced */
  if (!U.ex || typeof U.ex !== 'object' || Array.isArray(U.ex)) U.ex = {};
  const e = U.ex; ['c', 'ty', 'tp', 'f'].forEach((k) => { if (!Array.isArray(e[k])) e[k] = []; });
  ['c', 'ty', 'tp', 'f'].forEach((k) => { if (!Array.isArray(e[k])) e[k] = []; }); e.work = !!e.work; return e;
}
const d1WeaveExSig = () => { const e = d1WeaveEx(); return JSON.stringify([e.c, e.ty, e.tp, e.f, e.work]); };
const d1WeaveExCount = () => { const e = d1WeaveEx(); return e.c.length + e.ty.length + e.tp.length + e.f.length + (e.work ? 1 : 0); };
function d1WeaveOk(n) {
  const e = d1WeaveEx(); if (!d1WeaveExCount()) return true;
  if (e.work && d1IsWork(n)) return false;
  if (e.c.length && n.c.some((x) => e.c.indexOf(x) >= 0)) return false;
  if (e.ty.length && n.ty.some((x) => e.ty.indexOf(x) >= 0)) return false;
  if (e.tp.length && n.tp.some((x) => e.tp.indexOf(x) >= 0)) return false;
  if (e.f.length && e.f.indexOf(n.f || '(root)') >= 0) return false;
  return true;
}
const D1_EX_LABEL = { c: 'Category', ty: 'Type', tp: 'Topic', f: 'Folder' };
function d1WeaveChange(fn) { fn(); P.weaveCache = null; P.ui.weave.limit = 8; P.saveUi(); P.refresh(); }
function d1WeaveExPop(btn) {
  pop(btn, (p, again) => {
    const e = d1WeaveEx(), notes = P.store.notes(), count = (get) => { const m = {}; notes.forEach((n) => get(n).forEach((v) => { m[v] = (m[v] || 0) + 1; })); return m; };
    const groups = [['c', 'Categories', count((n) => n.c), 40], ['ty', 'Types', count((n) => n.ty), 40], ['tp', 'Topics', count((n) => n.tp), 30], ['f', 'Folders', count((n) => [n.f || '(root)']), 30]];
    p.append(h('h4', { text: 'Leave out of the Weave scan' }), h('div', { class: 'hub-muted hub-small', text: 'Notes that match any ticked value are not scanned for links, hubs or islands. Your notes are not changed.' }));
    groups.forEach(([k, label, m, cap]) => {
      const keys = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, cap); e[k].forEach((v) => { if (keys.indexOf(v) < 0) keys.push(v); });
      if (!keys.length) return;
      p.append(h('div', { class: 'hub-sub3 hub-gap2', text: label }), h('div', { class: 'hub-chips' }, keys.map((v) => h('button', { type: 'button', class: 'hub-tgl' + (e[k].indexOf(v) >= 0 ? ' on' : ''), 'aria-pressed': String(e[k].indexOf(v) >= 0), text: v + ' ' + (m[v] || 0),
        onclick: () => { d1WeaveChange(() => { const a = e[k], i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); }); again(); } }))));
    });
  });
}
function d1WeaveFilterBar() {
  const e = d1WeaveEx(), chips = [], hasWork = !!(P.settings.workFolder || '').trim() || P.store.notes().some(d1IsWork);
  ['c', 'ty', 'tp', 'f'].forEach((k) => e[k].forEach((v) => chips.push(h('span', { class: 'hub-fchip hub-d1-exc', 'data-tip': 'Left out of the scan. Click the cross to scan it again.' }, h('b', { text: 'Not ' + D1_EX_LABEL[k].toLowerCase() + ':' }), ' ' + v,
    h('button', { class: 'hub-x', 'aria-label': 'Scan ' + v + ' again', text: '×', onclick: () => d1WeaveChange(() => { e[k].splice(e[k].indexOf(v), 1); }) })))));
  return h('div', { class: 'hub-chips hub-gap hub-d1-wvbar' }, h('span', { class: 'hub-small hub-muted', text: 'Scan' }),
    P.settings.showPractice ? null : h('span', { class: 'hub-small hub-muted hub-u6-pnote', text: 'Practice notes hidden', 'data-tip': 'Practice notes are hidden here; they live in Learn. Turn them on in Settings, Show practice notes everywhere.' }),
    hasWork ? h('button', { class: 'hub-tgl' + (e.work ? ' on' : ''), 'aria-pressed': String(e.work), text: e.work ? 'Work notes left out' : 'Leave out work notes', 'data-tip': 'Skip notes in your work folder, tagged work or about your employer, so Weave only looks at the rest', onclick: () => d1WeaveChange(() => { e.work = !e.work; }) }) : null,
    h('button', { class: 'hub-btn' + (d1WeaveExCount() ? ' on' : ''), 'data-tip': 'Choose categories, types, topics or folders to leave out of the scan. Nothing is left out until you choose.', onclick: (ev) => d1WeaveExPop(ev.currentTarget) }, ico('filter'), 'Leave out…', d1WeaveExCount() ? h('b', { text: d1WeaveExCount() }) : null),
    chips, d1WeaveExCount() ? h('button', { class: 'hub-btn flat', text: 'Scan everything', 'data-tip': 'Remove every exclusion', onclick: () => d1WeaveChange(() => { e.c = []; e.ty = []; e.tp = []; e.f = []; e.work = false; }) }) : null);
}
