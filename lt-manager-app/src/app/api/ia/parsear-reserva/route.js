import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { obtenerSlotsLibres } from '@/lib/agenda';
import { normalizarTelefono } from '@/lib/telefonos';
import { toDateString } from '@/lib/fecha';

export const dynamic = 'force-dynamic';

const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const MAX_FUTURO_DIAS = 60;

function jsonError(mensaje, status = 400) {
  return NextResponse.json({ error: mensaje }, { status });
}

function extraerJson(respuesta) {
  const limpio = (respuesta || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin <= inicio) return null;
  try {
    return JSON.parse(limpio.slice(inicio, fin + 1));
  } catch {
    return null;
  }
}

function textoDias() {
  const hoy = new Date();
  const dias = ['hoy', 'mañana', 'pasado mañana'];
  return dias
    .map((d, i) => {
      const f = new Date();
      f.setDate(f.getDate() + i);
      return `${d} (${f.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} = ${toDateString(f)})`;
    })
    .join(' · ');
}

// POST /api/ia/parsear-reserva
// Toma un mensaje de WhatsApp del cliente y lo convierte en datos de turno.
// La IA solo sugiere; el turno lo crea el flujo normal de /api/turnos.
export async function POST(request) {
  const ctxGuard = await exigirModulo('ia');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const tope = await limiteDeNegocio(negocio.id, 'ia:parsear-reserva', 60);
  if (tope) return jsonError('Llegaste al tope de interpretaciones por hora. Se reinicia en una hora.', 429);

  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID) {
    return jsonError('El asistente no está configurado. Faltan las credenciales de Cloudflare en el .env.', 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError('La solicitud enviada no es válida.', 400);
  }
  const mensaje = String(body?.mensaje || '').trim();
  if (!mensaje) return jsonError('Pegá el mensaje del cliente para interpretarlo.', 400);

  const [servicios, profesionales, horarios, clientes] = await Promise.all([
    prisma.servicio.findMany({
      where: { negocioId: negocio.id },
      select: { id: true, nombre: true, precio: true, duracion: true },
    }),
    prisma.miembro.findMany({
      where: { negocioId: negocio.id, activo: true },
      select: { id: true, usuario: { select: { nombre: true } } },
    }),
    prisma.horario.findMany({ where: { negocioId: negocio.id } }),
    prisma.cliente.findMany({
      where: { negocioId: negocio.id },
      select: { id: true, nombre: true, telefono: true },
    }),
  ]);

  const nombresProfesionales = profesionales.map((p) => p.usuario?.nombre).filter(Boolean);
  const contexto = `Día actual: ${new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.
Referencias de fechas: ${textoDias()}.
Servicios del negocio (nombre — precio — duración): ${servicios.map((s) => `${s.nombre} — $${s.precio} — ${s.duracion} min`).join('; ') || 'ninguno cargado'}.
Profesionales: ${nombresProfesionales.join(', ') || 'sin profesionales cargados'}.`;

  const sistema = `Convertís mensajes de clientes de WhatsApp en datos estructurados para agendar un turno. El negocio es ${negocio.nombre}.

Datos disponibles:
${contexto}

Instrucciones:
- Interpretá la intención del cliente: pedir turno, preguntar disponibilidad, reprogramar, etc.
- Detectá SOLO datos que aparezcan o se infieran del mensaje. NO inventes servicio, fecha ni hora.
- Servicio: usá EXACTAMENTE el nombre de uno de los servicios listados, o null si no se puede determinar.
- Fecha: resolvé expresiones relativas ("mañana", "el viernes que viene") usando las referencias de fechas dadas. Formato YYYY-MM-DD, o null si no hay fecha concreta.
- Hora: formato HH:MM (ej: 5pm = 17:00), o null si no la menciona.
- Profesional: exactamente el nombre de un profesional listado, o null.
- Cliente: el nombre más probable, o null.
- telefono: el número de teléfono como está en el mensaje, o null.
- Si el cliente no pide un turno (ej: saluda, pregunta otra cosa), devolvés el JSON con un campo "intencion": "otra" y los demás en null.
- Contestá UNICAMENTE con el JSON, sin texto ni markdown:

{
  "intencion": "turno" | "otra",
  "cliente": string | null,
  "telefono": string | null,
  "servicio": string | null,
  "fecha": "YYYY-MM-DD" | null,
  "hora": "HH:MM" | null,
  "profesional": string | null,
  "notas": string | null
}`;

  let respuesta = '';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    const res = await fetch(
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
            { role: 'user', content: mensaje },
          ],
          max_tokens: 400,
          temperature: 0.2,
          stream: false,
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);
    if (!res.ok) return jsonError('La IA no pudo interpretar el mensaje ahora. Probá de nuevo en un momento.', 502);
    const data = await res.json();
    respuesta = data?.result?.response || data?.result?.text || '';
  } catch {
    return jsonError('No se pudo conectar con el servicio de IA.', 503);
  }

  const parseado = extraerJson(respuesta);
  if (!parseado) return jsonError('La IA no devolvió un dato interpretable. Reformulá el mensaje.', 422);

  if (parseado.intencion && parseado.intencion !== 'turno') {
    return NextResponse.json({ ok: true, intencion: parseado.intencion === 'otra' ? 'otra' : 'turno', parseado: null });
  }

  // Coincidir servicio y profesional con los datos reales
  let servicio = null;
  if (parseado.servicio) {
    const nombre = String(parseado.servicio).trim();
    servicio =
      servicios.find((s) => s.nombre.toLowerCase() === nombre.toLowerCase()) ||
      servicios.find((s) => s.nombre.toLowerCase().includes(nombre.toLowerCase())) ||
      servicios.find((s) => nombre.toLowerCase().includes(s.nombre.toLowerCase())) ||
      servicios.find((s) => nombre.split(/\s+/).some((w) => w.length > 3 && s.nombre.toLowerCase().includes(w.toLowerCase())));
    if (!servicio) {
      return NextResponse.json({
        ok: true,
        parseado: { ...parseado, servicio: null },
        advertencia: `No encontré el servicio "${parseado.servicio}". Los disponibles son: ${servicios.map((s) => s.nombre).join(', ')}.`,
      });
    }
  }

  let profesional = null;
  if (parseado.profesional) {
    const nombre = String(parseado.profesional).trim().toLowerCase();
    profesional = profesionales.find((p) => (p.usuario?.nombre || '').toLowerCase().includes(nombre));
  }

  // Cliente: buscar por teléfono normalizado o por nombre
  const telefono = parseado.telefono ? normalizarTelefono(parseado.telefono) : null;
  let clienteMatch = null;
  if (telefono) {
    clienteMatch = clientes.find((c) => (c.telefono || '').replace(/[^\d]/g, '') === telefono) || null;
  }
  if (!clienteMatch && parseado.cliente) {
    const nombre = String(parseado.cliente).trim().toLowerCase();
    clienteMatch = clientes.find((c) => c.nombre.toLowerCase() === nombre) || null;
  }

  // Validar fecha como pasada o demasiado lejana
  let advertencias = [];
  let slots = [];
  if (servicio && parseado.fecha) {
    const fecha = new Date(`${parseado.fecha}T00:00:00`);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (Number.isNaN(fecha.getTime())) {
      advertencias.push('La fecha no se pudo interpretar.');
    } else if (fecha < hoy) {
      advertencias.push('La fecha indicada ya pasó. Revisá a qué día quería el cliente.');
    } else if (fecha > new Date(hoy.getTime() + MAX_FUTURO_DIAS * 86400000)) {
      advertencias.push('La fecha indicada está muy lejos. Confirmá el día con el cliente.');
    } else {
      try {
        slots = await obtenerSlotsLibres({
          negocioId: negocio.id,
          servicioId: servicio.id,
          fecha: toDateString(fecha),
        });
      } catch {
        slots = [];
      }
    }
  }

  const resultado = {
    intencion: 'turno',
    cliente: parseado.cliente || (clienteMatch?.nombre ?? null),
    telefono,
    nombreSugerido: clienteMatch ? clienteMatch.nombre : parseado.cliente || null,
    clienteId: clienteMatch?.id ?? null,
    clienteExistente: Boolean(clienteMatch),
    servicioId: servicio?.id ?? null,
    servicio: servicio?.nombre ?? null,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(parseado.fecha || '') ? parseado.fecha : null,
    hora: /^\d{1,2}:\d{2}$/.test(parseado.hora || '') ? parseado.hora : null,
    profesionalId: profesional?.id ?? null,
    profesional: profesional?.usuario?.nombre ?? null,
    notas: parseado.notas || null,
  };

  return NextResponse.json({ ok: true, parseado: resultado, slots, advertencias });
}