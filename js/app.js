/*
  app.js — логика сайта: экраны, настройки, шкалы и калькуляторы.
  Переводы и функция t('ключ', {переменные}) — в js/i18n.js.

  Каждый калькулятор устроен так:
    read(form)  — читает поля и возвращает «состояние» (объект с числами) или ошибку;
    run(state)  — считает и рисует результат и шкалу.
  Состояние хранится, поэтому при перетаскивании указателя шкалы мы меняем его и снова вызываем run().
*/

// ===================================================================
// ЭКРАНЫ: меню и инструменты
// ===================================================================
const TOOLS = ['ohm', 'load', 'panel', 'fuse', 'cable', 'heat', 'drop', 'table', 'colors', 'safety'];
const backBtn = document.getElementById('back');
const titleEl = document.getElementById('screen-title');

// Экраны называются p-menu, p-ohm…, а в адресе — #ohm (иначе браузер сам прокручивал бы к элементу)
function showScreen(id) {
  const tool = TOOLS.includes(id) ? id : null;
  document.getElementById('p-menu').hidden = !!tool;
  TOOLS.forEach(name => { document.getElementById('p-' + name).hidden = name !== tool; });
  backBtn.hidden = !tool;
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
sheet.addEventListener('click', e => { if (e.target === sheet) closeSettings(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSettings(); });

function markOptions() {
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === currentLang));
  const light = document.documentElement.classList.contains('light');
  document.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.themeSet === 'light') === light));
}
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  saveLanguage(b.dataset.lang);
  setLanguage(b.dataset.lang);
}));
document.querySelectorAll('[data-theme-set]').forEach(b => b.addEventListener('click', () => {
  const light = b.dataset.themeSet === 'light';
  document.documentElement.classList.toggle('light', light);
  try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { /* не страшно */ }
  window.dispatchEvent(new Event('themechange'));
  markOptions();
}));

// ===================================================================
// ВИДЫ: результаты и шкалы (перерисовываются при смене языка)
// ===================================================================
const views = {};
function setView(id, draw) { views[id] = draw; draw(); }
function clearView(id) { delete views[id]; document.getElementById(id).innerHTML = ''; }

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
const given = parts => `<span class="given">${t('res.given')}: ${parts.filter(Boolean).join(' · ')}</span>`;
const verdict = (ok, text) => `<span class="${ok ? 'ok' : 'bad'}">${text}</span>`;
// Крупный главный ответ: «Поставьте автомат — B20»
const big = (label, value) => `<span class="big"><span class="big-label">${label}</span><span class="big-val">${value}</span></span>`;
const manual = s => (s.dragged ? `<span class="note">${t('g.manual')}</span>` : '');

// ===================================================================
// ШКАЛА: неоновое свечение + указатель, который можно двигать
// ===================================================================
const GREEN = '#2bff88', YELLOW = '#ffe03a', ORANGE = '#ff9a1a', RED = '#ff2e5b';
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Цвет шкалы в точке value (смешиваем два соседних цвета пропорционально)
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

// Перетаскивание указателя: палец или мышь на шкале → значение → spec.onDrag(значение)
function enableDrag(el) {
  const track = el.querySelector('.g-track'), needle = el.querySelector('.g-needle');
  const valueAt = x => {
    const r = track.getBoundingClientRect(), s = el.spec;
    return s.min + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (s.max - s.min);
  };
  track.addEventListener('pointerdown', e => {
    if (!el.spec.onDrag) return;                     // эта шкала только показывает
    e.preventDefault();
    track.setPointerCapture(e.pointerId);   // продолжаем «держать» указатель, даже если палец ушёл со шкалы
    el.classList.add('dragging');
    el.spec.onDrag(valueAt(e.clientX));
  });
  track.addEventListener('pointermove', e => { if (track.hasPointerCapture(e.pointerId)) el.spec.onDrag(valueAt(e.clientX)); });
  const stop = () => el.classList.remove('dragging');
  track.addEventListener('pointerup', stop);
  track.addEventListener('pointercancel', stop);
  // С клавиатуры: стрелки ← →
  needle.addEventListener('keydown', e => {
    if (!el.spec.onDrag || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const step = (el.spec.max - el.spec.min) / 50;
    el.spec.onDrag(el.spec.value + (e.key === 'ArrowRight' ? step : -step));
  });
}

// spec: { title, value, text, min, max, stops, ticks:[[значение, подпись]], caption, onDrag }
function renderGauge(id, spec) {
  const el = document.getElementById(id);
  const fresh = !el.querySelector('.g-track');
  if (fresh) {
    el.innerHTML = `
      <div class="g-head"><span class="g-title"></span><span class="g-val"></span></div>
      <div class="g-track"><div class="g-needle" role="slider" tabindex="0" style="left:0%"></div></div>
      <div class="g-ticks"></div>
      <div class="g-caption"></div>
      <div class="g-drag"></div>`;
    enableDrag(el);
  }
  el.spec = spec;
  const pos = v => Math.max(0, Math.min(100, (v - spec.min) / (spec.max - spec.min) * 100));
  el.querySelector('.g-title').textContent = spec.title;
  el.querySelector('.g-val').textContent = spec.text;
  el.querySelector('.g-caption').textContent = spec.caption;
  el.querySelector('.g-drag').textContent = spec.onDrag ? '⟷ ' + t('g.drag') : '';
  el.querySelector('.g-track').style.background =
    `linear-gradient(90deg, ${spec.stops.map(([v, c]) => `${c} ${pos(v)}%`).join(', ')})`;
  el.querySelector('.g-ticks').innerHTML = spec.ticks.map(([v, label]) => `<span style="left:${pos(v)}%">${label}</span>`).join('');
  el.style.setProperty('--glow', colorAt(spec.stops, spec.value));

  const needle = el.querySelector('.g-needle');
  needle.setAttribute('aria-label', spec.title);
  needle.setAttribute('aria-valuetext', spec.text);
  if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => { needle.style.left = pos(spec.value) + '%'; }));
  else needle.style.left = pos(spec.value) + '%';
}
function showGauge(id, buildSpec) { setView(id, () => renderGauge(id, buildSpec())); }
const zone = (value, zones) => t((zones.find(([upTo]) => value <= upTo) || zones[zones.length - 1])[1]);

