import { rpc, isConnectionError } from "../math-duel/rpc.js";
import {
  STAGES, PHASES, ROLE_HELP, teamColor, rolesFor, formatPoints, formatPercent, formatClock, minutesSince,
  parseHash, buildLink, normalizeAnswer, normalizeCode, toggleSign, splitMath, summarizeConfig, toCSV,
  describeEvent, isUUID, normalizeMembers, MAX_MEMBERS, CIPHERS, parseCipher, cipherCode, POLYBIUS_ROWS, KEYPAD_KEYS, posterDensity,
} from "./logic.js?v=verde-2";

const $ = (id) => document.getElementById(id);
const POLL_MS = 2000;
const STUCK_MINUTES = 8;
const KEYS = { team: "mq:team", admin: "mq:admin", projector: "mq:projector", claim: "mq:claim" };

const store = {
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* modo privado */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* modo privado */ }
  },
};

let mode = null;
let creds = null;
let state = null;
let clockOffset = 0;
let pollTimer = null;
let failures = 0;
let busy = false;
let stageKey = "";
let editingMembers = false;
let lastFragments = -1;
let feedbackTimer = null;
let wakeLock = null;
let previousVault = "";
let loadedConfig = null;
let createRequest = null;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const serverNow = () => Date.now() + clockOffset;

// Construcción de DOM ----------------------------------------------------------

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "style") node.style.cssText = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, "");
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = path;
  return svg;
}
const ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  pin: '<path d="M12 21s-6-5.3-6-11a6 6 0 1 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.2a3.2 3.2 0 0 1 0 6M17.5 14a5.5 5.5 0 0 1 3 5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  alert: '<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>',
};
const RAIL = ["Descifrar", "Lugar", "Código", "Reto"];

// Lista editable de integrantes: se usa al entrar y en la espera del inicio.
function membersForm({ initial = [], submitLabel, onSubmit, autofocus = false }) {
  const list = h("ol", { class: "member-list" });
  const status = h("p", { class: "form-status", role: "status" });
  const add = h("button", { type: "button", class: "member-add" }, icon(ICONS.plus), "Agregar integrante");
  const addRow = (value = "") => {
    if (list.children.length >= MAX_MEMBERS) return null;
    const n = list.children.length + 1;
    const input = h("input", {
      type: "text", class: "member-input", maxlength: 40, autocomplete: "off", spellcheck: "false",
      autocapitalize: "words", enterkeyhint: "next", placeholder: `Integrante ${n}`, "aria-label": `Nombre del integrante ${n}`,
    });
    input.value = value;
    list.append(h("li", {}, h("span", { class: "member-n", "aria-hidden": "true" }, n), input));
    add.hidden = list.children.length >= MAX_MEMBERS;
    return input;
  };
  const rows = Math.min(MAX_MEMBERS, Math.max(initial.length + (initial.length ? 0 : 0), 4));
  for (let i = 0; i < rows; i += 1) addRow(initial[i] ?? "");
  add.addEventListener("click", () => addRow()?.focus());
  const submit = h("button", { class: "btn-big btn-accent" }, submitLabel, icon(ICONS.arrow));
  const form = h("form", { class: "members-form", novalidate: true }, list, add, submit, status);
  if (autofocus) list.querySelector("input")?.setAttribute("data-autofocus", "");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const names = normalizeMembers([...list.querySelectorAll("input")].map((input) => input.value));
    if (!names.length) {
      status.textContent = "Escriban al menos un nombre.";
      list.querySelector("input")?.focus();
      return;
    }
    submit.disabled = true;
    status.textContent = "";
    try {
      await onSubmit(names);
    } catch (error) {
      status.textContent = errorText(error);
      submit.disabled = false;
    }
  });
  return form;
}

function mathSpan(tex) {
  const span = h("span", { class: "math" });
  if (window.katex) {
    window.katex.render(String(tex).replace(/\\lim(?!its)\s*_/g, "\\lim\\limits_"), span, { throwOnError: false, trust: false, displayMode: false });
  } else {
    span.textContent = tex;
  }
  return span;
}

// Cada línea del texto se vuelve un párrafo; los fragmentos $…$ se dibujan con KaTeX.
function rich(text, tag = "p", className = "") {
  return String(text ?? "").split("\n").filter((line) => line.trim()).map((line) =>
    h(tag, { class: className || null }, splitMath(line).map((part) => (part.math ? mathSpan(part.text) : part.text))));
}

function show(view) {
  for (const section of document.querySelectorAll(".view")) section.hidden = section.id !== `view-${view}`;
  document.body.dataset.view = view;
}

function setConnection(message) {
  $("connection").textContent = message ?? "";
  $("connection").hidden = !message;
}

// Diálogo de confirmación accesible
function confirmDialog(title, text, okLabel = "Confirmar", tone = "") {
  const dialog = $("confirm-dialog");
  $("confirm-title").textContent = title;
  $("confirm-text").textContent = text;
  $("confirm-ok").textContent = okLabel;
  $("confirm-ok").className = tone;
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), { once: true });
    dialog.returnValue = "cancel";
    dialog.showModal();
  });
}

// Comunicación con el servidor --------------------------------------------------

function apply(data) {
  if (!data || !data.phase) return;
  clockOffset = Date.parse(data.now) - Date.now();
  state = data;
  if (mode === "team") renderTeam();
  else if (mode === "admin") renderTeacher();
  else if (mode === "projector") renderProjector();
}

function schedule(delay = POLL_MS) {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, document.hidden ? Math.max(delay, 8000) : delay);
}

async function poll() {
  if (!creds) return;
  if (busy) return schedule(600);
  try {
    const data = await rpc("mq_action", { p_session: creds.session, p_token: creds.token, p_action: "state" });
    failures = 0;
    setConnection(null);
    apply(data);
  } catch (error) {
    if (handleAccessError(error)) return;
    failures += 1;
    if (failures >= 2) setConnection("Sin conexión con el servidor. Reintentando… Sus respuestas enviadas están guardadas.");
  }
  schedule(failures ? Math.min(POLL_MS * 2 ** failures, 15000) : POLL_MS);
}

function handleAccessError(error) {
  if (error.code === "MQ002" || error.code === "MQ001") {
    const key = mode === "team" ? KEYS.team : mode === "admin" ? KEYS.admin : KEYS.projector;
    store.remove(key);
    stop();
    showEntry(error.message);
    return true;
  }
  return false;
}

// Las acciones con identificador de solicitud se pueden reenviar sin duplicar intentos.
async function act(action, value = null, { request = false, retry = false } = {}) {
  const params = { p_session: creds.session, p_token: creds.token, p_action: action, p_value: value };
  if (request) params.p_request = uuid();
  busy = true;
  try {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const data = await rpc("mq_action", params, 12000);
        failures = 0;
        setConnection(null);
        if (data.phase) apply(data);
        return data;
      } catch (error) {
        if (isConnectionError(error) && (request || retry) && attempt < 3) {
          setConnection("Conexión lenta. Reenviando…");
          await sleep(1200 * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  } finally {
    busy = false;
  }
}

function errorText(error) {
  if (isConnectionError(error)) return "No hay conexión. Revisen la señal e inténtenlo de nuevo; no se perdió nada.";
  return error.message || "Ocurrió un error. Inténtenlo de nuevo.";
}

function start(nextMode, nextCreds) {
  mode = nextMode;
  creds = nextCreds;
  state = null;
  stageKey = "";
  lastFragments = -1;
  previousVault = "";
  projKey = "";
  teacherKeys.clear();
  teamCards.clear();
  $("monitor-teams").replaceChildren();
  show(nextMode === "admin" ? "teacher" : nextMode);
  const view = { team: "equipo", admin: "docente", projector: "proyector" }[nextMode];
  history.replaceState(null, "", `${location.pathname}?view=${view}`);
  if (nextMode === "team") requestWakeLock();
  poll();
}

function stop() {
  clearTimeout(pollTimer);
  mode = null;
  creds = null;
  state = null;
}

// Pantalla siempre encendida mientras el equipo juega (si el navegador lo permite).
async function requestWakeLock() {
  try {
    if ("wakeLock" in navigator && !wakeLock && document.visibilityState === "visible") {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    }
  } catch { /* opcional */ }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && creds) {
    if (mode === "team") requestWakeLock();
    poll();
  }
});

