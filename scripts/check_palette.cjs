#!/usr/bin/env node
/* Автотест цветовой системы. Запускать после любой правки цветов:

     node scripts/check_palette.cjs [--out папка] [--no-shots]

   Что делает:
   1. Статика hr-styles.css: нет старого подмешивания (--hr-line-mix, --hr-ink-mix), нет HEX в компонентах вне раздела токенов,
      нет повторов одного HEX среди цветов палитры одной темы (совпадающее значение — ссылкой var()).
   2. Открывает демо (demo/design_demo.source.html — исходники библиотеки как есть) в Chrome через Playwright, в светлой и тёмной
      теме, на ширине 1440×900 и 390 px, проходит все вкладки и запускает scripts/palette_check.js: утверждённые HEX,
      контраст WCAG 2.2 токенов на всех поверхностях (с учётом полупрозрачности), настоящие компоненты, различимость серий
      (CIEDE2000, Machado 2009, 100%). Отдельно — наведение, выбор и фокус с клавиатуры.
   3. Пишет отчёт report.md и report.json и скриншоты в --out (по умолчанию — временная папка), печатает непрошедшее.
   Код выхода 1, если что-то не прошло: пороги не снижаются, непрошедшее не скрывается.

   Playwright берётся из require('playwright') или из пути в переменной HR_PLAYWRIGHT_MODULE. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { pathToFileURL } = require('node:url');
const ROOT = path.resolve(__dirname, '..');
const CHECK = require('./palette_check.js');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const OUT = path.resolve(opt('--out') || path.join(os.tmpdir(), 'hr-palette-check')), SHOTS = !args.includes('--no-shots');

/* ---------- 1. Статика CSS ---------- */
function staticChecks() {
  const css = fs.readFileSync(path.join(ROOT, 'assets/hr-styles.css'), 'utf8'), out = [];
  const add = (item, ok, value, note = '') => out.push({ group: 'Статика стилей', item, status: ok ? 'pass' : 'fail', value, need: '', note, kind: 'static' });
  const old = (css.match(/--hr-(line|ink)-mix/g) || []).length;
  add('Нет подмешивания --hr-line-mix / --hr-ink-mix', !old, old ? `${old} упоминаний` : 'нет');
  const split = css.indexOf('1б. Подключение метрик');
  const tail = css.slice(split), body = tail.replace(/url\("data:[^"]+"\)/g, '');
  const hexes = [...body.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m => { const line = css.slice(0, split + m.index).split('\n').length; return `${m[0]} (стр. ${line})`; });
  const neutral = /^#(333333|3C3C3C|454545|4A4A4A|5E5E5E|2A2A2A|000|fff|FFFFFF|000000)\b/i;
  const colored = hexes.filter(h => !neutral.test(h));
  add('Нет цветных HEX в компонентах (только токены)', !colored.length, colored.length ? colored.join(', ') : `нейтральных HEX: ${hexes.length} (поверхности баннера, маски)`);
  for (const [name, re] of [['светлая тема', /:root \{\n  color-scheme: light;[\s\S]*?\n\}/], ['тёмная тема и баннер', /:root\[data-theme="dark"\], \.hr-hero\[data-banner\] \{[\s\S]*?\n\}/]]) {
    const block = (css.match(re) || [''])[0], seen = {};
    for (const m of block.matchAll(/(--hr-(?:color-[\w-]+|good|bad|warn|info|neutral|accent)[\w-]*):\s*(#[0-9A-Fa-f]{6})/g)) (seen[m[2].toUpperCase()] ||= []).push(m[1]);
    const dup = Object.entries(seen).filter(([, v]) => v.length > 1).map(([h, v]) => `${h}: ${v.join(', ')}`);
    add(`Палитра без повторов HEX — ${name}`, !dup.length, dup.length ? dup.join('; ') : 'повторов нет');
  }
  return out;
}

/* ---------- 2. Браузер ---------- */
function playwright() {
  for (const p of [process.env.HR_PLAYWRIGHT_MODULE, 'playwright'].filter(Boolean)) { try { return require(p); } catch (e) { /* дальше */ } }
  console.error('Не найден Playwright. Установите его (npm i -D playwright) или укажите путь к модулю в HR_PLAYWRIGHT_MODULE.');
  process.exit(2);
}
const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
async function setTheme(page, theme) {
  await page.evaluate(t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('hr-theme', t); } catch (e) { /* без хранилища */ } document.dispatchEvent(new CustomEvent('hr-theme', { detail: t })); }, theme);
  await settle(page);
}
async function interactive(page, theme) {
  const out = [], push = (item, r, note = '') => out.push({ ...r, group: 'Состояния', item: `${item} — ${theme === 'dark' ? 'тёмная' : 'светлая'}`, note: (r.note ? r.note + '; ' : '') + note });
  const measure = (sel, how = 'text') => page.evaluate(([sel, how]) => {
    const C = window.HRPaletteCheck, el = sel === ':focus' ? document.activeElement : document.querySelector(sel); if (!el) return null;
    const s = getComputedStyle(el), bg = C.backdrop(el), p = C.parse;
    if (how === 'focus') { const m = /(rgba?\([^)]+\)|color\([^)]+\))\s+0px\s+0px\s+0px\s+4px/.exec(s.boxShadow) || /(rgba?\([^)]+\)|color\([^)]+\))/.exec(s.outlineColor);
      const parentBg = C.backdrop(el.parentElement); return m ? { fg: C.hex(C.over(p(m[1]), parentBg)), bg: C.hex(parentBg), label: el.textContent.trim().slice(0, 30) } : null; }
    return { fg: C.hex(C.over(p(s.color), bg)), bg: C.hex(bg), label: el.textContent.trim().slice(0, 30) };
  }, [sel, how]);
  const cr = (m, need) => { const v = CHECK.contrast(CHECK.parse(m.fg), CHECK.parse(m.bg)); return { fg: m.fg, bg: m.bg, value: +v.toFixed(2), need, status: v >= need ? 'pass' : 'fail', kind: 'contrast' }; };
  const tab = async id => { await page.click(`.hr-tabs:not([aria-orientation]) .hr-tab[aria-controls="${id}"]`); await settle(page); };
  await tab('v-ui');
  for (const [item, sel] of [['Основная кнопка, наведение', '#v-ui .hr-button[data-variant="primary"]'], ['Вторичная кнопка, наведение', '#v-ui .hr-button:not([data-variant])'],
    ['Ссылка, наведение', '#v-ui .hr-link'], ['Как считать, наведение', '.hr-help-link'], ['Неактивная вкладка, наведение', '.hr-tabs .hr-tab[aria-selected="false"]']]) {
    const el = await page.$(`${sel}:visible`); if (!el) { out.push({ group: 'Состояния', item, status: 'skip', note: 'нет на странице' }); continue; }
    await el.hover(); await page.waitForTimeout(260);
    const m = await page.evaluate(e => { e.setAttribute('data-palette-probe', ''); return true; }, el).then(() => measure('[data-palette-probe]'));
    await page.evaluate(e => e.removeAttribute('data-palette-probe'), el);
    if (m) push(item, cr(m, CHECK.T.text), m.label);
  }
  /* подсказка: появляется при наведении */
  await tab('v-ui');
  const tipBtn = await page.$('#tip-btn');
  if (tipBtn) { await tipBtn.hover(); await page.waitForTimeout(300); const m = await measure('.hr-tooltip'); if (m) push('Подсказка', cr(m, CHECK.T.text), m.label); }
  await page.mouse.move(1, 1);
  /* выбранное: вкладка, сегмент */
  for (const [item, sel] of [['Выбранная вкладка', '.hr-tabs .hr-tab[aria-selected="true"]'], ['Выбранный сегмент', '.hr-row[role="group"] > [aria-pressed="true"]']]) {
    const m = await measure(sel); if (m) push(item, cr(m, CHECK.T.text), m.label);
  }
  /* фокус с клавиатуры: кольцо акцента к фону вокруг */
  await page.focus('body'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  const f = await measure(':focus', 'focus');
  if (f) push('Кольцо фокуса', cr(f, CHECK.T.graphic), f.label); else out.push({ group: 'Состояния', item: 'Кольцо фокуса', status: 'fail', note: 'кольцо не найдено' });
  /* нажатие (:active) меняет только масштаб, цвет как в покое — проверено выше */
  return out;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const report = { date: new Date().toISOString(), static: staticChecks(), runs: [] };
  const { chromium } = playwright();
  /* свой Chromium Playwright, а если его нет — установленный Chrome */
  const browser = await chromium.launch({ headless: true }).catch(() => chromium.launch({ headless: true, channel: 'chrome' }));
  const errors = [];
  try {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => errors.push(`${w}px: ${e.message}`));
      page.on('console', m => { if (m.type() === 'error') errors.push(`${w}px console: ${m.text()}`); });
      await page.goto(pathToFileURL(path.join(ROOT, 'demo/design_demo.source.html')).href);
      if (!(await page.evaluate(() => !!window.HRPaletteCheck))) await page.addScriptTag({ path: path.join(__dirname, 'palette_check.js') });
      await settle(page);
      const tabs = await page.$$eval('.hr-tabs:not([aria-orientation]) > .hr-tab[aria-controls^="v-"]', b => b.map(x => x.getAttribute('aria-controls')));
      for (const theme of ['light', 'dark']) {
        await setTheme(page, theme);
        const run = { width: w, theme, components: [] };
        for (const id of tabs) {
          await page.click(`.hr-tabs:not([aria-orientation]) .hr-tab[aria-controls="${id}"]`); await settle(page); await page.waitForTimeout(120);
          const r = await page.evaluate(() => window.HRPaletteCheck.run());
          if (!run.approved) Object.assign(run, { approved: r.approved, contrast: r.contrast, distinct: r.distinct });
          r.components.forEach(c => { if (c.status === 'skip') return; const k = c.group + c.item, prev = run.components.find(x => x.group + x.item === k);
            if (!prev) run.components.push({ ...c, tab: id }); else if (c.value < prev.value) Object.assign(prev, c, { tab: id }); });
          if (SHOTS && (id === 'v-tokens' || id === 'v-charts' || id === 'v-kpi' || id === 'v-ui'))
            await page.screenshot({ path: path.join(OUT, `${id}-${theme}-${w}.png`), fullPage: id === 'v-tokens' && w === 1440 });
        }
        const seen = new Set(run.components.map(c => c.group + c.item));
        run.missing = CHECK_COMPONENT_NAMES.filter(n => !seen.has(n.join(''))).map(n => n[1]);
        if (w === 1440) run.states = await interactive(page, theme);
        report.runs.push(run);
      }
      await page.close();
    }
  } finally { await browser.close(); }
  report.errors = errors;
  write(report);
}
const CHECK_COMPONENT_NAMES = [];   /* заполняется ниже из списка компонентов в palette_check.js */

