/* ---------- Vault system: a visual reference page for how notes are written (prefix f1) ----------
   Reads the note "Vault System - Categories, Types and Topics" live, so every edit you make there shows here. If the note is missing, a short
   built-in version of the same ideas is shown through the same renderer. Learn teaches how to use Chartroom; this page teaches how to write notes. */
const F1_VS_FALLBACK = [
  'This is how notes are labelled so everything stays findable. Three properties describe a note.', '',
  '## The idea', '', 'Every value should be reusable across notes, so you can find things across categories.', '',
  '| Property | Question it answers | Values | How many per note |', '|---|---|---|---|',
  '| `categories` | What kind of note is this? | A closed list of 12 | One |', '| `type` | What specific form is it? | A closed list | Zero or more |', '| `topics` | What is it about? | Open, fine-grained | Any |', '',
  '1. **A value lives in one property only.**', '2. **Values are wikilinks**, written like `"[[Meetings]]"`.', '3. **Types are plural nouns** (`Meetings`, `Books`).', '4. **A type can belong to more than one category.**', '5. **Type is optional.**', '6. **Tags are not part of this system.**', '',
  '## Categories', '', '| Category | What it is | Example |', '|---|---|---|',
  '| **Thoughts** | What I think or feel | A realization, an opinion |', '| **Ideas** | A seed of something I might make or do | An app idea, a reel idea |', '| **Plans** | Things I intend to do | A to-do list, a wishlist |', '| **Journal** | Records of my days and feelings | A day entry, a letter |',
  '| **Events** | Things that happened or are scheduled | A meeting, a trip, a birthday |', '| **Media** | Things made to be read or watched | A book, a movie |', '| **Places** | Places I visit or link to | A restaurant, a city |', '| **Food** | Things I eat, drink or cook | A dish, a recipe |',
  '| **Knowledge** | What I am learning | A lesson, a clipping |', '| **Content** | Things I make for other people | A post, a story, a joke |', '| **Projects** | Things I am building | An app, a plugin |', '| **People** | People and organisations I link to | A friend, an author |', '',
  '## Types, by category', '', '| Category | Types |', '|---|---|', '| Thoughts | Evergreen, Lessons, Questions |', '| Ideas | Apps, Websites, Stories, Reels, Posts, Jokes, Trips |', '| Plans | Tasks, Wishlists |', '| Journal | Daily Notes, Letters, Recaps |', '| Events | Meetings, Interviews, Trips, Celebrations, Achievements, Visits |', '| Media | Books, Movies, Shows, Albums |', '| Places | Cities, Restaurants |', '| Food | Dishes, Drinks, Desserts, Recipes, Ingredients |', '| Knowledge | Learning, Documentation, Prompts, Clippings, Quotes, Evergreen |', '| Content | Posts, Stories, Reels, Jokes |', '| Projects | Apps, Websites, Plugins, Learning |', '| People | Creators, Companies, Characters |', '',
  '## Topics', '', 'Topics are the subject, as specific as you like. They are open. A topic never repeats a category or a type.', '',
  '## Which property does a new value go in?', '', '1. It is a different kind of note, with its own template? **Category.** This should be rare.', '2. It is a specific form of an existing kind? **Type.**', '3. It is a subject? **Topic.**', '',
  '## Where notes live', '', '| Folder | What goes there |', '|---|---|', '| **References** | Things that exist outside my world: books, movies, places |', '| **Clippings** | Things other people wrote that I saved |', '| **Root** | Anything I wrote |', '| **Work** | Notes for my job |'].join('\n');

