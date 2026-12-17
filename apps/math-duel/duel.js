import { integerPattern, readBank } from "./bank.js?v=rondas-1";
import { isConnectionError, rpc, rpcWithRetry } from "./rpc.js?v=conexion-1";
import { schoolTopics } from "./topics.js?v=verde-2";
import { renderTournamentReport } from "./report.js?v=verde-2";
import { math, questionPrompt } from "./question.js?v=verde-2";

const $ = (id) => document.getElementById(id);
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const storageKey = "matevi.math-duel.session";
const sharedStorageKey = "matevi.math-duel.room-entry";
// Un nombre por dispositivo y partida: localStorage es común a todas las pestañas del navegador.
const deviceSeatKey = (game) => `matevi.math-duel.device-seat.${game}`;

function deviceSeat(game) {
  try { return JSON.parse(localStorage.getItem(deviceSeatKey(game))); } catch { return null; }
}

function setDeviceSeat(game, value) {
  try {
    if (value) localStorage.setItem(deviceSeatKey(game), JSON.stringify(value));
    else localStorage.removeItem(deviceSeatKey(game));
  } catch { /* navegación privada sin almacenamiento */ }
}
const phases = { lobby: "Sala de espera", ready: "Preparación", running: "Ronda en curso",
  results: "Resultados de la ronda", finished: "Torneo finalizado" };
const score = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const awardScore = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let session;
let state;
let busy = false;
let connected = false;
let poll;
let refreshing;
let clockOffset = 0;
let sharedEntry;
let sharedBusy = false;
let sharedURL;
let creationAttempt;
let reportSession;
const rendered = new Map();
const previousStandings = new Map();

function element(tag, content) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  return node;
}

function notice(message = "") {
  $("notice").textContent = message;
  $("notice").hidden = !message;
}

function button(label, handle, disabled = false, style = "") {
  const node = element("button", label);
  node.type = "button";
  node.className = style;
  node.disabled = disabled;
  node.addEventListener("click", handle);
  return node;
}

function refreshSection(id, data, makeNodes) {
  const key = JSON.stringify(data);
  if (rendered.get(id) === key) return;
  rendered.set(id, key);
  $(id).replaceChildren(...makeNodes());
}

function inviteURL(view, credentials) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("view", view);
  url.hash = new URLSearchParams({ game: session.game, ...credentials }).toString();
  return url.toString();
}

function parseInvite(url) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  const game = fragment.get("game");
  const token = fragment.get("token");
  const code = fragment.get("sala");
  if (!uuidPattern.test(game)) return null;
  if (uuidPattern.test(token)) return { game, token, view: url.searchParams.get("view") };
  if (uuidPattern.test(code)) return { game, code };
  return null;
}

async function copyInvite(url, message = "Copia este enlace") {
  try {
    await navigator.clipboard.writeText(url);
    notice("Enlace copiado.");
  } catch {
    window.prompt(message, url);
  }
}

function setEntryView(view) {
  const student = view === "student";
  const teacher = view === "teacher";
  $("teacher-entry").hidden = student;
  $("player-entry").hidden = teacher;
  $("history-link").hidden = student;
  $("contenido").classList.toggle("focused-entry", student || teacher);
  if (student || teacher) {
    const url = new URL(location.href);
    url.searchParams.set("view", view);
    history.replaceState(null, "", url);
  }
}

function roomRequest(credentials, action, parameters = {}) {
  const call = action === "invite" ? rpcWithRetry : rpc;
  return call("md_room", {
    p_game: credentials.game,
    p_token: credentials.token ?? credentials.code,
    p_action: action,
    ...parameters,
  });
}

async function showRoomInvite() {
  const current = session;
  const control = $("show-room-invite");
  control.disabled = true;
  notice("Preparando el acceso a la sala…");
  try {
    const { code } = await roomRequest(current, "invite");
    if (current !== session || state?.phase !== "lobby") return;
    sharedURL = inviteURL("student", { sala: code });
    $("open-student-view").href = sharedURL;
    $("local-invite-note").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    $("room-invite").hidden = false;

    try {
      const { default: qrCode } = await import("./vendor/qrcode-2.0.4.mjs");
      if (current !== session || state?.phase !== "lobby") return;
      const qr = qrCode(0, "M");
      qr.addData(sharedURL);
      qr.make();
      $("room-qr").src = qr.createDataURL(7);
      $("room-qr").hidden = false;
      control.hidden = true;
      notice();
    } catch {
      if (current === session) notice("El enlace de la sala está listo. Puedes copiarlo o volver a intentar mostrar el QR.");
    }
  } catch (error) {
    if (current === session) notice(isConnectionError(error)
      ? "La conexión tardó demasiado. Vuelve a pulsar «Mostrar QR de la sala»."
      : error.message);
  } finally {
    control.disabled = false;
  }
}

async function releaseSeat(player) {
  const current = session;
  try {
    await roomRequest(current, "release", { p_player: player.id });
    if (current !== session) return;
    notice(`Se liberó el acceso de ${player.name}.`);
    requestAction();
  } catch (error) {
    if (current === session) notice(error.message);
  }
}

