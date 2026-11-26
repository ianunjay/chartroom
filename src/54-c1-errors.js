/* ---------- assistant: error codes, retries with backoff, fallback model, honest connection test (prefix c1) ----------
   Every failed request becomes a C1Error with a named code (AST-401 ...), a plain explanation, what to do, and the raw provider message.
   Rate limits, overloaded and server errors are retried with backoff, then the optional fallback model is tried. */
const C1_CODES = {
  'AST-KEY': { title: 'No key saved', what: 'There is no API key for this provider yet, so nothing was sent.', todo: 'Add the key in Settings, Chartroom (or on the Assistant page, Connection).' },
  'AST-URL': { title: 'Address not allowed', what: 'The provider address is not https (or a local http address), so Chartroom refused to send anything.', todo: 'Fix the address under Your own providers.' },
  'AST-400': { title: 'The provider rejected the request', what: 'The request was understood but refused, often because the model does not accept this input, the message is too long, or a setting is invalid.', todo: 'Try a shorter question, share fewer notes, or pick another model. The details below usually say which part was wrong.' },
  'AST-401': { title: 'The key was not accepted', what: 'The provider says the API key is missing, wrong, expired or revoked.', todo: 'Open Settings, Chartroom, paste the key again (no spaces), and press Test. If it still fails, create a new key at the provider.' },
  'AST-402': { title: 'Out of credit or quota', what: 'The provider says your account has no credit left, hit a spending limit, or is over its plan quota.', todo: 'Add credit or raise the limit at the provider, or switch to another provider or a cheaper model in the chat.' },
  'AST-403': { title: 'Not allowed', what: 'The key is valid but is not allowed to use this model, project, or region.', todo: 'Pick a model your key can use (Assistant settings, Refresh model list), or check the key\'s permissions at the provider.' },
  'AST-404': { title: 'Model not found', what: 'The provider does not know the model name, or your key has no access to it.', todo: 'Pick another model in the chat, or press Refresh model list to see what your key can use.' },
  'AST-413': { title: 'Too much text in one request', what: 'The request is larger than the provider accepts.', todo: 'Share fewer notes (remove context chips, lower How much it can read), or send in smaller batches.' },
  'AST-429': { title: 'Rate limited', what: 'You are sending requests faster than the provider allows, or the whole model is busy for your tier.', todo: 'Wait a minute and press Try again. Chartroom already retried with a short pause. A fallback model (Assistant settings) avoids waiting.' },
  'AST-500': { title: 'Provider error', what: 'The provider failed on its side while handling the request. Your request was fine.', todo: 'Press Try again in a moment. If it keeps happening, check the provider\'s status page or use another model.' },
  'AST-502': { title: 'Bad gateway', what: 'A server between you and the model returned an invalid answer. This is on the provider\'s side.', todo: 'Try again in a minute, or use another model.' },
  'AST-503': { title: 'Provider unavailable', what: 'The provider\'s service or this model is overloaded or restarting, so it refused the request.', todo: 'Try again in a minute, or pick another model from the model menu.' },
  'AST-504': { title: 'Provider took too long', what: 'A server between you and the model gave up waiting for the answer.', todo: 'Try again with less text, or use a faster model.' },
  'AST-529': { title: 'Model overloaded', what: 'The provider says this model is overloaded right now. It is a capacity problem on their side, not yours.', todo: 'Try again shortly, or choose a smaller or different model in the chat. Chartroom already retried and, if you set one, tried the fallback model.' },
  'AST-5XX': { title: 'Provider error', what: 'The provider returned a server error.', todo: 'Try again in a moment.' },
  'AST-4XX': { title: 'Request refused', what: 'The provider refused the request.', todo: 'Read the details below, then try another model or less text.' },
  'AST-TMO': { title: 'No answer in time', what: 'The provider did not answer before the time limit, which is common for long notes and big models.', todo: 'Try again, share fewer notes, or use a faster model. You can raise the time limit in Assistant settings.' },
  'AST-NET': { title: 'Could not reach the provider', what: 'The request never arrived: no internet, a VPN or firewall, a wrong address, or a local model that is not running.', todo: 'Check your connection. For Ollama or LM Studio, make sure it is running and the address is right.' },
  'AST-CORS': { title: 'Blocked by the browser', what: 'The address does not allow requests from Obsidian (a cross-origin block).', todo: 'Use the provider\'s standard API address, or for a local server enable cross-origin access (for Ollama, set OLLAMA_ORIGINS).' },
  'AST-EMPTY': { title: 'The model sent no text', what: 'The provider answered, but with no text. Some models do this when they run out of room or decline.', todo: 'Try again, ask in a different way, or pick another model.' },
  'AST-CAN': { title: 'Cancelled', what: 'You cancelled before anything was sent.', todo: 'Nothing was sent and nothing changed.' },
  'AST-UNK': { title: 'Something unexpected went wrong', what: 'The request failed in a way Chartroom does not recognise.', todo: 'Press Try again. The details below show the raw message.' }
};
class C1Error extends Error {
  constructor(code, o) {
    const c = C1_CODES[code] || C1_CODES['AST-UNK'];
    super('[' + code + '] ' + c.title + '. ' + c.todo);
    this.name = 'C1Error'; this.code = code; this.title = c.title; this.what = c.what; this.todo = c.todo;
    o = o || {}; this.status = o.status || 0; this.raw = o.raw || ''; this.retry = !!o.retry; this.model = o.model || ''; this.provider = o.provider || ''; this.attempts = o.attempts || [];
  }
}
/* HTTP status and provider message to a named code. */
function c1CodeFor(status, raw, type) {
  const m = String(raw || '').toLowerCase() + ' ' + String(type || '').toLowerCase();
  if (status === 402 || ((status === 429 || status === 400 || status === 403) && /insufficient[_ ](quota|funds|credit)|billing|credit balance|out of credit|exceeded your current quota|payment|spending limit/.test(m))) return 'AST-402';
  if (status === 529 || /overloaded/.test(m)) return 'AST-529';
  const direct = { 400: 'AST-400', 401: 'AST-401', 403: 'AST-403', 404: 'AST-404', 413: 'AST-413', 429: 'AST-429', 500: 'AST-500', 502: 'AST-502', 503: 'AST-503', 504: 'AST-504' };
  if (direct[status]) return direct[status];
  if (status >= 500) return 'AST-5XX';
  if (status >= 400) return 'AST-4XX';
  return 'AST-UNK';
}
const C1_RETRYABLE = { 'AST-429': 1, 'AST-500': 1, 'AST-502': 1, 'AST-503': 1, 'AST-504': 1, 'AST-529': 1, 'AST-5XX': 1, 'AST-TMO': 1, 'AST-NET': 1 };
function c1RawOf(res) {
  let msg = '';
  try { const j = res.json; msg = (j && j.error && (j.error.message || j.error)) || (j && j.message) || ''; if (typeof msg !== 'string') msg = JSON.stringify(msg); } catch (e) { msg = ''; }
  if (!msg) { try { msg = String(res.text || '').slice(0, 600); } catch (e) { msg = ''; } }
  return msg;
}
function c1NetCode(e) {
  const m = String((e && e.message) || e || '');
  if (/cors|cross-origin|access-control/i.test(m)) return 'AST-CORS';
  return 'AST-NET';
}
const c1Sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));
/* One request, with a time limit. Throws C1Error. */
async function c1Once(provider, model, apiKey, system, messages, timeoutMs) {
  const pv = PROVIDERS[provider], req = buildRequest(provider, model, apiKey, system, messages);
  if (pv.custom && !validBaseUrl(pv.baseUrl)) throw new C1Error('AST-URL', { provider, model });
  let timer = null, res;
  try {
    res = await Promise.race([requestUrl(req), new Promise((_, rej) => { timer = window.setTimeout(() => rej(new C1Error('AST-TMO', { retry: true, provider, model, raw: 'No answer after ' + Math.round(timeoutMs / 1000) + ' seconds.' })), timeoutMs); })]);
  } catch (e) {
    if (e instanceof C1Error) throw e;
    const code = c1NetCode(e);
    throw new C1Error(code, { provider, model, retry: code === 'AST-NET', raw: String((e && e.message) || e) });
  } finally { window.clearTimeout(timer); }
  if (res.status >= 400) {
    const raw = c1RawOf(res); let type = ''; try { type = (res.json && res.json.error && (res.json.error.type || res.json.error.status || res.json.error.code)) || ''; } catch (e) { /* none */ }
    const code = c1CodeFor(res.status, raw, type), hd = res.headers || {};
    const ra = Number(hd['retry-after'] || hd['Retry-After']) || 0;
    const err = new C1Error(code, { status: res.status, raw: raw || ('HTTP ' + res.status), retry: !!C1_RETRYABLE[code], provider, model }); err.retryAfter = ra;
    throw err;
  }
  const text = parseReply(provider, res.json || {});
  if (!text) throw new C1Error('AST-EMPTY', { status: res.status, provider, model, raw: 'HTTP ' + res.status + ' with no text. ' + JSON.stringify(res.json || {}).slice(0, 400) });
  return text;
}
/* Full call: retries with backoff, then the fallback model. Returns { text, model, attempts }. o.onAttempt(info) lets the chat show progress. */
async function c1Call(o) {
  const { provider, model, apiKey, system, messages } = o, pv = PROVIDERS[provider], S = P.settings;
  if (!pv) throw new C1Error('AST-UNK', { raw: 'Unknown provider ' + provider });
  if (!apiKey && !pv.keyless) throw new C1Error('AST-KEY', { provider, model });
  const retries = o.retries != null ? o.retries : (S.c1Retries != null ? Number(S.c1Retries) : 2), timeoutMs = (Number(S.c1TimeoutSec) || 120) * 1000;
  const fb = o.fallback !== undefined ? o.fallback : ((S.c1Fallback || {})[provider] || '');
  const models = [model].concat(fb && fb !== model ? [fb] : []), attempts = []; let last = null;
  for (let mi = 0; mi < models.length; mi++) {
    for (let t = 0; t <= retries; t++) {
      if (o.onAttempt) o.onAttempt({ model: models[mi], n: attempts.length + 1, fallback: mi > 0 });
      try { const text = await c1Once(provider, models[mi], apiKey, system, messages, timeoutMs); attempts.push({ model: models[mi], ok: true }); return { text, model: models[mi], attempts }; }
      catch (e) {
        if (!(e instanceof C1Error)) throw e;
        attempts.push({ model: models[mi], code: e.code, status: e.status }); e.attempts = attempts; last = e;
        const canRetry = e.retry && t < retries;
        if (!canRetry) break;
        const wait = Math.min(20000, e.retryAfter ? e.retryAfter * 1000 : 1500 * Math.pow(2, t) + Math.floor(Math.random() * 400));
        if (o.onAttempt) o.onAttempt({ model: models[mi], waiting: wait, code: e.code });
        await c1Sleep(wait);
      }
    }
    /* try the fallback model only when this one failed for a reason another model could fix */
    if (!last || !(last.retry || last.code === 'AST-404' || last.code === 'AST-403')) break;
  }
  if (last) { last.attempts = attempts; throw last; }
  throw new C1Error('AST-UNK', { provider, model });
}
/* The model used by the current chat window, or the default. Test connection uses it so a green Test means the chat model works. */
function c1TestModel(k) {
  const A = P.ui.asst || {};
  return (A.provider === k && A.model) ? A.model : resolveModel(P.settings, k, '');
}
/* Test one provider with the model the chat actually uses. big=true sends a request of realistic size. Returns a plain object, never throws. */
async function c1TestConnection(k, big) {
  const model = c1TestModel(k), pad = big ? ('Background notes for the test. ' + 'The quick brown fox jumps over the lazy dog. ').repeat(150) : '', t0 = Date.now();
  try {
    const r = await c1Call({ provider: k, model, apiKey: P.getKey(k), system: pad + 'Reply with the single word OK.', messages: [{ role: 'user', content: 'ping' }], retries: 0, fallback: '' });
    return { ok: true, ms: Date.now() - t0, model, big, text: r.text.slice(0, 30) };
  } catch (e) { return { ok: false, ms: Date.now() - t0, model, big, err: e }; }
}
function c1TestLine(r, label) {
  if (r.ok) return '✓ ' + label + ' replied in ' + (r.ms / 1000).toFixed(1) + ' s using ' + r.model + (r.big ? ' (full-size request, about 1,700 tokens)' : ' (tiny request). A real chat sends far more text, so it can still fail while this passes') + '.';
  const e = r.err; return (e && e.code ? '[' + e.code + '] ' + e.title : String((e && e.message) || e)) + ' (tested ' + r.model + (r.big ? ', full-size request' : '') + ')';
}
/* Collapsible card for a failed request: code, what happened, what to do, and the raw provider message. Used in the chat and in settings. */
function c1ErrorCard(err, o) {
  o = o || {};
  const e = err instanceof C1Error ? err : new C1Error('AST-UNK', { raw: String((err && err.message) || err) });
  const box = h('div', { class: 'hub-msg err hub-c1-err hub-as-err' }), tried = (e.attempts || []).filter((a) => !a.ok);
  box.append(h('div', { class: 'hub-c1-errhd' }, h('span', { class: 'hub-as-eic', 'aria-hidden': 'true' }, ico('flag')), h('span', { class: 'hub-c1-code', 'data-tip': 'The code is stable: you can search for it or quote it when reporting a problem', text: e.code }), h('b', { text: e.title })),
    h('div', { class: 'hub-c1-what', text: e.what }),
    h('div', { class: 'hub-c1-todo' }, h('b', { text: 'What to do: ' }), e.todo));
  if (e.code === 'AST-503' || e.code === 'AST-529' || e.code === 'AST-500' || e.code === 'AST-502' || e.code === 'AST-504') {
    box.append(h('details', { class: 'hub-c1-det hub-c1-why' }, h('summary', { text: 'Why did the connection test pass?' }), h('div', { class: 'hub-muted hub-small', text: 'The test sends a few words to your default model. This chat sends your notes and instructions' + (o.tokens ? ' (about ' + o.tokens + ' tokens)' : '') + ' to ' + (e.model || 'the chat model') + ', which may be a busier model. Overload errors come and go by model and size. The test now uses the same model as the chat, and has a full-size option.' })));
  }
  if (tried.length) box.append(h('div', { class: 'hub-c1-tried hub-muted hub-small', text: 'Tried ' + tried.length + ' time' + (tried.length === 1 ? '' : 's') + ': ' + tried.map((a) => a.model + ' ' + (a.status ? 'HTTP ' + a.status : a.code)).join(', ') + '.' }));
  const det = h('details', { class: 'hub-c1-det' }, h('summary', { text: 'Technical details' }),
    h('pre', { class: 'hub-c1-raw', text: ['Code: ' + e.code, 'HTTP status: ' + (e.status || 'none (no response)'), 'Provider: ' + (e.provider || '-'), 'Model: ' + (e.model || '-'), '', 'Provider message:', e.raw || '(none)'].join('\n') }),
    h('button', { class: 'hub-btn flat', text: 'Copy details', onclick: async () => { try { await navigator.clipboard.writeText('[' + e.code + '] ' + e.title + '\nHTTP ' + (e.status || '-') + ' ' + e.provider + ' ' + e.model + '\n' + (e.raw || '')); toast('Copied'); } catch (x) { toast('Could not copy here'); } } }));
  box.append(det);
  if (o.retry) box.append(h('button', { class: 'hub-btn', text: 'Try again', onclick: o.retry }));
  return box;
}
/* Settings card: retries, time limit, fallback model, and the shortcuts to rules and the property list. Shown on the Assistant page, Connection. */
function c1ReliabilityCard(again, k) {
  const S = P.settings, pv = PROVIDERS[k], save = async () => { await P.savePlugin(); again(); };
  const fb = c1Select([['', 'None', 'Show the error instead']].concat(pv.models.map((m) => [m.id, m.label, String(m.note || '').replace(/\.\s+/, ' \u00b7 ')])), (S.c1Fallback || {})[k] || '', async (v) => { S.c1Fallback = Object.assign({}, S.c1Fallback); S.c1Fallback[k] = v; await save(); }, { label: 'Fallback model', cls: 'wide' });
  return cfgCard('When the provider is busy', 'Retries, time limit and a second model', [
    cfgRow('Retries', 'Rate limits and overload errors (429, 500, 502, 503, 504, 529) are retried with a growing pause before you see an error.', seg([0, 1, 2, 3, 4].map((n) => ({ v: n, l: String(n) })), S.c1Retries != null ? Number(S.c1Retries) : 2, async (v) => { S.c1Retries = v; await save(); })),
    cfgRow('Fallback model for ' + pv.label, 'If the chosen model stays busy or unknown after the retries, this one answers instead. Your chat shows which model answered.', fb),
    cfgRow('Time limit', 'How long to wait for an answer before giving up (AST-TMO).', seg([60, 120, 240].map((n) => ({ v: n, l: n + ' s' })), Number(S.c1TimeoutSec) || 120, async (v) => { S.c1TimeoutSec = v; await save(); })),
    cfgRow('What the assistant can see', 'Rules by folder, property, tag, category, type, topic or keyword, with a live preview.', h('button', { class: 'hub-btn', text: 'Open rules', onclick: () => c1OpenRules() })),
    cfgRow('Properties it knows', 'The list of your properties, with what each is for, that goes into the property actions.', h('button', { class: 'hub-btn', text: 'Show list', onclick: async () => { await c1LoadRulebook(); new C1DictModal(P.app).open(); } }))
  ]);
}
