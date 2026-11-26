/* ---------- work: one folder of notes, treated as an area of your life ----------
   Sections are shown, hidden and reordered with Customize. Everything is read from your notes; nothing here edits them. */
const isoWeekStart = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return key(d); };
function workData() {
  const S = P.settings, q = (P.ui.wk.q || '').toLowerCase(), all = P.store.notes().filter((n) => inFolder(n, S.workFolder));
  let re; try { re = new RegExp(S.meetingPattern || 'meeting|1-1|1:1', 'i'); } catch (e) { re = /meeting|1-1|1:1/i; }
  const W = all.filter((n) => !q || n.t.toLowerCase().indexOf(q) >= 0 || n.wt.concat(n.pe).some((x) => x.toLowerCase().indexOf(q) >= 0));
  const meet = W.filter((n) => re.test(n.t) || n.pc === 'Meetings' || n.ty.indexOf('Meetings') >= 0).sort((a, b) => (a.cr < b.cr ? 1 : -1));
  const boxes = scanVaultTasks().filter((t) => t.state === 'open' && !isHidden(t) && inFolder(t.n, S.workFolder));
  return { all, W, meet, boxes, wk: isoWeekStart() };
}
/* Opens Tasks showing every open box in the work folder, grouped by note, with nothing else filtered out. */
function goWorkTasks(B) {
  const U = P.ui.tk, root = (P.settings.workFolder || '').replace(/\/$/, '');
  U.view = 'open'; U.q = ''; U.filters = [{ f: 'folder', v: [root] }]; U.group = 'note'; U.sortField = 'order'; U.sortDir = 1;
  P.saveUi(); B.go('tasks');
}
/* A new weekly note in the work folder: the properties of your work template, an empty "This week" list, and the boxes
   still open in your last weekly note, copied as plain lines. The last note is only read, never changed. */
