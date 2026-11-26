/* ---------- Home: Who to see next, Due soon and Needs you today ----------
   Three sections on the Home registry. Who to see next shows the three most overdue people. Due soon lists routines (a haircut, the dentist).
   Needs you today (off until you turn it on in Customize) ranks everything that needs you today. All of it reads your notes and keeps
   its own state in Chartroom's data. */
class RoutineModal extends Modal {
  constructor(app) { super(app); }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const name = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Haircut, dentist, back up the vault', 'aria-label': 'Name of the routine' });
    const every = h('input', { type: 'number', min: '1', max: '3650', value: '30', class: 'hub-askin', 'aria-label': 'Every how many days' });
    const last = h('input', { type: 'date', class: 'hub-askin', value: todayKey(), 'aria-label': 'Last done' });
    const go = () => {
      const title = name.value.trim(), n = Math.round(Number(every.value)), ld = okDate(last.value);
      if (!title) { toast('Give the routine a name'); return; }
      if (!(n >= 1 && n <= 3650)) { toast('Type a number of days between 1 and 3650'); return; }
      this.close(); a1AddRoutine(title, n, ld); /* a line in the Habits note, not Chartroom's data */
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    el.append(h('h2', { text: 'Add a routine' }), h('div', { class: 'hub-muted hub-small', text: 'For things that come round again: a haircut, the dentist, a back-up. It becomes one line in your Habits note (' + hubFolder() + '/Habits.md), which you can edit by hand.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'What' }), name), h('label', { class: 'hub-fld2' }, h('span', { text: 'Every how many days' }), every), h('label', { class: 'hub-fld2' }, h('span', { text: 'Last done' }), last),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add routine', 'data-tip': 'Adds it to the Habits note and to Routines on Home', onclick: go })));
    window.setTimeout(() => name.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
const emptyRow = (text, btn) => h('div', { class: 'hub-pnone' }, h('span', { class: 'hub-muted', text }), btn || null);

/* When Needs you today is on and already lists someone, Who to see next and Due soon do not list them a second time. */
function stepsShown(B) { const sh = shownSections('home', HOME_REG); return sh.some((r) => r.id === 'steps'); }
function inSteps(B) {
  const ids = new Set();
  if (stepsShown(B)) nextSteps(B).slice(0, 5).forEach((x) => { if (x.rec) ids.add(x.rec.id); });
  return ids;
}
const alsoNote = (list) => h('div', { class: 'hub-muted hub-small hub-also', 'data-tip': 'These are already listed in Needs you today above, so they are not shown twice.' }, 'Also in Needs you today: ' + list.map((s) => s.title).slice(0, 3).join(', ') + (list.length > 3 ? ' and ' + (list.length - 3) + ' more' : ''));
function homePeopleSection(B) {
  const all = peopleList(), live = all.filter((s) => !s.hidden).sort(byDue), dated = live.filter((s) => s.d !== null), over = dated.filter((s) => s.over), dup = inSteps(B), fresh = over.filter((s) => !dup.has(s.id)), dups = over.filter((s) => dup.has(s.id)), show = fresh.slice(0, 3);
  const body = h('div', { class: 'hub-hlist' });
  show.forEach((s) => body.append(h('div', { class: 'hub-hrow' }, personRing(s, 42),
    h('div', { class: 'tx' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: lateWord(s) + ' · every ' + s.cad + 'd' + (s.ask.length ? ' · ask: ' + s.ask[0] : '') })),
    doneBtn(s, 'Caught up'), snoozeMenu(s, { compact: true }))));
  if (dups.length && !show.length) body.append(alsoNote(dups));
  if (!all.length) body.append(emptyRow('No people yet. A note with the type Person shows up here, with a ring for how long since you met.', h('button', { class: 'hub-btn', text: 'Open People', 'data-tip': 'Add people and set how often you meet', onclick: () => B.go('people') })));
  else if (!show.length && !dups.length) {
    const nx = dated[0], undated = live.filter((s) => s.d === null).length;
    body.append(emptyRow('Everyone is in rhythm.' + (nx ? ' Next: ' + nx.title + (nx.d === 0 ? ' today' : ' in ' + daysWord(nx.d)) + '.' : '') + (undated ? ' ' + undated + ' ' + (undated === 1 ? 'person has' : 'people have') + ' no date yet. Set last met on the People page.' : '')));
  }
  return section({ hue: 'rose', icon: 'users', title: 'Who to see next', count: all.length && over.length ? over.length + ' due' : null, body,
    ctl: h('button', { class: 'hub-btn flat', text: 'All people', 'data-tip': 'Open the People page', onclick: () => B.go('people') }) });
}
function homeDueSection(B) {
  const dup = inSteps(B), all = routineList().filter((s) => !s.hidden && (s.d !== null || !s.n)).sort(byDue) /* a routine you added yourself shows even with no date yet, so it is never lost; a note with a cadence property needs a date first */, rs = all.filter((s) => !dup.has(s.id)), dups = all.filter((s) => dup.has(s.id)), body = h('div', { class: 'hub-hlist' });
  rs.slice(0, 5).forEach((s) => body.append(h('div', { class: 'hub-hrow' },
    h('div', { class: 'tx' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: 'every ' + daysWord(s.cad) })), dueChip(s, true), doneBtn(s, 'Done today'), snoozeMenu(s, { compact: true }))));
  if (dups.length && !rs.length) body.append(alsoNote(dups));
  if (!rs.length && !dups.length) body.append(emptyRow(routineList().length ? 'Nothing is due.' : 'Nothing to track yet. Add a routine like a haircut, or give any note a cadence property.'));
  return section({ hue: 'sage', icon: 'calcheck', title: 'Due soon', count: rs.length && rs.some((s) => s.over) ? rs.filter((s) => s.over).length + ' due' : null, body: [body, h('div', { class: 'hub-foot' }, h('span', { text: 'Anything with a cadence' }), h('button', { class: 'hub-btn', 'data-tip': 'Add a routine such as a haircut or the dentist. It is kept in Chartroom; no note changes.', onclick: () => new RoutineModal(P.app).open() }, ico('plus'), 'Add a routine'))] });
}

