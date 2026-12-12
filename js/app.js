/*
  app.js — логика сайта: вкладки-карточки, язык, шкалы и калькуляторы.
  Переводы и функция t('ключ', {переменные}) — в js/i18n.js (подключается раньше).

  Главная идея вывода: «вид» (view) — это функция, которая рисует блок на текущем языке.
  Мы запоминаем виды в объекте views и при смене языка просто вызываем их снова.
*/

// ===================================================================
// ВКЛАДКИ-КАРТОЧКИ
// ===================================================================
const cards = document.querySelectorAll('[role="tab"]');
const panels = document.querySelectorAll('[role="tabpanel"]');
const cardRow = document.querySelector('.cards');

// Панели называются p-ohm, p-load… а в адресе — просто #ohm.
// Если бы id панели совпадал с адресом, браузер сам прокручивал бы к ней и прятал карточки.
function openTab(id) {
  if (!document.getElementById('p-' + id)) id = cards[0].dataset.tab;
  panels.forEach(p => { p.hidden = p.id !== 'p-' + id; });
  cards.forEach(card => {
    const active = card.dataset.tab === id;
    card.setAttribute('aria-selected', active);
    if (active) card.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  });
}
cards.forEach(card => card.addEventListener('click', () => { location.hash = card.dataset.tab; }));
window.addEventListener('hashchange', () => openTab(location.hash.slice(1)));

// Стрелки ‹ › прокручивают ряд карточек на две карточки
document.getElementById('prev').addEventListener('click', () => cardRow.scrollBy({ left: -450, behavior: 'smooth' }));
document.getElementById('next').addEventListener('click', () => cardRow.scrollBy({ left: 450, behavior: 'smooth' }));
// Стрелки клавиатуры ← → переключают вкладки, когда фокус на карточке
cardRow.addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const list = [...cards];
  const i = list.findIndex(c => c.dataset.tab === location.hash.slice(1));
  const next = list[(Math.max(i, 0) + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
  next.focus();
  location.hash = next.dataset.tab;
});

// ===================================================================
// ВИДЫ: результаты и шкалы, которые перерисовываются при смене языка
// ===================================================================
const views = {};

function setView(id, draw) { views[id] = draw; draw(); }
function clearView(id) { delete views[id]; document.getElementById(id).innerHTML = ''; }

// Результат: buildLines() возвращает массив строк (HTML)
function showResult(id, buildLines, isError = false) {
  setView(id, () => {
    const box = document.getElementById(id);
    box.classList.toggle('error', isError);
    box.innerHTML = buildLines().filter(Boolean).map(line => `<p>${line}</p>`).join('');
  });
}
function showError(id, key, gaugeId) {
  if (gaugeId) clearView(gaugeId);   // при ошибке шкалу убираем
  showResult(id, () => [t(key)], true);
}

// ===================================================================
// ШКАЛА С НЕОНОВЫМ СВЕЧЕНИЕМ
// ===================================================================
const GREEN = '#3dff8f', YELLOW = '#ffd23f', ORANGE = '#ff9f1c', RED = '#ff3b5c';

// Превращает '#ff9f1c' в [255, 159, 28]
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Цвет шкалы в точке value. stops — список [значение, цвет].
// Между двумя соседними точками цвет смешивается пропорционально (интерполяция).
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

// Рисует шкалу. spec: { title, value, text, min, max, stops, ticks:[[значение, подпись]], caption }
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
  const color = colorAt(spec.stops, spec.value);

  el.querySelector('.g-title').textContent = spec.title;
  el.querySelector('.g-val').textContent = spec.text;
  el.querySelector('.g-caption').textContent = spec.caption;
  el.querySelector('.g-track').style.background =
    `linear-gradient(90deg, ${spec.stops.map(([v, c]) => `${c} ${pos(v)}%`).join(', ')})`;
  el.querySelector('.g-ticks').innerHTML =
    spec.ticks.map(([v, label]) => `<span style="left:${pos(v)}%">${label}</span>`).join('');
  el.style.setProperty('--glow', color);   // цвет свечения = цвет под указателем

  const needle = el.querySelector('.g-needle');
  // Новая шкала: указатель стартует с нуля и плавно едет к значению
  if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => { needle.style.left = pos(spec.value) + '%'; }));
  else needle.style.left = pos(spec.value) + '%';
}

