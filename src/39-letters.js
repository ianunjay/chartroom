/* ---------- Future me: letters to yourself, and replying to the person you were ----------
   A letter is one note of type Letter in your Letters folder, with a deliver_on day. Until that day Chartroom shows it only as "sealed", then it
   shows on Home (From past you), in Needs you today and on the Future me page. Keeping it sets kept: true on that note. Replying creates one new note
   that quotes the letter and carries reply_to. Chartroom changes only the notes it made. */
const LETTER_WHEN = [['m1', '1 month', 1], ['m6', '6 months', 6], ['y1', '1 year', 12], ['custom', 'Pick a date', 0]];
function letterDay(d) {
  const w = LETTER_WHEN.find((x) => x[0] === d.when) || LETTER_WHEN[1];
  if (w[0] === 'custom') { const c = okDate(d.custom); return c && c > todayKey() ? c : ''; }
  return addMonthsKey(todayKey(), w[2]);
}
const arrivedLetters = () => recs().letters.filter((l) => l.on <= todayKey() && !l.kept).sort((a, b) => (a.on < b.on ? -1 : 1));
const waitingLetters = () => recs().letters.filter((l) => l.on > todayKey()).sort((a, b) => (a.on < b.on ? -1 : 1));
const keptLetters = () => recs().letters.filter((l) => l.on <= todayKey() && l.kept).sort((a, b) => (a.on < b.on ? 1 : -1));
function sealLetter() {
  const F = fut(), d = F.draft, text = (d.text || '').trim(), on = letterDay(d);
  if (!text) { toast('Write something first'); return null; }
  if (!on) { toast('Pick a day after today'); return null; }
  return guardedSave('letterseal', async () => {
    const f = await P.store.createNote({ title: 'Letter to future me ' + todayKey(), folder: lettersFolder(), category: categoryGuess('Journal', 'Thoughts'), extra: ['type: Letter', 'tags:', '  - letter', 'made: ' + todayKey(), 'deliver_on: ' + on, 'kept: false'], body: '\n' + text.slice(0, 6000) + '\n' });
    REC_TEXT.set(f.path, text.slice(0, 6000)); recsChanged();
    const draft = { text, when: d.when, custom: d.custom };
    F.draft = { text: '', when: d.when, custom: '' }; P.saveUi(); P.refresh();
    toast('Sealed in "' + f.basename + '". It comes back on ' + longDate(on) + '.', async () => { await P.app.vault.trash(f, true); recsChanged(); F.draft = draft; P.saveUi(); P.refresh(); });
    return f;
  });
}
/* Throwing a sealed letter away moves its note to the trash. The words are held so Undo can put the note back. */
async function removeLetter(l) {
  const f = l.n && l.n.file; if (!f) return;
  try { guardWrite(l.n); } catch (e) { return; }
  const raw = await P.app.vault.read(f), path = f.path;
  await P.app.vault.trash(f, true); recsChanged(); P.refresh();
  toast('Removed the letter that opens ' + shortDate(l.on) + '.', async () => { try { await P.app.vault.create(path, raw); } catch (e) { toast('Could not put it back: ' + ((e && e.message) || String(e))); return; } recsChanged(); P.refresh(); });
}
async function keepLetter(l) {
  const f = l.n && l.n.file; if (!f) return;
  const undo = await setOwnProps(f, 'letter', { kept: true, kept_on: todayKey() }); if (!undo) return;
  P.refresh();
  toast('Kept. It stays under Kept letters on the Future me page.', undo);
}
/* A safety copy: every letter, sealed or opened, as plain text. They are notes already, so this is only for pasting elsewhere. */
function allLettersText() {
  return recs().letters.slice().sort((a, b) => (a.made < b.made ? -1 : 1)).map((l) => 'Written ' + longDate(l.made) + ', for ' + longDate(l.on) + '\n\n' + l.text).join('\n\n---\n\n');
}
async function copyAllLetters() {
  const n = recs().letters.length;
  if (!n) { toast('No letters to copy yet'); return; }
  try { await navigator.clipboard.writeText(allLettersText()); toast('Copied ' + n + ' letter' + (n === 1 ? '' : 's') + ' to the clipboard.'); } catch (e) { toast('Could not copy. Your browser blocked the clipboard.'); }
}
/* Reply: one new note that quotes the letter. It is linked to no existing note. The letter counts as opened. */
function replyToLetter(l) {
  new TextModal(P.app, { title: 'Reply to past you', intro: 'You wrote this on ' + longDate(l.made) + '. A new note is made with the letter quoted and your reply under it.', quote: l.text, rows: 6, optional: true, placeholder: 'What would you say back? You can leave this empty and write in the note.', cta: 'Create the reply note', ctaTip: 'Creates one new note with the letter quoted. No existing note is changed.',
    onSubmit: (text) => guardedSave('letterreply:' + l.id, async () => {
      const quote = l.text.split(/\r?\n/).map((x) => '> ' + x).join('\n'), link = '[[' + l.path.replace(/\.md$/, '') + '|' + l.n.t + ']]';
      const f = await P.store.createNote({ title: 'Reply to my letter of ' + l.made, category: categoryGuess('Journal', 'Thoughts'), extra: ['tags:', '  - letter-reply', 'reply_to: ' + yamlStr(link)], body: '# Reply to my letter of ' + l.made + '\n\n' + quote + '\n\n' + (text ? text + '\n' : '') });
      recsChanged();
      const undoKeep = l.kept ? null : await setOwnProps(l.n.file, 'letter', { kept: true, kept_on: todayKey() });
      P.refresh();
      toast('Created "' + f.basename + '". The letter is marked as opened.', async () => { await P.app.vault.trash(f, true); if (undoKeep) await undoKeep(); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    }) }).open();
}
function letterCard(l, o) {
  o = o || {};
  const foot = h('div', { class: 'hub-foot' }, h('span', { text: 'Written ' + longDate(l.made) + ' · ' + rel(l.made) }),
    o.kept ? (l.replied && P.store.fileAt(l.replied) ? h('a', { class: 'hub-link', text: 'Your reply', 'data-tip': 'Open the note you wrote in reply', onclick: () => openFilePath(l.replied, null) }) : h('span', { class: 'hub-faint', text: 'kept' }))
      : h('span', { class: 'hub-chips' }, h('button', { class: 'hub-btn', 'data-tip': 'Creates one new note that quotes this letter, with your reply under it. No existing note is changed.', onclick: () => replyToLetter(l) }, ico('pen'), 'Reply to past me'),
        h('button', { class: 'hub-btn flat', 'data-tip': 'Mark it as read and keep it. It leaves Home and Needs you today and stays on the Future me page. It sets kept: true on the letter note.', onclick: () => keepLetter(l) }, 'Keep')));
  return h('div', { class: 'hub-letter' }, h('blockquote', { class: 'hub-ltr', text: String(l.text || '').replace(/!?\[\[(?:[^\]|\n]{0,200}\|)?([^\]\n]{0,200})\]\]/g, '$1') }), foot);
}
/* ----- Home: From past you. Hidden when no letter has arrived. ----- */
function homeFromPastSection(B) {
  const list = arrivedLetters(); if (!list.length) return null;
  return section({ hue: 'butter', icon: 'inbox', title: 'From past you', count: list.length === 1 ? 'a letter has arrived' : list.length + ' letters have arrived', body: [list.slice(0, 2).map((l) => letterCard(l)), list.length > 2 ? h('div', { class: 'hub-muted hub-small', text: (list.length - 2) + ' more on the Future me page' }) : null],
    ctl: h('button', { class: 'hub-btn flat', text: 'Future me', 'data-tip': 'Open the Future me page', onclick: () => B.go('future') }) });
}
/* ----- Future me: write a letter ----- */
function letterComposer(B) {
  const F = fut(), d = F.draft, on = letterDay(d), when = LETTER_WHEN.find((x) => x[0] === d.when) || LETTER_WHEN[1];
  const ta = h('textarea', { class: 'hub-askin hub-ltrin', rows: '5', placeholder: 'What do you want to remember, check, or be reminded of?', 'aria-label': 'Letter to future me', 'data-tip': 'Write to the person you will be. It becomes one new note in ' + lettersFolder() + ' and comes back on the day you pick. Your existing notes are not changed.' });
  ta.value = d.text || ''; ta.addEventListener('input', debounce(() => { d.text = ta.value; P.saveUi(); }, 300));
  const sw = seg(LETTER_WHEN.map((x) => ({ v: x[0], l: x[1] })), when[0], (v) => { d.text = ta.value; d.when = v; P.saveUi(); P.refresh(); });
  sw.querySelectorAll('button').forEach((b, i) => b.setAttribute('data-tip', ['A month from today', 'Six months from today', 'A year from today', 'Choose any day after today'][i]));
  const custom = when[0] === 'custom' ? h('input', { type: 'date', class: 'hub-askin hub-datein', min: addDays(todayKey(), 1), value: okDate(d.custom), 'aria-label': 'Day the letter comes back', 'data-tip': 'The day it comes back', onchange: (e) => { d.text = ta.value; d.custom = okDate(e.target.value); P.saveUi(); P.refresh(); } }) : null;
  const wait = waitingLetters(), list = h('div', { class: 'hub-ltrows' });
  wait.slice(0, 5).forEach((l) => list.append(h('div', { class: 'hub-ltrow' }, h('span', { class: 'ic', 'aria-hidden': 'true' }, ico('clock')), h('div', { class: 'tx' }, 'Sealed ' + rel(l.made), h('div', { class: 'hub-muted hub-small', text: 'opens ' + longDate(l.on) })),
    h('button', { class: 'hub-btn flat', 'aria-label': 'Remove the letter that opens ' + l.on, 'data-tip': 'Throw this sealed letter away. You will not see its words first, so it stays a surprise. Undo is offered.', onclick: () => removeLetter(l) }, 'Remove'))));
  return section({ hue: 'butter', icon: 'clock', title: 'Letter to future me', count: wait.length ? wait.length + ' waiting' : null, body: [ta,
    h('div', { class: 'hub-ltrwhen' }, h('span', { class: 'hub-muted hub-small', text: 'Bring it back in' }), sw, custom),
    h('div', { class: 'hub-foot' }, h('span', null, on ? ['Will come back on ', h('b', { text: longDate(on) }), ', on Home under "From past you"'] : 'Pick a day after today'), h('span', { class: 'hub-chips' }, recs().letters.length ? h('button', { class: 'hub-btn flat', 'data-tip': 'Copies every letter, sealed or opened, as plain text. A safety copy for pasting elsewhere. Each letter is also a note in ' + lettersFolder() + '.', onclick: () => copyAllLetters() }, 'Copy all letters') : null, h('button', { class: 'hub-btn pri', 'data-tip': 'Seals the letter as one new note in ' + lettersFolder() + '. It comes back on Home, in Needs you today and here on the day. Asks nothing else.', onclick: () => { d.text = ta.value; sealLetter(); } }, ico('check'), 'Seal it'))),
    wait.length ? list : null, wait.length > 5 ? h('div', { class: 'hub-muted hub-small', text: (wait.length - 5) + ' more waiting' }) : null] });
}
let KEPT_OPEN = false;
function arrivedSection(B) {
  const arr = arrivedLetters(), wait = waitingLetters(), kept = keptLetters(), body = [];
  arr.forEach((l) => body.push(letterCard(l)));
  if (!arr.length) body.push(h('div', { class: 'hub-muted', text: wait.length ? 'No letter has arrived yet. The next one opens on ' + longDate(wait[0].on) + '.' : 'No letters yet. Write one on the left and choose when it comes back.' }));
  if (kept.length) {
    body.push(h('div', { class: 'hub-foot' }, h('span', { text: kept.length + ' kept letter' + (kept.length === 1 ? '' : 's') }), h('button', { class: 'hub-btn flat', 'aria-expanded': String(KEPT_OPEN), 'data-tip': 'Show or hide the letters you have already opened', text: KEPT_OPEN ? 'Hide' : 'Show', onclick: () => { KEPT_OPEN = !KEPT_OPEN; P.refresh(); } })));
    if (KEPT_OPEN) kept.slice(0, 10).forEach((l) => body.push(letterCard(l, { kept: true })));
  }
  return section({ hue: 'butter', icon: 'inbox', title: 'A letter has arrived', count: arr.length || null, body });
}

