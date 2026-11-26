/* ---------- saved views, and one view per kind of thing ----------
   Saved views: a name plus the lens, layout, filters, sort, group and shown properties. Load, rename, pin or delete them. They are
   layout and filter state, so they are kept in Chartroom's data (P.ui.d1.views); a pinned one is listed by d1PinnedViews() for the
   sidebar sub-tab list.
   Kind views: Restaurants, Books, Movies, Shows, Albums, Songs, Recipes, Dishes, Drinks, Desserts and Cities, each a Views lens over
   notes of that type (the types in your Vault System note). A kind appears once at least one note has the type; you can hide one or
   add any other type. Choose for me is a button inside each kind view that uses the same preset rules as the Choose for me page. */
const D1_KINDS = [['Restaurants', 'Places'], ['Books', 'Media'], ['Movies', 'Media'], ['Shows', 'Media'], ['Albums', 'Media'], ['Songs', 'Media'], ['Recipes', 'Food'], ['Dishes', 'Food'], ['Drinks', 'Food'], ['Desserts', 'Food'], ['Cities', 'Places']];
const d1KindKey = (type) => 'k-' + typeNorm(type).replace(/[^a-z0-9]+/g, '-');
function d1KindDefs() {
  const K = d1().kinds, seen = new Set(), out = [];
  D1_KINDS.map(([type, cat]) => ({ type, cat })).concat(K.extra.filter((x) => x && typeof x.type === 'string').map((x) => ({ type: x.type, cat: x.cat || '', extra: true }))).forEach((x) => {
    const k = d1KindKey(x.type); if (seen.has(k) || K.hide.indexOf(k) >= 0) return; seen.add(k); out.push(Object.assign({ key: k }, x));
  });
  return out;
}
/* Called by buildLenses: one lens per kind. */
function d1AddKindLenses(L) {
  if (!P.ui || !P.ui.d1) return;
  d1KindDefs().forEach((x) => {
    const tn = typeNorm(x.type), look = typeLook(x.type);
    L[x.key] = { label: x.type, base: null, hue: look.hue, f: (n) => n.ty.some((t) => typeNorm(t) === tn) && !isOwnFile(n.path), views: ['Cards', 'Table', 'List'], group: 'none', props: ['t', 's', 'x:rating', 'md'], filters: ['s', 'tp', 'x:genre', 'x:place', 'x:rating'], kind: x.type, kindCat: x.cat };
  });
}
/* A kind tab with no notes is not shown, unless it is the one you are on. */
const d1HideTab = (key) => !!(LENSES[key] && LENSES[key].kind && P.ui.lensKey !== key && !lensItems(key, true).length);
function d1Rebuild() { buildLenses(); P.saveUi(); P.refresh(); }
function d1KindsPop(btn) {
  pop(btn, (p, again) => {
    const K = d1().kinds, all = D1_KINDS.map(([type, cat]) => ({ type, cat })).concat(K.extra.map((x) => ({ type: x.type, cat: x.cat, extra: true })));
    p.append(h('h4', { text: 'Kind views' }), h('div', { class: 'hub-muted hub-small', text: 'Each kind is a Views tab over notes of that type. It shows once a note has the type. Turn kinds off here, or add any type you use.' }));
    all.forEach((x) => { const k = d1KindKey(x.type), off = K.hide.indexOf(k) >= 0, n = P.store.notes().filter((m) => m.ty.some((t) => typeNorm(t) === typeNorm(x.type))).length;
      p.append(h('div', { class: 'hub-d1-hid' }, h('span', { class: 'ell', text: x.type + (x.cat ? ' · ' + x.cat : '') }), h('span', { class: 'hub-faint hub-small', text: n + ' notes' }),
        h('button', { class: 'hub-btn flat', text: off ? 'Show' : 'Hide', onclick: () => { if (off) K.hide.splice(K.hide.indexOf(k), 1); else K.hide.push(k); d1Rebuild(); again(); } }))); });
    const have = new Set(all.map((x) => typeNorm(x.type))), types = vaultTypes().filter((t) => !have.has(typeNorm(t.name)));
    if (types.length) {
      const sel = h('select', { 'aria-label': 'Add a kind view for a type in your vault' }, h('option', { value: '', text: 'Add a kind from your vault…' }), types.map((t) => h('option', { value: t.name, text: t.name + ' (' + t.n + ')' })));
      sel.addEventListener('change', () => { if (!sel.value) return; K.extra.push({ type: sel.value, cat: '' }); d1Rebuild(); again(); });
      p.append(h('div', { class: 'hub-gap2' }, sel));
    }
  });
}

