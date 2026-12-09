/* Проверка цветовой системы: контраст WCAG 2.2, различимость серий (CIEDE2000, симуляция Machado 2009, степень 100%),
   утверждённые HEX-коды палитры. Работает в браузере на живой странице с библиотекой: токены читаются через
   getComputedStyle, компоненты меряются настоящие, полупрозрачные цвета смешиваются с фактическим фоном.

   В браузере: window.HRPaletteCheck.run() → { theme, tokens, contrast, components, distinct, summary }.
   Автотест: node scripts/check_palette.cjs (открывает демо в обеих темах и на двух ширинах, пишет отчёт).
   Пороги не снижаются, а результаты не подгоняются: не прошло — значит, в отчёте «не прошло» с числом. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.HRPaletteCheck = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---- Утверждённая палитра: заливка, линия, текст. Меняется только по согласованию ---- */
  const SERIES = ['1', '2', '3', '4', '5', '6', '7'];
  const EXTRA = ['other', 'muted', '6-deep'];
  const NAMES = { 1: 'Фиолетовый', 2: 'Зелёный', 3: 'Розовый', 4: 'Жёлтый', 5: 'Синий', 6: 'Оранжевый', 7: 'Тёмно-фиолетовый',
    other: 'Прочее', muted: 'Нейтральная серия сравнения', '6-deep': 'Вторая метрика увольнений' };
  const APPROVED = {
    light: {
      series: { 1: ['#8515F7', '#8515F7', '#333333'], 2: ['#92F350', '#45A700', '#333333'], 3: ['#FF91E3', '#F14CC5', '#333333'],
        4: ['#FFD029', '#FFB800', '#333333'], 5: ['#4781FF', '#2170FA', '#333333'], 6: ['#D54600', '#FF5703', '#333333'],
        7: ['#410D78', '#410D78', '#333333'], other: ['#A3A3AE', '#86868E', '#333333'], muted: ['#7E7E8A', '#6B6B73', '#64646F'],
        '6-deep': ['#BE1D04', '#9A2310', '#BE1D04'] },
      semantic: { good: '#16A34A', bad: '#EF4444', warn: '#FFB800', info: '#2563EB', neutral: '#64646F' },
      text: ['#333333', '#666666', '#666666'], accent: '#8515F7', onAccent: '#FFFFFF',
    },
    dark: {
      series: { 1: ['#9755FF', '#9755FF', '#FFFFFF'], 2: ['#92F350', '#92F350', '#92F350'], 3: ['#FF91E3', '#FF5DD7', '#FFFFFF'],
        4: ['#FFCD1C', '#FFCD1C', '#FFCD1C'], 5: ['#2170FA', '#55B2FF', '#FFFFFF'], 6: ['#FF5703', '#FF7343', '#FFFFFF'],
        7: ['#D7B5FF', '#D7B5FF', '#D7B5FF'], other: ['#7C7C86', '#7C7C86', '#FFFFFF'], muted: ['#A0A0AA', '#A0A0AA', '#FFFFFF'],
        '6-deep': ['#D65021', '#D65021', '#FFFFFF'] },
      semantic: { good: '#92F350', bad: '#FF786D', warn: '#FFCD1C', info: '#82B5FF', neutral: '#B3B3BD' },
      text: ['#FFFFFF', '#E6E6E6', '#B7B7B7'], accent: '#92F350', onAccent: '#222222',
    },
  };
  const SEMANTIC = ['good', 'bad', 'warn', 'info', 'neutral'];
  const SEMANTIC_NAMES = { good: 'Positive', bad: 'Negative', warn: 'Warning', info: 'Information', neutral: 'Neutral' };
  const T = { text: 4.5, large: 3, graphic: 3, de: 20, cvd: 10 };

  /* ---- Цвет: разбор, смешивание, контраст ---- */
  function parse(s) {
    if (!s) return null; s = String(s).trim();
    if (s === 'transparent') return [0, 0, 0, 0];
    let m = /^#([0-9a-f]{3,8})$/i.exec(s);
    if (m) { let h = m[1]; if (h.length <= 4) h = [...h].map(c => c + c).join(''); const n = i => parseInt(h.slice(i, i + 2), 16);
      return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]; }
    m = /^rgba?\(([^)]+)\)$/i.exec(s);
    if (m) { const p = m[1].replace(/[,/]/g, ' ').split(/\s+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p[3] ?? 1]; }
    m = /^color\(srgb\s+([^)]+)\)$/i.exec(s);
    if (m) { const p = m[1].replace('/', ' ').split(/\s+/).filter(Boolean).map(parseFloat); return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1]; }
    return null;
  }
  const over = (fg, bg) => { const a = fg[3] ?? 1, b = bg[3] ?? 1, o = a + b * (1 - a); if (!o) return [0, 0, 0, 0];
    return [0, 1, 2].map(i => (fg[i] * a + bg[i] * b * (1 - a)) / o).concat(o); };
  const opaque = (c, bg = [255, 255, 255, 1]) => (c[3] ?? 1) >= 1 ? c : over(c, over(bg, [255, 255, 255, 1]));
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const gam = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  /* ---- CIEDE2000 и симуляция нарушений цветовосприятия (Machado, Oliveira, Fernandes 2009, степень 1.0) ---- */
  function lab(c) {
    const [r, g, b] = c.slice(0, 3).map(lin);
    const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047, Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b,
      Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
    const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
    return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
  }
  function de2000(c1, c2) {
    const [L1, a1, b1] = lab(c1), [L2, a2, b2] = lab(c2), rad = Math.PI / 180;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
    const A1 = (1 + G) * a1, A2 = (1 + G) * a2, Cp1 = Math.hypot(A1, b1), Cp2 = Math.hypot(A2, b2);
    const h = (b, a) => { if (!a && !b) return 0; const x = Math.atan2(b, a) / rad; return x < 0 ? x + 360 : x; };
    const h1 = h(b1, A1), h2 = h(b2, A2), dL = L2 - L1, dC = Cp2 - Cp1;
    let dh = 0; if (Cp1 * Cp2) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
    const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin(dh / 2 * rad), Lm = (L1 + L2) / 2, Cpm = (Cp1 + Cp2) / 2;
    let hm = h1 + h2; if (Cp1 * Cp2) { if (Math.abs(h1 - h2) <= 180) hm /= 2; else hm = (h1 + h2 < 360) ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2; }
    const Tt = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.20 * Math.cos((4 * hm - 63) * rad);
    const SL = 1 + 0.015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * Cpm, SH = 1 + 0.015 * Cpm * Tt;
    const RT = -2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
    return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
  }
  const MACHADO = {
    protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
    tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
  };
  const VISION = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'];
  const VISION_NAMES = { normal: 'Обычное зрение', protanopia: 'Протанопия', deuteranopia: 'Дейтеранопия', tritanopia: 'Тританопия' };
  function simulate(c, kind) {
    if (kind === 'normal') return c.slice(0, 3).concat(1);
    const M = MACHADO[kind], v = c.slice(0, 3).map(lin);
    return M.map(r => gam(Math.max(0, Math.min(1, r[0] * v[0] + r[1] * v[1] + r[2] * v[2])))).concat(1);
  }
  const need = kind => kind === 'normal' ? T.de : T.cvd;

  /* ---- Чтение токенов на живой странице ---- */
  const MISSING = 'rgb(1, 2, 3)';
  function resolver(ctx) {
    const p = ctx.ownerDocument.createElement('i');
    p.setAttribute('aria-hidden', 'true'); p.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    ctx.appendChild(p);
    const get = name => { p.style.color = `var(${name}, ${MISSING})`; const v = getComputedStyle(p).color; return v === MISSING ? null : parse(v); };
    get.done = () => p.remove();
    return get;
  }

  /* фон под элементом: фоны предков снизу вверх, полупрозрачные смешиваются; градиент из одного цвета тоже учитывается */
  function backdrop(el) {
    const chain = []; for (let n = el; n && n.nodeType === 1; n = n.parentElement) chain.push(n);
    let bg = [255, 255, 255, 1];
    for (const n of chain.reverse()) {
      const s = getComputedStyle(n), c = parse(s.backgroundColor);
      const g = /linear-gradient\((rgba?\([^)]+\)|color\([^)]+\)),\s*(rgba?\([^)]+\)|color\([^)]+\))\)/.exec(s.backgroundImage);
      if (c && c[3] > 0) bg = over(c, bg);
      if (g) bg = over(parse(g[1]), bg);
    }
    return bg;
  }
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const label = el => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);

  /* ---- Результат одной проверки ---- */
  function verdict(value, threshold, optional) { return value >= threshold - 1e-9 ? 'pass' : optional ? 'warn' : 'fail'; }
  function cr(group, item, fg, bg, threshold, opt = {}) {
    if (!fg || !bg) return { group, item, status: 'fail', value: null, need: threshold, note: 'токен не найден' };
    const b = opaque(bg), f = opaque(fg, b), v = contrast(f, b);
    return { group, item, fg: hex(f), bg: hex(b), value: +v.toFixed(2), need: threshold, kind: 'contrast', status: verdict(v, threshold, opt.optional), note: opt.note || '' };
  }

  /* ---- Токены текущей темы ---- */
  function tokens(doc = document) {
    const theme = doc.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', A = APPROVED[theme];
    const get = resolver(doc.body), out = { theme, approved: [], contrast: [], palette: {} };
    const pin = (item, token, want) => { const c = get(token); out.approved.push({ group: 'Утверждённые HEX', item: `${item} (${token})`,
      value: c ? hex(c) : 'нет токена', need: want, status: c && hex(c) === want ? 'pass' : 'fail', kind: 'hex' }); return c; };
    for (const k of [...SERIES, ...EXTRA]) {
      const [f, l, t] = A.series[k];
      out.palette[k] = { fill: pin(NAMES[k] + ', заливка', `--hr-color-${k}`, f), line: pin(NAMES[k] + ', линия', `--hr-color-${k}-line`, l),
        ink: pin(NAMES[k] + ', текст', `--hr-color-${k}-ink`, t), on: get(`--hr-color-${k}-on`) };
    }
    SEMANTIC.forEach(k => { out.palette[k] = { fill: pin(SEMANTIC_NAMES[k], `--hr-${k}`, A.semantic[k]), ink: get(`--hr-${k}-ink`), on: get(`--hr-${k}-on`), bg: get(`--hr-${k}-bg`) }; });
    ['--hr-text', '--hr-text-2', '--hr-text-3'].forEach((t, i) => pin(['Основной текст', 'Вторичный текст', 'Приглушённый текст'][i], t, A.text[i]));
    pin('Акцент', '--hr-accent', A.accent); pin('Текст на кнопке', '--hr-on-accent', A.onAccent);
    const accentSlot = theme === 'light' ? '1' : '2';
    out.approved.push({ group: 'Утверждённые HEX', item: `Акцент = серия ${accentSlot}`, kind: 'hex', value: hex(get('--hr-accent') || [0, 0, 0]), need: A.series[accentSlot][0],
      status: hex(get('--hr-accent') || [0, 0, 0]) === A.series[accentSlot][0] ? 'pass' : 'fail' });

    const canvas = get('--hr-canvas'), S = { 'холст': canvas, 'панель': get('--hr-surface'), 'вложенный блок': over(get('--hr-surface-2'), get('--hr-surface')),
      'ячейка, дорожка': over(get('--hr-surface-3'), get('--hr-surface')), 'стекло вкладок': over(get('--hr-glass'), canvas) };
    const C = out.contrast, P = out.palette;
    for (const [n, bg] of Object.entries(S)) {
      C.push(cr('Текст на поверхностях', `Основной текст — ${n}`, get('--hr-text'), bg, T.text));
      C.push(cr('Текст на поверхностях', `Вторичный текст — ${n}`, get('--hr-text-2'), bg, T.text));
      C.push(cr('Текст на поверхностях', `Приглушённый текст — ${n}`, get('--hr-text-3'), bg, T.text));
    }
    const main = { 'панель': S['панель'], 'вложенный блок': S['вложенный блок'] };
    for (const k of [...SERIES, ...EXTRA]) for (const [n, bg] of Object.entries(main)) {
      C.push(cr('Текст серий', `${NAMES[k]}: текст — ${n}`, P[k].ink, bg, T.text));
      C.push(cr('Линии серий', `${NAMES[k]}: линия — ${n}`, P[k].line, bg, T.graphic, { note: 'линия — сами данные: нужна 3:1 или прямые подписи и маркеры' }));
      C.push(cr('Заливки серий', `${NAMES[k]}: заливка — ${n}`, P[k].fill, bg, T.graphic, { optional: true, note: 'заливка с подписью или легендой рядом; без них нужна 3:1' }));
    }
    for (const k of [...SERIES, ...EXTRA]) C.push(cr('Текст на заливке', `${NAMES[k]}: --hr-color-${k}-on`, P[k].on, P[k].fill, T.text));
    const acc = get('--hr-accent');
    for (const [n, bg] of Object.entries(S)) {
      C.push(cr('Акцент', `Ссылка, выбранное (--hr-accent-ink) — ${n}`, get('--hr-accent-ink'), bg, T.text));
      C.push(cr('Акцент', `Контрол и фокус (--hr-accent) — ${n}`, acc, bg, T.graphic));
    }
    C.push(cr('Акцент', 'Текст основной кнопки (--hr-on-accent)', get('--hr-on-accent'), acc, T.text));
    C.push(cr('Акцент', 'Текст на подложке акцента (--hr-accent-soft)', get('--hr-accent-ink'), over(get('--hr-accent-soft'), S['панель']), T.text));
    for (const k of SEMANTIC) for (const [n, bg] of Object.entries(main)) {
      C.push(cr('Смысловые цвета', `${SEMANTIC_NAMES[k]}: маркер — ${n}`, P[k].fill, bg, T.graphic, { note: 'маркер, полоса, точка; рядом слово или знак' }));
      C.push(cr('Смысловые цвета', `${SEMANTIC_NAMES[k]}: текст (--hr-${k}-ink) — ${n}`, P[k].ink, bg, T.text));
      C.push(cr('Смысловые цвета', `${SEMANTIC_NAMES[k]}: текст на подложке (--hr-${k}-bg) — ${n}`, get('--hr-text'), over(P[k].bg, bg), T.text));
    }
    for (const k of SEMANTIC) C.push(cr('Смысловые цвета', `${SEMANTIC_NAMES[k]}: текст на заливке (--hr-${k}-on)`, P[k].on, P[k].fill, T.text));
    for (let i = 0; i <= 5; i++) C.push(cr('Тепловая шкала', `Текст в ячейке --hr-heat-${i} (--hr-heat-${i}-on)`, get(`--hr-heat-${i}-on`), get(`--hr-heat-${i}`), T.text));

    /* баннер: те же токены тёмной темы в любой теме */
    const hero = doc.querySelector('.hr-hero[data-banner]');
    if (hero) {
      const g = resolver(hero), D = APPROVED.dark, bb = g('--hr-banner-bg');
      for (const k of [...SERIES, ...EXTRA]) out.approved.push({ group: 'Баннер = тёмная тема', item: `${NAMES[k]} на баннере`, kind: 'hex',
        value: hex(g(`--hr-color-${k}`) || [0, 0, 0]), need: D.series[k][0], status: hex(g(`--hr-color-${k}`) || [0, 0, 0]) === D.series[k][0] ? 'pass' : 'fail' });
      out.approved.push({ group: 'Баннер = тёмная тема', item: 'Акцент на баннере', kind: 'hex', value: hex(g('--hr-accent') || [0, 0, 0]), need: D.accent,
        status: hex(g('--hr-accent') || [0, 0, 0]) === D.accent ? 'pass' : 'fail' });
      const hs = { 'баннер': bb, 'контрол на баннере': over(g('--hr-surface'), bb) };
      for (const [n, bg] of Object.entries(hs)) {
        C.push(cr('Баннер', `Основной текст — ${n}`, g('--hr-text'), bg, T.text));
        C.push(cr('Баннер', `Вторичный текст — ${n}`, g('--hr-text-2'), bg, T.text));
        C.push(cr('Баннер', `Приглушённый текст — ${n}`, g('--hr-text-3'), bg, T.text));
        C.push(cr('Баннер', `Акцент, текст — ${n}`, g('--hr-accent-ink'), bg, T.text));
        C.push(cr('Баннер', `Акцент, контрол — ${n}`, g('--hr-accent'), bg, T.graphic));
      }
      SEMANTIC.forEach(k => C.push(cr('Баннер', `${SEMANTIC_NAMES[k]}: текст на заливке`, g(`--hr-${k}-on`), g(`--hr-${k}`), T.text)));
      g.done();
    }
    get.done();
    return out;
  }

  /* ---- Различимость: все пары основных серий и пары с нейтральными и второй метрикой ---- */
  function distinct(palette) {
    const rows = [], pairs = [];
    for (let i = 0; i < SERIES.length; i++) for (let j = i + 1; j < SERIES.length; j++) pairs.push([SERIES[i], SERIES[j], 'main']);
    for (const e of EXTRA) for (const s of SERIES) pairs.push([s, e, 'extra']);
    pairs.push(['other', 'muted', 'extra'], ['other', '6-deep', 'extra'], ['muted', '6-deep', 'extra']);
    for (const kind of ['fill', 'line']) for (const [a, b, set] of pairs) {
      const ca = palette[a]?.[kind], cb = palette[b]?.[kind]; if (!ca || !cb) continue;
      const v = {}; VISION.forEach(x => { v[x] = +de2000(simulate(ca, x), simulate(cb, x)).toFixed(1); });
      rows.push({ kind, a, b, set, values: v, status: VISION.every(x => v[x] >= need(x)) ? 'pass' : 'fail',
        failed: VISION.filter(x => v[x] < need(x)) });
    }
    return rows;
  }

  /* ---- Настоящие компоненты на странице ---- */
  const COMPONENTS = [
    ['Кнопки', 'Основная кнопка', '.hr-button[data-variant="primary"]', 'text'],
    ['Кнопки', 'Вторичная кнопка', '.hr-button:not([data-variant])', 'text'],
    ['Кнопки', 'Кнопка поиска', '.hr-search button', 'fill'],
    ['Вкладки и сегменты', 'Активная вкладка', '.hr-tabs .hr-tab[aria-selected="true"]', 'text'],
    ['Вкладки и сегменты', 'Неактивная вкладка', '.hr-tabs .hr-tab[aria-selected="false"]', 'text'],
    ['Вкладки и сегменты', 'Выбранный сегмент', '.hr-row[role="group"] > [aria-pressed="true"]', 'text'],
    ['Вкладки и сегменты', 'Невыбранный сегмент', '.hr-row[role="group"] > [aria-pressed="false"]', 'text'],
    ['Фильтры', 'Выбранный фильтр', '.hr-dropdown.is-set .hr-dropdown-value', 'text'],
    ['Фильтры', 'Чип фильтра', '.hr-chip', 'text'],
    ['Фильтры', 'Подпись среза', '.hr-scope', 'text'],
    ['Фильтры', 'Полоса периода: стрелка', '.hr-period-bar .hr-period-step', 'icon'],
    ['Фильтры', 'Выбранная ячейка календаря', '.hr-period-cell[aria-pressed="true"]', 'text'],
    ['Контролы', 'Чекбокс отмечен', 'input[type="checkbox"]:not([role="switch"]):checked', 'fill'],
    ['Контролы', 'Переключатель включён', 'input[type="checkbox"][role="switch"]:checked', 'fill'],
    ['Контролы', 'Поле ввода: текст', '.hr-input', 'field'],
    ['Ссылки', 'Ссылка на объект', '.hr-link', 'text'],
    ['Ссылки', 'Как считать', '.hr-help-link', 'text'],
    ['Бейджи', 'Бейдж обычный', '.hr-badge:not([data-tone])', 'text'],
    ['Бейджи', 'Бейдж good', '.hr-badge[data-tone="good"]', 'text'],
    ['Бейджи', 'Бейдж bad', '.hr-badge[data-tone="bad"]', 'text'],
    ['Бейджи', 'Бейдж warn', '.hr-badge[data-tone="warn"]', 'text'],
    ['Бейджи', 'Бейдж info', '.hr-badge[data-tone="info"]', 'text'],
    ['Бейджи', 'Бейдж accent', '.hr-badge[data-tone="accent"]', 'text'],
    ['Бейджи', 'Изменение лучше', '.hr-delta-chip[data-tone="good"]', 'text'],
    ['Бейджи', 'Изменение хуже', '.hr-delta-chip[data-tone="bad"]', 'text'],
    ['KPI и карточки', 'Число KPI', '.hr-kpi:not([data-tone]) .hr-kpi-value', 'text'],
    ['KPI и карточки', 'Число KPI с оценкой', '.hr-kpi[data-tone] .hr-kpi-value', 'text'],
    ['KPI и карточки', 'Подпись KPI', '.hr-kpi-label', 'text'],
    ['KPI и карточки', 'Значение текстовой карточки', '.hr-text-card-value', 'text'],
    ['Графики', 'Подписи осей', '.hr-chart .axis text', 'svgtext'],
    ['Графики', 'Подписи значений', '.hr-chart .lbl', 'svgtext'],
    ['Графики', 'Линии серий', '.hr-chart .series-line', 'stroke'],
    ['Графики', 'Линия спарклайна', '.hr-spark .line', 'stroke'],
    ['Графики', 'Легенда', '.hr-series', 'text'],
    ['Графики', 'Текст на долях', '.hr-stack100 > *', 'text'],
    ['Графики', 'Текст на плитках', '.hr-treemap > *', 'text'],
    ['Графики', 'Текст тепловой карты', '.hr-heat-cell', 'text'],
    ['Таблицы', 'Число с переходом', '.hr-table [data-metric-surface]', 'text'],
    ['Таблицы', 'Заголовок таблицы', '.hr-table thead th', 'text'],
    ['Баннер', 'Заголовок', '.hr-hero[data-banner] h1', 'text'],
    ['Баннер', 'Надзаголовок', '.hr-hero[data-banner] .hr-eyebrow', 'text'],
    ['Баннер', 'Описание', '.hr-hero[data-banner] .hr-muted', 'text'],
    ['Прочее', 'Пустое состояние', '.hr-empty p', 'text'],
    ['Прочее', 'Подсказка', '.hr-tooltip', 'text'],
  ];
  function measure(el, how) {
    const s = getComputedStyle(el), bg = backdrop(el.parentElement || el);
    if (how === 'fill') return { fg: parse(s.backgroundColor), bg, need: T.graphic };
    if (how === 'stroke') { const host = el.closest('.hr-panel, .hr-sub, .hr-kpi') || el.parentElement; return { fg: parse(s.stroke), bg: backdrop(host), need: T.graphic }; }
    if (how === 'svgtext') { const host = el.closest('.hr-panel, .hr-sub, .hr-kpi') || el.parentElement; return { fg: parse(s.fill), bg: backdrop(host), need: T.text }; }
    if (how === 'icon') return { fg: parse(s.color), bg: backdrop(el), need: T.graphic };
    if (how === 'field') return { fg: parse(s.color), bg: backdrop(el), need: T.text };
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    return { fg: parse(s.color), bg: backdrop(el), need: big ? T.large : T.text, big };
  }
  function components(doc = document, opts = {}) {
    const out = [];
    for (const [group, item, sel, how] of COMPONENTS) {
      const all = [...doc.querySelectorAll(sel)].filter(el => opts.hidden || visible(el));
      if (!all.length) { out.push({ group, item, status: 'skip', value: null, note: 'нет на открытой вкладке' }); continue; }
      const seen = new Map();
      for (const el of all.slice(0, 80)) {
        if (how === 'text' && !el.textContent.trim()) continue;
        if (how === 'icon' && el.disabled) continue;
        const m = measure(el, how); if (!m.fg) continue;
        const r = cr(group, item, m.fg, m.bg, m.need);
        const key = r.fg + r.bg; if (!seen.has(key) || seen.get(key).value > r.value) seen.set(key, { ...r, sample: label(el), big: m.big });
      }
      const list = [...seen.values()].sort((a, b) => a.value - b.value);
      if (!list.length) { out.push({ group, item, status: 'skip', value: null, note: 'нет элементов с текстом' }); continue; }
      const worst = list[0];
      out.push({ ...worst, variants: list.length, note: (worst.big ? 'крупный текст, ' : '') + (list.length > 1 ? `вариантов цвета: ${list.length}, показан худший` : '') });
    }
    return out;
  }

  function summarize(groups) {
    const all = groups.flat().filter(r => r.status !== 'skip');
    return { total: all.length, pass: all.filter(r => r.status === 'pass').length, fail: all.filter(r => r.status === 'fail').length,
      warn: all.filter(r => r.status === 'warn').length };
  }
  function run(doc = (typeof document !== 'undefined' ? document : null), opts = {}) {
    const t = tokens(doc), d = distinct(t.palette), c = components(doc, opts);
    return { theme: t.theme, approved: t.approved, contrast: t.contrast, components: c, distinct: d, palette: t.palette,
      summary: summarize([t.approved, t.contrast, c, d]) };
  }

  return { run, tokens, distinct, components, backdrop, parse, hex, over, contrast, de2000, simulate, lab,
    APPROVED, SERIES, EXTRA, NAMES, SEMANTIC, SEMANTIC_NAMES, VISION, VISION_NAMES, T, need };
});
