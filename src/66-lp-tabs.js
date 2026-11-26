/* ---------- LP: the Today, Habits, Upkeep, Reminders, Lists and Where things are tabs (prefix lp) ----------
   Habits and Upkeep reuse the existing routine code (a1Card, p6UpkeepCard, A1HabitModal). Reminders and Lists tick in place:
   the only writes this page makes, each one a guarded edit of exactly one line with an Undo. */

/* ----- tick in place: change one task line in a note, with Undo ----- */
const lpIsTask = (l) => /^\s*[-*+]\s+\[[ xX]\]\s/.test(l);
const lpTaskKey = (l) => lpNorm(l.replace(/^\s*[-*+]\s+\[[ xX]\]\s*/, '').replace(/🔁\s*[^📅⏳🛫✅❌➕[^]*/gu, '').replace(/\s+\^[\w-]+\s*$/, '').replace(/\[[A-Za-z][\w-]*::[^\]]*\]/g, '').replace(/\d{4}-\d{2}-\d{2}/g, '').replace(/[⏰🔔📅⏳✅🛫]/gu, ''));
/* Finds the task by its text (the line number is only a hint, since the note may have changed), edits that one line, and says what changed. */
async function lpEditTask(path, hint, text, fn) {
  if (P.settings.readOnly) { toast('Read-only mode is on, so Chartroom is not changing your notes'); return null; }
  const f = P.store.fileAt(normalizePath(path)) || P.app.vault.getAbstractFileByPath(normalizePath(path));
  if (!f || !f.extension) { toast('That note is not there any more'); return null; }
  const want = lpTaskKey(text); let before = null, after = null;
  await P.app.vault.process(f, (t) => {
    const ls = t.split('\n'), ok = (l) => lpIsTask(l) && lpTaskKey(l) === want;
    const i = hint >= 0 && hint < ls.length && ok(ls[hint]) ? hint : ls.findIndex(ok);
    if (i < 0) return t;
    const nx = fn(ls[i]); if (nx === ls[i]) return t;
    before = ls[i]; after = nx; ls[i] = nx; return ls.join('\n');
  });
  if (before === null) { toast('That item has changed in the note, so nothing was touched. Reopen the note to see it'); return null; }
  return { path: f.path, before, after };
}
async function lpUndoTask(r) {
  const f = P.store.fileAt(r.path); if (!f) return;
  await P.app.vault.process(f, (t) => { const ls = t.split('\n'), i = ls.indexOf(r.after); if (i < 0) return t; ls[i] = r.before; return ls.join('\n'); });
  lpAfterWrite(['lists', 'reminders']);
}
function lpAfterWrite(domains) {
  lpBump();
  try { P.app.workspace.trigger('life:changed', { date: todayKey(), domains, habits: [] }); } catch (e) { /* the page refreshes itself below */ }
  try { P.refresh(); } catch (e) { /* the next render shows it */ }
}
/* a trailing block id (^l-abc) must stay the last thing on the line, so the done date goes before it */
const lpTick = (l, on) => { const m = /^(\s*[-*+]\s+)\[[ xX]\](\s.*)$/.exec(l); if (!m) return l; let body = m[2].replace(/\s+✅\s*\d{4}-\d{2}-\d{2}/, ''); const bid = /(\s+\^[\w-]+)\s*$/.exec(body); if (bid) body = body.slice(0, bid.index); return m[1] + (on ? '[x]' + body + ' ✅ ' + todayKey() : '[ ]' + body) + (bid ? bid[1] : ''); };
async function lpCheck(item, on, label) {
  await guardedSave('lpcheck:' + item.path + item.text, async () => {
    const r = await lpEditTask(item.path, item.line, item.text, (l) => lpTick(l, on)); if (!r) return null;
    lpAfterWrite(['lists', 'reminders']);
    toast((on ? 'Ticked off: ' : 'Put back: ') + lpClip(item.text, 60), () => lpUndoTask({ path: r.path, before: r.before, after: r.after }), { label: 'Open', run: () => lpOpenAt({ path: r.path, label: item.text, date: todayKey() }) });
    return true;
  });
}
async function lpMoveDue(item, newDue) {
  if (!okDate(newDue) || !item.due) return;
  await guardedSave('lpsnooze:' + item.path + item.text, async () => {
    const r = await lpEditTask(item.path, item.line, item.text, (l) => (l.indexOf(item.due) >= 0 ? l.replace(item.due, newDue) : l));
    if (!r) return null;
    lpAfterWrite(['reminders']);
    toast('Moved to ' + lpDay(newDue, true) + ': ' + lpClip(item.text, 50), () => lpUndoTask({ path: r.path, before: r.before, after: r.after })); return true;
  });
}
async function lpAddItem(list, text) {
  if (lpHas('manual')) return lmAddItem(list, text);
  const t = lpS(text).replace(/\s*\n\s*/g, ' ').trim().slice(0, 200); if (!t) return false;
  if (P.settings.readOnly) { toast('Read-only mode is on, so Chartroom is not changing your notes'); return false; }
  const f = P.store.fileAt(normalizePath(list.path)); if (!f) { toast('That list note is not there any more'); return false; }
  const line = '- [ ] ' + t; let at = -1;
  await guardedSave('lpadd:' + list.path, async () => {
    await P.app.vault.process(f, (x) => {
      const ls = x.split('\n'); let last = -1; ls.forEach((l, i) => { if (lpIsTask(l)) last = i; });
      if (last < 0) { let end = ls.length; while (end > 0 && !ls[end - 1].trim()) end--; ls.splice(end, 0, line); at = end; } else { ls.splice(last + 1, 0, line); at = last + 1; }
      return ls.join('\n');
    });
    return true;
  });
  if (at < 0) return false;
  lpAfterWrite(['lists']);
  toast('Added to ' + lpClip(list.name, 40) + ': ' + lpClip(t, 50), async () => { await P.app.vault.process(f, (x) => { const ls = x.split('\n'), i = ls.lastIndexOf(line); if (i >= 0) ls.splice(i, 1); return ls.join('\n'); }); lpAfterWrite(['lists']); });
  return true;
}

