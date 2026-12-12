export const integer = new Intl.NumberFormat("es-MX");
const percent = new Intl.NumberFormat("es-MX", {
  style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const change = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero",
});
const date = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short",
});

export function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text != null) result.textContent = text;
  if (className) result.className = className;
  return result;
}

export function action(label, handler) {
  const button = node("button", label, "secondary");
  button.type = "button";
  button.addEventListener("click", handler);
  return button;
}

export function formatPrecision({ answered, correct }) {
  return answered ? percent.format(correct / answered) : "—";
}

export function gameDate(game) {
  if (!game.played_at) return "Fecha sin registrar";
  const stamp = date.format(new Date(game.played_at));
  return game.exact_date ? stamp : `Actividad del ${stamp}`;
}

export function countLabel(count, singular, plural) {
  return `${integer.format(count)} ${count === 1 ? singular : plural}`;
}

export function metricCards(metrics, className = "") {
  const summary = node("dl", null, `report-metrics ${className}`);
  for (const [label, value, description] of metrics) {
    const card = node("div", null, "report-metric");
    card.append(node("dt", label), node("dd", value, "report-metric-value"),
      node("dd", description, "report-note"));
    summary.append(card);
  }
  return summary;
}

export function historyProgress(entries, empty) {
  entries.sort((a, b) => {
    if (!a.game.played_at || !b.game.played_at) return Number(!a.game.played_at) - Number(!b.game.played_at);
    return Date.parse(a.game.played_at) - Date.parse(b.game.played_at);
  });

  if (!entries.length) return [node("p", empty, "report-status")];

  const totals = entries.reduce((sum, entry) => ({
    correct: sum.correct + entry.correct, answered: sum.answered + entry.answered,
    rounds: sum.rounds + entry.rounds,
  }), { correct: 0, answered: 0, rounds: 0 });
  const comparable = entries.filter((entry) => entry.answered && entry.game.played_at);
  const first = comparable[0];
  const last = comparable.at(-1);
  const difference = comparable.length > 1 ? (last.correct / last.answered - first.correct / first.answered) * 100 : null;
  const summary = metricCards([
    ["Precisión acumulada", formatPrecision(totals), `${countLabel(totals.correct, "acierto", "aciertos")} de ${countLabel(totals.answered, "respuesta", "respuestas")}`],
    ["Torneos", integer.format(entries.length), countLabel(totals.rounds, "ronda con este contenido", "rondas con este contenido")],
    ["Cambio", difference == null ? "—" : `${change.format(difference)} p. p.`, difference == null
      ? "Requiere dos torneos con fecha y respuestas."
      : "Del primer al último torneo con fecha y respuestas."],
  ], "history-metrics");

  const list = node("ol", null, "report-bar-list history-bars");
  for (const { game, ...stats } of entries) {
    const bar = node("li");
    const line = node("div", null, "report-row");
    const title = node("strong", game.title);
    line.append(title, node("strong", formatPrecision(stats), "report-accuracy"));
    const track = node("div", null, "history-track");
    track.setAttribute("aria-hidden", "true");
    const fill = node("span");
    fill.style.width = `${stats.answered ? 100 * stats.correct / stats.answered : 0}%`;
    track.append(fill);
    bar.append(line, node("p", gameDate(game), "report-note"), track,
      node("p", `${integer.format(stats.correct)} de ${countLabel(stats.answered, "respuesta", "respuestas")} · ${integer.format(stats.opportunities - stats.answered)} sin responder`, "report-note"));
    list.append(bar);
  }
  return [summary, list];
}
