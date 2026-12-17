# Math Duel

Piloto de duelos matemáticos todos contra todos. Practica la resolución con papel y lápiz y registra la exactitud y el tiempo de entrega en el servidor. Usa nombres ficticios durante el piloto.

## Ejecutar el piloto

1. Desde la raíz, ejecuta `python3 -m http.server 8000` y abre `http://localhost:8000/apps/math-duel/`.
2. Escribe el nombre del torneo y la clave docente de Supabase. Puedes escribir entre 2 y 60 participantes distintos o elegir un **Grupo precargado**, pulsar **Cargar lista** y ajustar los nombres para el torneo.
3. **Número de rondas** muestra el máximo según la lista de participantes. Puedes indicar un número menor o pulsar **Usar máximo**. Abre **4.º de preparatoria** o **6.º de preparatoria** y elige los temas. Puedes combinar grados, marcar un grado completo o usar **Seleccionar todos** y quitar los temas que quieras.
4. Copia y guarda en privado el enlace docente. Pulsa **Mostrar QR de la sala** y compártelo con el grupo. Los estudiantes escanean el mismo QR, seleccionan su nombre y entran a la sala de espera sin PIN. Para la prueba local, usa **Abrir vista de estudiante** en ventanas o perfiles separados. El QR para celulares debe apuntar a una dirección accesible para el grupo.
5. Genera los duelos. Cada participante pulsa **Estoy listo** y el docente inicia la ronda cuando todos estén listos y conectados.
6. Al terminar la ronda se muestran la solución, los puntos, el resultado del duelo y la clasificación. El docente avanza a la siguiente ronda o finaliza el torneo.
7. Al pulsar **Finalizar torneo**, la vista docente muestra **Análisis del torneo**. Guarda el enlace docente para volver al reporte del mismo juego.

El máximo de rondas es n−1 con un número par de participantes y n con un número impar. Si el docente marca ausencias, el calendario usa el menor número entre las rondas previstas y el máximo que permiten los presentes. Al elegir menos rondas se juega el principio del calendario, con rivales distintos en cada ronda.

Los grupos 4010, 4020, 4030, 6010 y 6040 se importaron como una copia de los nombres de Google Sheets. Las listas viven en `math_duel.class_rosters` y `md_class_roster` las entrega solo con una clave docente válida. Los cambios en la hoja requieren una nueva importación privada. Las ediciones en el formulario aplican al torneo que se va a crear.

La tarjeta del duelo destaca al ganador con **+1** y reconoce el segundo acierto con **+0.5**. La vista de estudiante indica cuántas rondas quedan cuando todavía puede sumar puntos. En la vista docente, **Progreso del torneo** muestra una barra por participante con los puntos acumulados al cierre de cada ronda y el número total de rondas como máximo.

El QR abre la vista de estudiante y muestra los lugares disponibles. La primera selección confirmada ocupa el lugar. Durante la sala de espera el docente puede usar **Liberar acceso** si alguien seleccionó otro nombre, y el alumno puede volver a escogerlo. La lista y las nuevas entradas por QR se cierran al generar los duelos. Los enlaces individuales quedan disponibles en el panel docente como alternativa.

La creación y el acceso de sala se reintentan una vez si se interrumpe la conexión. Si sigue sin confirmarse la creación, vuelve a pulsar **Crear torneo** en la misma pestaña y con los mismos datos. El servidor recupera el torneo de ese intento si ya lo había creado. Cuando el QR no se puede dibujar, el botón **Copiar enlace de la sala** permite compartir el mismo acceso.

La aplicación retira las credenciales de la barra de direcciones y guarda la sesión en la pestaña. El alumno conserva su lugar al recargar esa pestaña. Cerrar sesión elimina la copia local. Como elegir un nombre en el QR no verifica la identidad, el docente confirma la asistencia antes de iniciar.

**Un nombre por dispositivo.** Al elegir un nombre por QR, el navegador guarda ese lugar para la partida en `localStorage`, que comparten todas sus pestañas. Si el alumno abre otra pestaña o vuelve a escanear el QR, entra directo con el mismo nombre en lugar de ver la lista. Si dos pestañas eligen a la vez, la segunda recupera la misma reserva. Cuando el docente usa **Liberar acceso**, ese celular vuelve a la lista con el aviso «Tu acceso se liberó» y puede elegir otra vez. Límite: una ventana de incógnito u otro navegador del mismo celular empiezan sin esa memoria y todavía pueden tomar un nombre libre. Sin cuentas de usuario no hay forma confiable de impedirlo, porque en la red escolar todos los celulares comparten dirección IP. Como un nombre tomado de más deja sin lugar a otro alumno, el docente lo detecta al confirmar la asistencia y lo libera.

