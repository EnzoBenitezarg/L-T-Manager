---
name: web-performance
description: Core Web Vitals (LCP/INP/CLS) and Next.js performance optimization for LT Manager. Covers next/image (priority, sizes, fill), next/font (already set up), client bundle reduction ('use client' islands, dynamic import), Prisma N+1 avoidance and query scoping, SSR/streaming, avoiding layout shift, light DOM, and measuring with build output/Lighthouse. Use when optimizing, reviewing, or debugging speed issues.
---

# Performance (Core Web Vitals) — LT Manager

Stack: Next.js 16 (Turbopack), React 19, Prisma + SQLite, client assets en el panel. Objetivos: LCP < 2.5s, INP < 200ms, CLS < 0.1 en el hardware del dueño (celular gama media + 4G).

## 1. LCP (carga)

- Imagen del hero al cargar UI pública: `next/image` con `priority` (preload) + `width/height` o `fill` + `sizes`. La imagen de marca en login/landing es el candidato típico.
- **Nada de `<img>`**: todo `next/image`. Arreglar los warnings existentes (NegociosHub, reservar/[negocioId]).
- `next/font` ya está configurado (Inter/Plus Jakarta/Baloo, auto-hosting, `display: swap`): no duplicar con `<link>` de Google Fonts. Ajustar `adjustFontFallback` si cambia jerarquía.
- No bloquear el primer pintado con fetch síncrono: Server Components renderizan con data de Prisma (rápido local), pero evitar `await` en cascada en layout raíz; subir datos a segmentos hojas.
- JS del panel: `dynamic(() => import(...))` para vistas pesadas (agenda full, charts, kardex) si no son primera pintura.

## 2. INP (interactividad)

- Componentes listos: no hacer trabajo pesado en `useEffect` al render inicial; `requestIdleCallback`/`defer` para lo no crítico.
- Evitar re-renders: `useCallback`/`useMemo` donde el árbol pesa (grillas de turnos, listas de clientes), `React.memo` en ítems de listas largas con props estables.
- Animaciones solo `transform/opacity` (ver `modern-css`); nunca animar layout durante input.
- Buttons con feedback inmediato (`:active`/skeleton) para que el usuario perciba respuesta < 100/200ms aunque la acción trate al server.
- Cero scroll listeners via `window.addEventListener('scroll')` (usar IntersectionObserver o librerías) para no jankear el panel en móvil.

## 3. CLS (estabilidad visual)

- Reservar espacio: imágenes con `width/height` (o `aspect-ratio` en CSS), tablas con `min-height` para loaders, skeletons con la forma final.
- `scrollbar-gutter: stable` en páginas con scroll para evitar el salto al aparecer la barra.
- No montar/desmontar bloques que cambian el alto de la página tras el `mount` sin reserva.
- Fonts swap ya manejan CLS del texto; no cambiar pesos en runtime.

## 4. Datos / queries (el cuello del panel)

- **N+1 es el peor enemigo**: una query con `include` bien acotado > N queries en loop. Revisar agenda (turnos+cliente+servicio+profesional), listas de clientes con deudas.
- `take`/`skip`/`orderBy` en listas; `count`/`groupBy` para resúmenes (dashboard) en vez de traer arrays y `.length`.
- Índices: ya hay `@@index` en las rutas calientes (negocioId, fecha). Si una query nueva filtra por otra columna en tablas grandes, sumar índice en el schema.
- Transacciones cortas (SQLite single-writer): no bloquear con mutaciones lentas.
- Cachear cálculos pesados repetidos (resumen diario) en variable por request o en memoria con TTL chico; evitar recalcular por cada fetch.

## 5. Cargas del cliente (bundle)

- Revisar `next build` output: ver paquetes grandes (`npx next-bundle-analyzer` si querés). MercadoPago/Resend/etc: **server-only** (cargar en server components y API, nunca en cliente).
- Mantener el `"use client"` lo más a la hoja posible (un import cliente contagia al árbol).
- Iconos: importar por nombre (`import { IconName }`) para tree-shaking, no `import * as lucide`.
- No cargar librerías de charts/pesadas arriba del fold si no aportan al primer contenido.

## 6. Medición

- `npm run build` (reportea tamaño por ruta). Lighthouse desktop+mobile sobre `/login` y `/dashboard`.
- `Data Saver`/`Slow 4G` en la práctica: las listas del panel deben sentir `< 1s`.
- Monitorizar en `metrics` de producción si hay analítica.

## 7. Checklist

- [ ] Sin `<img>` sin optimizar; LCP con `priority` + `sizes`.
- [ ] Sin N+1 en agenda/clientes/dashboard; `count/groupBy` para resúmenes.
- [ ] `"use client"` en hoja; pesados con `dynamic`; librerías server-only fuera del bundle cliente.
- [ ] Sin CLS por imágenes/fuentes/tablas cargadas.
- [ ] Interacciones percibidas < 200ms (feedback inmediato).
- [ ] Build pasando con tamaño razonable.