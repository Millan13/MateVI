# MateVI | Math Lab
## Contexto maestro del proyecto

Este documento conserva el contexto de planificación compartido por el profesor. Para conocer el estado actual de cada entrega, consulta el README correspondiente.

### 1. Visión general

MateVI es una plataforma educativa interactiva de matemáticas y estadística desarrollada por el profesor Miguel Angel Millan Dorado.

El objetivo es construir un ecosistema de aplicaciones educativas que permita a los estudiantes aprender, practicar, experimentar y competir, mientras que el profesor obtiene información cuantitativa sobre sus procesos de aprendizaje.

La plataforma debe integrar tres pilares:

- **Interactive Learning:** simuladores y herramientas de exploración matemática.
- **Gamification:** juegos, competencias y retos individuales o colaborativos.
- **Learning Analytics:** captura, procesamiento y análisis de información sobre el aprendizaje de los estudiantes.

No se pretende desarrollar únicamente una colección de aplicaciones HTML, sino una plataforma modular, escalable, reutilizable y orientada a datos.

### 2. Infraestructura actual

**Repositorio:** https://github.com/Millan13/MateVI

**Publicación prevista:** https://millan13.github.io/MateVI/

**Entorno de desarrollo:**

- VS Code.
- Codex como asistente de desarrollo.
- MacBook Air M2.
- Git y GitHub para control de versiones.
- GitHub Pages para alojamiento del frontend.
- Supabase como backend.
- PostgreSQL como base de datos.
- Supabase Realtime y Presence para aplicaciones multijugador.
- KaTeX o MathJax para renderizado matemático.

Se debe priorizar el uso de servicios gratuitos y evitar dependencias o infraestructura innecesariamente complejas.

### 3. Estructura actual del repositorio

```text
MateVI/
├── index.html
├── README.md
├── AGENTS.md
├── .gitignore
├── .nojekyll
│
├── assets/
│   ├── site.css
│   ├── catalog.js
│   └── plot.js
│
├── apps/
│   ├── math-duel/
│   ├── limites/
│   ├── recta-tangente/
│   ├── trigonometria/
│   ├── continuidad/
│   ├── regresion/
│   ├── actividad-anime/
│   ├── actividad-limites/
│   └── starbucks/
│
└── docs/
    ├── arquitectura.md
    └── recuperacion.md
```

Cada aplicación debe contar con documentación individual que describa:

- Objetivo pedagógico.
- Funcionamiento.
- Arquitectura.
- Parámetros configurables.
- Variables y funciones relevantes.
- Dependencias.
- Conexiones con el backend.
- Estructura de datos.
- Métricas capturadas.
- Instrucciones de ejecución.
- Pruebas realizadas.
- Limitaciones conocidas.
- Historial de cambios.

Los componentes que puedan reutilizarse entre aplicaciones deberán mantenerse separados de la lógica particular de cada herramienta.

### 4. Aplicaciones existentes

| Aplicación | Estado inicial |
|---|---|
| Portal principal | Implementado |
| Laboratorio de límites | Reconstruido |
| Simulador de recta tangente | Reconstruido |
| Laboratorio trigonométrico | Reconstruido |
| Simulador de continuidad | Implementado |
| Laboratorio de regresión | Implementado |
| Anime Analytics | Referencia a aplicación original |
| Reto de límites en parejas | Referencia a aplicación original |
| Math Duel | Backend inicial implementado; frontend pendiente de integrar |
| Caso Starbucks | Pendiente de recuperación |

Los repositorios originales de algunas actividades son:

- https://github.com/Millan13/actividad-limites-matematicas
- https://github.com/Millan13/Estadistica_actividades

Conservar estos repositorios y evitar modificaciones destructivas.

Las aplicaciones reconstruidas todavía requieren revisión funcional y visual antes de considerarse versiones definitivas.

---

# Primera prioridad: Math Duel

### 5. Objetivo de Math Duel

Desarrollar una aplicación multijugador de competencias académicas, inspirada en la experiencia de Kahoot, pero basada en enfrentamientos uno contra uno.

Los estudiantes resolverán ejercicios matemáticos, preferentemente utilizando papel y lápiz, y enviarán sus respuestas mediante sus dispositivos móviles.

El sistema determinará automáticamente los ganadores considerando la exactitud de la respuesta y la velocidad de resolución.

La aplicación debe ser genérica, de manera que pueda utilizarse posteriormente en matemáticas, estadística, física u otras asignaturas.

### 6. Participantes y algoritmo de competencia

