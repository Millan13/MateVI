# Math Quest

Rally por equipos de MateVI. Cada equipo descifra un destino del colegio, camina hasta el cartel de la estación, escribe su código de llegada, resuelve un reto con los datos del cartel y gana un fragmento de la bóveda. Al reunir los fragmentos regresa al salón, abre la bóveda y resuelve el reto final.

Estado: **piloto**. Primera clase prevista para el miércoles 16 de diciembre de 2026 con el episodio «El código perdido»: 5 equipos y 5 estaciones.

## Flujo

1. **Docente:** abre `apps/math-quest/`, escribe la clave docente (la misma de Math Duel), carga el JSON privado del rally y crea la sala. El monitor muestra el QR, el enlace del proyector y los equipos.
2. **Equipos:** cada equipo escanea el QR con **un** celular, elige su nombre (los equipos llevan nombres de científicos) y escribe los nombres de sus integrantes (de 1 a 8). El celular queda ligado al equipo. Si se pierde, el docente lo libera y el equipo vuelve a entrar con otro celular **sin perder su progreso**.
3. **Inicio:** al presionar «Iniciar rally», cada equipo conectado recibe un primer destino distinto. No se puede iniciar si ningún equipo ha entrado. Un equipo que llega tarde recibe su destino al entrar; si el docente ya pidió el regreso, entra directo al regreso al salón.
4. **Ciclo por estación:**
   - *Navegación:* de tres a cinco ejercicios cortos (cinco si se quiere uno por integrante). Cada resultado es una letra y la palabra descifrada más un acertijo señalan el destino. Hay cuatro cifrados, y el celular muestra la tabla del que use cada destino:
     - **A = 1 … Z = 26** (el predeterminado).
     - **Alfabeto espejo:** Z = 1 … A = 26.
     - **Cuadro de Polibio:** dos dígitos, fila y columna; 24 = I. La I y la J comparten casilla.
     - **Teclado del celular:** tecla y número de veces que se presiona; 73 = R. El botón «¿No saben a dónde ir?» muestra el lugar exacto y queda registrado.
   - *Lugar:* tras descifrar la palabra, el equipo escribe a dónde cree que va. Se aceptan el nombre de la estación, los sinónimos de `navigation.places` y faltas leves de ortografía; los artículos y preposiciones se ignoran («vamos a la bibloteca» cuenta como «Biblioteca»). Si el texto nombra otro destino del rally o varios a la vez, se avisa sin revelar el correcto. Con 3 intentos fallidos se muestra el lugar.
   - *Llegada:* el equipo escribe el código del cartel. Un código de otra estación responde «Ese código es de otra estación», sin revelar cuál es la correcta.
   - *Reto de la estación:* necesita los datos impresos en el cartel. Cada equipo recibe una variante distinta, así que dos equipos en la misma estación no comparten respuesta.
   - Al resolver el reto, **o al agotar los intentos**, el equipo gana el fragmento y recibe el siguiente destino. Nadie se queda atorado.
5. **Rutas dinámicas:** el servidor elige como siguiente destino la estación pendiente con menos equipos en camino o trabajando en ella.
6. **Regreso:** con todas las estaciones visitadas, el equipo regresa al salón y escribe el código del pizarrón. La bóveda muestra el código completo y se abre el reto final.
7. **Cierre:** el proyector muestra la clasificación y el docente descarga los CSV.

### Pistas, intentos y puntaje

- Cada reto tiene hasta 6 pistas graduadas; en el banco actual son 4. La última es prácticamente la solución.
- El valor del reto baja con cada pista: 100 %, 85 %, 70 %, 50 % y 25 % (`hintFactors`). El costo se muestra antes de confirmar. Una pista se cobra una sola vez, aunque el celular se recargue.
- Con 5 intentos fallidos (`maxAttempts`) el reto se cierra con 0 puntos y el equipo avanza. Entre intentos fallidos hay que esperar 3 s (`cooldownSeconds`). Los errores de formato no cuentan como intento.
- **Puntaje (0 a 100)** = 70 × Σ(peso × factor de pistas) / Σ(pesos) + 30 × estaciones trabajadas / estaciones.
  - Pesos: navegación 0.5, estación 1 y final 2.
  - La velocidad no da puntos.
