# Maratón familiar

Juego por equipos para proyectar en la tele. Dos rondas: cultura general (con preguntas para niños, de Brasil y familiares) y 100 mexicanos dijeron.

## Cómo se juega
1. En la computadora: abre `apps/familia/`, escribe la clave docente y pulsa **Crear juego**. Proyecta esa ventana.
2. Cada equipo escanea el QR con un celular.
3. Desde la computadora: **Empezar el juego**, revelar y avanzar. Si todos contestan, la respuesta se revela sola.

En **Ajustes** se cambian puntos, rondas y equipos. Opcional: controlar desde otro celular con **Retomar un juego → Control en celular**.

Puntos: en cultura general y familiar, 100 por acierto y 5 extra al más rápido. En *100 mexicanos dijeron* se ganan solo los puntos de la fila. Si no reconoce un sinónimo, destapa el tablero y asigna la fila en Ajustes.

Los puntajes del tablero son de juego, no de una encuesta real.

## Datos
Esquema `familia` en Supabase (`supabase/migrations/20261230060000_familia.sql`). Las preguntas y respuestas están en `familia.bank`, fuera de Git. No publiques anécdotas ni nombres en este repositorio.

Borrar todas las partidas al terminar: `delete from familia.games;`

Las preguntas y el mensaje de portada viven en `familia.bank` (Supabase), fuera de Git. El tipo `order` pide escribir nombres en orden. Los fondos de la portada son fotos CC0 de Wikimedia Commons (vía Coasterpedia).
