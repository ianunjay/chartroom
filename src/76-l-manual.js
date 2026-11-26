/* ---------- LM: adding, editing and removing Lists, Reminders, Where things are and Upkeep by hand (prefix lm, CSS v8l-) ----------
   The assistant already writes these. A hand-made item is the same thing: adds go through P.life.manual(), which uses the engine's own planners
   and writer (so the line is exactly what the assistant would have written) and returns an undo id. Edit, remove and reorder are guarded
   edits of one note with a whole-note Undo. Nothing new is stored: lists are notes of tick items, reminders are task lines in Reminders.md
   (text 🔁 repeat 📅 date [time:: HH:MM] ^id), where-things-are lines are "- date time · item · where ^id". */

// eslint-disable-next-line no-control-regex -- control characters are stripped on purpose
const lmClean = (s, n) => lpS(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\^[A-Za-z0-9-]+/g, '').replace(/\[([A-Za-z_][\w-]*)::/g, '[$1:').replace(/\s+/g, ' ').replace(/^[\s>#*\-+]+/, '').trim().slice(0, n || 200);
const lmCap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1); /* the assistant starts a reminder with a capital */
const lmTitle = (s) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase()); /* and names a stashed thing in Title Case */
const lmRO = () => { if (P.settings.readOnly) { toast('Read-only mode is on, so Chartroom is not changing your notes'); return true; } return false; };
const lmFile = (path) => P.store.fileAt(normalizePath(path)) || P.app.vault.getAbstractFileByPath(normalizePath(path));

/* One add through the engine. o = { domains, open: path }. Resolves to the engine result, or null when nothing was written. */
async function lmRun(intent, o) {
  o = o || {}; if (lmRO()) return null;
  const L = lpLife();
  if (!L || typeof L.manual !== 'function') { toast('The Life engine is not running, so nothing was written'); return null; }
  const r = await guardedSave('lm:' + JSON.stringify(intent), () => L.manual(intent, o.opts || {}));
  if (!r) return null;
  const note = (r.notes && r.notes[0]) || '';
  if (!r.applied || !r.applied.length) { toast((r.rejected && r.rejected[0]) || (r.failed && r.failed[0] && r.failed[0].error) || note || 'Nothing was written'); return null; }
  lpAfterWrite(o.domains || []);
  const ids = r.applied.map((a) => a.undoId).filter(Boolean).reverse(), path = o.open || r.applied[0].path;
  toast((o.say || r.applied[0].summary || 'Added') + (note ? '. ' + note : ''), async () => { for (const id of ids) { const u = await L.undo(id); if (u && u.ok === false && u.message) toast(u.message); } lpAfterWrite(o.domains || []); }, path ? { label: 'Open', run: () => openFilePath(path, null) } : null);
  return r;
}

/* A guarded one-note edit with Undo. fn(text) returns the new text, the same text (nothing to do) or null (the item is gone). */
async function lmEditNote(path, fn, say, domains) {
  if (lmRO()) return false;
  const f = lmFile(path); if (!f || !f.extension) { toast('That note is not there any more'); return false; }
  let before = null, after = null, gone = false;
  const ok = await guardedSave('lmedit:' + f.path, async () => {
    await P.app.vault.process(f, (t) => { const nx = fn(t); if (nx === null) { gone = true; return t; } if (nx === t) return t; before = t; after = nx; return nx; });
    return true;
  });
  if (ok === null || ok === undefined) return false;
  if (before === null) { toast(gone ? 'That item has changed in the note, so nothing was touched. Reopen the note to see it' : 'Nothing changed'); return false; }
  lpAfterWrite(domains || []);
  toast(say, async () => {
    let done = false;
    await P.app.vault.process(f, (t) => { if (t === after) { done = true; return before; } return t; });
    if (!done) toast('The note changed after that, so Undo left it alone');
    lpAfterWrite(domains || []);
  }, { label: 'Open', run: () => openFilePath(f.path, null) });
  return true;
}

/* ----- task lines ----- */
function lmFindTask(ls, hint, text) {
  const want = lpTaskKey(text), ok = (l) => lpIsTask(l) && lpTaskKey(l) === want;
  return hint >= 0 && hint < ls.length && ok(ls[hint]) ? hint : ls.findIndex(ok);
}
const lmTaskParts = (l) => /^(\s*[-*+]\s+\[[ xX]\]\s)(.*?)(\s+\^[\w-]+)?\s*$/.exec(l);
async function lmListRename(item, nt) {
  const t = lmClean(nt, 200); if (!t) { toast('An item needs some words'); return false; }
  if (t === item.text) return true;
  return lmEditNote(item.path, (x) => { const ls = x.split('\n'), i = lmFindTask(ls, item.line, item.text); if (i < 0) return null; const m = lmTaskParts(ls[i]); if (!m) return null; ls[i] = m[1] + t + (m[3] || ''); return ls.join('\n'); }, 'Changed to: ' + lpClip(t, 60), ['lists']);
}
function lmListRemove(item) {
  return lmEditNote(item.path, (x) => { const ls = x.split('\n'), i = lmFindTask(ls, item.line, item.text); if (i < 0) return null; ls.splice(i, 1); return ls.join('\n'); }, 'Removed: ' + lpClip(item.text, 60), ['lists']);
}
/* dir -1 moves up, +1 moves down, past the nearest item with the same ticked state */
function lmListMove(item, dir) {
  return lmEditNote(item.path, (x) => {
    const ls = x.split('\n'), i = lmFindTask(ls, item.line, item.text); if (i < 0) return null;
    let j = i + dir; while (j >= 0 && j < ls.length && !(lpIsTask(ls[j]) && /\[[xX]\]/.test(ls[j]) === /\[[xX]\]/.test(ls[i]))) { if (!lpIsTask(ls[j]) && ls[j].trim() && /^#{1,6}\s/.test(ls[j])) return x; j += dir; }
    if (j < 0 || j >= ls.length) return x;
    const t = ls[i]; ls[i] = ls[j]; ls[j] = t; return ls.join('\n');
  }, 'Moved ' + (dir < 0 ? 'up' : 'down') + ': ' + lpClip(item.text, 50), ['lists']);
}
async function lmAddItem(list, text) {
  const raw = lmClean(text, 200); if (!raw) return false;
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(raw), it = m && m[1] ? { text: m[1].trim(), detail: m[2].trim() } : { text: raw };
  const r = await lmRun({ t: 'listadd', list: list.name, items: [it], src: [raw] }, { domains: ['lists'], open: list.path, say: 'Added to ' + lpClip(list.name, 40) + ': ' + lpClip(raw, 50) });
  return !!r;
}
async function lmNewList(name, first) {
  const L = lpLife(); if (lmRO()) return null;
  if (!L || typeof L.manualNewList !== 'function') { toast('The Life engine is not running, so nothing was written'); return null; }
  const nm = lmClean(name, 80); if (!nm) { toast('Give the list a name'); return null; }
  const r = await L.manualNewList(nm);
  if (!r || !r.ok) { toast((r && r.message) || 'Could not make that list'); return r && r.exists ? { exists: true, name: r.name } : null; }
  lpAfterWrite(['lists']);
  toast('New list: ' + r.name, async () => { await L.undo(r.undoId); lpAfterWrite(['lists']); }, { label: 'Open', run: () => openFilePath(r.path, null) });
  if (first && lmClean(first)) await lmAddItem({ name: r.name, path: r.path }, first);
  return r;
}
/* Archiving a list hides it from the Lists tab on this device. The note stays where it is, untouched. */
const lmArchived = () => { const U = lpU(); U.arch = Array.isArray(U.arch) ? U.arch : []; return U.arch; };
function lmArchive(name, on) { const a = lmArchived(), k = lpNorm(name), i = a.indexOf(k); if (on && i < 0) a.push(k); if (!on && i >= 0) a.splice(i, 1); P.saveUi(); lpBump(); P.refresh(); }

/* ----- reminders ----- */
const LM_REPEATS = [['', 'Does not repeat'], ['every day', 'Every day'], ['every weekday', 'Every weekday'], ['every week', 'Every week'], ['every month', 'Every month'], ['every year', 'Every year']];
const lmLinkTitle = (s) => lmClean(s, 100).replace(/[[\]|#^]/g, '');
function lmRemLine(l, f) { /* rebuild one reminder line; the id and any done date stay */
  const m = lmTaskParts(l); if (!m) return l;
  const doneM = /\s*✅\s*\d{4}-\d{2}-\d{2}/.exec(m[2]), body = f.text + (f.repeat ? ' 🔁 ' + f.repeat : '') + (f.date ? ' 📅 ' + f.date : '') + (f.time ? ' [time:: ' + f.time + ']' : '') + (doneM ? doneM[0] : '');
  return m[1] + body + (m[3] || '');
}
async function lmAddReminder(f) {
  const text = lmCap1(lmClean(f.text, 300)) + (f.link ? ' [[' + lmLinkTitle(f.link) + ']]' : ''), date = okDate(f.date) || undefined, time = lpTime(f.time) || undefined;
  if (!lmClean(f.text)) { toast('A reminder needs some words'); return false; }
  if (time && !date) { /* the engine reads a time with no day as the next time that clock shows */ }
  const r = await lmRun({ t: 'reminder', what: text, date, time, repeat: f.repeat || undefined, src: [text] }, { domains: ['reminders'] });
  return !!r;
}
function lmEditReminder(r, f) {
  const text = lmCap1(lmClean(f.text, 300)) + (f.link ? ' [[' + lmLinkTitle(f.link) + ']]' : ''); if (!lmClean(f.text)) { toast('A reminder needs some words'); return Promise.resolve(false); }
  return lmEditNote(r.path, (x) => { const ls = x.split('\n'), i = lmFindTask(ls, r.line, r.text); if (i < 0) return null; ls[i] = lmRemLine(ls[i], { text, date: okDate(f.date) || '', time: lpTime(f.time), repeat: f.repeat || '' }); return ls.join('\n'); }, 'Reminder changed: ' + lpClip(text, 50), ['reminders']);
}
function lmRemoveReminder(r) {
  return lmEditNote(r.path, (x) => { const ls = x.split('\n'), i = lmFindTask(ls, r.line, r.text); if (i < 0) return null; ls.splice(i, 1); return ls.join('\n'); }, 'Reminder removed: ' + lpClip(r.text, 50), ['reminders']);
}
const lmNoteNames = () => { try { return P.store.notes().map((n) => n.name).filter(Boolean).slice(0, 4000); } catch (e) { return []; } };
function lmDatalist() { const id = 'v8l-notes'; let d = activeDocument.getElementById(id); if (d) return d; d = h('datalist', { id }); lmNoteNames().slice(0, 1500).forEach((n) => d.append(h('option', { value: n }))); document.body.append(d); return d; }
/* The reminder form, used for a new reminder and for editing one. f = { text, date, time, repeat, link }. */
function lmRemForm(f, o) {
  o = o || {}; lmDatalist(); const td = todayKey();
  const text = h('input', { type: 'text', class: 'hub-askin v8l-in', placeholder: o.edit ? 'What to remember' : 'Remind me to…  (press Enter)', 'aria-label': 'Reminder text', maxlength: '300' }); text.value = f.text || ''; if (f.text) text.setAttribute('value', f.text);
  const date = h('input', { type: 'date', class: 'hub-askin hub-datein v8l-date', 'aria-label': 'Day', min: o.edit ? null : td }); date.value = f.date || ''; if (f.date) date.setAttribute('value', f.date);
  const time = h('input', { type: 'time', class: 'hub-askin v8l-time', 'aria-label': 'Time' }); time.value = f.time || '';
  const rep = h('select', { class: 'hub-askin v8l-rep', 'aria-label': 'Repeat' }, LM_REPEATS.map(([v, l]) => h('option', { value: v, text: l }))); rep.value = LM_REPEATS.some((x) => x[0] === f.repeat) ? f.repeat : '';
  const link = h('input', { type: 'text', class: 'hub-askin v8l-in', list: 'v8l-notes', placeholder: 'Link a note (optional)', 'aria-label': 'Link a note', maxlength: '120' }); link.value = f.link || '';
  const quick = h('span', { class: 'hub-chips v8l-quick' }, [['Today', 0], ['Tomorrow', 1], ['In a week', 7]].map(([l, n]) => h('button', { type: 'button', class: 'hub-chip v8l-qc', text: l, onclick: () => { date.value = addDays(td, n); } })));
  const go = async () => { const v = { text: text.value, date: date.value, time: time.value, repeat: rep.value, link: link.value }; if (o.onSave) { const ok = await o.onSave(v); if (ok && !o.edit) { text.value = ''; link.value = ''; date.value = ''; time.value = ''; rep.value = ''; text.focus(); } } };
  text.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } else if (e.key === 'Escape' && o.onCancel) o.onCancel(); });
  const form = h('div', { class: 'v8l-form v8l-remform' }, h('div', { class: 'v8l-row' }, text, h('button', { type: 'button', class: 'hub-btn pri', text: o.edit ? 'Save' : 'Add', onclick: go }), o.onCancel ? h('button', { type: 'button', class: 'hub-btn flat', text: 'Cancel', onclick: o.onCancel }) : null),
    h('div', { class: 'v8l-row v8l-more' }, date, time, rep, o.edit ? null : quick), h('div', { class: 'v8l-row v8l-more' }, link),
    o.onDelete ? h('div', { class: 'v8l-row' }, h('button', { type: 'button', class: 'hub-btn flat v8l-del', text: 'Remove this reminder', onclick: o.onDelete })) : null);
  form.focusFirst = () => { try { text.focus(); } catch (e) { /* no focus */ } };
  return form;
}
/* the reminder as it is in the note, split back into the form's fields */
function lmRemFields(r) {
  const raw = lpS(r.raw || r.text).replace(/\s+\^l-[a-z0-9]+\s*$/i, ''), lk = /\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*$/.exec(raw);
  return { text: lk ? raw.slice(0, lk.index).trim() : raw, link: lk ? lk[1] : '', date: r.due || '', time: r.time || '', repeat: lpS(r.repeat).trim() };
}

/* ----- where things are ----- */
const lmStashPath = () => { const hit = P.store.findNote('Where things are'); return hit ? hit.path : normalizePath('Where things are.md'); };
const LM_STASH = /^(- \d{4}-\d{2}-\d{2}(?: \d{1,2}:\d{2})?)( · )(.*?)( · )(.*?)((?:\s*\[[A-Za-z_][\w-]*::[^\]]*\])*)(\s+\^l-[a-z0-9]+)?\s*$/;
function lmStashFind(ls, e) {
  if (e.id) { const i = ls.findIndex((l) => /^- /.test(l) && l.trimEnd().endsWith('^' + e.id)); if (i >= 0) return i; }
  return ls.findIndex((l) => { const m = LM_STASH.exec(l); return m && lpPlain(m[3]) === lpPlain(e.label) && lpPlain(m[5]) === lpPlain(e.text) && (!e.date || m[1].indexOf(e.date) === 2); });
}
async function lmAddStash(f) {
  const item = lmTitle(lmClean(f.item, 80)), where = lmClean(f.where, 200) + (lmClean(f.note, 150) ? ' (' + lmClean(f.note, 150) + ')' : '');
  if (!item || !lmClean(f.where)) { toast('Say what it is and where it is'); return false; }
  const r = await lmRun({ t: 'stashsave', item, where, date: todayKey(), time: new Date().toTimeString().slice(0, 5), src: [item + ' ' + where] }, { domains: ['stash'], open: lmStashPath(), say: item + ': ' + where });
  return !!r;
}
function lmEditStash(e, f) {
  const item = lmClean(f.item, 80), where = lmClean(f.where, 200) + (lmClean(f.note, 150) ? ' (' + lmClean(f.note, 150) + ')' : '');
  if (!item || !lmClean(f.where)) { toast('Say what it is and where it is'); return Promise.resolve(false); }
  return lmEditNote(e.path || lmStashPath(), (x) => {
    const ls = x.split('\n'), i = lmStashFind(ls, e); if (i < 0) return null; const m = LM_STASH.exec(ls[i]); if (!m) return null;
    ls[i] = m[1] + m[2] + (lpPlain(m[3]).toLowerCase() === item.toLowerCase() ? m[3] : item) + m[4] + where + m[6] + (m[7] || ''); return ls.join('\n');
  }, 'Changed: ' + item, ['stash']);
}
function lmRemoveStash(e) {
  return lmEditNote(e.path || lmStashPath(), (x) => { const ls = x.split('\n'), i = lmStashFind(ls, e); if (i < 0) return null; ls.splice(i, 1); return ls.join('\n'); }, 'Removed: ' + lpClip(e.label, 50), ['stash']);
}
function lmStashForm(f, o) {
  o = o || {};
  const item = h('input', { type: 'text', class: 'hub-askin v8l-in', placeholder: 'What (passport)', 'aria-label': 'What it is', maxlength: '80' }); item.value = f.item || ''; if (f.item) item.setAttribute('value', f.item);
  const where = h('input', { type: 'text', class: 'hub-askin v8l-in', placeholder: 'Where (blue drawer, bedroom)  Enter', 'aria-label': 'Where it is', maxlength: '200' }); where.value = f.where || ''; if (f.where) where.setAttribute('value', f.where);
  const note = h('input', { type: 'text', class: 'hub-askin v8l-in', placeholder: 'Note (optional)', 'aria-label': 'Note', maxlength: '150' }); note.value = f.note || '';
  const go = async () => { const v = { item: item.value, where: where.value, note: note.value }; const ok = await o.onSave(v); if (ok && !o.edit) { item.value = ''; where.value = ''; note.value = ''; item.focus(); } };
  [item, where, note].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } else if (e.key === 'Escape' && o.onCancel) o.onCancel(); }));
  const form = h('div', { class: 'v8l-form v8l-stashform' }, h('div', { class: 'v8l-row' }, item, where, note, h('button', { type: 'button', class: 'hub-btn pri', text: o.edit ? 'Save' : 'Add', onclick: go }), o.onCancel ? h('button', { type: 'button', class: 'hub-btn flat', text: 'Cancel', onclick: o.onCancel }) : null),
    o.onDelete ? h('div', { class: 'v8l-row' }, h('button', { type: 'button', class: 'hub-btn flat v8l-del', text: 'Remove this one', onclick: o.onDelete })) : null);
  form.focusFirst = () => { try { item.focus(); } catch (e) { /* no focus */ } };
  return form;
}
/* an entry from the stash page, split back into the form's fields: "in the blue drawer (expires 2029)" -> where and note */
function lmStashFields(e) { const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(lpS(e.text)); return { item: e.label, where: m ? m[1] : lpS(e.text), note: m ? m[2] : '' }; }

