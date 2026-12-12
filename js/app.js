/*
  app.js — логика калькуляторов.

  Общая схема каждого калькулятора:
    1. Находим форму на странице по её id.
    2. «Слушаем» событие submit (нажатие кнопки «Рассчитать»).
    3. Читаем числа из полей, считаем по формуле.
    4. Выводим результат в блок <div class="result">.
*/

// ===== Вспомогательные функции (используются всеми калькуляторами) =====

// Достаёт число из поля формы. Пустое поле -> null (значит «не задано»).
function readNumber(form, name) {
  const text = form.elements[name].value.trim().replace(',', '.'); // разрешаем запятую
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

// Красиво округляет число: 2 знака после запятой, лишние нули убираем.
function fmt(number, digits = 2) {
  return Number(number.toFixed(digits)).toLocaleString('ru-RU');
}

// Число для поля ввода: без пробелов и с точкой (так требует <input type="number">).
function plain(number) {
  return String(Number(number.toFixed(3)));
}

// Показывает результат (массив строк) или ошибку в нужном блоке.
function showResult(id, lines, isError = false) {
  const box = document.getElementById(id);
  box.classList.toggle('error', isError);
  box.innerHTML = lines.map(line => `<p>${line}</p>`).join('');
}

// Подключает калькулятор: при отправке формы вызывает функцию расчёта.
function setupCalculator(formId, calculate) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', event => {
    event.preventDefault(); // не даём браузеру перезагрузить страницу
    calculate(form);
  });
}

// ===== 1. Закон Ома =====
// Идея: из любых двух величин сначала находим U и I, а R и P — уже из них.
setupCalculator('ohm-form', form => {
  let u = readNumber(form, 'u');
  let i = readNumber(form, 'i');
  const r = readNumber(form, 'r');
  const p = readNumber(form, 'p');

  const filled = [u, i, r, p].filter(v => v !== null).length;
  if (filled !== 2) {
    showResult('ohm-result', ['Заполните ровно два поля, остальные оставьте пустыми.'], true);
    return;
  }
  if ([u, i, r, p].some(v => v === 0)) {
    showResult('ohm-result', ['Значения должны быть больше нуля.'], true);
    return;
  }

  // Находим U и I в зависимости от того, что известно
  if (u !== null && i !== null) { /* уже всё есть */ }
  else if (u !== null && r !== null) i = u / r;            // I = U / R
  else if (u !== null && p !== null) i = p / u;            // I = P / U
  else if (i !== null && r !== null) u = i * r;            // U = I × R
  else if (i !== null && p !== null) u = p / i;            // U = P / I
  else { u = Math.sqrt(p * r); i = Math.sqrt(p / r); }     // известны R и P

  // Записываем ответы обратно в поля — так удобно видеть всё сразу
  form.elements.u.value = plain(u);
  form.elements.i.value = plain(i);
  form.elements.r.value = plain(u / i);
  form.elements.p.value = plain(u * i);

  showResult('ohm-result', [
    `Напряжение: <b>${fmt(u)} В</b>`,
    `Ток: <b>${fmt(i)} А</b>`,
    `Сопротивление: <b>${fmt(u / i)} Ом</b>`,
    `Мощность: <b>${fmt(u * i)} Вт</b>`,
  ]);
});

// ===== 2. Ток по мощности =====
// Стандартный ряд номиналов автоматических выключателей, А
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];

setupCalculator('power-form', form => {
  const p = readNumber(form, 'p');
  const cos = readNumber(form, 'cos');
  const phases = Number(form.elements.phase.value);

  if (!p || !cos || cos > 1) {
    showResult('power-result', ['Проверьте мощность и cos φ (от 0,1 до 1).'], true);
    return;
  }

  // Однофазная: I = P / (U × cos φ)
  // Трёхфазная: I = P / (√3 × U × cos φ)
  const current = phases === 1
    ? p / (230 * cos)
    : p / (Math.sqrt(3) * 400 * cos);

  // Ищем первый автомат, номинал которого не меньше тока
  const breaker = BREAKERS.find(b => b >= current);

  showResult('power-result', [
    `Ток нагрузки: <b>${fmt(current)} А</b>`,
    breaker
      ? `Ближайший автомат по току: <b>${breaker} А</b> (проверьте, что кабель выдерживает этот ток!)`
      : 'Ток больше 125 А — нужен расчёт по проекту.',
  ]);
});

// ===== 3. Сечение кабеля =====
// Таблица 1.3.4 ПУЭ, медные провода. Ключ — сечение в мм², значение — допустимый ток в А.
const CABLE_TABLE = [
  { s: 1.5, open: 23, pipe: 19 },
  { s: 2.5, open: 30, pipe: 27 },
  { s: 4,   open: 41, pipe: 38 },
  { s: 6,   open: 50, pipe: 46 },
  { s: 10,  open: 80, pipe: 70 },
  { s: 16,  open: 100, pipe: 85 },
  { s: 25,  open: 140, pipe: 115 },
  { s: 35,  open: 170, pipe: 135 },
];

setupCalculator('cable-form', form => {
  const current = readNumber(form, 'i');
  const method = form.elements.method.value; // 'open' или 'pipe'

  if (!current) {
    showResult('cable-result', ['Введите ток нагрузки.'], true);
    return;
  }

  // Берём первую строку таблицы, где допустимый ток >= нашего тока
  const row = CABLE_TABLE.find(item => item[method] >= current);

  if (!row) {
    showResult('cable-result', ['Ток больше 135–170 А — подбирайте кабель по проекту.'], true);
    return;
  }

  showResult('cable-result', [
    `Минимальное сечение: <b>${fmt(row.s, 1)} мм²</b> (допустимо до ${row[method]} А)`,
    'Совет: на практике часто берут сечение на ступень больше — с запасом.',
  ]);
});

// ===== 4. Падение напряжения =====
setupCalculator('drop-form', form => {
  const length = readNumber(form, 'l');
  const current = readNumber(form, 'i');
  const section = readNumber(form, 's');
  const rho = Number(form.elements.metal.value);   // удельное сопротивление, Ом·мм²/м
  const phases = Number(form.elements.phase.value);

  if (!length || !current || !section) {
    showResult('drop-result', ['Заполните длину, ток и сечение.'], true);
    return;
  }

  // Однофазная: ток идёт «туда и обратно», поэтому длина × 2
  //   ΔU = 2 × L × I × ρ / S
  // Трёхфазная (симметричная нагрузка):
  //   ΔU = √3 × L × I × ρ / S
  const k = phases === 1 ? 2 : Math.sqrt(3);
  const voltage = phases === 1 ? 230 : 400;
  const drop = (k * length * current * rho) / section;
  const percent = (drop / voltage) * 100;

  const ok = percent <= 5;
  showResult('drop-result', [
    `Падение напряжения: <b>${fmt(drop)} В</b> (${fmt(percent)}%)`,
    `Напряжение у потребителя: <b>${fmt(voltage - drop)} В</b>`,
    ok
      ? '✅ В пределах нормы (до 5%).'
      : '❌ Больше 5% — увеличьте сечение кабеля.',
  ], !ok);
});

// Кнопка «Очистить» в законе Ома: стираем и результат
document.getElementById('ohm-form').addEventListener('reset', () => {
  showResult('ohm-result', []);
});
