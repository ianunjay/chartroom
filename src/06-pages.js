/* ---------- pages ---------- */
const PAGE_DEFS = [
  ['home', 'Home', 'home', 'sky', ''], ['capture', 'Capture', 'inbox', 'butter', ''], ['write', 'Write', 'pen', 'butter', ''], ['tasks', 'Tasks', 'check', 'sage', ''], ['search', 'Search', 'search', 'sky', ''],
  ['library', 'Library', 'layers', 'teal', 'Notes'], ['garden', 'Garden', 'bulb', 'sage', 'Notes'], ['people', 'People', 'users', 'rose', 'Life'],
  ['review', 'Review', 'calcheck', 'rose', 'Look back'], ['assistant', 'Assistant', 'spark', 'sky', 'More'], ['learn', 'Learn', 'cap', 'butter', 'More']
];
const pagesNow = () => PAGE_DEFS.filter((p) => p[0] === 'home' || (P.settings.hiddenPages || []).indexOf(p[0]) < 0);

function section(o) {
  const sec = h('section', { class: 'hub-sec', 'data-hue': o.hue, 'data-tour': o.tour });
  const hd = h('div', { class: 'hd' }, ico(o.icon), h('h2', { text: o.title }), o.count != null ? (o.countGo ? h('button', { class: 'ct hub-j6-ct', text: o.count, 'aria-label': o.count + '. ' + o.countGo[0], 'data-tip': o.countGo[0], onclick: o.countGo[1] }) : h('span', { class: 'ct', text: o.count })) : null, h('div', { class: 'ctl' }, o.ctl));
  sec.append(hd, h('div', { class: 'bd' }, o.body));
  return sec;
}
class AskModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const input = h('input', { type: 'text', class: 'hub-askin', placeholder: this.o.placeholder || '', 'aria-label': this.o.title });
    input.value = this.o.value || '';
    const go = () => { const v = input.value.trim(); if (!v) return; this.close(); this.o.onSubmit(v); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    el.append(h('h2', { text: this.o.title }), input, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: this.o.cta || 'Save', onclick: go })));
    window.setTimeout(() => { input.focus(); input.select(); }, 30);
  }
  onClose() { this.contentEl.empty(); }
}
const inboxCount = () => P.store.inbox.length + inboxNotes().length;

/* Capture types come from settings: "Label | category | status (optional) | type (optional)", one per line. */
const typeExtra = (t) => (t ? ['type:', '  - "[[' + t + ']]"'] : []);
function captureKinds() {
  const kinds = [{ label: 'Line to inbox', line: true, help: 'Appends one dated line to ' + P.settings.inboxPath + '. The default. Nothing to sort at capture time.' }];
  String(P.settings.captureKinds || '').split('\n').forEach((l) => {
    const p = l.split('|').map((x) => x.trim());
    if (!p[0]) return;
    kinds.push({ label: p[0], category: p[1] || '', status: p[2] || '', type: p[3] || '', help: 'Creates a note' + (p[1] ? ' with category ' + p[1] : '') + (p[3] ? ', type ' + p[3] : '') + (p[2] ? ' and status ' + p[2] : '') + '.' });
  });
  return kinds;
}
async function newNoteFlow(k) {
  new AskModal(P.app, { title: 'New ' + k.label.toLowerCase(), placeholder: 'A few words', cta: 'Create', onSubmit: async (title) => {
    const f = await P.store.createNote({ title, category: k.category, status: k.status, extra: typeExtra(k.type) });
    P.refresh();
    await P.app.workspace.getLeaf(false).openFile(f);
  } }).open();
}
/* The Journal pill: one new note from your "Journal Template" (found by name, in any folder), named Journal and today's date. If today's note is already there it is opened, never replaced. */
async function openJournal() {
  try {
    const path = normalizePath('Journal ' + todayKey() + '.md');
    let f = P.app.vault.getAbstractFileByPath(path);
    if (!f) {
      const tpl = P.app.vault.getMarkdownFiles().find((x) => x.basename.toLowerCase() === 'journal template');
      let body = tpl ? await P.app.vault.read(tpl) : '---\ncategories:\n  - "[[Journal]]"\n---\n## What happened today?\n\n## What am I feeling?\n\n## What do I want tomorrow to look like\n';
      body = body.replace(/\{\{date\}\}/g, todayKey()).replace(/\{\{title\}\}/g, 'Journal ' + todayKey());
      if (/^modified:.*$/m.test(body)) body = body.replace(/^modified:.*$/m, 'modified: ' + isoNow());
      if (!/^created:/m.test(body)) body = body.replace(/^---\r?\n/, '---\ncreated: ' + isoNow() + '\n');
      f = await P.app.vault.create(path, body);
      P.store.invalidate(); P.mine.add(f.path); P.learn('note'); P.refresh();
      toast('Created "' + f.basename + '" from ' + (tpl ? tpl.basename : 'a built-in journal layout') + '.');
    }
    await P.app.workspace.getLeaf(false).openFile(f);
  } catch (e) { toast('Could not open the journal: ' + ((e && e.message) || String(e))); }
}
function quickActions() {
  return [['book', 'Journal', 'butter', { kind: 'daily' }], ['calcheck', 'Weekly review', 'sage', { kind: 'weekly' }], ['search', 'Search', 'sky', { kind: 'search' }], ['plus', 'Log something', 'rose', { kind: 'log' }]].concat((P.settings.workFolder || '').trim() ? [['briefcase', 'Work', 'teal', { kind: 'work' }]] : []);
}
function runQuick(spec, capIn) {
  const run = (id) => { try { if (!P.app.commands.executeCommandById(id)) toast('That command is not available: ' + id); } catch (e) { toast('Could not run ' + id); } };
  if (spec.kind === 'capture') capIn && capIn.focus();
  else if (spec.kind === 'daily') openJournal();
  else if (spec.kind === 'search') openSearch('');
  else if (spec.kind === 'weekly') P.store.openWeekly();
  else if (spec.kind === 'log') b1OpenLog();
  else if (spec.kind === 'work') openPageTab('library', 'work');
  else if (spec.kind === 'note') newNoteFlow(spec.k);
}

