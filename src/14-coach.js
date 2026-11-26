/* ---------- coach and rediscover ----------
   The coach strip answers "what should I do right now?" from the state of your vault, one step at a time.
   Rediscover brings back notes you would otherwise never see again. */
function weeklyDue() {
  const pre = (P.settings.weeklyPrefix || 'Weekly review').toLowerCase() + ' ', t = todayKey();
  let last = '';
  P.app.vault.getMarkdownFiles().forEach((f) => {
    const b = f.basename.toLowerCase();
    if (b.indexOf(pre) !== 0) return;
    const m = /(\d{4}-\d{2}-\d{2})/.exec(b);
    if (m && m[1] > last) last = m[1];
  });
  const dow = new Date().getDay(), lateWeek = dow === 5 || dow === 6 || dow === 0, since = last ? dayDiff(t, last) : 999;
  return (lateWeek && since > 5) || (last && since > 10) ? { last } : null;
}
function nudges(B) {
  const out = [], U = P.ui, L = U.learn, f = U.focus, t = todayKey();
  if (f) out.push({ icon: 'clock', hue: 'sky', title: 'You are in a focus session', text: f.text, cta: 'Mark it done', run: () => focusDone() });
  if (!Object.keys(L.done).length && !L.tourDone && !L.dismissed) out.push({ icon: 'compass', hue: 'butter', title: 'New here? Take the two-minute tour', text: 'It points at the real buttons, then gives you small missions that check themselves off.', cta: 'Start the tour', run: () => P.startTour('grand', B) });
  const wd = weeklyDue();
  if (wd) out.push({ icon: 'calcheck', hue: 'sage', title: 'Time for your weekly review', text: wd.last ? 'The last one was ' + rel(wd.last) + '. Thirty minutes, then stop.' : 'Thirty minutes, then stop. Skipping a week is fine.', cta: 'Start the review', run: () => i6Go(B, 'guided', { from: { page: 'home', label: 'Home' } }) });
  const pile = inboxCount(), old = P.store.inbox.filter((i) => i.date && dayDiff(t, i.date) >= 14).length;
  if (pile >= 5 || old) out.push({ icon: 'inbox', hue: 'butter', title: pile + ' thing' + (pile === 1 ? ' is' : 's are') + ' waiting in the inbox' + (old ? ', ' + old + ' older than two weeks' : ''), text: 'Sort three of them now. It takes about two minutes.', cta: 'Sort them', key: 'inbox', run: () => n6Go(B, 'sort', 'home') });
  const fn = fitsNow(), real = fn.work.length;
  if (real < 3 && (fn.open.length || pile)) out.push({ icon: 'check', hue: 'sage', title: real === 0 ? 'No real tasks are ready' : 'Only ' + real + ' real task' + (real === 1 ? ' is' : 's are') + ' ready', text: 'Prepare three tasks while you have energy, so a free window is never spent deciding.', cta: pile ? 'Turn inbox into tasks' : 'Open the queue', run: () => { if (pile) B.go('capture'); else { const q = P.store.fileAt(P.settings.readyPath); if (q) P.app.workspace.getLeaf(false).openFile(q); } } });
  const boxes = scanVaultTasks().filter((t) => t.state === 'open' && !isHidden(t) && dayDiff(todayKey(), t.n.md) > 30).length;
  if (boxes >= 20) out.push({ icon: 'check', hue: 'teal', title: boxes + ' unchecked boxes are stuck in old lists', text: 'Copy the live ones into your queue. Your notes are not changed.', cta: 'Open Tasks', run: () => i6Go(B, 'tasks', { tkView: 'open', from: { page: 'home', label: 'Home' } }) });
  const wv = P.weaveCache ? P.weaveCache.list.length : 0;
  if (wv >= 10) out.push({ icon: 'link', hue: 'sky', title: wv + ' notes mention another note without linking it', text: 'Weave shows where. Copy a link and paste it yourself.', cta: 'Open Weave', run: () => i6Go(B, 'weave', { from: { page: 'home', label: 'Home' } }) });
  const bl = backlogTasks().length;
  if (bl >= 25) out.push({ icon: 'check', hue: 'teal', title: bl + ' checkboxes sit in notes untouched for a month', text: 'Clear the backlog and keep only what is live. Your notes are not changed and it can be undone.', cta: 'Clear the backlog', run: () => { const r = clearBacklog(); toast('Hid ' + r.n + ' old checkboxes', () => { r.undo(); P.refresh(); }); P.refresh(); } });
  if (new Date().getHours() >= 17 && P.ui.close.d !== todayKey() && (P.ui.donelog.some((x) => x.d === todayKey()) || todayHabit().w >= 50)) out.push({ icon: 'moon', hue: 'butter', title: 'Close the day', text: 'Two minutes: what you finished, and tomorrow\'s first task, so tonight can be quiet.', cta: 'Close the day', run: () => new CloseModal(P.app).open() });
  if (!weekOutcomes().length && new Date().getDay() >= 1 && new Date().getDay() <= 3) out.push({ icon: 'target', hue: 'teal', title: 'What would make this week a win?', text: 'Name up to three outcomes and Home shows your progress.', cta: 'Set outcomes', run: () => { P.ui.outEdit = true; B.go('home'); } });
  if (fn.open.length > queueLimit()) out.push({ icon: 'check', hue: 'sage', title: 'Your queue has ' + fn.open.length + ' open tasks', text: 'A shorter list gets finished. Tasks you have skipped twice can go.', cta: 'Open the queue', run: () => { const q = P.store.fileAt(P.settings.readyPath); if (q) P.app.workspace.getLeaf(false).openFile(q); } });
  const nm = nextMission();
  if (nm && !L.dismissed) out.push({ icon: 'target', hue: 'teal', title: 'Next mission: ' + nm.title, text: nm.why, cta: 'Show me', run: () => runMission(nm, B) });
  if (fn.fits[0] && !f) out.push({ icon: 'play', hue: 'sky', title: 'You have time for: ' + fn.fits[0].text, text: fn.fits[0].min + ' minutes. A timer keeps you honest, and you can park it halfway.', cta: 'Start a focus session', key: 'task:' + fn.fits[0].text, run: () => focusStart(fn.fits[0]) });
  out.push({ icon: 'dice', hue: 'rose', title: 'Nothing urgent. Visit the Garden', text: 'A few old notes are waiting for you to swipe through, about five minutes.', cta: 'Open Garden', run: () => openPageTab('garden', 'revisit') });
  return out;
}
function coachStrip(B) {
  const U = P.ui, list = nudges(B), i = (U.coach || 0) % list.length, n = list[i];
  return h('div', { class: 'hub-coach', 'data-hue': n.hue, 'data-tour': 'coach' },
    h('span', { class: 'ic' }, ico(n.icon)),
    h('div', { class: 'tx' }, h('div', { class: 'k', text: 'Next best step' }), h('div', { class: 'ti', text: n.title }), h('div', { class: 'sub', text: n.text })),
    h('div', { class: 'acts' }, h('button', { class: 'hub-btn pri', text: n.cta, onclick: n.run }), aiButton('plan', null, 'Plan my day'),
      list.length > 1 ? h('a', { class: 'hub-link hub-small', text: 'Something else', onclick: () => { U.coach = i + 1; P.saveUi(); P.refresh(); } }) : null));
}

