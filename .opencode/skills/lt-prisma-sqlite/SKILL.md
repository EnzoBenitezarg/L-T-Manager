---
name: lt-prisma-sqlite
description: Prisma 6 + SQLite conventions for LT Manager (schema at prisma/schema.prisma, DB file prisma/negocio.db). Covers SQLite limitations (no enums, money as Float in ARS, DateTime handling, JSON stored as String, N:M via relations, string role fields), schema-edit workflow (db push + db generate + reseed), query patterns (select/include, nested writes, transactions), N+1 avoidance, delete/cascade semantics, and indexing. Use whenever writing data-access code or touching the schema.
---

# Prisma 6 + SQLite (LT Manager)

Schema real: `prisma/schema.prisma` (modelos: Usuario, Negocio, Miembro, Cliente, Servicio, Turno, Pago, Producto, Combo, Venta, Horario, Caja, Deuda/DeudaAbono, Promo, GiftCard, Presupuesto, Proveedor/Compra, MovimientoStock, Auditoria, MensajeProgramado...).

## 1. Convenciones del schema (respetar las existentes)

- IDs **Int autoincrement** (no UUID). Datos con dinero en **Float** (precios ARS), no Decimal.
- **Sin enums en SQLite**: los campos tipo/estado/rol son `String` con default y listas de valores en comentario (ej: `estado String @default("PENDIENTE") /* PENDIENTE, COMPLETADO, ... */`). Validar contra la lista en el server, nunca confiar en el cliente.
- **JSON como String**: `config`, `modulos`, `etiquetas`, `modulosPermitidos` son `String?` con JSON serializado. Parsear con `JSON.parse`/`JSON.stringify` con try/catch.
- `DateTime` con `@default(now())` para `creadoEn`; fechas de negocio (`fecha`) DateTime, horas de agenda como `String "09:00"`.
- Multi-tenant: casi toda entidad lleva `negocioId` + `negocio` relation. Al queryear, filtrar SIEMPRE por `negocioId` de la sesión. NUNCA devolver datos de otro negocio.
- Snapshot pattern: `Pago.promoId`/`VentaItem.nombre`/`CompraItem.costoUnitario` guardan la foto del momento — no re-derivar de la tabla madre.

## 2. SQLite límites que afectan queries

- Sin `ILIKE`: usar `contains` (case-insensitive en ASCII por SQLite) con `mode: 'insensitive'` en Prisma.
- Fechas: `new Date` y queries con `gte`/`lte` (ISO). Contar y agrupar por fecha: traer datos y agrupar en JS (o query por rango), no SQL group-by avanzado.
- Concurrencia leve: SQLite es single-writer; transacciones cortas y seriables. Prisma ya reintenta `SQLITE_BUSY` por default en la mayoría de los casos. No mantener transacciones abiertas largo tiempo (nginx/proxy idle).
- `Float` con montos: sumar en la query con `aggregate({ _sum: { monto: true } })` y redondear a 2 decimales en el server antes de devolver.

## 3. Query patterns (eficientes)

- **Siempre** `select` explícito o `include` acotado. Nunca traer todo el modelo ni listas completas sin `take`/`skip`/`orderBy`.
- Nested create: `prisma.turno.create({ data: { cliente: { connect: { id } }, servicio: { connect: { id } }, ... } })`.
- Transaction para operaciones compuestas (cobro = crear Pago + marcar Turno COMPLETADO + sumar Caja + Auditoria) con `prisma.$transaction([...])`.
- Contadores: `count` / `groupBy` para badges y resúmenes, evitar traer arrays solo para `.length`.
- Una consulta con `include` anidado correctamente filtrado > muchos `await` en loop (N+1).
- Caso `Pago.turno.cliente`: `include: { turno: { include: { cliente: true } } }`.

## 4. Deleciones y cascada

- `onDelete: Cascade` solo en `MensajeProgramado` (relaciones `turno/cliente/negocio`). El resto exige `DELETE` manual o `onDelete: SetNull` en opcionales.
- **No dejar huérfanos**: al borrar cliente, enviar turnos/esperas/deudas/referencias (anular o reasignar). Verificar relaciones antes de `delete`.
- `@@unique` compuestos ya en: Miembro(usuarioId,negocioId), Cliente(negocioId,usuarioId), Horario(negocioId,diaSemana), Caja(negocioId,fecha), MensajeProgramado(negocioId,tipo,turnoId). Usarlos para upsert (`prisma.x.upsert`) en vez de leer+crear.

## 5. Workflow de schema

- Cambios en `schema.prisma` → `npm run db:push` (SQLite, sin migraciones) + `npm run db:generate`. Si tocá el seed → `npm run seed`.
- Regla AGENTS: al terminar una tarea, `npm run build` y `npm run db:push` si cambió el schema.
- No borrar columnas que el código usa (app exigente al arrancar con datos viejos). Hacer cambios atómicos y probar build.
- El `.db` está commiteado (`prisma/negocio.db`); si lo corrompés, regenerar desde `seed`.

## 6. Recetas frecuentes

- **Rango de día**: `const from = new Date(fecha); from.setHours(0,0,0,0); const to = new Date(fecha); to.setHours(23,59,59,999);` y filtrar `fecha: { gte: from, lte: to }`.
- **Agenda del día**: incluir `cliente`, `servicio`, `profesional` para el dashboard de turnos; pintar estado/color profesional.
- **Caja**: por `negocioId+fecha` (unique), usar `upsert` al abrir/cerrar.
- **Suma de cobros por método**: `groupBy({ by: ['metodo'], _sum: { monto: true } })`.
- **Lead scoring muy simple**: nada; SQLite no escala analytics — se agrega en JS.

## 7. Checklist

- [ ] Query filtrada por `negocioId` de sesión (nunca del body).
- [ ] `select`/`include` acotados; sin N+1; `$transaction` en operaciones compuestas.
- [ ] Valores de roles/estados validados contra la lista string previa, server-side.
- [ ] JSON parseado con try/catch; montos redondeados; fechas por rango con setHours.
- [ ] db:push + db:generate si tocó schema; build sin errores.