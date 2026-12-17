// Ejecutar con: node --test apps/math-quest/tests/logic.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  normalizeAnswer, normalizeCode, toggleSign, splitMath, parseHash, buildLink, rolesFor,
  formatPoints, formatClock, summarizeConfig, toCSV, teamColor, describeEvent,
} from "../logic.js";

test("respuestas enteras: signo tipográfico, espacios y formato inválido", () => {
  assert.equal(normalizeAnswer("integer", " −30 "), "-30");
  assert.equal(normalizeAnswer("integer", "+ 12"), "+12");
  assert.equal(normalizeAnswer("integer", "0"), "0");
  assert.equal(normalizeAnswer("integer", "3.5"), null);
  assert.equal(normalizeAnswer("integer", "2+2"), null);
  assert.equal(normalizeAnswer("integer", ""), null);
});

test("respuestas de palabra: acentos, minúsculas y números", () => {
  assert.equal(normalizeAnswer("word", "  méta "), "META");
  assert.equal(normalizeAnswer("word", "r o c a"), "ROCA");
  assert.equal(normalizeAnswer("word", "12 5 5 18"), null);
});

test("códigos de llegada y cambio de signo", () => {
  assert.equal(normalizeCode(" ab1-cd "), "AB1CD");
  assert.equal(toggleSign("30"), "-30");
  assert.equal(toggleSign("−30"), "30");
  assert.equal(toggleSign("+4"), "-4");
});

test("separa texto y LaTeX", () => {
  assert.deepEqual(splitMath("Si $f(x) = x^2$, calcula $f'(3)$."), [
    { math: false, text: "Si " }, { math: true, text: "f(x) = x^2" },
    { math: false, text: ", calcula " }, { math: true, text: "f'(3)" }, { math: false, text: "." },
  ]);
  assert.deepEqual(splitMath("Sin fórmulas"), [{ math: false, text: "Sin fórmulas" }]);
});

test("enlaces con credenciales en el fragmento", () => {
  const session = "6f1c1d0e-6b8a-4c55-9a1b-0d3c2b1a0f9e";
  const token = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
  const link = buildLink("https://millan13.github.io/MateVI/apps/math-quest/", "", session, "r", token);
  assert.ok(!new URL(link).search, "sin parámetros de consulta");
  assert.deepEqual(parseHash(new URL(link).hash), { session, role: "room", token });
  assert.equal(parseHash("#s=no&r=uuid"), null);
  const proj = buildLink("https://x.test/a/", "proyector", session, "p", token);
  assert.equal(new URL(proj).searchParams.get("view"), "proyector");
  assert.equal(parseHash(new URL(proj).hash).role, "projector");
});

test("los roles rotan una posición en cada estación", () => {
  const members = ["Ana", "Beto", "Caro", "Dani"];
  const first = rolesFor(members, 0).map((r) => r.role);
  const second = rolesFor(members, 1).map((r) => r.role);
  assert.deepEqual(first, ["Analista", "Calculista", "Verificador", "Explorador"]);
  assert.deepEqual(second, ["Calculista", "Verificador", "Explorador", "Analista"]);
  assert.equal(rolesFor(["A", "B", "C", "D", "E"], 0)[4].role, "Coordinador");
  assert.deepEqual(rolesFor([], 2), []);
});

test("formatos con dos decimales y reloj", () => {
  assert.equal(formatPoints(97.789473), "97.79");
  assert.equal(formatPoints(0), "0.00");
  assert.equal(formatPoints("x"), "—");
  assert.equal(formatClock(61_000), "01:01");
  assert.equal(formatClock(3_725_000), "1:02:05");
});

test("colores de equipo con nombres en español", () => {
  assert.equal(teamColor("Ámbar"), "#b86e00");
  assert.equal(teamColor("azul"), "#2563ff");
  assert.equal(teamColor("#123abc"), "#123abc");
  assert.equal(teamColor("desconocido"), "#2563ff");
});

test("la configuración de ejemplo pasa la revisión del cliente", () => {
  const example = JSON.parse(readFileSync(new URL("../config.example.json", import.meta.url), "utf8"));
  const info = summarizeConfig(example);
  assert.equal(info.ok, true, info.problems.join("; "));
  const broken = structuredClone(example);
  broken.stations[1].code = broken.stations[0].code;
  assert.equal(summarizeConfig(broken).ok, false);
});

test("CSV con BOM, comillas y comas", () => {
  const csv = toCSV([{ a: 'dijo "hola"', b: "x,y" }], [{ label: "a", value: (r) => r.a }, { label: "b", value: (r) => r.b }]);
  assert.equal(csv, '﻿a,b\n"dijo ""hola""","x,y"\n');
});

test("describe eventos en español", () => {
  const names = { BIB: "Biblioteca" };
  assert.equal(describeEvent({ type: "arrival_validated", team: "Euler", detail: { station: "BIB" } }, names), "Euler llegó a Biblioteca");
  assert.equal(describeEvent({ type: "challenge_closed", team: "Gauss", detail: { kind: "station", station: "BIB", status: "solved", hints: 2 } }, names),
    "Gauss resolvió el reto de Biblioteca con 2 pistas");
});

