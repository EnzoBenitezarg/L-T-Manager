<div align="center">

# 🧠 B&T Manager

### Gestión simple para barberías, centros de estética y pequeños comercios.

**Ordena clientes, turnos, cobros, gastos, productos y caja — con un agente de IA que hace el trabajo administrativo por vos.**

[![Status](https://img.shields.io/badge/estado-SaaS%20en%20camino%20al%20lanzamiento-22c55e?style=flat-square&logo=rocket)](.)
[![Node](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=nodedotjs&logoColor=fff)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=fff)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=000)](https://react.dev/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=fff)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=fff)](https://www.postgresql.org/)
[![CSS](https://img.shields.io/badge/Vanilla%20CSS%20mobile--first-1572B6?style=flat-square&logo=css3&logoColor=fff)](https://developer.mozilla.org/es/docs/Web/CSS)

**Hecho por el equipo de B&T Software** · Trabajo Práctico Integrador de Creación y Gestión de un Emprendimiento Informático

</div>

---

## ✨ ¿Qué es?

Un **SaaS de gestión integral para negocios chicos** (barberías, estética, gimnasios, comercios, almacenes, farmacias, ferreterías y más — **11 rubros** ya parametrizados) que hoy:

- Guarda **clientes, servicios, turnos, cobros, ventas, stock y gastos** en un solo lugar ordenado, aislado por negocio.
- Hace la **agenda** visual por día, semana y por **profesional**, con bloqueos, lista de espera, turnos recurrentes, reserva online, chequeo por QR y confirmación por link.
- Maneja lo que el comercio argentino realmente usa: **fiados con mora y tope de crédito**, **pases de sesión**, **cuestionario pre-turno**, **puntos y tarjetas de sellos**, vencimientos de productos y **comisiones por profesional**.
- Genera **presupuestos, comprobantes y reportes en PDF** profesionales.

> No es un software más: es como tener un **equipo administrativo** que trabaja detrás, 24/7.

---

## 🤖 El Agente de IA

El asistente no es un chatbot que solo responde: lee los **datos reales de tu negocio** y **propone acciones concretas sobre el sistema**. Hoy toda acción se ejecuta **con tu aprobación en un clic** (con auditoría e idempotencia); la ejecución autónoma por riesgo es la dirección del roadmap:

| Modo                    | Estado     | Qué hace                                                                                   | Ejemplo                                                                                                       |
| ----------------------- |:----------:| ------------------------------------------------------------------------------------------ |:-------------------------------------------------------------------------------------------------------------:|
| **Con aprobación**      | ✅ Hoy     | Propone la acción y la ejecuta cuando la aprobás con 1 clic (con auditoría e idempotencia) | "creame el cliente Juan Pérez con celular 11-5555", "mové el turno de Martín a las 16h", cargar un gasto       |
| **Proactivo**           | ✅ Hoy     | Detecta oportunidades y te sugiere qué hacer                                               | "Martín te debe $12.000 hace 20 días", "el stock de shampoo está bajo", "5 clientes no vienen hace 30 días"    |
| **Autónomo por riesgo** | 🚧 Roadmap | Ejecutará solo las tareas de riesgo bajo; las de alto impacto seguirán pidiendo OK          | "Aumentá el precio del corte 12%"                                                                              |

**Capacidades IA ya integradas:** chat con contexto del negocio (Cloudflare Llama), sugerencias inteligentes, armado de presupuestos y parseo automático de reservas.

---

## 🧩 Módulos

| Módulo                       | Qué hace                                                                                                                        | Estado |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |:------:|
| **Agente IA**                | Chat con datos reales + acciones con aprobación + sugerencias proactivas                                                        | 🆕     |
| **Dashboard**                | Métricas en vivo, próximos turnos, alertas de deudores, stock bajo y vencimientos                                               | ✅      |
| **Turnos**                   | Agenda por día / semana / **visual por profesional**, bloqueos, lista de espera, **series recurrentes**, cobro rápido y estados | ✅      |
| **Clientes**                 | Alta, búsqueda instantánea, ficha con historial, etiquetas, cumpleaños, **importación masiva** y catálogo por rubro             | ✅      |
| **Servicios**                | Precios, duraciones y combos                                                                                                    | ✅      |
| **Cobros / Deudas / Ventas** | Cobro express, propinas, descuentos, **cuenta corriente con mora**, venta de productos con descuento de stock                   | ✅      |
| **Productos**                | Inventario con stock mínimo, alertas de reposición, **vencimientos** y movimientos (kardex)                                     | ✅      |
| **Pases de sesión**          | Venta de pases, saldo, vigencia y cobro de turnos con pase                                                                      | ✅      |
| **Fidelización**             | Puntos con tiers, tarjetas de sellos y membresías con check-in por QR                                                           | ✅      |
| **Gastos / Caja**            | Egresos (con recurrentes), apertura diaria y conteo real de caja                                                                | ✅      |
| **Presupuestos / Compras**   | Cotizaciones con estados y PDF · compras a proveedores con impacto en stock                                                     | ✅      |
| **Reportes / Panorama**      | Ingresos y egresos, comparativos, **comisiones por profesional**, heatmap y exportación CSV/PDF                                 | ✅      |
| **Mensajes y win-back**      | Recordatorios, reactivación de clientes inactivos y partes diarios automatizados                                                | ✅      |
| **Equipo**                   | Miembros con rol (Dueño · Admin · Empleado), color y **% de comisión**                                                          | ✅      |
| **Portal público**           | Reservas online por negocio, cuestionario pre-turno, confirmación/reagendado por link                                           | ✅      |
| **Panel admin**              | Crecimiento, actividad, negocios en riesgo y feedback (solo lecturas agregadas)                                                 | ✅      |

---

## 🧱 Stack

<div align="center">

[![Next.js](https://skillicons.dev/icons?i=nextjs)](https://nextjs.org/)
[![React](https://skillicons.dev/icons?i=react)](https://react.dev/)
[![Prisma](https://skillicons.dev/icons?i=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://skillicons.dev/icons?i=postgresql)](https://www.postgresql.org/)
[![CSS](https://skillicons.dev/icons?i=css)](https://developer.mozilla.org/es/docs/Web/CSS)
[![JavaScript](https://skillicons.dev/icons?i=javascript)](https://developer.mozilla.org/es/docs/Web/JavaScript)
[![Git](https://skillicons.dev/icons?i=git)](https://git-scm.com/)

</div>

| Capa               | Tecnología                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Frontend + Backend | **Next.js 16** (App Router, API Routes) y **React 19**                                         |
| Base de datos      | **PostgreSQL** en la nube (Neon/Supabase), vía Prisma                                          |
| ORM                | **Prisma 6**                                                                                   |
| Estilos            | **Vanilla CSS** con design tokens propios, **mobile-first**                                    |
| Estado / datos     | Server Components + fetch a `/api/...`                                                         |
| Auth               | Sesión propia con `bcryptjs` y `SESSION_SECRET` + Google OAuth                                 |
| Pagos              | **MercadoPago** (Checkout Pro) — cobro del plan y de turnos; webhook con firma e idempotencia. Suscripción recurrente: bloque de lanzamiento |
| IA                 | Cloudflare Llama (Cloudflare Workers AI)                                                       |
| Emails             | Resend (bienvenida, cobros, recordatorios)                                                     |

> Detalle técnico completo y verificado: `PROYECTO_RESUMEN.md`.

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
  subgraph UI["\n  UI · App Router  "]
    A1[Dashboard]
    A2[Turnos · Agenda]
    A3[Clientes · Cobros]
    A4[Agente IA]
  end
  UI -->|"fetch /api/…"| API[API Routes]
  API --> S[Validación · permisos · negocio activo]
  S --> IA[Agente IA · acciones con aprobación]
  IA --> P[(Prisma ORM)]
  P --> DB[(PostgreSQL)]
```

### 🔒 Multi-negocio y permisos

Cada cuenta puede tener **varios negocios** según su plan. Cada negocio tiene su propio rubro, configuración y sidebar, con **aislamiento total de datos** (`negocioId` como tenant en todas las consultas). Los **roles** (Dueño / Admin / Empleado) filtran módulos privados tanto en la interfaz como en el backend. El agente de IA opera **con las mismas reglas de permisos** y nunca ejecuta una acción de alto riesgo sin aprobación.

---

## 🚀 Puesta en marcha

### Requisitos

- **Node.js 20** o superior
- **npm**
- Una base PostgreSQL (Neon/Supabase) y las variables de `.env` (ver Configuración)

### Arrancar en 3 pasos

```bash
npm install
npm run db:push        # sincroniza el schema con la base de datos
npm run dev            # → http://localhost:3000
```

### Datos de demo (opcional)

```bash
npm run seed
```

Entrá con la cuenta de demostración (plan **Empresa**, incluye equipo, comisiones, deudas y fidelización):

| Rol       | Email                     | Password   |
| --------- | ------------------------- | ---------- |
| **Dueño** | `demo@ltmanager.com`      | `demo1234` |
| Empleado  | `juan@barberiademo.com`   | `demo1234` |
| Empleado  | `miguel@barberiademo.com` | `demo1234` |

---

## ⚙️ Configuración

Creá un archivo `.env` (o `.env.local`) en `lt-manager-app/`:

```env
SESSION_SECRET=una-cadena-larga-y-aleatoria
DATABASE_URL=postgresql://...            # pooler (la app)
DATABASE_URL_UNPOOLED=postgresql://...   # directa (migraciones/transacciones)
MERCADOPAGO_ACCESS_TOKEN=...
MERCADOPAGO_WEBHOOK_SECRET=...
CLOUDFLARE_API_TOKEN=...
CLOUDFLARE_ACCOUNT_ID=...
RESEND_API_KEY=...
RESEND_FROM=...
CRON_SECRET=...
APP_URL=http://localhost:3000
```

| Variable                              | ¿Obligatoria?          | Uso                                                    |
| ------------------------------------- |:----------------------:| ------------------------------------------------------ |
| `SESSION_SECRET`                      | En **producción**      | Firma las sesiones                                     |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Sí                  | Base PostgreSQL (app / migraciones)                    |
| `MERCADOPAGO_ACCESS_TOKEN`            | En **producción**      | Cobro real (sin token la app corre en modo desarrollo) |
| `CLOUDFLARE_API_TOKEN` / `ACCOUNT_ID` | Para usar el agente IA | Chat y acciones del asistente                          |

---

## 📜 Scripts

| Comando               | Descripción                               |
| --------------------- | ----------------------------------------- |
| `npm run dev`         | Servidor de desarrollo                    |
| `npm run build`       | Build de producción (lint + verificación) |
| `npm run start`       | Servidor de producción                    |
| `npm run lint`        | ESLint                                    |
| `npm run seed`        | Carga la demo con datos de ejemplo        |
| `npm run db:push`     | Sincroniza el schema con la base de datos |
| `npm run db:generate` | Genera el cliente Prisma                  |

> Migraciones versionadas (`prisma migrate`): todavía no incorporadas; hoy el schema se sincroniza con `db:push`. Es parte del bloque de lanzamiento.

---

## 📁 Estructura del proyecto

```text
lt-manager-app/
├─ prisma/
│  ├─ schema.prisma        # 43 modelos (usuarios, negocios, turnos, pagos, pases, …)
│  ├─ migrations/          # (migraciones versionadas — bloque de lanzamiento)
│  └─ seed.js              # demo re-ejecutable con datos de ejemplo
├─ src/
│  ├─ app/
│  │  ├─ (auth)/           # login · registro · plan
│  │  ├─ (negocio)/        # dashboard, turnos, clientes, cobros, … + /ia
│  │  ├─ (cliente)/        # portal del cliente (cuenta, reservas)
│  │  ├─ api/              # route handlers por módulo (aislamiento por negocio)
│  │  ├─ reservar/         # portal público de reservas
│  │  ├─ confirmar/        # confirmación de turnos por token
│  │  ├─ checkin/          # check-in de membresía por QR
│  │  └─ admin/            # panel de administración del SaaS
│  ├─ components/
│  │  ├─ ui/               # Button, Card, Input, Modal, PageHeader, …
│  │  ├─ agenda/           # AgendaTimeline (vista visual por profesional)
│  │  ├─ negocio/          # EquipoPanel, RiesgoPanel, BuzonAutomatico, …
│  │  └─ layout/           # Sidebar dinámica por rol
│  └─ lib/                 # prisma, auth, permisos, planes, mercadoPago, jobs, ia…
└─ public/                 # estáticos
```

---

## 🗺️ Roadmap (lo que viene)

**PASO 1 — Bloque de lanzamiento (cobrar de verdad):** ya definido en detalle. Incluye Postgres en la nube ✅ en curso, **fail-closed de producción**, **suscripción recurrente MercadoPago** con webhook firma+idempotencia y estados de gracia, cron de suscripciones, **prueba gratis de 14 días** y producción sana (rate limiting, Sentry, backups).

```text
MVP ✅                →   PASO 1 🔴 (antes de cobrar)     → Growth 🚧
Agenda · Clientes     →   Postgres en la nube             Recepcionista IA 24/7
Cobros · FIados       →   Suscripción recurrente MP       Analítica avanzada
Stock · Comisiones    →   Prueba gratis 14 días           Multi-negocio completo
Agente IA →           →   Pagos · Emails · Seguridad      PDFs · Videos
                        →   Máxima autonomía del agente
```

**Lo que el agente sumará:** cada vez más tareas pasan de "con aprobación" a "autónomo" a medida que el dueño confirma decisiones; la acción de alto impacto **siempre** conserva el visto bueno humano.

---

## 🤝 Contribuir

Proyecto educativo del equipo de **B&T Software**. Ideas, bugs y sugerencias son bienvenidas:

1. Hacé `fork` del repositorio.
2. Creá una rama: `git checkout -b feature/tu-idea`.
3. Corré `npm run lint` antes de enviar.
4. Enviá el Pull Request con una descripción clara del cambio.

---

## 📄 Licencia

© 2026 **B&T Software** — Todos los derechos reservados. Proyecto académico (TPI). El código fuente no está licenciado para uso comercial sin autorización previa.

---

<div align="center">

**B&T Manager** · Una forma más simple de administrar un negocio.



</div>