/* ----- Home ----- */
function pickBlock() {
  const U = P.ui, wrap = h('div', { class: 'hub-pickwrap' });
  const { open, fits } = fitsNow();
  const left = h('div');
  if (U.focus) {
    left.append(focusCard());
  } else if (!fits.length) {
    left.append(h('div', { class: 'hub-pick' }, h('span'), h('div', { class: 't', text: open.length ? 'Nothing ready fits this window.' : 'The queue is empty.' }),
      h('div', { class: 'm', text: open.length ? 'Pick more minutes or more energy, or add a short task on the Capture page.' : 'Add tasks to ' + P.settings.readyPath + ', or turn an inbox item into a task.' }),
      h('div', { class: 'ln' })));
  } else {
    const t = fits[U.skip % fits.length];
    const cb = h('input', { type: 'checkbox', class: 'hub-cb', 'aria-label': 'Mark done' });
    cb.addEventListener('change', async () => { if (!cb.checked) return; const undo = await P.store.setTaskDone(t, true); P.refresh(); toast('Marked done', async () => { await undo(); P.refresh(); }); });
    left.append(h('div', { class: 'hub-pick' }, cb, h('div', { class: 't', text: t.text }),
      h('div', { class: 'm', text: t.min + ' min · ' + ['', 'low', 'medium', 'high'][t.energy] + ' energy · ' + t.project }),
      t.start ? h('div', { class: 'st' }, h('b', { text: 'Start' }), plainText(t.start)) : null,
      h('div', { class: 'ln' }, h('button', { class: 'hub-btn pri', 'data-tip': 'Start a timer for this task\'s minutes', onclick: () => focusStart(t) }, ico('play'), 'Start ' + t.min + ' min'), h('a', { class: 'hub-link', text: 'Not this one', onclick: () => { U.skip++; P.refresh(); } }),
        h('span', { class: 'hub-muted', text: (fits.length - 1) + ' more fit this window' }),
        h('a', { class: 'hub-link', text: 'Open the queue', onclick: () => { const f = P.store.fileAt(P.settings.readyPath); if (f) P.app.workspace.getLeaf(false).openFile(f); } }))));
  }
  const today = todayKey(), tl = P.store.tasks.filter((t) => t.due === today);
  const todayEl = h('div', { class: 'hub-today' }, h('h3', { text: 'Today' }));
  if (!tl.length) todayEl.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing scheduled. Add [due:: ' + today + '] to a task to see it here.' }));
  else todayEl.append(h('ul', { class: 'hub-tl' }, tl.map((t) => h('li', { class: t.done ? 'done' : '' },
    h('input', { type: 'checkbox', class: 'hub-cb', checked: t.done ? true : null, 'aria-label': t.text, onchange: async (e) => { const undo = await P.store.setTaskDone(t, e.target.checked); P.refresh(); toast(e.target.checked ? 'Marked done' : 'Reopened', async () => { await undo(); P.refresh(); }); } }),
    h('span', { class: 't', text: t.text }), h('span', { class: 'd', text: t.min + ' min' })))));
  wrap.append(left, todayEl);
  return wrap;
}
function triageRows(limit, showLines) {
  if (typeof b1TriageRows === 'function') return b1TriageRows(limit, showLines); /* b1: cards, a kind picker, and a link to whatever was made */
  const rows = h('ul', { class: 'hub-rows' }), first = STATUS_ORDER[1] || STATUS_ORDER[0], second = STATUS_ORDER[2] || first;
  (showLines ? P.store.inbox.slice(0, limit) : []).forEach((it) => rows.append(h('li', null,
    h('span', { class: 'tx wrap' }, it.date ? h('span', { class: 'hub-muted hub-small', text: rel(it.date) + '  ' }) : null, it.text),
    h('span', { class: 'acts' },
      h('button', { class: 'hub-btn', text: 'Task', onclick: () => guarded('triage:' + it.text, async () => { const undo = await P.store.addTask({ text: it.text, min: 30, energy: 'med', section: 'Prep', tag: 'prep' }); const undo2 = await P.store.removeInboxItem(it); P.learn('triage'); P.refresh(); toast('Added to the queue', async () => { await undo(); await undo2(); P.refresh(); }); }) }),
      h('button', { class: 'hub-btn', text: 'Note', onclick: () => guarded('triage:' + it.text, async () => { const f = await P.store.createNote({ title: it.text.slice(0, 80), category: 'Ideas', status: first }); const undo2 = await P.store.removeInboxItem(it); P.learn('triage'); P.refresh(); toast('Created a note', async () => { await P.app.vault.trash(f, true); await undo2(); P.store.invalidate(); P.refresh(); }); }) }),
      h('button', { class: 'hub-btn', text: 'Archive', onclick: () => guarded('triage:' + it.text, async () => { const undo = await P.store.archiveInboxItem(it); P.learn('triage'); P.refresh(); toast('Moved to the archive', async () => { await undo(); P.refresh(); }); }) })))));
  inboxNotes().slice(0, Math.max(0, limit - (showLines ? Math.min(limit, P.store.inbox.length) : 0))).forEach((n) => rows.append(h('li', null,
    h('span', { class: 'tx' }, h('span', { class: 'hub-muted hub-small', text: rel(n.cr) + '  ' }), cell(n, 't')), n.pc ? chip(n.pc, hueCat(n.pc)) : null,
    h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Move to…', 'data-tip': 'Choose a status for this note', onclick: (e) => pop(e.currentTarget, (p) => {
      STATUS_ORDER.filter((x) => x !== n.s).forEach((x) => p.append(h('button', { class: 'hub-btn flat start', text: x, onclick: async () => { closePop(); let undo; try { undo = await P.store.setStatus(n, x); } catch (err) { return; } P.learn('triage'); P.refresh(); toast('Moved to ' + x, async () => { await undo(); P.refresh(); }); } })));
    }) })))));
  if (!rows.children.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'Inbox is empty. Capture a thought and it lands here to sort.' })));
  return rows;
}
/* Home is a list of sections. Each can be hidden, moved to another column, reordered or collapsed (Customize). */
const HOME_REG = [
  { id: 'coach', label: 'Next best step', col: 'top', tip: 'One suggestion from your vault: sort the inbox, prepare tasks, start the weekly review. Something else shows the next idea. Hide it here, or in Settings', build: (B) => (P.settings.showCoach !== false ? coachStrip(B) : null) },
  { id: 'rhythm', label: 'Your rhythm', col: 'top', tip: 'Today\'s Write, Read and Finish rings, and your streak of days you wrote or finished a task. Click a ring for the goals and stats', build: (B) => v8hRhythmSection(B) },
  { id: 'start', label: 'Start here', col: 'top', tip: 'Three small first steps. Goes away once you have done them, or when you dismiss it', build: (B) => {
    const L = P.ui.learn;
    const steps = [['capture', 'Capture one thought', 'Type it in the bar at the top of Home, or press Enter on the Capture page', 'capture'], ['triage', 'Sort one inbox line', 'Turn a line into a task or a note, or send it to the archive', 'capture'], ['write', 'Write fifty words', 'Freewrite for a minute on the Write page. It becomes a new note', 'write']];
    if (L.startDismissed || Object.keys(L.done).length >= 6 || steps.every((x) => L.done[x[0]])) return null; /* gone once all three are done, as the tip says */
    const rows = h('ul', { class: 'hub-rows' });
    steps.forEach(([id, t, d, pg]) => { const done = !!L.done[id]; rows.append(h('li', null, h('span', { class: 'hub-tick' + (done ? ' on' : '') }, done ? ico('check') : null), h('span', { class: 'tx wrap' }, h('b', { text: t }), h('div', { class: 'hub-muted hub-small', text: d })), done ? chip('done', 'sage') : h('button', { class: 'hub-btn', text: 'Go', onclick: () => (id === 'triage' ? n6Go(B, 'sort', 'home') : id === 'capture' ? i6Go(B, 'capture', { tab: 'capture', from: { page: 'home', label: 'Home' } }) : B.go(pg)) }))); });
    return section({ hue: 'sky', icon: 'spark', title: 'Start here', count: steps.filter((x) => L.done[x[0]]).length + ' of 3', body: rows, ctl: h('button', { class: 'hub-btn flat', text: 'Dismiss', 'data-tip': 'Hide this card for good. The Learn page keeps every mission, so you can still find these steps there', onclick: () => { L.startDismissed = true; P.saveUi(); P.refresh(); } }) });
  } },
  { id: 'outcomes', label: 'Weekly outcomes', col: 'main', tip: 'Up to three results for the week, with progress from tasks tagged to them', build: (B) => outcomesSection(B) },
  { id: 'upnext', label: 'Up next', col: 'main', off: true, tip: 'One task that fits your time and energy', build: (B) => {
    const U = P.ui;
    return section({ hue: 'sky', icon: 'spark', title: 'Up next', tour: 'upnext', body: pickBlock(),
      ctl: [h('span', { class: 'hub-small', text: 'I have ' }), opts([{ v: 15, l: '15' }, { v: 30, l: '30' }, { v: 60, l: '60' }, { v: 90, l: '90' }], U.mins, (v) => { U.mins = v; U.skip = 0; P.saveUi(); P.refresh(); }),
        h('span', { class: 'hub-small', text: 'min · energy' }), opts([{ v: 1, l: 'low' }, { v: 2, l: 'med' }, { v: 3, l: 'high' }], U.eng, (v) => { U.eng = v; U.skip = 0; P.saveUi(); P.refresh(); })] });
  } },
  { id: 'inbox', label: 'Needs sorting', col: 'main', tip: 'Fresh captures to sort. The same list as the Needs sorting box on the Capture page', build: (B) => section({ hue: 'butter', icon: 'inbox', title: 'Needs sorting', tour: 'inbox', count: inboxCount(), countGo: ['Open Capture on its Needs sorting box, where these ' + inboxCount() + ' are', () => n6Go(B, 'sort', 'home')], body: [triageRows(3, true), h('div', { class: 'hub-foot' }, inboxCount() > 3 ? h('a', { class: 'hub-link', text: inboxCount() - 3 + ' more in the inbox', 'data-tip': 'Open Capture on its Needs sorting box', onclick: () => n6Go(B, 'sort', 'home') }) : h('span', { text: 'Triage in one tap' }), P.settings.aiEverywhere !== false ? h('button', { class: 'hub-btn pri', 'data-tip': 'Ask the assistant to sort your inbox. You approve every change.', onclick: () => P.openAssistant(triageModuleId()) }, ico('spark'), 'Triage') : null)] }) },
  { id: 'continue', label: 'Keep writing', col: 'main', tip: 'Pick up unfinished notes, grow stubs, answer open questions', build: (B) => (P.settings.habits !== false ? continueSection(B) : null) },
  { id: 'pipeline', label: 'Pipeline', col: 'main', collapsed: true, tip: 'Notes with a status, as a small board', build: (B) => {
    const U = P.ui, pst = lensState('pipeline');
    return section({ hue: 'sage', icon: 'board', title: 'Pipeline', tour: 'pipeline', count: lensItems('pipeline', true).length + ' notes with a status', countGo: ['Open the Board tab in Library, where these notes sit in columns by status', () => { U.lensKey = 'pipeline'; pst.view = 'Kanban'; B.go('board'); }],
      body: lensView('pipeline', { compact: true, maxPerCol: 3, go: (pg) => B.go(pg) }),
      ctl: [h('button', { class: 'hub-btn', onclick: () => { U.lensKey = 'pipeline'; pst.view = 'Kanban'; B.go('board'); } }, ico('expand'), 'Open board')] });
  } },
  { id: 'calendar', label: 'Calendar', col: 'side', tip: 'A month at a glance', build: (B) => section({ hue: 'stone', icon: 'calendar', title: 'Calendar', body: calView(true, () => B.go('calendar')), ctl: h('a', { class: 'hub-link hub-small', text: 'Open', onclick: () => B.go('calendar') }) }) },
  { id: 'revisit', label: 'Revisit', col: 'side', off: true, tip: 'A few old notes brought back on purpose. Off by default: the line under the top strip already links to Garden', build: (B) => revisitSection(B) },
  { id: 'reading', label: 'Read next', col: 'side', collapsed: true, tip: 'Your reading list with estimated times', build: (B) => (LENSES.reading ? readingSection(B) : null) },
  { id: 'work', label: 'Work', col: 'bottom', span: 'w4', collapsed: true, tip: 'Recent notes from your work folder', build: (B) => {
    if (!(P.settings.workFolder || '').trim()) return null;
    const work = P.store.notes().filter((n) => inFolder(n, P.settings.workFolder)).sort((a, b) => (a.md < b.md ? 1 : -1)), rw = h('ul', { class: 'hub-rows' });
    work.slice(0, 5).forEach((n) => rw.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't')), n.wt[0] ? chip(n.wt[0], 'teal') : null, h('span', { class: 'rt', text: rel(n.md) }))));
    return section({ hue: 'teal', icon: 'briefcase', title: 'Work', count: work.length, countGo: ['Open the Work tab in Library', () => B.go('work')], body: [rw, h('div', { class: 'hub-foot' }, h('span', { text: 'Latest first' }), h('a', { class: 'hub-link', text: 'Open work', onclick: () => B.go('work') }))] });
  } },
  { id: 'rediscover', label: 'Rediscover', col: 'bottom', span: 'w8', collapsed: true, off: true, tip: 'Old and stalled notes brought back. Hidden by default because Revisit in the Garden now does this on a schedule; turn it on in Customize', build: (B) => resurfaceSection(B) },
  { id: 'learn', label: 'Learn', col: 'bottom', span: 'w4', collapsed: true, tip: 'Missions that teach you the plugin by doing', build: (B) => (!P.ui.learn.dismissed && learnProgress().done < MISSIONS.length ? learnCard(B) : null) }
];
/* The calm Home a fresh install starts with: the loop (capture, sort, do) plus one card that teaches it. Everything else is one click away in Edit layout. Existing layouts are never replaced. */
const HM_STARTER_IDS = ['coach', 'start', 'steps', 'inbox', 'calendar', 'learn'];
const HOME_PRESETS = [
  { id: 'starter', label: 'Starter', tip: 'A calm start: next step, what needs you, the inbox, the calendar and Learn', order: HM_STARTER_IDS.slice() },
  { id: 'everything', label: 'Everything', tip: 'Show every section', order: HOME_REG.map((r) => r.id) },
  { id: 'calm', label: 'Calm', tip: 'Up next, the calendar, the inbox and what to write', order: ['upnext', 'calendar', 'inbox', 'continue'] },
  { id: 'focus', label: 'Focus', tip: 'Just the next step, your goals and the inbox', order: ['rhythm', 'upnext', 'inbox'], col: { rhythm: 'top', upnext: 'main', inbox: 'main' } }
];
/* Home presents the same registry as a calm page: a header, one Today band, then equal cards in columns. Look and feel is stored in P.ui.layout.home (cols, density, desc, hue). */
const HM_WIDE = ['pipeline', 'rediscover', 'continue', 'learn'], HM_TOP = ['coach', 'rhythm', 'start', 'fromyou'];
function hmCfg() {
  const L = layoutOf('home', HOME_REG.map((r) => r.id));
  if (['auto', '1', '2', '3'].indexOf(L.cols2) < 0) L.cols2 = 'auto';
  if (L.density !== 'compact') L.density = 'comfortable';
  L.desc = !!L.desc;
  if (!L.size || typeof L.size !== 'object') L.size = {}; /* v8h: S / M / L per section, set in Edit layout */
  if (HUE_LIST.indexOf(L.hue) < 0) L.hue = 'teal';
  return L;
}
function hmSummary(B) {
  const bits = [];
  let n = 0; try { n = nextSteps(B).length; } catch (e) { n = 0; }
  bits.push(h('button', { class: 'hub-hm-pill' + (n ? ' hot' : ''), 'data-hue': n ? 'rose' : 'sage', 'data-tip': 'Things that need you today: people, routines, the inbox, a task, a note to finish. Click to show them in the Needs you today section.', onclick: () => v8hRevealSteps() }, ico(n ? 'flag' : 'check'), n ? n + (n === 1 ? ' thing needs you' : ' things need you') : 'Nothing is pressing'));
  try {
    const e = typeof f1Visible === 'function' ? f1Visible(false)[0] : null;
    if (e) bits.push(h('span', { class: 'hub-hm-pill', 'data-hue': F1_KIND[e.kind][0], 'data-tip': 'The next reminder, event or birthday. The full list is in Coming up.' }, ico('calendar'), h('b', { text: e.title }), h('span', { text: ' ' + f1Words(e) })));
  } catch (err) { /* reminders are optional */ }
  const ib = inboxCount();
  if (ib) bits.push(h('button', { class: 'hub-hm-pill', 'data-hue': 'butter', 'data-tip': 'Open Capture on its Needs sorting box, to sort what you captured', onclick: () => n6Go(B, 'sort', 'home') }, ico('inbox'), ib + ' in the inbox'));
  return h('div', { class: 'hub-hm-sum' }, bits);
}
function hmGreeting() { const hr = new Date().getHours(); return hr < 5 ? 'Late night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; }
function homeBody(B, L) {
  const items = [], shown = shownSections('home', HOME_REG), editing = !!P.ui.hmEdit;
  shown.forEach((r) => {
    const el = r.build(B, null); if (!el) return;
    decorateSection('home', L, r, el);
    if (L.desc && r.tip && el.classList && el.classList.contains('hub-sec')) { const hd = el.querySelector('.hd'); if (hd) hd.after(h('p', { class: 'hub-hm-desc', text: (/^[\s\S]*?\.(?=\s)/.exec(r.tip) || [r.tip])[0] })); }
    const top = HM_TOP.indexOf(r.id) >= 0, sz = top ? 'l' : v8hSize(L, r.id);
    items.push({ r, el, top, box: h('div', { class: 'sec hub-hm-i' + (sz === 'l' ? ' hub-hm-wide' : '') + (editing ? ' v8h-ed' : ''), 'data-sec': r.id, 'data-size': top ? null : sz }, el) });
  });
  const out = h('div', { class: 'hub-hm-body' + (editing ? ' v8h-editing' : '') });
  if (P.ui.focus) out.append(h('div', { class: 'hub-hm-top v8h-focus' }, focusCard())); /* a timer already running (started elsewhere) can still be stopped here; Home has no way to start one */
  const top = items.filter((x) => x.top), rest = items.filter((x) => !x.top);
  if (top.length) out.append(h('div', { class: 'hub-hm-top' }, top.map((x) => x.box)));
  if (rest.length) out.append(h('div', { class: 'hub-hm-mas' }, masonryRuns(rest.map((x) => x.box), [1, 2, 3].indexOf(Number(L.cols2)) >= 0 ? Number(L.cols2) : 2, 'hub-hm', (b) => b.classList.contains('hub-hm-wide'))));
  else if (!items.length) out.append(h('div', { class: 'hub-empty', text: 'Every section is hidden. Open Edit layout to bring some back.' }));
  if (editing) v8hEditChrome(out, items, L);
  return out;
}
function pageHome(B) {
  const L = hmCfg(), d = new Date(), U = P.ui;
  const p = h('div', { class: 'hub-page hub-hm' + (B.arrived ? ' enter' : ''), 'data-cols': L.cols2, 'data-density': P.ui.dens === 'comfortable' ? 'comfortable' : 'compact', 'data-hmhue': L.hue, 'data-drawer': U.hmOpen ? '1' : null });
  const capIn = h('input', { placeholder: 'Capture a thought, or a task: call Sam ~15m @fri', 'aria-label': 'Capture', onkeydown: async (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.value.trim()) return;
    if (await capUi.submit()) return; /* v8c: the shared smart line (71-c-ui.js) files it */
    const v = e.target.value; e.target.value = ''; await captureText(v);
  } });
  const capUi = v8cMount(capIn, { mode: 'home' });
  const main = h('div', { class: 'hub-hm-main' }), body = homeBody(B, L);
  main.append(h('header', { class: 'hub-hm-head' }, h('div', { class: 'hub-hm-hl' },
    h('div', { class: 'hub-eyebrow', text: hmGreeting() + ' · week ' + isoWeek(d) }),
    h('h1', { class: 'hub-date', text: d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^(\w+) /, '$1, ') }),
    hmSummary(B)),
    h('div', { class: 'hub-hm-hr' }, h('button', { class: 'hub-btn hub-hm-cust' + (U.hmEdit ? ' on' : ''), 'aria-pressed': String(!!U.hmEdit), 'data-tip': 'Edit layout: drag sections to reorder, set Small, Medium or Large, hide with the eye. The side drawer has columns, density, descriptions, colour and presets', onclick: () => v8hToggleEdit() }, ico('sliders'), 'Edit layout'))));
  const bar = h('div', { class: 'hub-hm-bar' }, h('label', { class: 'hub-cap hub-hm-cap' }, ico('plus'), capIn, caMic(capIn), h('kbd', { text: 'Enter' })));
  const qa = h('div', { class: 'hub-actions hub-hm-qa' });
  quickActions().forEach((a) => qa.append(h('button', { class: 'hub-act hub-hm-act', 'data-hue': a[2], onclick: () => runQuick(a[3], capIn) }, ico(a[0]), a[1])));
  qa.append(h('button', { class: 'hub-act hub-hm-act', 'data-hue': 'teal', 'data-tip': 'Create a note by type: idea, thought, meeting, clipping', onclick: (e) => pop(e.currentTarget, (pp) => { captureKinds().filter((k) => !k.line).forEach((k) => pp.append(h('button', { class: 'hub-btn flat start', text: k.label, onclick: () => { closePop(); newNoteFlow(k); } }))); }) }, ico('plus'), 'New note'));
  bar.append(qa, capUi.root);
  add(main, [bar, ncHomeRow(), hmStarterNote(L), body]); /* add() skips null; a native append would print the word null */
  p.append(main);
  if (U.hmOpen) p.append(homeDrawer(B, L));
  return p;
}

