/* ---------- LP: the Life page (prefix lp), core ----------
   The page is a view over notes. It reads only through `P.life` (the Life engine, attached at startup as P.life = LifeEngine.create(host))
   and through the existing habit code. It never opens a model call and never writes a note, except two plain checkbox actions on notes the engine owns
   (tick a list item or a reminder, add a list item) which are guarded edits of exactly one line with an Undo.
   Read shapes this file relies on (everything is normalised so a missing field never throws):
     life.day(date)                    -> { date, entries: Entry[], rollups?: {calories, spent, weight, sleep, water, workout[]} }
     life.range(domain, from, to)      -> Entry[]            Entry = { domain, date, time?, label, text, fields:{}, est?, id?, path?, line? }
     life.series(domain, field, days)  -> [{ date, value }]  one per day, 0 when nothing
     life.summary(date)                -> [{ icon, name, text, goal?, pct? }]
     life.breakdown(domain, from, to, by) -> [{ key, value, count, share? }]   by: category | place | meal | label | day | week | month
     life.foods(query?)                -> [{ name, per:{kcal,protein..}, unit, aliases? }]
     life.lists() -> [{ name, path, open, done? }]   life.list(name) -> { name, path, items:[{ text, done, line }] }
     life.reminders() -> [{ text, due:'YYYY-MM-DD', time?, done?, path, line, list? }]
     life.stash(query) -> [{ label, text, date, path?, line?, id? }]    life.domains() -> DomainDef[]    life.goals() -> { kcal, Water, ... } */
const LP_SECTIONS = [
  ['overview', 'Overview', 'One tile for every part of Life: tap a tile to open it'],
  ['today', 'Today', 'Today at a glance, and what needs you'],
  ['habits', 'Habits', 'Habits you build, with streaks. Kept in your Habits note'],
  ['reminders', 'Reminders', 'Due, overdue and upcoming'],
  ['lists', 'Lists', 'Shopping and other lists, tick in place'],
  ['money', 'Money', 'Experimental. What you spent and earned, broken down'],
  ['gym', 'Gym', 'Experimental. Sessions, exercises, volume and personal bests'],
  ['body', 'Weight', 'Experimental. Weigh-ins over time'],
  ['stash', 'Where things are', 'Where you put things, searched across all time'],
  ['upkeep', 'Upkeep', 'Things that come round again, like a haircut']
];
const LP_DOMAIN = { money: 'Money', gym: 'Gym', body: 'Weight', stash: 'Where things are' };
const LP_FROM = 'from Life';
const LP = { v: 0, m: new Map(), err: 0, q: Promise.resolve(), daily: null, ticked: new Set() };

