/* ---------- LA: running one message through the Life engine (prefix la) ----------
   No DOM here. A "turn" (m.life on an assistant message) holds everything the chat draws: the live steps, the actions with their state,
   the questions and a typed error. The engine proposes; this side applies, with a cap per message and a path check, so Auto stays safe. */
const LA_KIND_LABEL = { append: 'Added to log', create: 'New note', props: 'Properties', edit: 'Edit text', tick: 'Routine', 'list-add': 'List', reminder: 'Reminder', stash: 'Where things are' };
const LA_STATE_WORD = { pending: 'Waiting for you', working: 'Working', applied: 'Applied', rejected: 'Rejected', failed: 'Not applied', undone: 'Undone', info: '' };
const laList = (x) => (Array.isArray(x) ? x : x == null || x === '' ? [] : [x]);
const laId = (x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : x && x.id != null ? String(x.id) : '');
const laClip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

/* Only notes inside the vault, never the app's own folders or a hidden one. */
function laPathOk(p) {
  const s = String(p || '').replace(/\\/g, '/');
  return !s || (!/^\/|^[a-z]:/i.test(s) && !s.split('/').some((x) => x === '..' || x.charAt(0) === '.'));
}
function laNormAction(a, i) {
  a = a && typeof a === 'object' ? a : {};
  const lines = laList(a.lines).map((l) => (typeof l === 'string' ? { t: ' ', s: l } : { t: l && l.t === '+' ? '+' : l && l.t === '-' ? '-' : ' ', s: String((l && l.s) == null ? '' : l.s) }));
  return { id: laId(a) || 'a' + i, kind: String(a.kind || 'append'), domain: String(a.domain || ''), title: laClip(a.title || a.summary || LA_KIND_LABEL[a.kind] || 'Change', 160), path: String(a.path || ''), risk: a.risk === 'safe' ? 'safe' : 'review', lines, summary: laClip(a.summary || '', 200), state: 'info', undoId: '', err: '' };
}
/* routines the engine ticked in this run: not actions, each with its own undoId */
function laNormTicks(t) { return laList(t).map((x, i) => { x = x && typeof x === 'object' ? x : {}; return { id: laId(x) || 't' + i, title: laClip(String(x.title || x.name || x.summary || 'A routine').replace(/^Ticked\s+/i, ''), 80), undoId: x.undoId != null ? String(x.undoId) : '', state: x.undoId != null || x.status === 'applied' || !x.status ? 'applied' : 'undone' }; }).slice(0, 8); }
function laNormQuestions(q) {
  return laList(q).map((x) => {
    if (typeof x === 'string') return { q: laClip(x, 300), options: [] };
    const kind = x && x.kind ? String(x.kind) : '', q1 = x && (x.q || x.text || x.question || x.title) || '', ops = laList(x && (x.options || x.choices || x.chips || x.answers)).map((o) => (typeof o === 'string' ? o : o && (o.label || o.text || o.value) || '')).filter(Boolean);
    return q1 ? { q: laClip(q1, 300), kind, options: ops.slice(0, 8).map((o) => laClip(o, 60)) } : null;
  }).filter(Boolean).slice(0, 4);
}
/* A step from the engine: new ones are added, one with the same id is updated in place. */
function laStepIn(L, s) {
  if (!s || typeof s !== 'object') return;
  const id = s.id != null ? String(s.id) : 's' + L.steps.length, now = Date.now();
  let st = L.steps.find((x) => x.id === id);
  if (!st) { st = { id, kind: 'rule', title: '', detail: '', ms: null, status: 'run', at: now }; L.steps.push(st); if (L.steps.length > 60) L.steps.shift(); }
  if (s.kind) st.kind = String(s.kind);
  if (s.title != null) st.title = laClip(s.title, 220);
  if (s.detail != null) st.detail = laClip(s.detail, 1200);
  if (s.status === 'run' || s.status === 'ok' || s.status === 'err') st.status = s.status; else if (!st.status) st.status = 'ok';
  if (typeof s.ms === 'number' && isFinite(s.ms)) st.ms = Math.max(0, Math.round(s.ms)); else if (st.status !== 'run' && st.ms == null) st.ms = Math.max(0, now - st.at);
}
const laModelCalls = (L) => L.steps.filter((s) => s.kind === 'model').length;
const laCount = (L, st) => L.actions.filter((a) => a.state === st).length;
const laSecs = (ms) => (ms < 950 ? Math.max(1, Math.round(ms)) + ' ms' : (ms / 1000).toFixed(1) + ' s');
/* "Saved 3 things in 1.4 s, used the AI once" */
const LA_STEP_WORD = { rule: 'Understood', read: 'Looked', parse: 'Understood', tool: 'Checked', model: 'Asked the AI', write: 'Wrote', ask: 'Question', done: 'Done' };
function laSummary(L) {
  const n = L.actions.length, m = laModelCalls(L), saved = laCount(L, 'applied'), wait = laCount(L, 'pending'), parts = [];
  if (L.state === 'cancel') parts.push('Stopped');
  else if (L.error && !n) parts.push(L.error.kind === 'nokey' ? 'Saved for later' : 'Failed');
  else if (saved) parts.push('Saved ' + saved + (saved === 1 ? ' thing' : ' things') + (wait ? ', ' + wait + ' waiting for you' : ''));
  else if (wait) parts.push(wait + (wait === 1 ? ' change' : ' changes') + ' waiting for you');
  else parts.push(n ? n + (n === 1 ? ' change' : ' changes') : L.questions && L.questions.length ? 'A question' : 'Answered');
  parts.push(laSecs(L.ms || 0), m ? (m === 1 ? 'used the AI once' : 'used the AI ' + m + ' times') : 'no AI needed');
  return parts.join(' · ');
}
/* The sentence a person reads about one applied action. */
function laWroteText(a) {
  if (a.summary) return a.summary;
  const n = a.lines.filter((l) => l.t === '+').length;
  if (a.kind === 'props') return 'Updated properties' + (a.path ? ' of ' + a.path.replace(/\.md$/, '') : '');
  if (a.kind === 'tick') return 'Ticked ' + (a.title || 'a routine');
  if (a.kind === 'create') return 'Created ' + (a.path ? a.path.replace(/\.md$/, '') : a.title);
  return 'Wrote ' + n + (n === 1 ? ' line' : ' lines') + (a.path ? ' to ' + a.path.replace(/\.md$/, '') : '');
}

