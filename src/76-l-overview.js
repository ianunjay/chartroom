/* ---------- LV: the Life Overview tab (prefix lv, CSS v8l-) ----------
   A bento of small live tiles, one per part of Life that is switched on. Each tile has ONE headline number or ring and a "next thing", opens its tab
   when pressed, and has a small + where adding by hand exists. Tiles can be hidden (Settings, Life, Overview tiles, or the Tiles button here).
   Read only: it reads what the other tabs read. Calories, sleep and water are not part of Life, so there is no tile for them. */
const LV_TILES = [
  ['habits', 'Habits', 'Rings and streaks', 'habits'],
  ['reminders', 'Reminders', 'What is due next', 'reminders'],
  ['lists', 'Lists', 'Open items', 'lists'],
  ['stash', 'Where things are', 'What you have saved', 'stash'],
  ['upkeep', 'Upkeep', 'Due and overdue', 'upkeep'],
  ['money', 'Money', 'Spent this month (when Money is on)', 'money'],
  ['gym', 'Gym', 'Last session and new bests', 'gym']
];
const lvHidden = () => (Array.isArray(lpCfg().ovHidden) ? lpCfg().ovHidden.map(lpS) : []);
const lvOn = (id) => lvHidden().indexOf(id) < 0 && lpShown(id);
async function lvToggle(id, on) { await lpSetCfg((c) => { const hid = (Array.isArray(c.ovHidden) ? c.ovHidden : []).filter((x) => x !== id); if (!on) hid.push(id); c.ovHidden = hid; }); }
function lvTilePop(btn) {
  pop(btn, (p, draw) => {
    p.append(h('div', { class: 'hub-pophd', text: 'Overview tiles' }), h('div', { class: 'hub-muted hub-small', text: 'Show or hide a tile. A part of Life that is switched off in Settings has no tile.' }));
    LV_TILES.forEach(([id, name, tip]) => {
      const avail = lpShown(id), on = lvOn(id);
      p.append(h('label', { class: 'hub-fld2 hub-a1-tog v8l-tog' }, h('input', { type: 'checkbox', checked: on ? true : null, disabled: avail ? null : true, 'aria-label': name, onchange: async (e) => { await lvToggle(id, e.target.checked); P.refresh(); } }), h('span', { text: name + (avail ? '' : ' (off in Settings)') }), h('span', { class: 'hub-muted hub-small', text: tip })));
    });
  });
}
function lpOverviewSettings(b, k) {
  const st = new k.Setting(b).setName('Overview tiles').setDesc('Which tiles the Overview tab shows. A part of Life you switched off above has no tile.'), row = h('div', { class: 'hub-chips hub-setchips' });
  LV_TILES.forEach(([id, name, tip]) => { const bt = h('button', { class: 'hub-tgl' + (lvOn(id) ? ' on' : ''), text: name, 'data-tip': tip, onclick: async () => { const now = !bt.classList.contains('on'); bt.classList.toggle('on', now); await lvToggle(id, now); P.refresh(); } }); row.append(bt); });
  st.controlEl.append(row);
}

