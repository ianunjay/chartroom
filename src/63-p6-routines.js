/* ---------- P6: Routines (habits and upkeep), the record size plan, and weekly outcomes kept in a note ----------
   Everything here reads and writes Chartroom's OWN files in the Hub folder: Habits.md, Habits archive YYYY.md and Outcomes.md.
   No note of yours is touched. The plugin is a view layer; the lines in these notes are the data.
   Record size plan (numbers chosen to keep the data file small):
     fine below 2,000 lines and 150 KB, a gentle prompt from there, firm guidance from 5,000 lines or 400 KB.
     Archive moves log lines older than N months into Chartroom Hub/Habits archive YYYY.md (one per year). They are still read, lazily and cached,
     so streaks and last done keep their history. Habit and upkeep definition lines never move. */
const P6_WARN = { lines: 2000, bytes: 150 * 1024 }, P6_HARD = { lines: 5000, bytes: 400 * 1024 };
const p6Kb = (b) => (b < 1024 ? b + ' B' : (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB');
const p6Num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const p6State = (o) => peopleStates().find((x) => x.id === 'h:' + o.key);

/* ----- upkeep: a different card shape and neutral words (no streak, no flames) ----- */
function p6DueChip(s) {
  if (s.startsIn > 0) return w6StartChip(s.start, s.startsIn);
  if (s.d === null || s.quiet) return dueChip(s);
  if (s.d < 0) return h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'It came due on ' + shortDate(s.due) + '. Done starts the next gap. Nothing is lost by being late.', text: 'Due ' + daysWord(-s.d) + ' ago' });
  return h('span', { class: 'hub-chip', 'data-hue': s.d <= 7 ? 'butter' : 'sage', 'data-tip': 'Comes due again on ' + shortDate(s.due), text: s.d === 0 ? 'Due today' : 'Due in ' + daysWord(s.d) });
}
/* The usual gap: the middle value of the gaps between the last ten different days it was done. 0 until it was done twice. */
function p6Gap(o) {
  const ds = o.dates.slice().sort().slice(-11), gaps = [];
  for (let i = 1; i < ds.length; i++) gaps.push(dayDiff(ds[i], ds[i - 1]));
  if (!gaps.length) return 0;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}
function p6UpkeepCard(B, o) {
  const s = o.paused ? null : p6State(o), U = (P.ui.a1 = P.ui.a1 || {}), open = !!(U.open = U.open || {})[o.key], gap = p6Gap(o);
  const card = h('div', { class: 'hub-sec flat hub-a1-card hub-p6-up hub-w6-card' + (open ? ' open' : ''), 'data-hue': o.paused ? 'stone' : 'sage' });
  const chips = h('div', { class: 'ch' }, h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'How you set this in the Habits note. Every 14 days or more is upkeep.', text: 'every ' + daysWord(o.every) }));
  if (s) chips.append(p6DueChip(s));
  if (o.paused) chips.append(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: 'paused' }));
  add(chips, lpChip(o));
  const left = s && s.d !== null ? Math.max(0, s.d) : null;
  const ring = h('span', { class: 'hub-rgw hub-cp-hring', 'data-hue': s && s.over ? 'butter' : 'sage', 'data-tip': left === null ? 'No date yet, so nothing is due. Set the day it was last done.' : left + (left === 1 ? ' day' : ' days') + ' until it is due again. The ring fills as the gap passes.' }, progressRing(s ? s.pct : 0, 56), h('span', { class: 'n', text: left === null ? '-' : String(left) }));
  const sub = o.last ? 'Last done ' + rel(o.last) + (gap ? ' · usual gap ' + daysWord(gap) : '') : s && s.startsIn > 0 ? 'Starts ' + shortDate(o.start) : 'Not done yet';
  card.append(h('div', { class: 'hub-a1-hd' }, ring, h('div', { class: 'who' }, h('div', { class: 'nm', text: o.name }), h('div', { class: 'hub-muted hub-small', text: sub }), chips),
    h('div', { class: 'acts' }, s ? doneBtn(s, 'Done', { text: true, pri: true }) : null, s ? snoozeMenu(s, { compact: true }) : null,
      h('button', { class: 'hub-btn flat', 'aria-expanded': String(open), 'data-tip': 'Recent times and edit', onclick: () => { U.open[o.key] = !open; P.saveUi(); P.refresh(); } }, open ? 'Hide details' : 'Details', ico('down')))));
  if (open) {
    const rec = h('div', { class: 'hub-a1-recent' });
    o.log.slice(0, 8).forEach((x) => rec.append(h('div', { class: 'hub-a1-ent' }, h('b', { text: shortDate(x.d) }), h('span', { class: 'hub-muted', text: (x.arch ? 'from an archive note ' : '') + (x.note || '') }))));
    if (!o.log.length) rec.append(h('div', { class: 'hub-muted hub-small', text: 'Not done yet.' }));
    card.append(h('div', { class: 'hub-a1-det' }, rec,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn', 'data-tip': 'Record a past day, with a note', onclick: () => new A1LogModal(P.app, o).open() }, 'Log a day or a note…'),
        h('button', { class: 'hub-btn', 'data-tip': 'Change the name or how often. Edits its line in your Habits note', onclick: () => new A1HabitModal(P.app, o).open() }, ico('pen'), 'Rename or change rhythm'),
        h('button', { class: 'hub-btn flat', 'data-tip': 'Open the Habits note at the latest line', onclick: () => openFilePath(a1Path(), o.log.length && !o.log[0].arch ? a1LogLine(o.log[0].d, o.name, o.log[0].note) : null) }, 'Open in note'))));
  }
  return card;
}

