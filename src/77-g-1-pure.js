/* ---------- Gym revamp, pure parts (prefix g) ----------
   Everything between "g:pure" and "g:end" has no DOM and no Obsidian calls, so the tests load it on its own together with the
   "gw:pure" block of 69-gw-workouts.js (gwParseSets, gwNorm, gwSay, gwR ...). Nothing here writes a note. */
/* g:pure */
const G_MU = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'forearms', 'full body'];
const G_MU_LABEL = (m) => String(m || '').replace(/^./, (c) => c.toUpperCase());
const G_MU_ALIAS = { trap: 'back', traps: 'back', lat: 'back', lats: 'back', 'upper back': 'back', 'lower back': 'back', pec: 'chest', pecs: 'chest', delt: 'shoulders', delts: 'shoulders', shoulder: 'shoulders', bicep: 'biceps', tricep: 'triceps', quad: 'quads', quadriceps: 'quads', legs: 'quads', ham: 'hamstrings', hams: 'hamstrings', hamstring: 'hamstrings', glute: 'glutes', calf: 'calves', abs: 'core', ab: 'core', abdominals: 'core', forearm: 'forearms', fullbody: 'full body', 'whole body': 'full body', 'total body': 'full body', cardio: 'full body', adductors: 'quads', abductors: 'glutes' };
const gMuOk = (t) => { const s = String(t || '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim(); if (G_MU.indexOf(s) >= 0) return s; return G_MU_ALIAS[s] || ''; };
/* the key an exercise is stored and looked up under: lower case, no punctuation, plural "s" dropped ("Pull-ups" = "pull up") */
const gKey = (n) => gwNorm(n).split(' ').map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).join(' ');
/* "chest | triceps, shoulders" -> { p: ['chest'], s: ['triceps','shoulders'] } (primary first, then secondary), or null */
function gMuParse(spec) {
  const parts = String(spec || '').split('|'), p0 = gMuOk(parts[0]); if (!p0) return null;
  const s = []; (parts.slice(1).join(',')).split(/[,;]/).forEach((t) => { const m = gMuOk(t); if (m && m !== p0 && s.indexOf(m) < 0) s.push(m); });
  return { p: [p0], s };
}
const gMuFmt = (m) => (m && m.p && m.p.length ? m.p[0] + (m.s && m.s.length ? ' | ' + m.s.join(', ') : '') : '');
/* the catalog file: "- Bench press :: chest | triceps". Returns Map key -> { name, p, s } */
function gCatParse(txt) {
  const out = new Map();
  for (const raw of String(txt || '').split('\n')) {
    const l = /^\s*(?:[-*]\s+)?([^`:]+?)\s*::\s*([^`]+?)\s*$/.exec(raw); if (!l) continue;
    const m = gMuParse(l[2]); if (m && !out.has(gKey(l[1]))) out.set(gKey(l[1]), { name: l[1].trim(), p: m.p, s: m.s });
  }
  return out;
}
const gCatLine = (name, m) => '- ' + String(name).replace(/\s*::\s*/g, ' ').replace(/\s+/g, ' ').trim() + ' :: ' + gMuFmt(m);
/* sets (or replaces) one exercise's line and keeps every other line of the file exactly as it was */
function gCatReplace(txt, name, m) {
  const ls = String(txt || '').split('\n'), k = gKey(name), line = gCatLine(name, m);
  const i = ls.findIndex((l) => { const x = /^\s*(?:[-*]\s+)?([^`:]+?)\s*::/.exec(l); return x && gKey(x[1]) === k; });
  if (i >= 0) { ls[i] = line; return ls.join('\n'); }
  return String(txt || '').replace(/\s*$/, '\n') + line + '\n';
}
/* the built-in table: ~150 common exercises, written in the same form as the catalog file. Deterministic and offline. */
const G_TABLE_TXT = `
Bench press :: chest | triceps, shoulders
Incline bench press :: chest | shoulders, triceps
Decline bench press :: chest | triceps
Dumbbell bench press :: chest | triceps, shoulders
Incline dumbbell press :: chest | shoulders, triceps
Dumbbell press :: chest | triceps, shoulders
Chest press :: chest | triceps, shoulders
Machine chest press :: chest | triceps, shoulders
Chest fly :: chest | shoulders
Dumbbell fly :: chest | shoulders
Cable fly :: chest | shoulders
Cable crossover :: chest | shoulders
Pec deck :: chest | shoulders
Push-ups :: chest | triceps, shoulders
Incline push-ups :: chest | triceps, shoulders
Diamond push-ups :: triceps | chest, shoulders
Dips :: chest | triceps, shoulders
Chest dips :: chest | triceps, shoulders
Svend press :: chest | shoulders
Close grip bench press :: triceps | chest, shoulders
Overhead press :: shoulders | triceps
Military press :: shoulders | triceps
Shoulder press :: shoulders | triceps
Dumbbell shoulder press :: shoulders | triceps
Seated dumbbell press :: shoulders | triceps
Machine shoulder press :: shoulders | triceps
Arnold press :: shoulders | triceps
Push press :: shoulders | triceps, quads
Lateral raise :: shoulders
Dumbbell lateral raise :: shoulders
Cable lateral raise :: shoulders
Front raise :: shoulders | chest
Rear delt fly :: shoulders | back
Reverse pec deck :: shoulders | back
Face pull :: shoulders | back
Upright row :: shoulders | biceps, back
Shrugs :: back | shoulders
Dumbbell shrugs :: back | shoulders
Landmine press :: shoulders | chest, triceps
Pull-ups :: back | biceps
Chin-ups :: back | biceps
Assisted pull-ups :: back | biceps
Lat pulldown :: back | biceps
Close grip lat pulldown :: back | biceps
Straight arm pulldown :: back | triceps
Barbell row :: back | biceps, hamstrings
Bent over row :: back | biceps, hamstrings
Pendlay row :: back | biceps
Dumbbell row :: back | biceps
One arm dumbbell row :: back | biceps
Seated cable row :: back | biceps
Cable row :: back | biceps
T-bar row :: back | biceps
Chest supported row :: back | biceps
Machine row :: back | biceps
Inverted row :: back | biceps
Meadows row :: back | biceps
Deadlift :: back | glutes, hamstrings, forearms
Conventional deadlift :: back | glutes, hamstrings, forearms
Sumo deadlift :: glutes | quads, hamstrings, back
Trap bar deadlift :: quads | glutes, hamstrings, back
Rack pull :: back | glutes, hamstrings
Dumbbell pullover :: back | chest, triceps
Back extension :: back | glutes, hamstrings
Hyperextension :: back | glutes, hamstrings
Good morning :: hamstrings | back, glutes
Bicep curl :: biceps | forearms
Biceps curl :: biceps | forearms
Barbell curl :: biceps | forearms
Dumbbell curl :: biceps | forearms
EZ bar curl :: biceps | forearms
Hammer curl :: biceps | forearms
Preacher curl :: biceps
Incline dumbbell curl :: biceps
Concentration curl :: biceps
Cable curl :: biceps | forearms
Spider curl :: biceps
Reverse curl :: forearms | biceps
Wrist curl :: forearms
Reverse wrist curl :: forearms
Farmer's carry :: forearms | core, back
Farmer's walk :: forearms | core, back
Dead hang :: forearms | back
Tricep pushdown :: triceps
Triceps pushdown :: triceps
Cable tricep pushdown :: triceps
Rope pushdown :: triceps
Skull crushers :: triceps
Overhead tricep extension :: triceps
Tricep extension :: triceps
Tricep dips :: triceps | chest, shoulders
Bench dips :: triceps | shoulders
Tricep kickback :: triceps
Squat :: quads | glutes, hamstrings
Back squat :: quads | glutes, hamstrings
Front squat :: quads | glutes, core
Goblet squat :: quads | glutes
Box squat :: quads | glutes, hamstrings
Smith machine squat :: quads | glutes
Hack squat :: quads | glutes
Sissy squat :: quads
Leg press :: quads | glutes, hamstrings
Leg extension :: quads
Lunges :: quads | glutes, hamstrings
Walking lunges :: quads | glutes, hamstrings
Reverse lunges :: quads | glutes, hamstrings
Bulgarian split squat :: quads | glutes, hamstrings
Split squat :: quads | glutes
Step-ups :: quads | glutes
Wall sit :: quads
Box jump :: quads | glutes, calves
Sled push :: quads | glutes, calves
Romanian deadlift :: hamstrings | glutes, back
Stiff leg deadlift :: hamstrings | glutes, back
Leg curl :: hamstrings
Lying leg curl :: hamstrings
Seated leg curl :: hamstrings
Nordic curl :: hamstrings
Hip thrust :: glutes | hamstrings
Barbell hip thrust :: glutes | hamstrings
Glute bridge :: glutes | hamstrings
Cable kickback :: glutes
Glute kickback :: glutes
Hip abduction :: glutes
Hip adduction :: quads
Kettlebell swing :: glutes | hamstrings, back, core
Standing calf raise :: calves
Seated calf raise :: calves
Calf raise :: calves
Donkey calf raise :: calves
Plank :: core | shoulders
Side plank :: core
Crunches :: core
Sit-ups :: core
Cable crunch :: core
Hanging leg raise :: core | forearms
Leg raises :: core
Knee raises :: core
Toes to bar :: core | back, forearms
Russian twist :: core
Ab wheel rollout :: core | shoulders
Bicycle crunch :: core
Dead bug :: core
Mountain climbers :: core | shoulders, quads
Pallof press :: core
Woodchopper :: core | shoulders
Hollow hold :: core
V-ups :: core
Burpees :: full body
Power clean :: full body
Clean and jerk :: full body
Snatch :: full body
Thruster :: full body | quads, shoulders
Kettlebell snatch :: full body
Turkish get-up :: full body | core, shoulders
Battle ropes :: full body | shoulders
Rowing machine :: full body | back, quads
Running :: quads | hamstrings, calves
Treadmill :: quads | hamstrings, calves
Walking :: quads | calves
Cycling :: quads | glutes, calves
Stair climber :: glutes | quads, calves
Elliptical :: full body
Swimming :: full body | back, shoulders
Jump rope :: calves | full body
`;
const G_TABLE = gCatParse(G_TABLE_TXT.split('\n').map((l) => (l.trim() ? '- ' + l.trim() : '')).join('\n'));
/* words that give an unlisted name away ("Paused barbell bench press (close grip)" -> bench). Only used after the exact table misses. */
const G_WORDS = [[/\b(?:bench|chest|pec|fly|flye|push ?-?up|press ?-?up)\b/, 'chest | triceps, shoulders'], [/\b(?:overhead|shoulder|military|arnold|lateral|delt|face pull|front raise)\b/, 'shoulders | triceps'], [/\b(?:pull ?-?up|chin ?-?up|pulldown|row|lat\b|deadlift|rack pull|pullover)\b/, 'back | biceps'], [/\b(?:hammer|preacher|curl)\b/, 'biceps | forearms'], [/\b(?:tricep|triceps|skull|pushdown|kickback|dip)\b/, 'triceps'], [/\b(?:hip thrust|glute|bridge|swing)\b/, 'glutes | hamstrings'], [/\b(?:hamstring|romanian|rdl|leg curl|good morning)\b/, 'hamstrings | glutes'], [/\b(?:calf|calves)\b/, 'calves'], [/\b(?:squat|lunge|leg press|leg extension|step ?-?up|quad)\b/, 'quads | glutes, hamstrings'], [/\b(?:crunch|plank|sit ?-?up|ab\b|abs\b|core|twist|leg raise|rollout)\b/, 'core'], [/\b(?:wrist|forearm|grip|carry)\b/, 'forearms'], [/\b(?:run|jog|sprint|walk|cycle|cycling|bike|swim|row machine|rower|burpee|cardio|hiit)\b/, 'full body']];
const G_FILLER = /\b(?:barbell|dumbbell|db|bb|kb|kettlebell|machine|cable|smith|seated|standing|incline|decline|flat|paused|weighted|single arm|one arm|wide grip|narrow grip|close grip|ez bar|ez|the|my)\b/g;
/* (b) the built-in lookup: exact name, then without filler words ("Dumbbell Bicep Curl"), then the keyword table */
function gBuiltin(name) {
  const k = gKey(name); if (!k) return null;
  const hit = (key) => { const x = G_TABLE.get(key); return x ? { p: x.p.slice(), s: x.s.slice() } : null; };
  let r = hit(k); if (r) return r;
  const stripped = gKey(gwNorm(name).replace(G_FILLER, ' ').replace(/\s+/g, ' ')); if (stripped && stripped !== k) { r = hit(stripped); if (r) return r; }
  const low = gwNorm(name);
  for (const [re, spec] of G_WORDS) if (re.test(low)) return gMuParse(spec);
  return null;
}
/* (a) the catalog, then (b) the built-in table. Returns { p, s, src } or null. */
function gResolveSync(name, cat) {
  const k = gKey(name), c = cat && cat.get ? cat.get(k) : null;
  if (c) return { p: c.p.slice(), s: c.s.slice(), src: 'catalog' };
  const b = gBuiltin(name); return b ? Object.assign(b, { src: 'builtin' }) : null;
}
/* the whole chain. ai(name) is a function that returns { p, s } or null, or null when no provider is configured. The AI answer is only a suggestion (src 'ai'): the caller shows it as a chip. When nothing answers, src is 'ask'. */
async function gResolveChain(name, cat, ai) {
  const r = gResolveSync(name, cat); if (r) return r;
  if (typeof ai === 'function') { try { const a = await ai(name); if (a && a.p && a.p.length) return { p: a.p, s: a.s || [], src: 'ai' }; } catch (e) { /* falls through to asking */ } }
  return { p: [], s: [], src: 'ask' };
}
/* "Name :: primary | secondary" lines out of a model reply, kept only for names that were asked */
function gParseAi(reply, names) {
  const want = new Map(names.map((n) => [gKey(n), n])), out = new Map();
  String(reply || '').split('\n').forEach((raw) => { const l = /^\s*(?:[-*]\s+)?(.+?)\s*::\s*(.+?)\s*$/.exec(raw.replace(/[`*]/g, '')); if (!l) return; const k = gKey(l[1]), m = gMuParse(l[2]); if (m && want.has(k) && !out.has(want.get(k))) out.set(want.get(k), m); });
  return out;
}

