/*
  app.js — логика сайта: вкладки и калькуляторы.

  Схема каждого калькулятора:
    1. Находим форму по id.
    2. Ждём событие submit (нажатие «Рассчитать»).
    3. Читаем числа, считаем по формуле.
    4. Показываем результат в блоке <div class="result">.
*/

// ===================================================================
// ВКЛАДКИ
// ===================================================================
const tabButtons = document.querySelectorAll('[role="tab"]');
const panels = document.querySelectorAll('[role="tabpanel"]');

// Показывает панель с нужным id, остальные прячет
function openTab(id) {
  // Если такой вкладки нет (например, адрес без #) — открываем первую
  if (!document.getElementById(id)) id = tabButtons[0].dataset.tab;

  panels.forEach(panel => { panel.hidden = panel.id !== id; });
  tabButtons.forEach(button => {
    const active = button.dataset.tab === id;
    button.setAttribute('aria-selected', active);
    // Прокручиваем ряд вкладок так, чтобы активная была видна (важно на телефоне)
    if (active) button.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
}

// Клик по вкладке: меняем #адрес — а открытие сделает обработчик hashchange ниже
tabButtons.forEach(button => {
  button.addEventListener('click', () => {
    location.hash = button.dataset.tab;
  });
});

// Адрес изменился (клик или кнопка «Назад» в браузере) — открываем вкладку
window.addEventListener('hashchange', () => openTab(location.hash.slice(1)));

// При загрузке страницы открываем вкладку из адреса (или первую)
openTab(location.hash.slice(1));

// ===================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ===================================================================

// Достаёт число из поля формы. Пустое поле -> null («не задано»).
function readNumber(form, name) {
  const text = form.elements[name].value.trim().replace(',', '.');
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

// Число для показа: до 2 знаков после запятой, в русском формате (запятая).
function fmt(number, digits = 2) {
  return Number(number.toFixed(digits)).toLocaleString('ru-RU');
}

// Число для поля ввода: без пробелов и с точкой (так требует <input type="number">).
function plain(number) {
  return String(Number(number.toFixed(3)));
}

// Показывает строки результата (или ошибку) в блоке с нужным id.
function showResult(id, lines, isError = false) {
  const box = document.getElementById(id);
  box.classList.toggle('error', isError);
  box.innerHTML = lines.map(line => `<p>${line}</p>`).join('');
}

// Подключает калькулятор к форме.
function setupCalculator(formId, calculate) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', event => {
    event.preventDefault(); // не перезагружать страницу
    calculate(form);
  });
}

// Стандартные номиналы автоматов, А (ряд по PN-EN 60898-1)
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];

// ===================================================================
// 1. ОМ И МОЩНОСТЬ
// ===================================================================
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

  // Из любой пары находим U и I, а R и P — уже из них
  if (u !== null && i !== null) { /* уже всё есть */ }
  else if (u !== null && r !== null) i = u / r;            // I = U / R
  else if (u !== null && p !== null) i = p / u;            // I = P / U
  else if (i !== null && r !== null) u = i * r;            // U = I × R
  else if (i !== null && p !== null) u = p / i;            // U = P / I
  else { u = Math.sqrt(p * r); i = Math.sqrt(p / r); }     // известны R и P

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

document.getElementById('ohm-form').addEventListener('reset', () => showResult('ohm-result', []));

// ===================================================================
// 2. НАГРУЗКА И АВТОМАТ
// ===================================================================
setupCalculator('load-form', form => {
  const p = readNumber(form, 'p');
  const cos = readNumber(form, 'cos');
  const phases = Number(form.elements.phase.value);

  if (!p || !cos || cos > 1) {
    showResult('load-result', ['Проверьте мощность и cos φ (от 0,1 до 1).'], true);
    return;
  }

  // Однофазная: I = P / (U × cos φ);  трёхфазная: I = P / (√3 × U × cos φ)
  const current = phases === 1 ? p / (230 * cos) : p / (Math.sqrt(3) * 400 * cos);
  const breaker = BREAKERS.find(b => b >= current);

  showResult('load-result', [
    `Ток нагрузки I<sub>B</sub>: <b>${fmt(current)} А</b>`,
    breaker
      ? `Автомат: <b>B${breaker}</b>. Сечение кабеля под него подберите на вкладке «Подбор кабеля».`
      : 'Ток больше 63 А — нужен расчёт по проекту.',
  ]);
});

