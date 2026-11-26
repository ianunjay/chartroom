/* ---------- capture you can see: the composer, what you just captured, where it all lives, and the queue ----------
   Everything here is plain rules and file edits. No assistant or AI model is called by capture. */
const NO_AI_TIP = 'Capture reads your words with simple rules on your device (dates like tomorrow or @fri, ~15m, !low, #tag) and writes plain lines into your own notes. No assistant or AI model is called.';
const queueSections = () => { const out = []; P.store.tasks.forEach((t) => { if (t.section && out.indexOf(t.section) < 0) out.push(t.section); }); return out.length ? out : ['Projects']; };
function noteCategories() {
  const m = {}; P.store.notes().forEach((n) => { if (n.pc) m[n.pc] = (m[n.pc] || 0) + 1; });
  const list = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 14);
  captureKinds().map((k) => k.category).filter(Boolean).forEach((c) => { if (list.indexOf(c) < 0) list.unshift(c); });
  return list;
}
/* A new category becomes one more button in the capture kinds, saved as a setting you set yourself. */
async function addCaptureKind(name) {
  const n = String(name || '').trim(); if (!n) return;
  const S = P.settings, lines = String(S.captureKinds || '').split('\n').filter(Boolean);
  if (!lines.some((l) => (l.split('|')[1] || l.split('|')[0]).trim().toLowerCase() === n.toLowerCase())) lines.push(n + ' | ' + n);
  S.captureKinds = lines.join('\n'); P.inferred.delete('captureKinds'); await P.savePlugin();
}
function describeComposer(v, C) {
  const t = String(v || '').trim();
  if (C.as === 'task') {
    const pc = parseCapture(t ? 't: ' + t : 't: a task'), task = Object.assign({}, pc, { due: C.due || pc.due, min: C.min || pc.min, energy: C.energy || pc.energy });
    return 'Will add to your queue (' + P.settings.readyPath + '), project "' + (C.section || sectionFor(pc.tag)) + '"' + (!C.section && !pc.tag ? ' (Decide later: pick a project below)' : '') + ': ' + describeTask(task);
  }
  if (C.as === 'note') return 'Will create a new note' + (C.cat ? ' in the category ' + C.cat : '') + '. Its first line is what you typed.';
  const qs = parseQuoteLine(t); if (qs) return 'Will add a quote' + (qs.who ? ' by ' + qs.who : '') + ' to ' + quotesPath() + ', a note Chartroom owns. Your other notes are not changed.';
  const pc = parseCapture(t);
  return pc.task ? 'Will add a task to your queue: ' + describeTask(pc) : 'Will add a dated line to ' + P.settings.inboxPath + '. Pick Task or Note to file it somewhere more specific.';
}
const CAPTURE_EXAMPLES = ['call Sam tomorrow ~15m !low', 'buy seeds @fri #home', 'pay rent yesterday', 'Rewatch the talk on slow software', 't: send the invoice in 3 days'];
const CAPTURE_SYNTAX = [
  ['Plain text', 'Goes to your inbox as a dated line. Sort it later.', 'Try the talk on slow software'],
  ['t: at the start', 'Makes it a task in your queue, whatever else it says.', 't: call the printer'],
  ['~15m   ~1h', 'How long it takes.', 'write the onboarding copy ~20m'],
  ['!low   !med   !high', 'How much energy it needs.', 'fix the zoom jitter !high ~1h'],
  ['@fri   @tomorrow   @+3d   @2026-11-04   @nov5   @eow', 'A due date. Anything with a marker becomes a task.', 'send the invoice @fri'],
  ['today   tomorrow   yesterday   in 3 days   next week', 'Plain-word dates. They set the due date once it is a task, and are removed from the text.', 'pay rent yesterday ~5m'],
  ['quote: text, author', 'Adds the quote to one Quotes note that Chartroom owns. The Quotes tab in Garden shows them as cards.', 'quote: Less, but better, Dieter Rams'],
  ['#home   #studio', 'A tag. If it matches a section in your queue note, the task is filed there.', 'order seeds @fri #home']
];
/* The capture box. Type one line and press Enter: that is all most captures need. Everything else is optional. */
function captureComposer() {
  const C = P.ui.comp, box = h('div', { class: 'hub-comp hub-cp-comp' });
  const inp = h('input', { placeholder: 'A thought, /task, /movie, @person… then press Enter', 'aria-label': 'Capture', onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); } });
  const ui = v8cMount(inp, { mode: 'capture', useLegacy: () => C.as !== 'inbox' || !!(C.due || C.min || C.energy) }); /* v8c: kinds, live preview, @people, + property (71-c-ui.js) */
  const hint = h('div', { class: 'hub-explain' }), opts = h('div', { class: 'hub-compopts' }), seen = h('div', { class: 'hub-seen' }), helpBox = h('div', { class: 'hub-capsyntax' });
  const set = (k, v) => { C[k] = v; P.saveUi(); draw(); };
  const pickBtn = (label, on, run, tip) => h('button', { class: 'hub-btn' + (on ? ' on' : ''), text: label, 'data-tip': tip || null, onclick: run });
  const row = (label, kids) => h('div', { class: 'hub-comprow' }, h('span', { class: 'lb', text: label }), h('div', { class: 'hub-chips' }, kids));
  const toggle = (k, v) => () => set(k, C[k] === v ? (typeof v === 'number' ? 0 : '') : v);
  const fill = (text) => { inp.value = text; draw(); inp.focus(); };
  async function submit() {
    const v = inp.value.trim(); if (!v) return;
    if (await ui.submit()) { C.saved = null; P.saveUi(); draw(); return; } /* v8c: a prefix, @person or key:value line is filed by the shared parser */
    await guarded('capture', async () => {
      const res = await captureText(v, { as: C.as === 'inbox' ? undefined : C.as, due: C.due, min: C.min, energy: C.energy, section: C.section, category: C.cat });
      /* every capture starts fresh, so a quick thought never becomes a task by accident */
      C.as = 'inbox'; C.due = ''; C.min = 0; C.energy = ''; C.open = false;
      if (res) C.saved = { kind: res.kind, section: res.section || '', path: (res.kind === 'task' ? P.settings.readyPath : (res.kind === 'note' || res.kind === 'quote') && res.file ? res.file.path : P.settings.inboxPath) || (res.file && res.file.path) || (res.path || ''), line: res.line || '', text: v.slice(0, 80) };
      P.saveUi(); inp.value = ''; draw();
    });
  }
  const understood = () => {
    const t = inp.value.trim(); seen.empty();
    if (ui.owns()) return; /* v8c: the preview under the box shows what will be written */
    if (!t) return; /* v8c shows the one set of Try examples under the box */
    const qq = C.as === 'inbox' ? parseQuoteLine(t) : null;
    if (qq) { add(seen, [h('span', { class: 'hub-cp-lb', text: 'Detected' }), h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Quote' }), qq.who ? h('span', { class: 'hub-chip', 'data-hue': 'stone', text: 'by ' + qq.who }) : null, h('span', { class: 'hub-faint hub-small', text: '→ ' + quotesPath() })]); return; }
    const pc = C.as === 'task' ? parseCapture('t: ' + t) : parseCapture(t), chips = [];
    const isTask = C.as === 'task' || (C.as !== 'note' && pc.task), due = C.due || pc.due, min = C.min || pc.min, en = C.energy || pc.energy;
    chips.push(h('span', { class: 'hub-chip', 'data-hue': C.as === 'note' ? 'sage' : isTask ? 'teal' : 'butter', text: C.as === 'note' ? 'New note' : isTask ? 'Task' : 'Inbox line' }));
    if (isTask) {
      if (due) chips.push(h('span', { class: 'hub-chip', 'data-hue': dayDiff(due, todayKey()) < 0 ? 'rose' : 'sky', text: 'due ' + dateWords(due) }));
      if (min) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: min + ' min' })); if (en) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: en + ' energy' }));
      if (pc.tag) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: '#' + pc.tag })); chips.push(h('span', { class: 'hub-faint hub-small', text: '→ ' + (C.section || sectionFor(pc.tag)) }));
    } else if (C.as === 'note' && C.cat) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: C.cat }));
    let who = null;
    try { const low = ' ' + t.toLowerCase() + ' '; const hit = typeof peopleList === 'function' ? peopleList().find((s) => { const f = String(s.title || '').split(/\s+/)[0].toLowerCase(); return f.length > 2 && low.indexOf(' ' + f) >= 0 && /[\s.,;:!?]/.test(low.charAt(low.indexOf(' ' + f) + f.length + 1) || ' '); }) : null; if (hit) who = hit.title; } catch (e) { who = null; }
    if (who) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'rose', text: '@ ' + who, 'data-tip': 'This looks like someone in People' }));
    add(seen, [h('span', { class: 'hub-cp-lb', text: 'Detected' })].concat(chips));
  };
  function draw() {
    opts.empty(); hint.empty(); helpBox.empty(); understood();
    if (moreBtn) moreBtn.textContent = C.open || C.as !== 'inbox' ? 'Fewer options' : 'More options'; if (helpBtn) helpBtn.textContent = C.help ? 'Hide help' : 'What can I type?';
    if (C.help) add(helpBox, [h('div', { class: 'hub-sub3', text: 'What you can type. Click a row to try it' })].concat(CAPTURE_SYNTAX.map(([k, d, ex]) => h('button', { class: 'hub-synrow', onclick: () => fill(ex) }, h('code', { text: k }), h('span', { class: 'hub-muted', text: d }), h('span', { class: 'hub-faint hub-small', text: 'e.g. ' + ex })))));
    const showOpts = C.open || C.as !== 'inbox' || C.due || C.min || C.energy;
    if (showOpts) {
      const rows = [row('Save it as', [['inbox', 'Automatic', 'Plain text goes to the inbox. A date, ~15m, !low or #tag makes it a task'], ['task', 'Task', 'Always a checkbox in your queue note'], ['note', 'Note', 'A new note with a category']].map(([v, l, tip]) => pickBtn(l, C.as === v, () => set('as', v), tip)))];
      if (C.as === 'task' || C.due || C.min || C.energy) {
        rows.push(row('Due', [pickBtn('Today', C.due === key(dateFromToday(0)), toggle('due', key(dateFromToday(0)))), pickBtn('Tomorrow', C.due === key(dateFromToday(1)), toggle('due', key(dateFromToday(1)))), pickBtn('Yesterday', C.due === key(dateFromToday(-1)), toggle('due', key(dateFromToday(-1))), 'A date in the past: it shows as overdue'),
          h('input', { type: 'date', class: 'hub-date-in', value: C.due || '', 'aria-label': 'Pick a due date', onchange: (e) => set('due', e.target.value) }), C.due ? h('span', { class: 'hub-faint hub-small', text: dateWords(C.due) }) : null]));
        rows.push(row('Time and energy', [15, 30, 60, 90].map((m) => pickBtn(m + ' min', C.min === m, toggle('min', m))).concat(['low', 'med', 'high'].map((e) => pickBtn(e, C.energy === e, toggle('energy', e), 'How much energy it needs')))));
        const sel = h('select', { 'aria-label': 'Queue section', onchange: async (e) => {
          if (e.target.value === '__new') { e.target.value = C.section || ''; new AskModal(P.app, { title: 'New section in your queue', placeholder: 'For example: Home, Studio, Errands', cta: 'Use it', onSubmit: async (v) => { if (v.trim()) set('section', v.trim()); } }).open(); return; }
          set('section', e.target.value);
        } });
        projectOptions(sel, C.section);
        rows.push(row('Project', [sel]));
      } else if (C.as === 'note') {
        const sel = h('select', { 'aria-label': 'Category', onchange: (e) => {
          if (e.target.value === '__new') { e.target.value = C.cat || ''; new AskModal(P.app, { title: 'New category', placeholder: 'For example: Recipes, Ideas, Meetings', cta: 'Add it', onSubmit: async (v) => { if (v.trim()) { await addCaptureKind(v); set('cat', v.trim()); toast('Added the category "' + v.trim() + '". It is saved in Settings, Capture types.'); } } }).open(); return; }
          set('cat', e.target.value);
        } });
        sel.append(h('option', { value: '', text: 'No category', selected: !C.cat ? true : null }));
        noteCategories().concat(C.cat && noteCategories().indexOf(C.cat) < 0 ? [C.cat] : []).forEach((c) => sel.append(h('option', { value: c, text: c, selected: C.cat === c ? true : null })));
        sel.append(h('option', { value: '__new', text: '+ New category…' }));
        rows.push(row('Category', [sel]));
      }
      add(opts, rows);
    }
    const t = inp.value.trim(), pc = parseCapture(t);
    if (ui.owns()) return; /* v8c */
    hint.append(h('span', { text: describeComposer(t, C) }));
    if (C.as === 'inbox' && pc.suggest) hint.append(' ', h('button', { class: 'hub-btn flat', text: 'Make it a task due ' + pc.suggest.label, 'data-tip': 'Files it in your queue with that date, and takes the date words out of the task text', onclick: () => { C.as = 'task'; C.due = pc.suggest.iso; P.saveUi(); draw(); } }));
  }
  inp.addEventListener('input', () => { if (C.saved) { C.saved = null; P.saveUi(); savedBox.empty(); } draw(); });
  const savedBox = h('div', { class: 'hub-capsaved' });
  let moreBtn = null, helpBtn = null;
  if (C.saved) {
    const s = C.saved;
    add(savedBox, [ico('check'), h('span', { text: s.kind === 'task' ? 'Saved to your queue' + (s.path ? ' (' + s.path + ')' : '') + (s.section ? ', section ' + s.section : '') : s.kind === 'note' ? 'Created the note ' + s.path : s.kind === 'quote' ? 'Saved the quote to ' + s.path : 'Saved to your inbox' + (s.path ? ' (' + s.path + ')' : '') }), h('span', { class: 'hub-sp' }),
      (s.path ? h('button', { class: 'hub-btn', text: 'Open', onclick: () => openFilePath(s.path, s.line || null) }) : null), h('button', { class: 'hub-btn flat', 'aria-label': 'Dismiss', text: '×', onclick: () => { C.saved = null; P.saveUi(); savedBox.empty(); } })]);
  }
  draw();
  add(box, [h('div', { class: 'hub-cbig' }, h('span', { class: 'hub-cp-pen' }, ico('pen')), inp, caMic(inp), h('button', { class: 'hub-btn pri', 'aria-label': 'Save capture', onclick: submit }, 'Save', h('kbd', { text: '\u21b5' }))), savedBox, ui.root,
    h('div', { class: 'hub-compbar' }, seen, h('span', { class: 'hub-chips' }, moreBtn = h('button', { class: 'hub-btn flat', text: C.open || C.as !== 'inbox' ? 'Fewer options' : 'More options', 'data-tip': 'Choose task or note, a date, time, energy, section or category yourself', onclick: () => set('open', !(C.open || C.as !== 'inbox')) }), helpBtn = h('button', { class: 'hub-btn flat', text: C.help ? 'Hide help' : 'What can I type?', 'data-tip': 'A short list of everything the capture box understands, with examples you can click', onclick: () => set('help', !C.help) }),
      h('span', { class: 'hub-chip hub-cp-noai', 'data-hue': 'sage', text: 'Rules, not AI', 'data-tip': NO_AI_TIP }))), helpBox, opts, hint]);
  return box;
}

