---
name: testing
description: Testing strategy and setup for LT Manager (currently no test runner). Covers introducing Vitest + React Testing Library for unit/component tests, testing API route handlers with a seeded SQLite temp DB, mocking the Prisma singleton, accessibility assertions, and wiring a test script + CI. Use ONLY when the user asks to introduce tests; never assume a runner exists before checking package.json.
---

# Testing (LT Manager)

Estado actual: **el repo NO tiene test runner ni scripts de test**. Antes de proponer tests, confirmar con el usuario el alcance (unit de utilidades / componentes / API routes / e2e no).

## 1. Setup (cuando se pida)

- `vitest` + `@testing-library/react` + `@testing-library/jest-dom` + `@testing-library/user-event` (devDependencies). JS, sin TS.
- Script: `"test": "vitest run"`, `"test:watch": "vitest"`.
- Config base: `vitest.config.mjs` con `react` + `environment: 'jsdom'` (componentes) y un segundo proyecto/environment `node` para API; alias `@` a `src`.

## 2. Qué testear (prioridad)

1. **Utilidades puras** en `src/lib` (helpers de fecha/hora de agenda, cálculo de saldo de deuda, parseo de JSON seguro, validaciones de estado de turno, plantillas de MensajeProgramado, montos ARS).
2. **API route handlers**: flujos de negocio reales (cobro → Turno COMPLETADO + Caja + Auditoria; crear turno validando horario; permisos por rol y `negocioId`). Usar `prisma/negocio.db` clonada a temp, `db:push` y `seed` una vez, o mock del singleton.
3. **Componentes críticos** con RTL: agenda (render + marcar completado), formulario de turno (validación + submit deshabilitado), toggles de configuración (Apariencia), badges de estado, confirmaciones destructivas.
4. **Auth**: login OK / password incorrecto / rol denegado (unit de la función de sesión, no e2e).

## 3. Estrategia con Prisma

- No testear contra la DB de dev: usar DB temporal `file:./test.db`, correr `prisma db push` + `seed` (o fixture mínimo).
- Para unit de handlers sin tocar disco: `vi.mock('../src/lib/prisma')` devolviendo fixtures en memoria.
- Limpiar entre tests (borrar test.db) para determinismo. Correr tests en serie con SQLite (single-writer).
- No confiar en idempotencia: cada test provee sus datos.

## 4. Accesibilidad en tests

- Con RTL: `getByRole`, `queryByRole`, `expect(screen.getByRole('button', { name: 'Cobrar' }))`. Fallos de role = problemas de accesibilidad reales.
- `userEvent` (no `fireEvent`) para clicks y typing, que ejercita la interacción real del usuario.

## 5. Alcance / honestidad

- Si el usuario solo quiere "testear la función X", escribir el unit mínimo — no montar el framework para todo el repo de una.
- e2e (Playwright) NO se propone por defecto: es un proyecto chico en JS/App Router; más valor por peso tiene la combinación API + componentes + utils.
- Mantener `npm run build` y `npm run lint` verdes tras agregar tests/scripts.

## 6. Checklist

- [ ] Preguntar alcance al usuario antes de introducir runner.
- [ ] Vitest configurado con jsdom + node; script `test`.
- [ ] DB temp + `db push`/fixture para handlers; mock del singleton para units.
- [ ] Roles (getByRole) y userEvent; cero `fireEvent` innecesario.
- [ ] Build + lint siguen verdes.