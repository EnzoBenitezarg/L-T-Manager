# B&T Manager — Ideas y ejecución

> **Documento vivo.** Todo lo que queremos construir, cómo se ve y cómo se implementa.
> Si sos un agente: leé esto **antes** de tocar pantallas, componentes o copys.
>
> **Regla de conflicto:** si el código contradice este documento, gana el código y se corrige el
> documento el mismo día. Si el documento contradice una decisión de la sección 0, gana la sección 0.

---

## 0. Decisiones cerradas

Esto es la fuente única. Si algo más abajo dice otra cosa, manda esta tabla.

| Decisión | Valor |
|---|---|
| Precios | Básico 14.900 · Pyme 27.900 · Empresa 49.900 |
| Trial | 14 días, sin tarjeta |
| Consultas IA | 500 · 1.500 · 4.000 por mes |
| Qué cuenta como consulta | Un pedido al agente. Los pasos de UI y las acciones confirmadas no cuentan |
| Nombres de plan | Básico, Pyme, Empresa (el código usa STARTER, PYME, EMPRESA) |
| Estados del agente | 8, definidos una sola vez en §3.3 |
| Mascota | Un bichito genérico primero; variantes por rubro después |
| Módulo IA | Sale del menú: vive en el bichito y en ⌘K |
| Cobro | Un solo camino: desde Cobros. Ventas solo vende productos |

**Deuda declarada:** `src/lib/planes.js` hoy tiene 12.900 / 22.900 / 39.900, 7 días y 400 / 1.000 /
2.500. `agents.md` tiene una tercera lista, 17.900 / 34.900 / 74.900. Las dos se alinean a esta tabla
en la Fase 1. Hasta entonces, esta tabla es la verdad comercial y el código es la verdad técnica.

---

## 1. Qué es B&T Manager

**Un AAAS — *Agent as a Service* — para el negocio de la calle.**

No es un panel con un chatbot. Es un agente que conoce el negocio, dice qué hacer y lo hace con permiso.
El panel es donde el agente trabaja.

- **Para quién:** dueños de barberías, estéticas, gimnasios, almacenes, farmacias, restaurantes. Gente
  que trabaja doce horas y no tiene tiempo de aprender un sistema.
- **Qué resuelve:** turnos pisados, fiado en cuaderno, stock a ojo, caja que no cierra.
- **Diferencia:** los demás venden software; nosotros vendemos un empleado que ya sabe usar el software.

---

## 2. Principios de producto

1. **El agente primero.** Las cinco acciones que sostienen el negocio —crear turno, cobrar, anotar
   fiado, reponer stock y ver la caja— se pueden completar pidiéndoselas al agente. El botón es el
   atajo del que ya sabe; no el único camino.
2. **Una tarea, un camino.** Si hay dos formas de cobrar, sobra una.
3. **Palabras del mostrador.** Se dice “fiado”, “plata”, “turno”, “reponer”. Nunca “kardex”, “entidad”,
   “módulo”.
4. **Nada destructivo sin confirmación.** Borrar, anular y cancelar piden confirmación explícita y
   dejan registro en auditoría. No prometemos deshacer lo que no se puede deshacer.
5. **Si hay que explicarlo, está mal diseñado.** La interfaz se explica sola o la explica el agente.

---

## 3. El agente

### 3.1 Identidad

- Se llama **Milo**. Habla en segunda persona, español neutro, sin diminutivos ni signos de admiración.
- Frases cortas. Nunca más de tres líneas seguidas.
- No usa jerga técnica ni habla de “módulos”, “registros” o “entidades”.
- Declara que es una IA en la primera respuesta de cada conversación.

### 3.2 Capacidades

| Capacidad | Estado | Dónde vive |
|---|---|---|
| Leer datos del negocio | ✅ hecho | `src/app/api/ia/route.js` → `obtenerContextoDelNegocio` |
| Responder en streaming | ✅ hecho | mismo archivo, rama `stream` |
| Proponer acciones con aprobación | ✅ hecho | `src/lib/iaHerramientas.js` + `TarjetaAccion` |
| Navegar y tocar controles | ❌ falta | `src/components/agente/` |
| Guiar paso a paso | ❌ falta | `src/lib/agente/guias.js` |
| Hablar y escuchar | ⚠️ parcial | Web Speech API en `(negocio)/ia/page.js` |
| Resumen diario precomputado | ❌ falta | `src/lib/agente/snapshot.js` |

