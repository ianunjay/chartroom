/* ---------- learn by doing ----------
   Missions check themselves off when you really do the thing (see P.learn calls). Each one can spotlight the
   exact button. Tours walk through the pages. A practice area lets you drag cards without touching real notes. */
const sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));
const PRACTICE_DIR = 'Life/Practice';
const LEVELS = { 0: { name: 'Write a note Chartroom understands', hue: 'teal', blurb: 'Chartroom reads the properties at the top of your notes. Add these and the pages fill themselves. Start with the Vault Guide.' }, 1: { name: 'Capture and sort', hue: 'butter', blurb: 'Get things out of your head, then decide what they are.' }, 2: { name: 'See and move', hue: 'sage', blurb: 'Look at your notes as a board and change them with a drag.' },
  3: { name: 'Find and connect', hue: 'sky', blurb: 'Reach any note in seconds and spot the links you have not made yet.' }, 4: { name: 'Do and review', hue: 'rose', blurb: 'Work in short focused windows, then look back once a week.' },
  5: { name: 'Keep it healthy', hue: 'teal', blurb: 'Pull old work forward, connect what you know, and look back. None of this changes your notes.' } };
const MISSIONS = [
  { id: 'nc-cat', lv: 0, title: 'Give a note a category', why: 'Add categories: Cooking in the properties of any note. Chartroom groups and filters your notes by it.', cta: 'Read the guide', icon: 'layers', run: () => ncOpenGuide() },
  { id: 'nc-type', lv: 0, title: 'Give a note a type', why: 'Add type: Recipe (or Meeting, Book). A category says what area a note is in; a type says what kind of note it is.', cta: 'Read the guide', icon: 'filter', run: () => ncOpenGuide() },
  { id: 'nc-status', lv: 0, title: 'Give a note a status and see it on the board', why: 'Add status: In progress. The note appears as a card in that column of the Library board. A board column stays empty until a note has the status.', cta: 'Open the board', page: 'board', icon: 'board',
    spot: { sel: '.hub-board', title: 'Your statuses are the columns', text: 'A note shows up here once its status property matches one of the columns. Drag it to change the status.' } },
  { id: 'nc-person', lv: 0, title: 'Give a person a cadence and see them on People', why: 'On a note whose type is Person, add cadence: 30 (days between catch-ups). They appear on the People page with a due date.', cta: 'Open People', page: 'people', icon: 'users',
    spot: { sel: '.hub-page', title: 'People you want to keep in touch with', text: 'A person note with a cadence shows up here and comes due after that many days.' } },
  { id: 'capture', lv: 1, title: 'Capture a thought', why: 'Get it out of your head in three seconds. Do not sort it.', cta: 'Show me', page: 'home', icon: 'pen',
    spot: { sel: '.hub-cap', title: 'Type here, press Enter', text: 'Anything goes: an idea, a link, a reminder. It lands in your inbox with today\'s date.' } },
  { id: 'smart', lv: 1, title: 'Capture a task in one line', why: 'Add ~15m !low @fri to a line and it goes to your queue as a task instead of the inbox.', cta: 'Fill in an example', page: 'home', vis: 'syntax',
    run: (B) => { const i = B.containerEl.querySelector('.hub-cap input'); if (i) { i.value = 'Call Sam about the quote ~15m !low @fri'; i.focus(); i.dispatchEvent(new Event('input')); } },
    spot: { sel: '.hub-cap', title: 'Now press Enter', text: 'I typed an example for you. The ~, ! and @ parts become minutes, energy and a due date. The task appears in Up next and on the calendar.' } },
  { id: 'triage', lv: 1, title: 'Sort an inbox item', why: 'Turn a capture into a task, a note, or send it to the archive. Three taps, no thinking.', cta: 'Show me', page: 'capture', icon: 'inbox',
    spot: { sel: '.hub-rows .hub-btn', title: 'Task, Note or Archive', text: 'Press Task to put it in your queue, Note to make a real note, Archive to clear it. If the list is empty, capture something first.' } },
  { id: 'undo', lv: 1, title: 'Undo a change', why: 'Everything Chartroom writes can be undone from the notice that appears. Nothing here is permanent.', cta: 'Show me', page: 'home', icon: 'refresh',
    spot: { sel: '.hub-cap', title: 'Capture, then press Undo', text: 'Capture a throwaway thought. A notice appears at the bottom with Undo. Press it, and the line disappears again.' } },
  { id: 'drag', lv: 2, title: 'Drag a card to change its status', why: 'A card move writes the new status into the note. The board is just a view of your notes.', cta: 'Set up practice cards', vis: 'drag',
    pre: async () => { await practiceStart(); const st = lensState('pipeline'); st.view = 'Kanban'; st.group = 's'; st.f = {}; st.q = ''; P.ui.lensKey = 'pipeline'; P.saveUi(); }, page: 'board',
    spot: { sel: '.hub-board', title: 'Drag a practice card', text: 'Take "Practice - drag me to the next column" and drop it one column to the right. Delete the practice notes later from the Learn page.' } },
  { id: 'filter', lv: 2, title: 'Filter a board', why: 'Show only what matters: pick a status, a category, or any other property.', cta: 'Show me', page: 'board', icon: 'filter',
    spot: { sel: '.hub-tb .hub-btn', title: 'Press Filter', text: 'Click a value to include it. Values in one property mean "or"; different properties mean "and". Clear all resets it.' } },
  { id: 'view', lv: 2, title: 'Switch how a lens looks', why: 'The same notes as a board, cards, a table or a list. Your choice is remembered per lens.', cta: 'Show me', page: 'lenses', icon: 'cards',
    spot: { sel: '.hub-tb .hub-seg', title: 'Pick a view', text: 'Try Cards or Table. Then use Sort and Group to reshape it further.' } },
  { id: 'search', lv: 3, title: 'Search your vault', why: 'Ranked results with a preview, across notes, inbox lines and tasks. Open it from anywhere.', cta: 'Open search', icon: 'search', run: () => openSearch('') },
  { id: 'operator', lv: 3, title: 'Narrow a search with a filter', why: 'Type status: and pick a value. Combine filters with words: status:Inbox budget.', cta: 'Open with a filter', vis: 'ops', run: () => openSearch('status:') },
  { id: 'link', lv: 3, title: 'Copy a link to a related note', why: 'Connections shows where a note is mentioned without a link, and related notes. Copy Link puts [[the link]] on your clipboard. Chartroom never edits your notes.', cta: 'Open connections', icon: 'link', run: () => openConnections() },
  { id: 'focus', lv: 4, title: 'Start a focus session', why: 'Pick a task, run a timer. When time is up you finish, or park it with the very next step.', cta: 'Show me', page: 'home', vis: 'timer',
    spot: { sel: '.hub-pick .hub-btn.pri', title: 'Start the timer', text: 'It runs for the task\'s minutes and also shows in the status bar. Stop halfway? Park it and write the next step.' } },
  { id: 'done', lv: 4, title: 'Finish a task', why: 'Tick the box in Up next, or press Done in a focus session. The queue note updates itself.', cta: 'Show me', page: 'home', icon: 'check',
    spot: { sel: '.hub-focus .hub-btn.pri, .hub-pick .hub-cb', title: 'Mark it done', text: 'This writes "- [x]" in your queue note. Undo is in the notice.' } },
  { id: 'ask', lv: 4, title: 'Ask the assistant about your notes', why: 'It reads only what the module allows and answers with links to your notes. Needs an API key.', cta: 'Open the assistant', icon: 'spark', run: () => P.openAssistant(askModuleId()) },
  { id: 'write', lv: 4, title: 'Write for ten minutes', why: 'Pick up an unfinished note and write against a timer. Chartroom counts the words when you finish.', cta: 'Show me', page: 'home', vis: 'timer',
    spot: { sel: '[data-tour="continue"] .hub-btn.pri', title: 'Continue, or set a timer', text: 'Continue opens the note with the cursor at the end. "10 min" starts a writing session and tells you how many words you wrote.' } },
  { id: 'pomodoro', lv: 4, title: 'Run a pomodoro', why: 'Work in focused blocks with short breaks. Chartroom switches to a break when the block ends.', cta: 'Show me', page: 'home', icon: 'clock',
    spot: { sel: '.hub-pick .ln .hub-btn:not(.pri)', title: 'Pomodoro', text: 'Starts a work block, then a break, and a long break after every fourth. The lengths are in Settings.' } },
  { id: 'read', lv: 4, title: 'Mark something read', why: 'Your reading list shows how long each note takes. Mark one read and it counts toward your reading goal.', cta: 'Show me', page: 'home', icon: 'book',
    spot: { sel: '[data-tour="reading"] .hub-btn', title: 'Mark read', text: 'This is remembered by Chartroom, not written into the note. Time you spend on a reading-list note also counts.' } },
  { id: 'customize', lv: 5, title: 'Make a page your own', why: 'Press Edit layout on Home: drag sections, set S, M or L, hide with the eye. Work and Stats have a Customize button.', cta: 'Show me', page: 'home', icon: 'sliders',
    spot: { sel: '.hub-hm-cust, .hub-actions > .hub-btn', title: 'Edit layout', text: 'Drag sections, pick a size, hide with the eye. The side drawer has presets, columns and colour.' } },
  { id: 'ai', lv: 5, title: 'Use an assistant button', why: 'Pages have buttons that hand the assistant the right context: plan my day, rescue old tasks, judge links.', cta: 'Show me', page: 'tasks', icon: 'spark',
    spot: { sel: '.hub-btn.ai', title: 'Assistant on this page', text: 'It opens the assistant with this page\'s notes already attached. You decide what it can do in Settings, Assistant everywhere.' } },
  { id: 'outcomes', lv: 4, title: 'Name this week\'s outcomes', why: 'Up to three results that would make the week a win. Tag a task with one and its bar fills as you finish them.', cta: 'Show me', page: 'home', icon: 'target',
    spot: { sel: '[data-tour="outcomes"]', title: 'Weekly outcomes', text: 'Write one to three results, not tasks. Add tasks to an outcome from here and watch the bar fill.' } },
  { id: 'close', lv: 4, title: 'Close the day', why: 'Two minutes at the end of the day: what you finished and tomorrow\'s first task, so tonight can be quiet.', cta: 'Close the day', icon: 'moon', run: () => new CloseModal(P.app).open() },
  { id: 'guided', lv: 4, title: 'Do the guided review', why: 'Five short steps and one new note at the end: inbox, outcomes, tasks, revisit, three sentences.', cta: 'Show me', page: 'guided', icon: 'calcheck',
    spot: { sel: '.hub-steps2', title: 'Five steps', text: 'Move through them in order or jump around. The last step saves one new note. Your existing notes are not changed.' } },
  { id: 'revisit', lv: 5, title: 'Revisit an old note', why: 'A few old notes a day, chosen by what you are working on now. Say whether each still holds.', cta: 'Show me', page: 'revisit', icon: 'bulb',
    spot: { sel: '.v8h-nc .v8h-b-done, .hub-rv .hub-btn.pri', title: 'Still true?', text: 'If it holds, it comes back later: tomorrow, then in three days, a week, and so on. Needs revising opens the note.' } },
  { id: 'distill', lv: 5, title: 'Distill an idea into its own note', why: 'Select text and turn it into a new note titled as a claim. One idea per note is how notes grow into something.', cta: 'Show me', page: 'write', icon: 'pen',
    spot: { sel: '.hub-fwbox', title: 'Select, then Distill', text: 'Type or paste a few sentences, select the part that is one idea, and press Distill selection. In any note, the command "Distill the selection into a new note" does the same.' } },
  { id: 'tasks', lv: 5, title: 'Copy an old task into your queue', why: 'Old weekly lists hold unchecked boxes you will never see. Copy the live ones forward. The original list stays as it was.', cta: 'Show me', page: 'tasks', icon: 'check',
    spot: { sel: '.hub-tkrow .hub-btn', title: 'To queue', text: 'This copies the task into your queue note, so Up next can pick it. Your original note is not changed. Hide just tidies it away from this list.' } },
  { id: 'weave', lv: 5, title: 'Find a link you have not made', why: 'Weave lists notes that name another note in plain text. Copy the link and paste it where you like. Only links that exist in a note count; notes a Base or query merely lists do not.', cta: 'Show me', page: 'weave', icon: 'link',
    spot: { sel: '.hub-wvc .hub-btn.pri', title: 'Copy link', text: 'The highlighted words name another note. Copy its link, open the note, and paste. Chartroom only reads.' } },
  { id: 'review', lv: 5, title: 'Save a weekly summary', why: 'See what you finished, created and worked on, then save it as a new note. Nothing existing is edited.', cta: 'Show me', page: 'reviewweek', icon: 'calcheck',
    spot: { sel: '[data-tour="savesummary"]', title: 'Save as a new note', text: 'Creates "Week summary" with links to what you did this week. Today\'s summary is never overwritten.' } },
  { id: 'weekly', lv: 4, title: 'Run a weekly review', why: 'Thirty minutes, once a week: sweep the inbox, pick what matters, prepare the next tasks.', cta: 'Start one', icon: 'calcheck', run: () => P.store.openWeekly() }
];
MISSIONS.sort((a, b) => a.lv - b.lv);
MISSIONS.forEach((m, i) => { m.n = i + 1; });
const MISSION_BY_ID = {}; MISSIONS.forEach((m) => { MISSION_BY_ID[m.id] = m; });
/* the level 0 missions count only on installs that went through the welcome card (ui.nc); older installs keep the Learn progress they had */
const learnLive = () => MISSIONS.filter((m) => m.lv > 0 || !!(P.ui && P.ui.nc));
const learnProgress = () => { const L = learnLive(), done = L.filter((m) => P.ui.learn.done[m.id]).length; return { done, total: L.length, pct: done / L.length }; };
const nextMission = () => learnLive().find((m) => !P.ui.learn.done[m.id]) || null;
const firstBlock = () => { const it = P.blocks.values().next(); return it.done ? null : it.value; };

