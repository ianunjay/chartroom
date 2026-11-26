/* ---------- People page, side pane, Keeping in touch, Timeline ----------
   Added to the live People page, nothing removed:
     1. A side pane beside the list: a search box, a Filter button (typed filter popover: type, org, project, relation, people-group or any
        other property of the person notes) and everyone who passes, grouped by who is due. Click a name to focus that person.
     2. Keeping in touch: how often (Weekly, Every 2 weeks, Monthly, Off or your own number), last met, next nudge, Plan to meet.
        It reuses the plugin's existing handling (34-people.js): cadence and last met live in Chartroom's own data (P.ui.people.rec), your notes
        only supply defaults (a cadence or last property), and Plan to meet writes the one property next_meet to the note after a confirm, with Undo.
        No new property is introduced.
     3. A Timeline of the notes that mention or link the person, grouped by month (the old Activity bar chart, as a real list). Also used on
        every note page, where the card used to be called Activity.
     4. A Timeline | Wall switch. Timeline is the page as it was (cards) with the pane; Wall is a grid of avatars, click one to focus it.
   The existing filter chips (Needs a catch-up, All people, Overdue, This week, No date yet) keep working and also filter the pane. */
const V8P_CADS = [[7, 'Weekly', 'Every 7 days'], [14, '2 wk', 'Every 14 days'], [30, 'Monthly', 'Every 30 days']];
function v8pS() {
  const U = P.ui, v = (U.v8p && typeof U.v8p === 'object' && !Array.isArray(U.v8p)) ? U.v8p : (U.v8p = {}); /* filled in place: every caller shares one object */
  const def = { pid: '', q: '', wall: false, list: false, things: { sort: 'new', layout: 'list' }, f: {}, extra: [], lib: { cat: '', ty: '' } }; Object.keys(def).forEach((k) => { if (v[k] === undefined) v[k] = def[k]; });
  if (!v.f || typeof v.f !== 'object' || Array.isArray(v.f)) v.f = {};
  if (!Array.isArray(v.extra)) v.extra = [];
  if (!v.lib || typeof v.lib !== 'object') v.lib = { cat: '', ty: '' };
  return v;
}
/* ----- the Timeline: notes that mention or link a note, grouped by month, newest first ----- */
function v8pTimelineGroups(notes) {
  const by = {};
  (notes || []).forEach((n) => { const d = noteDay(n) || n.cr || ''; const ym = d.slice(0, 7) || '0000-00'; (by[ym] = by[ym] || []).push({ n, d }); });
  return Object.keys(by).sort().reverse().map((ym) => {
    const items = by[ym].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.n.t.localeCompare(b.n.t)));
    const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1;
    return { ym, label: ym === '0000-00' ? 'No date' : MONTHS[m] + ' ' + y, items };
  });
}
function v8pTimeline(notes, o) {
  o = o || {};
  const groups = v8pTimelineGroups(notes), wrap = h('div', { class: 'v8p-tl' }), open = {}, FIRST = 4, PER = 6;
  const draw = () => {
    wrap.empty();
    groups.forEach((g, gi) => {
      if (gi >= FIRST && !open.__all) return;
      const lim = open[g.ym] ? 200 : PER, box = h('div', { class: 'v8p-tlm', 'data-ym': g.ym });
      box.append(h('div', { class: 'v8p-tlh' }, h('span', { class: 'v8p-tlt', text: g.label }), h('em', { text: String(g.items.length) })));
      const ul = h('div', { class: 'v8p-tll', role: 'list' });
      g.items.slice(0, lim).forEach(({ n, d }) => { const k = kindOf(n);
        ul.append(h('div', { class: 'v8p-tli', role: 'listitem' }, h('span', { class: 'v8p-tld', text: d ? d.slice(8, 10) : '', 'data-tip': d || 'No date' }), h('i', { class: 'v8p-tldot', 'data-hue': k.hue, 'aria-hidden': 'true' }),
          h('a', { class: 'hub-wl v8p-tla', role: 'link', tabindex: '0', text: n.t, 'data-tip': 'Open this note\'s page', onclick: (e) => openNode(n, e.currentTarget), onkeydown: (e) => { if (e.key === 'Enter') openNode(n, e.currentTarget); } }), h('span', { class: 'v8p-tlk hub-muted hub-small', text: k.name }))); });
      box.append(ul);
      if (g.items.length > lim) box.append(h('button', { type: 'button', class: 'hub-btn flat', text: 'Show ' + (g.items.length - lim) + ' more in ' + g.label, onclick: () => { open[g.ym] = true; draw(); } }));
      wrap.append(box);
    });
    if (groups.length > FIRST && !open.__all) wrap.append(h('button', { type: 'button', class: 'hub-btn flat', text: 'Show ' + (groups.length - FIRST) + ' earlier months', onclick: () => { open.__all = true; draw(); } }));
    if (!groups.length) wrap.append(h('div', { class: 'hub-muted hub-small', text: o.empty || 'Nothing mentions this yet.' }));
    applyTips(wrap);
  };
  draw();
  return wrap;
}
function v8pTimelineSection(rev, name) {
  const notes = rev.map((r) => r.n || r), tl = v8pTimeline(notes);
  const sec = section({ hue: 'teal', icon: 'clock', title: 'Timeline', count: notes.length + (notes.length === 1 ? ' note' : ' notes'), body: tl });
  sec.classList.add('v8p-tlsec'); sec.querySelector('.hd h2').setAttribute('data-tip', 'Notes that mention' + (name ? ' ' + name : ' this note') + ' or link to it, grouped by month, newest first. Same notes as Linked to.');
  return sec;
}