async function loadSharedEntry() {
  if (!sharedEntry || sharedBusy) return;
  const current = sharedEntry;
  const reload = $("reload-seat-list");
  sharedBusy = true;
  $("seat-form").hidden = true;
  reload.disabled = true;
  let refreshList = false;
  try {
    if (current.player) {
      const { token } = await roomRequest(current, "claim", {
        p_player: current.player, p_request: current.request,
      });
      setDeviceSeat(current.game, { code: current.code, token });
      if (current === sharedEntry) {
        openRoom({ game: current.game, token, view: "student", roomCode: current.code });
      }
      return;
    }

    const data = await roomRequest(current, "list");
    if (current !== sharedEntry) return;
    $("shared-title").textContent = data.title;
    const placeholder = new Option("Elige tu nombre", "", true, true);
    placeholder.disabled = true;
    $("seat").replaceChildren(placeholder, ...data.players.map(({ id, name }) => new Option(name, id)));
    $("seat-form").hidden = data.players.length === 0;
    $("shared-message").textContent = data.players.length
      ? "Busca tu nombre para entrar a la sala de espera."
      : "Todos los lugares disponibles están ocupados. Consulta con tu docente.";
  } catch (error) {
    if (current !== sharedEntry) return;
    notice(error.message);
    $("shared-message").textContent = "";
    if (["MDR02", "MDR03"].includes(error.code) && !deviceSeat(current.game)?.token) setDeviceSeat(current.game, null);
    if (error.code === "MDR03") {
      delete current.player;
      delete current.request;
      sessionStorage.setItem(sharedStorageKey, JSON.stringify(current));
      refreshList = true;
    } else if (["MDR01", "MDR02"].includes(error.code)) {
      reload.hidden = true;
    }
  } finally {
    if (current === sharedEntry) {
      sharedBusy = false;
      reload.disabled = false;
      reload.textContent = current.player ? "Reintentar entrada" : "Actualizar lista";
      if (refreshList) loadSharedEntry();
      else if (!current.player && deviceSeat(current.game)) openSharedEntry({ game: current.game, code: current.code });
    }
  }
}

function openSharedEntry(credentials) {
  const seat = deviceSeat(credentials.game);
  if (seat?.token) {
    openRoom({ game: credentials.game, token: seat.token, view: "student", roomCode: seat.code });
    return;
  }
  if (seat?.player && seat.code === credentials.code) {
    credentials = { ...credentials, player: seat.player, request: seat.request };
  }
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (saved?.game === credentials.game && saved.roomCode === credentials.code) {
    openRoom(saved);
    return;
  }
  const pending = JSON.parse(sessionStorage.getItem(sharedStorageKey));
  if (pending?.game === credentials.game && pending.code === credentials.code) {
    credentials = pending;
  }
  closeRoom();
  setEntryView("student");
  sharedEntry = credentials;
  sessionStorage.setItem(sharedStorageKey, JSON.stringify(credentials));
  $("entry").hidden = true;
  $("shared-entry").hidden = false;
  $("shared-title").textContent = "Entrar a la sala";
  $("shared-message").textContent = "Conectando…";
  loadSharedEntry();
}

function updateConnection(value) {
  connected = value;
  $("connection").hidden = value;
  $("connection").textContent = value ? "" : "Conexión interrumpida. Intentando reconectar…";
}

async function requestAction(action = "state", value = null) {
  if (!session) return;
  if (action !== "state" && refreshing) {
    const previous = state;
    await refreshing.catch(() => {});
    if (!connected || state?.phase !== previous?.phase || state?.round !== previous?.round) return;
  }
  if (busy) return;
  const current = session;
  const sent = performance.now();
  busy = true;
  clearTimeout(poll);
  if (action !== "state") notice();
  try {
    const response = rpc("md_action", {
      p_game: current.game, p_token: current.token, p_action: action, p_value: value,
    });
    if (action === "state") refreshing = response;
    const data = await response;
    if (current !== session) return;
    clockOffset = Date.parse(data.now) - (sent + performance.now()) / 2;
    state = data;
    updateConnection(true);
    render();
    if (action === "next" && data.admin && data.phase === "finished") $("report-title").focus();
  } catch (error) {
    if (current !== session) return;
    if (["Acceso inválido", "Torneo inexistente"].includes(error.message)) {
      if (deviceSeat(current.game)?.token === current.token) setDeviceSeat(current.game, null);
      closeRoom();
      if (error.message === "Acceso inválido" && current.roomCode) {
        // El docente liberó este acceso: el celular vuelve a la lista de nombres.
        openSharedEntry({ game: current.game, code: current.roomCode });
        notice("Tu acceso se liberó. Elige tu nombre de nuevo.");
        return;
      }
      notice(error.message);
      return;
    }
    if (action !== "state") notice(error.message);
    updateConnection(false);
  } finally {
    if (current === session) {
      refreshing = undefined;
      busy = false;
      updateClock();
      const waitingForQuestion = state?.phase === "running" && !state.question;
      const delay = waitingForQuestion ? Math.max(100, Math.min(2000, Date.parse(state.starts) - serverNow()))
        : action === "state" ? 2000 : 100;
      poll = setTimeout(requestAction, delay);
    }
  }
}

