# AGENTS.md — B&T Manager

Este archivo es la guía para cualquier agente que trabaje en este repo. Leelo antes de tocar código.

## Qué es

**Propósito (leé `docs/PROPOSITO.md` antes de decidir qué construir):** Milo es el encargado del local. El dueño le dice qué pasó y Milo deja al día turnos, caja, fiado y stock, con aprobación. Regla: si se puede hacer con un botón, se le puede pedir a Milo.

B&T Manager es un SaaS de gestión para negocios chicos argentinos (barberías, estéticas, gimnasios, almacenes y 11 rubros en total). Tiene panel de negocio, portal público de reservas, portal del cliente y un agente llamado Milo. Es también el proyecto de presentación de un estudiante de secundaria.

## Dónde está cada cosa

- `lt-manager-app/` — la aplicación Next.js.
- `docs/PROPOSITO.md` — **qué es, cómo se divide, qué hace Milo y en qué orden se trabaja. Manda sobre los demás.**
- `docs/PRECIOS.md` — **toda la plata**: gastos (hosting, base, dominio, IA), ganancia, competencia y cómo llegar a los primeros clientes.
- Los demás documentos viejos (ideas, competencia, oportunidades, planes, readme) se guardaron fuera del repo en `C:\Users\User\Documents\lt-manager-docs-archivo`.
- `C:\Users\User\Documents\presentacion\BT-Manager-AAAS-2026.html` — presentación nueva (10 diapositivas, AAAS, escenario 1920×1080, una frase por slide). `PLAN-REDISENO.md` explica las decisiones. La vieja (`BT-Presentacion.html`) queda como respaldo.
- Vault de Obsidian (fuera del repo): `C:\Users\User\Documents\Notas\BT Manager`. Ahí viven las notas simples y los diagramas ASCII.

## Cómo levantarlo

    cd lt-manager-app
    npm run dev                 # desarrollo, http://localhost:3000
    npm run build               # build de producción
    npm run start -- --port 3000
    npm run lint
    npm test                    # tests de lógica pura

**Lanzador con registro de errores (empezá por acá para depurar):** `abrir-bt-manager.bat` en la raíz del repo (lógica en `lt-manager-app/scripts/depurar.mjs`).

    abrir-bt-manager.bat                   # prende next dev, abre el navegador, muestra cada error UNA vez
    abrir-bt-manager.bat --revisar         # lint + visita rutas, informe y se apaga (exit 1 si hay errores)
    abrir-bt-manager.bat --revisar --ruta=/clientes   # suma rutas a revisar (repetible)
    abrir-bt-manager.bat --sin-navegador | --verbose | --puerto=3001 | --ayuda

Junta errores del servidor, de compilación, de la base, respuestas 500/404 y del navegador (`logging.browserToTerminal` en `next.config.mjs`). Los repetidos se cuentan, no se reimprimen. Todo queda en `lt-manager-app/.debug/` (ignorada por git): `errores.json` (errores únicos con conteo: leé esto primero), `errores.log` (detalle y stack) y `servidor.log` (salida completa). Si el server ya estaba prendido por otro, no ve sus errores: cerralo y abrí el `.bat`.

Demo: `demo@ltmanager.com` / `demo1234` (Barbería Demo, plan EMPRESA). Cliente: `cliente@ltmanager.com` / `demo1234`.

**Demo viva:** `src/lib/demoViva.js` corre todas las fechas de la demo para que su último cobro sea hoy (una vez por día, desde el layout del panel). Si agregás una tabla con fechas y `negocioId`, sumala ahí o la demo se desfasa.

**Ojo con el sandbox:** la conexión a Neon falla con el sandbox `workspace-write` (error de TLS: "No hay credenciales disponibles en el paquete de seguridad"). Para levantar el server con base real hay que correr con acceso completo (`danger-full-access`). El navegador del agente también necesita Chromium instalado; ya está en `%LOCALAPPDATA%\ms-playwright`.

