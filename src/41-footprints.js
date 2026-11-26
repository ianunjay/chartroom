/* ---------- Future me: What was I thinking? (footprints) and Year in sentences ----------
   A footprint is one small new note about today, saved when you close the day and tick "Save a footprint". Year in sentences is one new note
   that puts one sentence for each month next to the monthly letter notes found in your Letters folder. Both only ever create new notes. */
const footprintWanted = () => P.settings.footprintOffer !== false;
/* What you did today, read from your vault and from Chartroom's data. Notes Chartroom makes while closing the day are left out. */
function footprintFacts() {
  const td = todayKey(), skip = (n) => isOwnFile(n.path) || /^(Daily close|Footprint) /.test(n.t) || n.tg.indexOf('daily-close') >= 0 || n.tg.indexOf('footprint') >= 0, notes = P.store.notes().filter((n) => !skip(n) && !isPerson(n));
  const logged = notes.filter((n) => n.cr === td && n.ty.length), loggedSet = new Set(logged.map((n) => n.path));
  const wrote = notes.filter((n) => (n.cr === td || n.md === td) && !loggedSet.has(n.path)).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 12);
  const finishedTasks = P.ui.donelog.filter((x) => x.d === td).map((x) => x.t), finishedNotes = notes.filter((n) => isDoneStatus(n.s) && n.md === td).slice(0, 8);
  const ev = (P.ui.events[td] || {}), words = ((P.ui.habit.hist[td] || {}).w) || 0;
  return { wrote, logged, finishedTasks, finishedNotes, caught: peopleList().filter((s) => s.last === td), captures: ev.capture || 0, words };
}
const noteLink = (n) => '[[' + n.path.replace(/\.md$/, '') + '|' + n.t + ']]';
function footprintMarkdown(d, mood, F) {
  const L = [], sec = (title, items, empty) => { L.push('## ' + title); if (items.length) items.forEach((x) => L.push(x)); else L.push(empty); L.push(''); };
  L.push('# Footprint · ' + d, '', 'What was I thinking? A small snapshot of the day, made when I closed it.', '');
  sec('Mood', mood ? [mood] : [], 'not said');
  sec('Wrote', F.wrote.map((n) => '- ' + noteLink(n) + ' (' + (n.cr === d ? 'new' : 'edited') + ', ' + wordsOf(n) + ' words)').concat(F.words ? ['- ' + F.words + ' words typed in all'] : []), '- nothing written today');
  sec('Finished', F.finishedTasks.map((t) => '- ' + t).concat(F.finishedNotes.map((n) => '- ' + noteLink(n) + ' (' + n.s + ')')), '- nothing finished today');
  sec('Logged', F.logged.map((n) => '- ' + n.ty[0] + ': ' + noteLink(n)).concat(F.captures ? ['- ' + F.captures + ' capture' + (F.captures === 1 ? '' : 's') + ' to the inbox'] : []), '- nothing logged today');
  sec('Caught up with', F.caught.map((s) => '- ' + (s.n ? noteLink(s.n) : s.title)), '- nobody today');
  return L.join('\n');
}
/* Creates the footprint note. Returns { f, undo } or null when today already has one. */
async function makeFootprint(mood) {
  const d = todayKey(), had = fut().prints, ex = Object.keys(had).find((p) => had[p].d === d && P.store.fileAt(p));
  if (ex) { toast('Today\'s footprint already exists, so Chartroom left it alone.', null, { label: 'Open', run: () => openFilePath(ex, null) }); return null; }
  const m = String(mood || '').replace(/\s+/g, ' ').trim().slice(0, 200), F = footprintFacts();
  const f = await P.store.createNote({ title: 'Footprint ' + d, folder: footprintsFolder(), extra: ['tags:', '  - footprint', 'date: ' + d], body: '\n' + footprintMarkdown(d, m, F) });
  had[f.path] = { d, mood: m }; P.saveUi();
  return { f, undo: async () => { await P.app.vault.trash(f, true); delete had[f.path]; P.saveUi(); P.store.invalidate(); } };
}
/* The optional part of Close the day. */
function footprintOffer() {
  if (!footprintWanted()) return null;
  const cb = h('input', { type: 'checkbox', class: 'hub-cb', 'aria-label': 'Save a footprint', 'data-tip': 'Also saves one small new note about today in ' + footprintsFolder() + ': what you wrote, finished and logged, who you caught up with, and a line of mood.' });
  const mood = h('input', { type: 'text', class: 'hub-askin hub-hide', placeholder: 'One line of mood (optional)', 'aria-label': 'One line of mood', 'data-tip': 'How today felt, in a few words' });
  cb.addEventListener('change', () => { mood.classList.toggle('hub-hide', !cb.checked); if (cb.checked) mood.focus(); });
  const el = h('div', { class: 'hub-fpoffer' }, h('label', { class: 'hub-opt' }, cb, h('span', null, h('b', { text: 'Save a footprint' }), ' · what was I thinking?')), h('div', { class: 'hub-muted hub-small', text: 'One small new note: what you wrote, finished and logged today, who you caught up with.' }), mood);
  return { el, want: () => cb.checked, mood: () => mood.value };
}
function footprintsSection(B) {
  const had = fut().prints, fo = footprintsFolder();
  const list = P.store.notes().filter((n) => inFolder(n, fo) || n.tg.indexOf('footprint') >= 0 || had[n.path]).map((n) => ({ n, d: (had[n.path] && had[n.path].d) || (/(\d{4}-\d{2}-\d{2})/.exec(n.t) || [])[1] || n.cr, mood: (had[n.path] && had[n.path].mood) || '' })).sort((a, b) => (a.d < b.d ? 1 : -1));
  const body = h('div', { class: 'hub-fplist' });
  list.slice(0, 6).forEach(({ n, d, mood }) => body.append(h('div', { class: 'hub-fprow' }, h('span', { class: 'd hub-muted', text: shortDate(d) }), h('div', { class: 'tx' }, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: n.t, 'data-tip': 'Open this footprint', onclick: () => openNote(n), onkeydown: (e) => { if (e.key === 'Enter') openNote(n); } }), mood ? h('div', { class: 'hub-muted hub-small', text: mood }) : null), h('span', { class: 'hub-faint hub-small', text: rel(d) }))));
  if (!list.length) body.append(h('div', { class: 'hub-muted', text: 'No footprints yet. When you close the day, tick "Save a footprint" and one small note about the day is saved in ' + fo + '.' }));
  return section({ hue: 'stone', icon: 'compass', title: 'What was I thinking?', count: list.length ? list.length + (list.length === 1 ? ' footprint' : ' footprints') : null, body: [body,
    h('div', { class: 'hub-foot' }, h('span', { text: list.length > 6 ? 'Showing the latest 6 of ' + list.length : 'Saved in ' + fo + ' when you close the day' }), h('button', { class: 'hub-btn', 'data-tip': 'Two minutes: tomorrow\'s first task, one line, and an optional footprint', onclick: () => new CloseModal(P.app).open() }, ico('calcheck'), 'Close the day'))] });
}

