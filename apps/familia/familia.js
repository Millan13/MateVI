/**
 * Maratón familiar: tele (proyección), conductor (celular) y equipos (un celular por equipo).
 *
 * El estado vive en Supabase (esquema `familia`) y cada pantalla lo consulta cada 1.5 s.
 * El rol lo define el enlace:
 *   #j=<juego>&t=<tele>&h=<conductor>  computadora: proyecta y controla. Pinta el estado de la tele
 *                                      (sin respuestas ocultas) y manda las acciones como conductor.
 *   #j=<juego>&t=<token>               conductor desde un celular
 *   #j=<juego>&c=<codigo> un equipo que entra por el QR
 */
import { rpc, isConnectionError } from "../math-duel/rpc.js?v=conexion-1";

const app = document.getElementById("app");
const noticeBox = document.getElementById("notice");
const EMOJIS = ["🦁", "🐼", "🦊", "🐸", "🐙", "🦄", "🐯", "🦜"];
const LETTERS = "ABCD";
const POLL_MS = 1500;

let session = null; // { game, token, host? }
let state = null;
let painted = "";
let moment = ""; // Paso ya animado, para no repetir animaciones al repintar.
const barWidths = new Map(); // Ancho anterior de cada barra, para animar desde ahí.
let timer = 0;
let qrLibrary = null;
let intro = 0; // Portada de la tele antes del QR: 0 bienvenida, 1 cómo jugar, 2 QR.
let lang = "es"; // Idioma de la portada.
let rounds = null; // Rondas disponibles; solo las entrega la vista de conductor.

/** Crea un nodo: h("button", { class: "x", onclick }, hijos...). El texto nunca se interpreta como HTML. */
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child != null && child !== false));
  return node;
}

const notice = (message = "") => {
  noticeBox.textContent = message;
  noticeBox.hidden = !message;
};

const stored = (key, value) => {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* navegación privada */ }
  return null;
};

const link = (params) => `${location.origin}${location.pathname}#${new URLSearchParams(params)}`;

/** Consulta el estado o ejecuta una acción, y vuelve a programar la consulta. */
async function act(action = "state", value = null) {
  if (!session) return;
  clearTimeout(timer);
  const current = session;
  const call = (token, name, input) => rpc("fm_action", { p_game: current.game, p_token: token, p_action: name, p_value: input });
  try {
    if (current.host && (action !== "state" || !rounds)) rounds = (await call(current.host, action, value)).rounds;
    const data = await call(current.token, current.host ? "state" : action, current.host ? null : value);
    if (current !== session) return;
    state = data;
    notice();
    render();
  } catch (error) {
    notice(isConnectionError(error) ? "Sin conexión. Reintentando…" : error.message);
  }
  clearTimeout(timer);
  timer = setTimeout(act, POLL_MS);
}

/** Acciones de avance: llevan el paso actual para que un doble toque no salte preguntas. */
const step = (action) => act(action, `${state.pos}.${state.turn}.${state.phase}`);

// ---------- Portada: crear o retomar un juego ----------

/** Convierte el texto de preguntas familiares (bloques separados por línea en blanco) al formato del banco. */
function parseFamily(text) {
  return text.split(/\n\s*\n/).map((block) => block.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length).map(([prompt, ...lines]) => {
      const right = lines.filter((line) => line.startsWith("*"));
      if (lines.length < 2 || lines.length > 4 || right.length !== 1) {
        throw new Error(`«${prompt}»: escribe de 2 a 4 opciones y marca una con *.`);
      }
      const clean = (line) => line.replace(/^\*\s*/, "");
      return { type: "choice", round: "Cultura familiar", prompt, options: lines.map(clean), answer: clean(right[0]) };
    });
}

