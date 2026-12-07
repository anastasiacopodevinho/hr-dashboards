/* hr-ui.js — поведение компонентов дизайн-системы v2. Подключается после разметки (в конце body или с defer).
   Работает по атрибутам разметки, внешних файлов не требует (заменяет прежний filters.js).

   Что включается само при HRUI.init() (вызывается автоматически):
     сегменты  — .hr-row[role=group] с .hr-period / .hr-control[aria-pressed]: выбор, бегунок, стрелки; событие hr-change {detail: data-v}
     вкладки   — .hr-tabs > .hr-tab[aria-controls]: показ .hr-view, стрелки, Home, End, прокрутка к выбранной на узком экране
     селект    — select.hr-select заменяется выпадающим списком системы (значение и change остаются у select)
     фильтры   — details.hr-dropdown[data-hr-filter="single|multiple"]: выбор, подпись, закрытие, Escape; событие hr-filter {detail: {value|values}}
     диалоги   — [data-hr-open="#id"] открывает <dialog>, клик по фону и [data-hr-close] закрывают
     тема      — по умолчанию тёмная; [data-hr-theme-toggle] переключает светлую и тёмную, выбор хранится в localStorage('hr-theme')
     детализация — HRUI.detail.open / push / back / close: панель со стеком экранов, «Назад» и крошками
     период    — HRUI.period(контейнер, { modes, min, max, fiscalStart, onChange }): строка со стрелками и кнопкой периода, по нажатию — панель выбора
     дата      — HRUI.date(контейнер, { min, max, value, presets, onChange }): одна дата отчёта (срез на день), тот же вид, что у периода
     дерево    — HRUI.tree(контейнер, { nodes, onChange }): вложенные чекбоксы оргструктуры с поиском
     таблицы   — .hr-table-scroll: тень закреплённого столбца и затухание справа; .hr-table-plain: подсветка столбца
     скелетоны — HRUI.skeleton('page' | 'kpis' | 'chart' | 'table' | 'list', { label, rows }): заглушки на время загрузки, HTML-строка
     подсказки — HRUI.suggest(поле, { min: 3, fetch, onPick }): список совпадений под полем после трёх символов, набранное подсвечено
     полоса    — .hr-bar: когда прилипла к верху окна или блока прокрутки, получает data-stuck (компактный вид);
                 .hr-bar-filters — фильтры в одну строку, не поместившиеся открывает кнопка «Показать все» / «Свернуть»
   Вручную: HRUI.toast(текст), HRUI.selectTab(кнопка), HRUI.filterValue(details), HRUI.refresh() после вставки новой разметки. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SEG = ':scope > :is(.hr-period, .hr-control[aria-pressed], .hr-tab)';
const isOn = b => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true';
const fire = (el, name, detail) => el.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));

/* ---------- Сегменты и бегунок ---------- */
function placeThumb(g, instant) {
  const b = $$(SEG, g).find(isOn), t = g.querySelector(':scope > .hr-seg-thumb'); if (!b || !t || !g.offsetParent) return;
  if (instant) t.style.transition = 'none';
  if (g.getAttribute('aria-orientation') === 'vertical') { t.style.width = ''; t.style.height = b.offsetHeight + 'px'; t.style.transform = `translateY(${b.offsetTop}px)`; }   /* боковая навигация */
  else { t.style.width = b.offsetWidth + 'px'; t.style.transform = `translateX(${b.offsetLeft}px)`; }
  if (instant) { t.offsetWidth; t.style.transition = ''; }
  /* группа шире своего места: при первой расстановке показываем выбранный вариант. Он по умолчанию самый свежий, поэтому прокрутка идёт назад, к более старым */
  if (instant && g.scrollWidth > g.clientWidth + 1 && g.getAttribute('aria-orientation') !== 'vertical') g.scrollLeft = b.offsetLeft - (g.clientWidth - b.offsetWidth) / 2;
}
function bindSegments(root = document) {
  $$('.hr-row[role="group"], .hr-tabs', root).filter(g => g.querySelector(SEG) && !g.classList.contains('has-thumb')).forEach(g => {
    g.insertAdjacentHTML('afterbegin', '<span class="hr-seg-thumb" aria-hidden="true"></span>'); g.classList.add('has-thumb');
    if (g.classList.contains('hr-tabs')) return bindTabs(g);
    g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || b.parentElement !== g) return;
      $$(SEG, g).forEach(x => x.setAttribute('aria-pressed', x === b)); placeThumb(g); fire(g, 'hr-change', b.dataset.v ?? b.textContent.trim()); });
    g.addEventListener('keydown', e => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return; const bs = $$(SEG, g).filter(b => !b.disabled), i = bs.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); const n = bs[(i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length]; n.focus(); n.click(); placeThumb(g, true); });   /* с клавиатуры без анимации */
  });
  placeAll(true);
}
const placeAll = instant => $$('.has-thumb').forEach(g => placeThumb(g, instant));

/* ---------- Вкладки ---------- */
function selectTab(t, focus) {
  const g = t.closest('.hr-tabs'), tabs = $$(':scope > .hr-tab', g);
  tabs.forEach(x => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; const v = document.getElementById(x.getAttribute('aria-controls')); if (v) v.hidden = x !== t; });
  placeThumb(g, focus); placeAll(true);   /* focus = выбор с клавиатуры: бегунок встаёт сразу */
  /* на узком экране лента вкладок прокручивается, выбранная вкладка остаётся на виду */
  if (g.scrollWidth > g.clientWidth) g.scrollTo({ left: t.offsetLeft - (g.clientWidth - t.offsetWidth) / 2, behavior: focus || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  if (focus) t.focus({ preventScroll: true });
  fire(g, 'hr-tab', t.getAttribute('aria-controls'));
}
function bindTabs(g) {
  const tabs = () => $$(':scope > .hr-tab', g);
  tabs().forEach(x => x.tabIndex = isOn(x) ? 0 : -1);
  if (g.getAttribute('aria-orientation') !== 'vertical') {   /* лента шире окна: отмечаем, с какой стороны есть продолжение */
    const more = () => { g.toggleAttribute('data-more-left', g.scrollLeft > 2); g.toggleAttribute('data-more-right', g.scrollLeft + g.clientWidth < g.scrollWidth - 2); };
    g.addEventListener('scroll', more, { passive: true }); new ResizeObserver(more).observe(g); more();
  }
  g.addEventListener('click', e => { const t = e.target.closest('.hr-tab'); if (t && t.parentElement === g) selectTab(t); });
  g.addEventListener('keydown', e => { const ts = tabs(), i = ts.indexOf(document.activeElement); if (i < 0) return;
    const nx = (i + 1) % ts.length, pv = (i - 1 + ts.length) % ts.length, n = { ArrowRight: nx, ArrowDown: nx, ArrowLeft: pv, ArrowUp: pv, Home: 0, End: ts.length - 1 }[e.key];
    if (n != null) { e.preventDefault(); selectTab(ts[n], true); } });
}

/* ---------- Выпадающий фильтр ---------- */
const FILTER = 'details[data-hr-filter]';
function filterValue(f) {
  if (f.dataset.hrFilter === 'multiple') return $$('input[data-hr-option]:checked', f).map(i => i.value || i.dataset.hrOption);
  const b = $('button[data-hr-option][aria-pressed="true"]', f); return b ? (b.value || b.dataset.hrOption) : null;
}
function syncFilter(f) {
  const out = $('.hr-dropdown-value', f); if (!out) return;
  if (f.dataset.hrFilter === 'multiple') {
    const sel = $$('input[data-hr-option]:checked', f);
    out.textContent = sel.length === 1 ? sel[0].dataset.hrOption : sel.length > 1 ? `Выбрано ${sel.length}` : (f.dataset.allLabel || 'Все');
    f.classList.toggle('is-set', sel.length > 0);
  } else {
    const all = $$('button[data-hr-option]', f), cur = all.find(b => b.getAttribute('aria-pressed') === 'true') || all[0];
    if (cur) out.textContent = cur.dataset.hrOption;
    f.classList.toggle('is-set', !f.hasAttribute('data-plain') && !!cur && cur !== all[0]);   /* первый пункт считается значением по умолчанию; data-plain — без подсветки */
  }
}
/* Меню фильтра показывается в верхнем слое страницы и ставится по координатам кнопки.
   Так его не обрезает и не перекрывает ни один родитель (баннер, прилипающие вкладки, блок с прокруткой),
   а у края окна оно сдвигается внутрь или раскрывается вверх. */
function floatMenu(f) {
  const m = f.querySelector(':scope > .hr-dropdown-menu'); if (!m || !m.showPopover) return;
  const shown = () => { try { return m.matches(':popover-open'); } catch (e) { return false; } };
  if (!f.open) { if (shown()) m.hidePopover(); if (f._hrPlace) { removeEventListener('scroll', f._hrPlace, { capture: true }); removeEventListener('resize', f._hrPlace); f._hrPlace = null; } return; }
  m.setAttribute('popover', 'manual'); if (!shown()) m.showPopover();
  const anchor = f.closest('.hr-period-bar') || f.querySelector('summary'), right = !!f.closest('.hr-panel-tools, .hr-hero-tools');
  const place = () => { const r = anchor.getBoundingClientRect();
    if (f.hasAttribute('data-plain')) m.style.minWidth = m.classList.contains('hr-period-panel') ? '0' : Math.max(r.width, 120) + 'px';   /* в верхнем слое проценты считаются от окна, поэтому ширину задаём числом */
    const w = m.offsetWidth, h = m.offsetHeight, x = Math.max(8, Math.min(right ? r.right - w : r.left, innerWidth - w - 8)), up = r.bottom + 6 + h > innerHeight - 8 && r.top - 6 - h > 8;
    m.style.left = x + 'px'; m.style.top = (up ? r.top - 6 - h : r.bottom + 6) + 'px'; m.style.transformOrigin = `${up ? 'bottom' : 'top'} ${right ? 'right' : 'left'}`; };
  place(); let raf = 0; const follow = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (f.open) place(); }); };   /* не чаще раза за кадр */
  f._hrPlace = follow; addEventListener('scroll', follow, { capture: true, passive: true }); addEventListener('resize', follow);
}
function bindFiltersOnce() {
  document.addEventListener('toggle', e => { const f = e.target; if (!f.matches?.(FILTER)) return; floatMenu(f); if (f.open) $$(`${FILTER}[open]`).forEach(o => { if (o !== f) o.open = false; }); }, true);
  /* путь события берём из composedPath: обработчик внутри меню мог уже перерисовать его и убрать нажатую кнопку из документа,
     тогда contains(e.target) ошибочно считает нажатие внешним и закрывает меню */
  const closeOutside = e => { const path = e.composedPath ? e.composedPath() : []; $$(`${FILTER}[open]`).forEach(f => { if (!path.includes(f) && !f.contains(e.target)) f.open = false; }); };
  document.addEventListener('focusin', closeOutside);
  document.addEventListener('click', e => {
    closeOutside(e);
    const clear = e.target.closest('button[data-hr-clear]'), multi = clear?.closest(`${FILTER}[data-hr-filter="multiple"]`);
    if (multi) { $$('input[data-hr-option]:checked', multi).forEach(i => i.checked = false); syncFilter(multi); fire(multi, 'hr-filter', { values: [] }); return; }
    /* button[data-hr-all] — отметить все пункты (с поиском в меню — только найденные) */
    const allBtn = e.target.closest('button[data-hr-all]'), allIn = allBtn?.closest(`${FILTER}[data-hr-filter="multiple"]`);
    if (allIn) { $$('input[data-hr-option]', allIn).forEach(i => { if (!i.disabled && !i.closest('[hidden]')) i.checked = true; }); syncFilter(allIn); fire(allIn, 'hr-filter', { values: filterValue(allIn) }); return; }
    const opt = e.target.closest('button[data-hr-option]'), f = opt?.closest(FILTER); if (!f) return;
    $$('button[data-hr-option]', f).forEach(b => b.setAttribute('aria-pressed', String(b === opt)));
    syncFilter(f); f.open = false; $('summary', f).focus(); fire(f, 'hr-filter', { value: filterValue(f) });
  });
  document.addEventListener('change', e => { const f = e.target.closest?.(`${FILTER}[data-hr-filter="multiple"]`); if (f) { syncFilter(f); fire(f, 'hr-filter', { values: filterValue(f) }); } });
  /* поиск внутри меню фильтра: <input data-hr-search> скрывает неподходящие пункты */
  document.addEventListener('input', e => { if (!e.target.matches?.('[data-hr-search]')) return; const f = e.target.closest(FILTER), q = e.target.value.trim().toLowerCase(); if (!f) return;
    $$('.hr-dropdown-option:not([data-hr-clear]):not([data-hr-all])', f).forEach(o => o.hidden = !!q && !o.textContent.toLowerCase().includes(q)); });
  document.addEventListener('keydown', e => {
    const f = e.target.closest?.(`${FILTER}[open]`); if (!f) return;
    if (e.key === 'Escape') { e.preventDefault(); f.open = false; $('summary', f).focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = $$('[data-hr-search], button[data-hr-option], input[data-hr-option], button[data-hr-clear]', f).filter(x => !x.closest('[hidden]')), i = items.indexOf(document.activeElement);
    e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
  });
}

/* ---------- Селект: системное меню браузера заменяется выпадающим списком системы ----------
   <select class="hr-select"> остаётся в разметке и хранит значение (value, событие change работают как обычно),
   но прячется; рядом ставится .hr-dropdown с теми же пунктами. data-native оставляет родной селект. */
function enhanceSelects(root = document) {
  $$('select.hr-select:not([data-native]):not([data-enhanced])', root).forEach(sel => {
    sel.dataset.enhanced = '1'; sel.hidden = true;
    const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])), name = sel.dataset.label || '', aria = sel.getAttribute('aria-label') || name;
    const d = document.createElement('details'); d.className = 'hr-dropdown'; d.dataset.hrFilter = 'single'; d.setAttribute('data-plain', '');
    d.innerHTML = `<summary>${name ? `<span class="hr-dropdown-label">${esc(name)}</span>` : aria ? `<span class="sr-only">${esc(aria)}: </span>` : ''}<strong class="hr-dropdown-value"></strong></summary><div class="hr-dropdown-menu">` +
      [...sel.options].map(o => `<button type="button" class="hr-dropdown-option" data-hr-option="${esc(o.textContent.trim())}" value="${esc(o.value)}" aria-pressed="${o.selected}"${o.disabled ? ' disabled' : ''}>${esc(o.textContent.trim())}</button>`).join('') + '</div>';
    sel.after(d); syncFilter(d);
    d.addEventListener('hr-filter', e => { sel.value = e.detail.value; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  });
}

