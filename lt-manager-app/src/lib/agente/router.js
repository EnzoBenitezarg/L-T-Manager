// Router local: resuelve pedidos de navegación sin llamar al modelo (cero tokens).
// Puro: recibe el texto y la lista de destinos, no toca el DOM.

const PREGUNTA =
  /^\s*(c[oó]mo|qu[eé]|d[oó]nde|cu[aá]ndo|cu[aá]l|por qu[eé]|para qu[eé]|explic|ayuda|sab[eé]s|ten[eé]s|hay|mostrame c[oó]mo)/i;

// Pedidos de hacer algo, no de ir a un lado: "cargá 5 clientes" no es "andá a clientes".
// "agenda" a secas queda afuera porque también es el nombre de una pantalla.
const ACCION =
  /^\s*(carg(a|ar|ame)|cre(a|ar|ame)|anot(a|ar|ame)|agreg(a|ar|ame)|agend(ar|ame)|registr(a|ar|ame)|borr(a|ar|ame)|elimin(a|ar|ame)|sum(a|ar|ame)|pon(e|er|me)|reserv(a|ar|ame)) /;

// Algo que pasó con plata: "cobra el turno de Juan" no es "andá a turnos".
const PLATA =
  /\b(cobr(a|ale|ame|ar a|ar el|e|ele)|vend(e|i|io|ele|imos)|pag(o|ue|aron)|deb(e|en|ia)|fi(ale|alo|e)|abono|(abr|cerr)\w* (la )?caja|se (llevo|corto|hizo))\b/;

// Sinónimos del mostrador: la gente no dice "Panorama" ni "Configuración".
const SINONIMOS = {
  '/dashboard': ['panel', 'inicio', 'hoy', 'tablero'],
  '/turnos': ['turno', 'turnos', 'agenda', 'citas', 'calendario'],
  '/clientes': ['cliente', 'clientes', 'socios', 'gente'],
  '/servicios': ['servicio', 'servicios', 'cortes', 'precios'],
  '/productos': ['producto', 'productos', 'stock', 'mercaderia'],
  '/ventas': ['venta', 'ventas', 'vender', 'mostrador', 'caja'],
  '/cobros': ['cobro', 'cobros', 'cobrar', 'deudas', 'fiado', 'fiados', 'plata'],
  '/gastos': ['gasto', 'gastos', 'egresos', 'caja chica'],
  '/compras': ['compra', 'compras', 'proveedor', 'proveedores', 'reponer'],
  '/panorama': ['numeros', 'panorama', 'estadisticas', 'reportes', 'balance'],
  '/mensajes': ['mensajes', 'whatsapp', 'difusion', 'avisos'],
  '/presupuestos': ['presupuesto', 'presupuestos', 'cotizacion', 'cotizaciones'],
  '/configuracion': ['configuracion', 'ajustes', 'opciones'],
  '/clases': ['clases', 'clase', 'horarios'],
  '/mizona': ['mi zona', 'mi agenda'],
  '/ia': ['asistente', 'ia'],
};

export function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Distancia de edición acotada: sirve para tolerar uno o dos errores de tipeo.
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let anterior = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = fila[j];
      fila[j] = Math.min(
        fila[j] + 1,
        fila[j - 1] + 1,
        anterior + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      anterior = temp;
    }
  }
  return fila[b.length];
}

export function esPregunta(texto) {
  return PREGUNTA.test(texto || '');
}

// Devuelve el destino que mejor matchea, o null si es pregunta o no hay match.
export function elegirDestino(texto, destinos = []) {
  if (esPregunta(texto) || ACCION.test(normalizar(texto)) || PLATA.test(normalizar(texto))) return null;

  const t = ` ${normalizar(texto)} `;
  let elegido = null;
  let puntaje = 0;

  for (const destino of destinos) {
    const ruta = destino.href || '';
    const palabras = new Set([
      normalizar(destino.texto || ''),
      ...(SINONIMOS[ruta] || []),
    ]);

    for (const palabra of palabras) {
      if (palabra.length < 3) continue;

      let puntos = 0;
      if (t.includes(` ${palabra} `)) puntos = palabra.length + 4;
      else if (t.includes(palabra)) puntos = palabra.length + 1;
      else if (t.trim().length <= 14 && distancia(t.trim(), palabra) <= 1) puntos = 6;

      if (puntos > puntaje) {
        puntaje = puntos;
        elegido = destino;
      }
    }
  }

  return elegido;
}
