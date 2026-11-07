# Arquitectura — B&T Manager

Documento corto para orientarse. La visión de producto vive en `IDEAS.md`; el detalle de pantallas,
flujo por flujo, vive en el vault de Obsidian.

## Qué es

SaaS multi-negocio para negocios chicos argentinos: agenda, cobros, stock, caja y un agente de IA.
Cada negocio es un inquilino aislado: toda consulta filtra por `negocioId`.

## Stack

| Pieza | Versión |
|---|---|
| Next.js | 16 (App Router, JavaScript plano) |
| React | 19 |
| Base | PostgreSQL en Neon |
| ORM | Prisma 6 |
| Estilos | CSS Modules + tokens en `src/app/globals.css` |
| Auth | Cookie firmada HMAC (`lt_session`) + bcrypt + Google OAuth |
| Pagos | MercadoPago Checkout Pro |
| Mails | Resend |
| IA | Cloudflare Workers AI |
| Tests | `node --test` (lógica pura) |

## Carpetas

    src/app            rutas y páginas (App Router)
      (auth)           login, registro, plan, home
      (negocio)        panel del negocio
      (cliente)        portal del cliente
      api              116 rutas
    src/components     UI, layout y el agente (components/agente)
    src/lib            reglas de negocio, permisos, planes, IA
    prisma             schema y migraciones

## Autenticación y permisos

- `getUsuario()` lee la cookie; `getNegocioActivo()` resuelve el inquilino.
- Guardianes en `src/lib/apiSegura.js`: `exigirNegocio`, `exigirAdmin`, `exigirModulo`.
- Roles: `DUENIO`, `ADMIN`, `EMPLEADO`. Los módulos privados se validan en el servidor.

## Agente

- `src/components/agente/`: bichito, burbuja, proveedor y ejecutor.
- `src/lib/agente/`: contexto del negocio, validación de pasos, router local, guías.
- `POST /api/agente` interpreta el pedido y devuelve pasos; `POST /api/agente/lote` crea en lote.
- El modelo solo puede tocar controles que existen: recibe un catálogo de señuelos `[data-agente]`.

## Comandos

    npm run dev          desarrollo
    npm run build        build de producción
    npm run lint         eslint
    npm test             tests de lógica pura
    npm run db:migrate   migración nueva
    npm run db:deploy    aplicar migraciones en producción
    npm run db:generate  regenerar el cliente Prisma

## Variables de entorno

Ver `.env.ejemplo`. Las críticas: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `SESSION_SECRET`, `APP_URL`,
`MERCADOPAGO_ACCESS_TOKEN`, `RESEND_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

La demo se controla con `DEMO_ENABLED` y `NEXT_PUBLIC_DEMO`; los datos legales, con `LEGAL_*`.

## Convenciones

- JavaScript, sin TypeScript. Componentes en `.jsx`, lógica en `.js`.
- Una ruta de API por carpeta con `route.js`; siempre pasa por `apiSegura`.
- Dinero en `Float` (deuda técnica conocida: migrar a centavos).
- Nada de Tailwind: CSS Modules y tokens.
- Textos en español rioplatense, con palabras del mostrador.
