# Plan de implementación · B&T Manager

> **Para agentes:** ejecutar tarea por tarea, en orden. Cada tarea termina en un commit que deja la app funcionando. Los `[ ]` son el seguimiento.

**Objetivo:** cerrar la brecha entre lo que el producto promete (deck `YT-Manager-presentacion-final.html`) y lo que hace, priorizando funciones urgentes y dejando la identidad visual para el final.

**Arquitectura:** Next.js 16 App Router + Prisma/Postgres. La lógica pura (cálculos, límites, cuotas) vive en `src/lib/*.js` y se testea con `node --test`. Las rutas de API son delgadas y usan `exigirNegocio`/`exigirAdmin`. La UI son Server/Client Components con CSS Modules y tokens de `globals.css`.

**Stack:** Next 16.3, React 19, Prisma 6, Postgres (Neon), CSS Modules, `node --test`, MercadoPago, Resend, Cloudflare Workers AI.

**Spec:** `analisis/DIAGNOSTICO-BT.md` + `analisis/yt_texto.txt` (texto del deck) + `AGENTS.md`.

---

## Restricciones globales

- **Sin APIs pagas nuevas.** Google Fonts, `next/og`, `@dnd-kit` (ya instalado), Recharts (ya instalado), Cloudflare Workers AI (ya integrado) y `node --test` son gratis. WhatsApp Cloud API **no** se usa.
- **No migrar framework ni librería de estilos.** Todo sigue en CSS Modules.
- **Dinero:** no introducir `Float` nuevo; los cálculos nuevos usan enteros en centavos y se redondean con `Math.round(x * 100) / 100` al persistir.
- **Multi-tenant:** toda query nueva filtra por `negocioId`; todo endpoint nuevo pasa por `exigirNegocio`.
- **Compatibilidad:** los usuarios con plan viejo mantienen precio y límites hasta su próximo vencimiento (`planVence`). No se les corta el acceso.
- **Idioma:** español rioplatense, sin emojis en UI nueva.
- **Tests:** `cd lt-manager-app && node --test tests/`.

## Foco de revisión

1. **Un negocio con plan vencido** entra igual a reservas públicas y al asistente: debe cortar con mensaje claro, no con un 500.
2. **El dueño cambia de plan a mitad de mes**: la cuota de IA y el límite de usuarios no deben resetearse ni duplicarse.
3. **Dos cajeros cierran caja el mismo día**: no se pueden crear dos cierres para la misma fecha.
4. **Un socio con cuota vencida** aparece en “3 cuotas vencidas” y al cobrar se marca pagada una sola vez (idempotencia).
5. **Un empleado sin permiso** de finanzas entra por URL a `/gastos`: debe ver “sin permisos”, no una pantalla rota (Tarea 4c).

---

## Mapa de fases

| Fase | Qué | Duración | Por qué primero |
|---|---|---|---|
| 0 | Corregir lo que hoy miente | 6 días | Bajo esfuerzo, alto impacto en confianza |
| 1 | Planes, límites y cuotas de IA | 5 días | El deck vende esto y el código no lo aplica |
| 2 | Gimnasio: socios, membresías, clases, cuotas | 8 días | Es el rubro que el deck muestra con más detalle |
| 3 | Flujos de la demo | 6 días | Reagendar, recordatorios, reponer, multi-local |
| 4 | Cobrar de verdad | 8 días | Recurrencia, emails, factura, backups |
| 5 | Producto | 8 días | Notificaciones, portal, agenda, IA streaming |
| 6 | Identidad visual | 5 días | Lo menos urgente: se hace al final y sin tocar lógica |

**Total:** ~46 días hábiles (9 a 10 semanas).

---

# FASE 0 — Corregir lo que hoy miente (6 días)

### Tarea 1: El comprobante resta el descuento

**Archivos:**
- Crear: `src/lib/comprobante.js`
- Modificar: `src/app/(negocio)/comprobante/[pagoId]/page.js:40-50,165-179`
- Test: `tests/comprobante.test.mjs`

**Interfaces:**
- Produce: `totalComprobante({ monto, propina, productos, descuento }) → number`

- [ ] **Paso 1: test que falla**

```js
// tests/comprobante.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totalComprobante } from '../src/lib/comprobante.js';

test('resta el descuento del total', () => {
  assert.equal(totalComprobante({ monto: 12000, propina: 500, productos: 0, descuento: 2000 }), 10500);
});
test('nunca devuelve negativo', () => {
  assert.equal(totalComprobante({ monto: 1000, descuento: 5000 }), 0);
});
test('redondea a dos decimales', () => {
  assert.equal(totalComprobante({ monto: 0.1, propina: 0.2 }), 0.3);
});
```

- [ ] **Paso 2:** `node --test tests/comprobante.test.mjs` → FAIL (módulo inexistente).
- [ ] **Paso 3:** implementar `src/lib/comprobante.js`:

```js
export function totalComprobante({ monto = 0, propina = 0, productos = 0, descuento = 0 } = {}) {
  const bruto = Number(monto) + Number(propina) + Number(productos) - Number(descuento);
  if (!Number.isFinite(bruto)) return 0;
  return Math.max(0, Math.round(bruto * 100) / 100);
}
```

- [ ] **Paso 4:** reemplazar en la página el `const total = ...` por `totalComprobante({...})`.
- [ ] **Paso 5:** `node --test tests/` → PASS. Commit `fix: el comprobante resta el descuento`.

### Tarea 2: Abonos y pases entran a la caja y a “Cobrados”

**Archivos:**
- Crear: `src/lib/caja.js`
- Modificar: `src/app/api/caja/route.js` (GET), `src/app/(negocio)/cobros/page.js` (lista de cobrados)
- Test: `tests/caja.test.mjs`

**Interfaces:**
- Produce: `resumenCaja({ pagos, abonos, ventas, gastos, apertura }) → { ingresos, egresos, esperado, porMetodo }`

- [ ] **Paso 1: test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumenCaja } from '../src/lib/caja.js';

test('suma pagos, abonos y ventas y resta gastos', () => {
  const r = resumenCaja({
    pagos: [{ monto: 1000, metodo: 'EFECTIVO' }],
    abonos: [{ monto: 500, metodo: 'TRANSFERENCIA' }],
    ventas: [{ total: 300 }],
    gastos: [{ monto: 200 }],
    apertura: 100,
  });
  assert.equal(r.ingresos, 1800);
  assert.equal(r.egresos, 200);
  assert.equal(r.esperado, 1700);
  assert.equal(r.porMetodo.EFECTIVO, 1300);
});
```

- [ ] **Paso 2:** correr → FAIL.
- [ ] **Paso 3:** implementar `resumenCaja` sumando `pagos + abonos + ventas - gastos` y agrupando por método; `esperado = apertura + ingresos - egresos`.
- [ ] **Paso 4:** en `api/caja/route.js` traer `deudaAbono` del día y pasarlo a `resumenCaja`; en `/cobros` incluir abonos en la pestaña Cobrados.
- [ ] **Paso 5:** al vender un pase de sesiones (`POST /api/pases`), crear el `Pago` correspondiente en la misma transacción para que impacte en caja.
- [ ] **Paso 6:** test PASS + verificar a mano que un abono y un pase aparecen en caja. Commit.

### Tarea 3: Error boundary global y carga uniforme

**Archivos:**
- Crear: `src/app/error.js`, `src/app/(negocio)/error.js`, `src/app/not-found.js`
- Crear `loading.js` en: `(negocio)/gastos`, `(negocio)/compras`, `(negocio)/productos`, `(negocio)/presupuestos`, `(negocio)/panorama`, `(negocio)/mensajes`, `(negocio)/mizona`, `(negocio)/configuracion`, `(negocio)/perfil`
- Modificar: `src/app/(negocio)/configuracion/page.js:377` (dejar de reemplazar toda la pantalla)

**Interfaces:** consume `Skeleton` de `@/components/ui/Skeleton`.

- [ ] **Paso 1:** crear `error.js` con botón “Reintentar” (`reset()`), mensaje y el mismo shell.
- [ ] **Paso 2:** crear `not-found.js` con marca, buscador y link al panel.
- [ ] **Paso 3:** copiar el patrón de `(negocio)/servicios/loading.js` en las 9 rutas.
- [ ] **Paso 4:** en Configuración, renderizar header + tabs + `Skeleton` en el cuerpo en vez del `return "Cargando..."`.
- [ ] **Paso 5:** verificar: apagar la API (`DATABASE_URL` inválida) y comprobar que aparece el boundary, no una pantalla blanca. Commit.

### Tarea 4: Sacar el placeholder legal

**Archivos:** `src/lib/legalTextos.js:20,36`

- [ ] **Paso 1:** leer `RESPONSABLE` de `process.env.LEGAL_RAZON_SOCIAL`, `LEGAL_CUIT`, `LEGAL_DOMICILIO`.
- [ ] **Paso 2:** si falta un dato, **no** renderizar la línea (no imprimir “a completar”).
- [ ] **Paso 3:** agregar las tres variables a `.env.ejemplo`.
- [ ] **Paso 4:** abrir `/legal/terminos` y `/legal/privacidad` sin las variables: no debe aparecer ningún placeholder. Commit.

### Tarea 4b: Cierre de caja real

**Archivos:**
- Modificar: `prisma/schema.prisma` (`CierreCaja`)
- Crear: `src/lib/cierre.js`
- Crear: `src/app/api/caja/cierre/route.js`
- Modificar: `src/app/(negocio)/gastos/page.js:190-230`
- Test: `tests/cierre.test.mjs`

**Modelo:**

```prisma
model CierreCaja {
  id        Int      @id @default(autoincrement())
  negocioId Int
  fecha     DateTime // normalizada a 00:00 local
  esperado  Float
  contado   Float
  diferencia Float
  nota      String?
  usuarioId Int
  createdAt DateTime @default(now())
  @@unique([negocioId, fecha])
}
```

**Interfaces:**
- `calcularCierre({ esperado, contado }) → { diferencia, estado }` con `estado: 'CUADRADA' | 'FALTANTE' | 'SOBRANTE'`

- [ ] **Paso 1: test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCierre } from '../src/lib/cierre.js';

test('detecta faltante', () => {
  assert.deepEqual(calcularCierre({ esperado: 41500, contado: 39800 }), {
    diferencia: -1700, estado: 'FALTANTE',
  });
});
test('tolera un centavo', () => {
  assert.equal(calcularCierre({ esperado: 100, contado: 99.99 }).estado, 'CUADRADA');
});
```

- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar (diferencia redondeada a 2 decimales; `|dif| < 0.02` = CUADRADA).
- [ ] **Paso 4:** `POST /api/caja/cierre` calcula el esperado con `resumenCaja` (Tarea 2), guarda el cierre y devuelve `409` si ya existe el de esa fecha.
- [ ] **Paso 5:** UI: botón “Cerrar caja” con confirmación, resumen del arqueo y PDF; el día cerrado queda bloqueado para edición.
- [ ] **Paso 6:** verificar que dos pestañas no crean dos cierres. Commit.

### Tarea 4c: Permisos de módulo en el servidor

**Archivos:**
- Modificar: `src/app/(negocio)/layout.js` (validar módulo por ruta)
- Modificar: `src/lib/permisos.js` (`puedeVerModulo`)
- Crear: `src/app/(negocio)/sin-permiso/page.js`
- Test: `tests/permisos.test.mjs`

**Interfaces:**
- `puedeVerModulo(miembro, modulosDelNegocio, moduloKey) → boolean`

- [ ] **Paso 1:** test: empleado sin `gastos` → false; dueño → true; `modulosPermitidos` explícito manda.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar reutilizando `itemsDelNegocioFiltrados`.
- [ ] **Paso 4:** en el layout, mapear el primer segmento de la URL a un módulo y redirigir a `/sin-permiso` si no corresponde.
- [ ] **Paso 5:** las páginas que hoy asumen array deben mostrar el empty state en lugar de romper. Commit.

---

# FASE 1 — Planes, límites y cuotas (5 días)

> **Decisión de producto:** el deck vende Básico $12.900 · Pro $22.900 · Multi $39.900 con 2/5/∞ usuarios, 400/1.000/2.500 consultas de IA y reservas online solo desde Pro. Se adopta esa grilla.

### Tarea 5: Nueva grilla de planes

**Archivos:**
- Modificar: `src/lib/planes.js` (PLANES, LIMITE_PLAN)
- Modificar: `src/app/page.js` (tabla de precios), `src/app/(auth)/plan/page.js`, `src/app/(auth)/plan/PlanForm.jsx`
- Test: `tests/planes.test.mjs` (ampliar)

**Interfaces:**
- `PLANES[i]`: `{ key, nombre, precio, precioNumero, periodo, negocios, usuarios, consultasIA, reservasOnline, tagline, destacado, features }`
- `LIMITE_PLAN = { TRIAL: 1, STARTER: 1, PYME: 1, EMPRESA: 3 }`

- [ ] **Paso 1: tests de invariantes**

```js
test('la grilla de planes coincide con el deck', () => {
  const [basico, pro, multi] = PLANES;
  assert.equal(basico.precioNumero, 12900);
  assert.equal(pro.precioNumero, 22900);
  assert.equal(multi.precioNumero, 39900);
  assert.deepEqual(PLANES.map(p => p.usuarios), [2, 5, Infinity]);
  assert.deepEqual(PLANES.map(p => p.consultasIA), [400, 1000, 2500]);
  assert.deepEqual(PLANES.map(p => p.reservasOnline), [false, true, true]);
});
```

- [ ] **Paso 2:** correr → FAIL con los valores viejos.
- [ ] **Paso 3:** reescribir `PLANES` con las keys actuales (`STARTER`, `PYME`, `EMPRESA`) pero nombres `Básico`, `Pro`, `Multi`; agregar `usuarios`, `consultasIA`, `reservasOnline`.
- [ ] **Paso 4:** actualizar landing y `/plan` para que lean `PLANES` (no duplicar precios a mano).
- [ ] **Paso 5:** migración de datos: dejar un script `prisma/migrar-planes.mjs` que imprima los usuarios con plan viejo y su `planVence` (no tocar nada automáticamente).
- [ ] **Paso 6:** test PASS. Commit `feat: nueva grilla de planes`.

### Tarea 6: Límite de usuarios por plan

**Archivos:**
- Crear: `src/lib/limites.js`
- Modificar: `src/app/api/miembros/route.js` (POST)
- Test: `tests/limites.test.mjs`

**Interfaces:**
- Produce: `puedeAgregarMiembro(miembrosActuales, limiteDelPlan) → boolean`

- [ ] **Paso 1: test**