## Análisis del torneo

El resumen muestra precisión, participación, errores, oportunidades sin respuesta y la mediana de tiempo cuando hay tiempos registrados. **Desempeño por tema** ordena los temas por precisión y permite abrir el desglose por tipo de ejercicio. Si hay datos para comparar grados o niveles de dificultad, el reporte muestra también esas comparaciones.

En **Resultados por alumno** se puede filtrar por tema. En **Resultados por ronda** se puede abrir el reactivo, consultar la solución y ver hasta tres respuestas incorrectas frecuentes. Para opciones múltiples, el recuento agrupa las opciones del banco que se eligieron. Cada acierto cuenta una vez en el análisis académico. La clasificación conserva las reglas de puntos del duelo.

La precisión divide los aciertos entre las respuestas enviadas. La participación divide las respuestas entre las oportunidades del calendario, incluidos los retos individuales. Solo se contabilizan alumnos programados y rondas jugadas. El reporte usa los temas guardados con los reactivos y agrupa como **Sin tema registrado** los ejercicios que carecen de ese dato. Un guion indica que no hay evidencia para calcular la métrica.

La mediana mide desde el inicio de la ronda hasta la recepción del intento. El reporte muestra cuántas respuestas tienen tiempo registrado. Los torneos anteriores conservan el análisis de aciertos y participación, y ofrecen tiempos únicamente en rondas con un inicio guardado.

## Historial y avance por tema

En la portada de Math Duel, abre **Resultados** e ingresa la clave docente. Desde **Torneos finalizados** puedes abrir cada reporte con **Ver análisis**. El historial muestra los torneos asociados a la clave, incluidos los anteriores incorporados cuando el proyecto tenía una sola clave docente.

En **Avance por tema** puedes elegir un tema y, si está registrado en el banco, un subtema. Cada barra corresponde a un torneo. La precisión acumulada divide los aciertos totales entre las respuestas totales, y el cambio en puntos porcentuales compara el primer y último torneo con fecha y respuestas. Las rondas sin intentos conservan su recuento de oportunidades y aparecen con la precisión vacía.

El filtro **Grupo** aplica al avance y al historial. Math Duel guarda el grupo cuando el torneo se crea a partir de una lista precargada. Las partidas anteriores y las listas manuales se encuentran en **Sin grupo asignado**. La fecha de los torneos anteriores con actividad registrada corresponde a la última evidencia disponible del juego.

Dentro de **Resultados**, cambia entre **Por torneo** y **Por alumno**. En la vista individual puedes buscar por nombre, filtrar por grupo y elegir un alumno. El resumen reúne todos sus torneos finalizados e incluye precisión, participación, tiempo mediano y aciertos, errores y rondas sin respuesta. Debajo se puede comparar su progreso por tema o subtema y abrir cada participación para consultar el resultado y el tiempo de cada ronda.

El historial individual reúne los registros por nombre y grupo, normalizando espacios, mayúsculas y la representación Unicode de los acentos. Los nombres iguales de distintos grupos se consultan por separado. Las participaciones manuales o anteriores sin grupo se agrupan en **Sin grupo asignado**. Solo se cuentan las rondas en las que el alumno estuvo programado.

## Bancos de ejercicios

**Elegir temas por grado** ofrece 6,264 variantes en 87 familias, repartidas en los 24 temas del [catálogo escolar](./topics.js). Combina respuesta entera y opción múltiple, con cuadros para áreas sombreadas y gráficas para la clasificación de funciones. Los ejercicios tienen entre 45 y 120 segundos. Cada bloque completo de cinco rondas incluye un reto si alguno de los temas programados en ese bloque tiene reactivos de reto.

Supabase baraja los temas elegidos y recorre esa lista antes de volver al primer tema. Si se necesitan menos rondas que temas, se usa un subconjunto sorteado. Cada tema puede usarse por sí solo en un torneo de hasta 60 participantes y los enunciados son distintos dentro de la selección de cada torneo.

