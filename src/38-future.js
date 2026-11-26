/* ---------- Future me: notes for the person you will be, and the person you are ----------
   Letters, decisions, lessons and finished days live in your own notes and properties (see 38a-records.js). Chartroom's own data (P.ui.future)
   keeps only small choices. Your existing notes are only read.

   P.ui.future = {
     skip:      { path: true }                  notes you asked not to see in the Finish list
     never:     { typeNorm: true }              kinds of note (a type) you asked never to be asked about
     prints:    { path: { d, mood } }           footprints (what was I thinking?) that Chartroom made
     yis:       { year: { m: { '01': 'sentence' }, path } }
     reasons:   { path: 'one line' }            Phase 3 hook, see saveReason below
     draft:     { text, when, custom }          the letter you are writing now
     fin, decisions, lessons, letters, replies  only read once, from an older version, and moved into notes
   } */
function initFutureData() {
  const U = P.ui, f = U.future = Object.assign({ fin: {}, skip: {}, prints: {}, yis: {}, reasons: {}, draft: {}, never: {} }, U.future);
  ['fin', 'skip', 'prints', 'yis', 'reasons', 'draft', 'never'].forEach((k) => { if (!f[k] || typeof f[k] !== 'object' || Array.isArray(f[k])) f[k] = {}; });
  f.draft = Object.assign({ text: '', when: 'm6', custom: '' }, f.draft);
  if (typeof f.draft.text !== 'string') f.draft.text = '';
  if (U.guided && typeof U.guided.lesson !== 'string') U.guided.lesson = '';
}
const fut = () => P.ui.future;
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const longDate = (k) => D(k).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const clip = (s, n) => { const a = Array.from(String(s)); return a.length > n ? a.slice(0, n - 1).join('').trimEnd() + '…' : a.join(''); }; /* by whole characters, so an emoji is never cut in half */
/* A date some months on. 31 August plus six months is 28 February, not March. */
function addMonthsKey(k, n) {
  const d = D(k), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return key(d);
}
const folderSetting = (k, def) => cleanFolder(P.settings[k]) || cleanFolder(def);
const decisionsFolder = () => folderSetting('decisionsFolder', 'Decisions');
const footprintsFolder = () => folderSetting('footprintsFolder', 'Life/Footprints');
const lettersFolder = () => folderSetting('lettersFolder', 'Life/Letters');

/* Phase 3 hook (Log, "Reason for extremes"). When a rating is 9 or higher, or 4 or lower, the Log form should ask for one line of why:
   call needsReason(rating) to know whether to ask, and saveReason(path, text) to keep the answer in plugin data. Nothing calls them yet. */
const needsReason = (r) => { const s = String(r == null ? '' : r).trim(), n = Number(s); return s !== '' && isFinite(n) && (n >= 9 || n <= 4); };
function saveReason(path, text) { const t = String(text || '').trim().slice(0, 300); if (t) fut().reasons[path] = t; else delete fut().reasons[path]; P.saveUi(); }

