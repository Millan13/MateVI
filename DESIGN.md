---
name: MateVI
description: Galería clara de actividades de matemáticas y estadística, con simuladores y torneos Math Duel.
colors:
  bg: "#f5f6f8"
  surface: "#ffffff"
  surface-2: "#eef1f5"
  border: "#e2e6ec"
  border-strong: "#c9d0da"
  ink: "#0d1726"
  ink-hover: "#24324a"
  muted: "#536072"
  accent: "#2459d6"
  accent-strong: "#1d4fc4"
  accent-soft: "#e8efff"
  success: "#127a52"
  success-soft: "#e3f6ec"
  warning: "#8a5a00"
  warning-soft: "#fff4dc"
  danger: "#b42318"
  danger-soft: "#fdecea"
  violet: "#5b45d6"
  violet-soft: "#f0ecff"
  tint-calculo: "#eaf1ff"
  line-calculo: "#2459d6"
  tint-algebra: "#e6f6ee"
  line-algebra: "#148a5b"
  tint-estadistica: "#fdf3e1"
  line-estadistica: "#b86e00"
  tint-juegos: "#f0ecff"
  line-juegos: "#5b45d6"
  plot-grid: "#e8ecf2"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(2.2rem, 4.6vw, 3.4rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(1.9rem, 3.4vw, 2.6rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  subtitle:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"ss01\""
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 600
    lineHeight: 1.2
  meta:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 400
    lineHeight: 1.5
  numeric:
    fontFamily: "Geist, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(2.2rem, 7vw, 3.6rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\""
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  gutter: "clamp(16px, 4vw, 32px)"
  page-width: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.ink-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  button-accent-hover:
    backgroundColor: "{colors.accent-strong}"
  button-disabled:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "6px 8px 6px 16px"
    height: "40px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
  chip-count:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "1px 7px"
  nav-link:
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "0 14px"
    height: "36px"
  nav-link-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "44px"
  activity-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px 18px 18px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "clamp(16px, 2.6vw, 24px)"
  readout:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  control-output:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-strong}"
    rounded: "6px"
    padding: "1px 8px"
  phase-pill:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-strong}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  clock:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.numeric}"
    rounded: "{rounded.md}"
    padding: "6px 20px"
  report-metric:
    backgroundColor: "{colors.bg}"
    rounded: "{rounded.md}"
    padding: "14px 16px"
---

# Design System: MateVI

## Overview

**Creative North Star: "La galería clara"**

MateVI es una biblioteca luminosa de actividades: fondo gris azulado muy claro, superficies blancas con borde de 1 px y esquinas de 16 px, y una sola familia tipográfica (Geist) con numerales tabulares. Cada actividad se reconoce por su propia gráfica matemática, dibujada en SVG sobre el tinte pálido de su materia. La interfaz se aparta para que lo único con color sea la matemática y la acción.

La densidad es de herramienta de clase: todo el catálogo visible sin acordeones, filtros en chips con conteo y búsqueda con atajo de teclado. El negro tinta marca lo seleccionado y la acción principal; el azul MateVI es el único acento de acción secundaria, foco y selección en formularios. La profundidad es casi plana: borde a reposo y una sombra difusa solo al pasar el cursor sobre una tarjeta.

Este sistema sustituye por completo al mundo neobrutalista anterior (sombras desplazadas duras, contornos gruesos, tipografía de cartel, catálogo en acordeones). Nada de ese vocabulario se reutiliza.

**Key Characteristics:**
- Superficies blancas sobre gris claro, borde de 1 px, radios de 8, 12 y 16 px y píldoras.
- Una familia: Geist, pesos 400 a 700, numerales tabulares en toda cifra.
- Tinta para lo principal y lo seleccionado; azul MateVI para acento, foco y progreso.
- Cuatro tintes de materia (Cálculo, Álgebra y trigonometría, Estadística, Juegos) que solo viven en miniaturas, iconos y puntos.
- Miniaturas SVG dibujadas que muestran el contenido real de cada actividad.

## Colors

Neutros fríos casi blancos, un azul de acción y cuatro tintes pálidos de materia; el color con saturación se reserva para acción, estado y gráficas.

### Primary
- **Tinta MateVI** (ink): texto principal, botón principal, chip y enlace de navegación seleccionados, reloj de ronda. Contraste 17.98:1 sobre blanco y 16.63:1 sobre el fondo. Al pasar el cursor el botón cambia a **Tinta suave** (ink-hover, 12.88:1 con texto blanco).
- **Azul MateVI** (accent): enlaces, anillo de foco, botón de acento, deslizadores, casillas, barras de progreso y opción de respuesta marcada. 6.04:1 sobre blanco y con texto blanco. **Azul profundo** (accent-strong) es su estado hover y el color de texto sobre **Azul niebla** (accent-soft, 6.14:1): lecturas de control, píldora de fase, puntos en clasificación.

