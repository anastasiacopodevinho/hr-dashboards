/* hr-charts.js — библиотека графиков дизайн-системы v2.
   Подключается к любой странице рядом с components_v2.css, ничего не требует: ни демо, ни данных, ни внешних файлов.
   Всё рисуется на SVG и разметке классов hr-*, цвета берутся только из токенов (var(--hr-…)).

   window.HRChart:
     line, bars, hbars, donut, waterfall, heatmap, spark, funnel, pyramid, flow, share, range, timeline,
     bullets, diverge, cell.{bullet, diverge, share, trend, delta}   — графики и ячейки таблиц
     tip, bindTip, tipHtml, color, lineOf, ink, onFill, rank, fmt     — подсказка, цвета (заливка, линия, текст, текст на заливке), форматы
   Каждый график: HRChart.имя(контейнер, параметры) → { redraw(), update(новые параметры), destroy() }.
   Полное описание параметров — README.md, раздел «API графиков». */
(() => {
'use strict';
const SVGNS = 'http://www.w3.org/2000/svg';
const $ = (s, r = document) => typeof s === 'string' ? r.querySelector(s) : s;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Форматы ---------- */
const nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
const minus = s => String(s).replace(/^-/, '−');
const signed = (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v), d);
const pct = (v, d = 1) => nf(v, d) + '%';
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const fmt = { number: nf, signed, percent: pct, minus };

/* ---------- Цвета: только токены ---------- */
const SLOTS = 7;
const OTHER_RE = /^(прочие|прочее|другое|другие|не указано|без категории|other|others)/i;
const isOther = n => OTHER_RE.test(String(n).trim());
/* color(c, i): число → слот палитры; 'other' | 'muted' | '6-deep'; 'accent' — акцент темы (серия 1 в светлой, 2 в тёмной);
   'pos' | 'neg' — знак; 'metric:имя'; строка var(…)/color-mix(…); пусто → слот по порядку серии i.
   Возвращает заливку; линия, текст и текст на заливке — тот же токен с -line, -ink, -on (lineOf, ink, onFill). */
const TOKEN = /^var\(--hr-(color-(?:6-deep|\d|other|muted|accent)|metric-[a-z]+|sign-(?:pos|neg))\)$/;
const tok = (c, suffix, fallback) => TOKEN.test(c) ? c.slice(0, -1) + suffix + ')' : fallback;
/* линия и тонкие элементы: утверждённый цвет линии; у произвольного цвета — он сам */
const lineOf = c => tok(c, '-line', c);
/* текст цвета серии на нейтральной поверхности; у произвольного цвета — обычный текст */
const ink = c => tok(c, '-ink', 'var(--hr-text)');
function color(c, i = 0) {
  if (c == null || c === '') return `var(--hr-color-${i % SLOTS + 1})`;
  if (typeof c === 'number') return `var(--hr-color-${(c - 1) % SLOTS + 1})`;
  if (c === 'other' || c === 'muted' || c === 'accent' || c === '6-deep') return `var(--hr-color-${c})`;
  if (c === 'pos' || c === 'neg') return `var(--hr-sign-${c})`;
  if (c.startsWith('metric:')) return `var(--hr-metric-${c.slice(7)})`;
  if (/^(var|color-mix)\(/.test(c)) return c;
  console.warn('HRChart: цвет должен быть токеном (var(--hr-…)), получено «' + c + '»; взят цвет по порядку');
  return `var(--hr-color-${i % SLOTS + 1})`;
}
/* rank(items): цвета по размеру блока — крупнейший получает слот 1; «Прочее» серое и последнее. Явный color у элемента сохраняется */
function rank(items) {
  const main = items.filter(x => !isOther(x.name)).sort((a, b) => b.value - a.value);
  const rest = items.filter(x => isOther(x.name));
  let k = 0;
  return [...main.map(x => ({ ...x, color: x.color != null ? color(x.color) : color(null, k++) })), ...rest.map(x => ({ ...x, color: color(x.color ?? 'other') }))];
}
/* цвет текста поверх заливки: у цвета палитры, метрики и знака свой, иначе общий */
const onFill = c => tok(c, '-on', 'var(--hr-on-fill)');
/* одна серия без явного цвета — акцент темы; несколько — по порядку палитры */
const solo = (c, n) => c ?? (n === 1 ? 'accent' : null);
const glow = c => `color-mix(in srgb, ${c} 45%, transparent)`;

/* ---------- Подсказка ---------- */
let tipEl = null;
function tipNode() { return tipEl || (tipEl = $('.hr-tooltip') || Object.assign(document.body.appendChild(document.createElement('div')), { className: 'hr-tooltip', role: 'tooltip' })); }
const tip = {
  show(html, e) { const t = tipNode(); t.toggleAttribute('data-instant', performance.now() - this.hiddenAt < 300); t.innerHTML = html; t.classList.add('on'); this.move(e); },
  hiddenAt: -1e9,
  move(e) {
    const t = tipNode(), pad = 14, w = t.offsetWidth, h = t.offsetHeight;
    let x = e.clientX + pad, y = e.clientY + pad;
    if (x + w > innerWidth - 8) x = e.clientX - w - pad;
    if (y + h > innerHeight - 8) y = e.clientY - h - pad;
    t.style.setProperty('--x', Math.max(8, x) + 'px'); t.style.setProperty('--y', Math.max(8, y) + 'px');
  },
  hide() { if (tipEl && tipEl.classList.contains('on')) { tipEl.classList.remove('on'); this.hiddenAt = performance.now(); } },
};
/* подсказка не должна залипать: прячется при прокрутке, уходе со страницы и любом нажатии клавиши Escape */
addEventListener('scroll', () => tip.hide(), { passive: true, capture: true });
addEventListener('blur', () => tip.hide());
document.addEventListener('keydown', e => { if (e.key === 'Escape') tip.hide(); });
/* tipHtml(заголовок, [[цвет, название, значение], …], примечание) */
const tipHtml = (title, rows = [], note) => `<div class="hr-tooltip-title">${title}</div>` +
  rows.map(([c, n, v]) => `<div class="hr-tooltip-row" style="--c:${c}"><i></i><span>${n}</span><b>${v}</b></div>`).join('') +
  (note ? `<div class="hr-tooltip-note">${note}</div>` : '');
/* bindTip(элемент, () => html): наведение мышью и фокус с клавиатуры */
function bindTip(el, fn) {
  el.addEventListener('pointerenter', e => tip.show(fn(), e));
  el.addEventListener('pointermove', e => tip.move(e));
  el.addEventListener('pointerleave', () => tip.hide());
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); tip.show(fn(), { clientX: r.right - 12, clientY: r.top + 8 }); });
  el.addEventListener('blur', () => tip.hide());
}
/* Стрелки вверх и вниз переносят фокус между строками списка */
function roving(box, sel = ':is(button, a, [tabindex="0"])') {
  box.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = $$(sel, box), i = items.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });
}

/* ---------- SVG и оси ---------- */
function svgRoot(w, h) { const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('height', h); s.setAttribute('role', 'group'); return s; }
function el(tag, attrs = {}, parent) { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function niceTicks(min, max, n = 4) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
  return out;
}
const px = (host, name, d) => { const v = parseFloat(getComputedStyle(host).getPropertyValue(name)); return Number.isFinite(v) ? v : d; };
function tokens(host, o) {
  const h = typeof o.height === 'number' ? o.height : px(host, o.height === 's' ? '--hr-chart-h-s' : o.height === 'l' ? '--hr-chart-h-l' : '--hr-chart-h', 260);
  return { H: h, l: px(host, '--hr-chart-pad-l', 44), r: px(host, '--hr-chart-pad-r', 16), t: px(host, '--hr-chart-pad-t', 14), b: px(host, '--hr-chart-pad-b', 28), radius: px(host, '--hr-chart-mark-radius', 4), k: px(host, '--hr-scale', 1) };   // k — множитель текста данных: от него зависят отступы и ширина подписей
}
let uid = 0;
/* Штриховка для неполного периода: паттерн цвета серии */
function hatch(svg, c) {
  let defs = svg.querySelector('defs') || svg.insertBefore(el('defs'), svg.firstChild);
  const id = `hr-h${++uid}`, p = el('pattern', { id, patternUnits: 'userSpaceOnUse', width: 6, height: 6, patternTransform: 'rotate(45)' }, defs);
  el('rect', { width: 6, height: 6, fill: c, 'fill-opacity': .16 }, p); el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: c, 'stroke-width': 2.4 }, p);
  return `url(#${id})`;
}

/* ---------- Каркас графика: адаптивность, пустое состояние, жизненный цикл ---------- */
function mount(host, o, draw) {
  host = $(host); host.classList.add('hr-chart');
  let w = 0, alive = true;
  const run = () => { if (!alive) return; const nw = Math.round(host.clientWidth); if (!nw) return; w = nw; host.innerHTML = ''; draw(nw); };
  const ro = new ResizeObserver(() => { const nw = Math.round(host.clientWidth); if (nw && nw !== w) run(); });
  ro.observe(host);
  const self = {
    host, redraw: run,
    update(next) { Object.assign(o, next); self.onUpdate && self.onUpdate(); run(); },
    destroy() { alive = false; ro.disconnect(); host.innerHTML = ''; tip.hide(); },
  };
  return self;
}
function emptyBox(o, host) {
  const d = Object.assign(document.createElement('div'), { className: 'hr-empty', innerHTML: `<b>${esc(o.emptyTitle || 'Нет данных')}</b><p>${esc(o.emptyText || 'Для выбранных условий значений нет. Измените период или фильтры.')}</p>` });
  if (o.height && typeof o.height === 'number') d.style.setProperty('--hr-empty-h', o.height + 'px');
  return d;
}

/* ---------- Легенда: скрытие серий, значения выбранной точки ---------- */
function legendFor(host, o, items, onToggle) {
  if (!o.legend) return null;
  let box = o.legend === true ? host._hrLegend : $(o.legend);
  if (o.legend === true && !box) { box = host._hrLegend = Object.assign(document.createElement('div'), { className: 'hr-legend' }); host.after(box); }
  box.innerHTML = items.map((x, i) => `<button type="button" class="hr-series" data-shape="${x.shape}" aria-pressed="${!x.hidden}" data-i="${i}" style="--c:${x.color};--cl:${lineOf(x.color)}"><i></i>${esc(x.name)}<span class="hr-series-v"></span></button>`).join('');
  box.onclick = e => { const b = e.target.closest('button.hr-series'); if (b) onToggle(+b.dataset.i); };
  return { box, values(vals) { $$('.hr-series', box).forEach((b, i) => { const out = b.querySelector('.hr-series-v'); if (out) out.textContent = vals ? (vals[i] == null ? '—' : vals[i]) : ''; }); } };
}

/* =========================================================
   Линии и области
   line(host, { labels, series:[{name, values, color, dashed, area, width}], … })
   ========================================================= */