/* ----- the numbers, one function per tile; each returns a plain spec or null ----- */
const lvWhen = (d, td) => { const n = dayDiff(d, td); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? daysWord(-n) + ' ago' : 'in ' + daysWord(n); };
async function lvHabits() {
  try { if (!A1.ready) await a1Reload(); } catch (e) { /* the habits note is not there yet */ }
  const hab = (A1.habits || []).filter((o) => !o.paused && o.kind !== 'upkeep'), td = todayKey();
  if (!hab.length) return { value: '0', unit: 'habits', sub: 'none yet', next: 'Add one with +' };
  const st = hab.map((o) => ({ o, s: a1Stats(o) })), done = st.filter((x) => x.s.today).length, best = st.reduce((m, x) => Math.max(m, x.s.streak || 0), 0), left = st.find((x) => !x.s.today);
  return { ring: done / hab.length, ringText: done + '/' + hab.length, value: done + ' of ' + hab.length, unit: 'done today', sub: best ? 'best streak ' + daysWord(best) : 'no streak yet', next: left ? left.o.name : 'All done for today', hue: done === hab.length ? 'sage' : 'butter' };
}
async function lvReminders() {
  const r = await lpRead('reminders'); if (r === null) return null;
  const td = todayKey(), all = (Array.isArray(r) ? r : []).map(lpReminder).filter(Boolean).filter((x) => !x.done), due = all.filter((x) => x.due && x.due <= td);
  const nxt = all.slice().sort((a, b) => ((a.due || '9999') + a.time < (b.due || '9999') + b.time ? -1 : 1))[0], over = all.filter((x) => x.due && x.due < td).length;
  return { value: String(due.length), unit: due.length === 1 ? 'due or overdue' : 'due or overdue', sub: over ? over + ' overdue' : all.length ? all.length + ' open' : 'all clear', next: nxt ? lpClip(nxt.text, 40) + (nxt.due ? ' · ' + lvWhen(nxt.due, td) + (nxt.time ? ' ' + nxt.time : '') : ' · no date') : 'Nothing waiting', hue: over ? 'rose' : 'sky' };
}
async function lvLists() {
  const r = await lpRead('lists'); if (r === null) return null;
  const arch = lmArchived(), ls = (Array.isArray(r) ? r : []).map((l) => (l && typeof l === 'object' ? { name: lpPlain(l.name || l.title), path: lpS(l.path), open: lpN(l.open) } : null)).filter((l) => l && l.name && arch.indexOf(lpNorm(l.name)) < 0);
  const total = ls.reduce((a, l) => a + l.open, 0), top = ls.slice().sort((a, b) => b.open - a.open)[0];
  return { value: String(total), unit: 'open items', sub: ls.length + (ls.length === 1 ? ' list' : ' lists'), next: top && top.open ? top.name + ' · ' + top.open + ' open' : ls.length ? 'Everything is ticked' : 'No lists yet', lists: ls, hue: 'sage' };
}
async function lvStash() {
  const es = await lpEntries('stash', lpAllFrom(), todayKey()); if (es === null) return null;
  const last = es.length ? es.slice().sort(lpCmp).reverse()[0] : null;
  return { value: String(es.length), unit: es.length === 1 ? 'thing saved' : 'things saved', sub: last ? 'last added ' + lvWhen(last.date, todayKey()) : 'nothing yet', next: last ? lpClip(last.label, 30) + (last.text ? ' · ' + lpClip(last.text, 30) : '') : 'Add one with +', hue: 'teal' };
}
function lvUpkeep() {
  const td = todayKey(), up = (A1.habits || []).filter((o) => !o.paused && o.kind === 'upkeep').map((o) => ({ o, s: p6State(o) })).filter((x) => x.s);
  if (!up.length) return { value: '0', unit: 'due soon', sub: 'no upkeep yet', next: 'Add one with +', hue: 'butter' };
  const dated = up.filter((x) => x.s.d !== null && !x.s.startsIn).sort((a, b) => a.s.d - b.s.d), soon = dated.filter((x) => x.s.d <= 7), over = dated.filter((x) => x.s.d < 0), nx = dated[0];
  return { value: String(soon.length), unit: 'due soon', sub: over.length ? over.length + ' overdue' : up.length + ' tracked', next: nx ? nx.o.name + ' · ' + (nx.s.d < 0 ? 'overdue ' + daysWord(-nx.s.d) : nx.s.d === 0 ? 'today' : 'in ' + daysWord(nx.s.d)) : 'Nothing dated yet', hue: over.length ? 'rose' : soon.length ? 'butter' : 'sage', td };
}
async function lvMoney() {
  const td = todayKey(), from = td.slice(0, 8) + '01', es = await lpEntries('money', from, td); if (es === null) return null;
  const sp = lpSum(es.filter((e) => !lpIsIncome(e)), 'amount'), last = es.length ? es[es.length - 1] : null;
  return { value: lpMoney(sp), unit: 'spent this month', sub: es.length + (es.length === 1 ? ' entry' : ' entries'), next: last ? lpClip(last.label, 28) + (last.fields.amount != null ? ' · ' + lpMoney(lpN(last.fields.amount)) : '') : 'Nothing logged this month', hue: 'rose' };
}
async function lvGym() {
  const td = todayKey();
  if (typeof gwOverview === 'function') { try { const g = await gwOverview(); if (g && typeof g === 'object') return { value: String(lpN(g.week)), unit: 'sessions this week', sub: lpN(g.prs) + ' new bests in 30 days', next: g.lastDate ? 'Last: ' + lpClip(lpS(g.lastName) || 'session', 26) + ' · ' + lvWhen(g.lastDate, td) : 'No sessions yet', hue: 'sage' }; } catch (e) { /* the workouts file is read below */ } }
  const all = await lpEntries('gym', lpAllFrom(), td); if (all === null) return null;
  const dates = Array.from(new Set(all.map((e) => e.date))).sort(), last = dates[dates.length - 1] || '', wk = dates.filter((d) => d >= addDays(td, -6)).length, from30 = addDays(td, -29), pb = new Map();
  all.slice().sort(lpCmp).forEach((e) => { const k = lpNorm(e.label), t = lpN(e.fields.top), a = pb.get(k) || { best: 0, prev: 0, date: '' }; if (t > a.best) { a.prev = a.best; a.best = t; a.date = e.date; } pb.set(k, a); });
  const prs = Array.from(pb.values()).filter((x) => x.best > 0 && x.prev > 0 && x.date >= from30).length, names = last ? Array.from(new Set(all.filter((e) => e.date === last).map((e) => e.label))).slice(0, 2).join(', ') : '';
  return { value: String(wk), unit: wk === 1 ? 'session this week' : 'sessions this week', sub: prs + (prs === 1 ? ' new best' : ' new bests') + ' in 30 days', next: last ? 'Last: ' + lpClip(names || 'session', 26) + ' · ' + lvWhen(last, td) : 'No sessions yet', hue: 'sage' };
}