## Mapa del código

| Pieza | Qué es |
|---|---|
| Next.js 16 + React 19 | App Router, JavaScript plano |
| PostgreSQL en Neon + Prisma 6 | `DATABASE_URL` (pooled) y `DATABASE_URL_UNPOOLED` (migraciones) |
| Auth | Cookie firmada HMAC (`lt_session`), bcrypt y Google OAuth. `getUsuario()` y `getNegocioActivo()` resuelven el inquilino |
| Pagos / mails | MercadoPago Checkout Pro / Resend |
| IA | DeepSeek, Gemini, Groq u OpenRouter según la clave (`src/lib/agente/proveedores.js`) |

- `src/app`: `(auth)`, `(negocio)` panel, `(cliente)` portal, `reservar/[negocioId]` página pública, `api` (116 rutas).
- `src/lib`: reglas de negocio. Planes y cupos en `planes.js`; rubros en `rubros.js` (cada rubro tiene un `modo`: turnos, catálogo, mayorista o presupuesto); menú por rol en `menu.js`.
- **Página pública:** `paginaNegocio.js` guarda `config.pagina` (contacto, tono, fotos, sellos, preguntas, aviso, datos de empresa). `page.js` solo arma; cada parte vive en su componente (`Encabezado`, `Carrusel`, `Reserva`, `Lateral`, `PreguntasFrecuentes`...). Colores en `tonos.module.css`. Básico ve una versión simple (`simplificarPagina`); desde Pyme, completa. Editor: sección propia del menú (`/tu-pagina`), en `components/negocio/TuPagina.jsx` y `components/negocio/pagina/`. La vista previa (`VistaPrevia.jsx`) abre `/reservar/<id>?previa=1` en un iframe y le manda el borrador por `postMessage`; página y vista previa arman los datos con `paginaParaCliente`.
- **Logo:** ligadura B+T en `src/lib/marca.js` (componente `components/ui/Marca.jsx`, toma `--c-accent`; se cambia con `--marca-fondo` y `--marca-letra`). La cara amarilla es `CaraMilo.jsx`, solo para Milo. Íconos PNG y `favicon.ico`: `node scripts/generar-iconos.mjs`.
- **Cobrar un turno:** un solo panel, `components/negocio/cobro/CobroRapido.jsx`, montado en el layout del panel. Se abre desde cualquier pantalla con `abrirCobro()` / `abrirCobro({ turno })` y las pantallas se actualizan con `useCobroHecho` (ambos en `lib/cobroRapido.js`). No armar otro formulario de cobro de turnos.
- **Números que cargan:** `components/ui/Cifra.jsx` muestra un hueco gris mientras carga, nunca un 0 falso.
- **Menú:** 5 secciones fijas en `lib/menu.js` (Hoy, Agenda o Stock, Caja, Clientes, Negocio); cada pantalla vive en una sola sección como pestaña. No hay "Más". Pantalla nueva: sumarla a una sección o el test de `menu.test.mjs` falla.
- **"+ Nuevo" y paneles globales:** `lib/accionesRapidas.js` (eventos de ventana). Turno nuevo: un solo panel, `components/negocio/turno/NuevoTurno.jsx`, con `abrirTurno()`; los huecos salen de `/api/turnos/libres`. No armar otro formulario de turnos.
- **Caja:** pestañas en `vistas` de `lib/menu.js` (Cobrar, Vender, Fiado, Gastos, Movimientos). El encabezado y el cierre son `components/negocio/caja/CajaHoy.jsx`; si cambia la plata, avisar con `avisarCaja()`.
- **Deshacer:** `lib/anulaciones.js` (servidor, dentro de una transacción, hasta 10 minutos, nunca MercadoPago) y `lib/deshacer.js` (pantallas). Toda anulación de plata pasa por ahí.
- **Filas de listas:** una acción visible y el resto en `MenuAcciones`, máximo 5. La ficha del cliente es `/clientes?ficha=ID`.
- **Pantalla dividida y atajos:** `components/layout/PantallaDividida.jsx` (la derecha es un iframe de la misma ruta; lista en `lib/pantallasPanel.mjs`, helpers en `lib/dividir.js`) y `Atajos.jsx`. Letra grande en `lib/letra.js`.
- **`next dev` sin caché en disco:** `turbopackFileSystemCacheForDev: false` en `next.config.mjs`, porque se corrompió y daba 404 en rutas que existen.
- **Hoy:** `lib/hoy/propuestas.js` (puro: elige hasta 3, cobrar > fiado > stock) y `lib/hoy/datos.js` (consultas). `GET /api/hoy`, componente `components/negocio/hoy/Propuestas.jsx`. "Ahora no" se guarda en el navegador.
- **Rubros en pausa:** `EN_PAUSA` en `lib/rubros.js`. Al crear un negocio se usa `rubroParaAlta` / `RUBROS_PARA_ALTA`; editar uno existente sigue con `rubroValido`. La landing usa `SEGMENTOS_VISIBLES` (`lib/landingRubros.js`).
- **Importar clientes:** `lib/importarClientes.js` (puro: lee columnas de Excel/CSV, marca repetidos). `POST /api/clientes/importar` con `revisar: true` solo muestra; con `clientes: [...]` guarda.
- **Comisiones:** la cuenta vive en `lib/comisiones.js` y la usan `/api/comisiones` y Milo (`consultas.js`). Los textos de plata y fechas de Milo están en `lib/agente/textos.js`.
- **Prueba gratis:** `DIAS_TRIAL` en `planes.js` (14 días). Todos los textos lo leen de ahí.
- **Fotos:** `fotosPagina.js` las pasa a AVIF con `sharp` y las guarda en `storage/paginas/<id>/`. En Vercel esa carpeta se borra en cada deploy: falta almacenamiento externo (ver `docs/PRECIOS.md`).
- **Milo en pantalla:** pixel art sobre grilla de 32x32 (`lib/agente/pixel.js` rasteriza, `formasPixel.js` tiene un dibujo por rubro). Siempre visible salvo en `/ia`; se arrastra (o se mueve con las flechas) y se achica; el lugar queda en `components/agente/lugar.js`.
- **Email verificado:** `Usuario.emailVerificadoEn` (null = sin confirmar; no bloquea el ingreso). Lo que se concede "por email" (admin por `ADMIN_EMAILS`, reclamar una ficha en `lib/fichaReserva.js`, sumar al equipo una cuenta existente) pregunta `emailVerificado()` de `lib/identidad.js`. Link: `lib/verificacionEmail.js`, pantalla `/verificar/[token]` (pide la sesión de esa cuenta), aviso `components/ui/AvisoEmail.jsx`.
- **Seguridad:** todo id que llega del navegador se valida con `lib/pertenencia.js`; CSV con `lib/csv.js`; sesiones en `lib/sesion.js` y secreto en `lib/secreto.js`.
- **Agente:** `components/agente/` (bichito, burbuja), `lib/agente/` (contexto, router local). `POST /api/agente` propone; `POST /api/ia/accion` aplica lo aprobado con `iaHerramientas.js`; las cuentas de plata, en `iaPlata.js` y `abonos.js`.
  - Orden de una respuesta, del más barato al más caro: `intenciones.js` (saludos), `respuestasLocales.js` (preguntas comunes contestadas con `consultas.js`, sin IA), y recién después el modelo. Si al modelo le faltan datos devuelve `consultar`, el servidor corre esas consultas (solo leen) y hay una segunda vuelta.
  - Un cliente que no existe se crea en la misma tarjeta: la acción queda con `cliente: { nuevo }` y `dependeDe`, y `/api/ia/accion` la aplica con el id real (`clienteNuevoId`).
  - `mensajes` son textos de WhatsApp con link (`mensajes.js`); Milo nunca envía nada.
  - Dos topes por hora: `agente:todo` (200) y `agente:chat` (40, solo lo que usa la IA).
  - Herramienta nueva: sumarla en `iaHerramientas.js`, su handler en `api/ia/accion/route.js` y, si se puede deshacer, que su `objetivo` y `modeloPrisma` sirvan para `api/agente/lote`.