/* ----- saved views ----- */
const D1_CLONE = (x) => JSON.parse(JSON.stringify(x));
function d1SaveView(name) {
  const U = P.ui, k = U.lensKey, st = lensState(k), v = d1().views;
  v.push({ id: 'v-' + Date.now().toString(36), name: name.slice(0, 40), lens: k, view: st.view, f: D1_CLONE(st.f), extra: st.extra.slice(), sortK: st.sortK, dir: st.dir, group: st.group, props: st.props.slice(), q: st.q || '', pin: false });
  P.saveUi(); P.refresh(); toast('Saved the view "' + name + '"');
}
function d1LoadView(v) {
  if (!LENSES[v.lens]) { toast('The lens "' + v.lens + '" is not there any more. Delete this view or turn the lens back on.'); return; }
  const st = lensState(v.lens), def = LENSES[v.lens];
  Object.assign(st, { view: def.views.indexOf(v.view) >= 0 ? v.view : def.views[0], f: D1_CLONE(v.f || {}), extra: (v.extra || []).slice(), sortK: v.sortK || 'md', dir: v.dir === 1 ? 1 : -1, group: v.group || 'none', props: (v.props && v.props.length ? v.props : def.props).slice(), q: v.q || '', limit: 60 });
  P.ui.lensKey = v.lens; P.ui.tabs.library = 'views'; closeNodeState(); P.saveUi(); P.refresh();
}
/* Pinned saved views, for the sidebar sub-tab list. */
const d1PinnedViews = () => d1().views.filter((v) => v.pin && LENSES[v.lens]);
function d1ViewMenu(btn, v) {
  pop(btn, (p) => {
    const vs = d1().views, done = (fn) => () => { closePop(); fn(); P.saveUi(); P.refresh(); };
    p.append(h('button', { class: 'hub-btn flat start', text: 'Rename', onclick: () => { closePop(); new AskModal(P.app, { title: 'Rename the view', value: v.name, placeholder: 'Name', cta: 'Rename', onSubmit: (x) => { v.name = x.slice(0, 40); P.saveUi(); P.refresh(); } }).open(); } }),
      h('button', { class: 'hub-btn flat start', text: v.pin ? 'Unpin from the sidebar' : 'Pin to the sidebar', 'data-tip': 'A pinned view is listed with the sidebar sub-tabs so it opens in one click', onclick: done(() => { v.pin = !v.pin; }) }),
      h('button', { class: 'hub-btn flat start', text: 'Update with the current filters', 'data-tip': 'Replace what this view stores with the filters, sort and layout shown now (in its lens)', onclick: done(() => { const st = lensState(v.lens); Object.assign(v, { view: st.view, f: D1_CLONE(st.f), extra: st.extra.slice(), sortK: st.sortK, dir: st.dir, group: st.group, props: st.props.slice(), q: st.q || '' }); }) }),
      h('button', { class: 'hub-btn flat start', text: 'Delete', onclick: () => { closePop(); const at = vs.indexOf(v); vs.splice(at, 1); P.saveUi(); P.refresh(); toast('Deleted the view "' + v.name + '"', () => { vs.splice(Math.min(at, vs.length), 0, v); P.saveUi(); P.refresh(); }); } }));
  });
}
function d1ViewsBar(k) {
  const vs = d1().views, mine = vs.filter((v) => LENSES[v.lens]);
  return h('div', { class: 'hub-d1-vbar', 'data-tip': 'Saved views remember a lens with its filters, sort, group and layout so you do not pick them again' },
    h('span', { class: 'hub-small hub-muted', text: 'Saved views' }),
    mine.map((v) => h('span', { class: 'hub-savedq' }, h('button', { class: 'hub-tgl' + (v.pin ? ' hub-wg-pinned' : ''), 'data-tip': 'Open ' + LENSES[v.lens].label + ' with these filters: ' + (Object.keys(v.f || {}).filter((x) => (v.f[x] || []).length).map((x) => propLabel(x) + ' ' + v.f[x].join('/')).join(', ') || 'none') + '. Sorted by ' + propLabel(v.sortK || 'md') + '.', onclick: () => d1LoadView(v) }, v.pin ? ico('wg-star', 'hub-wg-star') : null, v.name),
      h('button', { class: 'hub-x', 'aria-label': 'More for the view ' + v.name, text: '⋯', onclick: (e) => d1ViewMenu(e.currentTarget, v) }))),
    h('button', { class: 'hub-btn flat', 'data-tip': 'Save the current lens, filters, sort, group and layout under a name', onclick: () => new AskModal(P.app, { title: 'Name this view', placeholder: 'For example: Rated 8 or more', cta: 'Save view', onSubmit: (x) => d1SaveView(x) }).open() }, ico('plus'), 'Save this view'),
    h('button', { class: 'hub-btn flat', 'data-tip': 'Turn kind views (Restaurants, Books, Movies...) on or off, or add one for another type', onclick: (e) => d1KindsPop(e.currentTarget) }, ico('layers'), 'Kind views'),
    !mine.length ? h('span', { class: 'hub-faint hub-small', text: 'Set filters, then Save this view. Pin a view to show it with the sidebar sub-tabs.' }) : null);
}