/* ----- small value helpers: every read is normalised so a missing or odd field cannot throw ----- */
const lpS = (v) => (v == null ? '' : String(v));
const lpN = (v) => { const n = typeof v === 'number' ? v : parseFloat(lpS(v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
const lpClip = (s, n) => { const a = Array.from(lpS(s)); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); }; /* never cuts inside an emoji */
const lpPlain = (s) => lpS(s).replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/\^l-[a-z0-9]+\s*$/i, '').trim();
const lpNorm = (s) => lpS(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function lpFmt(n, dec) {
  const v = lpN(n), d = dec == null ? (Math.abs(v) < 100 && v % 1 ? 1 : 0) : dec;
  try { return v.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: 0 }); } catch (e) { return String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)); }
}
const lpAx = (n) => { const a = Math.abs(n); return a >= 1e6 ? lpFmt(n / 1e6, 1) + 'M' : a >= 1000 ? lpFmt(n / 1000, a >= 10000 ? 0 : 1) + 'k' : lpFmt(n, a < 10 && n % 1 ? 1 : 0); };
function lpDay(k, long) {
  const d = okDate(k); if (!d) return lpS(k);
  const o = { weekday: 'short', day: 'numeric', month: 'short' }; if (d.slice(0, 4) !== todayKey().slice(0, 4) || long) o.year = 'numeric';
  return D(d).toLocaleDateString(undefined, o);
}
const lpMonth = (k) => D(k).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
const lpWeekStart = (k) => { const d = D(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return key(d); };

/* ----- settings: P.settings.life. Reading never writes. The assistant owns `mode` and `autoSafe`; this page owns the rest. ----- */
/* The currency symbol that goes with the device's region, so a new install shows $, £, € or ₹ without asking. The Currency setting overrides it. */
const LP_REGION_CUR = { US: '$', CA: '$', AU: '$', NZ: '$', SG: '$', HK: '$', MX: '$', GB: '£', IN: '₹', JP: '¥', CN: '¥', KR: '₩', CH: 'CHF ', SE: 'kr ', NO: 'kr ', DK: 'kr ', PL: 'zł ', CZ: 'Kč ', BR: 'R$', ZA: 'R', AE: 'AED ', IL: '₪', TR: '₺', PH: '₱', ID: 'Rp ', TH: '฿', VN: '₫', NG: '₦', EG: 'E£', PK: 'Rs ', BD: '৳', LK: 'Rs ',
  AT: '€', BE: '€', CY: '€', DE: '€', EE: '€', ES: '€', FI: '€', FR: '€', GR: '€', HR: '€', IE: '€', IT: '€', LT: '€', LU: '€', LV: '€', MT: '€', NL: '€', PT: '€', SI: '€', SK: '€' };
function lpLocalCurrency() {
  try {
    const tag = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    const reg = new Intl.Locale(tag).maximize().region;
    return LP_REGION_CUR[reg] || '$';
  } catch (e) { return '$'; }
}
const LP_DEFAULTS = { goals: {}, currency: lpLocalCurrency(), budgetWeek: 0, hidden: [] };
const lpCfg = () => { const c = P.settings && P.settings.life; return c && typeof c === 'object' ? c : {}; };
function lpGoal(k) {
  const g = lpCfg().goals, own = g && typeof g === 'object' ? lpN(g[k]) : 0;
  if (own > 0) return own;
  return k in LP_DEFAULTS.goals ? LP_DEFAULTS.goals[k] : 0;
}
const lpCur = () => { const c = lpS(lpCfg().currency).trim(); return c ? c.slice(0, 4) : LP_DEFAULTS.currency; };
const lpBudget = () => { const b = lpN(lpCfg().budgetWeek); return b > 0 ? b : 0; };
/* This vault starts with Money hidden (money is tracked in Excel). Turn it back on in Settings, Life, Sections shown. Once you change any section the list is saved and this default no longer applies. */
const LP_HIDDEN_DEFAULT = ['money'];
const lpHidden = () => (Array.isArray(lpCfg().hidden) ? lpCfg().hidden.map(lpS) : LP_HIDDEN_DEFAULT.slice());
/* A hidden section is also switched off in the assistant: it writes nothing there and says so. The engine reads life.off (its ids are singular for reminder and list). */
const LP_OFF_ID = { food: 'food', money: 'money', gym: 'gym', body: 'body', reminders: 'reminder', lists: 'list', stash: 'stash' };
/* Kinds Life no longer tracks. The engine skips them with a friendly note; lines already in notes are left alone and simply not shown. */
const LP_NEVER = ['food', 'sleep', 'water'];
function lpBlockedEntry(e) { const d = lpS(e && e.domain), l = lpNorm(e && e.label); return d === 'food' || (d === 'body' && (l === 'sleep' || l === 'water')) || (e && e.fields && e.fields.kcal != null && d !== 'gym' && d !== 'money'); }
function lpSyncOff(c) {
  try {
    if (!c) { if (!P.settings.life || typeof P.settings.life !== 'object') P.settings.life = {}; c = P.settings.life; }
    const hid = Array.isArray(c.hidden) ? c.hidden.map(lpS) : LP_HIDDEN_DEFAULT.slice();
    c.off = hid.filter((x) => LP_OFF_ID[x]).map((x) => LP_OFF_ID[x]);
    LP_NEVER.forEach((x) => { if (c.off.indexOf(x) < 0) c.off.push(x); }); /* v8l: calories, sleep and water are never tracked in Life */
  } catch (e) { /* the engine then logs everything, as before */ }
}
const lpDomShown = (d) => { const k = lpS(d).toLowerCase().replace(/^(reminder|list)$/, '$1s'); return !LP_OFF_ID[k] || lpShown(k); };
const lpShown = (id) => id === 'today' || lpHidden().indexOf(id) < 0;
const lpMoney = (n) => lpCur() + lpFmt(n, Math.abs(lpN(n)) < 100 ? 2 : 0).replace(/\.00$/, '');
async function lpSetCfg(fn) {
  const c = Object.assign({}, lpCfg()); c.goals = Object.assign({}, LP_DEFAULTS.goals, c.goals || {}); fn(c); lpSyncOff(c);
  P.settings.life = c;
  try { await P.savePlugin(); } catch (e) { console.error(NAME() + ' could not save the Life settings', e); }
  LP.v++; LP.m.clear();
}
const lpU = () => { const U = P.ui; U.lp = U.lp || {}; U.lp.range = U.lp.range || {}; U.lp.q = U.lp.q || {}; U.lp.open = U.lp.open || {}; U.lp.pick = U.lp.pick || {}; return U.lp; };
const lpRange = (id, dflt) => { const n = lpN(lpU().range[id]); return [7, 30, 90, 365].indexOf(n) >= 0 ? n : dflt; };

/* ----- engine access: cached reads that never throw. null means "could not read". ----- */
const lpLife = () => (P.life && typeof P.life === 'object' ? P.life : null);
const lpHas = (name) => { const L = lpLife(); return !!(L && typeof L[name] === 'function'); };
async function lpRead(name, ...args) {
  const L = lpLife(); if (!L || typeof L[name] !== 'function') return null;
  const k = LP.v + '|' + name + '|' + JSON.stringify(args), hit = LP.m.get(k), now = Date.now();
  if (hit && now - hit.t < 30000) return hit.p;
  const p = (async () => {
    try { const r = await L[name](...args); if (r && !Array.isArray(r) && r.ok === false) { LP.err++; return null; } return r == null ? null : r; }
    catch (e) { LP.err++; return null; }
  })();
  LP.m.set(k, { t: now, p });
  if (LP.m.size > 240) LP.m.delete(LP.m.keys().next().value);
  p.then((r) => { if (r === null && LP.m.get(k) && LP.m.get(k).p === p) LP.m.delete(k); });
  return p;
}
const lpBump = () => { LP.v++; LP.m.clear(); };
function lpEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const date = okDate(e.date); if (!date) return null;
  const f = e.fields && typeof e.fields === 'object' ? e.fields : {}, tm = lpS(e.time);
  const text = lpS(e.text).trim();
  return { domain: lpS(e.domain), date, time: /^\d{1,2}:\d{2}$/.test(tm) ? tm : '', label: lpPlain(e.label) || '(no name)', text: text === '-' ? '' : lpPlain(text), fields: f, est: !!e.est || lpN(f.est) === 1, id: lpS(e.id).replace(/^\^/, ''), path: lpS(e.path), line: typeof e.line === 'number' ? e.line : -1 };
}
const lpCmp = (a, b) => (a.date === b.date ? (a.time < b.time ? -1 : a.time > b.time ? 1 : 0) : a.date < b.date ? -1 : 1);
async function lpEntries(domain, from, to) {
  const r = await lpRead('range', domain, from, to);
  if (!Array.isArray(r)) return null;
  return r.map(lpEntry).filter(Boolean).filter((e) => e.date >= from && e.date <= to && !lpBlockedEntry(e)).sort(lpCmp);
}
async function lpDayEntries(date) {
  const r = await lpRead('day', date); if (!r) return null;
  /* the engine returns { date, exists, sections: [{ domain, entries }], tiles }; an older shape had entries directly */
  const list = Array.isArray(r) ? r : Array.isArray(r.entries) ? r.entries : Array.isArray(r.sections) ? [].concat(...r.sections.map((s) => (s && Array.isArray(s.entries) ? s.entries.map((e) => Object.assign({ domain: s.domain }, e)) : []))) : [];
  return { entries: list.map(lpEntry).filter(Boolean).filter((e) => !lpBlockedEntry(e)).sort(lpCmp), rollups: r.rollups && typeof r.rollups === 'object' ? r.rollups : {} };
}
/* One number per day, oldest first, for the last n days (today included). Uses the engine's series; falls back to summing entries. */
async function lpSeries(domain, field, n, label) {
  const to = todayKey(), from = addDays(to, -(n - 1)), have = {};
  const r = await lpRead('series', domain, field, n);
  if (Array.isArray(r)) { r.forEach((p) => { if (p && okDate(p.date)) have[okDate(p.date)] = lpN(p.value); }); }
  else {
    const es = await lpEntries(domain, from, to); if (!es) return null;
    es.forEach((e) => { if (label && lpNorm(e.label) !== lpNorm(label)) return; const v = lpN(e.fields[field === 'Weight' || field === 'Sleep' || field === 'Water' ? 'value' : field]); have[e.date] = (have[e.date] || 0) + v; });
  }
  const out = []; for (let i = 0; i < n; i++) { const d = addDays(from, i); out.push({ date: d, value: lpN(have[d]) }); }
  return out;
}
/* Rows { k, v, n } sorted by value, from the engine's breakdown, or counted from entries when the engine has none. */
async function lpBreakdown(domain, from, to, by, entries, pick) {
  let r = await lpRead('breakdown', domain, from, to, by);
  if (r && !Array.isArray(r) && Array.isArray(r.rows)) r = r.rows; /* the engine wraps the rows with a title and a total */
  if (Array.isArray(r)) return r.map((x) => ({ k: lpS(x && (x.key != null ? x.key : x.label != null ? x.label : x.k)) || '(none)', v: lpN(x && (x.value != null ? x.value : x.v)), n: lpN(x && (x.count != null ? x.count : x.n)) })).filter((x) => x.v > 0 || x.n > 0).sort((a, b) => b.v - a.v);
  if (!entries) return null;
  const m = new Map();
  entries.forEach((e) => { const g = pick(e); if (g == null) return; const k = lpS(g.k) || '(none)', cur = m.get(k) || { k, v: 0, n: 0 }; cur.v += lpN(g.v); cur.n++; m.set(k, cur); });
  return Array.from(m.values()).sort((a, b) => b.v - a.v);
}

