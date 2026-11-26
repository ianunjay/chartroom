/* ---------- Read-only note: on by default, so Home, Tasks and Capture say so and offer the one-click way out ---------- */
function roNote() {
  const bt = h('button', { class: 'hub-btn flat', text: 'Turn off', 'data-tip': 'Let Chartroom change your notes: tick tasks, drag cards, pick statuses. Each change is one note and has an Undo.', onclick: async () => { P.settings.readOnly = false; await P.savePlugin(); P.refresh(); } });
  return h('div', { class: 'hub-ro-note', role: 'note' }, h('span', { class: 'hub-ro-tag', text: 'Read-only' }), h('span', { class: 'hub-ro-tx', text: 'Chartroom will not edit your existing notes while you get to know it. It writes only its own files.' }), bt);
}
(function roWrapPages() {
  ['home', 'tasks', 'capture'].forEach((id) => {
    const f = PAGE_FN[id]; if (typeof f !== 'function') return;
    PAGE_FN[id] = function (...a) {
      const el = f.apply(this, a);
      try { if (P.settings.readOnly && el && el.insertBefore && !(P.ui && P.ui.roHide)) el.insertBefore(roNote(), el.children.length > 1 ? el.children[1] : el.firstChild); /* after the page title, or first when the page is one block */ } catch (e) { /* the page is shown without the note */ }
      return el;
    };
  });
})();
