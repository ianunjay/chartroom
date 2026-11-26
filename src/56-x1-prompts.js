/* ---------- the Prompts tab of the assistant window (prefix x1) ----------
   Left: every prompt, grouped by purpose, with a switch. Right: the one you picked, in plain words: what it can read, what it can change,
   how it is approved, which model, and the prompt text. A prompt is a note, so each edit here is a single action that changes that one note,
   respects read-only mode, and comes with Undo. Making a new prompt only ever creates a new note. */
const X1_READ_OPTS = [['current', 'Open note', 'The note you have open'], ['search', 'Search results', 'Notes that match your question'], ['inbox', 'Inbox', 'The lines in your inbox note'], ['ready', 'Task queue', 'Your queue of tasks'], ['pipeline', 'Notes with a status', 'Every note that has a status'], ['lifelog', 'Life log', 'Numbers and latest lines from the Lifelog plugin, when it is on']];
const X1_WRITE_OPTS = [['ready', 'Adds tasks', 'Proposes tasks for your queue'], ['status', 'Changes status', 'Proposes a new status for a note'], ['inbox', 'Archives inbox lines', 'Proposes moving a line to the archive'], ['note', 'Creates notes', 'Proposes new notes. Existing ones are not touched'], ['properties', 'Suggests properties', 'Proposes categories, type and topics'], ['edit', 'Proposes text edits', 'Proposes before and after edits to note text']];
const X1_MODELS = [['', 'Chat default', 'Whatever model the chat is set to'], ['fast', 'Fast', 'Quick and cheap, for simple jobs'], ['balanced', 'Balanced', 'Good for most things'], ['strong', 'Strong', 'Slower, for hard questions']];
const X1_TEMPLATES = [
  { id: 'ask', label: 'Answer from my notes', icon: 'search', reads: ['search', 'current'], writes: [], text: 'Answer only from the notes you are given.\n\nCite every source as a wikilink like [[Note title]]. If the notes do not say, say so plainly.' },
  { id: 'tidy', label: 'Suggest properties', icon: 'sliders', reads: ['current'], writes: ['properties'], text: 'Suggest missing properties for the notes you are given. Choose from the categories and topics that already exist. Be careful: skip a note rather than guess.' },
  { id: 'plan', label: 'Plan tasks', icon: 'calcheck', reads: ['ready', 'inbox'], writes: ['ready'], text: 'Plan from the real task queue and the inbox. Propose the tasks worth doing as task operations, each with a first step.' },
  { id: 'write', label: 'Help me write', icon: 'pen', reads: ['current'], writes: [], text: 'Help the user keep writing the note they have open. Give three different directions, each with a one-line angle.' },
  { id: 'blank', label: 'Start blank', icon: 'plus', reads: ['current'], writes: [], text: '' }
];
const X1P = { q: '', wiz: { name: '', trig: '', trigEdited: false, what: '', tpl: 'ask' }, sample: '', open: {} };
const x1Slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 18);
const x1Roll = (m) => !!P.settings.readOnly;
/* One edit to one prompt note: guarded, then done, then an Undo that puts the old text back. Returns true when it was written. */
async function x1Save(m, what, apply) {
  const n = { path: m.file.path, t: m.name };
  try { guardWrite(n); } catch (e) { return false; }
  let before = '';
  try { before = await P.app.vault.read(m.file); await apply(m.file); } catch (e) { toast('Could not save that: ' + ((e && e.message) || e)); return false; }
  toast(what, async () => { if (undoBlocked(n)) return; try { await P.app.vault.modify(m.file, before); await P.reloadModules(); } catch (e) { toast('Could not undo that'); } });
  await P.reloadModules(); return true;
}
const x1Fm = (m, what, fn) => x1Save(m, what, (f) => P.app.fileManager.processFrontMatter(f, fn));
function x1IsBuiltin(m) { return !!Object.keys(MODULE_NOTES).find((k) => k.toLowerCase() === m.name.toLowerCase()); }
const x1BadgeFor = (m) => { const f = x1Facts(m); return f.writes.length ? ['Asks first', 'butter', 'It may propose changes. You approve each one'] : ['Read only', 'stone', 'It only answers. It never proposes a change']; };
/* A chip you can switch on or off. */
function x1Toggle(label, tip, on, off, fn) {
  const b = h('button', { type: 'button', class: 'hub-x1-tg' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-tip': tip || null, disabled: off ? true : null, onclick: fn }, on ? ico('check') : ico('plus'), h('span', { text: label }));
  return b;
}
function x1Pane() {
  const root = h('div', { class: 'hub-x1p' }), S = P.settings;
  const mods = P.modules(), notes = P.store.notes().filter((n) => n.ty.indexOf('Prompts') >= 0);
  const noteMods = notes.map((n) => ({ id: 'note:' + n.path, name: n.t, noteBody: true, file: n.file, trigger: '', reads: ['current', 'search'], writes: [], approval: 'read only', model: '', prompt: '' }));
  const all = mods.concat(noteMods);
  let sel = P.ui.asstSel || ''; if (sel === 'new') P.ui.asstSel = ''; if (sel !== 'new' && !all.some((m) => m.id === sel)) sel = (all[0] || {}).id || (mods.length ? '' : 'new');
  const pick = (id) => { P.ui.asstSel = id === 'new' ? '' : id; sel = id; P.saveUi(); drawList(); drawDetail(); };
  const listBody = h('div', { class: 'hub-x1-lb', role: 'listbox', 'aria-label': 'Prompts' });
  const q = h('input', { type: 'search', class: 'hub-x1-search', placeholder: 'Search prompts', 'aria-label': 'Search prompts', value: X1P.q || '', oninput: (e) => { X1P.q = e.target.value; drawList(); } });
  const left = h('div', { class: 'hub-x1-left' }, h('div', { class: 'hub-x1-lh' }, q), listBody, h('button', { class: 'hub-btn hub-x1-new', 'data-tip': 'Make a new prompt note. It never changes an existing note.', onclick: () => pick('new') }, ico('plus'), 'New prompt'));
  const right = h('div', { class: 'hub-x1-right' });
  root.append(left, right);
  function drawList() {
    listBody.empty(); const n = c1Low(X1P.q); let shown = 0;
    const hit = (m) => !n || c1Low(m.name + ' ' + (m.trigger || '') + ' ' + x1Desc(m)).indexOf(n) >= 0;
    X1_GROUPS.forEach((g) => {
      const items = all.filter((m) => x1Kind(m) === g[0] && hit(m)); if (!items.length) return;
      shown += items.length;
      listBody.append(h('div', { class: 'hub-x1-gh' }, ico(g[2]), h('span', { text: g[1] }), h('em', { text: String(items.length) })));
      items.forEach((m) => {
        const on = x1Enabled(m), bd = x1BadgeFor(m), noteRow = x1IsNote(m);
        listBody.append(h('div', { class: 'hub-x1-item' + (m.id === sel ? ' sel' : '') + (on ? '' : ' off'), 'data-mod': m.id },
          h('button', { type: 'button', class: 'hub-x1-main', role: 'option', 'aria-selected': m.id === sel ? 'true' : 'false', onclick: () => pick(m.id) },
            h('span', { class: 'hub-x1-ic', 'data-hue': x1Hue(m) }, ico(x1Icon(m))),
            h('span', { class: 'hub-x1-tx' }, h('span', { class: 'n' }, h('b', { text: m.name }), m.trigger ? h('code', { text: m.trigger }) : null), h('small', { text: x1Desc(m) }), noteRow ? null : h('span', { class: 'bd' }, h('span', { class: 'hub-x1-bd', 'data-hue': bd[1], 'data-tip': bd[2], text: bd[0] }), (function () { const f = x1Facts(m); return f.reads.length ? h('span', { class: 'hub-x1-rw', text: 'reads ' + f.reads.length }) : null; })()))),
          noteRow ? null : switchEl(on, async (v) => { S.modOff = (S.modOff || []).filter((x) => x !== m.id); if (!v) S.modOff.push(m.id); await P.savePlugin(); drawList(); }, (on ? 'Turn off ' : 'Turn on ') + m.name)));
      });
    });
    if (!shown) listBody.append(h('div', { class: 'hub-x1-none' }, all.length ? 'No prompt matches "' + X1P.q + '".' : 'No prompts yet.'));
    applyTips(listBody);
  }
  /* ----- detail ----- */
  function card(title, hint, ...kids) { return h('section', { class: 'hub-x1-card' }, h('div', { class: 'hd' }, h('b', { text: title }), hint ? h('span', { text: hint }) : null), ...kids); }
  function drawDetail() {
    right.empty();
    if (sel === 'new') { right.append(wizard()); applyTips(right); return; }
    const m = all.find((x) => x.id === sel);
    if (!m) { right.append(h('div', { class: 'hub-empty hub-x1-empty' }, ico('spark'), h('b', { text: 'No prompts yet' }), h('div', { text: 'A prompt tells the assistant how to do one job. Make your own, or add the starter set.' }), h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', onclick: () => pick('new') }, ico('plus'), 'New prompt'), h('button', { class: 'hub-btn', text: 'Add the starter prompts', 'data-tip': 'Creates the built-in prompts that are missing. It never overwrites one.', onclick: async () => { try { await seedModules(); await P.reloadModules(); } catch (e) { toast('Could not add them'); } } })))); return; }
    if (x1IsNote(m)) { right.append(noteDetail(m)); applyTips(right); return; }
    right.append(promptDetail(m)); applyTips(right);
  }
  function head(m, extra) {
    return h('div', { class: 'hub-x1-dh' }, h('span', { class: 'hub-x1-ic lg', 'data-hue': x1Hue(m) }, ico(x1Icon(m))),
      h('div', { class: 'tx' }, h('div', { class: 'eyebrow' }, x1Group(x1Kind(m))[1]), h('h2', { text: m.name }), h('p', { text: x1Desc(m) }), extra || null));
  }
  function noteDetail(m) {
    return h('div', { class: 'hub-x1-detail' }, head(m),
      card('How it works', 'A note with the type Prompts', h('p', { class: 'hub-x1-p', text: 'The chat reads this note\'s text as the prompt, plus the note you have open and a search of your vault. It can only answer. To change what it says, edit the note.' }),
        h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Use in chat', onclick: () => P.openAssistant(m.id) }), h('button', { class: 'hub-btn', text: 'Open as note', onclick: () => P.app.workspace.getLeaf(false).openFile(m.file) }))));
  }
  function promptDetail(m) {
    const ro = x1Roll(m), f0 = x1Facts(m), builtin = x1IsBuiltin(m);
    const dis = (el) => { if (ro) el.disabled = true; return el; };
    /* what it can read / change */
    const readOn = (v) => (m.reads || []).some((t) => String(t).toLowerCase().trim() === v);
    const readExtras = (m.reads || []).filter((t) => !X1_READ_OPTS.some((o) => o[0] === String(t).toLowerCase().trim()));
    const readsEl = h('div', { class: 'hub-x1-tgs' }, X1_READ_OPTS.map(([v, l, tip]) => x1Toggle(l, tip, readOn(v), ro, () => x1Fm(m, (readOn(v) ? 'Removed "' : 'Added "') + l + '" from what ' + m.name + ' reads', (fm) => { const cur = [].concat(fm.reads || []).map(String); fm.reads = readOn(v) ? cur.filter((t) => t.toLowerCase().trim() !== v) : cur.concat(v); }))),
      readExtras.map((t) => x1Toggle(x1ReadLabel(t), 'Set in the note: ' + t + '. Click to remove it', true, ro, () => x1Fm(m, 'Removed "' + x1ReadLabel(t) + '" from what ' + m.name + ' reads', (fm) => { fm.reads = [].concat(fm.reads || []).map(String).filter((x) => x !== String(t)); }))));
    const wOf = (t) => x1WriteLabel(t).label, wOn = (l) => (m.writes || []).some((t) => wOf(t) === l);
    const writeExtras = (m.writes || []).filter((t) => !X1_WRITE_OPTS.some((o) => o[1] === wOf(t)));
    const writesEl = h('div', { class: 'hub-x1-tgs' }, X1_WRITE_OPTS.map(([v, l, tip]) => {
      const flag = f0.writes.find((x) => x.label === l), off = flag && flag.off;
      return x1Toggle(l, tip + (off ? '. Switched off in Assistant settings, so it will not be offered' : ''), wOn(l), ro, () => x1Fm(m, (wOn(l) ? 'Removed "' : 'Added "') + l + '" from what ' + m.name + ' may change', (fm) => { const cur = [].concat(fm.writes || []).map(String); fm.writes = wOn(l) ? cur.filter((t) => wOf(t) !== l) : cur.concat(v); }));
    }), writeExtras.map((t) => x1Toggle(x1Cap(t), 'Set in the note: ' + t + '. Click to remove it', true, ro, () => x1Fm(m, 'Removed "' + t + '"', (fm) => { fm.writes = [].concat(fm.writes || []).map(String).filter((x) => x !== String(t)); }))));
    const ask = /read only/i.test(m.approval || '');
    /* settings rows */
    const trig = h('input', { type: 'text', class: 'hub-x1-trig', value: m.trigger || '', placeholder: '/command', spellcheck: 'false', 'aria-label': 'Slash command', disabled: ro ? true : null });
    const trigMsg = h('small', { class: 'hub-x1-msg', 'aria-live': 'polite' });
    const commit = async () => {
      let v = trig.value.trim(); if (v && v[0] !== '/') v = '/' + v;
      if (v === (m.trigger || '')) { trig.value = v; return; }
      if (v && !/^\/[a-z0-9-]{1,24}$/i.test(v)) { trigMsg.textContent = 'Use letters, numbers and dashes after the slash.'; return; }
      const clash = mods.find((x) => x.id !== m.id && x.trigger && x.trigger.toLowerCase() === v.toLowerCase()); if (clash) { trigMsg.textContent = clash.name + ' already uses ' + v + '.'; return; }
      trigMsg.textContent = ''; await x1Fm(m, v ? 'Slash command is now ' + v : 'Slash command removed', (fm) => { if (v) fm.trigger = v; else delete fm.trigger; });
    };
    trig.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); trig.blur(); } }); trig.addEventListener('change', commit);
    const apSeg = seg([{ v: 'always ask', l: 'Ask me first' }, { v: 'read only', l: 'Read only' }], ask ? 'read only' : 'always ask', (v) => { x1Fm(m, v === 'read only' ? m.name + ' now only answers' : m.name + ' now asks before any change', (fm) => { fm.approval = v; }); });
    apSeg.setAttribute('role', 'group'); apSeg.setAttribute('aria-label', 'Approval'); if (ro) apSeg.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const mi = X1_MODELS.slice(); if (m.model && !mi.some((x) => x[0] === m.model)) mi.push([m.model, m.model, 'Typed in the note']);
    const modSel = c1Select(mi, m.model || '', (v) => { x1Fm(m, v ? m.name + ' now uses ' + v : m.name + ' now follows the chat model', (fm) => { if (v) fm.model = v; else delete fm.model; }); }, { label: 'Model for this prompt' }); if (ro) modSel.disabled = true;
    const row = (name, desc, ctl) => h('div', { class: 'hub-x1-row2' }, h('div', { class: 'tx' }, h('b', { text: name }), desc ? h('span', { text: desc }) : null), h('div', { class: 'ct' }, ctl));
    /* prompt text */
    const ta = h('textarea', { class: 'hub-x1-ed', rows: '14', spellcheck: 'false', 'aria-label': 'Prompt text', readonly: ro ? true : null, text: m.prompt || '' }); ta.value = m.prompt || '';
    const save = h('button', { class: 'hub-btn pri', text: 'Save prompt', disabled: true }), discard = h('button', { class: 'hub-btn flat', text: 'Discard changes', disabled: true });
    const cnt = h('small', { class: 'hub-x1-cnt' });
    const dirty = () => { const d = ta.value !== (m.prompt || ''); save.disabled = !d || ro; discard.disabled = !d; cnt.textContent = ta.value.length.toLocaleString() + ' characters' + (d ? ' · not saved' : ''); };
    ta.addEventListener('input', dirty); dirty();
    discard.addEventListener('click', () => { ta.value = m.prompt || ''; dirty(); });
    save.addEventListener('click', async () => { const text = ta.value.replace(/\s+$/, ''); save.disabled = true; await x1Save(m, 'Saved ' + m.name, (f) => P.app.vault.process(f, (d) => { const hd = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(d); return (hd ? hd[0] : '') + text + '\n'; })); });
    const prev = h('div', { class: 'hub-x1-prev' });
    const sample = h('input', { type: 'text', class: 'hub-x1-sample', placeholder: m.run || 'A sample question (optional)', value: X1P.sample || '', 'aria-label': 'Sample question', oninput: (e) => { X1P.sample = e.target.value; } });
    const pbtn = h('button', { class: 'hub-btn', 'data-tip': 'Builds the request this prompt would send right now, with your current text. Nothing is sent to the provider.', onclick: async () => {
      pbtn.disabled = true; prev.empty(); prev.append(h('div', { class: 'hub-muted hub-small', text: 'Building the preview…' }));
      try {
        const txt = X1P.sample || m.run || 'Hello', built = await buildSystem(Object.assign({}, m, { prompt: ta.value }), txt);
        prev.empty(); prev.append(h('div', { class: 'hub-muted hub-small hub-x1-pn', text: 'A preview only. Nothing was sent. This is what goes to the model for "' + txt + '".' }), c1SentPanel(c1SentInfo(built, effectiveModel(m), [{ role: 'user', content: txt }]), true));
      } catch (e) { prev.empty(); prev.append(h('div', { class: 'hub-muted hub-small', text: 'Could not build the preview: ' + ((e && e.message) || e) })); }
      pbtn.disabled = false; applyTips(prev);
    } }, ico('search'), 'Preview what will be sent');
    /* actions */
    let armed = false; const reset = h('button', { class: 'hub-btn flat', 'data-tip': 'Put the built-in text and properties back. Undo brings your version back.', onclick: () => {
      if (!armed) { armed = true; reset.textContent = 'Click again to reset ' + m.name; return; }
      const def = MODULE_NOTES[Object.keys(MODULE_NOTES).find((k) => k.toLowerCase() === m.name.toLowerCase())]; armed = false; reset.textContent = 'Reset to default';
      x1Save(m, m.name + ' reset to its default', (f) => P.app.vault.modify(f, moduleText(def)));
    } }, 'Reset to default'); if (ro) reset.disabled = true;
    const acts = h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Use in chat', onclick: () => P.openAssistant(m.id) }), h('button', { class: 'hub-btn', text: 'Open as note', 'data-tip': 'This prompt is a note. Open it to rename it or edit anything', onclick: () => P.app.workspace.getLeaf(false).openFile(m.file) }),
      h('button', { class: 'hub-btn', text: 'Duplicate', 'data-tip': 'Make a copy to change. Creates a new note', onclick: async () => { try { const nf = await dupModule(m); await P.reloadModules(); P.ui.asstSel = nf.path; P.saveUi(); toast('Copied ' + m.name); pick(nf.path); } catch (e) { toast('Could not copy it'); } } }), builtin ? reset : null);
    const frag = h('div', { class: 'hub-x1-detail' }, head(m, acts));
    if (ro) frag.append(h('div', { class: 'hub-x1-ro' }, ico('flag'), h('span', null, h('b', { text: 'Read-only mode is on. ' }), 'You can read and preview prompts here. To change one, turn off read-only mode in Settings, or open the note.')));
    frag.append(h('div', { class: 'hub-x1-two' },
      card('What it can read', 'The notes it may look at', readsEl, h('small', { class: 'hub-x1-note', text: 'It also sees anything you share in the chat.' })),
      card('What it can change', ask ? 'Read only. Nothing below is offered' : 'It proposes. You tick each change', writesEl, h('small', { class: 'hub-x1-note', text: f0.writes.some((x) => x.off) ? 'A dimmed change is switched off in Assistant settings, "What it can do".' : 'Every change comes with Undo.' }))));
    frag.append(card('Settings', null, row('Slash command', 'Type it in the chat to switch to this prompt', h('span', { class: 'hub-x1-trw' }, trig, trigMsg)), row('When it wants to change something', 'Ask me first shows a list to tick. Read only means it just answers', apSeg), row('Model', 'Use a different model for this prompt', modSel)));
    frag.append(card('Prompt', 'What the assistant is told first. It is the text of the note', ta, h('div', { class: 'hub-x1-bar' }, cnt, h('span', { class: 'sp' }), discard, save), h('div', { class: 'hub-x1-pv' }, sample, pbtn), prev));
    return frag;
  }
  /* ----- new prompt ----- */
  function wizard() {
    const W = X1P.wiz, tpl = () => X1_TEMPLATES.find((t) => t.id === W.tpl) || X1_TEMPLATES[0], dir = S.modulesFolder.replace(/\/$/, '');
    const name = h('input', { type: 'text', class: 'hub-x1-wi', placeholder: 'For example: Reading notes', value: W.name, 'aria-label': 'Name' });
    const trig = h('input', { type: 'text', class: 'hub-x1-wi', placeholder: '/reading', value: W.trig, spellcheck: 'false', 'aria-label': 'Slash command' });
    const what = h('textarea', { class: 'hub-x1-wi', rows: '4', placeholder: 'In plain words: what should it do, and how should it answer?', 'aria-label': 'What it should do' }); what.value = W.what;
    const msg = h('small', { class: 'hub-x1-msg', 'aria-live': 'polite' }), go = h('button', { class: 'hub-btn pri', text: 'Create prompt' });
    name.addEventListener('input', () => { W.name = name.value; if (!W.trigEdited) { W.trig = name.value.trim() ? '/' + x1Slug(name.value) : ''; trig.value = W.trig; } check(); });
    trig.addEventListener('input', () => { W.trig = trig.value; W.trigEdited = true; check(); });
    what.addEventListener('input', () => { W.what = what.value; });
    function check() {
      let t = W.trig.trim(); if (t && t[0] !== '/') t = '/' + t; const clash = mods.find((x) => x.trigger && x.trigger.toLowerCase() === t.toLowerCase());
      msg.textContent = !W.name.trim() ? '' : t && !/^\/[a-z0-9-]{1,24}$/i.test(t) ? 'Use letters, numbers and dashes after the slash.' : clash ? clash.name + ' already uses ' + t + '.' : '';
      go.disabled = !W.name.trim() || !!msg.textContent;
    }
    const tpls = h('div', { class: 'hub-x1-tpls', role: 'radiogroup', 'aria-label': 'Start from' });
    const drawT = () => { tpls.empty(); X1_TEMPLATES.forEach((t) => tpls.append(h('button', { type: 'button', class: 'hub-x1-tpl' + (t.id === W.tpl ? ' on' : ''), role: 'radio', 'aria-checked': t.id === W.tpl ? 'true' : 'false', onclick: () => { W.tpl = t.id; drawT(); sum.textContent = tsum(); } }, ico(t.icon), h('span', { text: t.label })))); };
    const tsum = () => { const t = tpl(); return 'It will read: ' + (t.reads.map(x1ReadLabel).join(', ') || 'nothing extra') + '. It may change: ' + (t.writes.map((x) => x1WriteLabel(x).label.toLowerCase()).join(', ') || 'nothing') + '.'; };
    const sum = h('small', { class: 'hub-x1-note', text: tsum() });
    go.addEventListener('click', async () => {
      const t = tpl(); let trg = W.trig.trim(); if (trg && trg[0] !== '/') trg = '/' + trg;
      const clean = W.name.trim().replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim() || 'New prompt'; go.disabled = true;
      try {
        let path = normalizePath(dir + '/' + clean + '.md'), i = 2; while (P.app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + '/' + clean + ' ' + (i++) + '.md');
        const body = [W.what.trim(), t.text].filter(Boolean).join('\n\n') || 'Say what this prompt should do, in plain words.';
        if (!P.app.vault.getAbstractFileByPath(dir)) { try { await P.app.vault.createFolder(dir); } catch (e) { /* already there */ } }
        const f = await P.app.vault.create(path, moduleText({ trigger: trg || '/' + x1Slug(clean), run: '', reads: t.reads, writes: t.writes, model: 'balanced', body }));
        X1P.wiz = { name: '', trig: '', trigEdited: false, what: '', tpl: 'ask' }; await P.reloadModules(); toast('Made the prompt "' + clean + '"'); pick(f.path);
      } catch (e) { toast('Could not make it: ' + ((e && e.message) || e)); go.disabled = false; }
    });
    drawT(); check();
    const field = (l, hint, el) => h('label', { class: 'hub-x1-f' }, h('b', { text: l }), hint ? h('small', { text: hint }) : null, el);
    return h('div', { class: 'hub-x1-detail' }, h('div', { class: 'hub-x1-dh' }, h('span', { class: 'hub-x1-ic lg', 'data-hue': 'teal' }, ico('plus')), h('div', { class: 'tx' }, h('div', { class: 'eyebrow', text: 'New prompt' }), h('h2', { text: 'Make a prompt' }), h('p', { text: 'It becomes a note in ' + dir + '. You can change everything later.' }))),
      card('The basics', null, field('Name', 'It is also the note\'s title', name), field('Slash command', 'Type it in the chat to jump to this prompt', trig), msg),
      card('What it should do', null, field('Describe the job', 'Your words come first in the prompt', what)),
      card('Start from', 'Sets what it reads and may change. You can change both afterwards', tpls, sum),
      h('div', { class: 'hub-x1-bar' }, h('span', { class: 'sp' }), h('button', { class: 'hub-btn flat', text: 'Cancel', onclick: () => { const first = all[0]; pick(first ? first.id : 'new'); } }), go));
  }
  drawList(); drawDetail();
  return root;
}