/* ----- Rediscover ----- */
function seededShuffle(arr, seed) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = out[i]; out[i] = out[j]; out[j] = x; }
  return out;
}
/* Notes created around a date 1, 2, 3, 6, 12, 24, 36 and 48 months back. tol is the number of days either side that still counts (1, or 2 with the toggle). */
function otdFind(now, tol, ns) {
  const out = [], seen = new Set();
  [1, 2, 3, 6, 12, 24, 36, 48].forEach((k) => {
    const dim = new Date(now.getFullYear(), now.getMonth() - k + 1, 0).getDate(), d = new Date(now.getFullYear(), now.getMonth() - k, Math.min(now.getDate(), dim)), kk = key(d);
    const label = k < 12 ? k + (k === 1 ? ' month ago' : ' months ago') : (k / 12) + (k === 12 ? ' year ago' : ' years ago');
    ns.forEach((n) => { if (!seen.has(n.path) && Math.abs(dayDiff(n.cr, kk)) <= tol) { seen.add(n.path); out.push({ n, note: label }); } });
  });
  return out;
}
function resurfaceItems(tab) {
  const ns = P.store.notes(), t = todayKey(), first = STATUS_ORDER[0];
  if (tab === 'stalled') return ns.filter((n) => n.s && n.s !== first && !isDoneStatus(n.s) && dayDiff(t, n.md) >= 21).sort((a, b) => (a.md < b.md ? -1 : 1)).map((n) => ({ n, note: 'idle ' + dayDiff(t, n.md) + ' days' }));
  if (tab === 'day') return otdFind(new Date(), P.ui.otdWide ? 2 : 1, ns);
  const old = ns.filter((n) => dayDiff(t, n.md) >= 60), docs = P.search.docs, rich = old.filter((n) => { const d = docs.get(n.path); return !d || d.text.length > 500; });
  let seed = 0; const s = t + ':' + (P.ui.shuffle || 0);
  for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
  return seededShuffle(rich.length >= 6 ? rich : old, seed).map((n) => ({ n, note: 'untouched ' + rel(n.md) }));
}
const slugTag = (s) => String(s || '').toLowerCase().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
function resurfaceSection(B) {
  const U = P.ui, tab = U.rs || 'stalled', ctl = seg([{ v: 'stalled', l: 'Stalled' }, { v: 'day', l: 'On this day' }, { v: 'random', l: 'Random' }], tab, (v) => { U.rs = v; P.saveUi(); P.refresh(); });
  const blurb = { stalled: 'Has a status, not finished, untouched for 3+ weeks', day: 'Created around this date in earlier months and years', random: 'Old notes picked for today. Shuffle for others' }[tab];
  return section({ hue: 'rose', icon: 'dice', title: 'Rediscover', tour: 'rediscover', body: [v8hRediscoverDeck(tab), h('div', { class: 'hub-foot' }, h('span', { text: blurb }), tab === 'random' ? h('button', { class: 'hub-btn flat', onclick: () => { U.shuffle = (U.shuffle || 0) + 1; P.saveUi(); P.refresh(); } }, ico('refresh'), 'Shuffle') : null)], ctl });
}