// Entrada -----------------------------------------------------------------------

function showEntry(message = "") {
  show("entry");
  history.replaceState(null, "", location.pathname);
  document.title = "Math Quest | MateVI";
  const resume = $("resume");
  resume.replaceChildren();
  const team = store.get(KEYS.team);
  const admin = store.get(KEYS.admin);
  const projector = store.get(KEYS.projector);
  if (message) resume.append(h("p", { class: "notice-inline", role: "alert" }, message));
  if (team?.session) {
    resume.append(h("button", { class: "resume-card", type: "button", onclick: () => start("team", team) },
      h("span", { class: "team-symbol small", style: `--team:${teamColor(team.color)}` }, team.symbol ?? "◆"),
      h("span", {}, h("strong", {}, `Continuar como ${team.name ?? "mi equipo"}`), h("small", {}, "Regresar al rally en curso")),
      icon(ICONS.arrow)));
  }
  if (admin?.session) {
    resume.append(h("button", { class: "resume-card", type: "button", onclick: () => start("admin", admin) },
      h("span", { class: "resume-mark" }, icon(ICONS.key)),
      h("span", {}, h("strong", {}, "Abrir monitor docente"), h("small", {}, admin.title ?? "Último rally")),
      icon(ICONS.arrow)));
  }
  if (projector?.session) {
    resume.append(h("a", { class: "resume-card", href: "?view=proyector" },
      h("span", { class: "resume-mark" }, "▣"),
      h("span", {}, h("strong", {}, "Abrir vista del proyector"), h("small", {}, "Solo lectura")),
      icon(ICONS.arrow)));
  }
  resume.hidden = !resume.childElementCount;
}

$("join-link-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const url = new URL($("join-link").value.trim());
    const incoming = parseHash(url.hash);
    if (incoming?.role !== "room") throw new Error();
    startJoin(incoming);
  } catch {
    $("join-link").setCustomValidity("Ese enlace no es de una sala de Math Quest.");
    $("join-link").reportValidity();
  }
});
$("join-link").addEventListener("input", () => $("join-link").setCustomValidity(""));

async function readConfig() {
  const file = $("config-file").files?.[0];
  const text = file ? await file.text() : $("config-text").value.trim();
  if (!text) return null;
  return JSON.parse(text);
}

async function refreshConfigSummary() {
  const summary = $("config-summary");
  try {
    loadedConfig = await readConfig();
    createRequest = null;
    if (!loadedConfig) { summary.hidden = true; return; }
    const info = summarizeConfig(loadedConfig);
    summary.replaceChildren(
      h("strong", {}, info.title ?? "Sin título"),
      ` · ${info.teams} equipos · ${info.stations} estaciones`,
      info.problems.length ? h("ul", {}, info.problems.map((p) => h("li", {}, p))) : null);
    summary.dataset.ok = info.ok;
    summary.hidden = false;
  } catch {
    loadedConfig = null;
    summary.replaceChildren("El archivo no es un JSON válido.");
    summary.dataset.ok = "false";
    summary.hidden = false;
  }
}
$("config-file").addEventListener("change", refreshConfigSummary);
$("config-text").addEventListener("change", refreshConfigSummary);

$("create-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("create-status");
  const setup = $("setup").value.trim().toLowerCase();
  if (!isUUID(setup)) { status.textContent = "Revisa la clave docente."; $("setup").focus(); return; }
  await refreshConfigSummary();
  if (!loadedConfig) { status.textContent = "Elige el archivo de configuración del rally."; return; }
  const info = summarizeConfig(loadedConfig);
  if (!info.ok) { status.textContent = "Corrige la configuración antes de crear la sala."; return; }
  createRequest ??= uuid();
  $("create-button").disabled = true;
  status.textContent = "Creando la sala…";
  try {
    let result;
    for (let attempt = 0; ; attempt += 1) {
      try {
        result = await rpc("mq_create", { p_setup: setup, p_config: loadedConfig, p_request: createRequest }, 20000);
        break;
      } catch (error) {
        if (!isConnectionError(error) || attempt >= 3) throw error;
        status.textContent = "Conexión lenta. Reintentando sin duplicar la sala…";
        await sleep(1500 * (attempt + 1));
      }
    }
    const admin = { session: result.id, token: result.admin, title: loadedConfig.title };
    store.set(KEYS.admin, admin);
    status.textContent = "";
    $("setup").value = "";
    start("admin", admin);
  } catch (error) {
    status.textContent = errorText(error);
  } finally {
    $("create-button").disabled = false;
  }
});

$("list-button").addEventListener("click", async () => {
  const status = $("create-status");
  const setup = $("setup").value.trim().toLowerCase();
  if (!isUUID(setup)) { status.textContent = "Escribe tu clave docente para ver tus rallies."; $("setup").focus(); return; }
  status.textContent = "Buscando…";
  try {
    const list = await rpc("mq_teacher", { p_setup: setup });
    const ul = $("my-rallies");
    ul.replaceChildren(...list.map((item) => h("li", {},
      h("span", {}, h("strong", {}, item.title), h("small", {}, `${PHASES[item.phase] ?? item.phase} · ${new Date(item.created_at).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}`)),
      h("button", { type: "button", class: "secondary", onclick: () => {
        const admin = { session: item.id, token: item.admin, title: item.title };
        store.set(KEYS.admin, admin);
        start("admin", admin);
      } }, "Abrir monitor"))));
    ul.hidden = !list.length;
    status.textContent = list.length ? "" : "Todavía no hay rallies con esta clave.";
  } catch (error) {
    status.textContent = errorText(error);
  }
});

// Elegir equipo --------------------------------------------------------------------

let joinTimer = null;
async function startJoin(room) {
  stop();
  show("join");
  history.replaceState(null, "", location.pathname);
  const status = $("pick-status");
  const load = async () => {
    try {
      const data = await rpc("mq_room", { p_session: room.session, p_code: room.token, p_action: "list" });
      $("pick-rally").textContent = data.title;
      document.title = `${data.title} | Math Quest`;
      $("pick-teams").replaceChildren(...data.teams.map((team) => h("button", {
        type: "button", class: "pick-team", disabled: !team.available, style: `--team:${teamColor(team.color)}`,
        onclick: () => chooseTeam(room, team),
      },
      h("span", { class: "team-symbol" }, team.symbol),
      h("span", { class: "pick-name" }, team.name),
      h("span", { class: "pick-state" }, team.available ? "Elegir" : "Ya tiene celular"))));
      status.textContent = "";
    } catch (error) {
      status.textContent = errorText(error);
    }
    clearTimeout(joinTimer);
    if (document.body.dataset.view === "join") joinTimer = setTimeout(load, 4000);
  };
  await load();
  $("pick-title").focus();
}