/* ----- typed errors, in plain words ----- */
/* The engine returns error as a bare kind ("auth", "server", "model", "blocked", "malformed", "nokey", "cap", "rate", "offline") and puts the explanation in reply. */
const LA_KINDS = ['nokey', 'auth', 'server', 'model', 'blocked', 'malformed', 'cap', 'rate', 'offline', 'cancel'];
function laTypedError(r, ctx) {
  const raw = String((r && (r.error || r.message)) || (typeof r === 'string' ? r : '') || ''), code = String((r && r.code) || ''), m = (raw + ' ' + code).toLowerCase();
  const said = String((r && typeof r.reply === 'string' && r.reply) || '').trim(), kind0 = raw.trim().toLowerCase();
  const prov = (PROVIDERS[(laCfg().provider || P.settings.provider)] || { label: 'your provider' }).label, cap = ctx && ctx.cap;
  const nq = r ? (Array.isArray(r.queued) ? r.queued.length : Number(r.queued) > 0 ? Number(r.queued) : r.queued === true ? 1 : 0) : 0;
  const mk = (kind, title, what, todo, extra) => Object.assign({ kind, title, what: said && kind !== 'cancel' && LA_KINDS.indexOf(kind0) >= 0 ? laClip(said, 500) : what, todo, raw: LA_KINDS.indexOf(kind0) >= 0 ? '' : raw.slice(0, 600), saved: false, queued: nq }, extra || {});
  if (r && r.cancelled || /cancel|abort|stopped/.test(m)) return mk('cancel', 'Stopped', 'You stopped this message before it finished.', 'Anything already written is listed below with an Undo.');
  if (kind0 === 'nokey' || (r && r.needsKey) || (r && r.ok !== false && nq && /no (model )?key|no api key|there is no model/i.test(said)) || (kind0 !== 'auth' && /no (api )?key|missing key|key.*(not|missing|saved)/.test(m)))
    return mk('nokey', 'No key yet', 'The Life agent needs a key for ' + prov + ' to understand this' + (nq ? '. ' + (nq === 1 ? 'The line was' : nq + ' lines were') + ' saved in ' + hubFolder() + '/Pending.md and will be logged when a key is added.' : '.'), 'Press Add a key. It is the same key the assistant uses. Simple lines like "bench 60x8x3" work without one.', { saved: nq > 0 });
  if (kind0 === 'auth' || /unauthori[sz]ed|401|403|invalid.*key|key.*(invalid|rejected|expired)|ast-key|ast-401/.test(m)) return mk('auth', 'The key was not accepted', 'The provider turned down the key for ' + prov + '. It may be mistyped, expired or switched off.', 'Press Add a key to check or replace it, then try again.');
  if (kind0 === 'blocked' || /blocked|safety|refus/.test(m)) return mk('blocked', 'The model would not answer this', 'The provider blocked or refused this message. Nothing was written.', 'Say it another way, in plainer words, and try again.');
  if (kind0 === 'malformed' || /malformed|unparsable|not valid json|bad (reply|format)/.test(m)) return mk('malformed', 'The answer was not usable', 'The model replied in a form the Life agent could not read. Nothing was written.', 'Press Try again. If it keeps happening, say it in a shorter sentence.');
  if (kind0 === 'model' || /model.*(not found|unavailable|unknown|deprecated)|404/.test(m)) return mk('model', 'That model is not available', 'The provider does not know the model that is chosen, or it was switched off.', 'Pick another model on Connection (Settings, Chartroom), then try again.');
  if (kind0 === 'offline' || /offline|no connection|network|internet|fetch|unreachable|econn|timed? ?out|ast-net|ast-tmo/.test(m)) {
    const saved = !!(r && (r.saved || nq)) || /pending|saved|queue|retry/.test(m);
    return mk('offline', saved ? 'Saved to Pending, will retry' : 'You seem to be offline', saved ? 'There is no connection right now. Your message was saved in ' + hubFolder() + '/Pending.md and will be tried again when you are back online.' : 'The model could not be reached, so nothing was written for this message.', saved ? 'Nothing is lost. You can also press Try again now.' : 'Lines that need the model are kept in ' + hubFolder() + '/Pending.md and tried again later. Check your connection and press Try again.', { saved });
  }
  if (kind0 === 'cap' || (/daily|\bcap\b|limit.*(today|reached)|calls? (left|today)|budget/.test(m) && !/rate/.test(m))) return mk('cap', 'Daily limit reached', 'You have used ' + (cap ? 'all ' + cap : 'all of') + ' the model calls the Life agent may make today.', 'Simple lines that need no model still work. The limit resets tomorrow, and the Life agent settings show how many you have used.');
  if (kind0 === 'rate' || /rate|429|too many|quota|overload|busy|529|503/.test(m)) return mk('rate', 'The model is busy or rate limited', 'The provider is slowing requests down, or the model is overloaded right now. This is not something you did.', 'Wait a minute and press Try again.');
  if (kind0 === 'server' || /server|500|502|504|internal/.test(m)) return mk('server', 'The model service had a problem', 'The provider had an error on its side. This is not something you did, and nothing was written.', 'Wait a moment and press Try again.');
  return mk('other', 'The Life agent could not do that', raw ? laClip(raw, 400) : 'Something went wrong and no reason came back.', 'Press Try again, or say it another way.');
}

