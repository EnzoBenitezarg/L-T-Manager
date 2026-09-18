---
name: web-security
description: Security checklist for the LT Manager stack. Covers bcryptjs password hashing, signed auth cookie (httpOnly, SameSite, secure), session validation and role authorization (NEGOCIO/EMPLEADO/CLIENTE), tenant scoping by negocioId, CSRF defenses, Google OAuth id_token validation, server-side input validation, secrets handling (.env, never in client), XSS/Prisma-injection-avoidance, MercadoPago webhook signature validation, and audit logging. Use when working on auth, API routes, webhooks, or sensitive data flows.
---

# Web Security (LT Manager)

Stack: bcryptjs + cookie firmada (server), Google OAuth (`google-auth-library`), MercadoPago (webhook `/api/webhooks/mercadopago`), Prisma/SQLite, Next.js App Router.

## 1. Autenticación

- Passwords: **bcryptjs** (hash con salt incluido). Nunca almacenar plaintext ni hash sin salt. Comparación con `bcrypt.compare`.
- Cookie de sesión: firmada (HMAC server-side), `httpOnly: true`, `SameSite: Lax`, `secure` en producción, `path: /`. Nunca leerla desde el cliente (JS).
- Al login/registro: regenerar cookie (rotar firma), `HttpOnly`, `maxAge` razonable (días), limpiar en logout.
- Google OAuth: validar `id_token` (firma + aud + issuer) con `google-auth-library`, NUNCA confiar en un token crudo del cliente. Vincular por `googleSub` (unique).
- `password` nullable (`String?`) en `Usuario` — quien entró solo por Google no tiene hash.

## 2. Autorización y scoping (regla dura)

- **Todo dato pertenece a un `negocioId`**. En API: sesión → `Miembro` del usuario → `miembro.negocioId`; filtrar TODAS las queries por ese id. Nunca usar `negocioId`/`usuarioId`/ids del body para decidir permisos.
- Roles: `Usuario.tipo` = NEGOCIO/EMPLEADO/CLIENTE; Miembro.rol = DUENIO/ADMIN/EMPLEADO. Definir matrix real por ruta (`+modulosPermitidos` de Miembro).
  - NEGOCIO/DUENIO: todo. ADMIN: mayoría, no cambiar dueño ni plan. EMPLEADO: agenda/cobro, no configuración de negocio ni productos. CLIENTE: solo su cuenta/reservas (`/cuenta/*`).
- Checks SIEMPRE del lado server (página y route handler). El cliente es 100% hostil.
- Recurso inexistente o ajeno → `403`/`404` SIN filtrar datos ni exponer existencia.

## 3. Ataques típicos (prevención activa)

- **CSRF**: cookies `SameSite=Lax` + verificar `Origin`/`Sec-Fetch-Site` en mutaciones sensibles (o token). Para acciones state-changing que vienen del mismo sitio con SPA, confirmar origin.
- **XSS**: React escapa por default. NUNCA `dangerouslySetInnerHTML` con data del usuario sin sanitizar; si un texto largo requiere formato, usar componentes propios seguros, no HTML incrustado.
- **SQL injection**: Prisma parametriza todo. No construir strings de consulta concatenando input. `contains` y `in` son seguros como parámetros.
- **Secretos**: todo en `.env` (DATABASE_URL, firma cookie, GOOGLE_CLIENT_*, MP_*, RESEND_*). NUNCA en cliente (`NEXT_PUBLIC_*` solo para públicos). No logear tokens ni cuerpos sensibles. El `client_secret_*.googleusercontent.com.json` NO se commitea (regla AGENTS).
- **Rate limiting**: login/recover/pago endpoint con límite (por IP) para evitar fuerza bruta y spam; al menos en `/api/auth/login`, `/api/auth/forgot`, `/api/auth/reset`.
- **Mass assignment / campos extra**: al parsear body, construir el payload con los campos permitidos explícitos (whitelist), nunca `{ ...req.body }`.

## 4. MercadoPago

- Webhook `/api/webhooks/mercadopago`: validar **firma/type** del evento (x-signature / HMAC con credenciales del bucket), no confiar en el cuerpo; verificar que el pago pertenece al `mpCustomerId`/`mpSubscriptionId` del negocio de la sesión.
- `planPendiente`/`planConfirmado`: estado transaccional; solo confirmar plan tras validar pago, y registrar Auditoria.
- Guardar `mpPaymentId` y estado; idempotencia (el webhook puede repetirse) → guardar por clave única y no duplicar cobros.
- Sitio `webhooks` públicos sin sesión: SIEMPRE validar firma antes de tocar base de datos.

## 5. Validación de input (server)

- Todo body: tipos (`Number.isInteger(Number(x))`), rangos, whitelists de estados permitidos (listas del schema), `trim` de strings, largo máximo, formato de email/tel.
- Montos: `>= 0`, redondeo a 2 decimales server-side; fuerza bruta de casting.
- Números: `parseInt`/`Number` + NaN check → `400` con `{ error: '...' }`.
- Nunca confiar en validaciones del browser (son UX).

## 6. Auditoría y privacidad

- Acciones sensibles (alta/baja de miembros, cambio de permisos, cobros grandes, cambios de plan) → registro `Auditoria` con `accion`, `detalle`, `usuarioId`, `negocioId`.
- Datos personales de clientes: mostrar solo lo necesario en URLs/páginas públicas (`/reservar/[negocioId]` expone nombre/telefono mínimos); no filtrar lista completa de clientes por API pública.
- `robots: noindex` en paneles.

## 7. Checklist

- [ ] Cookie httpOnly/SameSite/secure; sesión validada server-side en pages y API.
- [ ] query filtrada por `negocioId` de sesión; roles chequeados por ruta; `+modulosPermitidos`.
- [ ] Body con whitelist de campos; tipos/rangos/estados validados; sin `{ ...body }` al desparramar.
- [ ] Webhooks MP con firma validada + idempotencia; plan se confirma solo tras pago real.
- [ ] Cero secretos en cliente/logs; `.env` correcto; JSON de Google OAuth fuera del repo.
- [ ] Auditoria en acciones sensibles; sin datos ajenos filtrables en respuestas públicas.
- [ ] Rate limiting en endpoints de autenticación.