/* ----- the typed filter for the people pane ----- */
const V8P_PEOPLE_KEYS = [['ty', 'Type'], ['c', 'Category'], ['org', 'Org'], ['x:project', 'Project'], ['x:relation', 'Relation'], ['x:people-group', 'People group'], ['pe', 'People'], ['tp', 'Topics']];
const v8pPropName = (k) => { if (k === 'c') return 'Category'; if (k === 'ty') return 'Type'; if (k.slice(0, 2) === 'x:') { const w = k.slice(2).replace(/[_-]+/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); } return propLabel(k); };
/* The property codes worth offering: the usual ones that exist on person notes first, then any property with 2 to 40 values. */
function v8pPeopleKeys(notes) {
  const seen = {}; notes.forEach((n) => Object.keys(n.x || {}).forEach((k) => { (seen[k] = seen[k] || new Set()); (n.x[k] || []).forEach((v) => seen[k].add(v)); }));
  const xk = (code) => { const lo = code.slice(2).toLowerCase(), hit = Object.keys(seen).find((k) => k.toLowerCase() === lo); return hit ? 'x:' + hit : null; };
  const out = [];
  V8P_PEOPLE_KEYS.forEach(([code]) => { const c2 = code.slice(0, 2) === 'x:' ? xk(code) : code; if (c2 && notes.some((n) => vals(n, c2).length) && out.indexOf(c2) < 0) out.push(c2); });
  const more = Object.keys(seen).filter((k) => seen[k].size >= 1 && seen[k].size <= 40 && out.indexOf('x:' + k) < 0 && !/^(next_meet|cadence|keep_in_touch|birthday|last.*)$/i.test(k)).sort().map((k) => 'x:' + k);
  return { main: out, more };
}
const v8pFilterTotal = (V) => Object.keys(V.f).reduce((c, k) => c + (V.f[k] || []).length, 0);
/* Does a person pass the search box and the property filter? */
function v8pPeopleFilter(s, V) {
  V = V || v8pS();
  const q = (V.q || '').trim().toLowerCase();
  if (q) { const hay = [s.title].concat(s.n ? s.n.org.concat(s.n.ty, s.n.c) : []).join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
  for (const code in V.f) {
    const a = V.f[code]; if (!a || !a.length) continue;
    const have = s.n ? vals(s.n, code).map((x) => String(x).toLowerCase()) : [];
    if (!(a.indexOf(EMPTY) >= 0 && !have.length) && !a.some((x) => have.indexOf(String(x).toLowerCase()) >= 0)) return false;
  }
  return true;
}
function v8pFilterPop(p, again, redo) {
  const V = v8pS(), persons = peopleList().filter((s) => s.n).map((s) => s.n), ks = v8pPeopleKeys(persons), shown = ks.main.concat(V.extra.filter((k) => ks.main.indexOf(k) < 0));
  const toggle = (code, v) => { const a = V.f[code] || (V.f[code] = []), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); if (!a.length) delete V.f[code]; P.saveUi(); redo(); again(); };
  p.append(h('div', { class: 'hub-muted hub-small v8p-fnote', text: 'Show only people whose note has these values. Chips in the same row are OR, rows are AND.' }));
  shown.forEach((code) => {
    const m = {}; let empty = 0;
    persons.forEach((n) => { const v = vals(n, code); if (!v.length) empty++; v.forEach((x) => { m[x] = (m[x] || 0) + 1; }); });
    const keys = Object.keys(m).sort((a, b) => m[b] - m[a] || a.localeCompare(b)).slice(0, 14); (V.f[code] || []).forEach((v) => { if (keys.indexOf(v) < 0 && v !== EMPTY) keys.push(v); });
    if (!keys.length && !empty) return;
    p.append(h('h4', null, v8pPropName(code), V.extra.indexOf(code) >= 0 ? h('button', { class: 'hub-x', 'aria-label': 'Remove this filter row', text: '×', onclick: () => { V.extra.splice(V.extra.indexOf(code), 1); delete V.f[code]; P.saveUi(); redo(); again(); } }) : null),
      h('div', { class: 'hub-chips' }, keys.map((v) => h('button', { type: 'button', class: 'hub-tgl' + ((V.f[code] || []).indexOf(v) >= 0 ? ' on' : ''), 'aria-pressed': String((V.f[code] || []).indexOf(v) >= 0), text: v + ' ' + (m[v] || 0), onclick: () => toggle(code, v) })),
        empty ? h('button', { type: 'button', class: 'hub-tgl' + ((V.f[code] || []).indexOf(EMPTY) >= 0 ? ' on' : ''), text: EMPTY + ' ' + empty, onclick: () => toggle(code, EMPTY) }) : null));
  });
  const more = ks.more.filter((k) => shown.indexOf(k) < 0);
  if (more.length) p.append(h('h4', { text: 'More' }), h('select', { 'aria-label': 'Filter by another property', onchange: (e) => { if (e.target.value) { V.extra.push(e.target.value); P.saveUi(); again(); } } }, h('option', { value: '', text: 'Filter by another property…' }), more.map((k) => h('option', { value: k, text: propLabel(k) }))));
  p.append(h('button', { type: 'button', class: 'hub-btn', text: 'Clear all', onclick: () => { V.f = {}; P.saveUi(); redo(); again(); } }));
}

