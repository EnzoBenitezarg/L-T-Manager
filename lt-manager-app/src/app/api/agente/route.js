import crypto from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { exigirAdmin, exigirModulo } from '@/lib/apiSegura';
import { esAdminDeNegocio } from '@/lib/permisos';
import { limiteDeNegocio } from '@/lib/rateLimit';
import { puedeConsultarIA, patchConsultaIA, mensajeCuotaAgotada } from '@/lib/iaCuota';
import { registrarDisclosure } from '@/lib/iaTransparencia';
import { HERRAMIENTAS, prepararAccion } from '@/lib/iaHerramientas';
import { construirContexto, contextoATexto, clientesNombrados, fechaParaIA } from '@/lib/agente/contexto';
import { correrConsultas, fichaCliente } from '@/lib/agente/consultas';
import { reconocerPregunta, contestarLocal } from '@/lib/agente/respuestasLocales';
import { prepararMensajes } from '@/lib/agente/mensajes';
import { extraerJson, rescatarDecir, dicePreparado, validarAcciones, validarPasos } from '@/lib/agente/pasos';
import { SISTEMA, armarPeticion } from '@/lib/agente/prompt';
import { llamarModelo, proveedorActivo } from '@/lib/agente/proveedores';
import { responderSimple } from '@/lib/agente/intenciones';

// El único motor de Milo: lo usan la burbuja y la página del asistente.
// Nunca escribe datos del negocio: propone acciones y /api/ia/accion las aplica
// cuando el usuario las aprueba.

const LARGO_DECIR = { burbuja: 400, pagina: 2500, voz: 400 };

function json(datos, status = 200) {
  return NextResponse.json(datos, { status });
}

// Valida cada acción contra la base y arma lo que ve el usuario en la tarjeta.
// Si nombra a alguien que no es cliente, la tarjeta lo crea primero y la acción
// queda atada a ese cliente nuevo: un solo Aprobar en vez de dos vueltas.
async function prepararTodas(negocioId, propuestas) {
  const acciones = [];
  const problemas = new Set();
  const nuevos = new Map();

  for (const { tool, args } of propuestas) {
    try {
      // Sin permiso no se prepara: la tarjeta mostraría plata que ese empleado no puede ver.
      const def = HERRAMIENTAS[tool];
      const permiso = def?.soloAdmin ? await exigirAdmin() : def?.modulo ? await exigirModulo(def.modulo) : null;
      if (permiso instanceof Response) {
        problemas.add('no tienes permiso para hacer eso');
        continue;
      }

      let propuesta = { tool, args };
      let prep = await prepararAccion({ negocioId, ...propuesta });

      const falta = prep.ok ? null : prep.falta;
      const aceptaNuevo = def?.campos?.some((c) => c.refObjetivo === 'cliente' && c.aceptaNuevo);
      if (!def?.edicion && falta?.objetivo === 'cliente' && !/^\d+$/.test(falta.termino)) {
        const clave = falta.termino.trim().toLowerCase();
        if (!nuevos.has(clave)) {
          const alta = await prepararAccion({ negocioId, tool: 'crear_cliente', args: { nombre: falta.termino.trim() } });
          if (!alta.ok) {
            problemas.add(alta.error);
            continue;
          }
          const id = crypto.randomUUID();
          nuevos.set(clave, id);
          acciones.push({ ...alta.preparacion, args: { nombre: falta.termino.trim() }, id });
        }
        if (!aceptaNuevo) continue;
        propuesta = { tool, args: { ...args, cliente: { nuevo: falta.termino.trim() } } };
        prep = await prepararAccion({ negocioId, ...propuesta });
        if (prep.ok) prep.preparacion.dependeDe = nuevos.get(clave);
      }

      if (prep.ok) acciones.push({ ...prep.preparacion, args: propuesta.args, id: crypto.randomUUID() });
      else problemas.add(prep.error);
    } catch (error) {
      console.error('[agente] no se pudo preparar la acción:', tool, error?.message);
      problemas.add('no pude preparar una de las cosas');
    }
  }

  return { acciones, aviso: [...problemas].join('. ') };
}

