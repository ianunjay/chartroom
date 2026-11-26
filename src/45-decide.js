/* ---------- Decide: let your own logs choose ----------
   A preset is a handful of plain rules over one type of note (Dinner = restaurants rated 8 or more, not visited in two weeks). The pool is every
   note of that type; each one is in or out by the rules, and the ones that are in get a score from their rating and how long it has been.
   No AI, nothing hidden: hover any dot to see why a note is out, and the top three show how they scored. Presets live in Chartroom's data
   (P.ui.decide). Notes are only read.

   P.ui.decide = { cur: preset id, seed: number, presets: [{ id, name, type, icon, statuses[], minRating, skipDays, repeat: 'once'|'window'|'any', cities[], w: { rating, fresh }, note }], city: 'Port Alder' (home city, optional) } */
const DECIDE_DEFAULTS = [
  { id: 'dinner', name: 'Dinner', type: 'Restaurant', icon: 'fork', statuses: [], minRating: 8, skipDays: 14, w: { rating: 60, fresh: 40 }, note: 'Places you rated highly and have not been to lately.' },
  { id: 'movie', name: 'Movie night', type: 'Film', icon: 'film', statuses: ['to watch'], minRating: 0, skipDays: 0, repeat: 'once', w: { rating: 30, fresh: 70 }, note: 'Films still on your to-watch list, newest additions first.' },
  { id: 'read', name: 'What to read', type: 'Book', icon: 'book', statuses: ['to read', 'reading'], minRating: 0, skipDays: 0, repeat: 'once', w: { rating: 30, fresh: 70 }, note: 'Books you are reading or plan to read.' }
];
const clampN = (v, lo, hi, d) => { const n = Number(v); return isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };
function normPreset(x) {
  const w = x.w && typeof x.w === 'object' ? x.w : {}, r = clampN(w.rating, 0, 100, 50);
  return { id: x.id, name: String(x.name || 'Preset').slice(0, 40), type: String(x.type || '').slice(0, 40), icon: ICONS[x.icon] ? x.icon : 'dice', statuses: (Array.isArray(x.statuses) ? x.statuses : []).filter((s) => typeof s === 'string' && s).slice(0, 12),
    minRating: clampN(x.minRating, 0, 10, 0), skipDays: clampN(x.skipDays, 0, 60, 0), repeat: ['once', 'window', 'any'].indexOf(x.repeat) >= 0 ? x.repeat : 'window', cities: (Array.isArray(x.cities) ? x.cities : []).filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim().slice(0, 40)).slice(0, 8),
    w: { rating: r, fresh: 100 - r }, note: String(x.note || '').slice(0, 160) };
}
function initDecideData() {
  const U = P.ui, d = U.decide = Object.assign({ cur: 'dinner', seed: 0, presets: null }, U.decide);
  if (d.presets !== null && !Array.isArray(d.presets)) d.presets = null;
  if (Array.isArray(d.presets)) { const seen = new Set(); d.presets = d.presets.filter((x) => x && typeof x === 'object' && typeof x.id === 'string' && !seen.has(x.id) && seen.add(x.id)).map(normPreset); if (!d.presets.length) d.presets = null; }
  if (!isFinite(d.seed) || d.seed < 0) d.seed = 0;
  d.city = typeof d.city === 'string' ? d.city.trim().slice(0, 40) : '';
}
const decideData = () => P.ui.decide;
function decidePresets() { const d = decideData(); if (!d.presets) { d.presets = DECIDE_DEFAULTS.map((x) => normPreset(x)); P.saveUi(); } return d.presets; }
function curPreset() { const ps = decidePresets(), d = decideData(); return ps.find((x) => x.id === d.cur) || ps[0]; }
const lastText = (day) => { const r = rel(day); return r === 'today' || r === 'yesterday' ? 'logged ' + r : r.replace(/ ago$/, '') + ' since'; };
const CLOSED_RX = /^(closed|shut|permanently closed|archived|dropped|skipped|never again)$/i;

