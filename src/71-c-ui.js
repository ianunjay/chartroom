/* ---------- v8c: the smart capture line, on screen ----------
   v8cMount(input, { mode: 'capture' | 'home', useLegacy }) adds, around ONE existing text input, everything the line needs:
   the kind chips (Quick add), the live "what will be written" preview, the @person suggestions, the + property picker and the
   suggestion cards for notes that already exist. The Capture page and the Home bar both call it, so they share one parser (71-c-parse.js). */
let V8C_CARDS = []; /* suggestion cards (properties / a dated line for a note that already exists), in memory only, each needs Apply */
let V8C_MSGS = [];
const v8cState = () => { const U = P.ui; if (!U.v8c || typeof U.v8c !== 'object') U.v8c = {}; if (typeof U.v8c.last !== 'string') U.v8c.last = ''; if (typeof U.v8c.keep !== 'string') U.v8c.keep = ''; return U.v8c; };
const v8cStrip = (t) => { const c = capCmdOf(t); return c && c.cmd ? String(t).slice(c.len).replace(/^\s+/, '') : String(t); };
const v8cWith = (t, cmd) => (cmd ? '/' + cmd + ' ' : '') + v8cStrip(t);
const v8cTok = (k, v) => k + ':' + (/\s/.test(v) ? (propInfo(k).isLink ? '[[' + v + ']]' : '"' + v + '"') : v);

function v8cCardsView(after) {
  const wrap = h('div', { class: 'hub-prop hub-c1-prop v8c-cardwrap' });
  if (!V8C_CARDS.length && !V8C_MSGS.length) return wrap;
  const redraw = () => { const n = v8cCardsView(after); wrap.replaceWith(n); };
  wrap.append(h('div', { class: 'hub-phd hub-as-phd' }, h('b', { text: 'Suggested for the note that already exists' }), h('span', { class: 'hub-muted hub-small', text: 'Nothing is written until you press Apply. Each has an Undo.' }), h('span', { class: 'hub-sp' }),
    h('button', { class: 'hub-btn flat v8c-tap', 'aria-label': 'Dismiss the suggestions', text: 'Dismiss', onclick: () => { V8C_CARDS = []; V8C_MSGS = []; redraw(); } })));
  V8C_MSGS.forEach((m) => wrap.append(h('div', { class: 'hub-muted hub-small', text: m })));
  V8C_CARDS.forEach((c) => {
    const card = h('div', { class: 'hub-c1-chg hub-as-chg st-' + c.state });
    card.append(h('div', { class: 'hub-c1-chh hub-as-fh' }, h('span', { class: 'hub-chip', 'data-hue': c.op === 'append' ? 'rose' : 'sky', text: C1_OPLABEL[c.op] || c.op }), h('a', { class: 'hub-link', 'data-tip': 'Open this note', text: c.n.t, onclick: () => openFilePath(c.n.path, null) }),
      c.state === 'applied' ? h('span', { class: 'hub-chip', 'data-hue': 'sage', text: 'Applied' }) : c.state === 'rejected' ? h('span', { class: 'hub-chip', text: 'Skipped' }) : null));
    if (c.why) card.append(h('div', { class: 'hub-muted hub-small', text: c.why }));
    card.append(h('div', { class: 'hub-diff hub-c1-diff hub-as-diff' }, h('div', { class: 'hub-crow' }, c1DiffBody(changeLines(c)))));
    (c.warns || []).forEach((w) => card.append(h('div', { class: 'hub-c1-cw', text: w })));
    if (c.bad) card.append(h('div', { class: 'hub-c1-cw', text: c.bad })); if (c.state === 'failed') card.append(h('div', { class: 'hub-c1-cw', text: c.msg }));
    const btns = h('div', { class: 'hub-chips hub-as-acts' });
    if (c.state === 'pending' || c.state === 'failed') btns.append(h('button', { class: 'hub-btn pri v8c-tap', text: 'Apply', disabled: c.bad ? true : null, 'data-tip': 'Write just this change to "' + c.n.t + '". You can undo it.', onclick: async () => {
      c.state = 'working'; redraw();
      try { c.undo = await applyChange(c); c.state = 'applied'; c.msg = ''; } catch (e) { c.state = 'failed'; c.msg = e instanceof ReadOnlyError ? 'Read-only mode is on, so nothing was written.' : ((e && e.message) || String(e)); }
      P.store.invalidate(); await P.store.load(); redraw(); P.refresh(); } }), h('button', { class: 'hub-btn v8c-tap', text: 'Skip', onclick: () => { c.state = 'rejected'; redraw(); } }));
    if (c.state === 'applied') btns.append(h('button', { class: 'hub-btn v8c-tap', text: 'Undo', onclick: async () => { try { if (c.undo) await c.undo(); c.state = 'pending'; c.undo = null; } catch (e) { c.msg = (e && e.message) || ''; } P.store.invalidate(); await P.store.load(); redraw(); P.refresh(); } }));
    if (c.state === 'rejected') btns.append(h('button', { class: 'hub-btn flat v8c-tap', text: 'Restore', onclick: () => { c.state = 'pending'; redraw(); } }));
    if (c.state === 'working') btns.append(h('span', { class: 'hub-muted hub-small', text: 'Writing…' }));
    card.append(btns); wrap.append(card);
  });
  return wrap;
}

