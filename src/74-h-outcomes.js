/* ---------- weekly outcomes, fixed and customisable ----------
   They live in Chartroom Hub/Outcomes.md (63-p6-routines.js reads and writes it). What was wrong before:
   1. This week was found by an exact key (this Monday). A section dated any other day, or a different week start, made Home look empty and
      Save wrote a second, duplicate section. Now the section that COVERS today is used.
   2. A tagged task counted forever: a task finished three weeks ago still filled this week's bar when a tag was reused. Now a done task
      counts only when it was finished in that week (the done log), and tasks in other notes count too, not only the queue note.
   3. An outcome like "Eat 1 fruit daily" has no tasks to tag, so its bar could never move. Each outcome now has a source: tagged tasks,
      manual ticks (a + button) or a property (notes you wrote that week that carry it), and an optional target.
   Customisation: edit the wording, source and target, add or remove outcomes (up to six), choose the day the week starts, and at a new week
   carry the unfinished ones over or start fresh. Past weeks stay in the note, which is the archive. */
const OUT_SOURCES = [['tasks', 'Tagged tasks', 'Progress is the tasks you tag with the outcome\'s #tag, finished this week'], ['manual', 'Manual ticks', 'You press + each time you do it. Good for habits like "eat one fruit a day"'], ['property', 'A property', 'Counts notes you wrote this week that have this property (and value, if you give one)']];
const outLc = (s) => String(s == null ? '' : s).toLowerCase();

/* ----- weeks ----- */
/* The first day of the week that holds dateKey, for a week that starts on startDay (0 Sunday to 6 Saturday). Pure. */
function outWeekStartOf(dateKey, startDay) { const d = D(dateKey); d.setDate(d.getDate() - ((d.getDay() - (startDay == null ? 1 : startDay) + 7) % 7)); return key(d); }
/* The saved week that covers today: the newest section dated today or earlier and less than seven days old. Pure given the weeks. */
function outCoverKey(weeks, today) { const ks = Object.keys(weeks).filter((k) => k <= today && dayDiff(today, k) < 7).sort(); return ks.length ? ks[ks.length - 1] : ''; }
const outStartDay = () => (P6OUT.startDay == null ? 1 : P6OUT.startDay);
function outCurWeekStart() { const wk = outCoverKey(P6OUT.ready ? P6OUT.weeks : (P.ui.outcomes || {}), todayKey()); return wk || outWeekStartOf(todayKey(), outStartDay()); }
const weekOutcomes = (wk) => p6OutGet(wk || outCurWeekStart());
/* Friday to Sunday the guided review plans the week that is coming; otherwise outcomes belong to this week. */
const planWeek = () => { const cur = outCurWeekStart(), since = dayDiff(todayKey(), cur); return since >= 4 ? addDays(cur, 7) : cur; };

/* ----- saving ----- */
const outClean = (o, i) => ({ id: 'o' + (i + 1), text: String(o.text || '').trim(), tag: o.tag, source: ['manual', 'property'].indexOf(o.source) >= 0 ? o.source : 'tasks', target: Math.max(0, Math.min(999, parseInt(o.target, 10) || 0)), done: Math.max(0, Math.min(999, parseInt(o.done, 10) || 0)), prop: String(o.prop || '').trim(), val: String(o.val || '').trim() });
/* list: strings or objects. Editing the wording keeps the tag (matched by position), so tasks already tagged stay counted. */
function setOutcomes(list, wk) {
  wk = wk || outCurWeekStart();
  const prev = p6OutGet(wk).length ? p6OutGet(wk) : undefined, used = new Set();
  const out = list.map((x) => (typeof x === 'string' ? { text: x, _str: true } : x)).filter((x) => x && String(x.text || '').trim()).slice(0, OUT_MAX).map((x, i) => {
    const old = prev && prev[i]; let tag = x.tag || (old && old.tag) || slugTag(String(x.text).trim().split(/\s+/).slice(0, 2).join('-')).slice(0, 24) || 'outcome' + (i + 1), n = 2; const base = tag;
    while (used.has(tag)) tag = base.slice(0, 21) + '-' + (n++);
    used.add(tag);
    return outClean(Object.assign({}, x._str && old ? { source: old.source, target: old.target, done: old.done, prop: old.prop, val: old.val } : {}, x, { tag }), i); /* plain text keeps what the old outcome at that place had */
  });
  p6OutPut(wk, out); P.logEvent('outcome'); P.learn('outcomes');
  return () => { p6OutPut(wk, prev); };
}
function outSetDay(day) { const prev = P6OUT.startDay; P6OUT.startDay = day; P6OUT.ready ? p6OutSave() : null; return () => { P6OUT.startDay = prev; if (P6OUT.ready) p6OutSave(); }; }

