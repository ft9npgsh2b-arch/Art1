/*
  intro.js — заставка при КАЖДОМ входе (~4,5 с):
  удар белой молнии на весь экран → яркая вспышка → в центре мерцает белая надпись ZEUS → плавное исчезновение.

  Молния рисуется на canvas (холст) кадр за кадром — это плавно даже на старых телефонах.
  Ветвление в три уровня, большинство веток уходит вправо. Каждый вход — новая форма молнии.
  Нажатие на экран пропускает заставку. При «меньше движения» — короткая версия без молнии.
*/
(() => {
  const intro = document.getElementById('intro');
  if (!intro) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = intro.querySelector('.i-bolt');
  const ctx = canvas.getContext('2d');
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const RIGHT = 0.78;            // доля веток, уходящих вправо
  const DRAW = 0.4;              // за сколько секунд главный разряд доходит до низа
  const lines = [];              // { pts, len, cum (накопленные длины), width, start, dur }

  // Ломаная из точки (x, y) в направлении angle: steps коротких отрезков со случайными изломами
  function jagged(x, y, angle, len, steps, spread) {
    const pts = [[x, y]];
    for (let k = 0; k < steps; k++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const st = (len / steps) * (0.55 + Math.random() * 0.9);
      x += Math.cos(a) * st; y += Math.sin(a) * st;
      pts.push([x, y]);
    }
    return pts;
  }
  function addLine(pts, width, start, dur) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    lines.push({ pts, cum, len: cum[cum.length - 1], width, start, dur });
  }
  // Ветви: уровень 1 — от главного разряда, 2 и 3 — от ветвей. Направление: вправо = угол меньше 90°
  function branches(parent, level, side0) {
    const maxLevel = 3;
    parent.pts.forEach((p, i) => {
      if (i < 2 || i > parent.pts.length - 2) return;
      const chance = level === 1 ? 0.5 : level === 2 ? 0.32 : 0.22;
      if (Math.random() > chance) return;
      const side = level === 1 ? (Math.random() < RIGHT ? -1 : 1) : side0;     // -1 → вправо, 1 → влево
      const angle = Math.PI / 2 + side * (0.35 + Math.random() * 0.75);
      const len = H * (level === 1 ? 0.1 + Math.random() * 0.22 : level === 2 ? 0.04 + Math.random() * 0.1 : 0.02 + Math.random() * 0.05);
      const steps = level === 1 ? 10 + Math.round(Math.random() * 6) : level === 2 ? 6 : 4;
      const start = parent.start + parent.dur * (parent.cum[i] / parent.len);      // ветвь вспыхивает, когда до неё дошёл разряд
      const child = { pts: jagged(p[0], p[1], angle, len, steps, 1.2) };
      addLine(child.pts, parent.width * (level === 1 ? 0.5 : 0.62), start, level === 1 ? 0.16 : 0.1);
      if (level < maxLevel) branches(lines[lines.length - 1], level + 1, side);
    });
  }

  function build() {
    // Главный разряд: от верха до низа экрана, мелкие изломы
    const main = jagged(W * (0.38 + Math.random() * 0.14), -20, Math.PI / 2 - 0.06, H + 60, 46, 1.05);
    addLine(main, Math.max(3, Math.min(W, H) / 150), 0, DRAW);
    branches(lines[0], 1, -1);
  }

  // Рисует одну линию до доли f её длины
  function stroke(l, f, lw) {
    const target = l.len * f;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(l.pts[0][0], l.pts[0][1]);
    for (let i = 1; i < l.pts.length; i++) {
      if (l.cum[i] <= target) { ctx.lineTo(l.pts[i][0], l.pts[i][1]); continue; }
      const seg = l.cum[i] - l.cum[i - 1], r = (target - l.cum[i - 1]) / seg;
      ctx.lineTo(l.pts[i - 1][0] + (l.pts[i][0] - l.pts[i - 1][0]) * r, l.pts[i - 1][1] + (l.pts[i][1] - l.pts[i - 1][1]) * r);
      break;
    }
    ctx.stroke();
  }

  // Прозрачность молнии во времени: горит, после вспышки мерцает и гаснет
  const boltAlpha = t => (t < 0.62 ? 1 : t < 0.72 ? 0.35 : t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.5));

  let t0 = null, raf;
  function frame(now) {
    if (t0 === null) t0 = now;
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = boltAlpha(t);
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const l of lines) {
      const f = Math.max(0, Math.min(1, (t - l.start) / l.dur));
      if (f <= 0) continue;
      // Мягкое широкое свечение
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.22)';
      ctx.shadowBlur = 0;
      stroke(l, f, l.width * 5);
      // Яркая белая сердцевина с небольшим ореолом
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = 'rgba(210, 240, 255, 0.95)';
      ctx.shadowBlur = l.width * 3;
      stroke(l, f, l.width);
    }
    if (t < 1.4) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  }

  // Надпись запускаем, когда загрузится шрифт (не дольше 1 с ожидания) — без «прыжка» букв
  const text = intro.querySelector('.i-text');
  const startText = () => text.classList.add('go');
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('800 100px "Exo 2"'), new Promise(r => setTimeout(r, 1000))]).then(startText);
  } else startText();

  if (calm) intro.classList.add('calm');
  else { build(); intro.classList.add('go'); raf = requestAnimationFrame(frame); }

  // Конец заставки: плавно растворяем, удаляем, сообщаем остальным скриптам (например, рисунку Зевса)
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    intro.classList.add('out');
    setTimeout(() => { intro.remove(); window.dispatchEvent(new Event('introdone')); }, 700);
  };
  setTimeout(finish, calm ? 1200 : 3900);
  intro.addEventListener('click', finish);
})();
