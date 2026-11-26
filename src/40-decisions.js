/* ---------- Future me: the decision log, ask about, and lessons ----------
   A decision is one new note of type Decision in your decisions folder, with decided, lookback, why and options as properties. The log is read
   from those notes. When the day comes it shows in Needs you today and on the Future me page: How did it go? Your answer is added, after you confirm,
   to the note Chartroom made (outcome and reviewed, plus a short "How it went" section). Ask about lines are the ones you already keep on People.
   Lessons come from the Guided review's review note, or a line in Chartroom Hub/Lessons.md. */
const DEC_RES = [['worked', 'Worked', 'sage'], ['did not work', 'Did not work', 'rose'], ['unsure', 'Unsure', 'butter']];
const allDecisions = () => recs().decisions;
const decOpen = () => allDecisions().filter((d) => !d.res);
const decisionsDue = () => decOpen().filter((d) => d.due <= todayKey()).sort((a, b) => (a.due < b.due ? -1 : 1));
const decisionsLater = () => decOpen().filter((d) => d.due > todayKey()).sort((a, b) => (a.due < b.due ? -1 : 1));
const decisionsDone = () => allDecisions().filter((d) => d.res).sort((a, b) => ((a.resAt || '') < (b.resAt || '') ? 1 : -1));
const yamlStr = (s) => JSON.stringify(String(s).replace(/\s+/g, ' ').trim());

class DecisionModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const t = h('input', { type: 'text', class: 'hub-askin', placeholder: 'What did you decide?', 'aria-label': 'The decision', 'data-tip': 'One line: what you decided' });
    const why = h('textarea', { class: 'hub-askin hub-textin', rows: '3', placeholder: 'Why? One or two sentences', 'aria-label': 'Why', 'data-tip': 'Why you chose this. Future you will want to know.' });
    const alt = h('textarea', { class: 'hub-askin hub-textin', rows: '3', placeholder: 'One option per line', 'aria-label': 'Options you considered', 'data-tip': 'The other options you weighed, one per line' });
    const due = h('input', { type: 'date', class: 'hub-askin hub-datein', min: addDays(todayKey(), 1), value: addMonthsKey(todayKey(), 1), 'aria-label': 'Day to look back', 'data-tip': 'The day Chartroom asks how it went' });
    const quick = h('span', { class: 'hub-chips' }, [['2 weeks', () => addDays(todayKey(), 14)], ['1 month', () => addMonthsKey(todayKey(), 1)], ['3 months', () => addMonthsKey(todayKey(), 3)], ['6 months', () => addMonthsKey(todayKey(), 6)]].map(([l, f]) => h('button', { class: 'hub-tgl', text: l, 'data-tip': 'Look back in ' + l, onclick: () => { due.value = f(); } })));
    let busy = false;
    const go = async () => {
      const title = t.value.trim(), when = okDate(due.value), opts = alt.value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 8);
      if (!title) { toast('Write the decision first'); t.focus(); return; }
      if (!when || when <= todayKey()) { toast('Pick a look-back day after today'); return; }
      if (busy) return; busy = true;
      try { const rec = await saveDecision({ t: title.slice(0, 140), why: why.value.trim().slice(0, 600), alt: opts, due: when }); if (rec) this.close(); } finally { busy = false; }
    };
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'Log a decision' }), h('div', { class: 'hub-muted hub-small', text: 'Saves one new note in ' + decisionsFolder() + ' and a look-back day. Nothing existing is changed.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Decision' }), t), h('label', { class: 'hub-fld2' }, h('span', { text: 'Why' }), why), h('label', { class: 'hub-fld2' }, h('span', { text: 'Options you considered' }), alt),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Look back on' }), due), quick,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save decision', 'data-tip': 'Creates the note and sets the look-back day', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', 'data-tip': 'Close without saving', onclick: () => this.close() }))]);
    window.setTimeout(() => t.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
async function saveDecision(o) {
  return guardedSave('decision:' + o.t, async () => {
    const body = '# ' + o.t + '\n\n## Why\n' + (o.why || 'not written down') + '\n\n## Options considered\n' + (o.alt.length ? o.alt.map((x) => '- ' + x).join('\n') : '- none written down') + '\n\n## Look back on ' + o.due + '\nDid it work? Chartroom will ask on that day.\n';
    const extra = ['type:', '  - "[[Decisions]]"', 'decided: ' + todayKey(), 'lookback: ' + o.due, 'why: ' + yamlStr(o.why || '')].concat(o.alt.length ? ['options:'].concat(o.alt.map((x) => '  - ' + yamlStr(x))) : []);
    const f = await P.store.createNote({ title: o.t, folder: decisionsFolder(), category: categoryGuess('Decisions', 'Thoughts'), extra, body: '\n' + body });
    const rec = { id: f.path, t: o.t, why: o.why, alt: o.alt, made: todayKey(), due: o.due, res: '', resAt: '', path: f.path };
    recsChanged(); P.learn('decision'); P.refresh();
    toast('Logged. Look-back on ' + longDate(o.due) + '. Note: "' + f.basename + '".', async () => { await P.app.vault.trash(f, true); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return rec;
  });
}
/* How did it go? After you confirm, outcome and reviewed are written to the note Chartroom made, with a short "How it went" section at its end. */
function decisionResult(d, v) {
  if (d.res) return; /* answered already: a second click must not answer again or ask a second time */
  const f = d.path ? P.store.fileAt(d.path) : null, lab = (DEC_RES.find((x) => x[0] === v) || [])[1] || v;
  if (!f) { toast('The decision note is not there any more, so there is nowhere to record it.'); return; }
  new ConfirmModal(P.app, { title: 'Record how it went?', body: 'Chartroom made "' + f.basename + '" for this decision. Add outcome: ' + lab.toLowerCase() + ' and reviewed: ' + todayKey() + ' to its properties, and a short "How it went" section at the end. Nothing else changes.', yes: 'Record it', yesTip: 'Writes to the note Chartroom created for this decision. Undo is offered.', no: 'Not now', noTip: 'Change nothing. You can answer later.', onYes: () => recordOutcome(d, f, v, lab) }).open();
}
async function recordOutcome(d, f, v, lab) {
  const undoProps = await setOwnProps(f, 'decision', { outcome: v, reviewed: todayKey() }); if (!undoProps) return;
  const block = '\n## How it went\n' + todayKey() + ': ' + lab + '.\n';
  let orig = '', after = '';
  await P.app.vault.process(f, (txt) => { orig = txt; after = txt.replace(/\s*$/, '\n') + block; return after; });
  recsChanged(); P.refresh();
  toast('Recorded: "' + clip(d.t, 40) + '" is marked ' + lab.toLowerCase() + '.', async () => { if (undoBlocked({ t: f.basename })) return; await P.app.vault.process(f, (txt) => (txt === after ? orig : txt)); /* only if nothing else changed it since */ await undoProps(); });
}
class LookBackModal extends Modal {
  constructor(app, d) { super(app); this.d = d; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, d = this.d; el.empty(); el.addClass('hub-peek');
    add(el, [h('h2', { text: 'How did it go?' }), h('div', { class: 'hub-sub3', text: d.t }), h('div', { class: 'hub-muted hub-small', text: 'Decided ' + rel(d.made) + (d.why ? '. Why: ' + d.why : '') + (d.alt.length ? '. Considered: ' + d.alt.join(', ') : '') }),
      h('div', { class: 'hub-chips' }, DEC_RES.map(([v, l, hue]) => h('button', { class: 'hub-btn', 'data-hue': hue, text: l, 'data-tip': 'Mark this decision as ' + l.toLowerCase(), onclick: () => { this.close(); decisionResult(d, v); } })))]);
  }
  onClose() { this.contentEl.empty(); }
}
function decisionRow(d) {
  const f = d.path ? P.store.fileAt(d.path) : null, late = d.due <= todayKey() && !d.res;
  const res = d.res ? (DEC_RES.find((x) => x[0] === d.res) || [d.res, d.res, 'stone']) : null;
  const chipEl = res ? h('span', { class: 'hub-chip', 'data-hue': res[2], 'data-tip': 'You marked it ' + res[1].toLowerCase() + ' on ' + d.resAt, text: res[1].toLowerCase() }) : late ? h('span', { class: 'hub-chip', 'data-hue': 'sky', 'data-tip': 'The day you chose to look back has come', text: 'look back today' }) : h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'The day Chartroom will ask how it went', text: 'check ' + d.due });
  return h('div', { class: 'hub-dec' }, h('div', { class: 'top' }, f ? h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: d.t, 'data-tip': 'Open the decision note', onclick: () => openFilePath(f.path, null), onkeydown: (e) => { if (e.key === 'Enter') openFilePath(f.path, null); } }) : h('b', { text: d.t }), chipEl),
    h('div', { class: 'hub-muted hub-small', text: (d.why ? 'Why: ' + d.why : 'No reason written down') + (d.alt.length ? ' · Considered: ' + d.alt.join(', ') : '') }),
    late ? h('div', { class: 'hub-chips hub-decgo' }, h('span', { class: 'hub-muted hub-small', text: 'How did it go?' }), DEC_RES.map(([v, l, hue]) => h('button', { class: 'hub-btn', 'data-hue': hue, text: l, 'data-tip': 'Mark as ' + l.toLowerCase() + '. You are asked before it is written to the decision note.', onclick: () => decisionResult(d, v) }))) : null);
}
function decisionsSection(B) {
  const due = decisionsDue(), later = decisionsLater(), done = decisionsDone(), body = h('div', { class: 'hub-declist' });
  if (done.length && (due.length || later.length)) body.append(h('div', { class: 'hub-sub3', text: 'Still to look back on' }));
  due.concat(later).slice(0, 8).forEach((d) => body.append(decisionRow(d)));
  if (!due.length && !later.length) body.append(h('div', { class: 'hub-muted', text: allDecisions().length ? 'Nothing waiting to be looked at.' : 'No decisions logged yet. Write one down with why, and Chartroom asks you later how it went.' }));
  if (done.length) { body.append(h('div', { class: 'hub-sub3', text: 'Looked back on' })); done.slice(0, 3).forEach((d) => body.append(decisionRow(d))); }
  return section({ hue: 'sky', icon: 'flag', title: 'Decision log', count: due.length ? due.length + ' to look back on' : decOpen().length ? decOpen().length + ' open' : null, body: [body,
    h('div', { class: 'hub-foot' }, h('button', { class: 'hub-btn', 'data-tip': 'Opens a short form: decision, why, options, look-back day. Saves one new note.', onclick: () => new DecisionModal(P.app).open() }, ico('plus'), 'Log a decision'), h('span', { text: 'Saves a note in ' + decisionsFolder() + ' with a look-back day' }))] });
}

