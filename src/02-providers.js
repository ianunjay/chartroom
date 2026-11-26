/* ---------- model providers (bring your own key) ----------
   Model lists below were read from each provider's docs on 2026-10-31. Use "Refresh from my account"
   in settings to pull the live list with your key, so this never goes stale. */
const MODELS_CHECKED = '2026-10-31';
const PROVIDERS = {
  anthropic: {
    label: 'Anthropic', keyHelp: 'platform.claude.com', models: [
      { id: 'claude-fable-5-1', label: 'Claude Fable 5.1', note: 'Strongest. $10 / $50 per MTok' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', note: 'Most workloads. $4 / $20' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', note: 'Speed and intelligence. $2 / $10' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', note: 'Fastest. from $0.10 / $0.50' }
    ], tiers: { fast: 'claude-haiku-5-5', balanced: 'claude-sonnet-5-5', strong: 'claude-opus-5-5', max: 'claude-fable-5-1' }
  },
  openai: {
    label: 'OpenAI', keyHelp: 'platform.openai.com', models: [
      { id: 'gpt-6-astra', label: 'GPT-6 Astra', note: 'Flagship. $10 / $50' },
      { id: 'gpt-6.1-sol', label: 'GPT-6.1 Sol', note: 'Near-Astra, lower cost. $2 / $10' },
      { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', note: 'Fast and efficient. $1 / $5' },
      { id: 'gpt-6-luna', label: 'GPT-6 Luna', note: 'Most efficient. $0.10 / $0.50' }
    ], tiers: { fast: 'gpt-6-luna', balanced: 'gpt-6.1-terra', strong: 'gpt-6.1-sol', max: 'gpt-6-astra' }
  },
  gemini: {
    label: 'Gemini', keyHelp: 'aistudio.google.com', models: [
      { id: 'gemini-4-argon', label: 'Gemini 4 Argon', note: 'Flagship reasoning' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', note: 'Most intelligent Flash' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'Fastest, cheapest' }
    ], tiers: { fast: 'gemini-3.5-flash-lite', balanced: 'gemini-3.8-flash', strong: 'gemini-4-argon', max: 'gemini-4-argon' }
  }
};

const NO_KEY = '__no_key_needed__';
const BUILTIN_PROVIDERS = Object.keys(PROVIDERS);
BUILTIN_PROVIDERS.forEach((k) => { PROVIDERS[k].baseModels = PROVIDERS[k].models.slice(); });
const API_STYLES = [['openai-chat', 'Most services: OpenAI-compatible (OpenRouter, Groq, Mistral, Ollama, LM Studio). Not sure? Pick this'], ['openai', 'OpenAI Responses API'], ['anthropic', 'Anthropic Messages API'], ['gemini', 'Gemini API']];
/* Suggestions that fill the form. Every value stays editable. */
const PROVIDER_PRESETS = [
  { label: 'OpenRouter', format: 'openai-chat', baseUrl: 'https://openrouter.ai/api/v1', models: 'anthropic/claude-sonnet-5-5 | Claude Sonnet 5.5 (via OpenRouter)' },
  { label: 'Groq', format: 'openai-chat', baseUrl: 'https://api.groq.com/openai/v1', models: '' },
  { label: 'Mistral', format: 'openai-chat', baseUrl: 'https://api.mistral.ai/v1', models: '' },
  { label: 'Together', format: 'openai-chat', baseUrl: 'https://api.together.xyz/v1', models: '' },
  { label: 'DeepSeek', format: 'openai-chat', baseUrl: 'https://api.deepseek.com/v1', models: '' },
  { label: 'Ollama', format: 'openai-chat', baseUrl: 'http://localhost:11434/v1', keyless: true, models: '' },
  { label: 'LM Studio', format: 'openai-chat', baseUrl: 'http://localhost:1234/v1', keyless: true, models: '' }
];
const parseModelLines = (txt) => String(txt || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0]).map((p) => ({ id: p[0], label: p[1] || p[0] }));
const slugId = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'provider';
/* http is only allowed for a model on this computer or your own network. The host is parsed, so localhost.evil.com or 10.evil.com do not pass. */
const isLocalUrl = (u) => {
  try {
    const x = new URL(String(u)); if (x.protocol !== 'http:') return false;
    const h = x.hostname.replace(/^\[|\]$/g, ''); if (h === 'localhost' || h === '::1') return true;
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h); if (!m) return false;
    const a = +m[1], b = +m[2]; return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
  } catch (e) { return false; }
};
const validBaseUrl = (u) => { const s = String(u || '').trim(); return /^https:\/\//i.test(s) || (/^http:\/\//i.test(s) && isLocalUrl(s)); };
/* Keeps only provider records that are safe to use: a plain id, an https (or local http) address, and a list of models. A key is never sent anywhere else. */
function cleanProviders(list) {
  return (Array.isArray(list) ? list : []).filter((c) => c && typeof c.id === 'string' && c.id && validBaseUrl(c.baseUrl) && Array.isArray(c.models) && c.models.every((m) => m && typeof m.id === 'string' && m.id))
    .map((c) => Object.assign({}, c, { label: typeof c.label === 'string' && c.label ? c.label : c.id }));
}
/* Builds the live provider list: the built-in three, models you added to them, and your own providers. Call after any change. */
function syncProviders(S) {
  Object.keys(PROVIDERS).forEach((k) => { if (PROVIDERS[k].custom) delete PROVIDERS[k]; });
  BUILTIN_PROVIDERS.forEach((k) => { const base = PROVIDERS[k].baseModels, mine = S.myModels && Array.isArray(S.myModels[k]) ? S.myModels[k] : []; PROVIDERS[k].models = base.concat(mine.filter((m) => m && m.id && !base.some((b) => b.id === m.id)).map((m) => ({ id: m.id, label: m.label || m.id, note: 'added by you' }))); });
  (S.customProviders || []).forEach((c) => {
    const id = 'custom:' + c.id, models = (c.models || []).map((m) => ({ id: m.id, label: m.label || m.id, note: 'your model' })), first = models[0] ? models[0].id : '';
    PROVIDERS[id] = { label: c.label || c.id, custom: true, format: c.format || 'openai-chat', baseUrl: String(c.baseUrl || '').replace(/\/+$/, ''), keyless: !!c.keyless, keyHelp: c.baseUrl || 'your provider', models, baseModels: models, tiers: { fast: first, balanced: first, strong: first, max: first } };
    if (!S.secretIds[id]) S.secretIds[id] = 'hub-custom-' + c.id;
    if (!S.models[id]) S.models[id] = first;
  });
  if (!PROVIDERS[S.provider]) S.provider = 'anthropic';
}

/* A module may say `model: fast|balanced|strong|max` or a concrete model id. Settings supply the default. */
function resolveModel(settings, provider, spec) {
  const pv = PROVIDERS[provider];
  if (spec && pv.tiers[spec]) return pv.tiers[spec];
  if (spec && String(spec).trim()) return String(spec).trim();
  return (settings.customModel[provider] || '').trim() || settings.models[provider] || pv.tiers.balanced;
}

function buildRequest(provider, model, apiKey, system, messages) {
  const json = 'application/json', pv = PROVIDERS[provider], fmt = pv.custom ? pv.format : provider, base = pv.custom ? pv.baseUrl : '', keyed = apiKey && apiKey !== NO_KEY;
  const msgs = messages.map((m) => ({ role: m.role, content: m.content }));
  if (fmt === 'anthropic') {
    return { url: (base || 'https://api.anthropic.com') + '/v1/messages', method: 'POST', contentType: json, throw: false,
      headers: Object.assign({ 'anthropic-version': '2023-06-01' }, keyed ? { 'x-api-key': apiKey } : {}),
      body: JSON.stringify({ model, max_tokens: 8000, system, messages: msgs }) };
  }
  if (fmt === 'openai') {
    return { url: (base || 'https://api.openai.com/v1') + '/responses', method: 'POST', contentType: json, throw: false,
      headers: keyed ? { Authorization: 'Bearer ' + apiKey } : {},
      body: JSON.stringify({ model, instructions: system, input: msgs }) };
  }
  if (fmt === 'openai-chat') {
    return { url: base + '/chat/completions', method: 'POST', contentType: json, throw: false,
      headers: keyed ? { Authorization: 'Bearer ' + apiKey } : {},
      body: JSON.stringify({ model, messages: [{ role: 'system', content: system }].concat(msgs) }) };
  }
  return { url: (base || 'https://generativelanguage.googleapis.com/v1beta') + '/models/' + encodeURIComponent(model) + ':generateContent', method: 'POST', contentType: json, throw: false,
    headers: keyed ? { 'x-goog-api-key': apiKey } : {},
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })) }) };
}
function parseReply(provider, j) {
  const pv = PROVIDERS[provider], fmt = pv && pv.custom ? pv.format : provider;
  if (fmt === 'openai-chat') { const m = ((j.choices || [])[0] || {}).message || {}; return typeof m.content === 'string' ? m.content : (Array.isArray(m.content) ? m.content.map((c) => c.text || '').join('') : ''); }
  provider = fmt;
  if (provider === 'anthropic') return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (provider === 'openai') {
    if (typeof j.output_text === 'string' && j.output_text) return j.output_text;
    const out = [];
    (j.output || []).forEach((it) => { if (it.type === 'message') (it.content || []).forEach((c) => { if (c.type === 'output_text' && c.text) out.push(c.text); }); });
    return out.join('');
  }
  const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  return parts.map((p) => p.text || '').join('');
}
function errorText(provider, res) {
  let msg = '';
  try { const j = res.json; msg = (j && (j.error && (j.error.message || j.error))) || ''; if (typeof msg !== 'string') msg = JSON.stringify(msg); } catch (e) { msg = ''; }
  if (res.status === 401 || res.status === 403) return PROVIDERS[provider].label + ' rejected the key (' + res.status + '). Check it in Settings > ' + NAME() + '. ' + msg;
  if (res.status === 404) return PROVIDERS[provider].label + ' does not know that model (404). Pick another model in Settings > ' + NAME() + ', or refresh the list. ' + msg;
  if (res.status === 429) return PROVIDERS[provider].label + ' is rate limiting or out of quota (429). ' + msg;
  return PROVIDERS[provider].label + ' returned ' + res.status + '. ' + msg;
}