/* ----- upkeep: one inline line, "Haircut" + every N days (+ last done). The line goes in Chartroom Hub/Habits.md like any routine. ----- */
async function lmAddUpkeep(name, days, last) {
  const n = Math.round(Number(days)); if (!lmClean(name)) { toast('Give it a name'); return false; }
  if (!(n >= 1 && n <= 3650)) { toast('Type a number of days between 1 and 3650'); return false; }
  if (!A1.ready) await a1Reload();
  return a1AddHabit(lmClean(name, 80), { every: n, kindSet: n < 14 ? 'upkeep' : '' }, okDate(last) && okDate(last) <= todayKey() ? okDate(last) : '');
}
/* "haircut every 45 days" typed in one go */
function lmParseUpkeep(s) {
  const m = /^(.*?)\s*(?:,|-|:)?\s*(?:every|each)\s+(\d+)\s*(day|days|d|week|weeks|w|month|months|m|year|years|y)?\s*$/i.exec(lpS(s).trim());
  if (!m || !m[1]) return null;
  const u = lpS(m[3]).toLowerCase().charAt(0), mult = u === 'w' ? 7 : u === 'm' ? 30 : u === 'y' ? 365 : 1;
  return { name: m[1].trim(), days: Number(m[2]) * mult };
}
function lmUpkeepForm(o) {
  o = o || {};
  const name = h('input', { type: 'text', class: 'hub-askin v8l-in', placeholder: 'Haircut every 45 days   (or type a name, then days)', 'aria-label': 'Upkeep task', maxlength: '80' });
  const days = h('input', { type: 'number', min: '1', max: '3650', class: 'hub-askin v8l-days', placeholder: 'Days', 'aria-label': 'Every how many days' });
  const last = h('input', { type: 'date', class: 'hub-askin hub-datein v8l-date', 'aria-label': 'Last done (optional)', max: todayKey(), 'data-tip': 'Last done (optional). Leave empty if you have not done it yet' });
  const go = async () => {
    let nm = name.value, d = days.value; const p = lmParseUpkeep(nm); if (p && !d) { nm = p.name; d = String(p.days); }
    const ok = await lmAddUpkeep(nm, d, last.value); if (ok) { name.value = ''; days.value = ''; last.value = ''; if (o.onDone) o.onDone(); name.focus(); }
  };
  [name, days].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }));
  const form = h('div', { class: 'v8l-form v8l-upform' }, h('div', { class: 'v8l-row' }, name, days, last, h('button', { type: 'button', class: 'hub-btn pri', text: 'Add', onclick: go })));
  form.focusFirst = () => { try { name.focus(); } catch (e) { /* no focus */ } };
  return form;
}

