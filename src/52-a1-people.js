/* ---------- A1: who is left out of People reminders ----------
   People is the category People in the vault system (types Creators, Companies, Characters, or a friend with no type). Most of those are
   not people you keep in touch with: an author, a company, a character. So Chartroom leaves a person out of reminders when:
     1. you made a rule ("org is Acme", "type is Creators", "topics is Cricket", any property), or pressed Never remind me, or
     2. the note says keep_in_touch: no, or
     3. built in: it is a creator, company, character, author, celebrity... or lives in the Work folder, AND the note has no sign that you
        keep in touch (a keep_in_touch, cadence or last property, or a Caught up you pressed in Chartroom).
   To keep a creator or colleague in the list, add `keep_in_touch: yes` (or `cadence: 30`) to their note.
   Rules are plugin data (layout and filters), shown and removable on the People page. Never remind is not a snooze: a snooze comes back
   by itself, a rule never does until you remove it. No note is changed. */
const A1_NEVER_TYPES = ['creator', 'company', 'character', 'author', 'celebrity', 'actor', 'writer', 'musician', 'artist', 'director', 'brand'];
const A1_KEEP_PROPS = ['keep_in_touch', 'keep-in-touch', 'keepintouch'];
const a1No = (v) => /^(no|false|0|never)$/i.test(String(v == null ? '' : v).trim());
function a1Ppl() {
  const d = P.ui.people;
  if (!Array.isArray(d.rules)) d.rules = [];
  d.rules = d.rules.filter((r) => r && typeof r.id === 'string' && typeof r.prop === 'string' && typeof r.val === 'string' && r.val);
  if (!d.builtin || typeof d.builtin !== 'object' || Array.isArray(d.builtin)) d.builtin = {};
  return d;
}
function a1Signal(n, id) {
  const v = propOf(n, A1_KEEP_PROPS);
  if (v && !a1No(v)) return true;
  if (propOf(n, ['cadence']) || propOf(n, LAST_PROPS)) return true;
  const r = P.ui.people.rec[id];
  return !!(r && (r.last || r.cad));
}
/* The values a note holds for a property name. Type, categories, topics, org, people, status and folder are the built-in ones. */
function a1Values(n, prop) {
  const p = String(prop || '').toLowerCase().trim();
  if (p === 'type') return n.ty;
  if (p === 'categories' || p === 'category') return n.c;
  if (p === 'topics' || p === 'topic') return n.tp;
  if (p === 'org') return n.org;
  if (p === 'people') return n.pe;
  if (p === 'status') return n.s ? [n.s] : [];
  if (p === 'folder') return [n.path.indexOf('/') > 0 ? n.path.slice(0, n.path.lastIndexOf('/')) : ''];
  if (p === 'any') { let all = n.ty.concat(n.c, n.tp, n.org, n.pe); Object.keys(n.x).forEach((k) => { all = all.concat(n.x[k]); }); return all; }
  const k = Object.keys(n.x).find((x) => x.toLowerCase() === p);
  return k ? n.x[k] : [];
}
function a1RuleHit(n, r) {
  const want = typeNorm(r.val);
  if (r.prop === 'folder') return a1Values(n, 'folder').some((v) => v.toLowerCase() === r.val.toLowerCase() || v.toLowerCase().indexOf(r.val.toLowerCase() + '/') === 0);
  return a1Values(n, r.prop).some((v) => typeNorm(v) === want);
}
const A1_PROP_LABEL = { type: 'type', categories: 'category', topics: 'topic', org: 'org', people: 'people', status: 'status', folder: 'folder', any: 'any property', note: 'this person' };
const a1RuleText = (r) => (r.prop === 'note' ? (r.title || r.val.replace(/^.*\//, '').replace(/\.md$/, '')) + ' (never remind)' : (A1_PROP_LABEL[r.prop] || r.prop) + ' is ' + r.val);
/* Returns null when the person is listed, or { kind, why, rule? } when they are left out. */
function a1Excluded(n) {
  const d = a1Ppl();
  const pr = d.rules.find((r) => r.prop === 'note' && r.val === n.path);
  if (pr) return { kind: 'person', why: 'You asked never to be reminded about them', rule: pr };
  const kt = propOf(n, A1_KEEP_PROPS);
  if (kt && a1No(kt)) return { kind: 'note', why: 'Their note says keep_in_touch: ' + kt };
  const ur = d.rules.find((r) => r.prop !== 'note' && a1RuleHit(n, r));
  if (ur) return { kind: 'rule', why: 'Your rule: ' + a1RuleText(ur), rule: ur };
  if (a1Signal(n, n.path)) return null;
  if (d.builtin.kinds !== false && n.ty.some((t) => A1_NEVER_TYPES.indexOf(typeNorm(t)) >= 0)) return { kind: 'builtin', why: 'A creator, company or character with no sign that you keep in touch' };
  if (d.builtin.work !== false && P.settings.workFolder && inFolder(n, P.settings.workFolder)) return { kind: 'builtin', why: 'In your Work folder, with no sign that you keep in touch' };
  return null;
}
const a1Left = () => { peopleStates(); return (PPL_CACHE && PPL_CACHE.excl) || []; };

function a1Commit(msg, undo) {
  pplTouch(); P.saveUi(); P.refresh();
  if (msg) toast(msg, undo ? () => { undo(); pplTouch(); P.saveUi(); P.refresh(); } : undefined);
}
function a1AddRule(prop, val, title) {
  const d = a1Ppl(), v = String(val || '').trim();
  if (!v) { toast('Type a value'); return; }
  if (d.rules.some((r) => r.prop === prop && r.val.toLowerCase() === v.toLowerCase())) { toast('That rule is already there'); return; }
  const r = { id: 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), prop, val: v };
  if (title) r.title = title;
  d.rules.push(r);
  a1Commit('Left out: ' + a1RuleText(r) + '. It is listed under Who is left out.', () => { d.rules = d.rules.filter((x) => x.id !== r.id); });
}
function a1RemoveRule(r) {
  const d = a1Ppl(), i = d.rules.findIndex((x) => x.id === r.id); if (i < 0) return;
  d.rules.splice(i, 1);
  a1Commit('Rule removed: ' + a1RuleText(r), () => { d.rules.splice(Math.min(i, d.rules.length), 0, r); });
}
function a1NeverPerson(s) { if (s.n) a1AddRule('note', s.n.path, s.title); }
function a1SetBuiltin(k, on) { const d = a1Ppl(); if (on) delete d.builtin[k]; else d.builtin[k] = false; pplTouch(); P.saveUi(); P.refresh(); }

/* ----- the rule dialog ----- */
class A1RuleModal extends Modal {
  constructor(app, pre) { super(app); this.pre = pre || {}; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const persons = P.store.notes().filter(isPerson), keys = new Set();
    persons.forEach((n) => Object.keys(n.x).forEach((k) => keys.add(k)));
    const base = [['type', 'Type'], ['categories', 'Category'], ['topics', 'Topic'], ['org', 'Org'], ['folder', 'Folder'], ['status', 'Status'], ['people', 'People'], ['any', 'Any property']];
    const sel = h('select', { class: 'hub-askin', 'aria-label': 'Property', 'data-tip': 'Which property of a person note to look at' }, base.map(([v, l]) => h('option', { value: v, text: l })), Array.from(keys).sort().slice(0, 40).map((k) => h('option', { value: k, text: k + ' (your property)' })));
    sel.value = this.pre.prop || 'org';
    const val = h('input', { type: 'text', class: 'hub-askin', list: 'hub-a1-vals', placeholder: 'For example Acme', 'aria-label': 'Value', value: this.pre.val || '' });
    const dl = h('datalist', { id: 'hub-a1-vals' }), prev = h('div', { class: 'hub-muted hub-small hub-a1-prev' });
    const upd = () => {
      const seen = new Set(); dl.empty();
      persons.forEach((n) => a1Values(n, sel.value).forEach((v) => { if (v && !seen.has(v) && seen.size < 80) { seen.add(v); dl.append(h('option', { value: v })); } }));
      const v = val.value.trim(), hits = v ? persons.filter((n) => a1RuleHit(n, { prop: sel.value, val: v })).length : 0;
      prev.textContent = v ? 'This leaves out ' + hits + ' of ' + persons.length + ' people.' : 'Pick a property and a value. Nothing changes until you press Add rule.';
    };
    sel.addEventListener('change', upd); val.addEventListener('input', upd);
    const go = () => { const v = val.value.trim(); if (!v) { toast('Type a value'); return; } this.close(); a1AddRule(sel.value, v); };
    val.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    add(el, [h('h2', { text: 'Leave people out of reminders' }),
      h('div', { class: 'hub-muted hub-small', text: 'Anyone whose note matches is not reminded and does not appear in your list. This is different from Snooze: it stays until you remove the rule. No note is changed.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Property' }), sel), h('label', { class: 'hub-fld2' }, h('span', { text: 'Is' }), val), dl, prev,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Add rule', 'data-tip': 'Saves the rule. Undo is offered.', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    upd(); window.setTimeout(() => val.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}

/* ----- the People page section ----- */
function a1PeopleRulesSection(B) {
  const d = a1Ppl(), left = a1Left(), body = h('div', { class: 'hub-a1-rules' });
  const tog = (k, label, tip) => h('label', { class: 'hub-a1-tog', 'data-tip': tip }, h('input', { type: 'checkbox', checked: d.builtin[k] === false ? null : '', onchange: (e) => a1SetBuiltin(k, e.target.checked) }), h('span', { text: label }));
  body.append(tog('kinds', 'Creators, companies and characters', 'Authors, celebrities, companies and characters are left out, unless their note has keep_in_touch, cadence or a last date, or you pressed Caught up'),
    tog('work', 'People in the Work folder', 'People whose note is in your Work folder are left out, unless their note has keep_in_touch, cadence or a last date'));
  const chips = h('div', { class: 'hub-chips' });
  d.rules.forEach((r) => chips.append(h('span', { class: 'hub-chip', 'data-hue': 'stone', 'data-tip': 'A rule you made. Remove it to bring these people back.' }, a1RuleText(r), h('button', { class: 'hub-chipx', 'aria-label': 'Remove rule ' + a1RuleText(r), 'data-tip': 'Remove this rule', text: '×', onclick: () => a1RemoveRule(r) }))));
  if (!d.rules.length) chips.append(h('span', { class: 'hub-faint hub-small', text: 'No rules of your own yet' }));
  body.append(chips);
  const orgs = {}; P.store.notes().filter(isPerson).forEach((n) => n.org.forEach((o) => { orgs[o] = (orgs[o] || 0) + 1; }));
  const sug = Object.keys(orgs).filter((o) => !d.rules.some((r) => r.prop === 'org' && r.val.toLowerCase() === o.toLowerCase())).sort((a, b) => orgs[b] - orgs[a]).slice(0, 3);
  const row = h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn', 'data-tip': 'Leave people out by any property: type, org, topic, folder, role or your own', onclick: () => new A1RuleModal(P.app).open() }, ico('plus'), 'Add a rule'));
  sug.forEach((o) => row.append(h('button', { class: 'hub-btn flat', 'data-tip': 'Leave out everyone with org ' + o + ' (' + orgs[o] + ' people)', onclick: () => a1AddRule('org', o) }, 'Leave out org ' + o)));
  body.append(row);
  body.append(h('div', { class: 'hub-muted hub-small', text: 'To keep one of them in the list, add keep_in_touch: yes to their note. To leave one out for good, press Never remind me in their menu, or write keep_in_touch: no.' }));
  if (left.length) {
    const det = h('details', { class: 'hub-a1-left' }, h('summary', { text: left.length + ' left out' }));
    i6More(det, left.map((s) => h('div', { class: 'hub-prow2' }, h('span', { class: 'hub-pring2', 'data-hue': 'stone', text: initialOf(s.title) }), h('div', { class: 'tx' }, nameEl(s, 'nm'), h('div', { class: 'hub-muted hub-small', text: s.excl.why })),
      s.excl.kind === 'person' ? h('button', { class: 'hub-btn', text: 'Remind me', 'data-tip': 'Removes the Never remind rule for this person', onclick: () => a1RemoveRule(s.excl.rule) }) : null)), 40, 'a1left', 'people');
    body.append(det);
  }
  const sec = section({ hue: 'stone', icon: 'sliders', title: 'Who is left out', count: left.length || null, body });
  sec.querySelector('.hd h2').setAttribute('data-tip', 'People who are never reminded and not listed: authors, companies, colleagues, anyone matching a rule. Different from Snooze, which comes back by itself.');
  return sec;
}
TIPS.push({ sel: '.hub-a1-tog', tip: 'A built-in rule for who is left out of reminders' }, { sel: '.hub-a1-left summary', tip: 'The people who are not reminded, and why' });
