/* ---------- your own providers and models ----------
   Any service that speaks one of four common request styles can be added: OpenRouter, Groq, Mistral, Together, DeepSeek,
   a model running on your own computer (Ollama, LM Studio), a company gateway, and so on. You choose the web address,
   the models and the key. Keys stay in Obsidian's secret storage. Nothing is sent anywhere until you use the assistant. */
async function saveCustomProviders() { syncProviders(P.settings); await P.savePlugin(); }
async function upsertProvider(old, f) {
  const S = P.settings;
  let id = old ? old.id : slugId(f.label);
  if (!old) { const base = id; let n = 2; while ((S.customProviders || []).some((c) => c.id === id)) id = base + '-' + (n++); }
  const rec = { id, label: f.label, format: f.format, baseUrl: f.baseUrl.replace(/\/+$/, ''), keyless: !!f.keyless, models: f.models };
  S.customProviders = (S.customProviders || []).filter((c) => c.id !== id).concat([rec]);
  S.secretIds['custom:' + id] = S.secretIds['custom:' + id] || 'hub-custom-' + id;
  await saveCustomProviders();
  if (!S.models['custom:' + id] || !f.models.some((m) => m.id === S.models['custom:' + id])) S.models['custom:' + id] = f.models[0] ? f.models[0].id : '';
  await P.savePlugin();
  return 'custom:' + id;
}
async function deleteProvider(id) {
  const S = P.settings, key = 'custom:' + id;
  S.customProviders = (S.customProviders || []).filter((c) => c.id !== id);
  if (S.provider === key) S.provider = 'anthropic';
  if (P.ui.asst && P.ui.asst.provider === key) { P.ui.asst.provider = ''; P.ui.asst.model = ''; P.saveUi(); }
  await saveCustomProviders();
}
async function addMyModel(provider, line) {
  const S = P.settings, ms = parseModelLines(line); if (!ms.length) return 0;
  if (PROVIDERS[provider] && PROVIDERS[provider].custom) {
    const c = (S.customProviders || []).find((x) => 'custom:' + x.id === provider); if (!c) return 0;
    ms.forEach((m) => { if (!c.models.some((x) => x.id === m.id)) c.models.push(m); });
  } else {
    S.myModels = S.myModels || {}; const list = S.myModels[provider] || (S.myModels[provider] = []);
    ms.forEach((m) => { if (!list.some((x) => x.id === m.id)) list.push(m); });
  }
  await saveCustomProviders(); return ms.length;
}
async function removeMyModel(provider, id) {
  const S = P.settings;
  if (PROVIDERS[provider] && PROVIDERS[provider].custom) { const c = (S.customProviders || []).find((x) => 'custom:' + x.id === provider); if (c) { c.models = c.models.filter((m) => m.id !== id); if (S.models[provider] === id) S.models[provider] = c.models[0] ? c.models[0].id : ''; } }
  else if (S.myModels && S.myModels[provider]) S.myModels[provider] = S.myModels[provider].filter((m) => m.id !== id);
  await saveCustomProviders();
}
const myModelsOf = (provider) => PROVIDERS[provider].custom ? PROVIDERS[provider].models : ((P.settings.myModels || {})[provider] || []);

