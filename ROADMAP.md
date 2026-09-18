# ROADMAP - L&T Manager (Solo features sin APIs de pago)

> Plan de ejecucion ordenado, con archivos a crear/modificar, dependencias entre features y
> convenciones del stack (Next.js 16 App Router - Prisma 6 - SQLite - Vanilla CSS Modules).
> Todo implementable 100% con codigo sin MercadoPago, sin WhatsApp API, sin servicios de pago.

---

## FASE A - Pulido UX base (sin tocar DB)

> Impacto inmediato en toda la app. Son fundaciones que otros features usan.

---

### A1 - Sistema de Toasts unificado

**Que hace:** Reemplaza alert() y los mensajes de error esparcidos por toda la app con un sistema centralizado de notificaciones tipo toast (exito, error, info, advertencia).

**Por que primero:** Todos los features siguientes necesitan feedback visual.

**Stack decision:** Context de React + portal al body con ReactDOM.createPortal. Sin dependencias externas.

**Archivos a crear:**
```
src/components/ui/Toast.jsx
src/components/ui/Toast.module.css
src/lib/toast.js
```

**Archivos a modificar:**
```
src/app/layout.js        <- montar ToastContainer una sola vez
src/app/globals.css      <- token --z-toast: 9999
```

**Convenciones:**
- Color semantico: verde=--c-green, rojo=--c-red, amber=--c-yellow, neutro=--c-surface
- Auto-dismiss 3500ms con barra de progreso animada
- aria-live="assertive" en errores, "polite" en exitos
- prefers-reduced-motion: skip animacion de entrada, mantener dismiss
- Max 3 toasts apilados; el 4to desplaza al mas viejo
- Duracion configurable: toast.success("Listo", { duration: 2000 })

**API de uso:**
```js
import { toast } from '@/lib/toast'
toast.success('Cobro registrado')
toast.error('Error al guardar')
toast.info('Recordatorio enviado')
```

**Dependencias:** ninguna.

---

### A2 - Confirmaciones destructivas unificadas

**Que hace:** Modal de confirmacion antes de borrar cualquier entidad. Hoy la app borra sin confirmar o usa confirm() nativo.

**Archivos a crear:**
```
src/components/ui/ConfirmDialog.jsx
src/components/ui/ConfirmDialog.module.css
```

**Convenciones:**
- Usar el Modal existente (sm: 360px), variante danger
- Texto: "Eliminar [nombre de la entidad]?" - incluir nombre real siempre
- Boton secundario: "Cancelar" (ghost), primario: "Eliminar" (danger)
- autoFocus en "Cancelar" para evitar borrado accidental con Enter
- Al confirmar borrado exitoso: toast.success("Eliminado")

**Dependencias:** A1.

---

### A3 - Skeletons de carga

**Que hace:** Estados de carga con la forma del contenido real (no spinners genericos) para las paginas principales.

**Archivos a crear:**
```
src/components/ui/Skeleton.jsx
src/components/ui/Skeleton.module.css
src/app/(negocio)/dashboard/loading.js
src/app/(negocio)/turnos/loading.js
src/app/(negocio)/clientes/loading.js
src/app/(negocio)/cobros/loading.js
src/app/(negocio)/reportes/loading.js
```

**Convenciones:**
- background con shimmer usando --c-surface-2 y --c-surface-3
- background-size: 200% 100% + animation: shimmer 1.4s ease infinite
- prefers-reduced-motion: background fijo sin animacion
- Cada loading.js replica la estructura visual de la pagina

**Dependencias:** ninguna.

---

### A4 - Modo oscuro

**Que hace:** Dark mode completo usando los tokens ya preparados en globals.css (data-theme="dark"). Toggle en la configuracion.

**Archivos a crear:**
```
src/lib/theme.js
src/components/ui/ThemeToggle.jsx
src/components/ui/ThemeToggle.module.css
```

**Archivos a modificar:**
```
src/app/globals.css                     <- :root[data-theme="dark"] con todos los --c-* invertidos
src/app/layout.js                       <- script inline para leer localStorage ANTES del primer render
src/app/(negocio)/configuracion/page.js <- seccion Apariencia con ThemeToggle
src/components/layout/Sidebar.jsx       <- ThemeToggle en el footer del sidebar
```

**Paleta dark:**
```
--c-bg:        #13121c
--c-surface:   #1c1b28
--c-surface-2: #24233a
--c-surface-3: #2e2c46
--c-text:      #edeaf8
--c-text-2:    #9d9aaf
--c-text-3:    #6b6880
--c-accent:    #7c6ee8  <- un poco mas claro para AA en dark
--c-navy:      #0e0d16
```

- prefers-color-scheme: dark como fallback inicial
- Sin duplicar colores en componentes: los tokens se actualizan solos

**Dependencias:** ninguna. Puede hacerse en paralelo con A1-A3.

---

### A5 - Busqueda global Ctrl+K

**Que hace:** Paleta de comandos con Ctrl+K / Cmd+K. Busca clientes, turnos del dia, servicios en tiempo real.

**Archivos a crear:**
```
src/components/ui/CommandPalette.jsx
src/components/ui/CommandPalette.module.css
src/app/api/busqueda/route.js            <- GET ?q=... devuelve clientes, turnos, servicios
```

**Archivos a modificar:**
```
src/components/layout/Sidebar.jsx        <- boton "Buscar..." + listener global de teclado
```