function showGauge(id, buildSpec) { setView(id, () => renderGauge(id, buildSpec())); }

// Подпись под шкалой: zones = [[до какого значения, ключ перевода], ...]
const zone = (value, zones) => t((zones.find(([upTo]) => value <= upTo) || zones[zones.length - 1])[1]);

// Готовая шкала «загрузки» в процентах (для автомата, предохранителя, кабеля)
function loadGauge(id, titleKey, percent) {
  showGauge(id, () => ({
    title: t(titleKey),
    value: percent,
    text: `${fmt(percent, 0)}%`,
    min: 0, max: 120,
    stops: [[0, GREEN], [65, GREEN], [85, YELLOW], [100, ORANGE], [108, RED], [120, RED]],
    ticks: [[0, '0%'], [50, '50%'], [80, '80%'], [100, '100%']],
    caption: zone(percent, [[80, 'g.ok'], [100, 'g.warn'], [Infinity, 'g.bad']]),
  }));
}

// Цвета шкалы потерь напряжения для предела L (%)
const dropStops = (L, max) => [[0, GREEN], [0.6 * L, GREEN], [0.85 * L, YELLOW], [L, ORANGE], [1.15 * L, RED], [max, RED]];

// ===================================================================
// ЯЗЫК
// ===================================================================
const langSelect = document.getElementById('lang');

function setLanguage(lang) {
  applyLanguage(lang);                         // все надписи (i18n.js)
  langSelect.value = currentLang;
  Object.values(views).forEach(draw => draw()); // все показанные результаты и шкалы
  openTab(location.hash.slice(1));
}
langSelect.addEventListener('change', () => {
  saveLanguage(langSelect.value);
  setLanguage(langSelect.value);
});

// ===================================================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ===================================================================
function readNumber(form, name) {
  const text = form.elements[name].value.trim().replace(',', '.');
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
// Число в формате текущего языка: 2,5 или 2.5
const fmt = (n, digits = 2) => Number(n.toFixed(digits)).toLocaleString(LOCALES[currentLang]);
// Число для поля ввода: с точкой и без пробелов
const plain = n => String(Number(n.toFixed(3)));
// Число с единицей измерения: V(230) → «230 В»
const V = n => `${fmt(n)} ${t('unit.V')}`;
const A = n => `${fmt(n)} ${t('unit.A')}`;
const W = n => `${fmt(n, n >= 100 ? 0 : 2)} ${t('unit.W')}`;
const OHM = n => `${fmt(n)} ${t('unit.Ohm')}`;
const MM2 = n => `${fmt(n, 1)} ${t('unit.mm2')}`;
const DEG = n => `${fmt(n, 0)} °C`;

function setupCalculator(formId, calculate) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', e => { e.preventDefault(); calculate(form); });
  return form;
}

// Род тока: при смене подставляем типичное напряжение и выключаем cos φ для DC
const DEFAULT_VOLTAGE = { dc: 24, ac1: 230, ac3: 400 };
function setupSystem(form) {
  const sys = form.elements.sys, u = form.elements.u, cos = form.elements.cos;
  if (!sys) return;
  if (u) u.addEventListener('input', () => { u.dataset.edited = '1'; });  // пользователь сам ввёл — не трогаем
  const update = () => {
    if (u && !u.dataset.edited) u.value = DEFAULT_VOLTAGE[sys.value];
    if (cos) cos.disabled = sys.value === 'dc';     // у постоянного тока нет cos φ
  };
  sys.addEventListener('change', update);
  update();
}

// Ток по мощности: DC — P/U, AC 1~ — P/(U·cos φ), AC 3~ — P/(√3·U·cos φ)
function currentFromPower(p, u, sys, cos) {
  if (sys === 'dc') return p / u;
  if (sys === 'ac1') return p / (u * cos);
  return p / (Math.sqrt(3) * u * cos);
}

// Количество нагруженных жил: DC и 1 фаза — 2 (туда и обратно), 3 фазы — 3
const loadedConductors = sys => (sys === 'ac3' ? 3 : 2);

// ===================================================================
// ДАННЫЕ
// ===================================================================
// Номиналы автоматов (MCB до 125 А, дальше — силовые автоматы MCCB)
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
// Плавкие предохранители gG / aM (IEC 60269)
const FUSES_GG = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
// Предохранители постоянного тока: флажковые (авто) до 40 А, дальше MIDI/ANL
const FUSES_DC = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500];

