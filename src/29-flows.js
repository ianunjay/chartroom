/* ---------- flows: small routines that close loops ----------
   Weekly outcomes, a guided weekly review, a two-minute daily close, distilling a selection into a new note, offering links inside notes
   the plugin just created, reading takeaways, title checks, personal analytics, a content pipeline and a queue limit.
   Everything either creates NEW notes, writes the plugin's own files, or is stored in the plugin's data. */
const tomorrowKey = () => addDays(todayKey(), 1);
const medianOf = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ----- weekly outcomes: moved to 74-h-outcomes.js (v8h) ----- */

/* ----- queue limit ----- */
const queueLimit = () => Math.max(3, Number(P.settings.queueLimit) || 15);
const backlogTasks = () => scanVaultTasks().filter((t) => t.state === 'open' && !isHidden(t) && dayDiff(todayKey(), t.n.md) > 30);
/* "Declare bankruptcy": hide every checkbox in notes untouched for a month. Nothing in the notes changes; Undo brings them back. */
function clearBacklog() {
  const list = backlogTasks(), keys = list.map(taskKey);
  keys.forEach((k) => { P.ui.tk.hidden[k] = todayKey(); }); P.saveUi(); P.logEvent('backlog'); P.learn('backlog');
  return { n: keys.length, undo: () => { keys.forEach((k) => { delete P.ui.tk.hidden[k]; }); P.saveUi(); } };
}

