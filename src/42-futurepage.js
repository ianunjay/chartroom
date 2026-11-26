/* ---------- Future me: the page, its place in the nav, Home and Needs you today ----------
   "Write notes for your future self, not for an audience." The page gathers what helps the person you will be: a letter to yourself, the
   decisions to look back on, things to ask people, the notes closest to finished, the lessons you collected, footprints of past days and
   your year in sentences. Sections are a registry, so Customize can hide or move them. */
const FUTURE_REG = [
  { id: 'letter', label: 'Letter to future me', span: 'w6', tip: 'Write to the person you will be and choose the day it comes back: 1 month, 6 months, 1 year or a day you pick. It returns on Home under From past you, in Needs you today and here.', build: (B) => letterComposer(B) },
  { id: 'arrived', label: 'A letter has arrived', span: 'w6', tip: 'Letters whose day has come. Reply creates a new note that quotes the letter; Keep files it away. Your notes are not edited.', build: (B) => arrivedSection(B) },
  { id: 'decisions', label: 'Looking back', span: 'w6', tip: 'Decisions and opinions with a day to look back. Chartroom asks when the day comes (do I still hold this?), and keeps your answer after you confirm.', build: (B) => lookbackSection(B) },
  { id: 'ask', label: 'Ask about', span: 'w6', tip: 'Things to ask each person next time, the same lines you keep on People. They show on Home when the person is due.', build: (B) => askSection(B) },
  { id: 'finish', label: 'Finish this note', span: 'w6', tip: 'Four checks for a finished note: the title is a claim, one summary line, two links, a category. Shows the notes closest to done.', build: (B) => finishSection(B) },
  { id: 'lessons', label: 'Lessons', span: 'w6', tip: 'The line you wrote under "What did I learn this week?" in each guided review, searchable, each with a link to its review note.', build: (B) => lessonsSection(B) },
  { id: 'footprints', label: 'What was I thinking?', span: 'w6', tip: 'Small notes about past days, saved when you close the day and tick Save a footprint.', build: (B) => footprintsSection(B) },
  { id: 'year', label: 'Year in sentences', span: 'w6', tip: 'One sentence for each month, next to your monthly letters, saved as one new note. Offered in December and available any time.', build: (B) => yearSection(B) }
];
function pageFuture(B) {
  const p = h('div', { class: 'hub-page hub-futurepage' });
  p.append(h('div', { class: 'hub-top' }, h('div', null, h('div', { class: 'hub-eyebrow', text: 'Notes for the person you will be, and the person you are' }), h('h1', { class: 'hub-title', text: 'Future me' })),
    h('div', { class: 'hub-actions' }, v8pBtn('future'))));
  p.append(h('div', { class: 'hub-pull', 'data-tip': 'How this page treats your notes' }, h('b', { text: 'Write notes for your future self, not for an audience. ' }), 'These help future you find, trust and continue what you wrote. Nothing here edits your notes: letters and decisions are new notes Chartroom makes in your own folders, finished days sit in Chartroom Hub/Finished.md, and only the notes it made are ever given properties.'));
  const grid = renderSections('future', FUTURE_REG, B, null, 'grid');
  /* A letter that has arrived is the high-value moment, so it goes above the composer (unless you moved it yourself below). */
  const arr = grid.querySelector('[data-sec="arrived"]'), lt = grid.querySelector('[data-sec="letter"]');
  if (arr && lt && arrivedLetters().length && grid.children && Array.prototype.indexOf.call(grid.children, arr) > Array.prototype.indexOf.call(grid.children, lt)) grid.insertBefore(arr, grid.firstChild);
  grid.replaceChildren(...masonryRuns(Array.from(grid.children), 2, 'hub-fut', (b) => b.classList.contains('w12')));
  p.append(grid);
  return p;
}
(function addFuturePage() {
  const at = PAGE_DEFS.findIndex((x) => x[0] === 'review');
  PAGE_DEFS.splice(at + 1, 0, ['future', 'Future me', 'clock', 'butter', 'Look back']);
  PAGE_FN.future = pageFuture;
  Object.assign(PAGE_ALIAS, { futureme: ['future', 'letter'], letters: ['future', 'letter'], decisions: ['future', 'decisions'], lessons: ['future', 'lessons'], footprints: ['future', 'footprints'] }); /* old and short names keep landing on the page */
  const hi = HOME_REG.findIndex((r) => r.id === 'today');
  HOME_REG.splice(hi + 1, 0, { id: 'fromyou', label: 'From past you', col: 'top', tip: 'Letters you sealed for yourself whose day has come, with Reply and Keep. Hidden when there is nothing to show.', build: (B) => homeFromPastSection(B) });
  HOME_PRESETS.find((p) => p.id === 'everything').order = HOME_REG.map((r) => r.id);
})();

/* Needs you today: a letter that has arrived, a decision to look back at, and in December the year in sentences. */
STEP_SOURCES.push((B) => {
  const out = [];
  arrivedLetters().slice(0, 2).forEach((l) => out.push({ id: 'ltr:' + l.id, icon: 'inbox', hue: 'butter', title: 'A letter from past you has arrived', sub: 'Written ' + rel(l.made) + ': "' + clip(l.text.replace(/\s+/g, ' '), 60) + '"', cta: 'Read it', tip: 'Opens the Future me page, where you can reply to the letter or keep it', run: () => B.go('future'), pri: 66 }));
  q6TodayRows(B).forEach((r) => out.push(r)); /* one row for everything with a look-back day that has come (decisions and opinions) */
  if (yearOffered()) out.push({ id: 'yis:' + D(todayKey()).getFullYear(), icon: 'calendar', hue: 'butter', title: 'Write your year in sentences', sub: 'It is December. One sentence for each month, next to your monthly letters.', cta: 'Start', tip: 'Opens twelve lines and saves one new note', run: () => new YearModal(P.app).open(), pri: 35 });
  return out;
});

TIPS.push(
  { sel: '.hub-nav a[data-page="future"]', tip: 'Letters to yourself, decisions to look back on, notes to finish, lessons and footprints: things for the person you will be.' },
  { sel: '.hub-letter .hub-ltr', tip: 'A letter you sealed for yourself. Only you see it, and it is a note in your Letters folder.' },
  { sel: '.hub-ltrow', tip: 'A sealed letter, waiting for its day' }, { sel: '.hub-ltrwhen .hub-seg', tip: 'When the letter comes back' },
  { sel: '.hub-dec', tip: 'A decision you logged, with why and the options you weighed' }, { sel: '.hub-declist .hub-sub3', tip: 'Decisions you have already looked back on' },
  { sel: '.hub-askrow .nm', tip: 'Open this person\'s note' }, { sel: '.hub-askrow .hub-pring2', tip: 'Initial of the name' },
  { sel: '.hub-finrow', tip: 'A note near done, with its four checks' }, { sel: '.hub-findots i', tip: 'One of the four checks' }, { sel: '.hub-fcheck', tip: 'One of the four checks for a finished note' },
  { sel: '.hub-lsn', tip: 'A lesson from one weekly review' }, { sel: '.hub-fprow', tip: 'A footprint of one day' }, { sel: '.hub-yisrow b', tip: 'One month of the year' },
  { sel: '.hub-fpoffer', tip: 'Optional. One small new note about today, saved in your Footprints folder.' },
  { sel: '.hub-replybtn', tip: 'Creates one new note that links back to this one. The old note is never edited.' }
);
