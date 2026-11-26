/* ---------- LP: charts for the Life page (prefix lp) ----------
   Hand-written SVG and DOM, no library. Colours come from CSS classes that use the theme variables (see the lp block in styles.css), so light and dark
   follow Obsidian. Every chart has: axes with labels, an optional goal line, a readout line (hover, tap or arrow keys; the same text is the
   native tooltip), an empty state, and it redraws to the width it is given, so it holds on a phone. No inline styles, no HTML strings. */
const lpEl = (tag, a, text) => {
  const e = activeDocument.createElementNS(SVGNS, tag);
  if (a) for (const k in a) if (a[k] != null && a[k] !== false) e.setAttribute(k, a[k]);
  if (text != null) e.textContent = text;
  return e;
};
/* A "nice" axis: a step of 1, 2 or 5 times a power of ten, and a top that is a multiple of the step. */
function lpNice(max, n) {
  if (!(max > 0)) return { max: 1, step: 1 / n };
  const raw = max / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag, step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
  return { max: Math.ceil(max / step - 1e-9) * step, step };
}
function lpNiceRange(lo, hi, n) {
  if (!(hi > lo)) { const c = hi || 1, pad = Math.max(0.5, Math.abs(c) * 0.02); lo = c - pad; hi = c + pad; }
  const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag, step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * mag;
  return { lo: Math.floor(lo / step + 1e-9) * step, hi: Math.ceil(hi / step - 1e-9) * step, step };
}
const lpTicks = (lo, hi, step) => { const t = []; for (let v = lo; v <= hi + step * 1e-6 && t.length < 12; v += step) t.push(Math.round(v / step) * step); return t; };
/* Which of n labels to print so none overlap: a fixed stride from the newest, so the last one always shows. */
function lpStride(n, w, chars) { return Math.max(1, Math.ceil((chars * 6.2 + 10) / Math.max(1, w / Math.max(1, n)))); }

/* The frame every chart shares: a readout line on top, the drawing below, redrawn when the width changes.
   draw(w, say) returns the svg (or any node). say(label, value, detail, open) sets the readout. */
