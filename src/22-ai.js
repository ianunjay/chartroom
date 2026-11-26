/* ---------- the assistant, woven through the pages ----------
   Every action below is a button on a page. It opens the assistant with a module note (editable, in your modules folder),
   a question, and a bundle of context taken from that page. Replies that propose changes still go through the approval list.
   Settings control which actions show, what the assistant may propose, how it answers, how much it sees, and whether it asks first. */
const ctxLine = (n) => '- ' + n.t + (n.pc ? ' [' + n.pc + ']' : '') + (n.s ? ' (status ' + n.s + ')' : '') + ' · modified ' + n.md;
function planContext() {
  const t = todayKey(), vt = scanVaultTasks().filter((x) => x.state === 'open' && x.due && dayDiff(x.due, t) <= 7);
  const q = P.store.tasks.filter((x) => !x.done);
  return 'Right now the user has ' + P.ui.mins + ' minutes and ' + ['', 'low', 'medium', 'high'][P.ui.eng] + ' energy.\n\nQueue (' + q.length + ' open):\n' + q.slice(0, 25).map((x) => '- ' + x.text + ' [' + x.min + ' min, ' + ['', 'low', 'med', 'high'][x.energy] + (x.due ? ', due ' + x.due : '') + ']' + (x.start ? ' start: ' + x.start : '')).join('\n') +
    '\n\nDue within a week in other notes:\n' + (vt.slice(0, 15).map((x) => '- ' + x.text + ' (due ' + x.due + ', in "' + x.n.t + '")').join('\n') || '(none)') + '\n\nInbox lines: ' + P.store.inbox.length + '\nWritten today: ' + todayHabit().w + ' words. Finished today: ' + todayHabit().t + ' tasks.';
}
function listsContext(arg) {
  const t = todayKey(), by = {};
  scanVaultTasks().filter((x) => x.state === 'open' && !isHidden(x) && (!arg || x.n.path === arg.path)).forEach((x) => { (by[x.n.path] = by[x.n.path] || { n: x.n, items: [] }).items.push(x); });
  return Object.values(by).filter((g) => arg || dayDiff(t, g.n.md) > 30).sort((a, b) => b.items.length - a.items.length).slice(0, arg ? 1 : 6)
    .map((g) => '### ' + g.n.t + ' (last modified ' + g.n.md + ')\n' + g.items.slice(0, 25).map((x) => '- ' + x.text + (x.head ? ' [under "' + x.head + '"]' : '')).join('\n')).join('\n\n') || '(no old lists)';
}
function weaveContext() {
  return weaveSuggestions(false).slice(0, 12).map((x, i) => (i + 1) + '. In "' + x.s.t + '": ' + (P.settings.aiTitlesOnly ? '' : '"…' + x.ctx[0].slice(-60) + '[' + x.ctx[1] + ']' + x.ctx[2].slice(0, 60) + '…" ') + '→ link to note "' + x.t.t + '"' + (x.t.pc ? ' [' + x.t.pc + ']' : '')).join('\n');
}
function reflectContext() {
  const s = since7(), days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = key(d), x = HABIT().hist[k] || { w: 0, r: 0, p: 0 }; days.push(k + ': ' + x.w + ' words, ' + Math.floor(x.r / 60) + ' min reading, ' + (x.p || 0) + ' pomodoros, ' + P.ui.donelog.filter((e) => e.d === k).length + ' tasks done'); }
  return weeklySummaryMd() + '\n\nDay by day:\n' + days.join('\n') + '\n\nGoals: ' + HABIT().goals.words + ' words, ' + HABIT().goals.read + ' min reading, ' + HABIT().goals.tasks + ' tasks a day.';
}
async function ideasContext(n) {
  n = n || pickupNotes()[0];
  if (!n) return '(no note to continue)';
  const txt = c1Gate(n.file).mode !== 'full' ? '(hidden by privacy setting or a rule)' : await P.app.vault.cachedRead(n.file);
  return 'Note: ' + n.t + (n.pc ? ' [' + n.pc + ']' : '') + '\nTopics: ' + (n.tp.join(', ') || '-') + '\n\nBeginning:\n' + txt.slice(0, 700) + '\n\nWhere the user stopped (the end):\n' + txt.slice(-1800);
}
async function tidyContext() {
  const miss = healthStats().find((r) => r.k === 'cat').miss.slice(0, 10), cats = {}, tops = {};
  P.store.notes().forEach((n) => { n.c.forEach((c) => { cats[c] = (cats[c] || 0) + 1; }); n.tp.forEach((c) => { tops[c] = (tops[c] || 0) + 1; }); });
  const top = (m, k) => Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, k).join(', ');
  const parts = [];
  for (const n of miss) parts.push('### ' + n.t + ' (folder ' + (n.f || 'root') + ', tags ' + (n.tg.join(', ') || '-') + ')\n' + (P.settings.aiTitlesOnly ? '' : (await fileText(n.file, 400))));
  return 'Existing categories: ' + top(cats, 25) + '\nExisting topics: ' + top(tops, 40) + '\n\nNotes with no category:\n' + parts.join('\n\n');
}
async function prepContext(arg) {
  let re; try { re = new RegExp(P.settings.meetingPattern || 'meeting|1-1|1:1', 'i'); } catch (e) { re = /meeting|1-1|1:1/i; } const W = (P.settings.workFolder || '').trim();
  const meet = P.store.notes().filter((n) => (W ? inFolder(n, W) : true) && (re.test(n.t) || n.pc === 'Meetings' || n.ty.indexOf('Meetings') >= 0) && (!arg || n.t.toLowerCase().indexOf(String(arg).toLowerCase()) >= 0 || n.pe.some((p) => p.toLowerCase() === String(arg).toLowerCase()))).sort((a, b) => (a.cr < b.cr ? 1 : -1)).slice(0, 5), parts = [];
  for (const n of meet) parts.push('### ' + n.t + ' (' + n.cr + ')' + (n.pe.length ? ' people: ' + n.pe.join(', ') : '') + '\n' + (await fileText(n.file, 900)));
  const open = scanVaultTasks().filter((x) => x.state === 'open' && !isHidden(x) && (!W || inFolder(x.n, W))).slice(0, 12).map((x) => '- ' + x.text + ' (in "' + x.n.t + '")').join('\n');
  return (arg ? 'Preparing for: ' + arg + '\n\n' : '') + 'Recent meeting notes:\n' + (parts.join('\n\n') || '(none found)') + '\n\nOpen work tasks:\n' + (open || '(none)');
}
const AI_ACTIONS = [
  { id: 'plan', label: 'Plan my day', module: 'Plan my day', tip: 'Ask the assistant to pick and order today\'s tasks from your queue, deadlines, energy and time. You approve anything it adds.', ask: () => 'Plan my day', extra: () => planContext() },
  { id: 'lists', label: 'Rescue old tasks', module: 'Old lists', tip: 'Ask which unchecked boxes in old lists are still worth doing. It can propose them for your queue.', ask: () => 'Which of these old tasks are still live?', extra: (a) => listsContext(a) },
  { id: 'links', label: 'Judge these links', module: 'Link judge', tip: 'Ask whether the top suggested links are worth making. Read-only: it only gives opinions.', ask: () => 'Which of these links are worth making?', extra: () => weaveContext() },
  { id: 'reflect', label: 'Draft my reflection', module: 'Weekly reflection', tip: 'Ask for a short reflection on your week, from what you actually did.', ask: () => 'Draft my weekly reflection', extra: () => reflectContext() },
  { id: 'ideas', label: 'Ideas to continue', module: 'Writing ideas', tip: 'Ask for three directions to continue the note you were writing. It never writes it for you.', ask: () => 'Give me three ways to continue this note', extra: (a) => ideasContext(a) },
  { id: 'tidy', label: 'Suggest properties', module: 'Tidy suggestions', tip: 'Ask for categories and topics for notes that have none. You approve each change.', ask: () => 'Suggest properties for these notes', extra: () => tidyContext() },
  { id: 'prep', label: 'Prep a meeting', module: 'Meeting prep', tip: 'Ask for a briefing from recent meeting notes and open work tasks.', ask: (a) => (a ? 'Prep my meeting with ' + a : 'Prep my next meeting'), extra: (a) => prepContext(a) }
];
const aiOn = (id) => P.settings.aiEverywhere !== false && (P.settings.aiOff || []).indexOf(id) < 0;
function aiButton(id, arg, label) {
  if (!aiOn(id)) return null;
  const a = AI_ACTIONS.find((x) => x.id === id);
  return h('button', { class: 'hub-btn ai', 'data-tip': a.tip + (P.getKey(P.settings.provider) ? '' : ' Needs an API key: Settings, Chartroom.'), onclick: () => runAi(id, arg) }, ico('spark'), label || a.label);
}
async function ensureModule(name) {
  let m = P.modules().find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!m) { await seedModules(); await loadModules(); m = P.modules().find((x) => x.name.toLowerCase() === name.toLowerCase()); }
  return m;
}
async function runAi(id, arg) {
  if (C1_SCOPED[id]) return c1OpenScope(id, arg); /* property actions ask which notes first (55-c1-scope.js) */
  const a = AI_ACTIONS.find((x) => x.id === id), m = await ensureModule(a.module);
  if (!m) { toast('Could not find the module note "' + a.module + '" in ' + P.settings.modulesFolder); return; }
  const extra = await a.extra(arg);
  P.assistantContext = null;
  await P.openAssistant(m.id, { ask: a.ask(arg), extra });
  P.learn('ai');
}
/* Creates the assistant-action module notes that are missing. Names are compared ignoring case, and a module you
   edited or renamed is never touched. */