/* ----- record size: measured, shown, and acted on ----- */
function p6Measure(raw, ms) {
  let bytes = String(raw || '').length;
  try { bytes = new TextEncoder().encode(String(raw || '')).length; } catch (e) { /* characters stand in for bytes */ }
  const lines = (String(raw || '').match(/^\s*[-*]\s/gm) || []).length;
  return { lines, bytes, ms, level: lines >= P6_HARD.lines || bytes >= P6_HARD.bytes ? 'hard' : lines >= P6_WARN.lines || bytes >= P6_WARN.bytes ? 'warn' : 'ok' };
}
const p6Cfg = () => { const U = P.ui; U.p6 = U.p6 || {}; if (!(U.p6.archMonths >= 1)) U.p6.archMonths = 12; return U.p6; };
const p6IsArchive = (path) => typeof path === 'string' && path.indexOf(hubPath('Habits archive ')) === 0 && /\d{4}\.md$/.test(path);
const p6ArchPath = (year) => hubPath('Habits archive ' + year + '.md');
const P6ARCH = { files: new Map(), busy: false };
const p6ArchiveLogs = () => { const out = []; P6ARCH.files.forEach((v) => v.logs.forEach((x) => out.push(x))); return out; };
const p6ArchiveFiles = () => (P.app.vault.getMarkdownFiles ? P.app.vault.getMarkdownFiles() : []).filter((f) => p6IsArchive(f.path));
/* Reads archive notes that are new or changed (by size and modified time) and merges their lines in. Unchanged ones are not read again. */
async function p6LoadArchives() {
  if (P6ARCH.busy) return;
  P6ARCH.busy = true;
  try {
    const files = p6ArchiveFiles(), seen = new Set(files.map((f) => f.path));
    let changed = false;
    P6ARCH.files.forEach((v, k) => { if (!seen.has(k)) { P6ARCH.files.delete(k); changed = true; } });
    for (const f of files) {
      const sig = f.stat ? f.stat.mtime + ':' + f.stat.size : '', old = P6ARCH.files.get(f.path);
      if (old && old.sig === sig && sig) continue;
      if (old && !sig) continue; /* no stat to compare: kept until the archive action or a reload clears the cache */
      const txt = await P.app.vault.read(f);
      P6ARCH.files.set(f.path, { sig, logs: a1Lines(txt).filter((x) => x && x.log).map((x) => ({ name: x.name, d: x.d, note: x.note })) });
      changed = true;
    }
    if (changed) { const t0 = Date.now(); A1.habits = a1Build(A1.raw, p6ArchiveLogs()); if (A1.size) A1.size.ms = Math.max(A1.size.ms, Date.now() - t0); pplTouch(); P.refresh(); }
  } catch (e) { console.error(NAME() + ' could not read the habit archives', e); }
  P6ARCH.busy = false;
}
const p6ArchHeader = (year) => '# Habits archive ' + year + '\n\nLog lines moved here from Chartroom Hub/Habits.md by Chartroom to keep that note small. Chartroom still reads this note for streaks and last done. You can edit it by hand, or move a line back to the Log in Chartroom Hub/Habits.md.\n\n## Log\n';
function p6Cutoff(months) { const d = new Date(); d.setMonth(d.getMonth() - months); return key(d); }
/* The log lines older than the cutoff, as { line, d, year }. */
function p6OldLines(txt, cutoff) {
  const ls = String(txt || '').replace(/\r/g, '').split('\n'), px = a1Lines(ls.join('\n')), out = [];
  ls.forEach((l, i) => { const x = px[i]; if (x && x.log && x.d < cutoff) out.push({ line: l, d: x.d, year: x.d.slice(0, 4) }); });
  return out;
}
async function p6DoArchive(months) {
  const cutoff = p6Cutoff(months), f = P.store.fileAt(a1Path());
  if (!f) return;
  const moved = p6OldLines(await P.app.vault.read(f), cutoff);
  if (!moved.length) { toast('Nothing in the log is older than ' + months + ' months.'); return; }
  const years = Array.from(new Set(moved.map((m) => m.year))).sort();
  const ok = await guardedSave('p6archive', async () => {
    for (const y of years) {
      const path = p6ArchPath(y), mine = moved.filter((m) => m.year === y).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).map((m) => m.line), af = P.store.fileAt(path);
      if (af) await P.app.vault.process(af, (t) => t.replace(/\s*$/, '\n') + mine.join('\n') + '\n');
      else await P.app.vault.create(path, p6ArchHeader(y) + mine.join('\n') + '\n');
    }
    const want = new Map(); moved.forEach((m) => want.set(m.line, (want.get(m.line) || 0) + 1));
    await P.app.vault.process(f, (t) => t.split('\n').filter((l) => { const n = want.get(l); if (n > 0 && /^\s*[-*]\s+\d{4}-\d{2}-\d{2}/.test(l)) { want.set(l, n - 1); return false; } return true; }).join('\n')); /* only exact log lines, once each */
    return true;
  });
  if (!ok) return;
  P6ARCH.files.clear(); await a1Reload();
  toast('Moved ' + moved.length + ' log lines older than ' + months + ' months to ' + years.map((y) => 'Habits archive ' + y).join(' and ') + '.', () => p6UndoArchive(moved, years), { label: 'Open', run: () => openFilePath(p6ArchPath(years[years.length - 1]), null) });
}
/* Undo puts the lines back at the end of the Log and takes them out of the archive notes. It never replaces either note, so edits made since are kept. */
async function p6UndoArchive(moved, years) {
  try {
    const f = P.store.fileAt(a1Path());
    await P.app.vault.process(f, (t) => t.replace(/\s*$/, '\n') + moved.map((m) => m.line).join('\n') + '\n');
    for (const y of years) {
      const af = P.store.fileAt(p6ArchPath(y)); if (!af) continue;
      const want = new Map(); moved.filter((m) => m.year === y).forEach((m) => want.set(m.line, (want.get(m.line) || 0) + 1));
      await P.app.vault.process(af, (t) => t.split('\n').filter((l) => { const n = want.get(l); if (n > 0) { want.set(l, n - 1); return false; } return true; }).join('\n'));
    }
    P6ARCH.files.clear(); await a1Reload(); toast('Put ' + moved.length + ' log lines back in the Habits note.');
  } catch (e) { toast('Could not undo: ' + a1Err(e)); }
}
class P6ArchiveModal extends Modal {
  constructor(app, months) { super(app); this.months = months; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, months = this.months; el.empty(); el.addClass('hub-peek');
    const f = P.store.fileAt(a1Path()), cutoff = p6Cutoff(months);
    const go = h('button', { class: 'hub-btn pri', text: 'Move to archive', 'data-tip': 'Moves the lines, with Undo. Streaks and last done keep reading the archive notes', onclick: () => { this.close(); p6DoArchive(months); } });
    add(el, [h('h2', { text: 'Archive log lines older than ' + months + ' months' }), h('div', { class: 'hub-muted hub-small', text: 'Reading the note...' }), h('div', { class: 'hub-chips' }, go, h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    go.disabled = true;
    const note = el.querySelector('.hub-muted');
    (f ? P.app.vault.read(f) : Promise.resolve('')).then((txt) => {
      const old = p6OldLines(txt, cutoff), yrs = Array.from(new Set(old.map((m) => m.year))).sort();
      note.textContent = old.length ? old.length + ' log lines dated before ' + cutoff + ' move from Chartroom Hub/Habits.md to ' + yrs.map((y) => 'Chartroom Hub/Habits archive ' + y + '.md').join(' and ') + '. Habit and upkeep lines stay. Streaks and last done still count the archived lines. Undo puts them back.' : 'Nothing in the log is older than ' + months + ' months, so there is nothing to move.';
      go.disabled = !old.length; go.textContent = old.length ? 'Move ' + old.length + ' lines' : 'Nothing to move';
    }).catch(() => { note.textContent = 'Could not read the Habits note.'; });
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- the explanation block in Chartroom Hub/Habits.md: added only by one visible action, with Undo ----- */
const p6HasExplain = () => String(A1.raw || '').indexOf(A1_EXPLAIN_MARK) >= 0;
async function p6AddExplain() {
  const f = P.store.fileAt(a1Path());
  if (!f) { toast('The Habits note does not exist yet. Add a routine first and it is created with the explanation.'); return; }
  let did = false;
  await guardedSave('p6explain', async () => {
    await P.app.vault.process(f, (t) => {
      if (t.indexOf(A1_EXPLAIN_MARK) >= 0) return t;
      let at = 0;
      if (/^---\r?\n/.test(t)) { const m = /\r?\n---[ \t]*(?:\r?\n|$)/.exec(t.slice(3)); if (m) at = 3 + m.index + m[0].length; }
      did = true;
      return t.slice(0, at) + A1_EXPLAIN + '\n\n' + t.slice(at);
    });
    return true;
  });
  await a1Reload();
  if (!did) { toast('The explanation is already in the note.'); return; }
  toast('Added a short explanation to the top of Chartroom Hub/Habits.md.', async () => {
    try { await P.app.vault.process(f, (t) => t.replace(A1_EXPLAIN + '\n\n', '').replace(A1_EXPLAIN, '')); await a1Reload(); } catch (e) { toast('Could not undo: ' + a1Err(e)); }
  }, { label: 'Open', run: () => openFilePath(a1Path(), null) });
}

/* The block under the Routines page: where the data lives, record size, archive. */
function p6NoteTools(B) {
  const z = A1.size || p6Measure(A1.raw, 0), C = p6Cfg(), arch = Array.from(P6ARCH.files.values()).reduce((a, v) => a + v.logs.length, 0);
  const hue = z.level === 'hard' ? 'rose' : z.level === 'warn' ? 'butter' : 'sage', word = z.level === 'hard' ? 'Too large' : z.level === 'warn' ? 'Getting large' : 'Fine';
  const tip = 'Chartroom reads the whole Habits note each time it changes. Up to about ' + p6Num(P6_WARN.lines) + ' lines or ' + p6Kb(P6_WARN.bytes) + ' it reads in a few milliseconds. From there it is worth archiving old log lines, and from ' + p6Num(P6_HARD.lines) + ' lines or ' + p6Kb(P6_HARD.bytes) + ' you should. Archived lines still count for streaks and last done.';
  const months = h('select', { class: 'hub-askin hub-p6-months', 'aria-label': 'Archive lines older than', 'data-tip': 'Log lines older than this move to an archive note. Habit and upkeep lines never move.' }, [3, 6, 12, 24].map((m) => h('option', { value: String(m), text: m + ' months' })));
  months.value = String(C.archMonths); months.addEventListener('change', () => { C.archMonths = +months.value; P.saveUi(); });
  const rows = [h('div', { class: 'hub-p6-row' }, h('span', { class: 'hub-p6-lbl', 'data-tip': tip, text: 'Record size' }), h('span', { class: 'hub-p6-val', 'data-tip': tip, text: p6Num(z.lines) + ' lines · ' + p6Kb(z.bytes) + ' · read in ' + (z.ms < 1 ? 'under 1' : z.ms) + ' ms' }), h('span', { class: 'hub-chip', 'data-hue': hue, 'data-tip': tip, text: word }))];
  if (z.level !== 'ok') rows.push(h('div', { class: 'hub-muted hub-small', text: z.level === 'hard' ? 'This note is big enough to slow the Routines page down. Archive the old log lines below.' : 'No hurry. When you want to keep the note light, archive the older log lines below.' }));
  if (arch) rows.push(h('div', { class: 'hub-muted hub-small', text: arch + ' older log lines are read from Chartroom Hub/Habits archive notes.' }));
  rows.push(h('div', { class: 'hub-p6-row' }, h('span', { class: 'hub-p6-lbl', text: 'Archive older than' }), months,
    h('button', { class: 'hub-btn' + (z.level === 'ok' ? '' : ' pri'), 'data-tip': 'Shows what will move and asks first. Lines go to Chartroom Hub/Habits archive YYYY.md. Undo is offered.', onclick: () => new P6ArchiveModal(P.app, C.archMonths).open() }, ico('clock'), 'Archive...')));
  if (A1.raw && !p6HasExplain()) rows.push(h('div', { class: 'hub-p6-row' }, h('span', { class: 'hub-muted hub-small hub-p6-grow', text: 'The note has no short explanation of its format yet.' }),
    h('button', { class: 'hub-btn', 'data-tip': 'Adds a short block at the top of Chartroom Hub/Habits.md saying how the lines work and that Dataview is not needed. Nothing else in the note changes. Undo is offered.', onclick: () => p6AddExplain() }, ico('plus'), 'Add explanation to the note')));
  return h('div', { class: 'hub-sec flat hub-p6-tools', 'data-hue': 'stone' }, h('h3', { text: 'Where this lives' }), h('div', { class: 'hub-muted hub-small', text: 'Everything here is lines in Chartroom Hub/Habits.md. Chartroom reads them itself and does not need Dataview.' }), rows);
}

/* ---------- weekly outcomes: lines in Chartroom Hub/Outcomes.md ----------
   One section per week, newest first:  ## Week of 2026-11-16  then up to three lines  - the outcome :: tag
   The tag has no # on purpose, so this note adds nothing to your tag list. Tasks tagged #tag still fill the bar. */
const OUT_FILE = 'Outcomes.md';
const P6OUT = { weeks: {}, startDay: 1, ready: false, q: Promise.resolve(), last: '', busy: 0 };
const p6OutPath = () => hubPath(OUT_FILE);
const p6OutClean = (s) => String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').replace(/\s*::\s*/g, ' : ').trim().slice(0, 300);
const OUT_MAX = 6; /* v8h: up to six outcomes a week (it was three) */
const OUT_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/* A line is:  - the outcome :: tag :: source=manual target=5 done=2 prop=Mood value=calm   (everything after the tag is optional) */
function p6OutExtras(str) {
  const x = {}; String(str || '').replace(/(\w+)=("[^"]*"|\S+)/g, (m, k, v) => { x[k.toLowerCase()] = v.replace(/^"|"$/g, ''); return m; });
  return { source: ['manual', 'property'].indexOf(x.source) >= 0 ? x.source : 'tasks', target: Math.max(0, Math.min(999, parseInt(x.target, 10) || 0)), done: Math.max(0, Math.min(999, parseInt(x.done, 10) || 0)), prop: String(x.prop || '').slice(0, 60), val: String(x.value || '').slice(0, 60) };
}
function p6OutParse(txt) {
  const weeks = {}; let cur = null;
  String(txt || '').replace(/\r/g, '').split('\n').forEach((ln) => {
    const hd = /^#{1,6}\s+Week of (\d{4}-\d{2}-\d{2})\s*$/i.exec(ln.trim());
    if (hd) { cur = okDate(hd[1]); if (cur && !weeks[cur]) weeks[cur] = []; return; }
    if (/^#{1,6}\s/.test(ln.trim())) { cur = null; return; }
    const b = /^\s*[-*]\s+(.+?)\s*$/.exec(ln);
    if (!cur || !b || weeks[cur].length >= OUT_MAX) return;
    const parts = b[1].split(' :: '), text = (parts[0] || '').trim(), tg = parts.length > 1 ? slugTag(parts[1]).slice(0, 24) : '';
    if (!text) return;
    const used = new Set(weeks[cur].map((o) => o.tag)); let tag = tg || slugTag(text.split(/\s+/).slice(0, 2).join('-')).slice(0, 24) || 'outcome' + (weeks[cur].length + 1), n = 2; const base = tag;
    while (used.has(tag)) tag = base.slice(0, 21) + '-' + (n++);
    weeks[cur].push(Object.assign({ id: 'o' + (weeks[cur].length + 1), text, tag }, p6OutExtras(parts.slice(2).join(' :: '))));
  });
  Object.keys(weeks).forEach((k) => { if (!weeks[k].length) delete weeks[k]; });
  return weeks;
}
/* The day a week starts on, from the line "Week starts on: Monday" in the note. Monday when it is missing. */
function p6OutStartDay(txt) {
  const m = /^\s*Week starts on:\s*([A-Za-z]+)/im.exec(String(txt || '')); if (!m) return 1;
  const i = OUT_DAYS.findIndex((d) => d.toLowerCase() === m[1].toLowerCase()); return i < 0 ? 1 : i;
}
function p6OutLine(o) {
  const ex = []; if (o.source && o.source !== 'tasks') ex.push('source=' + o.source); if (o.target > 0) ex.push('target=' + o.target); if (o.source === 'manual' && o.done > 0) ex.push('done=' + o.done);
  if (o.source === 'property') { if (o.prop) ex.push('prop=' + (/\s/.test(o.prop) ? '"' + o.prop + '"' : o.prop)); if (o.val) ex.push('value=' + (/\s/.test(o.val) ? '"' + o.val + '"' : o.val)); }
  return '- ' + p6OutClean(o.text) + ' :: ' + o.tag + (ex.length ? ' :: ' + ex.join(' ') : '');
}
function p6OutText(weeks) {
  const ks = Object.keys(weeks || P6OUT.weeks).filter((k) => (weeks || P6OUT.weeks)[k].length).sort().reverse(), src = weeks || P6OUT.weeks;
  return '# Weekly outcomes\n\nA few results that would make a week a win, one section per week, newest first. Each line is the outcome, then `::` and the tag that tasks carry (add it to a task with a #) so Chartroom can show progress. After the tag you can add `source=manual` (you tick it yourself) or `source=property prop=Name` (notes you wrote that week with that property), and `target=5`. Chartroom writes this note from Home and the Guided review. You can edit it by hand.\n\nWeek starts on: ' + OUT_DAYS[P6OUT.startDay == null ? 1 : P6OUT.startDay] + '\n\n'
    + ks.map((k) => '## Week of ' + k + '\n' + src[k].map(p6OutLine).join('\n') + '\n').join('\n');
}
/* Reads for weekOutcomes. Until the note is read (or if migration could not finish) the old plugin data answers, so nothing flashes empty. */
const p6OutGet = (wk) => (P6OUT.ready ? P6OUT.weeks[wk] : (P.ui.outcomes || {})[wk]) || [];
function p6OutPut(wk, arr) {
  const list = Array.isArray(arr) ? arr.filter((o) => o && o.text) : [];
  if (!P6OUT.ready) { if (list.length) P.ui.outcomes[wk] = list; else delete P.ui.outcomes[wk]; P.saveUi(); return; }
  if (list.length) P6OUT.weeks[wk] = list; else delete P6OUT.weeks[wk];
  p6OutSave();
}
/* Writes happen one after another, each from the latest state, so quick edits never overwrite each other. */
function p6OutSave() {
  P6OUT.busy++;
  P6OUT.q = P6OUT.q.then(async () => {
    try { const t = p6OutText(); await hubWrite(OUT_FILE, t); P6OUT.last = t; }
    catch (e) { console.error(NAME() + ' could not save outcomes', e); toast('Could not save the outcomes to Chartroom Hub/Outcomes.md: ' + a1Err(e)); }
    P6OUT.busy--;
  });
  return P6OUT.q;
}
const p6OutReload = debounce(async () => {
  try {
    if (!P6OUT.ready || P6OUT.busy) return;
    const f = P.store.fileAt(p6OutPath()), txt = f ? await P.app.vault.read(f) : '';
    if (txt === P6OUT.last) return; /* our own write coming back */
    P6OUT.weeks = p6OutParse(txt); P6OUT.startDay = p6OutStartDay(txt); P6OUT.last = txt; P.refresh();
  } catch (e) { console.error(NAME() + ' could not read the outcomes note', e); }
}, 400);
/* One time: weeks kept in Chartroom's data move into the note. The old data is cleared only after the note is written, and Undo brings it back. */
async function p6OutMigrate(old, wks) {
  const moved = wks.filter((k) => !P6OUT.weeks[k]);
  moved.forEach((k) => { P6OUT.weeks[k] = old[k].map((o, i) => ({ id: 'o' + (i + 1), text: String(o.text || ''), tag: slugTag(o.tag) || 'outcome' + (i + 1) })).filter((o) => o.text).slice(0, 3); });
  const text = p6OutText(); await hubWrite(OUT_FILE, text); P6OUT.last = text;
  const backup = JSON.parse(JSON.stringify(old)); P.ui.outcomes = {}; P.saveUi();
  toast('Moved ' + wks.length + (wks.length === 1 ? ' week' : ' weeks') + ' of outcomes from Chartroom\'s data into Chartroom Hub/Outcomes.md, where you can edit them.', async () => {
    try {
      moved.forEach((k) => { delete P6OUT.weeks[k]; });
      P6OUT.ready = false; P.ui.outcomes = backup; (P.ui.p6 = P.ui.p6 || {}).outKeep = true; P.saveUi();
      const t = p6OutText(); await hubWrite(OUT_FILE, t); P6OUT.last = t;
      P.refresh(); toast('Outcomes are back in Chartroom\'s data. Run the command "Move weekly outcomes into a note" to move them again.');
    } catch (e) { toast('Could not undo: ' + a1Err(e)); }
  }, { label: 'Open', run: () => openFilePath(p6OutPath(), null) });
}
async function p6OutBoot(force) {
  try {
    const f = P.store.fileAt(p6OutPath()), txt = f ? await P.app.vault.read(f) : '';
    P6OUT.weeks = p6OutParse(txt); P6OUT.startDay = p6OutStartDay(txt); P6OUT.last = txt;
    const C = (P.ui.p6 = P.ui.p6 || {}), old = P.ui.outcomes || {}, wks = Object.keys(old).filter((k) => Array.isArray(old[k]) && old[k].length);
    if (force) C.outKeep = false;
    if (wks.length && C.outKeep) { P6OUT.ready = false; return; } /* you undid the move: the outcomes stay in Chartroom's data until you ask again */
    if (wks.length) await p6OutMigrate(old, wks);
    else if (Object.keys(old).length) { P.ui.outcomes = {}; P.saveUi(); }
    P6OUT.ready = true; P.refresh();
  } catch (e) { P6OUT.ready = false; console.error(NAME() + ' could not move outcomes into a note, they stay in Chartroom\'s data', e); }
}
function p6Boot() {
  p6OutBoot();
  P.registerEvent(P.app.vault.on('modify', (f) => { if (f && f.path === p6OutPath()) p6OutReload(); }));
  P.registerEvent(P.app.vault.on('create', (f) => { if (f && f.path === p6OutPath()) p6OutReload(); }));
  P.addCommand({ id: 'move-outcomes', name: 'Move weekly outcomes into a note', callback: () => p6OutBoot(true) });
}

/* ---------- W6: Routines layout (cards grid or list) and the start-date chip ----------
   The layout choice is the only thing stored in plugin data (P.ui.p6.layout). Routines and their dates stay lines in Chartroom Hub/Habits.md. */
const w6Layout = () => (p6Cfg().layout === 'list' ? 'list' : 'grid');
const w6LayoutClass = () => 'hub-w6-lay-' + w6Layout();
function w6StartChip(start, n) {
  return h('span', { class: 'hub-chip hub-w6-start', 'data-hue': 'sky', 'data-tip': 'Starts on ' + shortDate(start) + '. Until then nothing counts as missed or due. You can still log it.', text: 'Starts in ' + daysWord(n) });
}
function w6LayoutToggle() {
  const cur = w6Layout(), mk = (v, label, icon, tip) => h('button', { class: 'hub-btn flat hub-w6-opt' + (cur === v ? ' on' : ''), 'aria-pressed': String(cur === v), 'data-tip': tip, onclick: () => { if (cur === v) return; p6Cfg().layout = v; P.saveUi(); P.refresh(); } }, ico(icon), label);
  return h('div', { class: 'hub-w6-toggle', role: 'group', 'aria-label': 'Routines layout' }, mk('grid', 'Cards', 'cards', 'Show routines as compact cards side by side. Remembered.'), mk('list', 'List', 'list', 'Show routines one per row. Remembered.'));
}
