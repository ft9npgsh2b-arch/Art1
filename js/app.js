/*
  app.js — логика сайта: экраны (меню и инструменты), настройки, шкалы и калькуляторы.
  Переводы и функция t('ключ', {переменные}) — в js/i18n.js (подключается раньше).

  «Вид» (view) — функция, которая рисует блок на текущем языке. Виды хранятся в объекте views
  и вызываются заново при смене языка — так уже показанные результаты тоже переводятся.
*/

// ===================================================================
// ЭКРАНЫ: меню и инструменты
// ===================================================================
const TOOLS = ['ohm', 'load', 'fuse', 'cable', 'heat', 'drop', 'table', 'colors', 'safety'];
const backBtn = document.getElementById('back');
const titleEl = document.getElementById('screen-title');

// Показывает меню (id не из списка) или один инструмент.
// Экраны называются p-menu, p-ohm… а в адресе — #ohm: если бы id совпадал с адресом,
// браузер сам прокручивал бы страницу к этому элементу.
function showScreen(id) {
  const tool = TOOLS.includes(id) ? id : null;
  document.getElementById('p-menu').hidden = !!tool;
  TOOLS.forEach(name => { document.getElementById('p-' + name).hidden = name !== tool; });
  backBtn.hidden = !tool;                                   // стрелка «назад» — только в инструменте
  titleEl.dataset.i18n = tool ? 'tab.' + tool : 'menu.title';
  titleEl.innerHTML = t(titleEl.dataset.i18n);
  window.scrollTo(0, 0);
}
const currentScreen = () => location.hash.slice(1);

document.querySelectorAll('.card[data-tab]').forEach(card =>
  card.addEventListener('click', () => { location.hash = card.dataset.tab; }));
backBtn.addEventListener('click', () => { location.hash = 'menu'; });
window.addEventListener('hashchange', () => showScreen(currentScreen()));

// ===================================================================
// НАСТРОЙКИ: язык и тема
// ===================================================================
const sheet = document.getElementById('settings');
const gear = document.getElementById('gear');

function openSettings() { sheet.hidden = false; sheet.querySelector('.opts button').focus(); }
function closeSettings() { sheet.hidden = true; gear.focus(); }
gear.addEventListener('click', openSettings);
document.getElementById('set-close').addEventListener('click', closeSettings);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSettings(); });   // клик мимо окна
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSettings(); });

// Подсвечивает выбранные кнопки в настройках
function markOptions() {
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === currentLang));
  const light = document.documentElement.classList.contains('light');
  document.querySelectorAll('[data-theme-set]').forEach(b =>
    b.setAttribute('aria-pressed', (b.dataset.themeSet === 'light') === light));
}

document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  saveLanguage(b.dataset.lang);
  setLanguage(b.dataset.lang);
}));

document.querySelectorAll('[data-theme-set]').forEach(b => b.addEventListener('click', () => {
  const light = b.dataset.themeSet === 'light';
  document.documentElement.classList.toggle('light', light);
  try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { /* не страшно */ }
  window.dispatchEvent(new Event('themechange'));          // фон перерисуется в новых цветах
  markOptions();
}));

// ===================================================================
// ВИДЫ: результаты и шкалы
// ===================================================================
const views = {};
function setView(id, draw) { views[id] = draw; draw(); }
function clearView(id) { delete views[id]; document.getElementById(id).innerHTML = ''; }

// Результат: buildLines() возвращает массив строк (HTML). Пустые строки пропускаются.
function showResult(id, buildLines, isError = false) {
  setView(id, () => {
    const box = document.getElementById(id);
    box.classList.toggle('error', isError);
    box.innerHTML = buildLines().filter(Boolean).map(line => `<p>${line}</p>`).join('');
  });
}
function showError(id, key, gaugeId) {
  if (gaugeId) clearView(gaugeId);
  showResult(id, () => [t(key)], true);
}
// Строка «Введено: …» — чтобы после очистки полей было видно, что считали
const given = parts => `<span class="given">${t('res.given')}: ${parts.filter(Boolean).join(' · ')}</span>`;
// Итоговая строка зелёным (норма) или красным (плохо) — вместо галочек
const verdict = (ok, text) => `<span class="${ok ? 'ok' : 'bad'}">${text}</span>`;

