/* ---------- v8c: the one capture line, parsed by plain rules (no AI). Shared by Home, the Capture page and the jump box ----------
   P.capParse(text) -> { kind, route, title, due, people[], props{}, preview[], lines[], warns[], dest, empty, dupe, explicit, ... }   (never writes)
   P.capCommit(parsed, { dupe: 'new' | 'append' }) -> Promise<{ ok, status, ... }>                                                    (writes, always undoable)
   P.capSubmit(text, opts) = capParse + capCommit.
   What can be typed (a line without a prefix behaves exactly as before: inbox, or a task if it has ~15m !low @fri markers):
     /task Ask @Lena due:fri        a task line in the queue note:  - [ ] Ask [[Lena]] [due:: 2026-11-27]
     /todo  /note                   a lightweight task, or a new note
     /movie /show /book /place /idea /food /coffee   (or any Log kind by name)   a NEW note with the Log tab's template, type, category and folder
     key:value  key:"two words"  key:[[Link]]  key:a,b      properties. On a new note they go into its properties; on a task they become [key:: value]
     @Name                          a link to an existing person note (the longest name that matches); unmatched stays as typed
   Properties are only ever written to notes this capture CREATES. For a note that already exists they become a suggestion card (Apply, Undo).
   Tags are never written. */
const V8C_ALIAS = { task: 'task', t: 'task', todo: 'todo', 'to-do': 'todo', td: 'todo', note: 'note', n: 'note', movie: 'movie', film: 'movie', show: 'show', series: 'show', tv: 'show', book: 'book', place: 'place', trip: 'place', idea: 'idea', food: 'food', restaurant: 'food', coffee: 'coffee' };
/* the command word, and the Log kind (by name) it files into. show has no kind of its own in Log, so it borrows Film's template with the type Shows. */
const V8C_LOGKIND = { movie: 'Film', show: 'Film', book: 'Book', place: 'Trip', idea: 'Idea', food: 'Restaurant', coffee: 'Coffee' };
const V8C_KINDS = [ /* the chip row and the Quick add row */
  { cmd: '', label: 'Anything', icon: 'inbox', hue: 'butter', tip: 'No prefix: a dated line in the inbox, or a task if it has ~15m !low @fri markers' },
  { cmd: 'task', label: 'Task', icon: 'check', hue: 'teal', tip: 'A task line in your queue note, with an optional due date' },
  { cmd: 'todo', label: 'To-do', icon: 'list', hue: 'teal', tip: 'A quick to-do: a task line in your queue note without a time estimate' },
  { cmd: 'movie', label: 'Movie', icon: 'film', hue: 'sky', tip: 'A new Film note, made like the Log tab makes it' },
  { cmd: 'show', label: 'Show', icon: 'film', hue: 'sky', tip: 'A new note with type Shows, made like a Film in the Log tab' },
  { cmd: 'book', label: 'Book', icon: 'book', hue: 'butter', tip: 'A new Book note, made like the Log tab makes it' },
  { cmd: 'place', label: 'Place', icon: 'pin', hue: 'teal', tip: 'A new Trip note (a place), made like the Log tab makes it' },
  { cmd: 'idea', label: 'Idea', icon: 'bulb', hue: 'sage', tip: 'A new Idea note, made like the Log tab makes it' },
  { cmd: 'note', label: 'Note', icon: 'pen', hue: 'sage', tip: 'A new plain note' },
  { cmd: 'food', label: 'Food', icon: 'fork', hue: 'rose', tip: 'A new Restaurant note, made like the Log tab makes it' }
];
const V8C_NEVER = ['tags', 'tag', 'type', 'created', 'modified', 'categories', 'category', 'aliases', 'alias', 'cssclasses', 'cssclass', 'position', 'publish', 'permalink'];
const V8C_PROSEKEY = /^(re|fwd?|eg|ie|vs|ps|nb|cc|bcc|fyi|ref|cf|subject|note|notes|from|to|about)$/i;
const V8C_URLKEY = /^(https?|ftp|mailto|file|tel|obsidian|www)$/i;

