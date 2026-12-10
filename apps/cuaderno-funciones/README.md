# Cuaderno interactivo de funciones

Cuaderno de Matemáticas VI para estudiar funciones, dominio y codominio con ejemplos, mediciones y gráficas. Se integró el HTML `cuaderno_limites_mapeo_intervalos_zoom.html` suministrado por el profesor.

## Capítulos

| Capítulo | Contenido |
|---|---|
| [Funciones y ejemplos guiados](./?seccion=funciones) | Definición, diagramas de flechas, relaciones válidas e inválidas, pares ordenados y construcción de gráficas. |
| [Función Estatura](./?seccion=estatura) | Carga de una lista CSV o TXT, registro de medidas, tabla, estadísticas y agrupación de estaturas iguales. Los datos se procesan en la pestaña. |
| [Repaso de logaritmos](./?seccion=logaritmos) | Retos sobre bases y argumentos, cálculo paso a paso, propiedades y comparación de gráficas con zoom y desplazamiento. |
| [Cuaderno de límites](./?seccion=limites) | Intuición e historia, sucesiones, series, aproximación, límites laterales, propiedades y mapeo de intervalos en el laboratorio ε–δ. |

Cada módulo tiene una ficha en **Simulaciones**. Las fichas abren el capítulo mediante `?seccion=` y las pestañas del cuaderno permiten cambiar de tema durante la sesión. Los controles y las actividades originales comparten una página para conservar su estado mientras la pestaña sigue abierta.

## Ejecución y datos

Desde la raíz de MateVI, ejecuta `python3 -m http.server 8000` y abre `http://localhost:8000/#simulaciones`. El cuaderno usa HTML, CSS, SVG, JavaScript y el MathJax incluido en el archivo original. MathJax y los logotipos se sirven como archivos locales. Las listas y las estaturas se mantienen en memoria y se pierden al recargar. Esta actividad funciona sin una cuenta ni conexión con Supabase.

Los ajustes de intervalos, tolerancias, bases y zoom se realizan desde los controles del cuaderno. Conserva el índice interno para saltar a las subsecciones del capítulo de límites.

## Verificación

En Chrome se probaron los enlaces del catálogo, los cuatro capítulos, la conservación del estado al cambiar de pestaña, la carga CSV, las mediciones, el cálculo y el zoom de logaritmos, las sucesiones, las series y los controles del laboratorio ε–δ. La navegación interna también se probó con un tamaño de pantalla móvil.