- **Desempate:** componente académico y luego retos resueltos sin pistas. Si persiste, el lugar se comparte.
- Los puntos se muestran con dos decimales y se calculan con precisión completa.

### Herramientas del docente

| Acción | Efecto |
|---|---|
| Pausar / Reanudar | Bloquea las respuestas de todos los equipos. |
| Regresen al salón | Los equipos en camino regresan de inmediato; los que están en una estación la terminan y luego regresan. Todos pueden intentar el reto final. |
| Terminar rally | Cierra todos los retos abiertos como «no alcanzados», borra el aviso y publica la clasificación. |
| Aviso | Muestra un mensaje en todos los celulares y en el proyector. |
| Validar llegada | Para un cartel perdido o un código que no funciona. |
| Cerrar reto | Avanza a un equipo sin puntos en ese reto. Si es una estación, recibe el fragmento. |
| Liberar celular | Permite cambiar de celular conservando el progreso. |
| Mostrar puntos en proyector | Oculta o muestra la clasificación durante el juego. |
| Imprimir | Genera 2 carteles por estación en tamaño carta, el cartel del salón y la hoja de respuestas del docente. |
| Descargar datos | Exporta 4 CSV: equipos, retos, intentos y eventos. |

Si un equipo pasa más de 8 minutos en la misma etapa, su tarjeta se marca en ámbar.

## Arquitectura

- **Frontend estático** en `apps/math-quest/`. No tiene paso de compilación.
  - `index.html`, `quest.css`, `quest.js`: entrada, elegir equipo, vista del equipo, monitor docente, proyector e impresión.
  - `logic.js`: funciones puras (normalización, enlaces, roles, CSV, textos de eventos), probadas en `tests/`.
  - Reutiliza `../math-duel/rpc.js` (cliente REST de Supabase), el QR de `../math-duel/vendor/` y KaTeX 0.19.1 con SRI.
- **Backend:** esquema `math_quest` del proyecto Supabase `rmmcfmrbiswajpusrdno`. Migración: `supabase/migrations/20261213042553_math_quest.sql` (aplicada el 2026-12-12 con la versión remota `20261213042553`). Es aditiva y no modifica `math_duel`; solo lee la clave docente de `math_duel.setup_secret`.
- **Sincronización:** consulta de estado cada 2 s, con espera progresiva si falla la red. No usa Realtime.

### RPC públicas

| Función | Uso |
|---|---|
| `mq_create(p_setup, p_config, p_request)` | Valida la configuración en el servidor y crea la sesión. Es idempotente por `p_request`. |
| `mq_teacher(p_setup)` | Lista los rallies para recuperar el monitor desde otro dispositivo. |
| `mq_room(p_session, p_code, 'list' \| 'claim', p_team, p_request)` | Muestra los equipos libres y ocupa un equipo. Recupera la credencial si se pierde la respuesta. |
| `mq_action(p_session, p_token, p_action, p_value, p_request)` | Devuelve el estado filtrado por rol y ejecuta las acciones de equipo y de docente. |

Acciones de `mq_action`:
- **Equipo:** `answer`, `hint`, `reveal`, `arrive`.
- **Docente:** `start`, `pause`, `resume`, `recall`, `finish`, `announce`, `ranking`, `arrived`, `skip`, `release`, `materials`, `export`.
- **Proyector:** solo `state`.

### Datos

| Tabla | Contenido |
|---|---|
| `sessions` | Configuración congelada al crear (con respuestas, pistas y códigos), fase, aviso y credenciales de docente, sala y proyector. |
| `teams` | Equipo, credencial del celular, etapa, destino actual y estaciones visitadas. |
| `challenges` | Un registro por reto abierto (navegación, estación, final): variante, pistas, intentos, estado y factor. |
| `attempts` | Cada respuesta y cada código de llegada, con hora del servidor. Incluye `request` para no duplicar reenvíos. |
| `events` | Bitácora para análisis: llegadas, pistas, intervenciones, avisos y fases. |

## Seguridad y privacidad