/* ----- two small dialogs used by this page ----- */
class TextModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const ta = h('textarea', { class: 'hub-askin hub-textin', rows: String(o.rows || 5), placeholder: o.placeholder || '', 'aria-label': o.title, 'data-tip': o.tip || 'Type here. Nothing is saved until you press the button.' });
    ta.value = o.value || '';
    let busy = false;
    const go = () => {
      const v = ta.value.trim();
      if (!v && !o.optional) { toast(o.empty || 'Write something first'); return; }
      if (busy) return; busy = true; this.close(); o.onSubmit(v);
    };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go(); });
    add(el, [h('h2', { text: o.title }), o.intro ? h('div', { class: 'hub-muted hub-small', text: o.intro }) : null, o.quote ? h('blockquote', { class: 'hub-quote3', text: clip(o.quote, 360) }) : null, ta,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: o.cta || 'Save', 'data-tip': o.ctaTip || 'Saves what you wrote', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', 'data-tip': 'Close without saving', onclick: () => this.close() }))]);
    window.setTimeout(() => ta.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
class ConfirmModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    let done = false;
    const pick = (yes) => { if (done) return; done = true; this.close(); if (yes) o.onYes(); else if (o.onNo) o.onNo(); };
    add(el, [h('h2', { text: o.title }), h('div', { class: 'hub-muted', text: o.body }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: o.yes || 'Yes', 'data-tip': o.yesTip || null, onclick: () => pick(true) }), h('button', { class: 'hub-btn', text: o.no || 'Not now', 'data-tip': o.noTip || 'Close without changing anything', onclick: () => pick(false) }))]);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- Finish this note: four checks ----- */
const FIN_GENERIC = /^(untitled|new note|new idea|idea|draft|note|notes|todo|misc|stuff|things|random|temp|test|thoughts?)\b/i;
function titleIsClaim(t) {
  t = String(t || '').trim();
  if (!t || VAGUE_TITLE.test(t) || /^\d{4}[-.]\d{2}[-.]\d{2}/.test(t)) return false;
  if (FIN_GENERIC.test(t) && t.replace(FIN_GENERIC, '').replace(/[\d\s\-_.:]+/g, '') === '') return false; /* "Untitled 3", "New idea 2026-11-02" */
  return t.split(/\s+/).filter(Boolean).length >= 4;
}
/* The one summary line: a summary property, or else a first line of text (not a heading) that is under 200 characters. */
function summaryOf(n) {
  const p = String(propOf(n, ['summary']) || '').trim(); if (p) return p;
  const d = P.search.docs.get(n.path); if (!d) return '';
  const first = stripFrontmatter(d.text).split(/\r?\n/).map((s) => s.trim()).find((s) => s && !/^#{1,6}\s/.test(s) && !/^(---|\*\*\*|___)$/.test(s));
  return first && first.length < 200 ? first : '';
}
/* Links written in the text of the note. Links inside properties (a category, a status) do not count; where Obsidian cannot say, every resolved link does. */
function outLinks(n) {
  const c = n.file ? P.app.metadataCache.getFileCache(n.file) : null;
  if (c && Array.isArray(c.links)) { const s = new Set(); c.links.concat(c.embeds || []).forEach((l) => { const raw = String(l.link || '').split('#')[0].split('|')[0].trim(), t = raw.toLowerCase(), d = raw && n.file ? P.app.metadataCache.getFirstLinkpathDest(raw, n.path) : null; if (d && d.extension !== 'md') return; if (t && t !== n.t.toLowerCase()) s.add(t); }); return s.size; }
  return Object.keys(noteLinkGraph()[n.path] || {}).length;
}
function finishChecks(n) {
  const sum = summaryOf(n), links = outLinks(n);
  return [
    { k: 'title', label: 'The title is a claim', ok: titleIsClaim(n.t), miss: 'a title that is a claim', fix: 'Say it as a sentence you could defend: at least four words, not "Untitled" or "Idea 3".' },
    { k: 'summary', label: 'It has one summary line', ok: !!sum, miss: 'a summary line', fix: 'Add a summary property, or make the first line of the note one plain sentence under 200 characters.' },
    { k: 'links', label: 'It links to two notes or more', ok: links >= 2, miss: links === 1 ? 'one more link' : 'two links', fix: 'Link it to at least two other notes in its text (links in properties do not count). It has ' + links + ' now.' },
    { k: 'category', label: 'It has a category', ok: n.c.length > 0, miss: 'a category', fix: 'Give it a category so it shows up in the right place.' }
  ];
}
let FIN_MEMO = null;
/* One memo for the current notes: it is dropped when the notes are re-read or the search index changes size. */
function finMemo() {
  const notes = P.store.notes();
  if (!FIN_MEMO || FIN_MEMO.notes !== notes || FIN_MEMO.docs !== P.search.docs.size) FIN_MEMO = { notes, docs: P.search.docs.size, m: new Map(), cands: null, sig: '' };
  return FIN_MEMO;
}
function finishInfo(n) {
  const memo = finMemo();
  let i = memo.m.get(n.path);
  if (!i) { const checks = finishChecks(n), pass = checks.filter((c) => c.ok).length; i = { checks, pass, finished: pass === checks.length }; memo.m.set(n.path, i); }
  return i;
}
/* A note that is a log (a restaurant, a film, a book, a coffee, a trip) or carries a rating is a record, not an essay, so it is not asked to be a claim. */
function isLogLike(n) {
  const lt = new Set(); logKinds().forEach((k) => kindTypes(k).forEach((t) => lt.add(t)));
  return n.ty.some((t) => lt.has(typeNorm(t))) || noteRating(n) != null;
}
const neverType = (n) => n.ty.some((t) => fut().never[typeNorm(t)]);
/* Notes worth a checklist: your own writing, not people, daily notes, clippings, logs or things Chartroom made. */
function finishCandidates() {
  const own = [decisionsFolder(), footprintsFolder(), lettersFolder()], sig = own.join('|') + '|' + (P.settings.peopleType || '') + '|' + (P.settings.peopleFolder || '') + '|' + Object.keys(fut().never).join(',') + '|' + (P.ui.log && Array.isArray(P.ui.log.kinds) ? P.ui.log.kinds.length : 0);
  const memo = finMemo();
  if (memo.cands && memo.sig === sig) return memo.cands;
  memo.sig = sig;
  return (memo.cands = P.store.notes().filter((n) => !isOwnFile(n.path) && n.f !== 'Clippings' && n.f !== 'Daily' && !isPerson(n) && !isLogLike(n) && !neverType(n) && !own.some((f) => inFolder(n, f)) && !/^\d{4}[-.]\d{2}[-.]\d{2}/.test(n.t) && wordsOf(n) >= 30)
    .map((n) => ({ n, i: finishInfo(n) })).sort((a, b) => b.i.pass - a.i.pass || (a.n.md < b.n.md ? 1 : -1)));
}
/* Remembers, in Chartroom Hub/Finished.md, which notes have passed all four checks. A note that stops passing is forgotten again. Waits until the table has been read. */
function syncFinished(list) {
  if (!FIN_READY) return;
  const F = FIN, ids = new Set(); let changed = false;
  list.forEach((x) => { if (!x.i.finished) return; ids.add(x.n.path); if (!F[x.n.path]) { F[x.n.path] = todayKey(); changed = true; } });
  const have = new Set(P.store.notes().map((n) => n.path));
  Object.keys(F).forEach((p) => { if (have.has(p) && !ids.has(p) && list.some((x) => x.n.path === p)) { delete F[p]; changed = true; } });
  if (changed) saveFinished();
}
function finishPanel(p, n) {
  const i = finishInfo(n);
  p.append(h('h4', { text: i.finished ? 'Finished: all four checks pass' : 'Finish this note: ' + i.pass + ' of 4' }));
  i.checks.forEach((c) => p.append(h('div', { class: 'hub-fcheck' + (c.ok ? ' ok' : '') }, h('span', { class: 'mk', 'aria-hidden': 'true' }, c.ok ? ico('check') : null), h('div', { class: 'tx' }, h('b', { text: c.label }), c.ok ? null : h('div', { class: 'hub-muted hub-small', text: c.fix })))));
  p.append(h('div', { class: 'hub-muted hub-small', text: 'Chartroom only checks. Your note is never edited.' }), h('button', { class: 'hub-btn', text: 'Open note', 'data-tip': 'Open the note to fix what is missing', onclick: () => { closePop(); openNote(n); } }));
}
const FIN_HUE = { title: 'rose', summary: 'sky', links: 'teal', category: 'butter' };
function finishChip(n) {
  const i = finishInfo(n), miss = i.checks.filter((c) => !c.ok);
  return h('button', { class: 'hub-chip hub-finchip', 'data-hue': i.finished ? 'sage' : miss.length === 1 ? FIN_HUE[miss[0].k] : 'stone', 'aria-label': 'Finish this note checklist for ' + n.t, 'data-tip': i.finished ? 'All four checks pass: a claim for a title, one summary line, two links, a category. Click for the list.' : i.pass + ' of 4 checks pass' + (miss.length === 1 ? ' (the colour shows what is missing: ' + miss[0].miss + ')' : '') + '. Click to see what is missing. Chartroom only checks; your note is never edited.', text: i.finished ? 'Finished' : i.pass + ' of 4', onclick: (e) => pop(e.currentTarget, (p) => finishPanel(p, n)) });
}
function finishSection(B) {
  const list = finishCandidates(), F = fut(); syncFinished(list);
  const open = list.filter((x) => !x.i.finished && !F.skip[x.n.path]), show = open.slice(0, 3), body = h('div', { class: 'hub-finlist' });
  show.forEach(({ n, i }) => {
    const miss = i.checks.filter((c) => !c.ok);
    body.append(h('div', { class: 'hub-finrow' }, h('div', { class: 'tx' }, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: n.t, 'data-tip': 'Open the note', onclick: () => openNote(n), onkeydown: (e) => { if (e.key === 'Enter') openNote(n); } }),
      h('div', { class: 'hub-muted hub-small', text: 'Needs ' + miss.map((c) => c.miss).join(', ') })),
      h('span', { class: 'hub-findots', 'data-tip': 'Which checks pass: ' + i.checks.map((c) => (c.ok ? 'passes: ' : 'not yet: ') + c.label.toLowerCase()).join('; ') }, i.checks.map((c) => h('i', { class: c.ok ? 'on' : '', 'data-tip': c.label + (c.ok ? ': passes' : ': not yet') }))),
      finishChip(n),
      h('button', { class: 'hub-btn flat hub-finx', 'aria-label': 'Not this one: ' + n.t, 'data-tip': 'Leave this note out of the list, or never ask about notes of its type. Kept in Chartroom\'s data; the note is untouched. Undo is offered.', onclick: (e) => pop(e.currentTarget, (pp) => {
        const row = (label, small, tip, run) => h('button', { class: 'hub-mrow', 'data-tip': tip, onclick: () => { closePop(); run(); } }, h('span', { text: label }), h('small', { text: small }));
        pp.append(row('Not this note', 'leave it out', 'Leave only this note out of the list', () => { F.skip[n.path] = true; P.saveUi(); P.refresh(); toast('Left out "' + clip(n.t, 30) + '".', () => { delete F.skip[n.path]; P.saveUi(); P.refresh(); }); }));
        if (n.ty[0]) { const tn = typeNorm(n.ty[0]); pp.append(row('Never ask about ' + n.ty[0], 'every note of this type', 'Stops asking about every note whose type is ' + n.ty[0] + '. Chartroom data only.', () => { F.never[tn] = true; finMemo().cands = null; P.saveUi(); P.refresh(); toast('Chartroom will not ask about notes of type ' + n.ty[0] + '.', () => { delete F.never[tn]; finMemo().cands = null; P.saveUi(); P.refresh(); }); })); }
      }) }, 'Skip')));
  });
  if (!show.length) body.append(h('div', { class: 'hub-muted', text: list.length ? (open.length ? '' : 'Every note in view is finished or set aside. Good work.') : 'No notes of 30 words or more yet. Write one and it appears here with its four checks.' }));
  return section({ hue: 'sage', icon: 'flag', title: 'Finish this note', count: null, body: [h('div', { class: 'hub-muted hub-small hub-gap', text: 'A note counts as finished when its title is a claim, it has one summary line, two links and a category. Three that are closest to done. Logs such as restaurants and films are left out.' }), body,
    h('div', { class: 'hub-foot' }, h('span', { text: 'Chartroom only checks. It never edits your notes.' }))] });
}
