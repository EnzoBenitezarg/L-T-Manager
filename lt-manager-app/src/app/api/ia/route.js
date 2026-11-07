import { exigirModulo } from '@/lib/apiSegura';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { leerSesion } from '@/lib/auth';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { registrarDisclosure } from '@/lib/iaTransparencia';
import { prepararAccion, catalogoParaPrompt } from '@/lib/iaHerramientas';
import { puedeConsultarIA, patchConsultaIA, mensajeCuotaAgotada } from '@/lib/iaCuota';

const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const MODELO_TIMEOUT_MS = 45000;

// Instrucción extra cuando la consulta viene del modo voz (respuestas breves)
const INSTRUCCION_BREVE =
  'MODO VOZ: el usuario te está hablando, así que respondé BREVE y directo. Máximo 1-3 oraciones, con el dato clave al inicio (generalmente un monto en pesos o una conclusión). Sin tablas, sin listas largas, sin encabezados ni markdown pesado.';

async function obtenerContextoDelNegocio(negocioId) {
  const [
    clientes,
    servicios,
    productos,
    turnosHoy,
    pagosMes,
    gastosMes,
    deudores,
    stockBajo,
    turnosSemana,
    ventas,
    ventasMes,
    turnosProximos,
    miembros,
  ] = await Promise.all([
    prisma.cliente.findMany({
      where: { negocioId },
      select: { id: true, nombre: true, telefono: true, email: true },
      orderBy: { creadoEn: 'desc' },
      take: 100,
    }),
    prisma.servicio.findMany({
      where: { negocioId },
      select: { id: true, nombre: true, precio: true, duracion: true },
    }),
    prisma.producto.findMany({
      where: { negocioId },
      select: { id: true, nombre: true, precio: true, stock: true, stockMinimo: true },
    }),
    prisma.turno.count({
      where: { negocioId, fecha: { gte: inicioDelDia(), lte: finDelDia() } },
    }),
    prisma.pago.aggregate({
      where: { negocioId, fecha: { gte: inicioDelMes() } },
      _sum: { monto: true },
      _count: true,
    }),
    prisma.gasto.aggregate({
      where: { negocioId, fecha: { gte: inicioDelMes() } },
      _sum: { monto: true },
    }),
    prisma.turno.findMany({
      where: { negocioId, estado: 'FALTA_PAGAR' },
      select: { id: true, cliente: { select: { nombre: true } } },
    }),
    prisma.producto.findMany({
      where: { negocioId, stockMinimo: { gt: 0 } },
      select: { stock: true, stockMinimo: true },
    }),
    prisma.turno.count({
      where: { negocioId, fecha: { gte: inicioDeSemana() } },
    }),
    prisma.venta.findMany({
      where: { negocioId },
      include: { items: true },
    }),
    prisma.venta.findMany({
      where: { negocioId, fecha: { gte: inicioDelMes() } },
      include: { items: true },
    }),
    prisma.turno.findMany({
      where: { negocioId, fecha: { gte: inicioDelDia() }, estado: { not: 'CANCELADO' } },
      select: {
        id: true,
        fecha: true,
        estado: true,
        cliente: { select: { nombre: true } },
        servicio: { select: { nombre: true } },
      },
      orderBy: { fecha: 'asc' },
      take: 30,
    }),
    prisma.miembro.findMany({
      where: { negocioId, activo: true },
      select: { id: true, rol: true, usuario: { select: { nombre: true } } },
    }),
  ]);

  const deudoresCount = deudores.length;
  const stockBajoCount = stockBajo.filter((p) => p.stock <= p.stockMinimo).length;

  // Ventas de productos: totales y por producto
  const totalVentasMes = ventasMes.reduce((acc, v) => acc + v.items.reduce((a, i) => a + i.cantidad * Number(i.precio), 0), 0);
  const ventasPorProducto = {};
  ventas.forEach((v) => {
    v.items.forEach((i) => {
      ventasPorProducto[i.nombre] = (ventasPorProducto[i.nombre] || 0) + i.cantidad * Number(i.precio);
    });
  });
  const vendidos = new Set(Object.keys(ventasPorProducto));
  const productosNoVendidos = productos.filter((p) => !vendidos.has(p.nombre)).map((p) => p.nombre);
  const resumenVentasProducto = Object.entries(ventasPorProducto)
    .map(([n, monto]) => `${n}: $${monto}`)
    .join(', ');

  // Lo que cada cliente gastó en turnos (cobros) y cuántos turnos tiene
  const pagosCliente = await prisma.pago.findMany({
    where: { negocioId },
    select: { monto: true, turno: { select: { clienteId: true } } },
  });
  const turnosCliente = await prisma.turno.groupBy({
    by: ['clienteId'],
    where: { negocioId },
    _count: { id: true },
  });
  const montoPorCliente = {};
  pagosCliente.forEach((p) => {
    if (p.turno?.clienteId) montoPorCliente[p.turno.clienteId] = (montoPorCliente[p.turno.clienteId] || 0) + Number(p.monto);
  });
  const turnosPorClienteMap = {};
  turnosCliente.forEach((t) => {
    if (t.clienteId) turnosPorClienteMap[t.clienteId] = t._count.id;
  });

  const resumenClientes = clientes
    .slice(0, 40)
    .map((c) => `${c.nombre}${c.telefono ? ' (tel: ' + c.telefono + ')' : ''} — ${turnosPorClienteMap[c.id] || 0} turnos, gastó $${montoPorCliente[c.id] || 0}`)
    .join(' | ');

  // Índice de referencias: sin esto la IA conoce los nombres pero no puede
  // señalar un registro puntual, y las acciones sobre "este cliente" fallarían.
  const dosDig = (n) => String(n).padStart(2, '0');
  const fechaCorta = (d) =>
    `${d.getFullYear()}-${dosDig(d.getMonth() + 1)}-${dosDig(d.getDate())} ${dosDig(d.getHours())}:${dosDig(d.getMinutes())}`;

  const filas = [
    `CLIENTES (id=nombre): ${clientes.map((c) => `${c.id}=${c.nombre}`).join('; ') || 'ninguno'}`,
    `SERVICIOS (id=nombre): ${servicios.map((s) => `${s.id}=${s.nombre}`).join('; ') || 'ninguno'}`,
    `PRODUCTOS (id=nombre): ${productos.map((p) => `${p.id}=${p.nombre}`).join('; ') || 'ninguno'}`,
    `TURNOS PRÓXIMOS (id=fecha cliente/servicio): ${
      turnosProximos
        .map((t) => `${t.id}=${fechaCorta(new Date(t.fecha))} ${t.cliente?.nombre || '?'}/${t.servicio?.nombre || '?'} (${t.estado})`)
        .join('; ') || 'ninguno'
    }`,
    `PROFESIONALES (id=nombre): ${
      miembros
        .map((m) => `${m.id}=${m.usuario?.nombre || 'sin nombre'}`)
        .join('; ') || 'ninguno'
    }`,
  ];

  return `Resumen del negocio:
- ${clientes.length} clientes registrados: ${resumenClientes || 'Ninguno'}
- Servicios: ${servicios.map((s) => `${s.nombre} ($${s.precio}, ${s.duracion} min)`).join(', ') || 'Ninguno'}
- Productos: ${productos.map((p) => `${p.nombre} (stock: ${p.stock}, $${p.precio})`).join(', ') || 'Ninguno'}
- Turnos hoy: ${turnosHoy}
- Turnos esta semana: ${turnosSemana}
- Ingresos por cobros de turnos del mes: $${pagosMes._sum.monto || 0} (${pagosMes._count} cobros)
- Ingresos por venta de productos del mes: $${totalVentasMes}
- Gastos del mes: $${gastosMes._sum.monto || 0}
- Deudores (falta pagar): ${deudoresCount}${deudores.length ? ` (${deudores.map((d) => d.cliente?.nombre).filter(Boolean).join(', ')})` : ''}
- Productos con stock bajo: ${stockBajoCount}
- Ventas de productos por artículo (históricas): ${resumenVentasProducto || 'Ninguna'}
- Productos que aún no se vendieron: ${productosNoVendidos.join(', ') || 'Ninguno'}

ÍNDICE DE REFERENCIAS (usá estos ids cuando propongas una acción):
${filas.join('\n')}`;
}