function lpChart(o, draw) {
  const root = h('div', { class: 'hub-lp-chart' + (o.cls ? ' ' + o.cls : ''), 'data-hue': o.hue || null });
  const ro = h('div', { class: 'hub-lp-ro', 'aria-live': 'polite' }), box = h('div', { class: 'hub-lp-plot' });
  let base = null, w0 = 0;
  const say = (label, value, detail, open) => {
    ro.empty();
    if (label == null) { if (base) say(base[0], base[1], base[2], base[3]); return; }
    add(ro, [h('b', { class: 'hub-lp-rol', text: label }), value != null && value !== '' ? h('span', { class: 'hub-lp-rov', text: value }) : null, detail ? h('span', { class: 'hub-lp-rod', text: detail }) : null,
      open ? h('button', { class: 'hub-btn flat sm hub-lp-roopen', text: open.label || 'Open', 'data-tip': open.tip || 'Open this in your notes', onclick: open.run }) : null]);
  };
  root.setBase = (label, value, detail) => { base = [label, value, detail]; say(label, value, detail); };
  const paint = () => {
    const w = Math.max(240, Math.min(1200, Math.round(box.clientWidth || o.width || 320)));
    if (w0 && Math.abs(w - w0) < 8) return; w0 = w;
    box.empty(); try { box.append(draw(w, say)); } catch (e) { console.error(NAME() + ' chart failed', e); box.append(h('div', { class: 'hub-muted hub-small', text: 'This chart could not be drawn.' })); }
  };
  root.append(ro, box); paint();
  if (typeof ResizeObserver !== 'undefined') {
    try { const rz = new ResizeObserver(() => { if (!root.isConnected) { rz.disconnect(); return; } paint(); }); rz.observe(box); } catch (e) { /* the first paint stands */ }
  }
  root.paint = paint;
  return root;
}
/* Pointer, tap and arrow keys on a column chart. Columns are the hit rects; the svg is the one tab stop. */
function lpBind(svg, hits, pick, back) {
  let cur = -1;
  const sel = (i, keep) => { cur = i; hits.forEach((r, j) => r.classList.toggle('on', j === i)); if (i >= 0) pick(i); else if (!keep) back(); };
  hits.forEach((r, i) => {
    r.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') sel(i); });
    r.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && cur === i) sel(-1); });
    r.addEventListener('click', () => sel(i));
  });
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('keydown', (e) => {
    if (!hits.length) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); sel(cur < 0 ? hits.length - 1 : Math.max(0, Math.min(hits.length - 1, cur + (e.key === 'ArrowRight' ? 1 : -1)))); }
    else if (e.key === 'Home') { e.preventDefault(); sel(0); } else if (e.key === 'End') { e.preventDefault(); sel(hits.length - 1); } else if (e.key === 'Escape') sel(-1);
  });
}
const lpSvg = (w, ht, label) => lpEl('svg', { viewBox: '0 0 ' + w + ' ' + ht, width: '100%', height: ht, class: 'hub-lp-svg', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
const lpTitle = (el, text) => { el.append(lpEl('title', null, text)); return el; };

/* ----- columns: one value per period, a goal line, bars over or under it tinted ----- */
/* pts: [{ k, l (axis label), value, tip, sub, open: {label, run} }]   o: { goal, goalName, mode: 'cap' | 'reach', fmt, unit, height, label, hue, avg } */
function lpBars(pts, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), n = pts.length, ht = o.height || 190;
  const vals = pts.map((p) => lpN(p.value)), peak = Math.max(0, ...vals), total = vals.reduce((a, b) => a + b, 0), act = vals.filter((v) => v > 0).length;
  const root = lpChart({ cls: 'hub-lp-bars', hue: o.hue || 'sage' }, (w, say) => {
    const goal = o.goal > 0 ? o.goal : 0, nice = lpNice(Math.max(peak, goal * 1.08), 4), ticks = lpTicks(0, nice.max, nice.step);
    const lw = Math.max(...ticks.map((t) => lpAx(t).length)) * 6.4 + 12, L = lw, R = 8, T = 10, B = 24, pw = w - L - R, ph = ht - T - B, pitch = pw / Math.max(1, n), bw = Math.max(2, Math.min(34, pitch * 0.68));
    const svg = lpSvg(w, ht, (o.label || 'Chart') + ', ' + n + ' bars' + (goal ? ', ' + (o.goalName || 'goal').toLowerCase() + ' ' + f(goal) : '') + '. Use the left and right arrow keys to read each bar.');
    const y = (v) => T + ph - (v / nice.max) * ph;
    ticks.forEach((t) => { svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), class: t === 0 ? 'hub-lp-base' : 'hub-lp-grid' }), lpEl('text', { x: L - 6, y: y(t) + 3.5, class: 'hub-lp-ax', 'text-anchor': 'end' }, lpAx(t))); });
    const hits = [], step = lpStride(n, pw, Math.max(...pts.map((p) => lpS(p.l).length), 1));
    pts.forEach((p, i) => {
      const cx = L + pitch * (i + 0.5), v = lpN(p.value), cls = 'hub-lp-bar' + (v <= 0 ? ' zero' : goal && o.mode === 'cap' && v > goal ? ' over' : goal && o.mode === 'reach' && v >= goal ? ' met' : '');
      if (v > 0) svg.append(lpEl('rect', { x: cx - bw / 2, y: y(v), width: bw, height: Math.max(1.5, T + ph - y(v)), rx: Math.min(3, bw / 2), class: cls }));
      else svg.append(lpEl('line', { x1: cx - Math.min(bw, 8) / 2, x2: cx + Math.min(bw, 8) / 2, y1: y(0) - 0.75, y2: y(0) - 0.75, class: 'hub-lp-nil' }));
      if ((n - 1 - i) % step === 0 && p.l) svg.append(lpEl('text', { x: cx, y: ht - 7, class: 'hub-lp-ax', 'text-anchor': 'middle' }, lpS(p.l)));
      const hit = lpEl('rect', { x: cx - pitch / 2, y: T, width: pitch, height: ph + B - 4, class: 'hub-lp-hit', 'aria-hidden': 'true' });
      lpTitle(hit, p.tip || (p.k + ': ' + f(v))); svg.append(hit); hits.push(hit);
    });
    if (goal) {
      svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(goal), y2: y(goal), class: 'hub-lp-goal' }));
      const gt = (o.goalName || 'Goal') + ' ' + f(goal), onTop = y(goal) > T + 12;
      svg.append(lpEl('text', { x: w - R - 2, y: onTop ? y(goal) - 4 : y(goal) + 11, class: 'hub-lp-goaltx', 'text-anchor': 'end' }, gt));
    }
    lpBind(svg, hits, (i) => { const p = pts[i], v = lpN(p.value), d = goal && v > 0 ? (v >= goal ? '+' : '−') + f(Math.abs(v - goal)) + ' vs ' + (o.goalName || 'goal').toLowerCase() : ''; say(p.tipLabel || p.k, v > 0 ? f(v) + (o.unit ? ' ' + o.unit : '') : 'nothing logged', [p.sub, d].filter(Boolean).join(' · '), p.open); }, () => say());
    return svg;
  });
  const avgAct = act ? total / act : 0;
  root.setBase(o.baseLabel || (act ? 'Average' : 'No data'), act ? f(avgAct) + (o.unit ? ' ' + o.unit : '') : '', act ? 'over the ' + act + ' ' + (o.noun || 'day') + (act === 1 ? '' : 's') + ' with entries (' + (n - act) + ' empty)' + (o.goal > 0 ? ' · ' + lpGoalNote(vals, o.goal, o.mode, o.noun || 'day') : '') : 'Tap a bar for details once something is logged');
  return root;
}
function lpGoalNote(vals, goal, mode, noun) {
  const a = vals.filter((v) => v > 0); if (!a.length) return '';
  const hit = mode === 'cap' ? a.filter((v) => v <= goal).length : a.filter((v) => v >= goal).length;
  return hit + ' of ' + a.length + ' ' + (noun || 'day') + (a.length === 1 ? '' : 's') + (mode === 'cap' ? ' under' : ' at or over') + ' the goal';
}