/* ----- dates: today tomorrow fri next fri 27 nov nov 27 in 3d in 3 days +3d 2026-11-27 eow next week ----- */
function capDateWords(s) {
  const t = String(s || '').trim().toLowerCase().replace(/[,.;]+$/, ''); if (!t) return '';
  let m = /^in\s+(\d+|a|an|one|two|three|four|five|six|seven|ten)\s*(d|day|days|w|wk|wks|week|weeks)$/.exec(t);
  if (m) { const n = /^\d+$/.test(m[1]) ? +m[1] : NUMWORD[m[1]]; return key(dateFromToday(n * (m[2].charAt(0) === 'w' ? 7 : 1))); }
  if (/^(?:next|on|this)\s+\S+$/.test(t)) { const d = parseDue(t.replace(/^(?:next|on|this)\s+/, '')); if (d) return d; }
  if (/^\S+$/.test(t)) { const d = parseDue(t); if (d) return d; }
  const mon3 = (w) => { const i = MONTH3.indexOf(w.slice(0, 3)); return i >= 0 && w.length >= 3 && ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 'sept'].some((f) => f.indexOf(w) === 0) ? i : -1; };
  m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})(?:\s+(\d{4}))?$/.exec(t); let day, mon, yr;
  if (m) { day = +m[1]; mon = mon3(m[2]); yr = m[3] ? +m[3] : 0; }
  else if ((m = /^([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{4}))?$/.exec(t))) { day = +m[2]; mon = mon3(m[1]); yr = m[3] ? +m[3] : 0; }
  if (m && mon >= 0 && day >= 1 && day <= 31) {
    const now = dateFromToday(0); let y = yr || now.getFullYear(), c = new Date(y, mon, day);
    if (c.getMonth() !== mon) return '';
    if (!yr && c < now) { y++; c = new Date(y, mon, day); }
    return key(c);
  }
  const f = findDatePhrase(t); if (f && f.start === 0 && f.end === t.length) return f.iso;
  return '';
}
/* "due:fri", "due:27 nov", "due:in 3d", due:"next week": the longest run of up to three words that reads as a date */
function capTakeDue(s) {
  const m = /(^|\s)due:\s*/i.exec(s); if (!m) return null;
  const start = m.index + m[1].length, after = m.index + m[0].length, rest = s.slice(after), q = /^"([^"]*)"/.exec(rest);
  if (q) return { iso: capDateWords(q[1]), raw: q[1], start, end: after + q[0].length };
  const words = [], re = /\S+/g; let w; while (words.length < 3 && (w = re.exec(rest))) words.push(w.index + w[0].length);
  for (let n = words.length; n >= 1; n--) { const raw = rest.slice(0, words[n - 1]), iso = capDateWords(raw); if (iso) return { iso, raw, start, end: after + words[n - 1] }; }
  return { iso: '', raw: words.length ? rest.slice(0, words[0]) : '', start, end: after + (words.length ? words[0] : 0) };
}

