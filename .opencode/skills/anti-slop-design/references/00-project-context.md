# Project Context — L&T Manager (public name: L&T Agendas)

> **READ FIRST, ALWAYS.** This file pins the brief so it stops being re-decided every session.
> It **overrides** any generic rule in this skill, in vendored skills (`frontend-design-anthropic`, `ui-visual-composition`, `forms-inputs-checkout`, `ux-writing-content-design`) or in `design-taste-frontend` that contradicts the project.
> If a rule here conflicts with a rule elsewhere, **this file wins**.

---

## The product

**One sentence, plain language, no buzzwords:**
"Ordena los turnos, los cobros y el stock de tu negocio chico, y dejá que tus clientes reserven solos online — sin sacarte de WhatsApp."

Two-sided product:
1. **App de gestión** para el negocio (turnos, clientes, cobros, caja, productos, gastos, ventas, reportes, equipo, IA).
2. **Portal público de reservas** para el cliente final.

**Core philosophy:** la app **NO reemplaza WhatsApp**. El negocio sigue hablando con sus clientes por WhatsApp; L&T ordena lo que pasa *detrás*.

> Naming note: repo y docs dicen **L&T Manager**; el título público de la landing dice **L&T Agendas**. Unificar antes de una campaña; por ahora, landing usa "L&T Agendas".

## Primary user

Two audiences — name both, but design for the one who pays.

- **Dueño/encargado de negocio chico argentino** (barbería, estética, gimnasio, almacén, comercio, farmacia, restaurante, lavandería, ferretería, verdulería, carnicería). 1–8 personas. Atiende el mostrador, maneja todo desde el celular, vive en WhatsApp, poco tiempo, **no técnico**, sensible al precio, desconfía del software contable complicado.
- **Cliente final que reserva**: entra desde un link de Instagram/WhatsApp en el celular, quiere reservar en **menos de 30 segundos**, sin crear cuenta ni bajar una app.

**Design for:** el dueño, parado, con una mano en el celular, en plena jornada, con señal mala.

## Emotional register — three words

**Ordenado. Cercano. Confiable.**

No "premium". No "futurista". No "disruptivo".

## What it must NOT look like

- **No un template SaaS yankee**: nada de dark hero con mesh gradient, badge-pill → H1 → subtítulo gris → dos botones centrados, tres feature cards idénticas con ícono arriba, glassmorphism decorativo.
- **No un clon de Stripe/Linear/Vercel.** El usuario es una barbería en Argentina, no un developer. El minimalismo frío de developer-tool no es el registro.
- **No corporativo-frío azul.** El acento violeta `#6d5ae0` es **de marca y se mantiene**. La profesionalidad se gana con **tipografía, layout, espaciado, motion y detalle**, NO cambiando el color.
- **No infantil ni emoji-coded.** Baloo 2 es **solo** el nombre de marca del portal de clientes; nunca en el panel.
- No stock-photos de gente sonriendo frente a notebooks, ni blobs 3D, ni ilustraciones genéricas de "equipo".
- No prometer lo que no existe (ver *Claims we cannot make yet*).

## Primary action

- **Landing:** "Empezá gratis" (crear cuenta / probar la demo). Secundaria: **"Reservar turno"** → portal público.
- **Panel:** **cobrar el turno del día**.

---

## Design system (LOCKED — do not re-decide)

Every value below lives in `lt-manager-app/src/app/globals.css`. **Never hardcode hex/rgba in components** — use the tokens.

### Typefaces

- **Display:** `Plus Jakarta Sans` (600–700) — `--font-display`. Para títulos, KPIs y números. Elegida porque tiene más carácter que Inter sin dejar de ser legible.
- **Body:** `Inter` (300–700) — `--font`. Labels, inputs, body, tablas.
  - **Regla de oro:** Inter **está permitido**, pero **nunca** es la única voz. Títulos y números SIEMPRE en la display face. El "tell" de IA no es Inter en body: es Inter en el H1 sin jerarquía.
- **Brand:** `Baloo 2` (600–800) — `--font-brand`. **Solo** el wordmark del portal de clientes.
- **Mono:** `--font-mono`.

### Color

