/* ---------- modular layouts and hover explanations ----------
   Pages built from sections (Home, Work, Stats) keep a list of which sections are shown and in what order.
   Explanations appear when you hover or focus anything Chartroom-specific, and can be turned off in settings. */

/* ----- layouts ----- */
const COLS = [['top', 'Top strip'], ['main', 'Main column'], ['side', 'Side column'], ['bottom', 'Bottom']];
const SIZES = [['w4', 'Third'], ['w6', 'Half'], ['w8', 'Two thirds'], ['w12', 'Full width']];
function layoutOf(page, ids) {
  const L = P.ui.layout[page] || (P.ui.layout[page] = {});
  ['order', 'hidden'].forEach((k) => { if (!Array.isArray(L[k])) L[k] = []; });
  ['col', 'span', 'collapsed'].forEach((k) => { if (!L[k] || typeof L[k] !== 'object') L[k] = {}; });
  ids.forEach((id, i) => { if (L.order.indexOf(id) >= 0) return; const at = i ? L.order.indexOf(ids[i - 1]) : -1, nx = i + 1 < ids.length ? L.order.indexOf(ids[i + 1]) : -1; if (at >= 0 && nx > at) L.order.splice(at + 1, 0, id); else L.order.push(id); }); /* a new section lands between its neighbours in the registry when your saved order has both */
  L.order = L.order.filter((id) => ids.indexOf(id) >= 0); L.hidden = L.hidden.filter((id) => ids.indexOf(id) >= 0);
  return L;
}
/* The sections to show, in order. */
function shownSections(page, reg) {
  const L = layoutOf(page, reg.map((r) => r.id));
  /* a section marked off starts hidden, once; showing it again from Customize sticks */
  if (!Array.isArray(L.seen)) L.seen = [];
  reg.forEach((r) => { if (r.off && L.seen.indexOf(r.id) < 0) { L.seen.push(r.id); if (L.hidden.indexOf(r.id) < 0) L.hidden.push(r.id); } });
  return L.order.filter((id) => L.hidden.indexOf(id) < 0).map((id) => reg.find((r) => r.id === id));
}
/* Adds the explanation and the collapse chevron to a section card, remembering what you collapsed. */
function decorateSection(page, L, r, el) {
  if (!el.classList || !el.classList.contains('hub-sec')) return;
  const h2 = el.querySelector('.hd h2');
  if (h2 && r.tip && !h2.hasAttribute('data-tip')) h2.setAttribute('data-tip', r.tip);
  if (!L.collapsed || typeof L.collapsed !== 'object') L.collapsed = {};
  const closed = L.collapsed[r.id] !== undefined ? L.collapsed[r.id] : !!r.collapsed;
  el.classList.toggle('closed', closed);
  const ctl = el.querySelector('.hd .ctl');
  if (ctl) ctl.append(h('button', { class: 'hub-btn flat hub-collapse', 'aria-label': 'Collapse or expand ' + r.label, 'data-tip': 'Collapse or expand this section. Chartroom remembers.', onclick: () => { const now = !el.classList.contains('closed'); el.classList.toggle('closed', now); L.collapsed[r.id] = now; P.saveUi(); } }, ico('down')));
}
/* Builds all visible sections. mode 'cols' places them in top / main / side / bottom; otherwise a grid with sizes. */
function renderSections(page, reg, B, ctx, mode) {
  const L = layoutOf(page, reg.map((r) => r.id)), built = [];
  shownSections(page, reg).forEach((r) => { const el = r.build(B, ctx); if (!el) return; decorateSection(page, L, r, el); built.push({ r, el }); });
  if (mode === 'cols') {
    const cols = { top: [], main: [], side: [], bottom: [] };
    built.forEach((x) => { const c = L.col[x.r.id] || x.r.col || 'main'; (cols[c] || cols.main).push(h('div', { class: 'sec', 'data-sec': x.r.id }, x.el)); });
    const flat = cols.side.length && cols.bottom.length, mainEl = h('div', { class: 'hub-colmain' }, cols.main), sideEl = cols.side.length ? h('div', { class: 'hub-colside' }, cols.side) : null;
    return h('div', { class: 'hub-lay' + (flat ? ' hub-lay3' : '') }, cols.top.length ? h('div', { class: 'hub-coltop' }, cols.top) : null,
      flat ? [mainEl, sideEl] : (cols.main.length || cols.side.length ? h('div', { class: 'hub-cols' + (cols.side.length ? '' : ' one') }, mainEl, sideEl) : null),
      cols.bottom.length ? h('div', { class: 'hub-grid hub-colbottom' }, cols.bottom.map((c) => { const id = c.getAttribute('data-sec'), r = reg.find((x) => x.id === id); c.classList.add(L.span[id] || r.span || 'w4'); return c; })) : null);
  }
  return h('div', { class: 'hub-grid' }, built.map((x) => h('div', { class: L.span[x.r.id] || x.r.span, 'data-sec': x.r.id }, x.el)));
}
function customizeButton(page, reg, presets, mode) {
  return h('button', { class: 'hub-btn', 'data-tip': 'Choose which sections appear on this page, where they go, and in what order', onclick: (e) => pop(e.currentTarget, (p, again) => {
    const L = layoutOf(page, reg.map((r) => r.id)), save = () => { P.saveUi(); P.learn('customize'); P.refresh(); again(); };
    p.append(h('h4', { text: 'Sections on this page' }));
    L.order.forEach((id, i) => {
      const r = reg.find((x) => x.id === id), on = L.hidden.indexOf(id) < 0, list = mode === 'cols' ? COLS : SIZES, cur = mode === 'cols' ? (L.col[id] || r.col || 'main') : (L.span[id] || r.span);
      const sel = h('select', { 'aria-label': 'Place ' + r.label, onchange: (e) => { if (mode === 'cols') L.col[id] = e.target.value; else L.span[id] = e.target.value; save(); } });
      list.forEach(([v, l]) => { const o = h('option', { value: v, text: l }); if (v === cur) o.selected = true; sel.append(o); });
      p.append(h('div', { class: 'hub-lrow' + (on ? '' : ' off') },
        h('input', { type: 'checkbox', class: 'hub-cb', checked: on ? true : null, 'aria-label': 'Show ' + r.label, onchange: () => { const hi = L.hidden.indexOf(id); if (hi < 0) L.hidden.push(id); else L.hidden.splice(hi, 1); save(); } }),
        h('span', { class: 'lb', 'data-tip': r.tip || null, text: r.label }), on ? sel : null,
        h('button', { class: 'hub-btn flat', 'aria-label': 'Move up', disabled: i === 0 ? true : null, text: '↑', onclick: () => { L.order.splice(i, 1); L.order.splice(i - 1, 0, id); save(); } }),
        h('button', { class: 'hub-btn flat', 'aria-label': 'Move down', disabled: i === L.order.length - 1 ? true : null, text: '↓', onclick: () => { L.order.splice(i, 1); L.order.splice(i + 1, 0, id); save(); } })));
    });
    if (presets && presets.length) p.append(h('h4', { text: 'Presets' }), h('div', { class: 'hub-chips' }, presets.map((pr) => h('button', { class: 'hub-tgl', text: pr.label, 'data-tip': pr.tip, onclick: () => { L.order = pr.order.concat(L.order.filter((x) => pr.order.indexOf(x) < 0)); L.hidden = L.order.filter((x) => pr.order.indexOf(x) < 0); if (pr.col) L.col = Object.assign({}, pr.col); L.collapsed = {}; save(); } }))));
    p.append(h('button', { class: 'hub-btn', text: 'Reset to default', onclick: () => { delete P.ui.layout[page]; P.saveUi(); P.refresh(); again(); } }));
  }) }, ico('sliders'), 'Customize');
}