function closeRoom() {
  clearTimeout(poll);
  session = undefined;
  state = undefined;
  busy = false;
  refreshing = undefined;
  connected = false;
  sharedEntry = undefined;
  sharedBusy = false;
  sharedURL = undefined;
  reportSession = undefined;
  $("report-panel").hidden = true;
  $("report-links").hidden = true;
  $("report-body").replaceChildren();
  $("report-description").textContent = "";
  $("shared-entry").hidden = true;
  $("seat-form").hidden = true;
  $("reload-seat-list").hidden = false;
  $("reload-seat-list").disabled = false;
  $("reload-seat-list").textContent = "Actualizar lista";
  $("invite-panel").hidden = true;
  $("room-invite").hidden = true;
  $("show-room-invite").hidden = false;
  $("room-qr").removeAttribute("src");
  $("room-qr").hidden = true;
  $("open-student-view").removeAttribute("href");
  rendered.clear();
  previousStandings.clear();
  for (const id of ["room-title", "phase", "round-message", "clock-num", "versus", "question", "round-results",
    "actions", "attendance", "roster", "ranking"]) $(id).replaceChildren();
  sessionStorage.removeItem(storageKey);
  sessionStorage.removeItem(sharedStorageKey);
  $("room").hidden = true;
  $("entry").hidden = false;
  $("join-form").reset();
  notice();
}

function openRoom(credentials) {
  closeRoom();
  session = credentials;
  setEntryView(credentials.view);
  sessionStorage.setItem(storageKey, JSON.stringify(credentials));
  $("entry").hidden = true;
  $("room").hidden = false;
  $("admin-panel").hidden = true;
  $("ranking-panel").hidden = true;
  $("clock").hidden = true;
  $("room-title").textContent = "Conectando…";
  $("connection").hidden = true;
  requestAction();
}

let soloRound = false;

// Lo que vale acertar: se muestra debajo de la hoja de respuesta del alumno.
function pointsNote() {
  const note = element("p");
  note.className = "points-note";
  const chip = (value, text, gold) => {
    const span = element("span");
    if (gold) span.className = "gold";
    span.append(element("b", value), document.createTextNode(` ${text}`));
    return span;
  };
  note.append(...(soloRound ? [chip("1", "punto si aciertas a tiempo", true)]
    : [chip("1", "primer acierto", true), chip("0.50", "segundo acierto")]));
  return note;
}

function renderQuestion(question, canAnswer, answered) {
  if (!question) return [];
  const prompt = questionPrompt(question);
  if (!canAnswer) return [prompt];
  if (answered) {
    const done = element("p", "Respuesta registrada. Espera el cierre de la ronda.");
    done.className = "answer-done";
    return [prompt, done];
  }

  const form = element("form");
  const submit = element("button", "Enviar respuesta");
  submit.id = "answer-submit";
  submit.className = "btn-accent";
  if (question.type === "integer") {
    const label = element("label", "Tu respuesta entera");
    const input = element("input");
    label.htmlFor = input.id = "answer";
    input.name = "answer";
    input.required = true;
    input.autocomplete = "off";
    input.pattern = integerPattern.source.replace("[+-]", "[+\\-]");
    input.title = "Escribe un entero, con signo menos si es negativo.";
    input.maxLength = 13;
    form.append(label, input);
  } else {
    const options = element("fieldset");
    options.append(element("legend", "Elige una respuesta"));
    for (const option of question.options ?? []) {
      const label = element("label");
      label.className = "option";
      const radio = element("input");
      radio.type = "radio";
      radio.name = "answer";
      radio.value = option;
      radio.required = true;
      const formula = element("span");
      math(formula, option);
      label.append(radio, formula);
      options.append(label);
    }
    form.append(options);
  }
  form.append(submit, pointsNote());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!connected || serverNow() >= Date.parse(state.ends)) return;
    const answer = new FormData(form).get("answer").trim();
    submit.disabled = true;
    await requestAction("answer", answer);
  });
  return [prompt, form];
}

function renderActions(data, me, canStart) {
  const actions = [];
  if (data.admin) {
    if (data.phase === "lobby") {
      const present = data.players.filter((player) => !player.absent).length;
      actions.push(button("Generar duelos", () => requestAction("schedule"), present < 2));
    }
    if (data.phase === "ready") {
      actions.push(button("Iniciar ronda", () => requestAction("start"), !canStart));
    }
    if (data.phase === "results") {
      actions.push(button(data.round === data.rounds ? "Finalizar torneo" : "Siguiente ronda",
        () => requestAction("next")));
    }
    actions.push(button("Copiar mi enlace docente",
      () => copyInvite(inviteURL("teacher", { token: session.token }), "Copia este enlace privado"), false, "secondary"));
  } else if (data.phase === "ready" && me && !me.absent) {
    actions.push(button(me.ready ? "Ya estás listo" : "Estoy listo", () => requestAction("ready"), me.ready));
  }
  return actions;
}

