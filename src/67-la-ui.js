/* ---------- LA: the Life agent in the chat (prefix la) ----------
   The step trace, the diff cards, the Auto / Ask switch, the microphone and the Life settings. The chat view (54-c1-view.js) calls into
   the methods below; every control is built with h(), nothing from HTML strings. Classes start with hub-la-. */
ICONS.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>';
ICONS.undo = '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
const LA_MAX_REC = 120000; /* a recording stops by itself after two minutes */
const LA_STARTERS = ['bench 60x8x3', 'spent 4 on coffee', 'weight 72.5', 'remind me to call the plumber next Friday', 'add milk and eggs to groceries', 'where did I keep my keys', 'how much did I spend this week', 'set the status of Write about Diwali to Complete'];
STARTERS.life = LA_STARTERS;
LA.seq = 0;
const laMmss = (ms) => { const s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); };

/* ---------- the step trace ---------- */
function laStepIcon(st) {
  if (st.status === 'run') return h('span', { class: 'hub-la-spin', role: 'img', 'aria-label': 'Working' });
  return h('span', { class: 'hub-la-sic ' + st.status, role: 'img', 'aria-label': st.status === 'err' ? 'Failed' : 'Done' }, ico(st.status === 'err' ? 'x' : 'check'));
}
function laFillTrace(host, L, redo) {
  host.empty();
  const live = L.state === 'run', open = live || L.open, running = L.steps.filter((s) => s.status === 'run').slice(-1)[0];
  const now = live ? Date.now() - L.t0 : L.ms;
  host.className = 'hub-la-trace ' + (live ? 'live' : L.state === 'err' || L.state === 'cancel' ? 'err' : 'done') + (open ? ' open' : '');
  const lead = live ? h('span', { class: 'hub-la-spin', role: 'img', 'aria-label': 'Working' }) : h('span', { class: 'hub-la-sic ' + (L.state === 'done' ? 'ok' : 'err') }, ico(L.state === 'done' ? 'check' : 'x'));
  const tt = h('button', { type: 'button', class: 'hub-la-tt', 'aria-expanded': open ? 'true' : 'false', 'aria-label': (live ? 'Working. ' : '') + 'Steps. ' + (open ? 'Collapse' : 'Expand'), disabled: live ? true : null,
    onclick: () => { L.open = !L.open; laFillTrace(host, L, redo); } },
    lead, h('span', { class: 'hub-la-ttl', text: live ? (running ? running.title : L.steps.length ? 'Working' : 'Reading your message') : laSummary(L) }), h('span', { class: 'hub-la-tm', text: live ? laSecs(now) : '' }), live ? null : ico('down', 'hub-la-chev'));
  const head = h('div', { class: 'hub-la-th' }, tt);
  if (live && redo && redo.stop) head.append(h('button', { type: 'button', class: 'hub-btn flat sm hub-la-stop', 'aria-label': 'Stop this message', text: 'Stop', onclick: redo.stop }));
  host.append(head);
  if (!open || !L.steps.length) return;
  const ol = h('ol', { class: 'hub-la-steps' });
  L.steps.forEach((st) => {
    const row = h(st.detail ? 'button' : 'div', { class: 'hub-la-step st-' + st.status + (st.open ? ' open' : '') + (st.detail ? ' has' : ''), type: st.detail ? 'button' : null, 'aria-expanded': st.detail ? (st.open ? 'true' : 'false') : null, onclick: st.detail ? () => { st.open = !st.open; laFillTrace(host, L, redo); } : null },
      laStepIcon(st), h('span', { class: 'hub-la-stt', text: st.title || '(step)' }), st.kind === 'model' ? h('span', { class: 'hub-la-sk model', text: 'AI' }) : LA_STEP_WORD[st.kind] && st.kind !== 'write' && st.kind !== 'done' ? h('span', { class: 'hub-la-sk', text: LA_STEP_WORD[st.kind] }) : null,
      st.ms != null && st.status !== 'run' ? h('span', { class: 'hub-la-sms', text: laSecs(st.ms) }) : null, st.detail ? ico('down', 'hub-la-chev') : null);
    const li = h('li', null, row); if (st.detail && st.open) li.append(h('div', { class: 'hub-la-sd', text: st.detail })); ol.append(li);
  });
  host.append(ol);
}