/* ----- opening an entry: the Daily note at the line it was logged on ----- */
function lpFmtMoment(date, fmt) {
  try { if (typeof window !== 'undefined' && typeof window.moment === 'function') return window.moment(D(date)).format(fmt); } catch (e) { /* the small formatter below */ }
  const d = D(date), M = MONTHS[d.getMonth()], W = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
  return String(fmt).replace(/YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd/g, (t) => ({ YYYY: date.slice(0, 4), YY: date.slice(2, 4), MMMM: M, MMM: M.slice(0, 3), MM: date.slice(5, 7), M: String(d.getMonth() + 1), DD: date.slice(8, 10), D: String(d.getDate()), dddd: W, ddd: W.slice(0, 3) }[t]));
}
async function lpDailyCfg() {
  if (LP.daily) return LP.daily;
  let c = { folder: '', format: 'YYYY-MM-DD' };
  try { const raw = await P.app.vault.adapter.read(normalizePath(P.app.vault.configDir + '/daily-notes.json')); const j = JSON.parse(raw); c = { folder: lpS(j.folder).trim(), format: lpS(j.format).trim() || 'YYYY-MM-DD' }; } catch (e) { /* the defaults stand */ }
  LP.daily = c; return c;
}
async function lpDailyPath(date) {
  const L = lpLife();
  try { if (L && typeof L.dailyPath === 'function') { const p = await L.dailyPath(date); if (typeof p === 'string' && p) return normalizePath(p); } } catch (e) { /* use the settings */ }
  const c = await lpDailyCfg(), name = lpFmtMoment(date, c.format).replace(/\.md$/, '') + '.md';
  return normalizePath((c.folder ? c.folder + '/' : '') + name);
}
function lpLineIn(text, e) {
  const ls = lpS(text).split(/\r?\n/);
  if (e.heading) { const hd = lpS(e.heading).toLowerCase(), i = ls.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#{1,6}\s+/, '').trim().toLowerCase() === hd); return i; }
  if (e.id) { const i = ls.findIndex((l) => l.indexOf('^' + e.id) >= 0); if (i >= 0) return i; }
  if (e.line >= 0 && e.line < ls.length) return e.line;
  const lab = lpS(e.label).toLowerCase();
  let i = ls.findIndex((l) => (e.time ? l.indexOf(e.time) >= 0 : true) && lab && l.toLowerCase().indexOf(lab) >= 0 && /·|\[\w+::/.test(l)); if (i >= 0) return i;
  i = ls.findIndex((l) => lab && l.toLowerCase().indexOf(lab) >= 0);
  return i;
}
/* e = a normalised entry or { path, date, id, line, label, time }. Opens the note and puts the cursor on the line. */
async function lpOpenAt(e) {
  try {
    let path = e.path ? normalizePath(e.path) : '';
    if (!path && e.domain === 'stash') { const hit = P.store.findNote('Where things are'); path = hit ? hit.path : ''; }
    if (!path) path = await lpDailyPath(e.date);
    let f = P.store.fileAt(path) || P.app.vault.getAbstractFileByPath(path);
    if (!f || !f.extension) { const base = path.split('/').pop().replace(/\.md$/, ''), hit = base ? P.store.findNote(base) : null; f = hit ? hit.file : null; }
    if (!f) { toast('The note for ' + lpDay(e.date || todayKey()) + ' does not exist, or was renamed or deleted'); return; }
    let line = 0;
    try { const i = lpLineIn(await P.app.vault.cachedRead(f), e); if (i > 0) line = i; } catch (x) { line = 0; }
    lpRememberSpot();
    await P.app.workspace.getLeaf(false).openFile(f, line ? { eState: { line } } : undefined);
    try { toast('Opened ' + lpDay(e.date || todayKey()), null, { label: 'Back to Life', run: () => openPageAnyhow('life') }); } catch (x) { /* no toast */ }
  } catch (x) { console.error(NAME() + ' could not open the entry', x); toast('Could not open that note'); }
}

/* The Life tab and how far the page was scrolled, so coming back from a Daily note lands in the same place. */
function lpScroller() {
  try { const b = Array.from(P.blocks || []).find((x) => x.page === 'life' && x.containerEl && x.containerEl.isConnected); let el = b && b.containerEl; while (el && el !== activeDocument.body) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el; el = el.parentElement; } } catch (e) { /* none */ }
  return null;
}
function lpRememberSpot() { try { const sc = lpScroller(); lpU().back = { tab: P.ui.tabs.life, y: sc ? sc.scrollTop : 0, at: Date.now() }; P.saveUi(); } catch (e) { /* the tab is kept anyway */ } }
function lpRestoreSpot() {
  const b = lpU().back; if (!b || Date.now() - b.at > 3600000 || b.tab !== P.ui.tabs.life) return;
  let n = 0; const tryIt = () => { const sc = lpScroller(); if (sc && sc.scrollHeight > b.y + sc.clientHeight - 4) { sc.scrollTop = b.y; delete lpU().back; return; } if (++n < 8) window.setTimeout(tryIt, 250); else delete lpU().back; };
  window.setTimeout(tryIt, 60);
}

/* ----- the assistant entry point: lifeOpenAssistant lives in 67-la-host.js (it opens the Life agent and puts the text in the box). ----- */

/* ----- async blocks: a section returns its holder at once and fills it when the reads come back ----- */
function lpErrBox(retry) {
  return h('div', { class: 'hub-lp-state', 'data-kind': 'err', role: 'status' }, h('b', { text: 'Could not read that just now' }),
    h('span', { class: 'hub-muted hub-small', text: 'Your notes are untouched. This can happen right after the app starts, or while a sync is running.' }),
    retry ? h('button', { class: 'hub-btn', text: 'Try again', onclick: retry }) : null);
}
function lpFill(host, build) {
  const run = async () => {
    host.empty(); host.append(h('div', { class: 'hub-lp-load', role: 'status', 'aria-busy': 'true' }, h('span', { class: 'hub-lp-pulse' }), h('span', { class: 'hub-muted hub-small', text: 'Reading your notes…' })));
    let out;
    try { out = await build(); } catch (e) { console.error(NAME() + ' Life page block failed', e); out = lpErrBox(() => { lpBump(); run(); }); }
    if (host.isConnected === false) return;
    host.empty(); add(host, out);
    if (typeof applyTips === 'function') applyTips(host);
  };
  run(); return host;
}
/* Shown when a domain has no entries at all: says what this is and how to start. */
function lpFirst(domain, example, icon) {
  return h('div', { class: 'hub-lp-state hub-lp-first', 'data-kind': 'first' }, ico(icon || 'spark'),
    h('b', { text: 'No ' + domain.toLowerCase() + ' logged yet' }),
    h('span', { class: 'hub-muted', text: 'Type what happened in the assistant, in plain words. Tap the example to start with it:' }),
    h('button', { class: 'hub-lp-ex hub-lp-exb', type: 'button', text: example, 'aria-label': 'Open the assistant with: ' + example, onclick: () => lifeOpenAssistant(example) }),
    h('span', { class: 'hub-muted hub-small', text: 'Each entry is saved as one line in that day\'s Daily note. This page then shows it here, with charts, and every row opens the line it came from.' }),
    h('button', { class: 'hub-btn pri', text: 'Try this example', onclick: () => lifeOpenAssistant(example) }));
}
/* Lines the built-in rules understand with no key (checked against the engine's first tier, and run offline). */
const LP_OFFLINE = [
  { dom: 'gym', say: 'Bench press 3 x 8 @ 60', what: 'a gym set' },
  { dom: 'money', say: 'spent 340 on lunch', what: 'a spend' },
  { dom: 'reminders', say: 'remind me tomorrow to call mom', what: 'a reminder' },
  { dom: 'lists', say: 'add milk and eggs to groceries', what: 'a list add' },
  { dom: 'body', say: 'weight 72.4', what: 'your weight' },
  { dom: 'stash', say: 'my passport is in the drawer', what: 'where you put something' }
];
const LP_NEEDKEY = 'walked 5000 steps and felt great';
function lpOfflineExamples() {
  const shown = LP_OFFLINE.filter((x) => lpDomShown(x.dom)).slice(0, 5);
  const row = (say, what, tip) => h('div', { class: 'hub-em-exrow' }, h('button', { class: 'hub-lp-ex hub-lp-exb', type: 'button', text: say, 'aria-label': 'Open the assistant with: ' + say, 'data-tip': tip, onclick: () => lifeOpenAssistant(say) }), h('span', { class: 'hub-em-tag', text: what }));
  return h('div', { class: 'hub-em-ex' },
    h('div', { class: 'hub-muted hub-small', text: 'These work with no key: built-in rules read them.' }),
    shown.map((x) => row(x.say, x.what, 'Opens the assistant with this line. Built-in rules understand it, so no key is needed.')),
    h('div', { class: 'hub-muted hub-small', text: 'This one needs a key: a sentence the rules cannot read is kept in ' + hubFolder() + '/Pending.md until you add one.' }),
    row(LP_NEEDKEY, 'needs a key', 'Opens the assistant with this line. Without a key it is saved to Pending and logged later.'));
}
const lpLifeWrites = () => h('p', { class: 'hub-muted hub-small hub-em-fine' }, 'Life writes into your Daily note, Reminders, list notes and Where things are. It asks first by default (see the Ask first button in the assistant), every change has Undo, and Read-only mode blocks it.');
const lpIdNote = () => h('p', { class: 'hub-muted hub-small hub-em-fine' }, 'Each line it writes ends in a short id such as ^l-ab12c and carries fields like [amount:: 340]. Chartroom uses them to find, total and undo entries, so leave them in place.');
const lpNoEngine = () => h('div', { class: 'hub-lp-state', 'data-kind': 'none' }, ico('clock'), h('b', { text: 'The Life engine is not running' }),
  h('span', { class: 'hub-muted', text: 'Habits and upkeep still work. Money, gym, weight, reminders, lists and stash need the Life engine, which starts with Chartroom. Try reloading Obsidian.' }));

/* ----- habits that tick themselves: life:changed names routines, we tick only the ones that exist, once per date, quietly ----- */
const lpIsFrom = (o) => !!(o && o.log && o.log.length && /^from life/i.test(lpS(o.log[0].note)));
function lpChip(o) { return lpIsFrom(o) ? h('span', { class: 'hub-chip', 'data-hue': 'sky', 'data-tip': 'The latest line for this routine was ticked from what you logged in Life', text: LP_FROM }) : null; }
async function lpHandle(payload) {
  const raw = payload && Array.isArray(payload.habits) ? payload.habits : [];
  if (!raw.length) return;
  if (!A1.ready) await a1Reload();
  const td = todayKey(), done = [];
  for (const it0 of raw) {
    const it = typeof it0 === 'string' ? { name: it0 } : it0;
    if (!it || typeof it.name !== 'string') continue;
    const want = it.name.trim().toLowerCase(); if (!want) continue;
    const o = A1.habits.find((x) => x.def && x.name.trim().toLowerCase() === want);
    if (!o) continue;
    const d = okDate(it.date) || okDate(payload.date) || td;
    if (d > td || o.log.some((x) => x.d === d)) continue; /* once per date: a line already there means nothing to do */
    const mark = o.key + '|' + d; if (LP.ticked.has(mark)) continue; LP.ticked.add(mark);
    const note = LP_FROM + (a1Clean(it.note) ? ': ' + a1Clean(it.note) : '');
    await a1LogHabit(o.name, d, note, null, true);
    const after = a1Find(o.key);
    if (after && after.log.some((x) => x.d === d)) done.push({ name: o.name, line: a1LogLine(d, o.name, note) });
  }
  if (!done.length) return;
  const names = done.map((x) => x.name);
  toast((names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]) + ' ticked from Life', async () => { for (const x of done) { LP.ticked.forEach((m) => { if (m.indexOf(x.name) >= 0) LP.ticked.delete(m); }); await a1Undo(x.line); } });
}
function lpOnChanged(payload) {
  lpBump();
  LP.q = LP.q.then(() => lpHandle(payload)).catch((e) => { console.error(NAME() + ' could not tick from Life', e); }).then(() => { try { if (lpOpenNow()) P.refresh(); } catch (e) { /* the page refreshes next time */ } });
}
const lpOpenNow = () => { try { return Array.from(P.blocks || []).some((b) => b.page === 'life' && b.containerEl && b.containerEl.isConnected); } catch (e) { return false; } };



