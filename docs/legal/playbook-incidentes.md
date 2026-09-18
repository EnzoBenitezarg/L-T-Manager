# Playbook de incidentes de seguridad — L&T Manager

> Documento **interno**. No se publica en `public/`. Complementa el Aviso de seguridad
> (`/legal/seguridad`) y los plazos de retención (`src/lib/retencion.js`).

## 1. Objetivo

Detectar, contener, evaluar, notificar y registrar incidentes de seguridad que afecten datos
personales, con foco en el plazo de **72 horas** para notificar cuando exista riesgo para los
derechos de las personas (RGPD Art. 33; estándar previsto por las reformas de la ley argentina).

## 2. Clasificación rápida

| Nivel | Ejemplo | Acción inicial |
|-------|---------|----------------|
| Bajo | Error de configuración sin exposición de datos | Registrar y corregir |
| Medio | Acceso indebido acotado / dato de un cliente expuesto | Contener + evaluar notificación |
| Alto | Credenciales comprometidas, brecha masiva, caída con pérdida de integridad | Contener + notificar |

## 3. Pasos

1. **Detectar y registrar**: anotar fecha/hora, fuente (alerta, reporte externo, revisión), sistemas afectados.
2. **Contener**: revocar sesiones/tokens, rotar credenciales (`.env`, Cloudflare, Resend, Google OAuth), aislar el componente.
3. **Evaluar**: qué datos, cuántas personas, si hay riesgo para sus derechos.
4. **Notificar** (si hay riesgo):
   - Afectados: dentro de las 72 h, en lenguaje claro.
   - Autoridad de control competente (AAIP en AR / AEPD u otra en UE).
   - Canal interno del responsable si el incidente toca datos de clientes de un negocio.
5. **Resolver y verificar**: cerrar la causa raíz, monitorear y confirmar que no se repite.
6. **Registrar el cierre**: causa raíz, acciones, tiempos y lecciones aprendidas.

## 4. Contactos

- Seguridad: `seguridad@ltmanager.com`
- Protección de datos: `privacidad@ltmanager.com`

## 5. Evidencia

Conservar un registro interno de incidentes (sin datos personales innecesarios) por al menos
24 meses, alineado a las tablas de retención.