El grupo inicial tiene 21 estudiantes. Sin embargo, la aplicación no debe depender de un número fijo de participantes.

Implementar un algoritmo Round Robin con aleatorización inicial de participantes y, cuando sea conveniente, del orden de las rondas.

**Número par de participantes:**

- Número de rondas: n − 1.
- Duelos por ronda: n / 2.
- No existen retos individuales.
- Todos se enfrentan exactamente una vez contra cada compañero.

**Número impar de participantes:**

- Número de rondas: n.
- Duelos por ronda: (n − 1) / 2.
- Un reto individual por ronda.
- Cada participante realiza exactamente un reto individual durante el torneo.

Ejemplo para 21 estudiantes:

- 21 rondas.
- 10 duelos simultáneos por ronda.
- 210 duelos totales.
- 21 retos individuales.
- 441 oportunidades de respuesta.

El calendario debe generarse después de confirmar la asistencia.

Una vez iniciado el torneo, no se deben recalcular automáticamente los enfrentamientos ante desconexiones temporales.

### 7. Sistema de puntuación

| Resultado | Puntos |
|---|---:|
| Primer participante que responde correctamente | 1.00 |
| Segundo participante que responde correctamente dentro del tiempo | 0.50 |
| Respuesta incorrecta | 0.00 |
| Respuesta fuera de tiempo | 0.00 |
| Sin respuesta | 0.00 |
| Reto individual correcto dentro del tiempo | 1.00 |
| Reto individual incorrecto | 0.00 |

Permitir un único intento válido por ejercicio.

Cuando un estudiante gana un duelo, su rival debe poder continuar resolviendo el ejercicio para conseguir medio punto.

Una respuesta incorrecta no impide que el otro participante obtenga un punto si acierta dentro del tiempo.

En caso de llegadas prácticamente simultáneas, considerar posteriormente un mecanismo de empate técnico. La regla definitiva todavía no ha sido acordada.

### 8. Tipos de preguntas

Inicialmente se deben soportar dos formatos:

**Opción múltiple**

- Enunciado.
- Expresiones matemáticas en LaTeX.
- Opciones de respuesta.
- Una única opción correcta.
- Distractores diseñados pedagógicamente.

**Respuesta numérica entera**

- Enunciado.
- Expresiones matemáticas en LaTeX.
- Campo de respuesta numérica.
- Validación de enteros positivos, negativos y cero.

Cada pregunta deberá contar con metadatos:

```json
{
  "question_id": "lim_001",
  "version": 1,
  "subject": "calculo",
  "topic": "limites",
  "subtopic": "factorizacion",
  "difficulty": "medium",
  "type": "integer",
  "prompt": "\\lim_{x\\to3}\\frac{x^2-9}{x-3}",
  "answer": 6,
  "seconds": 60,
  "skills": [
    "factorizacion",
    "evaluacion_de_limites"
  ]
}
```

Este JSON es un ejemplo conceptual del modelo deseado. El backend existente utiliza una estructura ligeramente diferente y deberá revisarse antes de realizar modificaciones.

Las soluciones correctas deben permanecer exclusivamente en el servidor o en configuraciones docentes privadas.

### 9. Flujo de la competencia

#### Etapa 1. Creación de la sala

El profesor configura:

- Nombre del torneo.
- Grupo.
- Participantes.
- Banco de ejercicios.
- Temas.
- Tiempo máximo por ejercicio.
- Reglas de puntuación.

#### Etapa 2. Sala de espera

Los alumnos ingresan desde sus dispositivos.

El profesor puede observar:

- Número total de participantes.
- Alumnos conectados.
- Alumnos pendientes.
- Alumnos desconectados.
- Alumnos ausentes.

Debe existir un mecanismo para identificar de forma segura a cada estudiante.

Idealmente, implementar acceso mediante código de sala o QR acompañado de una credencial individual.

#### Etapa 3. Asignación de duelos

Una vez confirmada la asistencia, se genera el calendario.

Cada estudiante visualiza:

- Nombre de su contrincante.
- Ronda actual.
- Puntuación acumulada.
- Tiempo disponible.
- Botón «Estoy listo».

El profesor visualiza todos los enfrentamientos y el estado de preparación de cada participante.

#### Etapa 4. Inicio sincronizado

El profesor inicia la ronda.

Todos los dispositivos muestran:

3 — 2 — 1 — ¡Comienza!

El servidor determina la hora oficial de inicio y finalización.

La pregunta permanece oculta hasta el comienzo de la ronda.

