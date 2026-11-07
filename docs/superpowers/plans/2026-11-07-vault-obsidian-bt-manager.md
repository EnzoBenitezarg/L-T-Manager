# Vault de Obsidian para B&T Manager — Plan de implementación

> **Para quien ejecute:** este plan se ejecuta tarea por tarea. Cada tarea termina con algo
> verificable dentro de Obsidian. Los pasos usan `- [ ]` para marcarlos.

**Objetivo:** convertir los ~2.600 renglones de documentación suelta del repo (`agents.md`, `IDEAS.md`,
`plan.md`, `readme.md`, `analisis/`) en un vault de Obsidian navegable, con jerarquía clara, canvas de
árbol mental, propiedades y tableros, para que el proyecto se entienda de un vistazo.

**Arquitectura:** el vault **no copia** los documentos: los **mapea**. Cada nota atómica responde
qué es, por qué existe, cómo funciona, dónde está en el código y qué falta, y enlaza al documento
original del repo como fuente. La jerarquía la dan las carpetas numeradas; el árbol mental lo da un
canvas; las conexiones las dan los wikilinks y el grafo.

**Stack:** Obsidian 1.9+ (Bases nativo), markdown con propiedades YAML, Canvas (JSONCanvas), sin plugins
obligatorios. Equipo destino: Windows 11, 4 GB de RAM.

**Fuentes:** `agents.md` (1.033 líneas), `plan.md` (1.455), `IDEAS.md` (283), `readme.md` (199),
`analisis/DIAGNOSTICO-BT.md` (208), `analisis/ENTREGA-FASES-1-2-3-5.md` (73).

## Restricciones globales

- El vault vive en `docs/vault/` del repo. **Abrir esa carpeta como vault, nunca la raíz del repo**
  (Obsidian indexaría `node_modules` y se arrastra en 4 GB).
- Una nota = una idea. Si una nota pasa de ~120 líneas, se parte.
- Toda nota lleva propiedades (`tipo`, `estado`, `actualizado`); sin eso las Bases no sirven.
- Nada de plugins que dupliquen lo nativo: Bases reemplaza a Dataview, Canvas reemplaza a Excalidraw.
- Los enlaces internos usan `[[Nombre exacto]]`. A los archivos del repo se llega con link normal
  `[agents.md](../agents.md)`, no con wikilink (están fuera del vault).
- Español rioplatense, sin emojis en los títulos.

## Foco de revisión

Lo que más probablemente salga mal y hay que mirar al terminar: notas duplicadas entre `01 Producto` y
`02 Técnica` (el mismo tema contado dos veces); el canvas con nodos que apuntan a archivos renombrados
(nodo vacío); propiedades escritas a mano con variantes (`Vigente` vs `vigente`) que rompen el filtro de
la Base; y notas huérfanas que no aparecen en el grafo porque nadie las enlazó.

---

## Estructura final

```
docs/vault/
├── 00 Inicio/
│   ├── B&T Manager.md          ← nota raíz, el índice de todo
│   ├── Cómo usar el vault.md
│   ├── Estado del proyecto.md
│   └── Glosario.md
├── 01 Producto/
│   ├── Visión.md
│   ├── Principios.md
│   ├── El agente.md
│   ├── Mascota.md
│   ├── Experiencia.md
│   ├── Alcance y no-alcance.md
│   ├── Rubros.md
│   └── Planes y límites.md
├── 02 Técnica/
│   ├── Stack y comandos.md
│   ├── Rutas y sesión.md
│   ├── Modelo de datos.md
│   ├── API.md
│   ├── Integraciones.md
│   ├── Flujos clave.md
│   ├── Trampas para agentes.md
│   ├── Mapa de archivos.md
│   ├── Implementación del agente.md
│   └── Configurar servicios.md
├── 03 Pantallas/               ← una nota por pantalla (~20)
│   ├── Dashboard.md
│   ├── Turnos.md
│   ├── Clientes.md
│   └── …
├── 04 Diseño/
│   ├── Sistema de diseño.md
│   ├── Reglas anti-slop.md
│   ├── Paleta y tokens.md
│   ├── Componentes.md
│   └── Por qué se lee como IA.md
├── 05 Roadmap/
│   ├── Fases.md
│   ├── Deuda.md
│   ├── Backlog.md
│   ├── Checklist de lanzamiento.md
│   ├── Definición de terminado.md
│   └── Entrega fases 1-2-3-5.md
├── 06 Negocio/
│   ├── Precios.md
│   ├── Competencia.md
│   ├── Costos.md
│   ├── Legal.md
│   ├── Facturación.md
│   ├── Operación.md
│   └── Go-to-market.md
├── 90 Bitácora/                ← notas diarias
├── 99 Anexos/
│   ├── Decisiones abiertas.md
│   └── Fuentes.md
├── _templates/
│   ├── Nota.md
│   ├── Pantalla.md
│   ├── Decisión.md
│   └── Fase.md
├── Mapa del proyecto.canvas
└── Árbol de módulos.canvas
```