/* ---------- Диалоги ---------- */
function bindDialogsOnce() {
  document.addEventListener('click', e => {
    const op = e.target.closest('[data-hr-open]'); if (op) { const d = $(op.dataset.hrOpen); if (d?.showModal) { e.preventDefault(); d.showModal(); } return; }
    const cl = e.target.closest('[data-hr-close]'); if (cl) { cl.closest('dialog')?.close(); return; }
    if (e.target.matches?.('dialog.hr-dialog, dialog.hr-drawer')) e.target.close();   /* клик по фону */
  });
}

/* ---------- Тема ---------- */
function toggleTheme(btn) {
  const root = document.documentElement, dark = root.dataset.theme !== 'light';
  const apply = () => { root.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('hr-theme', root.dataset.theme); } catch (e) {} fire(document, 'hr-theme', root.dataset.theme); };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || !btn) return apply();
  const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(apply).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] }, { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' }));
}

/* ---------- Уведомление ---------- */
let toastTimer;
function toast(text) {
  const n = $('.hr-toast') || Object.assign(document.body.appendChild(document.createElement('div')), { className: 'hr-toast' });
  n.setAttribute('role', 'status'); n.textContent = text; n.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => n.classList.remove('on'), 2200);
}

/* ---------- Таблицы ---------- */
function bindTableScroll(box) {
  if (!box || box.dataset.scrollBound) return; box.dataset.scrollBound = '1';
  const upd = () => { const first = box.querySelector('thead th:first-child'); if (first) box.style.setProperty('--hr-sticky-w', first.offsetWidth + 'px');
    if (!box.closest('.hr-drawer-body')) { const n = box.querySelectorAll('tbody tr').length; if (!box.hasAttribute('data-fit') || box.dataset.fit === 'auto') { if (n > 0 && n <= 15) box.dataset.fit = 'auto'; else box.removeAttribute('data-fit'); } }   /* короткая таблица (до 15 строк) показывается целиком */
    box.toggleAttribute('data-scrolled', box.scrollLeft > 1); box.toggleAttribute('data-more-right', box.scrollLeft + box.clientWidth < box.scrollWidth - 1); };
  box.addEventListener('scroll', upd, { passive: true }); new ResizeObserver(upd).observe(box); new MutationObserver(upd).observe(box, { childList: true, subtree: true }); upd();
}
function bindCrosshair(t) {
  if (!t || t.dataset.crossBound) return; t.dataset.crossBound = '1'; let col = -1;
  const set = i => { if (i === col) return; $$('.is-col', t).forEach(c => c.classList.remove('is-col')); col = i; if (i > 0) $$(`tr > :nth-child(${i + 1})`, t).forEach(c => c.classList.add('is-col')); };
  t.addEventListener('pointerover', e => { const c = e.target.closest('td, th'); if (c && t.contains(c)) set(c.cellIndex); });
  t.addEventListener('pointerleave', () => set(-1));
}

/* ---------- Дерево оргструктуры: вложенные чекбоксы с поиском ----------
   HRUI.tree(контейнер, { nodes: [{ id, label, note, count, own, children: [...] }], selected: [id листьев], expanded: [id], search: true, placeholder, onChange({ ids, labels }) })
   Отметка узла отмечает все его листья; частично выбранный узел показан чертой. Пустой выбор = без ограничения.
   note — приглушённая подпись после названия (тип узла: «Юнит», «Отдел»); own: true — у узла с детьми есть и свои записи, тогда его id
   тоже входит в выбор вместе с листьями (юнит, к которому сотрудники приписаны напрямую). expanded по умолчанию — все узлы первого уровня;
   [] — всё свёрнуто. Метод expanded() отдаёт раскрытые узлы, чтобы пересоздать дерево с тем же раскрытием. */
const escHtml = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function tree(host, o) {
  host = typeof host === 'string' ? $(host) : host;
  const sel = new Set(o.selected || []), open = new Set(o.expanded || o.nodes.map(n => n.id)); let q = '';
  const leaves = n => n.children?.length ? [...(n.own ? [n.id] : []), ...n.children.flatMap(leaves)] : [n.id];
  const state = n => { const ls = leaves(n), k = ls.filter(id => sel.has(id)).length; return !k ? 0 : k === ls.length ? 2 : 1; };
  const match = n => !q || n.label.toLowerCase().includes(q) || (n.children || []).some(match);
  const find = (id, list = o.nodes) => { for (const n of list) { if (String(n.id) === String(id)) return n; const c = n.children && find(id, n.children); if (c) return c; } return null; };
  /* подписи выбора: если выбраны все листья узла, называется сам узел */
  const labels = (list = o.nodes) => list.flatMap(n => { const st = state(n); return st === 2 ? [n.label] : st === 1 ? labels(n.children) : []; });
  const node = n => { if (!match(n)) return ''; const kids = !!n.children?.length, st = state(n), exp = q ? true : open.has(n.id);
    return `<div class="hr-tree-node" role="treeitem"${kids ? ` aria-expanded="${exp}"` : ''}><div class="hr-tree-row">${kids ? `<button type="button" class="hr-tree-toggle" data-t="${escHtml(n.id)}" aria-expanded="${exp}" aria-label="${exp ? 'Свернуть' : 'Развернуть'}: ${escHtml(n.label)}"></button>` : '<span class="hr-tree-toggle" aria-hidden="true"></span>'}` +
      `<label class="hr-org-option"><input type="checkbox" data-id="${escHtml(n.id)}"${st === 2 ? ' checked' : ''}${st === 1 ? ' data-ind' : ''}><span>${escHtml(n.label)}${n.note ? ` <span class="hr-tree-note">${escHtml(n.note)}</span>` : ''}</span>${n.count != null ? `<span class="hr-meta">${escHtml(n.count)}</span>` : ''}</label></div>` +
      (kids && exp ? `<div class="hr-tree-children" role="group">${n.children.map(node).join('')}</div>` : '') + '</div>'; };
  host.innerHTML = (o.search === false ? '' : `<input class="hr-org-search" type="search" placeholder="${escHtml(o.placeholder || 'Найти')}" aria-label="${escHtml(o.placeholder || 'Найти в списке')}">`) +
    `<div class="hr-org-filter-actions"><button class="hr-help-link" type="button" data-all>Выбрать все</button><button class="hr-help-link" type="button" data-none>Очистить</button></div><div class="hr-tree" role="tree"></div>`;
  const list = $('.hr-tree', host);
  const draw = keep => { list.innerHTML = o.nodes.map(node).join('') || '<p class="hr-meta">Ничего не найдено</p>'; $$('input[data-ind]', list).forEach(i => i.indeterminate = true);
    if (keep) list.querySelector(keep)?.focus(); };
  const emit = () => o.onChange && o.onChange({ ids: [...sel], labels: labels() });
  list.addEventListener('change', e => { const n = find(e.target.dataset.id); if (!n) return; leaves(n).forEach(id => e.target.checked ? sel.add(id) : sel.delete(id)); draw(`input[data-id="${CSS.escape(String(n.id))}"]`); emit(); });
  list.addEventListener('click', e => { const t = e.target.closest('button.hr-tree-toggle'); if (!t) return; const id = find(t.dataset.t).id; open.has(id) ? open.delete(id) : open.add(id); draw(`button[data-t="${CSS.escape(String(id))}"]`); });
  host.addEventListener('input', e => { if (e.target.matches('.hr-org-search')) { q = e.target.value.trim().toLowerCase(); draw(); } });
  host.addEventListener('click', e => { if (e.target.closest('[data-all]')) { o.nodes.flatMap(leaves).forEach(id => sel.add(id)); draw(); emit(); } else if (e.target.closest('[data-none]')) { sel.clear(); draw(); emit(); } });
  draw();
  return { get: () => [...sel], labels, expanded: () => [...open], set(ids) { sel.clear(); ids.forEach(id => sel.add(id)); draw(); emit(); }, clear() { sel.clear(); draw(); emit(); }, remove(label) { const drop = l => l.forEach(n => { if (n.label === label && state(n) === 2) leaves(n).forEach(id => sel.delete(id)); else if (n.children) drop(n.children); }); drop(o.nodes); draw(); emit(); } };
}