```js
import { puedeAgregarMiembro } from '../src/lib/limites.js';
test('Básico permite 2 usuarios', () => {
  assert.equal(puedeAgregarMiembro(1, 2), true);
  assert.equal(puedeAgregarMiembro(2, 2), false);
});
test('Multi no tiene límite', () => {
  assert.equal(puedeAgregarMiembro(99, Infinity), true);
});
```

- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar (devuelve `miembrosActuales < limite`).
- [ ] **Paso 4:** en `POST /api/miembros`, contar `prisma.miembro.count({ where: { negocioId } })` y devolver `403 { error: 'Tu plan permite N usuarios. Pasate a Pro para sumar más.' }`.
- [ ] **Paso 5:** verificar con un negocio Básico: el botón “Invitar” desaparece al llegar a 2. Commit.

### Tarea 7: Cuota mensual de consultas de IA

**Archivos:**
- Modificar: `prisma/schema.prisma` (`Usuario.iaConsultasMes Int @default(0)`, `Usuario.iaMes String?`)
- Modificar: `src/app/api/ia/route.js`
- Crear: `src/lib/iaCuota.js`
- Test: `tests/iaCuota.test.mjs`

**Interfaces:**
- `mesActual() → 'YYYY-MM'`
- `puedeConsultarIA(usuario, plan) → { permitido, usadas, limite, restantes }`
- `registrarConsultaIA(usuario) → { iaConsultasMes, iaMes }` (patch para Prisma)

- [ ] **Paso 1: tests** (mes nuevo resetea; al llegar al límite corta; Multi 2.500).
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar en `src/lib/iaCuota.js`; si `usuario.iaMes !== mesActual()`, devolver patch con `iaConsultasMes: 1, iaMes`.
- [ ] **Paso 4:** en `POST /api/ia`: antes de llamar al modelo, chequear; después, incrementar. Respuesta `402 { error: 'Llegaste a las N consultas del plan. El mes que viene se renuevan.' }`.
- [ ] **Paso 5:** migración `prisma migrate dev --name cuota_ia`.
- [ ] **Paso 6:** test PASS + probar el corte con límite 1. Commit.

### Tarea 8: Reservas online solo desde Pro

**Archivos:**
- Modificar: `src/lib/planes.js` (`planPermiteReservas`)
- Modificar: `src/app/api/publico/[negocioId]/datos/route.js`, `.../disponibilidad/route.js`, `.../reservar/route.js`
- Modificar: `src/app/(negocio)/configuracion/page.js` (bloque Reservas online)

**Interfaces:** `planPermiteReservas(plan) → boolean`

- [ ] **Paso 1:** función pura + test (STARTER false, PYME/EMPRESA true, TRIAL true).
- [ ] **Paso 2:** las tres rutas públicas devuelven `403 { error: 'Este negocio no tiene reservas online activas.' }` si el plan no lo permite.
- [ ] **Paso 3:** en Configuración, mostrar el switch bloqueado con “Disponible desde Pro” y link a `/plan`.
- [ ] **Paso 4:** verificar que un negocio Básico no puede activar la página pública. Commit.

---

# FASE 2 — Gimnasio (8 días)

> Modelo: el gimnasio no necesita una entidad “Socio” separada. Un socio **es** un `Cliente` con `estadoSocio` y una `Membresia` por período. Menos duplicación y todo el historial queda igual.

### Tarea 9: Socios sobre Cliente

**Archivos:**
- Modificar: `prisma/schema.prisma` (`Cliente.estadoSocio String?`, `Cliente.fechaIngreso DateTime?`)
- Modificar: `src/app/(negocio)/clientes/page.js` (título y filtros cuando `rubro === 'GIMNASIO'`)
- Modificar: `src/lib/navegacion.js` (etiqueta “Socios” para gimnasio)

- [ ] **Paso 1:** migración `socios`.
- [ ] **Paso 2:** cuando el rubro es GIMNASIO, la página dice “Socios” y agrega chips `Activo / Inactivo / Moroso`.
- [ ] **Paso 3:** `estadoSocio` por defecto `ACTIVO` al crear cliente en ese rubro.
- [ ] **Paso 4:** verificar que en barbería todo sigue diciendo “Clientes”. Commit.

### Tarea 10: Membresías operativas (alta, renovación y cobro)

**Archivos:**
- Modificar: `prisma/schema.prisma` (nuevo `Membresia`)
- Crear: `src/app/api/membresias/route.js`, `src/app/api/membresias/[id]/route.js`
- Modificar: `src/app/(negocio)/clientes/membresias/page.js` (botones “Nueva” y “Renovar”)
- Test: `tests/membresia.test.mjs`

**Modelo:**

```prisma
model Membresia {
  id         Int      @id @default(autoincrement())
  negocioId  Int
  clienteId  Int
  servicioId Int?
  periodo    String   // 'YYYY-MM'
  inicio     DateTime
  vence      DateTime
  estado     String   // ACTIVA | VENCIDA | CANCELADA
  pagoId     Int?
  @@unique([clienteId, periodo])
  @@index([negocioId, vence])
}
```

**Interfaces:**
- `calcularVencimiento(inicio, dias) → Date`
- `estadoMembresia(vence, hoy) → 'ACTIVA' | 'VENCIDA'`