/* ----- Capture ----- */
function pageCapture(B) {
  return tabPage(B, 'capture', [['capture', 'Capture', 'Get a thought, a task or a note out of your head in one line. Sort it later'], ['log', 'Log', 'The structured version: pick a kind (restaurant, film, book...), tap a few answers, and Save creates one new note']],
    { capture: captureTab, log: logTab }, 'capture');
}
function captureTab(B) {
  const p = h('div', { class: 'hub-page' });
  p.append(section({ hue: 'butter', icon: 'pen', title: 'New capture', tour: 'newcap', body: captureComposer() }));
  const g = h('div', { class: 'hub-grid' });
  g.append(h('div', { class: 'w8' }, n6Pipeline(B))); /* n6: Capture, Sort, Do: one list with three stage tiles. Replaces Needs sorting, Just captured, Recently created, Your queue and Where your captures live */
  g.append(h('div', { class: 'w4' }, section({ hue: 'sky', icon: 'phone', title: 'From your phone', body: h('ol', { class: 'hub-steps' },
    h('li', null, 'In Obsidian on iOS, add a ', h('b', { text: 'Quick Capture' }), ' location that appends to ', h('code', { text: P.settings.inboxPath }), '.'),
    h('li', { text: 'Put it on the Lock Screen, Control Center or Action Button.' }),
    h('li', null, 'Template: ', h('code', { text: '- {{date}} {{content}}' })),
    h('li', { class: 'hub-muted', text: 'Needs iOS 26. Widgets are unavailable while Require Face ID is on.' })) })));
  p.append(g);
  return p;
}
function triageModuleId() { const m = P.modules().find((x) => /triage/i.test(x.name) || x.trigger === '/triage'); return m ? m.id : undefined; }