/* ---------- one action as a diff card ---------- */
function laOpenPath(path) { const f = P.app.vault.getAbstractFileByPath(path); if (f && f.extension === 'md') { P.app.workspace.getLeaf(false).openFile(f); return true; } return false; }
function laDiffRows(a) {
  const max = 24, rows = a.lines.slice(0, max).map((l) => [l.t === '+' ? 'a' : l.t === '-' ? 'd' : 'c', (l.t === '+' ? '+ ' : l.t === '-' ? '- ' : '  ') + l.s]);
  return { rows, more: Math.max(0, a.lines.length - max) };
}
/* Where a line went, in words: "Food in today's note", not a path. */
function laWhere(a) {
  const p = a.path ? a.path.replace(/\.md$/, '') : '', m = /(\d{4}-\d{2}-\d{2})$/.exec(p);
  if (a.kind === 'append' && m) { const dom = a.domain ? a.domain.charAt(0).toUpperCase() + a.domain.slice(1) : 'Log'; return dom + (m[1] === todayKey() ? ' in today\'s note' : ' in the note for ' + lpDay(m[1])); }
  return p;
}
const laIsEst = (a) => a.lines.some((l) => l.t === '+' && (/\[?\best::\s*(1|true|yes)/i.test(l.s) || /(^|\s)~\s?\d/.test(l.s)));
/* The first added line, without its time, bullet and fields: what a person calls this entry. */
function laLabelOf(a) {
  const l = a.lines.find((x) => x.t === '+' && /^\s*[-*]\s/.test(x.s)) || a.lines.find((x) => x.t === '+'); if (!l) return a.title;
  return laClip(l.s.replace(/^\s*[-*+]\s*(\[[ xX]\]\s*)?/, '').replace(/^\d{1,2}:\d{2}\s*·\s*/, '').replace(/\s*\^[\w-]+\s*$/, '').replace(/\s*[[(]\w+::[^\])]*[\])]/g, '').replace(/\s*·\s*$/, '').trim(), 60) || a.title;
}
const laCanEdit = (a) => a.kind === 'append' && ['food', 'money', 'gym', 'body'].indexOf(String(a.domain).toLowerCase()) >= 0;
function laCardEl(a, ctx) {
  const L = ctx.L, file = a.path ? P.app.vault.getAbstractFileByPath(a.path) : null, card = h('div', { class: 'hub-la-card st-' + a.state });
  const word = LA_STATE_WORD[a.state] || '', est = laIsEst(a);
  card.append(h('div', { class: 'hub-la-ch' }, h('span', { class: 'hub-chip', 'data-hue': a.kind === 'edit' || a.kind === 'create' ? 'rose' : a.kind === 'props' ? 'sky' : 'sage', text: LA_KIND_LABEL[a.kind] || a.kind }),
    a.domain ? h('span', { class: 'hub-chip', text: a.domain }) : null, est ? h('span', { class: 'hub-chip hub-la-est', 'data-tip': 'The model guessed a number here. Press Edit to correct it.', text: 'estimated' }) : null, a.risk === 'review' ? h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'This changes one of your own notes, so it waits for you unless you chose Apply everything', text: 'Needs approval' }) : null,
    word ? h('span', { class: 'hub-chip hub-la-state', 'data-hue': a.state === 'applied' ? 'sage' : a.state === 'failed' ? 'rose' : a.state === 'pending' ? 'butter' : null, text: word }) : null));
  const where = laWhere(a);
  card.append(h('div', { class: 'hub-la-ct' }, h('b', { text: (est ? '~ ' : '') + a.title }), where ? (file ? h('a', { class: 'hub-link hub-la-open', 'data-tip': 'Open this note', text: where, onclick: () => laOpenPath(a.path) }) : h('span', { class: 'hub-muted hub-small hub-la-where', text: where + (a.state === 'pending' ? ' (new)' : '') })) : null));
  if (a.lines.length) {
    const d = laDiffRows(a), box = h('div', { class: 'hub-diff hub-as-diff hub-la-diff' }, h('div', { class: 'hub-crow' }, c1DiffBody(d.rows)));
    if (d.more) box.append(h('div', { class: 'hub-muted hub-small hub-la-more', text: '… and ' + d.more + ' more line' + (d.more === 1 ? '' : 's') }));
    card.append(box);
  }
  if (est && a.state === 'applied') card.append(h('div', { class: 'hub-muted hub-small hub-la-tipline', text: 'This is a guess. Say "make that 450" or press Edit to correct it.' }));
  if (a.err) card.append(h('div', { class: 'hub-c1-cw hub-la-cerr', role: 'alert', text: a.err }));
  const btns = h('div', { class: 'hub-chips hub-as-acts hub-la-acts' });
  if (a.state === 'pending' || a.state === 'failed') btns.append(h('button', { type: 'button', class: 'hub-btn pri', text: a.state === 'failed' ? 'Try again' : 'Approve', 'data-tip': 'Write just this change. You can undo it.', onclick: () => ctx.apply([a.id]) }));
  if (a.state === 'pending') btns.append(h('button', { type: 'button', class: 'hub-btn', text: 'Reject', onclick: () => ctx.reject(a.id) }));
  if (a.state === 'applied') {
    if (laCanEdit(a)) btns.append(h('button', { type: 'button', class: 'hub-btn', 'data-tip': 'Correct this entry: the message box is filled in for you', onclick: () => ctx.edit(a) }, ico('pen'), 'Edit'));
    btns.append(h('button', { type: 'button', class: 'hub-btn', 'data-tip': 'Put it back as it was', onclick: () => ctx.undo(a.id) }, ico('undo'), 'Undo'));
  }
  if (a.state === 'working') btns.append(h('span', { class: 'hub-muted hub-small', text: 'Writing…' }));
  if (btns.childNodes.length) card.append(btns);
  return card;
}

/* ---------- typed error, questions, notes ---------- */
function laErrorEl(L, ctx) {
  const e = L.error, box = h('div', { class: 'hub-msg err hub-c1-err hub-as-err hub-la-err k-' + e.kind, role: 'alert' });
  box.append(h('div', { class: 'hub-c1-errhd' }, h('span', { class: 'hub-as-eic', 'aria-hidden': 'true' }, ico(e.kind === 'cancel' ? 'stop' : (e.kind === 'offline' || e.kind === 'nokey') && e.saved ? 'clock' : 'flag')), h('b', { text: e.title })),
    h('div', { class: 'hub-c1-what', text: e.what }), h('div', { class: 'hub-c1-todo' }, h('b', { text: 'What to do: ' }), e.todo));
  if (e.note) box.append(h('div', { class: 'hub-la-note', role: 'status', text: e.note }));
  const row = h('div', { class: 'hub-chips' }), keyish = e.kind === 'nokey' || e.kind === 'auth';
  if (keyish) row.append(h('button', { type: 'button', class: 'hub-btn pri', text: 'Add a key', onclick: () => P.openSettings('assistant-key') }));
  if (e.kind === 'model') row.append(h('button', { type: 'button', class: 'hub-btn pri', text: 'Change the model', onclick: () => P.openSettings('assistant') }));
  if (e.kind === 'nokey' && (e.saved || e.queued)) row.append(h('button', { type: 'button', class: 'hub-btn', text: 'Log saved lines now', onclick: () => ctx.retryPending() }));
  if (e.kind !== 'cancel' && e.kind !== 'nokey') row.append(h('button', { type: 'button', class: keyish || e.kind === 'model' ? 'hub-btn' : 'hub-btn pri', text: laCount(L, 'applied') ? 'Edit and try again' : e.kind === 'offline' ? 'Try again now' : 'Try again', onclick: () => ctx.retry() }));
  if (row.childNodes.length) box.append(row);
  if (e.raw) box.append(h('details', { class: 'hub-c1-det' }, h('summary', { text: 'Technical details' }), h('pre', { class: 'hub-c1-raw', text: e.raw })));
  return box;
}
function laQuestionsEl(L, ctx) {
  const wrap = h('div', { class: 'hub-la-qs' });
  L.questions.forEach((q) => {
    const box = h('div', { class: 'hub-la-q' }, h('div', { class: 'hub-la-qt', text: q.q }));
    if (q.options.length) box.append(h('div', { class: 'hub-chips hub-la-qc', role: 'group', 'aria-label': 'Answers' }, q.options.map((o) => h('button', { type: 'button', class: 'hub-btn hub-la-qb' + (q.kind === 'portion' ? ' portion' : ''), text: o, disabled: ctx.last ? null : true, onclick: () => ctx.answer(o) }))));
    else box.append(h('div', { class: 'hub-muted hub-small', text: ctx.last ? 'Type your answer below.' : 'This is an older question. Type your answer below.' }));
    if (q.options.length && !ctx.last) box.append(h('div', { class: 'hub-muted hub-small', text: 'These answers only work on the newest message. Type yours below.' }));
    wrap.append(box);
  });
  return wrap;
}

