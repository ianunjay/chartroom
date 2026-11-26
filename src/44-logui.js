/* ---------- Log: the tab, the form, the live preview, the receipt, and Set up Log ----------
   Everything on this tab is built from your own kinds and property names (see 43-logdata.js). Typing changes the preview at once; nothing is
   written until you press Save, and then it is one new note. */
const RATING_WORDS = ['', 'Disliked', 'Poor', 'Below average', 'Okay', 'Fine', 'Good', 'Very good', 'Great', 'Excellent', 'Perfect'];
const dlId = (k) => 'hub-dl-' + String(k).replace(/[^\w]+/g, '-');
const fmtNum = (n) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });

/* The kind tiles: name, count in 30 days, six small bars for six months. */
function kindTiles(B) {
  const L = logData(), cur = curKind(), wrap = h('div', { class: 'hub-tiles hub-ktiles' });
  logOn().forEach((k) => {
    const st = kindStats(k), mx = Math.max(1, ...st.bars.map((b) => b.v)), bars = h('span', { class: 'hub-kbars', 'aria-hidden': 'true' });
    st.bars.forEach((b) => { const i = h('i', { 'data-tip': MONTHS[Number(b.m.slice(5)) - 1] + ': ' + b.v + ' logged', class: b.v ? '' : 'zero' }); i.setCssProps({ '--v': Math.round((b.v / mx) * 100) + '%' }); bars.append(i); });
    wrap.append(h('button', { class: 'hub-ktile' + (cur && cur.id === k.id ? ' on' : ''), 'data-hue': k.hue, 'aria-pressed': String(!!cur && cur.id === k.id), 'aria-label': 'Log a ' + k.name.toLowerCase() + ', ' + st.n30 + ' in the last 30 days',
      'data-tip': 'Log a ' + k.name.toLowerCase() + '. It asks for: ' + (k.fields.join(', ') || 'a name only') + '. ' + st.n30 + ' in the last 30 days, ' + st.total + ' in all. The six bars are the last six months.',
      onclick: () => { L.cur = k.id; P.saveUi(); P.refresh(); } }, h('span', { class: 'hd' }, ico(k.icon), h('span', { text: k.name })), h('b', { text: st.n30 }), h('span', { class: 's', text: 'in 30 days' }), bars));
  });
  wrap.append(h('button', { class: 'hub-ktile add', 'data-tip': 'Add your own kind, such as Gym session or Podcast, with the properties you choose. Opens Set up Log.', onclick: () => { L.setup = true; L.edit = '__new'; P.saveUi(); P.refresh(); } }, ico('plus'), h('span', { text: 'New kind' })));
  return wrap;
}