/* ----- new notes the plugin makes get a chance to link out (inside themselves only) ----- */
class LinkOfferModal extends Modal {
  constructor(app, f, hits) { super(app); this.f = f; this.hits = hits; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const boxes = this.hits.map((n, i) => ({ n, cb: h('input', { type: 'checkbox', class: 'hub-cb', checked: null, 'aria-label': 'Link to ' + n.t }) }));
    add(el, [h('h2', { text: 'Link this note to related notes?' }), h('div', { class: 'hub-muted hub-small', text: 'Added at the end of "' + this.f.basename + '" only. The other notes are not touched.' }),
      h('div', { class: 'hub-setup' }, boxes.map((x) => h('label', { class: 'r' }, x.cb, h('div', { class: 'tx' }, h('b', { text: x.n.t }), h('div', { class: 'hub-faint hub-small', text: excerptOf(x.n, 90) }))))),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add links', onclick: async () => { const pick = boxes.filter((x) => x.cb.checked).map((x) => '- [[' + x.n.t + ']]'); if (pick.length) await P.app.vault.process(this.f, (d) => d.replace(/\s*$/, '\n') + '\n## Related\n' + pick.join('\n') + '\n'); this.close(); if (pick.length) toast('Added ' + pick.length + ' links to the new note'); } }), h('button', { class: 'hub-btn', text: 'Not now', onclick: () => this.close() }))]);
  }
  onClose() { this.contentEl.empty(); }
}
async function offerLinks(f) {
  if (P.settings.linkOffer === false || !f || !P.mine.has(f.path)) return;
  let txt = ''; try { txt = await P.app.vault.read(f); } catch (e) { return; }
  await P.search.ensure();
  const r = runSearch(stripFrontmatter(txt).slice(0, 1600), { natural: true, any: true, limit: 8 }), hits = r.hits.map((x) => x.n).filter((n) => n.path !== f.path && !isOwnFile(n.path)).slice(0, 5);
  if (hits.length >= 1) new LinkOfferModal(P.app, f, hits).open();
}

/* ----- distill: a selection becomes a new atomic note ----- */
class DistillModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const title = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Title it as a claim you could defend', 'aria-label': 'Title' }), why = h('textarea', { class: 'hub-askin', rows: '3', placeholder: 'Why do you believe it? One sentence, in your own words', 'aria-label': 'Why' });
    const offer = h('input', { type: 'checkbox', class: 'hub-cb', checked: true, 'aria-label': 'Offer related links' });
    let busy = false; /* Enter plus a click, or a double click, must make one note */
    const go0 = async () => {
      const t = title.value.trim(); if (!t) { toast('Give it a title first'); return; } if (!why.value.trim()) { toast('Add one sentence in your own words, so the note is yours and not only a quote'); why.focus(); return; }
      const body = '# ' + t + '\n\n' + o.text.trim().split(/\r?\n/).map((l) => '> ' + l).join('\n') + '\n\n' + (why.value.trim() ? why.value.trim() + '\n\n' : '') + (o.source ? 'Source: [[' + o.source + ']]\n' : '');
      const f = await P.store.createNote({ title: t, body, category: categoryGuess('Thoughts', 'Knowledge'), extra: ['tags:', '  - distilled'] });
      P.logEvent('distill'); P.learn('distill'); this.close(); P.refresh();
      try { await navigator.clipboard.writeText('[[' + f.basename + ']]'); toast('Created "' + f.basename + '". Its link is copied: paste it where the idea came from.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); }); } catch (e) { toast('Created "' + f.basename + '"'); }
      if (offer.checked) await offerLinks(f);
    };
    const go = async () => { if (busy) return; busy = true; try { await go0(); } finally { busy = false; } };
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'Distill into a new note' }), h('div', { class: 'hub-muted hub-small', text: 'One idea per note, titled as a claim, linked to where it came from. Your original is not changed.' }), h('blockquote', { class: 'hub-quote3', text: o.text.length > 400 ? o.text.slice(0, 397) + '…' : o.text }), title, why,
      h('label', { class: 'hub-opt' }, offer, 'Offer related notes to link inside the new note'), h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Create note', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    window.setTimeout(() => title.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- reading takeaways ----- */
async function appendReadingLog(n, text) {
  const path = (P.settings.readingLogPath || '').trim() || P.settings.folder + '/Reading log.md';
  const had = P.store.fileAt(path); /* a reading log you pointed at one of your own existing notes is an existing-note write: read-only mode blocks it */
  if (had && !isOwnFile(had.path)) guardWrite({ t: had.basename, path: had.path, tg: [] });
  const f = await P.store.ensureFile(path, '---\ntags:\n  - reading-log\n---\n# Reading log\n\nOne line for each thing you finished reading: what you took from it.\n\n');
  await P.app.vault.process(f, (d) => d.replace(/\s*$/, '\n') + '- ' + todayKey() + ' · [[' + n.t + ']] · ' + text.trim().replace(/\s*\n\s*/g, ' ') + '\n');
  P.logEvent('takeaway'); P.learn('takeaway');
}
function markReadFlow(n) {
  const undo = markRead(n); P.refresh();
  toast('Marked as read', () => { undo(); P.refresh(); });
  if (P.settings.takeaways !== false) new AskModal(P.app, { title: 'One takeaway from "' + (n.t.length > 40 ? n.t.slice(0, 39) + '…' : n.t) + '"?', placeholder: 'One sentence, in your own words (optional)', cta: 'Log it', onSubmit: async (v) => { try { await appendReadingLog(n, v); toast('Logged in the reading log'); } catch (e) { if (!(e instanceof ReadOnlyError)) toast('Could not log it: ' + e.message); } } }).open();
}

/* ----- daily close ----- */
class CloseModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const d = todayKey(), fin = P.ui.donelog.filter((x) => x.d === d), first = h('input', { type: 'text', class: 'hub-askin', placeholder: 'The one thing to start with tomorrow', 'aria-label': 'Tomorrow\'s first task' }), line = h('textarea', { class: 'hub-askin', rows: '3', placeholder: 'One line about today (optional)', 'aria-label': 'One line about today' });
    const fpx = footprintOffer(); /* optional: one small extra note, see 41-footprints.js */
    let busy = false;
    const go0 = async () => {
      const body = '# Daily close · ' + d + '\n\n## Finished today\n' + (fin.length ? fin.map((x) => '- ' + x.t).join('\n') : '- nothing ticked in the queue') + '\n\n## Tomorrow, first\n' + (first.value.trim() || 'not set') + '\n\n## One line\n' + (line.value.trim() || '') + '\n';
      const f = await P.store.createNote({ title: 'Daily close ' + d, body, category: categoryGuess('Journal'), extra: ['tags:', '  - daily-close'] }); /* the note first: if it cannot be made, nothing else has changed yet */
      const undoTask = first.value.trim() ? await P.store.addTask({ text: first.value.trim(), due: tomorrowKey(), tag: 'first', section: sectionFor('') }) : null;
      let fp = null; try { if (fpx && fpx.want()) fp = await makeFootprint(fpx.mood()); } catch (e) { toast('The day is closed, but the footprint could not be saved: ' + e.message); }
      P.ui.close = { d }; P.saveUi(); P.logEvent('close'); P.learn('close'); this.close(); P.refresh(); toast('Day closed. Tomorrow starts with: ' + (first.value.trim() || 'whatever you pick') + (fp ? '. Footprint saved.' : ''), async () => { if (undoTask) await undoTask(); if (fp) await fp.undo(); await P.app.vault.trash(f, true); P.ui.close = { d: '' }; P.saveUi(); P.store.invalidate(); P.refresh(); });
    };
    const go = async () => { if (busy) return; busy = true; try { await go0(); } catch (e) { console.error(NAME() + ' could not close the day', e); toast('Could not close the day: ' + ((e && e.message) || e)); } finally { busy = false; } };
    add(el, [h('h2', { text: 'Close the day' }), h('div', { class: 'hub-muted hub-small', text: 'Two minutes. Get tomorrow started so tonight can be quiet.' }),
      h('div', { class: 'hub-sub3', text: 'Finished today · ' + fin.length }), fin.length ? h('ul', { class: 'hub-rows' }, fin.slice(0, 6).map((x) => h('li', null, ico('check'), h('span', { class: 'tx', text: x.t })))) : h('div', { class: 'hub-muted hub-small', text: 'Nothing ticked in the queue today. That is fine.' }),
      h('div', { class: 'hub-sub3', text: 'Tomorrow\'s first task' }), first, h('div', { class: 'hub-sub3', text: 'One line' }), line, fpx ? fpx.el : null, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Close the day', onclick: go }), h('button', { class: 'hub-btn', text: 'Not now', onclick: () => this.close() }))]);
    window.setTimeout(() => first.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- title check: one approved rename, with Undo ----- */
const VAGUE_TITLE = /^(notes?|untitled( \d+)?|new note( \d+)?|idea( \d+)?|draft( \d+)?|todo|to do|misc|stuff|things|thoughts?( \d+)?|random|temp|test)$/i;
function vagueTitles() {
  return P.store.notes().filter((n) => !isOwnFile(n.path) && n.f !== 'Daily' && !/^\d{4}[-.]\d{2}[-.]\d{2}/.test(n.t) && (VAGUE_TITLE.test(n.t.trim()) || n.t.trim().length <= 3) && wordsOf(n) >= 10).sort((a, b) => (a.md < b.md ? 1 : -1));
}
function suggestTitle(n) {
  const d = P.search.docs.get(n.path); if (!d) return '';
  const hd = /^#{1,3}\s+(.{4,80})$/m.exec(d.text); if (hd && !VAGUE_TITLE.test(hd[1].trim())) return hd[1].trim();
  const first = (/^[^\n]*?[.!?](?=\s)|^[^\n]*/.exec(d.text.replace(/^#+.*$/gm, '').trim()) || [''])[0];
  return first.replace(/[#*_>`[\]]/g, '').trim().slice(0, 60);
}
const MAX_RIPPLE = 3;
/* Obsidian rewrites links in other notes when a note is renamed. Count them first so the user sees the cost. */
function linkersOf(n) { const rl = noteLinkGraph(); return Object.keys(rl).filter((src) => src !== n.path && rl[src] && rl[src][n.path]).length; }
async function renameNote(n, title) {
  guardWrite(n);
  if (linkersOf(n) > MAX_RIPPLE) throw new Error('Too many notes link to this one (' + linkersOf(n) + '). Rename it in Obsidian so you can review the link updates');
  const dir = n.path.indexOf('/') >= 0 ? n.path.slice(0, n.path.lastIndexOf('/') + 1) : '', np = normalizePath(dir + safeName(title) + '.md'), old = n.path;
  if (P.app.vault.getAbstractFileByPath(np)) throw new Error('A note with that name already exists');
  await P.app.fileManager.renameFile(n.file, np); P.store.invalidate(); P.logEvent('rename'); P.learn('title');
  return async () => { if (undoBlocked(n)) return; const f = P.store.fileAt(np); if (f) await P.app.fileManager.renameFile(f, old); P.store.invalidate(); };
}
function titlesWidget(B) {
  const list = vagueTitles(), rows = h('ul', { class: 'hub-rows' });
  list.slice(0, 6).forEach((n) => rows.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't')), h('span', { class: 'hub-faint hub-small', text: wordsOf(n) + ' words' }), h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Rename', 'data-tip': 'Rename this one note. Obsidian updates links to it. Undo is in the notice', onclick: () => new AskModal(P.app, { title: 'Rename "' + n.t + '"' + (linkersOf(n) ? ' (updates links in ' + linkersOf(n) + ' other note' + (linkersOf(n) === 1 ? '' : 's') + ')' : ''), placeholder: 'A title that says what the note is', value: suggestTitle(n), cta: 'Rename', onSubmit: async (v) => { try { const undo = await renameNote(n, v); toast('Renamed to "' + v + '"', async () => { await undo(); P.refresh(); }); P.refresh(); } catch (e) { if (!(e instanceof ReadOnlyError)) toast('Could not rename: ' + e.message); } } }).open() })))));
  if (!list.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'No vague titles found. Titles are the handles you link by, so this is good.' })));
  return section({ hue: 'rose', icon: 'pen', title: 'Titles worth fixing', count: list.length, tour: 'titles', body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: 'A title is how you find and link a note later' }))] });
}

/* ----- personal analytics ----- */
function analytics() {
  const t = todayKey(), ns = P.store.notes(), E = P.ui.events, since = addDays(t, -30), sum = (type) => Object.keys(E).filter((d) => d >= since).reduce((a, d) => a + (E[d][type] || 0), 0);
  const ages = P.store.inbox.filter((i) => i.date).map((i) => dayDiff(t, i.date)).concat(inboxNotes().map((n) => dayDiff(t, n.cr)));
  const cyc = ns.filter((n) => isDoneStatus(n.s) && n.cr && n.md >= n.cr).map((n) => dayDiff(n.md, n.cr)).filter((d) => d >= 0);
  const wd = [0, 0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0, 0]; Object.keys(P.ui.habit.hist).forEach((d) => { const w = P.ui.habit.hist[d].w || 0; if (w > 0) { const i = (D(d).getDay() + 6) % 7; wd[i] += w; cnt[i]++; } });
  const avg = wd.map((v, i) => (cnt[i] ? v / cnt[i] : 0)), best = avg.indexOf(Math.max(...avg)), reads = Object.keys(P.ui.habit.read).filter((k) => P.ui.habit.read[k] >= since).length, wrote = ns.filter((n) => n.tg.indexOf('digest') >= 0 && n.md >= since && wordsOf(n) >= 30).length + sum('takeaway'); /* a digest counts once you have written in it */
  return { inboxMed: medianOf(ages), inboxMax: ages.length ? Math.max(...ages) : null, cap: sum('capture'), tri: sum('triage'), cycle: medianOf(cyc), cycleN: cyc.length, best: Math.max(...avg) > 0 ? DOW[best] : null, reads, wrote, avg };
}
function analyticsWidget() {
  const a = analytics(), tile = (n, l, tip, hue) => h('div', { class: 'hub-tile', 'data-hue': hue, 'data-tip': tip }, h('b', { text: n }), h('span', { text: l }));
  const rate = a.cap ? Math.round((100 * Math.min(a.tri, a.cap)) / a.cap) + '%' : 'n/a';
  return section({ hue: 'teal', icon: 'target', title: 'Your patterns', count: 'last 30 days', tour: 'analytics', body: [h('div', { class: 'hub-tiles' },
    tile(a.inboxMed === null ? 'n/a' : Math.round(a.inboxMed) + ' days', 'median age in the inbox' + (a.inboxMax ? ' (oldest ' + a.inboxMax + ')' : ''), 'How long things wait before you sort them', 'butter'),
    tile(rate, 'of captures sorted (' + a.tri + ' of ' + a.cap + ')', 'Captures you turned into a task, note or archive entry, from what the plugin has seen. Collecting begins when you update', 'sage'),
    tile(a.cycle === null || a.cycleN < 3 ? 'n/a' : Math.round(a.cycle) + ' days', 'from created to finished', 'Median days between a note being created and last changed, for notes with a finished status. Approximate. Needs 3 finished notes', 'sky'),
    tile(a.best || 'n/a', 'your best writing day', 'The weekday with the most words written on average, from tracked days', 'rose'),
    tile(a.reads + ' : ' + a.wrote, 'read : written about', 'Things you marked read, against digests you filled in (30+ words) and takeaways you logged. Write about what you read', 'teal')),
    h('div', { class: 'hub-muted hub-small hub-gap2', text: 'These are estimates from what the plugin has seen on this device. They fill in as you use it.' })] });
}

/* ----- content pipeline ----- */
const contentStages = () => { const s = csv(P.settings.contentStages || ''); return s.length >= 2 ? s : ['Idea', 'Script', 'Recorded', 'Edited', 'Posted']; };
function contentSection(B) { return f1ContentSection(B); } /* the pipeline is now a view over notes: see 58a-f1-content.js */
function contentSectionOld(B) {
  const C = P.ui.content, stages = contentStages(), again = () => P.refresh(), t = todayKey(), cols = h('div', { class: 'hub-pipe' });
  C.items.forEach((it) => { if (it.stage >= stages.length) it.stage = stages.length - 1; });
  const move = (it, d) => { const prev = it.stage, prevMoved = it.moved, prevPosted = it.posted, ns = Math.max(0, Math.min(stages.length - 1, it.stage + d)); if (ns === prev) return; it.stage = ns; it.moved = t; if (ns === stages.length - 1) { it.posted = t; P.logEvent('posted'); P.learn('content'); } P.saveUi(); toast('"' + it.title + '" is now ' + stages[ns], () => { it.stage = prev; it.moved = prevMoved; if (prevPosted === undefined) delete it.posted; else it.posted = prevPosted; P.saveUi(); again(); }); again(); };
  stages.forEach((st, si) => {
    const items = C.items.filter((it) => it.stage === si).sort((a, b) => (a.moved < b.moved ? 1 : -1));
    const col = h('div', { class: 'hub-pcol', 'data-hue': ['stone', 'butter', 'sky', 'teal', 'sage'][si % 5] }, h('h3', null, h('i'), st, h('span', { text: items.length })));
    items.forEach((it) => col.append(h('div', { class: 'hub-pcard' }, h('div', { class: 't' }, it.note && P.store.fileAt(it.note) ? h('a', { class: 'hub-wl', text: it.title, 'data-tip': 'Open the linked note', onclick: () => openNote({ file: P.store.fileAt(it.note) }) }) : h('span', { text: it.title })),
      h('div', { class: 'ft' }, h('button', { class: 'hub-btn flat', 'aria-label': 'Move back', 'data-tip': 'Move to ' + (stages[si - 1] || 'the first stage'), disabled: si === 0 ? true : null, text: '◂', onclick: () => move(it, -1) }), h('button', { class: 'hub-btn flat', 'aria-label': 'Move forward', 'data-tip': 'Move to ' + (stages[si + 1] || 'the last stage'), disabled: si === stages.length - 1 ? true : null, text: '▸', onclick: () => move(it, 1) }),
        h('span', { class: 'hub-sp' }), !it.note ? h('button', { class: 'hub-btn flat', text: 'Link note', 'data-tip': 'Attach the note you have open to this item', onclick: () => { const f = P.app.workspace.getActiveFile(); if (f && f.extension === 'md') { it.note = f.path; P.saveUi(); again(); } else toast('Open a note first, then press Link note'); } }) : null,
        h('button', { class: 'hub-btn flat', 'aria-label': 'Remove', 'data-tip': 'Remove from the pipeline', text: '×', onclick: () => { const i = C.items.indexOf(it); C.items.splice(i, 1); P.saveUi(); toast('Removed', () => { C.items.splice(i, 0, it); P.saveUi(); again(); }); again(); } })))));
    if (si === 0) col.append(h('label', { class: 'hub-dayadd sm' }, ico('plus'), h('input', { placeholder: 'Add an idea', 'aria-label': 'Add an idea', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) { C.items.push({ id: 'p' + Date.now().toString(36), title: e.target.value.trim(), stage: 0, note: '', created: t, moved: t }); P.saveUi(); P.logEvent('idea'); e.target.value = ''; again(); } } })));
    cols.append(col);
  });
  const posted = C.items.filter((it) => it.posted && it.stage === stages.length - 1 && it.posted.slice(0, 7) === t.slice(0, 7)).length;
  return section({ hue: 'rose', icon: 'flag', title: 'Content pipeline', count: C.items.length + ' items', tour: 'content', body: [cols, h('div', { class: 'hub-foot' }, h('span', { text: posted + ' finished this month. Stage names are in Settings, Advanced.' }), h('span', { class: 'hub-faint hub-small', text: 'Kept in the plugin\'s data' }))] });
}

