# L&T Manager — Resumen Completo del Proyecto

> **Propósito:** Documento autocontenido para que una IA pueda entender la totalidad de la aplicación sin leer el código fuente.

---

## 1. Qué es L&T Manager

Es un **SaaS de gestión para negocios chicos** (barberías, estética, gimnasios, comercios, almacenes, etc.). Permite gestionar clientes, turnos, cobros, gastos, productos, caja, reportes y equipo en un solo lugar.

**Filosofía clave:** La app NO reemplaza WhatsApp. El negocio sigue hablando con sus clientes por WhatsApp; L&T Manager ordena lo que ocurre *detrás* (agenda, cobros, inventario, reportes).

**Tipos de usuario:**
- **NEGOCIO** — Dueño de uno o más negocios. Ve el panel completo.
- **EMPLEADO** — Trabaja para un negocio. Ve módulos filtrados por permisos.
- **CLIENTE** — Reserva turnos desde el portal público. No ve el panel interno.

**Roles dentro de un negocio:**
- **DUENIO** — Acceso total
- **ADMIN** — Puede administrar configuración, equipo y reportes
- **EMPLEADO** — Opera el día a día (agenda, clientes, cobros, ventas)

---

## 2. Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend + Backend | **Next.js 16** (App Router, API Routes) y **React 19** |
| Base de datos | **SQLite** embebida en `prisma/negocio.db` |
| ORM | **Prisma 6** |
| Estilos | **Vanilla CSS** con design tokens propios, **mobile-first** |
| Estado / datos | Server Components + fetch a `/api/...` |
| Auth | Sesión propia con `bcryptjs` y cookie firmada (`SESSION_SECRET`) |
| IA | Cloudflare Llama (modelo de lenguaje) |
| Idioma | JavaScript (no TypeScript) |

**Dependencias principales:**
- `@prisma/client` ^6.19.3
- `next` 16.3.3
- `react` / `react-dom` 19.2.8
- `bcryptjs` ^3.0.3

---

## 3. Arquitectura General

```
┌─────────────────────────────────────────────────┐
│                   UI (App Router)                 │
│                                                   │
│  (auth)/        (negocio)/        (cliente)/      │
│  login          dashboard         cuenta          │
│  registro       turnos            turno-card      │
│  plan           clientes          cancelar-reserva│
│  reset          cobros                             │
│  home           configuracion                     │
│                 servicios                         │
│                 productos                         │
│                 gastos                            │
│                 reportes                          │
│                 mensajes                          │
│                 ventas                            │
│                 ia                                │
│                 promos / giftcards / presupuestos  │
│                 compras                           │
│                                                   │
│  /reservar (público)    /confirmar/[token]        │
└──────────────────┬────────────────────────────────┘
                   │ fetch("/api/...")
┌──────────────────▼────────────────────────────────┐
│                 API Routes (/api/)                 │
│  auth, clientes, turnos, cobros, pagos, caja,     │
│  servicios, productos, gastos, reportes, mensajes, │
│  miembros, negocios, ia, publico, confirmar, etc.  │
│  (32 módulos de API)                              │
└──────────────────┬────────────────────────────────┘
                   │
┌──────────────────▼────────────────────────────────┐
│        Validación · Permisos · Negocio activo      │
│  (getNegocioActivo, getMiembroActivo, puedeModulo)│
└──────────────────┬────────────────────────────────┘
                   │
┌──────────────────▼────────────────────────────────┐
│              Prisma ORM → SQLite                   │
│           prisma/negocio.db                        │
└───────────────────────────────────────────────────┘
```

### Multi-tenant
Cada negocio tiene aislamiento total de datos. Todas las consultas se filtran por `negocioId`. El negocio activo se selecciona vía cookie `lt_negocio`.

---

## 4. Estructura de Archivos

