/* ---------- Quotes: lines you saved, collected from your own notes ----------
   A quote is a callout in any note:
       > [!quote] Cal Newport
       > Clarity about what matters provides clarity about what does not.
   The Quotes tab in Garden reads every such callout and shows it as a card with the author and a link to the note it lives in. Nothing in your
   notes is edited. The capture shortcut "quote: text, author" appends a callout to ONE note Chartroom owns (setting Quotes note, created the
   first time you use it). P.ui.quotes = { who: author filter, made: [paths Chartroom created] } */
function initQuoteData() {
  const U = P.ui, q = U.quotes = Object.assign({ who: '', made: [] }, U.quotes);
  if (typeof q.who !== 'string') q.who = ''; if (!Array.isArray(q.made)) q.made = [];
}
/* The Quotes note Chartroom writes to. When the setting is left at its default and a note of yours already has that name, a different name is used so your note is never appended to. */
function quotesPath() {
  const raw = (P.settings.quotesPath || '').trim(), base = normalizePath((cleanFolder(raw) || 'Quotes.md').replace(/(?:\.md)?$/, '.md'));
  if (!raw || raw.toLowerCase() === 'quotes.md') { const f = P.store && P.store.fileAt(base); if (f && !quotesOwned(f)) return 'Chartroom quotes.md'; }
  return base;
}
const cleanAuthor = (s) => { const t = stripLink(String(s || '').replace(/\*\*|__/g, '').replace(/^[\s—–-]+|[\s—–-]+$/g, '').replace(/^["“']|["”']$/g, '')).trim(); return t; };
/* Inline fields on a quote, Dataview style: (topics:: focus, clarity) (source:: Deep Work) (mood:: calm). They may sit on the callout's first line or on a quote line. */
const QUOTE_FIELD_RX = /\s*\(\s*(topics?|source|mood)\s*::\s*([^)]*)\)/gi;
function quoteFields(str) {
  const f = { topics: [], src: '', mood: '' };
  const rest = String(str || '').replace(QUOTE_FIELD_RX, (m, k, v) => { k = k.toLowerCase(); const val = String(v || '').trim(); if (k.slice(0, 5) === 'topic') f.topics = f.topics.concat(val.split(',').map((x) => stripLink(x.trim())).filter(Boolean)); else if (k === 'source') f.src = stripLink(val); else f.mood = stripLink(val); return ''; });
  return { rest, f };
}
/* Every [!quote] callout in a text: the title is the author, the lines under it are the quote. line is where the title is, so one edit can find it again. */
function parseQuotes(text) {
  const out = [], L = String(text || '').split(/\r?\n/);
  for (let i = 0; i < L.length; i++) {
    const m = /^\s*>\s*\[!quote\][+-]?\s*(.*)$/i.exec(L[i]); if (!m) continue;
    const lines = []; let j = i + 1;
    while (j < L.length && /^\s*>/.test(L[j]) && !/^\s*>\s*\[!/.test(L[j])) { lines.push(L[j].replace(/^\s*>\s?/, '')); j++; }
    const a = quoteFields(m[1]), b = quoteFields(lines.join(' ')), t = b.rest.replace(/\s+/g, ' ').trim();
    if (t) out.push({ who: cleanAuthor(a.rest), text: t.replace(/^["“]|["”]$/g, ''), topics: a.f.topics.concat(b.f.topics), src: a.f.src || b.f.src, mood: a.f.mood || b.f.mood, line: i, kind: 'callout' });
    i = j - 1;
  }
  return out;
}
/* All quotes, newest note first: callouts in any note, plus notes of type Quotes (one quote per note, as the Quote template makes them).
   The Quotes note Chartroom owns is included, so the shortcut and the callouts end up in one place. */
function allQuotes() {
  const out = [], notes = P.store.notes().slice().sort((a, b) => (a.md < b.md ? 1 : a.md > b.md ? -1 : 0)), first = (n, k) => cleanAuthor(((n.x && n.x[k]) || [])[0] || '');
  notes.forEach((n) => {
    const d = P.search.docs.get(n.path); if (!d) return;
    const has = /\[!quote\]/i.test(d.text), isQ = n.ty.some((x) => typeNorm(x) === 'quote');
    if (has) parseQuotes(d.text).forEach((q) => out.push(Object.assign(q, { n })));
    else if (isQ && !isOwnFile(n.path)) {
      const body = quoteFields(d.text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').replace(/^#{1,6}\s.*$/gm, '').replace(/^>\s?/gm, '')).rest.replace(/\s+/g, ' ').trim();
      if (body) out.push({ who: first(n, 'attribution') || first(n, 'authors'), text: clip(body.replace(/^["“]|["”]$/g, ''), 600), topics: n.tp.slice(), src: first(n, 'source'), mood: first(n, 'mood'), kind: 'note', n });
    }
  });
  return out;
}

/* ----- the capture shortcut ----- */
/* "quote: text, author" (or "text — author"). The author is whatever follows the last comma or dash, when it is short. */
function parseQuoteLine(v) {
  const m = /^\s*quote\s*:\s*([\s\S]+?)\s*$/i.exec(String(v || '')); if (!m) return null;
  let body = m[1], author = '';
  const dash = /^([\s\S]+?)\s+[—–]\s+([^—–\n]{1,60})$/.exec(body), comma = body.lastIndexOf(',');
  if (dash) { body = dash[1]; author = dash[2]; } else if (comma > 0 && body.length - comma - 1 > 0 && body.length - comma - 1 <= 60 && !/[.!?]\s*$/.test(body.slice(comma + 1))) { author = body.slice(comma + 1); body = body.slice(0, comma); }
  body = body.replace(/\s*\n\s*/g, ' ').replace(/^["“]|["”]$/g, '').trim(); author = cleanAuthor(author);
  return body ? { text: body, who: author } : null;
}
const quoteBlock = (q) => '> [!quote]' + (q.who ? ' ' + q.who : '') + '\n> ' + q.text;
/* A note Chartroom created for quotes is its own. One you pointed the setting at is yours, so Read-only mode protects it. */
function quotesOwned(f) {
  if (P.ui.quotes.made.indexOf(f.path) >= 0) return true;
  const c = P.app.metadataCache.getFileCache(f); return !!(c && c.frontmatter && String(c.frontmatter.chartroom || '').toLowerCase() === 'quotes');
}
async function captureQuote(q) {
  return guarded('quote:' + q.text.slice(0, 40), async () => {
    const path = quotesPath(), U = P.ui.quotes, block = quoteBlock(q);
    let f = P.store.fileAt(path), made = false;
    if (f && !quotesOwned(f)) guardWrite({ t: f.basename, path: f.path, tg: [] }); /* read-only mode: an existing note of yours is not appended to */
    if (!f) { f = await P.store.ensureFile(path, '---\ntags:\n  - quotes\nchartroom: quotes\n---\n# Quotes\n\nLines I saved. Add more with quote: text, author in Capture, or write a [!quote] callout in any note.\n'); made = true; U.made.push(f.path); }
    await P.app.vault.process(f, (d) => d.replace(/\s*$/, '\n') + '\n' + block + '\n');
    const undoLog = logCapture({ kind: 'quote', text: clip(q.text, 80) + (q.who ? ' — ' + q.who : ''), path: f.path }); P.saveUi(); P.learn('capture'); P.refresh();
    const undo = async () => {
      const g = P.store.fileAt(path); if (!g) return;
      if (made) { await P.app.vault.trash(g, true); P.store.invalidate(); U.made = U.made.filter((x) => x !== path); }
      else { if (!quotesOwned(g)) guardWrite({ t: g.basename, path: g.path, tg: [] }); await P.app.vault.process(g, (d) => { const i = d.lastIndexOf('\n' + block + '\n'); return i < 0 ? d : d.slice(0, i) + d.slice(i + block.length + 1); }); }
      undoLog(); P.saveUi(); P.refresh();
    };
    toast('Saved the quote' + (q.who ? ' by ' + q.who : '') + (made ? ' in a new note, ' + f.basename : ' to ' + f.basename), undo, { label: 'Open', run: () => openFilePath(f.path, null) });
    return { kind: 'quote', file: f, path: f.path, undo };
  });
}

/* ----- the Quotes tab ----- */
const QUOTE_WAYS = [
  ['Inside any note', 'best', 'Write it as a callout while you read. No separate note.', '> [!quote] Cal Newport\n> Clarity about what matters provides\n> clarity about what does not.'],
  ['From capture', null, 'Type quote: text, author in any capture box. It is appended to one Quotes note that Chartroom owns.', 'quote: Clarity about what matters provides clarity about what does not, Cal Newport'],
  ['From a clipping', null, 'A highlight in a clipped article is picked up too, as long as it is a [!quote] callout.', '']
];
/* A plain card that can be folded: the arrow in its header toggles it. */
function foldable(sec, closed) {
  const ctl = sec.querySelector('.hd .ctl'); if (!ctl) return sec;
  const t = sec.querySelector('.hd h2') ? sec.querySelector('.hd h2').textContent : 'this card';
  const b = h('button', { class: 'hub-btn flat hub-collapse', 'aria-label': 'Collapse or expand ' + t, 'aria-expanded': String(!closed), 'data-tip': 'Open or fold this card', onclick: () => { const now = !sec.classList.contains('closed'); sec.classList.toggle('closed', now); b.setAttribute('aria-expanded', String(!now)); } }, ico('down'));
  ctl.append(b); sec.classList.toggle('closed', !!closed); return sec;
}
function pageQuotes(B) {
  const all = allQuotes(), Q = P.ui.quotes, who = [...new Set(all.map((x) => x.who || ''))], counts = {}; all.forEach((x) => { counts[x.who || ''] = (counts[x.who || ''] || 0) + 1; });
  const order = who.sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1)), shown = order.slice(0, 10), rest = order.slice(10), NONE = '__none'; /* NONE stands for quotes with no author, so that "" can mean All */
  if (Q.who && order.indexOf(Q.who === NONE ? '' : Q.who) < 0) Q.who = '';
  const list = d1QuoteFilter(all.filter((x) => !Q.who || (Q.who === NONE ? !x.who : x.who === Q.who))), p = h('div', { class: 'hub-page hub-quotespage' });
  const setWho = (v) => { Q.who = v; P.saveUi(); P.refresh(); };
  const ctrl = h('div', { class: 'hub-lenses hub-qfilter', role: 'group', 'aria-label': 'Filter by author' });
  ctrl.append(h('button', { class: 'hub-lens' + (!Q.who ? ' on' : ''), 'data-tip': 'Every quote from every note', onclick: () => setWho('') }, 'All', h('em', { text: all.length })));
  shown.forEach((w) => ctrl.append(h('button', { class: 'hub-lens' + (Q.who === (w || NONE) ? ' on' : ''), 'data-tip': 'Only quotes by ' + (w || 'an unnamed author'), onclick: () => setWho(w || NONE) }, w || 'No author', h('em', { text: counts[w] }))));
  if (rest.length) { const sel = h('select', { 'aria-label': 'More authors', 'data-tip': 'The rest of the authors', onchange: () => { if (sel.value) setWho(sel.value); } }, h('option', { value: '', text: 'More authors…' }), rest.map((w) => h('option', { value: w || '__none', text: (w || 'No author') + ' (' + counts[w] + ')' }))); ctrl.append(sel); }
  const grid = h('div', { class: 'hub-qgrid' });
  list.slice(0, 60).forEach((x) => grid.append(d1QuoteCard(x)));
  if (!list.length) grid.append(h('div', { class: 'hub-dempty' }, h('div', { class: 'hub-muted', text: all.length ? 'No quotes match. Clear the author, topic or search to see more.' : 'No quotes yet. Write one as a [!quote] callout in any note, or capture one with quote: text, author. They all appear here.' })));
  const ways = h('div', { class: 'hub-qways' });
  QUOTE_WAYS.forEach(([t, tag, sub, ex], i) => ways.append(h('div', { class: 'hub-qway' }, h('b', { class: 'no', text: String(i + 1) }), h('div', { class: 'tx' }, h('b', { text: t }), tag ? ' ' : null, tag ? h('span', { class: 'hub-chip', 'data-hue': 'sage', 'data-tip': 'The way that keeps the quote next to what you were reading', text: tag }) : null, h('div', { class: 'hub-muted hub-small', text: sub }), ex ? h('div', { class: 'hub-fmprev hub-qex', 'data-tip': 'An example you can copy' }, ex.split('\n').map((l) => h('div', { class: 'ln', text: l }))) : null))));
  const waysSec = section({ hue: 'butter', icon: 'quote', title: 'Three ways to log a quote', body: ways, tour: 'qways' });
  p.append(ctrl, d1QuoteBar(all), grid, h('div', { class: 'hub-grid hub-qpanels' }, h('div', { class: 'w6' }, waysSec),
    h('div', { class: 'w6' }, section({ hue: 'stone', icon: 'eye', title: 'Why not one note per quote?', body: [h('div', { class: 'hub-muted', text: 'A quote only matters next to what you were reading or thinking. In the note it keeps that context and a link back. This page collects them, so you get both without the extra work.' }), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Chartroom only reads your notes here. Captured quotes go into ' + quotesPath() + ', the one note it owns for this.' })] }))));
  p.querySelectorAll('.hub-qpanels .hub-sec').forEach((x) => foldable(x, all.length > 0)); /* the how-to panels fold away once there are quotes; the arrow opens them again */
  if (list.length > 60) p.append(h('div', { class: 'hub-muted hub-small', text: 'Showing 60 of ' + list.length + '. Pick an author to narrow it.' }));
  return p;
}