#### Etapa 5. Resolución

Cada estudiante resuelve el ejercicio y envía su respuesta.

El backend debe:

- Verificar la identidad.
- Verificar que la ronda esté activa.
- Verificar el plazo de entrega.
- Impedir intentos duplicados.
- Registrar el tiempo de recepción.
- Validar la respuesta.
- Asignar automáticamente los puntos.

No mostrar la solución correcta mientras existan participantes resolviendo el ejercicio.

Si todos los participantes envían su respuesta, la ronda podrá finalizar anticipadamente.

#### Etapa 6. Resultados

Mostrar:

- Ganador del duelo.
- Puntos obtenidos.
- Tiempo de resolución.
- Respuesta correcta.
- Puntuación acumulada.
- Clasificación general.

#### Etapa 7. Finalización del torneo

Generar:

- Clasificación final.
- Número de victorias.
- Número de aciertos.
- Precisión matemática.
- Tiempo promedio de respuestas correctas.
- Desempeño por tema.
- Reconocimientos adicionales.

### 10. Interfaces requeridas

#### Interfaz docente

Optimizada para computadora:

- Creación y administración de torneos.
- Control de asistencia.
- Sala de espera.
- Monitoreo de conexiones.
- Generación de enfrentamientos.
- Inicio de rondas.
- Monitoreo de respuestas.
- Resultados.
- Exportación de información.

#### Interfaz del estudiante

Diseño mobile-first:

- Acceso al torneo.
- Información del contrincante.
- Confirmación de preparación.
- Cuenta regresiva.
- Pregunta matemática.
- Campo de respuesta.
- Cronómetro.
- Resultados personales.
- Historial de partidas.

#### Interfaz del proyector

Diseño para visualizarse desde el salón:

- Sala de espera.
- Enfrentamientos.
- Cuenta regresiva.
- Cronómetro.
- Resultados de rondas.
- Clasificación.

Esta interfaz debe tener permisos de solo lectura y no depender de compartir credenciales de administración.

### 11. Backend existente en Supabase

Actualmente existe un backend inicial en el proyecto:

- Proyecto: intercambio-navideno.
- Project reference: rmmcfmrbiswajpusrdno.
- Esquema independiente: math_duel.

Tablas existentes:

- games.
- players.
- matches.
- answers.
- setup_secret.

Funciones existentes:

- public.md_create.
- public.md_create_secure.
- public.md_action.

El backend ya tiene implementada una primera versión de:

- Generación de enfrentamientos.
- Adaptación a participantes pares e impares.
- Asignación de puntos.
- Validación de respuestas.
- Registro de tiempos.
- Control de rondas.
- Identificación mediante tokens individuales.

Se realizaron pruebas SQL para torneos de 20 y 21 participantes, ausencia de enfrentamientos repetidos y asignación de puntuaciones.

Antes de modificar el backend:

1. Inspeccionar las tablas y funciones existentes.
2. Recuperar sus definiciones SQL.
3. Documentar el estado actual.
4. Revisar seguridad y permisos.
5. Incorporar cambios mediante migraciones versionadas.

No eliminar el esquema existente ni modificar las tablas de las demás actividades.

La versión inicial utilizaba polling cada dos segundos. Se desea migrar a Supabase Realtime y Presence.

### 12. Seguridad

- Activar y revisar Row Level Security.
- No publicar claves service_role.
- No publicar tokens docentes.
- No publicar nombres de estudiantes en GitHub.
- No publicar configuracion_docente.json.
- No almacenar respuestas correctas en JavaScript público.
- No utilizar el reloj del dispositivo para determinar al ganador.
- Validar las operaciones sensibles en el servidor.
- Garantizar que las operaciones de asignación de puntos sean atómicas.
- Gestionar correctamente condiciones de carrera.
- Evitar que un participante pueda responder en nombre de otro.
- Permitir reconexiones sin perder información.
- Revisar la autorización de las funciones SECURITY DEFINER existentes.

La seguridad del piloto todavía debe revisarse antes de utilizarse con estudiantes reales.

---

# Learning Analytics

### 13. Visión del módulo analítico

Learning Analytics será un componente transversal de MateVI.

El objetivo es utilizar los datos generados por las aplicaciones para comprender cómo aprenden los estudiantes, identificar dificultades y mejorar las estrategias docentes.

No limitar la captura de información a una calificación final.

La plataforma deberá distinguir entre:

- Conocimiento matemático.
- Fluidez de resolución.
- Participación.
- Evolución temporal.
- Dificultades específicas.
- Desempeño competitivo.

La velocidad no debe interpretarse automáticamente como un indicador de mayor conocimiento.

### 14. Modelo conceptual de datos

A largo plazo, se propone contar con las siguientes entidades:

```text
students
groups
enrollments

subjects
topics
skills

applications
activities
activity_sessions

questions
question_versions
question_skills

attempts
learning_events

tournaments
rounds
matches
```

Este modelo es una propuesta de evolución. No crear todas las tablas inmediatamente sin revisar primero el backend existente.

Se debe priorizar un modelo consistente que permita integrar diferentes aplicaciones posteriormente.

Cada estudiante deberá contar con un identificador persistente, independiente de su nombre y del torneo en el que participa.

Las preguntas deberán tener identificadores y versiones persistentes.

### 15. Granularidad de la información

La unidad básica de análisis será el intento de resolución de un ejercicio por estudiante.

Para Math Duel se propone registrar:

```text
attempt_id
student_id
group_id
activity_id
session_id
tournament_id
round_id
match_id
question_id
question_version
subject_id
topic_id
subtopic_id
difficulty
question_type
opponent_id
is_individual
started_at
submitted_at
response_time_ms
time_limit_ms
submitted_answer
is_correct
attempt_status
points_earned
is_winner
created_at
```

Los intentos sin respuesta también deben quedar representados mediante un estado explícito.

Distinguir entre:

- Respuesta correcta.
- Respuesta incorrecta.
- Tiempo agotado.
- Sin respuesta.
- Desconexión.
- Ausencia.
- Ronda cancelada.

Esto permitirá evitar interpretaciones incorrectas al calcular indicadores.

### 16. Registro de eventos

Además de los intentos, considerar una tabla de eventos educativos.

Ejemplos:

```text
session_joined
session_disconnected
session_reconnected
match_assigned
student_ready
round_started
question_displayed
answer_submitted
answer_validated
round_finished
hint_requested
activity_completed
```

No almacenar eventos redundantes, como actualizaciones del cronómetro cada segundo.

Registrar únicamente eventos que tengan utilidad operativa o analítica.

### 17. Métricas individuales

#### Precisión matemática

Número de respuestas correctas dividido entre el número de respuestas enviadas.

#### Tasa de resolución

Número de ejercicios correctos dividido entre el número de ejercicios asignados y válidos.

#### Tasa de participación

Número de ejercicios respondidos dividido entre el número de ejercicios asignados y válidos.

#### Tiempo de resolución

Calcular sobre las respuestas correctas:

- Media.
- Mediana.
- Desviación estándar.
- Percentiles.
- Tiempo relativo al límite disponible.

#### Desempeño competitivo

- Victorias.
- Derrotas.
- Puntos acumulados.
- Porcentaje de victorias.
- Posición en el torneo.

Excluir los retos individuales al calcular porcentajes de victorias contra otros estudiantes.

#### Desempeño académico

- Aciertos por tema.
- Aciertos por subtema.
- Aciertos por dificultad.
- Aciertos por tipo de pregunta.
- Evolución de la precisión.
- Evolución del tiempo de resolución.

### 18. Métricas por pregunta

- Porcentaje de aciertos.
- Porcentaje de errores.
- Porcentaje de ejercicios no respondidos.
- Tiempo mediano de resolución correcta.
- Distribución de respuestas.
- Frecuencia de selección de distractores.
- Diferencias entre dificultad asignada y dificultad observada.
- Capacidad de discriminación del reactivo, cuando exista una muestra suficiente.

Los resultados obtenidos con grupos pequeños deben interpretarse de manera descriptiva y no como estimaciones robustas de dificultad o discriminación.

### 19. Métricas grupales

- Precisión general.
- Distribución de resultados.
- Temas con mayor dificultad.
- Temas con mejores resultados.
- Participación por sesión.
- Evolución del grupo.
- Diferencias en tiempos de resolución.
- Matriz de estudiantes contra temas.

### 20. Panel de Learning Analytics

Desarrollar posteriormente un dashboard docente con filtros por:

- Estudiante.
- Grupo.
- Asignatura.
- Tema.
- Subtema.
- Actividad.
- Periodo.
- Nivel de dificultad.

Visualizaciones deseadas:

- Heatmap de estudiantes contra temas.
- Curvas de aprendizaje.
- Distribuciones de tiempos.
- Diagramas de dispersión de precisión contra velocidad.
- Comparaciones entre actividades.
- Análisis de errores frecuentes.
- Clasificación de preguntas por dificultad observada.
- Evolución individual.