/* ----- hub from a list of notes (search results, a topic) ----- */
async function makeHub(title, notes, intro) {
  const list = notes.slice(0, 80), body = '# ' + title + '\n\n' + (intro || 'A hub for ' + list.length + ' notes. Add a line or two on how they fit together.') + '\n\n## Notes\n' + list.map((n) => '- [[' + n.t + ']]').join('\n') + '\n';
  const f = await P.store.createNote({ title, body, extra: ['tags:', '  - hub'] });
  P.weaveCache = null; P.logEvent('hub'); P.learn('weave'); P.refresh();
  await P.app.workspace.getLeaf(false).openFile(f); return f;
}

/* ----- the guided weekly review ----- */
/* i6: step 2 of the guided review. The outcomes live in Chartroom Hub/Outcomes.md (p6, 63-p6-routines.js); older ones in plugin data are moved there once. The step shows which
   state it is in (Unsaved while you type, Saved once stored), lists what was saved with a receipt, and can be edited again. */
function guidedOutcomes(body, B, again) {
  const G = P.ui.guided, wk = planWeek(), next = wk !== outCurWeekStart(), O = weekOutcomes(wk), editing = !O.length || !!G.oEdit;
  const state = h('span', { class: 'hub-chip hub-i6-state', 'data-hue': O.length ? 'sage' : 'butter', text: O.length ? 'Saved' : 'Unsaved', 'data-tip': 'Saved: written to Chartroom Hub/Outcomes.md. Unsaved: what you typed is not stored yet, press the save button' });
  const head = h('div', { class: 'hub-i6-outhead' }, state, h('span', { class: 'hub-muted hub-small', text: 'Outcomes for the week of ' + wk + (next ? ' (next week)' : '') }));
  if (next) body.append(h('div', { class: 'hub-muted hub-small hub-gap', text: 'It is the end of the week, so these are for NEXT week. Home shows them from Monday.' }));
  if (!editing) {
    const ol = h('ol', { class: 'hub-i6-outlist' }, O.map((o) => { const pr = outcomeProgress(o); return h('li', null, h('span', { class: 'tx', text: o.text }), h('span', { class: 'hub-faint hub-small', text: '#' + o.tag + (pr.total ? ' · ' + pr.done + ' of ' + pr.total + ' tasks' : '') })); }));
    body.append(h('div', { class: 'hub-i6-outbox' }, head, ol,
      h('div', { class: 'hub-i6-receipt hub-muted hub-small' }, P6OUT.ready ? ['Saved to ', h('a', { class: 'hub-link', text: 'Chartroom Hub/Outcomes.md', 'data-tip': 'Open the note that holds your weekly outcomes. You can edit it by hand.', onclick: () => openFilePath(p6OutPath(), null) }), ', shown on '] : 'Saved to Chartroom\'s data (not a note yet), shown on ', h('a', { class: 'hub-link', text: 'Home', 'data-tip': 'Open Home, where these outcomes appear with progress bars', onclick: () => B.go('home') }), '. Tag a task with #' + O.map((o) => o.tag).join(', #') + ' and Home shows progress.'),
      h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn', text: 'Edit outcomes', 'data-tip': 'Change the wording. Tags stay the same, so tasks already tagged keep counting', onclick: () => { G.oEdit = true; P.saveUi(); again(); } }))));
    return;
  }
  const inp = outcomeInputs(O), saved = O.map((o) => o.text).join('\n');
  const dirty = () => { const same = O.length > 0 && inp.values().map((x) => x.trim()).filter(Boolean).join('\n') === saved; state.textContent = same ? 'Saved' : 'Unsaved'; state.setAttribute('data-hue', same ? 'sage' : 'butter'); };
  inp.el.addEventListener('input', dirty);
  body.append(h('div', { class: 'hub-i6-outbox' }, head, inp.el, h('div', { class: 'hub-chips hub-gap2' },
    h('button', { class: 'hub-btn pri', text: next ? 'Save for next week' : 'Save outcomes', 'data-tip': 'Writes up to three outcomes into Chartroom Hub/Outcomes.md, Chartroom\'s own note, with Undo. Your other notes are not changed', onclick: () => { if (!inp.values().some((x) => x.trim())) { toast('Type at least one outcome first'); return; } const undo = setOutcomes(inp.values(), wk); G.oEdit = false; P.saveUi(); toast('Outcomes saved', () => { undo(); P.refresh(); }); again(); } }),
    O.length ? h('button', { class: 'hub-btn flat', text: 'Cancel', onclick: () => { G.oEdit = false; P.saveUi(); again(); } }) : null)));
}
const GUIDED = [['Inbox', 'Clear the inbox', 'Sort a few captures. Anything older than three weeks can go to the archive.'], ['Outcomes', 'Pick this week\'s outcomes', 'Up to three results that would make the week a win.'], ['Tasks', 'Trim the task list', 'A shorter list gets finished.'], ['Revisit', 'Revisit a few notes', 'Old notes, brought back on purpose.'], ['Write', 'Say it in your own words', 'Three sentences. Then save.']];
function pageGuided(B) {
  const p = h('div', { class: 'hub-page' }), G = P.ui.guided, again = () => P.refresh(), step = Math.max(0, Math.min(GUIDED.length - 1, G.step));
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Thirty minutes at most. Five steps. One new note at the end' }), h('h1', { class: 'hub-title', text: 'Guided review' })),
    h('div', { class: 'hub-actions' }, G.last ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Last review ' + rel(G.last) }) : null, h('button', { class: 'hub-btn flat', text: 'Start again', onclick: () => { G.step = 0; P.saveUi(); again(); } }))));
  p.append(h('div', { class: 'hub-steps2' }, GUIDED.map((s, i) => h('button', { class: 'st' + (i === step ? ' on' : '') + (i < step ? ' done' : ''), 'data-tip': s[2], onclick: () => { G.step = i; P.saveUi(); again(); } }, h('i', { text: i < step ? '✓' : String(i + 1) }), s[0]))));
  const body = h('div');
  if (step === 0) body.append(triageRows(6, true), h('div', { class: 'hub-muted hub-small hub-gap2', text: inboxCount() + ' in the inbox. Do a few; you do not have to finish.' }));
  else if (step === 1) guidedOutcomes(body, B, again);
  else if (step === 2) {
    const open = P.store.tasks.filter((t) => !t.done).length, old = backlogTasks().length;
    body.append(h('div', { class: 'hub-tiles' }, h('div', { class: 'hub-tile', 'data-hue': open > queueLimit() ? 'rose' : 'sage' }, h('b', { text: open }), h('span', { text: 'tasks in the queue (limit ' + queueLimit() + ')' })), h('div', { class: 'hub-tile', 'data-hue': 'butter' }, h('b', { text: old }), h('span', { text: 'checkboxes in notes untouched for a month' }))),
      h('div', { class: 'hub-chips hub-gap2' }, old ? h('button', { class: 'hub-btn', 'data-tip': 'Hides them on the Tasks page. Your notes are not changed. Undo is in the notice', onclick: () => { const r = clearBacklog(); toast('Hid ' + r.n + ' old checkboxes', () => { r.undo(); P.refresh(); }); again(); } }, ico('check'), 'Clear the backlog') : null, h('button', { class: 'hub-btn', text: 'Open the queue', 'data-tip': 'Opens the Tasks page on its Queue view, where these ' + open + ' tasks are', onclick: () => i6Go(B, 'tasks', { tkView: 'queue', from: { page: 'review', label: 'Review', tab: 'guided' } }) }), h('button', { class: 'hub-btn', text: 'Open boxes in notes', 'data-tip': 'Opens the Tasks page on its Open view, where the unchecked boxes in your notes are', onclick: () => i6Go(B, 'tasks', { tkView: 'open', from: { page: 'review', label: 'Review', tab: 'guided' } }) })));
  } else if (step === 3) { const list = revisitToday(); add(body, [h('div', { class: 'hub-rvl' }, list.map((n) => revisitRow(n, again, false))), !list.length ? h('div', { class: 'hub-muted', text: 'Nothing to revisit today.' }) : null]); }
  else {
    let saved = false; /* once the review is saved, a pending 400 ms keystroke save must not write last week's words back */
    const ta = h('textarea', { class: 'hub-fwbox', rows: '6', placeholder: 'What moved forward? What stalled? What will I try next week?', 'aria-label': 'Three sentences' }); ta.value = G.text || '';
    ta.addEventListener('input', debounce(() => { if (saved) return; G.text = ta.value; P.saveUi(); }, 400));
    const lesson = h('input', { type: 'text', class: 'hub-askin hub-lessonin', maxlength: '400', placeholder: 'What did I learn this week? One line, optional', 'aria-label': 'What did I learn this week?', 'data-tip': 'One optional line. It goes under a Lesson heading in the review note, and into the searchable Lessons list on the Future me page.', value: G.lesson || '' });
    lesson.addEventListener('input', debounce(() => { if (saved) return; G.lesson = lesson.value; P.saveUi(); }, 400));
    let saving = false;
    const save0 = async () => {
      const O = weekOutcomes(), s = weeklySummaryMd().replace(/^# .*\n\n/, '').replace(/^Written by.*\n\n/, '');
      const body2 = '# Week review · ' + todayKey() + '\n\n## Outcomes\n' + (O.length ? O.map((o) => { const pr = outcomeProgress(o); return '- ' + o.text + ' (' + pr.done + ' of ' + pr.total + ' tasks)'; }).join('\n') : '- none set') + '\n\n## In my words\n' + (ta.value.trim() || '') + (lesson.value.trim() ? '\n\n## Lesson\n' + lesson.value.trim().replace(/\s*\n\s*/g, ' ') : '') + '\n\n' + s;
      const f = await P.store.createNote({ title: 'Week review ' + todayKey(), body: body2, category: categoryGuess('Journal', 'Thoughts'), extra: ['tags:', '  - weekly-review'] });
      saved = true; /* the Lesson line sits under a Lesson heading in the review note, and the Future me page reads it from there */
      G.last = todayKey(); G.step = 0; G.text = ''; G.lesson = ''; P.saveUi(); P.logEvent('guided'); P.learn('guided'); P.refresh(); toast('Saved "' + f.basename + '"', async () => { await P.app.vault.trash(f, true); P.saveUi(); P.store.invalidate(); P.refresh(); });
      await P.app.workspace.getLeaf(false).openFile(f); await offerLinks(f);
    };
    const save = async () => { if (saving) return; saving = true; try { await save0(); } finally { saving = false; } };
    body.append(ta, h('div', { class: 'hub-sub3 hub-gap2', text: 'What did I learn this week?' }), lesson, h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', onclick: save }, ico('check'), 'Save the review as a new note'), h('span', { class: 'hub-muted hub-small', text: 'Includes your outcomes, what you finished and made this week. Nothing existing is changed.' })));
  }
  p.append(section({ hue: 'rose', icon: 'calcheck', title: (step + 1) + '. ' + GUIDED[step][1], count: GUIDED[step][2], body }),
    h('div', { class: 'hub-chips' }, step > 0 ? h('button', { class: 'hub-btn', text: 'Back', onclick: () => { G.step = step - 1; P.saveUi(); again(); } }) : null, step < GUIDED.length - 1 ? h('button', { class: 'hub-btn pri', text: 'Next: ' + GUIDED[step + 1][0], onclick: () => { G.step = step + 1; P.saveUi(); again(); } }) : null));
  return p;
}