/* ----- Ask about: the lines you keep on People, gathered ----- */
function askSection(B) {
  const all = peopleList().filter((s) => !s.paused), withAsk = all.filter((s) => s.ask.length).sort(byDue), none = all.filter((s) => !s.ask.length).sort(byDue).slice(0, 3), body = h('div', { class: 'hub-askrows' });
  const row = (s) => {
    const chips = h('div', { class: 'hub-chips' });
    s.ask.forEach((a, i) => chips.append(h('span', { class: 'hub-chip hub-askchip', 'data-hue': 'butter', 'data-tip': 'Something to ask next time. It shows on Home when ' + s.title + ' is due.' }, a,
      h('button', { class: 'hub-chipx', 'aria-label': 'Remove: ' + a, 'data-tip': 'Remove this line', text: '×', onclick: () => recEdit(s.id, (r) => { r.ask = (r.ask || []).filter((_, j) => j !== i); }, 'Removed "' + a + '".') }))));
    if (!s.ask.length) chips.append(h('span', { class: 'hub-faint hub-small', text: 'nothing yet' }));
    return h('div', { class: 'hub-askrow' }, h('span', { class: 'hub-pring2', 'data-hue': s.hue }, initialOf(s.title)), h('div', { class: 'tx' }, nameEl(s, 'nm'), chips),
      h('button', { class: 'hub-btn', 'aria-label': 'Add something to ask ' + s.title, 'data-tip': 'Things to remember to ask next time. They show on Home when this person is due.', onclick: () => new AskModal(P.app, { title: 'Ask ' + s.title + ' about…', placeholder: 'For example: how the new job feels', cta: 'Add', onSubmit: (v) => recEdit(s.id, (r) => { r.ask = (r.ask || []).concat(v.slice(0, 140)); }, null) }).open() }, ico('plus')));
  };
  withAsk.forEach((s) => body.append(row(s))); none.forEach((s) => body.append(row(s)));
  if (!all.length) body.append(h('div', { class: 'hub-pnone' }, h('span', { class: 'hub-muted', text: 'No people yet. Add a note with the type Person, then keep a line of things to ask them here.' }), h('button', { class: 'hub-btn', text: 'Open People', 'data-tip': 'Open the People page', onclick: () => B.go('people') })));
  return section({ hue: 'rose', icon: 'users', title: 'Ask about', count: withAsk.length ? withAsk.reduce((a, s) => a + s.ask.length, 0) + ' lines' : null, body: [body, h('div', { class: 'hub-foot' }, h('span', { text: 'The same lines as on People. They show on Home when someone is due.' }), h('a', { class: 'hub-link', text: 'All people', 'data-tip': 'Open the People page', onclick: () => B.go('people') }))] });
}

