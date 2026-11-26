/* ---------- b1: capture receipts, Needs sorting cards, note kind picker, Log something, task dates ----------
   Everything here is a view or a NEW file: the inbox line becomes a new note you can open, a task goes to the queue note Chartroom owns,
   a date written on a task in one of your notes is a single edit with Undo. Nothing is changed in bulk.
   P.ui.b1made = [{ path, title, via, at }]   receipts of notes Chartroom created, so you can always find them again. */
let B1_CAL_SEEN = false; /* the calendar resets to today the first time it is drawn after the plugin loads */
let B1_LAST = null; /* the file or line most recently created or filed, so a notice can offer Open even when its own code did not */
function b1Last(path, line) { B1_LAST = { path, line: line || null, at: Date.now() }; }
function b1AutoOpen(msg) {
  const L = B1_LAST, m = String(msg || '');
  if (!L || Date.now() - L.at > 6000 || /^undone|^not undone|^could not|^cleared/i.test(m)) return null;
  if (!/creat|saved|logged|sealed|added to|archive|day closed|made a|digest/i.test(m)) return null;
  return { label: 'Open', run: () => openFilePath(L.path, L.line) };
}
/* Called by Store.createNote for every note Chartroom creates, from any page. */
function b1Made(f, o) {
  if (!f || !f.path) return;
  b1Last(f.path, null);
  const R = P.ui.b1made || (P.ui.b1made = []);
  R.unshift({ path: f.path, title: f.basename, via: (o && o.via) || (o && o.category) || '', at: new Date().toISOString() });
  if (R.length > 40) R.length = 40;
  try { P.saveUi(); } catch (e) { /* the plugin may still be loading */ }
}
function b1Ago(iso) {
  const t = Date.parse(iso); if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago';
  return rel(String(iso).slice(0, 10));
}
/* ----- the kinds of note, from the vault rulebook: 12 categories and their types ----- */
const B1_KINDS = [
  { c: 'Thoughts', icon: 'pen', hue: 'sky', types: ['Evergreen', 'Lessons', 'Questions'], tip: 'What I think or feel' },
  { c: 'Ideas', icon: 'bulb', hue: 'rose', types: ['Apps', 'Websites', 'Stories', 'Reels', 'Posts', 'Jokes', 'Trips'], tip: 'A seed of something to make or do. The type says what it would become' },
  { c: 'Plans', icon: 'calcheck', hue: 'butter', types: ['Tasks', 'Wishlists'], tip: 'Things I intend to do' },
  { c: 'Journal', icon: 'book', hue: 'butter', types: ['Daily Notes', 'Letters', 'Recaps'], tip: 'Records of my days and feelings' },
  { c: 'Events', icon: 'calendar', hue: 'teal', types: ['Meetings', 'Interviews', 'Trips', 'Celebrations', 'Achievements', 'Visits'], tip: 'Things that happened or are scheduled' },
  { c: 'Media', icon: 'film', hue: 'rose', types: ['Books', 'Movies', 'Shows', 'Albums'], tip: 'Things made to be read or watched' },
  { c: 'Places', icon: 'pin', hue: 'sage', types: ['Cities', 'Restaurants'], tip: 'Places I visit or link to' },
  { c: 'Food', icon: 'coffee', hue: 'stone', types: ['Dishes', 'Drinks', 'Desserts', 'Recipes', 'Ingredients'], tip: 'Things I eat, drink or cook' },
  { c: 'Knowledge', icon: 'cap', hue: 'sky', types: ['Learning', 'Documentation', 'Prompts', 'Clippings', 'Quotes', 'Evergreen'], tip: 'What I am learning or keeping to learn from' },
  { c: 'Content', icon: 'spark', hue: 'sage', types: ['Posts', 'Stories', 'Reels', 'Jokes'], tip: 'Things I make for other people' },
  { c: 'Projects', icon: 'layers', hue: 'teal', types: ['Apps', 'Websites', 'Plugins', 'Learning'], tip: 'Things I am building' },
  { c: 'People', icon: 'users', hue: 'butter', types: ['Creators', 'Companies', 'Characters'], tip: 'People and organisations I link to' }
];
const b1Kind = (c) => B1_KINDS.find((k) => k.c === c) || B1_KINDS[0];
/* A guess by simple word rules (no AI). It is only a starting point: the picker lets you change both parts. */
function b1Guess(text) {
  const s = String(text || '').toLowerCase(), g = (c, ty, why) => ({ c, ty, why });
  if (/https?:\/\/|www\./.test(s)) return g('Knowledge', 'Clippings', 'it contains a web address');
  if (/\b(app|website|plugin|startup|tool)\b/.test(s)) return g('Ideas', /website|site/.test(s) ? 'Websites' : 'Apps', 'it sounds like something to build');
  if (/\b(restaurant|cafe|café|bistro|diner)\b/.test(s)) return g('Places', 'Restaurants', 'it mentions a restaurant or cafe');
  if (/\b(recipe|cook|bake|marinate)\b/.test(s)) return g('Food', 'Recipes', 'it sounds like a recipe');
  if (/\b(book|novel|read)\b/.test(s)) return g('Media', 'Books', 'it mentions a book');
  if (/\b(movie|film)\b/.test(s)) return g('Media', 'Movies', 'it mentions a film');
  if (/\b(show|series|episode|season)\b/.test(s)) return g('Media', 'Shows', 'it mentions a show');
  if (/\b(album|song|playlist)\b/.test(s)) return g('Media', 'Albums', 'it mentions music');
  if (/\binterview\b/.test(s)) return g('Events', 'Interviews', 'it mentions an interview');
  if (/\b(meeting|1:1|standup|call with|sync with)\b/.test(s)) return g('Events', 'Meetings', 'it mentions a meeting');
  if (/\b(trip|flight|itinerary|travel)\b/.test(s)) return g('Events', 'Trips', 'it mentions travel');
  if (/\b(reel|video|post|joke|blog)\b/.test(s)) return g('Content', /reel|video/.test(s) ? 'Reels' : /joke/.test(s) ? 'Jokes' : 'Posts', 'it sounds like something to publish');
  if (/\b(todo|to do|buy|need to|remember to|wishlist|goal|plan to)\b/.test(s)) return g('Plans', 'Tasks', 'it sounds like something to do');
  if (/\b(today i|i feel|i felt|feeling|dear diary|grateful)\b/.test(s)) return g('Journal', 'Daily Notes', 'it sounds like a journal line');
  if (/\b(learned|lesson|realised|realized|takeaway)\b/.test(s)) return g('Thoughts', 'Lessons', 'it sounds like a lesson');
  if (/\?\s*$/.test(s)) return g('Thoughts', 'Questions', 'it ends with a question mark');
  return g('Thoughts', '', 'nothing more specific stood out, so Thoughts is the safe default');
}
/* ----- Just captured: every entry shows what became of it, live ----- */
function b1Recent(e, patch) {
  const R = P.ui.recent || (P.ui.recent = []);
  const hit = R.find((x) => x.id === e.id);
  if (!hit) return () => {};
  const old = {}; Object.keys(patch).forEach((k) => { old[k] = hit[k]; }); Object.assign(hit, patch); P.saveUi();
  return () => { Object.assign(hit, old); P.saveUi(); };
}
/* The entry for an inbox line (made at capture time, or made now if the line came from your phone). */
function b1EntryFor(it) {
  const R = P.ui.recent || (P.ui.recent = []);
  let e = R.find((x) => x.kind === 'inbox' && x.line === it.line && !x.state);
  if (!e) { logCapture({ kind: 'inbox', text: it.text, path: P.settings.inboxPath, line: it.line }); e = R[0]; }
  return e;
}
/* ----- one inbox line becomes a task, a note, or goes to the archive; each says where it went ----- */
async function b1ToTask(it) {
  const pc = parseCapture('t: ' + it.text), e = b1EntryFor(it);
  const task = { text: pc.text || it.text, min: pc.min || 30, energy: pc.energy || 'med', due: pc.due, tag: pc.tag || 'prep' };
  task.section = pc.tag ? sectionFor(pc.tag) : 'Prep';
  const undoA = await P.store.addTask(task), undoB = await P.store.removeInboxItem(it), back = b1Recent(e, { state: 'task', to: P.settings.readyPath, toLabel: 'the queue, section ' + task.section, toLine: '- [ ] ' + task.text });
  P.learn('triage'); b1Last(P.settings.readyPath, null); P.refresh();
  toast('Now a task in your queue, section "' + task.section + '"', async () => { await undoA(); await undoB(); back(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.readyPath, null) });
}
async function b1ToArchive(it) {
  const e = b1EntryFor(it), undo = await P.store.archiveInboxItem(it), back = b1Recent(e, { state: 'archived', to: P.settings.archivePath, toLabel: 'the archive note' });
  P.learn('triage'); b1Last(P.settings.archivePath, null); P.refresh();
  toast('Moved to the archive note (' + P.settings.archivePath + ')', async () => { await undo(); back(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.archivePath, null) });
}
async function b1ToNote(it, o) {
  const e = b1EntryFor(it), first = STATUS_ORDER[1] || STATUS_ORDER[0], title = safeName(o.title || it.text).slice(0, 80);
  const f = await P.store.createNote({ title, category: o.category || '', status: first, extra: typeExtra(o.type), body: o.keepText ? it.text + '\n' : '' });
  const undoRm = await P.store.removeInboxItem(it), back = b1Recent(e, { state: 'note', to: f.path, toLabel: f.basename });
  P.learn('triage'); b1Last(f.path, null); P.refresh();
  toast('Created the note "' + f.basename + '"' + (o.category ? ' (' + o.category + (o.type ? ', ' + o.type : '') + ')' : ''), async () => { await P.app.vault.trash(f, true); P.store.invalidate(); await undoRm(); back(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
  await openFilePath(f.path, null); /* always show the note that was made, so it never feels lost */
  return f;
}
/* The kind picker. A detected default is already selected, so one click on Create is enough. */
class B1KindModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const g = b1Guess(o.text || o.title || ''), S = { c: g.c, ty: g.ty, keep: (o.text || '').length > 80 };
    const title = h('input', { type: 'text', class: 'hub-askin', 'aria-label': 'Note title', value: safeName(o.title || o.text || '').slice(0, 80), placeholder: 'Title of the note' });
    const why = h('div', { class: 'hub-faint hub-small' }), cats = h('div', { class: 'hub-chips hub-b1-kinds' }), types = h('div', { class: 'hub-chips' }), keep = h('label', { class: 'hub-b1-keep' });
    const draw = () => {
      why.textContent = o.text ? 'Suggested ' + g.c + (g.ty ? ' / ' + g.ty : '') + ' because ' + g.why + '. Change it if it is wrong.' : 'Pick a category and, if you like, a type.';
      cats.empty(); types.empty(); keep.empty();
      B1_KINDS.forEach((k) => cats.append(h('button', { class: 'hub-btn hub-b1-kind' + (S.c === k.c ? ' on' : ''), 'data-hue': k.hue, 'data-tip': k.tip, onclick: () => { S.c = k.c; S.ty = ''; draw(); } }, ico(k.icon), k.c)));
      const none = h('button', { class: 'hub-btn' + (!S.ty ? ' on' : ''), text: 'No type', 'data-tip': 'Type is optional. A plain thought or journal entry may have none', onclick: () => { S.ty = ''; draw(); } });
      add(types, [none].concat(b1Kind(S.c).types.map((t) => h('button', { class: 'hub-btn' + (S.ty === t ? ' on' : ''), text: t, onclick: () => { S.ty = t; draw(); } }))));
      if (o.text && o.text.length > 40) add(keep, [h('input', { type: 'checkbox', class: 'hub-cb', checked: S.keep ? true : null, onchange: (e) => { S.keep = e.target.checked; } }), ' Also put the full line inside the note']);
    };
    const go = async () => { const t = title.value.trim(); if (!t) { toast('Give the note a title first'); return; } this.close(); await guarded('b1note:' + t, () => o.run({ title: t, category: S.c, type: S.ty, keepText: S.keep })); };
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: o.heading || 'Make a note from this line' }), o.text ? h('div', { class: 'hub-b1-quote', text: o.text }) : null, h('div', { class: 'hub-sub3', text: 'Title' }), title,
      h('div', { class: 'hub-sub3', text: 'Category: what kind of note is this?' }), cats, h('div', { class: 'hub-sub3', text: 'Type: what specific form? (optional)' }), types, why, keep,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Create and open', 'data-tip': 'Creates one new note with these properties, removes the line from the inbox and opens the note. Undo is in the notice', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    draw(); window.setTimeout(() => { title.focus(); title.select(); }, 30);
  }
  onClose() { this.contentEl.empty(); }
}
function b1MakeNoteFlow(it) { new B1KindModal(P.app, { text: it.text, title: it.text, run: (opts) => b1ToNote(it, opts) }).open(); }

