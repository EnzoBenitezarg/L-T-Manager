// Intenciones que no necesitan modelo: saludar, preguntar qué puede hacer o
// agradecer. Siempre responden bien, aunque la IA esté lenta o caída.

function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,]/g, '')
    // Abreviaturas de chat: "q" y "k" son "que".
    .replace(/(^|\s)[qk](\s|$)/g, '$1que$2')
    .trim();
}

const SALUDO = /^(hola|holaa|holi|ola|buenas|buen dia|buenas tardes|buenas noches|hey|que tal)\b/;
const CAPACIDADES =
  /(que (podes|puedes|sabes) hacer|para que (servis|sirves)|en que (me )?podes ayudar|que funciones|comandos|ayuda|como funcionas)/;
const GRACIAS = /^(gracias|genial|perfecto|listo|ok|dale)\b/;

export function responderSimple(mensaje, contexto) {
  const t = normalizar(mensaje);
  if (!t) return null;

  if (CAPACIDADES.test(t)) {
    return {
      decir:
        'Puedo hacer cinco cosas: crear turnos, cobrar, anotar deudas, marcar lo que falta reponer y mostrarte la caja. También te explico cualquier pantalla y te llevo a donde necesites. Dime qué quieres hacer.',
      pasos: [],
    };
  }

  if (GRACIAS.test(t)) {
    return { decir: 'De nada. Si necesitas otra cosa, aquí estoy.', pasos: [] };
  }

  if (SALUDO.test(t) && t.split(' ').length <= 4) {
    const partes = [];
    if (contexto?.turnosHoy) partes.push(`${contexto.turnosHoy} turnos`);
    if (contexto?.deudas) partes.push(`${contexto.deudas} deudas`);
    if (Array.isArray(contexto?.stockBajo) && contexto.stockBajo.length) {
      partes.push(`${contexto.stockBajo.length} productos con poco stock`);
    }

    const resumen = partes.length ? ` Hoy tienes ${partes.join(', ')}.` : '';
    return {
      decir: `Hola.${resumen} ¿Qué necesitas?`,
      pasos: [],
    };
  }

  return null;
}

