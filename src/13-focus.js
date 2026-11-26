/* ---------- focus: one task, a timer, and a way to stop halfway without losing the thread ----------
   Start from Up next. The timer shows in the status bar too. When you stop, either finish the task
   or park it: you write the very next step and it is saved under the task as "Next:". */
const fmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), hr = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (hr ? hr + ':' + pad(m) : m) + ':' + pad(s % 60); };
const focusLeft = (f) => f.start + (f.min + (f.extra || 0)) * 60000 - Date.now();
const focusTaskOf = (f) => P.store.tasks.find((t) => t.line === f.line) || P.store.tasks.find((t) => !t.done && t.text === f.text) || null;

/* Tasks that fit the minutes and energy chosen on Home. Real tasks lead, unless fewer than five are ready. */
function fitsNow() {
  const U = P.ui, open = P.store.tasks.filter((t) => !t.done), work = open.filter((t) => !t.prep), prep = open.filter((t) => t.prep);
  const pool = work.length < 5 ? prep.concat(work) : work.concat(prep);
  const isFirst = (t) => t.tags.indexOf('first') >= 0 && t.due && t.due <= todayKey(); /* the task set when the day was closed leads */
  return { open, work, prep, fits: pool.filter((t) => t.min <= U.mins && t.energy <= U.eng).sort((a, b) => Number(isFirst(b)) - Number(isFirst(a))) };
}
/* Pomodoro: work blocks and breaks that follow each other. A long break comes after every fourth block. */
const pomoLen = (k) => Math.max(1, Number(P.settings['pomo' + k]) || { Work: 25, Break: 5, Long: 15, Every: 4 }[k]);
function pomoStart(task) {
  P.ui.focus = { kind: 'pomo', pomo: { phase: 'work', n: 0 }, line: task ? task.line : '', text: task ? task.text : 'Pomodoro', step: task ? task.start || '' : '', min: pomoLen('Work'), start: Date.now(), extra: 0, notified: false };
  P.learn('pomodoro'); P.saveUi(); P.focusTick(); P.refresh();
}
function pomoAdvance(f) {
  const po = f.pomo;
  if (po.phase === 'work') {
    po.n++; hday(todayKey()).p = (hday(todayKey()).p || 0) + 1;
    const long = po.n % pomoLen('Every') === 0, len = long ? pomoLen('Long') : pomoLen('Break');
    po.phase = 'break'; f.min = len; f.extra = 0; f.start = Date.now(); f.notified = false;
    new Notice('Pomodoro ' + po.n + ' done. ' + (long ? 'Long break' : 'Break') + ': ' + len + ' minutes. Stand up.', 7000);
  } else { f.notified = true; new Notice('Break over. Ready for the next pomodoro?', 7000); }
  P.saveUi(); P.refresh();
}
function pomoNext() { const f = P.ui.focus; if (!f || !f.pomo) return; f.pomo.phase = 'work'; f.min = pomoLen('Work'); f.extra = 0; f.start = Date.now(); f.notified = false; P.saveUi(); P.focusTick(); P.refresh(); }
const focusLabel = (f, over) => (f.pomo ? (f.pomo.phase === 'break' ? (over ? 'Break over' : 'Break') : 'Pomodoro ' + (f.pomo.n + 1)) : over ? 'Time is up' : f.path ? 'Writing session' : 'Focus session');
function focusStart(task) {
  P.ui.focus = { line: task.line, text: task.text, min: task.min, start: Date.now(), extra: 0, notified: false, step: task.start || '' };
  P.learn('focus'); P.saveUi(); P.focusTick(); P.refresh();
}
async function focusNext() {
  await P.store.load();
  const t = fitsNow().fits[0];
  if (!t) { toast('Nothing in the queue fits the window you set on Home'); return; }
  focusStart(t);
}
function focusClear() { P.ui.focus = null; P.saveUi(); P.focusTick(); }
/* A timed writing session on one note. The word count at the end is the difference from the start. */
async function focusStartNote(n, min) {
  let w0 = 0; try { w0 = countWords(await P.app.vault.read(n.file)); } catch (e) { /* new note */ }
  P.ui.focus = { kind: 'write', path: n.path, text: 'Write: ' + n.t, min, start: Date.now(), extra: 0, notified: false, w0 };
  P.wc.set(n.path, w0); P.learn('focus'); P.saveUi(); P.focusTick(); P.refresh();
  await openAtEnd(n);
}
async function focusFinishWrite() {
  const f = P.ui.focus; if (!f) return;
  const file = P.store.fileAt(f.path); let words = f.w0;
  try { if (file) words = countWords(await P.app.vault.read(file)); } catch (e) { /* keep the start count */ }
  const gain = Math.max(0, words - f.w0), mins = Math.max(1, Math.round((Date.now() - f.start) / 60000));
  HABIT().sessions.push({ d: todayKey(), min: mins, words: gain }); if (HABIT().sessions.length > 200) HABIT().sessions.shift();
  focusClear(); P.learn('write'); P.refresh();
  toast(gain ? 'Nice. ' + gain + ' words in ' + mins + ' minute' + (mins === 1 ? '' : 's') + '.' : 'Session finished. ' + mins + ' minute' + (mins === 1 ? '' : 's') + ' on the note.');
}
async function focusDone() {
  if (P.ui.focus && P.ui.focus.path) return focusFinishWrite();
  const f = P.ui.focus, t = f && focusTaskOf(f);
  focusClear();
  const undo = t ? await P.store.setTaskDone(t, true) : null;
  P.refresh();
  toast('Done: ' + (f ? f.text : 'task'), undo ? async () => { await undo(); P.refresh(); } : null);
}
function focusPark() {
  new AskModal(P.app, { title: 'Where did you stop?', placeholder: 'The very next step, in a few words', cta: 'Park it', onSubmit: async (v) => {
    const f = P.ui.focus, t = f && focusTaskOf(f);
    focusClear();
    const undo = t ? await P.store.setTaskNext(t, v) : null;
    P.refresh();
    toast('Parked. Next: ' + v, undo ? async () => { await undo(); P.refresh(); } : null);
  } }).open();
}
function focusMore() { const f = P.ui.focus; if (!f) return; f.extra = (f.extra || 0) + 5; f.notified = false; P.saveUi(); P.focusTick(); P.refresh(); }

