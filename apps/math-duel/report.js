import { schoolTopics } from "./topics.js?v=verde-1";

const integer = new Intl.NumberFormat("es-MX");
const decimal = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("es-MX", {
  style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const topicLabels = new Map([
  ["algebra", "Álgebra"], ["limites", "Límites"], ["regresion", "Regresión"],
  ["trigonometria", "Trigonometría"], ["estadistica_descriptiva", "Estadística descriptiva"],
  ...schoolTopics.flatMap(({ topics }) => topics.map(([key, label]) => [key, label])),
]);
const difficultyLabels = { base: "Base", reto: "Reto", basica: "Básica", media: "Media", alta: "Alta" };
const accentedWords = new Map([
  ["composicion", "composición"], ["comun", "común"], ["critico", "crítico"], ["criticos", "críticos"],
  ["ecuacion", "ecuación"], ["evaluacion", "evaluación"],
  ["extraccion", "extracción"], ["factorizacion", "factorización"], ["grafica", "gráfica"],
  ["igualacion", "igualación"], ["limite", "límite"], ["limites", "límites"], ["monico", "mónico"],
  ["multiplicacion", "multiplicación"], ["notacion", "notación"], ["numerica", "numérica"],
  ["racionalizacion", "racionalización"], ["raiz", "raíz"], ["rectangulo", "rectángulo"],
  ["division", "división"], ["cubica", "cúbica"], ["cubico", "cúbico"],
]);

function node(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text != null) result.textContent = text;
  return result;
}

function readable(key) {
  const text = key.split(/[_\s]+/).map((word) => accentedWords.get(word) ?? word).join(" ");
  return text.charAt(0).toLocaleUpperCase("es-MX") + text.slice(1);
}

export function topicLabel(key) {
  const topic = key?.trim();
  return topic ? topicLabels.get(topic) ?? readable(topic) : "Sin tema registrado";
}

export function subtopicLabel(key) {
  if (key === "epsilon_delta") return "Épsilon–delta";
  return key ? readable(key) : "Sin subtema registrado";
}

function difficultyLabel(key) {
  return Object.hasOwn(difficultyLabels, key) ? difficultyLabels[key] : readable(key);
}

function divide(total, count) {
  return count ? total / count : null;
}

function formatPercent(ratio) {
  return ratio == null ? "—" : percent.format(ratio);
}

export function formatTime(stats) {
  return stats.median == null ? "—" : `${decimal.format(stats.median)} s`;
}

function quantity(count, singular, plural) {
  return `${integer.format(count)} ${count === 1 ? singular : plural}`;
}

function summarize(rounds, player) {
  const results = rounds.flatMap((round) => player
    ? round.results.filter((result) => player === result.player) : round.results);
  return summarizeOutcomes(results);
}

export function summarizeOutcomes(results) {
  let correct = 0;
  let incorrect = 0;
  let skipped = 0;
  const times = [];

  for (const result of results) {
    if (result.correct === true) correct++;
    else if (result.correct === false) incorrect++;
    else skipped++;
    if (Number.isFinite(result.elapsed)) times.push(result.elapsed);
  }
  const answered = correct + incorrect;
  const scheduled = answered + skipped;
  times.sort((a, b) => a - b);
  const midpoint = (times.length - 1) / 2;
  const median = times.length ? (times[Math.floor(midpoint)] + times[Math.ceil(midpoint)]) / 2 : null;
  return { correct, incorrect, skipped, answered, scheduled, median, timed: times.length,
    accuracy: divide(correct, answered), participation: divide(answered, scheduled) };
}

function groupRounds(rounds, field, label) {
  const groups = new Map();
  for (const round of rounds) {
    const key = String(round[field] ?? "").trim();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(round);
  }
  return Array.from(groups, ([key, items]) => ({
    key, label: label(key), rounds: items, stats: summarize(items),
  }));
}

function card(title) {
  const section = node("section", "report-card");
  section.append(node("h3", "", title));
  return section;
}

function summaryCards(stats) {
  const panels = [
    ["Precisión", formatPercent(stats.accuracy), `${quantity(stats.correct, "acierto", "aciertos")} de ${quantity(stats.answered, "respuesta", "respuestas")}`],
    ["Participación", formatPercent(stats.participation), `${quantity(stats.answered, "respuesta", "respuestas")} de ${quantity(stats.scheduled, "oportunidad", "oportunidades")}`],
    ["Respuestas incorrectas", integer.format(stats.incorrect), `${quantity(stats.skipped, "oportunidad", "oportunidades")} sin responder`],
    ["Tiempo mediano", formatTime(stats), `${quantity(stats.timed, "respuesta", "respuestas")} con tiempo registrado`],
  ];

  const list = node("dl", "report-metrics");
  for (const [label, value, detail] of panels) {
    const tile = node("div", "report-metric");
    tile.append(node("dt", "", label), node("dd", "report-metric-value", value), node("dd", "report-note", detail));
    list.append(tile);
  }
  return list;
}

function highlight(label, groups, ratio, explanation) {
  const tile = node("div", "report-insight");
  const visible = groups.slice(0, 3).map(({ label }) => label).join(" · ");
  const names = groups.length > 3 ? `${visible} · y ${groups.length - 3} más` : visible;
  tile.append(node("strong", "", label), node("span", "report-insight-value", formatPercent(ratio)),
    node("span", "report-insight-names", names), node("small", "report-note", explanation));
  return tile;
}

function insights(topics) {
  const tiles = node("div", "report-insights");
  const comparable = topics.filter(({ key, stats }) => key && stats.accuracy != null);
  if (comparable.length > 1) {
    const best = comparable[0].stats.accuracy;
    const weakest = comparable.at(-1).stats.accuracy;
    if (best !== weakest) {
      tiles.append(highlight("Mayor precisión", comparable.filter(({ stats }) => stats.accuracy === best), best,
        "De las respuestas enviadas."),
      highlight("Menor precisión", comparable.filter(({ stats }) => stats.accuracy === weakest), weakest,
        "De las respuestas enviadas."));
    } else {
      tiles.append(highlight("Misma precisión", comparable, best, "Los temas con respuestas tuvieron el mismo porcentaje."));
    }
  }
  const named = topics.filter(({ key }) => key);
  if (named.length > 1) {
    const omission = ({ stats }) => divide(stats.skipped, stats.scheduled);
    const most = Math.max(...named.map(omission));
    if (most > 0) {
      tiles.append(highlight("Mayor proporción sin responder", named.filter((topic) => omission(topic) === most),
        most, "De las oportunidades programadas."));
    }
  }
  return tiles.childElementCount ? tiles : null;
}

function outcomeBar(stats) {
  const bar = node("div", "report-outcome-bar");
  bar.setAttribute("aria-hidden", "true");
  for (const [key, count] of [["correct", stats.correct], ["incorrect", stats.incorrect], ["skipped", stats.skipped]]) {
    const segment = node("span", `report-${key}`);
    segment.style.flexGrow = count;
    bar.append(segment);
  }
  return bar;
}

function outcomes(stats) {
  return `${quantity(stats.correct, "acierto", "aciertos")} · ${quantity(stats.incorrect, "error", "errores")} · ${integer.format(stats.skipped)} sin responder`;
}

function topicSection(topics) {
  const section = card("Desempeño por tema");
  section.id = "report-topics";
  section.append(node("p", "report-note", "La precisión se calcula sobre las respuestas enviadas. Las barras muestran todas las oportunidades de responder."));
  const highlights = insights(topics);
  if (highlights) section.append(highlights);

  const legend = node("ul", "report-legend");
  for (const [key, label] of [["correct", "Acierto"], ["incorrect", "Error"], ["skipped", "Sin responder"]]) {
    const entry = node("li", "", label);
    const marker = node("span", `report-${key}`);
    marker.setAttribute("aria-hidden", "true");
    entry.prepend(marker);
    legend.append(entry);
  }
  const list = node("ul", "report-bar-list");
  for (const { label, rounds, stats } of topics) {
    const item = node("li", "report-bar-item");
    const heading = node("div", "report-row");
    heading.append(node("h4", "", label), node("strong", "report-accuracy", formatPercent(stats.accuracy)));
    const scope = quantity(rounds.length, "ronda", "rondas");
    item.append(heading, outcomeBar(stats), node("p", "report-note", `${scope} · ${outcomes(stats)}`));
    if (stats.timed) {
      item.append(node("p", "report-note", `Mediana de ${formatTime(stats)} en ${quantity(stats.timed, "respuesta", "respuestas")}`));
    }
    const families = groupRounds(rounds, "subtopic", subtopicLabel);
    if (families.some(({ key }) => key)) {
      const details = node("details", "report-families");
      const rows = node("ul", "report-small-list");
      for (const family of families) {
        const familyStats = family.stats;
        const entry = node("li");
        entry.append(node("strong", "", family.label),
          node("span", "report-note", `${formatPercent(familyStats.accuracy)} de precisión · ${outcomes(familyStats)}`));
        rows.append(entry);
      }
      details.append(node("summary", "", "Ver tipos de ejercicio"), rows);
      item.append(details);
    }
    list.append(item);
  }
  section.append(legend, list);
  return section;
}

function comparisonSection(title, groups) {
  const rated = groups.filter(({ key }) => key);
  if (rated.length < 2) return null;

  const section = card(title);
  const list = node("ul", "report-bar-list");
  for (const { label, rounds: items, stats } of rated) {
    const row = node("li");
    const heading = node("div", "report-row");
    heading.append(node("h4", "", label), node("strong", "report-accuracy", formatPercent(stats.accuracy)));
    const scope = quantity(items.length, "ronda", "rondas");
    row.append(heading, outcomeBar(stats), node("p", "report-note", `${scope} · ${outcomes(stats)}`));
    list.append(row);
  }
  section.append(list);
  return section;
}

function playerSection(players, rounds, topics) {
  const section = card("Resultados por alumno");
  section.id = "report-players";
  const field = node("div", "field report-player-filter");
  const chooser = node("select");
  chooser.id = "report-topic-filter";
  const label = node("label", "", "Filtrar por tema");
  label.htmlFor = chooser.id;
  chooser.append(new Option("Todos los temas", ""));
  topics.forEach((topic, index) => chooser.append(new Option(topic.label, String(index))));
  field.append(label, chooser);

  const table = node("table", "report-table");
  const head = table.createTHead().insertRow();
  const columns = ["Alumno", "Aciertos", "Errores", "Sin responder", "Precisión", "Tiempo mediano"];
  for (const title of columns) {
    const column = node("th", "", title);
    column.scope = "col";
    head.append(column);
  }
  const body = table.createTBody();
  function update() {
    const visible = chooser.value === "" ? rounds : topics[Number(chooser.value)].rounds;
    const rows = players.map(({ id, name }) => {
      const stats = summarize(visible, id);
      const row = node("tr");
      const student = node("th", "", name);
      student.scope = "row";
      row.append(student);
      const cells = [stats.correct, stats.incorrect, stats.skipped].map((count) => integer.format(count));
      cells.push(formatPercent(stats.accuracy), formatTime(stats));
      for (const value of cells) row.append(node("td", "", value));
      return row;
    });
    body.replaceChildren(...rows);
  }
  chooser.addEventListener("change", update);
  update();

  const scroll = node("div", "report-table-scroll");
  scroll.tabIndex = 0;
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", "Tabla de resultados por alumno");
  scroll.append(table);
  if (topics.length > 1) section.append(field);
  section.append(scroll);
  return section;
}

function roundSection(rounds, renderQuestion, math) {
  const section = card("Resultados por ronda");
  section.id = "report-rounds";
  const list = node("div", "report-round-list");
  for (const round of rounds) {
    const stats = summarize([round]);
    const details = node("details", "report-round");
    const summary = node("summary");
    summary.append(node("strong", "", `Ronda ${round.number} · ${topicLabel(round.topic)}`),
      node("span", "report-round-score", `${formatPercent(stats.accuracy)} · ${quantity(stats.answered, "respuesta", "respuestas")}`));
    details.append(summary, node("p", "report-note", outcomes(stats)), outcomeBar(stats));
    if (stats.timed) {
      details.append(node("p", "report-note", `Mediana de ${formatTime(stats)} en ${quantity(stats.timed, "respuesta", "respuestas")}`));
    }
    details.addEventListener("toggle", () => {
      if (!details.open || details.dataset.loaded) return;
      details.dataset.loaded = "true";
      const context = [round.subtopic && subtopicLabel(round.subtopic), round.difficulty && difficultyLabel(round.difficulty),
        round.seconds && `${round.seconds} s disponibles`].filter(Boolean);
      if (context.length) details.append(node("p", "report-note", context.join(" · ")));
      if (round.question?.prompt) details.append(...renderQuestion(round.question, false, false));
      if (round.solution != null) {
        const correct = node("p", "round-solution", "Respuesta correcta ");
        const formula = node("span");
        math(formula, round.solution);
        correct.append(formula);
        details.append(correct);
      }
      if (round.mistakes.length) {
        const errors = node("ul", "report-small-list");
        for (const { value, count } of round.mistakes) {
          const entry = node("li", "report-mistake");
          const formula = node("span");
          math(formula, value);
          entry.append(formula, node("span", "report-note", quantity(count, "respuesta", "respuestas")));
          errors.append(entry);
        }
        details.append(node("h4", "report-mistake-title", "Respuestas incorrectas más frecuentes"), errors);
      }
    });
    list.append(details);
  }
  section.append(list);
  return section;
}

function orderedTopics(rounds) {
  return groupRounds(rounds, "topic", topicLabel).sort((a, b) =>
    (b.stats.accuracy ?? -1) - (a.stats.accuracy ?? -1) || a.label.localeCompare(b.label, "es-MX"));
}

export function renderStudentTopics(rounds) {
  const section = topicSection(orderedTopics(rounds.map((round) => ({
    topic: round.topic, subtopic: round.subtopic, results: [round],
  }))));
  section.id = "student-history-topics";
  return section;
}

export function renderTournamentReport({ players, rounds }, renderQuestion, math) {
  if (!rounds.length) return [node("p", "report-note", "El torneo no tiene rondas registradas.")];
  const stats = summarize(rounds);
  const topics = orderedTopics(rounds);
  const grades = groupRounds(rounds, "grade", (key) => `${key}.º de preparatoria`)
    .sort((a, b) => Number(a.key) - Number(b.key));
  const levels = groupRounds(rounds, "difficulty", (key) => key ? difficultyLabel(key) : "");
  const blocks = [
    summaryCards(stats), topicSection(topics), comparisonSection("Comparación por grado", grades),
    comparisonSection("Comparación por dificultad", levels),
    playerSection(players, rounds, topics), roundSection(rounds, renderQuestion, math),
  ];
  return blocks.filter(Boolean);
}