const LOAD_STOPS = [[0, GREEN], [65, GREEN], [85, YELLOW], [100, ORANGE], [108, RED], [120, RED]];
function loadGauge(id, titleKey, percent, onDrag) {
  showGauge(id, () => ({
    title: t(titleKey), value: percent, text: `${fmt(percent, 0)}%`,
    min: 0, max: 120, stops: LOAD_STOPS,
    ticks: [[0, '0%'], [50, '50%'], [80, '80%'], [100, '100%']],
    caption: zone(percent, [[80, 'g.ok'], [100, 'g.warn'], [Infinity, 'g.bad']]),
    onDrag,
  }));
}
const dropStops = (L, max) => [[0, GREEN], [0.6 * L, GREEN], [0.85 * L, YELLOW], [L, ORANGE], [1.15 * L, RED], [max, RED]];
function dropGauge(id, title, pct, L, onDrag, captionOverride) {
  const max = 2 * L;
  showGauge(id, () => ({
    title: typeof title === 'function' ? title() : t(title), value: pct, text: `${fmt(pct)}%`,
    min: 0, max, stops: dropStops(L, max),
    ticks: [[0, '0%'], [L / 2, fmt(L / 2, 1) + '%'], [L, L + '%'], [max, max + '%']],
    caption: captionOverride ? captionOverride() : zone(pct, [[0.85 * L, 'drop.ok'], [L, 'drop.warn'], [Infinity, 'drop.bad']]),
    onDrag,
  }));
}

// ===================================================================
// ЯЗЫК
// ===================================================================
function setLanguage(lang) {
  applyLanguage(lang);
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  Object.values(views).forEach(draw => draw());
  markOptions();
}

// ===================================================================
// ВСПОМОГАТЕЛЬНОЕ
// ===================================================================
// Число из поля; пустое поле → значение по умолчанию (data-def) или null
function readNumber(form, name) {
  const el = form.elements[name];
  const text = el.value.trim().replace(',', '.');
  if (text === '') return el.dataset.def !== undefined ? Number(el.dataset.def) : null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
function clearInputs(form) { form.querySelectorAll('input').forEach(input => { input.value = ''; }); }

const fmt = (n, digits = 2) => Number(n.toFixed(digits)).toLocaleString(LOCALES[currentLang]);
const V = n => `${fmt(n)} ${t('unit.V')}`;
const A = n => `${fmt(n)} ${t('unit.A')}`;
const W = n => `${fmt(n, n >= 100 ? 0 : 2)} ${t('unit.W')}`;
const OHM = n => `${fmt(n)} ${t('unit.Ohm')}`;
const MM2 = n => `${fmt(n, 1)} ${t('unit.mm2')}`;
const M = n => `${fmt(n, 1)} ${t('unit.m')}`;
const DEG = n => `${fmt(n, 0)} °C`;
const SYS = sys => t('sys.' + sys);

// Калькулятор: при отправке формы читаем состояние, считаем, очищаем поля
function setupCalculator(formId, read, run, resultId, gaugeId) {
  const form = document.getElementById(formId);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const state = read(form);
    if (state.error) return showError(resultId, state.error, gaugeId);
    if (run(state) !== false) clearInputs(form);
  });
  return form;
}

// Род тока: типичное напряжение серой подсказкой, cos φ выключен для DC
const DEFAULT_VOLTAGE = { dc: 24, ac1: 230, ac3: 400 };
function setupSystem(form) {
  const sys = form.elements.sys, u = form.elements.u, cos = form.elements.cos;
  if (u) u.addEventListener('input', () => { u.dataset.edited = '1'; });
  const update = () => {
    if (u) {
      u.placeholder = u.dataset.def = DEFAULT_VOLTAGE[sys.value];
      if (u.value !== '' && !u.dataset.edited) u.value = DEFAULT_VOLTAGE[sys.value];
    }
    if (cos) cos.disabled = sys.value === 'dc';
  };
  sys.addEventListener('change', update);
  update();
  return form;
}

// Кнопки-примеры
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

// Ток по мощности и обратно
const phaseK = sys => (sys === 'ac3' ? Math.sqrt(3) : 1);
const currentFromPower = (p, u, sys, cos) => p / (phaseK(sys) * u * (sys === 'dc' ? 1 : cos));
const powerFromCurrent = (i, u, sys, cos) => i * phaseK(sys) * u * (sys === 'dc' ? 1 : cos);
const loadedConductors = sys => (sys === 'ac3' ? 3 : 2);

// ===================================================================
// ДАННЫЕ
// ===================================================================
const BREAKERS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];
const FUSES_GG = [2, 4, 6, 10, 13, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630];
const FUSES_DC = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400, 500];
// Iz, А (медь, ПВХ) по PN-HD 60364-5-52: C — стена/конструкция, E — лоток/воздух, D — труба в земле
const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const IZ = {
  C: { 2: [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461],
       3: [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403] },
  E: { 2: [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514],
       3: [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430] },
  D: { 2: [22, 29, 37, 46, 60, 78, 99, 119, 140, 173, 204, 231, 261, 292, 336],
       3: [18, 24, 30, 38, 50, 64, 82, 98, 116, 143, 169, 192, 217, 243, 280] },
};
const AMBIENT = { C: 30, E: 30, D: 20 };
const AL_FACTOR = 0.78;
const GAMMA = { cu: 56, al: 34 };
const RHO20 = { cu: 0.0178, al: 0.0286 };
const ALPHA = { cu: 0.00393, al: 0.00403 };
const dropK = sys => (sys === 'ac3' ? Math.sqrt(3) : 2);
const voltageDrop = (sys, l, i, s, mat, cos) => (dropK(sys) * l * i * (sys === 'dc' ? 1 : cos)) / (GAMMA[mat] * s);

