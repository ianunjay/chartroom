/* ---------- A1: habits and routines, kept in ONE note ----------
   Chartroom Hub/Habits.md (category Plans, type Habits) holds every habit and every routine you track, as plain lines you can edit by hand:
     ## Habits
     - Gym :: 3 a week              (a habit with a weekly target)
     - Haircut :: every 30 days     (a routine: due again 30 days after the last time)
     - Journal ::                   (just keep a log)
     ## Log
     - 2026-11-13 :: Gym :: legs, 50 minutes
   A routine is simply a habit with "every N days". One log line per time you did it, with an optional note after a second ::.
   Chartroom only appends lines and edits the line you rename, in this one file it owns. Snoozes and skips stay in Chartroom's data
   (they are about reminders, not about what you did). Older routines kept in plugin data are moved here once. */
const A1_FILE = 'Habits.md';
let A1 = { habits: [], ready: false, raw: '' };
const a1Path = () => hubPath(A1_FILE);
const a1Clean = (s) => String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').replace(/\s*::\s*/g, ' : ').trim().slice(0, 200);
const a1Err = (e) => (e && e.message) || String(e);
/* p6: the short explanation block at the top of Chartroom Hub/Habits.md. The marker phrase lets Chartroom tell whether it is already there. */
const A1_EXPLAIN_MARK = 'Chartroom reads this note itself';
const A1_EXPLAIN = '> [!info] How this note works\n> ' + A1_EXPLAIN_MARK + '. It does not need Dataview or any other plugin.\n> One line under Habits per routine, like `Gym :: 3 a week` or `Haircut :: every 45 days`. Every 14 days or more counts as upkeep, anything else as a habit; end the line with the word `habit` or `upkeep` to choose. `paused` hides a line for a while. Add `from 2026-12-01` to start it on a later day.\n> One line under Log each time you do it, like `2026-11-13 :: Gym :: what I did`. The note after the second `::` is optional.\n> The `::` separator is the same one Dataview reads in inline fields, so you can query these lines with Dataview if you install it. Chartroom never depends on it.';
function a1Template() {
  const t = todayKey() + 'T' + new Date().toTimeString().slice(0, 8);
  return '---\ncategories:\n  - "[[Plans]]"\ntype:\n  - "[[Habits]]"\ncreated: ' + t + '\n---\n'
    + 'Every habit and routine I track, in one note. Chartroom reads this note and adds a line each time I log something. I can edit any line by hand.\n\n'
    + A1_EXPLAIN + '\n\n## Habits\n\n## Log\n';
}
/* ----- reading the note ----- */
function a1Spec(raw) {
  const s = String(raw || '').toLowerCase(), out = { every: 0, perWeek: 0, paused: /\bpaused?\b/.test(s), kindSet: '', kind: 'habit', start: '' };
  let m;
  if ((m = /\bfrom\s+(\d{4}-\d{2}-\d{2})\b/.exec(s))) out.start = okDate(m[1]) || ''; /* w6: optional start date, `from 2026-12-01` */
  if ((m = /\b(habit|upkeep)(?:\s+paused?)?\s*$/.exec(s))) out.kindSet = m[1]; /* p6: an optional trailing word picks the kind: habit or upkeep */
  if ((m = /(\d+)\s*(?:x|times?|a|per|\/)\s*(?:a\s+)?week/.exec(s))) out.perWeek = Math.max(1, Math.min(14, +m[1]));
  else if ((m = /every\s+(\d+)\s*(day|week|month)/.exec(s))) out.every = +m[1] * ({ day: 1, week: 7, month: 30 }[m[2]]);
  else if ((m = /every\s+(day|week|month)/.exec(s))) out.every = { day: 1, week: 7, month: 30 }[m[1]];
  else if (/\bdaily\b/.test(s)) out.every = 1;
  else if (/\bweekly\b/.test(s)) out.every = 7;
  else if (/\bmonthly\b/.test(s)) out.every = 30;
  else if (/\byearly\b/.test(s)) out.every = 365;
  if (out.every) out.every = Math.max(1, Math.min(3650, out.every));
  out.kind = a1KindOf(out);
  return out;
}
/* p6: kind from the rhythm: every 14 days or more is Upkeep, anything else is a Habit. A trailing habit or upkeep word overrides it. Upkeep needs a rhythm to be due. */
const A1_UPKEEP_DAYS = 14;
const a1KindOf = (o) => (!o.every ? 'habit' : o.kindSet === 'habit' ? 'habit' : o.kindSet === 'upkeep' || o.every >= A1_UPKEEP_DAYS ? 'upkeep' : 'habit');
const a1SpecText = (o) => [o.perWeek ? o.perWeek + ' a week' : o.every ? 'every ' + o.every + (o.every === 1 ? ' day' : ' days') : '', okDate(o.start) ? 'from ' + okDate(o.start) : '', o.kindSet && o.every ? o.kindSet : '', o.paused ? 'paused' : ''].filter(Boolean).join(' ');
const a1DefLine = (name, o) => ('- ' + a1Clean(name) + ' :: ' + a1SpecText(o)).replace(/\s+$/, '');
/* One bullet line as { def, name, spec } or { log, d, name, note }, or null when it is neither. */
function a1Line(ln) {
  const m = /^\s*[-*]\s+(.+?)\s*$/.exec(ln); if (!m || /^\[[ xX]\]/.test(m[1])) return null;
  const parts = m[1].split(/\s*::\s*/);
  if (/^\d{4}-\d{2}-\d{2}/.test(parts[0])) { const d = okDate(parts[0]); return d && parts[1] ? { log: true, d, name: parts[1].trim(), note: parts.slice(2).join(' : ').trim() } : null; }
  if (parts.length < 2 || !parts[0].trim()) return null;
  return { def: true, name: parts[0].trim(), spec: parts.slice(1).join(' ') };
}
/* Every line of the note, parsed. A habit line only counts before the first heading or under a heading with habit or routine in it, so notes or lists you add elsewhere are left alone. */
function a1Lines(txt) {
  let sec = '', fm = false, first = true;
  return String(txt || '').split('\n').map((ln, i) => {
    const t = ln.trim();
    if (first && i === 0 && t === '---') { fm = true; first = false; return null; }
    first = false;
    if (fm) { if (t === '---') fm = false; return null; }
    const hd = /^#{1,6}\s+(.*)$/.exec(t); if (hd) { sec = hd[1]; return null; }
    const x = a1Line(ln); if (!x) return null;
    if (x.def && sec && !/habit|routine/i.test(sec)) return null;
    return x;
  });
}
function a1Build(txt, extra) {
  const map = new Map();
  const get = (name) => { const k = name.toLowerCase(); let o = map.get(k); if (!o) { o = { key: k, name, every: 0, perWeek: 0, paused: false, start: '', kind: 'habit', kindSet: '', def: false, log: [] }; map.set(k, o); } return o; };
  a1Lines(String(txt || '').replace(/\r/g, '')).forEach((x) => {
    if (!x) return;
    if (x.def) Object.assign(get(x.name), a1Spec(x.spec), { def: true, name: x.name });
    else get(x.name).log.push({ d: x.d, note: x.note });
  });
  (extra || []).forEach((x) => { const o = map.get(String(x.name).toLowerCase()); if (o && o.def) o.log.push({ d: x.d, note: x.note, arch: true }); }); /* p6: older log lines moved to an archive note still count for streaks and last done, but only for habits that still exist */
  const list = Array.from(map.values());
  list.forEach((o) => { o.log.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0)); o.last = o.log.length ? o.log[0].d : ''; o.dates = Array.from(new Set(o.log.map((x) => x.d))); });
  return list;
}
const a1Find = (key) => A1.habits.find((o) => o.key === String(key).toLowerCase());
const a1Routines = () => A1.habits.filter((o) => o.every && !o.paused);
/* ----- numbers: week count, streak ----- */
function a1Stats(o) {
  const td = todayKey(), ws = isoWeekStart(), st0 = o.start || '', dates = st0 ? o.dates.filter((d) => d >= st0) : o.dates, lg = st0 ? o.log.filter((x) => x.d >= st0) : o.log, set = new Set(dates); /* w6: days before the start date count for nothing */
  const inWeek = (w) => lg.filter((x) => x.d >= w && x.d <= addDays(w, 6)).length;
  let streak = 0, unit = '';
  if (o.perWeek) {
    unit = streak === 1 ? 'week' : 'weeks';
    let w = inWeek(ws) >= o.perWeek ? ws : addDays(ws, -7);
    while (streak < 520 && (!st0 || addDays(w, 6) >= st0) && inWeek(w) >= o.perWeek) { streak++; w = addDays(w, -7); }
    unit = 'week' + (streak === 1 ? '' : 's');
  } else if (o.every) {
    const ds = dates.slice().sort().reverse();
    if (ds.length && dayDiff(td, ds[0]) <= o.every) { streak = 1; for (let i = 1; i < ds.length && dayDiff(ds[i - 1], ds[i]) <= o.every; i++) streak++; }
    unit = streak === 1 ? 'time on rhythm' : 'times on rhythm';
  } else {
    let d = set.has(td) ? td : addDays(td, -1);
    while (streak < 3650 && set.has(d)) { streak++; d = addDays(d, -1); }
    unit = streak === 1 ? 'day' : 'days';
  }
  const cut = addDays(td, -29);
  return { streak, unit, week: inWeek(ws), month: lg.filter((x) => x.d >= cut && x.d <= td).length, today: new Set(o.dates).has(td), total: o.log.length, startsIn: st0 && st0 > td ? dayDiff(st0, td) : 0 };
}
/* ----- loading and writing ----- */
async function a1Reload() {
  try { const f = P.store.fileAt(a1Path()); A1.raw = f ? await P.app.vault.read(f) : ''; const t0 = Date.now(); A1.habits = a1Build(A1.raw, p6ArchiveLogs()); A1.size = p6Measure(A1.raw, Date.now() - t0); }
  catch (e) { console.error(NAME() + ' could not read the Habits note', e); }
  A1.ready = true; pplTouch(); P.refresh();
  p6LoadArchives(); /* p6: older lines moved to archive notes are read once, cached by size and time, and merged in when they changed */
}
const a1ReloadSoon = debounce(() => a1Reload(), 400);
const a1Ensure = () => P.store.ensureFile(a1Path(), a1Template());
/* Puts a habit line after the last one, or under the Habits heading, or before the Log heading. */
function a1InsertDef(txt, line) {
  const ls = String(txt).split('\n');
  let at = -1;
  a1Lines(txt).forEach((x, i) => { if (x && x.def) at = i; });
  if (at < 0) { const hd = ls.findIndex((l) => /^#{1,6}\s+habits\s*$/i.test(l.trim())); if (hd >= 0) at = hd; }
  if (at >= 0) { ls.splice(at + 1, 0, line); return ls.join('\n'); }
  const lg = ls.findIndex((l) => /^#{1,6}\s+log\s*$/i.test(l.trim()));
  if (lg >= 0) { ls.splice(lg, 0, '## Habits', line, ''); return ls.join('\n'); }
  return txt.replace(/\s*$/, '\n') + '\n## Habits\n' + line + '\n';
}
const a1AppendLog = (txt, line) => txt.replace(/\s*$/, '\n') + line + '\n';
const a1LogLine = (d, name, note) => '- ' + d + ' :: ' + a1Clean(name) + (a1Clean(note) ? ' :: ' + a1Clean(note) : '');
async function a1Undo(line, msg) {
  try { const f = P.store.fileAt(a1Path()); if (!f) return; await P.app.vault.process(f, (t) => { const ls = t.split('\n'), i = ls.lastIndexOf(line); if (i >= 0) ls.splice(i, 1); return ls.join('\n'); }); await a1Reload(); if (msg) toast(msg); } catch (e) { toast('Could not undo: ' + a1Err(e)); }
}
/* One log line: a habit or routine done on a day. s is the person-style state when it comes from Home or Needs you today. */
async function a1LogHabit(name, date, note, s, quiet) {
  const d = okDate(date) || todayKey(), nm = a1Clean(name);
  if (!nm) return;
  if (d > todayKey()) { toast('Pick a day that is today or earlier'); return; }
  const line = a1LogLine(d, nm, note);
  const ok = await guardedSave('a1log:' + nm, async () => {
    const f = await a1Ensure();
    await P.app.vault.process(f, (t) => a1AppendLog(t, line));
    if (s && P.ui.people.rec[s.id]) { const r = P.ui.people.rec[s.id]; delete r.skipTo; delete r.snooze; pplTouch(); P.saveUi(); } /* done: the next reminder counts from now */
    return true;
  });
  if (!ok) return;
  await a1Reload();
  if (quiet) return; /* ll: Lifelog ticks show their own single notice */
  const o = a1Find(nm), st = o ? a1Stats(o) : null;
  const up = !!(o && o.kind === 'upkeep'), tail = up ? ' Next due in ' + daysWord(o.every) + '.' : o && o.every ? ' Next in ' + daysWord(o.every) + '.' : o && o.perWeek && st ? ' ' + st.week + ' of ' + o.perWeek + ' this week.' : '';
  toast((up ? (d === todayKey() ? nm + ' done today.' : nm + ' done on ' + shortDate(d) + '.') : d === todayKey() ? nm + ' logged for today.' : nm + ' logged for ' + shortDate(d) + '.') + tail, () => a1Undo(line), { label: 'Open', run: () => openFilePath(a1Path(), line) });
}
async function a1AddHabit(name, spec, firstDate) {
  const nm = a1Clean(name);
  if (!nm) { toast('Give it a name'); return false; }
  if (a1Find(nm)) { toast('"' + nm + '" is already in your Habits note'); return false; }
  const def = a1DefLine(nm, spec), log = firstDate && okDate(firstDate) ? a1LogLine(okDate(firstDate), nm, '') : '';
  const ok = await guardedSave('a1add:' + nm, async () => {
    const f = await a1Ensure();
    await P.app.vault.process(f, (t) => { let x = a1InsertDef(t, def); if (log) x = a1AppendLog(x, log); return x; });
    return true;
  });
  if (!ok) return false;
  await a1Reload();
  toast('Added "' + nm + '" to your Habits note.', async () => { await a1Undo(def); if (log) await a1Undo(log); }, { label: 'Open', run: () => openFilePath(a1Path(), def) });
  return true;
}
const a1AddRoutine = (title, days, last) => a1AddHabit(title, { every: days }, last);
/* Renames a habit and/or changes its rhythm. Log lines follow the new name. One undo restores the whole note if it has not changed since. */
async function a1ApplyEdit(o, newName, spec) {
  const nm = a1Clean(newName), old = o.name;
  if (!nm) { toast('Give it a name'); return; }
  if (nm.toLowerCase() !== old.toLowerCase() && a1Find(nm)) { toast('"' + nm + '" already exists'); return; }
  let before = '', after = '';
  const ok = await guardedSave('a1edit:' + o.key, async () => {
    const f = await a1Ensure(); let had = false;
    await P.app.vault.process(f, (t) => {
      before = t;
      const px = a1Lines(t), out = t.split('\n').map((l, i) => {
        const x = px[i]; if (!x || x.name.toLowerCase() !== old.toLowerCase()) return l;
        if (x.def) { had = true; return a1DefLine(nm, spec); }
        return a1LogLine(x.d, nm, x.note);
      }).join('\n');
      after = had ? out : a1InsertDef(out, a1DefLine(nm, spec));
      return after;
    });
    return true;
  });
  if (!ok) return;
  const R = P.ui.people.rec, a = 'h:' + o.key, b = 'h:' + nm.toLowerCase();
  if (a !== b && R[a]) { R[b] = R[a]; delete R[a]; P.saveUi(); }
  await a1Reload();
  toast('Saved "' + nm + '".', async () => {
    try { const f = P.store.fileAt(a1Path()); let changed = false; await P.app.vault.process(f, (t) => { if (t !== after) { changed = true; return t; } return before; }); if (changed) toast('The Habits note changed since, so Undo left it alone.'); await a1Reload(); } catch (e) { toast('Could not undo: ' + a1Err(e)); }
  });
}
/* Moves routines that older versions kept in Chartroom's data into the note, once. The old data is only cleared after the write worked. */
async function a1Migrate() {
  const d = P.ui.people, old = (d.custom || []).filter((c) => c && c.title);
  if (!old.length) return;
  try {
    const f = await a1Ensure(), R = d.rec;
    await P.app.vault.process(f, (t) => {
      let x = t;
      old.forEach((c) => {
        const nm = a1Clean(c.title), cad = Math.max(1, Math.min(3650, Math.round(Number(c.cad)) || 30));
        if (!nm || a1Build(x).some((o) => o.key === nm.toLowerCase() && o.def)) return;
        x = a1InsertDef(x, a1DefLine(nm, { every: cad }));
        const last = okDate((R[c.id] || {}).last);
        if (last) x = a1AppendLog(x, a1LogLine(last, nm, 'moved here from Chartroom'));
      });
      return x;
    });
    old.forEach((c) => { const r = R[c.id], nk = 'h:' + a1Clean(c.title).toLowerCase(); if (r) { const keep = Object.assign({}, r); delete keep.last; delete keep.cad; if (Object.keys(keep).length) R[nk] = Object.assign({}, R[nk], keep); delete R[c.id]; } });
    d.custom = []; P.saveUi();
    await a1Reload();
    toast('Moved ' + old.length + (old.length === 1 ? ' routine' : ' routines') + ' into your Habits note, where you can edit them.', null, { label: 'Open', run: () => openFilePath(a1Path(), null) });
  } catch (e) { console.error(NAME() + ' could not move routines into the Habits note', e); }
}
async function a1Boot() {
  await a1Reload(); await a1Migrate();
  P.registerEvent(P.app.vault.on('modify', (f) => { if (f && (f.path === a1Path() || p6IsArchive(f.path))) a1ReloadSoon(); }));
  P.registerEvent(P.app.vault.on('create', (f) => { if (f && (f.path === a1Path() || p6IsArchive(f.path))) a1ReloadSoon(); }));
  P.registerEvent(P.app.vault.on('delete', (f) => { if (f && (f.path === a1Path() || p6IsArchive(f.path))) a1ReloadSoon(); }));
  P.addCommand({ id: 'open-habits', name: 'Open routines', callback: () => openPageAnyhow('habits') });
  P.addCommand({ id: 'add-habit', name: 'Add a routine (habit or upkeep)', callback: () => new A1HabitModal(P.app, null).open() });
}

/* ----- dialogs ----- */
class A1HabitModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const name = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Gym, haircut, call home', 'aria-label': 'Name', value: o ? o.name : '' });
    const kind = h('select', { class: 'hub-askin', 'aria-label': 'How often', 'data-tip': 'Every N days comes due again after that many days (14 or more is upkeep). A weekly target counts your times each week and builds a streak. A log only keeps a record.' }, h('option', { value: 'log', text: 'Just keep a log' }), h('option', { value: 'every', text: 'Every N days (comes due again)' }), h('option', { value: 'week', text: 'N times a week' }));
    const num = h('input', { type: 'number', min: '1', max: '3650', class: 'hub-askin', 'aria-label': 'Number' });
    const kindSel = h('select', { class: 'hub-askin', 'aria-label': 'Kind', 'data-tip': 'Habits are things you build and streak, like the gym. Upkeep comes due again, like a haircut. Automatic: every 14 days or more is upkeep. Choosing one adds the word habit or upkeep to the line.' }, h('option', { value: '', text: 'Automatic (by how often)' }), h('option', { value: 'habit', text: 'Habit' }), h('option', { value: 'upkeep', text: 'Upkeep' }));
    kindSel.value = o && o.kindSet ? o.kindSet : '';
    kind.value = o && o.perWeek ? 'week' : o && o.every ? 'every' : 'log'; num.value = String(o && o.perWeek ? o.perWeek : o && o.every ? o.every : 30);
    const last = h('input', { type: 'date', class: 'hub-askin hub-datein', max: todayKey(), 'aria-label': 'Last done' });
    const from = h('input', { type: 'date', class: 'hub-askin hub-datein', 'aria-label': 'Start date', value: o && o.start ? o.start : '', 'data-tip': 'Optional. Before this day the routine shows "Starts in N days" and nothing counts as missed. Written as "from YYYY-MM-DD" on its line. Clear it to remove it.' });
    const pause = h('input', { type: 'checkbox', 'aria-label': 'Paused' }); if (o && o.paused) pause.checked = true;
    const numRow = h('label', { class: 'hub-fld2' }, h('span', { text: 'How many' }), num), kindRow = h('label', { class: 'hub-fld2' }, h('span', { text: 'Kind' }), kindSel), lastRow = h('label', { class: 'hub-fld2' }, h('span', { text: 'Last done (optional)' }), last);
    const sync = () => { numRow.classList.toggle('hub-hide', kind.value === 'log'); kindRow.classList.toggle('hub-hide', kind.value !== 'every'); lastRow.classList.toggle('hub-hide', !!o || kind.value === 'log'); if (kind.value === 'week' && +num.value > 14) num.value = '3'; };
    kind.addEventListener('change', () => { if (kind.value === 'week') num.value = '3'; else if (kind.value === 'every' && +num.value < 2) num.value = '30'; sync(); });
    const go = async () => {
      const n = Math.round(Number(num.value)), spec = { paused: pause.checked, start: okDate(from.value) || '' };
      if (kind.value === 'every') { if (!(n >= 1 && n <= 3650)) { toast('Type a number of days between 1 and 3650'); return; } spec.every = n; spec.kindSet = kindSel.value; }
      if (kind.value === 'week') { if (!(n >= 1 && n <= 14)) { toast('Type a number of times between 1 and 14'); return; } spec.perWeek = n; }
      if (!name.value.trim()) { toast('Give it a name'); return; }
      this.close();
      if (o) await a1ApplyEdit(o, name.value, spec); else await a1AddHabit(name.value, spec, kind.value === 'every' ? last.value : '');
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: o ? 'Edit ' + o.name : 'Add a routine' }),
      h('div', { class: 'hub-muted hub-small', text: o ? 'Renaming also renames its log lines in the Habits note.' : 'It becomes one line in your Habits note (Chartroom Hub/Habits.md). You can edit it by hand later.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Name' }), name), h('label', { class: 'hub-fld2' }, h('span', { text: 'How often' }), kind), numRow, kindRow, lastRow, h('label', { class: 'hub-fld2' }, h('span', { text: 'Start date (optional)' }), from),
      o ? h('label', { class: 'hub-fld2 hub-a1-tog' }, pause, h('span', { text: 'Paused (hide it for now)' })) : null,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: o ? 'Save' : 'Add', 'data-tip': 'Writes the line in your Habits note. Undo is offered.', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    sync(); window.setTimeout(() => name.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
class A1LogModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const dt = h('input', { type: 'date', class: 'hub-askin hub-datein', max: todayKey(), value: todayKey(), 'aria-label': 'Day' });
    const note = h('input', { type: 'text', class: 'hub-askin', placeholder: 'What did you do? (optional)', 'aria-label': 'Note' });
    const go = () => { const v = okDate(dt.value); if (!v) { toast('Pick a day'); return; } this.close(); a1LogHabit(o.name, v, note.value); };
    note.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'Log ' + o.name }), h('div', { class: 'hub-muted hub-small', text: 'One new line in your Habits note. The note is optional.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Day' }), dt), h('label', { class: 'hub-fld2' }, h('span', { text: 'Note' }), note),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Log it', 'data-tip': 'Adds the line. Undo is offered.', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    window.setTimeout(() => note.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
