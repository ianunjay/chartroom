/* ---------- setup: the plugin reads your vault instead of asking you ----------
   Statuses, finished statuses, work folder, reading list, tags and capture types are detected from your notes. Anything you have not set
   yourself follows the detection (and keeps following it). Anything you set is never overwritten. Only your own choices are saved. */
const INFERABLE = ['statuses', 'doneStatuses', 'workFolder', 'workTypeProp', 'readingFolder', 'readLaterTag', 'weeklyTag', 'meetingPattern', 'weeklyPrefix', 'weeklyTemplate', 'ignoreCategories', 'captureKinds', 'peopleFolder'];
const INFER_LABEL = { statuses: 'Statuses, in order', doneStatuses: 'Finished statuses', workFolder: 'Work folder', workTypeProp: 'Work type property', readingFolder: 'Reading folder', readLaterTag: 'Read-later tag', weeklyTag: 'Weekly list tag', meetingPattern: 'Meeting pattern', weeklyPrefix: 'Weekly review prefix', weeklyTemplate: 'Weekly review template', ignoreCategories: 'Ignored categories', captureKinds: 'Capture types', peopleFolder: 'People folder' };
const STATUS_FLOW = [/inbox|^new$|capture/i, /backlog|todo|to-do|later|someday|idea/i, /incubat|draft|plan|research/i, /progress|doing|active|wip|working|writing|review/i, /test|polish|edit/i, /complete|done|finish|ship|publish|launch|archiv/i];
const statusRank = (s) => { const i = STATUS_FLOW.findIndex((r) => r.test(s)); return i < 0 ? 2.5 : i; };
function detectConventions() {
  const ns = P.store.notes(), out = {}, count = (m, k) => { m[k] = (m[k] || 0) + 1; };
  const sc = {}, fc = {}, tc = {}, cc = {};
  ns.forEach((n) => { if (n.s) count(sc, n.s); if (n.f) count(fc, n.f); n.tg.forEach((t) => count(tc, t)); n.c.forEach((c) => count(cc, c)); });
  const names = Object.keys(sc);
  if (names.length >= 2) { names.sort((a, b) => statusRank(a) - statusRank(b) || sc[b] - sc[a]); out.statuses = names.join(', '); const dn = names.filter((x) => DONE_WORDS.test(x)); if (dn.length) out.doneStatuses = dn.join(', '); }
  const folders = Object.keys(fc).filter((f) => fc[f] >= 3), pickFolder = (re) => folders.filter((f) => re.test(f)).sort((a, b) => fc[b] - fc[a])[0];
  let work = pickFolder(/^(work|job|office|clients?|career|company|projects?)$/i);
  if (!work) {
    /* no folder is named like work, so look for the folder whose notes are meetings, people or clients */
    const score = {}, readF = pickFolder(/^(clippings?|reading|read|articles|web clips?|sources|saved)$/i);
    ns.forEach((n) => { if (!n.f || n.f === readF || !fc[n.f] || fc[n.f] < 3) return; score[n.f] = (score[n.f] || 0) + (/meeting|1-1|1:1|sync|standup|retro/i.test(n.t) ? 1 : 0) + (n.pe.length ? 1 : 0) + (n.org.length ? 1 : 0) + (n.c.some((c) => /^(work|job|clients?|projects?)$/i.test(c)) ? 2 : 0); });
    work = Object.keys(score).filter((f) => score[f] >= 3 && score[f] >= fc[f] * 0.4).sort((a, b) => score[b] - score[a])[0];
  }
  if (work) out.workFolder = work;
  const pf = Object.keys(fc).find((f) => /^(people|contacts)$/i.test(f)); if (pf) out.peopleFolder = pf;
  const read = pickFolder(/^(clippings?|reading|read|articles|web clips?|sources|saved)$/i); if (read) out.readingFolder = read;
  const tags = Object.keys(tc), rl = ['to-read', 'toread', 'read-later', 'readlater', 'to_read', 'unread'].find((t) => tc[t]); if (rl) out.readLaterTag = rl;
  const wk = tags.filter((t) => /week/i.test(t) && tc[t] >= 2).sort((a, b) => tc[b] - tc[a])[0]; if (wk) out.weeklyTag = wk;
  if (work) {
    const W = ns.filter((n) => n.f === work), keys = {};
    W.forEach((n) => Object.keys(n.x).forEach((k) => { (keys[k] = keys[k] || { n: 0, v: new Set() }).n++; n.x[k].forEach((v) => keys[k].v.add(v)); }));
    const best = Object.keys(keys).filter((k) => keys[k].v.size >= 2 && keys[k].v.size <= 12 && keys[k].n >= W.length * 0.4).sort((a, b) => keys[b].n - keys[a].n)[0];
    const wtk = ns.filter((n) => n.f === work && n.wt && n.wt.length).length; if (best && !wtk) out.workTypeProp = best;
  }
  const umbrella = Object.keys(cc).filter((c) => cc[c] > ns.length * 0.3); if (umbrella.length) out.ignoreCategories = umbrella.join(', ');
  const extra = ['sync', 'standup', 'retro', '1on1', 'catch-up', 'check-in'].filter((w) => ns.filter((n) => n.t.toLowerCase().indexOf(w) >= 0).length >= 2); if (extra.length) out.meetingPattern = 'meeting|1-1|1:1|' + extra.join('|');
  const stems = {}; P.app.vault.getMarkdownFiles().forEach((f) => { const m = /^(.+?)[ -]+\d{4}-\d{2}-\d{2}/.exec(f.basename); if (m && /week/i.test(m[1])) count(stems, m[1].trim()); });
  const stem = Object.keys(stems).sort((a, b) => stems[b] - stems[a])[0]; if (stem) out.weeklyPrefix = stem;
  const tpl = P.app.vault.getMarkdownFiles().find((f) => /template/i.test(f.path) && /week/i.test(f.basename)); if (tpl) out.weeklyTemplate = tpl.path;
  const ign = new Set(csv(out.ignoreCategories || '')), firstStatus = (out.statuses || '').split(',')[0].trim();
  const kinds = [], seenC = new Set(), label = (c) => c.replace(/ies$/i, 'y').replace(/s$/i, ''), line = (c) => label(c) + ' | ' + c + (/ideas?/i.test(c) && firstStatus ? ' | ' + firstStatus : '');
  /* keep the usual ones that exist in your vault, then add the categories you use most */
  DEFAULT_SETTINGS.captureKinds.split('\n').forEach((l) => { const c = (l.split('|')[1] || '').trim(); if (c && cc[c] && !seenC.has(c)) { kinds.push(line(c)); seenC.add(c); } });
  Object.keys(cc).filter((c) => !ign.has(c) && cc[c] >= 3 && !seenC.has(c) && !/^(work)$/i.test(c)).sort((a, b) => cc[b] - cc[a]).slice(0, Math.max(0, 6 - kinds.length)).forEach((c) => { kinds.push(line(c)); seenC.add(c); });
  if (kinds.length >= 2) out.captureKinds = kinds.join('\n');
  return out;
}
const isUnsetSetting = (k) => { const v = P.settings[k]; return v === undefined || v === '' || v === DEFAULT_SETTINGS[k] || (Array.isArray(v) && !v.length); };
/* Fills in every setting you have not set yourself. Re-runs on load, so a changed vault updates it. */
function inferSettings() {
  const det = detectConventions(), S = P.settings, next = new Set();
  INFERABLE.forEach((k) => { if (det[k] !== undefined && !(P.ui.cleared || []).includes(k) && (isUnsetSetting(k) || P.inferred.has(k))) { S[k] = det[k]; next.add(k); } });
  P.inferred.forEach((k) => { if (!next.has(k) && det[k] === undefined) S[k] = DEFAULT_SETTINGS[k]; });
  P.inferred = next;
  return det;
}
class SetupModal extends Modal {
  constructor(app) { super(app); }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek');
    const det = detectConventions(), S = P.settings, rows = INFERABLE.filter((k) => det[k] !== undefined);
    const checks = {};
    add(el, [h('h2', { text: 'What ' + NAME() + ' found in your vault' }), h('div', { class: 'hub-muted', text: rows.length ? 'Tick what you want to use. Your own choices are shown too, and left unchecked.' : 'Nothing to detect yet. Add a status, a work folder or a few tagged notes and try again.' }), h('div', { class: 'hub-faint hub-small hub-nc-detnote', text: 'Detect only changes ' + NAME() + ' settings, never your notes. It may add a category used on more than 30% of your notes to the "Ignore these categories" list, so it does not hide the rest. You can edit that list afterwards under Advanced, Sorting and review rules.' })]);
    const box = h('div', { class: 'hub-setup' });
    rows.forEach((k) => {
      const mine = !isUnsetSetting(k) && !P.inferred.has(k), same = String(S[k]) === String(det[k]);
      const cb = h('input', { type: 'checkbox', class: 'hub-cb', checked: !mine && !same ? true : null, disabled: same ? true : null, 'aria-label': INFER_LABEL[k] }); checks[k] = cb;
      box.append(h('label', { class: 'r' }, cb, h('div', { class: 'tx' }, h('b', { text: INFER_LABEL[k] }), h('div', { class: 'hub-small', text: det[k].split('\n').join(' · ') }), h('div', { class: 'hub-faint hub-small', text: same ? 'Already set' : mine ? 'You set: ' + String(S[k]).split('\n').join(' · ') : 'Currently: ' + (String(S[k]) || 'empty').split('\n').join(' · ') }))));
    });
    el.append(box);
    const starters = !P.app.vault.getAbstractFileByPath(S.folder + '/Home.md'), sc = h('input', { type: 'checkbox', class: 'hub-cb', checked: starters ? true : null, disabled: !starters ? true : null, 'aria-label': 'Create starter notes' });
    add(el, [starters ? h('label', { class: 'hub-setup r' }, sc, h('div', { class: 'tx' }, h('b', { text: 'Create the starter notes' }), h('div', { class: 'hub-faint hub-small', text: 'The pages, assistant modules and bases. Missing ones only; nothing is overwritten.' }))) : null,
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Apply', onclick: async () => {
        rows.forEach((k) => { if (checks[k].checked && !checks[k].disabled) { S[k] = det[k]; P.inferred.delete(k); } });
        if (P.ui.nc) P.ui.nc.w = 'done'; P.saveUi(); await P.savePlugin(); P.applySettings(); if (starters && sc.checked) await P.scaffold(); P.refresh(); this.close(); toast('Settings updated from your vault');
      } }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
  }
  onClose() { this.contentEl.empty(); }
}