/* ---------- 3. Отчёт ---------- */
const icon = s => ({ pass: '✓', fail: '✕', warn: '!', skip: '–' }[s] || '?');
function write(report) {
  const fails = [], line = r => `| ${icon(r.status)} ${r.status} | ${r.group} | ${r.item} | ${r.value ?? '—'}${r.need ? ' / ' + r.need : ''} | ${r.fg ? r.fg + ' на ' + r.bg : ''} | ${r.note || ''} |`;
  let md = `# Проверка цветовой системы\n\n${report.date}\n\n## Статика стилей\n\n| | Группа | Проверка | Значение | Цвета | Примечание |\n|---|---|---|---|---|---|\n`;
  md += report.static.map(line).join('\n') + '\n';
  report.static.filter(r => r.status !== 'pass').forEach(r => fails.push({ ...r, where: 'статика' }));
  for (const run of report.runs) {
    const where = `${run.theme === 'dark' ? 'тёмная' : 'светлая'}, ${run.width}px`;
    const rows = [...(run.width === 1440 ? run.approved : []), ...(run.width === 1440 ? run.contrast : []), ...run.components, ...(run.states || [])];
    rows.filter(r => r.status === 'fail' || r.status === 'warn').forEach(r => fails.push({ ...r, where }));
    md += `\n## ${where}\n\n| | Группа | Проверка | Значение / порог | Цвета | Примечание |\n|---|---|---|---|---|---|\n${rows.map(line).join('\n')}\n`;
    if (run.missing?.length) md += `\nНе найдено на страницах демо: ${run.missing.join(', ')}\n`;
    if (run.width === 1440) {
      md += `\n### Различимость серий (ΔE00; пороги: обычное ≥ ${CHECK.T.de}, нарушения ≥ ${CHECK.T.cvd})\n\n| | Вид | Пара | Обычное | Протанопия | Дейтеранопия | Тританопия |\n|---|---|---|---|---|---|---|\n`;
      md += run.distinct.map(d => `| ${icon(d.status)} | ${d.kind === 'fill' ? 'заливка' : 'линия'}${d.set === 'extra' ? ', доп.' : ''} | ${CHECK.NAMES[d.a]} — ${CHECK.NAMES[d.b]} | ${CHECK.VISION.map(v => (d.values[v] < CHECK.need(v) ? '**' + d.values[v] + '**' : d.values[v])).join(' | ')} |`).join('\n') + '\n';
      run.distinct.filter(d => d.status === 'fail').forEach(d => fails.push({ where, group: `Различимость, ${d.kind === 'fill' ? 'заливки' : 'линии'}${d.set === 'extra' ? ' (доп. пары)' : ''}`,
        item: `${CHECK.NAMES[d.a]} — ${CHECK.NAMES[d.b]}`, status: 'fail', value: d.failed.map(v => `${CHECK.VISION_NAMES[v]} ${d.values[v]} < ${CHECK.need(v)}`).join(', ') }));
    }
  }
  if (report.errors.length) md += `\n## Ошибки страницы\n\n${report.errors.map(e => '- ' + e).join('\n')}\n`;
  md += `\n## Итог\n\nНе прошло: ${fails.filter(f => f.status === 'fail').length}, требует дополнительной кодировки: ${fails.filter(f => f.status === 'warn').length}.\n`;
  fs.writeFileSync(path.join(OUT, 'report.md'), md);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ ...report, fails }, null, 1));
  const uniq = new Map(); for (const f of fails) { const k = f.status + f.group + f.item + f.value; if (!uniq.has(k)) uniq.set(k, { ...f, where: [f.where] }); else uniq.get(k).where.push(f.where); }
  console.log(`Отчёт: ${path.join(OUT, 'report.md')}`);
  if (report.errors.length) console.log(`Ошибки страницы: ${report.errors.length}\n  ` + report.errors.join('\n  '));
  if (!uniq.size) { console.log('Все проверки пройдены.'); return; }
  console.log(`\nНе пройдено (${uniq.size}):`);
  for (const f of uniq.values()) console.log(`  ${icon(f.status)} [${f.where.join('; ')}] ${f.group}: ${f.item} — ${f.value ?? ''}${f.need ? ' (порог ' + f.need + ')' : ''}${f.fg ? ` ${f.fg} на ${f.bg}` : ''}`);
  process.exitCode = 1;
}

/* названия компонентов для списка «не найдено» — тот же список, что проверяет palette_check.js */
CHECK_COMPONENT_NAMES.push(...(() => { const src = fs.readFileSync(path.join(__dirname, 'palette_check.js'), 'utf8');
  return [...src.matchAll(/^\s*\['([^']+)', '([^']+)', '[^']+', '(?:text|fill|stroke|svgtext|icon|field)'\],?$/gm)].map(m => [m[1], m[2]]); })());

main().catch(e => { console.error(e); process.exit(2); });