/* ----- the small + on a tile: a tiny form in a popover, same writers as the tabs ----- */
function lvAddPop(btn, id, data) {
  pop(btn, (p) => {
    const mk = (ph, lab, o) => h('input', Object.assign({ type: 'text', class: 'hub-askin', placeholder: ph, 'aria-label': lab, maxlength: '200' }, o || {}));
    const wire = (inputs, go) => inputs.forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }));
    const finish = (ok) => { if (ok) closePop(); };
    if (id === 'reminders') {
      const t = mk('Remind me to…', 'Reminder text'), d = h('input', { type: 'date', class: 'hub-askin hub-datein', 'aria-label': 'Day', min: todayKey() }), tm = h('input', { type: 'time', class: 'hub-askin', 'aria-label': 'Time' });
      const go = async () => finish(await lmAddReminder({ text: t.value, date: d.value, time: tm.value })); wire([t], go);
      p.append(h('div', { class: 'hub-pophd', text: 'New reminder' }), t, h('div', { class: 'v8l-row' }, d, tm), h('button', { class: 'hub-btn pri', text: 'Add', onclick: go }));
    } else if (id === 'lists') {
      const ls = (data && data.lists) || [], sel = h('select', { class: 'hub-askin', 'aria-label': 'List' }, ls.map((l) => h('option', { value: l.name, text: l.name }))), it = mk('Add item…', 'Item');
      if (!ls.length) { /* no lists yet: make the first one right here */
        const nm = mk('List name (Groceries, Packing…)', 'List name', { maxlength: '80' }), first = mk('First item (optional)', 'First item');
        const mkgo = async () => { if (!lmClean(nm.value)) { toast('Give the list a name'); return; } closePop(); const r = await lmNewList(nm.value, first.value); if (r && r.name) { lpU().pick.list = lpNorm(r.name); P.saveUi(); } };
        wire([nm, first], mkgo); p.append(h('div', { class: 'hub-pophd', text: 'New list' }), h('div', { class: 'hub-muted hub-small', text: 'No lists yet. Name your first one.' }), nm, first, h('button', { class: 'hub-btn pri', text: 'Make the list', onclick: mkgo })); return;
      }
      const cur = lpU().pick.list, m = ls.find((l) => lpNorm(l.name) === cur); if (m) sel.value = m.name;
      const go = async () => { const l = ls.find((x) => x.name === sel.value); if (l) finish(await lmAddItem(l, it.value)); }; wire([it], go);
      p.append(h('div', { class: 'hub-pophd', text: 'Add to a list' }), sel, it, h('button', { class: 'hub-btn pri', text: 'Add', onclick: go }));
    } else if (id === 'stash') {
      const a = mk('What (passport)', 'What it is'), w = mk('Where (blue drawer)', 'Where it is'), go = async () => finish(await lmAddStash({ item: a.value, where: w.value })); wire([a, w], go);
      p.append(h('div', { class: 'hub-pophd', text: 'Remember where' }), a, w, h('button', { class: 'hub-btn pri', text: 'Add', onclick: go }));
    } else if (id === 'upkeep') {
      const a = mk('Haircut every 45 days', 'Upkeep task'), n = h('input', { type: 'number', min: '1', max: '3650', class: 'hub-askin', placeholder: 'Days (if not typed above)', 'aria-label': 'Every how many days' });
      const go = async () => { let nm = a.value, d = n.value; const q = lmParseUpkeep(nm); if (q && !d) { nm = q.name; d = String(q.days); } finish(await lmAddUpkeep(nm, d, '')); }; wire([a, n], go);
      p.append(h('div', { class: 'hub-pophd', text: 'New upkeep' }), a, n, h('button', { class: 'hub-btn pri', text: 'Add', onclick: go }));
    }
  });
}
function lvGo(tab) { P.ui.tabs.life = tab; P.saveUi(); P.refresh(); }
function lvTile(def, d, td) {
  const [id, name, , tab] = def, hue = d.hue || 'sage', icons = { habits: 'check', reminders: 'flag', lists: 'list', stash: 'compass', upkeep: 'refresh', money: 'board', gym: 'target' };
  const el = h('div', { class: 'hub-tile v8l-tile', 'data-hue': hue, 'data-id': id, role: 'button', tabindex: '0', 'aria-label': name + ': ' + d.value + ' ' + d.unit + '. Open ' + name, 'data-tip': 'Open ' + name, onclick: () => lvGo(tab), onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); lvGo(tab); } } });
  const head = h('div', { class: 'v8l-th' }, ico(icons[id] || 'spark'), h('span', { class: 'v8l-tl', text: name }), h('span', { class: 'sp' }));
  if (['habits', 'reminders', 'lists', 'stash', 'upkeep', 'gym'].indexOf(id) >= 0) head.append(h('button', { type: 'button', class: 'v8l-plus', 'aria-label': id === 'gym' ? 'Start or log a workout' : 'Add to ' + name, 'data-tip': id === 'habits' ? 'Add a habit' : id === 'gym' ? 'Start or log a workout' : 'Add to ' + name, onclick: (e) => { e.stopPropagation(); if (id === 'habits') new A1HabitModal(P.app, null).open(); else if (id === 'gym') { try { gU().tab = 'workout'; gSave(); } catch (err) { /* gym state */ } lvGo('gym'); } else lvAddPop(e.currentTarget, id, d); } }, ico('plus')));
  const mid = h('div', { class: 'v8l-tb' }, d.ring != null ? h('span', { class: 'v8l-ring' }, lpRing(d.ring, { size: 56, text: d.ringText, label: name + ' ' + d.ringText })) : null,
    h('span', { class: 'v8l-hl' }, h('b', { text: d.value }), h('span', { class: 'v8l-tu', text: d.unit }), d.sub ? h('span', { class: 'v8l-ts', text: d.sub }) : null));
  el.append(head, mid, h('div', { class: 'v8l-next' }, h('span', { class: 'v8l-nk', text: 'Next' }), h('span', { class: 'v8l-nt', 'data-tip': d.next || null, text: d.next || '' })));
  return el;
}

