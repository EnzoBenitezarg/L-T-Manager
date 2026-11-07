# Agente con cuerpo (AAAS) — Plan de implementación

**Objetivo:** que el panel se opere pidiéndole cosas a un bichito parado en la esquina. Lo tocás, se abre
un chat al lado, le decís qué querés, y el bichito navega, toca controles reales y muestra lo que hace.

**Arquitectura:** una capa nueva (`src/components/agente/`) que no toca la UI existente. El bichito vive
en el layout del panel, flota sobre el contenido y ejecuta una lista de pasos. Los controles reales se
marcan con `data-agente` y se tocan por DOM. Las acciones sobre datos reusan `iaHerramientas.js` y el
endpoint `/api/ia/accion` que ya existen y ya tienen aprobación y auditoría.

**Stack:** Next 16 App Router, React 19, JS plano, CSS Modules. Sin librerías nuevas. SVG inline.

**Spec:** `IDEAS.md` §3 y §5, `agents.md` §7 y §11.

## Restricciones globales

- No se rediseña ninguna pantalla. El único cambio visual permitido además del bichito es airear "Avisos".
- El bichito nunca ejecuta nada destructivo sin una confirmación explícita en la burbuja.
- El modelo elige destinos de una lista cerrada de señuelos: no puede inventar un botón que no existe.
- Todo se mueve con `transform` y `opacity`. Nada de animar layout.
- Una sola instancia por pantalla. Pausa con la pestaña oculta. Se apaga con `prefers-reduced-motion`.
- La app funciona igual con el bichito oculto. Hay un botón para apagarlo.

## Decisiones heredadas de `IDEAS.md` §0

Esta tabla manda sobre cualquier otra parte del plan.

| Decisión | Valor |
|---|---|
| Estados | Los 8 de §3.3: reposo, caminando, señalando, tocando, pensando, feliz, alerta, dormido |
| Mascota | Bichito genérico primero; variantes por rubro en la fase 4 |
| Consulta | Un pedido al agente. Los pasos de UI y las acciones confirmadas no cuentan |
| Módulo IA | Sale del menú; vive en el bichito y en ⌘K |
| Precios | 14.900 / 27.900 / 49.900, trial 14 días, 500 / 1.500 / 4.000 |
| Privacidad | Nombres sí, teléfonos y emails no |

## Ahorro de tokens

El router local resuelve la mayoría de los pedidos sin llamar al modelo. Solo lo que no matchea viaja,
y viaja acotado: máximo 40 señuelos, 800 tokens de snapshot, seis turnos de historial y 200 de salida.
Presupuesto por pedido: 3.500 de entrada. Objetivo: 0,002 dólares y 1,2 s hasta el primer token.

## Foco de revisión

Lo que puede romper esto: el bichito tapando un control en mobile; el ejecutor tocando un elemento que
existe pero está deshabilitado o fuera de pantalla; el bucle si un paso falla y no hay timeout; la burbuja
saliéndose del viewport cuando el bichito camina cerca del borde; y el costo de re-render por cada paso en
una máquina de 4 GB.

---

## Piezas

```
src/components/agente/
  AgenteProvider.jsx      contexto: estado, conversación, cola de pasos
  Bichito.jsx             SVG inline con ojos, boca, manos y pies
  bichito.module.css      reposo, caminar, señalar, tocar, feliz, alerta, dormido
  BurbujaChat.jsx         chat anclado al bichito
  burbuja.module.css      posición, flip de borde, mobile como hoja inferior
  Ejecutor.js             camina, resalta, toca, navega, espera
  senuelos.js             escanea [data-agente] y arma el catálogo
  agente.module.css       capa flotante, z-index, pointer-events
src/app/api/agente/route.js   intención + catálogo → { decir, pasos[] }
```

## Contrato de pasos

El servidor devuelve una lista corta. El cliente la ejecuta en orden.

| Paso | Campos | Qué hace |
|---|---|---|
| `decir` | texto | Muestra el texto en la burbuja |
| `resaltar` | senuelo | Camina y marca el control 800 ms |
| `tocar` | senuelo | Camina, presiona y dispara el click real |
| `ir` | ruta | Camina al ítem del menú, lo toca y navega |
| `escribir` | senuelo, valor | Toca el campo y escribe |
| `datos` | tool, args | Abre la tarjeta de aprobación de `iaHerramientas` |
| `esperar` | ms o selector | Aguarda a que aparezca el siguiente control |