const a1EditHabit = (key) => { const o = a1Find(key); if (o) new A1HabitModal(P.app, o).open(); };
const a1RuleWord = (o) => (o.perWeek ? o.perWeek + ' a week' : o.every ? 'every ' + daysWord(o.every) : 'just a log');

/* ----- parts ----- */
/* The quick-log button: one press logs today. When it is already logged, it opens the dialog to add another with a note. */
function a1LogBtn(o, st, flat) {
  return h('button', { class: 'hub-btn' + (st.today ? '' : ' pri') + (flat ? ' flat' : ''), 'aria-label': (st.today ? 'Log again: ' : 'Log today: ') + o.name,
    'data-tip': st.today ? 'Already logged today. Press to add another entry with a note.' : 'Adds today to ' + o.name + ' in your Habits note. Undo is offered.',
    onclick: () => (st.today ? new A1LogModal(P.app, o).open() : a1LogHabit(o.name, todayKey(), '')) }, ico('check'), st.today ? 'Logged today' : 'Log today');
}
/* The last seven days as dots, oldest first. */
function a1Week(o) {
  const set = new Set(o.dates), td = todayKey(), row = h('span', { class: 'hub-a1-week', role: 'img', 'aria-label': 'Last seven days' });
  for (let i = 6; i >= 0; i--) { const k = addDays(td, -i); row.append(h('span', { class: 'hub-a1-d' }, h('span', { class: 'hub-a1-dot' + (set.has(k) ? ' on' : '') + (i === 0 ? ' now' : '') + (o.start && k < o.start ? ' pre' : ''), 'data-tip': D(k).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }) + (o.start && k < o.start ? ': before the start date' : set.has(k) ? ': done' : ': not logged') }), h('i', { text: D(k).toLocaleDateString(undefined, { weekday: 'narrow' }) }))); }
  return row;
}
function a1Heat(o, weeks) {
  const counts = {}; o.log.forEach((x) => { counts[x.d] = (counts[x.d] || 0) + 1; });
  const end = new Date(), dow = (end.getDay() + 6) % 7, start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - dow - (weeks - 1) * 7), grid = h('div', { class: 'hub-heat' });
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d), k = key(day), n = counts[k] || 0;
    if (day > end) { grid.append(h('span', { class: 'c future' })); continue; }
    grid.append(h('span', { class: 'c', 'data-l': n === 0 ? 0 : n === 1 ? 3 : 4, 'data-tip': day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (n ? ': ' + n + (n === 1 ? ' time' : ' times') : ': not logged') }));
  }
  return h('div', { class: 'hub-a1-heatwrap' }, grid);
}
function a1Card(B, o) {
  const st = a1Stats(o), U = (P.ui.a1 = P.ui.a1 || {}), open = !!(U.open = U.open || {})[o.key];
  const card = h('div', { class: 'hub-sec flat hub-a1-card hub-cp-habit hub-w6-card' + (open ? ' open' : ''), 'data-hue': o.paused ? 'stone' : o.every ? 'sage' : 'butter' });
  const chips = h('div', { class: 'ch' }, h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'How you set this habit in the Habits note', text: a1RuleWord(o) }));
  if (st.streak > 1 || (st.streak === 1 && o.perWeek)) chips.append(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': o.perWeek ? 'Weeks in a row that you met your weekly target' : o.every ? 'Times in a row you did it within its rhythm' : 'Days in a row you logged it', text: st.streak + ' ' + st.unit + ' in a row' }));
  if (st.startsIn > 0) chips.append(w6StartChip(o.start, st.startsIn));
  else if (o.perWeek) chips.append(h('span', { class: 'hub-chip', 'data-hue': st.week >= o.perWeek ? 'sage' : 'sky', 'data-tip': 'Times logged this week (it starts again each Monday), against your target', text: st.week + ' of ' + o.perWeek + ' this week' }));
  if (o.every && !o.paused && !st.startsIn) { const s = peopleStates().find((x) => x.id === 'h:' + o.key); if (s) chips.append(dueChip(s)); }
  if (o.paused) chips.append(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: 'paused' }));
  add(chips, lpChip(o));
  const pctR = o.perWeek ? Math.min(1, st.week / o.perWeek) : o.every && o.last ? Math.min(1, Math.max(0, 1 - ((peopleStates().find((x) => x.id === 'h:' + o.key) || {}).d || 0) / o.every)) : Math.min(1, st.month / 30);
  const ringEl = h('span', { class: 'hub-rgw hub-cp-hring', 'data-hue': st.today ? 'sage' : 'butter', 'data-tip': o.perWeek ? st.week + ' of ' + o.perWeek + ' this week' : st.month + ' in the last 30 days' }, progressRing(pctR, 56), h('span', { class: 'n', text: o.perWeek ? st.week + '/' + o.perWeek : String(st.month) }));
  card.append(h('div', { class: 'hub-a1-hd' }, ringEl, h('div', { class: 'who' }, h('div', { class: 'nm', text: o.name }), h('div', { class: 'hub-muted hub-small', text: o.last ? 'Last done ' + rel(o.last) + ' · ' + st.month + ' in the last 30 days' : st.startsIn > 0 ? 'Starts ' + shortDate(o.start) : 'Not logged yet' }), chips),
    a1Week(o), h('div', { class: 'acts' }, o.paused ? null : a1LogBtn(o, st),
      h('button', { class: 'hub-btn flat', 'aria-expanded': String(open), 'data-tip': 'Heat map, recent entries and edit', onclick: () => { U.open[o.key] = !open; P.saveUi(); P.refresh(); } }, open ? 'Hide details' : 'Details', ico('down')))));
  if (open) {
    const rec = h('div', { class: 'hub-a1-recent' });
    o.log.slice(0, 8).forEach((x) => rec.append(h('div', { class: 'hub-a1-ent' }, h('b', { text: shortDate(x.d) }), h('span', { class: 'hub-muted', text: x.note || '' }))));
    if (!o.log.length) rec.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing logged yet.' }));
    card.append(h('div', { class: 'hub-a1-det' }, a1Heat(o, 26), rec,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn', 'data-tip': 'Log this for a past day, with a note', onclick: () => new A1LogModal(P.app, o).open() }, 'Log a day or a note…'),
        h('button', { class: 'hub-btn', 'data-tip': 'Change the name or how often. Edits its line in your Habits note', onclick: () => new A1HabitModal(P.app, o).open() }, ico('pen'), 'Rename or change rhythm'),
        h('button', { class: 'hub-btn flat', 'data-tip': 'Open the Habits note at the first log line', onclick: () => openFilePath(a1Path(), o.log.length ? a1LogLine(o.log[0].d, o.name, o.log[0].note) : null) }, 'Open in note'))));
  }
  return card;
}
function pageHabits(B) {
  const p = h('div', { class: 'hub-page hub-a1-page hub-w6-page ' + w6LayoutClass() }), all = A1.habits, live = all.filter((o) => !o.paused), idle = all.filter((o) => o.paused);
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Habits you build and upkeep that comes round again, logged in one note' }), h('h1', { class: 'hub-title', text: 'Routines' })),
    h('div', { class: 'hub-actions' }, w6LayoutToggle(), h('button', { class: 'hub-btn pri', 'data-tip': 'Adds one line to your Habits note. A habit can have a weekly target. Upkeep (a haircut, a service) comes due again every N days.', onclick: () => new A1HabitModal(P.app, null).open() }, ico('plus'), 'Add a routine'),
      h('button', { class: 'hub-btn', 'data-tip': 'Open Chartroom Hub/Habits.md. Every habit and every log line is plain text you can edit', onclick: async () => { try { await a1Ensure(); await a1Reload(); } catch (e) { /* opens anyway if it exists */ } openFilePath(a1Path(), null); } }, ico('clip'), 'Open the note'))));
  if (!all.length) {
    p.append(h('div', { class: 'hub-sec flat hub-pempty', 'data-hue': 'sage' }, h('h3', { text: 'Nothing tracked yet' }),
      h('p', { class: 'hub-muted', text: 'One note, Chartroom Hub/Habits.md, holds everything: a line for each routine and a dated line each time you do it. Habits are things you build, like the gym with a weekly goal. Upkeep comes due again, like a haircut every 30 days: every 14 days or more counts as upkeep.' }),
      h('pre', { class: 'hub-a1-fmt', text: '- Gym :: 3 a week\n- Haircut :: every 30 days\n\n- 2026-11-13 :: Gym :: legs, 50 minutes' }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add a routine', onclick: () => new A1HabitModal(P.app, null).open() }))));
    return p;
  }
  const hab = live.filter((o) => o.kind !== 'upkeep'), upk = live.filter((o) => o.kind === 'upkeep');
  const today = hab.filter((o) => a1Stats(o).today).length, td = todayKey(), ws = isoWeekStart();
  const weekN = hab.reduce((a, o) => a + o.log.filter((x) => x.d >= ws && x.d <= td).length, 0), best = hab.reduce((m, o) => Math.max(m, a1Stats(o).streak), 0);
  const upDue = upk.filter((o) => { const s = p6State(o); return s && s.d !== null && s.d <= 7 && !s.startsIn; }).length;
  const tile = (n, l, hue, tip) => h('div', { class: 'hub-tile', 'data-hue': hue, 'data-tip': tip }, h('b', { text: n }), h('span', { text: l }));
  const tiles = [];
  if (hab.length) tiles.push(tile(today + ' of ' + hab.length, 'Habits done today', 'sage', 'Habits with at least one log line today'), tile(weekN, 'Entries this week', 'butter', 'Habit log lines since Monday'), tile(best, 'Longest streak', 'rose', 'The best current streak among your habits, in its own unit (days or weeks)'));
  if (upk.length) tiles.push(tile(upDue, 'Upkeep due soon', 'sky', 'Upkeep that is due within the next seven days or already past due. It is a gentle list, not a score.'));
  p.append(h('div', { class: 'hub-tiles hub-ptiles hub-cp-stats hub-w6-tiles' }, tiles));
  if (hab.length) {
    const quick = h('div', { class: 'hub-a1-qlog' });
    hab.forEach((o) => { const st = a1Stats(o); quick.append(h('button', { class: 'hub-chip hub-a1-q' + (st.today ? ' on' : ''), 'data-hue': st.today ? 'sage' : 'stone', 'aria-pressed': String(st.today), 'data-tip': st.today ? o.name + ' is logged today. Press to add another with a note.' : 'Log ' + o.name + ' for today', onclick: () => (st.today ? new A1LogModal(P.app, o).open() : a1LogHabit(o.name, td, '')) }, st.today ? ico('check') : ico('plus'), o.name)); });
    p.append(section({ hue: 'sage', icon: 'check', title: 'Log today', count: today + ' of ' + hab.length, body: quick }));
  }
  const main = h('div', { class: 'hub-colmain hub-cp-habits' });
  if (hab.length) main.append(section({ hue: 'butter', icon: 'pen', title: 'Habits', count: hab.length, body: h('div', { class: 'hub-w6-grid' }, hab.map((o) => a1Card(B, o))) }));
  if (upk.length) main.append(section({ hue: 'sage', icon: 'refresh', title: 'Upkeep', count: upDue ? upDue + ' due soon' : upk.length, body: h('div', { class: 'hub-w6-grid' }, upk.map((o) => p6UpkeepCard(B, o))) }));
  if (idle.length) main.append(section({ hue: 'stone', icon: 'clock', title: 'Paused', count: idle.length, body: h('div', { class: 'hub-w6-grid' }, idle.map((o) => (o.kind === 'upkeep' ? p6UpkeepCard(B, o) : a1Card(B, o)))) }));
  p.append(main, p6NoteTools(B));
  return p;
}
/* Home: the Routines section. Upkeep and routines first (what is due), then one-press chips for the habits without a rhythm. */
function a1HomeDue(B) {
  const dup = inSteps(B), all = routineList().filter((s) => !s.hidden && (s.d !== null || !s.n)).sort(byDue), rs = all.filter((s) => !dup.has(s.id)), dups = all.filter((s) => dup.has(s.id));
  const body = h('div', { class: 'hub-hlist' }), due = rs.filter((s) => s.over).length;
  rs.slice(0, 5).forEach((s) => body.append(h('div', { class: 'hub-hrow' },
    h('div', { class: 'tx' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: (s.last ? 'Last done ' + rel(s.last) : 'Not done yet') + ' · every ' + daysWord(s.cad) })), s.rk === 'upkeep' ? p6DueChip(s) : dueChip(s, true), doneBtn(s, s.rk === 'upkeep' ? 'Done' : 'Mark done'), snoozeMenu(s, { compact: true }))));
  if (dups.length && !rs.length) body.append(alsoNote(dups));
  const hs = A1.habits.filter((o) => !o.paused && !o.every).slice(0, 8);
  if (hs.length) {
    const q = h('div', { class: 'hub-a1-qlog' });
    hs.forEach((o) => { const st = a1Stats(o); q.append(h('button', { class: 'hub-chip hub-a1-q' + (st.today ? ' on' : ''), 'data-hue': st.today ? 'sage' : 'stone', 'aria-pressed': String(st.today), 'data-tip': st.today ? o.name + ' is logged today' + (o.perWeek ? ' (' + st.week + ' of ' + o.perWeek + ' this week)' : '') : 'Log ' + o.name + ' for today. One line is added to your Habits note.', onclick: () => (st.today ? new A1LogModal(P.app, o).open() : a1LogHabit(o.name, todayKey(), '')) }, st.today ? ico('check') : ico('plus'), o.name + (o.perWeek ? ' ' + st.week + '/' + o.perWeek : ''))); });
    body.append(q);
  }
  if (!rs.length && !dups.length && !hs.length) body.append(emptyRow(routineList().length ? 'Nothing is due.' : 'Nothing tracked yet. Add a habit like the gym, or upkeep like a haircut.', h('button', { class: 'hub-btn', text: 'Add one', 'data-tip': 'Adds one line to your Habits note', onclick: () => new A1HabitModal(P.app, null).open() })));
  else if (!rs.length && !dups.length) body.prepend(h('div', { class: 'hub-muted hub-small', text: 'No routine is due.' }));
  return section({ hue: 'sage', icon: 'calcheck', title: 'Routines', count: due ? due + ' due' : null, body: [body, h('div', { class: 'hub-foot' }, h('span', { text: 'Kept in Chartroom Hub/Habits.md' }), h('button', { class: 'hub-btn', 'data-tip': 'Open the Routines page: streaks, heat map, upkeep and details', onclick: () => B.go('habits') }, 'All routines'), h('button', { class: 'hub-btn', 'data-tip': 'Add a habit or upkeep', onclick: () => new A1HabitModal(P.app, null).open() }, ico('plus'), 'Add'))] });
}
(function a1AddHabitsPage() {
  const at = PAGE_DEFS.findIndex((x) => x[0] === 'people');
  PAGE_DEFS.splice(at + 1, 0, ['habits', 'Routines', 'repeat', 'sage', 'Life']);
  PAGE_FN.habits = pageHabits;
})();
TIPS.push({ sel: '.hub-a1-q', tip: 'Log this for today' }, { sel: '.hub-a1-card .nm', tip: 'A habit or upkeep from your Habits note' }, { sel: '.hub-a1-dot', tip: 'One of the last seven days' });
