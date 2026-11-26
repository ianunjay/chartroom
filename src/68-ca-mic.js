/* ---------- Capture: dictation button (reuses the Life engine's recorder and Gemini transcription from the assistant) ----------
   Press the mic, speak, press it again. The words are added to the capture box so you can fix them before you press Enter.
   Needs a Gemini key (same as the assistant's mic). Nothing is saved until you press Save. */
const dictMode = () => { const v = P.settings && P.settings.dictation; return v === 'native' || v === 'gemini' ? v : 'auto'; };

const DICT_MODES = [['auto', 'Automatic', 'Built-in dictation first, then Gemini if that fails'], ['native', 'Built-in', 'Your device\'s own speech recognition. No key. May not work in desktop Obsidian'], ['gemini', 'Gemini', 'Records, then transcribes with your Gemini key']];
/* A small choose-the-engine button that sits next to every mic. */
function dictPicker() {
  const b = h('button', { type: 'button', class: 'hub-btn flat hub-ca-micm', 'aria-label': 'Choose the dictation engine', 'data-tip': 'Choose how dictation works: built-in, Gemini, or automatic', text: '\u25BE' });
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); pop(b, (p, draw) => {
    p.classList.add('hub-dictpop');
    p.append(h('div', { class: 'hub-eyebrow', text: 'Dictation engine' }));
    DICT_MODES.forEach((m) => { const on = dictMode() === m[0]; p.append(h('button', { type: 'button', class: 'hub-dictopt' + (on ? ' on' : ''), role: 'menuitemradio', 'aria-checked': String(on), onclick: async () => { P.settings.dictation = m[0]; await P.savePlugin(); draw(); } }, h('span', { class: 'tk', 'aria-hidden': 'true', text: on ? '\u2713' : '' }), h('span', { class: 'tx' }, h('span', { class: 'nm', text: m[1] }), h('span', { class: 'ds', text: m[2] })))); });
  }); });
  return b;
}
/* The browser's own speech recognition. Returns the recognizer, or null when this device has none. */
function dictNativeRun(inp, onEnd, onFail) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
  let got = false, failed = false, r;
  try {
    r = new SR(); r.continuous = true; r.interimResults = false; r.lang = (navigator.language || 'en-US');
    r.onresult = (ev) => { let t = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript; t = t.replace(/\s+/g, ' ').trim(); if (t) { got = true; inp.value = (inp.value + ' ' + t).trim(); try { inp.dispatchEvent(new Event('input')); } catch (e) { /* detached */ } } };
    r.onerror = (ev) => { failed = true; onFail(ev && ev.error, got); };
    r.onend = () => { if (!failed) onEnd(); };
    r.start(); return r;
  } catch (e) { return null; }
}
function caMic(inp) {
  const b = h('button', { type: 'button', class: 'hub-btn hub-ca-mic', 'aria-label': 'Dictate a capture', 'data-tip': 'Dictate. Your words go into the box so you can fix them before saving. Uses your device\'s built-in dictation, or Gemini if that is unavailable.' }, ico('mic'));
  let st = 'idle', rec = null, timer = null, t0 = 0;
  const paint = () => {
    b.className = 'hub-btn hub-ca-mic' + (st === 'rec' || st === 'nat' ? ' rec' : st === 'busy' ? ' wait' : '');
    b.setAttribute('aria-label', st === 'rec' || st === 'nat' ? 'Stop recording' : st === 'busy' ? 'Transcribing' : 'Dictate a capture');
    b.setAttribute('aria-pressed', st === 'rec' || st === 'nat' ? 'true' : 'false');
    if (st === 'busy') b.setAttribute('disabled', ''); else b.removeAttribute('disabled');
    b.empty(); b.append(ico(st === 'rec' || st === 'nat' ? 'stop' : 'mic'));
    if (st === 'rec' || st === 'nat') b.append(h('span', { class: 'hub-small', text: ' ' + laMmss(Date.now() - t0) }));
  };
  const reset = () => { if (timer) window.clearInterval(timer); timer = null; rec = null; st = 'idle'; paint(); };
  async function stop() {
    if (st !== 'rec' || !rec) return;
    window.clearInterval(timer); timer = null; st = 'busy'; paint();
    let text = '', err = '';
    try {
      const blob = await rec.stop(), eng = laEngine();
      if (!blob || blob.size === 0) err = 'Nothing was recorded. Try again, a little longer.';
      else { const r = await eng.transcribe(blob); if (r && typeof r === 'object') { if (r.ok === false) err = String(r.error || 'Could not turn the recording into text.'); else text = String(r.text || ''); } else text = String(r || ''); }
    } catch (e) { err = laMicError(e); }
    reset();
    text = text.replace(/\s+/g, ' ').trim();
    if (err || !text) { toast(err || 'I did not catch any words. Try again, closer to the microphone.'); return; }
    inp.value = (inp.value + ' ' + text).trim();
    try { inp.dispatchEvent(new Event('input')); inp.focus(); } catch (e) { /* detached */ }
  }
  async function start() {
    const eng = laEngine();
    if (!eng || typeof eng.recorder !== 'function') { toast('Dictation is not available here. Type instead.'); return; }
    const ready = laMicReady(); if (!ready.ok) { toast(ready.msg); return; }
    st = 'busy'; paint();
    try { rec = eng.recorder(); const r = await rec.start(); if (r && r.ok === false) throw new Error(r.error || 'could not start'); }
    catch (e) { reset(); toast(laMicError(e)); return; }
    t0 = Date.now(); st = 'rec'; paint();
    timer = window.setInterval(() => { if (!b.isConnected) { try { rec.cancel(); } catch (e) { /* gone */ } reset(); } else if (Date.now() - t0 >= LA_MAX_REC) stop(); else paint(); }, 500);
  }
  /* Native first: the browser's own speech recognition (no key, no upload by us). If it is missing or fails, fall back to the Gemini recorder, then to the keyboard's own dictation. */
  let nat = null;
  function startNative() {
    if (dictMode() === 'gemini') return false;
    nat = dictNativeRun(inp, () => { nat = null; reset(); }, (err, got) => {
      nat = null; reset();
      if (got) return;
      if (dictMode() !== 'native' && laMicReady().ok) start();
      else { try { inp.focus(); } catch (e) { /* detached */ } toast('Built-in dictation did not work here (' + (err || 'error') + '). Use your keyboard\'s mic key, or press Fn twice on a Mac.'); }
    });
    if (!nat) return false;
    st = 'nat'; t0 = Date.now(); paint(); return true;
  }
  b.addEventListener('click', () => {
    if (st === 'nat' && nat) { try { nat.stop(); } catch (e) { /* ended */ } return; }
    if (st === 'idle') { if (!startNative()) { if (dictMode() !== 'native' && laMicReady().ok) start(); else { try { inp.focus(); } catch (e) { /* detached */ } toast('Tap the box and use your keyboard\'s mic key (on a Mac, press Fn twice).'); } } }
    else if (st === 'rec') stop();
  });
  paint();
  return h('span', { class: 'hub-ca-micg' }, b, dictPicker());
}
