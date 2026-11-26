/* ---------- Keep writing (Home), Recent files, and the shared "not now / discard" rules ----------
   Keep writing used to pick any line ending in a question mark. It now uses explicit rules:
     Needs finishing: an unfinished status (Work-In-Progress, Incubating, Backlog, to write, draft), an open marker in the text
                      (an unticked box, TODO, TBD, "to write").
     Stubs:           short notes (under N words) that you touched in the last 30 days.
     Recent files:    the notes you opened or edited last, with when.
   Each row says why it is there. "Not now" hides it for 7 days, "Discard" hides it for good, both can be undone, and the hidden list is
   one click away. These are display rules only, so they live in Chartroom's data (P.ui.d1); no note is changed.
   P.ui.d1 = { keep: { tab, stubWords, snooze: {path: 'YYYY-MM-DD'}, never: {path: true} }, opened: {path: ms}, views: [...], kinds: {...}, pick: {}, q: {...}, quote: {...} } */
function d1InitData() {
  const U = P.ui, d = U.d1 = Object.assign({ keep: {}, opened: {}, views: [], kinds: {}, pick: {}, q: {}, quote: {} }, U.d1 && typeof U.d1 === 'object' && !Array.isArray(U.d1) ? U.d1 : {});
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  d.keep = Object.assign({ tab: 'finish', stubWords: 60, snooze: {}, never: {} }, isObj(d.keep) ? d.keep : {});
  if (!isObj(d.keep.snooze)) d.keep.snooze = {}; if (!isObj(d.keep.never)) d.keep.never = {};
  d.keep.stubWords = clampN(d.keep.stubWords, 10, 300, 60);
  if (!isObj(d.opened)) d.opened = {};
  if (!Array.isArray(d.views)) d.views = [];
  if (!isObj(d.kinds)) d.kinds = {};
  if (!Array.isArray(d.kinds.hide)) d.kinds.hide = []; if (!Array.isArray(d.kinds.extra)) d.kinds.extra = [];
  if (!isObj(d.pick)) d.pick = {}; if (!isObj(d.q)) d.q = {}; if (!isObj(d.quote)) d.quote = {};
}
const d1 = () => P.ui.d1;
let D1_SAVE_T = null;
/* A note you open is remembered with the time, so Recent files can say when. Only the newest 300 are kept. */
function d1NoteOpened(f) {
  if (!f || f.extension !== 'md' || !P.ui || !P.ui.d1) return;
  const o = d1().opened; o[f.path] = Date.now();
  const ks = Object.keys(o); if (ks.length > 340) ks.sort((a, b) => o[a] - o[b]).slice(0, ks.length - 300).forEach((k) => { delete o[k]; });
  if (!D1_SAVE_T) D1_SAVE_T = window.setTimeout(() => { D1_SAVE_T = null; P.saveUi(); }, 4000);
}
/* A note about work: in the work folder, tagged work, with a work type, or for an organisation named like the work folder's employer. */
function d1IsWork(n) {
  const wk = (P.settings.workFolder || '').trim();
  return !!(inFolder(n, wk) || (n.tg || []).indexOf('work') >= 0 || (n.wt && n.wt.length) || (n.c || []).some((c) => /^work$/i.test(c)));
}
/* Categories whose notes are mostly work, so they are never offered for writing. */
function d1WorkCategories() {
  const m = {}, w = {}; P.store.notes().forEach((n) => { const k = n.pc; if (!k) return; m[k] = (m[k] || 0) + 1; if (d1IsWork(n)) w[k] = (w[k] || 0) + 1; });
  return Object.keys(m).filter((k) => /^work/i.test(k) || ((w[k] || 0) / m[k] >= 0.6 && m[k] >= 3));
}
const D1_SKIP_FOLDER = /^(Clippings|References|Daily|Templates|Attachments|Categories)$/;
const D1_OPEN_STATUS = /^(to write|to-write|draft|drafting|wip|work-in-progress|in progress|in-progress|incubating|backlog)$/i;
const D1_TASKLIKE = /^(task|wishlist|goal|habit|dailynote|daily note|itinerary)$/;
function d1Eligible(n) {
  if (isOwnFile(n.path) || D1_SKIP_FOLDER.test(n.f || '') || isDoneStatus(n.s) || n.s === STATUS_ORDER[0] || /^inbox$/i.test(n.s || '')) return false;
  if (n.ty.some((t) => D1_TASKLIKE.test(typeNorm(t)))) return false;
  return true;
}
/* The first open marker in the text: an unticked box, TODO, TBD, FIXME or "to write". Code blocks are skipped. */
function d1OpenMarker(text) {
  let fence = false; const L = String(text || '').split('\n');
  for (let i = 0; i < L.length; i++) {
    const t = L[i].trim(); if (/^(```|~~~)/.test(t)) { fence = !fence; continue; } if (fence || !t) continue;
    if (/^[-*]\s+\[ \]\s+\S/.test(t)) return { line: i, text: t.replace(/^[-*]\s+\[ \]\s+/, '') };
    if (/\b(TODO|TBD|FIXME)\b/.test(t) || /\bto write\b/i.test(t) || /\b(write more|needs? (?:a )?(?:conclusion|ending|expanding))\b/i.test(t)) return { line: i, text: t.replace(/^[-*>#\s]+/, '') };
  }
  return null;
}
function d1Ago(ms) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 2) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 60 * 24) return Math.round(m / 60) + ' h ago';
  return rel(key(new Date(ms)));
}
function d1Hidden(path) {
  const K = d1().keep; if (K.never[path]) return 'never';
  const s = K.snooze[path]; if (s && s > todayKey()) return 'snoozed';
  return '';
}
const d1Mtime = (n) => (n.file && n.file.stat ? n.file.stat.mtime : 0);
/* Needs finishing: status, marker. */
function d1FinishList() {
  const out = [], t = todayKey();
  P.store.notes().forEach((n) => {
    if (!d1Eligible(n) || d1Hidden(n.path)) return;
    const d = P.search.docs.get(n.path), text = d ? d.text : '', age = Math.max(0, dayDiff(t, n.md || t)), recent = Math.max(0, 20 - Math.min(20, age / 3));
    const why = []; let w = 0, at = null;
    if (n.s && D1_OPEN_STATUS.test(n.s)) { why.push('Status is ' + n.s); w += 40; }
    const mk = text ? d1OpenMarker(text) : null; if (mk && age <= 120) { why.push('Open marker: "' + clip(mk.text, 50) + '"'); w += 30; at = mk.line; }
    if (!why.length) return;
    out.push({ n, why, line: at, score: w + recent });
  });
  return out.sort((a, b) => b.score - a.score);
}
function d1StubList() {
  const out = [], t = todayKey(), N = d1().keep.stubWords;
  P.store.notes().forEach((n) => {
    if (!d1Eligible(n) || d1Hidden(n.path)) return;
    const d = P.search.docs.get(n.path); if (!d) return;
    const w = countWords(d.text), age = dayDiff(t, n.md || t);
    if (w < 5 || w >= N || age > 30) return;
    out.push({ n, why: [w + ' words, under your ' + N + ' word line', 'Edited ' + rel(n.md)], score: -age, w });
  });
  return out.sort((a, b) => b.score - a.score);
}
function d1RecentList() {
  const O = d1().opened, out = [];
  P.store.notes().forEach((n) => {
    if (isOwnFile(n.path) || d1Hidden(n.path)) return;
    const op = O[n.path] || 0, mt = d1Mtime(n), tm = Math.max(op, mt); if (!tm) return;
    out.push({ n, op, mt, tm });
  });
  return out.sort((a, b) => b.tm - a.tm);
}
/* Not now and Discard, both with Undo. */
function d1Snooze(n, days) {
  const K = d1().keep, until = addDays(todayKey(), days), old = K.snooze[n.path];
  K.snooze[n.path] = until; P.saveUi(); P.refresh();
  toast('"' + clip(n.t, 30) + '" will not come up for ' + days + ' days', () => { if (old) K.snooze[n.path] = old; else delete K.snooze[n.path]; P.saveUi(); P.refresh(); });
}
function d1Discard(n) {
  const K = d1().keep; K.never[n.path] = true; P.saveUi(); P.refresh();
  toast('"' + clip(n.t, 30) + '" will not be suggested again. The note is untouched.', () => { delete K.never[n.path]; P.saveUi(); P.refresh(); });
}
function d1Restore(path) { const K = d1().keep; delete K.never[path]; delete K.snooze[path]; P.saveUi(); P.refresh(); }
function d1HiddenPop(btn) {
  pop(btn, (p, again) => {
    const K = d1().keep, ps = Object.keys(K.never).concat(Object.keys(K.snooze).filter((x) => K.snooze[x] > todayKey() && !K.never[x]));
    p.append(h('h4', { text: 'Hidden from Keep writing' }));
    if (!ps.length) p.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing is hidden.' }));
    ps.slice(0, 30).forEach((x) => p.append(h('div', { class: 'hub-d1-hid' }, h('span', { class: 'ell', text: x.replace(/\.md$/, '').replace(/^.*\//, '') }), h('span', { class: 'hub-faint hub-small', text: K.never[x] ? 'discarded' : 'until ' + K.snooze[x] }),
      h('button', { class: 'hub-btn flat', text: 'Bring back', onclick: () => { delete K.never[x]; delete K.snooze[x]; P.saveUi(); P.refresh(); again(); } }))));
  });
}
function d1KeepRow(it, tab) {
  const n = it.n, hint = it.why ? it.why.join(' · ') : '';
  const stop = tab === 'finish' && it.line == null ? stoppedAt(n) : '';
  const main = tab === 'stubs' ? h('button', { class: 'hub-btn pri', text: 'Expand', 'data-tip': 'Open the note with the cursor at the end', onclick: () => openAtEnd(n) })
    : h('button', { class: 'hub-btn pri', text: tab === 'recent' ? 'Open' : 'Continue', 'data-tip': tab === 'recent' ? 'Open the note' : it.line != null ? 'Open the note at the open marker' : 'Open the note with the cursor at the end', onclick: () => {
      if (tab === 'recent') { openNote(n); return; }
      if (it.line != null) { const cache = P.app.metadataCache.getFileCache(n.file) || {}, fm = cache.frontmatterPosition ? cache.frontmatterPosition.end.line + 1 : 0; openAtEnd(n, fm + it.line); } else openAtEnd(n);
    } });
  const sub = tab === 'recent' ? (it.op ? 'Opened ' + d1Ago(it.op) + (it.mt && it.mt > it.op + 60000 ? ' · edited ' + d1Ago(it.mt) : '') : 'Edited ' + d1Ago(it.mt))
    : tab === 'finish' ? (it.line != null ? '' : stop ? 'Stopped at: ' + stop : '') : it.w + ' words';
  return h('li', { class: 'two hub-d1-keeprow' }, h('span', { class: 'tx wrap' }, cell(n, 't'), sub ? h('div', { class: 'hub-muted hub-small ell', text: sub }) : null,
    hint ? h('div', { class: 'hub-d1-why', 'data-tip': 'Why this one: the rule that picked it. Not now hides it for a week, Discard hides it for good. Your note is never changed.' }, ico('bulb'), h('span', { text: hint })) : null),
    n.pc ? chip(n.pc, hueCat(n.pc)) : null,
    h('span', { class: 'acts' }, main, h('button', { class: 'hub-btn', text: 'Not now', 'data-tip': 'Hide this note from Keep writing for 7 days', onclick: () => d1Snooze(n, 7) }),
      h('button', { class: 'hub-btn flat', text: 'Discard', 'data-tip': 'Never suggest this note here again. Undo is offered. The note itself is not changed.', onclick: () => d1Discard(n) })));
}
function d1KeepSection(B) {
  const K = d1().keep; if (K.tab === 'pickup') K.tab = 'recent'; if (K.tab === 'questions' || ['finish', 'stubs', 'recent'].indexOf(K.tab) < 0) K.tab = 'finish';
  const tab = K.tab, rows = h('ul', { class: 'hub-rows' });
  const list = tab === 'finish' ? d1FinishList() : tab === 'stubs' ? d1StubList() : d1RecentList(), items = list.slice(0, 5);
  items.forEach((it) => rows.append(d1KeepRow(it, tab)));
  const empty = { finish: 'Nothing is marked unfinished. Give a note a status like Work-In-Progress, or leave a TODO or an unticked box in it, and it shows up here.', stubs: 'No short notes touched in the last 30 days.', recent: 'No notes opened yet.' };
  if (!items.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: empty[tab] })));
  const foot = { finish: 'Unfinished status or an open marker', stubs: 'Short notes you touched lately, under ' + K.stubWords + ' words', recent: 'Notes you opened or edited last' }[tab];
  const first = items[0] && tab !== 'recent' ? items[0].n : null, hidden = Object.keys(K.never).length + Object.keys(K.snooze).filter((x) => K.snooze[x] > todayKey()).length;
  const hid = hidden ? h('button', { class: 'hub-btn flat', text: hidden + ' hidden', 'data-tip': 'Notes you chose Not now or Discard for. Bring any back', onclick: (e) => d1HiddenPop(e.currentTarget) }) : null;
  return section({ hue: 'butter', icon: 'pen', title: 'Keep writing', tour: 'continue', count: list.length ? list.length + ' to look at' : null,
    body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: foot }), first ? h('button', { class: 'hub-btn', onclick: () => focusStartNote(first, 10) }, ico('play'), 'Write 10 minutes') : null, hid, tab === 'finish' ? aiButton('ideas', first, 'Ideas') : null)],
    ctl: seg([{ v: 'finish', l: 'Needs finishing' }, { v: 'stubs', l: 'Stubs' }, { v: 'recent', l: 'Recent files' }], tab, (v) => { K.tab = v; P.saveUi(); P.refresh(); }) });
}