```
lt-manager-app/
├── prisma/
│   ├── schema.prisma        # 25+ modelos de datos
│   ├── negocio.db           # Base de datos SQLite
│   └── seed.js              # Datos de demo re-ejecutables
├── src/
│   ├── app/
│   │   ├── (auth)/          # login, registro, plan, reset, home
│   │   ├── (negocio)/       # Todas las páginas del panel interno
│   │   ├── (cliente)/       # Portal del cliente (cuenta, turno-card)
│   │   ├── api/             # 32 módulos de API routes
│   │   ├── reservar/        # Portal público de reservas
│   │   ├── confirmar/       # Confirmación de turnos por token
│   │   ├── globals.css      # Design tokens + estilos globales
│   │   ├── layout.js        # Layout raíz
│   │   └── page.js          # Landing page
│   ├── components/
│   │   ├── ui/              # Componentes reutilizables
│   │   │   ├── Button.jsx   # 7 variantes, 4 tamaños
│   │   │   ├── Card.jsx     # Contenedor con hover
│   │   │   ├── Input.jsx    # Input con label, error, focus
│   │   │   ├── Modal.jsx    # Overlay + panel, 3 tamaños
│   │   │   ├── Icono.jsx    # ~50 SVGs lucide-style
│   │   │   ├── Pill.jsx     # Badges/chips con 5 tonos
│   │   │   ├── StatCard.jsx # KPI card con trend badge
│   │   │   ├── BarChart.jsx # Gráfico de barras simple
│   │   │   ├── TabBar.jsx   # Segmented control
│   │   │   ├── TotalBar.jsx # Barra de totales
│   │   │   ├── SelectBusqueda.jsx # Dropdown buscador
│   │   │   ├── PageHeader.jsx     # Título + subtítulo + acción
│   │   │   ├── EmptyState.jsx     # Estado vacío con ícono
│   │   │   └── Markdown.jsx       # Renderizado markdown
│   │   ├── layout/
│   │   │   └── Sidebar.jsx  # Sidebar colapsable + bottom bar mobile
│   │   ├── agenda/
│   │   │   └── AgendaTimeline.jsx # Vista visual por profesional
│   │   ├── negocio/
│   │   │   └── EquipoPanel.jsx    # Gestión de equipo
│   │   └── landing/
│   │       └── MobileNav.jsx      # Nav hamburguesa
│   └── lib/                 # Lógica compartida
│       ├── prisma.js        # Cliente Prisma singleton
│       ├── auth.js          # Sesiones, login, cookies
│       ├── permisos.js      # Roles, módulos, filtrado
│       ├── navegacion.js    # Módulos, rubros, presets
│       ├── negocioConfig.js # Configuración del negocio
│       ├── membresia.js     # Estado de membresía (gimnasio)
│       ├── agenda.js        # Lógica de agenda
│       ├── turnos.js        # Helper de turnos
│       ├── reportes.js      # Generación de reportes
│       ├── fecha.js         # Utilidades de fecha
│       ├── formato.js       # Formateo de montos
│       ├── ficha.js         # Campos de ficha por rubro
│       └── tokens.js        # Tokens de confirmación
└── public/                  # Estáticos (favicon, etc.)
```

---

## 5. Base de Datos (Prisma Schema — 25+ modelos)

### Modelos principales:

