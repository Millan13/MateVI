import { preview } from "./previews.js?v=bisel-3";

// Capturas reales en assets/covers/ (ver assets/covers/README.md). Las actividades sin captura usan su miniatura dibujada.
const covers = new Set(["math-duel", "math-quest", "limites", "cuaderno-limites", "recta-tangente", "derivada-newton", "continuidad",
  "cuaderno-funciones", "cuaderno-estatura", "cuaderno-logaritmos", "trigonometria", "regresion"]);

const subjects = {
  calculo: { label: "Cálculo", tone: "calculo" },
  algebra: { label: "Álgebra y trigonometría", tone: "algebra" },
  estadistica: { label: "Estadística", tone: "estadistica" },
  varias: { label: "Varias materias", tone: "juegos" },
};

const activities = [
  { slug: "math-duel", art: "math-duel", name: "Math Duel", section: "juegos", subject: "varias",
    description: "Resuelve ejercicios en duelos uno contra uno con el QR de tu docente.", status: "Piloto" },
  { slug: "math-quest", art: "math-quest", name: "Math Quest", section: "juegos", subject: "varias",
    description: "Rally por equipos: descifren destinos del colegio, encuentren carteles y abran la bóveda.", status: "Piloto" },
  { slug: "actividad-limites", art: "actividad-limites", name: "Reto de límites en parejas", section: "juegos", subject: "calculo",
    description: "Resuelve límites en pareja con ayuda de pistas.", status: "Enlace externo" },
  { slug: "limites", art: "limites", name: "Laboratorio de límites", section: "simulaciones", subject: "calculo",
    description: "Explora la relación entre ε y δ al mover los parámetros." },
  { slug: "cuaderno-funciones", chapter: "limites", art: "cuaderno-limites", name: "Cuaderno de límites", section: "simulaciones", subject: "calculo",
    description: "Sucesiones, series, límites laterales y la definición ε–δ con gráficas y zoom." },
  { slug: "recta-tangente", art: "recta-tangente", name: "Recta tangente", section: "simulaciones", subject: "calculo",
    description: "Observa cómo cambia la pendiente a lo largo de una curva." },
  { slug: "derivada-newton", art: "derivada-newton", name: "De la secante a la tangente", section: "simulaciones", subject: "calculo",
    description: "Aproxima la derivada con rectas secantes, una gráfica de movimiento y una tabla." },
  { slug: "continuidad", art: "continuidad", name: "Continuidad", section: "simulaciones", subject: "calculo",
    description: "Compara límites laterales y detecta discontinuidades." },
  { slug: "cuaderno-funciones", chapter: "funciones", art: "cuaderno-funciones", name: "Funciones y ejemplos guiados", section: "simulaciones", subject: "algebra",
    description: "Procesa entradas y construye diagramas, pares ordenados y gráficas." },
  { slug: "cuaderno-funciones", chapter: "estatura", art: "cuaderno-estatura", name: "Función Estatura", section: "simulaciones", subject: "algebra",
    description: "Registra estaturas del grupo y observa cómo se forma una función." },
  { slug: "cuaderno-funciones", chapter: "logaritmos", art: "cuaderno-logaritmos", name: "Repaso de logaritmos", section: "simulaciones", subject: "algebra",
    description: "Prueba distintas bases, resuelve retos y compara curvas logarítmicas." },
  { slug: "trigonometria", art: "trigonometria", name: "Trigonometría", section: "simulaciones", subject: "algebra",
    description: "Conecta el círculo unitario con las ondas de seno y coseno." },
  { slug: "regresion", art: "regresion", name: "Regresión lineal", section: "simulaciones", subject: "estadistica",
    description: "Ajusta una recta a tus datos y calcula r, R² y la ecuación." },
  { slug: "actividad-anime", art: "actividad-anime", name: "Anime Analytics", section: "simulaciones", subject: "estadistica",
    description: "Estadística descriptiva con ejemplos del mundo del anime.", status: "Enlace externo" },
  { slug: "starbucks", art: "starbucks", name: "Caso Starbucks", section: "simulaciones", subject: "estadistica",
    description: "Relación entre temperatura y afluencia de clientes.", status: "Por recuperar" },
];