/* ----- Needs sorting as a compact board: 8 cards, then Show all grouped by age ----- */
let CP_ALL = false;
const CP_SHOW = 8;
function cpAge(iso) {
  if (!iso) return 'Undated';
  const d = dayDiff(todayKey(), String(iso).slice(0, 10));
  return d <= 1 ? 'Today and yesterday' : d <= 7 ? 'This week' : d <= 30 ? 'This month' : 'Older';
}
const CP_AGE_ORDER = ['Today and yesterday', 'This week', 'This month', 'Older', 'Undated'];
function cpAct(icon, label, tip, run, cls) { return h('button', { class: 'hub-cp-act' + (cls ? ' ' + cls : ''), 'aria-label': label, 'data-tip': tip || null, onclick: run }, ico(icon), h('span', { text: label })); }
function cpEmpty(icon, title, sub) { return h('li', { class: 'hub-cp-empty' }, h('span', { class: 'ring' }, ico(icon)), h('b', { text: title }), h('span', { text: sub })); }
function b1TriageRows(limit, showLines) {
  const first = STATUS_ORDER[1] || STATUS_ORDER[0], board = limit >= 30, items = [];
  (showLines ? P.store.inbox.slice(0, limit) : []).forEach((it) => {
    const g = b1Guess(it.text), k = b1Kind(g.c);
    items.push({ at: it.date || '', node: h('li', { class: 'hub-cp-card', 'data-hue': k.hue },
      h('span', { class: 'ic', 'data-tip': 'Looks like ' + g.c + (g.ty ? ' / ' + g.ty : '') + ' because ' + g.why }, ico(k.icon)),
      h('div', { class: 'bd' }, h('div', { class: 'tx', text: it.text }),
        h('div', { class: 'mt' }, chip(g.c + (g.ty ? ' · ' + g.ty : ''), k.hue), h('span', { class: 'hub-faint hub-small', text: it.date ? rel(it.date) : 'undated' }))),
      h('div', { class: 'acts' },
        cpAct('check', 'Task', 'Adds it to your queue note and removes the line from the inbox', () => guarded('triage:' + it.text, () => b1ToTask(it))),
        cpAct('pen', 'Note', 'Choose the category and type, then it creates the note and opens it', () => b1MakeNoteFlow(it)),
        cpAct('x', 'Archive', 'Moves the line to the archive note. Nothing is deleted', () => guarded('triage:' + it.text, () => b1ToArchive(it)), 'quiet'))) });
  });
  inboxNotes().slice(0, Math.max(0, limit - (showLines ? Math.min(limit, P.store.inbox.length) : 0))).forEach((n) => {
    const k = b1Kind(n.pc);
    items.push({ at: n.cr || '', node: h('li', { class: 'hub-cp-card', 'data-hue': k.hue },
      h('span', { class: 'ic' }, ico(n.pc ? k.icon : 'book')),
      h('div', { class: 'bd' }, h('div', { class: 'tx' }, cell(n, 't')), h('div', { class: 'mt' }, chip('Note', 'sage'), n.pc ? chip(n.pc, hueCat(n.pc)) : null, h('span', { class: 'hub-faint hub-small', text: rel(n.cr) + ' · ' + (n.s || first) }))),
      h('div', { class: 'acts' }, cpAct('expand', 'Open', null, () => openNote(n)),
        cpAct('layers', 'Move to', 'Choose a status for this note', (e) => pop(e.currentTarget, (p) => {
          STATUS_ORDER.filter((x) => x !== n.s).forEach((x) => p.append(h('button', { class: 'hub-btn flat start', text: x, onclick: async () => { closePop(); let undo; try { undo = await P.store.setStatus(n, x); } catch (err) { return; } P.learn('triage'); P.refresh(); toast('Moved "' + n.t + '" to ' + x, async () => { await undo(); P.refresh(); }, { label: 'Open', run: () => openNote(n) }); } })));
        })))) });
  });
  const wrap = h('div', { class: 'hub-cp-board' }), ul = h('ul', { class: 'hub-cp-cards' });
  if (!items.length) { ul.append(cpEmpty('check', 'Inbox zero', 'Nothing to sort. Capture something above and it lands here.')); wrap.append(ul); return wrap; }
  if (board && CP_ALL) {
    const by = {}; items.forEach((x) => { (by[cpAge(x.at)] = by[cpAge(x.at)] || []).push(x); });
    CP_AGE_ORDER.filter((a) => by[a]).forEach((a) => { ul.append(h('li', { class: 'hub-cp-gh' }, h('span', { text: a }), h('em', { text: by[a].length }))); by[a].forEach((x) => ul.append(x.node)); });
  } else (board ? items.slice(0, CP_SHOW) : items).forEach((x) => ul.append(x.node));
  wrap.append(ul);
  if (board && items.length > CP_SHOW) wrap.append(h('div', { class: 'hub-cp-more' }, h('button', { class: 'hub-btn', 'aria-expanded': String(CP_ALL), text: CP_ALL ? 'Show fewer' : 'Show all ' + items.length + ', grouped by age', onclick: () => { CP_ALL = !CP_ALL; P.refresh(); } }), CP_ALL ? null : h('span', { class: 'hub-faint hub-small', text: (items.length - CP_SHOW) + ' more waiting' })));
  return wrap;
}
/* ----- Just captured: a timeline, each entry follows what happens to the capture ----- */
function b1RecentCards(limit, o) { /* n6: o = { filter, bare, empty } so the Capture pipeline can reuse the same cards without the box around them */
  const all = P.ui.recent || [], list = (o && o.filter ? all.filter(o.filter) : all).slice(0, limit || 8), wrap = h('ul', { class: 'hub-cp-tl' });
  list.forEach((e) => {
    const stillIn = e.kind === 'inbox' && !e.state && P.store.inbox.some((x) => x.line === e.line), it = stillIn ? P.store.inbox.find((x) => x.line === e.line) : null;
    const k = e.kind === 'task' ? { icon: 'check', hue: 'teal' } : e.kind === 'quote' ? { icon: 'bookmark', hue: 'sage' } : e.kind === 'note' ? { icon: 'book', hue: 'sage' } : { icon: 'inbox', hue: 'butter' };
    let status, hue, openPath = e.path, openLine = e.line || null, where;
    if (e.state === 'note') { status = 'Now a note'; hue = 'sage'; openPath = e.to; openLine = null; where = 'Note: ' + e.toLabel; }
    else if (e.state === 'task') { status = 'Now a task'; hue = 'teal'; openPath = e.to; openLine = e.toLine || null; where = 'Task in ' + e.toLabel; }
    else if (e.state === 'archived') { status = 'Archived'; hue = 'stone'; openPath = e.to; openLine = null; where = 'In ' + e.toLabel; }
    else if (e.kind === 'inbox') { status = stillIn ? 'Waiting in the inbox' : 'No longer in the inbox'; hue = stillIn ? 'butter' : 'stone'; where = 'In ' + e.path; }
    else if (e.kind === 'task') { const t = P.store.tasks.find((x) => x.text === e.text); status = !t ? 'Not in the queue any more' : t.done ? 'Done' : 'In your queue'; hue = t && t.done ? 'sage' : t ? 'teal' : 'stone'; where = 'In ' + e.path + (e.section ? ', section ' + e.section : ''); }
    else { const gone = !P.store.fileAt(e.path); status = gone ? 'Renamed or deleted' : e.kind === 'quote' ? 'Saved quote' : 'New note'; hue = gone ? 'stone' : 'sage'; where = e.path; }
    wrap.append(h('li', { class: 'hub-cp-tli', 'data-hue': hue },
      h('span', { class: 'dot', 'data-tip': status }, ico(k.icon)),
      h('div', { class: 'bd' }, h('div', { class: 'tx', text: e.text }),
        h('div', { class: 'mt' }, chip(status, hue), e.due ? chip(dateWords(e.due), dayDiff(e.due, todayKey()) < 0 ? 'rose' : 'sky') : null, h('span', { class: 'hub-faint hub-small', text: b1Ago(e.at) })),
        h('div', { class: 'wh hub-faint hub-small', text: where })),
      h('div', { class: 'acts' },
        cpAct('expand', 'Open', 'Open where this went, at that line when it has one', () => openFilePath(openPath, openLine)),
        it ? cpAct('check', 'Task', 'Make it a task in your queue', () => guarded('triage:' + it.text, () => b1ToTask(it))) : null,
        it ? cpAct('pen', 'Note', null, () => b1MakeNoteFlow(it)) : null,
        it ? cpAct('x', 'Archive', null, () => guarded('triage:' + it.text, () => b1ToArchive(it)), 'quiet') : null)));
  });
  if (!list.length) wrap.append(cpEmpty('pen', (o && o.empty && o.empty[0]) || 'Nothing captured yet', (o && o.empty && o.empty[1]) || 'What you capture is listed here, with where it went.'));
  if (o && o.bare) return wrap;
  return section({ hue: 'butter', icon: 'inbox', title: 'Just captured', tour: 'recent', count: all.length || null, body: [wrap, h('div', { class: 'hub-foot' }, h('span', { text: 'The last 30 captures. Each follows what became of it.' }),
    all.length ? h('button', { class: 'hub-btn flat', text: 'Clear list', 'data-tip': 'Clears this list only. Your notes are not touched', onclick: () => { const prev = P.ui.recent; P.ui.recent = []; P.saveUi(); toast('Cleared the list', () => { P.ui.recent = prev; P.saveUi(); P.refresh(); }); P.refresh(); } }) : null)] });
}
/* ----- Recently created: a receipt for every note Chartroom made, with a way to open it ----- */
function b1MadeSection(limit, o) { /* n6: o = { filter, bare } */
  const R = (o && o.filter ? (P.ui.b1made || []).filter(o.filter) : (P.ui.b1made || [])).slice(0, limit || 8), wrap = h('ul', { class: 'hub-cp-cards compact' });
  R.forEach((m) => {
    const f = P.store.fileAt(m.path);
    wrap.append(h('li', { class: 'hub-cp-card always', 'data-hue': f ? 'sage' : 'stone' }, h('span', { class: 'ic' }, ico('book')),
      h('div', { class: 'bd' }, h('div', { class: 'tx', text: m.title }), h('div', { class: 'mt' }, chip(f ? 'Created' : 'Moved or deleted', f ? 'sage' : 'stone'), h('span', { class: 'hub-faint hub-small', text: b1Ago(m.at) + (m.via ? ' · ' + m.via : '') }))),
      h('div', { class: 'acts' }, f ? cpAct('expand', 'Open', 'Open ' + m.path, () => openFilePath(m.path, null), 'solid') : null)));
  });
  if (o && o.bare) return R.length ? wrap : null;
  if (!R.length) wrap.append(cpEmpty('plus', 'No receipts yet', 'Notes Chartroom creates for you are listed here, so you can always open them.'));
  return section({ hue: 'sage', icon: 'plus', title: 'Recently created', tour: 'madelist', count: (P.ui.b1made || []).length || null, body: [wrap, h('div', { class: 'hub-foot' }, h('span', { text: 'Every note Chartroom creates is listed here, newest first. It never edits your other notes.' }))] });
}

