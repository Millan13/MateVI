# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Estudiantes de preparatoria** (grupos 4010, 4020, 4030, 6010, 6040 y otros). Usan el celular en el salón para entrar a Math Duel con el QR del docente, y la computadora o el celular para explorar simuladores.
- **Docente** (el profesor Miguel Angel Millan Dorado). Prepara torneos en la computadora, proyecta la sala en el salón y consulta resultados por torneo, tema y alumno.

## Product Purpose

MateVI | Math Lab es una plataforma educativa de matemáticas y estadística que integra tres pilares: exploración interactiva (simuladores), gamificación (Math Duel y retos) y análisis del aprendizaje. El éxito inmediato es un torneo Math Duel seguro y estable en una clase real. Después se desarrollará el panel completo de Learning Analytics.

## Positioning

Math Duel organiza duelos uno contra uno en formato todos contra todos. El servidor valida la identidad, el tiempo, el intento único y la puntuación. Los alumnos resuelven con papel y lápiz y responden desde el celular. Los resultados se conservan con los metadatos de cada pregunta (tema, subtema y dificultad) para analizar el dominio matemático por separado de la participación, los tiempos y el desempeño competitivo.

## Operating Context

- Salón de clases con iluminación artificial y proyector. Los celulares de los alumnos tienen conexiones variables.
- El docente usa la computadora para crear el torneo, confirmar asistencia, generar duelos e iniciar rondas. La vista proyectada debe leerse desde el fondo del salón.
- Los alumnos entran escaneando el QR y eligiendo su nombre, o mediante un enlace individual.

## Capabilities and Constraints

- Frontend estático en GitHub Pages con rutas relativas. Cada aplicación vive en `apps/<slug>/` y comparte `assets/`.
- Math Duel usa el esquema `math_duel` de Supabase mediante RPC. Polling de 2 s (Realtime pendiente).
- Reglas de puntuación: primer acierto 1 punto, segundo acierto 0.50, reto individual correcto 1. Un intento por ejercicio. Empate técnico sin decidir.
- Estadísticas con dos decimales.
- Nunca publicar configuraciones docentes, nombres de alumnos, soluciones, tokens ni claves de servicio.
- Interfaz docente para computadora; interfaz de alumno mobile-first; vista de proyector de solo lectura (pendiente).

## Brand Commitments

- Nombre: MateVI | Math Lab. Logotipo en `assets/logo-miguel-millan.png`.
- Idioma: español (México). Tono directo y alentador con los alumnos.
- Dirección visual elegida por el docente el 2026-12-12: galería clara inspirada en HorizonX (horizonx.so/explore), con el azul de MateVI como acento.

## Evidence on Hand

- Catálogo real de actividades en `assets/catalog.js`.
- Banco de temas por grado en `apps/math-duel/topics.js`.
- No hay testimonios, métricas públicas ni capturas de clases reales; no inventarlos.

## Product Principles

1. La seguridad y la estabilidad del torneo van primero.
2. Toda la información debe encontrarse en segundos: actividades visibles de inmediato, estados claros y una sola acción principal por pantalla.
3. El servidor es la autoridad sobre el tiempo, la identidad y los puntos.
4. Los datos sirven para aprender: se separan dominio, participación, tiempo y competencia.

## Accessibility & Inclusion

WCAG 2.1 AA: contraste suficiente para proyección, foco visible, objetivos táctiles de 44 px, anuncios de estado con `role="status"`, respeto a `prefers-reduced-motion` y fórmulas que se desplazan dentro de su contenedor.
