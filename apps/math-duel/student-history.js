import { isConnectionError } from "./rpc.js?v=conexion-1";
import { formatTime, renderStudentTopics, subtopicLabel, summarizeOutcomes, topicLabel } from "./report.js?v=alumno-1";
import { action, countLabel, formatPrecision, gameDate, historyProgress, integer, metricCards, node } from "./history-ui.js";

const $ = (id) => document.getElementById(id);
const decimal = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("es-MX", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

function lookupText(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es-MX").trim();
}

function shortResult(stats) {
  return `${countLabel(stats.correct, "acierto", "aciertos")} · ${countLabel(stats.incorrect, "error", "errores")} · ${integer.format(stats.skipped)} sin responder`;
}

function roundTable(rounds) {
  const table = node("table", null, "report-table student-round-table");
  const head = table.createTHead().insertRow();
  for (const title of ["Ronda", "Tema y subtema", "Resultado", "Tiempo"]) {
    const header = node("th", title);
    header.scope = "col";
    head.append(header);
  }
  const body = table.createTBody();
  for (const round of rounds) {
    const row = body.insertRow();
    const number = node("th", integer.format(round.number));
    number.scope = "row";
    const topic = node("td", topicLabel(round.topic), "student-round-topic");
    if (round.subtopic) topic.append(node("small", subtopicLabel(round.subtopic), "report-note"));
    const label = round.correct == null ? "Sin responder" : round.correct ? "Acierto" : "Error";
    const result = node("td");
    result.append(node("span", label, `student-outcome student-outcome-${String(round.correct)}`));
    row.append(number, topic, result,
      node("td", Number.isFinite(round.elapsed) ? `${decimal.format(round.elapsed)} s` : "—"));
  }
  const wrapper = node("div", null, "report-table-scroll");
  wrapper.tabIndex = 0;
  wrapper.setAttribute("role", "region");
  wrapper.setAttribute("aria-label", "Resultados del alumno por ronda");
  wrapper.append(table);
  return wrapper;
}

function gameRows(games, openGame) {
  return games.map((game) => {
    const stats = summarizeOutcomes(game.rounds);
    const points = game.rounds.reduce((sum, round) => sum + round.points, 0);
    const details = node("details", null, "report-round student-game");
    const summary = node("summary");
    summary.append(node("strong", game.title),
      node("span", `${formatPrecision(stats)} de precisión · ${gameDate(game)}`, "report-round-score"));
    details.append(summary);
    details.addEventListener("toggle", () => {
      if (!details.open || details.dataset.loaded) return;
      details.dataset.loaded = "true";
      const button = action("Ver reporte del torneo", () => openGame(game, button));
      details.append(node("p", `${shortResult(stats)} · ${decimal.format(points)} puntos del duelo`, "report-note"),
        roundTable(game.rounds), button);
    });
    return details;
  });
}

export function mountStudentHistory(query, openGame) {
  const group = $("student-group");
  const search = $("student-search");
  const choice = $("student-select");
  const topic = $("student-topic");
  const subtopic = $("student-subtopic");
  const directoryStatus = $("student-directory-status");
  const profileStatus = $("student-profile-status");
  let directory = null;
  let directoryRequest;
  let profileRequest;
  let profile;
  let topicKeys = [];
  let subtopicKeys = [];

  function message(target, text, retry) {
    target.hidden = !text;
    target.replaceChildren();
    if (!text) return;
    target.append(node("p", text, "report-note"));
    if (retry) target.append(action("Reintentar", retry));
  }

  function clearProfile() {
    profileRequest = undefined;
    profile = undefined;
    topicKeys = [];
    subtopicKeys = [];
    for (const id of ["student-profile-title", "student-profile-group", "student-metrics", "student-topic",
      "student-subtopic", "student-trend", "student-topics", "student-games"]) {
      $(id).replaceChildren();
    }
    $("student-profile").hidden = true;
    message(profileStatus);
  }

  function showTrend() {
    if (!profile) return;
    const selectedTopic = topicKeys[topic.selectedIndex - 1];
    const selectedSubtopic = subtopicKeys[subtopic.selectedIndex - 1];
    const entries = [];
    for (const game of profile.games) {
      const relevant = game.rounds.filter((round) => (selectedTopic === undefined || selectedTopic === round.topic) &&
        (selectedSubtopic === undefined || selectedSubtopic === round.subtopic));
      if (!relevant.length) continue;
      const stats = summarizeOutcomes(relevant);
      entries.push({ game, correct: stats.correct, answered: stats.answered,
        opportunities: stats.scheduled, rounds: relevant.length });
    }
    $("student-trend").replaceChildren(...historyProgress(entries, "Aún no hay rondas con este tema y subtema."));
  }

  function selectTopic() {
    const key = topicKeys[topic.selectedIndex - 1];
    subtopicKeys = key === undefined ? [] : [...new Set(profile.games.flatMap(({ rounds }) =>
      rounds.filter((round) => round.topic === key).map((round) => round.subtopic)))];
    subtopicKeys.sort((a, b) => subtopicLabel(a).localeCompare(subtopicLabel(b), "es-MX"));
    subtopic.replaceChildren(new Option("Todos los subtemas"),
      ...subtopicKeys.map((value) => new Option(subtopicLabel(value))));
    subtopic.disabled = !subtopicKeys.some(Boolean);
    showTrend();
  }

  function renderProfile() {
    const rounds = profile.games.flatMap((game) => game.rounds);
    const stats = summarizeOutcomes(rounds);
    $("student-profile-title").textContent = profile.name;
    $("student-profile-group").textContent = profile.class_group ? `Grupo ${profile.class_group}` : "Sin grupo asignado";
    $("student-metrics").replaceChildren(metricCards([
      ["Precisión", formatPrecision(stats), shortResult(stats)],
      ["Participación", stats.participation == null ? "—" : percent.format(stats.participation),
        `${countLabel(stats.answered, "respuesta", "respuestas")} en ${countLabel(stats.scheduled, "ronda", "rondas")}`],
      ["Torneos", integer.format(profile.games.length), "Participaciones en torneos finalizados"],
      ["Tiempo mediano", formatTime(stats), `${countLabel(stats.timed, "respuesta", "respuestas")} con tiempo registrado`],
    ]));
    topicKeys = [...new Set(rounds.map((round) => round.topic))]
      .sort((a, b) => topicLabel(a).localeCompare(topicLabel(b), "es-MX"));
    topic.replaceChildren(new Option("Todos los temas"), ...topicKeys.map((key) => new Option(topicLabel(key))));
    selectTopic();
    $("student-topics").replaceChildren(renderStudentTopics(rounds));
    $("student-games").replaceChildren(...gameRows(profile.games, openGame));
    $("student-profile").hidden = false;
  }

  async function loadProfile() {
    const student = choice.value;
    clearProfile();
    if (!student) return;
    const request = {};
    profileRequest = request;
    message(profileStatus, "Cargando el historial del alumno…");
    try {
      const data = await query("md_results_student", { p_student: student });
      if (profileRequest !== request) return;
      profile = data;
      message(profileStatus);
      renderProfile();
    } catch (error) {
      if (profileRequest !== request) return;
      message(profileStatus, isConnectionError(error) ? "No se pudo conectar para abrir este historial." : error.message, loadProfile);
    }
  }

  function filterStudents() {
    const selected = choice.value;
    const words = lookupText(search.value).split(/\s+/);
    const filtered = directory.filter((student) => (group.value === "all" ||
      (student.class_group ?? "ungrouped") === group.value) && words.every((word) => lookupText(student.name).includes(word)));
    choice.replaceChildren(new Option("Elige un alumno", ""), ...filtered.map((student) => new Option(
      `${student.name} · ${student.class_group ?? "Sin grupo"}`, student.student_key,
    )));
    choice.disabled = !filtered.length;
    if (selected && filtered.some((student) => student.student_key === selected)) choice.value = selected;
    else if (selected) clearProfile();
    message(directoryStatus, filtered.length ? "" : "No hay alumnos registrados para estos filtros.");
  }

  async function activate() {
    if (directory || directoryRequest) return;
    const request = {};
    directoryRequest = request;
    message(directoryStatus, "Cargando alumnos…");
    try {
      const students = await query("md_results_students", {});
      if (directoryRequest !== request) return;
      directory = students.sort((a, b) => a.name.localeCompare(b.name, "es-MX", { sensitivity: "base" }));
      const groups = [...new Set(directory.map((student) => student.class_group).filter(Boolean))].sort();
      group.replaceChildren(new Option("Todos los grupos", "all"), ...groups.map((key) => new Option(key, key)));
      if (directory.some((student) => !student.class_group)) group.append(new Option("Sin grupo asignado", "ungrouped"));
      group.disabled = group.options.length < 2;
      search.disabled = !directory.length;
      filterStudents();
    } catch (error) {
      if (directoryRequest !== request) return;
      message(directoryStatus, isConnectionError(error) ? "No se pudo conectar para cargar los alumnos." : error.message, activate);
    } finally {
      if (directoryRequest === request) directoryRequest = undefined;
    }
  }

  function reset() {
    directory = null;
    directoryRequest = undefined;
    clearProfile();
    message(directoryStatus);
    search.value = "";
    search.disabled = true;
    group.disabled = true;
    group.replaceChildren();
    choice.disabled = true;
    choice.replaceChildren();
  }

  group.addEventListener("change", filterStudents);
  search.addEventListener("input", filterStudents);
  choice.addEventListener("change", loadProfile);
  topic.addEventListener("change", selectTopic);
  subtopic.addEventListener("change", showTrend);
  return { activate, reset };
}