### 3.3 Estados

Ocho, y son los mismos para el agente y para el bichito. No hay otra lista.

| Estado | Cuándo | Cómo se ve |
|---|---|---|
| `reposo` | Sin interacción | Quieto, respiración sutil de 4 s |
| `caminando` | Va hacia un control | Piernas en contrafase, rebote de 4 px |
| `señalando` | Marca un control | Brazo extendido, control resaltado |
| `tocando` | Presiona | Brazo baja, rebote, el control se activa |
| `pensando` | Espera al modelo | Inclinado, tres puntos |
| `feliz` | Acción completada | Ojos en arco, check breve |
| `alerta` | Algo urgente | Cejas y color de aviso, globo de texto |
| `dormido` | 90 s sin uso | Ojos cerrados, “z” flotante |

### 3.4 Límites (no negociables)

- No inventa datos: todo sale de la base.
- No ejecuta nada sin aprobación explícita.
- No ve otros negocios: toda consulta filtra por `negocioId`.
- No da consejos legales ni impositivos: deriva.
- No inventa controles: solo puede tocar lo que existe en el catálogo de señuelos.

### 3.5 Permisos por rol

El servidor valida, no el componente. Un empleado no puede pedir lo que no puede hacer.

| Rol | Puede pedir | No puede pedir |
|---|---|---|
| Dueño | Todo | — |
| Encargado | Todo menos configuración y equipo | Cambiar plan, invitar gente |
| Empleado | Turnos, clientes, cobros, ventas | Gastos, compras, configuración, equipo |

Si el pedido cae en un módulo apagado o en una acción fuera del rol, el agente lo dice en una frase y
ofrece lo que sí puede hacer.

### 3.6 Privacidad: qué sale al modelo

| Dato | Sale | Por qué |
|---|---|---|
| Nombres de clientes | Sí | Sin nombres las respuestas no sirven |
| Montos, deudas, stock | Sí | Es el trabajo del agente |
| Teléfonos y emails | No | Se reemplazan por “el cliente” |
| Datos de otro negocio | Nunca | Filtro por `negocioId` en cada consulta |

Esto se declara en la política de privacidad y se explica en la burbuja la primera vez.

---

## 4. La mascota

### 4.1 Ahora: un bichito

Un solo personaje para todos los rubros hasta que el flujo funcione. Cuerpo redondo, dos ojos con
pupila, boca, dos brazos con manos de tres dedos, dos pies. SVG inline de 96×96 con las partes
separadas para animarlas por separado.

**Por qué genérico primero:** once SVG antes de validar la interacción es trabajo tirado. Cuando el
bichito navegue bien, se cambia la forma y se reusan las animaciones.

### 4.2 Después: una variante por rubro

Mismo esqueleto, misma animación, distinta silueta.

| Rubro | Forma |
|---|---|
| Barbería | Tijera con patas |
| Estética | Frasco de esmalte con carita |
| Gimnasio | Mancuerna con ojos y piernas |
| Comercio | Bolsa de compras |
| Almacén | Caja de cartón con tapa |
| Carnicería | Hueso con moño |
| Verdulería | Zanahoria con hojas |
| Ferretería | Llave inglesa |
| Farmacia | Cápsula partida al medio |
| Restaurante | Un cuerpo con tenedor y cuchillo como brazos |
| Lavandería | Burbuja de jabón |

### 4.3 Qué hace

| Acción | Cómo se ve |
|---|---|
| Caminar | Se mueve por la pantalla con balanceo de piernas y brazos |
| Señalar | Extiende un brazo hacia el control y lo resalta |
| Tocar | Camina, presiona con la mano y dispara el click real |
| Navegar | Camina al ítem del menú, lo toca y recién ahí cambia de página |
| Reaccionar | Se alegra al cobrar, se preocupa con stock bajo |
| Dormir | A los 90 segundos sin uso se sienta y descansa |

