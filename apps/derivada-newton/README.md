# De la secante a la tangente

Simulador de derivada de Matemáticas VI que relaciona el desplazamiento en una recta con las pendientes de las secantes y la tangente. Se integró el HTML `simulador_derivada_newton_v4.html` suministrado por el profesor.

## Funcionamiento

- Seleccionar una función cuadrática, cúbica, oscilatoria o de frenado. Alternar entre las variables `x` y `t` y entre `Δx` y `h`.
- Mover el punto inicial y el incremento. **Simular** anima el movimiento lineal. **Acercar paso** reduce un cuarto del incremento y añade una fila a la tabla.
- **Ver Tangente y Límite** muestra la tangente y las notaciones de Newton, Leibniz, Lagrange y Cauchy. **Reiniciar** recupera los valores iniciales y limpia el historial de aproximaciones.

## Ejecución

Desde la raíz, ejecuta `python3 -m http.server 8000` y abre **Simulaciones → De la secante a la tangente** en el portal. El simulador usa HTML, CSS, dos elementos Canvas y JavaScript. Las expresiones matemáticas usan KaTeX 0.16.11 con las rutas de respaldo y el formato HTML alternativo del archivo original. La tabla y los controles conservan el estado en memoria mientras la pestaña sigue abierta. Esta actividad funciona sin una cuenta ni conexión con Supabase.

## Verificación

En Chrome se comprobaron el selector de funciones, el paso de aproximación, la tabla, (x) y (t), el cambio a (h), la animación, la tangente, las cuatro notaciones y el reinicio. El acceso y el paso de aproximación también se probaron con un tamaño de pantalla móvil.
