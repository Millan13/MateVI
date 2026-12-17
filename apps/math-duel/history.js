import { isConnectionError, rpcWithRetry } from "./rpc.js?v=conexion-1";
import { renderTournamentReport, subtopicLabel, topicLabel } from "./report.js?v=verde-2";
import { math, questionPrompt } from "./question.js?v=verde-2";
import { action, countLabel, formatPrecision, gameDate, historyProgress, integer, node } from "./history-ui.js";
import { mountStudentHistory } from "./student-history.js?v=verde-2";

const $ = (id) => document.getElementById(id);
const keyPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

let teacherKey = null;
let games = [];
let topics = [];
let subtopics = [];
let activeReport;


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
  $("history-trend").replaceChildren(...historyProgress(entries, "Aún no hay resultados para este grupo."));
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

const studentHistory = mountStudentHistory((name, fields) =>
  rpcWithRetry(name, { p_setup: teacherKey, ...fields }), openGame);

function switchMode(student) {
  $("history-by-tournament").setAttribute("aria-pressed", String(!student));
  $("history-by-student").setAttribute("aria-pressed", String(student));
  $("history-tournaments").hidden = student;
  $("history-students").hidden = !student;
  if (student) studentHistory.activate();
}

$("history-by-tournament").addEventListener("click", () => switchMode(false));
$("history-by-student").addEventListener("click", () => switchMode(true));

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
  studentHistory.reset();
  switchMode(false);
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