/* ----- Log something: kinds with their properties, or any of your templates ----- */
function b1TemplateFiles() {
  let folder = 'Templates';
  try { const tp = P.app.internalPlugins && P.app.internalPlugins.getPluginById && P.app.internalPlugins.getPluginById('templates'); if (tp && tp.instance && tp.instance.options && tp.instance.options.folder) folder = tp.instance.options.folder; } catch (e) { /* use the default folder name */ }
  const dir = cleanFolder(folder) + '/';
  return P.app.vault.getMarkdownFiles().filter((f) => f.path.indexOf(dir) === 0 && f.path.slice(dir.length).indexOf('/') < 0).sort((a, b) => (a.basename < b.basename ? -1 : 1));
}
async function b1FromTemplate(tf, title) {
  let body = await P.app.vault.read(tf);
  const now = new Date(), tm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  body = body.replace(/\{\{title\}\}/gi, title).replace(/\{\{date(?::[^}]*)?\}\}/gi, todayKey()).replace(/\{\{time(?::[^}]*)?\}\}/gi, tm);
  if (/^---\r?\n/.test(body)) { if (/^modified:.*$/m.test(body)) body = body.replace(/^modified:.*$/m, 'modified: ' + isoNow()); if (!/^created:/m.test(body)) body = body.replace(/^---\r?\n/, '---\ncreated: ' + isoNow() + '\n'); }
  let path = normalizePath(safeName(title) + '.md'), i = 2;
  while (P.app.vault.getAbstractFileByPath(path)) path = normalizePath(safeName(title) + ' ' + (i++) + '.md');
  const f = await P.app.vault.create(path, body);
  P.mine.add(f.path); P.store.invalidate(); P.learn('note'); b1Made(f, { via: 'Template: ' + tf.basename });
  const undoLog = logCapture({ kind: 'note', text: f.basename, path: f.path, category: 'From ' + tf.basename });
  P.refresh();
  toast('Created "' + f.basename + '" from the template "' + tf.basename + '"', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
  return f;
}
class B1LogModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); el.addClass('hub-b1-log');
    const kinds = h('div', { class: 'hub-b1-tiles' }), form = h('div', { class: 'hub-b1-form' }), tpls = h('div', { class: 'hub-chips' });
    let cur = null; const F = { title: '', date: todayKey(), v: {} };
    const drawForm = () => {
      form.empty(); if (!cur) return;
      const k = cur, title = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Name of the ' + k.name.toLowerCase(), 'aria-label': 'Name', value: F.title, oninput: (e) => { F.title = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') save(); } });
      const dt = h('input', { type: 'date', class: 'hub-date-in', value: F.date, 'aria-label': 'Date', onchange: (e) => { F.date = e.target.value; } });
      const rows = [h('div', { class: 'hub-b1-frow' }, h('span', { class: 'lb', text: 'Name' }), title), h('div', { class: 'hub-b1-frow' }, h('span', { class: 'lb', text: 'Date' }), dt)];
      k.fields.slice(0, 7).forEach((p) => {
        if (p.toLowerCase() === logRole('date').toLowerCase()) return;
        const info = propInfo(p), inp = h('input', { type: info.kind === 'number' ? 'number' : 'text', class: 'hub-askin', 'aria-label': niceProp(p), value: F.v[p] || '', placeholder: info.multi ? 'one or more, separated by commas' : '', oninput: (e) => { F.v[p] = e.target.value; } });
        const quick = logValues(p, k, 6).map((v) => h('button', { class: 'hub-chip hub-exbtn', text: v, onclick: () => { inp.value = info.multi && inp.value ? inp.value + ', ' + v : v; F.v[p] = inp.value; } }));
        rows.push(h('div', { class: 'hub-b1-frow' }, h('span', { class: 'lb', text: niceProp(p), 'data-tip': 'The property "' + p + '" in the new note' }), h('div', { class: 'in' }, inp, quick.length ? h('div', { class: 'hub-chips' }, quick) : null)));
      });
      add(form, [h('div', { class: 'hub-sub3', text: 'Log a ' + k.name.toLowerCase() }), rows, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Create and open', 'data-tip': 'Creates one new note with these properties and opens it', onclick: save }))]);
      window.setTimeout(() => title.focus(), 20);
    };
    const save = async () => {
      if (!cur || !F.title.trim()) { toast('Give it a name first'); return; }
      const v = {}; Object.keys(F.v).forEach((p) => { const raw = String(F.v[p] || '').trim(); if (raw) v[p] = propInfo(p).multi ? raw.split(/\s*,\s*/).filter(Boolean) : raw; });
      const file = await saveLog(cur, { title: F.title.trim(), date: F.date, body: '', why: '', v });
      if (file) { this.close(); await openFilePath(file.path, null); }
    };
    logOn().forEach((k) => kinds.append(h('button', { class: 'hub-ktile hub-b1-tile', 'data-hue': k.hue, 'data-tip': 'Asks for: ' + (k.fields.join(', ') || 'a name only'), onclick: () => { cur = k; F.v = {}; kinds.querySelectorAll('.hub-b1-tile').forEach((x) => x.classList.remove('on')); drawForm(); } }, h('span', { class: 'hd' }, ico(k.icon), h('span', { text: k.name })))));
    const tf = b1TemplateFiles();
    tf.forEach((f) => tpls.append(h('button', { class: 'hub-btn', text: f.basename.replace(/\s*template$/i, ''), 'data-tip': 'Creates a new note from "' + f.path + '" and opens it', onclick: () => { this.close(); new AskModal(P.app, { title: 'Name the new note', placeholder: f.basename.replace(/\s*template$/i, '') + ' name', cta: 'Create and open', onSubmit: async (name) => { const n = await guardedSave('b1tpl:' + f.path, () => b1FromTemplate(f, name)); if (n) await openFilePath(n.path, null); } }).open(); } })));
    add(el, [h('h2', { text: 'Log something' }), h('div', { class: 'hub-muted', text: 'Pick what you are logging. Chartroom creates one new note and opens it. Your other notes are not changed.' }),
      h('div', { class: 'hub-sub3', text: 'A kind, with its properties' }), kinds.children.length ? kinds : h('div', { class: 'hub-muted hub-small', text: 'No kinds are switched on. Open the Log page to set them up.' }), form,
      h('div', { class: 'hub-sub3', text: 'Or start from one of your templates' + (tf.length ? ' (' + tf.length + ')' : '') }), tf.length ? tpls : h('div', { class: 'hub-muted hub-small', text: 'No templates found in your Templates folder.' }),
      h('div', { class: 'hub-sub3', text: 'Or' }), h('div', { class: 'hub-chips' },
        h('button', { class: 'hub-btn', text: 'A quick note with a category', 'data-tip': 'Pick a category and type from your vault system', onclick: () => { this.close(); new B1KindModal(P.app, { heading: 'New note', text: '', title: '', run: async (o) => { const f = await P.store.createNote({ title: o.title, category: o.category, extra: typeExtra(o.type) }); P.refresh(); toast('Created the note "' + f.basename + '"', null, { label: 'Open', run: () => openFilePath(f.path, null) }); await openFilePath(f.path, null); } }).open(); } }),
        h('button', { class: 'hub-btn flat', text: 'Open the full Log page', 'data-tip': 'The Log tab shows a live preview and the six-month bars for each kind', onclick: () => { this.close(); openPageTab('capture', 'log'); } }))]);
  }
  onClose() { this.contentEl.empty(); }
}
function b1OpenLog() { new B1LogModal(P.app).open(); }