function line(host, o) {
  const st = { hidden: new Set(), idx: -1, sel: o.selected ?? -1 };
  const f = v => (o.format || nf)(v);
  const ser = () => o.series.map((x, k) => ({ ...x, k, c: color(solo(x.color, o.series.length), k), hidden: st.hidden.has(k) }));
  const isEmpty = () => !o.labels?.length || !o.series?.some(x => x.values.some(v => v != null));
  const factIdx = () => { const cur = ser().filter(x => !x.dashed && !x.hidden).at(-1); return cur ? ([...cur.values.keys()].reverse().find(i => cur.values[i] != null) ?? 0) : 0; };
  let leg = null;
  const ctl = mount(host, o, W => {
    host = ctl.host;
    if (isEmpty()) { host.appendChild(emptyBox(o)); return; }
    const T = tokens(host, o), pf = o.partialFrom ?? Infinity, partial = pf < o.labels.length;
    const MG = { l: T.l, r: o.endLabels ? 96 * T.k : T.r, t: T.t, b: T.b + (partial ? 12 * T.k : 0) }, H = T.H;
    const s = svgRoot(W, H); host.appendChild(s);
    const all = ser(), vis = all.filter(x => !x.hidden);
    const vals = vis.flatMap(x => [...x.values, ...(x.low || []), ...(x.high || [])]).filter(v => v != null);
    const ticks = niceTicks(o.min ?? Math.min(0, ...vals), o.max ?? Math.max(...vals, 1), 4), y0 = ticks[0], y1 = ticks.at(-1);
    const n = o.labels.length, iw = W - MG.l - MG.r, ih = H - MG.t - MG.b;
    const X = i => MG.l + (n === 1 ? iw / 2 : i / (n - 1) * iw), Y = v => MG.t + (1 - (v - y0) / (y1 - y0)) * ih;
    const ax = el('g', { class: 'axis' }, s);
    ticks.forEach(t => { el('line', { class: t === 0 && y0 < 0 ? 'zero' : 'gridline', x1: MG.l, x2: W - MG.r, y1: Y(t), y2: Y(t) }, ax); el('text', { x: MG.l - 8, y: Y(t) + 4 * T.k, 'text-anchor': 'end' }, ax).textContent = minus((o.yFormat || nf)(t)); });
    const every = Math.ceil(n / Math.max(2, Math.floor(iw / 70)));
    o.labels.forEach((l, i) => { if (i % every && i !== n - 1) return; const t = el('text', { x: X(i), y: H - MG.b + 18 * T.k, 'text-anchor': 'middle' }, ax); t.textContent = l; t.classList.toggle('is-selected', i === st.sel); });
    if (partial) el('text', { class: 'partial-tag', x: X(Math.min(pf, n - 1)), y: H - 6, 'text-anchor': 'middle' }, ax).textContent = o.partialLabel || 'неполный';
    const bw = Math.max(14, iw / Math.max(1, n - 1));
    const sel = el('rect', { class: 'selband', y: MG.t, height: ih, width: bw, rx: 6, opacity: 0 }, s);
    const band = el('rect', { class: 'hoverband', y: MG.t, height: ih, width: bw, rx: 6 }, s);
    const cross = el('line', { class: 'crosshair', y1: MG.t, y2: MG.t + ih }, s);
    const paintSel = () => { sel.setAttribute('opacity', st.sel >= 0 ? 1 : 0); if (st.sel >= 0) sel.setAttribute('x', X(st.sel) - bw / 2); $$('.axis text:not(.partial-tag)', s).forEach(t => t.classList.toggle('is-selected', st.sel >= 0 && t.getAttribute('x') === String(X(st.sel)))); };
    paintSel();
    const path = pts => 'M' + pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join('L');
    const runs = (values, from, to) => { const out = []; let cur = []; for (let i = from; i < to; i++) { const v = values[i]; if (v == null) { if (cur.length) out.push(cur); cur = []; } else cur.push([X(i), Y(v)]); } if (cur.length) out.push(cur); return out; };
    const lines = vis.map(x => {
      const solidTo = x.dashed ? 0 : Math.min(n, pf), parts = [], c = x.c;
      let area = null;
      const solid = runs(x.values, 0, x.dashed ? 0 : solidTo), dashed = x.dashed ? runs(x.values, 0, n) : (pf < n ? runs(x.values, Math.max(0, pf - 1), n) : []);
      if (x.area && solid.length) { const base = Y(Math.min(Math.max(y0, 0), y1)); area = el('path', { class: 'series-area', d: solid.filter(sg => sg.length > 1).map(sg => `M${sg[0][0]},${base}L` + sg.map(p => p.join(',')).join('L') + `L${sg.at(-1)[0]},${base}Z`).join(''), fill: c, 'fill-opacity': .12 }, s); }
      /* low и high — границы доверительного интервала: полоса вокруг линии */
      if (x.low && x.high) { const rs = []; let cur = []; x.values.forEach((v, i) => { if (v != null && x.low[i] != null && x.high[i] != null) cur.push(i); else if (cur.length) { rs.push(cur); cur = []; } }); if (cur.length) rs.push(cur);
        const d = rs.filter(r => r.length > 1).map(r => 'M' + r.map(i => `${X(i).toFixed(1)},${Y(x.high[i]).toFixed(1)}`).join('L') + 'L' + [...r].reverse().map(i => `${X(i).toFixed(1)},${Y(x.low[i]).toFixed(1)}`).join('L') + 'Z').join('');
        if (d) el('path', { class: 'series-band', d, fill: c, 'fill-opacity': .16 }, s); }
      const style = `--c:${c};--cl:${lineOf(c)};--glow:${glow(c)}` + (x.width ? `;stroke-width:${x.width}px` : '');
      const ps = [];
      if (solid.length) ps.push(el('path', { class: 'series-line', d: solid.map(path).join(''), stroke: c, style }, s));
      if (dashed.length) ps.push(el('path', { class: 'series-line dashed', d: dashed.map(path).join(''), stroke: c, style }, s));
      const last = [...x.values.keys()].reverse().find(i => x.values[i] != null);
      if (o.endLabels && last != null && !x.dashed) el('text', { class: 'end-label', x: X(last) + 8, y: Y(x.values[last]) + 4, style: `--c:${c};--ci:${ink(c)}` }, s).textContent = x.name;
      const pts = x.values.map((v, i) => v == null ? null : el('circle', { class: 'pt', cx: X(i), cy: Y(v), r: 4.5, fill: c, style: `--glow:${glow(c)}` }, s));
      return { x, ps, area, pts, c };
    });
    const hit = el('rect', { class: 'hit', x: MG.l - 10, y: 0, width: iw + 20, height: H, tabindex: 0, role: 'application', 'aria-label': (o.aria || 'График') + '. Стрелки влево и вправо показывают значения, Enter выбирает период' }, s);
    const title = i => o.title ? o.title(i) : o.labels[i];
    const setIdx = (i, e, py) => {
      st.idx = i; host.classList.add('is-hover'); band.setAttribute('x', X(i) - bw / 2); cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i));
      let near = null, best = 1e9;
      lines.forEach(L => { const v = L.x.values[i]; L.pts.forEach((pt, j) => pt && pt.classList.toggle('on', j === i)); if (v != null && py != null) { const d = Math.abs(Y(v) - py); if (d < best) { best = d; near = L; } } });
      lines.forEach(L => { const on = py == null || L === near; L.ps.forEach(p => p.classList.toggle('on', on)); L.area && L.area.classList.toggle('on', on); });
      const rows = lines.filter(L => L.x.values[i] != null).map(L => [L.c, esc(L.x.name), f(L.x.values[i]) + (L.x.low?.[i] != null && L.x.high?.[i] != null ? ` <span>(${f(L.x.low[i])} – ${f(L.x.high[i])})</span>` : '')]);
      const note = [i >= pf ? 'Неполный период' : '', o.note && o.note(i)].filter(Boolean).join(' · ');
      if (e) tip.show(tipHtml(title(i), rows.length ? rows : [['var(--hr-color-other)', 'Нет данных', '—']], note), e);
      leg && leg.values(all.map(x => x.values[i] == null ? null : f(x.values[i])));
      o.readout && ($(o.readout).innerHTML = `<b>${title(i)}</b>` + (leg ? '' : rows.map(r => `<span class="hr-readout-item" style="--c:${r[0]}"><i></i>${r[1]}<b>${r[2]}</b></span>`).join('')));
    };
    const clear = () => {
      st.idx = -1; host.classList.remove('is-hover'); lines.forEach(L => { L.ps.forEach(p => p.classList.remove('on')); L.area && L.area.classList.remove('on'); L.pts.forEach(p => p && p.classList.remove('on')); }); tip.hide();
      const k = st.sel >= 0 ? st.sel : factIdx();
      leg && leg.values(all.map(x => x.values[k] == null ? null : f(x.values[k])));
      o.readout && ($(o.readout).innerHTML = `<b>${title(k)}</b><span>${st.sel >= 0 ? 'выбран период' : 'наведите на график, чтобы выбрать другой период'}</span>`);
    };
    const at = e => { const r = s.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width; return Math.max(0, Math.min(n - 1, Math.round((sx - MG.l) / (iw / (n - 1 || 1))))); };
    hit.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(); setIdx(at(e), e, (e.clientY - r.top) * H / r.height); });
    hit.addEventListener('pointerleave', clear);
    hit.addEventListener('click', e => { const i = at(e); st.sel = st.sel === i && o.toggleSelect !== false ? -1 : i; paintSel(); o.onSelect && o.onSelect(st.sel < 0 ? null : st.sel); });
    hit.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'Escape') return clear();
      if (k === 'Enter' || k === ' ') { e.preventDefault(); if (st.idx >= 0) { st.sel = st.sel === st.idx ? -1 : st.idx; paintSel(); o.onSelect && o.onSelect(st.sel < 0 ? null : st.sel); } return; }
      const cur = st.idx < 0 ? (st.sel >= 0 ? st.sel : n - 1) : st.idx, next = k === 'ArrowRight' ? cur + 1 : k === 'ArrowLeft' ? cur - 1 : k === 'Home' ? 0 : k === 'End' ? n - 1 : null;
      if (next == null) return; e.preventDefault(); const i = Math.max(0, Math.min(n - 1, st.idx < 0 && (k === 'ArrowRight' || k === 'ArrowLeft') ? cur : next)), r = hit.getBoundingClientRect();
      setIdx(i, { clientX: r.left + X(i) * r.width / W, clientY: r.top + 20 }, null);
    });
    hit.addEventListener('blur', clear);
    clear();
  });
  const buildLegend = () => { leg = legendFor(ctl.host, o, ser().map(x => ({ name: x.name, color: x.c, shape: x.dashed ? 'dash' : 'line', hidden: x.hidden })), k => {
    st.hidden.has(k) ? st.hidden.delete(k) : st.hidden.add(k); if (st.hidden.size === o.series.length) st.hidden.delete(k); buildLegend(); ctl.redraw(); }); };
  ctl.onUpdate = () => { if (o.selected !== undefined) st.sel = o.selected ?? -1; buildLegend(); }; buildLegend();
  ctl.setSelected = i => { st.sel = i ?? -1; ctl.redraw(); };
  ctl.redraw();
  return ctl;
}

/* =========================================================
   Столбцы: группы, накопление, отрицательные значения, неполный период
   bars(host, { labels, series:[{name, values, color, negColor}], stacked, signed, format, totals, valueLabels, partialFrom, selected, onSelect, onSelectSeries, … })
   ========================================================= */