// ===================================================================
// ШКАЛА С НЕОНОВЫМ СВЕЧЕНИЕМ
// ===================================================================
const GREEN = '#2bff88', YELLOW = '#ffe03a', ORANGE = '#ff9a1a', RED = '#ff2e5b';
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Цвет шкалы в точке value: смешиваем два соседних цвета пропорционально (интерполяция)
function colorAt(stops, value) {
  if (value <= stops[0][0]) return stops[0][1];
  for (let k = 1; k < stops.length; k++) {
    const [v1, c1] = stops[k - 1], [v2, c2] = stops[k];
    if (value <= v2) {
      const f = v2 === v1 ? 1 : (value - v1) / (v2 - v1);
      const a = hexToRgb(c1), b = hexToRgb(c2);
      return '#' + a.map((x, j) => Math.round(x + (b[j] - x) * f).toString(16).padStart(2, '0')).join('');
    }
  }
  return stops[stops.length - 1][1];
}

// spec: { title, value, text, min, max, stops, ticks:[[значение, подпись]], caption }
function renderGauge(id, spec) {
  const el = document.getElementById(id);
  const fresh = !el.querySelector('.g-track');
  if (fresh) {
    el.innerHTML = `
      <div class="g-head"><span class="g-title"></span><span class="g-val"></span></div>
      <div class="g-track"><div class="g-needle" style="left:0%"></div></div>
      <div class="g-ticks"></div>
      <div class="g-caption"></div>`;
  }
  const pos = v => Math.max(0, Math.min(100, (v - spec.min) / (spec.max - spec.min) * 100));
  el.querySelector('.g-title').textContent = spec.title;
  el.querySelector('.g-val').textContent = spec.text;
  el.querySelector('.g-caption').textContent = spec.caption;
  el.querySelector('.g-track').style.background =
    `linear-gradient(90deg, ${spec.stops.map(([v, c]) => `${c} ${pos(v)}%`).join(', ')})`;
  el.querySelector('.g-ticks').innerHTML =
    spec.ticks.map(([v, label]) => `<span style="left:${pos(v)}%">${label}</span>`).join('');
  el.style.setProperty('--glow', colorAt(spec.stops, spec.value));   // цвет свечения = цвет под указателем

  const needle = el.querySelector('.g-needle');
  if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => { needle.style.left = pos(spec.value) + '%'; }));
  else needle.style.left = pos(spec.value) + '%';
}
function showGauge(id, buildSpec) { setView(id, () => renderGauge(id, buildSpec())); }
const zone = (value, zones) => t((zones.find(([upTo]) => value <= upTo) || zones[zones.length - 1])[1]);

// Шкала «загрузки» в процентах — для автомата, предохранителя и кабеля
function loadGauge(id, titleKey, percent) {
  showGauge(id, () => ({
    title: t(titleKey), value: percent, text: `${fmt(percent, 0)}%`,
    min: 0, max: 120,
    stops: [[0, GREEN], [65, GREEN], [85, YELLOW], [100, ORANGE], [108, RED], [120, RED]],
    ticks: [[0, '0%'], [50, '50%'], [80, '80%'], [100, '100%']],
    caption: zone(percent, [[80, 'g.ok'], [100, 'g.warn'], [Infinity, 'g.bad']]),
  }));
}
const dropStops = (L, max) => [[0, GREEN], [0.6 * L, GREEN], [0.85 * L, YELLOW], [L, ORANGE], [1.15 * L, RED], [max, RED]];
function dropGauge(id, title, pct, L, captionOverride) {
  const max = 2 * L;
  showGauge(id, () => ({
    title: typeof title === 'function' ? title() : t(title), value: pct, text: `${fmt(pct)}%`,
    min: 0, max, stops: dropStops(L, max),
    ticks: [[0, '0%'], [L / 2, fmt(L / 2, 1) + '%'], [L, L + '%'], [max, max + '%']],
    caption: captionOverride ? captionOverride() : zone(pct, [[0.85 * L, 'drop.ok'], [L, 'drop.warn'], [Infinity, 'drop.bad']]),
  }));
}