async function runMission(m, B) {
  B = B || firstBlock();
  if (m.pre) await m.pre(B);
  if (m.page) {
    if (!B) { await P.app.workspace.openLinkText(P.settings.folder + '/' + m.page.charAt(0).toUpperCase() + m.page.slice(1), '', false); await sleep(700); B = firstBlock(); }
    else { B.go(m.page); await sleep(300); }
  }
  if (m.run) await m.run(B);
  if (m.spot && B) runTour([m.spot], B, 'mission:' + m.id);
}

/* ----- tours: a spotlight ring that never blocks clicks, and a small card with Back, Next and Skip ----- */
const TOUR = { name: '', close: null };
function closeTour() { if (TOUR.close) TOUR.close(); }
const TOURS = {
  grand: [
    { page: 'home', sel: '.hub-cap', title: 'Capture without thinking', text: 'Type anything and press Enter. It lands in your inbox. Add ~15m !low @fri and it becomes a task instead.' },
    { page: 'home', sel: '[data-tour="coach"]', title: 'The next best step', text: 'This strip reads your vault and suggests the one thing worth doing now. "Something else" shows the next idea.' },
    { page: 'home', sel: '[data-tour="rhythm-sec"]', title: 'Your rhythm', text: 'Today\'s Write, Read and Finish rings, and a streak of days you wrote or finished a task.' },
    { page: 'home', sel: '[data-tour="inbox"]', title: 'Sort in one tap', text: 'Each inbox item can become a task, a note, or go to the archive. Every change has an Undo.' },
    { page: 'home', sel: '[data-tour="pipeline"]', title: 'Your pipeline', text: 'Notes with a status, as a small board. Open board gives you the full one.' },
    { page: 'home', sel: '[data-tour="rediscover"]', title: 'Rediscover', text: 'Stalled work, notes from this day in earlier months, and random old ones. This is how old notes come back to you.' },
    { page: 'board', sel: '.hub-board', title: 'Drag to change status', text: 'Moving a card writes the new status into the note itself. Group by any property to make other boards.' },
    { page: 'board', sel: '.hub-tb', title: 'Filter, sort, group', text: 'Filter by any property, including ones only some notes have. Search narrows by name.' },
    { page: 'search', sel: '.hub-sxbar', title: 'Search that understands your vault', text: 'Plain words are ranked by where they match. Add filters like status:Inbox or modified:<30d. Tab completes a filter.' },
    { page: 'learn', sel: '[data-tour="missions"]', title: 'Learn by doing', text: MISSIONS.length + ' small missions. Each checks itself off when you really do it, so there is nothing to tick by hand.' }
  ],
  home: [
    { sel: '.hub-cap', title: 'Capture', text: 'Type and press Enter. Add ~15m !low @fri to make it a task.' },
    { sel: '[data-tour="coach"]', title: 'Next best step', text: 'One suggestion based on your vault. "Something else" cycles.' },
    { sel: '[data-tour="rhythm-sec"]', title: 'Your rhythm', text: 'Write, Read and Finish rings for today, and your streak.' },
    { sel: '[data-tour="inbox"]', title: 'Inbox', text: 'Task, Note or Archive for each line. Undo is always there.' },
    { sel: '[data-tour="rediscover"]', title: 'Rediscover', text: 'Old and stalled notes, brought back on purpose.' }
  ],
  capture: [
    { sel: '.hub-cbig', title: 'A bigger capture box', text: 'Choose a type under it to create a real note instead of an inbox line.' },
    { sel: '.hub-explain', title: 'It tells you what Enter will do', text: 'This line changes as you type. Markers like ~15m !low @fri turn the line into a task.' },
    { sel: '[data-tour="needs"]', title: 'Capture, sort, do', text: 'Three boxes. Needs sorting (Decide): inbox lines and notes with the first status, one tap each. Up next (Decided): tasks waiting. Filed this week (Done): what you sorted, with Open. "Triage with AI" does the sorting with your approval.' }
  ],
  board: [
    { sel: '.hub-board', title: 'Drag to change', text: 'A card move rewrites the property the board is grouped by.' },
    { sel: '.hub-tb', title: 'Filter, sort, group', text: 'Group by any property to get a different board. Filter by anything.' }
  ],
  search: [
    { sel: '.hub-sxbar', title: 'Type words or filters', text: 'status:Inbox, cat:Work, modified:<30d, is:orphan, no:status, "exact phrase", -excluded.' },
    { sel: '.hub-sxfac', title: 'Facets', text: 'Click a value to add it as a filter. Click it again to remove it.' },
    { sel: '.hub-sxpv', title: 'Preview', text: 'Matches in context. Open, ask the assistant, or copy a link without leaving the list.' }
  ]
};
async function startTour(name, B) {
  const steps = TOURS[name];
  if (!steps) return;
  B = B || firstBlock();
  if (!B) { await P.app.workspace.openLinkText(P.settings.folder + '/Home', '', false); await sleep(800); B = firstBlock(); }
  if (!B) { toast('Open the Home page first, then start the tour'); return; }
  runTour(steps, B, name);
}
function runTour(steps, B, name) {
  closeTour();
  const ring = h('div', { class: 'hub-spot hub-hide' }), card = h('div', { class: 'hub-tourcard', role: 'dialog', 'aria-label': 'Tour' });
  activeDocument.body.append(ring, card);
  let i = 0, alive = true;
  const find = (sel) => { const root = B.containerEl && B.containerEl.isConnected ? B.containerEl : activeDocument; return sel ? root.querySelector(sel) || activeDocument.querySelector(sel) : null; };
  const place = () => {
    if (!alive) return;
    const s = steps[i], t = find(s.sel), cw = Math.min(340, window.innerWidth - 16), ch = card.offsetHeight || 170, pad = 6;
    ring.classList.toggle('hub-hide', !t);
    let top = (window.innerHeight - ch) / 2, left = (window.innerWidth - cw) / 2;
    if (t) {
      const r = t.getBoundingClientRect();
      ring.setCssProps({ top: r.top - pad + 'px', left: r.left - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px' });
      left = Math.max(8, Math.min(r.left, window.innerWidth - cw - 8)); top = r.bottom + pad + 12;
      if (top + ch > window.innerHeight - 8) top = Math.max(8, r.top - pad - 12 - ch);
      top = Math.min(top, window.innerHeight - ch - 8);
    }
    card.setCssProps({ top: top + 'px', left: left + 'px', width: cw + 'px' });
  };
  const close = (finished) => {
    if (!alive) return;
    alive = false; window.clearInterval(iv); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', place);
    ring.remove(); card.remove(); TOUR.name = ''; TOUR.close = null;
    if (finished && name === 'grand') { P.ui.learn.tourDone = true; P.saveUi(); toast('That is the tour. The Learn page has the missions.'); P.refresh(); }
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
  const draw = () => {
    const s = steps[i], last = i === steps.length - 1, solo = steps.length === 1;
    card.empty();
    card.append(h('div', { class: 'ct' }, solo ? 'Try it' : 'Step ' + (i + 1) + ' of ' + steps.length, h('button', { class: 'hub-x', 'aria-label': 'Close tour', text: '×', onclick: () => close(false) })),
      h('h3', { text: s.title }), h('p', { text: s.text }),
      h('div', { class: 'hub-chips' }, i > 0 ? h('button', { class: 'hub-btn', text: 'Back', onclick: () => go(i - 1) }) : null,
        h('button', { class: 'hub-btn pri', text: solo ? 'Got it' : last ? 'Finish' : 'Next', onclick: () => { if (last) close(true); else go(i + 1); } }),
        !solo && !last ? h('button', { class: 'hub-btn flat', text: 'Skip tour', onclick: () => close(false) }) : null));
  };
  const go = async (n) => {
    i = n; const s = steps[i];
    if (s.page && !onPage(B, s.page)) { B.go(s.page); await sleep(350); }
    if (!alive) return;
    draw();
    const t = find(s.sel);
    if (t && t.scrollIntoView) t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    place();
  };
  const iv = window.setInterval(place, 350);
  document.addEventListener('keydown', onKey, true); window.addEventListener('resize', place);
  TOUR.name = name || ''; TOUR.close = close;
  go(0);
}

/* ----- practice area: three notes in Practice/ to drag around, removed in one click ----- */
const practiceFiles = () => P.app.vault.getMarkdownFiles().filter((f) => f.path.indexOf(PRACTICE_DIR + '/') === 0);
async function practiceStart() {
  if (practiceFiles().length) return;
  const st = STATUS_ORDER, defs = [['Practice - drag me to the next column', st[0]], ['Practice - I am already one step ahead', st[1] || st[0]], ['Practice - filter for me with the Filter button', st[0]]];
  for (const [title, status] of defs) await P.store.createNote({ title, category: 'Practice', status, folder: PRACTICE_DIR, extra: ['tags:', '  - hub-practice'], body: 'A practice note. Remove it from the Learn page, or move it to the trash yourself.\n' });
  P.store.invalidate(); P.refresh();
}
async function practiceClean() {
  const files = practiceFiles().filter((f) => { const fm = (P.app.metadataCache.getFileCache(f) || {}).frontmatter || {}; return toList(fm.tags).indexOf('hub-practice') >= 0; });
  for (const f of files) await P.app.vault.trash(f, true);
  const d = P.app.vault.getAbstractFileByPath(PRACTICE_DIR);
  if (d && d.children && !d.children.length) await P.app.vault.trash(d, true);
  P.store.invalidate(); P.refresh();
  toast('Removed ' + files.length + ' practice note' + (files.length === 1 ? '' : 's'));
}

/* ----- visuals ----- */
function progressRing(pct, size) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, s = activeDocument.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 ' + size + ' ' + size); s.setAttribute('class', 'hub-ring'); s.setAttribute('width', size); s.setAttribute('height', size);
  [['trk', c, 0], ['bar', c, c * (1 - pct)]].forEach(([cls, dash, off]) => {
    const e = activeDocument.createElementNS(SVGNS, 'circle');
    e.setAttribute('cx', size / 2); e.setAttribute('cy', size / 2); e.setAttribute('r', r); e.setAttribute('class', cls); e.setAttribute('fill', 'none'); e.setAttribute('stroke-width', 5);
    e.setAttribute('stroke-dasharray', dash); e.setAttribute('stroke-dashoffset', off); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('transform', 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')');
    s.append(e);
  });
  return s;
}
function missionVisual(m) {
  if (m.vis === 'syntax') {
    const tk = (t, l, hue) => h('span', { class: 'tk', 'data-hue': hue }, h('b', { text: t }), h('small', { text: l }));
    return h('div', { class: 'hub-vis syn' }, h('span', { class: 'plain', text: 'Call Sam about the quote' }), tk('~15m', 'how long', 'sky'), tk('!low', 'energy', 'sage'), tk('@fri', 'due', 'rose'), tk('#sales', 'label', 'butter'));
  }
  if (m.vis === 'drag') return h('div', { class: 'hub-vis drag' }, h('div', { class: 'c1' }, h('i'), h('span', { class: 'cd' })), h('div', { class: 'c2' }, h('i')));
  if (m.vis === 'ops') return h('div', { class: 'hub-vis ops' }, ['status:Inbox', 'cat:Work', 'modified:<30d', '"exact phrase"'].map((t) => h('code', { text: t })));
  if (m.vis === 'timer') return h('div', { class: 'hub-vis timer' }, h('b', { text: '24:59' }), h('div', { class: 'hub-fbar' }, h('i')));
  return null;
}
function missionCard(m, B) {
  const done = P.ui.learn.done[m.id], lv = LEVELS[m.lv];
  return h('div', { class: 'hub-mc' + (done ? ' done' : ''), 'data-hue': lv.hue },
    h('div', { class: 'top' }, h('span', { class: 'ck' }, done ? ico('check') : h('i', { text: m.n })), h('b', { text: m.title })),
    h('div', { class: 'why', text: m.why }), missionVisual(m),
    h('div', { class: 'ft' }, done ? h('span', { class: 'hub-muted hub-small', text: 'Done ' + rel(done) }) : h('span'),
      h('button', { class: 'hub-btn' + (done ? '' : ' pri'), onclick: () => runMission(m, B) }, ico(done ? 'refresh' : m.icon && !m.vis ? m.icon : 'play'), done ? 'Again' : m.cta)));
}
function loopSection(B) {
  const pile = inboxCount(), now = weeklyDue() ? 4 : pile >= 5 ? 2 : fitsNow().fits.length ? 3 : 1, hk = 'the command Chartroom: Search';
  const steps = [
    { n: 1, hue: 'butter', icon: 'pen', name: 'Capture', when: 'Any time. Three seconds.', how: 'The Home bar, ' + hk + ' for search and capture, or your phone.', go: () => B.go('home') },
    { n: 2, hue: 'sage', icon: 'inbox', name: 'Prepare', when: 'Ten minutes, when you have energy.', how: 'The Capture page turns inbox lines into tasks and notes.', go: () => n6Go(B, 'sort', 'home') },
    { n: 3, hue: 'sky', icon: 'play', name: 'Do', when: 'Whenever a free window opens.', how: 'Up next picks one task that fits. Start a focus timer.', go: () => B.go('home') },
    { n: 4, hue: 'rose', icon: 'calcheck', name: 'Review', when: 'Friday, thirty minutes.', how: 'Guided review, then the Garden for forgotten notes.', go: () => P.store.openWeekly() }
  ];
  const row = h('div', { class: 'hub-loop' });
  steps.forEach((s, i) => {
    row.append(h('div', { class: 'hub-node' + (s.n === now ? ' now' : ''), 'data-hue': s.hue, onclick: s.go, role: 'button', tabindex: '0' },
      h('div', { class: 'nm' }, h('span', { class: 'ic' }, ico(s.icon)), h('b', { text: s.n + '. ' + s.name }), s.n === now ? h('em', { text: 'start here today' }) : null),
      h('div', { class: 'wh', text: s.when }), h('div', { class: 'hw', text: s.how })));
    if (i < steps.length - 1) row.append(h('span', { class: 'arr', text: '→' }));
  });
  return section({ hue: 'butter', icon: 'refresh', title: 'The whole system in one picture', count: 'two minutes a day, thirty a week', body: [row, h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Your notes stay plain Markdown. Chartroom only reads their properties and writes the ones you change. Remove the plugin and every note is still yours.' })] });
}
function cheatSheet(B) {
  const code = (t) => h('code', { text: t }), hk = 'the command Chartroom: Search';
  const cap = [['Call Sam', 'A thought. Goes to the inbox.'], ['~15m  ~1h', 'How long it takes.'], ['!low  !med  !high', 'Energy it needs.'], ['@fri  @tomorrow  @nov5  @+3d', 'Due date.'], ['#sales', 'A label. Files it under a matching heading.'], ['t: call Sam', 'Force a task without markers.']];
  const ops = [['status:Inbox', 'Notes with that status'], ['cat:Work  type:Prompts  topic:AI', 'Category, type, topic'], ['modified:<30d', 'Not touched for 30 days'], ['created:week', 'Created in the last 7 days'], ['no:status  has:topic', 'Missing or having a property'], ['is:stale  is:orphan', 'Stalled work, unlinked notes'], ['"exact phrase"  -word', 'Phrase, and leave a word out'], ['>', 'Commands: go to a page, start a tour']];
  return h('div', { class: 'hub-grid' },
    h('div', { class: 'w6' }, section({ hue: 'butter', icon: 'pen', title: 'Capture cheat sheet', body: [h('table', { class: 'hub-kv' }, h('tbody', null, cap.map(([a, b]) => h('tr', null, h('td', null, code(a)), h('td', { text: b }))))),
      h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn', onclick: () => { const i = B.containerEl.querySelector('.hub-cap input'); if (!i) { B.go('home'); } else i.focus(); } }, 'Open Home to try it'))] })),
    h('div', { class: 'w6' }, section({ hue: 'sky', icon: 'search', title: 'Search cheat sheet', body: [h('table', { class: 'hub-kv' }, h('tbody', null, ops.map(([a, b]) => h('tr', null, h('td', null, h('button', { class: 'hub-code', text: a, title: 'Try it', onclick: () => openSearch(a.split('  ')[0] === '>' ? '>' : a.split('  ')[0]) })), h('td', { text: b }))))),
      h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Open search anywhere with ' + hk + ' (set a key for it in Settings, Hotkeys). Click an example to try it. Tab completes, ⏎ opens, ⇧⏎ captures.' })] })));
}
/* p6: says plainly where routines live and that Dataview is not involved. */
function routinesNoteCard(B) {
  return section({ hue: 'sage', icon: 'repeat', title: 'Your routines live in a note', body: [
    h('div', { class: 'hub-small', text: 'Habits and upkeep are plain lines in Chartroom Hub/Habits.md, like Haircut :: every 45 days, and each time you do one is a dated line under Log. Chartroom reads those lines itself. It does not use Dataview and works without it.' }),
    h('div', { class: 'hub-small hub-gap', text: 'Optional start date: add from 2026-12-01 to a line, like Haircut :: every 45 days from 2026-12-01. Before that day the routine says "Starts in N days", nothing counts as missed, and an upkeep is first due on the start day. You can still log it early. Lines without it work as before.' }),
    h('div', { class: 'hub-muted hub-small hub-gap', text: 'The :: separator is the same one Dataview reads in inline fields, so you can query these lines with Dataview if you ever install it. If you stopped using Chartroom, the note would still be readable text.' }),
    h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn', 'data-tip': 'Open Chartroom Hub/Habits.md', onclick: () => openFilePath(a1Path(), null) }, ico('clip'), 'Open the note'), h('button', { class: 'hub-btn', 'data-tip': 'Open the Routines page', onclick: () => B.go('habits') }, ico('repeat'), 'Open Routines'))] });
}
function practiceCard(B) {
  const n = practiceFiles().length;
  return section({ hue: 'teal', icon: 'target', title: 'Practice area', count: n ? n + ' practice notes' : 'safe to break', body: [
    h('div', { class: 'hub-small', text: 'Three throwaway notes in a folder called ' + PRACTICE_DIR + ' with statuses, so you can drag, filter and search without touching anything real.' }),
    h('div', { class: 'hub-chips hub-gap2' }, n ? h('button', { class: 'hub-btn', onclick: () => practiceClean() }, ico('x'), 'Remove practice notes') : h('button', { class: 'hub-btn pri', onclick: async () => { await practiceStart(); toast('Practice notes are in ' + PRACTICE_DIR); } }, ico('plus'), 'Create practice notes'),
      n ? h('button', { class: 'hub-btn', onclick: () => { P.ui.lensKey = 'pipeline'; const st = lensState('pipeline'); st.view = 'Kanban'; st.f = {}; st.q = ''; P.saveUi(); B.go('board'); } }, ico('board'), 'Open the board') : null)] });
}

/* ----- the Learn page ----- */
function pageLearn(B) {
  ncTick();
  const p = h('div', { class: 'hub-page' }), L = P.ui.learn, pr = learnProgress(), nm = nextMission();
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Learn by doing, not by reading' }), h('h1', { class: 'hub-title', text: 'Learn' })),
    h('div', { class: 'hub-actions' }, h('button', { class: 'hub-btn pri', onclick: () => startTour('grand', B) }, ico('compass'), 'Take the two-minute tour'),
      h('button', { class: 'hub-btn', onclick: () => { L.dismissed = !L.dismissed; P.saveUi(); P.refresh(); } }, L.dismissed ? 'Show mission hints' : 'Hide mission hints'))));
  p.append(h('div', { class: 'hub-lhero', 'data-hue': 'butter' }, progressRing(pr.pct, 76), h('div', { class: 'tx' },
    h('div', { class: 'big', text: pr.done === pr.total ? 'All ' + pr.total + ' missions done' : pr.done + ' of ' + pr.total + ' missions done' }),
    h('div', { class: 'hub-muted', text: nm ? 'Next: ' + nm.title + '. ' + nm.why : 'You have used everything Chartroom does. Replay any mission whenever you like.' })),
    nm ? h('button', { class: 'hub-btn pri', onclick: () => runMission(nm, B) }, ico('play'), nm.cta) : null));
  p.append(loopSection(B));
  const wrap = h('div', { class: 'hub-lvls', 'data-tour': 'missions' });
  Object.keys(LEVELS).map(Number).forEach((lv) => {
    const ms = MISSIONS.filter((m) => m.lv === lv), d = ms.filter((m) => L.done[m.id]).length, def = LEVELS[lv];
    wrap.append(section({ hue: def.hue, icon: 'flag', title: (lv === 0 ? 'Start here · ' : 'Level ' + lv + ' · ') + def.name, count: d + ' of ' + ms.length, body: [h('div', { class: 'hub-muted hub-small hub-gap', text: def.blurb }), lv === 0 ? ncGuideRow() : null, h('div', { class: 'hub-mcs' }, ms.map((m) => missionCard(m, B)))] }));
  });
  p.append(wrap, practiceCard(B), routinesNoteCard(B), q6LearnCard(), cheatSheet(B), ncGlossary());
  p.append(section({ hue: 'stone', icon: 'compass', title: 'Replay a page tour', body: h('div', { class: 'hub-chips' }, [['grand', 'Whole tour'], ['home', 'Home'], ['capture', 'Capture'], ['board', 'Board'], ['search', 'Search']].map(([k, l]) => h('button', { class: 'hub-btn', text: l, onclick: () => startTour(k, B) }))) }));
  p.append(h('div', { class: 'hub-muted hub-small' }, 'How to write notes, not use Chartroom: ', h('a', { class: 'hub-link', text: 'Vault system', 'data-tip': 'A visual reference for categories, types, topics and properties, read live from your Vault System note', onclick: () => B.go('vaultsys') }), '. Stuck? The full written guide is the note ', h('a', { class: 'hub-link', text: 'Guide', onclick: () => P.app.workspace.openLinkText(P.settings.folder + '/Guide', '', false) }), '. ',
    h('a', { class: 'hub-link', text: 'Reset mission progress', onclick: () => { L.done = {}; L.tourDone = false; P.saveUi(); P.refresh(); } })));
  return p;
}
/* The small card on Home: progress and the next mission. Hidden when everything is done or hints are off. */
function learnCard(B) {
  ncTick();
  const pr = learnProgress(), nm = nextMission();
  return section({ hue: 'butter', icon: 'cap', title: 'Learn Chartroom', count: pr.done + ' of ' + pr.total, countGo: ['Open the Learn page to see every mission', () => B.go('learn')], tour: 'learn', body: [
    h('div', { class: 'hub-lmini' }, progressRing(pr.pct, 54), h('div', { class: 'tx' }, h('div', { class: 'hub-small hub-muted', text: 'Next mission' }), h('div', { class: 'ti', text: nm.title }), h('div', { class: 'hub-small hub-muted', text: nm.why }))),
    h('div', { class: 'hub-foot' }, h('button', { class: 'hub-btn pri', onclick: () => runMission(nm, B) }, ico('play'), nm.cta), h('a', { class: 'hub-link', text: 'Open Learn', onclick: () => B.go('learn') }))] });
}
