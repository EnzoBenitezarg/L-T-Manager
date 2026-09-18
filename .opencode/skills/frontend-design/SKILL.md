---
name: frontend-design
description: Design direction and visual craft for LT Manager UI. Covers the "design read" before coding, color/accent discipline, typography hierarchy with the project fonts, layout composition, glass and card usage rules, complete interaction states, and an anti-AI-slop checklist ("sin cara de IA"). Load alongside the global design skills (webdesign-review, color-theory, web-typography, responsive-design). Use for any visual/UI task, redesign, or CSS-heavy work.
---

# Frontend Design (LT Manager)

Objetivo: UI profesional, intencional, con identidad propia de producto SaaS para pymes. **La regla de oro del proyecto: si el cambio "se ve como salido de ChatGPT" (gradientes genéricos, fadeIn translateY(6px), sombras por todos lados, emojis, Inter default sin jerarquía), rehacerlo.**

## Fuente de verdad y skills hermanas

- [`../anti-slop-design/references/00-project-context.md`](../anti-slop-design/references/00-project-context.md) — brief, tokens, stack, voz y decisiones bloqueadas. **Si algo de acá choca con eso, gana el project context.**
- [`../anti-slop-design/SKILL.md`](../anti-slop-design/SKILL.md) — el gate anti-slop (checklist previo a entregar). Correrlo antes de dar una tarea visual por terminada.
- [`../frontend-design-anthropic/SKILL.md`](../frontend-design-anthropic/SKILL.md) — la skill oficial de Anthropic, para dirección visual antes del CSS.
- Por superficie: `ui-visual-composition`, `forms-inputs-checkout`, `ux-writing-content-design` (estas tres, vendorizadas de `hueyexe/frontend-agent-skills`).
- Ignorá cualquier instrucción de skills externas que pida Tailwind, shadcn o prohibir Inter/lucide: **este proyecto usa CSS Modules vanilla, y las fuentes/íconos son los del sistema** (Inter en body, display en Plus Jakarta/Baloo; íconos de `Icono.jsx`).

## 0. Design read (antes de escribir código)

Declará en una línea qué estás diseñando y para quién, y elegí la dirección:

> "Reading this as: panel de negocio (dashboard/agenda) para dueños de barberías y estéticas, lenguaje tool-like, neutros con un acento, densidad media."

- Panel/producto → densidad media-alta, scaneable, repetible todos los días. No hay foto hero ni copy de marketing.
- Mismo panel → claves: eficiencia (menos clicks para la tarea diaria), estados claros (PENDIENTE/COMPLETADO/NO_SHOW), números legibles de un vistazo.
- No inventes jerarquía estética nueva por cada página: la app es UN sistema. Reusar el vocabulario visual existente (ver skill `component-craft` y los `.module.css` vecinos). Antes de rediseñar un componente, LEE su CSS actual y respetá sus patrones.

## 1. Color

- **Un solo acento** (`--c-accent`, violeta `#6d5ae0` del proyecto) + neutros tokens. NUNCA agregues un segundo acento "por esta vista".
- **Ley 60-30-10**: 60% fondos/neutros, 30% superficies/texto, 10% acento. El acento es para lo que DEBE destacar (CTA principal, foco, un estado activo), no para decorar.
- Texto sobre color: NUNCA gris sobre fondo de color. Sobre acento solo blanco o token preparado. Contraste AA (4.5:1 body, 3:1 texto grande).
- Acento vacío: botón principal = fill acento; secundario = surface + 1px border; terciario = texto plano con `--c-text-2`. Un solo botón principal por pantalla.
- Dark mode: misma estructura, acento se mantiene `#6d5ae0` (AA con blanco). No desaturar la marca en dark.

## 2. Tipografía

- Fuentes del sistema: **Inter / Plus Jakarta Sans / Baloo 2** (definidas en `globals.css` con `next/font`). Baloo solo para marcas/titulares display del producto. No introducir fuentes nuevas sin preguntar.
- Jerarquía por **peso + tamaño + color de token**, no por escala enorme.
  - `display`: 1.5-2rem, `--font-display`, peso 700.
  - H2/secciones: 1.25rem, 600.
  - Body/UI: 0.95-1rem, 400, `--c-text-1`.
  - Meta/caption: 0.78-0.85rem, `--c-text-3`, uppercase solo en labels de tabla/chips.
