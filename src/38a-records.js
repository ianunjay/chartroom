/* ---------- Future me: records that live in your notes ----------
   Letters, decisions, lessons and the day a note was finished are plain notes and properties, not Chartroom's data. If you stopped using
   Chartroom they would still be readable markdown. Property names are plain on purpose: type, deliver_on, made, kept, kept_on, lookback,
   decided, outcome, reviewed, reply_to.
   - A letter is a note of type Letter in the Letters folder. deliver_on is the day it opens; kept turns true when you keep it.
   - A decision is a note of type Decision. lookback is the day to ask; outcome and reviewed are added when you answer, after you confirm.
   - Finished days are one table in Chartroom Hub/Finished.md, lessons you type here are lines in Chartroom Hub/Lessons.md. Both are Chartroom's own files.
   Chartroom changes properties only on notes it made itself (type Letter or Decision). Your other notes are only read. */
const REC_TEXT = new Map(); /* the words of a note Chartroom just made, until the search index has read it */
let REC_VER = 0, REC_MEMO = null;
const isKind = (n, kind) => n.ty.some((t) => typeNorm(t) === kind);
const fmOf = (n) => { try { return (P.app.metadataCache.getFileCache(n.file) || {}).frontmatter || {}; } catch (e) { return {}; } };
const fmStr = (v) => (Array.isArray(v) ? (v[0] == null ? '' : String(v[0])) : v == null ? '' : String(v));
function recText(n) { const d = P.search && P.search.docs.get(n.path); return d ? stripFrontmatter(d.text) : (REC_TEXT.get(n.path) || ''); }
/* The note a reply_to link points at, as a path. The older replies-to name is read too. */
function linkTarget(raw, from) {
  const m = /\[\[([^\]|#]+)/.exec(String(raw || '')); if (!m) return '';
  let f = null;
  try { f = P.app.metadataCache.getFirstLinkpathDest ? P.app.metadataCache.getFirstLinkpathDest(m[1].trim(), from) : null; } catch (e) { f = null; }
  if (f) return f.path;
  const hit = P.store.fileAt(m[1].trim() + '.md') || (P.store.findNote(m[1].trim().split('/').pop()) || {}).file;
  return hit ? hit.path : '';
}
function recs() {
  const notes = P.store.notes(), docs = P.search ? P.search.docs.size : 0;
  if (REC_MEMO && REC_MEMO.notes === notes && REC_MEMO.docs === docs && REC_MEMO.v === REC_VER) return REC_MEMO;
  const letters = [], decisions = [], replies = new Map();
  notes.forEach((n) => {
    const fm = fmOf(n), rt = fm.reply_to || fm['replies-to'];
    if (rt) { const t = linkTarget(fmStr(rt), n.path); if (t && !replies.has(t)) replies.set(t, n.path); }
    if (isKind(n, 'letter') && okDate(fm.deliver_on)) {
      letters.push({ id: n.path, path: n.path, n, text: recText(n), made: okDate(fm.made) || n.cr, on: okDate(fm.deliver_on), kept: fm.kept === true || /^(true|yes)$/i.test(fmStr(fm.kept)), keptAt: okDate(fm.kept_on) });
    } else if (isKind(n, 'decision') && okDate(fm.lookback)) {
      decisions.push({ id: n.path, path: n.path, n, t: n.t, why: fmStr(fm.why).trim(), alt: (Array.isArray(fm.options) ? fm.options : fm.options ? [fm.options] : []).map(String).filter(Boolean), made: okDate(fm.decided) || n.cr, due: okDate(fm.lookback), res: fmStr(fm.outcome).trim().toLowerCase(), resAt: okDate(fm.reviewed) });
    }
  });
  letters.forEach((l) => { l.replied = replies.get(l.path) || ''; });
  REC_MEMO = { notes, docs, v: REC_VER, letters, decisions, replies };
  return REC_MEMO;
}
const recsChanged = () => { REC_VER++; REC_MEMO = null; if (P.store) P.store.invalidate(); };
const repliedTo = (path) => recs().replies.get(path) || '';

/* Waits until Obsidian has read the properties we just wrote, so the next draw already shows them. */
function cacheSettled(f) {
  return new Promise((res) => {
    let done = false, ref = null;
    const fin = () => { if (done) return; done = true; try { if (ref) P.app.metadataCache.offref(ref); } catch (e) { /* ignore */ } res(); };
    try { ref = P.app.metadataCache.on('changed', (g) => { if (g && g.path === f.path) fin(); }); } catch (e) { fin(); }
    window.setTimeout(fin, 1500);
  });
}
/* Writes properties on a note Chartroom made (its type must still be `kind`). Returns an undo, or null when nothing was written. */
async function setOwnProps(f, kind, props) {
  try { guardWrite({ t: f.basename, path: f.path, tg: [] }); } catch (e) { return null; }
  const prev = {}; let ok = false;
  const settled = cacheSettled(f);
  await P.app.fileManager.processFrontMatter(f, (fm) => {
    if (typeof kind === 'function' ? !kind(fm) : !toList(fm.type).some((t) => typeNorm(t) === kind)) return;
    ok = true;
    Object.keys(props).forEach((k) => { prev[k] = Object.prototype.hasOwnProperty.call(fm, k) ? fm[k] : undefined; fm[k] = props[k]; });
  });
  if (!ok) { toast('That note does not look like a ' + (typeof kind === 'function' ? 'look-back' : kind) + ' note any more, so it was left alone.'); return null; }
  await settled; recsChanged();
  return async () => {
    if (undoBlocked({ t: f.basename })) return;
    let skipped = false;
    await P.app.fileManager.processFrontMatter(f, (fm) => { Object.keys(props).forEach((k) => { if (JSON.stringify(fm[k]) !== JSON.stringify(props[k])) { skipped = true; return; } if (prev[k] === undefined) delete fm[k]; else fm[k] = prev[k]; }); });
    if (skipped) toast('Some of it was not undone: "' + f.basename + '" was changed since, and Chartroom leaves your newer edit alone.');
    recsChanged(); P.refresh();
  };
}

/* ----- Chartroom's own small files in the Hub folder ----- */
const hubPath = (name) => normalizePath(P.settings.folder + '/' + name);
async function hubWrite(name, text) {
  const path = hubPath(name), f = P.store.fileAt(path);
  if (f) { await P.app.vault.process(f, () => text); return; }
  const dir = cleanFolder(P.settings.folder);
  if (dir && !P.app.vault.getAbstractFileByPath(dir)) { try { await P.app.vault.createFolder(dir); } catch (e) { /* already there */ } }
  await P.app.vault.create(path, text);
}
const cellEsc = (s) => String(s).replace(/\|/g, '\\|');
const cellRaw = (s) => String(s).replace(/\\\|/g, '|').trim();

/* Finished notes: the day each note first passed the four checks. A plain table, one row per note; edit or delete rows freely.
   Paths are plain text, not links, so your notes do not collect backlinks from this file. */
let FIN = {}, FIN_READY = false;
const FIN_FILE = 'Finished.md';
function finText() {
  const rows = Object.keys(FIN).sort((a, b) => (FIN[a] < FIN[b] ? -1 : FIN[a] > FIN[b] ? 1 : a < b ? -1 : 1)).map((p) => '| ' + FIN[p] + ' | ' + cellEsc(p) + ' |');
  return '# Finished notes\n\nNotes that passed Chartroom\'s four checks (a claim for a title, one summary line, two links, a category), with the day each first passed. Chartroom keeps this table up to date. You can edit or delete rows. Paths are plain text on purpose, so your notes get no backlinks from here.\n\n| Day | Note |\n| --- | --- |\n' + rows.join('\n') + (rows.length ? '\n' : '');
}
function parseFinished(txt) {
  const out = {};
  String(txt || '').split(/\r?\n/).forEach((ln) => {
    if (!/^\s*\|/.test(ln)) return;
    const cells = splitPipes(ln.trim().replace(/^\||\|$/g, '')).map(cellRaw);
    if (cells.length >= 2 && okDate(cells[0]) && cells[1]) out[cells[1]] = okDate(cells[0]);
  });
  return out;
}
async function saveFinished() { try { await guarded('finsave', () => hubWrite(FIN_FILE, finText())); return true; } catch (e) { console.error(NAME() + ' could not save ' + FIN_FILE, e); return false; } }
/* Run once after the vault is ready: read the table, bring in dates an older version kept in plugin data, then forget them there. */
async function loadHubRecords() {
  try {
    const f = P.store.fileAt(hubPath(FIN_FILE));
    FIN = f ? parseFinished(await P.app.vault.read(f)) : {};
    const old = fut().fin || {}, keys = Object.keys(old);
    let moved = 0;
    keys.forEach((p) => { if (okDate(old[p]) && !FIN[p]) { FIN[p] = okDate(old[p]); moved++; } });
    if (moved || (!f && keys.length)) { if (!(await saveFinished())) { FIN_READY = true; return; } } /* keep the old dates in plugin data until the table is safely written */
    if (keys.length) { fut().fin = {}; P.saveUi(); }
    const l = P.store.fileAt(hubPath(LESSON_FILE));
    HUB_LESSONS = l ? parseLessons(await P.app.vault.read(l)) : [];
  } catch (e) { console.error(NAME() + ' could not read its own files', e); }
  FIN_READY = true; P.refresh();
}

/* Lessons you type on the Future me page: lines in Chartroom Hub/Lessons.md. The Guided review's lesson stays in its own review note. */
const LESSON_FILE = 'Lessons.md';
let HUB_LESSONS = [];
function parseLessons(txt) {
  const out = []; let i = 0;
  String(txt || '').split(/\r?\n/).forEach((ln) => { const m = /^[-*]\s+(\d{4}-\d{2}-\d{2}):\s+(.+)$/.exec(ln.trim()); if (m) out.push({ id: 'h:' + (i++), d: m[1], wk: '', text: m[2].trim().slice(0, 400), path: hubPath(LESSON_FILE), fromList: true }); });
  return out;
}
const lessonsText = () => '# Lessons\n\nOne line each, oldest first. Added from the Lessons list on the Future me page. A lesson from the Guided review stays in its review note, under a Lesson heading, and is read from there.\n\n' + HUB_LESSONS.map((l) => '- ' + l.d + ': ' + l.text).join('\n') + (HUB_LESSONS.length ? '\n' : '');
async function addLesson(text) {
  const t = String(text || '').trim().replace(/\s*\n\s*/g, ' ').slice(0, 400); if (!t) return null;
  const rec = { id: 'h:' + HUB_LESSONS.length, d: todayKey(), wk: '', text: t, path: hubPath(LESSON_FILE), fromList: true };
  const before = HUB_LESSONS;
  HUB_LESSONS = HUB_LESSONS.concat(rec);
  try { await guarded('lessonsave', () => hubWrite(LESSON_FILE, lessonsText())); } catch (e) { HUB_LESSONS = before; toast('Could not save the lesson: ' + ((e && e.message) || String(e))); return null; }
  return { rec, undo: async () => { HUB_LESSONS = HUB_LESSONS.filter((x) => !(x.d === rec.d && x.text === rec.text)); await hubWrite(LESSON_FILE, lessonsText()); } };
}