/* ----- Lenses and Board ----- */
function pageLenses(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui, k = LENSES[U.lensKey] ? U.lensKey : 'pipeline', def = LENSES[k];
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Your notes, any way you want to slice them' }), h('h1', { class: 'hub-title', text: 'Views' })), h('span', { class: 'hub-muted hub-small', text: 'Switch the lens, the view, the filters and the sort without leaving the page.' })));
  const tabs = h('div', { class: 'hub-lenses' });
  Object.keys(LENSES).forEach((key) => !d1HideTab(key) && tabs.append(h('button', { class: 'hub-lens' + (key === k ? ' on' : ''), onclick: () => { U.lensKey = key; P.saveUi(); P.refresh(); } }, LENSES[key].label, h('em', { text: lensItems(key, true).length }))));
  p.append(tabs, d1ViewsBar(k)); { const kp = d1KindPick(B, k); if (kp) p.append(kp); }
  p.append(section({ hue: def.hue, icon: 'layers', title: def.label, count: def.base || (def.kind ? (def.kindCat ? def.kindCat + ' · ' : '') + 'type ' + def.kind : 'custom lens'), body: lensView(k, { kinds: true }),
    ctl: [d1KindBtn(B, k), def.base ? h('button', { class: 'hub-btn', onclick: () => P.openBase(def.base) }, ico('expand'), 'Open ' + def.base) : null] }));
  return p;
}
function pageBoard(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui;
  let k = LENSES[U.lensKey] && LENSES[U.lensKey].views.indexOf('Kanban') >= 0 ? U.lensKey : 'pipeline';
  U.lensKey = k;
  const def = LENSES[k], st = lensState(k);
  if (B.arrived) st.view = 'Kanban'; /* a board opens as a board, but you can switch it to table, cards or list and it stays */
  if (st.view === 'Kanban' && st.group === 'none') st.group = k === 'work' && (P.settings.workTypeProp || '').trim() ? 'wt' : 'pc';
  const boards = Object.keys(LENSES).filter((x) => LENSES[x].views.indexOf('Kanban') >= 0 && x !== 'everything');
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: P.settings.readOnly ? 'Read-only mode: the board shows your notes and never changes them. Grouped by ' + propLabel(st.group).toLowerCase() : DRAGGABLE(st.group) ? 'Drag a card to change its ' + propLabel(st.group).toLowerCase() : 'Grouped by ' + propLabel(st.group).toLowerCase() }), h('h1', { class: 'hub-title', text: 'Board' })),
    h('div', { class: 'hub-actions' }, seg(boards.map((x) => ({ v: x, l: LENSES[x].label })), k, (v) => { U.lensKey = v; if (lensState(v).view !== 'Table' && lensState(v).view !== 'Cards' && lensState(v).view !== 'List') lensState(v).view = 'Kanban'; P.saveUi(); P.refresh(); }),
      seg([{ v: 'comfortable', l: 'Comfortable' }, { v: 'compact', l: 'Compact' }], U.density, (v) => { U.density = v; P.saveUi(); P.refresh(); }))));
  p.append(section({ hue: def.hue, icon: 'board', title: def.label, count: lensItems(k).length + ' notes · grouped by ' + propLabel(st.group).toLowerCase(), body: lensView(k, { onView: () => P.refresh(), colsHeader: true }), ctl: [st.view === 'Kanban' ? columnsFrom(st) : null, h('span', { class: 'hub-small hub-muted', text: st.view === 'Kanban' ? 'Click a column title to collapse it' : 'Group by is in the toolbar' })] }));
  return p;
}