/* ----- the rules ----- */
/* City rule. The home city (Choose for me page, "Where you are") plus any cities a preset also includes. A note is in when it has no place at all, or when its place, loc, location or city value, or its title, names one of those cities. With no home city set the rule is off. */
const decideCities = (pr) => [decideData().city].concat(pr.cities || []).map((c) => String(c || '').trim().toLowerCase()).filter(Boolean);
function noteInCity(n, cities) {
  if (!cities.length) return true;
  const vals = []; ['place', 'loc', 'location', 'city'].forEach((k) => noteVals(n, k).forEach((v) => vals.push(String(v).replace(/\[\[|\]\]/g, '').toLowerCase())));
  if (!vals.length) return true;
  const blob = vals.join(' | ') + ' | ' + String(n.t || '').toLowerCase();
  return cities.some((c) => blob.indexOf(c) >= 0);
}
const decideNotes = (pr) => { const t = typeNorm(pr.type); return P.store.notes().filter((n) => !isOwnFile(n.path) && n.ty.some((x) => typeNorm(x) === t)); };
/* The types in your vault, most used first, so a preset can be pointed at whatever you call things. */
function vaultTypes() {
  const m = new Map();
  P.store.notes().forEach((n) => { if (isOwnFile(n.path) || isPerson(n)) return; n.ty.forEach((x) => { const t = typeNorm(x); if (!t) return; const e = m.get(t) || { name: x, n: 0 }; e.n++; m.set(t, e); }); });
  return [...m.values()].sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
}
const statusesOf = (list) => { const m = new Map(); list.forEach((n) => { if (n.s) m.set(n.s.toLowerCase(), n.s); }); return [...m.values()]; };
/* Every note of the preset's type, each with whether it is in and, if not, the one rule that took it out. */
function pickPool(pr) {
  const notes = decideNotes(pr), td = todayKey(), have = statusesOf(notes).map((s) => s.toLowerCase()), want = pr.statuses.map((s) => s.toLowerCase());
  const live = want.filter((s) => have.indexOf(s) >= 0), skipped = want.length > 0 && !live.length, wR = pr.w.rating, wF = pr.w.fresh;
  const cities = decideCities(pr);
  const pool = notes.map((n) => {
    const r = (typeof g1RatingFor === 'function' ? g1RatingFor(n) : noteRating(n)), st = (n.s || '').toLowerCase(), day = noteDay(n), age = Math.max(0, dayDiff(td, day));
    let why = '', rule = '';
    if (CLOSED_RX.test(n.s || '')) { why = 'marked ' + n.s.toLowerCase(); rule = 'closed'; }
    else if (live.length && live.indexOf(st) < 0) { why = 'status is ' + (n.s || 'empty'); rule = 'status'; }
    else if (pr.minRating && (r == null || r < pr.minRating)) { why = r == null ? 'not rated yet' : 'rated ' + r + ', under ' + pr.minRating; rule = 'rating'; }
    else if (!noteInCity(n, cities)) { why = 'in another city (' + (notePlace(n) || 'no place') + ')'; rule = 'city'; }
    else if (pr.repeat === 'once' && okDate(noteVals(n, logRole('date'))[0])) { why = 'already logged ' + rel(day); rule = 'once'; }
    else if (pr.repeat !== 'any' && pr.repeat !== 'once' && pr.skipDays && age < pr.skipDays) { why = 'logged ' + rel(day); rule = 'recent'; }
    const fresh = Math.min(1, age / 90), ratePart = (r == null ? 7 : r) / 10, sc = (ratePart * wR + fresh * wF) / ((wR + wF) || 1);
    return { n, why, rule, sc: Math.round(sc * 100), r, day, age, ratePart: Math.round(ratePart * 100), freshPart: Math.round(fresh * 100), place: notePlace(n), cost: noteCost(n) };
  });
  pool.skippedStatus = skipped; return pool;
}
function pickNow(pr) {
  const pool = pickPool(pr), ok = pool.filter((x) => !x.why).sort((a, b) => b.sc - a.sc || (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) || (a.n.t < b.n.t ? -1 : 1));
  const win = ok.length ? ok[decideData().seed % Math.min(3, ok.length)] : null;
  return { pool, ok, win, skippedStatus: pool.skippedStatus };
}
/* The pool as a short sentence for an empty state: how many fell out and why. */
function whyOut(pool) {
  const c = {}; pool.forEach((x) => { if (x.rule) c[x.rule] = (c[x.rule] || 0) + 1; });
  const lab = { closed: 'marked closed', status: 'the wrong status', rating: 'rated too low or not rated', recent: 'logged too recently', city: 'in another city', once: 'already logged once' };
  return Object.keys(c).map((k) => c[k] + ' ' + lab[k]).join(', ');
}
function typeHue(type) { const k = logKinds().find((x) => kindTypes(x).indexOf(typeNorm(type)) >= 0); return k ? k.hue : hashHue(typeNorm(type) || 'x'); }