Máximo 8 pasos por respuesta. Si un paso falla, se corta y se avisa; no se reintenta solo.

## Catálogo de señuelos

Cada control relevante se marca así:

```jsx
<button data-agente="turnos/nuevo" data-agente-texto="Nuevo turno">Nuevo turno</button>
```

`senuelos.js` recorre el DOM en cada cambio de ruta y arma una lista de hasta 40 entradas con id, texto y
si es peligroso. Esa lista viaja en el pedido. El modelo solo puede elegir de ahí.

---

## Tareas

### Tarea 1: Señuelos y catálogo

**Archivos:** `agente/senuelos.js`, más `data-agente` en los controles de `Sidebar.jsx`, `Turnos`,
`Cobros`, `Clientes` y `Dashboard`.

- [ ] Implementar `leerSenuelos()`: querySelectorAll de `[data-agente]`, filtra visibles, devuelve
      `[{id, texto, peligro}]` ordenado por posición en pantalla.
- [ ] Marcar 4 controles por pantalla como máximo: el primario, el secundario y los dos de navegación.
- [ ] Verificar: en la consola, `leerSenuelos()` devuelve los ids de la pantalla actual y ninguno oculto.

### Tarea 2: El bichito

**Archivos:** `agente/Bichito.jsx`, `bichito.module.css`.

- [ ] SVG de 96×96 con partes separadas: cuerpo redondo, dos ojos con pupila, boca, dos brazos con manos
      de tres dedos, dos pies. Sin detalles que no se lean a 48 px.
- [ ] Ocho estados con clase: `reposo` (respiración de 4 s), `caminando` (piernas en contrafase, rebote de
      4 px), `señalando` (brazo extendido), `tocando` (brazo baja y rebota), `pensando` (inclinado, tres
      puntos), `feliz` (ojos en arco), `alerta` (cejas y color), `dormido` (ojos cerrados, "z" flotante).
- [ ] Verificar: un botón de prueba recorre los ocho estados y no hay salto de layout.

### Tarea 3: Posición y movimiento

**Archivos:** `AgenteProvider.jsx`, `Ejecutor.js`, `agente.module.css`.

- [ ] Capa fija abajo a la derecha con `pointer-events: none`; el bichito solo recibe clicks.
- [ ] `moverA(x, y)`: `transform: translate3d()` con transición de 600 ms por cada 100 px.
- [ ] `caminarHasta(senuelo)`: lee `getBoundingClientRect()`, se para al lado (nunca encima), marca
      `caminando` y al llegar dispara `tocando`.
- [ ] Verificar: con el sidebar colapsado y expandido, el bichito llega al mismo control.

### Tarea 4: Burbuja de chat

**Archivos:** `BurbujaChat.jsx`, `burbuja.module.css`.

- [ ] Se abre al tocar el bichito. 340 px de ancho, se ancla al lado del bichito y cambia de lado si no
      entra en el viewport.
- [ ] Contenido: historial corto (máximo 6 turnos), input, botón de enviar, botón de cerrar, y una línea
      fija de "Soy una IA, revisá lo importante".
- [ ] En mobile (< 640 px) se convierte en hoja inferior con el input pegado al teclado.
- [ ] Verificar: abrir, escribir, enviar, cerrar y reabrir conserva el hilo.

### Tarea 5: El endpoint del agente

**Archivos:** `src/app/api/agente/route.js`.

- [ ] Recibe `{ mensaje, ruta, senuelos, historial }`. Exige sesión y negocio con `exigirNegocio`.
- [ ] Arma el prompt con el catálogo de señuelos y las herramientas de `iaHerramientas`.
- [ ] Devuelve JSON estricto: `{ decir, pasos: [...] }`. Validar cada paso contra el catálogo antes de
      responder; si no valida, se descarta y se pide de nuevo una vez.
- [ ] Cuota: consume una consulta de IA igual que `/api/ia`.
- [ ] Verificar: "andá a cobros" devuelve `[{ir: /cobros}]`; "creá un turno" devuelve un paso `datos`.

### Tarea 6: Ejecutor con confirmación

**Archivos:** `Ejecutor.js`, `AgenteProvider.jsx`.

- [ ] Ejecuta la lista en serie, con 12 s de timeout total y cancelación al cerrar la burbuja.
- [ ] Los pasos `datos` no se ejecutan: abren la tarjeta de aprobación existente y esperan el sí.
- [ ] Cualquier acción destructiva (borrar, anular, cancelar turno) pide confirmación en la burbuja con el
      texto exacto de lo que va a pasar.
