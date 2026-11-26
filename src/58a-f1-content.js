/* ---------- Content pipeline as a view over notes (prefix f1) ----------
   A card is a note: category Content, or category Ideas whose type says what it would become (Posts, Stories, Reels, Jokes).
   The column is the note's own status. Moving a card changes that one note's status, with Undo, through the same path as the Board.
   Ideas that only existed in Chartroom's data are turned into notes when you press a button, and then leave the data. */
const F1_CONTENT_TYPES = ['Posts', 'Stories', 'Reels', 'Jokes'];
const F1_DEFAULT_STAGES = [['Idea', ['', 'Inbox']], ['Backlog', ['Backlog']], ['Incubating', ['Incubating']], ['In progress', ['Work-In-Progress', 'In progress', 'WIP']], ['Published', ['Published', 'Complete', 'Completed', 'Done']]];
/* Column list: from the setting (comma separated status names, first one also takes notes with no status) or the default five. */
function f1Stages() {
  const own = csv(P.settings.contentStages || '');
  if (own.length >= 2) return own.map((s, i) => [s, i === 0 ? ['', 'Inbox', s] : [s]]);
  return F1_DEFAULT_STAGES.map((s) => [s[0], s[1]]);
}
function f1IsContent(n) {
  const types = n.ty.filter((t) => F1_CONTENT_TYPES.indexOf(t) >= 0);
  return n.c.indexOf('Content') >= 0 || (n.c.indexOf('Ideas') >= 0 && types.length > 0);
}
function f1StageOf(n, stages) {
  const s = (n.s || '').toLowerCase();
  let i = stages.findIndex((st) => st[1].some((v) => v.toLowerCase() === s));
  if (i < 0) i = isDoneStatus(n.s) ? stages.length - 1 : 0;
  return i;
}
function f1ContentNotes() { return P.store.notes().filter(f1IsContent); }
/* The status value a column writes: the first real status name of the stage, or none for the first column. */
const f1StageValue = (st, i) => (i === 0 ? '' : st[1][0] || st[0]);
async function f1MoveContent(n, stages, from, to) {
  const v = f1StageValue(stages[to], to), prevS = n.s;
  const undo = await P.store.setStatus(n, v);
  P.refresh();
  if (to === stages.length - 1) { P.logEvent('posted'); P.learn('content'); }
  toast('"' + n.t + '" is now ' + stages[to][0], async () => { await undo(); P.refresh(); });
  return prevS;
}
async function f1NewContentIdea(title, type, stages) {
  const cat = categoryGuess('Ideas') || 'Ideas';
  const f = await P.store.createNote({ title, category: cat, status: '', body: '', extra: ['type:', '  - "[[' + type + ']]"'] });
  P.logEvent('idea'); P.refresh();
  toast('Created "' + f.basename + '" as an idea (' + type + '). It is a real note now.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
  return f;
}
/* Ideas kept in Chartroom's data before this change. */
const f1OldIdeas = () => (P.ui.content && Array.isArray(P.ui.content.items) ? P.ui.content.items : []);
async function f1MigrateAsList(items) {
  const lines = items.map((it) => '- ' + it.title + ' (' + (['Idea', 'Script', 'Recorded', 'Edited', 'Posted'][it.stage] || 'Idea') + (it.created ? ', ' + it.created : '') + ')' + (it.note ? ' [[' + String(it.note).replace(/^.*\//, '').replace(/\.md$/, '') + ']]' : ''));
  const path = normalizePath(P.settings.folder + '/Content ideas.md'), have = P.app.vault.getAbstractFileByPath(path);
  let f = have;
  if (!f) f = await P.store.ensureFile(path, '---\ncategories:\n  - "[[Ideas]]"\ntype:\n  - "[[Posts]]"\n---\nContent ideas that used to live in Chartroom\'s data. Turn one into its own note when it is worth it.\n\n');
  await P.app.vault.process(f, (d) => d.replace(/\s*$/, '\n') + lines.join('\n') + '\n');
  return f;
}
async function f1MigrateAsNotes(items) {
  const made = [];
  for (const it of items) {
    const st = Math.max(0, Math.min(4, it.stage || 0)), status = ['', 'Backlog', 'Incubating', 'Work-In-Progress', 'Published'][st];
    const f = await P.store.createNote({ title: it.title, category: categoryGuess('Ideas') || 'Ideas', status: status || '', body: '', extra: ['type:', '  - "[[Posts]]"'] });
    made.push(f);
  }
  return made;
}
function f1MigrationBar() {
  const items = f1OldIdeas().slice();
  if (!items.length) return null;
  const clear = (undoItems) => { P.ui.content.items = []; P.saveUi(); return () => { P.ui.content.items = undoItems; P.saveUi(); }; };
  return h('div', { class: 'hub-f1-mig', 'data-tip': 'These ideas were stored in the plugin\'s own data file, which is not where your notes live. Move them into your vault and they leave the data file.' },
    h('b', { text: items.length + ' idea' + (items.length === 1 ? '' : 's') + ' still in Chartroom\'s data. ' }), 'Move them into your notes: ',
    h('button', { class: 'hub-btn', text: 'One list note', 'data-tip': 'Adds them as lines to one new note, Chartroom Hub/Content ideas', onclick: () => guardedSave('f1mig', async () => { const f = await f1MigrateAsList(items); const restore = clear(items); P.refresh(); toast('Moved ' + items.length + ' into "' + f.basename + '"', () => { restore(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) }); }) }),
    h('button', { class: 'hub-btn', text: 'One note each', 'data-tip': 'Creates one new idea note per item, with the status that matches its stage', onclick: () => guardedSave('f1mig', async () => { const fs = await f1MigrateAsNotes(items); const restore = clear(items); P.refresh(); toast('Created ' + fs.length + ' idea notes', async () => { for (const f of fs) await P.app.vault.trash(f, true); P.store.invalidate(); restore(); P.refresh(); }); }) }));
}
function f1ContentSection(B) {
  const stages = f1Stages(), notes = f1ContentNotes(), again = () => P.refresh(), cols = h('div', { class: 'hub-pipe' });
  const per = notes.map((n) => ({ n, i: f1StageOf(n, stages) }));
  let type = 'Posts';
  stages.forEach((st, si) => {
    const items = per.filter((x) => x.i === si).map((x) => x.n).sort((a, b) => (a.md < b.md ? 1 : -1));
    const col = h('div', { class: 'hub-pcol', 'data-hue': ['stone', 'butter', 'sky', 'teal', 'sage'][si % 5] }, h('h3', null, h('i'), st[0], h('span', { text: items.length })));
    i6More(col, items.map((n) => h('div', { class: 'hub-pcard' }, h('div', { class: 't' }, h('a', { class: 'hub-wl', text: n.t, 'data-tip': 'Open the note', onclick: () => openNote(n) })),
      h('div', { class: 'ft' }, n.ty[0] ? h('span', { class: 'hub-muted hub-small', text: n.ty[0] }) : null,
        h('button', { class: 'hub-btn flat', 'aria-label': 'Move back', 'data-tip': 'Sets this note\'s status to ' + (si > 0 ? stages[si - 1][0] : 'the first stage') + '. One note, with Undo', disabled: si === 0 ? true : null, text: '◂', onclick: () => f1MoveContent(n, stages, si, si - 1).catch((e) => { if (!(e instanceof ReadOnlyError)) throw e; }) }),
        h('button', { class: 'hub-btn flat', 'aria-label': 'Move forward', 'data-tip': 'Sets this note\'s status to ' + (stages[si + 1] ? stages[si + 1][0] : 'the last stage') + '. One note, with Undo', disabled: si === stages.length - 1 ? true : null, text: '▸', onclick: () => f1MoveContent(n, stages, si, si + 1).catch((e) => { if (!(e instanceof ReadOnlyError)) throw e; }) })))), 12, 'pipe:' + si, 'ideas');
    if (si === 0) {
      const sel = h('select', { class: 'hub-f1-sel', 'aria-label': 'Type of the new idea', 'data-tip': 'The type says what it would become' }, F1_CONTENT_TYPES.map((t) => h('option', { value: t, text: t })));
      sel.addEventListener('change', () => { type = sel.value; });
      col.append(h('label', { class: 'hub-dayadd sm' }, ico('plus'), h('input', { placeholder: 'Add an idea', 'aria-label': 'Add an idea', 'data-tip': 'Creates a new idea note (category Ideas) with the type on the right', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const t = e.target.value.trim(); e.target.value = ''; guardedSave('f1idea', () => f1NewContentIdea(t, type, stages)); } } })), sel);
    }
    cols.append(col);
  });
  const mo = todayKey().slice(0, 7), posted = notes.filter((n) => { const p = (n.x.published || [])[0] || ''; return p.slice(0, 7) === mo || (f1StageOf(n, stages) === stages.length - 1 && n.md.slice(0, 7) === mo && !p); }).length;
  return section({ hue: 'rose', icon: 'flag', title: 'Content pipeline', count: notes.length + ' notes', tour: 'content', body: [f1MigrationBar(), cols,
    h('div', { class: 'hub-foot' }, h('span', { text: posted + ' published this month. Cards are your notes (category Content, or Ideas of type Posts, Stories, Reels, Jokes); the column is the status.' }), h('span', { class: 'hub-faint hub-small', text: 'Stage names are in Settings, Advanced' }))] });
}
