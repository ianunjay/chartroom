/* ---------- assistant: what the model may see (prefix c1) ----------
   Two layers. (1) Context chips on the composer: the notes you choose to share in this chat (current note, open tabs, linked notes,
   one note, a folder, a property, a tag, a search). (2) Rules that always apply: never share, titles only, or only share these,
   by folder, property, tag, category, type, topic or keyword. Rules win over chips. Rules live in plugin data (they are settings). */
let C1_LOG = null; /* when set, every note text that is read for the model is recorded here (the "what was sent" report) */
const c1Log = (e) => { if (C1_LOG) C1_LOG.push(e); };
function c1Rules() { const U = P.ui; if (!Array.isArray(U.c1rules)) U.c1rules = []; return U.c1rules; }
const C1_BY = [['folder', 'Folder'], ['property', 'Property'], ['tag', 'Tag'], ['categories', 'Category'], ['type', 'Type'], ['topics', 'Topic'], ['title', 'Word in title'], ['text', 'Word in note text']];
const C1_EFFECT = [['hide', 'Never share'], ['titles', 'Titles and properties only'], ['only', 'Only share these']];
const c1Fm = (f) => (P.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
const c1Low = (x) => String(x == null ? '' : x).toLowerCase().trim();
function c1RuleText(r) {
  const by = { folder: 'in folder ' + r.value, property: 'with property ' + r.key + (r.value ? ' = ' + r.value : ''), tag: 'tagged #' + String(r.value).replace(/^#/, ''), categories: 'in category ' + r.value, type: 'of type ' + r.value, topics: 'about topic ' + r.value, title: 'with "' + r.value + '" in the title', text: 'with "' + r.value + '" in the text' }[r.by] || r.by;
  return ({ hide: 'Never share notes ', titles: 'Titles only for notes ', only: 'Only share notes ' }[r.effect] || '') + by;
}
function c1Match(r, f, text) {
  const v = c1Low(r.value);
  if (r.by === 'folder') { const d = v.replace(/^\/|\/$/g, ''); return !!d && (f.path.toLowerCase().indexOf(d + '/') === 0); }
  if (r.by === 'title') return !!v && f.basename.toLowerCase().indexOf(v) >= 0;
  if (r.by === 'tag') {
    const want = v.replace(/^#/, ''); if (!want) return false;
    return (getAllTags(P.app.metadataCache.getFileCache(f) || {}) || []).some((t) => { const x = c1Low(t).replace(/^#/, ''); return x === want || x.indexOf(want + '/') === 0; });
  }
  if (r.by === 'text') {
    if (!v) return false;
    if (text != null) return text.toLowerCase().indexOf(v) >= 0;
    const d = P.search && P.search.docs && P.search.docs.get(f.path); return !!(d && d.low.indexOf(v) >= 0);
  }
  const key = r.by === 'property' ? r.key : r.by; if (!key) return false;
  const fm = c1Fm(f), have = toList(fm[key]).map(c1Low);
  return v ? have.indexOf(v) >= 0 : have.length > 0;
}
const c1NeedsText = () => c1Rules().some((r) => r.on !== false && r.by === 'text' && r.value);
/* The decision for one note: { mode: 'full' | 'titles' | 'hidden', why }. A hidden note's text and properties never leave. */
function c1Gate(f, text) {
  const rules = c1Rules().filter((r) => r.on !== false && (r.value || (r.by === 'property' && r.key)));
  const hit = (eff) => rules.find((r) => r.effect === eff && c1Match(r, f, text));
  const hid = hit('hide'); if (hid) return { mode: 'hidden', why: c1RuleText(hid) };
  const only = rules.filter((r) => r.effect === 'only');
  if (only.length && !only.some((r) => c1Match(r, f, text))) return { mode: 'hidden', why: 'not on your "only share these" list' };
  const ti = hit('titles'); if (ti) return { mode: 'titles', why: c1RuleText(ti) };
  if (P.settings.aiTitlesOnly) return { mode: 'titles', why: 'your privacy setting hides all note text' };
  return { mode: 'full', why: '' };
}
const c1Visible = (n) => c1Gate(n.file).mode !== 'hidden';

/* ----- context chips ----- */
const C1_MAXNOTE = 6000;
function c1OpenTabs() {
  const out = [], seen = new Set();
  try { P.app.workspace.iterateAllLeaves((l) => { const f = l.view && l.view.file; if (f && f.extension === 'md' && !seen.has(f.path)) { seen.add(f.path); out.push(f); } }); } catch (e) { /* no tabs here */ }
  return out;
}
function c1NoteOf(f) { return f ? P.store.notes().find((n) => n.path === f.path) || null : null; }
function c1Linked(f) {
  if (!f) return [];
  const rl = noteLinkGraph(), out = new Map();
  Object.keys(rl[f.path] || {}).forEach((p) => out.set(p, 1));
  Object.keys(rl).forEach((p) => { if (rl[p] && rl[p][f.path]) out.set(p, 1); });
  return Array.from(out.keys()).map((p) => P.app.vault.getAbstractFileByPath(p)).filter((x) => x && x.extension === 'md').slice(0, 10);
}
function c1ChipLabel(c) {
  if (c.k === 'current') { const f = a8CurrentFile(); return 'Current note' + (f ? ': ' + f.basename : ''); }
  if (c.k === 'tabs') return 'Open tabs (' + c1Resolve(c).length + ')';
  if (c.k === 'links') return 'Linked notes (' + c1Resolve(c).length + ')';
  if (c.k === 'note') return c.title || c.path;
  if (c.k === 'folder') return 'Folder: ' + c.path;
  if (c.k === 'prop') return c.key + (c.value ? ' = ' + c.value : '') + ' (' + c1Resolve(c).length + ')';
  if (c.k === 'tag') return '#' + c.tag + ' (' + c1Resolve(c).length + ')';
  if (c.k === 'search') return 'Search: ' + c.q;
  return c.k;
}
const C1_CHIP_TIP = { current: 'The note you have open right now. It follows you as you switch notes.', tabs: 'Every note open in a tab. Click to choose which tabs to share.', links: 'Notes linked to or from your current note, up to ten.', note: 'One note you added.', folder: 'The ten most recently changed notes in this folder.', prop: 'Notes where this property matches, up to ten.', tag: 'Notes with this tag, up to ten.', search: 'The six best matches for this search, found when you send.' };
/* The files a chip stands for right now. Searches are resolved at send time (c1ResolveAsync). */
function c1Resolve(c) {
  const notes = P.store.notes(), byPath = (p) => P.app.vault.getAbstractFileByPath(p);
  if (c.k === 'current') { const f = a8CurrentFile(); return f && f.extension === 'md' ? [f] : []; }
  if (c.k === 'tabs') return c1OpenTabs().filter((f) => (c.off || []).indexOf(f.path) < 0);
  if (c.k === 'links') return c1Linked(P.app.workspace.getActiveFile()).filter((f) => (c.off || []).indexOf(f.path) < 0);
  if (c.k === 'note') { const f = byPath(c.path); return f && f.extension === 'md' ? [f] : []; }
  if (c.k === 'folder') return notes.filter((n) => n.path.indexOf(c.path.replace(/\/$/, '') + '/') === 0).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 10).map((n) => n.file);
  if (c.k === 'prop') return notes.filter((n) => { const have = toList(c1Fm(n.file)[c.key]).map(c1Low); return c.value ? have.indexOf(c1Low(c.value)) >= 0 : have.length > 0; }).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 10).map((n) => n.file);
  if (c.k === 'tag') return notes.filter((n) => n.tg.some((t) => c1Low(t) === c1Low(c.tag) || c1Low(t).indexOf(c1Low(c.tag) + '/') === 0)).slice(0, 10).map((n) => n.file);
  if (c.k === 'search') { try { if (!P.search.ready) return []; const r = runSearch(c.q, { natural: true, any: true, limit: 6 }); return r.hits.map((x) => x.n.file); } catch (e) { return []; } }
  return [];
}
async function c1ResolveAsync(c) { if (c.k === 'search') { try { await P.search.ensure(); } catch (e) { /* index not ready */ } } return c1Resolve(c); }
/* All notes the chips share for this request, de-duplicated. */
async function c1SharedFiles(chat) {
  const seen = new Set(), out = [];
  const chips = (chat && chat.ctx ? chat.ctx : []).slice();
  if (P.assistantContext && !chips.some((c) => c.k === 'note' && c.path === P.assistantContext.path)) chips.push({ k: 'note', path: P.assistantContext.path, title: P.assistantContext.t, fromPage: true });
  for (const c of chips) for (const f of await c1ResolveAsync(c)) if (!seen.has(f.path)) { seen.add(f.path); out.push({ f, chip: c }); }
  return out;
}
/* Adds the "Shared with you" section to the request. Called from gatherContext. */
async function c1Shared(push, userText) {
  const chat = C1_CUR_CHAT; if (!chat && !P.assistantContext) return;
  const items = await c1SharedFiles(chat); if (!items.length) return;
  const parts = [];
  for (const it of items.slice(0, 25)) parts.push('### ' + it.f.basename + ' (' + it.f.path + ')\n' + (await fileText(it.f, C1_MAXNOTE)));
  push('Notes the user chose to share in this chat (' + items.length + ')', parts.join('\n\n'));
}
let C1_CUR_CHAT = null; /* set by the chat view so gatherContext knows which chips apply */

/* ----- the rules window and the "what the model can see" preview ----- */
function c1Census() {
  const rows = P.store.notes().map((n) => Object.assign({ n }, c1Gate(n.file))), by = { full: [], titles: [], hidden: [] };
  rows.forEach((r) => by[r.mode].push(r));
  return by;
}
class C1RulesModal extends Modal {
  constructor(app) { super(app); this.open1 = {}; }
  onOpen() { this.modalEl.addClass('hub-modal'); this.contentEl.addClass('hub-peek'); this.draw(); }
  onClose() { this.contentEl.empty(); }
  save() { P.saveUi(); }
  draw() {
    const el = this.contentEl; el.empty(); const rules = c1Rules();
    add(el, [h('h2', { text: 'What the assistant can see' }), h('div', { class: 'hub-muted hub-small', text: 'Rules always apply, in every chat, on top of the notes you share with chips. A rule that hides a note beats everything else. The preview below is computed from your real vault right now.' })]);
    const list = h('div', { class: 'hub-c1-rules' });
    rules.forEach((r, i) => {
      const val = h('input', { type: 'text', value: r.value || '', placeholder: r.by === 'folder' ? 'Journal' : 'value', 'aria-label': 'Rule value', onchange: (e) => { r.value = e.target.value.trim(); this.save(); this.draw(); } });
      const key = r.by === 'property' ? h('input', { type: 'text', value: r.key || '', placeholder: 'property', 'aria-label': 'Property name', onchange: (e) => { r.key = e.target.value.trim(); this.save(); this.draw(); } }) : null;
      const eff = c1Select(C1_EFFECT, r.effect, (v) => { r.effect = v; this.save(); this.draw(); }, { label: 'What the rule does', cls: 'hub-c1-eff' });
      const by = c1Select(C1_BY, r.by, (v) => { r.by = v; this.save(); this.draw(); }, { label: 'What the rule looks at', cls: 'hub-c1-by' });
      list.append(h('div', { class: 'hub-c1-rule' + (r.on === false ? ' off' : '') },
        h('input', { type: 'checkbox', class: 'hub-cb', checked: r.on === false ? null : true, 'aria-label': 'Rule on', 'data-tip': 'Switch this rule on or off', onchange: (e) => { r.on = e.target.checked; this.save(); this.draw(); } }), eff, by, key, val,
        h('button', { class: 'hub-btn flat', 'aria-label': 'Delete rule', 'data-tip': 'Delete this rule', onclick: () => { rules.splice(i, 1); this.save(); this.draw(); } }, ico('x'))));
    });
    if (!rules.length) list.append(h('div', { class: 'hub-muted hub-small', text: 'No rules yet. Everything the module and your chips ask for may be sent.' }));
    const quick = [['Hide a folder', { effect: 'hide', by: 'folder', value: 'Journal' }], ['Hide a property', { effect: 'hide', by: 'property', key: 'private', value: '' }], ['Titles only for a category', { effect: 'titles', by: 'categories', value: 'People' }], ['Hide a keyword', { effect: 'hide', by: 'text', value: 'password' }], ['Only share a folder', { effect: 'only', by: 'folder', value: 'Work' }]];
    add(el, [list, h('div', { class: 'hub-chips' }, h('span', { class: 'hub-muted hub-small', text: 'Add a rule:' }), quick.map(([l, r]) => h('button', { class: 'hub-tgl', text: l, 'data-tip': 'Adds an editable example rule. It does nothing until you change the value.', onclick: () => { rules.push(Object.assign({ on: true }, r)); this.save(); this.draw(); } })))]);
    /* preview */
    const cen = c1Census(), tot = cen.full.length + cen.titles.length + cen.hidden.length;
    el.append(h('div', { class: 'hub-sub3', text: 'Preview: which of your ' + tot + ' notes can be shared' }));
    const show = (mode, label, hue) => {
      const rows = cen[mode], open = this.open1[mode];
      const box = h('div', { class: 'hub-c1-pv' }, h('button', { class: 'hub-btn flat', onclick: () => { this.open1[mode] = !open; this.draw(); } }, h('span', { class: 'hub-chip', 'data-hue': hue, text: rows.length }), ' ' + label + (open ? ' (hide list)' : ' (show list)')));
      if (open) box.append(h('ul', { class: 'hub-rows hub-c1-pvl' }, rows.slice(0, 60).map((r) => h('li', null, h('span', { class: 'tx', text: r.n.t }), r.why ? h('span', { class: 'hub-muted hub-small', text: '  ' + r.why }) : null)), rows.length > 60 ? h('li', { class: 'hub-muted hub-small', text: '…and ' + (rows.length - 60) + ' more' }) : null));
      return box;
    };
    add(el, [show('full', 'Can be shared in full', 'sage'), show('titles', 'Title and properties only', 'butter'), show('hidden', 'Never shared', 'rose')]);
    const chk = h('input', { type: 'text', placeholder: 'Check one note: type a title', 'aria-label': 'Check one note' }), out = h('div', { class: 'hub-muted hub-small', 'aria-live': 'polite' });
    chk.addEventListener('input', () => { const n = chk.value.trim() ? P.store.findNote(chk.value) : null; out.textContent = n ? '"' + n.t + '": ' + ({ full: 'can be shared in full', titles: 'title and properties only', hidden: 'never shared' }[c1Gate(n.file).mode]) + (c1Gate(n.file).why ? ' (' + c1Gate(n.file).why + ')' : '') : chk.value.trim() ? 'No note with that title.' : ''; });
    add(el, [h('div', { class: 'hub-sxs' }, chk), out, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Done', onclick: () => this.close() }))]);
    applyTips(el);
  }
}
const c1OpenRules = () => new C1RulesModal(P.app).open();
