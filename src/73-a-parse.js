/* ---------- reading a model reply that proposes changes, however it was wrapped (prefix a8) ----------
   A model may answer with: a ```hub-changes fence, a plain or json fence, a bare JSON array, a bare object {"op":...}, a whole-message
   object {"hub-changes":[...]}, several objects one after another, JSON after a word like "hub-changes:", or JSON that was cut off.
   Everything that parses to operations is lifted out of the text and shown as change cards. JSON is NEVER left in the reply text.
   Pure functions: no vault access, so they are tested directly. */
const A8_CONTAINER = /^(hub[-_\s]?changes|changes|ops|operations|proposals?|actions|updates)$/i;
const A8_OP_ALIAS = { cards: 'card', property: 'prop', properties: 'props', create_note: 'note', new_note: 'note', 'create-note': 'note', add_task: 'task', 'add-task': 'task', new_task: 'task', create_task: 'task', set_status: 'status', change_status: 'status', archive_inbox: 'archive', append_text: 'append', edit_text: 'edit' };
const a8OpName = (o) => { const v = o && (typeof o.op === 'string' ? o.op : typeof o.operation === 'string' ? o.operation : ''); const k = String(v || '').trim().toLowerCase(); return A8_OP_ALIAS[k] || k; };
const a8IsOp = (o) => !!(o && typeof o === 'object' && !Array.isArray(o) && a8OpName(o));
/* JSON.parse with a few forgiving retries: trailing commas, curly quotes, a leading "json" label, a BOM. */
function a8Json(s) {
  s = String(s == null ? '' : s).replace(/^\uFEFF/, '').trim();
  if (!s) return undefined;
  const tries = [s, s.replace(/,(\s*[}\]])/g, '$1'), s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/,(\s*[}\]])/g, '$1')];
  for (const t of tries) { try { return JSON.parse(t); } catch (e) { /* next */ } }
  return undefined;
}
/* Closes an unfinished JSON text (a reply cut off by a length limit): open string, then brackets. Returns '' when it is hopeless. */
function a8Repair(s) {
  const st = []; let inStr = false, esc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{' || c === '[') st.push(c); else if (c === '}' || c === ']') st.pop();
  }
  if (!st.length && !inStr) return '';
  let out = s.replace(/[\s,:]+$/, ''); if (inStr) out += '"';
  out = out.replace(/,\s*"[^"]*"\s*:?\s*$/, ''); /* a key that never got its value */
  while (st.length) out += st.pop() === '{' ? '}' : ']';
  return out.replace(/,(\s*[}\]])/g, '$1');
}
/* Operations inside a parsed value: an array of ops, one op, or a container object ({"hub-changes":[...]}, {"changes":{...}}), at any depth up to 4. */
function a8OpsFrom(v, depth) {
  depth = depth || 0; if (depth > 4 || v == null) return [];
  if (typeof v === 'string') { const t = v.trim(); if (/^[[{]/.test(t)) { const p = a8Json(t); return p === undefined ? [] : a8OpsFrom(p, depth + 1); } return []; }
  if (Array.isArray(v)) { const out = []; v.forEach((x) => { if (a8IsOp(x)) out.push(x); else if (x && typeof x === 'object') out.push.apply(out, a8OpsFrom(x, depth + 1)); }); return out; }
  if (typeof v !== 'object') return [];
  if (a8IsOp(v)) return [v];
  const out = []; Object.keys(v).forEach((k) => { if (A8_CONTAINER.test(k) || (Object.keys(v).length === 1 && (Array.isArray(v[k]) || (v[k] && typeof v[k] === 'object')))) out.push.apply(out, a8OpsFrom(v[k], depth + 1)); });
  return out;
}
/* End index (exclusive) of the balanced JSON value that starts at i, or -1 when it never closes. */
function a8Balanced(t, i) {
  const st = []; let inStr = false, esc = false;
  for (let k = i; k < t.length; k++) {
    const c = t[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{' || c === '[') st.push(c); else if (c === '}' || c === ']') { st.pop(); if (!st.length) return k + 1; }
  }
  return -1;
}
const A8_HINT = /["'\u201C\u201D]op["'\u201C\u201D]\s*:|["'\u201C\u201D]operation["'\u201C\u201D]\s*:|hub[-_\s]?changes/i;
/* Splits a reply into prose and operations. { prose, ops, unreadable } where unreadable is true when something that looked like a change list could not be read. */
function a8ParseReply(reply) {
  const text = String(reply == null ? '' : reply);
  if (!A8_HINT.test(text)) return { prose: text.trim(), ops: [], unreadable: false };
  const spans = [], ops = [], code = []; let unreadable = false;
  const taken = (i, j) => spans.some((s) => i < s[1] && j > s[0]);
  /* 1. fences of any name */
  const fre = /```[ \t]*([\w-]*)[ \t]*\r?\n?([\s\S]*?)(?:```|$)/g; let m;
  while ((m = fre.exec(text))) {
    const body = m[2], lab = String(m[1] || '').toLowerCase(); if (!body.trim()) continue;
    let v = a8Json(body); if (v === undefined) { const r = a8Repair(body.trim()); if (r) v = a8Json(r); }
    const found = v === undefined ? [] : a8OpsFrom(v);
    if (found.length) { ops.push.apply(ops, found); spans.push([m.index, m.index + m[0].length]); }
    else if (lab && !/^(json|jsonc|json5|hub[-_]?changes)$/.test(lab)) code.push([m.index, m.index + m[0].length]); /* a js, python or other code block is an example, not a change list */
    else if (/^hub[-_]?changes$/.test(lab) || (v === undefined && A8_HINT.test(body) && /^(json|hub[-_]?changes)?$/.test(lab))) { unreadable = true; spans.push([m.index, m.index + m[0].length]); }
  }
  /* 2. JSON that is not inside a fence */
  for (let i = 0; i < text.length; i++) {
    const c = text[i]; if ((c !== '{' && c !== '[') || spans.some((s) => i >= s[0] && i < s[1]) || code.some((s) => i >= s[0] && i < s[1])) continue;
    const j = a8Balanced(text, i);
    if (j < 0) {
      /* never closes: a cut-off reply. Only treat it as changes when it clearly is one. */
      const tail = text.slice(i); if (!A8_HINT.test(tail.slice(0, 600)) || !/^[[{]\s*(?:[[{]|["'\u201C]?\w+["'\u201D]?\s*:)/.test(tail)) continue; /* a stray bracket in prose is not a cut-off change list */
      const r = a8Repair(tail), v = r ? a8Json(r) : undefined, found = v === undefined ? [] : a8OpsFrom(v);
      if (found.length) { ops.push.apply(ops, found); unreadable = true; } else unreadable = true;
      spans.push([i, text.length]); break;
    }
    const chunk = text.slice(i, j); if (!A8_HINT.test(chunk)) { i = j - 1; continue; }
    const v = a8Json(chunk), found = v === undefined ? [] : a8OpsFrom(v);
    const ls = text.lastIndexOf('\n', i - 1) + 1, le = text.indexOf('\n', j), before = text.slice(ls, i), after = text.slice(j, le < 0 ? text.length : le);
    if (found.length && /\w[ \t]+$/.test(before) && /^[ \t]+\w/.test(after) && !/\n/.test(chunk)) { i = j - 1; continue; } /* an example quoted inside a sentence, not a proposal */
    if (found.length) { ops.push.apply(ops, found); spans.push([i, j]); i = j - 1; }
    else if (v === undefined && /["'\u201C\u201D]op["'\u201C\u201D]\s*:/.test(chunk)) { unreadable = true; spans.push([i, j]); i = j - 1; }
  }
  if (!spans.length) return { prose: text.trim(), ops: [], unreadable: false };
  spans.sort((a, b) => a[0] - b[0]);
  let prose = '', at = 0; spans.forEach((s) => { if (s[0] >= at) { prose += text.slice(at, s[0]); at = s[1]; } else if (s[1] > at) at = s[1]; }); prose += text.slice(at);
  /* a label left behind: "hub-changes:", "Proposed changes (hub-changes)" , an empty fence pair */
  prose = prose.replace(/^[ \t]*(?:[#*_>\s-]*)(?:here (?:are|is) (?:the |my )?)?(?:proposed )?hub[-_\s]?changes[ \t]*:?[ \t*_]*$/gim, '').replace(/```\s*```/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return { prose, ops, unreadable };
}
/* Plain words for an operation Chartroom did not carry out. Never JSON. */
function a8WhyNot(op, raw) {
  const o = String(op || '').toLowerCase();
  if (o === 'card') return 'Recall cards were removed from Chartroom, so I did not make one. Nothing was written.';
  if (o === 'delete' || o === 'remove' || o === 'trash' || o === 'rename' || o === 'move') return 'Chartroom does not delete, rename or move your notes from the assistant. Nothing was written.';
  if (/tag/i.test(String(o)) || (raw && /\btags?\b/i.test(JSON.stringify(raw.set || raw.prop || '')))) return 'Chartroom never changes tags. Nothing was written.';
  return 'Chartroom does not have an action called "' + (o || 'unknown') + '", so nothing was written.';
}
/* The text to show for a saved or new assistant message: never raw JSON, even for chats saved before this fix. */
function a8Shown(m) {
  const t = String((m && (m.display || m.content)) || ''); if (!A8_HINT.test(t)) return t;
  const p = a8ParseReply(t); if (!p.ops.length && !p.unreadable) return t;
  return p.prose || (p.ops.length ? 'I proposed ' + p.ops.length + (p.ops.length === 1 ? ' change' : ' changes') + '. Proposals are not kept after a restart; ask again to see them.' : 'I could not read the changes I proposed. Nothing was written.');
}