/* ----- Needs you today ----- */
const STEP_SOURCES = []; /* more kinds of steps (letters, decisions) push a function (B) => step[] here */
function nextSteps(B) {
  const out = [], td = todayKey(), live = peopleStates().filter((s) => !s.hidden && s.over);
  live.filter((s) => s.kind === 'person').sort(byDue).slice(0, 2).forEach((s) => out.push({ id: 'p:' + s.id, rec: s, icon: 'users', hue: 'rose', title: 'See or message ' + s.title, sub: (s.quiet ? 'It\'s been a while' : 'Due ' + daysWord(-s.d) + ' ago') + ' · every ' + s.cad + ' days' + (s.ask.length ? ' · ask about: ' + s.ask[0] : ''), cta: 'Caught up', tip: 'Sets last met to today in Chartroom\'s data. Undo is offered.', run: () => catchUp(s), pri: s.quiet ? 20 : 50 - s.d / 10 }));
  live.filter((s) => s.kind === 'routine').sort(byDue).slice(0, 1).forEach((s) => out.push({ id: 'rt:' + s.id, rec: s, icon: 'calcheck', hue: 'stone', title: s.title + ' was due ' + daysWord(-s.d) + ' ago', sub: 'every ' + daysWord(s.cad) + ' · last ' + rel(s.last), cta: 'Mark done', tip: 'Sets last done to today in Chartroom\'s data. Undo is offered.', run: () => catchUp(s), pri: 40 }));
  const pile = inboxCount(), old = P.store.inbox.filter((i) => i.date && dayDiff(td, i.date) >= 14).length;
  if (pile) out.push({ id: 'inbox', icon: 'inbox', hue: 'butter', title: 'Sort ' + Math.min(3, pile) + ' inbox item' + (Math.min(3, pile) === 1 ? '' : 's'), sub: pile + ' waiting' + (old ? ', ' + old + ' older than two weeks' : '') + '. About two minutes.', cta: 'Sort them', tip: 'Open Capture to turn them into tasks, notes or archive them', run: () => n6Go(B, 'sort', 'home'), pri: 60 });
  const fn = fitsNow(), t = fn.fits[0];
  if (t) out.push({ id: 'task:' + t.text, icon: 'check', hue: 'sage', title: t.text, sub: 'Fits your ' + P.ui.mins + ' minutes at ' + ['', 'low', 'medium', 'high'][P.ui.eng] + ' energy · from Up next', cta: 'Start', tip: 'Starts a focus timer for this task', run: () => focusStart(t), task: t, pri: 70 });
  const w = pickupNotes()[0];
  if (w) out.push({ id: 'write:' + w.path, icon: 'pen', hue: 'teal', title: 'Keep writing: ' + w.t, sub: 'You edited it ' + rel(w.md) + ' and have not finished it', cta: 'Continue', tip: 'Open the note with the cursor at the end', run: () => openAtEnd(w), note: w.path, pri: 30 });
  STEP_SOURCES.forEach((fnc) => { try { (fnc(B) || []).forEach((s) => out.push(s)); } catch (e) { /* one bad source must not hide the rest */ } });
  const M = P.ui.people.stepSnz;
  return out.filter((s) => !(M[s.id] > td) && !(M['x:' + s.id] > td)).sort((a, b) => b.pri - a.pri);
}
function stepRow(B, s) {
  const target = s.rec || { id: s.id, title: s.title, stepOnly: true };
  return h('div', { class: 'hub-step', 'data-hue': s.hue },
    h('span', { class: 'ic' }, ico(s.icon)),
    h('div', { class: 'tx' }, h('div', { class: 'ti', text: s.title }), h('div', { class: 'hub-muted hub-small', text: s.sub })),
    h('div', { class: 'acts' }, h('button', { class: 'hub-btn pri', text: s.cta, 'data-tip': s.tip || null, onclick: s.run }), snoozeMenu(target),
      h('button', { class: 'hub-btn flat hub-notoday', 'aria-label': 'Not today: ' + s.title, 'data-tip': 'Not for me today. Hides this step until tomorrow. Snooze is for choosing a later date.', onclick: () => stepSnooze('x:' + s.id, tomorrowKey(), 'Hidden until tomorrow.') }, 'Not today')));
}
function homeStepsSection(B) {
  const steps = nextSteps(B), body = h('div', { class: 'hub-steps3' });
  steps.slice(0, 5).forEach((s) => body.append(stepRow(B, s)));
  if (!steps.length) body.append(emptyRow('Nothing needs you right now.'));
  return section({ hue: 'rose', icon: 'flag', title: 'Needs you today', count: steps.length ? steps.length + ' thing' + (steps.length === 1 ? '' : 's') + ', most useful first' : null, body });
}

