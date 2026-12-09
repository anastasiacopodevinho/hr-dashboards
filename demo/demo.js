/* Демо библиотеки: собирает страницу из HRChart и HRUI на случайных данных (demo_data.js).
   Здесь нет ни одного графика — только вызовы библиотеки. */
(() => {
const { line, bars, hbars, donut, rings, gauge, scatter, dumbbell, treemap, waterfall, heatmap, spark, funnel, pyramid, share, range, timeline, bullets, diverge, cell, fmt, esc, tipHtml, bindTip, color } = HRChart;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const nf = fmt.number, pct = v => nf(v, 1) + '%';
let seed = 1, D, barsN = 2, sortKey = 'a', sortDir = -1;
const charts = {};
/* Первый вызов создаёт график, следующие обновляют его новыми данными */
const mk = (id, fn, opts) => charts[id] && charts[id].update ? charts[id].update(opts) : (charts[id] = fn(id, opts));
const toast = t => HRUI.toast(t);

function render() {
  D = demoData(seed);
  $('#seed-chip').textContent = 'зерно ' + seed;
  const M = D.months, Q = D.quarters;

  /* --- Графики --- */
  mk('#c-line', line, { labels: M, series: D.lines, partialFrom: 11, legend: true, readout: '#c-line-readout', aria: 'Три серии по месяцам', onSelect: i => toast(i == null ? 'Выбор снят' : 'Выбран период: ' + M[i]) });
  mk('#c-area', line, { labels: M, series: [{ name: 'Серия A', values: D.area, area: true }], height: 's', aria: 'Одна серия с пропуском' });
  mk('#c-line-neg', line, { labels: M, series: [{ name: 'Факт', values: D.fact, area: true }, { name: 'Прогноз', values: D.plan0, dashed: true, color: 'muted' }], height: 's', legend: true, format: fmt.signed, aria: 'Факт и прогноз' });
  mk('#c-bars', bars, { labels: Q, series: D.barsSeries.slice(0, barsN), valueLabels: barsN < 3, partialFrom: 7, selected: 5, legend: true, onSelect: i => toast(i == null ? 'Выбор снят' : 'Выбран период: ' + Q[i]) });
  mk('#c-stack', bars, { labels: Q, series: D.stack, stacked: true, totals: true, legend: true, onSelectSeries: (i, k, x) => toast(`${Q[i]}, ${x.name}: ${nf(x.values[i])}`) });
  mk('#c-sign', bars, { labels: Q, series: [{ name: 'Изменение', values: D.net, signColors: true }], signed: true, valueLabels: true, height: 's' });
  const ci = D.lines[0].values;
  mk('#c-ci-line', line, { labels: M, series: [{ name: 'Оценка', values: ci, low: ci.map((v, i) => Math.round(v - 6 - i * 1.6)), high: ci.map((v, i) => Math.round(v + 6 + i * 1.6)) }], height: 's', legend: true, aria: 'Линия с доверительным интервалом' });
  mk('#c-ci-bars', bars, { labels: Q, series: [{ name: 'Оценка', values: D.barsSeries[0].values, low: D.barsSeries[0].values.map(v => Math.round(v * .82)), high: D.barsSeries[0].values.map(v => Math.round(v * 1.15)) }], height: 's', valueLabels: true });
  mk('#c-combo', bars, { labels: Q, series: [{ name: 'Факт', values: D.barsSeries[0].values }], line: { name: 'План', values: D.plan, dashed: true }, legend: true });
  mk('#c-norm', bars, { labels: Q, series: D.barsSeries, stacked: true, normalize: true, legend: true });
  mk('#c-scatter', scatter, { points: D.scatter, xLabel: 'Показатель 1', yLabel: 'Показатель 2', sizeLabel: 'Объём', refX: 50, refY: 25, legend: true });
  mk('#c-hbars-static', hbars, { rows: D.hbars.slice(0, 5), name: 'Значение' });
  mk('#c-hbars', hbars, { rows: D.hbars.slice(0, 5), color: 2, name: 'Значение', onSelect: r => toast('Открыта строка: ' + r.label) });
  mk('#c-spark-1', spark, { values: D.sparks[0], type: 'line' });
  mk('#c-spark-2', spark, { values: D.sparks[1], type: 'area', color: 2 });
  mk('#c-spark-4', spark, { values: D.sparks[3], type: 'area', color: 'metric:net' });

  /* --- Доли и структура --- */
  mk('#c-rings', rings, { items: D.rings });
  mk('#c-gauge-1', gauge, { ...D.gauges[0], label: 'Показатель 1' });
  mk('#c-gauge-2', gauge, { ...D.gauges[1], label: 'Показатель 2', color: 2 });
  mk('#c-treemap', treemap, { items: D.treemap });
  mk('#c-dumbbell', dumbbell, { rows: D.dumbbell, fromName: 'Период 1', toName: 'Период 2' });
  mk('#c-donut', donut, { items: D.donut, center: 'всего', toggle: true, columns: 1 });
  mk('#c-share', share, { parts: D.share, onSelect: x => toast('Открыта часть: ' + x.name) });
  range('#c-range', { min: 0, max: 23, from: 6, to: 18, format: v => `${M[v % 12]} Y${1 + Math.floor(v / 12)}` });
  mk('#c-waterfall', waterfall, D.waterfall);
  mk('#c-funnel', funnel, { stages: D.stages });
  { const v = k => 4 + ((seed * 37 + k * 53) % 41), from = [{ key: 'in', name: 'Входящие' }, { key: 'out', name: 'Исходящие' }, { key: 'inner', name: 'Внутри' }],
      to = [{ key: 'a', name: 'Вид A', color: 1 }, { key: 'b', name: 'Вид B', color: 2 }, { key: 'c', name: 'Другое', color: 'other' }];
    mk('#c-flow', HRChart.flow, { from, to, links: from.flatMap((f, i) => to.map((t, j) => ({ from: f.key, to: t.key, value: (i + j) % 4 === 3 ? 0 : v(i * 3 + j) }))),
      onSelect: x => toast(x.type === 'link' ? `Лента: ${x.from} → ${x.to}, ${x.value}` : `Узел: ${x.key}, ${x.value}`) }); }
  $('#sk-kpis').innerHTML = HRUI.skeleton('kpis', { count: 4 }); $('#sk-chart').innerHTML = HRUI.skeleton('chart'); $('#sk-table').innerHTML = HRUI.skeleton('table', { rows: 5 });
  mk('#c-flow-through', HRChart.flow, { center: { name: 'Подразделение X' }, from: ['A', 'B', 'C'].map((k, i) => ({ key: k, name: 'Отдел ' + k, value: 3 + ((seed * 7 + i * 5) % 12) })),
    to: ['D', 'E'].map((k, i) => ({ key: k, name: 'Отдел ' + k, value: 2 + ((seed * 3 + i * 11) % 9) })), onSelect: x => toast(x.type === 'in' || x.type === 'out' ? `Круг «${x.type === 'in' ? 'пришли' : 'ушли'}»: ${x.value}` : `${x.type === 'from' ? 'Пришли из' : 'Ушли в'} ${x.key}: ${x.value}`) });
  mk('#c-pyramid', pyramid, { rows: D.pyramid, leftName: 'Группа A', rightName: 'Группа B', onSelect: (r, side) => toast(`${r.label}, ${side === 'left' ? 'группа A' : 'группа B'}`) });
  mk('#c-pyramid-compare', pyramid, { rows: D.pyramidCompare, leftName: 'Группа A', rightName: 'Группа B', name: 'Выборка', refName: 'Все', onSelect: (r, side) => HRUI.toast(`${r.label}, ${side === 'left' ? 'группа A' : 'группа B'}`) });
  timeline('#c-timeline', { items: D.timeline });

  /* --- Таблицы --- */
  $('#t-plain').innerHTML = `<table class="hr-table hr-table-plain"><thead><tr><th scope="col">Группа</th><th scope="col">Показатель 1</th><th scope="col">Показатель 2</th><th scope="col">Показатель 3</th><th scope="col">Доля, %</th></tr></thead><tbody>` +
    D.table.map((t, i) => `<tr${i === 2 ? ' aria-current="true"' : ''}><th scope="row">${esc(t.name)}</th><td>${nf(t.a)}</td><td>${t.b}</td><td>${t.c}</td><td>${nf(t.d, 1)}</td></tr>`).join('') + '</tbody></table>';
  dataTable();
  mk('#t-heat', heatmap, { rows: D.groups, cols: Q, values: D.heat, selectedCol: 5, partialCols: [Q.length - 1], canSelect: (r, c, v) => v > 0, rowTitle: 'Группа', format: pct, onSelect: (r, c, v) => toast(`${D.groups[r]}, ${Q[c]}: ${pct(v)}`) });
  mk('#t-bullets', bullets, { rows: D.bullets, rowTitle: 'Группа', title: 'Доля', better: 'up' });
  mk('#t-diverge', diverge, { rows: D.diverge, rowTitle: 'Группа', title: 'Значение', better: 'down', unit: '%' });
  $('#t-trend').innerHTML = `<table class="hr-table hr-table-trend"><thead><tr><th scope="col">Группа</th><th scope="col" style="text-align:left">${Q[0]} — ${Q.at(-1)}</th><th scope="col">Сейчас</th><th scope="col">Изменение</th></tr></thead><tbody>` +
    D.trend.map(t => { const d = t.values.at(-1) - t.values.at(-2); return `<tr><th scope="row">${esc(t.label)}</th><td class="hr-spark-cell">${cell.trend(t.values)}</td><td>${nf(t.values.at(-1))}</td><td>${cell.delta({ value: d, tone: HRChart.tone(d, 'up') })}</td></tr>`; }).join('') + '</tbody></table>';
  $$('#t-trend .hr-spark-cell').forEach((c, k) => bindTip(c, () => tipHtml(esc(D.trend[k].label), D.trend[k].values.map((v, i) => [color(1), Q[i], nf(v)]))));
  const parts = HRChart.rank(D.shareRows[0].parts.map((p, i) => ({ ...p, value: 3 - i })));
  $('#t-share-legend').innerHTML = parts.map(p => `<span class="hr-series" style="--c:${p.color}"><i></i>${esc(p.name)}</span>`).join('');
  $('#t-share').innerHTML = `<table class="hr-table hr-table-share"><thead><tr><th scope="col">Группа</th><th scope="col" style="text-align:left">Структура</th><th scope="col">Всего</th></tr></thead><tbody>` +
    D.shareRows.map(s => `<tr><th scope="row">${esc(s.label)}</th><td class="hr-share-cell">${cell.share(s.parts.map(p => ({ ...p, color: parts.find(x => x.name === p.name).color })))}</td><td>${s.parts.reduce((a, p) => a + p.value, 0)}</td></tr>`).join('') + '</tbody></table>';

  kpiPage();
  filtersPage();

  /* --- Компоненты --- */
  mk('#c-empty', bars, { labels: [], series: [], height: 's', emptyTitle: 'Нет данных за период', emptyText: 'Выберите другой период или снимите фильтры.' });
  mk('#c-m-none', bars, { labels: Q.slice(4), series: [{ name: 'Серия A', values: D.barsSeries[0].values.slice(4) }], height: 's', valueLabels: true });
  mk('#c-m-hire', bars, { labels: Q.slice(4), series: [{ name: 'Серия A', values: D.barsSeries[0].values.slice(4), color: 'metric:hire' }], height: 's', valueLabels: true });
  /* --- Цвета и состояния: все серии в настоящих графиках --- */
  const L7 = Array.from({ length: 7 }, (_, i) => ({ name: 'Серия ' + (i + 1), values: D.lines[i % 3].values.map((v, k) => Math.round(v * (0.55 + i * 0.12) + ((k * (i + 3)) % 9))) }));
  mk('#c-accent-one', line, { labels: M, series: [{ name: 'Серия A', values: D.lines[0].values, area: true }], height: 's', aria: 'Одна серия без цвета' });
  mk('#c-pal-line', line, { labels: M, series: [...L7, { name: 'Сравнение', values: D.lines[1].values.map(v => Math.round(v * 0.9)), dashed: true, color: 'muted' }], height: 'l', legend: true, aria: 'Семь серий и сравнение' });
  mk('#c-pal-bars', bars, { labels: Q.slice(4), series: L7.map(x => ({ name: x.name, values: x.values.slice(0, 4).map(v => Math.round(v / 4)) })), stacked: true, legend: true, height: 'l', aria: 'Семь серий накоплением' });
  mk('#c-pal-share', share, { parts: [...L7.map((x, i) => ({ name: x.name, value: 10 + ((i * 7 + seed) % 9), color: i + 1 })), { name: 'Другое', value: 6, color: 'other' }], rank: false });
  mk('#c-pal-deep', bars, { labels: Q.slice(4), series: [{ name: 'Увольнения, по желанию', values: D.barsSeries[1].values.slice(4), color: 'metric:voluntary' }, { name: 'По инициативе компании', values: D.barsSeries[2].values.slice(4).map(v => Math.round(v / 2)), color: 'metric:company' }], legend: true, height: 's', valueLabels: true });
  colorLab();
  HRUI.refresh();
}

/* Таблица с сортировкой, поиском и кликабельными числами */
function dataTable() {
  const q = ($('#t-search').value || '').toLowerCase();
  const rows = D.table.filter(t => t.name.toLowerCase().includes(q)).sort((x, y) => sortKey === 'name' ? x.name.localeCompare(y.name, 'ru', { numeric: true }) * sortDir : (x[sortKey] - y[sortKey]) * sortDir);
  const cols = [['name', 'Группа'], ['a', 'Показатель 1', 1], ['b', 'Показатель 2', 2], ['c', 'Показатель 3', 6], ['d', 'Доля']], maxD = Math.max(...D.table.map(t => t.d));
  const num = (v, s) => `<td><button type="button" data-series="${s}" data-metric-surface="neutral"${v ? '' : ' class="is-zero"'}>${nf(v)}</button></td>`;
  $('#t-data').innerHTML = `<table class="hr-table"><thead><tr>${cols.map(([k, n, s]) => `<th scope="col" ${s ? `data-series="${s}"` : ''} ${k === sortKey ? `aria-sort="${sortDir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-k="${k}">${s ? '<i class="hr-th-dot"></i>' : ''}${n}</button></th>`).join('')}</tr></thead><tbody>` +
    (rows.length ? rows.map(t => `<tr><th scope="row">${esc(t.name)}</th>${num(t.a, 1)}${num(t.b, 2)}${num(t.c, 6)}<td>${nf(t.d, 1)}%<span class="hr-mini"><i style="width:${t.d / maxD * 100}%"></i></span></td></tr>`).join('')
      : `<tr><td colspan="5" style="position:static;text-align:left"><div class="hr-empty" data-compact><b>Ничего не найдено</b><p>Проверьте написание или очистите поиск.</p></div></td></tr>`) + '</tbody></table>';
  $$('#t-data thead button').forEach(b => b.onclick = () => { const k = b.dataset.k; sortDir = k === sortKey ? -sortDir : (k === 'name' ? 1 : -1); sortKey = k; dataTable(); });
  $$('#t-data [data-metric-surface]').forEach(b => b.onclick = () => { const tr = b.closest('tr'); openList(`${tr.cells[0].textContent} · ${$$('#t-data thead th')[b.closest('td').cellIndex].textContent.trim()}`, 'значение ' + b.textContent); });
}

/* ---------- Страница KPI: все виды карточки ---------- */
function kpiPage() {
  const sparks = [];
  const delta = (d, label, verdict) => `<span>${d > 0 ? '↑' : d < 0 ? '↓' : '→'} ${fmt.signed(d)} <em>${label}</em>${verdict ? `<span class="hr-badge" data-tone="${d >= 0 ? 'good' : 'bad'}">${d >= 0 ? 'лучше' : 'хуже'}</span>` : ''}</span>`;
  const card = c => {
    const v = c.values || [], cur = c.value ?? v.at(-1), text = c.empty ? '—' : (c.format || nf)(cur);
    const head = `<span class="hr-kpi-label">${esc(c.title)}${c.badge ? `<span class="hr-badge" data-tone="${c.badge[0]}">${c.badge[1]}</span>` : ''}${c.help ? `<button class="hr-help-link" type="button" data-hr-open="#dlg" aria-label="Как считается: ${esc(c.title)}">Как считать</button>` : ''}</span>`;
    const value = `<strong class="hr-kpi-value">${text}</strong>`, sub = c.sub ? `<span class="hr-kpi-sub">${esc(c.sub)}</span>` : '';
    const deltas = c.deltas && !c.empty ? `<div class="hr-kpi-deltas">${delta(cur - v.at(-2), 'к пред.', c.verdict)}${c.deltas > 1 ? delta(cur - v.at(-5), 'г/г', c.verdict) : ''}</div>` : '';
    let body;
    if (c.size === 'compact') body = head + deltas + value;
    else if (c.ring != null) body = head + `<div class="hr-kpi-split"><div>${value}${sub}</div>${cell.ring(c.ring, { color: c.series, size: 68 })}</div>` + deltas;
    else if (c.compare != null) body = head + `<div class="hr-kpi-compare">${value}<small>из ${nf(c.compare)} по плану</small></div>${sub}` + deltas;
    else body = head + value + sub + deltas;
    if (c.progress) body += `<div class="hr-kpi-progress">${cell.progress(c.progress.value, { target: c.progress.target })}<span><span>${nf(c.progress.value)}% выполнено</span><span>цель ${nf(c.progress.target)}%</span></span></div>`;
    if (c.rows) body += `<div class="hr-kpi-rows">${c.rows.map(r => `<div class="hr-kpi-row"><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join('')}</div>`;
    if (c.spark && !c.empty) { body += `<div data-spark="${sparks.length}"></div>`; sparks.push({ values: c.sparkValues || v, type: c.spark, color: c.metric ? 'metric:' + c.metric : c.series, height: c.size === 'hero' ? 150 : 40, name: c.title, tipLabels: D.quarters.slice(-(c.sparkValues || v).length), lastNote: 'выбранный период', ...(c.size === 'hero' ? { labels: D.quarters.slice(-v.length), valueLabels: 'all' } : {}) }); }
    if (c.empty) body += `<span class="hr-kpi-sub">Нет данных за выбранный период</span>`;
    return `<article class="hr-kpi" ${c.metric ? `data-hr-metric="${c.metric}"` : `data-series="${c.series || 1}"`}${c.size ? ` data-size="${c.size}"` : ''}${c.tone ? ` data-tone="${c.tone}"` : ''}${c.empty ? ' data-empty' : ''}${c.inter ? ` data-hr-detail tabindex="0" role="button" aria-label="${esc(c.title)}: ${text}. Открыть детализацию"` : ''}>${body}</article>`;
  };
  const K = D.kpi, pcts = D.rings.map(r => Math.round(r.value));
  $('#k-basic').innerHTML = [
    card({ title: 'Только значение', values: K[0].values, series: 1 }),
    card({ title: 'С пояснением', values: K[1].values, series: 2, sub: 'единиц за период' }),
    card({ title: 'С изменением', values: K[2].values, series: 3, sub: 'единиц за период', deltas: 1 }),
    card({ title: 'С оценкой', values: K[3].values, series: 5, sub: 'единиц за период', deltas: 1, verdict: true }),
    card({ title: 'Цвет метрики', values: K[4].values, metric: 'net', sub: 'data-hr-metric="net"', deltas: 1 }),
  ].join('');
  $('#k-trend').innerHTML = [
    card({ title: 'Линия', values: K[0].values, series: 1, sub: '8 периодов', deltas: 2, spark: 'line' }),
    card({ title: 'Область', values: K[1].values, series: 2, sub: '8 периодов', deltas: 2, verdict: true, spark: 'area' }),
    card({ title: 'Столбцы со знаком', value: D.net.at(-1), values: D.net, series: 5, format: fmt.signed, sub: 'изменение за период', spark: 'bars' }),
    card({ title: 'Только тренд', values: K[3].values, series: 6, spark: 'area' }),
  ].join('');
  $('#k-goal').innerHTML = [
    card({ title: 'Прогресс к цели', values: K[0].values, series: 1, sub: 'единиц с начала года', progress: { value: pcts[0], target: D.gauges[0].target } }),
    card({ title: 'Доля кольцом', value: pcts[1], format: v => nf(v) + '%', series: 2, sub: `${nf(K[1].values.at(-1))} из ${nf(Math.round(K[1].values.at(-1) / Math.max(pcts[1], 1) * 100))}`, ring: pcts[1] }),
    card({ title: 'Факт и план', values: K[2].values, series: 5, compare: Math.round(K[2].values.at(-1) * 1.18), sub: 'единиц', progress: { value: 85, target: 100 } }),
    card({ title: 'Кольцо и динамика', value: pcts[3], format: v => nf(v) + '%', values: K[3].values, series: 3, sub: 'доля от итога', ring: pcts[3], spark: 'line', sparkValues: K[3].values }),
  ].join('');
  $('#k-rows').innerHTML = [
    card({ title: 'Итог и состав', values: K[0].values, series: 1, sub: 'всего', rows: D.cats.slice(0, 3).map((c, i) => [c, nf(Math.round(K[0].values.at(-1) * [.5, .3, .2][i]))]) }),
    card({ title: 'Состав и изменение', values: K[1].values, series: 2, sub: 'всего', deltas: 1, rows: [['Группа A', nf(Math.round(K[1].values.at(-1) * .62))], ['Группа B', nf(Math.round(K[1].values.at(-1) * .38))]] }),
    card({ title: 'Состав и тренд', values: K[2].values, series: 6, sub: 'всего', rows: [['Категория 1', '58%'], ['Категория 2', '42%']], spark: 'area' }),
  ].join('');
  { const parts = D.cats.slice(0, 4).map((name, i) => ({ name, value: 20 + ((i * 37 + K[0].values.at(-1)) % 60), color: i + 1 })), total = parts.reduce((s, x) => s + x.value, 0);
    const n = (v, s = 1) => `<button type="button" data-series="${s}" data-metric-surface="neutral">${nf(v)}</button>`, row = (name, a, b, s) => `<tr><th scope="row">${name}</th><td>${n(a, s)}</td><td>${n(b, s)}</td></tr>`;
    const hist = [K[1].values.at(-1) * 9, K[1].values.at(-1) * 3, 118, 95], period = [Math.round(hist[0] * .6), Math.round(hist[1] * .6), 105, 93];
    $('#k-compose').innerHTML = `<article class="hr-kpi" data-series="1" data-size="hero"><span class="hr-kpi-label">Состав целого</span><button type="button" class="hr-kpi-value" data-compose-all>${nf(total)}</button><span class="hr-kpi-sub">единиц за период</span><div data-compose-donut style="margin-top:16px"></div></article>` +
      `<article class="hr-kpi" data-series="3" data-size="wide"><span class="hr-kpi-label">Две величины</span><div class="hr-kpi-pair"><div><span class="hr-kpi-pair-label">Результат</span><strong class="hr-kpi-value">86</strong><span class="hr-kpi-sub">40% от итога</span><div class="hr-kpi-rows"><button type="button" class="hr-kpi-row"><span>Часть A</span><b>70</b></button><button type="button" class="hr-kpi-row"><span>Часть B</span><b>16</b></button></div></div>` +
      `<div><span class="hr-kpi-pair-label">Срок</span><strong class="hr-kpi-value">25,6</strong><span class="hr-kpi-sub">дней · норма 58,7</span><div class="hr-kpi-rows"><div class="hr-kpi-row"><span>Сверх нормы</span><b>6</b></div><div class="hr-kpi-row"><span>В среднем сверх нормы</span><b>20 дн.</b></div></div></div></div></article>` +
      `<article class="hr-kpi" data-series="2" data-size="wide"><span class="hr-kpi-label">Два охвата</span><table class="hr-kpi-table"><thead><tr><td></td><th scope="col">За историю</th><th scope="col">За период</th></tr></thead><tbody>${row('Участники', hist[0], period[0], 2)}${row('Встречи', hist[1], period[1], 2)}${row('Предложено', hist[2], period[2], 2)}${row('Принято<small>из предложенных</small>', hist[3], period[3], 2)}</tbody></table><div data-compose-rings style="margin-top:12px"></div><span class="hr-kpi-pair-label">На одну единицу · мини-столбцы</span><div data-compose-bars></div></article>`;
    $('[data-compose-all]').onclick = () => openList('Все единицы', nf(total));
    donut($('[data-compose-donut]'), { items: parts, rank: false, center: 'единиц', columns: 1, onSelect: x => openList(x.name, nf(x.value)) });
    bars($('[data-compose-bars]'), { labels: ['Закрытые', 'В периоде', 'Весь цикл'], series: [{ name: 'На одну единицу', values: [41.1, 55.2, 87.4], color: 2 }], yAxis: false, valueLabels: true, height: 120, drill: true, format: v => fmt.number(v, 1), onSelect: i => openList(['Закрытые', 'В периоде', 'Весь цикл'][i], '') });
    rings($('[data-compose-rings]'), { items: [{ name: 'Принято за историю', value: hist[3] / hist[2] * 100, meta: `${hist[3]} из ${hist[2]}`, color: 2 }, { name: 'Принято за период', value: period[3] / period[2] * 100, meta: `${period[3]} из ${period[2]}`, color: 3 }] }); }
  $('#k-hero').innerHTML = card({ title: 'Главный показатель', values: K[0].values, series: 1, size: 'hero', sub: 'data-size="hero"', deltas: 2, verdict: true, spark: 'area', inter: true }) +
    card({ title: 'Широкая карточка', values: K[1].values, series: 2, size: 'wide', sub: 'data-size="wide"', deltas: 2, spark: 'area' }) +
    card({ title: 'Обычная', values: K[2].values, series: 3, deltas: 1, spark: 'line' }) + card({ title: 'Обычная', values: K[3].values, series: 5, deltas: 1, spark: 'line' });
  $('#k-compact').innerHTML = K.slice(0, 4).map((m, i) => card({ title: m.title, values: m.values, series: i + 1, size: 'compact', deltas: 1 })).join('');
  { const texts = ['Формулировка первая: короткий текст в одну строку', 'Формулировка вторая, заметно длиннее первой: текст занимает две или три строки, а число всё равно стоит внизу карточки', 'Формулировка третья', 'Формулировка четвёртая со средним по длине текстом', 'Формулировка пятая: ещё один пример текста', 'Формулировка шестая'];
    $('#k-text').innerHTML = texts.map((t, i) => { const v = 14 - i * 1.7, n = 30 + i * 9;
      return `<article class="hr-text-card" data-hr-metric="warning" data-hr-detail tabindex="0" role="button" aria-label="${esc(t)}: ${fmt.number(v, 1)}%"><span class="hr-text-card-label">Раздел ${i % 3 + 1} <span class="hr-meta">группа ${i % 2 + 1}</span><span class="hr-text-card-rank">${i + 1}</span></span><p class="hr-text-card-text">${esc(t)}</p><div class="hr-text-card-foot"><strong class="hr-text-card-value">${fmt.number(v, 1)}%</strong><span class="hr-text-card-sub">${Math.round(n * v / 100)} из ${n}</span></div>${cell.progress(v, { max: 20 })}</article>`; }).join(''); }
  $('#k-states').innerHTML = [
    card({ title: 'Кликабельная', values: K[0].values, series: 1, sub: 'открывает детализацию', deltas: 1, spark: 'area', inter: true }),
    card({ title: 'С подсказкой', values: K[1].values, series: 2, sub: 'кнопка «?» справа', deltas: 1, help: true }),
    card({ title: 'Хуже порога', values: K[2].values, series: 6, sub: 'data-tone="bad"', tone: 'bad', badge: ['bad', 'ниже нормы'] }),
    card({ title: 'Неполный период', values: K[3].values, series: 5, sub: 'данные за 2 месяца из 3', badge: ['partial', 'неполный'], spark: 'line' }),
    card({ title: 'Нет данных', series: 3, empty: true }),
  ].join('');
  $$('.hr-kpi [data-spark]').forEach(h => spark(h, sparks[+h.dataset.spark]));
}

/* ---------- Страница фильтров ---------- */
let filtersBound = false;
function filtersPage() {
  /* выпадающие */
  const opt = c => `<label class="hr-dropdown-option"><input type="checkbox" data-hr-option="${esc(c)}" value="${esc(c)}"><span>${esc(c)}</span></label>`, clear = '<hr><button type="button" class="hr-dropdown-option" data-hr-clear>Очистить</button>';
  $('#dd-multi').innerHTML = D.cats.map(opt).join('') + clear;
  $('#dd-search').innerHTML = '<input class="hr-org-search" type="search" data-hr-search placeholder="Найти группу" aria-label="Найти группу">' + D.groups.map(opt).join('') + clear;
  range('#f-range', { min: 0, max: 23, from: 3, to: 14, format: v => `${D.months[v % 12]} Y${1 + Math.floor(v / 12)}` });

  /* боковой фильтр: дерево оргструктуры + плоский список */
  const old = $('#f-tree'), host = old.cloneNode(false); old.replaceWith(host);
  const teams = D.orgTree.flatMap(b => b.children.flatMap(d => d.children.map(t => ({ ...t, dept: d.label })))), flat = new Set();
  const first = D.orgTree[0].children[0];
  const tr = HRUI.tree(host, { nodes: D.orgTree, selected: first.children.map(t => t.id), expanded: [D.orgTree[0].id, first.id], placeholder: 'Найти подразделение', onChange: draw });
  $('#f-flat').innerHTML = D.cats.map(c => `<label class="hr-org-option"><input type="checkbox" value="${esc(c)}"><span>${esc(c)}</span></label>`).join('');
  function draw() {
    const ids = new Set(tr.get()), labels = tr.labels(), n = labels.length + flat.size;
    $('#f-tree-count').textContent = ids.size ? `${ids.size} из ${teams.length}` : 'все'; $('#f-tree-count').classList.toggle('is-set', !!ids.size);
    $('#f-flat-count').textContent = flat.size ? `${flat.size} из ${D.cats.length}` : 'все'; $('#f-flat-count').classList.toggle('is-set', !!flat.size);
    $('#f-count').textContent = n; $('#f-count').hidden = !n;
    $('#f-chips').innerHTML = n ? labels.map(l => `<button class="hr-chip" type="button" data-tree="${esc(l)}" aria-label="Убрать фильтр: ${esc(l)}">${esc(l)}</button>`).join('') + [...flat].map(l => `<button class="hr-chip" type="button" data-flat="${esc(l)}" aria-label="Убрать фильтр: ${esc(l)}">${esc(l)}</button>`).join('')
      : '<span class="hr-chip">Все подразделения</span>';
    const picked = teams.filter(t => !ids.size || ids.has(t.id)), by = {};
    picked.forEach(t => by[t.dept] = (by[t.dept] || 0) + t.count);
    $('#f-total').textContent = `${picked.length} команд · ${nf(picked.reduce((a, t) => a + t.count, 0))}`;
    mk('#f-result', hbars, { rows: Object.entries(by).map(([label, value]) => ({ label, value })), name: 'Численность' });
  }
  $('#f-flat').onchange = e => { e.target.checked ? flat.add(e.target.value) : flat.delete(e.target.value); draw(); };
  $('#f-chips').onclick = e => { const c = e.target.closest('button.hr-chip'); if (!c) return; if (c.dataset.tree) tr.remove(c.dataset.tree); else { flat.delete(c.dataset.flat); $$('#f-flat input').forEach(i => i.checked = flat.has(i.value)); draw(); } };
  $('#f-reset').onclick = () => { flat.clear(); $$('#f-flat input').forEach(i => i.checked = false); tr.clear(); toast('Фильтры сброшены'); };
  draw();

  if (filtersBound) return; filtersBound = true;
  $('#v-filters').addEventListener('hr-filter', e => { $('#dd-log').textContent = 'hr-filter: ' + JSON.stringify(e.detail); });
  $('#v-filters').addEventListener('hr-change', e => { $('#seg-log').textContent = 'hr-change: ' + JSON.stringify(e.detail); });
}

/* ---------- Детализация: универсальные список и карточка на случайных данных ---------- */
let detailSize = 'screen';
function demoItems() {
  const paths = D.orgTree.flatMap(b => b.children.flatMap(d => d.children.map(t => `${b.label} → ${d.label} → ${t.label}`)));
  const tones = [['В работе', 'accent'], ['Готово', 'good'], ['Просрочено', 'bad'], ['Ожидает уточнения срока', 'warn']];
  return Array.from({ length: 18 }, (_, i) => { const tr = D.trend[i % D.trend.length].values.map(v => v + i), st = tones[i % 4], pv = 20 + (i * 37) % 75;
    return { name: { text: `Объект ${101 + i * 7}`, note: `Тип ${i % 3 + 1}`, path: paths[(i * 5) % paths.length] }, status: { text: st[0], tone: st[1] }, value: D.table[i % D.table.length].a + i * 3,
      delta: { value: (i * 7) % 23 - 9 }, progress: { value: pv, target: 70, text: `${pv}% из 70%` }, trend: tr, parts: D.shareRows[i % D.shareRows.length].parts, tags: [`Метка ${i % 4 + 1}`, ...(i % 3 ? [] : ['Важное'])],
      events: D.timeline.slice(0, 1 + i % 2).map((x, k) => ({ date: `${String(3 + k * 9 + i % 6).padStart(2, '0')}.0${1 + (i + k) % 9}.Y2`, title: `Событие ${k + 1}`, text: paths[(i + k * 2) % paths.length], color: k + 1 })) }; });
}
function listScreen(title, sub) {
  const rows = demoItems();
  return HRUI.detail.list({ eyebrow: 'Список элементов', title: title || 'Объекты', sub: `${rows.length} объектов · ${sub || 'случайные данные'}`, size: detailSize, rows, sortBy: 'value', pageSize: 12, filters: [{ key: 'status' }],
    columns: [{ key: 'name', title: 'Объект', type: 'title', width: 190 }, { key: 'status', title: 'Статус', type: 'badge' }, { key: 'value', title: 'Значение', type: 'number' }, { key: 'delta', title: 'Изменение', type: 'delta' },
      { key: 'progress', title: 'Прогресс', type: 'progress', width: 150 }, { key: 'trend', title: 'Динамика', type: 'trend', sort: false }, { key: 'parts', title: 'Состав', type: 'share', width: 150 }, { key: 'events', title: 'События', type: 'events', width: 240 }],
    actions: [{ label: 'Сохранить в Excel', onClick: shown => toast(`Сохранено строк: ${shown.length}`) }],
    onOpen: r => cardScreen(r, rows) });
}
function cardScreen(r, all) {
  all = all || demoItems(); const k = all.indexOf(r), rel = all[(k + 5) % all.length], Q = D.quarters, base = r.trend;
  return HRUI.detail.card({ eyebrow: 'Карточка элемента', title: r.name.text, sub: r.name.note + ' · период Y2', size: detailSize, status: r.status, tags: r.tags, path: r.name.path,
    blocks: [
      { type: 'kpis', items: [{ label: 'Значение', value: nf(r.value), sub: 'за период', delta: `${fmt.signed(r.delta.value)} к пред.` }, { label: 'Прогресс', value: r.progress.value + '%', sub: 'цель 70%', series: 2 }, { label: 'Событий', value: r.events.length, series: 5 }] },
      { type: 'fields', title: 'Поля', items: [{ label: 'Тип', value: r.name.note }, { label: 'Ответственный', value: `Участник ${k % 5 + 1}` }, { label: 'Создан', value: '12.03.Y1' }, { label: 'Связанный объект', value: rel.name.text, open: () => cardScreen(rel, all) }] },
      { type: 'chart', title: 'Динамика с интервалом', help: '#dlg', chart: 'line', options: { labels: Q, series: [{ name: 'Значение', values: base, low: base.map(v => Math.round(v * .86)), high: base.map(v => Math.round(v * 1.14)) }], partialFrom: 7 } },
      { type: 'rows', title: 'Даты', items: [{ label: 'Создан', value: '12.03.Y1 · 08:27' }, { label: 'Взят в работу', value: '14.03.Y1 · 12:33', tone: 'accent' }, { label: 'Решение', value: '02.07.Y2 · 14:02', tone: 'good' }, { label: 'Закрыт', value: r.status.tone === 'good' ? '05.07.Y2' : 'ещё в работе' }] },
      { type: 'progress', title: 'Цели', items: [{ label: 'Показатель 1', value: r.progress.value, target: 70, text: r.progress.text }, { label: 'Показатель 2', value: 100 - r.progress.value, target: 50, text: `${100 - r.progress.value}% из 50%` }] },
      { type: 'timeline', title: 'События', items: r.events },
      { type: 'table', title: 'Вложенный список', columns: [{ key: 'name', title: 'Объект', type: 'title' }, { key: 'status', title: 'Статус', type: 'badge' }, { key: 'value', title: 'Значение', type: 'number' }], rows: [1, 2, 3].map(n => all[(k + n) % all.length]), onOpen: x => cardScreen(x, all) },
      { type: 'links', title: 'Связанные объекты', items: all.slice(0, 3).filter(x => x !== r).map(x => ({ label: x.name.text, note: x.name.path, badge: x.status, open: () => cardScreen(x, all) })) },
      { type: 'text', title: 'Комментарий', text: 'Свободный текст: одно-два предложения пояснения. Длинное слово без пробелов переносится только если не помещается в строку: ОченьДлинноеНазваниеБезЕдиногоПробелаДляПроверки.' },
    ] });
}
const openList = (title, sub) => HRUI.detail.open(listScreen(title, sub));

/* Образцы цветов и проверка палитры (scripts/palette_check.js): всё пересчитывается при смене темы */
const PN = { 1: 'Фиолетовый', 2: 'Зелёный', 3: 'Розовый', 4: 'Жёлтый', 5: 'Синий', 6: 'Оранжевый', 7: 'Тёмно-фиолетовый', other: 'Прочее', muted: 'Сравнение', '6-deep': 'Увольнения, вторая', accent: 'Акцент' };
const sw = (v, title, sub, mark = '', on) => `<div class="hr-swatch"><i style="--c:var(${v});--on:${on ? `var(${on})` : HRChart.onFill(`var(${v})`)}">${mark}</i><span><b>${title}</b><br>${sub}</span></div>`;
const STATUS = { pass: ['good', '✓', 'прошло'], fail: ['bad', '✕', 'не прошло'], warn: ['warn', '!', 'нужна подпись'], skip: ['', '–', 'нет на вкладке'], info: ['info', 'i', 'справочно'] };
const badge = st => { const [t, sym, txt] = STATUS[st] || STATUS.info; return `<span class="hr-badge"${t ? ` data-tone="${t}"` : ''}>${sym} ${txt}</span>`; };
let checkMode = 'bad';
function colorLab() {
  const C = window.HRPaletteCheck; if (!C) return;
  const keys = [...C.SERIES, ...C.EXTRA, 'accent'];
  $('#accent-swatches').innerHTML = sw('--hr-accent', 'Акцент', `--hr-accent = серия ${document.documentElement.dataset.theme === 'dark' ? 2 : 1}`, 'Аа', '--hr-on-accent') + sw('--hr-accent-ink', 'Текст ссылок и выбранного', '--hr-accent-ink') + sw('--hr-accent-soft', 'Подложка выбранного', '--hr-accent-soft', '', '--hr-accent-ink');
  $('#palette-table').innerHTML = '<thead><tr><th>Цвет</th><th>Заливка и текст на ней</th><th>Линия</th><th>Текст</th><th>Токены</th></tr></thead><tbody>' + keys.map(k => { const t = `--hr-color-${k}`;
    return `<tr><th scope="row">${k === 'accent' ? 'Акцент темы' : (C.SERIES.includes(k) ? k + '. ' : '') + PN[k]}</th>
      <td><span style="display:inline-grid;place-items:center;min-width:120px;height:32px;padding:0 10px;border-radius:var(--hr-radius-xs);background:var(${t});color:var(${t}-on);font-weight:600">1 234 Аа</span></td>
      <td><svg width="120" height="20" aria-hidden="true"><path d="M2 14 L30 6 L60 12 L90 4 L118 10" fill="none" stroke="var(${t}-line)" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round"/></svg></td>
      <td><b style="color:var(${t}-ink)">1 234 Аа</b></td><td class="hr-meta"><code>${t}</code> · <code>-line</code> · <code>-ink</code> · <code>-on</code></td></tr>`; }).join('') + '</tbody>';
  const rules = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter(r => /(^|, ):root(,|$)/.test(r.selectorText || ''));
  const metrics = [...new Set(rules.flatMap(r => [...r.style]).filter(p => p.startsWith('--hr-metric-') && !/-(ink|line|on)$/.test(p)))];
  $('#metrics').innerHTML = metrics.map(p => { const ref = rules.find(r => r.style.getPropertyValue(p)).style.getPropertyValue(p).trim();
    return sw(p, p.replace('--hr-metric-', ''), ref.slice(4, -1), '', p + '-on'); }).join('');
  $('#semantic').innerHTML = C.SEMANTIC.map(k => sw(`--hr-${k}`, C.SEMANTIC_NAMES[k], `--hr-${k} · -ink · -bg · -on`, 'Аа', `--hr-${k}-on`) +
    `<div class="hr-swatch"><i style="--c:var(--hr-${k}-bg);--on:var(--hr-text)">Аа</i><span><b>Подложка</b><br>--hr-${k}-bg</span></div>`).join('');
  $('#semantic-use').innerHTML = ['good', 'bad', 'warn', 'info', 'accent'].map(t => `<span class="hr-badge" data-tone="${t}">${{ good: 'лучше', bad: 'хуже', warn: 'внимание', info: 'новое', accent: 'в работе' }[t]}</span>`).join('') + '<span class="hr-badge">обычный</span>' +
    cell.delta({ value: 4, tone: 'good', suffix: 'п.п.' }) + cell.delta({ value: -3, tone: 'bad', suffix: 'п.п.' }) +
    '<table class="hr-table" style="width:auto"><tbody><tr data-tone="good"><th scope="row">Строка good</th><td>12</td></tr><tr data-tone="bad"><th scope="row">Строка bad</th><td>7</td></tr><tr data-tone="warn"><th scope="row">Строка warn</th><td>3</td></tr></tbody></table>';
  $('#neutrals').innerHTML = [['--hr-canvas', 'Холст'], ['--hr-surface', 'Панель'], ['--hr-surface-2', 'Вложенный блок'], ['--hr-surface-3', 'Ячейка, дорожка'], ['--hr-line-strong', 'Линия'], ['--hr-grid', 'Сетка']].map(([v, n]) => sw(v, n, v, 'Аа', '--hr-text')).join('') +
    [['--hr-text', 'Основной текст'], ['--hr-text-2', 'Вторичный'], ['--hr-text-3', 'Приглушённый']].map(([v, n]) => `<div class="hr-swatch"><i data-text style="--c:var(${v})">1 234 Аа</i><span><b>${n}</b><br>${v}</span></div>`).join('');
  $('#scales').innerHTML = [0, 1, 2, 3, 4, 5].map(i => sw(`--hr-heat-${i}`, 'Шкала ' + i, `--hr-heat-${i}`, '12', `--hr-heat-${i}-on`)).join('') + sw('--hr-sign-pos', 'Выше нуля', '--hr-sign-pos', '+') + sw('--hr-sign-neg', 'Ниже нуля', '--hr-sign-neg', '−');

  /* проверки */
  const r = C.run(document, { hidden: true }), all = [...r.approved, ...r.contrast, ...r.components];
  const de = r.distinct, deFail = de.filter(d => d.status === 'fail').length, cnt = st => all.filter(x => x.status === st).length;
  const kpi = (title, value, sub, tone) => `<article class="hr-kpi"${tone ? ` data-tone="${tone}"` : ''}><span class="hr-kpi-label">${title}</span><div class="hr-kpi-value">${value}</div><div class="hr-kpi-sub">${sub}</div></article>`;
  $('#check-summary').innerHTML = kpi('Прошло', cnt('pass'), `из ${all.length - cnt('skip')} проверок контраста и HEX`) + kpi('Не прошло', cnt('fail'), 'контраст или HEX ниже порога') +
    kpi('Нужна подпись', cnt('warn'), 'заливка без 3:1: нужны подписи или легенда') + kpi('Пары серий', `${de.length - deFail} из ${de.length}`, `различимы; не различимы: ${deFail}`);
  const rows = all.filter(x => checkMode === 'all' ? true : x.status === 'fail' || x.status === 'warn');
  $('#check-table').innerHTML = '<thead><tr><th>Статус</th><th>Группа</th><th>Проверка</th><th class="hr-num">Значение</th><th class="hr-num">Порог</th><th>Цвета</th></tr></thead><tbody>' +
    (rows.length ? rows.map(x => `<tr><td>${badge(x.status)}</td><td>${esc(x.group)}</td><td>${esc(x.item)}${x.note ? `<div class="hr-meta">${esc(x.note)}</div>` : ''}</td><td class="hr-num">${x.kind === 'hex' ? esc(String(x.value)) : x.value == null ? '—' : nf(x.value, 2) + ':1'}</td><td class="hr-num">${x.kind === 'hex' ? esc(x.need) : x.need ? nf(x.need, 1) + ':1' : '—'}</td>` +
      `<td>${x.fg ? `<span class="hr-row" style="gap:6px;flex-wrap:nowrap"><span style="display:inline-grid;place-items:center;width:34px;height:22px;border-radius:var(--hr-radius-xs);background:${x.bg};color:${x.fg};font-weight:700;box-shadow:inset 0 0 0 1px var(--hr-line)">Аа</span><code>${x.fg}</code> на <code>${x.bg}</code></span>` : ''}</td></tr>`).join('')
      : `<tr><td colspan="6">${badge('pass')} Все проверки прошли</td></tr>`) + '</tbody>';

  /* матрицы различимости */
  const S = C.SERIES, cellDE = (d, v) => { const ok = d.values[v] >= C.need(v); return `<span class="hr-badge" data-tone="${ok ? 'good' : 'bad'}" title="${ok ? 'прошло' : 'не прошло'}">${ok ? '✓' : '✕'} ${nf(d.values[v], 1)}</span>`; };
  $('#de-matrices').innerHTML = ['fill', 'line'].map(kind => `<h3 class="hr-sub-title" style="margin-top:8px">${kind === 'fill' ? 'Заливки' : 'Линии'} <span class="hr-meta">${S.map(k => k + ' — ' + PN[k].toLowerCase()).join(', ')}</span></h3><div class="hr-blocks">` + C.VISION.map(v =>
    `<div class="hr-sub"><div class="hr-sub-title">${C.VISION_NAMES[v]} <span class="hr-meta">порог ΔE00 ≥ ${C.need(v)}</span></div><div class="hr-table-scroll"><table class="hr-table"><thead><tr><th></th>${S.map(k => `<th class="hr-num"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--hr-color-${k}${kind === 'line' ? '-line' : ''})"></span> ${k}</th>`).join('')}</tr></thead><tbody>` +
    S.map((a, i) => `<tr><th scope="row" title="${PN[a]}"><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--hr-color-${a}${kind === 'line' ? '-line' : ''})"></span> ${a}</th>` + S.map((b, j) => { if (i === j) return '<td class="hr-num hr-meta">—</td>';
      const d = de.find(x => x.kind === kind && ((x.a === a && x.b === b) || (x.a === b && x.b === a))); return `<td class="hr-num">${d ? cellDE(d, v) : ''}</td>`; }).join('') + '</tr>').join('') + '</tbody></table></div></div>').join('') + '</div>').join('') +
    `<h3 class="hr-sub-title" style="margin-top:16px">Пары с нейтральными сериями и второй метрикой увольнений</h3><div class="hr-table-scroll"><table class="hr-table"><thead><tr><th>Пара</th><th>Вид</th>${C.VISION.map(v => `<th class="hr-num">${C.VISION_NAMES[v]}</th>`).join('')}</tr></thead><tbody>` +
    de.filter(d => d.set === 'extra').map(d => `<tr><th scope="row">${PN[d.a]} — ${PN[d.b]}</th><td>${d.kind === 'fill' ? 'заливка' : 'линия'}</td>${C.VISION.map(v => `<td class="hr-num">${cellDE(d, v)}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';

  /* симуляции */
  const pal = r.palette, rgb = c => `rgb(${c.slice(0, 3).map(Math.round).join(' ')})`;
  $('#cvd-sim').innerHTML = `<div class="hr-table-scroll"><table class="hr-table"><thead><tr><th>Зрение</th><th>Заливки 1–7, прочее, сравнение, 6-deep</th><th>Линии</th></tr></thead><tbody>` + C.VISION.map(v => `<tr><th scope="row">${C.VISION_NAMES[v]}</th>` +
    ['fill', 'line'].map(kind => `<td><span class="hr-row" style="gap:4px;flex-wrap:nowrap">${[...S, ...C.EXTRA].map(k => pal[k]?.[kind] ? (kind === 'fill' ? `<span title="${PN[k]}" style="display:inline-grid;place-items:center;width:30px;height:30px;border-radius:var(--hr-radius-xs);background:${rgb(C.simulate(pal[k].fill, v))};font-size:11px;font-weight:700;color:${rgb(C.simulate(pal[k].on || pal[k].fill, v))}">${C.SERIES.includes(k) ? k : '·'}</span>`
      : `<svg width="30" height="30" aria-label="${PN[k]}"><path d="M3 22 L12 10 L19 18 L27 7" fill="none" stroke="${rgb(C.simulate(pal[k].line, v))}" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`) : '').join('')}</span></td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
}
new MutationObserver(() => requestAnimationFrame(colorLab)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
$('#check-filter').addEventListener('hr-change', e => { checkMode = e.detail; colorLab(); });

/* Временной фильтр: в шапке и три варианта на странице фильтров */
const PRESETS = [{ label: '3 месяца', months: 3 }, { label: '12 месяцев', months: 12 }, { label: 'Всё время', all: true }], RANGE = { min: '2025-01', max: '2026-11', partial: true, fiscalStart: 10 };
const logPeriod = v => { $('#period-log').textContent = 'hr-period: ' + JSON.stringify(v); };
HRUI.period('#hero-period', { ...RANGE, modes: ['quarter', 'year', 'month', 'range', 'dates'], onChange: v => toast('Период: ' + v.label) });
HRUI.period('#f-period-full', { ...RANGE, presets: PRESETS, onChange: logPeriod });
HRUI.period('#f-period-short', { ...RANGE, modes: ['quarter', 'year', 'range'], rangeStep: 'quarter', presets: [{ label: 'Весь период', all: true }], onChange: logPeriod });
HRUI.period('#f-period-range-month', { ...RANGE, modes: ['month', 'range'], onChange: logPeriod });
HRUI.period('#f-period-range-day', { ...RANGE, modes: ['month', 'range'], dateStep: 'day', onChange: logPeriod });
HRUI.period('#f-period-range-dates', { ...RANGE, modes: ['range'], rangeViews: ['dates'], dateStep: 'day', onChange: logPeriod });
HRUI.period('#f-period-month', { ...RANGE, modes: ['month'], onChange: logPeriod });
HRUI.date('#f-date', { min: RANGE.min + '-01', max: '2026-11-17', onChange: v => { $('#period-log').textContent = 'hr-date: ' + JSON.stringify(v); } });
HRUI.period('#f-period-inline', { ...RANGE, inline: true, presets: PRESETS, onChange: logPeriod });
$('#regen').onclick = () => { seed++; render(); toast('Новые данные: зерно ' + seed); };
$('#bars-seg').addEventListener('hr-change', e => { barsN = +e.detail; render(); });
$('#t-search').oninput = dataTable;
$('#toast-btn').onclick = () => toast('Это уведомление');
bindTip($('#tip-btn'), () => tipHtml('Заголовок подсказки', [[color(1), 'Серия A', '42'], [color(2), 'Серия B', '17']], 'Примечание под чертой'));
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.hr-kpi[data-hr-detail]')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('click', e => { const k = e.target.closest('.hr-kpi[data-hr-detail]'); if (k && !e.target.closest('[data-hr-open]')) openList(k.querySelector('.hr-kpi-label').textContent.trim(), 'из карточки KPI'); });
$('#detail-btn').onclick = $('#detail-list').onclick = () => openList();
$('#detail-card').onclick = () => HRUI.detail.open(cardScreen(demoItems()[1]));
$('#detail-mode').addEventListener('hr-change', e => { detailSize = e.detail; });
render();
})();