- Variables críticas: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `SESSION_SECRET`, `APP_URL`, `MERCADOPAGO_ACCESS_TOKEN`, `RESEND_API_KEY`, `DEEPSEEK_API_KEY`, `CRON_SECRET`. La demo usa `DEMO_ENABLED` y `NEXT_PUBLIC_DEMO`. Ver `.env.ejemplo`.
- Otros comandos: `npm run db:migrate`, `db:deploy`, `db:generate`.

## Reglas del código

- JavaScript plano, sin TypeScript. Componentes `.jsx`, lógica `.js`.
- CSS Modules y tokens de `src/app/globals.css`. Nada de Tailwind.
- Cada negocio es un inquilino: toda consulta filtra por `negocioId`.
- Las rutas de API pasan por `src/lib/apiSegura.js` (`exigirNegocio`, `exigirAdmin`, `exigirModulo`).
- Roles: `DUENIO`, `ADMIN`, `EMPLEADO`; tipo de cuenta: `NEGOCIO`, `EMPLEADO`, `CLIENTE`.
- Dinero en `Float` (deuda técnica conocida: migrar a centavos).
- Textos en español neutro, claros, sin regionalismos fuertes.
- No agregar dependencias sin avisar.
- Diff mínimo: no refactorizar lo que no se pidió.

