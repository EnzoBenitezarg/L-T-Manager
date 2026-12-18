# Propósito

> **Leé esto primero.** Dice para qué existe B&T Manager, cómo se divide y qué hace Milo.
> Si otro documento lo contradice, gana este. Competencia y precios: `PRECIOS.md`.
> Estado: decidido el 11/12/2026. Hecho: los pasos 1 a 4 (el 14/12/2026: Hoy con hasta 3 propuestas y menú de 5 secciones). Ajustes en 4 grupos, portada de Negocio y Caja unificada: 16/12/2026. Falta el paso 5. Cuánto cuesta: `PRECIOS.md`.

## La frase

**Milo es el encargado de tu local. Le decís qué pasó y deja al día turnos, caja, fiado y stock. Vos aprobás.**

Ejemplo: escribís "Juan se cortó, pagó la mitad y el resto lo debe". Milo arma una sola tarjeta:
turno hecho, $4.500 cobrados y $4.500 de fiado. Tocás **Aprobar** y listo.

## Para quién

Primero **barberías y estéticas de 1 a 5 personas**. Tienen turnos, caja, fiado y productos: usan todo.
Los otros 9 rubros siguen andando, pero no se construye nada especial para ellos hasta que este funcione.

## La regla que ordena todo

**Si se puede hacer con un botón, se le puede pedir a Milo.** Una función nueva no está terminada
hasta que Milo también la sabe hacer. Únicas excepciones: la lista "Nunca", más abajo.

## Cómo se divide la app: 5 secciones

Cada sección responde una sola pregunta. Está en `src/lib/menu.js`; los nombres de las secciones no cambian según el rubro (solo Clientes toma el nombre de su pantalla, como "Socios").

| Sección | Pregunta | Qué junta de lo que hay hoy |
|---|---|---|
| **Hoy** | ¿Qué hago ahora? | Panel + Asistente IA. Es la casa de Milo |
| **Agenda** | ¿Quién viene? | Turnos, Clases, lista de espera, bloqueos, Mi zona |
| **Caja** | ¿Cuánta plata entró y quién me debe? | Cobros, Ventas, Fiado, Gastos, cierre de caja |
| **Clientes** | ¿Quiénes son y cómo los hago volver? | Clientes, Mensajes, puntos, pases, membresías |
| **Negocio** | ¿Qué vendo y cómo me va? | Servicios, Productos, Compras, Presupuestos, Números, Tu página y Ajustes |

En el celular son los botones de abajo, con Cobrar en el medio, y no hay "Más": Negocio abre una hoja con sus pantallas, el buscador y la cuenta. En los rubros sin turnos, **Stock** ocupa
el lugar de Agenda. Dentro de cada sección hay pestañas: lo de todos los días queda a un toque.

### Lo que hoy se mezcla

| Mezcla | Queda así |
|---|---|
| La burbuja Milo y la página Asistente IA (ya comparten motor) | Una sola: Milo, con el mismo historial en todos lados |
| Cobros y Ventas cobran los dos | Todo es Caja: pestañas Cobrar, Vender, Fiado, Gastos |
| Panel y Números muestran los mismos ingresos | Hoy = qué hacer. Números = cómo me fue |
| Mensajes está en "Análisis" | Va con Clientes: es hablarles |
| Configuración tiene 12 pestañas | 4: Mi negocio, Equipo, Reglas (fiado, cancelaciones, puntos), Datos. Hecho |

## La pantalla Hoy

```text
+----------------------------------------------------------+
| Buen día, Ana. Tenés 3 cosas para resolver.              |
|                                                          |
| PARA APROBAR                                             |
| +------------------------------------------------------+ |
| | Marcos debe $18.700 hace 12 días                     | |
| | Preparé el mensaje para recordarle.                  | |
| |                              [Ver]  [Ahora no]       | |
| +------------------------------------------------------+ |
| | Queda 1 shampoo. Armé el pedido de 6.                | |
| |                              [Ver]  [Ahora no]       | |
| +------------------------------------------------------+ |
|                                                          |
| SIGUE   10:30 Juan, corte                     [Cobrar]   |
| CAJA    $64.100 hoy                                      |
|                                                          |
| [ Contale a Milo qué pasó...                  ] [Enviar] |
+----------------------------------------------------------+
```

- Máximo **3 propuestas**. Si no hay nada, lo dice y muestra la agenda.
- Sin gráficos: van en Números.
- Las propuestas salen de consultas a la base, **sin gastar IA**. La IA se usa solo cuando le escribís.

## Qué puede hacer Milo

### Cuatro niveles de permiso

