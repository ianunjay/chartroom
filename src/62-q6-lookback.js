/* ---------- Looking back and Start a note (prefix q6) ----------
   Looking back: any note with a `lookback` date and no `outcome` yet is waiting for its day. Decisions and opinions share it. Opinions are the centre: the question is "Do I still hold this?".
   Nothing is asked before its day. The answer (outcome and reviewed, plus a short "How it went" section) is written only after you confirm,
   one note at a time, with Undo. "Later" only snoozes in Chartroom's own state and never touches a note.
   The kind is read, not stored: type Decision is a decision, any other note with a lookback date is an opinion.
   Optional: a number property `confidence` (0 to 100) on the note, read only; with it the track record can compare how sure you were with how often you were right.
   Track record: only notes with a recognised outcome are counted. Nothing is estimated.
   Start a note: ready-made notes through the normal note path (categories you already use, types already in your vault, never a tag). */
const Q6_VERBS = {
  decision: DEC_RES,
  opinion: [['held up', 'Still hold it', 'sage'], ['partly', 'Partly', 'butter'], ['changed my mind', 'Changed my mind', 'rose']]
};
const Q6_KIND_LABEL = { decision: 'Decision', opinion: 'Opinion' };
/* Older answers written before the wording changed still count: came true is read as still hold it, did not as changed my mind. */
const Q6_LEGACY = { 'came true': 'held up', 'did not': 'changed my mind' };
const Q6_RIGHT_LAB = [['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No'], ["can't tell", "Can't tell"]];
const q6Ui = () => (P.ui.q6 = P.ui.q6 || { snooze: {} });
function q6Kind(n) { return isKind(n, 'decision') ? 'decision' : 'opinion'; }
/* The dated lines under "How it went", and the "Was I right" answer, read from the note's own text. */
function q6Log(text) {
  const m = /^#{1,6}[ \t]*how it went[ \t]*$/im.exec(text || ''); if (!m) return { lines: [], right: '' };
  const lines = [], rest = text.slice(m.index + m[0].length); let right = '';
  rest.split('\n').forEach((l) => { const d = /^(\d{4}-\d\d-\d\d):\s*(.+?)\.?\s*$/.exec(l.trim()); if (d) lines.push({ d: d[1], v: d[2] }); const r = /^was i right:\s*(yes|partly|no|can't tell)/i.exec(l.trim()); if (r) right = r[1].toLowerCase(); });
  return { lines, right };
}
const q6Conf = (fm) => { const c = typeof fm.confidence === 'number' ? fm.confidence : parseFloat(fmStr(fm.confidence)); return isFinite(c) && c >= 0 && c <= 100 ? Math.round(c) : null; };
let Q6_MEMO = null;
/* Every note with a look-back day, newest data first. Decisions come from the existing records so their rows and answers behave as before. */
function q6Items() {
  const R = recs(), docs = P.search ? P.search.docs.size : 0;
  if (Q6_MEMO && Q6_MEMO.r === R && Q6_MEMO.docs === docs) return Q6_MEMO.list;
  const list = R.decisions.map((d) => Object.assign({ kind: 'decision' }, d));
  P.store.notes().forEach((n) => {
    if (isKind(n, 'decision') || isOwnFile(n.path)) return;
    const fm = fmOf(n), due = okDate(fm.lookback); if (!due) return;
    const text = recText(n);
    const lg = q6Log(text), raw = fmStr(fm.outcome).trim().toLowerCase();
    list.push({ id: n.path, path: n.path, n, t: n.t, kind: q6Kind(n), why: '', alt: [], made: okDate(fm.decided) || okDate(fm.written) || n.cr, due, res: Q6_LEGACY[raw] || raw, resAt: okDate(fm.reviewed), log: lg.lines, right: lg.right, conf: q6Conf(fm) });
  });
  Q6_MEMO = { r: R, docs, list };
  return list;
}
const q6Snoozed = (it) => { const s = q6Ui().snooze[it.id]; return !!s && s > todayKey(); };
const q6Open = () => q6Items().filter((it) => !it.res);
const q6Due = () => q6Open().filter((it) => it.due <= todayKey() && !q6Snoozed(it)).sort((a, b) => (a.due < b.due ? -1 : 1));
const q6Later = () => q6Open().filter((it) => it.due > todayKey() || q6Snoozed(it)).sort((a, b) => (a.due < b.due ? -1 : 1));
const q6Done = () => q6Items().filter((it) => it.res).sort((a, b) => ((a.resAt || '') < (b.resAt || '') ? 1 : -1));
const q6Verbs = (it) => Q6_VERBS[it.kind] || Q6_VERBS.opinion;
const q6Ask = (it) => (it.kind === 'decision' ? 'How did it go?' : 'Do I still hold this?');

/* The opinions track record. Only opinions that have a recognised outcome are counted; "Was I right" and confidence are counted only where you wrote them. */
function q6Track() {
  const out = { hold: 0, part: 0, changed: 0, n: 0, r: { yes: 0, part: 0, no: 0, n: 0 }, cal: {}, calN: 0, dec: { worked: 0, no: 0, unsure: 0 } };
  q6Items().forEach((it) => {
    if (!it.res) return;
    if (it.kind === 'decision') { if (it.res === 'worked') out.dec.worked++; else if (it.res === 'did not work') out.dec.no++; else if (it.res === 'unsure') out.dec.unsure++; return; }
    if (it.res === 'held up') out.hold++; else if (it.res === 'partly') out.part++; else if (it.res === 'changed my mind') out.changed++; else return;
    out.n++;
    const rk = it.right === 'yes' ? 'yes' : it.right === 'partly' ? 'part' : it.right === 'no' ? 'no' : '';
    if (!rk) return;
    out.r[rk]++; out.r.n++;
    if (it.conf != null) { const b = Math.min(100, Math.round(it.conf / 10) * 10); const c = out.cal[b] || (out.cal[b] = { n: 0, yes: 0 }); c.n++; if (rk === 'yes') c.yes++; out.calN++; }
  });
  return out;
}
/* Twenty small cells, each 5 percent, so the bar needs no inline width. */
function q6Cells(good, mid, bad) {
  const n = good + mid + bad; let r = Math.round(20 * good / n), w = Math.round(20 * bad / n), p = 20 - r - w;
  if (p < 0) { p = 0; r = 20 - w; }
  const out = []; [['right', r], ['part', p], ['wrong', w]].forEach(([c, k]) => { for (let i = 0; i < k; i++) out.push(h('i', { class: 'hub-q6-cell ' + c })); });
  return out;
}
const q6Small = (n) => (n < 5 ? ' That is a small number, so treat it as a first look.' : '');
function q6TrackCard() {
  const t = q6Track(), decN = t.dec.worked + t.dec.no + t.dec.unsure;
  if (!t.n && !decN) return h('div', { class: 'hub-muted hub-small hub-q6-empty', text: 'Your track record appears here once you have revisited an opinion. It only counts notes that have an outcome, and nothing is estimated.' });
  const box = h('div', { class: 'hub-q6-track', 'data-tip': 'Counted from the outcome on your own notes. Nothing is estimated, and notes without an answer are left out.' });
  if (t.n) {
    box.append(h('div', { class: 'hub-q6-big' }, h('span', { text: 'Still hold ' }), h('b', { text: t.hold }), h('span', { text: ' of ' + t.n + ' opinions revisited' })),
      h('div', { class: 'hub-muted hub-small', text: t.hold + ' still hold, ' + t.part + ' partly, ' + t.changed + ' changed my mind.' + q6Small(t.n) }),
      h('div', { class: 'hub-q6-bar', role: 'img', 'aria-label': t.hold + ' of ' + t.n + ' still held', 'data-tip': 'Still hold ' + t.hold + ', partly ' + t.part + ', changed my mind ' + t.changed }, q6Cells(t.hold, t.part, t.changed)));
  }
  if (t.r.n) {
    const pct = Math.round(100 * t.r.yes / t.r.n);
    box.append(h('div', { class: 'hub-q6-big', 'data-tip': 'Only opinions where you answered Was I right? count. Partly is shown, not half-counted.' }, h('span', { text: 'Right ' }), h('b', { text: pct + '%' }), h('span', { text: ' of the time on opinions with a testable claim' })),
      h('div', { class: 'hub-muted hub-small', text: t.r.yes + ' yes, ' + t.r.part + ' partly, ' + t.r.no + ' no, out of ' + t.r.n + ' checked.' + q6Small(t.r.n) }));
  }
  const bands = Object.keys(t.cal).map(Number).sort((a, b) => a - b);
  if (bands.length) box.append(h('div', { class: 'hub-muted hub-small', 'data-tip': 'Uses the confidence property on the opinion note, and counts a clear yes as right' }, 'By how sure you were: ' + bands.map((b) => 'around ' + b + '%: right ' + t.cal[b].yes + ' of ' + t.cal[b].n).join('; ') + '.' + q6Small(t.calN)));
  if (decN) box.append(h('div', { class: 'hub-muted hub-small', text: 'Decisions: ' + t.dec.worked + ' worked, ' + t.dec.no + ' did not work, ' + t.dec.unsure + ' unsure.' }));
  return box;
}

/* ----- answering ----- */
function q6Answer(it, v) {
  if (it.kind === 'decision') { decisionResult(it, v); return; }
  if (it.res) return;
  const f = it.path ? P.store.fileAt(it.path) : null, lab = (q6Verbs(it).find((x) => x[0] === v) || [])[1] || v;
  if (!f) { toast('That note is not there any more, so there is nowhere to record it.'); return; }
  new Q6RecordModal(P.app, it, f, v, lab).open();
}
/* The confirm step for an opinion: shows exactly what is written, and offers the optional "Was I right?" for opinions that said something checkable. */
class Q6RecordModal extends Modal {
  constructor(app, it, f, v, lab) { super(app); this.it = it; this.f = f; this.v = v; this.lab = lab; this.right = ''; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const btns = Q6_RIGHT_LAB.map(([k, l]) => h('button', { type: 'button', class: 'hub-tgl', text: l, 'data-tip': 'Mark "was I right" as ' + l.toLowerCase() + '. Tap again to clear it.', onclick: () => { this.right = this.right === k ? '' : k; btns.forEach((b, i) => b.classList.toggle('on', Q6_RIGHT_LAB[i][0] === this.right)); } }));
    add(el, [h('h2', { text: 'Record your answer?' }),
      h('div', { class: 'hub-muted', text: 'Add outcome: ' + this.lab.toLowerCase() + ' and reviewed: ' + todayKey() + ' to the properties of "' + this.f.basename + '", and a short "How it went" section at the end. Nothing else changes, and Undo is offered.' }),
      h('div', { class: 'hub-sub3', text: 'Was I right? (optional)' }), h('div', { class: 'hub-muted hub-small', text: 'Only if it said something that can be checked. Leave it empty otherwise.' }), h('div', { class: 'hub-chips' }, btns),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Record it', 'data-tip': 'Writes to this one note only after you press this. Undo is offered.', onclick: () => { this.close(); q6Record(this.it, this.f, this.v, this.lab, this.right); } }),
        h('button', { class: 'hub-btn', text: 'Not now', 'data-tip': 'Change nothing. You can answer later.', onclick: () => this.close() }))]);
  }
  onClose() { this.contentEl.empty(); }
}
async function q6Record(it, f, v, lab, right) {
  const undoProps = await setOwnProps(f, (fm) => !!okDate(fm.lookback) && !fm.outcome, { outcome: v, reviewed: todayKey() }); if (!undoProps) return;
  const rl = (Q6_RIGHT_LAB.find((x) => x[0] === right) || [])[1];
  const block = '\n## How it went\n' + todayKey() + ': ' + lab + '.\n' + (rl ? 'Was I right: ' + rl.toLowerCase() + '.\n' : '');
  let orig = '', after = '';
  await P.app.vault.process(f, (txt) => { orig = txt; after = txt.replace(/\s*$/, '\n') + block; return after; });
  recsChanged(); P.refresh();
  toast('Recorded: "' + clip(it.t, 40) + '" is marked ' + lab.toLowerCase() + '.', async () => { if (undoBlocked({ t: f.basename })) return; await P.app.vault.process(f, (txt) => (txt === after ? orig : txt)); await undoProps(); });
}
function q6Snooze(it, days) {
  const U = q6Ui(), prev = U.snooze[it.id], d = days || 7;
  U.snooze[it.id] = addDays(todayKey(), d); P.saveUi(); P.refresh();
  toast('Fine. "' + clip(it.t, 40) + '" will come back in ' + (d >= 30 ? 'a month' : 'a week') + '. No note was changed.', () => { if (prev) U.snooze[it.id] = prev; else delete U.snooze[it.id]; P.saveUi(); P.refresh(); });
}
/* The two ways to not answer: Not sure yet (a month) and Later (a week). Neither touches a note. */
const q6Postpone = (it, after) => [h('button', { class: 'hub-btn flat', text: 'Not sure yet', 'data-tip': 'Ask again in a month. No note is changed.', onclick: () => { if (after) after(); q6Snooze(it, 30); } }), h('button', { class: 'hub-btn flat', text: 'Later', 'data-tip': 'Ask again in a week. No note is changed.', onclick: () => { if (after) after(); q6Snooze(it, 7); } })];
class Q6AnswerModal extends Modal {
  constructor(app, it) { super(app); this.it = it; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, it = this.it; el.empty(); el.addClass('hub-peek');
    add(el, [h('h2', { text: q6Ask(it) }), h('div', { class: 'hub-sub3', text: it.t }), h('div', { class: 'hub-muted hub-small', text: Q6_KIND_LABEL[it.kind] + ', written ' + rel(it.made) + (it.why ? '. Why: ' + it.why : '') }),
      h('div', { class: 'hub-chips' }, q6Verbs(it).map(([v, l, hue]) => h('button', { class: 'hub-btn', 'data-hue': hue, text: l, 'data-tip': 'Mark as ' + l.toLowerCase() + '. You are asked before anything is written.', onclick: () => { this.close(); q6Answer(it, v); } })),
        it.kind === 'decision' ? h('button', { class: 'hub-btn flat', text: 'Later', 'data-tip': 'Ask again in a week. No note is changed.', onclick: () => { this.close(); q6Snooze(it); } }) : q6Postpone(it, () => this.close()))]);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- the Looking back section on Future me ----- */
function q6Row(it) {
  const f = it.path ? P.store.fileAt(it.path) : null, due = it.due <= todayKey() && !it.res && !q6Snoozed(it);
  const res = it.res ? (q6Verbs(it).find((x) => x[0] === it.res) || [it.res, it.res, 'stone']) : null;
  const chipEl = res ? h('span', { class: 'hub-chip', 'data-hue': res[2], 'data-tip': 'You marked it ' + res[1].toLowerCase() + (it.resAt ? ' on ' + it.resAt : ''), text: res[1].toLowerCase() })
    : due ? h('span', { class: 'hub-chip', 'data-hue': 'sky', 'data-tip': 'The day you chose to look back has come', text: 'look back today' })
      : h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': q6Snoozed(it) ? 'Snoozed. It comes back after ' + q6Ui().snooze[it.id] : 'The day Chartroom will ask', text: q6Snoozed(it) ? 'later' : 'check ' + it.due });
  const hist = it.log && it.log.length ? ' · History: ' + it.log.map((x) => x.d + ' ' + x.v.toLowerCase()).join(', ') : '', conf = it.conf != null ? ' · ' + it.conf + '% sure' : '', rt = it.right ? ' · Was I right: ' + it.right : '';
  const sub = Q6_KIND_LABEL[it.kind] + ', written ' + rel(it.made) + (it.why ? ' · Why: ' + it.why : '') + (it.alt && it.alt.length ? ' · Considered: ' + it.alt.join(', ') : '') + (it.kind === 'opinion' ? conf + (it.res ? rt + hist : '') : '');
  return h('div', { class: 'hub-dec hub-q6-row' }, h('div', { class: 'top' }, f ? h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: it.t, 'data-tip': 'Open the note', onclick: () => openFilePath(f.path, null), onkeydown: (e) => { if (e.key === 'Enter') openFilePath(f.path, null); } }) : h('b', { text: it.t }), chipEl),
    h('div', { class: 'hub-muted hub-small', text: sub }),
    due ? h('div', { class: 'hub-chips hub-decgo' }, h('span', { class: 'hub-muted hub-small', text: q6Ask(it) }), q6Verbs(it).map(([v, l, hue]) => h('button', { class: 'hub-btn', 'data-hue': hue, text: l, 'data-tip': 'Mark as ' + l.toLowerCase() + '. You are asked before it is written to the note.', onclick: () => q6Answer(it, v) })),
      it.kind === 'decision' ? h('button', { class: 'hub-btn flat', text: 'Later', 'data-tip': 'Ask again in a week. No note is changed.', onclick: () => q6Snooze(it) }) : q6Postpone(it)) : null);
}
function lookbackSection(B) {
  const due = q6Due(), later = q6Later(), done = q6Done(), body = h('div', { class: 'hub-declist hub-q6-list' });
  if (due.length) body.append(h('div', { class: 'hub-sub3', text: 'Ready to look back on' }));
  due.slice(0, 8).forEach((it) => body.append(q6Row(it)));
  if (later.length) body.append(h('div', { class: 'hub-sub3', text: 'Still to come' }));
  later.slice(0, 5).forEach((it) => body.append(q6Row(it)));
  if (!due.length && !later.length) body.append(h('div', { class: 'hub-muted', text: done.length ? 'Nothing waiting to be looked at.' : 'Nothing to look back on yet. Log a decision, or write down an opinion with a day to revisit it. Chartroom asks then, and not before.' }));
  if (done.length) { body.append(h('div', { class: 'hub-sub3', text: 'Looked back on' })); done.slice(0, 4).forEach((it) => body.append(q6Row(it))); }
  const open = q6Open().length;
  return section({ hue: 'sky', icon: 'flag', title: 'Looking back', count: due.length ? due.length + ' to look back on' : open ? open + ' waiting' : null, body: [q6TrackCard(), body,
    h('div', { class: 'hub-foot' }, h('div', { class: 'hub-chips' },
      h('button', { class: 'hub-btn', 'data-tip': 'Opens a short form: decision, why, options, look-back day. Saves one new note.', onclick: () => new DecisionModal(P.app).open() }, ico('plus'), 'Log a decision'),
      h('button', { class: 'hub-btn', 'data-tip': 'Write down something you believe, with a day to ask yourself whether you still do. Saves one new note.', onclick: () => new Q6StartModal(P.app, 'opinion').open() }, ico('plus'), 'An opinion I hold')),
      h('span', { text: 'Any note with a lookback date and no outcome shows here. Answers are written only after you confirm.' }))] });
}
/* One row in Needs you today when something has come due. A single item opens its question; several open the page. */
function q6TodayRows(B) {
  const due = q6Due(); if (!due.length) return [];
  const it = due[0], more = due.length - 1;
  return [{ id: 'lb:' + (more ? 'all' : it.id), icon: 'flag', hue: 'sky', title: more ? due.length + ' things are ready to look back on' : (it.kind === 'decision' ? 'How did "' + clip(it.t, 50) + '" go?' : 'Do you still hold "' + clip(it.t, 50) + '"?'), sub: more ? 'Decisions and opinions you gave a day to. Answer one at a time, or postpone.' : 'You chose ' + longDate(it.due) + ' to revisit this ' + it.kind, cta: 'Look back', tip: more ? 'Opens Looking back on Future me. Nothing is written until you confirm.' : 'Mark how it went. You are asked before it is written to the note.', run: () => (more ? B.go('future') : new Q6AnswerModal(P.app, it).open()), pri: 55 }];
}

/* ----- Start a note ----- */
const Q6_STARTS = {
  opinion: { head: 'An opinion I hold', ph: 'Write it as a claim, the way you would say it', months: 6, chips: [['3 months', 3], ['6 months', 6], ['1 year', 12]], heads: ['What I believe', 'Why I think so', 'What would change my mind'], tip: 'Do I still hold this? Chartroom asks on the day you pick.' }
};
class Q6StartModal extends Modal {
  constructor(app, kind) { super(app); this.kind = kind; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, C = Q6_STARTS[this.kind]; el.empty(); el.addClass('hub-peek');
    const t = h('input', { type: 'text', class: 'hub-askin', placeholder: C.ph, 'aria-label': C.head, 'data-tip': 'This becomes the title of the note' });
    const due = h('input', { type: 'date', class: 'hub-askin hub-datein', min: addDays(todayKey(), 1), value: addMonthsKey(todayKey(), C.months), 'aria-label': 'Day to look back', 'data-tip': 'The day Chartroom asks. Nothing is asked before it.' });
    const conf = h('input', { type: 'number', min: '0', max: '100', step: '5', inputmode: 'numeric', class: 'hub-askin hub-datein', placeholder: 'for example 80', 'aria-label': 'How sure are you, 0 to 100', 'data-tip': 'Optional. Saved as a confidence property on this new note only, so later Chartroom can compare how sure you were with how often you were right.' });
    const quick = h('span', { class: 'hub-chips' }, C.chips.map(([l, m]) => h('button', { class: 'hub-tgl', text: l, 'data-tip': 'Look back in ' + l, onclick: () => { due.value = addMonthsKey(todayKey(), m); } })));
    let busy = false;
    const go = async () => {
      const title = t.value.trim(), when = okDate(due.value);
      if (!title) { toast('Write it down first'); t.focus(); return; }
      if (!when || when <= todayKey()) { toast('Pick a look-back day after today'); return; }
      if (busy) return; busy = true;
      try { const cv = conf.value.trim() === '' ? null : Number(conf.value); if (cv != null && !(cv >= 0 && cv <= 100)) { toast('Confidence is a number from 0 to 100, or leave it empty'); return; }
      const f = await q6CreateLookback(this.kind, title.slice(0, 140), when, cv); if (f) this.close(); } finally { busy = false; }
    };
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: C.head }), h('div', { class: 'hub-muted hub-small', text: C.tip + ' Saves one new note with a lookback date. Nothing existing is changed.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Title' }), t), h('label', { class: 'hub-fld2' }, h('span', { text: 'Revisit on' }), due), quick, h('label', { class: 'hub-fld2' }, h('span', { text: 'How sure am I, 0 to 100 (optional)' }), conf),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save note', 'data-tip': 'Creates the note with headings ready to fill in', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', 'data-tip': 'Close without saving', onclick: () => this.close() }))]);
    window.setTimeout(() => t.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
/* A note in a category you already use, with the existing `lookback` property. No tag and no type. */
function q6CreateLookback(kind, title, when, confidence) {
  return guardedSave('q6:' + kind + ':' + title, async () => {
    const C = Q6_STARTS[kind], cat = categoryGuess('Thoughts', 'Journal');
    const body = '\n# ' + title + '\n\n' + C.heads.map((x) => '## ' + x + '\n\n').join('');
    const f = await P.store.createNote({ title, category: cat, extra: ['lookback: ' + when].concat(confidence != null && isFinite(confidence) ? ['confidence: ' + Math.round(confidence)] : []), body });
    logCapture({ kind: 'note', text: f.basename, path: f.path, category: cat });
    recsChanged(); P.learn('write'); P.refresh();
    try { await P.app.workspace.getLeaf(false).openFile(f); } catch (e) { /* the note exists either way */ }
    toast('Saved "' + f.basename + '". Chartroom asks on ' + longDate(when) + '.', async () => { await P.app.vault.trash(f, true); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
/* A running note (Manual for me, This year): one note, so an existing one is opened rather than copied. The type and topic are only used if they already exist in your vault. */
const q6HasType = (t) => P.store.notes().some((n) => n.ty.some((x) => typeNorm(x) === typeNorm(t)));
const q6HasTopic = (t) => P.store.notes().some((n) => (n.tp || []).indexOf(t) >= 0);
function q6Running(o) {
  return guardedSave('q6run:' + o.title, async () => {
    const have = P.store.notes().find((n) => n.t === o.title);
    if (have) { await openFilePath(have.path, null); toast('"' + o.title + '" already exists, so it was opened instead of making a copy.'); return have; }
    const cat = categoryGuess(o.cat, 'Thoughts', 'Journal'), extra = [];
    if (o.type && q6HasType(o.type)) extra.push('type:', '  - "[[' + o.type + ']]"');
    if (o.topic && q6HasTopic(o.topic)) extra.push('topics:', '  - "[[' + o.topic + ']]"');
    const f = await P.store.createNote({ title: o.title, category: cat, extra, body: o.body });
    logCapture({ kind: 'note', text: f.basename, path: f.path, category: cat });
    recsChanged(); P.learn('write'); P.refresh();
    try { await P.app.workspace.getLeaf(false).openFile(f); } catch (e) { /* the note exists either way */ }
    toast('Created "' + f.basename + '"' + (cat ? ' in ' + cat : ''), async () => { await P.app.vault.trash(f, true); recsChanged(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
const Q6_TILES = [
  { g: 'Journal', k: 'Decision', d: 'What I chose, the options and why. Looked at again later.', tip: 'Opens the decision form. Creates a Journal note with Why and Options, and a look-back day', run: () => new DecisionModal(P.app).open() },
  { g: 'Journal', k: 'This year', d: 'One running note, a dated line at a time, for December.', tip: 'One note, not one per entry. Creates "Things to remember about this year" once, then opens it each time', run: () => q6Running({ title: 'Things to remember about this year', cat: 'Journal', type: 'Recaps', body: '- ' + todayKey() + ': \n' }) },
  { g: 'Thoughts', k: 'Opinion I hold', d: 'Something I believe, asked again on a day I pick: do I still hold this?', tip: 'Creates a Thoughts note with: What I believe, Why I think so, What would change my mind, a day to revisit it, and an optional confidence number', run: () => new Q6StartModal(P.app, 'opinion').open() },
  { g: 'Thoughts', k: 'Manual for me', d: 'How I work best, what drains me. One note, revisited each quarter.', tip: 'One Evergreen note with: How I work best, What drains me, What I need from other people, My defaults when stressed, What always helps. Opens it if it exists', run: () => q6Running({ title: 'Manual for me', cat: 'Thoughts', type: 'Evergreen', topic: 'Self', body: '## How I work best\n\n## What drains me\n\n## What I need from other people\n\n## My defaults when stressed\n\n## What always helps\n\n' }) },
  { g: 'Knowledge', k: 'Post-mortem', d: 'What happened, why, and the one-line rule for next time.', tip: 'Creates a Knowledge note with: What happened, What I expected, Why it happened (causes, not blame), What I will do differently, The one-line rule', run: () => newFromTemplate({ k: 'Post-mortem', cat: 'Knowledge', title: () => 'Post-mortem ' + todayKey(), body: '# Post-mortem\n\n## What happened\n\n## What I expected\n\n## Why it happened\nCauses, not blame.\n\n## What I will do differently\n\n## The one-line rule\n\n', tip: 'A longer lesson with causes and one rule' }) }
];
function startNoteSection(B) {
  const body = h('div', { class: 'hub-q6-start' }), groups = [];
  Q6_TILES.forEach((t) => { let g = groups.find((x) => x[0] === t.g); if (!g) groups.push(g = [t.g, []]); g[1].push(t); });
  groups.forEach(([name, tiles]) => body.append(h('div', { class: 'hub-q6-g' }, h('div', { class: 'hub-sub3', text: name }),
    h('div', { class: 'hub-q6-tiles' }, tiles.map((t) => h('button', { type: 'button', class: 'hub-q6-tile', 'data-tip': t.tip + '.', onclick: t.run }, h('b', { text: t.k }), h('span', { class: 'hub-muted hub-small', text: t.d })))))));
  body.append(h('div', { class: 'hub-q6-g' }, h('div', { class: 'hub-sub3', text: 'Already there' }), h('div', { class: 'hub-chips' }, WRITE_TEMPLATES.map((t) => h('button', { class: 'hub-btn', text: t.k, 'data-tip': t.tip + '. Creates a new note.', onclick: () => newFromTemplate(t) })),
    h('button', { class: 'hub-btn flat', text: 'Log something…', 'data-tip': 'Restaurants, films, books and other structured notes live on Capture, Log', onclick: () => B.go('log') }))));
  return section({ hue: 'sky', icon: 'plus', title: 'Start a note', body: [body, h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Each one creates a new note in a category you already use and opens it, ready to type. No tags are added.' })] });
}

TIPS.push({ sel: '.hub-q6-tile', tip: 'Creates one new note with the headings shown on hover, then opens it' }, { sel: '.hub-q6-track', tip: 'Counted from the outcome on your own notes' });

/* Learn page card: where the opinion properties live and what each one does. Read-only text, nothing is written. */
function q6LearnCard() {
  const row = (k, d) => h('div', { class: 'hub-q6-lrow' }, h('b', { text: k }), h('span', { class: 'hub-muted hub-small', text: d }));
  return section({ hue: 'sky', icon: 'flag', title: 'Opinions and looking back', collapsed: true, body: [
    h('div', { class: 'hub-muted hub-small hub-gap', text: 'An opinion is any note with a lookback date. On that day Chartroom asks "Do I still hold this?" and writes your answer only after you confirm.' }),
    row('lookback', 'A date property on the note: the day to revisit it.'),
    row('confidence', 'A plain number from 0 to 100 in the note\'s own properties (open the Properties panel on the note and add it). Chartroom only reads it. With it, the track record can say "your 80% opinions were right 4 of 5". Without it, nothing is lost.'),
    row('outcome and reviewed', 'Written by Chartroom when you answer, one note at a time, with Undo.'),
    row('Was I right?', 'Optional, for opinions with a claim you can check. It is saved as a line under How it went, so it stays readable in the note.')] });
}
