/* ---------- search: one index, ranked results, filter operators ----------
   Used by the search box (a modal, from anywhere), the Search page and the assistant's "search" read.
   Notes are read once into memory and refreshed when their modified time changes. Nothing leaves the device. */
const STOP_WORDS = new Set('the a an and or of to in on for with is are was were be been it this that these those what which who whom how why when where do does did my me i you your we our at by from as about into than then so if not no can could should would will have has had tell show give find list all any some there their them they'.split(' '));
const OP_ALIAS = { category: 'cat', categories: 'cat', topics: 'topic', people: 'person', folder: 'in', path: 'in', tags: 'tag', updated: 'modified', date: 'created' };
const KNOWN_OPS = ['status', 'cat', 'type', 'topic', 'org', 'person', 'tag', 'in', 'created', 'modified', 'has', 'no', 'is', 'kind', 'title'];
const OP_HELP = {
  status: 'Notes with this status', cat: 'Notes in this category', type: 'Notes of this type', topic: 'Notes about this topic', org: 'Notes for this org', person: 'Notes mentioning this person',
  tag: 'Notes with this tag', in: 'Notes inside this folder', created: 'By created date: today, week, >7d, 2026-10', modified: 'By modified date: <30d means older than 30 days', has: 'Notes that have this property',
  no: 'Notes missing this property', is: 'inbox, stale, done, open or orphan', kind: 'note, inbox or task', title: 'Match the title only'
};

function makeDoc(f, raw, mt) {
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').slice(0, 60000);
  const heads = [], re = /^#{1,6}\s+(.+?)\s*$/gm;
  let m;
  while ((m = re.exec(body))) heads.push(m[1].toLowerCase());
  const fm = (P.app.metadataCache.getFileCache(f) || {}).frontmatter || {};
  return { mt, text: body, low: body.toLowerCase(), heads, aliases: toList(fm.aliases || fm.alias).map((a) => a.toLowerCase()) };
}
class SearchIndex {
  constructor() { this.docs = new Map(); this.busy = null; this.ready = false; }
  /* Reads any note that is new or changed. Cheap when nothing changed. */
  async ensure() {
    if (this.busy) return this.busy;
    this.busy = this.sync();
    try { await this.busy; } finally { this.busy = null; }
  }
  async sync() {
    const seen = new Set(); let n = 0;
    for (const f of P.app.vault.getMarkdownFiles()) {
      if (!isWorkingNote(f.path)) continue;
      seen.add(f.path);
      const mt = f.stat ? f.stat.mtime : 0, d = this.docs.get(f.path);
      if (d && d.mt === mt) continue;
      this.docs.set(f.path, makeDoc(f, await P.app.vault.cachedRead(f), mt));
      if (++n % 40 === 0) await new Promise((r) => window.setTimeout(r, 0));
    }
    for (const k of Array.from(this.docs.keys())) if (!seen.has(k)) this.docs.delete(k);
    this.ready = true;
  }
}

