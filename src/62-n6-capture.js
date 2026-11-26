/* ---------- n6 (option B, 2026-11-13): the Capture tab keeps THREE BOXES with plain names: Needs sorting -> Up next -> Filed this week ----------
   A small Decide -> Decided -> Done strip above them explains each stage and shows its count (tap a step to jump to its box). The one-list-with-tiles version was dropped.
   Replaces five boxes on the Capture tab (Needs sorting, Just captured, Recently created, Your queue, Where your captures live) and
   feeds Home's Needs sorting section. Stage ids stay 'sort' | 'queue' | 'filed'; n6Go sets P.ui.capStage and an in-memory focus so the matching box is scrolled to and flashed.
   Every landing on Capture from Home, Review and the coach goes through n6Go, so a count button opens the stage it counts.
   Old Home layout ids: Home only ever had the 'inbox' section id, and it keeps it (label and title are now "Needs sorting"), so saved layouts still work. */
const N6_STAGES = [
  { id: 'sort', hue: 'butter', step: 'Decide', label: 'Needs sorting', desc: 'Captured, not decided yet', tip: 'Decide: turn each capture into a task, a note or an archive line. Shows inbox lines plus notes whose status is the first one in your list' },
  { id: 'queue', hue: 'teal', step: 'Decided', label: 'Up next', desc: 'Decided, waiting to be done', tip: 'Decided: open tasks in your queue note. Tick them here or do them from Tasks' },
  { id: 'filed', hue: 'sage', step: 'Done', label: 'Filed this week', desc: 'Sorted this week; last 30 captures', tip: 'Done: what was sorted or created in the last 7 days, and where it went. Chartroom keeps the last 30 captures' }
];
let N6_UNTIL = 0;
let N6_FOCUS = null; /* stage whose box to scroll to and flash on the next render, in memory only */
let N6_OLDER = false; /* "Show older" on the Filed stage, in memory only */
const n6Stage = () => (N6_STAGES.some((s) => s.id === P.ui.capStage) ? P.ui.capStage : 'sort');
const n6Within = (at) => { const d = String(at || '').slice(0, 10); return N6_OLDER || !d || dayDiff(todayKey(), d) <= 7; };
/* Capture page, exact stage. `from` is the page id the click came from ('home' ...), used for the Back chip. */
function n6Go(B, stage, from) {
  N6_FOCUS = stage; N6_UNTIL = Date.now() + 1500;
  const labels = { home: 'Home', review: 'Review' };
  i6Go(B, 'capture', Object.assign({ tab: 'capture', stage }, from ? { from: { page: from, label: labels[from] || 'the previous page' } } : {}));
}
/* The Filed stage: captures that are no longer waiting, plus receipts for notes Chartroom made that no capture entry already covers. */
function n6Filed() {
  const R = (P.ui.recent || []).filter((e) => !(e.kind === 'inbox' && !e.state && P.store.inbox.some((x) => x.line === e.line)) && n6Within(e.at));
  const seen = new Set(); (P.ui.recent || []).forEach((e) => { if (e.to) seen.add(e.to); if (e.path) seen.add(e.path); });
  const M = (P.ui.b1made || []).filter((m) => !seen.has(m.path) && n6Within(m.at));
  return { R, M };
}
function n6Counts() {
  const f = n6Filed();
  return { sort: inboxCount(), queue: P.store.tasks.filter((t) => !t.done).length, filed: f.R.length + f.M.length };
}
function n6Box(B, s, C) {
  let body, foot = null, ctl = [];
  if (s.id === 'sort') {
    body = triageRows(60, true);
    foot = h('div', { class: 'hub-foot' }, h('span', { text: 'Lines from the inbox note, then notes with the first status' }), h('button', { class: 'hub-btn pri hub-n6-tap', 'data-tip': 'Ask the assistant to sort these. You approve every change', onclick: () => { P.openAssistant(triageModuleId()); } }, ico('spark'), 'Triage with AI'));
  } else if (s.id === 'queue') {
    const q = queueSection(B, 8, true); body = q[0]; foot = q[1];
  } else {
    const f = n6Filed(), wrap = h('div', { class: 'hub-n6-filed' });
    wrap.append(b1RecentCards(12, { filter: (e) => f.R.indexOf(e) >= 0, bare: true, empty: ['Nothing filed ' + (N6_OLDER ? 'yet' : 'this week'), 'Sort a capture or make a note and it is listed here, with where it went.'] }));
    const made = b1MadeSection(12, { filter: (m) => f.M.indexOf(m) >= 0, bare: true }); if (made) wrap.append(made);
    body = wrap;
    foot = h('div', { class: 'hub-foot' }, h('span', { text: N6_OLDER ? 'Everything kept: the last 30 captures and every note receipt' : 'The last 7 days. Chartroom keeps the last 30 captures' }),
      h('span', { class: 'hub-chips' }, h('button', { class: 'hub-btn flat hub-n6-tap', text: N6_OLDER ? 'Last 7 days only' : 'Show older', 'aria-pressed': String(N6_OLDER), 'data-tip': N6_OLDER ? 'Back to the last 7 days' : 'Include captures and receipts older than 7 days', onclick: () => { N6_OLDER = !N6_OLDER; P.refresh(); } }),
        (P.ui.recent || []).length ? h('button', { class: 'hub-btn flat hub-n6-tap', text: 'Clear list', 'data-tip': 'Clears the capture history only. Your notes are not touched', onclick: () => { const prev = P.ui.recent; P.ui.recent = []; P.saveUi(); toast('Cleared the list', () => { P.ui.recent = prev; P.saveUi(); P.refresh(); }); P.refresh(); } }) : null));
    ctl = [h('button', { class: 'hub-btn flat hub-n6-tap', 'data-tip': 'Inbox, Queue, Archive and Reading log: the notes captures are written to. One click each', onclick: (e) => pop(e.currentTarget, (pp) => { pp.classList.add('hub-n6-pop'); pp.append(h('div', { class: 'hub-sub3', text: 'Where your captures live' }), filesPanel(true), h('div', { class: 'hub-faint hub-small', text: 'Plain notes in your vault. Edit them any time.' })); }) }, ico('layers'), 'Files')];
  }
  const sec = section({ hue: s.hue, icon: s.id === 'queue' ? 'check' : s.id === 'filed' ? 'layers' : 'inbox', title: s.label, tour: s.id === 'sort' ? 'needs' : s.id === 'queue' ? 'queue' : null, count: C[s.id], body: [h('div', { class: 'hub-s6-expl' }, h('span', { class: 'hub-s6-chip', 'data-tip': s.tip, tabindex: '0', text: s.step }), h('span', { class: 'hub-s6-line', text: s.desc })), body, foot], ctl });
  sec.classList.add('hub-s6-box'); sec.setAttribute('data-s6box', s.id); sec.setAttribute('data-tip', s.tip); sec.id = 'hub-s6-' + s.id;
  return sec;
}
/* Layout of the three boxes, kept in Chartroom's data (P.ui.n6lay): stacked or Needs sorting beside Up next, and whether "Filed this week" is shown at all. Display only. */
const n6Lay = () => { const L = P.ui.n6lay = Object.assign({ side: false, filed: true }, P.ui.n6lay); L.side = !!L.side; L.filed = L.filed !== false; return L; };
function n6LayoutBtn() {
  return h('button', { class: 'hub-btn flat hub-n6-lay', 'data-tip': 'Arrange these boxes: stacked or side by side, and show or hide Filed this week', onclick: (e) => pop(e.currentTarget, (pp) => {
    const L = n6Lay(), set = (k, v) => { L[k] = v; P.saveUi(); closePop(); P.refresh(); };
    pp.append(h('div', { class: 'hub-sub3', text: 'Capture layout' }),
      h('button', { class: 'hub-btn flat start hub-modopt' + (!L.side ? ' on' : ''), onclick: () => set('side', false) }, h('span', { class: 'mn' }, h('b', { text: 'Stacked' })), h('span', { class: 'hub-muted hub-small md', text: 'One box under the other' })),
      h('button', { class: 'hub-btn flat start hub-modopt' + (L.side ? ' on' : ''), onclick: () => set('side', true) }, h('span', { class: 'mn' }, h('b', { text: 'Side by side' })), h('span', { class: 'hub-muted hub-small md', text: 'Needs sorting next to Up next (stacks on a phone)' })),
      h('button', { class: 'hub-btn flat start hub-modopt' + (L.filed ? ' on' : ''), 'aria-pressed': String(L.filed), onclick: () => set('filed', !L.filed) }, h('span', { class: 'mn' }, h('b', { text: L.filed ? 'Showing Filed this week' : 'Filed this week is hidden' })), h('span', { class: 'hub-muted hub-small md', text: 'Click to ' + (L.filed ? 'hide' : 'show') + ' it' })));
  }) }, ico('sliders'), 'Layout');
}
function n6Pipeline(B) {
  const L = n6Lay(), stages = N6_STAGES.filter((s) => L.filed || s.id !== 'filed');
  const C = n6Counts(), wrap = h('div', { class: 'hub-s6-wrap' + (L.side ? ' hub-s6-side' : '') }), strip = h('div', { class: 'hub-s6-strip' + (stages.length < 3 ? ' two' : ''), role: 'group', 'aria-label': 'Decide, decided, done: jump to a box' });
  const jump = (id) => { const el = wrap.querySelector('[data-s6box="' + id + '"]'); if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.remove('hub-s6-flash'); void el.offsetWidth; el.classList.add('hub-s6-flash'); } };
  stages.forEach((s, i) => {
    if (i) strip.append(h('span', { class: 'hub-s6-arr', 'aria-hidden': 'true' }, ico('arrow')));
    strip.append(h('button', { class: 'hub-s6-step', 'data-hue': s.hue, 'data-s6step': s.id, 'data-tip': s.tip, 'aria-label': s.step + ': ' + s.desc + '. ' + C[s.id] + '. Jump to ' + s.label, onclick: () => jump(s.id) },
      h('span', { class: 'n', text: C[s.id] }), h('span', { class: 'k', text: s.step }), h('span', { class: 'd', text: s.desc })));
  });
  wrap.append(h('div', { class: 'hub-n6-laybar' }, n6LayoutBtn()), strip);
  stages.forEach((s) => wrap.append(n6Box(B, s, C)));
  if (N6_FOCUS && Date.now() < N6_UNTIL) { const f = N6_FOCUS; window.setTimeout(() => { if (wrap.isConnected) jump(f); }, 60); } /* a render within 1.5s of a landing re-applies it, so a refresh right after navigating does not lose the flash */
  return wrap;
}