| Modelo | Qué guarda |
|--------|-----------|
| **Usuario** | Cuenta de usuario (nombre, email, password hash, tipo, plan) |
| **Negocio** | Negocio (nombre, rubro, logo, módulos, config JSON, público) |
| **Miembro** | Vinculación usuario-negocio (rol, color agenda, % comisión, módulos permitidos) |
| **Cliente** | Cliente del negocio (nombre, DNI, teléfono, email, cumpleaños, puntos, etiquetas) |
| **Servicio** | Servicio ofrecido (nombre, precio, duración en minutos) |
| **Turno** | Cita/agendamiento (fecha, estado, origen, confirmación, seña, serie recurrente, profesional) |
| **Bloqueo** | Bloqueo de agenda (día completo, rango horario, o recurrente por día de semana) |
| **ListaEspera** | Lista de espera para turnos |
| **Pago** | Cobro registrado (monto, método, propina, descuento, comisión, promo/gift card aplicada) |
| **Producto** | Producto del inventario (precio, costo, stock, stock mínimo) |
| **Combo** | Combo de servicios con precio especial |
| **Gasto** | Egreso/gasto del negocio (concepto, monto, categoría) |
| **Venta** | Venta de productos (con items) |
| **VentaItem** | Item de venta (producto, cantidad, precio) |
| **Horario** | Horarios de atención por día de semana |
| **Caja** | Apertura y conteo real de caja diaria |
| **Deuda** | Cuenta corriente / ficha de deuda (total, saldo, abonos) |
| **DeudaAbono** | Pago parcial sobre una deuda |
| **Promo** | Promoción (% o monto fijo, fecha de expiración) |
| **GiftCard** | Gift card (código, monto, saldo, cliente asignado) |
| **Presupuesto** | Presupuesto/cotización con items |
| **Proveedor** | Proveedor del negocio |
| **Compra** | Compra a proveedor (con items) |
| **CompraItem** | Item de compra (producto, cantidad, costo) |
| **MovimientoStock** | Kardex: historial de entradas/salidas de stock |
| **Auditoria** | Log de acciones del negocio |

### Relaciones clave:
- `Usuario` 1:N `Negocio` (dueño)
- `Usuario` 1:N `Miembro` (puede ser miembro de varios negocios)
- `Negocio` 1:N todos los demás modelos (aislamiento por `negocioId`)
- `Turno` N:1 `Cliente`, `Servicio`, `Miembro` (profesional)
- `Turno` 1:1 `Pago` (si fue cobrado)
- `Turno` 1:1 `Deuda` (si quedó como falta pagar)
- `Pago` N:1 `Miembro` (profesional que cobró, para comisiones)

### Estados de Turno:
- `PENDIENTE` → `COMPLETADO` (cobrado)
- `PENDIENTE` → `CANCELADO`
- `PENDIENTE` → `FALTA_PAGAR` (debe)
- `PENDIENTE` → `NO_SHOW`

---

## 6. Autenticación y Sesiones

- **Cookie firmada** `lt_session` con `httpOnly`, `sameSite: lax`, 7 días de duración
- Firma: HMAC-SHA256 con `SESSION_SECRET` (o valor por defecto en dev)
- Cookie `lt_negocio` almacena el negocio activo del usuario
- **Login:** POST `/api/auth/login` → valida email+password con bcrypt → firma cookie
- **Registro:** POST `/api/auth/registro` → crea usuario según tipo (NEGOCIO/EMPLEADO/CLIENTE)
- **Logout:** POST `/api/auth/logout` → limpia cookies
- **Recuperar contraseña:** POST `/api/auth/forgot` → genera token → POST `/api/auth/reset`
- **Plan:** POST `/api/auth/plan` → elige plan (STARTER/PYME/EMPRESA)

---

## 7. Módulos de la Aplicación

### 7.1 Landing Page (`/`)
Página pública de marketing. Muestra: hero con CTA, features, rubros, planes, demo. Redirige usuarios logueados al panel interno.

### 7.2 Login (`/login`) y Registro (`/registro`)
Formularios de autenticación. Registro soporta 3 tipos de cuenta con selector visual. Demo acceso con un clic.

### 7.3 Dashboard (`/dashboard`)
KPIs en vivo: ingresos del mes, clientes, turnos/ventas del día, stock bajo. Gráfico de barras 30 días. Top servicios/productos. Alertas: promos por vencer, deudores, stock bajo, recordatorios pendientes. Guía de inicio para nuevos usuarios.

### 7.4 Turnos (`/turnos`)
**La página más compleja.** Vista día/semana/mes. CRUD completo de turnos con:
- Selección de cliente, servicio, profesional, fecha/hora
- Detección de conflictos de horario
- Series recurrentes (semanal/quincenal, N turnos o infinito)
- Seña/anticipo
- Bloqueos de agenda (día completo, rango horario, recurrente)
- Lista de espera
- Estados: pendiente, completado, cancelado, falta pagar, no show
- Acciones: reagendar, WhatsApp confirmar/recordar, cobrar, marcar deuda, descargar .ics
- Vista visual por profesional (`AgendaTimeline`)

