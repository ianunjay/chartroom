/* ---------- Note view: any note, shown inside Chartroom ----------
   The node page in 49-views.js is the Note view. This file holds what makes it reachable from everywhere:
     openNoteView(n, src)    one shared opener (no block open? it opens the Library page on the Views tab)
     nvTitleOpen(n, src, v)  what a click on a note title does, from the setting "Clicking a note title opens"
     nvDecorate(root)        gives every note title link a small companion button (Chartroom view, or Open as note)
     nvRegister(plugin)      the command "Open this note in Chartroom view" and the file and editor menu entries
   plus the header, grouped properties, preview, outline, tasks and reminders of the Note view itself.
   Nothing here writes to a note. Setting: P.settings.noteTitleOpens = 'auto' | 'view' | 'note'. */
Object.assign(ICONS, {
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  tab: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h8V5"/>'
});
const NV_VIEW_AUTO = ['decide', 'search'];
const nvSetting = () => { const v = P.settings.noteTitleOpens; return v === 'view' || v === 'note' ? v : 'auto'; };
/* Which way a click on a title goes. viewByDefault says whether this place is one of the "Chartroom view by default" places. */
const nvResolve = (viewByDefault) => { const s = nvSetting(); return s === 'auto' ? 'view' : s; }; /* v8s: everywhere in Chartroom a single click opens the Chartroom view; a double click opens the note */

/* The one opener. Works from a Chartroom page, a modal (Search) or a command: with no page open it opens Library, Views. */
function openNoteView(n, src) {
  const fallback = (why) => { toast(why, null, n && n.file ? { label: 'Open as a note', run: () => openNote(n) } : null); };
  if (!n || !n.path) { toast('This note could not be found, so it has no ' + NAME() + ' view.'); return; }
  if (!P.store.notes().some((x) => x.path === n.path)) { fallback('This note is not in the list ' + NAME() + ' reads (it may be left out in Settings), so it has no view.'); return; }
  const blk = blockFor(src), N = nodeData();
  if (blk) { openNode(n, blk); nvVerify(blk, n, fallback); return; }
  if (N.path && N.path !== n.path) N.trail.push(N.path);
  if (!N.path) { N.trail = []; N.from = { page: 'library', tab: 'views' }; }
  N.path = n.path; P.ui.tabs.library = 'views'; P.saveUi();
  if (openPageTab('library', 'views') === false) fallback('No ' + NAME() + ' page is open to show ' + n.t + ' on.');
}
/* The page renders a moment later. If the note view did not appear, say so instead of doing nothing. */
function nvVerify(blk, n, fallback) {
  window.setTimeout(() => { try { if (blk.containerEl.isConnected && !blk.containerEl.querySelector('.hub-nv-head') && nodeData().path === n.path) fallback('The ' + NAME() + ' view of ' + n.t + ' did not open.'); } catch (e) { /* the page was closed meanwhile */ } }, 1500);
}
function nvTitleOpen(n, src, viewByDefault, newTab) {
  if (newTab || nvResolve(viewByDefault) === 'note') { openNote(n, !!newTab); return; }
  openNoteView(n, src);
}
async function nvOpenFile(file) {
  try { await P.store.load(); } catch (e) { /* the notes may already be loaded */ }
  const n = P.store.notes().find((x) => x.path === file.path);
  if (!n) { toast('This note is not in the list ' + NAME() + ' reads, so it has no view.'); return; }
  openNoteView(n, null);
}
function nvRegister(pl) {
  pl.addCommand({ id: 'open-note-view', name: 'Open this note in ' + NAME() + ' view', checkCallback: (chk) => { const f = pl.app.workspace.getActiveFile(); if (!f || f.extension !== 'md') return false; if (!chk) nvOpenFile(f); return true; } });
  const entry = (menu, file) => { if (!file || file.extension !== 'md') return; menu.addItem((it) => it.setTitle('Open in ' + NAME() + ' view').setIcon('layout-dashboard').onClick(() => nvOpenFile(file))); };
  try { pl.registerEvent(pl.app.workspace.on('file-menu', (menu, file) => entry(menu, file))); } catch (e) { /* no menu event here */ }
  try { pl.registerEvent(pl.app.workspace.on('editor-menu', (menu, editor, view) => entry(menu, view && view.file))); } catch (e) { /* no menu event here */ }
}

