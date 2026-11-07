import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import prisma from './prisma';

// ─── Rate limit sobre Postgres ───
// El contador NO puede vivir en memoria: la app corre en Vercel serverless, así
// que un Map del proceso solo contaría lo que le toca a esa instancia y un
// ataque repartido entre varias lo esquivaría entero. En la base, todas las
// instancias ven el mismo número.

export const VENTANA = 15 * 60 * 1000; // 15 minutos
export const HORA = 60 * 60 * 1000;
const MS_POR_SEGUNDO = 1000;

// La IP se hashea antes de tocarla: la tabla no tiene por qué ser un registro
// de direcciones IP de visitantes.
function huella(valor) {
  return createHash('sha256').update(String(valor || '')).digest('hex').slice(0, 16);
}

// IP real del cliente. Detrás de Vercel, x-forwarded-for llega con lo que el
// visitante mandó pegado adelante, así que se toma el extremo derecho, que es el
// único que agrega la plataforma. x-vercel-forwarded-for es solo de Vercel.
export function ipDe(request) {
  const vercel = request.headers.get('x-vercel-forwarded-for');
  if (vercel) return vercel.split(',')[0].trim();
  const cadena = request.headers.get('x-forwarded-for');
  if (cadena) {
    const partes = cadena
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (partes.length) return partes[partes.length - 1];
  }
  return request.headers.get('x-real-ip') || 'desconocida';
}

// Arma la clave de una ventana. El número de ventana hace que el contador se
// renueve solo: pasada la ventana, la clave es otra y arranca en cero.
export function claveDe(accion, sujeto, ventanaMs = VENTANA, ahora = Date.now()) {
  return `${accion}:${huella(sujeto)}:${Math.floor(ahora / ventanaMs)}`;
}

// Decide si una petición se pasa de alguna compuerta y, opcionalmente, consume
// una unidad de cada una. Alcanza con que una sola dispare.
//
//   compuertas: [{ clave, limite }, ...]
//   contar:     false para solo consultar (login: se cuenta el fallo, no el acierto)
//
// Si la base no responde deja pasar: no conviene dejar el login abajo por un
// problema de infraestructura, y la consulta que viene igual necesita la base.
export async function excedido(compuertas, { ventanaMs = VENTANA, contar = true } = {}) {
  if (!compuertas?.length) return null;
  const ahora = Date.now();
  // La ventana no arranca en la primera petición: claveDe() numera ventanas
  // alineadas al epoch. Si el vencimiento se calculara como ahora + ventanaMs,
  // una fila creada al final de una ventana sobreviviría una ventana entera de
  // más y el Retry-After le pediría al usuario esperar casi 15 min de más.
  const finDeVentana = (Math.floor(ahora / ventanaMs) + 1) * ventanaMs;

  try {
    let peor = null;
    for (const { clave, limite } of compuertas) {
      if (!clave || !limite) continue;
      const fila = contar
        ? await prisma.rateLimit.upsert({
            where: { clave },
            create: { clave, cuenta: 1, venceEn: new Date(finDeVentana) },
            // El +1 es atómico en SQL: dos pedidos simultáneos no se pisan.
            update: { cuenta: { increment: 1 } },
          })
        : await prisma.rateLimit.findUnique({ where: { clave } });
      if (!fila || fila.cuenta <= limite) continue;
      const estado = {
        cuenta: fila.cuenta,
        limite,
        clave,
        reintentarEn: Math.max(
          1,
          Math.ceil((new Date(fila.venceEn).getTime() - ahora) / MS_POR_SEGUNDO),
        ),
      };
      if (!peor || estado.reintentarEn < peor.reintentarEn) peor = estado;
    }
    return peor;
  } catch (error) {
    console.error('rateLimit: no se pudo consultar el contador', error);
    return null;
  }
}

// Respuesta 429 con el header que los clientes necesitan para saber cuándo volver.
export function respuestaLimite(estado, mensaje = 'Demasiados intentos. Probá de nuevo en un rato.') {
  return NextResponse.json(
    { error: mensaje, reintentarEn: estado.reintentarEn },
    { status: 429, headers: { 'Retry-After': String(estado.reintentarEn) } },
  );
}

// Atajo para lo que ya está autenticado. El tope va por negocio y no por IP
// porque lo que se quiere proteger es la caja: cuando la IA se paga por llamada,
// el que la gasta es el negocio, sin importar desde qué casa se llame.
export async function limiteDeNegocio(negocioId, accion, limite, ventanaMs = HORA) {
  if (!negocioId || !limite) return null;
  return excedido([{ clave: claveDe(accion, `negocio:${negocioId}`, ventanaMs), limite }], {
    ventanaMs,
  });
}

// Las claves vencidas se van en el cron nocturno; esta es la red de seguridad
// para que la tabla no crezca sin control si el cron no corre.
export async function purgarVencidos() {
  const { count } = await prisma.rateLimit.deleteMany({
    where: { venceEn: { lt: new Date() } },
  });
  return count;
}
