/* ---------- Ratings: overall rating, inline dish ratings from visit notes ----------
   Two things, both computed by Chartroom and never written to a note:

   1. Overall rating. When a note has BOTH taste_rating and value_rating, overall = the mean of the two. A restaurant (or any note that
      other notes point to with `place`) gets the mean of the overall values of the notes that point at it, again only from notes with both.
      Shown as a derived property "Overall rating (derived)", so it can be sorted, filtered, grouped and used as a column like any property.
   2. Inline ratings. Lines in visit notes such as   - **Flat white** (rating:: 6) (price:: 4.5)   and   - [[Hot Chocolate]] (rating:: 9)
      are read straight from the note text, without Dataview. A line matches a dish page when it links the page, or when the line's dish
      name contains the page name (same rule as Templates/Dataview/dish-ratings/view.js). An empty rating:: is skipped. Shown as a derived
      property "Rating from visits (derived)" plus sections on the node page. The user's own notes show the same data through Dataview;
      sections here carry a small muted "from inline ratings" hint.

   Derived values live in n.x under keys ending "(derived)"; setGeneric refuses to write those keys. */
const G1_OVERALL = 'Overall rating (derived)', G1_VISITS = 'Rating from visits (derived)';
const g1IsDerivedKey = (k) => /\(derived\)$/.test(String(k || ''));
const g1Round = (v) => String(Math.round(v * 10) / 10);
const g1Mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const g1Key = (n, k) => { const lk = k.toLowerCase(), hit = Object.keys(n.x || {}).find((x) => x.toLowerCase() === lk); return hit ? numOf((n.x[hit] || [])[0]) : NaN; };
/* A note feeds the dish ratings when it is typed Visits, or when it has rated lines of its own, whatever its type: a meeting, a trip or a birthday where you ate counts too. */
const g1IsVisit = (n) => (n.ty || []).some((t) => typeNorm(t) === 'visit') || g1Rows(n).length > 0;
const g1Place = (n) => { const k = Object.keys(n.x || {}).find((x) => x.toLowerCase() === 'place'); return k ? (n.x[k][0] || '') : ''; }; /* the place property, read without the Log role lookup (which needs the note index to exist) */
const g1Lower = (s) => String(s || '').toLowerCase().trim();

/* Both taste and value present and numeric, else null. */
function g1Overall(n) {
  const t = g1Key(n, 'taste_rating'), v = g1Key(n, 'value_rating');
  return isFinite(t) && isFinite(v) && t >= 0 && t <= 10 && v >= 0 && v <= 10 ? (t + v) / 2 : null;
}

