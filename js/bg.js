/*
  bg.js — живой фон: греческий меандр («узор Зевса») с переливающимися неоновыми линиями.

  Как работает:
    1) build() рисует неподвижные полосы меандра на «невидимом» холсте board
       (при изменении размера окна и при смене темы — заново).
    2) frame() ~60 раз в секунду: копирует плату на экран, поверх рисует
       переливы (градиент, у которого постоянно сдвигается оттенок) и бегущие импульсы.
*/
(() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const board = document.createElement('canvas');
  const bctx = board.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // «меньше движения»

  const G = 12;            // шаг узора, px
  const PERIOD = 6 * G;    // ширина одного звена меандра
  const GAP = 120;         // расстояние между полосами

  let w = 0, h = 0, dpr = 1, light = false;
  let bands = [];          // полосы: { pts, seg (длины отрезков), len, flip }
  let pulses = [];         // импульсы: { band, pos, speed, hue }

  // Одна полоса меандра на высоте y. Звено узора (в клетках G):
  // (0,2) → вверх (0,0) → вправо (4,0) → вниз (4,1) → влево (2,1) → вниз (2,2) → вправо к следующему звену.
  function makeBand(y, flip) {
    const unit = [[0, 2], [0, 0], [4, 0], [4, 1], [2, 1], [2, 2]];
    const pts = [];
    for (let x0 = -PERIOD; x0 < w + PERIOD; x0 += PERIOD) {
      for (const [ux, uy] of unit) pts.push([x0 + ux * G, y + (flip ? 2 - uy : uy) * G]);
    }
    const seg = [];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(d); len += d;
    }
    return { pts, seg, len, y, flip };
  }

  function strokePath(c, pts) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }

  function build() {
    light = document.documentElement.classList.contains('light');
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    for (const c of [canvas, board]) { c.width = w * dpr; c.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Фон
    const g = bctx.createLinearGradient(0, 0, w, h);
    if (light) { g.addColorStop(0, '#f4f6ff'); g.addColorStop(0.5, '#e9eefb'); g.addColorStop(1, '#f6ecf8'); }
    else { g.addColorStop(0, '#07091c'); g.addColorStop(0.5, '#03040a'); g.addColorStop(1, '#14031a'); }
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, w, h);

    // Полосы меандра с тонкой окантовкой сверху и снизу (как фриз на храме)
    bands = [];
    for (let y = 30, n = 0; y < h + GAP; y += GAP, n++) bands.push(makeBand(y, n % 2 === 1));
    bctx.lineWidth = 1.4;
    bctx.lineJoin = bctx.lineCap = 'square';
    bctx.strokeStyle = light ? 'rgba(40, 60, 120, 0.16)' : 'rgba(0, 240, 255, 0.10)';
    for (const b of bands) {
      strokePath(bctx, b.pts);
      strokePath(bctx, [[0, b.y - G * 0.7], [w, b.y - G * 0.7]]);
      strokePath(bctx, [[0, b.y + G * 2.7], [w, b.y + G * 2.7]]);
    }

    // Импульсы: по 2–3 на полосу, соседние полосы бегут в разные стороны
    pulses = [];
    bands.forEach((band, n) => {
      const count = 2 + (n % 2);
      for (let k = 0; k < count; k++) {
        pulses.push({ band, pos: Math.random() * band.len, speed: (130 + Math.random() * 120) * (n % 2 ? -1 : 1), hue: Math.random() * 360 });
      }
    });
    if (calm) frame(performance.now(), true);
  }

  // Точка на полосе на расстоянии dist от начала
  function pointAt(b, dist) {
    for (let i = 0; i < b.seg.length; i++) {
      if (dist <= b.seg[i]) {
        const [x1, y1] = b.pts[i], [x2, y2] = b.pts[i + 1], f = dist / b.seg[i];
        return [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
      }
      dist -= b.seg[i];
    }
    return b.pts[b.pts.length - 1];
  }

  let last = performance.now();
  function frame(now, once) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const time = now / 1000;
    ctx.drawImage(board, 0, 0, w, h);

    // 1) Переливы: каждая полоса окрашена градиентом, оттенок которого «плывёт» по цветовому кругу
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'miter';
    bands.forEach((b, n) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      // 8 точек с небольшим шагом оттенка и медленный сдвиг — переходы цветов плавные
      for (let s = 0; s <= 8; s++) {
        const hue = (time * 10 + s * 22 + n * 25) % 360;
        grad.addColorStop(s / 8, light ? `hsla(${hue}, 60%, 55%, 0.16)` : `hsla(${hue}, 90%, 60%, 0.18)`);
      }
      ctx.strokeStyle = grad;
      strokePath(ctx, b.pts);
    });

    // 2) Бегущие импульсы с хвостом
    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';   // на тёмном цвета складываются в свечение
    for (const p of pulses) {
      p.pos = (p.pos + p.speed * dt + p.band.len) % p.band.len;
      p.hue = (p.hue + dt * 15) % 360;
      const dir = Math.sign(p.speed);
      for (let k = 0; k < 14; k++) {
        const d = p.pos - dir * k * 5;
        if (d < 0 || d > p.band.len) continue;
        const [x, y] = pointAt(p.band, d);
        const a = 1 - k / 14;
        const color = `hsl(${(p.hue + k * 2) % 360}, 100%, ${light ? 45 : 62}%)`;
        ctx.fillStyle = color;
        ctx.globalAlpha = a * (light ? 0.08 : 0.12);
        ctx.beginPath(); ctx.arc(x, y, 5 - k * 0.3, 0, Math.PI * 2); ctx.fill();      // ореол — мягкий
        ctx.globalAlpha = a * (light ? 0.5 : 0.65);
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();                // яркая точка
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (!once && !document.hidden) requestAnimationFrame(frame);
  }

  build();
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    // На телефоне resize срабатывает при прокрутке (прячется адресная строка) — перерисовываем только при заметном изменении
    timer = setTimeout(() => { if (window.innerWidth !== w || Math.abs(window.innerHeight - h) > 150) build(); }, 200);
  });
  window.addEventListener('themechange', build);    // смена темы в настройках

  if (!calm) {
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); }
    });
  }
})();