/* ----- Lessons: one line from each guided review, a line you add here, and a "Lesson" heading in your own notes (read only) ----- */
let NOTE_LESSONS = null;
function noteLessons() {
  const notes = P.store.notes(), n0 = P.search.docs.size;
  if (NOTE_LESSONS && NOTE_LESSONS.notes === notes && NOTE_LESSONS.n0 === n0) return NOTE_LESSONS.list;
  const list = [], re = /^#{1,6}[ \t]*lessons?(?: learned)?[ \t]*:?[ \t]*\r?\n+(?:[-*][ \t]+)?([^\r\n#][^\r\n]*)/im;
  notes.forEach((n) => { if (isOwnFile(n.path)) return; const d = P.search.docs.get(n.path); if (!d) return; const m = re.exec(stripFrontmatter(d.text)); if (m && m[1].trim().length > 3) list.push({ id: 'n:' + n.path, d: n.cr || todayKey(), wk: '', text: m[1].trim().slice(0, 400), path: n.path, fromNote: true }); });
  NOTE_LESSONS = { notes, n0, list };
  return list;
}
const weekLabel = (wk) => 'Week of ' + D(wk).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function lessonsSection(B) {
  const all = HUB_LESSONS.concat(noteLessons().filter((nl) => !HUB_LESSONS.some((l) => l.text === nl.text))).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)), list = h('div', { class: 'hub-lsnlist' });
  let q = '';
  const draw = () => {
    list.empty(); const low = q.trim().toLowerCase(), rows = all.filter((l) => !low || l.text.toLowerCase().indexOf(low) >= 0 || (l.wk && weekLabel(l.wk).toLowerCase().indexOf(low) >= 0));
    rows.slice(0, 30).forEach((l) => { const f = l.path ? P.store.fileAt(l.path) : null; add(list, h('div', { class: 'hub-lsn' }, h('div', { class: 'tx' }, l.text, h('div', { class: 'hub-muted hub-small', text: l.fromNote ? 'From a note, ' + rel(l.d) : l.fromList ? 'Added here, ' + rel(l.d) : l.wk ? weekLabel(l.wk) : 'Added here, ' + rel(l.d) })),
      f ? h('a', { class: 'hub-link hub-small', role: 'link', tabindex: '0', text: l.fromNote ? 'Open note' : 'Lessons list', 'data-tip': l.fromNote ? 'Open the note that has this under a Lesson heading. It is only read.' : 'Open the Lessons list this line is saved in', onclick: () => openFilePath(f.path, null), onkeydown: (e) => { if (e.key === 'Enter') openFilePath(f.path, null); } }) : h('span', { class: 'hub-faint hub-small', text: 'no note' }))); });
    if (!rows.length) add(list, h('div', { class: 'hub-muted', text: all.length ? 'No lesson matches that search.' : 'No lessons yet. The last step of the Guided review has one optional line: What did I learn this week? It lands here.' }));
    else if (rows.length > 30) add(list, h('div', { class: 'hub-muted hub-small', text: 'Showing 30 of ' + rows.length + '. Search to narrow them.' }));
  };
  draw();
  const search = h('label', { class: 'hub-search hub-lsnsearch' }, ico('search'), h('input', { type: 'search', placeholder: 'Search your lessons', 'aria-label': 'Search your lessons', 'data-tip': 'Find a lesson by a word, or by the week', oninput: (e) => { q = e.target.value; draw(); } }));
  const quick = h('input', { type: 'text', class: 'hub-askin', maxlength: '400', placeholder: 'A lesson, in one line', 'aria-label': 'Add a lesson', 'data-tip': 'Type a lesson and press Enter. It is added as one line to ' + hubPath(LESSON_FILE) + '. No other note is created or changed.' });
  quick.addEventListener('keydown', async (e) => { if (e.key !== 'Enter' || !quick.value.trim()) return; const v = quick.value; quick.value = ''; const r = await addLesson(v); P.refresh(); if (r) toast('Added the lesson to ' + hubPath(LESSON_FILE) + '.', async () => { await r.undo(); P.refresh(); }); });
  return section({ hue: 'teal', icon: 'bulb', title: 'Lessons', count: all.length ? all.length + ' so far' : null, body: [all.length ? search : null, list, h('div', { class: 'hub-lsnadd' }, quick),
    h('div', { class: 'hub-foot' }, h('span', { text: 'From the Guided review, a line added here, or a "Lesson" heading in a note' }), h('button', { class: 'hub-btn', 'data-tip': 'Open the guided weekly review. The last step has the lesson line.', onclick: () => B.go('guided') }, ico('calcheck'), 'Guided review'))] });
}