class ProviderModal extends Modal {
  constructor(app, o) { super(app); this.o = o || {}; }
  onOpen() {
    this.modalEl.addClass('hub-modal'); const el = this.contentEl, old = this.o.edit; el.empty(); el.addClass('hub-peek');
    const name = h('input', { type: 'text', class: 'hub-askin', placeholder: 'A name you will recognise, for example Work gateway', 'aria-label': 'Provider name', value: old ? old.label : '' });
    const style = c1Select(API_STYLES.map(([v, l]) => [v, l]), old ? old.format : 'openai-chat', null, { label: 'API style', cls: 'full' });
    const url = h('input', { type: 'text', class: 'hub-askin', placeholder: 'https://…/v1 (the address up to /v1, not the full chat path)', 'aria-label': 'Base URL', value: old ? old.baseUrl : '' });
    const models = h('textarea', { class: 'hub-askin', rows: '4', placeholder: 'One per line:  model-id | A label you like', 'aria-label': 'Models' }); models.value = old ? old.models.map((m) => m.id + ' | ' + m.label).join('\n') : '';
    const keyless = h('input', { type: 'checkbox', class: 'hub-cb', checked: old && old.keyless ? true : null, 'aria-label': 'No key needed' });
    const presets = h('div', { class: 'hub-chips' }, PROVIDER_PRESETS.map((pr) => h('button', { class: 'hub-btn flat', text: pr.label, 'data-tip': 'Fill the form with this service\'s usual address. You can edit everything', onclick: () => {
      name.value = pr.label.replace(/ \(.*\)/, ''); style.value = pr.format; url.value = pr.baseUrl; keyless.checked = !!pr.keyless; if (pr.models && !models.value.trim()) models.value = pr.models;
    } })));
    let busy = false;
    const go = async () => {
      if (busy) return; busy = true;
      try {
        const label = name.value.trim(), base = url.value.trim().replace(/\/+$/, ''), ms = parseModelLines(models.value);
        if (!label) { toast('Give the provider a name'); return; }
        if (!/^https?:\/\//i.test(base)) { toast('The address must start with https:// (or http:// for a model on your own computer)'); return; }
        if (/^http:\/\//i.test(base) && !isLocalUrl(base)) { toast('Use https:// for anything that is not on your own computer or network, so your key is not sent in the clear'); return; }
        if (!ms.length) { toast('Add at least one model, for example gpt-4o-mini or llama3.1'); return; }
        const id = await upsertProvider(old, { label, format: style.value, baseUrl: base, keyless: keyless.checked, models: ms });
        this.close(); if (this.o.onDone) this.o.onDone(id);
        toast(old ? 'Saved ' + label : 'Added ' + label + (keyless.checked ? '. No key needed.' : '. Now add its key in Settings, Chartroom.'));
      } finally { busy = false; }
    };
    const rm = old ? h('button', { class: 'hub-btn flat', text: 'Delete provider', 'data-tip': 'Removes it from Chartroom. The key you saved in Obsidian is not deleted', onclick: async () => { await deleteProvider(old.id); this.close(); if (this.o.onDone) this.o.onDone(null); toast('Removed ' + old.label); } }) : null;
    add(el, [h('h2', { text: old ? 'Edit ' + old.label : 'Add your own provider' }), h('div', { class: 'hub-muted hub-small', text: 'Use any service that speaks one of these request styles. Requests go to the address you give, with the key you choose, only when you use the assistant.' }),
      old ? null : h('div', { class: 'hub-sub3', text: 'Start from a suggestion' }), old ? null : presets,
      h('div', { class: 'hub-sub3', text: 'Name' }), name, h('div', { class: 'hub-sub3', text: 'API style' }), style, h('div', { class: 'hub-sub3', text: 'Base URL' }), url, h('div', { class: 'hub-sub3', text: 'Models' }), models,
      h('label', { class: 'hub-opt' }, keyless, 'No key needed (a model running on your own computer)'),
      h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: old ? 'Save' : 'Add provider', onclick: go }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => this.close() }), rm)]);
    window.setTimeout(() => (old ? url : name).focus(), 30);
  }
  onClose() { this.contentEl.empty(); }
}

