/* ---------- tasks: every checkbox in your notes, not only the queue note ----------
   Reads the markdown checklists in all your notes: priority, due date and tags are understood (the Tasks plugin's emoji, [due:: ], !high, #tags).
   You can tick one in place (a single-note edit with Undo, blocked in read-only mode), open the note at that exact line, copy a task into the queue,
   or hide it here. Hiding is remembered in Chartroom's own data, never in your notes. */
const BOX_RX = /^(\s*)- \[( |x|X|>|-)\]\s+(\S.*)$/;
const BOX_STATE = { ' ': 'open', x: 'done', X: 'done', '>': 'moved', '-': 'dropped' };
const PRI_EMOJI = { '🔺': 4, '⏫': 3, '🔼': 2, '🔽': 1, '⏬': 0.5 }, PRI_WORD = { highest: 4, high: 3, med: 2, medium: 2, low: 1, lowest: 0.5 };
const PRI_LABEL = { 4: 'Highest', 3: 'High', 2: 'Medium', 1: 'Low', 0.5: 'Lowest', 0: 'No priority' };
function taskMeta(s) {
  let due = '', pri = 0; const tags = [];
  const text = s.replace(/[[(](\w+)::\s*([^\])]*)[\])]/g, (_, k, v) => { if (k === 'due') due = v.trim(); if (k === 'priority') pri = PRI_WORD[v.trim().toLowerCase()] || pri; return ''; })
    // eslint-disable-next-line no-misleading-character-class -- emoji and joiner characters are matched on purpose
    .replace(/📅\s*(\d{4}-\d{2}-\d{2})/, (_, d) => { due = d; return ''; }).replace(/[⏳🛫✅❌➕]\s*\d{4}-\d{2}-\d{2}/g, '')
    .replace(/🔺|⏫|🔼|🔽|⏬/, (m) => { pri = PRI_EMOJI[m]; return ''; }).replace(/(^|\s)!(highest|high|medium|med|lowest|low)\b/i, (_, sp, w) => { pri = PRI_WORD[w.toLowerCase()]; return sp; })
    .replace(/(^|\s)#([\w/-]+)/g, (_, sp, t) => { tags.push(t); return sp; }).replace(/\s+/g, ' ').trim();
  if (due && (!/^\d{4}-\d{2}-\d{2}/.test(due) || isNaN(D(due.slice(0, 10))))) due = ''; else due = due.slice(0, 10); /* only real dates, so "next week" never shows as "NaN days late" */
  return { text, due, pri, tags };
}
/* Reads the in-memory index, so it is fast. Notes outside the dashboard (templates, the queue note itself) are skipped. */
let TASK_SCAN = null;
function scanVaultTasks() {
  /* Home, the calendar, the coach and Tasks each ask in one render, so the scan is kept until a note or the index changes. */
  const all = P.store.notes(), sig = weaveSig();
  if (TASK_SCAN && TASK_SCAN.all === all && TASK_SCAN.sig === sig) return TASK_SCAN.out;
  const out = [], docs = P.search.docs;
  all.forEach((n) => {
    const doc = docs.get(n.path);
    if (!doc || doc.text.indexOf('- [') < 0) return;
    const seen = {}; let head = '';
    doc.text.split('\n').forEach((ln0, li) => {
      const ln = ln0.replace(/\r$/, ''); /* files saved with Windows line endings */
      const hm = /^#{1,6}\s+(.*)$/.exec(ln);
      if (hm) { head = hm[1].trim(); return; }
      const m = BOX_RX.exec(ln);
      if (!m) return;
      seen[ln] = (seen[ln] || 0) + 1;
      const meta = taskMeta(m[3]);
      if (meta.text) out.push({ n, raw: ln, nth: seen[ln], li, state: BOX_STATE[m[2]], text: meta.text, due: meta.due, pri: meta.pri, tags: meta.tags, indent: Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), head });
    });
  });
  TASK_SCAN = { all, sig, out };
  return out;
}
/* Edit lines of one note. Returns an undo that only applies if the note is untouched since. */
async function editBoxes(n, fn) {
  let before = null, after = null;
  await P.app.vault.process(n.file, (d) => {
    /* even entries are lines, odd entries are each line's own ending, so a file with mixed endings keeps every one of them */
    const parts = d.split(/(\r\n|\n)/), ls = [];
    for (let i = 0; i < parts.length; i += 2) ls.push(parts[i]);
    if (!fn(ls)) return d;
    ls.forEach((l, i) => { parts[i * 2] = l; });
    before = d; after = parts.join('');
    return after;
  });
  if (after === null) return null;
  return async () => { if (undoBlocked(n)) return; let skipped = false; await P.app.vault.process(n.file, (d) => { if (d !== after) { skipped = true; return d; } return before; }); if (skipped) toast('Not undone: "' + n.t + '" was changed since, and Chartroom leaves your newer edit alone.'); };
}
const setBox = (t, ch) => editBoxes(t.n, (ls) => { let k = 0; for (let i = 0; i < ls.length; i++) if (ls[i] === t.raw && ++k === t.nth) { ls[i] = t.raw.replace('[ ]', '[' + ch + ']'); return true; } return false; });
/* One checkbox, one note, with Undo. Refused in read-only mode. */
async function tickVaultTask(t) {
  guardWrite(t.n);
  const undo = await setBox(t, 'x');
  if (undo) { P.logDone(t.text); P.learn('tasks'); P.learn('done'); }
  return undo;
}
function openTaskLine(t) {
  const cache = P.app.metadataCache.getFileCache(t.n.file) || {}, fm = cache.frontmatterPosition ? cache.frontmatterPosition.end.line + 1 : 0;
  return P.app.workspace.getLeaf(false).openFile(t.n.file, { eState: { line: fm + t.li } });
}
const taskKey = (t) => t.n.path + '||' + t.text;
const isHidden = (t) => !!(P.ui.tk.hidden[taskKey(t)] || P.ui.tk.hiddenNotes[t.n.path] || b1Closed(t));
const queueArgs = (t) => ({ text: t.text + ' ([[' + t.n.t + ']])', min: 30, due: t.due, tag: '', section: sectionFor(slugTag(t.n.pc)) }); /* no tag is made up: the note's project only picks the section, if a section with that name exists */
/* Copies the task into the queue note and hides it here. The original line is left exactly as it was. */
async function pullVaultTask(t) {
  const undoQ = await P.store.addTask(queueArgs(t)), k = taskKey(t);
  P.ui.tk.hidden[k] = todayKey(); P.saveUi(); P.learn('tasks');
  return async () => { delete P.ui.tk.hidden[k]; P.saveUi(); await undoQ(); };
}
async function pullAllIn(tasks) {
  const undos = [], keys = [];
  for (const t of tasks) { undos.push(await P.store.addTask(queueArgs(t))); keys.push(taskKey(t)); P.ui.tk.hidden[taskKey(t)] = todayKey(); }
  P.saveUi(); P.learn('tasks');
  return async () => { keys.forEach((k) => { delete P.ui.tk.hidden[k]; }); P.saveUi(); for (const u of undos.reverse()) await u(); };
}
const ageBucket = (md) => { const d = dayDiff(todayKey(), md); return d <= 7 ? 'This week' : d <= 30 ? 'This month' : 'Older than a month'; };
const dueBucket = (t) => { if (!t.due) return 'No date'; const d = dayDiff(t.due, todayKey()); return d < 0 ? 'Overdue' : d === 0 ? 'Today' : d <= 7 ? 'This week' : 'Later'; };
const DUE_ORDER = ['Overdue', 'Today', 'This week', 'Later', 'No date'];