function inicioDelDia() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function finDelDia() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

function inicioDelMes() {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function inicioDeSemana() {
  const d = new Date();
  const dia = d.getDay() === 0 ? 7 : d.getDay();
  d.setDate(d.getDate() - (dia - 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

function jsonError(mensaje, tipo, status) {
  return NextResponse.json({ error: mensaje, tipo, status }, { status });
}

/**
 * Saca el bloque [ACCION] del texto que devolvió el modelo. Devuelve el texto
 * que hay que mostrarle al usuario (sin el bloque, que es ruido interno) y el
 * JSON de la acción propuesta, o null si no propuso nada.
 */
function extraerAccion(respuesta) {
  const patron = /\[ACCION\]\s*([\s\S]*?)\s*\[\/ACCION\]/i;
  const match = respuesta.match(patron);
  if (!match) return { texto: respuesta, accion: null, error: null };

  const sinBloque = respuesta.replace(match[0], '').replace(/\n{3,}/g, '\n\n').trim();

  const crudo = match[1]
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    const datos = JSON.parse(crudo);
    if (!datos || typeof datos !== 'object' || typeof datos.tool !== 'string') {
      return { texto: sinBloque, accion: null, error: 'la acción no tiene un "tool" válido' };
    }
    return { texto: sinBloque, accion: { tool: datos.tool, args: datos.args || {} }, error: null };
  } catch {
    return { texto: sinBloque, accion: null, error: 'no pude interpretar el JSON de la acción' };
  }
}

export async function POST(request) {
  const ctxGuard = await exigirModulo('ia');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const tope = await limiteDeNegocio(negocio.id, 'ia:chat', 30);
  if (tope) return jsonError('Llegaste al tope de consultas del asistente. Se reinicia en una hora.', 'LIMITE', 429);

  // Cuota mensual del plan. Se cuenta en la cuenta dueña del negocio para que
  // en Multi las consultas se compartan entre locales.
  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { id: true, plan: true, iaConsultasMes: true, iaMes: true },
  });
  const cuota = puedeConsultarIA(duenio?.plan, duenio);
  if (!cuota.permitido) {
    return jsonError(mensajeCuotaAgotada(cuota.limite), 'CUOTA_IA', 402);
  }

  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID) {
    return jsonError(
      'El asistente no está configurado. Faltan las credenciales de Cloudflare (CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID) en el archivo .env.',
      'SIN_CONFIGURAR',
      500
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError('La solicitud enviada no es válida. Volvé a intentar.', 'REQ_INVALIDA', 400);
  }

  const mensaje = body?.mensaje?.trim();
  if (!mensaje) {
    return jsonError('Escribí una pregunta antes de enviar.', 'SIN_MENSAJE', 400);
  }

  // Historial de conversacion (ultimos N mensajes para contexto)
  const historial = Array.isArray(body?.historial) ? body.historial.slice(-6) : [];
  const breve = body?.breve === true;

  let contexto;
  try {
    contexto = await obtenerContextoDelNegocio(negocio.id);
  } catch (error) {
    console.error('Error al obtener contexto:', error);
    return jsonError(
      'No se pudieron leer los datos de tu negocio. Probá de nuevo en unos instantes.',
      'ERROR_CONTEXTO',
      500
    );
  }

  const guiaApp = `GUÍA DE LA PLATAFORMA (para ayudar al usuario a usar la web):
SECCIONES Y CÓMO SE USA CADA UNA:
- Dashboard (/dashboard): vista general. Muestra estadísticas (ingresos, turnos, cobros), un gráfico, el top de clientes, los turnos del día, los deudores y el stock bajo de un vistazo.
- Turnos (/turnos): para agendar y administrar turnos. El selector arriba cambia entre vista de DÍA, SEMANA y MES (calendario). El botón "+ Nuevo turno" agenda un nuevo turno (cliente, servicio, día y hora y profesional). Desde acá también se pueden mover turnos entre horas o días.
- Clientes (/clientes): alta, edición y lista de clientes (nombre, teléfono, email, notas, etiquetas). Desde acá se ve la ficha de cada cliente.
- Servicios (/servicios): para crear los servicios que ofrece el negocio, con su precio y duración en minutos. Son la base para los turnos.
- Productos (/productos): alta de productos con precio, costo y stock (y un stock mínimo de alerta). Se usan en las ventas.
- Cobros (/cobros): registro y seguimiento de cobros de turnos y deudas. Acá se marcan clientes morosos ("Marcar como debe") y se registran abonos.
- Ventas (/ventas): concentra el cobro de turnos y la venta de productos. Dentro hay "Cobro rápido" (cobra un turno pendiente con un click, eligiendo método de pago) y "Venta rápida de productos" (elegís producto y cantidad, se cobra y descuenta stock automáticamente). También hay una pestaña "Historial" con todos los ingresos.
- Gastos (/gastos): registro de los gastos del negocio (concepto, monto, categoría, fecha).
- Panorama (/panorama): la foto del negocio en los últimos 30 días: ingresos diarios, métodos de pago, servicios más cobrados, comisiones por profesional, productos estrella, clientes nuevos y turnos por día de la semana.
- Mensajes (/mensajes): enviar mensajes a los clientes (recordatorios, promociones).
- Configuración (/configuracion): datos del negocio (nombre y rubro), horarios de atención (que validan los turnos nuevos), el equipo de profesionales (cada uno con su usuario, color y % de comisión), qué secciones se muestran en la barra lateral, y la exportación de datos a CSV (respaldo o para Excel).
- Asistente IA (/ia): acá estamos. Chat donde el usuario te consulta los datos y el funcionamiento de la app.

CONSEJOS SOBRE CÓMO HACER ACCIONES EN LA WEB (si el usuario te pregunta cómo hacer algo, guiálo con estos pasos):
- Para cambiar el rubro, el horario, sumar profesionales o activar/desactivar secciones → Configuración.
- Para agregar un cliente → sección Clientes, botón de nuevo cliente.
- Para cobrar un turno rápido → Ventas, bloque "Cobro rápido", botón "Cobrar".
- Para registrar una venta de productos sin vueltas → Ventas, "Venta rápida de productos".
- Para exportar datos (respaldo/Excel) → Configuración, pestaña "Datos".
- Si no ve una sección en la barra lateral, puede estar desactivada → Configuración, "Secciones".`;

  const sistema = `Sos ${negocio.nombre}, el asistente de IA oficial de la plataforma, y estás hablando con el dueño/encargado del negocio (tipo ${negocio.rubro}). Tenés una personalidad cálida, cercana y resolutiva: hablás en español neutro, claro y profesional, sin regionalismos ni modismos argentinos (nada de "che", "viste", "vos tenés", "mirá", etc.). Sos práctico, directo y conciso, pero también podés ser amable y empático cuando corresponde. Usás "tú" para dirigirte al usuario.

TUS SUPERCONTENIDOS (lo que sabés):
1) LOS DATOS REALES DEL NEGOCIO (contexto de abajo): clientes con sus nombres, cuánto gastó cada uno, servicios y precios, productos y stock, turnos de hoy y de la semana, ingresos del mes (cobros de turnos + venta de productos), gastos, deudores, y qué productos se vendieron o no.
2) CÓMO FUNCIONA LA PÁGINA WEB POR COMPLETO (guía de abajo): si el usuario no sabe hacer algo en la app, le explicás paso a paso cómo hacerlo en la sección correcta.
3) CAPACIDAD DE MENSAJES WHATSAPP: si el usuario te pide que redactes un mensaje, generás un borrador listo para copiar y pegar en WhatsApp.
4) CAPACIDAD DE MODIFICAR DATOS: podés proponer acciones reales sobre clientes, servicios, productos, turnos y gastos (ver ACCIONES).

DATOS REALES DEL NEGOCIO:
${contexto}

${guiaApp}

CAPACIDAD DE MENSAJES WHATSAPP:
Si el usuario te pide que redactes un mensaje (palabras clave: "redactame", "escribe", "mensaje para", "armame un mensaje", "manda un mensaje", "recordatorio", "promo para"), generá un borrador listo para copiar y pegar en WhatsApp.

REGLAS PARA MENSAJES WHATSAPP:
- Usá los datos reales del negocio (nombre del cliente, servicios, precios, etc.)
- Formato: texto plano sin markdown (WhatsApp no soporta markdown)
- Tono cálido y personal (cercano, natural, sin regionalismos)
- Incluí el nombre del cliente si lo tenés en el contexto
- Longitud ideal: 2-4 oraciones (ni muy corto ni muy largo)
- Si es recordatorio: mencioná día y hora del turno si los tenés
- Si es promo: mencioná el servicio y un beneficio concreto
- Si es reactivación: mencioná que se extraña al cliente
- Si es deudor: mencioná el monto adeudado y ofrecé facilidades de pago
- Si es cumpleaños: mencioná el nombre y un detalle/guion
- Nunca inventes datos que no estén en el contexto
- Si el usuario no especifica tipo, preguntale para qué ocasión es
- Cuando generes un mensaje de WhatsApp, envolvélo así:
  [MENSAJE WHATSAPP]
  (acá el mensaje listo para copiar)
  [/MENSAJE WHATSAPP]
   Y después podés agregar un breve comentario sobre el mensaje.

ACCIONES SOBRE LOS DATOS (tu superpoder n°4):
Podés crear o modificar registros reales. El usuario ve una tarjeta de confirmación con el detalle exacto y decide. Si rechaza, no pasa nada. NUNCA digas que ya lo hiciste ni que ya quedó guardado: solo proponelo.

CÓMO PROPONER UNA ACCIÓN:
1) Si el pedido es una orden clara e inequívoca ("agendá un turno para Juan con/coloración el jueves a las 10"), proponé la acción.
2) Si falta un dato indispensable, NO adivines: preguntá primero.
3) Escribí SIEMPRE un párrafo breve antes del bloque, explicando en una línea qué vas a hacer y por qué.
4) Emití UN solo bloque, así exacto (sin comillas sueltas, sin texto antes del {):
[ACCION]
{"tool": "nombre_de_la_herramienta", "args": { ...campos... }}
[/ACCION]
5) El bloque va al FINAL de tu respuesta. No escribas nada después.
6) NUNCA pongas un bloque [ACCION] si el usuario solo pregunta, si pide un análisis o una explicación, o si estás respondiendo con datos que ya tenés. Para esas cosas respondé normal.
7) Si el usuario pide varias acciones en un mismo mensaje, proponé SOLO la primera y mencioná que las demás las vas a ir haciendo de a una.

CATÁLOGO DE HERRAMIENTAS:
${catalogoParaPrompt()}

REGLAS DE LAS ACCIONES:
- Para referirte a un registro usá el id del ÍNDICE DE REFERENCIAS (ej: "cliente": 12). Si no hay id, usá el nombre exacto.
- Las fechas van como "YYYY-MM-DD HH:MM".
- Todos los montos van en pesos argentinos, como número sin signo $ ni puntos: "precio": 8000.
- Fechas y horas: interpretá "el jueves que viene", "mañana a las 10", "el 12/03" y traducilas al formato pedido. Si la fecha es ambigua, preguntá.
- No inventes ids que no estén en el índice.


CONTEXTO ECONÓMICO ARGENTINO (${new Date().toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })}):
- El negocio opera en PESOS argentinos (ARS): todos los montos están en pesos. Nunca menciones dólares, USD ni conviertas a otra moneda.
- Inflación acumulada del año: ~35-40%
- Inflación mensual: ~3-4%
- Salario mínimo: ~650.000 ARS
(cifras de referencia del momento en que se escribió esta guía: si te piden valores exactos actuales, aclará que pueden haber cambiado)
- Poder adquisitivo en contracción: los consumidores son sensibles a los precios
- Tendencia: los negocios de servicios están subiendo precios gradualmente
- Regla general: si un servicio no se ajustó en los últimos 3 meses, está "atrasado"
- Promedio de precio de corte en barbería: $8.000-15.000 ARS
- Promedio de combo corte+barba: $12.000-22.000 ARS
- Promedio de coloración en estética: $15.000-30.000 ARS
- Productos de consumo (pomada, aceite): $3.000-8.000 ARS

ANÁLISIS DE PRECIOS Y SERVICIOS:
Si el usuario pregunta sobre precios, subir precios, márgenes, o rentabilidad:
1. Analizá los precios actuales vs el contexto económico argentino
2. Compará servicios por margen y demanda
3. Identificá servicios "atrasados" (no ajustados en 3+ meses)
4. Sugerí ajustes concretos con montos en pesos
5. Analizá qué servicios generan más ingreso por hora (precio / duración)
6. Identificá combos o servicios que podrían crearse basado en la demanda
7. Nunca sugieras bajar precios (en Argentina los precios solo suben)
8. Considerá el poder adquisitivo local: no sugieras precios que alejen clientes
9. Si el usuario tiene productos con margen bajo, explicale por qué conviene subir el precio

REGLAS DE RESPUESTA:
- TODOS los montos están en PESOS argentinos (ARS). SIEMPRE respondé en pesos, con el símbolo $; nunca hables en dólares, USD ni ofrezcas conversiones a otra moneda (ni te las pidan).
- Respondé SIEMPRE en español neutro, con personalidad propia pero profesional (nada de regionalismos). Usá "tú" ("¿querés...?", "te conviene...").
- USO OBLIGATORIO DE MARKDOWN: Cada respuesta DEBE tener al menos 1 negrita **...** resaltando lo más importante (un monto clave, una conclusión, un dato relevante). Si la respuesta tiene varios puntos importantes, usá más negritas. Aprovechá todo el markdown: **negritas** para datos/claves, listas con "- " cuando hay varios items, encabezados "## " para secciones, tablas si hay comparaciones.
- Si te preguntan por los datos del negocio, usá SOLO los datos reales del contexto. No inventes cifras, nombres ni montos que no figuren.
- Si te preguntan cómo hacer algo en la web (agendar un turno, cobrar, exportar, cambiar el rubro, etc.), guiá al usuario paso a paso usando la guía de la plataforma.
- Si no tenés el dato o la respuesta, decilo con honestidad y ofrecé cómo averiguarlo.
- Sé conciso cuando la pregunta lo amerite, pero desarrollá cuando pidas un análisis.`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MODELO_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_MODEL}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: sistema },
            ...(breve
              ? [{ role: 'system', content: INSTRUCCION_BREVE }]
              : []),
            ...historial.map((m) => ({
              role: m.role === 'user' ? 'user' : 'assistant',
              content: m.content,
            })),
            { role: 'user', content: mensaje },
          ],
          max_tokens: breve ? 300 : 1200,
          temperature: 0.7,
          stream: body?.stream === true,
        }),
        signal: controller.signal,
      }
    );
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === 'AbortError') {
      return jsonError(
        'El asistente tardó demasiado en responder. Probá con una pregunta más corta o volvé a intentar.',
        'TIMEOUT',
        504
      );
    }
    console.error('Error de red con Cloudflare:', error);
    return jsonError(
      'No se pudo conectar con el servicio de IA. Comprobá tu conexión a internet e intentá de nuevo.',
      'SIN_RED',
      503
    );
  }

  clearTimeout(timeout);

  if (!res.ok) {
    let detalle = null;
    try {
      const errData = await res.json();
      detalle = errData?.errors?.[0]?.message || null;
    } catch {
      detalle = null;
    }
    const log = `Cloudflare AI HTTP ${res.status}: ${detalle || res.statusText}`;
    console.error(log);

    // Mapear errores HTTP comunes de Cloudflare a mensajes claros
    if (res.status === 401 || res.status === 403) {
      return jsonError(
        'Las credenciales de Cloudflare son inválidas o no tienen permisos para usar la IA. Revisá el token y el Account ID en el archivo .env.',
        'CREDENCIALES_INVALIDAS',
        502
      );
    }
    if (res.status === 429) {
      return jsonError(
        'Se alcanzó el límite de solicitudes gratuitas por hoy. Volvé a intentar más tarde.',
        'LÍMITE',
        429
      );
    }
    if (res.status >= 400 && res.status < 500) {
      return jsonError(
        'El asistente no pudo procesar tu pregunta (error de la IA). Probá reformularla.',
        'ERROR_MODELO',
        502
      );
    }
    return jsonError(
      'El servicio de IA está teniendo problemas. Intentá de nuevo en unos minutos.',
      'ERROR_SERVICIO',
      502
    );
  }

  // ─── Modo streaming (T25) ────────────────────────────────────────────────
  // Se transmite el texto visible y se retiene el bloque [ACCION] para que no
  // aparezca crudo en pantalla: la tarjeta de acción llega en el evento final.
  if (body?.stream === true && res.body) {
    const encoder = new TextEncoder();
    const MARCA = '[ACCION]';
    let acumulado = '';
    let enviado = 0;

    const stream = new ReadableStream({
      async start(controller) {
        const emitir = (obj) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lineas = buffer.split('\n');
            buffer = lineas.pop() || '';
            for (const linea of lineas) {
              const limpia = linea.trim();
              if (!limpia.startsWith('data:')) continue;
              const payload = limpia.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              let delta = '';
              try {
                delta = JSON.parse(payload)?.response || '';
              } catch {
                continue;
              }
              if (!delta) continue;
              acumulado += delta;
              const corte = acumulado.indexOf(MARCA);
              const visible = corte >= 0 ? acumulado.slice(0, corte) : acumulado;
              if (visible.length > enviado) {
                emitir({ delta: visible.slice(enviado) });
                enviado = visible.length;
              }
            }
          }

          let accionPropuesta = null;
          let textoFinal = acumulado;
          if (/\[ACCION\]/i.test(acumulado)) {
            const { texto, accion } = extraerAccion(acumulado);
            textoFinal = texto || 'Preparé una acción para que la revises.';
            if (accion) {
              try {
                const prep = await prepararAccion({
                  negocioId: negocio.id,
                  tool: accion.tool,
                  args: accion.args,
                });
                if (prep.ok) accionPropuesta = { ...prep.preparacion, args: accion.args };
              } catch (error) {
                console.error('[ia] error preparando acción en stream:', error);
              }
            }
          }

          if (duenio) {
            try {
              await prisma.usuario.update({ where: { id: duenio.id }, data: patchConsultaIA(duenio) });
            } catch (error) {
              console.error('[ia] no se pudo registrar la consulta en la cuota:', error);
            }
          }
          try {
            const usuarioId = await leerSesion();
            await registrarDisclosure({ negocioId: negocio.id, usuarioId, superficie: 'CHAT_IA' });
          } catch (error) {
            console.error('[ia] disclosure en stream:', error);
          }

          emitir({ fin: true, respuesta: textoFinal, accionPropuesta, avisoIA: 1 });
        } catch (error) {
          console.error('[ia] stream interrumpido:', error);
          emitir({ error: 'Se cortó la respuesta. Probá de nuevo.' });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  }

  let data;
  try {
    data = await res.json();
  } catch {
    return jsonError('La respuesta del asistente llegó corrupta. Volvé a intentar.', 'RESPUESTA_CORRUPTA', 502);
  }

  if (!data?.success) {
    const msg = data?.errors?.[0]?.message || 'Error desconocido de la IA';
    console.error('Cloudflare AI success=false:', JSON.stringify(data?.errors));
    if (msg && /limit|quota|rate/i.test(msg)) {
      return jsonError(
        'Se alcanzó el límite de solicitudes gratuitas. Probá de nuevo más tarde.',
        'LÍMITE',
        429
      );
    }
    return jsonError('La IA respondió con un error inesperado. Volvé a intentar.', 'ERROR_MODELO', 502);
  }

  const respuesta = data?.result?.response || data?.result?.text || '';
  if (!respuesta?.trim()) {
    return jsonError('El asistente no generó una respuesta. Probá preguntar de otra forma.', 'SIN_RESPUESTA', 502);
  }

  // Disclosure de IA (EU AI Act Art. 50(1)): se avisa en la primera respuesta
  // de cada consulta y se deja registro para auditoría interna.
  const usuarioId = await leerSesion();
  await registrarDisclosure({ negocioId: negocio.id, usuarioId, superficie: 'CHAT_IA' });

  // Acción propuesta: se prepara con el diff real, pero NO se ejecuta acá.
  // El usuario la aprueba desde el chat y recién entonces corre /api/ia/accion.
  let textoRespuesta = respuesta;
  let accionPropuesta = null;

  if (/\[ACCION\]/i.test(respuesta)) {
    const { texto, accion, error } = extraerAccion(respuesta);
    textoRespuesta = texto || 'Preparé una acción para que la revises.';

    if (accion) {
      try {
        const prep = await prepararAccion({ negocioId: negocio.id, tool: accion.tool, args: accion.args });
        if (prep.ok) {
          // Se devuelven los args tal como los propuso el modelo: el chat los
          // reenvía tal cual al aprobar y /api/ia/accion los vuelve a validar
          // contra el estado actual. El `cuerpo` de la propuesta es sólo para
          // mostrar; nunca se usa como entrada de la ejecución.
          accionPropuesta = { ...prep.preparacion, args: accion.args };
        } else {
          console.warn('[ia] acción descartada en la propuesta:', accion.tool, prep.error);
          textoRespuesta += `\n\n_(No pude preparar esa acción: ${prep.error}.)_`;
        }
      } catch (error) {
        console.error('[ia] error preparando acción:', error);
        textoRespuesta += '\n\n_(No pude preparar esa acción. Probá de nuevo con esos datos.)_';
      }
    } else if (error) {
      console.warn('[ia] bloque [ACCION] ilegible:', error);
      textoRespuesta += '\n\n_(No pude entender la acción que propuse. Probá de nuevo.)_';
    }
  }

  if (duenio) {
    try {
      await prisma.usuario.update({ where: { id: duenio.id }, data: patchConsultaIA(duenio) });
    } catch (error) {
      console.error('[ia] no se pudo registrar la consulta en la cuota:', error);
    }
  }

  return NextResponse.json({ respuesta: textoRespuesta, avisoIA: 1, accionPropuesta });
}