/* ----- what you just captured, and exactly where it went ----- */
const CAPTURE_WHERE = { task: 'Queue', inbox: 'Inbox', note: 'New note', quote: 'Quote' };
function recentCaptures(limit) {
  if (typeof b1RecentCards === 'function') return b1RecentCards(limit); /* b1: cards that follow what became of each capture */
  const list = (P.ui.recent || []).slice(0, limit || 8), rows = h('ul', { class: 'hub-rows' });
  list.forEach((e) => rows.append(h('li', null, chip(CAPTURE_WHERE[e.kind] || e.kind, e.kind === 'task' ? 'teal' : e.kind === 'note' || e.kind === 'quote' ? 'sage' : 'butter'),
    h('span', { class: 'tx wrap' }, h('span', { text: e.text }), h('div', { class: 'hub-faint hub-small', text: (e.kind === 'task' ? 'In ' + e.path + (e.section ? ', section ' + e.section : '') : e.kind === 'note' || e.kind === 'quote' ? e.path : 'In ' + e.path) + ' · ' + rel(String(e.at).slice(0, 10)) })),
    e.due ? chip(dateWords(e.due), dayDiff(e.due, todayKey()) < 0 ? 'rose' : 'sky') : null,
    h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Open', 'data-tip': 'Open the note this was saved in, at that line', onclick: () => openFilePath(e.path, e.line || null) })))));
  if (!list.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'Nothing captured yet. What you capture is listed here, with where it went.' })));
  return section({ hue: 'butter', icon: 'inbox', title: 'Just captured', tour: 'recent', count: (P.ui.recent || []).length || null, body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: 'The last 30 captures. Undo from the notice removes the line and this entry.' }),
    (P.ui.recent || []).length ? h('button', { class: 'hub-btn flat', text: 'Clear list', 'data-tip': 'Clears this list only. Your notes are not touched', onclick: () => { const prev = P.ui.recent; P.ui.recent = []; P.saveUi(); toast('Cleared the list', () => { P.ui.recent = prev; P.saveUi(); P.refresh(); }); P.refresh(); } }) : null)] });
}

