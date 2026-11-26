/* ---------- Gym revamp, the tab (prefix g) ----------
   Life > Gym has four tabs: Workout (pick or start, log set by set, optional live timers), History, Muscles and Records. Any exercise name opens a drawer.
   lpGymTab (66-lp-parts.js) calls gGymTab(). Every change inside a row repaints only that row, so a number you are typing is never replaced under your finger. */
ICONS.v8gup = '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>';
ICONS.v8gtrophy = '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2 2 0 0 0 2 4M16 6h3a2 2 0 0 1-2 4"/><path d="M12 13v4M9 20h6M10 17h4"/>';
const G_TIP = {
  e1: 'Estimated one-rep max (Epley): weight × (1 + reps ÷ 30). One rep counts as the weight itself. It is a guess, and less reliable above about 12 reps.',
  pr: 'A record: heavier than your best weight for this exercise, or a higher estimated 1RM. Worked out from your logged lines each time you look. It is never stored, so deleting a line fixes it.',
  live: 'Shows a session clock and starts a rest timer when you tick a set. Timers only run while this page is open: if you leave, they catch up from the clock when you come back, but no beep or buzz can fire while the page is closed.',
  muscles: 'A set counts 1 for the main muscle and 0.5 for each helper muscle.'
};
const gBtn = (label, o) => { o = o || {}; return h('button', { class: 'hub-btn' + (o.pri ? ' pri' : '') + (o.flat ? ' flat' : '') + (o.cls ? ' ' + o.cls : ''), type: 'button', 'data-tip': o.tip || null, 'aria-label': o.aria || null, disabled: o.disabled ? 'true' : null, onclick: o.on }, o.icon ? ico(o.icon) : null, label ? h('span', { text: label }) : null); };
const gKg = (w) => (w > 0 ? gwR(w) + ' kg' : 'bodyweight');
const gSets = (sets) => gwFmtSets(sets);
const gShort = (d) => D(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const gAdd = (e, ...k) => { add(e, k); return e; };
const gEmpty = (t) => h('div', { class: 'hub-muted hub-small v8g-none', text: t });

/* ================= the tab ================= */
function gGymTab() {
  const host = lpTabHost('gym'); host.classList.add('v8g-host');
  return lpFill(host, async () => {
    if (!lpLife()) return [lpTop('gym', { log: false }), lpNoEngine()];
    const off = await lpOff('gym'); if (off) return [lpTop('gym', { log: false }), off];
    const D = await gLoad(); if (!D) return [lpTop('gym', { log: false }), lpErrBox(() => { lpBump(); P.refresh(); })];
    return gShell(D);
  });
}
const G_TABS = [['workout', 'Workout', 'Pick or start a workout and log it set by set'], ['history', 'History', 'Past sessions on a month calendar'], ['muscles', 'Muscles', 'Weekly sets per muscle'], ['records', 'Records', 'Your best weight, estimated 1RM and best set for each exercise']];
function gShell(D) {
  const g = gU(), root = h('div', { class: 'v8g' }), bar = h('div', { class: 'hub-tabbar hub-presettabs v8g-tabs', role: 'tablist' }), body = h('div', { class: 'v8g-body' }), rest = gMakeRestBar();
  const ctx = { D, root, body, rest, paint: null };
  const R = { workout: gWorkoutTab, history: gHistoryTab, muscles: gMusclesTab, records: gRecordsTab };
  ctx.paint = () => {
    bar.empty(); const s = gSess();
    G_TABS.forEach(([v, l, tip]) => bar.append(h('button', { class: 'hub-tab' + (v === g.tab ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(v === g.tab), 'data-tip': tip, onclick: () => { if (g.tab !== v) { g.tab = v; gSave(); ctx.paint(); } } }, l, v === 'workout' && s ? h('em', { text: s.started && g.prefs.live ? 'live' : 'open' }) : null)));
    body.empty(); body.append(R[g.tab](ctx)); gPaintRest(rest, s, Date.now()); applyTips(root);
  };
  root.append(bar, body, rest); G.ctx = ctx; ctx.paint(); if (gSess() && g.prefs.live) gEnsureTick();
  return root;
}

/* ================= Workout ================= */
function gWorkoutTab(ctx) {
  const D = ctx.D, root = h('div', { class: 'v8g-wk' }), s = gSess();
  gAdd(root, gPrStrip(ctx), gLiveBar(ctx), s ? gSessionView(ctx, s) : gStartCard(ctx));
  return root;
}
/* recent records, small */
function gPrStrip(ctx) {
  const D = ctx.D, ev = gPrEvents(D.list).filter((e) => gIsNew(e.date, D.to, 30)).reverse(), seen = new Set(), list = [];
  ev.forEach((e) => { const k = gKey(e.name); if (!seen.has(k) && list.length < 4) { seen.add(k); list.push(e); } });
  if (!list.length) return null;
  return h('div', { class: 'v8g-prs' }, h('span', { class: 'hub-faint hub-small', text: 'Recent PRs' }), list.map((e) => h('button', { class: 'hub-chip v8g-prchip', type: 'button', 'data-hue': 'butter', 'data-tip': G_TIP.pr, onclick: () => gOpenDrawer(ctx, e.name) }, ico('v8gtrophy'), e.name + ' ' + gwR(e.w) + ' kg × ' + e.reps + ' · ' + gShort(e.date))));
}
/* the optional live mode: a switch, and its few settings when on */
function gLiveBar(ctx) {
  const g = gU(), p = g.prefs, on = p.live, wrap = h('div', { class: 'v8g-live' + (on ? ' on' : '') });
  const tg = (label, key, tip) => h('button', { class: 'hub-tgl' + (p[key] ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': String(!!p[key]), 'data-tip': tip, text: label, onclick: () => { p[key] = !p[key]; gSave(); ctx.paint(); } });
  wrap.append(h('button', { class: 'hub-tgl v8g-livetgl' + (on ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': String(on), 'data-tip': G_TIP.live, onclick: () => { p.live = !p.live; if (p.live) gEnsureTick(); gSave(); ctx.paint(); } }, ico('clock'), 'Live timers'),
    h('span', { class: 'hub-faint hub-small v8g-livenote', text: on ? 'Session clock and a rest timer after each ticked set. Only counts while this page is open.' : 'Optional. Off: just fill in sets and log. On: session clock and rest timers.' }));
  if (on) {
    wrap.append(h('span', { class: 'v8g-rpre' }, h('span', { class: 'hub-faint hub-small', text: 'Rest' }), G_RESTS.map((n) => h('button', { class: 'hub-chip v8g-rb' + (p.rest === n ? ' on' : ''), type: 'button', 'data-tip': 'Default rest after a set: ' + n + ' seconds', text: n + 's', onclick: () => { p.rest = n; gSave(); ctx.paint(); } }))),
      tg('Beep', 'beep', 'A short beep when the rest ends. Off by default. Works only while this page is open.'), tg('Buzz', 'vibrate', 'Vibrate when the rest ends, on phones that allow it. Off by default. Works only while this page is open.'));
  }
  return wrap;
}
/* no session yet: pick a workout, repeat last time, or start empty */
function gStartCard(ctx) {
  const D = ctx.D, td = D.to, picks = h('div', { class: 'v8g-picks' });
  const go = (name, rows, started) => { gStartFrom(D, name, rows, started); ctx.paint(); };
  D.ws.forEach((w) => { const last = gwLastDone(w, D.H); picks.append(h('div', { class: 'v8g-pick' }, h('div', { class: 'v8g-pk-h' }, h('b', { text: w.name }), h('span', { class: 'hub-chip', 'data-hue': 'sage', text: w.ex.length + (w.ex.length === 1 ? ' exercise' : ' exercises') })),
    h('div', { class: 'hub-muted hub-small v8g-pk-e', text: w.ex.map((e) => e.name).join(', ') || 'No exercises yet' }), h('div', { class: 'hub-faint hub-small', text: last ? 'Last done ' + gwAgo(last, td) : 'Not logged yet' }),
    h('div', { class: 'v8g-pk-b' }, gBtn('Start', { pri: true, icon: 'play', disabled: !w.ex.length, tip: 'Opens the workout with last time\'s numbers filled in and starts the clock', on: () => go(w.name, w.ex, true) }), gBtn('Just log', { tip: 'Opens the same list without starting a clock, for logging after the fact', disabled: !w.ex.length, on: () => go(w.name, w.ex, false) }), gBtn('Edit', { flat: true, on: () => gwOpenEdit(w) })))); });
  picks.append(h('div', { class: 'v8g-pick' }, h('div', { class: 'v8g-pk-h' }, h('b', { text: 'Empty workout' })), h('div', { class: 'hub-muted hub-small v8g-pk-e', text: 'Add exercises as you go. Search your own, or create a new one.' }), h('div', { class: 'v8g-pk-b' }, gBtn('Start', { pri: true, icon: 'play', on: () => go('', [], true) }), gBtn('Just log', { on: () => go('', [], false) }))));
  if (D.H.lastRows.length) picks.append(h('div', { class: 'v8g-pick' }, h('div', { class: 'v8g-pk-h' }, h('b', { text: 'Repeat last time' }), h('span', { class: 'hub-chip', 'data-hue': 'stone', text: lpDay(D.H.last) })),
    h('div', { class: 'hub-muted hub-small v8g-pk-e', text: Array.from(new Set(D.H.lastRows.map((r) => r.name))).join(', ') }), h('div', { class: 'hub-faint hub-small', text: (gDayName(D, D.H.last) || 'Last session') + ' · ' + D.H.lastRows.length + ' exercises' }),
    h('div', { class: 'v8g-pk-b' }, gBtn('Start', { pri: true, icon: 'repeat', tip: 'The same exercises with exactly last time\'s numbers, which you can change', on: () => go(gDayName(D, D.H.last), D.H.lastRows, true) }), gBtn('Just log', { on: () => go(gDayName(D, D.H.last), D.H.lastRows, false) }))));
  picks.append(h('button', { class: 'v8g-pick add', type: 'button', 'data-tip': 'Name it, pick exercises and default sets, reps and weight. Saved in Workouts.md', onclick: () => gwOpenEdit(null) }, ico('plus'), h('b', { text: 'New saved workout' })));
  return lpCard({ hue: 'sage', icon: 'play', title: 'Start a workout', note: 'Pick one of your workouts, repeat last time, or start empty. Numbers are filled in from the last time you did each exercise; change anything that is different today.' }, picks);
}

/* ----- the open session ----- */
function gSessionView(ctx, s) {
  const D = ctx.D, g = gU(), live = g.prefs.live, wrap = h('div', { class: 'v8g-sess' }), cards = new Map();
  const stats = h('div', { class: 'v8g-stats' });
  const updStats = () => {
    const st = gStats(s); let prs = 0; s.rows.forEach((r, ri) => r.sets.forEach((x, k) => { if (x.done && gRowPR(D.rec.get(gKey(r.name)), s.rows, ri, k).any) prs++; }));
    stats.empty(); gAdd(stats, gStat(st.done + ' / ' + st.total, 'sets done'), gStat(lpFmt(st.vol) + ' kg', 'volume so far'), gStat(st.ex + ' / ' + st.rows, 'exercises'), gStat(String(prs), prs === 1 ? 'PR this session' : 'PRs this session', prs ? 'pr' : ''),
      live && s.started ? h('span', { class: 'v8g-stat v8g-clk', 'data-tip': 'Time since you pressed Start workout' }, h('b', { class: 'v8g-clock', text: gClock(Date.now() - s.started) }), h('em', { text: 'session clock' })) : null);
    stats.append(h('span', { class: 'v8g-sp' }), gSelDay(s));
  };
  const repaint = () => { ctx.paint(); };
  /* head: name and Start */
  const nm = h('input', { type: 'text', class: 'v8g-in v8g-wname', value: s.name || '', placeholder: 'Workout name (optional)', 'aria-label': 'Workout name' }); nm.addEventListener('input', () => { s.name = nm.value; gSave(); });
  const head = h('div', { class: 'v8g-sh' }, nm, s.started ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Started ' + new Date(s.started).toTimeString().slice(0, 5) }) : gBtn('Start workout', { pri: true, icon: 'play', tip: 'Starts the clock. With Live timers on, ticking a set also starts a rest timer', on: () => { s.started = Date.now(); gSave(); gEnsureTick(); repaint(); } }));
  wrap.append(head, stats);
  const ul = h('ul', { class: 'v8g-rows' }), cb = { updStats, cards, rebuild: null };
  const rebuildAll = () => { ul.empty(); cards.clear(); s.rows.forEach((r, ri) => { const li = gExCard(ctx, s, ri, cb); cards.set(r.id, li); ul.append(li); }); if (!s.rows.length) ul.append(h('li', { class: 'v8g-emptyrow' }, gEmpty('No exercises yet. Add the first one below.'))); };
  cb.rebuild = () => { rebuildAll(); updStats(); };
  const refreshCard = (row) => { const old = cards.get(row.id), idx = s.rows.indexOf(row); if (old && old.isConnected && idx >= 0) { const n = gExCard(ctx, s, idx, cb); old.replaceWith(n); cards.set(row.id, n); } };
  rebuildAll(); updStats();
  wrap.append(ul);
  /* add exercise */
  const add = gCombo(ctx, s, (name) => { const row = gAddRow(D, s, name); if (!row) return; cb.rebuild(); gAskMuscle(ctx, row, () => refreshCard(row)); const last = ul.lastElementChild; if (last && last.scrollIntoView) { try { last.scrollIntoView({ block: 'nearest' }); } catch (e) { /* no scroll */ } } });
  wrap.append(h('div', { class: 'v8g-addrow' }, add));
  /* notes and finish */
  const note = h('textarea', { class: 'v8g-note', rows: '2', placeholder: 'How did it feel? Stays with this session on this device; it is not written to the daily note.', 'aria-label': 'Session note' }); note.value = s.note || ''; note.addEventListener('input', () => { s.note = note.value; gSave(); });
  const any = s.rows.some((r) => r.sets.some((x) => x.done));
  const fin = gBtn('Finish and log', { pri: true, icon: 'check', tip: 'Writes one line per exercise to the day\'s Daily note, through the Life engine, with Undo. If any set is ticked, only ticked sets are logged; if none is, every set as written.', on: async (ev) => { const b = ev.currentTarget; if (b.disabled) return; b.disabled = true; const ok = await gFinish(D, s); if (ok) { P.refresh(); } else b.disabled = false; } });
  wrap.append(h('div', { class: 'v8g-fin' }, note, h('div', { class: 'v8g-fin-b' }, fin,
    gBtn('Save as workout', { flat: true, tip: 'Keep these exercises in your saved workouts', on: () => { const ex = s.rows.filter((r) => String(r.name).trim()).map((r) => ({ name: r.name, sets: r.sets.map((x) => ({ reps: x.reps, w: x.w })) })); if (!ex.length) { toast('Add an exercise first.'); return; } new GwEditModal(P.app, { w: { name: s.name || '', ex }, names: Array.from(D.names.values()), fresh: true }).open(); } }),
    gBtn('Discard', { flat: true, tip: 'Throws this session away. You get an Undo', on: () => { const keep = JSON.parse(JSON.stringify(s)); g.session = null; gSave(); repaint(); toast('Discarded the workout.', () => { g.session = keep; gSave(); if (G.ctx) G.ctx.paint(); }); } }),
    h('span', { class: 'hub-faint hub-small v8g-finnote', text: any ? 'Only ticked sets are logged.' : 'Nothing ticked: every set is logged as written.' }))));
  return wrap;
}
const gStat = (v, l, c) => h('span', { class: 'v8g-stat' + (c ? ' ' + c : '') }, h('b', { text: v }), h('em', { text: l }));
function gSelDay(s) {
  const sel = h('select', { class: 'v8g-in v8g-day', 'aria-label': 'Day to log it on' }); [['0', 'Today'], ['1', 'Yesterday'], ['2', '2 days ago'], ['3', '3 days ago']].forEach(([v, l]) => sel.append(h('option', { value: v, text: l })));
  sel.value = String(s.ago || 0); sel.addEventListener('change', () => { s.ago = Number(sel.value) || 0; gSave(); }); return sel;
}

/* ----- one exercise card ----- */
function gExCard(ctx, s, ri, cb) {
  const D = ctx.D, g = gU(), live = g.prefs.live, row = s.rows[ri], li = h('li', { class: 'v8g-ex', 'data-id': row.id });
  const redo = () => { const n = gExCard(ctx, s, s.rows.indexOf(row), cb); li.replaceWith(n); if (cb.cards) cb.cards.set(row.id, n); cb.updStats(); };
  const menu = h('div', { class: 'v8g-menu', hidden: 'true' });
  const head = h('div', { class: 'v8g-eh' }, h('button', { class: 'v8g-exname', type: 'button', text: row.name || 'Exercise', 'data-tip': 'Open this exercise: estimated 1RM, best sets, last five sessions, muscles', onclick: () => gOpenDrawer(ctx, row.name) }),
    h('span', { class: 'v8g-eh-m' }, gMuscleBox(ctx, row, redo)),
    h('button', { class: 'hub-btn flat v8g-more', type: 'button', 'aria-label': 'More for ' + row.name, 'aria-expanded': 'false', onclick: (ev) => { const o = menu.hasAttribute('hidden'); if (o) menu.removeAttribute('hidden'); else menu.setAttribute('hidden', 'true'); ev.currentTarget.setAttribute('aria-expanded', String(o)); } }, ico('dots')));
  /* menu: move, note, rest, remove */
  const mv = (d) => () => { const i = s.rows.indexOf(row), j = i + d; if (j < 0 || j >= s.rows.length) return; s.rows.splice(i, 1); s.rows.splice(j, 0, row); gSave(); cb.rebuild(); };
  gAdd(menu, gBtn('Move up', { flat: true, icon: 'v8gup', on: mv(-1), disabled: ri === 0 }), gBtn('Move down', { flat: true, icon: 'down', on: mv(1), disabled: ri === s.rows.length - 1 }),
    gBtn(row.note ? 'Edit note' : 'Add note', { flat: true, icon: 'pen', on: () => { row.showNote = !row.showNote; redo(); } }),
    gBtn('Remove last set', { flat: true, icon: 'x', disabled: row.sets.length < 2, on: () => { if (row.sets.length > 1) { row.sets.pop(); gSave(); redo(); } } }),
    live ? h('span', { class: 'v8g-rest-set' }, h('span', { class: 'hub-faint hub-small', text: 'Rest for this exercise' }), G_RESTS.map((n) => h('button', { class: 'hub-chip v8g-rb' + (gDefaultRest(g.prefs, row.name) === n ? ' on' : ''), type: 'button', text: n + 's', 'data-tip': 'Rest ' + n + ' seconds after each set of ' + row.name, onclick: () => { g.prefs.restBy[gKey(row.name)] = n; gSave(); redo(); } }))) : null,
    gBtn('Remove exercise', { flat: true, icon: 'x', cls: 'v8g-danger', on: () => { s.rows.splice(s.rows.indexOf(row), 1); gSave(); cb.rebuild(); } }));
  li.append(head, menu);
  const last = row.last || gLastSets(D, row.name), lt = D.byName.get(gKey(row.name));
  li.append(h('div', { class: 'hub-faint hub-small v8g-last', text: last ? 'Last' + (lt ? ' ' + gwAgo(lt.date, D.to) : '') + ': ' + gSets(last) : 'New for you: no earlier numbers to fill in.' }));
  if (row.showNote || row.note) { const nt = h('input', { type: 'text', class: 'v8g-in v8g-xnote', value: row.note || '', placeholder: 'Note for ' + (row.name || 'this exercise') + ' (kept with this session only)', 'aria-label': 'Note' }); nt.addEventListener('input', () => { row.note = nt.value; gSave(); }); li.append(nt); }
  /* the set rows */
  const box = h('div', { class: 'v8g-sets' }), ins = [];
  box.append(h('div', { class: 'v8g-set hd', 'aria-hidden': 'true' }, h('span', { text: 'Set' }), h('span', { text: 'Last' }), h('span', { text: 'kg' }), h('span', { text: 'Reps' }), h('span'), h('span')));
  const rec = D.rec.get(gKey(row.name));
  row.sets.forEach((x, k) => {
    const pr = gRowPR(rec, s.rows, s.rows.indexOf(row), k), lw = last && last[k] ? last[k] : null;
    const kg = h('input', { type: 'text', inputmode: 'decimal', class: 'v8g-in v8g-kg', value: x.w ? String(x.w) : (x.w === 0 ? '0' : ''), 'aria-label': 'Weight in kg, set ' + (k + 1), placeholder: 'kg' });
    const rp = h('input', { type: 'text', inputmode: 'numeric', class: 'v8g-in v8g-rp', value: String(x.reps || ''), 'aria-label': 'Reps, set ' + (k + 1), placeholder: 'reps' });
    ins[k] = { kg, rp };
    kg.addEventListener('input', () => { const v = gwNum(kg.value); if (Number.isFinite(v) && v >= 0) { const o = x.w, n = gwR(v); x.w = n; gPropagate(row, k, 'w', o, n); row.sets.forEach((y, j) => { if (j > k && ins[j] && !y.done && y.w === n && o !== n) ins[j].kg.value = String(n); }); gSave(); cb.updStats(); } });
    rp.addEventListener('input', () => { const v = Math.round(gwNum(rp.value)); if (v > 0 && v < 200) { const o = x.reps; x.reps = v; gPropagate(row, k, 'reps', o, v); row.sets.forEach((y, j) => { if (j > k && ins[j] && !y.done && y.reps === v && o !== v) ins[j].rp.value = String(v); }); gSave(); cb.updStats(); } });
    const tick = h('button', { class: 'v8g-tick' + (x.done ? ' on' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(!!x.done), 'aria-label': (x.done ? 'Untick' : 'Tick') + ' set ' + (k + 1), 'data-tip': x.done ? 'Done. Tap to undo' : 'Tap when you have done this set', onclick: () => {
      x.done = !x.done;
      if (x.done && live) { if (!s.started) s.started = Date.now(); gRestStart(s, gDefaultRest(g.prefs, row.name), Date.now(), row.name + ' · set ' + (k + 1)); gEnsureTick(); gPaintRest(ctx.rest, s, Date.now()); }
      gSave(); redo();
    } }, ico('check'));
    box.append(h('div', { class: 'v8g-set' + (x.done ? ' done' : '') }, h('span', { class: 'v8g-n', text: String(k + 1) }), h('span', { class: 'v8g-lw hub-faint', text: lw ? (lw.w ? gwR(lw.w) : 'bw') + ' × ' + lw.reps : '–' }), kg, rp,
      h('span', { class: 'v8g-tk' }, tick, pr.any ? h('span', { class: 'v8g-pr', 'data-tip': G_TIP.pr + (rec && rec.w ? ' Your record was ' + gwR(rec.w.v) + ' kg.' : ''), text: 'PR' }) : null),
      k ? h('button', { class: 'hub-btn flat v8g-cp', type: 'button', 'aria-label': 'Same as set ' + k, 'data-tip': 'Copy set ' + k + ' into this set', onclick: () => { row.sets[k].w = row.sets[k - 1].w; row.sets[k].reps = row.sets[k - 1].reps; gSave(); redo(); } }, ico('down')) : h('span')));
  });
  box.append(h('div', { class: 'v8g-setf' }, gBtn('Set', { icon: 'plus', flat: true, tip: 'Add a set, the same as the last one', on: () => { const l = row.sets[row.sets.length - 1] || { reps: 8, w: 0 }; if (row.sets.length < 30) row.sets.push({ reps: l.reps, w: l.w, done: false }); gSave(); redo(); } }),
    h('span', { class: 'hub-faint hub-small', text: row.sets.filter((x) => x.done).length + ' / ' + row.sets.length + ' done' + (rec && rec.e1 ? ' · best est. 1RM ' + gwR(rec.e1.v) + ' kg' : '') })));
  li.append(box); return li;
}

/* ----- muscles on an exercise: known, AI suggestion, or ask once ----- */
function gAskMuscle(ctx, row, done) {
  const D = ctx.D, k = gKey(row.name); if (D.mu(row.name) || gU().skip[k] || G.ai.has(k)) return;
  if (!gAiReady()) return;
  G.aiBusy.add(k); gAiSuggest(row.name).then(() => { G.aiBusy.delete(k); try { done(); } catch (e) { /* the card is gone */ } });
}
function gMuscleBox(ctx, row, redo) {
  const D = ctx.D, k = gKey(row.name), wrap = h('span', { class: 'v8g-mu' }); if (!k) return wrap;
  const save = async (m, msg) => { if (await gCatSave(row.name, m)) { toast(msg || 'Saved ' + row.name + ' as ' + gMuFmt(m).replace(' | ', ', helps ') + '.'); redo(); if (G.ctx && G.ctx.body.isConnected && gU().tab !== 'workout') G.ctx.paint(); } };
  const known = D.mu(row.name);
  const chips = (m, src) => [h('button', { class: 'hub-chip v8g-muchip', type: 'button', 'data-hue': 'sage', 'data-tip': 'Main muscle' + (src === 'builtin' ? ' (from the built-in list)' : src === 'catalog' ? ' (from your Exercises note)' : '') + '. Tap to change', text: G_MU_LABEL(m.p[0]), onclick: () => edit(m) })].concat(m.s.map((x) => h('span', { class: 'hub-chip v8g-muchip2', 'data-hue': 'stone', 'data-tip': 'Helper muscle', text: x })));
  const edit = (m0) => { const box = gMuscleEditor(m0 || { p: [], s: [] }, (m) => save(m), redo); wrap.empty(); wrap.append(box); };
  if (known) { gAdd(wrap, chips(known, known.src)); return wrap; }
  if (G.aiBusy.has(k)) { wrap.append(h('span', { class: 'hub-chip', 'data-hue': 'stone', text: 'Asking the AI which muscle…' })); return wrap; }
  const sug = G.ai.get(k);
  if (sug) { wrap.append(h('span', { class: 'v8g-aisug' }, h('span', { class: 'hub-faint hub-small', text: 'AI suggests' }), h('span', { class: 'hub-chip', 'data-hue': 'butter', text: G_MU_LABEL(sug.p[0]) + (sug.s.length ? ' · ' + sug.s.join(', ') : '') }), gBtn('Accept', { pri: true, tip: 'Remember this in Exercises.md', on: () => save(sug) }), gBtn('Change', { flat: true, on: () => edit(sug) }), gBtn('Skip', { flat: true, on: () => { gU().skip[k] = 1; gSave(); redo(); } }))); return wrap; }
  if (gU().skip[k]) { wrap.append(gBtn('Set muscle', { flat: true, tip: 'Optional: say which muscle this trains, once. Remembered in Exercises.md', on: () => edit(null) })); return wrap; }
  wrap.append(h('span', { class: 'v8g-which' }, h('span', { class: 'hub-faint hub-small', text: 'Which muscle? (optional)' }), G_MU.map((m) => h('button', { class: 'hub-chip v8g-mu-opt', type: 'button', 'data-hue': 'stone', text: G_MU_LABEL(m), onclick: () => save({ p: [m], s: [] }) })), gBtn('Skip', { flat: true, on: () => { gU().skip[k] = 1; gSave(); redo(); } })));
  return wrap;
}
/* primary (one) and helpers (any) */
function gMuscleEditor(m0, onSave, onCancel) {
  const st = { p: m0.p[0] || '', s: new Set(m0.s || []) }, box = h('span', { class: 'v8g-medit' }), paint = () => {
    box.empty();
    box.append(h('span', { class: 'hub-faint hub-small', text: 'Main' }), h('span', { class: 'v8g-mrow' }, G_MU.map((m) => h('button', { class: 'hub-chip v8g-mu-opt' + (st.p === m ? ' on' : ''), type: 'button', 'data-hue': 'sage', text: G_MU_LABEL(m), 'aria-pressed': String(st.p === m), onclick: () => { st.p = m; st.s.delete(m); paint(); } }))),
      h('span', { class: 'hub-faint hub-small', text: 'Also works' }), h('span', { class: 'v8g-mrow' }, G_MU.filter((m) => m !== st.p).map((m) => h('button', { class: 'hub-chip v8g-mu-opt' + (st.s.has(m) ? ' on' : ''), type: 'button', 'data-hue': 'stone', text: G_MU_LABEL(m), 'aria-pressed': String(st.s.has(m)), onclick: () => { if (st.s.has(m)) st.s.delete(m); else st.s.add(m); paint(); } }))),
      h('span', { class: 'v8g-mrow' }, gBtn('Save', { pri: true, disabled: !st.p, on: () => onSave({ p: [st.p], s: Array.from(st.s) }) }), gBtn('Cancel', { flat: true, on: () => onCancel() })));
  };
  paint(); return box;
}

/* ----- add exercise: a search box over every exercise you know, with Create at the end ----- */
function gCombo(ctx, s, onAdd) {
  const D = ctx.D, wrap = h('div', { class: 'v8g-combo' }), inp = h('input', { type: 'text', class: 'v8g-in v8g-cin', placeholder: 'Add exercise: search, or type a new one', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-label': 'Add an exercise', autocomplete: 'off' });
  const list = h('ul', { class: 'v8g-clist', role: 'listbox', hidden: 'true' }); let items = [], at = -1;
  const inSess = () => new Set(s.rows.map((r) => gKey(r.name)));
  const compute = () => {
    const q = gwNorm(inp.value), words = q ? q.split(' ') : [], have = inSess(), all = gAllNames(D).filter((n) => !have.has(gKey(n)));
    let c = words.length ? all.filter((n) => { const t = gwNorm(n); return words.every((w) => t.indexOf(w) >= 0); }) : all.filter((n) => D.names.has(gKey(n)));
    const freq = (n) => { const r = D.rec.get(gKey(n)); return r ? r.n : 0; };
    const rank = (n) => { if (!q) return 0; const t = gwNorm(n); return t === q ? 0 : t.startsWith(q) ? 1 : t.split(' ').some((w) => w.startsWith(words[0])) ? 2 : 3; }; /* exact, then starts with, then a word starts with, then the rest */
    c.sort((a, b) => rank(a) - rank(b) || freq(b) - freq(a) || a.length - b.length || a.localeCompare(b));
    items = c.slice(0, 8).map((n) => ({ name: n })); const t = inp.value.replace(/\s+/g, ' ').trim();
    if (t && !all.some((n) => gKey(n) === gKey(t)) && !have.has(gKey(t))) items.push({ name: t, create: true });
  };
  const paint = () => {
    list.empty(); items.forEach((it, i) => { const m = it.create ? null : D.mu(it.name); list.append(h('li', { class: 'v8g-copt' + (i === at ? ' on' : '') + (it.create ? ' create' : ''), role: 'option', 'aria-selected': String(i === at), onmousedown: (e) => { e.preventDefault(); }, onclick: () => pick(it) }, it.create ? ico('plus') : null, h('span', { class: 'v8g-cname', text: it.create ? 'Create "' + it.name + '"' : it.name }), m ? h('span', { class: 'hub-faint hub-small', text: m.p[0] }) : null)); });
    const open = items.length > 0; if (open) list.removeAttribute('hidden'); else list.setAttribute('hidden', 'true'); inp.setAttribute('aria-expanded', String(open));
  };
  const show = () => { compute(); at = items.length && inp.value.trim() ? 0 : -1; paint(); };
  const pick = (it) => { inp.value = ''; items = []; at = -1; paint(); onAdd(it.name); };
  inp.addEventListener('input', show); inp.addEventListener('focus', show);
  inp.addEventListener('blur', () => { window.setTimeout(() => { items = []; paint(); }, 160); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!items.length) show(); else { at = (at + 1) % items.length; paint(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { at = (at - 1 + items.length) % items.length; paint(); } }
    else if (e.key === 'Enter') { e.preventDefault(); if (at >= 0 && items[at]) pick(items[at]); else if (inp.value.trim()) pick({ name: inp.value.replace(/\s+/g, ' ').trim(), create: true }); }
    else if (e.key === 'Escape') { items = []; paint(); }
  });
  wrap.append(ico('search'), inp, list); return wrap;
}

/* ================= the rest bar (sticky, shows on every Gym tab) ================= */
function gMakeRestBar() {
  const el = h('div', { class: 'v8g-restbar', role: 'timer', 'aria-live': 'off', hidden: 'true' }), t = h('b', { class: 'v8g-rt', text: '0:00' }), who = h('span', { class: 'v8g-rw hub-small', text: '' }), fill = h('i'), trk = h('span', { class: 'v8g-rtrack', 'aria-hidden': 'true' }, fill);
  const act = (fn) => () => { const s = gSess(); if (!s) return; fn(s, Date.now()); gSave(); gPaintRest(el, s, Date.now()); };
  el.append(ico('clock'), h('span', { class: 'v8g-rl' }, h('span', { class: 'hub-small', text: 'Rest' }), t, who), trk,
    h('button', { class: 'v8g-rbtn', type: 'button', text: '−15', 'aria-label': 'Take 15 seconds off', onclick: act((s, n) => gRestAdd(s, -15, n)) }), h('button', { class: 'v8g-rbtn', type: 'button', text: '+15', 'aria-label': 'Add 15 seconds', onclick: act((s, n) => gRestAdd(s, 15, n)) }),
    h('span', { class: 'v8g-rpre2' }, G_RESTS.map((n) => h('button', { class: 'v8g-rbtn', type: 'button', text: n + 's', 'aria-label': 'Rest ' + n + ' seconds', onclick: act((s, now) => gRestStart(s, n, now, s.rest ? s.rest.who : '')) }))),
    h('button', { class: 'v8g-rbtn skip', type: 'button', text: 'Skip', onclick: act((s) => gRestSkip(s)) }));
  el._t = t; el._f = fill; el._w = who; return el;
}
function gPaintRest(el, s, now) {
  if (!el || !el._t) return; const show = !!(s && gU().prefs.live && gRestShown(s, now));
  if (!show) { el.setAttribute('hidden', 'true'); return; }
  el.removeAttribute('hidden'); const left = gRestLeft(s, now);
  el._t.textContent = left > 0 ? gClock(left * 1000) : 'Go'; el._w.textContent = s.rest.who ? '· ' + s.rest.who : ''; el._f.style.width = (s.rest.total ? Math.round((left / s.rest.total) * 100) : 0) + '%'; el.classList.toggle('over', left === 0);
}

/* ================= History ================= */
function gHistoryTab(ctx) {
  const Q = ctx.D, g = gU(), td = Q.to; if (!g.hist) g.hist = {}; const H = g.hist; if (!/^\d{4}-\d{2}$/.test(H.m || '')) H.m = td.slice(0, 7);
  const root = h('div', { class: 'v8g-hi' }), byDate = new Map(); Q.list.forEach((e) => { (byDate.get(e.date) || byDate.set(e.date, []).get(e.date)).push(e); });
  const vol = (d) => (byDate.get(d) || []).reduce((a, e) => a + gVol(e.sets), 0), days = Array.from(byDate.keys()).filter((d) => d.slice(0, 7) === H.m).sort();
  const first = H.m + '-01', dim = new Date(+H.m.slice(0, 4), +H.m.slice(5, 7), 0).getDate(), off = (D(first).getDay() + 6) % 7, mx = Math.max(1, ...days.map(vol));
  const step = (n) => { const d = D(first); d.setMonth(d.getMonth() + n); H.m = key(d).slice(0, 7); H.sel = ''; gSave(); ctx.paint(); };
  const grid = h('div', { class: 'v8g-cal', role: 'grid', 'aria-label': 'Training days in ' + H.m });
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((t) => grid.append(h('span', { class: 'v8g-cal-h', text: t })));
  for (let i = 0; i < off; i++) grid.append(h('span', { class: 'v8g-cal-x' }));
  const cards = h('div', { class: 'v8g-scs' });
  for (let n = 1; n <= dim; n++) {
    const d = H.m + '-' + String(n).padStart(2, '0'), v = vol(d), has = byDate.has(d), lv = !has ? 0 : v <= 0 ? 1 : Math.max(1, Math.min(4, Math.ceil((v / mx) * 4)));
    grid.append(h('button', { class: 'v8g-cell l' + lv + (d === td ? ' now' : '') + (H.sel === d ? ' sel' : ''), type: 'button', disabled: has ? null : 'true', 'aria-label': lpDay(d, true) + (has ? ': ' + lpFmt(v) + ' kg' : ': no session'), 'data-tip': has ? lpDay(d, true) + ': ' + lpFmt(v) + ' kg, ' + byDate.get(d).length + ' exercises' : null, onclick: () => { H.sel = d; gSave(); ctx.paint(); } }, h('span', { text: String(n) })));
  }
  const monthName = D(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const tv = days.reduce((a, d) => a + vol(d), 0);
  root.append(lpCard({ hue: 'teal', icon: 'calendar', title: 'Training days', count: days.length + (days.length === 1 ? ' session' : ' sessions'), note: 'Each square is a day you trained; darker means more volume. Tap one to open its session.' },
    h('div', null, h('div', { class: 'v8g-calnav' }, gBtn('', { flat: true, icon: 'chev', cls: 'v8g-prev', aria: 'Previous month', on: () => step(-1) }), h('b', { text: monthName }), gBtn('', { flat: true, icon: 'chev', aria: 'Next month', disabled: H.m >= td.slice(0, 7), on: () => step(1) }), h('span', { class: 'v8g-sp' }), h('span', { class: 'hub-faint hub-small', text: tv ? lpFmt(tv) + ' kg lifted' : '' })), grid)));
  if (!days.length) cards.append(gEmpty('No sessions logged in ' + monthName + '.'));
  const ev = gPrEvents(Q.list);
  days.slice().reverse().forEach((d) => cards.append(gSessionCard(ctx, d, byDate.get(d), ev.filter((e) => e.date === d), H.sel === d)));
  root.append(h('div', { class: 'v8g-scs-h' }, h('b', { text: 'Sessions' }), h('span', { class: 'hub-faint hub-small', text: monthName })), cards);
  if (H.sel) window.setTimeout(() => { const c = cards.querySelector('.open'); if (c && c.scrollIntoView) { try { c.scrollIntoView({ block: 'nearest' }); } catch (e) { /* none */ } } }, 30);
  return root;
}
function gSessionCard(ctx, d, rows, prs, open) {
  const D = ctx.D, nm = gDayName(D, d), meta = gU().meta[d], sets = rows.reduce((a, e) => a + e.sets.length, 0), v = rows.reduce((a, e) => a + gVol(e.sets), 0);
  const c = h('div', { class: 'v8g-sc' + (open ? ' open' : '') }), body = h('div', { class: 'v8g-sc-b' });
  c.append(h('button', { class: 'v8g-sc-h', type: 'button', 'aria-expanded': String(!!open), onclick: (ev) => { const o = c.classList.toggle('open'); ev.currentTarget.setAttribute('aria-expanded', String(o)); } },
    h('span', { class: 'v8g-sc-d' }, h('b', { text: lpDay(d) }), nm ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: nm }) : null), h('span', { class: 'hub-muted hub-small v8g-sc-e', text: Array.from(new Set(rows.map((e) => e.name))).join(', ') }),
    h('span', { class: 'v8g-sc-s' }, h('span', { class: 'hub-chip', 'data-hue': 'sky', text: lpFmt(v) + ' kg' }), h('span', { class: 'hub-chip', 'data-hue': 'stone', text: sets + ' sets' }), meta && meta.mins ? h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Recorded on this device when Live timers was on', text: meta.mins + ' min' }) : null, prs.length ? h('span', { class: 'hub-chip', 'data-hue': 'rose', text: prs.length + (prs.length === 1 ? ' PR' : ' PRs') }) : null)));
  rows.forEach((e) => { const isPr = prs.some((p) => gKey(p.name) === gKey(e.name)); body.append(h('div', { class: 'v8g-sc-r' }, h('button', { class: 'v8g-exname', type: 'button', text: e.name, onclick: () => gOpenDrawer(ctx, e.name) }), isPr ? h('span', { class: 'v8g-pr', 'data-tip': G_TIP.pr, text: 'PR' }) : null, h('span', { class: 'hub-muted hub-small', text: gSets(e.sets) + (e.approx ? ' (approx.)' : '') }))); });
  body.append(h('div', { class: 'v8g-sc-f' }, gBtn('Do again', { icon: 'repeat', tip: 'Start a workout with these exercises and these numbers', disabled: !!gSess(), on: () => { gStartFrom(D, nm, rows.map((e) => ({ name: e.name, sets: e.sets })), true); gU().tab = 'workout'; gSave(); ctx.paint(); } }), gBtn('Open note', { flat: true, tip: 'Open the Daily note at the Gym lines', on: () => lpOpenAt({ date: d, heading: 'Gym', domain: '' }) }), gSess() ? h('span', { class: 'hub-faint hub-small', text: 'Finish the open workout to repeat this one.' }) : null));
  c.append(body); return c;
}

/* ================= Muscles ================= */
function gMusclesTab(ctx) {
  const D = ctx.D, g = gU(); if (!g.mu) g.mu = { range: 7, sel: '' }; const M = g.mu, td = D.to, root = h('div', { class: 'v8g-mus' });
  const from = addDays(td, -(M.range - 1)), res = gMuscleSets(D.list, (n) => D.mu(n), from, td), wk = M.range / 7;
  const val = (m) => gR1(res.by.get(m).sets / wk), mus = G_MU.filter((m) => m !== 'full body'), scale = Math.max(24, ...mus.map(val));
  const bars = h('div', { class: 'v8g-bars' });
  mus.forEach((m) => { const v = val(m), sel = M.sel === m; bars.append(h('button', { class: 'v8g-bar' + (sel ? ' sel' : ''), type: 'button', 'data-band': gBand(v), 'aria-pressed': String(sel), 'aria-label': G_MU_LABEL(m) + ': ' + v + ' sets a week', onclick: () => { M.sel = sel ? '' : m; gSave(); ctx.paint(); } }, h('span', { class: 'v8g-bl', text: G_MU_LABEL(m) }), h('span', { class: 'v8g-btrack' }, h('i', { class: 'v8g-band', style: 'left:' + (10 / scale) * 100 + '%;width:' + (10 / scale) * 100 + '%' }), h('i', { class: 'v8g-bfill', style: 'width:' + Math.min(100, (v / scale) * 100) + '%' })), h('span', { class: 'v8g-bv', text: String(v) }))); });
  const light = mus.filter((m) => val(m) < 10);
  const left = lpCard({ hue: 'sage', icon: 'target', title: 'Sets per muscle', note: (M.range === 7 ? 'Sets in the last 7 days.' : 'Average sets a week over the last 28 days.') + ' The shaded band is 10 to 20 sets a week. ' + G_TIP.muscles },
    h('div', null, h('div', { class: 'v8g-mu-top' }, seg([{ v: 7, l: 'Last 7 days' }, { v: 28, l: 'Last 28 days' }], M.range, (v) => { M.range = v; gSave(); ctx.paint(); })), bars,
      light.length && res.by.size ? h('div', { class: 'hub-muted hub-small v8g-light', text: 'Under 10 sets a week: ' + light.map(G_MU_LABEL).join(', ') + '.' }) : null));
  const map = gBodyMap(mus.map((m) => ({ m, v: val(m) })), M.sel, (m) => { M.sel = M.sel === m ? '' : m; gSave(); ctx.paint(); });
  const right = lpCard({ hue: 'butter', icon: 'target', title: 'Body map', note: 'Darker means more sets. Tap a muscle to see which exercises count.' }, map);
  root.append(h('div', { class: 'v8g-mu-g' }, left, right));
  /* which exercises count */
  const sel = M.sel && res.by.get(M.sel);
  if (sel) { const ex = Array.from(sel.ex.values()).sort((a, b) => b.sets - a.sets); root.append(lpCard({ hue: 'sky', icon: 'list', title: G_MU_LABEL(M.sel) + ' · ' + (M.range === 7 ? 'last 7 days' : 'last 28 days'), count: gR1(sel.sets) + ' sets' + (M.range === 28 ? ' · ' + gR1(sel.sets / wk) + ' a week' : ''), note: 'Total sets in the period. Helper muscles count half a set.' }, ex.length ? h('div', { class: 'v8g-exl' }, ex.map((x) => h('div', { class: 'v8g-exl-r' }, h('button', { class: 'v8g-exname', type: 'button', text: x.name, onclick: () => gOpenDrawer(ctx, x.name) }), h('span', { class: 'hub-chip', 'data-hue': x.role === 'primary' ? 'sage' : 'stone', text: x.role === 'primary' ? 'main' : 'helper' }), h('span', { class: 'v8g-sp' }), h('b', { text: gR1(x.sets) + ' sets' })))) : gEmpty('Nothing counted for ' + M.sel + ' in this period.'))); }
  const none = Array.from(res.none.values()), unset = Array.from(D.names.values()).filter((n) => !D.mu(n));
  if (none.length || unset.length) { const names = Array.from(new Map(none.concat(unset.map((n) => ({ name: n }))).map((x) => [gKey(x.name), x])).values()); root.append(lpCard({ hue: 'stone', icon: 'sliders', title: 'No muscle yet', count: names.length + (names.length === 1 ? ' exercise' : ' exercises'), note: 'These are not counted above. Open one to say which muscle it trains; it is remembered in Exercises.md.' }, h('div', { class: 'v8g-chips' }, names.slice(0, 24).map((x) => h('button', { class: 'hub-chip v8g-prchip', type: 'button', 'data-hue': 'stone', text: x.name, onclick: () => gOpenDrawer(ctx, x.name) }))))); }
  return root;
}
/* a crude front and back figure; each muscle is a shape you can tap */
function gBodyMap(vals, sel, pick) {
  const by = {}; vals.forEach((x) => { by[x.m] = x.v; });
  const E = (m, tag, a) => { const v = by[m] || 0, lv = Math.min(1, v / 20), r = lpEl(tag, Object.assign({ class: 'v8g-mz' + (sel === m ? ' sel' : ''), 'data-m': m, 'fill-opacity': String(v > 0 ? 0.18 + 0.7 * lv : 0.05), tabindex: '0', role: 'button', 'aria-label': G_MU_LABEL(m) + ': ' + v + ' sets a week' }, a)); r.append(lpEl('title', null, G_MU_LABEL(m) + ': ' + v + ' sets a week')); r.addEventListener('click', () => pick(m)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(m); } }); return r; };
  const svg = lpEl('svg', { viewBox: '0 0 220 190', class: 'v8g-body-map', role: 'group', 'aria-label': 'Body map: tap a muscle' });
  const fig = (ox, back) => {
    const g = lpEl('g', { transform: 'translate(' + ox + ' 0)' });
    g.append(lpEl('circle', { cx: 50, cy: 13, r: 9, class: 'v8g-sil' }), lpEl('rect', { x: 46, y: 21, width: 8, height: 6, class: 'v8g-sil' }), lpEl('rect', { x: 34, y: 28, width: 32, height: 58, rx: 10, class: 'v8g-sil' }));
    g.append(E('shoulders', 'circle', { cx: 29, cy: 35, r: 8 }), E('shoulders', 'circle', { cx: 71, cy: 35, r: 8 }));
    if (!back) { g.append(E('chest', 'ellipse', { cx: 41, cy: 46, rx: 9.5, ry: 8 }), E('chest', 'ellipse', { cx: 59, cy: 46, rx: 9.5, ry: 8 }), E('core', 'rect', { x: 40, y: 57, width: 20, height: 28, rx: 6 }), E('biceps', 'ellipse', { cx: 21, cy: 55, rx: 5, ry: 11 }), E('biceps', 'ellipse', { cx: 79, cy: 55, rx: 5, ry: 11 }), E('quads', 'ellipse', { cx: 41, cy: 112, rx: 9, ry: 22 }), E('quads', 'ellipse', { cx: 59, cy: 112, rx: 9, ry: 22 })); }
    else { g.append(E('back', 'path', { d: 'M36 40 L64 40 L61 80 L39 80 Z' }), E('triceps', 'ellipse', { cx: 21, cy: 55, rx: 5, ry: 11 }), E('triceps', 'ellipse', { cx: 79, cy: 55, rx: 5, ry: 11 }), E('glutes', 'ellipse', { cx: 42, cy: 94, rx: 9, ry: 8 }), E('glutes', 'ellipse', { cx: 58, cy: 94, rx: 9, ry: 8 }), E('hamstrings', 'ellipse', { cx: 41, cy: 121, rx: 8.5, ry: 17 }), E('hamstrings', 'ellipse', { cx: 59, cy: 121, rx: 8.5, ry: 17 })); }
    g.append(E('forearms', 'ellipse', { cx: 17, cy: 82, rx: 4.5, ry: 12 }), E('forearms', 'ellipse', { cx: 83, cy: 82, rx: 4.5, ry: 12 }), E('calves', 'ellipse', { cx: 40, cy: 158, rx: 6.5, ry: 17 }), E('calves', 'ellipse', { cx: 60, cy: 158, rx: 6.5, ry: 17 }));
    g.append(lpEl('text', { x: 50, y: 186, class: 'v8g-bm-l', 'text-anchor': 'middle' }, back ? 'Back' : 'Front')); return g;
  };
  svg.append(fig(0, false), fig(115, true)); return h('div', { class: 'v8g-bm' }, svg);
}

/* ================= Records ================= */
function gRecordsTab(ctx) {
  const D = ctx.D, g = gU(), td = D.to; if (!g.rec) g.rec = { sort: 'date', q: '' }; const S = g.rec, root = h('div', { class: 'v8g-recs' });
  const rows = Array.from(D.rec.values()).filter((r) => r.w);
  const flt = h('input', { type: 'text', class: 'v8g-in v8g-rq', placeholder: 'Filter exercises', 'aria-label': 'Filter exercises', value: S.q || '' });
  const SORTS = [['date', 'Newest record'], ['name', 'A to Z'], ['w', 'Best weight'], ['e1', 'Est. 1RM'], ['vol', 'Best set volume']];
  const recDate = (r) => [r.w, r.e1, r.vol].reduce((a, x) => (x && x.date > a ? x.date : a), '');
  const cmp = { date: (a, b) => (recDate(b) < recDate(a) ? -1 : recDate(b) > recDate(a) ? 1 : 0), name: (a, b) => a.name.localeCompare(b.name), w: (a, b) => b.w.v - a.w.v, e1: (a, b) => (b.e1 ? b.e1.v : 0) - (a.e1 ? a.e1.v : 0), vol: (a, b) => (b.vol ? b.vol.v : 0) - (a.vol ? a.vol.v : 0) }[S.sort] || ((a, b) => 0);
  const list = h('div', { class: 'v8g-rl-list' });
  const draw = () => {
    list.empty(); const q = gwNorm(flt.value), vis = rows.filter((r) => !q || gwNorm(r.name).indexOf(q) >= 0).sort(cmp);
    if (!vis.length) { list.append(gEmpty(rows.length ? 'No exercise matches that.' : 'No weighted sets logged yet. Records appear here once you log an exercise with a weight.')); return; }
    vis.forEach((r) => { const isNew = r.days.size > 1 && [r.w, r.e1, r.vol].some((x) => x && gIsNew(x.date, td, 14));
      list.append(h('div', { class: 'v8g-rec' }, h('div', { class: 'v8g-rec-h' }, h('button', { class: 'v8g-exname', type: 'button', text: r.name, onclick: () => gOpenDrawer(ctx, r.name) }), isNew ? h('span', { class: 'hub-chip v8g-new', 'data-hue': 'rose', 'data-tip': 'A record was set in the last 14 days', text: 'new' }) : null, h('span', { class: 'hub-faint hub-small', text: r.days.size + (r.days.size === 1 ? ' session' : ' sessions') }), (() => { const m = D.mu(r.name); return m ? h('span', { class: 'hub-chip', 'data-hue': 'stone', text: m.p[0] }) : null; })()),
        h('div', { class: 'v8g-rec-v' }, gRecCell('Best weight', gwR(r.w.v) + ' kg', '× ' + r.w.reps + ' · ' + gShort(r.w.date), 'The heaviest set you have logged', gIsNew(r.w.date, td, 14) && r.days.size > 1), gRecCell('Est. 1RM', r.e1 ? gwR(r.e1.v) + ' kg' : '–', r.e1 ? gwR(r.e1.wt) + ' × ' + r.e1.reps + ' · ' + gShort(r.e1.date) : '', G_TIP.e1, r.e1 && gIsNew(r.e1.date, td, 14) && r.days.size > 1), gRecCell('Best set volume', r.vol ? lpFmt(r.vol.v) + ' kg' : '–', r.vol ? gwR(r.vol.wt) + ' × ' + r.vol.reps + ' · ' + gShort(r.vol.date) : '', 'Weight × reps of your single biggest set', r.vol && gIsNew(r.vol.date, td, 14) && r.days.size > 1)))); });
  };
  flt.addEventListener('input', () => { S.q = flt.value; draw(); });
  root.append(lpCard({ hue: 'butter', icon: 'v8gtrophy', title: 'Personal records', count: rows.length + (rows.length === 1 ? ' exercise' : ' exercises'), note: 'Worked out from your logged lines every time you look; nothing here is stored. Weights are in kg.' },
    h('div', null, h('div', { class: 'v8g-rec-top' }, seg(SORTS.map(([v, l]) => ({ v, l })), S.sort, (v) => { S.sort = v; gSave(); ctx.paint(); }), flt), list)));
  draw(); return root;
}
const gRecCell = (label, big, sub, tip, fresh) => h('div', { class: 'v8g-rc' + (fresh ? ' fresh' : ''), 'data-tip': tip }, h('em', { text: label }), h('b', { text: big }), h('span', { class: 'hub-faint hub-small', text: sub }));

/* ================= the exercise drawer ================= */
class GDrawer extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() { this.modalEl.addClass('hub-modal'); this.modalEl.addClass('v8g-drawer'); this.paint(); }
  paint() { const el = this.contentEl; el.empty(); el.addClass('v8g'); el.append(gDrawerBody(this.o.ctx, this.o.name, () => this.close(), () => this.paint())); applyTips(el); }
  onClose() { this.contentEl.empty(); }
}
function gOpenDrawer(ctx, name) { const c = ctx || G.ctx; if (!c || !String(name || '').trim()) return; new GDrawer(P.app, { ctx: c, name: String(name).trim() }).open(); }
function gDrawerBody(ctx, name, close, again) {
  const D = ctx.D, k = gKey(name), rec = D.rec.get(k), rows = D.list.filter((e) => gKey(e.name) === k).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), wrap = h('div', { class: 'v8g-dr' });
  const m = D.mu(name);
  wrap.append(h('div', { class: 'v8g-dr-h' }, h('h2', { text: name }), gBtn('', { flat: true, icon: 'x', aria: 'Close', on: close })));
  const mu = h('div', { class: 'v8g-dr-mu' }); const showMu = () => {
    mu.empty(); const mm = D.mu(name);
    if (mm) gAdd(mu, h('span', { class: 'hub-chip', 'data-hue': 'sage', text: G_MU_LABEL(mm.p[0]) }), mm.s.map((x) => h('span', { class: 'hub-chip', 'data-hue': 'stone', text: x })), gBtn('Change', { flat: true, on: () => edit(mm) }));
    else gAdd(mu, h('span', { class: 'hub-muted hub-small', text: 'No muscle yet.' }), gBtn('Set muscle', { on: () => edit({ p: [], s: [] }) }));
  };
  const edit = (m0) => { mu.empty(); mu.append(gMuscleEditor(m0, async (nm) => { if (await gCatSave(name, nm)) { toast('Saved ' + name + ' as ' + gMuFmt(nm).replace(' | ', ', helps ') + '.'); if (G.ctx && G.ctx.body.isConnected) G.ctx.paint(); again(); } }, showMu)); };
  showMu(); wrap.append(mu);
  if (!rows.length) { wrap.append(gEmpty('Not logged yet. Records appear after the first session.')); }
  else {
    const e1s = rows.map((e) => Math.max(0, ...e.sets.map((x) => gEpley(x.w, x.reps)))), last = rows[rows.length - 1];
    wrap.append(h('div', { class: 'v8g-dr-t' }, gRecCell('Est. 1RM', rec && rec.e1 ? gwR(rec.e1.v) + ' kg' : '–', rec && rec.e1 ? gwR(rec.e1.wt) + ' × ' + rec.e1.reps + ' · ' + gShort(rec.e1.date) : '', G_TIP.e1), gRecCell('Best weight', rec && rec.w ? gwR(rec.w.v) + ' kg' : '–', rec && rec.w ? '× ' + rec.w.reps + ' · ' + gShort(rec.w.date) : '', 'The heaviest set you have logged'), gRecCell('Sessions', String(rec ? rec.days.size : 0), 'last ' + gwAgo(last.date, D.to), 'Days you logged it')));
    if (e1s.filter((v) => v > 0).length > 1) wrap.append(h('div', { class: 'v8g-dr-sp' }, h('span', { class: 'hub-faint hub-small', text: 'Estimated 1RM by session' }), lpSpark(e1s.slice(-20), { w: 220, h: 36 })));
    const all = []; rows.forEach((e) => e.sets.forEach((x) => { if (x.w > 0 && x.reps > 0) all.push({ w: x.w, reps: x.reps, e1: gEpley(x.w, x.reps), date: e.date }); }));
    const seen = new Set(), best = all.sort((a, b) => b.e1 - a.e1).filter((x) => { const t = x.w + 'x' + x.reps; if (seen.has(t)) return false; seen.add(t); return true; }).slice(0, 3);
    if (best.length) wrap.append(h('div', { class: 'v8g-dr-s' }, h('b', { text: 'Best sets' }), best.map((x) => h('div', { class: 'v8g-dr-r' }, h('span', { text: gwR(x.w) + ' kg × ' + x.reps }), h('span', { class: 'hub-faint hub-small', 'data-tip': G_TIP.e1, text: 'est. 1RM ' + gwR(x.e1) + ' kg' }), h('span', { class: 'v8g-sp' }), h('span', { class: 'hub-faint hub-small', text: gShort(x.date) })))));
    wrap.append(h('div', { class: 'v8g-dr-s' }, h('b', { text: 'Last 5 sessions' }), rows.slice(-5).reverse().map((e) => h('div', { class: 'v8g-dr-r' }, h('span', { class: 'hub-faint hub-small v8g-dr-d', text: gShort(e.date) }), h('span', { text: gSets(e.sets) }), h('span', { class: 'v8g-sp' }), h('span', { class: 'hub-faint hub-small', text: lpFmt(gVol(e.sets)) + ' kg' })))));
  }
  const s = gSess();
  wrap.append(h('div', { class: 'v8g-dr-f' }, s ? gBtn('Add to this workout', { pri: true, icon: 'plus', disabled: s.rows.some((r) => gKey(r.name) === k), on: () => { const row = gAddRow(D, s, name); close(); if (G.ctx) { gU().tab = 'workout'; G.ctx.paint(); gAskMuscle(G.ctx, row, () => G.ctx.paint()); } } }) : null, gBtn('Close', { flat: true, on: close })));
  return wrap;
}
