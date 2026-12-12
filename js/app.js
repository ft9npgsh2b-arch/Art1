/*
  app.js — логика сайта: вкладки, язык и калькуляторы.
  Переводы и функция t('ключ') — в файле js/i18n.js (он подключается раньше).

  Схема каждого калькулятора:
    1. Находим форму по id.
    2. Ждём событие submit (нажатие «Рассчитать»).
    3. Читаем числа, считаем по формуле.
    4. Показываем результат через showResult().
*/

// ===================================================================
// ВКЛАДКИ
// ===================================================================
const tabButtons = document.querySelectorAll('[role="tab"]');
const panels = document.querySelectorAll('[role="tabpanel"]');

// Показывает панель с нужным id, остальные прячет
function openTab(id) {
  if (!document.getElementById(id)) id = tabButtons[0].dataset.tab; // нет такой — открываем первую
  panels.forEach(panel => { panel.hidden = panel.id !== id; });
  tabButtons.forEach(button => {
    const active = button.dataset.tab === id;
    button.setAttribute('aria-selected', active);
    if (active) button.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
}

// Клик по вкладке меняет #адрес, а открывает вкладку обработчик hashchange
tabButtons.forEach(button => {
  button.addEventListener('click', () => { location.hash = button.dataset.tab; });
});
window.addEventListener('hashchange', () => openTab(location.hash.slice(1)));

// ===================================================================
// ВЫВОД РЕЗУЛЬТАТОВ (с учётом языка)
// ===================================================================

// Здесь храним «рецепты» показанных результатов: id блока -> функция, которая собирает строки.
// Храним именно функцию, а не готовый текст, — чтобы при смене языка собрать текст заново.
const shownResults = {};

// Показывает результат. buildLines — функция, возвращающая массив строк.
function showResult(id, buildLines, isError = false) {
  shownResults[id] = { buildLines, isError };
  renderResult(id);
}

// Рисует результат в блоке на текущем языке
function renderResult(id) {
  const box = document.getElementById(id);
  const saved = shownResults[id];
  if (!saved) { box.innerHTML = ''; return; }
  box.classList.toggle('error', saved.isError);
  box.innerHTML = saved.buildLines().map(line => `<p>${line}</p>`).join('');
}

// Убирает результат
function clearResult(id) {
  delete shownResults[id];
  renderResult(id);
}

// ===================================================================
// ЯЗЫК
// ===================================================================
const langSelect = document.getElementById('lang');

function setLanguage(lang) {
  applyLanguage(lang);                       // переводим все надписи (функция из i18n.js)
  langSelect.value = currentLang;
  Object.keys(shownResults).forEach(renderResult);  // и уже показанные результаты
  // После смены языка ширина вкладок меняется — снова показываем активную
  openTab(location.hash.slice(1));
}

langSelect.addEventListener('change', () => {
  saveLanguage(langSelect.value);
  setLanguage(langSelect.value);
});

// При загрузке: определяем язык и открываем вкладку из адреса
setLanguage(detectLanguage());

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

// Число для показа — в формате текущего языка (3,5 или 3.5)
function fmt(number, digits = 2) {
  return Number(number.toFixed(digits)).toLocaleString(LOCALES[currentLang]);
}

// Число для поля ввода: без пробелов и с точкой (так требует <input type="number">)
function plain(number) {
  return String(Number(number.toFixed(3)));
}

// Подключает калькулятор к форме
function setupCalculator(formId, calculate) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', event => {
    event.preventDefault(); // не перезагружать страницу
    calculate(form);
  });
}

// Короткая запись ошибки: показать одну строку-перевод красным
function showError(id, key) {
  showResult(id, () => [t(key)], true);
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
  if (filled !== 2) return showError('ohm-result', 'err.two');
  if ([u, i, r, p].some(v => v === 0)) return showError('ohm-result', 'err.zero');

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

  showResult('ohm-result', () => [
    `${t('res.u')}: <b>${fmt(u)} ${t('unit.V')}</b>`,
    `${t('res.i')}: <b>${fmt(i)} ${t('unit.A')}</b>`,
    `${t('res.r')}: <b>${fmt(u / i)} ${t('unit.Ohm')}</b>`,
    `${t('res.p')}: <b>${fmt(u * i)} ${t('unit.W')}</b>`,
  ]);
});

document.getElementById('ohm-form').addEventListener('reset', () => clearResult('ohm-result'));

// ===================================================================
// 2. НАГРУЗКА И АВТОМАТ
// ===================================================================
setupCalculator('load-form', form => {
  const p = readNumber(form, 'p');
  const cos = readNumber(form, 'cos');
  const phases = Number(form.elements.phase.value);

  if (!p || !cos || cos > 1) return showError('load-result', 'err.load');

  // Однофазная: I = P / (U × cos φ);  трёхфазная: I = P / (√3 × U × cos φ)
  const current = phases === 1 ? p / (230 * cos) : p / (Math.sqrt(3) * 400 * cos);
  const breaker = BREAKERS.find(b => b >= current);

  showResult('load-result', () => [
    `${t('res.ib')}: <b>${fmt(current)} ${t('unit.A')}</b>`,
    breaker ? `${t('res.breaker')}: <b>B${breaker}</b>. ${t('res.goCable')}` : t('err.big63'),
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

  if (!ib) return showError('cable-result', 'err.noI');

  const breaker = BREAKERS.find(b => b >= ib);   // первое условие: In ≥ IB
  if (!breaker) return showError('cable-result', 'err.big63');

  // Идём по сечениям от меньшего к большему и берём первое, где Iz ≥ In
  const table = IZ[method][phase];
  const index = table.findIndex(iz => iz >= breaker);
  if (index === -1) return showError('cable-result', 'err.big35');

  const iz = table[index];
  const A = () => t('unit.A');
  showResult('cable-result', () => [
    `${t('res.section')}: <b>${fmt(SECTIONS[index], 1)} ${t('unit.mm2')}</b> (I<sub>z</sub> = ${fmt(iz, 1)} ${A()})`,
    `${t('res.breaker')}: <b>B${breaker}</b>`,
    `${t('res.check')}: I<sub>B</sub> ${fmt(ib)} ${A()} ≤ I<sub>n</sub> ${breaker} ${A()} ≤ I<sub>z</sub> ${fmt(iz, 1)} ${A()} ✅`,
    t('res.tip'),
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

  if (!l || !i || !s || !cos || cos > 1) return showError('drop-result', 'err.drop');

  const u = phases === 1 ? 230 : 400;
  // 1 фаза: ток идёт туда и обратно, поэтому множитель 200 (= 2 × 100%)
  // 3 фазы: множитель 100 × √3
  const k = phases === 1 ? 200 : 100 * Math.sqrt(3);
  const percent = (k * l * i * cos) / (gamma * s * u);
  const volts = (percent / 100) * u;
  const ok = percent <= 3;

  showResult('drop-result', () => [
    `${t('res.loss')}: <b>${fmt(percent)}%</b> (${fmt(volts)} ${t('unit.V')})`,
    `${t('res.atLoad')}: <b>${fmt(u - volts)} ${t('unit.V')}</b>`,
    ok ? t('res.ok') : t('res.bad'),
  ], !ok);
});