Toda visualización debe mostrar el tamaño de muestra correspondiente.

El acceso a información académica individual debe estar restringido al profesor autorizado.

### 21. Modelos analíticos futuros

Una vez que exista suficiente información histórica, explorar:

- Classical Test Theory.
- Item Response Theory (IRT).
- Rasch Models.
- Bayesian Knowledge Tracing.
- Learning Curves.
- Modelos de recomendación de ejercicios.
- Detección de patrones de dificultad.
- Personalización del aprendizaje.

Estos modelos no deben implementarse prematuramente.

Primero construir una base de datos confiable, obtener observaciones suficientes, revisar sesgos y establecer criterios de validación.

No utilizar los resultados para etiquetar permanentemente a estudiantes ni realizar diagnósticos psicológicos o cognitivos.

### 22. Accesibilidad y equidad

La plataforma debe contemplar estudiantes con distintas necesidades educativas.

Considerar:

- Tiempos configurables.
- Tipografía legible.
- Contraste adecuado.
- Navegación sencilla.
- Retroalimentación clara.
- Reducción de estímulos innecesarios.
- Opciones de accesibilidad.
- Actividades no competitivas.

Los estudiantes con mayor velocidad de resolución no necesariamente tienen mayor dominio matemático.

Las métricas académicas y competitivas deben mantenerse separadas.

---

# Plan de implementación

### 23. Fase inicial

Concentrar los esfuerzos en Math Duel.

Orden recomendado:

1. Inspeccionar el repositorio.
2. Revisar el backend existente.
3. Incorporar el HTML piloto disponible o reconstruirlo conservando el contrato del backend.
4. Documentar las funciones y tablas existentes.
5. Revisar seguridad y autorización.
6. Implementar las interfaces docente, estudiante y proyector.
7. Integrar Supabase Realtime y Presence.
8. Implementar la cuenta regresiva sincronizada.
9. Implementar el cronómetro.
10. Integrar KaTeX.
11. Validar el algoritmo Round Robin.
12. Validar la asignación de puntuaciones.
13. Registrar tiempos y eventos analíticos.
14. Implementar exportación de resultados en CSV.
15. Realizar pruebas con múltiples dispositivos.

### 24. Pruebas de aceptación

Verificar como mínimo:

- Torneos con 2, 3, 4, 20 y 21 participantes.
- Ausencia de enfrentamientos repetidos.
- Un único reto individual por estudiante cuando el número sea impar.
- Ausencia de retos individuales cuando sea par.
- Respuestas correctas e incorrectas.
- Respuestas fuera del tiempo permitido.
- Intentos duplicados.
- Envíos simultáneos.
- Asignación de 1, 0.5 y 0 puntos.
- Recarga de la aplicación.
- Desconexión y reconexión.
- Ausencia de estudiantes antes de iniciar.
- Protección de soluciones.
- Acceso no autorizado a operaciones docentes.
- Consistencia de las métricas generadas.
- Prueba de carga con aproximadamente 25 dispositivos.

### 25. Estándares de desarrollo

- Mantener el código modular.
- Evitar duplicación innecesaria.
- Utilizar nombres descriptivos.
- Documentar funciones relevantes.
- Mantener las migraciones SQL versionadas.
- Utilizar rutas relativas compatibles con GitHub Pages.
- Separar configuraciones privadas del código público.
- No introducir cambios destructivos sin autorización.
- Documentar decisiones arquitectónicas.
- Actualizar los README después de cada cambio importante.
- Mostrar resultados estadísticos con dos decimales, conservando la precisión original en los cálculos.
- Priorizar componentes reutilizables.
- Mantener Git como fuente de verdad del código.

### 26. Instrucción inicial para Codex

Comenzar trabajando exclusivamente sobre Math Duel.

Realizar primero una inspección del repositorio y del estado del backend. Identificar las funcionalidades existentes, los archivos faltantes, los riesgos de seguridad y las incompatibilidades entre la implementación actual y este documento.

Elaborar un plan de implementación por etapas y proceder con los cambios necesarios.

No desarrollar todavía el dashboard completo de Learning Analytics, pero garantizar que la estructura de datos de Math Duel permita construirlo posteriormente sin perder información histórica.

Antes de considerar terminada una funcionalidad, realizar pruebas y actualizar su documentación.

Priorizar una versión estable, segura y funcional que pueda utilizarse en una clase real.