- **Acción primaria:** `--c-accent` `#6d5ae0` (violeta de marca — **locked**), hover `--c-accent-hover` `#5a48c4`, tints `--c-accent-dim` `#e9e6fb`, `--c-accent-soft` `rgba(109,90,224,.12)`, `--c-accent-ink` `#5a48c4`, texto sobre acento `--c-on-accent` `#fff`.
- **Rampa neutra:** lavanda fría, **nunca gris/blanco puro**.
  `--c-bg` `#f6f5fb` · `--c-surface` `#fff` · `--c-surface-2` `#f2f0fc` · `--c-surface-3` `#e8e4fa` · `--c-surface-hover` `#eceaf7` · bordes `--c-border` `#e5e2f2` / `--c-border-2` `#efedf8` / `--c-border-strong` `#cfcae4`.
- **Texto:** `--c-text` `#201f2b` (principal), `--c-text-2` `#5f5c72` (secundario), `--c-text-3` `#67647a` (placeholder/meta).
- **Semánticos:** verde `--c-green` `#2f9e73` (completado/éxito) · amarillo `--c-yellow` `#c78a1f` (pendiente) · rojo `--c-red` `#c7443a` (error/peligro/cancelado) · navy `--c-navy` `#1d1b2e` (sidebar/bottom bar). Cada uno con `-dim` (fondo) y `-ink` (texto AA) o `-solid` (relleno con texto blanco).
- **WhatsApp de marca:** `--c-wa` `#25d366`.
- **Significado del acento:** acción primaria, nav activo, focus. **No decoración.**
- **Prohibido:** hex/rgba hardcodeados en componentes; y las bandas de color típicas de IA — indigo `#6366F1`, blue `#3B82F6`, purple `#8B5CF6`, teal-cyan `#06B6D4`. El violeta de marca es la excepción: es intencional y obligatorio.
- **Dark mode existe** (`:root[data-theme="dark"]`) — diseñar ambos, no "agregar dark mode después".

### Scales

- **Spacing:** base **4px** — `--sp-1`(4) → `--sp-12`(48). Nada fuera de la escala.
- **Type scale:** en `rem`, fija (no ratio). Body `0.875rem` / line-height `1.55`. Títulos `1.5rem` weight `650`.
- **Radii (cargan significado, no aplanar todo):** `--r-sm` 6 (rings/botones chicos) · `--r-md` 10 (botones/inputs/nav) · `--r-lg` 14 (cards/tabbar) · `--r-xl` 18 (modales/sheets) · `--r-full` 9999 (pills/badges).
- **Sombras:** con tinte lavanda, **nunca negro puro** — `--sh-xs` (reposo) · `--sh-sm` (hover) · `--sh-md` (con tinte acento, botón primario) · `--sh-lg` (modales). Usar con moderación.

### Motion

- **Duración:** `--t-fast` 120ms · `--t-normal` 220ms · `--t-slow` 350ms.
- **Easing:** `--ease` `cubic-bezier(0.4, 0, 0.2, 1)`.
- **Personalidad:** **snappy y sobrio**. El motion confirma una acción; nunca es decoración. Nada de `fadeIn translateY(6px)` en todo. Respetar `prefers-reduced-motion`.

### Stack

- **Framework:** Next.js 16 App Router + React 19 — **JavaScript, sin TypeScript**.
- **Estilos:** **vanilla CSS Modules** (`*.module.css`) + tokens en `src/app/globals.css`. **NO Tailwind, NO shadcn, NO CSS-in-JS.**
- **Componentes:** primitivos propios en `src/components/ui/` — `Button`, `Card`, `Input`, `Modal`, `Pill`, `StatCard`, `EmptyState`, `PageHeader`, `TabBar`, `SelectBusqueda`, `Sidebar`.
- **Íconos:** `Icono.jsx` (SVG inline, estilo lucide, ~50 íconos). No agregar una librería de íconos.
- **Fuentes:** `next/font/google` en `src/app/layout.js` (expone `--font-inter` / `--font-jakarta` / `--font-baloo`).
- **Server Components** por defecto; `"use client"` solo en la hoja, cuando hay estado/eventos.
- **Layout responsive:** sidebar 220px → colapsa a 64px (769–1100px) → **bottom tab bar < 768px**. Mobile-first.

### Skills that govern this repo (load in this order)