## Esquema de propiedades

Todas las notas arrancan con este bloque, ajustando valores:

```yaml
---
tipo: producto
estado: vigente
actualizado: 2026-11-07
fuente: agents.md#1
---
```

| Propiedad | Valores permitidos |
|---|---|
| `tipo` | `producto`, `tecnica`, `pantalla`, `diseno`, `roadmap`, `negocio`, `anexo`, `bitacora` |
| `estado` | `vigente`, `borrador`, `obsoleto` |
| `modulo` | opcional: `turnos`, `cobros`, `stock`, `ia`, `cuenta`… |
| `prioridad` | opcional: `alta`, `media`, `baja` |
| `actualizado` | `YYYY-MM-DD` |
| `fuente` | documento y sección de origen |

## Plantilla de pantalla

```markdown
---
tipo: pantalla
estado: vigente
modulo: turnos
actualizado: 2026-11-07
fuente: agents.md#7.3
---

# Turnos

**Qué resuelve.** Agenda operativa del día, la semana y el mes.

**Qué se ve.** Toolbar con Día/Semana/Mes, navegador de fecha, tarjetas por franja (mañana, tarde, noche).

**Qué puede hacer el usuario.** Crear turno, cobrar, reagendar, bloquear horario, lista de espera.

**API que usa.** `/api/turnos`, `/api/bloqueos`, `/api/espera`.

**Deuda.** El POST del panel no usa la transacción con advisory lock; puede generar doble reserva.

**Código.** `lt-manager-app/src/app/(negocio)/turnos/page.js`

**Ver también.** [[El agente]] · [[Modelo de datos]] · [[Deuda]]
```

## Tabla de migración

| Documento origen | Notas destino |
|---|---|
| `agents.md` §0 | `00 Inicio/Estado del proyecto` |
| `agents.md` §1 | `01 Producto/Visión` |
| `agents.md` §2 | `02 Técnica/Stack y comandos` |
| `agents.md` §3 | `02 Técnica/Rutas y sesión` |
| `agents.md` §4 | `02 Técnica/Modelo de datos` |
| `agents.md` §5 | `01 Producto/Planes y límites` |
| `agents.md` §6 | `03 Pantallas/_Shell del panel` |
| `agents.md` §7 | `03 Pantallas/*` (una por pantalla) |
| `agents.md` §8 | `02 Técnica/API` |
| `agents.md` §9 | `02 Técnica/Integraciones` |
| `agents.md` §10 | `04 Diseño/Sistema de diseño` |
| `agents.md` §11 | `02 Técnica/Flujos clave` |
| `agents.md` §12 | `05 Roadmap/Deuda` |
| `agents.md` §13 | `02 Técnica/Trampas para agentes` |
| `agents.md` §14 | `02 Técnica/Mapa de archivos` |
| `agents.md` §15 | `00 Inicio/Glosario` |
| `IDEAS.md` §1-2 | `01 Producto/Visión`, `Principios` |
| `IDEAS.md` §3 | `01 Producto/El agente`, `Mascota` |
| `IDEAS.md` §4 | `01 Producto/Experiencia` |
| `IDEAS.md` §5 | `02 Técnica/Implementación del agente` |
| `IDEAS.md` §6 | `05 Roadmap/Fases` |
| `IDEAS.md` §7 | `04 Diseño/Reglas anti-slop` |
| `IDEAS.md` §8 | `06 Negocio/Precios` |
| `IDEAS.md` §9-10 | `01 Producto/Alcance y no-alcance`, `05 Roadmap/Definición de terminado` |
| `plan.md` §0-4 | `06 Negocio/*`, `05 Roadmap/Backlog` |
| `plan.md` §5-6 | `02 Técnica/Configurar servicios` |
| `plan.md` §7-10 | `06 Negocio/Legal`, `Facturación`, `Operación`, `Go-to-market` |
| `plan.md` §12-14 | `05 Roadmap/Checklist de lanzamiento`, `99 Anexos/Decisiones abiertas` |
| `analisis/DIAGNOSTICO-BT.md` | `04 Diseño/Por qué se lee como IA`, `05 Roadmap/Backlog` |
| `analisis/ENTREGA-FASES-1-2-3-5.md` | `05 Roadmap/Entrega fases 1-2-3-5` |
| `readme.md` | refuerza `01 Producto/Visión` y `02 Técnica/Stack` (no genera notas propias) |