function renderRoster(data) {
  return data.players.map((player) => {
    const row = element("div");
    row.className = "roster-row";
    const name = element("strong", player.name);
    name.className = "roster-name";
    const status = [];
    if (player.absent) status.push("Ausente");
    else if (player.online) status.push("Conectado");
    else status.push("Sin conexión reciente");
    if (!player.absent && data.phase === "ready") status.push(player.ready ? "Listo" : "Por preparar");
    if (!player.absent && data.phase === "running") status.push(player.answered ? "Respondió" : "Pendiente");
    const statusText = element("span", status.join(" · "));
    statusText.className = "roster-status";
    statusText.dataset.state = player.absent ? "absent" : player.online ? "online" : "offline";
    row.append(name, statusText);
    if (data.phase === "lobby") {
      row.append(button(player.absent ? "Marcar presente" : "Marcar ausente",
        () => requestAction("absent", player.id), false, "secondary"));
      if (!player.absent) row.append(button("Liberar acceso", () => releaseSeat(player), false, "secondary"));
    }
    row.append(button("Copiar enlace individual",
      () => copyInvite(inviteURL("student", { token: player.token }), "Copia este enlace privado"), false, "secondary"));
    return row;
  });
}

function renderMatches(matches, players) {
  const list = element("ul");
  for (const match of matches) {
    const a = players.get(match.a);
    const b = players.get(match.b);
    list.append(element("li", b ? `${a.name} vs. ${b.name}` : `${a.name} · reto individual`));
  }
  return list;
}

function renderAward(player, winner, solo, me) {
  const points = Number(player.round_points ?? 0);
  const row = element("div");
  row.className = "award";
  const name = element("strong", player.id === me ? `${player.name} (tú)` : player.name);
  const label = element("span");
  const value = element("strong", points ? `+${awardScore.format(points)}` : "0");
  value.className = "award-points";

  if (winner || (solo && points > 0)) {
    row.classList.add("award-winner");
    label.textContent = solo ? "Reto individual logrado" : "Ganador del duelo";
  } else if (points > 0) {
    row.classList.add("award-credit");
    label.textContent = player.id === me ? "¡Bien hecho! Resolviste a tiempo." : "Bien hecho · Acierto a tiempo";
  } else {
    label.textContent = player.answered ? "Respuesta incorrecta" : "Sin respuesta a tiempo";
  }

  const details = element("div");
  details.className = "award-details";
  details.append(name, label);
  row.append(details, value);
  return row;
}

function renderRoundResults(matches, players, me) {
  const list = element("ul");
  list.className = "duel-results";
  for (const { a, b } of matches) {
    const sides = [players.get(a), players.get(b)].filter(Boolean);
    sides.sort((first, second) => (second.round_points ?? 0) - (first.round_points ?? 0));
    const [first, second] = sides;
    const winner = second && (first.round_points ?? 0) > (second.round_points ?? 0) ? first.id : null;
    const card = element("li");
    card.className = "duel-result";
    if (!second || !winner) {
      const title = element("p", second ? "Sin ganador en este duelo" : "Reto individual");
      title.className = "duel-result-label";
      card.append(title);
    }
    for (const player of sides) card.append(renderAward(player, player.id === winner, !second, me));
    list.append(card);
  }
  return list;
}

function renderStandings(data, players) {
  const progress = data.admin && data.rounds > 0;
  const visible = progress || ["results", "finished"].includes(data.phase);
  $("ranking-panel").hidden = !visible;
  $("room-dashboard").classList.toggle("with-progress", progress);
  if (!visible) return;

  $("ranking-title").textContent = data.phase === "finished" ? "Clasificación final"
    : progress ? "Progreso del torneo" : "Clasificación";
  $("ranking-scale").hidden = !progress;
  $("ranking-scale").textContent = `Máximo ${data.rounds} ${data.rounds === 1 ? "punto" : "puntos"} por participante`;
  $("ranking").classList.toggle("progress-ranking", progress);
  const ordered = players.map((player) => ({
    ...player,
    // Los puntos de la ronda se muestran cuando todos terminan o vence el tiempo.
    points: Number(player.points) - (progress && data.phase === "running" ? Number(player.round_points ?? 0) : 0),
  })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "es"));

  refreshSection("ranking", [progress, data.rounds, ordered.map(({ id, name, points }) => [id, name, points])],
    () => ordered.map(({ id, name, points }) => {
      if (!progress) return element("li", `${name} · ${score.format(points)} pts`);
      const row = element("li");
      const info = element("div");
      info.className = "progress-info";
      const earned = element("strong", `${score.format(points)} / ${data.rounds} pts`);
      earned.className = "progress-points";
      info.append(element("strong", name), earned);

      const meter = element("div");
      meter.className = "progress-meter";
      meter.setAttribute("role", "meter");
      meter.setAttribute("aria-label", `Puntos de ${name}`);
      meter.setAttribute("aria-valuemin", "0");
      meter.setAttribute("aria-valuemax", data.rounds);
      meter.setAttribute("aria-valuenow", points);
      const fill = element("span");
      fill.style.setProperty("--points-from", (previousStandings.get(id) ?? points) / data.rounds);
      fill.style.setProperty("--points-to", points / data.rounds);
      previousStandings.set(id, points);
      meter.append(fill);
      row.append(info, meter);
      return row;
    }));
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toLocaleUpperCase("es-MX");
}