// ===================================================================
// ЯЗЫК
// ===================================================================
function setLanguage(lang) {
  applyLanguage(lang);                           // все надписи (i18n.js)
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  Object.values(views).forEach(draw => draw());  // все показанные результаты и шкалы
  markOptions();
}

// ===================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ===================================================================
// Число из поля. Пустое поле → значение по умолчанию (data-def, серая подсказка) или null.
function readNumber(form, name) {
  const el = form.elements[name];
  const text = el.value.trim().replace(',', '.');
  if (text === '') return el.dataset.def !== undefined ? Number(el.dataset.def) : null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
// После удачного расчёта очищаем поля — можно сразу вводить новые числа
function clearInputs(form) {
  form.querySelectorAll('input').forEach(input => { input.value = ''; });
}

const fmt = (n, digits = 2) => Number(n.toFixed(digits)).toLocaleString(LOCALES[currentLang]);
const V = n => `${fmt(n)} ${t('unit.V')}`;
const A = n => `${fmt(n)} ${t('unit.A')}`;
const W = n => `${fmt(n, n >= 100 ? 0 : 2)} ${t('unit.W')}`;
const OHM = n => `${fmt(n)} ${t('unit.Ohm')}`;
const MM2 = n => `${fmt(n, 1)} ${t('unit.mm2')}`;
const M = n => `${fmt(n, 1)} ${t('unit.m')}`;
const DEG = n => `${fmt(n, 0)} °C`;
const SYS = sys => t('sys.' + sys);

function setupCalculator(formId, calculate) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', e => { e.preventDefault(); calculate(form); });
  return form;
}

// Род тока: подставляем типичное напряжение серой подсказкой и выключаем cos φ для DC
const DEFAULT_VOLTAGE = { dc: 24, ac1: 230, ac3: 400 };
function setupSystem(form) {
  const sys = form.elements.sys, u = form.elements.u, cos = form.elements.cos;
  if (!sys) return form;
  if (u) u.addEventListener('input', () => { u.dataset.edited = '1'; });
  const update = () => {
    if (u) {
      u.placeholder = u.dataset.def = DEFAULT_VOLTAGE[sys.value];
      if (u.value !== '' && !u.dataset.edited) u.value = DEFAULT_VOLTAGE[sys.value];  // таблица хранит значения в полях
    }
    if (cos) cos.disabled = sys.value === 'dc';      // у постоянного тока нет cos φ
  };
  sys.addEventListener('change', update);
  update();
  return form;
}

// Кнопки-примеры: заполняют форму и сразу считают
document.querySelectorAll('.chips').forEach(group => group.addEventListener('click', e => {
  const chip = e.target.closest('[data-ex]');
  if (!chip) return;
  const form = document.getElementById(group.dataset.form);
  clearInputs(form);
  const values = JSON.parse(chip.dataset.ex);
  if (values.sys) { form.elements.sys.value = values.sys; form.elements.sys.dispatchEvent(new Event('change')); }
  Object.entries(values).forEach(([name, value]) => { if (name !== 'sys') form.elements[name].value = value; });
  form.requestSubmit();
}));

function currentFromPower(p, u, sys, cos) {
  if (sys === 'dc') return p / u;
  if (sys === 'ac1') return p / (u * cos);
  return p / (Math.sqrt(3) * u * cos);
}
const loadedConductors = sys => (sys === 'ac3' ? 3 : 2);

// ===================================================================
// ДАННЫЕ
// ===================================================================
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
const FUSES_GG = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
const FUSES_DC = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500];

// Сечения, мм², и допустимые токи Iz, А (медь, ПВХ) по PN-HD 60364-5-52.
// C — на стене/конструкции, E — на лотке/в воздухе (воздух 30 °C), D — в трубе в земле (грунт 20 °C).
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
const AL_FACTOR = 0.78;
const GAMMA = { cu: 56, al: 34 };
const RHO20 = { cu: 0.0178, al: 0.0286 };
const ALPHA = { cu: 0.00393, al: 0.00403 };

function voltageDrop(sys, l, i, s, mat, cos) {
  const k = sys === 'ac3' ? Math.sqrt(3) : 2;
  return (k * l * i * (sys === 'dc' ? 1 : cos)) / (GAMMA[mat] * s);
}