- Las respuestas, pistas, acertijos, destinos y códigos **no están en Git ni en el JavaScript público**.
  - Viven en el JSON privado (`private/math-quest/`, ignorado por Git) y en `math_quest.sessions.config`.
  - El esquema no da permisos a `anon` ni a `authenticated`. Las tablas tienen RLS y sin permisos de lectura.
  - Las funciones internas no son ejecutables por el público.
- Las RPC usan `SECURITY DEFINER` con `search_path` vacío.
  - Cada mutación bloquea la fila de la sesión, valida la identidad, la etapa, el formato, los intentos y la espera.
  - El servidor decide el avance y el puntaje; el cliente nunca muestra éxito sin confirmación.
- **Cada rol ve solo lo suyo:**
  - El equipo ve únicamente su reto abierto y sus pistas desbloqueadas.
  - La bóveda no muestra los nombres de las estaciones pendientes.
  - El proyector no ve destinos ni códigos.
  - Solo el docente ve los destinos y los materiales.
- Las credenciales viajan en el fragmento `#` del enlace, que no llega al servidor ni a los referrers, y la app lo limpia al cargar.
- El enlace del proyector es de solo lectura.
- Nombres de alumnos: los escribe cada equipo al entrar (o vienen en `members` del JSON privado). Se guardan en `math_quest.teams`, sirven para rotar roles en pantalla y aparecen en el CSV de equipos que descarga el docente. El proyector no los muestra.

## Configuración

`config.example.json` es un ejemplo **ficticio y público** de 2 equipos y 2 estaciones para probar sin caminar. El rally real se carga desde un archivo privado con la misma forma:

- `title`, `story`.
- `teams[]`: `name`, `symbol`, `color` (Azul, Rojo, Verde, Morado, Ámbar, Naranja, Rosa, Turquesa, Gris, Negro o `#rrggbb`) y `members[]` opcional.
- `stations[]`:
  - `id` (2 a 6 caracteres), `order` (define el orden del código de la bóveda), `name` y `code` (4 a 12 caracteres).
  - `fragment` (un dígito) y `material` (texto del cartel; admite `$LaTeX$` y saltos de línea).
  - `navigation`: `variants[]` (tipo `word`), `clue`, `reveal` y `places[]` opcional (sinónimos del lugar, por ejemplo «biblio» o «sala de lectura»).
    - El cifrado se elige con una primera línea del enunciado: `[cifrado: a1z26]`, `[cifrado: espejo]`, `[cifrado: polibio]` o `[cifrado: teclado]`. Esa línea no se muestra al equipo. Sin ella se usa A = 1 … Z = 26. El servidor solo compara la palabra, así que el cifrado no requiere cambios en el backend.
  - `challenge.variants[]` (tipo `integer`; la variante *i* corresponde al equipo *i*).
- `final`: `code`, `place`, `intro` y `variants[]`.
- `scoring`, `weights`, `hintFactors`, `maxAttempts`, `cooldownSeconds`.

Cada reto tiene `prompt`, `type` (`integer` o `word`), `answer` y `hints[]`. El servidor valida todo al crear la sala y responde con mensajes claros.

**Banco de «El código perdido»:**
- Archivo privado: `private/math-quest/el-codigo-perdido.json`.
- Estaciones:
  - **Biblioteca:** combinatoria.
  - **Dirección:** sistema de ecuaciones con los símbolos de los equipos.
  - **Patio:** derivadas de un tiro vertical.
  - **Laboratorio:** patrón cuadrático en una tabla.
  - **Cancha:** optimización con la cuerda de cada equipo.
- Navegación con A1Z26: una palabra de 3 a 5 letras por estación (las palabras están solo en el archivo privado).
- Reto final de inclusión-exclusión.
- Todas las respuestas son enteras y se verificaron a mano.

**Banco de «La bóveda del cálculo» (2 o 3 equipos, 3 estaciones):**
- Archivos privados: `private/math-quest/la-boveda-del-calculo-3-equipos.json` y `la-boveda-del-calculo-2-equipos.json`. Solo cambia la lista de equipos.
- Estaciones (el lugar exacto de cada cartel está solo en el archivo privado y en la hoja del docente):
  - **Dirección:** reto de fracciones algebraicas (división, suma y producto).
  - **Biblioteca:** reto de límites por factorización, por racionalización y al infinito.
  - **Patio de prepa:** reto de derivadas inmediatas evaluadas.
