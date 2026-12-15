function plot(g, b, draw) {
  const d = devicePixelRatio || 1;
  const w = g.clientWidth;
  const h = g.clientHeight;
  g.width = w * d;
  g.height = h * d;
  const c = g.getContext('2d');
  c.scale(d, d);
  const [a, z, l, u] = b;
  const p = 38;
  const X = (x) => p + (x - a) / (z - a) * (w - 2 * p);
  const Y = (y) => h - p - (y - l) / (u - l) * (h - 2 * p);

  function line(x, y, v, t, col = '#e8ecf2', width = 1) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(X(x), Y(y));
    c.lineTo(X(v), Y(t));
    c.stroke();
  }
  function dot(x, y, col = '#2459d6') {
    c.fillStyle = col;
    c.beginPath();
    c.arc(X(x), Y(y), 4, 0, Math.PI * 2);
    c.fill();
  }
  function curve(f, col = '#2459d6', lo = a, hi = z) {
    c.strokeStyle = col;
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i <= 400; i++) {
      const x = lo + (hi - lo) * i / 400;
      const y = f(x);
      i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y));
    }
    c.stroke();
  }

  // Marcas con pasos de 1, 2 o 5 × 10ⁿ para que los valores se lean sin esfuerzo.
  function ticks(lo, hi, target) {
    const raw = (hi - lo) / target;
    const power = 10 ** Math.floor(Math.log10(raw));
    const m = raw / power;
    const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * power;
    const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    const values = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) values.push(v);
    return values.map((v) => [v, (Math.abs(v) < step / 1e6 ? 0 : v).toFixed(decimals).replace('-', '−')]);
  }

  c.font = '11px Geist, system-ui, sans-serif';
  c.fillStyle = '#536072';
  c.textBaseline = 'middle';
  for (const [x, text] of ticks(a, z, Math.max(3, Math.min(8, w / 70)))) {
    line(x, l, x, u);
    c.textAlign = 'center';
    c.fillText(text, X(x), h - p + 16);
  }
  for (const [y, text] of ticks(l, u, Math.max(3, Math.min(8, h / 50)))) {
    line(a, y, z, y);
    c.textAlign = 'right';
    c.fillText(text, p - 8, Y(y));
  }
  c.save();
  c.beginPath();
  c.rect(p, p, w - 2 * p, h - 2 * p);
  c.clip();
  line(a, 0, z, 0, '#5b6676', 1.5);
  line(0, l, 0, u, '#5b6676', 1.5);
  draw({ c, X, Y, line, dot, curve });
  c.restore();
}