| Nivel | Qué incluye | Cómo se aprueba |
|---|---|---|
| **1. Mirar** | Preguntas y búsquedas | Nada |
| **2. Anotar** | Cliente, turno, gasto, stock | Un toque. Después se puede deshacer |
| **3. Plata** | Cobrar, vender, fiado, precios, caja | Muestra antes y después. Un toque |
| **4. Delicado** | Borrar, anular, cambios en lote, horarios | Muestra la lista completa. Doble confirmación |

**Nunca:** cambiar contraseñas, permisos o el plan; borrar el negocio; mandar mensajes sin que el dueño
los envíe; inventar clientes, precios o montos. Si falta un dato, pregunta.

Cada acción queda en el historial: qué pidió, qué cambió, quién aprobó. Un empleado solo puede pedir lo
que su rol permite, y eso lo controla el servidor.

### Qué sabe hoy y qué falta

Las rutas de API ya existen para casi todo: falta agregarlas a su lista de herramientas
(`src/lib/iaHerramientas.js`, hoy 18). Para mirar tiene 6 consultas de solo lectura (`src/lib/agente/consultas.js`).

| Área | Hoy | Falta |
|---|---|---|
| Preguntas | Deudores, stock, agenda de cualquier día, cómo fue un período, clientes que no vuelven, ficha de un cliente. Comisiones pendientes por persona. Las comunes sin IA | Comparar períodos |
| Clientes | Crear, editar. Un cliente nuevo se crea en la misma tarjeta que su turno o cobro | Borrar, unir repetidos |
| Turnos | Crear, editar, mover, cancelar, bloquear horarios, lista de espera | Series que se repiten |
| Servicios y productos | Crear, editar, subir precios de varios a la vez | Borrar |
| Gastos | Crear, editar | Borrar, recurrentes |
| Cobros, ventas, fiado, caja | Cobrar (todo, una parte, con descuento o propina), vender, anotar y cobrar fiado, abrir y cerrar caja | Anular, pago mixto, pases, puntos, producto fiado que baje stock |
| Compras y stock | Cargar una compra (suma stock y actualiza el costo) | Armar el pedido al proveedor |
| Mensajes y presupuestos | Mensajes de WhatsApp listos para abrir y enviar, con el dato real | Presupuestos |
| Horarios y configuración | Nada | Cambiar horarios, feriados, reglas |

## Problemas resueltos en el paso 1

1. **Dos motores:** ahora hay uno. La burbuja y la página usan `/api/agente` y todo se aprueba en `/api/ia/accion`.
2. **Turnos pisados:** crear o mover un turno usa `bloquearDia`. Falta en las series que se repiten.
3. **Promesas falsas:** Milo ya no dice que cobra, ni dice "preparé" si no hay tarjeta para aprobar.
4. **Datos inventados:** si falta un dato, lo pregunta.

## Cómo maneja la plata (paso 2)

- **Las cuentas las hace el servidor** (`src/lib/iaPlata.js`), no la IA: ella dice qué pasó y cuánto pagaron.
- **Si no cierra, pregunta:** pagó 8.000 de 9.000 y no dijo por qué, entonces pregunta si es fiado o descuento.
- **No cobra dos veces:** frena si el turno ya está cobrado, fiado o anotado hoy.
- **Sin turno también cobra:** anota el turno ya hecho junto con el cobro.
- **No se deshace con un toque:** se corrige desde su pantalla.

## Orden de trabajo

No se empieza un paso sin terminar el anterior.

| # | Paso | Listo cuando |
|---|---|---|
| 1 (hecho) | **Un solo Milo**: un motor con `iaHerramientas.js` y los 4 problemas resueltos | La burbuja y la página dan el mismo resultado |
| 2 (hecho) | **Que maneje plata**: cobrar, vender, fiado, caja | El ejemplo de Juan funciona entero con un toque |
| 3 (hecho) | **Pantalla Hoy** | Se abre y en 5 segundos se sabe qué hacer |
| 4 (hecho) | **Menú de 5 secciones** | Nadie pregunta dónde se cobra |
| 5 | **El resto**: lotes, stock, horarios, borrar | La tabla de arriba no tiene "Nada" |

**Hasta terminar el 5 no se agrega:** módulos, rubros, disfraces de la mascota ni voz.

## Cómo gastar pocos tokens

1. Primero las reglas locales (`router.js`, `intenciones.js`): cero tokens.
2. Mandar solo las herramientas del tema del pedido, no las 30.
3. Mandar un resumen del negocio y buscar el detalle solo si hace falta.
4. Últimos 6 mensajes, respuestas cortas.
5. Las propuestas de Hoy se calculan con consultas comunes, no con IA.
