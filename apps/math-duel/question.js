export function math(node, tex, displayMode = false) {
  if (!window.katex) {
    node.textContent = tex;
    return;
  }
  window.katex.render(tex, node, { displayMode, throwOnError: false, trust: false });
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

export function questionPrompt(question) {
  const prompt = document.createElement("div");
  prompt.className = "prompt";
  math(prompt, question.prompt, true);
  const diagram = questionDiagram(question.diagram);
  if (diagram) prompt.append(diagram);
  return prompt;
}
