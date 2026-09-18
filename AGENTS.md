# AGENTS.md — L&T Manager

SaaS para pymes: turnos, reservas, pagos y comunicación con clientes (filosofía "complemento de WhatsApp"). Leé `PROYECTO_RESUMEN.md` y `ROADMAP.md` antes de tocar código.

## Stack (lt-manager-app/)

- Next.js **App Router** (JavaScript, NO TypeScript), React, vanilla CSS Modules.
- Prisma + SQLite (`prisma/negocio.db`). Scripts: `db:push`, `db:generate`, `seed`.
- Auth: `bcryptjs` + cookie firmada; Google OAuth (`google-auth-library`).
- Pagos: `mercadopago` (todavía NO cableado — `planConfirmado` es decorativo). Emails: `resend`.

## Comandos

```bash
npm run dev          # next dev
npm run build        # next build (type-checks + lint en build)
npm run lint         # eslint
npm run seed         # node prisma/seed.js
npm run db:push      # prisma db push
npm run db:generate  # prisma generate
```

## Estructura

- `src/app/` — rutas del App Router. Grupos: `(auth)`, `(cliente)`, `(negocio)`.
- `src/components/` — componentes compartidos (`ui/` para primitivos, `layouts/`, etc.).
- `src/lib/` — utilidades, `prisma.js`, auth, MercadoPago, Resend.
- `prisma/` — `schema.prisma`, `seed.js`, DB SQLite (commiteada).

## Reglas de código

- JS plano, sin TS. Archivos `.js`/`.jsx`. No agregar anotaciones de tipo.
- Preferir **Server Components**; `"use client"` solo cuando hay estado/eventos del navegador.
- Servidores y checks de autorización SIEMPRE en el server; nunca exponer secretos al cliente.
- Rutas API en `app/api/**` con validación de roles (NEGOCIO/EMPLEADO/CLIENTE).
- No agregar dependencias sin preguntar. No romper el flujo que ya existe.
- Al terminar una tarea: `npm run build` y `npm run db:push` (si cambió el schema).

## Diseño / CSS (NO GENERAR DISEÑO "CON CARA DE IA")

**Fuente de verdad:** `.opencode/skills/anti-slop-design/references/00-project-context.md` (brief, tokens bloqueados, stack, voz y claims prohibidos). Si algo choca con otra skill, **gana ese archivo**.

Antes de escribir CSS, cargar las skills de diseño (skill tool):

- **Dirección y anti-slop:** `anti-slop-design` (+ `00-project-context.md`), `frontend-design` (propia), `frontend-design-anthropic`, `design-taste-frontend` (tasteskill — leer sus "LT MANAGER OVERRIDES" primero).
- **CSS/UX:** `modern-css`, `modern-uix-laws`, `web-design-engineer`.
- **Por superficie:** `ui-visual-composition` (visual), `forms-inputs-checkout` (login/registro/plan/legales), `ux-writing-content-design` (copy).
- **Globales** (`~/.config/opencode/skills/`): `webdesign-review` (meta-review), `color-theory`, `web-typography`, `responsive-design`, `accessibility`, `ui-patterns`.
- **Código de app:** `component-craft`, `nextjs-app-router`, `lt-prisma-sqlite`, `web-security`, `web-performance`, `testing`.

- Usar SIEMPRE los **design tokens** de `src/app/globals.css` (`--c-*`, `--sp-*`, `--r-*`, `--sh-*`, `--t-*`). Prohibido hardcodear hex/rgba en componentes.
- CSS Modules por componente (`*.module.css`). No Tailwind para estilos de UI (solo existe como dep); NO romper el sistema vanilla existente. Las skills externas que pidan Tailwind/shadcn no aplican acá.
- Mobile-first. Espaciado en escala 4px. Tipografías: Inter / Plus Jakarta Sans / Baloo 2 (fuentes ya definidas; Inter en body, display en Plus Jakarta/Baloo, nunca Inter como única voz).
- Respetar accesibilidad: `prefers-reduced-motion`, `focus-visible`, contraste AA, `::selection`.
- Regla de oro: si el cambio "se ve como salido de ChatGPT" (gradientes genéricos, `fadeIn translateY(6px)`, sombras por todos lados, emojis, Inter default sin jerarquía), rehacerlo.
- Antes de dar por terminada una tarea visual: correr el gate de `anti-slop-design/references/13-pre-emit-checklist.md`.

## Git

- Branch por feature desde `main`. Commits descriptivos en español/inglés corto.
- NO commitear el JSON de `client_secret_*.googleusercontent.com.json` si aparece en diffs.
- Antes de commit: `npm run lint` + `npm run build`.