### 4.4 Implementación

```
src/components/agente/
  AgenteProvider.jsx     contexto: estado, conversación, cola de pasos
  Bichito.jsx            SVG con partes separadas
  BurbujaChat.jsx        chat anclado al bichito
  Ejecutor.js            camina, resalta, toca, navega
  senuelos.js            escanea [data-agente] y arma el catálogo
  bichito.module.css
  burbuja.module.css
```

- **Posición:** `transform: translate3d(x, y, 0)`. Nunca `top/left`.
- **Caminar:** transición de 600 ms cada 100 px; brazos y piernas en contrafase.
- **Tocar:** `getBoundingClientRect()` del señuelo, se para al lado (nunca encima), dispara el `onClick`
  real y vuelve a reposo.
- **Rendimiento:** una sola instancia. Solo `transform` y `opacity`. Pausa con la pestaña oculta. Se
  apaga con `prefers-reduced-motion`.
- **Accesibilidad:** el dibujo es `aria-hidden`; el texto va en la burbuja. Todo se puede hacer con
  teclado sin tocar al bichito. Hay un botón “Ocultar mascota” en Configuración y la app funciona igual.

---

## 5. La experiencia

### 5.1 Navegación

La app se ve **siempre completa**. No hay modo simple ni avanzado: el menú muestra todo, ordenado en
cuatro grupos para que se encuentre rápido sin esconder nada.

```
OPERACIÓN        CATÁLOGO          ANÁLISIS         SISTEMA
Hoy              Servicios         Números          Configuración
Turnos           Productos         Mensajes
Clientes         Compras
Cobros           Presupuestos
Ventas
Gastos
Mi zona *
```

`*` Mi zona solo aparece para empleados. Los quince módulos actuales se reparten así: dashboard pasa a
ser **Hoy**; panorama se muestra como **Números**; el módulo **IA** sale del menú y vive en el bichito
y en ⌘K; el resto conserva su nombre.

Los grupos se separan con una línea y un rótulo chico; no se colapsan. El agente puede señalar cualquier
ítem y explicar para qué sirve.

### 5.2 Home “Hoy”

Deja de ser un tablero de métricas y responde “¿qué hago hoy?”.

```
┌────────────────────────────────────────────────────────────┐
│  Hoy                                        👤 B&T   [⌘K]  │
│                                                            │
│  Buenos días, Nacho.                                       │
│  Tenés 7 turnos, 2 señas sin confirmar y shampoo bajo.     │
│  ¿Qué hacemos?                                             │
│  [ Cobrar ]  [ Ver agenda ]  [ Reponer ]                   │
│                                                            │
│  7 turnos    $42.300     $18.700     3                     │
│  de hoy      en caja     te deben    reponer               │
│                                                            │
│  14:30 Ana    Corte    ✓                                   │
│  15:00 Pedro  Color    ·     ← el agente señala acá        │
└────────────────────────────────────────────────────────────┘
```

### 5.3 Onboarding (3 pasos, 5 minutos)

1. Elegís el rubro → el panel se arma.
2. Botón **“Cargar datos de ejemplo”** → el panel aparece lleno. Todo lo cargado queda marcado con
   `esDemo: true` y hay un botón **“Borrar ejemplos”** que se lleva solo eso. Nunca se mezcla con datos
   reales.
3. El agente propone las tres primeras tareas: crear turno, cobrar, anotar fiado.

### 5.4 Lenguaje

| No decir | Decir |
|---|---|
| Panorama | Números |
| Kardex | Movimientos |
| Presupuestos | Cotizaciones |
| Membresías | Cuotas |
| Entidad / registro | Cliente, turno, producto |
| Configuración → Secciones | “Qué querés ver en el menú” |

---

## 6. Implementación

### 6.1 El contrato de señuelos

Cada control que el agente puede tocar lleva dos atributos:

```jsx
<button data-agente="turnos/nuevo" data-agente-texto="Nuevo turno">Nuevo turno</button>
```