// Tarjeta del duelo del alumno: tú contra tu rival (o reto individual) con los puntos acumulados.
function renderVersus(me, rival) {
  const side = (player, mine) => {
    const box = element("div");
    box.className = `versus-side${mine ? " mine" : ""}`;
    const avatar = element("span", initials(player.name));
    avatar.className = "versus-avatar";
    avatar.setAttribute("aria-hidden", "true");
    box.append(avatar, element("strong", mine ? `${player.name} (tú)` : player.name),
      element("small", `${score.format(player.points)} pts`));
    return box;
  };
  const vs = element("span", rival ? "VS" : "Reto");
  vs.className = "versus-mark";
  if (!rival) {
    const solo = element("div");
    solo.className = "versus-side solo";
    solo.append(element("strong", "Reto individual"), element("small", "Esta ronda juegas sin rival"));
    return [side(me, true), vs, solo];
  }
  return [side(me, true), vs, side(rival, false)];
}

async function loadTournamentReport(current) {
  const body = $("report-body");
  const status = element("p", "Cargando el análisis…");
  status.className = "report-status";
  status.setAttribute("role", "status");
  body.replaceChildren(status);
  try {
    const data = await rpcWithRetry("md_tournament_report", { p_game: current.game, p_token: current.token });
    if (session !== current) return;
    const rounds = data.rounds.length === 1 ? "1 ronda" : `${data.rounds.length} rondas`;
    const players = data.players.length === 1 ? "1 participante" : `${data.players.length} participantes`;
    $("report-description").textContent = `${rounds} · ${players}`;
    body.replaceChildren(...renderTournamentReport(data, renderQuestion, math));
    $("report-links").hidden = !data.rounds.length;
  } catch (error) {
    if (session !== current) return;
    status.textContent = isConnectionError(error) ? "La conexión tardó demasiado al cargar el análisis." : error.message;
    body.append(button("Volver a cargar el análisis", () => loadTournamentReport(current), false, "secondary"));
  }
}