### Secondary
- **Verde logro** (success / success-soft): punto de "Piloto", estado en línea, premio ganador, respuesta correcta, mensaje de respuesta enviada. Texto sobre su fondo 4.75:1.
- **Ámbar aviso** (warning / warning-soft): insignia "Por recuperar", aviso de conexión, límite de temas. 5.43:1.
- **Rojo error** (danger / danger-soft): resultado incorrecto en tablas de alumno. 5.75:1.

### Tertiary: tintes de materia
Cada materia tiene un par **tinte** (fondo pálido) y **línea** (trazo):
- **Cálculo**: tint-calculo con line-calculo (el mismo azul MateVI, 5.33:1 sobre su tinte).
- **Álgebra y trigonometría**: tint-algebra con line-algebra (3.90:1).
- **Estadística**: tint-estadistica con line-estadistica (3.62:1).
- **Juegos** (Varias materias): tint-juegos con line-juegos (5.55:1).

Se aplican con las clases de tono (`tone-calculo`, `tone-algebra`, `tone-estadistica`, `tone-juegos`), que definen `--tint` y `--line` para el componente. Las líneas de Álgebra y Estadística superan 3:1 (gráficos e iconos) pero no 4.5:1: nunca se usan como color de texto.

### Neutral
- **Fondo galería** (bg): fondo de página, hover de filas y enlaces rápidos, métricas de reporte, enunciados.
- **Blanco superficie** (surface): paneles, tarjetas, campos, chips.
- **Gris placa** (surface-2): lecturas de simulador, conteos en chips, pistas de barras, botón deshabilitado.
- **Borde** (border) y **Borde firme** (border-strong): separadores y contornos a reposo; el firme marca hover, campos y elementos abiertos.
- **Gris texto** (muted): texto secundario, metadatos, migas. 6.39:1 sobre blanco, 5.91:1 sobre el fondo, 5.64:1 sobre gris placa.
- **Rejilla de gráfica** (plot-grid): rejilla de los lienzos de simulador.

### Named Rules
**La Regla de la Tinta Seleccionada.** Lo seleccionado (chip, enlace de navegación actual, modo de resultados) se pinta en tinta con texto blanco, no en azul. El azul queda para acento, foco y progreso.

**La Regla del Tinte Confinado.** Los tintes de materia solo aparecen en miniaturas, marcas de icono y el punto de materia de la línea de metadatos. Nunca tiñen paneles, botones o fondos de página.

## Typography

**Display Font:** Geist (con ui-sans-serif, system-ui, -apple-system, Segoe UI)
**Body Font:** Geist, la misma familia
**Label/Mono Font:** ninguna aparte; las cifras usan Geist con `font-variant-numeric: tabular-nums`

**Character:** Una sola voz neutra y precisa, con tracking negativo en títulos y el conjunto estilístico `ss01` activo en todo el cuerpo. La jerarquía sale del tamaño y el peso, no de cambiar de familia.

### Hierarchy
- **Display** (650, clamp(2.2rem, 4.6vw, 3.4rem), 1.1, -0.035em): solo el título de introducción del portal.
- **Headline** (650, clamp(1.9rem, 3.4vw, 2.6rem), 1.1): `h1` de cada página interior. La sala de Math Duel lo reduce a clamp(1.6rem, 3vw, 2.2rem).
- **Title** (650, 1.4rem, 1.2): `h2` de sección; el catálogo lo sube a 1.6rem y los paneles de Math Duel usan 1.25 a 1.35rem.
- **Subtitle** (600, 1.08rem, 1.3): títulos de tarjeta y `h3`.
- **Body** (400, 1rem, 1.55): texto corriente; el párrafo de entrada (`page-lede`) va en gris a 1.02rem con máximo 62ch.
- **Label** (600, 0.92rem, 1.2): botones, chips, leyendas de formulario.
- **Meta** (400 a 500, 0.84 a 0.9rem): migas, metadatos de tarjeta, ayudas de campo, notas de reporte.
- **Numeric** (700, hasta clamp(2.2rem, 7vw, 3.6rem), tabulares): reloj de ronda, valores de métricas (clamp(1.4rem, 2.6vw, 1.85rem)), puntos de premio (1.4 a 1.7rem).

