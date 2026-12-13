/*
  calc.js — все формулы и таблицы ZEUS в одном месте.
  Здесь нет ничего про страницу (кнопки, тексты) — только числа. Поэтому:
    • сайт подключает этот файл раньше app.js и пользуется функциями отсюда;
    • тесты (папка tests) проверяют эти же функции без браузера.
  Если исправили формулу — запустите тесты:  npm test
*/

// ---------------- ТАБЛИЦЫ ----------------
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
const FUSES_GG = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
const FUSES_DC = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500];
// Сечения, мм², и допустимые токи Iz, А (медь, ПВХ) по PN-HD 60364-5-52.
// C — на стене/конструкции, E — на лотке/в воздухе (30 °C), D — в трубе в земле (20 °C).
// [2] — две нагруженные жилы (DC и 1 фаза), [3] — три (3 фазы).
const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const IZ = {
  C: { 2: [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461],
       3: [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403] },
  E: { 2: [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514],
       3: [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430] },
  D: { 2: [22, 29, 37, 46, 60, 78, 99, 119, 140, 173, 204, 231, 261, 292, 336],
       3: [18, 24, 30, 38, 50, 64, 82, 98, 116, 143, 169, 192, 217, 243, 280] },
};
const AMBIENT = { C: 30, E: 30, D: 20 };      // температура среды, при которой даны таблицы
const AL_FACTOR = 0.78;                       // алюминий держит ~78% тока меди
const GAMMA = { cu: 56, al: 34 };             // проводимость, м/(Ом·мм²)
const RHO20 = { cu: 0.0178, al: 0.0286 };     // удельное сопротивление при 20 °C
const ALPHA = { cu: 0.00393, al: 0.00403 };   // рост сопротивления с температурой
const T_MAX = 70;                             // предел для изоляции ПВХ, °C
const INV_EFF = 0.9;                          // КПД инвертора

// ---------------- ОСНОВНЫЕ ФОРМУЛЫ ----------------
const phaseK = sys => (sys === 'ac3' ? Math.sqrt(3) : 1);
// Ток по мощности: DC — P/U, 1 фаза — P/(U·cos φ), 3 фазы — P/(√3·U·cos φ)
const currentFromPower = (p, u, sys, cos) => p / (phaseK(sys) * u * (sys === 'dc' ? 1 : cos));
const powerFromCurrent = (i, u, sys, cos) => i * phaseK(sys) * u * (sys === 'dc' ? 1 : cos);
// Нагруженные жилы: DC и 1 фаза — 2 (туда и обратно), 3 фазы — 3
const loadedConductors = sys => (sys === 'ac3' ? 3 : 2);
// Потеря напряжения, В: k·L·I·cos φ / (γ·S), k = 2 (DC, 1 фаза) или √3 (3 фазы)
const dropK = sys => (sys === 'ac3' ? Math.sqrt(3) : 2);
const voltageDrop = (sys, l, i, s, mat, cos) => (dropK(sys) * l * i * (sys === 'dc' ? 1 : cos)) / (GAMMA[mat] * s);
// Первое значение из ряда, которое не меньше need
const firstAtLeast = (list, need) => list.find(v => v >= need);

// ---------------- ПОДБОР КАБЕЛЯ ----------------
// По трём условиям: In ≥ IB (автомат), Iz ≥ In (не перегреется), потеря ≤ L%,
// и желаемая загрузка IB/Iz ≤ target% (запас). Возвращает индексы сечений.
function cableSize({ ib, u, l, sys, method, L, target = 100 }) {
  const rating = firstAtLeast(BREAKERS, ib);
  if (!rating) return { error: 'err.big' };
  const table = IZ[method][loadedConductors(sys)];
  const kI = table.findIndex(iz => iz >= rating);
  const kD = SECTIONS.findIndex(s => (voltageDrop(sys, l, ib, s, 'cu', 1) / u) * 100 <= L);
  if (kI === -1 || kD === -1) return { error: 'err.bigS' };
  const kMin = Math.max(kI, kD);
  let k = table.findIndex((iz, n) => n >= kMin && (ib / iz) * 100 <= target);
  if (k === -1) k = table.length - 1;
  return { rating, table, kI, kD, kMin, k, iz: table[k], s: SECTIONS[k], percent: (ib / table[k]) * 100 };
}

// ---------------- НАГРЕВ КАБЕЛЯ ----------------
// При допустимом токе Iz жила нагревается от температуры среды до 70 °C;
// нагрев растёт как квадрат тока. Потери P = n · I² · R(θ).
function heatTemp({ i, s, l, u, mat, method, sys }) {
  const amb = AMBIENT[method], n = loadedConductors(sys);
  const iz = IZ[method][n][SECTIONS.indexOf(s)] * (mat === 'al' ? AL_FACTOR : 1);
  const theta = amb + (T_MAX - amb) * (i / iz) ** 2;
  const r = (RHO20[mat] / s) * (1 + ALPHA[mat] * (theta - 20));
  const perMeter = n * i * i * r, total = perMeter * l;
  const dropPct = u ? (voltageDrop(sys, l, i, s, mat, 1) / u) * 100 : 0;
  const share = u ? (total / powerFromCurrent(i, u, sys, 1)) * 100 : 0;
  return { amb, iz, theta, perMeter, total, dropPct, share };
}

