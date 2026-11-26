/* ---------- small helpers ---------- */
const pad = (n) => String(n).padStart(2, '0');
const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayKey = () => key(new Date());
const D = (s) => new Date(s + 'T00:00:00');
const dayDiff = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function rel(s) {
  if (!s) return '';
  const d = dayDiff(todayKey(), s);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return d + ' days ago';
  if (d < 60) return Math.round(d / 7) + ' weeks ago';
  return Math.round(d / 30) + ' months ago';
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 864e5 + 1) / 7);
}
function isoNow() {
  const d = new Date(), off = -d.getTimezoneOffset(), a = Math.abs(off);
  return key(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + (off >= 0 ? '+' : '-') + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
}
function stripLink(s) {
  s = String(s == null ? '' : s).trim();
  const m = /^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/.exec(s);
  return m ? m[1].trim() : s.replace(/^"|"$/g, '').trim();
}
function toList(v) {
  if (v == null || v === '') return [];
  /* "[[Priya]], [[Sam]]" written as one text is two links; any other text stays one value */
  const one = (x) => { const s = String(x == null ? '' : x); return /\]\]\s*[,;]\s*\[\[/.test(s) ? (s.match(/\[\[[^\]]+\]\]/g) || [s]).map(stripLink) : [x == null ? '' : stripLink(x)]; };
  return (Array.isArray(v) ? v : [v]).reduce((a, x) => a.concat(one(x)), []).filter((x) => x !== '');
}
function dateOf(v, ms) {
  const s = v == null ? '' : String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return key(new Date(ms || Date.now()));
}
/* A file name from any text: no characters Obsidian refuses, no leading dot (a dot file is hidden in Obsidian), at most 120 characters, never cut inside an emoji. */
const safeName = (s) => Array.from(String(s).replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[.\s]+/, '')).slice(0, 120).join('').trim() || 'Untitled';
/* A folder from a setting: parts joined with /, with empty, . and .. parts dropped so it cannot point outside the vault. */
const cleanFolder = (s) => String(s == null ? '' : s).split(/[\\/]+/).map((x) => x.trim()).filter((x) => x && x !== '.' && x !== '..').join('/');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const csv = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
/* Runs fn unless one with the same key is still running, so a double click or Enter plus a click cannot make two notes. */
const INFLIGHT = new Set();
async function guarded(k, fn) { if (INFLIGHT.has(k)) return undefined; INFLIGHT.add(k); try { return await fn(); } finally { INFLIGHT.delete(k); } }
/* The same, and when saving fails the person is told (a folder name Obsidian refuses, a full disk) instead of nothing happening. Returns null then. */
async function guardedSave(k, fn) { try { return await guarded(k, fn); } catch (e) { console.error(NAME() + ' could not save', e); toast('Could not save: ' + ((e && e.message) || String(e))); return null; } }
function debounce(fn, ms) { let t; return (...a) => { window.clearTimeout(t); t = window.setTimeout(() => fn(...a), ms); }; }
/* Property values. Short codes are built in; "x:name" reads any other frontmatter property. */
const vals = (n, k) => {
  if (k === 'with') return withNames(n); /* every name a note mentions in a property or links to; used by Everything with a person */
  if (k.slice(0, 2) === 'x:') return n.x[k.slice(2)] || [];
  const v = n[k];
  return Array.isArray(v) ? v : v ? [v] : [];
};
const HUE_LIST = ['stone', 'butter', 'sky', 'teal', 'sage', 'rose'];
function hashHue(s) { let n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return HUE_LIST[n % HUE_LIST.length]; }

/* ---------- DOM helpers: elements are built with the DOM API, never from HTML strings ---------- */
/* Splits after sentence-ending characters followed by whitespace, keeping the character with the sentence. Same result as a lookbehind regex, which older iPhones cannot run. */
function splitAfterEnd(s, ends) {
  const out = []; let last = 0, i = 1;
  while (i < s.length) {
    if (ends.indexOf(s[i - 1]) >= 0 && /\s/.test(s[i])) { let j = i; while (j < s.length && /\s/.test(s[j])) j++; out.push(s.slice(last, i)); last = j; i = j + 1; } else i++;
  }
  out.push(s.slice(last)); return out;
}
/* Splits a table row at pipes that are not escaped with a backslash. */
function splitPipes(s) {
  const out = []; let last = 0;
  for (let i = 0; i < s.length; i++) if (s[i] === '|' && s[i - 1] !== '\\') { out.push(s.slice(last, i)); last = i + 1; }
  out.push(s.slice(last)); return out;
}
function add(e, c) {
  if (c == null || c === false) return;
  if (Array.isArray(c)) c.forEach((x) => add(e, x));
  else e.append(c.nodeType ? c : activeDocument.createTextNode(String(c)));
}
function h(tag, a, ...kids) {
  const e = activeDocument.createElement(tag);
  if (a) for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.forEach((c) => add(e, c));
  return e;
}
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V4.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 4.5a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  clip: '<path d="M21 11.5 12.5 20a5.5 5.5 0 0 1-8-8l9-9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2-2l8-8"/>',
  calcheck: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', chev: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  sort: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  cards: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  dots: '<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  group: '<path d="M4 5h16M4 12h16M4 19h16"/>', phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  check: '<path d="m5 12 5 5 10-10"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h13l-2 4 2 4H5"/>',
  command: '<path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
};
const SVGNS = 'http://www.w3.org/2000/svg';
function ico(n, c) {
  const s = activeDocument.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'hub-i' + (c ? ' ' + c : ''));
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  (ICONS[n] || '').replace(/<(\w+)([^>]*?)\/>/g, (_, tag, attrs) => {
    const e = activeDocument.createElementNS(SVGNS, tag);
    attrs.replace(/([\w-]+)="([^"]*)"/g, (_2, k, v) => { e.setAttribute(k, v); return ''; });
    s.append(e); return '';
  });
  return s;
}
const chip = (t, hue) => h('span', { class: 'hub-chip', 'data-hue': hue || null, text: t });