/* ----- progress ----- */
/* Pure core. ctx = { tasks (queue), vault (tasks in notes: { state, text, tags, n }), donelog, notes, fmOf(note) }. Returns { done, total, src, tasks, notes }. */
function outProgressCore(o, wk, ctx) {
  const end = addDays(wk, 6), tag = outLc(o.tag), target = o.target > 0 ? o.target : 0, src = o.source || 'tasks', inWeek = (d) => d >= wk && d <= end;
  if (src === 'manual') { const t = target || 1; return { done: Math.min(o.done || 0, t), raw: o.done || 0, total: t, src, tasks: [], notes: [] }; }
  if (src === 'property') {
    const hit = (ctx.notes || []).filter((n) => { const d = n.cr || n.md || ''; if (!(inWeek(n.cr || '') || inWeek(n.md || ''))) return false; void d; const fm = ctx.fmOf ? ctx.fmOf(n) : null; if (!fm || !o.prop) return false; const k = Object.keys(fm).find((x) => outLc(x) === outLc(o.prop)); if (!k) return false; const v = fm[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) return false; return !o.val || [].concat(v).some((x) => outLc(String(x).replace(/^\[\[|\]\]$/g, '')) === outLc(o.val)); });
    const t = target || 1; return { done: Math.min(hit.length, t), raw: hit.length, total: t, src, tasks: [], notes: hit };
  }
  const mine = (ctx.tasks || []).filter((t) => (t.tags || []).some((x) => outLc(x) === tag));
  const vault = (ctx.vault || []).filter((t) => (t.tags || []).some((x) => outLc(x) === tag));
  const log = (text) => (ctx.donelog || []).filter((e) => e.t === text);
  /* a done task counts when it was finished in this week; with no record of when, a queue task counts and a task in a note counts if the note changed this week */
  const counted = mine.filter((t) => t.done && (log(t.text).length ? log(t.text).some((e) => inWeek(e.d)) : true)).length + vault.filter((t) => t.state === 'done' && (log(t.text).length ? log(t.text).some((e) => inWeek(e.d)) : inWeek(t.n.md || ''))).length;
  const all = mine.length + vault.length, total = target || all;
  return { done: Math.min(counted, total), raw: counted, total, src, tasks: mine, vault, notes: [] };
}
function outCtx() {
  let vault = []; try { vault = scanVaultTasks().filter((t) => !isOwnFile(t.n.path)); } catch (e) { vault = []; }
  return { tasks: P.store.tasks, vault, donelog: P.ui.donelog, notes: P.store.notes().filter((n) => !isOwnFile(n.path)), fmOf: (n) => { const c = P.app.metadataCache.getFileCache(n.file); return c && c.frontmatter ? c.frontmatter : null; } };
}
function outcomeProgress(o, wk) { return outProgressCore(o, wk || outCurWeekStart(), outCtx()); }
const outMet = (pr) => pr.total > 0 && pr.done >= pr.total;
const outWord = (o, pr) => (pr.src === 'manual' ? pr.done + ' of ' + pr.total + ' ticks' : pr.src === 'property' ? pr.raw + ' of ' + pr.total + ' notes this week' : pr.total ? pr.done + ' of ' + pr.total + ' tasks done' : 'no tasks yet');

/* ----- the guided review still uses plain inputs ----- */
function outcomeInputs(vals) {
  const box = h('div', { class: 'hub-oin' });
  [0, 1, 2].forEach((i) => box.append(h('label', { class: 'hub-dayadd' }, h('b', { class: 'hub-faint', text: String(i + 1) }), h('input', { placeholder: ['The one thing that would make this week a win', 'A second outcome', 'A third, if you have one'][i], 'aria-label': 'Outcome ' + (i + 1), value: (vals[i] && vals[i].text) || '' }))));
  return { el: box, values: () => [...box.querySelectorAll('input')].map((x) => x.value) };
}