/* ---------- one assistant message that came from the Life engine ---------- */
AssistantView.prototype.laMessage = function (m, i, list) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const L = m.life, view = this, box = h('div', { class: 'hub-msg hub-as-a hub-la-msg st-' + L.state }), col = h('div', { class: 'hub-as-col' });
  box.append(h('span', { class: 'hub-as-av' + (L.state === 'run' ? ' busy' : ''), 'aria-hidden': 'true' }, ico('spark')), col);
  const host = h('div', { class: 'hub-la-trace' }); L.el = host;
  const redo = { stop: () => view.laCancel() };
  laFillTrace(host, L, redo); if (L.steps.length || L.state === 'run') col.append(host);
  const save = () => view.laSaveFor(view.cur);
  const ctx = {
    L, last: i === list.length - 1,
    apply: async (ids) => { await laApplyIds(L, ids, { onChange: () => view.renderChat() }); view.laAfterWrite(m); view.renderChat(); save(); },
    reject: async (id) => { await laRejectId(L, id); view.renderChat(); save(); },
    undo: async (id) => { await laUndoId(L, id); view.laAfterWrite(m); view.renderChat(); save(); },
    undoAll: async () => { for (const a of L.actions.filter((x) => x.state === 'applied').reverse()) await laUndoId(L, a.id); view.laAfterWrite(m); view.renderChat(); save(); },
    /* after part of a message was written, sending it all again could write those parts twice: put it in the box to trim instead */
    retry: () => { if (L.actions.some((x) => x.state === 'applied')) { const u = view.laUserBefore(m); view.laPrefill(u || ''); toast('Take out the parts that were already written, then press Send'); } else view.retry(); },
    edit: (a) => view.laPrefill('change ' + laLabelOf(a) + ' to '),
    retryPending: async () => { const e = L.error; let r = null; try { const eng = laEngine(); r = eng && typeof eng.retryPending === 'function' ? await eng.retryPending() : null; } catch (x) { r = null; }
      if (e) e.note = r && typeof r === 'object' ? (r.done ? 'Logged ' + r.done + (r.done === 1 ? ' saved line' : ' saved lines') + '.' : 'Nothing could be logged yet.') + (r.left ? ' ' + r.left + ' still saved for later.' : '') + (laWaitingNote(r) ? ' ' + laWaitingNote(r) : '') : 'The Life engine could not try the saved lines just now.';
      view.laAfterWrite(m); view.renderChat(); save(); view.laPaintSaved(); },
    answer: (t) => view.submit(t)
  };
  if (L.reply) { const body = h('div', { class: 'md hub-c1-sel hub-la-reply' }); col.append(body); (async () => { try { await obsidian.MarkdownRenderer.render(P.app, L.reply, body, '', view); } catch (e) { body.textContent = L.reply; } })(); }
  else if (L.state === 'done' && !L.actions.length && !L.questions.length && !L.error) col.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing to change.' }));
  (L.notes || []).forEach((n) => col.append(h('div', { class: 'hub-la-note', role: 'status', text: n })));
  if (L.partial) { const ok = laCount(L, 'applied'), bad = laCount(L, 'failed'); col.append(h('div', { class: 'hub-la-note warn', role: 'status', text: ok + ' of ' + (ok + bad) + ' changes were written. ' + bad + (bad === 1 ? ' was' : ' were') + ' not, see below.' })); }
  if (L.error) col.append(laErrorEl(L, ctx));
  if (L.actions.length) {
    const wrap = h('div', { class: 'hub-la-cards' });
    L.actions.filter((a) => a.state !== 'info' || a.lines.length).forEach((a) => wrap.append(laCardEl(a, ctx)));
    col.append(wrap);
    const pend = L.actions.filter((a) => a.state === 'pending'), done = L.actions.filter((a) => a.state === 'applied');
    const bar = h('div', { class: 'hub-chips hub-la-bulk' });
    if (pend.length > 1) bar.append(h('span', { class: 'hub-muted hub-small', text: pend.length + ' waiting for you' }), h('button', { type: 'button', class: 'hub-btn pri', text: 'Approve all ' + pend.length, onclick: () => ctx.apply(pend.map((a) => a.id)) }), h('button', { type: 'button', class: 'hub-btn', text: 'Reject all', onclick: async () => { for (const a of pend) await laRejectId(L, a.id); view.renderChat(); save(); } }));
    if (done.length > 1) bar.append(h('button', { type: 'button', class: 'hub-btn', 'data-tip': 'Put back everything this message changed', onclick: () => ctx.undoAll() }, ico('undo'), 'Undo all from this message'));
    if (bar.childNodes.length) col.append(bar);
  }
  if ((L.ticks || []).length) col.append(h('div', { class: 'hub-chips hub-la-ticks' }, L.ticks.map((t) => h('span', { class: 'hub-chip hub-la-tick', 'data-hue': t.state === 'applied' ? 'sky' : null }, ico('check'), t.title + (t.state === 'applied' ? ' ticked from Life' : ' tick undone'),
    t.state === 'applied' && t.undoId ? h('button', { type: 'button', class: 'hub-la-tu', 'aria-label': 'Undo the tick for ' + t.title, text: 'Undo', onclick: async () => { await laUndoTick(L, t.id); view.laAfterWrite(m); view.renderChat(); save(); } }) : null))));
  if (L.questions.length) col.append(laQuestionsEl(L, ctx));
  if (L.state !== 'run' && (L.reply || L.actions.length)) col.append(h('div', { class: 'hub-macts' }, L.reply ? h('button', { type: 'button', class: 'hub-btn flat', text: 'Copy', onclick: () => c1CopyText(L.reply) }) : null));
  return box;
};
/* The text of the user message that came before this answer. */
AssistantView.prototype.laUserBefore = function (m) { const l = this.list(), i = l.indexOf(m); for (let k = i - 1; k >= 0; k--) if (l[k] && l[k].role === 'user') return l[k].content; return ''; };
/* Put text in the message box without sending it (the draft too, so a redraw keeps it). */
AssistantView.prototype.laPrefill = function (text) {
  this.draft = String(text || ''); if (!this.input) return;
  this.input.value = this.draft;
  try { this.input.dispatchEvent(new Event('input')); this.input.focus(); const n = this.input.value.length; this.input.setSelectionRange(n, n); } catch (e) { /* the text is in the box anyway */ }
};
/* After a write or an undo, the pages that show numbers refresh. */
AssistantView.prototype.laAfterWrite = function (m) { try { P.store.invalidate(); P.refresh(); } catch (e) { /* the page will catch up */ } };
AssistantView.prototype.laSaveFor = function (chat) {
  if (!chat) return;
  chat.updated = Date.now(); chat.title = c1Title(chat.msgs);
  if (C1_STORE && C1_STORE.list.indexOf(chat) < 0) C1_STORE.list.push(chat);
  c1Save();
};
/* A step arrived or a write finished. The trace repaints by itself; the cards repaint only when their states changed. */
AssistantView.prototype.laRepaint = function (run) {
  if (this.cur !== run.chat || !this.chatEl) return;
  const L = run.m.life, sig = L.actions.map((a) => a.id + a.state).join() + '|' + (L.notes || []).length;
  if (sig !== L.sig || !L.el || !L.el.isConnected) { L.sig = sig; this.renderChat(); return; }
  laFillTrace(L.el, L, { stop: () => this.laCancel() });
  try { this.chatEl.scrollTop = this.chatEl.scrollHeight; } catch (e) { /* detached */ }
};