/* ----- the pick, shared by the page and Home ----- */
function mringEl(sc, size, hue, tip) {
  const w = h('span', { class: 'hub-mring', 'data-hue': hue, 'data-tip': tip }, progressRing(sc / 100, size), h('b', { class: 'pc', text: String(sc) }), h('small', { class: 'hub-mlb', text: 'match' }));
  w.setCssProps({ '--sz': size + 'px' }); return w;
}
function pickHero(pr, res, o) {
  o = o || {}; const hue = typeHue(pr.type), win = res.win, body = h('div', { class: 'hub-hero2' + (o.compact ? ' compact' : '') });
  if (!win) return decideEmpty(pr, res, o);
  const x = win, chips = [];
  if (x.r != null) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Your rating from the note', text: x.r + '/10' })); else chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'No rating in the note. It is scored as a 7 so it can still come up.', text: 'unrated' }));
  if (x.place) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'teal', 'data-tip': 'The place property of the note', text: x.place }));
  chips.push(h('span', { class: 'hub-chip', 'data-hue': 'sage', 'data-tip': 'Time since you last logged it. Longer scores higher so favourites do not repeat every week.', text: lastText(x.day) }));
  if (x.cost != null) chips.push(h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'From the cost property of the note', text: 'about ' + fmtNum(x.cost) }));
  const another = h('button', { class: 'hub-btn pri', disabled: res.ok.length < 2 ? true : null, 'data-tip': res.ok.length < 2 ? 'Only one note qualifies, so there is no other idea' : 'The next best of the top three. Nothing is saved.', onclick: () => { decideData().seed++; P.saveUi(); P.refresh(); } }, ico('dice'), 'Another idea');
  const viewKey = d1KindKey(pr.type), seeAll = LENSES[viewKey] && P.ui.lensKey !== viewKey ? h('button', { class: 'hub-btn flat', 'data-tip': 'Browse every ' + pr.type.toLowerCase() + ' in Library, Views', onclick: (e) => { P.ui.lensKey = viewKey; P.ui.tabs.library = 'views'; closeNodeState(); P.saveUi(); const b = blockFor(e.currentTarget); if (b) b.go('library'); else openPageTab('library', 'views'); } }, 'See all in Views') : null;
  const openView = (e) => nvTitleOpen(x.n, e && e.currentTarget, true);
  body.append(h('div', { class: 'tx' }, h('div', { class: 'hub-eyebrow', text: pr.name }), h('a', { class: 'nm hub-wl', role: 'link', tabindex: '0', text: x.n.t, 'data-tip': 'Open this note in Chartroom, with its properties, preview and linked notes', onclick: (e) => { e.stopPropagation(); openView(e); }, onkeydown: (e) => { if (e.key === 'Enter') { e.stopPropagation(); openView(e); } } }), h('div', { class: 'hub-chips hub-gap2' }, chips),
    o.compact ? null : h('p', { class: 'hub-muted hub-herop', text: (pr.note ? pr.note + ' ' : '') + res.ok.length + ' of ' + res.pool.length + ' qualify. This is the best match, picked from the top three so it changes when you ask again.' }),
    h('div', { class: 'hub-chips hub-gap2' }, another, h('button', { class: 'hub-btn', 'data-tip': 'Open the note in Obsidian, like any other note', onclick: (e) => { e.stopPropagation(); openNote(x.n); } }, ico('ext'), 'Open as a note'), o.rules ? h('button', { class: 'hub-btn flat', 'data-tip': 'Open Choose for me, where the rules are sliders', onclick: (e) => { e.stopPropagation(); o.rules(); } }, 'Change the rules') : null, seeAll)),
  mringEl(x.sc, o.compact ? 76 : 100, hue, 'Match score out of 100. Rating counts ' + pr.w.rating + '%, time since last time counts ' + pr.w.fresh + '%. Here: rating ' + x.ratePart + ', freshness ' + x.freshPart + '.'));
  body.classList.add('hub-nv-pick'); body.setAttribute('role', 'group');
  body.addEventListener('click', (e) => { if (e.target.closest('button, a, input, select')) return; openView(e); });
  return body;
}
function decideEmpty(pr, res, o) {
  const box = h('div', { class: 'hub-dempty' });
  if (!res.pool.length) {
    const ts = vaultTypes().slice(0, 6);
    add(box, [h('div', { class: 'hub-muted', text: 'No notes have the type "' + pr.type + '" yet, so there is nothing to choose from.' }),
      ts.length ? h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Types in your vault. Pick the one this preset should use:' }) : h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Log a few ' + pr.type.toLowerCase() + 's on the Capture page, Log tab, and they will appear here.' }),
      ts.length ? h('div', { class: 'hub-chips' }, ts.map((t) => h('button', { class: 'hub-tgl', text: t.name + ' ' + t.n, 'data-tip': 'Use notes with the type ' + t.name + ' for ' + pr.name, onclick: () => { pr.type = t.name; P.saveUi(); P.refresh(); } }))) : null]);
  } else {
    const why = whyOut(res.pool);
    add(box, [h('div', { class: 'hub-muted', text: 'Nothing matches the rules right now.' + (why ? ' Out: ' + why + '.' : '') }), h('div', { class: 'hub-muted hub-small hub-gap2', text: 'Loosen a rule with the sliders' + (o.compact ? ' in Decide.' : ' on the right.') }),
      o.rules ? h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn', 'data-tip': 'Open Decide, where the rules are sliders', onclick: o.rules }, 'Change the rules')) : null]);
  }
  return box;
}

/* ----- the page ----- */
class PresetModal extends Modal {
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const name = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Brunch, Podcast, Weekend trip', 'aria-label': 'Name of the preset', 'data-tip': 'What you are choosing for' });
    const types = vaultTypes(), sel = h('select', { 'aria-label': 'Which notes to choose from', 'data-tip': 'The type of note this preset picks from' }, types.map((t) => h('option', { value: t.name, text: t.name + ' (' + t.n + ')' })));
    const own = h('input', { type: 'text', class: 'hub-askin', placeholder: 'or type a name', 'aria-label': 'Type of note, typed', 'data-tip': 'A type that no note has yet' });
    const go = () => {
      const nm = name.value.trim(), ty = own.value.trim() || sel.value || ''; if (!nm) { toast('Name the preset first'); name.focus(); return; } if (!ty) { toast('Choose or type a type of note'); return; }
      const ps = decidePresets(), id = 'p-' + Date.now().toString(36); ps.push(normPreset({ id, name: nm, type: ty, icon: 'dice', statuses: [], minRating: 0, skipDays: 0, w: { rating: 50, fresh: 50 }, note: 'Your own rules.' }));
      decideData().cur = id; decideData().seed = 0; P.saveUi(); P.refresh(); this.close(); toast('Added "' + nm + '". Set its rules on the right.');
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'New preset' }), h('div', { class: 'hub-muted hub-small', text: 'A preset is a set of rules over one type of note. It is kept in Chartroom\'s data and changes no note.' }), h('label', { class: 'hub-fld2' }, h('span', { text: 'Name' }), name),
      types.length ? h('label', { class: 'hub-fld2' }, h('span', { text: 'Choose from notes of type' }), sel) : null, h('label', { class: 'hub-fld2' }, h('span', { text: types.length ? 'Or another type' : 'Type of note' }), own),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add preset', 'data-tip': 'Creates the preset with open rules', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', 'data-tip': 'Close without adding', onclick: () => this.close() }))]);
    window.setTimeout(() => name.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
function ruleRow(label, tip, o) {
  const out = h('b', { text: o.fmt(o.val) }), inp = h('input', { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step || 1), value: String(o.val), 'aria-label': label, 'data-tip': tip });
  inp.addEventListener('input', () => { out.textContent = o.fmt(Number(inp.value)); });
  inp.addEventListener('change', () => o.set(Number(inp.value)));
  return h('div', { class: 'hub-rulerow' }, h('span', { class: 'lb', 'data-tip': tip, text: label }), inp, out);
}
/* Repeat rule: once (never again after it is logged), window (not within N days), any (favourites may come back). */
function repeatRow(pr, sv) {
  const opts = [['once', 'Once', 'Never offered again once it has a log date. For films, trips, things you do one time'], ['window', 'After a while', 'Not offered again until the number of days below has passed'], ['any', 'Any time', 'Favourites may come back whenever they score well']];
  const row = h('div', { class: 'hub-rulewide' }, h('span', { class: 'lb', 'data-tip': 'Whether something you already logged can be chosen again', text: 'Can repeat?' }));
  const chips = h('div', { class: 'hub-chips' });
  opts.forEach(([v, l, tip]) => chips.append(h('button', { type: 'button', class: 'hub-tgl' + (pr.repeat === v ? ' on' : ''), 'aria-pressed': String(pr.repeat === v), text: l, 'data-tip': tip, onclick: () => { pr.repeat = v; sv(); } })));
  row.append(chips); return row;
}
/* Home city and extra cities: only notes with no place, or a place in these cities, are chosen. */
function cityRows(pr, sv) {
  const D2 = decideData(), out = [];
  const home = h('input', { type: 'text', class: 'hub-askin hub-cityin', value: D2.city || '', placeholder: 'For example Port Alder', 'aria-label': 'Home city', 'data-tip': 'Notes whose place or location names a different city are left out. Notes with no place are kept. Empty means no city rule' });
  home.addEventListener('change', () => { D2.city = home.value.trim().slice(0, 40); sv(); });
  out.push(h('div', { class: 'hub-rulewide' }, h('span', { class: 'lb', 'data-tip': 'Used by every preset', text: 'Where you live' }), home));
  const chips = h('div', { class: 'hub-chips' });
  (pr.cities || []).forEach((c) => chips.append(h('button', { type: 'button', class: 'hub-tgl on', 'aria-pressed': 'true', text: c + ' ×', 'data-tip': 'Stop including ' + c, onclick: () => { pr.cities = pr.cities.filter((x) => x !== c); sv(); } })));
  const more = h('input', { type: 'text', class: 'hub-askin hub-cityin', placeholder: 'Add a city, press Enter', 'aria-label': 'Also include another city', 'data-tip': 'For trips: this preset also chooses from this city' });
  more.addEventListener('keydown', (e) => { if (e.key === 'Enter' && more.value.trim()) { pr.cities = (pr.cities || []).concat([more.value.trim().slice(0, 40)]).slice(0, 8); sv(); } });
  chips.append(more);
  out.push(h('div', { class: 'hub-rulewide' }, h('span', { class: 'lb', 'data-tip': 'Other cities this preset may choose from', text: 'Also include' }), chips));
  return out;
}
function decideRules(pr, res) {
  const sv = () => { P.saveUi(); P.refresh(); }, body = h('div', { class: 'hub-rules' });
  body.append(ruleRow('Minimum rating', 'Anything rated lower is left out. Unrated notes are left out when this is above 0.', { min: 0, max: 10, val: pr.minRating, fmt: (v) => (v ? String(v) : 'any'), set: (v) => { pr.minRating = v; sv(); } }),
    repeatRow(pr, sv),
    pr.repeat === 'window' ? ruleRow('Skip if done in the last', 'Skip anything you logged within this many days, so favourites do not repeat every week.', { min: 0, max: 60, val: pr.skipDays, fmt: (v) => v + 'd', set: (v) => { pr.skipDays = v; sv(); } }) : activeDocument.createDocumentFragment(),
    ruleRow('Rating vs time since', 'How much your rating counts compared with how long it has been since you last logged it. 100% means rating only.', { min: 0, max: 100, step: 5, val: pr.w.rating, fmt: (v) => v + '%', set: (v) => { pr.w = { rating: v, fresh: 100 - v }; sv(); } }));
  body.append(...cityRows(pr, sv));
  const notes = decideNotes(pr), have = statusesOf(notes), all = have.concat(pr.statuses.filter((s) => !have.some((x) => x.toLowerCase() === s.toLowerCase())));
  if (all.length) {
    const chips = h('div', { class: 'hub-chips' }), on = (s) => pr.statuses.some((x) => x.toLowerCase() === s.toLowerCase());
    all.forEach((s) => chips.append(h('button', { type: 'button', class: 'hub-tgl' + (on(s) ? ' on' : ''), 'aria-pressed': String(on(s)), text: s + (have.some((x) => x.toLowerCase() === s.toLowerCase()) ? '' : ' (none yet)'), 'data-tip': 'Only choose notes with this status. With none ticked, every status is allowed.', onclick: () => { pr.statuses = on(s) ? pr.statuses.filter((x) => x.toLowerCase() !== s.toLowerCase()) : pr.statuses.concat(s); sv(); } })));
    body.append(h('div', { class: 'hub-rulewide' }, h('span', { class: 'lb', 'data-tip': 'Limit the pool to notes with these statuses', text: 'Only these statuses' }), chips));
    if (res.skippedStatus) body.append(h('div', { class: 'hub-muted hub-small', text: 'None of your ' + pr.type.toLowerCase() + ' notes has the status "' + pr.statuses.join('" or "') + '", so that rule is skipped for now.' }));
  } else if (pr.statuses.length) body.append(h('div', { class: 'hub-muted hub-small', text: 'This preset wants the status "' + pr.statuses.join('" or "') + '", but none of these notes has a status yet, so that rule is skipped.' }));
  const types = vaultTypes(), sel = h('select', { 'aria-label': 'Type of note for ' + pr.name, 'data-tip': 'Which type of note this preset chooses from. Notes need the type property.', onchange: () => { pr.type = sel.value; sv(); } });
  (types.some((t) => typeNorm(t.name) === typeNorm(pr.type)) ? types : types.concat([{ name: pr.type, n: 0 }])).forEach((t) => sel.append(h('option', { value: t.name, text: t.name + ' (' + t.n + ')', selected: typeNorm(t.name) === typeNorm(pr.type) ? true : null })));
  body.append(h('div', { class: 'hub-rulewide' }, h('span', { class: 'lb', text: 'Choose from notes of type' }), sel));
  const ps = decidePresets(), foot = h('div', { class: 'hub-chips hub-gap2' });
  foot.append(h('button', { class: 'hub-btn', 'data-tip': 'Rename this preset', onclick: () => new AskModal(P.app, { title: 'Rename the preset', value: pr.name, placeholder: 'Name', cta: 'Rename', onSubmit: (v) => { pr.name = v.slice(0, 40); sv(); } }).open() }, 'Rename'));
  if (ps.length > 1) foot.append(h('button', { class: 'hub-btn', 'data-tip': 'Remove this preset. It never touches your notes. Undo is offered.', onclick: () => { const at = ps.indexOf(pr); ps.splice(at, 1); decideData().cur = ps[0].id; P.saveUi(); P.refresh(); toast('Removed the preset "' + pr.name + '".', () => { ps.splice(Math.min(at, ps.length), 0, pr); decideData().cur = pr.id; P.saveUi(); P.refresh(); }); } }, 'Remove preset'));
  body.append(foot);
  return section({ hue: 'butter', icon: 'sliders', title: 'The rules', body, tour: 'drules' });
}
function pageDecide(B) {
  const D2 = decideData(), ps = decidePresets(), pr = curPreset(), res = pickNow(pr), hue = typeHue(pr.type), p = h('div', { class: 'hub-page hub-decidepage' });
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'The picker: let your own logs decide. Each kind view in Library, Views has a Choose for me button that uses these rules' }), h('h1', { class: 'hub-title', text: 'Choose for me' })), h('span', { class: 'hub-muted hub-small', text: 'Plain rules over your own notes. No AI.' })));
  const tabs = h('div', { class: 'hub-tabbar hub-presettabs', role: 'tablist', 'data-tour': 'tabs-decide' }, ps.map((x) => h('button', { class: 'hub-tab' + (x.id === pr.id ? ' on' : ''), role: 'tab', 'aria-selected': String(x.id === pr.id), 'data-tip': x.note || 'Rules for choosing ' + x.type.toLowerCase() + 's', onclick: () => { if (x.id !== pr.id) { D2.cur = x.id; D2.seed = 0; P.saveUi(); P.refresh(); } } }, ico(x.icon), x.name)),
    h('button', { class: 'hub-tab', 'data-tip': 'Make your own preset for any type of note, such as Brunch or Podcast', onclick: () => new PresetModal(P.app).open() }, ico('plus'), 'New preset'));
  p.append(tabs, d1DecideKindLink(B, pr));
  const hero = section({ hue, icon: 'dice', title: 'Your pick', count: res.pool.length ? res.ok.length + ' of ' + res.pool.length + ' qualify' : null, body: pickHero(pr, res, {}), tour: 'dpick' });
  const sorted = res.pool.slice().sort((a, b) => (!a.why - !b.why) * -1 || b.sc - a.sc);
  const dots = h('div', { class: 'hub-pool', 'data-hue': hue });
  sorted.forEach((x) => dots.append(h('button', { type: 'button', class: 'hub-dot' + (x.why ? ' x' : '') + (res.win && res.win.n.path === x.n.path ? ' w' : ''), 'aria-label': x.n.t + (x.why ? ' is out: ' + x.why : ' qualifies, score ' + x.sc), 'data-tip': x.n.t + (x.why ? ' is out: ' + x.why : ' qualifies, score ' + x.sc + '. Click to open its Chartroom view.'), onclick: (e) => nvTitleOpen(x.n, e.currentTarget, true) })));
  const poolSec = section({ hue: 'stone', icon: 'cards', title: 'The pool', count: res.pool.length + ' note' + (res.pool.length === 1 ? '' : 's') + ' of type ' + pr.type, tour: 'dpool',
    body: res.pool.length ? [dots, h('div', { class: 'hub-foot' }, h('span', { text: 'Filled dot: qualifies. Dashed: filtered out by a rule. Hover any dot for the reason.' }))] : h('div', { class: 'hub-muted', text: 'Nothing to show until a note has the type ' + pr.type + '.' }) });
  const rank = h('div', { class: 'hub-ranks' });
  res.ok.slice(0, 3).forEach((x, i) => { const bar = h('span', { class: 'hub-sbar', 'data-hue': hue, 'data-tip': 'Match score ' + x.sc + ' of 100: rating part ' + x.ratePart + ' at ' + pr.w.rating + '%, freshness part ' + x.freshPart + ' at ' + pr.w.fresh + '%' }, h('i')); bar.firstChild.setCssProps({ '--v': x.sc + '%' });
    rank.append(h('div', { class: 'hub-rank' }, h('span', { class: 'no', text: String(i + 1) }), h('div', { class: 'tx' }, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: x.n.t, 'data-tip': 'Open this note in Chartroom', onclick: (e) => nvTitleOpen(x.n, e.currentTarget, true), onkeydown: (e) => { if (e.key === 'Enter') nvTitleOpen(x.n, e.currentTarget, true); } }), h('div', { class: 'hub-muted hub-small', text: (x.r != null ? 'rated ' + x.r + ' · ' : 'unrated · ') + 'logged ' + rel(x.day) })), bar, h('b', { text: String(x.sc) }))); });
  if (!res.ok.length) rank.append(h('div', { class: 'hub-muted', text: 'No candidates.' }));
  const why = section({ hue: 'sage', icon: 'list', title: 'Why this one', count: 'top three', body: rank });
  p.append(h('div', { class: 'hub-cols hub-dcols' }, h('div', { class: 'hub-colmain' }, hero, poolSec, why), h('div', { class: 'hub-colside' }, decideRules(pr, res))));
  p.append(h('div', { class: 'hub-pull' }, 'Presets are plain rules saved with Chartroom. A note is in the pool when its type matches, and out when a rule says so. The best three by score are in the ranking and Another idea steps through them. ', h('b', { text: 'Your notes are only read.' })));
  return p;
}

