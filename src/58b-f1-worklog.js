/* ---------- Work log, wins and brag sheet (prefix f1) ----------
   Everything lives in notes:
   - an Achievement is a note: category Events, type Achievements, plain properties date, impact (one sentence), outcome (one sentence);
   - a day's log is one line under "## Log" in the weekly work note: "- 2026-11-13 Shipped the fix #win (impact:: fewer steps) (outcome:: approved)";
   - the older "### date, Did / Shipped, Result" blocks of the weekly work tracker are read too.
   Weekly, monthly and quarterly views read these. Summaries are new notes. Chartroom's data holds no work text.
   Sentences go in properties only for impact and outcome, on Achievement notes and project notes. */
const f1U = () => (P.ui.f1 = Object.assign({ winTo: 'line', remind: { done: {}, snooze: {}, src: { events: true, birthdays: true, tasks: true }, noticed: '', showAll: false } }, P.ui.f1));
let F1_DAY = ''; /* the day chosen in the week strip of the Work log; empty shows the whole week */
const F1_PERIODS = [['w', 'This week'], ['m', 'This month'], ['q', 'This quarter'], ['y', 'This year']];
function f1Range(per, ref) {
  const td = ref || todayKey(), d = D(td);
  if (per === 'w') { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const e = new Date(s); e.setDate(s.getDate() + 6); return [key(s), key(e)]; }
  if (per === 'm') return [key(new Date(d.getFullYear(), d.getMonth(), 1)), key(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  if (per === 'q') { const q = Math.floor(d.getMonth() / 3); return [key(new Date(d.getFullYear(), q * 3, 1)), key(new Date(d.getFullYear(), q * 3 + 3, 0))]; }
  return [d.getFullYear() + '-01-01', d.getFullYear() + '-12-31'];
}
function f1PeriodTitle(per) {
  const td = todayKey(), y = td.slice(0, 4);
  if (per === 'w') return 'Work summary ' + y + '-W' + pad(isoWeek(D(td)));
  if (per === 'm') return 'Work summary ' + td.slice(0, 7);
  if (per === 'q') return 'Brag sheet ' + y + '-Q' + (Math.floor(D(td).getMonth() / 3) + 1);
  return 'Brag sheet ' + y;
}
const f1One = (s) => String(s == null ? '' : s).replace(/\s*\n\s*/g, ' ').trim();
const f1Yaml = (s) => JSON.stringify(f1One(s)); /* a double quoted string is valid YAML, so colons and quotes in a sentence cannot break the property */

/* ----- reading ----- */
const F1_FIELD_RX = /[([]\s*(\w+)::\s*([^)\]]*)[)\]]/g;
function f1WeeklyNote() {
  const S = P.settings, wk = f1Range('w')[0];
  const c = P.store.notes().filter((n) => inFolder(n, S.workFolder) && (WEEKLY_WORK_RX.test(n.t) || n.tg.indexOf('weeklytodo') >= 0 || n.tg.indexOf('weekly-work-tracker') >= 0 || n.ty.indexOf('Recaps') >= 0)).sort((a, b) => (a.cr < b.cr ? 1 : -1));
  return c.find((n) => n.cr >= addDays(wk, -6)) || c[0] || null;
}
/* Lines of one note that are log entries. date falls back to the note's own date. */
function f1ParseNote(n, text) {
  const out = [], fmEnd = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text), body = fmEnd ? text.slice(fmEnd[0].length) : text;
  const dflt = okDate((n.x.date || [])[0]) || n.cr;
  let inLog = false, blockDate = '', block = null;
  const flush = () => { if (block && block.did) out.push({ date: block.date, text: block.did, impact: block.result || block.solved || '', outcome: '', win: true, note: n, kind: 'Log' }); block = null; };
  body.split(/\r?\n/).forEach((ln) => {
    const hm = /^(#{1,6})\s+(.*)$/.exec(ln);
    if (hm) {
      flush(); inLog = /^(work )?log$|^wins?$|^daily log$/i.test(hm[2].replace(/[^\w ]/g, '').trim());
      const dm = /(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})/.exec(hm[2]) || null;
      blockDate = dm ? okDate(key(new Date(dm[1] + ' ' + dm[2] + ' ' + dm[3]))) : okDate(hm[2].replace(/^\W+/, ''));
      if (blockDate && /📅|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]{3}/.test(hm[2])) block = { date: blockDate, did: '', result: '', solved: '' }; else block = null;
      return;
    }
    const bm = /^\s*[-*]\s+\*\*([^*:]+):\*\*\s*(.*)$/.exec(ln);
    if (block && bm) { const k = bm[1].toLowerCase(); if (/did|shipped/.test(k)) block.did = bm[2]; else if (/result/.test(k)) block.result = bm[2]; else if (/solved/.test(k)) block.solved = bm[2]; return; }
    const m = /^\s*[-*]\s+(?:\[.\]\s+)?(.*\S)\s*$/.exec(ln);
    if (!m) return;
    let t = m[1], win = /(^|\s)#win\b/.test(t); const f = {};
    t = t.replace(F1_FIELD_RX, (_, k, v) => { f[k.toLowerCase()] = v.trim(); return ''; });
    if (f.win || f.impact || f.outcome) win = true;
    if (!inLog && !win) return;
    const dm = /^(\d{4}-\d{2}-\d{2})\s*[:\-–]?\s*/.exec(t); let date = dflt;
    if (dm) { date = okDate(dm[1]) || date; t = t.slice(dm[0].length); } else if (blockDate && !block) date = blockDate;
    t = f1One(t.replace(/(^|\s)#win\b/g, ' '));
    if (!t && f.win && f.win !== 'yes' && f.win !== 'true' && f.win !== '1') t = f.win;
    if (t) out.push({ date, text: t, impact: f.impact || '', outcome: f.outcome || '', win, note: n, kind: 'Log' });
  });
  flush();
  return out;
}
function f1Achievements() {
  return P.store.notes().filter((n) => n.ty.indexOf('Achievements') >= 0).map((n) => ({ date: okDate((n.x.date || [])[0]) || n.cr, text: n.t, impact: (n.x.impact || []).join(', '), outcome: (n.x.outcome || []).join(', '), win: true, note: n, kind: 'Achievement' }));
}
let F1_CACHE = null;
/* All entries: log lines from the work folder, the weekly tracker blocks, the Work log note, and Achievement notes. Cached until the index changes. */
function f1Entries() {
  const sig = weaveSig() + ':' + P.store.notes().length;
  if (F1_CACHE && F1_CACHE.sig === sig) return F1_CACHE.out;
  const S = P.settings, out = f1Achievements(), docs = P.search.docs;
  P.store.notes().forEach((n) => {
    if (n.ty.indexOf('Achievements') >= 0) return;
    if (!(inFolder(n, S.workFolder) || n.tg.indexOf('weekly-work-tracker') >= 0)) return;
    const d = docs.get(n.path); if (!d || d.text.indexOf('- ') < 0) return;
    f1ParseNote(n, d.text).forEach((e) => out.push(e));
  });
  const ownPath = normalizePath(P.settings.folder + '/Work log.md'), own = docs.get(ownPath), ownFile = P.store.fileAt(ownPath);
  if (own && ownFile) f1ParseNote({ path: ownPath, t: 'Work log', cr: todayKey(), x: {}, file: ownFile, tg: [] }, own.text).forEach((e) => out.push(e));
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  F1_CACHE = { sig, out };
  return out;
}
const f1In = (e, r) => e.date >= r[0] && e.date <= r[1];
function f1Finished(r) {
  const S = P.settings; if (!S.workFolder) return [];
  return P.store.notes().filter((n) => inFolder(n, S.workFolder) && isDoneStatus(n.s) && n.ty.indexOf('Achievements') < 0 && n.md >= r[0] && n.md <= r[1] && !WEEKLY_WORK_RX.test(n.t));
}

