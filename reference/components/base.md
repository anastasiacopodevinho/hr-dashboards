# Базовые компоненты

Секция, колонки, кнопки, бейдж, таблица, диалог «Как считать», пустое состояние, уведомление.

| Нужно | Разметка |
| --- | --- |
| Секция | `section.hr-panel > .hr-panel-head` (`h2.hr-section-title`, `p.hr-muted`, `.hr-panel-tools`). Подсказка «Как считать» — знак вопроса без подписи в правом верхнем углу блока; в разметке она стоит у заголовка, в угол её ставит библиотека: `<div class="hr-title-row"><h2 class="hr-section-title">Заголовок</h2><button class="hr-help-link" type="button" data-hr-open="#help">Как считать</button></div>`. В `.hr-panel-tools` — только контролы (фильтры, сегменты, кнопки) |
| Две колонки | `.hr-grid-2`; вложенный блок `.hr-sub` с `.hr-sub-title` |
| Ряд блоков по виду графика | `.hr-blocks > section.hr-panel[data-span]`: сетка из шести долей. `data-span="2"` — треть (ряд во времени, простые столбцы), `"3"` — половина (списки с подписями, столбцы со значениями, кольцо с легендой), `"4"` — две трети (два списка рядом, точки); без атрибута — вся ширина (потоки, таблицы, сетка KPI). В ряду уже 1180 px трети и две трети становятся половинами, уже 760 px всё идёт в один столбец; с сайдбаром ряд уже, поэтому трети там обычно становятся половинами. Класс можно дать самому разделу: `<div class="hr-view hr-blocks">` |
| Кнопки | `.hr-button`, главная `[data-variant="primary"]`, ссылка `.hr-help-link`, иконка `.hr-icon-button`, сброс `.hr-reset` |
| Бейдж | `.hr-badge[data-tone="good\|bad\|warn\|accent\|info\|partial"]` (тон — смысловой цвет: `good` — улучшение, `bad` — ухудшение, `warn` — внимание, `info` — информация: пауза, ожидание, нейтральное «стоит»; `accent` — акцент темы; текст у всех нейтральный); в узкой плитке или ячейке с длинной подписью — `data-clip` и `title` с полным текстом: подпись обрезается многоточием, остаётся по центру; плашка среза `.hr-scope`. Всегда одна строка: подпись — одно-три слова, пояснение пишется текстом рядом, а не внутри бейджа |
| Текстовые карточки | `.hr-text-grid > article.hr-text-card` — рейтинг формулировок карточками, см. раздел «Текстовая карточка» |
| Таблица | `<div class="hr-table-scroll"><table class="hr-table">…</table></div>`; простая — добавь `.hr-table-plain`; итоговая строка — `<tfoot><tr><th scope="row">Итого</th><td>…</td></tr></tfoot>`; показать длинную таблицу целиком — `data-fit` на `.hr-table-scroll`; текущая строка `tr aria-current="true"`; число с переходом `<button type="button" data-metric-surface="neutral" data-series="2">13</button>`; точка в заголовке `<th data-series="2"><i class="hr-th-dot"></i>Имя</th>` |
| Таблица с уровнями | у строки `<tr data-level="total">` (итог), `"group"` (подгруппа), `"2"`, `"3"` (вложенные строки с отступом). Свой CSS для отступов и жирности не пиши |
| Двухэтажный заголовок | две строки в `thead`: в верхней группы `<th colspan="3">Название группы</th>`, в нижней сами столбцы |
| Строка или число с тоном | строка целиком — `<tr data-tone="bad\|warn\|good">`; число с переходом — `<button data-metric-surface="neutral" data-tone="bad">` |
| Диалог методики | `<dialog class="hr-dialog" id="help" data-eyebrow="Как считать"><form method="dialog"><button class="hr-icon-button" aria-label="Закрыть">×</button></form><h2>…</h2><p>…</p><div class="hr-example">…</div></dialog>`; открывает `<button class="hr-help-link" data-hr-open="#help">Как считать</button>` |
| Пустое состояние | `<div class="hr-empty"><b>Нет данных</b><p>Что сделать</p></div>`; компактное — `data-compact` |
| Уведомление | `HRUI.toast('Текст')` |
