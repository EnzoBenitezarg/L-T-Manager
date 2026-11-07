# Plan único de lanzamiento — B&T Manager

**Objetivo:** dejar el producto publicable, cobrable y profesional, con el agente completo y con voz.
**Estado de partida:** 291 archivos, 38.780 líneas, 39 páginas, 116 rutas, 44 modelos, 51 tests,
267 archivos sin commitear en `mejoras-panel-2026`.

**Regla del plan:** no se abre una fase sin cerrar la anterior. Cada tarea termina con algo verificable.

---

## Fase 0 — Taller a producto (3 días)

Sin esto no hay release reproducible ni repo limpio.

### 0.1 Congelar y publicar el estado actual
- Crear rama `release/2026-11` desde `mejoras-panel-2026`.
- Commit único con todo el trabajo pendiente, mensaje por área (panel, agente, precios, docs).
- Tag `v0.9.0`. A partir de acá, un commit por tarea.
- **Verificación:** `git status` limpio y `git tag` lista `v0.9.0`.

### 0.2 Borrar dependencias muertas
- Quitar de `package.json`: `tailwindcss`, `@tailwindcss/postcss`, `@dnd-kit/core`,
  `@dnd-kit/sortable`, `@tanstack/react-query`.
- `npm uninstall` y `npm run build` para confirmar que nada las importaba.
- **Verificación:** build verde y `node_modules` más chico.

### 0.3 Sacar lo que no es producto
- Mover a un repo aparte o a `~/Documentos`: `.agents/`, `.opencode/`, `.superpowers/`,
  `presentacion/`, `analisis/`, `skills-lock.json`, `opencode.json`.
- Borrar `tests/` vacío de la raíz.
- `plan.md` y `agents.md`: reemplazar por `docs/ARQUITECTURA.md` de 150 líneas y mover el resto al vault.
- **Verificación:** la raíz queda con `lt-manager-app/`, `docs/`, `IDEAS.md`, `readme.md`, `.gitignore`.

### 0.4 CI mínimo
- GitHub Action: `npm ci`, `npm run lint`, `npm test`, `npm run build` en cada push a `main`.
- **Verificación:** el check corre en verde en un PR de prueba.

---

## Fase 1 — Seguridad, legal y confianza (1 semana)

### 1.1 Cerrar la demo en producción
- `registro/page.js:291`: el botón de demo pasa a mostrarse solo si `NODE_ENV !== 'production'`,
  igual que ya hace el login.
- Mover las credenciales demo a variables de entorno (`DEMO_EMAIL`, `DEMO_PASSWORD`) y no al bundle.
- **Verificación:** build de producción sin el string `demo1234` en `.next/static`.

### 1.2 Páginas de error y estados
- `src/app/error.js`, `global-error.js`, `not-found.js` con el sistema de diseño actual.
- `loading.js` en las rutas pesadas que aún no lo tienen.
- **Verificación:** una ruta inexistente muestra la 404 propia, no la de Next.

### 1.3 SEO y compartir
- `robots.js`, `manifest.js`, `opengraph-image.js` y metadata por página.
- `sitemap.js`: sumar las landings por rubro.
- **Verificación:** `/robots.txt` responde y el link se comparte con imagen.

### 1.4 Legal completo
- Domicilio real del responsable en `legalTextos.js` (hoy es placeholder).
- Cookies: una sola fuente, la misma que términos y privacidad.
- Revisar retención y borrado con `retencion.js`.
- **Verificación:** ningún texto "a completar" en `/legal/*`.

### 1.5 Acceso y abuso
- 2FA por TOTP para dueños y admin (otplib + QR existente).
- Política de contraseñas: mínimo 8, chequeo contra lista de comunes.
- Captcha invisible en registro y reserva pública (Turnstile, gratis).
- **Verificación:** registro sin captcha válido devuelve 400.

