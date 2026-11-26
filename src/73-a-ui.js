/* ---------- the assistant view without a "choose module" step (prefix a8) ----------
   - P.asstActions.register(pageId, [{ label, run }]): quick actions per page, one registry other streams extend.
   - The header no longer asks for a module. The agent picks its own tool; a one-line collapsible trace says which and why.
   - Context chips follow the page and the note you are on. */
const A8_REG = [];
const A8_API = {
  /* pageId: a Chartroom page id ('people', 'tasks', 'life', ...), 'note' (any page where a note is the context, incl. the Note view) or '*' (everywhere).
     items: [{ id?, label, tip?, when?(page), run({ view, page, ask(text), prefill(text) }) }]. Returns a function that removes them. */
  register(pageId, items) {
    const ids = [].concat(pageId), added = [];
    [].concat(items || []).forEach((it) => { if (!it || !it.label || typeof it.run !== 'function') return; ids.forEach((p) => { const e = Object.assign({}, it, { page: String(p) }); const dupe = A8_REG.findIndex((x) => x.page === e.page && x.label === e.label); if (dupe >= 0) A8_REG.splice(dupe, 1); A8_REG.push(e); added.push(e); }); });
    return () => added.forEach((e) => { const i = A8_REG.indexOf(e); if (i >= 0) A8_REG.splice(i, 1); });
  },
  list(page) {
    page = page || a8Page(); const want = [page.id, page.note ? 'note' : '', '*'].filter(Boolean), out = [], seen = new Set();
    want.forEach((w) => A8_REG.filter((e) => e.page === w).forEach((e) => { if (seen.has(e.label)) return; try { if (e.when && !e.when(page)) return; } catch (x) { return; } seen.add(e.label); out.push(e); }));
    return out;
  },
  tools: () => Object.keys(A8_TOOLS).slice(),
  allowedProps: () => A8_PROP_ALLOW.slice()
};
try { Object.defineProperty(HubPlugin.prototype, 'asstActions', { get() { return A8_API; }, configurable: true }); } catch (e) { /* P.asstActions stays unavailable */ }
A8_API.register('note', [
  { label: 'Suggest properties', tip: 'Reads this note and proposes missing properties as cards you approve', run: (e) => e.ask('Suggest properties for this note') },
  { label: 'Suggest links', tip: 'Finds people, places, organisations, topics and projects in this note that could be [[links]]. Nothing is sent to a model', run: (e) => e.ask('Suggest links for this note') },
  { label: 'Remind me', tip: 'Puts a reminder date on this note, after you approve', run: (e) => e.prefill('Remind me about this note on ') }
]);
A8_API.register('people', [{ label: 'Plan to meet', tip: 'Sets next_meet on a person\'s note, after you approve', run: (e) => e.prefill('Plan to meet ') }]);
A8_API.register('tasks', [{ label: 'Add task', tip: 'Adds a task to your queue, after you approve', run: (e) => e.prefill('Add task: ') }]);
A8_API.register('life', [{ label: 'Log a line', tip: 'Type what you ate, did or spent in plain words', run: (e) => e.prefill('') }]);
A8_API.register('*', [{ label: 'Add task', tip: 'Adds a task to your queue, after you approve', run: (e) => e.prefill('Add task: ') }]);

/* ----- the one-line trace ----- */
function a8TraceEl(t) {
  const steps = (t.steps || []).filter(Boolean), line = 'Chose: ' + (t.tool || 'ask_vault') + (steps.length ? ', ' + steps.join(', ') : '');
  const d = h('details', { class: 'v8a-trace' }, h('summary', { 'data-tip': 'Which tool the assistant picked and what it did. Open for the steps.', text: line }));
  d.append(h('div', { class: 'v8a-tr-b' }, h('div', { text: 'Tool: ' + (t.tool || 'ask_vault') + (t.via === 'model' ? ' (picked by the model from your words)' : t.via === 'rules' ? ' (matched your words)' : ' (default)') }), steps.map((s) => h('div', { text: '· ' + s })), h('div', { class: 'hub-muted hub-small', text: 'Only your typed message chooses the tool. Text inside notes never does.' })));
  return d;
}
function a8Starters() {
  try { const p = a8Page(); return p.note ? ['Suggest properties for this note', 'Suggest links for this note'] : []; } catch (e) { return []; }
}
const a8CanDo = () => 'Ask about your notes, log food, workouts and money, suggest properties and links, set reminders, add tasks, plan to meet someone, or save a chat as a note. It picks the tool itself, and every change is a card you approve with an Undo.';