/* ----- Choose for me inside a kind view ----- */
function d1KindPreset(def, make) {
  const ps = decidePresets(), tn = typeNorm(def.kind); let pr = ps.find((x) => typeNorm(x.type) === tn);
  if (!pr && make) { pr = normPreset({ id: 'p-' + d1KindKey(def.kind), name: 'Choose a ' + def.kind.replace(/s$/, '').toLowerCase(), type: def.kind, icon: 'dice', statuses: [], minRating: 0, skipDays: 0, w: { rating: 50, fresh: 50 }, note: 'Your own rules for ' + def.kind.toLowerCase() + '.' }); ps.push(pr); P.saveUi(); }
  return pr || null;
}
function d1KindBtn(B, key) {
  const def = LENSES[key]; if (!def || !def.kind) return null; const on = !!d1().pick[key];
  return h('button', { class: 'hub-btn' + (on ? ' on' : ''), 'data-tip': 'Let your own ratings and history choose one ' + def.kind.toLowerCase() + '. Plain rules, no AI. The rules are shared with the Choose for me page.', onclick: () => { d1().pick[key] = !on; if (!on) d1KindPreset(def, true); P.saveUi(); P.refresh(); } }, ico('dice'), 'Choose for me');
}
function d1KindPick(B, key) {
  const def = LENSES[key]; if (!def || !def.kind || !d1().pick[key]) return null;
  const pr = d1KindPreset(def, true), res = pickNow(pr), hue = typeHue(pr.type);
  return section({ hue, icon: 'dice', title: 'Choose for me · ' + def.kind, count: res.pool.length ? res.ok.length + ' of ' + res.pool.length + ' qualify' : null, tour: 'dkind',
    body: [pickHero(pr, res, { compact: true, rules: () => { decideData().cur = pr.id; decideData().seed = 0; P.saveUi(); B.go('decide'); } }), h('div', { class: 'hub-foot' }, h('span', { text: 'The picker uses the preset "' + pr.name + '". Change its rules on the Choose for me page.' }))],
    ctl: h('button', { class: 'hub-btn flat', text: 'Close', onclick: () => { d1().pick[key] = false; P.saveUi(); P.refresh(); } }) });
}
/* On the Choose for me page: the kind view that goes with the preset. */
function d1DecideKindLink(B, pr) {
  const key = d1KindKey(pr.type), def = LENSES[key];
  return h('div', { class: 'hub-muted hub-small hub-d1-dk' }, 'The picker behind the kind views. ', def ? h('a', { class: 'hub-link', text: 'Open the ' + def.label + ' view', 'data-tip': 'Browse, filter and sort all ' + def.label.toLowerCase() + ', with Choose for me one click away', onclick: () => { P.ui.lensKey = key; P.ui.tabs.library = 'views'; closeNodeState(); P.saveUi(); B.go('library'); } }) : 'Add a kind view for ' + pr.type + ' in Library, Views.');
}