/* ----- reminders and lists read shapes, normalised ----- */
const lpTime = (s) => (/^\d{1,2}:\d{2}$/.test(lpS(s)) ? lpS(s).padStart(5, '0') : '');
function lpReminder(r) {
  if (!r || typeof r !== 'object') return null;
  const text = lpPlain(r.text || r.what || r.title || r.label); if (!text) return null;
  return { raw: lpS(r.text || r.what || r.title || r.label), repeat: lpS(r.repeat).trim(), text, due: okDate(r.due || r.date), time: lpTime(r.time), done: !!r.done, path: lpS(r.path), line: typeof r.line === 'number' ? r.line : -1, list: lpPlain(r.list) };
}
function lpListItem(it, list) {
  const text = lpPlain(typeof it === 'string' ? it : it && (it.text || it.title)); if (!text) return null;
  return { text, done: !!(it && it.done), path: lpS(it && it.path) || list.path, line: it && typeof it.line === 'number' ? it.line : -1 };
}

/* ================= TODAY ================= */
function lpTodayTab(B) {
  const host = lpTabHost('today');
  host.append(lpTop('today'));
  const body = h('div', { class: 'hub-lp-todayb' }); host.append(body);
  lpFill(body, async () => {
    const out = [], td = todayKey();
    if (!P.ui.lpRoutinesSeen) out.push(h('div', { class: 'hub-lp-state hub-lp-notice', role: 'note' }, h('b', { text: 'Routines is now Life' }), h('span', { class: 'hub-muted', text: 'Your habits and upkeep are under Habits and Upkeep. Nothing was changed or moved. Food, money, gym, reminders and more now live here too.' }), h('button', { class: 'hub-btn', text: 'Got it', onclick: () => { P.ui.lpRoutinesSeen = true; P.saveUi(); P.refresh(); } })));
    out.push(lpHabitStrip(B));
    if (!lpLife()) { out.push(lpNoEngine()); return out; }
    const [sum, day, rem, ds] = await Promise.all([lpRead('summary', td), lpDayEntries(td), lpRead('reminders'), lpRead('domains')]);
    if (day === null && sum === null) { out.push(lpErrBox(() => { lpBump(); P.refresh(); })); return out; }
    const es = day ? day.entries : [], tiles = [];
    const rows = Array.isArray(sum) ? sum.filter((t) => t && typeof t === 'object' && lpS(t.text) && lpDomShown(lpS(t.domain) || lpS(t.name)) && !/food|kcal|calor|protein|sleep|water/i.test(lpS(t.domain) + ' ' + lpS(t.name) + ' ' + lpS(t.text))) : [];
    rows.forEach((t) => { const pct = typeof t.pct === 'number' && isFinite(t.pct) ? Math.max(0, t.pct) : null, nm = lpS(t.name) || lpS(t.domain);
      tiles.push(lpTile({ hue: pct !== null && pct >= 1 ? 'sage' : 'sky', ring: pct, ringText: pct !== null ? Math.round(pct * 100) + '%' : null, over: /spent|money/i.test(nm + lpS(t.text)), value: lpS(t.text), label: nm, sub: t.goal ? lpS(t.goal) : '', tip: t.goal ? 'Goal ' + lpS(t.goal) : null })); });
    if (!rows.length && es.length) {
      const sp = lpSum(es.filter((e) => (e.domain === 'money' || e.fields.amount != null) && !lpIsIncome(e)), 'amount');
      if (sp && lpShown('money')) tiles.push(lpTile({ hue: 'rose', value: lpMoney(sp), label: 'Spent today' }));
    }
    const hasAny = es.length || tiles.length;
    if (tiles.length) out.push(lpCard({ hue: 'sage', icon: 'calcheck', title: 'Today', count: lpDay(td) }, lpTiles(tiles)));
    /* needs you */
    const rs = (Array.isArray(rem) ? rem : []).map(lpReminder).filter((r) => r && !r.done && r.due && r.due <= td).sort((a, b) => (a.due + a.time < b.due + b.time ? -1 : 1));
    if (rs.length) out.push(lpCard({ hue: 'rose', icon: 'flag', title: 'Needs you today', count: rs.length + (rs.length === 1 ? ' reminder' : ' reminders') }, h('div', { class: 'hub-lp-rems' }, rs.slice(0, 5).map((r) => lpRemRow(r, td)),
      rs.length > 5 ? h('button', { class: 'hub-btn flat', text: 'See all ' + rs.length, onclick: () => { P.ui.tabs.life = 'reminders'; P.saveUi(); P.refresh(); } }) : null)));
    /* today's timeline */
    if (es.length) {
      const by = new Map(); es.forEach((e) => { const d = lpS(e.domain) || 'other'; (by.get(d) || by.set(d, []).get(d)).push(e); });
      const parts = [];
      by.forEach((list, d) => { parts.push(h('div', { class: 'hub-lp-tg' }, h('div', { class: 'hub-lp-sub', text: LP_DOMAIN[d] || (d.charAt(0).toUpperCase() + d.slice(1)) }), list.map((e) => lpRow(e, { val: e.fields.kcal != null ? lpFmt(e.fields.kcal) + ' kcal' : e.fields.amount != null ? lpMoney(e.fields.amount) : e.fields.value != null ? lpFmt(e.fields.value, 1) + ' ' + (LP_UNITS[e.label] || '') : '' })))); });
      out.push(lpCard({ hue: 'sky', icon: 'list', title: 'Logged today', count: es.length + (es.length === 1 ? ' entry' : ' entries'), note: 'Each row opens today\'s note at that line. The ^l-xxxxx ids and [key:: value] bits in the note are how Chartroom finds, totals and undoes entries.' }, h('div', { class: 'hub-lp-days' }, parts)));
    }
    if (!hasAny) {
      const anyDomain = Array.isArray(ds) && ds.length;
      out.push(h('div', { class: 'hub-lp-state hub-lp-first', 'data-kind': 'first' }, ico('spark'), h('b', { text: 'Nothing logged today yet' }),
        h('span', { class: 'hub-muted', text: 'This page shows what you log. Type what happened in the assistant, in plain words, or tap an example.' + (anyDomain ? '' : '') }),
        lpOfflineExamples(), lpLifeWrites(), lpIdNote(),
        h('button', { class: 'hub-btn pri', text: 'Try the first example', onclick: () => lifeOpenAssistant((LP_OFFLINE.find((x) => lpDomShown(x.dom)) || LP_OFFLINE[0]).say) })));
    }
    /* upkeep soon */
    const soon = (A1.habits || []).filter((o) => !o.paused && o.kind === 'upkeep').map((o) => ({ o, s: p6State(o) })).filter((x) => x.s && x.s.d !== null && x.s.d <= 7 && !x.s.startsIn).sort((a, b) => a.s.d - b.s.d);
    if (soon.length) out.push(lpCard({ hue: 'butter', icon: 'refresh', title: 'Upkeep coming round', count: soon.length + ' due soon' }, h('div', { class: 'hub-lp-up' }, soon.slice(0, 4).map((x) => h('div', { class: 'hub-hrow' }, h('div', { class: 'tx' }, h('div', { class: 'nm', text: x.o.name }), h('div', { class: 'hub-muted hub-small', text: x.o.last ? 'Last done ' + rel(x.o.last) : 'Not done yet' })), p6DueChip(x.s), doneBtn(x.s, 'Done'))))));
    return out;
  });
  return host;
}
/* One-press chips for today's habits: the same buttons as the Habits tab, shown small. */
function lpHabitStrip(B) {
  const hab = (A1.habits || []).filter((o) => !o.paused && o.kind !== 'upkeep');
  if (!hab.length) return null;
  const q = h('div', { class: 'hub-a1-qlog' }), done = hab.filter((o) => a1Stats(o).today).length;
  hab.slice(0, 12).forEach((o) => { const st = a1Stats(o); q.append(h('button', { class: 'hub-chip hub-a1-q' + (st.today ? ' on' : ''), 'data-hue': st.today ? 'sage' : 'stone', 'aria-pressed': String(st.today), 'data-tip': st.today ? o.name + ' is logged today' + (lpIsFrom(o) && o.log.length && o.log[0].d === todayKey() ? ', ticked from what you logged in Life' : '. Press to add another with a note.') : 'Log ' + o.name + ' for today', onclick: () => (st.today ? new A1LogModal(P.app, o).open() : a1LogHabit(o.name, todayKey(), '')) }, st.today ? ico('check') : null, o.name, lpChipTag(o))); });
  return lpCard({ hue: 'butter', icon: 'check', title: 'Habits today', count: done + ' of ' + hab.length, note: 'Habits tick themselves when what you log matches them (gym, weigh-in).' }, q);
}
const lpChipTag = (o) => (lpIsFrom(o) && o.log.length && o.log[0].d === todayKey() ? h('em', { class: 'hub-lp-from', text: 'from Life' }) : null);

