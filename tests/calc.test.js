/*
  Тесты формул ZEUS. Запуск:  npm test   (или  node --test)
  Каждый тест — пример с заранее известным ответом (посчитанным вручную).
  Если кто-то случайно сломает формулу, тест «покраснеет» и покажет, где именно.
*/
const { test } = require('node:test');
const assert = require('node:assert/strict');
const c = require('../js/calc.js');

// Сравнение дробных чисел с допуском (0,005 = до сотых)
const near = (actual, expected, eps = 0.005) =>
  assert.ok(Math.abs(actual - expected) <= eps, `ожидали ${expected}, получили ${actual}`);

test('ток по мощности: 1 фаза, 3 фазы, DC', () => {
  near(c.currentFromPower(2000, 230, 'ac1', 1), 8.696);             // 2000 / 230
  near(c.currentFromPower(3500, 230, 'ac1', 0.95), 16.018);
  near(c.currentFromPower(9000, 400, 'ac3', 1), 12.990);            // 9000 / (√3·400)
  near(c.currentFromPower(60, 12, 'dc', 0.5), 5);                    // у DC cos φ не учитывается
});

test('потеря напряжения: 230 В, 16 А, 30 м, 2,5 мм² — 6,86 В (2,98%)', () => {
  const du = c.voltageDrop('ac1', 30, 16, 2.5, 'cu', 1);
  near(du, 6.857, 0.001);
  near(du / 230 * 100, 2.98, 0.01);
});

test('подбор кабеля: 32 А, 60 м — по току 4 мм², из-за длины 10 мм²', () => {
  const r = c.cableSize({ ib: 32, u: 230, l: 60, sys: 'ac1', method: 'C', L: 3 });
  assert.equal(r.rating, 32);
  assert.equal(c.SECTIONS[r.kI], 4);
  assert.equal(c.SECTIONS[r.kD], 10);
  assert.equal(r.s, 10);
});

test('подбор кабеля: запас 65% даёт сечение больше минимального', () => {
  const min = c.cableSize({ ib: 40, u: 230, l: 10, sys: 'ac1', method: 'C', L: 3 });
  const green = c.cableSize({ ib: 40, u: 230, l: 10, sys: 'ac1', method: 'C', L: 3, target: 65 });
  assert.equal(min.s, 6);
  assert.equal(green.s, 10);
  assert.ok(green.percent <= 65);
});

test('нагрев: 25 А по 2,5 мм² на стене — около 64 °C', () => {
  const h = c.heatTemp({ i: 25, s: 2.5, l: 20, u: 230, mat: 'cu', method: 'C', sys: 'ac1' });
  assert.equal(h.iz, 27);
  near(h.theta, 64.29, 0.01);
  near(h.perMeter, 10.45, 0.02);
});

test('предохранитель: gG, двигатель, DC', () => {
  assert.equal(c.fuseFor({ type: 'gG', ib: 14 }).rating, 16);
  const m = c.fuseFor({ type: 'motor', ib: 15, kr: 6, alpha: 2.5 });    // пуск 90 А / 2,5 = 36 А
  assert.equal(m.rating, 40);
  assert.equal(m.am, 16);
  assert.equal(c.fuseFor({ type: 'dc', ib: 20 }).rating, 25);           // 1,25 × 20
});

test('аккумуляторы: 4 × 12 В 100 Ач, 2S2P — 24 В, 200 Ач, 4 ч 19 мин при 500 Вт', () => {
  const b = c.batteryBank({ type: 'agm', uOne: 12, ahOne: 100, n: 4, conn: 'sp', s: 2, load: 500 });
  assert.equal(b.uSys, 24);
  assert.equal(b.ah, 200);
  assert.equal(b.wh, 4800);
  near(b.hours, 4.32, 0.01);
  assert.equal(b.iMax, 60);
});

test('аккумуляторы: ошибка, если количество не делится на цепочку', () => {
  assert.equal(c.batteryBank({ type: 'agm', uOne: 12, ahOne: 100, n: 4, conn: 'sp', s: 3 }).error, 'bat.err.sp');
});

test('резистор: цвета → номинал', () => {
  assert.deepEqual(c.resistorValue(['yellow', 'violet'], 'red', 'gold'), { value: 4700, tol: 5 });
  assert.deepEqual(c.resistorValue(['brown', 'black', 'black'], 'brown', 'brown'), { value: 1000, tol: 1 });
});

test('резистор: номинал → цвета, и разбор записи «4k7»', () => {
  near(c.parseOhms('4k7'), 4700);
  near(c.parseOhms('2.2M'), 2.2e6);
  assert.deepEqual(c.colorsForValue(220, 2), { digits: ['red', 'red'], mul: 'brown' });
  assert.deepEqual(c.colorsForValue(4750, 3), { digits: ['yellow', 'violet', 'green'], mul: 'brown' });
  assert.equal(c.colorsForValue(0, 2), null);
});