### 1.6 Observabilidad
- Sentry (plan gratis) en cliente y servidor, con release = tag.
- Uptime check a `/` y a `/api/health` (crear health simple).
- Alerta a WhatsApp o mail cuando un cron falla.
- **Verificación:** forzar un error y verlo en Sentry con el release correcto.

---

## Fase 2 — Que el dinero cierre (2 semanas)

### 2.1 Cobro recurrente
- MercadoPago **Preapproval** para los tres planes; el webhook actual pasa a manejar
  `preapproval` además de `payment`.
- Reintentos: día 1, 3 y 7 de pago fallido; aviso por mail y WhatsApp; suspensión al día 10.
- **Verificación:** suscripción de prueba que renueva y que falla, con los tres avisos.

### 2.2 Números que no mienten
- Presupuesto "cobrado" crea pago y entra en caja.
- Abonos de deuda entran en la caja del día.
- Vender pase genera ingreso.
- **Verificación:** test de integración que compara caja contra la suma de pagos.

### 2.3 Dinero sin redondeo
- Migrar `Float` a enteros en centavos (o `Decimal`) en Pago, Venta, Deuda, Gasto, Presupuesto.
- Migración con doble escritura durante una semana.
- **Verificación:** test con 3 ítems de 33,33 que suma exacto.

### 2.4 Facturación
- Corto plazo: exportación contable mensual (CSV con IVA discriminado) y comprobante interno corregido
  (que reste el descuento).
- Mediano: integración con AFIP vía servicio de facturación electrónica.
- **Verificación:** el comprobante muestra total = monto + propina − descuento.

---

## Fase 3 — El agente completo (3 semanas)

### 3.1 Voz: la decisión

**Elegido: Web Speech API con las voces naturales de Edge.**

- `speechSynthesis.getVoices()` en Edge expone voces "Microsoft … Online (Natural)" en español
  (es-AR, es-MX, es-ES). Son gratis, sin clave, sin límite de uso y suenan a estudio.
- Cero peso: no baja modelos ni instala nada. Ideal para un Celeron con 4 GB.
- En Chrome/Firefox cae a las voces del sistema; en Safari a las de macOS.
- Si el navegador no tiene ninguna voz en español, el bichito sigue por texto.

**Alternativas evaluadas y por qué no:**
- **Piper local** (open source, ONNX): buena calidad y offline, pero suma ~60 MB y CPU en un equipo
  de 2 núcleos. Queda como opción "voz local" apagada por defecto.
- **Kokoro-82M en el navegador**: calidad muy buena, pero 80-160 MB de modelo y GPU; no para este hardware.
- **StreamElements TTS** (voces Polly gratis sin clave): suena bien, pero es un endpoint no oficial
  y sin contrato; no se pone como camino principal de un SaaS que cobra.
- **ElevenLabs / Azure**: excelentes, pero con límite o costo por carácter.

### 3.2 Implementación de voz (`src/lib/agente/voz.js`)
- `hablar(texto)`: elige la mejor voz `es-*` disponible, prioriza las "Natural", corta el texto en
  frases de menos de 180 caracteres y encadena.
- `callar()`: corta al abrir otro mensaje o al cerrar la burbuja.
- Botón de altavoz en la cabecera de la burbuja, con estado guardado en `localStorage`.
- Si el usuario aprieta el micrófono, `webkitSpeechRecognition` en `es-AR` transcribe y envía.
- **Verificación:** en Edge suena; en Chrome suena con voz del sistema; sin voces, no rompe.

### 3.3 Hablar por vos
- El agente redacta el mensaje (ya lo hace), lo lee en voz alta y abre WhatsApp con el texto cargado.
- Nunca envía solo: siempre confirmación explícita.
- Dictado: con el micrófono, cargar un turno o un gasto hablando.
- **Verificación:** "decile a Ana que su turno es a las 15" arma el texto, lo lee y abre `wa.me`.

### 3.4 Que haga de todo
- Herramientas nuevas: crear/editar turno, cobrar, anular venta (con confirmación), cargar gasto,
  crear presupuesto, mandar recordatorio.