/* ----- Calendar: Calendar Bases if installed, otherwise the built-in one ----- */
function pageCalendar(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui, native = P.calendarBasesOn() && U.calNative !== false;
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Notes, deadlines and what you finished, by day' }), h('h1', { class: 'hub-title', text: 'Calendar' })),
    P.calendarBasesOn() ? seg([{ v: true, l: 'Calendar Bases' }, { v: false, l: 'Built-in' }], native, (v) => { U.calNative = v; P.saveUi(); P.refresh(); }) : h('span', { class: 'hub-muted hub-small', text: 'Install Calendar Bases for drag to reschedule.' })));
  let body;
  if (native) {
    body = h('div', { class: 'hub-nativecal' });
    p.append(h('div', { class: 'hub-muted hub-small v8p-calhint' }, 'The Filter button (dates, categories, types) works on the Built-in calendar. ', h('button', { type: 'button', class: 'hub-btn flat', text: 'Use Built-in', onclick: () => { U.calNative = false; P.saveUi(); P.refresh(); } })));
    const md = '![[' + P.settings.basesFolder + '/Calendar.base#Created]]';
    const fail = () => body.append(h('div', { class: 'hub-empty', text: 'Could not embed Calendar.base. Use the built-in calendar.' }));
    (async () => { try { await obsidian.MarkdownRenderer.render(P.app, md, body, '', B); } catch (e) { fail(); } })();
  } else body = calView(false);
  p.append(section({ hue: 'stone', icon: 'calendar', title: 'Calendar', count: native ? 'Calendar Bases' : 'notes, tasks and deadlines', body }));
  return p;
}

