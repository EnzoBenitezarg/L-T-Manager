---
name: nextjs-app-router
description: Next.js 16 App Router conventions for the LT Manager app (JavaScript, no TypeScript). Covers route groups and nested layouts, Server Components, the static `metadata` export, next/image and next/font, loading/error/not-found boundaries, API route handlers under src/app/api/** with role checks, server-side auth with cookies, redirect/revalidate semantics, and the build/lint workflow. IMPORTANT: this repo runs Next 16 which has breaking changes; before writing code read the relevant guide in `node_modules/next/dist/docs/`.
---

# Next.js 16 App Router (LT Manager)

**Advertencia previa**: el repo corre `next@16.3.3` (React 19). APIs y convenciones pueden diferir del training data. Antes de escribir código que toque rutas/API/metadata/optimización, leé la guía correspondiente en `node_modules/next/dist/docs/` (resuelta desde `lt-manager-app/`). Respetá deprecaciones. La regla la re-crea `next dev` en AGENTS.md; no la borres del diff.

## 1. Estructura

- Grupo de rutas: `(auth)` login/registro/reset, `(cliente)` cuenta, `(negocio)` todo el panel con layout de Sidebar.
- Layouts anidados por grupo: `layout.js` de `(negocio)` monta Sidebar + `.main` (con padding `--sp-8` desktop / `--sp-5 --sp-4` + `padding-bottom: 5.5rem` mobile para la bottom-bar). Respetar esas medidas al calcular alturas de paneles internos.
- API: `src/app/api/**/route.js` con `export async function GET/POST/PATCH/PUT/DELETE`.
- JSX plano `.jsx`; los módulos se llaman `page.js`/`layout.js`/`route.js`.

## 2. Server Components y server-side

- Todo por default Server (lee cookies, hace `prisma`...). `"use client"` solo en la hoja interactiva.
- `cookies()` para leer la cookie de sesión firmada (server-only). Auth en `src/lib/` — nunca exponer hash/secretos al cliente.
- `redirect('/login')` (o `redirect('/plan')`) en server cuando no hay sesión/plan; las rutas del panel responden 307 si están desprotegidas (comportamiento esperado).
- `request` revalidación en acciones de escritura: `router.refresh()` (cliente) o `revalidatePath()` (server) para que el server re-renderice tras un POST.

## 3. Metadata

- Usar `export const metadata = { title, description }` (o `generateMetadata`) por ruta — no `<title>` hardcodeado en JSX.
- `(cliente)`/`(negocio)` van con `robots: { index: false }` (paneles privados). El marketing/landing sí indexa.
- Og tags solo en rutas públicas relevantes (`/`, `/reservar/[negocioId]`).

## 4. Images y fonts

- **`next/image`**: `import Image from 'next/image'`; SIEMPRE `width`+`height` o `fill`+padre `position: relative`; `sizes` en grids; `priority` solo en el LCP. NUNCA `<img>` desnudo (lint warn).
- Remote sources (Google avatars): configurar `remotePatterns` en `next.config.mjs`.
- `next/font` ya está en `layout.js` (Inter / Plus Jakarta / Baloo). No duplicar cargas de Google Fonts con `<link>`.
- Fotos de negocio: `fill` + `sizes`, y placeholder.

## 5. API routes + autorización (regla dura)

- Cualquier ruta `app/api/**` con datos de negocio DEBE validar sesión + rol (NEGOCIO/EMPLEADO/CLIENTE) + **scoping por `negocioId` de la sesión/miembro** (nunca confiar en ids del body).
- Patrón: leer cookie → verificar firma → cargar `Miembro` del usuario → usar `miembro.negocioId` para filtrar todas las queries.
- Métodos no soportados → `405`. Body inválido → `400`. Recurso de otro negocio → `403` (no 404, no filtrar datos ajenos).
- Respuestas JSON con `{ error: "..." }` y `status` correspondiente; logs de auditoría para acciones sensibles.
- Validación SEMPRE server-side (browser es solo UX): `parseInt`, rangos, estados permitidos, monto ≥0.

## 6. Estados y boundaries

- `loading.js` y `error.js` (`"use client"` + `error/reset`) en segmentos que hacen fetch asíncrono; UX: skeleton con la forma, no spinner genérico.
- `not-found.js` para 404 con diseño del producto.
- Catch errors en API con `try/catch` → `500` JSON, nunca crash.

## 7. Data fetching / caching

- Server fetch de datos propios: consultas directas a Prisma (no `fetch` externo). Respetar cache de Next solo cuando hay red.
- Datos estáticos del marketing: prerender cadente con `revalidate`/ISR si aplica.
- No abuses de `dynamic` en páginas de panel: dejan de ser cacheables.

## 8. Build & lint

- `npm run build` corre type-check + lint; los warnings actuales (2× `<img>`, 1× exhaustive-deps) están anotados como baseline — arreglarlos con `next/image` y useCallback/deps, no silenciar.
- `npm run lint` = `eslint`. Cero errores al terminar.
- Smoke opcional: `Invoke-WebRequest -MaximumRedirection 0` → esperar 200 (público) o 307 (privado sin sesión).
- NUNCA romper el flujo auth/registro/reserva existente al tocar rutas.