**Spec de la API /api/busqueda:**
```js
// GET ?q=ana (negocioId de sesion)
// Devuelve max 5 de cada tipo:
{
  clientes: [{ id, nombre, telefono }],
  turnos:   [{ id, fecha, estado, clienteNombre, servicioNombre }],
  servicios:[{ id, nombre, precio }]
}
// contains con mode insensitive
// siempre filtrar por negocioId de sesion
```

**Convenciones UX:**
- Debounce 200ms en el input
- Navegacion con flechas + Enter abre la entidad
- Escape cierra
- role="combobox", aria-expanded, aria-activedescendant
- Grupos: "Clientes", "Turnos de hoy", "Servicios"
- Shortcut visible en el sidebar como hint

**Dependencias:** A1.

---

## FASE B - Features de producto (requieren logica de negocio)

---

### B1 - Puntos de fidelizacion funcionales + tiers

**Que hace:** El campo puntos en Cliente ya existe pero no acumula. Implementar:
1. Acumulacion automatica al cobrar (configurable: X puntos por cada $Y)
2. Canje manual de puntos en el cobro (descuento)
3. Tiers visuales: Bronce / Plata / Oro segun puntos acumulados
4. Vista en la ficha del cliente con historial de puntos

**Schema a agregar en prisma/schema.prisma:**
```prisma
model MovimientoPuntos {
  id          Int      @id @default(autoincrement())
  negocioId   Int
  clienteId   Int
  tipo        String   // ACUMULACION | CANJE
  puntos      Int
  descripcion String?
  creadoEn    DateTime @default(now())

  negocio     Negocio  @relation(fields: [negocioId], references: [id])
  cliente     Cliente  @relation(fields: [clienteId], references: [id])
}
```

**Config en Negocio.config (JSON string ya existente):**
```json
{
  "puntosPorPeso": 1,
  "valorPunto": 0.5,
  "tierBronce": 0,
  "tierPlata": 500,
  "tierOro": 2000
}
```

**Archivos a crear:**
```
src/app/api/puntos/route.js
src/lib/puntos.js                        <- calcularPuntos(monto, config), getTier(puntos)
```

**Archivos a modificar:**
```
src/app/api/cobros/route.js              <- acumular puntos en $transaction del cobro
src/app/(negocio)/clientes/[id]/page.js  <- seccion Fidelizacion: puntos, tier badge, historial
src/app/(negocio)/cobros/page.js         <- mostrar puntos disponibles + input de canje
src/app/(negocio)/configuracion/page.js  <- nueva pestana Fidelizacion en el TabBar
```

**Convenciones:**
- Tier en Pill.jsx: Bronce=amber, Plata=navy, Oro=accent
- La acumulacion va dentro del $transaction del cobro
- Los puntos se guardan en Cliente.puntos (increment) + en MovimientoPuntos para historial

**Dependencias:** A1, A2.

---

### B2 - Tarjetas de sellos digitales

**Que hace:** "Completa X servicios y lleva 1 gratis". Al cobrar el servicio N, el sistema avisa que completo la tarjeta.

**Schema a agregar:**
```prisma
model TarjetaSello {
  id             Int    @id @default(autoincrement())
  negocioId      Int
  nombre         String
  servicioId     Int?
  cantidadSellos Int
  recompensa     String
  activa         Boolean @default(true)

  negocio        Negocio   @relation(fields: [negocioId], references: [id])
  servicio       Servicio? @relation(fields: [servicioId], references: [id])
  progresos      ProgresoSello[]
}

model ProgresoSello {
  id             Int      @id @default(autoincrement())
  negocioId      Int
  clienteId      Int
  tarjetaId      Int
  sellosActuales Int      @default(0)
  completadas    Int      @default(0)
  creadoEn       DateTime @default(now())
  actualizadoEn  DateTime @updatedAt

  @@unique([clienteId, tarjetaId])
  negocio        Negocio      @relation(fields: [negocioId], references: [id])
  cliente        Cliente      @relation(fields: [clienteId], references: [id])
  tarjeta        TarjetaSello @relation(fields: [tarjetaId], references: [id])
}
```

**Archivos a crear:**
```
src/app/api/sellos/route.js
src/app/api/sellos/progreso/route.js
src/app/(negocio)/configuracion/sellos/page.js
src/components/negocio/TarjetaSelloCard.jsx
src/components/negocio/TarjetaSelloCard.module.css
```

**Archivos a modificar:**
```
src/app/api/cobros/route.js             <- incrementar sello + detectar tarjeta completada
src/app/(negocio)/clientes/[id]/page.js <- mostrar tarjetas del cliente con progreso visual
```

**Visual:** fila de N circulos (filled=sello, empty=vacio), colores del sistema.

**Dependencias:** A1, B1.

---

### B3 - Comisiones con cierre de periodo

**Que hace:** El reporte ya calcula comisiones, pero no permite cerrarlas. Implementar:
1. Vista de comisiones pendientes por profesional
2. Boton "Marcar como pagadas" para cerrar un periodo
3. Historial de cierres

**Schema a agregar:**
```prisma
model CierreComision {
  id            Int      @id @default(autoincrement())
  negocioId     Int
  miembroId     Int
  desde         DateTime
  hasta         DateTime
  totalComision Float
  estado        String   @default("PAGADO")
  creadoEn      DateTime @default(now())
  pagadoPorId   Int?

  negocio       Negocio  @relation(fields: [negocioId], references: [id])
  miembro       Miembro  @relation(fields: [miembroId], references: [id])
}
```