/* ----- the notes Chartroom writes to, one click away ----- */
function filesPanel(bare) { /* n6: bare returns just the rows, for the Files popover on Capture */
  const S = P.settings, open = P.store.tasks.filter((t) => !t.done), secs = queueSections().length;
  const items = [
    ['Inbox', S.inboxPath, P.store.inbox.length + ' line' + (P.store.inbox.length === 1 ? '' : 's'), 'Every plain capture lands here as a dated line'],
    ['Queue', S.readyPath, open.length + ' open task' + (open.length === 1 ? '' : 's') + ' in ' + secs + ' section' + (secs === 1 ? '' : 's'), 'Tasks made by capture, in sections. Up next picks from here'],
    ['Archive', S.archivePath, '', 'Inbox lines you archived', 'Created the first time you archive an inbox line'],
    ['Reading log', 'Reading log.md', '', 'One takeaway for each thing you finished reading']
  ];
  const rows = h('ul', { class: 'hub-rows' });
  items.forEach(([name, path, count, tip, missing]) => { const f = P.store.fileAt(path); rows.append(h('li', null, h('span', { class: 'tx wrap' }, h('b', { text: name }), h('div', { class: 'hub-faint hub-small', text: path + (count ? ' · ' + count : '') })),
    f ? h('button', { class: 'hub-btn', text: 'Open', 'data-tip': tip, onclick: () => openFilePath(path, null) }) : h('span', { class: 'hub-faint hub-small', text: missing || 'Not created yet' }))); });
  if (bare) return rows;
  return section({ hue: 'sky', icon: 'layers', title: 'Where your captures live', tour: 'files', body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: 'Plain notes in your vault. Edit them any time.' }))] });
}