- [ ] **Paso 1:** tests de vencimiento y estado (DST-safe, con `Date.UTC`).
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** migración + lógica en `src/lib/membresia.js` (extender el archivo existente).
- [ ] **Paso 4:** `POST /api/membresias` crea membresía y, si viene `cobrar: true`, crea el `Pago` en la misma transacción.
- [ ] **Paso 5:** UI: modal “Nueva membresía” con socio, plan (servicio), inicio, duración y “Cobrar ahora”.
- [ ] **Paso 6:** verificar que renovar dos veces el mismo período devuelve `409`, no duplica. Commit.

### Tarea 11: Clases con cupo e inscripción

**Archivos:**
- Modificar: `prisma/schema.prisma` (`Clase`, `InscripcionClase`)
- Crear: `src/app/api/clases/route.js`, `src/app/api/clases/[id]/route.js`, `src/app/api/clases/[id]/inscripciones/route.js`
- Crear: `src/app/(negocio)/clases/page.js` + `clases.module.css`
- Modificar: `src/lib/navegacion.js` (módulo `clases` solo para GIMNASIO)
- Test: `tests/clases.test.mjs`

**Modelos:**

```prisma
model Clase {
  id           Int      @id @default(autoincrement())
  negocioId    Int
  nombre       String
  diaSemana    Int      // 0-6
  hora         String   // 'HH:MM'
  duracion     Int      // minutos
  cupo         Int
  profesionalId Int?
  activo       Boolean  @default(true)
  @@index([negocioId, diaSemana])
}

model InscripcionClase {
  id        Int      @id @default(autoincrement())
  claseId   Int
  clienteId Int
  fecha     DateTime // día de la clase
  estado    String   // RESERVADA | ASISTIO | CANCELADA
  @@unique([claseId, clienteId, fecha])
}
```

**Interfaces:**
- `lugaresDisponibles(clase, inscriptos) → number`
- `puedeInscribir(clase, inscriptos, yaInscripto) → { ok, motivo }`

- [ ] **Paso 1:** tests: cupo lleno, ya inscripto, cupo 1.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** migración + `src/lib/clases.js` con las dos funciones.
- [ ] **Paso 4:** API: listar clases del día con `inscriptos` y `lugares`, inscribir y cancelar; `409` si no hay cupo.
- [ ] **Paso 5:** UI `/clases`: grilla del día, “N inscriptos / cupo”, botón “Anotar socio” y lista.
- [ ] **Paso 6:** verificar que el cupo no se supera con dos pestañas. Commit.

### Tarea 12: Cuotas del mes y vencidas

**Archivos:**
- Crear: `src/app/api/cuotas/route.js` (GET del mes, POST generar)
- Modificar: `src/app/(negocio)/clientes/membresias/page.js` (sección “Cuotas del mes”)
- Modificar: `src/lib/jobs.js` (generación mensual)
- Test: `tests/cuotas.test.mjs`

**Interfaces:**
- `cuotasDelMes(membresias, periodo) → { total, cobradas, vencidas, pendientes }`
- `generarCuotas(membresiasActivas, periodo) → Membresia[]` (sin duplicar `clienteId+periodo`)

- [ ] **Paso 1:** tests de agregación y de no-duplicado.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar; `POST /api/cuotas` genera el período con `createMany({ skipDuplicates: true })`.
- [ ] **Paso 4:** UI: tarjeta “Cuotas de {mes}” con total/cobradas/vencidas y acción “Cobrar” por fila.
- [ ] **Paso 5:** verificar que genera 128 cuotas sin duplicar al correr dos veces. Commit.

---

# FASE 3 — Flujos de la demo (6 días)

### Tarea 13: Reagendar y confirmar desde el link (sin WhatsApp API)

**Archivos:**
- Verificar: `src/app/confirmar/[token]/page.js`, `src/app/api/confirmar/[token]/route.js`
- Modificar: `src/lib/iaHerramientas.js` (la acción de reagendar debe existir también acá)

**Contexto:** el deck dice “con la respuesta, el cambio se refleja en la agenda”. Sin API paga no se pueden leer respuestas de WhatsApp. La solución honesta: el link de confirmación **es** la respuesta; el cliente elige el nuevo horario ahí y la agenda se actualiza sola.

- [ ] **Paso 1:** probar el flujo completo con un token real: confirmar, cancelar y reagendar.
- [ ] **Paso 2:** si reagendar no valida disponibilidad, agregar la misma validación + lock que usa la reserva pública.
- [ ] **Paso 3:** al reagendar, actualizar `turno.fecha` y `turno.confirmado` en una transacción; el evento se notifica recién en la Tarea 21.
- [ ] **Paso 4:** en el deck, reemplazar “respuesta de Ana” por “Ana elige el horario en el link”. Commit.

### Tarea 14: Recordatorios automáticos en el buzón

**Archivos:**
- Modificar: `src/app/api/cron/mensajes/route.js`
- Modificar: `src/lib/jobs.js`
- Test: `tests/recordatorios.test.mjs`