/* ----- people: @Name -> an existing person note ----- */
function capPeopleTitles() { try { return typeof peopleList === 'function' ? peopleList().map((s) => String(s.title || '')).filter(Boolean) : []; } catch (e) { return []; } }
/* tok0 is the word after @, after is the text that follows it. Returns { title, used (chars of `after` taken by a longer name), tail (punctuation to keep) } or { none } or { ambiguous } */
const CAP_PUNCT = /[.,;:!?)\]]+$/;
function capPerson(tok0, after, titles) {
  const m0 = CAP_PUNCT.exec(tok0), tok = m0 ? tok0.slice(0, -m0[0].length) : tok0, low = tok.toLowerCase();
  if (!tok) return { none: true, tok: tok0, tail: '' };
  const ws = [{ clean: tok, tail: m0 ? m0[0] : '', end: 0 }], re = /\s+(\S+)/y; let pos = 0;
  while (!ws[ws.length - 1].tail && ws.length < 4) { re.lastIndex = pos; const m = re.exec(after); if (!m) break; const mm = CAP_PUNCT.exec(m[1]), cl = mm ? m[1].slice(0, -mm[0].length) : m[1]; if (!cl) break; pos += m[0].length; ws.push({ clean: cl, tail: mm ? mm[0] : '', end: pos }); }
  for (let n = ws.length; n >= 1; n--) {
    const cand = ws.slice(0, n).map((x) => x.clean).join(' ').toLowerCase(), hit = titles.find((t) => t.toLowerCase() === cand);
    if (hit) return { title: hit, used: ws[n - 1].end, tail: ws[n - 1].tail };
  }
  const tail = ws[0].tail, first = titles.filter((t) => t.split(/\s+/)[0].toLowerCase() === low);
  if (first.length === 1) return { title: first[0], used: 0, tail };
  if (first.length > 1) return { ambiguous: true, tok, names: first, tail };
  if (low.length >= 3) { const pre = titles.filter((t) => t.toLowerCase().indexOf(low) === 0); if (pre.length === 1) return { title: pre[0], used: 0, tail }; if (pre.length > 1) return { ambiguous: true, tok, names: pre, tail }; }
  return { none: true, tok, tail };
}
/* Replaces each @Name in s. link=true writes [[Title]]; link=false removes the token (the name goes to the people list instead). */
function capTakePeople(s, link, warns) {
  const titles = capPeopleTitles(), people = [], re = /(^|[\s(])@([^\s@]+)/g; let out = '', i = 0, m;
  while ((m = re.exec(s))) {
    const after = s.slice(m.index + m[0].length), r = capPerson(m[2], after, titles), tokClean = m[2].replace(CAP_PUNCT, '');
    if (!r.title && parseDue(tokClean)) continue; /* @fri, @tomorrow, @nov5: the older due-date marker, left for the task parser */
    out += s.slice(i, m.index) + m[1];
    if (r.title) {
      if (people.indexOf(r.title) < 0) people.push(r.title);
      out += (link ? '[[' + r.title + ']]' : '') + r.tail;
      re.lastIndex = m.index + m[0].length + r.used; i = re.lastIndex;
    } else {
      out += m[0].slice(m[1].length); i = m.index + m[0].length;
      warns.push(r.ambiguous ? '@' + r.tok + ' could be ' + r.names.slice(0, 3).join(' or ') + ': type more of the name. Left as text.' : 'No person note called "' + r.tok + '" in People, so @' + r.tok + ' stays as text.');
    }
  }
  return { text: out + s.slice(i), people };
}

/* ----- properties: key:value ----- */
function capCanonKey(k0) {
  const lk = String(k0).toLowerCase();
  if (['rating', 'score', 'stars', 'rate'].indexOf(lk) >= 0) return logRole('rating');
  if (['place', 'where', 'location', 'loc'].indexOf(lk) >= 0) { const idx = propIndex(); const hit = [...idx.keys.values()].find((i) => i.key.toLowerCase() === lk); return hit ? hit.key : logRole('place'); }
  if (['cost', 'price', 'spent', 'bill'].indexOf(lk) >= 0) { const idx = propIndex(); const hit = [...idx.keys.values()].find((i) => i.key.toLowerCase() === lk); return hit ? hit.key : logRole('cost'); }
  if (['date', 'on', 'when', 'day'].indexOf(lk) >= 0) return '__date';
  const hit = [...propIndex().keys.values()].find((i) => i.key.toLowerCase() === lk); if (hit) return hit.key;
  const cu = logData().custom.find((c) => c.k.toLowerCase() === lk); return cu ? cu.k : k0;
}
function capValues(raw) {
  let v = String(raw || '').trim().replace(/[;]+$/, ''); if (/^"[\s\S]*"$/.test(v)) v = v.slice(1, -1);
  const parts = /^\[\[[^\]]+\]\]$/.test(v) ? [v] : v.split(/,(?![^[]*\]\])/);
  return parts.map((x) => c1Unlink(x.trim().replace(/^"|"$/g, '')).trim()).filter(Boolean);
}
/* Takes every key:value out of s. Returns { text, props: [{key, raw, vals}] } */
function capTakeProps(s, warns) {
  const props = [], re = /(^|\s)([A-Za-z][\w-]{0,30}):(\[\[[^\]]+\]\](?:,\[\[[^\]]+\]\])*|"[^"]*"|(?!\/\/)[^\s"]+)/g;
  const text = s.replace(re, (all, sp, k, v) => {
    if (V8C_URLKEY.test(k)) return all;
    const lk = k.toLowerCase();
    if (!/^\[\[/.test(v) && /[[\]]/.test(v)) return all; /* brackets inside a value: prose, not a property */
    if (V8C_NEVER.indexOf(lk) < 0 && (V8C_PROSEKEY.test(k) || (/^[A-Z]/.test(k) && capCanonKey(k) === k))) return all; /* "re:budget", "Dune:Part Two": a title or prose, not a property */
    if (V8C_NEVER.indexOf(lk) >= 0 || (typeof c1Prot === 'function' && c1Prot(lk))) { warns.push('"' + k + '" is never written by capture' + (lk.indexOf('tag') === 0 ? ' (Chartroom never touches tags)' : '') + '.'); return sp; }
    const vals = capValues(v); if (!vals.length) return all;
    props.push({ raw: k, key: capCanonKey(k), vals }); return sp;
  });
  return { text, props };
}
const capClean = (s) => String(s || '').replace(/\s+/g, ' ').replace(/\s+([.,;])/g, '$1').trim();

/* ----- kinds ----- */
function capLogKind(cmd) {
  const kinds = logKinds(), want = V8C_LOGKIND[cmd];
  let k = want ? kinds.find((x) => x.name.toLowerCase() === want.toLowerCase()) : kinds.find((x) => x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === cmd || x.name.toLowerCase() === cmd);
  if (cmd === 'show') { const base = k || defaultKinds().find((x) => x.name === 'Film'); k = Object.assign({}, base, { id: 'k-show', name: 'Show', type: 'Shows', icon: 'film', on: true, fields: base.fields.slice() }); }
  if (!k && want) { const d = defaultKinds().find((x) => x.name.toLowerCase() === want.toLowerCase()); if (d) k = d; }
  return k || null;
}
function capCmdOf(text) {
  const m = /^\s*\/([A-Za-z][\w-]*)(?=\s|$)/.exec(String(text || '')); if (!m) return null;
  const w = m[1].toLowerCase(); let cmd = V8C_ALIAS[w];
  if (!cmd) { const k = logKinds().find((x) => x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === w || x.name.toLowerCase() === w); if (k) cmd = w; }
  return { word: m[1], cmd: cmd || '', len: m[0].length };
}
/* The exact task line addTask writes (kept in step with 03-store.js addTask) */
function capTaskLine(t) {
  const one = (s) => String(s).replace(/\s*\n\s*/g, ' ').trim(); let line = '- [ ] ' + one(t.text);
  if (t.min) line += ' [min:: ' + t.min + ']'; if (t.energy) line += ' [energy:: ' + t.energy + ']'; if (t.pri) line += ' [priority:: ' + t.pri + ']'; if (t.due) line += ' [due:: ' + t.due + ']';
  Object.keys(t.fields || {}).forEach((k) => { line += ' [' + k + ':: ' + t.fields[k] + ']'; });
  if (t.tag) line += ' #' + t.tag; return line;
}
const capPropText = (vals) => vals.join(', ');

/* ----- the parser ----- */
function capParse(text) {
  const raw = String(text == null ? '' : text), out = { raw, kind: 'inbox', route: 'inbox', explicit: false, title: '', due: '', people: [], props: {}, preview: [], lines: [], warns: [], dest: '', empty: false, dupe: null, offline: typeof navigator !== 'undefined' && navigator.onLine === false };
  const pre = capCmdOf(raw); let body = pre ? raw.slice(pre.len) : raw;
  const chip = (t, text2, hue, tip) => out.preview.push({ t, text: text2, hue: hue || 'stone', tip: tip || '' });
  if (pre && !pre.cmd) { out.warns.push('Unknown command /' + pre.word + ': it is saved to the inbox as you typed it.'); body = raw; }
  else if (pre) { out.explicit = true; out.kind = pre.cmd; }
  if (!out.explicit) { /* the older rules decide: markers make it a task, quote: makes a quote */
    const t0 = raw.trim(); if (!t0) { out.empty = true; return out; }
    const qs = typeof parseQuoteLine === 'function' ? parseQuoteLine(t0) : null;
    if (qs) { out.kind = 'quote'; out.route = 'inbox'; out.title = qs.text; out.quote = qs; chip('kind', 'Quote', 'sage'); if (qs.who) chip('prop', 'by ' + qs.who, 'stone'); out.dest = quotesPath(); out.lines = [quoteBlock(qs)]; return out; }
    const first = t0.charAt(0);
    if (first === '>' || first === '?') { out.kind = first === '>' ? 'go' : 'ask'; out.route = 'none'; out.title = t0.slice(1).trim(); chip('kind', first === '>' ? 'Go to a page' : 'Ask the assistant', 'sky'); return out; }
  }
  const isTask = out.kind === 'task' || out.kind === 'todo', isNote = out.kind === 'note', isLog = out.explicit && !isTask && !isNote;
  out.route = !out.explicit ? 'inbox' : isTask ? 'task' : isNote ? 'note' : 'log';
  let s = ' ' + body.trim() + ' ';
  /* 1. due: */
  let dueX = '';
  const dt = capTakeDue(s);
  if (dt && dt.iso && isNote) { /* a note has no due date: keep the words exactly as typed */ }
  else if (dt) { if (dt.iso && !isLog) dueX = dt.iso; else if (!dt.iso) out.warns.push('Could not read the date "' + dt.raw + '". Try fri, tomorrow, 27 nov or in 3d.'); else out.warns.push('due: only applies to tasks. Use date: for when it happened.'); s = s.slice(0, dt.start) + ' ' + s.slice(dt.end); }
  /* 2. key:value (only when a kind was chosen: a plain line is left exactly as typed) */
  let props = [];
  if (out.explicit) { const r = capTakeProps(s, out.warns); s = r.text; props = r.props; }
  /* 3. @people: links in the text of a task, note body or inbox line; the people list on a Log note */
  const pp = capTakePeople(s, !isLog, out.warns); s = pp.text; out.people = pp.people;
  const clean = capClean(s);
  let dateProp = '';
  props = props.filter((p) => { if (p.key === '__date') { dateProp = capDateWords(p.vals.join(' ')) || ''; if (!dateProp) out.warns.push('Could not read the date "' + p.vals.join(' ') + '".'); return false; } return true; });
  const merged = {}; props.forEach((p) => { merged[p.key] = (merged[p.key] || []).concat(p.vals); });
  const rt = logRole('rating');
  if (merged[rt]) { const n = numOf(merged[rt][0]); if (!isFinite(n) || n < 0 || n > 10) { out.warns.push('Rating "' + merged[rt][0] + '" is not a number from 0 to 10, so it is left out.'); delete merged[rt]; } else merged[rt] = [String(n)]; }
  /* ---- routes ---- */
  if (out.route === 'inbox') {
    const pc = parseCapture(clean); if (!clean) { out.empty = true; return out; }
    if (pc.task || dueX) { out.kind = 'task'; out.route = 'task'; out.auto = true; return capFinishTask(out, (pc.text || dueX) ? clean : '', dueX, {}, chip); }
    out.title = clean; out.lines = ['- ' + todayKey() + ' ' + clean]; out.dest = P.settings.inboxPath;
    chip('kind', 'Inbox line', 'butter'); out.people.forEach((p) => chip('person', '@' + p, 'rose', 'Linked to the person note ' + p));
    if (pc.suggest) chip('hint', 'has a date: add due: to make it a task', 'stone');
    if (out.offline) chip('warn', 'offline: saved on this device, syncs later', 'stone');
    return out;
  }
  if (!clean) { out.empty = true; chip('kind', (V8C_KINDS.find((x) => x.cmd === out.kind) || {}).label || out.kind, 'stone'); return out; }
  if (out.route === 'task') { const f = {}; Object.keys(merged).forEach((k) => { f[k] = capPropText(merged[k]); }); if (dateProp) f.date = dateProp; return capFinishTask(out, clean, dueX, f, chip); }
  if (out.route === 'note') {
    out.title = safeName(clean.replace(/\[\[([^\]]+)\]\]/g, '$1')).slice(0, 120); out.props = merged;
    const extra = []; Object.keys(merged).forEach((k) => extra.push(...fmLines(k, merged[k], k === rt ? { kind: 'number', multi: false, isLink: false } : propInfo(k))));
    if (dateProp) extra.push(yamlKey(logRole('date')) + ': ' + dateProp);
    out.note = { title: out.title, body: clean !== out.title ? clean + '\n' : '', extra };
    out.dest = normalizePath(out.title + '.md'); out.lines = ['---'].concat(extra, ['created: ' + isoNow(), '---']).concat(out.note.body ? [out.note.body.trim()] : []);
    chip('kind', 'New note', 'sage'); out.people.forEach((p) => chip('person', '@' + p, 'rose', 'Linked in the note text')); Object.keys(merged).forEach((k) => chip('prop', niceProp(k) + ': ' + capPropText(merged[k]), 'sky', 'Written as the property "' + k + '" in the new note'));
    out.dupe = capFindDupe(out.title); if (out.dupe) { out.warns.push('A note called "' + out.dupe.t + '" already exists.'); }
    return out;
  }
  /* a Log kind */
  const k = capLogKind(out.kind);
  if (!k) { out.warns.push('There is no "' + out.kind + '" kind in Log any more, so this is saved to the inbox.'); out.route = 'inbox'; out.kind = 'inbox'; out.explicit = false; out.title = clean; out.lines = ['- ' + todayKey() + ' ' + clean]; out.dest = P.settings.inboxPath; chip('kind', 'Inbox line', 'butter'); return out; }
  const title = safeName(clean.replace(/\[\[([^\]]+)\]\]/g, '$1')).trim(); out.title = title; out.logKind = k;
  const f = Object.assign(blankForm(), { title, date: dateProp || '' }); f.v = {}; f.xp = {};
  const fieldOf = (key2) => k.fields.find((x) => x.toLowerCase() === key2.toLowerCase());
  Object.keys(merged).forEach((key2) => { const fk = fieldOf(key2), info = propInfo(fk || key2), vals = merged[key2], multi = info.multi || vals.length > 1; (fk ? f.v : f.xp)[fk || key2] = multi ? vals : (key2 === rt ? Number(vals[0]) : vals[0]); });
  if (out.people.length) { const fk = fieldOf('people'); (fk ? f.v : f.xp)[fk || 'people'] = out.people.slice(); merged[fk || 'people'] = out.people.slice(); }
  out.props = merged; out.form = f;
  const pv = logPreview(k, f); out.dest = pv.path; out.lines = pv.text.split('\n');
  chip('kind', k.name + (k.type && k.type !== k.name ? ' · ' + k.type : ''), k.hue, 'A new note in the Log tab\'s ' + k.name + ' format');
  if (dateProp) chip('due', 'on ' + dateWords(dateProp), 'sky');
  out.people.forEach((p) => chip('person', '@' + p, 'rose', 'Goes in the people property'));
  Object.keys(merged).filter((x) => !(out.people.length && x === (fieldOf('people') || 'people'))).forEach((x) => chip('prop', niceProp(x) + ': ' + capPropText(merged[x]), 'sky', 'Written as the property "' + x + '" in the new note'));
  out.dupe = capFindDupe(title, k);
  if (out.dupe) { out.warns.push('"' + out.dupe.t + '" already exists' + (noteRating(out.dupe) != null ? ' (rated ' + noteRating(out.dupe) + ')' : '') + ': add to it, or make a new one.'); }
  return out;
}
function capFindDupe(title, k) {
  const lo = String(title || '').trim().toLowerCase(); if (!lo) return null;
  const hits = P.store.notes().filter((n) => String(n.t).toLowerCase() === lo);
  return (k && hits.find((n) => ofKind(n, k))) || hits[0] || null;
}
function capFinishTask(out, clean, dueX, fields, chip) {
  const pc = parseCapture('t: ' + clean); if (!pc.text) { out.empty = true; out.warns.push('Add a few words describing the task, not only a date or marker.'); chip('kind', out.kind === 'todo' ? 'To-do' : 'Task', 'teal'); return out; }
  const due = dueX || pc.due, section = sectionFor(pc.tag), isTodo = out.kind === 'todo';
  const task = { text: pc.text, min: isTodo ? 0 : pc.min, energy: pc.energy, due, tag: pc.tag, section, fields: fields || {} };
  out.title = pc.text; out.due = due; out.task = task; out.dest = P.settings.readyPath + ' › ' + section; out.lines = [capTaskLine(task)];
  chip('kind', isTodo ? 'To-do' : 'Task', 'teal'); if (due) chip('due', 'due ' + dateWords(due), dayDiff(due, todayKey()) < 0 ? 'rose' : 'sky');
  out.people.forEach((p) => chip('person', '@' + p, 'rose', 'Linked to the person note ' + p));
  if (task.min) chip('prop', task.min + ' min', 'stone'); if (pc.energy) chip('prop', pc.energy + ' energy', 'stone'); if (pc.tag) chip('prop', '#' + pc.tag, 'stone');
  Object.keys(task.fields).forEach((k) => chip('prop', k + ': ' + task.fields[k], 'sky', 'Written as the inline field [' + k + ':: ' + task.fields[k] + '] on the task line'));
  out.props = Object.assign({}, task.fields);
  if (P.store.tasks.some((t) => !t.done && t.text === task.text)) out.warns.push('An open task with this text is already in your queue.');
  if (out.offline) chip('warn', 'offline: saved on this device, syncs later', 'stone');
  return out;
}