// Сечения, мм², и допустимые токи Iz, А (медь, ПВХ, 30 °C) по PN-HD 60364-5-52.
// Для каждого способа прокладки: [2] — две нагруженные жилы, [3] — три.
const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const IZ = {
  A1: { 2: [14.5, 19.5, 26, 34, 46, 61, 80, 99, 119, 151, 182, 210, 240, 273, 321],
        3: [13.5, 18, 24, 31, 42, 56, 73, 89, 108, 136, 164, 188, 216, 245, 286] },
  B1: { 2: [17.5, 24, 32, 41, 57, 76, 101, 125, 151, 192, 232, 269, 309, 353, 415],
        3: [15.5, 21, 28, 36, 50, 68, 89, 110, 134, 171, 207, 239, 275, 314, 370] },
  B2: { 2: [16.5, 23, 30, 38, 52, 69, 90, 111, 133, 168, 201, 232, 258, 294, 344],
        3: [15, 20, 27, 34, 46, 62, 80, 99, 118, 149, 179, 206, 225, 255, 297] },
  C:  { 2: [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461],
        3: [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403] },
  E:  { 2: [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514],
        3: [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430] },
};
const AL_FACTOR = 0.78;              // алюминий держит примерно 78% тока меди того же сечения
const GAMMA = { cu: 56, al: 34 };    // проводимость, м/(Ом·мм²) — для расчёта потерь напряжения
const RHO20 = { cu: 0.0178, al: 0.0286 };     // удельное сопротивление при 20 °C, Ом·мм²/м
const ALPHA = { cu: 0.00393, al: 0.00403 };   // как сопротивление растёт с температурой, 1/°C

// ===================================================================
// 1. ЗАКОН ОМА
// ===================================================================
const ohmForm = setupCalculator('ohm-form', form => {
  let u = readNumber(form, 'u'), i = readNumber(form, 'i');
  const r = readNumber(form, 'r'), p = readNumber(form, 'p');

  if ([u, i, r, p].filter(v => v !== null).length !== 2) return showError('ohm-result', 'err.two');
  if ([u, i, r, p].some(v => v !== null && v <= 0)) return showError('ohm-result', 'err.zero');

  // Из любой пары находим U и I, а R и P — уже из них
  if (u !== null && i !== null) { /* всё есть */ }
  else if (u !== null && r !== null) i = u / r;            // I = U / R
  else if (u !== null && p !== null) i = p / u;            // I = P / U
  else if (i !== null && r !== null) u = i * r;            // U = I × R
  else if (i !== null && p !== null) u = p / i;            // U = P / I
  else { u = Math.sqrt(p * r); i = Math.sqrt(p / r); }     // известны R и P

  const R = u / i, P = u * i;
  form.elements.u.value = plain(u);
  form.elements.i.value = plain(i);
  form.elements.r.value = plain(R);
  form.elements.p.value = plain(P);

  showResult('ohm-result', () => [
    `${t('res.u')}: <b>${V(u)}</b> &nbsp; ${t('res.i')}: <b>${A(i)}</b>`,
    `${t('res.r')}: <b>${OHM(R)}</b> &nbsp; ${t('res.p')}: <b>${W(P)}</b>`,
    `<span class="note">${t('ohm.explain', { u: V(u), i: A(i), p: W(P), r: OHM(R) })}</span>`,
  ]);
});
ohmForm.addEventListener('reset', () => clearView('ohm-result'));

// Кнопки-примеры: подставляем значения и сразу считаем
document.querySelectorAll('[data-ex]').forEach(chip => chip.addEventListener('click', () => {
  ohmForm.reset();
  Object.entries(JSON.parse(chip.dataset.ex)).forEach(([name, value]) => { ohmForm.elements[name].value = value; });
  ohmForm.requestSubmit();
}));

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
    `${t('res.current')}: <b>${A(current)}</b>`,
    `${t('res.breaker')}: <b>${kind}${rating}</b> <span class="note">(${t('kind.why.' + kind)})</span>`,
    `<span class="note">${t('load.explain', { b: kind + rating, i: A(current), pct: fmt(percent, 0) + '%' })}</span>`,
    sys === 'dc' ? `<span class="note">${t('load.dc')}</span>` : '',
  ]);
  loadGauge('load-gauge', 'g.load', percent);
}));