// ===================================================================
// 1. ЗАКОН ОМА
// ===================================================================
const ohmForm = setupCalculator('ohm-form', form => {
  let u = readNumber(form, 'u'), i = readNumber(form, 'i');
  const r = readNumber(form, 'r'), p = readNumber(form, 'p');
  if ([u, i, r, p].filter(v => v !== null).length !== 2) return showError('ohm-result', 'err.two');
  if ([u, i, r, p].some(v => v !== null && v <= 0)) return showError('ohm-result', 'err.zero');

  // Что ввёл пользователь — для строки «Введено»
  const entered = { u, i, r, p };

  if (u !== null && i !== null) { /* всё есть */ }
  else if (u !== null && r !== null) i = u / r;            // I = U / R
  else if (u !== null && p !== null) i = p / u;            // I = P / U
  else if (i !== null && r !== null) u = i * r;            // U = I × R
  else if (i !== null && p !== null) u = p / i;            // U = P / I
  else { u = Math.sqrt(p * r); i = Math.sqrt(p / r); }     // известны R и P
  const R = u / i, P = u * i;

  showResult('ohm-result', () => [
    given([entered.u !== null && V(entered.u), entered.i !== null && A(entered.i),
           entered.r !== null && OHM(entered.r), entered.p !== null && W(entered.p)]),
    `${t('res.u')}: <b>${V(u)}</b> &nbsp; ${t('res.i')}: <b>${A(i)}</b>`,
    `${t('res.r')}: <b>${OHM(R)}</b> &nbsp; ${t('res.p')}: <b>${W(P)}</b>`,
    `<span class="note">${t('ohm.explain', { u: V(u), i: A(i), p: W(P), r: OHM(R) })}</span>`,
  ]);
  clearInputs(form);
});
ohmForm.addEventListener('reset', () => clearView('ohm-result'));

// ===================================================================
// 2. НАГРУЗКА И АВТОМАТ
// ===================================================================
setupSystem(setupCalculator('load-form', form => {
  const p = readNumber(form, 'p'), u = readNumber(form, 'u'), cos = readNumber(form, 'cos');
  const sys = form.elements.sys.value, kind = form.elements.kind.value;
  if (!p || !u || (sys !== 'dc' && (!cos || cos > 1))) return showError('load-result', 'err.load', 'load-gauge');

  const current = currentFromPower(p, u, sys, cos);
  const rating = BREAKERS.find(b => b >= current);
  if (!rating) return showError('load-result', 'err.big', 'load-gauge');
  const percent = (current / rating) * 100;

  showResult('load-result', () => [
    given([W(p), SYS(sys), V(u), sys !== 'dc' && `cos φ ${fmt(cos)}`]),
    `${t('res.current')}: <b>${A(current)}</b>`,
    `${t('res.breaker')}: <b>${kind}${rating}</b> <span class="note">(${t('kind.why.' + kind)})</span>`,
    `<span class="note">${t('load.explain', { b: kind + rating, i: A(current), pct: fmt(percent, 0) + '%' })}</span>`,
    sys === 'dc' ? `<span class="note">${t('load.dc')}</span>` : '',
  ]);
  loadGauge('load-gauge', 'g.load', percent);
  clearInputs(form);
}));