/* A small reference of what the line accepts. Every form below was checked against parseCapture (12-capture.js), capParse (71-c-parse.js), readReady (03-store.js) and taskMeta (17-tasks.js). */
const V8C_REF = [
  ['Call Sam ~15m !low @fri #sales', 'A task: 15 minutes, low energy, due Friday, filed under the #sales heading of your queue note. Also ~1h, !med, !high, @tomorrow, @2026-11-27, @+3d, @nov5.'],
  ['t: Call Sam', 'Forces a task with no markers (task: works too). A line with no markers is a dated line in the inbox.'],
  ['/task Ask @Lena due:fri', 'A task line in the queue note. @Lena becomes a link when a person note exists. due: takes fri, tomorrow, 27 nov, in 3d, next week.'],
  ['/movie Dune rating:8', 'A new note made like the Log tab makes a Film. Also /show /book /place /idea /food /coffee /note /todo. key:value becomes a property on the new note, or [key:: value] on a task. Never tags.'],
  ['- [ ] Draft the brief [min:: 30] [energy:: med] [priority:: high] [due:: 2026-11-27]', 'A task typed straight into the queue note. energy is low, med or high; priority is low, medium or high.'],
  ['- [ ] Pay rent 📅 2026-11-27 ⏫', 'A task in any other note (Tasks plugin style). 📅 or [due:: ] sets the date; ⏫ 🔼 🔽, [priority:: high] or !high set priority.']
];
function capRefBox() {
  const tb = h('table', null, h('tbody', null, V8C_REF.map((r) => h('tr', null, h('td', null, h('code', { text: r[0] })), h('td', { class: 'hub-muted', text: r[1] })))));
  return h('details', { class: 'hub-em-ref v8c-ref' }, h('summary', { text: 'What can I type here?', 'data-tip': 'The forms this line understands. Nothing is written until you press Enter.' }), tb);
}
function v8cMount(inp, o) {
  o = o || {}; const S = v8cState(), mode = o.mode || 'capture', root = h('div', { class: 'v8c v8c-' + mode });
  const sug = h('div', { class: 'v8c-sug hub-hide', role: 'listbox', 'aria-label': 'People' }), kinds = h('div', { class: 'v8c-kinds', role: 'group', 'aria-label': 'Quick add: pick what this is' }), prev = h('div', { class: 'v8c-prev', 'aria-live': 'polite' }), cards = h('div', { class: 'v8c-cards' });
  let pz = capParse(inp.value), ask = false, busy = false, sugList = [], sugI = 0;
  const legacy = () => !pz.explicit && !!(o.useLegacy && o.useLegacy());
  const fire = () => inp.dispatchEvent(new Event('input', { bubbles: true }));
  const setKind = (cmd) => { inp.value = v8cWith(inp.value, cmd); if (mode === 'capture') { S.keep = cmd ? '/' + cmd + ' ' : ''; P.saveUi(); } ask = false; inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* not a text field */ } fire(); };
  function drawKinds() {
    kinds.empty(); const cur = pz.explicit ? pz.kind : '';
    if (mode === 'capture') kinds.append(h('span', { class: 'v8c-lb', text: 'Quick add' }));
    V8C_KINDS.forEach((k) => kinds.append(h('button', { type: 'button', class: 'v8c-k' + (cur === k.cmd ? ' on' : '') + (S.last === k.cmd && k.cmd ? ' last' : ''), 'data-hue': k.hue, 'aria-pressed': String(cur === k.cmd), 'data-tip': k.tip + (S.last === k.cmd && k.cmd ? ' (the kind you used last)' : ''), onmousedown: (e) => e.preventDefault(), onclick: () => setKind(k.cmd) }, ico(k.icon), h('span', { text: k.label }))));
    kinds.append(h('button', { type: 'button', class: 'v8c-k v8c-addp', 'data-tip': 'Add a property to this line, like rating or place. Properties go only into a new note, or onto a task as [key:: value]', onmousedown: (e) => e.preventDefault(), onclick: (e) => propMenu(e.currentTarget) }, ico('plus'), h('span', { text: 'property' })));
  }
  function drawPrev() {
    prev.empty();
    const t = inp.value.trim();
    if (!t) { if (mode === 'capture') { const tr = h('div', { class: 'v8c-row' }); prev.append(tr); add(tr, [h('span', { class: 'hub-cp-lb', text: 'Try' })].concat(['/task Ask Lena due:fri', '/movie Dune rating:8', '/idea an app for plant care', 'buy seeds'].slice(0, 3).map((ex) => h('button', { type: 'button', class: 'hub-chip hub-exbtn v8c-ex', text: ex, 'data-tip': 'Put this in the box to see what it writes', onclick: () => { inp.value = ex; inp.focus(); fire(); } })))); } return; }
    if (legacy()) return;
    if (pz.empty && !pz.preview.length && !pz.warns.length) return;
    const chips = pz.preview.map((c) => h('span', { class: 'hub-chip v8c-c-' + c.t, 'data-hue': c.hue, 'data-tip': c.tip || null, text: c.text })), row = h('div', { class: 'v8c-row' }, h('span', { class: 'hub-cp-lb', text: 'Will write' }));
    chips.forEach((c) => row.append(c)); if (pz.dest) row.append(h('span', { class: 'hub-faint hub-small v8c-dest', text: '→ ' + pz.dest }));
    prev.append(row);
    const fmAt = pz.lines[0] === '---' ? pz.lines.indexOf('---', 1) : -1;
    if (fmAt > 0 && !pz.empty) { /* a new note: a compact summary, not the raw property block */
      const kv = []; pz.lines.slice(1, fmAt).forEach((ln) => { const m = /^([^\s:][^:]*):\s*(.*)$/.exec(ln), li = /^\s+-\s*(.*)$/.exec(ln); if (m) kv.push([m[1], m[2] ? [m[2]] : []]); else if (li && kv.length) kv[kv.length - 1][1].push(li[1].replace(/^"|"$/g, '')); });
      const shownKv = kv.filter((x) => x[0] !== 'created'), body = pz.lines.slice(fmAt + 1);
      prev.append(h('div', { class: 'hub-fmprev v8c-lines v8c-summary', role: 'region', 'aria-label': 'What will be written' },
        h('div', { class: 'ln', text: 'New note' + (pz.title ? ' “' + pz.title + '”' : '') + (shownKv.length ? ' with ' + shownKv.length + (shownKv.length === 1 ? ' property' : ' properties') + ': ' + shownKv.map((x) => x[0] + (x[1].length ? ' ' + x[1].join(', ') : '')).join(' · ') : '') }),
        body.length ? h('div', { class: 'ln hub-faint', text: 'Body: ' + body.join(' ').slice(0, 120) }) : null));
    } else if (pz.lines.length && !pz.empty) prev.append(h('div', { class: 'hub-fmprev v8c-lines', role: 'region', 'aria-label': 'The exact text that will be written' }, pz.lines.slice(0, 14).map((ln) => h('div', { class: 'ln', text: ln || ' ' })), pz.lines.length > 14 ? h('div', { class: 'ln hub-faint', text: '…' }) : null));
    pz.warns.forEach((w) => prev.append(h('div', { class: 'v8c-warn', text: w })));
    if (ask && pz.dupe) {
      const n = pz.dupe;
      prev.append(h('div', { class: 'v8c-dupe', role: 'alert' }, h('span', { text: '"' + n.t + '" already exists. Your existing note is not changed unless you press Apply on a suggestion.' }),
        h('div', { class: 'hub-chips' }, h('button', { type: 'button', class: 'hub-btn pri v8c-tap', text: 'Suggest changes to it', 'data-tip': 'Shows the properties and a dated line as cards. Nothing is written until you Apply', onclick: () => doSubmit('append') }),
          h('button', { type: 'button', class: 'hub-btn v8c-tap', text: 'Make a new note anyway', 'data-tip': 'Creates "' + n.t + ' 2", and leaves the existing note alone', onclick: () => doSubmit('new') }), h('button', { type: 'button', class: 'hub-btn flat v8c-tap', text: 'Cancel', onclick: () => { ask = false; drawPrev(); } }))));
    }
  }
  function drawCards() { cards.empty(); if (V8C_CARDS.length || V8C_MSGS.length) cards.append(v8cCardsView()); }
  function draw() { pz = capParse(inp.value); ask = ask && !!pz.dupe; root.classList.toggle('has', !!inp.value.trim()); drawKinds(); drawPrev(); applyTips(root); }
  /* ----- @person suggestions ----- */
  const tokenAt = () => { const v = inp.value, c = inp.selectionStart == null ? v.length : inp.selectionStart, m = /(^|\s)@([^\s@]*)$/.exec(v.slice(0, c)); return m ? { q: m[2], start: c - m[2].length - 1, end: c } : null; };
  const pick = (name) => { const t = tokenAt(); if (!t) return; const v = inp.value, ins = '@' + name + ' '; inp.value = v.slice(0, t.start) + ins + v.slice(t.end); const at = t.start + ins.length; try { inp.setSelectionRange(at, at); } catch (e) { /* not a text field */ } inp.focus(); hideSug(); fire(); };
  const hideSug = () => { sug.classList.add('hub-hide'); sugList = []; sug.empty(); };
  function drawSug() {
    const t = tokenAt(); if (!t || (t.q && parseDue(t.q))) { hideSug(); return; }
    const q = t.q.toLowerCase(), all = capPeopleTitles(); sugList = all.filter((x) => !q || x.toLowerCase().indexOf(q) >= 0).sort((a, b) => (b.toLowerCase().indexOf(q) === 0) - (a.toLowerCase().indexOf(q) === 0) || a.localeCompare(b)).slice(0, 6); sugI = Math.min(sugI, Math.max(0, sugList.length - 1));
    sug.empty();
    if (!sugList.length) { if (q.length < 2) { hideSug(); return; } sug.append(h('div', { class: 'v8c-sugnone', text: 'No one called "' + t.q + '" in People. It stays as the text @' + t.q + '.' })); }
    sugList.forEach((n, i) => sug.append(h('button', { type: 'button', role: 'option', class: 'v8c-sugi' + (i === sugI ? ' on' : ''), 'aria-selected': String(i === sugI), onmousedown: (e) => e.preventDefault(), onclick: () => pick(n) }, ico('users'), h('span', { text: n }))));
    sug.classList.remove('hub-hide');
  }
  inp.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (!sug.classList.contains('hub-hide') && sugList.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugI = (sugI + (e.key === 'ArrowDown' ? 1 : -1) + sugList.length) % sugList.length; drawSug(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); pick(sugList[sugI]); return; }
    }
    if (e.key === 'Escape') { if (!sug.classList.contains('hub-hide')) { hideSug(); return; } if (mode === 'capture' && S.keep) { S.keep = ''; P.saveUi(); inp.value = v8cStrip(inp.value); fire(); } }
  }, true);
  inp.addEventListener('input', () => { sugI = 0; ask = false; draw(); drawSug(); });
  inp.addEventListener('click', drawSug); inp.addEventListener('blur', () => window.setTimeout(hideSug, 150));
  /* ----- + property: your own property names and the values already in your notes ----- */
  function propMenu(btn) {
    let chosen = '', filter = '';
    pop(btn, (pp, redraw) => {
      const kind = pz.logKind || null, put = (k, v) => { if (!pz.explicit) inp.value = v8cWith(inp.value, 'note'); inp.value = inp.value.replace(/\s+$/, '') + ' ' + v8cTok(k, v) + ' '; closePop(); inp.focus(); fire(); };
      if (!chosen) {
        const names = logPropNames().filter((x) => (!LOG_JUNK.test(x.k)) && V8C_NEVER.indexOf(x.k.toLowerCase()) < 0).slice(0, 80), f = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Find or type a property name', 'aria-label': 'Property name', value: filter, autocomplete: 'off' });
        const list = h('div', { class: 'v8c-pl' }), drawList = () => { list.empty(); const q = f.value.trim().toLowerCase(), hit = names.filter((x) => !q || x.k.toLowerCase().indexOf(q) >= 0 || niceProp(x.k).toLowerCase().indexOf(q) >= 0).slice(0, 24); hit.forEach((x) => list.append(h('button', { type: 'button', class: 'hub-btn flat start v8c-tap', onclick: () => { chosen = x.k; redraw(); } }, h('b', { text: niceProp(x.k) }), x.n ? h('span', { class: 'hub-faint hub-small', text: ' ' + x.n + ' notes' }) : null))); if (q && !hit.some((x) => x.k.toLowerCase() === q)) list.append(h('button', { type: 'button', class: 'hub-btn flat start v8c-tap', onclick: () => { chosen = f.value.trim().replace(/[:\s]+/g, '-'); redraw(); } }, 'Use "' + f.value.trim() + '" as a new property')); };
        f.addEventListener('input', () => { filter = f.value; drawList(); }); f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && f.value.trim()) { e.preventDefault(); const q = f.value.trim().toLowerCase(), x = names.find((y) => y.k.toLowerCase() === q); chosen = x ? x.k : f.value.trim().replace(/[:\s]+/g, '-'); redraw(); } }); drawList();
        pp.append(h('div', { class: 'hub-sub3', text: 'Add a property' }), h('div', { class: 'hub-muted hub-small', text: 'Written into the new note, or onto a task as [key:: value]. Never onto a note that already exists, and never tags.' }), f, list);
      } else {
        const vals = logValues(chosen, kind, 14), v = h('input', { type: 'text', class: 'hub-askin', placeholder: 'Value for ' + niceProp(chosen), 'aria-label': 'Value', autocomplete: 'off' });
        v.addEventListener('keydown', (e) => { if (e.key === 'Enter' && v.value.trim()) { e.preventDefault(); put(chosen, v.value.trim()); } });
        pp.append(h('div', { class: 'hub-sub3', text: niceProp(chosen) }), h('div', { class: 'hub-chips' }, vals.map((x) => h('button', { type: 'button', class: 'hub-tgl v8c-tap', text: x, onclick: () => put(chosen, x) }))), v,
          h('div', { class: 'hub-chips' }, h('button', { type: 'button', class: 'hub-btn pri v8c-tap', text: 'Add', onclick: () => { if (v.value.trim()) put(chosen, v.value.trim()); } }), h('button', { type: 'button', class: 'hub-btn flat v8c-tap', text: 'Back', onclick: () => { chosen = ''; redraw(); } })));
      }
    });
  }
  /* ----- Enter ----- */
  async function doSubmit(choice) {
    if (busy) return true; busy = true;
    try {
      const p = capParse(inp.value);
      if (!choice && p.dupe && p.route !== 'inbox' && p.route !== 'task') { ask = true; pz = p; drawPrev(); return true; }
      const r = await capCommit(p, choice ? { dupe: choice } : {});
      if (r.status === 'duplicate') { ask = true; drawPrev(); return true; }
      if (r.status === 'cards') { V8C_CARDS = r.cards; V8C_MSGS = r.msgs || []; if (!r.cards.length && !V8C_MSGS.length) toast('Nothing to suggest for "' + r.existing.t + '".'); }
      if (!r.ok) return true;
      if (p.explicit) { S.last = p.kind; if (mode === 'capture') S.keep = '/' + p.kind + ' '; P.saveUi(); }
      ask = false; inp.value = mode === 'capture' && S.keep ? S.keep : ''; draw(); drawCards(); if (o.onDone) o.onDone(r);
      return true;
    } finally { busy = false; }
  }
  /* returns true when this line was handled here, false when the caller should do what it always did */
  async function submit() { pz = capParse(inp.value); if (legacy()) return false; if (!inp.value.trim()) return false; if (pz.empty && pz.explicit) { toast(pz.warns[0] || 'Add a few words first'); return true; } return await doSubmit(); }
  root.append(sug, kinds, prev, capRefBox(), cards);
  if (mode === 'capture' && S.keep && !inp.value) inp.value = S.keep;
  draw(); drawCards();
  return { root, submit, owns: () => { pz = capParse(inp.value); return !legacy() && !!inp.value.trim(); }, draw, setKind };
}