**Interfaces:** `turnosParaRecordar(turnos, ahora, horasAntes) → Turno[]`

- [ ] **Paso 1:** test: turno en 23 h con `horasAntes=24` entra; turno en 25 h no; ya recordado no.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar el filtro puro.
- [ ] **Paso 4:** el cron crea `MensajeProgramado` (tipo `RECORDATORIO`) para cada turno; el envío sigue siendo manual desde el buzón.
- [ ] **Paso 5:** verificar que correr el cron dos veces no duplica (por `turnoId`). Commit.

### Tarea 15: “Reponer” genera una compra sugerida

**Archivos:**
- Crear: `src/app/api/compras/sugerida/route.js`
- Modificar: `src/app/(negocio)/productos/page.js` y `dashboard/page.js` (acción “Reponer”)
- Test: `tests/reponer.test.mjs`

**Interfaces:** `itemsSugeridos(productos, minimo=1) → [{ productoId, cantidad }]` donde `cantidad = stockMinimo * 2 - stock`.

- [ ] **Paso 1:** tests: producto bajo mínimo, producto con stock 0, producto ok no aparece.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `POST /api/compras/sugerida` crea `Compra` en estado `BORRADOR` con los ítems y devuelve el id.
- [ ] **Paso 5:** la acción “Reponer” navega a `/compras?borrador={id}` con el formulario precargado.
- [ ] **Paso 6:** verificar que no descuenta stock hasta confirmar. Commit.

### Tarea 16: Panel comparativo entre locales (plan Multi)

**Archivos:**
- Crear: `src/app/(negocio)/grupo/page.js` + `grupo.module.css`
- Modificar: `src/app/api/grupo/route.js` (métricas por negocio)
- Modificar: `src/lib/navegacion.js` (ítem solo si el usuario tiene >1 negocio y plan Multi)

**Interfaces:** `GET /api/grupo` → `{ negocios: [{ id, nombre, ingresosMes, turnosHoy, deuda, stockBajo }] }`

- [ ] **Paso 1:** extender `/api/grupo` con las cuatro métricas por negocio (queries ya existen en dashboard).
- [ ] **Paso 2:** página `/grupo` con tabla comparativa: negocio, ingresos, turnos, deuda, stock bajo; total al pie.
- [ ] **Paso 3:** acceso desde la sidebar y desde `/home`.
- [ ] **Paso 4:** verificar que un usuario con 1 negocio no ve el ítem. Commit.

---

# FASE 4 — Cobrar de verdad (8 días)

### Tarea 17: Suscripción recurrente con MercadoPago Preapproval

**Archivos:**
- Modificar: `src/lib/mercadoPago.js` (`crearPreapproval`)
- Crear: `src/app/api/webhooks/mercadopago/preapproval/route.js` (o ampliar el webhook existente)
- Modificar: `src/app/(auth)/plan/PlanForm.jsx`
- Test: `tests/planVigencia.test.mjs`

**Interfaces:**
- `estadoAcceso(usuario, ahora) → 'ACTIVO' | 'GRACIA' | 'VENCIDO'`
- `diasDeGracia = 3`

- [ ] **Paso 1:** test de `estadoAcceso`: vence hoy → ACTIVO; +1 día → GRACIA; +4 días → VENCIDO.
- [ ] **Paso 2:** FAIL.
- [ ] **Paso 3:** implementar en `lib/planes.js` y usar en `puedeEntrarAlPanel`.
- [ ] **Paso 4:** `crearPreapproval` con `back_url`, `auto_recurring` mensual y `external_reference = plan:<userId>:<plan>`.
- [ ] **Paso 5:** webhook: `subscription_preapproval` actualiza `mpSubscriptionId` y `planVence`; `subscription_authorized_payment` extiende un mes y registra `PagoPlan`.
- [ ] **Paso 6:** idempotencia por `paymentId`; probar replay del webhook. Commit.

### Tarea 18: Emails transaccionales y verificación

**Archivos:**
- Modificar: `src/lib/email.js` (plantillas), `src/app/api/auth/registro/route.js`
- Crear: `src/app/api/auth/verificar/route.js`, `src/app/verificar/[token]/page.js`
- Modificar: `prisma/schema.prisma` (`Usuario.emailVerificado Boolean @default(false)`)

- [ ] **Paso 1:** plantillas: bienvenida, verificación, recibo de pago, aviso de vencimiento.
- [ ] **Paso 2:** al registrarse, generar token firmado (mismo patrón de `lib/tokens.js`) y enviar.
- [ ] **Paso 3:** `/verificar/[token]` marca `emailVerificado` y redirige al panel.
- [ ] **Paso 4:** banner no bloqueante “Verificá tu email” hasta que confirme.
- [ ] **Paso 5:** sin `RESEND_API_KEY`, mostrar el link en pantalla (modo local). Commit.

### Tarea 18b: Cambiar email, contraseña y activar 2FA