**Derivadas inmediatas** (6.º grado) reúne lo que el grupo ya trabaja: derivar monomios y sumas de monomios con la fórmula de la potencia. Tiene 9 familias y 648 variantes:
- Copias de `derivada_en_punto`, `derivada_polinomio` y `pendiente_de_tangente`, que solo usan la fórmula.
- `derivada_lineal` (45 s), `derivada_monomio` con exponentes de 3 a 10 (50 s), `derivada_monomio_en_punto` (60 s) y `derivada_suma_monomios` (70 s).
- Retos: `derivada_exponente_negativo` (90 s) y `pendiente_tangente_cubica` (95 s).

Las reglas del producto y de la cadena siguen en el tema **Derivada**. El banco escolar no incluye límites por definición (épsilon–delta) ni la derivada por definición. Ese subtema solo existía en el banco anterior «Banco MateVI». [Migración de derivadas inmediatas](../../supabase/migrations/20261215045934_math_duel_immediate_derivatives.sql).

Selecciona **Subir mi propio banco (JSON)** para usar tus ejercicios.

Proporciona al menos tantos ejercicios como rondas previstas. Cada ronda utiliza el siguiente ejercicio del banco para todos los duelos. El tiempo se configura por ejercicio, en segundos.

Ejemplo mínimo con dos formatos y ejercicios ficticios

```json
[
  {"question_id":"demo_1","version":1,"type":"integer","prompt":"1-3","answer":-2,"seconds":30},
  {"question_id":"demo_2","version":1,"type":"choice","prompt":"2^2","options":["2","4","8"],"answer":"4","seconds":30}
]
```

Escribe enunciados y opciones en LaTeX sin delimitadores. Para una opción de texto puedes usar `\text{...}`. En el enunciado, las filas de un `gathered` exterior y los `\text{...}` de primer nivel se muestran como texto que se ajusta al ancho del celular; las fórmulas se dibujan con KaTeX en estilo `\displaystyle`. Todo `\lim_` se dibuja como `\lim\limits_`, así la tendencia queda debajo de «lím» también en las opciones en línea. En el formato `choice`, `answer` coincide exactamente con una opción. En `integer`, se aceptan hasta 12 dígitos con signo opcional, incluido cero. El banco también admite `subject`, `topic`, `subtopic`, `difficulty` y `skills` como metadatos visibles durante la ronda. Guarda los bancos reales fuera del repositorio y de cualquier sitio público.

### Consultar el banco como docente

El repositorio contiene las [plantillas de los 23 temas](../../supabase/migrations/20261212025045_math_duel_school_topics.sql). El banco asignado se genera al crear el torneo y se guarda en el esquema privado de Supabase, en `math_duel.games.bank`.