// Paso 2 de la entrada: el equipo escribe sus integrantes antes de ocupar el equipo.
function chooseTeam(room, team) {
  clearTimeout(joinTimer);
  const panel = $("join-members");
  $("pick-teams").hidden = true;
  $("pick-status").textContent = "";
  panel.style.setProperty("--team", teamColor(team.color));
  const back = h("button", { type: "button", class: "link-back" }, "← Elegir otro equipo");
  back.addEventListener("click", () => {
    panel.hidden = true;
    panel.replaceChildren();
    $("pick-teams").hidden = false;
    startJoin(room);
  });
  panel.replaceChildren(
    h("header", { class: "join-team" },
      h("span", { class: "team-symbol" }, team.symbol),
      h("div", {}, h("h2", { id: "join-team-title", tabindex: "-1" }, `Equipo ${team.name}`),
        h("p", {}, "¿Quiénes forman el equipo?"))),
    h("p", { class: "join-note" }, "Escriban el nombre de cada integrante. Este celular quedará como el del equipo durante todo el rally."),
    membersForm({ submitLabel: `Entrar como ${team.name}`, onSubmit: (names) => claim(room, team, names) }),
    back);
  panel.hidden = false;
  $("join-team-title").focus();
}

async function claim(room, team, names = []) {
  const pending = store.get(KEYS.claim);
  const request = pending?.team === team.id && pending?.session === room.session ? pending.request : uuid();
  store.set(KEYS.claim, { session: room.session, team: team.id, request });
  $("pick-status").textContent = "Entrando…";
  try {
    let result;
    for (let attempt = 0; ; attempt += 1) {
      try {
        result = await rpc("mq_room", { p_session: room.session, p_code: room.token, p_action: "claim", p_team: team.id, p_request: request });
        break;
      } catch (error) {
        if (!isConnectionError(error) || attempt >= 3) throw error;
        await sleep(1200 * (attempt + 1));
      }
    }
    store.remove(KEYS.claim);
    clearTimeout(joinTimer);
    const saved = { session: room.session, token: result.token, name: team.name, symbol: team.symbol, color: team.color };
    store.set(KEYS.team, saved);
    // Si falla el registro de nombres, la espera del inicio vuelve a pedirlos.
    try {
      await rpc("mq_action", { p_session: room.session, p_token: result.token, p_action: "members", p_value: JSON.stringify(names) });
    } catch { /* se reintenta desde la vista del equipo */ }
    $("join-members").hidden = true;
    $("join-members").replaceChildren();
    $("pick-teams").hidden = false;
    start("team", saved);
  } catch (error) {
    $("pick-status").textContent = errorText(error);
    throw error;
  }
}

// Vista del equipo ------------------------------------------------------------------

function feedback(kind, text) {
  const node = $("feedback");
  clearTimeout(feedbackTimer);
  node.className = "feedback";
  void node.offsetWidth; // reinicia la animación de entrada aunque llegue otro aviso del mismo tipo
  node.className = `feedback ${kind} rise`;
  node.replaceChildren(h("span", { class: "feedback-mark" }, icon(kind === "good" ? ICONS.check : kind === "warn" ? ICONS.alert : ICONS.x)), h("span", {}, text));
  feedbackTimer = setTimeout(() => { node.className = "feedback"; node.replaceChildren(); }, kind === "good" ? 7000 : 9000);
}

function renderTeam() {
  const data = state;
  const me = data.me;
  const view = $("view-team");
  view.style.setProperty("--team", teamColor(me.color));
  document.title = `${me.name} | ${data.title}`;
  $("team-symbol").textContent = me.symbol;
  $("team-name").textContent = `Equipo ${me.name}`;
  $("team-members").textContent = (me.members ?? []).length ? me.members.join(" · ") : "Falta registrar a los integrantes";
  const total = data.station_count;
  const step = ["navigation", "travelling", "station"].includes(me.stage)
    ? `Estación ${Math.min(me.visited + 1, total)} de ${total}` : STAGES[me.stage]?.team ?? "";
  $("team-step").textContent = data.phase === "paused" ? "Rally en pausa" : step;

  const notice = $("team-notice");
  notice.hidden = !data.notice;
  notice.textContent = data.notice ? `Aviso del docente: ${data.notice}` : "";

  renderVault(me);
  renderRoles(me);
  renderRail(data, me);

  const ch = me.challenge;
  const key = [data.phase, me.stage, ch?.kind, ch?.hints_used, ch?.attempts, me.travel?.reveal, me.travel?.place_ok,
    me.travel?.place_tries, me.visited, data.show_ranking, (me.members ?? []).join("·"), editingMembers].join("|");
  if (key === stageKey) return;
  stageKey = key;
  const stage = $("stage");
  const content = stageContent(data, me);
  content.classList.add("rise");
  stage.replaceChildren(content);
  stage.querySelector("[data-autofocus]")?.focus({ preventScroll: true });
}

function renderVault(me) {
  const slots = me.vault ?? [];
  const filled = slots.filter((s) => s.fragment !== null).length;
  const pattern = slots.map((s) => (s.fragment === null ? "0" : "1")).join("");
  if (pattern === previousVault) return;
  const fresh = lastFragments >= 0 && filled > lastFragments;
  const popped = new Set(fresh ? [...pattern].flatMap((bit, i) => (bit === "1" && previousVault[i] !== "1" ? [i] : [])) : []);
  previousVault = pattern;
  lastFragments = filled;
  $("vault-title").textContent = `Bóveda · ${filled} de ${slots.length} fragmentos`;
  $("vault").replaceChildren(...slots.map((slot, i) => {
    const has = slot.fragment !== null;
    return h("li", { class: `slot${has ? " filled" : ""}${popped.has(i) ? " pop" : ""}` },
      h("span", { class: "slot-digit", "aria-hidden": "true" }, has ? slot.fragment : "?"),
      h("span", { class: "visually-hidden" }, has ? `Fragmento ${i + 1}: ${slot.fragment}, de ${slot.name}` : `Fragmento ${i + 1}: pendiente`),
      h("span", { class: "slot-name", "aria-hidden": "true" }, has ? slot.short ?? slot.name : `#${i + 1}`));
  }));
}

// Barra de pasos de la estación: Descifrar · Lugar · Código · Reto.
function renderRail(data, me) {
  const known = Boolean(me.travel?.reveal);
  const now = data.phase === "paused" ? -1
    : { navigation: 0, travelling: known ? 2 : 1, station: 3 }[me.stage] ?? -1;
  const rail = $("rail");
  rail.hidden = now < 0;
  if (now < 0) return;
  rail.replaceChildren(...RAIL.map((label, i) => h("li", {
    class: i < now ? "done" : i === now ? "now" : null, "aria-current": i === now ? "step" : null,
  }, i < now ? icon(ICONS.check) : null, h("span", {}, label),
  h("span", { class: "visually-hidden" }, i < now ? " (hecho)" : i === now ? " (paso actual)" : ""))));
}

function renderRoles(me) {
  const list = rolesFor(me.members, me.visited);
  $("roles").hidden = !list.length || ["finished", "lobby"].includes(me.stage);
  $("roles-list").replaceChildren(...list.map((item) => h("li", {},
    h("strong", {}, item.role), h("span", {}, item.name), h("small", {}, ROLE_HELP[item.role] ?? ""))));
}

