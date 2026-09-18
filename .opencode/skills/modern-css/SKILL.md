---
name: modern-css
description: Modern CSS engineering for the LT Manager vanilla CSS Modules system. Covers design-token discipline, Flexbox vs Grid decisions, 4px spacing scale, container queries, oklch()/color-mix()/light-dark(), clamp() fluid type, dvh + safe-area, scroll-driven animations, prefers-reduced-motion, custom scrollbars, overscroll-behavior, and CSS Modules conventions. Use whenever writing, refactoring, or reviewing .module.css or design tokens.
---

# Modern CSS (LT Manager)

Stack: **vanilla CSS Modules** (`.module.css` co-located with `.jsx`), design tokens in `src/app/globals.css`, no Tailwind for UI styles. Mobile-first, accessibility-first.

## 1. Token discipline (non-negotiable)

- Solo tokens definidos en `globals.css`: `--c-*` (color), `--sp-*` (spacing), `--r-*` (radius), `--sh-*` (shadow), `--t-*` (duration/border), `--font*` (fonts). **Prohibido hardcodear hex/rgba en componentes.**
- Si necesitás un color nuevo, derivalo de tokens con `color-mix(in oklab, var(--c-accent) 12%, transparent)` o `oklch()`, nunca un huevo nuevo inventado.
- Dark mode: los tokens ya cambian bajo `:root[data-theme="dark"]`. NUNCA escribir colores por modo; usar un solo valor token. Para superficies que dependen del tema preferí `light-dark(var(--c-x), var(--c-y))` solo si hace falta, si no el token ya resuelve.
- Sombra con tinte: `box-shadow` con alpha sobre el color de fondo, no negro puro (`0 0 0 1px var(--c-border)`, `var(--sh-sm)`).

## 2. Layout: Flexbox vs Grid

| Necesidad | Usar |
|---|---|
| Distribución 1D (fila o columna simple), `gap` de control | Flexbox |
| Estructura 2D (filas Y columnas coordinadas), dashboards, kanban, paneles | Grid |
| Paneles con sidebar (chat IA, config, turnos) | Grid `grid-template-columns: clamp(220px, 24vw, 300px) minmax(0, 1fr)` |
| Serie de tarjetas responsivas | Grid `repeat(auto-fit, minmax(min(100%, 280px), 1fr))` |

- **NUNCA** porcentajes con flex-math (`width: calc(33% - 1rem)`). Usar Grid.
- Columna que scrollea: `minmax(0, 1fr)` + `min-height: 0` en el hijo + `overflow-y: auto` en el hijo. El clásico bug de scroll roto es un grid item sin `min-height: 0`.
- Página/panel full-height del layout: `height: calc(100dvh - 2 * var(--sp-8))` (desktop) o `calc(100dvh - var(--sp-5) - 5.5rem)` (mobile, bottom-bar). Siempre con fallback `100vh` antes del `100dvh`.
- `place-items: center` para centrar; `margin-inline: auto` + `max-width` + `width: 100%` para columnas de lectura (columna cómoda ~880px).

## 3. Spacing (4px scale)

- Espaciado SOLO con la escala: `--sp-1`=4px .. `--sp-8`=32px (y derivados). Sin números mágicos.
- Preferí `gap` en el contenedor antes que `margin` en cada hijo. `margin` solo para separar bloques, nunca para "arreglar" layout.
- Ritmo vertical consistente: un componente usa la misma `--sp-*` para padding interno en todos sus estados.

## 4. CSS moderno (usalo de verdad)

- **`clamp()`** para tipografía fluida: `font-size: clamp(1rem, 0.9rem + 0.5vw, 1.25rem)`.
- **`text-wrap: pretty`** en párrafos, `text-wrap: balance` en headers.
- **Container queries** para componentes que deben adaptarse a su contenedor: `.card { container-type: inline-size }` + `@container (min-width: ...)`. No todo requiere `@media` del viewport.
- **`oklch()` / `color-mix()` / `light-dark()`** en `globals.css` para derivar variantes armónicas (hover, bordes, glass) sin inventar hues.
- **`gap`** con Grid/Flex en ambos ejes (`row-gap`, `column-gap`).
- `:where()` / `:is()` para especificidad controlada.
- `@media (pointer: fine)` para hover en desktop, `touch-action` y targets ≥44px en mobile.
- `scrollbar-gutter: stable` para evitar el salto de layout con scrollbar.
- `overscroll-behavior: contain` en paneles que scrollean internos (chat, historial).

## 5. Viewport / móvil

- `100dvh` con fallback `100vh` (Safari). NUNCA `100vh` solo para secciones full-height.
- Safe areas: `padding: calc(var(--sp-3) + env(safe-area-inset-bottom) + env(keyboard-inset-height, 0))` en inputs/composer anclados al bottom.
- Keyboard mobile: usar `env(keyboard-inset-height)` en el composer para que no lo tape el teclado.
- Breakpoints del proyecto: 600 / 768 (sidebar→bottom-bar) / 1024. Definir SIEMPRE el fallback `<600px` en el mismo componente.

## 6. Motion

- Animá SOLO `transform` y `opacity`. Nunca `top/left/width/height`.
- Easing consistente: usá `var(--t-normal)` / `--t-fast` y `cubic-bezier(0.16, 1, 0.3, 1)`; una curva por proyecto.
- `transition: border-color var(--t-fast), box-shadow var(--t-fast)` en inputs/buttons + hover/focus.
- Presión táctil: `:active { transform: scale(0.98) }` / `translateY(1px)`.
- **`prefers-reduced-motion: reduce`**: desactivar/colapsar animaciones e infinitas. Siempre.
- `will-change` SOLO en lo que realmente anima; nunca en contenedores de scroll.
- Entry animations: máximo una sutil por vista; nada de `fadeIn translateY(6px)` repetido en cada card (se ve a IA).

## 7. CSS Modules conventions

- Un archivo `.module.css` por componente, mismo nombre base que el `.jsx`.
- Clases semánticas short: `page`, `chat`, `workspaceHeader`, `inputBox`. Evitar `wrapper-1`, `container-main`.
- El media query vive en el módulo del componente que toca (co-locación), no centralizado.
- Estados como clases adicionales: `.btn`, `.btnPrimary`, `.btnGhost`, `.isActive`, `.hasError`.
- `composes:` para reutilizar estilos base del módulo.
- NUNCA estilar por tag global desde un módulo (scoped); usar clases. Solo `globals.css` toca `body`/`a`/`button` base.
- Verificar dark + ambas resoluciones al terminar. No romper el scroll de paneles.

## 8. Checklist

- [ ] Solo tokens, cero hex hardcodeado en `.module.css`.
- [ ] Grid o Flex según 1D/2D; `minmax(0,1fr)` + `min-height:0` en paneles con scroll.
- [ ] Gap sobre margin; escala `--sp-*`; sin números mágicos.
- [ ] Alturas de paneles con `calc` contra paddings reales del layout + fallback `100vh` + `100dvh`.
- [ ] `prefers-reduced-motion` y `prefers-color-scheme` considerados.
- [ ] Mobile-first: fallback explícito <600px y <768px (bottom-bar).
- [ ] Dark mode se ve bien (tokens únicos, sin duplicar colores por modo).
- [ ] No se rompe el flujo de scroll existente (chat, tablas, historial).