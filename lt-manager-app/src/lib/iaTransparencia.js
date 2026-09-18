// Transparencia de IA (EU AI Act Art. 50 / proyectos AR de IA)
// Módulo client-safe: sólo constantes de texto/versión. El registro de
// disclosure se hace con un import dinámico de Prisma para no arrastrarlo
// al bundle del cliente.

export const VERSION_TRANSPARENCIA_IA = 'ia-2026-08-v1';

export const ETIQUETA_IA = 'Generado con IA';

export const TEXTO_IA_CORTO =
  'Estás interactuando con un asistente de IA. Puede equivocarse; revisá la información importante antes de usarla.';

export const TEXTO_IA_LARGO = `${TEXTO_IA_CORTO} Las respuestas se generan automáticamente y no reemplazan tu criterio profesional.`;

export const TEXTO_IA_CARGA_ASISTIDA =
  'Esta carga está asistida por IA: revisá los datos antes de guardar.';

// Registro de disclosure para auditoría interna (evidencia ante autoridades).
// Best-effort: nunca debe romper la respuesta de IA.
export async function registrarDisclosure({
  negocioId,
  usuarioId = null,
  superficie = 'CHAT_IA',
  version = VERSION_TRANSPARENCIA_IA,
} = {}) {
  if (!negocioId) return;
  try {
    const { default: prisma } = await import('@/lib/prisma');
    await prisma.auditoria.create({
      data: {
        accion: 'IA_DISCLOSURE',
        detalle: JSON.stringify({ superficie, version }),
        negocioId,
        usuarioId,
      },
    });
  } catch {
    // silencioso a propósito
  }
}
