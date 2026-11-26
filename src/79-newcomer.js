/* ---------- newcomer help: first-run welcome, the "write a note Chartroom understands" missions, the glossary ----------
   Nothing here writes to a note. The only state is ui.nc (per device, see LOCAL_UI): w is '' (not asked), 'learn' or 'later' (asked,
   Home keeps a quiet Set up row), 'done' (Detect has been applied) or 'skip'. Existing installs have no ui.nc, so they never see any of it. */
const NC_GUIDE = 'Vault Guide - How to write your notes for Chartroom';
function ncOpenGuide() {
  let f = null;
  try { f = P.app.metadataCache.getFirstLinkpathDest(NC_GUIDE, ''); } catch (e) { f = null; }
  if (!f) { const hit = P.store.findNote(NC_GUIDE); f = hit && hit.file; }
  if (f) openFilePath(f.path, null);
  else toast('The Vault Guide note is not in this vault. It comes with the demo vault. The Vault system page explains the same things.');
}
/* Ticks the "write a note" missions from what your notes already contain, so people who have done it are not sent back. Silent, no toast. */
let ncLast = 0;
function ncTick() {
  const L = P.ui && P.ui.learn; if (!L || !L.done) return;
  if (!P.ui.nc || Date.now() - ncLast < 30000) return; /* only on fresh installs, and at most every 30 seconds: it reads every note */
  ncLast = Date.now();
  const todo = ['nc-cat', 'nc-type', 'nc-status', 'nc-person'].filter((id) => !L.done[id]); if (!todo.length) return;
  const own = (n) => n.path.indexOf(PRACTICE_DIR + '/') === 0 || n.path.indexOf(P.settings.folder + '/') === 0 || [P.settings.inboxPath, P.settings.readyPath, P.settings.archivePath].indexOf(n.path) >= 0;
  const got = {};
  try {
    P.store.notes().forEach((n) => {
      if (own(n)) return;
      if (n.c.length) got['nc-cat'] = 1;
      if (n.ty.length) got['nc-type'] = 1;
      if (n.s) got['nc-status'] = 1;
      if (!got['nc-person'] && isPerson(n) && propOf(n, ['cadence'])) got['nc-person'] = 1;
    });
  } catch (e) { return; }
  let any = false; todo.forEach((id) => { if (got[id]) { L.done[id] = todayKey(); any = true; } });
  if (any) P.saveUi();
}
function ncGuideRow() {
  return h('div', { class: 'hub-chips hub-gap2 hub-nc-guide' },
    h('button', { class: 'hub-btn pri', 'data-tip': 'Opens the bundled note that explains categories, type, status and cadence with examples', onclick: () => ncOpenGuide() }, ico('clip'), 'Open the Vault Guide'),
    h('span', { class: 'hub-muted hub-small', text: 'These missions tick themselves when a note in your vault has the property.' }));
}
const NC_GLOSSARY = [
  ['Library', 'Your notes laid out as a board, views, a calendar and a work page.'],
  ['Garden', 'Where old notes and ideas come back a few at a time, so they do not get lost.'],
  ['Weave', 'Notes that mention each other by name without a link between them, so you can connect them.'],
  ['Lens', 'A saved way of picking notes, such as everything in a folder or with a status. Views shows a lens as a board, table or list.'],
  ['Footprints', 'Small notes Chartroom saves when you close the day: what you wrote, finished and logged.'],
  ['Future me', 'Letters, decisions and a sentence for each month, written for the person you will be.'],
  ['Needs sorting', 'New captures waiting for you to decide: a task, a note or the archive.'],
  ['Routines', 'Habits and upkeep that come round again, such as a haircut every 45 days.'],
  ['Brag sheet', 'A list of what you got done over a period, built from your finished work.'],
  ['Looking back', 'Decisions and opinions with a day set to ask yourself: do I still hold this?']
];
function ncGlossary() {
  return section({ hue: 'stone', icon: 'book', title: 'Words Chartroom uses', count: NC_GLOSSARY.length + ' terms', body: h('dl', { class: 'hub-nc-gl' }, NC_GLOSSARY.map(([t, d]) => h('div', { class: 'r' }, h('dt', { text: t }), h('dd', { text: d })))) });
}
/* The quiet row on Home until Detect has been applied or the welcome was skipped. */
function ncHomeRow() {
  const nc = P.ui.nc; if (!nc || nc.w === 'done' || nc.w === 'skip' || nc.w === '') return null;
  return h('div', { class: 'hub-nc-row', role: 'note' }, h('span', { class: 'hub-nc-rt', text: 'Set up Chartroom from your vault when you are ready. It changes only its own settings.' }),
    h('button', { class: 'hub-btn', text: 'Set up', onclick: () => new SetupModal(P.app).open() }),
    h('button', { class: 'hub-btn flat', text: 'Not now', 'aria-label': 'Hide the set up row', onclick: () => { nc.w = 'skip'; P.saveUi(); P.refresh(); } }));
}
class WelcomeModal extends Modal {
  constructor(app) { super(app); }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek', 'hub-nc-welcome');
    const pick = (w, then) => { P.ui.nc = P.ui.nc || {}; P.ui.nc.w = w; P.saveUi(); this.close(); if (then) then(); P.refresh(); };
    add(el, [h('h2', { text: 'Welcome to ' + NAME() }),
      h('p', { text: NAME() + ' turns the notes you already have into a board, a calendar, a to-do list and a place to look back.' }),
      h('p', { class: 'hub-muted', text: 'It reads the properties in your notes, such as category, type and status. Your notes stay plain Markdown.' }),
      h('div', { class: 'hub-nc-box' },
        h('div', { class: 'hub-nc-bh', text: 'What Set up from my vault does' }),
        h('ul', null, h('li', { text: 'It looks at your statuses, folders, tags and categories and suggests settings. You review the list and tick what you want.' }),
          h('li', { text: 'It never edits your notes. It may add a category used on more than 30% of your notes to the ignore list.' }),
          h('li', { text: 'Only if you tick it, it creates Chartroom\'s own starter notes in the ' + (P.settings.folder || 'Chartroom') + ' folder.' }))),
      h('div', { class: 'hub-chips' },
        h('button', { class: 'hub-btn pri', text: 'Set up from my vault', onclick: () => pick('later', () => new SetupModal(P.app).open()) }),
        h('button', { class: 'hub-btn', text: 'Open the Learn page', 'data-tip': 'Creates Chartroom\'s own page notes in the ' + (P.settings.folder || 'Chartroom') + ' folder if they are not there yet, then opens Learn. Your notes are not touched.', onclick: () => pick('learn', async () => { const lp = normalizePath((P.settings.folder || 'Chartroom') + '/Learn.md'); if (!firstBlock() && !P.app.vault.getAbstractFileByPath(lp)) { try { await scaffoldVault(); } catch (e) { console.error(NAME() + ' could not create the page notes', e); } } const B = firstBlock(); if (B) B.go('learn'); else P.app.workspace.openLinkText(P.settings.folder + '/Learn', '', false); }) }),
        h('button', { class: 'hub-btn flat', text: 'Skip for now', onclick: () => pick('skip') }))]);
  }
  onClose() { const nc = P.ui.nc; if (nc && nc.w === '') { nc.w = 'later'; P.saveUi(); } this.contentEl.empty(); } /* closed with Esc: ask once, then leave the quiet Set up row */
}