/* ----- reading the inline lines of one visit note ----- */
const G1_CACHE = new Map();
const g1DishName = (s) => String(s).replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/\*\*|__/g, '').replace(/\s*[([]?\s*[\w?-]+::.*$/, '').trim();
function g1ParseText(text) {
  const rows = [];
  let fence = false;
  String(text || '').split(/\r?\n/).forEach((ln) => {
    if (/^\s*(```|~~~)/.test(ln)) { fence = !fence; return; }
    if (fence) return; /* an example inside a code block is not a rating (Dataview skips it too) */
    const m = /^\s*[-*+]\s+(?:\[.\]\s+)?(.*)$/.exec(ln); if (!m) return;
    const body = m[1], f = {}; let fm; const rx = /[([]\s*([A-Za-z][\w?-]*)\s*::\s*([^)\]]*)[)\]]/g;
    while ((fm = rx.exec(body))) f[fm[1].toLowerCase()] = fm[2].trim();
    const raw = f.rating !== undefined ? f.rating : f.ratings; if (raw === undefined || raw === '') return; /* an empty rating:: is skipped */
    const r = numOf(raw); if (!isFinite(r) || r < 0 || r > 10) return;
    const links = []; let lm; const lx = /\[\[([^\]|#]+)/g; while ((lm = lx.exec(body))) { const t = g1Lower(lm[1]); links.push(t); const b = t.replace(/^.*\//, ''); if (b !== t) links.push(b); }
    const p = numOf(f.price);
    rows.push({ dish: g1DishName(body), rating: r, price: isFinite(p) ? p : null, links, line: ln });
  });
  return rows;
}
function g1Rows(n) {
  const doc = P.search && P.search.docs ? P.search.docs.get(n.path) : null, text = doc ? doc.text : '', c = G1_CACHE.get(n.path);
  if (c && c.text === text) return c.rows;
  const rows = g1ParseText(text).map((r) => Object.assign(r, { visit: n })); G1_CACHE.set(n.path, { text, rows }); return rows;
}
const g1Visits = () => P.store.notes().filter(g1IsVisit);
/* All rated lines in all visits. */
const g1AllRows = () => g1Visits().reduce((a, v) => a.concat(g1Rows(v)), []);
const g1PlaceOf = (v) => g1Lower(g1Place(v));
const g1SameName = (name, n) => { const s = g1Lower(name); return !!s && (s === g1Lower(n.t) || s.replace(/^.*\//, '') === g1Lower(n.t) || s === g1Lower(n.path.replace(/\.md$/, ''))); };

/* Does this visit line belong to this dish page? It links the page, or its dish name contains the page name (3+ letters). */
function g1Matches(row, n) {
  if (g1IsVisit(n)) return false;
  const nm = g1Lower(n.t), full = g1Lower(n.path.replace(/\.md$/, ''));
  if (row.links.some((t) => t === nm || t === full)) return true;
  return nm.length > 2 && g1Lower(row.dish).indexOf(nm) >= 0;
}
const g1DishRows = (n) => (g1IsVisit(n) ? [] : g1AllRows().filter((r) => g1Matches(r, n)));
const g1PlaceRows = (n) => g1Visits().filter((v) => g1SameName(g1Place(v), n)).reduce((a, v) => a.concat(g1Rows(v)), []);

/* ----- derived values, injected into n.x when the note index is built ----- */
let G1_RETRY = false;
function g1Derive(notes) {
  const docsReady = !!(P.search && P.search.docs && P.search.docs.size);
  if (!docsReady && !G1_RETRY) { G1_RETRY = true; window.setTimeout(() => { G1_RETRY = false; if (P.search && P.search.docs && P.search.docs.size && P.store) { P.store.invalidate(); P.refresh(); } }, 2500); }
  const byPlace = new Map(); /* lower place name -> overall values of the notes that point at it */
  notes.forEach((n) => { const o = g1Overall(n), pl = g1Place(n); if (o != null && pl) { const k = g1Lower(pl).replace(/^.*\//, ''); if (!byPlace.has(k)) byPlace.set(k, []); byPlace.get(k).push(o); } });
  const rows = docsReady ? g1AllRows() : [];
  notes.forEach((n) => {
    n.x = n.x || {};
    let o = g1Overall(n); if (o == null) { const l = byPlace.get(g1Lower(n.t)); if (l && l.length) o = g1Mean(l); }
    if (o != null) n.x[G1_OVERALL] = [g1Round(o)];
    if (!rows.length || g1IsVisit(n)) return;
    const mine = rows.filter((r) => g1Matches(r, n) || g1SameName(g1Place(r.visit), n)).map((r) => r.rating);
    if (mine.length) n.x[G1_VISITS] = [g1Round(g1Mean(mine))];
  });
}
/* The note's own rating if it has one, else its overall, else its inline average. For Choose for me; the plain noteRating stays as it was. */
function g1RatingFor(n) {
  const r = noteRating(n); if (r != null) return r;
  const o = g1Overall(n); if (o != null) return o;
  const v = n.x && n.x[G1_VISITS] ? numOf(n.x[G1_VISITS][0]) : NaN; return isFinite(v) ? v : null;
}
const g1Derived = (n) => { const o = n.x && n.x[G1_OVERALL] ? numOf(n.x[G1_OVERALL][0]) : NaN, v = n.x && n.x[G1_VISITS] ? numOf(n.x[G1_VISITS][0]) : NaN; return { overall: isFinite(o) ? o : null, visits: isFinite(v) ? v : null }; };

/* ----- small pieces of UI ----- */
const G1_HINT = 'Read directly from the lines in your visit notes, such as - [[Dish]] (rating:: 8). The same lines also show up through Dataview inside your own notes. Chartroom never writes this.';
const g1Src = () => h('span', { class: 'hub-g1-src', 'data-tip': G1_HINT, text: 'from inline ratings' });
const g1OverallTip = 'Overall is the mean of taste_rating and value_rating. It appears only when the note has both. On a restaurant it is the mean over the notes that point to it with place. Computed by Chartroom, never saved in the note.';
/* A rating as a ring that fills to value/10, with the number in the middle. */
function g1Ring(v, hue, tip) { return v8pPip(v, { lg: true, cls: 'hub-g1-ring', tip: tip || 'Rated ' + g1Round(v) + ' out of 10' }); } /* v8 P: same pip as the cards, larger */
function g1OverallChip(n) {
  const d = g1Derived(n).overall; if (d == null) return null;
  return v8pPip(d, { tip: 'Overall ' + g1Round(d) + ' out of 10. ' + g1OverallTip }); /* a card or row: the normal size */
}
function g1HeaderChips(n) {
  const d = g1Derived(n), box = h('div', { class: 'hub-chips hub-g1-hd' });
  if (d.overall != null) box.append(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': g1OverallTip, text: 'Overall ' + g1Round(d.overall) + '/10' }));
  if (d.visits != null) box.append(h('span', { class: 'hub-chip', 'data-hue': 'rose', 'data-tip': 'Average of the inline ratings in visit notes. ' + G1_HINT, text: 'Visits avg ' + g1Round(d.visits) + '/10' }));
  return box.children.length ? box : null;
}
/* Extra rows for the node page's property panel. */
function g1PropRows(n) {
  const d = g1Derived(n), out = [], row = (k, v, tip) => h('div', { class: 'hub-nkv' }, h('span', { class: 'k', text: k, 'data-tip': tip }), h('div', { class: 'v' }, h('span', { class: 'hub-nrate' }, g1Ring(v, kindOf(n).hue, tip), h('span', { class: 'hub-muted hub-small', text: ' derived' }))));
  if (d.overall != null) out.push(row('Overall rating', d.overall, g1OverallTip));
  if (d.visits != null) out.push(row('Rating from visits', d.visits, G1_HINT));
  return out;
}
const g1Fmt = (v) => (v == null ? '–' : g1Round(v));
const g1DateOf = (r) => noteDay(r.visit).slice(0, 10);
const g1NoteByTitle = (t) => { const k = g1Lower(t); return P.store.notes().find((m) => g1Lower(m.t) === k && !g1IsVisit(m)) || null; };
const g1Link = (n, text) => h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text, 'data-tip': 'Open this note\'s page', onclick: (e) => openNode(n, e.currentTarget), onkeydown: (e) => { if (e.key === 'Enter') openNode(n, e.currentTarget); } });
function g1Summary(rows) {
  const best = rows.reduce((a, r) => (!a || r.rating > a.rating ? r : a), null), last = rows.slice().sort((a, b) => (g1DateOf(a) < g1DateOf(b) ? 1 : -1))[0];
  return h('div', { class: 'hub-chips hub-g1-sum' },
    h('span', { class: 'hub-chip', 'data-hue': 'sage', 'data-tip': 'Mean of every rated line', text: 'Average ' + g1Fmt(g1Mean(rows.map((r) => r.rating))) }),
    h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Highest rating on any visit', text: 'Best ' + g1Fmt(best && best.rating) }),
    h('span', { class: 'hub-chip', 'data-hue': 'sky', 'data-tip': 'The rating from the most recent visit', text: 'Latest ' + g1Fmt(last && last.rating) + (last ? ' · ' + g1DateOf(last) : '') }),
    h('span', { class: 'hub-chip', 'data-hue': 'stone', text: rows.length + (rows.length === 1 ? ' rating' : ' ratings') }));
}
const g1Th = (t, tip) => h('th', { text: t, 'data-tip': tip || null });

/* ----- the node page sections ----- */
function g1VisitSection(n) {
  const rows = g1Rows(n), foods = (n.x && n.x.foods) || [];
  const body = h('div', { class: 'hub-g1-body' });
  if (!rows.length) body.append(h('div', { class: 'hub-muted hub-small', text: 'No rated lines yet. Write one in the note, such as - [[Hot Chocolate]] (rating:: 9) (price:: 350), or use Add a rating line.' }));
  else {
    const tb = h('tbody');
    rows.forEach((r) => { const m = r.links.length ? g1NoteByTitle(r.links[0]) : g1NoteByTitle(r.dish); tb.append(h('tr', null, h('td', null, m ? g1Link(m, r.dish || m.t) : r.dish || '–'), h('td', null, scoreEl(r.rating, 'rose')), h('td', { class: 'hub-muted', text: r.price == null ? '–' : fmtNum(r.price) }))); });
    body.append(h('div', { class: 'hub-tblwrap' }, h('table', { class: 'hub-tbl hub-g1-tbl' }, h('thead', null, h('tr', null, g1Th('Dish'), g1Th('Rating', 'Your rating of this dish on this visit'), g1Th('Price', 'The price written on the line'))), tb)), g1Summary(rows));
  }
  body.append(h('div', { class: 'hub-g1-src-row' }, g1Src()));
  return section({ hue: 'rose', icon: 'fork', title: 'Rated dishes', count: rows.length || null, ctl: h('button', { class: 'hub-btn', 'data-tip': 'Make a correctly formatted rating line. You can copy it, or add it to this visit with one click (Undo is offered).', onclick: () => new G1LineModal(P.app, n, foods).open() }, ico('pen'), 'Add a rating line'), body });
}
function g1DishSection(n, rows) {
  const sorted = rows.slice().sort((a, b) => (g1DateOf(a) < g1DateOf(b) ? 1 : -1)), tb = h('tbody');
  sorted.forEach((r) => tb.append(h('tr', null, h('td', null, g1Link(r.visit, g1DateOf(r))), h('td', { text: g1Place(r.visit) || '–' }), h('td', null, scoreEl(r.rating, 'rose')), h('td', { class: 'hub-muted', text: r.price == null ? '–' : fmtNum(r.price) }))));
  const body = h('div', { class: 'hub-g1-body' }, h('div', { class: 'hub-tblwrap' }, h('table', { class: 'hub-tbl hub-g1-tbl' }, h('thead', null, h('tr', null, g1Th('Date', 'The visit. Click to open it'), g1Th('Place'), g1Th('Rating'), g1Th('Price'))), tb)), g1Summary(rows), h('div', { class: 'hub-g1-src-row' }, g1Src()));
  return section({ hue: 'rose', icon: 'fork', title: 'Ratings', count: rows.length + (rows.length === 1 ? ' visit' : ' visits'), body });
}
/* Dishes of one restaurant, ranked by average. Each dish is one name, lower-cased. */
function g1Ranking(rows) {
  const m = new Map();
  rows.forEach((r) => { const k = g1Lower(r.dish) || '(unnamed)'; if (!m.has(k)) m.set(k, { name: r.dish || '(unnamed)', list: [] }); m.get(k).list.push(r); });
  return Array.from(m.values()).map((d) => ({ name: d.name, n: d.list.length, avg: g1Mean(d.list.map((r) => r.rating)), best: Math.max(...d.list.map((r) => r.rating)), list: d.list })).sort((a, b) => b.avg - a.avg || b.n - a.n || (a.name < b.name ? -1 : 1));
}
function g1RankTable(rank, withPlace) {
  const tb = h('tbody');
  rank.forEach((d) => { const m = g1NoteByTitle(d.name);
    tb.append(h('tr', null, h('td', null, m ? g1Link(m, d.name) : d.name), h('td', null, scoreEl(Math.round(d.avg * 10) / 10, 'rose')), h('td', { class: 'hub-muted', text: d.n + (d.n === 1 ? ' time' : ' times') }), h('td', { class: 'hub-muted', text: g1Fmt(d.best) }),
      withPlace ? h('td', { class: 'hub-muted', text: Array.from(new Set(d.list.map((r) => g1Place(r.visit)).filter(Boolean))).join(', ') || '–' }) : null)); });
  return h('div', { class: 'hub-tblwrap' }, h('table', { class: 'hub-tbl hub-g1-tbl' }, h('thead', null, h('tr', null, g1Th('Dish'), g1Th('Average', 'Mean of its ratings across visits'), g1Th('Rated', 'How many visits rated it'), g1Th('Best'), withPlace ? g1Th('Place') : null)), tb));
}
function g1PlaceSection(n, rows) {
  return section({ hue: 'rose', icon: 'fork', title: 'Rated dishes', count: rows.length + (rows.length === 1 ? ' rating' : ' ratings'), body: h('div', { class: 'hub-g1-body' }, g1RankTable(g1Ranking(rows), false), g1Summary(rows), h('div', { class: 'hub-g1-src-row' }, g1Src())) });
}
/* Called from the node page: puts the right sections into the main column and the header chips under the title. */
function g1NodeExtras(n, main, head) {
  try {
    const chips = g1HeaderChips(n); if (chips && head) head.append(chips);
    if (g1IsVisit(n)) { main.append(g1VisitSection(n)); return; }
    const dr = g1DishRows(n); if (dr.length) main.append(g1DishSection(n, dr));
    const pr = g1PlaceRows(n); if (pr.length) main.append(g1PlaceSection(n, pr));
  } catch (e) { console.error('Chartroom ratings', e); }
}

/* ----- Add a rating line ----- */
function g1FormatLine(o) {
  const name = String(o.dish || '').replace(/[[\]|]/g, '').trim(), r = String(o.rating).trim(), p = String(o.price || '').trim();
  return '- ' + (o.link ? '[[' + name + ']]' : '**' + name + '**') + ' (rating:: ' + r + ')' + (p ? ' (price:: ' + p + ')' : '');
}
/* Insert under the dishes section ("What we had" and similar), after its last non-empty line; else at the end of the note. One write, with Undo. */
async function g1AppendLine(n, line) {
  guardWrite(n);
  let before = null, after = null;
  await P.app.vault.process(n.file, (d) => {
    const nl = d.indexOf('\r\n') >= 0 ? '\r\n' : '\n', ls = d.split(/\r?\n/); let start = -1, end = ls.length;
    let fmEnd = 0; if (ls[0] === '---') { const e = ls.indexOf('---', 1); if (e > 0) fmEnd = e + 1; }
    for (let i = fmEnd; i < ls.length; i++) { if (/^#{1,6}\s+(what we (had|ate)|what i (had|ate)|ordered|dishes|food)/i.test(ls[i])) { start = i; break; } }
    let at;
    if (start >= 0) { for (let j = start + 1; j < ls.length; j++) if (/^#{1,6}\s/.test(ls[j])) { end = j; break; } at = end; while (at > start + 1 && !ls[at - 1].trim()) at--; ls.splice(at, 0, line); }
    else { at = ls.length; while (at > 0 && !ls[at - 1].trim()) at--; ls.splice(at, 0, line); }
    before = d; after = ls.join(nl); return after;
  });
  if (after === null) return null;
  return async () => { if (undoBlocked(n)) return; let skipped = false; await P.app.vault.process(n.file, (d) => { if (d !== after) { skipped = true; return d; } return before; }); if (skipped) toast('Not undone: "' + n.t + '" was changed since, and Chartroom leaves your newer edit alone.'); };
}
class G1LineModal extends Modal {
  constructor(app, n, foods) { super(app); this.n = n; this.foods = foods || []; }
  onOpen() {
    const n = this.n, el = this.contentEl; this.modalEl.addClass('hub-modal'); el.empty(); el.addClass('hub-peek');
    const dish = h('input', { type: 'text', class: 'hub-askin', list: 'hub-g1-foods', placeholder: 'Dish name', 'aria-label': 'Dish name' });
    const dl = h('datalist', { id: 'hub-g1-foods' }, this.foods.map((f) => h('option', { value: f })));
    const rate = h('input', { type: 'number', class: 'hub-askin hub-g1-num', min: '0', max: '10', step: '0.5', placeholder: '0 to 10', 'aria-label': 'Rating out of 10' });
    const price = h('input', { type: 'number', class: 'hub-askin hub-g1-num', min: '0', step: '1', placeholder: 'Price (optional)', 'aria-label': 'Price' });
    const link = h('input', { type: 'checkbox', 'aria-label': 'Link the dish' }); link.checked = false;
    const out = h('code', { class: 'hub-g1-out', text: '' });
    const val = () => ({ dish: dish.value, rating: rate.value, price: price.value, link: link.checked });
    const ok = () => { const v = val(); return v.dish.trim() && v.rating !== '' && isFinite(Number(v.rating)) && Number(v.rating) >= 0 && Number(v.rating) <= 10; };
    const upd = () => { out.textContent = ok() ? g1FormatLine(val()) : 'Fill in a dish and a rating from 0 to 10'; };
    dish.addEventListener('input', () => { if (this.foods.some((f) => g1Lower(f) === g1Lower(dish.value))) link.checked = true; upd(); });
    [rate, price, link].forEach((x) => x.addEventListener('input', upd)); link.addEventListener('change', upd); upd();
    add(el, [h('h2', { text: 'Add a rating line' }), h('div', { class: 'hub-muted hub-small', text: 'Makes one line in the format Dataview and Chartroom both read. Copy it, or add it under "What we had" in ' + n.t + ' (one edit, with Undo).' }),
      h('div', { class: 'hub-g1-form' }, dish, dl, rate, price), h('label', { class: 'hub-g1-chk', 'data-tip': 'Use a link to the dish page, as in [[Hot Chocolate]], instead of bold text. Linked lines also match that dish page exactly.' }, link, ' Link the dish page'), out,
      h('div', { class: 'hub-chips' },
        h('button', { class: 'hub-btn', text: 'Copy the line', 'data-tip': 'Copies the line so you can paste it into the note yourself', onclick: async () => { if (!ok()) { toast('Fill in a dish and a rating first'); return; } try { await navigator.clipboard.writeText(g1FormatLine(val())); toast('Copied the rating line'); } catch (e) { toast('Could not copy here'); } } }),
        h('button', { class: 'hub-btn', text: 'Add to this visit', 'data-tip': 'Adds the line to this one visit note, under the dishes list. Undo is offered right after.', onclick: () => guardedSave('g1line:' + n.path, async () => {
          if (!ok()) { toast('Fill in a dish and a rating first'); return; }
          let undo; try { undo = await g1AppendLine(n, g1FormatLine(val())); } catch (e) { if (!(e instanceof ReadOnlyError)) toast('Could not add the line: ' + e.message); return; }
          this.close(); P.refresh(); if (undo) toast('Added a rating line to "' + n.t + '"', async () => { await undo(); P.refresh(); });
        }) }),
        h('button', { class: 'hub-btn flat', text: 'Close', onclick: () => this.close() }))]);
    applyTips(el); dish.focus();
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- Stats: what did I rate best ----- */
const G1_STATE = { place: '' };
function g1BestWidget() {
  const rows = g1AllRows(), body = h('div', { class: 'hub-g1-body' });
  if (!rows.length) { body.append(h('div', { class: 'hub-empty' }, ico('fork'), 'No rated lines found in visit notes yet. Write lines like - [[Dish]] (rating:: 8) in a note of type Visits.')); return section({ hue: 'rose', icon: 'fork', title: 'Best rated dishes', count: 'from inline ratings', body }); }
  const places = Array.from(new Set(rows.map((r) => g1Place(r.visit)).filter(Boolean))).sort();
  if (G1_STATE.place && places.indexOf(G1_STATE.place) < 0) G1_STATE.place = '';
  const use = G1_STATE.place ? rows.filter((r) => g1Place(r.visit) === G1_STATE.place) : rows, rank = g1Ranking(use).slice(0, 10);
  const sel = h('select', { 'aria-label': 'Place', 'data-tip': 'Limit the ranking to one restaurant', onchange: (e) => { G1_STATE.place = e.target.value; P.refresh(); } }, h('option', { value: '', text: 'All places' }), places.map((p) => h('option', { value: p, text: p, selected: p === G1_STATE.place ? true : null })));
  body.append(h('div', { class: 'hub-tb' }, h('label', { class: 'hub-xsel' }, 'Place ', sel)), g1RankTable(rank, !G1_STATE.place), h('div', { class: 'hub-g1-src-row' }, g1Src(), h('span', { class: 'hub-muted hub-small', text: ' ' + use.length + ' rated lines, best average first' })));
  return section({ hue: 'rose', icon: 'fork', title: 'Best rated dishes', count: 'top ' + rank.length, body });
}
if (typeof STATS_REG !== 'undefined' && STATS_REG.splice) STATS_REG.push({ id: 'g1best', label: 'Best rated dishes', span: 'w6', tip: 'Your best average dish ratings, from the rating lines in your visit notes. Read only.', build: () => g1BestWidget() });
