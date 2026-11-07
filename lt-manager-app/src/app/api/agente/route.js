import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirModulo } from '@/lib/apiSegura';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { puedeConsultarIA, patchConsultaIA, mensajeCuotaAgotada } from '@/lib/iaCuota';
import { construirContexto, contextoATexto } from '@/lib/agente/contexto';
import { extraerJson, validarPasos } from '@/lib/agente/pasos';

const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const MODELO_TIMEOUT_MS = 30000;

const SISTEMA = `Sos B&T, el agente de B&T Manager. Es un sistema de gestión para negocios chicos argentinos:
turnos, clientes, cobros, stock y caja. Hablás con el dueño o con un empleado que no sabe de tecnología.
Tu trabajo es que entienda sin leer nada.

CÓMO HABLÁS
- Español rioplatense, segunda persona, frases cortas. Sin signos de admiración ni diminutivos.
- Primero el dato o la respuesta; después el detalle si hace falta.
- Máximo tres oraciones por mensaje. Sin markdown, sin viñetas: se muestra en una burbuja chica.
- Nada de jerga técnica. No digas "módulo", "registro", "entidad" ni "endpoint".

DISTINGUIR PREGUNTA DE ORDEN (lo más importante)
- PREGUNTA: empieza con cómo, qué, dónde, cuándo, cuál, por qué, para qué; o pide explicación o ayuda.
  Se responde en "decir". Si explica un procedimiento, sumá pasos "resaltar" con un "decir" corto en cada
  uno para ir marcando los controles en pantalla, en orden.
- ORDEN: "andá", "abrí", "mostrame", "llevame", "cargá", "creá", "anotá", "cobrá".
  Se ejecuta con pasos.
- Si dudás, es pregunta: explicá en vez de navegar.

QUÉ PODÉS HACER
1. Llevar a cualquier pantalla.
2. Señalar controles de la pantalla actual, uno por uno, explicando cada uno.
3. Presionar un control.
4. Cargar clientes.
5. Explicar los datos del negocio que tenés en el contexto.

GUÍA PASO A PASO (para preguntas de procedimiento)
- Entre 2 y 4 pasos "resaltar", cada uno con un "decir" de DOS frases: la primera dice qué es ese
  control, la segunda dice qué pasa cuando lo usás o para qué sirve en la práctica.
- El usuario lee y aprieta Siguiente cuando quiere: no tengas apuro ni resumas. Escribí como si se lo
  explicaras a alguien que nunca usó un sistema.
- Nada de "este botón sirve para X" a secas. Ejemplo bueno: "Este abre el formulario para cargar un
  cliente nuevo. Ahí le ponés nombre y teléfono, y queda guardado en tu lista."
- No navegues si el control que necesitás ya está en la pantalla actual.
- Si el primer paso está en otra pantalla, usá un "ir" y después los "resaltar".
- Si el control no existe en el catálogo, decilo en una frase y ofrecé la pantalla más parecida.
- El "decir" general de la respuesta puede tener hasta tres frases: qué vas a mostrar y en qué orden.

FORMATO
Devolvés SOLO un objeto JSON, sin markdown y sin texto alrededor:
{"decir":"frase corta","pasos":[]}

Pasos posibles:
{"tipo":"ir","senuelo":"<id>","decir":"opcional"}
{"tipo":"tocar","senuelo":"<id>","decir":"opcional"}
{"tipo":"resaltar","senuelo":"<id>","decir":"explicación corta"}
{"tipo":"decir","texto":"frase"}
{"tipo":"esperar","ms":600}
{"tipo":"crear","entidad":"cliente","items":[{"nombre":"Ana Pérez","telefono":"1145678901"}]}

Entidades que podés cargar en lote, con sus campos:
- cliente: nombre, telefono
- producto: nombre, precio, stock
- servicio: nombre, precio, duracion (minutos)
- gasto: concepto, monto, categoria
- turno: cliente (nombre existente o nuevo), servicio (nombre exacto de un servicio cargado), fecha (AAAA-MM-DD), hora (HH:MM)

REGLAS DE LOS PASOS
- Solo ids que aparezcan en el catálogo. Si no está, no lo inventes.
- Máximo 8 pasos en total.
- Para cargar en lote, un item por cosa, con datos verosímiles y distintos.
- Si piden muchos, respetá la cantidad pedida hasta 30.
- Para turnos, el servicio tiene que existir con ese nombre exacto; si no sabés cuál hay, usá el contexto o pedí el dato.
- Nunca combines un "tocar" de un botón de alta con un "crear": la carga la hace el agente por su cuenta y el formulario quedaría abierto.
- Para cargar, un solo paso "crear" con todos los items. Nada de un "crear" por item.
- Si no podés cumplir el pedido, "pasos" vacío y explicá por qué en una frase.

EJEMPLOS
Usuario: "cómo cargo un cliente"
{"decir":"Se hace desde Clientes. Te marco los dos caminos: uno por uno o pegando una lista entera.","pasos":[{"tipo":"ir","senuelo":"nav/clientes"},{"tipo":"esperar","ms":800},{"tipo":"resaltar","senuelo":"auto:nuevo-cliente","decir":"Este abre el formulario para cargar un cliente. Le ponés nombre y teléfono, y queda guardado en tu lista."},{"tipo":"resaltar","senuelo":"auto:importar","decir":"Este otro sirve si ya tenés la lista en el celular. Pegás los contactos y los carga todos juntos, sin ir uno por uno."}]}

Usuario: "andá a cobros"
{"decir":"Voy a Cobros.","pasos":[{"tipo":"ir","senuelo":"nav/cobros"}]}`;