/* ----- the companion button beside every note title link ----- */
let NV_MAP = null;
function nvByTitle() {
  const all = P.store.notes();
  if (NV_MAP && NV_MAP.all === all) return NV_MAP.m;
  const m = new Map(), dup = new Set();
  all.forEach((n) => { const k = n.t; if (m.has(k)) dup.add(k); else m.set(k, n); });
  dup.forEach((k) => m.delete(k));
  NV_MAP = { all, m }; return m;
}
function nvDecorate(root) {
  try {
    if (!root || !root.querySelectorAll) return;
    const blk = blockFor(root), page = blk ? blk.page : '', onViews = page === 'library' && P.ui.tabs.library === 'views', byTitle = nvByTitle();
    root.querySelectorAll('a.hub-wl:not([data-nv])').forEach((a) => {
      a.setAttribute('data-nv', '1');
      if (a.closest('.hub-nav, .hub-nv-head, .hub-hero2, .hub-crumb, .hub-nv-trail')) return;
      const n = byTitle.get((a.textContent || '').trim()); if (!n || !n.file) return;
      const place = a.closest('.hub-sx') || NV_VIEW_AUTO.indexOf(page) >= 0 || onViews;
      const mode = nvResolve(!!place);
      a.addEventListener('click', (e) => {
        const mod = e.metaKey || e.ctrlKey, want = mod ? 'note' : nvResolve(!!place);
        if (want === 'view') { e.stopImmediatePropagation(); e.preventDefault(); twiceOpen(n, () => openNoteView(n, a)); }
        else if (mod || nvSetting() === 'note') { e.stopImmediatePropagation(); e.preventDefault(); openNote(n, mod); }
      }, true);
      const toNote = mode === 'view';
      const b = toNote && typeof v8sEditButton === 'function' ? v8sEditButton(n) : h('button', { type: 'button', class: 'hub-nv-go', 'aria-label': toNote ? 'Open ' + n.t + ' as a note' : 'Open ' + n.t + ' in ' + NAME() + ' view', 'data-tip': toNote ? 'Open as a note' : NAME() + ' view of this note', onclick: (e) => { e.stopPropagation(); if (toNote) openNote(n); else openNoteView(n, a); } }, ico(toNote ? 'ext' : 'eye')); /* v8s: the pencil replaces the eye */
      a.after(b);
    });
  } catch (e) { console.error(NAME() + ' note links', e); }
}

