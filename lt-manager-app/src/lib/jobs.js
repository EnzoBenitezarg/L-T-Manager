import prisma from './prisma';
import { parseConfig, serializarConfig } from './negocioConfig';
import { toDateString } from './fecha';
import { formatearMonto } from './formato';

// La app NUNCA envía mensajes por WhatsApp (filosofía del proyecto):
// prepara el mensaje y arma el link wa.me para que el dueño lo mande con un clic.
// Cada job es idempotente: corre una vez por día/negocio y no duplica mensajes.

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

function inicioDelDia(offsetDias = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (offsetDias) d.setDate(d.getDate() + offsetDias);
  return d;
}

function finDelDia(offsetDias = 0) {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  if (offsetDias) d.setDate(d.getDate() + offsetDias);
  return d;
}

function empezarDia(fecha, hora) {
  const [h, m] = String(hora || '19:00').split(':').map(Number);
  const d = new Date(fecha);
  d.setHours(Number.isFinite(h) ? h : 19, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

export function limpiarNumeros(tel) {
  return (tel || '').replace(/[^\d]/g, '');
}

function linkWhatsApp(tel, cuerpo) {
  const solo = limpiarNumeros(tel);
  if (!solo) return null;
  return `https://wa.me/${solo}?text=${encodeURIComponent(cuerpo)}`;
}

// Resumen de un día: ingresos por método (cobros + ventas), propinas y gastos.
// Reutiliza la misma lógica del GET /api/caja.
export async function resumenDelDia(negocioId, fecha) {
  const dia = toDateString(fecha);
  const [pagos, ventas, gastos, cajaRow] = await Promise.all([
    prisma.pago.findMany({ where: { negocioId } }),
    prisma.venta.findMany({ where: { negocioId }, include: { items: true } }),
    prisma.gasto.findMany({ where: { negocioId } }),
    prisma.caja.findMany({ where: { negocioId }, orderBy: { fecha: 'desc' } }),
  ]);

  const ingresosPorMetodo = { EFECTIVO: 0, TRANSFERENCIA: 0, TARJETA: 0 };
  let propinas = 0;
  for (const p of pagos) {
    if (toDateString(p.fecha) !== dia) continue;
    const metodo = p.metodo || 'EFECTIVO';
    ingresosPorMetodo[metodo] = (ingresosPorMetodo[metodo] || 0) + Number(p.monto);
    propinas += Number(p.propina) || 0;
  }
  for (const v of ventas) {
    if (toDateString(v.fecha) !== dia) continue;
    const metodo = v.metodo || 'EFECTIVO';
    const total = (v.items || []).reduce((acc, it) => acc + Number(it.cantidad) * Number(it.precio), 0);
    ingresosPorMetodo[metodo] = (ingresosPorMetodo[metodo] || 0) + total;
  }

  let totalGastos = 0;
  for (const g of gastos) {
    if (toDateString(g.fecha) === dia) totalGastos += Number(g.monto);
  }

  const apertura = cajaRow.find((c) => toDateString(c.fecha) === dia)?.apertura || 0;
  const totalIngresos = Object.values(ingresosPorMetodo).reduce((a, b) => a + b, 0) + propinas;
  const conteoReal = cajaRow.find((c) => toDateString(c.fecha) === dia)?.conteoReal ?? null;
  const esperado = apertura + totalIngresos - totalGastos;

  return {
    apertura,
    ingresosPorMetodo,
    propinas,
    totalIngresos,
    gastos: totalGastos,
    esperado,
    conteoReal,
    diferencia: conteoReal != null ? conteoReal - esperado : null,
  };
}

async function mensajeYaGenerado(negocioId, tipo, turnoId = null, clienteId = null) {
  return prisma.mensajeProgramado.findFirst({
    where: {
      negocioId,
      tipo,
      ...(turnoId != null ? { turnoId } : {}),
      ...(clienteId != null ? { clienteId } : {}),
      creadoEn: { gte: inicioDelDia() },
    },
  });
}

// ─── Jobs individuales ────────────────────────────────────────────

// Recordatorio de turnos: escanea los próximos dentro de la ventana y arma el mensaje.
export async function jobRecordatorios(negocio, config) {
  const cfg = config.automatizaciones.recordatorios;
  if (!cfg?.activo) return { generados: 0 };

  const horasAntes = config.recordatorioHorasAntes;
  const ahora = new Date();
  const fin = new Date(ahora);
  fin.setHours(fin.getHours() + horasAntes);

  const turnos = await prisma.turno.findMany({
    where: {
      negocioId: negocio.id,
      estado: 'PENDIENTE',
      fecha: { gte: ahora, lte: fin },
      cliente: { telefono: { not: null } },
      mensajes: { none: { tipo: 'RECORDATORIO' } },
    },
    include: { cliente: true, servicio: true },
  });

  let generados = 0;
  for (const t of turnos) {
    const cuando = new Date(t.fecha);
    const fechaTxt = cuando.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const horario = cuando.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const nombre = t.cliente?.nombre || 'cliente';
    const servicio = t.servicio?.nombre || 'tu turno';
    let cuerpo = `Hola ${nombre}! Te recuerdo tu turno de ${servicio} el ${fechaTxt} a las ${horario}hs.`;
    if (t.tokenConfirmacion) {
      cuerpo += `\n\n¿Podés confirmarlo? → ${BASE_URL}/confirmar/${t.tokenConfirmacion}`;
    }
    await prisma.mensajeProgramado.create({
      data: {
        negocioId: negocio.id,
        tipo: 'RECORDATORIO',
        destino: t.cliente.telefono,
        cuerpo,
        linkWhatsApp: linkWhatsApp(t.cliente.telefono, cuerpo),
        turnoId: t.id,
        clienteId: t.clienteId,
        agendadoPara: t.fecha,
      },
    });
    generados += 1;
  }
  return { generados };
}

// Cumpleaños: saluda a los clientes que cumplen hoy.
export async function jobCumpleanios(negocio, config) {
  const cfg = config.automatizaciones.cumpleanios;
  if (!cfg?.activo) return { generados: 0 };

  const hoy = new Date();
  const mes = hoy.getMonth();
  const dia = hoy.getDate();

  const clienteRows = await prisma.cliente.findMany({
    where: { negocioId: negocio.id, telefono: { not: null }, fechaNacimiento: { not: null } },
  });
  const cumpleaneros = clienteRows.filter((c) => {
    const f = new Date(c.fechaNacimiento);
    return f.getMonth() === mes && f.getDate() === dia;
  });

  let generados = 0;
  for (const c of cumpleaneros) {
    if (await mensajeYaGenerado(negocio.id, 'CUMPLEANOS', null, c.id)) continue;
    const cuerpo = `¡Feliz cumpleaños ${c.nombre}! 🎂 Te deseamos lo mejor y te esperamos en ${negocio.nombre} para celebrarlo. 🎁`;
    await prisma.mensajeProgramado.create({
      data: {
        negocioId: negocio.id,
        tipo: 'CUMPLEANOS',
        destino: c.telefono,
        cuerpo,
        linkWhatsApp: linkWhatsApp(c.telefono, cuerpo),
        clienteId: c.id,
        agendadoPara: new Date(),
      },
    });
    generados += 1;
  }
  return { generados };
}

// Parte diario: resumen del día para el dueño, a la hora configurada.
export async function jobParteDiario(negocio, config, forzar = false) {
  const cfg = config.automatizaciones.parteDiario;
  const telefono = config.notificaciones.telefono;
  if (!cfg?.activo || !telefono) return { generados: 0 };
  if (!forzar && config.ultimosJobs?.parteDiario === toDateString(new Date())) return { generados: 0 };

  const hoy = new Date();
  const r = await resumenDelDia(negocio.id, hoy);

  const turnosManana = await prisma.turno.count({
    where: { negocioId: negocio.id, estado: 'PENDIENTE', fecha: { gte: inicioDelDia(1), lte: finDelDia(1) } },
  });
  const deudores = await prisma.turno.count({ where: { negocioId: negocio.id, estado: 'FALTA_PAGAR' } });
  const stockBajo = await prisma.producto.count({
    where: { negocioId: negocio.id, stockMinimo: { gt: 0 } },
  });

  const metodo = (k) => {
    const v = r.ingresosPorMetodo[k] || 0;
    return v > 0 ? `${k === 'EFECTIVO' ? '💵 Efectivo: ' : k === 'TRANSFERENCIA' ? '🏦 Transferencia: ' : '💳 Tarjeta: '}${formatearMonto(v)}` : null;
  };
  const metodos = [metodo('EFECTIVO'), metodo('TRANSFERENCIA'), metodo('TARJETA')].filter(Boolean).join('\n');

  let cuerpo = `📊 Parte diario de ${negocio.nombre} (${hoy.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })})\n\nIngresos de hoy: **${formatearMonto(r.totalIngresos)}**\n${metodos || 'Sin ingresos registrados'}\nPropinas: ${formatearMonto(r.propinas)}\nGastos: ${formatearMonto(r.gastos)}`;
  if (r.conteoReal != null) cuerpo += `\nCaja esperada: ${formatearMonto(r.esperado)} · Real: ${formatearMonto(r.conteoReal)}`;
  cuerpo += `\n\n📅 Turnos de mañana: ${turnosManana}\n⚠️ Deudores: ${deudores} · Productos a reponer: ${stockBajo}`;

await prisma.mensajeProgramado.create({
      data: {
        negocioId: negocio.id,
        tipo: 'PARTE_DIARIO',
        destino: telefono,
        cuerpo,
        linkWhatsApp: linkWhatsApp(telefono, cuerpo),
        agendadoPara: empezarDia(hoy, config.automatizaciones.parteDiario.hora || config.notificaciones.horaParteDiario),
      },
    });
  return { generados: 1 };
}

// Cierre de caja: deja armada la fila del día con el "esperado" para contar.
export async function jobCierreCaja(negocio, config, forzar = false) {
  const cfg = config.automatizaciones.cierreCaja;
  const telefono = config.notificaciones.telefono;
  if (!cfg?.activo) return { generados: 0 };
  if (!forzar && config.ultimosJobs?.cierreCaja === toDateString(new Date())) return { generados: 0 };

  const hoy = new Date();
  const dia = toDateString(hoy);
  const existente = await prisma.caja.findFirst({ where: { negocioId: negocio.id } });
  const cajaDeHoy = await prisma.caja.findMany({ where: { negocioId: negocio.id } }).then(
    (todas) => todas.find((c) => toDateString(c.fecha) === dia)
  );

  if (!cajaDeHoy && !existente) {
    await prisma.caja.create({ data: { fecha: hoy, apertura: 0, negocioId: negocio.id } });
  }

  const r = await resumenDelDia(negocio.id, hoy);
  if (telefono) {
    let cuerpo = `🔒 Cierre de caja — ${negocio.nombre} (${hoy.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })})\n\nApertura: ${formatearMonto(r.apertura)}\nIngresos: ${formatearMonto(r.totalIngresos)}\nGastos: ${formatearMonto(r.gastos)}\nCaja esperada: ${formatearMonto(r.esperado)}\n\nContá la caja y guardá el conteo real en la app.`;
    await prisma.mensajeProgramado.create({
      data: {
        negocioId: negocio.id,
        tipo: 'CIERRE_CAJA',
        destino: telefono,
        cuerpo,
        linkWhatsApp: linkWhatsApp(telefono, cuerpo),
        agendadoPara: empezarDia(hoy, config.automatizaciones.cierreCaja.hora || config.notificaciones.horaCierre),
      },
    });
  }
  return { generados: telefono ? 1 : 0 };
}

// Reactivación: clientes sin turnos en N días reciben un mensaje para volver.
export async function jobReactivacion(negocio, config, forzar = false) {
  const cfg = config.automatizaciones.reactivacion;
  if (!cfg?.activo) return { generados: 0 };
  if (!forzar && config.ultimosJobs?.reactivacion === toDateString(new Date())) return { generados: 0 };
  const dias = Number(cfg.dias) || 30;

  const limite = new Date();
  limite.setDate(limite.getDate() - dias);
  limite.setHours(0, 0, 0, 0);

  const clientes = await prisma.cliente.findMany({
    where: { negocioId: negocio.id, telefono: { not: null } },
    select: { id: true, nombre: true, telefono: true },
  });

  let generados = 0;
  for (const c of clientes) {
    const turnos = await prisma.turno.count({
      where: { negocioId: negocio.id, clienteId: c.id, fecha: { gte: limite } },
    });
    if (turnos > 0) continue;
    if (await mensajeYaGenerado(negocio.id, 'REACTIVACION', null, c.id)) continue;
    const cuerpo = `¡Hola ${c.nombre}! 😊 Hace tiempo que no te vemos en ${negocio.nombre}. Te preparamos una atención especial para tu vuelta. ¿Te anotás?`;
    await prisma.mensajeProgramado.create({
      data: {
        negocioId: negocio.id,
        tipo: 'REACTIVACION',
        destino: c.telefono,
        cuerpo,
        linkWhatsApp: linkWhatsApp(c.telefono, cuerpo),
        clienteId: c.id,
        agendadoPara: new Date(),
      },
    });
    generados += 1;
  }
  return { generados };
}

// Oferta de waitlist: cuando se cancela un turno, ofrece el hueco al primero de la lista
// de espera del negocio (mismo servicio si aplica) con teléfono válido. Crea un
// MensajeProgramado de tipo OFERTA_SLOT preparado para enviar por wa.me.
export async function generarOfertaCancelacion(negocio, turno, config) {
  const cfg = config.automatizaciones?.ofertaCancelacion;
  if (!cfg?.activo) return { generado: false, razon: 'inactivo' };
  if (turno.estado !== 'CANCELADO') return { generado: false, razon: 'no_cancelado' };

  const duplicado = await prisma.mensajeProgramado.findFirst({
    where: { negocioId: negocio.id, tipo: 'OFERTA_SLOT', turnoId: turno.id, estado: 'PENDIENTE' },
  });
  if (duplicado) return { generado: false, razon: 'duplicado' };

  const enEspera = await prisma.listaEspera.findMany({
    where: {
      negocioId: negocio.id,
      ...(turno.servicioId ? { OR: [{ servicioId: turno.servicioId }, { servicioId: null }] } : {}),
    },
    include: { cliente: true },
    orderBy: { creadoEn: 'asc' },
  });
  const candidato = enEspera.find((e) => limpiarNumeros(e.cliente?.telefono).length >= 8);
  if (!candidato) return { generado: false, razon: 'sin_waitlist' };

  const cuando = new Date(turno.fecha);
  const fechaTxt = cuando.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  const horario = cuando.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  const servicio = turno.servicio?.nombre || 'tu servicio';
  const cuerpo = `¡Hola ${candidato.cliente.nombre}! Se liberó un turno de ${servicio} el ${fechaTxt} a las ${horario}hs en ${negocio.nombre}. ¿Te lo reservo?`;

  await prisma.mensajeProgramado.create({
    data: {
      negocioId: negocio.id,
      tipo: 'OFERTA_SLOT',
      destino: candidato.cliente.telefono,
      cuerpo,
      linkWhatsApp: linkWhatsApp(candidato.cliente.telefono, cuerpo),
      turnoId: turno.id,
      clienteId: candidato.clienteId,
      agendadoPara: new Date(),
    },
  });
  // El puesto queda ocupado: se quita de la fila para no repescar al mismo.
  await prisma.listaEspera.delete({ where: { id: candidato.id } });
  return { generado: true, cliente: candidato.cliente.nombre };
}

// Ejecuta TODOS los jobs activos del negocio (idempotente por día).
// forzar=true ignora el "ya corrió hoy" para los jobs diarios (parte diario, cierre, reactivación).
export async function ejecutarAutomatizaciones(negocio, { forzar = false } = {}) {
  const config = parseConfig(negocio.config);

  const resultados = {};
  try {
    resultados.recordatorios = await jobRecordatorios(negocio, config);
    resultados.cumpleanios = await jobCumpleanios(negocio, config);
    resultados.reactivacion = await jobReactivacion(negocio, config, forzar);
    resultados.parteDiario = await jobParteDiario(negocio, config, forzar);
    resultados.cierreCaja = await jobCierreCaja(negocio, config, forzar);
  } catch (error) {
    console.error('Error en automatizaciones:', error);
    resultados.error = error.message;
  }

  // Persistir los marcadores "último job ejecutado" para no repetir en el día.
  const actualizado = parseConfig(negocio.config);
  const hoy = toDateString(new Date());
  const mark = (key, generado, cfg) => {
    if (!cfg?.activo) return '';
    if (key === 'reactivacion') return hoy; // job diario: corre una vez al día aunque no haya quién
    return generado > 0 ? hoy : actualizado.ultimosJobs[key] || '';
  };

  actualizado.ultimosJobs = {
    ...actualizado.ultimosJobs,
    parteDiario: mark('parteDiario', resultados.parteDiario?.generados || 0, config.automatizaciones.parteDiario),
    cierreCaja: mark('cierreCaja', resultados.cierreCaja?.generados || 0, config.automatizaciones.cierreCaja),
    reactivacion: mark('reactivacion', resultados.reactivacion?.generados || 0, config.automatizaciones.reactivacion),
  };

  await prisma.negocio.update({
    where: { id: negocio.id },
    data: { config: serializarConfig(actualizado) },
  });

  return resultados;
}

// Ejecuta las automatizaciones de TODOS los negocios (cron serverless).
// Un negocio que falle no tira abajo el resto; cada corrida sigue siendo
// idempotente por día (respeta ultimosJobs). No fuerza jobs manuales.
export async function ejecutarAutomatizacionesDeTodos() {
  const negocios = await prisma.negocio.findMany({
    select: { id: true, nombre: true, config: true },
  });

  const porNegocio = [];
  for (const negocio of negocios) {
    try {
      const detalle = await ejecutarAutomatizaciones(negocio);
      porNegocio.push({ negocioId: negocio.id, ok: true, detalle });
    } catch (error) {
      console.error(`Error al ejecutar automatizaciones del negocio ${negocio.id}:`, error);
      porNegocio.push({ negocioId: negocio.id, ok: false, error: error.message });
    }
  }

  const totales = { negocios: negocios.length, conError: 0, generados: 0 };
  for (const r of porNegocio) {
    if (!r.ok) {
      totales.conError += 1;
      continue;
    }
    for (const key of Object.keys(r.detalle)) {
      const { generados } = r.detalle[key] || {};
      if (Number.isFinite(generados)) totales.generados += generados;
    }
  }

  return { porNegocio, totales };
}