function home() {
  const key = h("input", { type: "password", required: true, autocomplete: "off", id: "key" });
  const family = h("textarea", { id: "family", rows: 9, placeholder: "¿Quién quemó el pavo en 2019?\n* El tío Pepe\nLa abuela\nMiguel\n\n¿Dónde fue la primera Navidad juntos?\n* Puebla\nToluca" });
  family.value = stored("fm:family") ?? "";
  family.addEventListener("input", () => stored("fm:family", family.value));
  const list = h("div", { class: "games" });
  const submit = h("button", { class: "btn-accent" }, "Crear juego");

  const open = (game, token, host) => { location.hash = new URLSearchParams({ j: game, t: token, ...(host && { h: host }) }); };
  const form = h("form", {
    class: "panel",
    onsubmit: async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const data = await rpc("fm_create", { p_setup: key.value.trim(), p_title: "Maratón familiar", p_extra: parseFamily(family.value) }, 20000);
        open(data.id, data.screen, data.host);
      } catch (error) {
        notice(error.message);
        submit.disabled = false;
      }
    },
  },
    h("h1", {}, "Maratón familiar"),
    h("label", { for: "key" }, "Clave docente"), key,
    h("button", {
      type: "button", class: "secondary",
      onclick: async () => {
        try {
          const games = await rpc("fm_games", { p_setup: key.value.trim() });
          notice();
          list.replaceChildren(...games.slice(0, 5).map((g) => h("div", { class: "game-row" },
            h("strong", {}, g.title),
            h("button", { type: "button", onclick: () => open(g.id, g.screen, g.host) }, "Tele con controles"),
            h("button", { type: "button", class: "secondary", onclick: () => open(g.id, g.host) }, "Control en celular"))));
          if (!games.length) list.textContent = "Todavía no hay juegos.";
        } catch (error) {
          notice(error.message);
        }
      },
    }, "Retomar un juego"),
    list,
    h("details", {}, h("summary", {}, "Agregar preguntas familiares (entran como Cultura familiar)"),
      h("label", { for: "family" }, "Pregunta, luego de 2 a 4 opciones. Marca la correcta con *. Deja una línea en blanco entre preguntas."), family),
    submit);
  app.replaceChildren(form);
}

// ---------- Entrada de un equipo ----------

function join(game, code) {
  const saved = stored(`fm:team:${game}`);
  if (saved) return start({ game, token: saved });
  const request = stored(`fm:req:${game}`) ?? crypto.randomUUID();
  stored(`fm:req:${game}`, request);
  let emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
  const name = h("input", { id: "name", required: true, maxlength: 24, autocomplete: "off", placeholder: "Los Capibaras" });
  const picker = h("div", { class: "emoji-picker" }, EMOJIS.map((e) => h("button", {
    type: "button", class: "secondary", "aria-pressed": String(e === emoji),
    onclick: (event) => {
      emoji = e;
      for (const b of picker.children) b.setAttribute("aria-pressed", String(b === event.currentTarget));
    },
  }, e)));
  app.replaceChildren(h("form", {
    class: "panel",
    onsubmit: async (event) => {
      event.preventDefault();
      try {
        const { token } = await rpc("fm_join", { p_game: game, p_code: code, p_name: name.value, p_emoji: emoji, p_request: request }, 15000);
        stored(`fm:team:${game}`, token);
        notice();
        start({ game, token });
      } catch (error) {
        notice(error.message);
      }
    },
  }, h("h1", {}, "Su equipo"), h("label", { for: "name" }, "Nombre"), name, picker, h("button", { class: "btn-accent" }, "¡Entrar!")));
}

// ---------- Piezas compartidas ----------

const sorted = () => [...state.teams].sort((a, b) => b.score - a.score);

/** Lugar de un equipo; los empates comparten lugar. */
const place = (team) => 1 + state.teams.filter((t) => t.score > team.score).length;