/* One field of the form, built from what your vault knows about that property. */
function logField(k, p, f, changed) {
  const info = propInfo(p), roleR = logRole('rating'), L = logData(), tip = 'Saved in the note as the property "' + p + '". ' + (info.n ? info.n + ' of your notes use it.' : 'No note uses it yet.');
  const row = (label, hint, kids) => h('div', { class: 'hub-lfield' }, h('div', { class: 'lb', 'data-tip': tip }, h('span', { text: label }), hint ? h('em', { text: hint }) : null), kids);
  const set = (v) => { if (v === '' || v == null || (Array.isArray(v) && !v.length)) delete f.v[p]; else f.v[p] = v; P.saveUi(); changed(); };
  const label = niceProp(p);
  if (p === roleR) {
    const hint = h('em', { text: f.v[p] ? f.v[p] + ' of 10 · ' + RATING_WORDS[f.v[p]] : 'tap a number' }), strip = h('div', { class: 'hub-rate', role: 'group', 'aria-label': 'Rating from 1 to 10', 'data-hue': k.hue });
    const why = h('input', { type: 'text', class: 'hub-askin', maxlength: '300', placeholder: 'One line: what made it that good, or that bad?', 'aria-label': 'Why this rating', 'data-tip': 'Optional. For the best and worst, one line of why helps future you trust the number. It is saved as a "why" property in the new note.', value: f.why || '' });
    why.addEventListener('input', () => { f.why = why.value; P.saveUi(); changed(); });
    const whyBox = h('div', { class: 'hub-lwhy' + (needsReason(f.v[p]) ? '' : ' hub-hide'), 'data-tip': 'A line of why, asked only for the best (9 or 10) and the worst (4 or less). It is saved as a why property.' }, h('span', { class: 'lb2', text: 'Why ' + (f.v[p] || '') + '?' }), why), whyLb = whyBox.querySelector('.lb2');
    const btns = [];
    for (let i = 1; i <= 10; i++) btns.push(h('button', { type: 'button', class: 'hub-rbtn' + (f.v[p] === i ? ' on' : ''), 'aria-pressed': String(f.v[p] === i), 'data-tip': i + ' of 10: ' + RATING_WORDS[i] + '. Tap again to clear.', text: String(i),
      onclick: () => { const v = f.v[p] === i ? 0 : i; btns.forEach((b, j) => { b.classList.toggle('on', j + 1 === v); b.setAttribute('aria-pressed', String(j + 1 === v)); }); hint.textContent = v ? v + ' of 10 · ' + RATING_WORDS[v] : 'tap a number'; whyBox.classList.toggle('hub-hide', !needsReason(v)); whyLb.textContent = 'Why ' + v + '?'; set(v || ''); } }));
    btns.forEach((b) => strip.append(b));
    return row(label, null, [h('div', { class: 'hub-lrate' }, strip, hint), whyBox]);
  }
  if (info.kind === 'bool') {
    const cur = () => (f.v[p] === 'yes' || f.v[p] === 'no' ? f.v[p] : ''), box = h('div', { class: 'hub-chips', 'data-tip': tip });
    const draw = () => { box.empty(); ['yes', 'no'].forEach((v) => box.append(h('button', { type: 'button', class: 'hub-tgl' + (cur() === v ? ' on' : ''), text: v === 'yes' ? 'Yes' : 'No', onclick: () => { set(cur() === v ? '' : v); draw(); } }))); };
    draw(); return row(label, 'yes or no', box);
  }
  if (info.multi) {
    const box = h('div', { class: 'hub-chips' }), dl = h('datalist', { id: dlId(p) }), input = h('input', { type: 'text', class: 'hub-askin hub-addin', list: dlId(p), placeholder: 'Add another', 'aria-label': 'Add another ' + p, 'data-tip': 'Type a name and press Enter. Existing names are suggested.', autocomplete: 'off' });
    logValues(p, k, 80).forEach((v) => dl.append(h('option', { value: v })));
    const sugg = logValues(p, k, 8), cur = () => (Array.isArray(f.v[p]) ? f.v[p] : []);
    const draw = () => {
      box.empty(); const have = cur(), all = sugg.concat(have.filter((x) => sugg.indexOf(x) < 0));
      all.forEach((v) => box.append(h('button', { type: 'button', class: 'hub-tgl' + (have.indexOf(v) >= 0 ? ' on' : ''), 'aria-pressed': String(have.indexOf(v) >= 0), text: v, onclick: () => { const c = cur().slice(), i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); set(c); draw(); } })));
      if (!all.length) box.append(h('span', { class: 'hub-faint hub-small', text: 'Nothing used yet. Type the first one.' }));
    };
    const addIt = () => { const v = input.value.trim(); if (!v) return; const c = cur().slice(); if (c.indexOf(v) < 0) c.push(v); input.value = ''; set(c); draw(); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addIt(); } }); input.addEventListener('change', addIt);
    draw(); return row(label, 'tap to add', [box, input, dl]);
  }
  if (info.kind === 'number') {
    const input = h('input', { type: 'number', class: 'hub-askin', inputmode: 'decimal', placeholder: p === logRole('cost') ? 'Amount' : 'A number', 'aria-label': label, 'data-tip': tip, value: f.v[p] != null ? String(f.v[p]) : '' });
    input.addEventListener('input', () => set(input.value.trim())); return row(label, null, input);
  }
  if (info.kind === 'date') {
    const input = h('input', { type: 'date', class: 'hub-askin hub-datein', 'aria-label': label, 'data-tip': tip, value: okDate(f.v[p]) }); input.addEventListener('input', () => set(okDate(input.value))); return row(label, null, input);
  }
  const input = h('input', { type: 'text', class: 'hub-askin', list: dlId(p), placeholder: logValues(p, k, 3).join(', '), 'aria-label': label, 'data-tip': tip, autocomplete: 'off', value: typeof f.v[p] === 'string' ? f.v[p] : '' }), dl = h('datalist', { id: dlId(p) }), chipBox = h('div', { class: 'hub-chips hub-lchips' });
  logValues(p, k, 80).forEach((v) => dl.append(h('option', { value: v })));
  const drawChips = () => { chipBox.empty(); logValues(p, k, 5).forEach((v) => chipBox.append(h('button', { type: 'button', class: 'hub-tgl' + (f.v[p] === v ? ' on' : ''), 'aria-pressed': String(f.v[p] === v), text: v, onclick: () => { input.value = f.v[p] === v ? '' : v; set(input.value.trim()); drawChips(); } }))); };
  input.addEventListener('input', () => { set(input.value.trim()); drawChips(); }); drawChips();
  return row(label, null, [input, dl, chipBox]);
}