- Lote para las cinco entidades ya está; sumar turnos por rango ("cargá los turnos de la semana").
- Permisos por usuario además de por negocio: la cuota de IA y las acciones se validan contra el rol.
- Bandera por negocio (`config.agente`) para apagarlo sin deploy.
- **Verificación:** cada herramienta tiene test de integración con negocio de prueba.

### 3.5 Memoria y proactividad
- Hilo persistido por usuario en base (hoy `localStorage`), con últimos 20 turnos.
- Resumen diario a las 8: "tenés 7 turnos, 2 señas sin confirmar, shampoo bajo".
- Sugerencias según pantalla y estado (ya está) + "lo que dejaste a medias".
- **Verificación:** recargar en otro dispositivo conserva el hilo.

### 3.6 Métricas del agente
- Panel interno: consultas por día, acciones aplicadas, guías completadas, costo estimado por negocio.
- **Verificación:** los números salen de `Auditoria` y coinciden con las consultas reales.

---

## Fase 4 — Pulido profesional (1 semana)

### 4.1 Móvil
- La burbuja como hoja inferior sin chocar con la barra de tabs.
- El bichito no tapa el botón de acción principal en 360 px.
- **Verificación:** recorrido completo en 360×640.

### 4.2 Accesibilidad
- Foco visible en todo, navegación por teclado en la guía (Enter avanza), `aria-live` en el chat.
- Contraste AA en los tokens nuevos.
- **Verificación:** recorrido solo con teclado y sin mouse.

### 4.3 Rendimiento en el equipo real
- Medir LCP y TBT en el Celeron con throttling 4x.
- Cargar el bichito con `dynamic(() => import(...), { ssr: false })`.
- **Verificación:** LCP < 2,5 s y el bichito no bloquea la primera pintura.

### 4.4 Variantes por rubro
- Once siluetas reusando esqueleto y animaciones, detrás de la bandera del agente.
- **Verificación:** gimnasio muestra mancuerna, barbería tijera.

### 4.5 Onboarding
- Tres pasos: rubro, datos de ejemplo (ya existe y se borra), primeras tareas.
- Mail de bienvenida y de "no cargaste tu primer turno".
- **Verificación:** cuenta nueva llega al primer turno en menos de 5 minutos.

---

## Fase 5 — Salir al mercado (1 semana)

### 5.1 Operación
- Backups diarios de Neon y **restore probado** una vez, cronometrado.
- Runbook de una página: qué hacer si se cae la base, el pago o la IA.
- Estado de la plataforma (`/status`) simple.

### 5.2 Cobro y facturación en producción
- Precios finales en `planes.js`, landing y `/plan` leyendo de la misma fuente.
- Probar el circuito completo con tarjeta de test: alta, cobro, renovación, baja.

### 5.3 Beta con diez negocios
- Diez clientes reales, soporte por WhatsApp, métricas de activación.
- Criterio de salida: 7 de 10 cargan un turno la primera semana y 5 pagan al vencer el trial.

---

## Lo que se decide en el camino

| Tema | Decisión propuesta |
|---|---|
| Home "Hoy" | No en este plan; el dashboard actual alcanza para lanzar |
| Módulo `/ia` viejo | Se retira cuando el bichito tenga voz y memoria en base |
| Voz local (Piper) | Opción apagada; se mide si alguien la pide |
| Facturación AFIP | Manual + exportación al lanzar; integración a los 20 clientes |
| Plan Empresa | Bajar de 100 negocios a 10 antes de venderlo |

## Criterio de terminado del plan

Un negocio nuevo se registra, paga con renovación automática, carga sus datos, usa el agente con voz,
cobra, cierra caja, y si algo falla te enterás antes que él. Y todo eso está en un commit con tag,
con CI verde y con el repo sin basura.

**Estimación total:** 7 semanas de una persona, o 4 si se paraleliza Fase 2 con Fase 3.