/* "status:Inbox cat:Work -draft "exact phrase" budget #tag" -> operators, terms, phrases, exclusions */
function parseQuery(q) {
  const qp = { terms: [], phrases: [], not: [], ops: [], q: q || '' };
  const re = /(-?)(?:([a-zA-Z][\w-]*):(?:"([^"]*)"|(\S*))|"([^"]+)"|(\S+))/g;
  let m;
  while ((m = re.exec(q || ''))) {
    const neg = m[1] === '-';
    if (m[2]) {
      const v = (m[3] !== undefined ? m[3] : m[4] || '').trim();
      if (v) { const k = m[2].toLowerCase(); qp.ops.push({ k: OP_ALIAS[k] || k, v, neg }); }
    } else if (m[5]) (neg ? qp.not : qp.phrases).push(m[5].toLowerCase());
    else if (m[6]) {
      const w = m[6];
      if (w[0] === '#' && w.length > 1) qp.ops.push({ k: 'tag', v: w.slice(1), neg });
      else if (w !== '-') (neg ? qp.not : qp.terms).push(w.toLowerCase());
    }
  }
  return qp;
}
/* A word like "http:" or "re:" is not an operator unless it is one, or names a real property in your notes. */
function settleOps(qp, notes) {
  const xk = {};
  notes.forEach((n) => Object.keys(n.x).forEach((k) => { xk[k.toLowerCase()] = k; }));
  const ops = [];
  qp.ops.forEach((o) => {
    if (KNOWN_OPS.indexOf(o.k) >= 0) ops.push(o);
    else if (xk[o.k]) ops.push({ k: 'x', prop: xk[o.k], v: o.v, neg: o.neg });
    else (o.neg ? qp.not : qp.terms).push((o.k + ':' + o.v).toLowerCase());
  });
  qp.ops = ops;
}
function limitDate(s) {
  const r = /^(\d+)([dwmy])$/.exec(s), dt = new Date();
  if (r) {
    const n = +r[1];
    if (r[2] === 'd') dt.setDate(dt.getDate() - n); else if (r[2] === 'w') dt.setDate(dt.getDate() - 7 * n);
    else { const day = dt.getDate(); dt.setDate(1); if (r[2] === 'm') dt.setMonth(dt.getMonth() - n); else dt.setFullYear(dt.getFullYear() - n); dt.setDate(Math.min(day, new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate())); } /* 1m back from 31 Mar is 28 Feb, not 3 Mar */
    return key(dt);
  }
  if (s === 'today') return todayKey();
  if (/^\d{4}$/.test(s)) return s + '-01-01';
  if (/^\d{4}-\d{2}$/.test(s)) return s + '-01';
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}
function dateMatch(d, v) {
  v = v.toLowerCase();
  const t = todayKey(), ago = dayDiff(t, d);
  if (v === 'today') return ago === 0;
  if (v === 'yesterday') return ago === 1;
  if (v === 'week') return ago >= 0 && ago <= 6;
  if (v === 'month') return ago >= 0 && ago <= 29;
  if (v === 'year') return ago >= 0 && ago <= 364;
  const m = /^(>=|<=|>|<)(.+)$/.exec(v);
  if (m) {
    const lim = limitDate(m[2]);
    if (!lim) return false;
    return m[1] === '>' ? d > lim : m[1] === '<' ? d < lim : m[1] === '>=' ? d >= lim : d <= lim;
  }
  return d.indexOf(v) === 0;
}
const HAS_PROP = { status: (n) => !!n.s, cat: (n) => n.c.length > 0, type: (n) => n.ty.length > 0, topic: (n) => n.tp.length > 0, org: (n) => n.org.length > 0, person: (n) => n.pe.length > 0, tag: (n) => n.tg.length > 0 };
const lc = (a) => a.map((x) => x.toLowerCase());
function linkSets() {
  const rl = noteLinkGraph(), incoming = new Set();
  Object.keys(rl).forEach((src) => Object.keys(rl[src]).forEach((dst) => { if (dst !== src) incoming.add(dst); }));
  return { rl, incoming };
}
function opMatch(n, o, ctx) {
  const v = o.v.toLowerCase();
  let ok;
  switch (o.k) {
    case 'status': ok = v === 'none' || v === 'empty' ? !n.s : n.s.toLowerCase() === v; break;
    case 'cat': ok = lc(n.c).indexOf(v) >= 0; break;
    case 'type': ok = lc(n.ty).indexOf(v) >= 0; break;
    case 'topic': ok = lc(n.tp).indexOf(v) >= 0; break;
    case 'org': ok = lc(n.org).indexOf(v) >= 0; break;
    case 'person': ok = lc(n.pe).indexOf(v) >= 0; break;
    case 'tag': ok = n.tg.some((t) => { t = t.toLowerCase(); return t === v || t.indexOf(v + '/') === 0; }); break;
    case 'in': ok = n.path.toLowerCase().indexOf(v.replace(/\/$/, '') + '/') === 0; break;
    case 'created': ok = dateMatch(n.cr, v); break;
    case 'modified': ok = dateMatch(n.md, v); break;
    case 'has': case 'no': {
      const known = HAS_PROP[OP_ALIAS[v] || v], hit = known ? known(n) : Object.keys(n.x).some((k) => k.toLowerCase() === v);
      ok = o.k === 'has' ? hit : !hit;
      break;
    }
    case 'is': {
      const first = STATUS_ORDER[0];
      if (v === 'inbox') ok = n.s === first;
      else if (v === 'done') ok = isDoneStatus(n.s);
      else if (v === 'open') ok = !!n.s && !isDoneStatus(n.s);
      else if (v === 'stale') ok = !!n.s && n.s !== first && !isDoneStatus(n.s) && dayDiff(todayKey(), n.md) >= 30;
      else if (v === 'orphan') { const out = ctx.links.rl[n.path]; ok = !(out && Object.keys(out).length) && !ctx.links.incoming.has(n.path); }
      else ok = false;
      break;
    }
    case 'kind': ok = v === 'note'; break;
    case 'title': ok = n.t.toLowerCase().indexOf(v) >= 0; break;
    case 'x': ok = (n.x[o.prop] || []).some((x) => x.toLowerCase().indexOf(v) >= 0); break;
    default: ok = true;
  }
  return o.neg ? !ok : ok;
}
function wordStart(s, t) { return s.indexOf(t) === 0 || s.indexOf(' ' + t) >= 0 || s.indexOf('-' + t) >= 0 || s.indexOf('_' + t) >= 0; }
/* Edit distance where swapping two neighbouring letters costs one ("noodels" is one slip from "noodles"). */
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
function countIn(hay, t, cap) { let c = 0, i = hay.indexOf(t); while (i >= 0 && c < cap) { c++; i = hay.indexOf(t, i + t.length); } return c; }
function propText(n) { return [n.pc, n.c.join(' '), n.s, n.ty.join(' '), n.tp.join(' '), n.org.join(' '), n.pe.join(' '), n.wt.join(' '), n.tg.join(' '), Object.keys(n.x).map((k) => n.x[k].join(' ')).join(' ')].join(' ').toLowerCase(); }
/* How well one word matches one note, by where it was found. Title beats headings beats properties beats body. */
function termScore(n, doc, title, props, t) {
  let s = 0;
  if (title === t) s += 100; else if (title.indexOf(t) === 0) s += 40; else if (wordStart(title, t)) s += 30; else if (title.indexOf(t) >= 0) s += 20;
  if (doc) {
    if (doc.aliases.some((a) => a.indexOf(t) >= 0)) s += 25;
    if (doc.heads.some((x) => x.indexOf(t) >= 0)) s += 12;
  }
  if (props.indexOf(t) >= 0) s += 10;
  if (n.path.toLowerCase().indexOf(t) >= 0) s += 4;
  if (doc) {
    const c = countIn(doc.low, t, 30);
    if (c) { s += Math.min(10, 3 + 2 * Math.log2(c)); if (doc.low.indexOf(t) < 400) s += 2; }
  }
  if (!s && t.length >= 4) {
    const tol = t.length >= 8 ? 2 : 1;
    if (title.split(/[\s\-_]+/).some((w) => w.length >= 3 && lev(w, t) <= tol)) return { s: 8, fuzzy: true };
  }
  return { s, fuzzy: false };
}
function rankNotes(pool, qp, any) {
  const docs = P.search.docs, N = Math.max(docs.size, pool.length, 1), terms = qp.terms, scored = [], df = {};
  terms.forEach((t) => { df[t] = 0; });
  const rows = [];
  pool.forEach((n) => {
    const doc = docs.get(n.path), title = n.t.toLowerCase(), props = propText(n), hay = title + '\n' + (doc ? doc.low : '');
    if (qp.not.some((w) => hay.indexOf(w) >= 0)) return;
    if (qp.phrases.some((ph) => hay.indexOf(ph) < 0)) return;
    const per = terms.map((t) => termScore(n, doc, title, props, t));
    per.forEach((r, i) => { if (r.s > 0) df[terms[i]]++; });
    rows.push({ n, per, title, doc });
  });
  rows.forEach((r) => {
    let sum = 0, found = 0, fuzzy = false;
    r.per.forEach((p, i) => {
      if (p.s > 0) { found++; if (p.fuzzy) fuzzy = true; sum += p.s * Math.min(3, 1 + Math.log(N / Math.max(1, df[terms[i]])) / 3); }
    });
    if (terms.length && (any ? found < 1 : found < terms.length)) return;
    if (terms.length > 1 && r.title.indexOf(terms.join(' ')) >= 0) sum += 15;
    qp.phrases.forEach((ph) => { sum += r.title.indexOf(ph) >= 0 ? 24 : 8; });
    const age = Math.max(0, dayDiff(todayKey(), r.n.md));
    scored.push({ n: r.n, score: sum * (1 + 0.15 * Math.exp(-age / 60)), fuzzy, found, doc: r.doc });
  });
  scored.sort((a, b) => (b.score - a.score) || (a.n.md < b.n.md ? 1 : -1));
  return scored;
}
function facetsOf(notes) {
  const out = {}, add = (k, v) => { if (!v) return; const m = out[k] || (out[k] = {}); m[v] = (m[v] || 0) + 1; };
  notes.forEach((n) => { add('cat', n.pc); add('status', n.s); n.ty.forEach((x) => add('type', x)); n.tp.forEach((x) => add('topic', x)); add('in', n.f); add('created', n.cr.slice(0, 4)); });
  const res = {};
  Object.keys(out).forEach((k) => { res[k] = Object.keys(out[k]).map((v) => [v, out[k][v]]).sort((a, b) => b[1] - a[1]).slice(0, k === 'topic' ? 10 : 8); });
  return res;
}
/* The one entry point. o.any: match any word (used for sentences). o.natural: drop filler words and operators. */
function runSearch(q, o) {
  o = o || {};
  const notes = P.store.notes(), limit = o.limit || 30;
  let qp;
  if (o.natural) {
    const words = String(q || '').toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
    qp = { terms: Array.from(new Set(words)), phrases: [], not: [], ops: [], q };
  } else { qp = parseQuery(q); settleOps(qp, notes); }
  const res = { qp, hits: [], inbox: [], tasks: [], total: 0, facets: null, any: !!o.any, recent: false, ms: 0 };
  const t0 = Date.now(), hasText = qp.terms.length > 0 || qp.phrases.length > 0;
  if (!hasText && !qp.ops.length && !qp.not.length) {
    const all = notes.slice().sort((a, b) => (a.md < b.md ? 1 : -1));
    res.recent = true; res.total = all.length; res.facets = facetsOf(notes);
    res.hits = all.slice(0, limit).map((n) => ({ n, score: 0, doc: P.search.docs.get(n.path) }));
    return res;
  }
  const ctx = { links: qp.ops.some((x) => x.k === 'is' && x.v.toLowerCase() === 'orphan') ? linkSets() : null };
  const kindOps = qp.ops.filter((x) => x.k === 'kind'), noteOps = qp.ops.filter((x) => x.k !== 'kind');
  const kinds = kindOps.length ? ['note', 'inbox', 'task'].filter((k) => kindOps.every((x) => (x.v.toLowerCase() === k) !== x.neg)) : ['note', 'inbox', 'task'];
  if (kinds.indexOf('note') >= 0) {
    const pool = notes.filter((n) => noteOps.every((x) => opMatch(n, x, ctx)));
    let scored = rankNotes(pool, qp, !!o.any);
    if (!scored.length && !o.any && qp.terms.length > 1) { scored = rankNotes(pool, qp, true); res.any = scored.length > 0; }
    res.total = scored.length;
    res.facets = facetsOf(scored.map((x) => x.n));
    res.hits = scored.slice(0, limit);
  }
  /* Inbox lines and queue tasks only take free text; filters like status: make no sense for them. */
  if (hasText && !noteOps.length) {
    const all = qp.terms.concat(qp.phrases), every = (s) => all.every((t) => s.indexOf(t) >= 0), some = (s) => all.some((t) => s.indexOf(t) >= 0), test = res.any || o.any ? some : every;
    if (kinds.indexOf('inbox') >= 0) res.inbox = P.store.inbox.filter((i) => test(i.text.toLowerCase()) && !qp.not.some((w) => i.raw.toLowerCase().indexOf(w) >= 0)).slice(0, 6);
    if (kinds.indexOf('task') >= 0) res.tasks = P.store.tasks.filter((t) => !t.done && test((t.text + ' ' + t.start).toLowerCase()) && !qp.not.some((w) => t.text.toLowerCase().indexOf(w) >= 0)).slice(0, 6);
  }
  res.ms = Date.now() - t0;
  return res;
}

/* Short windows of text around the matches, for the preview and the result rows. */
function snippetsFor(doc, qp, max) {
  if (!doc) return [];
  const words = qp.terms.concat(qp.phrases).filter((w) => w.length > 1), out = [], used = [];
  for (const w of words) {
    const i = doc.low.indexOf(w);
    if (i < 0 || used.some((u) => Math.abs(u - i) < 160)) continue;
    used.push(i);
    const a = Math.max(0, i - 70), b = Math.min(doc.text.length, i + w.length + 110);
    out.push((a > 0 ? '…' : '') + doc.text.slice(a, b).replace(/\s+/g, ' ').trim() + (b < doc.text.length ? '…' : ''));
    if (out.length >= max) break;
  }
  return out;
}
/* Wrap matches in <mark>. Builds DOM nodes, never HTML text. */
function hilite(text, qp) {
  const words = qp.terms.concat(qp.phrases).filter((w) => w.length > 1).sort((a, b) => b.length - a.length);
  if (!words.length) return [text];
  const re = new RegExp('(' + words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'i');
  return text.split(re).map((part, i) => (i % 2 ? h('mark', { text: part }) : part));
}

/* ---------- suggestions while typing an operator ---------- */
function tokenAt(q, caret) {
  const head = q.slice(0, caret), m = /(?:^|\s)(-?)([a-zA-Z]+):("?[^\s"]*"?)$/.exec(head);
  if (!m) return null;
  const val = m[3].replace(/^"|"$/g, '');
  return { neg: m[1], op: OP_ALIAS[m[2].toLowerCase()] || m[2].toLowerCase(), val, start: head.length - m[0].length + (m[0][0] === ' ' || m[0][0] === '\n' ? 1 : 0), end: caret };
}
function opValues(op) {
  const ns = P.store.notes(), count = (get) => { const m = {}; ns.forEach((n) => get(n).forEach((v) => { if (v) m[v] = (m[v] || 0) + 1; })); return Object.keys(m).sort((a, b) => m[b] - m[a]); };
  if (op === 'status') return STATUS_ORDER.slice();
  if (op === 'cat') return count((n) => n.c).slice(0, 14);
  if (op === 'type') return count((n) => n.ty).slice(0, 12);
  if (op === 'topic') return count((n) => n.tp).slice(0, 14);
  if (op === 'org') return count((n) => n.org).slice(0, 12);
  if (op === 'person') return count((n) => n.pe).slice(0, 12);
  if (op === 'tag') return count((n) => n.tg).slice(0, 14);
  if (op === 'in') return count((n) => [n.f]).slice(0, 12);
  if (op === 'created' || op === 'modified') return ['today', 'week', 'month', '>7d', '<30d', '<90d', todayKey().slice(0, 7)];
  if (op === 'has' || op === 'no') return ['status', 'cat', 'type', 'topic', 'org', 'person', 'tag'].concat(count((n) => Object.keys(n.x)).slice(0, 8));
  if (op === 'is') return ['inbox', 'stale', 'open', 'done', 'orphan'];
  if (op === 'kind') return ['note', 'inbox', 'task'];
  return [];
}
const quoteVal = (v) => (/\s/.test(v) ? '"' + v + '"' : v);
function toggleOpIn(q, op, v) {
  const tok = op + ':' + quoteVal(v), esc2 = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('(^|\\s)' + esc2 + '(?=\\s|$)', 'i');
  if (re.test(q)) return q.replace(re, ' ').replace(/\s+/g, ' ').trim();
  return (q.trim() + ' ' + tok).trim();
}

/* ---------- commands you can reach with ">" ---------- */
function openHubPage(name, B) {
  if (B && (PAGE_FN[name.toLowerCase()] || PAGE_ALIAS[name.toLowerCase()])) { B.go(name.toLowerCase()); return; }
  P.app.workspace.openLinkText(P.settings.folder + '/' + name.charAt(0).toUpperCase() + name.slice(1), '', false);
}
function commandList(B) {
  const go = (pg, label, icon) => ({ label: 'Go to ' + label, icon, run: () => openHubPage(pg, B) });
  const list = pagesNow().map((pg) => go(pg[0], pg[1], pg[2]));
  list.push({ label: 'Start the tour', icon: 'compass', run: () => P.startTour('grand') },
    { label: 'Start a weekly review', icon: 'calcheck', run: () => P.store.openWeekly() },
    { label: 'Open connections for this note', icon: 'link', run: () => P.openConnections() },
    { label: 'Start a focus session on the next task', icon: 'clock', run: () => P.focusNext() },
    { label: 'Open the assistant', icon: 'spark', run: () => P.openAssistant() },
    { label: 'Open settings', icon: 'sliders', run: () => P.openSettings() },
    { label: 'Switch light or dark', icon: 'moon', run: () => P.toggleTheme() });
  return list;
}

/* ---------- the search panel: one component, shown as a modal or as a page ---------- */
function searchPanel(o) {
  const U = P.ui.search, st = { showOps: false, q: o.q != null ? o.q : (o.page ? U.q || '' : ''), sel: 0, items: [], rows: [], res: null, token: 0 };
  const input = h('input', { type: 'text', class: 'hub-sxin', placeholder: 'Search notes, inbox and tasks. Try status:Inbox or "exact phrase"', 'aria-label': 'Search', spellcheck: 'false', autocomplete: 'off' });
  input.value = st.q;
  const root = h('div', { class: 'hub-sx' + (o.page ? ' page' : '') }), sug = h('div', { class: 'hub-sxsug' }), fac = h('div', { class: 'hub-sxfac' });
  const list = h('div', { class: 'hub-sxres', role: 'listbox', 'aria-label': 'Results' }), pv = h('div', { class: 'hub-sxpv' }), foot = h('div', { class: 'hub-sxfoot' });
  const saveBtn = h('button', { class: 'hub-btn flat', title: 'Save this search. It appears in the sidebar.', 'aria-label': 'Save this search', onclick: () => saveSearch() }, ico('bookmark'));
  const filtBtn = h('button', { class: 'hub-btn flat hub-sxfilters', title: 'Show or hide the filters you can type', 'aria-label': 'Filters', onclick: () => { st.showOps = !st.showOps; drawSug(); filtBtn.classList.toggle('on', st.showOps); } }, ico('sliders'));
  const hubBtn = h('button', { class: 'hub-btn flat hub-hide', title: 'Create a home note that links these results (a note that collects everything sharing one value)', 'aria-label': 'Create a home note from these results', onclick: () => { const ns = st.items.filter((x) => x.type === 'note').map((x) => x.n); new AskModal(P.app, { title: 'Name this home note', placeholder: 'For example: Notes on pricing', value: st.q.replace(/\b\w+:("[^"]*"|\S*)/g, '').trim() || 'Hub', cta: 'Create', onSubmit: (v) => { finish(); makeHub(v, ns); } }).open(); } }, ico('layers'));
  const refBtn = h('button', { class: 'hub-btn flat hub-sxrefine', title: 'Refine the results by category, status, type, topic, folder or year', 'aria-label': 'Refine', onclick: () => { U.facOpen = !U.facOpen; P.saveUi(); drawFacets(); } }, ico('filter'));
  add(root, [h('label', { class: 'hub-sxbar' }, ico('search'), input, filtBtn, hubBtn, o.page ? refBtn : null, o.page ? saveBtn : h('kbd', { text: 'esc' })), sug, o.page ? fac : null, h('div', { class: 'hub-sxbody' }, list, pv), foot]);

  const finish = () => { if (o.close) o.close(); };
  const remember = () => {
    const q = st.q.trim();
    if (q && !st.q.startsWith('>')) { U.hist = [q].concat((U.hist || []).filter((x) => x !== q)).slice(0, 8); P.saveUi(); }
  };
  const openHit = (n, newTab) => { remember(); U.recent = [n.path].concat((U.recent || []).filter((x) => x !== n.path)).slice(0, 8); P.saveUi(); finish(); nvTitleOpen(n, null, true, newTab); };
  const askAssistant = (n) => {
    const q = st.q.trim(); finish();
    P.assistantContext = n || null;
    P.openAssistant(askModuleId(), q ? { ask: q } : null);
  };
  function saveSearch() {
    const q = st.q.trim(); if (!q) { toast('Type a search first, then save it'); return; }
    new AskModal(P.app, { title: 'Name this search', placeholder: 'For example: Stale in progress', value: q, cta: 'Save', onSubmit: (name) => {
      U.saved = (U.saved || []).filter((s) => s.q !== q).concat([{ name, q }]); P.saveUi(); P.refresh(); toast('Saved. It is in the sidebar under Saved searches.');
    } }).open();
  }
  function actionItems(q, qp) {
    if (!q.trim() || qp.ops.length) return [];
    const pc = parseCapture(q), acts = [];
    acts.push(pc.task
      ? { type: 'action', icon: 'check', label: 'Add task', sub: describeTask(pc), primary: true, run: async () => { finish(); await captureText(q); } }
      : { type: 'action', icon: 'inbox', label: 'Capture to inbox', sub: q.trim(), primary: true, run: async () => { finish(); await captureText(q); } });
    captureKinds().filter((k) => !k.line).slice(0, 1).forEach((k) => acts.push({ type: 'action', icon: 'pen', label: 'New ' + k.label.toLowerCase(), sub: q.trim(), run: async () => { finish(); const f = await P.store.createNote({ title: q.trim(), category: k.category, status: k.status, extra: typeExtra(k.type) }); P.refresh(); await P.app.workspace.getLeaf(false).openFile(f); } }));
    acts.push({ type: 'action', icon: 'spark', label: 'Ask the assistant', sub: q.trim(), run: () => askAssistant(null) });
    return acts;
  }
  function build() {
    const q = st.q;
    if (q.trim().charAt(0) === '>') {
      const f = q.trim().slice(1).trim().toLowerCase();
      st.res = null;
      st.items = commandList(o.B).filter((c) => !f || f.split(/\s+/).every((w) => c.label.toLowerCase().indexOf(w) >= 0)).map((c) => ({ type: 'cmd', icon: c.icon, label: c.label, run: () => { finish(); c.run(); } }));
    } else {
      const res = runSearch(q, { limit: o.page ? 60 : 30 });
      if (res.qp.ops.some((x) => KNOWN_OPS.indexOf(x.k) >= 0 || x.k === 'x')) P.learn('operator');
      if (!res.recent) P.learn('search');
      st.res = res; st.items = [];
      res.hits.forEach((x) => st.items.push({ type: 'note', n: x.n, x, run: (nt) => openHit(x.n, nt) }));
      res.inbox.forEach((i) => st.items.push({ type: 'inbox', it: i, run: () => { finish(); const f = P.store.fileAt(P.settings.inboxPath); if (f) P.app.workspace.getLeaf(false).openFile(f); } }));
      res.tasks.forEach((t) => st.items.push({ type: 'task', t, run: () => { finish(); const f = P.store.fileAt(P.settings.readyPath); if (f) P.app.workspace.getLeaf(false).openFile(f); } }));
      if (!res.recent) actionItems(q, res.qp).forEach((a) => st.items.push(a));
    }
    st.sel = 0; if (o.page) { U.q = st.q; P.saveUi(); }
    draw();
  }
  function groupHead(text, n) { return h('div', { class: 'hub-sxgh' }, text, n != null ? h('span', { text: n }) : null); }
  function noteRow(it, i) {
    const n = it.n, res = st.res, qp = res.qp, sn = res.recent ? '' : snippetsFor(it.x.doc, qp, 1)[0];
    return h('div', { class: 'hub-sxrow', role: 'option', onclick: (e) => it.run(e.metaKey || e.ctrlKey), onmouseenter: () => setSel(i, false) },
      h('i', { class: 'dot', 'data-hue': hueCat(n.pc) }),
      h('div', { class: 'main' }, h('div', { class: 'ti' }, hilite(n.t, qp), it.x.fuzzy ? h('span', { class: 'hub-muted hub-small', text: '  close match' }) : null),
        sn ? h('div', { class: 'sn' }, hilite(sn, qp)) : h('div', { class: 'sn' }, [n.f || 'vault root', n.tp[0] ? ' · ' + n.tp[0] : ''].join(''))),
      h('div', { class: 'mt' }, n.pc ? chip(n.pc, hueCat(n.pc)) : null, h('span', { class: 'rt', text: rel(n.md) })));
  }
  function simpleRow(it, i, icon, text, sub, hue) {
    return h('div', { class: 'hub-sxrow' + (it.primary ? ' primary' : ''), role: 'option', 'data-hue': hue || null, onclick: () => it.run(), onmouseenter: () => setSel(i, false) },
      h('span', { class: 'ic' }, ico(icon)), h('div', { class: 'main' }, h('div', { class: 'ti' }, text), sub ? h('div', { class: 'sn' }, sub) : null));
  }
  function draw() {
    list.empty(); st.rows = [];
    const res = st.res, q = st.q.trim();
    let last = '';
    const head = (name, n) => { if (name !== last) { list.append(groupHead(name, n)); last = name; } };
    st.items.forEach((it, i) => {
      let row;
      if (it.type === 'note') { head(res.recent ? 'Recently modified' : 'Notes'); row = noteRow(it, i); }
      else if (it.type === 'inbox') { head('Inbox lines'); row = simpleRow(it, i, 'inbox', hilite(it.it.text, res.qp), it.it.date ? 'captured ' + rel(it.it.date) : '', 'butter'); }
      else if (it.type === 'task') { head('Queue tasks'); row = simpleRow(it, i, 'check', hilite(it.t.text, res.qp), it.t.min + ' min · ' + it.t.project, 'sage'); }
      else if (it.type === 'cmd') { head('Commands'); row = simpleRow(it, i, it.icon, it.label, '', 'sky'); }
      else { head(q ? 'Do something with “' + (q.length > 28 ? q.slice(0, 27) + '…' : q) + '”' : 'Actions'); row = simpleRow(it, i, it.icon, it.label, it.sub, 'teal'); }
      st.rows.push(row); list.append(row);
    });
    if (!st.items.length) list.append(h('div', { class: 'hub-sxempty', text: q.charAt(0) === '>' ? 'No command matches.' : 'Nothing matches. Check the spelling, drop a word, or remove a filter.' }));
    if (res && res.any && !res.recent) list.insertBefore(h('div', { class: 'hub-sxnote', text: 'No note has every word, so these match some of them.' }), list.firstChild);
    if (res && res.recent && !q) emptyState();
    hubBtn.classList.toggle('hub-hide', st.items.filter((x) => x.type === 'note').length < 3 || !!res.recent || q.charAt(0) === '>');
    drawSelection(); drawSug(); drawFacets(); drawFoot();
  }
  function emptyState() {
    const wrap = h('div', { class: 'hub-sxstart' });
    if ((U.saved || []).length) wrap.append(h('div', { class: 'hub-sub3', text: 'Saved searches' }), h('div', { class: 'hub-chips' }, U.saved.map((s) => h('button', { class: 'hub-tgl', text: s.name, onclick: () => setQ(s.q) }))));
    if ((U.hist || []).length) wrap.append(h('div', { class: 'hub-sub3', text: 'Recent searches' }), h('div', { class: 'hub-chips' }, U.hist.map((s) => h('button', { class: 'hub-tgl', text: s, onclick: () => setQ(s) }))));
    wrap.append(h('div', { class: 'hub-sub3', text: 'Try one' }), h('div', { class: 'hub-chips' }, ['is:inbox', 'is:stale', 'no:status', 'modified:week', 'is:orphan', 'has:topic created:>30d'].map((s) => h('button', { class: 'hub-tgl', text: s, onclick: () => setQ(s) }))));
    wrap.append(h('div', { class: 'hub-muted hub-small', text: 'Type > for commands. Everything runs on your device.' }));
    list.insertBefore(wrap, list.firstChild);
  }
  function setSel(i, scroll) {
    st.sel = i; drawSelection();
    if (scroll && st.rows[i] && st.rows[i].scrollIntoView) st.rows[i].scrollIntoView({ block: 'nearest' });
  }
  function drawSelection() {
    st.rows.forEach((r, i) => r.classList.toggle('on', i === st.sel));
    pv.empty();
    const it = st.items[st.sel];
    if (!it) return;
    const qp = st.res ? st.res.qp : { terms: [], phrases: [] };
    if (it.type === 'note') {
      const n = it.n, doc = it.x.doc || P.search.docs.get(n.path), sn = st.res && !st.res.recent ? snippetsFor(doc, qp, 3) : [];
      add(pv, [h('h3', { text: n.t }), h('div', { class: 'hub-chips' }, n.pc ? chip(n.pc, hueCat(n.pc)) : null, n.s ? chip(n.s, STATUS_HUE[n.s]) : null, n.ty.map((x) => chip(x)), n.tp.slice(0, 3).map((x) => chip(x))),
        h('div', { class: 'meta', text: n.path + ' · created ' + rel(n.cr) + ' · modified ' + rel(n.md) })]);
      if (n.org.length || n.pe.length) pv.append(h('div', { class: 'meta', text: [n.org.length ? 'Org: ' + n.org.join(', ') : '', n.pe.length ? 'People: ' + n.pe.join(', ') : ''].filter(Boolean).join(' · ') }));
      if (sn.length) sn.forEach((s) => pv.append(h('div', { class: 'quote' }, hilite(s, qp))));
      else if (doc) pv.append(h('div', { class: 'quote' }, doc.text.replace(/\s+/g, ' ').trim().slice(0, 320) || '(empty note)'));
      pv.append(h('div', { class: 'hub-chips acts' },
        h('button', { class: 'hub-btn pri', text: 'Open', onclick: () => it.run(false) }),
        h('button', { class: 'hub-btn', text: 'New tab', onclick: () => it.run(true) }),
        h('button', { class: 'hub-btn', text: 'Details', onclick: () => { finish(); new PeekModal(P.app, n).open(); } }),
        h('button', { class: 'hub-btn', onclick: () => askAssistant(n) }, ico('spark'), 'Ask'),
        h('button', { class: 'hub-btn', text: 'Copy link', onclick: async () => { try { await navigator.clipboard.writeText('[[' + n.t + ']]'); toast('Copied [[' + n.t + ']]'); } catch (e) { toast('Could not copy here'); } } })));
    } else if (it.type === 'inbox') {
      const li = it.it;
      add(pv, [h('h3', { text: 'Inbox line' }), h('div', { class: 'quote' }, li.text), h('div', { class: 'meta', text: li.date ? 'Captured ' + li.date : 'No date' }), h('div', { class: 'hub-chips acts' },
        h('button', { class: 'hub-btn pri', text: 'Make a task', onclick: async () => { const undo = await P.store.addTask({ text: li.text, min: 30, energy: 'med', section: 'Prep', tag: 'prep' }); const undo2 = await P.store.removeInboxItem(li); P.learn('triage'); P.refresh(); toast('Added to the queue', async () => { await undo(); await undo2(); P.refresh(); }); build(); } }),
        h('button', { class: 'hub-btn', text: 'Archive', onclick: async () => { const undo = await P.store.archiveInboxItem(li); P.learn('triage'); P.refresh(); toast('Moved to the archive', async () => { await undo(); P.refresh(); }); build(); } }))]);
    } else if (it.type === 'task') {
      const t = it.t;
      add(pv, [h('h3', { text: t.text }), h('div', { class: 'meta', text: t.min + ' min · ' + ['', 'low', 'medium', 'high'][t.energy] + ' energy · ' + t.project + (t.due ? ' · due ' + t.due : '') }), t.start ? h('div', { class: 'quote' }, h('b', { text: 'Start  ' }), t.start) : null,
        h('div', { class: 'hub-chips acts' }, h('button', { class: 'hub-btn pri', onclick: () => { finish(); P.focusStart(t); } }, ico('play'), 'Focus on this'),
          h('button', { class: 'hub-btn', text: 'Mark done', onclick: async () => { const undo = await P.store.setTaskDone(t, true); P.refresh(); toast('Marked done', async () => { await undo(); P.refresh(); }); build(); } }))]);
    } else {
      add(pv, [h('h3', { text: it.label }), it.sub ? h('div', { class: 'quote' }, it.sub) : null, h('div', { class: 'hub-chips acts' }, h('button', { class: 'hub-btn pri', text: 'Do it', onclick: () => it.run() }))]);
    }
  }
  /* Autocomplete for the operator you are typing, or the list of operators when the box is empty. */
  function drawSug() {
    sug.empty();
    const tok = tokenAt(input.value, input.selectionStart == null ? input.value.length : input.selectionStart);
    if (tok && KNOWN_OPS.indexOf(tok.op) >= 0) {
      const vals2 = opValues(tok.op).filter((v) => !tok.val || v.toLowerCase().indexOf(tok.val.toLowerCase()) >= 0).slice(0, 12);
      if (vals2.length && !(vals2.length === 1 && vals2[0].toLowerCase() === tok.val.toLowerCase())) {
        add(sug, [h('span', { class: 'lb', text: tok.op + ':' }), vals2.map((v) => h('button', { class: 'hub-tgl', text: v, onclick: () => insertAt(tok, tok.neg + tok.op + ':' + quoteVal(v) + ' ') }))]);
        sug.dataset.first = tok.neg + tok.op + ':' + quoteVal(vals2[0]) + ' '; sug.dataset.tokStart = tok.start; sug.dataset.tokEnd = tok.end;
        return;
      }
    }
    delete sug.dataset.first;
    if (st.showOps) {
      add(sug, [h('span', { class: 'lb', text: 'Filter' }), KNOWN_OPS.filter((k) => k !== 'title').map((k) => h('button', { class: 'hub-tgl', title: OP_HELP[k], text: k + ':', onclick: () => { const v = input.value; input.value = (v && !/\s$/.test(v) ? v + ' ' : v) + k + ':'; st.q = input.value; input.focus(); build(); } }))]);
    }
  }
  function insertAt(tok, text) {
    const v = input.value; input.value = v.slice(0, tok.start) + text + v.slice(tok.end); st.q = input.value;
    const c = tok.start + text.length; input.focus(); input.setSelectionRange(c, c); build();
  }
  function drawFacets() {
    if (!o.page) return;
    fac.empty();
    const res = st.res, active = (st.q.match(/\b(cat|status|type|topic|in|created):/g) || []).length; if (refBtn) { refBtn.classList.toggle('on', !!U.facOpen || active > 0); refBtn.setAttribute('data-count', active || ''); }
    if (!U.facOpen || !res || !res.facets || st.q.trim().charAt(0) === '>') return;
    const names = { cat: 'Category', status: 'Status', type: 'Type', topic: 'Topic', in: 'Folder', created: 'Year' };
    ['cat', 'status', 'type', 'topic', 'in', 'created'].forEach((k) => {
      const arr = res.facets[k]; if (!arr || !arr.length) return;
      fac.append(h('div', { class: 'grp' }, h('div', { class: 'hub-sub3', text: names[k] }), h('div', { class: 'hub-chips' }, arr.map(([v, c]) => {
        const on = new RegExp('(^|\\s)' + (k + ':' + quoteVal(v)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|$)', 'i').test(st.q);
        return h('button', { class: 'hub-tgl' + (on ? ' on' : ''), text: v + ' ' + c, onclick: () => setQ(toggleOpIn(st.q, k, v)) });
      }))));
    });
  }
  function drawFoot() {
    foot.empty();
    const res = st.res, kb = (t) => h('kbd', { text: t });
    foot.append(h('span', { class: 'hub-muted', text: res && !res.recent ? res.total + ' note' + (res.total === 1 ? '' : 's') + (res.inbox.length + res.tasks.length ? ' · ' + (res.inbox.length + res.tasks.length) + ' more' : '') + ' · ' + res.ms + ' ms' : P.search.docs.size + ' notes indexed on this device' }),
      h('span', { class: 'keys', 'data-tip': 'Up and down move. Enter opens. ' + (isMac() ? 'Cmd' : 'Ctrl') + '+Enter opens in a new tab. Shift+Enter captures what you typed. ' + (isMac() ? 'Option' : 'Alt') + '+Enter asks the assistant. Tab completes a filter. Type > for commands.' }, kb('↑'), kb('↓'), ' ', kb('↵'), ' open ', kb(isMac() ? '⌘↵' : 'Ctrl ↵'), ' new tab ', kb('⇧↵'), ' capture'));
  }
  function setQ(q) { input.value = q; st.q = q; input.focus(); build(); }
  const run = debounce(async () => {
    const my = ++st.token;
    if (!P.search.ready) { list.empty(); list.append(h('div', { class: 'hub-sxempty', text: 'Reading your notes…' })); }
    try { await P.search.ensure(); } catch (e) { console.error(NAME() + ' search index', e); }
    if (my !== st.token) return;
    build();
  }, 45);
  input.addEventListener('input', () => { st.q = input.value; run(); });
  input.addEventListener('click', drawSug);
  input.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') drawSug(); });
  input.addEventListener('keydown', (e) => {
    const n = st.items.length, it = st.items[st.sel], mod = e.metaKey || e.ctrlKey;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); setSel((st.sel + 1) % n, true); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setSel((st.sel - 1 + n) % n, true); }
    else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      if (e.shiftKey) { const p = st.items.find((x) => x.primary); if (p) p.run(); else if (st.q.trim()) { finish(); captureText(st.q); } }
      else if (e.altKey) askAssistant(it && it.type === 'note' ? it.n : null);
      else if (it) it.run(mod);
    } else if (e.key === 'Tab' && !e.shiftKey && sug.dataset.first) {
      e.preventDefault(); insertAt({ start: +sug.dataset.tokStart, end: +sug.dataset.tokEnd }, sug.dataset.first);
    } else if (e.key === 'Escape' && o.page && input.value) { setQ(''); }
  });
  run();
  return { el: root, focus: () => window.setTimeout(() => { input.focus(); input.select(); }, 30), setQ };
}
const isMac = () => !!(Platform && (Platform.isMacOS || Platform.isIosApp));
function askModuleId() { const m = P.modules().find((x) => x.trigger === '/ask' || /ask/i.test(x.name)); return m ? m.id : undefined; }

class SearchModal extends Modal {
  constructor(app, o) { super(app); this.o = o || {}; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); this.modalEl.addClass('hub-searchm');
    const el = this.contentEl; el.empty();
    this.panel = searchPanel({ close: () => this.close(), q: this.o.q || '', B: this.o.B });
    el.append(this.panel.el); this.panel.focus();
  }
  onClose() { this.contentEl.empty(); }
}
function openSearch(q) { new SearchModal(P.app, { q: q || '' }).open(); }

/* The Search page: the same panel, with facets, saved searches and room to breathe. */
function pageSearch(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui.search;
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Ranked results, filters and previews. Runs on your device' }), h('h1', { class: 'hub-title', text: 'Search' })),
    h('div', { class: 'hub-actions' }, h('span', { class: 'hub-muted hub-small', text: 'Set a key in Settings, Hotkeys, to open this anywhere' }))));
  const panel = searchPanel({ page: true, B });
  const saved = (U.saved || []);
  const savedRow = saved.length ? h('div', { class: 'hub-chips hub-gap' }, h('span', { class: 'hub-small hub-muted', text: 'Saved' }), saved.map((s, i) => h('span', { class: 'hub-savedq' }, h('button', { class: 'hub-tgl', text: s.name, title: s.q, onclick: () => panel.setQ(s.q) }),
    h('button', { class: 'hub-x', 'aria-label': 'Delete ' + s.name, text: '×', onclick: () => { U.saved.splice(i, 1); P.saveUi(); P.refresh(); } })))) : null;
  p.append(h('div', { class: 'hub-sxpage', 'data-tour': 'search' }, savedRow, panel.el));
  return p;
}