export async function POST(request) {
  const ctx = await exigirModulo('ia');
  if (ctx instanceof Response) return ctx;
  const { negocio, usuario, miembro } = ctx;

  // Tope general (lee la base) y otro, más corto, solo para lo que usa la IA:
  // las preguntas que se contestan sin modelo no se comen el cupo.
  const tope = await limiteDeNegocio(negocio.id, 'agente:todo', 200);
  if (tope) return json({ error: 'Estoy saturado, prueba en un rato.' }, 429);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'El pedido no es válido.' }, 400);
  }

  const mensaje = String(body?.mensaje || '').trim().slice(0, 1500);
  const ruta = String(body?.ruta || '').slice(0, 120);
  const senuelos = Array.isArray(body?.senuelos) ? body.senuelos.filter(Boolean).slice(0, 40) : [];
  const historial = Array.isArray(body?.historial) ? body.historial.filter(Boolean).slice(-6) : [];
  const estilo = Object.hasOwn(LARGO_DECIR, body?.estilo) ? body.estilo : 'burbuja';

  if (!mensaje) return json({ error: 'Dime qué quieres hacer.' }, 400);

  const verPlata = esAdminDeNegocio(usuario, negocio, miembro);
  const clientes = await clientesNombrados(negocio.id, mensaje);

  // Preguntas comunes ("¿quién me debe?", "¿cómo vino noviembre?", "¿qué turnos
  // hay mañana?") se contestan con una consulta: exactas, al instante y sin IA.
  const pregunta = reconocerPregunta(mensaje, { clientes });
  if (pregunta) {
    try {
      const local = await contestarLocal(pregunta, { negocioId: negocio.id, verPlata });
      if (local) return json({ decir: local.decir, pasos: [], acciones: [], mensajes: [] });
    } catch (error) {
      console.error('[agente] respuesta local:', pregunta.tipo, error?.message);
    }
  }

  // El resumen del negocio se arma recién acá: las respuestas de arriba no lo usan.
  const contexto = await construirContexto(negocio.id);

  // Saludos, "qué puedes hacer" y agradecimientos se responden sin modelo:
  // siempre funcionan y no gastan cuota.
  const simple = responderSimple(mensaje, contexto);
  if (simple) return json({ ...simple, acciones: [] });

  const topeIA = await limiteDeNegocio(negocio.id, 'agente:chat', 40);
  if (topeIA) return json({ error: 'Hice muchas consultas en esta hora. Prueba en un rato.' }, 429);

  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { id: true, plan: true, iaConsultasMes: true, iaMes: true },
  });
  const cuota = puedeConsultarIA(duenio?.plan, duenio);
  if (!cuota.permitido) return json({ error: mensajeCuotaAgotada(cuota.limite) }, 402);

  if (!proveedorActivo()) {
    return json({ error: 'El agente no está configurado: falta una clave de IA.' }, 500);
  }

  // Si nombra a un solo cliente, su ficha va de entrada: casi siempre hace falta
  // (su turno de hoy, si debe) y ahorra una vuelta de consulta.
  let ficha = '';
  if (clientes.length === 1) {
    try {
      ficha = (await fichaCliente(negocio.id, String(clientes[0].id))).texto;
      if (!verPlata) ficha = ficha.replace(/ Gastó en total [^.]*\./, '');
    } catch {
      ficha = '';
    }
  }

  const ahora = new Date();
  const peticion = armarPeticion({
    mensaje,
    ahora: `${ahora.toLocaleDateString('es-AR', { weekday: 'long' })} ${fechaParaIA(ahora)}`,
    datos: contextoATexto(contexto, { verPlata }) + (ficha ? `\nFicha: ${ficha}` : ''),
    clientes,
    ruta,
    catalogo: senuelos.map((s) => `- ${s.id} → ${String(s.texto || '').slice(0, 40)}`).join('\n'),
    estilo,
  });

  let respuesta;
  try {
    respuesta = await llamarModelo({ sistema: SISTEMA, historial, peticion });
  } catch (error) {
    console.error('[agente] proveedor de IA:', error?.message);
    if (error?.name === 'SinCupo') {
      return json(
        {
          error:
            'Por hoy se terminó la IA gratuita. Igual te contesto lo común: quién te debe, cómo viene el mes, qué hay que reponer o qué turnos hay mañana.',
        },
        503
      );
    }
    if (error?.name === 'AbortError') {
      return json({ error: 'El agente tardó demasiado. Prueba de nuevo.' }, 504);
    }
    return json({ error: 'El agente no está disponible ahora.' }, 502);
  }

  let { texto, proveedor, uso } = respuesta;
  let consultas = [];

  // Segunda vuelta, solo si hace falta: el modelo pidió datos que no tenía.
  // Se corren acá (solo leen) y se le devuelven para que conteste con eso.
  const primera = extraerJson(texto);
  const pidio = Array.isArray(primera?.consultar) ? primera.consultar.filter(Boolean) : [];
  if (pidio.length && !(primera.acciones?.length)) {
    consultas = pidio.map((c) => String(c?.q ?? c?.consulta ?? '')).filter(Boolean);
    const resultado = await correrConsultas(negocio.id, pidio, { verPlata });
    if (resultado) {
      try {
        const segunda = await llamarModelo({
          sistema: SISTEMA,
          historial,
          peticion: `${peticion}\n\nRESULTADO DE TUS CONSULTAS (ya no puedes consultar más: responde o prepara con esto)\n${resultado}`,
        });
        texto = segunda.texto;
        uso = uso && segunda.uso ? { entrada: uso.entrada + segunda.uso.entrada, salida: uso.salida + segunda.uso.salida } : uso;
      } catch (error) {
        console.error('[agente] segunda vuelta:', error?.message);
        // Mejor mostrar los datos crudos que un error: ya están en lenguaje común.
        texto = JSON.stringify({ decir: resultado.replace(/ \(id \d+\)|\bid \d+, /g, '').slice(0, 2400), pasos: [], acciones: [] });
      }
    }
  }

  try {
    if (duenio) await prisma.usuario.update({ where: { id: duenio.id }, data: patchConsultaIA(duenio) });
  } catch (error) {
    console.error('[agente] no se pudo registrar la consulta:', error?.message);
  }

  const crudo = extraerJson(texto);
  const largo = LARGO_DECIR[estilo];
  let decir;
  let pasos = [];
  let acciones = [];
  let mensajes = [];

  if (crudo) {
    mensajes = await prepararMensajes(negocio.id, crudo.mensajes);
    pasos = validarPasos(crudo.pasos, new Set(senuelos.map((s) => String(s.id || '')).filter(Boolean)));
    const preparadas = await prepararTodas(negocio.id, validarAcciones(crudo.acciones ?? crudo.actions));
    acciones = preparadas.acciones;
    const { aviso } = preparadas;
    const dicho = String(crudo.decir || '').trim().slice(0, largo) || 'Listo.';

    if (!aviso) {
      const promesaVacia = !acciones.length && !pasos.length && !mensajes.length && dicePreparado(dicho);
      decir = promesaVacia ? 'No pude preparar eso. ¿Me lo dices de otra forma?' : dicho;
    }
    // Si algo no se pudo preparar, lo que dijo el modelo ("preparé...") sería mentira.
    else if (aviso.endsWith('?')) decir = `${acciones.length ? 'Preparé una parte. ' : ''}${aviso[0].toUpperCase()}${aviso.slice(1)}`;
    else decir = acciones.length ? `Preparé una parte. ${aviso}.` : `No pude prepararlo: ${aviso}.`;
  } else {
    // Rescate: si el JSON vino roto se usa su "decir"; si el modelo respondió en
    // texto, ese texto. Un JSON irrecuperable no se muestra nunca.
    const pareceJson = /^\s*(```(?:json)?\s*)?[{[]/i.test(String(texto || ''));
    decir =
      (rescatarDecir(texto) || (pareceJson ? '' : String(texto || '')))
        .replace(/```(?:json)?/gi, '')
        .replace(/[*_#]/g, '')
        .trim()
        .slice(0, largo) || 'No entendí el pedido. ¿Puedes decirlo de otra forma?';
  }

  try {
    await prisma.auditoria.create({
      data: {
        negocioId: negocio.id,
        usuarioId: usuario?.id ?? null,
        accion: 'AGENTE_CONSULTA',
        // `uso` son los tokens: de acá sale el costo real por consulta.
        detalle: JSON.stringify({
          ruta,
          proveedor,
          uso: uso || null,
          pasos: pasos.length,
          consultas,
          mensajes: mensajes.length,
          acciones: acciones.map((a) => a.tool),
          decir: decir.slice(0, 120),
        }),
      },
    });
  } catch {
    // La consulta ya se respondió: la métrica no puede romperla.
  }
  if (!historial.length) {
    await registrarDisclosure({ negocioId: negocio.id, usuarioId: usuario?.id, superficie: 'CHAT_IA' });
  }

  return json({ decir, pasos, acciones, mensajes });
}