### Named Rules
**La Regla de una Familia.** Toda la interfaz compartida usa Geist. No se agrega fuente de display, serif ni monoespaciada para dar carácter.

**La Regla de las Cifras Alineadas.** Todo número que cambia o se compara (conteos, salidas de control, relojes, puntos, tablas, métricas) usa numerales tabulares, y las estadísticas se muestran con dos decimales.

## Layout

Contenedor centrado de 1240 px como máximo, con margen lateral fluido clamp(16px, 4vw, 32px) y aire inferior de 64 px. El encabezado es pegajoso, de 68 px, con fondo del color de página al 90 % y desenfoque; `scroll-padding-top` de 84 px evita que tape los anclajes.

- **Portal:** introducción en dos columnas (1.25fr texto, accesos rápidos a la derecha), luego cabecera del catálogo con búsqueda, fila de chips, conteo de resultados y cuadrícula `auto-fill` de tarjetas de 290 px mínimo con separación de 20 px. A 860 px la introducción se apila; a 520 px los chips pasan a una fila con desplazamiento horizontal a sangre.
- **Páginas interiores:** migas, cabecera de página (título y entrada a la izquierda, acciones alineadas abajo a la derecha) y contenido.
- **Simulador:** rejilla de dos columnas, controles de 260 a 330 px y escenario flexible, separadas 16 px; se apila a 860 px. Las gráficas dobles usan dos columnas iguales que se apilan a 520 px.
- **Math Duel:** entrada en dos paneles (0.8fr alumno, 1.2fr docente) que se apila a 760 px; el panel del alumno es pegajoso en escritorio. La sala ordena sus bloques en columna y, desde 920 px, pone ronda y clasificación lado a lado.
- **Ritmo:** separaciones de 8, 12, 16, 20 y 24 px; los paneles respiran con clamp(16px, 2.6vw, 24px).

## Elevation & Depth

Sistema plano con borde: todo reposa sobre su borde de 1 px y la jerarquía se da por tono (fondo, blanco, gris placa). La sombra aparece solo como respuesta a una interacción, y siempre difusa y desplazada hacia abajo con desenfoque, nunca dura.

### Shadow Vocabulary
- **Elevación hover** (`box-shadow: 0 10px 28px -14px rgb(13 23 38 / .28)`): tarjeta de actividad al pasar el cursor, junto con subir 2 px.
- **Insignia** (`box-shadow: 0 1px 2px rgb(13 23 38 / .12)`): separa la insignia de estado de la miniatura.
- **Anillo de campo** (`box-shadow: 0 0 0 3px rgb(36 89 214 / .22)`): foco de campos de texto.

### Named Rules
**La Regla del Reposo Plano.** A reposo nada tiene sombra salvo la insignia sobre la miniatura. La elevación es una respuesta al cursor, no decoración.

## Shapes

Esquinas suaves en tres pasos: 16 px para contenedores grandes (paneles, tarjetas, accesos rápidos, estado vacío), 12 px para bloques internos (lecturas, métricas, enunciados, opciones de respuesta, lienzos), 8 px para campos y filas pequeñas. Todo lo que se pulsa y no es un campo es una píldora (999 px): botones, chips, navegación, píldora de fase, conteos, barras de progreso. Las marcas de icono son cuadrados de 40 px con radio de 10 px. Las miniaturas usan proporción 16:10 y quedan recortadas por la tarjeta.

## Components

### Encabezado y navegación en píldora
- Rejilla de tres columnas: marca a la izquierda (logo en cuadro blanco de 34 px con borde y radio de 9 px, nombre en 700), navegación al centro y acción a la derecha (botón principal "Entrar a un torneo" en el portal).
- La navegación es una cápsula blanca con borde y relleno de 4 px; cada enlace es una píldora de 36 px en gris texto, con fondo gris placa al hover y tinta con texto blanco cuando lleva `aria-current="page"`.
- A 720 px desaparece la acción; a 520 px solo queda el logo y los enlaces se compactan.

### Migas
- Lista ordenada en gris texto a 0.88rem, separada por "/" en borde firme. El último elemento lleva `aria-current="page"` en tinta y peso 500. Toda página interior la incluye.

### Botones
- **Forma:** píldora, alto mínimo 44 px, relleno 10 por 18 px, etiqueta 600.
- **Principal:** tinta con texto blanco; hover en tinta suave; `:active` escala a 0.98.
- **Secundario** (`secondary`, `btn-secondary`): blanco con borde firme y texto tinta; hover lleva el borde a tinta.
- **Acento** (`btn-accent`): azul MateVI con texto blanco; hover azul profundo.
- **Deshabilitado:** gris placa, texto gris, borde firme, cursor bloqueado.
- Los iconos dentro de botones son SVG de trazo (`.icon`, 1.1em, trazo 1.8, `currentColor`).