/* ---------- Детализация: панель со стеком экранов ----------
   Один диалог на страницу, в нём цепочка экранов: список → карточка → связанная карточка.
   HRUI.detail.open(экран)  — открыть панель с первого экрана (стек сбрасывается)
   HRUI.detail.push(экран)  — перейти глубже из текущего экрана (появляются «Назад» и крошки)
   HRUI.detail.back()       — на шаг назад; на первом экране закрывает панель
   HRUI.detail.close()      — закрыть; фокус возвращается на элемент, с которого открывали
   Экран: { title, eyebrow, sub, size: 'screen' | 'panel', html, render(body, api) }; готовые экраны собирают HRUI.detail.list и HRUI.detail.card
   html вставляется как есть: значения из данных экранируй. В render навешиваются клики, которые зовут push.
   Клавиши: Escape закрывает, Alt+← — назад. Прокрутка каждого экрана запоминается и возвращается при «Назад». */
const detail = (() => {
  let dlg = null, stack = [], opener = null; let screenEnd = null;
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const el = s => dlg.querySelector(s);
  function ensure() {
    if (dlg) return;
    dlg = document.createElement('dialog'); dlg.className = 'hr-drawer'; dlg.setAttribute('aria-labelledby', 'hr-detail-title');
    dlg.innerHTML = `<div class="hr-drawer-head"><div><nav class="hr-drawer-crumbs" aria-label="Путь" hidden></nav><div class="hr-eyebrow" hidden></div><h2 class="hr-section-title" id="hr-detail-title" tabindex="-1"></h2><p class="hr-muted"></p></div>` +
      `<div class="hr-drawer-nav"><button class="hr-button" type="button" data-detail-back hidden>${BACK}Назад</button><button class="hr-icon-button" type="button" data-detail-close aria-label="Закрыть">${X}</button></div></div><div class="hr-drawer-body"></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => {
      if (e.target.closest('[data-detail-back]')) return api.back();
      if (e.target.closest('[data-detail-close]')) return api.close();
      const c = e.target.closest('[data-crumb]'); if (c) { stack.length = +c.dataset.crumb + 1; draw(); }
    });
    dlg.addEventListener('keydown', e => { if (e.altKey && e.key === 'ArrowLeft' && stack.length > 1) { e.preventDefault(); api.back(); } });
    dlg.addEventListener('close', () => { screenEnd?.abort(); screenEnd = null; stack = []; el('.hr-drawer-body').innerHTML = ''; if (opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; });
  }
  function draw() {
    const v = stack.at(-1), body = el('.hr-drawer-body'), eb = el('.hr-eyebrow'), cr = el('.hr-drawer-crumbs');
    dlg.dataset.size = { wide: 'screen', full: 'screen', panel: '' }[v.size] ?? (v.size || '');   /* 'screen' — большой лист, 'panel' или пусто — узкая панель справа */
    eb.textContent = v.eyebrow || ''; eb.hidden = !v.eyebrow;
    el('.hr-section-title').textContent = v.title || ''; el('.hr-drawer-head .hr-muted').textContent = v.sub || ''; el('.hr-drawer-head .hr-muted').hidden = !v.sub;
    el('[data-detail-back]').hidden = stack.length < 2;
    cr.hidden = stack.length < 2;
    cr.innerHTML = stack.slice(0, -1).map((s, i) => `<button type="button" class="hr-help-link" data-crumb="${i}">${escHtml(s.title)}</button><span aria-hidden="true">›</span>`).join('');
    /* Контейнер панели один на все экраны, поэтому обработчики, которые экран вешает на него при отрисовке,
       живут только до следующего экрана: иначе на цепочке «список → список → карточка» срабатывают обработчики прежних экранов. */
    screenEnd?.abort(); screenEnd = new AbortController(); const signal = screenEnd.signal, add = EventTarget.prototype.addEventListener;
    body.innerHTML = v.html || '';
    if (v.render) { body.addEventListener = (t, f, o) => add.call(body, t, f, typeof o === 'object' && o ? { ...o, signal } : { capture: !!o, signal });
      try { v.render(body, api, signal); } finally { delete body.addEventListener; } }
    refresh(body); const sc = v.scroll || []; body.scrollTop = sc[0] || 0; $$('.hr-table-scroll', body).forEach((t, i) => t.scrollTop = sc[i + 1] || 0);
    el('.hr-section-title').focus({ preventScroll: true });   /* фокус на заголовке нового экрана: с клавиатуры понятно, где ты */
  }
  const api = {
    open(view) { ensure(); if (!dlg.open) opener = document.activeElement; stack = [view]; draw(); if (!dlg.open) dlg.showModal(); },
    push(view) { if (!dlg?.open) return api.open(view); const b = el('.hr-drawer-body'); stack.at(-1).scroll = [b.scrollTop, ...$$('.hr-table-scroll', b).map(t => t.scrollTop)]; stack.push(view); draw(); },
    back() { if (stack.length > 1) { stack.pop(); draw(); } else api.close(); },
    close() { if (dlg?.open) dlg.close(); },
    get depth() { return stack.length; },
  };
  return api;
})();

/* ---------- Детализация: два готовых экрана — список элементов и карточка элемента ----------
   Экраны описываются данными, разметку собирает библиотека из компонентов системы.

   HRUI.detail.list({ title, eyebrow, sub, size, columns, rows, search, searchKeys, filters, sortBy, sortDir, pageSize, actions, onOpen, empty })  → экран-список
     searchKeys: ['поле', …] — поля строки, по которым поиск ищет дополнительно к показанным столбцам
     filters: [{ key, label, options, all }] — выпадающие фильтры над списком по значению поля (варианты берутся из данных)
     sortBy, sortDir (1 | -1) — начальная сортировка; pageSize — строк на странице (по умолчанию 100, если строк больше 200; 0 — без страниц)
     row._tone: 'bad' | 'warn' | 'good' — подсветить строку целиком (работает и в блоке table карточки)
     columns: [{ key, title, type, sort, format, width }]; rows: [{ ключ: значение }]
     Типы столбцов (что может стоять в ячейке):
       title    — название элемента: строка или { text, note, path }; если задан onOpen, это ссылка на карточку
       text     — текст, переносится по словам            number  — число справа, сортируется
       date     — дата одной строкой                       badge   — статус: строка или { text, tone }
       delta    — изменение: число или { value, tone, suffix }
       progress — полоса: { value, target, max, text }    trend   — мини-линия: массив чисел
       share    — состав: [{ name, value }]                tags    — метки: массив строк
       events   — события с датой: [{ date, title, text, color }]
     onOpen(row) возвращает экран карточки (обычно HRUI.detail.card(...)); он откроется следующим шагом.

   HRUI.detail.card({ title, eyebrow, sub, size, status, path, tags, blocks })  → экран-карточка
     blocks — что может быть в карточке, сверху вниз:
       { type: 'fields',   items: [{ label, value, open }] }                 — поля; open() → экран связанного элемента
       { type: 'kpis',     items: [{ label, value, sub, delta, tone, series }] } — ключевые числа
       { type: 'rows',     items: [{ label, value, tone }] }                 — строки «название — значение»
       { type: 'progress', items: [{ label, value, target, max, text }] }    — полосы с целью
       { type: 'chart',    chart: 'line' | 'bars' | …, options }             — любой график HRChart
       { type: 'timeline', items: [{ date, title, text, color }] }           — события
       { type: 'table',    columns, rows, onOpen }                           — вложенная таблица (те же типы столбцов)
       { type: 'links',    items: [{ label, note, badge, open }] }           — связанные элементы
       { type: 'text',     text }                                            — пояснение
     У любого блока: title — заголовок, help — селектор диалога «Как считать». */
(() => {
  const e = escHtml, C = () => window.HRChart?.cell, nfmt = v => typeof v === 'number' ? v.toLocaleString('ru-RU') : String(v ?? '—');
  const badge = v => v == null || v === '' ? '' : `<span class="hr-badge"${v.tone ? ` data-tone="${e(v.tone)}"` : ''}>${e(v.text ?? v)}</span>`;
  /* события — компонент «Таймлайн» (.hr-timeline); в ячейке списка его плотный вариант */
  const events = (list, compact) => list?.length ? `<div class="hr-timeline"${compact ? ' data-compact' : ''}>${list.map(x => `<div class="hr-timeline-item"${x.color && window.HRChart ? ` style="--c:${HRChart.color(x.color)}"` : ''}><div class="hr-timeline-date">${e(x.date)}</div><div class="hr-timeline-title">${e(x.title)}</div>${x.text ? `<div class="hr-timeline-text">${e(x.text)}</div>` : ''}</div>`).join('')}</div>` : '<span class="hr-meta">—</span>';
  const LEFT = new Set(['title', 'text', 'events', 'tags', 'share', 'trend', 'progress', 'badge', 'date']);
  function cellHtml(col, row, link) {
    const v = row[col.key], f = col.format || nfmt;
    if (v == null && col.type !== 'title') return '<span class="hr-meta">—</span>';
    switch (col.type) {
      case 'title': { const t = typeof v === 'object' && v ? v : { text: v };
        return `<div class="hr-cell-stack">${link != null ? `<button type="button" class="hr-link" data-open="${link}">${e(t.text)}</button>` : `<span class="hr-cell-main">${e(t.text)}</span>`}${t.note ? `<span class="hr-cell-note">${e(t.note)}</span>` : ''}${t.path ? `<span class="hr-path">${e(t.path)}</span>` : ''}</div>`; }
      case 'number': return f(v);
      case 'badge': return badge(v);
      case 'delta': { const d = typeof v === 'object' ? v : { value: v }; return C() ? C().delta({ value: d.value, tone: d.tone ?? (d.value > 0 ? 'good' : d.value < 0 ? 'bad' : ''), suffix: d.suffix }) : f(d.value); }
      case 'progress': return `<div class="hr-cell-stack" style="width:100%">${C() ? C().progress(v.value, { max: v.max, target: v.target }) : ''}<span class="hr-cell-note">${e(v.text ?? f(v.value))}</span></div>`;
      case 'trend': return C() ? C().trend(v, { color: col.color }) : '';
      case 'share': return C() ? C().share(v) : '';
      case 'tags': return `<div class="hr-chips">${v.map(t => `<span class="hr-badge">${e(t)}</span>`).join('')}</div>`;
      case 'events': return events(v, true);
      default: return e(col.format ? f(v) : v);
    }
  }
  /* дата «ДД.ММ.ГГГГ» сортируется по календарю, а не как строка */
  const dateKey = v => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(String(v)); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : Date.parse(v) || 0; };
  const sortVal = (col, row) => { const v = row[col.key]; if (col.sortValue) return col.sortValue(row); if (v == null) return -Infinity; if (col.type === 'date') return dateKey(v);
    return col.type === 'title' ? String(v.text ?? v) : col.type === 'delta' || col.type === 'progress' ? (v.value ?? v) : col.type === 'badge' ? String(v.text ?? v) : col.type === 'trend' ? v.at(-1) : v; };
  const canSort = c => c.sort !== false && ['title', 'text', 'number', 'date', 'badge', 'delta', 'progress'].includes(c.type || 'text');
  function tableHtml(columns, rows, opens, st) {
    return `<table class="hr-table hr-table-detail"><thead><tr>${columns.map((c, i) => { const s = st && canSort(c), on = st && st.key === c.key;
      return `<th scope="col"${LEFT.has(c.type || 'text') ? '' : ' class="hr-num"'}${c.width ? ` style="min-width:${+c.width}px"` : ''}${on ? ` aria-sort="${st.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${s ? `<button type="button" data-sort="${i}">${e(c.title)}</button>` : e(c.title)}</th>`; }).join('')}</tr></thead><tbody>` +
      rows.map(r => `<tr${r._tone ? ` data-tone="${e(r._tone)}"` : ''}>${columns.map((c, i) => { const tag = i ? 'td' : 'th scope="row"'; return `<${tag}${LEFT.has(c.type || 'text') ? '' : ' class="hr-num"'}>${cellHtml(c, r, c.type === 'title' && opens ? opens(r) : null)}</${i ? 'td' : 'th'}>`; }).join('')}</tr>`).join('') + '</tbody></table>';
  }
  const searchText = (columns, r, extra) => [...columns.map(c => c.key), ...(extra || [])].map(k => { const v = r[k]; return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v; }).join(' ').toLowerCase();
  const plain = v => v == null ? '' : typeof v === 'object' ? String(v.text ?? v.value ?? '') : String(v);

  detail.list = spec => ({ title: spec.title, eyebrow: spec.eyebrow, size: spec.size || 'screen', sub: spec.sub ?? `${spec.rows.length.toLocaleString('ru-RU')} записей`,
    html: `<div class="hr-table-tools">${spec.search === false ? '' : `<input class="hr-input" data-q type="search" placeholder="${e(spec.placeholder || 'Найти в списке')}" aria-label="Поиск в списке" style="flex:1;min-width:160px">`}` +
      (spec.filters || []).map((f, i) => { const col = spec.columns.find(c => c.key === f.key), opts = f.options || [...new Set(spec.rows.map(r => plain(r[f.key])).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'ru', { numeric: true }));
        return `<select class="hr-select" data-f="${i}" data-label="${e(f.label || col?.title || '')}"><option value="">${e(f.all || 'Все')}</option>${opts.map(v => `<option value="${e(v)}">${e(v)}</option>`).join('')}</select>`; }).join('') +
      `<span class="hr-meta" data-count></span>${(spec.actions || []).map((a, i) => `<button class="hr-button" type="button" data-act="${i}">${e(a.label)}</button>`).join('')}</div><div class="hr-table-scroll" data-list></div><div class="hr-pager" data-pager hidden></div>`,
    render(body, api) {
      /* длинный список выводится страницами: pageSize (по умолчанию 100, если строк больше 200); pageSize: 0 — всё сразу */
      const size = spec.pageSize ?? (spec.rows.length > 200 ? 100 : 0), ru = n => n.toLocaleString('ru-RU');
      const st = { key: spec.sortBy ?? null, dir: spec.sortDir ?? -1, q: '', page: 0, f: (spec.filters || []).map(() => '') }, box = body.querySelector('[data-list]'), cnt = body.querySelector('[data-count]'), pager = body.querySelector('[data-pager]');
      const texts = new Map(), text = r => { let t = texts.get(r); if (t == null) texts.set(r, t = searchText(spec.columns, r, spec.searchKeys)); return t; };   /* строка поиска считается один раз */
      let shown = [], view = [];
      const draw = () => { const col = spec.columns.find(c => c.key === st.key);
        shown = spec.rows.filter(r => (!st.q || text(r).includes(st.q)) && st.f.every((v, i) => !v || plain(r[spec.filters[i].key]) === v));
        if (col) shown = [...shown].sort((a, b) => { const x = sortVal(col, a), y = sortVal(col, b); return (typeof x === 'string' ? x.localeCompare(y, 'ru', { numeric: true }) : x - y) * st.dir; });
        const pages = size ? Math.max(1, Math.ceil(shown.length / size)) : 1; st.page = Math.min(st.page, pages - 1);
        view = size ? shown.slice(st.page * size, st.page * size + size) : shown;
        cnt.textContent = shown.length !== spec.rows.length ? `Показано ${ru(shown.length)} из ${ru(spec.rows.length)}` : '';
        box.innerHTML = shown.length ? tableHtml(spec.columns, view, spec.onOpen ? r => view.indexOf(r) : null, st)
          : `<div class="hr-empty" data-compact style="margin:12px"><b>${e(spec.empty?.title || 'Ничего не найдено')}</b><p>${e(spec.empty?.text || 'Проверьте написание или очистите поиск.')}</p></div>`;
        pager.hidden = pages < 2;
        if (pages > 1) pager.innerHTML = `<span>${ru(st.page * size + 1)}–${ru(Math.min(shown.length, (st.page + 1) * size))} из ${ru(shown.length)}</span><span class="hr-row"><button class="hr-button" type="button" data-page="-1"${st.page ? '' : ' disabled'}>Назад</button><button class="hr-button" type="button" data-page="1"${st.page < pages - 1 ? '' : ' disabled'}>Дальше</button></span>`;
        refresh(body); };
      body.addEventListener('input', ev => { if (ev.target.matches('[data-q]')) { st.q = ev.target.value.trim().toLowerCase(); st.page = 0; draw(); } });
      body.addEventListener('change', ev => { const f = ev.target.closest?.('select[data-f]'); if (f) { st.f[+f.dataset.f] = f.value; st.page = 0; draw(); } });
      body.addEventListener('click', ev => {
        const s = ev.target.closest('[data-sort]'); if (s) { const c = spec.columns[+s.dataset.sort]; st.dir = st.key === c.key ? -st.dir : (c.type === 'number' || c.type === 'delta' || c.type === 'progress' || c.type === 'date' ? -1 : 1); st.key = c.key; st.page = 0; draw(); box.querySelector(`[data-sort="${s.dataset.sort}"]`)?.focus(); return; }
        const pg = ev.target.closest('[data-page]'); if (pg) { st.page += +pg.dataset.page; draw(); box.scrollTop = 0; body.scrollTop = 0; (pager.querySelector(`[data-page="${pg.dataset.page}"]:not(:disabled)`) || pager.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true }); return; }
        const o = ev.target.closest('[data-open]'); if (o && spec.onOpen) { const next = spec.onOpen(view[+o.dataset.open]); if (next) api.push(next); return; }
        const a = ev.target.closest('[data-act]'); if (a) spec.actions[+a.dataset.act].onClick(shown);   /* действие получает весь найденный список, а не одну страницу */
      });
      draw();
    } });

  detail.card = spec => {
    const opens = [], charts = [], tables = [];
    const link = (text, open) => open ? `<button type="button" class="hr-link" data-open="${opens.push(open) - 1}">${e(text)}</button>` : e(text);
    const head = b => b.title || b.help ? `<div class="hr-detail-head"><h3>${e(b.title || '')}</h3>${b.help ? `<button class="hr-help-link" type="button" data-hr-open="${e(b.help)}">Как считать</button>` : ''}</div>` : '';
    const block = b => { switch (b.type) {
      case 'fields': return `<dl class="hr-fields">${b.items.map(i => `<div><dt>${e(i.label)}</dt><dd>${link(i.value ?? '—', i.open)}</dd></div>`).join('')}</dl>`;
      case 'kpis': return `<div class="hr-kpi-grid">${b.items.map((i, k) => `<article class="hr-kpi" data-series="${i.series || k + 1}"${i.tone ? ` data-tone="${e(i.tone)}"` : ''} style="min-height:0"><span class="hr-kpi-label">${e(i.label)}</span><strong class="hr-kpi-value">${e(i.value)}</strong>${i.sub ? `<span class="hr-kpi-sub">${e(i.sub)}</span>` : ''}${i.delta ? `<div class="hr-kpi-deltas"><span>${e(i.delta)}</span></div>` : ''}</article>`).join('')}</div>`;
      case 'rows': return `<div class="hr-rows">${b.items.map(i => `<div${i.tone ? ` data-tone="${e(i.tone)}"` : ''}><span>${e(i.label)}</span><span>${link(i.value ?? '—', i.open)}</span></div>`).join('')}</div>`;
      case 'progress': return `<div class="hr-rows">${b.items.map(i => `<div><span>${e(i.label)}</span><span class="hr-cell-stack">${C() ? C().progress(i.value, { max: i.max, target: i.target }) : ''}<span class="hr-cell-note">${e(i.text ?? nfmt(i.value))}</span></span></div>`).join('')}</div>`;
      case 'chart': return `<div data-chart="${charts.push(b) - 1}"></div>`;
      case 'timeline': return events(b.items);
      case 'table': return `<div class="hr-table-scroll" data-table="${tables.push(b) - 1}">${tableHtml(b.columns, b.rows, b.onOpen ? r => opens.push(() => b.onOpen(r)) - 1 : null)}</div>`;
      case 'links': return `<div>${b.items.map(i => `<button type="button" class="hr-person" data-open="${opens.push(i.open) - 1}"><span class="hr-avatar">${e(String(i.label).replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2))}</span><span><b>${e(i.label)}</b>${i.note ? `<small>${e(i.note)}</small>` : ''}</span>${i.badge ? badge(i.badge) : '<span aria-hidden="true">→</span>'}</button>`).join('')}</div>`;
      case 'text': return `<p class="hr-muted" style="margin:0">${e(b.text)}</p>`;
      default: return ''; } };
    const top = (spec.status || spec.tags?.length ? `<div class="hr-chips" style="margin-bottom:8px">${badge(spec.status)}${(spec.tags || []).map(t => `<span class="hr-badge">${e(t)}</span>`).join('')}</div>` : '') + (spec.path ? `<p class="hr-path" style="margin:0 0 16px">${e(spec.path)}</p>` : '');
    const html = top + spec.blocks.map(b => `<section class="hr-detail-block">${head(b)}${block(b)}</section>`).join('');
    return { title: spec.title, eyebrow: spec.eyebrow, sub: spec.sub, size: spec.size || 'screen', html,
      render(body, api) {
        if (window.HRChart) body.querySelectorAll('[data-chart]').forEach(h => { const b = charts[+h.dataset.chart]; HRChart[b.chart || 'line'](h, { height: 's', ...b.options }); });
        body.addEventListener('click', ev => { const o = ev.target.closest('[data-open]'); if (!o) return; const next = opens[+o.dataset.open]?.(); if (next) api.push(next); });
      } };
  };
})();

/* ---------- Временной фильтр ----------
   В шапке — одна строка: две стрелки «предыдущий / следующий период» и кнопка с выбранным периодом.
   Кнопка раскрывает панель, где период выбирается одним нажатием в сетке (панель остаётся открытой, пока не нажать мимо или Escape): годы строками (свежие сверху), кварталы или месяцы столбцами.

   HRUI.period(контейнер, { modes, mode, min, max, partial, fiscalStart, basis, presets, inline, onChange })
     modes       — виды выбора и их порядок: 'quarter', 'year', 'month', 'range', 'dates' (по умолчанию все эти) и 'all' — «Весь период» (подпись — allLabel)
     rangeStep   — 'quarter': вид «Диапазон» выбирается целыми кварталами (по умолчанию месяцами). Кварталами диапазон задаётся в сетке двумя нажатиями: начало, затем конец
                   Вид «Диапазон» (месяцами) задаётся двумя способами, переключатель «Ползунок / Даты» в панели: ползунок или конкретные даты «С — По» в двух полях
     rangeViews  — какие способы доступны в «Диапазоне»: ['slider', 'dates'] (по умолчанию оба) или один из них, тогда переключателя нет
     sliderScale — масштаб ползунка при открытии: 'recent' (последние N лет, по умолчанию) или 'all' (вся история); sliderYears — N (по умолчанию 3); sliderScales — доступные масштабы, ['recent', 'all'] по умолчанию, при одном переключателя нет. Переключатель «Последние N лет / Вся история» показывается, только если история длиннее N лет
     dateStep    — точность дат в способе «Даты»: 'month' (по умолчанию, поля выбора месяца — для отчётов, которые считаются помесячно) или 'day' (поля даты, onChange получает точные дни from и to)
     mode        — вид при открытии (по умолчанию первый из modes)
     min/max     — первый и последний месяц с данными, 'ГГГГ-ММ'; за их пределами выбор недоступен
     partial     — true, если последний месяц ещё не закончился: периоды с ним помечаются как неполные
     fiscalStart — номер первого месяца финансового года (например 10 — октябрь): в видах «Год» и «Квартал»
                   появляется выбор «Календарный / Финансовый». Финансовый год подписывается «ФГ 2025/2026»
     basis       — 'calendar' (по умолчанию) или 'fiscal'
     presets     — быстрые периоды: [{ label, months }] (последние N месяцев) или { label, all: true } — весь период (работает при любом наборе видов)
     inline      — true: панель выбора показана сразу, без кнопки (для боковой панели фильтров)
     onChange({ mode, basis, from, to, label, partial }) — from и to в виде 'ГГГГ-ММ-ДД'; то же приходит событием hr-period
   Возвращает { get(), set({ mode, basis, year, quarter, month, from, to }), step(±1) }. */
function period(host, o = {}) {
  host = typeof host === 'string' ? $(host) : host;
  const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], ROMAN = ['I', 'II', 'III', 'IV'];
  const NAMES = { quarter: 'Квартал', year: 'Год', month: 'Месяц', range: 'Диапазон', dates: 'Даты', all: o.allLabel || 'Весь период' };
  const byQ = o.rangeStep === 'quarter';   /* диапазон выбирается целыми кварталами */
  const modes = (o.modes || ['quarter', 'year', 'month', 'range', 'dates']).filter(m => NAMES[m]);
  const ym = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; }, p2 = n => String(n).padStart(2, '0');
  const now = new Date(), lo = ym(o.min || `${now.getFullYear() - 1}-01`), hi = Math.max(lo, ym(o.max || `${now.getFullYear()}-${p2(now.getMonth() + 1)}`));
  const Y = i => Math.floor(i / 12), M = i => i % 12, first = i => `${Y(i)}-${p2(M(i) + 1)}-01`, last = i => `${Y(i)}-${p2(M(i) + 1)}-${p2(new Date(Y(i), M(i) + 1, 0).getDate())}`;
  const clamp = i => Math.max(lo, Math.min(hi, i)), ml = i => `${MON[M(i)]} ${Y(i)}`, dl = d => d.split('-').reverse().join('.');
  const s0 = o.fiscalStart >= 2 && o.fiscalStart <= 12 ? o.fiscalStart - 1 : 0, hasFiscal = s0 > 0;
  const rviews = (o.rangeViews || ['slider', 'dates']).filter(v => v === 'slider' || v === 'dates'), dayStep = o.dateStep === 'day';   /* способы задать диапазон и точность дат */
  /* масштаб ползунка: последние N лет или вся история; переключатель появляется, только если история длиннее N лет */
  const sYears = o.sliderYears || 3, sScales = (o.sliderScales || ['recent', 'all']).filter(v => v === 'recent' || v === 'all'), longHist = hi - lo + 1 > sYears * 12;
  const yearsWord = n => n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'года' : 'лет';
  const st = { sw: sScales.includes(o.sliderScale) ? o.sliderScale : sScales[0] || 'all', rv: rviews[0] || 'slider', mode: modes.includes(o.mode) ? o.mode : modes[0], basis: hasFiscal && o.basis === 'fiscal' ? 'fiscal' : 'calendar', py: 0, q: 0, month: hi, a: Math.max(lo, hi - 5), b: hi, d1: first(Math.max(lo, hi - 2)), d2: last(hi) };
  const shift = () => st.basis === 'fiscal' ? s0 : 0, pyOf = i => Math.floor((i - shift()) / 12), pyStart = y => y * 12 + shift();
  const pyLabel = y => st.basis === 'fiscal' ? `ФГ ${Y(pyStart(y))}/${Y(pyStart(y)) + 1}` : String(y);
  const desc = (from, to) => { const out = []; for (let y = to; y >= from; y--) out.push(y); return out; };   /* свежие сверху */
  const anchor = i => { st.py = pyOf(i); st.q = Math.floor((i - pyStart(st.py)) / 3); };
  anchor(hi);
  /* [начало, конец, подпись, обрезан ли границами данных] */
  const span = () => { switch (st.mode) {
    case 'year': { const a = pyStart(st.py); return [clamp(a), clamp(a + 11), pyLabel(st.py), a < lo || a + 11 > hi]; }
    case 'quarter': { const a = pyStart(st.py) + st.q * 3; return [clamp(a), clamp(a + 2), `${ROMAN[st.q]} кв. ${pyLabel(st.py)}`, a < lo || a + 2 > hi]; }
    case 'month': return [st.month, st.month, ml(st.month), false];
    case 'range': return [st.a, st.b, rangeLabel(), false];
    case 'all': return [lo, hi, o.allLabel || 'Весь период', false];
    default: return null; } };
  const ql = i => { const y = pyOf(i); return `${ROMAN[Math.floor((i - pyStart(y)) / 3)]} кв. ${pyLabel(y)}`; };
  const rangeLabel = () => byQ ? (st.b - st.a <= 2 ? ql(st.a) : `${ql(st.a)} — ${ql(st.b)}`) : st.a === st.b ? ml(st.a) : `${ml(st.a)} — ${ml(st.b)}`;
  const sLo = () => longHist && st.sw === 'recent' ? hi - sYears * 12 + 1 : lo;   /* левый край ползунка */
  const dayRange = () => st.mode === 'range' && !byQ && dayStep && st.rv === 'dates';
  const value = () => { if (dayRange()) return { mode: 'range', basis: 'calendar', from: st.d1, to: st.d2, label: `${dl(st.d1)} — ${dl(st.d2)}`, partial: !!o.partial && st.d2 >= last(hi) };
    if (st.mode === 'dates') return { mode: 'dates', basis: 'calendar', from: st.d1, to: st.d2, label: `${dl(st.d1)} — ${dl(st.d2)}`, partial: false };
    const [a, b, label, cut] = span(), byYear = st.mode === 'year' || st.mode === 'quarter'; return { mode: st.mode, basis: byYear ? st.basis : 'calendar', from: first(a), to: last(b), label, partial: !!cut || (!!o.partial && b === hi) }; };
  const part = (a, b) => a < lo || b > hi || (!!o.partial && b === hi);   /* период неполный */
  const cell = (pick, text, on, a, b) => { const off = a > hi || b < lo, p = !off && part(a, b);
    return `<button type="button" class="hr-period-cell" data-pick="${pick}" aria-pressed="${on}"${off ? ' disabled' : ''}${p ? ' data-partial title="Неполный период"' : ''}>${text}</button>`; };
  const basisRow = () => hasFiscal ? `<div class="hr-period-line"><span class="hr-meta">Год</span><div class="hr-row" role="group" aria-label="Какой год">${[['calendar', 'Календарный'], ['fiscal', 'Финансовый']].map(([k, t]) => `<button class="hr-control" type="button" data-basis="${k}" aria-pressed="${st.basis === k}">${t}</button>`).join('')}</div></div>` : '';
  function body() { switch (st.mode) {
    case 'quarter': return basisRow() + `<div class="hr-period-grid" data-cols="4">${desc(pyOf(lo), pyOf(hi)).map(y => `<span class="hr-period-rowlabel">${pyLabel(y)}</span>` + ROMAN.map((r, q) => { const a = pyStart(y) + q * 3; return cell(`${y}|${q}`, r, y === st.py && q === st.q, a, a + 2); }).join('')).join('')}</div>`;
    case 'year': return basisRow() + `<div class="hr-period-grid" data-cols="list">${desc(pyOf(lo), pyOf(hi)).map(y => cell(y, pyLabel(y), y === st.py, pyStart(y), pyStart(y) + 11)).join('')}</div>`;
    case 'month': return `<div class="hr-period-grid" data-cols="6">${desc(Y(lo), Y(hi)).map(y => `<span class="hr-period-rowlabel" data-wide>${y}</span>` + MON.map((m, k) => cell(y * 12 + k, m, y * 12 + k === st.month, y * 12 + k, y * 12 + k)).join('')).join('')}</div>`;
    case 'range': { const rc = (pick, text, a, b) => { const off = a > hi || b < lo, inn = !off && clamp(a) >= st.a && clamp(b) <= st.b, edge = inn && (clamp(a) === st.a || clamp(b) === st.b);
        return `<button type="button" class="hr-period-cell" data-rpick="${pick}" aria-pressed="${edge}"${inn && !edge ? ' data-in' : ''}${off ? ' disabled' : ''}>${text}</button>`; };
      /* два способа задать диапазон: ползунок или конкретные месяцы «с — по», под ними подпись выбранного интервала; кварталами диапазон только в сетке */
      if (longHist && st.sw === 'recent' && st.a < sLo() && sScales.includes('all')) st.sw = 'all';   /* выбранный диапазон шире окна ползунка (быстрый период, весь период): показываем всю историю */
      const views = byQ || rviews.length < 2 ? '' : `<div class="hr-row" role="group" aria-label="Способ выбора диапазона">${[['slider', 'Ползунок'], ['dates', 'Даты']].filter(([k]) => rviews.includes(k)).map(([k, t]) => `<button class="hr-control" type="button" data-rv="${k}" aria-pressed="${st.rv === k}">${t}</button>`).join('')}</div>`;
      if (!byQ && st.rv === 'dates' && dayStep) return views + `<div class="hr-period-line"><label class="hr-field"><span class="hr-meta">С</span><input class="hr-input" type="date" data-d1 value="${st.d1}" min="${first(lo)}" max="${last(hi)}"></label><label class="hr-field"><span class="hr-meta">По</span><input class="hr-input" type="date" data-d2 value="${st.d2}" min="${first(lo)}" max="${last(hi)}"></label></div><p class="hr-meta hr-period-hint">Выберите первый и последний день периода</p>`;
      if (!byQ && st.rv === 'dates') return views + `<div class="hr-period-line"><label class="hr-field"><span class="hr-meta">С</span><input class="hr-input" type="month" data-ma value="${Y(st.a)}-${p2(M(st.a) + 1)}" min="${Y(lo)}-${p2(M(lo) + 1)}" max="${Y(hi)}-${p2(M(hi) + 1)}" placeholder="ГГГГ-ММ"></label><label class="hr-field"><span class="hr-meta">По</span><input class="hr-input" type="month" data-mb value="${Y(st.b)}-${p2(M(st.b) + 1)}" min="${Y(lo)}-${p2(M(lo) + 1)}" max="${Y(hi)}-${p2(M(hi) + 1)}" placeholder="ГГГГ-ММ"></label></div><p class="hr-meta hr-period-hint" data-span></p>`;
      const slider = !byQ ? `<div class="hr-period-range"><div class="hr-range"><span class="hr-range-track"></span><span class="hr-range-fill"></span><input type="range" data-a min="${sLo()}" max="${hi}" value="${st.a}" aria-label="Начало периода"><input type="range" data-b min="${sLo()}" max="${hi}" value="${st.b}" aria-label="Конец периода"></div><div class="hr-range-labels"><span data-la></span><span data-lb></span></div></div>` : '';
      const grid = byQ ? `<div class="hr-period-grid" data-cols="4">${desc(pyOf(lo), pyOf(hi)).map(y => `<span class="hr-period-rowlabel">${pyLabel(y)}</span>` + ROMAN.map((r, k) => { const a = pyStart(y) + k * 3; return rc(`${a}|${a + 2}`, r, a, a + 2); }).join('')).join('')}</div>`
        : `<div class="hr-period-grid" data-cols="6">${desc(Y(lo), Y(hi)).map(y => `<span class="hr-period-rowlabel" data-wide>${y}</span>` + MON.map((m, k) => rc(`${y * 12 + k}|${y * 12 + k}`, m, y * 12 + k, y * 12 + k)).join('')).join('')}</div>`;
      /* месяцами диапазон задаётся только ползунком или полями: сетка месяцев дублировала их и заполняла панель; кварталами сетка остаётся */
      const scale = longHist && sScales.length > 1 ? `<div class="hr-row" role="group" aria-label="Масштаб ползунка">${[['recent', `Последние ${sYears} ${yearsWord(sYears)}`], ['all', 'Вся история']].filter(([k]) => sScales.includes(k)).map(([k, t]) => `<button class="hr-control" type="button" data-sw="${k}" aria-pressed="${st.sw === k}">${t}</button>`).join('')}</div>` : '';
      if (!byQ) return views + slider + scale + '<p class="hr-meta hr-period-hint" data-span></p>';
      return basisRow() + slider + `<div class="hr-period-scroll">${grid}</div><p class="hr-meta hr-period-hint">${st.anchor ? 'Теперь выберите конец периода' : 'Нажмите начало, затем конец периода'}</p>`; }
    case 'all': return `<p class="hr-meta hr-period-hint">${ml(lo)} — ${ml(hi)}${o.partial ? ', последний месяц неполный' : ''}</p>`;
    case 'dates': return `<div class="hr-period-line"><label class="hr-field"><span class="hr-meta">С</span><input class="hr-input" type="date" data-d1 value="${st.d1}" min="${first(lo)}" max="${last(hi)}"></label><label class="hr-field"><span class="hr-meta">По</span><input class="hr-input" type="date" data-d2 value="${st.d2}" min="${first(lo)}" max="${last(hi)}"></label></div>`; } }
  const hasPartial = () => st.mode !== 'range' && st.mode !== 'dates' && st.mode !== 'all';
  const panel = () => (modes.length > 1 ? `<div class="hr-row" role="group" aria-label="Вид периода">${modes.map(m => `<button class="hr-control" type="button" data-mode="${m}" aria-pressed="${m === st.mode}">${NAMES[m]}</button>`).join('')}</div>` : '') +
    `<div class="hr-period-body">${body()}</div>` +
    `<div class="hr-period-foot">${o.presets?.length ? `<span class="hr-row hr-period-presets">${o.presets.map((p, i) => `<button class="hr-help-link" type="button" data-preset="${i}">${escHtml(p.label)}</button>`).join('')}</span>` : '<span></span>'}<span class="hr-meta hr-period-note" data-note></span></div>`;
  const CH = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  /* шаг на соседний период того же размера */
  const stepTo = dir => { switch (st.mode) {
    case 'quarter': { const i = st.py * 4 + st.q + dir, y = Math.floor(i / 4), q = ((i % 4) + 4) % 4, a = pyStart(y) + q * 3; return a > hi || a + 2 < lo ? null : () => { st.py = y; st.q = q; }; }
    case 'year': { const a = pyStart(st.py + dir); return a > hi || a + 11 < lo ? null : () => { st.py += dir; }; }
    case 'month': { const i = st.month + dir; return i < lo || i > hi ? null : () => { st.month = i; }; }
    case 'range': if (dayRange()) { const t = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)), iso = ms => new Date(ms).toISOString().slice(0, 10), n = (t(st.d2) - t(st.d1)) / 864e5 + 1, a = iso(t(st.d1) + dir * n * 864e5), b = iso(t(st.d2) + dir * n * 864e5); return a < first(lo) || b > last(hi) ? null : () => { st.d1 = a; st.d2 = b; }; }
      { const n = st.b - st.a + 1, a = st.a + dir * n, b = st.b + dir * n; return a < lo || b > hi ? null : () => { st.a = a; st.b = b; st.anchor = null; }; }
    default: return null; } };
  const q = s => host.querySelector(s);
  const snapQ = () => { const qa = i => pyStart(pyOf(i)) + Math.floor((i - pyStart(pyOf(i))) / 3) * 3; st.a = clamp(qa(st.a)); st.b = clamp(qa(st.b) + 2); };
  const monthsWord = n => { const k = n % 100; return n % 10 === 1 && k !== 11 ? 'месяц' : n % 10 >= 2 && n % 10 <= 4 && (k < 12 || k > 14) ? 'месяца' : 'месяцев'; };
  const paintRange = () => { const sp = q('[data-span]'); if (sp) sp.textContent = `Выбрано: ${st.a === st.b ? ml(st.a) : `${ml(st.a)} — ${ml(st.b)}`}, ${st.b - st.a + 1} ${monthsWord(st.b - st.a + 1)}`;
    const f = q('.hr-range-fill'); if (!f) return; const l0 = sLo(), w = hi - l0 || 1; f.style.left = (st.a - l0) / w * 100 + '%'; f.style.right = 100 - (st.b - l0) / w * 100 + '%'; q('[data-la]').textContent = ml(st.a); q('[data-lb]').textContent = ml(st.b); };
  const paint = () => { const v = value();
    host.querySelectorAll('[data-label]').forEach(n => n.innerHTML = escHtml(v.label) + (v.partial ? ' <span class="hr-badge" data-tone="partial">неполный</span>' : ''));
    host.querySelectorAll('[data-step]').forEach(b => b.disabled = !stepTo(+b.dataset.step));
    const note = q('[data-note]'); if (note) note.textContent = hasPartial() && q('.hr-period-cell[data-partial]') ? 'Пунктир — неполный период' : '';
    return v; };
  const emit = () => { const v = paint(); o.onChange && o.onChange(v); fire(host, 'hr-period', v); };
  const redrawBody = () => { q('.hr-period-body').innerHTML = body(); refresh(host); paintRange(); };
  const close = () => { const d = q('details'); if (d?.open) { d.open = false; q('summary').focus({ preventScroll: true }); } };
  const fixQuarter = () => { const ok = k => { const a = pyStart(st.py) + k * 3; return a <= hi && a + 2 >= lo; }; if (!ok(st.q)) st.q = [3, 2, 1, 0].find(ok) ?? 0; };
  function draw() {
    host.classList.add('hr-timefilter'); host.toggleAttribute('data-inline', !!o.inline);
    host.innerHTML = o.inline ? `<div class="hr-period-head"><b data-label></b></div><div class="hr-period-panel">${panel()}</div>`
      : `<div class="hr-period-bar" role="group" aria-label="Период"><button type="button" class="hr-period-step" data-step="-1" aria-label="Предыдущий период">${CH('M15 6l-6 6 6 6')}</button>` +
        `<button type="button" class="hr-period-step" data-step="1" aria-label="Следующий период">${CH('M9 6l6 6-6 6')}</button>` +   /* стрелки рядом: подпись меняет ширину, а они остаются под курсором */
        `<details class="hr-dropdown hr-period-drop" data-hr-filter="period" data-plain><summary aria-label="Выбрать период"><span class="hr-dropdown-value" data-label></span></summary><div class="hr-dropdown-menu hr-period-panel">${panel()}</div></details></div>`;
    refresh(host); paintRange(); paint();
    q('details')?.addEventListener('toggle', () => placeAll(true));   /* пилюли сегментов расставляются, когда панель стала видимой */
  }
  host.addEventListener('hr-change', e => e.stopPropagation());   /* внутренние сегменты не шумят наружу: наружу идёт только hr-period */
  host.addEventListener('hr-filter', e => e.stopPropagation());
  host.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.step) { const go = stepTo(+d.step); if (go) { go(); if (q('.hr-period-body')) redrawBody(); emit(); } return; }
    if (d.mode) { st.mode = d.mode; st.anchor = null; if (st.mode === 'range' && byQ) snapQ(); redrawBody(); return emit(); }
    if (d.sw) { st.sw = d.sw; const l0 = sLo(), moved = st.a < l0 || st.b < l0; st.a = Math.max(st.a, l0); st.b = Math.max(st.b, l0); redrawBody(); placeAll(true); if (moved) emit(); return; }   /* при сужении масштаба диапазон подтягивается внутрь окна */
    if (d.rv) { const was = st.rv; st.rv = d.rv; st.anchor = null;
      if (dayStep && was !== st.rv) { if (st.rv === 'dates') { st.d1 = first(st.a); st.d2 = last(st.b); } else { st.a = clamp(ym(st.d1.slice(0, 7))); st.b = clamp(ym(st.d2.slice(0, 7))); } }   /* при смене способа диапазон сохраняется */
      redrawBody(); placeAll(true); if (dayStep && was !== st.rv) emit(); return; }
    if (d.rpick) { const [a, b] = d.rpick.split('|').map(Number);
      if (st.anchor) { st.a = clamp(Math.min(st.anchor[0], a)); st.b = clamp(Math.max(st.anchor[1], b)); st.anchor = null; } else { st.a = clamp(a); st.b = clamp(b); st.anchor = [a, b]; }
      redrawBody(); q(`[data-rpick="${d.rpick}"]`)?.focus({ preventScroll: true }); return emit(); }
    if (d.basis) { const end = (span() || [0, hi])[1]; st.basis = d.basis; anchor(end); fixQuarter(); redrawBody(); q(`[data-basis="${d.basis}"]`)?.focus({ preventScroll: true }); return emit(); }
    if (d.pick != null) { if (st.mode === 'quarter') { const [y, k] = d.pick.split('|').map(Number); st.py = y; st.q = k; } else if (st.mode === 'year') st.py = +d.pick; else st.month = +d.pick;
      host.querySelectorAll('.hr-period-cell').forEach(c => c.setAttribute('aria-pressed', c === b)); return emit(); }   /* панель остаётся открытой: можно сразу выбрать другой период; закрывается нажатием мимо или Escape */
    if (d.preset) { const p = o.presets[+d.preset]; st.anchor = null;
      if (p.all && modes.includes('all')) st.mode = 'all'; else if (modes.includes('range')) st.mode = 'range'; else if (p.all) { modes.push('all'); st.mode = 'all'; }   /* «весь период» работает и без вида «Диапазон» */
      st.b = hi; st.a = p.all ? lo : clamp(hi - (p.months || 1) + 1); if (byQ && st.mode === 'range') snapQ();
      host.querySelectorAll('[data-mode]').forEach(m => m.setAttribute('aria-pressed', m.dataset.mode === st.mode)); redrawBody(); placeAll(true); return emit(); } });
  host.addEventListener('change', e => { const t = e.target;
    if (t.matches('[data-d1], [data-d2]') && t.value) { if (t.matches('[data-d1]')) st.d1 = t.value; else st.d2 = t.value; if (st.d1 > st.d2) { if (t.matches('[data-d1]')) st.d2 = st.d1; else st.d1 = st.d2; redrawBody(); } return emit(); }
    if (t.matches('[data-ma], [data-mb]')) {   /* конкретные месяцы «с — по»: пустое поле и выход за данные не принимаются, перевёрнутый диапазон выравнивается */
      if (!/^\d{4}-\d{2}$/.test(t.value)) return redrawBody();
      const i = clamp(ym(t.value)); if (t.matches('[data-ma]')) { st.a = i; if (st.a > st.b) st.b = i; } else { st.b = i; if (st.b < st.a) st.a = i; }
      st.anchor = null; redrawBody(); return emit(); }
    if (t.matches('[data-a], [data-b]')) emit(); });
  host.addEventListener('input', e => { const t = e.target; if (!t.matches('[data-a], [data-b]')) return; const a = q('[data-a]'), b = q('[data-b]');
    if (+a.value > +b.value) { if (t === a) a.value = b.value; else b.value = a.value; } st.a = +a.value; st.b = +b.value; st.anchor = null; paintRange(); paint();
    host.querySelectorAll('[data-rpick]').forEach(c => { const i = +c.dataset.rpick.split('|')[0], edge = i === st.a || i === st.b; c.setAttribute('aria-pressed', edge); c.toggleAttribute('data-in', !edge && i > st.a && i < st.b); }); });
  const apply = v => { if (v.mode && modes.includes(v.mode)) st.mode = v.mode; if (v.basis && hasFiscal) st.basis = v.basis === 'fiscal' ? 'fiscal' : 'calendar';
    if (v.year != null) st.py = v.year; if (v.quarter) st.q = v.quarter - 1; if (v.month) st.month = clamp(ym(v.month)); if (v.from) st.a = clamp(ym(v.from)); if (v.to) st.b = clamp(ym(v.to)); if (byQ) snapQ(); fixQuarter(); };
  if (o.value) apply(o.value);
  draw();
  return { get: value, set(v) { apply(v); draw(); emit(); }, step(dir) { const go = stepTo(dir); if (go) { go(); if (q('.hr-period-body')) redrawBody(); emit(); } } };
}