function lpBoot() {
  try { P.registerEvent(P.app.workspace.on('life:changed', lpOnChanged)); } catch (e) { console.error(NAME() + ' could not listen for life:changed', e); }
  try { const clear = debounce(() => { LP.m.clear(); LP.v++; }, 500); P.registerEvent(P.app.vault.on('modify', clear)); } catch (e) { /* reads age out after thirty seconds anyway */ }
  try { const hp = (P.settings.hiddenPages || []); if (hp.indexOf('habits') >= 0 && hp.indexOf('life') < 0) { P.settings.hiddenPages = hp.filter((x) => x !== 'habits').concat('life'); P.savePlugin(); } } catch (e) { /* the page just stays visible */ }
  lpSyncOff();
  try { lpDailyBoot(); } catch (e) { console.error(NAME() + ' could not start the Daily note view', e); }
  try { P.addCommand({ id: 'open-life', name: 'Open Life', callback: () => openPageAnyhow('life') }); } catch (e) { /* the sidebar entry still works */ }
}

/* The Life tab bar has ten tabs: bring the active one into view, and fade whichever edge has more tabs behind it. */
function lpFitTabs(bar) {
  const fade = () => { try { bar.classList.toggle('fade-l', bar.scrollLeft > 4); bar.classList.toggle('fade-r', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 4); } catch (e) { /* no fade */ } };
  const go = () => { try { const on = bar.querySelector('.hub-tab.on'); if (on && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2); } catch (e) { /* stays at the start */ } fade(); };
  bar.addEventListener('scroll', fade, { passive: true });
  window.setTimeout(go, 0); window.setTimeout(go, 120);
}