/* One list used on the Assistant page: your providers, and a way to add models to any provider. */
function providersCard(redo) {
  const S = P.settings, k = PROVIDERS[S.provider] ? S.provider : 'anthropic', rows = [];
  (S.customProviders || []).forEach((c) => {
    const id = 'custom:' + c.id, has = !!P.getKey(id);
    rows.push(cfgRow(c.label, (API_STYLES.find((a) => a[0] === c.format) || [0, c.format])[1].split(' (')[0] + ' · ' + c.baseUrl + ' · ' + c.models.length + ' model' + (c.models.length === 1 ? '' : 's') + (c.keyless ? ' · no key needed' : has ? ' · key saved' : ' · key missing'),
      h('span', { class: 'hub-chips' }, S.provider === id ? chip('In use', 'sage') : h('button', { class: 'hub-btn', text: 'Use', 'data-tip': 'Make this the default provider', onclick: async () => { S.provider = id; await P.savePlugin(); redo(); } }),
        h('button', { class: 'hub-btn', text: 'Edit', onclick: () => new ProviderModal(P.app, { edit: c, onDone: redo }).open() }),
        !c.keyless && !has ? h('button', { class: 'hub-btn pri', text: 'Add key', onclick: () => P.openSettings('assistant-key') }) : null)));
  });
  if (!rows.length) rows.push(cfgRow('No providers of your own yet', 'Add OpenRouter, Groq, Mistral, a model on your own computer, or any service that speaks a common API.', null));
  rows.push(cfgRow('Add a provider', 'Pick a suggestion or type the address yourself.', h('button', { class: 'hub-btn pri', text: 'Add provider', onclick: () => new ProviderModal(P.app, { onDone: redo }).open() })));
  const mine = myModelsOf(k), input = h('input', { type: 'text', class: 'hub-askin', placeholder: 'model-id | Label', 'aria-label': 'Add a model to ' + PROVIDERS[k].label });
  const addIt = async () => { const n = await addMyModel(k, input.value); if (!n) { toast('Type a model id, for example gpt-4o-mini | My cheap model'); return; } input.value = ''; redo(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') addIt(); });
  rows.push(cfgRow('Add a model to ' + PROVIDERS[k].label, 'Any model id your provider accepts. It appears in the model pickers.', h('span', { class: 'hub-chips' }, input, h('button', { class: 'hub-btn', text: 'Add', onclick: addIt }))));
  if (mine.length) rows.push(cfgRow('Models you added to ' + PROVIDERS[k].label, 'Click a model to remove it.', h('span', { class: 'hub-chips' }, mine.map((m) => h('button', { class: 'hub-chip hub-mchip', text: (m.label || m.id) + ' ×', 'data-tip': 'Remove ' + m.id, onclick: async () => { await removeMyModel(k, m.id); redo(); } })))));
  return cfgCard('Your own providers and models', 'Any service, any model, your key', rows);
}

/* The first time notes would go to a provider you added, say where, and ask. Remembered per address. */
async function confirmHost(provider) {
  const pv = PROVIDERS[provider]; if (!pv || !pv.custom) return true;
  let host = ''; try { host = new URL(pv.baseUrl).host; } catch (e) { host = pv.baseUrl; }
  const ok = P.ui.hostOk || (P.ui.hostOk = {}); if (ok[host]) return true;
  return new Promise((resolve) => {
    class HostModal extends Modal {
      onOpen() {
        this.modalEl.addClass('hub-modal'); const el = this.contentEl; el.empty(); el.addClass('hub-peek'); let done = false;
        const fin = (v) => { if (done) return; done = true; if (v) { ok[host] = true; P.saveUi(); } resolve(v); this.close(); };
        add(el, [h('h2', { text: 'Send to ' + host + '?' }), h('div', { class: 'hub-muted', text: 'This is a provider you added. Your message and the note text the assistant is allowed to read will be sent to ' + host + (isLocalUrl(pv.baseUrl) ? ', which is on your own computer or network.' : '.') + ' Chartroom asks once for each address.' }),
          h('div', { class: 'hub-chips' }, h('button', { class: 'hub-btn pri', text: 'Send to ' + host, onclick: () => fin(true) }), h('button', { class: 'hub-btn', text: 'Cancel', onclick: () => fin(false) }))]);
      }
      onClose() { this.contentEl.empty(); if (!this._d) { this._d = true; resolve(false); } }
    }
    new HostModal(P.app).open();
  });
}