/* ---------- Подсказки при вводе ---------- */
/* HRUI.suggest(input, { min: 3, delay: 180, fetch: запрос => Promise<[{ label, value }] | { items, total }>, onPick: item => … })
   После `min` символов список совпадений появляется под полем: набранный кусок подсвечен, стрелки и Enter выбирают,
   Escape закрывает. Без выбора Enter отправляет форму как обычно. Данных поле не хранит, их приносит fetch. */
function suggest(input, o = {}) {
  if (!input || input._hrSuggest) return input?._hrSuggest;
  const min = o.min ?? 3, delay = o.delay ?? 180, host = input.parentElement, id = 'hr-suggest-' + Math.random().toString(36).slice(2, 8);
  let box = null, items = [], at = -1, timer = 0, run = 0;
  const close = () => { box?.remove(); box = null; items = []; at = -1; input.removeAttribute('aria-expanded'); input.removeAttribute('aria-activedescendant'); };
  const mark = (label, q) => { const i = label.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? escHtml(label) : `${escHtml(label.slice(0, i))}<mark>${escHtml(label.slice(i, i + q.length))}</mark>${escHtml(label.slice(i + q.length))}`; };
  const select = i => { at = i; const list = $$('.hr-dropdown-option', box); list.forEach((b, k) => b.setAttribute('aria-selected', k === i)); if (list[i]) { input.setAttribute('aria-activedescendant', list[i].id); list[i].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant'); };
  const pick = i => { const item = items[i]; if (!item) return; close(); o.onPick?.(item); };
  const draw = (list, total, q) => {
    close(); if (!list.length) return;
    items = list; box = document.createElement('div'); box.className = 'hr-dropdown-menu hr-suggest'; box.setAttribute('role', 'listbox'); box.id = id;
    box.innerHTML = list.map((it, i) => `<div class="hr-dropdown-option" role="option" id="${id}-${i}" aria-selected="false" data-i="${i}"><span>${mark(it.label, q)}</span></div>`).join('') +
      (total > list.length ? `<span class="hr-suggest-note">Показаны первые ${list.length} из ${total}, продолжите ввод</span>` : '');
    box.addEventListener('pointerdown', e => e.preventDefault());   /* поле не теряет фокус */
    box.addEventListener('click', e => { const b = e.target.closest('.hr-dropdown-option'); if (b) pick(+b.dataset.i); });
    host.appendChild(box); input.setAttribute('aria-expanded', 'true'); input.setAttribute('aria-controls', id);
  };
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('autocomplete', 'off');
  input.addEventListener('input', () => {
    clearTimeout(timer); const q = input.value.trim(), my = ++run;
    if (q.length < min) return close();
    timer = setTimeout(() => Promise.resolve(o.fetch(q)).then(res => {
      if (my !== run || input.value.trim() !== q) return;
      const list = Array.isArray(res) ? res : res?.items || []; draw(list, Array.isArray(res) ? list.length : res?.total ?? list.length, q);
    }).catch(() => { if (my === run) close(); }), delay);
  });
  input.addEventListener('keydown', e => {
    if (!box) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select((at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length); }
    else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pick(at); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('search', () => { if (!input.value) { run++; close(); } });
  return (input._hrSuggest = { close });
}

/* ---------- Скелетоны: серые заглушки на месте содержимого, пока данные загружаются ----------
   HRUI.skeleton(вид, { label, rows }) → HTML-строка. Вид: 'page' — шапка, сайдбар, полоса, KPI и блок с графиком (первая загрузка
   отчёта); 'kpis' — ряд карточек; 'chart' — блок с графиком; 'table' — строки таблицы (rows, по умолчанию 6); 'list' — строки списка.
   Заглушка повторяет раскладку будущего содержимого, чтобы при появлении данных страница не прыгала. label читает экранный диктор;
   в виде 'page' он ещё и виден в заглушке шапки: первая загрузка отчёта бывает долгой, и без подписи не понять, что происходит. */
function skeleton(kind = 'page', o = {}) {
  const bar = (w, h = 12, extra = '') => `<span class="hr-skel" style="width:${w};height:${h}px${extra}"></span>`;
  const kpi = () => `<div class="hr-skel-card">${bar('40%', 12)}${bar('55%', 30)}${bar('70%', 10)}${bar('100%', 54, ';margin-top:auto')}</div>`;
  const kpis = (n = 4) => `<div class="hr-kpi-grid">${Array.from({ length: n }, kpi).join('')}</div>`;
  const chart = () => `<div class="hr-panel hr-skel-panel">${bar('34%', 18)}${bar('58%', 11)}<span class="hr-skel hr-skel-chart"></span></div>`;
  const rows = (n = o.rows || 6) => `<div class="hr-skel-rows">${Array.from({ length: n }, (_, i) => `<div class="hr-skel-row">${bar(`${38 + (i * 17) % 30}%`, 13)}${bar('12%', 13)}${bar('16%', 13)}${bar('10%', 13)}</div>`).join('')}</div>`;
  const list = (n = o.rows || 6) => `<div class="hr-skel-rows">${Array.from({ length: n }, (_, i) => `<div class="hr-skel-row" data-list>${bar('22px', 22, ';border-radius:50%')}${bar(`${44 + (i * 13) % 34}%`, 12)}</div>`).join('')}</div>`;
  const side = () => `<aside class="hr-sidebar hr-skel-side">${bar('60%', 18)}${Array.from({ length: 9 }, (_, i) => bar(`${55 + (i * 11) % 35}%`, 12)).join('')}</aside>`;
  const body = { kpis: () => kpis(o.count), chart, table: () => rows(), list: () => list(),
    page: () => `<span class="hr-skel hr-skel-hero">${o.label ? `<span class="hr-skel-label" aria-hidden="true">${escHtml(o.label)}</span>` : ''}</span><div class="hr-layout">${side()}<main class="hr-main"><div class="hr-skel-line">${bar('260px', 34, ';border-radius:999px')}${bar('200px', 34, ';border-radius:999px;margin-left:auto')}</div>${kpis(4)}${chart()}</main></div>` }[kind] || chart;
  return `<div class="hr-skeleton" data-kind="${kind}" role="status" aria-busy="true"><span class="sr-only">${escHtml(o.label || 'Загружаем данные…')}</span>${body()}</div>`;
}

/* ---------- Дата отчёта: выбор одного дня ----------
   HRUI.date(контейнер, { min, max, value, presets, label, onChange }) — для срезов «на дату» (вакансии в работе, численность на день).
   Тот же вид, что у периода: стрелки на день назад и вперёд, по нажатию — календарь месяца (недели с понедельника),
   над ним поле даты для быстрого перехода (на другой год — сразу), внизу быстрые даты.
     min/max  — первый и последний день с данными, 'ГГГГ-ММ-ДД'; за ними выбор недоступен
     value    — выбранный день, по умолчанию max
     presets  — быстрые даты: [{ label, date: 'ГГГГ-ММ-ДД' }] или { label, back: N } — N дней до max; по умолчанию
                «Последняя дата», «Конец прошлого месяца», «Конец прошлого квартала»
     label    — подпись для экранного диктора (по умолчанию «Дата отчёта»)
     onChange({ date, label }) — date в виде 'ГГГГ-ММ-ДД'; то же приходит событием hr-date
   Возвращает { get(), set(date), step(±1) }. */
function date(host, o = {}) {
  host = typeof host === 'string' ? $(host) : host;
  const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], p2 = n => String(n).padStart(2, '0');
  const num = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5, iso = d => new Date(d * 864e5).toISOString().slice(0, 10);
  const today = iso(Math.floor(Date.now() / 864e5)), hi = num(o.max || today), lo = Math.min(hi, num(o.min || iso(hi - 3 * 365)));
  const clamp = d => Math.max(lo, Math.min(hi, d)), label = d => iso(d).split('-').reverse().join('.');
  const monthOf = d => { const t = new Date(d * 864e5); return t.getUTCFullYear() * 12 + t.getUTCMonth(); };
  const monthStart = m => Date.UTC(Math.floor(m / 12), m % 12, 1) / 864e5, monthEnd = m => monthStart(m + 1) - 1;
  const quarterEnd = d => { const m = monthOf(d); return monthEnd(m - m % 3 - 1); };
  const presets = (o.presets || [{ label: 'Последняя дата', back: 0 }, { label: 'Конец прошлого месяца', date: iso(monthEnd(monthOf(hi) - 1)) }, { label: 'Конец прошлого квартала', date: iso(quarterEnd(hi)) }])
    .map(p => ({ label: p.label, day: p.date ? num(p.date) : hi - (p.back || 0) })).filter(p => p.day >= lo && p.day <= hi);
  const st = { day: clamp(o.value ? num(o.value) : hi), month: 0 };
  st.month = monthOf(st.day);
  const q = s => host.querySelector(s);
  const CH = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const grid = () => { const a = monthStart(st.month), z = monthEnd(st.month), lead = (new Date(a * 864e5).getUTCDay() + 6) % 7, cells = [];
    for (let k = 0; k < lead; k++) cells.push('<span></span>');
    for (let d = a; d <= z; d++) cells.push(`<button type="button" class="hr-period-cell" data-day="${d}" aria-pressed="${d === st.day}" aria-label="${label(d)}"${d < lo || d > hi ? ' disabled' : ''}${d === hi ? ' data-last' : ''}>${d - a + 1}</button>`);
    return `<div class="hr-period-grid" data-cols="7">${DAYS.map(n => `<span class="hr-date-weekday">${n}</span>`).join('')}${cells.join('')}</div>`; };
  const body = () => `<div class="hr-period-line"><label class="hr-field"><span class="hr-meta">Дата</span><input class="hr-input" type="date" data-day-input value="${iso(st.day)}" min="${iso(lo)}" max="${iso(hi)}"></label></div><div class="hr-date-head"><button type="button" class="hr-period-step" data-month="-1" aria-label="Предыдущий месяц"${monthStart(st.month) <= lo ? ' disabled' : ''}>${CH('M15 6l-6 6 6 6')}</button>` +
    `<b>${MON[st.month % 12]} ${Math.floor(st.month / 12)}</b><button type="button" class="hr-period-step" data-month="1" aria-label="Следующий месяц"${monthEnd(st.month) >= hi ? ' disabled' : ''}>${CH('M9 6l6 6-6 6')}</button>` +
    `</div>${grid()}`;
  const panel = () => `<div class="hr-period-body">${body()}</div>` +
    `<div class="hr-period-foot">${presets.length ? `<span class="hr-row hr-period-presets">${presets.map((p, i) => `<button class="hr-help-link" type="button" data-preset="${i}">${escHtml(p.label)}</button>`).join('')}</span>` : '<span></span>'}<span class="hr-meta hr-period-note">${o.max ? `данные по ${label(hi)}` : ''}</span></div>`;
  const value = () => ({ date: iso(st.day), label: label(st.day) });
  const paint = () => { const v = value(); host.querySelectorAll('[data-label]').forEach(n => n.textContent = v.label);
    host.querySelectorAll('[data-step]').forEach(b => b.disabled = +b.dataset.step < 0 ? st.day <= lo : st.day >= hi); return v; };
  const emit = () => { const v = paint(); o.onChange && o.onChange(v); fire(host, 'hr-date', v); };
  const redraw = focus => { q('.hr-period-body').innerHTML = body(); if (focus) q(focus)?.focus({ preventScroll: true }); };
  const go = (day, focus) => { st.day = clamp(day); st.month = monthOf(st.day); redraw(focus); emit(); };
  function draw() {
    host.classList.add('hr-timefilter', 'hr-datefilter');
    host.innerHTML = `<div class="hr-period-bar" role="group" aria-label="${escHtml(o.label || 'Дата отчёта')}"><button type="button" class="hr-period-step" data-step="-1" aria-label="Предыдущий день">${CH('M15 6l-6 6 6 6')}</button>` +
      `<button type="button" class="hr-period-step" data-step="1" aria-label="Следующий день">${CH('M9 6l6 6-6 6')}</button>` +
      `<details class="hr-dropdown hr-period-drop" data-hr-filter="date" data-plain><summary aria-label="Выбрать дату"><span class="hr-dropdown-value" data-label></span></summary><div class="hr-dropdown-menu hr-period-panel">${panel()}</div></details></div>`;
    refresh(host); paint();
  }
  host.addEventListener('hr-filter', e => e.stopPropagation());
  host.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.step) return go(st.day + +d.step, null);
    if (d.month) { st.month += +d.month; return redraw(`[data-month="${d.month}"]`); }
    if (d.day) return go(+d.day, `[data-day="${d.day}"]`);   /* панель остаётся открытой, как у периода; закрывается нажатием мимо или Escape */
    if (d.preset) return go(presets[+d.preset].day, `[data-preset="${d.preset}"]`); });
  host.addEventListener('change', e => { const t = e.target; if (!t.matches('[data-day-input]')) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(t.value)) return redraw(); go(num(t.value), '[data-day-input]'); });
  /* стрелки в календаре двигают по дням и неделям, как в календаре системы */
  host.addEventListener('keydown', e => { const c = e.target.closest('[data-day]'); if (!c) return; const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!shift) return;
    e.preventDefault(); const day = clamp(+c.dataset.day + shift); if (monthOf(day) !== st.month) { st.month = monthOf(day); redraw(); } q(`[data-day="${day}"]`)?.focus(); });
  draw();
  return { get: value, set(v) { st.day = clamp(num(typeof v === 'string' ? v : v.date)); st.month = monthOf(st.day); draw(); emit(); }, step(dir) { go(st.day + dir, null); } };
}