/* ----- applying: through the engine, one batch ----- */
/* Marks each action from an apply result, tolerant about the shape ({id, undoId} objects, plain ids, strings). */
function laMarkApplied(L, ids, r) {
  const set = new Set(ids), done = new Map(), bad = new Map();
  laList(r && r.applied).forEach((x) => { const id = laId(x); if (id) done.set(id, x && x.undoId != null ? String(x.undoId) : ''); });
  laList(r && r.failed).forEach((x) => { const id = laId(x); if (id && set.has(id)) bad.set(id, (x && (x.error || x.message || x.why)) || 'It could not be written.'); });
  const generic = r && r.ok === false ? String(r.error || 'It could not be written.') : '';
  ids.forEach((id) => {
    const a = L.actions.find((x) => x.id === id); if (!a) return;
    if (done.has(id) && !bad.has(id)) { a.state = 'applied'; a.undoId = done.get(id); a.err = ''; }
    else { a.state = 'failed'; a.err = laFriendly(String(bad.get(id) || generic || 'It was not written.')); }
  });
}
function laFriendly(t) {
  const m = t.toLowerCase();
  if (/changed|not unique|more than once|no longer/.test(m)) return 'The note changed since this preview, so nothing was written. Ask again and I will read it afresh.';
  if (/read-?only/.test(m)) return 'Read-only mode is on, so nothing was written. You can turn it off in settings.';
  if (/not find|missing|does not exist|no such/.test(m)) return 'I could not find that note any more.';
  return laClip(t, 300);
}
async function laApplyIds(L, ids, o) {
  const eng = laEngine(); o = o || {};
  ids = ids.filter((id) => { const a = L.actions.find((x) => x.id === id); return a && (a.state === 'pending' || a.state === 'failed'); });
  if (!ids.length) return;
  if (!eng || typeof eng.apply !== 'function') { ids.forEach((id) => { const a = L.actions.find((x) => x.id === id); a.state = 'failed'; a.err = 'The Life engine is not running, so nothing was written.'; }); return; }
  ids.forEach((id) => { L.actions.find((x) => x.id === id).state = 'working'; });
  if (o.onChange) o.onChange();
  const sid = 'la-apply-' + Date.now().toString(36);
  laStepIn(L, { id: sid, kind: 'write', title: ids.length === 1 ? 'Writing 1 change' : 'Writing ' + ids.length + ' changes', status: 'run' });
  let r;
  try { r = await eng.apply(ids); } catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
  laMarkApplied(L, ids, r);
  if (r && laList(r.ticks).length) L.ticks = (L.ticks || []).concat(laNormTicks(r.ticks));
  const okN = ids.filter((id) => L.actions.find((x) => x.id === id).state === 'applied').length;
  laStepIn(L, { id: sid, title: okN === ids.length ? (ids.length === 1 ? 'Wrote 1 change' : 'Wrote ' + ids.length + ' changes') : 'Wrote ' + okN + ' of ' + ids.length + ' changes', status: okN || !ids.length ? 'ok' : 'err' });
  ids.forEach((id) => { const a = L.actions.find((x) => x.id === id); laStepIn(L, { id: 'la-w-' + id, kind: 'write', title: a.state === 'applied' ? laWroteText(a) : 'Could not write: ' + a.title, detail: a.state === 'applied' ? '' : a.err, status: a.state === 'applied' ? 'ok' : 'err', ms: 0 }); });
  if (o.onChange) o.onChange();
}
async function laRejectId(L, id) {
  const eng = laEngine(), a = L.actions.find((x) => x.id === id); if (!a) return;
  try { if (eng && typeof eng.reject === 'function') await eng.reject(id); } catch (e) { /* the card still goes */ }
  a.state = 'rejected';
}
async function laUndoId(L, id) {
  const eng = laEngine(), a = L.actions.find((x) => x.id === id); if (!a || a.state !== 'applied') return false;
  try {
    if (!eng || typeof eng.undo !== 'function') throw new Error('The Life engine is not running.');
    if (!a.undoId) throw new Error('This one cannot be undone from here. Open the note to change it back.');
    const r = await eng.undo(a.undoId);
    if (r && r.ok === false) throw new Error(r.error || 'It could not be undone.');
    a.state = 'undone'; a.err = ''; return true;
  } catch (e) { a.err = 'Not undone: ' + laFriendly(String((e && e.message) || e)); return false; }
}

