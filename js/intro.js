/*
  intro.js — заставка при КАЖДОМ входе (~4,5 с):
  удар белой молнии на весь экран → яркая вспышка → в центре мерцает белая надпись ZEUS → плавное исчезновение.
  Нажатие на экран пропускает заставку. При «меньше движения» — короткая версия без молнии.
*/
(() => {
  const intro = document.getElementById('intro');
  if (!intro) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = window.innerWidth, H = window.innerHeight;

  // Ломаная от (x, y): steps отрезков со случайными изломами
  function jagged(x, y, angle, len, steps, spread) {
    const pts = [[x, y]];
    for (let k = 0; k < steps; k++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const st = (len / steps) * (0.6 + Math.random() * 0.8);
      x += Math.cos(a) * st; y += Math.sin(a) * st;
      pts.push([x, y]);
    }
    return pts;
  }
  const plen = pts => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const toD = pts => 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');

  // Молния: главный разряд на всю высоту + ветви и подветви, которые вспыхивают по ходу разряда
  function bolt() {
    const lines = [];
    const main = jagged(W * (0.42 + Math.random() * 0.16), -30, Math.PI / 2, H + 80, 30, 1.15);
    const TM = 0.36;
    lines.push([main, 1, 0, TM]);
    main.forEach((p, i) => {
      if (i < 2 || i > main.length - 3 || Math.random() > 0.55) return;
      const delay = TM * (p[1] + 30) / (H + 60);
      const side = Math.random() > 0.5 ? 1 : -1;
      const br = jagged(p[0], p[1], Math.PI / 2 + side * (0.5 + Math.random() * 0.6), H * (0.08 + Math.random() * 0.2), 8 + Math.round(Math.random() * 5), 1.2);
      lines.push([br, 0.55, delay, 0.15]);
      br.forEach((q, j) => {
        if (j < 2 || Math.random() > 0.35) return;
        lines.push([jagged(q[0], q[1], Math.PI / 2 + side * (0.9 + Math.random() * 0.7), H * (0.03 + Math.random() * 0.07), 4, 1.3), 0.3, delay + 0.05, 0.1]);
      });
    });
    const k = Math.min(W, H) / 900;                // толщина линий под размер экрана
    return lines.map(([pts, w, delay, dur]) => {
      const L = Math.ceil(plen(pts));
      const st = `stroke-dasharray:${L};stroke-dashoffset:${L};animation:introDraw ${dur}s ${delay.toFixed(3)}s linear both`;
      return `<path d="${toD(pts)}" class="i-glow" style="stroke-width:${(24 * w * k + 4).toFixed(1)}px;${st}"/>` +
             `<path d="${toD(pts)}" class="i-core" style="stroke-width:${(6 * w * k + 1).toFixed(1)}px;${st}"/>`;
    }).join('');
  }

  if (!calm) {
    intro.querySelector('.i-bolt').setAttribute('viewBox', `0 0 ${W} ${H}`);
    intro.querySelector('.i-bolt').insertAdjacentHTML('beforeend', bolt());
  } else intro.classList.add('calm');

  // Убираем заставку: плавно растворяем и удаляем со страницы
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    intro.classList.add('out');
    setTimeout(() => intro.remove(), 700);
  };
  setTimeout(finish, calm ? 1200 : 3900);         // 3,9 с + 0,7 с растворения ≈ 4,6 с
  intro.addEventListener('click', finish);        // нажатие — пропустить
})();