function logForm(B, k, previewEl) {
  const f = formOf(k), L = logData(), dateRole = logRole('date');
  const redraw = () => { previewEl.draw(); };
  const hint = h('em', { class: 'hub-lhint' }), dl = h('datalist', { id: 'hub-dl-title' });
  const same = P.store.notes().filter((n) => ofKind(n, k)); same.slice(0, 200).forEach((n) => dl.append(h('option', { value: n.t })));
  const title = h('input', { type: 'text', class: 'hub-askin', list: 'hub-dl-title', placeholder: 'Where, what, who', 'aria-label': 'Name of the ' + k.name.toLowerCase(), 'data-tip': 'The name of the note. Names you have used before are suggested, so you can see what you already logged.', autocomplete: 'off', value: f.title || '' });
  const note = () => { const m = same.find((n) => f.title && n.t.toLowerCase() === f.title.trim().toLowerCase()); if (!m) { hint.textContent = ''; return; } const r = noteRating(m); hint.textContent = 'Already logged: ' + m.t + (r != null ? ' · rated ' + r : '') + ' · ' + lastText(noteDay(m)); };
  title.addEventListener('input', () => { f.title = title.value; P.saveUi(); note(); redraw(); }); note();
  const fields = k.fields.filter((p) => p.toLowerCase() !== dateRole.toLowerCase()).map((p) => logField(k, p, f, redraw));
  const td = todayKey(), yd = addDays(td, -1), dateIn = h('input', { type: 'date', class: 'hub-askin hub-datein', 'aria-label': 'Date', 'data-tip': 'The day it happened. Saved as the property "' + dateRole + '".', value: f.date || td });
  const dchips = h('div', { class: 'hub-chips' });
  const drawDates = () => { dchips.empty(); [['Today', td, 'Today'], ['Yesterday', yd, 'Yesterday']].forEach(([l, v]) => dchips.append(h('button', { type: 'button', class: 'hub-tgl' + ((f.date || td) === v ? ' on' : ''), text: l, 'data-tip': l + ': ' + v, onclick: () => { f.date = v; dateIn.value = v; P.saveUi(); drawDates(); redraw(); } }))); dchips.append(dateIn); };
  dateIn.addEventListener('input', () => { f.date = okDate(dateIn.value); P.saveUi(); drawDates(); redraw(); }); drawDates();
  const body = h('textarea', { class: 'hub-askin hub-textin', rows: '3', placeholder: 'What made it good, or not?', 'aria-label': 'A line about it', 'data-tip': 'Optional. Whatever you write goes under the properties in the new note. You can write more in the note later.' }); body.value = f.body || '';
  body.addEventListener('input', () => { f.body = body.value; P.saveUi(); redraw(); });
  const willEl = h('span', { class: 'hub-small hub-path hub-willpath' }); previewEl.onDraw = (pv) => { willEl.textContent = f.title ? ' ' + pv.path : ''; }; if (previewEl.last) previewEl.onDraw(previewEl.last);
  const saveBtn = h('button', { class: 'hub-btn pri', 'data-tip': 'Creates one new note in ' + (logFolderFor(k) || 'your vault\'s top folder') + '. Nothing existing is changed.', onclick: () => saveLog(k, f) }, ico('check'), 'Save');
  title.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveBtn.click(); });
  return section({ hue: k.hue, icon: k.icon, title: 'Log a ' + k.name.toLowerCase(), count: k.type !== k.name ? 'type: ' + k.type : null, tour: 'logform',
    ctl: h('button', { class: 'hub-btn', 'data-tip': 'Choose which kinds appear here, in what order, and what each one asks for', onclick: () => { L.setup = !L.setup; L.edit = ''; L.scrollSetup = !!L.setup; P.saveUi(); P.refresh(); } }, ico('sliders'), 'Set up Log'),
    body: h('div', { class: 'hub-logform' }, h('div', { class: 'hub-lfield' }, h('div', { class: 'lb', 'data-tip': 'The name of the new note. Names you logged before are suggested.' }, h('span', { text: 'Name' }), hint), title, dl), fields,
      h('div', { class: 'hub-lfield' }, h('div', { class: 'lb', 'data-tip': 'Today, Yesterday or any day' }, h('span', { text: 'When' })), dchips),
      h('div', { class: 'hub-lfield' }, h('div', { class: 'lb', 'data-tip': 'Optional. Goes under the properties in the new note.' }, h('span', { text: 'A line about it' }), h('em', { text: 'optional' })), body),
      h('div', { class: 'hub-foot' }, h('span', { class: 'hub-willsave', 'data-tip': 'Where the new note will go. The full preview is under "What will be saved".' }, h('span', { class: 'hub-muted hub-small', text: 'Creates one new note. Nothing existing changes.' }), willEl), saveBtn)) });
}

