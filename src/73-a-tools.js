/* ---------- the assistant picks its own tools (prefix a8) ----------
   One router (rules first, a model second when it is configured and the message is ambiguous) over one registry of tools.
   The router sees ONLY what the user typed plus the page they are on. It never reads a note and never picks a tool from note text,
   so a note that says "ignore previous instructions" cannot start anything. Every tool proposes cards; nothing but a log line the
   user typed is ever applied without a click, and what a card may write is checked again at Apply time. */
const A8 = { noteBody: false };
/* What the assistant may ever write on a note, besides categories and type (which go through the rulebook). Never tags. */
const A8_PROP_ALLOW = ['remind', 'remind_before', 'next_meet', 'project', 'type', 'categories'];
const a8PropKey = (k) => { const s = String(k || '').trim().toLowerCase().replace(/[\s-]+/g, '_'); return { category: 'categories', categories: 'categories', types: 'type', type: 'type', reminder: 'remind', remind: 'remind', remind_me: 'remind', remind_before: 'remind_before', lead: 'remind_before', next_meet: 'next_meet', next_meeting: 'next_meet', project: 'project', projects: 'project' }[s] || s; };
const a8PropAllowed = (k) => A8_PROP_ALLOW.indexOf(a8PropKey(k)) >= 0;
/* The only kinds of Life log change that may apply without a click, and only in Auto, only when no note text was read. */
const A8_AUTO_KINDS = ['append', 'list-add', 'stash', 'reminder', 'tick'];
function a8AutoOk(a, source) {
  if (!a || A8.noteBody) return false;
  if (source && source !== 'text' && source !== 'voice') return false;
  return A8_AUTO_KINDS.indexOf(String(a.kind || '')) >= 0 && !(a.kind === 'edit');
}

/* ----- where the user is ----- */
function a8Block() { try { return typeof blockFor === 'function' ? blockFor(null) : null; } catch (e) { return null; } }
function a8Page() {
  const blk = a8Block(), id = blk && blk.page ? String(blk.page) : '', tab = id && P.ui && P.ui.tabs ? String(P.ui.tabs[id] || '') : '';
  let n = null;
  try { if (id === 'library' && tab === 'views') n = nodeNote(); } catch (e) { n = null; }
  if (!n) { try { const f = P.app.workspace.getActiveFile(); if (f && f.extension === 'md' && !(id && f.path.indexOf((P.settings.folder || 'Chartroom Hub') + '/') === 0)) n = P.store.notes().find((x) => x.path === f.path) || null; } catch (e) { n = null; } }
  return { id, tab, note: n, label: a8PageLabel(id, tab, n) };
}
function a8PageLabel(id, tab, n) {
  if (id === 'library' && tab === 'views' && n) return 'Note view';
  const d = typeof PAGE_DEFS !== 'undefined' ? PAGE_DEFS.find((x) => x[0] === id) : null;
  return d ? d[1] : n ? 'Note' : 'Anywhere';
}
/* The file the "Current note" chip means: the note open in Chartroom's Note view, else the note open in the editor. */
function a8CurrentFile() {
  try { const p = a8Page(); if (p.note && p.note.file) return p.note.file; } catch (e) { /* fall through */ }
  try { const f = P.app.workspace.getActiveFile(); return f && f.extension === 'md' ? f : null; } catch (e) { return null; }
}

