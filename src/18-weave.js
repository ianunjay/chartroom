/* ---------- weave: find where your notes already talk about each other ----------
   Read-only. It lists places where one note names another without linking it, and notes that nothing connects to.
   You decide: open the note, or copy the [[link]] and paste it yourself. Chartroom never edits a note. */
/* Open the note that mentions another note and select the exact words, so you land on the spot where the link would go. Nothing is written. */
async function weaveOpenAt(x) {
  const leaf = P.app.workspace.getLeaf(false);
  await leaf.openFile(x.s.file);
  const attempt = () => {
    try {
      const view = leaf.view; if (!(view instanceof MarkdownView) || !view.editor) return false;
      const ed = view.editor, txt = ed.getValue(), m = x.ctx[1], tail = String(x.ctx[0] || '').replace(/\s+/g, ' ').slice(-24);
      if (!m) return true;
      let i = -1, at = txt.indexOf(m);
      while (at >= 0) { if (i < 0) i = at; const pre = txt.slice(Math.max(0, at - 40), at).replace(/\s+/g, ' '); if (!tail || pre.endsWith(tail)) { i = at; break; } at = txt.indexOf(m, at + 1); }
      if (i < 0) { i = txt.toLowerCase().indexOf(m.toLowerCase()); if (i < 0) return null; }
      const a = ed.offsetToPos(i), b = ed.offsetToPos(i + m.length);
      ed.setSelection(a, b); ed.scrollIntoView({ from: a, to: b }, true);
      return true;
    } catch (e) { return false; }
  };
  const r = attempt();
  if (r === true) return;
  if (r === null) { toast('Opened the note, but the words are no longer in it.'); return; }
  window.setTimeout(() => { const r2 = attempt(); if (r2 !== true) toast('Opened the note, but could not highlight the words (is it in reading mode?).'); }, 250);
}
/* What counts as a link everywhere in Chartroom: a note linking to another NOTE (.md), in its text, an embedded note, or a link property.
   Not counted: links or embeds of .base files, images, PDFs, audio or any other attachment, links from non-note files (canvas, base), and a note linking to itself.
   (Obsidian's resolvedLinks lists all of those, which made notes with only an image or a ![[x.base]] look connected.) */
const LINK_RULE = 'Counts links between notes where they exist in the note: in the text, embedded notes and link properties. Does not count Bases, images, PDFs or other attachments, a note linking to itself, or notes that only appear because a Base or query lists them.';
/* Offsets inside fenced code blocks (```base, ```dataview, ```dataviewjs, ```query ...). Those blocks show notes; they are not links the person made.
   Obsidian's parser does not record links inside code, but a note that lists notes through a block must never count, so any recorded link whose position falls in a code section is subtracted. */