/** Carrera de equipos: una barra por equipo, ordenadas por puntos. */
function race() {
  const best = Math.max(1, ...state.teams.map((t) => t.score));
  return h("section", { class: "race", "aria-label": "Marcador" },
    h("h3", {}, state.phase === "finished" ? "Marcador final" : "Así va la carrera"),
    h("ol", {}, sorted().map((t) => {
      const width = Math.max(0, (t.score / best) * 100);
      const bar = h("i", { style: `width:${width}%` });
      const before = barWidths.get(t.id) ?? 0;
      if (before !== width && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        bar.animate([{ width: `${before}%` }, { width: `${width}%` }], { duration: 900, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
      barWidths.set(t.id, width);
      const gained = state.phase === "reveal" && t.points > 0;
      return h("li", { class: t.id === state.me ? "mine" : "" },
        h("span", { class: "who" }, h("span", { class: "emoji" }, t.emoji), h("span", { class: "name" }, t.name),
          place(t) === 1 && t.score > 0 && h("span", { title: "Va ganando" }, "👑")),
        h("span", { class: "track" }, bar),
        h("b", {}, String(t.score)),
        h("small", { class: gained ? "gain" : "" }, gained ? `+${t.points}`
          : state.phase === "question" ? (t.answered ? "✅ listo" : "🤔") : ""));
    })));
}

function options(question) {
  return h("ul", { class: "options" }, question.options.map((option, i) => {
    const picked = state.phase === "reveal" ? state.teams.filter((t) => t.value === option) : [];
    const mark = state.phase === "reveal" ? (option === question.answer ? "right" : "wrong") : "";
    return h("li", { class: mark }, h("span", { class: "letter" }, LETTERS[i]), h("span", {}, option),
      h("span", { class: "picked" }, picked.map((t) => h("span", { title: t.name }, t.emoji))));
  }));
}

const board = (question) => h("ol", { class: "board" }, question.board.map((row, i) => (row
  ? h("li", { class: "open" }, h("span", {}, row.t), h("b", {}, String(row.p)))
  : h("li", {}, h("span", { class: "number" }, String(i + 1))))));

const teamAnswers = () => h("ul", { class: "answers" }, state.teams.map((t) => h("li", { class: t.correct ? "right" : "wrong" },
  h("span", {}, `${t.emoji} ${t.name}`), h("span", {}, t.value ?? "sin respuesta"), h("b", {}, `+${t.points ?? 0}`))));

/** Encabezado y contenido de la pregunta actual (tele y conductor). */
function stage() {
  const q = state.question;
  return [
    h("p", { class: "round" }, `${q.round} · ${state.pos + 1} de ${state.total}`),
    h("h2", { class: "prompt" }, q.prompt),
    q.type === "choice" ? options(q) : board(q),
    state.phase === "reveal" && q.fact && h("p", { class: "fact" }, `💡 ${q.fact}`),
  ];
}

function podium() {
  const ranking = sorted();
  const winners = ranking.filter((t) => t.score === ranking[0]?.score);
  const confetti = h("div", { class: "confetti", "aria-hidden": "true" }, Array.from({ length: 60 }, (_, i) =>
    h("i", { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 12) / 5}s` })));
  return [
    confetti,
    h("h1", { class: "winner" }, winners.length > 1 ? "🏆 ¡Empate!" : "🏆 ¡Ganadores!"),
    h("p", { class: "winner-names" }, winners.map((t) => `${t.emoji} ${t.name}`).join(" y ")),
    race(),
  ];
}

// ---------- Controles de conducción ----------

const button = (label, onclick, kind = "btn-accent") => h("button", { type: "button", class: kind, onclick }, label);

/** Botones para avanzar según la fase. */
function controls() {
  const q = state.question;
  const list = [];
  if (state.phase === "lobby") list.push(button("Empezar el juego", () => step("start")));
  if (state.phase === "question") list.push(button("Revelar respuesta", () => step("reveal")));
  if (state.phase === "reveal") {
    if (q.type === "feud" && !state.showAll) {
      list.push(button("Otra vuelta (vuelven a contestar)", () => step("again"), "secondary"));
      list.push(button("Destapar todo el tablero", () => step("show_all"), "secondary"));
    }
    list.push(button(state.pos + 1 === state.total ? "Ver ganadores" : "Siguiente pregunta", () => step("next")));
  }
  return h("div", { class: "controls" }, list);
}

/** Puntos por equipo. La corrección de filas solo aparece si las filas ya están descubiertas en esta pantalla. */
function teamControls() {
  const q = state.question;
  const assign = (team) => {
    const select = h("select", { "aria-label": `Fila de ${team.name}`, onchange: () => act("assign", `${team.id}:${select.value}`) },
      h("option", { value: -1 }, "No está en el tablero"),
      q.board.map((row, i) => h("option", { value: i }, `${row.t} (${row.p})`)));
    select.value = String(team.match ?? -1);
    return select;
  };
  const canAssign = state.phase === "reveal" && q.type === "feud" && q.board.every(Boolean);

  return h("ul", { class: "host-teams" }, state.teams.map((t) => h("li", {},
    h("span", {}, `${t.online ? "🟢" : "⚪"} ${t.emoji} ${t.name}: ${t.score}`),
    state.phase === "question" && h("span", {}, t.answered ? "✅" : "…"),
    state.phase === "reveal" && h("em", {}, t.value ?? "sin respuesta"),
    canAssign && t.value != null && assign(t),
    h("span", { class: "adjust" },
      button("−50", () => act("adjust", `${t.id}:-50`), "secondary"),
      button("+50", () => act("adjust", `${t.id}:50`), "secondary"),
      state.phase === "lobby" && button("Quitar", () => act("remove", t.id), "secondary")))));
}

const jumps = () => rounds && [
  rounds.filter((r, i) => r.round !== "Cultura familiar" && rounds.findIndex((x) => x.round === r.round) === i).map((r) => button(r.round, () => confirm(`¿Ir a «${r.round}»?`) && act("jump", String(r.pos)), "secondary")),
  button("Terminar el juego", () => confirm("¿Terminar ya?") && act("finish"), "secondary"),
];

// ---------- Tele ----------

async function qrImage(url) {
  qrLibrary ??= (await import("../math-duel/vendor/qrcode-2.0.4.mjs")).default;
  const qr = qrLibrary(0, "M");
  qr.addData(url);
  qr.make();
  return h("img", { src: qr.createDataURL(8), alt: "QR para entrar al juego", class: "qr" });
}

/** Textos de la portada en español y portugués. Las preguntas del juego siguen en español. */
const WELCOME = {
  es: {
    title: "¡Bienvenida, familia!",
    letter: ["Gracias por venir desde Monterrey y desde Sorocaba, Brasil. A veces nos separan muchos kilómetros, pero hoy estamos juntos, y eso nos llena el corazón.",
      "Están en su casa. ¡Y ahora sí, a ver quién gana!"],
    other: "🇧🇷 Ver em português",
    how: "¿Cómo se juega?",
    cards: [["🌎", "Cultura general", "Un poco de todo, también de Brasil"], ["💬", "100 mexicanos dijeron", "Adivina lo que diría la gente"]],
    steps: ["Formen equipos de grandes y chicos. Un celular por equipo.",
      "Escaneen el código QR y pónganle nombre a su equipo.",
      "Habrá preguntas para los niños: ¡déjenlos contestar!",
      "En Cultura general, acertar vale 100 puntos y el más rápido se lleva 5 extra. En 100 mexicanos ganan solo los puntos del tablero."],
    next: "¿Cómo se juega? ➜", qr: "Mostrar código QR ➜", back: "← Regresar",
  },
  pt: {
    title: "Sejam bem-vindos, família!",
    letter: ["Obrigado por virem de Monterrey e de Sorocaba, no Brasil. Às vezes muitos quilômetros nos separam, mas hoje estamos juntos, e isso enche o nosso coração.",
      "Sintam-se em casa. E agora, vamos ver quem ganha!"],
    other: "🇲🇽 Ver en español",
    how: "Como se joga?",
    cards: [["🌎", "Cultura geral", "Um pouco de tudo, também do Brasil"], ["💬", "100 mexicanos disseram", "Adivinhe o que as pessoas diriam"]],
    steps: ["Formem equipes de adultos e crianças. Um celular por equipe.",
      "Escaneiem o código QR e deem um nome à equipe.",
      "Haverá perguntas para as crianças: deixem elas responderem! As perguntas estão em espanhol.",
      "Em Cultura geral, cada acerto vale 100 pontos e o mais rápido ganha 5 extras. Em 100 mexicanos, valem só os pontos do painel."],
    next: "Como se joga? ➜", qr: "Mostrar o código QR ➜", back: "← Voltar",
  },
};

const repaint = () => { painted = ""; render(); };

/** Portada de la tele: carta de bienvenida y, después, rondas e instrucciones. */
function welcome() {
  const text = WELCOME[lang];
  const go = (step) => () => { intro = step; repaint(); };
  const translate = button(text.other, () => { lang = lang === "es" ? "pt" : "es"; repaint(); }, "secondary");
  const bunting = h("div", { class: "bunting", "aria-hidden": "true" }, Array.from({ length: 18 }, () => h("i")));

  if (intro === 0) {
    return [bunting,
      h("article", { class: "letter-card", lang },
        h("p", { class: "flags" }, "🇲🇽 💛 🇧🇷"),
        h("h1", {}, text.title),
        text.letter.map((line) => h("p", {}, line)),
        h("p", { class: "postscript" }, h("span", {}, "P.D. ¡ARRIBA EL NORTE!"), h("img", { src: "./sombrero.svg", alt: "Sombrero" }))),
      h("div", { class: "controls" }, translate, button(text.next, go(1)))];
  }
  return [bunting,
    h("h1", {}, text.how),
    h("ul", { class: "cards" }, text.cards.map(([icon, title, detail]) =>
      h("li", {}, h("span", { class: "icon-big" }, icon), h("strong", {}, title), h("span", {}, detail)))),
    h("ol", { class: "steps" }, text.steps.map((line) => h("li", {}, line))),
    h("div", { class: "controls" }, button(text.back, go(0), "secondary"), translate, button(text.qr, go(2)))];
}

function screenView() {
  const fullscreen = h("button", { class: "secondary fullscreen", onclick: () => document.documentElement.requestFullscreen?.() }, "⛶ Pantalla completa");
  const host = Boolean(session.host);
  const menu = host && h("details", { class: "menu" }, h("summary", {}, "⚙ Ajustes: puntos, rondas y equipos"), teamControls(), jumps());
  if (state.phase === "lobby" && intro < 2) return [fullscreen, ...welcome()];
  if (state.phase === "lobby") {
    const holder = h("div", { class: "qr-holder" });
    const url = link({ j: session.game, c: state.code });
    qrImage(url).then((img) => holder.replaceChildren(img));
    return [fullscreen, h("h1", {}, state.title), h("p", { class: "lede" }, "Un celular por equipo: escaneen el código"), holder,
      h("p", { class: "lede" }, `${state.teams.length} equipos listos`),
      h("ul", { class: "joined" }, state.teams.map((t) => h("li", {}, `${t.emoji} ${t.name}`))),
      host && state.teams.length > 0 && controls(),
      h("button", { class: "secondary", onclick: () => navigator.clipboard?.writeText(url) }, "Copiar enlace"),
      button("← Ver bienvenida", () => { intro = 0; repaint(); }, "secondary"), menu];
  }
  if (state.phase === "finished") return [fullscreen, ...podium(), menu];
  return [fullscreen, h("div", { class: "arena" },
    h("div", { class: "play" }, stage(), state.phase === "reveal" && state.question.type === "feud" && teamAnswers(), host && controls()),
    race()), menu];
}

// ---------- Conductor en celular ----------

function hostView() {
  const q = state.question;
  rounds = state.rounds;
  return [
    h("h1", {}, "Conductor"),
    ...(state.phase === "finished" ? podium() : q ? stage() : [h("p", {}, "Cuando entren los equipos, empieza.")]),
    q?.type === "choice" && h("p", { class: "solution" }, `Respuesta: ${q.answer}`),
    controls(),
    teamControls(),
    h("details", {}, h("summary", {}, "Saltar a una ronda o terminar"), jumps()),
  ];
}

// ---------- Equipo ----------

function teamView() {
  const me = state.teams.find((t) => t.id === state.me);
  if (!me) return [h("p", {}, "Tu equipo ya no está en el juego.")];
  const header = h("p", { class: "me" }, h("span", {}, `${me.emoji} ${me.name}`),
    h("b", {}, state.phase === "lobby" ? "Listos" : `${place(me)}.º lugar, ${me.score} pts`));
  if (state.phase === "lobby") return [header, h("h2", {}, "¡Listos! Miren la tele 📺")];
  if (state.phase === "finished") return [header, ...podium()];

  const q = state.question;
  const send = (value) => act("answer", `${state.pos}.${state.turn}|${value}`);
  let body;
  if (state.phase === "reveal") {
    body = h("div", { class: "result" }, h("p", { class: "big" }, me.correct ? "🎉" : "🙈"),
      h("h2", {}, me.points ? `+${me.points} puntos` : "Esta vez no"), h("p", {}, `Respondieron: ${me.value ?? "nada"}`));
  } else if (me.answered) {
    body = h("div", { class: "result" }, h("p", { class: "big" }, "📨"), h("h2", {}, "Respuesta enviada"), h("p", {}, me.value));
  } else if (q.type === "choice") {
    body = h("div", { class: "choices" }, q.options.map((option, i) => h("button", { class: `choice c${i}`, onclick: () => send(option) }, option)));
  } else {
    const input = h("input", { id: "answer", required: true, maxlength: 60, autocomplete: "off", "aria-label": "Su respuesta" });
    body = h("form", { onsubmit: (event) => { event.preventDefault(); if (input.value.trim()) send(input.value); } },
      input, h("button", { class: "btn-accent" }, "Enviar"));
  }
  return [header, h("p", { class: "round" }, q.round), h("h2", { class: "prompt" }, q.prompt), body, state.phase === "reveal" && race()];
}

// ---------- Arranque ----------

/** Vuelve a pintar solo si cambió algo visible, para no borrar lo que el equipo está escribiendo. */
function render() {
  const { role, teams } = state;
  const visible = role === "team"
    ? [state.phase, state.pos, state.turn, state.question, teams.find((t) => t.id === state.me),
      state.phase !== "question" && teams.map((t) => t.score)]
    : { ...state, teams: role === "host" ? teams : teams.map(({ online, ...t }) => t) };
  const key = JSON.stringify(visible);
  if (key === painted) return;
  painted = key;
  document.body.dataset.role = role;
  const view = { screen: screenView, host: hostView, team: teamView }[role];
  const now = `${state.phase}.${state.pos}.${state.turn}.${intro}`;
  app.classList.toggle("fresh", now !== moment);
  moment = now;
  const wasOpen = app.querySelector("details")?.open;
  app.replaceChildren(...view().filter(Boolean));
  if (wasOpen) app.querySelector("details")?.setAttribute("open", "");
}

function start(next) {
  clearTimeout(timer);
  session = next;
  painted = "";
  rounds = null;
  intro = 0;
  moment = "";
  barWidths.clear();
  act();
}

function route() {
  clearTimeout(timer);
  session = null;
  notice();
  const params = new URLSearchParams(location.hash.slice(1));
  const game = params.get("j");
  if (game && params.get("t")) start({ game, token: params.get("t"), host: params.get("h") });
  else if (game && params.get("c")) join(game, params.get("c"));
  else home();
}

addEventListener("hashchange", route);
// Al despertar el celular se actualiza de inmediato.
document.addEventListener("visibilitychange", () => { if (!document.hidden) act(); });
route();
