/* ---------- assistant: the rulebook and the property dictionary (prefix c1) ----------
   The rulebook is your own note "Vault System - Categories, Types and Topics". Chartroom reads it live (and re-reads it when it changes);
   the built-in copy below is only a fallback.
   The property dictionary is computed from the real vault index at runtime and cached: for each property, how many notes use it, what
   its values look like, which categories and types use it, and what you wrote it means in the rulebook. It goes into the prompt of the
   property actions so the assistant recommends only properties you already use, in the way you already write them. */
const C1_BUILTIN = {
  cats: [['Thoughts', 'What I think or feel'], ['Ideas', 'A seed of something I might make or do'], ['Plans', 'Things I intend to do'], ['Journal', 'Records of my days and feelings'], ['Events', 'Things that happened or are scheduled'], ['Media', 'Things made to be read or watched'],
    ['Places', 'Places I visit or link to'], ['Food', 'Things I eat, drink or cook'], ['Knowledge', 'What I am learning or keeping to learn from'], ['Content', 'Things I make for other people'], ['Projects', 'Things I am building'], ['People', 'People and organisations I link to']],
  types: { Thoughts: ['Evergreen', 'Lessons', 'Questions'], Ideas: ['Apps', 'Websites', 'Stories', 'Reels', 'Posts', 'Jokes', 'Trips'], Plans: ['Tasks', 'Wishlists', '*Goals', '*Itineraries', '*Habits'], Journal: ['Daily Notes', 'Letters', 'Recaps', '*Decisions'],
    Events: ['Meetings', 'Interviews', 'Trips', 'Celebrations', 'Achievements', 'Visits'], Media: ['Books', 'Movies', 'Shows', 'Albums', '*Games', '*Podcasts'], Places: ['Cities', 'Restaurants', '*Venues'], Food: ['Dishes', 'Drinks', 'Desserts', 'Recipes', 'Ingredients'],
    Knowledge: ['Learning', 'Documentation', 'Prompts', 'Clippings', 'Quotes', 'Evergreen'], Content: ['Posts', 'Stories', 'Reels', 'Jokes'], Projects: ['Apps', 'Websites', 'Plugins', 'Learning'], People: ['Creators', 'Companies', 'Characters'] },
  rules: ['A value lives in one property only. If Lessons is a type it is not also a topic; if Food is a category it is not also a type.', 'Values are wikilinks, written like "[[Meetings]]".', 'categories: exactly one, from the closed list of 12.', 'type: zero or more, from the closed list for that category (plural nouns). A plain Thought or Journal entry may have none.',
    'topics: open and fine-grained (AI, Product Management, Obsidian). A topic never repeats a category or a type. Reuse an existing topic before inventing a new one.', 'Tags are not part of this system and are never changed.',
    'Which property does a new value go in? A different kind of note with its own template: category (rare). A specific form of an existing kind: type. A subject: topic.']
};
const C1_PROTECTED = ['tags', 'tag', 'cssclasses', 'cssclass', 'aliases', 'alias', 'position', 'created', 'modified', 'publish', 'permalink', 'excalidraw-plugin'];
const c1Prot = (k) => C1_PROTECTED.indexOf(String(k).toLowerCase()) >= 0;
let C1_BOOK = null;
const c1Cell = (s) => String(s || '').replace(/\*\*|`/g, '').trim();
function c1Tables(text) {
  /* every markdown table row as { head: nearest heading, cells } */
  const out = []; let head = '';
  text.split('\n').forEach((ln) => {
    const m = /^#{1,6}\s+(.*)$/.exec(ln); if (m) { head = m[1].trim(); return; }
    if (!/^\s*\|/.test(ln) || /^\s*\|[\s:|-]+\|\s*$/.test(ln)) return;
    out.push({ head, raw: ln, cells: ln.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim()) });
  });
  return out;
}
function c1ParseBook(text) {
  const rows = c1Tables(text), cats = [], types = {}, meanings = {};
  rows.forEach((r) => {
    if (r.head === 'Categories' && r.cells.length >= 2 && !/^category$/i.test(c1Cell(r.cells[0]))) cats.push({ name: c1Cell(r.cells[0]), desc: c1Cell(r.cells[1]), example: c1Cell(r.cells[2] || '') });
    else if (r.head === 'Types, by category' && r.cells.length >= 2 && !/^category$/i.test(c1Cell(r.cells[0]))) {
      const list = r.cells[1].replace(/^the type of what it would become:\s*/i, '').split(',').map((x) => x.trim()).filter(Boolean);
      types[c1Cell(r.cells[0])] = list.map((x) => ({ name: x.replace(/\*/g, '').trim(), reserved: /^\*[^*]+\*$/.test(x) }));
    } else if (/^`/.test(r.cells[0] || '') && r.cells.length >= 2 && r.head !== 'Chartroom assistant notes') {
      (r.cells[0].match(/`([^`]+)`/g) || []).forEach((k) => { meanings[k.replace(/`/g, '').toLowerCase()] = c1Cell(r.cells[1]); });
    }
  });
  /* the prose that explains the rules: everything outside tables in a few sections */
  const secs = text.split(/^## /m).slice(1), want = ['The idea', 'Types, by category', 'Topics', 'Which property does a new value go in?'];
  const prose = secs.filter((s) => want.indexOf(s.split('\n')[0].trim()) >= 0).map((s) => '## ' + s.split('\n').filter((l) => !/^\s*\|/.test(l)).join('\n').trim()).join('\n\n');
  return { cats, types, meanings, prose };
}
/* The name of the rulebook note Chartroom reads (the Rulebook note setting, or the default). The Vault system page and the assistant say it aloud. */
const C1_RULES_DEFAULT = 'Vault System - Categories, Types and Topics';
function c1RulesNoteName() { return String((P && P.settings && P.settings.c1RulesNote) || C1_RULES_DEFAULT).trim() || C1_RULES_DEFAULT; }
/* True when that note was found and parsed on the last load, false when the built-in copy is in use. */
function c1RulesNoteFound() { return !!(C1_BOOK && C1_BOOK.path && /^your note/.test(C1_BOOK.from || '')); }
/* Reads the rulebook note (cached by modification time). Always resolves; falls back to the built-in copy. */
async function c1LoadRulebook() {
  const name = c1RulesNoteName();
  const f = P.app.vault.getMarkdownFiles().find((x) => x.basename === name || x.path === name || x.path === name + '.md');
  const mt = f && f.stat ? f.stat.mtime : 0;
  if (C1_BOOK && C1_BOOK.path === (f ? f.path : '') && C1_BOOK.mt === mt) return C1_BOOK;
  let parsed = null;
  if (f) { try { parsed = c1ParseBook(await P.app.vault.cachedRead(f)); } catch (e) { parsed = null; } }
  const ok = parsed && parsed.cats.length >= 3 && Object.keys(parsed.types).length >= 3;
  const types = {}; if (ok) Object.assign(types, parsed.types); else Object.keys(C1_BUILTIN.types).forEach((c) => { types[c] = C1_BUILTIN.types[c].map((x) => ({ name: x.replace(/\*/g, ''), reserved: x[0] === '*' })); });
  C1_BOOK = { path: f ? f.path : '', mt, from: ok ? 'your note "' + f.basename + '"' : 'the built-in copy (your rulebook note was not found or could not be read)', cats: ok ? parsed.cats : C1_BUILTIN.cats.map((c) => ({ name: c[0], desc: c[1], example: '' })), types,
    meanings: parsed ? parsed.meanings : {}, prose: ok && parsed.prose ? parsed.prose : C1_BUILTIN.rules.map((r) => '- ' + r).join('\n') };
  return C1_BOOK;
}
const c1CatNames = () => (C1_BOOK || { cats: C1_BUILTIN.cats.map((c) => ({ name: c[0] })) }).cats.map((c) => c.name);
function c1TypeMap() { /* type name (lower) -> { name, cats: [] } */
  const types = C1_BOOK ? C1_BOOK.types : null, m = {};
  Object.keys(types || {}).forEach((c) => types[c].forEach((t) => { const k = t.name.toLowerCase(); (m[k] = m[k] || { name: t.name, cats: [], reserved: t.reserved }).cats.push(c); }));
  if (!types) Object.keys(C1_BUILTIN.types).forEach((c) => C1_BUILTIN.types[c].forEach((x) => { const n = x.replace(/\*/g, ''), k = n.toLowerCase(); (m[k] = m[k] || { name: n, cats: [] }).cats.push(c); }));
  return m;
}
function c1RulebookPrompt() {
  const B = C1_BOOK; if (!B) return '';
  return 'Source of these rules: ' + B.from + '.\n\nCategories (closed list, exactly one per note):\n' + B.cats.map((c) => '- ' + c.name + ': ' + c.desc + (c.example ? ' (e.g. ' + c.example + ')' : '')).join('\n') +
    '\n\nTypes allowed for each category (closed list; names ending in (reserved) are allowed but have no notes yet):\n' + Object.keys(B.types).map((c) => '- ' + c + ': ' + B.types[c].map((t) => t.name + (t.reserved ? ' (reserved)' : '')).join(', ')).join('\n') + '\n\nThe rules, in the user\'s words:\n' + B.prose;
}

