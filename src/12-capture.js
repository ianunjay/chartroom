/* ---------- smart capture ----------
   One line can become a task: "Call Sam about the quote ~15m !low @fri #sales".
     ~15m or ~1h   how long it takes        !low !med !high   how much energy it needs
     @fri @tomorrow @2026-11-04 @nov5 @+3d  when it is due   #tag   a label (also picks the section)
     t: at the start forces a task.
   A line without ~, ! or @ markers is just a thought and goes to the inbox untouched. */
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTH3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseDue(tok) {
  const t = String(tok).toLowerCase().replace(/^next-?/, ''), now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (t === 'today' || t === 'tod') return key(d);
  if (t === 'tomorrow' || t === 'tmrw' || t === 'tom') { d.setDate(d.getDate() + 1); return key(d); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  let m = /^\+?(\d+)([dw])$/.exec(t);
  if (m) { d.setDate(d.getDate() + (+m[1]) * (m[2] === 'w' ? 7 : 1)); return key(d); }
  const wd = WEEKDAYS.findIndex((x) => t.slice(0, 3) === x && /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*$/.test(t));
  if (wd >= 0) { let add = (wd - d.getDay() + 7) % 7; if (add === 0) add = 7; d.setDate(d.getDate() + add); return key(d); }
  if (t === 'eow') { d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7)); return key(d); }
  m = /^([a-z]{3})[a-z]*-?(\d{1,2})$/.exec(t) || /^(\d{1,2})-?([a-z]{3})[a-z]*$/.exec(t);
  if (m) {
    const mon = MONTH3.indexOf(/^\d/.test(m[1]) ? m[2] : m[1]), day = +(/^\d/.test(m[1]) ? m[1] : m[2]);
    if (mon >= 0 && day >= 1 && day <= 31) { let y = d.getFullYear(); const c = new Date(y, mon, day); if (c < d) y++; return key(new Date(y, mon, day)); }
  }
  return '';
}
/* Plain-words dates, found by simple rules (no AI): tomorrow, yesterday, next week, in 3 days, on friday... */
const DAYNAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const NUMWORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 };
function dateFromToday(offset) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return d; }
function findDatePhrase(text) {
  const t = String(text || ''), now = dateFromToday(0), hits = [];
  const add = (re, fn) => { const m = re.exec(t); if (m) { const r = fn(m); if (r) hits.push({ start: m.index, end: m.index + m[0].length, iso: key(r.d), label: r.label }); } };
  add(/\bday after tomorrow\b/i, () => ({ d: dateFromToday(2), label: 'the day after tomorrow' }));
  add(/\b(?:tomorrow|tmrw)\b/i, () => ({ d: dateFromToday(1), label: 'tomorrow' }));
  add(/\b(?:today|tonight)\b/i, () => ({ d: dateFromToday(0), label: 'today' }));
  add(/\byesterday\b/i, () => ({ d: dateFromToday(-1), label: 'yesterday' }));
  add(/\bnext week\b/i, () => ({ d: dateFromToday(((8 - now.getDay()) % 7) || 7), label: 'next Monday' }));
  add(/\bnext month\b/i, () => ({ d: new Date(now.getFullYear(), now.getMonth() + 1, 1), label: 'the 1st of next month' }));
  add(/\bthis weekend\b/i, () => ({ d: dateFromToday((6 - now.getDay() + 7) % 7), label: 'Saturday' }));
  add(/\bend of (?:the )?week\b/i, () => ({ d: dateFromToday((5 - now.getDay() + 7) % 7), label: 'Friday' }));
  add(/\bend of (?:the )?month\b/i, () => ({ d: new Date(now.getFullYear(), now.getMonth() + 1, 0), label: 'the end of the month' }));
  add(/\bin (\d+|a|an|one|two|three|four|five|six|seven|ten) (day|days|week|weeks)\b/i, (m) => { const n = /^\d+$/.test(m[1]) ? +m[1] : NUMWORD[m[1].toLowerCase()]; return { d: dateFromToday(n * (/^w/i.test(m[2]) ? 7 : 1)), label: 'in ' + m[1] + ' ' + m[2].toLowerCase() }; });
  add(new RegExp('\\b(?:(next|on|this) )?(' + DAYNAMES.join('|') + ')\\b', 'i'), (m) => { const wd = DAYNAMES.indexOf(m[2].toLowerCase()); let off = (wd - now.getDay() + 7) % 7; if (off === 0 || (/^next$/i.test(m[1] || '') && off < 2)) off += 7; return { d: dateFromToday(off), label: (m[1] ? m[1].toLowerCase() + ' ' : '') + DAYNAMES[wd] }; });
  if (!hits.length) return null;
  hits.sort((x, y) => x.start - y.start);
  return hits[0];
}
const dateWords = (iso) => { const n = dayDiff(iso, todayKey()); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : D(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
function parseCapture(text) {
  const out = { text: String(text || '').trim(), min: 0, energy: '', due: '', tag: '', task: false };
  let s = ' ' + out.text + ' ';
  const pre = /^\s*(?:t:|task:)\s*/i.exec(out.text);
  if (pre) { out.task = true; s = ' ' + out.text.slice(pre[0].length) + ' '; }
  s = s.replace(/\s~(\d+(?:\.\d+)?)\s?(m|min|mins|h|hr|hrs)?(?=\s)/i, (_, n, u) => { out.min = /^h/i.test(u || '') ? Math.round(+n * 60) : Math.round(+n); out.task = true; return ' '; });
  s = s.replace(/\s!(low|med|medium|high|l|m|h)(?=\s)/i, (_, e) => { out.energy = { l: 'low', m: 'med', h: 'high', medium: 'med' }[e.toLowerCase()] || e.toLowerCase(); out.task = true; return ' '; });
  s = s.replace(/\s@(\S+)(?=\s)/, (all, tok) => { const d = parseDue(tok); if (!d) return all; out.due = d; out.task = true; return ' '; });
  const nd = findDatePhrase(s);
  if (nd && out.task && !out.due) { out.due = nd.iso; out.dateWord = nd.label; s = s.slice(0, nd.start) + ' ' + s.slice(nd.end); }
  else if (nd && !out.task) out.suggest = { iso: nd.iso, label: nd.label };
  if (out.task) {
    s = s.replace(/(^|\s)#([\w-]+)(?=\s)/, (_, sp, t) => { out.tag = t; return sp; });
    out.text = s.replace(/\s+/g, ' ').trim();
  }
  return out;
}
function describeTask(pc) {
  const bits = [(pc.min || 30) + ' min'];
  if (pc.energy) bits.push(pc.energy + ' energy');
  if (pc.due) bits.push('due ' + dateWords(pc.due) + (Math.abs(dayDiff(pc.due, todayKey())) <= 1 ? ' (' + D(pc.due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ')' : ''));
  if (pc.tag) bits.push('#' + pc.tag);
  return pc.text + ' · ' + bits.join(' · ');
}
/* A tag that matches a heading in the queue note files the task there; otherwise the first real section gets it. */
function sectionFor(tag) {
  const secs = [];
  P.store.tasks.forEach((t) => { if (t.section && secs.indexOf(t.section) < 0) secs.push(t.section); });
  const hit = tag ? secs.find((x) => x.toLowerCase().indexOf(tag.toLowerCase()) >= 0) : null;
  return hit || DECIDE_LATER; /* never the first project in the note: that was why most captures landed under one project. A capture with no matching #tag waits in "Prep" (Decide later) until you file it */
}
const DECIDE_LATER = 'Prep', NO_PROJECT = 'No project';
/* The project picker for a task: Decide later (default), No project, then every section of your queue note. The value '' means Decide later or a #tag match. */
function projectOptions(sel, cur) {
  sel.append(h('option', { value: '', text: 'Decide later (a #tag can pick a project)', selected: !cur ? true : null }));
  sel.append(h('option', { value: NO_PROJECT, text: 'No project', selected: cur === NO_PROJECT ? true : null }));
  const secs = (typeof queueSections === 'function' ? queueSections() : []).filter((s) => s !== DECIDE_LATER && s !== NO_PROJECT);
  secs.concat(cur && cur !== NO_PROJECT && cur !== DECIDE_LATER && secs.indexOf(cur) < 0 ? [cur] : []).forEach((s) => sel.append(h('option', { value: s, text: s, selected: cur === s ? true : null })));
  sel.append(h('option', { value: '__new', text: '+ New project…' }));
}
/* What was just captured, and where it went. Kept in the plugin's data so nothing vanishes after the notice fades. */
function logCapture(e) {
  const R = P.ui.recent || (P.ui.recent = []), id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
  R.unshift(Object.assign({ id, at: new Date().toISOString() }, e)); if (R.length > 30) R.length = 30; P.saveUi();
  return () => { P.ui.recent = (P.ui.recent || []).filter((x) => x.id !== id); P.saveUi(); };
}
async function openFilePath(path, lineText) {
  let f = P.store.fileAt(path);
  if (!f) { const base = String(path || '').split('/').pop().replace(/\.md$/, ''), hit = base ? P.store.findNote(base) : null; if (hit) f = hit.file; } /* renamed or moved since: find it by name */
  if (!f) { toast('That note does not exist yet, or it has been renamed or deleted'); return; }
  let line = 0;
  if (lineText) { try { const ls = (await P.app.vault.cachedRead(f)).split(/\r?\n/), i = ls.indexOf(lineText); if (i >= 0) line = i; } catch (e) { line = 0; } }
  await P.app.workspace.getLeaf(false).openFile(f, line ? { eState: { line } } : undefined);
}
/* The one capture routine, all plain rules and file edits: no AI is involved. A task goes to the queue, a note is created,
   anything else becomes a dated line in the inbox. opts can force the type, the date, minutes, energy, section or category. Always undoable. */
async function captureText(text, opts) {
  const v = String(text || '').trim(), o = opts || {};
  if (!v) return null;
  const qs = !o.as || o.as === 'inbox' ? parseQuoteLine(v) : null; /* "quote: text, author" goes to the Quotes note Chartroom owns */
  if (qs) { try { return await captureQuote(qs); } catch (e) { if (e instanceof ReadOnlyError) return null; throw e; } }
  let pc = parseCapture(v);
  const as = o.as || (pc.task ? 'task' : 'inbox');
  if (as === 'task') {
    if (!pc.task) pc = parseCapture('t: ' + v);
    if (!pc.text) { toast('Add a few words describing the task, not only a date or marker'); return null; }
    const task = { text: pc.text, min: o.min || pc.min, energy: o.energy || pc.energy, due: o.due || pc.due, tag: o.tag || pc.tag };
    task.section = o.section || sectionFor(task.tag);
    const undo = await P.store.addTask(task), undoLog = logCapture({ kind: 'task', text: task.text, path: P.settings.readyPath, line: '- [ ] ' + task.text, due: task.due, section: task.section });
    P.learn('smart'); P.refresh();
    toast('Added to your queue under "' + task.section + '"' + (task.section === DECIDE_LATER ? ' (Decide later)' : '') + ': ' + describeTask(Object.assign({}, pc, task)), async () => { await undo(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.readyPath, null) });
    return { kind: 'task', undo, section: task.section };
  }
  if (as === 'note') {
    const f = await P.store.createNote({ title: v.slice(0, 120), body: safeName(v) === v ? '' : v + '\n', category: o.category || '', status: o.status || '' }), undoLog = logCapture({ kind: 'note', text: f.basename, path: f.path, category: o.category || '' });
    P.refresh();
    toast('Created the note "' + f.basename + '"' + (o.category ? ' in ' + o.category : ''), async () => { await P.app.vault.trash(f, true); P.store.invalidate(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return { kind: 'note', file: f };
  }
  const line = await P.store.appendInbox(v), undoLog = logCapture({ kind: 'inbox', text: v, path: P.settings.inboxPath, line });
  P.refresh();
  toast('Saved to the inbox', async () => { await P.store.removeLine(P.settings.inboxPath, line); await P.store.load(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.inboxPath, line) });
  return { kind: 'inbox', line };
}
/* A live hint under capture boxes: what will happen if you press Enter. */
function captureHint(v) {
  const t = String(v || '').trim();
  if (!t) return 'A thought goes to the inbox. Add ~15m !low @fri to make it a task in your queue.';
  const qs = parseQuoteLine(t); if (qs) return 'Will add a quote' + (qs.who ? ' by ' + qs.who : '') + ' to ' + quotesPath() + '.';
  const pc = parseCapture(t);
  return pc.task ? 'Will add a task: ' + describeTask(pc) : 'Will save to the inbox. Add ~15m !low @fri to make it a task instead.';
}