/* Registry: three new sections. Who to see next and Due soon are on; Needs you today is off until you choose it in Customize. */
(function addHomeSections() {
  const at = (id) => HOME_REG.findIndex((r) => r.id === id);
  HOME_REG.splice(at('start') + 1, 0, { id: 'steps', label: 'Needs you today', col: 'top', off: true, tip: 'Chartroom ranks what needs you today: people, routines, the inbox, your next task and a note to keep writing. Do it, snooze it to a date, or press Not today. When it is on, the people and routines it lists are not repeated in Who to see next or Due soon. Off by default; it replaces nothing.', build: (B) => homeStepsSection(B) });
  HOME_REG.splice(at('inbox') + 1, 0, { id: 'people', label: 'Who to see next', col: 'main', tip: 'The three people most past their rhythm, with a ring that fills as the gap grows. Caught up resets it. Your notes are not changed.', build: (B) => homePeopleSection(B) });
  HOME_REG.splice(at('calendar') + 1, 0, { id: 'due', label: 'Routines', col: 'side', tip: 'Quick-log your habits and see which upkeep is due: a haircut, the dentist, a service. The gym is a habit. They live in one note, Habits.md, and in notes with a cadence property.', build: (B) => a1HomeDue(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
})();
TIPS.push(
  { sel: '.hub-step .ic', tip: 'The kind of step' }, { sel: '.hub-hrow .nm', tip: 'Open the note' }, { sel: '.hub-pnone .hub-btn', has: 'open people', tip: 'Open the People page' },
  { sel: '[data-sec="people"] .hub-sec > .hd h2', tip: 'The three people most past their rhythm' }, { sel: '.hub-fld2 input', tip: 'Saved as a line in your Habits note' }
);