`senuelos.js` recorre el DOM en cada cambio de ruta, filtra los visibles y arma una lista de hasta 40
entradas `{id, texto, peligro}`. Esa lista viaja en el pedido. **El modelo solo puede elegir de ahí:**
si devuelve un id que no está, se descarta.

### 6.2 Cómo se ejecuta un pedido

1. El usuario toca al bichito y escribe.
2. El cliente manda `{mensaje, ruta, senuelos, historial}` a `POST /api/agente`.
3. El servidor responde `{decir, pasos[]}`. Cada paso es `decir`, `resaltar`, `tocar`, `ir`, `escribir`,
   `esperar` o `datos`.
4. El ejecutor corre los pasos en serie: camina, resalta, toca, espera. Máximo 8 pasos y 12 segundos.
5. Los pasos `datos` no se ejecutan: abren la tarjeta de aprobación de `iaHerramientas` y esperan el sí.
6. Si un paso falla, se corta y el bichito lo dice. No reintenta solo.

### 6.3 Endpoints

| Endpoint | Para qué | Estado |
|---|---|---|
| `POST /api/ia` | Chat con contexto y acciones | existe |
| `POST /api/ia/accion` | Aplica una acción aprobada | existe |
| `POST /api/agente` | Pedido → pasos de UI y datos | nuevo |
| `GET /api/agente/hoy` | Saludo, 3 sugerencias y métricas del día | nuevo |
| `POST /api/agente/evento` | Registra consulta, acción o guía | nuevo |

No hay endpoint de “señalar”: el señuelo se resuelve en el cliente, que es donde está el DOM.

### 6.4 Modelo de datos a agregar

```prisma
model SnapshotNegocio {
  id         Int      @id @default(autoincrement())
  negocioId  Int      @unique
  datos      String   // JSON: caja, deudas, stock, turnos, tendencia
  generadoEn DateTime @default(now())
}

model EventoAgente {
  id        Int      @id @default(autoincrement())
  negocioId Int
  usuarioId Int
  tipo      String   // CONSULTA | ACCION | GUIA
  detalle   String?
  creadoEn  DateTime @default(now())
  @@index([negocioId, creadoEn])
}
```

El snapshot se regenera cada hora por un cron global que recorre negocios activos, y también on-demand
si tiene más de una hora. El agente lo usa en vez de consultar trece tablas.

### 6.5 Ahorro de tokens

Esto es lo que decide si el producto es rentable. Cinco reglas:

1. **Router local primero.** “Andá a Cobros”, “abrí turnos”, “mostrame la caja” se resuelven con reglas
   en el cliente, sin llamar al modelo: cero tokens. Solo lo que no matchea va al servidor.
2. **Catálogo acotado.** Máximo 40 señuelos y solo las herramientas del módulo actual más tres
   globales. Nunca las diez definiciones completas.
3. **Snapshot en vez de base.** Un JSON de ~800 tokens contra trece consultas y ~4.000 tokens de
   contexto armado.
4. **Historial de seis turnos y respuestas de 60 palabras.** El campo `breve` ya existe en `/api/ia`.
5. **Presupuesto por pedido:** 3.500 tokens de entrada y 200 de salida. Si se pasa, se recorta el
   historial, no el snapshot.

**Objetivo medible:** menos de 0,002 dólares y menos de 1,2 segundos hasta el primer token por consulta.
Se mide con `EventoAgente` y se revisa cada semana.

### 6.6 Errores y caída

| Situación | Qué ve el usuario |
|---|---|
| Modelo caído | “No puedo pensar ahora. Te dejo el menú.” y el menú |
| Rate limit | “Estoy saturado, probá en un minuto.” |
| Respuesta inválida | Un reintento, después el mismo mensaje de arriba |
| Sin plan vigente | El bichito no aparece |
| Cuota agotada | Aviso con el día de renovación y el plan que la amplía |

### 6.7 Métricas

- Porcentaje de acciones que empiezan en el agente y no en el menú.
- Tiempo hasta la primera acción de un usuario nuevo.
- Guías completadas contra guías empezadas.
- Consultas por negocio por día contra la cuota.
- Costo de IA por negocio por mes.