// ===================================================================
// 3. ПРЕДОХРАНИТЕЛЬ
// ===================================================================
const fuseForm = setupCalculator('fuse-form', form => {
  const ib = readNumber(form, 'i'), iz = readNumber(form, 'iz');
  const type = form.elements.type.value;
  if (!ib) return showError('fuse-result', 'err.noI', 'fuse-gauge');

  let rating, lines;
  if (type === 'gG') {
    // Условия PN-HD 60364-4-43: IB ≤ In ≤ Iz и I2 ≤ 1,45·Iz. Для gG I2 = 1,6·In → In ≤ 0,9·Iz
    rating = FUSES_GG.find(f => f >= ib);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    const max = iz ? 0.9 * iz : null;
    lines = () => [
      `${t('res.fuse')}: <b>gG ${rating} ${t('unit.A')}</b>`,
      `<span class="note">${t('fuse.gG.rule')}</span>`,
      max !== null ? (rating <= max ? t('fuse.izok', { in: A(rating), max: A(max) }) : t('fuse.izbad', { max: A(max) })) : '',
    ];
  } else if (type === 'motor') {
    // Двигатель: пусковой ток Ir = k·In. Предохранитель не должен перегорать при пуске: In ≥ Ir / α
    const kr = readNumber(form, 'kr') || 6, alpha = Number(form.elements.alpha.value);
    const ir = kr * ib, need = Math.max(ib, ir / alpha);
    rating = FUSES_GG.find(f => f >= need);
    const am = FUSES_GG.find(f => f >= ib);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    lines = () => [
      `${t('res.fuse')}: <b>gG ${rating} ${t('unit.A')}</b>`,
      `<span class="note">${t('fuse.motor.rule', { ir: A(ir), need: A(need) })}</span>`,
      t('fuse.aM', { am: `aM ${am} ${t('unit.A')}` }),
      `<span class="note">${t('fuse.motor.relay')}</span>`,
    ];
  } else {
    // Постоянный ток: In ≥ 1,25·IB, и предохранитель не больше допустимого тока кабеля
    const need = 1.25 * ib;
    rating = FUSES_DC.find(f => f >= need);
    if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge');
    lines = () => [
      `${t('res.fuse')}: <b>${rating} ${t('unit.A')} DC</b>`,
      `<span class="note">${t('fuse.dc.rule', { need: A(need) })}</span>`,
      iz ? (rating <= iz ? t('fuse.izok', { in: A(rating), max: A(iz) }) : t('fuse.izbad', { max: A(iz) })) : '',
    ];
  }
  const bad = iz && type !== 'motor' && rating > (type === 'gG' ? 0.9 * iz : iz);
  showResult('fuse-result', lines, bad);
  loadGauge('fuse-gauge', 'g.fuse', (ib / rating) * 100);
});
// Поля «кратность пуска» и «вид пуска» показываем только для двигателя
const updateFuseFields = () => fuseForm.querySelectorAll('[data-show="motor"]')
  .forEach(el => { el.hidden = fuseForm.elements.type.value !== 'motor'; });
fuseForm.elements.type.addEventListener('change', updateFuseFields);
updateFuseFields();

// ===================================================================
// 4. ПОДБОР КАБЕЛЯ
// ===================================================================
setupCalculator('cable-form', form => {
  const ib = readNumber(form, 'i');
  const method = form.elements.method.value, n = loadedConductors(form.elements.sys.value);
  if (!ib) return showError('cable-result', 'err.noI', 'cable-gauge');

  const rating = BREAKERS.find(b => b >= ib);          // условие 1: In ≥ IB
  if (!rating) return showError('cable-result', 'err.big', 'cable-gauge');
  const table = IZ[method][n];
  const k = table.findIndex(iz => iz >= rating);         // условие 2: Iz ≥ In
  if (k === -1) return showError('cable-result', 'err.bigS', 'cable-gauge');

  const iz = table[k], percent = (ib / iz) * 100;
  showResult('cable-result', () => [
    `${t('res.section')}: <b>${MM2(SECTIONS[k])}</b> (I<sub>z</sub> = ${A(iz)})`,
    `${t('res.breaker')}: <b>${rating} ${t('unit.A')}</b>`,
    `${t('res.check')}: I<sub>B</sub> ${A(ib)} ≤ I<sub>n</sub> ${A(rating)} ≤ I<sub>z</sub> ${A(iz)} ✅`,
    `<span class="note">${t('cable.explain', { s: MM2(SECTIONS[k]), iz: A(iz), ib: A(ib), pct: fmt(percent, 0) + '%' })}</span>`,
    `<span class="note">${t('res.tip')}</span>`,
  ]);
  loadGauge('cable-gauge', 'g.cable', percent);
});