function bars(host, o) {
  const st = { hidden: new Set(), sel: o.selected ?? -1 };
  const f = v => (o.format || nf)(v);
  /* знак «+» — только когда он несёт смысл: signed: true или накопление, в котором есть отрицательные значения; формат действует всегда */
  const withSign = () => o.signed ?? (!!o.stacked && o.series.some(x => x.values.some(v => v < 0)));
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)), sf = v => withSign() ? sg(v) : f(v);
  const ser = () => o.series.map((x, k) => ({ ...x, k, c: color(solo(x.color, o.series.length), k), hidden: st.hidden.has(k) }));
  const isEmpty = () => !o.labels?.length || !o.series?.some(x => x.values.some(v => v != null));
  let leg = null;
  const ctl = mount(host, o, W => {
    host = ctl.host;
    if (isEmpty()) { host.appendChild(emptyBox(o)); return; }
    const T = tokens(host, o), pf = o.partialFrom ?? Infinity, partial = pf < o.labels.length, H = T.H;
    /* yAxis: false — мини-график в карточке: без подписей оси Y и сетки, только нулевая линия; значения подписываются над столбцами */
    const noAxis = o.yAxis === false, MG = { l: noAxis ? 4 : T.l, r: noAxis ? 4 : T.r, t: T.t + 4, b: T.b + (partial ? 12 * T.k : 0) };
    const s = svgRoot(W, H); host.appendChild(s);
    let vis = ser().filter(x => !x.hidden); const n = o.labels.length, iw = W - MG.l - MG.r, ih = H - MG.t - MG.b, gw = iw / n;
    /* normalize: накопление в долях от итога периода */
    if (o.normalize) { const tot = o.labels.map((_, i) => vis.reduce((a, x) => a + Math.abs(x.values[i] || 0), 0)); vis = vis.map(x => ({ ...x, values: x.values.map((v, i) => v == null || !tot[i] ? null : v / tot[i] * 100) })); }
    const sv = v => o.normalize ? nf(v, 1) + '%' : sf(v), over = o.line && !o.normalize ? { ...o.line, c: color(o.line.color ?? 'muted') } : null;
    let lo = 0, hi = 0;
    if (o.stacked) o.labels.forEach((_, i) => { let p = 0, q = 0; vis.forEach(x => { const v = x.values[i] || 0; v >= 0 ? p += v : q += v; }); hi = Math.max(hi, p); lo = Math.min(lo, q); });
    else vis.forEach(x => [...x.values, ...(x.low || []), ...(x.high || [])].forEach(v => { if (v != null) { hi = Math.max(hi, v); lo = Math.min(lo, v); } }));
    if (over) over.values.forEach(v => { if (v != null) { hi = Math.max(hi, v); lo = Math.min(lo, v); } });
    const pad = (o.totals || o.valueLabels) && !o.normalize ? (hi - lo) * .08 : 0;
    const ticks = o.normalize && lo >= 0 ? [0, 25, 50, 75, 100] : niceTicks(lo - (lo < 0 && (o.totals || o.valueLabels) ? pad : 0), hi + pad, 4), y0 = ticks[0], y1 = ticks.at(-1), Y = v => MG.t + (1 - (v - y0) / (y1 - y0)) * ih;
    const ax = el('g', { class: 'axis' }, s);
    ticks.forEach(t => { if (noAxis && t !== 0) return; el('line', { class: t === 0 ? 'zero' : 'gridline', x1: MG.l, x2: W - MG.r, y1: Y(t), y2: Y(t) }, ax); if (noAxis) return; el('text', { x: MG.l - 8, y: Y(t) + 4 * T.k, 'text-anchor': 'end' }, ax).textContent = minus((o.yFormat || (o.normalize ? (v => nf(v) + '%') : nf))(t)); });
    const labs = o.labels.map((l, i) => { const t = el('text', { x: MG.l + gw * (i + .5), y: H - MG.b + 18 * T.k, 'text-anchor': 'middle' }, ax); t.textContent = l; return t; });
    /* подписи оси не слипаются: на узком графике показывается каждая вторая, третья… */
    { const lw = Math.max(...o.labels.map(l => String(l).length)) * 6.6 * T.k + 10, every = Math.max(1, Math.ceil(lw / gw)); if (every > 1) labs.forEach((t, i) => { if ((n - 1 - i) % every) t.textContent = ''; }); }
    if (partial) el('text', { class: 'partial-tag', x: MG.l + gw * (Math.min(pf, n - 1) + .5), y: H - 6, 'text-anchor': 'middle' }, ax).textContent = o.partialLabel || 'неполный';
    const selband = el('rect', { class: 'selband', y: MG.t, height: ih, width: gw - 4, rx: 8, opacity: 0 }, s);
    const paintSel = () => { selband.setAttribute('opacity', st.sel >= 0 ? 1 : 0); if (st.sel >= 0) selband.setAttribute('x', MG.l + gw * st.sel + 2); labs.forEach((t, i) => t.classList.toggle('is-selected', i === st.sel)); };
    paintSel();
    const hatches = {};
    const groups = o.labels.map((l, i) => {
      const g = el('g', {}, s), band = el('rect', { class: 'hoverband', x: MG.l + gw * i + 2, y: MG.t, width: gw - 4, height: ih, rx: 8 }, g);
      /* ширина столбца — доля промежутка: одиночный и накопление ~56% (не шире 88), группа ~72% на всех (столбец не шире 48) */
      const k = vis.length, one = Math.min(88, gw * .56); let pos = 0, neg = 0;
      const marks = vis.map((x, j) => {
        const v = x.values[i]; if (v == null) return null;
        let c = x.c; if (v < 0 && (x.negColor || x.signColors)) c = color(x.negColor ?? 'neg'); else if (x.signColors) c = color('pos');
        let bx, bw, top, h;
        if (o.stacked) { bw = one; bx = MG.l + gw * i + (gw - bw) / 2; if (v >= 0) { top = Y(pos + v); h = Y(pos) - top; pos += v; } else { top = Y(neg); h = Y(neg + v) - top; neg += v; } }
        else { bw = k === 1 ? one : Math.min(48, (gw * .72 - (k - 1) * 3) / k); bx = MG.l + gw * i + (gw - bw * k - (k - 1) * 3) / 2 + j * (bw + 3); top = v >= 0 ? Y(v) : Y(0); h = Math.abs(Y(v) - Y(0)); }
        const isP = i >= pf, fill = isP ? (hatches[c] ||= hatch(s, c)) : c;
        const r = el('rect', { class: 'mark' + (isP ? ' partial' : '') + (v < 0 ? ' neg' : ''), x: bx, y: top, width: bw, height: Math.max(1.5, h), rx: o.stacked ? 3 : Math.min(T.radius + 1, bw / 2), fill, style: `--glow:${glow(c)}` + (isP ? `;stroke:${c}` : '') }, g);
        return { r, x, v, c, bx, bw, top, h };
      });
      /* low и high — «усы» доверительного интервала у столбца (только для групп) */
      const ci = m => !o.stacked && !o.normalize && m.x.low?.[i] != null && m.x.high?.[i] != null;
      marks.forEach(m => { if (m && ci(m)) { const cx = (m.bx + m.bw / 2).toFixed(1), a = Y(m.x.high[i]).toFixed(1), b = Y(m.x.low[i]).toFixed(1), w = Math.min(5, m.bw / 3); el('path', { class: 'whisker', d: `M${cx},${a}V${b}M${cx - w},${a}h${w * 2}M${cx - w},${b}h${w * 2}` }, g); } });
      const total = o.normalize ? null : o.totals === true ? vis.reduce((a, x) => a + (x.values[i] || 0), 0) : o.totals ? o.totals[i] : null;
      if (total != null) { const t = el('text', { class: 'lbl-strong' + (total < 0 ? ' lbl-neg' : ''), x: MG.l + gw * (i + .5), y: Y(Math.max(pos, 0)) - 6, 'text-anchor': 'middle' }, g); t.textContent = sf(total); }
      /* подпись значения, которая шире своего места (столбец в группе, промежуток у одиночного), не выводится: значение есть в подсказке */
      const fits = m => String(sv(m.v)).length * 7.2 * T.k <= (k === 1 || o.stacked ? gw - 4 : m.bw + 3);
      if (o.valueLabels) marks.forEach(m => { if (m && fits(m)) { const t = el('text', { class: 'lbl' + (m.v < 0 ? ' lbl-neg' : ''), x: m.bx + m.bw / 2, y: m.v < 0 ? Math.max(m.top + m.h, ci(m) ? Y(m.x.low[i]) : 0) + 12 * T.k : Math.min(m.top, ci(m) ? Y(m.x.high[i]) : Infinity) - 5, 'text-anchor': 'middle' }, g); t.textContent = sv(m.v); } });
      const hit = el('rect', { class: 'hit', x: MG.l + gw * i, y: 0, width: gw, height: H, tabindex: 0, role: 'button', 'aria-label': `${l}: ` + (marks.filter(Boolean).map(m => `${m.x.name} ${sv(m.v)}`).join(', ') || 'нет данных') + (i >= pf ? ', неполный период' : '') }, g);
      const note = [i >= pf ? 'Неполный период' : '', total != null ? `Итого: <b>${sf(total)}</b>` : '', o.note && o.note(i)].filter(Boolean).join(' · ');
      const html = () => tipHtml(o.title ? o.title(i) : l, [...marks.filter(Boolean).map(m => [m.c, esc(m.x.name), sv(m.v) + (ci(m) ? ` <span>(${sv(m.x.low[i])} – ${sv(m.x.high[i])})</span>` : '')]), ...(over && over.values[i] != null ? [[over.c, esc(over.name), (over.format || f)(over.values[i])]] : [])], note);
      const on = e => { host.classList.add('is-hover'); band.style.opacity = 1; groups.forEach((G, q) => G && $$('.mark', G.g).forEach(m => m.classList.toggle('dim', q !== i))); marks.forEach(m => m && m.r.classList.add('on')); tip.show(html(), e); };
      const off = () => { host.classList.remove('is-hover'); band.style.opacity = ''; $$('.mark.dim', s).forEach(m => m.classList.remove('dim')); marks.forEach(m => m && m.r.classList.remove('on')); tip.hide(); };
      const pick = e => {
        /* onSelectSeries(период, номер серии, серия): нажатие на конкретный столбец или сегмент накопления */
        if (o.onSelectSeries && e && e.clientX != null && e.detail !== 0) { const m = marks.find(m => { if (!m) return false; const b = m.r.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; }); if (m) return o.onSelectSeries(i, m.x.k, o.series[m.x.k]); }
        /* drill: true — нажатие только открывает детализацию (onSelect(i)), столбец не остаётся выбранным */
        if (o.drill) return o.onSelect && o.onSelect(i);
        st.sel = st.sel === i && o.toggleSelect !== false ? -1 : i; paintSel(); o.onSelect && o.onSelect(st.sel < 0 ? null : st.sel); };
      hit.addEventListener('pointerenter', on); hit.addEventListener('pointermove', e => tip.move(e)); hit.addEventListener('pointerleave', off);
      hit.addEventListener('focus', () => { const r = hit.getBoundingClientRect(); on({ clientX: r.left + r.width / 2, clientY: r.top + 30 }); }); hit.addEventListener('blur', off);
      hit.addEventListener('click', pick);
      hit.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return pick(null); }
        const nx = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : null;
        if (nx != null && nx >= 0 && nx < n) { e.preventDefault(); groups[nx].hit.focus(); }
      });
      return { g, hit };
    });
    /* line: серия-линия поверх столбцов на той же оси (план, среднее, прошлый период) */
    if (over) { const pts = over.values.map((v, i) => v == null ? null : [MG.l + gw * (i + .5), Y(v)]).filter(Boolean), g = el('g', { 'pointer-events': 'none' }, s);
      el('path', { class: 'series-line' + (over.dashed ? ' dashed' : ''), d: 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L'), style: `--c:${over.c};--cl:${lineOf(over.c)}` }, g);
      pts.forEach(p => el('circle', { class: 'overlay-pt', cx: p[0], cy: p[1], r: 4, fill: over.c }, g)); }
    leg && leg.values(null);
  });
  const buildLegend = () => { leg = legendFor(ctl.host, o, ser().map(x => ({ name: x.name, color: x.c, shape: 'box', hidden: x.hidden })), k => {
    st.hidden.has(k) ? st.hidden.delete(k) : st.hidden.add(k); if (st.hidden.size === o.series.length) st.hidden.delete(k); buildLegend(); ctl.redraw(); });
    /* линия поверх столбцов показана в легенде отдельным пунктом */
    if (leg && o.line && !o.normalize) leg.box.insertAdjacentHTML('beforeend', `<span class="hr-series" data-shape="${o.line.dashed ? 'dash' : 'line'}" style="--c:${color(o.line.color ?? 'muted')};--cl:${lineOf(color(o.line.color ?? 'muted'))}"><i></i>${esc(o.line.name)}</span>`); };
  ctl.onUpdate = () => { if (o.selected !== undefined) st.sel = o.selected ?? -1; buildLegend(); }; buildLegend();
  ctl.setSelected = i => { st.sel = i ?? -1; ctl.redraw(); };
  ctl.redraw();
  return ctl;
}

/* =========================================================
   Строки-списки: общий движок для hbars, waterfall, funnel
   ========================================================= */
function rowEl(interactive, cls, attrs, html) { return `<${interactive ? 'button type="button"' : 'div'} class="hr-bar-row ${cls || ''}" ${attrs || ''}>${html}</${interactive ? 'button' : 'div'}>`; }
function listChart(host, o, render, bind) {
  host = $(host);
  const ctl = mount(host, o, () => {
    host = ctl.host;
    if (!o.rows?.length && !o.stages?.length && !o.steps?.length) { host.appendChild(emptyBox(o)); return; }
    const box = document.createElement('div'); box.innerHTML = render(); const root = box.firstElementChild; host.appendChild(root); bind(root); roving(root);
  });
  ctl.redraw();
  return ctl;
}

/* Горизонтальные полосы: rows:[{label, sub, value, text, color, note, partial, extra:[[цвет,имя,значение]]}]
   sub — подпись под названием; text — текст вместо значения; value: null — «нет данных», строка не нажимается */
function hbars(host, o) {
  const inter = !!o.onSelect, f = v => (o.format || nf)(v);
  return listChart(host, o, () => {
    const max = o.max ?? Math.max(...o.rows.map(r => r.value || 0), 1), txt = r => r.text ?? (r.value == null ? '—' : f(r.value));
    /* колонка значений — по самому длинному значению, чтобы «5 478 (69,4%)» не переносилось */
    const vw = Math.max(...o.rows.map(r => String(txt(r)).length));
    return `<div class="hr-hbars" style="--hr-hbar-value-w:${Math.max(4, vw) + 1}ch">` + o.rows.map((r, i) => { const c = color(r.color ?? o.color ?? (o.byRow ? null : 'accent'), o.byRow ? i : 0);
      return rowEl(inter && r.value != null, '', `data-i="${i}" style="--c:${c};--glow:${glow(c)}"`, `<span class="hr-hbar-label">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span><span class="hr-hbar-value"${r.value == null ? ' data-na' : ''}>${esc(txt(r))}</span><span class="hr-hbar-track"><span class="hr-bar-fill${r.partial ? ' partial' : ''}" style="width:${Math.max(0, r.value || 0) / max * 100}%"></span></span>`); }).join('') + '</div>';
  }, root => $$('.hr-bar-row', root).forEach(b => { const r = o.rows[+b.dataset.i], c = color(r.color ?? o.color ?? (o.byRow ? null : 'accent'), o.byRow ? +b.dataset.i : 0);
    bindTip(b, () => tipHtml(esc(r.label), [[c, o.name || 'Значение', r.text ?? (r.value == null ? '—' : f(r.value))], ...(r.extra || [])], r.note));
    if (inter && r.value != null) b.addEventListener('click', () => o.onSelect(r, +b.dataset.i)); }));
}

/* Мостик: start:{name,value,label}, steps:[{name,value,group,color,highlight}], end:{name,label}; значения шагов со знаком.
   label — подпись под итогом (иначе общий totalLabel); selectTotals: false — строки начала и конца не нажимаются.
   highlight: true — шаг лежит на подложке; соседние выделенные шаги одной группы — на одной подложке вместе с заголовком группы */
function waterfall(host, o) {
  const inter = !!o.onSelect, f = v => (o.format || nf)(v);
  const o2 = Object.assign(o, { rows: o.steps });
  const model = () => { const out = [{ name: o.start.name, from: null, to: o.start.value, total: true, label: o.start.label, c: color(o.start.color ?? 'muted') }]; let cur = o.start.value;
    o.steps.forEach(s => { out.push({ name: s.name, from: cur, to: cur + s.value, delta: s.value, group: s.group, highlight: !!s.highlight, c: color(s.color ?? (s.value >= 0 ? 'pos' : 'neg')) }); cur += s.value; });
    out.push({ name: o.end?.name || 'Итого', from: null, to: cur, total: true, label: o.end?.label, c: color(o.end?.color ?? 'accent') }); return out; };
  const canPick = r => inter && !(r.total && o.selectTotals === false);
  return listChart(host, o2, () => {
    const m = model(), levels = m.flatMap(r => [r.to, r.from].filter(v => v != null)), mx = Math.max(...levels), mn = Math.min(...levels), span = mx - mn || 1;
    const lo = o.base ?? Math.max(0, mn - span * .6), hi = mx + span * .04, P = v => (v - lo) / (hi - lo) * 100; let grp = null, html = '', mark = false;
    const close = () => { if (mark) { html += '</div>'; mark = false; } };
    m.forEach((r, i) => {
      const fresh = r.group && r.group !== grp;
      if (!r.highlight || fresh) close();   /* новая группа начинает свою подложку */
      if (r.highlight && !mark) { html += '<div class="hr-waterfall-mark">'; mark = true; }
      if (fresh) html += `<div class="hr-waterfall-group">${esc(r.group)}</div>`; if (r.group) grp = r.group;
      /* нейтральная полоса — сумма после шага; цветная поверх — само изменение */
      const level = `<span class="hr-waterfall-level" style="width:${P(r.to)}%"></span>`;
      const delta = r.total ? '' : `<span class="hr-bar-fill" style="left:${P(Math.min(r.from, r.to))}%;width:${Math.abs(P(r.to) - P(r.from))}%;background:${r.c}"></span>`;
      html += rowEl(canPick(r), '', `${r.total ? 'data-total' : ''} data-i="${i}" style="--glow:${glow(r.c)}"`, `<span class="hr-waterfall-name">${esc(r.name)}</span><span class="hr-waterfall-track">${level}${delta}</span><span class="hr-waterfall-value">${r.total ? f(r.to) : signed(r.delta)}<small>${r.total ? esc(r.label ?? o.totalLabel ?? '') : '→ ' + f(r.to)}</small></span>`);
    });
    close();
    return `<div class="hr-waterfall">${html}</div>`;
  }, root => { const m = model(); $$('.hr-bar-row', root).forEach(b => { const r = m[+b.dataset.i];
    bindTip(b, () => tipHtml(esc(r.name), r.total ? [[r.c, 'Значение', f(r.to)]] : [['var(--hr-color-muted)', 'Было', f(r.from)], [r.c, 'Изменение', signed(r.delta)], ['var(--hr-color-muted)', 'Стало', f(r.to)]]));
    if (canPick(r)) b.addEventListener('click', () => o.onSelect(r, +b.dataset.i)); }); });
}