- [ ] Verificar: pedir "anulá la última venta" no ejecuta nada hasta confirmar, y el registro queda en
      auditoría.

### Tarea 7: Integración y guías

**Archivos:** `(negocio)/layout.js`.

- [ ] Envolver el `main` con `AgenteProvider` y montar la capa. No tocar el resto del layout.
- [ ] Guía de tres pasos para el alta de turno: resaltar, tocar, explicar, siguiente.
- [ ] Estado vacío: si el negocio no tiene clientes, el bichito ofrece cargar el primero.
- [ ] Verificar: desde el dashboard, pedir "cargá un turno para mañana" completa el flujo sin abrir el
      menú a mano.

### Tarea 8: Avisos y pulido

**Archivos:** `Campana.module.css`, `Sidebar.jsx`, `bichito.module.css`.

- [ ] **El bug:** la campana de Avisos está pegada al logo y al badge de rubro porque `.wrap` no tiene
      margen y el botón no tiene altura mínima. Arreglo: `.wrap { margin: 0 var(--sp-3) var(--sp-4); }`,
      `.boton { min-height: 40px; }`, y un separador de 1 px arriba del badge de rubro.
- [ ] Revisar que el panel de avisos no se corte cuando el sidebar está colapsado.
- [ ] Respetar `prefers-reduced-motion`: el bichito se queda quieto y solo cambia de expresión.
- [ ] Verificar: el sidebar respira igual en 220 px y en 64 px, y el badge de no leídos no se monta sobre
      el texto.

## Estado de ejecución

| Tarea | Estado |
|---|---|
| 1. Señuelos y catálogo | Hecho: `senuelos.js` y `data-agente` en los ítems del menú |
| 2. Bichito | Hecho: SVG con partes separadas y los ocho estados |
| 3. Posición y movimiento | Hecho: `translate3d`, caminar, señalar, tocar |
| 4. Burbuja | Hecho: anclada, sugerencias, atajo Escape |
| 5. Endpoint `/api/agente` | Hecho: Cloudflare, contexto del negocio, catálogo cerrado, validación y cuota |
| 6. Ejecutor con confirmación | Hecho parcial: navegación, resaltado y alta de clientes en lote |
| 7. Guías | Hecho: dos fases, recuadro sobre el control y avance manual con Siguiente |
| 8. Avisos | Hecho: margen y altura mínima en `Campana.module.css` |
| 9. Posicionamiento | Hecho: cuatro posiciones alrededor del control, gana la que no lo tapa |
| 10. Recuadro | Hecho: sigue al control si el usuario scrollea |
| 11. Ocultar | Hecho: botón Ocultar en la burbuja y píldora para recuperarlo, persistido |
| 12. Perf del provider | Hecho: el agente se monta fuera del árbol del panel |
| 13. Lotes | Hecho: cliente, producto, servicio, gasto y turno vía `/api/agente/lote` |
| 14. Confirmación y deshacer | Hecho: pide confirmación desde cinco items y deshace el último lote |
| 15. Permisos | Hecho: cada entidad valida su módulo en el servidor |
| 16. Snapshot | Hecho: caché de contexto de cinco minutos con invalidación al escribir |
| 17. Precios unificados | Hecho: 14.900 / 27.900 / 49.900, 14 días, 500 / 1.500 / 4.000 |
| 18. Guías sin modelo | Hecho: tres guías fijas como respaldo si Cloudflare falla |
| 19. Métricas | Hecho: eventos `AGENTE_CONSULTA`, `AGENTE_LOTE` y `AGENTE_DESHACER` en Auditoría |
| 20. Tests del agente | Hecho: `tests/agente.test.mjs`, pasos y router |
| 21. Menú en cuatro grupos | Hecho: Operación, Catálogo, Análisis y Sistema; Panorama pasó a Números |
| 22. Plata en el contexto | Hecho: cobrado hoy, gastado hoy y fiado pendiente |
| 23. Cuota visible | Hecho: `/api/agente/estado` y línea en la burbuja |
| 24. Memoria | Hecho: el hilo sobrevive a la recarga (localStorage) |
| 25. Bandeja única | Hecho parcial: resumen de pendientes al abrir el chat |
| 26. Onboarding | Hecho: si el negocio está vacío ofrece cargar el ejemplo |
| 27. Demo borrable | Hecho: POST y DELETE con los ids guardados en Auditoría |
| 28. Reacción a datos | Hecho: alerta si hay stock bajo o deudas |
| 29. Sugerencias | Hecho: tres según la pantalla y el estado |
| 30. Accesibilidad | Hecho: Enter avanza, foco en Siguiente, `aria-live` |

