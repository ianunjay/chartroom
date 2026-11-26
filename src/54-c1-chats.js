/* ---------- assistant: chat history that survives restarts (prefix c1) ----------
   Chats live in their own file in the plugin folder (chats.json), not in data.json, so the settings file stays small.
   A chat keeps its module, its title, its messages and its context chips. Proposals are not kept (they could be stale), only the reply text. */
const C1_MAXCHATS = 60, C1_MAXMSGS = 80;
let C1_STORE = null; /* { v, list: [chat] } */
const c1Path = () => normalizePath(((P.manifest && P.manifest.dir) || (P.app.vault.configDir + '/plugins/' + (P.manifest ? P.manifest.id : 'hub'))) + '/chats.json');
const c1Id = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function c1LoadChats() {
  if (C1_STORE) return C1_STORE;
  let data = null;
  try { const ad = P.app.vault.adapter, path = c1Path(); if (await ad.exists(path)) data = JSON.parse(await ad.read(path)); } catch (e) { data = null; }
  C1_STORE = { v: 1, list: data && Array.isArray(data.list) ? data.list.filter((c) => c && c.id && Array.isArray(c.msgs)) : [] };
  C1_STORE.list.forEach((c) => c.msgs.forEach((m) => { if (m && m.life) m.life = laRevive(m.life); })); /* la: a saved Life turn comes back collapsed, with its cards */
  /* the older per-module history (last 20 messages) becomes chats once */
  const U = P.ui;
  if (!U.c1mig && U.chats && Object.keys(U.chats).length) {
    Object.keys(U.chats).forEach((mod) => { const ms = (U.chats[mod] || []).filter((m) => m && m.content); if (ms.length) C1_STORE.list.push({ id: c1Id(), mod, title: c1Title(ms), created: Date.now() - 1000, updated: Date.now() - 1000, msgs: ms.map((m) => ({ role: m.role, content: m.content, display: m.content })), ctx: [] }); });
    U.c1mig = true; P.saveUi(); c1SaveNow();
  }
  return C1_STORE;
}
function c1Title(msgs) { const u = msgs.find((m) => m.role === 'user'); const t = u ? String(u.content).replace(/\s+/g, ' ').trim() : 'New chat'; return t.length > 52 ? t.slice(0, 50) + '…' : t; }
function c1NewChat(mod) { return { id: c1Id(), mod: mod || '', title: 'New chat', created: Date.now(), updated: Date.now(), msgs: [], ctx: [] }; }
async function c1SaveNow() {
  if (!C1_STORE) return;
  C1_STORE.list = C1_STORE.list.filter((c) => c.msgs.length).sort((a, b) => b.updated - a.updated).slice(0, C1_MAXCHATS);
  const slim = { v: 1, list: C1_STORE.list.map((c) => Object.assign({}, c, { msgs: c.msgs.slice(-C1_MAXMSGS).map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 12000), display: m.display && m.display !== m.content ? String(m.display).slice(0, 12000) : undefined, sent: m.sent ? Object.assign({}, m.sent, { full: undefined }) : undefined, proposed: m.proposed || (m.changes && m.changes.length) || undefined, trace: m.trace || undefined, life: m.life ? laSlim(m.life) : undefined })) })) };
  try { await P.app.vault.adapter.write(c1Path(), JSON.stringify(slim)); } catch (e) { if (!C1_STORE.warned) { C1_STORE.warned = true; toast('Could not save the assistant chat history here.'); } }
}
const c1Save = debounce(() => { c1SaveNow(); }, 700);
function c1ChatMs(c) { return c.updated || c.created || 0; }
function c1WhenText(ms) { const d = new Date(ms), t = key(d); return t === todayKey() ? 'today ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : rel(t); }
