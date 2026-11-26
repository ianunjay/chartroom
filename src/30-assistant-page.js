/* ---------- the Assistant page: a configuration window ----------
   Left: the areas. Right: switches and short explanations for the one you picked. Every control here changes the same settings as the
   settings tab, so use whichever you like. Modules are notes; this page lists them, opens them and makes new ones. */
const switchEl = (on, change, label) => { const b = h('button', { class: 'hub-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), 'aria-label': label || null, onclick: () => { const v = !b.classList.contains('on'); b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); change(v); } }, h('i')); return b; };
const cfgRow = (name, desc, control, tip) => h('div', { class: 'hub-cfgrow', 'data-tip': tip || null }, h('div', { class: 'tx' }, h('b', { text: name }), desc ? h('div', { class: 'hub-muted hub-small', text: desc }) : null), h('div', { class: 'ct' }, control));
const cfgCard = (title, sub, rows) => h('div', { class: 'hub-cfgcard' }, h('div', { class: 'hd' }, h('b', { text: title }), sub ? h('span', { class: 'hub-muted hub-small', text: sub }) : null), rows);
const ASST_TABS = [['life', 'Life agent', 'target', 'Logging, Auto or Ask, dictation'], ['connection', 'Connection', 'plug', 'Provider, key and model'], ['can', 'What it can do', 'check', 'Permissions, style and privacy'], ['buttons', 'Page buttons', 'spark', 'Where the assistant shows up'], ['prompts', 'Prompts', 'book', 'Each job the assistant does']];
async function dupModule(m) {
  const dir = m.file.path.slice(0, m.file.path.lastIndexOf('/')), base = m.name + ' copy'; let path = normalizePath(dir + '/' + base + '.md'), i = 2;
  while (P.app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + '/' + base + ' ' + (i++) + '.md');
  const t = await P.app.vault.cachedRead(m.file);
  return P.app.vault.create(path, t);
}
async function newModule() {
  const dir = P.settings.modulesFolder.replace(/\/$/, ''); let path = normalizePath(dir + '/New module.md'), i = 2;
  while (P.app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + '/New module ' + (i++) + '.md');
  const f = await P.store.ensureFile(path, moduleText({ trigger: '/new' + (i > 2 ? i - 1 : ''), run: 'Run', reads: ['current'], writes: [], model: 'balanced', body: 'Say what this module should do, in plain words.\n\nIt can read the note you have open. To let it propose changes, add writes: ready (tasks), note (new notes), status or inbox in the properties above.\n' }));
  await loadModules(); P.refresh(); await P.app.workspace.getLeaf(false).openFile(f);
}
function pageAssistant(B) {
  const p = h('div', { class: 'hub-page' }), S = P.settings, U = P.ui, tab = U.asstTab === 'modules' ? 'prompts' : ASST_TABS.some((t) => t[0] === U.asstTab) ? U.asstTab : 'connection', k = PROVIDERS[S.provider] ? S.provider : Object.keys(PROVIDERS)[0], pv = PROVIDERS[k], hasKey = !!P.getKey(k), again = () => P.refresh();
  const save = async () => { await P.savePlugin(); };
  const mods = P.modules(), allow = Object.assign({ task: true, note: true, archive: true, status: true, prop: false }, S.aiAllow || {});
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'What the assistant is, what it may do, and where it appears' }), h('h1', { class: 'hub-title', text: 'Assistant' })),
    h('div', { class: 'hub-actions' }, h('span', { class: 'hub-chip', 'data-hue': hasKey ? 'sage' : 'rose', 'data-tip': hasKey ? 'A key is saved for ' + pv.label + '. It lives in Obsidian\'s secret storage, not in your vault' : 'No key for ' + pv.label + ' yet. Add one in Settings, Assistant connection', text: hasKey ? pv.label + ' connected' : 'No ' + pv.label + ' key' }), h('button', { class: 'hub-btn pri', onclick: () => P.openAssistant() }, ico('spark'), 'Open the chat'))));
  const nav = h('nav', { class: 'hub-cfgnav', 'aria-label': 'Assistant settings' }, ASST_TABS.map(([id, l, ic, sub]) => h('button', { class: id === tab ? 'on' : '', 'data-tip': sub, onclick: () => { U.asstTab = id; P.saveUi(); again(); } }, ico(ic === 'plug' ? 'link' : ic), h('span', null, h('b', { text: l }), h('small', { text: sub })))));
  const pane = h('div', { class: 'hub-cfgpane' });
  if (tab === 'connection') {
    const mine = (S.catalog[k] || []).filter((m) => !pv.models.some((r) => r.id === m.id));
    const items = pv.models.map((m) => [m.id, m.label, String(m.note || '').replace(/\.\s+/, ' \u00b7 ')]).concat(mine.map((m) => [m.id, m.label, 'From your account']));
    if (!items.some((it) => it[0] === S.models[k])) items.push([S.models[k], S.models[k], 'Typed by you']);
    const sel = c1Select(items, S.models[k], async (v) => { S.models[k] = v; await save(); again(); }, { label: 'Default model', cls: 'wide' });
    const result = h('span', { class: 'hub-small hub-muted', 'aria-live': 'polite' });
    pane.append(cfgCard('Provider and key', 'Your own key. Notes you share go to the provider you pick', [
      cfgRow('Provider', 'Which company\'s models answer.', seg(Object.keys(PROVIDERS).map((x) => ({ v: x, l: PROVIDERS[x].label })), k, async (v) => { S.provider = v; await save(); again(); })),
      cfgRow('API key', pv.keyless ? 'No key is needed for ' + pv.label + '.' : hasKey ? 'A key is saved in Obsidian\'s secret storage.' : 'Get one at ' + pv.keyHelp + ', then add it in Settings.', pv.keyless ? null : h('button', { class: 'hub-btn', text: hasKey ? 'Change the key' : 'Add a key', onclick: () => P.openSettings('assistant-key') })),
      cfgRow('Default model', 'Used when a module does not name one. You can switch per chat from the chat itself.', sel),
      cfgRow('Check it works', 'Sends one tiny message with the model your chat uses.', h('span', { class: 'hub-chips' }, h('button', { class: 'hub-btn', text: 'Test', onclick: async (e) => { e.target.disabled = true; result.textContent = 'Testing…'; result.textContent = c1TestLine(await c1TestConnection(k, false), pv.label); e.target.disabled = false; } }), h('button', { class: 'hub-btn', text: 'Test full size', 'data-tip': 'Sends a request about the size of a real chat. A tiny test can pass while a big request fails, because the provider may be overloaded for larger requests', onclick: async (e) => { e.target.disabled = true; result.textContent = 'Testing…'; result.textContent = c1TestLine(await c1TestConnection(k, true), pv.label); e.target.disabled = false; } }), h('button', { class: 'hub-btn', text: 'Refresh model list', 'data-tip': 'Asks ' + pv.label + ' which models your key can use', onclick: async () => { try { S.catalog[k] = await listModels(k, P.getKey(k)); S.catalogAt[k] = todayKey(); await save(); toast('Found ' + S.catalog[k].length + ' models'); again(); } catch (err) { toast(err.message); } } }), result))])); 
    pane.append(providersCard(again));
    pane.append(c1ReliabilityCard(again, k));
    if (U.asst.provider || U.asst.model) pane.append(cfgCard('This chat window', 'You picked a different model in the chat', cfgRow('Using ' + (U.asst.provider || k) + ' · ' + (U.asst.model || 'module default'), 'Chosen from the chat. It resets when you ask.', h('button', { class: 'hub-btn', text: 'Back to defaults', onclick: () => { U.asst.provider = ''; U.asst.model = ''; P.saveUi(); again(); } }))));
  } else if (tab === 'can') {
    const ops = [['task', 'Add tasks to your queue', 'Writes only your queue note.'], ['edit', 'Propose edits to note text', 'Shows a before and after card for each change. You apply or reject one at a time, with Undo. Off until you switch it on.'], ['note', 'Create new notes', 'New notes only. Existing ones are not touched.'], ['archive', 'Archive inbox lines', 'Moves a line to the inbox archive note.'], ['status', 'Change a note\'s status', 'One note at a time, with an Undo. Needs editing allowed.'], ['prop', 'Set categories, topics or type', 'Up to ten per reply, each ticked by you. Needs editing allowed.']];
    const names = ops.filter((o) => allow[o[0]] && !(S.readOnly && (o[0] === 'status' || o[0] === 'prop'))).map((o) => o[1].toLowerCase());
    pane.append(h('div', { class: 'hub-cfgsum' }, ico('spark'), h('div', null, h('b', { text: 'Right now the assistant can propose to:' }), h('div', { text: names.length ? names.join(', ') + '.' : 'nothing. It can read and answer only.' }), h('div', { class: 'hub-muted hub-small', text: 'Every proposal is a list you tick, and each change has an Undo. A module can only propose what its own note asks for and what is switched on here.' }))));
    pane.append(cfgCard('May propose', S.readOnly ? 'Read-only mode is on, so edits to existing notes are off' : 'Switch off anything you do not want', ops.map(([id, l, d]) => cfgRow(l, d, switchEl(!!allow[id], async (v) => { S.aiAllow = Object.assign({}, S.aiAllow, { [id]: v }); await save(); again(); }, l), 'Whether the assistant may propose this kind of change'))));
    pane.append(cfgCard('How it answers', 'Style, size and privacy', [
      cfgRow('Style', 'How the assistant words things.', seg([{ v: 'brief', l: 'Brief' }, { v: 'balanced', l: 'Balanced' }, { v: 'detailed', l: 'Detailed' }], S.aiStyle || 'balanced', async (v) => { S.aiStyle = v; await save(); again(); })),
      cfgRow('How much it can read', 'The most note text sent with one request.', seg([{ v: 12000, l: 'Small' }, { v: 30000, l: 'Medium' }, { v: 60000, l: 'Large' }, { v: 120000, l: 'Very large' }], Number(S.aiBudget) || 30000, async (v) => { S.aiBudget = v; await save(); again(); }), 'Bigger is better for big questions and costs more'),
      cfgRow('Hide note text', 'It sees titles and properties, never the text inside your notes.', switchEl(!!S.aiTitlesOnly, async (v) => { S.aiTitlesOnly = v; await save(); again(); }, 'Hide note text')),
      cfgRow('Ask before sending', 'Shows which notes and how much text are about to be sent.', switchEl(!!S.aiConfirm, async (v) => { S.aiConfirm = v; await save(); }, 'Ask before sending')),
      cfgRow('Your instructions', 'Added to every request, for example "Reply in British English".', h('textarea', { class: 'hub-askin', rows: '3', 'aria-label': 'Your instructions', onchange: async (e) => { S.aiInstructions = e.target.value; await save(); } }))]));
    pane.querySelector('textarea').value = S.aiInstructions || '';
  } else if (tab === 'buttons') {
    pane.append(cfgCard('Assistant buttons on pages', 'Each opens the assistant with that page\'s notes already attached', [cfgRow('Show buttons on pages', 'The master switch. The chat still works when this is off.', switchEl(S.aiEverywhere !== false, async (v) => { S.aiEverywhere = v; await save(); again(); }, 'Show buttons on pages'))]));
    const where = { plan: 'Home, Calendar', lists: 'Tasks, Work', links: 'Garden, Links', reflect: 'Review', ideas: 'Write, Home', tidy: 'Stats', prep: 'Work' };
    const rowsFor = AI_ACTIONS.map((a) => { const m = mods.find((x) => x.name.toLowerCase() === a.module.toLowerCase()); return cfgRow(a.label, a.tip + ' Shown on: ' + (where[a.id] || 'pages') + '. Prompt: ' + (m ? m.name + ' module' : 'a module note, made on first use') + '.', switchEl(aiOn(a.id), async (v) => { S.aiOff = (S.aiOff || []).filter((x) => x !== a.id); if (!v) S.aiOff.push(a.id); await save(); }, a.label)); });
    const list = cfgCard('Which buttons', 'Switch off the ones you will not use', rowsFor); if (S.aiEverywhere === false) list.classList.add('off');
    pane.append(list);
  } else if (tab === 'life') {
    laPane(again).forEach((c) => pane.append(c));
  } else {
    pane.append(x1Pane());
  }
  p.append(h('div', { class: 'hub-cfg' }, nav, pane));
  return p;
}