### 7.5 Clientes (`/clientes`)
Base de datos de clientes con:
- Búsqueda instantánea
- Alta rápida inline (nombre, DNI, teléfono)
- Ficha completa con historial, puntos de fidelización, membresía (gimnasio)
- Importación masiva pegando texto de WhatsApp
- Etiquetas y campos específicos por rubro

### 7.6 Cobros (`/cobros`)
Gestión de cobros:
- Cobro express de turnos pendientes (un clic)
- Registro manual de cobros
- Cuenta corriente / deudores con abonos parciales
- Métodos: efectivo, transferencia, tarjeta
- Propinas y descuentos
- Comprobantes imprimibles

### 7.7 Servicios (`/servicios`)
ABM de servicios (nombre, precio, duración). Combos de servicios.

### 7.8 Productos (`/productos`)
Inventario con stock, stock mínimo, alertas de reposición. Kardex (historial de movimientos).

### 7.9 Ventas (`/ventas`)
Venta de productos (no vinculada a turno). Registro de ventas standalone con descuento de stock.

### 7.10 Gastos (`/gastos`)
Egresos con concepto, monto, categoría. Gastos recurrentes configurables (día del mes).

### 7.11 Caja
Apertura diaria, conteo real, resumen por método de pago. Se gestiona desde el módulo de cobros.

### 7.12 Reportes (`/reportes`)
Ingresos y egresos, comparativos, ranking de servicios/productos, comisiones por profesional. Filtros por rango de fechas.

### 7.13 Mensajes (`/mensajes`)
Difusión por WhatsApp con enlaces `wa.me` pre-armados (confirmar, recordar, difundir).

### 7.14 Configuración (`/configuracion`)
Pestañas: Negocio (datos, rubro, branding, reservas online), Horarios, Equipo, Secciones (módulos), Auditoría, Datos (exportar CSV).

### 7.15 Equipo (`/configuracion` → pestaña Equipo)
Miembros con rol, color de agenda, % de comisión, módulos permitidos. Alta/baja/edición.

### 7.16 Asistente IA (`/ia`)
Chat con IA (Cloudflare Llama) que tiene contexto del negocio. Genera sugerencias (deudores, stock bajo, etc.).

### 7.17 Promos, Gift Cards, Presupuestos
- **Promos:** Descuento por % o monto fijo, con expiración
- **Gift cards:** Código, monto, saldo, canje/recarga
- **Presupuestos:** Cotizaciones con estados (nuevo → enviado → aprobado → cobrado)

### 7.18 Compras y Proveedores
Registro de compras a proveedores con items. Impacto en stock.

### 7.19 Portal Público de Reservas (`/reservar`)
Directorio de negocios públicos. Flujo: elegir negocio → elegir servicio → elegir día/hora → reservar (nombre + teléfono).

### 7.20 Confirmación de Turnos (`/confirmar/[token]`)
Página pública para que el cliente confirme o cancele su turno vía link de WhatsApp.

### 7.21 Mi Zona (`/mizona`)
Vista del empleado: agenda personal + comisiones ganadas.

---

## 8. API Routes (32 módulos)

Todas las API routes siguen el patrón:
1. Verificar sesión (`getUsuario()`)
2. Obtener negocio activo (`getNegocioActivo()`)
3. Verificar permisos si aplica (`getMiembroActivo()`, `puedeModulo()`)
4. Operar con Prisma, filtrando por `negocioId`

