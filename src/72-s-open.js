/* ---------- opening notes ----------
   One rule across Chartroom: a single click on a note opens the Chartroom view of it, a double click (two clicks within 400 ms, the
   twiceOpen window from the v7.2 round in 04-lens.js) opens the note itself in Obsidian's editor. The small button beside a title is a
   pencil that opens the markdown file straight away. Rows that use a.hub-wl links get this from nvDecorate (60-noteview.js), which calls
   these helpers; code that builds its own row can call v8sNoteClick(n, el) directly. Nothing here writes to a note. */
const V8S_DBL_MS = 400; /* kept in step with twiceOpen in 04-lens.js */
function v8sNoteClick(n, src) { twiceOpen(n, () => openNoteView(n, src)); }
function v8sOpenMarkdown(n, newTab) { openNote(n, !!newTab); }
/* The companion button: pencil, opens the note as an Obsidian markdown file. */
function v8sEditButton(n) {
  return h('button', { type: 'button', class: 'hub-nv-go v8s-edit', 'aria-label': 'Open ' + n.t + ' as a note in Obsidian', 'data-tip': 'Open as note in Obsidian', onclick: (e) => { e.stopPropagation(); e.preventDefault(); v8sOpenMarkdown(n, e.metaKey || e.ctrlKey); } }, ico('pen'));
}
