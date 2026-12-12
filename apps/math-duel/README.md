# Math Duel

Piloto de duelos matemáticos todos contra todos. Practica la resolución con papel y lápiz y registra la exactitud y el tiempo de entrega en el servidor. Usa nombres ficticios durante el piloto.

## Ejecutar el piloto

1. Desde la raíz, ejecuta `python3 -m http.server 8000` y abre `http://localhost:8000/apps/math-duel/`.
2. Crea un torneo con un nombre, entre 2 y 60 participantes distintos y la clave docente existente en Supabase. **Álgebra y cálculo básico** se selecciona por defecto.
3. Copia y guarda en privado el enlace docente. Pulsa **Mostrar QR de la sala** y compártelo con el grupo. Los estudiantes escanean el mismo QR, seleccionan su nombre y entran a la sala de espera sin PIN. Para la prueba local, usa **Abrir vista de estudiante** en ventanas o perfiles separados. El QR para celulares debe apuntar a una dirección accesible para el grupo.
4. Genera los duelos. Cada participante pulsa **Estoy listo** y el docente inicia la ronda cuando todos estén listos y conectados.
5. Al terminar la ronda se muestran la solución, los puntos, el resultado del duelo y la clasificación. El docente avanza a la siguiente ronda o finaliza el torneo.

La tarjeta del duelo destaca al ganador con **+1** y reconoce el segundo acierto con **+0.5**. La vista de estudiante indica cuántas rondas quedan cuando todavía puede sumar puntos. En la vista docente, **Progreso del torneo** muestra una barra por participante con los puntos acumulados al cierre de cada ronda y el número total de rondas como máximo.

El QR abre la vista de estudiante y muestra los lugares disponibles. La primera selección confirmada ocupa el lugar. Durante la sala de espera el docente puede usar **Liberar acceso** si alguien seleccionó otro nombre, y el alumno puede volver a escogerlo. La lista y las nuevas entradas por QR se cierran al generar los duelos. Los enlaces individuales quedan disponibles en el panel docente como alternativa.

La creación y el acceso de sala se reintentan una vez si se interrumpe la conexión. Si sigue sin confirmarse la creación, vuelve a pulsar **Crear torneo** en la misma pestaña y con los mismos datos. El servidor recupera el torneo de ese intento si ya lo había creado. Cuando el QR no se puede dibujar, el botón **Copiar enlace de la sala** permite compartir el mismo acceso.

La aplicación retira las credenciales de la barra de direcciones y guarda la sesión en la pestaña. El alumno conserva su lugar al recargar esa pestaña. Cerrar sesión elimina la copia local. Como elegir un nombre en el QR no verifica la identidad, el docente confirma la asistencia antes de iniciar.

## Bancos de ejercicios

**Álgebra y cálculo básico** tiene 656 variantes en 21 familias, con respuesta entera u opción múltiple y tiempos de 45 a 60 segundos. El banco intercala los cinco temas y elige ejercicios distintos para cada ronda.

| Tema | Reactivos |
|---|---|
| Álgebra | Suma, resta, multiplicación y división de fracciones algebraicas, simplificación por factorización, cuadrado de binomio y binomios conjugados |
| Dominio | Polinomios, raíces cuadradas y fracciones con denominador lineal |
| Rango | Parábolas con mínimo o máximo y raíces cuadradas desplazadas |
| Límites | Sustitución, factor común, diferencia de cuadrados y límites laterales |
| Derivadas | Polinomios, productos sencillos y pendiente de la tangente |

**Banco MateVI (temas variados)** genera una pregunta por ronda con tiempos de 45 a 75 segundos. Combina respuesta entera y opción múltiple. Recorre estos temas en orden y elige variantes sin repetir enunciados dentro de un torneo.

| Tema | Ejercicios |
|---|---|
| Límites | Sustitución, factorización, racionalización y ε–δ |
| Recta tangente | Pendiente, derivada de una cúbica y ordenada al origen |
| Trigonometría | Seno, coseno y conversión de radianes a grados |
| Continuidad | Límites laterales, clasificación de discontinuidades y ajuste de funciones por tramos |
| Regresión | Predicción, pendiente y correlación |
| Estadística descriptiva | Media, mediana y rango en ejemplos simulados |
| Álgebra | Ecuaciones lineales y orden de operaciones |
| Probabilidad | Eventos simples y complemento |

