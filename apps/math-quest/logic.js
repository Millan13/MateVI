// Funciones puras de Math Quest. El servidor decide progreso y puntaje; aquí solo se presenta.

export const STAGES = {
  lobby: { team: "Esperando el inicio", public: "Esperando inicio" },
  navigation: { team: "Descifren el destino", public: "Descifrando" },
  travelling: { team: "Busquen el cartel", public: "En camino" },
  station: { team: "Resuelvan el reto", public: "En estación" },
  returning: { team: "Regresen al salón", public: "Regresando" },
  final: { team: "Abran la bóveda", public: "Reto final" },
  finished: { team: "Rally terminado", public: "Terminó" },
};

export const PHASES = {
  lobby: "Sala abierta",
  active: "En curso",
  paused: "En pausa",
  recall: "Regreso al salón",
  finished: "Terminado",
};

const TEAM_COLORS = {
  azul: "#2563ff",
  rojo: "#d93a3f",
  verde: "#0b8a66",
  morado: "#6d4cff",
  ambar: "#b86e00",
  naranja: "#b54708",
  rosa: "#c11574",
  turquesa: "#0e7490",
  gris: "#475467",
  negro: "#0d1726",
};

export function stripAccents(text) {
  return String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function teamColor(name) {
  const key = stripAccents(name).toLowerCase().trim();
  if (/^#[0-9a-f]{6}$/i.test(key)) return key;
  return TEAM_COLORS[key] ?? "#2563ff";
}

const ROLE_NAMES = ["Analista", "Calculista", "Verificador", "Explorador", "Coordinador"];
export const ROLE_HELP = {
  Analista: "interpreta el problema y propone el camino",
  Calculista: "hace las operaciones",
  Verificador: "comprueba el resultado antes de enviarlo",
  Explorador: "lleva el celular y busca el cartel",
  Coordinador: "cuida el tiempo y que todos participen",
  Apoyo: "ayuda donde haga falta",
};

// Rota los roles en cada estación: la etapa k desplaza la asignación k lugares.
export function rolesFor(members, step) {
  const list = (members ?? []).filter(Boolean);
  if (!list.length) return [];
  const roles = list.map((_, i) => ROLE_NAMES[i] ?? "Apoyo");
  return list.map((name, i) => ({ name, role: roles[(i + step) % roles.length] }));
}

export function formatPoints(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPercent(value) {
  return `${Math.round(Number(value) * 100)} %`;
}

export function formatClock(ms) {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function minutesSince(iso, now) {
  if (!iso) return null;
  return Math.max(0, (now - Date.parse(iso)) / 60000);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUUID = (value) => UUID.test(String(value ?? ""));

// Lee las credenciales del fragmento #s=…&r=… (sala), &a=… (docente) o &p=… (proyector).
export function parseHash(hash) {
  const params = new URLSearchParams(String(hash ?? "").replace(/^#/, ""));
  const session = params.get("s");
  if (!isUUID(session)) return null;
  for (const [key, role] of [["a", "admin"], ["p", "projector"], ["r", "room"]]) {
    const token = params.get(key);
    if (isUUID(token)) return { session: session.toLowerCase(), role, token: token.toLowerCase() };
  }
  return null;
}

export function buildLink(base, view, session, key, token) {
  const url = new URL(base);
  url.search = view ? `?view=${view}` : "";
  url.hash = new URLSearchParams({ s: session, [key]: token }).toString();
  return url.toString();
}

export function normalizeCode(value) {
  return stripAccents(value).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Normaliza la respuesta antes de enviarla; el servidor vuelve a validar.
export function normalizeAnswer(type, value) {
  const raw = String(value ?? "").trim();
  if (type === "integer") {
    const compact = raw.replace(/[−–—]/g, "-").replace(/\s+/g, "");
    return /^[+-]?\d{1,12}$/.test(compact) ? compact : null;
  }
  const word = stripAccents(raw).toUpperCase().replace(/[^A-Z]/g, "");
  return word || null;
}

// Lugares: el equipo escribe a dónde cree que va. Se ignoran acentos, mayúsculas, artículos y
// faltas leves de ortografía. El servidor aplica la misma regla (math_quest.place_match).
const PLACE_STOPWORDS = new Set(["el", "la", "los", "las", "lo", "de", "del", "al", "a", "en", "y", "o", "u",
  "un", "una", "unos", "unas", "the", "hacia", "para", "por", "con", "su", "sus"]);
export const PLACE_MAX_ATTEMPTS = 3;

export function normalizePlace(value) {
  return stripAccents(value).toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").split(" ")
    .filter((w) => w && !PLACE_STOPWORDS.has(w)).join(" ");
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// Errores tolerados según el largo del sinónimo: «lab» exige exactitud, «biblioteca» admite 2.
export function placeTolerance(length) {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 10) return 2;
  return 3;
}

// ¿El texto menciona este sinónimo? Compara el texto completo y cada ventana de palabras del mismo largo.
export function mentionsPlace(input, alias) {
  const a = normalizePlace(alias);
  if (!input || !a) return false;
  const tol = placeTolerance(a.length);
  if (levenshtein(input, a) <= tol) return true;
  const words = input.split(" ");
  const size = a.split(" ").length;
  for (let i = 0; i + size <= words.length; i += 1) {
    if (levenshtein(words.slice(i, i + size).join(" "), a) <= tol) return true;
  }
  return false;
}

// stations: [{ id, name, places: [...] }]. Devuelve "ok", "other" (otro destino del rally),
// "multiple" (mencionan varios lugares a la vez) o "no".
export function matchPlace(value, stations, targetId) {
  const input = normalizePlace(value).slice(0, 80);
  if (!input) return "empty";
  const hits = new Set(stations.filter((s) => [s.name, ...(s.places ?? [])].some((p) => mentionsPlace(input, p))).map((s) => s.id));
  if (hits.size > 1) return "multiple";
  if (hits.has(targetId)) return "ok";
  return hits.size ? "other" : "no";
}

// Integrantes: limpia espacios, quita vacíos y repetidos. El servidor vuelve a validar.
export const MAX_MEMBERS = 8;
export function normalizeMembers(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list ?? []) {
    const name = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
    const key = stripAccents(name).toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out.slice(0, MAX_MEMBERS);
}

export function toggleSign(value) {
  const raw = String(value ?? "").trim().replace(/[−–—]/g, "-");
  if (raw.startsWith("-")) return raw.slice(1);
  if (raw.startsWith("+")) return `-${raw.slice(1)}`;
  return `-${raw}`;
}

// Cifrados de navegación. El enunciado puede empezar con una línea «[cifrado: polibio]»;
// sin ella se usa A = 1 … Z = 26. El servidor solo compara la palabra.
export const CIPHERS = {
  a1z26: { title: "Tabla A = 1 … Z = 26", how: "Cada resultado es una letra." },
  espejo: { title: "Alfabeto espejo: Z = 1 … A = 26", how: "El alfabeto va al revés: Z = 1, Y = 2… A = 26." },
  polibio: { title: "Cuadro de Polibio (fila y columna)", how: "Cada resultado tiene dos dígitos: el primero es la fila y el segundo la columna. 24 = fila 2, columna 4 = I. La I y la J comparten casilla." },
  teclado: { title: "Teclado del celular", how: "El primer dígito es la tecla y el segundo cuántas veces se presiona. 73 = tecla 7, tercera letra = R." },
};

export function parseCipher(prompt) {
  const text = String(prompt ?? "");
  const match = text.match(/^\s*\[cifrado:\s*([a-z0-9]+)\s*\]\s*\n?/i);
  if (!match) return { cipher: "a1z26", prompt: text };
  const key = stripAccents(match[1]).toLowerCase();
  return { cipher: CIPHERS[key] ? key : "a1z26", prompt: text.slice(match[0].length) };
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const KEYPAD = { 2: "ABC", 3: "DEF", 4: "GHI", 5: "JKL", 6: "MNO", 7: "PQRS", 8: "TUV", 9: "WXYZ" };

// Código numérico de cada letra según el cifrado (para tablas, hojas del docente y pruebas).
export function cipherCode(cipher, letter) {
  const L = String(letter).toUpperCase();
  const i = LETTERS.indexOf(L);
  if (i < 0) return null;
  if (cipher === "espejo") return 26 - i;
  if (cipher === "polibio") {
    const k = L === "J" ? 8 : i > 9 ? i - 1 : i;
    return (Math.floor(k / 5) + 1) * 10 + (k % 5) + 1;
  }
  if (cipher === "teclado") {
    for (const [key, group] of Object.entries(KEYPAD)) {
      const at = group.indexOf(L);
      if (at >= 0) return Number(key) * 10 + at + 1;
    }
    return null;
  }
  return i + 1;
}

export function decodeCipher(cipher, codes) {
  return codes.map((code) => {
    const n = Number(code);
    if (cipher === "teclado") return KEYPAD[Math.floor(n / 10)]?.[(n % 10) - 1] ?? "?";
    if (cipher === "polibio") {
      const r = Math.floor(n / 10), c = n % 10;
      if (r < 1 || r > 5 || c < 1 || c > 5) return "?";
      return "ABCDEFGHIKLMNOPQRSTUVWXYZ"[(r - 1) * 5 + c - 1];
    }
    if (cipher === "espejo") return LETTERS[26 - n] ?? "?";
    return LETTERS[n - 1] ?? "?";
  }).join("");
}

export const POLYBIUS_ROWS = ["ABCDE", "FGHIK", "LMNOP", "QRSTU", "VWXYZ"];
export const KEYPAD_KEYS = KEYPAD;

// Tamaño de letra del recuadro de datos del cartel. Las fracciones ocupan casi dos renglones,
// así que se cuentan aparte del largo del texto.
export function posterDensity(material) {
  const lines = String(material ?? "").split("\n").filter((line) => line.trim());
  const tall = lines.filter((line) => /\\d?frac|\\sqrt|\^/.test(line)).length;
  const rows = lines.length + 1.1 * tall + lines.reduce((sum, line) => sum + Math.floor(line.length / 70), 0);
  if (rows > 8.5) return "compact";
  if (rows > 6 || String(material ?? "").length > 220) return "dense";
  return "";
}

// Divide un texto en segmentos de texto y de LaTeX delimitados por $…$.
export function splitMath(line) {
  const parts = [];
  const pattern = /\$([^$]+)\$/g;
  let last = 0;
  for (const match of String(line).matchAll(pattern)) {
    if (match.index > last) parts.push({ math: false, text: line.slice(last, match.index) });
    parts.push({ math: true, text: match[1] });
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push({ math: false, text: line.slice(last) });
  return parts;
}

// Revisión amable antes de enviar la configuración; el servidor aplica la validación definitiva.
export function summarizeConfig(config) {
  const problems = [];
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { ok: false, problems: ["El archivo no contiene un objeto JSON."] };
  }
  const teams = Array.isArray(config.teams) ? config.teams : [];
  const stations = Array.isArray(config.stations) ? config.stations : [];
  if (!config.title) problems.push("Falta el título.");
  if (teams.length < 2 || teams.length > 8) problems.push("Configura entre 2 y 8 equipos.");
  if (stations.length < 1 || stations.length > 8) problems.push("Configura entre 1 y 8 estaciones.");
  const codes = [...stations.map((s) => normalizeCode(s?.code)), normalizeCode(config.final?.code)];
  if (new Set(codes).size !== codes.length) problems.push("Los códigos de llegada deben ser distintos.");
  stations.forEach((s, i) => {
    const label = s?.name || s?.id || `Estación ${i + 1}`;
    if (!s?.navigation?.variants?.length) problems.push(`${label}: falta la navegación.`);
    if (!s?.challenge?.variants?.length) problems.push(`${label}: falta el reto.`);
    if (!/^[0-9]$/.test(String(s?.fragment ?? ""))) problems.push(`${label}: el fragmento debe ser un dígito.`);
    if (!Array.isArray(s?.navigation?.places) || !s.navigation.places.length) {
      problems.push(`${label}: sin sinónimos del lugar (navigation.places); solo se aceptará «${s?.name ?? ""}».`);
    }
    const variants = s?.challenge?.variants?.length ?? 0;
    if (variants && variants < teams.length) {
      problems.push(`${label}: tiene ${variants} variantes para ${teams.length} equipos; dos equipos compartirán reto.`);
    }
  });
  if (!config.final?.variants?.length) problems.push("Falta el reto final.");
  const blocking = problems.filter((p) => !p.includes("compartirán") && !p.includes("solo se aceptará"));
  return {
    ok: blocking.length === 0,
    problems,
    title: config.title,
    teams: teams.length,
    stations: stations.length,
  };
}

export function toCSV(rows, columns) {
  const escape = (value) => {
    if (value === null || value === undefined) return "";
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(c.value(row))).join(","));
  return `﻿${[header, ...body].join("\n")}\n`;
}

const EVENT_TEXT = {
  session_created: () => "Se creó la sala",
  session_started: () => "Comenzó el rally",
  session_paused: () => "Rally en pausa",
  session_resumed: () => "Rally reanudado",
  session_recalled: () => "Se pidió regresar al salón",
  session_finished: () => "Rally terminado",
  team_joined: () => "entró a la sala",
  device_released: () => "liberó su celular",
  navigation_assigned: (d, names) => `va hacia ${names[d.station] ?? d.station}${d.teams_already_there ? " (otro equipo ya va)" : ""}`,
  challenge_closed: (d, names) => {
    const what = d.kind === "navigation" ? "descifró el destino" : d.kind === "final" ? "terminó el reto final" : `resolvió el reto de ${names[d.station] ?? d.station}`;
    if (d.status === "solved") return d.hints ? `${what} con ${d.hints} pista${d.hints === 1 ? "" : "s"}` : `${what} sin pistas`;
    if (d.status === "exhausted") return `agotó los intentos (${d.kind === "navigation" ? "destino" : names[d.station] ?? d.station})`;
    if (d.status === "skipped") return `el docente cerró el reto (${names[d.station] ?? d.station})`;
    return "reto no alcanzado";
  },
  hint_requested: (d) => `pidió la pista ${d.level}`,
  place_revealed: (d, names) => d.auto ? `no adivinó el lugar; se le mostró ${names[d.station] ?? d.station}` : `vio el lugar de ${names[d.station] ?? d.station}`,
  place_confirmed: (d, names) => `entendió la pista: va a ${names[d.station] ?? d.station}${d.tries > 1 ? ` (${d.tries}.º intento)` : ""}`,
  place_rejected: (d) => (d.result === "other" ? "escribió otro lugar del rally" : d.result === "multiple" ? "escribió varios lugares a la vez" : "escribió un lugar que no es"),
  members_set: (d) => `registró ${d.count} integrante${d.count === 1 ? "" : "s"}`,
  arrival_validated: (d, names) => `llegó a ${names[d.station] ?? d.station}${d.by_teacher ? " (validado por el docente)" : ""}`,
  arrival_rejected: (d) => (d.matched ? "usó el código de otra estación" : "escribió un código incorrecto"),
  fragment_awarded: (d, names) => `ganó el fragmento de ${names[d.station] ?? d.station}`,
  returning: () => "regresa al salón",
  final_unlocked: () => "abrió la bóveda",
  final_completed: () => "completó el rally",
  teacher_override: () => "intervención docente",
  notice: (d) => (d.text ? `Aviso: «${d.text}»` : "Se quitó el aviso"),
};

export function describeEvent(event, stationNames = {}) {
  const fn = EVENT_TEXT[event.type];
  const text = fn ? fn(event.detail ?? {}, stationNames) : event.type;
  return event.team ? `${event.team} ${text}` : text;
}
