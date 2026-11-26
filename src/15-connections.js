/* ---------- connections: how the open note relates to the rest of the vault ----------
   Backlinks, places where the note is mentioned without a link, and related notes (shared topics, people, tags).
   Read-only: it shows and copies links, and never edits a note. */
const VIEW_CONNECTIONS = 'hub-connections';
const wordChar = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);

/* First place where `title` appears as plain text: not inside a link, inline code or a code fence. */
function findPlainMention(text, title) {
  const start = (/^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text) || [''])[0].length, low = text.toLowerCase(), t = title.toLowerCase();
  let i = low.indexOf(t, start);
  while (i >= 0) {
    if (!wordChar(text[i - 1]) && !wordChar(text[i + t.length])) {
      const inLink = text.lastIndexOf('[[', i) > text.lastIndexOf(']]', i), ls = text.lastIndexOf('\n', i) + 1;
      const inCode = (text.slice(ls, i).split('`').length - 1) % 2 === 1, fenced = (text.slice(0, i).match(/^```/gm) || []).length % 2 === 1;
      const inUrl = /\]\([^)]*$/.test(text.slice(ls, i)) || /https?:\/\/\S*$/.test(text.slice(ls, i));
      if (!inLink && !inCode && !fenced && !inUrl) return i;
    }
    i = low.indexOf(t, i + t.length);
  }
  return -1;
}
/* Chartroom never edits your notes, so linking is a copy: paste the [[link]] wherever you want it. */
async function copyLink(title) {
  try { await navigator.clipboard.writeText('[[' + title + ']]'); toast('Copied [[' + title + ']]. Paste it into any note.'); P.learn('link'); }
  catch (e) { toast('Could not copy here. The link is [[' + title + ']]'); }
}
function relatedTo(n, skip) {
  const shared = (a, b) => { const s = new Set(lc(a)); return b.filter((x) => s.has(x.toLowerCase())); }, words = (t) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 5 && !STOP_WORDS.has(w));
  const all = P.store.notes(), freq = {}, mine = new Set(words(n.t)), out = [];
  all.forEach((o) => new Set(words(o.t)).forEach((w) => { freq[w] = (freq[w] || 0) + 1; }));
  all.forEach((o) => {
    if (o.path === n.path || skip.has(o.path)) return;
    let s = 0; const why = [];
    shared(n.tp, o.tp).forEach((x) => { s += 3; why.push('topic: ' + x); });
    shared(n.pe, o.pe).forEach((x) => { s += 3; why.push('person: ' + x); });
    shared(n.org, o.org).forEach((x) => { s += 2; why.push('org: ' + x); });
    shared(n.tg, o.tg).forEach((x) => { s += 1.5; why.push('#' + x); });
    /* a word that only a few titles share says more than a common one */
    const common = words(o.t).filter((w) => mine.has(w) && freq[w] <= 6);
    if (common.length) { s += 3 * common.length; why.push('title: ' + common[0]); }
    if (s >= 3) out.push({ n: o, s, why: why.slice(0, 2) });
  });
  return out.sort((a, b) => (b.s - a.s) || (a.n.md < b.n.md ? 1 : -1)).slice(0, 8);
}

class ConnectionsView extends ItemView {
  constructor(leaf) { super(leaf); this.tok = 0; }
  getViewType() { return VIEW_CONNECTIONS; }
  getDisplayText() { return 'Connections'; }
  getIcon() { return 'link-2'; }
  async onOpen() { this.contentEl.addClass('hub-assist'); this.contentEl.addClass('hub-conn'); await this.draw(); }
  async draw() {
    const my = ++this.tok, el = this.contentEl, f = P.app.workspace.getActiveFile();
    if (!f || f.extension !== 'md') { el.empty(); el.append(h('div', { class: 'hub-dh2' }, h('b', { text: 'Connections' })), h('div', { class: 'hub-cnempty', text: 'Open a note to see what links to it, where it is mentioned, and what is related.' })); return; }
    try { await P.search.ensure(); } catch (e) { /* the index only powers mentions */ }
    if (my !== this.tok) return;
    const rl = noteLinkGraph(), back = Object.keys(rl).filter((s) => s !== f.path && rl[s][f.path]), outs = Object.keys(rl[f.path] || {});
    const byPath = new Map(P.store.notes().map((x) => [x.path, x])), me = byPath.get(f.path), skip = new Set(back.concat(outs));
    const title = f.basename, tl = title.toLowerCase(), mentions = [];
    if (title.length >= 4) {
      for (const [path, doc] of P.search.docs) {
        if (mentions.length >= 12) break;
        if (path === f.path || (rl[path] && rl[path][f.path]) || !byPath.has(path) || doc.low.indexOf(tl) < 0) continue;
        const i = findPlainMention(doc.text, title);
        if (i >= 0) mentions.push({ n: byPath.get(path), ctx: doc.text.slice(Math.max(0, i - 40), i + title.length + 50).replace(/\s+/g, ' ').trim() });
      }
    }
    const related = me ? relatedTo(me, skip) : [];
    el.empty();
    el.append(h('div', { class: 'hub-dh2' }, h('div', { class: 'row' }, h('b', { text: 'Connections' }), me ? h('button', { class: 'hub-btn flat', title: 'Properties and status', onclick: () => new PeekModal(P.app, me).open() }, ico('sliders')) : null),
      h('div', { class: 'hub-ctx' }, h('b', { class: 'cn-t', text: title }), me && me.pc ? chip(me.pc, hueCat(me.pc)) : null, me && me.s ? chip(me.s, STATUS_HUE[me.s]) : null)));
    const body = h('div', { class: 'hub-cnbody' });
    const sec = (name, n, rows, empty) => h('div', { class: 'hub-cs' }, h('div', { class: 'hub-sub3' }, name, h('span', { class: 'ct', text: n })), rows.length ? h('ul', { class: 'hub-rows' }, rows) : h('div', { class: 'hub-muted hub-small', text: empty }));
    const open = (n) => h('a', { class: 'hub-wl', text: n.t, onclick: () => openNote(n) });
    body.append(
      sec('Linked from', back.length, back.slice(0, 12).map((p) => { const n = byPath.get(p); const bf = P.store.fileAt(p); return h('li', null, h('span', { class: 'tx' }, n ? open(n) : h('a', { class: 'hub-wl', text: bf ? bf.basename : p, onclick: () => { if (bf) P.app.workspace.getLeaf(false).openFile(bf); } })), n && n.pc ? chip(n.pc, hueCat(n.pc)) : null); }), 'Nothing links here yet.'),
      sec('Mentioned, not linked', mentions.length, mentions.map((m) => h('li', { class: 'two' }, h('span', { class: 'tx wrap' }, open(m.n), h('div', { class: 'cx', text: m.ctx })),
        h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Open', title: 'Open the note that mentions it', onclick: () => openNote(m.n) }), h('button', { class: 'hub-btn', text: 'Copy link', title: 'Copy [[' + title + ']] to paste where it is mentioned', onclick: () => copyLink(title) })))),
        title.length < 4 ? 'Titles under four letters are skipped.' : 'No other note mentions "' + title + '" without linking it.'),
      sec('Related', related.length, related.map((r) => h('li', { class: 'two' }, h('span', { class: 'tx wrap' }, open(r.n), h('div', { class: 'cx', text: r.why.join(' · ') })),
        h('span', { class: 'acts' }, h('button', { class: 'hub-btn', text: 'Copy link', title: 'Copy [[' + r.n.t + ']] to paste into this note', onclick: () => copyLink(r.n.t) })))),
        me ? 'Add topics, people or tags to this note and related notes will appear.' : 'This note is outside the dashboard, so related notes are not computed.'));
    el.append(body);
  }
}
async function openConnections() {
  let leaf = P.app.workspace.getLeavesOfType(VIEW_CONNECTIONS)[0];
  if (!leaf) { leaf = P.app.workspace.getRightLeaf(false); if (!leaf) { toast('Could not open the sidebar here'); return; } await leaf.setViewState({ type: VIEW_CONNECTIONS, active: true }); }
  P.app.workspace.revealLeaf(leaf);
  if (leaf.view && leaf.view.draw) leaf.view.draw();
}