function stageContent(data, me) {
  if (data.phase === "paused") {
    return h("article", { class: "stage-card calm" },
      h("p", { class: "stage-chip" }, "Pausa"),
      h("h2", {}, "Esperen la indicación del docente"),
      h("p", {}, "Su progreso está guardado. El rally continuará en esta misma pantalla."));
  }
  if (me.stage === "lobby" || data.phase === "lobby") {
    const members = me.members ?? [];
    if (!members.length || editingMembers) {
      return h("article", { class: "stage-card calm" },
        h("p", { class: "stage-chip" }, members.length ? "Integrantes" : "Falta un paso"),
        h("h2", {}, "¿Quiénes forman el equipo?"),
        h("p", { class: "muted" }, "Escriban el nombre de cada integrante."),
        membersForm({ initial: members, submitLabel: "Guardar integrantes", autofocus: true, onSubmit: async (names) => {
          await act("members", JSON.stringify(names), { retry: true });
          editingMembers = false;
          feedback("good", "Integrantes guardados.");
          renderTeam();
        } }));
    }
    const edit = h("button", { type: "button", class: "link-back" }, "Editar integrantes");
    edit.addEventListener("click", () => { editingMembers = true; renderTeam(); });
    return h("article", { class: "stage-card calm" },
      h("p", { class: "stage-chip" }, "Listos"),
      h("h2", {}, "Esperen la señal de inicio"),
      ...rich(data.story, "p", "story"),
      h("div", { class: "member-chips" }, icon(ICONS.users), h("ul", {}, members.map((name) => h("li", {}, name))), edit),
      h("p", { class: "muted" }, "Mantengan esta pantalla abierta. Cuando el docente inicie, aquí aparecerá su primer reto."));
  }
  if (me.stage === "finished") return finishedCard(data, me);
  if (me.stage === "travelling") return travelCard(me);
  if (me.stage === "returning") return returnCard(data, me);
  if (me.challenge) return challengeCard(data, me);
  return h("article", { class: "stage-card calm" }, h("h2", {}, "Cargando…"));
}

function codeDigits(code) {
  return h("ol", { class: "code-digits", "aria-label": `Código ${code.split("").join(" ")}` },
    code.split("").map((digit, i) => h("li", { style: `--i:${i}` }, digit)));
}

function challengeCard(data, me) {
  const ch = me.challenge;
  const labels = {
    navigation: [`Destino ${Math.min(me.visited + 1, data.station_count)} de ${data.station_count} · Descifren a dónde van`, "¿A dónde van?"],
    station: [`Estación ${ch.station_name ?? ""} · Usen los datos del cartel`, "Reto de la estación"],
    final: ["La bóveda", "Último candado"],
  };
  const [chip, title] = labels[ch.kind];
  const card = h("article", { class: `stage-card challenge kind-${ch.kind}` },
    h("p", { class: "stage-chip" }, chip),
    h("h2", {}, title));

  if (ch.kind === "final") {
    card.append(h("div", { class: "vault-open" },
      h("p", {}, ch.final_intro || "La bóveda se abrió."),
      me.code ? codeDigits(me.code) : null));
  }

  const nav = ch.kind === "navigation" ? parseCipher(ch.prompt) : null;
  card.append(h("div", { class: "prompt-block" }, rich(nav ? nav.prompt : ch.prompt)));
  if (nav) card.append(cipherTable(nav.cipher));

  card.append(attemptsLine(ch), hintsBlock(ch), answerForm(ch));
  return card;
}

// Tabla de apoyo del cifrado de navegación.
function cipherTable(cipher) {
  const info = CIPHERS[cipher];
  let body;
  if (cipher === "polibio") {
    const head = h("tr", {}, h("th", { scope: "col" }, h("span", { class: "visually-hidden" }, "Fila")),
      ...[1, 2, 3, 4, 5].map((c) => h("th", { scope: "col" }, c)));
    body = h("table", { class: "cipher-table polybius" },
      h("caption", { class: "visually-hidden" }, "Cuadro de Polibio: filas y columnas del 1 al 5"),
      h("thead", {}, head),
      h("tbody", {}, POLYBIUS_ROWS.map((row, r) => h("tr", {}, h("th", { scope: "row" }, r + 1),
        ...[...row].map((letter) => h("td", {}, letter === "I" ? "I/J" : letter))))));
  } else if (cipher === "teclado") {
    body = h("ol", { class: "cipher-keypad" }, Object.entries(KEYPAD_KEYS).map(([key, group]) =>
      h("li", {}, h("b", {}, key), h("span", {}, [...group].map((letter) =>
        h("i", {}, letter, h("small", {}, cipherCode("teclado", letter))))))));
  } else {
    body = h("ol", { class: "cipher-grid" }, Array.from({ length: 26 }, (_, i) => {
      const letter = String.fromCharCode(65 + i);
      return h("li", {}, h("b", {}, letter), h("span", {}, cipherCode(cipher, letter)));
    }));
  }
  return h("details", { class: `cipher cipher-${cipher}`, open: true },
    h("summary", {}, info.title), h("p", { class: "cipher-how" }, info.how), body);
}

function attemptsLine(ch) {
  const left = ch.max_attempts - ch.attempts;
  return h("div", { class: "stats-wrap" },
    h("dl", { class: "stats" },
      h("div", {}, h("dt", {}, "Intentos"), h("dd", {}, `${ch.attempts}`, h("small", {}, ` de ${ch.max_attempts}`))),
      h("div", { class: ch.factor < 1 ? "spent" : null }, h("dt", {}, "Vale"), h("dd", {}, formatPercent(ch.factor)))),
    left === 1 ? h("p", { class: "last-try" }, icon(ICONS.alert), "Último intento: verifiquen antes de enviar.") : null);
}

function answerForm(ch) {
  const isInt = ch.type === "integer";
  const input = h("input", {
    id: "answer", name: "answer", class: "big-input", autocomplete: "off", spellcheck: "false",
    inputmode: isInt ? "numeric" : "text", autocapitalize: isInt ? "off" : "characters",
    enterkeyhint: "send", required: true, maxlength: 40, "data-autofocus": true,
    placeholder: isInt ? "Número entero" : "Palabra",
  });
  const row = h("div", { class: "answer-row" }, input);
  if (isInt) {
    row.append(h("button", { type: "button", class: "sign-button", "aria-label": "Cambiar signo (positivo o negativo)",
      onclick: () => { input.value = toggleSign(input.value); input.focus(); } }, "±"));
  }
  const submit = h("button", { class: "btn-big btn-accent" }, "Enviar respuesta", icon(ICONS.arrow));
  const form = h("form", { class: "answer-form", novalidate: true },
    h("label", { for: "answer" }, isInt ? "Su respuesta (número entero)" : "Palabra descifrada"),
    row, submit);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = normalizeAnswer(ch.type, input.value);
    if (!value) {
      feedback("bad", isInt ? "Escriban un número entero, por ejemplo −12 o 40. Usen ± para el signo." : "Escriban la palabra con letras.");
      input.focus();
      return;
    }
    submit.disabled = true;
    try {
      const data = await act("answer", value, { request: true });
      answerFeedback(data.result, ch);
    } catch (error) {
      feedback("bad", errorText(error));
      submit.disabled = false;
    }
  });
  return form;
}

function answerFeedback(result, ch) {
  const messages = {
    navigation: {
      correct: "¡Palabra descifrada! Lean el acertijo y escriban a qué lugar van.",
      exhausted: "Se agotaron los intentos. Les mostramos el lugar para que sigan.",
    },
    station: {
      correct: "¡Correcto! Ganaron un fragmento de la bóveda.",
      exhausted: "Se agotaron los intentos. Reciben el fragmento sin puntos y siguen.",
    },
    final: {
      correct: "¡Abrieron la bóveda! Terminaron el rally.",
      exhausted: "Se agotaron los intentos del reto final. Terminaron el rally.",
    },
  };
  if (result === "correct" || result === "exhausted") {
    feedback(result === "correct" ? "good" : "warn", messages[ch.kind][result]);
    $("team-name").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } else {
    const left = ch.max_attempts - ch.attempts - 1;
    feedback("bad", `No es correcto. ${left === 1 ? "Les queda 1 intento." : `Les quedan ${left} intentos.`} Revisen el procedimiento o pidan una pista.`);
  }
}

