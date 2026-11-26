/* ---------- "Jump to or create" ----------
   One box at the top of the sidebar menu (and on the inline rail). Type: matching pages, tabs, people and notes show first, then what
   Enter would make: a note, a task, or whatever the capture parser understands (P.capParse / P.capCommit, used only when present).
   Notes come from runSearch in 11-search.js, the same index the Search palette uses; nothing is indexed twice. Enter opens the
   Chartroom view of a note, Cmd or Ctrl+Enter opens it in Obsidian, a double click on a row does the same. Nothing is written until a
   "Create" or "New task" row is chosen, and those go through captureText (12-capture.js) with its usual Undo toast. */
function v8sCapApi() {
  if (V8S.noCap) return null;
  const parse = (P && typeof P.capParse === 'function') ? P.capParse.bind(P) : (typeof capParse === 'function' ? capParse : null);
  const commit = (P && typeof P.capCommit === 'function') ? P.capCommit.bind(P) : (typeof capCommit === 'function' ? capCommit : null);
  return parse && commit ? { parse, commit } : null;
}
/* "Movie: Dune", "Task: Ask Lena", "Add to inbox: ..." from the parsed capture line. */
function v8sCapLabel(p) {
  if (!p) return '';
  if (typeof p === 'string') return p;
  const k = typeof V8C_KINDS !== 'undefined' ? V8C_KINDS.find((x) => x.cmd === p.kind) : null, title = p.title || p.raw || '';
  return (p.kind === 'inbox' ? 'Add to inbox' : (k ? k.label : (p.kind || 'Capture'))) + ': ' + title;
}
/* Pure: what the box offers for text `q`. Each row: { group, label, sub, icon, run(alt) }. */
function v8sJumpResults(q, max) {
  q = String(q || '').trim(); max = max || 12;
  const lq = q.toLowerCase(), out = [], seen = new Set();
  const noteRow = (n, group) => ({ group, key: 'n:' + n.path, n, label: n.t, sub: n.pc || '', icon: group === 'People' ? 'users' : 'layers', run: (alt) => (alt ? v8sOpenMarkdown(n) : openNoteView(n, null)) });
  if (!q) {
    const rec = ((P.ui.search && P.ui.search.recent) || []).map((p) => P.store.notes().find((x) => x.path === p)).filter(Boolean).slice(0, 5);
    rec.forEach((n) => out.push(noteRow(n, 'Recent')));
    return out;
  }
  /* pages and the tabs inside them */
  const pageHit = [];
  pagesNow().forEach((pg) => { const lb = pg[1].toLowerCase(); if (lb.indexOf(lq) === 0 || lb.indexOf(lq) > 0 || lq.indexOf(lb) === 0) pageHit.push({ rank: lb.indexOf(lq) === 0 ? 0 : 1, row: { group: 'Pages', key: 'p:' + pg[0], label: pg[1], sub: 'Page', icon: pg[2], run: () => v8sGo(pg[0]) } }); });
  pagesNow().forEach((pg) => { (E1.tabs[pg[0]] || []).forEach((t) => { if (String(t[1]).toLowerCase().indexOf(lq) >= 0 && lq.length > 1) pageHit.push({ rank: 2, row: { group: 'Pages', key: 'p:' + pg[0] + ':' + t[0], label: t[1], sub: pg[1] + ' tab', icon: pg[2], run: () => { P.ui.tabs[pg[0]] = t[0]; P.saveUi(); return v8sGo(pg[0]); } } }); }); });
  /* Life's own tabs (Life > Gym) and the Gym's inner tabs are not in E1.tabs until the page has been drawn once, so index them directly */
  try {
    if (pagesNow().some((pg) => pg[0] === 'life') && typeof LP_SECTIONS !== 'undefined' && lq.length > 1) {
      LP_SECTIONS.filter((x) => (typeof lpShown !== 'function' || lpShown(x[0])) && String(x[1]).toLowerCase().indexOf(lq) >= 0 && !pageHit.some((h2) => h2.row.key === 'p:life:' + x[0]))
        .forEach((x) => pageHit.push({ rank: 2, row: { group: 'Pages', key: 'p:life:' + x[0], label: x[1], sub: 'Life tab', icon: 'repeat', run: () => { P.ui.tabs.life = x[0]; P.saveUi(); return v8sGo('life'); } } }));
      if (typeof G_TABS !== 'undefined' && (!(typeof lpShown === 'function') || lpShown('gym'))) G_TABS.filter((x) => String(x[1]).toLowerCase().indexOf(lq) >= 0 || 'gym'.indexOf(lq) === 0)
        .forEach((x) => pageHit.push({ rank: 3, row: { group: 'Pages', key: 'p:gym:' + x[0], label: 'Gym: ' + x[1], sub: 'Life › Gym tab', icon: 'repeat', run: () => { P.ui.tabs.life = 'gym'; try { gU().tab = x[0]; gSave(); } catch (e) { /* gym state */ } P.saveUi(); return v8sGo('life'); } } }));
    }
  } catch (e) { /* life is optional */ }
  pageHit.sort((a, b) => a.rank - b.rank).slice(0, 4).forEach((x) => { out.push(x.row); });
  /* people, then notes */
  let people = [];
  try { people = P.store.notes().filter((n) => isPerson(n) && n.t.toLowerCase().indexOf(lq) >= 0).sort((a, b) => (a.t.toLowerCase().indexOf(lq) === 0 ? 0 : 1) - (b.t.toLowerCase().indexOf(lq) === 0 ? 0 : 1)).slice(0, 4); } catch (e) { /* people are optional */ }
  people.forEach((n) => { seen.add(n.path); out.push(noteRow(n, 'People')); });
  try { runSearch(q, { limit: 8 }).hits.forEach((x) => { if (x.n && !seen.has(x.n.path) && out.filter((r) => r.group === 'Notes').length < 6) { seen.add(x.n.path); out.push(noteRow(x.n, 'Notes')); } }); } catch (e) { /* the index is still loading */ }
  /* what Enter can make */
  const cap = v8sCapApi();
  let parsed = null;
  if (cap) { try { parsed = cap.parse(q); } catch (e) { parsed = null; } }
  const usable = parsed && !parsed.empty && parsed.route !== 'none';
  if (usable) out.push({ group: 'Create', key: 'cap', label: v8sCapLabel(parsed), sub: parsed.dest || 'Capture', icon: 'plus', run: async () => { const r = await cap.commit(parsed); if (r && r.status === 'duplicate') toast('A note with that name already exists. Use Capture to choose what to do.'); } });
  if (!(usable && parsed.explicit)) {
    const exact = P.store.notes().some((n) => n.t.toLowerCase() === lq);
    if (!exact) out.push({ group: 'Create', key: 'new', label: 'Create note “' + q + '”', sub: 'New note', icon: 'pen', run: () => v8sCreateNote(q) });
    out.push({ group: 'Create', key: 'task', label: 'New task “' + q + '”', sub: 'Adds to your queue', icon: 'check', run: () => captureText(q, { as: 'task' }) });
  }
  const ci = out.findIndex((r) => r.key === 'cap');
  if (ci >= 0) {
    if (/^[/@]/.test(q)) out.unshift(out.splice(ci, 1)[0]); /* a command or a person: what Enter captures comes first */
    else if (parsed && !parsed.explicit && parsed.kind === 'inbox') out.push(out.splice(ci, 1)[0]);
  }
  return out.slice(0, max + 4);
}
async function v8sCreateNote(title) {
  const r = await captureText(title, { as: 'note' });
  if (r && r.file) { try { await P.app.workspace.getLeaf(false).openFile(r.file); } catch (e) { /* the toast has an Open button */ } }
}