function render() {
  const data = state;
  const players = new Map(data.players.map((player) => [player.id, player]));
  const me = players.get(data.me);
  const match = me && data.matches.find(({ a, b }) => a === me.id || b === me.id);
  const rival = match && players.get(match.a === data.me ? match.b : match.a);
  const results = data.phase === "results";
  const active = data.players.filter((player) => !player.absent);
  const showReport = data.admin && data.phase === "finished";
  $("report-panel").hidden = !showReport;
  if (showReport && reportSession !== session) {
    reportSession = session;
    loadTournamentReport(session);
  }
  const canStart = active.length > 1 && active.every((player) => player.ready && player.online);
  const canAnswer = data.phase === "running" && Boolean(match) && !me?.absent;
  $("room-title").textContent = data.title;
  $("room").classList.toggle("teacher-view", Boolean(data.admin));
  $("room").dataset.phase = data.phase;
  $("invite-panel").hidden = !data.admin || data.phase !== "lobby";
  $("round-title").textContent = data.phase === "results" ? "Resultado de la ronda"
    : data.phase === "lobby" ? "Antes de empezar" : "Ronda";
  $("phase").textContent = data.round
    ? `${phases[data.phase]} · Ronda ${data.round} de ${data.rounds}`
    : phases[data.phase];
  let message = data.admin ? "Comparte el QR de la sala y confirma la asistencia." : "Espera a que el docente confirme la asistencia.";
  if (data.admin && data.phase === "lobby" && active.length >= 2) {
    const max = maximumRounds(active.length);
    const rounds = Math.min(data.planned_rounds ?? max, max);
    message += ` Con los presentes se jugarán ${rounds} ${rounds === 1 ? "ronda" : "rondas"}.`;
  }
  if (data.phase === "ready") {
    message = data.admin ? "Espera a que todos los participantes estén conectados y listos."
      : "Confirma que estás listo para comenzar.";
  }
  if (data.phase === "running") {
    const answered = active.filter((player) => player.answered).length;
    message = !data.question ? "La ronda está por comenzar."
      : data.admin ? `Los alumnos responden en su celular. ${answered} de ${active.length} ${active.length === 1 ? "respuesta" : "respuestas"}.`
      : "Resuelve el ejercicio.";
  }
  if (data.phase === "results") message = "La ronda terminó.";
  if (data.phase === "finished") message = data.admin ? "El torneo terminó." : "Consulta la clasificación final.";
  if (me?.absent) message = "Estás registrado como ausente.";
  else if (match && data.phase !== "finished") {
    message = `${rival ? `Duelo contra ${rival.name}` : "Reto individual"}. ${message}`;
  }
  if (me && !me.absent && ["ready", "results"].includes(data.phase)) {
    message += ` Tus puntos: ${score.format(me.points)}.`;
  }
  $("round-message").textContent = message;
  soloRound = Boolean(match) && !rival;
  const showVersus = Boolean(match) && !me?.absent && ["ready", "running", "results"].includes(data.phase);
  $("versus").hidden = !showVersus;
  refreshSection("versus", showVersus ? [me.id, me.points, rival?.id, rival?.points, data.round] : [],
    () => (showVersus ? renderVersus(me, rival) : []));
  refreshSection("question", [data.phase, data.round, data.question, canAnswer, me?.answered],
    () => renderQuestion(results ? null : data.question, canAnswer, me?.answered));

  const matches = data.admin ? data.matches : match ? [match] : [];
  const shownMatches = ["ready", "results"].includes(data.phase) ||
    (data.admin && data.phase === "running") ? matches : [];
  const displays = shownMatches.map(({ a, b }) => [a, b].map((id) => {
    const player = players.get(id);
    return player && [id, player.name, results ? player.round_points : null, results ? player.answered : null];
  }));
  refreshSection("round-results", [results, results ? data.question : null, data.solution, data.me, data.round, data.rounds, displays], () => {
    const nodes = [];
    if (shownMatches.length) {
      nodes.push(results ? renderRoundResults(shownMatches, players, data.me) : renderMatches(shownMatches, players));
    }
    if (results && match && !me?.absent) {
      const remaining = data.rounds - data.round;
      if (remaining > 0) {
        const encouragement = element("p", remaining === 1
          ? "¡Vamos por más! Aún queda 1 ronda para sumar."
          : `¡Vamos por más! Aún quedan ${remaining} rondas para sumar.`);
        encouragement.className = "round-encouragement";
        nodes.push(encouragement);
      }
    }
    if (results && (data.question || data.solution != null)) {
      const review = element("div");
      review.className = "round-review";
      review.append(...renderQuestion(data.question, false, false));
      if (data.solution != null) {
        const solution = element("p", "Respuesta correcta: ");
        solution.className = "round-solution";
        const formula = element("span");
        math(formula, data.solution);
        solution.append(formula);
        review.append(solution);
      }
      nodes.push(review);
    }
    return nodes;
  });
  refreshSection("actions", [data.admin, data.phase, data.round, data.rounds, active.length, me?.absent, me?.ready, canStart],
    () => renderActions(data, me, canStart));

  $("admin-panel").hidden = !data.admin;
  if (data.admin) {
    const online = active.filter((player) => player.online).length;
    const absent = data.players.length - active.length;
    const plural = (count, singular, many) => `${count} ${count === 1 ? singular : many}`;
    $("attendance").textContent = `${plural(active.length, "presente", "presentes")} · ${plural(online, "conectado", "conectados")} · ${plural(absent, "ausente", "ausentes")}`;
    refreshSection("roster", [data.phase, data.players.map(({ id, name, absent, online, ready, token, answered }) =>
      [id, name, absent, online, ready, token, answered])], () => renderRoster(data));
  }
  renderStandings(data, active);
  updateClock();
}

function serverNow() {
  return performance.now() + clockOffset;
}

function updateClock() {
  if (state?.phase !== "running") {
    $("clock").hidden = true;
    return;
  }
  const now = serverNow();
  const untilStart = Date.parse(state.starts) - now;
  const remaining = Math.max(0, Math.ceil((Date.parse(state.ends) - now) / 1000));
  const text = untilStart > 0 ? String(Math.ceil(untilStart / 1000)) : `${remaining} s`;
  if ($("clock-num").textContent !== text) $("clock-num").textContent = text;
  const total = Math.max(1, Date.parse(state.ends) - Date.parse(state.starts));
  const left = untilStart > 0 ? 1 : Math.max(0, Math.min(1, (Date.parse(state.ends) - now) / total));
  $("clock-fill").style.transform = `scaleX(${left})`;
  $("clock").classList.toggle("hurry", untilStart <= 0 && remaining <= 10);
  $("clock").hidden = false;
  const submit = $("answer-submit");
  if (submit) submit.disabled = !connected || remaining === 0;
}

$("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const url = new URL(new FormData(event.currentTarget).get("invite"));
  const credentials = parseInvite(url);
  if (!credentials) {
    notice("El enlace no contiene las credenciales del torneo.");
    return;
  }
  if (credentials.code) openSharedEntry(credentials);
  else openRoom(credentials);
});

$("show-room-invite").addEventListener("click", showRoomInvite);
$("copy-room-invite").addEventListener("click", () => {
  if (sharedURL) copyInvite(sharedURL);
});
$("reload-seat-list").addEventListener("click", () => {
  notice();
  loadSharedEntry();
});
$("leave-entry").addEventListener("click", closeRoom);
$("seat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!sharedEntry || sharedBusy) return;
  notice();
  if (deviceSeat(sharedEntry.game)) {
    // Otra pestaña de este dispositivo ya eligió un nombre.
    openSharedEntry({ game: sharedEntry.game, code: sharedEntry.code });
    return;
  }
  sharedEntry.player = $("seat").value;
  sharedEntry.request = crypto.randomUUID();
  setDeviceSeat(sharedEntry.game, { code: sharedEntry.code, player: sharedEntry.player, request: sharedEntry.request });
  sessionStorage.setItem(sharedStorageKey, JSON.stringify(sharedEntry));
  loadSharedEntry();
});