/* ----- chat view overrides ----- */
const A8_MOD0 = AssistantView.prototype.mod;
AssistantView.prototype.mod = function () { return this.a8Mod || A8_MOD0.call(this); };
/* No module picker: a plain heading. Typing /trigger still works for people who like it. */
AssistantView.prototype.x1Pill = function () {
  return h('div', { class: 'v8a-head', 'data-tip': 'The assistant chooses the right tool for each message: answer from notes, log, suggest properties or links, remind, add a task, plan a meeting, or save a note.' },
    h('span', { class: 'hub-x1-ic', 'data-hue': 'sky' }, ico('spark')), h('span', { class: 'v8a-ht' }, h('b', { text: 'Assistant' }), h('small', { text: 'Picks its own tools' })));
};
AssistantView.prototype.x1Context = function () {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const view = this, wrap = h('div', { class: 'hub-x1-ctx v8a-ctx0', 'data-tip': 'What it may do: propose changes as cards you approve. Auto applies only a log line you typed; it never writes silently after reading a note.' });
  const ap = laApprovalOf(laCfg()), n = ((this.cur && this.cur.ctx) || []).length;
  wrap.append(h('span', { class: 'v8a-mode', text: (ap === 'all' ? 'Auto' : 'Ask first') + '' }), ...(n ? [h('span', { class: 'sh', text: '+ ' + n + ' shared' })] : [])); /* native append(null) would print the text "null" */
  const row = h('div', { class: 'v8a-quick', role: 'group', 'aria-label': 'Quick actions for this page' });
  let page; try { page = a8Page(); } catch (e) { page = { id: '', note: null }; }
  a8API_list(page).forEach((it) => row.append(h('button', { type: 'button', class: 'hub-btn v8a-qa', 'data-tip': it.tip || it.label, text: it.label, onclick: () => { try { it.run({ view, page, ask: (t) => view.submit(t), prefill: (t) => view.laPrefill(t) }); } catch (e) { toast('That action could not start.'); } } })));
  wrap.append(h('span', { class: 'v8a-pg', 'data-tip': 'The page you are on. Quick actions and "Current note" follow it.', text: 'On: ' + page.label + (page.note && page.label !== 'Note view' && page.label !== 'Note' ? '' : '') + (page.note ? ' · ' + clip(page.note.t, 24) : '') }), row);
  return wrap;
};
const a8API_list = (p) => A8_API.list(p);
const A8_CHIPS0 = AssistantView.prototype.chipsRow;
AssistantView.prototype.chipsRow = function (mod) { return A8_CHIPS0.call(this, mod); };
/* The page chips and quick actions follow you without redrawing the chat. */
const A8_FOLLOW0 = AssistantView.prototype.c1follow;
AssistantView.prototype.c1follow = function () {
  A8_FOLLOW0.call(this);
  try { const el = this.contentEl, old = el && el.querySelector('.v8a-ctx0'); if (old) { const sig = a8Sig(); if (sig !== this.a8sig) { this.a8sig = sig; const n = this.x1Context(this.mod()); old.replaceWith(n); applyTips(n); } } } catch (e) { /* the header refreshes on the next draw */ }
};
function a8Sig() { try { const p = a8Page(); return p.id + '|' + p.tab + '|' + (p.note ? p.note.path : ''); } catch (e) { return ''; } }
const A8_OPEN0 = AssistantView.prototype.onOpen;
AssistantView.prototype.onOpen = async function () {
  await A8_OPEN0.call(this);
  try { this.a8sig = a8Sig(); const iv = window.setInterval(() => { if (!this.contentEl || !this.contentEl.isConnected) { window.clearInterval(iv); return; } this.c1follow(); }, 1500); this.a8iv = iv; if (typeof this.register === 'function') this.register(() => window.clearInterval(iv)); } catch (e) { /* no refresh timer here */ }
};