const WEEKLY_WORK_RX = /weekly to ?do|weekly work|weekly prep/i;
async function newWeeklyWork() {
  return guarded('weeklywork', async () => {
    const S = P.settings, dir = (S.workFolder || '').replace(/\/$/, ''), d = new Date(), today = todayKey();
    const title = pad(d.getDate()) + ' ' + d.toLocaleDateString(undefined, { month: 'short' }) + ' ' + d.getFullYear() + ' - Weekly To Do List';
    const path = normalizePath((dir ? dir + '/' : '') + title + '.md'), have = P.app.vault.getAbstractFileByPath(path);
    if (have) { toast('This week\'s note already exists. Opening it.'); await P.app.workspace.getLeaf(false).openFile(have); return have; }
    const tplF = (S.workTemplate && P.app.vault.getAbstractFileByPath(normalizePath(S.workTemplate))) || P.app.vault.getMarkdownFiles().find((f) => /template/i.test(f.path) && /work/i.test(f.basename) && !WEEKLY_WORK_RX.test(f.basename)) || null;
    const wcat = categoryGuess('Work'); /* only if your vault still has a Work category; the tag stays so rules that move work notes keep working */
    let fm = '---\n' + (wcat ? 'categories:\n  - "[[' + wcat + ']]"\n' : '') + 'tags:\n  - work\n---\n';
    if (tplF) { const t = await P.app.vault.read(tplF), m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(t); if (m) fm = m[0].replace(/\r\n/g, '\n'); }
    fm = fm.replace(/^date:[ \t]*$/m, 'date: ' + today);
    if (!/^created:/m.test(fm)) fm = fm.replace(/\n---\n?$/, '\ncreated: ' + new Date().toISOString() + '\n---\n');
    if (/^tags:/m.test(fm) && !/weeklytodo/.test(fm)) fm = fm.replace(/^tags:[ \t]*\n/m, 'tags:\n  - weeklytodo\n');
    const prev = P.store.notes().filter((n) => inFolder(n, S.workFolder) && WEEKLY_WORK_RX.test(n.t)).sort((a, b) => (a.cr < b.cr ? 1 : -1))[0];
    let carried = [];
    if (prev) { const txt = await P.app.vault.cachedRead(prev.file); const seen = new Set(); txt.split(/\r?\n/).forEach((ln) => { const mm = /^\s*- \[ \]\s+(\S.*)$/.exec(ln); if (mm && !seen.has(mm[1]) && carried.length < 25) { seen.add(mm[1]); carried.push('- [ ] ' + mm[1]); } }); }
    const body = '#### This week\n- [ ] \n\n' + (carried.length ? '#### Carried over from ' + prev.t + '\n' + carried.join('\n') + '\n' : '#### Carried over\n- [ ] \n');
    if (dir && !P.app.vault.getAbstractFileByPath(dir)) { try { await P.app.vault.createFolder(dir); } catch (e) { /* exists */ } }
    const f = await P.app.vault.create(path, fm + body); P.mine.add(f.path); P.store.invalidate(); if (typeof b1Made === 'function') b1Made(f, { via: 'Work' }); const undoLog = logCapture({ kind: 'note', text: title, path: f.path, category: wcat || 'Work' });
    P.refresh(); await P.app.workspace.getLeaf(false).openFile(f);
    toast('Created "' + title + '"' + (carried.length ? ' with ' + carried.length + ' open box' + (carried.length === 1 ? '' : 'es') + ' from the last one' : '') + (tplF ? ', using ' + tplF.basename : ''), async () => { await P.app.vault.trash(f, true); P.store.invalidate(); undoLog(); P.refresh(); }, { label: 'Open', run: () => openFilePath(f.path, null) });
    return f;
  });
}
function wkList(arr, right, empty, limit) {
  const u = h('ul', { class: 'hub-rows' });
  arr.slice(0, limit || 6).forEach((n) => u.append(h('li', null, h('span', { class: 'tx' }, cell(n, 't')), right(n))));
  if (!arr.length) u.append(h('li', null, h('span', { class: 'hub-muted', text: empty || 'Nothing here yet.' })));
  return u;
}
function filterLens(B, f) { const st = lensState('work'); st.f = f; P.ui.lensKey = 'work'; P.saveUi(); B.go('lenses'); }
const WORK_REG = [
  { id: 'glance', label: 'At a glance', span: 'w12', tip: 'Four numbers for the week', build: (B, D2) => {
    const fin = D2.W.filter((n) => isDoneStatus(n.s) && dayDiff(todayKey(), n.md) <= 30).length, tile = (n, l, hue, tip, go) => h('div', { class: 'hub-tile', 'data-hue': hue, 'data-tip': tip, role: 'button', tabindex: '0', onclick: go }, h('b', { text: n }), h('span', { text: l }));
    return h('div', { class: 'hub-tiles' }, tile(D2.W.filter((n) => n.md >= D2.wk).length, 'notes touched this week', 'teal', 'Work notes you changed since Monday', () => filterLens(B, {})),
      tile(D2.meet.filter((n) => n.cr >= D2.wk).length, 'meetings this week', 'sky', 'Meeting and 1:1 notes created since Monday', () => {}),
      tile(D2.boxes.length, 'open boxes in work notes', 'sage', 'Unchecked boxes inside notes in your work folder', () => { goWorkTasks(B); }),
      tile(fin, 'finished in 30 days', 'butter', 'Work notes that reached a finished status and changed in the last 30 days', () => {}));
  } },
  { id: 'week', label: 'This week', span: 'w12', off: true, tip: 'Which days you touched work notes', build: (B, D2) => {
    const days = []; for (let i = 0; i < 7; i++) { const d = new Date(D2.wk + 'T00:00:00'); d.setDate(d.getDate() + i); days.push(key(d)); }
    return section({ hue: 'teal', icon: 'calendar', title: 'This week', body: h('div', { class: 'hub-wkstrip' }, days.map((k, i) => { const ns = D2.W.filter((n) => n.md === k || n.cr === k).filter((n, j, a) => a.indexOf(n) === j);
      return h('div', { class: 'd' + (k === todayKey() ? ' today' : '') + (!ns.length ? ' empty' : ''), 'data-hue': 'teal' }, h('b', { text: DOW[i] + ' ' + new Date(k + 'T00:00:00').getDate() }), h('span', { class: 'hub-muted hub-small', text: ns.length ? ns.length + ' note' + (ns.length === 1 ? '' : 's') : '·' }), ns.slice(0, 3).map((n) => h('a', { class: 'hub-wl hub-small ell', text: n.t, onclick: () => openNote(n) }))); })) });
  } },
  { id: 'tasks', label: 'Open work tasks', span: 'w6', tip: 'Unchecked boxes inside your work notes', build: (B, D2) => {
    const by = {}; D2.boxes.forEach((t) => { (by[t.n.path] = by[t.n.path] || { n: t.n, items: [] }).items.push(t); });
    const allGroups = Object.values(by).sort((a, b) => (a.n.md < b.n.md ? 1 : -1)), groups = allGroups.slice(0, 6), body = h('div');
    groups.forEach((g) => { body.append(h('div', { class: 'hub-sub3', text: g.n.t + ' · ' + g.items.length + ' open · ' + rel(g.n.md) }), h('ul', { class: 'hub-rows' }, g.items.slice(0, 5).map((t) => h('li', null, h('span', { class: 'tx' }, h('span', { text: t.text })), h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'To queue', onclick: async () => { const undo = await pullVaultTask(t); toast('Copied to the queue', async () => { await undo(); P.refresh(); }); P.refresh(); } })))))); });
    if (!groups.length) body.append(h('div', { class: 'hub-muted', text: 'No open boxes in your work notes.' }));
    return section({ hue: 'sage', icon: 'check', title: 'Open work tasks', count: D2.boxes.length, body: [body, h('div', { class: 'hub-foot' }, h('button', { class: 'hub-btn pri', text: 'See all ' + D2.boxes.length + ' in Tasks', 'data-tip': 'Opens Tasks with every open work task, grouped by note. Filter, sort and group from there', onclick: () => goWorkTasks(B) }), h('span', { class: 'hub-muted hub-small', text: 'Showing ' + groups.length + ' of ' + allGroups.length + ' notes' }), aiButton('lists', groups[0] ? groups[0].n : null, 'Which are live?'))] });
  } },
  { id: 'meetings', label: 'Meetings and 1:1s', span: 'w6', tip: 'Notes that match your meeting pattern, newest first', build: (B, D2) => {
    const wk = D2.meet.filter((n) => n.cr >= D2.wk), rest = D2.meet.filter((n) => n.cr < D2.wk), body = h('div');
    const grp = (name, arr) => { if (!arr.length) return; body.append(h('div', { class: 'hub-sub3', text: name }), h('ul', { class: 'hub-rows' }, arr.slice(0, 4).map((n) => h('li', null, h('span', { class: 'tx' }, cell(n, 't')), n.pe.slice(0, 2).map((x) => chip(x, 'sky')), h('span', { class: 'rt', text: n.cr.slice(5) }))))); };
    grp('This week', wk); grp('Earlier', rest);
    if (!D2.meet.length) body.append(h('div', { class: 'hub-muted', text: 'No meeting notes match "' + (P.settings.meetingPattern || 'meeting|1-1|1:1') + '".' }));
    return section({ hue: 'sky', icon: 'users', title: 'Meetings and 1:1s', count: D2.meet.length, body: [body, h('div', { class: 'hub-foot' }, h('button', { class: 'hub-btn', onclick: () => newNoteFlow({ label: 'Meeting', category: 'Meetings', status: '' }) }, ico('plus'), 'New meeting note'), aiButton('prep'))] });
  } },
  { id: 'people', label: 'People', span: 'w6', tip: 'Who appears in your work notes, and how long since you last wrote about them', build: (B, D2) => {
    const m = {}; D2.all.forEach((n) => n.pe.forEach((p) => { const x = m[p] || (m[p] = { p, n: 0, last: '' }); x.n++; if (n.md > x.last) x.last = n.md; }));
    const arr = Object.values(m).sort((a, b) => b.n - a.n).slice(0, 7);
    return section({ hue: 'rose', icon: 'users', title: 'People', count: Object.keys(m).length, body: arr.length ? h('ul', { class: 'hub-rows' }, arr.map((x) => h('li', null, h('a', { class: 'hub-wl tx', text: x.p, onclick: () => filterLens(B, { pe: [x.p] }) }), h('span', { class: 'hub-muted hub-small', text: x.n + ' note' + (x.n === 1 ? '' : 's') }), dayDiff(todayKey(), x.last) > 21 ? chip('quiet ' + Math.round(dayDiff(todayKey(), x.last) / 7) + ' weeks', 'butter') : h('span', { class: 'rt', text: rel(x.last) })))) : h('div', { class: 'hub-muted', text: 'Add a people property to your work notes and they appear here.' }) });
  } },
  { id: 'types', label: 'Work types', span: 'w6', tip: 'Your work type property, as cards with the share of notes and the last activity', build: (B, D2) => {
    if (!(P.settings.workTypeProp || '').trim()) return null;
    const m = {}; D2.all.forEach((n) => n.wt.forEach((v) => { const x = m[v] || (m[v] = { v, n: 0, last: '' }); x.n++; if (n.md > x.last) x.last = n.md; }));
    const arr = Object.values(m).sort((a, b) => b.n - a.n).slice(0, 8), max = Math.max(1, ...arr.map((x) => x.n));
    return section({ hue: 'butter', icon: 'layers', title: P.settings.workTypeProp, count: arr.length, body: h('div', { class: 'hub-hbars' }, arr.map((x) => { const row = h('div', { class: 'r', 'data-hue': hashHue(x.v), role: 'button', tabindex: '0', onclick: () => filterLens(B, { wt: [x.v] }) }, h('span', { class: 'l', text: x.v }), h('span', { class: 'bar' }, h('i')), h('span', { class: 'v', text: x.n })); row.querySelector('i').setCssProps({ '--v': Math.round((x.n / max) * 100) + '%' }); return row; })) });
  } },
  { id: 'wins', label: 'Wins', span: 'w6', tip: 'Work you finished lately, ready to paste into a brag sheet', build: (B, D2) => {
    const fin = D2.W.filter((n) => isDoneStatus(n.s) && dayDiff(todayKey(), n.md) <= 30).sort((a, b) => (a.md < b.md ? 1 : -1));
    return section({ hue: 'sage', icon: 'flag', title: 'Wins', count: fin.length + ' in 30 days', body: [wkList(fin, (n) => h('span', { class: 'rt', text: rel(n.md) }), 'Nothing marked finished in the last 30 days.', 6),
      h('div', { class: 'hub-foot' }, h('span', { text: 'Finished work notes' }), h('button', { class: 'hub-btn', onclick: async () => { try { await navigator.clipboard.writeText(fin.map((n) => '- [[' + n.t + ']] (' + n.md + ')').join('\n') || '- nothing yet'); toast('Copied ' + fin.length + ' wins'); } catch (e) { toast('Could not copy here'); } } }, 'Copy as list'))] });
  } },
  { id: 'recent', label: 'Recently touched', span: 'w6', tip: 'Work notes you changed most recently', build: (B, D2) => section({ hue: 'teal', icon: 'briefcase', title: 'Recently touched', body: wkList(D2.W.slice().sort((a, b) => (a.md < b.md ? 1 : -1)), (n) => h('span', { class: 'hub-rt' }, n.wt[0] ? chip(n.wt[0], 'teal') : null, ' ' + rel(n.md)), '', 8) }) },
  { id: 'weekly', label: 'Weekly lists', span: 'w6', tip: 'Notes with your weekly list tag', build: (B, D2) => {
    const tag = (P.settings.weeklyTag || '').trim(); if (!tag) return null;
    const wk = P.store.notes().filter((n) => n.tg.indexOf(tag) >= 0).sort((a, b) => (a.cr < b.cr ? 1 : -1));
    return section({ hue: 'butter', icon: 'calcheck', title: 'Weekly lists', count: wk.length, body: wkList(wk, (n) => h('span', { class: 'hub-rt', text: n.cr }), '', 6) });
  } }
];
function pageWork(B) {
  const p = h('div', { class: 'hub-page hub-wr-page' }), S = P.settings, D2 = workData();
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: S.workFolder + ' · ' + D2.all.length + ' notes' }), h('h1', { class: 'hub-title', text: 'Work' })),
    h('div', { class: 'hub-actions' }, h('button', { class: 'hub-btn pri', 'data-tip': 'Creates a note in your work folder from your work template, with the boxes still open in your last weekly note copied across. The last note is not changed', onclick: () => newWeeklyWork() }, ico('plus'), 'New weekly work note'), h('label', { class: 'hub-search' }, ico('search'), h('input', { placeholder: 'Filter work notes', value: P.ui.wk.q || '', 'aria-label': 'Filter work notes', onchange: (e) => { P.ui.wk.q = e.target.value; P.saveUi(); P.refresh(); } })), v8pBtn('work'))));
  p.append(renderSections('work', WORK_REG, B, D2, 'grid'));
  return p;
}
