// Miniaturas dibujadas para el catálogo. Cada una muestra el contenido real de la actividad.
const W = 320;
const H = 200;

function space([x0, x1, y0, y1], box = [28, 292, 172, 28]) {
  const [left, right, bottom, top] = box;
  const X = (x) => +(left + (x - x0) / (x1 - x0) * (right - left)).toFixed(1);
  const Y = (y) => +(bottom - (y - y0) / (y1 - y0) * (bottom - top)).toFixed(1);
  const path = (f, from = x0, to = x1, steps = 90) => {
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const x = from + (to - from) * i / steps;
      d += `${i ? "L" : "M"}${X(x)} ${Y(f(x))}`;
    }
    return d;
  };
  return { X, Y, path };
}

function frame(tone, body) {
  let grid = "";
  for (let x = 20; x < W; x += 20) grid += `M${x} 0V${H}`;
  for (let y = 20; y < H; y += 20) grid += `M0 ${y}H${W}`;
  return `<svg class="preview-art" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false" style="--line:var(--line-${tone});--tint:var(--tint-${tone})">
<rect width="${W}" height="${H}" fill="var(--tint)"/>
<path d="${grid}" stroke="var(--line)" stroke-opacity=".09" stroke-width="1"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
}

const ink = "#0d1726";
const axis = (s, [x0, x1, y0, y1]) =>
  `<path d="M${s.X(x0)} ${s.Y(0)}H${s.X(x1)}M${s.X(0)} ${s.Y(y0)}V${s.Y(y1)}" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>`;
const dot = (x, y, r = 5, fill = ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
const ring = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${ink}" stroke-width="2"/>`;
const label = (x, y, text, size = 15, anchor = "middle", weight = 600, fill = ink) =>
  `<text x="${x}" y="${y}" fill="${fill}" stroke="none" font-family="Geist, system-ui, sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${text}</text>`;

const drawings = {
  "math-duel"() {
    const player = (x, name, fill, points) => `
      <rect x="${x}" y="52" width="104" height="112" rx="14" fill="#fff" stroke="var(--line)" stroke-opacity=".35" stroke-width="1.5"/>
      <circle cx="${x + 52}" cy="84" r="16" fill="var(--tint)" stroke="var(--line)" stroke-width="2"/>
      ${label(x + 52, 89.5, name, 15)}
      <rect x="${x + 16}" y="114" width="72" height="8" rx="4" fill="var(--tint)" stroke="none"/>
      <rect x="${x + 16}" y="114" width="${72 * fill}" height="8" rx="4" fill="var(--line)" stroke="none"/>
      ${label(x + 52, 146, points, 14, "middle", 700)}`;
    return `${player(34, "A", 1, "+1.00")}${player(182, "B", .5, "+0.50")}
      <rect x="128" y="18" width="64" height="26" rx="13" fill="${ink}" stroke="none"/>
      ${label(160, 36, "0:42", 13, "middle", 600, "#fff")}
      <path d="M152 108h16" stroke="var(--line)" stroke-width="2.5"/>
      <circle cx="160" cy="108" r="13" fill="#fff" stroke="var(--line)" stroke-width="2"/>
      ${label(160, 113, "vs", 12, "middle", 700)}`;
  },
  "math-quest"() {
    const pins = [[48, 132], [104, 62], [176, 104], [236, 46], [282, 118]];
    const route = pins.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
    const pin = ([x, y], i) => `
      <circle cx="${x}" cy="${y}" r="13" fill="${i < 3 ? "var(--line)" : "#fff"}" stroke="var(--line)" stroke-width="2"/>
      ${label(x, y + 5, i + 1, 13, "middle", 700, i < 3 ? "#fff" : ink)}`;
    const slot = (i, digit) => {
      const x = 72 + i * 36;
      return `<rect x="${x}" y="152" width="28" height="34" rx="7" fill="${digit ? "#ffc93c" : "none"}" stroke="${digit ? "#ffc93c" : "#4a5b7a"}" stroke-dasharray="${digit ? "0" : "4 3"}" stroke-width="1.5"/>
        ${label(x + 14, 175, digit || "?", 16, "middle", 700, digit ? "#3d2a00" : "#7d8ca6")}`;
    };
    return `<path d="${route}" stroke="var(--line)" stroke-width="2.5" stroke-dasharray="2 7"/>
      ${pins.map(pin).join("")}
      <rect x="60" y="144" width="200" height="50" rx="12" fill="${ink}" stroke="none"/>
      ${[7, 1, 8, 0, 0].map((d, i) => slot(i, d)).join("")}`;
  },
  limites() {
    const b = [-.4, 2.4, -.6, 4.6];
    const s = space(b);
    const e = .9;
    const d = .32;
    return `
      <rect x="28" y="${s.Y(1 + e)}" width="264" height="${s.Y(1 - e) - s.Y(1 + e)}" fill="var(--line)" fill-opacity=".14" stroke="none"/>
      <rect x="${s.X(1 - d)}" y="28" width="${s.X(1 + d) - s.X(1 - d)}" height="144" fill="var(--line)" fill-opacity=".14" stroke="none"/>
      ${axis(s, b)}
      <path d="${s.path((x) => x * x, -.4, 2.25)}" stroke="var(--line)" stroke-width="3"/>
      <path d="M${s.X(1)} ${s.Y(0)}V${s.Y(1)}H${s.X(0)}" stroke="${ink}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="4 4"/>
      ${dot(s.X(1), s.Y(1))}
      ${label(s.X(2.18), s.Y(1 + e) - 8, "ε", 17, "middle", 600)}
      ${label(s.X(1 + d) + 12, 44, "δ", 17, "start", 600)}`;
  },
  "cuaderno-limites"() {
    const b = [0, 15, 0, 4];
    const s = space(b);
    let points = "";
    for (let n = 1; n <= 14; n++) points += dot(s.X(n), s.Y(2 + (-1) ** n * 1.6 / n), 4.5, "var(--line)");
    return `<path d="M28 ${s.Y(2)}H292" stroke="${ink}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="6 5"/>
      ${label(288, s.Y(2) - 9, "L", 15, "end")}
      <path d="M28 172H292" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>${points}`;
  },
  "recta-tangente"() {
    const b = [-2.2, 2.2, -1.2, 4.4];
    const s = space(b);
    return `${axis(s, b)}
      <path d="${s.path((x) => x * x, -2.05, 2.05)}" stroke="var(--line)" stroke-width="3"/>
      <path d="${s.path((x) => 2 * x - 1, -.05, 2.2)}" stroke="${ink}" stroke-width="2.5"/>
      ${dot(s.X(1), s.Y(1), 6)}
      ${label(s.X(1) + 12, s.Y(1) + 22, "m = 2", 14, "start")}`;
  },
  "derivada-newton"() {
    const b = [-.2, 2.8, -.5, 7];
    const s = space(b);
    const f = (x) => x * x;
    const secants = [2.6, 2.1, 1.7, 1.35].map((h, i) => {
      const m = (f(h) - f(1)) / (h - 1);
      return `<path d="${s.path((x) => f(1) + m * (x - 1), .25, 2.8, 2)}" stroke="var(--line)" stroke-opacity="${.25 + i * .15}" stroke-width="2"/>${dot(s.X(h), s.Y(f(h)), 3.5, "var(--line)")}`;
    }).join("");
    return `${axis(s, b)}${secants}
      <path d="${s.path((x) => 2 * x - 1, .3, 2.8, 2)}" stroke="${ink}" stroke-width="2.5"/>
      <path d="${s.path(f, -.2, 2.6)}" stroke="var(--line)" stroke-width="3"/>
      ${dot(s.X(1), s.Y(1), 6)}
      ${label(44, 44, "Δx → 0", 14, "start")}`;
  },
  "cuaderno-funciones"() {
    const left = [[1, 70], [2, 102], [3, 134]];
    const right = [[2, 70], [4, 102], [6, 134]];
    const arrows = left.map(([, y], i) => {
      const y2 = right[i][1];
      return `<path d="M108 ${y}C150 ${y} 170 ${y2} 206 ${y2}" stroke="${ink}" stroke-opacity=".7" stroke-width="1.8"/>
        <path d="M200 ${y2 - 5}L208 ${y2}L200 ${y2 + 5}" stroke="${ink}" stroke-opacity=".7" stroke-width="1.8"/>`;
    }).join("");
    const values = (list, x) => list.map(([v, y]) => label(x, y + 5, v, 15)).join("");
    return `<ellipse cx="82" cy="102" rx="44" ry="64" fill="#fff" stroke="var(--line)" stroke-width="2"/>
      <ellipse cx="238" cy="102" rx="44" ry="64" fill="#fff" stroke="var(--line)" stroke-width="2"/>
      ${values(left, 82)}${values(right, 238)}${arrows}
      ${label(160, 186, "f(x) = 2x", 14)}`;
  },
  "cuaderno-estatura"() {
    const heights = [152, 168, 160, 175, 158, 181, 165];
    return `<path d="M28 172H292" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>` + heights.map((h, i) => {
      const x = 44 + i * 36;
      const top = 172 - (h - 130) * 2.4;
      return `<rect x="${x - 10}" y="${top}" width="20" height="${172 - top}" rx="5" fill="var(--line)" fill-opacity="${i === 5 ? 1 : .32}" stroke="none"/>${dot(x, top - 9, 4)}`;
    }).join("") + label(292, 30, "cm", 14, "end");
  },
  "cuaderno-logaritmos"() {
    const b = [-.2, 8.2, -2.4, 3.4];
    const s = space(b);
    const curves = [[2, 1], [Math.E, .6], [10, .35]]
      .map(([base, o]) => `<path d="${s.path((x) => Math.log(x) / Math.log(base), .2, 8.1)}" stroke="var(--line)" stroke-opacity="${o}" stroke-width="3"/>`).join("");
    return `${axis(s, b)}${curves}${dot(s.X(1), s.Y(0), 5)}
      ${label(s.X(8.1), s.Y(3) + 2, "log₂", 13, "end")}${label(s.X(8.1), s.Y(.9) + 18, "log₁₀", 13, "end")}`;
  },
  trigonometria() {
    const cx = 80;
    const cy = 100;
    const r = 52;
    const t = Math.PI / 4;
    const px = cx + r * Math.cos(t);
    const py = cy - r * Math.sin(t);
    const wave = space([0, 2 * Math.PI, -1.25, 1.25], [152, 296, 152, 48]);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${ink}" stroke-opacity=".45" stroke-width="1.8"/>
      <path d="M${cx - r - 10} ${cy}H${cx + r + 10}M${cx} ${cy - r - 10}V${cy + r + 10}" stroke="${ink}" stroke-opacity=".3" stroke-width="1.2"/>
      <path d="M${cx} ${cy}L${px} ${py}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M${px} ${py}V${cy}" stroke="var(--line)" stroke-width="3"/>
      <path d="M${px} ${py}H${wave.X(t)}" stroke="${ink}" stroke-opacity=".4" stroke-width="1.4" stroke-dasharray="4 4"/>
      <path d="M152 100H296" stroke="${ink}" stroke-opacity=".3" stroke-width="1.2"/>
      <path d="${wave.path(Math.sin, 0, 2 * Math.PI)}" stroke="var(--line)" stroke-width="3"/>
      ${dot(px, py)}${dot(wave.X(t), wave.Y(Math.sin(t)))}
      ${label(cx + 16, cy - 8, "θ", 14, "start")}`;
  },
  continuidad() {
    const b = [-3, 3, -1, 5];
    const s = space(b);
    return `${axis(s, b)}
      <path d="${s.path((x) => x + 2.6, -3, 0, 2)}" stroke="var(--line)" stroke-width="3"/>
      <path d="${s.path((x) => .8 + x * .6, 0, 3, 2)}" stroke="var(--line)" stroke-width="3"/>
      ${ring(s.X(0), s.Y(2.6), 6)}${ring(s.X(0), s.Y(.8), 6)}${dot(s.X(0), s.Y(4), 6, "var(--line)")}
      ${label(s.X(0) + 14, s.Y(4) + 5, "f(0)", 14, "start")}`;
  },
  regresion() {
    const pts = [[1, 2.1], [1.6, 2.4], [2.2, 3.3], [2.9, 3.1], [3.4, 4.2], [4.1, 4.4], [4.6, 5.5], [5.3, 5.2], [5.9, 6.4]];
    const b = [0, 6.6, 0, 7.4];
    const s = space(b);
    return `<path d="M28 172H292M28 28V172" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <path d="${s.path((x) => 1.15 + .86 * x, .3, 6.4, 2)}" stroke="${ink}" stroke-width="2.5"/>
      ${pts.map(([x, y]) => dot(s.X(x), s.Y(y), 5.5, "var(--line)")).join("")}
      ${label(52, 50, "ŷ = a + bx", 14, "start")}`;
  },
  "actividad-anime"() {
    const bins = [3, 6, 10, 13, 9, 6, 3];
    const bars = bins.map((n, i) => `<rect x="${44 + i * 34}" y="${172 - n * 10}" width="30" height="${n * 10}" rx="4" fill="var(--line)" fill-opacity=".4" stroke="var(--line)" stroke-width="1.5"/>`).join("");
    return `<path d="M28 172H292" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>${bars}
      <path d="M163 30V172" stroke="${ink}" stroke-width="2" stroke-dasharray="5 4"/>
      ${label(171, 44, "x̄", 16, "start")}`;
  },
  "actividad-limites"() {
    const b = [-3, 3, -.6, 4.4];
    const s = space(b);
    const f = (x) => 1 + .35 * x * x + .4 * x;
    return `${axis(s, b)}
      <path d="${s.path(f, -2.9, -.08)}" stroke="var(--line)" stroke-width="3"/>
      <path d="${s.path(f, .08, 2.6)}" stroke="var(--line)" stroke-opacity=".55" stroke-width="3"/>
      ${ring(s.X(0), s.Y(1), 6)}
      <path d="M${s.X(-1.3) - 7} ${s.Y(f(-1.3)) - 24}l8 -5l-8 -5" stroke="${ink}" stroke-width="2"/>
      <path d="M${s.X(1.3) + 7} ${s.Y(f(1.3)) - 24}l-8 -5l8 -5" stroke="${ink}" stroke-width="2"/>
      ${label(s.X(-1.3) - 14, s.Y(f(-1.3)) - 34, "A", 14, "end", 700)}${label(s.X(1.3) + 14, s.Y(f(1.3)) - 34, "B", 14, "start", 700)}`;
  },
  starbucks() {
    const pts = [[8, 6.1], [11, 5.8], [14, 5.2], [17, 5.4], [20, 4.3], [23, 4], [26, 3.1], [29, 3.3], [32, 2.2]];
    const b = [5, 35, 0, 7];
    const s = space(b);
    return `<path d="M28 172H292M28 28V172" stroke="${ink}" stroke-opacity=".35" stroke-width="1.5"/>
      <path d="${s.path((x) => 7.4 - .155 * x, 6, 34, 2)}" stroke="${ink}" stroke-width="2.5" stroke-dasharray="7 5"/>
      ${pts.map(([x, y]) => dot(s.X(x), s.Y(y), 5.5, "var(--line)")).join("")}
      ${label(286, 50, "r < 0", 14, "end")}${label(286, 192, "°C", 12, "end", 500)}`;
  },
};

export function preview(key, tone) {
  const draw = drawings[key];
  return draw ? frame(tone, draw()) : frame(tone, "");
}