/* ================= the pieces the four tabs draw ================= */
const lmStop = (fn) => (e) => { try { e.stopPropagation(); } catch (x) { /* ignore */ } fn(e); };
const lmIB = (label, tip, content, fn, o) => h('button', { type: 'button', class: 'v8l-ib' + (o && o.cls ? ' ' + o.cls : ''), 'aria-label': label, 'data-tip': tip, disabled: o && o.off ? true : null, onclick: lmStop(fn) }, content);

/* Reminders: a card with the add form, and an edit button on each row */
function lmRemAddCard() {
  const form = lmRemForm({}, { onSave: (v) => lmAddReminder(v) });
  return h('div', { class: 'v8l-addcard' }, lpCard({ hue: 'sky', icon: 'plus', title: 'Add a reminder', note: 'Type it and press Enter. Add a day, a time, a repeat or a note link if you want one. It is a task line in your Reminders note, the same as one made in the assistant.' }, form));
}
function lmRemEditBtn(row, r) {
  return h('button', { type: 'button', class: 'hub-btn flat sm v8l-edit', 'aria-label': 'Edit: ' + r.text, 'data-tip': 'Edit this reminder', onclick: () => {
    const wrap = h('div', { class: 'v8l-editwrap' });
    const form = lmRemForm(lmRemFields(r), { edit: true, onSave: (v) => lmEditReminder(r, v), onCancel: () => wrap.replaceWith(row), onDelete: () => lmRemoveReminder(r) });
    wrap.append(form); row.replaceWith(wrap); if (typeof applyTips === 'function') applyTips(wrap); form.focusFirst();
  } }, ico('pen'), h('span', { class: 'v8l-lbl', text: 'Edit' }));
}