window.addEventListener("storage", (event) => {
  // Seguro aunque haya una carga en curso: openSharedEntry reemplaza sharedEntry y esa carga se descarta.
  if (sharedEntry && event.key === deviceSeatKey(sharedEntry.game) && event.newValue) {
    openSharedEntry({ game: sharedEntry.game, code: sharedEntry.code });
  }
});

function topicCheckbox(text, detail) {
  const label = element("label");
  label.className = "topic-check";
  const input = element("input");
  input.type = "checkbox";
  const copy = element("span", text);
  if (detail) copy.append(element("small", detail));
  label.append(input, copy);
  return { label, input };
}

const topicGroups = schoolTopics.map(({ grade, topics }) => {
  const group = element("details");
  group.className = "topic-group";
  const summary = element("summary");
  const count = element("span");
  count.className = "topic-group-count";
  summary.append(element("span", grade), count);
  const groupChoice = topicCheckbox(`Seleccionar todos los temas de ${grade}`);
  groupChoice.label.classList.add("topic-grade-check");
  const list = element("div");
  list.className = "topic-options";
  const inputs = topics.map(([key, title, description]) => {
    const topic = topicCheckbox(title, description);
    topic.input.name = "topics";
    topic.input.value = key;
    list.append(topic.label);
    return topic.input;
  });
  group.append(summary, groupChoice.label, list);
  $("topic-groups").append(group);
  return { inputs, count, toggle: groupChoice.input };
});
const topicInputs = topicGroups.flatMap(({ inputs }) => inputs);
let automaticRounds = true;
let loadingRoster = false;
let loadedGroup = "";

function participantNames(value) {
  return value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
}

function maximumRounds(count) {
  return count - (count % 2 === 0 ? 1 : 0);
}

function syncRounds() {
  const count = participantNames($("players").value).length;
  const rounds = $("rounds");
  rounds.disabled = count < 2 || count > 60;
  $("reset-rounds").disabled = rounds.disabled || automaticRounds;
  if (rounds.disabled) {
    rounds.value = "";
    automaticRounds = true;
    $("rounds-help").textContent = "Escribe entre 2 y 60 participantes para calcular el máximo.";
  } else {
    const max = maximumRounds(count);
    rounds.max = max;
    if (automaticRounds) rounds.value = max;
    $("rounds-help").textContent = `Con esta lista puedes jugar hasta ${max} ${max === 1 ? "ronda" : "rondas"}.`;
  }
  syncTopicSelection();
}

function rosterStatus(message = "") {
  $("roster-status").textContent = message;
  $("roster-status").hidden = !message;
}

function syncRosterButton() {
  $("load-roster").disabled = !$("class-group").value || loadingRoster;
}

$("class-group").addEventListener("change", () => {
  rosterStatus();
  syncRosterButton();
});
$("load-roster").addEventListener("click", async () => {
  const group = $("class-group").value;
  const setup = $("setup").value.trim();
  if (!uuidPattern.test(setup)) {
    rosterStatus("Escribe la clave docente para cargar la lista.");
    $("setup").focus();
    return;
  }

  const previous = $("players").value;
  loadingRoster = true;
  syncRosterButton();
  rosterStatus(`Cargando grupo ${group}…`);
  try {
    const names = await rpcWithRetry("md_class_roster", { p_setup: setup.toLowerCase(), p_group: group });
    if ($("class-group").value !== group) return;
    if ($("setup").value.trim() !== setup) {
      rosterStatus("Cambió la clave docente. Vuelve a cargar la lista.");
      return;
    }
    if ($("players").value !== previous) {
      rosterStatus("Editaste la lista mientras se cargaba. Pulsa «Cargar lista» para sustituirla.");
      return;
    }
    $("players").value = names.join("\n");
    loadedGroup = group;
    automaticRounds = true;
    syncRounds();
    rosterStatus(`Grupo ${group} cargado. ${names.length} participantes. Puedes editar la lista.`);
  } catch (error) {
    if ($("class-group").value === group) rosterStatus(isConnectionError(error)
      ? "La conexión tardó demasiado. Vuelve a pulsar «Cargar lista»." : error.message);
  } finally {
    loadingRoster = false;
    syncRosterButton();
  }
});

function syncTopicSelection() {
  let selected = 0;
  for (const { inputs, count, toggle } of topicGroups) {
    const checked = inputs.filter((input) => input.checked).length;
    toggle.checked = checked === inputs.length;
    toggle.indeterminate = checked > 0 && checked < inputs.length;
    count.textContent = `${checked}/${inputs.length}`;
    selected += checked;
  }
  $("all-topics").checked = selected === topicInputs.length;
  $("all-topics").indeterminate = selected > 0 && selected < topicInputs.length;
  $("topic-count").textContent = selected === 1 ? "1 tema elegido" : `${selected} temas elegidos`;

  const input = $("rounds");
  const rounds = input.valueAsNumber;
  $("topic-limit").hidden = input.disabled || !input.validity.valid || !rounds || selected <= rounds;
  if (!$("topic-limit").hidden) {
    const planned = rounds === 1 ? "1 ronda prevista" : `${rounds} rondas previstas`;
    $("topic-limit").textContent = `Hay ${planned}. Se sortearán los temas que quepan.`;
  }
}

