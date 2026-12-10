import { integerPattern, readBank } from "./bank.js";
import { rpc } from "./rpc.js?v=20261209-qr";

const $ = (id) => document.getElementById(id);
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const storageKey = "matevi.math-duel.session";
const sharedStorageKey = "matevi.math-duel.room-entry";
const phases = { lobby: "Sala de espera", ready: "Preparación", running: "Ronda en curso",
  results: "Resultados de la ronda", finished: "Torneo finalizado" };
const creationRpc = {
  algebra: "md_create_algebra_calculus",
  curriculum: "md_create_curriculum",
  practice: "md_create_demo",
  custom: "md_create_secure",
};
const score = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
const rendered = new Map();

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
  $("contenido").classList.toggle("focused-entry", student || teacher);
  if (student || teacher) {
    const url = new URL(location.href);
    url.searchParams.set("view", view);
    history.replaceState(null, "", url);
  }
}

function roomRequest(credentials, action, parameters = {}) {
  return rpc("md_room", {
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
  notice();
  try {
    const [{ code }, { default: qrCode }] = await Promise.all([
      roomRequest(current, "invite"),
      import("./vendor/qrcode-2.0.4.mjs"),
    ]);
    if (current !== session || state?.phase !== "lobby") return;
    sharedURL = inviteURL("student", { sala: code });
    const qr = qrCode(0, "M");
    qr.addData(sharedURL);
    qr.make();
    $("room-qr").src = qr.createDataURL(7);
    $("open-student-view").href = sharedURL;
    $("local-invite-note").hidden = !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    $("room-invite").hidden = false;
    control.hidden = true;
  } catch (error) {
    if (current === session) notice(error.message);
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
    }
  }
}

function openSharedEntry(credentials) {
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
  } catch (error) {
    if (current !== session) return;
    if (["Acceso inválido", "Torneo inexistente"].includes(error.message)) {
      closeRoom();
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
  $("shared-entry").hidden = true;
  $("seat-form").hidden = true;
  $("reload-seat-list").hidden = false;
  $("reload-seat-list").disabled = false;
  $("reload-seat-list").textContent = "Actualizar lista";
  $("invite-panel").hidden = true;
  $("room-invite").hidden = true;
  $("show-room-invite").hidden = false;
  $("room-qr").removeAttribute("src");
  $("open-student-view").removeAttribute("href");
  rendered.clear();
  for (const id of ["room-title", "phase", "round-message", "clock", "question", "round-results",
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

function math(node, tex, displayMode = false) {
  if (!window.katex) {
    node.textContent = tex;
    return;
  }
  window.katex.render(tex, node, { displayMode, throwOnError: false, trust: false });
}

function renderQuestion(question, canAnswer, answered) {
  if (!question) return [];
  const prompt = element("div");
  prompt.className = "prompt";
  math(prompt, question.prompt, true);
  if (!canAnswer) return [prompt];
  if (answered) return [prompt, element("p", "Respuesta registrada. Espera el cierre de la ronda.")];

  const form = element("form");
  const submit = element("button", "Enviar respuesta");
  submit.id = "answer-submit";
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
  form.append(submit);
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
    row.append(name, element("span", status.join(" · ")));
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

function renderMatches(matches, players, results) {
  const list = element("ul");
  for (const match of matches) {
    const a = players.get(match.a);
    const b = players.get(match.b);
    const label = results
      ? (player) => `${player.name} · ${score.format(player.round_points ?? 0)} pts`
      : (player) => player.name;
    const playersText = b ? `${label(a)} vs. ${label(b)}` : `${label(a)} · reto individual`;
    let outcome = "";
    if (results && b) {
      const pointsA = a.round_points ?? 0;
      const pointsB = b.round_points ?? 0;
      outcome = pointsA === pointsB ? " · Sin ganador" : ` · Ganó ${pointsA > pointsB ? a.name : b.name}`;
    }
    list.append(element("li", playersText + outcome));
  }
  return list;
}

function render() {
  const data = state;
  const players = new Map(data.players.map((player) => [player.id, player]));
  const me = players.get(data.me);
  const match = data.matches.find(({ a, b }) => a === data.me || b === data.me);
  const rival = match && players.get(match.a === data.me ? match.b : match.a);
  const active = data.players.filter((player) => !player.absent);
  const canStart = active.length > 1 && active.every((player) => player.ready && player.online);
  const canAnswer = data.phase === "running" && Boolean(match) && !me?.absent;
  $("room-title").textContent = data.title;
  $("invite-panel").hidden = !data.admin || data.phase !== "lobby";
  $("round-title").textContent = data.phase === "lobby" ? "Antes de empezar" : "Ronda";
  $("phase").textContent = data.round
    ? `${phases[data.phase]} · Ronda ${data.round} de ${data.rounds}`
    : phases[data.phase];
  let message = data.admin ? "Comparte el QR de la sala y confirma la asistencia." : "Espera a que el docente confirme la asistencia.";
  if (data.phase === "ready") {
    message = data.admin ? "Espera a que todos los participantes estén conectados y listos."
      : "Confirma que estás listo para comenzar.";
  }
  if (data.phase === "running") message = data.question ? "Resuelve el ejercicio." : "La ronda está por comenzar.";
  if (data.phase === "results") message = "La ronda terminó.";
  if (data.phase === "finished") message = "Consulta la clasificación final.";
  if (me?.absent) message = "Estás registrado como ausente.";
  else if (match && data.phase !== "finished") {
    message = `${rival ? `Duelo contra ${rival.name}` : "Reto individual"}. ${message}`;
  }
  if (me && !me.absent) message += ` Tus puntos: ${score.format(me.points)}.`;
  $("round-message").textContent = message;
  refreshSection("question", [data.phase, data.round, data.question, canAnswer, me?.answered],
    () => renderQuestion(data.question, canAnswer, me?.answered));

  const results = data.phase === "results";
  const matches = data.admin ? data.matches : match ? [match] : [];
  const shownMatches = ["ready", "results"].includes(data.phase) ||
    (data.admin && data.phase === "running") ? matches : [];
  refreshSection("round-results", [results, data.solution, shownMatches.map(({ a, b }) =>
    [players.get(a)?.name, players.get(b)?.name, players.get(a)?.round_points, players.get(b)?.round_points])], () => {
    const nodes = [];
    if (results && data.solution != null) {
      const solution = element("p", "Respuesta correcta: ");
      const formula = element("span");
      math(formula, data.solution);
      solution.append(formula);
      nodes.push(solution);
    }
    if (shownMatches.length) nodes.push(renderMatches(shownMatches, players, results));
    return nodes;
  });
  refreshSection("actions", [data.admin, data.phase, data.round, data.rounds, active.length, me?.absent, me?.ready, canStart],
    () => renderActions(data, me, canStart));

  $("admin-panel").hidden = !data.admin;
  if (data.admin) {
    $("attendance").textContent = `${active.length} presentes · ${active.filter((player) => player.online).length} conectados · ${data.players.length - active.length} ausentes`;
    refreshSection("roster", [data.phase, data.players.map(({ id, name, absent, online, ready, token, answered }) =>
      [id, name, absent, online, ready, token, answered])], () => renderRoster(data));
  }
  const ranking = data.phase === "results" || data.phase === "finished";
  $("ranking-panel").hidden = !ranking;
  if (ranking) {
    const ordered = active.toSorted((a, b) => b.points - a.points || a.name.localeCompare(b.name, "es"));
    refreshSection("ranking", ordered.map(({ name, points }) => [name, points]),
      () => ordered.map(({ name, points }) => element("li", `${name} · ${score.format(points)} pts`)));
  }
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
  if ($("clock").textContent !== text) $("clock").textContent = text;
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
  sharedEntry.player = $("seat").value;
  sharedEntry.request = crypto.randomUUID();
  sessionStorage.setItem(sharedStorageKey, JSON.stringify(sharedEntry));
  loadSharedEntry();
});

function syncBankSource() {
  const custom = $("bank-source").value === "custom";
  $("custom-bank").hidden = !custom;
  $("bank").disabled = !custom;
  $("bank").required = custom;
}

$("bank-source").addEventListener("change", syncBankSource);
syncBankSource();

$("create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const submit = form.querySelector("button");
  submit.disabled = true;
  notice();
  try {
    const title = fields.get("title").trim();
    const names = fields.get("players").split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
    const setup = fields.get("setup").trim();
    if (!title || names.length < 2 || names.length > 60 || new Set(names).size !== names.length) {
      throw new Error("Escribe el nombre del torneo y entre 2 y 60 nombres distintos.");
    }
    if (!uuidPattern.test(setup)) throw new Error("Revisa el formato de la clave docente.");
    const source = fields.get("bankSource");
    const parameters = { p_setup: setup, p_title: title, p_names: names };
    if (source === "custom") parameters.p_bank = readBank(await fields.get("bank").text(), names.length);
    const game = await rpc(creationRpc[source], parameters);
    form.reset();
    syncBankSource();
    openRoom({ game: game.id, token: game.admin, view: "teacher" });
  } catch (error) {
    notice(error instanceof SyntaxError ? "El banco de ejercicios no es JSON válido." : error.message);
  } finally {
    submit.disabled = false;
  }
});

$("leave").addEventListener("click", closeRoom);
$("join-form").querySelector("button").disabled = false;
$("create-form").querySelector("button").disabled = false;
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