// ===================================================================
// 1. ЗАКОН ОМА (без шкалы)
// ===================================================================
const ohmForm = document.getElementById('ohm-form');
ohmForm.addEventListener('submit', e => {
  e.preventDefault();
  let u = readNumber(ohmForm, 'u'), i = readNumber(ohmForm, 'i');
  const r = readNumber(ohmForm, 'r'), p = readNumber(ohmForm, 'p');
  if ([u, i, r, p].filter(v => v !== null).length !== 2) return showError('ohm-result', 'err.two');
  if ([u, i, r, p].some(v => v !== null && v <= 0)) return showError('ohm-result', 'err.zero');
  const entered = { u, i, r, p };
  if (u !== null && i !== null) { /* всё есть */ }
  else if (u !== null && r !== null) i = u / r;
  else if (u !== null && p !== null) i = p / u;
  else if (i !== null && r !== null) u = i * r;
  else if (i !== null && p !== null) u = p / i;
  else { u = Math.sqrt(p * r); i = Math.sqrt(p / r); }
  const R = u / i, P = u * i;
  showResult('ohm-result', () => [
    given([entered.u !== null && V(entered.u), entered.i !== null && A(entered.i), entered.r !== null && OHM(entered.r), entered.p !== null && W(entered.p)]),
    `${t('res.u')}: <b>${V(u)}</b> &nbsp; ${t('res.i')}: <b>${A(i)}</b>`,
    `${t('res.r')}: <b>${OHM(R)}</b> &nbsp; ${t('res.p')}: <b>${W(P)}</b>`,
    `<span class="note">${t('ohm.explain', { u: V(u), i: A(i), p: W(P), r: OHM(R) })}</span>`,
  ]);
  clearInputs(ohmForm);
});
ohmForm.addEventListener('reset', () => clearView('ohm-result'));

// ===================================================================
// 2. НАГРУЗКА И АВТОМАТ
//    Шкала: загрузка автомата. Двигаем → меняется мощность при том же автомате.
// ===================================================================
function runLoad(s) {
  const current = currentFromPower(s.p, s.u, s.sys, s.cos);
  const rating = s.fixed ?? BREAKERS.find(b => b >= current);
  if (!rating) return showError('load-result', 'err.big', 'load-gauge'), false;
  const percent = (current / rating) * 100;
  showResult('load-result', () => [
    given([W(s.p), SYS(s.sys), V(s.u), s.sys !== 'dc' && `cos φ ${fmt(s.cos)}`]),
    big(t('big.breaker'), `${s.kind}${rating}`),
    `${t('res.current')}: <b>${A(current)}</b> <span class="note">(${t('kind.why.' + s.kind)})</span>`,
    `<span class="note">${t('load.explain', { b: s.kind + rating, i: A(current), pct: fmt(percent, 0) + '%' })}</span>`,
    s.sys === 'dc' ? `<span class="note">${t('load.dc')}</span>` : '',
    manual(s),
  ], percent > 100);
  loadGauge('load-gauge', 'g.load', percent, v => {
    s.fixed = rating; s.dragged = true;
    s.p = powerFromCurrent(rating * Math.max(v, 1) / 100, s.u, s.sys, s.cos);
    runLoad(s);
  });
}
setupSystem(setupCalculator('load-form', form => {
  const p = readNumber(form, 'p'), u = readNumber(form, 'u'), cos = readNumber(form, 'cos'), sys = form.elements.sys.value;
  if (!p || !u || (sys !== 'dc' && (!cos || cos > 1))) return { error: 'err.load' };
  return { p, u, cos, sys, kind: form.elements.kind.value };
}, runLoad, 'load-result', 'load-gauge'));

