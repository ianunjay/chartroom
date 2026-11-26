/* ---------- the side rail scrolls on its own ----------
   The rail is sticky and as tall as the visible pane, so a long menu scrolls inside the rail while the page scrolls on its own.
   The pane height is measured from the nearest scrolling ancestor (100vh would include Obsidian's own title bar and tabs). */
function fitNavHeight(root) {
  try {
    let el = root.parentElement, sc = null;
    while (el && el !== activeDocument.body) { const o = getComputedStyle(el).overflowY; if (o === 'auto' || o === 'scroll') { sc = el; break; } el = el.parentElement; }
    if (!sc) return;
    const set = () => { const h2 = sc.clientHeight; if (h2 > 120) root.setCssProps({ '--hub-ph': (h2 - 16) + 'px' }); };
    set();
    const host = root.parentElement;
    if (host && host.__hubPh) host.__hubPh.disconnect();
    if (typeof ResizeObserver !== 'undefined' && host) { host.__hubPh = new ResizeObserver(set); host.__hubPh.observe(sc); }
  } catch (e) { /* the rail keeps its default height */ }
}
