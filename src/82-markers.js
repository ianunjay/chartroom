/* Marker classes. A few styles depend on what an element contains (a popup holding menu rows, a note view holding a Chartroom page).
   Instead of broad parent selectors, one observer sets a plain class on the container and the stylesheet targets that class. */
const MARKERS = [
  { cls: 'hub-m-mrow', host: '.hub-pop', has: '.hub-mrow' },
  { cls: 'hub-m-back', host: '.hub-pop', has: '.hub-as-back' },
  { cls: 'hub-m-modopt', host: '.hub-pop', has: '.hub-modopt' },
  { cls: 'hub-m-rules', host: '.hub-modal', has: '.hub-c1-rules' },
  { cls: 'hub-m-ask', host: '.hub-modal .hub-peek', has: ':scope > .hub-askin, :scope > .hub-fld2' },
  { cls: 'hub-m-undo', host: '.notice', has: '.hub-undo' },
  { cls: 'hub-m-gh', host: '.hub-cp-cards', has: '.hub-cp-gh' },
  { cls: 'hub-m-chev', host: '.hub-nav a', has: '.hub-e1-chev' },
  { cls: 'hub-m-navmin', host: '.hub-shell', has: ':scope > .hub-nav.min' },
  { cls: 'hub-m-tr', host: '.hub-lp-tile', has: '.hub-lp-tr' },
  { cls: 'hub-m-btn3', host: '.hub-hm .hub-sec > .hd', has: '.ctl button:nth-of-type(3)' },
  { cls: 'hub-m-view', host: '.markdown-preview-view, .markdown-source-view, .view-content', has: '.hub-root' },
  { cls: 'hub-m-t3', host: '.hub-tiles, .hub-ktiles', test: (el) => el.children.length === 3 },
];
let markerWatch = null;
function markerSync(el, m) {
  let on = false;
  try { on = m.test ? m.test(el) : !!el.querySelector(m.has); } catch (e) { /* an unsupported selector just leaves the class off */ }
  el.classList.toggle(m.cls, on);
}
function markerScan(root) {
  MARKERS.forEach((m) => {
    const hosts = new Set();
    if (root.matches && root.matches(m.host)) hosts.add(root);
    if (root.querySelectorAll) root.querySelectorAll(m.host).forEach((x) => hosts.add(x));
    if (root.closest) { const up = root.closest(m.host); if (up) hosts.add(up); }
    hosts.forEach((x) => markerSync(x, m));
  });
}
function startMarkers() {
  stopMarkers();
  if (typeof MutationObserver === 'undefined' || !document.body) return;
  markerScan(document.body);
  markerWatch = new MutationObserver((recs) => {
    const roots = new Set();
    recs.forEach((r) => {
      if (r.target && r.target.nodeType === 1) roots.add(r.target);
      r.addedNodes.forEach((n) => { if (n.nodeType === 1) roots.add(n); });
    });
    roots.forEach((el) => markerScan(el));
  });
  markerWatch.observe(document.body, { childList: true, subtree: true });
}
function stopMarkers() { if (markerWatch) { markerWatch.disconnect(); markerWatch = null; } }

/* Cards in balanced columns without CSS multi-column: runs of cards are split into n columns in reading order; a wide card ends a run and spans the full width. */
function masonryRuns(boxes, n, base, isWide) {
  const out = []; let run = [];
  const flush = () => {
    if (!run.length) return;
    const per = Math.ceil(run.length / n), cols = [];
    for (let i = 0; i < n; i++) { const part = run.slice(i * per, (i + 1) * per); if (part.length) cols.push(h('div', { class: base + '-col' }, part)); }
    out.push(h('div', { class: base + '-seg n' + n }, cols)); run = [];
  };
  boxes.forEach((b) => { if (isWide(b)) { flush(); out.push(b); } else run.push(b); });
  flush();
  return out;
}
