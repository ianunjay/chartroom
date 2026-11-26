/* Only one hotkey recorder at a time; settings closing or redrawing stops it so no document listener is left behind. */
let V8S_REC = null;
function v8sStopRec() { const f = V8S_REC; V8S_REC = null; if (f) { try { f(); } catch (e) { /* gone */ } } }
/* ---------- keyboard shortcuts ----------
   A small set (not every action needs one). Each is a real Obsidian command, so Settings > Hotkeys can rebind it too. Settings >
   Chartroom > "Menu and shortcuts" lists them with the current key, a Change button (press the keys; clashes with other commands are
   named before anything is saved) and Reset. Changing uses app.hotkeyManager, which is not public API: if it is missing, the Change
   button points to Obsidian's own Hotkeys page. Modified keys only (a letter alone never types into a note). The optional "g then a
   letter" page jumps are off by default and never run in a text field, an editor or a window. */
const V8S_KEYS = [
  { id: 'v8s-jump', name: 'Jump to or create', hint: 'Focus the box at the top of the menu', def: { modifiers: ['Mod'], key: 'J' }, run: () => v8sFocusJump() },
  { id: 'quick-capture', name: 'Capture a thought or task', hint: 'Opens the quick capture box', def: { modifiers: ['Ctrl', 'Alt'], key: 'C' }, existing: true },
  { id: 'v8s-home', name: 'Open Home', def: { modifiers: ['Ctrl', 'Alt'], key: 'H' }, run: () => v8sGo('home') },
  { id: 'v8s-tasks', name: 'Open Tasks', def: { modifiers: ['Ctrl', 'Alt'], key: 'T' }, run: () => v8sGo('tasks') },
  { id: 'search', name: 'Search', hint: 'Opens the search window', def: { modifiers: ['Mod', 'Shift'], key: 'O' }, existing: true },
  { id: 'v8s-assistant', name: 'Open the assistant', def: { modifiers: ['Ctrl', 'Alt'], key: 'A' }, run: () => P.openAssistant() },
  { id: 'v8s-log', name: 'Quick log', hint: 'Log a film, meal, place or anything else', def: { modifiers: ['Ctrl', 'Alt'], key: 'L' }, run: () => b1OpenLog() },
  { id: 'v8s-toggle', name: 'Show or hide the sidebar menu', def: { modifiers: ['Ctrl', 'Alt'], key: 'B' }, run: () => v8sToggleSidebar() }
];
/* g then a letter. Only used when Settings > "Page jumps with g" is on. */
const V8S_GMAP = { h: 'home', c: 'capture', w: 'write', t: 'tasks', s: 'search', l: 'library', g: 'garden', p: 'people', r: 'review', a: 'assistant', f: 'life' };
const v8sIsMac = () => { try { return !!(Platform && (Platform.isMacOS || Platform.isIosApp)); } catch (e) { return false; } };
const v8sFullId = (id) => (P && P.manifest ? P.manifest.id : 'hub') + ':' + id;
function v8sKeyText(id) {
  try { if (!P.app.hotkeyManager) { const k = V8S_KEYS.find((x) => x.id === id); return k ? v8sHkText(k.def) : 'not set'; } return e1Hotkey(v8sFullId(id)); } catch (e) { return 'not set'; }
}

/* ----- pure helpers (tested) ----- */
/* One comparable string for a hotkey: Mod means Cmd on a Mac and Ctrl elsewhere. */
function v8sNormHk(hk, mac) {
  const mods = (hk.modifiers || []).map((m) => (m === 'Mod' ? (mac ? 'Meta' : 'Ctrl') : m)).sort();
  return mods.join('+') + '|' + String(hk.key).toUpperCase();
}
/* Every hotkey Obsidian knows about, as [{ id, name, hk }]. Custom keys replace the defaults of a command. */
function v8sAllHotkeys(app) {
  const out = [], hm = app.hotkeyManager, cmds = (app.commands && app.commands.commands) || {};
  Object.keys(cmds).forEach((id) => {
    let list = null;
    try { list = hm && hm.getHotkeys ? hm.getHotkeys(id) : null; if (!list || !list.length) list = hm && hm.getDefaultHotkeys ? hm.getDefaultHotkeys(id) : null; } catch (e) { list = null; }
    if (!list || !list.length) list = cmds[id].hotkeys || [];
    list.forEach((hk) => out.push({ id, name: cmds[id].name || id, hk }));
  });
  return out;
}
/* Which other commands already use this hotkey. `selfId` is the command being changed. */
function v8sFindConflicts(hk, selfId, app, mac) {
  const want = v8sNormHk(hk, mac);
  return v8sAllHotkeys(app).filter((x) => x.id !== selfId && v8sNormHk(x.hk, mac) === want);
}
/* A keydown event as an Obsidian hotkey, or null while only modifiers are held. */
function v8sEventToHk(e, mac) {
  if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].indexOf(e.key) >= 0) return null;
  const mods = [];
  if (mac) { if (e.metaKey) mods.push('Mod'); if (e.ctrlKey) mods.push('Ctrl'); } else { if (e.ctrlKey) mods.push('Mod'); if (e.metaKey) mods.push('Meta'); }
  if (e.altKey) mods.push('Alt'); if (e.shiftKey) mods.push('Shift');
  let key = e.key;
  if (/^Key[A-Z]$/.test(e.code || '')) key = e.code.slice(3); else if (/^Digit\d$/.test(e.code || '')) key = e.code.slice(5);
  if (key.length === 1) key = key.toUpperCase();
  return { modifiers: mods, key };
}
const v8sHkValid = (hk) => !!hk && hk.modifiers.some((m) => m !== 'Shift') && !!hk.key;
const v8sHkText = (hk) => (hk.modifiers || []).map((m) => ({ Mod: v8sIsMac() ? 'Cmd' : 'Ctrl', Ctrl: 'Ctrl', Meta: v8sIsMac() ? 'Cmd' : 'Win', Alt: v8sIsMac() ? 'Option' : 'Alt', Shift: 'Shift' }[m] || m)).concat([hk.key]).join('+');
/* True when a g-then-letter key press should be ignored: any text field, editor, window, or a key with a modifier. */
function v8sTypingTarget(t) {
  if (!t || !t.closest) return false;
  return !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .cm-editor, .modal-container, .suggestion-container, .prompt');
}
function v8sGKey(state, e, now) {
  /* state: { t: time of the first g or 0 }. Returns the page to open, 'wait', or null. */
  if (e.ctrlKey || e.metaKey || e.altKey || v8sTypingTarget(e.target)) { state.t = 0; return null; }
  const k = String(e.key || '').toLowerCase();
  if (state.t && now - state.t < 1200) { state.t = 0; const pg = V8S_GMAP[k]; return pg && pagesNow().some((x) => x[0] === pg) ? pg : null; }
  if (k === 'g' && !e.shiftKey) { state.t = now; return 'wait'; }
  state.t = 0; return null;
}