El primer recorrido de los ocho temas ocupa ocho rondas. Una prueba de dos participantes tiene una ronda de límites. En **Práctica rápida (aritmética)** se alternan restas de enteros y multiplicaciones, con 45 segundos por ejercicio. Supabase genera los dos bancos y conserva las soluciones.

Selecciona **Subir mi propio banco (JSON)** para usar tus ejercicios.

Proporciona tantos ejercicios como rondas potenciales según la lista inicial. Con un número par de inscritos hay n−1 rondas y con un número impar hay n. Las ausencias pueden reducir las rondas. Cada ronda utiliza el siguiente ejercicio del banco para todos los duelos. El tiempo se configura por ejercicio, en segundos.

Ejemplo mínimo con dos formatos y ejercicios ficticios

```json
[
  {"question_id":"demo_1","version":1,"type":"integer","prompt":"1-3","answer":-2,"seconds":30},
  {"question_id":"demo_2","version":1,"type":"choice","prompt":"2^2","options":["2","4","8"],"answer":"4","seconds":30}
]
```

Escribe enunciados y opciones en LaTeX sin delimitadores. Para una opción de texto puedes usar `\text{...}`. En el formato `choice`, `answer` coincide exactamente con una opción. En `integer`, se aceptan hasta 12 dígitos con signo opcional, incluido cero. El banco también admite `subject`, `topic`, `subtopic`, `difficulty` y `skills` como metadatos visibles durante la ronda. Guarda los bancos reales fuera del repositorio y de cualquier sitio público.

### Consultar el banco como docente

El repositorio contiene las plantillas de [Álgebra y cálculo básico](../../supabase/migrations/20261210053519_math_duel_algebra_calculus_bank.sql), [Banco MateVI](../../supabase/migrations/20261208124843_math_duel_curriculum_bank.sql) y [Práctica rápida](../../supabase/migrations/20261208124440_math_duel_practice_bank.sql). Supabase elige los reactivos al crear el torneo y guarda esa selección en `math_duel.games.bank`.

