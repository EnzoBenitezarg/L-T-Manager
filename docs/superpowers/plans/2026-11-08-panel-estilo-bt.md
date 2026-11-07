# Fase única — Llevar el estilo B&T a todo el panel

**Objetivo:** que el panel se sienta parte de la misma marca que la landing y las pantallas de acceso,
sin rehacer componentes ni romper nada: el 80 % del cambio es de tokens y CSS, el 20 % son ajustes de
estructura donde hoy hay incomodidad real.

**Regla de oro:** no se toca el HTML salvo que arregle un problema de uso. Nada de reescribir pantallas
para "modernizar". Si un problema se resuelve con una variable o una regla, se resuelve ahí.

---

## 1. Diagnóstico del punto de partida

Lo que ya funciona y **se conserva tal cual**: la sidebar con sus cuatro grupos, el command palette,
los gráficos de recharts, las tablas y listas, los modales, el sistema de toasts, la paleta de estados
(verde/rojo/amarillo) y el agente Milo con su burbuja y su ejecutor.

Lo que hoy no se siente parte de la marca:

- El panel vive en lavanda grisácea (`--c-bg: #f6f5fb`) con sombras violetas; la landing y el login
  viven en papel cálido (`#fbfaf6`) sin sombras. Son dos productos distintos a la vista.
- La tipografía de títulos del panel es Jakarta; en la marca es **Baloo 2**, redondeada.
- Los radios son 6/10/14; la marca usa 12/16 y píldoras.
- Hay densidad dispar: algunas pantallas respiran y otras aprietan filas a 6 px.
- Milo flota como una capa aparte: su look no comparte radios, sombras ni tipografía con el resto.

---

## 2. Qué hacen los competidores (y qué copiamos)

Revisé cómo resuelven la comodidad Booksy, Fresha, Vagaro, Blyssbook y Tiska. Patrones que se repiten y
nos sirven:

| Patrón que usan | Qué copiamos |
|---|---|
| Acción principal siempre visible ("Nuevo turno") arriba a la derecha | Barra de página con acción primaria pegajosa |
| Calendario primero, con fila de KPIs arriba | Resumen compacto encima de la agenda, no en otra pantalla |
| Ficha del cliente en panel lateral, sin salir de la lista | Convertir el modal de ficha en drawer lateral en desktop |
| Búsqueda global con atajo | Ya tenemos ⌘K; se le da jerarquía visual |
| Acciones rápidas por fila (cobrar, WhatsApp) | Iconos de acción a la derecha de cada fila, siempre en el mismo orden |
| Estados vacíos con una sola salida | Un CTA por vacío, nunca dos |
| Densidad cómoda en notebook chica | Breakpoint propio a 1280 px con espaciado reducido, no tipografía más chica |
| Servicios y precios a un click desde la agenda | Atajo "cobrar" en la tarjeta del turno (ya existe, se hace visible) |

Lo que **no** copiamos: onboarding de varias pantallas, upsells dentro del panel y métricas de vanidad.

---

## 3. El sistema: tokens nuevos

Se cambian solo en `src/app/globals.css`. Todo componente que ya usa variables se actualiza solo.

### 3.1 Modo claro (nuevo por defecto del panel)

| Token | Valor | Rol |
|---|---|---|
| `--c-bg` | `#fbfaf6` | papel cálido |
| `--c-surface` | `#ffffff` | tarjetas |
| `--c-surface-2` | `#f1efe9` | bandas y filas alternas |
| `--c-surface-3` | `#e8e5db` | chips |
| `--c-text` | `#17160f` | tinta |
| `--c-text-2` | `#5c5a52` | secundario |
| `--c-text-3` | `#7d7a70` | metadatos |
| `--c-border` | `#e4e1d7` | borde |
| `--c-border-2` | `#efece3` | divisor sutil |
| `--c-border-strong` | `#cfcabb` | foco/hover |
| `--c-accent` | `#3a1f86` | violeta profundo (el de los botones legibles) |
| `--c-accent-hover` | `#2f186d` | |
| `--c-accent-dim` | `#e9e2fb` | |
| `--c-accent-ink` | `#3a1f86` | |
| `--c-on-accent` | `#ffffff` | |
| `--c-navy` | `#17160f` | sidebar pasa a tinta, no azul |
| `--c-navy-2` | `#23221b` | hover |
| `--c-surface-hover` | `#f0ede4` | |