**Archivos a crear:**
```
src/app/api/comisiones/route.js
src/app/(negocio)/reportes/comisiones/page.js
```

**Archivos a modificar:**
```
src/app/(negocio)/reportes/page.js
src/lib/reportes.js                     <- getComisionesPorMiembro(negocioId, desde, hasta)
```

**Dependencias:** A1, A2.

---

### B4 - Panel de analitica de agenda

**Que hace:** Nueva seccion en Reportes con metricas que hoy no existen en la UI pero los datos ya estan:
- % de ocupacion por dia (turnos completados vs slots disponibles)
- Tasa de no-show por periodo y profesional
- Ranking de clientes por frecuencia y gasto (CLV basico)
- Horarios mas demandados (heatmap)

**Archivos a crear:**
```
src/app/api/reportes/agenda/route.js
src/components/ui/HeatmapChart.jsx
src/components/ui/HeatmapChart.module.css
```

**Archivos a modificar:**
```
src/app/(negocio)/reportes/page.js      <- nueva pestana "Agenda" en el TabBar
src/lib/reportes.js                     <- getOcupacion, getTasaNoShow, getCLV, getHeatmap
```

**Calculo de ocupacion (todo en JS, sin GROUP BY avanzado):**
```js
// Traer horarios del negocio (slots disponibles por dia de semana)
// Traer turnos del periodo con estado
// Por cada dia: slotsDisponibles = (horaFin - horaInicio) / duracionPromServicio
// ocupacion = turnosCompletados / slotsDisponibles * 100
```

**Convenciones:**
- HeatmapChart: grid CSS 7x24 (dias x horas)
- Intensidad con color-mix(in oklab, var(--c-accent) X%, var(--c-surface-2))
- Sin dependencias externas de graficos (referencia: BarChart.jsx existente)

**Dependencias:** ninguna de este roadmap.

---

### B5 - QR de reserva del negocio

**Que hace:** Generar QR que apunta a /reservar/[negocioId]. Se muestra en Configuracion -> Negocio.

**Package a instalar:**
```bash
npm install qrcode    # MIT license
```

**Archivos a crear:**
```
src/app/api/qr/route.js
src/components/negocio/QRReserva.jsx
src/components/negocio/QRReserva.module.css
```

**Archivos a modificar:**
```
src/app/(negocio)/configuracion/page.js
```