---

## Tareas

### Tarea 1: Esqueleto del vault

**Archivos:** crea las 9 carpetas y `_templates/`.

- [ ] Crear carpetas:

```powershell
$v = "C:\Users\User\Documents\lt-manager\docs\vault"
"00 Inicio","01 Producto","02 Técnica","03 Pantallas","04 Diseño","05 Roadmap","06 Negocio","90 Bitácora","99 Anexos","_templates" |
  ForEach-Object { New-Item -ItemType Directory -Force -Path (Join-Path $v $_) | Out-Null }
```

- [ ] Verificar: `Get-ChildItem $v -Directory | Select-Object Name` devuelve las 10.

### Tarea 2: Plantillas

**Archivos:** `_templates/Nota.md`, `Pantalla.md`, `Decisión.md`, `Fase.md`.

- [ ] Crear las 4 plantillas con el frontmatter del esquema (la de pantalla, tal cual el bloque de arriba).
- [ ] Verificar: las 4 abren en Obsidian y el frontmatter se renderiza como propiedades, no como texto.

### Tarea 3: Notas de inicio

**Archivos:** `00 Inicio/B&T Manager.md`, `Cómo usar el vault.md`, `Estado del proyecto.md`, `Glosario.md`.

- [ ] `B&T Manager.md` es la raíz: una línea de qué es el producto y seis secciones enlazadas
      (Producto, Técnica, Pantallas, Diseño, Roadmap, Negocio) con 3-5 wikilinks cada una.
- [ ] `Cómo usar el vault.md`: para qué sirve, cómo está organizado, cómo se busca, qué no va acá.
- [ ] `Estado del proyecto.md`: ficha rápida (37 páginas, 101 rutas, 44 modelos, 11 rubros),
      qué está hecho, qué falta, enlaces a [[Deuda]] y [[Fases]].
- [ ] `Glosario.md`: 15 términos del dominio (turno, seña, fiado, mora, tenant, módulo, AAAS…).
- [ ] Verificar: abrir `B&T Manager.md` y que los 6 enlaces naveguen.

### Tarea 4: Producto (8 notas)

**Archivos:** `01 Producto/*.md`.

- [ ] Visión, Principios, El agente, Mascota, Experiencia, Alcance y no-alcance, Rubros, Planes y límites.
- [ ] Cada una: qué es, por qué, cómo se ve, qué falta, `fuente:` al doc original.
- [ ] `Mascota.md` incluye la tabla de los 11 rubros y los 8 estados.
- [ ] Verificar: desde [[B&T Manager]] se llega a las 8 y todas tienen backlink.

### Tarea 5: Técnica (10 notas)

**Archivos:** `02 Técnica/*.md`.

- [ ] Un diagrama Mermaid de arquitectura en `Stack y comandos.md`
      (`browser → Next.js → Prisma → Neon`, con las integraciones colgando).
- [ ] `Modelo de datos.md`: los 44 modelos agrupados por dominio, en tabla, con enlace al schema.
- [ ] `Trampas para agentes.md`: las 8 trampas de `agents.md` §13, cada una con "parece / es".
- [ ] Verificar: Mermaid renderiza y no hay bloques de código rotos.

