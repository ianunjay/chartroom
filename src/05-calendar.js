/* ---------- calendar: your notes and tasks on a timeline ----------
   Layers (created, modified, due, done) can be switched on and off. Month, week, year (heat) and agenda views.
   The same component is the small calendar on Home. Adding a task to a day writes only your queue note. */
function calState() {
  const c = P.ui.cal, t = new Date();
  /* b1: open on today's month and day: once per session and again on each new day. After that your own navigation stays. */
  if (c.y == null || !c.sel || c.stamp !== key(t) || !B1_CAL_SEEN) { c.y = t.getFullYear(); c.m = t.getMonth(); c.sel = key(t); c.stamp = key(t); B1_CAL_SEEN = true; }
  if (!c.layers) c.layers = { cr: c.by !== 'md', md: c.by === 'md', due: true, done: true };
  if (c.heat == null) c.heat = false;
  if (!c.cats) c.cats = [];
  if (!c.types) c.types = [];
  return c;
}
/* Every event on every day, built once per redraw. */
function calDayMap() {
  const c = calState(), map = {}, put = (d, e) => { if (d) (map[d] = map[d] || []).push(e); };
  P.store.notes().forEach((n) => {
    if (!v8pCalFilterOk(n, c)) return; /* v8 P: categories and types (75-p-calendar.js) */
    const e = (kind, d) => ({ t: n.t, hue: hueCat(n.pc), cat: n.pc || 'Note', note: n, kind, d, jr: n.c.indexOf('Journal') >= 0 });
    if (c.layers.cr) put(n.cr, e('created', n.cr));
    if (c.layers.md && n.md !== n.cr) put(n.md, e('modified', n.md));
    v8pCalNoteProps(n, c, put, e); /* v8 P: other date properties switched on in the Filter */
  });
  if (c.layers.due) {
    P.store.tasks.filter((t) => !t.done && t.due).forEach((t) => put(t.due, { t: t.text, hue: 'sky', plan: true, kind: 'due', task: t, cat: 'Queue', d: t.due }));
    scanVaultTasks().filter((t) => t.state === 'open' && t.due && !isHidden(t)).forEach((t) => put(t.due, { t: t.text, hue: 'teal', plan: true, kind: 'due', vt: t, cat: t.n.t, d: t.due }));
  }
  if (c.layers.done) P.ui.donelog.forEach((x) => put(x.d, { t: x.t, hue: 'sage', kind: 'done', cat: '', d: x.d }));
  return map;
}
const KIND_LABEL = { due: 'Due', done: 'Finished', created: 'Created', modified: 'Modified', prop: 'Date property' };
const evLabel = (e) => e.label || KIND_LABEL[e.kind];
function dailyFileFor(k) {
  const f = P.app.vault.getMarkdownFiles().find((x) => x.basename === k && /daily/i.test(x.path));
  return f || null;
}
async function addDueTask(text, date) {
  const pc = parseCapture(text), tx = pc.task && pc.text ? pc.text : text.trim();
  if (!tx) return;
  const undo = await P.store.addTask({ text: tx, min: pc.min, energy: pc.energy, due: pc.due || date, tag: pc.tag, section: sectionFor(pc.tag) });
  P.learn('smart'); P.refresh();
  toast('Added for ' + (pc.due || date) + ': ' + tx, async () => { await undo(); P.refresh(); });
}
function calView(mini, onOpen) {
  const c = calState(), root = h('div', { class: mini ? 'hub-mini' : 'hub-calx', tabindex: mini ? null : '0', 'aria-label': mini ? null : 'Calendar. Left and right arrows change month.' });
  let map = {};
  const today = todayKey();
  const shift = (d) => { if (c.mode === 'week') { const s = D(c.sel); s.setDate(s.getDate() + 7 * d); c.sel = key(s); c.y = s.getFullYear(); c.m = s.getMonth(); } else if (c.mode === 'year') { c.y += d; } else { c.m += d; if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; } } P.saveUi(); redraw(); };
  const toToday = () => { const t = new Date(); c.y = t.getFullYear(); c.m = t.getMonth(); c.sel = key(t); P.saveUi(); redraw(); };
  const pick = (k) => { c.sel = k; const d = D(k); if (d.getMonth() !== c.m || d.getFullYear() !== c.y) { c.m = d.getMonth(); c.y = d.getFullYear(); } P.saveUi(); redraw(); };
  const heatLevel = (n) => (n === 0 ? 0 : n <= 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
  const evChip = (e) => h('span', { class: 'ev ' + e.kind + (e.plan ? ' plan' : ''), 'data-hue': e.hue, 'data-tip': evLabel(e) + ': ' + e.t, text: e.t });

  function head() {
    const title = c.mode === 'year' ? String(c.y) : MONTHS[c.m] + ' ' + c.y;
    if (mini) return h('div', { class: 'hub-tb' }, h('b', { class: 'hub-calttl', text: title }), h('span', { class: 'hub-sp' }), v8pCalFilterBtn(redraw, true), h('button', { class: 'hub-btn', text: 'Today', onclick: toToday }), h('button', { class: 'hub-btn', 'aria-label': 'Previous month', text: '‹', onclick: () => shift(-1) }), h('button', { class: 'hub-btn', 'aria-label': 'Next month', text: '›', onclick: () => shift(1) }));
    return h('div', { class: 'hub-tb' }, h('b', { class: 'hub-calttl', text: title }), h('span', { class: 'hub-sp' }),
      seg([{ v: 'month', l: 'Month' }, { v: 'week', l: 'Week' }, { v: 'year', l: 'Year' }, { v: 'agenda', l: 'Agenda' }], c.mode, (v) => { c.mode = v; P.saveUi(); redraw(); }),
      v8pCalFilterBtn(redraw, false), h('button', { class: 'hub-btn', text: 'Today', onclick: toToday }), h('button', { class: 'hub-btn', 'aria-label': 'Previous', text: '‹', onclick: () => shift(-1) }), h('button', { class: 'hub-btn', 'aria-label': 'Next', text: '›', onclick: () => shift(1) }));
  }
  function layers() {
    const L = [['cr', 'Created', 'Notes on the day you created them'], ['md', 'Modified', 'Notes on the day you last changed them'], ['due', 'Due', 'Tasks with a due date, from your queue and from your notes'], ['done', 'Finished', 'Tasks you ticked off in your queue']];
    return h('div', { class: 'hub-chips hub-gap hub-layers' }, h('span', { class: 'hub-small hub-muted', text: 'Show' }), L.map(([k, l, tip]) => h('button', { class: 'hub-tgl' + (c.layers[k] ? ' on' : ''), 'data-tip': tip, text: l, onclick: () => { c.layers[k] = !c.layers[k]; P.saveUi(); redraw(); } })),
      h('button', { class: 'hub-tgl' + (c.heat ? ' on' : ''), 'data-tip': 'Shade each day by how much happened', text: 'Heat', onclick: () => { c.heat = !c.heat; P.saveUi(); redraw(); } }), h('span', { class: 'hub-sp' }), cats());
  }
  function cats() {
    const m = {}; P.store.notes().forEach((n) => { if (n.pc) m[n.pc] = (m[n.pc] || 0) + 1; });
    const top = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 6);
    return h('span', { class: 'hub-chips' }, top.map((k) => h('button', { class: 'hub-tgl' + (c.cats.indexOf(k) >= 0 ? ' on' : ''), 'data-tip': 'Show only ' + k + ' notes', text: k, onclick: () => { const i = c.cats.indexOf(k); if (i >= 0) c.cats.splice(i, 1); else c.cats.push(k); P.saveUi(); redraw(); } })));
  }
  function month() {
    const first = new Date(c.y, c.m, 1), off = (first.getDay() + 6) % 7, start = new Date(c.y, c.m, 1 - off);
    const rows = new Date(c.y, c.m + 1, 0).getDate() + off > 35 ? 6 : 5, g = h('div', { class: 'hub-calgrid' });
    g.append(h('div', { class: 'dh' }));
    DOW.forEach((d) => g.append(h('div', { class: 'dh', text: mini ? d[0] : d })));
    for (let r = 0; r < rows; r++) {
      g.append(h('div', { class: 'wn', text: isoWeek(new Date(start.getFullYear(), start.getMonth(), start.getDate() + r * 7)) }));
      for (let i = 0; i < 7; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + r * 7 + i), k = key(d), ev = map[k] || [];
        const cellEl = h('div', { class: 'day' + (d.getMonth() !== c.m ? ' out' : '') + (k === today ? ' today' : '') + (k === c.sel ? ' sel' : '') + (ev.some((e) => e.kind === 'due' && k < today) ? ' late' : ''), 'data-heat': c.heat ? heatLevel(ev.length) : null, 'data-tip': mini ? D(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (ev.length ? ': ' + ev.length + ' on this day. Click to see them below.' : ': nothing on this day. Click to select it.') : null, onclick: () => pick(k) }, h('div', { class: 'n', text: d.getDate() }));
        if (mini) { if (ev.length) cellEl.append(h('div', { class: 'dots' }, ev.slice(0, 4).map((e) => h('i', { class: e.plan ? 'plan' : '', 'data-hue': e.hue })))); }
        else {
          ev.slice().sort((a, b) => (a.kind === 'due' ? -1 : 1) - (b.kind === 'due' ? -1 : 1)).slice(0, 3).forEach((e) => cellEl.append(evChip(e)));
          if (ev.length > 3) cellEl.append(h('span', { class: 'more2', text: '+' + (ev.length - 3) + ' more' }));
        }
        g.append(cellEl);
      }
    }
    return g;
  }
  function week() {
    const s = D(c.sel), off = (s.getDay() + 6) % 7, st0 = new Date(s.getFullYear(), s.getMonth(), s.getDate() - off), w = h('div', { class: 'hub-weekcols' });
    for (let i = 0; i < 7; i++) {
      const d = new Date(st0.getFullYear(), st0.getMonth(), st0.getDate() + i), k = key(d), ev = map[k] || [];
      const col = h('div', { class: (k === c.sel ? 'sel' : '') + (k === today ? ' today' : ''), 'data-heat': c.heat ? heatLevel(ev.length) : null, onclick: () => { c.sel = k; P.saveUi(); redraw(); } }, h('h4', { text: DOW[i] + ' ' + d.getDate() }));
      ev.forEach((e) => col.append(evChip(e)));
      w.append(col);
    }
    return w;
  }
  function year() {
    const y = h('div', { class: 'hub-year' });
    for (let m = 0; m < 12; m++) {
      const first = new Date(c.y, m, 1), off = (first.getDay() + 6) % 7, days = new Date(c.y, m + 1, 0).getDate(), mm = h('div', { class: 'ym' }, h('a', { class: 'hub-wl t', text: MONTHS[m], onclick: () => { c.m = m; c.mode = 'month'; P.saveUi(); redraw(); } })), g = h('div', { class: 'yg' });
      for (let i = 0; i < off; i++) g.append(h('span', { class: 'c blank' }));
      for (let d = 1; d <= days; d++) { const k = key(new Date(c.y, m, d)), n = (map[k] || []).length; g.append(h('span', { class: 'c' + (k === today ? ' today' : '') + (k === c.sel ? ' sel' : ''), 'data-l': heatLevel(n), 'data-tip': D(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ': ' + n, onclick: () => { c.sel = k; c.m = m; c.mode = 'month'; P.saveUi(); redraw(); } })); }
      mm.append(g); y.append(mm);
    }
    return y;
  }
  function agendaList() {
    const wrap = h('div', { class: 'hub-agl' }), days = [];
    for (let i = 0; i < 21; i++) { const d = new Date(); d.setDate(d.getDate() + i); days.push(key(d)); }
    const late = Object.keys(map).filter((k) => k < today).sort().flatMap((k) => map[k].filter((e) => e.kind === 'due'));
    if (late.length) add(wrap, [h('div', { class: 'hub-sub3 late', text: 'Overdue · ' + late.length }), late.slice(0, 8).map((e) => agRow(e, true))]);
    days.forEach((k) => { const ev = (map[k] || []).filter((e) => e.kind === 'due' || (c.layers.cr && e.kind === 'created') || k === today); if (!ev.length) return; add(wrap, [h('div', { class: 'hub-sub3', text: (k === today ? 'Today · ' : '') + D(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) }), ev.slice(0, 10).map((e) => agRow(e))]);  });
    if (!wrap.children.length) wrap.append(h('div', { class: 'hub-empty', text: 'Nothing due in the next three weeks. Add a due date with @fri when you capture a task.' }));
    return wrap;
  }
  function agRow(e, late) {
    const row = h('div', { class: 'it' + (e.plan ? ' plan' : '') + (late ? ' late' : ''), 'data-hue': e.hue });
    if (e.task) row.append(h('input', { type: 'checkbox', class: 'hub-cb', 'aria-label': 'Mark done: ' + e.t, onchange: async (ev) => { const undo = await P.store.setTaskDone(e.task, true); P.refresh(); toast('Marked done', async () => { await undo(); P.refresh(); }); ev.target.disabled = true; } }));
    else row.append(h('i'));
    row.append(h('div', null, e.note ? h('a', { class: 'hub-wl', text: e.t, onclick: () => new PeekModal(P.app, e.note).open() }) : e.vt ? h('a', { class: 'hub-wl', text: e.t, onclick: () => openNote(e.vt.n) }) : h('span', { text: e.t }), h('small', { text: (e.jr ? 'Journal · ' : '') + evLabel(e) + (e.cat ? ' · ' + e.cat : '') + (e.kind === 'due' && e.d < today ? ' · ' + (dayDiff(today, e.d)) + ' days late' : '') })));
    return row;
  }
  function dayPanel() {
    const ev = map[c.sel] || [], d = D(c.sel), a = h('div', { class: 'hub-agenda' });
    a.append(h('div', { class: 'hub-sub3', text: DOW[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (c.sel === today ? ' · today' : '') }));
    if (!mini) {
      const inp = h('input', { placeholder: 'Add a task for this day', 'aria-label': 'Add a task for this day', onkeydown: async (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const v = e.target.value; e.target.value = ''; await addDueTask(v, c.sel); } } });
      a.append(h('label', { class: 'hub-dayadd' }, ico('plus'), inp));
      const df = dailyFileFor(c.sel);
      const bits = [df ? h('button', { class: 'hub-btn', onclick: () => P.app.workspace.getLeaf(false).openFile(df) }, ico('book'), 'Open daily note') : c.sel === today ? h('button', { class: 'hub-btn', onclick: () => P.app.commands.executeCommandById('daily-notes') }, ico('book'), 'Open today\'s note') : null, c.sel === today ? aiButton('plan', null, 'Plan my day') : null].filter(Boolean);
      if (bits.length) a.append(h('div', { class: 'hub-chips hub-gap' }, bits));
    }
    if (mini && onOpen) a.append(h('a', { class: 'hub-link hub-small hub-j6-dayopen', role: 'button', tabindex: '0', text: 'Open this day in Calendar', 'data-tip': 'Opens the Calendar page on ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ', with the full day list and a way to add a task', onclick: () => onOpen(c.sel), onkeydown: (e) => { if (e.key === 'Enter') e.target.click(); } }));
    if (!ev.length) a.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing on this day.' }));
    ['due', 'done', 'created', 'modified', 'prop'].forEach((k) => { const part = ev.filter((e) => e.kind === k); if (!part.length) return; if (!mini) a.append(h('div', { class: 'hub-faint hub-small kh', text: (k === 'prop' ? 'From date properties' : KIND_LABEL[k]) + ' · ' + part.length })); part.slice(0, mini ? 4 : 30).forEach((e) => a.append(agRow(e))); });
    return a;
  }
  function upcoming() {
    const due = [];
    Object.keys(map).sort().forEach((k) => { if (dayDiff(k, today) > 7) return; map[k].forEach((e) => { if (e.kind === 'due') due.push(e); }); });
    return h('div', { class: 'hub-agenda hub-up' }, h('div', { class: 'hub-sub3', text: 'Overdue and next 7 days · ' + due.length }), due.length ? due.slice(0, 8).map((e) => agRow(e, e.d < today)) : h('div', { class: 'hub-muted hub-small', text: 'No deadlines coming up.' }));
  }
  function summary() {
    const ym = c.y + '-' + pad(c.m + 1), keys = Object.keys(map).filter((k) => (c.mode === 'year' ? k.slice(0, 4) === String(c.y) : k.slice(0, 7) === ym)), cnt = (kind) => keys.reduce((a, k) => a + map[k].filter((e) => e.kind === kind).length, 0);
    return h('div', { class: 'hub-calsum' }, [['created', 'created'], ['done', 'finished'], ['due', 'due'], ['modified', 'modified']].filter(([k]) => cnt(k) > 0).map(([k, l]) => h('span', null, h('b', { text: cnt(k) }), ' ' + l)));
  }
  function redraw() {
    root.empty(); map = calDayMap();
    if (mini) { root.append(head(), month(), h('div', { class: 'hub-gap2' }, dayPanel())); return; }
    root.append(head(), layers(), summary());
    const main = c.mode === 'month' ? month() : c.mode === 'week' ? week() : c.mode === 'year' ? year() : agendaList();
    root.append(h('div', { class: 'hub-calwrap' }, main, h('div', { class: 'hub-sec flat' }, dayPanel(), upcoming())));
  }
  root.addEventListener('keydown', (e) => { if (mini || e.target.tagName === 'INPUT') return; if (e.key === 'ArrowLeft') { shift(-1); e.preventDefault(); } else if (e.key === 'ArrowRight') { shift(1); e.preventDefault(); } else if (e.key === 't') toToday(); });
  redraw();
  return root;
}