// ===================================================================
// 3. ПРЕДОХРАНИТЕЛЬ
//    Шкала: загрузка предохранителя. Двигаем → меняется ток при том же предохранителе.
// ===================================================================
function runFuse(s) {
  let rating, extra = [];
  if (s.type === 'gG') {
    // PN-HD 60364-4-43: IB ≤ In; для gG I2 = 1,6·In ≤ 1,45·Iz → In ≤ 0,9·Iz
    rating = s.fixed ?? FUSES_GG.find(f => f >= s.ib);
    extra = [`<span class="note">${t('fuse.gG.rule')}</span>`];
  } else if (s.type === 'motor') {
    // Двигатель: пусковой ток Ir = k·In; при пуске не сгореть: In ≥ Ir / α
    const ir = s.kr * s.ib, need = Math.max(s.ib, ir / s.alpha);
    rating = s.fixed ?? FUSES_GG.find(f => f >= need);
    const am = FUSES_GG.find(f => f >= s.ib);
    extra = [`<span class="note">${t('fuse.motor.rule', { ir: A(ir), need: A(need) })}</span>`,
             t('fuse.aM', { am: `aM ${am} ${t('unit.A')}` }), `<span class="note">${t('fuse.motor.relay')}</span>`];
  } else {
    // Постоянный ток: In ≥ 1,25·IB
    rating = s.fixed ?? FUSES_DC.find(f => f >= 1.25 * s.ib);
    extra = [`<span class="note">${t('fuse.dc.rule', { need: A(1.25 * s.ib) })}</span>`];
  }
  if (!rating) return showError('fuse-result', 'err.big', 'fuse-gauge'), false;
  const max = s.iz ? (s.type === 'gG' ? 0.9 * s.iz : s.iz) : null;
  const ok = max === null || s.type === 'motor' || rating <= max;
  const percent = (s.ib / rating) * 100;
  showResult('fuse-result', () => [
    given([t('ft.' + s.type), `I<sub>B</sub> ${A(s.ib)}`, s.iz && `I<sub>z</sub> ${A(s.iz)}`]),
    big(t('big.fuse'), `${s.type === 'dc' ? 'DC' : 'gG'} ${fmt(rating, 1)} ${t('unit.A')}`),
    ...extra,
    max !== null && s.type !== 'motor' ? verdict(ok, ok ? t('fuse.izok', { in: A(rating), max: A(max) }) : t('fuse.izbad', { max: A(max) })) : '',
    manual(s),
  ], !ok || percent > 100);
  loadGauge('fuse-gauge', 'g.fuse', percent, v => {
    s.fixed = rating; s.dragged = true;
    s.ib = rating * Math.max(v, 1) / 100;
    runFuse(s);
  });
}
const fuseForm = setupCalculator('fuse-form', form => {
  const ib = readNumber(form, 'i');
  if (!ib) return { error: 'err.noI' };
  return { ib, iz: readNumber(form, 'iz'), type: form.elements.type.value, kr: readNumber(form, 'kr'), alpha: Number(form.elements.alpha.value) };
}, runFuse, 'fuse-result', 'fuse-gauge');
const updateFuseFields = () => fuseForm.querySelectorAll('[data-show="motor"]').forEach(el => { el.hidden = fuseForm.elements.type.value !== 'motor'; });
fuseForm.elements.type.addEventListener('change', updateFuseFields);
updateFuseFields();

// ===================================================================
// 4. ПОДБОР КАБЕЛЯ — по току, потере напряжения и желаемому запасу
//    Шкала: загрузка кабеля. По умолчанию запас «зелёный» (до 65%). Двигаем → другой запас и сечение.
// ===================================================================
function runCable(s) {
  const rating = BREAKERS.find(b => b >= s.ib);                              // In ≥ IB
  if (!rating) return showError('cable-result', 'err.big', 'cable-gauge'), false;
  const table = IZ[s.method][loadedConductors(s.sys)];
  const dropPct = k => (voltageDrop(s.sys, s.l, s.ib, SECTIONS[k], 'cu', 1) / s.u) * 100;
  const kI = table.findIndex(iz => iz >= rating);                             // не перегреется: Iz ≥ In
  const kD = SECTIONS.findIndex((_, k) => dropPct(k) <= s.L);                 // потеря ≤ L%
  if (kI === -1 || kD === -1) return showError('cable-result', 'err.bigS', 'cable-gauge'), false;
  const kMin = Math.max(kI, kD);
  // Желаемая загрузка (запас): берём первое сечение не меньше минимального, где IB/Iz ≤ цели
  let k = table.findIndex((iz, n) => n >= kMin && (s.ib / iz) * 100 <= s.target);
  if (k === -1) k = table.length - 1;
  const iz = table[k], percent = (s.ib / iz) * 100;

  showResult('cable-result', () => [
    given([A(s.ib), V(s.u), M(s.l), SYS(s.sys), s.method]),
    big(t('big.cable'), MM2(SECTIONS[k])),
    `${t('res.minCable')}: <b>${MM2(SECTIONS[kMin])}</b> &nbsp; ${t('res.breaker')}: <b>${rating} ${t('unit.A')}</b>`,
    `${t('res.byI')}: ${MM2(SECTIONS[kI])} &nbsp;|&nbsp; ${t('res.byDrop')}: ${MM2(SECTIONS[kD])}`,
    `${t('res.check')}: I<sub>B</sub> ${A(s.ib)} ≤ I<sub>n</sub> ${A(rating)} ≤ I<sub>z</sub> ${A(iz)}`,
    `${t('res.dropAt')}: <b>${fmt(dropPct(k))}%</b> (${V(dropPct(k) / 100 * s.u)})`,
    kD > kI ? `<span class="note">${t('cable.whyDrop', { l: s.L + '%' })}</span>` : '',
    `<span class="note">${t('cable.green', { pct: fmt(percent, 0) + '%' })}</span>`,
    `<span class="note">${t('res.tip')}</span>`,
  ]);
  loadGauge('cable-gauge', 'g.cable', percent, v => { s.target = Math.max(v, 5); s.dragged = true; runCable(s); });
}
setupSystem(setupCalculator('cable-form', form => {
  const u = readNumber(form, 'u'), ib = readNumber(form, 'i'), l = readNumber(form, 'l');
  if (!ib || !u || !l) return { error: 'err.cable' };
  return { u, ib, l, sys: form.elements.sys.value, method: form.elements.method.value, L: Number(form.elements.limit.value), target: 65 };
}, runCable, 'cable-result', 'cable-gauge'));