/* ----- Home: Tonight ----- */
function homeTonightSection(B) {
  const ps = decidePresets(), pr = curPreset(), res = pickNow(pr), hue = typeHue(pr.type);
  const pick = seg(ps.map((x) => ({ v: x.id, l: x.name })), pr.id, (v) => { decideData().cur = v; decideData().seed = 0; P.saveUi(); P.refresh(); });
  pick.querySelectorAll('button').forEach((b, i) => b.setAttribute('data-tip', ps[i].note || 'Choose for: ' + ps[i].name));
  return section({ hue, icon: 'dice', title: 'Tonight', count: res.win ? res.ok.length + ' qualify' : null, ctl: pick, body: [pickHero(pr, res, { compact: true, rules: () => B.go('decide') }), h('div', { class: 'hub-foot' }, h('span', { text: 'Rules only, from your own logs' }), h('a', { class: 'hub-link', text: 'Choose for me', 'data-tip': 'Open the Choose for me page: the pool, the top three and the rules', onclick: () => B.go('decide') }))] });
}
(function addDecidePage() {
  const at = PAGE_DEFS.findIndex((x) => x[0] === 'people');
  PAGE_DEFS.splice(at + 1, 0, ['decide', 'Choose for me', 'dice', 'butter', 'Life']);
  PAGE_FN.decide = pageDecide;
  const hi = HOME_REG.findIndex((r) => r.id === 'reading');
  HOME_REG.splice(hi + 1, 0, { id: 'tonight', label: 'Tonight', col: 'side', tip: 'A suggestion from your own logs: dinner, a film or a book, chosen by plain rules. Pick the preset here, change the rules in Decide.', build: (B) => homeTonightSection(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
})();