## Pantallas y estado actual

El panel está bastante completo: Panel, Turnos, Clientes, Cobros, Ventas, Servicios, Productos, Compras, Presupuestos, Gastos, Números, Mensajes, Asistente IA, Configuración, Mi cuenta. También funcionan reservas públicas, portal del cliente, login, registro y plan.

## Trampas conocidas (verificar antes de tocarlas)

- **Hora argentina:** todo el código usa hora local. `src/instrumentation.js` fija la zona horaria porque los hostings corren en UTC; no borrarlo.
- **Plata:** los ingresos se calculan solo con `src/lib/ingresos.js` (descuentos, propinas, ventas anuladas). No repetir la cuenta en cada ruta.
- **Reservas:** toda reserva usa `bloquearDia` + `validarTurno` dentro de la transacción, o se pisan turnos.
- **Cron:** Vercel llama con GET y necesita `CRON_SECRET`. En desarrollo no pide clave: abrir `/api/cron/*` ejecuta de verdad sobre la base.
- **Un solo motor de IA:** `/api/agente` propone y `/api/ia/accion` aplica lo aprobado, con `src/lib/iaHerramientas.js`. Nada de IA escribe en la base sin pasar por ahí. `/api/ia` es un alias.
- **Marcos (iframe):** `next.config.mjs` prohíbe enmarcar la app (`frame-ancestors 'none'`). Excepciones, solo desde el mismo sitio: `/reservar/:id?previa=1` (vista previa de Tu página) y las pantallas del panel (`RUTAS_PANEL`, para la pantalla dividida). Si cambiás la CSP, mantené esa regla al final.
- **Nombres inconsistentes:** menú "Números" vs página "Panorama"; plan "Multi" vs "EMPRESA".

## El vault (documentación para el usuario)