/* ----- writing ----- */
async function f1OwnLog() { return P.store.ensureFile(P.settings.folder + '/Work log.md', '---\ncategories:\n  - "[[Journal]]"\ntype:\n  - "[[Daily Notes]]"\n---\nMy work log. One line per entry; add (win:: yes) or (impact:: ...) to a line to count it as a win.\n\n## Log\n\n'); }
/* Adds one line under "## Log" of a note (added at the end if there is none). Returns an undo that removes only that line. */
async function f1AppendLine(file, line, own) {
  if (!own) guardWrite({ t: file.basename, path: file.path });
  await P.app.vault.process(file, (d) => {
    const ls = d.split('\n'), hi = ls.findIndex((x) => /^#{1,6}\s+(work )?log\s*$/i.test(x.trim()));
    if (hi < 0) return d.replace(/\s*$/, '\n') + '\n## Log\n\n' + line + '\n';
    const lvl = /^#+/.exec(ls[hi])[0].length; let end = ls.length;
    for (let i = hi + 1; i < ls.length; i++) { const m = /^(#+)\s/.exec(ls[i]); if (m && m[1].length <= lvl) { end = i; break; } }
    while (end > hi + 1 && ls[end - 1].trim() === '') end--;
    ls.splice(end, 0, line); return ls.join('\n');
  });
  F1_CACHE = null;
  return async () => { if (!own && undoBlocked({ t: file.basename, path: file.path })) return; await P.app.vault.process(file, (d) => { const ls = d.split('\n'), i = ls.lastIndexOf(line); if (i >= 0) ls.splice(i, 1); return ls.join('\n'); }); F1_CACHE = null; };
}
function f1Line(o) {
  return '- ' + (o.date || todayKey()) + ' ' + f1One(o.text) + (o.win ? ' (win:: yes)' : '') + (o.impact ? ' (impact:: ' + f1One(o.impact).replace(/[()[\]]/g, ' ') + ')' : '') + (o.outcome ? ' (outcome:: ' + f1One(o.outcome).replace(/[()[\]]/g, ' ') + ')' : '');
}
async function f1LogLine(o) {
  const wk = f1WeeklyNote(); let file, own = false, label;
  if (wk && wk.file) { file = wk.file; label = '"' + wk.t + '"'; } else { file = await f1OwnLog(); own = true; label = '"Work log" in ' + P.settings.folder; }
  const undo = await f1AppendLine(file, f1Line(o), own); P.search.ensure().catch(() => {}); P.refresh();
  toast('Added one line to ' + label, async () => { await undo(); P.refresh(); }, { label: 'Open', run: () => openFilePath(file.path, null) });
}
function f1CommonOrg() { const m = {}; P.store.notes().filter((n) => inFolder(n, P.settings.workFolder)).forEach((n) => n.org.forEach((o) => { m[o] = (m[o] || 0) + 1; })); return Object.keys(m).sort((a, b) => m[b] - m[a])[0] || ''; }
/* One new Achievement note. Only date, impact and outcome carry text; everything else is a link or a date. */
async function f1MakeAchievement(o) {
  const org = f1CommonOrg(), extra = ['type:', '  - "[[Achievements]]"', 'date: ' + (o.date || todayKey())];
  if (org) extra.push('org:', '  - "[[' + org + ']]"');
  if (o.project) extra.push('project:', '  - "[[' + o.project + ']]"');
  if (o.impact) extra.push('impact: ' + f1Yaml(o.impact));
  if (o.outcome) extra.push('outcome: ' + f1Yaml(o.outcome));
  const f = await P.store.createNote({ title: f1One(o.text).slice(0, 100), category: 'Events', folder: P.settings.workFolder || '', status: '', extra, body: o.body || '' });
  F1_CACHE = null; P.refresh();
  toast('Created the achievement "' + f.basename + '"', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); F1_CACHE = null; P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
  return f;
}
class F1WinModal extends Modal {
  constructor(app, o) { super(app); this.o = o || {}; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); const U = f1U(), wk = f1WeeklyNote();
    const text = h('input', { type: 'text', class: 'hub-askin', placeholder: 'What did you do or ship?', 'aria-label': 'What you did', value: this.o.text || '' });
    const impact = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Impact: what changed because of it? (optional)', 'aria-label': 'Impact', 'data-tip': 'One short sentence. Saved as impact:: on the line, or as the impact property of an achievement note.', value: this.o.impact || '' });
    const outcome = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Outcome: the result, a number or a decision (optional)', 'aria-label': 'Outcome', value: this.o.outcome || '' });
    const date = h('input', { type: 'date', class: 'hub-askin', value: todayKey(), 'aria-label': 'Date' });
    let to = this.o.to || U.winTo;
    const where = h('div', { class: 'hub-f1-where' });
    const paint = () => { where.empty(); add(where, seg([{ v: 'line', l: 'One line in my work note' }, { v: 'note', l: 'An achievement note' }], to, (v) => { to = v; U.winTo = v; P.saveUi(); paint(); })); where.querySelectorAll('button').forEach((b, i) => b.setAttribute('data-tip', i === 0 ? 'Adds one line under ## Log in ' + (wk ? '"' + wk.t + '"' : 'a note called Work log in Chartroom\'s folder, because no weekly work note was found') + '. One edit, with Undo.' : 'Creates one new note: category Events, type Achievements, with date, impact and outcome as properties. Best for wins you want to find later.')); };
    paint();
    const go = () => guardedSave('f1win', async () => {
      const t = text.value.trim(); if (!t) { toast('Write what you did first'); return; }
      const o = { text: t, impact: impact.value, outcome: outcome.value, date: okDate(date.value) || todayKey(), win: true };
      this.close(); try { if (to === 'note') await f1MakeAchievement(o); else await f1LogLine(o); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; }
    });
    [text, impact, outcome].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
    el.append(h('h2', { text: 'Log a win' }), h('div', { class: 'hub-muted hub-small', text: 'A win is anything you would like to remember at review time. Only impact and outcome are sentences in properties, and only on achievement notes.' }),
      text, impact, outcome, h('label', { class: 'hub-fld2' }, h('span', { text: 'Date' }), date), where, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save', onclick: go })));
    window.setTimeout(() => text.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- summary notes: week, month, quarter, year ----- */
function f1Group(entries, fn) { const g = {}; entries.forEach((e) => { (g[fn(e)] = g[fn(e)] || []).push(e); }); return g; }
const f1Bullet = (e) => '- ' + e.date + ' ' + (e.kind === 'Achievement' ? '[[' + e.note.t + ']]' : e.text) + (e.impact ? '. Impact: ' + f1One(e.impact) : '') + (e.outcome ? '. Outcome: ' + f1One(e.outcome) : '');
function f1SummaryMd(per, intro) {
  const r = f1Range(per), all = f1Entries().filter((e) => f1In(e, r)), wins = all.filter((e) => e.win), fin = f1Finished(r), title = f1PeriodTitle(per);
  const ach = wins.filter((e) => e.kind === 'Achievement'), lines = wins.filter((e) => e.kind !== 'Achievement'), plain = all.filter((e) => !e.win);
  const L = ['# ' + title, '', 'From ' + r[0] + ' to ' + r[1] + '. Made by Chartroom from your log lines, achievement notes and finished work notes. Edit anything.', '', '## In my words', '', intro || '', ''];
  if (ach.length) L.push('## Achievements', '', ...ach.map(f1Bullet), '');
  if (lines.length) L.push('## Wins from my log', '', ...lines.map(f1Bullet), '');
  if (fin.length) L.push('## Finished work notes', '', ...fin.map((n) => '- [[' + n.t + ']] (' + n.md + ')'), '');
  if (plain.length && (per === 'w' || per === 'm')) L.push('## Everything else I logged', '', ...plain.map((e) => '- ' + e.date + ' ' + e.text), '');
  if (!ach.length && !lines.length && !fin.length && !plain.length) L.push('Nothing was logged in this period. Add lines under ## Log in your weekly work note, or press Log a win.', '');
  return L.join('\n');
}
class F1SummaryModal extends Modal {
  constructor(app, per) { super(app); this.per = per; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); const per = this.per, r = f1Range(per), title = f1PeriodTitle(per);
    const ta = h('textarea', { class: 'hub-fwbox hub-f1-md', rows: '16', 'aria-label': 'Summary text' }); ta.value = f1SummaryMd(per, '');
    const ai = P.settings.aiEverywhere !== false ? h('button', { class: 'hub-btn ai', 'data-tip': 'Sends the lines below to your own assistant to write a short opening paragraph for In my words. You can edit it. Asks first if Ask before sending is on.', onclick: async () => {
      const list = ta.value, S = P.settings, provider = S.provider, model = resolveModel(S, provider, ''), system = 'You write the opening paragraph of a ' + (per === 'w' ? 'weekly' : per === 'm' ? 'monthly' : 'quarterly') + ' work summary in the first person. Use only the facts in the list. Three sentences at most. Never invent numbers, names or outcomes. Reply with the paragraph only.';
      try {
        if (S.aiConfirm && !(await confirmSend(system + '\n### Entries\n' + list, provider, model))) return;
        if (!(await confirmHost(provider))) return;
        toast('Asking ' + PROVIDERS[provider].label + '…');
        const reply = (await callModel({ provider, model, apiKey: P.getKey(provider), system, messages: [{ role: 'user', content: list }] })).trim();
        ta.value = ta.value.replace(/(## In my words\n\n)([\s\S]*?)(\n\n## |$)/, (m, a, b, c) => a + reply + c);
      } catch (e) { toast(e.message || 'Could not reach the assistant'); }
    } }, ico('spark'), 'Draft an opening with AI') : null;
    const save = () => guardedSave('f1sum', async () => {
      const dir = cleanFolder(P.settings.workFolder), body = ta.value.replace(/^# .*\n+/, '');
      const f = await P.store.createNote({ title, category: 'Journal', folder: dir, extra: ['type:', '  - "[[Recaps]]"', 'start: ' + r[0], 'end: ' + r[1]], body: '\n# ' + title + '\n\n' + body });
      this.close(); P.refresh(); toast('Created "' + f.basename + '". No existing note was changed.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    });
    el.append(h('h2', { text: title }), h('div', { class: 'hub-muted hub-small', text: 'Read it, change it, then save it as one new note (Journal, Recaps, with start and end dates).' }), ta,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save as new note', onclick: save }), h('button', { class: 'hub-btn', text: 'Copy', onclick: async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied'); } catch (e) { toast('Could not copy here'); } } }), ai));
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- the Work tab (v5 cockpit: hub-wr-*) ----- */
const wrDay = (k) => DOW[(D(k).getDay() + 6) % 7] + ' ' + D(k).getDate() + ' ' + MONTHS[D(k).getMonth()].slice(0, 3);
function wrSvg(tag, attrs, ...kids) {
  const e = activeDocument.createElementNS(SVGNS, tag);
  Object.keys(attrs || {}).forEach((k) => { if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
  kids.flat().forEach((c) => { if (c) e.append(c); });
  return e;
}
/* A soft sparkline with an area wash: values are plain numbers, left to right. */
function wrSpark(vals, wd, ht) {
  const n = vals.length, max = Math.max(1, ...vals), px = (i) => (n < 2 ? wd / 2 : 3 + (i * (wd - 6)) / (n - 1)), py = (v) => ht - 4 - (v / max) * (ht - 8);
  const pts = vals.map((v, i) => px(i).toFixed(1) + ',' + py(v).toFixed(1)), area = 'M3,' + (ht - 2) + ' L' + pts.join(' L') + ' L' + (wd - 3) + ',' + (ht - 2) + ' Z';
  return wrSvg('svg', { viewBox: '0 0 ' + wd + ' ' + ht, class: 'hub-wr-spark', role: 'img', 'aria-label': 'Trend over the last ' + n + ' periods', preserveAspectRatio: 'none' },
    wrSvg('path', { d: area, class: 'ar' }), wrSvg('polyline', { points: pts.join(' '), class: 'ln', fill: 'none' }), wrSvg('circle', { cx: px(n - 1).toFixed(1), cy: py(vals[n - 1]).toFixed(1), r: '2.6', class: 'dot' }));
}
function f1QuickLine() {
  const inp = h('input', { type: 'text', class: 'hub-wr-input', placeholder: 'What did you get done today? Press Enter to log it', 'aria-label': 'Log one line', 'data-tip': 'Adds one line under ## Log in this week\'s work note (one edit, with Undo). Turn on Win to count it in the brag sheet.' });
  let isWin = false;
  const wbtn = h('button', { type: 'button', class: 'hub-wr-wintog', 'aria-pressed': 'false', 'data-tip': 'Adds (win:: yes) so it counts in the brag sheet', onclick: () => { isWin = !isWin; wbtn.classList.toggle('on', isWin); wbtn.setAttribute('aria-pressed', String(isWin)); } }, ico('flag'), 'Win');
  const go = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; guardedSave('f1line', async () => { try { await f1LogLine({ text: t, win: isWin }); } catch (e) { if (!(e instanceof ReadOnlyError)) throw e; } }); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  return h('div', { class: 'hub-wr-quick' }, ico('pen'), inp, wbtn, h('button', { class: 'hub-btn pri', text: 'Log it', onclick: go }));
}
function wrEntryRow(e) {
  const t = e.kind === 'Achievement' ? e.note.t : e.text;
  return h('li', { class: 'hub-wr-ev' + (e.win ? ' win' : '') }, h('i', { class: 'dot' }), h('div', { class: 'bd' },
    e.note ? h('a', { class: 'hub-wl ti', text: t, 'data-tip': 'Open the note this came from', onclick: () => openNote(e.note) }) : h('span', { class: 'ti', text: t }),
    e.impact ? h('div', { class: 'sub', text: e.impact }) : null), e.win ? chip(e.kind === 'Achievement' ? 'achievement' : 'win', 'sage') : null);
}
function f1LogSection(B) {
  const wk = f1Range('w'), all = f1Entries(), cnt = (per) => all.filter((e) => e.win && f1In(e, f1Range(per))).length, week = all.filter((e) => f1In(e, wk)), td = todayKey();
  const hist = []; for (let i = 7; i >= 0; i--) { const r = f1Range('w', addDays(wk[0], -7 * i)); hist.push(all.filter((e) => e.win && f1In(e, r)).length); }
  const body = h('div', { class: 'hub-wr-log' });
  const stat = (n, l, hue, vals) => h('div', { class: 'hub-wr-stat', 'data-hue': hue, 'data-tip': 'Achievement notes and log lines marked as a win (#win, impact:: or outcome::) in this period' }, h('b', { text: n }), h('span', { text: l }), vals ? wrSpark(vals, 120, 34) : null);
  body.append(h('div', { class: 'hub-wr-hero' },
    h('div', { class: 'hub-wr-hl' }, h('div', { class: 'hub-over', text: wrDay(td) + ' · week ' + isoWeek(D(td)) }), h('h2', { class: 'hub-wr-h2', text: 'What did you get done?' }), f1QuickLine(),
      h('div', { class: 'hub-wr-acts' },
        h('button', { class: 'hub-btn', 'data-tip': 'A short form: what, impact, outcome. Saves one line in your weekly note, or one achievement note', onclick: () => new F1WinModal(P.app).open() }, ico('plus'), 'Log a win'),
        h('button', { class: 'hub-btn', 'data-tip': 'Drafts a summary of this week as one new note you can edit first', onclick: () => new F1SummaryModal(P.app, 'w').open() }, ico('list'), 'Summarise the week'),
        h('button', { class: 'hub-btn flat', 'data-tip': 'How the work log, wins and brag sheet fit together', onclick: () => P.app.workspace.openLinkText(P.settings.folder + '/Work log guide', '', false) }, 'Guide'))),
    h('div', { class: 'hub-wr-stats' }, stat(cnt('w'), 'wins this week', 'sage', hist), stat(cnt('m'), 'this month', 'teal'), stat(cnt('q'), 'this quarter', 'butter'))));
  if (F1_DAY && !(F1_DAY >= wk[0] && F1_DAY <= wk[1])) F1_DAY = ''; /* a day from an earlier week is forgotten */
  const strip = h('div', { class: 'hub-wr-week', role: 'list', 'aria-label': 'This week' });
  for (let i = 0; i < 7; i++) {
    const k = addDays(wk[0], i), es = week.filter((e) => e.date === k), wins = es.filter((e) => e.win).length;
    strip.append(h('div', { class: 'd' + (k === td ? ' today' : '') + (k > td ? ' future' : '') + (es.length ? ' has' : '') + (F1_DAY === k ? ' sel' : ''), role: 'listitem', tabindex: '0', 'aria-pressed': String(F1_DAY === k), 'data-tip': (es.length ? es.length + ' logged' + (wins ? ', ' + wins + ' win' + (wins === 1 ? '' : 's') : '') : 'Nothing logged') + (F1_DAY === k ? '. Click again to show the whole week' : '. Click to see only this day'), onclick: () => { F1_DAY = F1_DAY === k ? '' : k; P.refresh(); }, onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); F1_DAY = F1_DAY === k ? '' : k; P.refresh(); } } }, h('span', { class: 'w', text: DOW[i] }), h('b', { text: D(k).getDate() }),
      h('span', { class: 'pips' }, es.slice(0, 4).map((e) => h('i', { class: e.win ? 'win' : '' })), es.length > 4 ? h('em', { text: '+' + (es.length - 4) }) : null)));
  }
  body.append(strip);
  /* The full lists live on the Tasks tab: open it on the open or ticked view, limited to the work folder. */
  const toTasks = (view) => { const U2 = P.ui.tk, wf = String(P.settings.workFolder || '').replace(/\/$/, ''); U2.filters = wf ? [{ f: 'folder', v: [wf] }] : []; i6Go(B, 'tasks', { tkView: view, from: { page: 'library', label: 'Work', tab: 'work' } }); };
  /* a filter for what to see: everything, only wins, or the open checkbox tasks that live in your work notes */
  const LF = ['all', 'wins', 'tasks', 'done'].indexOf(f1U().logFilter) >= 0 ? f1U().logFilter : 'all', S = P.settings, setLF = (k) => { f1U().logFilter = k; P.saveUi(); P.refresh(); }; /* f1U() builds a new object each call, so the value is always set on the current one */
  let wtasks = [], wdone = []; try { const mine = scanVaultTasks().filter((t) => inFolder(t.n, S.workFolder) || t.n.tg.indexOf('weekly-work-tracker') >= 0); wtasks = mine.filter((t) => t.state === 'open' && !isHidden(t)); wdone = mine.filter((t) => t.state === 'done').sort((a, b) => (a.n.md < b.n.md ? 1 : a.n.md > b.n.md ? -1 : a.li - b.li)); } catch (e) { wtasks = []; wdone = []; }
  const FL = [['all', 'Everything', week.length + (wtasks.length ? ' + ' + wtasks.length + ' tasks' : ''), 'The lines you logged this week, and your open work tasks below them'], ['wins', 'Wins', week.filter((e) => e.win).length, 'Only what is marked as a win'], ['tasks', 'Open tasks', wtasks.length, 'Only the open - [ ] tasks in your work notes. Tick one here and it is ticked in the note'], ['done', 'Ticked', wdone.length, 'Tasks already ticked in your work notes, newest notes first. Untick one to reopen it']];
  body.append(h('div', { class: 'hub-cp-fbar hub-wr-filter', role: 'group', 'aria-label': 'What to show' }, FL.map(([k, l, n, tip]) => h('button', { class: 'hub-cp-fchip' + (LF === k ? ' on' : ''), 'data-tip': tip, 'aria-pressed': String(LF === k), onclick: () => setLF(k) }, l, h('em', { text: n })))));
  const taskBlock = (max, noBtn) => {
    const by = f1Group(wtasks.slice().sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : 1), (t) => t.n.path), keys = Object.keys(by), box = h('div', { class: 'hub-wr-tasks' });
    let shownN = 0;
    keys.forEach((k) => { if (max && shownN >= max) return; const list = max ? by[k].slice(0, max - shownN) : by[k]; shownN += list.length; box.append(h('div', { class: 'hub-wr-tlday' }, h('div', { class: 'hub-wr-tld' }, h('a', { class: 'hub-wl', text: by[k][0].n.t, onclick: () => openNote(by[k][0].n) })), h('ul', { class: 'hub-rows hub-nv-tasks' }, list.map((t) => taskRow(t, () => P.refresh(), false))))); });
    if (!wtasks.length) box.append(h('div', { class: 'hub-empty', text: 'No open tasks in your work notes.' }));
    else if (max && !noBtn && wtasks.length > max) box.append(h('button', { class: 'hub-btn flat sm', text: 'Show all ' + wtasks.length + ' open tasks', onclick: () => setLF('tasks') }));
    return box;
  };
  if (LF === 'done') {
    const CAP = 10, box = h('div', { class: 'hub-wr-tasks' }), by = f1Group(wdone.slice(0, CAP), (t) => t.n.path);
    Object.keys(by).forEach((k) => box.append(h('div', { class: 'hub-wr-tlday' }, h('div', { class: 'hub-wr-tld' }, h('a', { class: 'hub-wl', text: by[k][0].n.t, onclick: () => openNote(by[k][0].n) })), h('ul', { class: 'hub-rows hub-nv-tasks' }, by[k].map((t) => {
      const cb = h('input', { type: 'checkbox', class: 'hub-cb', checked: true, 'aria-label': 'Untick: ' + t.text, 'data-tip': P.settings.readOnly ? 'Read-only mode is on, so Chartroom will not change your note' : 'Untick to reopen this task in the note. Undo is in the notice.', onchange: async (e) => {
        e.target.disabled = true;
        let undo; try { undo = await untickVaultTask(t); } catch (err) { e.target.checked = true; e.target.disabled = false; return; }
        if (!undo) { e.target.checked = true; e.target.disabled = false; toast('That line has changed in "' + t.n.t + '", so nothing was changed.'); return; }
        toast('Reopened in "' + t.n.t + '"', async () => { await undo(); P.refresh(); }); P.refresh();
      } });
      return h('li', { class: 'hub-tkrow hub-cp-row isdone' }, cb, h('span', { class: 'tx' }, h('span', { class: 't', text: t.text })), h('span', { class: 'acts' }, h('button', { class: 'hub-btn flat', text: 'Open', onclick: () => openTaskLine(t) })));
    })))));
    if (!wdone.length) box.append(h('div', { class: 'hub-empty', text: 'No ticked tasks in your work notes yet.' }));
    else if (wdone.length > CAP) box.append(h('button', { class: 'hub-btn flat sm', text: 'Show all ' + wdone.length + ' ticked tasks in Tasks', 'data-tip': 'Opens the Tasks tab on the ticked view, for your work folder', onclick: () => toTasks('done') }));
    body.append(box); return section({ hue: 'teal', icon: 'pen', title: 'Work log', count: wdone.length + ' ticked tasks', body });
  }
  if (LF === 'tasks') { body.append(taskBlock(10, true)); if (wtasks.length > 10) body.append(h('button', { class: 'hub-btn flat sm', text: 'Show all ' + wtasks.length + ' open tasks in Tasks', 'data-tip': 'Opens the Tasks tab on the open view, for your work folder', onclick: () => toTasks('open') })); return section({ hue: 'teal', icon: 'pen', title: 'Work log', count: wtasks.length + ' open tasks', body }); }
  const shown0 = F1_DAY ? week.filter((e) => e.date === F1_DAY) : week, shown = LF === 'wins' ? shown0.filter((e) => e.win) : shown0, days = f1Group(shown, (e) => e.date), tl = h('div', { class: 'hub-wr-tl' });
  if (F1_DAY) tl.append(h('div', { class: 'hub-muted hub-small' }, 'Showing ' + (F1_DAY === td ? 'today' : wrDay(F1_DAY)) + ' only. ', h('a', { class: 'hub-link', text: 'Show the whole week', onclick: () => { F1_DAY = ''; P.refresh(); } })));
  Object.keys(days).sort().reverse().forEach((d) => tl.append(h('div', { class: 'hub-wr-tlday' }, h('div', { class: 'hub-wr-tld', text: d === td ? 'Today' : wrDay(d) }), h('ul', { class: 'hub-wr-evs' }, days[d].map(wrEntryRow)))));
  if (F1_DAY && !shown.length) tl.append(h('div', { class: 'hub-empty', text: 'Nothing logged on this day.' }));
  else if (LF === 'wins' && !shown.length) tl.append(h('div', { class: 'hub-empty', text: 'No wins this week yet.' }));
  else if (!week.length) tl.append(h('div', { class: 'hub-empty', text: 'Nothing logged this week yet. Type a line above. Lines go under ## Log in your weekly work note.' }));
  body.append(tl);
  if (LF === 'all' && wtasks.length) body.append(h('div', { class: 'hub-over', text: 'Open tasks in your work notes' }), taskBlock(6));
  body.append(h('div', { class: 'hub-muted hub-small hub-wr-note', text: 'Your words stay in your notes. Chartroom only reads them.' }));
  return section({ hue: 'teal', icon: 'pen', title: 'Work log', count: week.length + ' this week', body });
}
function f1BragSection(B, D2) {
  const U = f1U(); if (!F1_PERIODS.some((x) => x[0] === U.bragPer)) U.bragPer = 'q';
  const per = U.bragPer, r = f1Range(per), all = f1Entries().filter((e) => e.win && f1In(e, r)), fin = f1Finished(r), body = h('div', { class: 'hub-wr-brag' });
  const seen = new Set(all.filter((e) => e.kind === 'Achievement').map((e) => e.note.path));
  const groups = f1Group(all, (e) => (e.kind === 'Achievement' && e.note.x.project ? e.note.x.project[0] : e.kind === 'Achievement' ? 'Achievements' : 'From my log')), gk = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
  const withImpact = all.filter((e) => e.impact || e.outcome).length;
  body.append(h('div', { class: 'hub-wr-bhead' }, seg(F1_PERIODS.map(([v, l]) => ({ v, l })), per, (v) => { f1U().bragPer = v; P.saveUi(); P.refresh(); }), h('span', { class: 'hub-wr-range', text: wrDay(r[0]) + ' to ' + wrDay(r[1]) + ' ' + r[1].slice(0, 4) })));
  body.append(h('div', { class: 'hub-wr-bstats' }, [[all.length, 'wins', 'sage'], [fin.length, 'finished notes', 'teal'], [gk.length, gk.length === 1 ? 'project or group' : 'projects and groups', 'butter'], [withImpact, 'with impact written', 'rose']].map(([n, l, hue]) => h('div', { class: 'hub-wr-stat big', 'data-hue': hue }, h('b', { text: n }), h('span', { text: l })))));
  gk.forEach((g) => {
    body.append(h('div', { class: 'hub-wr-gh', 'data-hue': hashHue(g) }, h('i'), h('h3', { text: g }), h('span', { class: 'hub-pill', text: groups[g].length })),
      h('div', { class: 'hub-wr-acards' }, groups[g].map((e) => h('article', { class: 'hub-wr-ach', 'data-hue': hashHue(g) },
        h('div', { class: 'meta' }, h('span', { class: 'dt', text: wrDay(e.date) }), h('span', { class: 'k', text: e.kind === 'Achievement' ? 'Achievement' : 'Logged' })),
        e.note ? h('a', { class: 'hub-wl ti', text: e.kind === 'Achievement' ? e.note.t : e.text, onclick: () => openNote(e.note) }) : h('span', { class: 'ti', text: e.text }),
        e.impact ? h('div', { class: 'ln' }, h('span', { class: 'lb', text: 'Impact' }), h('span', { text: e.impact })) : null,
        e.outcome ? h('div', { class: 'ln' }, h('span', { class: 'lb', text: 'Outcome' }), h('span', { text: e.outcome })) : null,
        !e.impact && !e.outcome ? h('div', { class: 'ln none', 'data-tip': 'Add (impact:: ...) to the line, or the impact property to the achievement note', text: 'No impact line yet' }) : null))));
  });
  if (fin.length) {
    body.append(h('div', { class: 'hub-wr-gh', 'data-hue': 'stone' }, h('i'), h('h3', { text: 'Finished work notes' }), h('span', { class: 'hub-pill', text: fin.length })));
    const ul = h('ul', { class: 'hub-wr-fin' });
    fin.slice(0, 15).forEach((n) => ul.append(h('li', null, h('a', { class: 'hub-wl tx', text: n.t, onclick: () => openNote(n) }), h('span', { class: 'hub-muted hub-small', text: n.md }),
      seen.has(n.path) ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'achievement made' }) : h('button', { class: 'hub-btn sm', text: 'Make achievement', 'data-tip': 'Creates one new achievement note about this work, with the impact line you wrote before if there is one. The finished note is not changed.', onclick: () => guardedSave('f1ach', async () => { const old = ((P.ui.brag && P.ui.brag.imp) || {})[n.path] || ''; await f1MakeAchievement({ text: n.t, date: n.md, impact: old, body: '\nAbout [[' + n.t + ']].' }); if (old && P.ui.brag.imp) { delete P.ui.brag.imp[n.path]; P.saveUi(); } }) }))));
    body.append(ul);
  }
  if (!all.length && !fin.length) body.append(h('div', { class: 'hub-empty', text: 'No wins in this period yet. Press Log a win, add (win:: yes) to a line in your weekly work note, or write an achievement note (Events, Achievements).' }));
  body.append(h('div', { class: 'hub-foot' }, h('span', { class: 'hub-muted hub-small', text: 'Reads your notes. Saving makes one new note.' }), h('span', { class: 'hub-chips' },
    h('button', { class: 'hub-btn', text: 'Log a win', onclick: () => new F1WinModal(P.app).open() }),
    h('button', { class: 'hub-btn pri', 'data-tip': 'Opens a preview of the ' + (per === 'q' || per === 'y' ? 'brag sheet' : 'summary') + ' to edit, then saves it as one new note (Journal, Recaps)', onclick: () => new F1SummaryModal(P.app, per).open() }, ico('check'), 'Build ' + (per === 'q' || per === 'y' ? 'brag sheet' : 'summary')))));
  return section({ hue: 'sage', icon: 'flag', title: 'Brag sheet', count: 'week, month, quarter, year', body });
}
(function f1AddWork() {
  const b = WORK_REG.findIndex((r) => r.id === 'brag');
  if (b >= 0) WORK_REG[b].build = (B, D2) => f1BragSection(B, D2);
  const g = WORK_REG.findIndex((r) => r.id === 'glance');
  WORK_REG.splice(g + 1, 0, { id: 'f1log', label: 'Work log', span: 'w12', tip: 'One line a day under ## Log in your weekly work note, with wins counted for the brag sheet. Log a win saves a line or an achievement note.', build: (B) => f1LogSection(B) });
})();

/* Reopens a ticked checkbox in the note (one edit, with Undo). Refused in read-only mode. */
async function untickVaultTask(t) {
  guardWrite(t.n);
  return editBoxes(t.n, (ls) => { let k = 0; for (let i = 0; i < ls.length; i++) if (ls[i] === t.raw && ++k === t.nth) { ls[i] = t.raw.replace(/\[[xX]\]/, '[ ]'); return true; } return false; });
}