function lpOverviewTab() {
  const host = lpTabHost('overview');
  host.append(lpTop('overview', { log: false, extra: null }));
  const body = h('div', { class: 'v8l-ov' }); host.append(body);
  lpFill(body, async () => {
    const td = todayKey(), defs = LV_TILES.filter((t) => lvOn(t[0]));
    if (!defs.length) return [h('div', { class: 'hub-lp-state', 'data-kind': 'none' }, ico('sliders'), h('b', { text: 'All tiles are hidden' }), h('span', { class: 'hub-muted', text: 'Use Edit layout to bring some back.' }))];
    const run = { habits: lvHabits, reminders: lvReminders, lists: lvLists, stash: lvStash, upkeep: async () => lvUpkeep(), money: lvMoney, gym: lvGym };
    const res = await Promise.all(defs.map(async (t) => { try { return await run[t[0]](); } catch (e) { console.error(NAME() + ' overview tile ' + t[0], e); return null; } }));
    const tiles = defs.map((t, i) => (res[i] ? lvTile(t, res[i], td) : h('div', { class: 'hub-tile v8l-tile v8l-err', 'data-hue': 'stone' }, h('div', { class: 'v8l-th' }, h('span', { class: 'v8l-tl', text: t[1] })), h('span', { class: 'hub-muted hub-small', text: 'Could not read that just now' }))));
    return [h('div', { class: 'v8l-grid' }, tiles), h('div', { class: 'hub-muted hub-small v8l-foot', text: 'Tap a tile to open it. The + adds one by hand. You can also just tell the assistant.' })];
  });
  return host;
}