// ===================================================================
// 5. НАГРЕВ КАБЕЛЯ (ПВХ до 70 °C)
//    Шкала: температура жилы. Двигаем → ток, при котором будет такая температура.
// ===================================================================
const T_MAX = 70;
function runHeat(s) {
  const amb = AMBIENT[s.method], n = loadedConductors(s.sys);
  const iz = IZ[s.method][n][SECTIONS.indexOf(s.s)] * (s.mat === 'al' ? AL_FACTOR : 1);
  // При Iz жила греется от температуры среды до 70 °C; нагрев растёт как квадрат тока
  const theta = amb + (T_MAX - amb) * (s.i / iz) ** 2;
  const r = (RHO20[s.mat] / s.s) * (1 + ALPHA[s.mat] * (theta - 20));        // сопротивление 1 м жилы
  const perMeter = n * s.i * s.i * r, total = perMeter * s.l;                   // P = n × I² × R
  const dropPct = (voltageDrop(s.sys, s.l, s.i, s.s, s.mat, 1) / s.u) * 100;
  const share = (total / powerFromCurrent(s.i, s.u, s.sys, 1)) * 100;           // доля потерь от передаваемой мощности

  showResult('heat-result', () => [
    given([A(s.i), MM2(s.s), M(s.l), V(s.u), t('mat.' + s.mat), s.method, SYS(s.sys)]),
    big(t('heat.temp'), DEG(theta)),
    `${t('heat.limit')}: <b>${DEG(T_MAX)}</b> &nbsp; ${t('heat.iz')}: <b>${A(iz)}</b> (${fmt((s.i / iz) * 100, 0)}%)`,
    `${t('heat.loss')}: <b>${W(total)}</b> (${W(perMeter)} / ${t('unit.m')})`,
    `${t('heat.drop')}: <b>${fmt(dropPct)}%</b> (${V(dropPct / 100 * s.u)})`,
    `<span class="note">${t('heat.share', { pct: fmt(share) + '%' })}</span>`,
    `<span class="note">${t('heat.like', { w: W(total), l: M(s.l) })}</span>`,
    `<span class="note">${t('heat.len')}</span>`,
    s.mat === 'al' ? `<span class="note">${t('heat.al')}</span>` : '',
    manual(s),
  ], theta > T_MAX);

  showGauge('heat-gauge', () => ({
    title: t('g.heat'), value: theta, text: DEG(theta), min: 0, max: 100,
    stops: [[0, GREEN], [49, GREEN], [63, YELLOW], [70, ORANGE], [77, RED], [100, RED]],
    ticks: [[0, '0 °C'], [35, '35 °C'], [70, '70 °C'], [100, '100 °C']],
    caption: zone(theta, [[60, 'heat.ok'], [70, 'heat.warn'], [Infinity, 'heat.bad']]),
    onDrag: v => {
      // обратная формула: I = Iz × √((θ − θa) / (70 − θa))
      s.i = Math.max(0.1, iz * Math.sqrt(Math.max(0, v - amb) / (T_MAX - amb)));
      s.dragged = true; runHeat(s);
    },
  }));
}
const heatForm = setupSystem(setupCalculator('heat-form', form => {
  const i = readNumber(form, 'i'), l = readNumber(form, 'l'), u = readNumber(form, 'u');
  if (!i || !l || !u) return { error: 'err.heat' };
  return { i, l, u, s: Number(form.elements.s.value), mat: form.elements.mat.value, method: form.elements.method.value, sys: form.elements.sys.value };
}, runHeat, 'heat-result', 'heat-gauge'));
heatForm.elements.s.innerHTML = SECTIONS.map(s => `<option value="${s}"${s === 2.5 ? ' selected' : ''}>${s}</option>`).join('');

// ===================================================================
// 6. ПОТЕРЯ НАПРЯЖЕНИЯ
//    Шкала: потеря в %. Двигаем → длина линии, при которой будет такая потеря.
// ===================================================================
function runDrop(s) {
  const du = voltageDrop(s.sys, s.l, s.i, s.s, s.mat, s.cos), pct = (du / s.u) * 100, ok = pct <= s.L;
  showResult('drop-result', () => [
    given([V(s.u), A(s.i), M(s.l), MM2(s.s), t('mat.' + s.mat), SYS(s.sys)]),
    big(t('res.loss'), `${fmt(pct)}%`),
    `${t('res.loss')}: <b>${V(du)}</b> &nbsp; ${t('res.atLoad')}: <b>${V(s.u - du)}</b>`,
    verdict(ok, t(ok ? 'res.ok' : 'res.bad', { l: s.L + '%' })),
    `<span class="note">${t('drop.note')}</span>`,
    manual(s),
  ], !ok);
  dropGauge('drop-gauge', 'g.drop', pct, s.L, v => {
    // обратная формула: L = ΔU% × U × γ × S / (k × I × cos φ × 100)
    const pctT = Math.max(v, 0.05);
    s.l = (pctT / 100) * s.u * GAMMA[s.mat] * s.s / (dropK(s.sys) * s.i * (s.sys === 'dc' ? 1 : s.cos));
    s.dragged = true; runDrop(s);
  });
}
setupSystem(setupCalculator('drop-form', form => {
  const u = readNumber(form, 'u'), i = readNumber(form, 'i'), l = readNumber(form, 'l'), s = readNumber(form, 's'), cos = readNumber(form, 'cos');
  const sys = form.elements.sys.value;
  if (!u || !i || !l || !s || (sys !== 'dc' && (!cos || cos > 1))) return { error: 'err.drop' };
  return { u, i, l, s, cos, sys, mat: form.elements.mat.value, L: Number(form.elements.limit.value) };
}, runDrop, 'drop-result', 'drop-gauge'));