/* ----- task dates: one plain-text convention, many ways to write it ----- */
/* Chartroom reads all of these, and writes the style the line already uses (or [due:: 2026-11-20] for a line with none):
     [due:: 2026-11-20]   (due:: 2026-11-20)   📅 2026-11-20   (the Tasks plugin) */
const b1Closed = (t) => !!(P.ui.tk.closed && P.ui.tk.closed[taskKey(t)]);
function b1DueInfo(due) {
  const n = dayDiff(due, todayKey());
  if (n < 0) return { l: 'overdue ' + (-n) + (n === -1 ? ' day' : ' days'), hue: 'rose' };
  if (n === 0) return { l: 'due today', hue: 'butter' };
  if (n === 1) return { l: 'due tomorrow', hue: 'sky' };
  if (n <= 7) return { l: 'due in ' + n + ' days', hue: 'sky' };
  return { l: 'due ' + D(due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), hue: 'stone' };
}
function b1LineWithDue(raw, iso) {
  const style = /📅/.test(raw) ? 'emoji' : /\(due::/i.test(raw) ? 'paren' : /\[due::/i.test(raw) ? 'bracket' : (P.ui.tk.dateFmt === 'emoji' ? 'emoji' : 'bracket');
  const tok = style === 'emoji' ? '📅 ' + iso : style === 'paren' ? '(due:: ' + iso + ')' : '[due:: ' + iso + ']';
  let s = raw;
  const had = /\s*[[(]due::\s*[^\])]*[\])]/i.test(s) || /\s*📅\s*\d{4}-\d{2}-\d{2}/.test(s);
  s = s.replace(/[[(]due::\s*[^\])]*[\])]/i, iso ? tok : '').replace(/📅\s*\d{4}-\d{2}-\d{2}/, iso ? tok : '');
  if (!had && iso) s = s.replace(/\s+$/, '') + ' ' + tok;
  return s.replace(/\s+$/, '');
}
async function b1SetDue(t, iso) {
  guardWrite(t.n);
  const next = b1LineWithDue(t.raw, iso), before = t.raw, oldDue = t.due;
  let hit = 0;
  const undo = await editBoxes(t.n, (ls) => { let k = 0; for (let i = 0; i < ls.length; i++) if (ls[i] === before && ++k === t.nth) { ls[i] = next; hit = 1; return true; } return false; });
  if (!undo) return null;
  const doc = P.search.docs.get(t.n.path); /* keep the in-memory index in step so the list is right at once */
  if (doc) { const ls = doc.text.split('\n'); let k = 0; for (let i = 0; i < ls.length; i++) if (ls[i].replace(/\r$/, '') === before && ++k === t.nth) { ls[i] = ls[i].replace(before, next); break; } doc.text = ls.join('\n'); }
  t.raw = next; t.due = iso || '';
  TASK_SCAN = null;
  P.learn('tasks');
  return async () => { await undo(); t.raw = before; t.due = oldDue; TASK_SCAN = null; if (doc) { doc.text = doc.text.replace(next, before); } };
}
const b1QuickDates = () => { const t = dateFromToday(0), nm = dateFromToday(((8 - t.getDay()) % 7) || 7); return [['Today', key(t)], ['Tomorrow', key(dateFromToday(1))], ['Next Monday', key(nm)], ['In a week', key(dateFromToday(7))]]; };
function b1DatePop(btn, t, again) {
  pop(btn, (p) => {
    const apply = async (iso) => { closePop(); let undo; try { undo = await b1SetDue(t, iso); } catch (e) { return; } if (!undo) { toast('That line has changed in "' + t.n.t + '", so nothing was edited. Reload the list and try again.'); return; } toast(iso ? 'Due date ' + iso + ' written on the line in "' + t.n.t + '"' : 'Due date removed', async () => { await undo(); again(); }, { label: 'Open', run: () => openTaskLine(t) }); again(); };
    add(p, [h('h4', { text: 'Due date' }), h('div', { class: 'hub-chips' }, b1QuickDates().map(([l, d]) => h('button', { class: 'hub-btn' + (t.due === d ? ' on' : ''), text: l, onclick: () => apply(d) }))),
      h('input', { type: 'date', class: 'hub-date-in', value: t.due || '', 'aria-label': 'Pick a due date', onchange: (e) => { if (e.target.value) apply(e.target.value); } }),
      t.due ? h('button', { class: 'hub-btn flat', text: 'Remove the date', onclick: () => apply('') }) : null,
      h('div', { class: 'hub-faint hub-small', text: 'Edits this one line in your note and keeps its style. Undo is in the notice.' })]);
  });
}
function b1DueChip(t, again) {
  if (!t.due) return t.state === 'open' ? h('button', { class: 'hub-chip hub-b1-adddate', text: '+ date', 'data-tip': 'Give this task a due date. It is written on the line in your note', onclick: (e) => b1DatePop(e.currentTarget, t, again) }) : null;
  const i = b1DueInfo(t.due);
  return h('button', { class: 'hub-chip hub-b1-due', 'data-hue': i.hue, text: i.l, 'data-tip': 'Due ' + t.due + '. Click to change the date', onclick: (e) => b1DatePop(e.currentTarget, t, again) });
}
/* Everything with a due date, from the queue and from notes, soonest first. Home and reminders can read this. */
function b1TasksWithDue(days) {
  const today = todayKey(), out = [];
  P.store.tasks.filter((t) => !t.done && t.due).forEach((t) => out.push({ text: t.text, due: t.due, pri: t.pri || 0, source: 'queue', path: P.settings.readyPath, open: () => openFilePath(P.settings.readyPath, t.line) }));
  scanVaultTasks().filter((t) => t.state === 'open' && t.due && !isHidden(t)).forEach((t) => out.push({ text: t.text, due: t.due, pri: t.pri, source: 'note', path: t.n.path, note: t.n.t, open: () => openTaskLine(t) }));
  return out.filter((x) => days == null || dayDiff(x.due, today) <= days).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : b.pri - a.pri));
}
/* Hidden tasks: close them all in Chartroom's own data. Notes are not touched. */
function b1HiddenBar(hiddenList, again) {
  const closed = Object.keys(P.ui.tk.closed || {}).length, n = hiddenList.length;
  return h('div', { class: 'hub-b1-hbar' }, h('span', { class: 'hub-muted', text: n + ' hidden task' + (n === 1 ? '' : 's') + (closed ? ' · ' + closed + ' closed earlier' : '') }), h('span', { class: 'hub-sp' }),
    n ? h('button', { class: 'hub-btn pri', text: 'Close all hidden tasks (' + n + ')', 'data-tip': 'Marks them closed inside Chartroom so they leave every list. The checkboxes in your notes stay exactly as they are', onclick: () => new ConfirmModal(P.app, { title: 'Close ' + n + ' hidden task' + (n === 1 ? '' : 's') + '?', body: 'They are closed inside Chartroom only: they stop appearing in Tasks, the calendar and Home. No checkbox in any note is ticked or changed. You can undo this right after, or reopen them later.', yes: 'Close ' + n, yesTip: 'Close them in Chartroom', onYes: () => {
      const C = P.ui.tk.closed || (P.ui.tk.closed = {}), keys = hiddenList.map(taskKey), today = todayKey(); keys.forEach((k) => { C[k] = today; }); P.saveUi(); again();
      toast('Closed ' + n + ' hidden task' + (n === 1 ? '' : 's') + ' in Chartroom. Your notes were not changed.', () => { keys.forEach((k) => { delete C[k]; }); P.saveUi(); again(); });
    } }).open() }) : null,
    closed ? h('button', { class: 'hub-btn flat', text: 'Reopen the ' + closed + ' closed', 'data-tip': 'Brings closed tasks back to the hidden list', onclick: () => { const prev = P.ui.tk.closed; P.ui.tk.closed = {}; P.saveUi(); again(); toast('Reopened ' + closed + ' task' + (closed === 1 ? '' : 's'), () => { P.ui.tk.closed = prev; P.saveUi(); again(); }); } }) : null);
}
/* The task creator: words, a date picker, priority, time and project. It writes to the queue note, which Chartroom owns. */
class B1TaskModal extends Modal {
  constructor(app, o) { super(app); this.o = o || {}; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const S = { due: this.o.due || '', pri: '', min: 30, section: '' };
    const text = h('input', { type: 'text', class: 'hub-askin', placeholder: 'What needs doing? Markers like ~15m @fri #tag work too', 'aria-label': 'Task' });
    const body = h('div', { class: 'hub-b1-form' }), sections = queueSections();
    const draw = () => {
      body.empty();
      const chips = (arr, cur, on) => h('div', { class: 'hub-chips' }, arr.map(([l, v]) => h('button', { class: 'hub-btn' + (cur === v ? ' on' : ''), text: l, onclick: () => { on(cur === v ? (typeof v === 'number' ? 30 : '') : v); draw(); } })));
      const dt = h('input', { type: 'date', class: 'hub-date-in', value: S.due, 'aria-label': 'Due date', onchange: (e) => { S.due = e.target.value; draw(); } });
      const sel = h('select', { 'aria-label': 'Project or section', onchange: (e) => { if (e.target.value === '__new') { e.target.value = S.section; new AskModal(P.app, { title: 'New section in your queue', placeholder: 'For example: Home, Studio, Errands', cta: 'Use it', onSubmit: async (v) => { S.section = v.trim(); draw(); } }).open(); return; } S.section = e.target.value; } });
      projectOptions(sel, S.section);
      const row = (lb, kids, tip) => h('div', { class: 'hub-b1-frow' }, h('span', { class: 'lb', text: lb, 'data-tip': tip || null }), h('div', { class: 'in' }, kids));
      add(body, [row('Due', [chips(b1QuickDates(), S.due, (v) => { S.due = v; }), dt, S.due ? h('span', { class: 'hub-faint hub-small', text: dateWords(S.due) }) : null], 'Saved on the task as [due:: date], which Chartroom, Dataview and the calendar all read'),
        row('Priority', chips([['Low', 'low'], ['Medium', 'medium'], ['High', 'high']], S.pri, (v) => { S.pri = v; })), row('Time', chips([['15 min', 15], ['30 min', 30], ['60 min', 60], ['90 min', 90]], S.min, (v) => { S.min = v; })), row('Project', sel, 'Tasks are filed under a section of your queue note')]);
    };
    const go = async () => {
      const v = text.value.trim(); if (!v) { toast('Write the task first'); return; }
      this.close();
      await guarded('b1task:' + v, async () => {
        const pc = parseCapture('t: ' + v), task = { text: pc.text || v, min: pc.min || S.min, energy: pc.energy || '', due: S.due || pc.due, tag: pc.tag, pri: S.pri };
        task.section = S.section || sectionFor(pc.tag);
        const undo = await P.store.addTask(task), undoLog = logCapture({ kind: 'task', text: task.text, path: P.settings.readyPath, line: '- [ ] ' + task.text, due: task.due, section: task.section });
        P.learn('smart'); b1Last(P.settings.readyPath, null); P.refresh();
        toast('Added to your queue under "' + task.section + '": ' + describeTask(Object.assign({}, pc, task)), async () => { await undo(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.readyPath, null) });
      });
    };
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'New task' }), text, body, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add task', 'data-tip': 'Adds one line to your queue note', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    draw(); window.setTimeout(() => text.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
const b1NewTask = (o) => new B1TaskModal(P.app, o).open();