/* Воронка: stages:[{name, value, sub, meta, conv, note}].
   По умолчанию конверсия и «выбыло» считаются к предыдущей строке. Если этапы идут не подряд:
   conversion: false отключает авторасчёт, а у этапа можно задать свою конверсию conv (в процентах) и подпись convLabel */
function funnel(host, o) {
  const inter = !!o.onSelect, f = v => (o.format || nf)(v), c = color(o.color ?? 'accent'), auto = () => o.conversion !== false;
  const convOf = i => { const s = o.stages[i], prev = o.stages[i - 1]; return s.conv != null ? s.conv : auto() && prev ? s.value / (prev.value || 1) * 100 : null; };
  return listChart(host, Object.assign(o, { rows: o.stages }), () => {
    const max = (auto() ? o.stages[0].value : Math.max(...o.stages.map(s => s.value))) || 1;
    return `<div class="hr-funnel">` + o.stages.map((s, i) => { const prev = o.stages[i - 1], conv = convOf(i);
      const meta = [conv != null ? `${esc(s.convLabel || o.convLabel || 'конверсия')} <b>${nf(conv, o.convDigits ?? 0)}%</b>` : '', s.meta ? esc(s.meta) : ''].filter(Boolean).join(' · ');
      return rowEl(inter, '', `data-i="${i}" style="--glow:${glow(c)}"`, `<span class="hr-funnel-name">${esc(s.name)}${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</span><span class="hr-funnel-track"><span class="hr-bar-fill" style="width:${Math.max(4, s.value / max * 100)}%;background:color-mix(in srgb, ${c} ${100 - Math.min(i, 6) * 12}%, var(--hr-surface-3))"></span></span><span class="hr-funnel-meta"><b class="hr-funnel-count">${f(s.value)}</b>${meta ? `<span>${meta}</span>` : !i && auto() ? '<span>начало воронки</span>' : ''}${auto() && prev ? `<span class="loss">−${f(prev.value - s.value)} выбыло</span>` : ''}</span>`); }).join('') + '</div>';
  }, root => $$('.hr-bar-row', root).forEach(b => { const i = +b.dataset.i, s = o.stages[i], prev = o.stages[i - 1], conv = convOf(i);
    bindTip(b, () => tipHtml(esc(s.name), [[c, 'Значение', f(s.value)], ...(auto() && prev ? [['var(--hr-color-other)', 'Выбыло', f(prev.value - s.value)]] : []), ...(conv != null ? [[c, esc(s.convLabel || o.convLabel || 'Конверсия'), nf(conv, o.convDigits ?? 0) + '%']] : [])], s.note));
    if (inter) b.addEventListener('click', () => o.onSelect(s, i)); }));
}

/* =========================================================
   Кольцо: items:[{name, value, color, meta}], center, list
   ========================================================= */
function donut(host, o) {
  const st = { hidden: new Set(), sel: null };
  const inter = !!o.onSelect, f = v => (o.format || nf)(v);
  let items = [];
  const ctl = mount(host, o, () => {
    host = ctl.host;
    const all = o.rank === false ? o.items.map((x, i) => ({ ...x, color: color(x.color, i) })) : rank(o.items);
    items = all.filter(x => x.value > 0 || st.hidden.has(x.name));
    if (!items.length) { host.appendChild(emptyBox(o)); return; }
    const live = items.filter(x => !st.hidden.has(x.name)), sum = live.reduce((a, x) => a + x.value, 0) || 1;
    const R = 92, r = 62, C = 100, gap = live.length > 1 ? .025 : 0; let a0 = -Math.PI / 2;
    const arcs = live.map(x => { const a1 = a0 + x.value / sum * Math.PI * 2 - gap - (live.length === 1 ? .0001 : 0), large = a1 - a0 > Math.PI ? 1 : 0, p = (rad, a) => [C + rad * Math.cos(a), C + rad * Math.sin(a)].map(v => v.toFixed(2)).join(',');
      const d = `M${p(R, a0)}A${R},${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${large} 0 ${p(r, a0)}Z`; a0 = a1 + gap; return { d, x }; });
    const totalText = o.total ?? f(sum);
    host.innerHTML = `<div class="hr-donut-wrap"><div class="hr-donut"><svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="${esc(o.aria || o.center || 'Кольцевая диаграмма')}">${arcs.map((a, i) => `<path d="${a.d}" fill="${a.x.color}" class="mark" data-n="${esc(a.x.name)}" tabindex="0" role="img" aria-label="${esc(a.x.name)}: ${f(a.x.value)}, ${nf(a.x.value / sum * 100, 1)}%" style="--glow:${glow(a.x.color)}"/>`).join('')}</svg><div class="hr-donut-center"><b>${totalText}</b><span>${esc(o.center || '')}</span></div></div>` +
      `<div class="hr-donut-list" ${o.columns ? `data-columns="${o.columns}"` : ''}>${items.map(x => rowEl(inter || o.toggle, '', `data-n="${esc(x.name)}" style="--c:${x.color}" ${o.toggle ? `aria-pressed="${!st.hidden.has(x.name)}"` : ''}`, `<i></i><span><b>${esc(x.name)}</b><small>${st.hidden.has(x.name) ? 'скрыто' : nf(x.value / sum * 100, 1) + '%'}${x.meta ? ' · ' + esc(x.meta) : ''}</small></span><span class="v">${f(x.value)}</span>`)).join('')}</div></div>`;
    const center = $('.hr-donut-center', host), by = n => items.find(x => x.name === n);
    const set = n => {
      host.classList.toggle('is-hover', n != null); $$('path', host).forEach(p => p.classList.toggle('on', p.dataset.n === n));
      $$('.hr-bar-row', host).forEach(b => b.style.opacity = n == null || b.dataset.n === n ? '' : .45);
      const x = n && by(n); center.innerHTML = x && !st.hidden.has(n) ? `<b>${f(x.value)}</b><span>${nf(x.value / sum * 100, 1)}%</span>` : `<b>${totalText}</b><span>${esc(o.center || '')}</span>`;
    };
    $$('path, .hr-bar-row', host).forEach(node => { const n = node.dataset.n, x = by(n);
      node.addEventListener('pointerenter', e => { set(n); if (node.tagName === 'path') tip.show(tipHtml(esc(n), [[x.color, o.name || 'Значение', f(x.value)], [x.color, 'Доля', nf(x.value / sum * 100, 1) + '%']], x.meta && esc(x.meta)), e); });
      node.addEventListener('pointermove', e => node.tagName === 'path' && tip.move(e)); node.addEventListener('pointerleave', () => { set(null); tip.hide(); });
      node.addEventListener('focus', () => set(n)); node.addEventListener('blur', () => set(null));
      node.addEventListener('click', () => { if (o.toggle && node.classList.contains('hr-bar-row')) { st.hidden.has(n) ? st.hidden.delete(n) : st.hidden.add(n); if (st.hidden.size >= items.length) st.hidden.delete(n); ctl.redraw(); return; } o.onSelect && o.onSelect(x); });
    });
    roving($('.hr-donut-list', host));
  });
  ctl.redraw();
  return ctl;
}

/* =========================================================
   Тепловая карта: rows[], cols[], values[[…]] (null — нет данных), selectedCol
   Строка и столбец — текст или { label, sub } (вторая строка: путь подразделения, «неполный»).
   Ячейка — число или { value, sub, text, partial }: sub — вторая строка («13 из 1 712»), text — текст вместо числа или прочерка,
   partial — неполные данные (пунктир). partialCols: [номера столбцов] помечает столбец целиком.
   canSelect(r, c, value) → false делает ячейку ненажимаемой (например, ноль, за которым нет списка).
   ========================================================= */
function heatmap(host, o) {
  const f = v => (o.format || (v => nf(v, 1)))(v);
  host = $(host); const ctl = { host };
  const obj = x => x != null && typeof x === 'object' ? x : { value: x }, lab = x => x != null && typeof x === 'object' ? x : { label: x };
  const head = x => { const l = lab(x); return esc(l.label) + (l.sub ? `<span class="hr-th-sub">${esc(l.sub)}</span>` : ''); };
  /* строки-ветки: у строки { label, depth, open } — отступ по глубине и стрелка раскрытия (open: true/false; без open — лист); нажатие зовёт onToggle(строка) */
  const rowHead = (rw, r) => { const l = lab(rw); if (!o.rows.some(x => lab(x).open != null || lab(x).depth)) return head(rw);
    const tog = l.open == null ? '<span class="hr-tree-toggle" aria-hidden="true"></span>' : `<button type="button" class="hr-tree-toggle" data-toggle="${r}" aria-expanded="${!!l.open}" aria-label="${l.open ? 'Свернуть' : 'Развернуть'}: ${esc(l.label)}"></button>`;
    return `<div class="hr-tree-cell" style="--depth:${l.depth || 0}">${tog}<span>${head(rw)}</span></div>`; };
  const draw = () => {
    host.classList.add('hr-heatmap');
    const cells = (o.values || []).map(row => row.map(obj)), flat = cells.flat().map(x => x.value).filter(v => v != null);
    if (!flat.length) { host.innerHTML = ''; host.appendChild(emptyBox(o)); return; }
    const pc = new Set(o.partialCols || []), isP = (x, c) => !!x.partial || pc.has(c);
    const can = (r, c, x) => !!o.onSelect && (!o.canSelect || o.canSelect(r, c, x.value) !== false);
    const mx = o.max ?? Math.max(...flat), lvl = v => v == null ? -1 : v <= 0 ? 0 : Math.min(5, 1 + Math.floor(v / (mx || 1) * 4.999));
    host.innerHTML = `<div class="hr-table-scroll"><table class="hr-table"><thead><tr><th scope="col">${esc(o.rowTitle || '')}</th>${o.cols.map((c, i) => `<th scope="col" style="text-align:center"${i === o.selectedCol ? ' aria-current="true"' : ''}>${head(c)}${pc.has(i) && !lab(c).sub ? '<span class="hr-th-sub">неполный</span>' : ''}</th>`).join('')}</tr></thead><tbody>` +
      o.rows.map((rw, r) => `<tr><th scope="row">${rowHead(rw, r)}</th>${cells[r].map((x, c) => { const l = lvl(x.value), sub = x.sub ? `<small>${esc(x.sub)}</small>` : '';
        if (l < 0) return `<td><span class="hr-heat-cell na"${x.text ? '' : ' title="Нет данных"'}>${esc(x.text ?? '—')}</span></td>`;
        const btn = can(r, c, x);
        return `<td>${btn ? `<button type="button" class="hr-heat-cell"` : `<span class="hr-heat-cell" tabindex="0"`} data-r="${r}" data-c="${c}"${c === o.selectedCol ? ' aria-current="true"' : ''}${isP(x, c) ? ' data-partial' : ''}${sub ? ' data-sub' : ''} style="--h:var(--hr-heat-${l});--ink:var(--hr-heat-${l}-on)">${esc(x.text ?? f(x.value))}${sub}${btn ? '</button>' : '</span>'}</td>`; }).join('')}</tr>`).join('') + '</tbody></table></div>' +
      `<div class="hr-heat-legend"><span>меньше</span><span class="scale">${[0, 1, 2, 3, 4, 5].map(i => `<i style="background:var(--hr-heat-${i})"></i>`).join('')}</span><span>больше</span>${pc.size || cells.flat().some(x => x.partial) ? '<span class="hr-heat-key-partial">неполные данные</span>' : ''}</div>`;
    $$('.hr-heat-cell[data-r]', host).forEach(b => { const r = +b.dataset.r, c = +b.dataset.c, x = cells[r][c];
      bindTip(b, () => tipHtml(esc(lab(o.rows[r]).label), [['var(--hr-heat-4)', esc(lab(o.cols[c]).label), esc(x.text ?? f(x.value)) + (x.sub ? ` <span>${esc(x.sub)}</span>` : '')]], [isP(x, c) ? 'Неполные данные' : '', x.note || o.note].filter(Boolean).join(' · ')));
      if (b.tagName === 'BUTTON') b.addEventListener('click', () => o.onSelect(r, c, x.value)); });
    $$('[data-toggle]', host).forEach(b => b.addEventListener('click', () => o.onToggle?.(+b.dataset.toggle)));
    if (window.HRUI) HRUI.bindTableScroll($('.hr-table-scroll', host));
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; tip.hide(); };
  draw(); return ctl;
}

/* =========================================================
   Спарклайн: values[], labels[] или labels(ширина) → [] (подписи периодов под графиком), valueLabels (true — значения у главных точек,
   'all' — у каждой точки, если на подпись хватает ~70 px, иначе у главных), type 'line' | 'area' | 'bars' (для KPI-карточки:
   столбики цвета метрики, отрицательные ниже нуля), color, format.
   Подсказка по наведению (по умолчанию включена, tip: false — выключить): период (tipLabels[i], иначе labels[i]) и значение
   (name — подпись значения, lastNote — пометка у последней точки). Наведённая точка отмечается кружком на линии (у столбиков — полосой). При подписях, зависящих от ширины, график перерисовывается сам.
   ========================================================= */