/* ----- hover explanations ----- */
const TIP_SCOPE = '.hub-root, .hub-pop, .hub-modal, .hub-assist, .hub-tourcard';
const tipsOn = () => P.settings.tooltips !== false;
let tipEl = null, tipTimer = 0;
function hideTip() { window.clearTimeout(tipTimer); if (tipEl) { tipEl.remove(); tipEl = null; } }
function showTip(el) {
  const text = el.getAttribute('data-tip');
  if (!text || !el.isConnected) return;
  hideTip();
  tipEl = h('div', { class: 'hub-tipbox', role: 'tooltip', text });
  activeDocument.body.append(tipEl);
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth || 240, th = tipEl.offsetHeight || 40;
  let top = r.bottom + 8;
  if (top + th > window.innerHeight - 8) top = Math.max(8, r.top - th - 8);
  tipEl.setCssProps({ top: top + 'px', left: Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8)) + 'px' });
}
function onTipOver(e) {
  if (!tipsOn() || !e.target || !e.target.closest) return;
  const el = e.target.closest('[data-tip]');
  if (!el || !el.closest(TIP_SCOPE)) return;
  window.clearTimeout(tipTimer); tipTimer = window.setTimeout(() => showTip(el), 420);
}
function onTipFocus(e) {
  if (!tipsOn() || !e.target || !e.target.closest) return;
  const el = e.target.closest('[data-tip]');
  if (el && el.closest(TIP_SCOPE)) { window.clearTimeout(tipTimer); tipTimer = window.setTimeout(() => showTip(el), 250); }
}
/* v6 phone: no hover on a touch screen, so press and hold (about half a second) on anything with an explanation shows it; the tip hides on the next touch or after a few seconds, and the tap that ends the hold is swallowed so it does not also press the button */
let r6Hold = 0, r6Hide = 0, r6Sx = 0, r6Sy = 0, r6Shown = 0;
function r6TouchStart(e) {
  window.clearTimeout(r6Hold); if (r6Shown && Date.now() - r6Shown > 350) hideTip();
  if (!tipsOn() || !e.target || !e.target.closest || !e.touches || e.touches.length !== 1) return;
  const el = e.target.closest('[data-tip]');
  if (!el || !el.closest(TIP_SCOPE)) return;
  r6Sx = e.touches[0].clientX; r6Sy = e.touches[0].clientY;
  r6Hold = window.setTimeout(() => { r6Hold = 0; showTip(el); r6Shown = Date.now(); window.clearTimeout(r6Hide); r6Hide = window.setTimeout(hideTip, 4500); }, 520);
}
function r6TouchMove(e) { if (r6Hold && e.touches && e.touches[0] && Math.abs(e.touches[0].clientX - r6Sx) + Math.abs(e.touches[0].clientY - r6Sy) > 10) { window.clearTimeout(r6Hold); r6Hold = 0; } }
function r6TouchEnd() { window.clearTimeout(r6Hold); r6Hold = 0; }
function r6Click(e) { if (r6Shown && Date.now() - r6Shown < 900) { r6Shown = 0; e.stopImmediatePropagation(); e.preventDefault(); } }
/* One list of what needs explaining. Each rule: a selector, optional text the element must contain, and the words. */
const TIPS = [
  /* v2: tabs, Garden, flows, Tasks filters, the Assistant configuration window */
  { sel: '.v8h-nav', tip: 'Previous or next card. You can also swipe, or press the Left and Right arrow keys.' },
  { sel: '.v8h-b-done', tip: 'Done: it still holds and comes back later. On Rediscover the button is Dismiss and hides the note for 30 days.' },
  { sel: '.hub-rv .hub-btn', has: 'still true', tip: 'Yes, this still holds. It comes back later, after a longer gap each time you say so.' },
  { sel: '.hub-rv .hub-btn', has: 'revise', tip: 'Not quite right any more. Opens the note and brings it back soon.' },
  { sel: '.hub-rv .hub-btn', has: 'retire', tip: 'You are done with it. It stops coming back (kept in plugin data; the note is untouched).' },
  { sel: '.hub-out', tip: 'One of this week\'s outcomes. Tag tasks with its #tag and the bar fills as they are done.' },
  { sel: '.hub-outs .hub-btn', has: 'save outcomes', tip: 'Up to three. Each gets a tag you put on tasks.' },
  { sel: '.hub-pcol', tip: 'A content stage. Add an idea at the top and move it forward as it progresses. Kept in plugin data.' },
  { sel: '.hub-pcard .hub-btn[aria-label]', tip: 'Move this item to the next stage.' },
  { sel: '.hub-steps2 .st', tip: 'A step of the weekly review. Click to jump to it.' },
  { sel: '.hub-btn', has: 'save the review as a new note', tip: 'Creates one new note with your three sentences. Nothing existing is edited.' },
  { sel: '.hub-btn', has: 'distill into a new note', tip: 'Turns the selected text into a new note titled as a claim, with a quote and a link back to the source.' },
  { sel: '.hub-btn', has: 'clear the backlog', tip: 'Hides old checkboxes from Chartroom\'s task lists. Your notes are not changed. Undo is offered.' },
  { sel: '.hub-btn', has: 'add links', tip: 'Adds a Related list to the new note only. No other note is touched.' },
  { sel: '.hub-btn', has: 'close the day', tip: 'Saves one new note for today and writes tomorrow\'s first task to your queue.' },
  { sel: '.hub-tb .hub-btn', has: 'filter', tip: 'Choose any property (task or note) and the values to keep. Filters combine.' },
  { sel: '.hub-tb .hub-btn', has: 'sort', tip: 'Order tasks by any property, ascending or descending.' },
  { sel: '.hub-tb .hub-btn', has: 'group', tip: 'Group tasks by note, category, priority, status or any other property.' },
  { sel: '.hub-tb .hub-btn', has: 'save view', tip: 'Remember this combination of filters, sort and grouping under a name.' },
  { sel: '.hub-fchip', tip: 'An active filter. Click to change it, or the cross to remove it.' },
  { sel: '.hub-cfgnav button', tip: 'One area of the assistant\'s settings.' },
  { sel: '.hub-sw', tip: 'Switch on or off. Takes effect straight away.' },
  { sel: '.hub-cfgcard', has: 'tidy suggestions', tip: 'A module is a note in Chartroom Hub/Assistant. Edit the note to change how it behaves.' },
  { sel: '.hub-cfgsum', tip: 'What the assistant may do right now, in plain words.' },
  { sel: '.hub-cap', tip: 'Type a thought and press Enter. Add ~15m !low @fri to make it a task in your queue instead.' },
  { sel: '.hub-act', has: 'capture', tip: 'Jump to the capture box.' }, { sel: '.hub-act', has: 'journal', tip: 'Make today\'s journal note from your Journal Template, or open it if it is already there.' },
  { sel: '.hub-act', has: 'weekly review', tip: 'Create this week\'s review note from your template and open it.' }, { sel: '.hub-act', has: 'search', tip: 'Search notes, inbox lines and tasks. Also ' + 'Cmd+Shift+K.' },
  { sel: '[data-tour="upnext"] > .hd h2', tip: 'Chartroom picks one task from your queue note that fits the minutes and energy you set. Real tasks come first; "prep" tasks lead only when fewer than five real ones are ready.' },
  { sel: '[data-tour="upnext"] .hub-opts', tip: 'Minutes you have, and how much energy you have. Tasks that need more are hidden.' },
  { sel: '.hub-pick .ln a', has: 'not this', tip: 'Show the next task that fits.' },
  { sel: '[data-tour="pipeline"] > .hd h2', tip: 'Every note that has a status, shown as columns. Open the board for the full version.' },
  { sel: '[data-tour="inbox"] > .hd h2', tip: 'Fresh captures from your inbox note, plus notes whose status is the first one in your list.' },
  { sel: '.hub-rows .acts .hub-btn', has: 'task', tip: 'Turn this capture into a task in your queue.' },
  { sel: '.hub-rows .acts .hub-btn', has: 'note', tip: 'Turn this capture into a real note.' },
  { sel: '.hub-rows .acts .hub-btn', has: 'archive', tip: 'Move this line to your inbox archive note.' },
  { sel: '[data-tour="rediscover"] > .hd h2', tip: 'Brings old notes back on purpose: stalled work, notes from this day in earlier months, and random old ones.' },
  { sel: '.hub-seg button', has: 'stalled', tip: 'Has a status, is not finished, and has not changed for three weeks.' },
  { sel: '.hub-seg button', has: 'on this day', tip: 'Notes created around today\'s date one month, three months, a year or more ago.' },
  { sel: '.hub-seg button', has: 'random', tip: 'Old notes picked for today. Shuffle for others.' },
  { sel: '.hub-seg button', has: 'pick up', tip: 'Notes you edited recently and have not finished.' }, { sel: '.hub-seg button', has: 'stubs', tip: 'Very short notes that could grow.' }, { sel: '.hub-seg button', has: 'questions', tip: 'Questions you wrote in your notes and never answered.' },
  { sel: '[data-tour="continue"] > .hd h2', tip: 'Where to write next. Chartroom looks at what you edited recently, notes that are only a line or two, and questions you left open.' },
  { sel: '[data-tour="reading"] > .hd h2', tip: 'Notes from your reading list that you have not marked as read, with an estimated reading time.' },
  { sel: '[data-tour="learn"] > .hd h2', tip: 'Small missions that check themselves off as you use Chartroom.' },
  { sel: '.hub-coach .k', tip: 'Chartroom reads your vault and suggests one useful thing to do now. "Something else" shows the next idea.' },
  { sel: '.hub-nav a[data-page="tasks"]', tip: 'Every checkbox in your notes, filtered and sorted by any property.' }, { sel: '.hub-nav a[data-page="garden"]', tip: 'Keep your notes alive: revisit old notes as cards, and links between notes.' },
  { sel: '.hub-nav a[data-page="review"]', tip: 'Look back: the week, your stats, and a guided weekly review.' }, { sel: '.hub-nav a[data-page="library"]', tip: 'Your notes as a board, as views over any property, on a calendar, and your work folder.' }, { sel: '.hub-nav a[data-page="capture"]', tip: 'The number is how many things are waiting in your inbox.' },
  { sel: '.hub-tb .hub-btn', has: 'filter', tip: 'Show only notes with certain property values. Values in one property mean "or", different properties mean "and".' },
  { sel: '.hub-tb .hub-btn', has: 'sort', tip: 'Choose the property that orders the list, and the direction.' }, { sel: '.hub-tb .hub-btn', has: 'group', tip: 'Split the notes into groups by any property. On a board, each group is a column.' },
  { sel: '.hub-tb .hub-btn', has: 'properties', tip: 'Choose which properties show as columns.' },
  { sel: '.hub-kcol h3', tip: 'Click to collapse or expand this column.' },
  { sel: '.hub-lens', tip: 'Switch to this lens: a saved set of filters over your notes.' },
  { sel: '.hub-sxbar .hub-btn', has: 'save', tip: 'Save this search. It appears in the sidebar.' },
  { sel: '.hub-sxfilters', tip: 'Show or hide the list of filters you can type, such as status: or modified:.' },
  { sel: '.hub-sxfoot kbd', tip: 'Keyboard shortcuts for this search box.' },
  { sel: '.hub-health .hrow .lb b', tip: 'How much of your vault has this property. Chartroom only reports it; you add the properties yourself.' },
  { sel: '.hub-ring', tip: 'Progress toward the goal.' },
  { sel: '.hub-tkg .hd .hub-btn', has: 'copy all', tip: 'Copies every open box in this list to your queue note. The original list is not changed.' },
  { sel: '.hub-tkg .hd .hub-btn', has: 'hide list', tip: 'Hide this whole list on this page. Chartroom remembers; your note is not touched.' },
  { sel: '.hub-tkrow .hub-btn', has: 'to queue', tip: 'Copy this task into your queue note, linking back to its note.' },
  { sel: '.hub-wvrow .hub-btn', has: 'copy link', tip: 'Copies [[the link]] to your clipboard. Paste it into the note yourself.' },
  { sel: '.hub-wvrow .hub-btn', has: 'skip', tip: 'Do not suggest this pair again.' },
  { sel: '.hub-nav a[data-page="home"]', tip: 'Today at a glance: what to do next, your goals, your inbox' }, { sel: '.hub-nav a[data-page="search"]', tip: 'Search notes, inbox lines and tasks. Also Cmd+Shift+K from anywhere' },
  { sel: '.hub-nav a[data-page="write"]', tip: 'Freewrite, prompts, drafts to finish and your writing streak' },
  { sel: '.hub-nav a[data-page="assistant"]', tip: 'The assistant modules and your prompt notes' }, { sel: '.hub-nav a[data-page="learn"]', tip: 'Learn by doing: a tour and small missions that tick themselves off' },
  { sel: '.hub-calx .hub-seg button', has: 'month', tip: 'One month at a time' }, { sel: '.hub-calx .hub-seg button', has: 'week', tip: 'The week of the selected day' }, { sel: '.hub-calx .hub-seg button', has: 'year', tip: 'Twelve small months shaded by how much happened' }, { sel: '.hub-calx .hub-seg button', has: 'agenda', tip: 'Overdue and upcoming deadlines as a list' },
  { sel: '.hub-calx .hub-tb > .hub-btn', has: 'today', tip: 'Jump to today. Keyboard: T' }, { sel: '.hub-calgrid .wn', tip: 'ISO week number' }, { sel: '.hub-calgrid .day', tip: 'Click to see this day in the panel on the right' },
  { sel: '.hub-dayadd', tip: 'Type a task and press Enter. It goes to your queue with this day as the due date' }, { sel: '.hub-calsum', tip: 'Totals for what you see' },
  { sel: '.hub-tkrow .pri', tip: 'Priority from the emoji or !high in the task' }, { sel: '.hub-tkrow .tg', tip: 'A tag written in the task' }, { sel: '.hub-tkg .ti', tip: 'Open the note this checklist lives in' },
  { sel: '.hub-tb .hub-seg button', has: 'with a date', tip: 'Open boxes that have a due date' }, { sel: '.hub-tb .hub-seg button', has: 'hidden', tip: 'Boxes you hid or copied to the queue. Nothing in your notes changed' },
  { sel: '.hub-tb select[aria-label="Group by"]', tip: 'How the list is grouped: by note, due date, tag, priority or age' }, { sel: '.hub-tb select[aria-label="Sort by"]', tip: 'Order within each group' },
  { sel: '.hub-seg button', has: 'best first', tip: 'Longest, most specific and most connected notes first' }, { sel: '.hub-seg button', has: 'most mentions', tip: 'Notes named in the most other notes' }, { sel: '.hub-seg button', has: 'newest', tip: 'Mentions found in the notes you changed most recently' },
  { sel: '.hub-fwbox', tip: 'Write without stopping. It is kept as a draft until you save it as a note' }, { sel: '.hub-fwtitle', tip: 'A title for the note. Leave empty to use the first line' }, { sel: '.hub-fwbar .hub-seg', tip: 'Freewrite timer length in minutes' },
  { sel: '.hub-prompt2', tip: 'Prompts built from your own notes come first: open questions, stubs, old notes' }, { sel: '.hub-mile', tip: 'A milestone. Faded ones are still ahead' },
  { sel: '.hub-goal input', tip: 'Your daily goal. Change it any time' }, { sel: '.hub-heat .c', tip: null }, { sel: '.hub-hbars .r[role="button"]', tip: 'Click to search for these notes' },
  { sel: '.hub-sxin', tip: 'Type words, "an exact phrase", -excluded or filters like status:Inbox and modified:<30d' }, { sel: '.hub-sxrow', tip: 'Enter opens it. The preview on the right shows where it matched' },
  { sel: '.hub-kc', tip: 'Click for details. Drag to another column to change its property (not in read-only mode)' }, { sel: '.hub-newc', tip: 'Create a new note in this column' },
  { sel: '.hub-seg button', has: 'comfortable', tip: 'Cards with details' }, { sel: '.hub-seg button', has: 'compact', tip: 'Smaller cards, more on screen' },
  { sel: '.hub-kinds .hub-btn', tip: 'Choose what Enter creates: a line in the inbox, or a new note of this type' }, { sel: '.hub-cbig', tip: 'Enter saves. Add ~15m !low @fri to make it a task' },
  { sel: '.hub-focus .hub-btn', has: 'park', tip: 'Stop halfway: write the very next step, saved under the task as "Next:"' }, { sel: '.hub-focus .hub-btn', has: '+5', tip: 'Add five minutes to this block' }, { sel: '.hub-focus .hub-btn', has: 'stop', tip: 'End the timer without changing the task' }, { sel: '.hub-focus .hub-btn', has: 'skip break', tip: 'Start the next work block now' },
  { sel: '.hub-compose textarea', tip: 'Enter sends. Shift+Enter adds a line. Type / to switch module' }, { sel: '.hub-chat .hub-prop .hub-btn', has: 'discard', tip: 'Throw this proposal away. Nothing changes' }, { sel: '.hub-applied button', tip: 'Undo everything this proposal changed' },
  { sel: '.hub-tile[role="button"]', tip: null }, { sel: '.hub-wkstrip .d', tip: 'Work notes you created or changed that day' }, { sel: '.hub-bars .b', tip: null }
].filter((r) => r.tip);
/* Icon-only buttons explain themselves from their accessible label. */
function labelTips(root) { root.querySelectorAll('.hub-btn[aria-label], .hub-nav .foot button').forEach((el) => { if (!el.hasAttribute('data-tip') && el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('data-tip', el.getAttribute('aria-label')); }); }
function applyTips(root) {
  if (!root || !root.querySelectorAll) return;
  if (typeof nvDecorate === 'function') nvDecorate(root);
  /* a text link made from <a> with no address cannot be reached by keyboard: make it focusable, and the page-wide key handler presses it with Enter */
  root.querySelectorAll('a.hub-wl:not([tabindex]), a.hub-link:not([tabindex])').forEach((a) => { if (a.hasAttribute('href')) return; a.setAttribute('tabindex', '0'); a.setAttribute('role', 'link'); a.setAttribute('data-kb', '1'); });
  if (tipsOn()) {
    root.querySelectorAll('[title]').forEach((el) => { if (!el.hasAttribute('data-tip') && el.closest(TIP_SCOPE)) { el.setAttribute('data-tip', el.getAttribute('title')); el.removeAttribute('title'); } });
    labelTips(root);
    TIPS.forEach((r) => root.querySelectorAll(r.sel).forEach((el) => { if (el.hasAttribute('data-tip')) return; if (r.has && el.textContent.toLowerCase().indexOf(r.has) < 0) return; el.setAttribute('data-tip', r.tip); }));
  }
  if (typeof i6OneTip === 'function') i6OneTip(root);
}

/* ----- Home: Customize drawer (a side sheet in the page) ----- */
ICONS.grip = '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>';
const HM_PRESETS = [
  { id: 'starter', label: 'Starter', note: 'Next step, what needs you, inbox, calendar, Learn', order: HM_STARTER_IDS.slice(), cols: 'auto', density: 'comfortable', collapsed: { learn: false }, pv: { n: 5, c: 2 } },
  { id: 'focus', label: 'Focus', note: 'Today, the inbox and what is coming', order: ['rhythm', 'coach', 'steps', 'inbox', 'comingup'], cols: '2', density: 'comfortable', pv: { n: 2, c: 2 } },
  { id: 'balanced', label: 'Balanced', note: 'A calm daily mix', order: ['rhythm', 'qotd', 'coach', 'steps', 'inbox', 'comingup', 'calendar', 'due', 'continue', 'outcomes', 'people', 'work'], cols: 'auto', density: 'comfortable', pv: { n: 6, c: 2 } },
  { id: 'everything', label: 'Everything', note: 'Every section, tighter', order: null, cols: '3', density: 'compact', pv: { n: 9, c: 3 } },
  { id: 'minimal', label: 'Minimal', note: 'Next step, inbox, calendar', order: ['upnext', 'inbox', 'calendar'], cols: '1', density: 'comfortable', pv: { n: 2, c: 1 } }
];
function hmPresetIds(pr) { const all = HOME_REG.map((r) => r.id); return pr.order ? pr.order.filter((x) => all.indexOf(x) >= 0) : all; }
function hmApplyPreset(L, pr) {
  const ids = hmPresetIds(pr);
  L.order = ids.concat(L.order.filter((x) => ids.indexOf(x) < 0)); L.hidden = L.order.filter((x) => ids.indexOf(x) < 0); L.collapsed = Object.assign({}, pr.collapsed || {}); L.size = {}; L.cols2 = pr.cols; L.density = pr.density; L.starter = pr.id === 'starter'; /* L.starter marks the starter layout so Home can show its note */
}
function hmPresetOn(L, pr) { const ids = hmPresetIds(pr), shown = L.order.filter((x) => L.hidden.indexOf(x) < 0); return shown.length === ids.length && ids.every((x) => shown.indexOf(x) >= 0); }
/* A fresh install (no saved layout) gets the Starter Home. Called once from onload; a saved P.ui.layout.home is never touched. */
function hmSeedStarter(U) {
  U.layout = U.layout || {};
  if (U.layout.home) return false;
  const all = HOME_REG.map((r) => r.id), rest = all.filter((x) => HM_STARTER_IDS.indexOf(x) < 0);
  U.layout.home = { order: HM_STARTER_IDS.concat(rest), hidden: rest, seen: HOME_REG.filter((r) => r.off).map((r) => r.id), col: {}, span: {}, collapsed: { learn: false }, size: {}, starter: true };
  return true;
}
/* The one-line note under the capture bar while the starter layout is on. Dismissal is kept on this device only (stNote is in LOCAL_UI). */
function hmStarterNote(L) {
  const U = P.ui;
  if (!L.starter || U.stNote || U.hmEdit || !hmPresetOn(L, HM_PRESETS[0])) return null;
  return h('div', { class: 'hub-st-note', role: 'note' }, h('span', { class: 'hub-st-tx', text: 'You are seeing the starter layout. Edit layout adds more sections.' }),
    h('button', { class: 'hub-btn', text: 'Edit layout', onclick: () => v8hToggleEdit() }),
    h('button', { class: 'hub-btn flat', text: 'Dismiss', 'aria-label': 'Dismiss the starter layout note', onclick: () => { U.stNote = true; P.saveUi(); P.refresh(); } }));
}
function homeDrawer(B, L) {
  const U = P.ui, save = (soft) => { P.saveUi(); P.learn('customize'); P.refresh(); }, tip = (t) => ({ 'data-tip': t });
  const sw = (on, label, fn, t) => h('button', Object.assign({ class: 'hub-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), 'aria-label': label, onclick: fn }, tip(t)), h('i'));
  const group = (title, ...kids) => h('div', { class: 'hub-hm-dg' }, h('div', { class: 'hub-over', text: title }), kids);
  const presets = h('div', { class: 'hub-hm-pres' }, HM_PRESETS.map((pr) => h('button', Object.assign({ class: 'hub-hm-pre' + (hmPresetOn(L, pr) ? ' on' : ''), 'aria-pressed': String(hmPresetOn(L, pr)), onclick: () => { hmApplyPreset(L, pr); save(); } }, tip(pr.note + '. Applies sections, columns and density; you can still change each one.')),
    h('span', { class: 'pv c' + pr.pv.c }, h('i', { class: 'band' }), Array.from({ length: pr.pv.n }, () => h('i', { class: 'blk' }))),
    h('b', { text: pr.label }), h('span', { class: 'n', text: pr.note }))));
  const list = h('ul', { class: 'hub-hm-dl' });
  let dragId = null;
  const move = (id, to) => { const from = L.order.indexOf(id); if (from < 0 || to < 0 || to >= L.order.length || to === from) return; L.order.splice(from, 1); L.order.splice(to, 0, id); save(); window.setTimeout(() => { const g = activeDocument.querySelector('.hub-hm-dl [data-gid="' + id + '"] .grip'); if (g) g.focus(); }, 80); };
  L.order.forEach((id) => {
    const r = HOME_REG.find((x) => x.id === id), on = L.hidden.indexOf(id) < 0; if (!r) return;
    const row = h('li', { class: 'hub-hm-dr' + (on ? '' : ' off'), 'data-gid': id, draggable: 'true' },
      h('span', Object.assign({ class: 'grip', tabindex: '0', role: 'button', 'aria-label': 'Reorder ' + r.label + '. Arrow up or down moves it.', onkeydown: (e) => { if (e.key === 'ArrowUp') { e.preventDefault(); move(id, L.order.indexOf(id) - 1); } else if (e.key === 'ArrowDown') { e.preventDefault(); move(id, L.order.indexOf(id) + 1); } } }, tip('Drag to reorder, or focus and press the arrow keys')), ico('grip')),
      h('span', Object.assign({ class: 'lb', text: r.label }, tip(r.tip || r.label))),
      sw(on, (on ? 'Hide ' : 'Show ') + r.label, () => { const i = L.hidden.indexOf(id); if (i < 0) L.hidden.push(id); else L.hidden.splice(i, 1); save(); }, on ? 'Showing. Click to hide it' : 'Hidden. Click to show it'));
    row.addEventListener('dragstart', (e) => { dragId = id; row.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } catch (x) { /* ok */ } });
    row.addEventListener('dragend', () => { dragId = null; list.querySelectorAll('.drag, .over').forEach((n) => n.classList.remove('drag', 'over')); });
    row.addEventListener('dragover', (e) => { if (!dragId || dragId === id) return; e.preventDefault(); row.classList.add('over'); });
    row.addEventListener('dragleave', () => row.classList.remove('over'));
    row.addEventListener('drop', (e) => { e.preventDefault(); if (dragId && dragId !== id) move(dragId, L.order.indexOf(id)); dragId = null; });
    list.append(row);
  });
  const swatches = h('div', { class: 'hub-hm-sw' }, HUE_LIST.map((x) => h('button', Object.assign({ class: 'hub-hm-hue' + (L.hue === x ? ' on' : ''), 'data-hue': x, 'aria-label': 'Accent ' + x, 'aria-pressed': String(L.hue === x), onclick: () => { L.hue = x; save(); } }, tip('Use ' + x + ' as the accent for this page')), h('i'))));
  return h('aside', { class: 'hub-hm-drawer', 'aria-label': 'Edit layout' },
    h('div', { class: 'hd' }, h('div', null, h('h2', { text: 'Edit layout' }), h('div', { class: 'hub-muted hub-small', text: 'Drag sections on the page. Changes apply as you go' })),
      h('button', Object.assign({ class: 'hub-btn flat ico', 'aria-label': 'Close the drawer', onclick: () => { U.hmOpen = false; U.hmEdit = false; P.saveUi(); P.refresh(); } }, tip('Close the drawer and stop editing')), ico('x'))),
    h('div', { class: 'bd' },
      group('Layout', presets),
      group('Sections', h('div', { class: 'hub-muted hub-small', text: 'Drag to reorder. Switch off what you do not want.' }), list),
      group('Columns', seg([{ v: 'auto', l: 'Auto' }, { v: '1', l: '1' }, { v: '2', l: '2' }, { v: '3', l: '3' }], L.cols2, (v) => { L.cols2 = v; save(); })),
      group('Density', seg([{ v: 'comfortable', l: 'Comfortable' }, { v: 'compact', l: 'Compact' }], U.dens === 'comfortable' ? 'comfortable' : 'compact', (v) => { U.dens = v; save(); }), h('div', { class: 'hub-muted hub-small', text: 'Applies to every page' })),
      h('div', { class: 'hub-hm-dg row' }, h('div', null, h('b', { text: 'Show section descriptions' }), h('div', { class: 'hub-muted hub-small', text: 'A line under each title saying what it is' })), sw(L.desc, 'Show section descriptions', () => { L.desc = !L.desc; save(); }, 'Add a one-line explanation under every section title')),
      group('Accent', swatches)),
    h('div', { class: 'ft' }, h('button', Object.assign({ class: 'hub-btn', onclick: () => { delete U.layout.home; save(); } }, tip('Back to the default sections, order, columns and colour')), ico('refresh'), 'Reset'),
      h('button', { class: 'hub-btn pri', text: 'Done', onclick: () => { U.hmOpen = false; U.hmEdit = false; P.saveUi(); P.refresh(); } })));
}