/* ----- the section ----- */
const outRange = (wk) => { const a = D(wk), b = D(addDays(wk, 6)), f = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); return f(a) + ' to ' + f(b); };
function outPastWeeks(cur) {
  const W = P6OUT.ready ? P6OUT.weeks : (P.ui.outcomes || {});
  return Object.keys(W).filter((k) => k < cur).sort().reverse().slice(0, 4).map((k) => { const ps = W[k].map((o) => outcomeProgress(o, k)); return { wk: k, met: ps.filter(outMet).length, n: W[k].length, items: W[k] }; });
}
function outEditor(O, wk, done) {
  const rows = h('div', { class: 'v8h-oed' }), day = h('select', { 'aria-label': 'The week starts on', 'data-tip': 'Which day your week starts. Saved in the Outcomes note' }, OUT_DAYS.map((d, i) => { const op = h('option', { value: String(i), text: d }); if (i === outStartDay()) { op.selected = true; op.setAttribute('selected', 'selected'); } return op; }));
  const addRow = (o) => {
    o = o || { text: '', source: 'tasks', target: 0 };
    const text = h('input', { class: 'v8h-ot', placeholder: 'An outcome, for example: Eat one fruit a day', 'aria-label': 'Outcome', value: o.text || '' });
    const src = h('select', { 'aria-label': 'Where progress comes from', 'data-tip': 'Tagged tasks, manual ticks, or a property' }, OUT_SOURCES.map(([v, l]) => { const op = h('option', { value: v, text: l }); if (v === (o.source || 'tasks')) { op.selected = true; op.setAttribute('selected', 'selected'); } return op; }));
    const target = h('input', { type: 'number', min: '0', max: '999', class: 'v8h-on', 'aria-label': 'Target', placeholder: 'Target', value: o.target ? String(o.target) : '', 'data-tip': 'How many to reach. Leave empty to count every tagged task' });
    const prop = h('input', { class: 'v8h-op', 'aria-label': 'Property name', placeholder: 'Property, e.g. Mood', value: o.prop || '' }), val = h('input', { class: 'v8h-ov', 'aria-label': 'Property value (optional)', placeholder: 'Value (optional)', value: o.val || '' });
    const row = h('div', { class: 'v8h-orow' }, h('div', { class: 'v8h-o1' }, text, h('button', { type: 'button', class: 'hub-btn flat', 'aria-label': 'Remove this outcome', 'data-tip': 'Remove this outcome from the week', text: '×', onclick: () => row.remove() })),
      h('div', { class: 'v8h-o2' }, src, target, prop, val, o.tag ? h('span', { class: 'hub-faint hub-small', text: '#' + o.tag, 'data-tip': 'Tasks with this tag count here' }) : null));
    row.v8 = { o, text, src, target, prop, val };
    const sync = () => { prop.hidden = val.hidden = src.value !== 'property'; target.placeholder = src.value === 'tasks' ? 'Target (optional)' : 'Target'; };
    src.addEventListener('change', sync); sync(); rows.append(row);
  };
  O.forEach((o) => addRow(o)); if (!O.length) addRow();
  const collect = () => [...rows.children].map((r) => Object.assign({}, r.v8.o, { text: r.v8.text.value, source: r.v8.src.value, target: r.v8.target.value, prop: r.v8.prop.value, val: r.v8.val.value })).filter((x) => x.text.trim());
  const addBtn = h('button', { type: 'button', class: 'hub-btn flat', text: '+ Add an outcome', onclick: () => { if (rows.children.length >= OUT_MAX) { toast('Up to ' + OUT_MAX + ' outcomes a week keeps the week focused'); return; } addRow(); } });
  return h('div', { class: 'v8h-oedit' }, h('div', { class: 'hub-muted hub-small hub-gap', text: 'Name results, not tasks. Pick where progress comes from for each one.' }), rows,
    h('div', { class: 'hub-chips hub-gap2' }, addBtn, h('label', { class: 'hub-small hub-muted v8h-oday' }, 'Week starts on ', day)),
    h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', text: 'Save outcomes', onclick: () => {
      const list = collect(), d = Number(day.value), undoDay = d !== outStartDay() ? outSetDay(d) : null; if (undoDay) { /* the week may now begin on another day */ }
      const wk2 = outCurWeekStart(), undo = setOutcomes(list, wk || wk2);
      done(true); toast(list.length ? 'Outcomes saved' : 'Outcomes cleared', () => { undo(); if (undoDay) undoDay(); P.refresh(); }); P.refresh(); } }),
    h('button', { class: 'hub-btn flat', text: 'Cancel', onclick: () => done(false) })));
}
function outcomesSection(B) {
  const U = P.ui, wk = outCurWeekStart(), O = weekOutcomes(wk), head = { hue: 'teal', icon: 'target', title: 'This week\'s outcomes', tour: 'outcomes', count: outRange(wk) };
  const stop = () => { U.outEdit = false; P.refresh(); };
  const editBtn = h('button', { class: 'hub-btn flat', text: 'Edit', 'data-tip': 'Change the wording, where progress comes from, the targets and the day the week starts', onclick: () => { U.outEdit = true; P.refresh(); } });
  if (U.outEdit) return section(Object.assign(head, { body: outEditor(O, O.length ? wk : '', (saved) => { U.outEdit = false; if (!saved) P.refresh(); }) }));
  if (!O.length) {
    const past = outPastWeeks(wk), last = past[0];
    const body = h('div', { class: 'v8h-oroll' });
    if (last) {
      const keep = last.items.filter((o) => !outMet(outcomeProgress(o, last.wk)));
      body.append(h('div', { class: 'hub-muted', text: 'A new week. Last week (' + outRange(last.wk) + '): ' + last.met + ' of ' + last.n + ' met.' }),
        h('div', { class: 'hub-chips hub-gap2' },
          keep.length ? h('button', { class: 'hub-btn pri', text: 'Carry over the ' + keep.length + ' unfinished', 'data-tip': 'Copy the outcomes you did not finish into this week with the progress reset. Last week stays in the note as the archive', onclick: () => { const undo = setOutcomes(keep.map((o) => Object.assign({}, o, { done: 0 })), wk); toast('Carried over ' + keep.length, () => { undo(); P.refresh(); }); P.refresh(); } }) : null,
          h('button', { class: 'hub-btn' + (keep.length ? '' : ' pri'), text: 'Carry over all', 'data-tip': 'Copy every outcome into this week with the progress reset', onclick: () => { const undo = setOutcomes(last.items.map((o) => Object.assign({}, o, { done: 0 })), wk); toast('Carried over ' + last.items.length, () => { undo(); P.refresh(); }); P.refresh(); } }),
          h('button', { class: 'hub-btn', text: 'Start fresh', onclick: () => { U.outEdit = true; P.refresh(); } })));
    } else body.append(h('div', { class: 'hub-muted hub-small hub-gap', text: 'Name a few results, not tasks, that would make this week a win.' }), h('button', { class: 'hub-btn pri', text: 'Name this week\'s outcomes', onclick: () => { U.outEdit = true; P.refresh(); } }));
    return section(Object.assign(head, { body }));
  }
  const rows = h('div', { class: 'hub-outs' });
  O.forEach((o, oi) => {
    const pr = outcomeProgress(o, wk), pct = pr.total ? Math.round((100 * pr.done) / pr.total) : 0, bar = h('span', { class: 'hub-mini-prog wide' }, h('i'));
    bar.querySelector('i').setCssProps({ '--v': pct + '%' });
    let extra = null;
    if (pr.src === 'tasks') {
      const mine = pr.tasks.slice().sort((a, b) => (a.done - b.done)), shownAll = !!(U.outOpen && U.outOpen[o.tag]), vis = shownAll ? mine : mine.slice(0, 6);
      extra = mine.length ? h('ul', { class: 'hub-out-tasks' }, vis.map((t) => h('li', { class: t.done ? 'done' : '' }, h('input', { type: 'checkbox', class: 'hub-cb', checked: t.done ? true : null, 'aria-label': (t.done ? 'Reopen: ' : 'Mark done: ') + t.text, 'data-tip': t.done ? 'Done. Untick to reopen it in your queue note' : 'Mark done. Writes - [x] in your queue note, Undo is in the notice', onchange: async (e) => { const want = e.target.checked, undo = await P.store.setTaskDone(t, want); if (!undo) { e.target.checked = !want; toast('Could not find the task in ' + P.settings.readyPath); return; } P.refresh(); toast(want ? 'Marked done' : 'Reopened', async () => { await undo(); P.refresh(); }); } }), h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: t.text, 'data-tip': 'Open this task in ' + P.settings.readyPath, onclick: () => openFilePath(P.settings.readyPath, t.line) }))), mine.length > 6 ? h('li', { class: 'more' }, h('a', { class: 'hub-link', text: shownAll ? 'Show fewer' : 'Show all ' + mine.length, onclick: () => { U.outOpen = Object.assign({}, U.outOpen, { [o.tag]: !shownAll }); P.refresh(); } })) : null) : null;
      extra = [extra, h('label', { class: 'hub-dayadd sm', 'data-tip': 'Add a task for this outcome. It goes to your queue tagged #' + o.tag }, ico('plus'), h('input', { placeholder: 'Add a task', 'aria-label': 'Add a task for ' + o.text, onkeydown: async (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const v = e.target.value.trim(); e.target.value = ''; await captureText('t: ' + v + ' #' + o.tag); } } }))];
    } else if (pr.src === 'manual') {
      const set = (n) => { const list = O.map((x, i) => (i === oi ? Object.assign({}, x, { done: Math.max(0, n) }) : x)); p6OutPut(wk, list.map(outClean)); P.refresh(); };
      extra = h('div', { class: 'v8h-tick' }, h('button', { type: 'button', class: 'hub-btn', 'aria-label': 'One less: ' + o.text, text: '−', disabled: !pr.raw ? true : null, onclick: () => set(pr.raw - 1) }), h('b', { class: 'v8h-tn', text: pr.raw + ' / ' + pr.total }),
        h('button', { type: 'button', class: 'hub-btn pri', 'aria-label': 'Add one: ' + o.text, 'data-tip': 'Count one more. Saved in the Outcomes note', text: '+', onclick: () => set(pr.raw + 1) }));
    } else {
      extra = pr.notes.length ? h('ul', { class: 'hub-out-tasks' }, pr.notes.slice(0, 5).map((n) => h('li', null, h('a', { class: 'hub-wl', role: 'link', tabindex: '0', text: n.t, onclick: () => openNote(n) })))) : h('div', { class: 'hub-faint hub-small', text: o.prop ? 'No note this week has "' + o.prop + '"' + (o.val ? ' = ' + o.val : '') + ' yet.' : 'Choose a property in Edit.' });
    }
    rows.append(h('div', { class: 'hub-out' + (outMet(pr) ? ' v8h-met' : '') }, h('div', { class: 'tt' }, h('b', { text: o.text }), h('span', { class: 'hub-faint hub-small', text: outWord(o, pr) })), bar, extra));
  });
  const past = outPastWeeks(wk);
  const foot = h('div', { class: 'hub-foot' }, h('span', { text: O.some((o) => (o.source || 'tasks') === 'tasks') ? 'Progress needs a tag: put #' + (O.find((o) => (o.source || 'tasks') === 'tasks') || O[0]).tag + ' on a task (in your queue or a note) and it counts here once it is done this week' : 'Progress is saved in the Outcomes note' }),
    P6OUT.ready ? h('button', { class: 'hub-btn flat', text: 'Open note', 'data-tip': 'Open Chartroom Hub/Outcomes.md, where every week of outcomes is kept', onclick: () => openFilePath(p6OutPath(), null) }) : null, editBtn);
  return section(Object.assign(head, { body: [rows, past.length ? h('details', { class: 'v8h-opast' }, h('summary', { text: 'Past weeks' }), past.map((w) => h('div', { class: 'hub-muted hub-small', text: outRange(w.wk) + ': ' + w.met + ' of ' + w.n + ' met' }))) : null, foot] }));
}