function spark(host, o) {
  host = $(host); const ctl = { host }; let pos = [];
  const labelsNow = () => typeof o.labels === 'function' ? o.labels(host.clientWidth) : o.labels;
  const draw = () => {
    const H = o.height || 40, W = 300, d = (o.values || []).filter(v => v != null), n = o.values?.length || 0, labels = labelsNow();
    host.classList.add('hr-spark'); if (o.color != null) { host.style.setProperty('--metric-color', color(o.color, 0)); host.style.setProperty('--metric-line', lineOf(color(o.color, 0))); } else { host.style.removeProperty('--metric-color'); host.style.removeProperty('--metric-line'); }   /* без color — цвет метрики карточки (data-series / data-hr-metric) */ if (o.height) host.style.height = H + 'px';
    if (!d.length) { host.innerHTML = '<span class="hr-meta">нет данных</span>'; return; }
    let inner, vals = ''; pos = [];
    if (o.type === 'bars') {
      const max = Math.max(...d.map(Math.abs)) || 1, mid = H / 2, bw = W / n * .56;
      inner = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--hr-line-strong)" vector-effect="non-scaling-stroke"/>` + o.values.map((v, i) => { if (v == null) return ''; const x = (i + .5) * W / n - bw / 2, hh = Math.max(2, Math.abs(v) / max * (mid - 3));
        return `<rect x="${x}" y="${v >= 0 ? mid - hh : mid}" width="${bw}" height="${hh}" rx="2" fill="var(--metric-color)" opacity="${i === n - 1 ? 1 : .42}"/>`; }).join('');
    } else {
      const pad = 6, min = Math.min(...d), sp = Math.max(...d) - min || 1, pts = o.values.map((v, i) => v == null ? null : [i / Math.max(1, n - 1) * W, pad + (1 - (v - min) / sp) * (H - pad * 2)]).filter(Boolean), line = pts.map(p => p.map(c => c.toFixed(1)).join(',')).join(' ');
      pos = o.values.map((v, i) => v == null ? null : [i / Math.max(1, n - 1) * 100, (pad + (1 - (v - min) / sp) * (H - pad * 2)) / H * 100]);
      inner = (o.type === 'area' || o.area ? `<polygon class="area" points="0,${H} ${line} ${W},${H}"/>` : '') + `<polyline class="line" points="${line}"/>`;
      if (o.dot !== false) host.dataset.dot = (pts.at(-1)[1] / H * 100).toFixed(2);
      /* подписи значений: у главных точек (первая, минимум, максимум, последняя) или у всех, если хватает места (только для крупного спарклайна) */
      if (o.valueLabels) { const idx = o.values.map((v, i) => v == null ? -1 : i).filter(i => i >= 0), by = f => idx.reduce((a, i) => f(o.values[i], o.values[a]) ? i : a, idx[0]), vf = o.format || nf;
        const every = o.valueLabels === 'all' && host.clientWidth >= 70 * n;
        vals = (every ? idx : [...new Set([idx[0], by((a, b) => a < b), by((a, b) => a > b), idx.at(-1)])]).map(i => `<span class="hr-spark-val" data-edge="${i === 0 ? 'start' : i === n - 1 ? 'end' : ''}" style="left:${(i / Math.max(1, n - 1) * 100).toFixed(2)}%;top:${((pad + (1 - (o.values[i] - min) / sp) * (H - pad * 2)) / H * 100).toFixed(2)}%">${esc(vf(o.values[i]))}</span>`).join(''); }
    }
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(o.aria || 'Динамика')}">${inner}</svg>` + (host.dataset.dot && o.type !== 'bars' ? `<span class="hr-spark-dot" style="top:${host.dataset.dot}%"></span>` : '') + vals;
    if (host.nextElementSibling?.classList.contains('hr-spark-axis')) host.nextElementSibling.remove();   /* при перерисовке подписи не дублируются */
    if (labels) { const lb = document.createElement('div'); lb.className = 'hr-spark-axis'; lb.innerHTML = labels.map(x => `<span>${esc(x)}</span>`).join(''); host.after(lb); }
  };
  /* подсказка: ближайшая к указателю точка — её период и значение */
  let shown = -1;
  const near = e => { const box = host.getBoundingClientRect(), n = o.values?.length || 0; return n ? Math.max(0, Math.min(n - 1, Math.round((e.clientX - box.left) / (box.width || 1) * (n - 1)))) : -1; };
  const onMove = e => {
    if (o.tip === false || !o.values?.some(v => v != null)) return;
    const i = near(e); if (i < 0) return;
    if (i === shown) { tip.move(e); return; } shown = i; mark(i);
    const v = o.values[i], period = o.tipLabels?.[i] ?? labelsNow()?.[i] ?? '', c = getComputedStyle(host).getPropertyValue('--metric-color').trim() || color(o.color ?? 'accent', 0);
    tip.show(tipHtml(esc(period), [[c, esc(o.name || 'Значение'), v == null ? '—' : esc((o.format || nf)(v))]], i === o.values.length - 1 && o.lastNote ? esc(o.lastNote) : ''), e);
  };
  /* отметка наведённой точки: кружок на линии и тонкая направляющая (у столбиков — полоса столбца) */
  const mark = i => { let m = host.querySelector('.hr-spark-mark'); if (i < 0) { m?.remove(); return; }
    const n = o.values.length, p = o.type === 'bars' ? [(i + .5) / n * 100, 50] : pos[i]; if (!p) { m?.remove(); return; }
    if (!m) { m = document.createElement('span'); m.className = 'hr-spark-mark'; host.appendChild(m); }
    m.dataset.kind = o.type === 'bars' ? 'col' : 'dot'; m.style.left = p[0].toFixed(2) + '%'; m.style.top = p[1].toFixed(2) + '%'; if (o.type === 'bars') m.style.width = (100 / n * .8).toFixed(2) + '%'; };
  const onLeave = () => { shown = -1; mark(-1); tip.hide(); };
  host.addEventListener('pointermove', onMove); host.addEventListener('pointerleave', onLeave);
  if (o.tip !== false) host.dataset.tip = '';
  /* подписи зависят от ширины: перерисовка, когда ширина заметно изменилась */
  let width = 0, ro = null;
  if (typeof o.labels === 'function' || o.valueLabels === 'all') {
    ro = new ResizeObserver(() => { const w = host.clientWidth; if (w && Math.abs(w - width) > 24) { width = w; draw(); } });
    ro.observe(host);
  }
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); };
  ctl.destroy = () => { ro?.disconnect(); host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); delete host.dataset.tip; onLeave(); host.innerHTML = ''; };
  draw(); width = host.clientWidth; return ctl;
}

/* =========================================================
   Пирамида: rows:[{label, left, right}], leftName, rightName, onSelect(строка, 'left' | 'right')
   ========================================================= */
function pyramid(host, o) {
  host = $(host); const ctl = { host }, f = v => (o.format || nf)(v);
  const draw = () => {
    if (!o.rows?.length) { host.innerHTML = ''; host.appendChild(emptyBox(o)); return; }
    if (o.rows.some(r => r.leftRef != null || r.rightRef != null)) return drawCompare();
    const cl = color(o.leftColor ?? 1), cr = color(o.rightColor ?? 2), max = Math.max(...o.rows.flatMap(r => [r.left, r.right]), 1), tl = o.rows.reduce((a, r) => a + r.left, 0), tr = o.rows.reduce((a, r) => a + r.right, 0);
    const pick = !!o.onSelect, bar = (v, c, side, r) => `<span class="hr-bar-fill" tabindex="0"${pick ? ' role="button" data-click' : ''} data-side="${side}" data-l="${esc(r.label)}" data-v="${v}" style="width:${v / max * 100}%;background:color-mix(in srgb, ${c} 88%, transparent);color:${onFill(c)};--glow:${glow(c)}">${f(v)}</span>`;
    host.innerHTML = `<div class="hr-pyramid"><div class="hr-pyramid-head"><span style="color:${ink(cl)}">${esc(o.leftName || 'Слева')} · ${pct(tl / ((tl + tr) || 1) * 100)}</span><span style="color:${ink(cr)}">${esc(o.rightName || 'Справа')} · ${pct(tr / ((tl + tr) || 1) * 100)}</span></div>` +
      o.rows.map(r => `<div class="hr-pyramid-row"><div class="hr-pyramid-side">${bar(r.left, cl, 'l', r)}</div><span>${esc(r.label)}</span><div class="hr-pyramid-side">${bar(r.right, cr, 'r', r)}</div></div>`).join('') + '</div>';
    $$('.hr-bar-fill', host).forEach(b => { bindTip(b, () => tipHtml(`${esc(b.dataset.side === 'l' ? o.leftName || 'Слева' : o.rightName || 'Справа')}, ${esc(b.dataset.l)}`, [[b.dataset.side === 'l' ? cl : cr, o.name || 'Значение', f(+b.dataset.v)]]));
      /* onSelect(строка, 'left' | 'right') */
      if (pick) { const go = () => o.onSelect(o.rows.find(r => r.label === b.dataset.l), b.dataset.side === 'l' ? 'left' : 'right'); b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); } });
  };
  /* Сравнение двух групп на одной пирамиде: полоса — основная группа, черта — группа сравнения.
     Обе показаны долей от своей группы, поэтому группы разного размера сравнимы. rows: [{ label, left, right, leftRef, rightRef }] */
  const drawCompare = () => {
    const cl = color(o.leftColor ?? 1), cr = color(o.rightColor ?? 2), sum = k => o.rows.reduce((a, r) => a + (r[k] || 0), 0);
    const tm = sum('left') + sum('right') || 1, tr = sum('leftRef') + sum('rightRef') || 1, name = o.name || 'Группа', ref = o.refName || 'Сравнение';
    const sh = (v, t) => (v || 0) / t * 100, max = Math.max(...o.rows.flatMap(r => [sh(r.left, tm), sh(r.right, tm), sh(r.leftRef, tr), sh(r.rightRef, tr)]), 1);
    const inter = !!o.onSelect, tag = inter ? 'button type="button"' : 'div tabindex="0"', end = inter ? 'button' : 'div';
    const side = (r, i, k) => { const v = sh(r[k], tm), rv = sh(r[k + 'Ref'], tr), c = k === 'left' ? cl : cr;
      const val = `<span class="hr-pyramid-val">${pct(v)}</span>`, track = `<span class="hr-pyramid-track"><i style="width:${v / max * 100}%;background:${c}"></i><s style="--at:${rv / max * 100}%"></s></span>`;
      return `<${tag} class="hr-pyramid-cmp" data-side="${k}" data-i="${i}" style="--glow:${glow(c)}" aria-label="${esc(`${k === 'left' ? o.leftName || 'Слева' : o.rightName || 'Справа'}, ${r.label}: ${name} ${pct(v)}, ${ref} ${pct(rv)}`)}">${k === 'left' ? val + track : track + val}</${end}>`; };
    const head = (k, c, title) => `<span style="color:${ink(c)}">${esc(title)} · ${pct(sh(sum(k), tm))} <span class="hr-meta">${esc(ref.toLowerCase())} ${pct(sh(sum(k + 'Ref'), tr))}</span></span>`;
    host.innerHTML = `<div class="hr-pyramid" data-compare><div class="hr-pyramid-head">${head('left', cl, o.leftName || 'Слева')}${head('right', cr, o.rightName || 'Справа')}</div>` +
      o.rows.map((r, i) => `<div class="hr-pyramid-row">${side(r, i, 'left')}<span>${esc(r.label)}</span>${side(r, i, 'right')}</div>`).join('') +
      `<div class="hr-pyramid-key"><span><i></i>${esc(name)}, ${f(tm)}</span><span><s></s>${esc(ref)}, ${f(tr)}</span><span class="hr-meta">доля от своей группы</span></div></div>`;
    $$('.hr-pyramid-cmp', host).forEach(b => { const r = o.rows[+b.dataset.i], k = b.dataset.side, c = k === 'left' ? cl : cr, v = sh(r[k], tm), rv = sh(r[k + 'Ref'], tr), d = v - rv;
      bindTip(b, () => tipHtml(`${esc(k === 'left' ? o.leftName || 'Слева' : o.rightName || 'Справа')}, ${esc(r.label)}`, [[c, esc(name), `${pct(v)} · ${f(r[k] || 0)}`], ['var(--hr-text-2)', esc(ref), `${pct(rv)} · ${f(r[k + 'Ref'] || 0)}`]], `Разница ${d > 0 ? '+' : d < 0 ? '−' : ''}${nf(Math.abs(d), 1)} п. п.`));
      if (inter) b.addEventListener('click', () => o.onSelect(r, k)); });
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; };
  draw(); return ctl;
}

/* =========================================================
   Потоки: слева узлы-источники, справа узлы-получатели, между ними ленты шириной в значение («откуда — куда»,
   «направление — вид»). Высота узла пропорциональна сумме его лент, ленты берут цвет узла справа.
   from:[{ key, name, sub?, color? }], to:[{ key, name, sub?, color? }], links:[{ from, to, value }], height (по умолчанию 300),
   onSelect({ type: 'link', from, to, value } | { type: 'from' | 'to', key, value }) — нажатие на ленту или на узел
   ========================================================= */