// ===================================================================
// 3. ПРЕДОХРАНИТЕЛЬ
// ===================================================================
const fuseForm = setupCalculator('fuse-form', form => {
  const ib = readNumber(form, 'i'), iz = readNumber(form, 'iz');
  const type = form.elements.type.value;
  if (!ib) return showError('fuse-result', 'err.noI', 'fuse-gauge');
  const entered = [t('ft.' + type), `I<sub>B</sub> ${A(ib)}`, iz && `I<sub>z</sub> ${A(iz)}`];

  let rating, lines, ok = true;
  if (type === 'gG') {
    // PN-HD 60364-4-43: IB ≤ In ≤ Iz и I2 ≤ 1,45·Iz; для gG I2 = 1,6·In → In ≤ 0,9·Iz
    rating = FUSES_GG.find(f => f >= ib);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    const max = iz ? 0.9 * iz : null;
    ok = max === null || rating <= max;
    lines = () => [
      given(entered),
      `${t('res.fuse')}: <b>gG ${rating} ${t('unit.A')}</b>`,
      `<span class="note">${t('fuse.gG.rule')}</span>`,
      max !== null ? verdict(ok, ok ? t('fuse.izok', { in: A(rating), max: A(max) }) : t('fuse.izbad', { max: A(max) })) : '',
    ];
  } else if (type === 'motor') {
    // Двигатель: пусковой ток Ir = k·In; предохранитель не должен сгореть при пуске: In ≥ Ir / α
    const kr = readNumber(form, 'kr'), alpha = Number(form.elements.alpha.value);
    const ir = kr * ib, need = Math.max(ib, ir / alpha);
    rating = FUSES_GG.find(f => f >= need);
    const am = FUSES_GG.find(f => f >= ib);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    lines = () => [
      given([...entered, `×${fmt(kr, 1)}`]),
      `${t('res.fuse')}: <b>gG ${rating} ${t('unit.A')}</b>`,
      `<span class="note">${t('fuse.motor.rule', { ir: A(ir), need: A(need) })}</span>`,
      t('fuse.aM', { am: `aM ${am} ${t('unit.A')}` }),
      `<span class="note">${t('fuse.motor.relay')}</span>`,
    ];
  } else {
    // Постоянный ток: In ≥ 1,25·IB и не больше допустимого тока кабеля
    const need = 1.25 * ib;
    rating = FUSES_DC.find(f => f >= need);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    ok = !iz || rating <= iz;
    lines = () => [
      given(entered),
      `${t('res.fuse')}: <b>${rating} ${t('unit.A')} DC</b>`,
      `<span class="note">${t('fuse.dc.rule', { need: A(need) })}</span>`,
      iz ? verdict(ok, ok ? t('fuse.izok', { in: A(rating), max: A(iz) }) : t('fuse.izbad', { max: A(iz) })) : '',
    ];
  }
  showResult('fuse-result', lines, !ok);
  loadGauge('fuse-gauge', 'g.fuse', (ib / rating) * 100);
  clearInputs(form);
});
const updateFuseFields = () => fuseForm.querySelectorAll('[data-show="motor"]')
  .forEach(el => { el.hidden = fuseForm.elements.type.value !== 'motor'; });
fuseForm.elements.type.addEventListener('change', updateFuseFields);
updateFuseFields();

// ===================================================================
// 4. ПОДБОР КАБЕЛЯ — по току и по потере напряжения
// ===================================================================
setupSystem(setupCalculator('cable-form', form => {
  const u = readNumber(form, 'u'), ib = readNumber(form, 'i'), l = readNumber(form, 'l');
  const sys = form.elements.sys.value, method = form.elements.method.value, L = Number(form.elements.limit.value);
  if (!ib || !u || !l) return showError('cable-result', 'err.cable', 'cable-gauge');

  const rating = BREAKERS.find(b => b >= ib);                      // условие 1: In ≥ IB
  if (!rating) return showError('cable-result', 'err.big', 'cable-gauge');
  const table = IZ[method][loadedConductors(sys)];
  const kI = table.findIndex(iz => iz >= rating);                   // условие 2: Iz ≥ In (не перегреется)
  // условие 3: потеря напряжения не больше L% (cos φ = 1 — расчёт с запасом)
  const kD = SECTIONS.findIndex(s => (voltageDrop(sys, l, ib, s, 'cu', 1) / u) * 100 <= L);
  if (kI === -1 || kD === -1) return showError('cable-result', 'err.bigS', 'cable-gauge');

  const k = Math.max(kI, kD), iz = table[k], s = SECTIONS[k];
  const pct = (voltageDrop(sys, l, ib, s, 'cu', 1) / u) * 100;
  const percent = (ib / iz) * 100;

  showResult('cable-result', () => [
    given([A(ib), V(u), M(l), SYS(sys), method]),
    `${t('res.final')}: <b>${MM2(s)}</b> &nbsp; ${t('res.breaker')}: <b>${rating} ${t('unit.A')}</b>`,
    `${t('res.byI')}: ${MM2(SECTIONS[kI])} (I<sub>z</sub> = ${A(table[kI])}) &nbsp;|&nbsp; ${t('res.byDrop')}: ${MM2(SECTIONS[kD])}`,
    `${t('res.check')}: I<sub>B</sub> ${A(ib)} ≤ I<sub>n</sub> ${A(rating)} ≤ I<sub>z</sub> ${A(iz)}`,
    `${t('res.dropAt')}: <b>${fmt(pct)}%</b> (${V((pct / 100) * u)})`,
    kD > kI ? `<span class="note">${t('cable.whyDrop', { l: L + '%' })}</span>` : '',
    `<span class="note">${t('cable.explain', { s: MM2(s), iz: A(iz), ib: A(ib), pct: fmt(percent, 0) + '%' })}</span>`,
    `<span class="note">${t('res.tip')}</span>`,
  ]);
  loadGauge('cable-gauge', 'g.cable', percent);
  clearInputs(form);
}));