/* ----- a line over time with an area under it, for weight and sleep. Gaps stay gaps. ----- */
/* pts: [{ k, l, value|null, tip, sub, open }]   o: { fmt, unit, avg (days for the moving average), goal, height, label, hue, flat (do not start at zero) } */
function lpArea(pts, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), ht = o.height || 190, n = pts.length;
  const have = pts.map((p, i) => ({ i, v: p.value == null ? null : lpN(p.value) })).filter((x) => x.v != null && x.v > 0);
  const root = lpChart({ cls: 'hub-lp-area', hue: o.hue || 'sky' }, (w, say) => {
    if (!have.length) return h('div', { class: 'hub-lp-nodata hub-muted hub-small', text: 'Nothing to draw yet.' });
    const lo0 = Math.min(...have.map((x) => x.v), o.goal > 0 ? o.goal : Infinity), hi0 = Math.max(...have.map((x) => x.v), o.goal > 0 ? o.goal : -Infinity);
    const sc = o.flat === false ? { lo: 0, hi: lpNice(hi0, 4).max, step: lpNice(hi0, 4).step } : lpNiceRange(lo0 - (hi0 - lo0) * 0.12, hi0 + (hi0 - lo0) * 0.12, 4), ticks = lpTicks(sc.lo, sc.hi, sc.step);
    const lw = Math.max(...ticks.map((t) => lpAx(t).length)) * 6.4 + 12, L = lw, R = 10, T = 10, B = 24, pw = w - L - R, ph = ht - T - B, pitch = pw / Math.max(1, n - 1 || 1);
    const x = (i) => (n === 1 ? L + pw / 2 : L + pitch * i), y = (v) => T + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph;
    const svg = lpSvg(w, ht, (o.label || 'Trend') + ', ' + have.length + ' readings. Use the arrow keys to read each day.');
    ticks.forEach((t) => svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), class: 'hub-lp-grid' }), lpEl('text', { x: L - 6, y: y(t) + 3.5, class: 'hub-lp-ax', 'text-anchor': 'end' }, lpAx(t))));
    const step = lpStride(n, pw, Math.max(...pts.map((p) => lpS(p.l).length), 1));
    pts.forEach((p, i) => { if ((n - 1 - i) % step === 0 && p.l) svg.append(lpEl('text', { x: x(i), y: ht - 7, class: 'hub-lp-ax', 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, lpS(p.l))); });
    if (o.goal > 0) { svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(o.goal), y2: y(o.goal), class: 'hub-lp-goal' }), lpEl('text', { x: w - R - 2, y: y(o.goal) - 4, class: 'hub-lp-goaltx', 'text-anchor': 'end' }, 'Goal ' + f(o.goal))); }
    /* segments of consecutive days that have a reading; a short gap (up to 3 days) is bridged with a faint line, a long gap breaks the line */
    const segs = []; let cur = null, last = -9;
    have.forEach((q) => { if (cur && q.i - last <= 1) cur.push(q); else { cur = [q]; segs.push(cur); } last = q.i; });
    const bridges = []; for (let s = 1; s < segs.length; s++) { const a = segs[s - 1][segs[s - 1].length - 1], b = segs[s][0]; if (b.i - a.i <= 4) bridges.push([a, b]); }
    segs.forEach((sg) => { if (sg.length > 1) svg.append(lpEl('path', { d: 'M' + x(sg[0].i) + ' ' + y(sc.lo) + ' ' + sg.map((q) => 'L' + x(q.i) + ' ' + y(q.v)).join(' ') + ' L' + x(sg[sg.length - 1].i) + ' ' + y(sc.lo) + ' Z', class: 'hub-lp-fill' })); });
    bridges.forEach(([a, b]) => svg.append(lpEl('line', { x1: x(a.i), y1: y(a.v), x2: x(b.i), y2: y(b.v), class: 'hub-lp-bridge' })));
    segs.forEach((sg) => { if (sg.length > 1) svg.append(lpEl('path', { d: sg.map((q, j) => (j ? 'L' : 'M') + x(q.i) + ' ' + y(q.v)).join(' '), class: 'hub-lp-line' })); });
    if (o.avg > 1) {
      const m = []; have.forEach((q) => { const win = have.filter((r) => r.i <= q.i && r.i > q.i - o.avg); if (win.length >= Math.min(3, o.avg)) m.push({ i: q.i, v: win.reduce((a, r) => a + r.v, 0) / win.length }); });
      if (m.length > 1) svg.append(lpEl('path', { d: m.map((q, j) => (j ? 'L' : 'M') + x(q.i) + ' ' + y(q.v)).join(' '), class: 'hub-lp-avg' }));
    }
    const dots = have.length <= 70 ? have : [have[have.length - 1]];
    dots.forEach((q) => svg.append(lpEl('circle', { cx: x(q.i), cy: y(q.v), r: have.length > 40 ? 2 : 3, class: 'hub-lp-dot' + (q === have[have.length - 1] ? ' last' : '') })));
    const hits = pts.map((p, i) => { const hit = lpEl('rect', { x: x(i) - Math.max(pitch, 4) / 2, y: T, width: Math.max(pitch, 4), height: ph + B - 4, class: 'hub-lp-hit', 'aria-hidden': 'true' }); lpTitle(hit, p.tip || p.k); svg.append(hit); return hit; });
    lpBind(svg, hits, (i) => { const p = pts[i], v = p.value == null ? 0 : lpN(p.value); say(p.tipLabel || p.k, v > 0 ? f(v) + (o.unit ? ' ' + o.unit : '') : 'no reading', p.sub || '', p.open); }, () => say());
    return svg;
  });
  if (have.length) { const a = have[0].v, b = have[have.length - 1].v, d = Math.round((b - a) * 10) / 10; root.setBase('Latest', f(b) + (o.unit ? ' ' + o.unit : ''), have.length + (have.length === 1 ? ' reading' : ' readings') + (have.length > 1 ? ' · ' + (d > 0 ? '+' : d < 0 ? '−' : '') + f(Math.abs(d)) + (o.unit ? ' ' + o.unit : '') + ' since the first' : '')); }
  else root.setBase('No readings', '', 'Nothing logged in this range');
  return root;
}

