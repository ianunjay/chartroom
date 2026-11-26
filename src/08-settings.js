/* ---------- settings: provider, keys (Obsidian secret storage), models, and your conventions ---------- */
const WEEKLY_BODY = '---\ntags:\n  - weeklyreview\n---\n# Weekly review · {{date}}\n\nThirty minutes. Stop when the timer ends. Skipping a week is fine.\n\n## Sweep\n- [ ] Move loose thoughts into the inbox\n\n## Triage\n- [ ] Pick the 3 to 5 best inbox items\n- [ ] Archive anything that no longer matters\n\n## Prep\n- [ ] Turn the picked items into tasks in the queue\n- [ ] Delete tasks you have skipped twice\n';
const DEFAULT_SETTINGS = {
  schema: 2, userName: '',
  provider: 'anthropic',
  models: { anthropic: 'claude-sonnet-5-5', openai: 'gpt-6.1-terra', gemini: 'gemini-3.8-flash' },
  customModel: { anthropic: '', openai: '', gemini: '' },
  secretIds: { anthropic: 'hub-anthropic', openai: 'hub-openai', gemini: 'hub-gemini' }, customProviders: [], myModels: {},
  catalog: { anthropic: [], openai: [], gemini: [] }, catalogAt: {},
  folder: '', modulesFolder: '', basesFolder: '',
  inboxPath: 'Inbox.md', readyPath: 'Ready.md', archivePath: 'Inbox Archive.md', excludeFolders: ['Templates', 'Attachments'],
  statuses: 'Inbox, Backlog, In progress, Done', ignoreCategories: '',
  workFolder: '', workTemplate: '', workTypeProp: '', meetingPattern: 'meeting|1-1|1:1', weeklyTag: '',
  readLaterTag: 'to-read', readingFolder: '',
  captureKinds: 'Idea | Ideas | Inbox\nThought | Thoughts\nJournal | Journal\nMeeting | Meetings\nClipping | Clippings',
  weeklyPrefix: 'Weekly review', weeklyTemplate: '', customLenses: '', doneStatuses: '', readOnly: true, queueLimit: 15, linkOffer: true, takeaways: true, contentStages: '', readingLogPath: '', aiEverywhere: true, aiOff: [], aiAllow: { task: true, note: true, archive: true, status: true, prop: false, card: true }, aiStyle: 'balanced', aiInstructions: '', aiBudget: 30000, aiTitlesOnly: false, aiConfirm: false, pomoWork: 25, pomoBreak: 5, pomoLong: 15, pomoEvery: 4, tooltips: true, habits: true, habitBar: true, hiddenPages: [], showCoach: true, peopleType: 'Person', peopleFolder: '', reachGoal: 3, decisionsFolder: 'Decisions', footprintsFolder: 'Footprints', lettersFolder: 'Letters', logFolder: '', quotesPath: 'Quotes.md', footprintOffer: true, yearOffer: true
};

/* The settings tab has three levels. Basic is what most people touch once. Customize is for making it yours. Advanced is paths and
   conventions in detail. Groups fold away, and the search box finds any setting. Most conventions are detected from your vault, so
   you only edit what is wrong. */