/* ---------- sending: the Life engine first, the model chat when it says "not mine" ---------- */
/* Returns true when the message was handled here, false to carry on as a plain chat. The user message is already in the list. */
AssistantView.prototype.laSubmit = async function (text, chat, list, opts) {
  const cfg = laCfg(), L = laNewTurn(cfg.mode, opts && opts.source), m = { role: 'assistant', content: '', display: '', life: L };
  const history = list.slice(0, -1).filter((x) => x.content && (x.role === 'user' || x.role === 'assistant')).slice(-10).map((x) => ({ role: x.role, content: laClip(x.content, 1500) }));
  if (this.laMic && this.laMic.state === 'offer') this.laMic = null;
  /* saved workouts: "log push day" becomes its exercise lines for the engine; "make a workout called ..." is answered here */
  const gw = typeof gwAssistant === 'function' ? await gwAssistant(text) : null;
  if (gw && gw.reply) { L.state = 'done'; L.reply = gw.reply; L.open = false; m.content = gw.reply; m.display = gw.reply; list.push(m); this.renderChat(); this.laSaveFor(chat); return true; }
  if (gw && gw.text) text = gw.text;
  list.push(m); this.laSetBusy(true);
  const ac = new AbortController(), run = { id: ++LA.seq, chat, m, ac }; this.laRun = run;
  L.timer = window.setInterval(() => { if (this.laRun === run) this.laRepaint(run); }, 500);
  this.renderChat();
  try { await laRunTurn(L, text, { history, signal: ac.signal, source: opts && opts.source, onChange: () => { if (this.laRun === run) this.laRepaint(run); } }); }
  finally { window.clearInterval(L.timer); L.timer = null; }
  const mine = this.laRun === run;
  if (mine) this.laRun = null;
  if (L.fall && !L.error) {
    const k = list.indexOf(m); if (k >= 0) list.splice(k, 1);
    if (!mine) { this.laSaveFor(chat); return true; }
    return false;
  }
  m.content = L.reply || (L.error ? L.error.title : laSummary(L)); m.display = m.content;
  L.open = false;
  this.laSaveFor(chat); P.learn('ask');
  if (L.actions.some((a) => a.state === 'applied')) this.laAfterWrite(m);
  if (mine) { this.busy = false; this.pending = null; this.draw(); this.laPaintSaved(); }
  else if (this.cur === chat) this.renderChat();
  return true;
};
/* The Send and mic buttons follow the busy state without redrawing the composer. */
AssistantView.prototype.laSetBusy = function (on) {
  const sb = this.contentEl && this.contentEl.querySelector('.hub-c1-send'); if (sb) { sb.classList.toggle('busy', !!on); sb.setAttribute('aria-label', on ? 'Working' : 'Send'); if (on) sb.setAttribute('disabled', ''); else sb.removeAttribute('disabled'); }
  this.micPaint();
};
/* Stop the running message (the Stop button, or leaving the chat). What was written stays listed with its Undo. */
AssistantView.prototype.laCancel = function () {
  const run = this.laRun; if (!run) return;
  this.laRun = null; run.ac.abort();
  const L = run.m.life;
  if (L.timer) { window.clearInterval(L.timer); L.timer = null; }
  L.state = 'cancel'; L.error = laTypedError({ cancelled: true }); L.open = false; L.ms = Date.now() - L.t0;
  L.steps.forEach((s) => { if (s.status === 'run') { s.status = 'err'; s.ms = Date.now() - s.at; } });
  run.m.content = 'Stopped'; run.m.display = 'Stopped';
  this.busy = false; this.pending = null; this.laSaveFor(run.chat); this.laSetBusy(false);
  if (this.cur === run.chat && this.contentEl && this.contentEl.isConnected) this.draw();
};
AssistantView.prototype.onClose = async function () { this.laCancel(); this.micCancel(true); };