/* ----- stacked columns: each period split by category. Shows where the money goes over time. ----- */
/* periods: [{ k, l, parts: { cat: value }, tip }]   cats: ordered category names (the rest are merged into Other by the caller)   o: { fmt, height, label } */
function lpStack(periods, cats, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), ht = o.height || 200, n = periods.length;
  const tot = periods.map((p) => cats.reduce((a, c) => a + lpN(p.parts[c]), 0)), peak = Math.max(0, ...tot);
  const root = lpChart({ cls: 'hub-lp-stack' }, (w, say) => {
    const goal = o.goal > 0 ? o.goal : 0, nice = lpNice(Math.max(peak, goal * 1.05), 4), ticks = lpTicks(0, nice.max, nice.step);
    const L = Math.max(...ticks.map((t) => lpAx(t).length)) * 6.4 + 12, R = 8, T = 10, B = 24, pw = w - L - R, ph = ht - T - B, pitch = pw / Math.max(1, n), bw = Math.max(4, Math.min(46, pitch * 0.66));
    const y = (v) => T + ph - (v / nice.max) * ph, svg = lpSvg(w, ht, (o.label || 'Spending by category') + ' over ' + n + ' periods.');
    ticks.forEach((t) => svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), class: t === 0 ? 'hub-lp-base' : 'hub-lp-grid' }), lpEl('text', { x: L - 6, y: y(t) + 3.5, class: 'hub-lp-ax', 'text-anchor': 'end' }, lpAx(t))));
    const step = lpStride(n, pw, Math.max(...periods.map((p) => lpS(p.l).length), 1)), hits = [];
    periods.forEach((p, i) => {
      const cx = L + pitch * (i + 0.5); let acc = 0;
      cats.forEach((c, ci) => { const v = lpN(p.parts[c]); if (v <= 0) return; svg.append(lpEl('rect', { x: cx - bw / 2, y: y(acc + v), width: bw, height: Math.max(1, y(acc) - y(acc + v) - 0.6), class: 'hub-lp-seg hub-lp-c' + (ci % 8) })); acc += v; });
      if ((n - 1 - i) % step === 0 && p.l) svg.append(lpEl('text', { x: cx, y: ht - 7, class: 'hub-lp-ax', 'text-anchor': 'middle' }, lpS(p.l)));
      const hit = lpEl('rect', { x: cx - pitch / 2, y: T, width: pitch, height: ph + B - 4, class: 'hub-lp-hit', 'aria-hidden': 'true' }); lpTitle(hit, p.tip || p.k + ': ' + f(tot[i])); svg.append(hit); hits.push(hit);
    });
    if (goal) svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(goal), y2: y(goal), class: 'hub-lp-goal' }), lpEl('text', { x: w - R - 2, y: y(goal) - 4, class: 'hub-lp-goaltx', 'text-anchor': 'end' }, (o.goalName || 'Budget') + ' ' + f(goal)));
    lpBind(svg, hits, (i) => { const p = periods[i], top = cats.map((c) => [c, lpN(p.parts[c])]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3); say(p.tipLabel || p.k, f(tot[i]), top.map((x) => x[0] + ' ' + f(x[1])).join(' · '), p.open); }, () => say());
    return svg;
  });
  const sum = tot.reduce((a, b) => a + b, 0);
  root.setBase('Total', f(sum), n + (n === 1 ? ' period' : ' periods') + ' · average ' + f(n ? sum / n : 0) + ' each');
  root.legend = h('div', { class: 'hub-lp-legend', role: 'list' }, cats.map((c, ci) => h('span', { class: 'hub-lp-lg', role: 'listitem' }, h('i', { class: 'hub-lp-sw hub-lp-c' + (ci % 8) }), lpClip(c, 22), h('b', { class: 'hub-lp-lv', text: f(periods.reduce((a, p) => a + lpN(p.parts[c]), 0)) }))));
  return root;
}