// ===================================================================
// 7. СЕЧЕНИЕ ПО ПОТЕРЯМ — таблица считается сразу при вводе
//    Шкала: двигаем → выбирается строка с ближайшей потерей.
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
  dropGauge('table-gauge', () => `${t('g.drop')} · ${MM2(sel.s)}`, sel.pct, L, v => {
    // строка, у которой потеря ближе всего к положению указателя
    const nearest = rows.reduce((a, b) => (Math.abs(b.pct - v) < Math.abs(a.pct - v) ? b : a));
    if (nearest.k !== tableSel) { tableSel = nearest.k; updateTable(); }
  }, sel.thin ? () => t('table.thinCaption') : null);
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
// ЭЛЕКТРОЩИТ — конструктор: линии → автоматы, УЗО, кабели, фазы, схема, спецификация
// ===================================================================
// Экранирование текста, который ввёл пользователь (названия линий), перед вставкой в HTML/SVG
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PTYPES = ['light', 'socket', 'wet', 'app', 'motor', 'three'];
// Для каждого типа: cos φ, нужно ли УЗО, характеристика, минимальный автомат и сечение
const PRULES = {
  light:  { cos: 1,    rcd: false, ch: 'B', minIn: 10, minS: 1.5 },
  socket: { cos: 0.95, rcd: true,  ch: 'B', minIn: 16, minS: 2.5 },
  wet:    { cos: 0.95, rcd: true,  ch: 'B', minIn: 16, minS: 2.5 },
  app:    { cos: 0.95, rcd: true,  ch: 'B', minIn: 16, minS: 2.5 },
  motor:  { cos: 0.85, rcd: false, ch: 'C', minIn: 10, minS: 1.5 },
  three:  { cos: 0.95, rcd: false, ch: 'C', minIn: 10, minS: 1.5 },
};
const PHASE_COLOR = { L1: '#ff9a1a', L2: '#ff2bd6', L3: '#00e5ff', N: '#4d8dff' };
const EXAMPLES = {
  flat: { supply: 1, rows: [['light', 600], ['light', 400], ['socket', 2500], ['socket', 2500], ['wet', 2000], ['app', 2200], ['app', 3500]] },
  house: { supply: 3, rows: [['light', 800], ['light', 600], ['socket', 3000], ['socket', 3000], ['socket', 2500], ['wet', 2000], ['app', 2200], ['app', 2000], ['motor', 1500], ['three', 9000], ['three', 7000]] },
};

let pn = { supply: 1, ks: 0.6, relay: true, spd: true, rows: [] };
let pnSeg = 'lines';
try { const saved = JSON.parse(localStorage.getItem('panel')); if (saved && Array.isArray(saved.rows)) pn = { ...pn, ...saved }; } catch (e) { /* нет сохранения */ }
const pnSave = () => { try { localStorage.setItem('panel', JSON.stringify(pn)); } catch (e) { /* не страшно */ } };

// Список линий в форме
function pnRenderRows() {
  document.getElementById('pn-rows').innerHTML = pn.rows.map((r, k) => `
    <div class="pn-row" data-k="${k}">
      <input type="text" data-f="name" value="${esc(r.name)}" placeholder="${esc(t('pt.' + r.type))} ${k + 1}" aria-label="${esc(t('panel.name'))}">
      <select data-f="type">${PTYPES.map(tp => `<option value="${tp}"${tp === r.type ? ' selected' : ''}>${esc(t('pt.' + tp))}</option>`).join('')}</select>
      <input type="number" data-f="p" min="0" step="any" value="${r.p || ''}" placeholder="${esc(t('unit.W'))}" aria-label="${esc(t('load.power'))}">
      <button type="button" class="pn-del" aria-label="${esc(t('panel.del'))}">×</button>
    </div>`).join('');
}

// Главный расчёт щита
function pnCalc() {
  const three = pn.supply === 3;
  const lines = pn.rows.map((r, k) => ({ ...r, k, name: r.name || `${t('pt.' + r.type)} ${k + 1}`, p: Number(r.p) || 0 })).filter(l => l.p > 0);
  if (!lines.length) return { error: 'panel.empty' };
  if (!three && lines.some(l => l.type === 'three')) return { error: 'panel.no3' };

  // 1) Ток, автомат и кабель для каждой линии
  lines.forEach(l => {
    const rule = PRULES[l.type];
    l.poles = l.type === 'three' ? 3 : 1;
    l.i = l.type === 'three' ? l.p / (Math.sqrt(3) * 400 * rule.cos) : l.p / (230 * rule.cos);
    l.in = BREAKERS.find(b => b >= Math.max(l.i, rule.minIn));
    l.ch = rule.ch;
    const table = IZ.C[l.poles === 3 ? 3 : 2];
    const k = table.findIndex((iz, n) => iz >= l.in && SECTIONS[n] >= rule.minS);
    l.s = SECTIONS[k] ?? null;
    l.cores = l.poles === 3 ? 5 : 3;
    l.rcd = rule.rcd;
  });
  if (lines.some(l => !l.in || !l.s)) return { error: 'err.bigS' };

  // 2) Распределение по фазам: самые мощные линии — на самую свободную фазу
  const load = { L1: 0, L2: 0, L3: 0 };
  lines.filter(l => l.poles === 3).forEach(l => { l.phase = 'L1-L3'; ['L1', 'L2', 'L3'].forEach(ph => { load[ph] += l.p / 3; }); });
  [...lines].filter(l => l.poles === 1).sort((a, b) => b.p - a.p).forEach(l => {
    const ph = three ? ['L1', 'L2', 'L3'].reduce((a, b) => (load[b] < load[a] ? b : a)) : 'L1';
    l.phase = ph; load[ph] += l.p;
  });

  // 3) УЗО: на каждой фазе линии с УЗО делим на группы до 4 линий
  const rcds = [];
  ['L1', 'L2', 'L3'].forEach(ph => {
    const g = lines.filter(l => l.rcd && l.phase === ph);
    for (let n = 0; n < g.length; n += 4) {
      const part = g.slice(n, n + 4);
      const need = Math.max(part.reduce((s, l) => s + l.i, 0) * pn.ks, ...part.map(l => l.in));
      const rating = [25, 40, 63].find(r => r >= need) || 63;
      rcds.push({ phase: ph, rating, lines: part });
      part.forEach(l => { l.rcdNo = rcds.length; });
    }
  });

  // 4) Вводной автомат по самой нагруженной фазе с учётом одновременности
  const phaseMax = three ? Math.max(load.L1, load.L2, load.L3) : load.L1;
  const total = (load.L1 + load.L2 + load.L3) * pn.ks;
  const iMain = (phaseMax * pn.ks) / 230;
  const main = BREAKERS.find(b => b >= Math.max(iMain, ...lines.map(l => l.in))) || 400;
  const mainK = IZ.C[three ? 3 : 2].findIndex(iz => iz >= main);

  // 5) Модули DIN: ввод, УЗИП, реле, УЗО, автоматы
  const P = three ? 4 : 2;
  const modules = P + (pn.spd ? P : 0) + (pn.relay ? (three ? 4 : 2) : 0) + rcds.length * 2 + lines.reduce((s, l) => s + l.poles, 0);
  const vals = Object.values(load), imb = three && Math.max(...vals) > 0 ? ((Math.max(...vals) - Math.min(...vals)) / Math.max(...vals)) * 100 : 0;
  return { three, lines, load, rcds, main, mainS: SECTIONS[mainK], total, iMain, modules, imb };
}