// ===================================================================
// 5. НАГРЕВ КАБЕЛЯ (изоляция ПВХ до 70 °C, стандартная температура среды)
// ===================================================================
const T_MAX = 70;
const heatForm = setupCalculator('heat-form', form => {
  const i = readNumber(form, 'i'), l = readNumber(form, 'l');
  const s = Number(form.elements.s.value), mat = form.elements.mat.value;
  const method = form.elements.method.value, sys = form.elements.sys.value, n = loadedConductors(sys);
  if (!i || !l) return showError('heat-result', 'err.heat', 'heat-gauge');

  // При допустимом токе Iz жила нагревается от температуры среды до 70 °C.
  // Нагрев растёт как квадрат тока: ток в 2 раза больше → нагрев в 4 раза больше.
  const amb = AMBIENT[method];
  const iz = IZ[method][n][SECTIONS.indexOf(s)] * (mat === 'al' ? AL_FACTOR : 1);
  const theta = amb + (T_MAX - amb) * (i / iz) ** 2;
  // Сопротивление 1 м жилы при этой температуре и потери: P = n × I² × R
  const r = (RHO20[mat] / s) * (1 + ALPHA[mat] * (theta - 20));
  const perMeter = n * i * i * r, total = perMeter * l;
  const over = theta > T_MAX;

  showResult('heat-result', () => [
    given([A(i), MM2(s), M(l), t('mat.' + mat), method, SYS(sys)]),
    `${t('heat.temp')}: <b>${DEG(theta)}</b> &nbsp; ${t('heat.limit')}: <b>${DEG(T_MAX)}</b>`,
    `${t('heat.iz')}: <b>${A(iz)}</b> (${fmt((i / iz) * 100, 0)}%)`,
    `${t('heat.loss')}: <b>${W(total)}</b> (${W(perMeter)} / ${t('unit.m')})`,
    `<span class="note">${t('heat.like', { w: W(total), l: M(l) })}</span>`,
    `<span class="note">${t('heat.len')}</span>`,
    mat === 'al' ? `<span class="note">${t('heat.al')}</span>` : '',
  ], over);

  const max = 100;
  showGauge('heat-gauge', () => ({
    title: t('g.heat'), value: theta, text: DEG(theta),
    min: 0, max,
    stops: [[0, GREEN], [49, GREEN], [63, YELLOW], [70, ORANGE], [77, RED], [max, RED]],
    ticks: [[0, '0 °C'], [35, '35 °C'], [70, '70 °C'], [max, '100 °C']],
    caption: zone(theta, [[60, 'heat.ok'], [70, 'heat.warn'], [Infinity, 'heat.bad']]),
  }));
  clearInputs(form);
});
heatForm.elements.s.innerHTML = SECTIONS.map(s => `<option value="${s}"${s === 2.5 ? ' selected' : ''}>${s}</option>`).join('');

