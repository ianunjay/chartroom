/* ---------- assistant: property actions with an explicit scope (prefix c1) ----------
   "Suggest properties" and "Decide categories, type and topics" never run on a hidden set of notes. A scope card in the chat asks which notes
   (current note, open notes, notes missing properties, a folder, a filter, or a list you pick), shows the count and the list,
   how big the request is, and only then sends. Both actions put the property dictionary and your rulebook into the prompt. */
const C1_SCOPED = { tidy: 'props', classify: 'classify' };
MODULE_NOTES['Classify notes'] = { trigger: '/classify', run: 'Decide categories, type and topics', reads: [], writes: ['properties'], model: 'balanced',
  body: 'You decide the three label properties of notes: categories, type and topics, strictly by the user\'s rulebook, which is given to you with the notes.\n\nFor each note give one props operation holding the full wanted values of categories, type and topics. Keep a value that is already right. Reuse an existing topic before inventing one, and say when a topic is new. If a note is already correct, or you cannot tell, skip it rather than guess.\n' };
MODULE_NOTES['Tidy suggestions'] && (MODULE_NOTES['Tidy suggestions'].body += '\nWhen the notes come with a list of the properties the user already uses, recommend from that list only and use props operations.\n');
AI_ACTIONS.push({ id: 'classify', label: 'Decide categories, type and topics', module: 'Classify notes', tip: 'Choose which notes, then ask the assistant to decide categories, type and topics by your Vault System rulebook. You approve each note.', ask: () => 'Decide categories, type and topics for these notes', extra: async () => '' });
(function () { const t = AI_ACTIONS.find((a) => a.id === 'tidy'); if (t) { t.label = 'Suggest properties'; t.tip = 'Choose which notes first, preview the list, then ask for property suggestions from the properties you already use. You approve each note.'; t.ask = () => 'Recommend properties for these notes'; } }());
const C1_AI_ASK = { tidy: 'Recommend properties for these notes from the properties I already use.', classify: 'Decide categories, type and topics for these notes.' };