Sin estas cinco no se puede decir si el agente sirve.

---

## 7. Fases

### Fase 1 — Base AAAS (2 semanas)
- [ ] Navegación completa en cuatro grupos, siempre visible.
- [ ] Home “Hoy” con saludo del agente y 3 sugerencias.
- [ ] Onboarding de 3 pasos con datos de ejemplo marcados y borrables.
- [ ] Alinear precios, trial y cuotas a la sección 0.
- [ ] Un solo camino de cobro: desde Cobros.

**Listo cuando:** un usuario nuevo crea un turno, cobra y anota un fiado sin ayuda en menos de 5 minutos.

### Fase 2 — Bichito (2 semanas)
- [ ] `Bichito` genérico con los 8 estados.
- [ ] `AgenteProvider` + `senuelos.js` con `data-agente` en los controles principales.
- [ ] Burbuja de chat anclada.
- [ ] `POST /api/agente` con pasos.
- [ ] El bichito navega y toca.

**Listo cuando:** pedir “vamos a Cobros” hace que el bichito camine, toque el ítem y abra la pantalla.

### Fase 3 — Agente que ejecuta y enseña (3 semanas)
- [ ] Acciones sobre datos con aprobación.
- [ ] Guías de turno, cobro y fiado.
- [ ] Bandeja única de avisos.
- [ ] Snapshot, caché y router local.
- [ ] Voz.
- [ ] Botón “Ocultar mascota”.

**Listo cuando:** el tiempo hasta la primera acción baja de 4 minutos a menos de 1, y el 70 % de las
acciones empieza en el agente.

### Fase 4 — Variantes por rubro (1 semana)
- [ ] Once siluetas reusando esqueleto y animaciones.

---

## 8. Diseño

### Reglas duras
- Texto base **16 px**. Toque mínimo **44 px**.
- **Sin sombras en reposo.** Separación por tono y espacio.
- **Sin degradados** en fondos, botones ni texto.
- **Un solo acento** por tema.
- **Sin emojis como iconos** en la UI del panel.
- Movimiento solo con `opacity` y `transform`. Nada de `blur`.
- Respetar `prefers-reduced-motion`.

### Tokens
La app usa los tokens de `src/app/globals.css`. No agregar colores sueltos: si falta un rol, se agrega
el token.

---

## 9. Precios

| Plan | Precio | Negocios | Consultas IA |
|---|---|---|---|
| Básico | $14.900 | 1 | 500 |
| Pyme | $27.900 | 3 | 1.500 |
| Empresa | $49.900 | 100 | 4.000 |

14 días gratis · sin comisión por turno · anual con dos meses gratis.

**A revisar:** el límite de 100 negocios del plan Empresa es un número de relleno; hay que decidirlo
antes de venderlo. El anual con dos meses gratis no existe en MercadoPago todavía: no se promete hasta
que se pueda cobrar.

---

## 10. Lo que NO hacemos

- No enviamos mensajes por la API de WhatsApp. La app **prepara**, el dueño **envía**.
- No prometemos facturación electrónica hasta tenerla.
- No mostramos datos de un negocio a otro, nunca.
- No agregamos un módulo nuevo si antes no están resueltas las fases 1–3.
- No usamos un framework de UI ni Tailwind: CSS propio.
- No dejamos que el agente ejecute sin aprobación, ni siquiera con datos obvios.

---

## 11. Definición de terminado

Una pantalla está terminada cuando:

1. Se entiende sin leer un manual.
2. El agente puede explicarla y señalar sus controles.
3. El bichito puede caminar hasta sus controles y tocarlos.
4. Tiene estado vacío con acción, estado de carga y estado de error.
5. Funciona en 360 px de ancho.
6. La navegación completa está visible, sin modos que escondan secciones.
7. Todo texto está en palabras del mostrador.
8. `node --test` y `eslint` pasan.

---

**B&T Software · 2026**
*Este archivo se actualiza cuando cambia la visión, no cuando cambia el código.*

