---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["actividad/index.html","apps/math-duel/index.html","apps/math-duel/results.html","apps/math-quest/index.html"]
---

Scope: toda la plataforma. Portal (index.html), fichas de actividad (actividad/), simuladores con site.css, Math Duel (entrada, sala, resultados, reporte, historial) y Math Quest (entrada, equipo, monitor, proyector). Modo: Operate (catálogo y herramienta de clase). Prioridad del usuario (2026-12-13): «dejar muy listos Math Duel y Math Quest».
Audiencia y tarea: alumnos en celular encuentran una actividad, leen su ficha y la abren o entran a un torneo; el docente crea, conduce y analiza torneos y rallies en computadora y proyector.
Restricciones: HTML/CSS/JS estático, rutas relativas, IDs y lógica de Math Duel y Math Quest intactos (el usuario autorizó reorganizar pantallas), sin datos privados. Piloto de Math Quest el 2026-12-16.
Decisiones del usuario: alcance «Todo, sin límites»; portadas «Capturas reales»; «Sí, la tarjeta abre la ficha» (2026-12-12). Vista previa v2 aprobada salvo el fondo; fondo elegido D = malla 3D de C con la tangente que sigue al cursor de A, solo en la portada; simuladores y juegos con el mismo fondo claro quieto (2026-12-13).

## Direction contract

THESIS: Porcelana y bisel. Una plataforma minimalista a escala grande donde la matemática se mueve: titular enorme de dos tonos, las herramientas de clase como objetos oscuros con degradado y capturas reales, y cada actividad con su ficha. Rechaza la cuadrícula plana de tarjetas blancas pequeñas y los dibujos pálidos.

OWN-WORLD: Fondo porcelana #f4f4f6, superficies blancas, tinta #111114 en botones píldora y lo seleccionado. Bordes con degradado tipo bisel (blanco a #d9d9df) en tarjetas y marcos; en objetos oscuros, filo de luz blanca al 34 %. Degradados profundos por materia (cálculo azul noche, álgebra verde bosque, estadística ámbar tostado, juegos violeta; Math Quest bronce). Radios 32, 24, 16 y píldora. Azul #2459d6 solo para foco, enlaces y progreso. Geist, numerales tabulares.

STORY: El alumno ve Math Duel y Math Quest como piezas destacadas, entra con un botón, o baja a la galería, filtra por materia, abre la ficha y la actividad. El docente crea torneo o rally desde las mismas piezas y conduce la sala en un tablero oscuro legible desde el fondo del salón.

FIRST VIEWPORT: Encabezado translúcido con logotipo, navegación en píldora al centro y «Entrar a un torneo». Centrado, titular de hasta 6rem «Explora, juega y analiza.» en tinta y «Matemáticas en movimiento.» en gris, párrafo y dos acciones. Debajo, una malla 3D de f(x,y) en azul, verde y ámbar ondula en lienzo; un corte de la malla en tinta lleva un punto con su tangente punteada y la pendiente «m = …» que siguen al cursor (en táctil recorre solo). La malla asoma dentro de la primera pantalla y las dos piezas oscuras destacadas empiezan a subir por el borde inferior.

FORM: Galería y ficha de producto inspiradas en HorizonX, en registro Apple: escala grande, pocas piezas, bordes con luz. seed: none (pinned). Palabras del usuario: «colores elegantes, minimalista estilo Apple, jugar con bordes» y «Vamonos con la malla de C con la tangente que sigue al cursor de A». Gesto firma: la tangente viva sobre la malla. Movimiento: la malla ondula y la tangente sigue al cursor; las capturas de las tarjetas se desplazan 3 % al pasar el cursor; nada más se anima al entrar; con movimiento reducido la malla queda quieta.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
