/* ---------- vault data: notes, the inbox note, the ready note ----------
   Notes are read from Obsidian's metadata cache. Writes go through the official APIs
   (processFrontMatter, vault.process). Status is written as a list of [[wikilinks]]. */
let STATUS_ORDER = ['Inbox', 'Backlog', 'In progress', 'Done'];
let STATUS_HUE = {};
function applyStatuses(str) {
  const list = csv(str);
  STATUS_ORDER = list.length ? list : ['Inbox', 'Backlog', 'In progress', 'Done'];
  STATUS_HUE = {};
  STATUS_ORDER.forEach((s, i) => { STATUS_HUE[s] = HUE_LIST[i % HUE_LIST.length]; });
}
/* A status that means "finished". Your own list wins; otherwise common names, or the last status. */
const DONE_WORDS = /^(done|complete|completed|published|finished|shipped|closed|archived|cancelled|canceled|dropped)$/i;
function isDoneStatus(s) {
  if (!s) return false;
  const own = csv(P.settings.doneStatuses);
  if (own.length) return own.some((x) => x.toLowerCase() === s.toLowerCase());
  return DONE_WORDS.test(s) || (STATUS_ORDER.length > 2 && s === STATUS_ORDER[STATUS_ORDER.length - 1]);
}
/* Read-only mode (on by default; a setting in Basic, Essentials): when on, Chartroom never changes an existing note. Notes in the practice folder are Chartroom's own. */
class ReadOnlyError extends Error {}
/* Only notes Chartroom itself made for the practice area (in Life/Practice/, tagged hub-practice) are exempt. A folder of your own called Practice is not. */
const isPractice = (n) => !!(n && n.path && n.path.indexOf(PRACTICE_DIR + '/') === 0 && (n.tg || []).indexOf('hub-practice') >= 0);
function guardWrite(n) {
  if (!P.settings.readOnly || isPractice(n)) return;
  toast('Read-only mode is on, so Chartroom left "' + (n ? n.t : 'the note') + '" alone. Read-only mode is on by default. Turn it off in Settings, Chartroom, when you want Chartroom to change your notes.');
  throw new ReadOnlyError('read-only');
}
/* Undo writes to an existing note too, so it honours Read-only mode the same way. */
function undoBlocked(n) {
  if (!P.settings.readOnly || isPractice(n)) return false;
  toast('Read-only mode is on, so Undo left "' + (n ? n.t : 'the note') + '" alone.');
  return true;
}
const CAT_HUE = { Work: 'teal', Thoughts: 'sky', Journal: 'butter', Ideas: 'rose', Projects: 'sage', Posts: 'rose', Meetings: 'teal', Clippings: 'stone', Knowledge: 'sky', Experiences: 'butter', Evergreen: 'sage', People: 'butter', Products: 'sage', Plans: 'butter', Events: 'teal', Media: 'rose', Places: 'sage', Food: 'rose', Content: 'rose' };
const hueCat = (c) => CAT_HUE[c] || (c ? hashHue(c) : 'stone');
const ENERGY = { low: 1, med: 2, medium: 2, high: 3 };
/* Frontmatter keys that already have a built-in column; everything else is available as "x:key". */
const SKIP_X = ['categories', 'status', 'type', 'topics', 'org', 'people', 'created', 'modified', 'tags', 'tag', 'cssclasses', 'cssclass', 'aliases', 'alias', 'position', 'publish', 'permalink'];
/* One shared rule: Practice/ notes are Learn-tab scaffolding, not knowledge. Hidden everywhere except Learn unless Settings > Show practice notes everywhere is on. */
const isWorkingNote = (path) => !!path && (P.settings.showPractice || String(path).indexOf(PRACTICE_DIR + '/') !== 0);
const inFolder = (n, folder) => !!folder && (n.path.startsWith(folder.replace(/\/$/, '') + '/'));

class Store {
  constructor(app, settings) { this.app = app; this.getSettings = settings; this._n = null; this.inbox = []; this.tasks = []; }
  get s() { return this.getSettings(); }
  invalidate() { this._n = null; }

