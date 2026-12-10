# MateVI | Math Lab

Plataforma educativa de matemáticas y estadística del profesor Miguel Angel Millan Dorado. Integra exploración interactiva, competencias académicas y análisis del aprendizaje. El contexto maestro se conserva en [docs/contexto-matevi.md](docs/contexto-matevi.md). Para el estado verificado y las instrucciones del piloto, consulta [apps/math-duel/README.md](apps/math-duel/README.md).

## Prioridad actual

- Trabajar primero en Math Duel. El objetivo inicial es un torneo seguro y estable para una clase real. El panel completo de Learning Analytics se desarrollará después.
- Confirmar asistencia antes de generar el calendario todos contra todos. Con participantes impares, cada estudiante tiene un reto individual. Las desconexiones durante el torneo conservan el calendario.
- Permitir un intento por ejercicio. El primer acierto dentro del plazo vale 1 punto, el segundo 0.50 y los demás resultados 0. Un acierto individual vale 1. Mantener al rival en juego tras el primer acierto. El empate técnico queda pendiente de decisión.
- Conservar históricos y metadatos de preguntas para analytics. Distinguir dominio matemático, participación, tiempos y desempeño competitivo.

## Desarrollo y seguridad

- Frontend estático en GitHub Pages con rutas relativas. Mantener cada aplicación en `apps/<slug>/` y reutilizar los componentes de `assets/` cuando corresponda.
- Math Duel usa el esquema `math_duel` del proyecto Supabase `rmmcfmrbiswajpusrdno`. Inspeccionar definiciones y permisos antes de actualizar el backend. Versionar cambios SQL mediante migraciones y preservar las demás actividades y los repositorios originales.
- Mantener configuraciones docentes, nombres de estudiantes, soluciones de evaluaciones, tokens privados y claves de servicio fuera de Git y de los recursos públicos. Validar identidad, tiempo, intento único y puntuación en el servidor. La vista de proyección requiere credencial de solo lectura.
- Actualizar el README de la aplicación con el flujo, arquitectura, datos, configuración, pruebas y limitaciones. Probar los cambios desde el portal y documentar los resultados. Mostrar estadísticas con dos decimales y conservar la precisión de cálculo.
