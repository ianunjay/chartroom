/* ---------- assistant: agentic edits as reviewable change cards (prefix c1) ----------
   New operations: props (several properties on one note), edit (replace one passage), append (add at the end).
   Each is one card with a before/after diff and its own Apply / Reject. Apply goes through guardWrite and returns an Undo that
   leaves your newer edits alone. Tags and the automatic properties are never written. */
/* A value from a model or a note may arrive as [[Name]] or [[Name|alias]]: keep the plain name so it is never wrapped twice. */
const c1Unlink = (v) => String(v == null ? '' : v).replace(/\[\[([^\]|]*)(?:\|[^\]]*)?\]\]/g, '$1').replace(/^\[+|\]+$/g, '').trim();
const c1Same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const c1Canon = (list, v) => { const k = c1Low(v).replace(/s$/, ''); return list.find((x) => c1Low(x).replace(/s$/, '') === k) || null; };
/* Cleans one proposed property set against the rulebook and the dictionary. Returns { set, warns, fresh } where fresh lists brand-new topics. */
function c1Clean(n, set) {
  const warns = [], out = {}, fresh = [], D = c1Dict(), book = C1_BOOK, cats = c1CatNames(), tmap = c1TypeMap();
  const allTopics = new Map(); P.store.notes().forEach((x) => x.tp.forEach((t) => c1Inc(allTopics, t)));
  const topicNames = Array.from(allTopics.keys());
  Object.keys(set || {}).forEach((pk0) => {
    const pk = String(pk0).trim(), lk = pk.toLowerCase(); let vs = toList(set[pk0]).map(c1Unlink).filter(Boolean);
    if (c1Prot(pk)) { warns.push('Ignored "' + pk + '": Chartroom never changes it.'); return; }
    if (lk === 'categories' || lk === 'category') {
      const c = vs.map((v) => c1Canon(cats, v)).filter(Boolean)[0];
      if (!c) { warns.push('Ignored category "' + vs.join(', ') + '": not one of your ' + cats.length + ' categories.'); return; }
      out.categories = [c]; return;
    }
    if (lk === 'type') {
      const keep = [];
      vs.forEach((v) => { const t = tmap[c1Low(v)] || tmap[c1Low(v).replace(/s$/, '') + 's'] || Object.values(tmap).find((x) => c1Low(x.name).replace(/s$/, '') === c1Low(v).replace(/s$/, '')); if (!t) warns.push('Ignored type "' + v + '": not in your type list.'); else if (keep.indexOf(t.name) < 0) keep.push(t.name); });
      if (keep.length || !vs.length) out.type = keep; /* every value was refused: leave the note's type as it is instead of clearing it */
      return;
    }
    if (lk === 'topics' || lk === 'topic') {
      const keep = [];
      vs.forEach((v) => {
        if (c1Canon(cats, v) || tmap[c1Low(v)]) { warns.push('Dropped topic "' + v + '": it is a category or type, and a value lives in one property only.'); return; }
        const ex = c1Canon(topicNames, v), name = ex || v.trim();
        if (keep.indexOf(name) < 0) { keep.push(name); if (!ex && fresh.indexOf(name) < 0) fresh.push(name); }
      });
      if (keep.length || !vs.length) out.topics = keep; /* every value was refused: do not clear the topics */
      return;
    }
    const rec = D.byKey.get(lk);
    if (!rec) { warns.push('Ignored "' + pk + '": you do not use that property anywhere yet.'); return; }
    out[rec.key] = vs; return;
  });
  /* a value in categories or type must not also be a topic, and the category must not repeat in type */
  const finalCat = out.categories ? out.categories[0] : n.c[0], finalTypes = out.type || n.ty;
  if (out.topics) out.topics = out.topics.filter((t) => { const bad = c1Low(t) === c1Low(finalCat) || finalTypes.some((x) => c1Low(x) === c1Low(t)); if (bad) warns.push('Dropped topic "' + t + '": already used as a category or type.'); return !bad; });
  if (out.type && finalCat && book) {
    const allowed = (book.types[finalCat] || []).map((t) => t.name), mis = out.type.filter((t) => allowed.length && allowed.indexOf(t) < 0);
    mis.forEach((t) => warns.push('"' + t + '" is not usually a type of ' + finalCat + ' (allowed: ' + allowed.join(', ') + ').'));
  }
  return { set: out, warns, fresh };
}
function c1Cur(n, pk) { const fm = c1Fm(n.file); return toList(fm[pk]).map(c1Unlink).filter(Boolean); }
function c1ParseChange(c) {
  if (c.op === 'props') {
    const n = P.store.findNote(c.note); if (!n || !c.set || typeof c.set !== 'object') return null;
    const r = c1Clean(n, c.set), before = {}; const set = {};
    Object.keys(r.set).forEach((k) => { const cur = c1Cur(n, k); before[k] = cur; if (!c1Same(cur.map(c1Low).sort(), r.set[k].map(c1Low).sort())) set[k] = r.set[k]; });
    if (!Object.keys(set).length) return null;
    return { op: 'props', n, set, before, why: c.why ? String(c.why).slice(0, 200) : '', warns: r.warns, fresh: r.fresh.filter((t) => set.topics && set.topics.indexOf(t) >= 0), state: 'pending' };
  }
  const n = P.store.findNote(c.note); if (!n) return null;
  if (c.op === 'edit' && c.find && typeof c.replace === 'string') return { op: 'edit', n, find: String(c.find), replace: String(c.replace), why: c.why ? String(c.why).slice(0, 200) : '', state: 'pending' };
  if (c.op === 'append' && c.text) return { op: 'append', n, text: String(c.text).slice(0, 6000), state: 'pending' };
  return null;
}
/* Reads the note for edit and append cards so the diff can show real surrounding lines and refuse a passage that is not there exactly once. */
async function c1Prepare(changes) {
  for (const c of changes) {
    if (c.op !== 'edit' && c.op !== 'append') continue;
    try {
      const d = await P.app.vault.cachedRead(c.n.file), fmEnd = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(d), start = fmEnd ? fmEnd[0].length : 0;
      if (c.op === 'append') { c.tail = d.split('\n').slice(-2).join('\n'); continue; }
      const i = d.indexOf(c.find), j = i < 0 ? -1 : d.indexOf(c.find, i + 1);
      if (i < 0) { c.bad = 'That passage is not in the note any more, or was not copied exactly.'; continue; }
      if (j >= 0) { c.bad = 'That passage appears more than once, so the right place is unclear.'; continue; }
      if (i < start) { c.bad = 'That passage is in the properties. Properties are changed through property cards.'; continue; }
      const ls = d.split('\n'); let off = 0, a = 0, b = 0, offA = 0;
      ls.forEach((l, k) => { const e = off + l.length + 1; if (off <= i && i < e) { a = k; offA = off; } if (off < i + c.find.length && i + c.find.length <= e) b = k; off = e; });
      c.ctxBefore = ls.slice(Math.max(0, a - 1), a).join('\n'); c.ctxAfter = ls.slice(b + 1, b + 2).join('\n');
      const seg = ls.slice(a, b + 1).join('\n'), at = i - offA;
      c.oldText = seg; c.newText = seg.slice(0, at) + c.replace + seg.slice(at + c.find.length);
    } catch (e) { c.bad = 'Could not read the note.'; }
  }
}
/* Diff rows: [kind, text] with kind d (removed), a (added), c (context). */
function c1Lines(c) {
  if (c.op === 'props') {
    const rows = [];
    Object.keys(c.set).forEach((k) => { rows.push(['d', '- ' + k + ': ' + (c.before[k].length ? c.before[k].map((v) => '[[' + v + ']]').join(', ').replace(/\[\[(.*?)\]\]/g, (m, x) => (k === 'categories' || k === 'type' || k === 'topics' ? m : x)) : '(empty)')]); rows.push(['a', '+ ' + k + ': ' + c.set[k].map((v) => (k === 'categories' || k === 'type' || k === 'topics' ? '[[' + v + ']]' : v)).join(', ')]); });
    return rows;
  }
  if (c.op === 'append') return (c.tail ? c.tail.split('\n').map((l) => ['c', '  ' + l]) : []).concat(c.text.split('\n').slice(0, 14).map((l) => ['a', '+ ' + l]));
  const rows = [];
  if (c.ctxBefore) rows.push(['c', '  ' + c.ctxBefore]);
  (c.oldText || c.find).split('\n').forEach((l) => rows.push(['d', '- ' + l])); (c.newText != null ? c.newText : c.replace).split('\n').forEach((l) => rows.push(['a', '+ ' + l]));
  if (c.ctxAfter) rows.push(['c', '  ' + c.ctxAfter]);
  return rows;
}
const c1Style = (rec, v) => (rec && rec.style === 'link' ? '[[' + c1Unlink(v) + ']]' : rec && rec.style === 'number' && !isNaN(Number(v)) ? Number(v) : rec && rec.style === 'checkbox' ? /^(true|yes|1)$/i.test(String(v)) : v);
/* Writes the properties of one note in one processFrontMatter call. Returns an Undo that restores only what is still exactly as written. */
async function c1WriteProps(n, set) {
  guardWrite(n);
  const D = c1Dict(), prev = {}, wrote = {};
  await P.app.fileManager.processFrontMatter(n.file, (fm) => {
    Object.keys(set).forEach((k) => {
      if (c1Prot(k)) return;
      prev[k] = fm[k] === undefined ? undefined : JSON.parse(JSON.stringify(fm[k]));
      const rec = D.byKey.get(k.toLowerCase()), special = k === 'categories' || k === 'type' || k === 'topics', vs = set[k];
      if (!vs.length) delete fm[k];
      else if (special) fm[k] = vs.map((v) => '[[' + c1Unlink(v) + ']]');
      else { const arr = vs.map((v) => c1Style(rec, v)); fm[k] = (rec && rec.list) || arr.length > 1 ? arr : arr[0]; }
      wrote[k] = JSON.stringify(fm[k]);
    });
  });
  const old = { c: n.c.slice(), pc: n.pc, ty: n.ty.slice(), tp: n.tp.slice() };
  if (set.categories) { n.c = set.categories.concat(n.c.filter((x) => set.categories.indexOf(x) < 0)); n.pc = set.categories[0]; }
  if (set.type) n.ty = set.type.slice(); if (set.topics) n.tp = set.topics.slice();
  P.store.invalidate();
  return async () => {
    if (undoBlocked(n)) return;
    const skipped = [];
    await P.app.fileManager.processFrontMatter(n.file, (fm) => { Object.keys(prev).forEach((k) => { if (JSON.stringify(fm[k]) !== wrote[k]) { skipped.push(k); return; } if (prev[k] === undefined) delete fm[k]; else fm[k] = prev[k]; }); });
    if (skipped.length) toast('Not fully undone: ' + skipped.join(', ') + ' changed since, and Chartroom leaves your newer edit alone.'); else Object.assign(n, old);
    P.store.invalidate();
  };
}
async function c1Apply(c) {
  if (c.op === 'props') return await c1WriteProps(c.n, c.set);
  guardWrite(c.n);
  if (c.op === 'append') {
    const chunk = '\n' + c.text.replace(/\s+$/, '') + '\n';
    await P.app.vault.process(c.n.file, (d) => d.replace(/\s*$/, '') + chunk);
    return async () => { if (undoBlocked(c.n)) return; let skipped = false; await P.app.vault.process(c.n.file, (d) => { if (d.slice(-chunk.length) === chunk) return d.slice(0, d.length - chunk.length) + '\n'; skipped = true; return d; }); if (skipped) toast('Not undone: "' + c.n.t + '" was changed since, and Chartroom leaves your newer edit alone.'); };
  }
  let bad = '';
  await P.app.vault.process(c.n.file, (d) => {
    const fmEnd = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(d), start = fmEnd ? fmEnd[0].length : 0, i = d.indexOf(c.find);
    if (i < 0 || d.indexOf(c.find, i + 1) >= 0 || i < start) { bad = 'The passage changed or is no longer unique, so nothing was written.'; return d; }
    return d.slice(0, i) + c.replace + d.slice(i + c.find.length);
  });
  if (bad) throw new Error(bad);
  return async () => {
    if (undoBlocked(c.n)) return; let skipped = false;
    await P.app.vault.process(c.n.file, (d) => { const i = d.indexOf(c.replace); if (!c.replace || i < 0 || d.indexOf(c.replace, i + 1) >= 0) { skipped = true; return d; } return d.slice(0, i) + c.find + d.slice(i + c.replace.length); });
    if (skipped) toast('Not undone: "' + c.n.t + '" was changed since, and Chartroom leaves your newer edit alone.');
  };
}