### Chips de filtro con conteo
- Píldora blanca de 40 px con borde, etiqueta 500 y una cápsula de conteo en gris placa con numerales tabulares.
- Seleccionado (`aria-pressed="true"`): tinta con texto blanco; el conteo pasa a blanco sobre blanco al 16 %.
- El grupo lleva `role="group"` y nombre; el conteo total se anuncia en un `role="status"` con `aria-live="polite"`.

### Búsqueda con atajo "/"
- Campo en píldora blanca de hasta 320 px, lupa SVG a la izquierda y una tecla `kbd` "/" a la derecha (22 px, borde firme, radio 6 px). La pista se oculta al enfocar, al escribir y en pantallas táctiles.
- "/" enfoca la búsqueda desde cualquier lugar fuera de un campo; Escape la vacía.

### Tarjeta de actividad
- **Anatomía:** miniatura SVG 16:10 con borde inferior, insignia de estado opcional arriba a la izquierda, cuerpo con título (subtitle), descripción en gris a 0.93rem y línea de metadatos al fondo: punto de materia de 8 px en su color de línea, nombre de la materia y tipo ("Simulador" o "Juego") separados por "·".
- **Insignias:** píldora blanca 0.78rem/600. "Piloto" lleva un punto verde; "Por recuperar" usa ámbar aviso; "Enlace externo" va en blanco y la tarjeta se describe con una nota oculta.
- **Hover:** borde firme, elevación hover, sube 2 px y la miniatura escala a 1.035 en 0.45 s.
- Toda la tarjeta es un solo enlace.

### Miniaturas de actividad (firma)
Cada miniatura es un SVG de 320 por 200 generado en `assets/previews.js`: fondo del tinte de la materia, rejilla de 20 px en el color de línea al 9 %, ejes en tinta al 35 % y la gráfica de la actividad en `var(--line)` (banda ε–δ, secantes, círculo unitario, nube de puntos con recta). Etiquetas en Geist 600 a 700.

Para agregar una actividad:
1. Añade una entrada en `activities` de `assets/catalog.js` con `slug`, `art`, `name`, `section` (`juegos` o `simulaciones`), `subject` (`calculo`, `algebra`, `estadistica` o `varias`), `description` y `status` opcional.
2. Añade en `drawings` de `assets/previews.js` una función con la misma clave que `art`. Usa `space([x0, x1, y0, y1])` para mapear coordenadas y sus ayudas `axis`, `dot`, `ring` y `label`; traza con `var(--line)` y `var(--tint)` para heredar la materia.
3. Dibuja el contenido real de la actividad, no un símbolo genérico. Sin clave, la miniatura queda solo con tinte y rejilla.

### Accesos rápidos
- Lista blanca de 16 px de radio con filas de 72 px separadas por borde: marca de icono teñida (40 px, `tone-*`), título 600 con una línea en gris y flecha SVG que se desplaza 3 px al hover. Fondo de galería al hover. En móvil se compactan a 52 px y ocultan la línea secundaria.

### Paneles
- Blanco, borde de 1 px, radio 16 px, relleno clamp(16px, 2.6vw, 24px), separación vertical de 16 px. Es el contenedor de controles, escenarios, formularios y salas.
- **Estado vacío:** mismo radio con borde discontinuo firme, mensaje en tinta, ayuda en gris y botón secundario "Ver todas".

### Formularios y pasos
- **Campos:** 44 px de alto, borde firme, radio 8 px; hover a un gris intermedio; foco con borde azul y anillo de campo. Etiquetas 500.
- **Pasos** (`fieldset.form-step`): sin caja; cada paso cierra con borde inferior y su `legend` va en 600 a 1rem.
- **Ayuda desplegable:** `details` con un chevrón dibujado en CSS que gira 90 grados al abrir.
- **Banco de temas:** grupos `details` blancos con radio 12 px, conteo en píldora gris y casillas en filas; la fila marcada toma azul niebla.
- **Opciones de respuesta:** filas de 52 px con borde firme y radio 12 px; la marcada lleva borde y anillo azul de 1 px sobre azul niebla.