/* ----- the Note view ----- */
const nvIsDate = (s) => !!okDate(String(s).slice(0, 10));
function nvGroupOf(n, key, raw) {
  const lk = key.toLowerCase(), items = (Array.isArray(raw) ? raw : [raw]).filter((x) => x != null && x !== '' && typeof x !== 'object').map((x) => String(x)), code = codeFor(n, key);
  if (['s', 'pc', 'ty', 'tp'].indexOf(code) >= 0) return 'basics';
  if (lk === logRole('rating').toLowerCase() || /rating|score|stars|rank/.test(lk)) return 'ratings';
  if (items.length && items.every(nvIsDate) || /date|start|end|due|birthday|deadline|when|remind/.test(lk)) return 'dates';
  if (code === 'pe' || code === 'org' || /person|people|with|who|place|location|city|country|where|venue|org|company|client|author|director|cuisine/.test(lk)) return 'people';
  if (items.some((x) => /\[\[|^https?:\/\//.test(x))) return 'links';
  return 'more';
}
const NV_GROUPS = [['basics', 'Basics'], ['dates', 'Dates'], ['people', 'People and places'], ['ratings', 'Ratings'], ['links', 'Links'], ['more', 'More']];
function nvPropsPanel(n) {
  const fm = frontmatterOf(n), G = {}, order = ['type', 'categories', 'status'];
  NV_GROUPS.forEach(([k]) => { G[k] = []; });
  Object.keys(fm).filter((k) => PANEL_SKIP.indexOf(k.toLowerCase()) < 0).sort((a, b) => { const x = order.indexOf(a.toLowerCase()), y = order.indexOf(b.toLowerCase()); return (x < 0 ? 9 : x) - (y < 0 ? 9 : y); })
    .forEach((k) => { const r = propRow(n, k, fm[k]); if (r) G[nvGroupOf(n, k, fm[k])].push(r); });
  if (typeof g1PropRows === 'function') { try { g1PropRows(n).forEach((r) => G.ratings.push(r)); } catch (e) { /* ratings are optional */ } }
  const dated = (k, v) => h('div', { class: 'hub-nkv' }, h('span', { class: 'k', text: k }), h('div', { class: 'v' }, h('span', null, v, h('span', { class: 'hub-muted hub-small', text: ' ' + relDay(v) }))));
  G.dates.push(dated('Created', n.cr), dated('Modified', n.md));
  const out = [];
  NV_GROUPS.forEach(([k, label]) => { if (G[k].length) out.push(h('div', { class: 'hub-nv-grp' }, h('div', { class: 'hub-over', text: label }), G[k])); });
  if (!Object.keys(fm).filter((k) => PANEL_SKIP.indexOf(k.toLowerCase()) < 0).length) out.unshift(h('div', { class: 'hub-muted hub-small', text: 'This note has no properties yet. Add some in Obsidian and they appear here.' }));
  return out;
}
/* The start of the note as plain text, and its headings. */
function nvExcerpt(n) {
  const doc = P.search.docs.get(n.path), raw = String(doc ? doc.text : '');
  let inCode = false; const keep = [], heads = [];
  raw.split(/\r?\n/).forEach((ln) => {
    if (/^\s*(```|~~~)/.test(ln)) { inCode = !inCode; return; }
    if (inCode) return;
    const m = /^(#{1,6})\s+(.*)$/.exec(ln.trim());
    if (m) { if (heads.length < 14) heads.push({ lv: m[1].length, t: clip(cleanInline(m[2]), 80), raw: m[2].trim() }); return; }
    const t = ln.trim(); if (!t || /^-{3,}$/.test(t)) return;
    keep.push(cleanInline(t.replace(/^>\s?(\[![\w-]+\][+-]?)?\s*/, '').replace(/^[-*+]\s+(\[[ xX]\]\s+)?/, '').replace(/^\d+\.\s+/, '')));
  });
  const text = keep.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return { text: clip(text, 600), cut: text.length > 600, heads, words: text ? text.split(' ').length : 0 };
}
function nvOpenAt(n, heading) { P.app.workspace.openLinkText(n.path.replace(/\.md$/, '') + (heading ? '#' + heading : ''), '', false); }
function nvPreview(n, kd) {
  const ex = nvExcerpt(n), body = h('div', { class: 'hub-nv-prev' });
  /* the whole note, rendered like Obsidian reads it. The plain excerpt shows first and stays if rendering fails. */
  if (ex.heads.length) {
    const min = Math.min.apply(null, ex.heads.map((x) => x.lv));
    body.append(h('div', { class: 'hub-nv-ol' }, h('div', { class: 'hub-over', text: 'Outline' }), h('ul', null, ex.heads.map((x) => h('li', { class: 'lv' + Math.min(3, x.lv - min + 1) }, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: x.t, 'data-nv': '1', 'data-tip': 'Open the note at this heading', onclick: () => nvOpenAt(n, x.raw) }))))));
  }
  const full = h('div', { class: 'hub-nv-full markdown-rendered' });
  const exEl = ex.text ? h('p', { class: 'hub-nv-ex', text: ex.text }) : h('p', { class: 'hub-muted', text: 'There is no text in this note yet.' });
  body.append(exEl, full);
  (async () => {
    try {
      if (!n.file) return;
      const raw = await P.app.vault.cachedRead(n.file), md = String(raw).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
      if (!md.trim()) return;
      await obsidian.MarkdownRenderer.render(P.app, md, full, n.path, P);
      if (full.childNodes.length && exEl && exEl.remove) exEl.remove();
    } catch (e) { full.remove(); }
  })();
  body.append(h('div', { class: 'hub-nv-more' }, h('button', { class: 'hub-btn flat sm', onclick: () => openNote(n) }, ico('ext'), 'Open as a note'), h('span', { class: 'hub-faint hub-small', text: n.path })));
  const wc = (P.search.docs.get(n.path) || { text: '' }).text; const words = countWords(wc);
  return section({ hue: kd.hue, icon: 'pen', title: 'Note', count: words ? words + ' words' : null, body });
}
function nvTasks(n) {
  let tasks = []; try { tasks = scanVaultTasks().filter((t) => t.n.path === n.path); } catch (e) { tasks = []; }
  let rems = []; try { rems = f1Reminders().filter((r) => r.n.path === n.path && r.kind === 'remind'); } catch (e) { rems = []; }
  if (!tasks.length && !rems.length) return null;
  const open = tasks.filter((t) => t.state === 'open'), done = tasks.length - open.length, ul = h('ul', { class: 'hub-rows hub-nv-tasks' });
  rems.forEach((r) => ul.append(h('li', null, h('span', { class: 'ic', 'data-hue': 'butter' }, ico('bell')), h('div', { class: 'tx' }, 'Reminder', h('span', { class: 'sub', text: ' ' + r.when.day + (r.when.time ? ' ' + r.when.time : '') + ' · ' + relDay(r.when.day) })))));
  open.slice(0, 8).forEach((t) => ul.append(h('li', null, h('span', { class: 'ic', 'data-hue': t.due && t.due < todayKey() ? 'rose' : 'sage' }, ico('check')), h('div', { class: 'tx' }, t.text, t.due ? h('span', { class: 'sub', text: ' due ' + t.due + ' · ' + relDay(t.due) }) : null))));
  return section({ hue: 'sage', icon: 'check', title: 'Tasks and reminders', count: (open.length ? open.length + ' open' : 'none open') + (done ? ' · ' + done + ' done' : ''), body: [ul, open.length > 8 ? h('div', { class: 'hub-muted hub-small', text: '+' + (open.length - 8) + ' more open tasks in the note' }) : null] });
}
function nvLinksOut(n) {
  const rl = noteLinkGraph()[n.path] || {}, byPath = new Map(P.store.notes().map((m) => [m.path, m])), list = Object.keys(rl).map((p) => byPath.get(p)).filter((m) => m && m.path !== n.path);
  if (!list.length) return null;
  return section({ hue: 'teal', icon: 'link', title: 'Links to', count: list.length + (list.length === 1 ? ' note' : ' notes'), body: i6More(h('div', { class: 'hub-chips hub-nv-out' }), list.map((m) => h('button', { type: 'button', class: 'hub-pchip', 'data-hue': kindOf(m).hue, text: clip(m.t, 34), 'data-tip': 'Open ' + m.t + ' in ' + NAME() + ' view', onclick: (e) => openNoteView(m, e.currentTarget) })), 16, 'nvout:' + n.path, 'links') });
}
function nvCopyLink(n) {
  const link = '[[' + n.path.replace(/\.md$/, '') + '|' + n.t + ']]';
  try { navigator.clipboard.writeText(link).then(() => toast('Copied ' + link), () => toast('Could not copy. The link is ' + link)); } catch (e) { toast('Could not copy. The link is ' + link); }
}
/* The ring in the header: the derived overall rating when there is one, else the note's own rating property. */
function nvRing(n) {
  const r = wgRatingRing(n); if (r) return r;
  const v = noteRating(n); if (v == null) return null;
  return h('div', { class: 'hub-wg-rate', 'data-tip': 'The ' + logRole('rating') + ' property of this note, out of 10' }, h('span', { class: 'hub-rgw', 'data-hue': 'butter' }, progressRing(Math.max(0, Math.min(1, v / 10)), 64), h('b', { class: 'pc', text: String(Math.round(v * 10) / 10) })), h('span', { class: 'hub-over', text: 'Rating' }));
}
function nvHeader(B, n, N, kd, sh) {
  const notes = P.store.notes(), trail = N.trail.map((x) => notes.find((m) => m.path === x)).filter(Boolean), prev = trail[trail.length - 1];
  const back = h('button', { class: 'hub-btn flat hub-nback', 'data-tip': prev ? 'Go back to ' + prev.t : 'Go back to where you were', onclick: () => nodeBack(B) }, ico('back'), prev ? 'Back to ' + clip(prev.t, 28) : 'Back');
  const jump = (m) => { const at = N.trail.lastIndexOf(m.path); if (at < 0) return; N.path = m.path; N.trail = N.trail.slice(0, at); P.saveUi(); P.refresh(); };
  const crumb = h('ol', { class: 'hub-nv-trail', 'aria-label': 'Notes you viewed on the way here' },
    h('li', null, h('button', { type: 'button', class: 'hub-nv-crb', 'data-tip': 'Back to the Views list', onclick: () => { closeNodeState(); P.saveUi(); P.refresh(); } }, 'Views')),
    trail.length > 3 ? h('li', { class: 'hub-faint', text: '…' }) : null,
    trail.slice(-3).map((m) => h('li', null, h('button', { type: 'button', class: 'hub-nv-crb', 'data-tip': 'Go back to ' + m.t, text: clip(m.t, 22), onclick: () => jump(m) }))),
    h('li', { class: 'cur', 'aria-current': 'page', text: clip(n.t, 30) }));
  const chips = h('div', { class: 'hub-chips hub-nv-chips' });
  (n.c || []).slice(0, 3).forEach((c) => chips.append(h('button', { type: 'button', class: 'hub-pchip', 'data-hue': hueCat(c), text: c, 'data-tip': 'Show every note in ' + c + ' in Views', onclick: (e) => filterViews('pc', c, e.currentTarget) })));
  n.ty.slice(0, 3).forEach((t) => chips.append(h('button', { type: 'button', class: 'hub-pchip', 'data-hue': typeLook(t).hue, text: t, 'data-tip': 'Show every ' + t + ' in Views', onclick: (e) => filterViews('ty', t, e.currentTarget) })));
  if (n.s) chips.append(h('button', { type: 'button', class: 'hub-pchip', 'data-hue': STATUS_HUE[n.s] || 'stone', text: n.s, 'data-tip': 'Status. Show every note with it in Views', onclick: (e) => filterViews('s', n.s, e.currentTarget) }));
  const day = noteDay(n), dates = h('div', { class: 'hub-nv-dates hub-muted hub-small' }, day && day !== n.cr ? h('span', { text: day + ' · ' + relDay(day) }) : null, h('span', { 'data-tip': n.cr, text: 'Created ' + rel(n.cr) }), h('span', { 'data-tip': n.md, text: 'Modified ' + rel(n.md) }));
  const reminder = typeof F1RemindModal === 'function' ? h('button', { class: 'hub-btn', 'data-tip': 'Adds the properties remind and remind_before to this one note, with Undo', onclick: () => new F1RemindModal(P.app, n).open() }, ico('bell'), 'Set a reminder') : null;
  return h('div', { class: 'hub-nhead hub-nv-head' },
    h('div', { class: 'tx' }, h('div', { class: 'hub-crumb hub-nv-crumb' }, back, crumb), h('div', { class: 'hub-eyebrow', text: kd.name }), h('h1', { class: 'hub-ntitle', text: n.t }), chips, dates), nvRing(n),
    h('div', { class: 'hub-actions hub-nv-actions' },
      h('button', { class: 'hub-btn pri', 'data-tip': 'Open this note in Obsidian, like any other note', onclick: () => openNote(n) }, ico('ext'), 'Open as a note'),
      h('button', { class: 'hub-btn', 'data-tip': 'Open the note in a new Obsidian tab', onclick: () => openNote(n, true) }, ico('tab'), 'Open in new tab'),
      h('button', { class: 'hub-btn', 'data-tip': 'Copies a [[link]] to this note', onclick: () => nvCopyLink(n) }, ico('copy'), 'Copy link'),
      reminder,
      h('button', { class: 'hub-btn', 'data-tip': 'Creates one new note that links to this one, after one prompt. This note is never edited.', onclick: () => writeAboutNode(n) }, ico('pen'), 'Write about this'),
      h('button', { class: 'hub-btn', 'data-tip': 'Put this note next to another one, property by property', onclick: () => new CompareModal(P.app, n, similarNote(n, sh)).open() }, 'Compare…')));
}
(function addViewsEntry() {
  const at = PAGE_DEFS.findIndex((x) => x[0] === 'library');
  if (at >= 0 && !PAGE_DEFS.some((x) => x[0] === 'lenses')) PAGE_DEFS.splice(at + 1, 0, ['lenses', 'Views', 'table', 'teal', 'Notes']);
})();
