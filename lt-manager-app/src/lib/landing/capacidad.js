// ¿Este aparato puede con la escena 3D de la portada?
// Puro: recibe lo que se midió en el navegador y decide. Lo usan la portada y los tests.
//
// 'completa': escena 3D en vivo (iPhone, Android de gama media para arriba, compu).
// 'liviana':  imagen de la misma escena con un movimiento suave en CSS
//             (celulares de 2 o 3 GB como el Samsung A02, ahorro de datos,
//             movimiento reducido o sin WebGL).

const REDES_LENTAS = new Set(['slow-2g', '2g', '3g']);
// Placas que en realidad dibujan con el procesador.
const PLACA_POR_SOFTWARE = /swiftshader|llvmpipe|software|basic render|mali-4|adreno \(tm\) [23]\d\d\b/i;

export function decidirEscena({
  reducido = false,
  webgl = true,
  placa = '',
  memoria, // navigator.deviceMemory: solo Chrome/Android lo da (redondeado: 0.5, 1, 2, 4, 8)
  nucleos, // navigator.hardwareConcurrency
  ahorroDatos = false,
  red, // navigator.connection.effectiveType
} = {}) {
  if (reducido) return 'liviana';
  if (!webgl) return 'liviana';
  if (placa && PLACA_POR_SOFTWARE.test(placa)) return 'liviana';
  if (ahorroDatos) return 'liviana';
  if (red && REDES_LENTAS.has(red)) return 'liviana';
  if (typeof memoria === 'number' && memoria < 4) return 'liviana';
  // Safari no informa la memoria y redondea los núcleos: ahí solo frena un
  // número muy bajo. Con la memoria a la vista, menos de 4 núcleos es gama baja.
  if (typeof nucleos === 'number') {
    if (nucleos < 2) return 'liviana';
    if (typeof memoria === 'number' && nucleos < 4) return 'liviana';
  }
  return 'completa';
}

// Mide en el navegador. Fuera del navegador (o si algo falla) elige la liviana.
export function medirAparato() {
  if (typeof window === 'undefined') return { webgl: false };
  const nav = window.navigator || {};
  const conexion = nav.connection || {};
  let webgl = false;
  let placa = '';
  try {
    const lienzo = document.createElement('canvas');
    const gl = lienzo.getContext('webgl2') || lienzo.getContext('webgl');
    if (gl) {
      webgl = true;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      placa = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    webgl = false;
  }
  return {
    reducido: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false,
    webgl,
    placa,
    memoria: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    nucleos: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    ahorroDatos: Boolean(conexion.saveData),
    red: conexion.effectiveType,
  };
}