function hintsBlock(ch) {
  const block = h("section", { class: "hints", "aria-label": "Pistas" });
  if (ch.hints.length) {
    block.append(h("ol", { class: "hint-list" }, ch.hints.map((hint, i) =>
      h("li", {}, h("span", { class: "hint-level" }, `Pista ${i + 1}`), h("div", {}, rich(hint))))));
  }
  if (ch.hints_used < ch.hints_total) {
    const level = ch.hints_used + 1;
    const last = level === ch.hints_total;
    const button = h("button", { type: "button", class: "hint-button" },
      icon(ICONS.bulb),
      h("span", {}, h("strong", {}, `Pedir pista ${level} de ${ch.hints_total}`),
        h("small", {}, `El reto pasaría a valer ${formatPercent(ch.next_factor)}${last ? " · es casi la solución" : ""}`)));
    button.addEventListener("click", async () => {
      const ok = await confirmDialog(`¿Pedir la pista ${level}?`,
        `El reto pasará de valer ${formatPercent(ch.factor)} a ${formatPercent(ch.next_factor)}. La pista queda guardada para todo el equipo.`,
        "Ver pista");
      if (!ok) return;
      button.disabled = true;
      try {
        await act("hint", String(level), { retry: true });
      } catch (error) {
        feedback("bad", errorText(error));
        button.disabled = false;
      }
    });
    block.append(button);
  } else if (ch.hints_total) {
    block.append(h("p", { class: "muted" }, "Ya usaron todas las pistas de este reto."));
  }
  return block;
}

function codeForm(label, buttonLabel, placeholder) {
  const input = h("input", {
    id: "code", class: "big-input code-input", autocomplete: "off", spellcheck: "false",
    autocapitalize: "characters", enterkeyhint: "go", maxlength: 14, required: true, placeholder,
  });
  const submit = h("button", { class: "btn-big btn-accent" }, buttonLabel, icon(ICONS.arrow));
  const form = h("form", { class: "answer-form", novalidate: true }, h("label", { for: "code" }, label), input, submit);
  input.addEventListener("input", () => {
    const start = input.selectionStart;
    input.value = input.value.toUpperCase();
    input.setSelectionRange(start, start);
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = normalizeCode(input.value);
    if (!code) { feedback("bad", "Escriban el código del cartel."); input.focus(); return; }
    submit.disabled = true;
    try {
      const data = await act("arrive", code, { request: true });
      if (data.result === "arrived") {
        feedback("good", data.me.stage === "final" ? "¡Llegaron! La bóveda está lista." : "¡Llegada validada! Ya pueden ver el reto.");
        $("team-name").focus({ preventScroll: true });
      } else if (data.result === "other_station") {
        feedback("bad", "Ese código es de otra estación. Revisen su pista: su destino es otro.");
        submit.disabled = false;
      } else {
        feedback("bad", "Ese código no existe. Revísenlo letra por letra.");
        submit.disabled = false;
      }
    } catch (error) {
      feedback("bad", errorText(error));
      submit.disabled = false;
    }
  });
  return form;
}

function placeForm(travel) {
  const input = h("input", {
    id: "place", class: "big-input", autocomplete: "off", spellcheck: "false", autocapitalize: "sentences",
    enterkeyhint: "go", maxlength: 60, required: true, placeholder: "Por ejemplo: la cafetería", "data-autofocus": "",
  });
  const submit = h("button", { class: "btn-big btn-accent" }, "Confirmar destino", icon(ICONS.arrow));
  const left = Math.max(0, (travel.place_max ?? 3) - (travel.place_tries ?? 0));
  const form = h("form", { class: "answer-form place-form", novalidate: true },
    h("label", { for: "place" }, "¿A qué lugar del colegio tienen que ir?"), input, submit,
    h("p", { class: "attempts" }, h("span", {}, left === 1 ? "Les queda 1 intento; después les mostramos el lugar." : `Intentos para adivinar el lugar: ${left}`)));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!input.value.trim()) { feedback("bad", "Escriban el nombre del lugar."); input.focus(); return; }
    submit.disabled = true;
    try {
      const data = await act("place", input.value.trim(), { request: true });
      const messages = {
        place_ok: ["good", "¡Exacto! Entendieron la pista. Caminen hacia allá."],
        place_exhausted: ["warn", "No era ese lugar. Les mostramos a dónde ir para que sigan."],
        place_other: ["bad", "Ese lugar también está en el rally, pero no es su destino. Relean el acertijo."],
        place_multiple: ["bad", "Escriban un solo lugar."],
        place_wrong: ["bad", "No es ese lugar. Relean la palabra y el acertijo."],
      };
      const [kind, text] = messages[data.result] ?? messages.place_wrong;
      feedback(kind, text);
    } catch (error) {
      feedback("bad", errorText(error));
      submit.disabled = false;
    }
  });
  return form;
}

function travelCard(me) {
  const travel = me.travel ?? {};
  const solved = travel.nav_status === "solved";
  const known = Boolean(travel.reveal);
  const card = h("article", { class: `stage-card travel${known ? " known" : ""}` },
    h("p", { class: "stage-chip" }, known ? (travel.place_ok ? "Destino confirmado" : "Su destino") : solved ? "Destino descifrado" : "Su destino"),
    solved ? h("p", { class: "decoded-word" }, travel.answer) : null,
    travel.clue ? h("blockquote", { class: "clue" }, rich(travel.clue)) : null);
  if (!known) {
    card.append(placeForm(travel));
    const reveal = h("button", { type: "button", class: "secondary reveal-button" }, icon(ICONS.pin), "¿No saben a dónde ir? Mostrar el lugar");
    reveal.addEventListener("click", async () => {
      reveal.disabled = true;
      try { await act("reveal", null, { retry: true }); } catch (error) { feedback("bad", errorText(error)); reveal.disabled = false; }
    });
    card.append(reveal);
    return card;
  }
  card.append(h("p", { class: `place${travel.place_ok ? " confirmed" : ""}` }, icon(travel.place_ok ? ICONS.check : ICONS.pin), h("span", {}, travel.reveal)));
  card.append(h("p", { class: "walk-rule" }, "Caminen juntos, sin correr. Busquen el cartel de Math Quest y escriban su código."),
    codeForm("Código del cartel", "Validar llegada", "Código de 5 caracteres"));
  return card;
}

function returnCard(data, me) {
  const missing = me.vault.filter((s) => s.fragment === null).length;
  return h("article", { class: "stage-card travel returning" },
    h("p", { class: "stage-chip" }, data.phase === "recall" ? "El docente pidió regresar" : "Último tramo"),
    h("h2", {}, "Regresen al salón"),
    h("p", { class: "place" }, icon(ICONS.pin), h("span", {}, me.travel?.reveal ?? "Salón de clases")),
    missing ? h("p", { class: "muted" }, `Les faltan ${missing} fragmento${missing === 1 ? "" : "s"}; aun así pueden intentar el reto final.`) : null,
    codeForm("Código del salón", "Abrir la bóveda", "Código del pizarrón"));
}