/* ================= HABITS and UPKEEP: the existing routine code, as two tabs ================= */
function lpHabitsTab(B) {
  const p = h('div', { class: 'hub-lp-tab hub-a1-page hub-w6-page ' + w6LayoutClass(), 'data-tab': 'habits' }), all = A1.habits, live = all.filter((o) => !o.paused), idle = all.filter((o) => o.paused);
  p.append(lpTop('habits', { log: false, extra: w6LayoutToggle() }));
  p.firstChild.append(h('button', { class: 'hub-btn', 'data-tip': 'Adds one line to your Habits note. A habit can have a weekly target.', onclick: () => new A1HabitModal(P.app, null).open() }, ico('plus'), 'Add'),
    h('button', { class: 'hub-btn flat', 'data-tip': 'Open ' + hubFolder() + '/Habits.md. Every habit and every log line is plain text you can edit', onclick: async () => { try { await a1Ensure(); await a1Reload(); } catch (e) { /* opens anyway if it exists */ } openFilePath(a1Path(), null); } }, ico('clip'), 'Open note'));
  const hab = live.filter((o) => o.kind !== 'upkeep');
  if (!hab.length && !idle.length) {
    p.append(h('div', { class: 'hub-sec flat hub-pempty', 'data-hue': 'sage' }, h('h3', { text: all.length ? 'No habits yet, only upkeep' : 'Nothing tracked yet' }),
      h('p', { class: 'hub-muted', text: 'A habit is something you build, like the gym three times a week. One line in ' + hubFolder() + '/Habits.md per habit, and a dated line each time you do it. Habits also tick themselves when you log the matching thing in the assistant (gym, food, water, weigh-in).' }),
      h('pre', { class: 'hub-a1-fmt', text: '- Gym :: 3 a week\n- Read :: every day\n\n- 2026-11-13 :: Gym :: legs, 50 minutes' }),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add a habit', onclick: () => new A1HabitModal(P.app, null).open() }))));
    p.append(emptyNeeds({ files: [hubFolder() + '/Habits.md'], have: all.length, noun: 'habits', hint: 'Lines of the form "- Name :: 3 a week". Nothing else in your vault is read for habits.' }));
    return p;
  }
  const today = hab.filter((o) => a1Stats(o).today).length, td = todayKey(), ws = isoWeekStart();
  const weekN = hab.reduce((a, o) => a + o.log.filter((x) => x.d >= ws && x.d <= td).length, 0), best = hab.reduce((m, o) => Math.max(m, a1Stats(o).streak), 0);
  const tile = (n, l, hue, tip) => h('div', { class: 'hub-tile', 'data-hue': hue, 'data-tip': tip }, h('b', { text: n }), h('span', { text: l }));
  if (hab.length) p.append(h('div', { class: 'hub-tiles hub-ptiles hub-cp-stats hub-w6-tiles' }, tile(today + ' of ' + hab.length, 'Habits done today', 'sage', 'Habits with at least one log line today'), tile(weekN, 'Entries this week', 'butter', 'Habit log lines since Monday'), tile(best, 'Longest streak', 'rose', 'The best current streak among your habits')));
  const main = h('div', { class: 'hub-colmain hub-cp-habits' });
  if (hab.length) main.append(section({ hue: 'butter', icon: 'pen', title: 'Habits', count: hab.length, body: h('div', { class: 'hub-w6-grid' }, hab.map((o) => a1Card(B, o))) }));
  const paused = idle.filter((o) => o.kind !== 'upkeep'); if (paused.length) main.append(section({ hue: 'stone', icon: 'clock', title: 'Paused', count: paused.length, body: h('div', { class: 'hub-w6-grid' }, paused.map((o) => a1Card(B, o))) }));
  p.append(main);
  return p;
}
function lpUpkeepTab(B) {
  const p = h('div', { class: 'hub-lp-tab hub-a1-page hub-w6-page ' + w6LayoutClass(), 'data-tab': 'upkeep' }), all = A1.habits, upk = all.filter((o) => !o.paused && o.kind === 'upkeep'), idle = all.filter((o) => o.paused && o.kind === 'upkeep');
  p.append(lpTop('upkeep', { log: false, extra: w6LayoutToggle() }));
  p.firstChild.append(h('button', { class: 'hub-btn', 'data-tip': 'Adds one line to your Habits note. Upkeep comes due again every N days.', onclick: () => new A1HabitModal(P.app, null).open() }, ico('plus'), 'Add'));
  p.append(lmUpkeepCard());
  if (!upk.length && !idle.length) {
    p.append(h('div', { class: 'hub-sec flat hub-pempty', 'data-hue': 'sage' }, h('h3', { text: 'No upkeep yet' }),
      h('p', { class: 'hub-muted', text: 'Upkeep is something that comes round again after a gap: a haircut every 45 days, a service every 6 months. Anything every 14 days or more counts. Chartroom shows when it is due; nothing is a streak and being late costs nothing.' }),
      h('pre', { class: 'hub-a1-fmt', text: '- Haircut :: every 45 days\n- Car service :: every 180 days' }), h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add upkeep', onclick: () => new A1HabitModal(P.app, null).open() }))));
    p.append(emptyNeeds({ reads: [peopleRole('cadence')], files: [hubFolder() + '/Habits.md'], have: all.filter((o) => o.kind === 'upkeep').length + emNotesWith(peopleNames('cadence')), noun: 'upkeep items', tail: 'You have ' + (all.filter((o) => o.kind === 'upkeep').length + emNotesWith(peopleNames('cadence'))) + ' upkeep items (lines and notes together).', hint: 'Upkeep is either a line like "- Haircut :: every 45 days" or a note with a cadence property (days between).' }));
  } else {
    const dueN = upk.filter((o) => { const s = p6State(o); return s && s.d !== null && s.d <= 7 && !s.startsIn; }).length, main = h('div', { class: 'hub-colmain' });
    if (upk.length) main.append(section({ hue: 'sage', icon: 'refresh', title: 'Upkeep', count: dueN ? dueN + ' due soon' : upk.length, body: h('div', { class: 'hub-w6-grid' }, upk.map((o) => p6UpkeepCard(B, o))) }));
    if (idle.length) main.append(section({ hue: 'stone', icon: 'clock', title: 'Paused', count: idle.length, body: h('div', { class: 'hub-w6-grid' }, idle.map((o) => p6UpkeepCard(B, o))) }));
    p.append(main);
  }
  p.append(p6NoteTools(B));
  return p;
}

/* ================= REMINDERS ================= */
function lpSnoozePop(btn, r) {
  const td = todayKey(), dow = (D(td).getDay() + 6) % 7, nextMon = addDays(td, 7 - dow);
  pop(btn, (p) => {
    p.append(h('div', { class: 'hub-pophd', text: 'Move to' }));
    [['Tomorrow', addDays(td, 1)], ['In 3 days', addDays(td, 3)], ['Next Monday', nextMon], ['In a week', addDays(td, 7)]].forEach(([l, d]) => p.append(h('button', { class: 'hub-btn flat hub-lp-pb', onclick: () => { closePop(); lpMoveDue(r, d); } }, l, h('span', { class: 'hub-muted hub-small', text: lpDay(d) }))));
    const dt = h('input', { type: 'date', class: 'hub-askin hub-datein', 'aria-label': 'Pick a date', min: td });
    p.append(h('label', { class: 'hub-fld2' }, h('span', { text: 'Pick a date' }), dt), h('button', { class: 'hub-btn pri', text: 'Move it', onclick: () => { const v = okDate(dt.value); if (!v) { toast('Pick a day first'); return; } closePop(); lpMoveDue(r, v); } }));
  });
}
function lpRemRow(r, td) {
  const over = !r.done && !!r.due && r.due < td, dd = r.due ? dayDiff(r.due, td) : null;
  const when = !r.due ? 'no date' : over ? 'overdue ' + daysWord(-dd) : dd === 0 ? 'today' + (r.time ? ' ' + r.time : '') : dd === 1 ? 'tomorrow' + (r.time ? ' ' + r.time : '') : lpDay(r.due) + (r.time ? ' ' + r.time : '');
  const row = h('div', { class: 'hub-lp-rem' + (r.done ? ' done' : '') + (over ? ' over' : ''), 'data-hue': over ? 'rose' : dd === 0 ? 'butter' : 'sky' });
  const box = h('button', { class: 'hub-lp-check' + (r.done ? ' on' : ''), role: 'checkbox', 'aria-checked': String(r.done), 'aria-label': (r.done ? 'Put back: ' : 'Done: ') + r.text, 'data-tip': r.done ? 'Put this reminder back' : 'Tick it off. The line in your note is ticked, with Undo', onclick: () => lpCheck(r, !r.done) }, r.done ? ico('check') : null);
  const txt = h('span', { class: 'hub-lp-rtxt', role: 'button', tabindex: '0', 'data-tip': 'Open the note at this line', onclick: () => lpOpenAt({ path: r.path, label: r.text, date: r.due || td, line: r.line }) }, h('span', { class: 'hub-lp-rt1', text: lpClip(r.text, 140) }), h('span', { class: 'hub-lp-rt2 hub-small hub-muted', text: when + (r.list ? ' · ' + r.list : '') }), r.repeat ? h('span', { class: 'hub-lp-fc hub-lp-rep', 'data-tip': 'Repeats: ' + r.repeat, text: '↻ ' + lpClip(r.repeat, 30) }) : null);
  row.append(box, txt);
  if (!r.done && r.due) { const sn = h('button', { class: 'hub-btn flat sm', 'aria-label': 'Move: ' + r.text, 'data-tip': 'Move to another day', onclick: () => lpSnoozePop(sn, r) }, ico('clock'), 'Snooze'); row.append(sn); }
  if (!r.done) row.append(lmRemEditBtn(row, r));
  return row;
}
function lpRemindersTab() {
  const host = lpTabHost('reminders'); host.append(lpTop('reminders'), lmRemAddCard());
  const body = h('div', { class: 'hub-lp-remb' }); host.append(body);
  lpFill(body, async () => {
    if (!lpLife()) return [lpNoEngine()];
    const r = await lpRead('reminders'); if (r === null) return [lpErrBox(() => { lpBump(); P.refresh(); })];
    const td = todayKey(), all = (Array.isArray(r) ? r : []).map(lpReminder).filter(Boolean);
    if (!all.length) return [h('div', { class: 'hub-lp-state hub-lp-first', 'data-kind': 'first' }, ico('clock'), h('b', { text: 'No reminders yet' }), h('span', { class: 'hub-muted', text: 'Say it in the assistant and it becomes a task with a date in your Reminders note. It shows up here when it is due.' }), h('button', { class: 'hub-lp-ex hub-lp-exb', type: 'button', text: 'remind me to renew the car insurance on 3 December at 10am', onclick: () => lifeOpenAssistant('remind me to renew the car insurance on 3 December at 10am') }), h('button', { class: 'hub-btn pri', text: 'Try this example', onclick: () => lifeOpenAssistant('remind me to renew the car insurance on 3 December at 10am') }))];
    const open = all.filter((x) => !x.done), cmp = (a, b) => ((a.due || '9999') + a.time < (b.due || '9999') + b.time ? -1 : 1);
    const g = { over: open.filter((x) => x.due && x.due < td).sort(cmp), today: open.filter((x) => x.due === td).sort(cmp), soon: open.filter((x) => x.due > td && x.due <= addDays(td, 7)).sort(cmp), later: open.filter((x) => x.due > addDays(td, 7)).sort(cmp), nodate: open.filter((x) => !x.due) };
    const done = all.filter((x) => x.done).sort((a, b) => (a.due < b.due ? 1 : -1)).slice(0, 8), out = [];
    out.push(lpTiles([lpTile({ hue: 'rose', value: String(g.over.length), label: 'Overdue', sub: g.over.length ? 'oldest ' + lpDay(g.over[0].due) : 'all clear' }), lpTile({ hue: 'butter', value: String(g.today.length), label: 'Today' }), lpTile({ hue: 'sky', value: String(g.soon.length), label: 'Next 7 days' }), lpTile({ hue: 'stone', value: String(g.later.length + g.nodate.length), label: 'Later' })]));
    [['over', 'Overdue', 'rose', 'flag'], ['today', 'Today', 'butter', 'calcheck'], ['soon', 'Next 7 days', 'sky', 'calendar'], ['later', 'Later', 'stone', 'clock'], ['nodate', 'No date', 'stone', 'list']].forEach(([k, t, hue, ic]) => {
      if (g[k].length) out.push(lpCard({ hue, icon: ic, title: t, count: g[k].length }, h('div', { class: 'hub-lp-rems' }, g[k].slice(0, k === 'later' ? 30 : 60).map((x) => lpRemRow(x, td)))));
    });
    if (done.length) out.push(lpCard({ hue: 'sage', icon: 'check', title: 'Done recently', count: done.length }, h('div', { class: 'hub-lp-rems' }, done.map((x) => lpRemRow(x, td)))));
    return out;
  });
  return host;
}

/* ================= LISTS ================= */
function lpListsTab() {
  const host = lpTabHost('lists'); host.append(lpTop('lists'));
  const body = h('div', { class: 'hub-lp-listb' }); host.append(body);
  lpFill(body, async () => {
    if (!lpLife()) return [lpNoEngine()];
    const ls = await lpRead('lists'); if (ls === null) return [lpErrBox(() => { lpBump(); P.refresh(); })];
    const allL = (Array.isArray(ls) ? ls : []).map((l) => (l && typeof l === 'object' ? { name: lpPlain(l.name || l.title), path: lpS(l.path), open: lpN(l.open), done: lpN(l.done) } : null)).filter((l) => l && l.name), lists = allL.filter((l) => lmArchived().indexOf(lpNorm(l.name)) < 0);
    if (!lists.length) return [lmListsBar(), lmArchivedBox(allL), h('div', { class: 'hub-lp-state hub-lp-first', 'data-kind': 'first' }, ico('list'), h('b', { text: 'No lists yet' }), h('span', { class: 'hub-muted', text: 'A list is a note of tick items, like groceries. Say what to add and the list is made for you.' }), h('button', { class: 'hub-lp-ex hub-lp-exb', type: 'button', text: 'add milk, eggs and bread to groceries', onclick: () => lifeOpenAssistant('add milk, eggs and bread to groceries') }), h('button', { class: 'hub-btn pri', text: 'Try this example', onclick: () => lifeOpenAssistant('add milk, eggs and bread to groceries') }))];
    const U = lpU(), cur = lists.find((l) => lpNorm(l.name) === U.pick.list) || lists[0], out = [];
    out.push(h('div', { class: 'hub-lp-lchips', role: 'tablist', 'aria-label': 'Your lists' }, lists.map((l) => h('button', { class: 'hub-chip hub-lp-lc' + (l === cur ? ' on' : ''), role: 'tab', 'aria-selected': String(l === cur), 'data-hue': l === cur ? 'sage' : 'stone', onclick: () => { U.pick.list = lpNorm(l.name); P.saveUi(); P.refresh(); } }, lpClip(l.name, 28), h('em', { text: String(l.open) }))), lmNewListChip()));
    const detail = await lpRead('list', cur.name);
    if (detail === null) { out.push(lpErrBox(() => { lpBump(); P.refresh(); })); return out; }
    const src = detail && Array.isArray(detail.items) ? detail : { items: [] }, ref = { name: cur.name, path: lpS(detail && detail.path) || cur.path };
    const items = src.items.map((it) => lpListItem(it, ref)).filter(Boolean), openI = items.filter((i) => !i.done), doneI = items.filter((i) => i.done);
    const inp = h('input', { type: 'text', class: 'hub-askin hub-lp-add', placeholder: 'Add to ' + lpClip(cur.name, 24) + '…', 'aria-label': 'Add an item to ' + cur.name, maxlength: '200' });
    const go = async () => { const v = inp.value; if (!v.trim()) return; inp.disabled = true; const ok = await lpAddItem(ref, v); inp.disabled = false; if (!ok) { try { inp.focus(); } catch (e) { /* ignore */ } } };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const row0 = (it) => h('div', { class: 'hub-lp-li' + (it.done ? ' done' : '') }, h('button', { class: 'hub-lp-check' + (it.done ? ' on' : ''), role: 'checkbox', 'aria-checked': String(it.done), 'aria-label': (it.done ? 'Put back: ' : 'Tick off: ') + it.text, 'data-tip': it.done ? 'Put this item back on the list' : 'Tick it off in the note, with Undo', onclick: () => lpCheck(it, !it.done) }, it.done ? ico('check') : null),
      h('span', { class: 'hub-lp-lt', role: 'button', tabindex: '0', 'data-tip': 'Open the note at this item', text: lpClip(it.text, 160), onclick: () => lpOpenAt({ path: it.path, label: it.text, date: todayKey(), line: it.line }) }));
    const row = (it, i) => lmListRow(row0(it), it, i, it.done ? 0 : openI.length);
    const card = lpCard({ hue: 'sage', icon: 'list', title: cur.name, count: openI.length + ' open' + (doneI.length ? ' · ' + doneI.length + ' done' : '') },
      [h('div', { class: 'hub-lp-addrow' }, inp, h('button', { class: 'hub-btn pri', text: 'Add', onclick: go })),
        openI.length ? h('div', { class: 'hub-lp-items' }, openI.map(row)) : h('div', { class: 'hub-muted hub-small hub-lp-clear', text: items.length ? 'Everything on this list is ticked off.' : 'Nothing on this list yet. Type above, or tell the assistant.' }),
        doneI.length ? h('details', { class: 'hub-lp-donebox' }, h('summary', { text: doneI.length + ' ticked off' }), h('div', { class: 'hub-lp-items' }, doneI.slice(0, 40).map(row))) : null,
        h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn flat', onclick: () => openFilePath(ref.path, null) }, ico('clip'), 'Open the note'), h('button', { class: 'hub-btn flat', 'data-tip': 'Hide this list from this tab. The note is not touched', onclick: () => lmArchive(cur.name, true) }, 'Archive this list'))]);
    out.push(card, lmArchivedBox(allL));
    return out;
  });
  return host;
}

/* ================= WHERE THINGS ARE (stash) ================= */
function lpStashTab() {
  const host = lpTabHost('stash'); host.append(lpTop('stash'), lmStashAddCard());
  const res = h('div', { class: 'hub-lp-stashres' });
  const inp = h('input', { type: 'search', class: 'hub-askin hub-lp-search', placeholder: 'Where did I keep the passport?', 'aria-label': 'Search where things are', value: lpQuery('stash') });
  let token = 0;
  const row = (e) => h('div', { class: 'hub-lp-er', role: 'button', tabindex: '0', 'data-tip': 'Open the note at this line', onclick: () => lpOpenAt(Object.assign({}, e, { domain: 'stash' })) }, h('span', { class: 'hub-lp-et', text: lpDay(e.date) }), h('span', { class: 'hub-lp-em' }, h('span', { class: 'hub-lp-el', text: lpClip(e.label, 80) }), e.text ? h('span', { class: 'hub-lp-ex2', text: lpClip(e.text, 200) }) : null), lmStashActs(e));
  const run = async () => {
    const q = inp.value.trim(), t = ++token; lpQuery('stash', inp.value); res.empty();
    if (!lpLife()) { res.append(lpNoEngine()); return; }
    res.append(h('div', { class: 'hub-lp-load' }, h('span', { class: 'hub-lp-pulse' }), h('span', { class: 'hub-muted hub-small', text: q ? 'Searching…' : 'Reading…' })));
    let list = null;
    if (q) { const r = await lpRead('stash', q); list = Array.isArray(r) ? r.map((x) => lpEntry(Object.assign({ domain: 'stash' }, x))).filter(Boolean) : null; }
    else list = (await lpEntries('stash', lpAllFrom(), todayKey())) || null;
    if (t !== token || host.isConnected === false) return;
    res.empty();
    if (list === null) { res.append(lpErrBox(run)); return; }
    if (!list.length) { res.append(q ? h('div', { class: 'hub-lp-state', 'data-kind': 'empty' }, h('b', { text: 'Nothing matches "' + lpClip(q, 40) + '"' }), h('span', { class: 'hub-muted', text: 'Try one word, like "passport" or "keys".' }))
      : h('div', { class: 'hub-lp-state hub-lp-first', 'data-kind': 'first' }, ico('compass'), h('b', { text: 'Nothing saved yet' }), h('span', { class: 'hub-muted', text: 'Tell the assistant where you put something and it remembers, across all time.' }), h('button', { class: 'hub-lp-ex hub-lp-exb', type: 'button', text: 'my passport is in the blue drawer', onclick: () => lifeOpenAssistant('my passport is in the blue drawer') }), h('button', { class: 'hub-btn pri', text: 'Try this example', onclick: () => lifeOpenAssistant('my passport is in the blue drawer') }))); return; }
    const sorted = q ? list : list.slice().sort(lpCmp).reverse();
    res.append(h('div', { class: 'hub-muted hub-small hub-lp-sinfo', text: q ? sorted.length + (sorted.length === 1 ? ' match' : ' matches') : 'Most recent first: ' + sorted.length + ' saved' }), h('div', { class: 'hub-lp-days' }, sorted.slice(0, 60).map(row)));
    if (typeof applyTips === 'function') applyTips(res);
  };
  inp.addEventListener('input', debounce(run, 250));
  host.append(h('div', { class: 'hub-lp-sbar' }, ico('search'), inp), res); run();
  return host;
}