**Archivos:**
- Crear: `src/app/api/cuenta/email/route.js`, `src/app/api/cuenta/password/route.js`, `src/app/api/cuenta/2fa/route.js`
- Modificar: `src/app/(negocio)/perfil/page.js` (sección “Seguridad”)
- Modificar: `prisma/schema.prisma` (`Usuario.totpSecret String?`, `Usuario.totpActivo Boolean @default(false)`)

- [ ] **Paso 1:** cambio de contraseña pide la actual, valida mínimo 8 y sube `sesionVersion` (cierra las otras sesiones).
- [ ] **Paso 2:** cambio de email envía un link de confirmación al email nuevo; no cambia hasta confirmarlo.
- [ ] **Paso 3:** 2FA con TOTP calculado a mano (`crypto` + base32, sin dependencias): alta muestra el secreto y un QR generado con `qrcode` (ya instalado); login pide el código si `totpActivo`.
- [ ] **Paso 4:** códigos de recuperación (8, un solo uso) guardados como hash. Commit.

### Tarea 19: Registro de Factura C manual

**Archivos:**
- Modificar: `prisma/schema.prisma` (`ComprobanteFiscal`)
- Crear: `src/app/api/comprobantes/route.js`
- Modificar: `src/app/(negocio)/perfil/page.js` (sección “Facturación”)
- Modificar: `src/app/(negocio)/comprobante/[pagoId]/page.js` (botón “Cargar factura”)

**Modelo:**

```prisma
model ComprobanteFiscal {
  id        Int      @id @default(autoincrement())
  negocioId Int
  pagoId    Int?
  tipo      String   // FACTURA_C
  numero    String
  cae       String?
  fecha     DateTime
  monto     Float
  @@unique([negocioId, tipo, numero])
}
```

- [ ] **Paso 1:** formulario con número, CAE, fecha y monto; se asocia al pago.
- [ ] **Paso 2:** el comprobante interno muestra “Factura C Nº …” si existe.
- [ ] **Paso 3:** listado en Perfil con descarga. Commit.

### Tarea 20: Backups, health y CI

**Archivos:**
- Crear: `src/app/api/health/route.js`
- Crear: `.github/workflows/ci.yml`, `.github/workflows/backup.yml`
- Crear: `docs/runbooks/restore.md`

- [ ] **Paso 1:** `/api/health` devuelve `{ ok, db: 'up' }` con un `SELECT 1`.
- [ ] **Paso 2:** CI: `npm ci`, `lint`, `node --test`, `next build` en cada PR.
- [ ] **Paso 3:** backup diario: `pg_dump` cifrado a R2 (o GitHub Release privado si no hay R2), retención 30 días.
- [ ] **Paso 4:** runbook de restore probado una vez y firmado con fecha. Commit.

---

# FASE 5 — Producto (8 días)

### Tarea 21: Centro de notificaciones

**Archivos:** `prisma/schema.prisma` (`Notificacion`), `src/app/api/notificaciones/route.js`, `src/components/layout/Campana.jsx`, `src/app/(negocio)/layout.js`

- [ ] **Paso 1:** modelo `Notificacion { id, usuarioId, negocioId, tipo, titulo, cuerpo, leida, createdAt }`.
- [ ] **Paso 2:** `GET` últimas 20 + `PATCH /[id]` marcar leída.
- [ ] **Paso 3:** campana en el header con contador y popover; marcar todas.
- [ ] **Paso 4:** emitir notificación desde: turno nuevo (reserva pública), reagenda, cuota vencida, stock bajo. Commit.
### Tarea 22: Portal del cliente completo

**Archivos:** `src/app/(cliente)/cuenta/page.js`, `.../cuenta/reservas/page.js`, `src/app/api/cuenta/reservas/[id]/route.js`

- [ ] **Paso 1:** reagendar desde el portal (mismo endpoint que el link).
- [ ] **Paso 2:** sección “Mis datos” (nombre, teléfono, email) editable.
- [ ] **Paso 3:** historial de pagos con monto y método.
- [ ] **Paso 4:** cancelar pide motivo y respeta `cancelaciones.horasLimite`. Commit.

### Tarea 23: Agenda semanal por profesional

**Archivos:** `src/app/(negocio)/turnos/page.js`, `turnos.module.css`

- [ ] **Paso 1:** vista Semana en grilla: 7 columnas × filas por hora, carriles por profesional.
- [ ] **Paso 2:** arrastrar turno entre carriles/horas con `@dnd-kit` (ya instalado); al soltar, `PATCH /api/turnos/[id]` con validación de choque.
- [ ] **Paso 3:** si hay conflicto, revertir y mostrar toast. Commit.

### Tarea 24: Reserva pública con varios servicios

**Archivos:** `src/app/reservar/[negocioId]/page.js`, `src/app/api/publico/[negocioId]/reservar/route.js`

- [ ] **Paso 1:** permitir seleccionar 2+ servicios y calcular duración total.
- [ ] **Paso 2:** generar turnos encadenados en una transacción con el mismo lock.
- [ ] **Paso 3:** botón “Agregar al calendario” (`.ics` generado en el cliente, sin librería).
- [ ] **Paso 4:** email de confirmación con el link. Commit.

