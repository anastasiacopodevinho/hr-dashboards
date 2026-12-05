# Графики

## Графики: `HRChart.имя(контейнер, параметры)`

Контейнер — селектор или элемент, пустой `div`. Возвращается `{ redraw(), update(параметры), destroy() }`. Ширина, тема, подсказка, фокус, стрелки и пустое состояние работают сами.

| Задача | Вызов |
| --- | --- |
| Линии | `line(h, { labels, series: [{ name, values }], legend: true })` |
| Область | `line` с `series: [{ …, area: true }]` |
| Прогноз или сравнение | серия с `dashed: true, color: 'muted'` |
| Доверительный интервал | у серии `low: [...]` и `high: [...]`: у `line` — полоса вокруг линии, у `bars` (группы) — «усы»; интервал показывается в подсказке |
| Столбцы группами | `bars(h, { labels, series, valueLabels: true })` |
| Мини-столбцы в карточке | `bars` с `yAxis: false, valueLabels: true, height: 120, drill: true`: `drill` — нажатие открывает список через `onSelect(i)`, а столбец не остаётся выбранным (выбор с подсветкой — только когда столбец задаёт период или срез для остального отчёта); без подписей оси Y и сетки, значение над столбцом; подписи под столбцами короткие (до ~10 знаков), полное название — в `title(i)` для подсказки |
| Столбцы накоплением | `bars` с `stacked: true, totals: true`. Значения идут через `format` и без знака; знак «+» появляется сам, только если в накоплении есть отрицательные значения, или по `signed: true` |
| Столбцы по знаку | `bars` с `series: [{ …, signColors: true }], signed: true` |
| Столбцы и линия плана | `bars` с `line: { name, values, dashed: true }` |
| Состав по периодам, 100% | `bars` с `stacked: true, normalize: true` |
| Горизонтальные полосы | `hbars(h, { rows: [{ label, value }] })`; у строки ещё `sub` (подпись под названием), `text` (текст вместо значения, например «5 478 (69,4%)»), `value: null` — «нет данных». Колонка значений сама подстраивается под самое длинное |
| Кольцо (части целого) | `donut(h, { items: [{ name, value }], center: 'всего' })` |
| Кольца (независимые доли) | `rings(h, { items: [{ name, value }], max: 100 })` |
| Шкала к цели | `gauge(h, { value, max: 100, target, label })` |
| Доли 100% | `share(h, { parts: [{ name, value }] })` |
| Плитки | `treemap(h, { items: [{ name, value }] })` |
| Мостик | `waterfall(h, { start: { name, value, label }, steps: [{ name, value, group, highlight }], end: { name, label } })`; `label` — подпись под итогом («на 01.07»), `selectTotals: false` — строки начала и конца не нажимаются; `highlight: true` — шаг на подложке |
| Воронка | `funnel(h, { stages: [{ name, value, sub }] })` — конверсия к предыдущей строке считается сама. Этапы идут не подряд — `conversion: false` и своя конверсия у этапа: `{ name, value, conv: 40, convLabel: 'от откликов' }` |
| Пирамида | `pyramid(h, { rows: [{ label, left, right }], leftName, rightName, onSelect: (row, side) => … })` |
| Пирамида, две группы на одном графике | `pyramid(h, { rows: [{ label, left, right, leftRef, rightRef }], leftName, rightName, name: 'Уволились', refName: 'Работают', onSelect: (row, side) => … })` — полоса показывает основную группу, черта — группу сравнения, обе долей от своей группы; в подсказке доли, количества и разница в п. п. |
| Потоки | `flow(h, { from: [{ key, name, sub? }], to: [{ key, name, color? }], links: [{ from, to, value }], height: 300, onSelect: x => … })` — слева источники, справа получатели, ленты шириной в значение и цвета узла справа; `x` — `{ type: 'link', from, to, value }` или `{ type: 'from' \| 'to', key, value }`. Для «откуда — куда» и «направление — вид» (переводы), где таблица из нулей и чисел не читается |
| Потоки через узел | `flow(h, { center: { name }, from: [{ key, name, value, color? }], to: [{ key, name, value, color? }], inName: 'Пришли', outName: 'Ушли', inColor: 2, outColor: 6, onSelect: x => … })` — в центре два круга «пришли» и «ушли», площадь круга пропорциональна числу (вдвое больше — вдвое больше по площади); слева ленты входят в левый круг, из правого расходятся к получателям. У узла можно задать свой `color` (например, вид перевода), иначе цвет круга. `x` — `{ type: 'from' \| 'to', key, value }` или `{ type: 'in' \| 'out', value }` (нажатие на круг). Рисуется в пикселях ширины контейнера и перерисовывается при её смене. Для сравнения направлений с видами берите столбцы накоплением, не потоки |
| Было и стало, диапазон | `dumbbell(h, { rows: [{ label, from, to }], fromName, toName })`, диапазон — `range: true` |
| Точки и пузырьки | `scatter(h, { points: [{ x, y, size, label, group }], xLabel, yLabel, refX, refY, legend: true })` |
| Тепловая карта | `heatmap(h, { rows, cols, values, rowTitle, format })`. Строка и столбец — текст или `{ label, sub }`; ячейка — число или `{ value, sub, text, partial }` (`sub` — вторая строка «13 из 1 712», `text` — текст вместо числа или прочерка, `partial` — неполные данные); `partialCols: [i]` помечает столбец; `canSelect(r, c, v)` → `false` делает ячейку ненажимаемой | Строки-ветки: у строки `{ label, depth, open }` — отступ по глубине и стрелка раскрытия (`open: true/false`, без `open` — лист), нажатие на стрелку зовёт `onToggle(номер строки)`; раскрытые строки отчёт добавляет в `rows` сам.
| Спарклайн | `spark(h, { values, type: 'line' \| 'area' \| 'bars', name, format, tipLabels, lastNote, labels, valueLabels })`; подсказка по наведению включена, наведённая точка отмечается кружком (столбец — полосой) (`tip: false` — выключить); `labels` можно функцией от ширины; `valueLabels: 'all'` — значения у всех точек, если хватает места |
| Полосы с ориентиром | `bullets(h, { rows: [{ label, value, sub }], better: 'up' })` |
| Отклонение | `diverge(h, { rows: [{ label, value }], better: 'down', unit: '%' })` |
| Диапазон-ползунок | `range(h, { min, max, from, to, format, onChange })` |
| Таймлайн | `timeline(h, { items: [{ date, title, text }] })` |