1. `anti-slop-design` (+ **este** `00-project-context.md`) — dirección y gate anti-slop.
2. `frontend-design` (propia) y `frontend-design-anthropic` — dirección visual antes del CSS.
3. `modern-css` — ingeniería de CSS Modules y tokens.
4. `modern-uix-laws` / `component-craft` — UX y componentes.
5. Por superficie: `ui-visual-composition` (visual), `forms-inputs-checkout` (login/registro/plan/legales), `ux-writing-content-design` (copy).
6. `web-performance`, `web-security`, `nextjs-app-router`, `lt-prisma-sqlite` — según toque.

---

## Voice

**We sound like:** un vecino que sabe de negocios y no te vende humo. Directo, en voseo, concreto, sin anglicismos. Habla de "turnos", "cobros", "la caja", "el local".

**Idioma:** español rioplatense, **voseo** ("reservá", "cobrá", "tu negocio", "empezá"). Inglés solo en identificadores de código.

**We never say:** "Elevá tu workflow", "Desbloqueá el poder de...", "Potenciá tu negocio", "Solución integral", "Impulsá tu crecimiento", "Optimizá tus procesos", "Seamlessly", "Next-gen", "todo en uno" sin decir qué. Nada de buzzwords ni de traducir literal del inglés.

**Terms of art we DO use** (vocabulario del rubro, no jerga): turno, seña, deudor, cuenta corriente, caja, stock, rubro, ficha, profesional, comisión, recordatorio, gift card, presupuesto, kardex.

**CTAs:** verbos concretos — "Empezá gratis", "Reservar turno", "Cobrar", "Crear negocio", "Ver la demo". Nunca "Comenzar", "Descubrir más", "Explorar".

---

## Claims we can actually make

Solo números verificables. Actualizarlos; no redondear hacia arriba.

- Plan **Starter gratuito** (1 negocio).
- Planes pagos: **PYME $9.990/mes** (3 negocios) · **Empresa $19.990/mes** (5 negocios). *(Verificar precio vigente antes de publicar.)*
- **11 rubros** soportados.
- La app ordena agenda, cobros, caja, stock y reportes en un solo lugar.

## Claims we cannot make yet

Anotadas para que nadie las invente bajo presión de entrega:

- **No** somos "los #1 de Argentina", **no** tenemos "X mil negocios", **no** hay testimonios reales todavía → **no inventar logos de clientes, testimonios ni contadores**.
- **MercadoPago NO está cableado**: `planConfirmado` es decorativo. **No prometer cobro automático con tarjeta** ni "pagos integrados" en la landing/plan.
- **No hay app nativa** iOS/Android. Es web (mobile-first / PWA a lo sumo).
- **No** prometer integraciones que no existen (facturación AFIP, contabilidad, etc.).
- **No** prometer IA que "hace todo sola": el asistente sugiere y responde; el negocio decide.

---

## Standing decisions

| Decision | Rationale | Date |
|---|---|---|
| Mantener el violeta `#6d5ae0` | Reconocimiento de marca; el profesionalismo se gana con tipo/layout/motion, no cambiando el color | 2026-09 |
| Vanilla CSS Modules + tokens, sin Tailwind | Sistema existente y funcional; evitar reescritura | continuo |
| Inter permitido en body, nunca como única voz | Las fuentes del proyecto están fijadas; la regla anti-Inter aplica solo a titulares | 2026-09 |
| Mobile-first; sidebar → bottom bar < 768px | El dueño trabaja desde el celular | continuo |
| Complemento de WhatsApp, no reemplazo | Filosofía central del producto | continuo |
| Copy en español rioplatense (voseo) | Audiencia: pymes argentinas | continuo |

## Known debt

Slop ya identificado y todavía no corregido. **No imitarlo; no agregarle.**

| Where | What | Priority |
|---|---|---|
| `src/app/page.js` (landing) | El hero/las features pueden leerse como SaaS genérico; faltan screenshots reales del producto en vez de bloques abstractos; revisar filas de 3 cards | alta |
| `(auth)/login`, `registro`, `plan` | Card centrada sobre gradiente radial genérico; falta jerarquía tipográfica y una razón real para confiar | media |
| `legal/*` (privacidad, términos, cookies, seguridad) | Texto largo: ajustar medida (line-length), ritmo y jerarquía para lectura | baja |
| Formularios | Parte del copy de error es genérico; alinear con la voz | media |
| Dark mode | Existen tokens, pero no todas las pantallas se auditaron en oscuro | media |
