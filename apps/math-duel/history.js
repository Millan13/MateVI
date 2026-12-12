import { isConnectionError, rpcWithRetry } from "./rpc.js?v=conexion-1";
import { renderTournamentReport, subtopicLabel, topicLabel } from "./report.js?v=historial-1";
import { math, questionPrompt } from "./question.js";

const $ = (id) => document.getElementById(id);
const integer = new Intl.NumberFormat("es-MX");
const percent = new Intl.NumberFormat("es-MX", {
  style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const change = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero",
});
const date = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short",
});
const keyPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

let teacherKey = null;
let games = [];
let topics = [];
let subtopics = [];
let activeReport;

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text != null) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function action(label, handler) {
  const button = node("button", label, "secondary");
  button.type = "button";
  button.addEventListener("click", handler);
  return button;
}

function formatPrecision({ answered, correct }) {
  return answered ? percent.format(correct / answered) : "—";
}

function gameDate(game) {
  if (!game.played_at) return "Fecha sin registrar";
  const stamp = date.format(new Date(game.played_at));
  return game.exact_date ? stamp : `Actividad del ${stamp}`;
}

function countLabel(count, singular, plural) {
  return `${integer.format(count)} ${count === 1 ? singular : plural}`;
}

function validGames() {
  const value = $("history-group").value;
  if (value === "all") return games;
  return games.filter((game) => (game.class_group ?? "ungrouped") === value);
}

function groups() {
  const select = $("history-group");
  const available = [...new Set(games.map((game) => game.class_group).filter(Boolean))].sort();
  select.replaceChildren(new Option("Todos los grupos", "all"),
    ...available.map((group) => new Option(group, group)));
  if (games.some((game) => !game.class_group)) {
    select.append(new Option("Sin grupo asignado", "ungrouped"));
  }
  select.disabled = select.options.length < 2;
}

function updateTopics() {
  const previous = topics[$("history-topic").selectedIndex];
  const appearances = new Map();
  for (const { skills } of validGames()) {
    for (const topic of new Set(skills.map((skill) => skill.topic))) {
      appearances.set(topic, (appearances.get(topic) ?? 0) + 1);
    }
  }
  topics = [...appearances.keys()].sort((a, b) => Number(!a) - Number(!b) ||
    appearances.get(b) - appearances.get(a) || topicLabel(a).localeCompare(topicLabel(b), "es-MX"));
  const select = $("history-topic");
  select.replaceChildren(...topics.map((topic) => new Option(topicLabel(topic))));
  select.disabled = !topics.length;
  if (topics.length) select.selectedIndex = Math.max(0, topics.indexOf(previous));
  updateSubtopics();
}

function updateSubtopics() {
  const topic = topics[$("history-topic").selectedIndex];
  const keys = validGames().flatMap(({ skills }) => skills.filter((item) => item.topic === topic).map((item) => item.subtopic));
  subtopics = [...new Set(keys)].sort((a, b) => subtopicLabel(a).localeCompare(subtopicLabel(b), "es-MX"));
  const select = $("history-subtopic");
  select.replaceChildren(new Option("Todos los subtemas"),
    ...subtopics.map((key) => new Option(subtopicLabel(key))));
  select.disabled = !subtopics.some(Boolean);
  renderTrend();
}

function renderTrend() {
  const topic = topics[$("history-topic").selectedIndex];
  const subtopic = subtopics[$("history-subtopic").selectedIndex - 1];
  const entries = [];
  for (const game of validGames()) {
    const skills = game.skills.filter((skill) => skill.topic === topic &&
      (subtopic === undefined || skill.subtopic === subtopic));
    if (!skills.length) continue;
    const counts = { correct: 0, answered: 0, opportunities: 0, rounds: 0 };
    for (const skill of skills) {
      for (const key of Object.keys(counts)) counts[key] += skill[key];
    }
    entries.push({ game, ...counts });
  }
  entries.sort((a, b) => {
    if (!a.game.played_at || !b.game.played_at) return Number(!a.game.played_at) - Number(!b.game.played_at);
    return Date.parse(a.game.played_at) - Date.parse(b.game.played_at);
  });

  const target = $("history-trend");
  if (!entries.length) {
    target.replaceChildren(node("p", "Aún no hay resultados para este grupo.", "report-status"));
    return;
  }

  const totals = entries.reduce((sum, entry) => ({
    correct: sum.correct + entry.correct, answered: sum.answered + entry.answered,
    rounds: sum.rounds + entry.rounds,
  }), { correct: 0, answered: 0, rounds: 0 });
  const comparable = entries.filter((entry) => entry.answered && entry.game.played_at);
  const first = comparable[0];
  const last = comparable.at(-1);
  const difference = comparable.length > 1 ? (last.correct / last.answered - first.correct / first.answered) * 100 : null;
  const summary = node("dl", null, "report-metrics history-metrics");
  for (const [name, value, description] of [
    ["Precisión acumulada", formatPrecision(totals), `${countLabel(totals.correct, "acierto", "aciertos")} de ${countLabel(totals.answered, "respuesta", "respuestas")}`],
    ["Torneos", integer.format(entries.length), countLabel(totals.rounds, "ronda con este contenido", "rondas con este contenido")],
    ["Cambio", difference == null ? "—" : `${change.format(difference)} p. p.`, difference == null
      ? "Requiere dos torneos con fecha y respuestas."
      : "Del primer al último torneo con fecha y respuestas."],
  ]) {
    const card = node("div", null, "report-metric");
    card.append(node("dt", name), node("dd", value, "report-metric-value"), node("dd", description, "report-note"));
    summary.append(card);
  }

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
  target.replaceChildren(summary, list);
}