Para ver el banco asignado, abre el [Editor SQL de Supabase](https://supabase.com/dashboard/project/rmmcfmrbiswajpusrdno/sql/new), sustituye el nombre en la consulta y pulsa **Run**. Los enunciados y las opciones aparecen en LaTeX.

```sql
SELECT g.id AS torneo, q.pos AS ronda, q.item->>'topic' AS tema,
       q.item->>'prompt' AS reactivo, q.item->'options' AS opciones,
       q.item->>'answer' AS respuesta
FROM math_duel.games AS g
CROSS JOIN LATERAL jsonb_array_elements(g.bank) WITH ORDINALITY AS q(item, pos)
WHERE g.title = 'Nombre exacto del torneo'
ORDER BY g.id, q.pos;
```

La consulta muestra el banco asignado al crear el torneo. Si las ausencias reducen el calendario, pueden quedar reactivos al final que no se jugaron.

## Arquitectura y backend

El frontend estático usa `duel.js` para el flujo de la sala, `bank.js` para validar el banco y `rpc.js` para consultar las RPC con la clave publicable de Supabase. KaTeX renderiza las expresiones y deja visible el LaTeX si la biblioteca no carga. La interfaz consulta el estado cada dos segundos y usa las marcas de tiempo de Supabase para mostrar la cuenta regresiva y el cronómetro. El servidor valida y puntúa cada entrega.

El esquema `math_duel` del proyecto `intercambio-navideno` almacena torneos y bancos (`games`), participantes, credenciales y actividad reciente (`players`), duelos por ronda (`matches`), intentos (`answers`) y claves docentes (`setup_secret`). `answers` registra respuesta, acierto, hora de recepción y puntos, con una clave primaria por torneo, ronda y participante. Los tiempos pueden calcularse con el inicio de la ronda. El piloto solo guarda el inicio de la ronda actual en `games`, por lo que el tiempo histórico de cada ejercicio requiere persistir las marcas de cada ronda.

Las [definiciones SQL recuperadas](../../docs/math-duel-rpc.sql) documentan las RPC originales. `md_create_algebra_calculus`, `md_create_curriculum` y `md_create_demo` generan los bancos de álgebra y cálculo, temas variados y práctica rápida, respectivamente. Las tres llaman a `md_create_secure`, que verifica la clave docente y delega en `md_create`. `md_action` autentica con token del torneo y sirve el estado, la asistencia, la preparación, la cuenta regresiva, los intentos y el avance de ronda. El servidor serializa las operaciones por torneo con un bloqueo de fila. Según el acierto y el orden de recepción del servidor asigna 1.00, 0.50 o 0.00 puntos.

`md_room` crea el código de sala con credencial docente, lista los lugares disponibles con el código compartido y entrega una credencial individual al ocupar un lugar. La reserva y la liberación usan el mismo bloqueo de torneo que `md_action`. Un identificador de solicitud permite recuperar una reserva tras perder la respuesta de red. La biblioteca `qrcode-generator` 2.0.4 (MIT) dibuja el QR en el navegador.

## Pruebas y pasos para el piloto en clase

- Se inspeccionaron las definiciones, los permisos y las restricciones del esquema remoto. Las cinco tablas tienen RLS habilitado, y los roles `anon` y `authenticated` carecen de permiso de uso del esquema. `md_action` y `md_create_secure` usan `SECURITY DEFINER` con `search_path` vacío y comprobación de token. Las RPC de bancos integrados usan los permisos de quien llama y delegan la autorización en `md_create_secure`. `md_create` solo es ejecutable por el propietario y `service_role`.
- Se verificó el calendario en Supabase con 2, 3, 4, 20 y 21 participantes, sin cruces repetidos y con un reto por estudiante cuando el grupo es impar. También se comprobaron la pregunta oculta antes del inicio, la solución oculta durante el ejercicio, el intento único, los puntos 1.00 y 0.50, el cierre anticipado y la finalización. Los datos sintéticos se revirtieron al cerrar la prueba.
- Se confirmó por HTTPS que la clave publicable permite llamar a `md_action`. Se probó en Chrome con una API simulada el acceso desde el catálogo, la creación docente, el acceso móvil, la recarga, el inicio de ronda, el envío de un entero negativo, los resultados y el cierre.
- Se probó en Chrome la selección predeterminada del banco integrado y la carga opcional de un JSON. En Supabase se verificaron la clave docente y los bancos de 2, 3, 21 y 60 participantes con datos ficticios revertidos. El generador se incorporó en una [migración versionada](../../supabase/migrations/20261208124440_math_duel_practice_bank.sql).
- Para Banco MateVI se verificaron 1,498 variantes de 23 familias, el reparto de temas para 2, 9, 21 y 60 participantes y un torneo sintético completo de 9 con ambos tipos de respuesta. Se revirtieron los datos de prueba y se comprobó en Chrome el selector de los tres bancos. [Migración de Banco MateVI](../../supabase/migrations/20261208124843_math_duel_curriculum_bank.sql).
- Para el acceso por QR se verificaron en Supabase los permisos, la reserva única, los reintentos, la liberación y el cierre al generar los duelos. En Chrome con una API simulada se probó el QR docente y la vista móvil de estudiante, incluidos dos intentos de elegir el mismo nombre y la recarga de la sala. [Migración de acceso por QR](../../supabase/migrations/20261210050048_math_duel_room_qr.sql).
- Para Álgebra y cálculo básico se verificaron las 656 variantes, los bancos para 2, 5, 21 y 60 participantes y un torneo completo de cinco con los dos tipos de respuesta. Los datos ficticios se revirtieron. [Migración de Álgebra y cálculo básico](../../supabase/migrations/20261210053519_math_duel_algebra_calculus_bank.sql).
- Antes de usar estudiantes reales, endurecer las RPC con una migración versionada. Validar el banco también en el servidor, limitar el estado que recibe cada rol y publicar los puntos únicamente al cerrar la ronda. Hoy el estado devuelve los nombres y los puntos acumulados a todo participante autenticado, incluso durante la ronda. Incluir el identificador de ronda en los envíos para distinguir una solicitud demorada y devolver un error explícito al ejecutar una acción en una fase o con un rol incorrecto.
- Después, incorporar el proyector con credencial de solo lectura, Realtime y Presence, tiempos y resultados históricos, métricas y exportación CSV. Validar la reconexión, el vencimiento, los envíos concurrentes y una prueba de aula con unos 25 dispositivos.
