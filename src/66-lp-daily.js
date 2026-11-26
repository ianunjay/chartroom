/* ---------- LP: how the engine's lines look in a Daily note (prefix lp) ----------
   A line the Life engine writes looks like:   - 08:30 · Breakfast · 2 × Dosa [kcal:: 300] [protein:: 8] ^l-k3f9a
   Reading view: a markdown post-processor turns each [key:: value] into a small chip, hides the block id, and styles the day-total line.
   Live preview: a small editor extension marks the same pieces with CSS classes (the text itself is never changed, so editing still works).
   Both degrade gracefully: without them the line is just readable text. Only lines that look like engine lines are touched. */
const LP_KNOWN = ['kcal', 'protein', 'carbs', 'fat', 'amount', 'category', 'sets', 'volume', 'top', 'value', 'est', 'place', 'reps', 'weight'];
const LP_FLD_RE = /\[([A-Za-z][\w-]*)::[ \t]*([^\]\n]*?)[ \t]*\]/g;
const LP_BID_RE = /[ \t]*\^[lt]-[a-z0-9]{2,16}[ \t]*$/i;
const LP_UNIT = { kcal: ' kcal', protein: ' g protein', carbs: ' g carbs', fat: ' g fat', sets: ' sets', volume: ' kg volume', top: ' kg top', reps: ' reps', weight: ' kg' };
/* Is this the text of an engine line? A "·" separated line with at least one known field, or one that ends in an engine block id. */
function lpIsEngineLine(text) {
  const t = lpS(text); if (t.indexOf('·') < 0 && !LP_BID_RE.test(t)) return false;
  if (/\^[lt]-[a-z0-9]{2,16}\s*$/i.test(t)) return true;
  LP_FLD_RE.lastIndex = 0; let m;
  while ((m = LP_FLD_RE.exec(t))) { if (LP_KNOWN.indexOf(m[1].toLowerCase()) >= 0) { LP_FLD_RE.lastIndex = 0; return true; } }
  return false;
}
/* The engine's day-total line: its label is "Total" or "Day total", or its block id says so. */
function lpIsTotalLine(t) {
  const s = lpS(t).replace(/^\s*(?:[-*+]\s+)?(?:\[.\]\s*)?/, ''), parts = s.split('·').map((x) => x.trim()), label = /^\d{1,2}:\d{2}$/.test(parts[0]) ? parts[1] : parts[0];
  return /^(?:day\s+)?totals?\b/i.test(label || '') || /\^l-(?:total|day)[a-z0-9]*\s*$/i.test(s) || /\^t-[a-z]+\s*$/i.test(s);
}
/* Pure scan of one line: where the chips and the id are. Used by both views, so they agree. */
function lpScanLine(text) {
  const t = lpS(text), out = { engine: lpIsEngineLine(t), total: false, fields: [], bid: null };
  if (!out.engine) return out;
  out.total = lpIsTotalLine(t);
  LP_FLD_RE.lastIndex = 0; let m;
  while ((m = LP_FLD_RE.exec(t))) { const k = m[1].toLowerCase(); if (LP_KNOWN.indexOf(k) >= 0) out.fields.push({ from: m.index, to: m.index + m[0].length, key: k, val: m[2] }); }
  const b = LP_BID_RE.exec(t); if (b) out.bid = { from: b.index, to: b.index + b[0].length };
  return out;
}
/* The words a chip shows. A zero or an empty value is not shown at all. */
function lpFieldText(key, val) {
  const v = lpS(val).trim(); if (!v) return '';
  if (key === 'est') return lpN(v) ? '~ estimated' : '';
  if (key === 'amount') return lpCur() + lpFmt(lpN(v), Math.abs(lpN(v)) < 100 ? 2 : 0).replace(/\.00$/, '');
  if (key === 'place') return '@ ' + v;
  if (key === 'value') return v;
  if (LP_UNIT[key] != null) return lpFmt(lpN(v)) + LP_UNIT[key];
  return v;
}
function lpChipEl(f) {
  const txt = lpFieldText(f.key, f.val); if (!txt) return null;
  return h('span', { class: 'hub-lp-fld', 'data-k': f.key, title: '[' + f.key + ':: ' + f.val + ']' }, txt);
}
/* Reading view. el is a rendered block; the text of each list item is rebuilt around its text nodes only, links and other elements stay as they are. */
function lpDecorate(el) {
  if (!el || !el.querySelectorAll) return;
  const items = el.querySelectorAll('li, p');
  items.forEach((li) => {
    if (li.getAttribute('data-lp') || (li.closest && li.closest('pre, code'))) return;
    const own = lpOwnText(li); if (!own) return;
    const scan = lpScanLine(own); if (!scan.engine) return;
    li.setAttribute('data-lp', '1'); li.classList.add('hub-lp-eline'); if (scan.total) li.classList.add('hub-lp-total');
    const nodes = [], walk = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 3) nodes.push(c); else if (c.nodeType === 1 && !/^(UL|OL|CODE|PRE)$/.test(c.tagName) && !c.classList.contains('hub-lp-fld') && !c.classList.contains('hub-lp-bid')) walk(c); });
    walk(li);
    nodes.forEach((tn) => {
      let text = tn.nodeValue, frag = null, last = 0, m; LP_FLD_RE.lastIndex = 0;
      const parts = [];
      while ((m = LP_FLD_RE.exec(text))) { const k = m[1].toLowerCase(); if (LP_KNOWN.indexOf(k) < 0) continue; parts.push({ from: m.index, to: m.index + m[0].length, f: { key: k, val: m[2].trim() } }); }
      const bid = LP_BID_RE.exec(text);
      if (!parts.length && !bid) return;
      frag = activeDocument.createDocumentFragment();
      parts.forEach((p) => { if (p.from > last) frag.append(activeDocument.createTextNode(text.slice(last, p.from))); const c = lpChipEl(p.f); if (c) frag.append(activeDocument.createTextNode(' '), c); last = p.to; });
      const endAt = bid ? bid.index : text.length;
      if (endAt > last) frag.append(activeDocument.createTextNode(text.slice(last, endAt)));
      if (bid) frag.append(h('span', { class: 'hub-lp-bid', 'aria-hidden': 'true', text: text.slice(bid.index) }));
      tn.replaceWith(frag);
    });
  });
}
/* The text that belongs to this item itself, not to a nested list under it. */
function lpOwnText(li) {
  let s = ''; li.childNodes.forEach((c) => { if (c.nodeType === 3) s += c.nodeValue; else if (c.nodeType === 1 && !/^(UL|OL)$/.test(c.tagName)) s += c.textContent; });
  return s;
}
/* Live preview. Returns [{ from, to, cls, line }] for a document line at an offset; pure, so it is tested without CodeMirror. */
function lpCmMarks(text, offset) {
  const s = lpScanLine(text), out = []; if (!s.engine) return out;
  out.push({ from: offset, to: offset, line: true, cls: 'hub-lp-eline' + (s.total ? ' hub-lp-total' : '') });
  s.fields.forEach((f) => out.push({ from: offset + f.from, to: offset + f.to, cls: 'hub-lp-fld hub-lp-fldlp', key: f.key }));
  if (s.bid) out.push({ from: offset + s.bid.from, to: offset + s.bid.to, cls: 'hub-lp-bid hub-lp-bidlp' });
  return out;
}
function lpEditorExtension() {
  let V; try { V = require('@codemirror/view'); } catch (e) { return null; }
  const { ViewPlugin, Decoration } = V; if (!ViewPlugin || !Decoration) return null;
  const build = (view) => {
    const ranges = [], seen = new Set();
    try {
      for (const r of view.visibleRanges) { let pos = r.from; while (pos <= r.to) { const ln = view.state.doc.lineAt(pos); if (!seen.has(ln.from)) { seen.add(ln.from); lpCmMarks(ln.text, ln.from).forEach((m) => { ranges.push(m.line ? Decoration.line({ class: m.cls }).range(m.from) : Decoration.mark({ class: m.cls }).range(m.from, m.to)); }); } pos = ln.to + 1; } }
      return Decoration.set(ranges, true);
    } catch (e) { return Decoration.none; }
  };
  return ViewPlugin.fromClass(class { constructor(view) { this.decorations = build(view); } update(u) { if (u.docChanged || u.viewportChanged) this.decorations = build(u.view); } }, { decorations: (v) => v.decorations });
}
function lpDailyBoot() {
  try { if (typeof P.registerMarkdownPostProcessor === 'function') P.registerMarkdownPostProcessor((el) => { try { lpDecorate(el); } catch (e) { console.error(NAME() + ' Daily note view failed', e); } }); } catch (e) { console.error(NAME() + ' could not register the Daily note view', e); }
  try { const ext = lpEditorExtension(); if (ext && typeof P.registerEditorExtension === 'function') P.registerEditorExtension(ext); } catch (e) { /* reading view still works */ }
}