/* Lists: new list chip, per-row move / edit / remove, archive */
function lmNewListChip() {
  const b = h('button', { type: 'button', class: 'hub-chip v8l-newlist', 'data-hue': 'sky', 'aria-label': 'Make a new list', 'data-tip': 'Make a new list: a note of tick items', onclick: () => lmNewListPop(b) }, '+ New list');
  return b;
}
function lmNewListPop(btn) {
  pop(btn, (p) => {
    const name = h('input', { type: 'text', class: 'hub-askin', placeholder: 'List name (Groceries, Packing…)', 'aria-label': 'List name', maxlength: '80' }), first = h('input', { type: 'text', class: 'hub-askin', placeholder: 'First item (optional)', 'aria-label': 'First item', maxlength: '200' });
    const go = async () => { const nm = name.value; if (!lmClean(nm)) { toast('Give the list a name'); return; } closePop(); const r = await lmNewList(nm, first.value); if (r && r.name) { lpU().pick.list = lpNorm(r.name); P.saveUi(); } else if (r && r.exists) { lpU().pick.list = lpNorm(r.name); P.saveUi(); } };
    [name, first].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
    p.append(h('div', { class: 'hub-pophd', text: 'New list' }), h('label', { class: 'hub-fld2' }, h('span', { text: 'Name' }), name), h('label', { class: 'hub-fld2' }, h('span', { text: 'First item' }), first), h('button', { class: 'hub-btn pri', text: 'Make the list', onclick: go }));
  });
}
function lmListsBar() { return h('div', { class: 'hub-lp-lchips v8l-listbar' }, lmNewListChip()); }
function lmArchivedBox(all) {
  const a = lmArchived(), have = (all || []).filter((l) => a.indexOf(lpNorm(l.name)) >= 0); if (!have.length) return null;
  return h('details', { class: 'hub-lp-donebox v8l-arch' }, h('summary', { text: 'Archived lists (' + have.length + ')' }), h('div', { class: 'v8l-archrows' }, have.map((l) => h('div', { class: 'v8l-archrow' }, h('span', { class: 'hub-lp-lt', text: l.name + (l.open ? ' · ' + l.open + ' open' : '') }), h('button', { type: 'button', class: 'hub-btn flat sm', text: 'Bring back', onclick: () => lmArchive(l.name, false) })))));
}
function lmListRow(row, it, i, n) {
  const acts = h('span', { class: 'v8l-acts' });
  if (!it.done) {
    acts.append(lmIB('Move up: ' + it.text, 'Move up', '↑', () => lmListMove(it, -1), { off: i === 0 }), lmIB('Move down: ' + it.text, 'Move down', '↓', () => lmListMove(it, 1), { off: i >= n - 1 }),
      lmIB('Edit: ' + it.text, 'Edit this item', ico('pen'), () => lmListEdit(row, it)));
  }
  acts.append(lmIB('Remove: ' + it.text, 'Remove this item from the list', '×', () => lmListRemove(it), { cls: 'v8l-x' }));
  row.append(acts); return row;
}
function lmListEdit(row, it) {
  const span = row.querySelector('.hub-lp-lt'); if (!span || row.querySelector('.v8l-inedit')) return;
  const inp = h('input', { type: 'text', class: 'hub-askin v8l-inedit', 'aria-label': 'Edit item', maxlength: '200' }); inp.value = it.text;
  let done = false; const back = () => { if (!done) { done = true; inp.replaceWith(span); } };
  const save = async () => { if (done) return; done = true; const ok = await lmListRename(it, inp.value); if (!ok) { done = false; back(); } };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') back(); });
  span.replaceWith(inp); inp.focus(); try { inp.select(); } catch (e) { /* no select */ }
}