function setTopics(inputs, checked) {
  for (const input of inputs) input.checked = checked;
}

$("all-topics").addEventListener("change", (event) => {
  setTopics(topicInputs, event.target.checked);
  syncTopicSelection();
});
$("topic-groups").addEventListener("change", (event) => {
  const group = topicGroups.find(({ toggle }) => toggle === event.target);
  if (group) setTopics(group.inputs, group.toggle.checked);
  syncTopicSelection();
});
$("players").addEventListener("input", syncRounds);
$("rounds").addEventListener("input", () => {
  automaticRounds = false;
  $("reset-rounds").disabled = false;
  syncTopicSelection();
});
$("rounds").addEventListener("blur", () => {
  if (!$("rounds").value && !$("rounds").validity.badInput) {
    automaticRounds = true;
    syncRounds();
  }
});
$("reset-rounds").addEventListener("click", () => {
  automaticRounds = true;
  syncRounds();
  $("rounds").focus();
});

function syncBankSource() {
  const custom = $("bank-source").value === "custom";
  $("custom-bank").hidden = !custom;
  $("topic-bank").hidden = custom;
  $("bank").disabled = !custom;
  $("bank").required = custom;
}

$("bank-source").addEventListener("change", syncBankSource);
syncBankSource();
syncRounds();
syncRosterButton();

$("create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = $("create-tournament");
  if (submit.disabled) return;
  const fields = new FormData(form);
  submit.disabled = true;
  $("create-label").textContent = "Creando torneo…";
  notice("Creando el torneo. La primera conexión puede tardar unos segundos.");
  try {
    const title = fields.get("title").trim();
    const names = participantNames(fields.get("players"));
    const setup = fields.get("setup").trim();
    if (!title || names.length < 2 || names.length > 60 || new Set(names).size !== names.length) {
      throw new Error("Escribe el nombre del torneo y entre 2 y 60 nombres distintos.");
    }
    if (!uuidPattern.test(setup)) throw new Error("Revisa el formato de la clave docente.");
    const rounds = fields.get("rounds") ? Number(fields.get("rounds")) : maximumRounds(names.length);
    if (!Number.isInteger(rounds) || rounds < 1 || rounds > maximumRounds(names.length)) {
      throw new Error(`Elige entre 1 y ${maximumRounds(names.length)} rondas.`);
    }
    const source = fields.get("bankSource");
    const parameters = {
      p_setup: setup.toLowerCase(), p_title: title, p_names: names,
      p_source: source, p_rounds: automaticRounds ? null : rounds, p_group: loadedGroup || null,
    };
    if (source === "topics") {
      parameters.p_bank = fields.getAll("topics");
      if (!parameters.p_bank.length) {
        $("all-topics").focus();
        throw new Error("Selecciona al menos un tema.");
      }
    }
    if (source === "custom") parameters.p_bank = readBank(await fields.get("bank").text(), rounds);
    const signature = JSON.stringify(parameters);
    if (creationAttempt?.signature !== signature) {
      creationAttempt = { signature, request: crypto.randomUUID() };
    }
    const game = await rpcWithRetry("md_create_tournament", { ...parameters, p_request: creationAttempt.request });
    creationAttempt = undefined;
    form.reset();
    loadedGroup = "";
    automaticRounds = true;
    rosterStatus();
    syncBankSource();
    syncRounds();
    syncRosterButton();
    openRoom({ game: game.id, token: game.admin, view: "teacher" });
  } catch (error) {
    if (isConnectionError(error)) {
      notice("La conexión tardó demasiado. Vuelve a pulsar «Crear torneo» con los mismos datos para recuperar el intento.");
    } else {
      notice(error instanceof SyntaxError ? "El banco de ejercicios no es JSON válido." : error.message);
    }
  } finally {
    submit.disabled = false;
    $("create-label").textContent = "Crear torneo";
  }
});

$("leave").addEventListener("click", closeRoom);
$("join-form").querySelector("button").disabled = false;
$("create-tournament").disabled = false;
setInterval(updateClock, 150);
const incoming = location.hash ? parseInvite(new URL(location.href)) : null;
if (location.hash) history.replaceState(null, "", location.pathname + location.search);
setEntryView(new URLSearchParams(location.search).get("view"));
if (incoming?.code) {
  openSharedEntry(incoming);
} else if (incoming) {
  openRoom(incoming);
} else {
  const saved = sessionStorage.getItem(storageKey);
  if (saved) openRoom(JSON.parse(saved));
  else {
    const savedEntry = sessionStorage.getItem(sharedStorageKey);
    if (savedEntry) openSharedEntry(JSON.parse(savedEntry));
  }
}

// Ejemplos de la portada escritos en LaTeX.
for (const node of document.querySelectorAll("[data-tex]")) math(node, node.dataset.tex, false);
