/* ---------- LP: the Life page itself, its place in the side nav, and its settings (prefix lp) ----------
   Life replaces the Routines page. The page ids `routines` and `habits` stay as aliases (see PAGE_ALIAS in 27-nav.js), so page notes that say
   `page: habits` and every B.go('habits') land on the Habits tab. */
function pageLife(B) {
  const T = LP_SECTIONS.filter((s) => lpShown(s[0])).map((s) => [s[0], s[1], s[2]]);
  const fns = {
    overview: (B) => lpOverviewTab(B), today: lpTodayTab, habits: lpHabitsTab, upkeep: lpUpkeepTab, money: () => lpMoneyTab(), gym: () => lpGymTab(), body: () => lpBodyTab(),
    reminders: lpRemindersTab, lists: lpListsTab, stash: lpStashTab
  };
  /* Money, Gym and Weight are experimental in this release: a short note above the tab says so. */
  const EXP = { money: 'Money', gym: 'Gym', body: 'Weight' };
  Object.keys(EXP).forEach((k) => { const f = fns[k]; fns[k] = (...a) => h('div', { class: 'hub-lp-expwrap' }, h('div', { class: 'hub-lp-exp', role: 'note' }, h('span', { class: 'hub-lp-exptag', text: 'Experimental' }), h('span', { text: EXP[k] + ' is new and still being tested. It reads only the lines you log, and it can change in later versions.' })), f(...a)); });
  const pg = tabPage(B, 'life', T, fns, 'overview'); lpRestoreSpot(); return pg;
}
(function lpRegisterPage() {
  const def = ['life', 'Life', 'repeat', 'sage', 'Life'], at = PAGE_DEFS.findIndex((x) => x[0] === 'habits');
  if (at >= 0) PAGE_DEFS.splice(at, 1, def); else if (!PAGE_DEFS.some((x) => x[0] === 'life')) PAGE_DEFS.push(def);
  PAGE_FN.life = pageLife;
})();

/* ----- settings, under a "Life" group in Customize. h = the settings helpers from 08-settings.js ----- */
function lpSettings(b, k) {
  const { Setting, toggle } = k, C = () => lpCfg(), num = (g, v) => { const n = Math.round(Number(v)); return isFinite(n) && n >= 0 && n <= 1e7 ? n : null; };
  b.append(h('p', { class: 'setting-item-description', text: 'The Life page shows what you log in the assistant. The weekly budget only changes the lines and rings on the charts; they never change a note. Whether the assistant writes at once or asks first is chosen in the assistant itself.' }));
  new Setting(b).setName('Currency').setDesc('The symbol shown before money amounts, for example $, £, € or ₹. Left empty, it follows your device region.').addText((t) => t.setPlaceholder(lpLocalCurrency()).setValue(lpCur()).onChange(async (v) => { await lpSetCfg((c) => { c.currency = String(v).trim().slice(0, 4) || LP_DEFAULTS.currency; }); }));
  new Setting(b).setName('Budget per week').setDesc('What you plan to spend in a week. Shows as a ring and a dashed line on the Money tab. 0 hides it.').addText((t) => t.setPlaceholder('0').setValue(lpBudget() ? String(lpBudget()) : '').onChange(async (v) => { const n = num('budget', v); if (n === null && String(v).trim() !== '') return; await lpSetCfg((c) => { c.budgetWeek = n || 0; }); }));
  new Setting(b).setName('Budget per month').setDesc('What you plan to spend in a month. Shows a Left this month tile on the Money tab and answers "how much budget is left". 0 removes it.').addText((t) => t.setPlaceholder('0').setValue(lpS(lpCfg().budgetMonthShown || '')).onChange(async (v) => { const n = num('budget', v); if (n === null && String(v).trim() !== '') return; await lpSetCfg((c) => { c.budgetMonthShown = n || 0; }); try { const L = lpLife(); if (L && typeof L.setGoal === 'function') await L.setGoal('budget', n || null); } catch (e) { /* kept in the field */ } }));
  const st = new Setting(b).setName('Sections shown').setDesc('Turn off the parts of Life you do not use. They stay in your notes. Turning off Money, Gym, Weight, Reminders, Lists or Where things are also stops the assistant writing to them. Money starts off. Calories, sleep and water are not tracked in Life.'), row = h('div', { class: 'hub-chips hub-setchips' });
  LP_SECTIONS.filter((s) => s[0] !== 'today' && s[0] !== 'overview').forEach((s) => { const on = lpShown(s[0]), bt = h('button', { class: 'hub-tgl' + (on ? ' on' : ''), text: s[1], 'data-tip': s[2], onclick: async () => { const now = !bt.classList.contains('on'); bt.classList.toggle('on', now); await lpSetCfg((c) => { const hid = (Array.isArray(c.hidden) ? c.hidden : []).filter((x) => x !== s[0]); if (!now) hid.push(s[0]); c.hidden = hid; }); P.refresh(); } }); row.append(bt); });
  st.controlEl.append(row);
  if (typeof lpOverviewSettings === 'function') lpOverviewSettings(b, { Setting });
}
