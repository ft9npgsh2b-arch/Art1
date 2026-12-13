/*
  bg.js — спокойный фон: тёмный (или светлый) градиент и тонкие полосы греческого меандра.
  Без свечения и анимации. Перерисовывается при изменении размера окна и при смене темы.
*/
(() => {
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const G = 12, PERIOD = 6 * G, GAP = 140;   // шаг узора, ширина звена, расстояние между полосами
  let w = 0, h = 0;

  function draw() {
    const light = document.documentElement.classList.contains('light');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const g = ctx.createLinearGradient(0, 0, w, h);
    if (light) { g.addColorStop(0, '#f4f6fa'); g.addColorStop(1, '#eceff5'); }
    else { g.addColorStop(0, '#06081a'); g.addColorStop(1, '#0b0414'); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Полосы меандра: звено (0,2)→(0,0)→(4,0)→(4,1)→(2,1)→(2,2)→ следующее звено
    ctx.strokeStyle = light ? 'rgba(30, 41, 59, 0.07)' : 'rgba(140, 220, 255, 0.07)';
    ctx.lineWidth = 1.3;
    for (let y = 30, n = 0; y < h; y += GAP, n++) {
      const flip = n % 2 === 1;
      const Y = v => y + (flip ? 2 - v : v) * G;
      ctx.beginPath();
      for (let x0 = -PERIOD; x0 < w + PERIOD; x0 += PERIOD) {
        [[0, 2], [0, 0], [4, 0], [4, 1], [2, 1], [2, 2]].forEach(([ux, uy], i) => {
          const px = x0 + ux * G, py = Y(uy);
          if (x0 === -PERIOD && i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
      }
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, y - G * 0.7); ctx.lineTo(w, y - G * 0.7);
      ctx.moveTo(0, y + G * 2.7); ctx.lineTo(w, y + G * 2.7); ctx.stroke();
    }
  }

  draw();
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (window.innerWidth !== w || Math.abs(window.innerHeight - h) > 150) draw(); }, 200);
  });
  window.addEventListener('themechange', draw);
})();