/* ----- the property dictionary ----- */
let C1_DICT = null;
function c1ValKind(v) {
  if (typeof v === 'number') return 'number'; if (typeof v === 'boolean') return 'checkbox';
  const s = String(v == null ? '' : v); if (/^\[\[/.test(s) || /^"?\[\[/.test(s)) return 'link'; if (/^\d{4}-\d{2}-\d{2}/.test(s)) return 'date'; if (/^https?:\/\//.test(s)) return 'url'; return 'text';
}
function c1DictSig() { let mt = 0; const fs = P.app.vault.getMarkdownFiles(); fs.forEach((f) => { if (f.stat && f.stat.mtime > mt) mt = f.stat.mtime; }); return fs.length + ':' + mt + ':' + (C1_BOOK ? C1_BOOK.mt : 0); }
const c1Top = (m, k) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, k);
const c1Inc = (m, k, by) => m.set(k, (m.get(k) || 0) + (by || 1));
/* Built from the metadata cache (no file reads), cached until a note changes. Returns { props: [rec], total, sig }. */
function c1Dict(force) {
  const sig = c1DictSig(); if (C1_DICT && C1_DICT.sig === sig && !force) return C1_DICT;
  const S = P.settings, ex = (S.excludeFolders || []).concat([S.folder, 'Templates']).filter(Boolean).map((x) => x.replace(/\/$/, '') + '/'), recs = new Map(); let total = 0;
  const meanings = C1_BOOK ? C1_BOOK.meanings : {};
  for (const f of P.app.vault.getMarkdownFiles()) {
    if (!isWorkingNote(f.path) || ex.some((e) => f.path.indexOf(e) === 0)) continue;
    const fm = (P.app.metadataCache.getFileCache(f) || {}).frontmatter; total++;
    if (!fm) continue;
    const cats = toList(fm.categories), types = toList(fm.type);
    Object.keys(fm).forEach((k) => {
      if (c1Prot(k)) return; const raw = fm[k]; if (raw == null || raw === '' || (typeof raw === 'object' && !Array.isArray(raw))) return;
      let r = recs.get(k); if (!r) { r = { key: k, n: 0, kinds: new Map(), list: false, vals: new Map(), cats: new Map(), types: new Map(), ex: [], meaning: meanings[k.toLowerCase()] || '' }; recs.set(k, r); }
      r.n++; if (Array.isArray(raw)) r.list = true;
      (Array.isArray(raw) ? raw : [raw]).forEach((e) => { r.kinds.set(c1ValKind(e), (r.kinds.get(c1ValKind(e)) || 0) + 1); });
      toList(raw).forEach((v) => { if (r.vals.size < 600 || r.vals.has(v)) c1Inc(r.vals, v); });
      cats.slice(0, 1).forEach((c) => c1Inc(r.cats, c)); types.forEach((t) => c1Inc(r.types, t));
      if (r.ex.length < 3 && toList(raw)[0]) r.ex.push({ v: toList(raw).slice(0, 2).join(', '), t: f.basename });
    });
  }
  const props = Array.from(recs.values()).map((r) => {
    const kinds = c1Top(r.kinds, 5), main = kinds.length ? kinds[0][0] : 'text', linkShare = (r.kinds.get('link') || 0) / Math.max(1, Array.from(r.kinds.values()).reduce((a, b) => a + b, 0));
    return Object.assign(r, { style: linkShare > 0.6 ? 'link' : main, topVals: c1Top(r.vals, 8), distinct: r.vals.size, topCats: c1Top(r.cats, 4), topTypes: c1Top(r.types, 4), share: total ? r.n / total : 0 });
  }).sort((a, b) => b.n - a.n);
  C1_DICT = { sig, total, props, at: Date.now(), byKey: new Map(props.map((p) => [p.key.toLowerCase(), p])) };
  return C1_DICT;
}
const C1_STYLE_TXT = { link: 'wikilinks like [[Name]]', number: 'a number', checkbox: 'true or false', date: 'a date YYYY-MM-DD', url: 'a web address', text: 'plain text' };
function c1DictLine(p, full) {
  const cats = p.topCats.map(([c, n]) => c + ' ' + n).join(', '), vals = p.distinct <= 60 ? p.topVals.slice(0, full ? 8 : 6).map(([v, n]) => v + ' (' + n + ')').join(', ') : p.ex.map((e) => '"' + e.v + '" on ' + e.t).join('; ');
  return '- `' + p.key + '`' + (p.meaning ? ': ' + p.meaning : '') + '. ' + p.n + ' notes (' + Math.round(p.share * 100) + '%). Written as ' + C1_STYLE_TXT[p.style] + (p.list ? ', can hold several values' : ', one value') + '.' + (cats ? ' Used on: ' + cats + '.' : '') + (vals ? ' ' + (p.distinct <= 60 ? 'Values in use: ' : 'Examples: ') + vals + (p.distinct > 60 ? ' (' + p.distinct + ' different values)' : '') + '.' : '');
}
/* The block that goes into the prompt. max = characters. */
function c1DictPrompt(max) {
  const D = c1Dict(), keep = D.props.filter((p) => p.key !== 'categories' && p.key !== 'type' && p.key !== 'topics' && (p.n >= 2 || p.meaning));
  const out = []; let len = 0;
  for (const p of keep) { const ln = c1DictLine(p); if (len + ln.length > (max || 9000)) break; out.push(ln); len += ln.length + 1; }
  return 'Properties this vault already uses, with what each is for (from the user\'s rulebook), how often it appears, how its values are written, and which categories use it. Recommend only from this list. Never recommend tags.\n' + out.join('\n');
}
class C1DictModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); const D = c1Dict(true);
    add(el, [h('h2', { text: 'Properties the assistant knows' }), h('div', { class: 'hub-muted hub-small', text: 'Computed just now from ' + D.total + ' notes. This list, with the meanings from your rulebook note, goes into the prompt of the property actions. Tags are never included.' })]);
    const rows = h('div', { class: 'hub-c1-dict' });
    D.props.slice(0, 80).forEach((p) => rows.append(h('div', { class: 'hub-c1-drow' }, h('div', null, h('code', { text: p.key }), h('span', { class: 'hub-muted hub-small', text: '  ' + p.n + ' notes · ' + C1_STYLE_TXT[p.style] + (p.list ? ' · list' : '') })),
      h('div', { class: 'hub-small', text: p.meaning || 'No meaning written in your rulebook note yet.' }), h('div', { class: 'hub-muted hub-small', text: (p.topCats.length ? 'Used on ' + p.topCats.map(([c, n]) => c + ' ' + n).join(', ') + '. ' : '') + (p.distinct <= 60 ? 'Values: ' + p.topVals.slice(0, 6).map(([v, n]) => v + ' (' + n + ')').join(', ') : p.ex.map((e) => '"' + e.v + '"').join(', ')) }))));
    add(el, [rows, h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Close', onclick: () => this.close() }))]);
  }
  onClose() { this.contentEl.empty(); }
}