/* ----- numbers ----- */
const gR1 = (n) => Math.round(n * 10) / 10;
/* Epley: weight x (1 + reps / 30); one rep is the weight itself. Less reliable above about 12 reps. */
const gEpley = (w, reps) => { const x = Number(w), r = Number(reps); if (!(x > 0) || !(r > 0)) return 0; return gR1(r <= 1 ? x : x * (1 + r / 30)); };
const gSetVol = (s) => (Number(s.w) > 0 ? Number(s.w) * Number(s.reps || 0) : 0);
const gVol = (sets) => gwR(sets.reduce((a, s) => a + gSetVol(s), 0));
/* ----- records, always derived from the logged lines, never stored ----- */
/* list: [{ name, date, sets: [{ reps, w }] }] in any order -> Map key -> { name, n, days, last, w, e1, vol } where w / e1 / vol = { v, reps, wt, date }.
   A tie keeps the earlier date: the first time you did it is when the record was set. */
function gRecords(list) {
  const out = new Map();
  list.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((e) => {
    const k = gKey(e.name); if (!k) return;
    const r = out.get(k) || { name: e.name, n: 0, days: new Set(), last: '', w: null, e1: null, vol: null };
    r.n++; r.days.add(e.date); r.last = e.date; r.name = e.name;
    (e.sets || []).forEach((s) => {
      if (!(s.w > 0) || !(s.reps > 0)) return;
      const e1 = gEpley(s.w, s.reps), v = gSetVol(s);
      if (!r.w || s.w > r.w.v) r.w = { v: s.w, reps: s.reps, wt: s.w, date: e.date };
      if (!r.e1 || e1 > r.e1.v) r.e1 = { v: e1, reps: s.reps, wt: s.w, date: e.date };
      if (!r.vol || v > r.vol.v) r.vol = { v, reps: s.reps, wt: s.w, date: e.date };
    });
    out.set(k, r);
  });
  return out;
}
/* does this set beat the record? A first-ever exercise has nothing to beat, so it is never a PR. */
function gSetPR(rec, s) {
  const none = { weight: false, e1rm: false, vol: false, any: false };
  if (!rec || !rec.w || !s || !(s.w > 0) || !(s.reps > 0)) return none;
  const weight = s.w > rec.w.v, e1rm = gEpley(s.w, s.reps) > (rec.e1 ? rec.e1.v : 0), vol = gSetVol(s) > (rec.vol ? rec.vol.v : 0);
  return { weight, e1rm, vol, any: weight || e1rm };
}
/* the record as it stands before set `idx` of row `ri`, counting the ticked sets earlier in the same session */
function gRunning(rec, rows, ri, idx) {
  const k = gKey(rows[ri].name); let r = rec ? { w: rec.w, e1: rec.e1, vol: rec.vol } : null;
  const eat = (s) => { if (!s.done || !(s.w > 0) || !(s.reps > 0)) return; if (!r) r = { w: null, e1: null, vol: null }; const e1 = gEpley(s.w, s.reps), v = gSetVol(s); if (!r.w || s.w > r.w.v) r.w = { v: s.w }; if (!r.e1 || e1 > r.e1.v) r.e1 = { v: e1 }; if (!r.vol || v > r.vol.v) r.vol = { v }; };
  rows.forEach((row, i) => { if (gKey(row.name) !== k) return; row.sets.forEach((s, j) => { if (i < ri || (i === ri && j < idx)) eat(s); }); });
  return r;
}
const gRowPR = (rec, rows, ri, idx) => { const s = rows[ri].sets[idx]; return s.done ? gSetPR(rec ? gRunning(rec, rows, ri, idx) : null, s) : { weight: false, e1rm: false, vol: false, any: false }; };
/* every time a set beat what you had done before, oldest first: [{ name, date, w, reps, kind }] */
function gPrEvents(list) {
  const best = new Map(), out = [];
  list.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((e) => {
    const k = gKey(e.name), b = best.get(k) || { w: 0, e1: 0, seen: false }; let hit = null;
    (e.sets || []).forEach((s) => { if (!(s.w > 0) || !(s.reps > 0)) return; const e1 = gEpley(s.w, s.reps); if (b.seen && (s.w > b.w || e1 > b.e1) && (!hit || e1 > hit.e1)) hit = { name: e.name, date: e.date, w: s.w, reps: s.reps, e1, kind: s.w > b.w ? 'weight' : '1RM' }; });
    (e.sets || []).forEach((s) => { if (s.w > 0 && s.reps > 0) { b.w = Math.max(b.w, s.w); b.e1 = Math.max(b.e1, gEpley(s.w, s.reps)); b.seen = true; } });
    best.set(k, b); if (hit) out.push(hit);
  });
  return out;
}
const gDaysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00') - Date.parse(a + 'T12:00:00')) / 864e5);
const gIsNew = (date, today, days) => !!date && gDaysBetween(date, today) >= 0 && gDaysBetween(date, today) < (days || 14);
/* ----- muscles ----- */
/* weekly sets per muscle: a set counts 1 for the primary muscle and 0.5 for each secondary one. resolve(name) -> { p, s } or null. */
function gMuscleSets(list, resolve, from, to) {
  const by = new Map(), none = new Map();
  G_MU.forEach((m) => by.set(m, { muscle: m, sets: 0, ex: new Map() }));
  list.forEach((e) => {
    if (e.date < from || e.date > to) return;
    const n = (e.sets || []).length; if (!n) return; const m = resolve(e.name);
    if (!m || !m.p || !m.p.length) { none.set(gKey(e.name), { name: e.name, sets: (none.get(gKey(e.name)) || { sets: 0 }).sets + n }); return; }
    const add = (mu, w, role) => { const r = by.get(mu); if (!r) return; r.sets += n * w; const x = r.ex.get(gKey(e.name)) || { name: e.name, sets: 0, role }; x.sets += n * w; r.ex.set(gKey(e.name), x); };
    m.p.forEach((mu) => add(mu, 1, 'primary')); (m.s || []).forEach((mu) => add(mu, 0.5, 'secondary'));
  });
  return { by, none };
}
const gBand = (v) => (v <= 0 ? 'none' : v < 10 ? 'low' : v <= 20 ? 'in' : 'high');
/* ----- a workout session (the draft kept in the plugin's own state) ----- */
let gUid = 0;
const gId = () => 'g' + Date.now().toString(36) + (gUid++).toString(36);
const gDefaultSets = () => [{ reps: 8, w: 0 }, { reps: 8, w: 0 }, { reps: 8, w: 0 }];
const gRowOf = (name, sets, last) => ({ id: gId(), name, sets: (sets && sets.length ? sets : gDefaultSets()).map((x) => ({ reps: x.reps, w: x.w, done: false })), last: last && last.length ? last.map((x) => ({ reps: x.reps, w: x.w })) : null, note: '', rest: 0 });
function gNewSession(o) { o = o || {}; return { v: 1, id: gId(), name: o.name || '', ago: 0, started: o.started || 0, note: '', rows: o.rows || [], rest: null }; }
/* what a Finish and log writes: if anything is ticked, only the ticked sets; if nothing is, every set as written */
function gLogRows(s) {
  const any = s.rows.some((r) => r.sets.some((x) => x.done)), out = [];
  s.rows.forEach((r) => {
    const name = String(r.name || '').trim(); if (!name) return;
    const sets = r.sets.filter((x) => (!any || x.done) && x.reps > 0).map((x) => ({ reps: x.reps, w: x.w || 0 })); if (sets.length) out.push({ name, sets });
  });
  return out;
}
function gStats(s) {
  let done = 0, total = 0, vol = 0, ex = 0; s.rows.forEach((r) => { total += r.sets.length; let d = 0; r.sets.forEach((x) => { if (x.done) { done++; d++; vol += gSetVol(x); } }); if (d) ex++; });
  return { done, total, vol: gwR(vol), ex, rows: s.rows.length };
}
const gClock = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60; return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0'); };
/* ----- the rest timer: a deadline, so it is right after a re-render or a tab switch ----- */
const G_RESTS = [60, 90, 120, 180];
function gRestStart(s, secs, now, who) { s.rest = { end: now + secs * 1000, total: secs, who: who || '', beeped: false }; return s.rest; }
const gRestLeft = (s, now) => (s && s.rest ? Math.max(0, Math.ceil((s.rest.end - now) / 1000)) : 0);
function gRestAdd(s, delta, now) { if (!s.rest) return null; const left = gRestLeft(s, now), nx = Math.max(5, left + delta); s.rest.end = now + nx * 1000; s.rest.total = Math.max(s.rest.total, nx); s.rest.beeped = false; return s.rest; }
const gRestSkip = (s) => { s.rest = null; };
/* true once, when the countdown reaches zero */
function gRestDue(s, now) { if (!s.rest || s.rest.beeped) return false; if (gRestLeft(s, now) > 0) return false; s.rest.beeped = true; return true; }
const gRestShown = (s, now) => !!(s && s.rest && (gRestLeft(s, now) > 0 || now - s.rest.end < 4000));
const gDefaultRest = (prefs, name) => { const p = prefs || {}, by = p.restBy && p.restBy[gKey(name)]; const n = Number(by) || Number(p.rest) || 90; return Math.max(15, Math.min(600, n)); };
/* ----- history rows from the Life engine's gym entries: { name, date, time, sets } ----- */
function gFromEntry(e) {
  let sets = gwParseSets(e.text);
  if (!sets) { const n = Number(e.fields && e.fields.sets) || 0, top = Number(e.fields && e.fields.top) || 0, vol = Number(e.fields && e.fields.volume) || 0; if (n > 0) { const reps = top > 0 && vol > 0 ? Math.max(1, Math.round(vol / n / top)) : 0; sets = Array.from({ length: n }, () => ({ reps, w: top })); } }
  return sets ? { name: e.label, date: e.date, time: e.time || '', sets, approx: !gwParseSets(e.text) } : null;
}
/* g:end */