| Módulo | Endpoints | Descripción |
|--------|-----------|-------------|
| `/api/auth` | login, registro, logout, forgot, reset, plan (GET/POST) | Autenticación y planes |
| `/api/clientes` | GET, POST, GET/[id], PUT/[id], DELETE/[id], POST/importar | CRUD clientes + importación |
| `/api/turnos` | GET, POST, PATCH/[id], DELETE/[id] | CRUD turnos + reprogramación |
| `/api/cobros` | GET, POST, PATCH, POST/cuota | Cobros + deudas + cuotas gimnasio |
| `/api/servicios` | GET, POST, PUT/[id], DELETE/[id] | CRUD servicios |
| `/api/productos` | GET, POST, PUT/[id], DELETE/[id] | CRUD productos + kardex |
| `/api/ventas` | GET, POST | Ventas de productos |
| `/api/gastos` | GET, POST, DELETE/[id], GET/recurrentes, POST/recurrentes, DELETE/recurrentes/[id] | Gastos + recurrentes |
| `/api/caja` | GET, POST | Apertura y conteo de caja |
| `/api/reportes` | GET | Reportes y comisiones |
| `/api/dashboard` | GET | KPIs del dashboard |
| `/api/miembros` | GET, POST, PATCH/[id], DELETE/[id] | Equipo del negocio |
| `/api/negocios` | GET, POST, POST/[id], PATCH/[id], DELETE/[id], GET/activo | Gestión de negocios |
| `/api/bloqueos` | GET, POST, DELETE/[id] | Bloqueos de agenda |
| `/api/espera` | GET, POST, DELETE/[id] | Lista de espera |
| `/api/deudas` | GET, POST, POST/[id], PATCH/[id] | Cuenta corriente |
| `/api/promos` | GET, POST, PATCH/[id], DELETE/[id] | Promociones |
| `/api/giftcards` | GET, POST, PATCH/[id] | Gift cards |
| `/api/presupuestos` | GET, POST, PATCH/[id], DELETE/[id] | Presupuestos/cotizaciones |
| `/api/compras` | GET, POST | Compras a proveedores |
| `/api/proveedores` | GET, POST, PUT/[id], DELETE/[id] | Proveedores |
| `/api/combos` | GET, POST, DELETE/[id] | Combos de servicios |
| `/api/horarios` | GET, PUT | Horarios de atención |
| `/api/kardex` | GET | Historial de movimientos de stock |
| `/api/ia` | POST, GET/sugerencias | Asistente IA + sugerencias |
| `/api/mensajes` | (integrado en `/api/ia` y páginas) | Mensajes WhatsApp |
| `/api/publico/[negocioId]` | GET/datos, GET/disponibilidad, POST/reservar | Portal público de reservas |
| `/api/confirmar/[token]` | GET, POST | Confirmación de turnos |
| `/api/cuenta/reservas` | GET, PATCH/[id] | Reservas del cliente |
| `/api/exportar` | GET | Exportar CSV |
| `/api/recordatorios` | GET/pendientes | Turnos próximos sin recordatorio |
| `/api/auditoria` | GET | Log de auditoría |

---

## 9. Sistema de Diseño Visual

### 9.1 Paleta de Colores
Toda la paleta tiene un sutil tono **lavanda/índigo** — nada es gris puro ni blanco puro.

**Superficies:**
| Token | Color | Uso |
|-------|-------|-----|
| `--c-bg` | `#f6f5fb` | Fondo de página (lavanda cálido) |
| `--c-surface` | `#ffffff` | Cards, paneles, modales |
| `--c-surface-2` | `#f2f0fc` | Superficies secundarias, hover |
| `--c-surface-3` | `#e8e4fa` | Chips, badges |

**Texto:**
| Token | Color | Uso |
|-------|-------|-----|
| `--c-text` | `#201f2b` | Texto principal (gris-indigo oscuro) |
| `--c-text-2` | `#6d6a80` | Texto secundario |
| `--c-text-3` | `#9d9aaf` | Placeholders, texto muted |

**Acento (violeta):**
| Token | Color | Uso |
|-------|-------|-----|
| `--c-accent` | `#6d5ae0` | Botones primarios, links, estados activos |
| `--c-accent-hover` | `#5a48c4` | Hover del acento |
| `--c-accent-dim` | `#e9e6fb` | Fondo de badges acento, nav activo |
| `--c-accent-soft` | `rgba(109,90,224,0.12)` | Focus rings, hovers suaves |