/* ----- Reply to past you: from On this day ----- */
function replyToPast(n) {
  const link = '[[' + n.path.replace(/\.md$/, '') + '|' + n.t + ']]';
  new TextModal(P.app, { title: 'Reply to past you', intro: 'You made "' + n.t + '" on ' + longDate(n.cr) + ' (' + rel(n.cr) + '). One prompt, then a new note that links back to it. The old note is not touched.', quote: excerptOf(n, 260), rows: 5, placeholder: 'What would you tell that version of you now?', cta: 'Create the reply note', ctaTip: 'Creates one new note linked to the old one. The old note is never edited.',
    onSubmit: (text) => guardedSave('reply:' + n.path, async () => {
      const f = await P.store.createNote({ title: 'Reply to ' + n.t, category: categoryGuess('Journal', 'Thoughts'), extra: ['tags:', '  - reply-to-past-you', 'reply_to: ' + yamlStr(link)], body: '# Reply to ' + n.t + '\n\nReplying to ' + link + ', written ' + n.cr + ' (' + rel(n.cr) + ').\n\n' + text + '\n' });
      recsChanged(); P.refresh();
      toast('Created "' + f.basename + '", linked to the old note. The old note was not changed.', async () => { await P.app.vault.trash(f, true); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    }) }).open();
}
const replyBtn = (n) => h('button', { class: 'hub-btn hub-replybtn', 'aria-label': 'Reply to past you: ' + n.t, 'data-tip': 'Creates one new note that links back to this one, after one prompt. The old note is never edited.', onclick: () => replyToPast(n) }, ico('pen'), 'Reply');
/* On this day: one card per note made around today's date in earlier months and years. Reading only: the cards never edit a note. */
const otdSnippet = (n) => { /* first non-empty body line that is not a heading, rule, code fence, table row or property line */
  const d = P.search && P.search.docs.get(n.path); if (!d) return '';
  const lines = d.text.slice(0, 4000).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) { const l = lines[i].trim(); if (!l || /^(#{1,6}\s|-{3,}$|\*{3,}$|```|\||%%|\w[\w ]{0,30}::)/.test(l)) continue; const t = plainText(l); if (t.length > 2) return t.length > 170 ? t.slice(0, 169) + '…' : t; }
  return '';
};
const otdDay = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
function otdBody(items, o) {
  o = o || {};
  const wrap = h('div', { class: 'hub-o6-otd' }), grid = h('div', { class: 'hub-o6-yc' });
  items.slice(0, 6).forEach(({ n, note }) => {
    const rep = repliedTo(n.path) && P.store.fileAt(repliedTo(n.path)), sn = o.snip === false ? '' : otdSnippet(n);
    grid.append(h('div', { class: 'hub-o6-y' },
      h('div', { class: 'ti' }, cell(n, 't')), /* v8: the note title is the headline; the year is a small muted chip, never the heading */
      h('div', { class: 'yr v8h-age' }, h('span', { class: 'hub-chip v8h-yrchip', text: String(n.cr).slice(0, 4) }), h('span', { text: 'written ' + note + ' · ' + otdDay(D(n.cr)) })),
      o.snip === false ? null : sn ? h('div', { class: 'sn', text: sn }) : h('div', { class: 'sn hub-faint', text: 'No text yet' }),
      h('div', { class: 'ft' }, n.pc ? chip(n.pc + (n.ty && n.ty[0] ? ' · ' + n.ty[0] : ''), hueCat(n.pc)) : null, rep ? h('span', { class: 'hub-chip', 'data-hue': 'sage', 'data-tip': 'You already replied to this note', text: 'replied' }) : null, h('span', { class: 'sp' }),
        h('button', { class: 'hub-btn flat hub-o6-tap', text: 'Open', 'data-tip': 'Open this note', 'aria-label': 'Open ' + n.t, onclick: () => openNote(n) }), o.snip === false ? null : replyBtn(n))));
  });
  wrap.append(grid);
  if (!items.length) wrap.append(h('div', { class: 'hub-muted' }, otdEmpty()));
  if (items.length && o.prompt !== false && P.ui.otdPrompt !== todayKey()) {
    const yrs = new Set(items.map((x) => String(x.n.cr).slice(0, 4))).size, nowD = new Date(), dm = nowD.getDate() + ' ' + nowD.toLocaleDateString(undefined, { month: 'long' });
    wrap.append(h('div', { class: 'hub-o6-prompt' }, ico('pen'),
      h('span', { class: 'tx' }, h('b', { text: yrs > 1 ? yrs + ' years of ' + dm + 's. ' : 'A ' + dm + ' from ' + String(items[0].n.cr).slice(0, 4) + '. ' }), 'Write about what changed.'),
      h('button', { class: 'hub-btn pri hub-o6-tap', text: 'Start a note', 'data-tip': 'Creates one new note in Journal, titled "' + otdNoteTitle() + '", with links to these notes. The old notes are not edited', onclick: () => otdStartNote(items.slice(0, 6)) }),
      h('button', { class: 'hub-btn flat hub-o6-tap', text: 'Not today', 'data-tip': 'Hide this prompt until tomorrow', onclick: () => { P.ui.otdPrompt = todayKey(); P.saveUi(); P.refresh(); } })));
  }
  return wrap;
}
const otdNoteTitle = () => { const d = new Date(); return d.getDate() + ' ' + d.toLocaleDateString(undefined, { month: 'short' }) + ', looking back'; };
function otdStartNote(items) {
  return guardedSave('otd:' + todayKey(), async () => {
    const links = items.map((x) => '- [[' + x.n.path.replace(/\.md$/, '') + '|' + x.n.t + ']] (' + x.note + ')').join('\n');
    const f = await P.store.createNote({ title: otdNoteTitle(), category: categoryGuess('Journal', 'Thoughts'), body: '# ' + otdNoteTitle() + '\n\nWhat I wrote around this date before:\n\n' + links + '\n\n## What changed?\n\n' });
    recsChanged(); P.refresh();
    toast('Created "' + f.basename + '", linked to the old notes. They were not changed.', async () => { await P.app.vault.trash(f, true); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
  });
}
/* Empty state: say when the next date with notes comes (looking ahead up to 120 days). */
function otdEmpty() {
  const ns = P.store.notes(), tol = P.ui.otdWide ? 2 : 1;
  for (let i = 1; i <= 120; i++) { const d = new Date(); d.setDate(d.getDate() + i); if (otdFind(d, tol, ns).length) return 'No notes were created on this day in earlier months or years. Next date with notes: ' + otdDay(d) + '.'; }
  return 'No notes were created on this day in earlier months or years.';
}
function thisDaySection(B) {
  const items = resurfaceItems('day'), wide = !!P.ui.otdWide;
  const ctl = h('button', { class: 'hub-btn flat hub-o6-tap' + (wide ? ' on' : ''), text: '±2 days', 'aria-pressed': wide ? 'true' : 'false', 'data-tip': wide ? 'Showing notes within 2 days of today. Click for the exact date only' : 'Include notes created within 2 days of today, not only the exact date', onclick: () => { P.ui.otdWide = !wide; P.saveUi(); P.refresh(); } });
  return section({ hue: 'rose', icon: 'calendar', title: 'On this day', count: items.length || null, body: [otdBody(items), h('div', { class: 'hub-foot' }, h('span', { text: 'Reply makes a new note that links back. The old note is never edited.' }), ctl)] });
}