/* How a task reads in the list: wiki links show their name and a trailing block id (^l-ab12c) is left out. The note keeps both. */
const tkShow = (x) => String(x == null ? '' : x).replace(/!?\[\[(?:[^\]|\n]{0,200}\|)?([^\]\n]{0,200})\]\]/g, '$1').replace(/\s+\^[A-Za-z0-9-]{3,}\s*$/, '');
function taskRow(t, again, showNote, view) {
  const hid = isHidden(t), late = t.due && dayDiff(t.due, todayKey()) < 0, done = t.state === 'done';
  const cb = h('input', { type: 'checkbox', class: 'hub-cb', checked: done ? true : null, disabled: done ? true : null, 'aria-label': 'Tick: ' + t.text, 'data-tip': P.settings.readOnly ? 'Read-only mode is on, so Chartroom will not change your note' : 'Tick this box in the note. Undo is in the notice.', onchange: async (e) => {
    e.target.disabled = true;
    let undo; try { undo = await tickVaultTask(t); } catch (err) { e.target.checked = false; e.target.disabled = false; return; }
    if (!undo) { e.target.checked = false; e.target.disabled = false; toast('That line has changed in "' + t.n.t + '", so nothing was ticked. Reload the list and try again.'); return; }
    toast('Ticked in "' + t.n.t + '"', async () => { if (undo) await undo(); P.unlogDone(t.text); again(); }); again();
  } });
  return h('li', { class: 'hub-tkrow hub-cp-row' + (late ? ' late' : '') + (t.indent ? ' in' + t.indent : '') + (hid ? ' hidden' : '') + (done ? ' isdone' : '') },
    cb,
    h('span', { class: 'tx' }, t.pri >= 2 ? h('i', { class: 'pri p' + Math.floor(t.pri), 'data-tip': PRI_LABEL[t.pri] + ' priority' }) : null, h('span', { class: 't', text: tkShow(t.text) }), t.tags.slice(0, 3).map((x) => h('span', { class: 'hub-chip tg', text: '#' + x })),
      showNote ? h('a', { class: 'hub-wl hub-small hub-muted', text: '  ' + t.n.t, onclick: () => openNote(t.n) }) : (t.head ? h('span', { class: 'hub-faint hub-small', text: '  ' + t.head }) : null)),
    b1DueChip(t, again),
    h('span', { class: 'acts' },
      h('button', { class: 'hub-btn flat', text: 'Open', 'data-tip': 'Open the note at this exact line', onclick: () => openTaskLine(t) }),
      hid ? h('button', { class: 'hub-btn', text: 'Show again', onclick: () => { delete P.ui.tk.hidden[taskKey(t)]; P.saveUi(); again(); } }) : done ? null : [
        h('button', { class: 'hub-btn', text: 'To queue', onclick: async () => { const undo = await pullVaultTask(t); toast('Copied to the queue', async () => { await undo(); again(); }); again(); } }),
        h('button', { class: 'hub-btn flat', text: 'Hide', onclick: () => { P.ui.tk.hidden[taskKey(t)] = todayKey(); P.saveUi(); again(); } })]));
}
/* ----- fields you can filter, sort and group by: task properties and the properties of the note a task lives in ----- */
function taskFields(every) {
  const f = [['state', 'State', (t) => [t.state]], ['pri', 'Priority', (t) => [PRI_LABEL[t.pri]]], ['due', 'Due', (t) => [dueBucket(t)]], ['tag', 'Tag', (t) => t.tags], ['note', 'Note', (t) => [t.n.t]], ['folder', 'Folder', (t) => { const parts = t.n.path.split('/').slice(0, -1), out = []; parts.forEach((x, i) => out.push(parts.slice(0, i + 1).join('/'))); return out.length ? out : ['(top level)']; }], ['cat', 'Category', (t) => t.n.c], ['status', 'Status', (t) => (t.n.s ? [t.n.s] : [])], ['type', 'Type', (t) => t.n.ty], ['topic', 'Topic', (t) => t.n.tp], ['org', 'Org', (t) => t.n.org], ['people', 'People', (t) => t.n.pe], ['age', 'Note age', (t) => [ageBucket(t.n.md)]]];
  const keys = {}; every.forEach((t) => Object.keys(t.n.x).forEach((k) => { (keys[k] = keys[k] || new Set()); t.n.x[k].forEach((v) => keys[k].add(v)); }));
  Object.keys(keys).filter((k) => keys[k].size >= 1 && keys[k].size <= 60).sort().forEach((k) => f.push(['x:' + k, k, (t) => t.n.x[k] || []]));
  return f;
}
const EMPTY_V = '(empty)';
const passesFilters = (t, filters, FD) => filters.every((fl) => { const def = FD.find((d) => d[0] === fl.f); if (!def) return true; const v = def[2](t); return (fl.v.indexOf(EMPTY_V) >= 0 && !v.length) || v.some((x) => fl.v.indexOf(x) >= 0); });
const SORT_SPECIAL = [['order', 'As written'], ['due', 'Due date'], ['pri', 'Priority'], ['modified', 'Note modified'], ['created', 'Note created'], ['text', 'Task text']];
const EMPTY_KEY = '~~~'; /* a task with no value sorts last, so it must not go through the locale compare */
function sortKeyOf(t, id, FD, i) {
  if (id === 'order') return i; if (id === 'due') return t.due || '9999'; if (id === 'pri') return -t.pri; if (id === 'modified') return t.n.md; if (id === 'created') return t.n.cr; if (id === 'text') return t.text.toLowerCase();
  const d = FD.find((x) => x[0] === id), v = d ? d[2](t) : []; return v.length ? String(v[0]).toLowerCase() : EMPTY_KEY;
}
function pageTasks(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui.tk, again = () => P.refresh(), today = todayKey();
  if (U.group === 'priority') U.group = 'pri';
  const every = scanVaultTasks(), FD = taskFields(every), fdef = (id) => FD.find((d) => d[0] === id) || FD.find((d) => d[0] === 'note');
  const openAll = every.filter((t) => t.state === 'open' && !b1Closed(t)), doneAll = every.filter((t) => t.state === 'done' && dayDiff(today, t.n.md) <= 30);
  const live = openAll.filter((t) => !isHidden(t)), hiddenList = openAll.filter(isHidden);
  const overdue = live.filter((t) => t.due && dayDiff(t.due, today) < 0), soon = live.filter((t) => t.due && dayDiff(t.due, today) >= 0 && dayDiff(t.due, today) <= 7);
  const base = U.view === 'done' ? doneAll : U.view === 'hidden' ? hiddenList : U.view === 'due' ? live.filter((t) => t.due) : live, q = (U.q || '').toLowerCase();
  let list = base.filter((t) => passesFilters(t, U.filters, FD) && (!q || (t.text + ' ' + t.n.t + ' ' + t.tags.join(' ')).toLowerCase().indexOf(q) >= 0));
  list = list.map((t, i) => [t, i]).sort((a, b) => { const x = sortKeyOf(a[0], U.sortField, FD, a[1]), y = sortKeyOf(b[0], U.sortField, FD, b[1]); const c = typeof x === 'string' && typeof y === 'string' && x !== EMPTY_KEY && y !== EMPTY_KEY ? x.localeCompare(y, undefined, { numeric: true }) : x < y ? -1 : x > y ? 1 : 0; return c * U.sortDir || a[1] - b[1]; }).map((x) => x[0]);
  const old = backlogTasks().length;

  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'The checkboxes in your notes, filtered and sorted by any property' }), h('h1', { class: 'hub-title', text: 'Tasks' })),
    h('div', { class: 'hub-actions' }, h('button', { class: 'hub-btn pri', 'data-tip': 'A task with a due date, priority, time and project. It goes to your queue note', onclick: () => b1NewTask() }, ico('plus'), 'New task'), aiButton('lists', null, 'Rescue old tasks'), old ? h('button', { class: 'hub-btn', 'data-tip': 'Hides the ' + old + ' open checkboxes in notes untouched for a month, on this page only. Your notes are not changed. Undo is in the notice', onclick: () => { const r = clearBacklog(); toast('Hid ' + r.n + ' old checkboxes', () => { r.undo(); P.refresh(); }); again(); } }, ico('check'), 'Clear the backlog (' + old + ')') : null,
      h('label', { class: 'hub-dayadd tkadd', 'data-tip': 'Add a task to your queue note. Markers like ~15m !low @fri work.' }, ico('plus'), h('input', { placeholder: 'Add a task to the queue', 'aria-label': 'Add a task to the queue', onkeydown: async (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const v = e.target.value; e.target.value = ''; await captureText('t: ' + v.replace(/^t:\s*/i, '')); } } })))));
  const tile = (n, l, view, hue, tip) => h('div', { class: 'hub-tile' + (U.view === view ? ' on' : ''), 'data-hue': hue, 'data-tip': tip + ' Click to show only these.', role: 'button', tabindex: '0', onclick: () => { U.view = view; P.saveUi(); P.refresh(); } }, h('b', { text: n }), h('span', { text: l }));
  p.append(h('div', { class: 'hub-tiles hub-cp-stats' }, tile(live.length, 'open', 'open', 'teal', 'Unchecked boxes in your notes that you have not hidden'), tile(overdue.length, 'overdue', 'due', 'rose', 'Open boxes whose due date has passed'), tile(soon.length, 'due in the next 7 days', 'due', 'sky', 'Open boxes due today or within a week'), tile(doneAll.length, 'done in the last 30 days', 'done', 'sage', 'Ticked boxes in notes you changed in the last 30 days'), tile(hiddenList.length, 'hidden', 'hidden', 'stone', 'Boxes you hid or copied to the queue. Chartroom remembers; your notes are unchanged'), tile(P.store.tasks.filter((x) => !x.done).length, 'in your queue', 'queue', 'butter', 'Tasks you captured, saved in your queue note. They are not checkboxes in other notes, so they get their own list')));
  if (U.view === 'hidden') p.append(b1HiddenBar(hiddenList, again));
  const i6Views = [{ v: 'open', l: 'Open' }, { v: 'queue', l: 'Queue' }, { v: 'due', l: 'With a date' }, { v: 'done', l: 'Done' }, { v: 'hidden', l: 'Hidden' }]; /* the Queue view used to have no tab, only the tile */
  if (U.view === 'queue') { p.append(h('div', { class: 'hub-tb hub-cp-tb' }, seg(i6Views, U.view, (v) => { U.view = v; P.saveUi(); P.refresh(); })), queueSection(B, 0)); return p; }

  /* the controls: filter by any property, then sort and group by any property */
  const valuesOf = (id) => { const m = {}; let empty = 0; base.forEach((t) => { const v = fdef(id)[2](t); if (!v.length) empty++; v.forEach((x) => { m[x] = (m[x] || 0) + 1; }); }); return { m, empty }; };
  const filterPop = (btn) => { let cur = null; pop(btn, (pp, redo) => {
    if (!cur) {
      pp.append(h('h4', { text: 'Filter by' }));
      FD.forEach((d) => { const act = U.filters.find((fl) => fl.f === d[0]); pp.append(h('button', { class: 'hub-btn flat start hub-fld' + (act ? ' on' : ''), onclick: () => { cur = d[0]; redo(); } }, h('span', { text: d[1] }), act ? h('b', { text: act.v.length }) : null, ico('chev'))); });
      if (U.filters.length) pp.append(h('button', { class: 'hub-btn', text: 'Clear all filters', onclick: () => { U.filters = []; P.saveUi(); P.refresh(); redo(); } }));
      return;
    }
    const d = fdef(cur), { m, empty } = valuesOf(cur), ks = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 60), act = () => U.filters.find((fl) => fl.f === cur);
    const toggle = (v) => { let fl = act(); if (!fl) { fl = { f: cur, v: [] }; U.filters.push(fl); } const i = fl.v.indexOf(v); if (i >= 0) fl.v.splice(i, 1); else fl.v.push(v); if (!fl.v.length) U.filters = U.filters.filter((x) => x !== fl); P.saveUi(); P.refresh(); redo(); };
    pp.append(h('button', { class: 'hub-btn flat start', onclick: () => { cur = null; redo(); } }, '‹ ' + d[1]), h('div', { class: 'hub-muted hub-small', text: 'Tick values to include. Several values mean "or"; different fields mean "and".' }));
    const lst = h('div', { class: 'hub-vlist' });
    if (empty) lst.append(h('label', { class: 'hub-opt' }, h('input', { type: 'checkbox', class: 'hub-cb', checked: act() && act().v.indexOf(EMPTY_V) >= 0 ? true : null, onchange: () => toggle(EMPTY_V) }), EMPTY_V + ' ', h('span', { class: 'hub-faint', text: empty })));
    ks.forEach((k) => lst.append(h('label', { class: 'hub-opt' }, h('input', { type: 'checkbox', class: 'hub-cb', checked: act() && act().v.indexOf(k) >= 0 ? true : null, onchange: () => toggle(k) }), k + ' ', h('span', { class: 'hub-faint', text: m[k] }))));
    if (!ks.length && !empty) lst.append(h('div', { class: 'hub-muted hub-small', text: 'No values in this view.' }));
    pp.append(lst);
  }); };
  const pickPop = (btn, title, cur, items, on, withDir) => pop(btn, (pp, redo) => {
    pp.append(h('h4', { text: title }));
    const lst = h('div', { class: 'hub-vlist' }); items.forEach(([v, l]) => lst.append(h('button', { class: 'hub-btn flat start', onclick: () => { on(v); P.saveUi(); P.refresh(); redo(); } }, (cur === v ? '● ' : '○ ') + l))); pp.append(lst);
    if (withDir) pp.append(h('h4', { text: 'Order' }), seg([{ v: 1, l: 'Ascending' }, { v: -1, l: 'Descending' }], U.sortDir, (v) => { U.sortDir = v; P.saveUi(); P.refresh(); redo(); }));
  });
  const fieldItems = FD.map((d) => [d[0], d[1]]), sortItems = SORT_SPECIAL.concat(fieldItems.filter((x) => ['state', 'due', 'pri'].indexOf(x[0]) < 0));
  const nameOf = (id, list) => (list.find((x) => x[0] === id) || [0, id])[1];
  const saved = h('span', { class: 'hub-chips' }, U.saved.map((sv, i) => h('span', { class: 'hub-savedq' }, h('button', { class: 'hub-tgl', text: sv.name, 'data-tip': 'Apply this saved view: its filters, sort and grouping', onclick: () => { U.view = sv.view; U.filters = JSON.parse(JSON.stringify(sv.filters)); U.group = sv.group; U.sortField = sv.sortField; U.sortDir = sv.sortDir; P.saveUi(); P.refresh(); } }),
    h('button', { class: 'hub-x', 'aria-label': 'Delete the view ' + sv.name, text: '×', onclick: () => { U.saved.splice(i, 1); P.saveUi(); P.refresh(); } }))));
  p.append(h('div', { class: 'hub-tb hub-cp-tb', 'data-tour': 'tasktools' },
    seg(i6Views, U.view, (v) => { U.view = v; P.saveUi(); P.refresh(); }),
    h('label', { class: 'hub-search' }, ico('search'), h('input', { placeholder: 'Search tasks', value: U.q || '', 'aria-label': 'Search tasks', onchange: (e) => { U.q = e.target.value; P.saveUi(); P.refresh(); } })),
    h('button', { class: 'hub-btn' + (U.filters.length ? ' on' : ''), 'data-tip': 'Filter by any property of the task or of the note it lives in: category, status, org, topic, folder, due, priority, tag and any other property', onclick: (e) => filterPop(e.currentTarget) }, ico('filter'), 'Filter', U.filters.length ? h('b', { text: U.filters.length }) : null),
    h('button', { class: 'hub-btn', 'data-tip': 'Choose the property that orders the tasks, and the direction', onclick: (e) => pickPop(e.currentTarget, 'Sort by', U.sortField, sortItems, (v) => { U.sortField = v; }, true) }, ico('sort'), 'Sort: ' + nameOf(U.sortField, sortItems) + (U.sortDir > 0 ? ' ↑' : ' ↓')),
    h('button', { class: 'hub-btn', 'data-tip': 'Group the tasks by any property. A task with several values (tags) appears in each group', onclick: (e) => pickPop(e.currentTarget, 'Group by', U.group, fieldItems, (v) => { U.group = v; }, false) }, ico('group'), 'Group: ' + nameOf(U.group, fieldItems)),
    h('button', { class: 'hub-btn flat', 'data-tip': 'Save the current filters, sort and grouping as a named view', onclick: () => new AskModal(P.app, { title: 'Name this view', placeholder: 'For example: Work, due soon', cta: 'Save', onSubmit: (name) => { U.saved.push({ name, view: U.view, filters: JSON.parse(JSON.stringify(U.filters)), group: U.group, sortField: U.sortField, sortDir: U.sortDir }); P.saveUi(); P.learn('tasks'); P.refresh(); } }).open() }, ico('bookmark'), 'Save view'),
    h('span', { class: 'hub-sp' }), h('span', { class: 'hub-cnt', text: list.length + ' shown' })));
  if (U.filters.length || U.saved.length) p.append(h('div', { class: 'hub-chips hub-gap hub-active hub-cp-active' }, U.filters.map((fl) => h('span', { class: 'hub-fchip' }, h('b', { text: nameOf(fl.f, fieldItems) + ':' }), ' ' + fl.v.join(', '), h('button', { class: 'hub-x', 'aria-label': 'Remove this filter', text: '×', onclick: () => { U.filters = U.filters.filter((x) => x !== fl); P.saveUi(); P.refresh(); } }))), U.saved.length ? saved : null));

  const body = h('div', { class: 'hub-tkbody', 'data-tour': 'tasklist' });
  if (!list.length) body.append(h('div', { class: 'hub-empty' }, ico('check'), U.view === 'done' ? 'Nothing ticked in the last 30 days.' : openAll.length || hiddenList.length ? openAll.length + ' open task' + (openAll.length === 1 ? '' : 's') + ', none match these filters.' : 'No unchecked boxes anywhere in your notes. Everything is in the queue.', U.filters.length ? h('div', null, h('button', { class: 'hub-btn', text: 'Clear the filters', onclick: () => { U.filters = []; P.saveUi(); P.refresh(); } })) : null));
  else {
    const groups = {}, order = [], gdef = fdef(U.group), isNote = gdef[0] === 'note';
    const put = (k, t, meta) => { if (!groups[k]) { groups[k] = { k, items: [], meta }; order.push(k); } groups[k].items.push(t); };
    list.forEach((t) => { const v = gdef[2](t); if (isNote) put(t.n.path, t, t.n); else if (!v.length) put('(none)', t); else v.forEach((x) => put(String(x), t)); });
    if (U.group === 'due') order.sort((a, b) => DUE_ORDER.indexOf(a) - DUE_ORDER.indexOf(b));
    else if (U.group === 'pri') { const ord = ['Highest', 'High', 'Medium', 'Low', 'Lowest', 'No priority']; order.sort((a, b) => ord.indexOf(a) - ord.indexOf(b)); }
    else if (U.group === 'age') order.sort((a, b) => ['This week', 'This month', 'Older than a month'].indexOf(a) - ['This week', 'This month', 'Older than a month'].indexOf(b));
    else if (isNote) order.sort((a, b) => (groups[a].meta.md < groups[b].meta.md ? 1 : -1));
    else order.sort((a, b) => (a === '(none)') - (b === '(none)') || groups[b].items.length - groups[a].items.length);
    order.slice(0, U.limit).forEach((k) => {
      const g = groups[k], n = g.meta, open = U.open[k], shown = open || !isNote ? g.items.slice(0, isNote ? 99 : 40) : g.items.slice(0, 6), stale = isNote && dayDiff(today, n.md) > 30;
      let prog = null;
      if (isNote) { const tot = every.filter((t) => t.n.path === n.path && (t.state === 'open' || t.state === 'done')), dn = tot.filter((t) => t.state === 'done').length; prog = tot.length ? Math.round((100 * dn) / tot.length) : 0; }
      const lv = g.items.filter((t) => !isHidden(t) && t.state === 'open');
      const card = h('div', { class: 'hub-tkg hub-cp-grp' + (stale ? ' stale' : '') },
        h('div', { class: 'hd' }, isNote ? h('a', { class: 'hub-wl ti', text: n.t, onclick: () => openNote(n) }) : h('b', { class: 'ti', text: (gdef[0] === 'tag' && k !== '(none)' ? '#' : '') + k }), isNote && n.pc ? chip(n.pc, hueCat(n.pc)) : null,
          h('span', { class: 'hub-muted hub-small', text: g.items.length + (U.view === 'done' ? ' done' : ' open') + (isNote ? ' · ' + (stale ? 'untouched ' : 'modified ') + rel(n.md) : '') }),
          prog !== null ? h('span', { class: 'hub-mini-prog', 'data-tip': prog + '% of the boxes in this note are ticked' }, h('i')) : null, h('span', { class: 'hub-sp' }),
          isNote && lv.length && U.view !== 'done' ? h('button', { class: 'hub-btn', text: 'Copy all to queue', onclick: async () => { const undo = await pullAllIn(lv); toast('Copied ' + lv.length + ' tasks to the queue', async () => { await undo(); again(); }); again(); } }) : null,
          isNote && U.view !== 'done' ? h('button', { class: 'hub-btn flat', text: P.ui.tk.hiddenNotes[n.path] ? 'Show list' : 'Hide list', onclick: () => { if (P.ui.tk.hiddenNotes[n.path]) delete P.ui.tk.hiddenNotes[n.path]; else P.ui.tk.hiddenNotes[n.path] = todayKey(); P.saveUi(); again(); } }) : null),
        h('ul', { class: 'hub-rows hub-tkl' }, shown.map((t) => taskRow(t, again, !isNote, U.view))),
        isNote && g.items.length > 6 ? h('button', { class: 'hub-btn flat', text: open ? 'Show fewer' : 'Show all ' + g.items.length, onclick: () => { U.open[k] = !open; P.saveUi(); P.refresh(); } }) : null);
      if (prog !== null) card.querySelector('.hub-mini-prog i').setCssProps({ '--v': prog + '%' });
      body.append(card);
    });
    if (order.length > U.limit) body.append(h('div', { class: 'hub-more' }, 'Showing ' + U.limit + ' of ' + order.length + ' groups', h('button', { class: 'hub-btn', text: 'Show 20 more', onclick: () => { U.limit += 20; P.saveUi(); P.refresh(); } })));
  }
  p.append(body);
  return p;
}