// ===================================================================
// 5. НАГРЕВ КАБЕЛЯ
// ===================================================================
const heatForm = setupCalculator('heat-form', form => {
  const i = readNumber(form, 'i'), l = readNumber(form, 'l'), amb = readNumber(form, 'amb');
  const s = Number(form.elements.s.value), mat = form.elements.mat.value;
  const n = loadedConductors(form.elements.sys.value);
  const tmax = Number(form.elements.ins.value);
  if (!i || !l || amb === null) return showError('heat-result', 'err.heat', 'heat-gauge');

  // Допустимый ток этого кабеля (при нём жила ПВХ-кабеля нагревается на 40 °C: с 30 до 70)
  const k = SECTIONS.indexOf(s);
  const iz = IZ[form.elements.method.value][n][k] * (mat === 'al' ? AL_FACTOR : 1);
  // Нагрев растёт как квадрат тока: в 2 раза больше ток → в 4 раза больше нагрев
  const theta = amb + 40 * (i / iz) ** 2;
  // Сопротивление 1 м жилы при этой температуре и потери: P = n × I² × R
  const r = (RHO20[mat] / s) * (1 + ALPHA[mat] * (theta - 20));
  const perMeter = n * i * i * r, total = perMeter * l;
  const over = theta > tmax;

  showResult('heat-result', () => [
    `${t('heat.temp')}: <b>${DEG(theta)}</b> &nbsp; ${t('heat.limit')}: <b>${DEG(tmax)}</b>`,
    `${t('heat.iz')}: <b>${A(iz)}</b> (${fmt((i / iz) * 100, 0)}%)`,
    `${t('heat.loss')}: <b>${W(total)}</b> (${W(perMeter)} / ${t('unit.m')})`,
    `<span class="note">${t('heat.like', { w: W(total), l: `${fmt(l, 0)} ${t('unit.m')}` })}</span>`,
    `<span class="note">${t('heat.len')}</span>`,
    mat === 'al' ? `<span class="note">${t('heat.al')}</span>` : '',
  ], over);

  const max = Math.round(tmax * 1.4);
  showGauge('heat-gauge', () => ({
    title: t('g.heat'),
    value: theta,
    text: DEG(theta),
    min: 0, max,
    stops: [[0, GREEN], [0.7 * tmax, GREEN], [0.9 * tmax, YELLOW], [tmax, ORANGE], [1.1 * tmax, RED], [max, RED]],
    ticks: [[0, '0 °C'], [Math.round(tmax / 2), `${Math.round(tmax / 2)} °C`], [tmax, `${tmax} °C`], [max, `${max} °C`]],
    caption: zone(theta, [[0.85 * tmax, 'heat.ok'], [tmax, 'heat.warn'], [Infinity, 'heat.bad']]),
  }));
});
// Список сечений для выбора (числа одинаковы на всех языках — создаём из массива)
heatForm.elements.s.innerHTML = SECTIONS.map(s => `<option value="${s}"${s === 2.5 ? ' selected' : ''}>${s}</option>`).join('');

// ===================================================================
// 6. ПОТЕРЯ НАПРЯЖЕНИЯ
// ===================================================================
// Потеря в вольтах: DC и 1 фаза — 2·L·I·cos φ/(γ·S), 3 фазы — √3·L·I·cos φ/(γ·S)
function voltageDrop(sys, l, i, s, mat, cos) {
  const k = sys === 'ac3' ? Math.sqrt(3) : 2;
  return (k * l * i * (sys === 'dc' ? 1 : cos)) / (GAMMA[mat] * s);
}

