/* ---------- People: who you spend time with, and who is waiting ----------
   A person is a note whose type (or category) matches the People type setting, or a note in the People folder. Routines (a haircut, the
   dentist) are notes with a cadence property, or items that live only in Chartroom's data.
   Everything Chartroom adds is kept in its own data (P.ui.people): how often, when you last met, snooze, skip, ask-about lines. Your notes
   are only read: the optional properties cadence, last, birthday are used as defaults, and nothing here ever writes to them. */
function initPeopleData() {
  const U = P.ui, d = U.people = Object.assign({ rec: {}, custom: [], stepSnz: {} }, U.people);
  if (!d.rec || typeof d.rec !== 'object' || Array.isArray(d.rec)) d.rec = {};
  Object.keys(d.rec).forEach((k) => { const r = d.rec[k]; if (!r || typeof r !== 'object' || Array.isArray(r)) delete d.rec[k]; });
  if (!Array.isArray(d.custom)) d.custom = [];
  d.custom = d.custom.filter((c) => c && typeof c.id === 'string' && typeof c.title === 'string');
  if (!d.stepSnz || typeof d.stepSnz !== 'object' || Array.isArray(d.stepSnz)) d.stepSnz = {};
  Object.keys(d.stepSnz).forEach((k) => { if (!(d.stepSnz[k] > todayKey())) delete d.stepSnz[k]; }); /* a snooze or Not today whose day has passed does nothing, so it is dropped */
  U.brag = Object.assign({ per: 'q', exc: {}, imp: {} }, U.brag);
  if (!U.brag.exc || typeof U.brag.exc !== 'object') U.brag.exc = {};
  if (!U.brag.imp || typeof U.brag.imp !== 'object') U.brag.imp = {};
  if (U.calView !== 'months') U.calView = 'cal';
}
let PPL_REV = 0, PPL_CACHE = null;
const pplTouch = () => { PPL_REV++; PPL_CACHE = null; };
/* The first character of a name for an avatar: a whole emoji, never half of one. */
const initialOf = (t) => (Array.from(String(t || '').trim())[0] || '?').toUpperCase();
const daysWord = (n) => n + (n === 1 ? ' day' : ' days');
/* How long ago, in the gentlest honest words: days up to two months, then months, then years. */
function sinceWord(n) { return n < 61 ? daysWord(n) : n < 365 ? 'about ' + Math.round(n / 30.4) + ' months' : n < 700 ? 'over a year' : 'about ' + Math.round(n / 365) + ' years'; }
/* The line under a name or in a step: "due 8 days ago", or for someone you have not met in a long while, no countdown at all. */
const lateWord = (s) => (s.quiet ? 'it\'s been a while' : 'due ' + daysWord(-s.d) + ' ago');
const shortDate = (k) => D(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
/* A real calendar date at the start of a value, or ''. */
function okDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s == null ? '' : s));
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
/* The first value of the first property of a note that matches one of these names, ignoring case. */
function propOf(n, names) {
  const ks = Object.keys((n && n.x) || {});
  for (const nm of names) { const k = ks.find((x) => x.toLowerCase() === nm); if (k && n.x[k][0]) return n.x[k][0]; }
  return '';
}
const LAST_PROPS = ['last', 'last contact', 'last met', 'last-contact', 'last_contact', 'lastcontact', 'last done', 'last-done', 'last_done'];
/* Which property plays a role on a person note: the one chosen on the Vault system page (P.ui.people.props), otherwise the built-in names. Reading only. */
const PEOPLE_ROLES = { cadence: ['cadence'], last: LAST_PROPS, birthday: ['birthday', 'birthdate', 'bday', 'born'] };
const peopleSet = () => { const d = (P.ui && P.ui.people) || {}; return d.props && typeof d.props === 'object' && !Array.isArray(d.props) ? d.props : {}; };
const peopleNames = (role) => { const v = String(peopleSet()[role] || '').trim().toLowerCase(); return v ? [v] : PEOPLE_ROLES[role]; };
const peopleRole = (role) => { const v = String(peopleSet()[role] || '').trim(); return v || PEOPLE_ROLES[role][0]; };
function peopleTypes() {
  const t = csv(P.settings.peopleType || 'Person').map((x) => x.toLowerCase());
  if (!t.length) t.push('person');
  if (t.indexOf('person') >= 0 && t.indexOf('people') < 0) t.push('people');
  if (t.indexOf('people') >= 0 && t.indexOf('person') < 0) t.push('person');
  return t;
}
function isPerson(n) {
  const fo = (P.settings.peopleFolder || '').trim(), ts = peopleTypes();
  if (fo && inFolder(n, fo)) return true;
  return n.ty.concat(n.c).some((x) => ts.indexOf(String(x).toLowerCase()) >= 0);
}
/* Names that a note is "with": every property value, plus the notes it links to. Used by Everything with X and the type pills. */
function withNames(n, graph) { /* v8 P: graph can be passed in so a loop over every note builds the link graph once, not once per note */
  const out = new Set();
  const put = (v) => { out.add(v); if (v.indexOf('/') > 0) out.add(v.replace(/^.*\//, '')); }; /* [[People/Priya]] is Priya as well */
  n.pe.concat(n.tp, n.org).forEach(put);
  Object.keys(n.x).forEach((k) => n.x[k].forEach(put));
  const rl = (graph || noteLinkGraph())[n.path] || {};
  Object.keys(rl).forEach((pth) => out.add(pth.replace(/^.*\//, '').replace(/\.md$/, '')));
  return Array.from(out);
}

/* ----- the state of every person and routine ----- */
function stateOf(it) {
  const r = P.ui.people.rec[it.id] || {}, td = todayKey(), n = it.n;
  const okCad = (v) => { const c = Math.round(Number(v)); return c >= 1 && c <= 3650 ? c : 0; }, cp = okCad(parseInt(n ? propOf(n, peopleNames('cadence')) : '', 10)), cad = okCad(r.cad) || cp || okCad(it.cad) || 30; /* a number of days from 1 to 3650, whatever the data holds */
  const lp = n ? okDate(propOf(n, peopleNames('last'))) : '', lr = okDate(r.last), l0 = okDate(it.last0), last = [lp, lr, l0].filter(Boolean).sort().pop() || ''; /* last0: a habit's newest log line in the Habits note */
  const sd = okDate(it.start), startsIn = sd && sd > td ? dayDiff(sd, td) : 0; /* w6: a routine can start on a later day */
  let due = last ? addDays(last, cad) : '';
  if (sd) due = last ? (due < sd ? sd : due) : addDays(sd, cad); /* never done: the gap counts from the start day. Done before it started: not due before it */
  if (due && okDate(r.skipTo) && r.skipTo > due) due = r.skipTo;
  const d = due ? dayDiff(due, td) : null, since = last ? Math.max(0, dayDiff(td, last)) : null;
  const total = last && due ? Math.max(1, dayDiff(due, last)) : cad;
  const quiet = d !== null && d < 0 && -d >= 2 * cad; /* two full cycles past due: it has been a while, which is not the same as being late */
  return Object.assign({}, it, {
    cad, last, due, d, since, start: sd || '', startsIn, over: d !== null && d < 0, quiet, pct: since === null ? 0 : Math.min(1, since / total),
    hue: d === null || quiet ? 'stone' : d < 0 ? 'rose' : d <= 7 ? 'butter' : 'sage', snooze: okDate(r.snooze), snoozed: okDate(r.snooze) > td, paused: !!r.paused,
    hidden: okDate(r.snooze) > td || !!r.paused, ask: Array.isArray(r.ask) ? r.ask.filter((x) => typeof x === 'string' && x) : [], hasRec: !!P.ui.people.rec[it.id]
  });
}
/* Everyone and everything with a rhythm, recomputed only when notes, data or the day change. */
function peopleStates() {
  const notes = P.store.notes(), td = todayKey();
  if (PPL_CACHE && PPL_CACHE.notes === notes && PPL_CACHE.td === td && PPL_CACHE.settings === (P.settings.peopleType || '') + '|' + (P.settings.peopleFolder || '')) return PPL_CACHE.list;
  const list = [], excl = [];
  notes.forEach((n) => {
    if (isPerson(n)) { const st = stateOf({ kind: 'person', id: n.path, title: n.t, n }), ex = a1Excluded(n); if (ex) { st.excl = ex; excl.push(st); } else list.push(st); } /* left-out people are kept apart: see 52-a1-people.js */
    else if (propOf(n, peopleNames('cadence'))) list.push(stateOf({ kind: 'routine', id: n.path, title: n.t, n }));
  });
  P.ui.people.custom.forEach((c) => list.push(stateOf({ kind: 'routine', id: c.id, title: c.title, n: null, cad: c.cad }))); /* older routines, until they are moved into the Habits note */
  a1Routines().forEach((x) => list.push(stateOf({ kind: 'routine', id: 'h:' + x.key, title: x.name, n: null, cad: x.every, last0: x.last, habit: x.key, rk: x.kind, start: x.start })));
  PPL_CACHE = { notes, td, settings: (P.settings.peopleType || '') + '|' + (P.settings.peopleFolder || ''), list, excl };
  return list;
}
const byDue = (a, b) => (a.d === null ? 9e5 : a.d) - (b.d === null ? 9e5 : b.d) || a.title.localeCompare(b.title);
const peopleList = () => peopleStates().filter((s) => s.kind === 'person');
const routineList = () => peopleStates().filter((s) => s.kind === 'routine');
const reachWeekStart = () => isoWeekStart();
function reachCount() { const wk = reachWeekStart(); return peopleList().filter((s) => s.last && s.last >= wk && s.last <= todayKey()).length; }
/* The Reach out ring appears once you have caught up with someone through Chartroom, so it is not a number of zero on day one. */
const reachUsed = () => Object.keys(P.ui.people.rec).some((k) => P.ui.people.rec[k] && P.ui.people.rec[k].last);
function reachItem() {
  const goal = Math.max(1, Math.round(Number(P.settings.reachGoal)) || 3), val = reachCount();
  return { k: 'p', label: 'Reach out', icon: 'users', hue: 'teal', val, goal, unit: 'people this week', pct: Math.min(1, val / goal), streak: 0, go: 'people',
    tip: 'People you caught up with this week (it starts again each Monday), against your goal of ' + goal + '. It appears once you have pressed Caught up. Press Caught up on the People page or on Home to add one. Click to open People.' };
}

/* ----- changes: plugin data only, each with an Undo ----- */
function recEdit(id, fn, msg) {
  const R = P.ui.people.rec, before = R[id] ? JSON.parse(JSON.stringify(R[id])) : null, rec = R[id] || (R[id] = {});
  fn(rec);
  Object.keys(rec).forEach((k) => { if (rec[k] === undefined || rec[k] === '' || rec[k] === false || (Array.isArray(rec[k]) && !rec[k].length)) delete rec[k]; });
  if (!Object.keys(rec).length) delete R[id];
  pplTouch(); P.saveUi(); P.refresh();
  if (msg) toast(msg, () => { if (before) R[id] = before; else delete R[id]; pplTouch(); P.saveUi(); P.refresh(); });
}
function catchUp(s) {
  if (s.habit) { a1LogHabit(s.title, todayKey(), '', s); return; } /* a habit or routine in the Habits note: the done day is a new line there */
  recEdit(s.id, (r) => { r.last = todayKey(); delete r.skipTo; delete r.snooze; }, s.kind === 'person' ? 'Caught up with ' + s.title + '. Next in ' + daysWord(s.cad) + '.' : s.title + ' done. Next in ' + daysWord(s.cad) + '.');
}
/* Sets the date you last met, without recording a catch-up. It is a fact about the past, so it never says "Caught up". */
function setLastMet(s, date) {
  const d = okDate(date);
  if (!d || d > todayKey()) { toast('Pick a day that is today or earlier'); return; }
  if (s.habit) { a1LogHabit(s.title, d, '', s); return; }
  recEdit(s.id, (r) => { r.last = d; delete r.skipTo; delete r.snooze; }, (s.kind === 'routine' ? 'Last done for ' : 'Last met with ') + s.title + ' is now ' + shortDate(d) + '. Next in ' + daysWord(s.cad) + ' after that.');
}
class LastMetModal extends Modal {
  constructor(app, s) { super(app); this.s = s; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, s = this.s; el.empty(); el.addClass('hub-peek');
    const dt = h('input', { type: 'date', class: 'hub-askin hub-datein', max: todayKey(), value: todayKey(), 'aria-label': 'When did you last meet ' + s.title, 'data-tip': 'The day you last met or spoke. A day in the past, or today.' });
    const go = () => { const v = okDate(dt.value); if (!v) { toast('Pick a day'); return; } this.close(); setLastMet(s, v); };
    add(el, [h('h2', { text: s.kind === 'routine' ? 'When was ' + s.title + ' last done?' : 'When did you last see ' + s.title + '?' }), h('div', { class: 'hub-muted hub-small', text: (s.habit ? 'A rough day is fine. This adds one line to your Habits note.' : 'A rough day is fine. This only starts the clock in Chartroom\'s data. It is not counted as a catch-up and no note changes.') }),
      h('label', { class: 'hub-fld2' }, h('span', { text: s.kind === 'routine' ? 'Last done' : 'Last met' }), dt),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Set last met', 'data-tip': 'Saves the date in Chartroom\'s data. Undo is offered.', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', 'data-tip': 'Close without saving', onclick: () => this.close() }))]);
    window.setTimeout(() => dt.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
const askLastMet = (s) => new LastMetModal(P.app, s).open();
/* Restarts the rhythm from today without pretending you met: the next reminder is one full cycle away. Last met is unchanged. */
function startFresh(s) {
  const t = addDays(todayKey(), s.cad);
  recEdit(s.id, (r) => { r.skipTo = t; delete r.snooze; }, 'Fresh start for ' + s.title + '. Next reminder ' + shortDate(t) + '. Last met is unchanged.');
}
const snoozeDate = (days) => addDays(todayKey(), days);
function snoozeFor(s, days) {
  if (s.stepOnly) { stepSnooze(s.id, snoozeDate(days), 'Snoozed until ' + shortDate(snoozeDate(days)) + '.'); return; }
  recEdit(s.id, (r) => { r.snooze = snoozeDate(days); }, s.title + ' is back on ' + shortDate(snoozeDate(days)) + '.');
}
function stepSnooze(id, date, msg) {
  const M = P.ui.people.stepSnz, had = M[id];
  M[id] = date; P.saveUi(); P.refresh();
  toast(msg, () => { if (had) M[id] = had; else delete M[id]; P.saveUi(); P.refresh(); });
}
/* The next reminder moves one cycle later, counted from the original due date. Last met never changes. */
function skipTarget(s) {
  const td = todayKey();
  if (!s.last || !s.due) return addDays(td, s.cad);
  let t = s.due;
  do { t = addDays(t, s.cad); } while (t <= td);
  return t;
}
function skipThis(s) {
  const t = skipTarget(s);
  if (!s.last) recEdit(s.id, (r) => { r.snooze = t; }, 'Skipped ' + s.title + ' this time. Back on ' + shortDate(t) + '.');
  else recEdit(s.id, (r) => { r.skipTo = t; delete r.snooze; }, 'Skipped ' + s.title + ' this time. Next reminder ' + shortDate(t) + '. Last met is unchanged.');
}
function changeCadence(s) {
  new AskModal(P.app, { title: 'How often for ' + s.title + '?', placeholder: 'Every how many days, for example 30', value: String(s.cad), cta: 'Save', onSubmit: (v) => {
    const n = Math.round(Number(v));
    if (!(n >= 1 && n <= 3650)) { toast('Type a number of days between 1 and 3650'); return; }
    recEdit(s.id, (r) => { r.cad = n; delete r.skipTo; }, s.title + ' is now every ' + daysWord(n) + '.');
  } }).open();
}
const stopReminding = (s) => recEdit(s.id, (r) => { r.paused = true; }, 'Reminders for ' + s.title + ' are off. Turn them on from the Snoozed filter on People.');
const turnOn = (s) => recEdit(s.id, (r) => { delete r.paused; delete r.snooze; }, s.title + ' is back in your list.');
const bringBack = (s) => recEdit(s.id, (r) => { delete r.snooze; }, s.title + ' is back in your list.');
function removeCustom(s) {
  const P_ = P.ui.people, i = P_.custom.findIndex((c) => c.id === s.id); if (i < 0) return;
  const gone = P_.custom[i], rec = P_.rec[s.id] ? JSON.parse(JSON.stringify(P_.rec[s.id])) : null;
  P_.custom.splice(i, 1); delete P_.rec[s.id]; pplTouch(); P.saveUi(); P.refresh();
  toast('Removed ' + s.title, () => { P_.custom.splice(Math.min(i, P_.custom.length), 0, gone); if (rec) P_.rec[s.id] = rec; pplTouch(); P.saveUi(); P.refresh(); });
}
/* The Snooze menu: used on People, Home and Needs you today. target is a person or routine state, or { id, title, stepOnly: true } for a step. */
function snoozeMenu(target, o) {
  o = o || {};
  const rows = [['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['In a month', 30]], isRec = !target.stepOnly;
  return h('button', { class: 'hub-btn hub-snz' + (o.compact ? ' flat' : ''), 'aria-label': 'Snooze ' + target.title, 'data-tip': isRec ? 'Not now. Snooze brings it back on a date. Skip this time keeps your rhythm and asks again after one more full cycle. Stop reminding me switches the reminders off. None of them changes the date you last met, and no note changes.' : 'Not now. Hides this step until the day you pick.', onclick: (e) => pop(e.currentTarget, (p) => {
    const row = (label, small, tip, run) => h('button', { class: 'hub-mrow', 'data-tip': tip, onclick: () => { closePop(); run(); } }, h('span', { text: label }), h('small', { text: small }));
    (o.extra || []).forEach((x) => p.append(row(x[0], x[1], x[2], x[3])));
    if (o.extra && o.extra.length) p.append(h('hr', { class: 'hub-mhr' }));
    rows.forEach(([l, d]) => p.append(row(l, shortDate(snoozeDate(d)), 'Hide this until ' + shortDate(snoozeDate(d)), () => snoozeFor(target, d))));
    if (isRec) {
      p.append(h('hr', { class: 'hub-mhr' }));
      if (target.quiet) p.append(row('Start fresh', 'next ' + shortDate(addDays(todayKey(), target.cad)), 'Starts the rhythm again from today, one full cycle away, without saying you met. Last met does not change.', () => startFresh(target)));
      p.append(row(target.kind === 'routine' ? 'Set last done…' : 'Set last met…', target.last ? 'now ' + shortDate(target.last) : 'no date yet', 'Pick the day you last met, if you remember it. It starts the clock without counting as a catch-up.', () => askLastMet(target)),
        row('Skip this time', 'next ' + shortDate(skipTarget(target)), 'Moves the next reminder one cycle later and keeps your rhythm. Last met never changes.', () => skipThis(target)),
        row(target.habit ? 'Rename or change cadence…' : 'Change cadence…', 'every ' + target.cad + 'd', target.habit ? 'Change the name or how often. It edits the line in your Habits note' : 'Choose how often, in days', () => (target.habit ? a1EditHabit(target.habit) : changeCadence(target))),
        row('Stop reminding me', 'until I turn it on', 'Switches the reminders for this one off until you turn them on again from the Snoozed filter', () => stopReminding(target)));
      if (target.kind === 'person' && target.n) p.append(row('Never remind me', 'a rule, not a snooze', 'Leaves this person out for good, and writes a rule you can see and remove under Who is left out, at the foot of People. Unlike Snooze it never comes back by itself. No note changes.', () => a1NeverPerson(target)));
      if (typeof target.id === 'string' && target.id.indexOf('r:') === 0) p.append(row('Remove this routine', 'Undo is offered', 'Takes this routine out of Chartroom. Undo is offered straight away. No note is touched.', () => removeCustom(target)));
    }
  }) }, o.compact ? ico('clock') : 'Snooze', o.compact ? null : ico('down'));
}

/* ----- parts of a card ----- */
function personRing(s, size) {
  const w = h('span', { class: 'hub-rgw hub-pring', 'data-hue': s.hue }, progressRing(s.pct, size), h('span', { class: 'av', text: initialOf(s.title) }));
  w.querySelector('svg').setAttribute('data-tip', 'The ring fills as the time since you last met nears your every-' + s.cad + '-day rhythm. It turns rose once the reminder is due, and goes calm grey when it has been a long while.');
  return w;
}
function dueChip(s, late) {
  if (s.startsIn > 0) return w6StartChip(s.start, s.startsIn);
  if (s.d === null) return h('button', { class: 'hub-chip hub-setlast', 'data-hue': 'stone', 'aria-label': 'Set last met for ' + s.title, 'data-tip': 'No date yet, so nothing is overdue. Pick the day you last met, if you remember it. This does not count as a catch-up.', text: s.kind === 'routine' ? 'Set last done…' : 'Set last met…', onclick: () => askLastMet(s) });
  if (s.quiet) return h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'It was due ' + daysWord(-s.d) + ' ago. That is a long time, so there is no countdown. Snooze, then Start fresh, restarts the rhythm without saying you met.', text: 'it\'s been a while' });
  if (s.d < 0) return h('span', { class: 'hub-chip', 'data-hue': 'rose', 'data-tip': 'The next reminder was due on ' + shortDate(s.due) + '. Caught up resets it.', text: 'due ' + daysWord(-s.d) + ' ago' });
  return h('span', { class: 'hub-chip', 'data-hue': s.d <= 7 ? 'butter' : 'sage', 'data-tip': 'Next reminder ' + shortDate(s.due), text: s.d === 0 ? 'due today' : 'due in ' + daysWord(s.d) });
}
const openItem = (s) => { if (s.n) openNote(s.n); };
function nameEl(s, cls) { return s.n ? h('a', { class: 'hub-wl ' + (cls || ''), role: 'link', tabindex: '0', text: s.title, 'data-nv': '1', 'data-tip': s.kind === 'person' ? 'Click for their person view, double click to open the note' : 'Open the note', onclick: () => (s.kind === 'person' ? twiceOpen(s.n, () => v8pFocus(s)) : openItem(s)), onkeydown: (e) => { if (e.key === 'Enter') openItem(s); } }) : h('span', { class: cls || '', text: s.title }); } /* v8 P: one click = person view, two = the note */
const doneBtn = (s, label, o) => h('button', { class: 'hub-btn' + (o && o.pri ? ' pri' : ''), 'aria-label': label + ': ' + s.title, 'data-tip': s.kind === 'person' ? 'Sets last met to today in Chartroom\'s data. Your note is not changed. Undo is offered.' : (s.habit ? 'Adds today to your Habits note as one new line. Undo is offered.' : 'Sets last done to today in Chartroom\'s data. Your note is not changed. Undo is offered.'), onclick: () => catchUp(s) }, ico('check'), o && o.text ? label : null);

/* ----- who is "with" a person: counts by type ----- */
let REL_CACHE = null;
function relatedIndex() {
  const notes = P.store.notes();
  if (REL_CACHE && REL_CACHE.notes === notes) return REL_CACHE.idx;
  const idx = Object.create(null), graph = noteLinkGraph();
  notes.forEach((n) => { if (isPerson(n)) return; new Set(withNames(n, graph).map((nm) => nm.toLowerCase())).forEach((lo) => { (idx[lo] = idx[lo] || []).push(n); }); }); /* a note counts once for a name, however it is spelled */
  REL_CACHE = { notes, idx };
  return idx;
}
function typeCounts(s) {
  const m = {};
  (relatedIndex()[s.title.toLowerCase()] || []).filter((n, i, a) => a.indexOf(n) === i).forEach((n) => { const t = n.ty[0] || n.pc || 'note'; m[t] = (m[t] || 0) + 1; });
  return Object.keys(m).map((t) => [t, m[t]]).sort((a, b) => b[1] - a[1]).slice(0, 5);
}
const relatedTotal = (s) => (relatedIndex()[s.title.toLowerCase()] || []).length;
function openEverything(B, name) {
  const st = lensState('everything');
  st.f = { with: [name] }; st.extra = (st.extra || []).filter((k) => k !== 'with').concat(['with']); st.q = '';
  P.ui.lensKey = 'everything'; P.saveUi(); B.go('lenses');
}

/* ----- birthdays ----- */
function birthdayOf(s) {
  const raw = s.n ? propOf(s.n, peopleNames('birthday')) : '', m = /^(?:\d{4}|-)?-?(\d{2})-(\d{2})/.exec(String(raw));
  if (!m) return null;
  const td = D(todayKey()), mo = +m[1] - 1, dy = +m[2];
  if (mo < 0 || mo > 11 || dy < 1 || dy > 31) return null;
  let nx = new Date(td.getFullYear(), mo, dy);
  if (nx < td) nx = new Date(td.getFullYear() + 1, mo, dy);
  return { s, date: key(nx), in: dayDiff(key(nx), todayKey()) };
}
const upcomingBirthdays = () => peopleList().map(birthdayOf).filter(Boolean).sort((a, b) => a.in - b.in);

/* ----- next_meet: a date you plan to meet, a plain property on the person's note ----- */
function meetPlanned(s) { const w = s.n && s.n.x && s.n.x.next_meet ? f1When(s.n.x.next_meet[0]) : null; return w ? { day: w.day, past: w.day < todayKey() } : null; }
class MeetModal extends Modal {
  constructor(app, s) { super(app); this.s = s; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, s = this.s, cur = meetPlanned(s); el.empty(); el.addClass('hub-peek');
    const date = h('input', { type: 'date', class: 'hub-askin', value: cur ? cur.day : addDays(todayKey(), 7), 'aria-label': 'Planned meeting date' });
    const save = (clear) => guardedSave('nextmeet:' + s.id, async () => {
      if (!clear && !okDate(date.value)) { toast('Choose a date'); return; }
      try { const undo = await f1SetProps(s.n, { next_meet: clear ? '' : date.value }); this.close(); pplTouch(); P.refresh(); toast(clear ? 'Removed the planned meeting with ' + s.title : 'Planned: ' + s.title + ' on ' + shortDate(date.value), async () => { await undo(); pplTouch(); P.refresh(); }); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; }
    });
    add(el, [h('h2', { text: 'Plan to meet ' + s.title }), h('div', { class: 'hub-muted hub-small', text: 'Adds one property, next_meet, to ' + s.title + '\'s note, with Undo. Nothing else in the note changes. It shows under Coming up from three days before.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Planned date' }), date),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save to the note', onclick: () => save(false) }), cur ? h('button', { class: 'hub-btn', text: 'Remove', onclick: () => save(true) }) : null, h('button', { class: 'hub-btn flat', text: 'Cancel', onclick: () => this.close() }))]);
    window.setTimeout(() => date.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
function meetChip(s, emptyText) {
  const m = meetPlanned(s); if (!s.n) return null;
  return h('button', { class: 'hub-chip hub-meetchip', 'data-hue': 'butter', 'data-tip': m ? 'A meeting you planned (next_meet on the note). Click to change it' : 'Plan a date to meet. Adds next_meet to this person\'s note, after you confirm', text: m ? (m.past ? 'Planned ' + shortDate(m.day) + ' (passed)' : 'Meeting ' + shortDate(m.day)) : (emptyText || 'Plan to meet'), onclick: () => new MeetModal(P.app, s).open() });
}
/* ----- add a person (explicit press, one new note) ----- */
function newPersonFlow(B) {
  new AskModal(P.app, { title: 'Add a person', placeholder: 'Their name', cta: 'Create note', onSubmit: async (title) => {
    await guardedSave('newperson:' + title, async () => {
      const mine = peopleList().filter((s) => s.n), ts = peopleTypes();
      const viaCat = mine.length ? mine.filter((s) => s.n.c.some((c) => ts.indexOf(c.toLowerCase()) >= 0)).length > mine.length / 2 : false;
      const catName = viaCat ? (mine.find((s) => s.n.c.some((c) => ts.indexOf(c.toLowerCase()) >= 0)).n.c.find((c) => ts.indexOf(c.toLowerCase()) >= 0)) : '';
      const fo = cleanFolder(P.settings.peopleFolder) || (() => { const c = {}; mine.forEach((s) => { const f = s.n.path.indexOf('/') > 0 ? s.n.path.slice(0, s.n.path.lastIndexOf('/')) : ''; c[f] = (c[f] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ''; })();
      const f = await P.store.createNote({ title, folder: fo, category: catName || '', extra: viaCat ? [] : ['type: ' + (csv(P.settings.peopleType)[0] || 'Person')] });
      P.refresh();
      toast('Created the note "' + f.basename + '". Press Caught up once and the rhythm starts.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); pplTouch(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    });
  } }).open();
}

/* ----- the People page ----- */
function personCard(B, s) {
  const card = h('div', { class: 'hub-sec flat hub-ppl hub-cp-person', 'data-hue': s.hue, 'data-pid': s.id });
  const meta = s.last ? 'last ' + rel(s.last) + ' · every ' + daysWord(s.cad) : 'no date yet · every ' + daysWord(s.cad);
  card.append(h('div', { class: 'hub-pphd' }, personRing(s, 64),
    h('div', { class: 'who' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: meta }), h('div', { class: 'ch' }, dueChip(s), meetChip(s), v8pKeepChip(s))),
    h('div', { class: 'acts' }, doneBtn(s, 'Caught up', { pri: true, text: true }), snoozeMenu(s))));
  const ask = h('div', { class: 'hub-pask' }, h('span', { class: 'hub-muted hub-small', text: 'Ask about' }));
  s.ask.forEach((a, i) => ask.append(h('span', { class: 'hub-chip hub-askchip', 'data-hue': 'butter', 'data-tip': 'Something to ask next time. It shows on Home when ' + s.title + ' is due.' }, a,
    h('button', { class: 'hub-chipx', 'aria-label': 'Remove: ' + a, 'data-tip': 'Remove this line', text: '×', onclick: () => recEdit(s.id, (r) => { r.ask = (r.ask || []).filter((_, j) => j !== i); }, 'Removed "' + a + '".') }))));
  if (!s.ask.length) ask.append(h('span', { class: 'hub-faint hub-small', text: 'nothing yet' }));
  ask.append(h('button', { class: 'hub-btn flat', 'aria-label': 'Add something to ask ' + s.title, 'data-tip': 'Things to remember to ask next time. They show on Home when this person is due.', onclick: () => new AskModal(P.app, { title: 'Ask ' + s.title + ' about…', placeholder: 'For example: how the new job feels', cta: 'Add', onSubmit: (v) => recEdit(s.id, (r) => { r.ask = (r.ask || []).concat(v.slice(0, 140)); }, null) }).open() }, ico('plus')));
  card.append(ask);
  const tc = typeCounts(s), foot = h('div', { class: 'hub-foot' });
  if (tc.length) foot.append(h('span', { class: 'hub-chips hub-ppills', 'data-tip': 'Notes that name ' + s.title + ' in a property or link to them, by type' }, tc.map(([t, c]) => h('span', { class: 'hub-chip', 'data-hue': hashHue(t), text: c + ' ' + t.toLowerCase() + (c > 1 && !/s$/i.test(t) ? 's' : '') }))));
  if (s.n) foot.append(h('button', { class: 'hub-btn flat', 'data-tip': 'Open Library, Views with the filter With ' + s.title, onclick: () => openEverything(B, s.title) }, 'Everything with ' + s.title, ico('chev')));
  if (foot.children.length) card.append(foot);
  return card;
}
function hiddenRow(B, s) {
  return h('div', { class: 'hub-prow2' }, h('span', { class: 'hub-pring2', 'data-hue': 'stone', text: initialOf(s.title) }),
    h('div', { class: 'tx' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: (s.kind === 'routine' ? 'Routine · ' : '') + (s.paused ? 'Reminders off' : 'Back on ' + shortDate(s.snooze)) })),
    h('button', { class: 'hub-btn', text: s.paused ? 'Turn on' : 'Bring back now', 'data-tip': s.paused ? 'Switch the reminders for this one back on' : 'Show this one again today instead of waiting', onclick: () => (s.paused ? turnOn(s) : bringBack(s)) }));
}
/* v10: People is a home (cards, filter bar, Coming up) and one page per person. Snoozed is a filter chip, Birthdays is the Coming up strip,
   and Who is left out is a dialog opened from one line at the foot of the page. The old right-hand column is gone. */
class V10LeftModal extends Modal {
  onOpen() { this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); el.append(a1PeopleRulesSection(null)); }
  onClose() { this.contentEl.empty(); }
}
function v10Tile(n, label, hue, tip, onPick, on) {
  return h('div', { class: 'hub-tile' + (on ? ' on' : ''), role: 'button', tabindex: '0', 'data-hue': hue, 'data-tip': tip, onclick: onPick, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } } }, h('b', { text: n }), h('span', { text: label }));
}
function v10ComingUp() {
  const bds = upcomingBirthdays().slice(0, 5);
  const strip = h('div', { class: 'v10-soon', role: 'group', 'aria-label': 'Coming up' }, h('span', { class: 'lbl' }, ico('calendar'), 'Coming up'));
  if (!bds.length) { strip.append(h('span', { class: 'hub-muted hub-small', text: 'Add a birthday property to a person note, such as birthday: 1990-04-24, and it appears here.' })); return strip; }
  bds.forEach((b) => strip.append(h('button', { type: 'button', class: 'v10-bd' + (b.in === 0 ? ' today' : ''), 'data-tip': 'Next birthday ' + b.date + '. Opens ' + b.s.title + '\'s page. The year is ignored.', onclick: () => v8pFocus(b.s) },
    h('i', { text: initialOf(b.s.title), 'aria-hidden': 'true' }), b.s.title.split(' ')[0], h('em', { text: b.in === 0 ? 'today' : b.in < 60 ? 'in ' + daysWord(b.in) : shortDate(b.date) }))));
  return strip;
}
function pagePeople(B) {
  const V = v8pS(), p = h('div', { class: 'hub-page hub-peoplepage' }), all = peopleList(), live = all.filter((s) => !s.hidden).sort(byDue), hid = peopleStates().filter((s) => s.hidden);
  const sel = V.pid ? live.concat(hid.filter((s) => s.kind === 'person')).find((s) => s.id === V.pid) : null;
  if (V.pid && !sel) V.pid = '';
  if (sel) return v10PersonPage(B, p, sel, live);
  const over = live.filter((s) => s.over).length, week = live.filter((s) => s.d !== null && s.d >= 0 && s.d <= 7).length;
  const PF = (P.ui.cp = P.ui.cp || {});
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Who you spend time with, and who is waiting' }), h('h1', { class: 'hub-title', text: 'People' })),
    h('div', { class: 'hub-actions' }, v8pPeopleToggle(), h('button', { class: 'hub-btn', 'data-tip': 'Creates one new note for a person. Nothing existing is changed.', onclick: () => newPersonFlow(B) }, ico('plus'), 'Add a person'),
      h('button', { class: 'hub-btn', 'data-tip': 'Choose what counts as a person: a type, a category or a folder', onclick: () => P.openSettings('people') }, ico('sliders'), 'People settings'))));
  if (!all.length && !hid.length && !a1Left().length) {
    p.append(h('div', { class: 'hub-sec flat hub-pempty', 'data-hue': 'rose' }, h('h3', { text: 'No people yet' }),
      h('p', { class: 'hub-muted', text: 'Chartroom treats a note as a person when its type or category is ' + peopleTypes().join(' or ') + (P.settings.peopleFolder ? ', or when it lives in ' + P.settings.peopleFolder : '') + '. Add one now, or change what counts in Settings. Your own notes are never edited: how often you meet and when you last did are kept in Chartroom.' }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add a person', 'data-tip': 'Creates one new note for a person', onclick: () => newPersonFlow(B) }), h('button', { class: 'hub-btn', text: 'What counts as a person', 'data-tip': 'Open the settings for People', onclick: () => P.openSettings('people') }))));
    return p;
  }
  const setF = (k) => { PF.pf = k; P.saveUi(); P.refresh(); };
  const pf = ['due', 'all', 'over', 'week', 'new', 'snz'].indexOf(PF.pf) >= 0 ? PF.pf : 'all';
  p.append(h('div', { class: 'hub-tiles hub-ptiles hub-cp-stats' },
    v10Tile(over, 'Overdue', 'rose', 'People past the rhythm you set for them. Click to show only them.', () => setF('over'), pf === 'over'),
    v10Tile(week, 'Due this week', 'butter', 'People whose next reminder falls in the next seven days. Click to show only them.', () => setF('week'), pf === 'week'),
    v10Tile(live.length, 'People', 'sage', 'Notes whose type or category is ' + peopleTypes().join(' or ') + (P.settings.peopleFolder ? ', or that live in ' + P.settings.peopleFolder : '') + '. Click to show everyone.', () => setF('all'), pf === 'all'),
    v10Tile(hid.length, 'Snoozed', 'stone', 'Hidden for now, back on their date, or with reminders switched off. Click to see them.', () => setF('snz'), pf === 'snz')));
  p.append(v10ComingUp());
  const never = live.filter((s) => s.d === null).length, dueN = live.filter((s) => s.d !== null && s.d <= 7).length;
  const FILT = [['due', 'Needs a catch-up', dueN], ['all', 'All people', live.length], ['over', 'Overdue', over], ['week', 'This week', week], ['new', 'No date yet', never], ['snz', 'Snoozed', hid.length]];
  const grid = h('div', { class: 'v10-grid' });
  const draw = () => {
    grid.empty(); grid.className = 'v10-grid' + (V.wall ? ' wall' : '');
    if (V.wall) { grid.append(v8pWall(live.filter((s) => v8pPeopleFilter(s, V)), V)); applyTips(grid); return; }
    if (pf === 'snz') {
      const list = hid.filter((s) => v8pPeopleFilter(s, V));
      list.forEach((s) => grid.append(h('div', { class: 'v10-snz' }, hiddenRow(B, s))));
      if (!list.length) grid.append(h('div', { class: 'hub-empty', text: hid.length ? 'Nobody matches the search or the filter.' : 'Nobody is snoozed.' }));
      applyTips(grid); return;
    }
    const shown = live.filter((s) => (pf === 'due' ? s.d !== null && s.d <= 7 : pf === 'over' ? s.over : pf === 'week' ? s.d !== null && s.d >= 0 && s.d <= 7 : pf === 'new' ? s.d === null : true) && v8pPeopleFilter(s, V));
    shown.forEach((s) => grid.append(personCard(B, s)));
    if (!shown.length) grid.append(h('div', { class: 'hub-empty', text: V.q || v8pFilterTotal(V) ? 'Nobody matches the search or the filter.' : !live.length ? (hid.length ? 'Everyone is snoozed right now. Choose Snoozed above to bring someone back.' : 'Nobody is listed: everyone is left out by a rule. Open the line at the foot of the page to see who, or add keep_in_touch: yes to the notes of people you want reminders for.') : pf === 'due' ? 'You are caught up with everyone. Choose All people to see them all.' : 'Nobody matches this filter.' }));
    applyTips(grid);
  };
  const nf = v8pFilterTotal(V);
  const bar = h('div', { class: 'v10-bar' });
  if (!V.wall) bar.append(h('div', { class: 'hub-cp-fbar', role: 'group', 'aria-label': 'Filter people' }, FILT.map(([k, l, n]) => h('button', { type: 'button', class: 'hub-cp-fchip' + (pf === k ? ' on' : ''), 'data-tip': k === 'snz' ? 'People hidden until their date, or with reminders off. Bring them back from here.' : k === 'all' ? 'Every person on this page: not snoozed and not left out by a rule.' : 'Show only: ' + l, 'aria-pressed': String(pf === k), onclick: () => setF(k) }, l, h('em', { text: n })))));
  bar.append(h('span', { class: 'hub-sp' }), h('label', { class: 'hub-search v10-search' }, ico('search'), h('input', { type: 'search', placeholder: 'Find a person', 'aria-label': 'Find a person', 'data-tip': 'Type to filter the people below', value: V.q || '', oninput: (e) => { V.q = e.target.value; P.saveUi(); draw(); } })),
    h('button', { type: 'button', class: 'hub-btn' + (nf ? ' on' : ''), 'aria-label': 'Filter people by property' + (nf ? ' (' + nf + ' on)' : ''), 'data-tip': 'Filter people by their note\'s properties: type, org, project, relation, people group or any other', onclick: (e) => pop(e.currentTarget, (pp, again) => v8pFilterPop(pp, again, () => { P.saveUi(); draw(); })) }, ico('filter'), 'Filter', nf ? h('b', { text: String(nf) }) : null));
  p.append(bar, grid);
  draw();
  const left = a1Left();
  p.append(h('div', { class: 'v10-foot' }, ico('sliders'), h('span', { text: (left.length ? left.length + (left.length === 1 ? ' person is' : ' people are') + ' left out of reminders by rules. ' : 'Nobody is left out by a rule. ') }),
    h('button', { type: 'button', class: 'hub-btn flat', 'data-tip': 'See who is left out and why, and add or remove rules. Different from Snooze, which comes back by itself.', onclick: () => new V10LeftModal(P.app).open() }, 'Who is left out')));
  return p;
}
/* One page for one person: breadcrumb, a slim people rail, the hub, then Things we did and the Timeline beside Keeping in touch and Birthday. */
function v10PersonPage(B, p, sel, live) {
  const V = v8pS(), back = () => { V.pid = ''; V.wall = false; P.saveUi(); P.refresh(); };
  p.append(h('nav', { class: 'v10-crumb', 'aria-label': 'Breadcrumb' }, h('span', { text: 'Chartroom' }), ico('chev'), h('button', { type: 'button', class: 'hub-btn flat', 'data-tip': 'Back to everyone', onclick: back }, 'People'), ico('chev'), h('b', { text: sel.title }),
    h('span', { class: 'hub-sp' }), h('button', { type: 'button', class: 'hub-btn flat', onclick: back }, ico('chev', 'v10-flip'), 'Back to everyone')));
  const pane = v8pPane(live, new Set(live.map((s) => s.id)), V, null, { onPick: (s) => v8pFocus(s) });
  const rev = sel.n ? linkedTo(sel.n) : [], bd = birthdayOf(sel);
  const side = [v8pKeepCard(sel)];
  if (bd) side.push(section({ hue: 'butter', icon: 'calendar', title: 'Birthday', body: h('div', { class: 'v10-bdc' }, h('span', { class: 'big', text: shortDate(bd.date) }), h('span', { class: 'hub-muted hub-small', text: (bd.in === 0 ? 'today' : 'in ' + daysWord(bd.in)) + ', from the birthday property of this note' })) }));
  const main = h('div', { class: 'v10-main' }, v8pHub(B, sel), h('div', { class: 'v10-cols' }, h('div', { class: 'v10-colL' }, v8pThings(sel), v8pTimelineSection(rev, sel.title)), h('div', { class: 'v10-colR' }, side)));
  p.append(h('div', { class: 'v8p-pp v10-pp' }, pane, main));
  return p;
}

/* Tooltips for the class-based parts. Hover or focus any of these for the explanation. */
TIPS.push(
  { sel: '.hub-nav a[data-page="people"]', tip: 'Who you spend time with: how long since you last met, who is due, who to ask about what, and birthdays.' },
  { sel: '.hub-ppl .nm', tip: 'Open this person\'s note' }, { sel: '.hub-ppl .hub-ppills', tip: 'Notes that name this person, by type' },
  { sel: '.hub-ptiles .hub-tile', tip: 'A count for the people you track' }, { sel: '.hub-pull', tip: 'How the three ways to pause differ' },
  { sel: '.hub-pempty .hub-btn', has: 'person', tip: 'Creates one new note for a person' }, { sel: '.hub-mrow', tip: 'Choose when to be reminded again' },
  { sel: '.hub-snz', tip: 'Not now: bring it back later, skip this time, or stop the reminders' }, { sel: '.hub-chipx', tip: 'Remove this line' }, { sel: '.hub-pring2', tip: 'Initial of the name' }
);

/* Opens a page even when no page note is open: shows Home first, then moves to the page. */
async function openPageAnyhow(page) {
  let B = firstBlock();
  if (!B || !B.containerEl.isConnected) { await P.app.workspace.openLinkText(P.settings.folder + '/Home', '', false); for (let i = 0; i < 12 && !(B = firstBlock()); i++) await sleep(150); }
  if (B) B.go(page); else toast('Open your Home note, then choose ' + page.charAt(0).toUpperCase() + page.slice(1) + ' in the sidebar.');
}