/* Toast with optional undo (uses Obsidian's own notice) */
function toast(msg, undo, open) {
  if (!open && typeof b1AutoOpen === 'function') open = b1AutoOpen(msg); /* b1: any notice about something created or filed offers Open */
  const frag = activeDocument.createDocumentFragment();
  frag.append(h('span', { text: msg }));
  let n;
  if (open) frag.append(h('button', { class: 'hub-undo', text: open.label || 'Open', onclick: () => { try { open.run(); } finally { n.hide(); } } }));
  if (undo) frag.append(h('button', { class: 'hub-undo', text: 'Undo', onclick: () => { P.learn('undo'); try { undo(); } finally { n.hide(); } } }));
  n = new Notice(frag, undo || open ? 9000 : 3500);
  return n;
}

/* Popover anchored under a button. Lives on <body> so reading-view clipping cannot cut it off. */
let openPop = null;
function closePop() { if (openPop) { if (openPop.hubKey) document.removeEventListener('keydown', openPop.hubKey, true); openPop.remove(); openPop = null; document.removeEventListener('mousedown', onDocDown, true); } }
/* a press on the button that opened the menu is left to its click, which toggles (closes) it; closing here would let that click open it again */
function onDocDown(e) { if (openPop && !openPop.contains(e.target) && !(openPop.hubBtn && openPop.hubBtn.contains(e.target))) closePop(); }
function pop(btn, build) {
  if (openPop && openPop.hubBtn === btn) { closePop(); return; } /* clicking the same button again closes its menu */
  closePop();
  const p = h('div', { class: 'hub-pop' });
  const draw = () => { p.empty(); build(p, draw); applyTips(p); };
  draw();
  document.body.append(p);
  const r = btn.getBoundingClientRect(), w = Math.min(310, window.innerWidth - 16);
  p.setCssProps({ width: w + 'px', 'max-height': Math.max(160, Math.min(560, window.innerHeight - 16)) + 'px', left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px' });
  const ph = p.offsetHeight || 300, below = window.innerHeight - r.bottom - 14, above = r.top - 14;
  /* open below the button when it fits, otherwise above it, otherwise pinned to the window edge: never off screen */
  const top = ph <= below ? r.bottom + 6 : ph <= above ? r.top - ph - 6 : (below >= above ? Math.max(8, window.innerHeight - ph - 8) : 8);
  p.setCssProps({ top: Math.max(8, top) + 'px' });
  openPop = p; p.hubBtn = btn;
  /* Escape closes the menu and puts focus back on the button that opened it; focus starts on the first control so the keyboard can use it */
  p.hubKey = (e) => { if (e.key === 'Escape' && openPop === p) { closePop(); try { btn.focus(); } catch (x) { /* the button is gone */ } } };
  document.addEventListener('keydown', p.hubKey, true);
  try { const first = p.querySelector('button, input, select, textarea'); if (first) first.focus(); } catch (x) { /* nothing to focus */ }
  window.setTimeout(() => { if (openPop === p) document.addEventListener('mousedown', onDocDown, true); }, 0);
}
function seg(items, cur, on) {
  const s = h('div', { class: 'hub-seg' });
  items.forEach((it) => {
    const v = it.v !== undefined ? it.v : it;
    s.append(h('button', { class: v === cur ? 'on' : '', 'data-tip': it.tip || null, onclick: () => on(v) }, it.i ? ico(it.i) : null, it.l !== undefined ? it.l : String(it)));
  });
  return s;
}
function opts(items, cur, on) {
  const s = h('span', { class: 'hub-opts' });
  items.forEach((it) => s.append(h('button', { class: it.v === cur ? 'on' : '', text: it.l, onclick: () => on(it.v) })));
  return s;
}
