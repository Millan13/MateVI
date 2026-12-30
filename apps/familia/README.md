# Maratón familiar

Juego por equipos para proyectar en la tele. Rondas: cultura general, 100 mexicanos dijeron, peques (LEGO, Marvel, fútbol), Brasil y anécdotas familiares.

## Cómo se juega
1. En la computadora: abre `apps/familia/`, escribe la clave docente y pulsa **Crear juego**. Proyecta esa ventana.
2. Cada equipo escanea el QR con un celular.
3. Desde la computadora: **Empezar el juego**, revelar y avanzar. Si todos contestan, la respuesta se revela sola.

En **Ajustes** se cambian puntos, rondas y equipos. Opcional: controlar desde otro celular con **Retomar un juego → Control en celular**.

Puntos: 100 por acierto y 150 para el primer equipo en acertar (la ronda de peques no premia la rapidez). En *100 mexicanos dijeron* se ganan los puntos de la fila; si el sistema no reconoce un sinónimo, el conductor asigna la fila a mano.

Los puntajes del tablero son de juego, no de una encuesta real.

## Datos
Esquema `familia` en Supabase (`supabase/migrations/20261230060000_familia.sql`). Las preguntas y respuestas están en `familia.bank`, fuera de Git. No publiques anécdotas ni nombres en este repositorio.

Borrar todas las partidas al terminar: `delete from familia.games;`