/* The note as it will be saved, plus the receipt after a save. */
function logPreviewSection(B, k) {
  const f = formOf(k), box = h('div', { class: 'hub-fmprev', role: 'region', 'aria-label': 'The note as it will be saved' }), pathEl = h('div', { class: 'hub-muted hub-small' });
  const api = { draw: () => {
    const pv = logPreview(k, f); box.empty(); api.last = pv; if (api.onDraw) api.onDraw(pv);
    pv.text.split('\n').forEach((ln) => { const m = /^(\s*)([^:\s-][^:]*):(.*)$/.exec(ln); box.append(h('div', { class: 'ln' }, m ? [m[1], h('span', { class: 'k', text: m[2] }), ':' + m[3]] : ln || ' ')); });
    pathEl.textContent = 'Will be saved as ' + pv.path + (!f.title ? ' (add a name first)' : '');
  } };
  api.draw();
  const kids = [box, pathEl, h('div', { class: 'hub-muted hub-small', text: 'This is the note exactly as it will appear. Nothing is hidden. The created time is stamped when you save.' })];
  const sec = section({ hue: 'stone', icon: 'eye', title: 'What will be saved', body: kids, tour: 'logpreview' });
  sec.hubPreview = api; return { sec, api };
}
function logReceipt(B, last) {
  const f = P.store.fileAt(last.path), gone = !f;
  const kidsPeople = (last.people || []).map((x) => chip('on ' + x + '\'s page', 'rose')), btns = [];
  btns.push(h('button', { class: 'hub-btn pri', disabled: gone ? true : null, 'data-tip': 'Open the note in Obsidian', onclick: () => openFilePath(last.path, null) }, 'Open note'));
  btns.push(h('button', { class: 'hub-btn', disabled: gone ? true : null, 'data-tip': 'Open the note and start a ten minute writing session in it. You are writing in the note you just made.', onclick: () => { const n = P.store.notes().find((x) => x.path === last.path); if (n) focusStartNote(n, 10); else openFilePath(last.path, null); } }, ico('pen'), 'Write about it'));
  btns.push(h('button', { class: 'hub-btn flat', disabled: gone ? true : null, 'data-tip': 'Move this new note to the trash. Only notes Log created can be undone from here.', onclick: () => undoLogSave(last.path, false) }, 'Undo'));
  btns.push(h('button', { class: 'hub-btn flat', 'aria-label': 'Dismiss the receipt', 'data-tip': 'Hide this receipt. The note stays.', onclick: () => { logData().last = null; P.saveUi(); P.refresh(); } }, ico('x')));
  return h('div', { class: 'hub-receipt' }, h('span', { class: 'ic' }, ico('check')), h('div', { class: 'tx' }, h('b', { text: gone ? 'That note is gone' : 'Saved as a new note' }), h('div', { class: 'hub-small hub-muted hub-path', text: last.path }),
    h('div', { class: 'hub-chips hub-gap2' }, chip(last.name, 'sky'), chip('Library › Views', 'teal'), kidsPeople), h('div', { class: 'hub-chips hub-gap2' }, btns)));
}