### Tarea 25: IA en streaming

**Archivos:** `src/app/api/ia/route.js`, `src/app/(negocio)/ia/page.js`

- [ ] **Paso 1:** llamar a Workers AI con `stream: true` y devolver `ReadableStream`.
- [ ] **Paso 2:** el cliente lee el stream y escribe en el mensaje.
- [ ] **Paso 3:** si el plan no tiene cuota, cortar antes (Tarea 7). Commit.

### Tarea 26: Búsqueda server-side y paginación

**Archivos:** `src/app/api/clientes/route.js`, `src/app/(negocio)/clientes/page.js`, `src/app/(negocio)/servicios/page.js`, `productos/page.js`

- [ ] **Paso 1:** `GET /api/clientes?q=&page=&take=50` con `contains` insensible a mayúsculas.
- [ ] **Paso 2:** buscador con debounce de 250 ms; la lista no filtra en cliente.
- [ ] **Paso 3:** paginación “Cargar más”. Commit.

---

# FASE 6 — Identidad visual (5 días)

> Última fase a propósito: no cambia lógica y se puede hacer en cualquier momento sin bloquear ventas.

### Tarea 27: Renombrar a B&T

**Archivos:** `src/lib/marca.js` (nuevo), 79 referencias en `src/`, `package.json`, `presentacion/`.

- [ ] **Paso 1:** crear `src/lib/marca.js` con `NOMBRE`, `NOMBRE_CORTO`, `DOMINIO`, `EMAIL_SOPORTE`, `EMAIL_PRIVACIDAD`.
- [ ] **Paso 2:** reemplazar strings literales por las constantes (empezando por `layout.js`, `Sidebar.jsx`, emails y legales).
- [ ] **Paso 3:** `npm pkg set name=bt-manager`.
- [ ] **Paso 4:** `grep -r "B&T" src/` debe devolver 0. Commit.

### Tarea 28: Paleta y tipografía

**Archivos:** `src/app/globals.css`, `src/app/layout.js`

- [ ] **Paso 1:** cargar `Bricolage_Grotesque` e `Inter_Tight` en `layout.js`.
- [ ] **Paso 2:** reemplazar tokens de color (papel `#F3EFE6`, tinta `#1A1813`, acento `#14503C`) y dark mode.
- [ ] **Paso 3:** definir 7 pasos tipográficos y reemplazar los `font-size` por tokens (empezar por dashboard, turnos, ventas, cobros).
- [ ] **Paso 4:** radios 4/8, sin sombra en reposo, sin ícono en cuadradito.
- [ ] **Paso 5:** comparar contra `analisis/preview-identidad.html` a ojo y con capturas. Commit.

### Tarea 29: Logo, favicon y OG

**Archivos:** `src/app/icon.svg`, `src/app/apple-icon.png`, `src/app/opengraph-image.js`, `public/`

- [ ] **Paso 1:** wordmark SVG “B&T” + símbolo.
- [ ] **Paso 2:** `icon.svg` y `apple-icon.png` (180×180).
- [ ] **Paso 3:** `opengraph-image.js` con `next/og` (título, subtítulo, fondo papel).
- [ ] **Paso 4:** reemplazar `logo.jpg` por el SVG en sidebar y `/home`. Commit.

### Tarea 30: Estados vacíos y limpieza final

**Archivos:** `src/components/ui/EmptyState.jsx`, 9 pantallas

- [ ] **Paso 1:** `EmptyState` acepta `titulo`, `texto`, `accion` y un SVG propio.
- [ ] **Paso 2:** aplicarlo en gastos, compras, productos, presupuestos, panorama, mensajes, mizona, configuración y perfil.
- [ ] **Paso 3:** reemplazar `confirm()` por `ConfirmDialog` en las 6 pantallas pendientes.
- [ ] **Paso 4:** unificar formato de dinero en `formatearMonto`. Commit.

---

## Definición de terminado

Una fase termina cuando:

1. `node --test tests/` pasa y `next build` compila.
2. La funcionalidad se probó a mano con un negocio de prueba de cada rubro afectado.
3. No quedan `TODO` ni textos “Cargando…” en las pantallas tocadas.
4. El deck coincide con lo que hace la app en las slides afectadas.

## Riesgos y cómo se mitigan

| Riesgo | Mitigación |
|---|---|
| Cambiar precios rompe suscripciones vigentes | No tocar `planVence` de nadie; los usuarios viejos conservan límites hasta renovar |
| El límite de usuarios molesta a clientes actuales | Contar solo altas nuevas; nunca expulsar miembros existentes |
| Clases y membresías agregan tablas | Migraciones aditivas, sin tocar tablas existentes; `skipDuplicates` en generación |
| Preapproval cambia el flujo de pago | Mantener Checkout Pro como fallback si MercadoPago rechaza la suscripción |
| La identidad visual rompe contraste | Verificar AA en claro y oscuro antes de mergear la Tarea 28 |
