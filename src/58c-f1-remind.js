/* ---------- Reminders on notes: "Coming up" on Home (prefix f1) ----------
   Two plain properties on any note: remind ("2026-11-20" or "2026-11-20 14:30") and remind_before ("3d", "2h", "1w", or a list "7d, 1d, 2h").
   Optional sources: date or start of Events notes, birthday on People notes, and open tasks with a due date.
   What you dismiss or snooze is Chartroom's own state; the dates stay in your notes. */
const F1_LEAD_UNITS = { min: 60e3, h: 36e5, d: 864e5, w: 6048e5 };
function f1Leads(v) {
  const out = [];
  toList(v).join(',').split(/[,;]/).forEach((tok) => { const m = /^\s*(\d+(?:\.\d+)?)\s*(min|m|h|hr|hrs|hours?|d|days?|w|wk|weeks?)\s*$/i.exec(tok); if (!m) return; const u = m[2].toLowerCase(), k = u.startsWith('min') || u === 'm' ? 'min' : u[0] === 'h' ? 'h' : u[0] === 'd' ? 'd' : 'w'; out.push(+m[1] * F1_LEAD_UNITS[k]); });
  return out.sort((a, b) => b - a);
}
/* "2026-11-20" or "2026-11-20 14:30" or "2026-11-20T14:30" -> { day, time, ms } or null */
function f1When(v) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(v == null ? '' : v).trim()); if (!m || !okDate(m[1])) return null;
  const d = D(m[1]); if (m[2] != null) d.setHours(+m[2], +m[3], 0, 0);
  return { day: m[1], time: m[2] != null ? pad(+m[2]) + ':' + m[3] : '', ms: d.getTime() };
}
function f1NextBirthday(v) {
  const m = /(?:(\d{4})-)?(\d{2})-(\d{2})/.exec(String(v || '')); if (!m) return null;
  const td = todayKey(), y = +td.slice(0, 4); let day = okDate(y + '-' + m[2] + '-' + m[3]); if (!day) return null;
  if (day < td) day = okDate((y + 1) + '-' + m[2] + '-' + m[3]); if (!day) return null;
  return { day, age: m[1] ? +day.slice(0, 4) - +m[1] : 0 };
}
/* Every reminder that could be shown, with its own lead and horizon. */
function f1Reminders() {
  const U = f1U().remind, src = Object.assign({ events: true, birthdays: true, tasks: true }, U.src), out = [], notes = P.store.notes(), hasRemind = new Set();
  notes.forEach((n) => {
    const w = f1When((n.x.remind || [])[0]); if (!w) return; hasRemind.add(n.path);
    const leads = f1Leads(n.x.remind_before); out.push({ id: 'r:' + n.path + ':' + (w.day + w.time), kind: 'remind', n, title: n.t, when: w, leads, horizon: leads.length ? leads[0] : 7 * 864e5 });
  });
  if (src.events) notes.forEach((n) => {
    if (hasRemind.has(n.path) || n.ty.indexOf('Achievements') >= 0 || n.ty.indexOf('Visits') >= 0 || (n.c.indexOf('Events') < 0 && n.ty.indexOf('Meetings') < 0 && n.ty.indexOf('Trips') < 0)) return;
    const w = f1When((n.x.start || n.x.date || [])[0]); if (!w || w.day < todayKey()) return;
    out.push({ id: 'e:' + n.path + ':' + w.day + w.time, kind: 'event', n, title: n.t, when: w, leads: [], horizon: 7 * 864e5 });
  });
  /* next_meet: a date you plan to meet a person, a plain property on their note. Shows in Coming up from 3 days before; a date in the past is simply not shown. */
  notes.forEach((n) => {
    if (!n.x || !n.x.next_meet || typeof isPerson !== 'function' || !isPerson(n)) return;
    const w = f1When(n.x.next_meet[0]); if (!w || w.day < todayKey()) return;
    out.push({ id: 'm:' + n.path + ':' + w.day + w.time, kind: 'meet', n, title: 'Meet ' + n.t, when: w, leads: [], horizon: 3 * 864e5 });
  });
  if (src.birthdays) notes.forEach((n) => {
    const b = (n.x.birthday || [])[0]; if (!b) return; const nb = f1NextBirthday(b); if (!nb) return;
    out.push({ id: 'b:' + n.path + ':' + nb.day, kind: 'birthday', n, title: n.t + '\'s birthday' + (nb.age ? ' (turns ' + nb.age + ')' : ''), when: { day: nb.day, time: '', ms: D(nb.day).getTime() }, leads: [], horizon: 14 * 864e5 });
  });
  if (src.tasks) { try { scanVaultTasks().forEach((t) => { if (t.state !== 'open' || !t.due || (typeof isHidden === 'function' && isHidden(t))) return; const dd = dayDiff(t.due, todayKey()); if (dd > 3 || dd < -7) return; out.push({ id: 't:' + t.n.path + ':' + t.text.slice(0, 40) + ':' + t.due, kind: 'task', n: t.n, title: t.text, when: { day: t.due, time: '', ms: D(t.due).getTime() }, leads: [], horizon: 3 * 864e5 }); }); } catch (e) { /* tasks are optional here */ } }
  return out.sort((a, b) => a.when.ms - b.when.ms);
}
function f1Over(e, now) { return e.when.time ? e.when.ms < now : e.when.day < todayKey(); }
/* The reminders to show now: inside their lead window (or overdue), not done, not snoozed. all = everything within 60 days. */
function f1Visible(all) {
  const U = f1U().remind, now = Date.now(), td = todayKey();
  return f1Reminders().filter((e) => {
    if (U.done[e.id] || (U.snooze[e.id] && U.snooze[e.id] > td)) return false;
    if (f1Over(e, now)) return e.kind === 'remind' || e.kind === 'task';
    const start = e.when.ms - (all ? 60 * 864e5 : e.horizon);
    return now >= start;
  });
}
function f1Words(e) {
  const now = Date.now(), dd = dayDiff(e.when.day, todayKey()), at = e.when.time ? ' at ' + e.when.time : '';
  if (f1Over(e, now)) return (dd < 0 ? Math.abs(dd) + ' day' + (Math.abs(dd) === 1 ? '' : 's') + ' overdue' : 'earlier today');
  if (e.when.time) { const mins = Math.round((e.when.ms - now) / 6e4); if (mins < 60) return 'in ' + mins + ' min'; if (mins < 24 * 60 && dd === 0) return 'in ' + Math.round(mins / 60) + ' h' + at; }
  return dd === 0 ? 'today' + at : dd === 1 ? 'tomorrow' + at : 'in ' + dd + ' days' + at;
}
const F1_KIND = { meet: ['butter', 'Planned meeting'], remind: ['sky', 'Reminder'], event: ['teal', 'Event'], birthday: ['rose', 'Birthday'], task: ['sage', 'Task due'] };
/* Writes properties on one note, one edit, with Undo that leaves a newer change of yours alone. */
async function f1SetProps(n, obj) {
  guardWrite(n); const prev = {}, wrote = {};
  await P.app.fileManager.processFrontMatter(n.file, (fm) => { Object.keys(obj).forEach((k) => { prev[k] = fm[k] === undefined ? undefined : JSON.parse(JSON.stringify(fm[k])); if (obj[k] == null || obj[k] === '' || (Array.isArray(obj[k]) && !obj[k].length)) delete fm[k]; else fm[k] = obj[k]; wrote[k] = JSON.stringify(fm[k]); }); });
  if (n.x) Object.keys(obj).forEach((k) => { if (obj[k] == null || obj[k] === '') delete n.x[k]; else n.x[k] = toList(obj[k]).map(String); });
  P.store.invalidate();
  return async () => {
    if (undoBlocked(n)) return; let skipped = false;
    await P.app.fileManager.processFrontMatter(n.file, (fm) => { Object.keys(prev).forEach((k) => { if (JSON.stringify(fm[k]) !== wrote[k]) { skipped = true; return; } if (prev[k] === undefined) delete fm[k]; else fm[k] = prev[k]; }); });
    P.store.invalidate(); if (skipped) toast('Part of the undo was skipped: "' + n.t + '" was changed since.');
  };
}
function f1NoteFor(file) { return P.store.notes().find((x) => x.path === file.path) || { file, t: file.basename, path: file.path, x: {}, c: [], ty: [], tg: [], org: [], pe: [], wt: [], s: '', md: todayKey(), cr: todayKey() }; }
class F1RemindModal extends Modal {
  constructor(app, n) { super(app); this.n = n || null; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); let n = this.n;
    const cur = n ? f1When((n.x.remind || [])[0]) : null, curLeads = n && n.x.remind_before ? n.x.remind_before.join(', ') : '';
    const names = P.store.notes().slice().sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 400);
    const pick = h('input', { type: 'text', class: 'hub-askin', list: 'hub-f1-notes', placeholder: 'Which note? Start typing a title', 'aria-label': 'Note', value: n ? n.t : '' }), dl = h('datalist', { id: 'hub-f1-notes' }, names.map((x) => h('option', { value: x.t })));
    const date = h('input', { type: 'date', class: 'hub-askin', value: cur ? cur.day : addDays(todayKey(), 1), 'aria-label': 'Date' });
    const time = h('input', { type: 'time', class: 'hub-askin', value: cur ? cur.time : '', 'aria-label': 'Time (optional)', 'data-tip': 'Leave empty for an all day reminder' });
    const lead = h('input', { type: 'text', class: 'hub-askin', value: curLeads, placeholder: 'How long before? 3d, 2h, 1w. A list is fine: 7d, 1d', 'aria-label': 'Remind me before', 'data-tip': 'Units: min, h, d, w. The reminder shows on Home from the longest lead onwards.' });
    const chips = h('div', { class: 'hub-chips' }, ['1h', '1d', '3d', '1w'].map((t) => h('button', { class: 'hub-btn flat', text: t, 'data-tip': 'Adds ' + t + ' to the leads', onclick: () => { const v = csv(lead.value); if (v.indexOf(t) < 0) v.push(t); lead.value = v.join(', '); } })));
    /* a reminder relative to the note's own date: "a week before Diwali" */
    const own = n ? f1When((n.x.start || n.x.date || [])[0]) : null;
    const useOwn = own ? h('button', { class: 'hub-btn flat', text: 'Use this note\'s date (' + own.day + ')', 'data-tip': 'Fills the date from the note\'s own date or start property. Add a lead below, for example 1w, to be reminded before it.', onclick: () => { date.value = own.day; if (own.time) time.value = own.time; if (!csv(lead.value).length) lead.value = '1w'; } }) : null;
    const save = () => guardedSave('f1remind', async () => {
      if (!n) { const t = pick.value.trim().toLowerCase(); n = P.store.notes().find((x) => x.t.toLowerCase() === t) || null; }
      if (!n) { toast('Pick a note from the list'); return; }
      if (!okDate(date.value)) { toast('Choose a date'); return; }
      const bad = csv(lead.value).filter((t) => !f1Leads(t).length); if (bad.length) { toast('Not understood: ' + bad.join(', ') + '. Use 3d, 2h or 1w'); return; }
      const ls = csv(lead.value);
      try { const undo = await f1SetProps(n, { remind: date.value + (time.value ? ' ' + time.value : ''), remind_before: ls.length > 1 ? ls : ls[0] || '' }); this.close(); P.refresh(); toast('Reminder set on "' + n.t + '"', async () => { await undo(); P.refresh(); }); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; }
    });
    const clear = () => guardedSave('f1remind', async () => { try { const undo = await f1SetProps(n, { remind: '', remind_before: '' }); this.close(); P.refresh(); toast('Reminder removed from "' + n.t + '"', async () => { await undo(); P.refresh(); }); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; } });
    add(el, [h('h2', { text: 'Set a reminder' }), h('div', { class: 'hub-muted hub-small', text: 'Adds the properties remind and remind_before to this one note, with Undo. The reminder then shows under Coming up on Home.' }),
      this.n ? h('div', { class: 'hub-f1-target' }, h('b', { text: this.n.t })) : [pick, dl], h('div', { class: 'hub-f1-two' }, h('label', { class: 'hub-fld2' }, h('span', { text: 'Date' }), date), h('label', { class: 'hub-fld2' }, h('span', { text: 'Time (optional)' }), time)),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Remind me before' }), lead), chips, useOwn,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Set reminder', onclick: save }), cur && n ? h('button', { class: 'hub-btn', text: 'Remove reminder', onclick: clear }) : null)]);
    window.setTimeout(() => (n ? date : pick).focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
function f1SetReminderOnActive() {
  const f = P.app.workspace.getActiveFile();
  if (f && f.extension === 'md' && f.path.indexOf(P.settings.folder + '/') !== 0) new F1RemindModal(P.app, f1NoteFor(f)).open(); else new F1RemindModal(P.app, null).open();
}
function f1ComingSection(B) {
  const U = f1U().remind, list = f1Visible(U.showAll), all = f1Reminders().length, body = h('div', { class: 'hub-hlist hub-f1-coming' });
  const open = (e) => openNote(e.n), later = (e, days) => { U.snooze[e.id] = addDays(todayKey(), days); P.saveUi(); P.refresh(); };
  list.slice(0, U.showAll ? 30 : 8).forEach((e) => {
    const [hue, kl] = F1_KIND[e.kind], over = f1Over(e, Date.now()), w = f1Words(e);
    body.append(h('div', { class: 'hub-hrow hub-f1-row' + (over ? ' late' : ''), 'data-hue': over ? 'rose' : hue },
      h('div', { class: 'tx' }, h('a', { class: 'hub-wl', text: e.title, 'data-tip': 'Open the note', onclick: () => open(e) }),
        h('div', { class: 'hub-muted hub-small', text: (over ? w : e.kind === 'birthday' || e.kind === 'event' || e.kind === 'remind' ? w + ' · prepare' : w) + ' · ' + shortDate(e.when.day) + (e.when.time ? ' ' + e.when.time : '') + ' · ' + kl })),
      h('button', { class: 'hub-btn', text: 'Done', 'data-tip': 'Hides this one. Your note keeps its date; change the date to bring it back', onclick: () => { U.done[e.id] = true; P.saveUi(); P.refresh(); toast('Marked done', () => { delete U.done[e.id]; P.saveUi(); P.refresh(); }); } }),
      h('button', { class: 'hub-btn flat', 'aria-label': 'Snooze', 'data-tip': 'Hide until later', onclick: (ev) => pop(ev.currentTarget, (m) => { add(m, [['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]].map(([l, d]) => h('button', { class: 'hub-mrow', text: l, onclick: () => { closePop(); later(e, d); } }))); add(m, e.kind === 'remind' ? h('button', { class: 'hub-mrow', text: 'Change the date', onclick: () => { closePop(); new F1RemindModal(P.app, e.n).open(); } }) : null); }) }, ico('clock'))));
  });
  if (!list.length) body.append(emptyRow(all ? 'Nothing needs you yet. The next thing is ' + (f1Reminders().find((e) => !f1Over(e, Date.now())) || { title: 'further out' }).title + '.' : 'Nothing coming up. Set a reminder on any note, or give an event a date, a person a birthday, or a task a due date.'));
  const src = Object.assign({ events: true, birthdays: true, tasks: true }, U.src);
  const toggles = h('span', { class: 'hub-chips' }, [['events', 'Events'], ['birthdays', 'Birthdays'], ['tasks', 'Tasks']].map(([k, l]) => h('button', { class: 'hub-btn flat' + (src[k] ? ' on' : ''), text: l, 'aria-pressed': String(!!src[k]), 'data-tip': (src[k] ? 'Showing ' : 'Not showing ') + l.toLowerCase() + ' here. Click to change', onclick: () => { U.src = Object.assign({}, src, { [k]: !src[k] }); P.saveUi(); P.refresh(); } })));
  return section({ hue: 'sky', icon: 'calendar', title: 'Coming up', count: list.length || null, body: [body, h('div', { class: 'hub-foot' }, toggles, h('span', { class: 'hub-chips' },
    h('button', { class: 'hub-btn', text: U.showAll ? 'Only what is near' : 'Show the next 60 days', onclick: () => { U.showAll = !U.showAll; P.saveUi(); P.refresh(); } }),
    h('button', { class: 'hub-btn pri', 'data-tip': 'Pick a note, a date and how long before to remind you. Writes remind and remind_before on that one note', onclick: () => new F1RemindModal(P.app, null).open() }, ico('plus'), 'Set a reminder')))] });
}
/* One Notice at start (once a day) for what is inside its lead window. */
async function f1RemindStartup() {
  if (P.settings.remindNotice === false) return;
  try { await P.search.ensure(); } catch (e) { /* tasks are optional */ }
  const U = f1U().remind, td = todayKey(); if (U.noticed === td) return;
  const list = f1Visible(false).filter((e) => f1Over(e, Date.now()) || dayDiff(e.when.day, td) <= 1 || e.leads.length);
  if (!list.length) return;
  U.noticed = td; P.saveUi();
  const frag = activeDocument.createDocumentFragment();
  add(frag, [h('div', { text: 'Coming up (' + list.length + ')' }), list.slice(0, 3).map((e) => h('div', { class: 'hub-small', text: e.title + ': ' + f1Words(e) })), list.length > 3 ? h('div', { class: 'hub-small', text: '+ ' + (list.length - 3) + ' more on Home' }) : null,
    h('button', { class: 'hub-undo', text: 'Open Home', onclick: () => openPageAnyhow('home') })]);
  new Notice(frag, 12000);
}
(function f1AddRemind() {
  const at = HOME_REG.findIndex((r) => r.id === 'due'), i = at >= 0 ? at + 1 : HOME_REG.length;
  HOME_REG.splice(i, 0, { id: 'comingup', label: 'Coming up', col: 'side', tip: 'Notes with a remind date, event dates, birthdays and tasks with a due date, in time order, from their lead time before: "in 3 days, prepare". Done and snooze never change your notes.', build: (B) => f1ComingSection(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
  STEP_SOURCES.push((B) => {
    const out = [];
    f1Visible(false).filter((e) => f1Over(e, Date.now()) || dayDiff(e.when.day, todayKey()) <= 1).slice(0, 3).forEach((e) => out.push({ id: 'rmd:' + e.id, icon: 'calendar', hue: F1_KIND[e.kind][0], title: e.title + ': ' + f1Words(e), sub: F1_KIND[e.kind][1] + ' · ' + shortDate(e.when.day), cta: 'Open', tip: 'Opens the note', run: () => openNote(e.n), note: e.n && e.n.path, urg: f1Over(e, Date.now()) ? 90 : dayDiff(e.when.day, todayKey()) === 0 ? 78 : 0, why: f1Over(e, Date.now()) ? (dayDiff(todayKey(), e.when.day) > 0 ? 'Overdue by ' + daysWord(dayDiff(todayKey(), e.when.day)) : 'Overdue') : dayDiff(e.when.day, todayKey()) === 0 ? 'Due today' : 'Due tomorrow', pri: f1Over(e, Date.now()) ? 72 : 58 }));
    return out;
  });
})();
