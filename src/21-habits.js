/* ---------- habits: writing, reading and finishing, tracked quietly on this device ----------
   Words written count while you type in a note you have open. Reading counts when you stay on a note from your reading list,
   or press Mark read. Finishing is tasks ticked in the queue. Everything is stored in Chartroom's own data, never in your notes. */
const countWords = (t) => { const b = String(t || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim(); return b ? b.split(/\s+/).length : 0; };
const HABIT = () => P.ui.habit;
const hday = (d) => HABIT().hist[d] || (HABIT().hist[d] = { w: 0, r: 0 });
const isOwnFile = (path) => [P.settings.inboxPath, P.settings.readyPath, P.settings.archivePath, quotesPath()].indexOf(path) >= 0 || path.indexOf(P.settings.folder + '/') === 0 || path.indexOf(PRACTICE_DIR + '/') === 0;
function todayHabit() {
  const d = todayKey(), x = HABIT().hist[d] || { w: 0, r: 0 };
  return { w: x.w, r: Math.floor(x.r / 60), t: P.ui.donelog.filter((e) => e.d === d).length };
}
function habitMet(d, k) {
  const g = HABIT().goals, x = HABIT().hist[d] || { w: 0, r: 0 };
  if (k === 'w') return x.w >= g.words;
  if (k === 'r') return x.r >= g.read * 60;
  if (k === 't') return P.ui.donelog.filter((e) => e.d === d).length >= g.tasks;
  return habitMet(d, 'w') || habitMet(d, 'r') || habitMet(d, 't');
}
/* Consecutive days that met the goal. Today does not break the streak until the day is over. */
function habitStreak(k) {
  const d = new Date(); let n = 0;
  if (!habitMet(key(d), k)) d.setDate(d.getDate() - 1);
  while (n < 400 && habitMet(key(d), k)) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function rhythmItems() {
  const g = HABIT().goals, t = todayHabit();
  return [
    { k: 'w', label: 'Write', icon: 'pen', hue: 'butter', val: t.w, goal: g.words, unit: 'words', tip: 'Words you typed today in notes, counted while a note is open. Goal: ' + g.words + ' words.' },
    { k: 'r', label: 'Read', icon: 'book', hue: 'rose', val: t.r, goal: g.read, unit: 'min', tip: 'Minutes spent on notes from your reading list, plus anything you mark as read. Goal: ' + g.read + ' minutes.' },
    { k: 't', label: 'Finish', icon: 'check', hue: 'sage', val: t.t, goal: g.tasks, unit: 'tasks', tip: 'Tasks ticked off in your queue today. Goal: ' + g.tasks + '.' }
  ].map((x) => Object.assign(x, { pct: Math.min(1, x.val / Math.max(1, x.goal)), streak: habitStreak(x.k) }));
}
function ringWithIcon(it, size) {
  return h('span', { class: 'hub-rgw', 'data-hue': it.hue }, progressRing(it.pct, size), h('span', { class: 'ic' }, ico(it.icon)));
}
function rhythmStrip(B, compact) {
  const items = rhythmItems().concat(reachUsed() ? [reachItem()] : []), any = habitStreak('any');
  return h('div', { class: 'hub-rhythm' + (compact ? ' compact' : ''), 'data-tour': 'rhythm' },
    h('div', { class: 'hd' }, h('b', { text: 'Today\'s rhythm' }), any > 1 ? h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Days in a row on which you met at least one goal', text: any + '-day streak' }) : null, (HABIT().hist[todayKey()] || {}).p ? h('span', { class: 'hub-chip', 'data-hue': 'sky', text: HABIT().hist[todayKey()].p + ' pomodoro' + (HABIT().hist[todayKey()].p === 1 ? '' : 's') + ' today' }) : null, h('span', { class: 'hub-sp' }), h('a', { class: 'hub-link hub-small', text: 'Goals and stats', onclick: () => B.go('stats') })),
    h('div', { class: 'rg' }, items.map((it) => h('div', { class: 'hub-rg' + (it.pct >= 1 ? ' met' : ''), 'data-tip': it.tip, role: 'button', tabindex: '0', onclick: () => B.go(it.go || 'stats') },
      ringWithIcon(it, compact ? 38 : 46), h('div', { class: 'tx' }, h('div', { class: 'n' }, h('b', { text: it.val }), ' / ' + it.goal + ' ' + it.unit), h('div', { class: 'hub-muted hub-small', text: it.pct >= 1 ? 'Goal met' + (it.streak > 1 ? ' · ' + it.streak + ' days' : '') : it.label + (it.streak > 0 ? ' · ' + it.streak + '-day streak' : '') }))))));
}

/* Home header widget: three tiny rings with the value inside, a streak pill, and a popover with the detail, the goals and the daily links. */
/* The number sits inside the ring's own SVG, anchored to its exact centre, so it does not depend on font metrics. */
function rwBlankSvg(size) { const s = activeDocument.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 ' + size + ' ' + size); s.setAttribute('class', 'hub-ring'); s.setAttribute('width', size); s.setAttribute('height', size); return s; }
function rwRingNum(svg, size, txt, big) {
  const t = activeDocument.createElementNS(SVGNS, 'text'), n = String(txt).length;
  t.setAttribute('x', size / 2); t.setAttribute('y', size / 2); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central'); t.setAttribute('class', 'hub-rwt' + (big ? ' big' : ''));
  t.setAttribute('font-size', big ? 20 : n <= 2 ? 15 : n === 3 ? 13 : 11.5); t.textContent = String(txt);
  svg.appendChild(t); return svg;
}
function rwShort(n) { return n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(n); }
function homeRhythm(B) {
  const habits = P.settings.habits !== false, items = habits ? rhythmItems() : [], any = habits ? habitStreak('any') : 0;
  const met = items.filter((x) => x.pct >= 1).length;
  const open = (e) => pop(e.currentTarget, (p) => {
    p.classList.add('hub-rwp');
    if (habits) {
      p.append(h('div', { class: 'hub-over', text: 'Today\'s rhythm' }));
      items.forEach((it) => p.append(h('div', { class: 'hub-rwrow' + (it.pct >= 1 ? ' met' : ''), 'data-hue': it.hue },
        h('span', { class: 'hub-rgw' }, progressRing(it.pct, 34), h('span', { class: 'ic' }, ico(it.icon))),
        h('span', { class: 'tx' }, h('b', { text: it.label }), h('span', { class: 'hub-muted hub-small', text: it.val + ' of ' + it.goal + ' ' + it.unit + (it.pct >= 1 ? ' · goal met' : '') + (it.streak > 1 ? ' · ' + it.streak + ' days' : '') })))));
      const t = HABIT().hist[todayKey()] || {};
      if (t.p) p.append(h('div', { class: 'hub-small hub-muted', text: t.p + ' pomodoro' + (t.p === 1 ? '' : 's') + ' today' }));
      p.append(h('div', { class: 'hub-over hub-rwgap', text: 'Daily goals' }), goalsEditor());
    }
    const g = gardenLine();
    p.append(h('div', { class: 'hub-over hub-rwgap', text: 'Today' }), g, h('a', { class: 'hub-link hub-small hub-rwstats', text: 'Goals and stats', onclick: () => { closePop(); B.go('stats'); } }));
  });
  const btn = h('button', { class: 'hub-rw' + (habits ? '' : ' plain'), 'data-tour': 'rhythm', 'aria-label': habits ? 'Today\'s rhythm: ' + met + ' of ' + items.length + ' goals met. Open the detail' : 'Today. Open the daily links', onclick: open });
  if (!habits) { btn.append(ico('spark'), h('span', { text: 'Today' })); return btn; }
  items.forEach((it) => btn.append(h('span', { class: 'hub-rwr' + (it.pct >= 1 ? ' met' : ''), 'data-hue': it.hue, 'data-tip': it.label + ': ' + it.val + ' of ' + it.goal + ' ' + it.unit + (it.pct >= 1 ? ' (goal met)' : '') },
    h('span', { class: 'hub-rwc' }, rwRingNum(progressRing(it.pct, 46), 46, rwShort(it.val))), h('span', { class: 'hub-rwl', text: it.label }))));
  if (any > 1) btn.append(h('span', { class: 'hub-rwr hub-rwst', 'data-hue': 'butter', 'data-tip': 'Days in a row on which you met at least one goal' }, h('span', { class: 'hub-rwc' }, rwRingNum(rwBlankSvg(46), 46, String(any), true)), h('span', { class: 'hub-rwl', text: 'day streak' })));
  return btn;
}

/* ----- tracking ----- */
function bumpWords(n) {
  const h1 = hday(todayKey()), before = h1.w, goal = HABIT().goals.words;
  h1.w += n; P.saveUi(); P.habitTick();
  if (before < goal && h1.w >= goal) new Notice('Writing goal reached: ' + h1.w + ' words today. ' + (habitStreak('w') > 1 ? habitStreak('w') + ' days in a row.' : ''), 6000);
}
async function baselineWords(f) {
  if (!f || f.extension !== 'md' || !P.settings.habits) return;
  try { P.wc.set(f.path, countWords(await P.app.vault.cachedRead(f))); } catch (e) { /* the note may be gone */ }
}
async function trackWriting(f) {
  if (!P.settings.habits || !f || f.extension !== 'md' || isOwnFile(f.path)) return;
  const act = P.app.workspace.getActiveFile();
  if (!act || act.path !== f.path) return; /* only words typed in the note you have open, so a sync does not count */
  window.clearTimeout(P.wcTimers[f.path]);
  P.wcTimers[f.path] = window.setTimeout(async () => {
    let words; try { words = countWords(await P.app.vault.read(f)); } catch (e) { return; }
    const prev = P.wc.get(f.path);
    P.wc.set(f.path, words);
    if (prev !== undefined && words > prev) bumpWords(Math.min(words - prev, 1500));
  }, 1500);
}
function readingTick() {
  if (!P.settings.habits || (typeof activeDocument.hasFocus === 'function' && !activeDocument.hasFocus())) return;
  const f = P.app.workspace.getActiveFile();
  if (!f || !LENSES.reading || isOwnFile(f.path)) return;
  const n = P.store.notes().find((x) => x.path === f.path);
  if (n && LENSES.reading.f(n) && !HABIT().read[n.path]) { hday(todayKey()).r += 15; P.saveUi(); P.habitTick(); }
}
function habitBarTick() {
  const el = P.habitEl; if (!el) return;
  if (!P.settings.habits || P.settings.habitBar === false) { el.classList.add('hub-hide'); return; }
  const t = todayHabit(), g = HABIT().goals;
  el.classList.remove('hub-hide'); el.empty();
  el.append(ico('pen'), ' ' + t.w + '/' + g.words);
  el.setAttribute('aria-label', 'Words written today. Click for goals and stats.');
}
const estMinutes = (n) => { const d = P.search.docs.get(n.path); return Math.max(1, Math.ceil(countWords(d ? d.text : '') / 220)); };
function markRead(n) {
  HABIT().read[n.path] = todayKey(); hday(todayKey()).r += estMinutes(n) * 60; P.saveUi(); P.habitTick(); P.learn('read');
  return () => { delete HABIT().read[n.path]; hday(todayKey()).r = Math.max(0, hday(todayKey()).r - estMinutes(n) * 60); P.saveUi(); P.habitTick(); };
}
/* Write about what you read. Makes a new note that links back, and marks the original as read in Chartroom's own data. */
async function digestClipping(n) {
  const undo = markRead(n);
  const f = await P.store.createNote({ title: 'Digest - ' + n.t, category: categoryGuess('Thoughts', 'Knowledge'), body: '# What I take from this, in my own words\n\nSource: [[' + n.t + ']]\n\n1. \n2. \n3. \n\n## What does this change about what I think or do?\n\n', extra: ['tags:', '  - digest'] });
  P.logEvent('digest'); P.learn('write'); P.refresh(); toast('Created a digest note. Marked read.', async () => { undo(); await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); });
  await openAtEnd({ file: f, path: f.path });
}
const readQueue = () => (LENSES.reading ? lensItems('reading', true).filter((n) => !HABIT().read[n.path]).sort((a, b) => (a.cr < b.cr ? 1 : -1)) : []);

/* ----- continue writing ----- */
function openAtEnd(n, line) {
  const doc = P.search.docs.get(n.path), cache = P.app.metadataCache.getFileCache(n.file) || {}, fm = cache.frontmatterPosition ? cache.frontmatterPosition.end.line + 1 : 0;
  const target = line != null ? line : doc ? fm + doc.text.split('\n').length - 1 : 0;
  return P.app.workspace.getLeaf(false).openFile(n.file, { eState: { line: Math.max(0, target) } });
}
function pickupNotes() {
  const t = todayKey();
  return P.store.notes().filter((n) => !isOwnFile(n.path) && dayDiff(t, n.md) <= 21 && !isDoneStatus(n.s) && n.s !== STATUS_ORDER[0] && countWords((P.search.docs.get(n.path) || { text: '' }).text) >= 40 && n.f !== 'Clippings')
    .sort((a, b) => (a.md < b.md ? 1 : -1));
}
function stubNotes() {
  return P.store.notes().filter((n) => { const d = P.search.docs.get(n.path); return d && !isOwnFile(n.path) && n.f !== 'Clippings' && !isDoneStatus(n.s) && countWords(d.text) < 40; }).sort((a, b) => (a.md < b.md ? 1 : -1));
}
function openQuestions() {
  const out = [];
  P.store.notes().forEach((n) => {
    const d = P.search.docs.get(n.path);
    if (!d || isOwnFile(n.path) || n.f === 'Clippings' || /^(Daily|References)$/.test(n.f)) return;
    d.text.split('\n').forEach((ln, i) => {
      const s = ln.replace(/^[\s>*\-#\d.]+/, '').trim();
      if (s.length >= 18 && s.length <= 140 && /\?$/.test(s) && !/https?:/.test(s) && !/^\[|^\|/.test(s)) out.push({ n, q: s, i });
    });
  });
  return out.sort((a, b) => (a.n.md < b.n.md ? 1 : -1));
}
function stoppedAt(n) {
  const d = P.search.docs.get(n.path); if (!d) return '';
  const lines = d.text.split('\n').map((l) => l.trim()).filter((l) => l && !/^[`~\-*_=#>|\s]+$/.test(l)), last = (lines[lines.length - 1] || '').replace(/^[-*]\s+(\[.\]\s+)?/, '');
  return last.length > 80 ? '…' + last.slice(-78) : last;
}
/* Keep writing now lives in 56-d1-keep.js (explicit rules, Not now and Discard, Recent files). */
function continueSection(B) { return d1KeepSection(B); }
function readingSection(B) {
  const q = readQueue(), t = todayKey(), weekRead = Object.keys(HABIT().read).filter((k) => HABIT().read[k] >= since7()).length, rows = h('ul', { class: 'hub-rows' });
  q.slice(0, 5).forEach((n) => rows.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't')), chip(estMinutes(n) + ' min', 'rose'),
    h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Digest', 'data-tip': 'Write about what you read: creates a NEW note linked to this one, with three sentences to fill in, and marks it read', onclick: () => digestClipping(n) }), h('button', { class: 'hub-btn', text: 'Mark read', 'data-tip': 'Counts toward your reading goal. Chartroom remembers it; your note is not changed', onclick: () => markReadFlow(n) })))));
  if (!q.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'Your reading list is clear.' })));
  return section({ hue: 'rose', icon: 'book', title: 'Read next', tour: 'reading', count: q.length + ' waiting', countGo: ['Open the Views tab filtered to your reading list', () => { P.ui.lensKey = 'reading'; B.go('lenses'); }], body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: weekRead + ' read this week' }), h('a', { class: 'hub-link', text: 'Open reading', onclick: () => { P.ui.lensKey = 'reading'; B.go('lenses'); } }))] });
}
