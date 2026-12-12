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
const TOOLS = ['ohm', 'load', 'fuse', 'cable', 'heat', 'drop', 'table', 'colors', 'safety'];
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
  // Анимация входа: снимаем класс и ставим снова, чтобы анимация проигралась ещё раз
  const shown = document.getElementById(tool ? 'p-' + tool : 'p-menu');
  shown.classList.remove('enter');
  void shown.offsetWidth;            // «перезапуск» анимации: браузер пересчитывает элемент
  shown.classList.add('enter');
}
// Номер карточки — для задержки появления «волной»
document.querySelectorAll('.card[data-tab]').forEach((card, n) => card.style.setProperty('--i', n));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;   // «меньше движения» в настройках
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
  ['-wire', '-breaker'].forEach(suf => { const el = document.getElementById(id.replace('-result', suf)); if (el) clearView(el.id); });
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
  // Цифра «набегает» от прошлого значения к новому (при перетаскивании — сразу)
  const valEl = el.querySelector('.g-val');
  const from = el.shown ?? spec.min;
  cancelAnimationFrame(el.raf);
  if (spec.format && !REDUCED && !el.classList.contains('dragging') && Math.abs(from - spec.value) > 1e-9) {
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, (now - start) / 700), ease = 1 - (1 - k) ** 3;
      valEl.textContent = spec.format(from + (spec.value - from) * ease);
      if (k < 1) el.raf = requestAnimationFrame(step);
    };
    el.raf = requestAnimationFrame(step);
  } else valEl.textContent = spec.text;
  el.shown = spec.value;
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
    title: t(titleKey), value: percent, text: `${fmt(percent, 0)}%`, format: v => `${fmt(v, 0)}%`,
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
    title: typeof title === 'function' ? title() : t(title), value: pct, text: `${fmt(pct)}%`, format: v => `${fmt(v)}%`,
    min: 0, max, stops: dropStops(L, max),
    ticks: [[0, '0%'], [L / 2, fmt(L / 2, 1) + '%'], [L, L + '%'], [max, max + '%']],
    caption: captionOverride ? captionOverride() : zone(pct, [[0.85 * L, 'drop.ok'], [L, 'drop.warn'], [Infinity, 'drop.bad']]),
    onDrag,
  }));
}

// ===================================================================
// АНИМАЦИЯ: ток по кабелю. ratio — насколько ток велик (1 = предельный), color — цвет провода
// ===================================================================
function showWire(id, ratio, color, left, right) {
  setView(id, () => {
    const el = document.getElementById(id);
    if (!el.querySelector('.wire-core')) el.innerHTML = '<span class="wire-end l"></span><div class="wire-core"><i></i></div><span class="wire-end r"></span>';
    el.style.setProperty('--c', color);
    el.style.setProperty('--dur', `${Math.max(0.25, 2.4 / Math.max(ratio, 0.08)).toFixed(2)}s`);  // больше ток — быстрее частицы
    el.querySelector('.l').textContent = left;
    el.querySelector('.r').textContent = right;
  });
}

// АНИМАЦИЯ: рисованный автомат. При перегрузке рычажок «выбивает» вниз, проскакивает искра
function showBreaker(id, label, tripped) {
  setView(id, () => {
    const el = document.getElementById(id);
    if (!el.querySelector('svg')) {
      el.innerHTML = `<svg viewBox="0 0 80 120" aria-hidden="true">
          <rect x="6" y="4" width="68" height="112" rx="7" class="b-body"/>
          <circle cx="24" cy="14" r="4" class="b-screw"/><circle cx="56" cy="14" r="4" class="b-screw"/>
          <text x="40" y="36" class="b-label"></text>
          <rect x="28" y="44" width="24" height="42" rx="4" class="b-slot"/>
          <rect x="31" y="47" width="18" height="16" rx="3" class="b-lever"/>
          <rect x="30" y="94" width="20" height="6" rx="2" class="b-led"/>
          <g class="b-spark"><path d="M40 58l-14-12M40 58l14-12M40 58l-18 2M40 58l18 2M40 58l-8-18M40 58l8-18"/></g>
        </svg><p class="b-cap"></p>`;
    }
    el.querySelector('.b-label').textContent = label;
    el.querySelector('.b-cap').textContent = t(tripped ? 'brk.off' : 'brk.on');
    // Класс ставим со следующего кадра, чтобы переход рычажка проигрался
    requestAnimationFrame(() => el.classList.toggle('tripped', tripped));
  });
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
  showBreaker('load-breaker', `${s.kind}${rating}`, percent > 100);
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

  showWire('heat-wire', s.i / iz, colorAt([[0, GREEN], [49, GREEN], [63, YELLOW], [70, ORANGE], [77, RED], [100, RED]], theta), A(s.i), DEG(theta));
  showGauge('heat-gauge', () => ({
    title: t('g.heat'), value: theta, text: DEG(theta), format: DEG, min: 0, max: 100,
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
  showWire('drop-wire', s.i / 32, colorAt(dropStops(s.L, 2 * s.L), pct), V(s.u), V(s.u - du));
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
// ЗАПУСК
// ===================================================================
setLanguage(detectLanguage());
showScreen(currentScreen());
updateTable();
