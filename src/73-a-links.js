/* ---------- the wiki link assistant (prefix a8) ----------
   For the current note it suggests [[links]] for named people, places, organisations, projects and substantial recurring topics.
   Matching is local (nothing is sent to a model). Rules the user set: exact spelling, each name once (its first mention), no generic nouns,
   emotions, time words or the user's own name, only text that is in the note, uncertain names are flagged and start unticked, and a
   note with nothing to suggest says so. Never inside existing links, code, comments, urls or properties. Never double brackets.
   Writes go through vault.process on that one note, only after Apply, and Undo refuses when the note changed since. */
const A8_GENERIC = new Set(('i me my mine myself we us our you your he she it they them their this that these those the a an and or but so if then ' +
  'thing things stuff something anything everything nothing someone anyone everyone people person man woman men women friend friends family kid kids day days week weeks month months year years time times ' +
  'today tomorrow yesterday tonight morning afternoon evening night noon midnight weekend weekday daily weekly monthly yearly now later soon ago ' +
  'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december ' +
  'work job life home house room office school class idea ideas note notes list lists task tasks goal goals plan plans project projects meeting meetings call calls email emails message messages ' +
  'happy sad angry anger anxious anxiety stress stressed tired energy motivation motivated mood feeling feelings fear love hate joy excited bored lonely guilt shame pride calm focus ' +
  'good bad great nice fine okay ok best better worse new old big small first last next one two three money food water sleep health exercise gym yes no not ' +
  'journal journaling reflection thoughts thought gratitude habits habit routine routines review reviews inbox').split(/\s+/));
