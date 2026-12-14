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

  const palabras = t.split(/\s+/).length;

  // Solo frases cortas: "ayuda a cargar un gasto de luz" o "dale, agenda a Juan" son pedidos.
  if (CAPACIDADES.test(t) && palabras <= 4) {
    return {
      decir:
        'Dime qué pasó y lo dejo anotado: cobros, ventas, fiado, gastos, turnos, bloqueos de agenda, compras de mercadería, clientes, precios y la caja. Te lo muestro y tú apruebas. También te digo quién te debe, cómo te fue en cualquier mes, quién no vuelve y te dejo mensajes de WhatsApp listos para enviar.',
      pasos: [],
    };
  }

  if (GRACIAS.test(t) && palabras <= 2) {
    return { decir: 'De nada. Si necesitas otra cosa, aquí estoy.', pasos: [] };
  }

  if (SALUDO.test(t) && palabras <= 4) {
    const cuenta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
    const partes = [];
    if (contexto?.turnosHoy) partes.push(cuenta(contexto.turnosHoy, 'turno', 'turnos'));
    if (contexto?.deudas) partes.push(cuenta(contexto.deudas, 'fiado sin cobrar', 'fiados sin cobrar'));
    if (Array.isArray(contexto?.stockBajo) && contexto.stockBajo.length) {
      partes.push(cuenta(contexto.stockBajo.length, 'producto para reponer', 'productos para reponer'));
    }
    const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0];

    const resumen = partes.length ? ` Hoy tienes ${lista}.` : '';
    return {
      decir: `Hola.${resumen} ¿Qué necesitas?`,
      pasos: [],
    };
  }

  return null;
}