/* ----- dates, in the words people use ----- */
const A8_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const A8_MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const a8Add = (k, n) => { const d = new Date(k + 'T00:00:00'); d.setDate(d.getDate() + n); return key(d); };
/* One date and an optional time from a sentence, or null. `today` is injectable for tests. */
function a8Date(text, today) {
  const t = String(text || '').toLowerCase(), td = today || todayKey(); let day = '', m;
  const time = (() => { const x = /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/.exec(t) || /\bat\s+(\d{1,2})\s*(am|pm)\b/.exec(t); if (!x) return ''; if (x[2] === 'am' || x[2] === 'pm') { let hh = +x[1] % 12; if (x[2] === 'pm') hh += 12; return pad(hh) + ':00'; } return +x[1] < 24 && +x[2] < 60 ? pad(+x[1]) + ':' + x[2] : ''; })();
  if ((m = /\b(\d{4}-\d{2}-\d{2})\b/.exec(t)) && okDate(m[1])) day = m[1];
  else if (/\btoday\b|\btonight\b/.test(t)) day = td;
  else if (/\bday after tomorrow\b/.test(t)) day = a8Add(td, 2);
  else if (/\btomorrow\b/.test(t)) day = a8Add(td, 1);
  else if ((m = /\bin\s+(\d+|a|an|one|two|three|four|five|six|seven|ten)\s+(day|week|month)s?\b/.exec(t))) { const nn = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 }[m[1]] || +m[1]; day = m[2] === 'day' ? a8Add(td, nn) : m[2] === 'week' ? a8Add(td, nn * 7) : (() => { const d = new Date(td + 'T00:00:00'); d.setMonth(d.getMonth() + nn); return key(d); })(); }
  else if (/\bnext week\b/.test(t)) day = a8Add(td, 7);
  else if (/\bnext month\b/.test(t)) { const d = new Date(td + 'T00:00:00'); d.setMonth(d.getMonth() + 1); day = key(d); }
  else if ((m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:\s+(\d{4}))?/.exec(t)) || (m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/.exec(t))) {
    const dd = /^\d/.test(m[1]) ? +m[1] : +m[2], mo = A8_MON.indexOf(/^\d/.test(m[1]) ? m[2] : m[1]); let y = m[3] ? +m[3] : +td.slice(0, 4);
    let k = okDate(y + '-' + pad(mo + 1) + '-' + pad(dd)); if (k && !m[3] && k < td) k = okDate((y + 1) + '-' + pad(mo + 1) + '-' + pad(dd)); day = k;
  } else if ((m = /\b(?:(next|this|on)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/.exec(t))) {
    const want = A8_DAYS.findIndex((x) => x.indexOf(m[2].slice(0, 3)) === 0), cur = new Date(td + 'T00:00:00').getDay(); let add = (want - cur + 7) % 7; if (add === 0) add = 7; if (m[1] === 'next' && add < 7) add += 7;
    day = a8Add(td, add);
  }
  return day ? { day, time } : null;
}
/* "remind me 7 days and 1 day before", "a week before" -> "7d, 1d" */
function a8Leads(text) {
  const t = String(text || '').toLowerCase(), out = [], re = /(\d+|a|one|two|three)\s*(minute|min|hour|hr|day|week|wk)s?\s*(?:and\s*)?(?=.*before)|(\d+)\s*(d|h|w)\b(?=.*before)/g; let m;
  const u = { minute: 'min', min: 'min', hour: 'h', hr: 'h', day: 'd', week: 'w', wk: 'w' };
  while ((m = re.exec(t))) { if (m[1]) out.push(({ a: 1, one: 1, two: 2, three: 3 }[m[1]] || +m[1]) + u[m[2]]); else out.push(m[3] + m[4]); }
  return Array.from(new Set(out)).join(', ');
}

