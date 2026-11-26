/* ---------- Work: Brag sheet ----------
   Finished work notes, meetings and wins from a quarter, 90 days or the year, grouped by project, with a line for the impact of each.
   The impact lines and which items are included are kept in Chartroom's data. Save as new note creates one new note; nothing existing is edited. */
const BRAG_PERIODS = [['q', 'This quarter'], ['90', 'Last 90 days'], ['y', 'This year']];
function quarterStart(k) { const d = D(k), q = Math.floor(d.getMonth() / 3); return key(new Date(d.getFullYear(), q * 3, 1)); }
const bragStart = (per) => { const td = todayKey(); return per === 'y' ? td.slice(0, 4) + '-01-01' : per === '90' ? addDays(td, -90) : quarterStart(td); };
function bragTitle(per) {
  const td = todayKey();
  return per === 'y' ? 'Brag sheet ' + td.slice(0, 4) : per === '90' ? 'Brag sheet 90 days to ' + td : 'Brag sheet ' + td.slice(0, 4) + '-Q' + (Math.floor(D(td).getMonth() / 3) + 1);
}
const bragGroupOf = (n) => n.wt[0] || (n.x.project || n.x.Project || [])[0] || n.org[0] || 'Other work';
/* Items from D2 (the Work page data): finished notes and meetings that fall inside the period, one entry per note. */
function bragItems(D2, per) {
  const start = bragStart(per), seen = new Set(), out = [];
  D2.W.filter((n) => isDoneStatus(n.s) && n.md >= start).forEach((n) => { seen.add(n.path); out.push({ n, kind: 'Win', date: n.md }); });
  D2.meet.filter((n) => n.cr >= start && !seen.has(n.path)).forEach((n) => { seen.add(n.path); out.push({ n, kind: 'Meeting', date: n.cr }); });
  const g = {};
  out.forEach((it) => { const k = bragGroupOf(it.n); (g[k] = g[k] || []).push(it); });
  return Object.keys(g).sort((a, b) => g[b].length - g[a].length || a.localeCompare(b)).map((k) => ({ name: k, items: g[k].sort((a, b) => (a.date < b.date ? 1 : -1)) }));
}
const bragIncluded = (groups) => groups.reduce((a, g) => a.concat(g.items.filter((it) => !P.ui.brag.exc[it.n.path])), []);
function bragMarkdown(per, groups) {
  const B = P.ui.brag, lines = ['# ' + bragTitle(per), '', 'From ' + bragStart(per) + ' to ' + todayKey() + '. Made from your finished work notes and meetings.', ''];
  groups.forEach((g) => {
    const its = g.items.filter((it) => !B.exc[it.n.path]); if (!its.length) return;
    lines.push('## ' + g.name, '');
    its.forEach((it) => { const imp = (B.imp[it.n.path] || '').trim().replace(/\s*\n\s*/g, ' '); lines.push('- [[' + it.n.t + ']] (' + it.date + ', ' + it.kind.toLowerCase() + ')' + (imp ? ': ' + imp : '')); });
    lines.push('');
  });
  return lines.join('\n');
}
async function saveBragNote(per, groups) {
  return guardedSave('brag:' + per, async () => {
    const inc = bragIncluded(groups);
    if (!inc.length) { toast('Tick at least one item first'); return null; }
    const dir = cleanFolder(P.settings.workFolder), f = await P.store.createNote({ title: bragTitle(per), folder: dir, extra: ['tags:', '  - brag-sheet'], body: '\n' + bragMarkdown(per, groups) });
    P.refresh();
    toast('Created "' + f.basename + '" with ' + inc.length + ' item' + (inc.length === 1 ? '' : 's') + '. No existing note was changed.', async () => { await P.app.vault.trash(f, true); P.store.invalidate(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
/* Asks the assistant for one plain sentence of impact per included item. The text goes into the boxes for you to edit; nothing is saved to a note. */
async function bragPolish(groups, redo) {
  const B = P.ui.brag, inc = bragIncluded(groups).slice(0, 40), S = P.settings;
  if (!inc.length) { toast('Tick at least one item first'); return; }
  const provider = S.provider, model = resolveModel(S, provider, ''), system = 'You help phrase achievements for a performance review. For each numbered item write one plain sentence about its impact: what changed because of it. Use the user\'s own notes where given. Never invent facts, names or numbers. Reply with the same numbered list and nothing else.';
  const list = inc.map((it, i) => (i + 1) + '. ' + it.n.t + ' (' + it.kind.toLowerCase() + ', ' + it.date + ')' + ((B.imp[it.n.path] || '').trim() ? ' my note: ' + B.imp[it.n.path].trim() : '')).join('\n');
  try {
    if (S.aiConfirm && !(await confirmSend(system + '\n### Items\n' + list, provider, model))) return;
    if (!(await confirmHost(provider))) return;
    toast('Asking ' + PROVIDERS[provider].label + '…');
    const reply = await callModel({ provider, model, apiKey: P.getKey(provider), system, messages: [{ role: 'user', content: list }] });
    const before = JSON.stringify(B.imp); let n = 0;
    reply.split('\n').forEach((ln) => { const m = /^\s*(\d+)[.)]\s*(.+?)\s*$/.exec(ln); if (!m || !inc[+m[1] - 1]) return; B.imp[inc[+m[1] - 1].n.path] = m[2].replace(/^["“]|["”]$/g, '').slice(0, 300); n++; });
    P.saveUi(); redo();
    toast(n ? 'Phrased ' + n + ' impact line' + (n === 1 ? '' : 's') + '. Edit them as you like.' : 'The reply had no numbered lines. Nothing changed.', n ? () => { B.imp = JSON.parse(before); P.saveUi(); redo(); } : null);
  } catch (e) { toast(e.message || 'Could not reach the assistant', null); }
}
function bragSection(B, D2) {
  const U = P.ui.brag, per = BRAG_PERIODS.some((x) => x[0] === U.per) ? U.per : 'q', groups = bragItems(D2, per), total = groups.reduce((a, g) => a + g.items.length, 0);
  const body = h('div', { class: 'hub-brag' }), count = h('span', { class: 'hub-muted hub-small' });
  const redo = () => P.refresh(), incText = () => { const n = bragIncluded(groups).length; count.textContent = n + ' of ' + total + ' included'; };
  body.append(h('div', { class: 'hub-bragtop' }, seg(BRAG_PERIODS.map(([v, l]) => ({ v, l })), per, (v) => { U.per = v; P.saveUi(); redo(); }), count));
  body.querySelectorAll('.hub-seg button').forEach((b, i) => b.setAttribute('data-tip', ['From the first day of this quarter', 'The last 90 days', 'From 1 January'][i]));
  groups.forEach((g) => {
    body.append(h('div', { class: 'hub-bragg' }, h('h3', { text: g.name }), h('span', { class: 'n hub-muted', text: g.items.length })));
    g.items.forEach((it) => {
      const path = it.n.path, cb = h('input', { type: 'checkbox', class: 'hub-cb', checked: U.exc[path] ? null : true, 'aria-label': 'Include ' + it.n.t, 'data-tip': 'Include this in the brag sheet', onchange: (e) => { if (e.target.checked) delete U.exc[path]; else U.exc[path] = true; P.saveUi(); incText(); } });
      const inp = h('input', { class: 'hub-bragin', type: 'text', placeholder: 'Impact: what changed because of it?', 'aria-label': 'Impact of ' + it.n.t, 'data-tip': 'One line on what changed because of this. Kept in Chartroom, never written to your note.', value: U.imp[path] || '', oninput: (e) => { const v = e.target.value; if (v) U.imp[path] = v; else delete U.imp[path]; P.saveUi(); } });
      body.append(h('div', { class: 'hub-bragrow' }, cb, h('div', { class: 'tx' }, h('a', { class: 'hub-wl', text: it.n.t, 'data-tip': 'Open the note', onclick: () => openNote(it.n) }), h('div', { class: 'hub-muted hub-small', text: it.date + ' · ' + it.kind })), inp));
    });
  });
  if (!groups.length) body.append(h('div', { class: 'hub-empty', text: 'No finished work notes or meetings in this period yet. Mark a work note as finished, or pick a longer period.' }));
  incText();
  body.append(h('div', { class: 'hub-foot' }, h('span', { text: 'Saves a new note, never edits yours' }), h('span', { class: 'hub-chips' },
    P.settings.aiEverywhere !== false ? h('button', { class: 'hub-btn ai', 'data-tip': 'Sends the ticked titles and your own impact lines to your own assistant to phrase the impact. You see and edit the result. Asks first if you turned on Ask before sending.', onclick: () => bragPolish(groups, redo) }, ico('spark'), 'Phrase impact with AI') : null,
    h('button', { class: 'hub-btn pri', 'data-tip': 'Creates one new note called ' + bragTitle(per) + ' in your work folder with the ticked items and their impact lines. No existing note is changed.', onclick: () => saveBragNote(per, groups) }, ico('check'), 'Save as new note'))));
  return section({ hue: 'sage', icon: 'flag', title: 'Brag sheet', count: 'for reviews and promotions', body });
}
(function addBrag() {
  const i = WORK_REG.findIndex((r) => r.id === 'wins');
  WORK_REG.splice(i + 1, 0, { id: 'brag', label: 'Brag sheet', span: 'w12', tip: 'Everything you finished at work, grouped by project, with a line for the impact of each. Save it as a new note for a review or a promotion case. Wins stays as it is.', build: (B, D2) => bragSection(B, D2) });
})();
TIPS.push({ sel: '.hub-bragg h3', tip: 'A project, or your work type property, or the org' }, { sel: '.hub-bragtop .hub-seg', tip: 'How far back to look' });
