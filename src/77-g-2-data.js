/* ---------- Gym revamp, data (prefix g) ----------
   Reads: the Life engine's gym entries (the daily-note lines `Bench press · 8 @ 60 [sets:: 3] [volume:: 1440] [top:: 60]`), Workouts.md, Exercises.md.
   Writes: only Chartroom Hub/Exercises.md (the muscle for each exercise, created on first use) and, through the Life engine, the day's gym lines
   (gwLog, unchanged). The session you are in the middle of, the timer settings and session lengths are this device's plugin state (P.ui.gym), not notes. */
const G_FILE = 'Exercises.md';
const gPath = () => hubPath(G_FILE);
const G_INTRO = 'Which muscles each exercise trains. Chartroom reads this note to show weekly sets per muscle on the Life page (Gym, Muscles). I can edit it by hand.\n\nOne line per exercise: `Bench press :: chest | triceps, shoulders` (the first muscle is the main one, the rest after the bar are helpers). Muscles: ' + G_MU.join(', ') + '.\n\n';
const gTemplate = () => '---\ncategories:\n  - "[[Plans]]"\ncreated: ' + todayKey() + 'T' + new Date().toTimeString().slice(0, 8) + '\n---\n' + G_INTRO;
const G = { ai: new Map(), aiBusy: new Set(), iv: 0, D: null };
/* this device's gym state: P.ui.gym = { tab, prefs, session, meta, skip, mu } */
function gU() {
  const U = P.ui; if (!U.gym || typeof U.gym !== 'object') U.gym = {};
  const g = U.gym; if (!g.prefs || typeof g.prefs !== 'object') g.prefs = {};
  const p = g.prefs; if (typeof p.live !== 'boolean') p.live = false; if (!(Number(p.rest) > 0)) p.rest = 90; if (typeof p.beep !== 'boolean') p.beep = false; if (typeof p.vibrate !== 'boolean') p.vibrate = false; if (!p.restBy || typeof p.restBy !== 'object') p.restBy = {};
  if (!g.meta || typeof g.meta !== 'object') g.meta = {}; if (!g.skip || typeof g.skip !== 'object') g.skip = {};
  if (['workout', 'history', 'muscles', 'records'].indexOf(g.tab) < 0) g.tab = 'workout';
  return g;
}
const gSess = () => { const s = gU().session; return s && typeof s === 'object' && Array.isArray(s.rows) ? s : null; };
const gSave = () => { try { P.saveUi(); } catch (e) { /* kept in memory */ } };
/* ----- the exercise catalog file ----- */
async function gCatLoad() {
  try { const f = P.store.fileAt(gPath()); if (!f) return new Map(); return gCatParse(await P.app.vault.read(f)); } catch (e) { console.error(NAME() + ' could not read ' + G_FILE, e); return new Map(); }
}
async function gCatSave(name, m) {
  try {
    const f = await P.store.ensureFile(gPath(), gTemplate());
    await P.app.vault.process(f, (t) => gCatReplace(t, name, m));
    if (G.D) G.D.cat.set(gKey(name), { name, p: m.p.slice(), s: (m.s || []).slice() });
    return true;
  } catch (e) { toast('Could not save the muscle: ' + ((e && e.message) || e)); return false; }
}
/* ----- AI suggestion: only when a provider is configured; one small call for a batch of unknown names; never saved by itself ----- */
const gAiReady = () => { try { return typeof laLlm === 'function' && !!laLlm(); } catch (e) { return false; } };
async function gAiAsk(names) {
  const l = gAiReady() ? laLlm() : null; if (!l || !names.length) return new Map();
  const system = 'You label gym exercises with the muscles they train. Reply with ONLY one line per exercise, in exactly this form: Exercise name :: primary | secondary, secondary. Use only these muscles: ' + G_MU.join(', ') + '. Give one primary muscle and zero to three secondary muscles. No other text.';
  try {
    const reply = await callModel({ provider: l.provider, model: l.model, apiKey: P.getKey(l.provider), system, messages: [{ role: 'user', content: names.join('\n') }], retries: 0 });
    return gParseAi(reply, names);
  } catch (e) { console.error(NAME() + ' muscle suggestion failed', e); return new Map(); }
}
/* batches the names asked for in the same moment into one call, remembers the answer for this session */
function gAiSuggest(name) {
  const k = gKey(name); if (G.ai.has(k)) return Promise.resolve(G.ai.get(k));
  if (!gAiReady()) return Promise.resolve(null);
  if (!G.batch) { G.batch = { names: [], res: [] }; window.setTimeout(async () => { const b = G.batch; G.batch = null; const m = await gAiAsk(b.names); b.names.forEach((n) => { G.ai.set(gKey(n), m.get(n) || null); }); b.res.forEach((r) => r()); }, 60); }
  const b = G.batch; if (b.names.indexOf(name) < 0) b.names.push(name);
  return new Promise((r) => b.res.push(r)).then(() => G.ai.get(k) || null);
}
/* ----- everything the tab needs, read once per paint ----- */
async function gLoad() {
  const to = todayKey(), raw = await lpEntries('gym', lpAllFrom(), to); if (raw === null) return null;
  const list = raw.map(gFromEntry).filter(Boolean), ws = await gwLoad(), cat = await gCatLoad(), H = await gwHistory();
  const rec = gRecords(list), byName = new Map();
  list.slice().sort((a, b) => (a.date === b.date ? (a.time < b.time ? -1 : 1) : a.date < b.date ? -1 : 1)).forEach((e) => { byName.set(gKey(e.name), e); });
  const names = new Map(); /* the exercise catalog: everything ever logged, saved workouts, the catalog note; the built-in table joins in once you type */
  const put = (n) => { const k = gKey(n); if (k && !names.has(k)) names.set(k, n); };
  Array.from(rec.values()).sort((a, b) => b.n - a.n).forEach((r) => put(r.name)); ws.forEach((w) => w.ex.forEach((e) => put(e.name))); cat.forEach((c) => put(c.name));
  const D = { list, ws, cat, H, rec, byName, names, to };
  D.mu = (name) => gResolveSync(name, D.cat);
  G.D = D; return D;
}
const gAllNames = (D) => { const m = new Map(D.names); G_TABLE.forEach((x) => { if (!m.has(gKey(x.name))) m.set(gKey(x.name), x.name); }); return Array.from(m.values()); };
/* last time you did an exercise -> its sets */
const gLastSets = (D, name) => { const e = D.byName.get(gKey(name)); return e ? e.sets : null; };
/* a session's name: the one you used, else a saved workout that matches at least half of that day's exercises */
function gDayName(D, date) {
  const m = gU().meta[date]; if (m && m.name) return m.name;
  const rows = D.list.filter((e) => e.date === date); if (!rows.length) return '';
  let best = null, bn = 0; D.ws.forEach((w) => { const n = w.ex.filter((e) => rows.some((r) => gKey(r.name) === gKey(e.name))).length; if (n >= Math.max(1, Math.ceil(w.ex.length / 2)) && n > bn) { best = w.name; bn = n; } });
  return best || '';
}
/* ----- the session ----- */
function gStartFrom(D, name, rows, started) {
  const s = gNewSession({ name, started: started ? Date.now() : 0, rows: rows.map((r) => { const l = gLastSets(D, r.name); return gRowOf(r.name, l && l.length ? l : r.sets, l); }) });
  gU().session = s; gSave(); gEnsureTick(); return s;
}
function gAddRow(D, s, name) {
  const nm = String(name || '').replace(/\s*::\s*/g, ' ').replace(/\s+/g, ' ').trim(); if (!nm) return null;
  const l = gLastSets(D, nm), row = gRowOf(nm, l, l); s.rows.push(row); gSave(); return row;
}
/* the weights typed into a set also fill later unticked sets that still hold the old value, so one change is not four taps */
function gPropagate(row, k, field, oldV, newV) { for (let j = k + 1; j < row.sets.length; j++) { const x = row.sets[j]; if (!x.done && x[field] === oldV) x[field] = newV; } }
async function gFinish(D, s) {
  const rows = gLogRows(s); if (!rows.length) { toast('Nothing to log yet. Fill in a weight and reps, or tick a set.'); return false; }
  const ok = await gwLog(rows, s.ago || 0); if (!ok) return false;
  const when = addDays(todayKey(), -(s.ago || 0)), g = gU(), mins = g.prefs.live && s.started ? Math.max(1, Math.round((Date.now() - s.started) / 60000)) : 0;
  g.meta[when] = { name: s.name || '', mins: mins || undefined }; Object.keys(g.meta).sort().slice(0, -120).forEach((k) => { delete g.meta[k]; });
  g.session = null; gSave(); lpBump(); return true;
}
/* ----- the one guarded interval: runs only while a clock or a rest timer is showing ----- */
function gBeep() {
  const p = gU().prefs;
  try { if (p.vibrate && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([180, 80, 180]); } catch (e) { /* not available */ }
  try { if (p.beep && typeof AudioContext !== 'undefined') { const c = new AudioContext(), o = c.createOscillator(), gn = c.createGain(); o.frequency.value = 880; gn.gain.value = 0.06; o.connect(gn); gn.connect(c.destination); o.start(); window.setTimeout(() => { try { o.stop(); c.close(); } catch (e) { /* closed */ } }, 220); } } catch (e) { /* no audio */ }
}
function gEnsureTick() {
  if (G.iv) return; const id = window.setInterval(gTickAll, 1000); G.iv = id;
  try { if (P && typeof P.registerInterval === 'function') P.registerInterval(id); } catch (e) { /* cleared by gTickAll when idle */ }
}
function gTickAll() {
  const s = gSess(), now = Date.now(), live = gU().prefs.live;
  const any = !!(s && live && (s.started || s.rest));
  if (!any) { window.clearInterval(G.iv); G.iv = 0; return; }
  if (gRestDue(s, now)) { gBeep(); gSave(); }
  if (typeof document === 'undefined') return;
  activeDocument.querySelectorAll('.v8g-clock').forEach((el) => { if (!el.isConnected) return; if (s.started) el.textContent = gClock(now - s.started); });
  activeDocument.querySelectorAll('.v8g-restbar').forEach((el) => { if (el.isConnected && typeof gPaintRest === 'function') gPaintRest(el, s, now); });
}
/* ----- the exported API (the assistant calls these) ----- */
function gApi() {
  const find = async (name) => { const ws = await gwLoad(), want = gwNorm(name).replace(/\s+(?:workout|session)$/, ''); return ws.find((x) => gwNorm(x.name) === want) || (want.length >= 3 ? ws.find((x) => gwNorm(x.name).startsWith(want)) : null) || null; };
  return {
    /* starts a session now (name of a saved workout, or '' / 'empty' for an empty one) and opens Life > Gym > Workout. Returns { ok, workout, exercises } */
    async startWorkout(name) {
      const nm = String(name || '').trim(), empty = !nm || /^empty$/i.test(nm), w = empty ? null : await find(nm);
      if (!empty && !w) return { ok: false, error: 'No saved workout called ' + nm + '.' };
      const D = await gLoad(); if (!D) return { ok: false, error: 'Could not read your gym log just now.' };
      if (gSess()) return { ok: false, error: 'A workout is already open on the Gym tab. Finish or discard it first.' };
      gStartFrom(D, w ? w.name : '', w ? w.ex : [], true); gU().tab = 'workout'; P.ui.tabs.life = 'gym'; gSave();
      try { openPageAnyhow('life'); } catch (e) { try { P.refresh(); } catch (x) { /* shown on the next open */ } }
      return { ok: true, workout: w ? w.name : '', exercises: w ? w.ex.length : 0 };
    },
    /* session = { name?, ago?: 0..3, rows: [{ name, sets: [{ reps, w }] }] } -> boolean, through the Life engine like typing it */
    async logSession(session) {
      const rows = ((session && session.rows) || []).map((r) => ({ name: String(r.name || '').trim(), sets: (r.sets || []).map((x) => ({ reps: Math.round(Number(x.reps)), w: Number(x.w) || 0 })).filter((x) => x.reps > 0) })).filter((r) => r.name && r.sets.length);
      if (!rows.length) return false;
      const ago = Math.max(0, Math.min(3, Math.round(Number(session.ago) || 0))), ok = await gwLog(rows, ago);
      if (ok && session.name) { gU().meta[addDays(todayKey(), -ago)] = { name: String(session.name) }; gSave(); }
      return ok;
    },
    /* [{ name, primary:[], secondary:[], source }] for every exercise ever logged, in a saved workout or in Exercises.md */
    async catalog() { const D = await gLoad(); if (!D) return []; return gAllNames(D).map((n) => { const m = D.mu(n); return { name: n, primary: m ? m.p : [], secondary: m ? m.s : [], source: m ? m.src : 'none' }; }); },
    /* [{ name, sessions, bestWeight:{kg,reps,date}, bestE1rm:{kg,date}, bestSetVolume:{kg,date}, last }] derived from the logged lines */
    async records() { const D = await gLoad(); if (!D) return []; return Array.from(D.rec.values()).map((r) => ({ name: r.name, sessions: r.days.size, bestWeight: r.w ? { kg: r.w.v, reps: r.w.reps, date: r.w.date } : null, bestE1rm: r.e1 ? { kg: r.e1.v, date: r.e1.date } : null, bestSetVolume: r.vol ? { kg: r.vol.v, date: r.vol.date } : null, last: r.last })); }
  };
}
/* P.gym.api, without touching the plugin class: a getter on its prototype */
(function gInstallApi() {
  try {
    if (typeof HubPlugin === 'function' && !Object.prototype.hasOwnProperty.call(HubPlugin.prototype, 'gym')) {
      let api = null; Object.defineProperty(HubPlugin.prototype, 'gym', { configurable: true, get() { return { api: api || (api = gApi()) }; } });
    }
  } catch (e) { console.error('gym api', e); }
})();