function flow(host, o) {
  if (o.center) return flowThrough(host, o);
  host = $(host); const ctl = { host }, f = v => (o.format || nf)(v), inter = !!o.onSelect, GAP = 10, MIN = 34, SVGW = 100;
  const draw = () => {
    tip.hide(); host.innerHTML = '';
    const links = (o.links || []).filter(l => l.value > 0), total = links.reduce((a, l) => a + l.value, 0);
    if (!total) { host.appendChild(emptyBox(o)); return; }
    const sum = (key, k) => links.filter(l => l[key] === k).reduce((a, l) => a + l.value, 0);
    const L = o.from.map(n => ({ ...n, value: sum('from', n.key), color: color(n.color ?? 'muted') })).filter(n => n.value > 0);
    const R = o.to.map((n, i) => ({ ...n, value: sum('to', n.key), color: color(n.color, i) })).filter(n => n.value > 0);
    const base = o.height || 300, scale = (base - GAP * (Math.max(L.length, R.length) - 1)) / total;
    const stack = nodes => { let y = 0; nodes.forEach(n => { n.h = Math.max(MIN, n.value * scale); n.y = y; y += n.h + GAP; }); return y - GAP; };
    const hL = stack(L), hR = stack(R), H = Math.max(hL, hR, base);
    L.forEach(n => { n.y += (H - hL) / 2; }); R.forEach(n => { n.y += (H - hR) / 2; });   /* столбцы по центру */
    const cursorL = new Map(L.map(n => [n.key, n.y])), cursorR = new Map(R.map(n => [n.key, n.y]));
    const ribbons = [];
    for (const r of R) for (const l of L) { const k = links.find(x => x.from === l.key && x.to === r.key); if (!k) continue;
      const a = k.value / l.value * l.h, b = k.value / r.value * r.h, ya = cursorL.get(l.key), yb = cursorR.get(r.key); cursorL.set(l.key, ya + a); cursorR.set(r.key, yb + b);
      ribbons.push({ k, l, r, d: `M0,${ya} C${SVGW / 2},${ya} ${SVGW / 2},${yb} ${SVGW},${yb} L${SVGW},${yb + b} C${SVGW / 2},${yb + b} ${SVGW / 2},${ya + a} 0,${ya + a} Z` }); }
    const node = (n, side, i) => `<${inter ? 'button type="button"' : 'div tabindex="0"'} class="hr-flow-node" data-side="${side}" data-i="${i}" style="top:${n.y}px;height:${n.h}px;--c:${n.color};--glow:${glow(n.color)}"><span class="hr-flow-bar"></span><span class="hr-flow-label"><b>${esc(n.name)}</b><small>${f(n.value)} · ${nf(n.value / total * 100)}%${n.sub ? ' · ' + esc(n.sub) : ''}</small></span></${inter ? 'button' : 'div'}>`;
    host.innerHTML = `<div class="hr-flow" style="--flow-h:${H}px"><div class="hr-flow-col">${L.map((n, i) => node(n, 'from', i)).join('')}</div>` +
      `<svg class="hr-flow-svg" viewBox="0 0 ${SVGW} ${H}" preserveAspectRatio="none" aria-hidden="false">${ribbons.map((x, i) => `<path class="hr-flow-link" data-i="${i}" tabindex="0" role="${inter ? 'button' : 'img'}" d="${x.d}" style="--c:${x.r.color};--glow:${glow(x.r.color)}" aria-label="${esc(`${x.l.name} → ${x.r.name}: ${f(x.k.value)}`)}"></path>`).join('')}</svg>` +
      `<div class="hr-flow-col">${R.map((n, i) => node(n, 'to', i)).join('')}</div></div>`;
    const root = $('.hr-flow', host), paths = $$('.hr-flow-link', root), lit = on => paths.forEach((p, i) => p.classList.toggle('on', on(ribbons[i])));
    root.classList.add('is-ready');
    paths.forEach((p, i) => { const x = ribbons[i];
      bindTip(p, () => tipHtml(`${esc(x.l.name)} → ${esc(x.r.name)}`, [[x.r.color, 'Значение', f(x.k.value)], ['var(--hr-text-2)', `Доля «${esc(x.l.name)}»`, nf(x.k.value / x.l.value * 100) + '%'], ['var(--hr-text-2)', `Доля «${esc(x.r.name)}»`, nf(x.k.value / x.r.value * 100) + '%']]));
      p.addEventListener('pointerenter', () => { root.classList.add('is-hl'); lit(y => y === x); }); p.addEventListener('pointerleave', () => { root.classList.remove('is-hl'); lit(() => false); });
      if (inter) { const go = () => o.onSelect({ type: 'link', from: x.l.key, to: x.r.key, value: x.k.value }); p.addEventListener('click', go); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); } });
    $$('.hr-flow-node', root).forEach(b => { const side = b.dataset.side, n = (side === 'from' ? L : R)[+b.dataset.i], mine = x => (side === 'from' ? x.l : x.r) === n;
      bindTip(b, () => tipHtml(esc(n.name), ribbons.filter(mine).map(x => [x.r.color, esc(side === 'from' ? x.r.name : x.l.name), f(x.k.value)]), `${nf(n.value / total * 100)}% от всех`));
      b.addEventListener('pointerenter', () => { root.classList.add('is-hl'); lit(mine); }); b.addEventListener('pointerleave', () => { root.classList.remove('is-hl'); lit(() => false); });
      if (inter) b.addEventListener('click', () => o.onSelect({ type: side, key: n.key, value: n.value })); });
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; tip.hide(); };
  draw(); return ctl;
}

/* Потоки через узел: в центре два круга — сколько пришло и сколько ушло (площадь круга пропорциональна числу), слева ленты
   из источников входят в левый круг, из правого круга ленты расходятся к получателям. Рисуется одним SVG в пикселях ширины
   контейнера (при смене ширины перерисовывается), подписи узлов — разметкой поверх.
   flow(h, { center: { name }, from: [{ key, name, value, color? }], to: [{ key, name, value, color? }], inColor (2), outColor (6),
   inName ('Пришли'), outName ('Ушли'), height, onSelect({ type: 'from' | 'to', key, value } | { type: 'in' | 'out' }) }) */
function flowThrough(host, o) {
  host = $(host); const ctl = { host }, f = v => (o.format || nf)(v), inter = !!o.onSelect, GAP = 8, MIN = 30, BAR = 9;
  let lastW = 0;
  const draw = () => {
    tip.hide(); host.innerHTML = '';
    const cin = color(o.inColor ?? 2), cout = color(o.outColor ?? 6), inName = o.inName || 'Пришли', outName = o.outName || 'Ушли';
    const L = (o.from || []).filter(n => n.value > 0).map(n => ({ ...n, c: n.color != null ? color(n.color) : cin }));
    const R = (o.to || []).filter(n => n.value > 0).map(n => ({ ...n, c: n.color != null ? color(n.color) : cout }));
    const inT = L.reduce((a, n) => a + n.value, 0), outT = R.reduce((a, n) => a + n.value, 0), maxT = Math.max(inT, outT);
    if (!maxT) { host.appendChild(emptyBox(o)); return; }
    const W = Math.max(320, host.clientWidth || 720); lastW = W;
    const n = Math.max(L.length, R.length, 1), base = Math.max(o.height || 300, n * (MIN + GAP));
    const scale = (base - GAP * (n - 1)) / maxT;
    const stack = nodes => { let y = 0; nodes.forEach(x => { x.h = Math.max(MIN, x.value * scale); x.y = y; y += x.h + GAP; }); return Math.max(0, y - GAP); };
    const hL = stack(L), hR = stack(R), H = Math.max(hL, hR, base), cy = H / 2;
    L.forEach(x => { x.y += (H - hL) / 2; }); R.forEach(x => { x.y += (H - hR) / 2; });
    /* колонки подписей по краям, между ними ленты и два круга; диаметр — от площади: круг вдвое больше по числу вдвое больше по площади */
    const labelW = Math.max(96, Math.min(190, W * .2)), xl = labelW + BAR, xr = W - labelW - BAR;
    const D = Math.max(48, Math.min(H * .72, (xr - xl) / 3.2, 170)), dia = v => v ? Math.max(30, D * Math.sqrt(v / maxT)) : 0;
    const dL = dia(inT), dR = dia(outT), g = 10, span = dL + dR + (dL && dR ? g : 0), cxL = (xl + xr) / 2 - span / 2 + dL / 2, cxR = cxL + dL / 2 + (dL && dR ? g : 0) + dR / 2;
    const ribbon = (x0, y0a, y0b, x1, y1a, y1b) => { const m = (x0 + x1) / 2; return `M${x0},${y0a} C${m},${y0a} ${m},${y1a} ${x1},${y1a} L${x1},${y1b} C${m},${y1b} ${m},${y0b} ${x0},${y0b} Z`; };
    /* ленты заканчиваются в центре круга, круг рисуется поверх: поток «входит» в круг без зазора */
    const fan = (nodes, total, d, toCenter, cx) => { let c = cy - d * .42; return nodes.map(x => { const t = x.value / total * d * .84, a = c; c += t;
      return toCenter ? ribbon(xl, x.y, x.y + x.h, cx, a, a + t) : ribbon(cx, a, a + t, xr, x.y, x.y + x.h); }); };
    const pl = fan(L, inT || 1, dL, true, cxL), pr = fan(R, outT || 1, dR, false, cxR);
    const circle = (cx, d, c, value, name, side) => d ? `<g class="hr-flow-circle" data-circle="${side}" tabindex="0" role="${inter ? 'button' : 'img'}" aria-label="${esc(name)}: ${f(value)}" style="--c:${c}">
        <circle cx="${cx}" cy="${cy}" r="${d / 2}"></circle>
        ${d >= 56 ? `<text x="${cx}" y="${cy + 2}" text-anchor="middle" dominant-baseline="middle" class="hr-flow-circle-value">${f(value)}</text>` : ''}
        <text x="${cx}" y="${cy + d / 2 + 16}" text-anchor="middle" class="hr-flow-circle-name">${esc(name.toLowerCase())}${d < 56 ? ' ' + f(value) : ''}</text></g>` : '';
    const svg = `<svg class="hr-flow-svg" width="${W}" height="${H + 24}" viewBox="0 0 ${W} ${H + 24}">` +
      pl.map((d, i) => `<path class="hr-flow-link" data-side="from" data-i="${i}" d="${d}" style="--c:${L[i].c}"></path>`).join('') +
      pr.map((d, i) => `<path class="hr-flow-link" data-side="to" data-i="${i}" d="${d}" style="--c:${R[i].c}"></path>`).join('') +
      L.map(x => `<rect x="${labelW}" y="${x.y}" width="${BAR}" height="${x.h}" rx="4" fill="${x.c}"></rect>`).join('') +
      R.map(x => `<rect x="${xr}" y="${x.y}" width="${BAR}" height="${x.h}" rx="4" fill="${x.c}"></rect>`).join('') +
      circle(cxL, dL, cin, inT, inName, 'in') + circle(cxR, dR, cout, outT, outName, 'out') +
      (o.center?.name ? `<text x="${(cxL - dL / 2 + cxR + dR / 2) / 2}" y="${Math.max(14, cy - Math.max(dL, dR) / 2 - 12)}" text-anchor="middle" class="hr-flow-center-name">${esc(o.center.name)}</text>` : '') + '</svg>';
    const tag = inter ? 'button type="button"' : 'div tabindex="0"', end = inter ? 'button' : 'div';
    const label = (x, side, i, total) => `<${tag} class="hr-flow-tag" data-side="${side}" data-i="${i}" style="top:${x.y + x.h / 2}px;${side === 'from' ? `left:0;width:${labelW - 8}px;text-align:right` : `left:${xr + BAR + 8}px;right:0`}"><b>${esc(x.name)}</b><small>${f(x.value)} · ${nf(x.value / total * 100)}%</small></${end}>`;
    host.innerHTML = `<div class="hr-flow-through" style="height:${H + 24}px">${svg}${L.map((x, i) => label(x, 'from', i, inT)).join('')}${R.map((x, i) => label(x, 'to', i, outT)).join('')}</div>`;
    const root = $('.hr-flow-through', host), paths = $$('.hr-flow-link', root);
    const lit = (side, i) => { root.classList.toggle('is-hl', side != null); paths.forEach(p => p.classList.toggle('on', p.dataset.side === side && (i < 0 || +p.dataset.i === i))); };
    const hook = (el, side, i) => { const x = (side === 'from' ? L : R)[i], total = side === 'from' ? inT : outT;
      bindTip(el, () => tipHtml(side === 'from' ? `${esc(x.name)} → ${esc(o.center?.name || '')}` : `${esc(o.center?.name || '')} → ${esc(x.name)}`, [[x.c, esc(side === 'from' ? inName : outName), f(x.value)], ['var(--hr-text-2)', 'Доля', nf(x.value / total * 100) + '%']]));
      el.addEventListener('pointerenter', () => lit(side, i)); el.addEventListener('pointerleave', () => lit(null, -1));
      if (inter) el.addEventListener('click', () => o.onSelect({ type: side, key: x.key, value: x.value })); };
    paths.forEach(p => hook(p, p.dataset.side, +p.dataset.i));
    $$('.hr-flow-tag', root).forEach(b => hook(b, b.dataset.side, +b.dataset.i));
    $$('.hr-flow-circle', root).forEach(c => { const side = c.dataset.circle, total = side === 'in' ? inT : outT;
      bindTip(c, () => tipHtml(esc(o.center?.name || ''), [[cin, esc(inName), f(inT)], [cout, esc(outName), f(outT)]], inT && outT ? `${esc(inName)} к ${esc(outName.toLowerCase())}: ${nf(inT / outT, 1)} : 1` : ''));
      c.addEventListener('pointerenter', () => lit(side === 'in' ? 'from' : 'to', -1)); c.addEventListener('pointerleave', () => lit(null, -1));
      if (inter) { const go = () => o.onSelect({ type: side, value: total }); c.addEventListener('click', go); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); } });
  };
  /* ширина контейнера меняется — геометрия пересчитывается */
  const watch = window.ResizeObserver ? new ResizeObserver(() => { if (host.isConnected && Math.abs((host.clientWidth || 0) - lastW) > 4) draw(); }) : null;
  watch?.observe(host);
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { watch?.disconnect(); host.innerHTML = ''; tip.hide(); };
  draw(); return ctl;
}

