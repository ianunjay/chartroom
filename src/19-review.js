/* ---------- review: look back over the week, and see which properties your notes are missing ----------
   Read-only. "Save summary" creates a NEW note; it never writes into an existing one. */
const since7 = () => { const d = new Date(); d.setDate(d.getDate() - 6); return key(d); };
function healthStats() {
  const ns = P.store.notes(), { inc } = incomingCounts(), t = todayKey();
  const clips = LENSES.reading ? ns.filter(LENSES.reading.f) : [];
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 100);
  const rows = [
    { k: 'cat', label: 'Has a category', hue: 'butter', miss: ns.filter((n) => !n.c.length), of: ns.length, tip: 'Categories drive colours, filters and the calendar.' },
    { k: 'topic', label: 'Has topics', hue: 'sage', miss: ns.filter((n) => !n.tp.length), of: ns.length, tip: 'Topics make search facets and "Related" useful.' },
    { k: 'linked', label: 'Something links to it', hue: 'sky', miss: ns.filter((n) => !inc[n.path]), of: ns.length, tip: 'Linked notes are the ones you can find again. See Weave. ' + LINK_RULE },
    { k: 'fresh', label: 'Touched in the last 90 days', hue: 'teal', miss: ns.filter((n) => dayDiff(t, n.md) > 90), of: ns.length, tip: 'Old is fine. This just shows how much of the vault is alive.' }
  ];
  if (clips.length) rows.push({ k: 'clip', label: 'Clippings with a status', hue: 'rose', miss: clips.filter((n) => !n.s), of: clips.length, tip: 'A clipping without a status never comes back.' });
  rows.forEach((r) => { r.pct = pct(r.of - r.miss.length, r.of); r.miss.sort((a, b) => (a.md < b.md ? 1 : -1)); });
  return rows;
}
/* A hint, not a change: which existing category a note probably belongs to, from its folder or tags. */
function hintCategory(n) {
  const cats = {}; P.store.notes().forEach((x) => x.c.forEach((c) => { cats[c.toLowerCase()] = c; }));
  return cats[(n.f || '').toLowerCase()] || (n.tg.map((t) => cats[t.toLowerCase()]).filter(Boolean)[0]) || '';
}
function weeklySummaryMd() {
  const s = since7(), ns = P.store.notes(), L = P.ui.donelog.filter((x) => x.d >= s), link = (n) => '- [[' + n.t + ']]' + (n.pc ? ' (' + n.pc + ')' : '');
  const fin = ns.filter((n) => isDoneStatus(n.s) && n.md >= s), made = ns.filter((n) => n.cr >= s), worked = ns.filter((n) => n.md >= s && n.cr < s).sort((a, b) => (a.md < b.md ? 1 : -1)).slice(0, 12);
  const sec = (title, items) => '**' + title + '**\n' + (items.length ? items.join('\n') : '- nothing') + '\n';
  return '# Week summary · ' + todayKey() + '\n\nWritten by Chartroom from your vault. It changes nothing in your other notes.\n\n' + sec('Tasks finished (' + L.length + ')', L.map((x) => '- ' + x.t)) + '\n' + sec('Notes finished', fin.map(link)) + '\n' + sec('Notes created (' + made.length + ')', made.map(link)) + '\n' + sec('Notes worked on', worked.map(link)) + '\n**Still open**\n- Inbox: ' + inboxCount() + '\n- In the queue: ' + P.store.tasks.filter((t) => !t.done).length + '\n- Unchecked boxes in notes: ' + scanVaultTasks().filter((t) => t.state === 'open' && !isHidden(t)).length + '\n';
}
const saveWeeklySummary = () => guarded('weeksummary', saveWeeklySummary0);
async function saveWeeklySummary0() {
  const name = 'Week summary ' + todayKey(), path = normalizePath(name + '.md'), ex = P.app.vault.getAbstractFileByPath(path);
  if (ex) { toast('Today\'s summary already exists. Opened it. Chartroom does not overwrite notes.'); await P.app.workspace.getLeaf(false).openFile(ex); return; }
  const f = await P.app.vault.create(path, '---\ntags:\n  - weekly-summary\ncreated: ' + isoNow() + '\n---\n' + weeklySummaryMd());
  P.store.invalidate(); P.learn('review'); if (typeof b1Made === 'function') b1Made(f, { via: 'Week summary' }); P.refresh();
  await P.app.workspace.getLeaf(false).openFile(f);
}
function pageReviewWeek(B) {
  const p = h('div', { class: 'hub-page' }), U = P.ui.rv || (P.ui.rv = { open: {} }), s = since7(), ns = P.store.notes();
  const wins = P.ui.donelog.filter((x) => x.d >= s).slice().reverse(), fin = ns.filter((n) => isDoneStatus(n.s) && n.md >= s), made = ns.filter((n) => n.cr >= s).sort((a, b) => (a.cr < b.cr ? 1 : -1)), worked = ns.filter((n) => n.md >= s && n.cr < s).sort((a, b) => (a.md < b.md ? 1 : -1));
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'The last seven days, from your own notes · read-only' }), h('h1', { class: 'hub-title', text: 'Review' })),
    h('div', { class: 'hub-actions' }, aiButton('reflect'), h('button', { class: 'hub-btn', onclick: () => P.store.openWeekly() }, ico('calcheck'), 'Open the weekly review note'),
      h('button', { class: 'hub-btn', onclick: async () => { try { await navigator.clipboard.writeText(weeklySummaryMd()); toast('Summary copied'); } catch (e) { toast('Could not copy here'); } } }, 'Copy summary'),
      h('button', { class: 'hub-btn pri', 'data-tour': 'savesummary', onclick: () => saveWeeklySummary() }, ico('plus'), 'Save summary as a new note'))));
  /* every row is built; rows past the eighth open in place with "Show all N" (i6More) */
  const list = (arr, empty, right, key) => { const u = h('ul', { class: 'hub-rows' }); i6More(u, arr.map((n) => h('li', null, h('span', { class: 'tx' }, cell(n, 't')), n.pc ? chip(n.pc, hueCat(n.pc)) : null, right ? h('span', { class: 'rt', text: right(n) }) : null)), 8, 'rv:' + (key || empty), 'notes'); if (!arr.length) u.append(h('li', null, h('span', { class: 'hub-muted', text: empty }))); return u; };
  const g = h('div', { class: 'hub-grid' });
  const winRows = h('ul', { class: 'hub-rows' }); i6More(winRows, wins.map((x) => h('li', null, ico('check'), h('span', { class: 'tx wrap', text: x.t }), h('span', { class: 'rt', text: rel(x.d) }))), 10, 'rv:wins', 'finished tasks'); if (!wins.length) winRows.append(h('li', null, h('span', { class: 'hub-muted', text: 'Nothing ticked in the queue yet this week. Finished tasks from Up next and focus sessions land here.' })));
  g.append(h('div', { class: 'w6' }, section({ hue: 'sage', icon: 'check', title: 'Tasks finished', count: wins.length, body: winRows })));
  g.append(h('div', { class: 'w6' }, section({ hue: 'teal', icon: 'flag', title: 'Notes finished', count: fin.length, body: list(fin, 'No note reached a finished status this week.', (n) => n.s) })));
  g.append(h('div', { class: 'w6' }, section({ hue: 'butter', icon: 'pen', title: 'Created this week', count: made.length, body: list(made, 'Nothing new.', (n) => rel(n.cr)) })));
  g.append(h('div', { class: 'w6' }, section({ hue: 'sky', icon: 'layers', title: 'Worked on', count: worked.length, body: list(worked, 'Nothing else changed.', (n) => rel(n.md)) })));
  const open = scanVaultTasks().filter((t) => t.state === 'open' && !isHidden(t)).length, sug = (P.weaveCache || { list: weaveSuggestions(false) }).list.length, loops = h('ul', { class: 'hub-rows' });
  /* each Open lands on the exact tab or Tasks view the row names, and remembers Review so the page shows "Back to Review" */
  const from = { page: 'review', label: 'Review', tab: 'week' };
  [['Inbox', inboxCount(), 'capture', { tab: 'capture', stage: 'sort' }, 'Open Capture on its Needs sorting box, where the inbox is sorted'], ['Queue tasks', P.store.tasks.filter((t) => !t.done).length, 'tasks', { tkView: 'queue' }, 'Open the Tasks page on its Queue view'], ['Unchecked boxes in notes', open, 'tasks', { tkView: 'open' }, 'Open the Tasks page on its Open view'], ['Unlinked mentions', sug, 'weave', {}, 'Open Weave, on the Links tab']].forEach(([l, n, pg, o, tip]) => loops.append(h('li', null, h('span', { class: 'tx', text: l }), h('b', { text: n }), h('a', { class: 'hub-link hub-small', text: 'Open', 'data-tip': tip, onclick: () => i6Go(B, pg, Object.assign({ from }, o)) }))));
  g.append(h('div', { class: 'w6' }, section({ hue: 'rose', icon: 'inbox', title: 'Open loops', body: loops })));
  g.append(h('div', { class: 'w12' }, thisDaySection(B)));
  const hs = healthStats().slice(0, 4), teaser = h('div', { class: 'hub-hbars teaser' });
  hs.forEach((r) => { const row = h('div', { class: 'r', 'data-hue': r.hue }, h('span', { class: 'l', text: r.label }), h('span', { class: 'bar' }, h('i')), h('span', { class: 'v', text: r.pct + '%' })); row.querySelector('i').setCssProps({ '--v': r.pct + '%' }); teaser.append(row); });
  g.append(h('div', { class: 'w12' }, section({ hue: 'stone', icon: 'sliders', title: 'Vault health', count: 'the full report is on the Stats page', body: [teaser, h('div', { class: 'hub-foot' }, h('span', { text: 'Chartroom only shows this. You fill the gaps.' }), h('a', { class: 'hub-link', text: 'Open Stats', 'data-tip': 'The full vault health report, on the Stats tab', onclick: () => i6Go(B, 'stats', { from: { page: 'review', label: 'Review', tab: 'week' } }) }))] })));
  if (vagueTitles().length) g.append(h('div', { class: 'w12' }, titlesWidget(B)));
  p.append(g);
  return p;
}