Общие параметры:

- `format(v)`, `yFormat(v)` — формат значений и оси. `HRChart.fmt.number(v, знаков)`, `fmt.signed`, `fmt.percent`.
- `height` — число, `'s'` или `'l'`.
- `legend: true` — легенда под графиком со скрытием серий.
- `selected: i` и `onSelect(i)` — выбранный период. При выборе обнови остальные блоки и вызови `update({ selected: i })` у соседних графиков.
- `partialFrom: i` — неполные периоды с индекса `i`: пунктир, штриховка, подпись под осью. Ставь всегда, когда последний период не закончился.
- `onSelectSeries(i, k, серия)` у `bars` — нажатие на конкретный столбец или сегмент накопления (период `i`, серия `k`); нажатие мимо столбца и Enter выбирают период как обычно.
- Подписи оси у `bars` и `line` прореживаются сами, когда не помещаются: сокращать их до одной буквы не нужно.
- `spark` без `color` берёт цвет метрики карточки (`data-series`, `data-hr-metric`); `share` с `onSelect` нажимается и по полосе, и по легенде.
- `null` в значениях — пропуск. Не заменяй его нулём.
- Отрицательные значения передавай как есть: они уйдут под нулевую линию.
- `emptyTitle`, `emptyText` — свой текст пустого состояния.
- `onSelect` у `hbars`, `donut`, `rings`, `waterfall`, `funnel`, `share`, `treemap`, `dumbbell`, `scatter`, `heatmap` делает элементы кликабельными. Нет перехода — не задавай `onSelect`, элементы останутся статичными.
- `color`: число `1…7`, `'other'`, `'muted'`, `'pos'`, `'neg'`, `'metric:имя'` или `var(--hr-…)`.

Мостик устроен как два графика на одной оси: нейтральная полоса — сумма после шага, цветная поверх — само изменение; у начала и конца только сумма. Шаги, которые нужно отделить от остальных (например, события на границах периода), помечай `highlight: true`: они лягут на подложку, соседние выделенные шаги одной группы — на одну подложку вместе с заголовком группы, полосы остаются на одной линии с остальными. Выделяй подложкой, а не цветной полосой у края.

Ячейки для своих таблиц и карточек (возвращают HTML-строку): `HRChart.cell.trend(values)`, `cell.bullet({ value, ref, sub, tone })`, `cell.diverge({ value, ref, span, tone })`, `cell.share(parts)`, `cell.delta({ value, tone, suffix })`, `cell.ring(value, { max, color, size })`, `cell.progress(value, { max, target })`. Тон считает `HRChart.tone(разница, 'up' | 'down')`.

Своя подсказка: `HRChart.bindTip(el, () => HRChart.tipHtml('Заголовок', [['var(--hr-color-1)', 'Имя', '42']], 'примечание'))`.