/* Single words that are also names people have: a match on one of these starts unticked. */
const A8_AMBIG_WORDS = new Set('will may mark rose grant hope faith joy art bill dawn june april august sunny summer winter autumn crystal amber ruby pearl jasper sky river lake park hill field bank wood stone king queen prince page'.split(' '));
const A8_KIND_ORDER = ['People', 'Places', 'Organizations', 'Topics', 'Projects'];
const a8WordCh = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
const a8Low = (s) => String(s == null ? '' : s).toLowerCase();
/* Ranges of the note text that must never be changed: properties, code, existing links, urls, comments, tags, math. */
function a8Protected(text) {
  const r = []; let m;
  const fm = /^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(text); if (fm) r.push([0, fm[0].length]);
  const re = (rx, f) => { rx.lastIndex = 0; while ((m = rx.exec(text))) { r.push(f ? f(m) : [m.index, m.index + m[0].length]); if (m[0].length === 0) rx.lastIndex++; } };
  re(/^[ \t]*(```|~~~)[^\n]*(?:\n(?:[\s\S]*?\n)?[ \t]*\1[^\n]*|[\s\S]*)(?=\n|$)/gm);
  re(/`[^`\n]+`/g); re(/!?\[\[[^\]\n]*\]\]/g); re(/!?\[[^\]\n]*\]\([^)\n]*\)/g); re(/\[[^\]\n]*\]\[[^\]\n]*\]/g); re(/^\[[^\]\n]+\]:[^\n]*$/gm);
  re(/<!--[\s\S]*?-->/g); re(/%%[\s\S]*?%%/g); re(/\$\$[\s\S]*?\$\$/g); re(/\bhttps?:\/\/[^\s)>\]]+/g); re(/(^|[\s(])#[\p{L}\p{N}_/-]+/gu, (x) => [x.index + x[1].length, x.index + x[0].length]);
  re(/<[a-zA-Z][^>\n]*>/g); re(/\^[A-Za-z0-9-]+$/gm);
  r.sort((a, b) => a[0] - b[0]);
  const out = []; r.forEach((x) => { const l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push(x.slice()); });
  return out;
}
const a8Hit = (ranges, i, j) => ranges.some((r) => i < r[1] && j > r[0]);
/* Every place `name` appears exactly (same spelling and case), as a whole word, outside protected ranges. */
function a8Finds(text, name, ranges) {
  const out = []; if (!name) return out; let i = text.indexOf(name);
  while (i >= 0) { const j = i + name.length; if (!a8WordCh(text[i - 1]) && !a8WordCh(text[j]) && !a8Hit(ranges, i, j)) out.push(i); i = text.indexOf(name, i + name.length); }
  return out;
}
/* Is this a name worth linking at all? Generic words, time words, feelings and the user are out. */
function a8NameOk(name, userName) {
  const s = String(name || '').trim(); if (s.length < 3 || /[[\]|#^\n]/.test(s)) return false;
  if (/^\d{4}[-/.]\d|^\d+$|^\d/.test(s)) return false;
  if (s.split(/\s+/).length > 5) return false;
  const l = a8Low(s), u = a8Low(userName); if (u && (l === u || u.split(/\s+/).indexOf(l) >= 0 && l.length < 3)) return false;
  if (u && l === u) return false;
  const words = l.split(/[^\p{L}\p{N}']+/u).filter(Boolean); if (!words.length || words.every((w) => A8_GENERIC.has(w))) return false;
  return true;
}
/* targets: [{ t, path, kind: 'People'|'Places'|..., aliases: [], explicit: bool, folder }]. Returns the list of suggestions for `text`. */
function a8LinkScanWith(text, targets, o) {
  o = o || {}; const prot = a8Protected(text), claims = [], selfPath = o.selfPath || '', userName = o.userName || '';
  const byName = new Map(); /* exact name -> { kind, notes: [{t,path,via}] } */
  const put = (nm, tg, via) => { if (!nm || !a8NameOk(nm, userName)) return; const k = nm; if (!byName.has(k)) byName.set(k, []); const l = byName.get(k); if (!l.some((x) => x.tg.path === tg.path)) l.push({ tg, via }); };
  targets.forEach((tg) => {
    if (!tg || tg.path === selfPath) return;
    put(tg.t, tg, 'title'); (tg.aliases || []).forEach((al) => put(String(al), tg, 'alias'));
    if (tg.kind === 'People') { const ws = String(tg.t).split(/\s+/); if (ws.length > 1 && ws[0].length >= 3 && /^\p{Lu}/u.test(ws[0])) put(ws[0], tg, 'first'); }
  });
  const already = new Set(); (text.match(/\[\[[^\]\n]+\]\]/g) || []).forEach((l) => { const tgt = l.slice(2, -2).split('|')[0].split('#')[0].trim(); already.add(a8Low(tgt)); already.add(a8Low(tgt.replace(/^.*\//, ''))); });
  byName.forEach((list, name) => {
    if (list.every((x) => already.has(a8Low(x.tg.t)))) return; /* the note is already linked somewhere in this text: once is enough */
    const at = a8Finds(text, name, prot); if (!at.length) return;
    const kinds = Array.from(new Set(list.map((x) => x.tg.kind))), kind = kinds[0];
    const only = list.every((x) => x.via === 'first') ? 'first' : 'full';
    claims.push({ name, list, kind, at, count: at.length, via: only });
  });
  /* the longest name wins when two overlap ("Dana Okoro" over "Dana") */
  claims.sort((a, b) => b.name.length - a.name.length || a.at[0] - b.at[0]);
  const taken = [], usedT = new Set(); const items = [];
  claims.forEach((cl) => {
    const i = cl.at.find((p) => !taken.some((t) => p < t[1] && p + cl.name.length > t[0])); if (i == null) return;
    if (cl.list.every((x) => usedT.has(x.tg.path))) return;
    const dupTitle = cl.list.filter((x) => x.via !== 'first').length > 1 || (cl.via === 'first' && cl.list.length > 1) || (cl.via === 'full' && cl.list.length > 1);
    const explicit = cl.list.some((x) => x.tg.explicit);
    if (cl.kind === 'Topics' && cl.count < 2) return; /* a topic must come back to count */
    const single = !/\s/.test(cl.name), ambigWord = single && A8_AMBIG_WORDS.has(a8Low(cl.name));
    const flag = ambigWord ? 'This word is also an ordinary word, so check it is the name' : cl.via === 'first' && !dupTitle ? 'First name only: check it is the same person' : cl.list.some((x) => x.tg.unsure) ? 'Not filed as a person, place or organisation: check it is a name' : '';
    const uncertain = !!flag || (dupTitle && cl.list.length > 1);
    let reason;
    if (dupTitle && cl.list.length > 1) reason = cl.list.length + ' notes could be "' + cl.name + '": choose one';
    else if (flag) reason = flag;
    else if (cl.kind === 'People') reason = 'Matches your person note ' + cl.list[0].tg.t;
    else if (cl.kind === 'Places') reason = 'Matches your place note ' + cl.list[0].tg.t;
    else if (cl.kind === 'Organizations') reason = 'Matches your organization note ' + cl.list[0].tg.t;
    else if (cl.kind === 'Projects') reason = 'Matches your project note ' + cl.list[0].tg.t;
    else reason = 'A topic you come back to (' + cl.count + ' mentions)' + (cl.list[0].tg.t !== cl.name ? ', note ' + cl.list[0].tg.t : '');
    taken.push([i, i + cl.name.length]); if (cl.list.length === 1) usedT.add(cl.list[0].tg.path);
    items.push({ id: 'l' + items.length, kind: A8_KIND_ORDER.indexOf(cl.kind) >= 0 ? cl.kind : 'Topics', name: cl.name, idx: i, count: cl.count, target: cl.list.length === 1 ? cl.list[0].tg : null, candidates: cl.list.length > 1 ? cl.list.map((x) => x.tg) : [], pick: -1, reason, uncertain, on: !uncertain, via: cl.via,
      ctx: [text.slice(Math.max(0, i - 50), i).split('\n').pop().replace(/\s+/g, ' '), text.slice(i, i + cl.name.length), text.slice(i + cl.name.length, i + cl.name.length + 50).split('\n')[0].replace(/\s+/g, ' ')] });
  });
  items.sort((a, b) => A8_KIND_ORDER.indexOf(a.kind) - A8_KIND_ORDER.indexOf(b.kind) || a.idx - b.idx);
  return items;
}
/* What goes in the brackets for a pick. [[Title]] when the note's title is the matched text, else [[Title|matched text]]; a note whose title is shared uses its path. */
function a8LinkText(item, tg, dupBase) {
  const nm = item.name, base = String(tg.path || '').replace(/\.md$/, ''), target = dupBase ? base : tg.t;
  return '[[' + target + (target === nm ? '' : '|' + nm) + ']]';
}
/* The items the user will get links for: ticked, and resolved to one note. */
const a8Chosen = (items) => items.filter((x) => x.on && (x.target || (x.candidates.length && x.pick >= 0)));
function a8ItemTarget(x) { return x.target || (x.pick >= 0 ? x.candidates[x.pick] : null); }
/* Applies the ticked links to `text`, re-finding each name in THIS text so a note that changed meanwhile is handled. Pure. */
function a8LinkApply(text, items, dupBases) {
  const prot = a8Protected(text), reps = [], skipped = [];
  a8Chosen(items).forEach((x) => {
    const tg = a8ItemTarget(x), at = a8Finds(text, x.name, prot);
    if (!tg || !at.length) { skipped.push(x.name); return; }
    const i = at[0], j = i + x.name.length;
    if (reps.some((r) => i < r.j && j > r.i)) { skipped.push(x.name); return; }
    reps.push({ i, j, to: a8LinkText(x, tg, !!(dupBases && dupBases[tg.t])), name: x.name });
  });
  reps.sort((a, b) => b.i - a.i);
  let out = text; reps.forEach((r) => { out = out.slice(0, r.i) + r.to + out.slice(r.j); });
  return { text: out, applied: reps.slice().reverse(), skipped };
}
/* Before and after lines for the review step. */
function a8LinkDiff(before, reps) {
  const rows = [], lines = before.split('\n'); let off = 0; const byLine = new Map();
  lines.forEach((ln, k) => { const s = off, e = off + ln.length; reps.forEach((r) => { if (r.i >= s && r.i <= e) { if (!byLine.has(k)) byLine.set(k, []); byLine.get(k).push(r); } }); off = e + 1; });
  byLine.forEach((rs, k) => { let ln = lines[k], base = 0; let start = lines.slice(0, k).join('\n').length + (k ? 1 : 0); rs.slice().sort((a, b) => b.i - a.i).forEach((r) => { ln = ln.slice(0, r.i - start) + r.to + ln.slice(r.j - start); }); rows.push(['d', '- ' + lines[k]], ['a', '+ ' + ln]); });
  return rows;
}

/* ----- targets from the vault ----- */
function a8Targets() {
  const notes = P.store.notes().filter((n) => !(typeof isOwnFile === 'function' && isOwnFile(n.path)) && !(typeof isPractice === 'function' && isPractice(n))), orgSet = new Set(), projSet = new Set(), tpc = new Map();
  notes.forEach((n) => { n.org.forEach((v) => orgSet.add(a8Low(v))); (n.x && n.x.project || []).forEach((v) => projSet.add(a8Low(c1Unlink(v)))); n.tp.forEach((v) => tpc.set(a8Low(v), (tpc.get(a8Low(v)) || 0) + 1)); });
  const out = [];
  notes.forEach((n) => {
    if (/^\d{4}[-/.]\d/.test(n.t) || /^(daily|journal)$/i.test(n.f || '') || n.t.length < 3) return;
    const tyc = n.ty.concat(n.c).map(a8Low).join('|'), tl = a8Low(n.t); let kind = '', explicit = false, unsure = false;
    if ((() => { try { return isPerson(n); } catch (e) { return false; } })()) kind = 'People';
    else if (/\b(places?|locations?|cit(?:y|ies)|countr(?:y|ies)|restaurants?|cafes?|hotels?|venues?|neighbou?rhoods?)\b/.test(tyc)) kind = 'Places';
    else if (/\b(organi[sz]ations?|compan(?:y|ies)|orgs?|institutions?|brands?|teams?|schools?|universit(?:y|ies)|colleges?)\b/.test(tyc) || orgSet.has(tl)) kind = 'Organizations';
    else if (/\bprojects?\b/.test(tyc) || projSet.has(tl)) kind = 'Projects';
    else if (/\b(topics?|concepts?|themes?|knowledge|evergreen)\b/.test(tyc) || (tpc.get(tl) || 0) >= 2) { kind = 'Topics'; explicit = true; }
    else if (/^\p{Lu}[\p{L}\p{N}]+(?:\s+\p{Lu}[\p{L}\p{N}]+){0,2}$/u.test(n.t) && n.t.length >= 4) { kind = 'Topics'; unsure = true; }
    if (!kind) return;
    let al = []; try { const fm = (P.app.metadataCache.getFileCache(n.file) || {}).frontmatter || {}; al = toList(fm.aliases || fm.alias).map(String).filter(Boolean); } catch (e) { al = []; }
    out.push({ t: n.t, path: n.path, kind, explicit, unsure, aliases: al, f: n.f || '' });
  });
  return out;
}
async function a8LinkScan(n) {
  const text = await P.app.vault.cachedRead(n.file), targets = a8Targets(), items = a8LinkScanWith(text, targets, { selfPath: n.path, userName: P.settings.userName || '' });
  return { path: n.path, title: n.t, items, phase: 'pick', scannedAt: Date.now(), applied: null };
}
/* titles used by more than one note: those links must carry the path */
function a8DupTitles() { const m = {}, d = {}; P.store.notes().forEach((n) => { m[n.t] = (m[n.t] || 0) + 1; }); Object.keys(m).forEach((k) => { if (m[k] > 1) d[k] = true; }); return d; }
/* Writes the ticked links into the one note. Returns { undo, applied, skipped } or throws. */
async function a8WriteLinks(sess) {
  const n = P.store.notes().find((x) => x.path === sess.path); if (!n) throw new Error('The note is no longer in your vault.');
  guardWrite(n);
  let res = null, before = '';
  await P.app.vault.process(n.file, (d) => { before = d; res = a8LinkApply(d, sess.items, a8DupTitles()); return res.applied.length ? res.text : d; });
  if (!res || !res.applied.length) return { applied: [], skipped: res ? res.skipped : [], undo: null };
  const after = res.text;
  const undo = async () => {
    if (undoBlocked(n)) return false; let ok = false;
    await P.app.vault.process(n.file, (d) => { if (d === after) { ok = true; return before; } return d; });
    if (!ok) toast('Not undone: "' + n.t + '" was changed since, and Chartroom leaves your newer edit alone.');
    return ok;
  };
  P.store.invalidate();
  return { applied: res.applied, skipped: res.skipped, undo, before, after };
}

/* ----- the card in the chat ----- */
const A8_KIND_ICON = { People: 'users', Places: 'pin', Organizations: 'layers', Topics: 'tag', Projects: 'board' };
function a8LinksEl(view, m) {
  const S = m.links, wrap = h('div', { class: 'v8a-links', 'data-phase': S.phase }), redraw = () => view.renderChat();
  if (!S.items.length) { wrap.append(h('div', { class: 'v8a-empty' }, h('b', { text: 'No links to suggest' }), h('div', { class: 'hub-muted hub-small', text: 'I found no named people, places, organisations, projects or recurring topics in "' + S.title + '" that are not already linked, in code or in properties.' }))); return wrap; }
  const live = h('b', { class: 'v8a-n' });
  const count = () => a8Chosen(S.items).length;
  if (S.phase === 'pick') {
    wrap.append(h('div', { class: 'v8a-lh' }, h('b', { text: 'Link suggestions for ' + S.title }), h('span', { class: 'hub-pill', text: String(S.items.length) }), h('span', { class: 'hub-muted hub-small', text: 'Exact spelling, each name once. Uncertain ones start unticked.' })));
    const preview = h('div', { class: 'v8a-prev', 'aria-label': 'Preview of the note with the ticked links highlighted' });
    const paintPrev = () => { preview.empty(); S.items.forEach((x) => { const on = x.on && (x.target || x.pick >= 0), line = h('div', { class: 'v8a-pl' }, h('span', { text: '…' + x.ctx[0] }), h('mark', { class: on ? 'on' : 'off', text: x.ctx[1] }), h('span', { text: x.ctx[2] + '…' })); preview.append(line); }); };
    const btn = h('button', { class: 'hub-btn pri', onclick: () => { if (!count()) return; S.phase = 'review'; redraw(); } });
    const paintBtn = () => { const n = count(); btn.textContent = 'Apply ' + n + (n === 1 ? ' link' : ' links'); btn.disabled = n === 0; live.textContent = n + ' of ' + S.items.length + ' ticked'; paintPrev(); };
    A8_KIND_ORDER.forEach((kd) => {
      const its = S.items.filter((x) => x.kind === kd); if (!its.length) return;
      wrap.append(h('div', { class: 'hub-sub3 v8a-gh' }, ico(A8_KIND_ICON[kd] || 'tag'), h('span', { text: ' ' + kd + ' (' + its.length + ')' })));
      its.forEach((x) => {
        const row = h('div', { class: 'v8a-row' + (x.uncertain ? ' unsure' : '') });
        const cb = h('input', { type: 'checkbox', class: 'hub-cb', 'aria-label': 'Link ' + x.name, checked: x.on ? true : null, onchange: (e) => { x.on = e.target.checked; paintBtn(); row.classList.toggle('off', !x.on); } });
        const info = h('div', { class: 'v8a-info' }, h('div', { class: 'v8a-t' }, h('b', { text: x.name }), x.uncertain ? h('span', { class: 'hub-chip', 'data-hue': 'butter', text: 'Check' }) : null, x.count > 1 ? h('span', { class: 'hub-muted hub-small', text: x.count + ' mentions, first one linked' }) : null), h('div', { class: 'hub-muted hub-small', text: x.reason }),
          h('div', { class: 'v8a-ctx' }, h('span', { text: '…' + x.ctx[0] }), h('mark', { text: x.ctx[1] }), h('span', { text: x.ctx[2] + '…' })));
        if (x.candidates.length) {
          const pick = h('div', { class: 'v8a-pick', role: 'radiogroup', 'aria-label': 'Which note is ' + x.name }, h('div', { class: 'hub-muted hub-small', text: 'Which ' + x.name + '?' }));
          x.candidates.forEach((c, i) => pick.append(h('label', { class: 'v8a-opt' }, h('input', { type: 'radio', name: 'v8a-' + x.id, checked: x.pick === i ? true : null, onchange: () => { x.pick = i; x.on = true; cb.checked = true; paintBtn(); } }), h('span', { text: ' ' + c.t + (c.f ? ' · ' + c.f : '') }))));
          info.append(pick);
        }
        const open = h('button', { class: 'hub-btn', text: 'Show in note', 'data-tip': 'Open the note with these words selected. Nothing is written.', onclick: () => { const n = P.store.notes().find((z) => z.path === S.path); if (n) weaveOpenAt({ s: n, ctx: x.ctx }); } });
        row.append(cb, info, open); if (!x.on) row.classList.add('off'); wrap.append(row);
      });
    });
    wrap.append(h('details', { class: 'v8a-pv', open: true }, h('summary', { text: 'Highlight preview' }), preview));
    wrap.append(h('div', { class: 'hub-chips v8a-bar' }, btn, live, h('button', { class: 'hub-btn flat', text: 'Untick all', onclick: () => { S.items.forEach((x) => { x.on = false; }); redraw(); } })));
    paintBtn(); return wrap;
  }
  if (S.phase === 'review') {
    const n = P.store.notes().find((z) => z.path === S.path);
    let plan = { applied: [], text: '', skipped: [] }, before = '';
    wrap.append(h('div', { class: 'v8a-lh' }, h('b', { text: 'Review: ' + count() + ' links in ' + S.title })));
    const body = h('div', { class: 'hub-diff hub-c1-diff hub-as-diff' }); wrap.append(body);
    (async () => {
      try { before = await P.app.vault.cachedRead(n.file); plan = a8LinkApply(before, S.items, a8DupTitles()); } catch (e) { plan = { applied: [], skipped: [], text: '' }; }
      body.empty(); body.append(h('div', { class: 'hub-crow' }, c1DiffBody(a8LinkDiff(before, plan.applied).slice(0, 80))));
      if (plan.skipped.length) body.append(h('div', { class: 'hub-c1-cw', text: 'Skipped (no longer found, or overlapping): ' + plan.skipped.join(', ') }));
      if (!plan.applied.length) body.append(h('div', { class: 'hub-c1-cw', text: 'Nothing to write: none of the names can be linked any more.' }));
    })();
    wrap.append(h('div', { class: 'hub-chips v8a-bar' }, h('button', { class: 'hub-btn pri', text: 'Write ' + count() + ' links to the note', onclick: async () => {
      try { const r = await a8WriteLinks(S); if (!r.applied.length) { S.phase = 'pick'; toast('Nothing was written: the names are no longer in the note.'); redraw(); return; } S.phase = 'done'; S.result = r; S.undo = r.undo; P.refresh(); redraw(); toast('Linked ' + r.applied.length + (r.applied.length === 1 ? ' name' : ' names') + ' in "' + S.title + '"', async () => { if (await r.undo()) { S.phase = 'undone'; P.refresh(); view.renderChat(); } }); }
      catch (e) { if (!(e instanceof ReadOnlyError)) toast('Could not write the links: ' + ((e && e.message) || e)); } } }),
      h('button', { class: 'hub-btn', text: 'Back', onclick: () => { S.phase = 'pick'; redraw(); } })));
    return wrap;
  }
  if (S.phase === 'done') {
    const r = S.result || { applied: [], skipped: [] };
    wrap.append(h('div', { class: 'v8a-lh' }, h('b', { text: 'Linked ' + r.applied.length + (r.applied.length === 1 ? ' name' : ' names') }), h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Applied' })),
      h('div', { class: 'hub-muted hub-small', text: r.applied.map((x) => x.to).join('  ') }));
    if (r.skipped.length) wrap.append(h('div', { class: 'hub-c1-cw', text: 'Not linked: ' + r.skipped.join(', ') }));
    wrap.append(h('div', { class: 'hub-chips v8a-bar' }, h('button', { class: 'hub-btn', text: 'Undo', onclick: async () => { const ok = S.undo ? await S.undo() : false; if (ok) { S.phase = 'undone'; P.refresh(); } redraw(); } })));
    return wrap;
  }
  wrap.append(h('div', { class: 'v8a-lh' }, h('b', { text: 'Links undone' }), h('span', { class: 'hub-chip', text: 'Undone' })), h('div', { class: 'hub-chips v8a-bar' }, h('button', { class: 'hub-btn flat', text: 'Choose again', onclick: () => { S.phase = 'pick'; redraw(); } })));
  return wrap;
}