/* ---------- the composer: one three-way choice, a help sheet, the microphone ---------- */
/* First-run note about the free tier of Gemini. The engine's ready() may say so; without that it shows once when the provider is Gemini. */
function laNeedsDisclosure() {
  try {
    if (P.ui.laDisclosed) return false;
    const eng = laEngine(); let r = null;
    try { r = eng && typeof eng.ready === 'function' ? eng.ready() : null; } catch (e) { r = null; }
    if (r && typeof r.then === 'function') r = null;
    if (r && typeof r === 'object') {
      const flag = [r.notice, r.disclosure, r.disclose, r.needsDisclosure, r.firstRun].find((x) => typeof x === 'boolean');
      if (flag !== undefined) return flag;
    }
    const l = laLlm(); return !!(l && l.provider === 'gemini');
  } catch (e) { return false; }
}
function laDisclosureEl(view) {
  const dismiss = () => { P.ui.laDisclosed = true; P.saveUi(); try { const e = laEngine(); if (e && typeof e.ackNotice === 'function') e.ackNotice(); } catch (x) { /* kept in the UI settings */ } view.laRefreshCtl(); };
  let said = ''; try { const e = laEngine(), r = e && typeof e.ready === 'function' ? e.ready() : null; said = r && typeof r.noticeText === 'string' ? r.noticeText : ''; } catch (x) { said = ''; }
  return h('div', { class: 'hub-la-disc', role: 'note' }, h('b', { text: 'Before you start: what leaves your notes' }),
    h('span', { text: said || 'When a line needs the AI, your words and the few log lines it needs are sent to your provider. On the free tier of Gemini, Google may use what you send to improve its products and people may read it. Do not type anything private, or switch to a paid key. Simple lines like "2 dosa" are never sent.' }),
    h('div', { class: 'hub-chips' }, h('button', { type: 'button', class: 'hub-btn pri', text: 'Got it', onclick: dismiss }), h('button', { type: 'button', class: 'hub-btn', text: 'Change provider', onclick: () => { dismiss(); P.openSettings('assistant'); } })));
}
AssistantView.prototype.laComposer = function (mod) {
  const out = { ctl: null, appr: null, rec: null, mic: null }, eng = laEngine();
  this.contentEl.classList.toggle('hub-la-on', laIsLife(mod));
  if (laIsLife(mod)) out.ctl = this.laCtlRow(); out.appr = this.laApprovalPill(); /* a8: Auto / Ask first applies to every tool, so it is always shown */
  out.rec = h('div', { class: 'hub-la-rec' + (this.laMic && this.laMic.state !== 'idle' ? '' : ' hub-hide'), role: 'status', 'aria-live': 'polite' });
  if ((eng && typeof eng.recorder === 'function') || window.SpeechRecognition || window.webkitSpeechRecognition) out.mic = h('button', { type: 'button', class: 'hub-as-ib hub-la-micb', disabled: this.busy ? true : null, onclick: () => this.micToggle() }, ico('mic'));
  this.laMicBtn = out.mic; this.laRecEl = out.rec; this.micPaint(); this.laPaintSaved();
  return out;
};
/* The approval choice is one small pill in the composer bar; a tap opens the three choices with what each does, on the page, so it works on a phone. */
const LA_APPR_SHORT = { all: 'Auto', notes: 'Ask first', everything: 'Ask all' };
AssistantView.prototype.laApprovalPill = function () {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const view = this, ap = laApprovalOf(laCfg()), cur = LA_APPROVAL.find((x) => x.v === ap) || LA_APPROVAL[1];
  return h('button', { type: 'button', class: 'hub-as-pill hub-la-appr', 'aria-haspopup': 'listbox', 'aria-label': 'When changes are written: ' + cur.l, 'data-tip': cur.l + '. ' + cur.hint, onclick: (e) => view.laApprPop(e.currentTarget) },
    h('span', { class: 'tl', text: LA_APPR_SHORT[ap] || cur.l }), ico('down'));
};
AssistantView.prototype.laApprPop = function (btn) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const view = this;
  c1PopUp(btn, (p, again) => {
    p.empty(); p.classList.add('hub-as-menu', 'hub-la-apm');
    const ap = laApprovalOf(laCfg()), cfg = laCfg();
    p.append(h('div', { class: 'hub-as-mg' }, h('span', { text: 'When changes are written' })));
    LA_APPROVAL.forEach((o) => p.append(c1Opt(o.l, o.hint + (o.v === 'notes' ? ' Default.' : ''), ap === o.v, async () => { if (laApprovalOf(laCfg()) !== o.v) await laSetCfg({ approval: o.v }); closePop(); view.laRefreshCtl(); })));
    p.append(h('div', { class: 'hub-la-apn hub-muted hub-small', text: 'Every change can be undone. Say "undo" to take back the last one. Estimates are marked ~ and have an Edit button.' }),
      h('label', { class: 'hub-la-asw' }, switchEl(!!cfg.dictateSend, async (v) => { await laSetCfg({ dictateSend: v }); again(); }, 'Send right after dictating'), h('span', { text: 'Send right after dictating' })));
  });
};
AssistantView.prototype.laCtlRow = function () {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const view = this, box = h('div', { class: 'hub-la-ctl' });
  if (laNeedsDisclosure()) box.append(laDisclosureEl(view));
  box.append(h('button', { type: 'button', class: 'hub-chip hub-la-saved hub-hide', onclick: () => view.laSavedTap() }));
  return box;
};
AssistantView.prototype.laRefreshCtl = function () {
  const root = this.contentEl; if (!root) return;
  const old = root.querySelector('.hub-la-ctl'); if (old) { const n = this.laCtlRow(); old.replaceWith(n); applyTips(n); }
  const oa = root.querySelector('.hub-la-appr'); if (oa) { const n = this.laApprovalPill(); oa.replaceWith(n); applyTips(n); }
  const ox = root.querySelector('.hub-x1-ctx'); if (ox) { try { const n = this.x1Context(this.mod()); ox.replaceWith(n); applyTips(n); } catch (e) { /* the header refreshes on the next draw */ } }
  this.laPaintSaved();
};
/* "Saved for later (2)": lines waiting in Chartroom Hub/Pending.md. A tap logs them if a key is there, and says what is missing if not. */
AssistantView.prototype.laPaintSaved = async function () {
  const el = this.contentEl && this.contentEl.querySelector('.hub-la-saved'), eng = laEngine(); if (!el || !eng || typeof eng.pending !== 'function') return;
  let n = 0; try { const l = await eng.pending(); n = Array.isArray(l) ? l.length : Number(l && l.length) || 0; } catch (e) { n = 0; }
  if (!el.isConnected) return;
  el.classList.toggle('hub-hide', !n); el.textContent = n ? 'Saved for later (' + n + ')' : ''; el.setAttribute('data-tip', 'Lines kept in ' + hubFolder() + '/Pending.md. Press to log them now.');
};
AssistantView.prototype.laSavedTap = async function () {
  const eng = laEngine(); if (!eng) return;
  if (!laLlm()) { toast('Add a key first. The saved lines are logged when it is there.'); P.openSettings('assistant-key'); return; }
  try { const r = typeof eng.retryPending === 'function' ? await eng.retryPending() : null; toast(r && r.done ? 'Logged ' + r.done + (r.done === 1 ? ' saved line' : ' saved lines') + (r.left ? ', ' + r.left + ' still waiting' : '') + (laWaitingNote(r) ? '. ' + laWaitingNote(r) : '') : laWaitingNote(r) || 'Nothing could be logged just now'); this.laAfterWrite(); } catch (e) { toast('Could not try the saved lines just now'); }
  this.laPaintSaved();
};