setupSystem(setupCalculator('drop-form', form => {
  const u = readNumber(form, 'u'), i = readNumber(form, 'i'), l = readNumber(form, 'l');
  const s = readNumber(form, 's'), cos = readNumber(form, 'cos');
  const sys = form.elements.sys.value, mat = form.elements.mat.value, L = Number(form.elements.limit.value);
  if (!u || !i || !l || !s || (sys !== 'dc' && (!cos || cos > 1))) return showError('drop-result', 'err.drop', 'drop-gauge');

  const du = voltageDrop(sys, l, i, s, mat, cos), pct = (du / u) * 100, ok = pct <= L;
  showResult('drop-result', () => [
    `${t('res.loss')}: <b>${fmt(pct)}%</b> (${V(du)})`,
    `${t('res.atLoad')}: <b>${V(u - du)}</b>`,
    t(ok ? 'res.ok' : 'res.bad', { l: L + '%' }),
    `<span class="note">${t('drop.note')}</span>`,
  ], !ok);

  const max = 2 * L;
  showGauge('drop-gauge', () => ({
    title: t('g.drop'),
    value: pct,
    text: `${fmt(pct)}%`,
    min: 0, max,
    stops: dropStops(L, max),
    ticks: [[0, '0%'], [L / 2, fmt(L / 2, 1) + '%'], [L, L + '%'], [max, max + '%']],
    caption: zone(pct, [[0.85 * L, 'drop.ok'], [L, 'drop.warn'], [Infinity, 'drop.bad']]),
  }));
}));

// ===================================================================
// 7. СЕЧЕНИЕ ПО ПОТЕРЯМ — таблица, считается сразу при вводе
// ===================================================================
const tableForm = document.getElementById('table-form');
let tableSel = null;   // выбранная строка (индекс сечения); null — рекомендованная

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
    const iz = IZ.C[n][k] * (mat === 'al' ? AL_FACTOR : 1);
    return { k, s, pct: (du / u) * 100, end: u - du, thin: i > iz };
  });
  // Рекомендуем наименьшее сечение, где и потеря в норме, и кабель не перегреется
  const best = rows.find(r => r.pct <= L && !r.thin);
  const sel = rows[tableSel ?? (best ? best.k : rows.length - 1)];
  // Показываем 7 строк вокруг выбранной, от большего сечения к меньшему (как в Victron)
  const from = Math.max(0, Math.min(sel.k - 3, rows.length - 7));
  const shown = rows.slice(from, from + 7).reverse();

  setView('table-out', () => {
    document.getElementById('table-out').innerHTML =
      `<div class="dt-row dt-head"><span></span><span>${t('table.th.s')}</span><span>${t('table.th.drop')}</span><span>${t('table.th.u')}</span></div>` +
      shown.map(r => `
        <div class="dt-row${r.k === sel.k ? ' sel' : ''}${r.thin ? ' thin' : ''}" data-k="${r.k}">
          <span class="dt-mark">${best && r.k === best.k ? '▶' : ''}</span>
          <span>${fmt(r.s, 1)}${r.thin ? `<span class="hot">🔥 ${t('table.thin')}</span>` : ''}</span>
          <span style="color:${colorAt(dropStops(L, max), r.pct)}">${fmt(r.pct, 1)}</span>
          <span>${fmt(r.end, 1)}</span>
        </div>`).join('') +
      (best ? '' : `<div class="dt-row dt-head">${t('table.none')}</div>`);
  });
  showGauge('table-gauge', () => ({
    title: `${t('g.drop')} · ${MM2(sel.s)}`,
    value: sel.pct,
    text: `${fmt(sel.pct)}%`,
    min: 0, max,
    stops: dropStops(L, max),
    ticks: [[0, '0%'], [L / 2, fmt(L / 2, 1) + '%'], [L, L + '%'], [max, max + '%']],
    caption: sel.thin ? t('table.thinCaption') : zone(sel.pct, [[0.85 * L, 'drop.ok'], [L, 'drop.warn'], [Infinity, 'drop.bad']]),
  }));
}

setupSystem(tableForm);
tableForm.addEventListener('submit', e => e.preventDefault());
// Любое изменение в форме — пересчёт и сброс выбора на рекомендованную строку
tableForm.addEventListener('input', () => { tableSel = null; updateTable(); });
tableForm.addEventListener('change', () => { tableSel = null; updateTable(); });
// Клик по строке — показываем её на шкале
document.getElementById('table-out').addEventListener('click', e => {
  const row = e.target.closest('[data-k]');
  if (row) { tableSel = Number(row.dataset.k); updateTable(); }
});

// ===================================================================
// ЗАПУСК
// ===================================================================
setLanguage(detectLanguage());
updateTable();
