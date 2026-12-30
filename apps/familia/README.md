# Maratón familiar

Juego por equipos para proyectar en la tele. Rondas: cultura general, 100 mexicanos dijeron, peques (LEGO, Marvel, fútbol), Brasil y anécdotas familiares.

## Cómo se juega
1. En la computadora: abre `apps/familia/`, escribe la clave docente y pulsa **Crear juego y abrir la tele**. Proyecta esa ventana.
2. En el celular del conductor: abre la misma dirección, escribe la clave y pulsa **Retomar un juego → Soy el conductor**.
3. Cada equipo escanea el QR de la tele con un celular.
4. El conductor empieza, revela y avanza. Si todos contestan, la respuesta se revela sola.

Puntos: 100 por acierto y 150 para el primer equipo en acertar (la ronda de peques no premia la rapidez). En *100 mexicanos dijeron* se ganan los puntos de la fila; si el sistema no reconoce un sinónimo, el conductor asigna la fila a mano.

Los puntajes del tablero son de juego, no de una encuesta real.

## Datos
Esquema `familia` en Supabase (`supabase/migrations/20261230060000_familia.sql`). Las preguntas y respuestas están en `familia.bank`, fuera de Git. No publiques anécdotas ni nombres en este repositorio.

Borrar todas las partidas al terminar: `delete from familia.games;`