/* ----- a small markdown reader: sections, tables, lists, code ----- */
function f1VsParse(text) {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/\r/g, ''), secs = [{ level: 0, title: '', lines: [] }]; let fence = false;
  body.split('\n').forEach((ln) => {
    if (/^```/.test(ln)) fence = !fence;
    const m = !fence && /^(#{1,4})\s+(.*\S)\s*$/.exec(ln);
    if (m) secs.push({ level: m[1].length, title: m[2].trim(), lines: [] }); else secs[secs.length - 1].lines.push(ln);
  });
  return secs;
}
const f1VsFind = (secs, name) => secs.find((s) => s.level > 0 && s.title.toLowerCase().indexOf(name.toLowerCase()) === 0);
function f1VsTable(lines) {
  const rows = lines.filter((l) => /^\s*\|/.test(l)).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  return rows.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))).slice(1);
}
const f1VsPlain = (s) => String(s || '').replace(/\*\*|`|(^|[^*])\*(?!\*)/g, '$1').replace(/\[\[([^\]|]+)(\|[^\]]*)?\]\]/g, '$1').trim();
/* Inline: `code`, **bold**, *italic*, [[link]]. Built with the DOM, never from HTML. */
function f1VsInline(s) {
  const out = [], rx = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g; let last = 0, m;
  while ((m = rx.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1] != null) out.push(h('code', { text: m[1] })); else if (m[2] != null) out.push(h('b', { text: m[2] })); else if (m[3] != null) out.push(h('em', { text: m[3] }));
    else { const nm = m[4]; out.push(h('a', { class: 'hub-wl', text: m[5] || nm, 'data-tip': 'Open this note', onclick: () => { const n = P.store.findNote(nm); if (n) openNote(n); else P.app.workspace.openLinkText(nm, '', false); } })); }
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
function f1VsMd(lines) {
  const el = h('div', { class: 'hub-f1-md' }); let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    if (/^```/.test(ln)) { const code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); i++; el.append(h('pre', { class: 'hub-f1-code' }, h('code', { text: code.join('\n') }))); continue; }
    if (/^\s*\|/.test(ln)) { const blk = []; while (i < lines.length && /^\s*\|/.test(lines[i])) blk.push(lines[i++]); const head = blk[0].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()), rows = f1VsTable(blk); el.append(h('table', { class: 'hub-f1-tbl' }, h('thead', null, h('tr', null, head.map((c) => h('th', null, f1VsInline(c))))), h('tbody', null, rows.map((r) => h('tr', null, r.map((c) => h('td', null, f1VsInline(c)))))))); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(ln)) { const ord = /^\s*\d+\./.test(ln), items = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '')); el.append(h(ord ? 'ol' : 'ul', null, items.map((t) => h('li', null, f1VsInline(t))))); continue; }
    if (/^>/.test(ln)) { const q = []; while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); el.append(h('blockquote', null, f1VsInline(q.join(' ')))); continue; }
    const para = []; while (i < lines.length && lines[i].trim() && !/^(```|\s*\||\s*([-*]|\d+\.)\s|>)/.test(lines[i])) para.push(lines[i++]);
    el.append(h('p', null, f1VsInline(para.join(' '))));
  }
  return el;
}
function f1VsSource() {
  const files = P.app.vault.getMarkdownFiles(), f = files.find((x) => x.basename === 'Vault System - Categories, Types and Topics') || files.find((x) => /^vault system/i.test(x.basename));
  if (!f) return { f: null, text: F1_VS_FALLBACK };
  const d = P.search.docs.get(f.path);
  return { f, text: d ? d.text : null };
}
/* ----- diagrams: restaurants, dishes and visits; a project and its notes (inline SVG, themed by hub-wr-* classes) ----- */
function wrNode(x, y, w, ht, title, sub, hue, extra) {
  return wrSvg('g', { class: 'nd', 'data-hue': hue }, wrSvg('rect', { x, y, width: w, height: ht, rx: 14 }), wrSvg('text', { x: x + 18, y: y + 30, class: 't1' }, activeDocument.createTextNode(title)), wrSvg('text', { x: x + 18, y: y + 50, class: 't2' }, activeDocument.createTextNode(sub)), extra || null);
}
function wrEdge(d, label, lx, ly, dashed) {
  return wrSvg('g', { class: 'ed' + (dashed ? ' dashed' : '') }, wrSvg('path', { d, fill: 'none', 'marker-end': 'url(#hub-wr-arr)' }), label ? wrSvg('text', { x: lx, y: ly, class: 'lb', 'text-anchor': 'middle' }, activeDocument.createTextNode(label)) : null);
}
function wrDefs() { return wrSvg('defs', null, wrSvg('marker', { id: 'hub-wr-arr', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' }, wrSvg('path', { d: 'M1,1 L9,5 L1,9 z', class: 'ah' }))); }
function f1Diagrams() {
  const line = wrSvg('g', { class: 'ln' }, wrSvg('rect', { x: 46, y: 134, width: 198, height: 46, rx: 9 }), wrSvg('text', { x: 58, y: 154, class: 'mono' }, activeDocument.createTextNode('- Hot Chocolate (rating:: 9)')), wrSvg('text', { x: 58, y: 171, class: 't3' }, activeDocument.createTextNode('a line inside the visit')));
  const rest = wrSvg('svg', { viewBox: '0 0 760 330', class: 'hub-wr-svg', role: 'img', 'aria-label': 'A visit points to a restaurant with place and to a dish with foods. The dish points to the restaurant with place.' }, wrDefs(),
    wrNode(30, 60, 230, 140, 'Visit', 'Events · Visits', 'teal', line), wrNode(500, 60, 230, 76, 'Restaurant', 'Places · Restaurants', 'sage'), wrNode(265, 232, 230, 76, 'Dish', 'Food · Dishes, a ratings table', 'rose'),
    wrEdge('M262,98 H498', 'place', 380, 88), wrEdge('M145,202 V270 H263', 'foods', 205, 262), wrEdge('M497,270 H615 V138', 'place', 556, 262),
    wrSvg('text', { x: 30, y: 36, class: 'cap' }, activeDocument.createTextNode('One visit, one restaurant, many dishes. Properties do the linking; nothing is copied.')));
  const kids = [['Documentation', 'Knowledge'], ['Feedback list', 'Plans · Tasks'], ['A meeting', 'Events · Meetings'], ['A decision', 'Journal']];
  const proj = wrSvg('svg', { viewBox: '0 0 760 250', class: 'hub-wr-svg', role: 'img', 'aria-label': 'One project note, with many notes of any category pointing back at it through the project property' }, wrDefs(),
    wrNode(265, 10, 230, 62, 'Plateful', 'Projects · Apps, the hub note', 'sage'),
    ...kids.map((k, i) => { const x = 8 + i * 194, cx = x + 82; return [wrEdge('M' + cx + ',160 V120 H380 V74', null, 0, 0), wrNode(x, 160, 164, 66, k[0], k[1], 'sky')]; }).flat(),
    wrSvg('text', { x: 392, y: 108, class: 'lb mono' }, activeDocument.createTextNode('each one carries  project: [[Plateful]]')));
  return [h('div', { class: 'hub-sub3', text: 'Restaurants, dishes and visits' }), rest, h('div', { class: 'hub-sub3', text: 'A project and its notes' }), proj];
}
/* ----- Properties Chartroom found: which of your property names play each role, how many notes carry it, and a way to change it (newcomer gap 6) -----
   Log roles are stored in P.ui.log.props (what Set up Log already uses); people roles in P.ui.people.props, read by peopleNames() in 34-people.js.
   Empty means detect from the notes. Nothing here is written to a note. */
const F1_ROLES = [
  { k: 'rating', who: 'log', label: 'Rating', use: 'Stats, Choose for me, Log' }, { k: 'cost', who: 'log', label: 'Cost', use: 'Stats, Choose for me, Log' },
  { k: 'place', who: 'log', label: 'Place', use: 'Stats, Log' }, { k: 'date', who: 'log', label: 'Date', use: 'Stats, Log, Calendar' },
  { k: 'cadence', who: 'people', label: 'Cadence', use: 'People, Routines (days between)' }, { k: 'last', who: 'people', label: 'Last', use: 'People, Routines (when you last did it)' },
  { k: 'birthday', who: 'people', label: 'Birthday', use: 'People' },
  { k: 'status', who: 'fixed', label: 'Status', use: 'Board, Library', note: 'Which values count as finished is set in Settings, Statuses.' },
  { k: 'project', who: 'fixed', label: 'Project', use: 'Notes about a project (Backlinks)', note: 'Read as it is; not changeable.' }
];
function f1RoleInfo(r) {
  if (r.who === 'log') { const cur = logRole(r.k), set = !!logData().props[r.k]; return { cur, set, names: ROLE_CANDS[r.k], n: emNotesWith([cur]) }; }
  if (r.who === 'people') { const set = String(peopleSet()[r.k] || '').trim(), names = PEOPLE_ROLES[r.k], hit = set || names.find((nm) => emNotesWith([nm]) > 0) || names[0]; return { cur: hit, set: !!set, names, n: set ? emNotesWith([set]) : emNotesWith(names) }; }
  return { cur: r.k, set: false, names: [r.k], n: emNotesWith([r.k]) };
}
function f1SetRole(r, v) {
  if (r.who === 'log') { const pr = logData().props; if (v) pr[r.k] = v; else delete pr[r.k]; PIDX = null; }
  else if (r.who === 'people') { const d = P.ui.people = P.ui.people || {}; if (!d.props || typeof d.props !== 'object' || Array.isArray(d.props)) d.props = {}; if (v) d.props[r.k] = v; else delete d.props[r.k]; pplTouch(); }
  P.saveUi(); P.refresh();
}
function f1PropsPanel() {
  const keys = logPropNames().map((o) => o.k).filter((k) => !LOG_JUNK.test(k)), body = h('div', { class: 'hub-em-props' });
  body.append(h('div', { class: 'hub-em-prow head' }, h('span', { text: 'Role' }), h('span', { text: 'Property picked' }), h('span', { text: 'Notes' }), h('span', { text: 'Change it' })));
  F1_ROLES.forEach((r) => {
    const i = f1RoleInfo(r), found = i.n > 0;
    const sel = r.who === 'fixed' ? null : h('select', { 'aria-label': 'Which property is the ' + r.label.toLowerCase(), 'data-tip': 'Choose which of your properties plays this role. "Detect" goes back to guessing from the names Chartroom looks for. Your notes are never changed.', onchange: () => f1SetRole(r, sel.value) },
      h('option', { value: '', text: 'Detect' + (i.set ? '' : ' (current)'), selected: i.set ? null : true }),
      keys.concat(i.set && keys.indexOf(i.cur) < 0 ? [i.cur] : []).map((k) => h('option', { value: k, text: k, selected: i.set && k.toLowerCase() === i.cur.toLowerCase() ? true : null })));
    body.append(h('div', { class: 'hub-em-prow', 'data-tip': r.use + (r.note ? '. ' + r.note : '') },
      h('span', null, h('b', { text: r.label }), h('div', { class: 'hub-muted hub-small', text: r.use })),
      found ? h('span', null, h('code', { text: i.cur }), i.set ? h('span', { class: 'hub-muted hub-small', text: ' (your choice)' }) : null) : h('span', { class: 'hub-em-miss', text: 'not found' + (r.who === 'fixed' ? '' : ': looks for ' + i.names.slice(0, 4).join(', ')) }),
      h('span', { text: String(i.n) }), sel || h('span', { class: 'hub-muted hub-small', text: 'fixed' })));
  });
  return section({ hue: 'teal', icon: 'sliders', title: 'Properties Chartroom found', count: F1_ROLES.filter((r) => f1RoleInfo(r).n > 0).length + ' of ' + F1_ROLES.length, body: [h('div', { class: 'hub-muted hub-small hub-gap', text: 'Pages find ratings, costs, dates and people by property name. This is what each role picked from your notes. If yours is called something else, choose it here. Saved in Chartroom\'s data; no note is edited.' }), body] });
}
function f1Hue(c) { return hueCat(c); }
function f1VsPage(B) {
  const src = f1VsSource(), fallback = !src.f, text = src.text == null ? F1_VS_FALLBACK : src.text, secs = f1VsParse(text), p = h('div', { class: 'hub-page hub-f1-vs hub-wr-guide' }), used = new Set();
  if (src.f && src.text == null) { (async () => { try { await P.search.ensure(); P.refresh(); } catch (e) { /* shows the built-in version meanwhile */ } })(); }
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: fallback ? 'Built-in summary' : 'Read live from your note, so edits show here' }), h('h1', { class: 'hub-title', text: 'Vault system' })),
    h('div', { class: 'hub-actions' }, src.f ? h('button', { class: 'hub-btn', 'data-tip': 'Open the note this page is made from. Change it there; this page follows', onclick: () => openFilePath(src.f.path, null) }, ico('book'), 'Open the note') : null)));
  p.append(h('div', { class: 'hub-wr-vhero' }, h('div', { class: 'tx' }, h('div', { class: 'hub-over', text: 'A field guide to the notes' }), h('h2', { text: 'Every note answers three questions.' }),
    h('p', { text: 'What kind of note is it, what form does it take, and what is it about? Answer those the same way every time and the whole vault stays findable. This page explains how notes are written here. To learn how to use Chartroom itself, open Learn.' })),
    h('div', { class: 'qs' }, [['categories', 'Kind', 'sky'], ['type', 'Form', 'butter'], ['topics', 'Subject', 'sage']].map(([k, q, hue]) => h('div', { class: 'q', 'data-hue': hue }, h('code', { text: k }), h('b', { text: q }))))));
  if (fallback) p.append(h('div', { class: 'hub-f1-banner' }, 'No note called "Vault System - Categories, Types and Topics" was found, so this is a short built-in summary. Write your own note with that title and this page shows it, section by section.'));
  const intro = secs[0].lines.join('\n').trim(); if (intro) p.append(h('div', { class: 'hub-f1-intro' }, f1VsMd(secs[0].lines)));
  const jump = h('div', { class: 'hub-f1-jump' }); p.append(jump);
  const add2 = (id, label, sec) => { sec.dataset.f1 = id; p.append(sec); jump.append(h('button', { class: 'hub-btn flat', text: label, onclick: () => sec.scrollIntoView({ behavior: 'smooth', block: 'start' }) })); };
  add2('found', 'Properties found', f1PropsPanel());
  /* the idea: three properties and the rules */
  const idea = f1VsFind(secs, 'The idea'); if (idea) {
    used.add(idea);
    const rows = f1VsTable(idea.lines), cards = rows.map((r, i) => h('div', { class: 'hub-f1-prop', 'data-hue': ['sky', 'butter', 'sage'][i % 3], 'data-tip': 'One of the three properties that describe every note' }, h('code', { text: f1VsPlain(r[0]) }), h('b', { text: f1VsPlain(r[1]) }), h('span', { class: 'hub-muted hub-small', text: 'Values: ' + f1VsPlain(r[2]) }), h('span', { class: 'hub-muted hub-small', text: 'Per note: ' + f1VsPlain(r[3]) })));
    const rest = idea.lines.filter((l) => !/^\s*\|/.test(l));
    add2('idea', 'The idea', section({ hue: 'sky', icon: 'layers', title: 'The idea', count: rows.length ? rows.length + ' properties' : null, body: [rows.length ? h('div', { class: 'hub-wr-idea' }, h('div', { class: 'hub-wr-fm', 'aria-label': 'A note, with its three properties' }, h('div', { class: 'bar' }, h('i'), h('i'), h('i'), h('span', { text: 'Visit to Casbah.md' })), h('div', { class: 'ln', 'data-hue': 'sky' }, h('code', { text: 'categories' }), h('span', { text: '[[Events]]' })), h('div', { class: 'ln', 'data-hue': 'butter' }, h('code', { text: 'type' }), h('span', { text: '[[Visits]]' })), h('div', { class: 'ln', 'data-hue': 'sage' }, h('code', { text: 'topics' }), h('span', { text: '[[Lebanese]], [[Dinner]]' }))), h('div', { class: 'hub-f1-props' }, cards)) : null, f1VsMd(rest)] }));
  }
  /* categories as cards with their types */
  const cat = f1VsFind(secs, 'Categories'), typ = f1VsFind(secs, 'Types, by category');
  if (cat) {
    used.add(cat); if (typ) used.add(typ);
    const tmap = {}; if (typ) f1VsTable(typ.lines).forEach((r) => { tmap[f1VsPlain(r[0])] = (r[1] || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => ({ name: f1VsPlain(x), reserved: /^\*[^*]+\*$/.test(x) })); });
    const rows = f1VsTable(cat.lines), many = {}; Object.keys(tmap).forEach((c) => tmap[c].forEach((t) => { (many[t.name] = many[t.name] || []).push(c); }));
    const cards = rows.map((r) => { const name = f1VsPlain(r[0]), ts = tmap[name] || []; return h('div', { class: 'hub-f1-cat', 'data-hue': f1Hue(name) }, h('h3', { text: name }), h('div', { class: 'hub-small', text: f1VsPlain(r[1]) }), r[2] ? h('div', { class: 'hub-muted hub-small', text: 'For example: ' + f1VsPlain(r[2]) }) : null,
      h('div', { class: 'hub-chips' }, ts.map((t) => h('span', { class: 'hub-chip' + (t.reserved ? ' hub-f1-res' : ''), 'data-hue': f1Hue(name), text: t.name + (many[t.name].length > 1 ? ' +' : ''), 'data-tip': (t.reserved ? 'Reserved: no notes of this type yet. ' : '') + (many[t.name].length > 1 ? 'Also a type in ' + many[t.name].filter((c) => c !== name).join(', ') + '.' : 'A type of ' + name + '.') })))); });
    add2('cats', 'Categories and types', section({ hue: 'rose', icon: 'board', title: 'Categories and types', count: rows.length + ' categories', body: [h('div', { class: 'hub-f1-cats' }, cards), h('div', { class: 'hub-muted hub-small hub-gap', text: 'A + after a type means it also belongs to another category. Faded types are reserved and not in use yet.' })] }));
  }
  /* topics and the decision */
  const top = f1VsFind(secs, 'Topics'), which = f1VsFind(secs, 'Which property');
  if (top || which) {
    [top, which].forEach((s) => s && used.add(s));
    const steps = which ? which.lines.filter((l) => /^\s*\d+\./.test(l)).map((l) => l.replace(/^\s*\d+\.\s*/, '')) : [];
    add2('topics', 'Topics and where a value goes', section({ hue: 'butter', icon: 'bulb', title: 'Topics, and which property a value goes in', body: [top ? f1VsMd(top.lines) : null, steps.length ? h('div', { class: 'hub-f1-steps' }, steps.map((t, i) => h('div', { class: 'hub-f1-step', 'data-tip': 'Ask these in order and stop at the first yes' }, h('i', { text: String(i + 1) }), h('div', null, f1VsInline(t))))) : null] }));
  }
  /* diagrams and examples */
  const ex = f1VsFind(secs, 'Worked examples'), how = f1VsFind(secs, 'Rating dishes'); [ex, how].forEach((s) => s && used.add(s));
  const exCards = ex ? (() => { const items = ex.lines.filter((l) => /^\s*([-*]|\d+\.)\s+/.test(l)).map((l) => l.replace(/^\s*([-*]|\d+\.)\s+/, '')); if (!items.length) return f1VsMd(ex.lines);
    return h('div', { class: 'hub-wr-exs' }, items.map((tx, i) => { const m = /^\*\*([^*]+)\*\*\s*(.*)$/.exec(tx) || /^(.+?[.:])\s+(.*)$/.exec(tx) || [0, tx, '']; return h('article', { class: 'hub-wr-ex', 'data-hue': HUE_LIST[i % 6] }, h('i', { text: String(i + 1) }), h('h4', { text: f1VsPlain(m[1]).replace(/[.:]$/, '') }), h('p', null, f1VsInline(m[2] || ''))); })); })() : null;
  add2('connect', 'How things connect', section({ hue: 'teal', icon: 'link', title: 'How things connect', body: [h('div', { class: 'hub-wr-dia' }, f1Diagrams()), exCards ? [h('div', { class: 'hub-sub3', text: 'Worked examples' }), exCards] : null] }));
  if (how) add2('dishes', 'Rating dishes in a visit', section({ hue: 'rose', icon: 'pen', title: how.title, body: f1VsMd(how.lines) }));
  /* properties */
  const oth = f1VsFind(secs, 'Other properties I use');
  if (oth) {
    used.add(oth); const at = secs.indexOf(oth), groups = []; for (let i = at + 1; i < secs.length && secs[i].level > oth.level; i++) { groups.push(secs[i]); used.add(secs[i]); }
    const q = h('input', { class: 'hub-askin', type: 'text', placeholder: 'Find a property: rating, date, project', 'aria-label': 'Find a property' }), wrap = h('div', { class: 'hub-f1-groups' });
    const draw = () => { wrap.empty(); const k = q.value.trim().toLowerCase();
      groups.forEach((g) => { const rows = f1VsTable(g.lines).filter((r) => !k || r.join(' ').toLowerCase().indexOf(k) >= 0); if (!rows.length) return;
        wrap.append(h('div', { class: 'hub-f1-group', 'data-hue': hashHue(g.title) }, h('h3', { text: g.title }), h('div', { class: 'hub-f1-plist' }, rows.map((r) => h('div', { class: 'hub-f1-pr' }, h('code', { text: f1VsPlain(r[0]) }), h('span', null, f1VsInline(r[1] || '')))))));
        if (g.title.toLowerCase() === 'life of the note') { const sr = f1VsTable(g.lines).find((r) => /status/.test(r[0])); const m = sr && /:\s*(.+)$/.exec(f1VsPlain(sr[1])); if (m && !k) wrap.append(h('div', { class: 'hub-f1-flow', 'data-tip': 'Statuses in the order a note moves through them' }, m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s, i, a) => [chip(s, HUE_LIST[i % 6]), i < a.length - 1 ? h('span', { class: 'ar', text: '→' }) : null]))); } });
      if (!wrap.children.length) wrap.append(h('div', { class: 'hub-muted', text: 'No property matches.' })); };
    q.addEventListener('input', draw); draw();
    add2('props', 'Properties', section({ hue: 'sage', icon: 'sliders', title: 'The other properties', count: groups.length + ' groups', body: [f1VsMd(oth.lines), q, wrap] }));
  }
  /* ratings */
  const rate = f1VsFind(secs, 'Rating system');
  if (rate) {
    used.add(rate); const items = rate.lines.map((l) => /^\s*[-*]\s+\*\*(\d+)\*\*\s*[—–-]\s*(.+)$/.exec(l)).filter(Boolean);
    add2('ratings', 'Ratings', section({ hue: 'butter', icon: 'flag', title: 'Rating scale', body: items.length ? h('div', { class: 'hub-f1-scale' }, items.map((m) => { const r = h('div', { class: 'hub-f1-sc', 'data-tip': 'A rating of ' + m[1] }, h('b', { text: m[1] }), h('i'), h('span', { text: m[2] })); r.querySelector('i').setCssProps({ '--v': Math.round((+m[1] / 10) * 100) + '%' }); return r; })) : f1VsMd(rate.lines) }));
  }
  /* folders */
  const fol = f1VsFind(secs, 'Where notes live');
  if (fol) { used.add(fol); const rows = f1VsTable(fol.lines), rest = fol.lines.filter((l) => !/^\s*\|/.test(l));
    add2('folders', 'Folders', section({ hue: 'stone', icon: 'inbox', title: 'Where notes live', body: [rows.length ? h('div', { class: 'hub-wr-folders' }, rows.map((r, i) => h('div', { class: 'hub-wr-fold', 'data-hue': HUE_LIST[(i + 2) % 6] }, h('div', { class: 'nm' }, ico('inbox'), h('code', { text: f1VsPlain(r[0]) })), h('p', null, f1VsInline(r[1] || '')), r[2] ? h('div', { class: 'hub-muted hub-small', text: 'e.g. ' + f1VsPlain(r[2]) }) : null))) : null, f1VsMd(rest)] })); }
  /* how it grows */
  const later = f1VsFind(secs, 'To do later');
  if (later) { used.add(later); add2('grows', 'How it grows', section({ hue: 'sky', icon: 'refresh', title: 'How the system grows', body: [h('div', { class: 'hub-small hub-muted', text: 'A new property is written in the note first. Reserved types start being used when their first note appears.' }), f1VsMd(later.lines)] })); }
  /* every other section of the note */
  const more = secs.filter((s) => s.level === 2 && !used.has(s) && f1VsMd(s.lines).children.length);
  if (more.length) add2('more', 'More', section({ hue: 'stone', icon: 'list', title: 'More from your note', count: more.length, body: more.map((s) => h('details', { class: 'hub-f1-more' }, h('summary', { text: s.title }), f1VsMd(s.lines))) }));
  return p;
}
(function f1AddVaultPage() {
  const at = PAGE_DEFS.findIndex((x) => x[0] === 'assistant');
  PAGE_DEFS.splice(at >= 0 ? at : PAGE_DEFS.length, 0, ['vaultsys', 'Vault system', 'book', 'sage', 'More']);
  PAGE_FN.vaultsys = f1VsPage;
  if (typeof PAGE_NOTES !== 'undefined') PAGE_NOTES.push(['Vault system', 'vaultsys']);
})();
TIPS.push({ sel: '.hub-nav a[data-page="vaultsys"]', tip: 'A visual reference for how notes are written here: categories, types, topics, properties and folders. Read live from your Vault System note.' },
  { sel: '.hub-f1-cat', tip: 'One category, with the types that belong to it' }, { sel: '.hub-f1-group', tip: 'A group of properties from your note' }, { sel: '.hub-f1-prop', tip: 'One of the three properties that describe every note' });
