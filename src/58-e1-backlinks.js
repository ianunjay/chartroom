/* ---------- Backlinks card, version 2 (prefix bl)
   Splits what links to a note by KIND: sentences that mention it (with context), property links (grouped like Tana fields, collapsed),
   plain-text mentions (on demand), and related notes. Hub notes get a summary with filters, search, sort and paging.
   Cheap: one reverse index per metadata generation, no text reads for classification, text read only for what is on screen. Never writes to a note. ---------- */
const BL = { gen: 0, rev: null, revGen: -1, res: new Map(), txt: new Map(), unl: new Map(), relIdx: null, relGen: -1 };
const BL_REL_PROPS = ['topics', 'project', 'projects', 'people', 'org', 'place', 'places'];
const BL_HUB = 25, BL_PAGE = 10, BL_CHIP_PAGE = 24, BL_GENERIC = 60;
const BL_SORTS = [['recent', 'Recent'], ['context', 'Most context'], ['az', 'A to Z']];

function blSplit(s) { return String(s || '').split(/[,\n]/).map((x) => x.trim().replace(/^\/+|\/+$/g, '')).filter(Boolean); }
/* Plumbing and ignored folders never count as a backlink source. */
function blIgnored(path, S) {
  if (!path) return true;
  if (path === S.inboxPath || path === S.readyPath) return true;
  if (S.folder && path.startsWith(S.folder.replace(/\/$/, '') + '/')) return true;
  return blSplit(S.e1BlIgnore).some((f) => path.startsWith(f + '/'));
}
/* target path -> source paths, rebuilt only when Obsidian says its link graph changed. */
function blReverse() {
  if (BL.rev && BL.revGen === BL.gen) return BL.rev;
  const rl = noteLinkGraph(), rev = new Map();
  for (const src in rl) for (const t in rl[src]) { let a = rev.get(t); if (!a) rev.set(t, a = []); a.push(src); }
  BL.rev = rev; BL.revGen = BL.gen; return rev;
}
function blLinkHit(link, srcPath, target) {
  const lp = String(link || '').split('|')[0].split('#')[0].trim();
  if (!lp) return srcPath === target.path;
  const low = lp.toLowerCase().replace(/\.md$/, ''), b = target.basename.toLowerCase(), full = target.path.replace(/\.md$/, '').toLowerCase();
  if (!(low === b || low === full || full.endsWith('/' + low))) return false;
  const mc = P.app.metadataCache, d = mc.getFirstLinkpathDest ? mc.getFirstLinkpathDest(lp, srcPath) : null;
  return d ? d.path === target.path : true;
}
/* Everything that links to `file`, classified. Pure over the cache: no file reads. */
function blClassify(file) {
  const key = file.path, hit = BL.res.get(key);
  if (hit && hit.gen === BL.gen) return hit.list;
  const mc = P.app.metadataCache, S = P.settings, list = [];
  (blReverse().get(file.path) || []).forEach((src) => {
    if (src === file.path || blIgnored(src, S)) return;
    const sf = P.app.vault.getAbstractFileByPath(src); if (!sf || sf.extension !== 'md') return;
    const c = mc.getFileCache(sf) || {}, heads = c.headings || [];
    const mentions = (c.links || []).concat(c.embeds || []).filter((l) => blLinkHit(l.link, src, file)).map((l) => {
      const ln = l.position.start.line; let hd = ''; for (const x of heads) { if (x.position.start.line <= ln) hd = x.heading; else break; }
      return { line: ln, start: l.position.start.offset, end: l.position.end.offset, shown: l.displayText || String(l.link).split('#')[0], heading: hd };
    }).sort((a, b) => a.start - b.start);
    const props = []; (c.frontmatterLinks || []).forEach((l) => { if (blLinkHit(l.link, src, file)) { const k = String(l.key || '').split('.')[0] || 'properties'; if (props.indexOf(k) < 0) props.push(k); } });
    const fm = c.frontmatter || {};
    list.push({ f: sf, path: src, title: sf.basename, fm, mtime: (sf.stat && sf.stat.mtime) || 0, mentions, props: props.length || mentions.length ? props : ['links'], cat: e1Vals(fm.categories || fm.category)[0] || '', type: e1Vals(fm.type)[0] || '', status: e1Vals(fm.status)[0] || '' });
  });
  BL.res.set(key, { gen: BL.gen, list }); if (BL.res.size > 40) BL.res.delete(BL.res.keys().next().value);
  return list;
}
/* Counts shown in the header row: text = notes with a sentence mention, prop = notes linked only through properties. */
function blCounts(list) { const text = list.filter((x) => x.mentions.length).length; return { total: list.length, text, prop: list.length - text, mentions: list.reduce((a, x) => a + x.mentions.length, 0) }; }
/* Hub summary: what the pile is made of, as counts by category, type and property. */
function blSummary(list) {
  const tally = (f) => { const m = new Map(); list.forEach((x) => { [].concat(f(x)).filter(Boolean).forEach((k) => m.set(k, (m.get(k) || 0) + 1)); }); return Array.from(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
  return { cats: tally((x) => x.cat), types: tally((x) => x.type), props: tally((x) => (x.mentions.length ? [] : x.props)) };
}
function blFilter(list, st) {
  const q = (st.q || '').trim().toLowerCase();
  return list.filter((x) => (!st.cat || x.cat === st.cat) && (!st.type || x.type === st.type) && (!q || (x.title + ' ' + x.type + ' ' + x.cat + ' ' + x.props.join(' ')).toLowerCase().indexOf(q) >= 0));
}
function blSort(list, how) {
  const a = list.slice();
  if (how === 'az') return a.sort((x, y) => x.title.localeCompare(y.title));
  if (how === 'context') return a.sort((x, y) => y.mentions.length - x.mentions.length || y.mtime - x.mtime);
  return a.sort((x, y) => y.mtime - x.mtime);
}
/* Splits a flat sorted list into groups by type (biggest group first) keeping the chosen sort inside each. */
function blGroupBy(list, f) {
  const m = new Map(); list.forEach((x) => { const k = f(x) || 'No type'; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
  return Array.from(m).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}
function blAgo(ms) {
  if (!ms) return ''; const d = Math.floor((Date.now() - ms) / 864e5);
  if (d <= 0) return 'today'; if (d === 1) return 'yesterday'; if (d < 7) return d + 'd ago'; if (d < 60) return Math.round(d / 7) + 'w ago';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', year: d > 330 ? 'numeric' : undefined });
}
/* Sentence around a hit, plus the whole paragraph for the hover tip. */
function blSnippet(text, start, end, shown) {
  let ps = start; while (ps > 0 && text[ps - 1] !== '\n') ps--;
  let pe = end; while (pe < text.length && text[pe] !== '\n') pe++;
  let s = start; while (s > ps && start - s < 170) { if (/[.!?]/.test(text[s - 2] || '') && text[s - 1] === ' ') break; s--; }
  let e = end; while (e < pe && e - end < 170) { if (/[.!?]/.test(text[e]) && /\s|$/.test(text[e + 1] || ' ')) { e++; break; } e++; }
  const isList = /^\s*([-*+]|\d+[.)])\s+(\[.\]\s+)?$/.test(text.slice(ps, s));
  return { before: plainText(text.slice(isList ? ps : s, start)), hit: shown, after: plainText(text.slice(end, e)), full: plainText(text.slice(ps, pe)).slice(0, 420) };
}
async function blRead(f) {
  const k = f.path + '|' + ((f.stat && f.stat.mtime) || 0), c = BL.txt.get(k); if (c !== undefined) return c;
  let t = ''; try { t = await P.app.vault.cachedRead(f); } catch (e) { /* unreadable */ }
  BL.txt.set(k, t); if (BL.txt.size > 60) BL.txt.delete(BL.txt.keys().next().value); return t;
}
/* Notes that share 2 or more values of topics, project, people, org or place with this one, but link neither way. */
function blRelIndex() {
  if (BL.relIdx && BL.relGen === BL.gen) return BL.relIdx;
  const mc = P.app.metadataCache, S = P.settings, idx = new Map();
  P.app.vault.getMarkdownFiles().forEach((f) => {
    if (!isWorkingNote(f.path) || blIgnored(f.path, S)) return; const fm = (mc.getFileCache(f) || {}).frontmatter; if (!fm) return;
    BL_REL_PROPS.forEach((p) => e1Vals(fm[p]).forEach((v) => { const k = p.replace(/s$/, '') + '|' + v.toLowerCase(); let a = idx.get(k); if (!a) idx.set(k, a = []); a.push(f.path); }));
  });
  BL.relIdx = idx; BL.relGen = BL.gen; return idx;
}
function blRelated(file, back) {
  const mc = P.app.metadataCache, fm = (mc.getFileCache(file) || {}).frontmatter; if (!fm) return [];
  const rl = noteLinkGraph(), idx = blRelIndex(), mine = new Set(back.map((x) => x.path)), out = new Map();
  BL_REL_PROPS.forEach((p) => e1Vals(fm[p]).forEach((v) => {
    const paths = idx.get(p.replace(/s$/, '') + '|' + v.toLowerCase()); if (!paths || paths.length > BL_GENERIC) return;
    paths.forEach((pa) => { if (pa === file.path) return; let o = out.get(pa); if (!o) out.set(pa, o = []); if (o.indexOf(v) < 0) o.push(v); });
  }));
  const res = [];
  out.forEach((vals, pa) => {
    if (vals.length < 2 || mine.has(pa) || (rl[file.path] && rl[file.path][pa]) || (rl[pa] && rl[pa][file.path])) return;
    const f = P.app.vault.getAbstractFileByPath(pa); if (f) res.push({ f, title: f.basename, shared: vals, mtime: (f.stat && f.stat.mtime) || 0 });
  });
  return res.sort((a, b) => b.shared.length - a.shared.length || b.mtime - a.mtime).slice(0, 5);
}
/* Plain-text mentions: only when asked, searches Chartroom's existing text index, never the vault on disk. */
async function blUnlinked(file, linkedPaths) {
  const key = file.path + '|' + BL.gen; if (BL.unl.has(key)) return BL.unl.get(key);
  const out = []; if (file.basename.length < 4) return out;
  try { await P.search.ensure(); } catch (e) { /* titles only */ }
  const re = new RegExp('(^|[^\\w])(' + file.basename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\w])', 'i'), S = P.settings;
  P.search.docs.forEach((d, path) => {
    if (out.length >= 30 || path === file.path || linkedPaths.has(path) || !d.text || blIgnored(path, S)) return;
    const m = re.exec(d.text); if (!m) return;
    const sf = P.app.vault.getAbstractFileByPath(path); if (!sf || !sf.extension) return;
    const st = m.index + m[1].length, fm = ((P.app.metadataCache.getFileCache(sf) || {}).frontmatter) || {};
    out.push({ f: sf, title: sf.basename, mtime: (sf.stat && sf.stat.mtime) || 0, type: e1Vals(fm.type)[0] || '', snip: blSnippet(d.text, st, st + m[2].length, m[2]) });
  });
  out.sort((a, b) => b.mtime - a.mtime); BL.unl.set(key, out); if (BL.unl.size > 10) BL.unl.delete(BL.unl.keys().next().value);
  return out;
}

/* ----- drawing ----- */
function blOpenNote(f, line, ev) {
  try { const leaf = P.app.workspace.getLeaf(ev && (ev.metaKey || ev.ctrlKey) ? 'tab' : false); leaf.openFile(f, line != null ? { eState: { line } } : undefined); } catch (e) { /* ignore */ }
}
function blHover(el, path) {
  el.addEventListener('mouseover', (ev) => { try { P.app.workspace.trigger('hover-link', { event: ev, source: 'hub-backlinks', hoverParent: { hoverPopover: null }, targetEl: el, linktext: path, sourcePath: path }); } catch (e) { /* preview is optional */ } });
}
const blChip = (t, hue, cls) => h('span', { class: 'hub-bl-chip' + (cls ? ' ' + cls : ''), 'data-hue': hue || null, text: t });
const blPlural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
function blMark(s) {
  const lead = s.before ? s.before.replace(/\s*$/, ' ') : '', tail = s.after ? (/^[\s,.;:!?)\]'"]/.test(s.after) ? '' : ' ') + s.after.replace(/^\s+/, /^[,.;:!?)\]]/.test(s.after.trim()) ? '' : ' ') : '';
  return [lead, h('mark', { text: s.hit }), tail];
}
async function blFillContext(box, x, m) {
  const text = await blRead(x.f);
  if (!box.isConnected && !box.parentNode) return;
  const s = text ? blSnippet(text, m.start, m.end, m.shown) : { before: '', hit: m.shown, after: '', full: '' };
  box.empty(); box.classList.remove('loading');
  if (m.heading) box.append(h('span', { class: 'hub-bl-hp', text: m.heading }));
  box.append(h('span', { class: 'hub-bl-tx' }, blMark(s)));
  if (s.full) box.setAttribute('data-tip', s.full);
}
function blMention(x, m) {
  const box = h('button', { class: 'hub-bl-ctx loading', 'aria-label': 'Open ' + x.title + ' at this line', onclick: (ev) => blOpenNote(x.f, m.line, ev) }, h('span', { class: 'hub-bl-tx', text: m.shown }));
  return { box, done: blFillContext(box, x, m) };
}
function blEntry(x, jobs) {
  const e = h('div', { class: 'hub-bl-e', 'data-hue': hashHue(x.cat || x.type || x.title) });
  const t = h('button', { class: 'hub-bl-t', text: x.title, onclick: (ev) => blOpenNote(x.f, null, ev) }); blHover(t, x.path);
  e.append(h('div', { class: 'hub-bl-eh' }, t, x.type ? blChip(x.type, hashHue(x.type)) : (x.cat ? blChip(x.cat, hashHue(x.cat)) : null), x.status ? h('span', { class: 'hub-bl-stt', text: x.status }) : null, h('span', { class: 'hub-bl-d', text: blAgo(x.mtime), 'data-tip': x.path })));
  const first = blMention(x, x.mentions[0]); jobs.push(first.done); e.append(first.box);
  if (x.mentions.length > 1) {
    const rest = h('div', { class: 'hub-hide' }), n = x.mentions.length - 1;
    const more = h('button', { class: 'hub-bl-more', text: '+' + blPlural(n, 'more mention'), 'aria-expanded': 'false', onclick: () => {
      const open = rest.classList.contains('hub-hide');
      if (open && !rest.childNodes.length) x.mentions.slice(1, 13).forEach((m) => { const r = blMention(x, m); rest.append(r.box); });
      rest.classList.toggle('hub-hide', !open); more.setAttribute('aria-expanded', String(open)); more.textContent = open ? 'Show less' : '+' + blPlural(n, 'more mention');
    } });
    e.append(rest, more);
  }
  return e;
}
function blSection(title, count, body, cls) { return h('section', { class: 'hub-bl-sec' + (cls ? ' ' + cls : '') }, h('div', { class: 'hub-bl-sh' }, h('span', { class: 'hub-bl-sn', text: title }), count != null ? h('em', { text: String(count) }) : null), body); }
function blBars(label, rows, cur, onPick, cls) {
  if (!rows.length) return null;
  const max = rows[0][1], wrap = h('div', { class: 'hub-bl-bars ' + (cls || '') }, h('span', { class: 'hub-bl-bl', text: label }));
  rows.slice(0, 8).forEach(([k, n]) => {
    const w = Math.max(1, Math.round((n / max) * 10));
    wrap.append(h('button', { class: 'hub-bl-fb' + (cur === k ? ' on' : ''), 'data-hue': hashHue(k), 'aria-pressed': String(cur === k), 'data-tip': n + ' notes', onclick: () => onPick(cur === k ? '' : k) }, h('span', { class: 'hub-bl-fn', text: k }), h('b', { text: String(n) }), h('i', { class: 'hub-bl-bar w' + w })));
  });
  return wrap;
}
function blTextSection(host, items, st, jobs) {
  const sorted = blSort(items, st.sort), lim = st.tn || BL_PAGE, body = h('div', { class: 'hub-bl-list' });
  let drawn = 0, lastG = null; const groups = st.group ? blGroupBy(sorted, (x) => x.type || x.cat) : [['', sorted]];
  for (const [g, arr] of groups) {
    for (const x of arr) {
      if (drawn >= lim) break;
      if (st.group && g !== lastG) { body.append(h('div', { class: 'hub-bl-gh', text: g }, h('em', { text: String(arr.length) }))); lastG = g; }
      body.append(blEntry(x, jobs)); drawn++;
    }
  }
  if (!items.length) body.append(h('div', { class: 'hub-bl-none', text: st.q || st.cat || st.type ? 'No text mentions match.' : 'None of these notes mention it in a sentence.' }));
  if (items.length > drawn) body.append(h('button', { class: 'hub-bl-pg', text: 'Show ' + Math.min(BL_PAGE, items.length - drawn) + ' more of ' + (items.length - drawn), onclick: () => { st.tn = lim + BL_PAGE; blRender(host); } }));
  return blSection('Mentioned in text', items.length, body);
}
function blPropSection(host, items, st) {
  const open = !!st.propsOpen, isHub = items.length >= BL_HUB;
  const head = h('button', { class: 'hub-bl-sh hub-bl-tog', 'aria-expanded': String(open), onclick: () => { st.propsOpen = !open; blRender(host); } }, ico('chev', 'hub-bl-ch'), h('span', { class: 'hub-bl-sn', text: 'Linked by property' }), h('em', { text: String(items.length) }), open ? null : h('span', { class: 'hub-bl-hint', text: blPropHint(items) }));
  const sec = h('section', { class: 'hub-bl-sec hub-bl-props' + (open ? ' open' : '') }, head);
  if (!open) return sec;
  const sorted = blSort(items, st.sort === 'context' ? 'recent' : st.sort), groups = new Map();
  sorted.forEach((x) => { (st.group ? [x.type || x.cat || 'No type'] : x.props).forEach((k) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }); });
  const body = h('div', { class: 'hub-bl-pgrp' });
  Array.from(groups).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).forEach(([k, arr]) => {
    const lim = (st.pm && st.pm[k]) || BL_CHIP_PAGE, chips = h('div', { class: 'hub-bl-chips' });
    arr.slice(0, lim).forEach((x) => { const b = h('button', { class: 'hub-bl-pc', text: x.title, 'data-hue': hashHue(x.cat || x.type || x.title), 'data-tip': x.path, onclick: (ev) => blOpenNote(x.f, null, ev) }); blHover(b, x.path); chips.append(b); });
    if (arr.length > lim) chips.append(h('button', { class: 'hub-bl-pg sm', text: '+' + (arr.length - lim) + ' more', onclick: () => { st.pm = st.pm || {}; st.pm[k] = lim + 40; blRender(host); } }));
    body.append(h('div', { class: 'hub-bl-pr' }, h('div', { class: 'hub-bl-pn' }, h('span', { text: k }), h('em', { text: String(arr.length) })), chips));
  });
  if (!items.length) body.append(h('div', { class: 'hub-bl-none', text: 'No property links match.' }));
  sec.append(body); void isHub; return sec;
}
function blPropHint(items) {
  const m = new Map(); items.forEach((x) => x.props.forEach((k) => m.set(k, (m.get(k) || 0) + 1)));
  return Array.from(m).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => k + ' ' + n).join(' · ');
}
function blUnlSection(host, file, back, st, jobs) {
  const sec = h('section', { class: 'hub-bl-sec hub-bl-unl' });
  if (!st.unl) { sec.append(h('button', { class: 'hub-bl-sh hub-bl-tog', onclick: async () => { st.unl = 'loading'; blRender(host); st.unl = await blUnlinked(file, new Set(back.map((x) => x.path))); blRender(host); } }, ico('chev', 'hub-bl-ch'), h('span', { class: 'hub-bl-sn', text: 'Unlinked mentions' }), h('span', { class: 'hub-bl-hint', text: 'Notes that write the title in plain text. Find them' }))); return sec; }
  if (st.unl === 'loading') { sec.append(h('div', { class: 'hub-bl-sh' }, h('span', { class: 'hub-bl-sn', text: 'Unlinked mentions' }), h('span', { class: 'hub-bl-hint', text: 'Searching' }))); return sec; }
  const body = h('div', { class: 'hub-bl-list' });
  st.unl.forEach((x) => {
    const t = h('button', { class: 'hub-bl-t', text: x.title, onclick: (ev) => blOpenNote(x.f, null, ev) }); blHover(t, x.f.path);
    const cp = h('button', { class: 'hub-bl-cp', text: 'Copy link', 'data-tip': 'Copy [[' + file.basename + ']] to paste into that note. Nothing is edited.', onclick: async () => { try { await navigator.clipboard.writeText('[[' + file.basename + ']]'); cp.textContent = 'Copied'; } catch (e) { cp.textContent = 'Copy failed'; } } });
    body.append(h('div', { class: 'hub-bl-e', 'data-hue': hashHue(x.type || x.title) }, h('div', { class: 'hub-bl-eh' }, t, x.type ? blChip(x.type, hashHue(x.type)) : null, h('span', { class: 'hub-bl-d', text: blAgo(x.mtime) }), cp), h('div', { class: 'hub-bl-ctx static', 'data-tip': x.snip.full || null }, h('span', { class: 'hub-bl-tx' }, blMark(x.snip)))));
  });
  if (!st.unl.length) body.append(h('div', { class: 'hub-bl-none', text: 'No plain-text mentions found.' }));
  return blSection('Unlinked mentions', st.unl.length, body);
}
function blRelSection(rel) {
  const body = h('div', { class: 'hub-bl-rel' });
  rel.forEach((r) => {
    const b = h('button', { class: 'hub-bl-rc', onclick: (ev) => blOpenNote(r.f, null, ev) }, h('span', { class: 'hub-bl-rt', text: r.title }), h('span', { class: 'hub-bl-rs', text: 'both: ' + r.shared.slice(0, 3).join(', ') + (r.shared.length > 3 ? ' +' + (r.shared.length - 3) : '') }));
    blHover(b, r.f.path); body.append(b);
  });
  return blSection('Related you may have missed', null, body, 'hub-bl-relsec');
}
/* One full draw from state. Cheap: no I/O besides the few visible snippets. */
function blRender(host) {
  const file = host._file, st = host._st, S = P.settings, U = P.ui.e1;
  const all = blClassify(file), c = blCounts(all), side = !!host._side;
  const open = side ? true : (U.blOpen !== undefined ? !!U.blOpen : !!S.e1BlOpen);
  host.empty(); host.classList.remove('hub-hide'); host.classList.toggle('open', open); host.classList.toggle('side', side);
  const rel = S.e1BlRel === false || !open ? [] : (host._rel = host._rel && host._rel.k === BL.gen + file.path ? host._rel : { k: BL.gen + file.path, v: blRelated(file, all) }).v;
  if (!c.total) {
    if (!rel.length && S.e1BlUnl === false) { host.classList.add('hub-hide'); if (side) { host.classList.remove('hub-hide'); host.append(h('div', { class: 'hub-muted hub-small', text: 'No notes link here yet.' })); } return Promise.resolve(); }
  }
  const parts = [c.total ? h('b', { text: blPlural(c.total, 'backlink') }) : h('b', { class: 'none', text: 'No backlinks yet' })];
  if (c.text) parts.push(h('span', { text: c.text + ' in text' }));
  if (c.prop && S.e1BlProps !== false) parts.push(h('span', { text: c.prop + ' by property' }));
  const hd = h('button', { class: 'hub-bl-hd', 'aria-expanded': String(open), 'data-tip': 'Show or hide the backlinks card', onclick: () => { U.blOpen = !open; P.saveUi(); blRender(host); } }, ico('chev', 'hub-bl-ch'), ico('link', 'hub-bl-li'), parts);
  host.append(hd);
  const jobs = [];
  if (open) {
    const body = h('div', { class: 'hub-bl-b' });
    const isHub = c.total >= BL_HUB;
    if (isHub) {
      const sm = blSummary(all);
      const ctl = h('div', { class: 'hub-bl-ctl' });
      const q = h('input', { type: 'search', class: 'hub-bl-q', placeholder: 'Search ' + c.total + ' notes', value: st.q || '', 'aria-label': 'Search backlinks' });
      let tm = 0; q.addEventListener('input', () => { window.clearTimeout(tm); tm = window.setTimeout(() => { st.q = q.value; st.tn = 0; st.pm = null; blRender(host); const n = host.querySelector('.hub-bl-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); });
      const sortRow = h('div', { class: 'hub-bl-seg', role: 'group', 'aria-label': 'Sort' }, BL_SORTS.map(([k, l]) => h('button', { class: st.sort === k ? 'on' : '', 'aria-pressed': String(st.sort === k), text: l, onclick: () => { st.sort = k; blRender(host); } })));
      const grp = h('button', { class: 'hub-bl-gt' + (st.group ? ' on' : ''), 'aria-pressed': String(!!st.group), text: 'Group by type', onclick: () => { st.group = !st.group; st.pm = null; blRender(host); } });
      ctl.append(q, sortRow, grp);
      const hint = h('div', { class: 'hub-bl-sum' }, c.text ? [h('b', { text: blPlural(c.text, 'note') }), ' mention it in a sentence, ', h('b', { text: String(c.prop) }), ' only link through a property.'] : [h('b', { text: 'No note mentions it in a sentence.' }), ' All ' + c.prop + ' links come from properties.']);
      body.append(hint, blBars('Category', sm.cats, st.cat, (v) => { st.cat = v; st.tn = 0; st.pm = null; blRender(host); }), blBars('Type', sm.types, st.type, (v) => { st.type = v; st.tn = 0; st.pm = null; blRender(host); }), ctl);
    }
    const flt = isHub ? blFilter(all, st) : all;
    const txt = flt.filter((x) => x.mentions.length), prp = flt.filter((x) => !x.mentions.length);
    if (c.text) body.append(blTextSection(host, txt, st, jobs));
    if (prp.length && S.e1BlProps !== false) body.append(blPropSection(host, prp, st));
    if (S.e1BlUnl !== false && file.basename.length >= 4) body.append(blUnlSection(host, file, all, st, jobs));
    if (rel.length) body.append(blRelSection(rel));
    if (!c.total && !rel.length && !body.querySelector('.hub-bl-unl')) body.append(h('div', { class: 'hub-bl-none', text: 'No notes link here yet.' }));
    host.append(body);
  }
  return Promise.all(jobs);
}
async function e1BlFill(host, file, force) {
  const S = P.settings, fm = ((P.app.metadataCache.getFileCache(file) || {}).frontmatter) || {};
  const sig = [file.path, BL.gen, S.e1BlProps, S.e1BlUnl, S.e1BlRel, S.e1BlOpen, S.e1BlIgnore, P.ui.e1.blOpen, BL_REL_PROPS.map((p) => JSON.stringify(fm[p] || '')).join('|')].join('~');
  if (!force && host._sig === sig && host.firstChild) return;
  if (host._file && host._file.path !== file.path) host._st = null;
  host._file = file; host._sig = sig; host._st = host._st || { sort: 'recent', q: '', cat: '', type: '', group: false, tn: 0, propsOpen: false, unl: null };
  await blRender(host);
}
function e1BlMount() {
  const S = P.settings;
  e1MainLeaves().forEach((l) => {
    try {
      const v = l.view; if (!(v instanceof MarkdownView) || !v.file) return;
      const old = Array.from(v.containerEl.querySelectorAll('.hub-bl'));
      const off = !S.e1Bl || S.e1BlPos !== 'below' || (S.folder && v.file.path.startsWith(S.folder + '/'));
      /* Reading view: the preview sizer, before Obsidian's own .mod-footer. Live Preview and Source: the editor sizer. The mode decides, because both exist in the DOM. */
      const mode = v.getMode ? v.getMode() : 'source';
      const sizer = off ? null : (mode === 'preview' ? v.containerEl.querySelector('.markdown-preview-sizer') : v.containerEl.querySelector('.cm-sizer'));
      const keep = sizer ? old.find((x) => x.parentElement === sizer && x._file && x._file.path === v.file.path) : null;
      old.forEach((x) => { if (x !== keep) x.remove(); });
      if (!sizer) return;
      const host = keep || h('div', { class: 'hub-bl hub-hide' });
      if (!keep) { const foot = mode === 'preview' ? sizer.querySelector(':scope > .mod-footer') : null; if (foot) sizer.insertBefore(host, foot); else sizer.append(host); }
      e1BlFill(host, v.file, !keep);
    } catch (e) { /* one note failing must not stop the rest */ }
  });
}
