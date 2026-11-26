/* ---------- write: a place that makes writing the easy default ----------
   Today's progress, a freewrite box with a timer, prompts drawn from your own notes, old notes to reflect on, drafts to finish,
   templates, and milestones. Everything it creates is a NEW note. It never edits one you already have. */
const PROMPT_LIBRARY = [
  ['reflect', 'What is something you believed a year ago that you no longer believe?'], ['reflect', 'What did you avoid this week, and what is it really about?'], ['reflect', 'Which small decision are you overthinking? Write both sides, then choose.'],
  ['reflect', 'What would you tell yourself on the first day of this year?'], ['reflect', 'What are you proud of that nobody has noticed?'], ['reflect', 'Describe your ideal ordinary Tuesday in six months.'],
  ['reflect', 'What drains you that you could stop doing this month?'], ['reflect', 'What do you keep saving to read that you will never read? Why do you keep it?'],
  ['explain', 'Explain something you know well to a smart ten year old. Use no jargon.'], ['explain', 'Write the one paragraph you wish someone had given you when you started your job.'], ['explain', 'What is the most useful thing you learned this month? Teach it in 150 words.'],
  ['explain', 'Pick a tool you use daily. Argue for the case against it.'], ['explain', 'What is a common piece of advice in your field that is wrong?'], ['explain', 'Write the idea you keep returning to as a single claim, then defend it.'],
  ['imagine', 'Write a letter to yourself five years from now. What do you hope still matters?'], ['imagine', 'You have one free day and no phone. Write how it goes, hour by hour.'], ['imagine', 'Invent a small ritual that would make your mornings better. Describe it in detail.'],
  ['imagine', 'Write the opening paragraph of the book about your last year.'], ['imagine', 'What would you build if it only had to work for one person: you?'],
  ['decide', 'List three things you could stop. What happens if you do?'], ['decide', 'What is the next smallest step on the thing you have been putting off?'], ['decide', 'Write the question you would ask a mentor today. Then answer it yourself first.'],
  ['remember', 'Describe a place from childhood using only smell and sound.'], ['remember', 'Write about a meal that mattered. Who was there?'], ['remember', 'Who taught you something without meaning to? What was it?'],
  ['gratitude', 'Name three ordinary things that went right today and why they did.'], ['gratitude', 'Write a thank you note you will not send, to someone who changed your direction.']
];
const KIND_LABELS = { reflect: 'Reflect', explain: 'Explain', imagine: 'Imagine', decide: 'Decide', remember: 'Remember', gratitude: 'Gratitude', question: 'Your own question', stub: 'Grow a stub', past: 'From your past', topic: 'What do you think?', clip: 'Make it yours' };
function daySeed(extra) { const s = todayKey() + ':' + (extra || 0); let n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; }
/* Prompts built from your own notes come first, then the library. */
function writePrompts() {
  const out = [], ns = P.store.notes().filter(d1NotWork), t = todayKey(); /* no work notes, and no more lines picked just because they end in a question mark */
  stubNotes().filter(d1NotWork).filter((n) => !d1Hidden(n.path)).slice(0, 6).forEach((n) => out.push({ kind: 'stub', text: 'Grow this stub: "' + n.t + '". What is the one thing you meant to say?', note: n }));
  ns.filter((n) => dayDiff(t, n.cr) >= 120 && (P.search.docs.get(n.path) || { text: '' }).text.length > 200 && !isOwnFile(n.path)).slice(0, 40).forEach((n) => out.push({ kind: 'past', text: 'You wrote "' + n.t + '" ' + rel(n.cr) + '. What do you think now?', note: n }));
  const tops = {}; ns.forEach((n) => n.tp.forEach((x) => { tops[x] = (tops[x] || 0) + 1; }));
  Object.keys(tops).filter((k) => tops[k] >= 4).slice(0, 10).forEach((k) => out.push({ kind: 'topic', text: 'You have ' + tops[k] + ' notes about ' + k + '. In one paragraph: what do you actually believe about it?' }));
  readQueue().filter(d1NotWork).slice(0, 6).forEach((n) => out.push({ kind: 'clip', text: 'You saved "' + n.t + '". Write three sentences in your own words about why it matters.', note: n }));
  PROMPT_LIBRARY.forEach(([k, tx]) => out.push({ kind: k, text: tx }));
  return out;
}
function currentPrompt() {
  const list = writePrompts(), W = P.ui.write, vaultN = list.filter((x) => !PROMPT_LIBRARY.some((l) => l[1] === x.text)).length;
  const i = (W.pi || 0), kindList = W.kind ? list.filter((x) => x.kind === W.kind) : list, pool = W.kind && kindList.length ? kindList : vaultN >= 3 && !(W.pi % 3 === 2) ? list.slice(0, vaultN) : list;
  return pool[(daySeed(0) + i) % pool.length];
}
/* Prompt category chips: pick a flavour, or All. The choice is a small UI preference. */
function wgKindChips() {
  const W = P.ui.write, kinds = ['reflect', 'imagine', 'explain', 'opinion', 'remember', 'curiosity', 'whatif'].filter((k) => KIND_LABELS[k]);
  const pick = (k) => { W.kind = k; W.pi = 0; P.saveUi(); P.refresh(); };
  return h('div', { class: 'hub-wg-kinds', role: 'group', 'aria-label': 'Prompt category' }, h('button', { class: 'hub-wg-k' + (W.kind ? '' : ' on'), text: 'All', onclick: () => pick('') }),
    kinds.map((k) => h('button', { class: 'hub-wg-k' + (W.kind === k ? ' on' : ''), text: KIND_LABELS[k], onclick: () => pick(k) })));
}
const startPrompt = (pr) => guarded('prompt', () => startPrompt0(pr));
async function startPrompt0(pr) {
  if (pr.note && (pr.kind === 'question' || pr.kind === 'stub')) { await focusStartNote(pr.note, 10); if (pr.line != null) { const cache = P.app.metadataCache.getFileCache(pr.note.file) || {}, fm = cache.frontmatterPosition ? cache.frontmatterPosition.end.line + 1 : 0; await openAtEnd(pr.note, fm + pr.line); } return; }
  const title = (pr.kind === 'past' || pr.kind === 'clip') && pr.note ? 'Reflection on ' + pr.note.t : 'Writing ' + todayKey() + ' ' + (KIND_LABELS[pr.kind] || 'note');
  const body = '# ' + pr.text.replace(/^Grow this stub: /, '') + '\n\n' + (pr.note ? 'Source: [[' + pr.note.t + ']]\n\n' : '');
  const f = await P.store.createNote({ title, body, category: categoryGuess('Thoughts'), extra: [] }), n = { path: f.path, t: f.basename, file: f, pc: '', c: [], tp: [], s: '' };
  P.learn('write'); await focusStartNote(n, 10); P.refresh();
}
/* Use a category you already have, never a new one. */
function categoryGuess(...names) { const have = new Set(); P.store.notes().forEach((n) => n.c.forEach((c) => have.add(c))); return names.find((x) => have.has(x)) || ''; }
const WRITE_TEMPLATES = [
  { k: 'Daily reflection', cat: 'Journal', title: () => 'Reflection ' + todayKey(), body: '# Reflection\n\n## What went well\n\n## What was hard\n\n## One thing I learned\n\n## Tomorrow, one thing\n\n', tip: 'Four short headings to close the day' },
  { k: 'Evergreen note', cat: 'Thoughts', title: () => 'A claim you can defend', body: '# \n\nOne idea only. Make the title a claim, written as you would say it to yourself.\n\n## Why I believe it\n\n## What it connects to\n- [[ ]]\n- [[ ]]\n\n## Where it might be wrong\n\n', tip: 'One idea, titled as a claim, linked to two others. From the evergreen-notes method' },
  { k: 'Idea', cat: 'Ideas', title: () => 'New idea ' + todayKey(), body: '# \n\n## The idea in one sentence\n\n## Why it matters\n\n## The smallest first step\n\n', tip: 'Capture an idea so it can be acted on' },
  { k: 'Post draft', cat: 'Posts', title: () => 'Draft ' + todayKey(), body: '# Working title\n\n**Hook** (one line):\n\n**The point** (one line):\n\n## Draft\n\n## Call to action\n\n', tip: 'Hook, point, draft' },
  { k: 'Meeting recap', cat: 'Meetings', title: () => 'Meeting ' + todayKey(), body: '# Meeting\n\n**With:** \n\n## Decisions\n\n## Actions\n- [ ] \n\n## Notes\n\n', tip: 'Decisions and actions first' },
  { k: 'Lesson learned', cat: 'Knowledge', title: () => 'Lesson ' + todayKey(), body: '# Lesson\n\n**What happened:**\n\n**What I learned:**\n\n**What I will do differently:**\n\n', tip: 'Turn an experience into something reusable' },
  { k: 'Letter to future me', cat: 'Journal', title: () => 'Letter to future me ' + todayKey(), body: '# Dear future me,\n\n', tip: 'Write it now, read it later' }
];
const newFromTemplate = (t) => guarded('tpl:' + t.k, () => newFromTemplate0(t));
async function newFromTemplate0(t) {
  const f = await P.store.createNote({ title: t.title(), body: t.body, category: categoryGuess(t.cat, 'Thoughts', 'Journal') });
  const cat = categoryGuess(t.cat, 'Thoughts', 'Journal'); logCapture({ kind: 'note', text: f.basename, path: f.path, category: cat });
  P.learn('write'); P.refresh(); await P.app.workspace.getLeaf(false).openFile(f);
  toast('Created "' + f.basename + '"' + (cat ? ' in ' + cat : ''), null, { label: 'Open', run: () => openFilePath(f.path, null) });
}
function pastNote() {
  const t = todayKey(), pool = P.store.notes().filter((n) => dayDiff(t, n.md) >= 60 && !isOwnFile(n.path) && d1NotWork(n) && (P.search.docs.get(n.path) || { text: '' }).text.length >= 300);
  return pool.length ? pool[(daySeed(1) + (P.ui.write.ii || 0)) % pool.length] : null;
}
function quoteOfDay() {
  const out = []; P.store.notes().forEach((n) => { const d = P.search.docs.get(n.path); if (!d || isOwnFile(n.path)) return; d.text.split('\n').forEach((l) => { const m = /^>\s+(?!\[!)(.{50,240})$/.exec(l.trim()); if (m && !/https?:/.test(m[1])) out.push({ q: m[1].replace(/\*\*|__/g, ''), n }); }); });
  return out.length ? out[(daySeed(2) + (P.ui.write.qi || 0)) % out.length] : null;
}
const MILESTONES = [
  { id: 'w500', label: 'First 500 words', tip: 'Write 500 words in total while habits are on', test: (s) => s.words >= 500 }, { id: 'w5k', label: '5,000 words', tip: '5,000 words written in total', test: (s) => s.words >= 5000 },
  { id: 'w20k', label: '20,000 words', tip: '20,000 words written in total', test: (s) => s.words >= 20000 }, { id: 's3', label: '3-day streak', tip: 'Meet any goal three days in a row', test: (s) => s.best >= 3 },
  { id: 's7', label: '7-day streak', tip: 'Meet any goal seven days in a row', test: (s) => s.best >= 7 }, { id: 'done10', label: '10 notes finished', tip: 'Ten notes with a finished status', test: (s) => s.finished >= 10 },
  { id: 'pomo10', label: '10 pomodoros', tip: 'Complete ten pomodoros', test: (s) => s.pomos >= 10 }, { id: 'sess5', label: '5 writing sessions', tip: 'Finish five timed writing sessions', test: (s) => s.sessions >= 5 }
];
function writeStats() {
  const H2 = HABIT(), keys = Object.keys(H2.hist).sort(), words = keys.reduce((a, k) => a + (H2.hist[k].w || 0), 0), pomos = keys.reduce((a, k) => a + (H2.hist[k].p || 0), 0);
  let best = 0, run = 0, prev = ''; keys.forEach((k) => { const met = habitMet(k, 'any'); if (met && prev && dayDiff(k, prev) === 1) run++; else run = met ? 1 : 0; if (run > best) best = run; prev = met ? k : prev; });
  return { words, pomos, best: Math.max(best, habitStreak('any')), sessions: H2.sessions.length, finished: P.store.notes().filter((n) => isDoneStatus(n.s)).length, keys };
}

/* ----- freewrite: a scratch box that becomes a note when you save ----- */
function fwTick() {
  const T = P.ui.fw; if (!T || !T.end) return;
  const left = T.end - Date.now(), over = left <= 0;
  activeDocument.querySelectorAll('.hub-fwtime').forEach((e) => { e.textContent = over ? 'Time. Finish your sentence.' : fmtClock(left); e.classList.toggle('over', over); });
  if (over && !T.notified) { T.notified = true; P.saveUi(); new Notice('Freewrite time is up. Finish your sentence, then save.', 7000); }
}
function freewriteSection(B) {
  const D = P.ui.draft, T = P.ui.fw;
  const title = h('input', { class: 'hub-fwtitle', placeholder: 'Title (optional)', 'aria-label': 'Title', value: D.title || '' });
  const ta = h('textarea', { class: 'hub-fwbox', placeholder: 'Start anywhere. Do not stop to fix things. Tidy later.', 'aria-label': 'Freewrite', rows: '10' });
  ta.value = D.text || '';
  const count = h('span', { class: 'hub-muted hub-small', text: countWords(ta.value) + ' words' }), saved = h('span', { class: 'hub-faint hub-small', text: D.text ? 'Draft kept' : '' });
  let last = countWords(ta.value);
  const keep = debounce(() => { P.saveUi(); saved.textContent = 'Draft kept'; }, 500);
  ta.addEventListener('input', () => { D.text = ta.value; const w = countWords(ta.value), d = w - last; last = w; count.textContent = w + ' words'; if (d > 0 && d < 400 && P.settings.habits !== false) bumpWords(d); saved.textContent = 'Saving…'; keep(); });
  title.addEventListener('input', () => { D.title = title.value; keep(); });
  ta.addEventListener('focus', () => { P.fwFocus = true; }); ta.addEventListener('blur', () => { P.fwFocus = false; });
  if (P.fwFocus) window.setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
  /* The category is shown and changeable. It used to be picked silently, which is how notes ended up in Journal unnoticed. */
  const defCat = categoryGuess('Journal', 'Thoughts'), curCat = () => (D.cat !== undefined && D.cat !== null ? D.cat : defCat);
  const catSel = h('select', { 'aria-label': 'Category for the new note', onchange: (e) => {
    if (e.target.value === '__new') { e.target.value = curCat(); new AskModal(P.app, { title: 'New category', placeholder: 'For example: Recipes, Ideas, Essays', cta: 'Use it', onSubmit: async (v) => { if (v.trim()) { await addCaptureKind(v); D.cat = v.trim(); P.saveUi(); P.refresh(); } } }).open(); return; }
    D.cat = e.target.value; P.saveUi(); catHint.textContent = catText();
  } });
  const cats = d1WriteCats(noteCategories()); [curCat(), defCat].forEach((c) => { if (c && cats.indexOf(c) < 0) cats.unshift(c); });
  catSel.append(h('option', { value: '', text: 'No category', selected: !curCat() ? true : null }));
  cats.forEach((c) => catSel.append(h('option', { value: c, text: c + (c === defCat && D.cat === undefined ? ' (automatic)' : ''), selected: curCat() === c ? true : null })));
  catSel.append(h('option', { value: '__new', text: '+ New category…' }));
  const catText = () => 'Saved as a new note' + (curCat() ? ' in the category "' + curCat() + '"' : ' with no category') + ', named after your title or first line.';
  const catHint = h('span', { class: 'hub-muted hub-small', text: catText() });
  const catRow = h('div', { class: 'hub-fwcat' }, h('span', { class: 'hub-small hub-muted', text: 'Save in' }), catSel, catHint);
  const savedRow = D.last ? h('div', { class: 'hub-fwsaved' }, ico('check'), h('span', null, 'Saved ', h('a', { class: 'hub-wl', text: D.last.title, 'data-tip': 'Open the note you just saved', onclick: () => openFilePath(D.last.path, null) }), D.last.cat ? ' in ' + D.last.cat : ''), h('span', { class: 'hub-sp' }),
    h('button', { class: 'hub-btn', text: 'Open', onclick: () => openFilePath(D.last.path, null) }), h('button', { class: 'hub-btn flat', 'aria-label': 'Dismiss', text: '×', onclick: () => { D.last = null; P.saveUi(); P.refresh(); } })) : null;
  const save = () => guarded('freewrite', save0);
  const save0 = async () => {
    const text = ta.value.trim(), userTitle = title.value.trim(); if (!text) { toast('Write something first'); return; }
    const first = text.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60), t2 = title.value.trim() || first || 'Freewrite ' + todayKey();
    const cat = curCat(), f = await P.store.createNote({ title: t2, body: text + '\n', category: cat }), undoLog = logCapture({ kind: 'note', text: f.basename, path: f.path, category: cat });
    D.title = ''; D.text = ''; D.last = { path: f.path, title: f.basename, cat }; P.ui.fw = { end: 0, min: T.min }; P.saveUi(); P.learn('write'); P.refresh();
    toast('Saved as "' + f.basename + '"' + (cat ? ' in ' + cat : ''), async () => { await P.app.vault.trash(f, true); P.store.invalidate(); D.last = null; if (!D.text) { D.text = text; D.title = userTitle; } undoLog(); P.saveUi(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    await offerLinks(f); /* the setting promises this for a freewrite; the note is brand new, so links go inside it only */
  };
  const timerRow = h('div', { class: 'hub-fwbar' }, h('span', { class: 'hub-small hub-muted', text: 'Timer' }),
    seg([{ v: 5, l: '5' }, { v: 10, l: '10' }, { v: 25, l: '25' }], T.min, (v) => { T.min = v; if (T.end) T.end = Date.now() + v * 60000; P.saveUi(); P.refresh(); }), h('span', { class: 'hub-small hub-muted', text: 'min' }),
    T.end ? h('b', { class: 'hub-fwtime', text: fmtClock(T.end - Date.now()) }) : null,
    h('button', { class: 'hub-btn' + (T.end ? '' : ' pri'), onclick: () => { P.ui.fw = T.end ? { end: 0, min: T.min } : { end: Date.now() + T.min * 60000, min: T.min, notified: false }; P.saveUi(); P.refresh(); } }, ico(T.end ? 'stop' : 'play'), T.end ? 'Stop timer' : 'Start timer'),
    h('span', { class: 'hub-sp' }), count, saved);
  return section({ hue: 'butter', icon: 'pen', title: 'Freewrite', tour: 'freewrite', count: 'a scratch box that becomes a note', body: [title, ta, timerRow, catRow, savedRow, h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', onclick: save }, ico('check'), 'Save as a new note'),
    h('button', { class: 'hub-btn flat', text: 'Clear', onclick: () => { D.title = ''; D.text = ''; P.saveUi(); P.refresh(); } }), h('button', { class: 'hub-btn', text: 'Distill selection', 'data-tip': 'Turn the text you selected into a new note titled as a claim', onclick: () => { const s = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim(); if (!s) { toast('Select some text in the box first'); return; } new DistillModal(P.app, { text: s, source: '' }).open(); } }), h('span', { class: 'hub-muted hub-small', text: 'Words you write here count toward your goal. Saving creates a new note.' }))] });
}
const WRITE_REG = [
  { id: 'today', label: 'Today', span: 'w12', tip: 'Your writing goal for today, your streak and the last seven days', build: (B) => {
    const it = rhythmItems()[0], hist = HABIT().hist, days = dayKeys(7).map((d) => ({ l: DOW[(new Date(d + 'T00:00:00').getDay() + 6) % 7][0], v: (hist[d] || { w: 0 }).w, tip: d + ': ' + (hist[d] || { w: 0 }).w + ' words' }));
    const wk = days.reduce((a, b) => a + b.v, 0), pick = pickupNotes()[0], any = habitStreak('w');
    const bars = barsChart(days, 'butter');
    return h('div', { class: 'hub-wtoday' }, h('div', { class: 'big' }, ringWithIcon(it, 96), h('div', { class: 'tx' }, h('div', { class: 'n' }, h('b', { text: it.val }), ' / ' + it.goal + ' words'),
      h('div', { class: 'hub-muted', text: it.pct >= 1 ? 'Goal met. Anything more is a bonus.' : it.val ? it.goal - it.val + ' to go. You are warm.' : 'Nothing yet. Ten minutes is plenty.' }),
      h('div', { class: 'hub-chips hub-gap2' }, any ? h('span', { class: 'hub-chip', 'data-hue': 'butter', text: any + '-day writing streak' }) : null, h('span', { class: 'hub-chip', 'data-hue': 'sky', text: wk + ' words this week' })))),
      h('div', { class: 'wk' }, bars), h('div', { class: 'cta' }, h('button', { class: 'hub-btn pri', onclick: () => { const el = activeDocument.querySelector('.hub-fwbox'); if (el) el.focus(); } }, ico('pen'), 'Freewrite'),
        pick ? h('button', { class: 'hub-btn', onclick: () => focusStartNote(pick, 10) }, ico('play'), 'Continue "' + (pick.t.length > 22 ? pick.t.slice(0, 21) + '…' : pick.t) + '"') : null, h('button', { class: 'hub-btn', 'data-tip': 'Set a goal and see your history', onclick: () => B.go('stats') }, ico('target'), 'Goals')));
  } },
  { id: 'freewrite', label: 'Freewrite', span: 'w8', tip: 'Write without stopping. It becomes a note when you save', build: (B) => freewriteSection(B) },
  { id: 'prompt', label: 'Prompt', span: 'w4', tip: 'Something to write about, drawn from your own notes first', build: (B) => {
    const pr = currentPrompt();
    return section({ hue: 'rose', icon: 'bulb', title: 'Write about this', count: KIND_LABELS[pr.kind], tour: 'prompt', body: [wgKindChips(), h('div', { class: 'hub-prompt2 hub-wg-prompt' }, h('span', { class: 'hub-wg-qm', 'aria-hidden': 'true', text: '\u201C' }), h('p', { text: pr.text })), pr.note ? h('div', { class: 'hub-muted hub-small hub-gap2' }, 'From ', h('a', { class: 'hub-wl', text: pr.note.t, onclick: () => openNote(pr.note) })) : null,
      h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', 'data-tip': pr.note && (pr.kind === 'question' || pr.kind === 'stub') ? 'Open the note and start a ten minute session' : 'Creates a new note with the prompt as its first line and starts a ten minute session', onclick: () => startPrompt(pr) }, ico('pen'), 'Write about this'),
        h('button', { class: 'hub-btn', onclick: () => { P.ui.write.pi = (P.ui.write.pi || 0) + 1; P.saveUi(); P.refresh(); } }, ico('dice'), 'Another prompt'))] });
  } },
  { id: 'finish', label: 'Finish line', span: 'w6', tip: 'Drafts that are close, and short notes that could become something', build: (B) => {
    const drafts = P.store.notes().filter((n) => n.s && n.s !== STATUS_ORDER[0] && !isDoneStatus(n.s) && !isOwnFile(n.path) && d1NotWork(n)).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 5), rows = h('ul', { class: 'hub-rows' }); /* seedlings first: the notes still waiting to be developed */
    drafts.forEach((n) => { const w = countWords((P.search.docs.get(n.path) || { text: '' }).text); rows.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't')), chip(n.s, STATUS_HUE[n.s]), h('span', { class: 'rt', text: w + ' w' }), h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Continue', onclick: () => openAtEnd(n) }), h('button', { class: 'hub-btn', text: '10 min', onclick: () => focusStartNote(n, 10) })))); });
    if (!drafts.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'No notes in progress. Give a note a status and it shows up here.' })));
    return section({ hue: 'sage', icon: 'flag', title: 'Finish line', count: drafts.length + ' in progress', tour: 'finish', body: [rows, h('div', { class: 'hub-foot' }, h('span', { text: 'Finishing beats starting' }), aiButton('ideas', drafts[0] || null, 'Ideas'))] });
  } },
  { id: 'inspire', label: 'Inspire me', span: 'w6', tip: 'An old note to reflect on, and a line you saved', build: (B) => {
    const n = pastNote(), q = quoteOfDay(), W = P.ui.write, body = h('div');
    if (n) {
      const ex = excerptOf(n, 260);
      body.append(h('div', { class: 'hub-sub3', text: 'From your past · ' + rel(n.cr) }), h('a', { class: 'hub-wl ti hub-inspt', text: n.t, onclick: () => openNote(n) }), h('div', { class: 'hub-quote2', text: ex + '…' }),
        h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', 'data-tip': 'Creates a new note linking to this one, ready for you to answer: what do I think now?', onclick: () => guarded('reflect', async () => { const f = await P.store.createNote({ title: 'Reflection on ' + n.t, body: '# Reflection on [[' + n.t + ']]\n\nWritten ' + n.cr + '. What do I think now?\n\n', category: categoryGuess('Thoughts', 'Journal') }); P.learn('write'); P.refresh(); await P.app.workspace.getLeaf(false).openFile(f); }) }, ico('pen'), 'Reflect'),
          h('button', { class: 'hub-btn', text: 'Read it', onclick: () => openNote(n) }), h('button', { class: 'hub-btn flat', onclick: () => { W.ii = (W.ii || 0) + 1; P.saveUi(); P.refresh(); } }, ico('dice'), 'Another')));
    }
    if (q) body.append(h('div', { class: 'hub-sub3 hub-gap2', text: 'A line you saved' }), h('blockquote', { class: 'hub-quote3', text: q.q }), h('div', { class: 'hub-muted hub-small' }, 'from ', h('a', { class: 'hub-wl', text: q.n.t, onclick: () => openNote(q.n) }), ' · ', h('a', { class: 'hub-link', text: 'another', onclick: () => { W.qi = (W.qi || 0) + 1; P.saveUi(); P.refresh(); } })));
    if (!n && !q) body.append(h('div', { class: 'hub-muted', text: 'Nothing to look back on yet. Old notes and lines you save will appear here as they age.' }));
    return section({ hue: 'teal', icon: 'spark', title: 'Inspire me', tour: 'inspire', body });
  } },
  { id: 'starts', label: 'Start a note', span: 'w6', tip: 'Ready-made notes grouped by category. Each creates one new note in a category you already use and opens it', build: (B) => typeof startNoteSection === 'function' ? startNoteSection(B) : section({ hue: 'sky', icon: 'plus', title: 'Start something', body: [h('div', { class: 'hub-chips' }, WRITE_TEMPLATES.map((t) => h('button', { class: 'hub-btn', text: t.k, 'data-tip': t.tip + '. Creates a new note.', onclick: () => newFromTemplate(t) }))), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Each one creates a new note in a category you already use and opens it, ready to type.' })] }) },
  { id: 'log', label: 'Your writing', span: 'w6', tip: 'The last two weeks, and milestones you have reached', build: (B) => {
    const st = writeStats(), hist = HABIT().hist, days = dayKeys(14).map((d) => ({ l: d.slice(8), v: (hist[d] || { w: 0 }).w })), best = Math.max(0, ...Object.keys(hist).map((k) => hist[k].w || 0)), active = st.keys.filter((k) => (hist[k].w || 0) > 0);
    return section({ hue: 'butter', icon: 'layers', title: 'Your writing', count: st.words + ' words tracked', body: [barsChart(days, 'butter'), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Best day ' + best + ' words · average ' + (active.length ? Math.round(st.words / active.length) : 0) + ' on days you wrote · ' + st.sessions + ' timed sessions' }),
      h('div', { class: 'hub-sub3 hub-gap2', text: 'Milestones' }), h('div', { class: 'hub-chips' }, MILESTONES.map((m) => { const ok = m.test(st); return h('span', { class: 'hub-chip hub-mile' + (ok ? ' got' : ''), 'data-hue': ok ? 'sage' : null, 'data-tip': m.tip, text: (ok ? '✓ ' : '') + m.label }); }))] });
  } },
  { id: 'content', label: 'Content pipeline', span: 'w12', tip: 'Ideas moving from first spark to posted, with stages you can rename', build: (B) => contentSection(B) },
  { id: 'questions', label: 'Open questions', span: 'w6', tip: 'Questions you wrote in your notes and never answered', build: (B) => {
    const qs = openQuestions().slice(0, 5), rows = h('ul', { class: 'hub-rows' });
    qs.forEach((x) => rows.append(h('li', { class: 'two' }, h('span', { class: 'tx wrap' }, h('div', { class: 'ell', text: x.q }), h('a', { class: 'hub-wl hub-small hub-muted', text: x.n.t, onclick: () => openNote(x.n) })), h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Answer it', onclick: () => startPrompt({ kind: 'question', note: x.n, line: x.i, text: x.q }) })))));
    if (!qs.length) rows.append(h('li', null, h('span', { class: 'hub-muted', text: 'No open questions found.' })));
    return section({ hue: 'rose', icon: 'bulb', title: 'Open questions', count: qs.length ? 'unanswered' : '', body: rows });
  } }
];
function pageWrite(B) {
  const p = h('div', { class: 'hub-page' });
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Show up, write something, finish something' }), h('h1', { class: 'hub-title', text: 'Write' })), h('div', { class: 'hub-actions' }, v8pBtn('write'))));
  p.append(renderSections('write', WRITE_REG, B, null, 'grid'));
  return p;
}