/* ----- commit ----- */
async function capCommit(pz, o) {
  o = o || {};
  if (!pz || pz.empty || (pz.route !== 'none' && !pz.title && pz.kind !== 'quote')) { toast('Add a few words first'); return { ok: false, status: 'empty' }; }
  if (pz.route === 'none') {
    if (pz.kind === 'go') { const q = pz.title.toLowerCase(), pg = PAGE_DEFS.find((d) => d[0] === q || String(d[1]).toLowerCase().indexOf(q) === 0); if (pg && openPageTab(pg[0])) return { ok: true, status: 'went', page: pg[0] }; toast('No page called "' + pz.title + '"'); return { ok: false, status: 'nopage' }; }
    try { P.openAssistant(); } catch (e) { /* the assistant is not available here */ } return { ok: true, status: 'asked' };
  }
  if (pz.route === 'inbox') { const r = await captureText(pz.kind === 'quote' ? pz.raw.trim() : pz.title, { as: 'inbox' }); return { ok: !!r, status: r ? 'created' : 'empty', kind: pz.kind === 'quote' ? 'quote' : 'inbox', result: r }; }
  if (pz.route === 'task') {
    const t = pz.task, undo = await P.store.addTask(t), line = capTaskLine(t), undoLog = logCapture({ kind: 'task', text: t.text, path: P.settings.readyPath, line, due: t.due, section: t.section });
    P.learn('smart'); P.refresh();
    toast('Added to your queue under "' + t.section + '"' + (t.section === DECIDE_LATER ? ' (Decide later)' : '') + ': ' + line.replace(/^- \[ \] /, ''), async () => { await undo(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(P.settings.readyPath, line) });
    return { ok: true, status: 'created', kind: pz.kind, line, undo };
  }
  const dupe = pz.dupe;
  if (dupe && !o.dupe) return { ok: false, status: 'duplicate', existing: dupe };
  if (dupe && o.dupe === 'append') return await capSuggest(pz, dupe);
  if (pz.route === 'note') {
    const n = pz.note, f = await P.store.createNote({ title: n.title, body: n.body, extra: n.extra }), undoLog = logCapture({ kind: 'note', text: f.basename, path: f.path, category: '' });
    P.refresh(); toast('Created the note "' + f.basename + '"', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return { ok: true, status: 'created', kind: 'note', file: f };
  }
  const file = await saveLog(pz.logKind, pz.form, { keepForm: true });
  return { ok: !!file, status: file ? 'created' : 'failed', kind: pz.kind, file };
}
/* An existing note: nothing is written. The typed properties become a suggestion card (and a dated line to add), each needing Apply and each with Undo. */
async function capSuggest(pz, n) {
  const cards = [], set = Object.assign({}, pz.props || {}), msgs = [];
  if (Object.keys(set).length) { const c = c1ParseChange({ op: 'props', note: n.t, set, why: 'From your capture' }); if (c) cards.push(c); else msgs.push('No property change to suggest for "' + n.t + '": the values are already there, or your vault does not use those properties yet.'); }
  const bits = Object.keys(set).map((k) => niceProp(k) + ' ' + capPropText([].concat(set[k]))), day = (pz.form && okDate(pz.form.date)) || todayKey();
  cards.push({ op: 'append', n, text: '- ' + day + (bits.length ? ' ' + bits.join(', ') : ' logged again'), state: 'pending' });
  await c1Prepare(cards);
  return { ok: true, status: 'cards', existing: n, cards, msgs };
}
async function capSubmit(text, o) { return capCommit(capParse(text), o); }