Estados: verde `#1f7a4d`, rojo `#a8322a`, amarillo `#8a5d10`, con sus `-dim` en papel.

### 3.2 Modo oscuro

Fondo `#08080b`, superficie `#0d0d12`, superficie 2 `#111116`, tinta `#f3f1ec`, secundario `#a5a29a`,
acento `#c4b0ff` con `--c-on-accent: #0b0b10`, sidebar `#0b0b0f`.

### 3.3 Forma y tipografía

- Radios: `--r-sm: 8px`, `--r-md: 12px`, `--r-lg: 16px`, `--r-xl: 20px`, `--r-full: 9999px`.
- Botones: píldora (`9999px`), 44 px de alto, peso 700.
- `--font-display` pasa a Baloo 2 (`var(--font-baloo)`); `--font` sigue Jakarta para el cuerpo.
- Sombras: se anulan (`--sh-xs/sm/md/lg` a `none`). La elevación se hace con tono y, solo en modales,
  un `--sh-overlay` con 24 % de opacidad.
- Densidad: `--sp` no cambia; se agrega `--fila-y: 12px` y `--fila-y-compacta: 8px` para tablas.

---

## 4. Cambios por capa

### 4.1 Sidebar (se mantiene la estructura)

- Fondo `--c-navy` (ahora tinta) y texto con los `--c-on-navy`.
- Ítem activo: fondo `--c-navy-2` y barra de acento **de 3 px a la izquierda** (ya existe, se reubica).
- Rótulos de grupo en `--font-display`, 11 px, tracking 0.09em.
- Alto de ítem 40 px, con 2 px entre ítems; grupos separados por 12 px de aire, no por línea.
- En 1280 px se colapsa sola a 64 px (hoy lo hace entre 769 y 1100).
- El botón de colapsar y el footer comparten el mismo padding lateral que los ítems.

### 4.2 Encabezado de página (una sola vez, para todas)

Se crea un patrón único con `PageHeader` existente:

- Título en Baloo 2, 22 px; subtítulo 13 px en `--c-text-2`.
- Acción primaria a la derecha, píldora, siempre en la misma posición.
- Acciones secundarias como texto, nunca como botones con borde.
- Al scrollear, el header se pega con fondo `--c-surface` y un borde inferior de 1 px del color
  `--c-border-2` (única línea permitida del sistema).

### 4.3 Tablas y listas

- Filas de 44 px, separadas por 8 px de aire, sin borde entre filas.
- Hover con `--c-surface-hover`; selección con `--c-accent-dim`.
- Acciones de fila: hasta tres iconos, mismo orden en todas las pantallas.
- En 1024 px, las columnas secundarias se ocultan antes que apretarse; la tabla nunca scrollea en
  horizontal salvo el kardex.

### 4.4 Formularios y modales

- Inputs de 44 px, radio 12, fondo `--c-surface`, borde `--c-border`; foco con anillo de 3 px
  `--c-accent-soft` y sin cambiar el fondo.
- Labels arriba, 13 px, peso 600.
- Modal: radio 20, sin sombra dura, fondo `--c-surface`, pie con acciones alineadas a la derecha.
- Drawer lateral para la ficha del cliente y para Milo (ver 4.6), mismo ancho: 420 px.

### 4.5 Gráficos

- Colores desde tokens: serie principal `--c-accent`, secundaria `#8a7fd6`, neutra `--c-border-strong`.
- Rejilla: solo líneas horizontales, `--c-border-2`, sin eje Y visible.
- Tipografía de ejes 11 px en `--c-text-3`; tooltip con radio 12 y sin sombra.
- Nunca más de cinco colores por gráfico; los estados usan verde/rojo/amarillo del sistema.