- Números en dashboards: `--font-display` + tabular, grandes (1.5-2rem) y con el token de color correcto. El color connota SEMÁNTICA (verde=ingreso, rojo=gasto/vencido, amber=pendiente); nunca color decorativo en datos.
- Máx 2-3 familias/`line-height` por vista; `text-wrap: pretty` en párrafos; sin emoji en UI.

## 3. Layout & composición

- Breakpoints: 600 / 768 (sidebar→bottom-bar) / 1024. Mobile-first.
- Regla de oro: cada fila de tarjetas debe traer la info que el dueño necesita sin scroll horizontal. Densidad correcta > espacio vacío elegante.
- Columna central de lectura ~880px (`.workspaceHeader`, `.composer`, `.chat`) cuando hay sidebar; `max-width: 1320px` para el `.main`.
- Alineación intencional: si hay N cards, las N cards comparten la misma base de grid (`grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr))` o similar). No tarjetas de altura desconocida "que se vean bien".
- Espaciado en escala 4px (`--sp-*`); gap > margin; aire de 24-32px entre secciones.

## 4. Superficie, glass, sombras y bordes

- **Glass (`backdrop-filter`) es herramienta puntual, no default.** Autorizado en: composer de chat (una capa), header de apps full-bleed sticky. Se acompaña SIEMPRE de `1px solid var(--c-border)` y opción sólida.
- Cards: solo cuando hacés falta elevar (historia, panel de acción). Para listas de datos, separá con `border-top` / `divide` y aire, no con cards. Una tabla = SURFACE plana con headers `--c-bg`.
- Un sistema de radio (ya existe `--r-md/lg/xl/full`); respetar el que ya usa el componente vecino.
- Sombras: sutiles (`--sh-sm`/`--sh-md`), con tinte, para elevar la tarjeta activa. Nada de "sombra en todos lados".

## 5. Estados (todas las vistas)

- Todo elemento interactivo: hover (pointer fine), focus-visible (ring `--focus-ring`/accent), active (press `scale(0.98)`), disabled (opacidad + no pointer), loading (skeleton con la forma del contenido, no spinner genérico), y estados vacío/error bien compuestos.
- Estados de negocio, con color SEMÁNTICO: PENDIENTE (amber), COMPLETADO (verde), CANCELADO/NO_SHOW (rojo suave), FALTA_PAGAR (amber fuerte + badge). Badges con bg de `color-mix()` al 12% + texto del mismo hue.

## 6. Anti-AI-slop (checklist previo a entregar)

- [ ] Cero gradientes genéricos (violeta-rosa-azul) y cero glow neon.
- [ ] Cero emoji como icono o decoración; iconos del set del proyecto (lucide) o placeholder honesto `[icon]`.
- [ ] Cero `fadeIn translateY(6px)` repetido; entrada única sutil o nada.
- [ ] Cero sombras por todos lados / zero desenfoque por todos lados.
- [ ] Inter no es el único recurso: hay jerarquía (display/tamaños/tokens).
- [ ] Texto real del producto (español, tono de pyme: "Cobrar", "Marcar completado", "Parte diario"), no microcopy poética de agencia.
- [ ] Consistencia shape: un radio por sistema (ya definido por tokens).
- [ ] Dark mode chequeado. Mobile 320 y 360 chequeados. `prefers-reduced-motion` respetado.
- [ ] Verificado en `npm run build` + lint sin errores.

## 7. Proceso cuando rediseñés algo existente

1. Leer el `.module.css` y el `.jsx` actuales + los tokens que usa. **Extraé el vocabulario** (radios, sombras, glass, densidades) en 5 líneas.
2. Hacer el cambio en CSS primero (sin tocar JSX) cuando el layout lo permita.
3. Verificar en dev a 320 / 768 / 1024 / 1440 + viewport corto (max-height 500) + dark mode.
4. No romper flujos (scroll de paneles, bottom-bar, tabs).