**Estados:**
| Token | Color | Fondo dim | Uso |
|-------|-------|-----------|-----|
| `--c-green` | `#2f9e73` | `#ddf2e9` | Completado, éxito |
| `--c-red` | `#c7443a` | `#fbe9e7` | Error, cancelado, peligro |
| `--c-yellow` | `#c78a1f` | `#fdf1db` | Pendiente, advertencia |
| `--c-navy` | `#1d1b2e` | — | Sidebar, bottom bar |

### 9.2 Tipografía
| Fuente | Uso |
|--------|-----|
| **Inter** (300-700) | Texto body, labels, inputs |
| **Plus Jakarta Sans** (600-700) | Números, KPIs, títulos display |
| **Baloo 2** (600-800) | Solo el nombre de marca en el portal de clientes |

Body base: `0.875rem`, line-height `1.55`. Títulos: `1.5rem` weight 650.

### 9.3 Espaciado (escala de 4px)
`--sp-1` (4px) → `--sp-2` (8px) → `--sp-3` (12px) → `--sp-4` (16px) → `--sp-5` (20px) → `--sp-6` (24px) → `--sp-8` (32px) → `--sp-10` (40px) → `--sp-12` (48px)

### 9.4 Border Radii
| Token | Valor | Uso |
|-------|-------|-----|
| `--r-sm` | 6px | Focus rings, botones pequeños |
| `--r-md` | 10px | Botones, inputs, nav items |
| `--r-lg` | 14px | Cards, tab bars |
| `--r-xl` | 18px | Modales, bottom sheets |
| `--r-full` | 9999px | Pills, badges, cápsulas |

### 9.5 Sombras (lavanda-tinted, nunca negro puro)
| Token | Descripción |
|-------|-------------|
| `--sh-xs` | Sombra casi invisible (card en reposo) |
| `--sh-sm` | Elevación sutil (card hover) |
| `--sh-md` | Sombra media con tinte acento (botones primarios) |
| `--sh-lg` | Sombra fuerte (modales, overlays) |

### 9.6 Transiciones
| Token | Valor | Uso |
|-------|-------|-----|
| `--t-fast` | 120ms | Micro-interacciones |
| `--t-normal` | 220ms | Transiciones de UI |
| `--t-slow` | 350ms | Cambios de estado grandes |
| `--ease` | cubic-bezier(0.4, 0, 0.2, 1) | Easing estándar |

---

## 10. Componentes UI

| Componente | Descripción |
|-----------|-------------|
| **Button** | 7 variantes (primary, secondary, ghost, danger, success, wa, ghostRed/Green/Yellow/Accent), 4 tamaños (sm, md, lg, iconSm) |
| **Card** | Contenedor blanco con `--r-lg`, borde, sombra sutil. Hover eleva sombra. Sin padding interno. |
| **Input** | Label + campo. Focus: borde violeta + ring. Error: borde rojo. Font-size 16px (anti-zoom iOS). |
| **Modal** | Overlay oscuro + panel blanco. 3 tamaños (sm: 360px, md: 440px, lg: 580px). Animación slide-up. Mobile:-lg va full-screen. |
| **Icono** | ~50 SVGs lucide-style. `viewBox="0 0 24 24"`, stroke-based. hereda `currentColor`. |
| **Pill** | Badge/chip `--r-full`. 5 tonos: accent, green, red, yellow, navy. |
| **StatCard** | KPI card: ícono circular + valor (font-display) + label + trend badge. |
| **BarChart** | Gráfico de barras simple para series de datos. |
| **TabBar** | Segmented control: fondo `--c-surface-2`, tab activo blanco con sombra. Scroll horizontal. |
| **TotalBar** | Barra resumen con totales. |
| **SelectBusqueda** | Dropdown buscador custom. Panel flotante, navegación por teclado, 44px touch targets. |
| **PageHeader** | Título + subtítulo + acción. Se apila en mobile < 520px. |
| **EmptyState** | Ícono circular + título + detalle + acción opcional. |
| **Sidebar** | Fixed left (220px, colapsable a 64px). Mobile: bottom tab bar con "Mas" sheet. |

---

## 11. Comportamiento Responsive