- Navegación: 5 ejercicios por destino, uno por integrante, con un cifrado distinto en cada uno (teclado del celular, cuadro de Polibio y A = 1 … Z = 26). Temas: operaciones con fracciones algebraicas, evaluación de funciones, límites indeterminados por factorización y por racionalización, límites al infinito y derivadas inmediatas evaluadas.
- Reto final con los tres dígitos de la bóveda.
- Las 27 respuestas (15 de navegación, 9 de estación y 3 finales) se generan y verifican con sympy; todas son enteras.
- PDF privados: secuencia del docente con respuestas y pistas, ejercicios sin respuestas para los equipos, y carteles.

## Pruebas

- **Unitarias:** `node --test apps/math-quest/tests/logic.test.mjs`. Son 13 pruebas y todas pasan (incluyen `normalizePlace` y `matchPlace`, con la misma regla que el servidor).
- **Migración en Postgres local (PGlite 0.2.17), con un escenario completo de 5 equipos. Pasó:**
  - Configuración:
    - Clave inválida rechazada y códigos duplicados rechazados.
    - Creación idempotente y reclamo de equipo recuperable.
  - Recorrido:
    - Primeros destinos distintos.
    - Inicio rechazado sin equipos conectados; un equipo tardío recibe una estación libre al entrar y queda incluido en el cierre.
    - Nada privado en la vista del equipo ni del proyector.
    - Formato inválido sin costo, espera entre intentos y pistas idempotentes.
    - Reenvío idempotente y código de otra estación detectado.
  - Cierres e intervención docente:
    - Agotar intentos entrega el fragmento.
    - Recorrido completo con código de bóveda correcto.
    - Cerrar reto, validar llegada y liberar celular sin perder progreso.
    - Pausa, regreso al salón (incluido un equipo que termina su estación durante el regreso) y cierre.
  - Resultados y permisos:
    - Puntaje exacto: 97.79 = 70 × 9.2 / 9.5 + 30.
    - Exportación, materiales y lista del docente.
    - `anon` sin acceso a tablas ni funciones internas.
- **Interfaz en Chrome headless** con la API emulada localmente (sin tocar Supabase):
  - Se creó la sala desde la interfaz y se conectaron tres celulares de 390 px. Se repitió tras el cambio de equipos tardíos.
  - Se jugaron navegación, pista, error, llegada, estación y fragmento; se usaron aviso, regreso, final, cierre, proyector (1920 × 1080) e impresión en PDF.
  - Sin errores de JavaScript. El único 404 fue el favicon.
- **Rediseño «Porcelana y bisel» y corrida completa (2026-12-13)** en Chrome sin interfaz contra un servidor simulado local que reproduce las RPC `mq_*` de la migración (no toca Supabase):
  - Interfaz: portada con tarjeta de título, bóveda de ejemplo en bronce con fragmentos dorados, reglas y pasos del docente. Las etiquetas superiores de las tarjetas del equipo pasaron a ser píldoras de estado. Monitor y proyector con el mismo material. Se conservaron todos los identificadores; en `quest.js` solo cambió la clase de esas etiquetas.
  - Recorrido: el docente crea la sala con `config.example.json`, abre el proyector y 2 celulares de 390 px eligen equipo. Rojo pide una pista, comete un error de formato y uno de respuesta, descifra, llega, resuelve 2 estaciones, abre la bóveda y termina. El docente envía un aviso, pausa, reanuda y pide el regreso; Azul intenta el reto final y el docente cierra el rally.
  - **14 de 14 comprobaciones pasaron**, sin errores de consola: el proyector limpia la credencial del enlace, el aviso y la pausa llegan al equipo y al proyector, y la clasificación muestra a Rojo con 98.95 puntos (70 × 4.925 / 5 + 30, por la pista de navegación) con dos decimales.