// Схема щита: ряды DIN-модулей (SVG), по 8 модулей в ряд для читаемости
function pnScheme(r) {
  const items = [];
  const P = r.three ? 4 : 2;
  items.push({ w: P, top: `C${r.main}`, sub: t('panel.main'), col: '#ffffff' });
  if (pn.spd) items.push({ w: P, top: 'SPD', sub: 'T1+T2', col: '#ffd23f' });
  if (pn.relay) items.push({ w: r.three ? 4 : 2, top: 'U<>', sub: t('panel.relay'), col: '#9d7bff' });
  r.rcds.forEach((g, n) => {
    items.push({ w: 2, top: `${g.rating}A 30mA`, sub: `${t('spec.rcd').split(' ')[0]} ${n + 1} · ${g.phase}`, col: PHASE_COLOR[g.phase], rcd: true });
    g.lines.forEach(l => items.push({ w: 1, top: `${l.ch}${l.in}`, sub: l.name, col: PHASE_COLOR[l.phase] }));
  });
  r.lines.filter(l => !l.rcd).forEach(l => items.push({ w: l.poles, top: `${l.ch}${l.in}`, sub: l.name, col: l.poles === 3 ? '#ffffff' : PHASE_COLOR[l.phase] }));

  const MW = 36, MH = 70, PER = 8, GAPY = 46, X0 = 8;
  const rows = []; let row = [], used = 0;
  items.forEach(it => { if (used + it.w > PER) { rows.push(row); row = []; used = 0; } row.push(it); used += it.w; });
  if (row.length) rows.push(row);
  const H = rows.length * (MH + GAPY) + 10, Wd = PER * MW + X0 * 2;
  let svg = `<svg class="pn-svg" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(t('seg.scheme'))}">`;
  rows.forEach((rw, ri) => {
    const y = 10 + ri * (MH + GAPY);
    svg += `<line x1="${X0 - 4}" y1="${y + MH / 2}" x2="${Wd - X0 + 4}" y2="${y + MH / 2}" class="pn-rail"/>`;   // DIN-рейка
    let x = X0;
    rw.forEach(it => {
      const w = it.w * MW - 3;
      svg += `<g>
        <line x1="${x + w / 2}" y1="${y - 8}" x2="${x + w / 2}" y2="${y}" stroke="${it.col}" stroke-width="2"/>
        <rect x="${x}" y="${y}" width="${w}" height="${MH}" rx="4" class="pn-mod${it.rcd ? ' rcd' : ''}" style="--c:${it.col}"/>
        <rect x="${x}" y="${y}" width="${w}" height="5" rx="2" fill="${it.col}"/>
        <rect x="${x + w / 2 - 5}" y="${y + 30}" width="10" height="18" rx="2" class="pn-lever"/>
        <text x="${x + w / 2}" y="${y + 20}" class="pn-top">${esc(it.top)}</text>
        <text x="${x + w / 2}" y="${y + MH + 14}" class="pn-sub">${esc(String(it.sub).slice(0, it.w * 6))}</text>
      </g>`;
      x += it.w * MW;
    });
  });
  return svg + '</svg>';
}