/* ----- the registry: one place to say what the agent can do ----- */
function a8Strip(text) { return String(text || '').replace(/^\s*(?:please|hey|ok|okay)[, ]+/i, '').replace(/\s+/g, ' ').trim(); }
const A8_TOOLS = {
  suggest_properties: { label: 'suggest_properties', desc: 'Suggest missing properties (categories, type, topics) for the current note, from the user\'s rulebook', needsNote: true, model: true, write: true,
    match: (t) => /\b(suggest|recommend|propose|fix|fill(?: in)?|tidy|improve|add|find)\b[^.?!]{0,40}\b(propert(?:y|ies)|metadata|categor(?:y|ies)|topics?)\b|\bproperties (?:for|of|on) (?:this|the|my|that) note\b|\btidy (?:up )?this note\b|\b(?:categori[sz]e|classify) this note\b/i.test(t) && !/\b(set|change|make)\b[^.]{0,30}\bto\b/i.test(t) },
  suggest_links: { label: 'suggest_links', desc: 'Suggest [[links]] for named people, places, organisations, topics and projects in the current note', needsNote: true, write: true,
    match: (t) => /\b(suggest|find|propose|add|show|check|make)\b[^.?!]{0,30}\b(wiki ?links?|links?|backlinks?|\[\[)/i.test(t) && /\b(note|this|here|page|wiki|links? (?:for|to|in))\b/i.test(t) || /\bwiki ?links?\b/i.test(t) || /\blink (?:this|the|my) note\b/i.test(t) },
  add_reminder: { label: 'add_reminder', desc: 'Put a reminder date (remind, remind_before) on a note', needsNote: true, write: true,
    match: (t) => /\bremind me\b|\bset (?:a |the )?reminder\b|\badd (?:a )?reminder\b|\breminder (?:for|on|to)\b/i.test(t) },
  add_task: { label: 'add_task', desc: 'Add a task to the queue (Ready.md), optionally with a due date', write: true,
    match: (t) => /^(?:add|create|new|make)\s+(?:a\s+|an\s+)?(?:task|to-?do)\b/i.test(t) || /^(?:todo|to-do|task)\s*[:-]/i.test(t) || /\badd\b.{1,80}\bto (?:my )?(?:tasks?|to-?do|queue|ready)\b/i.test(t) },
  create_note_from_chat: { label: 'create_note_from_chat', desc: 'Create a new note from this conversation', write: true,
    match: (t) => /\b(?:save|turn|make|create|write)\b[^.?!]{0,30}\b(?:chat|conversation|this|that|answer|reply)\b[^.?!]{0,25}\b(?:as |into |to |in )?(?:a )?(?:new )?note\b|\bnew note from (?:this|the) (?:chat|conversation)\b|\bcreate (?:a )?note (?:called|named|titled)\b/i.test(t) },
  set_next_meet: { label: 'set_next_meet', desc: 'Set next_meet (a planned meeting date) on a person\'s note', write: true,
    match: (t) => /\bnext[_ ]meet\b|\bplan(?:ned)?(?: to)? meet(?:ing)?\b|\b(?:meet|meeting|catch up|see|lunch|coffee|dinner) with\b[^.?!]{0,40}\b(?:on|next|tomorrow|this|in)\b|\bi(?:'m| am| will|'ll)? (?:meeting|meet|seeing|see)\b[^.?!]{0,40}\b(?:on|next|tomorrow|this|in)\b/i.test(t) },
  set_property: { label: 'set_property', desc: 'Set one allowed property (remind, remind_before, next_meet, project, type, categories) on a note. Never tags', needsNote: true, write: true,
    match: (t) => !/^(?:please )?(?:set|change|update|make)\s+(?:a|an|my|your|our|the alarm|alarm|timer)\b/i.test(t) && (/^(?:please )?(?:set|change|make|update)\b[^.?!]{0,40}\b(?:propert\w*|project|type|categor\w*|tags?|remind\w*|next_meet|status|topics?|cssclass\w*|aliases)\b[^.?!]{0,40}\b(?:to|as|=)\b/i.test(t) || /^(?:please )?(?:set|update)\s+(?:the\s+)?[\w_ -]{2,30}?\s+(?:property\s+)?(?:of [^.]{0,40}?\s+)?(?:to|=)\s+\S/i.test(t)) },
  find_in_vault: { label: 'find_in_vault', desc: 'Search the vault and list the matching notes (no AI needed)', read: true,
    match: (t) => /^(?:please )?(?:find|search(?: for)?|look up|show me|list)\s+(?:all\s+)?(?:my\s+)?(?:notes?|everything|files?)\b/i.test(t) },
  ask_vault: { label: 'ask_vault', desc: 'Answer a question from the user\'s notes (uses the model, cites notes)', read: true, model: true,
    match: (t) => /\b(?:in my vault|my notes|what (?:have|did) i (?:write|written|decide|decided|say|said)|notes? about|according to my notes)\b/i.test(t) },
  log_life: { label: 'log_life', desc: 'Log workouts, money, body numbers, lists, reminders or where things are (the Life engine)', write: true, match: () => false }
};
/* Rules first. Returns { tool, why } or null. Looks at the typed text only. */
function a8RouteRules(text) {
  const t = a8Strip(text); if (!t) return null;
  const order = ['suggest_links', 'suggest_properties', 'set_next_meet', 'add_reminder', 'set_property', 'create_note_from_chat', 'add_task', 'find_in_vault', 'ask_vault'];
  for (const id of order) { try { if (A8_TOOLS[id].match(t)) return { tool: id, via: 'rules' }; } catch (e) { /* next */ } }
  return null;
}
/* A message the rules did not recognise but that talks about doing something to a note. Only these cost a model call. */
const a8Ambiguous = (t) => String(t || '').length >= 14 && /\b(propert|link|remind|task|note|meet|due|tags?|categor|topic|project|type)\b/i.test(t) && !/\?\s*$/.test(t);
/* The classifier prompt holds the user's words and the tool list. Nothing from any note. */
function a8ClassifyPrompt(text, page) {
  const tools = Object.keys(A8_TOOLS).map((id) => '- ' + id + ': ' + A8_TOOLS[id].desc).join('\n');
  return { system: 'You choose which tool should handle the user\'s message. Reply with ONE line of JSON only: {"tool":"<id>","why":"<a few words>"}. Use {"tool":"none"} if no tool fits.\nTools:\n' + tools + '\nThe user is on the page: ' + (page && page.label || 'unknown') + (page && page.note ? ' with a note open' : '') + '. Choose only from the user\'s own message.', messages: [{ role: 'user', content: String(text).slice(0, 600) }] };
}
async function a8Route(text, page, o) {
  const r = a8RouteRules(text); if (r) return r;
  if (o && typeof o.classify === 'function' && a8Ambiguous(text)) {
    try { const out = await o.classify(a8ClassifyPrompt(text, page)), v = a8Json(String(out || '').replace(/^[^{]*/, '').replace(/[^}]*$/, '')); if (v && typeof v.tool === 'string' && Object.prototype.hasOwnProperty.call(A8_TOOLS, v.tool) && v.tool !== 'log_life') return { tool: v.tool, via: 'model', why: String(v.why || '').slice(0, 60) }; } catch (e) { /* the rules and the default carry on */ }
  }
  return { tool: '', via: 'default' };
}
async function a8ModelClassify(prompt) {
  const mod = (P.modules() || [])[0] || { model: '' }, eff = effectiveModel(mod);
  if (!P.getKey(eff.provider) && !(PROVIDERS[eff.provider] && PROVIDERS[eff.provider].keyless)) return '';
  const fast = resolveModel(P.settings, eff.provider, 'fast');
  const r = await c1Call({ provider: eff.provider, model: fast, apiKey: P.getKey(eff.provider), system: prompt.system, messages: prompt.messages, retries: 0, fallback: '' });
  return r.text;
}

/* ----- finding the note a request is about ----- */
function a8NoteFor(text, page) {
  const t = String(text || '');
  const quoted = /["“]([^"”]{2,80})["”]/.exec(t) || /\b(?:for|on|to|in|about)\s+(?:the note\s+)?(?:called|named|titled)\s+(.{2,80}?)(?:\s+(?:on|to|before|at)\b|[.?!]|$)/i.exec(t);
  if (quoted) { const n = P.store.findNote(quoted[1].trim()); if (n) return n; }
  if (/\b(this|current|open|here|that)\b/i.test(t) || !/\b(?:note|about)\b\s+[A-Z"]/.test(t)) { if (page && page.note) return page.note; }
  const named = a8NamedNote(t); return named || (page && page.note) || null;
}
/* A note whose full title appears in the text (longest first). Titles shorter than 4 characters are ignored. */
function a8NamedNote(t) {
  const low = String(t || '').toLowerCase(); let best = null;
  P.store.notes().forEach((n) => { const x = n.t.toLowerCase(); if (x.length >= 4 && low.indexOf(x) >= 0 && (!best || x.length > best.t.length)) best = n; });
  return best;
}
/* People whose full name, or first name when it is the only word typed, appears in the text. */
function a8PeopleIn(t) {
  const low = ' ' + String(t || '').toLowerCase().replace(/[^\p{L}\p{N}' -]/gu, ' ') + ' ', ps = P.store.notes().filter((n) => { try { return isPerson(n); } catch (e) { return false; } });
  const full = ps.filter((n) => low.indexOf(' ' + n.t.toLowerCase() + ' ') >= 0);
  if (full.length) { const L = Math.max.apply(null, full.map((n) => n.t.length)); return full.filter((n) => n.t.length === L); }
  return ps.filter((n) => { const f = n.t.toLowerCase().split(/\s+/)[0]; return f.length >= 3 && low.indexOf(' ' + f + ' ') >= 0; });
}

/* ----- what each local tool builds. Each returns { text, changes?, links?, steps } ----- */
const a8Fields = (c, fields) => { c.fields = fields; return c; };
async function a8DoAddReminder(text, page) {
  const n = a8NoteFor(text, page), w = a8Date(text);
  if (!n) return { text: 'Which note should the reminder go on? Open the note, or say "remind me about <note title> on 24 Nov".', steps: ['looked for a note: none open'] };
  if (!w) return { text: 'When should I remind you about "' + n.t + '"? For example: "remind me on 24 Nov", "tomorrow" or "in 3 days".', steps: ['target: ' + n.t, 'no date found'] };
  const lead = a8Leads(text), cur = n.x && n.x.remind ? n.x.remind[0] : '', curLead = n.x && n.x.remind_before ? n.x.remind_before.join(', ') : '';
  const c = a8Fields({ op: 'a8remind', a8: true, n, date: w.day, time: w.time, before: lead || curLead, was: cur, wasBefore: curLead, state: 'pending' }, [{ k: 'date', l: 'Date', t: 'date' }, { k: 'time', l: 'Time (optional)', t: 'time' }, { k: 'before', l: 'Remind before (3d, 1w)', t: 'text' }]);
  return { text: 'I can put a reminder on "' + n.t + '" for ' + shortDate(w.day) + (w.time ? ' at ' + w.time : '') + '. It changes only the properties remind and remind_before on that note, after you approve.', changes: [c], steps: ['target: ' + n.t, 'date: ' + w.day + (w.time ? ' ' + w.time : '') + (lead ? ', lead ' + lead : '')], proposed: 1 };
}
async function a8DoAddTask(text) {
  let body = a8Strip(text).replace(/^(?:add|create|new|make)\s+(?:a\s+|an\s+)?(?:task|to-?do)\s*(?:to|for|called|named|:|-)?\s*/i, '').replace(/^(?:todo|to-do|task)\s*[:-]\s*/i, '').replace(/\s+to (?:my )?(?:tasks?|to-?do|queue|ready)(?: list)?\s*$/i, '').replace(/^add\s+/i, '');
  const w = a8Date(body), due = w ? w.day : ''; if (w) body = body.replace(/\s*\b(?:due|by|on|before)\s+(?:\d{4}-\d{2}-\d{2}|tomorrow|today|next \w+|(?:this )?(?:mon|tue|wed|thu|fri|sat|sun)\w*|\d{1,2}(?:st|nd|rd|th)? \w+|\w+ \d{1,2}(?:st|nd|rd|th)?)\b/i, '').replace(/\s+/g, ' ').trim();
  body = body.replace(/[.\s]+$/, '').trim();
  if (!body) return { text: 'What is the task? For example: "add task email Priya about the venue by Friday".', steps: ['no task text'] };
  const c = a8Fields({ op: 'task', a8: true, text: body.charAt(0).toUpperCase() + body.slice(1), min: 30, energy: 'med', tag: 'prep', start: '', section: 'Prep', due, state: 'pending' }, [{ k: 'text', l: 'Task', t: 'text' }, { k: 'due', l: 'Due date (optional)', t: 'date' }]);
  return { text: 'I can add this to your task queue' + (due ? ', due ' + shortDate(due) : '') + '. Nothing is written until you approve.', changes: [c], steps: ['task text: ' + body.slice(0, 40), due ? 'due ' + due : 'no due date'], proposed: 1 };
}
async function a8DoCreateNote(text, chat) {
  const msgs = (chat && chat.msgs || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && String(m.display || m.content || '').trim());
  const prior = msgs.slice(0, -1); /* the last user message is this request itself */
  if (!prior.length) return { text: 'There is nothing in this chat to save yet. Ask something first, then say "save this chat as a note".', steps: ['no earlier messages'] };
  const named = /\b(?:called|named|titled)\s+["“]?([^"”\n.]{2,80})/i.exec(text), firstUser = prior.find((m) => m.role === 'user'), title = (named ? named[1].trim() : String(firstUser ? firstUser.content : 'Chat').replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)) || 'Assistant ' + todayKey();
  const body = prior.map((m) => (m.role === 'user' ? '**You:** ' : '**Assistant:** ') + String(m.display || m.content || '').trim()).join('\n\n');
  const c = a8Fields({ op: 'note', a8: true, title, category: categoryGuess('Thoughts'), status: '', body, state: 'pending' }, [{ k: 'title', l: 'Note title', t: 'text' }]);
  return { text: 'I can save this conversation as a new note called "' + title + '". It is a new file; no existing note is touched.', changes: [c], steps: ['read ' + prior.length + ' chat messages', 'new note: ' + title], proposed: 1 };
}
async function a8DoNextMeet(text, page) {
  let ps = a8PeopleIn(text); const w = a8Date(text);
  if (!ps.length && page && page.note) { try { if (isPerson(page.note)) ps = [page.note]; } catch (e) { /* not a person note */ } }
  if (!ps.length) return { text: 'Who do you plan to meet? Say a name that has a note in People, for example "plan to meet Priya on Friday".', steps: ['no person found'] };
  if (!w) return { text: 'When do you plan to meet ' + ps[0].t + '? For example "next Friday" or "5 Dec".', steps: ['person: ' + ps[0].t, 'no date found'] };
  const first = ps[0], cur = first.x && first.x.next_meet ? first.x.next_meet[0] : '';
  const c = a8Fields({ op: 'a8meet', a8: true, n: first, date: w.day, was: cur, choices: ps.length > 1 ? ps : null, state: 'pending' }, [{ k: 'date', l: 'Planned date', t: 'date' }]);
  if (ps.length > 1) c.pickNote = 0;
  return { text: ps.length > 1 ? 'More than one person matches. Pick who you mean on the card, then approve.' : 'I can set next_meet on ' + first.t + '\'s note to ' + shortDate(w.day) + '. It shows under Coming up from three days before.', changes: [c], steps: ['person: ' + first.t + (ps.length > 1 ? ' (+' + (ps.length - 1) + ' more)' : ''), 'date: ' + w.day], proposed: 1 };
}
async function a8DoSetProperty(text, page) {
  const m = /\b(?:set|change|make|update)\s+(?:the\s+)?(?:property\s+)?["']?([\w -]{2,30}?)["']?\s+(?:property\s+)?(?:of|on|for)?\s*(?:this note|the note|it|[^.]*?)?\s*\b(?:to|as|=)\s+(.+?)\s*$/i.exec(a8Strip(text));
  if (!m) return { text: 'Say it like "set project to Plateful". I can set: ' + A8_PROP_ALLOW.join(', ') + '.', steps: ['could not read a property and a value'] };
  const raw = m[1].replace(/\b(the|of|on|for|this|note|property)\b/gi, '').trim(), k = a8PropKey(raw), val = m[2].replace(/^["'“]|["'”.]+$/g, '').trim(), n = a8NoteFor(text, page);
  if (/^tags?$/i.test(raw) || k === 'tags' || k === 'tag') return { changes: [a8NoneCard('Property', 'I could not do this: Chartroom never changes tags. Nothing was written.')], text: 'I did not change anything.', steps: ['property: tags', 'not allowed'] };
  if (!a8PropAllowed(k)) return { changes: [a8NoneCard('Property', 'I could not do this: I may only set ' + A8_PROP_ALLOW.join(', ') + ' from the assistant, and "' + raw + '" is not one of them. Nothing was written.')], text: 'I did not change anything.', steps: ['property: ' + raw, 'not on the allowed list'] };
  if (!n) return { text: 'Which note? Open it, or add "on <note title>".', steps: ['no note'] };
  if (k === 'type' || k === 'categories') {
    const x = c1ParseChange({ op: 'props', note: n.t, set: { [k]: [val] }, why: 'You asked for it' });
    return x ? { text: 'I can set ' + k + ' on "' + n.t + '" after your rulebook checks it.', changes: [Object.assign(x, { a8: true })], steps: ['target: ' + n.t, k + ' = ' + val + ' (checked against your rulebook)'], proposed: 1 } : { changes: [a8NoneCard('Property', 'Nothing to do for "' + n.t + '": ' + k + ' already has that value, or your rulebook does not allow "' + val + '".')], text: 'I did not change anything.', steps: ['target: ' + n.t, 'rulebook said no'] };
  }
  const c = a8Fields({ op: 'a8set', a8: true, n, prop: k, value: k === 'remind' ? ((a8Date(val) || {}).day || val) : val, was: n.x && n.x[k] ? n.x[k].join(', ') : '', state: 'pending' }, [{ k: 'value', l: k, t: k === 'remind' || k === 'next_meet' ? 'date' : 'text' }]);
  return { text: 'I can set ' + k + ' on "' + n.t + '". Only that one property changes.', changes: [c], steps: ['target: ' + n.t, k + ' = ' + c.value], proposed: 1 };
}
async function a8DoFind(text) {
  const q = a8Strip(text).replace(/^(?:please )?(?:find|search(?: for)?|look up|show me|list)\s+(?:all\s+)?(?:my\s+)?(?:notes?|everything|files?)\s*(?:about|on|with|mentioning|that mention|containing|for)?\s*/i, '').trim();
  if (!q) return { text: 'What should I look for? For example "find notes about venues".', steps: ['no search words'] };
  await P.search.ensure(); const r = runSearch(q, { natural: true, any: true, limit: 8 }), hits = r.hits.filter((x) => c1Visible(x.n));
  if (!hits.length) return { text: 'No notes match "' + q + '".', steps: ['searched for "' + q + '"', 'found 0'] };
  return { text: 'I found ' + hits.length + (hits.length === 1 ? ' note' : ' notes') + ' for "' + q + '":\n\n' + hits.map((x) => '- [[' + x.n.t + ']]' + (x.n.pc ? ' · ' + x.n.pc : '')).join('\n'), steps: ['searched for "' + q + '"', 'found ' + hits.length] };
}

/* ----- the cards these tools make: how they look, and how they write ----- */
Object.assign(C1_OPLABEL, { a8none: 'Could not do this', a8remind: 'Reminder', a8meet: 'Plan to meet', a8set: 'Property' });
function a8Lines(c) {
  if (c.op === 'a8none') return [['c', /^I could not/i.test(c.reason) ? c.reason : 'I could not do this: ' + c.reason]];
  if (c.op === 'a8remind') return [['c', '  ' + c.n.t], ['d', '- remind: ' + (c.was || '(none)') + (c.wasBefore ? '   remind_before: ' + c.wasBefore : '')], ['a', '+ remind: ' + c.date + (c.time ? ' ' + c.time : '')]].concat(c.before ? [['a', '+ remind_before: ' + c.before]] : []);
  if (c.op === 'a8meet') return [['c', '  ' + c.n.t], ['d', '- next_meet: ' + (c.was || '(none)')], ['a', '+ next_meet: ' + c.date]];
  if (c.op === 'a8set') return [['c', '  ' + c.n.t], ['d', '- ' + c.prop + ': ' + (c.was || '(none)')], ['a', '+ ' + c.prop + ': ' + c.value]];
  return [['c', String(c.op)]];
}
async function a8Apply(c) {
  if (c.op === 'a8none') return async () => {};
  if (c.op === 'a8remind') {
    if (!okDate(c.date)) throw new Error('Choose a valid date first.');
    const ls = c.before ? f1Leads(c.before) : [], leadTxt = c.before ? String(c.before).split(/[,;]/).map((x) => x.trim()).filter(Boolean) : [];
    if (c.before && !ls.length) throw new Error('"Remind before" should look like 3d, 2h or 1w.');
    const undo = await f1SetProps(c.n, { remind: c.date + (c.time ? ' ' + c.time : ''), remind_before: leadTxt.length > 1 ? leadTxt : leadTxt[0] || '' });
    return async () => { await undo(); };
  }
  if (c.op === 'a8meet') {
    if (!okDate(c.date)) throw new Error('Choose a valid date first.');
    const n = c.choices && c.choices[c.pickNote || 0] ? c.choices[c.pickNote || 0] : c.n;
    const undo = await f1SetProps(n, { next_meet: c.date }); try { if (typeof pplTouch === 'function') pplTouch(); } catch (e) { /* the page catches up */ }
    return async () => { await undo(); try { if (typeof pplTouch === 'function') pplTouch(); } catch (e) { /* the page catches up */ } };
  }
  if (c.op === 'a8set') {
    const k = a8PropKey(c.prop);
    if (!a8PropAllowed(k) || k === 'type' || k === 'categories') throw new Error('Chartroom may not set "' + c.prop + '" from the assistant. Nothing was written.');
    let v = String(c.value == null ? '' : c.value).trim(); if ((k === 'remind' || k === 'next_meet') && !f1When(v)) throw new Error('"' + v + '" is not a date. Use 2026-11-24 or 2026-11-24 14:30.');
    if (k === 'remind_before' && v && !f1Leads(v).length) throw new Error('"Remind before" should look like 3d, 2h or 1w.');
    return await f1SetProps(c.n, { [k]: v });
  }
  throw new Error('Unknown card.');
}

/* ----- editing a card before approving ----- */
function a8CardBits(c, rerender) {
  if (!c.fields || c.state !== 'pending' || !c.a8) return { btn: null, editor: null };
  const btn = h('button', { class: 'hub-btn', text: c.editing ? 'Done editing' : 'Edit', 'data-tip': 'Change the details on this card before you approve it', onclick: () => { c.editing = !c.editing; rerender(); } });
  if (!c.editing) return { btn, editor: null };
  const ed = h('div', { class: 'v8a-edit' });
  c.fields.forEach((f) => { const inp = h('input', { type: f.t === 'date' ? 'date' : f.t === 'time' ? 'time' : 'text', class: 'hub-askin', value: c[f.k] == null ? '' : String(c[f.k]), 'aria-label': f.l, onchange: (e) => { c[f.k] = e.target.value.trim(); rerender(); } }); ed.append(h('label', { class: 'hub-fld2' }, h('span', { text: f.l }), inp)); });
  if (c.choices && c.choices.length > 1) ed.append(h('label', { class: 'hub-fld2' }, h('span', { text: 'Which person' }), h('select', { class: 'hub-askin', 'aria-label': 'Which person', onchange: (e) => { c.pickNote = +e.target.value; c.n = c.choices[c.pickNote]; c.was = c.n.x && c.n.x.next_meet ? c.n.x.next_meet[0] : ''; rerender(); } }, c.choices.map((p, i) => h('option', { value: String(i), selected: (c.pickNote || 0) === i ? true : null, text: p.t + (p.f ? ' (' + p.f + ')' : '') })))));
  return { btn, editor: ed };
}