// ---------------- ПРЕДОХРАНИТЕЛЬ ----------------
// gG: In ≥ IB (и In ≤ 0,9·Iz проверяет сайт); двигатель: In ≥ k·IB/α; DC: In ≥ 1,25·IB
function fuseFor({ type, ib, kr = 6, alpha = 2.5 }) {
  if (type === 'gG') return { rating: firstAtLeast(FUSES_GG, ib) };
  if (type === 'motor') {
    const need = Math.max(ib, (kr * ib) / alpha);
    return { rating: firstAtLeast(FUSES_GG, need), need, am: firstAtLeast(FUSES_GG, ib) };
  }
  return { rating: firstAtLeast(FUSES_DC, 1.25 * ib), need: 1.25 * ib };
}

// ---------------- АККУМУЛЯТОРЫ ----------------
// Тип: напряжение по умолчанию, глубина разряда, макс. ток (доля C), заряд относительно номинала, ток заряда (доли C)
const BAT = {
  agm: { u: 12, dod: 0.5, c: 0.3, charge: 14.4 / 12, ch: [0.1, 0.2] },
  gel: { u: 12, dod: 0.5, c: 0.2, charge: 14.1 / 12, ch: [0.1, 0.2] },
  wet: { u: 12, dod: 0.5, c: 0.2, charge: 14.4 / 12, ch: [0.1, 0.2] },
  lfp: { u: 12.8, dod: 0.9, c: 1, charge: 14.4 / 12.8, ch: [0.2, 0.5] },
  li:  { u: 3.7, dod: 0.8, c: 1, charge: 4.2 / 3.7, ch: [0.2, 0.5] },
};
// Соединение: последовательно (s) — напряжения складываются, параллельно (p) — ёмкости,
// последовательно-параллельно (sp) — s штук в цепочке, цепочек n / s
function batteryBank({ type, uOne, ahOne, n, conn, s, load = 0 }) {
  const B = BAT[type];
  const S = conn === 's' ? n : conn === 'p' ? 1 : Math.round(s || 1);
  if (S < 1 || n % S !== 0) return { error: 'bat.err.sp' };
  const P = n / S;
  const uSys = S * uOne, ah = P * ahOne, wh = uSys * ah, usable = wh * B.dod;
  const iMax = B.c * ah, iLoad = load / uSys;
  const hours = load > 0 ? (usable * INV_EFF) / load : 0;
  const design = load > 0 ? Math.min(iLoad, iMax) : iMax;
  const fuse = firstAtLeast(FUSES_DC, 1.25 * design) || FUSES_DC[FUSES_DC.length - 1];
  const k = IZ.E[2].findIndex(iz => iz >= fuse);
  const cable = SECTIONS[k === -1 ? SECTIONS.length - 1 : k];
  return { S, P, uSys, ah, wh, usable, iMax, iLoad, hours, fuse, cable };
}

// ---------------- РЕЗИСТОРЫ ----------------
const RC = {   // цвет: [HEX, цифра, степень множителя, допуск %, ТКС ppm/K]
  black: ['#111111', 0, 0, null, 250], brown: ['#7b4a2a', 1, 1, 1, 100], red: ['#e02424', 2, 2, 2, 50],
  orange: ['#ff8a00', 3, 3, null, 15], yellow: ['#ffd400', 4, 4, null, 25], green: ['#1fa64a', 5, 5, 0.5, 20],
  blue: ['#2f6fe0', 6, 6, 0.25, 10], violet: ['#8b3fd9', 7, 7, 0.1, 5], grey: ['#8a8a8a', 8, 8, 0.05, 1],
  white: ['#f2f2f2', 9, 9, null, null], gold: ['#d4af37', null, -1, 5, null], silver: ['#c0c0c0', null, -2, 10, null],
};
const DIGITS = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];

// Цвета → номинал: цифры подряд × 10^множитель
function resistorValue(digitColors, mulColor, tolColor) {
  const digits = digitColors.map(c => RC[c][1]).join('');
  return { value: Number(digits) * 10 ** RC[mulColor][2], tol: RC[tolColor][3] };
}
// «4.7k», «4k7», «470», «1M», «2R2» → число в омах (или NaN)
function parseOhms(text) {
  let x = String(text).trim().toLowerCase().replace(',', '.').replace(/\s|ω|ом|ohm/g, '');
  x = x.replace(/^(\d+)([rkmg])(\d+)$/, '$1.$3$2').replace(/r$/, '');
  return parseFloat(x) * ({ k: 1e3, m: 1e6, g: 1e9 }[x.slice(-1)] || 1);
}
// Номинал → цвета для nd значащих цифр (2 или 3). null — если не подобрать
function colorsForValue(v, nd) {
  if (!(v > 0)) return null;
  let exp = Math.floor(Math.log10(v) + 1e-9) - (nd - 1);
  let mant = Math.round(v / 10 ** exp);
  if (mant >= 10 ** nd) { mant /= 10; exp++; }
  if (exp < -2 || exp > 9) return null;
  const digits = String(mant).padStart(nd, '0').split('').map(d => DIGITS[Number(d)]);
  if (digits[0] === 'black') return null;
  return { digits, mul: exp >= 0 ? DIGITS[exp] : exp === -1 ? 'gold' : 'silver' };
}

// Для тестов в Node.js: отдаём функции наружу (в браузере этого объекта нет — строка пропускается)
if (typeof module !== 'undefined') {
  module.exports = {
    BREAKERS, FUSES_GG, FUSES_DC, SECTIONS, IZ, BAT, RC, DIGITS,
    currentFromPower, powerFromCurrent, voltageDrop, firstAtLeast,
    cableSize, heatTemp, fuseFor, batteryBank, resistorValue, parseOhms, colorsForValue,
  };
}