/* Where things are: the add form, and edit / remove on each row */
function lmStashAddCard() {
  const form = lmStashForm({}, { onSave: (v) => lmAddStash(v) });
  return h('div', { class: 'v8l-addcard' }, lpCard({ hue: 'teal', icon: 'plus', title: 'Remember where something is', note: 'What it is, where it is, and a note if you like. Press Enter. It is saved as one line in your Where things are note.' }, form));
}
function lmStashActs(e) {
  const acts = h('span', { class: 'v8l-acts hub-lp-ev' });
  acts.append(lmIB('Edit: ' + e.label, 'Edit this one', ico('pen'), () => {
    const row = acts.closest('.hub-lp-er'); if (!row) return;
    const wrap = h('div', { class: 'v8l-editwrap' }), form = lmStashForm(lmStashFields(e), { edit: true, onSave: (v) => lmEditStash(e, v), onCancel: () => wrap.replaceWith(row), onDelete: () => lmRemoveStash(e) });
    wrap.append(form); row.replaceWith(wrap); if (typeof applyTips === 'function') applyTips(wrap); form.focusFirst();
  }), lmIB('Remove: ' + e.label, 'Remove this line from the note', '×', () => lmRemoveStash(e), { cls: 'v8l-x' }));
  return acts;
}

/* Upkeep: one inline add line above the cards */
function lmUpkeepCard() {
  return h('div', { class: 'v8l-addcard' }, lpCard({ hue: 'butter', icon: 'plus', title: 'Add upkeep', note: 'A task that comes round again. Type "haircut every 45 days", or a name and a number of days. Add the day it was last done if you know it. Done and Snooze are on each card below.' }, lmUpkeepForm()));
}
