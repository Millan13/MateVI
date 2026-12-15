# Math Lab | MateVI

Portal educativo modular de matemáticas y estadística.

## Desarrollo local

`python3 -m http.server 8000` y abrir http://localhost:8000.

## Publicación

GitHub Pages publica los archivos estáticos de `main` desde la raíz del repositorio. El archivo `.nojekyll` permite servir directamente el HTML, CSS y JavaScript.

- [Portal MateVI](https://millan13.github.io/MateVI/)
- [Vista docente de Math Duel](https://millan13.github.io/MateVI/apps/math-duel/?view=teacher)
- [Math Quest](https://millan13.github.io/MateVI/apps/math-quest/)

Genera el QR de la sala desde la vista docente publicada para que los celulares reciban la dirección de GitHub Pages.

## Aplicaciones

- [Math Duel](apps/math-duel/README.md) — Piloto docente y estudiante
- [Math Quest](apps/math-quest/README.md) — Rally por equipos con estaciones físicas (piloto)
- [Laboratorio de límites](apps/limites/README.md) — Simulador
- [Cuaderno interactivo de funciones](apps/cuaderno-funciones/README.md) — Funciones, estatura, logaritmos y límites con accesos directos
- [Recta tangente](apps/recta-tangente/README.md) — Simulador
- [De la secante a la tangente](apps/derivada-newton/README.md) — Simulador de derivada y movimiento
- [Trigonometría](apps/trigonometria/README.md) — Simulador
- [Continuidad](apps/continuidad/README.md) — Simulador
- [Regresión lineal](apps/regresion/README.md) — Simulador
- [Anime Analytics](apps/actividad-anime/README.md) — Enlace original
- [Reto de límites en parejas](apps/actividad-limites/README.md) — Enlace original
- [Caso Starbucks](apps/starbucks/README.md) — Por recuperar

## Seguridad

Nunca publicar configuraciones docentes, nombres de alumnos, tokens privados ni respuestas de evaluaciones. Revisar permisos de las aplicaciones originales antes de utilizarlas.

## Extensión

Crear apps/<slug>/index.html y README.md y registrar la aplicación en assets/catalog.js con su materia (`subject`) y su miniatura (`art`). Para la portada, guardar una captura real en `assets/covers/<art>.webp` (1100 px de ancho; ver [assets/covers/README.md](assets/covers/README.md)) y agregar `art` al conjunto `covers` de catalog.js; si no hay captura, dibujar la miniatura en assets/previews.js. Los simuladores usan la plantilla de los existentes (migas, descripción, panel de controles con `<output>` y lienzo). Probar localmente.

## Diseño

El sistema visual vive en [DESIGN.md](DESIGN.md) y en [site.css](assets/site.css). La información de producto está en [PRODUCT.md](PRODUCT.md).

## Contexto del proyecto

[Instrucciones del repositorio](AGENTS.md) y [contexto maestro de MateVI](docs/contexto-matevi.md).

El [sistema visual de MateVI](DESIGN.md) describe los estilos compartidos por el portal, Math Duel, Math Quest y los simuladores.