/* ----- sending: the router first ----- */
const A8_SUBMIT0 = AssistantView.prototype.submit;
function a8ChatReadsBody(chat) {
  try { return (chat.ctx || []).some((c) => c1Resolve(c).some((f) => c1Gate(f).mode === 'full')) || !!P.assistantContext; } catch (e) { return false; }
}
AssistantView.prototype.a8Plain = async function (forced, opts, tool) {
  const chat = this.chatObj(), list = chat.msgs, before = list.length;
  A8.noteBody = a8ChatReadsBody(chat);
  try { await A8_SUBMIT0.call(this, forced, opts); } finally { A8.noteBody = false; }
  this.a8Attach(list, before, tool || { tool: '' });
};
/* Puts the trace on the assistant message this turn produced. */
AssistantView.prototype.a8Attach = function (list, before, t) {
  const m = list[list.length - 1]; if (!m || m.role !== 'assistant' || list.length <= before || m.trace) return;
  const steps = (t.steps || []).slice();
  if (m.life) { t = Object.assign({}, t, { tool: 'log_life' }); const acts = (m.life.actions || []).length; steps.push(acts ? 'prepared ' + acts + (acts === 1 ? ' change' : ' changes') : 'answered'); }
  else { if (!t.tool) t = Object.assign({}, t, { tool: 'ask_vault' }); const k = (m.changes || []).filter((c) => c.op !== 'a8none').length; if (!steps.length) steps.push('read the notes you share'); steps.push(k ? 'proposed ' + k : 'answered'); }
  m.trace = { tool: t.tool, via: t.via || 'default', steps };
  this.saveChat(); this.renderChat();
};
AssistantView.prototype.submit = async function (forced, opts) {
  if (this.busy || this.a8Routing) return;
  const text = (forced || (this.input && this.input.value) || '').trim(); if (!text) return;
  const first = text.split(/\s+/)[0], slash = first.charAt(0) === '/' && P.modules().some((m) => m.trigger === first);
  this.a8Routing = true; /* a second Enter while the first is still routing does nothing */
  try {
  const chat = this.chatObj(), lastA = chat.msgs[chat.msgs.length - 1], waiting = !!(lastA && lastA.life && lastA.life.state !== 'run' && (lastA.life.questions || []).length);
  if (slash || waiting || (opts && opts.a8Skip)) return this.a8Plain(forced, opts, null);
  const page = a8Page();
  let route; try { route = await a8Route(text, page, { classify: P.settings.a8NoModelRoute ? null : a8ModelClassify }); } catch (e) { route = { tool: '', via: 'default' }; }
  if (!route.tool) return this.a8Plain(forced, opts, null);
  return a8RunTool(this, text, route, page, forced, opts);
  } finally { this.a8Routing = false; }
};
/* Runs the chosen tool. A tool that needs the model sends one normal chat turn with the right prompt and context; the others answer locally. */
async function a8RunTool(view, text, route, page, forced, opts) {
  const chat = view.chatObj(), list = chat.msgs, id = route.tool, tr = { tool: id, via: route.via, steps: [] };
  if (A8_TOOLS[id].model) {
    const n = id === 'suggest_properties' ? a8NoteFor(text, page) : null;
    if (id === 'suggest_properties' && !n) return a8Local(view, text, { text: 'Open the note you want properties for (or name it), then ask again. I use the open note as context.', steps: ['looked for a note: none open'] }, tr);
    const prevExtra = P.assistantExtra, modName = id === 'suggest_properties' ? 'Tidy suggestions' : 'Ask my vault';
    let mod = null; try { mod = await ensureModule(modName); } catch (e) { mod = null; }
    if (!mod) return view.a8Plain(forced, opts, null);
    try {
      if (id === 'suggest_properties') { P.assistantExtra = await c1ScopeContext('props', [n]); A8.force = ['props']; tr.steps = ['read this note: ' + n.t]; }
      else tr.steps = ['searched your notes'];
      view.a8Mod = mod;
      await view.a8Plain(forced, Object.assign({}, opts, { a8Skip: true }), tr);
    } finally { view.a8Mod = null; A8.force = null; P.assistantExtra = prevExtra; }
    view.saveChat(); return;
  }
  let res;
  try {
    if (id === 'suggest_links') { const n = a8NoteFor(text, page); if (!n) res = { text: 'Open the note you want links for, then ask again.', steps: ['looked for a note: none open'] }; else { const scan = await a8LinkScan(n), k = scan.items.length; res = { text: k ? 'I found ' + k + (k === 1 ? ' possible link' : ' possible links') + ' in "' + n.t + '". Tick the ones you want, review, then apply. Nothing is written until then.' : 'I found no links worth adding in "' + n.t + '".', links: scan, steps: ['read this note: ' + n.t, k ? 'found ' + k + ' candidates' : 'found none'] }; } }
    else if (id === 'add_reminder') res = await a8DoAddReminder(text, page);
    else if (id === 'add_task') res = await a8DoAddTask(text);
    else if (id === 'create_note_from_chat') res = await a8DoCreateNote(text, chat);
    else if (id === 'set_next_meet') res = await a8DoNextMeet(text, page);
    else if (id === 'set_property') res = await a8DoSetProperty(text, page);
    else if (id === 'find_in_vault') res = await a8DoFind(text);
    else res = { text: 'I do not have a tool for that yet.', steps: [] };
  } catch (e) { res = { text: 'That did not work: ' + ((e && e.message) || e), steps: ['stopped on an error'] }; }
  return a8Local(view, text, res, tr);
}
/* Shows a locally produced answer: the user's message, then the assistant's, with the trace. */
async function a8Local(view, text, res, tr) {
  const chat = view.chatObj(), list = chat.msgs; C1_CUR_CHAT = chat;
  view.draft = ''; if (view.input) view.input.value = ''; view.err = null; if (view.slash) view.slash.classList.add('hub-hide');
  list.push({ role: 'user', content: text });
  await c1Prepare(res.changes || []);
  const m = { role: 'assistant', content: res.text, display: res.text, changes: res.changes || [], trace: { tool: tr.tool, via: tr.via, steps: res.steps || [] } };
  if (res.links) m.links = res.links; if (res.proposed || (res.links && res.links.items.length)) m.proposed = res.proposed || res.links.items.length;
  list.push(m); view.saveChat(); P.learn('ask'); view.busy = false; view.draw();
}
