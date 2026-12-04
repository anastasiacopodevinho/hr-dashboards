/* Случайные данные для демо. Настоящих цифр и названий здесь нет: всё считает генератор с фиксированным зерном.
   window.demoData(seed) → набор данных; одно и то же зерно всегда даёт одни и те же значения. */
(() => {
const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const QUARTERS = ['I кв.', 'II кв.', 'III кв.', 'IV кв.', 'I кв.', 'II кв.', 'III кв.', 'IV кв.'].map((q, i) => `${q} ${i < 4 ? 'Y1' : 'Y2'}`);
const LETTERS = 'ABCDEFGHIJKL';

window.demoData = seed => {
  const r = rng(seed), int = (a, b) => Math.round(a + r() * (b - a)), f1 = (a, b) => +(a + r() * (b - a)).toFixed(1);
  const walk = (n, start, step, lo = -Infinity) => { let v = start; return Array.from({ length: n }, () => (v = Math.max(lo, v + (r() - .45) * step), Math.round(v))); };
  const names = (p, n) => Array.from({ length: n }, (_, i) => `${p} ${i + 1}`);
  const series = (n, len, start, step) => Array.from({ length: n }, (_, k) => ({ name: `Серия ${LETTERS[k]}`, values: walk(len, start * (1 - k * .18), step, 0) }));
  const groups = names('Группа', 8), cats = names('Категория', 5);

  const gap = walk(12, 60, 22, 5); gap[int(4, 6)] = null;                      /* пропуск в данных */
  const net = Array.from({ length: 8 }, () => int(-28, 40));
  const fact = walk(12, 6, 14).map((v, i) => i > 8 ? null : v), plan = fact.map((v, i) => i < 8 ? null : (fact[8] ?? 0) + (i - 8) * int(2, 6));
  const stackA = Array.from({ length: 8 }, () => int(20, 60)), stackB = Array.from({ length: 8 }, () => -int(10, 45)), stackC = Array.from({ length: 8 }, () => int(-8, 12));
  const start = int(400, 900), steps = [['Приток', 1], ['Приток', 1], ['Отток', -1], ['Отток', -1], ['Прочее', 0]].map(([g, s], i) => ({ name: `Шаг ${i + 1}`, group: g, value: s === 0 ? int(-12, 12) : s * int(10, 70), highlight: g === 'Прочее' }));
  let fv = int(800, 1500);
  const stages = names('Этап', 5).map((name, i) => ({ name, sub: i ? `в среднем ${int(2, 9)} дн.` : '', value: i ? (fv = Math.round(fv * (.45 + r() * .4))) : fv }));

  return {
    seed, months: MONTHS, quarters: QUARTERS, groups, cats,
    lines: series(3, 12, 120, 30),
    area: gap,
    fact, plan0: plan,
    barsSeries: series(3, 8, 70, 26),
    stack: [{ name: 'Серия A', values: stackA }, { name: 'Серия B', values: stackB }, { name: 'Серия C', values: stackC }],
    net,
    hbars: groups.slice(0, 6).map(label => ({ label, value: int(8, 96) })).sort((a, b) => b.value - a.value),
    donut: [...cats.map(name => ({ name, value: int(6, 60) })), { name: 'Другое', value: int(3, 14) }],
    share: [...cats.slice(0, 4).map(name => ({ name, value: int(8, 40) })), { name: 'Другое', value: int(3, 10) }],
    waterfall: { start: { name: 'На начало', value: start }, steps, end: { name: 'На конец' } },
    stages,
    pyramid: ['до 20', '20–29', '30–39', '40–49', '50–59', '60+'].map(label => ({ label, left: int(8, 90), right: int(8, 90) })),
    pyramidCompare: ['до 20', '20–29', '30–39', '40–49', '50–59', '60+'].map(label => ({ label, left: int(2, 30), right: int(2, 30), leftRef: int(8, 90), rightRef: int(8, 90) })),
    timeline: names('Событие', 5).map((title, i) => ({ date: `${int(1, 28)} ${MONTHS[(i * 2 + int(0, 1)) % 12].toLowerCase()}`, title, text: `Случайное описание события ${i + 1}`, color: i % 3 + 1 })),
    sparks: [walk(12, 50, 16, 0), walk(12, 40, 20, 0), Array.from({ length: 10 }, () => int(-20, 30)), walk(12, 30, 12, 0)],
    kpi: names('Показатель', 5).map((title, i) => ({ title, values: walk(8, 200 + i * 90, 60, 10), series: i + 1 })),
    heat: groups.map(() => QUARTERS.map(() => r() < .06 ? null : f1(0, 12))),
    table: groups.map(g => ({ name: g, a: int(40, 400), b: int(0, 40), c: int(0, 30), d: f1(0, 15) })),
    bullets: groups.slice(0, 6).map(label => { const b = int(20, 80), a = Math.round(b * (.45 + r() * .5)); return { label, value: a / b * 100, sub: `${a} из ${b}` }; }),
    diverge: groups.map(label => ({ label, value: f1(1, 14) })),
    trend: groups.slice(0, 6).map(label => ({ label, values: walk(8, 30, 14, 0) })),
    shareRows: groups.slice(0, 6).map(label => ({ label, parts: [{ name: 'Категория 1', value: int(5, 40) }, { name: 'Категория 2', value: int(3, 25) }, { name: 'Другое', value: int(0, 8) }] })),
    rings: names('Показатель', 5).map(name => ({ name, value: f1(4, 92) })),
    gauges: [{ value: int(35, 95), target: int(60, 90) }, { value: int(10, 70), target: int(40, 80) }],
    scatter: Array.from({ length: 26 }, (_, i) => ({ label: `Объект ${i + 1}`, x: f1(5, 95), y: f1(2, 48), size: int(5, 120), group: `Группа ${LETTERS[i % 3]}` })),
    treemap: [...names('Категория', 9).map(name => ({ name, value: int(4, 90) })), { name: 'Другое', value: int(4, 16) }],
    dumbbell: groups.slice(0, 6).map(label => ({ label, from: int(20, 80), to: int(20, 80) })),
    plan: Array.from({ length: 8 }, () => int(40, 95)),
    orgTree: names('Блок', 3).map((b, i) => ({ id: 'b' + i, label: b, children: names('Отдел ' + (i + 1) + '.', int(2, 3)).map((d, j) => ({ id: `b${i}d${j}`, label: d.replace('. ', '.'), children: Array.from({ length: int(2, 4) }, (_, k) => ({ id: `b${i}d${j}t${k}`, label: `Команда ${i + 1}.${j + 1}.${k + 1}`, count: int(4, 40) })) })) })),
    records: Array.from({ length: 14 }, (_, i) => ({ id: `Запись ${String(int(100, 999))}`, group: groups[int(0, 7)], value: f1(0.5, 9.5) })),
  };
};
})();
