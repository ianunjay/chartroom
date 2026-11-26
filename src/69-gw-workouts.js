/* ---------- Saved workouts (Life > Gym) ----------
   A workout is a heading in ONE note you own and can edit by hand (Chartroom Hub/Workouts.md):
     ## Push day
     - Bench press :: 8 @ 55, 8 @ 60, 6 @ 62.5      (different weights per set: list each set)
     - Overhead press :: 3 x 10 @ 30                (same on every set: sets x reps @ kg)
   Logging a workout fills every number in from the last time you did that exercise, lets you change them, then sends the lines to the Life
   engine as one message, so the entries, the Gym rollup, the trace and Undo are exactly what typing them would have made.
   Chartroom writes only to this one file; the daily note is written by the Life engine. Nothing here is on Home. */
/* gw:pure */
const GW_FILE = 'Workouts.md';
const gwNum = (s) => { const t = String(s).trim(); if (!t) return NaN; const n = Number(t.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const gwR = (n) => Math.round(n * 100) / 100;
/* "3 x 8 @ 60", "3 × 15 bodyweight", "8 @ 55, 8 @ 60, 6 @ 62.5", "15@7.5, 10@5, 10@bw" -> [{reps, w}] or null */
function gwParseSets(spec) {
  const s = String(spec == null ? '' : spec).trim(); if (!s) return null;
  let m = /^(\d+)\s*[x×]\s*(\d+)(?:\s*(?:@|at)\s*(\d+(?:[.,]\d+)?))?\s*(?:kgs?|bodyweight|bw)?$/i.exec(s);
  if (m) { const n = Number(m[1]), r = Number(m[2]); if (n < 1 || n > 30 || r < 1 || r > 200) return null; const w = m[3] ? gwR(gwNum(m[3])) : 0; return Array.from({ length: n }, () => ({ reps: r, w })); }
  const parts = s.split(/\s*,\s*(?=\d+\s*@)/), out = [];
  for (const p of parts) {
    const x = /^(\d+)\s*@\s*(\d+(?:[.,]\d+)?|bw|bodyweight)\s*(?:kgs?)?$/i.exec(p); if (!x) return null;
    const r = Number(x[1]); if (r < 1 || r > 200) return null;
    out.push({ reps: r, w: /^\d/.test(x[2]) ? gwR(gwNum(x[2])) : 0 });
  }
  return out.length && out.length <= 30 ? out : null;
}
const gwSame = (sets) => sets.length > 0 && sets.every((x) => x.reps === sets[0].reps && x.w === sets[0].w);
/* the form kept in Workouts.md */
const gwFmtSets = (sets) => (gwSame(sets) ? sets.length + ' x ' + sets[0].reps + (sets[0].w ? ' @ ' + sets[0].w : '') : sets.map((x) => x.reps + ' @ ' + x.w).join(', '));
/* the line sent to the Life engine for one exercise (always a form its fast parser takes: no AI model needed) */
const gwSay = (name, sets) => String(name).replace(/[^\p{L}\p{N} \-']/gu, ' ').replace(/\s+/g, ' ').trim() + ' ' + (gwSame(sets) ? sets.length + ' x ' + sets[0].reps + ' @ ' + sets[0].w : sets.map((x) => x.reps + '@' + x.w).join(', '));
function gwParse(txt) {
  const out = []; let cur = null;
  for (const raw of String(txt || '').split('\n')) {
    const m = /^##\s+(.+?)\s*$/.exec(raw);
    if (m) { cur = out.some((w) => w.name.toLowerCase() === m[1].toLowerCase()) ? null : { name: m[1], ex: [] }; if (cur) out.push(cur); continue; }
    if (/^#{1,6}\s/.test(raw)) { cur = null; continue; }
    if (!cur) continue;
    const l = /^\s*[-*]\s+(.+?)\s*::\s*(.+?)\s*$/.exec(raw);
    if (l) { const sets = gwParseSets(l[2]); if (sets) cur.ex.push({ name: l[1].trim(), sets }); }
  }
  return out;
}
const gwSerialise = (w) => '## ' + w.name + '\n' + w.ex.map((e) => '- ' + e.name + ' :: ' + gwFmtSets(e.sets)).join('\n') + '\n\n';
const gwHead = (l) => { const m = /^##\s+(.+?)\s*$/.exec(l); return m ? m[1].toLowerCase() : null; };
/* replaces the section called oldName (or w.name) with w, or adds it at the end */
function gwReplace(txt, oldName, w) {
  const ls = String(txt).split('\n'), key = String(oldName || w.name).toLowerCase(), i = ls.findIndex((l) => gwHead(l) === key);
  if (i < 0) return String(txt).replace(/\s*$/, '\n\n') + gwSerialise(w);
  let j = i + 1; while (j < ls.length && !/^#{1,6}\s/.test(ls[j])) j++;
  /* keep anything in the section that is not an exercise line we can read (your own notes, a line like "Bench :: 5/3/1") */
  const keep = ls.slice(i + 1, j).filter((l) => l.trim() && !(/^\s*[-*]\s+.+?\s*::\s*.+?\s*$/.test(l) && gwParseSets(/^\s*[-*]\s+.+?\s*::\s*(.+?)\s*$/.exec(l)[1])));
  const block = gwSerialise(w).split('\n').slice(0, -2).concat(keep, ['']);
  ls.splice(i, j - i, ...block);
  return ls.join('\n');
}
function gwRemove(txt, name) {
  const ls = String(txt).split('\n'), i = ls.findIndex((l) => gwHead(l) === String(name).toLowerCase()); if (i < 0) return { text: txt, removed: null };
  let j = i + 1; while (j < ls.length && !/^#{1,6}\s/.test(ls[j])) j++;
  const removed = ls.splice(i, j - i); return { text: ls.join('\n'), removed: removed.join('\n'), at: i };
}
const gwAgo = (d, td) => { const n = Math.round((Date.parse(td + 'T12:00:00') - Date.parse(d + 'T12:00:00')) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? n + ' days ago' : Math.round(n / 7) + ' weeks ago'; };
const gwNorm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/* gw:end */

const gwPath = () => hubPath(GW_FILE);
const GW_INTRO = 'My usual gym sessions, one heading each. Chartroom reads this note to offer them on the Life page (Gym tab) and in the assistant. I can edit it by hand.\n\nOne line per exercise: `Name :: 3 x 8 @ 60` when every set is the same, or `Name :: 8 @ 55, 8 @ 60, 6 @ 62.5` when the weight changes. Weights are in kg.\n\n';
const gwTemplate = () => '---\ncategories:\n  - "[[Plans]]"\ncreated: ' + todayKey() + 'T' + new Date().toTimeString().slice(0, 8) + '\n---\n' + GW_INTRO;
async function gwLoad() {
  try { const f = P.store.fileAt(gwPath()); if (!f) return []; return gwParse(await P.app.vault.read(f)); } catch (e) { console.error(NAME() + ' could not read ' + GW_FILE, e); return []; }
}
async function gwWrite(fn) { const f = await P.store.ensureFile(gwPath(), gwTemplate()); let out; await P.app.vault.process(f, (t) => { const r = fn(t); out = r; return r.text != null ? r.text : r; }); return out; }
/* last time you did each exercise, and the last session, from the Life engine's gym entries */
async function gwHistory() {
  const to = todayKey(), all = (await lpEntries('gym', addDays(to, -400), to)) || [], byName = new Map(), days = new Map();
  all.forEach((e) => { const sets = gwParseSets(e.text); if (!sets) return; const x = { name: e.label, sets, date: e.date }; byName.set(gwNorm(e.label), x); (days.get(e.date) || days.set(e.date, []).get(e.date)).push(x); });
  const dates = Array.from(days.keys()).sort(), last = dates.length ? dates[dates.length - 1] : '';
  return { byName, last, lastRows: last ? days.get(last) : [], names: Array.from(new Set(all.map((e) => e.label))), days };
}
const gwLastDone = (w, H) => { let best = ''; const need = Math.max(1, Math.ceil(w.ex.length / 2)); H.days.forEach((rows, d) => { const n = w.ex.filter((e) => rows.some((r) => gwNorm(r.name) === gwNorm(e.name))).length; if (n >= need && d > best) best = d; }); return best; };
const gwClone = (sets) => sets.map((x) => ({ reps: x.reps, w: x.w }));

/* ---------- logging ---------- */
async function gwLog(rows, ago) {
  const eng = laEngine();
  if (!eng) { toast('The Life engine is not running, so nothing was logged. Open the assistant once and try again.'); return false; }
  const sfx = !ago ? '' : ago === 1 ? ' yesterday' : ' ' + ago + ' days ago';
  const L = laNewTurn(laCfg().mode, 'workout');
  await laRunTurn(L, rows.map((r) => gwSay(r.name, r.sets) + sfx).join('\n'), { source: 'workout' });
  const ids = L.actions.filter((a) => a.state === 'pending' || a.state === 'failed').map((a) => a.id);
  if (ids.length) await laApplyIds(L, ids, {}); /* you pressed Log, so the Ask first step is already answered */
  const done = L.actions.filter((a) => a.state === 'applied');
  lpBump(); P.refresh();
  if (L.error && !done.length) { toast(L.error.title || 'Nothing was logged.'); return false; }
  if (!done.length) { toast('Nothing was logged. The Life agent did not understand: ' + rows.map((r) => r.name).join(', ')); return false; }
  /* the engine writes one change for the whole message; its title lists the exercises: "Log gym: Bench Press, Squat" */
  const n = done.reduce((t, a) => t + (/^Log gym:\s*(.+)$/i.exec(String(a.title || '')) ? RegExp.$1.split(/\s*,\s*/).length : 0), 0) || rows.length;
  toast('Logged ' + Math.min(n, rows.length) + (n >= rows.length ? '' : ' of ' + rows.length) + (n === 1 ? ' exercise' : ' exercises') + (ago ? (ago === 1 ? ' for yesterday' : ' for ' + ago + ' days ago') : '') + (n < rows.length ? '. The rest could not be read and were saved for later in Pending.' : '.'), async () => { for (const a of done) await laUndoId(L, a.id); lpBump(); P.refresh(); toast('Took it back.'); });
  return true;
}

/* ---------- shared bits ---------- */
const gwInput = (v, w, onInput, label) => { const i = h('input', { type: 'text', inputmode: 'decimal', class: 'hub-gw-in', value: String(v), 'aria-label': label }); i.style.width = w; i.addEventListener('input', () => onInput(i.value)); return i; };
function gwDiff(row) {
  const L = row.last; if (!L) return h('span', { class: 'hub-faint hub-small', text: 'new' });
  if (!row.detail && gwSame(row.sets) && gwSame(L)) { const a = row.sets[0], b = L[0]; if (row.sets.length === L.length && a.reps === b.reps && a.w === b.w) return h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'same' }); if (a.w !== b.w) return h('span', { class: 'hub-chip', 'data-hue': 'butter', text: (a.w > b.w ? '+' : '') + gwR(a.w - b.w) + ' kg' }); return h('span', { class: 'hub-chip', 'data-hue': 'butter', text: 'changed' }); }
  return h('span', { class: 'hub-chip', 'data-hue': JSON.stringify(row.sets) === JSON.stringify(L) ? 'sage' : 'butter', text: JSON.stringify(row.sets) === JSON.stringify(L) ? 'same' : 'changed' });
}
const gwLastText = (L) => (L ? 'last ' + gwFmtSets(L).replace(/ x /g, ' x ').replace(/ @ /g, ' @ ') : '');
/* one exercise row: one line of sets x reps x kg, or one line per set */
function gwRow(row, repaint, o) {
  const li = h('li', { class: 'hub-gw-row' + (row.detail ? ' open' : '') + (o.pick && row.include === false ? ' off' : '') }), set = (k, v) => { row.sets.forEach((s) => { s[k] = v; }); };
  const head = h('div', { class: 'hub-gw-hd' });
  if (o.pick) { const cb = h('input', { type: 'checkbox', 'aria-label': 'Include ' + row.name }); cb.checked = row.include !== false; cb.addEventListener('change', () => { row.include = cb.checked; li.classList.toggle('off', !cb.checked); }); head.append(cb); }
  if (o.nameEdit === true || (typeof o.nameEdit === 'function' && o.nameEdit(row))) { const nm = h('input', { type: 'text', class: 'hub-gw-in hub-gw-nm', value: row.name, placeholder: 'Exercise', list: 'hub-gw-names', 'aria-label': 'Exercise name' }); nm.addEventListener('input', () => { row.name = nm.value; }); head.append(nm); } else head.append(h('b', { class: 'hub-gw-name', text: row.name }));
  if (!row.detail) {
    const n = gwInput(row.sets.length, '38px', (v) => { const k = Math.max(1, Math.min(30, Math.round(gwNum(v)) || 1)), s0 = row.sets[0]; row.sets = Array.from({ length: k }, () => ({ reps: s0.reps, w: s0.w })); }, 'Sets');
    const r = gwInput(row.sets[0].reps, '46px', (v) => { const x = Math.round(gwNum(v)); if (x > 0) set('reps', x); }, 'Reps');
    const w = gwInput(row.sets[0].w, '56px', (v) => { const x = gwNum(v); if (Number.isFinite(x) && x >= 0) set('w', gwR(x)); }, 'Weight in kg');
    head.append(h('span', { class: 'hub-gw-nums' }, n, h('em', { text: 'x' }), r, h('em', { text: '@' }), w, h('em', { text: 'kg' })));
  } else head.append(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Listed set by set, logged as one line: ' + gwSay(row.name, row.sets), text: row.sets.length + ' sets, set by set' }));
  head.append(h('span', { class: 'hub-gw-lt' }, o.pick ? gwDiff(row) : null, o.pick && row.last ? h('span', { class: 'hub-faint hub-small', text: gwLastText(row.last) }) : null,
    h('button', { class: 'hub-btn flat hub-gw-sbs', type: 'button', text: row.detail ? 'One row' : 'Set by set', 'data-tip': row.detail ? 'Back to one row: the same reps and weight for every set' : 'Different weight or reps on different sets? One row per set', onclick: () => { if (row.detail) { if (!gwSame(row.sets)) toast('One row keeps set 1 (' + row.sets[0].reps + ' @ ' + row.sets[0].w + ' kg) for every set.'); row.sets = Array.from({ length: row.sets.length }, () => ({ reps: row.sets[0].reps, w: row.sets[0].w })); } row.detail = !row.detail; repaint(); } }),
    o.remove ? h('button', { class: 'hub-btn flat', type: 'button', 'aria-label': 'Remove ' + row.name, onclick: () => o.remove() }, ico('x')) : null));
  li.append(head);
  if (row.detail) {
    const box = h('div', { class: 'hub-gw-sets' });
    row.sets.forEach((s, k) => {
      const lw = row.last && row.last[k] ? row.last[k].w : null;
      box.append(h('div', { class: 'hub-gw-set' }, h('span', { class: 'n', text: 'Set ' + (k + 1) }), gwInput(s.reps, '46px', (v) => { const x = Math.round(gwNum(v)); if (x > 0) s.reps = x; }, 'Reps, set ' + (k + 1)), h('em', { text: 'x' }), gwInput(s.w, '58px', (v) => { const x = gwNum(v); if (Number.isFinite(x) && x >= 0) s.w = gwR(x); }, 'Weight in kg, set ' + (k + 1)), h('em', { text: 'kg' }),
        lw == null ? null : h('span', { class: 'hub-chip', 'data-hue': lw === s.w ? 'sage' : 'butter', text: lw === s.w ? 'same' : (s.w > lw ? '+' : '') + gwR(s.w - lw) + ' kg' }), lw == null ? null : h('span', { class: 'hub-faint hub-small', text: 'last ' + lw + ' kg' }),
        h('span', { class: 'hub-gw-sact' }, k ? h('button', { class: 'hub-btn flat', type: 'button', 'aria-label': 'Same as set ' + k, 'data-tip': 'Copy the set above into this one', onclick: () => { row.sets[k] = { reps: row.sets[k - 1].reps, w: row.sets[k - 1].w }; repaint(); } }, ico('down')) : null,
          row.sets.length > 1 ? h('button', { class: 'hub-btn flat', type: 'button', 'aria-label': 'Remove set ' + (k + 1), onclick: () => { row.sets.splice(k, 1); repaint(); } }, ico('x')) : null)));
    });
    const typed = h('input', { type: 'text', class: 'hub-gw-in hub-gw-typed', value: gwFmtSets(row.sets).replace(/ @ /g, '@'), placeholder: '8@55, 8@60, 6@62.5', 'aria-label': 'Type the sets' });
    typed.addEventListener('change', () => { const p = gwParseSets(typed.value.replace(/@/g, ' @ ')) || gwParseSets(typed.value); if (p) { row.sets = p; repaint(); } else toast('Type sets like 8@55, 8@60, 6@62.5'); });
    box.append(h('div', { class: 'hub-gw-setf' }, h('button', { class: 'hub-btn flat', type: 'button', onclick: () => { const l = row.sets[row.sets.length - 1]; if (row.sets.length < 30) row.sets.push({ reps: l.reps, w: l.w }); repaint(); } }, ico('plus'), 'Add set'), h('span', { class: 'hub-faint hub-small', text: 'or type it:' }), typed));
    li.append(box);
  }
  return li;
}
/* a change inside one row repaints only that row, so the Log button and the Day box are never replaced under your finger; adding or removing an exercise repaints the list */
function gwRows(rows, repaint, o) {
  const ul = h('ul', { class: 'hub-gw-rows' });
  rows.forEach((r) => {
    const opts = Object.assign({}, o, { remove: o.removable ? () => { rows.splice(rows.indexOf(r), 1); repaint(); } : null });
    let cur = null; const build = () => gwRow(r, () => { const n = build(); cur.replaceWith(n); cur = n; }, opts);
    cur = build(); ul.append(cur);
  });
  return ul;
}
const gwExRow = (name, sets, last) => ({ name, sets: gwClone(sets), last: last ? gwClone(last) : null, detail: !gwSame(sets), include: true });
const gwDateSel = (get, put) => { const s = h('select', { class: 'hub-gw-in', 'aria-label': 'Day' }); [['0', 'Today'], ['1', 'Yesterday'], ['2', '2 days ago'], ['3', '3 days ago']].forEach(([v, l]) => s.append(h('option', { value: v, text: l }))); s.value = String(get()); s.addEventListener('change', () => put(Number(s.value) || 0)); return s; };

/* ---------- log a workout ---------- */
class GwLogModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); this.contentEl.addClass('hub-gw-modal'); const H = this.o.H;
    this.rows = this.o.rows.map((e) => { const l = H.byName.get(gwNorm(e.name)); return gwExRow(e.name, l ? l.sets : e.sets, l ? l.sets : null); });
    this.paint();
  }
  paint() {
    const el = this.contentEl; el.empty(); const when = gwDateSel(() => this.ago || 0, (v) => { this.ago = v; });
    el.append(h('h2', { text: this.o.title }), h('div', { class: 'hub-gw-bar' }, h('label', { class: 'hub-faint hub-small', text: 'Day ' }, when), h('span', { class: 'hub-faint hub-small', text: this.o.note || 'Numbers are from the last time you did each exercise. Change anything that is different today.' })));
    el.append(h('datalist', { id: 'hub-gw-names' }, (this.o.H.names || []).map((n) => h('option', { value: n }))), gwRows(this.rows, () => this.paint(), { pick: true, nameEdit: (r) => !!r.extra }));
    el.append(h('div', { class: 'hub-gw-foot' }, h('button', { class: 'hub-btn flat', type: 'button', onclick: () => { this.rows.push(gwExRow('', [{ reps: 8, w: 0 }, { reps: 8, w: 0 }, { reps: 8, w: 0 }], null)); this.rows[this.rows.length - 1].extra = true; this.paint(); } }, ico('plus'), 'Add an exercise'),
      h('span', { class: 'sp' }), h('button', { class: 'hub-btn', type: 'button', text: 'Cancel', onclick: () => this.close() }),
      h('button', { class: 'hub-btn pri', type: 'button', onclick: async (ev) => {
        const use = this.rows.filter((r) => r.include !== false && String(r.name).trim() && r.sets.length); if (!use.length) { toast('Tick at least one exercise.'); return; }
        const btn = ev.currentTarget; if (btn.disabled) return; btn.disabled = true;
        const ok = await gwLog(use.map((r) => ({ name: String(r.name).trim(), sets: r.sets })), this.ago || 0);
        if (ok) this.close(); else btn.disabled = false; /* on a failure the numbers you typed are still here */
      } }, ico('check'), 'Log')));
  }
  onClose() { this.contentEl.empty(); }
}
let gwBusy = false;
const gwOpenLog = async (rows, title, note) => { if (gwBusy) return; gwBusy = true; try { const H = await gwHistory(); new GwLogModal(P.app, { rows, title, note, H }).open(); } finally { window.setTimeout(() => { gwBusy = false; }, 400); } };

/* ---------- make or edit a workout ---------- */
class GwEditModal extends Modal {
  constructor(app, o) { super(app); this.o = o; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); this.contentEl.addClass('hub-gw-modal');
    const editing = this.o.w && !this.o.fresh; this.editing = !!editing; this.name = editing ? this.o.w.name : ''; this.rows = (this.o.w ? this.o.w.ex : [{ name: '', sets: [{ reps: 8, w: 0 }, { reps: 8, w: 0 }, { reps: 8, w: 0 }] }]).map((e) => gwExRow(e.name, e.sets, null));
    this.paint();
  }
  paint() {
    const el = this.contentEl; el.empty();
    const nm = h('input', { type: 'text', class: 'hub-gw-in hub-gw-wname', value: this.name, placeholder: 'Push day', 'aria-label': 'Workout name' }); nm.addEventListener('input', () => { this.name = nm.value; });
    const dl = h('datalist', { id: 'hub-gw-names' }, (this.o.names || []).map((n) => h('option', { value: n })));
    el.append(h('h2', { text: this.editing ? 'Edit workout' : 'New workout' }), h('label', { class: 'hub-gw-fl' }, 'Name', nm), dl, gwRows(this.rows, () => this.paint(), { nameEdit: true, removable: true }));
    const sug = (this.o.names || []).filter((n) => !this.rows.some((r) => gwNorm(r.name) === gwNorm(n))).slice(0, 8);
    if (sug.length) el.append(h('div', { class: 'hub-gw-sug' }, h('span', { class: 'hub-faint hub-small', text: 'From your logs:' }), sug.map((n) => h('button', { class: 'hub-chip', type: 'button', 'data-hue': 'stone', onclick: () => { const empty = this.rows.find((r) => !String(r.name).trim()); if (empty) empty.name = n; else this.rows.push(gwExRow(n, [{ reps: 8, w: 0 }, { reps: 8, w: 0 }, { reps: 8, w: 0 }], null)); this.paint(); } }, ico('plus'), n))));
    el.append(h('div', { class: 'hub-gw-foot' }, h('button', { class: 'hub-btn flat', type: 'button', onclick: () => { this.rows.push(gwExRow('', [{ reps: 8, w: 0 }, { reps: 8, w: 0 }, { reps: 8, w: 0 }], null)); this.paint(); } }, ico('plus'), 'Add an exercise'),
      this.editing ? h('button', { class: 'hub-btn flat', type: 'button', text: 'Delete', onclick: () => { this.close(); gwDelete(this.o.w.name); } }) : null,
      h('span', { class: 'sp' }), h('span', { class: 'hub-faint hub-small', text: 'Saved as lines in ' + GW_FILE }), h('button', { class: 'hub-btn', type: 'button', text: 'Cancel', onclick: () => this.close() }),
      h('button', { class: 'hub-btn pri', type: 'button', onclick: async () => {
        const name = String(this.name).replace(/\s+/g, ' ').trim(), ex = this.rows.filter((r) => String(r.name).trim() && r.sets.length).map((r) => ({ name: String(r.name).replace(/\s*::\s*/g, ' ').trim(), sets: gwClone(r.sets) }));
        if (!name) { toast('Give the workout a name.'); return; } if (!ex.length) { toast('Add at least one exercise.'); return; }
        const taken = (await gwLoad()).some((w) => gwNorm(w.name) === gwNorm(name) && (!this.editing || gwNorm(this.o.w.name) !== gwNorm(name)));
        if (taken) { toast('There is already a workout called ' + name + '.'); return; }
        this.close(); await gwSaveWorkout({ name, ex }, this.editing ? this.o.w.name : '');
      } }, ico('check'), 'Save workout')));
  }
  onClose() { this.contentEl.empty(); }
}
async function gwSaveWorkout(w, oldName) {
  try { await gwWrite((t) => ({ text: gwReplace(t, oldName, w) })); lpBump(); P.refresh(); toast('Saved the workout ' + w.name + '.'); return true; } catch (e) { toast('Could not save the workout: ' + ((e && e.message) || e)); return false; }
}
async function gwDelete(name) {
  try {
    const r = await gwWrite((t) => gwRemove(t, name)); lpBump(); P.refresh();
    toast('Deleted the workout ' + name + '.', async () => { await gwWrite((t) => ({ text: t.replace(/\s*$/, '\n\n') + (r.removed || '').replace(/\s*$/, '\n\n') })); lpBump(); P.refresh(); });
  } catch (e) { toast('Could not delete it: ' + ((e && e.message) || e)); }
}
async function gwOpenEdit(w) { const H = await gwHistory(); new GwEditModal(P.app, { w, names: H.names }).open(); }

/* ---------- the Workouts card on Life > Gym ---------- */
async function gwCard() {
  const ws = await gwLoad(), H = await gwHistory(), td = todayKey();
  const cards = ws.map((w) => { const last = gwLastDone(w, H); return h('div', { class: 'hub-gw-card' },
    h('div', { class: 'hub-gw-ch' }, h('b', { text: w.name }), h('span', { class: 'hub-chip', 'data-hue': 'sage', text: w.ex.length + (w.ex.length === 1 ? ' exercise' : ' exercises') })),
    h('div', { class: 'hub-gw-ce', text: w.ex.map((e) => e.name).join(', ') || 'No exercises yet' }),
    h('div', { class: 'hub-gw-cf' }, h('span', { class: 'hub-faint hub-small', text: last ? 'Last done ' + gwAgo(last, td) : 'Not logged yet' }),
      h('span', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', type: 'button', 'data-tip': 'Opens the list with last time\'s numbers filled in. Change anything, then log', onclick: () => gwOpenLog(w.ex, w.name, ''), disabled: w.ex.length ? null : 'true' }, ico('check'), 'Log'), h('button', { class: 'hub-btn flat', type: 'button', text: 'Edit', onclick: () => gwOpenEdit(w) })))); });
  cards.push(h('button', { class: 'hub-gw-card add', type: 'button', 'data-tip': 'Name it, pick exercises and default sets, reps and weight', onclick: () => gwOpenEdit(null) }, ico('plus'), h('b', { text: 'New workout' })));
  const rep = H.lastRows.length ? h('div', { class: 'hub-gw-rep' }, h('div', { class: 'hub-gw-rh' }, h('span', { class: 'hub-chip', 'data-hue': 'stone', text: 'Last session' }), h('b', { text: lpDay(H.last) }), h('span', { class: 'hub-faint hub-small', text: H.lastRows.length + (H.lastRows.length === 1 ? ' exercise' : ' exercises') })),
    h('div', { class: 'hub-gw-rt', text: H.lastRows.map((r) => r.name + ' ' + gwFmtSets(r.sets)).join(' · ') }),
    h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn', type: 'button', 'data-tip': 'Fills the list with exactly these numbers for today. Change anything you need, then log', onclick: () => gwOpenLog(H.lastRows, 'The same as ' + lpDay(H.last), 'Exactly what you logged on ' + lpDay(H.last) + '. Change anything that is different today.') }, ico('repeat'), 'Do the same today'),
      h('button', { class: 'hub-btn flat', type: 'button', text: 'Save as workout', 'data-tip': 'Keep this session in the list above', onclick: async () => new GwEditModal(P.app, { w: { name: '', ex: H.lastRows.map((r) => ({ name: r.name, sets: r.sets })) }, names: H.names, fresh: true }).open() }))) : null;
  return lpCard({ hue: 'sage', icon: 'target', title: 'Workouts', count: ws.length ? ws.length + ' saved' : null, note: 'Your usual sessions. Pick one to log it with last time\'s numbers filled in. Kept in ' + GW_FILE + ' in the Chartroom Hub folder.' }, [h('div', { class: 'hub-gw-grid' }, cards), rep]);
}

/* ---------- the assistant: "log push day", "log push day but bench was 62.5", "make a workout called Pull day: ..." ---------- */
const gwCap = (t) => String(t).trim().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
async function gwAssistant(text) {
  try {
    const t = String(text || '').trim(), mk = /^(?:make|create|save|add)\s+(?:me\s+)?(?:a\s+|new\s+)?workout\s+(?:called|named)\s+(.{1,40}?)\s*(?::|\s-\s)\s*(.+)$/i.exec(t);
    if (mk) {
      const ex = [], bad = [];
      for (const p0 of mk[2].split(/\s*[;\n]\s*|\s*,\s*(?=[a-z])/i)) {
        const p = p0.trim().replace(/\s*kgs?\b/gi, '').replace(/\bat\b/gi, '@'); if (!p) continue;
        const m = /^([a-z][a-z \-']{1,40}?)\s+(\d+\s*x\s*\d+(?:\s*@\s*\d+(?:[.,]\d+)?)?|\d+\s*@\s*\d.*)$/i.exec(p), sets = m && gwParseSets(m[2]);
        if (m && sets) ex.push({ name: gwCap(m[1]), sets }); else bad.push(p0.trim());
      }
      if (!ex.length) return { reply: 'I could not read the exercises. Try: make a workout called Pull day: deadlift 3x5 at 100, rows 3x10 at 50.' };
      if (bad.length) return { reply: 'I could not read "' + bad.join('", "') + '", so I saved nothing. Write each exercise like deadlift 3x5 at 100 or bench 8@55, 8@60, 6@62.5, separated by commas.' };
      const name = gwCap(mk[1]);
      if ((await gwLoad()).some((w) => gwNorm(w.name) === gwNorm(name))) return { reply: 'There is already a workout called ' + name + '. Edit it on the Life page, Gym tab.' };
      if (!(await gwSaveWorkout({ name, ex }, ''))) return { reply: 'I could not save the workout. Nothing was changed.' };
      return { reply: 'Saved the workout ' + name + ' with ' + ex.map((e) => e.name + ' ' + gwFmtSets(e.sets)).join(', ') + '. It is in Life, Gym, Workouts. Say "log ' + name.toLowerCase() + '" to use it.' };
    }
    const lg = /^(?:log|do|did|start|repeat)\s+(?:my\s+|the\s+)?(.+?)(?:\s+but\s+(.+))?$/i.exec(t); if (!lg) return null;
    let nm = lg[1], sfx = ''; const dm = /\s+(yesterday|today)$/i.exec(nm); if (dm) { nm = nm.slice(0, dm.index); if (/yesterday/i.test(dm[1])) sfx = ' yesterday'; }
    const ws = await gwLoad(), want = gwNorm(nm).replace(/\s+(?:workout|session)$/, '');
    const w = ws.find((x) => gwNorm(x.name) === want) || ws.find((x) => gwNorm(x.name).startsWith(want) && want.length >= 3); if (!w) return null;
    const H = await gwHistory(); let rows = w.ex.map((e) => { const l = H.byName.get(gwNorm(e.name)); return { name: e.name, sets: gwClone(l ? l.sets : e.sets) }; });
    if (lg[2]) for (const c of lg[2].split(/\s*(?:,|\band\b)\s*/i)) {
      const cl = c.trim(), pick = (q) => { const k = gwNorm(q), hit = rows.filter((x) => gwNorm(x.name) === k); const part = hit.length ? hit : rows.filter((x) => (' ' + gwNorm(x.name) + ' ').includes(' ' + k + ' ')); return part.length === 1 ? part[0] : null; };
      let m = /^(?:i\s+)?(?:skipped|skip|no|without|didn'?t do)\s+(.+)$/i.exec(cl);
      if (m) { const r = pick(m[1]); if (!r) return { reply: 'I could not tell which exercise "' + m[1] + '" is in ' + w.name + '. Nothing was logged. The exercises are: ' + rows.map((x) => x.name).join(', ') + '.' }; rows = rows.filter((x) => x !== r); continue; }
      m = /^(.+?)\s+(?:was|at|is|@)\s+(\d+(?:[.,]\d+)?)\s*(?:kgs?)?$/i.exec(cl);
      if (m) { const r = pick(m[1]); if (!r) return { reply: 'I could not tell which exercise "' + m[1] + '" is in ' + w.name + '. Nothing was logged. The exercises are: ' + rows.map((x) => x.name).join(', ') + '.' }; const v = gwR(gwNum(m[2])); r.sets.forEach((x) => { x.w = v; }); continue; }
      return { reply: 'I did not understand "' + cl + '", so I logged nothing. You can say "log ' + w.name.toLowerCase() + ' but bench was 62.5" or "but skip bench".' };
    }
    if (!rows.length) return { reply: 'That leaves nothing to log.' };
    return { text: rows.map((r) => gwSay(r.name, r.sets) + sfx).join('\n') };
  } catch (e) { console.error(NAME() + ' workouts in the assistant', e); return null; }
}

/* ---------- a Gym shortcut on Home: your saved workouts as one-tap Log buttons, and a link to the Gym tab ---------- */
function gwHomeSection(B) {
  if (typeof lpDomShown === 'function' && !lpDomShown('gym')) return null;
  const body = h('div', { class: 'hub-gw-home' }), chips = h('div', { class: 'hub-chips' });
  body.append(chips);
  (async () => {
    try {
      const ws = (await gwLoad()).filter((w) => w.ex.length);
      ws.slice(0, 6).forEach((w) => chips.append(h('button', { class: 'hub-btn pri', type: 'button', 'data-tip': 'Opens ' + w.name + ' with last time\'s numbers filled in. Change anything, then log', onclick: () => gwOpenLog(w.ex, w.name, '') }, ico('check'), 'Log ' + w.name)));
      if (!ws.length) body.prepend(h('div', { class: 'hub-muted hub-small', text: 'No saved workouts yet. Save one on the Gym tab and it shows up here.' }));
    } catch (e) { /* the Open Gym button still works */ }
  })();
  chips.append(h('button', { class: 'hub-btn', type: 'button', 'data-tip': 'Open the Gym tab on the Life page', onclick: () => B.go('life', { tab: 'gym' }) }, ico('target'), 'Open Gym'));
  return section({ hue: 'sage', icon: 'target', title: 'Gym', body });
}
/* Gym is not a Home suggestion: not in the Home registry by default. Call addGymHome() to bring it back. */
function addGymHome() {
  const at = HOME_REG.findIndex((r) => r.id === 'due');
  HOME_REG.splice(at < 0 ? HOME_REG.length : at + 1, 0, { id: 'gym', label: 'Gym', col: 'side', tip: 'Experimental. Log a saved workout in one tap, with last time\'s numbers filled in, or open the Gym tab.', build: (B) => gwHomeSection(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
}
