/* ---------- one rating pip ----------
   Before: a 24px bordered circle (scoreEl) for typed ratings and a 40-48px conic-gradient ring with a serif number (g1Ring) for derived
   overall ratings. They had different sizes, different colours (by kind) and the numbers 9.3 and 10 did not fit.
   Now both are the same component: a fixed-size SVG ring (track + arc, no dashes), the number inside at a size chosen by its length,
   and a colour chosen by the value on one scale (below 5 rose, 5 to 7 amber, 7 to 8.5 teal, 8.5 and up green).
   Sizes: default 30px (cards, rows, tables), lg 44px (the node page header and property rows). */
const v8pFmt = (v) => { const r = Math.round(Number(v) * 10) / 10; return isFinite(r) ? (Number.isInteger(r) ? String(r) : r.toFixed(1)) : '–'; };
const v8pScaleHue = (v) => (v >= 8.5 ? 'sage' : v >= 7 ? 'teal' : v >= 5 ? 'butter' : 'rose');
function v8pPip(v, o) {
  o = o || {};
  const val = Math.max(0, Math.min(10, Number(v) || 0)), txt = v8pFmt(v), pct = Math.round(val * 10 * 10) / 10;
  const e = h('span', { class: 'hub-score v8p-pip' + (o.lg ? ' lg' : '') + (o.cls ? ' ' + o.cls : ''), 'data-hue': v8pScaleHue(val), 'data-len': String(txt.length), 'data-tip': o.tip || 'Rated ' + txt + ' out of 10', role: 'img', 'aria-label': txt + ' out of 10' });
  const svg = activeDocument.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', '0 0 36 36'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'v8p-pip-svg');
  const mk = (cls, extra) => { const c = activeDocument.createElementNS(SVGNS, 'circle'); c.setAttribute('cx', '18'); c.setAttribute('cy', '18'); c.setAttribute('r', '15.5'); c.setAttribute('fill', 'none'); c.setAttribute('class', cls); Object.keys(extra || {}).forEach((k) => c.setAttribute(k, extra[k])); return c; };
  svg.append(mk('trk'));
  if (pct > 0) svg.append(mk('bar', { pathLength: '100', 'stroke-dasharray': pct + ' ' + (100 - pct), transform: 'rotate(-90 18 18)' }));
  e.append(svg, h('b', { text: txt }));
  return e;
}
