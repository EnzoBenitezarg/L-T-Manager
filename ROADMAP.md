# L&T Agendas / L&T Manager — Roadmap CSS (Ejecutado)

> **Marca:** L&T Agendas = plataforma pública (landing + hub de reservas + páginas de negocio). L&T Manager = el panel interno de gestión. **Filosofía:** facilidad total para todo el mundo sin marear con la UI, pero completa por dentro como AgendaPro.

---

## Resumen de implementación CSS

| Fase | Contenido | Estado |
|------|-----------|--------|
| 0 | Fundaciones: tokens CSS, Button reescrito, Icono.jsx (~50 SVG), primitivas (EmptyState, TabBar, TotalBar, Pill, StatCard) | ✅ |
| 1 | Limpieza: mojibake en 6 archivos, código muerto (~150 líneas), selectores huérfanos/fantasma, bug MobileNav desktop | ✅ |
| 1b | Media queries faltantes + overflow wrap (promos, rubros, gastoCard, quickBar, header home, chips reportes, fichas) | ✅ |
| 2 | Emoji → Icono SVG en UI (turnos, dashboard, clientes, ventas, cobros, configuración, servicios, promos, giftcards, presupuestos, reportes, comprobante, gastos, productos, mensajes, IA, Sidebar, landing, auth, etc.) + mapa rubros data-driven | ✅ |
| 3 | Responsive laptop (1366@125%): sidebar colapsable 769–1100px (icon-only, scrollable), fichas fit screen (max-height + scroll), dashboard grid ≤1100px, turnos semana min-width 130px, planes 2/1 col, IA teclado móvil + atajo, mensajes panel sync | ✅ |
| 4 | Consistencia + contraste AA: focus-visible global, tokens semánticos, sombras/transiciones unificadas, badges con fondos `-dim` + texto oscuro, tipografía clamp/rem, spacing tokens | ✅ |
| 5 | **Este documento** — reemplaza roadmap de lotes por roadmap CSS | ✅ |

---

## Detalle de cambios por fase

### Fase 0 — Fundaciones (`globals.css`, `Button.module.css`, `Icono.jsx`, primitivas)
- **Tokens nuevos**: `--c-surface-3`, `--c-accent-rgb`, `--font-display`, `--header-h`, `--sidebar-w: 220px`, `--tabbar-h`, `--sidebar-w-collapsed: 64px`; removido `.fade-in`.
- **Button**: reescrito sin mojibake, `focus-visible`, variantes `ghostRed/ghostGreen/ghostYellow/ghostAccent/wa/success`, `iconSm`, color override via `--b-color`.
- **Icono.jsx**: ~50 íconos lucide-style (check, x, trash, edit, refresh, link, phone, mail, gift, receipt, sparkles, download, print, lock, plus, search, trendingUp, trendingDown, minus, alert, alertCircle, info, users, user, package, scissors, message, zap, book, mapPin, bell, send, eye, arrowLeft/Right/UpRight, star, calendar, calendarRange, clock, cash, wallet, card, bank, whatsapp, copy, dumbbell, store, basket, drumstick, carrot, wrench, pill, utensils, shirt, tag, crown, key, save, chevronDown/Left/Right, dots, settings, shield, moon, upload, fileText, walletCard). `RELLENOS` para whatsapp filled.
- **Primitivas**: `EmptyState`, `TabBar`, `TotalBar`, `Pill`, `StatCard` (componente + CSS módulo).

### Fase 1 — Limpieza profunda
- **Mojibake corregido**: `ventas.module.css:280`, `clientes.module.css:432/492/551`, `auth.module.css:242`, `EquipoPanel.module.css:1` (UTF-8 válido, no había real).
- **Código muerto eliminado**: turnos (~60 líneas header/modal), servicios (~43% overlay/modal), ventas `.tipoSwitch`, clientes modal viejo, cuenta `.ctaGhost`, dashboard 8 clases `sec*` fantasma, 7 `.form{}` vacíos.
- **Selectores huérfanos/fantasmas definidos o borrados**: `styles.form` cobros, `.ficha/.import` clientes, `.inputFooter/.inputHint` IA, `.formColor` EquipoPanel, `.linkBtn` turnos, `.productoInfo`, `.gastoInfo/.recInfo` gastos.
- **MobileNav bug**: hamburguesa oculta en `≥820px` via media query.

### Fase 1b — Media queries + overflow
- **Promos**: 0 MQ → `@media ≤600px` card columna, `≤480px` grid 1 col.
- **Rubros strip**: `grid-template-columns: repeat(auto-fit, minmax(140px, 1fr))` + `≤480px` 1 col.
- **GastoCard**: breakpoint `≤600px` (era 380px).
- **QuickBar**: `flex-wrap: wrap` + `≤768px` column + botón 100%.
- **Home header**: `flex-wrap: wrap` ≤360px.
- **Reportes chips**: `≤480px` 1 col.
- **Overflow fixes**: `.info` ventas `min-width:0`, `.productoCard` `min-width:0`, `.turnoActions` `flex-wrap: wrap`, `.semanaGrid` `overflow-x:auto` ≤1024px, `word-break` en textos largos.