function finishedCard(data, me) {
  const mine = data.teams.find((t) => t.id === me.id);
  const score = mine?.score;
  return h("article", { class: "stage-card done finale" },
    h("img", { class: "finale-logo", src: "../../assets/logo-miguel-millan.png", width: "52", height: "52", alt: "Logo del profesor Miguel Angel Millan Dorado" }),
    me.code ? codeDigits(me.code) : null,
    h("h2", {}, me.code ? "¡Abrieron la bóveda!" : data.phase === "finished" ? "¡Gracias por jugar!" : "¡Terminaron!"),
    h("p", { class: "finale-note" }, data.phase === "finished" ? "El rally terminó. Gracias por jugar." : "Esperen a que el docente cierre el rally."),
    score ? h("dl", { class: "score-grid" },
      h("div", {}, h("dt", {}, "Puntos"), h("dd", {}, formatPoints(score.total))),
      h("div", {}, h("dt", {}, "Lugar"), h("dd", {}, `${score.rank}.º`)),
      h("div", {}, h("dt", {}, "Retos resueltos"), h("dd", {}, score.solved)),
      h("div", {}, h("dt", {}, "Sin pistas"), h("dd", {}, score.clean)))
      : h("p", { class: "muted" }, "Los resultados aparecerán cuando el docente cierre el rally."));
}

$("team-menu").addEventListener("click", async () => {
  if (!state?.me) return;
  const ok = await confirmDialog(`Equipo ${state.me.name}`,
    "Si necesitan cambiar de celular, pidan al docente que libere el equipo y escaneen de nuevo el QR. ¿Quieren salir en este celular?",
    "Salir en este celular", "danger");
  if (!ok) return;
  store.remove(KEYS.team);
  stop();
  showEntry("Saliste del equipo en este celular. Pide al docente que lo libere para volver a entrar.");
});

// Monitor docente --------------------------------------------------------------------

const teacherKeys = new Map();
const teamCards = new Map();
let stationNames = {};

function renderTeacher() {
  const data = state;
  document.title = `Monitor · ${data.title}`;
  $("monitor-title").textContent = data.title;
  $("monitor-phase").textContent = PHASES[data.phase] ?? data.phase;
  $("monitor-phase").dataset.phase = data.phase;
  stationNames = Object.fromEntries((data.stations ?? []).map((s) => [s.id, s.name]));
  const prev = store.get(KEYS.admin);
  if (prev?.session === creds.session && prev.title !== data.title) store.set(KEYS.admin, { ...prev, title: data.title });

  const actionsKey = `${data.phase}|${data.show_ranking}`;
  if (teacherKeys.get("actions") !== actionsKey) {
    teacherKeys.set("actions", actionsKey);
    renderTeacherActions(data);
  }

  const roomKey = `${data.phase}|${data.room}`;
  if (teacherKeys.get("room") !== roomKey) {
    teacherKeys.set("room", roomKey);
    renderRoom(data);
  }

  renderTeamCards(data);
  renderFeed(data);
  tickClocks();
}

function renderTeacherActions(data) {
  const box = $("monitor-actions");
  const button = (label, cls, handler) => h("button", { type: "button", class: cls, onclick: handler }, label);
  const items = [];
  if (data.phase === "lobby") {
    items.push(button("Iniciar rally", "btn-big btn-accent", async () => {
      const online = state.teams.filter((t) => t.claimed).length;
      const ok = await confirmDialog("¿Iniciar el rally?",
        `${online} de ${state.teams.length} equipos tienen celular conectado. Cada uno recibirá un destino distinto. Si un equipo entra después, recibirá su destino al entrar.`,
        "Iniciar", "btn-accent");
      if (ok) teacherAct("start");
    }));
  }
  if (["active", "recall"].includes(data.phase)) items.push(button("Pausar", "secondary", () => teacherAct("pause")));
  if (data.phase === "paused") items.push(button("Reanudar", "btn-accent", () => teacherAct("resume")));
  if (data.phase === "active") {
    items.push(button("Regresen al salón", "secondary", async () => {
      const ok = await confirmDialog("¿Pedir que todos regresen al salón?",
        "Los equipos que van en camino regresan de inmediato. Los que están resolviendo una estación la terminan y luego regresan. Todos podrán intentar el reto final.",
        "Pedir regreso");
      if (ok) teacherAct("recall");
    }));
  }
  if (["active", "paused", "recall"].includes(data.phase)) {
    items.push(button("Terminar rally", "danger", async () => {
      const ok = await confirmDialog("¿Terminar el rally?",
        "Se cierran todos los retos abiertos y se publica la clasificación. No se puede deshacer.", "Terminar", "danger");
      if (ok) teacherAct("finish");
    }));
  }
  if (data.phase !== "lobby") {
    items.push(button(data.show_ranking || data.phase === "finished" ? "Ocultar puntos en proyector" : "Mostrar puntos en proyector", "secondary", () => teacherAct("ranking")));
  }
  box.replaceChildren(...items);
}

async function teacherAct(action, value = null) {
  try {
    await act(action, value);
  } catch (error) {
    await confirmDialog("No se pudo completar", errorText(error), "Entendido");
  }
}

async function renderRoom(data) {
  const panel = $("room-panel");
  const open = data.phase !== "finished";
  panel.hidden = !open;
  if (!open) return;
  panel.classList.toggle("compact", data.phase !== "lobby");
  $("room-title").textContent = data.phase === "lobby" ? "Sala abierta" : "Sala (para reconectar un celular)";
  const base = new URL("./", location.href).toString();
  const studentURL = buildLink(base, "", creds.session, "r", data.room);
  $("student-link").href = studentURL;
  $("projector-link").href = buildLink(base, "proyector", creds.session, "p", data.projector);
  $("copy-room").onclick = async () => {
    try {
      await navigator.clipboard.writeText(studentURL);
      $("copy-room").textContent = "Enlace copiado";
      setTimeout(() => { $("copy-room").textContent = "Copiar enlace de la sala"; }, 2500);
    } catch {
      window.prompt("Copia el enlace de la sala:", studentURL);
    }
  };
  await drawQR($("room-qr"), studentURL, 6);
}

async function drawQR(img, text, cell) {
  try {
    const { default: qrCode } = await import("../math-duel/vendor/qrcode-2.0.4.mjs");
    const qr = qrCode(0, "M");
    qr.addData(text);
    qr.make();
    img.src = qr.createDataURL(cell, 2);
    img.hidden = false;
  } catch {
    img.hidden = true;
  }
}

function renderTeamCards(data) {
  const grid = $("monitor-teams");
  const now = serverNow();
  for (const team of data.teams) {
    let card = teamCards.get(team.id);
    if (!card || !grid.contains(card.root)) {
      card = buildTeamCard(team);
      teamCards.set(team.id, card);
      grid.append(card.root);
    }
    updateTeamCard(card, team, data, now);
  }
}

function buildTeamCard(team) {
  const refs = {};
  const root = h("article", { class: "monitor-team", style: `--team:${teamColor(team.color)}` },
    h("header", {},
      h("span", { class: "team-symbol small" }, team.symbol),
      h("h3", {}, team.name),
      refs.online = h("span", { class: "online" })),
    refs.members = h("p", { class: "mt-members" }),
    refs.stage = h("p", { class: "mt-stage" }),
    refs.target = h("p", { class: "mt-target" }),
    refs.challenge = h("p", { class: "mt-challenge" }),
    refs.meter = h("div", { class: "mt-meter", role: "img" }),
    refs.score = h("p", { class: "mt-score" }),
    refs.actions = h("div", { class: "mt-actions" }));
  refs.arrive = h("button", { type: "button", class: "secondary small" }, "Validar llegada");
  refs.skip = h("button", { type: "button", class: "secondary small" }, "Cerrar reto");
  refs.release = h("button", { type: "button", class: "secondary small" }, "Liberar celular");
  refs.actions.append(refs.arrive, refs.skip, refs.release);
  refs.arrive.addEventListener("click", async () => {
    const ok = await confirmDialog(`¿Validar la llegada de ${team.name}?`, "Úsalo si el cartel se perdió o el código no funciona. Queda registrado.", "Validar llegada");
    if (ok) teacherAct("arrived", team.id);
  });
  refs.skip.addEventListener("click", async () => {
    const ok = await confirmDialog(`¿Cerrar el reto abierto de ${team.name}?`,
      "El equipo avanza sin puntos en ese reto (recibe el fragmento si es una estación). Úsalo ante una incidencia; queda registrado.", "Cerrar reto", "danger");
    if (ok) teacherAct("skip", team.id);
  });
  refs.release.addEventListener("click", async () => {
    const ok = await confirmDialog(`¿Liberar el celular de ${team.name}?`,
      "El celular actual pierde el acceso. El equipo podrá entrar con otro celular escaneando el QR de la sala y conservará su progreso.", "Liberar");
    if (ok) teacherAct("release", team.id);
  });
  return { root, ...refs };
}

