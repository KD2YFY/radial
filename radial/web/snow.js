// Falling snow over the map. It ignores the pointer and stops when the tab is hidden.

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let canvas = null;
let frame = 0;

export function setSnow(on) {
  cancelAnimationFrame(frame);
  canvas?.remove();
  canvas = null;
  if (!on || calm.matches) return;

  canvas = Object.assign(document.createElement('canvas'), { id: 'snow' });
  canvas.setAttribute('aria-hidden', 'true');
  document.querySelector('#map').after(canvas);
  const c = canvas.getContext('2d');
  const flakes = Array.from({ length: Math.min(110, innerWidth / 10) }, () => ({
    x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.2, sway: Math.random() * 7,
  }));
  let last = performance.now();

  (function step(now) {
    frame = requestAnimationFrame(step);
    if (now - last < 30) return; // about 30 frames a second is plenty
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const [w, h] = [innerWidth, innerHeight];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    c.clearRect(0, 0, w, h);
    const dark = document.documentElement.dataset.theme === 'dark';
    c.fillStyle = dark ? 'rgba(255,255,255,.75)' : '#fff';
    c.strokeStyle = 'rgba(90,120,160,.55)'; // white flakes need an edge on a pale map
    c.lineWidth = 0.8;
    c.beginPath();
    for (const f of flakes) {
      f.y += (f.r * 14 * dt) / h;
      if (f.y > 1.01) { f.y = -0.01; f.x = Math.random(); }
      const x = f.x * w + Math.sin(now / 1800 + f.sway) * 12;
      c.moveTo(x + f.r, f.y * h);
      c.arc(x, f.y * h, f.r, 0, 7);
    }
    c.fill();
    if (!dark) c.stroke();
  }(last));
}
calm.addEventListener('change', () => { if (calm.matches) setSnow(false); });