/* Sends one request. Retries, the fallback model and named error codes (AST-401 ...) live in 54-c1-errors.js. */
async function callModel(o) { return (await c1Call(o)).text; }

async function listModels(provider, apiKey) {
  const pv = PROVIDERS[provider];
  if (!apiKey && !pv.keyless) throw new Error('Add the ' + pv.label + ' key first.');
  if (pv.custom) {
    const fmt = pv.format, keyed = apiKey && apiKey !== NO_KEY;
    const url = fmt === 'anthropic' ? pv.baseUrl + '/v1/models?limit=100' : fmt === 'gemini' ? pv.baseUrl + '/models?pageSize=200' : pv.baseUrl + '/models';
    const headers = fmt === 'anthropic' ? Object.assign({ 'anthropic-version': '2023-06-01' }, keyed ? { 'x-api-key': apiKey } : {}) : fmt === 'gemini' ? (keyed ? { 'x-goog-api-key': apiKey } : {}) : (keyed ? { Authorization: 'Bearer ' + apiKey } : {});
    const r = await requestUrl({ url, method: 'GET', headers, throw: false });
    if (r.status >= 400) throw new Error(errorText(provider, r));
    const j = r.json || {};
    if (fmt === 'gemini') return (j.models || []).map((m) => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name.replace(/^models\//, '') }));
    return (j.data || []).map((m) => ({ id: m.id, label: m.display_name || m.id }));
  }
  let req;
  if (provider === 'anthropic') req = { url: 'https://api.anthropic.com/v1/models?limit=100', headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' } };
  else if (provider === 'openai') req = { url: 'https://api.openai.com/v1/models', headers: { Authorization: 'Bearer ' + apiKey } };
  else req = { url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', headers: { 'x-goog-api-key': apiKey } };
  const res = await requestUrl(Object.assign({ method: 'GET', throw: false }, req));
  if (res.status >= 400) throw new Error(errorText(provider, res));
  const j = res.json || {};
  if (provider === 'anthropic') return (j.data || []).map((m) => ({ id: m.id, label: m.display_name || m.id }));
  if (provider === 'openai') {
    const bad = /(audio|realtime|image|tts|transcribe|embedding|search|moderation|instruct|vision|codex|whisper|dall)/i;
    return (j.data || []).filter((m) => /^gpt-/.test(m.id) && !bad.test(m.id)).sort((a, b) => (b.created || 0) - (a.created || 0)).map((m) => ({ id: m.id, label: m.id }));
  }
  const bad = /(embedding|tts|image|live|aqa|robotics|computer-use|imagen|veo)/i;
  return (j.models || []).filter((m) => /gemini/.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0 && !bad.test(m.name))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name.replace(/^models\//, '') }));
}
