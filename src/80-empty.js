/* ---------- Empty states that say what the page reads (newcomer gap 8; class prefix hub-em-) ----------
   emptyNeeds({ page, reads: ['status'], files: ['Habits.md'], have: N, noun: 'notes', hint, extra }) -> element
   "This page reads `status`. You have 0 notes with it." plus a button that opens the bundled guide note
   "Vault Guide - How to write your notes for Chartroom" (or a friendly toast when that note is not in this vault).
   Nothing is written. hubFolder() is the one place that names the folder in messages (the setting, never a literal). */
const hubFolder = () => String((P.settings && P.settings.folder) || 'Chartroom Hub').replace(/\/+$/, '');
const GUIDE_TITLE = 'Vault Guide - How to write your notes for Chartroom';
/* One property of a note as a list of plain values, including the ones the index keeps under short names. */
function emVals(n, k) {
  const lk = String(k).toLowerCase();
  if (lk === 'categories' || lk === 'category') return n.c || [];
  if (lk === 'type') return n.ty || [];
  return noteVals(n, lk);
}
/* How many real notes (not Chartroom's own files) carry any of these properties with a value. */
function emNotesWith(names) {
  const ks = [].concat(names || []).map((x) => String(x).toLowerCase()).filter(Boolean);
  if (!ks.length) return 0;
  return P.store.notes().filter((n) => !isOwnFile(n.path) && ks.some((k) => emVals(n, k).length > 0)).length;
}
function emGuideFile() {
  const files = P.app.vault.getMarkdownFiles();
  return files.find((f) => f.basename === GUIDE_TITLE) || files.find((f) => /^vault guide\b/i.test(f.basename)) || null;
}
function openVaultGuide() { ncOpenGuide(); } /* one opener for the guide note (79-newcomer.js) */
function emptyNeeds(o) {
  o = o || {};
  const reads = (o.reads || []).filter(Boolean), files = (o.files || []).filter(Boolean), noun = o.noun || 'notes';
  const have = typeof o.have === 'number' ? o.have : emNotesWith(reads);
  const sentence = [];
  if (reads.length) {
    sentence.push('This page reads ', ...reads.flatMap((r, i) => [h('code', { text: r }), i < reads.length - 2 ? ', ' : i === reads.length - 2 ? ' and ' : '']), '. ');
  }
  if (files.length) sentence.push((reads.length ? 'It also reads ' : 'This page reads '), ...files.flatMap((f, i) => [h('code', { text: f }), i < files.length - 2 ? ', ' : i === files.length - 2 ? ' and ' : '']), '. ');
  if (o.tail) sentence.push(o.tail); else sentence.push('You have ' + have + ' ' + (have === 1 ? noun.replace(/s$/, '') : noun) + (reads.length ? ' with ' + (reads.length === 1 ? 'it' : 'one of them') : ' so far') + '.');
  return h('div', { class: 'hub-em-box', role: 'note' },
    ico('compass'),
    h('div', { class: 'hub-em-tx' },
      o.title ? h('b', { class: 'hub-em-ti', text: o.title }) : null,
      h('p', { class: 'hub-em-line' }, sentence),
      o.hint ? h('p', { class: 'hub-muted hub-small hub-em-hint', text: o.hint }) : null,
      o.extra || null,
      h('div', { class: 'hub-chips hub-em-acts' },
        h('button', { type: 'button', class: 'hub-btn', 'data-tip': 'Opens the guide note that explains which properties to write and what each page reads. Nothing is changed.', onclick: openVaultGuide }, ico('book'), 'Open the Vault guide'),
        o.go ? h('button', { type: 'button', class: 'hub-btn flat', text: o.go[0], 'data-tip': o.go[2] || null, onclick: o.go[1] }) : null)));
}
/* Future me: wrapped here so its page can explain what it reads when no note is near finished. */
(function emFuture() {
  const orig = PAGE_FN.future; if (typeof orig !== 'function') return;
  PAGE_FN.future = function (B) {
    const p = orig.apply(this, arguments);
    try {
      if (typeof finishCandidates === 'function' && !finishCandidates().length && !arrivedLetters().length) {
        const pull = p.querySelector('.hub-pull');
        const box = emptyNeeds({ reads: ['categories', 'summary'], have: Math.min(emNotesWith(['categories']), emNotesWith(['summary'])), noun: 'notes', title: 'Nothing here yet',
          hint: 'Finish this note looks at notes of 30 words or more for a claim as the title, one summary line, two links and a category. Letters and Looking back fill in as you use them.' });
        if (pull && pull.nextSibling) p.insertBefore(box, pull.nextSibling); else p.append(box);
      }
    } catch (e) { /* the page works without the hint */ }
    return p;
  };
})();
