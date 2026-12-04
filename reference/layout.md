# Каркас страницы

## Каркас страницы

```html
<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>…</title>
<script>try{const t=localStorage.getItem('hr-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>   <!-- библиотеку вставит scripts/embed.py: стили со шрифтами и оба скрипта -->
<body class="hr-dashboard"><div class="hr-page">
  <header class="hr-hero" data-banner>
    <div><div class="hr-eyebrow">Раздел</div><h1>Название</h1>
      <p class="hr-muted">Данные на 17.11.2026</p></div>
    <div class="hr-hero-tools"><button class="hr-icon-button" type="button" data-hr-theme-toggle aria-label="Переключить тему">…svg…</button></div>
  </header>
  <main class="hr-main">
    <div class="hr-bar">                                       <!-- закреплённая полоса: вкладки и фильтры на весь отчёт -->
      <div class="hr-tabs" role="tablist">
        <button class="hr-tab" type="button" role="tab" aria-selected="true" aria-controls="tab-1">Первая</button>
        <button class="hr-tab" type="button" role="tab" aria-selected="false" aria-controls="tab-2">Вторая</button></div>
      <div class="hr-bar-tools">
        <div id="period"></div>                                <!-- временной фильтр: HRUI.period('#period', …) -->
        <span class="hr-scope" tabindex="0">Все</span></div></div>   <!-- подпись выбранного среза -->
    <div class="hr-view" id="tab-1" role="tabpanel">
      <section class="hr-panel"><div class="hr-panel-head"><div><div class="hr-title-row"><h2 class="hr-section-title">Заголовок</h2><button class="hr-help-link" type="button" data-hr-open="#help">Как считать</button></div><p class="hr-muted">Пояснение</p></div>
        <div class="hr-panel-tools">…</div></div><div id="chart"></div></section></div>
    <div class="hr-view" id="tab-2" role="tabpanel" hidden>…</div>
  </main></div>
<script>/* данные и вызовы HRChart */</script>
</body></html>
```

С боковой панелью фильтров: оберни `main` в `<div class="hr-layout"><aside class="hr-sidebar">…</aside><main class="hr-main">…</main></div>`. Без неё оставь только `main.hr-main`.

Шапка-баннер (`data-banner` на `.hr-hero`) — графитовая плашка по гайдбуку с фирменным каскадом: значки PPG (ромб и трилистник) справа, растворяются влево. Узор рисуется сам, картинки вшиты в стили библиотеки, в разметку ничего добавлять не нужно; узор виден на любой ширине, на узком экране он меньше и бледнее. Контролы внутри баннера в любой теме выглядят как на тёмной поверхности. `data-banner="plain"` — без узора. Баннер на странице один. Размытых пятен, градиентов и других украшений на фоне страницы нет и добавлять их не нужно.

Шрифтов два. Заголовки (`h1` в шапке, `.hr-section-title`, заголовки диалога и детализации) — фирменный Unbounded Bold из гайдбука, он ставится сам через `--hr-font-display`. Всё остальное, включая цифры, — Onest. Unbounded не применяй к тексту, подписям, таблицам, числам и кнопкам: он широкий и в мелком кегле читается плохо. В обоих шрифтах есть кириллица и латиница, смешанные названия («AI&Data Hub», «Отдел ML») набираются одним шрифтом.

Кнопка темы (`data-hr-theme-toggle`) сама закрепляется в правом верхнем углу окна, остаётся при прокрутке и лежит поверх всего содержимого страницы (библиотека сама переносит её из шапки прямо в `.hr-dashboard`, поэтому не привязывай к ней стили через родителя); второй такой кнопки на странице быть не должно. Верхние вкладки прилипают к верху окна; если у отчёта есть фильтры на весь отчёт, вкладки и фильтры собираются в закреплённую полосу (см. ниже).

**Закреплённая полоса** `.hr-bar` — первая строка `main` под шапкой: слева вкладки `.hr-tabs`, справа `.hr-bar-tools` — период, другие фильтры на весь отчёт (`hr-dropdown`, сегменты) и подпись среза `.hr-scope`. Она прилипает к верху окна (или блока прокрутки, если отчёт встроен в чужую страницу) и закрывает уходящее под неё содержимое фоном холста. Вкладки и фильтры в ней одной высоты (`--hr-bar-h`, 40 px), вкладки шире обычных. Когда полоса прилипла, `HRUI` ставит ей `data-stuck` и она становится компактной: контролы 34 px, а элементы с `data-bar-full` (длинные подписи, второстепенные фильтры) прячутся. Подпись среза — `.hr-scope` в полосе: самый глубокий выбранный уровень, до двух названий и «и ещё N»; длинная обрезается многоточием, полный список — подсказкой `HRChart.bindTip` (не атрибутом `title`). Сайдбар при полосе прилипает на той же высоте, что она.

Отчёт, встроенный в чужую страницу (корень `.hr-dashboard` — не `body`, например в BI-платформе), сам красит свой холст: иначе тёмная тема стоит на белом фоне платформы.

Библиотеку в страницу вставляет скрипт скилла: `python3 <папка скилла>/scripts/embed.py страница.html` (или из Python: `embed(html)` из `scripts/embed.py`). Он кладёт перед `</head>` стили со шрифтами и картинками и оба скрипта — страница работает одним файлом, без интернета; повторный запуск обновляет вставку. Вручную ничего копировать не нужно.