- **Supabase (2026-12-12), migración aplicada en `rmmcfmrbiswajpusrdno`:**
  - Revisión previa:
    - `math_duel.setup_secret` (`token`, `history_id`) tiene RLS y no da permisos a `anon` ni a `authenticated`; el esquema `math_duel` solo da `USAGE` a `postgres`.
    - No existían `math_quest` ni funciones `mq_*`.
    - En `public`, los privilegios por defecto de Supabase dan `EXECUTE` a `anon` en cada función nueva; `math_quest` no tiene privilegios por defecto.
  - El SQL registrado en `supabase_migrations.schema_migrations` es idéntico al archivo (MD5 `dfe7c90587be1d9f7c5180b4e43293c6`). `math_duel` no cambió.
  - Permisos verificados:
    - `anon` y `authenticated` solo ejecutan `mq_create`, `mq_teacher`, `mq_room` y `mq_action`. Las 4 son `SECURITY DEFINER`, pertenecen a `postgres` y tienen `search_path` vacío.
    - Sin `USAGE` en `math_quest` ni privilegios sobre sus 5 tablas (RLS activo) o secuencias. Ninguna de las 21 funciones internas es ejecutable.
    - Como rol `anon` en SQL: leer `math_quest.sessions`, leer `math_duel.setup_secret` o llamar `math_quest.validate_config` responde `42501 permission denied`. Lo mismo para `authenticated` con `math_quest.events`.
    - Por la API REST con la clave publicable: las tablas de `math_quest` y `math_duel` responden `PGRST106` (esquema no expuesto) y las funciones internas no aparecen como RPC.
    - Clave docente, sesión o sala inválidas responden `MQ020`, `MQ001` y `MQ040`.
  - Prueba corta con `config.example.json` (2 equipos, 2 estaciones):
    - Sesión creada como `anon` con la clave docente leída en el servidor; el reenvío con el mismo `p_request` devolvió la misma sesión y `mq_teacher` la listó.
    - Recorrido por la API REST con 2 celulares simulados: **46 de 46 comprobaciones pasaron**.
      - Sala, reclamo recuperable, equipo ocupado rechazado y proyector de solo lectura.
      - Primeros destinos distintos y vistas de equipo y proyector sin códigos, respuestas ni lugares.
      - Formato inválido sin costo, espera de 3 s, pista cobrada una vez, código de otra estación y reenvío de llegada idempotente.
      - Cerrar reto, validar llegada, aviso, regreso, reto final, liberar celular sin perder progreso y cierre.
      - Puntajes 62.95 y 26.90, exportación (7 retos, 8 intentos, 29 eventos) y materiales.
    - Borrado de la sesión de prueba (`ac6da2b4-c234-41b2-bac0-3d659944bc0c`, título «Rally de demostración»): **pendiente**; la eliminación se rechazó al pedir confirmación. Contiene solo el ejemplo público.
  - Avisos de seguridad de Supabase esperados: `anon_security_definer_function_executable` para las 4 RPC (igual que `md_*`) y `rls_enabled_no_policy` para las tablas de `math_quest` (acceso solo por RPC).
- **Integrantes y lugar (2026-12-14):** migración `supabase/migrations/20261215045633_math_quest_members_places.sql`, aplicada en Supabase con la versión remota `20261215045633`. Es aditiva: agrega `teams.place_ok`, el intento de tipo `place` y las acciones `members` y `place` de `mq_action`; las salas creadas antes siguen funcionando. Se verificó que la columna existe y que `place_match` acepta «vamos a la bibloteca».
- **Rediseño «Marea» y corrida completa (2026-12-14)** en Chrome sin interfaz contra el servidor simulado local:
  - Interfaz: portada con los 4 pasos, lista de equipos en vivo y un celular de ejemplo. En el celular del equipo: barra con símbolo e integrantes, bóveda azul océano con ranuras doradas, riel de pasos (Descifrar · Lugar · Código · Reto), avisos flotantes con icono, intentos y valor del reto, y un final marino con los dígitos de la bóveda.
  - Recorrido: integrantes, pista, error de formato, error de navegación, otro lugar del rally y luego el propio con faltas de ortografía, llegada, 2 estaciones, aviso, pausa, regreso, reto final y cierre.
  - **20 de 20 comprobaciones pasaron**, sin errores de consola.