### Tarea 6: Pantallas (~20 notas)

**Archivos:** `03 Pantallas/*.md`.

- [ ] Una nota por pantalla: Dashboard, Turnos, Clientes, Membresías, Servicios, Productos, Ventas,
      Cobros, Gastos, Compras, Presupuestos, Panorama, Mensajes, IA, Mi zona, Configuración, Perfil,
      Landing, Reservar, Portal del cliente, Admin, Legales.
- [ ] Cada nota sigue la plantilla de pantalla y termina con `**Ver también.**` a 2-3 notas.
- [ ] Verificar: la Base de pantallas (Tarea 9) lista 22 filas y ninguna queda vacía.

### Tarea 7: Diseño y Roadmap

**Archivos:** `04 Diseño/*.md` (5), `05 Roadmap/*.md` (6).

- [ ] `Reglas anti-slop.md` con las 8 reglas y un ejemplo de "mal / bien" por regla.
- [ ] `Deuda.md`: tabla con deuda, impacto, esfuerzo y dónde vive en el código.
- [ ] `Fases.md`: las 5 fases con estado real, enlazando a [[Deuda]] y [[Definición de terminado]].
- [ ] Verificar: [[Fases]] y [[Deuda]] se enlazan mutuamente y no se contradicen en el estado.

### Tarea 8: Negocio

**Archivos:** `06 Negocio/*.md` (7).

- [ ] `Precios.md`: planes, trial y comparación con la competencia, con la fuente.
- [ ] `Costos.md`: fijos, comisión de MP, costo por consulta de IA y punto de equilibrio.
- [ ] Verificar: los números coinciden con `src/lib/planes.js` o queda anotada la discrepancia.

### Tarea 9: Canvas y Bases

**Archivos:** `Mapa del proyecto.canvas`, `Árbol de módulos.canvas`, `Tablero.base`, `Pantallas.base`.

- [ ] `Mapa del proyecto.canvas`: 6 nodos de área + nodos de archivo, todos conectados a la raíz.
      Formato:

```json
{"nodes":[
 {"id":"raiz","type":"text","text":"B&T Manager","x":0,"y":-200,"width":260,"height":70},
 {"id":"prod","type":"file","file":"01 Producto/Visión.md","x":-420,"y":-40,"width":260,"height":70}
],"edges":[{"id":"e1","fromNode":"raiz","fromSide":"bottom","toNode":"prod","toSide":"top"}]}
```

- [ ] `Árbol de módulos.canvas`: los 11 rubros y, debajo, los módulos que activa cada uno.
- [ ] `Tablero.base` (desde la UI): filtrar `tipo` es `pantalla` o `roadmap`, columnas
      `file.name`, `estado`, `modulo`, `prioridad`; ordenar por `prioridad`.
- [ ] `Pantallas.base`: filtrar `tipo == pantalla`, agrupar por `modulo`.
- [ ] Verificar: los 2 canvas abren sin nodos vacíos y las 2 Bases muestran filas.

### Tarea 10: Verificación y mantenimiento

- [ ] Grafo: abrir la vista de grafo y confirmar 6 clusters con la raíz en el centro.
- [ ] Huérfanas: en la búsqueda, `-file:` no sirve; revisar a ojo el grafo y que ningún nodo quede suelto.
- [ ] Contar notas: `(Get-ChildItem docs/vault -Recurse -Filter *.md).Count` ≥ 55.
- [ ] Frontmatter: `Select-String -Path docs\vault\**\*.md -Pattern '^tipo:'` devuelve una por nota.
- [ ] Crear `90 Bitácora/2026-11-07.md` con la nota diaria de la sesión y enlazar a [[Estado del proyecto]].
- [ ] Anotar en `00 Inicio/Cómo usar el vault.md` la rutina: bitácora al empezar, [[Deuda]] al cerrar.

## Criterio de terminado

El vault está listo cuando se puede abrir `B&T Manager.md`, entrar a cualquier área en un click, ver el
mapa completo en el canvas, y responder "¿qué es esto, cómo está hecho, qué falta y cuánto sale?" sin
abrir el repo. Si para entender algo hay que leer `agents.md` entero, la nota no está terminada.
