/* ---------- old notes as swipeable cards ----------
   Revisit (Home and Garden > Old notes) and Rediscover show ONE card at a time: the note title is the headline, the age ("written 4 months ago")
   and the year are small muted labels. Move with the arrow buttons, the Left and Right arrow keys, or a swipe (pointer events, so mouse and touch
   both work). A counter says "3 of 12". Motion stops when the system asks for reduced motion. Snooze reuses the Snooze menu (people.stepSnz,
   id "rv:<path>"); Done on a Revisit card is the existing "Still true" verdict. Nothing here edits a note. */
const V8C = { idx: {} }; /* which card each deck shows, kept in memory so a refresh does not jump back to the first */
const V8_SWIPE_MIN = 48;
/* Pure. dx, dy are the pointer travel in pixels. Returns 1 for a swipe left (next card), -1 for a swipe right (previous card), 0 for neither. */
function v8hSwipeDir(dx, dy) {
  if (Math.abs(dx) < V8_SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.2) return 0;
  return dx < 0 ? 1 : -1;
}
/* Pure. The index after moving dir steps in a deck of n cards (it stops at the ends). */
const v8hStep = (i, dir, n) => (n <= 0 ? 0 : Math.max(0, Math.min(n - 1, i + dir)));
const v8hReduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
const v8hSnoozeId = (n) => 'rv:' + n.path;
const v8hSnoozed = (n) => { const M = (P.ui.people && P.ui.people.stepSnz) || {}; return !!(M[v8hSnoozeId(n)] && M[v8hSnoozeId(n)] > todayKey()); };

/* A deck. items: any array; render(item, i) returns the card's inside; o.isDone(item) marks the cards already handled. */
function v8hDeck(key, items, render, o) {
  o = o || {};
  const n = items.length, root = h('div', { class: 'v8h-deck', role: 'region', 'aria-roledescription': 'carousel', 'aria-label': o.label || 'Cards', tabindex: '0', 'data-tip': 'Swipe, use the arrows, or press the Left and Right arrow keys' });
  if (!n) { root.append(o.empty || h('div', { class: 'hub-empty' }, ico('check'), 'Nothing here yet.')); return root; }
  let i = v8hStep(V8C.idx[key] || 0, 0, n);
  const counter = h('span', { class: 'v8h-count', 'aria-live': 'polite' }), prev = h('button', { type: 'button', class: 'hub-btn flat v8h-nav', 'aria-label': 'Previous card', 'data-tip': 'Previous card (Left arrow)' }, '‹'), next = h('button', { type: 'button', class: 'hub-btn flat v8h-nav', 'aria-label': 'Next card', 'data-tip': 'Next card (Right arrow)' }, '›');
  const stage = h('div', { class: 'v8h-stage' }), left = items.filter((x) => !(o.isDone && o.isDone(x))).length;
  const head = h('div', { class: 'v8h-dh' }, prev, counter, next, o.note ? h('span', { class: 'hub-muted hub-small v8h-dnote', text: o.note }) : null, left === 0 && o.doneText ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: o.doneText }) : null);
  const show = (dir) => {
    V8C.idx[key] = i; counter.textContent = (i + 1) + ' of ' + n; prev.disabled = i === 0; next.disabled = i === n - 1;
    stage.empty(); const card = h('div', { class: 'v8h-card' + (dir && !v8hReduced() ? ' v8h-in' + (dir > 0 ? 'r' : 'l') : '') }, render(items[i], i)); stage.append(card); applyTips(card);
  };
  const go = (dir) => { const j = v8hStep(i, dir, n); if (j === i) return; i = j; show(dir); };
  prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
  root.addEventListener('keydown', (e) => { if (e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } });
  /* swipe: pointer events work for mouse, pen and touch. A press that starts on a button or link is left alone. */
  let sx = 0, sy = 0, id = null;
  stage.addEventListener('pointerdown', (e) => { if (e.button > 0 || (e.target.closest && e.target.closest('button, a, input, select, textarea'))) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; try { stage.setPointerCapture(id); } catch (x) { /* ok */ } });
  const end = (e) => { if (id === null || e.pointerId !== id) return; const d = v8hSwipeDir(e.clientX - sx, e.clientY - sy); id = null; try { stage.releasePointerCapture(e.pointerId); } catch (x) { /* ok */ } if (d) go(d); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', () => { id = null; });
  root.append(head, stage); show(0);
  root.v8go = go; root.v8at = () => i;
  return root;
}