- **Cifrados, carteles y «La bóveda del cálculo» (2026-12-17)** contra el servidor simulado local:
  - Unitarias: 15 de 15. Se agregaron los cifrados (marcador, códigos y decodificación) y la densidad del cartel.
  - El servidor real (`math_quest.validate_config` en Supabase, sin crear sesión) aceptó el banco de 3 equipos.
  - Recorrido en Chrome sin interfaz con celulares de 390 px: los 3 equipos pasan por los 3 cifrados, los 3 retos y el final. 37 de 37 comprobaciones; con 2 equipos, 25 de 25. Sin errores de KaTeX ni de consola, y el marcador `[cifrado: …]` nunca se muestra.
  - Rutas simuladas: el recorrido completo tarda unos 67 minutos, con 2 o con 3 equipos.
  - Carteles impresos desde la app: las fracciones grandes se salían del recuadro de datos. Ahora el tamaño de letra depende de cuántos renglones altos (fracciones, raíces y potencias) tiene el texto, además de su largo. Los carteles de «El código perdido» siguen cabiendo.
  - Regresión: recorrido «Verde» 20 de 20.
- **Pendiente:**
  - Hacer una prueba real con 5 celulares y el recorrido a pie.

## Lista para el día de la clase

1. Un día antes, abrir el portal o Math Duel para confirmar que el proyecto de Supabase responde (el plan gratuito se pausa tras 7 días sin uso).
2. Confirmar las estaciones autorizadas y ajustar `reveal` y `clue` del JSON privado si el lugar exacto cambia.
3. Crear la sala y presionar «Imprimir carteles y hoja de respuestas». Pegar 2 carteles por estación, poner el código del salón en el pizarrón y guardar la hoja del docente.
4. Probar el Wi-Fi o los datos en el patio, la cancha y el laboratorio.
5. En clase: proyectar la vista del proyector y pedir que cada equipo escanee el QR con un celular. Explicar las reglas: caminar, no correr, no retirar carteles y no entrar a áreas restringidas.
6. Iniciar. Con unos 10 minutos restantes, usar «Regresen al salón». Al final, «Terminar rally» y descargar los CSV.
7. **Contingencia sin red:** la hoja del docente tiene todas las respuestas y códigos para continuar en papel.

## Limitaciones conocidas

- Un celular por equipo. Todavía no hay piezas por integrante.
- El código de llegada es por estación. Compartirlo por mensaje no basta, porque el reto necesita los datos del cartel, pero no prueba presencia física.
- No hay límite de tiempo por reto. El docente controla el tiempo global con el regreso al salón.
- El QR de la sala se puede volver a usar para ocupar equipos libres hasta que termina el rally.
- La pausa no detiene los relojes de etapa del monitor (solo informativos).
- En la confirmación del lugar, los sinónimos de 3 letras o menos deben escribirse exactos, y los artículos y preposiciones («la», «de», «al»…) se ignoran. Un sinónimo formado solo por esas palabras nunca coincide.
- Respuestas solo enteras o de palabra. Racionales, opción múltiple y revisión de procedimientos quedan para fases posteriores.

## Historial

- 2026-12-17: cuatro cifrados de navegación (A = 1 … Z = 26, alfabeto espejo, cuadro de Polibio y teclado del celular) elegidos desde el enunciado, sin cambios de backend. Tamaño de letra de los carteles según las fracciones. Banco privado «La bóveda del cálculo» para 2 o 3 equipos (Dirección, Biblioteca y Patio de prepa).
- 2026-12-16: rediseño visual «Verde» inspirado en Verve: bóveda negra con fragmentos de oro, barra de pasos negra fija abajo del celular (se oculta mientras escriben), avisos y lugar confirmado en menta, y el logo del profesor en la firma del celular, la tarjeta final y el proyector. Sin cambios de lógica ni de backend. Pruebas: unitarias 13 de 13 y recorrido completo 20 de 20.
- 2026-12-14: integrantes por equipo, confirmación del lugar con sinónimos y faltas de ortografía (migración `20261215045633`) y rediseño visual «Marea» (azul y blanco).
- 2026-12-13: rediseño visual «Porcelana y bisel» (bronce y oro), sin cambios de lógica ni de backend.
- 2026-12-12: primera versión. Backend `math_quest`, vistas de equipo, docente y proyector, carteles imprimibles, banco «El código perdido» y pruebas locales.
- 2026-12-12: migración aplicada en Supabase (versión `20261213042553`), permisos de `anon` verificados y prueba corta con `config.example.json`.