/* ---------- Закреплённая полоса ---------- */
/* Полоса прилипла, если страница прокручена и полоса стоит ровно на своей линии прилипания. Блок прокрутки ищется в
   момент проверки: встроенный отчёт (Dataloom) прокручивается внутри контейнера платформы, а не окна. */
const bars = new Set(); let barFrame = 0;
function scrollerOf(el) {
  for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}
function checkBars() {
  barFrame = 0;
  bars.forEach(bar => {
    if (!bar.isConnected) { bars.delete(bar); return; }
    const box = scrollerOf(bar), edge = (box ? box.getBoundingClientRect().top : 0) + (parseFloat(getComputedStyle(bar).top) || 0);
    const stuck = (box ? box.scrollTop : scrollY) > 0 && Math.abs(bar.getBoundingClientRect().top - edge) < 1.5;
    if (stuck !== bar.hasAttribute('data-stuck')) { bar.toggleAttribute('data-stuck', stuck); placeAll(true); }
  });
}
const queueBars = () => { if (!barFrame && bars.size) barFrame = requestAnimationFrame(checkBars); };
function bindBars(root) { $$('.hr-bar', root).forEach(bar => bars.add(bar)); queueBars(); $$('.hr-bar-filters', root).forEach(bindBarFilters); }

/* ---------- Строка фильтров полосы ---------- */
/* .hr-bar-filters держит фильтры в одну строку: не поместившиеся получают data-hr-over (не видны и не нажимаются), справа появляется
   кнопка «Показать все»; по ней строка разворачивается (data-open) и кнопка становится «Свернуть». Если всё помещается, кнопки нет.
   На свёрнутой кнопке — число скрытых фильтров с выбором (отмеченный флажок, или нажатый вариант, кроме первого, или data-active).
   Обёртка с data-hr-flat не считается фильтром: считаются её дети. Пересчёт — при смене ширины, состава и выбора. */