/* ----- Year in sentences ----- */
const MONTH_RX = MONTHS.map((m) => new RegExp('\\b' + m.slice(0, 3) + '[a-z]*\\.?\\s+(?:\\d{1,2},?\\s+)?(\\d{4})\\b', 'i'));
/* Which month a letter note belongs to: a YYYY-MM in the title, then a month name and year, then the day it was created. */
function letterMonth(n) {
  let m = /(\d{4})[-./](\d{2})/.exec(n.t); if (m && +m[2] >= 1 && +m[2] <= 12) return { y: +m[1], m: +m[2] };
  for (let i = 0; i < 12; i++) { m = MONTH_RX[i].exec(n.t); if (m) return { y: +m[1], m: i + 1 }; }
  return { y: +n.cr.slice(0, 4), m: +n.cr.slice(5, 7) };
}
function monthlyLetters(year) {
  const by = {}; for (let m = 1; m <= 12; m++) by[m] = [];
  P.store.notes().filter((n) => inFolder(n, lettersFolder()) && n.tg.indexOf('year-in-sentences') < 0 && !isKind(n, 'letter') && !isKind(n, 'decision') && !/^Year in sentences/i.test(n.t)).forEach((n) => { const lm = letterMonth(n); if (lm.y === year && by[lm.m]) by[lm.m].push(n); });
  return by;
}
const yisTitle = (y) => 'Year in sentences ' + y;
const yisNote = (y) => P.store.fileAt(normalizePath(lettersFolder() + '/' + yisTitle(y) + '.md')) || (fut().yis[y] && fut().yis[y].path ? P.store.fileAt(fut().yis[y].path) : null);
const yearOffered = () => D(todayKey()).getMonth() === 11 && P.settings.yearOffer !== false && !yisNote(D(todayKey()).getFullYear());
function yisMarkdown(year, sent, letters) {
  const L = ['# ' + yisTitle(year), '', 'One sentence for each month, written by me, next to the monthly letter where there is one.', ''];
  let any = false;
  for (let m = 1; m <= 12; m++) {
    const s = (sent[pad(m)] || '').trim().replace(/\s*\n\s*/g, ' '), ls = letters[m]; if (!s && !ls.length) continue;
    any = any || !!s; L.push('## ' + MONTHS[m - 1], s || '_No sentence yet._'); ls.forEach((n) => { L.push('Letter: ' + noteLink(n)); const ex = excerptOf(n, 200).trim(); if (ex) L.push('> ' + ex + (ex.length >= 200 ? '…' : '')); }); L.push('');
  }
  return any ? L.join('\n') : '';
}
async function saveYearNote(year) {
  return guardedSave('yis:' + year, async () => {
    const ex = yisNote(year); if (ex) { toast('"' + ex.basename + '" already exists. Chartroom does not overwrite notes. Opened it.'); await P.app.workspace.getLeaf(false).openFile(ex); return null; }
    const Y = fut().yis[year] || { m: {} }, md = yisMarkdown(year, Y.m || {}, monthlyLetters(year));
    if (!md) { toast('Write at least one sentence first'); return null; }
    const f = await P.store.createNote({ title: yisTitle(year), folder: lettersFolder(), category: categoryGuess('Journal', 'Thoughts'), extra: ['tags:', '  - year-in-sentences'], body: '\n' + md });
    fut().yis[year] = Object.assign(Y, { path: f.path }); P.saveUi(); P.logEvent('year'); P.refresh();
    toast('Created "' + f.basename + '". No existing note was changed.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); if (fut().yis[year]) delete fut().yis[year].path; P.saveUi(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
class YearModal extends Modal {
  constructor(app, year) { super(app); this.year = year || D(todayKey()).getFullYear(); }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, year = this.year; el.empty(); el.addClass('hub-peek');
    const F = fut(), Y = F.yis[year] || (F.yis[year] = { m: {} }); if (!Y.m || typeof Y.m !== 'object') Y.m = {};
    const letters = monthlyLetters(year), cur = D(todayKey()).getFullYear(), rows = h('div', { class: 'hub-yisrows' });
    for (let m = 1; m <= 12; m++) {
      const mm = pad(m), ls = letters[m], inp = h('input', { type: 'text', class: 'hub-askin', maxlength: '240', placeholder: ls.length ? 'One sentence for ' + MONTHS[m - 1] + '. The letter is a good place to start.' : 'One sentence for ' + MONTHS[m - 1], 'aria-label': 'One sentence for ' + MONTHS[m - 1], 'data-tip': 'One sentence that sums up the month. Saved in Chartroom\'s data as you type.', value: Y.m[mm] || '' });
      inp.addEventListener('input', debounce(() => { if (inp.value.trim()) Y.m[mm] = inp.value; else delete Y.m[mm]; P.saveUi(); }, 300));
      rows.append(h('div', { class: 'hub-yisrow' }, h('b', { text: MONTHS[m - 1] }), inp, h('div', { class: 'hub-muted hub-small' }, ls.length ? ls.slice(0, 2).map((n) => h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: 'Letter: ' + n.t, 'data-tip': 'Open the letter for this month', onclick: () => openNote(n), onkeydown: (e) => { if (e.key === 'Enter') openNote(n); } })) : 'no letter in ' + lettersFolder())));
    }
    const ex = yisNote(year);
    add(el, [h('h2', { text: 'Year in sentences ' + year }), h('div', { class: 'hub-muted hub-small', text: 'One sentence per month, next to the monthly letters found in ' + lettersFolder() + '. Saves one new note. Your letters are not changed.' }),
      year === cur ? h('div', { class: 'hub-chips' }, h('button', { class: 'hub-tgl', text: 'Last year', 'data-tip': 'Write ' + (cur - 1) + ' instead', onclick: () => { this.close(); new YearModal(this.app, cur - 1).open(); } })) : h('div', { class: 'hub-chips' }, h('button', { class: 'hub-tgl', text: 'This year', 'data-tip': 'Write ' + cur + ' instead', onclick: () => { this.close(); new YearModal(this.app, cur).open(); } })),
      rows, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: ex ? 'Open the note' : 'Save as a new note', 'data-tip': ex ? 'The note for this year already exists. Chartroom does not overwrite it.' : 'Creates one new note in ' + lettersFolder() + ' with your sentences and links to the letters. Nothing existing is edited.', onclick: async () => { rows.querySelectorAll('input').forEach((inp, i) => { const v = inp.value.trim(), mm = pad(i + 1); if (v) Y.m[mm] = inp.value; else delete Y.m[mm]; }); /* what is typed counts even if the 300 ms save has not run */ const had = yisNote(year), f = await saveYearNote(year); if (f || had) this.close(); } }), h('button', { class: 'hub-btn', text: 'Close', 'data-tip': 'Close. What you typed is kept in Chartroom\'s data.', onclick: () => this.close() }))]);
  }
  onClose() { this.contentEl.empty(); }
}
function yearSection(B) {
  const y = D(todayKey()).getFullYear(), found = monthlyLetters(y), n = Object.keys(found).filter((m) => found[m].length).length, drafted = Object.keys((fut().yis[y] || { m: {} }).m || {}).length, ex = yisNote(y), dec = yearOffered();
  return section({ hue: 'butter', icon: 'calendar', title: 'Year in sentences', count: dec ? 'it is December' : null, body: [
    h('div', { class: 'hub-muted', text: 'One sentence for each month of ' + y + ', next to your monthly letters. It becomes one new note.' }),
    h('div', { class: 'hub-chips hub-gap2' }, h('span', { class: 'hub-chip', 'data-hue': n ? 'sage' : 'stone', 'data-tip': 'Notes in ' + lettersFolder() + ' that belong to a month of ' + y, text: n + ' monthly letter' + (n === 1 ? '' : 's') + ' found' }), h('span', { class: 'hub-chip', 'data-hue': drafted ? 'butter' : 'stone', 'data-tip': 'Sentences you have written so far. Kept in Chartroom\'s data until you save the note.', text: drafted + ' of 12 sentences' }), ex ? h('a', { class: 'hub-link', text: 'Open ' + ex.basename, 'data-tip': 'Open the note for this year', onclick: () => openNote({ file: ex }) }) : null),
    h('div', { class: 'hub-foot' }, h('span', { text: dec ? 'It is December: a good time to write it.' : 'Any time, not only in December. Monthly letters come from the Letters folder.' }), h('button', { class: dec ? 'hub-btn pri' : 'hub-btn', 'data-tip': 'Opens twelve lines, one per month, and saves one new note', onclick: () => new YearModal(P.app, y).open() }, ico('pen'), ex ? 'Open Year in sentences' : 'Write the year'))] });
}