/* One note as a card: the TITLE is the headline; the age and year are muted labels. */
function v8hNoteCard(n, o) {
  o = o || {};
  const ex = excerptOf(n, o.len || 320), chips = [];
  if (n.pc) chips.push(chip(n.pc, hueCat(n.pc)));
  if (n.s) chips.push(chip(n.s, STATUS_HUE[n.s]));
  if (n.ty && n.ty[0]) chips.push(chip(n.ty[0], 'stone'));
  (n.tp || []).slice(0, 3).forEach((t) => chips.push(chip(t, 'butter')));
  const words = wordsOf(n);
  const acts = h('div', { class: 'hub-chips v8h-acts' });
  if (o.done) acts.append(h('div', { class: 'hub-rvdone' }, o.done));
  else {
    acts.append(h('button', { class: 'hub-btn pri v8h-b-done', text: o.doneLabel || 'Done', 'data-tip': o.doneTip || '', onclick: o.onDone }),
      snoozeMenu({ id: v8hSnoozeId(n), title: n.t, stepOnly: true }, { extra: o.extra || [] }));
  }
  acts.append(h('button', { class: 'hub-btn', text: 'Open', 'data-tip': 'Open the note', onclick: () => openNote(n) }),
    h('button', { class: 'hub-btn flat', text: 'Link to a note', 'data-tip': 'Copy [[' + n.t + ']] so you can paste a link to it into any note', onclick: () => copyLink(n.t) }));
  return h('div', { class: 'v8h-nc' },
    h('a', { class: 'v8h-title', role: 'link', tabindex: '0', text: n.t, 'data-tip': 'Open this note', onclick: () => openNote(n), onkeydown: (e) => { if (e.key === 'Enter') openNote(n); } }),
    h('div', { class: 'v8h-meta' }, n.cr ? h('span', { class: 'hub-muted hub-small', text: 'written ' + rel(n.cr) }) : null, n.cr ? h('span', { class: 'hub-chip v8h-yrchip', text: String(n.cr).slice(0, 4) }) : null, words ? h('span', { class: 'hub-muted hub-small', text: words + ' words' }) : null),
    o.why ? h('div', { class: 'hub-faint hub-small', text: o.why }) : null,
    ex ? h('div', { class: 'hub-quote2 v8h-ex', text: ex + '…' }) : h('div', { class: 'hub-faint hub-small', text: 'No text yet' }),
    chips.length ? h('div', { class: 'hub-chips v8h-props' }, chips) : null, acts);
}

/* ----- Revisit: Garden > Old notes and the Home section ----- */
function v8hRevisitDeck(key, compact) {
  const R = P.ui.revisit, list = revisitToday().filter((n) => !v8hSnoozed(n)), again = () => P.refresh();
  const rate = (n, v) => () => { const undo = rateRevisit(n, v); if (v === 'revise') openAtEnd(n); toast(VERDICT[v] + ': ' + n.t + (v === 'true' ? '. Back in ' + STEPS[Math.min((R.items[n.path].n) - 1, STEPS.length - 1)] + ' days.' : ''), () => { undo(); again(); }); again(); };
  const empty = h('div', { class: 'hub-empty' }, ico('check'), 'Nothing to revisit yet. Notes with at least 60 words appear here.');
  return { list, el: v8hDeck(key, list, (n) => {
    const d = R.today.done[n.path];
    return v8hNoteCard(n, { len: compact ? 220 : 340, why: R.today.why[n.path] || '', done: d ? h('span', { 'data-tip': revisitBackTip(n.path, d) }, chip(VERDICT[d], d === 'true' ? 'sage' : d === 'revise' ? 'butter' : 'stone')) : null,
      doneLabel: 'Reviewed', doneTip: 'Reviewed: it still holds. It it comes back later, after a longer gap each time (Still true)', onDone: rate(n, 'true'),
      extra: [['Needs revising', 'opens the note', 'Opens the note now and brings it back in 3 days', rate(n, 'revise')], ['Retire', 'for good', 'Take this note out of Revisit for good. Restore it from the Retired list on the Old notes tab. The note itself is untouched', rate(n, 'retire')]] });
  }, { label: 'Notes to revisit', isDone: (n) => !!R.today.done[n.path], doneText: 'That is today\'s revisit', empty }) };
}

/* ----- Rediscover (Home): stalled, on this day, random ----- */
function v8hRediscoverDeck(tab) {
  const items = resurfaceItems(tab).filter((x) => !v8hSnoozed(x.n)).slice(0, 12), backlog = STATUS_ORDER[1] || STATUS_ORDER[0];
  const empty = h('div', { class: 'hub-empty' }, ico('check'), tab === 'stalled' ? 'Nothing is stalled. Every note with a status moved in the last three weeks.' : tab === 'day' ? 'No notes were created on this day in earlier months or years.' : 'Not enough older notes yet.');
  return v8hDeck('rd-' + tab, items, (it) => {
    const n = it.n, extra = [];
    if (tab === 'stalled') extra.push(['Add a task', 'next step', 'Add a task to move this forward', async () => { const undo = await P.store.addTask({ text: 'Take the next step on ' + n.t, min: 30, tag: '', section: sectionFor(slugTag(n.pc)), start: 'open [[' + n.t + ']] and write one next action' }); P.refresh(); toast('Added to the queue', async () => { await undo(); P.refresh(); }); }],
      ['Park', backlog, 'Move to ' + backlog, async () => { let undo; try { undo = await P.store.setStatus(n, backlog); } catch (e) { return; } P.refresh(); toast('Moved to ' + backlog, async () => { await undo(); P.refresh(); }); }]);
    if (tab === 'day') extra.push(['Reply', 'new note', 'Creates one new note that links back to this one. The old note is never edited', () => replyToPast(n)]);
    return v8hNoteCard(n, { len: 260, why: it.note, doneLabel: 'Dismiss', doneTip: 'Hide this from Rediscover for 30 days. Undo is offered', extra,
      onDone: () => stepSnooze(v8hSnoozeId(n), addDays(todayKey(), 30), 'Dismissed for 30 days: ' + n.t) });
  }, { label: 'Rediscover notes', empty });
}
const it0note = (tab) => ({ stalled: 'Has a status, not finished, untouched for 3+ weeks', day: 'Created around this date in earlier months and years', random: 'Old notes picked for today' }[tab]);