const barFilters = new Map();
const barFilterItems = box => [...box.children].flatMap(n => n.matches('[data-hr-bar-more]') ? [] : n.hasAttribute('data-hr-flat') ? [...n.children] : [n]).filter(n => !n.hidden);
const barFilterActive = node => node.hasAttribute('data-active') || !!node.querySelector('input[type="checkbox"]:checked') || (() => { const all = $$('[aria-pressed]', node); return all.length > 1 && all.findIndex(b => b.getAttribute('aria-pressed') === 'true') > 0; })();
function fitBarFilters(box) {
  const state = barFilters.get(box); if (!state || !box.isConnected) return;
  state.frame = 0;
  let button = box.querySelector(':scope > [data-hr-bar-more]');
  if (!button) { button = document.createElement('button'); button.type = 'button'; button.className = 'hr-button hr-bar-more'; button.setAttribute('data-hr-bar-more', ''); button.hidden = true; box.append(button); }
  const items = barFilterItems(box), open = box.hasAttribute('data-open'), set = (name, on) => { if (box.hasAttribute(name) !== on) box.toggleAttribute(name, on); };
  const height = value => { if (box.style.height !== value) box.style.height = value; };
  items.forEach(n => n.removeAttribute('data-hr-over'));
  if (!items.length) { button.hidden = true; set('data-more', false); height(''); return; }
  const rows = () => items.filter(n => n.offsetTop > items[0].offsetTop + 2);
  set('data-more', false); height(''); button.hidden = true;
  if (!rows().length) { set('data-open', false); return; }           /* всё в одной строке: кнопка не нужна */
  button.hidden = false; set('data-more', true);
  const over = rows(), active = open ? 0 : over.filter(barFilterActive).length;
  const label = open ? 'Свернуть' : `Показать все${active ? ` <span class="hr-badge" data-tone="accent">${active}</span>` : ''}`;
  if (button.innerHTML !== label) button.innerHTML = label;
  button.setAttribute('aria-expanded', String(open));
  const width = button.offsetWidth + 'px'; if (box.style.getPropertyValue('--hr-bar-more-w') !== width) box.style.setProperty('--hr-bar-more-w', width);
  const hidden = rows();                                              /* с местом под кнопку в первой строке помещается меньше */
  if (!open) { hidden.forEach(n => n.setAttribute('data-hr-over', '')); height(items[0].offsetHeight + 'px'); }
}
function bindBarFilters(box) {
  if (barFilters.has(box)) { queueBarFilters(box); return; }
  const state = { frame: 0 }; barFilters.set(box, state);
  const queue = () => queueBarFilters(box);
  state.size = new ResizeObserver(queue); state.size.observe(box);
  state.tree = new MutationObserver(list => { if (list.some(m => !(m.target.closest && m.target.closest('[data-hr-bar-more]')) && ![...m.addedNodes, ...m.removedNodes].every(n => n.nodeType === 1 && n.matches('[data-hr-bar-more]')))) queue(); });
  state.tree.observe(box, { childList: true, subtree: true });
  box.addEventListener('click', e => { if (e.target.closest('[data-hr-bar-more]')) { box.toggleAttribute('data-open'); fitBarFilters(box); placeAll(true); } else queue(); });
  box.addEventListener('change', queue);
  fitBarFilters(box);
}
function queueBarFilters(box) {
  const state = barFilters.get(box); if (!state) return;
  if (!box.isConnected) { state.size.disconnect(); state.tree.disconnect(); barFilters.delete(box); return; }
  if (!state.frame) state.frame = requestAnimationFrame(() => fitBarFilters(box));
}

