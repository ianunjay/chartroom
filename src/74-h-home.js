/* ---------- Home (rhythm strip, quote of the day, edit layout helpers) ----------
   "Your rhythm" replaces the Today card: the three Write / Read / Finish rings and a streak chip. "Quote of the day" shows one real quote,
   a [!quote] callout or a note of type Quote (never a plain > blockquote), chosen by the date. Topics are read from the note on every refresh
   and edited back into the note through the existing quote editor (56-d1-quotes.js). Nothing here stores anything but small view choices. */
const V8H = { };
function v8hData() {
  const U = P.ui, d = U.v8h = Object.assign({ qMode: 'day', qMore: { k: '', n: 0 } }, U.v8h);
  if (d.qMode !== 'week') d.qMode = 'day';
  if (!d.qMore || typeof d.qMore !== 'object') d.qMore = { k: '', n: 0 };
  return d;
}

/* ----- the streak ----- */
/* A day counts when you wrote at least a word (hist[day].w) or finished a task (a donelog entry for that day). Today never breaks the
   streak before the day is over: if today has nothing yet, counting starts from yesterday. Pure: no reads from the plugin. */
function v8hDayActive(hist, donelog, d) {
  const x = (hist || {})[d]; if (x && x.w > 0) return true;
  return (donelog || []).some((e) => e && e.d === d);
}
function v8hStreak(hist, donelog, today) {
  let d = today, n = 0;
  const todayOn = v8hDayActive(hist, donelog, d);
  if (!todayOn) d = addDays(d, -1);
  while (n < 1000 && v8hDayActive(hist, donelog, d)) { n++; d = addDays(d, -1); }
  return { n, today: todayOn };
}
const V8H_STREAK_TIP = 'Days in a row on which you wrote at least a word in a note or finished a task. Today counts once you have done one, and does not break the streak before the day is over.';

/* ----- Your rhythm ----- */
function v8hRhythmSection(B) {
  if (P.settings.habits === false) return section({ hue: 'butter', icon: 'calcheck', title: 'Your rhythm', body: h('div', { class: 'hub-muted hub-small', text: 'Habit tracking is off, so there is nothing to count. Turn it on in Settings, under Habits and focus.' }) });
  const items = rhythmItems(), st = v8hStreak(HABIT().hist, P.ui.donelog, todayKey());
  const wrap = h('div', { class: 'v8h-rhy', 'data-tour': 'rhythm' });
  items.forEach((it) => wrap.append(h('div', { class: 'hub-rg v8h-rg' + (it.pct >= 1 ? ' met' : ''), 'data-tip': it.tip + ' Click for goals and stats.', role: 'button', tabindex: '0', onclick: () => B.go('stats'), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); B.go('stats'); } } },
    ringWithIcon(it, 44), h('div', { class: 'tx' }, h('div', { class: 'hub-small hub-muted', text: it.label }), h('div', { class: 'n' }, h('b', { text: it.val }), ' / ' + it.goal + ' ' + it.unit)))));
  wrap.append(h('span', { class: 'v8h-sp' }), h('span', { class: 'hub-chip v8h-streak' + (st.n ? ' on' : ''), 'data-hue': st.n ? 'butter' : 'stone', 'data-tip': V8H_STREAK_TIP, tabindex: '0', text: st.n ? st.n + '-day streak' : 'No streak yet' }));
  return section({ hue: 'butter', icon: 'calcheck', title: 'Your rhythm', count: 'today', tour: 'rhythm-sec', body: wrap, ctl: h('a', { class: 'hub-link hub-small', text: 'Goals and stats', onclick: () => B.go('stats') }) });
}