const filtersSpec = [
  { id: "todas", label: "Todas", test: () => true },
  { id: "juegos", label: "Juegos", test: (a) => a.section === "juegos" },
  { id: "calculo", label: "Cálculo", test: (a) => a.subject === "calculo" },
  { id: "algebra", label: "Álgebra y trigonometría", test: (a) => a.subject === "algebra" },
  { id: "estadistica", label: "Estadística", test: (a) => a.subject === "estadistica" },
];
const legacyHashes = { simulaciones: "todas", actividades: "todas", catalogo: "todas" };

const search = document.getElementById("search");
const filters = document.getElementById("filters");
const cards = document.getElementById("cards");
const count = document.getElementById("count");
const empty = document.getElementById("empty");
let selected = "todas";

function normalize(text) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function activityCard(activity) {
  const { slug, chapter, art, name, section, subject, description, status } = activity;
  const { label, tone } = subjects[subject];
  const item = element("li");
  const link = element("a", "", `tile bezel tone-${tone}`);
  link.href = `apps/${slug}/${chapter ? `?seccion=${encodeURIComponent(chapter)}` : ""}`;
  if (status === "Enlace externo") link.setAttribute("aria-describedby", "external-note");

  const screen = element("div", "", "tile-screen");
  if (covers.has(art)) {
    const img = element("img");
    img.src = `assets/covers/${art}.webp`;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 1100;
    img.height = 722;
    screen.append(img);
  } else {
    screen.innerHTML = preview(art, tone);
  }
  if (status) screen.append(element("span", status, `tile-badge badge-${normalize(status).replace(/\s+/g, "-")}`));

  const body = element("div", "", "tile-body");
  const meta = element("span", "", "tile-meta");
  const dot = element("i");
  dot.setAttribute("aria-hidden", "true");
  meta.append(dot, element("span", `${label} · ${section === "juegos" ? "Juego" : "Simulador"}`));
  const go = element("span", "", "tile-go");
  go.setAttribute("aria-hidden", "true");
  go.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  body.append(element("h3", name), element("p", description), meta, go);
  link.append(screen, body);
  item.append(link);
  return item;
}

function matchesQuery(activity, query) {
  const { name, description, subject, status = "", section } = activity;
  return normalize(`${name} ${description} ${subjects[subject].label} ${status} ${section}`).includes(query);
}

function render() {
  const query = normalize(search.value);
  const filter = filtersSpec.find(({ id }) => id === selected);
  const matches = activities.filter((activity) => filter.test(activity) && matchesQuery(activity, query));
  cards.replaceChildren(...matches.map(activityCard));
  const scope = selected === "todas" ? "" : ` en ${filter.label}`;
  count.textContent = `${matches.length === 1 ? "1 actividad" : `${matches.length} actividades`}${scope}${query ? ` para «${search.value.trim()}»` : ""}`;
  empty.hidden = matches.length > 0;
  for (const chip of filters.querySelectorAll("button")) {
    const spec = filtersSpec.find(({ id }) => id === chip.dataset.filter);
    chip.querySelector(".n").textContent = activities.filter((a) => spec.test(a) && matchesQuery(a, query)).length;
  }
}

function select(id, { updateHash = true } = {}) {
  selected = filtersSpec.some((spec) => spec.id === id) ? id : "todas";
  for (const chip of filters.querySelectorAll("button")) {
    chip.setAttribute("aria-pressed", String(chip.dataset.filter === selected));
  }
  if (updateHash) history.replaceState(null, "", selected === "todas" ? location.pathname + location.search : `#${selected}`);
  render();
}

for (const spec of filtersSpec) {
  const chip = element("button");
  chip.type = "button";
  chip.dataset.filter = spec.id;
  chip.append(element("span", spec.label), " ", element("span", "", "n"));
  chip.addEventListener("click", () => select(spec.id));
  filters.append(chip);
}

function openLinked() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (!hash) return select("todas", { updateHash: false });
  const id = legacyHashes[hash] ?? hash;
  if (filtersSpec.some((spec) => spec.id === id)) {
    select(id, { updateHash: false });
    document.getElementById("catalogo").scrollIntoView();
  }
}

document.getElementById("clear-filters").addEventListener("click", () => {
  search.value = "";
  select("todas");
  search.focus();
});
search.addEventListener("input", render);
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && search.value) {
    search.value = "";
    render();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.closest("input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  search.focus();
});
window.addEventListener("hashchange", openLinked);
openLinked();