// ===================================================================
// 3. ПОДБОР КАБЕЛЯ (PN-HD 60364-5-52)
// ===================================================================
// Допустимый ток Iz, А: медь, ПВХ, 30 °C.
// Ключ "2" — две нагруженные жилы (1 фаза), "3" — три (3 фазы).
const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35];
const IZ = {
  A1: { 2: [14.5, 19.5, 26, 34, 46, 61, 80, 99],     3: [13.5, 18, 24, 31, 42, 56, 73, 89] },
  B1: { 2: [17.5, 24, 32, 41, 57, 76, 101, 125],     3: [15.5, 21, 28, 36, 50, 68, 89, 110] },
  B2: { 2: [16.5, 23, 30, 38, 52, 69, 90, 111],      3: [15, 20, 27, 34, 46, 62, 80, 99] },
  C:  { 2: [19.5, 27, 36, 46, 63, 85, 112, 138],     3: [17.5, 24, 32, 41, 57, 76, 96, 119] },
};

setupCalculator('cable-form', form => {
  const ib = readNumber(form, 'i');
  const method = form.elements.method.value;
  const phase = form.elements.phase.value;

  if (!ib) {
    showResult('cable-result', ['Введите ток нагрузки.'], true);
    return;
  }

  const breaker = BREAKERS.find(b => b >= ib);   // первое условие: In ≥ IB
  if (!breaker) {
    showResult('cable-result', ['Ток больше 63 А — подбирайте кабель по проекту.'], true);
    return;
  }

  // Идём по сечениям от меньшего к большему и берём первое, где Iz ≥ In
  const table = IZ[method][phase];
  const index = table.findIndex(iz => iz >= breaker);

  if (index === -1) {
    showResult('cable-result', ['Нужно сечение больше 35 мм² — по проекту.'], true);
    return;
  }

  showResult('cable-result', [
    `Сечение: <b>${fmt(SECTIONS[index], 1)} мм²</b> (I<sub>z</sub> = ${fmt(table[index], 1)} А)`,
    `Автомат: <b>B${breaker}</b>`,
    `Проверка: I<sub>B</sub> ${fmt(ib)} А ≤ I<sub>n</sub> ${breaker} А ≤ I<sub>z</sub> ${fmt(table[index], 1)} А ✅`,
    'Если рядом проложено несколько кабелей или жарко — допустимый ток снижается, берите сечение на ступень больше.',
  ]);
});

// ===================================================================
// 4. ПОТЕРЯ НАПРЯЖЕНИЯ
// ===================================================================
setupCalculator('drop-form', form => {
  const l = readNumber(form, 'l');
  const i = readNumber(form, 'i');
  const s = readNumber(form, 's');
  const cos = readNumber(form, 'cos');
  const gamma = Number(form.elements.metal.value);  // проводимость, м/(Ом·мм²)
  const phases = Number(form.elements.phase.value);

  if (!l || !i || !s || !cos || cos > 1) {
    showResult('drop-result', ['Заполните длину, ток, сечение и cos φ (от 0,1 до 1).'], true);
    return;
  }

  const u = phases === 1 ? 230 : 400;
  // 1 фаза: ток идёт туда и обратно, поэтому множитель 200 (= 2 × 100%)
  // 3 фазы: множитель 100 × √3
  const k = phases === 1 ? 200 : 100 * Math.sqrt(3);
  const percent = (k * l * i * cos) / (gamma * s * u);
  const volts = (percent / 100) * u;

  const ok = percent <= 3;
  showResult('drop-result', [
    `Потеря напряжения: <b>${fmt(percent)}%</b> (${fmt(volts)} В)`,
    `Напряжение у прибора: <b>${fmt(u - volts)} В</b>`,
    ok ? '✅ В пределах 3% (N SEP-E-002).' : '❌ Больше 3% — увеличьте сечение или укоротите линию.',
  ], !ok);
});