/* A typed "undo", or an Undo from the Life page, changes notes behind the cards' backs. The engine says which writes it took back (undoIds) when it can;
   without that, a typed undo marks the newest applied card of the newest message that has one. Returns true when a card flipped. */
function laMarkUndone(turns, payload) {
  const ids = [].concat(payload && (payload.undone || payload.undoIds || payload.undoneIds) || []).map((x) => laId(x)).filter(Boolean);
  let hit = false;
  turns.forEach((L) => { L.actions.forEach((a) => { if (a.state === 'applied' && a.undoId && ids.indexOf(a.undoId) >= 0) { a.state = 'undone'; a.err = ''; hit = true; } }); });
  if (!hit && !ids.length && payload && (payload.undo === true || payload.kind === 'undo' || payload.op === 'undo' || payload.type === 'undo')) {
    for (let i = turns.length - 1; i >= 0 && !hit; i--) { const a = turns[i].actions.filter((x) => x.state === 'applied').pop(); if (a) { a.state = 'undone'; a.err = ''; hit = true; } }
  }
  return hit;
}

/* What may be applied without a click. "Apply everything": all of it except rewriting text inside your notes. "Ask for notes only": log lines marked safe. "Ask for everything": nothing. */
function laAutoPick(L, cfg) {
  const ap = laApprovalOf(cfg), pend = L.actions.filter((a) => a.state === 'pending'), ok = pend.filter((a) => laPathOk(a.path) && (a.kind !== 'edit' || a.risk === 'safe') && ((ap === 'all' && a8AutoOk(a, L.source)) || (ap === 'notes' && a.risk === 'safe')));
  const take = ok.slice(0, cfg.maxActions), held = ok.length - take.length;
  if (held > 0) L.notes.push('Stopped at ' + cfg.maxActions + ' changes from one message. The other ' + held + ' wait for your Approve.');
  const blocked = pend.filter((a) => !laPathOk(a.path));
  if (blocked.length) L.notes.push(blocked.length + (blocked.length === 1 ? ' change was' : ' changes were') + ' held back because ' + (blocked.length === 1 ? 'its' : 'their') + ' place is outside your notes.');
  if (ap === 'all' && pend.some((a) => a.kind === 'edit' && a.risk !== 'safe')) L.notes.push('Waiting for you: rewriting text inside your notes always asks first, even when everything else is applied.');
  return take.map((a) => a.id);
}