function updateTeamCard(card, team, data, now) {
  const d = team.detail ?? {};
  const seenMin = minutesSince(d.seen, now);
  card.online.className = `online ${team.online ? "on" : team.claimed ? "lost" : "none"}`;
  card.online.textContent = team.online ? "Conectado" : team.claimed
    ? `Sin señal${seenMin !== null ? ` · ${Math.round(seenMin)} min` : ""}` : "Sin celular";
  const minutes = minutesSince(d.stage_at, now);
  const stuck = minutes !== null && minutes >= STUCK_MINUTES && !["finished", "lobby"].includes(team.stage) && data.phase !== "paused";
  card.root.classList.toggle("stuck", stuck);
  card.root.dataset.stage = team.stage;
  card.stage.textContent = `${STAGES[team.stage]?.public ?? team.stage}${minutes !== null && team.stage !== "lobby" ? ` · ${Math.floor(minutes)} min` : ""}${stuck ? " · revisar" : ""}`;
  const placeText = team.stage === "lobby" ? "" : d.target_name ? `→ ${d.target_name}` : "";
  const placeNote = team.stage !== "travelling" ? "" : d.place_revealed ? " (vio el lugar)" : d.place_ok ? " (entendió la pista)" : " (adivinando el lugar)";
  card.target.textContent = placeText ? `${placeText}${placeNote}` : "";
  const members = d.members ?? [];
  card.members.textContent = members.length ? members.join(", ") : team.claimed ? "Sin integrantes registrados" : "";
  card.challenge.textContent = d.challenge
    ? `${{ navigation: "Navegación", station: "Estación", final: "Final" }[d.challenge.kind]} · pistas ${d.challenge.hints} · intentos ${d.challenge.attempts}/${data.max_attempts}`
    : "";
  const total = data.station_count;
  card.meter.replaceChildren(...Array.from({ length: total }, (_, i) => h("span", { class: i < team.fragments ? "on" : "" })));
  card.meter.setAttribute("aria-label", `${team.fragments} de ${total} fragmentos`);
  card.score.textContent = team.score && data.phase !== "lobby" ? `${formatPoints(team.score.total)} pts · lugar ${team.score.rank}` : "";
  card.arrive.hidden = !["travelling", "returning"].includes(team.stage) || data.phase === "finished";
  card.skip.hidden = !d.challenge || data.phase === "finished";
  card.release.hidden = !team.claimed || data.phase === "finished";
}

function renderFeed(data) {
  const events = data.events ?? [];
  const key = events[0]?.id ?? 0;
  if (teacherKeys.get("feed") === key) return;
  teacherKeys.set("feed", key);
  $("feed").replaceChildren(...events.map((event) => h("li", {},
    h("time", { datetime: event.created_at }, new Date(event.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false })),
    h("span", {}, describeEvent(event, stationNames)))));
}

$("announce-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = $("announce-text").value.trim();
  if (!text) return;
  await teacherAct("announce", text);
  $("announce-text").value = "";
});
$("clear-announce").addEventListener("click", () => teacherAct("announce", ""));

function tickClocks() {
  if (!state) return;
  const elapsed = state.started_at
    ? (state.finished_at ? Date.parse(state.finished_at) : serverNow()) - Date.parse(state.started_at) : 0;
  const text = state.started_at ? formatClock(elapsed) : "";
  if (mode === "admin") $("monitor-clock").textContent = text ? `Tiempo: ${text}` : "";
  if (mode === "projector") $("proj-clock").textContent = text;
}
setInterval(tickClocks, 1000);

// Materiales imprimibles ----------------------------------------------------------------

$("print-button").addEventListener("click", async () => {
  const copies = 2;
  try {
    const materials = await act("materials", null, { retry: true });
    buildPrint(materials, copies);
    document.body.classList.add("printing");
    $("print-root").hidden = false;
    await sleep(150);
    window.print();
  } catch (error) {
    await confirmDialog("No se pudieron preparar los materiales", errorText(error), "Entendido");
  }
});
window.addEventListener("afterprint", () => {
  document.body.classList.remove("printing");
  $("print-root").hidden = true;
  $("print-root").replaceChildren();
});

function buildPrint(m, copies) {
  const root = $("print-root");
  const posters = [];
  for (const st of m.stations) {
    for (let c = 0; c < copies; c += 1) {
      posters.push(h("section", { class: "poster" },
        h("header", { class: "poster-head" }, h("span", {}, "MateVI · Rally"), h("span", {}, m.title)),
        h("p", { class: "poster-kicker" }, "Estación"),
        h("h1", { class: "poster-name" }, st.name),
        h("div", { class: "poster-code" }, h("span", {}, "Código de llegada"), h("strong", {}, st.code)),
        h("div", { class: `poster-material ${posterDensity(st.material)}`.trim() },
          h("p", { class: "poster-material-label" }, "Datos para su reto"),
          rich(st.material || "Escriban el código para recibir su reto.")),
        h("footer", { class: "poster-foot" }, "Escriban el código en su celular. No retiren el cartel. Caminen, no corran.")));
    }
  }
  posters.push(h("section", { class: "poster" },
    h("header", { class: "poster-head" }, h("span", {}, "MateVI · Rally"), h("span", {}, m.title)),
    h("p", { class: "poster-kicker" }, "Regreso al salón"),
    h("h1", { class: "poster-name" }, "La bóveda"),
    h("div", { class: "poster-code" }, h("span", {}, "Código del salón"), h("strong", {}, m.final.code)),
    h("div", { class: "poster-material" }, h("p", {}, "Cuando regresen con sus fragmentos, escriban este código para abrir la bóveda.")),
    h("footer", { class: "poster-foot" }, m.final.place)));

  const teams = m.teams.map((t) => `${t.symbol} ${t.name}`);
  const sheet = h("section", { class: "answer-sheet" },
    h("h1", {}, `Hoja del docente · ${m.title}`),
    h("p", { class: "confidential" }, "Solo docente. No dejar a la vista de los alumnos."),
    h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, "Estación"), h("th", {}, "Lugar del cartel"), h("th", {}, "Código"),
        h("th", {}, "Fragmento"), h("th", {}, "Palabra de navegación"), h("th", {}, "Respuestas por equipo"))),
      h("tbody", {}, m.stations.map((st) => h("tr", {},
        h("td", {}, st.name), h("td", {}, st.reveal), h("td", { class: "mono" }, st.code), h("td", { class: "mono" }, st.fragment),
        h("td", { class: "mono" }, (st.navigation ?? []).map((n) => n.answer).join(" / ")),
        h("td", {}, (st.answers ?? []).map((a, i) => `${teams[i % teams.length] ?? `V${i + 1}`}: ${a}`).join(" · ")))),
        h("tr", {}, h("td", {}, "Final"), h("td", {}, m.final.place), h("td", { class: "mono" }, m.final.code), h("td", {}, "—"), h("td", {}, "—"),
          h("td", {}, (m.final.answers ?? []).map((a, i) => `${teams[i % teams.length] ?? `V${i + 1}`}: ${a}`).join(" · "))))),
    h("p", {}, `Código de la bóveda (orden de estaciones): ${m.stations.map((s) => s.fragment).join("")}`),
    h("h2", {}, "Lista de colocación"),
    h("ul", {}, m.stations.map((st) => h("li", {}, `☐ ${st.name}: ${copies} carteles · ${st.reveal}`)),
      h("li", {}, `☐ Salón: cartel o código ${m.final.code} en el pizarrón`)));
  root.replaceChildren(...posters, sheet);
}

