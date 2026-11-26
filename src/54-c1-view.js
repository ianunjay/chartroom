/* ---------- the assistant chat view (prefix c1) ----------
   Replaces the old view in 07-assistant.js. Differences: saved chats with a list, context chips and rules, the model picker in the composer,
   copyable replies, a collapsible "Sent to the model", named error cards, and per-change Apply / Reject cards with Undo. */
const C1_OPLABEL = { status: 'Change status', task: 'Add task', archive: 'Archive inbox line', note: 'New note', prop: 'Property', props: 'Properties', edit: 'Edit text', append: 'Add to the end' };
/* A popover that opens above its button, for the controls at the bottom of the chat. */
/* The short name for the model pill: its label, or the raw id for a model you typed. */
function c1ModelName(eff) { const pv = PROVIDERS[eff.provider], m = pv && pv.models.find((x) => x.id === eff.model); return m ? m.label : String(eff.model || '').replace(/^.*\//, ''); }
function c1PopUp(btn, build) {
  pop(btn, (p, again) => { build(p, again); });
  const p = openPop; if (!p) return;
  c1PlaceMenu(btn, p, true); window.setTimeout(() => c1PlaceMenu(btn, p, true), 0);
}
async function c1CopyText(text, label) { try { await navigator.clipboard.writeText(text); toast(label || 'Copied'); } catch (e) { toast('Could not copy here'); } }
/* What was sent, as a plain object saved with the reply. */
function c1SentInfo(built, eff, list) {
  const notes = built.report.filter((r) => r.path), sections = built.report.filter((r) => r.section);
  const lastUser = list.slice().reverse().find((m) => m.role === 'user');
  return { provider: eff.provider, model: eff.model, chars: built.sys.length, tokens: Math.round(built.sys.length / 4), parts: built.parts, ops: built.ops, sections: sections.map((s) => ({ title: s.section, chars: s.chars })), notes: notes.map((r) => ({ title: r.title, path: r.path, mode: r.mode, chars: r.chars, why: r.why || '' })),
    msgCount: list.length, last: lastUser ? String(lastUser.content).slice(0, 200) : '', full: built.sys, at: Date.now() };
}
function c1SentPanel(info, open) {
  const d = h('details', { class: 'hub-c1-sent' }, h('summary', { 'data-tip': 'Exactly what left your device with this question: the instructions, which notes, and how much text', text: 'Sent to the model · ≈ ' + info.tokens.toLocaleString() + ' tokens · ' + (function (c) { return c + (c === 1 ? ' note' : ' notes'); })(info.notes.filter((n) => n.mode !== 'hidden').length) }));
  if (open) d.setAttribute('open', '');
  const body = h('div', { class: 'hub-c1-sentb' });
  body.append(h('div', null, h('b', { text: 'Model: ' }), (PROVIDERS[info.provider] ? PROVIDERS[info.provider].label : info.provider) + ' · ' + info.model + (info.usedModel && info.usedModel !== info.model ? ' (answered by fallback ' + info.usedModel + ')' : '')),
    h('div', null, h('b', { text: 'Instructions: ' }), 'the module prompt and your style (' + info.parts.prompt.toLocaleString() + ' characters)' + (info.parts.protocol ? ', plus the rules for proposing changes (' + info.ops.join(', ') + ')' : ', read only: no changes can be proposed') + '.'),
    h('div', null, h('b', { text: 'Your messages: ' }), info.msgCount + ' in this chat go along; the latest is "' + info.last + (info.last.length >= 200 ? '…' : '') + '"'));
  if (info.sections.length) body.append(h('div', { class: 'hub-sub3', text: 'Sections of notes and context' }), h('ul', { class: 'hub-rows hub-c1-pvl' }, info.sections.map((s) => h('li', null, h('span', { class: 'tx', text: s.title }), h('span', { class: 'hub-muted hub-small', text: '  ' + s.chars.toLocaleString() + ' characters' })))));
  if (info.notes.length) body.append(h('div', { class: 'hub-sub3', text: 'Notes read' }), h('ul', { class: 'hub-rows hub-c1-pvl' }, info.notes.slice(0, 60).map((n) => h('li', null, h('span', { class: 'tx', text: n.title }),
    h('span', { class: 'hub-chip', 'data-hue': n.mode === 'full' ? 'sage' : n.mode === 'titles' ? 'butter' : 'rose', text: n.mode === 'full' ? n.chars.toLocaleString() + ' characters' : n.mode === 'titles' ? 'title only' : 'hidden' }), n.why ? h('span', { class: 'hub-muted hub-small', text: '  ' + n.why }) : null))));
  else body.append(h('div', { class: 'hub-muted hub-small', text: 'No note text was read for this question.' }));
  if (info.full) {
    const pre = h('pre', { class: 'hub-c1-raw hub-hide', text: info.full });
    body.append(h('button', { class: 'hub-btn flat', text: 'Show the exact text', onclick: (e) => { pre.classList.toggle('hub-hide'); e.currentTarget.textContent = pre.classList.contains('hub-hide') ? 'Show the exact text' : 'Hide the exact text'; } }), h('button', { class: 'hub-btn flat', text: 'Copy', onclick: () => c1CopyText(info.full) }), pre);
  } else body.append(h('div', { class: 'hub-muted hub-small', text: 'The exact text is not kept after Obsidian restarts.' }));
  d.append(body); return d;
}
/* One diff body in the GitHub manner: a line-number gutter, a +/- marker, then the text. */
function c1DiffBody(lines) {
  const ls = h('div', { class: 'ls hub-as-ls' });
  lines.forEach(([kd, t]) => ls.append(h('div', { class: kd + ' hub-as-dl' }, h('span', { class: 'n' }), h('span', { class: 'sg', text: kd === 'a' ? '+' : kd === 'd' ? '−' : '' }), h('span', { class: 'tx', text: String(t).replace(/^[-+ ] ?/, '') }))));
  return ls;
}
/* A new chat starts with the note open in the editor already shared (it follows the active note). Done once per chat, so removing the chip sticks. */
function c1Seed(c) {
  try { if (c && !c.seeded && !(c.msgs && c.msgs.length)) { c.seeded = true; const f = a8CurrentFile(); c.ctx = c.ctx || []; if (f && f.extension === 'md' && !c.ctx.some((x) => x.k === 'current')) c.ctx.unshift({ k: 'current' }); } } catch (e) { /* no editor yet */ }
  return c;
}
function c1FreshChat(mod) { return c1Seed(c1NewChat(mod)); }
class AssistantView extends ItemView {
  constructor(leaf) { super(leaf); this.modId = P.ui.module || ''; this.err = null; this.busy = false; this.draft = ''; this.cur = null; this.c1scope = null; this.status = ''; this.pending = null; }
  getViewType() { return VIEW_ASSISTANT; }
  getDisplayText() { return NAME() + ' assistant'; }
  getIcon() { return 'sparkles'; }
  async onOpen() {
    this.contentEl.addClass('hub-assist'); await loadModules(); await c1LoadChats(); try { await c1LoadRulebook(); } catch (e) { /* built-in rules are used */ }
    const mine = C1_STORE.list.filter((c) => c.mod === this.mod().id).sort((a, b) => c1ChatMs(b) - c1ChatMs(a))[0];
    this.cur = mine ? c1Seed(mine) : null; this.draw(); this.laWatchWidth(); this.c1watchKeyboard();
    this.registerEvent(P.app.workspace.on('file-open', () => this.c1follow()));
    this.registerEvent(P.app.workspace.on('active-leaf-change', () => this.c1follow()));
  }
  /* Phone: the on-screen keyboard covers the bottom of the pane instead of resizing it, which hid the message box. Measure how much of
     the pane the keyboard covers and lift the pane's content by that much, so the box and the latest reply stay visible. */
  c1watchKeyboard() {
    try {
      if (!activeDocument.body.classList.contains('is-mobile')) return;
      const el = this.contentEl, vv = window.visualViewport;
      let capKb = 0; /* height reported by the app's keyboard event, when there is one */
      const fit = () => {
        if (!el.isConnected) return;
        el.setCssProps({ '--hub-kb': '0px' });
        const bottom = el.getBoundingClientRect().bottom;
        const viaVv = vv ? bottom - (vv.offsetTop + vv.height) : 0;
        const viaEvt = capKb > 0 ? bottom - (window.innerHeight - capKb) : 0;
        const typing = el.contains(activeDocument.activeElement) && /^(TEXTAREA|INPUT)$/.test(activeDocument.activeElement.tagName);
        let covered = Math.max(0, Math.round(Math.max(viaVv, viaEvt)));
        if (!typing && !capKb) covered = Math.max(0, Math.round(viaVv));
        el.setCssProps({ '--hub-kb': (covered > 80 ? covered : 0) + 'px' });
        if (covered > 80) { const box = el.querySelector('.hub-c1-compose, .hub-as-compose'); if (box && box.scrollIntoView) box.scrollIntoView({ block: 'end' }); }
      };
      const soon = () => { [0, 120, 300, 600, 1000].forEach((ms) => window.setTimeout(fit, ms)); };
      const evt = (e) => { capKb = (e && e.keyboardHeight) || 0; soon(); };
      const evtHide = () => { capKb = 0; soon(); };
      const on = (t, n, f, o) => { t.addEventListener(n, f, o); this.register(() => t.removeEventListener(n, f, o)); };
      if (vv) { on(vv, 'resize', fit); on(vv, 'scroll', fit); }
      on(window, 'keyboardWillShow', evt); on(window, 'keyboardDidShow', evt); on(window, 'keyboardWillHide', evtHide); on(window, 'keyboardDidHide', evtHide);
      on(el, 'focusin', (e) => { if (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) soon(); });
      on(el, 'focusout', () => { capKb = 0; soon(); });
    } catch (e) { /* the pane keeps its normal height */ }
  }
  /* The shared "Current note" chip and the count line follow the note you switch to, without redrawing the chat. */
  c1follow() {
    try {
      const el = this.contentEl; if (!el) return;
      el.querySelectorAll('.hub-c1-curlab').forEach((n) => { n.textContent = c1ChipLabel({ k: 'current' }); });
    } catch (e) { /* view closing */ }
  }
  mod() {
    const mods = P.modules();
    if (this.modId.startsWith('note:')) {
      const path = this.modId.slice(5), n = P.store.notes().find((x) => x.path === path);
      if (n) return { id: this.modId, name: n.t, file: n.file, trigger: '', run: '', reads: ['current', 'search'], writes: [], approval: 'read only', model: '', prompt: (this.bodies && this.bodies[path]) || '', noteBody: true };
    }
    return mods.find((m) => m.id === this.modId) || laLifeMod() || mods[0] || { id: '', name: 'No module', trigger: '', run: '', reads: [], writes: [], approval: 'read only', model: '', prompt: 'You are a helpful assistant for an Obsidian vault.' };
  }
  chatObj() { if (!this.cur) this.cur = c1FreshChat(this.mod().id); return this.cur; }
  list() { return this.chatObj().msgs; }
  saveChat() {
    const c = this.chatObj(); c.updated = Date.now(); c.mod = this.mod().id; c.title = c1Title(c.msgs);
    if (C1_STORE && C1_STORE.list.indexOf(c) < 0) C1_STORE.list.push(c);
    c1Save();
  }
  newChat() { this.laCancel(); this.cur = c1FreshChat(this.mod().id); this.err = null; this.c1scope = null; P.assistantExtra = null; this.draw(); }
  openChat(id) {
    const c = C1_STORE.list.find((x) => x.id === id); if (!c) return;
    this.laCancel(); this.cur = c; this.err = null; this.c1scope = null; P.assistantExtra = null;
    if (c.mod && (P.modules().some((m) => m.id === c.mod) || c.mod.startsWith('note:'))) { this.modId = c.mod; if (!c.mod.startsWith('note:')) { P.ui.module = c.mod; P.saveUi(); } }
    this.draw();
  }
  async setModule(id) {
    const changed = id !== this.modId; if (changed) this.laCancel(); this.modId = id; this.err = null; P.assistantExtra = null; this.c1scope = null;
    if (id.startsWith('note:')) {
      const n = P.store.notes().find((x) => x.path === id.slice(5));
      this.bodies = this.bodies || {};
      if (n) this.bodies[n.path] = stripFrontmatter(await P.app.vault.cachedRead(n.file));
    } else { P.ui.module = id; P.saveUi(); x1Touch(id); }
    if (!(this.cur && !this.cur.msgs.length && !changed)) { if (!this.cur || this.cur.msgs.length || changed) this.cur = c1FreshChat(id); }
    this.draw();
  }
  /* ----- header ----- */
  historyPop(btn) {
    pop(btn, (p, again) => {
      const L = C1_STORE.list.filter((c) => c.msgs.length).sort((a, b) => c1ChatMs(b) - c1ChatMs(a));
      p.classList.add('hub-as-hist');
      p.append(h('div', { class: 'hub-as-hh' }, h('b', { text: 'Chats' }), h('button', { class: 'hub-btn flat sm', text: '+ New chat', onclick: () => { closePop(); this.newChat(); } })));
      if (!L.length) { p.append(h('div', { class: 'hub-muted hub-small hub-as-hempty', text: 'No saved chats yet. Chats are kept here after you send a message.' })); return; }
      const list = h('div', { class: 'hub-as-hlist' }), q = h('input', { type: 'search', class: 'hub-as-hsearch', placeholder: 'Search chats', 'aria-label': 'Search chats' });
      const fill = () => {
        list.empty(); const needle = c1Low(q.value);
        const shown = L.filter((c) => !needle || c1Low(c.title).indexOf(needle) >= 0 || c.msgs.some((m) => c1Low(String(m.content)).indexOf(needle) >= 0)).slice(0, 40);
        if (!shown.length) list.append(h('div', { class: 'hub-muted hub-small hub-as-hempty', text: 'No chat matches that.' }));
        shown.forEach((c) => {
          const mod = P.modules().find((m) => m.id === c.mod);
          list.append(h('div', { class: 'hub-c1-hrow' + (this.cur && this.cur.id === c.id ? ' on' : '') },
            h('button', { class: 'hub-btn flat start hub-c1-hbtn', onclick: () => { closePop(); this.openChat(c.id); } }, h('b', { text: c.title }), h('span', { class: 'hub-muted hub-small', text: (mod ? mod.name : c.mod.startsWith('note:') ? 'Prompt note' : 'Chat') + ' · ' + c1WhenText(c1ChatMs(c)) + ' · ' + c.msgs.length + ' messages' })),
            h('button', { class: 'hub-btn flat hub-c1-hdel', 'aria-label': 'Delete this chat', 'data-tip': 'Delete this chat. You can undo for a few seconds.', onclick: () => {
              const i = C1_STORE.list.indexOf(c); C1_STORE.list.splice(i, 1); c1Save(); if (this.cur === c) this.cur = null;
              toast('Chat deleted', () => { C1_STORE.list.push(c); c1Save(); this.draw(); }); again(); this.draw(); } }, ico('x'))));
        });
        applyTips(list);
      };
      q.addEventListener('input', fill); p.append(q, list); fill();
      let armed = false;
      const b = h('button', { class: 'hub-btn flat start hub-c1-clear', text: 'Clear all ' + L.length + ' chats', onclick: () => { if (!armed) { armed = true; b.textContent = 'Click again to delete all ' + L.length + ' chats'; return; } const old = C1_STORE.list.slice(); C1_STORE.list = []; this.cur = null; c1Save(); closePop(); toast('All chats cleared', () => { C1_STORE.list = old; c1Save(); this.draw(); }); this.draw(); } });
      p.append(b);
    });
  }
  modelPop(btn) {
    const mod = this.mod(); let q = '';
    c1PopUp(btn, (p, again) => {
      p.classList.add('hub-as-mp'); p.setAttribute('role', 'listbox'); p.empty();
      const A = P.ui.asst, cur = effectiveModel(mod), pick = (provider, model) => { A.provider = provider; A.model = model; P.saveUi(); closePop(); this.draw(); };
      const groups = Object.keys(PROVIDERS).map((k) => {
        const pv = PROVIDERS[k], mine = (P.settings.catalog[k] || []).filter((m) => !pv.models.some((r) => r.id === m.id)).slice(0, 10);
        return { k, pv, keyed: !!P.getKey(k) || !!pv.keyless, rows: pv.models.map((m) => ({ id: m.id, label: m.label, hint: String(m.note || '').replace(/\.\s+/, ' \u00b7 ') })).concat(mine.map((m) => ({ id: m.id, label: m.label, hint: 'From your account' }))) };
      });
      const total = groups.reduce((n, g) => n + g.rows.length, 0), def = resolveModel(P.settings, cur.provider, mod.model);
      const search = total > 8 ? h('input', { type: 'search', class: 'hub-as-ms', placeholder: 'Search models', 'aria-label': 'Search models', oninput: (e) => { q = e.target.value; fill(); } }) : null;
      const list = h('div', { class: 'hub-as-ml' });
      const fill = () => {
        list.empty(); const n = c1Low(q.trim()); let shown = 0;
        if (!n || 'module default'.indexOf(n) >= 0) { list.append(c1Opt('Module default', 'Uses ' + def, !A.model, () => pick(A.provider || cur.provider, ''), { cls: 'def' })); shown++; }
        groups.forEach((g) => {
          const rows = g.rows.filter((r) => !n || c1Low(r.label + ' ' + r.id + ' ' + g.pv.label).indexOf(n) >= 0);
          if (!rows.length) return; shown += rows.length;
          list.append(h('div', { class: 'hub-as-mg' }, h('span', { text: g.pv.label }), g.keyed ? null : h('em', { text: 'No key yet' })));
          rows.forEach((r) => list.append(c1Opt(r.label, r.hint, cur.provider === g.k && cur.model === r.id && !!A.model, () => pick(g.k, r.id), { tip: g.keyed ? null : 'No ' + g.pv.label + ' key yet. Add one in Settings, then this model will answer.' })));
        });
        if (!shown) list.append(h('div', { class: 'hub-as-mnone', text: 'No model matches "' + q.trim() + '". Use its ID below.' }));
        applyTips(list);
      };
      const inp = h('input', { type: 'text', class: 'hub-as-mid', placeholder: 'Or type a model ID for ' + PROVIDERS[cur.provider].label, 'aria-label': 'Another model ID', value: '', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) pick(cur.provider, e.target.value.trim()); } });
      const fb = (P.settings.c1Fallback || {})[cur.provider];
      if (search) p.append(search);
      p.append(list, h('div', { class: 'hub-as-mf' }, inp, h('small', { text: 'Applies to this chat. ' + (fb ? 'If the model is busy, ' + fb + ' is tried next.' : 'No fallback model is set. You can add one in Assistant settings.') })));
      fill(); c1MenuKeys(p);
      window.setTimeout(() => { try { (search || list.querySelector('.hub-as-opt.on') || list.querySelector('.hub-as-opt')).focus(); } catch (e) { /* gone */ } }, 0);
    });
  }
  /* ----- context chips ----- */
  addPop(btn) {
    const chat = this.chatObj(), done = () => { closePop(); this.draw(); }, add1 = (c) => { chat.ctx = chat.ctx || []; chat.ctx.push(c); this.saveChat(); done(); };
    let step = '';
    c1PopUp(btn, (p, again) => {
      p.empty();
      const back = () => h('button', { type: 'button', class: 'hub-as-back', onclick: () => { step = ''; again(); } }, ico('chev', 'flip'), h('span', { text: 'Back' }));
      const has = (k) => (chat.ctx || []).some((c) => c.k === k);
      if (!step) {
        p.classList.add('hub-as-menu', 'hub-as-cm');
        const grp = (t) => p.append(h('div', { class: 'hub-as-mg' }, h('span', { text: t })));
        const item = (icon, label, hint, tip, fn, off) => p.append(c1Opt(label, hint, false, fn, { icon, tip, off }));
        grp('Share with the assistant');
        item('bookmark', 'Current note', has('current') ? 'Already shared' : 'Follows the note you have open', 'The note you have open. It follows you when you switch notes.', () => add1({ k: 'current' }), has('current'));
        item('layers', 'Open tabs (' + c1OpenTabs().length + ')', has('tabs') ? 'Already shared' : 'Every note open in a tab', 'All notes open in tabs. You can untick single tabs afterwards.', () => add1({ k: 'tabs', off: [] }), has('tabs'));
        item('link', 'Linked notes', has('links') ? 'Already shared' : 'Notes linked to or from this one', 'Notes that link to or from the current note.', () => add1({ k: 'links', off: [] }), has('links'));
        grp('Choose');
        item('clip', 'A note', 'Pick one by title', 'Pick one note by title.', () => { step = 'note'; again(); });
        item('board', 'A folder', 'Its ten newest notes', 'The ten newest notes in a folder.', () => { step = 'folder'; again(); });
        item('filter', 'By property', 'For example type is Meetings', 'Notes where a property has a value, such as type = Meetings.', () => { step = 'prop'; again(); });
        item('tag', 'By tag', 'Every note with a tag', 'Notes with a tag.', () => { step = 'tag'; again(); });
        item('search', 'A search', 'Best matches, found when you send', 'The best matches for a search, found when you send.', () => { step = 'search'; again(); });
        p.append(h('div', { class: 'hub-as-mfoot' }, h('button', { type: 'button', class: 'hub-as-opt quiet', onclick: () => { closePop(); c1OpenRules(); } }, h('span', { class: 'oi' }, ico('filter')), h('span', { class: 'ot' }, h('b', { text: 'Rules: what it may never see' })))));
        applyTips(p); c1MenuKeys(p);
        return;
      }
      p.classList.remove('hub-as-menu', 'hub-as-cm'); p.append(back());
      if (step === 'note') {
        const res = h('div', { class: 'hub-c1-pick' }), inp = h('input', { type: 'text', placeholder: 'Note title', 'aria-label': 'Note title' });
        const fill = () => { res.empty(); const q = c1Low(inp.value); P.store.notes().filter((n) => !q || n.t.toLowerCase().indexOf(q) >= 0).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 8).forEach((n) => res.append(h('button', { class: 'hub-btn flat start', text: n.t, onclick: () => add1({ k: 'note', path: n.path, title: n.t }) }))); };
        inp.addEventListener('input', fill); p.append(inp, res); fill(); window.setTimeout(() => { try { inp.focus(); } catch (e) { /* gone */ } }, 0);
      } else if (step === 'folder') {
        const res = h('div', { class: 'hub-c1-pick' }), inp = h('input', { type: 'text', placeholder: 'Folder', 'aria-label': 'Folder' });
        const fill = () => { res.empty(); const q = c1Low(inp.value); c1Folders().filter((f) => !q || f.toLowerCase().indexOf(q) >= 0).slice(0, 10).forEach((f) => res.append(h('button', { class: 'hub-btn flat start', text: f, onclick: () => add1({ k: 'folder', path: f }) }))); };
        inp.addEventListener('input', fill); p.append(inp, res); fill();
      } else if (step === 'prop') {
        const D = c1Dict(), keys = D.props.filter((x) => x.n >= 2).slice(0, 40).map((x) => x.key), kin = h('input', { type: 'text', list: 'hub-c1-pk', placeholder: 'Property, e.g. type', 'aria-label': 'Property' }), vin = h('input', { type: 'text', placeholder: 'Value, e.g. Meetings (empty = has it)', 'aria-label': 'Value' });
        p.append(h('datalist', { id: 'hub-c1-pk' }, keys.map((k) => h('option', { value: k }))), kin, vin, h('button', { class: 'hub-btn pri', text: 'Add', onclick: () => { if (kin.value.trim()) add1({ k: 'prop', key: kin.value.trim(), value: vin.value.trim() }); } }));
      } else if (step === 'tag') {
        const tags = new Map(); P.store.notes().forEach((n) => n.tg.forEach((t) => c1Inc(tags, t)));
        const res = h('div', { class: 'hub-c1-pick' }), inp = h('input', { type: 'text', placeholder: 'Tag', 'aria-label': 'Tag' });
        const fill = () => { res.empty(); const q = c1Low(inp.value).replace(/^#/, ''); c1Top(tags, 200).filter(([t]) => !q || t.toLowerCase().indexOf(q) >= 0).slice(0, 10).forEach(([t, n]) => res.append(h('button', { class: 'hub-btn flat start', text: '#' + t + ' (' + n + ')', onclick: () => add1({ k: 'tag', tag: t }) }))); };
        inp.addEventListener('input', fill); p.append(inp, res); fill();
      } else if (step === 'search') {
        const inp = h('input', { type: 'text', placeholder: 'What to search for', 'aria-label': 'Search', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value.trim()) add1({ k: 'search', q: e.target.value.trim() }); } });
        p.append(inp, h('div', { class: 'hub-muted hub-small', text: 'Press Enter. The best notes for this search are found each time you send.' }));
      }
    });
  }
  chipsRow(mod) {
    const chat = this.chatObj(), row = h('div', { class: 'hub-c1-chips' });
    (mod.reads.length ? mod.reads : []).forEach((r) => row.append(h('span', { class: 'hub-chip hub-c1-mod', 'data-tip': 'This module always reads "' + r + '" because its note says so. Change it by editing the module note.', text: r })));
    const chips = (chat.ctx || []).slice();
    chips.forEach((c, i) => {
      const f = c1Resolve(c), n = f.length, gated = f.filter((x) => c1Gate(x).mode === 'hidden').length;
      const el = h('span', { class: 'hub-chip focus hub-c1-chip hub-h6-chip' + (n || c.k === 'search' ? '' : ' empty'), 'data-tip': C1_CHIP_TIP[c.k] + (gated ? ' ' + gated + ' hidden by your rules.' : '') + (c.k === 'tabs' || c.k === 'links' ? '' : '') },
        (c.k === 'tabs' || c.k === 'links') ? h('button', { class: 'hub-c1-cl', text: c1ChipLabel(c), onclick: (e) => this.tabsPop(e.currentTarget, c) }) : h('span', { class: c.k === 'current' ? 'hub-c1-curlab' : '', text: c1ChipLabel(c) }),
        h('button', { class: 'hub-c1-x', 'aria-label': 'Stop sharing ' + c1ChipLabel(c), onclick: () => { chat.ctx.splice(i, 1); this.saveChat(); this.draw(); } }, ico('x')));
      row.append(el);
    });
    if (P.assistantContext && !chips.some((c) => c.k === 'note' && c.path === P.assistantContext.path)) row.append(h('span', { class: 'hub-chip focus hub-c1-chip', 'data-tip': 'This note was attached from another page. Click the cross to remove it.' }, h('span', { text: 'note: ' + P.assistantContext.t }), h('button', { class: 'hub-c1-x', 'aria-label': 'Remove attached note', onclick: () => { P.assistantContext = null; this.draw(); } }, ico('x'))));
    if (P.assistantExtra) row.append(h('span', { class: 'hub-chip focus hub-c1-chip', 'data-tip': 'Text built by the page you came from is attached to the next message. Click the cross to remove it.' }, h('span', { text: 'page context' }), h('button', { class: 'hub-c1-x', 'aria-label': 'Remove page context', onclick: () => { P.assistantExtra = null; this.draw(); } }, ico('x'))));
    if (P.settings.aiTitlesOnly) row.append(h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'Privacy mode: note text is never sent', text: 'titles only' }));
    return row;
  }
  tabsPop(btn, c) {
    c1PopUp(btn, (p, again) => {
      const all = c.k === 'tabs' ? c1OpenTabs() : c1Linked(P.app.workspace.getActiveFile());
      p.append(h('h4', { text: c.k === 'tabs' ? 'Open tabs shared' : 'Linked notes shared' }));
      if (!all.length) p.append(h('div', { class: 'hub-muted hub-small', text: 'Nothing here right now.' }));
      all.forEach((f) => { const on = (c.off || []).indexOf(f.path) < 0, g = c1Gate(f).mode; p.append(h('label', { class: 'hub-c1-trow' }, h('input', { type: 'checkbox', class: 'hub-cb', checked: on ? true : null, onchange: (e) => { c.off = e.target.checked ? (c.off || []).filter((x) => x !== f.path) : (c.off || []).concat(f.path); this.saveChat(); this.draw(); again(); } }), h('span', { text: f.basename }), g !== 'full' ? h('span', { class: 'hub-chip', 'data-hue': g === 'hidden' ? 'rose' : 'butter', text: g === 'hidden' ? 'hidden by rule' : 'title only' }) : null)); });
    });
  }
  draw() {
    const el = this.contentEl; el.empty(); C1_CUR_CHAT = this.chatObj();
    const mod = this.mod(), eff = effectiveModel(mod), prov = PROVIDERS[eff.provider], hasKey = !!P.getKey(eff.provider) || !!prov.keyless;
    const rulesOn = c1Rules().filter((r) => r.on !== false).length;
    el.append(h('div', { class: 'hub-dh2 hub-as-head hub-x1-head' },
      h('div', { class: 'row' }, this.x1Pill(mod), h('span', { class: 'ctlrow' },
        h('button', { class: 'hub-btn flat', 'aria-label': 'Chat history', 'data-tip': 'Your saved chats: open one, delete one, or clear them all', onclick: (e) => this.historyPop(e.currentTarget) }, ico('clock')),
        h('button', { class: 'hub-btn flat', 'aria-label': 'New chat', 'data-tip': 'Start a fresh conversation. The old one stays in your history.', onclick: () => this.newChat() }, ico('plus')),
        h('button', { class: 'hub-btn flat', 'aria-label': 'Connection settings', 'data-tip': 'Open the settings for this plugin', onclick: () => P.openSettings('assistant') }, ico('sliders')))),
      this.x1Context(mod)));
    this.chatEl = h('div', { class: 'hub-chat', 'aria-live': 'polite' });
    el.append(this.chatEl);
    this.slash = h('div', { class: 'hub-slash hub-hide' });
    this.input = h('textarea', { rows: '1', placeholder: (activeDocument.body.classList.contains('is-mobile') ? 'Ask or log anything' : 'Ask or log anything. It picks the tool'), 'aria-label': 'Message', onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.submit(); } else if (e.key === 'Escape') this.slash.classList.add('hub-hide'); } });
    this.input.value = this.draft; this.input.classList.add('hub-as-input');
    const grow = () => { this.input.setCssProps({ height: '' }); this.input.classList.add('hub-c1-measure'); const gh = Math.min(140, this.input.scrollHeight); this.input.classList.remove('hub-c1-measure'); this.input.setCssProps({ height: gh + 'px' }); };
    this.input.addEventListener('input', () => { this.draft = this.input.value; grow(); this.drawSlash(); });
    const lastTok = this.tok ? '≈ ' + this.tok.toLocaleString() + ' tokens in the last request' : '';
    const sendBtn = h('button', { class: 'hub-as-send hub-c1-send' + (this.busy ? ' busy' : ''), 'aria-label': this.busy ? 'Working' : 'Send', 'data-tip': 'Send your message. Enter also sends; Shift+Enter adds a line.', disabled: this.busy ? true : null, onclick: () => this.submit() }, ico('send'));
    const chipsEl = this.chipsRow(mod), la = this.laComposer(mod);
    el.append(this.slash, h('div', { class: 'hub-compose hub-c1-compose hub-as-compose' }, h('div', { class: 'hub-as-card hub-c1-box' }, chipsEl, this.input, la.rec, la.ctl,
      h('div', { class: 'hub-as-bar hub-c1-foot' },
        h('button', { class: 'hub-as-ib hub-c1-addb', 'aria-label': 'Add context', 'data-tip': 'Choose which notes the assistant can read in this chat: current note, open tabs, linked notes, a folder, a property and more', onclick: (e) => this.addPop(e.currentTarget) }, ico('plus')),
        h('button', { class: 'hub-as-pill hub-c1-model' + (hasKey ? '' : ' nokey'), 'data-tip': hasKey ? 'Choose the provider and model for this chat. ' + lastTok : 'No key for ' + prov.label + ' yet. Click to pick another provider, or add a key in Settings.', onclick: (e) => this.modelPop(e.currentTarget) }, h('span', { class: 'tl', text: c1ModelName(eff) }), ico('down')),
        h('button', { class: 'hub-as-pill hub-c1-rules', 'aria-label': 'Rules' + (rulesOn ? ', ' + rulesOn + ' on' : ''), 'data-tip': 'Rules for what the assistant may never see, may see only as titles, or the only things it may see. Opens a preview of what is visible.', onclick: () => c1OpenRules() }, ico('filter'), h('span', { class: 'lb', text: 'Rules' + (rulesOn ? ' · ' + rulesOn : '') })),
        la.appr,
        h('small', { class: 'hub-as-tok', text: this.tok ? '≈ ' + this.tok.toLocaleString() + ' tokens' : '' }), la.mic, la.mic ? dictPicker() : null, sendBtn))));
    applyTips(el); this.renderChat();
  }
  drawSlash() {
    const v = this.input.value, m = /^\/(\w*)$/.exec(v);
    this.slash.empty();
    if (!m) { this.slash.classList.add('hub-hide'); return; }
    const hits = P.modules().filter((x) => x1Enabled(x) && x.trigger && (x.trigger.toLowerCase().indexOf('/' + m[1].toLowerCase()) === 0 || x.name.toLowerCase().indexOf(m[1].toLowerCase()) >= 0)).slice(0, 7);
    if (!hits.length) { this.slash.classList.add('hub-hide'); return; }
    this.slash.classList.remove('hub-hide');
    hits.forEach((x) => this.slash.append(h('button', { class: 'hub-btn flat start', onclick: () => { this.draft = ''; this.input.value = ''; this.slash.classList.add('hub-hide'); this.setModule(x.id); } }, h('code', { text: x.trigger }), ' ' + x.name)));
  }
  /* ----- scoped property actions ----- */
  c1showScope(kind, arg) { this.c1scope = c1ScopeNew(kind, arg); this.renderChat(); }
  async c1sendScope(notes) {
    const sc = this.c1scope; if (!sc || this.busy) return;
    try { P.assistantExtra = await c1ScopeContext(sc.kind, notes); } catch (e) { this.err = new C1Error('AST-UNK', { raw: String((e && e.message) || e) }); this.renderChat(); return; }
    this.c1scope = null; await this.submit((sc.kind === 'classify' ? 'Decide categories, type and topics for ' : 'Recommend properties for ') + notes.length + (notes.length === 1 ? ' note' : ' notes') + '.');
  }
  /* ----- conversation ----- */
  renderChat() {
    const chat = this.chatEl, mod = this.mod(), list = this.list();
    chat.empty();
    if (!list.length && !this.c1scope) {
      const isLife = laIsLife(mod), runOk = mod.run && !isLife ? mod.run : ''; /* la: run: life is a mode, not a question to send */
      const st = [runOk].concat(a8Starters(), STARTERS[mod.name.toLowerCase()] || (mod.noteBody ? [] : GENERIC_STARTERS)).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).filter((x) => !isLife || laStarterOk(x)).slice(0, isLife ? 8 : 4);
      const tiles = [];
      const tile = (icon, hue, title, sub, tip, fn) => h('button', { class: 'hub-as-tile', 'data-tip': tip || null, onclick: fn }, h('span', { class: 'hub-as-ti', 'data-hue': hue }, ico(icon)), h('span', { class: 'hub-as-tt' }, h('b', { text: title }), sub ? h('small', { text: sub }) : null));
      const icons = ['inbox', 'search', 'check', 'bulb'], hues = ['sky', 'sage', 'butter', 'rose'];
      st.forEach((x, i) => tiles.push(tile(i === 0 && runOk ? 'play' : icons[i % 4], hues[i % 4], x, i === 0 && runOk ? 'Run this module' : '', '', () => this.submit(x))));
      if (!isLife) tiles.push(tile('spark', 'teal', 'Suggest properties', 'Pick notes, then review the proposals', 'Choose which notes, preview the list, then get property recommendations from the properties you already use', () => c1OpenScope('tidy')));
      if (!isLife) tiles.push(tile('table', 'stone', 'Categories, type and topics', 'Decided by your Vault System rulebook', 'Choose which notes, then let the assistant decide categories, type and topics by your Vault System rulebook', () => c1OpenScope('classify')));
      chat.append(h('div', { class: 'hub-hint hub-as-empty' }, h('span', { class: 'hub-as-hero' }, ico('spark')), h('b', { class: 'ti', text: 'Assistant' }), h('div', { class: 'hub-as-blurb', text: 'Say what you want. It picks the right tool itself.' }), h('div', { class: 'hub-can', text: a8CanDo() }),
        h('div', { class: 'hub-as-tiles' }, tiles),
        h('a', { class: 'hub-link hub-small hub-as-more', text: 'What can it do? Open assistant settings', onclick: () => P.openSettings('assistant-everywhere') })));
    }
    list.forEach((m, i) => {
      if (m.life) { const lel = this.laMessage(m, i, list); if (m.trace) { const lc = lel.querySelector('.hub-as-col'); if (lc) lc.prepend(a8TraceEl(m.trace)); } chat.append(lel); return; } /* la: a message from the Life engine */
      if (m.role === 'user') { chat.append(h('div', { class: 'hub-msg me' }, h('div', { class: 'hub-c1-utext', text: m.content }), h('button', { class: 'hub-btn flat hub-c1-ucopy', 'aria-label': 'Copy your message', 'data-tip': 'Copy this message', text: 'Copy', onclick: () => c1CopyText(m.content) }))); return; }
      const box = h('div', { class: 'hub-msg hub-as-a' }), col = h('div', { class: 'hub-as-col' }), body = h('div', { class: 'md hub-c1-sel' });
      box.append(h('span', { class: 'hub-as-av', 'aria-hidden': 'true' }, ico('spark')), col); if (m.trace) col.append(a8TraceEl(m.trace)); col.append(body);
      (async () => {
        try { await obsidian.MarkdownRenderer.render(P.app, a8Shown(m), body, '', this); } catch (e) { body.textContent = a8Shown(m); }
        body.querySelectorAll('pre').forEach((pre) => { if (!pre.querySelector('.hub-c1-cc')) pre.append(h('button', { class: 'hub-btn flat hub-c1-cc', 'aria-label': 'Copy code', text: 'Copy', onclick: () => c1CopyText(pre.innerText.replace(/\nCopy$/, ''), 'Code copied') })); });
      })();
      if (m.links) col.append(a8LinksEl(this, m));
      if (m.changes && m.changes.length) col.append(this.proposal(m));
      else if (m.proposed && !m.links) col.append(h('div', { class: 'hub-muted hub-small', text: m.proposed + ' change' + (m.proposed === 1 ? ' was' : 's were') + ' proposed in this reply. Proposals are not kept after a restart; ask again to see them.' }));
      if (m.sent) col.append(c1SentPanel(m.sent, false));
      col.append(h('div', { class: 'hub-macts' },
        h('button', { class: 'hub-btn flat hub-macts-more', 'aria-label': 'Reply actions', 'aria-haspopup': 'menu', 'data-tip': 'Copy, save or regenerate this reply', onclick: (e) => {
          const btn = e.currentTarget;
          c1PopUp(btn, (p) => {
            p.classList.add('hub-as-menu');
            const row = (label, hint, fn) => p.append(c1Opt(label, hint, false, () => { closePop(); fn(); }));
            row('Copy', 'As plain text', () => c1CopyText((body.innerText || a8Shown(m)).replace(/\nCopy$/gm, '').trim()));
            row('Copy markdown', 'Headings, lists and links kept', () => c1CopyText(a8Shown(m), 'Markdown copied'));
            row('Save as note', 'A new note. Nothing existing is changed', () => this.saveReply(m));
            if (i === list.length - 1) row('Regenerate', 'Ask the same question again', () => this.retry());
          });
        } }, ico('dots'))));
      chat.append(box);
    });
    if (this.c1scope) chat.append(c1ScopeCard(this));
    if (this.busy && !this.laRun) {
      this.thinkEl = h('span', { class: 'hub-as-thtx', text: this.status || 'Thinking' });
      chat.append(h('div', { class: 'hub-msg hub-as-a hub-as-think' }, h('span', { class: 'hub-as-av busy', 'aria-hidden': 'true' }, ico('spark')), h('div', { class: 'hub-as-col' }, h('div', { class: 'hub-as-dots' }, h('i'), h('i'), h('i'), this.thinkEl), this.pending ? c1SentPanel(this.pending, false) : null)));
    }
    if (this.err && !this.busy) chat.append(c1ErrorCard(this.err, { retry: () => this.retry(), tokens: this.tok }));
    applyTips(chat);
    chat.scrollTop = chat.scrollHeight;
  }
  async saveReply(m) {
    const text = a8Shown(m).trim(), first = text.split('\n').find((l) => l.trim()) || '', title = first.replace(/[#*_`>[\]]/g, '').trim().slice(0, 60) || 'Assistant ' + todayKey();
    const f = await P.store.createNote({ title, body: text + '\n', category: categoryGuess('Thoughts') });
    P.refresh(); toast('Saved as "' + f.basename + '"', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); });
  }
  retry() {
    const list = this.list(); let i = list.length - 1;
    while (i >= 0 && list[i].role !== 'user') i--;
    if (i < 0) return;
    const text = list[i].content; list.splice(i); this.err = null; this.submit(text);
  }
  /* ----- change cards: one card per change, each with Apply and Reject ----- */
  proposal(m) {
    const wrap = h('div', { class: 'hub-prop hub-c1-prop' }), pend = () => m.changes.filter((c) => c.state === 'pending' || !c.state);
    const refresh = async () => { P.store.invalidate(); await P.store.load(); P.refresh(); this.renderChat(); };
    const applyOne = async (c) => {
      c.state = 'working'; this.renderChat();
      try {
        const use = c.op === 'props' ? Object.assign({}, c, { set: Object.keys(c.set).filter((k) => (c.skipKeys || []).indexOf(k) < 0).reduce((o, k) => { o[k] = c.set[k]; return o; }, {}) }) : c;
        if (c.op === 'props' && !Object.keys(use.set).length) { c.state = 'rejected'; return; }
        c.undo = await applyChange(use); c.state = 'applied'; c.msg = '';
      } catch (e) { c.state = 'failed'; c.msg = e instanceof ReadOnlyError ? 'Read-only mode is on, so nothing was written.' : ((e && e.message) || String(e)); }
    };
    wrap.append(h('div', { class: 'hub-phd hub-as-phd' }, h('b', { text: m.changes.some((x) => x.op !== 'a8none') ? 'Proposed changes' : 'Not done' }), h('span', { class: 'hub-pill', text: String(m.changes.length) }), h('span', { class: 'hub-muted hub-small', text: m.changes.some((x) => x.op !== 'a8none') ? 'Each is applied on its own, with Undo' : 'Nothing was written' })));
    m.changes.forEach((c) => {
      c.state = c.state || 'pending';
      const card = h('div', { class: 'hub-c1-chg hub-as-chg st-' + c.state });
      const title = c.n ? c.n.t : c.title || (c.it && c.it.text) || c.text || '';
      card.append(h('div', { class: 'hub-c1-chh hub-as-fh' }, h('span', { class: 'hub-chip', 'data-hue': c.op === 'edit' || c.op === 'append' ? 'rose' : c.op === 'props' || c.op === 'prop' ? 'sky' : 'stone', text: C1_OPLABEL[c.op] || c.op }),
        c.n ? h('a', { class: 'hub-link', 'data-tip': 'Open this note', text: c.n.t, onclick: () => P.app.workspace.getLeaf(false).openFile(c.n.file) }) : h('span', { text: title }),
        c.state === 'applied' ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Applied' }) : c.state === 'rejected' ? h('span', { class: 'hub-chip', text: 'Rejected' }) : null));
      if (c.why) card.append(h('div', { class: 'hub-muted hub-small', text: c.why }));
      const diff = h('div', { class: 'hub-diff hub-c1-diff hub-as-diff' });
      if (c.op === 'props' && c.state === 'pending' && Object.keys(c.set).length > 1) {
        const tab = h('div', { class: 'hub-as-ptab', role: 'table' }, h('div', { class: 'hub-as-prow hd' }, h('span', { text: 'Use' }), h('span', { text: 'Property' }), h('span', { text: 'Current' }), h('span', { text: 'Proposed' })));
        Object.keys(c.set).forEach((k) => {
          const ln = c1Lines(Object.assign({}, c, { set: { [k]: c.set[k] } })), cut = (x) => String(x ? x[1] : '').replace(/^[-+ ] ?/, '').replace(new RegExp('^' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':\\s*'), '');
          const was = cut(ln.find((x) => x[0] === 'd')), now = cut(ln.find((x) => x[0] === 'a'));
          tab.append(h('label', { class: 'hub-as-prow' + ((c.skipKeys || []).indexOf(k) < 0 ? '' : ' off') }, h('input', { type: 'checkbox', class: 'hub-cb hub-as-ptog', 'aria-label': 'Include ' + k, checked: (c.skipKeys || []).indexOf(k) < 0 ? true : null, onchange: (e) => { e.target.closest('label').classList.toggle('off', !e.target.checked); c.skipKeys = e.target.checked ? (c.skipKeys || []).filter((x) => x !== k) : (c.skipKeys || []).concat(k); } }),
            h('b', { text: k }), h('span', { class: 'was', text: was || 'empty' }), h('span', { class: 'now', text: now || 'empty' })));
        });
        diff.append(tab);
      } else diff.append(h('div', { class: 'hub-crow' }, c1DiffBody(changeLines(c))));
      card.append(diff);
      const a8b = a8CardBits(c, () => this.renderChat()); if (a8b.editor) card.append(a8b.editor);
      if (c.fresh && c.fresh.length) card.append(h('div', { class: 'hub-chips' }, h('span', { class: 'hub-muted hub-small', text: 'New topics (not used before):' }), c.fresh.map((t) => h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'No note uses this topic yet. Reject the card if an existing topic fits.', text: t }))));
      (c.warns || []).forEach((w) => card.append(h('div', { class: 'hub-c1-cw', text: w })));
      if (c.bad) card.append(h('div', { class: 'hub-c1-cw', text: c.bad }));
      if (c.state === 'failed') card.append(h('div', { class: 'hub-c1-cw', text: c.msg }));
      const btns = h('div', { class: 'hub-chips hub-as-acts' });
      if (c.state === 'pending' || c.state === 'failed') btns.append(h('button', { class: 'hub-btn pri', text: 'Apply', disabled: c.bad ? true : null, 'data-tip': 'Write just this change' + (c.n ? ' to "' + c.n.t + '"' : '') + '. You can undo it.', onclick: async () => { await applyOne(c); await refresh(); } }), h('button', { class: 'hub-btn', text: 'Reject', onclick: () => { c.state = 'rejected'; this.renderChat(); } }));
      if (a8b.btn && (c.state === 'pending')) btns.insertBefore(a8b.btn, btns.lastChild);
      if (c.state === 'applied') btns.append(h('button', { class: 'hub-btn', text: 'Undo', onclick: async () => { try { if (c.undo) await c.undo(); c.state = 'pending'; c.undo = null; } catch (e) { c.msg = (e && e.message) || ''; } await refresh(); } }));
      if (c.state === 'rejected') btns.append(h('button', { class: 'hub-btn flat', text: 'Restore', onclick: () => { c.state = 'pending'; this.renderChat(); } }));
      if (c.state === 'working') btns.append(h('span', { class: 'hub-muted hub-small', text: 'Writing…' }));
      card.append(btns); wrap.append(card);
    });
    if (pend().length > 1) wrap.append(h('div', { class: 'hub-chips hub-c1-all hub-as-all' }, h('span', { class: 'hub-muted hub-small', text: pend().length + ' waiting for you' }),
      h('button', { class: 'hub-btn pri', text: 'Approve all ' + pend().length, 'data-tip': 'Applies them one after another, each through the same checks, each with its own Undo', onclick: async (e) => { e.currentTarget.disabled = true; for (const c of pend().filter((x) => !x.bad)) await applyOne(c); await refresh(); } }),
      h('button', { class: 'hub-btn', text: 'Skip all', onclick: () => { pend().forEach((c) => { c.state = 'rejected'; }); this.renderChat(); } })));
    return wrap;
  }
  async submit(forced, opts) {
    if (this.busy) return;
    const text = (forced || this.input.value || '').trim();
    if (!text) return;
    const first = text.split(/\s+/)[0], bySlash = first.startsWith('/') ? P.modules().find((m) => m.trigger === first) : null;
    if (bySlash && bySlash.id !== this.mod().id) { await this.setModule(bySlash.id); }
    const mod = this.mod(), chatObj = this.chatObj(), list = chatObj.msgs, eff = effectiveModel(mod), provider = eff.provider;
    C1_CUR_CHAT = chatObj; this.draft = ''; if (this.input) this.input.value = ''; this.err = null; if (this.slash) this.slash.classList.add('hub-hide');
    list.push(opts && opts.source === 'voice' ? { role: 'user', content: text, voice: true } : { role: 'user', content: text }); this.busy = true; this.status = ''; this.pending = null; this.renderChat();
    if (activeDocument.body.classList.contains('is-mobile')) { try { if (this.input) this.input.blur(); const a = activeDocument.activeElement; if (a && a !== activeDocument.body && a.blur) a.blur(); } catch (e) { /* nothing focused */ } } /* phone: put the keyboard away once the message is sent, so the answer is visible */
    let userMsgOk = true;
    try {
      if (laIsLife(mod) && laEngine()) { if (await this.laSubmit(text, chatObj, list, opts)) return; } /* la: the Life engine answers first; false means it is a plain chat message */
      const built = await buildSystem(mod, text), system = built.sys;
      this.tok = Math.round(system.length / 4);
      const info = c1SentInfo(built, eff, list); this.pending = info; this.renderChat();
      if (P.settings.aiConfirm && !(await confirmSend(system, provider, eff.model))) throw new C1Error('AST-CAN', { provider, model: eff.model });
      if (!(await confirmHost(provider))) throw new C1Error('AST-CAN', { provider, model: eff.model });
      const r = await c1Call({ provider, model: eff.model, apiKey: P.getKey(provider), system, messages: list.map((m) => ({ role: m.role, content: m.content })),
        onAttempt: (a) => { this.status = a.waiting ? 'The provider answered ' + a.code + '. Trying again in ' + Math.ceil(a.waiting / 1000) + ' s…' : a.n > 1 ? (a.fallback ? 'Trying the fallback model ' + a.model + '…' : 'Attempt ' + a.n + ' with ' + a.model + '…') : 'Thinking'; if (this.thinkEl) this.thinkEl.textContent = this.status; } });
      const { text: shown, changes } = extractChanges(r.text, built.ops);
      await c1Prepare(changes);
      info.usedModel = r.model; info.attempts = r.attempts.length;
      list.push({ role: 'assistant', content: r.text, display: shown, changes, sent: info });
      this.saveChat(); P.learn('ask');
    } catch (e) {
      const err = e instanceof C1Error ? e : (e instanceof ReadOnlyError ? e : new C1Error('AST-UNK', { provider, model: eff.model, raw: String((e && e.stack) || (e && e.message) || e) }));
      if (err instanceof C1Error) { err.model = err.model || eff.model; err.provider = err.provider || provider; }
      if (err.code === 'AST-CAN') { list.pop(); userMsgOk = false; this.draft = text; if (this.input) this.input.value = text; }
      this.err = err;
    }
    this.busy = false; this.pending = null; if (userMsgOk && list.length) this.saveChat(); this.draw();
  }
}
