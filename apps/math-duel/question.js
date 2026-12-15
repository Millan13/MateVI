// La tendencia de un límite siempre va debajo de «lím», también en las opciones en línea.
export const limitsBelow = (tex) => String(tex).replace(/\\lim(?!its)\s*_/g, "\\lim\\limits_");

export function math(node, tex, displayMode = false) {
  if (!window.katex) {
    node.textContent = tex;
    return;
  }
  window.katex.render(limitsBelow(tex), node, { displayMode, throwOnError: false, trust: false });
}

function questionDiagram(diagram) {
  if (diagram?.kind === "shaded_frame") {
    const frame = document.createElement("div");
    frame.className = "question-frame";
    frame.setAttribute("role", "img");
    frame.setAttribute("aria-label", "Rectángulo sombreado con un cuadrado blanco en el interior.");
    return frame;
  }
  if (diagram?.kind !== "function_graph" || !window.plot) return null;
  const { a, b, curve } = diagram;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const functions = {
    linear: (x) => a * x + b,
    quadratic: (x) => a * x ** 2 + b,
    root: (x) => a * Math.sqrt(x) + b,
    cubic: (x) => a * x ** 3 + b * x,
  };
  if (!Object.hasOwn(functions, curve)) return null;
  const fn = functions[curve];
  const left = curve === "root" ? 0 : -2;
  const values = [0, fn(left), fn(0), fn(2)];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const padding = (high - low) * .12;
  const canvas = document.createElement("canvas");
  canvas.className = "question-graph";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Gráfica de la función indicada en el ejercicio.");
  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth <= 70) return;
    window.plot(canvas, [-2, 2, low - padding, high + padding], ({ curve: draw, dot }) => {
      draw(fn, "#214da3", left, 2);
      if (curve === "root") dot(0, fn(0));
    });
  });
  observer.observe(canvas);
  return canvas;
}

// Recorre el LaTeX respetando llaves y entornos; avisa en cada posición de primer nivel.
function scanTop(tex, visit) {
  let braces = 0;
  let envs = 0;
  for (let i = 0; i < tex.length; i += 1) {
    const rest = tex.startsWith("\\begin{", i) ? "begin" : tex.startsWith("\\end{", i) ? "end" : "";
    if (rest === "begin") envs += 1;
    if (rest === "end") envs -= 1;
    const ch = tex[i];
    if (ch === "\\" && !rest && braces === 0 && envs === 0) {
      const jump = visit(i);
      if (Number.isInteger(jump)) { i = jump - 1; continue; }
    }
    if (ch === "\\") { i += 1; continue; }
    if (ch === "{") braces += 1;
    if (ch === "}") braces -= 1;
  }
}

// Separa las filas de un «gathered» exterior; cualquier otro enunciado es una sola fila.
export function promptLines(tex) {
  const source = String(tex ?? "").trim();
  const outer = source.match(/^\\begin\{gathered\}([\s\S]*)\\end\{gathered\}$/);
  if (!outer) return [source];
  const body = outer[1];
  const lines = [];
  let start = 0;
  scanTop(body, (i) => {
    if (body[i + 1] !== "\\") return undefined;
    lines.push(body.slice(start, i));
    start = i + 2;
    return i + 2;
  });
  lines.push(body.slice(start));
  return lines.map((line) => line.trim()).filter(Boolean);
}

// Divide una fila en texto (\text{...} de primer nivel) y matemáticas.
export function promptRuns(line) {
  const runs = [];
  let start = 0;
  scanTop(line, (i) => {
    if (!line.startsWith("\\text{", i)) return undefined;
    let depth = 0;
    let end = i + 5;
    for (; end < line.length; end += 1) {
      if (line[end] === "\\") { end += 1; continue; }
      if (line[end] === "{") depth += 1;
      if (line[end] === "}") { depth -= 1; if (depth === 0) break; }
    }
    if (i > start) runs.push({ kind: "math", value: line.slice(start, i) });
    runs.push({ kind: "text", value: line.slice(i + 6, end) });
    start = end + 1;
    return end + 1;
  });
  if (start < line.length) runs.push({ kind: "math", value: line.slice(start) });
  return runs.filter((run) => run.value.trim() !== "" || run.kind === "text" && run.value !== "");
}

const textOf = (value) => value.replace(/\\([{}%&$#_ ])/g, "$1").replace(/~/g, "\u00a0");

// El enunciado se ajusta al ancho: el texto fluye y cada fórmula se dibuja con KaTeX.
export function renderPrompt(node, tex) {
  node.replaceChildren();
  if (!window.katex) {
    node.textContent = tex;
    return;
  }
  for (const line of promptLines(tex)) {
    const runs = promptRuns(line);
    const row = document.createElement("p");
    row.className = "prompt-line";
    if (runs.length === 1 && runs[0].kind === "math") {
      row.classList.add("is-formula");
      math(row, runs[0].value, true);
      node.append(row);
      continue;
    }
    for (const run of runs) {
      if (run.kind === "text") {
        row.append(document.createTextNode(textOf(run.value)));
        continue;
      }
      const span = document.createElement("span");
      span.className = "prompt-math";
      math(span, `\\displaystyle ${run.value}`);
      row.append(span);
    }
    node.append(row);
  }
}

export function questionPrompt(question) {
  const prompt = document.createElement("div");
  prompt.className = "prompt";
  renderPrompt(prompt, question.prompt);
  const diagram = questionDiagram(question.diagram);
  if (diagram) prompt.append(diagram);
  return prompt;
}