$("export-button").addEventListener("click", async () => {
  try {
    const data = await act("export", null, { retry: true });
    const slug = (data.title || "math-quest").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const files = [
      ["equipos", data.teams, [
        ["equipo", (r) => r.team], ["simbolo", (r) => r.symbol], ["lugar", (r) => r.rank], ["total", (r) => formatPoints(r.total)],
        ["academico", (r) => formatPoints(r.academic)], ["estaciones", (r) => formatPoints(r.stations)], ["fragmentos", (r) => r.fragments],
        ["retos_resueltos", (r) => r.solved], ["sin_pistas", (r) => r.solved_without_hints], ["integrantes", (r) => r.members]]],
      ["retos", data.challenges, [
        ["equipo", (r) => r.team], ["tipo", (r) => r.kind], ["estacion", (r) => r.station], ["variante", (r) => r.variant],
        ["estado", (r) => r.status], ["pistas", (r) => r.hints], ["intentos", (r) => r.attempts], ["factor", (r) => r.factor],
        ["abierto", (r) => r.opened_at], ["cerrado", (r) => r.closed_at], ["segundos", (r) => (r.seconds === null ? "" : Number(r.seconds).toFixed(2))]]],
      ["intentos", data.attempts, [
        ["equipo", (r) => r.team], ["tipo", (r) => r.kind], ["estacion", (r) => r.station], ["respuesta", (r) => r.value],
        ["correcta", (r) => (r.correct ? "sí" : "no")], ["hora", (r) => r.created_at]]],
      ["eventos", data.events, [
        ["equipo", (r) => r.team], ["evento", (r) => r.type], ["detalle", (r) => r.detail], ["hora", (r) => r.created_at]]],
    ];
    for (const [name, rows, cols] of files) {
      const csv = toCSV(rows ?? [], cols.map(([label, value]) => ({ label, value })));
      const link = h("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: `${slug}-${name}.csv` });
      document.body.append(link);
      link.click();
      link.remove();
      await sleep(400);
    }
  } catch (error) {
    await confirmDialog("No se pudieron descargar los datos", errorText(error), "Entendido");
  }
});

// Proyector ------------------------------------------------------------------------------

let projKey = "";
function renderProjector() {
  const data = state;
  document.title = `${data.title} | Proyector`;
  $("proj-title").textContent = data.title;
  const notice = $("proj-notice");
  notice.hidden = !data.notice;
  notice.textContent = data.notice ?? "";
  const showScores = data.phase === "finished" || data.show_ranking;
  const key = JSON.stringify([data.phase, data.room, showScores,
    data.teams.map((t) => [t.claimed, t.online, t.stage, t.fragments, t.score?.total, t.score?.rank])]);
  tickClocks();
  if (key === projKey) return;
  projKey = key;
  const body = $("proj-body");
  if (data.phase === "lobby") body.replaceChildren(projectorLobby(data));
  else if (data.phase === "finished") body.replaceChildren(projectorRanking(data));
  else body.replaceChildren(projectorBoard(data, showScores));
}

function projectorLobby(data) {
  const qr = h("img", { class: "proj-qr", alt: "Código QR para que cada equipo entre a la sala", width: 360, height: 360 });
  if (data.room) drawQR(qr, buildLink(new URL("./", location.href).toString(), "", data.session, "r", data.room), 10);
  return h("div", { class: "proj-lobby" },
    h("div", { class: "proj-story" },
      ...rich(data.story, "p", "proj-story-text"),
      h("ul", { class: "proj-joined" }, data.teams.map((t) => h("li", { class: t.claimed ? "in" : "", style: `--team:${teamColor(t.color)}` },
        h("span", { class: "team-symbol" }, t.symbol),
        h("span", {}, t.name),
        h("small", {}, t.claimed ? "Conectado" : "Esperando"))))),
    h("figure", { class: "proj-join" }, qr, h("figcaption", {}, "Un celular por equipo: escaneen y elijan su equipo")));
}

function projectorBoard(data, showScores) {
  const total = data.station_count;
  const board = h("div", { class: "proj-board" }, data.teams.map((t) => h("article", {
    class: `proj-team stage-${t.stage}`, style: `--team:${teamColor(t.color)}`,
  },
  h("span", { class: "team-symbol big" }, t.symbol),
  h("h2", {}, t.name),
  h("div", { class: "proj-slots", role: "img", "aria-label": `${t.fragments} de ${total} fragmentos` },
    Array.from({ length: total }, (_, i) => h("span", { class: i < t.fragments ? "on" : "" }))),
  h("p", { class: "proj-stage" }, STAGES[t.stage]?.public ?? ""),
  showScores && t.score ? h("p", { class: "proj-points" }, `${formatPoints(t.score.total)} pts`) : null)));
  if (data.phase === "paused") {
    return h("div", { class: "proj-paused-wrap" }, board, h("p", { class: "proj-paused" }, "Pausa"));
  }
  if (data.phase === "recall") {
    return h("div", {}, h("p", { class: "proj-recall" }, "Todos los equipos: regresen al salón"), board);
  }
  return board;
}

function projectorRanking(data) {
  const rows = [...data.teams].sort((a, b) => (a.score?.rank ?? 99) - (b.score?.rank ?? 99));
  return h("ol", { class: "proj-ranking" }, rows.map((t) => h("li", { style: `--team:${teamColor(t.color)}`, class: t.score?.rank === 1 ? "first" : "" },
    h("span", { class: "rank" }, `${t.score?.rank ?? "—"}.º`),
    h("span", { class: "team-symbol" }, t.symbol),
    h("span", { class: "rank-name" }, t.name),
    h("span", { class: "rank-detail" }, `${t.fragments} fragmento${t.fragments === 1 ? "" : "s"} · ${t.score?.solved ?? 0} reto${t.score?.solved === 1 ? "" : "s"} resuelto${t.score?.solved === 1 ? "" : "s"} · ${t.score?.clean ?? 0} sin pistas`),
    h("span", { class: "rank-points" }, `${formatPoints(t.score?.total)} pts`))));
}

// Arranque ---------------------------------------------------------------------------------

function boot() {
  const incoming = parseHash(location.hash);
  const view = new URLSearchParams(location.search).get("view");
  if (incoming?.role === "room") return startJoin(incoming);
  if (incoming?.role === "admin") {
    const admin = { session: incoming.session, token: incoming.token };
    store.set(KEYS.admin, admin);
    return start("admin", admin);
  }
  if (incoming?.role === "projector") {
    const projector = { session: incoming.session, token: incoming.token };
    store.set(KEYS.projector, projector);
    return start("projector", projector);
  }
  if (view === "equipo" && store.get(KEYS.team)) return start("team", store.get(KEYS.team));
  if (view === "docente" && store.get(KEYS.admin)) return start("admin", store.get(KEYS.admin));
  if (view === "proyector" && store.get(KEYS.projector)) return start("projector", store.get(KEYS.projector));
  showEntry();
}

boot();