/* ----- Keeping in touch ----- */
const v8pCadLabel = (s) => (s.paused ? 'Off' : (V8P_CADS.find((c) => c[0] === s.cad) || [0, 'Every ' + s.cad + ' days'])[1]);
function v8pSetCad(s, days) {
  if (days === 0) { stopReminding(s); return; }
  recEdit(s.id, (r) => { r.cad = days; delete r.skipTo; delete r.paused; }, s.title + ' is now every ' + daysWord(days) + '.');
}
function v8pNextWord(s) {
  if (s.paused) return { t: 'Reminders are off', tip: 'Choose Weekly, 2 wk or Monthly to switch them back on' };
  if (s.snoozed) return { t: 'Back on ' + shortDate(s.snooze), tip: 'Snoozed until then' };
  if (s.d === null) return { t: 'Set a last met date first', tip: 'There is no date yet, so no nudge is due' };
  if (s.quiet) return { t: 'It\'s been a while', tip: 'It was due ' + daysWord(-s.d) + ' ago. Snooze, then Start fresh, restarts the rhythm' };
  if (s.d < 0) return { t: shortDate(s.due) + ' · ' + daysWord(-s.d) + ' late', tip: 'The next nudge was due on ' + shortDate(s.due) };
  return { t: shortDate(s.due) + (s.d === 0 ? ' · today' : ' · in ' + daysWord(s.d)), tip: 'The next nudge is on ' + shortDate(s.due) };
}
function v8pKeepCard(s) {
  const segs = V8P_CADS.map(([d, l, tip]) => h('button', { type: 'button', class: (!s.paused && s.cad === d ? 'on' : ''), 'aria-pressed': String(!s.paused && s.cad === d), 'data-tip': tip + '. Saved in Chartroom, your note is not changed.', text: l, onclick: () => v8pSetCad(s, d) }));
  const custom = !s.paused && !V8P_CADS.some((c) => c[0] === s.cad);
  segs.push(h('button', { type: 'button', class: s.paused ? 'on' : '', 'aria-pressed': String(!!s.paused), 'data-tip': 'No reminders for ' + s.title + ' until you choose a rhythm again', text: 'Off', onclick: () => v8pSetCad(s, 0) }));
  const nx = v8pNextWord(s), mp = s.n ? meetPlanned(s) : null;
  const cell = (k, v, tip) => h('div', { class: 'v8p-kv' }, h('span', { class: 'k', text: k }), h('div', { class: 'v', 'data-tip': tip || null }, v));
  const body = h('div', { class: 'v8p-keepbody' },
    h('div', { class: 'v8p-keeprow' }, h('span', { class: 'v8p-kl', text: 'How often' }), h('div', { class: 'hub-seg v8p-cad' }, segs),
      h('button', { type: 'button', class: 'hub-btn flat' + (custom ? ' on' : ''), text: custom ? 'Every ' + s.cad + ' days' : 'Custom…', 'data-tip': 'Choose any number of days from 1 to 3650', onclick: () => changeCadence(s) })),
    h('div', { class: 'v8p-kgrid' },
      cell('Last met', h('span', null, s.last ? rel(s.last) + ' (' + shortDate(s.last) + ')' : 'no date yet', ' ', h('button', { type: 'button', class: 'hub-btn flat', text: 'Set…', 'data-tip': 'Pick the day you last met. It starts the clock and does not count as a catch-up', onclick: () => askLastMet(s) })), 'From your last Caught up, or a last property on the note'),
      cell('Next nudge', h('span', { text: nx.t }), nx.tip),
      cell('Plan to meet', s.n ? meetChip(s, 'Pick a date') : h('span', { class: 'hub-muted', text: '–' }), mp ? 'A date you planned (next_meet on the note)' : 'Adds next_meet to the note after you confirm. Undo is offered')),
    h('div', { class: 'hub-muted hub-small v8p-keepnote', text: 'The rhythm and the last met date are kept in Chartroom. Your note only supplies a default (a cadence or last property). Plan to meet is the one thing written to the note: next_meet, after you confirm.' }));
  const sec = section({ hue: s.hue, icon: 'clock', title: 'Keeping in touch', count: v8pCadLabel(s), body });
  sec.classList.add('v8p-keep'); sec.querySelector('.hd h2').setAttribute('data-tip', 'How often you want to see ' + s.title + ', when you last did, and when the next nudge is');
  return sec;
}
function v8pKeepChip(s) {
  const V = v8pS(); if (V.pid === s.id && !V.list) return null;
  return h('button', { type: 'button', class: 'hub-chip v8p-keepchip', 'data-hue': 'sky', 'aria-label': 'Keeping in touch with ' + s.title, 'data-tip': 'Open Keeping in touch for ' + s.title + ': how often, last met, next nudge and Plan to meet, plus their Timeline', onclick: () => v8pFocus(s) }, ico('clock'), v8pCadLabel(s));
}

