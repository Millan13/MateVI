const activities = [
  { slug: "math-duel", name: "Math Duel", section: "juegos", category: "Competencias", symbol: "1:1", tone: "blue",
    description: "Resuelve ejercicios en duelos uno contra uno.", status: "Piloto" },
  { slug: "limites", name: "Laboratorio de límites", section: "simulaciones", category: "Cálculo", symbol: "lim", tone: "mint",
    description: "Explora la relación entre ε y δ al mover los parámetros.", status: "Simulador" },
  { slug: "cuaderno-funciones", chapter: "limites", name: "Cuaderno de límites", section: "simulaciones", category: "Cálculo", symbol: "ε–δ", tone: "mint",
    description: "Explora sucesiones, series, límites laterales y la definición ε–δ con gráficas y zoom.", status: "Simulador" },
  { slug: "recta-tangente", name: "Recta tangente", section: "simulaciones", category: "Cálculo", symbol: "f′", tone: "mint",
    description: "Observa cómo cambia la pendiente a lo largo de una curva.", status: "Simulador" },
  { slug: "derivada-newton", name: "De la secante a la tangente", section: "simulaciones", category: "Cálculo", symbol: "Δx", tone: "mint",
    description: "Simula el movimiento y aproxima la derivada con rectas secantes, una gráfica y una tabla.", status: "Simulador" },
  { slug: "cuaderno-funciones", chapter: "funciones", name: "Funciones y ejemplos guiados", section: "simulaciones", category: "Álgebra y trigonometría", symbol: "f(x)", tone: "green",
    description: "Procesa entradas y construye diagramas, pares ordenados y gráficas de funciones.", status: "Simulador" },
  { slug: "cuaderno-funciones", chapter: "estatura", name: "Función Estatura", section: "simulaciones", category: "Álgebra y trigonometría", symbol: "cm", tone: "green",
    description: "Registra estaturas desde una lista de participantes y observa cómo se forma una función.", status: "Simulador" },
  { slug: "cuaderno-funciones", chapter: "logaritmos", name: "Repaso de logaritmos", section: "simulaciones", category: "Álgebra y trigonometría", symbol: "log", tone: "green",
    description: "Prueba distintas bases, resuelve retos y compara curvas logarítmicas.", status: "Simulador" },
  { slug: "trigonometria", name: "Trigonometría", section: "simulaciones", category: "Álgebra y trigonometría", symbol: "θ", tone: "green",
    description: "Conecta el círculo unitario con las ondas de seno y coseno.", status: "Simulador" },
  { slug: "continuidad", name: "Continuidad", section: "simulaciones", category: "Cálculo", symbol: "↛", tone: "mint",
    description: "Compara límites laterales y detecta discontinuidades.", status: "Simulador" },
  { slug: "regresion", name: "Regresión lineal", section: "simulaciones", category: "Estadística", symbol: "ŷ", tone: "sky",
    description: "Ajusta una recta y explora su relación con los datos.", status: "Simulador" },
  { slug: "actividad-anime", name: "Anime Analytics", section: "simulaciones", category: "Estadística", symbol: "x̄", tone: "sky",
    description: "Actividad de estadística con ejemplos del mundo del anime.", status: "Enlace original" },
  { slug: "actividad-limites", name: "Reto de límites en parejas", section: "juegos", category: "Competencias", symbol: "ε", tone: "blue",
    description: "Resuelve límites en pareja con ayuda de pistas.", status: "Enlace original" },
  { slug: "starbucks", name: "Caso Starbucks", section: "simulaciones", category: "Estadística", symbol: "r", tone: "sky",
    description: "Caso sobre temperatura y afluencia.", status: "Material por recuperar" },
];

const search = document.getElementById("search");
const sectionButtons = [...document.querySelectorAll("[data-catalog-section]")];
const catalogOptions = document.getElementById("catalog-options");
const filters = document.getElementById("filters");
const cards = document.getElementById("cards");
const count = document.getElementById("count");
const empty = document.getElementById("empty");
const allCategories = "Todas";
let activeSection = "";
let sectionActivities = [];
let selectedCategory = allCategories;

function normalize(text) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function activityCard({ slug, chapter, name, category, tone, symbol, description, status }) {
  const item = element("li");
  const link = element("a", "", "activity-card");
  link.href = `apps/${slug}/${chapter ? `?seccion=${encodeURIComponent(chapter)}` : ""}`;
  const top = element("div", "", "activity-top");
  const mark = element("span", symbol, `activity-symbol tone-${tone}`);
  const arrow = element("span", "↗", "activity-arrow");
  mark.setAttribute("aria-hidden", "true");
  arrow.setAttribute("aria-hidden", "true");
  top.append(mark, arrow);
  link.append(top, element("p", category, "activity-category"),
    element("h3", name), element("p", description, "activity-description"));
  if (status !== "Simulador") link.append(element("span", status, "activity-status"));
  item.append(link);
  return item;
}

function render() {
  const query = normalize(search.value);
  const matches = sectionActivities.filter(({ name, category, description, status }) =>
    (selectedCategory === allCategories || selectedCategory === category) &&
    normalize(`${name} ${category} ${description} ${status}`).includes(query)
  );
  cards.replaceChildren(...matches.map(activityCard));
  count.textContent = matches.length === 1 ? "1 actividad" : `${matches.length} actividades`;
  empty.hidden = matches.length > 0;
}

function showSection(section) {
  if (section === activeSection) return;
  activeSection = section;
  for (const button of sectionButtons) {
    button.setAttribute("aria-expanded", String(button.id === section));
  }
  catalogOptions.hidden = !section;
  if (!section) return;

  catalogOptions.setAttribute("aria-labelledby", section);
  search.value = "";
  selectedCategory = allCategories;
  sectionActivities = activities.filter((activity) => activity.section === section);
  const categories = [...new Set(sectionActivities.map(({ category }) => category))];
  filters.replaceChildren();
  filters.hidden = categories.length < 2;
  if (!filters.hidden) {
    for (const category of [allCategories, ...categories]) {
      const filter = element("button", category);
      filter.type = "button";
      filter.setAttribute("aria-pressed", String(category === allCategories));
      filter.addEventListener("click", () => {
        filters.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
        selectedCategory = category;
        filter.setAttribute("aria-pressed", "true");
        render();
      });
      filters.append(filter);
    }
  }
  render();
}

for (const button of sectionButtons) {
  button.addEventListener("click", () => {
    const section = button.id === activeSection ? "" : button.id;
    showSection(section);
    history.replaceState(null, "", `#${section || "actividades"}`);
  });
}

function openLinkedSection() {
  const section = location.hash.slice(1);
  if (sectionButtons.some((button) => button.id === section)) showSection(section);
}

window.addEventListener("hashchange", openLinkedSection);
search.addEventListener("input", render);
openLinkedSection();

const heroPlot = document.getElementById("hero-plot");
const plotStyles = getComputedStyle(heroPlot);
const drawHeroPlot = () => {
  window.plot(heroPlot, [-2, 3, -2, 6], ({ curve, dot, line }) => {
    curve((x) => x * x, plotStyles.getPropertyValue("--plot-blue").trim());
    line(-2, -5, 3, 5, plotStyles.getPropertyValue("--plot-green").trim(), 3);
    dot(1, 1, plotStyles.getPropertyValue("--ink").trim());
  });
};
new ResizeObserver(drawHeroPlot).observe(heroPlot);