/* ----- changing and resetting a key (hotkeyManager is internal API: every call is guarded) ----- */
function v8sHkApi() { const hm = P.app.hotkeyManager; return hm && typeof hm.setHotkeys === 'function' ? hm : null; }
function v8sSaveHk(id, hk) {
  const hm = v8sHkApi(); if (!hm) return false;
  try { hm.setHotkeys(v8sFullId(id), hk ? [hk] : []); if (hm.bake) hm.bake(); if (hm.save) hm.save(); return true; } catch (e) { return false; }
}
function v8sResetHk(id) {
  const hm = P.app.hotkeyManager; if (!hm) return false;
  try { if (hm.removeHotkeys) hm.removeHotkeys(v8sFullId(id)); else if (hm.setHotkeys) hm.setHotkeys(v8sFullId(id), (hm.getDefaultHotkeys && hm.getDefaultHotkeys(v8sFullId(id))) || []); if (hm.bake) hm.bake(); if (hm.save) hm.save(); return true; } catch (e) { return false; }
}

function v8sKeysInit(pl) {
  V8S_KEYS.filter((k) => !k.existing).forEach((k) => pl.addCommand({ id: k.id, name: k.name, callback: () => k.run() }));
  const st = { t: 0 };
  pl.registerDomEvent(document, 'keydown', (e) => {
    if (!pl.settings.v8sG) return;
    const t = e.target, ok = !t || t === document.body || !t.closest || t.closest('.hub-root, .v8s-navview, .markdown-preview-view, .workspace-leaf-content[data-type="hub-v8s-nav"]');
    if (!ok) { st.t = 0; return; }
    const r = v8sGKey(st, e, Date.now());
    if (r && r !== 'wait') { e.preventDefault(); v8sGo(r); }
  });
}