Para ver el banco asignado, abre el [Editor SQL de Supabase](https://supabase.com/dashboard/project/rmmcfmrbiswajpusrdno/sql/new), sustituye el nombre en la consulta y pulsa **Run**. Los enunciados y las opciones aparecen en LaTeX.

```sql
SELECT g.id AS torneo, q.pos AS ronda, q.item->>'grade' AS grado, q.item->>'topic' AS tema,
       q.item->>'subtopic' AS tipo_de_ejercicio, q.item->>'seconds' AS segundos,
       q.item->>'prompt' AS reactivo, q.item->'options' AS opciones,
       q.item->>'answer' AS respuesta
FROM math_duel.games AS g
CROSS JOIN LATERAL jsonb_array_elements(g.bank) WITH ORDINALITY AS q(item, pos)
WHERE g.title = 'Nombre exacto del torneo'
ORDER BY g.id, q.pos;
```

La consulta muestra el banco asignado al crear el torneo. Si las ausencias reducen el calendario, pueden quedar reactivos al final que no se jugaron.

## Arquitectura y backend

El frontend estático usa `duel.js` para el flujo de la sala, `topics.js` para el catálogo por grado, `bank.js` para validar los archivos JSON y `rpc.js` para consultar las RPC con la clave publicable de Supabase. KaTeX renderiza las expresiones y deja visible el LaTeX si la biblioteca no carga. La interfaz consulta el estado cada dos segundos y usa las marcas de tiempo de Supabase para mostrar la cuenta regresiva y el cronómetro. El servidor valida y puntúa cada entrega.

El esquema `math_duel` del proyecto `intercambio-navideno` almacena torneos y bancos (`games`), participantes, credenciales y actividad reciente (`players`), duelos por ronda (`matches`), intentos (`answers`) y claves docentes (`setup_secret`). `answers` registra respuesta, acierto, hora de recepción y puntos, con una clave primaria por torneo, ronda y participante. `round_starts` conserva el inicio de cada ronda para calcular los tiempos.

Las [definiciones SQL recuperadas](../../docs/math-duel-rpc.sql) documentan las RPC originales. `md_create_algebra_calculus`, `md_create_curriculum` y `md_create_demo` generan los bancos de álgebra y cálculo, temas variados y práctica rápida, respectivamente. Las tres llaman a `md_create_secure`, que verifica la clave docente y delega en `md_create`. `md_action` autentica con token del torneo y sirve el estado, la asistencia, la preparación, la cuenta regresiva, los intentos y el avance de ronda. El servidor serializa las operaciones por torneo con un bloqueo de fila. Según el acierto y el orden de recepción del servidor asigna 1.00, 0.50 o 0.00 puntos.

`md_create_tournament` comprueba la clave docente, valida el límite de rondas y arma el banco escolar mediante `math_duel.build_topic_bank` antes de crear el torneo. Guarda el límite opcional en `games.planned_rounds`. `md_action` calcula las rondas efectivas al generar los duelos con los presentes. El generador y las soluciones quedan en el esquema privado. El torneo conserva el grado, tema, familia, dificultad y tiempo de cada reactivo.

`md_room` crea el código de sala con credencial docente, lista los lugares disponibles con el código compartido y entrega una credencial individual al ocupar un lugar. La reserva y la liberación usan el mismo bloqueo de torneo que `md_action`. Un identificador de solicitud permite recuperar una reserva tras perder la respuesta de red. La biblioteca `qrcode-generator` 2.0.4 (MIT) dibuja el QR en el navegador.

`md_tournament_report` verifica la credencial docente del torneo y su estado finalizado antes de devolver los datos del reporte. La función cruza duelos, reactivos, intentos y tiempos registrados. El navegador calcula y presenta los indicadores en `report.js`, con porcentajes y tiempos a dos decimales. [Migración del reporte docente](../../supabase/migrations/20261212195757_math_duel_tournament_report.sql).

`md_results_history` devuelve agregados por torneo, tema y subtema desde el calendario de los juegos finalizados que pertenecen al docente. `md_results_game` abre el reporte individual con la misma clave docente. La migración vincula cada torneo nuevo a un identificador interno de docente y registra la fecha de cierre. La clave permanece en memoria mientras la vista de resultados está abierta. [Migración del historial](../../supabase/migrations/20261212205108_math_duel_results_history.sql).

`md_results_students` devuelve los alumnos con participaciones en torneos finalizados del docente. `md_results_student` entrega sus rondas programadas, aciertos, tiempos registrados y puntos del duelo. Ambas funciones verifican la clave docente y limitan el historial a sus torneos. [Migración del historial por alumno](../../supabase/migrations/20261212214530_math_duel_student_history.sql).

## Pruebas y pasos para el piloto en clase

- Se inspeccionaron las definiciones, los permisos y las restricciones del esquema remoto. Las cinco tablas tienen RLS habilitado, y los roles `anon` y `authenticated` carecen de permiso de uso del esquema. `md_action` y `md_create_secure` usan `SECURITY DEFINER` con `search_path` vacío y comprobación de token. Las RPC de bancos integrados usan los permisos de quien llama y delegan la autorización en `md_create_secure`. `md_create` solo es ejecutable por el propietario y `service_role`.
- Se verificó el calendario en Supabase con 2, 3, 4, 20 y 21 participantes, sin cruces repetidos y con un reto por estudiante cuando el grupo es impar. También se comprobaron la pregunta oculta antes del inicio, la solución oculta durante el ejercicio, el intento único, los puntos 1.00 y 0.50, el cierre anticipado y la finalización. Los datos sintéticos se revirtieron al cerrar la prueba.
- Se confirmó por HTTPS que la clave publicable permite llamar a `md_action`. Se probó en Chrome con una API simulada el acceso desde el catálogo, la creación docente, el acceso móvil, la recarga, el inicio de ronda, el envío de un entero negativo, los resultados y el cierre.
- Se probó en Chrome la selección predeterminada del banco integrado y la carga opcional de un JSON. En Supabase se verificaron la clave docente y los bancos de 2, 3, 21 y 60 participantes con datos ficticios revertidos. El generador se incorporó en una [migración versionada](../../supabase/migrations/20261208124440_math_duel_practice_bank.sql).
- Para Banco MateVI se verificaron 1,498 variantes de 23 familias, el reparto de temas para 2, 9, 21 y 60 participantes y un torneo sintético completo de 9 con ambos tipos de respuesta. Se revirtieron los datos de prueba y se comprobó en Chrome el selector de los tres bancos. [Migración de Banco MateVI](../../supabase/migrations/20261208124843_math_duel_curriculum_bank.sql).
- Para el acceso por QR se verificaron en Supabase los permisos, la reserva única, los reintentos, la liberación y el cierre al generar los duelos. En Chrome con una API simulada se probó el QR docente y la vista móvil de estudiante, incluidos dos intentos de elegir el mismo nombre y la recarga de la sala. [Migración de acceso por QR](../../supabase/migrations/20261210050048_math_duel_room_qr.sql).
- Para Álgebra y cálculo básico se verificaron las 656 variantes, los bancos para 2, 5, 21 y 60 participantes y un torneo completo de cinco con los dos tipos de respuesta. Los datos ficticios se revirtieron. [Migración de Álgebra y cálculo básico](../../supabase/migrations/20261210053519_math_duel_algebra_calculus_bank.sql).
- Para el banco escolar se verificaron en Supabase los 23 temas por separado para 60 inscritos, un banco combinado con los 23 temas y el límite de 120 segundos. Se completó un torneo ficticio de tres participantes con QR y reactivos de distintos grados. La prueba comprobó que la solución se revela al cerrar la ronda y revirtió los datos. En Chrome se verificaron desde el portal el selector global y por grado, la deselección, el uso de un JSON y la presentación de ambas figuras en un celular simulado.
- Se verificaron en Supabase la carga de los cinco grupos con clave docente, el máximo para cantidades pares e impares, el ajuste por ausencias y la finalización de un torneo ficticio limitado a dos rondas. Se revirtieron los torneos de prueba. En Chrome se verificaron la carga del grupo, el cambio y restablecimiento de rondas, y la carga de un banco JSON corto.
- Para el reporte final se verificaron la restricción al docente y al torneo finalizado, el recuento de aciertos con 1.00 y 0.50 puntos, los errores, las faltas de respuesta y el tratamiento de rondas sin tiempo registrado. Se verificó un calendario de 60 alumnos y 59 rondas. En Chrome se probaron desde el portal los indicadores, el filtro por tema, el detalle de los reactivos y el acceso desde el enlace del mismo torneo.
- Para el historial se verificaron en Supabase el aislamiento entre claves docentes, la recuperación de torneos finalizados anteriores y los recuentos por subtema y oportunidad. En Chrome se probaron desde el portal los filtros por grupo y subtema, el cálculo del cambio entre torneos, el acceso a un reporte individual y el cierre de la vista docente.
- Para el historial por alumno se verificaron variaciones de espacios y mayúsculas, nombres iguales en grupos distintos, aislamiento entre docentes, alumnos ausentes y rondas sin respuesta. En Chrome se verificaron en escritorio y móvil los filtros, el progreso por subtema, las rondas del alumno y la navegación al reporte general del torneo.
- Para el rediseño de galería clara (rama `rediseno-galeria-clara`) se revisaron en Chrome headless, con una API simulada local que no toca Supabase, la entrada general y las vistas `?view=student` y `?view=teacher`, la sala de espera, la ronda en curso del docente y del alumno, y los resultados de ronda en 1440 px y 390 px. Se conservaron todos los identificadores que usa `duel.js`; el único cambio de lógica agrega `data-state` al estado de conexión de cada participante para mostrar un indicador de color.
- Rediseño «Porcelana y bisel» (2026-12-13, rama `feature/math-quest`):
  - Portada del juego con tarjeta de título, un escenario de ejemplo (ronda con primer y segundo acierto), reglas y pasos. La ronda vive en un escenario violeta oscuro con el reloj arriba a la derecha y la hoja de respuesta blanca.
  - Al terminar el torneo, la clasificación final aparece arriba del análisis. El análisis y Resultados ya no usan tarjetas anidadas: secciones separadas por filetes y métricas en mosaicos grises.
  - Se conservaron todos los identificadores. El único cambio en `duel.js` agrega `data-phase` a `#room` para el acomodo del final.
- Corrida completa en Chrome sin interfaz contra un servidor simulado local que reproduce las RPC `md_*` de las migraciones (no toca Supabase):
  - El docente crea el torneo del grupo 4010 y marca un ausente; 4 alumnos entran por el QR de la sala y una quinta pantalla comprueba que la sala llena no ofrece nombres ocupados ni ausentes.
  - 3 rondas con primer acierto, segundo acierto, error y una falta de respuesta (cierre por tiempo); final, análisis y Resultados por torneo y por alumno.
  - **13 de 13 comprobaciones pasaron**, sin errores de consola. La clasificación final coincide entre el docente, los 4 alumnos y los puntos calculados en el servidor. Prueba de API del mismo servidor: 26 de 26.
- Rediseño «Marea» (2026-12-14, rama `feature/math-quest`):
  - Estilos compartidos en `assets/games.css` (`body.game`): hielo, tinta marino, azul eléctrico, cielo y oro. La ronda vive en un escenario azul con reloj y barra de tiempo (se pone en alerta a los 10 s), tarjeta «tú vs rival» con iniciales y puntos, o «Reto individual» si toca descanso.
  - Bajo el botón de envío se recuerdan los puntos: 1 primer acierto, 0.50 segundo acierto, o 1 punto en el reto individual.
  - Corrección: al abrir una sala, `closeRoom` borraba el número del reloj y la ronda no se mostraba. Ahora limpia `#clock-num` y `#versus`.
  - Los recursos llevan `?v=verde-1` para que los celulares no usen una copia vieja.
- Simulación del grupo 6010 (2026-12-14) en Chrome sin interfaz contra el servidor simulado local, con la lista real de 21 alumnos y un banco real de 21 reactivos generado por `build_topic_bank` (no toca el historial de Supabase):
  - 12 temas: 9 de 6.º (evaluación, composición, dominio y rango, clasificación gráfica, límites por evaluación, indeterminados y al infinito, continuidad y derivadas inmediatas) y 3 de 4.º (factorización, productos notables y leyes de exponentes). 15 de las 21 rondas son de 6.º.
  - 2 alumnos juegan en celulares de 390 px y 19 por RPC con distintos niveles de acierto y algunas faltas de respuesta.
  - **15 de 15 comprobaciones pasaron**: 21 rondas jugadas, la tendencia del límite aparece debajo de «lím», solo hay puntos 1, 0.50 o 0, cada alumno tiene exactamente un reto individual y el análisis final carga.
  - Los temas elegidos se reparten por igual, así que con 12 temas solo unas 2 rondas son de derivadas. Para darles más peso, elige menos temas.
  - Prueba del flujo general (4010, 4 alumnos y 3 rondas) tras el rediseño: 13 de 13.
- Rediseño «Verde» (2026-12-16, rama `feature/verde-verve`), inspirado en el lenguaje visual de Verve:
  - Tokens en `assets/games.css`: gris claro, tarjetas blancas muy redondeadas, objetos negros (la ronda, el reloj) y un solo acento menta. `--accent` (#0a7a5b) es para texto y bordes con contraste AA; `--action` (#14b88a) es para rellenos con texto negro. Fuente Plus Jakarta Sans.
  - La opción elegida en opción múltiple se marca en negro; el segundo acierto se muestra en oro claro.
  - Pruebas tras el cambio: flujo general 13 de 13 y simulación de 6010 con 21 alumnos 15 de 15. Recursos con `?v=verde-1`. Desde el 2026-12-17 usan `?v=verde-2`.
- Un nombre por dispositivo (2026-12-17) en Chrome sin interfaz contra el servidor simulado local, sin cambios de backend. Una pestaña elige a Ana y una segunda pestaña del mismo navegador entra directo como Ana, sin selector; el servidor tiene un solo lugar ocupado. Otro celular (contexto aislado) ya no ve a Ana y entra como Bruno. El docente libera a Ana: las dos pestañas vuelven a la lista con el aviso. Una pestaña elige a Carla y la otra la sigue sola. Recargar conserva el nombre. 13 de 13 comprobaciones en 5 corridas seguidas. Regresión: flujo completo 13 de 13 y simulación 6010 15 de 15. Las pruebas ahora abren a cada alumno en un contexto propio, como celulares distintos.
- Antes de usar estudiantes reales, endurecer las RPC con una migración versionada. Validar el banco también en el servidor, limitar el estado que recibe cada rol y publicar los puntos únicamente al cerrar la ronda. Hoy el estado devuelve los nombres y los puntos acumulados a todo participante autenticado, incluso durante la ronda. Incluir el identificador de ronda en los envíos para distinguir una solicitud demorada y devolver un error explícito al ejecutar una acción en una fase o con un rol incorrecto.
- Después, incorporar el proyector con credencial de solo lectura, Realtime y Presence y exportación CSV. Validar la reconexión, el vencimiento, los envíos concurrentes y una prueba de aula con unos 25 dispositivos.
