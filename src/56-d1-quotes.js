/* ---------- topics, source and mood on quotes ----------
   Where quotes live: (1) a [!quote] callout inside any note, (2) a note of type Quotes (the Quote template: attribution, source, topics),
   (3) the one Quotes note Chartroom owns. Topics stay in YOUR notes:
     a quote note keeps them in its own topics property;
     a callout keeps them as inline fields on its first line:  > [!quote] Cal Newport (topics:: focus, clarity) (source:: Deep Work) (mood:: calm)
   Tagging is one quote at a time, started by you, with Undo. P.ui.d1.quote = { topic, q } is only the filter you last used. */
const D1_NO_TOPIC = '__none';
function d1QuoteTopics(q) { return q.topics.length ? q.topics : q.kind === 'note' ? q.n.tp : []; }
function d1QuoteFilter(list) {
  const Q = d1().quote, s = String(Q.q || '').toLowerCase().trim();
  return list.filter((x) => {
    if (Q.topic && (Q.topic === D1_NO_TOPIC ? q1Has(x) : d1QuoteTopics(x).indexOf(Q.topic) < 0)) return false;
    if (Q.mood && x.mood !== Q.mood) return false;
    if (s && (x.text + ' ' + x.who + ' ' + x.src + ' ' + x.mood + ' ' + d1QuoteTopics(x).join(' ') + ' ' + x.n.t).toLowerCase().indexOf(s) < 0) return false;
    return true;
  });
}
const q1Has = (x) => d1QuoteTopics(x).length > 0;
function d1QuoteBar(all) {
  const Q = d1().quote, cnt = {}, moods = {}; all.forEach((x) => { const t = d1QuoteTopics(x); if (!t.length) cnt[D1_NO_TOPIC] = (cnt[D1_NO_TOPIC] || 0) + 1; t.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; }); if (x.mood) moods[x.mood] = (moods[x.mood] || 0) + 1; });
  const keys = Object.keys(cnt).filter((k) => k !== D1_NO_TOPIC).sort((a, b) => cnt[b] - cnt[a] || (a < b ? -1 : 1)), shown = keys.slice(0, 10), rest = keys.slice(10);
  if (Q.topic && Q.topic !== D1_NO_TOPIC && !cnt[Q.topic]) Q.topic = ''; if (Q.mood && !moods[Q.mood]) Q.mood = '';
  const set = (k, v) => { Q[k] = Q[k] === v ? '' : v; P.saveUi(); P.refresh(); };
  const search = h('label', { class: 'hub-search' }, ico('search'), h('input', { placeholder: 'Search quotes, authors, topics', value: Q.q || '', 'aria-label': 'Search quotes', onchange: (e) => { Q.q = e.target.value; P.saveUi(); P.refresh(); } }));
  const row = h('div', { class: 'hub-chips hub-gap2 hub-d1-qtopics', role: 'group', 'aria-label': 'Filter by topic' }, h('span', { class: 'hub-small hub-muted', text: 'Topic' }),
    shown.map((k) => h('button', { class: 'hub-tgl' + (Q.topic === k ? ' on' : ''), 'aria-pressed': String(Q.topic === k), text: k + ' ' + cnt[k], 'data-tip': 'Only quotes about ' + k, onclick: () => set('topic', k) })),
    cnt[D1_NO_TOPIC] ? h('button', { class: 'hub-tgl' + (Q.topic === D1_NO_TOPIC ? ' on' : ''), text: 'No topic ' + cnt[D1_NO_TOPIC], 'data-tip': 'Quotes with no topics yet. Use Add topics on a card.', onclick: () => set('topic', D1_NO_TOPIC) }) : null,
    rest.length ? h('select', { 'aria-label': 'More topics', 'data-tip': 'The rest of the topics', onchange: (e) => { if (e.target.value) { Q.topic = e.target.value; P.saveUi(); P.refresh(); } } }, h('option', { value: '', text: 'More topics…' }), rest.map((k) => h('option', { value: k, text: k + ' (' + cnt[k] + ')' }))) : null,
    Object.keys(moods).length ? h('span', { class: 'hub-small hub-muted hub-d1-sp', text: 'Mood' }) : null,
    Object.keys(moods).sort((a, b) => moods[b] - moods[a]).slice(0, 6).map((k) => h('button', { class: 'hub-tgl' + (Q.mood === k ? ' on' : ''), text: k + ' ' + moods[k], onclick: () => set('mood', k) })));
  return h('div', { class: 'hub-d1-qbar' }, search, row, h('div', { class: 'hub-muted hub-small', text: keys.length ? '' : 'No quote has a topic yet. Add topics with the Add topics button on a card, or write (topics:: a, b) on the callout line.' }));
}
function d1QuoteCard(x) {
  const own = x.topics.length ? x.topics : [], inh = own.length ? [] : d1QuoteTopics(x);
  return h('div', { class: 'hub-qcard' }, h('q', { text: x.text }),
    h('div', { class: 'hub-qfoot' }, h('b', { class: 'hub-qwho', text: x.who || 'Unknown author' }), x.src ? h('span', { class: 'hub-muted hub-small', text: 'in ' + x.src }) : null, h('span', { class: 'hub-muted hub-small', text: 'from' }),
      h('button', { class: 'hub-chip hub-qsrc', 'data-hue': 'sky', 'data-tip': 'Open the note this quote lives in', text: x.n.t, onclick: () => openNote(x.n) }),
      x.mood ? h('span', { class: 'hub-chip', 'data-hue': 'rose', 'data-tip': 'Mood, from (mood:: ...) on the quote', text: x.mood }) : null,
      own.concat(inh).map((t) => h('button', { class: 'hub-chip hub-d1-tp' + (inh.length ? ' inh' : ''), 'data-hue': 'butter', 'data-tip': inh.length ? 'Topic of the note, shown because the quote has none of its own. Click to filter.' : 'Click to filter by this topic', text: t, onclick: () => { d1().quote.topic = t; P.saveUi(); P.refresh(); } })),
      h('button', { class: 'hub-btn flat hub-d1-tag', text: own.length || x.kind === 'note' && x.n.tp.length ? 'Edit topics' : 'Add topics', 'data-tip': x.kind === 'note' ? 'Set the topics and source in this note\'s own properties. One edit, with Undo.' : 'Writes (topics:: ...) on the quote\'s first line in its note. One edit, with Undo.', onclick: () => new D1QuoteModal(P.app, x).open() })));
}
class D1QuoteModal extends Modal {
  constructor(app, q) { super(app); this.q = q; }
  onOpen() {
    const q = this.q, el = this.contentEl; this.modalEl.addClass('hub-modal'); el.empty(); el.addClass('hub-peek');
    const topics = h('input', { type: 'text', class: 'hub-askin', value: d1QuoteTopics(q).join(', '), placeholder: 'focus, clarity', 'aria-label': 'Topics, separated by commas' });
    const src = h('input', { type: 'text', class: 'hub-askin', value: q.src || '', placeholder: 'A book, a talk, a show', 'aria-label': 'Source' });
    const mood = h('input', { type: 'text', class: 'hub-askin', value: q.mood || '', placeholder: 'calm, fired up', 'aria-label': 'Mood', disabled: q.kind === 'note' ? true : null });
    const have = {}; P.store.notes().forEach((n) => n.tp.forEach((t) => { have[t] = (have[t] || 0) + 1; }));
    const sug = Object.keys(have).sort((a, b) => have[b] - have[a]).slice(0, 14);
    const addTopic = (t) => { const cur = topics.value.split(',').map((v) => v.trim()).filter(Boolean); if (cur.indexOf(t) < 0) cur.push(t); topics.value = cur.join(', '); };
    const go = () => { const tp = topics.value.split(',').map((v) => v.trim().replace(/[[\]()]/g, '')).filter(Boolean); this.close(); guarded('d1quote', async () => { try { await d1SaveQuoteMeta(q, tp.filter((v, i) => tp.indexOf(v) === i), src.value.trim().replace(/[()]/g, ''), mood.value.trim().replace(/[()]/g, '')); } catch (e) { if (!(e instanceof ReadOnlyError)) { console.error(e); toast('Could not save: ' + ((e && e.message) || e)); } } }); };
    [topics, src, mood].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
    add(el, [h('h2', { text: 'Add topics to this quote' }), h('div', { class: 'hub-muted hub-small', text: '"' + clip(q.text, 110) + '"' }),
      h('div', { class: 'hub-muted hub-small', text: q.kind === 'note' ? 'This quote is its own note, so topics and source go in its properties.' : 'This quote lives inside "' + q.n.t + '". Topics are written as inline fields on its first line, so nothing else in the note changes.' }),
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Topics' }), topics), sug.length ? h('div', { class: 'hub-chips' }, sug.map((t) => h('button', { type: 'button', class: 'hub-tgl', text: t, 'data-tip': 'Add ' + t, onclick: () => addTopic(t) }))) : null,
      h('label', { class: 'hub-fld2' }, h('span', { text: 'Source' }), src), h('label', { class: 'hub-fld2' }, h('span', { text: q.kind === 'note' ? 'Mood (callout quotes only)' : 'Mood' }), mood),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Save', 'data-tip': 'One edit to this note, with Undo', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }))]);
    window.setTimeout(() => topics.focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}
async function d1SaveQuoteMeta(q, topics, src, mood) {
  const n = q.n; guardWrite(n);
  if (q.kind === 'note') {
    const undos = [];
    if (topics.join('|') !== n.tp.join('|')) undos.push(await P.store.setProp(n, 'topics', topics, () => { n.tp = topics.slice(); }));
    if (src !== (q.src || '')) undos.push(await P.store.setGeneric(n, 'source', src));
    if (!undos.length) return;
    P.search && P.refresh(); toast('Updated the quote note "' + n.t + '". Wrote: topics: ' + (topics.length ? topics.join(', ') : '(none)') + (src !== (q.src || '') ? ' · source: ' + src : ''), async () => { for (const u of undos.reverse()) await u(); P.refresh(); }, { label: 'Open', run: () => openNote(n) });
    return;
  }
  let before = null, after = null;
  await P.app.vault.process(n.file, (d) => {
    const eol = d.indexOf('\r\n') >= 0 ? '\r\n' : '\n', L = d.split(/\r?\n/);
    const at = L.findIndex((ln, i) => { const m = /^\s*>\s*\[!quote\][+-]?\s*(.*)$/i.exec(ln); if (!m) return false; const p = parseQuotes(L.slice(i).join('\n'))[0]; return p && p.text === q.text; });
    if (at < 0) return d;
    const m = /^(\s*>\s*\[!quote\][+-]?\s*)(.*)$/i.exec(L[at]), base = m[2].replace(QUOTE_FIELD_RX, '').trim();
    const fields = (topics.length ? ' (topics:: ' + topics.join(', ') + ')' : '') + (src ? ' (source:: ' + src + ')' : '') + (mood ? ' (mood:: ' + mood + ')' : '');
    before = L[at]; after = m[1].replace(/\s*$/, ' ') + (base ? base + fields : fields.trim()); after = after.replace(/\s+$/, ''); L[at] = after; return L.join(eol);
  });
  if (before === null) { toast('Could not find that quote in "' + n.t + '". It may have been edited. Open the note to add topics there.'); return; }
  P.search && (P.search.ensure && P.search.ensure()); P.refresh();
  toast('Updated topics on the quote in "' + n.t + '". Wrote: ' + clip(after.trim(), 140), async () => {
    if (undoBlocked(n)) return;
    await P.app.vault.process(n.file, (d) => { const i = d.indexOf(after); return i < 0 ? d : d.slice(0, i) + before + d.slice(i + after.length); }); P.refresh();
  }, { label: 'Open', run: () => openNote(n) });
}