/* ----- the queue, as a list you can see and tick ----- */
function queueSection(B, limit, bare) { /* n6: bare returns [list, footer] without the box, for the Capture pipeline */
  const open = P.store.tasks.filter((t) => !t.done), today = todayKey(), box = h('div');
  /* What you just added comes first, so it never hides at the bottom of a long queue. Then dated tasks, soonest first. */
  const recentTexts = new Set((P.ui.recent || []).filter((e) => e.kind === 'task').slice(0, 5).map((e) => e.text));
  const fresh = open.filter((t) => recentTexts.has(t.text)), rest = open.filter((t) => !recentTexts.has(t.text));
  const ordered = limit ? rest.slice().sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0) : rest;
  const shown = limit ? ordered.slice(0, Math.max(0, limit - fresh.length)) : ordered;
  const bySec = {}; if (fresh.length) bySec['Just added'] = fresh; shown.forEach((t) => { (bySec[t.section || 'Unsorted'] = bySec[t.section || 'Unsorted'] || []).push(t); });
  Object.keys(bySec).forEach((sec) => {
    const rows = h('ul', { class: 'hub-rows' });
    bySec[sec].forEach((t) => rows.append(h('li', null,
      h('button', { class: 'hub-tickbtn', 'aria-label': 'Mark done: ' + t.text, 'data-tip': 'Tick it off. Undo is in the notice', onclick: async () => { const undo = await P.store.setTaskDone(t, true); P.logDone(t.text); P.refresh(); toast('Done: ' + t.text, async () => { await undo(); P.refresh(); }); } }),
      h('span', { class: 'tx wrap' }, h('span', { text: t.text }), h('div', { class: 'hub-faint hub-small', text: (t.start ? 'Start: ' + plainText(t.start) + ' · ' : '') + 'Section ' + (t.section || 'none') })),
      t.due ? chip(dateWords(t.due), dayDiff(t.due, today) < 0 ? 'rose' : dayDiff(t.due, today) === 0 ? 'butter' : 'sky') : null, chip(t.min + ' min', 'stone'),
      h('span', { class: 'acts' }, h('button', { class: 'hub-btn flat', text: 'Open', 'data-tip': 'Open the queue note at this line', onclick: () => openFilePath(P.settings.readyPath, t.line) })))));
    box.append(h('div', { class: 'hub-sub3', text: sec + ' · ' + bySec[sec].length }), rows);
  });
  if (!open.length) box.append(h('div', { class: 'hub-empty' }, ico('check'), 'Your queue is empty. Capture a task above and it appears here.'));
  if (bare) return [box, h('div', { class: 'hub-foot' }, h('span', { text: limit && open.length > limit ? 'Showing ' + limit + ' of ' + open.length + '. Done ones leave this list' : 'Tasks you captured, in ' + P.settings.readyPath }), h('span', { class: 'hub-chips' }, h('button', { class: 'hub-btn', text: 'Open Tasks', 'data-tip': 'Opens the Tasks page on its Queue view, the same list with every section', onclick: () => i6Go(B, 'tasks', { tkView: 'queue', from: { page: 'capture', label: 'Capture', tab: 'capture' } }) }), h('button', { class: 'hub-btn', text: 'Open the queue note', 'data-tip': 'Open ' + P.settings.readyPath + ' itself', onclick: () => openFilePath(P.settings.readyPath, null) })))];
  return section({ hue: 'teal', icon: 'check', title: 'Your queue', tour: 'queue', count: open.length + ' open', body: [box, h('div', { class: 'hub-foot' }, h('span', { text: limit && open.length > limit ? 'Showing ' + limit + ' of ' + open.length : 'Tasks you captured, in ' + P.settings.readyPath }),
    h('span', { class: 'hub-chips' }, limit && open.length > limit ? h('button', { class: 'hub-btn', text: 'See all', onclick: () => { P.ui.tk.view = 'queue'; P.saveUi(); B.go('tasks'); } }) : null, h('button', { class: 'hub-btn', text: 'Open the queue note', onclick: () => openFilePath(P.settings.readyPath, null) })))] });
}