function linkCodeFix(s, o) {
  const mc = P.app.metadataCache, c = mc.getFileCache && mc.getFileCache(P.app.vault.getAbstractFileByPath(s));
  const secs = c && c.sections ? c.sections.filter((x) => x.type === 'code' && x.position) : []; if (!secs.length) return;
  const inCode = (l) => { const off = l && l.position && l.position.start ? l.position.start.offset : -1; return off >= 0 && secs.some((x) => off >= x.position.start.offset && off < x.position.end.offset); };
  (c.links || []).concat(c.embeds || []).forEach((l) => {
    if (!inCode(l)) return;
    const d = mc.getFirstLinkpathDest ? mc.getFirstLinkpathDest(String(l.link).split('#')[0].split('|')[0], s) : null;
    if (d && o[d.path]) { o[d.path]--; if (o[d.path] <= 0) delete o[d.path]; }
  });
}
function noteLinkGraph() {
  const raw = (P.app.metadataCache && P.app.metadataCache.resolvedLinks) || {}, g = {};
  Object.keys(raw).forEach((s) => { if (!/\.md$/i.test(s)) return; const o = {}; Object.keys(raw[s] || {}).forEach((d) => { if (d !== s && /\.md$/i.test(d)) o[d] = raw[s][d]; }); try { linkCodeFix(s, o); } catch (e) { /* keep the unfiltered links for this note */ } g[s] = o; });
  return g;
}
function incomingCounts() {
  const rl = noteLinkGraph(), inc = {};
  Object.keys(rl).forEach((s) => Object.keys(rl[s]).forEach((d) => { if (d !== s) inc[d] = (inc[d] || 0) + 1; }));
  return { rl, inc };
}
function weaveSig() { let m = 0; P.search.docs.forEach((d) => { m += d.mt; }); return P.search.docs.size + ':' + m + ':' + d1WeaveExSig(); } /* a sum, so a note saved with an older timestamp (sync, restore) still changes it */
function weaveSuggestions(force) {
  const sig = weaveSig();
  if (!force && P.weaveCache && P.weaveCache.sig === sig) return P.weaveCache.list;
  const notes = P.store.notes().filter(d1WeaveOk), docs = P.search.docs, { rl, inc } = incomingCounts(), skip = new Set(P.ui.weave.skip), out = [];
  /* A note named after a category, topic, person or org is a label you use in properties. Linking every mention of the word "people" is noise,
     and so is a single word that appears in dozens of notes. */
  const tax = new Set(), single = (t) => !/\s/.test(t.trim());
  notes.forEach((n) => n.c.concat(n.tp, n.org, n.pe, n.ty).forEach((v) => tax.add(v.toLowerCase())));
  const targets = notes.filter((n) => n.t.length >= 6 && !(single(n.t) && tax.has(n.t.toLowerCase()))), shared = (a, b) => a.some((x) => b.indexOf(x) >= 0);
  notes.forEach((s) => {
    const doc = docs.get(s.path); if (!doc) return;
    const links = rl[s.path] || {};
    targets.forEach((t) => {
      if (t === s || links[t.path] || skip.has(s.path + '>>' + t.path) || doc.low.indexOf(t.t.toLowerCase()) < 0) return;
      const i = findPlainMention(doc.text, t.t); if (i < 0) return;
      const score = t.t.length + (inc[t.path] ? 0 : 12) + (shared(s.tp, t.tp) ? 8 : 0) + (shared(s.c, t.c) ? 4 : 0);
      out.push({ s, t, ctx: [doc.text.slice(Math.max(0, i - 70), i).replace(/\s+/g, ' '), doc.text.slice(i, i + t.t.length), doc.text.slice(i + t.t.length, i + t.t.length + 70).replace(/\s+/g, ' ')], score });
    });
  });
  const per = {}; out.forEach((x) => { per[x.t.path] = (per[x.t.path] || 0) + 1; });
  const kept = out.filter((x) => !(single(x.t.t) && per[x.t.path] > 12)).sort((a, b) => b.score - a.score);
  P.weaveCache = { sig, list: kept };
  return kept;
}
/* Notes with no links in or out, each with the most related notes to connect it to. */
function weaveOrphans() {
  const { rl, inc } = incomingCounts();
  return P.store.notes().filter((n) => d1WeaveOk(n) && !inc[n.path] && !Object.keys(rl[n.path] || {}).length).sort((a, b) => (a.md < b.md ? 1 : -1));
}
/* Topics, categories, people and orgs that many notes share but that have no note of their own: candidates for a hub (structure) note. */
function weaveHubs() {
  const ns = P.store.notes().filter(d1WeaveOk), titles = new Set(P.app.vault.getMarkdownFiles().filter((f) => isWorkingNote(f.path)).map((f) => f.basename.toLowerCase())), m = {};
  const add = (kind, v, n) => { const k = kind + '|' + v; (m[k] = m[k] || { kind, v, notes: [] }).notes.push(n); };
  ns.forEach((n) => { n.tp.forEach((v) => add('topic', v, n)); n.c.forEach((v) => add('category', v, n)); n.pe.forEach((v) => add('person', v, n)); n.org.forEach((v) => add('org', v, n)); });
  return Object.values(m).filter((x) => x.notes.length >= 5 && !titles.has(x.v.toLowerCase())).sort((a, b) => b.notes.length - a.notes.length);
}
const createHubNote = (hub) => guarded('hub:' + hub.v, () => createHubNote0(hub));
async function createHubNote0(hub) {
  const list = hub.notes.slice().sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 80), body = '# ' + hub.v + '\n\nA hub for ' + hub.notes.length + ' notes about ' + hub.v + '. Add a line or two on how they fit together.\n\n## Notes\n' + list.map((n) => '- [[' + n.t + ']]').join('\n') + '\n';
  const f = await P.store.createNote({ title: hub.v, body, extra: ['tags:', '  - hub'] });
  P.weaveCache = null; P.learn('weave'); P.refresh();
  await P.app.workspace.getLeaf(false).openFile(f);
}
function copiedToday() { const U = P.ui.weave, t = todayKey(); if (!U.copied || U.copied.d !== t) U.copied = { d: t, n: 0 }; return U.copied; }
function weaveCopy(title) { const c = copiedToday(); c.n++; P.saveUi(); P.learn('weave'); copyLink(title); }
/* Suggestions grouped by the note they point to, so one target appears once with all its mentions. */
function weaveGroups(sugs, U) {
  const m = {};
  sugs.forEach((x) => { const g = m[x.t.path] || (m[x.t.path] = { t: x.t, items: [], score: 0, newest: '' }); g.items.push(x); g.score = Math.max(g.score, x.score); if (x.s.md > g.newest) g.newest = x.s.md; });
  let arr = Object.values(m);
  const q = (U.q || '').toLowerCase();
  arr = arr.filter((g) => (!U.cat || g.t.pc === U.cat) && (!U.src || g.items.some((x) => (x.s.f || '(root)') === U.src)) && (!q || g.t.t.toLowerCase().indexOf(q) >= 0));
  if (U.src) arr.forEach((g) => { g.items = g.items.filter((x) => (x.s.f || '(root)') === U.src); });
  arr.forEach((g) => { g.rank = g.score + g.items.length * 3; });
  arr.sort((a, b) => (U.sort === 'many' ? b.items.length - a.items.length : U.sort === 'new' ? (a.newest < b.newest ? 1 : -1) : b.rank - a.rank));
  return arr;
}
/* A readable preview: no markdown marks, links shown as their text. */
const plainText = (t) => String(t || '').replace(/!?\[\[(?:[^\]|\n]{0,200}\|)?([^\]\n]{0,200})\]\]/g, '$1').replace(/\[([^\]\n]{0,200})\]\([^)\n]{0,300}\)/g, '$1').replace(/^#{1,6}[ \t]+/gm, '').replace(/(\*\*|__|~~|`)/g, '').replace(/(^|\s)[*_](\S[^*_\n]{0,200})[*_](?=[\s.,;:!?)]|$)/g, '$1$2').replace(/^[ \t]*[-*>][ \t]+/gm, '').replace(/\s+/g, ' ').trim(); /* every pattern is bounded or line-limited, so a huge or odd note cannot stall the page */
const excerptOf = (n, len) => { const d = P.search.docs.get(n.path), L = len || 140; return d ? plainText(d.text.slice(0, Math.max(1500, L * 12))).slice(0, L) : ''; };
/* Strength of a suggestion: how many places name it, plus how well the title stands out (the existing rank). Five steps, drawn with classes. */
function wgStrength(g) {
  const lvl = Math.max(1, Math.min(5, Math.round((g.items.length + Math.min(3, (g.score || 0) / 4)) / 2))), words = ['faint', 'light', 'fair', 'strong', 'very strong'];
  return h('span', { class: 'hub-wg-meter lv' + lvl, 'data-tip': 'Link strength: ' + words[lvl - 1] + ' (' + g.items.length + ' mention' + (g.items.length === 1 ? '' : 's') + ')', role: 'img', 'aria-label': 'Link strength ' + words[lvl - 1] }, h('i'), h('i'), h('i'), h('i'), h('i'));
}
function weaveCard(g, U) {
  const open = U.open[g.t.path], shown = open ? g.items : g.items.slice(0, 2), skipKeys = () => g.items.forEach((x) => U.skip.push(x.s.path + '>>' + x.t.path)), ex = excerptOf(g.t);
  return h('div', { class: 'hub-wvc' },
    h('div', { class: 'hd' }, h('div', { class: 'tt' }, h('a', { class: 'hub-wl ti', text: g.t.t, 'data-tip': ex || null, onclick: () => openNote(g.t) }), g.t.pc ? chip(g.t.pc, hueCat(g.t.pc)) : null, h('span', { class: 'hub-muted hub-small', text: 'named in ' + g.items.length + ' note' + (g.items.length === 1 ? '' : 's') }), wgStrength(g)),
      h('div', { class: 'acts' }, h('button', { class: 'hub-btn pri', text: 'Copy link', 'data-tip': 'Copies [[' + g.t.t + ']] to paste where it is mentioned', onclick: () => weaveCopy(g.t.t) }),
        g.items.length > 1 ? h('button', { class: 'hub-btn', text: 'Copy list', 'data-tip': 'Copies a bullet list of links to the ' + g.items.length + ' notes that mention it, to paste into ' + g.t.t + ' as a "Mentioned in" section', onclick: async () => { try { await navigator.clipboard.writeText('## Mentioned in\n' + g.items.map((x) => '- [[' + x.s.t + ']]').join('\n') + '\n'); P.learn('weave'); toast('Copied a list of ' + g.items.length + ' links'); } catch (e) { toast('Could not copy here'); } } }) : null,
        h('button', { class: 'hub-btn flat', text: 'Dismiss note', 'data-tip': 'Stop suggesting links for this note. Nothing is changed in it', onclick: () => { skipKeys(); P.weaveCache = null; P.saveUi(); P.refresh(); } }))),
    ex ? h('div', { class: 'hub-muted hub-small ex ell2', text: ex }) : null,
    h('div', { class: 'ms' }, shown.map((x) => h('div', { class: 'm' }, h('a', { class: 'hub-wl hub-small src', text: x.s.t, 'data-tip': 'Open the note at the highlighted words', onclick: () => weaveOpenAt(x) }), h('div', { class: 'qt' }, '…' + x.ctx[0], h('mark', { text: x.ctx[1] }), x.ctx[2] + '…'),
      h('span', { class: 'ma' }, h('button', { class: 'hub-btn flat', text: 'Open', 'data-tip': 'Open the note and select the words that could become a link', onclick: () => weaveOpenAt(x) }), h('button', { class: 'hub-btn flat', text: 'Skip', onclick: () => { U.skip.push(x.s.path + '>>' + x.t.path); P.weaveCache = null; P.saveUi(); P.refresh(); } }))))),
    g.items.length > 2 ? h('button', { class: 'hub-btn flat more', text: open ? 'Show fewer' : 'Show all ' + g.items.length, onclick: () => { U.open[g.t.path] = !open; P.saveUi(); P.refresh(); } }) : null);
}
function pageWeave(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui.weave;
  const sugs = weaveSuggestions(false), orph = weaveOrphans(), hubs = weaveHubs(), { inc } = incomingCounts(), ns = P.store.notes(), linked = ns.filter((n) => inc[n.path]).length, pct = linked / Math.max(1, ns.length), cc = copiedToday();
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Find the links your notes are asking for · you paste, Chartroom never edits' }), h('h1', { class: 'hub-title', text: 'Weave' })),
    h('div', { class: 'hub-actions' }, cc.n ? h('span', { class: 'hub-chip', 'data-hue': 'sage', 'data-tip': 'Links you copied from here today', text: cc.n + ' link' + (cc.n === 1 ? '' : 's') + ' copied today' }) : null, aiButton('links'), h('button', { class: 'hub-btn', 'data-tip': 'Look through your notes again', onclick: () => { weaveSuggestions(true); P.refresh(); } }, ico('refresh'), 'Rescan'))));
  const groups = weaveGroups(sugs, U), tile = (n, l, tab, tip, hue) => h('div', { class: 'hub-tile' + (U.tab === tab ? ' on' : ''), 'data-hue': hue, 'data-tip': tip, role: 'button', tabindex: '0', onclick: () => { U.tab = tab; P.saveUi(); P.refresh(); } }, h('b', { text: n }), h('span', { text: l }));
  p.append(h('div', { class: 'hub-tiles wv' }, h('div', { class: 'hub-tile ringt', 'data-hue': 'teal', 'data-tip': 'Share of your notes that something links to. ' + LINK_RULE }, h('span', { class: 'hub-rgw', 'data-hue': 'teal' }, progressRing(pct, 56), h('b', { class: 'pc', text: Math.round(pct * 100) + '%' })), h('span', { text: 'connected' })),
    tile(groups.reduce((a, g) => a + g.items.length, 0), 'unlinked mentions in ' + groups.length + ' notes', 'mentions', 'Places where a note names another note in plain text', 'sky'), tile(hubs.length, 'hubs you could create', 'hubs', 'Topics, categories and people that many notes share but that have no note of their own', 'butter'), tile(orph.length, 'notes with no links at all', 'orphans', 'Notes nothing links to and that link to nothing. ' + LINK_RULE, 'rose')));
  p.append(d1WeaveFilterBar());
  let body;
  if (U.tab === 'hubs') {
    const grid = h('div', { class: 'hub-wvo' });
    hubs.slice(0, U.limit * 2).forEach((x) => grid.append(h('div', { class: 'hub-wvc o' }, h('div', { class: 'tt' }, h('b', { class: 'ti', text: x.v }), chip(x.kind, hashHue(x.kind)), h('span', { class: 'hub-muted hub-small', text: x.notes.length + ' notes' })),
      h('div', { class: 'hub-muted hub-small ex ell2', text: x.notes.slice(0, 4).map((n) => n.t).join(' · ') }),
      h('div', { class: 'wvs' }, h('button', { class: 'hub-btn pri', text: 'Create a home note', 'data-tip': 'A home note (also called a hub note) collects everything that shares one value, like "' + x.v + '". This creates a NEW note named "' + x.v + '" that links to its ' + x.notes.length + ' notes. Existing notes are not changed.', onclick: () => createHubNote(x) }), h('button', { class: 'hub-btn', text: 'Search', onclick: () => openSearch((x.kind === 'topic' ? 'topic:' : x.kind === 'category' ? 'cat:' : x.kind === 'person' ? 'person:' : 'org:') + quoteVal(x.v) + ' ') })))));
    if (!hubs.length) grid.append(h('div', { class: 'hub-empty' }, ico('check'), 'Every topic and category with five or more notes already has a hub note.'));
    body = [h('div', { class: 'hub-muted hub-small hub-gap', text: 'A home note (also called a hub note) is a note that collects everything sharing one property value, for example every note about "Plateful" or "Tideline". It lists and links them in one place, so you have a single page to start from. Creating one makes a brand-new note and changes nothing else.' }), grid];
  } else if (U.tab === 'orphans') {
    const grid = h('div', { class: 'hub-wvo' });
    orph.slice(0, U.limit * 2).forEach((n) => {
      const rel2 = relatedTo(n, new Set()).slice(0, 3), ex = excerptOf(n, 130);
      grid.append(h('div', { class: 'hub-wvc o' }, h('div', { class: 'tt' }, h('a', { class: 'hub-wl ti', text: n.t, onclick: () => openNote(n) }), n.pc ? chip(n.pc, hueCat(n.pc)) : null), ex ? h('div', { class: 'hub-muted hub-small ex ell2', text: ex }) : null,
        rel2.length ? h('div', { class: 'wvs' }, h('span', { class: 'hub-faint hub-small', text: 'Could link to' }), rel2.map((r) => h('button', { class: 'hub-tgl', 'data-tip': r.why.join(' · ') + '. Copies [[' + r.n.t + ']]', text: r.n.t, onclick: () => weaveCopy(r.n.t) }))) : h('div', { class: 'hub-faint hub-small', text: 'Nothing obviously related yet. A topic or tag helps.' })));
    });
    if (!orph.length) grid.append(h('div', { class: 'hub-empty' }, ico('check'), 'Every note has at least one link in or out.'));
    body = [h('div', { class: 'hub-muted hub-small hub-gap', text: 'These notes are islands. Pick a suggestion to copy its link, then paste it into the note.' }), grid, orph.length > U.limit * 2 ? h('div', { class: 'hub-more' }, 'Showing ' + U.limit * 2 + ' of ' + orph.length, h('button', { class: 'hub-btn', text: 'Show more', onclick: () => { U.limit += 8; P.saveUi(); P.refresh(); } })) : null];
  } else {
    const cats = {}, srcs = {}; sugs.forEach((x) => { if (x.t.pc) cats[x.t.pc] = (cats[x.t.pc] || 0) + 1; const f = x.s.f || '(root)'; srcs[f] = (srcs[f] || 0) + 1; });
    const bar = h('div', { class: 'hub-tb' }, h('label', { class: 'hub-search' }, ico('search'), h('input', { placeholder: 'Find a note', value: U.q || '', 'aria-label': 'Find a note', onchange: (e) => { U.q = e.target.value; U.limit = 8; P.saveUi(); P.refresh(); } })),
      seg([{ v: 'best', l: 'Best first' }, { v: 'many', l: 'Most mentions' }, { v: 'new', l: 'Newest' }], U.sort, (v) => { U.sort = v; P.saveUi(); P.refresh(); }),
      Object.keys(cats).sort((a, b) => cats[b] - cats[a]).slice(0, 4).map((k) => h('button', { class: 'hub-tgl' + (U.cat === k ? ' on' : ''), 'data-tip': 'Only links to ' + k + ' notes', text: k + ' ' + cats[k], onclick: () => { U.cat = U.cat === k ? '' : k; U.limit = 8; P.saveUi(); P.refresh(); } })),
      Object.keys(srcs).sort((a, b) => srcs[b] - srcs[a]).slice(0, 3).map((k) => h('button', { class: 'hub-tgl' + (U.src === k ? ' on' : ''), 'data-tip': 'Only mentions found in the ' + k + ' folder', text: 'in ' + k + ' ' + srcs[k], onclick: () => { U.src = U.src === k ? '' : k; U.limit = 8; P.saveUi(); P.refresh(); } })));
    const list = h('div', { class: 'hub-wvl' }, groups.slice(0, U.limit).map((g) => weaveCard(g, U)));
    if (!groups.length) list.append(h('div', { class: 'hub-empty' }, ico('check'), sugs.length ? 'Nothing matches these filters.' : 'No unlinked mentions found. Titles under six letters are ignored.'));
    body = [h('div', { class: 'hub-muted hub-small hub-gap', text: 'A note names another note in plain text. Copy the link and paste it where it is mentioned, or skip. Most useful first.' }), bar, list, groups.length > U.limit ? h('div', { class: 'hub-more' }, 'Showing ' + U.limit + ' of ' + groups.length + ' notes', h('button', { class: 'hub-btn', text: 'Show 8 more', onclick: () => { U.limit += 8; P.saveUi(); P.refresh(); } })) : null];
  }
  p.append(h('div', { class: 'hub-weave', 'data-tour': 'weave' }, body));
  return p;
}