/* mic: idle, starting, rec (timer and cancel), busy (transcribing), err (in words) */
AssistantView.prototype.micState = function () { const s = (this.laMic && this.laMic.state) || 'idle'; return s === 'offer' ? 'idle' : s; };
AssistantView.prototype.micToggle = function () { const s = this.micState(); if (s === 'idle' || s === 'err' || s === 'offer') return this.micStart(); if (s === 'rec') return this.micStop(); };
/* Check that dictation can work before anyone speaks for twenty seconds: it needs a key, and the engine turns speech into text with Gemini only. */
function laMicReady() {
  const l = laLlm(), eng = laEngine();
  if (!l) return { ok: false, key: true, msg: 'Dictation needs a Gemini key and none is saved. Add one first, or type instead.' };
  if (l.format !== 'gemini') return { ok: false, key: true, msg: 'Dictation needs Gemini, and your provider is ' + ((PROVIDERS[l.provider] || {}).label || l.provider) + '. Switch to Gemini on Connection, or use the microphone on your keyboard.' };
  try { const r = eng && typeof eng.ready === 'function' ? eng.ready() : null; if (r && typeof r === 'object' && typeof r.then !== 'function' && r.ok === false && /key/i.test(String(r.why || ''))) return { ok: false, key: true, msg: 'Dictation needs a Gemini key and none is saved. Add one first, or type instead.' }; } catch (e) { /* the engine says later */ }
  return { ok: true };
}
function laMicError(e) {
  const n = String((e && e.name) || ''), t = String((e && (e.message || e.error)) || e || '');
  if (/NotAllowed|PermissionDenied|Security/i.test(n) || /permission|denied|not allowed/i.test(t)) return 'The microphone is blocked for Obsidian. Allow it in your system settings (on iPhone: Settings, Obsidian, Microphone), then press the microphone again. You can still type.';
  if (/NotFound|DevicesNotFound/i.test(n) || /no (microphone|audio)|not found/i.test(t)) return 'No microphone was found. Plug one in or check your system sound settings. You can still type.';
  if (/NotReadable|Abort|busy|in use/i.test(n + ' ' + t)) return 'The microphone is being used by another app. Close it and try again.';
  return t ? 'Recording did not work: ' + laClip(t, 160) + '. You can still type.' : 'Recording did not work here. You can still type.';
}
AssistantView.prototype.micStart = async function () {
  if (this.busy) return;
  if (dictMode() !== 'gemini' && this.input) { /* built-in dictation first (unless Gemini only); falls back to the recorder if it fails */
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
    const tok0 = {}, view = this;
    const nat = dictNativeRun(this.input, () => { if (view.laMic && view.laMic.tok === tok0) { window.clearInterval(view.laMic.timer); view.laMic = null; view.draft = view.input.value; view.micPaint(); } }, (err, got) => {
      if (view.laMic && view.laMic.tok === tok0) { window.clearInterval(view.laMic.timer); view.laMic = null; }
      if (got) { view.micPaint(); return; }
      if (dictMode() !== 'native') { view.micStart2(); return; }
      view.laMic = { state: 'err', msg: 'Built-in dictation did not work here (' + (err || 'error') + '). Use your keyboard\'s mic key, or switch the engine to Gemini with the arrow beside the mic.' }; view.micPaint();
    });
    if (nat) {
      const st = { state: 'rec', tok: tok0, rec: { cancel: () => { try { nat.abort(); } catch (e) { /* ended */ } } }, native: nat, t0: Date.now() };
      st.timer = window.setInterval(() => { if (this.laMic === st) this.micPaint(); }, 250); this.laMic = st; this.micPaint(); return;
    }
    if (dictMode() === 'native') { this.laMic = { state: 'err', msg: 'This device has no built-in dictation here. Use your keyboard\'s mic key, or switch the engine to Gemini with the arrow beside the mic.' }; this.micPaint(); return; }
  }
  return this.micStart2();
};
AssistantView.prototype.micStart2 = async function () {
  const eng = laEngine(); if (!eng || typeof eng.recorder !== 'function' || this.busy) return;
  const ready = laMicReady(); if (!ready.ok) { this.laMic = { state: 'err', msg: ready.msg, key: ready.key }; this.micPaint(); return; }
  const tok = {}; this.laMic = { state: 'starting', tok }; this.micPaint();
  let rec;
  try {
    rec = eng.recorder(); const r = await rec.start();
    if (r && r.ok === false) throw new Error(r.error || 'could not start');
  } catch (e) { if (this.laMic && this.laMic.tok === tok) { this.laMic = { state: 'err', msg: laMicError(e) }; this.micPaint(); } return; }
  if (!this.laMic || this.laMic.tok !== tok) { try { rec.cancel(); } catch (e) { /* gone */ } return; }
  const st = { state: 'rec', tok, rec, t0: Date.now() };
  st.timer = window.setInterval(() => { if (this.laMic === st) { if (Date.now() - st.t0 >= LA_MAX_REC) this.micStop(); else this.micPaint(); } }, 250);
  this.laMic = st; this.micPaint();
};
AssistantView.prototype.micCancel = function (quiet) {
  const st = this.laMic; if (!st) return;
  if (st.timer) window.clearInterval(st.timer);
  try { if (st.rec && st.state === 'rec') st.rec.cancel(); } catch (e) { /* already stopped */ }
  this.laMic = null; if (!quiet) this.micPaint();
};
AssistantView.prototype.micStop = async function () {
  const st = this.laMic, eng = laEngine(); if (st && st.native && st.state === 'rec') { window.clearInterval(st.timer); try { st.native.stop(); } catch (e) { /* ended */ } return; }
  if (!st || st.state !== 'rec' || !eng) return;
  window.clearInterval(st.timer);
  const next = { state: 'busy', tok: st.tok }; this.laMic = next; this.micPaint();
  let blob = null;
  try { blob = await st.rec.stop(); } catch (e) { if (this.laMic === next) { this.laMic = { state: 'err', msg: laMicError(e) }; this.micPaint(); } return; }
  await this.micTranscribe(blob, next);
};
AssistantView.prototype.micTranscribe = async function (blob, cur) {
  const eng = laEngine(); let text = '', err = '';
  if (!cur) { cur = { state: 'busy', tok: {} }; this.laMic = cur; this.micPaint(); }
  try {
    if (!blob || (typeof blob.size === 'number' && blob.size === 0)) err = 'Nothing was recorded. Try again, a little longer.';
    else { const r = await eng.transcribe(blob); if (r && typeof r === 'object') { if (r.ok === false) err = String(r.error || ''); else text = String(r.text || ''); } else text = String(r || ''); }
  } catch (e) { err = String((e && e.message) || e); }
  if (this.laMic !== cur) return; /* cancelled while it worked */
  text = text.replace(/\s+/g, ' ').trim();
  if (err || !text) {
    const t = typeof laTypedError === 'function' ? laTypedError({ error: err }) : null;
    const msg = !err ? 'I did not catch any words. Try again, closer to the microphone.' : t && t.kind === 'nokey' ? 'Dictation needs a Gemini key and none is saved. Add one first, or type instead.' : t && t.kind === 'offline' ? 'There is no connection, so the recording could not be turned into text. Try again when you are online.' : t && t.kind === 'rate' ? 'The transcription service is busy. Try again in a minute.' : 'Could not turn the recording into text. ' + laClip(err, 140);
    this.laMic = { state: 'err', msg, blob: blob && err ? blob : null }; this.micPaint(); return;
  }
  this.laMic = null; this.micPaint();
  if (laCfg().dictateSend && !this.busy) { await this.submit(text, { source: 'voice' }); return; }
  if (this.input) { const v = (this.input.value + ' ' + text).trim(); this.input.value = v; this.draft = v; try { this.input.dispatchEvent(new Event('input')); this.input.focus(); } catch (e) { /* detached */ } }
  if (!P.ui.laDictAsked) { this.laMic = { state: 'offer' }; this.micPaint(); } /* asked once: send automatically from now on? */
};
AssistantView.prototype.micPaint = function () {
  const b = this.laMicBtn, r = this.laRecEl; if (!b && !r) return;
  const st = this.laMic || { state: 'idle' };
  if (b) {
    b.className = 'hub-as-ib hub-la-micb' + (st.state === 'rec' ? ' rec' : st.state === 'busy' || st.state === 'starting' ? ' wait' : st.state === 'err' ? ' bad' : '');
    b.setAttribute('aria-label', st.state === 'rec' ? 'Stop recording' : st.state === 'busy' ? 'Transcribing' : 'Dictate a message');
    b.setAttribute('data-tip', st.state === 'rec' ? 'Stop and turn the recording into text' : 'Dictate. Your words go into the box so you can fix them before sending' + (laCfg().dictateSend ? ' (they are sent right away: change that in Life agent settings)' : ''));
    b.setAttribute('aria-pressed', st.state === 'rec' ? 'true' : 'false'); if (this.busy || st.state === 'busy' || st.state === 'starting') b.setAttribute('disabled', ''); else b.removeAttribute('disabled');
    b.empty(); b.append(ico(st.state === 'rec' ? 'stop' : 'mic'));
  }
  if (!r) return;
  r.empty(); r.classList.toggle('hub-hide', st.state === 'idle');
  r.className = 'hub-la-rec k-' + st.state + (st.state === 'idle' ? ' hub-hide' : '');
  if (st.state === 'starting') r.append(h('span', { class: 'hub-la-spin' }), h('span', { text: 'Starting the microphone…' }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Cancel', onclick: () => this.micCancel() }));
  else if (st.state === 'rec') r.append(h('span', { class: 'hub-la-dot', 'aria-hidden': 'true' }), h('b', { class: 'hub-la-rt', text: laMmss(Date.now() - st.t0) }), h('span', { class: 'hub-muted hub-small hub-la-rl', text: 'Recording. Speak, then press Done.' }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Cancel', onclick: () => this.micCancel() }), h('button', { type: 'button', class: 'hub-btn pri sm', text: 'Done', onclick: () => this.micStop() }));
  else if (st.state === 'busy') r.append(h('span', { class: 'hub-la-spin' }), h('span', { text: 'Turning your voice into text…' }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Cancel', onclick: () => this.micCancel() }));
  else if (st.state === 'offer') r.append(h('span', { class: 'hub-la-rl', text: 'Send right after dictating from now on? You can still fix the words first by saying no.' }), h('button', { type: 'button', class: 'hub-btn pri sm', text: 'Yes, send it', onclick: async () => { P.ui.laDictAsked = true; P.saveUi(); await laSetCfg({ dictateSend: true }); this.laMic = null; this.micPaint(); this.laRefreshCtl(); } }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'No thanks', onclick: () => { P.ui.laDictAsked = true; P.saveUi(); this.laMic = null; this.micPaint(); } }));
  else if (st.state === 'err') r.append(h('span', { class: 'hub-la-rerr', text: st.msg })); if (st.key) r.append(h('button', { type: 'button', class: 'hub-btn pri sm', text: 'Add a key', onclick: () => P.openSettings('assistant-key') }));
  if (st.state === 'err') r.append(st.blob ? h('button', { type: 'button', class: 'hub-btn sm', text: 'Try again', onclick: () => this.micTranscribe(st.blob) }) : h('button', { type: 'button', class: 'hub-btn sm', text: 'Try the microphone again', onclick: () => this.micStart() }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Dismiss', onclick: () => { this.laMic = null; this.micPaint(); } }));
};

/* ---------- narrow panes: the sidebar and the phone ---------- */
AssistantView.prototype.laWatchWidth = function () {
  /* a typed "undo", or an undo from anywhere else, flips the cards it undid to Undone */
  try {
    if (!this.laEv) {
      this.laEv = true;
      this.registerEvent(P.app.workspace.on('life:changed', (payload) => {
        try {
          const turns = []; (this.cur && this.cur.msgs || []).forEach((m) => { if (m && m.life) turns.push(m.life); });
          if (turns.length && laMarkUndone(turns, payload)) { if (this.chatEl && this.chatEl.isConnected) this.renderChat(); this.laSaveFor(this.cur); }
          this.laPaintSaved();
        } catch (e) { /* the cards catch up when the chat is redrawn */ }
      }));
    }
  } catch (e) { /* no event bus: cards flip only on their own Undo */ }
  try {
    if (this.laRO || typeof ResizeObserver === 'undefined') return;
    const el = this.contentEl, apply = () => el.classList.toggle('hub-la-narrow', (el.clientWidth || 0) > 0 && el.clientWidth < 520);
    this.laRO = new ResizeObserver(apply); this.laRO.observe(el); apply();
  } catch (e) { /* a plain layout is fine */ }
};

/* ---------- settings: the Life agent tab ---------- */
function laPane(again) {
  const cfg = laCfg(), eng = laEngine(), S = P.settings, out = [];
  const prov = laLlm(), pk = cfg.provider && PROVIDERS[cfg.provider] ? cfg.provider : S.provider, pl = PROVIDERS[pk] ? PROVIDERS[pk].label : pk;
  const usage = h('span', { class: 'hub-small', 'aria-live': 'polite', text: eng ? 'Checking…' : 'The Life engine is not running' }), meter = h('div', { class: 'hub-la-meter hub-hide', role: 'img' }, h('i', { class: 'hub-la-w0' }));
  if (eng && typeof eng.usage === 'function') Promise.resolve().then(() => eng.usage()).then((u) => {
    if (!u || typeof u.callsToday !== 'number') { usage.textContent = 'Not reported by the engine'; return; }
    usage.textContent = u.callsToday + (u.cap ? ' of ' + u.cap : '') + ' model call' + (u.callsToday === 1 ? '' : 's') + ' today'; if (u.cap) { meter.classList.remove('hub-hide'); meter.setAttribute('aria-label', Math.round(100 * u.callsToday / u.cap) + ' percent of today\'s model calls used'); meter.firstChild.className = 'hub-la-w' + Math.min(20, Math.round(20 * u.callsToday / u.cap)); }
  }).catch(() => { usage.textContent = 'Could not read the count'; });
  out.push(h('div', { class: 'hub-cfgsum' }, ico('spark'), h('div', null, h('b', { text: eng ? 'The Life agent is on.' : 'The Life agent is not running.' }), h('div', { text: eng ? 'The assistant logs food, workouts, money and body numbers, keeps reminders, lists and stash, edits note properties and answers questions about your logs. Everything it writes has an Undo.' : 'The Life engine did not start, so the assistant works as a plain chat. Restart Obsidian; if this stays, tell the maker.' }))));
  out.push(cfgCard('When changes are written', 'The same choice sits above the message box', [
    cfgRow('Choose one', LA_APPROVAL.find((x) => x.v === laApprovalOf(cfg)).hint, seg(LA_APPROVAL.map((o) => ({ v: o.v, l: o.l })), laApprovalOf(cfg), async (v) => { await laSetCfg({ approval: v }); again(); })),
    cfgRow('Most changes from one message', 'A safety cap. Anything above it waits for Approve, even when everything is applied. Edits to the text of your notes always wait.', seg([4, 8, 15, 30].map((n) => ({ v: n, l: String(n) })), cfg.maxActions, async (v) => { await laSetCfg({ maxActions: v }); again(); }))]));
  out.push(cfgCard('Model and daily calls', 'Uses the provider and key you set under Connection', [
    cfgRow('Provider', prov ? 'Using ' + pl + ', model ' + prov.model + '.' : 'No key for ' + pl + ' yet. Lines that need no model still work.', h('button', { type: 'button', class: 'hub-btn', text: prov ? 'Change on Connection' : 'Add a key', onclick: () => { if (prov) { P.ui.asstTab = 'connection'; P.saveUi(); again(); } else P.openSettings('assistant-key'); } })),
    cfgRow('Which model size', 'Fast is enough for logging and costs least. Default uses the model you chose on Connection.', seg([{ v: 'fast', l: 'Fast' }, { v: 'balanced', l: 'Balanced' }, { v: 'default', l: 'Default' }], cfg.tier || 'fast', async (v) => { await laSetCfg({ tier: v }); again(); })),
    cfgRow('Model calls today', 'Simple lines like "bench 60x8x3" cost no call.', h('span', { class: 'hub-la-use' }, usage, meter))]));
  const canMic = !!(eng && typeof eng.recorder === 'function');
  out.push(cfgCard('Dictation', canMic ? 'The microphone button sits next to Send' : 'Needs the Life engine', [
    cfgRow('Send right after dictating', 'Off: your words land in the message box so you can fix them first. On: they are sent as soon as they are written down. Dictation needs a Gemini key.', switchEl(!!cfg.dictateSend, async (v) => { await laSetCfg({ dictateSend: v }); }, 'Send dictation right away')),
    cfgRow('Recording', 'Stops by itself after two minutes. The sound is sent to your provider only to turn it into text, and is not kept.', h('span', { class: 'hub-chip', 'data-hue': canMic ? 'sage' : 'rose', text: canMic ? 'Available' : 'Not available' }))]));
  out.push(cfgCard('Where it writes', 'Nothing else is touched', [
    cfgRow('Your notes', 'The Daily note (sections Food, Gym, Money, Body), list notes, the Reminders note, Where things are, and the Hub notes Foods and Pending. Properties of other notes change only through the rulebook, and tags never.')]));
  return out;
}
