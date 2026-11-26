/* ---------- Write: a letter to yourself about the month ----------
   Built by rules from what you logged in the month: counts by kind, the best and worst rated, who you were with, what you spent, what has no
   text yet, and one closing question. You edit it, then Save makes one NEW note in your Letters folder (Year in sentences reads it from
   there). The optional "Polish with my AI" sends the draft to your own assistant after the usual confirmation. Nothing existing is edited.

   P.ui.mletter = { month: 'YYYY-MM', text, gen, saved: { 'YYYY-MM': path } }   text is what is in the box, gen is what the rules wrote */
const monthLabel = (m) => MONTHS[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4);
function mlData() {
  const U = P.ui, ml = U.mletter && typeof U.mletter === 'object' && !Array.isArray(U.mletter) ? U.mletter : (U.mletter = { month: '', text: '', gen: '', saved: {} }); /* one object, so every closure edits the same state */
  if (!/^\d{4}-\d{2}$/.test(ml.month || '')) ml.month = '';
  ['text', 'gen'].forEach((k) => { if (typeof ml[k] !== 'string') ml[k] = ''; });
  if (!ml.saved || typeof ml.saved !== 'object' || Array.isArray(ml.saved)) ml.saved = {};
  return ml;
}
/* The month to offer first: this month once it is nearly over, otherwise the month just finished. */
function defaultLetterMonth() { const d = D(todayKey()); return d.getDate() >= 25 ? key(d).slice(0, 7) : key(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7); }
function letterMonths() {
  const out = [], d = D(todayKey());
  for (let i = 0; i < 12; i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(key(x).slice(0, 7)); }
  return out;
}
/* What counts as logged: a note of one of your Log kinds, or any note that carries a rating. Chartroom's own notes are left out. */
function loggedIn(month) {
  const kinds = logKinds(), own = [decisionsFolder(), footprintsFolder(), lettersFolder()];
  return P.store.notes().filter((n) => !isOwnFile(n.path) && !isPerson(n) && !own.some((f) => inFolder(n, f)) && noteDay(n).slice(0, 7) === month && (kinds.some((k) => ofKind(n, k)) || noteRating(n) != null));
}
const bodyWords = (n) => countWords(stripFrontmatter((P.search.docs.get(n.path) || { text: '' }).text));
const kindWord = (n) => { const k = logKinds().find((x) => ofKind(n, x)); return k ? k.name : (n.ty[0] ? typeNorm(n.ty[0]) : 'note'); };
const plural = (w, c) => w.toLowerCase() + (c === 1 ? '' : 's');
const andList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const CLOSERS = { restaurant: 'Which of these would you go back to, and what made it worth it?', film: 'What stayed with you after the credits?', book: 'What is the one idea you would tell a friend?', coffee: 'Which one did you actually taste, and what was it like?', idea: 'Which idea deserves an hour next month?', trip: 'What is the one moment from the trip you want to keep?' };
/* The facts behind the letter, so the page can show them and the text can use them. */
function letterFacts(month) {
  const list = loggedIn(month), by = {}, who = {}, places = {};
  list.forEach((n) => { const w = kindWord(n); by[w] = (by[w] || 0) + 1; n.pe.forEach((p) => { who[p] = (who[p] || 0) + 1; }); const pl = notePlace(n); if (pl) places[pl] = (places[pl] || 0) + 1; });
  const top = (m) => Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1));
  const rated = list.filter((n) => noteRating(n) != null).sort((a, b) => noteRating(b) - noteRating(a) || (a.t < b.t ? -1 : 1));
  const costs = list.map(noteCost).filter((x) => x != null);
  const thin = list.filter((n) => bodyWords(n) < 15 && !(n.s && !isDoneStatus(n.s) && /^(to |want)/i.test(n.s))).sort((a, b) => (noteRating(b) || 0) - (noteRating(a) || 0));
  return { list, by, kinds: top(by), who: top(who).map((p) => [p, who[p]]), places: top(places).map((p) => [p, places[p]]), rated, best: rated.filter((n) => noteRating(n) >= 8).slice(0, 2), worst: rated.filter((n) => noteRating(n) <= 4).slice(-1), spend: costs.reduce((a, b) => a + b, 0), spendN: costs.length, thin: thin.slice(0, 3) };
}
function letterText(month) {
  const f = letterFacts(month), name = MONTHS[Number(month.slice(5, 7)) - 1], L = ['Dear me,', ''];
  if (!f.list.length) { L.push(name + ': nothing was logged. What got in the way, or what happened that did not need a log?', '', 'Log one thing today, on the Capture page, Log tab, and the next letter will have more to say.'); return L.join('\n') + '\n'; }
  L.push(name + ': you logged ' + f.list.length + ' thing' + (f.list.length === 1 ? '' : 's') + ', ' + andList(f.kinds.map((k) => f.by[k] + ' ' + plural(k, f.by[k]))) + '.');
  const para = [];
  if (f.best.length) para.push('Best rated: ' + andList(f.best.map((n) => n.t + ' (' + noteRating(n) + '/10)')) + '.');
  if (f.worst.length) para.push('The one you would skip next time: ' + f.worst[0].t + ' (' + noteRating(f.worst[0]) + '/10).');
  if (para.length) L.push(para.join(' '));
  const soc = [];
  if (f.who.length) soc.push('Time with ' + andList(f.who.slice(0, 3).map((p) => p[0] + ' (' + p[1] + ')')) + '.');
  if (f.places.length && f.places[0][1] >= 2) soc.push('Most often at ' + f.places[0][0] + ' (' + f.places[0][1] + ').');
  if (f.spendN) soc.push('You spent about ' + fmtNum(Math.round(f.spend)) + ' on ' + f.spendN + ' of them.');
  if (soc.length) L.push(soc.join(' '));
  if (f.thin.length) L.push('Not yet written about: ' + andList(f.thin.map((n) => n.t)) + '. A line each would be enough.');
  L.push('', (CLOSERS[typeNorm(f.kinds[0])] || 'What do you want more of next month?'), '', 'From me, on ' + longDate(todayKey()) + '.');
  return L.join('\n') + '\n';
}
const letterTitle = (m) => 'Monthly letter ' + m;
const letterNote = (m) => P.store.fileAt(normalizePath(lettersFolder() + '/' + letterTitle(m) + '.md')) || (mlData().saved[m] ? P.store.fileAt(mlData().saved[m]) : null);
async function saveLetter(month, text, again) {
  return guardedSave('mletter:' + month, async () => {
    const body = String(text || '').trim(); if (!body) { toast('Write something first'); return null; }
    const ex = letterNote(month);
    if (ex && !again) { toast('"' + ex.basename + '" already exists, so Chartroom did not overwrite it. Opened it.'); await P.app.workspace.getLeaf(false).openFile(ex); return null; }
    const f = await P.store.createNote({ title: letterTitle(month), folder: lettersFolder(), category: categoryGuess('Journal', 'Thoughts'), extra: ['tags:', '  - monthly-letter', 'month: ' + month], body: '\n# ' + letterTitle(month) + '\n\n' + body + '\n' });
    const ml = mlData(), was = ml.saved[month]; ml.saved[month] = f.path; P.saveUi(); P.logEvent('letter'); P.refresh();
    toast('Created "' + f.basename + '" in ' + lettersFolder() + '. No existing note was changed.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); if (was) ml.saved[month] = was; else delete ml.saved[month]; P.saveUi(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
async function polishLetter(ta, onDone) {
  const S = P.settings, text = ta.value.trim(); if (!text) { toast('Write something first'); return; }
  const provider = S.provider, model = resolveModel(S, provider, ''), system = 'You polish a short personal letter that a person wrote to themselves from their own logs. Keep every fact, name, number and date exactly as given. Do not add facts, places or feelings that are not there. Keep it warm, plain and in the same voice, under 220 words, in English. Reply with the letter only.';
  try {
    if (S.aiConfirm && !(await confirmSend(system + '\n### Letter\n' + text, provider, model))) return;
    if (!(await confirmHost(provider))) return;
    toast('Asking ' + PROVIDERS[provider].label + '…');
    const reply = String(await callModel({ provider, model, apiKey: P.getKey(provider), system, messages: [{ role: 'user', content: text }] }) || '').trim();
    if (!reply) { toast('The assistant sent nothing back. Your letter is unchanged.'); return; }
    onDone(reply, text);
  } catch (e) { toast(e.message || 'Could not reach the assistant', null); }
}
function monthlyLetterSection(B) {
  const ml = mlData(), months = letterMonths(); if (months.indexOf(ml.month) < 0) { ml.month = defaultLetterMonth(); ml.text = ''; ml.gen = ''; }
  const month = ml.month, gen = letterText(month);
  if (!ml.text || (ml.text === ml.gen && ml.gen !== gen)) { ml.text = gen; ml.gen = gen; } /* an unedited letter follows the logs; an edited one is never overwritten */
  const f = letterFacts(month), ex = letterNote(month);
  const sel = h('select', { class: 'hub-mlsel', 'aria-label': 'Month for the letter', 'data-tip': 'Choose the month. The letter is rebuilt from what you logged in it, unless you have already edited this one.', onchange: () => { ml.month = sel.value; ml.text = ''; ml.gen = ''; P.saveUi(); P.refresh(); } },
    months.map((m) => h('option', { value: m, text: monthLabel(m) + ' · ' + loggedIn(m).length + ' logged', selected: m === month ? true : null })));
  const ta = h('textarea', { class: 'hub-mltext', rows: '10', 'aria-label': 'Your monthly letter, editable', 'data-tip': 'Written by rules from your logs. Change anything you like. Saving makes a new note; your logs are not touched.' });
  ta.value = ml.text; ta.addEventListener('input', debounce(() => { ml.text = ta.value; P.saveUi(); }, 300));
  const chips = h('div', { class: 'hub-chips' }, h('span', { class: 'hub-chip', 'data-hue': f.list.length ? 'sage' : 'stone', 'data-tip': 'Notes of your Log kinds, or with a rating, dated in this month', text: f.list.length + ' logged' }),
    f.rated.length ? h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Logged notes that have a rating', text: f.rated.length + ' rated' }) : null, f.who.length ? h('span', { class: 'hub-chip', 'data-hue': 'rose', 'data-tip': 'People named in the people property', text: f.who.length + ' ' + (f.who.length === 1 ? 'person' : 'people') }) : null,
    f.spendN ? h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'Added up from the ' + logRole('cost') + ' property', text: fmtNum(Math.round(f.spend)) + ' spent' }) : null, f.thin.length ? h('span', { class: 'hub-chip', 'data-hue': 'teal', 'data-tip': 'Logged items with almost no text', text: f.thin.length + ' not yet written about' }) : null);
  const saveBtn = h('button', { class: 'hub-btn pri', 'data-tip': ex ? 'This month\'s letter is already saved. Opens it; nothing is overwritten.' : 'Creates one new note in ' + lettersFolder() + '. Year in sentences reads it from there. Your logs are not changed.', onclick: async () => { ml.text = ta.value; P.saveUi(); await saveLetter(month, ta.value, false); } }, ico(ex ? 'link' : 'check'), ex ? 'Open the saved letter' : 'Save as new note');
  const again = h('button', { class: 'hub-btn flat', 'data-tip': 'Throw away your edits and write the letter again from your logs. Undo is offered.', onclick: () => { const prev = ta.value; ml.text = gen; ml.gen = gen; P.saveUi(); P.refresh(); toast('Started again from your logs.', () => { ml.text = prev; P.saveUi(); P.refresh(); }); } }, ico('refresh'), 'Start again');
  const polish = P.settings.aiEverywhere !== false ? h('button', { class: 'hub-btn ai', 'data-tip': 'Sends this draft to your own assistant to smooth the wording, after the usual confirmation. You see and edit the result. Needs an API key.', onclick: () => polishLetter(ta, (reply, prev) => { ta.value = reply; ml.text = reply; P.saveUi(); toast('Polished. Edit as you like.', () => { ta.value = prev; ml.text = prev; P.saveUi(); P.refresh(); }); }) }, ico('spark'), 'Polish with my AI') : null;
  return section({ hue: 'butter', icon: 'clock', title: 'Letter to yourself', count: monthLabel(month), tour: 'mletter',
    ctl: sel, body: [chips, h('div', { class: 'hub-gap2' }, ta), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Written by rules from your logs. You edit, then save it as a new note called "' + letterTitle(month) + '" in ' + lettersFolder() + '.' }),
      h('div', { class: 'hub-chips hub-gap2' }, saveBtn, ml.text !== gen ? again : null, polish, ex ? h('a', { class: 'hub-link', text: 'Saved as ' + ex.basename, 'data-tip': 'Open the saved letter', onclick: () => openNote({ file: ex }) }) : null)] });
}
(function addMonthlyLetter() {
  const at = WRITE_REG.findIndex((r) => r.id === 'starts');
  WRITE_REG.splice(at + 1, 0, { id: 'monthly', label: 'Letter to yourself', span: 'w6', tip: 'A letter about the month, written by rules from what you logged: counts, best rated, people, spend and what has no text yet. You edit it and save it as a new note in your Letters folder.', build: (B) => monthlyLetterSection(B) });
})();