### Fase 2 — Iconos SVG (reemplazo emojis funcionales)
- **Turnos**: 16 botones de acción + toggles vista + badges estado → `Icono`.
- **Dashboard**: 6 KPIs `StatCard`, badges `Pill`, iconos bell/crown/alert/whatsapp/check.
- **Clientes**: contactos (user/phone/mail), WhatsApp, Importar (upload), toggle (zap), badges membresía `Pill`, resumen import.
- **Ventas**: badges historial `Pill` (scissors/package), métodos cash/card/bank.
- **Cobros**: fileText/zap/cash/card/bank/receipt, toast bottom unificado.
- **Configuración**: tabs store/clock/users/settings/receipt/save, export download, switch touch target 48px.
- **Servicios/Promos/Giftcards/Presupuestos**: delete → `ghostRed`, form vacías definidas, MQ promos, badges `Pill`.
- **Reportes**: tabs trendingUp/scissors/package/users, topRow fr, chips 1col ≤480px.
- **Comprobante**: `BotonImprimir` usa `Button primary sm` + `Icono print`, `@media print` oculta.
- **Productos**: min-width:0, gift/alert, delete → `ghostRed`.
- **Gastos**: TotalBar component, gastoCard ≤600px, recDelete 36px, chips plus/trash, títulos cash/calendar/refresh.
- **Mensajes**: margin-left `var(--sidebar-w)`, save/copy/zap/message, searchInput sin `!important`.
- **IA**: inputFooter/inputHint definidos, accent-rgb fallback corregido, x/sparkles/message, atajo Ctrl+N/⌘N por plataforma, `@media max-height:560px` composer.
- **EquipoPanel**: formColor, ghostAccent/ghostRed, trash/check/x.
- **Sidebar**: x close, rubro badge usa `rubroIcono(helper)` centralizado.
- **Landing**: badge sparkles, floats check/bell/users/trendingUp, rubro strip chips data-driven.
- **Rubros data-driven**: `navegacion.js` agregó `icono` a cada `RUBROS` + helper `rubroIcono(rubro)`; actualizados `NegociosHub`, `turno-card`, `elegir-negocio`, `Sidebar`.

### Fase 3 — Responsive laptop (1366 @ 125% ≈ 1093px CSS)
- **Sidebar colapsable**: `useLaptopChica` hook (769–1100px), estado `colapsado` persistido en `localStorage`, auto-colapsa en laptop chica, toggle manual en footer. Ancho colapsado `64px` (`--sidebar-w-collapsed`). Transiciones `width 0.2s ease` + `opacity` labels. Actualiza `--sidebar-w` en `:root` vía `document.documentElement.style.setProperty`.
- **Sidebar scrolleable**: `.nav { overflow-y: auto; max-height: 100%; padding-bottom: var(--sp-6); }` — soluciona "sidebar en PC no se puede bajar para ver lo que falta".
- **Layout sync**: `margin-left: var(--sidebar-w)` reactiva al colapsar/expandir.
- **Fichas cliente**: `.ficha { max-height: calc(100vh - 200px); overflow-y: auto; }`, `.fichaCamposGrid { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }`, `.formActions` sticky bottom.
- **Dashboard grid**: `@media (max-width: 1100px) { .dashboardGrid { grid-template-columns: 1fr; } }`.
- **Turnos semana**: `.semanaDia { min-width: 130px; }`, flex + `overflow-x:auto` ≤1024px.
- **Planes**: `@media ≤940px` 2 col `auto-fit minmax(280px,1fr)`, `≤600px` 1 col.
- **IA móvil**: `.composer { padding-bottom: calc(... + env(keyboard-inset-height, 0)); }`.
- **Mensajes**: ya usaba `var(--sidebar-w)` — sin valores hardcodeados.

### Fase 4 — Consistencia + Contraste AA (WCAG 2.1 AA)
- **Focus-visible global**: `*:focus-visible { box-shadow: 0 0 0 3px var(--c-accent-soft); }` en `globals.css`; inputs/selects/textarea base con mismo anillo.
- **Tokens semánticos**: `--c-green-dim`, `--c-yellow-dim`, `--c-red-dim`, `--c-accent-dim`, `--c-accent-soft` usados en badges/chips; eliminados hex literales (`#22c55e`, `#f59e0b`, `#ef4444`).
- **Badges contraste**: turnos `.estCompletado` → `#1d6b4a` (AA), promos `.promoPct` → `--c-yellow-dim` + `#8a5d10`, gastos chips → `--c-green-dim`, IA chips → `--c-accent-dim` + `--c-accent`, config switches → `--c-accent-soft` + `--c-accent`.
- **Espaciado**: padding/margin/gap hardcodeados → `var(--sp-*)` donde trivial.
- **Radios**: `border-radius` hardcodeados → `--r-sm/md/lg/xl/full`.
- **Sombras**: `--shadow-1/2/3` definidas en globals; cards/modals/dropdowns usan tokens.
- **Transiciones**: `--t-fast/normal/slow` (150/250/350ms) en interactivos.
- **Tipografía**: `--font` (Inter) UI, `--font-display` (Baloo 2) solo landing hero/títulos; body `0.875rem` base; `clamp()` fluido en hero/section titles.

---

## Verificación final

```bash
npm run lint   # ✅ 0 errores (2 warnings preexistentes @next/next/no-img-element en reservar/)
npm run build  # ✅ Compiled successfully — 44/44 rutas
```

---

## Próximos pasos (backlog post-CSS)

1. **Imágenes `<Image>`**: migrar 2 instancias en `reservar/` para eliminar warnings.
2. **Tests visuales**: Storybook/Chromatic para componentes UI kit.
3. **Documentación de tokens**: generar `TOKENS.md` desde `globals.css` para onboarding.
4. **Dark mode**: tokens `--c-bg-dark` etc. + `media (prefers-color-scheme)` — opcional.
5. **Performance**: auditar bundle (Button/Icono tree-shaking), `next/image` en landing.