/* ----- the side pane and the Wall ----- */
function v8pRowHue(s) { return s.hue; }
function v8pPaneList(live, V) {
  const out = live.filter((s) => v8pPeopleFilter(s, V)), grp = [['Overdue', (s) => s.over && !s.quiet], ['Due this week', (s) => s.d !== null && s.d >= 0 && s.d <= 7], ['Later', (s) => s.d !== null && s.d > 7], ['No date yet', (s) => s.d === null], ['It\'s been a while', (s) => s.quiet]];
  const seen = new Set(), groups = grp.map(([l, f]) => ({ l, list: out.filter((s) => !seen.has(s.id) && f(s) && seen.add(s.id)) })).filter((g) => g.list.length);
  return { all: out, groups };
}
function v8pPane(live, shownIds, V, onChange, o) {
  o = o || {};
  const pane = h('aside', { class: 'v8p-pane', 'aria-label': 'People' }), list = h('div', { class: 'v8p-plist', role: 'list' });
  const draw = () => {
    list.empty(); if (onChange) onChange();
    const r = v8pPaneList(live.filter((s) => shownIds.has(s.id)), V);
    r.groups.forEach((g) => {
      list.append(h('div', { class: 'v8p-pgh' }, g.l, h('em', { text: String(g.list.length) })));
      g.list.forEach((s) => list.append(h('button', { type: 'button', role: 'listitem', class: 'v8p-prow' + (V.pid === s.id ? ' on' : ''), 'data-pid': s.id, 'aria-current': V.pid === s.id ? 'true' : null, 'data-tip': s.title + ': click for keeping in touch and the timeline, double click to open the note', onclick: () => { if (o.onPick) { o.onPick(s); return; } if (s.n) twiceOpen(s.n, () => v8pFocus(s)); else v8pFocus(s); } }, /* one click: the person view in Chartroom; two clicks: the note */
        h('span', { class: 'hub-rgw hub-pring v8p-pav', 'data-hue': s.hue }, progressRing(s.pct, 36), h('span', { class: 'av', text: initialOf(s.title) })),
        h('span', { class: 'v8p-pt' }, h('b', { text: s.title }), h('small', { text: (s.n && (s.n.org[0] || s.n.ty[0])) || (s.last ? 'last ' + rel(s.last) : 'no date yet') })),
        h('span', { class: 'v8p-pd', 'data-hue': s.hue, text: s.d === null ? '' : s.d < 0 ? (s.quiet ? '' : -s.d + ' d late') : s.d === 0 ? 'today' : 'in ' + s.d + ' d' }))));
    });
    if (!r.all.length) list.append(h('div', { class: 'hub-muted hub-small v8p-pempty', text: V.q || v8pFilterTotal(V) ? 'Nobody matches the search or the filter.' : 'Nobody here.' }));
    applyTips(list);
  };
  const n = v8pFilterTotal(V);
  const fbtn = h('button', { type: 'button', class: 'hub-btn v8p-pfilter' + (n ? ' on' : ''), 'aria-label': 'Filter people by property' + (n ? ' (' + n + ' on)' : ''), 'data-tip': 'Filter people by their note\'s properties: type, org, project, relation, people group or any other', onclick: (e) => pop(e.currentTarget, (p, again) => v8pFilterPop(p, again, () => { P.saveUi(); draw(); const b = pane.querySelector('.v8p-pfilter'); if (b) { const c = v8pFilterTotal(V); b.classList.toggle('on', !!c); const old = b.querySelector('b'); if (old) old.remove(); if (c) b.append(h('b', { text: String(c) })); } })) }, ico('filter'), 'Filter', n ? h('b', { text: String(n) }) : null);
  const sb = h('label', { class: 'hub-search v8p-psearch' }, ico('search'), h('input', { type: 'search', 'data-tip': 'Type to filter the people in the pane', placeholder: 'Find a person', 'aria-label': 'Find a person', value: V.q || '', oninput: (e) => { V.q = e.target.value; P.saveUi(); draw(); } }));
  pane.append(h('div', { class: 'v8p-ptb' }, sb, fbtn), list);
  draw();
  return pane;
}
function v8pWall(live, V) {
  const grid = h('div', { class: 'v8p-wall', role: 'list' });
  live.forEach((s) => grid.append(h('button', { type: 'button', role: 'listitem', class: 'v8p-wtile', 'data-hue': s.hue, 'data-tip': s.title + (s.last ? ', last met ' + rel(s.last) : ', no date yet') + '. Click to focus.', onclick: () => v8pFocus(s) },
    h('span', { class: 'hub-rgw hub-pring', 'data-hue': s.hue }, progressRing(s.pct, 64), h('span', { class: 'av', text: initialOf(s.title) })), h('b', { text: s.title }), h('small', { text: s.d === null ? 'no date yet' : s.d < 0 ? (s.quiet ? 'it\'s been a while' : -s.d + ' d late') : s.d === 0 ? 'due today' : 'in ' + s.d + ' d' }))));
  if (!live.length) grid.append(h('div', { class: 'hub-empty', text: 'Nobody matches the search or the filter.' }));
  return grid;
}
function v8pFocus(s) { const V = v8pS(); V.pid = s.id; V.wall = false; V.list = false; P.saveUi(); P.refresh(); }
/* ----- the person hub: cover, avatar, pills, to-dos ----- */
function v8pTodos(s) {
  const nm = s.title.toLowerCase(), out = [];
  try { scanVaultTasks().forEach((t) => { if (t.state !== 'open' || out.length >= 4) return; if ((s.n && t.n === s.n) || String(t.text).toLowerCase().indexOf(nm) >= 0) out.push(t); }); } catch (e) { /* no tasks */ }
  return out;
}
function v8pHub(B, s) {
  const hue = s.hue, bd = birthdayOf(s), n = s.n, box = h('section', { class: 'v8p-hub', 'data-hue': hue });
  box.append(h('div', { class: 'v8p-cover', 'aria-hidden': 'true' }, h('span', { class: 'bigl', text: initialOf(s.title) })));
  const nameLink = n ? h('a', { class: 'hub-wl v8p-nm', role: 'link', tabindex: '0', text: s.title, 'data-nv': '1', 'data-tip': 'Click for this view, double click to open the note', onclick: () => twiceOpen(n, () => P.refresh()), onkeydown: (e) => { if (e.key === 'Enter') openNote(n); } }) : h('span', { class: 'v8p-nm', text: s.title });
  const sub = n ? [n.org[0], n.ty[0] || n.c[0]].filter(Boolean).join(' · ') : '';
  box.append(h('div', { class: 'v8p-hubhd' }, h('span', { class: 'v8p-hav' }, personRing(s, 72)),
    h('div', { class: 'v8p-who' }, h('h2', null, nameLink, n ? v8sEditButton(n) : null), h('div', { class: 'hub-muted' }, sub || (s.last ? 'last met ' + rel(s.last) : 'no date yet'))),
    h('div', { class: 'acts' }, doneBtn(s, 'Caught up', { pri: true, text: true }), snoozeMenu(s))));
  const pills = h('div', { class: 'hub-chips v8p-pills' });
  if (s.over || (s.d !== null && s.d <= 7)) pills.append(h('span', { class: 'hub-chip v8p-catch', 'data-hue': s.over ? 'rose' : 'butter', 'data-tip': 'Time to catch up: ' + (s.over ? 'past your rhythm' : 'due within a week'), text: 'Catch up' }));
  pills.append(dueChip(s));
  if (bd) pills.append(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Next birthday ' + bd.date, text: bd.in === 0 ? 'Birthday today' : 'Birthday in ' + daysWord(bd.in) }));
  if (n) { n.c.slice(0, 2).concat(n.ty.slice(0, 2)).forEach((t) => pills.append(h('span', { class: 'hub-chip', 'data-hue': hashHue(t), text: t }))); const rel2 = n.x && Object.keys(n.x).find((k) => k.toLowerCase() === 'relation'); if (rel2 && n.x[rel2][0]) pills.append(h('span', { class: 'hub-chip', 'data-hue': 'sage', text: n.x[rel2][0] })); }
  box.append(pills);
  const td = v8pTodos(s);
  if (td.length) box.append(h('div', { class: 'hub-chips v8p-todos' }, h('span', { class: 'hub-small hub-muted', text: 'To do' }), td.map((t) => h('span', { class: 'hub-chip v8p-todo', 'data-hue': 'sky', 'data-tip': 'An open task that names ' + s.title + (t.n ? ' in ' + t.n.t : ''), text: clip(String(t.text), 36) + (t.due ? ' ' + shortDate(t.due) : '') }))));
  const pc = personCard(B, s); ['.hub-pask', '.hub-foot'].forEach((q) => { const e = pc.querySelector(q); if (e) box.append(e); });
  return box;
}
/* ----- Things we did: linked notes by type, with counts, sort and layout ----- */
function v8pThings(s) {
  const V = v8pS(), T = V.things, rev = s.n ? linkedTo(s.n).map((r) => r.n) : [], typeOf = (m) => m.ty[0] || m.pc || 'Note', cnt = {};
  rev.forEach((m) => { cnt[typeOf(m)] = (cnt[typeOf(m)] || 0) + 1; });
  const types = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b)).slice(0, 6);
  let tab = types.indexOf(V.tab) >= 0 ? V.tab : 'all';
  const wrap = h('div', { class: 'v8p-things' }), body = h('div', { class: 'v8p-thbody' });
  const draw = () => {
    wrap.empty(); body.empty();
    const tabs = h('div', { class: 'v8p-thtabs', role: 'tablist' }, [['all', 'All', rev.length]].concat(types.map((t) => [t, t, cnt[t]])).map(([k, l, c]) => h('button', { type: 'button', role: 'tab', class: 'v8p-thtab' + (tab === k ? ' on' : ''), 'aria-selected': String(tab === k), onclick: () => { tab = k; V.tab = k; draw(); } }, l, h('em', { text: String(c) }))));
    const ctl = h('div', { class: 'v8p-thctl' }, seg([{ v: 'new', l: 'Newest' }, { v: 'old', l: 'Oldest' }, { v: 'az', l: 'A to Z' }], T.sort, (v) => { T.sort = v; P.saveUi(); draw(); }), seg([{ v: 'list', l: '', i: 'list' }, { v: 'cards', l: '', i: 'cards' }], T.layout, (v) => { T.layout = v; P.saveUi(); draw(); }));
    ctl.querySelectorAll('.hub-seg')[1].querySelectorAll('button').forEach((b, i) => { b.setAttribute('data-tip', i ? 'Cards' : 'List'); b.setAttribute('aria-label', i ? 'Cards' : 'List'); });
    wrap.append(h('div', { class: 'v8p-thhead' }, tabs, ctl), body);
    let list = rev.filter((m) => tab === 'all' || typeOf(m) === tab);
    list = list.slice().sort((a, b) => (T.sort === 'az' ? a.t.localeCompare(b.t) : T.sort === 'old' ? (noteDay(a) < noteDay(b) ? -1 : 1) : (noteDay(a) < noteDay(b) ? 1 : -1)));
    const item = (m) => { const k = kindOf(m), a = h('a', { class: 'hub-wl v8p-tha', role: 'link', tabindex: '0', text: m.t, 'data-nv': '1', 'data-tip': 'Click to open its Chartroom view, double click for the note', onclick: () => v8sNoteClick(m, a), onkeydown: (e) => { if (e.key === 'Enter') v8sNoteClick(m, a); } });
      return h('div', { class: 'v8p-thi', role: 'listitem' }, h('span', { class: 'ic', 'data-hue': k.hue }, ico(k.icon)), h('div', { class: 'tx' }, a, h('small', { class: 'hub-muted', text: typeOf(m) })), h('span', { class: 'hub-muted hub-small v8p-thd', text: shortDate(noteDay(m)) }), v8sEditButton(m)); };
    body.className = 'v8p-thbody ' + (T.layout === 'cards' ? 'cards' : 'list'); body.setAttribute('role', 'list');
    list.slice(0, 24).forEach((m) => body.append(item(m)));
    if (!list.length) body.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing links to ' + s.title + ' yet.' }));
    if (list.length > 24) body.append(h('div', { class: 'hub-muted hub-small', text: 'Showing 24 of ' + list.length + '. The Timeline below has them all.' }));
    applyTips(wrap);
  };
  draw();
  const sec = section({ hue: 'sky', icon: 'link', title: 'Things we did', count: rev.length ? rev.length + ' notes' : null, body: wrap });
  sec.classList.add('v8p-thsec'); sec.querySelector('.hd h2').setAttribute('data-tip', 'Notes that link to ' + s.title + ', by type. Pick a tab, sort, or switch between list and cards');
  return sec;
}
/* The people pane as data and DOM, for any page or the sidebar to reuse: P.v8pPeoplePane({ onPick, search, filter }) */
function v8pPeoplePane(o) {
  o = o || {}; const V = v8pS(), live = peopleList().filter((s) => !s.hidden).sort(byDue), ids = new Set(live.map((s) => s.id));
  if (o.search != null) V.q = String(o.search);
  const data = v8pPaneList(live, V);
  return { groups: data.groups, all: data.all, query: V.q, filters: V.f, filterCount: v8pFilterTotal(V), matches: (s) => v8pPeopleFilter(s, V), openFilter: (btn, redraw) => pop(btn, (p, again) => v8pFilterPop(p, again, redraw || (() => {}))), el: () => v8pPane(live, ids, V, o.onChange || null, { onPick: o.onPick }) };
}
HubPlugin.prototype.v8pPeoplePane = v8pPeoplePane;
function v8pPeopleToggle() {
  const V = v8pS();
  return seg([{ v: 'tl', l: 'Cards', i: 'list', tip: 'People as cards. Click a name to open their page' }, { v: 'wall', l: 'Wall', i: 'cards', tip: 'People as a wall of avatars. Click one to focus it' }], V.wall ? 'wall' : 'tl', (v) => { V.wall = v === 'wall'; V.list = false; V.pid = ''; P.saveUi(); P.refresh(); });
}
TIPS.push({ sel: '.v8p-prow', tip: 'Focus this person' }, { sel: '.v8p-wtile', tip: 'Focus this person' }, { sel: '.v8p-pgh', tip: 'Who is due, grouped' });