test("lugares: sinónimos, acentos, artículos y faltas de ortografía", async () => {
  const { matchPlace, normalizePlace } = await import("../logic.js");
  const stations = [
    { id: "BIB", name: "Biblioteca", places: ["biblio", "sala de lectura", "library", "librería"] },
    { id: "DIR", name: "Dirección", places: ["oficina del director", "rectoría"] },
    { id: "PAT", name: "Patio de preparatoria", places: ["patio", "patio de prepa"] },
    { id: "LAB", name: "Laboratorio", places: ["lab", "laboratorio de química"] },
    { id: "CAN", name: "Cancha", places: ["canchas", "cancha de futbol"] },
  ];
  assert.equal(normalizePlace("  La BIBLIOTECA!! "), "biblioteca");
  for (const guess of ["Biblioteca", "la biblioteca", "bibloteca", "viblioteca", "BIBLIO", "sala de lectura",
    "vamos a la biblioteca", "libreria", "la bibliotec"]) {
    assert.equal(matchPlace(guess, stations, "BIB"), "ok", guess);
  }
  assert.equal(matchPlace("direcion", stations, "DIR"), "ok");
  assert.equal(matchPlace("la oficina del directo", stations, "DIR"), "ok");
  assert.equal(matchPlace("rectoria", stations, "DIR"), "ok");
  assert.equal(matchPlace("el patio de la prepa", stations, "PAT"), "ok");
  assert.equal(matchPlace("laboratorio de quimica", stations, "LAB"), "ok");
  assert.equal(matchPlace("lab", stations, "LAB"), "ok");
  assert.equal(matchPlace("las canchas", stations, "CAN"), "ok");
  // Otro destino del rally, varios lugares o algo que no está en el rally.
  assert.equal(matchPlace("cancha", stations, "BIB"), "other");
  assert.equal(matchPlace("biblioteca o cancha", stations, "BIB"), "multiple");
  assert.equal(matchPlace("cafetería", stations, "BIB"), "no");
  assert.equal(matchPlace("baño", stations, "LAB"), "no");
  assert.equal(matchPlace("lap", stations, "LAB"), "no");
  assert.equal(matchPlace("   ", stations, "BIB"), "empty");
});

test("integrantes: espacios, vacíos, repetidos y máximo", async () => {
  const { normalizeMembers } = await import("../logic.js");
  assert.deepEqual(normalizeMembers(["  Ana  López ", "", "ana lópez", "Luis"]), ["Ana López", "Luis"]);
  assert.equal(normalizeMembers(Array.from({ length: 12 }, (_, i) => `A${i}`)).length, 8);
});

test("cifrados de navegación: marcador, códigos y decodificación", async () => {
  const { parseCipher, cipherCode, decodeCipher } = await import("../logic.js");
  assert.deepEqual(parseCipher("[cifrado: Polibio]\nDescifren\n1. $2+2$"), { cipher: "polibio", prompt: "Descifren\n1. $2+2$" });
  assert.deepEqual(parseCipher("Descifren"), { cipher: "a1z26", prompt: "Descifren" });
  assert.equal(parseCipher("[cifrado: otro]\nX").cipher, "a1z26");
  const word = (cipher, w) => [...w].map((l) => cipherCode(cipher, l));
  assert.deepEqual(word("polibio", "JAZMIN"), [24, 11, 55, 32, 24, 33]);
  assert.deepEqual(word("teclado", "QUEST"), [72, 82, 32, 74, 81]);
  assert.deepEqual(word("a1z26", "MATE"), [13, 1, 20, 5]);
  assert.deepEqual(word("espejo", "AZ"), [26, 1]);
  assert.equal(cipherCode("polibio", "J"), 24);
  assert.equal(cipherCode("polibio", "Z"), 55);
  assert.equal(decodeCipher("teclado", [72, 82, 32, 74, 81]), "QUEST");
  assert.equal(decodeCipher("polibio", [24, 11, 55, 32, 24, 33]), "IAZMIN");
  assert.equal(decodeCipher("espejo", [26, 1]), "AZ");
});

test("densidad del cartel: las fracciones cuentan como renglones altos", async () => {
  const { posterDensity } = await import("../logic.js");
  assert.equal(posterDensity("Estante secreto\n6 libros de matemáticas\n4 libros de historia"), "");
  assert.equal(posterDensity("Datos\n$f(x) = \\dfrac{x^2 - 16}{x - 4}$\n$g(x) = \\dfrac{\\sqrt{x + 5} - 3}{x - 4}$\n$h(x) = \\dfrac{6x^2 + x}{2x^2 - 7}$\nNota final $\\frac{0}{0}$"), "compact");
  assert.equal(posterDensity("Datos\n$f(x) = x^3 - 6x^2$\n$g(x) = 4\\sqrt{x}$\nNota"), "dense");
});