/* ---------- Запуск ---------- */
let once = false;
function refresh(root = document) {
  /* кнопка темы переносится прямо в .hr-dashboard: внутри шапки или панели она попадает в их слой,
     и блоки ниже по странице при прокрутке закрывают её, какой бы z-index у неё ни был */
  $$('[data-hr-theme-toggle]').forEach(b => { const d = b.closest('.hr-dashboard'); if (d && b.parentElement !== d) d.prepend(b); });
  $$('.hr-help-link[data-hr-open]', root).forEach(b => { if (b.dataset.tipBound || !window.HRChart) return; b.dataset.tipBound = '1'; const t = b.textContent.trim() || b.getAttribute('aria-label') || 'Как считать'; if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', t); HRChart.bindTip(b, () => HRChart.esc(t)); });   /* знак вопроса без подписи: подпись в подсказке */
  bindBars(root); bindSegments(root); enhanceSelects(root); $$(FILTER, root).forEach(syncFilter); $$('.hr-table-scroll', root).forEach(bindTableScroll); $$('.hr-table-plain', root).forEach(bindCrosshair);
}
function init() {
  /* тема по умолчанию — тёмная; сохранённый выбор пользователя важнее. Строка в <head> ставит её до отрисовки, здесь — запасной случай */
  if (!document.documentElement.dataset.theme) { let t = null; try { t = localStorage.getItem('hr-theme'); } catch (e) {} document.documentElement.dataset.theme = t || 'dark'; }
  if (!once) { once = true; bindFiltersOnce(); bindDialogsOnce();
    document.addEventListener('click', e => { const b = e.target.closest('[data-hr-theme-toggle]'); if (b) toggleTheme(e.detail === 0 ? null : b); });   /* e.detail === 0 — нажатие с клавиатуры: без анимации */
    /* выпадающее меню, открытое с клавиатуры, появляется без анимации */
    document.addEventListener('keydown', e => { const d = e.target.closest?.('summary')?.parentElement; if (d?.matches?.('.hr-dropdown') && (e.key === 'Enter' || e.key === ' ')) d.setAttribute('data-kbd', ''); });
    document.addEventListener('pointerdown', e => { e.target.closest?.('.hr-dropdown')?.removeAttribute('data-kbd'); });
    addEventListener('resize', () => placeAll(true)); document.fonts?.ready.then(() => placeAll(true));
    addEventListener('scroll', queueBars, { capture: true, passive: true }); addEventListener('resize', queueBars); }
  refresh();
}
window.HRUI = { period, date, detail, tree, suggest, skeleton, init, refresh, toast, selectTab, filterValue, toggleTheme, bindTableScroll, bindCrosshair, placeAll };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
