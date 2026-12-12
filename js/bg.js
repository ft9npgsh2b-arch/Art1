/*
  bg.js — живой фон: печатная плата, по дорожкам которой бегут неоновые импульсы тока.

  Как работает:
    1) buildBoard() — один раз (и при изменении размера окна) рисует дорожки
       на отдельном «невидимом» холсте board.
    2) frame() — 60 раз в секунду копирует плату на экран и рисует поверх импульсы.
*/
(() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const board = document.createElement('canvas');   // холст с неподвижной платой
  const bctx = board.getContext('2d');

  const STEP = 28;                                   // шаг сетки, px
  const COLORS = ['#00e5ff', '#ff2bd6', '#3dff8f'];  // голубой, розовый, зелёный неон
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // «меньше движения» в настройках

  let traces = [];   // дорожки: { pts: [[x,y],...], len, color }
  let pulses = [];   // импульсы: { trace, pos, speed }
  let w = 0, h = 0, dpr = 1;

  // 8 направлений: вправо, вниз-вправо, вниз, ... (для изломов под 45°)
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

  // Случайное целое от a до b
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  // Создаёт одну дорожку: несколько прямых отрезков с поворотами на 45°
  function makeTrace() {
    let x = rnd(0, Math.ceil(w / STEP)) * STEP;
    let y = rnd(0, Math.ceil(h / STEP)) * STEP;
    let d = rnd(0, 3) * 2;                 // начинаем по горизонтали или вертикали
    const pts = [[x, y]];
    const segments = rnd(3, 6);
    for (let s = 0; s < segments; s++) {
      const n = rnd(2, 8);                 // длина отрезка в клетках
      x += DIRS[d][0] * n * STEP;
      y += DIRS[d][1] * n * STEP;
      pts.push([x, y]);
      d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8;   // поворот на 45° влево или вправо
    }
    // Длина дорожки — сумма длин отрезков (нужна, чтобы двигать импульс)
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, len, color: COLORS[rnd(0, COLORS.length - 1)] };
  }

  // Рисует неподвижную плату
  function buildBoard() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);   // ограничиваем качество — бережём батарею
    w = window.innerWidth;
    h = window.innerHeight;
    for (const c of [canvas, board]) { c.width = w * dpr; c.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Фон: тёмный градиент с лёгким голубым и розовым свечением по углам
    const g = bctx.createRadialGradient(w * 0.15, 0, 0, w * 0.15, 0, Math.max(w, h));
    g.addColorStop(0, '#0b1430');
    g.addColorStop(0.55, '#05060d');
    g.addColorStop(1, '#130418');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, w, h);

    // Мелкая сетка точек
    bctx.fillStyle = 'rgba(0, 229, 255, 0.10)';
    for (let x = 0; x < w; x += STEP) for (let y = 0; y < h; y += STEP) bctx.fillRect(x, y, 1, 1);

    // Дорожки: количество зависит от площади экрана
    const count = Math.round((w * h) / 26000) + 12;
    traces = Array.from({ length: count }, makeTrace);
    bctx.lineWidth = 1.5;
    bctx.lineJoin = 'round';
    for (const t of traces) {
      bctx.strokeStyle = t.color + '30';        // цвет + прозрачность (30 из FF)
      bctx.beginPath();
      t.pts.forEach(([x, y], i) => (i ? bctx.lineTo(x, y) : bctx.moveTo(x, y)));
      bctx.stroke();
      // Контактные площадки на концах дорожки
      for (const [x, y] of [t.pts[0], t.pts[t.pts.length - 1]]) {
        bctx.strokeStyle = t.color + '55';
        bctx.beginPath();
        bctx.arc(x, y, 3.5, 0, Math.PI * 2);
        bctx.stroke();
      }
    }

    // Импульсы: примерно на каждой третьей дорожке
    pulses = traces.filter(() => Math.random() < 0.38).map(trace => ({
      trace,
      pos: Math.random() * trace.len,
      speed: 40 + Math.random() * 90,          // пикселей в секунду
    }));

    ctx.drawImage(board, 0, 0, w, h);
  }

  // Точка на дорожке на расстоянии dist от начала
  function pointAt(t, dist) {
    for (let i = 1; i < t.pts.length; i++) {
      const [x1, y1] = t.pts[i - 1], [x2, y2] = t.pts[i];
      const seg = Math.hypot(x2 - x1, y2 - y1);
      if (dist <= seg) return [x1 + (x2 - x1) * dist / seg, y1 + (y2 - y1) * dist / seg];
      dist -= seg;
    }
    return t.pts[t.pts.length - 1];
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);   // секунды с прошлого кадра
    last = now;
    ctx.drawImage(board, 0, 0, w, h);                 // стираем прошлый кадр — рисуем плату заново

    ctx.globalCompositeOperation = 'lighter';         // цвета складываются — получается свечение
    for (const p of pulses) {
      p.pos += p.speed * dt;
      if (p.pos > p.trace.len + 60) p.pos = -20;      // дошёл до конца — начинаем сначала
      // Хвост импульса: несколько точек всё бледнее
      for (let k = 0; k < 8; k++) {
        const d = p.pos - k * 6;
        if (d < 0 || d > p.trace.len) continue;
        const [x, y] = pointAt(p.trace, d);
        const alpha = (1 - k / 8) * 0.9;
        ctx.fillStyle = p.trace.color;
        ctx.globalAlpha = alpha * 0.25;
        ctx.beginPath(); ctx.arc(x, y, 6 - k * 0.5, 0, Math.PI * 2); ctx.fill();   // ореол
        ctx.globalAlpha = alpha;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();           // яркая точка
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (!document.hidden) requestAnimationFrame(frame);
  }

  buildBoard();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    // На телефоне resize срабатывает при прокрутке (прячется адресная строка) —
    // перерисовываем плату, только если размер изменился заметно
    resizeTimer = setTimeout(() => {
      if (window.innerWidth !== w || Math.abs(window.innerHeight - h) > 150) buildBoard();
    }, 200);
  });

  if (!calm) {
    requestAnimationFrame(frame);
    // Вкладка снова видна — продолжаем анимацию
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); }
    });
  }
})();