/* ----- one message ----- */
/* Returns the turn. o: { history, signal, source, onChange }. The engine call never throws into the chat. */
async function laRunTurn(L, text, o) {
  const eng = laEngine(), cfg = laCfg(), t0 = Date.now(); o = o || {};
  const tick = () => { L.ms = Date.now() - t0; if (o.onChange) o.onChange(); };
  const onStep = (s) => { laStepIn(L, s); tick(); };
  LA.ovr++;
  let r;
  try { r = await eng.run(text, { history: o.history || [], mode: 'ask', source: o.source || 'text', date: todayKey(), signal: o.signal, onStep, deferApply: true }); }
  catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
  finally { LA.ovr = Math.max(0, LA.ovr - 1); }
  r = r && typeof r === 'object' ? r : { ok: false, error: 'The Life engine gave no answer.' };
  if (r.ok === false && !laList(r.actions).length && r.error === 'cancelled') r.cancelled = true;
  (Array.isArray(r.steps) ? r.steps : []).forEach((s) => laStepIn(L, s));
  L.reply = typeof r.reply === 'string' ? r.reply : '';
  L.actions = laList(r.actions).map(laNormAction).slice(0, 80);
  const byId = (id) => L.actions.find((a) => a.id === id);
  laList(r.pending).forEach((x) => { const a = byId(laId(x)); if (a) a.state = 'pending'; });
  laList(r.applied).forEach((x) => { const a = byId(laId(x)); if (a) { a.state = 'applied'; a.undoId = x && x.undoId != null ? String(x.undoId) : ''; } });
  L.questions = laNormQuestions(r.questions);
  L.ticks = laNormTicks(r.ticks);
  L.fall = !!(r.fallthrough || r.handoff || r.chat || r.notLife || r.intent === 'chat') || (r.ok !== false && !L.reply && !L.actions.length && !L.questions.length);
  const aborted = !!(o.signal && o.signal.aborted);
  const nokeyQ = r.ok !== false && !aborted && laTypedError(r).kind === 'nokey'; /* an older engine says ok and queues the line; the newer one says error: 'nokey' */
  if (r.ok === false || aborted || nokeyQ) { let u = null; try { u = typeof eng.usage === 'function' ? await eng.usage() : null; } catch (e) { /* none */ } L.error = laTypedError(aborted && r.ok !== false ? { cancelled: true, error: 'cancelled' } : r, { cap: u && u.cap }); L.fall = false; if (L.error.what === L.reply || (L.error.kind !== 'other' && L.error.kind !== 'cancel')) L.reply = ''; }
  L.mode = cfg.mode;
  /* apply what the mode allows, cap and path check included */
  if (!aborted && (!L.error || (L.error.kind === 'nokey' && L.actions.length))) {
    const pick = laAutoPick(L, cfg);
    if (pick.length) await laApplyIds(L, pick, { onChange: tick });
  }
  L.state = L.error ? (L.error.kind === 'cancel' ? 'cancel' : 'err') : 'done'; L.open = false;
  L.steps.forEach((s) => { if (s.status === 'run') { s.status = L.state === 'done' ? 'ok' : 'err'; if (s.ms == null) s.ms = Date.now() - s.at; } });
  L.ms = Date.now() - t0;
  if (L.actions.some((a) => a.state === 'failed') && L.actions.some((a) => a.state === 'applied')) L.partial = true;
  return L;
}
function laNewTurn(mode, source) { return { v: 1, state: 'run', t0: Date.now(), ms: 0, mode, source: source || 'text', steps: [], actions: [], questions: [], ticks: [], notes: [], error: null, reply: '', open: true, partial: false, fall: false }; }
/* A smaller copy for chats.json: no timers, capped sizes. */
function laSlim(L) {
  if (!L) return undefined;
  return { v: 1, state: L.state === 'run' ? 'cancel' : L.state, ms: L.ms, mode: L.mode, source: L.source, reply: laClip(L.reply, 8000), notes: (L.notes || []).slice(0, 4), partial: !!L.partial,
    error: L.error ? { kind: L.error.kind, title: L.error.title, what: L.error.what, todo: L.error.todo, raw: laClip(L.error.raw, 300), saved: !!L.error.saved, queued: L.error.queued || 0, note: L.error.note || '' } : null,
    steps: (L.steps || []).slice(-40).map((s) => ({ id: s.id, kind: s.kind, title: laClip(s.title, 160), detail: laClip(s.detail, 300), ms: s.ms, status: s.status === 'run' ? 'err' : s.status })),
    actions: (L.actions || []).slice(0, 40).map((a) => ({ id: a.id, kind: a.kind, domain: a.domain, title: a.title, path: a.path, risk: a.risk, summary: a.summary, state: a.state === 'working' ? 'pending' : a.state, undoId: a.undoId, err: laClip(a.err, 300), lines: a.lines.slice(0, 24).map((l) => ({ t: l.t, s: laClip(l.s, 300) })) })),
    ticks: (L.ticks || []).slice(0, 8), questions: (L.questions || []).slice(0, 3) };
}
function laRevive(L) {
  if (!L || typeof L !== 'object') return null;
  const r = Object.assign(laNewTurn(L.mode, L.source), L, { open: false });
  r.steps = laList(L.steps); r.actions = laList(L.actions).map((a) => Object.assign(laNormAction(a, 0), { state: a.state || 'info', undoId: a.undoId || '', err: a.err || '' })); r.questions = laList(L.questions); r.ticks = laList(L.ticks); r.notes = laList(L.notes);
  if (r.state === 'run') r.state = 'cancel';
  return r;
}

async function laUndoTick(L, id) {
  const eng = laEngine(), t = (L.ticks || []).find((x) => x.id === id); if (!t || t.state !== 'applied') return false;
  try { const r = eng && typeof eng.undo === 'function' ? await eng.undo(t.undoId) : null; if (r && r.ok === false) throw new Error(r.error || 'It could not be undone.'); t.state = 'undone'; t.err = ''; return true; }
  catch (e) { t.err = 'Not undone: ' + laFriendly(String((e && e.message) || e)); return false; }
}
/* "3 saved lines are waiting for your OK" */
const laWaitingNote = (r) => (r && Number(r.waiting) > 0 ? Number(r.waiting) + (Number(r.waiting) === 1 ? ' saved line is' : ' saved lines are') + ' waiting for your OK. Say them again here to approve.' : '');