const PAGE_FN = { home: pageHome, capture: pageCapture, write: pageWrite, tasks: pageTasks, search: pageSearch, library: pageLibrary, people: pagePeople, garden: pageGarden, review: pageReview, assistant: pageAssistant, learn: pageLearn };

/* ----- the code block that hosts a page ----- */
function buildNav(B, force) {
  if (!force && typeof v8sSidebarOn === 'function' && v8sSidebarOn()) return h('div', { class: 'v8s-nonav' }); /* v8s: the menu lives in the left sidebar */
  const min = !!P.ui.navMin && !force;
  const nav = h('nav', { class: 'hub-nav' + (min ? ' min' : ''), 'aria-label': NAME() + ' pages' });
  nav.append(h('div', { class: 'brand' }, h('span', { class: 'mark', text: NAME().slice(0, 1).toUpperCase() }), h('b', { text: NAME() }),
    h('button', { class: 'hub-navtog', 'aria-label': min ? 'Expand the side navigation' : 'Collapse the side navigation to icons', 'aria-pressed': String(min), 'data-tip': min ? 'Expand the side navigation' : 'Collapse to icons', onclick: () => { P.ui.navMin = !P.ui.navMin; P.saveUi(); B.render(); } }, ico('chev'))));
  if (!force && typeof v8sJumpField === 'function') nav.append(v8sJumpField()); /* v8s: Jump to or create */
  let grp = '';
  pagesNow().forEach((pg) => { if (pg[4] && pg[4] !== grp) nav.append(h('div', { class: 'grp', text: pg[4] })); grp = pg[4]; nav.append(h('a', { class: (typeof onPage === 'function' ? onPage(B, pg[0]) && !(pg[0] === 'library' && P.ui.tabs.library === 'views' && PAGE_DEFS.some((x) => x[0] === 'lenses')) : B.page === pg[0]) ? 'on' : '', 'data-hue': pg[3], 'data-page': pg[0], 'aria-label': pg[1], 'data-tip': min ? pg[1] : null, onclick: () => { if (pg[0] === 'library') { P.ui.tabs.library = 'board'; P.saveUi(); } B.go(pg[0]); } }, ico(pg[2]), h('span', { class: 'lb', text: pg[1] }), pg[0] === 'capture' ? h('em', { text: inboxCount() }) : pg[0] === 'learn' ? h('em', { text: learnProgress().done + '/' + MISSIONS.length }) : null)); e1NavDecorate(nav, B, pg[0]); });
  nav.append(h('div', { class: 'grp', text: 'Lenses' }));
  Object.keys(LENSES).filter((k) => k !== 'everything').slice(0, 6).forEach((k) => nav.append(h('a', { class: 'pin', 'data-hue': LENSES[k].hue, onclick: () => { P.ui.lensKey = k; P.saveUi(); B.go('lenses'); } }, LENSES[k].label)));
  const saved = (P.ui.search.saved || []).slice(0, 5);
  if (saved.length) { nav.append(h('div', { class: 'grp', text: 'Saved searches' })); saved.forEach((s) => nav.append(h('a', { class: 'pin', 'data-hue': 'sky', title: s.q, onclick: () => { P.ui.search.q = s.q; P.saveUi(); B.go('search'); } }, s.name))); }
  nav.append(h('div', { class: 'sp' }), h('div', { class: 'foot' },
    h('button', { class: 'hub-btn flat', 'aria-label': 'Assistant chat', 'data-tip': 'Open the assistant chat in the sidebar', onclick: () => P.openAssistant() }, ico('spark')),
    h('button', { class: 'hub-btn flat', 'aria-label': 'Connections', 'data-tip': 'Backlinks, mentions and related notes for the note you have open', onclick: () => openConnections() }, ico('link')),
    h('button', { class: 'hub-btn flat', 'aria-label': 'Search', 'data-tip': 'Search notes, inbox lines and tasks', onclick: () => openSearch('') }, ico('search')),
    h('button', { class: 'hub-btn flat', 'aria-label': 'Light or dark', 'data-tip': 'Switch between light and dark', onclick: () => P.toggleTheme() }, ico('moon'))));
  if (typeof v8sHintNav === 'function') v8sHintNav(nav); /* v8s: shortcut hints */
  return nav;
}
class HubBlock extends MarkdownRenderChild {
  constructor(el, params) { super(el); this.page = resolvePage(params.page); this.token = 0; }
  onload() { P.blocks.add(this); this.containerEl.addEventListener('pointerdown', () => { P.activeBlock = this; }, true); this.containerEl.addEventListener('click', () => { P.activeBlock = this; }, true); this.render(); }
  onunload() { P.blocks.delete(this); }
  go(page) { this.page = resolvePage(page); this.render(); if (this.containerEl.scrollIntoView) this.containerEl.scrollIntoView({ block: 'start' }); }
  async render() {
    const t = ++this.token;
    try { await P.store.load(); } catch (e) { /* the inbox or queue note may not exist yet */ }
    try { await P.search.ensure(); } catch (e) { /* pages that read note text fall back to titles */ }
    if (t !== this.token) return;
    this.arrived = this.forceArrived || this.lastPage !== this.page; this.forceArrived = false; this.lastPage = this.page;
    const root = h('div', { class: 'hub-root hub-dens-' + (P.ui.dens === 'comfortable' ? 'comfortable' : 'compact') }), shell = h('div', { class: 'hub-shell' + (typeof v8sSidebarOn === 'function' && v8sSidebarOn() ? ' v8s-sb' : '') }), main = h('div', { class: 'hub-main' });
    try { main.append(PAGE_FN[this.page](this)); }
    catch (e) { console.error(NAME() + ' page error', e); main.append(h('div', { class: 'hub-empty', text: 'This page could not render: ' + e.message })); }
    try { const cr = typeof v8sCrumbs === 'function' ? v8sCrumbs(this) : null; if (cr) main.prepend(cr); } catch (e) { /* breadcrumbs are optional */ }
    let nav; try { nav = buildNav(this); } catch (e) { console.error(NAME() + ' navigation error', e); nav = h('div'); }
    shell.append(nav, main); root.append(shell);
    this.containerEl.empty(); this.containerEl.append(root); applyTips(root); if (typeof fitNavHeight === 'function') fitNavHeight(root); if (typeof hubStickNav === 'function') hubStickNav(root);
  }
}