### Laboratorio de simulador
- Panel de controles: cada control es etiqueta y `output` en una fila, con el deslizador debajo. El `output` es una placa de azul niebla con texto azul profundo, 600 y tabulares; muestra tantos decimales como el paso del deslizador.
- Escenario: lienzo de clamp(230px, 45vw, 360px) con radio 12 px, dibujado con `assets/plot.js` (rejilla plot-grid, curva y puntos en azul MateVI, marcas en pasos de 1, 2 o 5), y debajo una lectura (`readout`) en gris placa con numerales tabulares y dos decimales.
- Cada lienzo lleva `role="img"` y una descripción en `aria-label`.

### Sala de Math Duel
- **Píldora de fase:** azul niebla con texto azul profundo y un punto de 7 px del mismo color; se oculta vacía.
- **Reloj:** bloque tinta con texto blanco, 700 tabular, radio 12 px.
- **Enunciado:** caja en fondo galería con borde y radio 12 px, desplazable en horizontal para fórmulas anchas.
- **Filas de premio:** borde y radio 8 px; el ganador en verde logro con puntos a 1.7rem, el crédito parcial en azul niebla, el resto en blanco.
- **Clasificación:** lista numerada con divisores; cada fila tiene nombre, puntos en azul profundo y un medidor de 10 px en píldora (pista gris placa, relleno azul) que anima de los puntos previos a los nuevos en 0.5 s.
- **Lista de asistencia:** filas con nombre 600, estado con punto de 8 px (verde en línea, ámbar desconectado, borde firme por defecto) y botón compacto de 36 px.
- **Avisos:** caja azul niebla para avisos y ámbar para el estado de conexión.

### Reportes e historial
- **Métricas:** rejilla de tarjetas en fondo galería con radio 12 px; etiqueta en gris 500 y valor 700 tabular.
- **Barras de resultado:** pista de 10 px en píldora con segmentos de 2 px de separación: correcto en verde logro, incorrecto en coral, omitido rayado gris. Lleva leyenda de cuadros de 12 px.
- **Tablas:** dentro de un contenedor desplazable con borde y radio 8 px; cifras alineadas a la derecha y tabulares, primera columna a la izquierda, encabezado pegajoso en gris 0.82rem/600, filas con divisor y hover en fondo galería.
- **Selector de vista:** cápsula blanca con botones transparentes; el activo es tinta con texto blanco, igual que la navegación.
- **Enlaces de reporte:** píldoras blancas de 34 px con borde.

## Do's and Don'ts

### Do:
- **Do** usa los tokens de `assets/site.css` (`var(--ink)`, `var(--accent)`, `var(--radius-lg)`…) en vez de valores literales.
- **Do** marca lo seleccionado en tinta con texto blanco y deja el azul MateVI para acento, foco y progreso.
- **Do** da a cada actividad nueva una miniatura SVG dibujada con su tinte de materia, mostrando su contenido real.
- **Do** usa numerales tabulares en toda cifra y muestra estadísticas con dos decimales.
- **Do** dibuja los iconos como SVG de trazo con `currentColor` y `aria-hidden="true"`.
- **Do** mantén superficies blancas con borde de 1 px y radios de 16, 12 u 8 px; píldora para lo pulsable.
- **Do** incluye migas y el encabezado compartido en toda página interior.

### Don't:
- **Don't** uses sombras desplazadas duras, contornos gruesos de tinta ni fondos de cuadrícula de tablero; pertenecen al mundo neobrutalista reemplazado.
- **Don't** escondas el catálogo detrás de acordeones; todas las actividades se ven de inmediato.
- **Don't** uses glifos, emojis ni caracteres tipográficos como iconos.
- **Don't** agregues otra familia tipográfica; Geist es la única.
- **Don't** pongas etiquetas sobre los títulos (eyebrows o kickers) en mayúsculas espaciadas.
- **Don't** uses las líneas de Álgebra o Estadística como color de texto; no alcanzan 4.5:1.
- **Don't** tiñas paneles, botones o fondos con los tintes de materia.

### Accesibilidad
- El foco siempre es visible: contorno de 2 px en azul MateVI con 2 px de separación; en campos, borde azul más anillo de 3 px. Filas de lista usan separación negativa para no recortarse.
- Con `prefers-reduced-motion: reduce` se anulan transiciones y animaciones; la animación del medidor solo existe con `no-preference`.
- Áreas táctiles de 44 px en botones y campos (36 a 40 px solo en controles secundarios compactos).
- Estado con ARIA real: `aria-current="page"` en navegación y migas, `aria-pressed` en chips y selector de vista, `role="status"` con `aria-live="polite"` para conteos, `aria-describedby` para la nota de enlace externo, `role="img"` con descripción en lienzos.
- Enlace "Saltar al contenido" visible al enfocar y `scroll-padding-top` que respeta el encabezado pegajoso.
