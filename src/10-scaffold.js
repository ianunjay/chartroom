/* ---------- starter notes: created only when missing, never overwritten ---------- */
const PAGE_NOTES = [['Home', 'home'], ['Capture', 'capture'], ['Write', 'write'], ['Tasks', 'tasks'], ['Search', 'search'], ['Library', 'library'], ['People', 'people'], ['Decide', 'decide'], ['Garden', 'garden'], ['Review', 'review'], ['Future me', 'future'], ['Assistant', 'assistant'], ['Learn', 'learn']];
const MODULE_NOTES = {
  'Inbox triage': { trigger: '/triage', run: 'Triage my inbox', reads: ['inbox', 'status:{first}', 'ready'], writes: ['ready', 'status', 'inbox'], model: 'balanced',
    body: 'You help sort an inbox.\n\nYou are given the lines in the inbox note, the notes whose status is the first status, and the current task queue.\n\nFor each item decide one of:\n- A task. Write one verb-first task that fits in 30 minutes. Add the minutes, an energy level, a short tag and a first step that takes 2 minutes.\n- A note to keep. Set its status to the second status (park it) or the third (worth thinking about now).\n- Archive. For an inbox line that is old or no longer matters.\n\nIf an item is unclear, say what you need to know instead of guessing. Do not invent facts about the notes.\nKeep the reply short: one line per decision, then the changes.\n' },
  'Weekly review': { trigger: '/weekly', run: 'Run this week\'s review', reads: ['inbox', 'ready', 'pipeline'], writes: ['ready'], model: 'balanced',
    body: 'Run a 30-minute weekly review as a short checklist: sweep, triage, prep.\n\nUse the inbox, the task queue and the notes that have a status.\n\n- Sweep: how many things are waiting in the inbox, and which are older than 3 weeks.\n- Triage: which notes in progress deserve a next step this week. Name at most two.\n- Prep: make sure there are at least 3 real tasks ready. Propose the missing ones.\n- Flag any task that looks stuck and suggest a 15-minute first step.\n\nKeep every answer short. Propose changes only when something is missing.\n' },
  'Ask my vault': { trigger: '/ask', run: '', reads: ['search', 'current'], writes: [], model: 'balanced',
    body: 'Answer only from the notes you are given.\n\nCite every source as a wikilink like [[Note title]]. If the notes do not say, say so plainly.\n\nNever guess dates, numbers or decisions. If two notes disagree, show both.\n' },
  'Plan my day': { trigger: '/plan', run: 'Plan my day', reads: ['ready', 'inbox'], writes: ['ready'], model: 'balanced',
    body: 'You plan the user\'s day from their real queue, deadlines and energy.\n\nYou are given the task queue, the inbox, tasks that have due dates, and the minutes and energy the user has right now.\n\n1. Pick at most five things for today, in the order to do them. Prefer tasks that are due or overdue, then tasks that fit the energy and time.\n2. Say in one line why each one made the list.\n3. If the queue is thin, propose up to three new tasks (verb first, with minutes, energy and a two-minute first step) taken from the inbox.\n4. Leave a gap. Do not fill every minute.\n\nOnly use what you were given. Do not invent tasks the user did not write.\n' },
  'Old lists': { trigger: '/lists', run: 'Which of these old tasks are still live?', reads: [], writes: ['ready'], model: 'balanced',
    body: 'You help the user rescue tasks from old to-do lists.\n\nYou are given unchecked boxes from notes that have not been touched for a while, with each note\'s title and last-modified date.\n\nDecide which tasks are probably still worth doing, which are stale or already done, and which need one question before deciding. Be strict: an item about a past event or date is stale.\n\nGive a short verdict per list, then propose at most ten live tasks to copy into the queue (verb first, minutes, energy, a first step). Do not propose anything stale.\n' },
  'Link judge': { trigger: '/links', run: 'Which of these links are worth making?', reads: [], writes: [], model: 'fast',
    body: 'You judge possible links between notes.\n\nYou are given places where one note names another note in plain text. For each pair say: link it, skip it, or maybe, with a one-line reason. Link only when the connection would help the user find or understand something later; skip coincidences of common words or titles used in a different sense.\n\nReply as a short list in the order you were given. Do not write anything to the vault.\n' },
  'Weekly reflection': { trigger: '/reflect', run: 'Draft my weekly reflection', reads: [], writes: ['note'], model: 'balanced',
    body: 'You help the user reflect on their week, from facts they did, not from guesses.\n\nYou are given a summary of what they finished, created and worked on, and their writing, reading and task habits.\n\nWrite a short reflection in the user\'s voice: what moved forward, what stalled, one pattern you notice, and one small thing to try next week. Keep it honest and kind, with no cheerleading and no lecture. About 150 words.\n\nIf the user asks you to save it, propose a note titled "Reflection <date>" with the text as its body.\n' },
  'Writing ideas': { trigger: '/ideas', run: 'Give me ways to continue this note', reads: [], writes: [], model: 'balanced',
    body: 'You help the user keep writing a note.\n\nYou are given the note, its properties and where the user stopped.\n\nGive exactly three different directions to continue, each as: a one-line angle, then the first sentence the user could write. Make them specific to what is on the page. Never write the whole piece for them, and do not rewrite what they already wrote.\n' },
  'Tidy suggestions': { trigger: '/tidy', run: 'Suggest properties for these notes', reads: [], writes: ['properties'], model: 'balanced',
    body: 'You suggest missing properties for notes.\n\nYou are given notes with no category or topics, an excerpt of each, and the categories and topics that already exist in the vault.\n\nFor each note, choose from the existing categories and topics. Only invent a new topic if nothing fits, and say so. Be conservative: skip a note rather than guess.\n\nPropose changes as prop operations. The user approves each one, so keep it to the ten best.\n' },
  'Meeting prep': { trigger: '/prep', run: 'Prep my next meeting', reads: [], writes: [], model: 'balanced',
    body: 'You prepare the user for a meeting or 1:1.\n\nYou are given recent meeting notes, open work tasks and notes that mention the person.\n\nGive: where things were left last time, what is open and relevant, three questions worth asking, and anything the user said they would do and may not have. Keep it to one screen. Quote note titles as [[wikilinks]]. If you are not given enough, say what is missing.\n' },
  'Idea sharpener': { trigger: '/sharpen', run: 'Pick one idea and sharpen it', reads: ['status:{third}', 'search'], writes: [], model: 'strong',
    body: 'Take one idea from the notes with the third status. If the user names one, use that.\n\nAsk the 3 questions that decide whether it is worth building. Then name the smallest next step that takes under an hour.\n\nBe direct. If the idea is not worth pursuing, say so and say why.\n' }
};
function listYaml(k, arr) { return arr.length ? k + ':\n' + arr.map((x) => '  - ' + x).join('\n') + '\n' : k + ': []\n'; }
function moduleText(m) {
  const st = STATUS_ORDER, fill = (s) => s.replace('{first}', st[0]).replace('{third}', st[2] || st[1] || st[0]);
  return '---\ntype: assistant-module\ntrigger: ' + m.trigger + '\n' + (m.run ? 'run: ' + m.run + '\n' : '') + listYaml('reads', m.reads.map(fill)) + listYaml('writes', m.writes) + 'approval: ' + (m.writes.length ? 'always ask' : 'read only') + '\nmodel: ' + m.model + '\n---\n' + m.body;
}
function baseTexts() {
  const S = P.settings, f = S.folder, wk = (S.workFolder || '').trim();
  const skip = "    - '!file.inFolder(\"Templates\")'\n    - '!file.inFolder(\"" + f + "\")'\n";
  const ord = (props) => props.map((p) => '      - ' + p).join('\n') + '\n';
  const out = {};
  out['Pipeline.base'] = 'filters:\n  and:\n' + skip + "    - '!status.isEmpty()'\nviews:\n  - type: kanban\n    name: Board\n    groupBy:\n      property: status\n      direction: ASC\n    order:\n" + ord(['file.name', 'categories', 'type', 'topics']) +
    '  - type: cards\n    name: Cards\n    order:\n' + ord(['file.name', 'status', 'categories', 'file.mtime']) + '    sort:\n      - property: file.mtime\n        direction: DESC\n' +
    '  - type: table\n    name: Table\n    order:\n' + ord(['file.name', 'status', 'categories', 'type', 'topics', 'file.mtime']) + '    sort:\n      - property: file.mtime\n        direction: DESC\n';
  if (wk) out['Work.base'] = 'filters:\n  and:\n    - \'file.inFolder("' + wk + '")\'\n    - \'file.ext == "md"\'\nviews:\n  - type: table\n    name: Table\n    order:\n' + ord(['file.name', 'file.mtime']) + '    sort:\n      - property: file.mtime\n        direction: DESC\n';
  out['Everything.base'] = 'filters:\n  and:\n    - \'file.ext == "md"\'\n' + skip + 'views:\n  - type: table\n    name: Table\n    order:\n' + ord(['file.name', 'categories', 'status', 'file.mtime']) + '    sort:\n      - property: file.mtime\n        direction: DESC\n';
  out['Calendar.base'] = 'filters:\n  and:\n    - \'file.ext == "md"\'\n' + skip + 'views:\n  - type: calendar\n    name: Created\n    startDate: note.created\n    weekStartDay: monday\n    order:\n      - file.name\n  - type: calendar\n    name: Modified\n    startDate: file.mtime\n    weekStartDay: monday\n    order:\n      - file.name\n';
  return out;
}
async function scaffoldVault() {
  const S = P.settings, f = S.folder, lang = P.manifest.id, made = [], app = P.app;
  const put = async (path, text) => {
    path = normalizePath(path);
    if (app.vault.getAbstractFileByPath(path)) return;
    const cut = path.lastIndexOf('/'), dir = cut > 0 ? path.slice(0, cut) : '';
    if (dir) { let acc = ''; for (const seg of dir.split('/')) { acc = acc ? acc + '/' + seg : seg; if (!app.vault.getAbstractFileByPath(acc)) { try { await app.vault.createFolder(acc); } catch (e) { /* exists */ } } } }
    try { await app.vault.create(path, text); made.push(path); } catch (e) { /* a note whose name differs only by capital letters is already there (macOS): leave it alone and carry on */ }
  };
  for (const [name, page] of PAGE_NOTES) {
    await put(f + '/' + name + '.md', '---\ncssclasses:\n  - hub-note\n---\n```' + lang + '\npage: ' + page + '\n```\n');
  }
  for (const name of Object.keys(MODULE_NOTES)) await put(S.modulesFolder + '/' + name + '.md', moduleText(MODULE_NOTES[name]));
  const bt = baseTexts();
  for (const name of Object.keys(bt)) await put(S.basesFolder + '/' + name, bt[name]);
  await put(S.inboxPath, '---\ntags:\n  - inbox\n---\nOne line per capture: the date, the thought, and one reason it matters.\n');
  await put(S.readyPath, '---\ntags:\n  - tasks\n---\nPrepared tasks. Order matters: higher means recommended first.\nA task looks like this, with an optional first step underneath:\n\n## Prep\n\n- [ ] Write down three things to try this week [min:: 15] [energy:: low] #prep\n\t- Start: open the inbox and read it once\n\n## Projects\n\n');
  P.store.invalidate(); await loadModules();
  return made;
}