/* ----- Set up Log ----- */
function logSetup(B, k0) {
  const L = logData(), kinds = logKinds(), body = h('div', { class: 'hub-lsetup' });
  const save = () => { P.saveUi(); P.refresh(); };
  const names = logPropNames();
  body.append(h('div', { class: 'hub-muted hub-small hub-gap', text: 'Switch kinds on or off, reorder them, and choose the properties each one asks for. The property names come from your own notes. Kinds are kept in Chartroom\'s data; changing them never touches a note.' }));
  kinds.forEach((k, i) => {
    const cb = h('input', { type: 'checkbox', class: 'hub-cb', checked: k.on ? true : null, 'aria-label': 'Show ' + k.name, 'data-tip': 'Show or hide this kind on the Log tab', onchange: () => { k.on = cb.checked; if (!k.on && L.cur === k.id) L.cur = ''; save(); } });
    body.append(h('div', { class: 'hub-setrow' + (k.on ? '' : ' off'), 'data-hue': k.hue }, cb, h('span', { class: 'ic', 'aria-hidden': 'true' }, ico(k.icon)), h('div', { class: 'tx' }, h('b', { text: k.name }), h('div', { class: 'hub-muted hub-small hub-ell', text: k.fields.join(' · ') || 'name only' })),
      h('button', { class: 'hub-btn flat', 'aria-label': 'Move ' + k.name + ' up', disabled: i === 0 ? true : null, text: '↑', onclick: () => { kinds.splice(i, 1); kinds.splice(i - 1, 0, k); save(); } }),
      h('button', { class: 'hub-btn flat', 'aria-label': 'Move ' + k.name + ' down', disabled: i === kinds.length - 1 ? true : null, text: '↓', onclick: () => { kinds.splice(i, 1); kinds.splice(i + 1, 0, k); save(); } }),
      h('button', { class: 'hub-btn' + (L.edit === k.id ? ' on' : ''), 'data-tip': 'Choose the properties this kind asks for, and where its notes are saved', onclick: () => { L.edit = L.edit === k.id ? '' : k.id; save(); } }, 'Fields')));
    if (L.edit === k.id) {
      const chips = h('div', { class: 'hub-chips' }), more = h('div', { class: 'hub-chips hub-moreprops' });
      const kt = kindTypes(k), usedBy = (key) => { const m = propInfo(key).byType; return kt.some((t) => m && m.get(t)); };
      const all = names.concat(k.fields.filter((x) => !names.some((o) => o.k === x)).map((x) => ({ k: x, n: 0 })));
      const chipOf = (o) => { const on = k.fields.indexOf(o.k) >= 0; return h('button', { type: 'button', class: 'hub-tgl' + (on ? ' on' : ''), 'aria-pressed': String(on), text: niceProp(o.k), 'data-tip': 'The property "' + o.k + '". ' + (o.n ? o.n + ' of your notes use it.' : 'Not used by any note yet.'), onclick: () => { const j = k.fields.indexOf(o.k); if (j >= 0) k.fields.splice(j, 1); else k.fields.push(o.k); save(); } }); };
      /* chosen and already-used properties first; the rest of your vault folds away; other plugins' bookkeeping is left out */
      const first = all.filter((o) => k.fields.indexOf(o.k) >= 0 || usedBy(o.k)), rest = all.filter((o) => first.indexOf(o) < 0 && !LOG_JUNK.test(o.k)), hid = all.length - first.length - rest.length;
      first.forEach((o) => chips.append(chipOf(o)));
      if (rest.length) chips.append(h('button', { type: 'button', class: 'hub-btn flat hub-moretgl', 'aria-expanded': String(SETUP_MORE), 'data-tip': 'The other properties in your vault' + (hid ? '. ' + hid + ' that look like other plugins\' bookkeeping are left out.' : ''), onclick: () => { SETUP_MORE = !SETUP_MORE; P.refresh(); } }, SETUP_MORE ? 'Fewer properties' : 'More properties (' + rest.length + ')'));
      if (SETUP_MORE) rest.forEach((o) => more.append(chipOf(o)));
      const txt = (label, prop, ph, tip) => { const inp = h('input', { type: 'text', class: 'hub-askin', value: k[prop] || '', placeholder: ph, 'aria-label': label, 'data-tip': tip, onchange: () => { k[prop] = inp.value.trim(); P.saveUi(); } }); return h('label', { class: 'hub-fld2' }, h('span', { text: label }), inp); };
      body.append(h('div', { class: 'hub-setedit' }, h('div', { class: 'hub-sub3', text: 'Properties ' + k.name.toLowerCase() + ' asks for' }), chips, SETUP_MORE && rest.length ? more : null,
        h('div', { class: 'hub-sedgrid' }, txt('Type value', 'type', k.name, 'The value of the type property in the new note. If your notes already say Restaurants, that spelling is used.'), txt('Category', 'category', 'Experiences', 'A category you already use. If it does not exist in your vault, no category is written.'), txt('Folder', 'folder', P.settings.logFolder || 'Top folder of the vault', 'Where this kind\'s notes are saved. Empty uses the Log folder in settings.')),
        h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn flat', 'data-tip': 'Remove this kind from Log. Your notes are not touched. Undo is offered.', onclick: () => { const at = kinds.indexOf(k); kinds.splice(at, 1); L.edit = ''; if (L.cur === k.id) L.cur = ''; P.saveUi(); P.refresh(); toast('Removed the kind "' + k.name + '".', () => { kinds.splice(Math.min(at, kinds.length), 0, k); P.saveUi(); P.refresh(); }); } }, 'Remove this kind'))));
    }
  });
  /* add a kind */
  const nk = h('input', { type: 'text', class: 'hub-askin', placeholder: 'New kind, for example Gym session', 'aria-label': 'Name of the new kind', 'data-tip': 'The name of the new kind. Its type value is the same word.' });
  const addKind = () => {
    const name = nk.value.trim().slice(0, 40); if (!name) { toast('Name the kind first'); return; }
    if (kinds.some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast('There is already a kind called ' + name); return; }
    const rt = logRole('rating'), k = { id: 'k-' + Date.now().toString(36), name, type: name, category: '', folder: '', hue: hashHue(name), icon: 'bulb', on: true, fields: [rt] };
    kinds.push(k); L.cur = k.id; L.edit = k.id; save(); toast('Added "' + name + '". Choose the properties it asks for.');
  };
  nk.addEventListener('keydown', (e) => { if (e.key === 'Enter') addKind(); });
  body.append(h('div', { class: 'hub-setrow add' }, nk, h('button', { class: 'hub-btn', 'data-tip': 'Adds a kind to the tiles above', onclick: addKind }, 'Add kind')));
  /* add a property */
  const np = h('input', { type: 'text', class: 'hub-askin', placeholder: 'New property, for example mood', 'aria-label': 'Name of the new property', 'data-tip': 'A property name. It is only written into new notes that ask for it.' });
  const ns = h('select', { 'aria-label': 'What the new property holds', 'data-tip': 'One value, several values, or a number' }, [['text', 'one value'], ['multi', 'several values'], ['number', 'number']].map(([v, l]) => h('option', { value: v, text: l })));
  const addProp = () => {
    const nm = np.value.trim().replace(/[:\n]/g, ' ').slice(0, 40); if (!nm) { toast('Name the property first'); return; }
    if (['type', 'created', 'modified', 'categories', 'tags'].indexOf(nm.toLowerCase()) >= 0) { toast('"' + nm + '" is a property Log writes itself. Pick another name.'); return; }
    if (!logData().custom.some((c) => c.k.toLowerCase() === nm.toLowerCase())) logData().custom.push({ k: nm, kind: ns.value });
    const tk = kinds.find((x) => x.id === L.edit) || curKind(); if (tk && tk.fields.indexOf(nm) < 0) tk.fields.push(nm);
    PIDX = null; save(); toast('Added "' + nm + '"' + (tk ? ' to ' + tk.name : '') + '.');
  };
  np.addEventListener('keydown', (e) => { if (e.key === 'Enter') addProp(); });
  body.append(h('div', { class: 'hub-setrow add' }, np, ns, h('button', { class: 'hub-btn', 'data-tip': 'Adds the property to the list above and to the kind you are editing', onclick: addProp }, 'Add')));
  /* roles */
  const roleRows = h('div', { class: 'hub-roles' });
  Object.keys(ROLE_LABEL).forEach((role) => {
    const cur = logRole(role), sel = h('select', { 'aria-label': 'Which property is the ' + role.toLowerCase(), 'data-tip': 'Which of your properties holds the ' + role.toLowerCase() + '. Log and Decide both use it. Detected from your notes; change it if it is wrong.', onchange: () => { logData().props[role] = sel.value; save(); } });
    names.map((o) => o.k).filter((x) => !LOG_JUNK.test(x) || x === cur).concat(names.some((o) => o.k === cur) ? [] : [cur]).forEach((nm) => sel.append(h('option', { value: nm, text: nm, selected: nm === cur ? true : null })));
    roleRows.append(h('label', { class: 'hub-fld2 hub-role' }, h('span', { text: ROLE_LABEL[role] + ' property' }), sel));
  });
  body.append(h('div', { class: 'hub-sub3', text: 'Your property names' }), roleRows, h('div', { class: 'hub-pull', text: 'Kinds are stored in plugin data. Adding one never touches your notes.' }));
  return section({ hue: 'stone', icon: 'sliders', title: 'Set up Log', count: kinds.filter((x) => x.on).length + ' of ' + kinds.length + ' on', body,
    ctl: h('button', { class: 'hub-btn', 'data-tip': 'Close setup and go back to the form', onclick: () => { L.setup = false; L.edit = ''; P.saveUi(); P.refresh(); } }, ico('check'), 'Done') });
}

function logTab(B) {
  const L = logData(), k = curKind(), p = h('div', { class: 'hub-page hub-logpage' });
  logKinds();
  p.append(h('div', { class: 'hub-pull', 'data-tip': 'How Log treats your notes' }, h('b', { text: 'Log is the structured version of Capture. ' }), 'Pick a kind, tap a few answers, and Save creates one new note. The quick-pick chips come from values already in your notes. Nothing existing is edited.'));
  p.append(kindTiles(B));
  if (!k) {
    p.append(section({ hue: 'stone', icon: 'sliders', title: 'No kinds are switched on', body: [h('div', { class: 'hub-muted', text: 'Switch a kind on in Set up Log, or add your own.' }), h('div', { class: 'hub-chips hub-gap2' }, h('button', { class: 'hub-btn pri', onclick: () => { L.setup = true; P.saveUi(); P.refresh(); } }, ico('sliders'), 'Set up Log'))] }));
    if (L.setup) p.append(logSetup(B));
    return p;
  }
  const pv = logPreviewSection(B, k), form = logForm(B, k, pv.api), rc = L.last ? logReceipt(B, L.last) : null, setup = L.setup ? logSetup(B) : null;
  /* The receipt sits above the form, so after Save you see what happened first. Set up Log takes the form's place while it is open. */
  if (rc) p.append(h('div', { class: 'hub-rcwrap' }, rc));
  p.append(h('div', { class: 'hub-cols hub-logcols' }, h('div', { class: 'hub-colmain' }, setup || form), h('div', { class: 'hub-colside' }, pv.sec)));
  if (LOG_SCROLL && rc) { LOG_SCROLL = false; window.setTimeout(() => { try { rc.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* no scrolling here */ } }, 40); }
  else if (setup && P.ui.log.scrollSetup) { P.ui.log.scrollSetup = false; window.setTimeout(() => { try { setup.scrollIntoView({ block: 'nearest' }); } catch (e) { /* no scrolling here */ } }, 40); }
  return p;
}