function c1ScopeNew(kind, arg) {
  return { kind, mode: arg ? 'current' : 'missing', miss: kind === 'classify' ? ['categories', 'type', 'topics'] : ['categories', 'topics'], folder: '', fby: 'property', fkey: '', fval: '', picked: [], off: [], cap: 12, q: '' };
}
const C1_SCOPES = [['current', 'Current note', 'Only the note you have open.'], ['open', 'Open notes', 'Every note open in a tab.'], ['missing', 'Notes missing properties', 'Notes that have no value for the properties you tick.'], ['folder', 'A folder', 'The newest notes in one folder.'], ['filter', 'A filter', 'Notes matching a property, tag, category, type, topic or word.'], ['list', 'Notes I pick', 'Choose notes one by one.']];
function c1ScopeNotes(sc) {
  const notes = P.store.notes().filter((n) => n.path.indexOf('Templates/') !== 0), act = P.app.workspace.getActiveFile();
  let out = [];
  if (sc.mode === 'current') out = act ? notes.filter((n) => n.path === act.path) : [];
  else if (sc.mode === 'open') { const ps = new Set(c1OpenTabs().map((f) => f.path)); out = notes.filter((n) => ps.has(n.path)); }
  else if (sc.mode === 'missing') out = notes.filter((n) => (sc.miss.indexOf('categories') >= 0 && !n.c.length) || (sc.miss.indexOf('type') >= 0 && !n.ty.length) || (sc.miss.indexOf('topics') >= 0 && !n.tp.length));
  else if (sc.mode === 'folder') out = sc.folder ? notes.filter((n) => n.path.indexOf(sc.folder.replace(/\/$/, '') + '/') === 0) : [];
  else if (sc.mode === 'filter') { const r = { by: sc.fby, key: sc.fkey, value: sc.fval }; out = (sc.fval || (sc.fby === 'property' && sc.fkey)) ? notes.filter((n) => c1Match(r, n.file, null)) : []; }
  else if (sc.mode === 'list') { const ps = new Set(sc.picked); out = notes.filter((n) => ps.has(n.path)); }
  out = out.slice().sort((a, b) => (a.md < b.md ? 1 : -1));
  const hidden = out.filter((n) => !c1Visible(n));
  return { all: out.filter(c1Visible), hidden: hidden.length };
}
const c1Tok = (n) => Math.round(n / 4);
function c1ScopeSize(kind, picked) {
  const base = (C1_BOOK ? c1RulebookPrompt().length : 2500) + (kind === 'props' ? Math.min(9000, c1DictPrompt(9000).length) : 3000), per = P.settings.aiTitlesOnly ? 220 : 900;
  return c1Tok(base + picked * per);
}
function c1Folders() { const s = new Set(); P.store.notes().forEach((n) => { const i = n.path.lastIndexOf('/'); if (i > 0) { let d = n.path.slice(0, i); s.add(d); } }); return Array.from(s).sort(); }
/* The scope card. view = the assistant view; it is drawn in the chat and removed when the request is sent. */
function c1ScopeCard(view) {
  const sc = view.c1scope, card = h('div', { class: 'hub-c1-scope' });
  const title = sc.kind === 'classify' ? 'Decide categories, type and topics' : 'Suggest properties';
  const draw = () => {
    card.empty();
    const sel = c1ScopeNotes(sc), picked = sel.all.filter((n) => sc.off.indexOf(n.path) < 0), send = picked.slice(0, sc.cap), allow = Object.assign({ prop: false }, P.settings.aiAllow || {});
    card.append(h('div', { class: 'hub-c1-sch' }, h('b', { text: title }), h('span', { class: 'hub-muted hub-small', text: 'Pick which notes go to the model. Nothing is sent until you press Send.' }), h('button', { class: 'hub-btn flat', 'aria-label': 'Close', onclick: () => { view.c1scope = null; view.renderChat(); } }, ico('x'))));
    card.append(h('div', { class: 'hub-c1-modes', role: 'radiogroup', 'aria-label': 'Which notes' }, C1_SCOPES.map(([id, l, tip]) => h('button', { class: 'hub-tgl' + (sc.mode === id ? ' on' : ''), 'data-tip': tip, role: 'radio', 'aria-checked': sc.mode === id ? 'true' : 'false', text: l, onclick: () => { sc.mode = id; sc.off = []; draw(); } }))));
    const opt = h('div', { class: 'hub-c1-opt' });
    if (sc.mode === 'missing') add(opt, [h('span', { class: 'hub-muted hub-small', text: 'Missing any of:' }), ['categories', 'type', 'topics'].map((k) => h('button', { class: 'hub-tgl' + (sc.miss.indexOf(k) >= 0 ? ' on' : ''), text: k, onclick: () => { sc.miss = sc.miss.indexOf(k) >= 0 ? sc.miss.filter((x) => x !== k) : sc.miss.concat(k); draw(); } }))]);
    if (sc.mode === 'folder') { const dl = h('datalist', { id: 'hub-c1-folders' }, c1Folders().map((f) => h('option', { value: f }))); opt.append(dl, h('input', { type: 'text', list: 'hub-c1-folders', value: sc.folder, placeholder: 'Folder name', 'aria-label': 'Folder', onchange: (e) => { sc.folder = e.target.value.trim(); draw(); } })); }
    if (sc.mode === 'filter') {
      add(opt, [c1Select([['property', 'Property'], ['tag', 'Tag'], ['categories', 'Category'], ['type', 'Type'], ['topics', 'Topic'], ['title', 'Word in title'], ['text', 'Word in text']], sc.fby, (v) => { sc.fby = v; draw(); }, { label: 'Filter by' }),
        sc.fby === 'property' ? h('input', { type: 'text', value: sc.fkey, placeholder: 'property, e.g. status', 'aria-label': 'Property name', onchange: (e) => { sc.fkey = e.target.value.trim(); draw(); } }) : null,
        h('input', { type: 'text', value: sc.fval, placeholder: sc.fby === 'property' ? 'value (empty = has it)' : 'value', 'aria-label': 'Value', onchange: (e) => { sc.fval = e.target.value.trim(); draw(); } })]);
    }
    if (sc.mode === 'list') {
      const inp = h('input', { type: 'text', value: sc.q, placeholder: 'Search your notes by title', 'aria-label': 'Search notes' }), res = h('div', { class: 'hub-c1-pick' });
      const fill = () => { res.empty(); const q = c1Low(inp.value); sc.q = inp.value; P.store.notes().filter((n) => q && n.t.toLowerCase().indexOf(q) >= 0 && sc.picked.indexOf(n.path) < 0).slice(0, 8).forEach((n) => res.append(h('button', { class: 'hub-btn flat start', text: '+ ' + n.t, onclick: () => { sc.picked.push(n.path); draw(); } }))); };
      inp.addEventListener('input', fill); opt.append(inp, res); fill();
    }
    if (opt.childNodes.length) card.append(opt);
    card.append(h('div', { class: 'hub-c1-count' }, h('b', { text: picked.length + (picked.length === 1 ? ' note' : ' notes') }), sel.hidden ? h('span', { class: 'hub-chip', 'data-hue': 'rose', 'data-tip': 'Your context rules hide these notes from the assistant, so they are not in the list.', text: sel.hidden + ' hidden by your rules' }) : null,
      picked.length > sc.cap ? h('span', { class: 'hub-muted hub-small', text: ' The first ' + sc.cap + ' are sent now (newest first). Send again for the rest.' }) : null));
    const list = h('ul', { class: 'hub-rows hub-c1-pvl' });
    sel.all.slice(0, 40).forEach((n) => { const on = sc.off.indexOf(n.path) < 0, inSend = send.indexOf(n) >= 0; list.append(h('li', { class: on && inSend ? '' : 'hub-c1-skip' }, h('input', { type: 'checkbox', class: 'hub-cb', checked: on ? true : null, 'aria-label': 'Include ' + n.t, onchange: (e) => { sc.off = e.target.checked ? sc.off.filter((x) => x !== n.path) : sc.off.concat(n.path); draw(); } }), h('span', { class: 'tx', text: n.t }), h('span', { class: 'hub-muted hub-small', text: ' ' + (n.pc || 'no category') + (n.ty.length ? ' · ' + n.ty[0] : '') + (n.tp.length ? ' · ' + n.tp.slice(0, 2).join(', ') : '') }))); });
    if (sel.all.length > 40) list.append(h('li', { class: 'hub-muted hub-small', text: '…and ' + (sel.all.length - 40) + ' more' }));
    if (!sel.all.length) list.append(h('li', { class: 'hub-muted hub-small', text: sc.mode === 'current' ? 'No note is open.' : 'No notes match yet.' }));
    card.append(list);
    const foot = h('div', { class: 'hub-c1-scf' });
    add(foot, [h('span', { class: 'hub-muted hub-small', text: 'Sending ' + send.length + ' · about ' + c1ScopeSize(sc.kind, send.length).toLocaleString() + ' tokens including your rulebook' + (sc.kind === 'props' ? ' and property list' : '') + (P.settings.aiTitlesOnly ? ' (note text is hidden by your privacy setting)' : '') }),
      h('label', { class: 'hub-small', 'data-tip': 'The most notes sent in one request. Smaller requests are cheaper and fail less often.' }, 'Batch ', c1Select([5, 12, 20, 30].map((n) => [n, String(n) + ' notes']), sc.cap, (v) => { sc.cap = Number(v); draw(); }, { label: 'Batch size', cls: 'sm' })),
      sc.kind === 'props' ? h('button', { class: 'hub-btn flat', 'data-tip': 'See every property the assistant will be told about, with what it is for', text: 'Properties it knows', onclick: () => new C1DictModal(P.app).open() }) : null,
      h('button', { class: 'hub-btn flat', 'data-tip': 'See exactly which notes your rules hide or limit', text: 'Rules', onclick: () => c1OpenRules() }),
      h('button', { class: 'hub-btn pri', text: 'Send ' + send.length + (send.length === 1 ? ' note' : ' notes'), disabled: send.length ? null : true, onclick: () => view.c1sendScope(send) })]);
    card.append(foot);
    if (!allow.prop || P.settings.readOnly) card.append(h('div', { class: 'hub-c1-warn' }, h('span', { text: P.settings.readOnly ? 'Read-only mode is on, so the assistant can suggest but you cannot apply property changes. Turn it off in Settings, Chartroom.' : 'Proposing property changes is switched off, so you would see suggestions with no cards to approve.' }),
      !P.settings.readOnly ? h('button', { class: 'hub-btn', text: 'Switch it on', onclick: async () => { P.settings.aiAllow = Object.assign({}, P.settings.aiAllow, { prop: true }); await P.savePlugin(); draw(); } }) : null));
    applyTips(card);
  };
  draw();
  return card;
}
/* The text that goes with the notes for the two actions. */
async function c1ScopeContext(kind, notes) {
  await c1LoadRulebook();
  const parts = [], D = c1Dict();
  const tops = new Map(); P.store.notes().forEach((n) => n.tp.forEach((t) => c1Inc(tops, t)));
  parts.push('# What to do\n' + (kind === 'classify'
    ? 'Decide categories, type and topics for each note below, strictly by the rulebook. Reply with a short summary (two lines), then ONE hub-changes block with one props operation per note you want to change, e.g. {"op":"props","note":"<exact title>","set":{"categories":["Events"],"type":["Meetings"],"topics":["Acme"]},"why":"<one line>"}. Give the full wanted list for each property, keeping values that are already right. Skip a note that is already correct or unclear.'
    : 'Recommend properties that are missing or wrong on each note below, using only properties from the list of properties the user already uses (plus categories, type and topics by the rulebook). Reply with a short summary (two lines), then ONE hub-changes block with one props operation per note, naming only the properties you want to set, with the full wanted values for each. Reuse values already in use. Never touch tags. Skip a note when nothing is clearly missing.'));
  parts.push('# The user\'s rulebook\n' + c1RulebookPrompt());
  if (kind === 'props') parts.push('# ' + c1DictPrompt(9000));
  parts.push('# Topics already in use (reuse these before inventing one)\n' + c1Top(tops, kind === 'classify' ? 150 : 80).map(([t, n]) => t + ' (' + n + ')').join(', '));
  const bodies = [];
  for (const n of notes) {
    const fm = c1Fm(n.file), keys = Object.keys(fm).filter((k) => !c1Prot(k)), cur = keys.map((k) => k + ': ' + toList(fm[k]).join(' | ')).join('; ');
    bodies.push('### ' + n.t + '\nfolder: ' + (n.path.indexOf('/') > 0 ? n.path.slice(0, n.path.lastIndexOf('/')) : '(root)') + (n.tg.length ? ' | tags (do not change): ' + n.tg.join(', ') : '') + '\ncurrent properties: ' + (cur || '(none)') + '\nexcerpt:\n' + (await fileText(n.file, 600)));
  }
  parts.push('# The notes (' + notes.length + ')\n' + bodies.join('\n\n'));
  return parts.join('\n\n');
}
/* Entry from the buttons on pages. Opens the assistant with the scope card, and sends nothing. */
async function c1OpenScope(id, arg) {
  const a = AI_ACTIONS.find((x) => x.id === id), m = await ensureModule(a.module);
  if (!m) { toast('Could not find the module note "' + a.module + '" in ' + P.settings.modulesFolder); return; }
  P.assistantContext = null; await c1LoadRulebook(); c1Dict();
  await P.openAssistant(m.id);
  const leaf = P.app.workspace.getLeavesOfType(VIEW_ASSISTANT)[0], v = leaf && leaf.view;
  if (v && v.c1showScope) v.c1showScope(C1_SCOPED[id], arg);
  P.learn('ai');
}