/* ----- two columns per period (income and spending) ----- */
function lpPairs(periods, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), ht = o.height || 190, n = periods.length, peak = Math.max(0, ...periods.map((p) => Math.max(lpN(p.a), lpN(p.b))));
  const root = lpChart({ cls: 'hub-lp-pairs' }, (w, say) => {
    const nice = lpNice(peak, 4), ticks = lpTicks(0, nice.max, nice.step), L = Math.max(...ticks.map((t) => lpAx(t).length)) * 6.4 + 12, R = 8, T = 10, B = 24, pw = w - L - R, ph = ht - T - B, pitch = pw / Math.max(1, n), bw = Math.max(3, Math.min(22, pitch * 0.34));
    const y = (v) => T + ph - (v / nice.max) * ph, svg = lpSvg(w, ht, (o.label || 'Income against spending') + ' over ' + n + ' periods.');
    ticks.forEach((t) => svg.append(lpEl('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), class: t === 0 ? 'hub-lp-base' : 'hub-lp-grid' }), lpEl('text', { x: L - 6, y: y(t) + 3.5, class: 'hub-lp-ax', 'text-anchor': 'end' }, lpAx(t))));
    const step = lpStride(n, pw, Math.max(...periods.map((p) => lpS(p.l).length), 1)), hits = [];
    periods.forEach((p, i) => {
      const cx = L + pitch * (i + 0.5), a = lpN(p.a), b = lpN(p.b);
      if (a > 0) svg.append(lpEl('rect', { x: cx - bw - 1, y: y(a), width: bw, height: Math.max(1.5, T + ph - y(a)), rx: 2, class: 'hub-lp-in' }));
      if (b > 0) svg.append(lpEl('rect', { x: cx + 1, y: y(b), width: bw, height: Math.max(1.5, T + ph - y(b)), rx: 2, class: 'hub-lp-out' }));
      if ((n - 1 - i) % step === 0 && p.l) svg.append(lpEl('text', { x: cx, y: ht - 7, class: 'hub-lp-ax', 'text-anchor': 'middle' }, lpS(p.l)));
      const hit = lpEl('rect', { x: cx - pitch / 2, y: T, width: pitch, height: ph + B - 4, class: 'hub-lp-hit', 'aria-hidden': 'true' }); lpTitle(hit, p.k + ': in ' + f(a) + ', out ' + f(b)); svg.append(hit); hits.push(hit);
    });
    lpBind(svg, hits, (i) => { const p = periods[i], net = lpN(p.a) - lpN(p.b); say(p.tipLabel || p.k, 'net ' + (net < 0 ? '−' : net > 0 ? '+' : '') + f(Math.abs(net)), 'in ' + f(lpN(p.a)) + ' · out ' + f(lpN(p.b))); }, () => say());
    return svg;
  });
  const a = periods.reduce((s, p) => s + lpN(p.a), 0), b = periods.reduce((s, p) => s + lpN(p.b), 0);
  root.setBase('Whole range', 'net ' + (a - b < 0 ? '−' : a - b > 0 ? '+' : '') + f(Math.abs(a - b)), 'in ' + f(a) + ' · out ' + f(b));
  root.legend = h('div', { class: 'hub-lp-legend', role: 'list' }, h('span', { class: 'hub-lp-lg', role: 'listitem' }, h('i', { class: 'hub-lp-sw hub-lp-sin' }), o.aName || 'Income', h('b', { class: 'hub-lp-lv', text: f(a) })), h('span', { class: 'hub-lp-lg', role: 'listitem' }, h('i', { class: 'hub-lp-sw hub-lp-sout' }), o.bName || 'Spent', h('b', { class: 'hub-lp-lv', text: f(b) })));
  return root;
}

/* ----- ring: a goal as a circle. Past the goal the ring is full and turns to the warning colour only when over is true. ----- */
function lpRing(frac, o) {
  o = o || {}; const size = o.size || 84, sw = Math.max(6, Math.round(size / 10)), r = (size - sw) / 2, c = 2 * Math.PI * r, f = Math.max(0, isFinite(frac) ? frac : 0), shown = Math.min(1, f);
  const svg = lpEl('svg', { viewBox: '0 0 ' + size + ' ' + size, width: size, height: size, class: 'hub-lp-ring' + (f > 1 && o.over ? ' over' : f >= 1 ? ' full' : ''), role: 'img', 'aria-label': o.label || Math.round(f * 100) + ' percent' });
  svg.append(lpEl('circle', { cx: size / 2, cy: size / 2, r, class: 'hub-lp-rtrack', 'stroke-width': sw }));
  if (shown > 0) svg.append(lpEl('circle', { cx: size / 2, cy: size / 2, r, class: 'hub-lp-rval', 'stroke-width': sw, 'stroke-dasharray': (c * shown).toFixed(2) + ' ' + c.toFixed(2), transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')' }));
  svg.append(lpEl('text', { x: size / 2, y: size / 2 + (o.sub ? -1 : 4), class: 'hub-lp-rtx', 'text-anchor': 'middle' }, o.text != null ? o.text : Math.round(f * 100) + '%'));
  if (o.sub) svg.append(lpEl('text', { x: size / 2, y: size / 2 + 12, class: 'hub-lp-rsub', 'text-anchor': 'middle' }, o.sub));
  return svg;
}
/* ----- donut: shares of a whole, with the total in the middle ----- */
function lpDonut(parts, o) {
  o = o || {}; const size = o.size || 132, sw = 16, r = (size - sw) / 2, c = 2 * Math.PI * r, tot = parts.reduce((a, p) => a + Math.max(0, lpN(p.v)), 0);
  const svg = lpEl('svg', { viewBox: '0 0 ' + size + ' ' + size, width: size, height: size, class: 'hub-lp-donut', role: 'img', 'aria-label': (o.label || 'Shares') + (o.center ? ', total ' + o.center + ' ' + (o.centerSub || '') : '') + ': ' + parts.map((p) => p.l + ' ' + Math.round((lpN(p.v) / (tot || 1)) * 100) + '%').join(', ') });
  svg.append(lpEl('circle', { cx: size / 2, cy: size / 2, r, class: 'hub-lp-rtrack', 'stroke-width': sw }));
  let off = 0;
  parts.forEach((p, i) => {
    const v = Math.max(0, lpN(p.v)); if (!v || !tot) return; const len = (v / tot) * c, gap = parts.length > 1 ? Math.min(2, len * 0.2) : 0;
    const arc = lpEl('circle', { cx: size / 2, cy: size / 2, r, class: 'hub-lp-darc hub-lp-c' + (i % 8), 'stroke-width': sw, 'stroke-dasharray': Math.max(0.5, len - gap).toFixed(2) + ' ' + (c - Math.max(0.5, len - gap)).toFixed(2), 'stroke-dashoffset': (-off).toFixed(2), transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')' });
    lpTitle(arc, p.l + ': ' + lpFmt(v) + ' (' + Math.round((v / tot) * 100) + '%)'); svg.append(arc); off += len;
  });
  if (o.center) add(svg, [lpEl('text', { x: size / 2, y: size / 2 + 2, class: 'hub-lp-rtx', 'text-anchor': 'middle' }, o.center), o.centerSub ? lpEl('text', { x: size / 2, y: size / 2 + 16, class: 'hub-lp-rsub', 'text-anchor': 'middle' }, o.centerSub) : null]);
  return svg;
}
/* ----- calendar heat map: one square per day, weeks across, like a contribution graph ----- */
/* map: { 'YYYY-MM-DD': number }   o: { goal (full colour at or over it), fmt, unit, hue, weeks, onpick(k), label, openDay(k) } */
function lpHeat(map, o) {
  o = o || {}; const f = o.fmt || ((v) => lpFmt(v)), td = todayKey(), vals = Object.keys(map).map((k) => lpN(map[k])).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p) => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))] : 1), cut = o.goal > 0 ? [o.goal * 0.25, o.goal * 0.6, o.goal * 0.9] : [q(0.25), q(0.5), q(0.8)];
  const level = (v) => (v <= 0 ? 0 : v <= cut[0] ? 1 : v <= cut[1] ? 2 : v <= cut[2] ? 3 : 4);
  let R = null;
  const setB = (n) => { if (R) R.setBase(o.baseLabel || 'Days with entries', String(n), n ? 'Tap a day for details' : 'Nothing logged in this range yet'); };
  const root = lpChart({ cls: 'hub-lp-heat', hue: o.hue || 'sage' }, (w, say) => {
    const gap = 3, L = 26, minCell = 11, maxW = o.weeks || 26, weeks = Math.max(8, Math.min(maxW, Math.floor((w - L - 4) / (minCell + gap)))), cell = Math.max(minCell, Math.min(18, Math.floor((w - L - 4) / weeks) - gap));
    const T = 16, ht = T + 7 * (cell + gap) + 2, svg = lpSvg(w, ht, (o.label || 'Calendar') + ', last ' + weeks + ' weeks. Use the arrow keys to move through the days.');
    const end = D(td), dow = (end.getDay() + 6) % 7, start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - dow - (weeks - 1) * 7);
    ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((t, i) => { if (t) svg.append(lpEl('text', { x: L - 5, y: T + i * (cell + gap) + cell - 2, class: 'hub-lp-ax', 'text-anchor': 'end' }, t)); });
    const hits = [], days = []; let lastM = -1, lastX = -99;
    { const from = key(start); setB(Object.keys(map).filter((k) => k >= from && k <= td && lpN(map[k]) > 0).length); } /* distinct days inside the grid, not every day ever logged */
    for (let wk = 0; wk < weeks; wk++) {
      const mon = new Date(start.getFullYear(), start.getMonth(), start.getDate() + wk * 7), x = L + wk * (cell + gap);
      if (mon.getMonth() !== lastM && x - lastX >= 30) { svg.append(lpEl('text', { x, y: 10, class: 'hub-lp-ax' }, MONTHS[mon.getMonth()].slice(0, 3) + (mon.getMonth() === 0 ? ' ' + String(mon.getFullYear()).slice(2) : ''))); lastX = x; }
      lastM = mon.getMonth();
      for (let d = 0; d < 7; d++) {
        const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + wk * 7 + d), k = key(day); if (k > td) continue;
        const v = lpN(map[k]), rect = lpEl('rect', { x, y: T + d * (cell + gap), width: cell, height: cell, rx: Math.max(2, cell / 5), class: 'hub-lp-cell l' + level(v) + (k === td ? ' now' : '') + ' hub-lp-hit', 'data-k': k });
        lpTitle(rect, lpDay(k, true) + ': ' + (v > 0 ? f(v) + (o.unit ? ' ' + o.unit : '') : 'nothing logged')); svg.append(rect); hits.push(rect); days.push(k);
      }
    }
    lpBind(svg, hits, (i) => { const k = days[i], v = lpN(map[k]); say(lpDay(k, true), v > 0 ? f(v) + (o.unit ? ' ' + o.unit : '') : 'nothing logged', o.goal > 0 && v > 0 ? Math.round((v / o.goal) * 100) + '% of goal' : '', o.openDay ? { label: 'Open day', run: () => o.openDay(k), tip: 'Open this day in your notes' } : null); if (o.onpick) o.onpick(k); }, () => say());
    return svg;
  });
  R = root; { const from = addDays(td, -7 * (o.weeks || 26)); setB(Object.keys(map).filter((k) => k >= from && lpN(map[k]) > 0).length); }
  root.legend = h('div', { class: 'hub-lp-legend hub-lp-scale', 'aria-hidden': 'true' }, h('span', { class: 'hub-muted hub-small', text: 'Less' }), [0, 1, 2, 3, 4].map((i) => h('i', { class: 'hub-lp-sw hub-lp-cell l' + i, 'data-lv': String(i) })), h('span', { class: 'hub-muted hub-small', text: 'More' }));
  return root;
}
/* ----- ranked bars as a list: long names truncate, the whole name is the tooltip; a row can open or filter ----- */
/* items: [{ label, value, text (right side), sub, share (0..1, defaults to value over max), hue, onclick, ci }] */
function lpRank(items, o) {
  o = o || {}; const max = Math.max(1e-9, ...items.map((x) => lpN(x.value))), box = h('div', { class: 'hub-lp-rank', role: 'list', 'aria-label': o.label || 'Ranking' });
  items.forEach((x, i) => {
    const sh = x.share != null ? x.share : lpN(x.value) / max, clk = typeof x.onclick === 'function';
    const row = h('div', { class: 'hub-lp-rr' + (clk ? ' clk' : '') + (x.on ? ' on' : ''), role: clk ? 'button' : 'listitem', tabindex: clk ? '0' : null, 'data-tip': x.tip || (x.label + (x.sub ? ' · ' + x.sub : '')), onclick: clk ? x.onclick : null },
      h('span', { class: 'hub-lp-rn', text: String(i + 1) }), h('span', { class: 'hub-lp-rl' }, h('span', { class: 'hub-lp-rlt', text: lpClip(x.label, 48) }), x.sub ? h('span', { class: 'hub-lp-rls', text: x.sub }) : null),
      h('span', { class: 'hub-lp-rb', 'aria-hidden': 'true' }, h('i', { class: 'hub-lp-rbi hub-lp-w' + Math.max(1, Math.round(Math.max(0, Math.min(1, sh)) * 20)) + ' hub-lp-c' + ((x.ci != null ? x.ci : o.ci != null ? o.ci : 0) % 8) })),
      h('span', { class: 'hub-lp-rv', text: x.text != null ? x.text : lpFmt(x.value) }));
    box.append(row);
  });
  return box;
}
/* a tiny line for a tile: values oldest first */
function lpSpark(values, o) {
  o = o || {}; const w = o.w || 96, ht = o.h || 28, vs = values.map(lpN), mx = Math.max(...vs, 0), mn = Math.min(...vs, 0);
  const svg = lpEl('svg', { viewBox: '0 0 ' + w + ' ' + ht, width: w, height: ht, class: 'hub-lp-spark', 'aria-hidden': 'true' });
  if (vs.length < 2 || mx === mn && mx === 0) { svg.append(lpEl('line', { x1: 0, x2: w, y1: ht - 2, y2: ht - 2, class: 'hub-lp-nil' })); return svg; }
  const pts = vs.map((v, i) => [(i / (vs.length - 1)) * (w - 4) + 2, ht - 3 - ((v - mn) / (mx - mn || 1)) * (ht - 6)]);
  svg.append(lpEl('path', { d: 'M2 ' + (ht - 1) + ' ' + pts.map((p) => 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ' L' + (w - 2) + ' ' + (ht - 1) + ' Z', class: 'hub-lp-fill' }), lpEl('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' '), class: 'hub-lp-line' }));
  return svg;
}