  notes() {
    if (this._n) return this._n;
    const S = this.s;
    const ex = (S.excludeFolders || []).concat([S.folder]).filter(Boolean).map((x) => x.replace(/\/$/, '') + '/');
    const sys = [S.inboxPath, S.readyPath, S.archivePath];
    const ignore = csv(S.ignoreCategories), wtKey = (S.workTypeProp || '').trim();
    const skip = SKIP_X.concat(wtKey ? [wtKey] : []);
    const out = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (sys.indexOf(f.path) >= 0 || !isWorkingNote(f.path) || ex.some((e) => f.path.startsWith(e))) continue;
      const cache = this.app.metadataCache.getFileCache(f) || {};
      const fm = cache.frontmatter || {};
      const cats = toList(fm.categories);
      const top = f.path.indexOf('/') > 0 ? f.path.split('/')[0] : '';
      const x = {};
      Object.keys(fm).forEach((k) => {
        if (skip.indexOf(k) >= 0) return;
        const v = fm[k];
        if (v == null || typeof v === 'object' && !Array.isArray(v)) return;
        const l = toList(Array.isArray(v) ? v.map((e) => (typeof e === 'object' ? '' : typeof e === 'boolean' ? (e ? 'yes' : 'no') : e)) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v);
        if (l.length) x[k] = l.map(String);
      });
      out.push({
        file: f, t: f.basename, path: f.path, f: top, c: cats,
        pc: cats.find((c) => ignore.indexOf(c) < 0) || cats[0] || '',
        s: toList(fm.status)[0] || '', ty: toList(fm.type), tp: toList(fm.topics), org: toList(fm.org),
        pe: toList(fm.people), wt: wtKey ? toList(fm[wtKey]) : [], x,
        tg: (getAllTags(cache) || []).map((t) => t.replace(/^#/, '')),
        cr: dateOf(fm.created, f.stat && f.stat.ctime), md: dateOf(fm.modified, f.stat && f.stat.mtime)
      });
    }
    this._n = out;
    if (typeof g1Derive === 'function') g1Derive(out); /* derived ratings, never written to notes */
    return out;
  }

  fileAt(path) { const f = this.app.vault.getAbstractFileByPath(normalizePath(path)); return f && f.extension ? f : null; }
  async load() {
    this.inbox = await this.readInbox();
    const prev = this.tasks, was = new Set(prev.filter((t) => !t.done).map((t) => t.text));
    this.tasks = await this.readReady();
    /* a task ticked in the note itself still counts as done this week */
    if (prev.length) this.tasks.forEach((t) => { if (t.done && was.has(t.text)) P.logDone(t.text); });
  }

  /* The inbox note: every top-level "- " bullet is one capture. */
  async readInbox() {
    const f = this.fileAt(this.s.inboxPath);
    if (!f) return [];
    const lines = (await this.app.vault.cachedRead(f)).split('\n'), out = [];
    let fm = false;
    lines.forEach((ln, i) => {
      if (i === 0 && ln.trim() === '---') { fm = true; return; }
      if (fm) { if (ln.trim() === '---') fm = false; return; }
      const m = /^- (.+)$/.exec(ln);
      if (!m) return;
      const d = /^(\d{4}-\d{2}-\d{2})\s+(.*)$/.exec(m[1]);
      out.push({ line: ln, raw: m[1], date: d ? d[1] : '', text: d ? d[2] : m[1] });
    });
    return out;
  }
  /* The ready note: "- [ ] text [min:: 30] [energy:: med] #tag" plus an optional indented "- Start:" line. */
  async readReady() {
    const f = this.fileAt(this.s.readyPath);
    if (!f) return [];
    const lines = (await this.app.vault.cachedRead(f)).split('\n'), tasks = [];
    let section = '';
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i], h2 = /^##\s+(.*)$/.exec(ln);
      if (h2) { section = h2[1].replace(/\s*\(.*\)\s*$/, '').trim(); continue; }
      const m = /^- \[( |x|X)\]\s+(.*)$/.exec(ln);
      if (!m) continue;
      let body = m[2]; const meta = {}, tags = [];
      body = body.replace(/\[(\w+)::\s*([^\]]*)\]/g, (_, k, v) => { meta[k] = v.trim(); return ''; });
      body = body.replace(/(^|\s)#([\w-]+)/g, (_, sp, t) => { tags.push(t); return sp; });
      const sm = /^\s+- (?:Start|Next):\s*(.*)$/i.exec(lines[i + 1] || '');
      tasks.push({
        line: ln, done: m[1] !== ' ', text: body.replace(/\s+/g, ' ').trim(), min: Number(meta.min) || 30,
        pri: ({ high: 3, medium: 2, med: 2, low: 1 })[(meta.priority || '').toLowerCase()] || 0, energy: ENERGY[(meta.energy || '').toLowerCase()] || 1, due: /^\d{4}-\d{2}-\d{2}/.test(meta.due || '') ? meta.due.slice(0, 10) : '', tags,
        project: tags.filter((t) => t !== 'prep')[0] || 'prep', prep: tags.indexOf('prep') >= 0, start: sm ? sm[1] : '', section
      });
    }
    return tasks;
  }

  async ensureFile(path, initial) {
    let f = this.fileAt(path);
    if (!f) {
      const p = normalizePath(path), dir = p.indexOf('/') > 0 ? p.slice(0, p.lastIndexOf('/')) : '';
      if (dir && !this.app.vault.getAbstractFileByPath(dir)) { try { await this.app.vault.createFolder(dir); } catch (e) { /* already there */ } }
      f = await this.app.vault.create(p, initial);
    }
    return f;
  }
  async appendInbox(text) {
    const f = await this.ensureFile(this.s.inboxPath, '---\ntags:\n  - inbox\n---\n');
    const line = '- ' + todayKey() + ' ' + text.trim().replace(/\s*\n\s*/g, ' ');
    await this.app.vault.process(f, (d) => d.replace(/\s*$/, '\n') + line + '\n');
    await this.load();
    P.learn('capture');
    return line;
  }
  async removeLine(path, line) {
    const f = this.fileAt(path);
    if (!f) return;
    await this.app.vault.process(f, (d) => { const ls = d.split('\n'), i = ls.indexOf(line); if (i >= 0) ls.splice(i, 1); return ls.join('\n'); });
  }
  async archiveInboxItem(item) {
    const a = await this.ensureFile(this.s.archivePath, '---\ntags:\n  - inbox\n---\n');
    await this.removeLine(this.s.inboxPath, item.line);
    await this.app.vault.process(a, (d) => d.replace(/\s*$/, '\n') + '- ' + item.raw + '\n');
    await this.load();
    if (typeof b1Last === 'function') b1Last(this.s.archivePath, null);
    return async () => { await this.removeLine(this.s.archivePath, '- ' + item.raw); await this.appendRaw(this.s.inboxPath, item.line); };
  }
  async appendRaw(path, line) {
    const f = await this.ensureFile(path, '');
    await this.app.vault.process(f, (d) => d.replace(/\s*$/, '\n') + line + '\n');
    await this.load();
  }
  async removeInboxItem(item) { await this.removeLine(this.s.inboxPath, item.line); await this.load(); return async () => { await this.appendRaw(this.s.inboxPath, item.line); }; }

  /* Add a task under "## section" in the ready note (created if missing). */
  async addTask(t) {
    const f = await this.ensureFile(this.s.readyPath, '---\ntags:\n  - tasks\n---\n');
    const one = (s) => String(s).replace(/\s*\n\s*/g, ' ').trim();
    let line = '- [ ] ' + one(t.text);
    if (t.min) line += ' [min:: ' + t.min + ']';
    if (t.energy) line += ' [energy:: ' + t.energy + ']';
    if (t.pri) line += ' [priority:: ' + t.pri + ']';
    if (t.due) line += ' [due:: ' + t.due + ']';
    Object.keys(t.fields || {}).forEach((k) => { line += ' [' + k + ':: ' + t.fields[k] + ']'; }); /* v8c: extra inline fields typed as key:value in the capture composer */
    if (t.tag) line += ' #' + t.tag;
    const block = [line].concat(t.start ? ['\t- Start: ' + one(t.start)] : []);
    const section = one(t.section || 'Prep') || 'Prep';
    await this.app.vault.process(f, (d) => {
      const ls = d.split('\n'), hi = ls.findIndex((x) => new RegExp('^##\\s+' + section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(x));
      if (hi < 0) return d.replace(/\s*$/, '\n') + '\n## ' + section + '\n\n' + block.join('\n') + '\n';
      let end = ls.length;
      for (let i = hi + 1; i < ls.length; i++) if (/^##\s/.test(ls[i])) { end = i; break; }
      while (end > hi + 1 && ls[end - 1].trim() === '') end--;
      ls.splice(end, 0, ...block);
      return ls.join('\n');
    });
    await this.load();
    if (typeof b1Last === 'function') b1Last(this.s.readyPath, null);
    return async () => { await this.removeLine(this.s.readyPath, line); await this.load(); };
  }
  async setTaskDone(task, done) {
    const f = this.fileAt(this.s.readyPath);
    if (!f) return null;
    const from = task.line, to = done ? from.replace('- [ ]', '- [x]') : from.replace(/- \[[xX]\]/, '- [ ]');
    await this.app.vault.process(f, (d) => { const ls = d.split('\n'), i = ls.indexOf(from); if (i >= 0) ls[i] = to; return ls.join('\n'); });
    task.line = to; task.done = done;
    if (done) { P.learn('done'); P.logDone(task.text); } else P.unlogDone(task.text);
    return async () => { await this.setTaskDone(task, !done); };
  }

  /* Replace (or add) the indented "Start:" / "Next:" line under a task. Used when you stop halfway. */
  async setTaskNext(task, text) {
    const f = this.fileAt(this.s.readyPath);
    if (!f) return null;
    let before = null, wrote = '';
    await this.app.vault.process(f, (d) => {
      const ls = d.split('\n'), i = ls.indexOf(task.line);
      if (i < 0) return d;
      const next = wrote = '\t- Next: ' + text.trim().replace(/\s*\n\s*/g, ' ');
      if (/^\s+- (?:Start|Next):/i.test(ls[i + 1] || '')) { before = ls[i + 1]; ls[i + 1] = next; } else { before = ''; ls.splice(i + 1, 0, next); }
      return ls.join('\n');
    });
    task.start = text.trim();
    return async () => {
      await this.app.vault.process(f, (d) => {
        const ls = d.split('\n'), i = ls.indexOf(task.line);
        if (i < 0 || before === null || ls[i + 1] !== wrote) return d;
        if (before) ls[i + 1] = before; else ls.splice(i + 1, 1);
        return ls.join('\n');
      });
    };
  }

  /* Note properties. The in-memory note is updated first so the UI is instant; the returned function undoes it. */
  async setProp(n, prop, values, local) {
    guardWrite(n);
    let prev, wrote;
    const old = { s: n.s, pc: n.pc, c: n.c.slice(), ty: n.ty.slice() };
    local();
    await this.app.fileManager.processFrontMatter(n.file, (fm) => {
      prev = fm[prop] === undefined ? undefined : JSON.parse(JSON.stringify(fm[prop]));
      if (!values.length) delete fm[prop]; else fm[prop] = values.map((v) => '[[' + c1Unlink(v) + ']]');
      wrote = JSON.stringify(fm[prop]);
    });
    /* Undo only if the property is still what Chartroom wrote, so a later edit of yours is never overwritten. */
    return async () => {
      if (undoBlocked(n)) return;
      let skipped = false;
      await this.app.fileManager.processFrontMatter(n.file, (fm) => { if (JSON.stringify(fm[prop]) !== wrote) { skipped = true; return; } if (prev === undefined) delete fm[prop]; else fm[prop] = prev; });
      if (skipped) toast('Not undone: "' + n.t + '" was changed since, and Chartroom leaves your newer edit alone.'); else Object.assign(n, old);
    };
  }
  setStatus(n, v) { return this.setProp(n, 'status', v ? [v] : [], () => { n.s = v || ''; n.md = todayKey(); }); }
  setCategory(n, v) { const rest = n.c.filter((x) => x !== n.pc && x !== v); return this.setProp(n, 'categories', [v].concat(rest), () => { n.pc = v; n.c = [v].concat(rest); }); }
  setType(n, v) { return this.setProp(n, 'type', [v], () => { n.ty = [v]; }); }
  /* Any other property: keeps whether the value was a list, a link or a number. */
  async setGeneric(n, prop, value) {
    if (typeof g1IsDerivedKey === 'function' && g1IsDerivedKey(prop)) { toast('That value is worked out by Chartroom and is not saved in notes.'); throw new ReadOnlyError('derived'); }
    guardWrite(n);
    let prev, wrote;
    const old = n.x[prop] ? n.x[prop].slice() : undefined;
    n.x[prop] = value ? [value].concat(old && old.length > 1 ? old.slice(1) : []) : []; if (!value) delete n.x[prop];
    await this.app.fileManager.processFrontMatter(n.file, (fm) => {
      const cur = fm[prop];
      prev = cur === undefined ? undefined : JSON.parse(JSON.stringify(cur));
      if (!value) { delete fm[prop]; wrote = JSON.stringify(fm[prop]); return; }
      const link = Array.isArray(cur) ? cur.some((x) => /^\[\[/.test(String(x))) : /^\[\[/.test(String(cur || ''));
      const out = typeof cur === 'number' && !isNaN(Number(value)) ? Number(value) : link ? '[[' + value + ']]' : value;
      fm[prop] = Array.isArray(cur) && cur.length > 1 ? [out].concat(cur.slice(1)) : Array.isArray(cur) || cur === undefined || cur === null ? [out] : out; /* a list keeps its other values: the board column is the first one */
      wrote = JSON.stringify(fm[prop]);
    });
    return async () => {
      if (undoBlocked(n)) return;
      let skipped = false;
      await this.app.fileManager.processFrontMatter(n.file, (fm) => { if (JSON.stringify(fm[prop]) !== wrote) { skipped = true; return; } if (prev === undefined) delete fm[prop]; else fm[prop] = prev; });
      if (skipped) toast('Not undone: "' + n.t + '" was changed since, and Chartroom leaves your newer edit alone.'); else if (old) n.x[prop] = old; else delete n.x[prop];
    };
  }

  async createNote({ title, category, status, body, folder, extra }) {
    const name = safeName(title), cf = cleanFolder(folder), dir = cf ? cf + '/' : '';
    if (dir && !this.app.vault.getAbstractFileByPath(dir.slice(0, -1))) { try { await this.app.vault.createFolder(dir.slice(0, -1)); } catch (e) { /* already there */ } }
    let path = normalizePath(dir + name + '.md'), i = 2;
    while (this.app.vault.getAbstractFileByPath(path)) path = normalizePath(dir + name + ' ' + (i++) + '.md');
    const fm = ['---'];
    if (category) fm.push('categories:', '  - "[[' + category + ']]"');
    if (status) fm.push('status:', '  - "[[' + status + ']]"');
    (extra || []).forEach((x) => fm.push(x));
    fm.push('created: ' + isoNow(), '---', '');
    let f = null;
    for (let tries = 0; !f; tries++) {
      try { f = await this.app.vault.create(path, fm.join('\n') + (body || '') + '\n'); }
      catch (e) { /* the name was taken after all (another case spelling on a case-insensitive disk, or a sync that just arrived): try the next free one, never replace */
        if (tries >= 20 || !/exist/i.test(String((e && e.message) || e))) throw e;
        do { path = normalizePath(dir + name + ' ' + (i++) + '.md'); } while (this.app.vault.getAbstractFileByPath(path));
      }
    }
    this.invalidate(); P.mine.add(f.path);
    P.learn('note');
    if (typeof b1Made === 'function') b1Made(f, { category }); /* b1: receipt list */
    return f;
  }
  async weeklyFile() {
    const S = this.s, date = todayKey(), path = normalizePath((S.weeklyPrefix || 'Weekly review') + ' ' + date + '.md');
    let f = this.app.vault.getAbstractFileByPath(path);
    if (!f) {
      const tpl = S.weeklyTemplate ? this.app.vault.getAbstractFileByPath(normalizePath(S.weeklyTemplate)) : null;
      const body = tpl ? (await this.app.vault.read(tpl)).replace(/\{\{date\}\}/g, date) : WEEKLY_BODY.replace(/\{\{date\}\}/g, date);
      f = await this.app.vault.create(path, body);
    }
    return f;
  }
  async openWeekly() {
    const f = await this.weeklyFile();
    P.learn('weekly');
    await this.app.workspace.getLeaf(false).openFile(f);
  }
  findNote(title) {
    const t = String(title || '').trim().toLowerCase(), ns = this.notes();
    return ns.find((n) => n.t.toLowerCase() === t) || ns.find((n) => n.t.toLowerCase().startsWith(t)) || null;
  }
}