Verificado de punta a punta con la cuenta demo: “andá a cobros” devuelve un paso `ir`, “cargá 3
clientes” devuelve los tres items y “cuántos clientes tengo” responde con el dato real.

Hoy el bichito entiende pedidos de navegación con el router local; no llama al modelo todavía.

## Fase 6 — Milo, el bichito con Rive

### El nombre

Se llama **Milo**. Corto, se dice igual en todo el país, suena a persona y no compite con la marca.
Se presenta una vez por sesión: *"Hola, soy Milo. Te ayudo con el negocio."* — y saluda con la mano.

Descartados: Beto (genérico), Rulo (solo barbería), Nino (infantil), Lumo (suena a producto yanqui).

### Qué es Rive CLI (investigado)

Rive es un formato de animación interactiva con máquina de estados. El **CLI** permite trabajar sin
abrir el editor: `rive create` arma un proyecto, el preview se recompila mientras editás, `rive ls`,
`rive push`, `rive pull` y `rive open` sincronizan con la cuenta, y además puede **renderizar frames
sin ventana**, simular inputs y publicar una página.

La escena se escribe en **RML** (texto) y se compila a `.riv`. Eso significa que el personaje queda
versionado en git, se revisa como código y un agente puede construirlo. Es exactamente lo que
necesitábamos para "animaciones para todo" sin depender de un editor gráfico.

### Integración

- Runtime **`@rive-app/react-canvas`** (Canvas 2D), no el de WebGL: en el Celeron prioriza compatibilidad.
- Un solo `<Rive>` dentro de la capa del agente, con `stateMachines="Milo"` y `autoplay`.
- Inputs de la máquina de estados: `saludando`, `pensando`, `senalando`, `tocando`, `feliz`,
  `alerta`, `dormido`, más un trigger `saludar`.
- Data binding para el nombre del negocio y el contador de pendientes.
- Carga diferida con `dynamic(..., { ssr: false })`, WASM precargado y archivo cacheado.

### Inventario de animaciones

| Momento | Animación |
|---|---|
| Primer ingreso de la sesión | Saludo con la mano + burbuja con el nombre |
| Reposo | Respiración y parpadeo |
| Camina hacia un control | Loop de caminata con rebote |
| Explica un paso | Señala y se inclina |
| Presiona | Gesto de toque con rebote |
| Espera al modelo | Puntos flotando |
| Cobro o cierre | Festejo breve |
| Deuda o stock bajo | Cejas y color de alerta |
| 90 s sin uso | Se sienta y duerme |
| Error o sin conexión | Se encoge de hombros |

### Rendimiento y fallback

- Presupuesto: `.riv` menor a 300 KB; una sola instancia; pausa cuando la pestaña está oculta;
  sin WebGL avanzado.
- Medición obligatoria en el equipo real: primer frame menor a 400 ms y CPU en reposo menor a 2 %.
- Si Rive falla, no hay red o el usuario pidió movimiento reducido, queda el SVG actual de
  `Bichito.jsx`. La bandera `AGENTE_RIVE` decide, y el agente funciona igual sin animación.

### Tareas

1. `rive create milo` y escena base con el esqueleto que ya existe (cuerpo, ojos, boca, manos, pies).
2. Máquina de estados con los siete estados y el saludo.
3. Compilar `public/rive/milo.riv` y versionarlo.
4. Instalar el runtime y crear `MascotaRive.jsx` con la misma interfaz que `Bichito`.
5. Bandera, fallback y medición en el equipo real.
6. Voz: Milo se presenta usando las voces naturales de Edge.

**Listo cuando:** Milo saluda al abrir la web, responde a los siete estados, no rompe sin red y
respeta los presupuestos de peso y CPU.

## Fuera de alcance

Variantes por rubro (mancuerna, tijera, zanahoria), voz, resumen diario y el rediseño del home. Eso va en
las fases 3 y 4, cuando el bichito genérico ya ejecute acciones sobre datos.

## Criterio de terminado

Un usuario entra al panel, toca el bichito, escribe "quiero cobrarle a Pepa", y ve al bichito caminar
hasta Cobros, abrir la pantalla, señalar el turno de Pepa y dejar la tarjeta de cobro lista para
confirmar. Sin tocar el menú.