// ===================================================================
// 6. ПОТЕРЯ НАПРЯЖЕНИЯ
// ===================================================================
setupSystem(setupCalculator('drop-form', form => {
  const u = readNumber(form, 'u'), i = readNumber(form, 'i'), l = readNumber(form, 'l');
  const s = readNumber(form, 's'), cos = readNumber(form, 'cos');
  const sys = form.elements.sys.value, mat = form.elements.mat.value, L = Number(form.elements.limit.value);
  if (!u || !i || !l || !s || (sys !== 'dc' && (!cos || cos > 1))) return showError('drop-result', 'err.drop', 'drop-gauge');

  const du = voltageDrop(sys, l, i, s, mat, cos), pct = (du / u) * 100, ok = pct <= L;
  showResult('drop-result', () => [
    given([V(u), A(i), M(l), MM2(s), t('mat.' + mat), SYS(sys)]),
    `${t('res.loss')}: <b>${fmt(pct)}%</b> (${V(du)})`,
    `${t('res.atLoad')}: <b>${V(u - du)}</b>`,
    verdict(ok, t(ok ? 'res.ok' : 'res.bad', { l: L + '%' })),
    `<span class="note">${t('drop.note')}</span>`,
  ], !ok);
  dropGauge('drop-gauge', 'g.drop', pct, L);
  clearInputs(form);
}));

// ===================================================================
// 7. СЕЧЕНИЕ ПО ПОТЕРЯМ — таблица считается сразу при вводе (поля не очищаются)
// ===================================================================
const tableForm = document.getElementById('table-form');
let tableSel = null;

function updateTable() {
  const f = tableForm;
  const u = readNumber(f, 'u'), i = readNumber(f, 'i'), l = readNumber(f, 'l'), cos = readNumber(f, 'cos');
  const sys = f.elements.sys.value, mat = f.elements.mat.value, L = Number(f.elements.limit.value);
  if (!u || !i || !l || (sys !== 'dc' && (!cos || cos > 1))) {
    clearView('table-gauge');
    return setView('table-out', () => { document.getElementById('table-out').innerHTML = `<div class="dt-row dt-head">${t('err.drop')}</div>`; });
  }
  const n = loadedConductors(sys), max = 2 * L;
  const rows = SECTIONS.map((s, k) => {
    const du = voltageDrop(sys, l, i, s, mat, cos);
    return { k, s, pct: (du / u) * 100, end: u - du, thin: i > IZ.C[n][k] * (mat === 'al' ? AL_FACTOR : 1) };
  });
  const best = rows.find(r => r.pct <= L && !r.thin);
  const sel = rows[tableSel ?? (best ? best.k : rows.length - 1)];
  const from = Math.max(0, Math.min(sel.k - 3, rows.length - 7));
  const shown = rows.slice(from, from + 7).reverse();

  setView('table-out', () => {
    document.getElementById('table-out').innerHTML =
      `<div class="dt-row dt-head"><span></span><span>${t('table.th.s')}</span><span>${t('table.th.drop')}</span><span>${t('table.th.u')}</span></div>` +
      shown.map(r => `
        <div class="dt-row${r.k === sel.k ? ' sel' : ''}${r.thin ? ' thin' : ''}" data-k="${r.k}">
          <span class="dt-mark">${best && r.k === best.k ? '▶' : ''}</span>
          <span>${fmt(r.s, 1)}${r.thin ? `<span class="hot">🔥 ${t('table.thin')}</span>` : ''}</span>
          <span class="dt-pct" style="--c:${colorAt(dropStops(L, max), r.pct)}">${fmt(r.pct, 1)}</span>
          <span>${fmt(r.end, 1)}</span>
        </div>`).join('') +
      (best ? '' : `<div class="dt-row dt-head">${t('table.none')}</div>`);
  });
  dropGauge('table-gauge', () => `${t('g.drop')} · ${MM2(sel.s)}`, sel.pct, L, sel.thin ? () => t('table.thinCaption') : null);
}
setupSystem(tableForm);
tableForm.addEventListener('submit', e => e.preventDefault());
tableForm.addEventListener('input', () => { tableSel = null; updateTable(); });
tableForm.addEventListener('change', () => { tableSel = null; updateTable(); });
document.getElementById('table-out').addEventListener('click', e => {
  const row = e.target.closest('[data-k]');
  if (row) { tableSel = Number(row.dataset.k); updateTable(); }
});

// ===================================================================
// ЗАПУСК
// ===================================================================
setLanguage(detectLanguage());
showScreen(currentScreen());
updateTable();