/* ----- the Needs you today pill: show the section that lists them ----- */
function v8hRevealSteps() {
  const L = hmCfg(), had = L.hidden.indexOf('steps') >= 0;
  if (had) { L.hidden.splice(L.hidden.indexOf('steps'), 1); P.saveUi(); P.refresh(); }
  window.setTimeout(() => { const el = activeDocument.querySelector('.hub-hm [data-sec="steps"]'); if (el) { if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 40);
}

/* ----- quote of the day ----- */
function v8hEpochDay(k) { const d = D(k); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
function v8hHash(s) { let n = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { n ^= s.charCodeAt(i); n = Math.imul(n, 16777619) >>> 0; } return n >>> 0; }
const v8hQuoteKey = (q) => (q.n && q.n.path ? q.n.path : '') + '|' + String(q.text || '').slice(0, 120);
/* A fixed, shuffled order of all quotes. Walking it one step a day shows every quote once before any repeats. */
function v8hQuoteOrder(list) { return list.map((q) => ({ q, k: v8hQuoteKey(q) })).sort((a, b) => v8hHash(a.k) - v8hHash(b.k) || (a.k < b.k ? -1 : 1)).map((x) => x.q); }
/* period: 'day' or 'week'. offset: how many times "Another quote" was used in this period. Deterministic for a given date. */
function v8hQuotePick(list, period, dateKey, offset) {
  if (!list.length) return null;
  const e = v8hEpochDay(dateKey), step = period === 'week' ? Math.floor((e + 3) / 7) : e; /* weeks start on Monday */
  const ord = v8hQuoteOrder(list);
  return ord[(((step + (offset || 0)) % ord.length) + ord.length) % ord.length];
}
const v8hPeriodKey = (period, dateKey) => period + ':' + (period === 'week' ? Math.floor((v8hEpochDay(dateKey) + 3) / 7) : v8hEpochDay(dateKey));
function v8hCurrentQuote() {
  const c = v8hData(), pk = v8hPeriodKey(c.qMode, todayKey()), list = allQuotes();
  if (c.qMore.k !== pk) c.qMore = { k: pk, n: 0 };
  return { q: v8hQuotePick(list, c.qMode, todayKey(), c.qMore.n), total: list.length };
}
function v8hQuoteMenu(btn, q, total) {
  const c = v8hData();
  pop(btn, (p) => {
    const row = (label, small, tip, run, off) => h('button', { class: 'hub-mrow', 'data-tip': tip, disabled: off ? true : null, onclick: () => { closePop(); run(); } }, h('span', { text: label }), small ? h('small', { text: small }) : null);
    p.append(row('Another quote', total > 1 ? total + ' saved' : 'only one saved', 'Show a different quote for now. Tomorrow the pick follows the date again', () => { c.qMore.n++; P.saveUi(); P.refresh(); }, total < 2),
      row('Copy', '', 'Copy the quote and its author to the clipboard', async () => { try { await navigator.clipboard.writeText('"' + q.text + '"' + (q.who ? ' ' + q.who : '') + (q.src ? ' (' + q.src + ')' : '')); toast('Copied the quote'); } catch (e) { toast('Could not copy here'); } }, !q),
      row('Open the note', q ? q.n.t : '', 'Open the note this quote lives in', () => openNote(q.n), !q),
      row('Edit topics', '', q && q.kind === 'note' ? 'Topics are set in the quote note\'s own properties. One edit, with Undo' : 'Writes (topics:: ...) on the quote\'s first line in its note. One edit, with Undo', () => new D1QuoteModal(P.app, q).open(), !q),
      h('hr', { class: 'hub-mhr' }),
      row('Quote of the day', c.qMode === 'day' ? 'now' : '', 'A new quote every day', () => { c.qMode = 'day'; P.saveUi(); P.refresh(); }),
      row('Quote of the week', c.qMode === 'week' ? 'now' : '', 'One quote for the whole week, changing on Monday', () => { c.qMode = 'week'; P.saveUi(); P.refresh(); }));
  });
}
/* "Add topics": proposes topics from the quote's words and the topics already in use, on a card with Apply (one edit, Undo in the toast), Edit and Cancel. */
function v8hProposeTopics(btn, q) {
  const have = {}; P.store.notes().forEach((n) => (n.tp || []).forEach((t) => { have[t] = (have[t] || 0) + 1; }));
  const words = new Set(String(q.text + ' ' + (q.who || '') + ' ' + (q.src || '')).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
  const prop = Object.keys(have).filter((t) => words.has(t.toLowerCase())).sort((a, b) => have[b] - have[a]).slice(0, 3);
  if (!prop.length) { new D1QuoteModal(P.app, q).open(); return; }
  const host = btn.parentElement; if (!host || host.querySelector('.v8h-qprop')) return;
  const card = h('div', { class: 'v8h-qprop', role: 'group', 'aria-label': 'Proposed topics' }, h('span', { class: 'hub-muted hub-small', text: 'Proposed topics (from words in the quote and topics you already use):' }),
    h('span', { class: 'hub-chips' }, prop.map((t) => h('span', { class: 'hub-chip', 'data-hue': 'butter', text: t }))),
    h('button', { class: 'hub-btn pri sm', text: 'Apply', 'data-tip': 'One edit to the quote, with Undo', onclick: () => { card.remove(); guarded('d1quote', async () => { try { await d1SaveQuoteMeta(q, prop, q.src || ''); } catch (err) { toast('That did not save: ' + ((err && err.message) || err)); } }); } }),
    h('button', { class: 'hub-btn flat sm', text: 'Edit', onclick: () => { card.remove(); new D1QuoteModal(P.app, q).open(); } }), h('button', { class: 'hub-btn flat sm', text: 'Cancel', onclick: () => card.remove() }));
  host.append(card); applyTips(card);
}
function v8hQuoteSection(B) {
  const c = v8hData(), cur = v8hCurrentQuote(), q = cur.q, title = c.qMode === 'week' ? 'Quote of the week' : 'Quote of the day';
  const more = h('button', { class: 'hub-btn flat hub-collapse v8h-qmenu', 'aria-label': 'Quote options', 'data-tip': 'Another quote, copy, open the note, edit topics, and a Day or Week switch', onclick: (e) => v8hQuoteMenu(e.currentTarget, q, cur.total) }, '⋯');
  let body;
  if (!q) body = h('div', { class: 'hub-muted' }, 'No quotes yet. Write one as a [!quote] callout in any note, or capture one with "quote: text, author". ', h('a', { class: 'hub-link', text: 'Open Quotes', onclick: () => openPageTab('garden', 'quotes') }));
  else {
    const tp = d1QuoteTopics(q);
    body = h('div', { class: 'v8h-q' }, h('q', { class: 'v8h-qt', text: q.text }),
      h('div', { class: 'v8h-qf' }, h('b', { class: 'hub-qwho', text: q.who || 'Unknown author' }), q.src ? h('span', { class: 'hub-muted hub-small', text: 'in ' + q.src }) : null, h('span', { class: 'hub-muted hub-small', text: 'from' }),
        h('button', { class: 'hub-chip hub-qsrc', 'data-hue': 'sky', 'data-tip': 'Open the note this quote lives in', text: q.n.t, onclick: () => openNote(q.n) })),
      h('div', { class: 'v8h-qtp' }, tp.map((t) => h('span', { class: 'hub-chip', 'data-hue': 'butter', 'data-tip': 'A topic, read from the note', text: t })), h('button', { class: 'hub-btn flat sm', text: tp.length ? 'Edit topics' : 'Add topics', 'data-tip': tp.length ? 'Writes the topics back into the note, with Undo' : 'Proposes topics first; nothing is written until you press Apply', onclick: (e) => { if (tp.length) new D1QuoteModal(P.app, q).open(); else v8hProposeTopics(e.currentTarget, q); } })));
  }
  return section({ hue: 'butter', icon: 'quote', title, tour: 'qotd', count: q ? (c.qMode === 'week' ? 'this week' : 'today') : null, body, ctl: more });
}

/* ----- registry: Quote of the day sits right after Your rhythm ----- */
(function v8hHomeRegistry() {
  const at = HOME_REG.findIndex((r) => r.id === 'rhythm');
  HOME_REG.splice(at + 1, 0, { id: 'qotd', label: 'Quote of the day', col: 'main', tip: 'One of your saved quotes, picked by the date: a [!quote] callout or a Quote note. Its menu has Another quote, Copy, Open the note, Edit topics and a Day or Week switch', build: (B) => v8hQuoteSection(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
})();