| Breakpoint | Comportamiento |
|-----------|---------------|
| **< 480px** | Ajustes extra de padding, cards compactos, nav oculta |
| **< 520px** | PageHeader apilado, botones a 100% ancho |
| **< 600px** | SelectBusqueda touch targets 44px, tab bar scroll |
| **< 768px** | **Sidebar → Bottom Tab Bar**. Contenido full-width. Modales grandes full-screen. Bottom sheets con safe-area. |
| **769-1100px** | Sidebar auto-colapsa a 64px (icon-only). |
| **> 1100px** | Sidebar completa con labels. Layout estándar desktop. |

---

## 12. Rubros Soportados

La app se adapta al tipo de negocio (rubro). Cada rubro tiene un preset de módulos:

| Rubro | Módulos por defecto |
|-------|-------------------|
| **Barbería** | dashboard, turnos, clientes, servicios, ventas, productos, gastos, reportes, mensajes, ia |
| **Estética** | (igual que barbería) |
| **Gimnasio** | dashboard, turnos, clientes, servicios, ventas, gastos, reportes, ia |
| **Comercio** | dashboard, ventas, productos, clientes, gastos, reportes, mensajes, ia |
| **Almacén** | dashboard, ventas, productos, clientes, servicios, gastos, reportes, mensajes, ia |
| **Carnicería** | (igual que almacén) |
| **Verdulería** | (igual que almacén) |
| **Ferretería** | dashboard, productos, ventas, clientes, gastos, reportes, mensajes, ia |
| **Farmacia** | (igual que comercio) |
| **Restaurante** | dashboard, turnos, clientes, ventas, productos, gastos, reportes, mensajes, ia |
| **Lavandería** | dashboard, turnos, clientes, servicios, ventas, gastos, reportes, mensajes, ia |

Los rubros "retail" (ALMACEN, COMERCIO, CARNICERIA, VERDULERIA, FERRETERIA, FARMACIA) NO trabajan con turnos por defecto — se enfocan en venta directa de productos.

---

## 13. Planes de Precios

| Plan | Precio | Negocios | Features |
|------|--------|----------|----------|
| **Starter** | Gratis | 1 | Funcionalidades básicas |
| **PYME** | $9.990/mes | 3 | + Equipo, comisiones, promos |
| **Empresa** | $19.990/mes | 5 | + Todo ilimitado, gift cards, presupuestos, IA |

---

## 14. Datos de Demo

```bash
npm run seed  # Carga datos de ejemplo
```

| Rol | Email | Password |
|-----|-------|----------|
| Dueño | `demo@ltmanager.com` | `demo1234` |
| Empleado | `juan@barberiademo.com` | `demo1234` |
| Empleado | `miguel@barberiademo.com` | `demo1234` |

---

## 15. Comandos

| Comando | Descripción |
|---------|-------------|
| `npm run dev` | Servidor de desarrollo (localhost:3000) |
| `npm run build` | Build de producción |
| `npm run start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm run seed` | Cargar datos de demo |
| `npm run db:push` | Sincronizar schema con la DB |
| `npm run db:generate` | Generar cliente Prisma |

---

## 16. Convenciones de Código

- **JavaScript puro** (no TypeScript)
- **Next.js App Router** con route groups `(auth)`, `(negocio)`, `(cliente)`
- **Server Components** por defecto; `'use client'` solo cuando se necesita interactividad
- **CSS Modules** (`*.module.css`) para estilos componentizados
- **API Routes** en `src/app/api/` con `route.js`
- **Prisma** como ORM, queries filtradas por `negocioId` siempre
- **Auth** via cookies (no JWT, no middleware — se verifica en cada Server Component y API route)
- **Componentes UI** en `src/components/ui/` (reutilizables)
- **Lib helpers** en `src/lib/` (lógica compartida entre server y client)
- **Icons** via `Icono.jsx` (SVG inline, ~50 iconos)
- **WhatsApp** se integra vía enlaces `wa.me/...` (sin API de pago)
- **Mobile-first** con sidebar que se transforma en bottom tab bar
- **Design tokens** en CSS custom properties (`globals.css`)