- Ruta: `C:\Users\User\Documents\Notas\BT Manager` (Obsidian; abrilo como vault, nunca la raíz del repo).
- 26 notas cortas, en español simple, con diagramas ASCII en bloques `text`. No hay capturas de pantalla.
- `B&T Manager.md` es la portada. `Las pantallas.md` es el índice. Cada pantalla tiene su nota en `Pantallas/`.
- El estilo de los diagramas:
  - Ancho máximo 96 columnas, tipografía monoespaciada.
  - Solo ASCII: `+ - | > < [ ] ( )`. Evitar `•`, `→`, `·`, `—`, `…` porque rompen el ancho.
  - Acentos y `¿¡` están permitidos (son de un solo ancho en monoespaciada).
  - Bloque con lenguaje `text`.
- El vault tiene un snippet `ascii-legible.css` que fuerza `white-space: pre` y 11.5 px para que no se corten las líneas. Está activado en `.obsidian/appearance.json`.
- Si cambia una pantalla, actualizá su nota y su diagrama; no agregues imágenes.

## Cómo trabajar con el usuario

- Es estudiante de secundaria: explicá en simple, con ejemplos y analogías, sin asumir jerga.
- Primero decí qué vas a hacer y por qué; después el resultado. Sin vueltas.
- Cambios chicos y verificables. Si son tres pasos o más, plan corto y tandas.
- Verificá visualmente cuando el cambio es de UI: build, server y una captura o un recorrido real.
- No toques datos de la demo sin avisar (los cobros y ventas que se hacen quedan).
- Antes de borrar o renombrar algo, confirmá.
- Al cerrar: qué funcionó, qué no y qué quedó pendiente.

## Skills que conviene cargar

| Tarea | Skill |
|---|---|
| Diseño/UI/CSS | `html-css-moderno`, `ui-design`, `ux-design`, `accessibility`, `responsive-design`, `design-taste-frontend` |
| Next/React/JS | `nextjs-developer`, `react-expert`, `javascript-pro` |
| Base de datos | `postgres-pro`, `sql-pro` |
| Revisión | `code-reviewer`, `security-reviewer`, `performance-optimization` |
| Proceso | `writing-plans`, `executing-plans`, `systematic-debugging`, `verification-before-completion`, `git-workflow-and-versioning`, `test-driven-development` |
| Documentación | `documentation-and-adrs`, `office`, `office-pptx` |
| Buscar más | `skill-library`, `agent-roster` |

## Agentes (30 perfiles)

Definiciones: `C:\Users\User\.dsh\skill-library\agents\<nombre>.md`. Para delegar, leé el archivo y pasá su cuerpo como `prompt` a `subagent`.

| Necesidad | Agente |
|---|---|
| Diseñar antes de codear | `architect` |
| Explorar el código sin modificar | `explorer` |
| Implementar UI | `frontend-developer` o `frontend-dev` |
| React avanzado | `react-specialist` |
| Backend/API | `backend-dev` o `api-designer` |
| Revisar cambios | `code-reviewer` |
| Diagnosticar un bug | `debugger` |
| Rendimiento | `performance-engineer` |
| Seguridad | `security-auditor` |
| Tests | `test-writer` |
| Documentación/vault | `doc-writer` |

## Plugins de DeepSeek Harness

Instalados y activos: `dsh-browser`, `dsh-plugin-appshot`, `dsh-context`, `dsh-plugin-save-token`, `dsh-cost-usage-monitor`, `dsh-chat-import`, `dshmarket`.

Instalados el 2026-11-07 (requieren reiniciar DSH para activarse):

- `@deepseek-ai/dsh-experimental-session-search` — buscar y leer sesiones anteriores del workspace.
- `dsh-lite-memory` — memoria liviana, sin inyección por turno; se usa con "recordá" o cuando hay coincidencia.
- `dsh-notify-me` — avisos de escritorio cuando una respuesta termina o se necesita una decisión.

## Verificación antes de cerrar

1. `cd lt-manager-app && npm run lint` y `npm run build` si se tocó código.
2. Levantar el server y recorrer la pantalla cambiada con el navegador.
3. Si cambió la UI, actualizar la nota del vault y su diagrama ASCII.
4. Revisar que no queden capturas ni imágenes en el vault.