function pnRender() {
  const out = document.getElementById('pn-out');
  document.querySelectorAll('[data-seg]').forEach(b => b.setAttribute('aria-selected', b.dataset.seg === pnSeg));
  const r = pnCalc();
  if (r.error) { clearView('pn-gauge'); out.innerHTML = `<div class="result error"><p>${t(r.error)}</p></div>`; return; }
  const kW = w => `${fmt(w / 1000, 1)} ${t('unit.kW')}`;
  const summary = `<div class="result">
      <p>${big(t('panel.main'), `C${r.main}`)}</p>
      <p>${t('panel.total')}: <b>${kW(r.total)}</b> &nbsp; ${t('panel.current')}: <b>${A(r.iMain)}</b></p>
      <p>${t('panel.mainCable')}: <b>${r.three ? 5 : 3}×${fmt(r.mainS, 1)} ${t('unit.mm2')}</b></p>
      <p class="note">${t('panel.box', { rows: Math.ceil(r.modules / 12), n: r.modules })}</p>
    </div>`;
  let body = '';
  if (pnSeg === 'lines') {
    body = `<div class="scroll"><table class="pn-table"><thead><tr><th>${t('th.line')}</th><th>${t('th.phase')}</th><th>${t('th.i')}</th><th>${t('th.prot')}</th><th>${t('th.cable')}</th></tr></thead><tbody>` +
      r.lines.map(l => `<tr><td>${esc(l.name)}<br><small>${kW(l.p)}</small></td>
        <td><span class="ph" style="--c:${PHASE_COLOR[l.phase] || '#fff'}">${l.phase}</span></td>
        <td>${A(l.i)}</td>
        <td><b>${l.ch}${l.in}</b>${l.poles === 3 ? ' 3P' : ''}<br><small>${l.rcd ? `${t('spec.rcd').split(' ')[0]} ${l.rcdNo}` : t('pn.noRcd')}</small></td>
        <td>${l.cores}×${fmt(l.s, 1)}</td></tr>`).join('') + '</tbody></table></div>';
  } else if (pnSeg === 'scheme') {
    body = pnScheme(r);
  } else if (pnSeg === 'spec') {
    const spec = new Map();
    const addItem = (name, n = 1) => spec.set(name, (spec.get(name) || 0) + n);
    addItem(`${t('panel.main')} C${r.main} ${r.three ? '3P+N' : '1P+N'}`);
    if (pn.spd) addItem(`${t('panel.spd')} T1+T2 ${r.three ? '3P+N' : '1P+N'}`);
    if (pn.relay) addItem(`${t('panel.relay')} ${r.three ? '3F' : '1F'}`);
    r.rcds.forEach(g => addItem(`${t('spec.rcd')} ${g.rating} A 2P (A)`));
    r.lines.forEach(l => addItem(`${t('spec.mcb')} ${l.ch}${l.in} ${l.poles}P`));
    r.lines.forEach(l => addItem(`${t('spec.cable')} ${l.cores}×${fmt(l.s, 1)} ${t('unit.mm2')} — ${t('spec.lines')}`));
    addItem(t('spec.bus'));
    addItem(`${t('spec.box')} ${Math.ceil(r.modules / 12)}×12 DIN`);
    body = `<div class="scroll"><table class="pn-table"><thead><tr><th>${t('spec.item')}</th><th>${t('spec.qty')}</th></tr></thead><tbody>` +
      [...spec].map(([name, n]) => `<tr><td>${esc(name)}</td><td><b>${n}</b></td></tr>`).join('') + '</tbody></table></div>';
  } else {
    const max = Math.max(r.load.L1, r.load.L2, r.load.L3, 1);
    body = r.three
      ? ['L1', 'L2', 'L3'].map(ph => `<div class="pn-bar"><span class="ph" style="--c:${PHASE_COLOR[ph]}">${ph}</span>
          <div class="pn-track"><i style="width:${(r.load[ph] / max) * 100}%;--c:${PHASE_COLOR[ph]}"></i></div><b>${kW(r.load[ph])}</b></div>`).join('')
      : `<p class="hint">${t('panel.single')}</p>`;
  }
  out.innerHTML = summary + `<div class="pn-body">${body}</div>`;
  if (pnSeg === 'balance' && r.three) {
    showGauge('pn-gauge', () => ({
      title: t('g.pn'), value: r.imb, text: `${fmt(r.imb, 0)}%`, min: 0, max: 40,
      stops: [[0, GREEN], [8, GREEN], [15, YELLOW], [22, ORANGE], [28, RED], [40, RED]],
      ticks: [[0, '0%'], [15, '15%'], [40, '40%']],
      caption: zone(r.imb, [[8, 'panel.imbOk'], [15, 'panel.imbWarn'], [Infinity, 'panel.imbBad']]),
    }));
  } else clearView('pn-gauge');
}

// События формы щита
const pnRows = document.getElementById('pn-rows');
pnRows.addEventListener('input', e => {
  const row = e.target.closest('.pn-row'); if (!row) return;
  const f = e.target.dataset.f, k = Number(row.dataset.k);
  pn.rows[k][f] = f === 'p' ? e.target.value : e.target.value;
  if (f === 'type') pnRenderRows();
  pnSave(); pnRender();
});
pnRows.addEventListener('click', e => {
  const del = e.target.closest('.pn-del'); if (!del) return;
  pn.rows.splice(Number(del.closest('.pn-row').dataset.k), 1);
  pnSave(); pnRenderRows(); pnRender();
});
document.getElementById('pn-add').addEventListener('click', () => {
  pn.rows.push({ name: '', type: 'socket', p: '' });
  pnSave(); pnRenderRows(); pnRender();
  pnRows.querySelector('.pn-row:last-child input[data-f="p"]').focus();
});
document.getElementById('pn-clear').addEventListener('click', () => { pn.rows = []; pnSave(); pnRenderRows(); pnRender(); });
document.querySelectorAll('[data-example]').forEach(b => b.addEventListener('click', () => {
  const ex = EXAMPLES[b.dataset.example];
  pn.supply = ex.supply;
  pn.rows = ex.rows.map(([type, p]) => ({ name: '', type, p }));
  document.getElementById('pn-supply').value = String(pn.supply);
  pnSave(); pnRenderRows(); pnRender();
}));
[['pn-supply', v => { pn.supply = Number(v); }], ['pn-ks', v => { pn.ks = Number(v); }]].forEach(([id, set]) =>
  document.getElementById(id).addEventListener('change', e => { set(e.target.value); pnSave(); pnRender(); }));
[['pn-relay', 'relay'], ['pn-spd', 'spd']].forEach(([id, key]) =>
  document.getElementById(id).addEventListener('change', e => { pn[key] = e.target.checked; pnSave(); pnRender(); }));
document.querySelectorAll('[data-seg]').forEach(b => b.addEventListener('click', () => { pnSeg = b.dataset.seg; pnRender(); }));
// Начальное состояние формы из сохранения
document.getElementById('pn-supply').value = String(pn.supply);
document.getElementById('pn-ks').value = String(pn.ks);
document.getElementById('pn-relay').checked = pn.relay;
document.getElementById('pn-spd').checked = pn.spd;
if (!pn.rows.length) pn.rows = EXAMPLES.flat.rows.map(([type, p]) => ({ name: '', type, p }));
// При смене языка — перерисовать список и результат
views['pn'] = () => { pnRenderRows(); pnRender(); };

// ===================================================================
// ЗАПУСК
// ===================================================================
setLanguage(detectLanguage());
showScreen(currentScreen());
updateTable();
