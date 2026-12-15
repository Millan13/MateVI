// Fondo de la portada: malla de f(x, y) en perspectiva con un corte y su recta tangente.
// La tangente sigue al cursor (ratón o lápiz); en pantallas táctiles el punto recorre el corte solo.
// Con «reducir movimiento» la malla queda quieta y solo responde al cursor.

const canvas = document.getElementById("hero-surface");
const stage = canvas?.closest(".hero-stage");
const hero = stage?.querySelector(".hero");

if (canvas && hero && canvas.getContext) {
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const hues = { calculo: "#3e6bff", algebra: "#19a974", estadistica: "#e08a12" };
  const ink = "#111114";
  const font = `600 14px ${getComputedStyle(document.body).fontFamily}`;
  let W = 0, H = 0, dpr = 1, pointer = null, visible = true, raf = 0;
  const start = performance.now();

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };

  const draw = (now = performance.now()) => {
    const t = still.matches ? 2.2 : 1.2 + (now - start) / 1000;
    ctx.clearRect(0, 0, W, H);
    const narrow = W < 640;
    const N = narrow ? 34 : 52, M = narrow ? 20 : 26;
    const cx = W / 2;
    // En celular el corte queda por encima de las tarjetas de juegos para que el punto y su etiqueta no se oculten.
    const cy = Math.min(hero.offsetHeight - (narrow ? 96 : 70), H - 150);
    const sx = W / (narrow ? 30 : 46), sy = narrow ? 7 : 8, lift = narrow ? 34 : 46;
    const zf = (x, y) => { const r = Math.hypot(x, y); return Math.sin(r * 1.35 - t) * Math.exp(-r * 0.12) + 0.35 * Math.cos(x * 0.8 + t * 0.6); };
    const ux = (i) => (i - N / 2) / 4.2, uy = (j) => (j - M / 2) / 3.4;
    const z = (i, j) => zf(ux(i), uy(j));
    const sc = (j) => 0.55 + (j / M) * 0.75;
    const P = (i, j) => { const s = sc(j); return [cx + (i - N / 2) * sx * s, cy + (j - M / 2) * sy * s - z(i, j) * lift * s]; };
    const col = (v) => (v > 0.45 ? hues.estadistica : v > -0.15 ? hues.algebra : hues.calculo);

    ctx.lineWidth = 1.1;
    for (let j = 0; j < M; j++) {
      for (let i = 0; i < N - 1; i++) {
        const a = P(i, j), b = P(i + 1, j);
        ctx.strokeStyle = col((z(i, j) + z(i + 1, j)) / 2);
        ctx.globalAlpha = 0.18 + 0.55 * (j / M);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M - 1; j++) {
        const a = P(i, j), b = P(i, j + 1);
        ctx.strokeStyle = col((z(i, j) + z(i, j + 1)) / 2);
        ctx.globalAlpha = 0.1 + 0.4 * (j / M);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Corte de la superficie en la fila j0 y su tangente: m = ∂f/∂x en el punto.
    const j0 = Math.round(M * 0.72);
    ctx.beginPath();
    for (let i = 0; i <= N - 1; i += 0.25) { const [x, y] = P(i, j0); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.6; ctx.stroke(); ctx.globalAlpha = 1;

    const span = (N - 1) / 2;
    const sweep = N / 2 + Math.sin((still.matches ? 0.9 : t) * 0.25) * span * 0.6;
    let i0 = pointer == null ? sweep : (pointer - cx) / (sx * sc(j0)) + N / 2;
    i0 = Math.max(2, Math.min(N - 3, i0));
    const [qx, qy] = P(i0, j0), [ax, ay] = P(i0 - 0.5, j0), [bx, by] = P(i0 + 0.5, j0);
    const len = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / len, dy = (by - ay) / len, L = narrow ? 80 : 120;
    const x0 = ux(i0), y0 = uy(j0), m = (zf(x0 + 1e-3, y0) - zf(x0 - 1e-3, y0)) / 2e-3;
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(qx - dx * L, qy - dy * L); ctx.lineTo(qx + dx * L, qy + dy * L); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(qx, qy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(qx, qy, 2.6, 0, Math.PI * 2); ctx.fill();
    // Etiqueta del lado opuesto a la recta (sobre la normal) con un halo del color del fondo.
    ctx.font = font;
    const label = `m = ${m.toFixed(2)}`, tw = ctx.measureText(label).width;
    let nx = -dy, ny = dx;
    if (ny > 0) { nx = -nx; ny = -ny; }
    let lx = qx + nx * 22 + (nx < 0 ? -tw : 0), ly = qy + ny * 22;
    lx = Math.max(12, Math.min(W - 12 - tw, lx));
    ctx.lineJoin = "round"; ctx.lineWidth = 5; ctx.strokeStyle = "#f4f4f6";
    ctx.strokeText(label, lx, ly);
    ctx.fillStyle = ink; ctx.fillText(label, lx, ly);
  };

  const loop = (now) => {
    raf = 0;
    draw(now);
    schedule();
  };
  const schedule = () => {
    if (raf || still.matches || !visible || document.hidden) return;
    raf = requestAnimationFrame(loop);
  };

  addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const rect = canvas.getBoundingClientRect();
    pointer = event.clientY < rect.bottom ? event.clientX - rect.left : null;
    if (still.matches) draw();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { pointer = null; if (still.matches) draw(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  still.addEventListener?.("change", () => { draw(); schedule(); });
  new ResizeObserver(resize).observe(canvas);
  resize();
  schedule();
}
