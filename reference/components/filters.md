# Фильтры и переключатели

Сегменты, выпадающие фильтры, боковые фильтры и оргструктура, чипы, поля, подсказки при вводе, скелетон загрузки.

| Нужно | Разметка |
| --- | --- |
| Подсказки при вводе | `HRUI.suggest(input, { min: 3, fetch: запрос => Promise<[{ label, value }] \| { items, total }>, onPick: item => … })` — после трёх символов под полем список совпадений, набранное подсвечено акцентом, стрелки и Enter выбирают, Escape закрывает. Поле должно лежать в родителе с `position: relative` (`.hr-search` такой). Данные приносит `fetch`, например запрос к серверу, когда список слишком велик для страницы |
| Скелетон загрузки | `host.innerHTML = HRUI.skeleton(вид, { label, rows, count })` — серые заглушки той же раскладки, что будущее содержимое: `'page'` (первая загрузка отчёта: шапка, сайдбар, полоса, KPI, блок с графиком), `'kpis'`, `'chart'`, `'table'`, `'list'`. Показывается, пока данные не пришли, вместо надписи «Загружаем…»; `label` читает экранный диктор, а в `'page'` он ещё и виден в заглушке шапки — пишите в нём, что и откуда грузится («Загружаем данные из ClickHouse…»). Блик выключается при «уменьшить движение» |
| Временной фильтр | `HRUI.period(контейнер, { modes, min, max, partial, presets, onChange })` — см. ниже. Собирать период руками из `.hr-period` не нужно |
| Дата отчёта | `HRUI.date(контейнер, { min, max, value, presets, onChange })` — один день для среза «на дату»; см. ниже |
| Сегменты | `<div class="hr-row" role="group" aria-label="…"><button class="hr-control" type="button" aria-pressed="true" data-v="a">A</button>…</div>`; счётчик — `.hr-badge` внутри кнопки |
| Фильтр, один выбор | `<details class="hr-dropdown" data-hr-filter="single"><summary><span class="hr-dropdown-label">Имя</span><strong class="hr-dropdown-value">Все</strong></summary><div class="hr-dropdown-menu"><button type="button" class="hr-dropdown-option" data-hr-option="Все" aria-pressed="true">Все</button>…</div></details>`. Первый пункт — значение по умолчанию |
| Фильтр, несколько | то же с `data-hr-filter="multiple" data-all-label="Все"` и пунктами `<label class="hr-dropdown-option"><input type="checkbox" data-hr-option="A" value="a"><span>A</span></label>`, в конце `<hr><button type="button" class="hr-dropdown-option" data-hr-clear>Очистить</button>` |
| «Выбрать все» в фильтре | в меню фильтра с несколькими значениями рядом с «Очистить»: `<button class="hr-dropdown-option" type="button" data-hr-all>Выбрать все</button>`; с поиском отмечает только найденные |
| Поиск в фильтре | первым в меню `<input class="hr-org-search" type="search" data-hr-search placeholder="Найти">`; нужен, когда пунктов больше восьми |
| Боковой фильтр, список | `<details class="hr-org-filter" open><summary>Имя <span class="hr-meta">все</span></summary><div class="hr-org-filter-body"><div class="hr-org-options"><label class="hr-org-option"><input type="checkbox" value="a"><span>A</span><span class="hr-meta">12</span></label></div></div></details>` |
| Боковой фильтр, оргструктура | в `<div class="hr-org-filter-body" id="org">` вызови `const t = HRUI.tree('#org', { nodes: [{ id, label, count, children: [...] }], selected, expanded, onChange: ({ ids, labels }) => … })`. `ids` — выбранные листья; `labels` — подписи для чипов (целиком выбранный узел называется сам). Методы: `get()`, `labels()`, `set(ids)`, `clear()`, `remove(label)`. У узла можно задать `note` — приглушённый тип после названия («Юнит», «Отдел»), и `own: true`, если у узла с детьми есть и свои записи (сотрудники приписаны к юниту напрямую): тогда его id входит в выбор вместе с листьями. `expanded: []` — всё свёрнуто при открытии, `t.expanded()` отдаёт раскрытые узлы, чтобы пересоздать дерево с тем же раскрытием. Как устроен оргфильтр кадровых отчётов компании (уровни, порядок, «Напрямую в юните») — в `reference/project.md`; вне проекта дерево строится по своим данным. Строка-ветка в таблицах — `.hr-tree-cell` (отступ и стрелка). |
| Выбранные фильтры | `<div class="hr-chips"><button class="hr-chip" type="button" aria-label="Убрать фильтр: Имя">Имя</button>…<button class="hr-reset" type="button">Сбросить</button></div>`; без выбора — `<span class="hr-chip">Все</span>` |
| Тумблер, чекбокс, радио | `<label class="hr-switch"><input type="checkbox" role="switch"> Подпись</label>`; `input[type=checkbox]`; `input[type=radio]` |
| Список выбора | `<select class="hr-select" aria-label="Год">…</select>` — библиотека сама заменяет системное меню браузера выпадающим списком системы; значение и событие `change` остаются у `select`. Подпись внутри кнопки — `data-label="Год"`. Родной селект оставляет `data-native` |
| Поля | `.hr-input`, `.hr-search > input + button` |

Временной фильтр и дата отчёта описаны в `reference/components/period.md`.

События: `hr-change` на группе сегментов и периода (`e.detail` — `data-v`), `hr-filter` на выпадающем фильтре (`e.detail.value` или `e.detail.values`), `hr-tab` на вкладках. Значение фильтра читает `HRUI.filterValue(details)`.

Правила фильтров:

- Пустой выбор значит «без ограничения», а не «ничего».
- Счётчик выбранного показывается рядом с названием фильтра (`.hr-meta`, при выборе класс `is-set`), текущий срез — чипами или `.hr-scope` рядом с данными.
- Кнопка сброса одна на все фильтры и видна всегда.
- После смены фильтра обновляются все блоки страницы; блок без данных показывает пустое состояние, а не старые цифры.