const SET_GICONS = { Essentials: 'check', 'Assistant connection': 'spark', 'Your vault': 'layers', 'Pages and layout': 'board', 'Habits and focus': 'calcheck', Life: 'repeat', 'Assistant everywhere': 'spark', 'Where things live': 'compass', 'Sorting and review rules': 'filter', Models: 'cards', Maintenance: 'refresh', 'Navigation and editor': 'pen' };
const setGroupIcon = (t) => SET_GICONS[t] || 'sliders';
/* Section registry for P.openSettings(id): level (tab), group title, and an optional setting name to scroll to (substring match). */
const SETTINGS_SECTIONS = {
  essentials: { level: 'basic', group: 'Essentials' },
  assistant: { level: 'basic', group: 'Assistant connection', anchor: 'Provider' },
  'assistant-key': { level: 'basic', group: 'Assistant connection', anchor: 'API key' },
  vault: { level: 'more', group: 'Your vault' },
  work: { level: 'more', group: 'Your vault', anchor: 'Work folder' },
  reading: { level: 'more', group: 'Your vault', anchor: 'Reading folder' },
  people: { level: 'more', group: 'Your vault', anchor: 'People type' },
  pages: { level: 'more', group: 'Pages and layout' },
  layout: { level: 'more', group: 'Pages and layout', anchor: 'layouts' },
  home: { level: 'more', group: 'Pages and layout', anchor: 'Next-step strip' },
  habits: { level: 'more', group: 'Habits and focus', anchor: 'Habit tracking' },
  life: { level: 'more', group: 'Life' },
  'assistant-everywhere': { level: 'more', group: 'Assistant everywhere', anchor: 'Show assistant buttons' },
  backlinks: { level: 'more', group: 'Backlinks' },
  editor: { level: 'more', group: 'Navigation and editor' },
  paths: { level: 'adv', group: 'Where things live' },
  rules: { level: 'adv', group: 'Sorting and review rules' }, /* the id stays 'rules'; only the title changed */
  statuses: { level: 'more', group: 'Your vault', anchor: 'Statuses, in order' },
  readonly: { level: 'basic', group: 'Essentials', anchor: 'Read-only mode' },
  models: { level: 'adv', group: 'Models' },
  maintenance: { level: 'adv', group: 'Maintenance' }
};
class HubSettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  /* Jump to a section asked for by P.openSettings(id): switch to its level, unfold its group, scroll and flash it. Runs after display() has finished building. */
  applyPending() {
    const pl = this.plugin, id = pl._pendingSection; if (!id) return;
    const def = SETTINGS_SECTIONS[id]; pl._pendingSection = null; if (!def) return;
    const U = pl.ui, el = this.containerEl;
    if (U.setTab !== def.level) { U.setTab = def.level; pl.saveUi(); pl._pendingSection = id; this.display(); return; }
    const wrap = Array.from(el.querySelectorAll('.hub-sg')).find((g) => { const t = g.querySelector('.t'); return t && t.textContent === def.group; });
    if (!wrap) return;
    wrap.classList.remove('hidetab'); wrap.classList.add('open'); U.setOpen = U.setOpen || {}; U.setOpen[def.group] = true; pl.saveUi();
    const hd = wrap.querySelector('.hub-sgh'); if (hd) hd.setAttribute('aria-expanded', 'true');
    let target = wrap;
    if (def.anchor) { const a = def.anchor.toLowerCase(); const it = Array.from(wrap.querySelectorAll('.setting-item')).find((x) => { const n = x.querySelector('.setting-item-name'); return n && n.textContent.toLowerCase().indexOf(a) >= 0; }); if (it) target = it; }
    try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* older shells */ }
    target.classList.remove('hub-l6-flash'); void target.offsetWidth; target.classList.add('hub-l6-flash');
    window.setTimeout(() => target.classList.remove('hub-l6-flash'), 2200);
  }
  hide() { if (typeof v8sStopRec === 'function') v8sStopRec(); }
  display() {
    const el = this.containerEl, S = this.plugin.settings, pl = this.plugin, U = pl.ui;
    el.empty(); el.addClass('hub-settings');
    U.setTab = U.setTab || 'basic'; U.setOpen = U.setOpen || {};
    const apply = async () => { await pl.savePlugin(); pl.applySettings(); };
    const groups = [];
    const searchIn = h('input', { type: 'search', class: 'hub-setsearch', placeholder: 'Search settings', 'aria-label': 'Search settings' });
    const tabs = seg([{ v: 'basic', l: 'Basic' }, { v: 'more', l: 'Customize' }, { v: 'adv', l: 'Advanced' }], U.setTab, (v) => { U.setTab = v; pl.saveUi(); this.display(); });
    add(el, [h('div', { class: 'hub-sethead' }, h('label', { class: 'hub-as-sbox' }, ico('search'), searchIn), tabs), h('div', { class: 'setting-item-description hub-sethint', text: U.setTab === 'basic' ? 'The few things most people set once. Everything else works from your notes on its own.' : U.setTab === 'more' ? 'Make it yours: conventions, pages, habits and the assistant.' : 'Paths, rules and maintenance. You rarely need these.' })]);
    /* Basic tab: the three things worth doing first, using the same words as the settings below. Hidden while searching. */
    const first = U.setTab === 'basic' ? h('div', { class: 'hub-nc-first', role: 'group', 'aria-label': 'Do this first' }, h('div', { class: 'hub-nc-fh', text: 'Do this first' })) : null;
    if (first) {
      new Setting(first).setName('1. Detect settings from my vault').setDesc('Fills in statuses, folders and tags from your notes. You review it first, and it never changes your notes.').addButton((x) => x.setButtonText('Detect').onClick(() => new SetupModal(pl.app).open()));
      new Setting(first).setName('2. Check Statuses, in order').setDesc('These become the board columns, left to right. Detect guesses them; fix any that are wrong.').addButton((x) => x.setButtonText('Check').onClick(() => pl.openSettings('statuses')));
      new Setting(first).setName('3. Read-only mode').setDesc('On by default: Chartroom never edits an existing note while you get to know it. Turn it off when you want to drag cards, pick statuses and tick tasks from Chartroom.').addToggle((t) => t.setValue(!!S.readOnly).onChange(async (v) => { S.readOnly = v; await pl.savePlugin(); pl.refresh(); this.display(); }));
      el.append(first);
    }
    const group = (level, title, desc, build, openDefault) => {
      const wrap = h('div', { class: 'hub-sg', 'data-level': level }), bd = h('div', { class: 'hub-sgb' });
      const open = U.setOpen[title] !== undefined ? U.setOpen[title] : !!openDefault;
      const hd = h('button', { class: 'hub-sgh', 'aria-expanded': String(open), onclick: () => { const o = !wrap.classList.contains('open'); wrap.classList.toggle('open', o); hd.setAttribute('aria-expanded', String(o)); U.setOpen[title] = o; pl.saveUi(); } }, ico('chev', 'ch'), h('span', { class: 'hub-as-gi' }, ico(setGroupIcon(title))), h('span', { class: 't', text: title }), h('span', { class: 'd', text: desc }));
      wrap.classList.toggle('open', open); wrap.classList.toggle('hidetab', level !== U.setTab);
      add(wrap, [hd, bd]); build(bd); el.append(wrap); groups.push(wrap);
    };
    const text = (box, name, desc, key, ph) => { const auto = pl.inferred && pl.inferred.has(key); return new Setting(box).setName(name).setDesc(desc + (auto ? ' Auto-detected from your vault. Edit to override.' : '')).addText((t) => t.setPlaceholder(ph || '').setValue(S[key] || '').onChange(async (v) => { S[key] = v.trim(); pl.inferred.delete(key); U.cleared = (U.cleared || []).filter((x) => x !== key); if (!S[key] && INFERABLE.indexOf(key) >= 0) U.cleared.push(key); pl.saveUi(); pl.store.invalidate(); await apply(); })); };
    const chips = (box, name, desc, items, isOn, set) => {
      const st = new Setting(box).setName(name).setDesc(desc), row = h('div', { class: 'hub-chips hub-setchips' });
      items.forEach((it) => { const b = h('button', { class: 'hub-tgl' + (isOn(it.id) ? ' on' : ''), text: it.label, 'data-tip': it.tip || null, onclick: async () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); await set(it.id, on); } }); row.append(b); });
      st.controlEl.append(row); return st;
    };
    const toggle = (box, name, desc, get, set) => new Setting(box).setName(name).setDesc(desc).addToggle((t) => t.setValue(get()).onChange(async (v) => { await set(v); }));

    /* ===== BASIC ===== */
    group('basic', 'Essentials', 'Your name, safety, help', (b) => {
      new Setting(b).setName('Your name').setDesc('Optional. Lets the assistant address you properly.').addText((t) => t.setValue(S.userName || '').onChange(async (v) => { S.userName = v.trim(); await pl.savePlugin(); }));
      toggle(b, 'Read-only mode', 'On by default, so Chartroom never edits an existing note while you get to know it. It only writes its own files. Turn it off when you want to drag cards, pick statuses or tick tasks from Chartroom. Even then it changes one note at a time and every change has an Undo.', () => !!S.readOnly, async (v) => { S.readOnly = v; await pl.savePlugin(); pl.refresh(); });
      toggle(b, 'Show explanations on hover', 'Small explanations appear when you hover over or tab to anything specific to the plugin. Turn off once you know your way around.', () => S.tooltips !== false, async (v) => { S.tooltips = v; await pl.savePlugin(); hideTip(); pl.refresh(); });
      new Setting(b).setName('Detect settings from my vault').setDesc('Looks at your statuses, folders, tags and categories and fills in whatever is empty, so you do not have to. You review it before anything changes.').addButton((x) => x.setButtonText('Detect').onClick(() => new SetupModal(pl.app).open()));
      new Setting(b).setName('Take the tour').setDesc('Two minutes, pointing at the real buttons. Missions on the Learn page check themselves off.').addButton((x) => x.setButtonText('Start').onClick(() => { pl.startTour('grand'); }));
    }, true);
    group('basic', 'Assistant connection', 'Provider, key and default model', (b) => {
      b.append(h('p', { class: 'setting-item-description', text: 'Bring your own key. Keys are kept in Obsidian\'s secret storage, so they are not saved in your vault, not synced and not committed. Notes you share with the assistant are sent to the provider you choose.' }));
      new Setting(b).setName('Provider').setDesc('Which company\'s models the assistant calls.').addDropdown((d) => { Object.keys(PROVIDERS).forEach((k) => d.addOption(k, PROVIDERS[k].label)); d.setValue(S.provider).onChange(async (v) => { S.provider = v; await pl.savePlugin(); this.display(); }); });
      const k = S.provider, pv = PROVIDERS[k], rec = pv.models, mine = (S.catalog[k] || []).filter((m) => !rec.some((r) => r.id === m.id));
      if (pv.keyless) new Setting(b).setName(pv.label + ' key').setDesc('No key is needed for this provider.');
      else new Setting(b).setName(pv.label + ' API key').setDesc('Choose or create a secret. Get a key at ' + pv.keyHelp + '.').addComponent((c) => new SecretComponent(this.app, c).setValue(S.secretIds[k]).onChange(async (v) => { S.secretIds[k] = v || DEFAULT_SETTINGS.secretIds[k] || ('hub-custom-' + k.slice(7)); await pl.savePlugin(); }));
      new Setting(b).setName('Default model').setDesc('Used when a module does not name a model. You can also change the model from the chat itself.').addDropdown((d) => {
        rec.forEach((m) => d.addOption(m.id, m.label + ' · ' + m.note)); mine.forEach((m) => d.addOption(m.id, m.label + ' · from your account'));
        if (!rec.some((m) => m.id === S.models[k]) && !mine.some((m) => m.id === S.models[k])) d.addOption(S.models[k], S.models[k]);
        d.setValue(S.models[k]).onChange(async (v) => { S.models[k] = v; await pl.savePlugin(); });
      }).addButton((x) => x.setButtonText('Refresh list').onClick(async () => { try { x.setDisabled(true); S.catalog[k] = await listModels(k, pl.getKey(k)); S.catalogAt[k] = todayKey(); await pl.savePlugin(); new Notice('Found ' + S.catalog[k].length + ' models'); this.display(); } catch (e) { new Notice(e.message, 8000); x.setDisabled(false); } }));
      new Setting(b).setName('Test connection').setDesc('Sends one tiny message with the model your chat uses.').addButton((x) => x.setButtonText('Test').onClick(async () => {
        try { x.setDisabled(true); const r = await c1TestConnection(k, false); new Notice(c1TestLine(r, pv.label), 9000); } finally { x.setDisabled(false); }
      }));
      new Setting(b).setName('Your own providers and models').setDesc('Add OpenRouter, Groq, Mistral, a model on your own computer, or any service that speaks a common API. Each gets its own name, address, models and key.').addButton((x) => x.setButtonText('Add provider').onClick(() => new ProviderModal(this.app, { onDone: () => this.display() }).open()));
      (S.customProviders || []).forEach((c) => {
        const id = 'custom:' + c.id;
        new Setting(b).setName(c.label).setDesc(c.baseUrl + ' · ' + c.models.length + ' model' + (c.models.length === 1 ? '' : 's')).addButton((x) => x.setButtonText('Edit').onClick(() => new ProviderModal(this.app, { edit: c, onDone: () => this.display() }).open())).addButton((x) => x.setButtonText('Use').onClick(async () => { S.provider = id; await pl.savePlugin(); this.display(); }));
        if (!c.keyless) new Setting(b).setName(c.label + ' API key').setDesc('Choose or create a secret for this provider.').addComponent((cc) => new SecretComponent(this.app, cc).setValue(S.secretIds[id]).onChange(async (v) => { S.secretIds[id] = v || ('hub-custom-' + c.id); await pl.savePlugin(); }));
      });
      new Setting(b).setName('Add a model to ' + pv.label).setDesc('Any model id your provider accepts, as "model-id | Label". It appears in the model pickers.').addText((t) => t.setPlaceholder('model-id | Label').onChange((v) => { this._newModel = v; })).addButton((x) => x.setButtonText('Add').onClick(async () => { const n = await addMyModel(k, this._newModel || ''); if (n) { this._newModel = ''; this.display(); } else new Notice('Type a model id first'); }));
    }, true);

    /* ===== CUSTOMIZE ===== */
    group('more', 'Your vault', 'Statuses, folders and tags (auto-detected)', (b) => {
      text(b, 'Statuses, in order', 'Comma separated. These become the board columns, left to right. The first is your inbox status.', 'statuses', 'Inbox, Backlog, In progress, Done');
      text(b, 'Finished statuses', 'Notes with these statuses are never "stalled". Empty uses Done, Complete, Published and similar.', 'doneStatuses', 'Complete, Published');
      text(b, 'Work folder', 'A folder that gets its own Work page and lens. Leave empty to hide Work.', 'workFolder', 'Work');
      text(b, 'Weekly work note template', 'The note the "New weekly work note" button copies its properties from. Leave empty to look for a template with "work" in its name.', 'workTemplate', 'Templates/Weekly Work Template.md');
      text(b, 'Work type property', 'A property in the work folder, such as "client", used to group.', 'workTypeProp', 'WorkType');
      text(b, 'Reading folder', 'Notes in this folder join your reading list.', 'readingFolder', 'Clippings');
      text(b, 'Read-later tag', 'Notes with this tag join your reading list.', 'readLaterTag', 'to-read');
      text(b, 'Weekly list tag', 'Notes with this tag are listed on the Work page.', 'weeklyTag', 'weekly');
      text(b, 'People type', 'A note is a person when its type or category is this. Person and People both work. Comma separate several.', 'peopleType', 'Person');
      text(b, 'People folder', 'Notes in this folder are people too. Leave empty if you use a type or category.', 'peopleFolder', 'People');
    }, true);
    group('more', 'Pages and layout', 'What shows, and how it behaves', (b) => {
      new Setting(b).setName('Density').setDesc('Compact fits more on screen. Comfortable is roomier. Applies to every page.').addDropdown((d) => d.addOption('compact', 'Compact').addOption('comfortable', 'Comfortable').setValue(P.ui.dens === 'comfortable' ? 'comfortable' : 'compact').onChange((v) => { P.ui.dens = v; pl.saveUi(); pl.refresh(); }));
      chips(b, 'Pages in the sidebar', 'Turn pages you do not use off. They stay available from the command palette.', PAGE_DEFS.filter((pg) => pg[0] !== 'home').map((pg) => ({ id: pg[0], label: pg[1] })), (id) => (S.hiddenPages || []).indexOf(id) < 0, async (id, on) => { S.hiddenPages = (S.hiddenPages || []).filter((x) => x !== id); if (!on) S.hiddenPages.push(id); await pl.savePlugin(); pl.refresh(); });
      new Setting(b).setName('Dictation in Capture').setDesc('Which engine the Capture mic uses. Built-in is your device\'s own speech recognition (no key, but it may not work in desktop Obsidian). Gemini records and transcribes with your Gemini key. Automatic tries built-in first, then Gemini.').addDropdown((d) => { d.addOption('auto', 'Automatic (built-in, then Gemini)'); d.addOption('native', 'Built-in only'); d.addOption('gemini', 'Gemini only'); d.setValue(S.dictation === 'native' || S.dictation === 'gemini' ? S.dictation : 'auto').onChange(async (v) => { S.dictation = v; await pl.savePlugin(); }); });
      new Setting(b).setName('Clicking a note title opens').setDesc('A single click opens the Chartroom view of the note and a double click opens the note in Obsidian. A small pencil beside each title opens the note in Obsidian straight away. Cmd or Ctrl click opens it in a new tab.').addDropdown((d) => { d.addOption('auto', 'Chartroom view, double click for the note (recommended)'); d.addOption('note', 'Obsidian note, small eye for the Chartroom view'); d.setValue(S.noteTitleOpens === 'note' ? 'note' : 'auto').onChange(async (v) => { S.noteTitleOpens = v; await pl.savePlugin(); pl.refresh(); }); });
      toggle(b, 'Next-step strip on Home', 'One suggestion based on your vault: sort the inbox, prepare tasks, start the weekly review.', () => S.showCoach !== false, async (v) => { S.showCoach = v; await pl.savePlugin(); pl.refresh(); });
      toggle(b, 'Offer a footprint when I close the day', 'Adds an optional "Save a footprint" to Close the day on the Future me page: one small new note about what you wrote, finished and logged, and who you caught up with.', () => S.footprintOffer !== false, async (v) => { S.footprintOffer = v; await pl.savePlugin(); });
      toggle(b, 'Offer Year in sentences in December', 'In December, Needs you today and the Future me page suggest writing one sentence for each month. The button is always on the Future me page. The folders for Future me are under Advanced, Where things live.', () => S.yearOffer !== false, async (v) => { S.yearOffer = v; await pl.savePlugin(); pl.refresh(); });
      toggle(b, 'Notice for reminders at start', 'Once a day when Obsidian opens, show a notice if a reminder (remind property, event, birthday or due task) has entered its lead window. Coming up on Home always shows them.', () => S.remindNotice !== false, async (v) => { S.remindNotice = v; await pl.savePlugin(); });
      new Setting(b).setName('Home, Work, Stats and Write layouts').setDesc('Each of these pages has an Edit layout button for showing, hiding, moving and collapsing sections.').addButton((x) => x.setButtonText('Reset all layouts').onClick(async () => { P.ui.layout = {}; pl.saveUi(); pl.refresh(); new Notice('Layouts are back to default'); }));
    });
    group('more', 'Habits and focus', 'Goals, tracking and pomodoro', (b) => {
      toggle(b, 'Habit tracking', 'Counts words you write, time you read and tasks you finish, on this device only. Powers the rhythm strip, streaks and Stats.', () => S.habits !== false, async (v) => { S.habits = v; await pl.savePlugin(); habitBarTick(); pl.refresh(); });
      toggle(b, 'Writing counter in the status bar', 'Words written today against your goal.', () => S.habitBar !== false, async (v) => { S.habitBar = v; await pl.savePlugin(); habitBarTick(); });
      toggle(b, 'Offer links in new notes', 'After the plugin creates a note (a freewrite, a distilled idea, a review), suggest related notes to link inside that new note. Other notes are never touched.', () => S.linkOffer !== false, async (v) => { S.linkOffer = v; await pl.savePlugin(); });
      toggle(b, 'Ask for a takeaway when I mark something read', 'One sentence, logged in a Reading log note the plugin owns.', () => S.takeaways !== false, async (v) => { S.takeaways = v; await pl.savePlugin(); });
      const G = U.habit.goals, num = (t, key, ph) => t.setPlaceholder(ph).setValue(String(G[key])).onChange(async (v) => { const n = Math.round(Number(v)); if (n >= 1 && n <= 99999) { G[key] = n; pl.saveUi(); habitBarTick(); } });
      new Setting(b).setName('Daily goals').setDesc('Words to write, minutes to read, tasks to finish.').addText((t) => num(t, 'words', 'words')).addText((t) => num(t, 'read', 'minutes')).addText((t) => num(t, 'tasks', 'tasks'));
      new Setting(b).setName('Stats chart goal').setDesc('The dashed line on the bar charts in Stats. Habits goals follow the daily goals above; Average uses the bars on screen; Manual sets your own words-per-day line for Words written.').addDropdown((d) => d.addOption('habit', 'Habits goals').addOption('avg', 'Average').addOption('manual', 'Manual (words)').setValue(U.stats.goalSrc || 'habit').onChange((v) => { U.stats.goalSrc = v; pl.saveUi(); pl.refresh(); }))
        .addText((t) => t.setPlaceholder('words a day').setValue(U.stats.goalVal ? String(U.stats.goalVal) : '').onChange((v) => { const n = Math.round(Number(v)); U.stats.goalVal = n >= 1 && n <= 99999 ? n : 0; pl.saveUi(); }));
      new Setting(b).setName('Reach-out goal').setDesc('How many people to catch up with each week. Shown as the Reach out ring on Home.').addText((t) => t.setValue(String(S.reachGoal || 3)).onChange(async (v) => { const n = Math.round(Number(v)); if (n >= 1 && n <= 50) { S.reachGoal = n; await pl.savePlugin(); pl.refresh(); } }));
      const pn = (t, k) => t.setValue(String(S[k])).onChange(async (v) => { const n = Number(v); if (n >= 1 && n <= 180) { S[k] = n; await pl.savePlugin(); } });
      new Setting(b).setName('Pomodoro').setDesc('Work block, short break, long break (minutes), and blocks before a long break.').addText((t) => pn(t, 'pomoWork')).addText((t) => pn(t, 'pomoBreak')).addText((t) => pn(t, 'pomoLong')).addText((t) => pn(t, 'pomoEvery'));
    });
    group('more', 'Life', 'Goals, currency, budget and which parts of the Life page show', (b) => { if (typeof lpSettings === 'function') lpSettings(b, { Setting, toggle }); });
    group('more', 'Assistant everywhere', 'Buttons on pages, and what the assistant may do', (b) => {
      b.append(h('p', { class: 'setting-item-description', text: 'Pages get assistant buttons. Each runs a module note in your modules folder, so you can edit its prompt, what it reads and writes, and its model. Anything it proposes still waits for your approval.' }));
      toggle(b, 'Show assistant buttons on pages', 'Master switch. The chat in the sidebar still works when this is off.', () => S.aiEverywhere !== false, async (v) => { S.aiEverywhere = v; await pl.savePlugin(); pl.refresh(); });
      chips(b, 'Which buttons', 'Switch off the ones you do not want.', AI_ACTIONS.map((a) => ({ id: a.id, label: a.label, tip: a.tip })), (id) => (S.aiOff || []).indexOf(id) < 0, async (id, on) => { S.aiOff = (S.aiOff || []).filter((x) => x !== id); if (!on) S.aiOff.push(id); await pl.savePlugin(); pl.refresh(); });
      chips(b, 'What it may propose', 'A module can only propose what its own note asks for and what is allowed here. Editing existing notes also needs read-only mode off, and every change is ticked by you with an Undo.', [
        { id: 'task', label: 'Tasks', tip: 'Add tasks to your queue note' }, { id: 'note', label: 'New notes', tip: 'Create new notes; existing ones are not touched' }, { id: 'archive', label: 'Archive inbox lines', tip: 'Move a line to the inbox archive' },
        { id: 'status', label: 'Change status', tip: 'One note at a time, with Undo' }, { id: 'prop', label: 'Set properties', tip: 'Categories, topics or type. Up to ten per reply, each ticked by you' }], (id) => !!(S.aiAllow || {})[id], async (id, on) => { S.aiAllow = Object.assign({}, S.aiAllow, { [id]: on }); await pl.savePlugin(); });
      new Setting(b).setName('Answer style').setDesc('How the assistant words things.').addDropdown((d) => { d.addOption('brief', 'Brief'); d.addOption('balanced', 'Balanced'); d.addOption('detailed', 'Detailed'); d.setValue(S.aiStyle || 'balanced').onChange(async (v) => { S.aiStyle = v; await pl.savePlugin(); }); });
      new Setting(b).setName('Your instructions').setDesc('Added to every request, for example "Reply in British English".').addTextArea((t) => { t.setValue(S.aiInstructions || '').onChange(async (v) => { S.aiInstructions = v; await pl.savePlugin(); }); t.inputEl.rows = 3; });
      new Setting(b).setName('How much it can read').setDesc('The most note text sent with one request.').addDropdown((d) => { [['12000', 'Small'], ['30000', 'Medium'], ['60000', 'Large'], ['120000', 'Very large']].forEach(([v, l]) => d.addOption(v, l)); d.setValue(String(S.aiBudget || 30000)).onChange(async (v) => { S.aiBudget = Number(v); await pl.savePlugin(); }); });
      toggle(b, 'Hide note text from the assistant', 'Privacy mode: the assistant never sees the text inside your notes. It still sees titles, properties, and the inbox lines and tasks you ask it to work on.', () => !!S.aiTitlesOnly, async (v) => { S.aiTitlesOnly = v; await pl.savePlugin(); });
      toggle(b, 'Ask before sending', 'Shows which notes and how much text are about to be sent, and waits for you to confirm.', () => !!S.aiConfirm, async (v) => { S.aiConfirm = v; await pl.savePlugin(); });
    });

    /* ===== ADVANCED ===== */
    group('adv', 'Where things live', 'Paths and folders', (b) => {
      text(b, 'Dashboard folder', 'Where the pages, modules and bases are kept.', 'folder');
      text(b, 'Inbox note', 'One dated bullet per capture.', 'inboxPath');
      text(b, 'Queue note', 'The prepared task queue.', 'readyPath');
      text(b, 'Inbox archive note', 'Where old inbox lines go.', 'archivePath');
      text(b, 'Assistant modules folder', 'Each note here is a module: properties plus a prompt.', 'modulesFolder');
      text(b, 'Bases folder', 'Where the .base files are kept.', 'basesFolder');
      text(b, 'Decisions folder', 'New notes made by Log a decision are saved here. Empty uses Decisions.', 'decisionsFolder', 'Decisions');
      text(b, 'Footprints folder', 'The small note saved by Close the day, when you tick Save a footprint. Empty uses Life/Footprints.', 'footprintsFolder', 'Life/Footprints');
      text(b, 'Log folder', 'Where notes made on the Log tab are saved, unless a kind has its own folder. Empty saves them in the top folder of your vault.', 'logFolder', '');
      new Setting(b).setName('Rulebook note').setDesc('The note that explains your categories, types and topics. The Vault system page and the assistant read it. Empty uses "' + C1_RULES_DEFAULT + '". If the note is not found, a built-in copy is used and the Vault system page says so.').addText((t) => t.setPlaceholder(C1_RULES_DEFAULT).setValue(S.c1RulesNote || '').onChange(async (v) => { S.c1RulesNote = v.trim(); C1_BOOK = null; await pl.savePlugin(); }));
      text(b, 'Quotes note', 'The one note Chartroom owns for quotes you capture with quote: text, author. It is created the first time you use it.', 'quotesPath', 'Quotes.md');
      text(b, 'Letters folder', 'Where your monthly letters live. Year in sentences reads them and saves its new note here. Empty uses Life/Letters.', 'lettersFolder', 'Life/Letters');
      new Setting(b).setName('Show practice notes everywhere').setDesc('Off by default. Practice notes from the Learn tab are hidden from Weave, Garden, Review, Stats, Rediscover, On this day, search and counts; they live in Learn.').addToggle((t) => t.setValue(!!S.showPractice).onChange(async (v) => { S.showPractice = v; pl.store.invalidate(); P.weaveCache = null; await apply(); }));
      new Setting(b).setName('Hide these folders').setDesc('Comma separated. The dashboard folder is always hidden.').addText((t) => t.setValue((S.excludeFolders || []).join(', ')).onChange(async (v) => { S.excludeFolders = csv(v); pl.store.invalidate(); await apply(); }));
    });
    group('adv', 'Sorting and review rules', 'Categories, meetings, weekly review, lenses', (b) => {
      text(b, 'Ignore these categories', 'Skipped when picking a note\'s main category. Useful for an umbrella category on most notes.', 'ignoreCategories');
      new Setting(b).setName('Queue limit').setDesc('A nudge appears when your queue has more open tasks than this.').addText((t) => t.setValue(String(S.queueLimit || 15)).onChange(async (v) => { const n = Math.round(Number(v)); if (n >= 3 && n <= 200) { S.queueLimit = n; await pl.savePlugin(); } }));
      text(b, 'Content pipeline stages', 'Comma separated, first to last. Used on the Write page. Empty uses Idea, Script, Recorded, Edited, Posted.', 'contentStages', 'Idea, Script, Recorded, Edited, Posted');
      text(b, 'Reading log note', 'Where takeaways are logged. Empty uses a note in the dashboard folder.', 'readingLogPath', 'Reading log.md');
      text(b, 'Meeting pattern', 'A regular expression. Work notes whose title matches are listed as meetings.', 'meetingPattern');
      text(b, 'Weekly review note prefix', 'The weekly note is named like "Weekly review 2026-11-01".', 'weeklyPrefix');
      text(b, 'Weekly review template', 'A note to copy. {{date}} is replaced with today.', 'weeklyTemplate');
      new Setting(b).setName('Capture types').setDesc('One per line: Label | category | status (optional) | type (optional). Each becomes a button that creates a note.' + (pl.inferred.has('captureKinds') ? ' Auto-detected from your most used categories.' : '')).addTextArea((t) => { t.setValue(S.captureKinds || '').onChange(async (v) => { S.captureKinds = v; pl.inferred.delete('captureKinds'); await apply(); }); t.inputEl.rows = 5; });
      new Setting(b).setName('Custom lenses').setDesc('One per line: Name | folder:Path | tag:one,two | category:A,B | status:X | has:property.').addTextArea((t) => { t.setValue(S.customLenses || '').onChange(async (v) => { S.customLenses = v; await apply(); }); t.inputEl.rows = 4; });
    });
    group('adv', 'Models', 'Custom model ID', (b) => {
      const k = S.provider;
      new Setting(b).setName('Custom model ID').setDesc('Overrides the default model, for a model that is not listed yet.').addText((t) => t.setPlaceholder('A newer model ID').setValue(S.customModel[k] || '').onChange(async (v) => { S.customModel[k] = v.trim(); await pl.savePlugin(); }));
      if (S.catalogAt[k]) b.append(h('p', { class: 'setting-item-description', text: 'Model list last refreshed ' + S.catalogAt[k] + ': ' + (S.catalog[k] || []).length + ' models from your account.' }));
    });
    group('adv', 'Maintenance', 'Starter notes, reset, export and import', (b) => {
      new Setting(b).setName('Create starter notes').setDesc('Adds the page notes, assistant modules, bases and an inbox and queue note if missing. Never overwrites anything.').addButton((x) => x.setButtonText('Create').onClick(async () => { const made = await pl.scaffold(); new Notice(made.length ? 'Created ' + made.length + ' notes' : 'Everything is already there'); }));
      new Setting(b).setName('Reset mission progress').setDesc('Start the Learn missions over.').addButton((x) => x.setButtonText('Reset').onClick(() => { U.learn.done = {}; U.learn.tourDone = false; pl.saveUi(); pl.refresh(); new Notice('Missions reset'); }));
      new Setting(b).setName('Clear saved chats').setDesc('Removes the conversations the assistant remembers for each module.').addButton((x) => x.setButtonText('Clear').onClick(() => { U.chats = {}; pl.saveUi(); new Notice('Chats cleared'); }));
      new Setting(b).setName('Export settings').setDesc('Copies your settings (never your keys) as JSON.').addButton((x) => x.setButtonText('Copy').onClick(async () => { const out = Object.assign({}, S); delete out.secretIds; pl.inferred.forEach((kk) => { out[kk] = DEFAULT_SETTINGS[kk]; }); try { await navigator.clipboard.writeText(JSON.stringify(out, null, 2)); new Notice('Settings copied'); } catch (e) { new Notice('Could not copy here'); } }));
      new Setting(b).setName('Import settings').setDesc('Paste JSON you exported earlier. Existing values are replaced for the keys it contains.').addButton((x) => x.setButtonText('Paste').onClick(() => new AskModal(pl.app, { title: 'Paste settings JSON', placeholder: '{ "statuses": "..." }', cta: 'Import', onSubmit: async (v) => { try { const j = JSON.parse(v); Object.keys(j).forEach((kk) => { const d0 = DEFAULT_SETTINGS[kk], v0 = j[kk]; if (kk === 'secretIds' || !(kk in DEFAULT_SETTINGS) || typeof v0 !== typeof d0 || Array.isArray(v0) !== Array.isArray(d0) || v0 === null) return; /* a value of the wrong type would break pages that read it */ S[kk] = d0 && typeof d0 === 'object' && !Array.isArray(d0) ? Object.assign({}, d0, v0) : v0; pl.inferred.delete(kk); }); S.customProviders = cleanProviders(S.customProviders); syncProviders(S); await apply(); this.display(); new Notice('Settings imported'); } catch (e) { new Notice('That is not valid JSON'); } } }).open()));
    });

    /* search: shows every matching setting from every level */
    const doSearch = () => {
      const q = searchIn.value.trim().toLowerCase();
      if (first) first.classList.toggle('hub-hide', !!q);
      groups.forEach((g) => {
        const items = g.querySelectorAll('.setting-item'); let any = 0;
        items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().indexOf(q) >= 0; it.classList.toggle('hub-hide', !hit); if (hit) any++; });
        if (q) { g.classList.remove('hidetab'); g.classList.toggle('open', any > 0); g.classList.toggle('hub-hide', any === 0); }
        else { g.classList.remove('hub-hide'); g.classList.toggle('hidetab', g.getAttribute('data-level') !== U.setTab); g.classList.toggle('open', !!(U.setOpen[g.querySelector('.t').textContent])); }
      });
    };
    searchIn.addEventListener('input', doSearch);
    if (pl._pendingSection) window.setTimeout(() => { try { this.applyPending(); } catch (e) { console.error('settings jump', e); } }, 0);
  }
}