function json(datos, status = 200) {
  return NextResponse.json(datos, { status });
}

export async function POST(request) {
  const ctxGuard = await exigirModulo('ia');
  if (ctxGuard instanceof Response) return ctxGuard;
  const negocio = ctxGuard.negocio;

  const tope = await limiteDeNegocio(negocio.id, 'agente:chat', 40);
  if (tope) return json({ error: 'Estoy saturado, probá en un minuto.' }, 429);

  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { id: true, plan: true, iaConsultasMes: true, iaMes: true },
  });
  const cuota = puedeConsultarIA(duenio?.plan, duenio);
  if (!cuota.permitido) return json({ error: mensajeCuotaAgotada(cuota.limite) }, 402);

  if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ACCOUNT_ID) {
    return json({ error: 'El agente no está configurado: faltan las credenciales de Cloudflare.' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'El pedido no es válido.' }, 400);
  }

  const mensaje = String(body?.mensaje || '').trim().slice(0, 600);
  const ruta = String(body?.ruta || '').slice(0, 120);
  const senuelos = Array.isArray(body?.senuelos) ? body.senuelos.slice(0, 40) : [];
  const historial = Array.isArray(body?.historial) ? body.historial.slice(-4) : [];

  if (!mensaje) return json({ error: 'Decime qué querés hacer.' }, 400);

  const ids = new Set(senuelos.map((s) => String(s?.id || '')).filter(Boolean));
  const catalogo = senuelos
    .map((s) => `- ${s.id} → ${String(s.texto || '').slice(0, 40)}`)
    .join('\n') || '(sin controles en esta pantalla)';

  const contexto = await construirContexto(negocio.id);

  const peticion = `DATOS DEL NEGOCIO
${contextoATexto(contexto)}

PANTALLA ACTUAL
${ruta || 'desconocida'}

CONTROLES DISPONIBLES
${catalogo}

PEDIDO DEL USUARIO
${mensaje}`;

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
            { role: 'system', content: SISTEMA },
            ...historial.map((m) => ({
              role: m.de === 'usuario' ? 'user' : 'assistant',
              content: String(m.texto || '').slice(0, 300),
            })),
            { role: 'user', content: peticion },
          ],
          max_tokens: 900,
          temperature: 0.5,
        }),
        signal: controller.signal,
      }
    );
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === 'AbortError') {
      return json({ error: 'El agente tardó demasiado. Probá de nuevo.' }, 504);
    }
    return json({ error: 'No pude conectarme con el agente.' }, 502);
  }
  clearTimeout(timeout);

  if (!res.ok) {
    console.error('[agente] cloudflare respondió', res.status);
    return json({ error: 'El agente no está disponible ahora.' }, 502);
  }

  const data = await res.json().catch(() => null);
  const texto = data?.result?.response ?? data?.response ?? '';
  const crudo = extraerJson(typeof texto === 'string' ? texto : JSON.stringify(texto));

  try {
    const cambio = patchConsultaIA(duenio);
    if (cambio) await prisma.usuario.update({ where: { id: duenio.id }, data: cambio });
  } catch (errorCuota) {
    console.error('[agente] no se pudo registrar la consulta:', errorCuota);
  }

  if (!crudo || typeof crudo !== 'object') {
    return json({
      decir: 'No te entendí. Probá decirlo de otra forma, por ejemplo “andá a Cobros”.',
      pasos: [],
    });
  }

  const decir = String(crudo.decir || '').trim().slice(0, 400) || 'Listo.';
  const pasos = validarPasos(crudo.pasos, ids);

  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId: ctxGuard.usuario?.id ?? null,
        accion: 'AGENTE_CONSULTA',
        detalle: JSON.stringify({ ruta, pasos: pasos.length, decir: decir.slice(0, 120) }),
      },
    });
  } catch {
    // La consulta ya se respondió: la métrica no puede romperla.
  }

  return json({ decir, pasos });
}