/* The big card that replaces the pick while a session runs. */
function focusCard() {
  const f = P.ui.focus, over = focusLeft(f) <= 0;
  if (f.path) {
    const n = P.store.notes().find((x) => x.path === f.path);
    return h('div', { class: 'hub-focus' + (over ? ' over' : '') },
      h('div', { class: 'lb' }, ico('pen'), h('span', { class: 'hub-flb', text: over ? 'Time is up' : 'Writing session' })),
      h('div', { class: 'hub-ftime', text: fmtClock(focusLeft(f)) }), h('div', { class: 't', text: f.text }),
      h('div', { class: 'st hub-muted', text: 'Just write. The word count is taken from the note when you finish.' }),
      h('div', { class: 'hub-fbar' }, h('i')),
      h('div', { class: 'ln' }, h('button', { class: 'hub-btn pri', onclick: () => focusFinishWrite() }, ico('check'), 'Finish'),
        n ? h('button', { class: 'hub-btn', text: 'Open the note', onclick: () => openAtEnd(n) }) : null, h('button', { class: 'hub-btn', text: '+5 min', onclick: () => focusMore() }),
        h('button', { class: 'hub-btn flat', onclick: () => { focusClear(); P.refresh(); } }, 'Stop')));
  }
  if (f.pomo) {
    const t = focusTaskOf(f), brk = f.pomo.phase === 'break', step = !brk && ((t && t.start) || f.step);
    return h('div', { class: 'hub-focus pomo' + (over ? ' over' : '') + (brk ? ' brk' : '') },
      h('div', { class: 'lb' }, ico('clock'), h('span', { class: 'hub-flb', text: focusLabel(f, over) }), h('span', { class: 'hub-muted hub-small', text: f.pomo.n + ' done' })),
      h('div', { class: 'hub-ftime', text: fmtClock(focusLeft(f)) }), h('div', { class: 't', text: brk ? 'Step away from the screen.' : f.text }),
      step ? h('div', { class: 'st' }, h('b', { text: 'Start' }), step) : null, h('div', { class: 'hub-fbar' }, h('i')),
      h('div', { class: 'ln' }, brk ? h('button', { class: 'hub-btn pri', onclick: () => pomoNext() }, ico('play'), 'Skip break') : t ? h('button', { class: 'hub-btn pri', onclick: () => focusDone() }, ico('check'), 'Task done') : null,
        !brk && over ? null : null, over && brk ? h('button', { class: 'hub-btn pri', onclick: () => pomoNext() }, ico('play'), 'Next pomodoro') : null,
        h('button', { class: 'hub-btn flat', onclick: () => { focusClear(); P.refresh(); } }, 'Stop')));
  }
  const t = focusTaskOf(f), step = (t && t.start) || f.step;
  return h('div', { class: 'hub-focus' + (over ? ' over' : '') },
    h('div', { class: 'lb' }, ico('clock'), h('span', { class: 'hub-flb', text: over ? 'Time is up' : 'Focus session' })),
    h('div', { class: 'hub-ftime', text: fmtClock(focusLeft(f)) }),
    h('div', { class: 't', text: f.text }),
    step ? h('div', { class: 'st' }, h('b', { text: 'Start' }), step) : null,
    h('div', { class: 'hub-fbar' }, h('i')),
    h('div', { class: 'ln' },
      h('button', { class: 'hub-btn pri', onclick: () => focusDone() }, ico('check'), 'Done'),
      h('button', { class: 'hub-btn', onclick: () => focusPark() }, 'Park it with a next step'),
      h('button', { class: 'hub-btn', text: '+5 min', onclick: () => focusMore() }),
      h('button', { class: 'hub-btn flat', onclick: () => { focusClear(); P.refresh(); } }, 'Stop')));
}
/* Runs every second: updates the status bar and any visible timer in place, so pages do not redraw. */
function focusTick() {
  const f = P.ui.focus, el = P.statusEl;
  if (el) {
    if (!f) el.classList.add('hub-hide');
    else { el.classList.remove('hub-hide'); el.empty(); el.append(ico('clock'), ' ' + (f.pomo && f.pomo.phase === 'break' ? 'Break ' : '') + fmtClock(focusLeft(f)) + (f.pomo && f.pomo.phase === 'break' ? '' : ' · ' + (f.text.length > 28 ? f.text.slice(0, 27) + '…' : f.text))); }
  }
  if (!f) return;
  const left = focusLeft(f), total = (f.min + (f.extra || 0)) * 60000, over = left <= 0;
  activeDocument.querySelectorAll('.hub-ftime').forEach((e) => { e.textContent = fmtClock(left); });
  activeDocument.querySelectorAll('.hub-fbar').forEach((e) => e.setCssProps({ '--p': Math.max(0, Math.min(100, 100 - (left / total) * 100)) + '%' }));
  activeDocument.querySelectorAll('.hub-focus').forEach((e) => { e.classList.toggle('over', over); const lb = e.querySelector('.hub-flb'); if (lb) lb.textContent = focusLabel(f, over); });
  if (over && f.pomo && !f.notified) { pomoAdvance(f); return; }
  if (over && !f.notified) { f.notified = true; P.saveUi(); new Notice('Time is up: ' + f.text, 9000); }
}