async function seedModules() {
  const S = P.settings, made = [], dir = S.modulesFolder.replace(/\/$/, '');
  const have = new Set(P.app.vault.getMarkdownFiles().filter((f) => f.path.indexOf(dir + '/') === 0).map((f) => f.basename.toLowerCase()));
  for (const name of AI_ACTIONS.map((a) => a.module)) {
    if (have.has(name.toLowerCase()) || !MODULE_NOTES[name]) continue;
    if (!P.app.vault.getAbstractFileByPath(dir)) { try { await P.app.vault.createFolder(dir); } catch (e) { /* exists */ } }
    try { await P.app.vault.create(normalizePath(dir + '/' + name + '.md'), moduleText(MODULE_NOTES[name])); made.push(name); } catch (e) { /* a file with that name appeared meanwhile */ }
  }
  return made;
}
/* "Ask before sending": shows what is about to leave the device. */
class SendModal extends Modal {
  constructor(app, o) { super(app); this.o = o; this.done = false; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, o = this.o; el.empty(); el.addClass('hub-peek');
    const titles = (o.system.match(/^### .+$/gm) || []).map((x) => x.slice(4)).slice(0, 12);
    add(el, [h('h2', { text: 'Send this to ' + o.provider + '?' }), h('div', { class: 'hub-muted', text: '≈ ' + Math.round(o.system.length / 4) + ' tokens of your notes and instructions go to ' + o.model + ' using your own key.' }),
      titles.length ? h('div', null, h('div', { class: 'hub-sub3', text: 'Notes included' }), h('ul', { class: 'hub-rows' }, titles.map((t) => h('li', null, h('span', { class: 'tx', text: t }))))) : h('div', { class: 'hub-muted hub-small', text: 'No note text is included.' }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Send', onclick: () => { this.done = true; this.close(); } }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }),
        h('button', { class: 'hub-btn flat', text: 'Do not ask again', onclick: () => { P.settings.aiConfirm = false; P.savePlugin(); this.done = true; this.close(); } }))]);
  }
  onClose() { this.contentEl.empty(); this.o.resolve(this.done); }
}
const confirmSend = (system, provider, model) => new Promise((resolve) => new SendModal(P.app, { system, provider: PROVIDERS[provider].label, model, resolve }).open());