/* ----- the settings group (added after the others, like the Navigation and editor group in 57-e1-editor.js) ----- */
function v8sKeysSettings(tab) {
  const pl = P, S = pl.settings, U = pl.ui, el = tab.containerEl, title = 'Menu and shortcuts';
  const wrap = h('div', { class: 'hub-sg', 'data-level': 'more' }), bd = h('div', { class: 'hub-sgb' });
  const open = U.setOpen[title] !== undefined ? U.setOpen[title] : false;
  const hd = h('button', { class: 'hub-sgh', 'aria-expanded': String(open), onclick: () => { const o = !wrap.classList.contains('open'); wrap.classList.toggle('open', o); hd.setAttribute('aria-expanded', String(o)); U.setOpen[title] = o; pl.saveUi(); } }, ico('chev', 'ch'), h('span', { class: 'hub-as-gi' }, ico('compass')), h('span', { class: 't', text: title }), h('span', { class: 'd', text: 'Sidebar menu, breadcrumbs and keyboard shortcuts' }));
  wrap.classList.toggle('open', open); wrap.classList.toggle('hidetab', U.setTab !== 'more');
  add(wrap, [hd, bd]); el.append(wrap);
  new Setting(bd).setName('Menu').setHeading();
  new Setting(bd).setName('Navigation').setDesc('Sidebar puts the menu in Obsidian\'s left sidebar, so pages use the full width. Inline rail keeps the menu beside each page. Obsidian does not let a plugin set the sidebar\'s width: drag its edge to the width you like.')
    .addDropdown((d) => { d.addOption('sidebar', 'Sidebar (default)'); d.addOption('inline', 'Inline rail'); d.setValue(S.v8sNav === 'inline' ? 'inline' : 'sidebar').onChange(async (v) => { S.v8sNav = v; await pl.savePlugin(); await v8sApplyNav(); }); })
    .addButton((b) => b.setButtonText('Open sidebar').onClick(() => v8sEnsureView(true)));
  new Setting(bd).setName('Breadcrumbs').setDesc('A slim bar at the top of every page: ' + NAME() + ' › page › tab › open note. Each part is a link.').addToggle((t) => t.setValue(S.v8sCrumbs !== false).onChange(async (v) => { S.v8sCrumbs = v; await pl.savePlugin(); pl.refresh(); }));
  new Setting(bd).setName('Keyboard shortcuts').setHeading();
  bd.append(h('p', { class: 'setting-item-description', text: 'Change presses the keys you want. A key already used by another command is named before it is saved. The same commands are in Settings, Hotkeys, under ' + NAME() + '. Obsidian runs these anywhere, so they all need Cmd, Ctrl or Alt.' }));
  const list = h('div', { class: 'v8s-keys' }); bd.append(list);
  const draw = () => {
    v8sStopRec(); list.empty();
    V8S_KEYS.forEach((k) => {
      const keyEl = h('kbd', { class: 'v8s-key', text: v8sKeyText(k.id) }), msg = h('div', { class: 'v8s-keymsg hub-small' });
      const change = h('button', { class: 'hub-btn sm', text: 'Change', 'data-tip': 'Press the keys you want for this' });
      const reset = h('button', { class: 'hub-btn flat sm', text: 'Reset', 'data-tip': 'Set the suggested key, ' + v8sHkText(k.def) });
      const stop = (m) => { if (V8S_REC) V8S_REC = null; document.removeEventListener('keydown', onKey, true); change.textContent = 'Change'; keyEl.classList.remove('rec'); if (m !== undefined) msg.textContent = m; if (m === '') draw(); };
      const apply = (hk) => { if (!v8sSaveHk(k.id, hk)) { stop('Obsidian would not let ' + NAME() + ' change this. Use Settings, Hotkeys.'); return; } stop(''); };
      function onKey(e) {
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Escape') { stop(''); return; }
        const hk = v8sEventToHk(e, v8sIsMac()); if (!hk) return;
        if (!v8sHkValid(hk)) { msg.textContent = 'Add Cmd, Ctrl or Alt so it does not type into a note.'; return; }
        const clash = v8sFindConflicts(hk, v8sFullId(k.id), pl.app, v8sIsMac());
        if (clash.length) {
          document.removeEventListener('keydown', onKey, true); keyEl.classList.remove('rec'); change.textContent = 'Change';
          msg.empty(); msg.append(v8sHkText(hk) + ' is already used by ' + clash.slice(0, 2).map((c) => c.name).join(' and ') + '. ', h('button', { class: 'hub-btn flat sm', text: 'Use it anyway', onclick: () => apply(hk) }), h('button', { class: 'hub-btn flat sm', text: 'Cancel', onclick: () => { msg.textContent = ''; } }));
          return;
        }
        apply(hk);
      }
      change.addEventListener('click', () => {
        if (!v8sHkApi()) { msg.textContent = 'This Obsidian does not allow it here. Opening Hotkeys instead.'; e1OpenHotkeys(); return; }
        if (change.textContent !== 'Change') { stop(''); return; }
        v8sStopRec(); msg.textContent = ''; change.textContent = 'Press keys… (Esc cancels)'; keyEl.classList.add('rec'); document.addEventListener('keydown', onKey, true); V8S_REC = () => stop();
      });
      reset.addEventListener('click', () => { if (v8sResetHk(k.id)) { msg.textContent = ''; draw(); } else e1OpenHotkeys(); });
      list.append(h('div', { class: 'v8s-keyrow' }, h('div', { class: 'v8s-keyname' }, h('b', { text: k.name }), k.hint ? h('span', { class: 'hub-muted hub-small', text: k.hint }) : null), keyEl, change, reset, msg));
    });
  };
  draw();
  new Setting(bd).setName('Page jumps with g').setDesc('Press g, then a letter: h Home, c Capture, w Write, t Tasks, s Search, l Library, g Garden, p People, r Review, a Assistant, f Life. Only works outside text fields and the editor. Off by default.').addToggle((t) => t.setValue(!!S.v8sG).onChange(async (v) => { S.v8sG = v; await pl.savePlugin(); }));
}
(function v8sPatchSettings() {
  try {
    SETTINGS_SECTIONS.shortcuts = { level: 'more', group: 'Menu and shortcuts' }; SETTINGS_SECTIONS.navigation = { level: 'more', group: 'Menu and shortcuts', anchor: 'Navigation' };
    const orig = HubSettingTab.prototype.display;
    HubSettingTab.prototype.display = function () { orig.call(this); try { v8sKeysSettings(this); } catch (e) { console.error('v8s settings', e); } };
  } catch (e) { /* the settings tab is optional */ }
})();