/* The box. o.onDone() runs after a row was chosen (a modal closes itself there). */
function v8sJumpBox(o) {
  o = o || {};
  const input = h('input', { type: 'text', class: 'v8s-jump-in', placeholder: 'Jump to or create…', 'aria-label': 'Jump to or create', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
  const list = h('div', { class: 'v8s-jump-list' + (o.inline ? ' inline' : ''), role: 'listbox', 'aria-label': 'Matches' });
  const kbd = h('kbd', { class: 'v8s-jump-kbd', text: typeof v8sKeyText === 'function' ? v8sKeyText('v8s-jump').replace('not set', '') : '' });
  const el = h('div', { class: 'v8s-jump', 'data-where': o.where || 'inline' }, h('span', { class: 'v8s-jump-ico' }, ico('search')), input, kbd, list);
  let rows = [], sel = 0, timer = 0, drawnFor = '';
  const hide = () => { list.classList.remove('open'); input.setAttribute('aria-expanded', 'false'); };
  const done = () => { input.value = ''; hide(); if (o.onDone) o.onDone(); };
  const choose = (r, alt) => { Promise.resolve().then(() => r.run(!!alt)).catch((e) => toast('That did not work: ' + ((e && e.message) || e))); done(); };
  const mark = () => { Array.from(list.querySelectorAll('.v8s-jr')).forEach((x, i) => { x.classList.toggle('on', i === sel); x.setAttribute('aria-selected', String(i === sel)); if (i === sel && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' }); }); };
  const draw = () => {
    rows = v8sJumpResults(input.value); drawnFor = input.value; sel = 0; list.empty();
    if (!rows.length) { list.classList.remove('open'); return; }
    let grp = '';
    rows.forEach((r, i) => {
      if (r.group !== grp) { grp = r.group; list.append(h('div', { class: 'v8s-jg', text: grp })); }
      const row = h('div', { class: 'v8s-jr' + (r.group === 'Create' ? ' mk' : ''), role: 'option', 'data-i': String(i) }, ico(r.icon || 'layers'), h('span', { class: 'v8s-jt', text: r.label }), r.sub ? h('span', { class: 'v8s-js', text: r.sub }) : null);
      row.addEventListener('mousedown', (e) => e.preventDefault()); /* keep the field focused */
      if (r.n) { row.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) { choose(r, true); return; } twiceOpen(r.n, () => { r.run(false); done(); }); }); row.addEventListener('dblclick', () => done()); }
      else row.addEventListener('click', () => choose(r, false));
      list.append(row);
    });
    list.classList.add('open'); input.setAttribute('aria-expanded', 'true'); mark();
  };
  input.addEventListener('input', () => { window.clearTimeout(timer); timer = window.setTimeout(draw, 60); });
  input.addEventListener('focus', () => { if (!input.value) draw(); });
  input.addEventListener('blur', () => window.setTimeout(() => { if (activeDocument.activeElement !== input) hide(); }, 150));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (rows.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); window.clearTimeout(timer); if (!list.classList.contains('open') || !rows.length || input.value !== drawnFor) draw(); const r = rows[sel]; if (r) choose(r, e.metaKey || e.ctrlKey); }
    else if (e.key === 'Escape') { if (input.value) { input.value = ''; draw(); } else { hide(); input.blur(); } e.stopPropagation(); }
  });
  return { el, input, list, results: () => rows, draw, focus: () => { input.focus(); input.select(); } };
}
/* The same box on the inline rail. */
function v8sJumpField() { const b = v8sJumpBox({ where: 'inline' }); V8S.inline = b; return b.el; }

class V8sJumpModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); this.modalEl.addClass('v8s-jumpmodal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    this.box = v8sJumpBox({ where: 'modal', inline: true, onDone: () => this.close() }); el.append(this.box.el);
    window.setTimeout(() => this.box.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
/* Focus the box wherever it is: the sidebar view, the inline rail, or a small window when neither is on screen (and always on a phone). */
async function v8sFocusJump() {
  if (!v8sMobile()) {
    let leaf = v8sViewLeaf();
    if (!leaf && v8sSidebarOn()) leaf = await v8sEnsureView(true);
    if (leaf && leaf.view && leaf.view.jumpBox) { try { P.app.workspace.revealLeaf(leaf); } catch (e) { /* visible already */ } window.setTimeout(() => leaf.view.jumpBox && leaf.view.jumpBox.focus(), 40); return 'sidebar'; }
    const inl = Array.from(activeDocument.querySelectorAll('.hub-nav .v8s-jump-in')).find((x) => x.offsetParent !== null || x.getClientRects().length);
    if (inl) { inl.focus(); return 'inline'; }
  }
  new V8sJumpModal(P.app).open(); return 'modal';
}