function renderGameList() {
  const visible = validGames();
  $("history-games-count").textContent = visible.length
    ? countLabel(visible.length, "torneo finalizado", "torneos finalizados")
    : "Aún no hay torneos finalizados.";
  $("history-games-list").replaceChildren(...visible.map((game) => {
    const row = node("li");
    const title = node("strong", game.title);
    const description = node("p", [
      gameDate(game), game.class_group && `Grupo ${game.class_group}`,
      countLabel(game.rounds, "ronda", "rondas"),
    ].filter(Boolean).join(" · "), "report-note");
    const stats = node("p", `${formatPrecision(game)} de precisión · ${integer.format(game.correct)} de ${countLabel(game.answered, "respuesta", "respuestas")}`, "report-note");
    const info = node("div");
    info.append(title, description, stats);
    const open = action("Ver análisis", () => openGame(game, open));
    open.setAttribute("aria-label", `Ver análisis de ${game.title} · ${gameDate(game)}`);
    row.append(info, open);
    return row;
  }));
}

async function openGame(game, trigger) {
  const request = { trigger };
  activeReport = request;
  $("history-dashboard").hidden = true;
  $("history-game").hidden = false;
  $("history-game-title").textContent = game.title;
  $("history-game-description").textContent = gameDate(game);
  $("history-game-title").focus();
  const body = $("history-game-body");
  const status = node("p", "Cargando el análisis…", "report-status");
  status.setAttribute("role", "status");
  body.replaceChildren(status);

  try {
    const report = await rpcWithRetry("md_results_game", { p_setup: teacherKey, p_game: game.id });
    if (activeReport !== request) return;
    body.replaceChildren(...renderTournamentReport(report, (question) => [questionPrompt(question)], math));
  } catch (error) {
    if (activeReport !== request) return;
    status.textContent = isConnectionError(error) ? "No se pudo conectar para cargar el análisis." : error.message;
    body.append(action("Reintentar", () => openGame(game, trigger)));
  }
}

const form = $("history-form");
const submit = form.querySelector("button");
submit.disabled = false;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const key = $("history-key").value.trim().toLowerCase();
  const status = $("history-status");
  status.hidden = false;
  if (!keyPattern.test(key)) {
    status.textContent = "Revisa el formato de la clave docente.";
    return;
  }
  submit.disabled = true;
  status.textContent = "Cargando tus torneos…";
  try {
    games = await rpcWithRetry("md_results_history", { p_setup: key });
    teacherKey = key;
    form.reset();
    status.hidden = true;
    $("history-entry").hidden = true;
    $("history-logout").hidden = false;
    $("history-dashboard").hidden = false;
    groups();
    updateTopics();
    renderGameList();
    $("history-progress-title").focus();
  } catch (error) {
    status.textContent = isConnectionError(error) ? "No se pudo conectar para cargar los resultados." : error.message;
  } finally {
    submit.disabled = false;
  }
});

$("history-group").addEventListener("change", () => {
  updateTopics();
  renderGameList();
});
$("history-topic").addEventListener("change", updateSubtopics);
$("history-subtopic").addEventListener("change", renderTrend);
$("history-back").addEventListener("click", () => {
  const trigger = activeReport?.trigger;
  activeReport = undefined;
  $("history-game").hidden = true;
  $("history-game-body").replaceChildren();
  $("history-dashboard").hidden = false;
  trigger?.focus();
});
$("history-logout").addEventListener("click", () => {
  activeReport = undefined;
  teacherKey = null;
  games = [];
  topics = [];
  subtopics = [];
  for (const id of ["history-group", "history-topic", "history-subtopic", "history-trend",
    "history-games-list", "history-games-count", "history-game-title", "history-game-description", "history-game-body"]) {
    $(id).replaceChildren();
  }
  $("history-game").hidden = true;
  $("history-dashboard").hidden = true;
  $("history-logout").hidden = true;
  $("history-entry").hidden = false;
  $("history-key").focus();
});