/* Доли: полоса 100%. parts:[{name, value, color}], legend: true; с onSelect нажимаются и части полосы, и пункты легенды */
function share(host, o) {
  host = $(host); const ctl = { host }, inter = !!o.onSelect;
  const draw = () => {
    const parts = (o.rank === false ? o.parts.map((x, i) => ({ ...x, color: color(x.color, i) })) : rank(o.parts)).filter(x => x.value > 0), sum = parts.reduce((a, x) => a + x.value, 0);
    if (!parts.length) { host.innerHTML = ''; host.appendChild(emptyBox(o)); return; }
    host.innerHTML = `<div class="hr-stack100" role="img" aria-label="${esc(o.aria || 'Доли')}">${parts.map((x, i) => `<${inter ? 'button type="button"' : 'div'} data-i="${i}" style="flex:${x.value};background:${x.color};--on:${onFill(x.color)};--glow:${glow(x.color)}">${x.value / sum > .07 ? nf(x.value / sum * 100) + '%' : ''}</${inter ? 'button' : 'div'}>`).join('')}</div>` +
      (o.legend === false ? '' : `<div class="hr-legend">${parts.map((x, i) => `<${inter ? 'button type="button"' : 'span'} class="hr-series" data-li="${i}" style="--c:${x.color}"><i></i>${esc(x.name)}<span class="hr-series-v">${nf(x.value / sum * 100, 1)}%</span></${inter ? 'button' : 'span'}>`).join('')}</div>`);
    if (inter) $$('.hr-legend [data-li]', host).forEach(b => b.addEventListener('click', () => o.onSelect(parts[+b.dataset.li])));
    const box = $('.hr-stack100', host);
    $$('.hr-stack100 > *', host).forEach(b => { const x = parts[+b.dataset.i]; bindTip(b, () => tipHtml(esc(x.name), [[x.color, o.name || 'Значение', (o.format || nf)(x.value)], [x.color, 'Доля', nf(x.value / sum * 100, 1) + '%']]));
      b.addEventListener('pointerenter', () => { box.classList.add('is-hover'); b.classList.add('on'); }); b.addEventListener('pointerleave', () => { box.classList.remove('is-hover'); b.classList.remove('on'); });
      if (inter) b.addEventListener('click', () => o.onSelect(x)); else b.tabIndex = 0; });
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; };
  draw(); return ctl;
}

/* Диапазон: двойной ползунок. { min, max, step, from, to, format(v), onChange(from, to) } */
function range(host, o) {
  host = $(host); const f = o.format || nf, min = o.min ?? 0, max = o.max ?? 100;
  host.classList.add('hr-range-box');
  host.innerHTML = `<div class="hr-range"><span class="hr-range-track"></span><span class="hr-range-fill"></span><input type="range" min="${min}" max="${max}" step="${o.step || 1}" value="${o.from ?? min}" aria-label="${esc(o.labelFrom || 'От')}"><input type="range" min="${min}" max="${max}" step="${o.step || 1}" value="${o.to ?? max}" aria-label="${esc(o.labelTo || 'До')}"></div><div class="hr-range-labels"><span></span><span></span></div>`;
  const [a, b] = $$('input', host), fill = $('.hr-range-fill', host), [la, lb] = $$('.hr-range-labels span', host);
  const up = e => { if (+a.value > +b.value) { if (e && e.target === a) a.value = b.value; else b.value = a.value; }
    fill.style.left = (a.value - min) / (max - min) * 100 + '%'; fill.style.right = 100 - (b.value - min) / (max - min) * 100 + '%'; la.textContent = f(+a.value); lb.textContent = f(+b.value); o.onChange && e && o.onChange(+a.value, +b.value); };
  a.addEventListener('input', up); b.addEventListener('input', up); up();
  return { host, get: () => [+a.value, +b.value], destroy() { host.innerHTML = ''; } };
}

/* Таймлайн: items:[{date, title, text, color}] */
function timeline(host, o) {
  host = $(host);
  host.innerHTML = o.items?.length ? `<div class="hr-timeline">${o.items.map((h, i) => `<div class="hr-timeline-item" style="--c:${color(h.color ?? 'accent')}"><div class="hr-timeline-date">${esc(h.date)}</div><div class="hr-timeline-title">${esc(h.title)}</div>${h.text ? `<div class="hr-timeline-text">${esc(h.text)}</div>` : ''}</div>`).join('')}</div>` : '';
  if (!o.items?.length) host.appendChild(emptyBox(o));
  return { host, destroy() { host.innerHTML = ''; } };
}

/* =========================================================
   Ячейки таблиц: возвращают HTML-строку для <td>
   ========================================================= */
const median = a => { const b = a.filter(v => v != null).sort((x, y) => x - y), m = b.length >> 1; return !b.length ? null : b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const cell = {
  /* Полоса с ориентиром: { value, ref, max=100, sub, tone:'good'|'bad'|'', format } */
  bullet(c) { const f = c.format || (v => pct(v)), mx = c.max ?? 100; return `<div class="hr-bullet" data-tone="${c.tone || ''}"><b>${f(c.value)}</b><span class="hr-bullet-track"><i style="width:${Math.min(100, c.value / mx * 100)}%"></i>${c.ref != null ? `<s style="left:${Math.min(100, c.ref / mx * 100)}%"></s>` : ''}</span>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</div>`; },
  /* Отклонение от ориентира: { value, ref, span, tone } — центр полосы это ref */
  diverge(c) { const d = c.value - c.ref, w = Math.min(50, Math.abs(d) / (c.span || Math.abs(d) || 1) * 50); return `<div class="hr-diverge" data-tone="${c.tone || ''}"><i style="${d >= 0 ? 'left:50%' : `left:${50 - w}%`};width:${w}%"></i></div>`; },
  /* Доли в строке: parts:[{name, value, color}] */
  share(parts) { const ps = parts.every(p => p.color != null) ? parts.map(p => ({ ...p, color: color(p.color) })) : rank(parts); return `<div class="hr-share">${ps.map(p => p.value ? `<i style="flex:${p.value};background:${p.color}" title="${esc(p.name)}"></i>` : '').join('')}</div>`; },
  /* Линия в строке */
  trend(values, c = {}) { const W = 168, H = 34, P = 4, ok = values.map((v, i) => v == null ? null : [P + i / Math.max(1, values.length - 1) * (W - 2 * P), v]).filter(Boolean); if (!ok.length) return '<span class="hr-meta">нет данных</span>';
    const mx = Math.max(...ok.map(p => p[1]), 1), mn = c.fromZero ? 0 : Math.min(...ok.map(p => p[1])), y = v => H - P - (v - mn) / ((mx - mn) || 1) * (H - 2 * P), last = ok.at(-1);
    return `<svg class="hr-spark-row"${c.color != null ? ` style="--metric-color:${color(c.color)};--metric-line:${lineOf(color(c.color))}"` : ''} viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.aria || 'Динамика')}"><path d="${ok.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + y(p[1]).toFixed(1)).join('')}"/><circle cx="${last[0]}" cy="${y(last[1])}" r="3"/></svg>`; },
  /* Чип изменения: value, tone, suffix */
  delta(c) { return `<span class="hr-delta-chip" data-tone="${c.tone || ''}">${signed(c.value, c.digits ?? 0)}${c.suffix ? ' ' + c.suffix : ''}</span>`; },
};
const tone = (v, better = 'up', eps = 0) => Math.abs(v) <= eps ? '' : (v > 0) === (better === 'up') ? 'good' : 'bad';

/* bullets(host, { rows:[{label, value, ref, sub}], max, refLabel, better }) — таблица полос с ориентиром */
function bullets(host, o) {
  host = $(host);
  const draw = () => { const f = o.format || (v => pct(v)), ref = o.ref ?? median(o.rows.map(r => r.value));
    host.innerHTML = o.rows?.length ? `<div class="hr-table-scroll"><table class="hr-table hr-table-bullets"><thead><tr><th scope="col">${esc(o.rowTitle || '')}</th><th scope="col" style="text-align:left">${esc(o.title || 'Значение')}<span class="hr-th-sub">${esc(o.refLabel || 'медиана')} ${f(ref)}</span></th></tr></thead><tbody>` +
      o.rows.map(r => `<tr><th scope="row">${esc(r.label)}</th><td>${cell.bullet({ value: r.value, ref: r.ref ?? ref, max: o.max, sub: r.sub, format: f, tone: tone(r.value - (r.ref ?? ref), o.better, .5) })}</td></tr>`).join('') + '</tbody></table></div>' : '';
    if (!o.rows?.length) host.appendChild(emptyBox(o));
    $$('.hr-bullet', host).forEach((b, i) => bindTip(b, () => tipHtml(esc(o.rows[i].label), [['var(--metric-color, var(--hr-color-accent))', 'Значение', f(o.rows[i].value)], ['var(--hr-color-other)', o.refLabel || 'Медиана', f(o.rows[i].ref ?? ref)]], o.rows[i].sub && esc(o.rows[i].sub)))); };
  draw(); return { host, redraw: draw, update(n) { Object.assign(o, n); draw(); } };
}
/* diverge(host, { rows:[{label, value}], better:'down', unit }) — отклонение от медианы */
function diverge(host, o) {
  host = $(host);
  const draw = () => { if (!o.rows?.length) { host.innerHTML = ''; return host.appendChild(emptyBox(o)); } const f = o.format || (v => nf(v, 2)), vals = o.rows.map(r => r.value), ref = o.ref ?? median(vals), span = Math.max(...vals.map(v => Math.abs(v - ref)), 1e-9), rows = [...o.rows].sort((a, b) => b.value - a.value);
    host.innerHTML = `<div class="hr-table-scroll"><table class="hr-table hr-table-diverge"><thead><tr><th scope="col">${esc(o.rowTitle || '')}</th><th scope="col" class="hr-diverge-head"><span>ниже</span><b>${esc(o.refLabel || 'медиана')} ${f(ref)}</b><span>выше</span></th><th scope="col">${esc(o.title || 'Значение')}</th><th scope="col">К ориентиру</th></tr></thead><tbody>` +
      rows.map(r => { const d = r.value - ref, t = tone(d, o.better || 'up', span * .03); return `<tr><th scope="row">${esc(r.label)}</th><td class="hr-diverge-cell">${cell.diverge({ value: r.value, ref, span, tone: t })}</td><td>${f(r.value)}${o.unit || ''}</td><td>${cell.delta({ value: d, tone: t, digits: 2 })}</td></tr>`; }).join('') + '</tbody></table></div>';
    $$('tbody tr', host).forEach((tr, i) => bindTip($('.hr-diverge', tr), () => tipHtml(esc(rows[i].label), [['var(--hr-color-accent)', 'Значение', f(rows[i].value) + (o.unit || '')], ['var(--hr-color-other)', o.refLabel || 'Медиана', f(ref) + (o.unit || '')]]))); };
  draw(); return { host, redraw: draw, update(n) { Object.assign(o, n); draw(); } };
}

/* =========================================================
   Кольца: несколько долей на концентрических дугах. items:[{name, value, color, meta}], max=100
   ========================================================= */
function rings(host, o) {
  host = $(host); host.classList.add('hr-chart'); const ctl = { host }, f = v => (o.format || (v => pct(v)))(v), inter = !!o.onSelect;
  const draw = () => {
    const items = (o.items || []).map((x, i) => ({ ...x, color: color(x.color, i) }));
    if (!items.length) { host.innerHTML = ''; host.appendChild(emptyBox(o)); return; }
    const max = o.max ?? 100, n = items.length, w = Math.min(14, 58 / (n * 1.4)), gap = Math.max(2.5, w * .4);   /* внутри остаётся свободный круг */
    const arcs = items.map((x, i) => { const r = 94 - w / 2 - i * (w + gap), len = 2 * Math.PI * r, part = Math.max(0, Math.min(1, x.value / max));
      return `<circle class="track" cx="100" cy="100" r="${r}" stroke-width="${w}"/><circle class="mark" data-i="${i}" cx="100" cy="100" r="${r}" stroke="${x.color}" stroke-width="${w}" stroke-dasharray="${(len * part).toFixed(1)} ${len.toFixed(1)}"${part ? '' : ' opacity="0"'}/>`; }).join('');
    host.innerHTML = `<div class="hr-donut-wrap"><div class="hr-donut hr-rings"><svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label="${esc(o.aria || 'Кольца: ' + items.map(x => `${x.name} ${f(x.value)}`).join(', '))}">${arcs}</svg>${o.center ? `<div class="hr-donut-center"><span>${esc(o.center)}</span></div>` : ''}</div>` +
      `<div class="hr-donut-list">${items.map((x, i) => rowEl(inter, '', `data-i="${i}" style="--c:${x.color}"`, `<i></i><span><b>${esc(x.name)}</b>${x.meta ? `<small>${esc(x.meta)}</small>` : ''}</span><span class="v">${f(x.value)}</span>`)).join('')}</div></div>`;
    const set = i => { host.classList.toggle('is-hover', i != null); $$('.mark', host).forEach(m => m.classList.toggle('on', +m.dataset.i === i)); $$('.hr-bar-row', host).forEach(b => b.style.opacity = i == null || +b.dataset.i === i ? '' : .45); };
    $$('.hr-bar-row', host).forEach(b => { const i = +b.dataset.i; b.addEventListener('pointerenter', () => set(i)); b.addEventListener('pointerleave', () => set(null)); b.addEventListener('focus', () => set(i)); b.addEventListener('blur', () => set(null));
      if (inter) b.addEventListener('click', () => o.onSelect(items[i], i)); });
    $$('.mark', host).forEach(m => { const i = +m.dataset.i, x = items[i]; m.addEventListener('pointerenter', e => { set(i); tip.show(tipHtml(esc(x.name), [[x.color, o.name || 'Значение', f(x.value)]], x.meta && esc(x.meta)), e); });
      m.addEventListener('pointermove', e => tip.move(e)); m.addEventListener('pointerleave', () => { set(null); tip.hide(); }); });
    roving($('.hr-donut-list', host));
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; tip.hide(); };
  draw(); return ctl;
}

/* Шкала-полукруг: одно значение к максимуму, цель — черта. { value, max=100, target, label, color, format } */
function gauge(host, o) {
  host = $(host); const ctl = { host }, f = v => (o.format || (v => pct(v, 0)))(v);
  const draw = () => {
    if (o.value == null) { host.innerHTML = ''; host.appendChild(emptyBox(o)); return; }
    const max = o.max ?? 100, c = color(o.color ?? 'accent'), R = 84, len = Math.PI * R, part = Math.max(0, Math.min(1, o.value / max)), d = `M${100 - R},100A${R},${R} 0 0 1 ${100 + R},100`;
    let tick = '';
    if (o.target != null) { const a = Math.PI * (1 - Math.max(0, Math.min(1, o.target / max))), p = r => `${(100 + r * Math.cos(a)).toFixed(1)},${(100 - r * Math.sin(a)).toFixed(1)}`; tick = `<path class="target" d="M${p(R - 11)}L${p(R + 11)}"/>`; }
    host.innerHTML = `<div class="hr-gauge"><svg viewBox="0 0 200 112" role="img" aria-label="${esc((o.label || 'Значение') + ': ' + f(o.value) + (o.target != null ? ', цель ' + f(o.target) : ''))}"><path class="track" d="${d}"/><path class="mark" d="${d}" stroke="${c}" stroke-dasharray="${(len * part).toFixed(1)} ${len.toFixed(1)}"${part ? '' : ' opacity="0"'}/>${tick}</svg><div class="hr-gauge-center"><b>${f(o.value)}</b><span>${esc(o.label || '')}${o.target != null ? ` · цель ${f(o.target)}` : ''}</span></div></div>`;
  };
  ctl.redraw = draw; ctl.update = n => { Object.assign(o, n); draw(); }; ctl.destroy = () => { host.innerHTML = ''; };
  draw(); return ctl;
}

/* Точки и пузырьки: points:[{x, y, label, size, group, color}], xLabel, yLabel, refX, refY */
function scatter(host, o) {
  const fx = v => (o.xFormat || nf)(v), fy = v => (o.yFormat || nf)(v);
  const ctl = mount(host, o, W => {
    host = ctl.host; const pts = (o.points || []).filter(p => p.x != null && p.y != null);
    if (!pts.length) { host.appendChild(emptyBox(o)); return; }
    const T = tokens(host, o), H = T.H, MG = { l: T.l, r: T.r + 6, t: T.t, b: T.b + (o.xLabel ? 16 : 0) }, s = svgRoot(W, H); host.appendChild(s);
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), xt = niceTicks(o.xMin ?? Math.min(...xs), o.xMax ?? Math.max(...xs), 5), yt = niceTicks(o.yMin ?? Math.min(...ys), o.yMax ?? Math.max(...ys), 4);
    const iw = W - MG.l - MG.r, ih = H - MG.t - MG.b, X = v => MG.l + (v - xt[0]) / (xt.at(-1) - xt[0]) * iw, Y = v => MG.t + (1 - (v - yt[0]) / (yt.at(-1) - yt[0])) * ih;
    const ax = el('g', { class: 'axis' }, s);
    yt.forEach(t => { el('line', { class: 'gridline', x1: MG.l, x2: W - MG.r, y1: Y(t), y2: Y(t) }, ax); el('text', { x: MG.l - 8, y: Y(t) + 4 * T.k, 'text-anchor': 'end' }, ax).textContent = minus(fy(t)); });
    const every = Math.ceil(xt.length / Math.max(2, Math.floor(iw / 60)));
    xt.forEach((t, i) => { if (i % every) return; el('text', { x: X(t), y: H - MG.b + 18 * T.k, 'text-anchor': 'middle' }, ax).textContent = minus(fx(t)); });
    if (o.xLabel) el('text', { class: 'axis-title', x: MG.l + iw, y: H - 4, 'text-anchor': 'end' }, ax).textContent = o.xLabel;
    if (o.yLabel) el('text', { class: 'axis-title', x: MG.l, y: 10, 'text-anchor': 'start' }, ax).textContent = o.yLabel;
    if (o.refX != null) el('line', { class: 'refline', x1: X(o.refX), x2: X(o.refX), y1: MG.t, y2: MG.t + ih }, s);
    if (o.refY != null) el('line', { class: 'refline', x1: MG.l, x2: W - MG.r, y1: Y(o.refY), y2: Y(o.refY) }, s);
    const groups = [...new Set(pts.map(p => p.group).filter(g => g != null))], maxS = Math.max(...pts.map(p => p.size || 0), 1);
    const sorted = [...pts].sort((a, b) => a.x - b.x), nodes = sorted.map(p => {
      const c = color(p.color ?? (p.group != null ? null : 'accent'), p.group != null ? groups.indexOf(p.group) : 0), r = p.size != null ? 5 + Math.sqrt(p.size / maxS) * 14 : 5.5;
      const n = el('circle', { class: 'mark dot', cx: X(p.x), cy: Y(p.y), r, fill: c, tabindex: 0, role: 'img', 'aria-label': `${p.label || ''}: ${o.xLabel || 'x'} ${fx(p.x)}, ${o.yLabel || 'y'} ${fy(p.y)}`, style: `--glow:${glow(c)}` }, s);
      const html = () => tipHtml(esc(p.label || 'Точка'), [[c, esc(o.xLabel || 'X'), fx(p.x)], [c, esc(o.yLabel || 'Y'), fy(p.y)], ...(p.size != null ? [[c, esc(o.sizeLabel || 'Размер'), nf(p.size)]] : [])], p.group != null ? esc(p.group) : '');
      const on = e => { host.classList.add('is-hover'); n.classList.add('on'); tip.show(html(), e); }, off = () => { host.classList.remove('is-hover'); n.classList.remove('on'); tip.hide(); };
      n.addEventListener('pointerenter', on); n.addEventListener('pointermove', e => tip.move(e)); n.addEventListener('pointerleave', off);
      n.addEventListener('focus', () => { const b = n.getBoundingClientRect(); on({ clientX: b.right, clientY: b.top }); }); n.addEventListener('blur', off);
      if (o.onSelect) n.addEventListener('click', () => o.onSelect(p));
      return n; });
    nodes.forEach((n, i) => n.addEventListener('keydown', e => { const k = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null; if (k != null && nodes[k]) { e.preventDefault(); nodes[k].focus(); } if ((e.key === 'Enter' || e.key === ' ') && o.onSelect) { e.preventDefault(); o.onSelect(sorted[i]); } }));
    if (o.legend && groups.length) { let box = host._hrLegend; if (!box) { box = host._hrLegend = Object.assign(document.createElement('div'), { className: 'hr-legend' }); host.after(box); }
      box.innerHTML = groups.map((g, i) => `<span class="hr-series" style="--c:${color(null, i)}"><i></i>${esc(g)}</span>`).join(''); }
  });
  ctl.redraw(); return ctl;
}

