---
name: component-craft
description: React/JSX conventions for LT Manager (JavaScript, no TypeScript). Covers Server vs Client Components ('use client' at leaf), CSS Modules per component, hooks discipline (useState/useEffect deps + cleanup, no effects for derived state), controlled forms and inputs, events and delegation, reusable UI primitives, data fetching, and code-splitting. Use when creating or refactoring components in src/components or app pages.
---

# Component Craft (React 19 / Next 16 App Router)

Stack: JavaScript plano (sin TS), Server Components por default, CSS Modules. Regla: **Server Components por defecto; `"use client"` solo en la hoja donde hay estado/eventos.**

## 1. Server vs Client

- Server Component: puede hacer `await prisma...`, `cookies()`, `redirect()`, leer params/searchParams. Sin hooks, sin eventos.
- Un componente que solo muestra datos → Server. Un botón/input/tabs/gesto → Client (hoja).
- Cliente importa data: el Server le pasa `props` ya resueltos. Cero fetch en el cliente si el server ya resolvió los datos.
- Evitar "cliente por contagio": si importás un componente `"use client"` desde un Server, TODO el árbol de ese componente pasa a cliente. Aislá los islotes interactivos.
- No mezclar lógica de datos en componentes presentacionales: hooks de fetch/acciones en la página o en hooks dedicados (`src/lib`).

## 2. Hooks discipline

- `useState` para estado local de UI (abrir modal, valor de input, tab activo).
- `useEffect` SOLO para sincronizar con el exterior (escuchar, timers, sync con localStorage), con dep array correcto y cleanup (clearTimeout, removeEventListener). NUNCA para estado derivado → usar cálculo en render o `useMemo`.
- En Client pages: evitar "flash" en la carga, sincronizar props→estado con el patrón `useState(initial)` + `useEffect(() => setState(...), [deps])` SOLO cuando el server re-renderiza (ej: prop cambia tras router.refresh); si no, `key` de React para resetear.
- `useCallback`/`useMemo` con sentido (que pasan a memo/children), no defensivos.
- Linter: respetar `react-hooks/exhaustive-deps` — los warnings de deps se resuelven, no se silencian (salvo casos documentados).

## 3. Estado y eventos

- Formularios controlados: state + `onChange`; `onSubmit` con `preventDefault`. Submit deshabilitado mientras `loading`.
- Acciones de datos (cobrar, guardar, cancelar): `fetch` a `/api/...` con `method` correcto, manejo de error en `try/catch`, y `router.refresh()` (o revalidate de path) tras éxito para que el Server re-renderice.
- Event delegation para listas largas: un handler por contenedor con `data-*` en cada ítem, no mil `onClick`.
- Botones dentro de formularios: `type="button"` salvo el submit; `disabled` mientras carga.
- Íconos: usar el set existente del proyecto (lucide); nunca emoji. Nombres y props consistentes con los componentes `ui/`.

## 4. Componentes y props

- Primitivos en `src/components/ui/` (Button, Modal, Badge, Input, Skeleton...) con un `.module.css` propio; NUNCA styles inline.
- Props con defaults sensatos (`className` merge, `size/variant` con tokens ya existentes). Si el componente ya existe, REUSARLO antes de crear otro.
- Nombres de prop verbales y explícitos: `onCobrar`, `disabled`, `isOpen`, `variant`.
- No pases props ajenos (que no sean del sistema) directamente al DOM nativo; filtrá los que te pertenecen antes de spreadear.
- Tamaño: si un componente rénderiza muchos ítems, memoizar el ítem (`React.memo`) con props por valor (función estable con useCallback).

## 5. Accesibilidad en JSX

- `<button>` para todo lo clickeable (nunca `<div onClick>`): gratis focus + Enter/Espacio.
- Iconos solos → `aria-label`. Modales → `role="dialog"` + `aria-modal` + cerrar con Escape + focus trap (existe el patrón en `ui/Modal`; no reescribir).
- Links internos con `<Link>` (prefetch). Links externos `target="_blank" rel="noreferrer"`.
- Form: `<label htmlFor>` vinculado, errores con `aria-describedby`, `aria-invalid` en el input.
- Esconder decorativo con `aria-hidden`.

## 6. Datos

- Preferir pasar datos como props desde Server; si el Componente Cliente necesita datos, cargar en la página Server y pasarlos.
- Queries: siempre acotadas (`select`/`include`), con `skip`/`take` para listas, nunca traer todo el modelo (ver skill `lt-prisma-sqlite`).
- Errores de fetch: estado `error` visible + opción reintentar; nunca `catch` silencioso.

## 7. División / performance al nivel componente

- `dynamic(() => import(...), { ssr: false })` para mapas/pesados que no deben SSR o no hacen falta en el primer pintado.
- `next/image` con `fill`/`width height` y `sizes`, nunca `<img>` (los warnings de lint marcan los existentes).
- No kilometre el estado global: contexto solo para tema/localización que lo pide.

## 8. Checklist

- [ ] `"use client"` solo en la hoja interactiva; Server deja de serlo sin motivo.
- [ ] Sin `useEffect` para derivar datos; deps correctas + cleanup.
- [ ] Formularios con submit controlado y botón disabled mientras carga.
- [ ] `<button>`/`<a>` correctos; aria en icon-only; foco visible.
- [ ] `next/image` (no `<img>`), tamaño de `import dynamic` donde pesa.
- [ ] Reuso de primitivos `ui/`; cero estilos inline.
- [ ] Lint + build pasan.