**Spec:**
- QR apunta a ${NEXT_PUBLIC_APP_URL}/reservar/${negocioId}
- Tamano 200x200, fondo blanco, color --c-navy (#1d1b2e)
- Boton imprimir: window.print() con @media print que oculta todo salvo el QR
- Boton descargar: a href={dataUrl} download="qr-reserva.png"

**Dependencias:** ninguna.

---

### B6 - PDF de presupuestos y reportes

**Que hace:** Generar PDF descargable de presupuestos/cotizaciones y del reporte mensual. Hoy solo hay CSV.

**Packages a instalar:**
```bash
npm install jspdf html2canvas    # ambos MIT
```

**Archivos a crear:**
```
src/lib/pdf.js                              <- generatePresupuestoPDF(presupuesto)
src/lib/reportePDF.js                       <- generateReportePDF(datos, rango)
src/components/negocio/PresupuestoPDFBtn.jsx
```

**Archivos a modificar:**
```
src/app/(negocio)/presupuestos/page.js      <- boton PDF por presupuesto
src/app/(negocio)/reportes/page.js          <- boton Exportar PDF del periodo
```

**Layout del PDF de presupuesto:**
```
[Logo]          [Nombre del negocio]
                [Tel | Email]
PRESUPUESTO #N  Fecha: XX/XX/XXXX
Cliente: [nombre]

| # | Descripcion  | Cant | P.Unit | Total |
|---|--------------|------|--------|-------|

                SUBTOTAL: $XXX
                DESCUENTO: -$XX
                TOTAL: $XXX

Estado: [NUEVO/ENVIADO/APROBADO/COBRADO]
```

**Convenciones:**
- dynamic(() => import('@/lib/pdf'), { ssr: false }) - jspdf no tiene SSR
- Boton disabled mientras genera
- Nombre del archivo: presupuesto-[numero]-[cliente].pdf

**Dependencias:** A1.

---

### B7 - Mejoras de membresias de gimnasio

**Que hace:**
1. Vista de estado de membresia por cliente (activa, por vencer, vencida)
2. Registro de check-in manual
3. Alerta en dashboard de membresias por vencer esta semana

**Schema a agregar:**
```prisma
model CheckIn {
  id            Int      @id @default(autoincrement())
  negocioId     Int
  clienteId     Int
  fecha         DateTime @default(now())
  registradoPor Int?

  negocio       Negocio  @relation(fields: [negocioId], references: [id])
  cliente       Cliente  @relation(fields: [clienteId], references: [id])
}
```

**Archivos a crear:**
```
src/app/api/checkin/route.js
src/app/(negocio)/clientes/membresias/page.js
src/components/negocio/MembresiaCard.jsx
src/components/negocio/MembresiaCard.module.css
```

**Archivos a modificar:**
```
src/app/(negocio)/dashboard/page.js         <- alerta membresias por vencer (solo si rubro == GIMNASIO)
src/app/(negocio)/clientes/[id]/page.js     <- seccion membresia + check-ins + boton registrar
src/app/api/dashboard/route.js              <- agregar membresiasPorVencer al payload
```

**Condicional de rubro:** Solo visible si negocio.rubro === 'GIMNASIO'.

**Dependencias:** A1, A2.

---

## FASE C - Legal y Compliance (texto + UI, cero costo)

> **Objetivo:** blindar legalmente el producto en Argentina y para usuarios de otros paises
> (sin recibir demandas): privacidad, T&C, cookies, transparencia de IA, suscripciones,
> baja de cuenta, brechas de seguridad y propiedad intelectual. Todo texto + UI + registro
> de consentimiento. **Cero APIs de pago** (MercadoPago sigue sin cablearse).
> Basado en el marco normativo del Anexo C8 (Ley 25.326, Ley 24.240, Res. 424/2020,
> RGPD, ePrivacy y EU AI Act Art. 50).

---

### C1 - Paginas legales (Privacidad + T&C) — AR profunda + base global GDPR

**Que hace:** `/legal/privacidad` y `/legal/terminos` con dos variantes de texto (AR y "Global").
La variante AR cumple Ley 25.326 vigente; la variante Global queda alineada a RGPD (Arts. 13-14)
para cubrir el grueso de los paises sin multiplicar documentos. El texto debe vivir en un modulo
reutilizable para poder alternar versiones y registrar la version aceptada.

**Archivos a crear:**
```
src/app/legal/privacidad/page.js
src/app/legal/privacidad/page.module.css
src/app/legal/terminos/page.js
src/app/legal/terminos/page.module.css
src/app/legal/layout.js
src/lib/legalTextos.js                  <- textos AR / Global + datos del responsable + version actual
```

**Archivos a modificar:**
```
src/app/page.js                          <- footer con links legales (Privacidad, Terminos, Cookies)
src/app/(auth)/registro/page.js          <- checkbox "Acepto Terminos y Privacidad" (obligatorio) + guardar fecha/version
```

**Datos del responsable (provista "nombre comercial + contacto"):**
- Responsable: **L&T Manager** (no hay PYME registrada todavia).
- Contacto: email de soporte/proteccion de datos (definir, ej. soporte@ltmanager.com).
- TODO pre-lanzamiento: completar razon social, CUIT y domicilio real si se registra empresa;
  dejar el placeholder claro en el plan para no publicar paginas legales incompletas.

**Contenido obligatorio — variante AR (Ley 25.326 + Ley 24.240):**
- Responsable del tratamiento + domicilio + canal de contacto
- Que datos se recopilan (nombre, email, telefono, IP, datos de clientes del negocio, cookies)
- Finalidades del tratamiento y bases legitimas (consentimiento, ejecucion del contrato, obligacion legal, interes legitimo)
- Terceros procesadores: Vercel, Google OAuth, Resend (emails), Cloudflare (IA Llama), MercadoPago (futuro)
- **Roles (clave anti-demanda):** L&T es *encargado/procesador* de los datos de los clientes del negocio;
  el negocio usuario es *responsable* de tratar esos datos con licitud y de tener legitimacion de sus clientes
- Como protegemos los datos (cifrado, bcrypt, accesos, backups)
- Plazo de conservacion + procedimiento de baja (enlazar C5)
- Derechos ARCO (acceso, rectificacion, cancelacion/supresion, oposicion) + canal de contacto
- Fecha de ultima actualizacion

**Contenido obligatorio — variante Global (RGPD Arts. 13-14):**
- Todo lo de AR + derechos RGPD: acceso, rectificacion, supresion, portabilidad, limitacion,
  oposicion, revocacion del consentimiento, derecho a reclamar ante autoridad de control
- Transferencias internacionales: Argentina tiene decision de adecuacion UE (renovada 01/2024);
  resto de paises: clausulas contractuales tipo / garantias adecuadas
- Uso de IA y decisiones automatizadas (el asistente de /ia no produce decisiones con efectos juridicos; declararlo)
- Legislacion aplicable: usuarios fuera de Argentina rigen por la variante Global; la operacion se hace desde Argentina

**Convenciones:**
- El checkbox de registro guarda `aceptoTerminosVersion` (texto, no solo booleano) para trazabilidad
- Las paginas legales son Server Components estaticos, texto en `src/lib/legalTextos.js` para versionar sin duplicar
- Accesibilidad: lenguaje claro, sin tecnicismos innecesarios, jerarquia de encabezados

**Dependencias:** ninguna.

---

### C2 - Aviso de cookies: banner de consentimiento + politica

**Que hace:** Banner de consentimiento de cookies (obligatorio en UE/ePrivacy y creciente en AR)
con opcion granular (necesarias / analytics), politica publica en `/legal/cookies` y un centro
de gestion para revisar/revocar. Nada no-esencial se ejecuta sin consentimiento.

**Archivos a crear:**
```
src/components/ui/CookieBanner.jsx
src/components/ui/CookieBanner.module.css
src/app/legal/cookies/page.js
src/app/legal/cookies/page.module.css
src/lib/consentimiento.js            <- leer/escribir consentimiento (localStorage) + normalizar version
src/app/api/consentimiento/route.js  <- POST: registrar consentimiento (fecha, version, opciones) para trazabilidad server
```

**Archivos a modificar:**
```
src/app/layout.js                    <- montar CookieBanner (sin bloquear el primer render)
src/app/legal/privacidad/page.js     <- seccion cookies + enlace a /legal/cookies
```

**Convenciones:**
- Guardar `{ necesarias: true, analytics: bool, versionCierto, fecha }`
- Si ya hay consentimiento (misma version) el banner no se muestra
- Boton "Rechazar" tan prominente como "Aceptar" (nada de dark patterns)
- Links a /legal/cookies y /legal/privacidad dentro del banner
- No cargar scripts/analytics no esenciales hasta aceptar; hoy la app no usa analytics de terceros, deja el gancho para cuando se agregue
- Preferencia revocable desde /legal/cookies (centro de gestion)
- prefers-reduced-motion y focus-visible en los controles

**Dependencias:** A1 (confirmacion "preferencia guardada"), C1.

---

### C3 - Transparencia de IA (obligatoria desde 02/08/2026) — P0

**Que hace:** Informar a los usuarios que interactuan con un sistema de IA y etiquetar el
contenido generado por IA. Es **obligatorio**: el Art. 50(1) del Reglamento (UE) 2024/1689
(EU AI Act) exige decirlo al momento de la primera interaccion en cada sesion (vige desde el
2 de agosto de 2026; multas hasta EUR 15M o 3% de la facturacion global; aplica a proveedores
radicados fuera de la UE si el output se usa en la UE). NO alcanza con mencionarlo en los T&C.

**Superficies de IA de la app (auditoria):**
- `/ia` (chat Llama/Cloudflare con contexto del negocio) → interaccion directa → disclosure en cada sesion
- `/api/ia/sugerencias` → contenido generado por IA → etiquetar "Generado con IA"
- `/api/ia/sugerir-presupuesto` → borrador generado por IA → etiquetar + "revisar antes de enviar"
- `/api/ia/parsear-reserva` → resultado asistido por IA → avisar en el punto de uso

**Archivos a crear:**
```
src/components/negocio/AvisoIA.jsx        <- banner persistente de disclosure (chat de /ia)
src/components/negocio/AvisoIA.module.css
src/components/negocio/AIResultBadge.jsx  <- sello "Generado con IA" para contenido generado
src/components/negocio/AIResultBadge.module.css
src/lib/iaTransparencia.js                <- log de disclosure por sesion (sesion, timestamp, versionTexto)
```

**Archivos a modificar:**
```
src/app/(negocio)/ia/page.js            <- header del chat con AvisoIA + primer mensaje del asistente
src/app/(negocio)/presupuestos/page.js  <- AIResultBadge cuando el presupuesto vino de sugerir-presupuesto
src/app/reservar/* (donde se use parsear-reserva) <- aviso "carga asistida por IA"
src/app/api/ia/route.js                 <- devolver avisoIA: 1 y loguear el disclosure
```

**Convenciones (aliniadas a guia de la Comision Europea):**
- Texto claro y llano: "Estas interactuando con un asistente de IA. Puede equivocarse; revisa la informacion importante."
- **Persistente:** badge visible en el header durante toda la sesion (no desaparece tras el primer turno)
- **Por sesion:** se muestra antes/ al inicio de la primera interaccion en cada chat nuevo (no en localStorage que persiste)
- Accesible: elemento con texto real + `aria-live`, legible por lectores de pantalla
- Contenido generado: badge visible "Generado con IA" + metadata machine-readable al exportar (Art. 50(2); gracia hasta el 02/12/2026)
- Log de disclosures para auditoria interna (evidencia ante autoridades)
- Argentina: sin ley de IA vigente, pero hay proyectos en el Congreso (informar interaccion, etiquetar contenido sintetico,
  revision humana) → disenar al estandar UE cubre AR futuro sin rehacer

**Dependencias:** A1. Prioridad **P0**: hacer antes o en paralelo a C1; el requisito ya esta vigente.

---

### C4 - Terminos de suscripcion y pagos (facturacion, reembolsos, cancelacion, arrepentimiento)

**Que hace:** Documentar y exponer las reglas comerciales de los planes (STARTER/PYME/EMPRESA)
antes de conectar cualquier pago: ciclo de facturacion, medio de pago, reembolsos, cancelacion,
renovacion automatica, cambios de precio y derecho de arrepentimiento (Res. 424/2020: 10 dias;
UE: consumidores tienen 14 dias que se pierden con aceptacion expresa en servicios digitales).

**Archivos a crear:**
```
src/app/api/cuenta/cancelar-plan/route.js  <- POST: pasar a STARTER (efectivo al fin del periodo pagado)
```

**Archivos a modificar:**
```
src/app/(auth)/plan/page.js         <- seccion "Terminos de suscripcion" + aviso de arrepentimiento
src/app/(negocio)/perfil/page.js    <- seccion Plan: resumen de facturacion + "Cancelar plan"
src/app/legal/terminos/page.js      <- seccion "Compras y suscripciones" (ancla #suscripcion)
```

**Contenido de la seccion en T&C:**
- Alcance de cada plan, precio en ARS, impuestos incluidos, medio de pago (MercadoPago futuro)
- Renovacion automatica y como cancelar antes del vencimiento
- Reembolsos: no se reembolsan periodos parciales salvo error atribuible a L&T; detallar supuestos
- Cambios de precio: aviso con 30 dias de anticipacion; si no se acepta, cancelacion sin cargo
- Derecho de arrepentimiento (10 dias AR) y como ejercerlo
- Falta de pago: suspension del plan y plazo de gracia antes de degradar; no se borran datos en el periodo de gracia
- Cuando se conecte MercadoPago, ajustar textos a la politica del gateway

**Dependencias:** C1 (texto), C5 (borrado real tras cancelacion).

---

### C5 - Baja de cuenta (derechos ARCO / supresion)

**Que hace:** Permitir que el usuario elimine su cuenta y todos sus datos. Obligatorio por
Ley 25.326 y 24.240 (AR) y derecho de supresion del RGPD (Global). Complementa C4.

**Archivos a crear:**
```
src/app/api/cuenta/eliminar/route.js     <- DELETE: borra usuario + negocios + datos
src/app/(negocio)/perfil/page.js
src/app/(negocio)/perfil/page.module.css
```

**Archivos a modificar:**
```
src/app/(negocio)/configuracion/page.js
src/components/layout/Sidebar.jsx
```

**Spec de eliminacion:**
```js
// DELETE /api/cuenta/eliminar
// 1. Verificar sesion + password del usuario como confirmacion extra
// 2. $transaction:
//    - Borrar todos los Negocio del usuario (cascade borra los datos)
//    - Borrar el Usuario
// 3. Limpiar cookies de sesion
// 4. Redirect a / con ?deleted=1
// 5. Registrar en log de auditoria interna (sin datos personales)
```

**UX:**
- Primer modal: confirmacion "Esta accion es irreversible"
- Segundo: input de contrasena para confirmar identidad
- Tercero: boton rojo "Eliminar mi cuenta y todos mis datos"

**Dependencias:** A1, A2.

---

### C6 - Seguridad, retencion de datos y notificacion de brechas

**Que hace:** Politica de retencion documentada y playbook de incidentes con notificacion en
72 horas (RGPD Art. 33; la reforma AR en tramite preve lo mismo). Publicar un aviso de
seguridad/privacidad y definir procesos internos de borrado a plazos.

**Archivos a crear:**
```
src/app/legal/seguridad/page.js         <- aviso publico de seguridad, retencion y brechas
src/app/legal/seguridad/page.module.css
src/lib/retencion.js                    <- tablas de retencion por entidad (plazos de purga)
```
```
docs/legal/playbook-incidentes.md       <- interno (FUERA de public/): detectar, contener, notificar, registrar
```

**Archivos a modificar:**
```
src/app/legal/privacidad/page.js   <- vinculo a /legal/seguridad y canal de reporte
src/app/legal/cookies/page.js      <- vida de las cookies y su finalidad
```

**Contenido / acciones:**
- Tablas de retencion: sesiones, auditoria, logs, backups, datos de clientes del negocio;
  caducidad y purga programada (complementar C5)
- Medidas vigentes a declarar: bcrypt en passwords, cookie firmada httpOnly, acceso por rol,
  tenant-scope por negocioId, backups, log de auditoria existente
- Canal de reporte de vulnerabilidades/incidentes y compromiso de notificar en 72h si hay
  riesgo a derechos (RGPD); mantener registro interno de incidentes
- En produccion (cuando exista): cron/job de borrado proactivo alineado a estas tablas

**Dependencias:** C1, C5.

---

### C7 - Propiedad intelectual, disclaimer y limitacion de responsabilidad

**Que hace:** Clausulas en los T&C que licencian el uso del software, protegen la marca y los
datos, definen el uso aceptable y limitan la responsabilidad de L&T. Deja claro que el negocio
usuario es responsable del uso que hace de los datos de sus clientes (indemnidad).

**Archivos a modificar:**
```
src/app/legal/terminos/page.js   <- secciones: Licencia, Uso aceptable, Propiedad intelectual, Limitacion de responsabilidad, Indemnidad
```

**Contenido:**
- Licencia de uso del software (personal del negocio, no transferible, no revendible; sin licencia de marca)
- Propiedad intelectual: L&T es dueno del software, el logo y la marca; el usuario conserva sus datos
- Uso aceptable: prohibido revender/alquilar/scrapear, cargar datos ajenos sin legitimacion, actividades ilegales
- Disclaimer: el software se provee "tal cual", sin garantias de resultado ni de disponibilidad perfecta
- Limitacion de responsabilidad: maximo = lo pagado en los ultimos 12 meses; exclusion de danos indirectos
- Indemnidad: el negocio usuario responde por el mal uso de datos de sus clientes y por conductas infractoras
- Jurisdiccion: derecho aplicable argentino; tribunales competentes de la Republica (salvo norma consumidor irrenunciable de su pais)

**Dependencias:** C1.

---

### C8 (Anexo) - Marco normativo de referencia y monitoreo

> Tabla para no perder de vista el estado del marco legal. Revisar antes de cada lanzamiento
> y cada 6 meses (especialmente reformas de la ley de datos en AR y guias IA de la UE).

| Norma / instrumento | Jurisdiccion | Estado | Impacto en L&T |
|---------------------|--------------|--------|----------------|
| Ley 25.326 + Dec. 1558/01 | Argentina | **Vigente** | Privacidad (C1), derechos ARCO (C5) |
| Ley 24.240 (Defensa del consumidor) | Argentina | Vigente | T&C claros, publicidad, aviso de arrepentimiento (C1, C4) |
| Res. 424/2020 (arrepentimiento 10 dias) | Argentina | Vigente | C4 (plan) |
| Reformas Ley de Datos: Carro 1948-D-2025, Doñate 644-S-2025/3397-D-2026, Yeza 1751-D-2026 | Argentina | En el Congreso (ninguna sancionada a 07/2026) | Disenar ya a estandar RGPD: brechas 72h, DPO, portabilidad, decisiones automatizadas (C1, C5, C6) |
| Leyes de IA (proyectos Brügge y otros) | Argentina | En el Congreso | Transparencia y etiquetado de IA (C3) |
| RGPD | UE | Vigente | Variante Global de privacidad (C1), derechos y transferencias (C6) |
| ePrivacy / cookie consent | UE | Vigente | Banner y politica de cookies (C2) |
| EU AI Act Art. 50 | UE | **Vigente desde 02/08/2026** | Transparencia de IA (C3, P0) |
| CCPA/CPRA | EE.UU. (California) | Vigente | La base Global RGPD cubre lo esencial; auditar antes de operar para residentes de California |
| Decision de adecuacion UE-Argentina | UE/AR | Renovada 01/2024; revision 2028 | Habilitar transferencias seguras; mantener estandares |

**Accion periodica:** cada 6 meses (o ante lanzamiento) revisar el estado de esta tabla y
actualizar versiones de textos legales (`src/lib/legalTextos.js`). Si cambia la normativa:
bump de version + registro de "version aceptada" (C1) + aviso a usuarios activos.

---

## FASE D - PWA Basica

---

### D1 - PWA Instalable

**Que hace:** App instalable en Android/iOS con manifest e iconos.

**Archivos a crear:**
```
public/manifest.json
public/icons/icon-192.png
public/icons/icon-512.png
public/sw.js
```

**Archivos a modificar:**
```
src/app/layout.js                        <- link rel="manifest" + meta theme-color
```

**manifest.json:**
```json
{
  "name": "L&T Manager",
  "short_name": "L&T",
  "start_url": "/dashboard",
  "display": "standalone",
  "background_color": "#f6f5fb",
  "theme_color": "#6d5ae0",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

**Service Worker:**
- Cache-first para fuentes, iconos, manifest
- Network-first para /api/*
- Fallback /offline.html si no hay red

**Dependencias:** ninguna.

---

## FASE E - Atajos de teclado

---

### E1 - Atajos globales de navegacion

| Shortcut       | Accion                     |
|----------------|----------------------------|
| Ctrl+K / Cmd+K | Abrir busqueda global (A5) |
| Ctrl+N / Cmd+N | Nuevo turno (en /turnos)   |
| Ctrl+B / Cmd+B | Ir a /turnos               |
| Ctrl+G / Cmd+G | Ir a /clientes             |
| ?              | Abrir panel de shortcuts   |
| Escape         | Cerrar modal/panel activo  |

**Archivos a crear:**
```
src/lib/shortcuts.js
src/components/ui/ShortcutsHelp.jsx
src/components/ui/ShortcutsHelp.module.css
```

**Archivos a modificar:**
```
src/app/layout.js                        <- listener global de keyboard (client wrapper)
src/components/layout/Sidebar.jsx        <- hints visuales de shortcuts en los links
```

**Convenciones:**
- event.key + event.metaKey || event.ctrlKey para multiplataforma
- Deshabilitar cuando el foco esta en input, textarea o contenteditable
- Componente Kbd para los badges monoespacio de shortcuts

**Dependencias:** A5.

---

## Orden de ejecucion recomendado

```
A1 (Toasts)
  -> A2 (Confirmaciones)
  -> A3 (Skeletons)        [paralelo con A1-A2]
A4 (Modo oscuro)            [paralelo con A1-A3]
A5 (Busqueda Ctrl+K)        [despues de A1]

B1 (Puntos + tiers)         [despues de A1, A2]
  -> B2 (Sellos)
B3 (Cierre comisiones)      [despues de A1, A2]
B4 (Analitica agenda)       [paralelo, sin dep]
B5 (QR reserva)             [paralelo, rapido]
B6 (PDF presupuestos)       [despues de A1]
B7 (Membresias gimnasio)    [despues de A1, A2]

C3 (Transparencia IA - P0)  [URGENTE: obligatorio 02/08/2026 - puede ir primero]
C1 (Paginas legales)        [en cualquier momento, base de todo lo legal]
  -> C2 (Cookies)            [despues de C1]
C4 (Terminos suscripcion)   [antes de conectar pagos]
  -> C5 (Baja de cuenta)     [despues de C1, C4]
C6 (Seguridad/brechas)      [despues de C1, C5]
C7 (IP + disclaimer)        [despues de C1]
C8 (Anexo normativo)        [revisar cada 6 meses / pre-lanzamiento]

D1 (PWA)                    [al final]
E1 (Atajos teclado)         [despues de A5]
```

---

## Checklist por feature antes de commitear

- [ ] npm run lint pasa sin errores
- [ ] npm run build pasa sin errores
- [ ] npm run db:push + npm run db:generate si se toco schema
- [ ] Probado en mobile 375px + desktop 1280px
- [ ] Dark mode funciona (si A4 ya esta hecho)
- [ ] prefers-reduced-motion respetado en animaciones nuevas
- [ ] Solo tokens --c-*, --sp-*, --r-*, --sh-* en CSS (cero hex hardcodeados)
- [ ] Sin alert() / confirm() nativo - usar A1/A2
- [ ] Query de API filtrada por negocioId de sesion
- [ ] Roles chequeados server-side si aplica

---

## npm packages a instalar (cuando llegue la fase)

| Fase | Package               | Licencia | Para que           |
|------|-----------------------|----------|--------------------|
| B5   | qrcode                | MIT      | Generar QR         |
| B6   | jspdf + html2canvas   | MIT      | Generar PDFs       |

Sin excepciones: no instalar nada mas sin revisar licencia primero.

---

## Estado de avance y checklist de implementación

### ✅ FASE A — Pulido UX base (Completada al 100%)

- [x] **A1 — Sistema de Toasts unificado**
  - [x] Componente `Toast.jsx` con stack de hasta 3 toasts, temporizador de 3500ms y barra de progreso.
  - [x] `Toast.module.css` con variantes semánticas (`exito`, `error`, `info`, `advertencia`) usando tokens de diseño.
  - [x] `src/lib/toast.js` con API imperativa (`toast.success`, `toast.error`, etc.) y hook `useToast()`.
  - [x] Token `--z-toast: 9999` integrado en `globals.css`.
  - [x] `ToastProvider` montado en `src/app/layout.js`.
  - [x] Adaptación móvil: banner flotante superior para evitar solapamiento con la barra inferior.

- [x] **A2 — Confirmaciones destructivas unificadas**
  - [x] Componente `ConfirmDialog.jsx` con variante `danger`, `warning` y `primary`.
  - [x] `ConfirmDialog.module.css` adaptado para móviles (botones apilados táctiles de 48px, sin doble padding).
  - [x] Auto-enfoque en el botón "Cancelar" para prevenir borrados accidentales con la tecla Enter.
  - [x] Soporte para `React.forwardRef` en `Button.jsx`.

- [x] **A3 — Skeletons de carga (Shimmer)**
  - [x] Componente `Skeleton.jsx` con modo shimmer (`background-size: 200%` + animación de 1.4s) y spinner retrocompatible.
  - [x] `Skeleton.module.css` con soporte para `prefers-reduced-motion`.
  - [x] Boundary de carga `src/app/(negocio)/dashboard/loading.js`.
  - [x] Boundary de carga `src/app/(negocio)/turnos/loading.js`.
  - [x] Boundary de carga `src/app/(negocio)/clientes/loading.js`.
  - [x] Boundary de carga `src/app/(negocio)/cobros/loading.js`.

- [x] **A4 — Modo oscuro completo**
  - [x] Paleta dark AA `:root[data-theme="dark"]` en `src/app/globals.css`.
  - [x] Librería de persistencia y detección `src/lib/theme.js` (con compatibilidad en `src/lib/tema.js`).
  - [x] Script inline en `src/app/layout.js` para evitar parpadeo (FOUC) al cargar la página.
  - [x] Componente `ThemeToggle.jsx` con íconos sol/luna y switch accesible.
  - [x] Toggle integrado en el footer del Sidebar y en la vista de Configuración.
  - [x] Ajustes móviles para contraste y áreas táctiles de 44px.

- [x] **A5 — Búsqueda global Ctrl+K**
  - [x] Endpoint seguro `/api/busqueda` con debounce y filtros por `negocioId` para clientes, turnos, servicios y productos.
  - [x] Componente `CommandPalette.jsx` accesible (`role="combobox"`), navegación por flechas de teclado y atajo global `Ctrl+K` / `Cmd+K`.
  - [x] Botón disparador con indicador visual en `Sidebar.jsx`.
  - [x] Botón de búsqueda optimizado para teléfonos dentro de la hoja "Más".
  - [x] Vista adaptada en móviles sin atajos físicos innecesarios y con inputs de 16px para evitar auto-zoom.

- [x] **Pulido de Responsividad Móvil (CSS)**
  - [x] Barra de navegación inferior móvil fijada con `backdrop-filter` y safe-area insets.
  - [x] Modales transformados en bottom sheets cómodos para operar con el pulgar.
  - [x] Padding general en `layout.module.css` asegurando que ningún botón o tarjeta quede oculto detrás de la barra inferior.
  - [x] Compilación de producción (`npm run build`) verificada con código 0 en las 45 rutas.

---

### ⏳ Siguiente paso: FASE B — Features de producto

- [x] **B1** — Puntos de fidelización funcionales + tiers
- [x] **B2** — Tarjetas de sellos digitales
- [x] **B3** — Comisiones de empleados en tiempo real
- [x] **B4** — Métricas y analítica avanzada
- [x] **B5** — QR de reserva y check-in
- [x] **B6** — Exportación a PDF nativa
- [x] **B7** — Membresías y pases para gimnasios / estudios

---

### ✅ FASE C — Legal y Compliance (completa)

- [x] **C1** — Páginas legales (Privacidad + T&C): variante AR (Ley 25.326) + variante Global (RGPD)
- [x] **C2** — Aviso de cookies: banner de consentimiento + política (`/legal/cookies`)
- [x] **C3** — Transparencia de IA: disclosure en `/ia` y etiquetado de contenido IA (P0, vigente desde 02/08/2026)
- [x] **C4** — Términos de suscripción y pagos (facturación, reembolsos, cancelación, arrepentimiento)
- [x] **C5** — Baja de cuenta (derechos ARCO / supresión)
- [x] **C6** — Seguridad, retención de datos y notificación de brechas (72h)
- [x] **C7** — Propiedad intelectual, disclaimer y limitación de responsabilidad
- [x] **C8** — Anexo de marco normativo cargado (revisión periódica cada 6 meses)