### 4.6 Milo como parte del ecosistema

Hoy Milo es una capa flotante que no comparte nada con el panel. Cambios:

- **Mismo lenguaje:** el dibujo conserva su forma, pero la burbuja y el dock usan radios, colores y
  tipografía del panel.
- **Dock integrado:** deja de ser una burbuja suelta. Pasa a un botón de 56 px en la esquina inferior
  derecha, alineado al mismo margen que el contenido (24 px), con fondo `--c-surface` y borde
  `--c-border`. Al abrirse, es un **drawer de 420 px** que entra desde la derecha, igual que la ficha
  del cliente.
- **Presencia en la página:** una línea de Milo en el header de cada pantalla ("Puedo cargar un turno
  por vos") que abre el drawer con ese pedido precargado.
- **Sin tapar nada:** el dock nunca se superpone a la acción primaria; si el header tiene CTA, el dock
  baja 16 px.
- **Se puede apagar** desde Configuración y el panel funciona igual.

### 4.7 Pantallas chicas (notebooks de 13")

- Breakpoint nuevo `1280px`: sidebar colapsada, `--fila-y` a 10 px, paddings de 20 px.
- `1024px`: una columna en dashboards de dos; tablas con columnas esenciales.
- `768px`: barra inferior de tabs (ya existe), header de página sin subtítulo, acciones en menú.
- Todo texto con `min-width: 0` y `overflow-wrap: anywhere` donde hoy se corta.
- Prohibido el scroll horizontal: se verifica en 1024, 1280, 1440 y 390.

---

## 5. Orden de ejecución (tareas)

1. **Tokens.** `globals.css`: reemplazar la paleta clara y oscura, radios, sombras a none y
   `--font-display`. Verificar que el panel entero cambia sin tocar componentes.
2. **Sidebar.** Ajustes de `Sidebar.module.css` (fondo, ítems, grupos, colapso a 1280).
3. **PageHeader.** `ui/PageHeader.module.css` + un ajuste en el componente para la barra pegajosa.
4. **Controles.** `Button`, `Input`, `Modal`, `TabBar`, `Pill`, `Card`, `EmptyState`, `Skeleton`:
   radios, alturas 44, sin sombras.
5. **Tablas y filas.** Revisar pantalla por pantalla solo el CSS: Turnos, Clientes, Cobros, Ventas,
   Gastos, Compras, Productos, Presupuestos, Mensajes, Números.
6. **Gráficos.** `Grafico`, `BarChart`, `HeatmapChart`: colores y ejes desde tokens.
7. **Milo.** Dock + drawer + línea en el header, reusando `AgenteProvider` y la burbuja actual.
8. **Recorrido de pantallas chicas.** 1024/1280/1440/390 con correcciones de wrap y densidad.
9. **Limpieza.** Borrar CSS muerto de la paleta vieja y componentes de landing que quedaron sin uso
   (`Reveal`, `Counter`, `DemoIA`, `ThemeSwitch`) si nadie los importa.

Cada tarea termina con `npm run build` y una pasada visual de las pantallas que toca.

---

## 6. Criterios de terminado

- El panel, el login y la landing comparten paleta, tipografía y radios: se nota a simple vista.
- Contraste AA en texto y botones en los dos temas.
- Sin scroll horizontal en 1024, 1280, 1440 y 390.
- Altura mínima de control: 44 px; filas de 44 px.
- Ninguna pantalla con más de 24 px de padding en mobile ni menos de 10 px entre elementos.
- Milo se abre como drawer, no tapa la acción primaria y se puede apagar.
- `npm run build` en verde, ESLint en 0 y tests en 0.
- Ningún componente nuevo salvo el dock de Milo; cero dependencias nuevas.

---

## 7. Lo que no se toca

La lógica de negocio, las rutas de API, el modelo de datos, la sidebar como estructura, los gráficos
como componentes, el command palette y el texto de las pantallas. Este plan es de forma, no de
funciones.
