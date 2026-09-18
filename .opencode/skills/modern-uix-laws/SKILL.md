---
name: modern-uix-laws
description: Modern UX/UI laws, heuristics, and interaction patterns for SaaS dashboards like LT Manager. Covers Nielsen's 10 heuristics, Hick/Fitts/Jakob/Miller/Common Region/Proximity/Von Restorff/Doherty laws, feedback and confirmation of destructive actions, empty/loading/error state design, form UX, and WCAG 2.2 accessibility (focus, contrast, keyboard, ARIA, prefers-reduced-motion). Use when designing, auditing, or reviewing user flows and UI states.
---

# UX/UI Laws & Heurísticas (LT Manager)

Contexto: panel de gestión para pymes (turnos, reservas, pagos, caja, clientes). El usuario es el dueño o empleado: usa la app todos los días, a horas, en el celular. **El objetivo es eficiencia diaria + cero fricción + cero miedo a equivocarse.**

## 1. Leyes útiles de verdad (en orden de impacto para este producto)

- **Ley de Hick** → menos opciones por pantalla. En la acción principal de la agenda (marcar COMPLETADO / cobrar / cancelar), máx 2-3 acciones visibles; el resto entra en un menú.
- **Ley de Fitts** → targets grandes (≥44px mobile): botones de cobro, avatar de profesional en agenda, checkbox del turno. Lo frecuente cerca del pulgar (bottom).
- **Ley de Jakob** → patrones conocidos: la agenda se ve como un calendario, el estado del turno como badges, el carrito como lista. No inventes metáforas nuevas.
- **Ley de Miller / chunking** → nunca listas de >7 ítems sin agrupación: tabs, categorías, selects agrupados (`optgroup`), agenda por día.
- **Proximidad y Región común** → lo relacionado se agrupa con bordes/fondos; lo separado con aire. Un "grupo de acción" del turno comparte superficie.
- **Von Restorff (efecto de aislamiento)** → el CTA principal se distingue por posición+color, no por tres cosas a la vez. UN solo botón acento por superficie.
- **Ley del feedback (Doherty ≥ 400ms)** → toda acción con resultado: toast para guardado/cobro, skeleton para cargas lentas, deshabilitar el botón mientras se envía (evita doble clicks que duplican pagos/reservas).
- **Consistencia interna** → mismo verbo para la misma acción en toda la app ("Cobrar", "Marcar completado", "Guardar"). Cero sinónimos ("Finalizar" vs "Listo" vs "OK").
- **Prevención + recuperación de errores** → antes de borrar siempre confirmación con el nombre de lo que se borra ("¿Eliminar a Ana García?"); corregir errores de input en el mismo foco, no en un toast.

## 2. Estados obligatorios (none diseñado ≥ todos)

- **Vacío**: estado bello con explicación de PARA QUÉ sirve y CÓMO poblarlo (botón "Agregar primer servicio"). Nunca tabla vacía pelada.
- **Carga**: skeleton con la forma final (filas/cards), no spinner genérico en paneles completos.
- **Error**: mensaje claro + acción de recuperación ("Reintentar"), inline en forms (rojo bajo el campo), toast solo para transient.
- **Success**: toast corto "Listo" / check en la fila actualizada. Cero confeti; cero barras rojas falsas.

## 3. Formularios (reglas duras)

- Label ARRIBA del input (no placeholder-as-label, nunca).
- Espacio entre campos: `--sp-2`-`--sp-3`; error DEBAJO del input; helper opcional.
- Autocomplete y `inputMode` correctos (`tel`, `numeric`, `email`) en móvil de este producto (teléfono de cliente, dni, monto).
- Botón submit deshabilitado mientras carga + evita doble envío (crítico en cobro/reserva).
- Restricción de monto en ARS: validación server-side, no solo el input.
- Confirmar por separado las acciones irreversibles (cancelar turno, borrar cliente con deudas).

## 4. Accesibilidad (WCAG 2.2 AA — obligatorio)

- **Contraste**: text ≥4.5:1 sobre fondo; texto grande/Badges ≥3:1; inputs, placeholders, focus rings, error text verificados de AA.
- **Teclado**: todo es reachable con Tab; focus-visible SIEMPRE visible (ring de acento); orden lógico del DOM.
- **ARIA**: `<button>` para acciones, `<a>` para navegación, `aria-label` cuando el icono no tiene texto visible, `aria-pressed` en toggles, `role="dialog"` + focus trap en modales, `aria-live` en toasts/vacíos dinámicos.
- **prefers-reduced-motion**: desactivar todo lo que mueve (ver skill `modern-css`).
- **prefers-color-scheme**: dark mode con tokens (ya soportado por `data-theme="dark"`).
- No quitar `:focus-visible`: nunca `outline: none` sin reemplazo.

## 5. Datos y tablas (paneles)

- Números alineados a la derecha con tabular, moneda Argentina (`$`), 2 decimales solo si hay centavos reales.
- Columnas mínimas: lo que el dueño necesita para DECIDIR, no todo el modelo de datos.
- Orden/agrupación por fecha (`fecha` desc) por default; estados dudosos al final.
- Paginación o scroll infinito predecible; contador "x de y".
- En agenda (turnos): el día actual centrado, columna hora estable, profesional como columna con su color.

## 6. Audit rápido (usar la skill global `webdesign-review` para revisión completa)

- [ ] El path de la tarea diaria (agregar turno → cobrar → cierre de caja) lleva ≤3 pantallas desde la home.
- [ ] Cada acción destructiva tiene confirmación con nombre.
- [ ] No hay dos CTAs con el MISMO intención visible (duplicado).
- [ ] El toast/feedback de cada submit es inmediato (<400ms perceptible).
- [ ] Toda la app navega con teclado y tiene focus visible.
- [ ] Estados vacío/carga/error cubiertos en las rutas principales.
- [ ] Contraste AA verificado en badges, placeholders y CTAs.