/* ---------- assistant modes: how a prompt note is shown to people (prefix x1) ----------
   A prompt is a note in the modules folder. This file turns its raw properties into plain words (what it reads, what it may change),
   groups prompts by purpose, remembers which were used last, and builds the mode switcher at the top of the chat. Nothing here writes to a note. */
const X1_GROUPS = [['life', 'Life agent', 'target', 'sage'], ['ask', 'Ask', 'search', 'sky'], ['organise', 'Organise notes', 'filter', 'teal'], ['write', 'Write', 'pen', 'rose'], ['plan', 'Plan', 'calendar', 'butter'], ['review', 'Review', 'refresh', 'sage'], ['notes', 'Your prompt notes', 'book', 'stone'], ['other', 'Other', 'spark', 'stone']];
const X1_KIND = { 'ask my vault': 'ask', 'idea sharpener': 'ask', 'link judge': 'organise', 'tidy suggestions': 'organise', 'classify notes': 'organise', 'inbox triage': 'organise', 'old lists': 'organise', 'writing ideas': 'write', 'brag sheet': 'write', 'plan my day': 'plan', 'meeting prep': 'plan', 'weekly prep': 'review', 'weekly review': 'review', 'weekly reflection': 'review' };
const X1_ICON = { 'ask my vault': 'search', 'idea sharpener': 'bulb', 'link judge': 'link', 'tidy suggestions': 'sliders', 'classify notes': 'table', 'inbox triage': 'inbox', 'old lists': 'list', 'writing ideas': 'pen', 'brag sheet': 'flag', 'plan my day': 'calcheck', 'meeting prep': 'users', 'weekly prep': 'refresh', 'weekly review': 'refresh', 'weekly reflection': 'moon' };
const X1_DESC = { 'ask my vault': 'Answers from your notes, with links to the sources', 'idea sharpener': 'Picks one idea and finds its smallest next step', 'link judge': 'Judges which note links are worth making', 'tidy suggestions': 'Suggests missing properties for your notes', 'classify notes': 'Decides categories, type and topics from your rulebook', 'inbox triage': 'Sorts inbox lines into tasks, notes or archive', 'old lists': 'Finds old to-dos that are still worth doing', 'writing ideas': 'Three ways to keep going with this note', 'brag sheet': 'Drafts a brag sheet from your recent work notes', 'plan my day': 'Builds a day plan from your queue and energy', 'meeting prep': 'Where you left off, and what to ask next', 'weekly prep': 'A 30-minute weekly checklist: sweep, triage, prep', 'weekly review': 'A 30-minute weekly checklist: sweep, triage, prep', 'weekly reflection': 'Drafts a reflection from what you really did' };
const x1Group = (id) => X1_GROUPS.find((g) => g[0] === id) || X1_GROUPS[X1_GROUPS.length - 1];
const x1IsNote = (m) => !!(m && (m.noteBody || String(m.id).indexOf('note:') === 0));
function x1Kind(m) {
  if (x1IsNote(m)) return 'notes';
  if (laIsLife(m)) return 'life';
  const k = X1_KIND[m.name.toLowerCase()]; if (k) return k;
  const w = (m.writes || []).join(' ').toLowerCase();
  if (/propert|categor|topic|type|status|inbox/.test(w)) return 'organise';
  if (/ready|task/.test(w)) return 'plan';
  if (/note/.test(w)) return 'write';
  return 'ask';
}
const x1Icon = (m) => X1_ICON[m.name.toLowerCase()] || x1Group(x1Kind(m))[2];
const x1Hue = (m) => x1Group(x1Kind(m))[3];
/* One plain line about what a prompt does: a written one for the built-ins, otherwise the start of the prompt text. */
function x1Desc(m) {
  const d = X1_DESC[m.name.toLowerCase()]; if (d) return d;
  if (x1IsNote(m)) return 'One of your own prompt notes';
  const t = (typeof moduleBlurb === 'function' ? moduleBlurb(m) : '').replace(/\s+/g, ' ');
  return t.length > 84 ? t.slice(0, 81).replace(/\s+\S*$/, '') + '…' : t || 'A prompt note you wrote';
}
const x1Cap = (s) => { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
/* What it reads, in words a person would use. Unknown tokens are shown as written, so nothing is hidden. */
function x1ReadLabel(tok) {
  const t = String(tok).trim(), l = t.toLowerCase(), arg = t.indexOf(':') >= 0 ? t.slice(t.indexOf(':') + 1).trim() : '';
  if (l === 'current') return 'Open note'; if (l === 'search') return 'Search results'; if (l === 'inbox') return 'Inbox'; if (l === 'ready') return 'Task queue'; if (l === 'pipeline') return 'Notes with a status'; if (l === 'lifelog' || l === 'life') return 'Life log';
  if (l.indexOf('status:') === 0) return 'Notes marked ' + arg; if (l.indexOf('folder:') === 0) return 'Recent notes in ' + arg;
  return x1Cap(t);
}
/* What it may change. Returns [{ key, label }]; the key is what the settings switches use. */
function x1WriteLabel(tok) {
  const w = String(tok).toLowerCase();
  if (/edit|rewrite|body|content|append|note text/.test(w)) return { key: 'edit', label: 'Proposes text edits' };
  if (/propert|categor|topic|type/.test(w)) return { key: 'prop', label: 'Suggests properties' };
  if (/status/.test(w)) return { key: 'status', label: 'Changes status' };
  if (/ready|task/.test(w)) return { key: 'task', label: 'Adds tasks' };
  if (/inbox|archive/.test(w)) return { key: 'archive', label: 'Archives inbox lines' };
  if (/note/.test(w)) return { key: 'note', label: 'Creates notes' };
  return { key: '', label: x1Cap(tok) };
}
function x1Facts(m) {
  const ro = /read only/i.test(m.approval || ''), reads = (m.reads || []).map(x1ReadLabel);
  const seen = {}, writes = ro ? [] : (m.writes || []).map(x1WriteLabel).filter((x) => !seen[x.label] && (seen[x.label] = 1));
  const allow = Object.assign({ task: true, note: true, archive: true, status: true, prop: false }, P.settings.aiAllow || {});
  writes.forEach((x) => { x.off = !!x.key && (!allow[x.key] || (P.settings.readOnly && (x.key === 'status' || x.key === 'prop' || x.key === 'edit'))); });
  return { reads, writes, ro };
}
/* Short summary line under the mode pill, and the same facts in full for a tooltip. */
function x1Summary(m) {
  if (laIsLife(m)) { const c = laCfg(); return { short: 'Logs and edits with Undo  \u00b7  ' + (c.mode === 'auto' ? 'Auto' : 'Ask first'), full: 'Logs ' + ['food', 'gym', 'money', 'body'].filter((d) => lpDomShown(d)).join(', ') + ' numbers, reminders, lists, stash and note properties. Mode: ' + (c.mode === 'auto' ? 'Auto, changes apply at once' : 'Ask, edits wait for Approve') + '. Every change has an Undo. Messages that are not a log go to the model with the notes you share.' }; }
  const f = x1Facts(m), live = f.writes.filter((x) => !x.off);
  const r = f.reads.length ? 'Reads ' + f.reads[0] + (f.reads.length > 1 ? ' +' + (f.reads.length - 1) : '') : 'Reads what you share';
  return { short: r + '  \u00b7  ' + (live.length ? 'May propose changes, you approve' : 'Answers only'), full: 'Reads: ' + (f.reads.join(', ') || 'only what you share in the chat') + '. May propose: ' + (f.writes.map((x) => x.label.toLowerCase() + (x.off ? ' (off in settings)' : '')).join(', ') || 'nothing; it only answers') + '.' };
}
/* Which prompts are switched off (kept in the plugin's settings, never in a note) and which were used last. */
const x1Enabled = (m) => (P.settings.modOff || []).indexOf(m.id) < 0;
function x1Touch(id) { if (!id || String(id).indexOf('note:') === 0) return; const r = (P.ui.modRecent || []).filter((x) => x !== id); r.unshift(id); P.ui.modRecent = r.slice(0, 6); P.saveUi(); }
function x1OpenPrompts(sel) {
  P.ui.asstTab = 'prompts'; if (sel) P.ui.asstSel = sel; P.saveUi();
  try { if (typeof openPageAnyhow === 'function') openPageAnyhow('assistant'); else P.openSettings('assistant'); } catch (e) { P.openSettings('assistant'); }
}
const x1Chip = (txt, cls, tip) => h('span', { class: 'hub-x1-c' + (cls ? ' ' + cls : ''), 'data-tip': tip || null, text: txt });

/* ----- the switcher ----- */
AssistantView.prototype.x1Pill = function (mod) {
  return h('button', { type: 'button', class: 'hub-x1-pill', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': 'Mode: ' + mod.name + '. Choose another', 'data-tip': 'Switch what the assistant is doing. Each mode is a prompt note you can edit.', onclick: (e) => this.modulePop(e.currentTarget) },
    h('span', { class: 'hub-x1-ic', 'data-hue': x1Hue(mod) }, ico(x1Icon(mod))),
    h('span', { class: 'hub-x1-tx' }, h('span', { class: 'n' }, h('b', { text: mod.name }), mod.trigger ? h('code', { text: mod.trigger }) : null), h('small', { text: x1Desc(mod) })),
    ico('down'));
};
AssistantView.prototype.x1Context = function (mod) {
  const sum = x1Summary(mod), n = ((this.cur && this.cur.ctx) || []).length;
  return h('div', { class: 'hub-x1-ctx', 'data-tip': sum.full + (n ? ' You also shared ' + n + (n === 1 ? ' source' : ' sources') + ' in this chat.' : '') }, h('span', { text: sum.short }), n ? h('span', { class: 'sh', text: '+ ' + n + ' shared' }) : null);
};
AssistantView.prototype.modulePop = function (btn) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- the plugin or view is captured on purpose for callbacks
  const cur = this.mod(), view = this;
  const mods = P.modules().filter((m) => x1Enabled(m) || m.id === cur.id);
  const notes = P.store.notes().filter((n) => n.ty.indexOf('Prompts') >= 0).slice(0, 12).map((n) => ({ id: 'note:' + n.path, name: n.t, noteBody: true, trigger: '', reads: ['current', 'search'], writes: [], approval: 'read only', prompt: '' }));
  const all = mods.concat(notes), rec = (P.ui.modRecent || []).map((id) => mods.find((m) => m.id === id)).filter(Boolean).slice(0, 3);
  pop(btn, (p) => {
    p.classList.add('hub-as-menu', 'hub-x1m'); p.setAttribute('role', 'listbox'); p.setAttribute('aria-label', 'Modes');
    const list = h('div', { class: 'hub-as-ml hub-x1-list' }), q = h('input', { type: 'search', class: 'hub-as-ms hub-x1-q', placeholder: 'Search modes or type a /command', 'aria-label': 'Search modes' });
    const row = (m) => {
      const f = x1Facts(m), on = m.id === cur.id;
      const more = (arr, cls) => (arr.length > 1 ? x1Chip('+' + (arr.length - 1), cls, arr.slice(1).map((x) => x.label || x).join(', ')) : null);
      const rl = f.reads.map((x) => ({ label: x })), reads = f.reads.length ? [x1Chip(f.reads[0], 'rd', 'It can read this'), more(rl, 'rd')] : [x1Chip('Only what you share', 'ro', 'It reads nothing by itself')];
      const w0 = f.writes[0], writes = laIsLife(m) ? [x1Chip('Logs, lists, reminders, properties', 'wr', 'Applied by Auto or Ask, each with Undo')] : w0 ? [x1Chip(w0.label, w0.off ? 'off' : 'wr', w0.off ? 'Switched off in Assistant settings' : 'It can propose this. You approve each change'), more(f.writes, 'wr')] : [x1Chip('Nothing', 'ro', 'It only answers. It never proposes changes')];
      const b = h('button', { type: 'button', class: 'hub-as-opt hub-x1-row' + (on ? ' on' : ''), role: 'option', 'aria-selected': on ? 'true' : 'false', 'data-mod': m.id, onclick: () => { closePop(); view.setModule(m.id); } },
        h('span', { class: 'hub-x1-ic', 'data-hue': x1Hue(m) }, ico(x1Icon(m))),
        h('span', { class: 'ot' }, h('span', { class: 'n' }, h('b', { text: m.name }), m.trigger ? h('code', { text: m.trigger }) : null), h('small', { text: x1Desc(m) }), h('span', { class: 'cs' }, h('em', { text: 'Reads' }), reads, h('em', { class: 'gap', text: 'Changes' }), writes)),
        on ? h('span', { class: 'ok' }, ico('check')) : null);
      return b;
    };
    const fill = () => {
      list.empty(); const n = c1Low(q.value.trim()); let shown = 0;
      const hit = (m) => !n || c1Low(m.name + ' ' + (m.trigger || '') + ' ' + x1Desc(m) + ' ' + x1Group(x1Kind(m))[1]).indexOf(n) >= 0;
      const head = (t, ic) => list.append(h('div', { class: 'hub-as-mg' }, h('span', null, t)));
      const used = n ? [] : rec.filter(hit);
      if (used.length) { head('Recently used'); used.forEach((m) => list.append(row(m))); shown += used.length; }
      X1_GROUPS.forEach((g) => {
        const items = all.filter((m) => x1Kind(m) === g[0] && used.indexOf(m) < 0 && hit(m)); if (!items.length) return;
        head(g[1]); items.forEach((m) => list.append(row(m))); shown += items.length;
      });
      if (!shown) list.append(h('div', { class: 'hub-as-mnone', text: 'No mode matches "' + q.value.trim() + '". Make one with New prompt below.' }));
      applyTips(list);
    };
    q.addEventListener('input', fill);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const f1 = list.querySelector('.hub-x1-row'); if (f1) { e.preventDefault(); f1.click(); } } });
    const foot = h('div', { class: 'hub-as-mfoot hub-x1-foot' },
      h('button', { type: 'button', class: 'hub-as-opt quiet', onclick: () => { closePop(); x1OpenPrompts(cur.id); } }, h('span', { class: 'oi' }, ico('sliders')), h('span', { class: 'ot' }, h('b', { text: 'Manage prompts' }))),
      h('button', { type: 'button', class: 'hub-as-opt quiet', onclick: () => { closePop(); x1OpenPrompts('new'); } }, h('span', { class: 'oi' }, ico('plus')), h('span', { class: 'ot' }, h('b', { text: 'New prompt' }))));
    if (all.length > 5) p.append(q);
    p.append(list, foot); fill(); c1MenuKeys(p);
    window.setTimeout(() => { try { (all.length > 5 ? q : list.querySelector('.hub-x1-row.on') || list.querySelector('.hub-x1-row')).focus(); const on = list.querySelector('.hub-x1-row.on'); if (on) on.scrollIntoView({ block: 'nearest' }); } catch (e) { /* gone */ } }, 0);
  });
  const p = openPop; if (p) { c1PlaceMenu(btn, p, false); window.setTimeout(() => c1PlaceMenu(btn, p, false), 0); btn.setAttribute('aria-expanded', 'true');
    /* the menu closes in many ways (click outside, Escape, a pick); put the button back to collapsed whichever way it went */
    const back = () => { if (!p.isConnected) { try { btn.setAttribute('aria-expanded', 'false'); } catch (e) { /* gone */ } window.clearInterval(iv); } }, iv = window.setInterval(back, 200);
  }
};