/* Гантели: было → стало или минимум — максимум. rows:[{label, from, to}], fromName, toName */
function dumbbell(host, o) {
  const inter = !!o.onSelect, f = v => (o.format || nf)(v), c = color(o.color ?? 'accent');
  return listChart(host, o, () => {
    const all = o.rows.flatMap(r => [r.from, r.to]), mn = o.min ?? Math.min(...all), mx = o.max ?? Math.max(...all), span = mx - mn || 1, P = v => 3 + (v - mn) / span * 94;
    return `<div class="hr-dumbbell">` + o.rows.map((r, i) => rowEl(inter, '', `data-i="${i}" style="--c:${c}"`, `<span class="hr-hbar-label">${esc(r.label)}</span><span class="hr-dumbbell-track"><span class="link" style="left:${P(Math.min(r.from, r.to))}%;width:${Math.abs(P(r.to) - P(r.from))}%"></span><span class="dot from" style="left:${P(r.from)}%"></span><span class="dot" style="left:${P(r.to)}%"></span></span><span class="hr-waterfall-value">${o.range ? `${f(r.from)} – ${f(r.to)}` : signed(r.to - r.from, o.digits || 0)}<small>${o.range ? '' : `${f(r.from)} → ${f(r.to)}`}</small></span>`)).join('') +
      `</div><div class="hr-legend"><span class="hr-series" style="--c:var(--hr-color-muted)"><i></i>${esc(o.fromName || 'Было')}</span><span class="hr-series" style="--c:${c}"><i></i>${esc(o.toName || 'Стало')}</span></div>`;
  }, root => $$('.hr-bar-row', root).forEach(b => { const r = o.rows[+b.dataset.i];
    bindTip(b, () => tipHtml(esc(r.label), [['var(--hr-color-muted)', esc(o.fromName || 'Было'), f(r.from)], [c, esc(o.toName || 'Стало'), f(r.to)]], o.range ? '' : 'Изменение: ' + signed(r.to - r.from, o.digits || 0)));
    if (inter) b.addEventListener('click', () => o.onSelect(r, +b.dataset.i)); }));
}

/* Плитки (treemap): площадь по значению. items:[{name, value, color}] */
function treemap(host, o) {
  const inter = !!o.onSelect, f = v => (o.format || nf)(v);
  const ctl = mount(host, o, W => {
    host = ctl.host; const items = rank((o.items || []).filter(x => x.value > 0)).sort((a, b) => b.value - a.value);
    if (!items.length) { host.appendChild(emptyBox(o)); return; }
    const T = tokens(host, o), H = T.H, sum = items.reduce((a, x) => a + x.value, 0); let rest = items.map(x => ({ x, area: x.value / sum * W * H })), x0 = 0, y0 = 0, w = W, h = H; const out = [];
    while (rest.length) { const short = Math.min(w, h), worst = r => { const s = r.reduce((a, b) => a + b.area, 0), a = r.map(b => b.area); return Math.max(short * short * Math.max(...a) / (s * s), s * s / (short * short * Math.min(...a))); };
      let row = [rest[0]], i = 1; while (i < rest.length && worst([...row, rest[i]]) <= worst(row)) row.push(rest[i++]);
      const s = row.reduce((a, b) => a + b.area, 0), thick = s / short; let off = 0;
      row.forEach(b => { const len = b.area / thick; out.push(w >= h ? { b, x: x0, y: y0 + off, w: thick, h: len } : { b, x: x0 + off, y: y0, w: len, h: thick }); off += len; });
      if (w >= h) { x0 += thick; w -= thick; } else { y0 += thick; h -= thick; } rest = rest.slice(row.length); }
    const tag = inter ? 'button type="button"' : 'div tabindex="0"';
    host.innerHTML = `<div class="hr-treemap" style="height:${H}px" role="group" aria-label="${esc(o.aria || 'Плитки')}">${out.map((t, i) => `<${tag} data-i="${i}" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;background:${t.b.x.color};--on:${onFill(t.b.x.color)};--glow:${glow(t.b.x.color)}" aria-label="${esc(t.b.x.name)}: ${f(t.b.x.value)}">${t.w > 64 * T.k && t.h > 30 * T.k ? `<span>${esc(t.b.x.name)}</span>` + (t.h > 48 * T.k ? `<small>${f(t.b.x.value)} · ${nf(t.b.x.value / sum * 100)}%</small>` : '') : ''}</${inter ? 'button' : 'div'}>`).join('')}</div>`;
    $$('.hr-treemap > *', host).forEach(n => { const t = out[+n.dataset.i].b.x; bindTip(n, () => tipHtml(esc(t.name), [[t.color, o.name || 'Значение', f(t.value)], [t.color, 'Доля', nf(t.value / sum * 100, 1) + '%']])); if (inter) n.addEventListener('click', () => o.onSelect(t)); });
  });
  ctl.redraw(); return ctl;
}

/* Мини-кольцо для карточек и ячеек: HTML-строка */
cell.ring = (value, c = {}) => { const max = c.max ?? 100, size = c.size || 64, w = c.width || 7, r = 50 - w, len = 2 * Math.PI * r, part = Math.max(0, Math.min(1, value / max)), col = color(c.color ?? 'accent');
  return `<span class="hr-ring-mini" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(c.aria || (c.format || (v => pct(v, 0)))(value))}"><circle class="track" cx="50" cy="50" r="${r}" stroke-width="${w * 100 / size}"/><circle cx="50" cy="50" r="${r}" stroke="${col}" stroke-width="${w * 100 / size}" stroke-dasharray="${(len * part).toFixed(1)} ${len.toFixed(1)}"${part ? '' : ' opacity="0"'}/></svg>${c.label === false ? '' : `<b>${(c.format || (v => pct(v, 0)))(value)}</b>`}</span>`; };
/* Полоса прогресса с целью: HTML-строка */
cell.progress = (value, c = {}) => { const max = c.max ?? 100; return `<span class="hr-bullet-track" role="img" aria-label="${esc(c.aria || nf(value / max * 100) + '%')}"><i style="width:${Math.max(0, Math.min(100, value / max * 100))}%"></i>${c.target != null ? `<s style="left:${Math.min(100, c.target / max * 100)}%"></s>` : ''}</span>`; };

window.HRChart = { onFill, rings, gauge, scatter, dumbbell, treemap, line, bars, hbars, donut, waterfall, heatmap, spark, funnel, pyramid, flow, share, range, timeline, bullets, diverge, cell, tone, median,
  tip, bindTip, tipHtml, color, lineOf, ink, rank, fmt, esc, niceTicks, roving };
})();
