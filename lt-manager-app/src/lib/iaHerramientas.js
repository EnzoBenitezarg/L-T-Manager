// Catálogo de acciones que la IA puede proponer sobre los datos del negocio.
//
// Idea: la IA NUNCA escribe en la base. Propone acciones que el
// usuario tiene que aprobar; recién entonces se invoca el handler HTTP real del
// módulo correspondiente. Así la autorización, el aislamiento por negocio y las
// reglas de negocio (disponibilidad, bloqueos, choques, capacidad, deduplicación)
// se cumplen una sola vez, en el código que ya existe y ya está testeado.
//
// Este archivo es la única fuente de verdad del catálogo: el prompt de
// Milo (/api/agente) se arma a partir de acá, así que una herramienta nueva aparece
// documentada en el prompt sin tocar el texto.

import crypto from 'crypto';
import prisma from './prisma';
import { ESTADOS_TURNO } from './turnos';
import {
  METODOS_PAGO,
  RESTOS,
  prepararCobro,
  prepararVenta,
  prepararFiado,
  prepararPagoFiado,
  prepararCaja,
  prepararCompra,
} from './iaPlata';
import { prepararBloqueo } from './agente/agenda.js';

export const NIVEL_CONFIRMAR = 'CONFIRMAR';
export const NIVEL_CONFIRMAR_FUERTE = 'CONFIRMAR_FUERTE';

// --- definición de campos -----------------------------------------------------

const C = (campo, etiqueta, tipo, requerido = false, extra = {}) => ({
  campo,
  etiqueta,
  tipo,
  requerido,
  ...extra,
});

// 'referencia' apunta a otro registro: acepta el id numérico del índice de
// entidades o el nombre textual, y se resuelve siempre dentro del negocio.
//   refSalida: nombre del campo del cuerpo donde va el id resuelto (alturas).
//   opciones:  { soloIdentifica } para el registro que la edición modifica.
const ref = (campo, etiqueta, refObjetivo, requerido, refSalida, opciones = {}) =>
  C(campo, etiqueta, 'referencia', requerido, { refObjetivo, refSalida, ...opciones });

/** Atajo para la referencia que identifica el registro a editar. */
const refId = (campo, etiqueta, refObjetivo) =>
  ref(campo, etiqueta, refObjetivo, true, null, { soloIdentifica: true });

// --- catálogo -----------------------------------------------------------------

export const HERRAMIENTAS = {
  crear_cliente: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'cliente',
    modulo: 'clientes',
    verbo: 'Crear cliente',
    cuando: 'para dar de alta un cliente que todavía no está en el sistema',
    ruta: '/api/clientes',
    metodoCrear: 'POST',
    metodoEditar: null,
    campos: [
      C('nombre', 'Nombre', 'texto', true),
      C('telefono', 'Teléfono', 'texto'),
      C('email', 'Email', 'texto'),
      C('etiquetas', 'Etiquetas', 'texto', false, { ayuda: 'separadas por coma' }),
    ],
  },
  editar_cliente: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'cliente',
    modulo: 'clientes',
    edicion: true,
    verbo: 'Editar cliente',
    cuando: 'para corregir o completar los datos de un cliente existente',
    ruta: '/api/clientes',
    metodoCrear: null,
    metodoEditar: 'PUT',
    campos: [
      refId('cliente', 'Cliente', 'cliente'),
      C('nombre', 'Nombre', 'texto'),
      C('telefono', 'Teléfono', 'texto'),
      C('email', 'Email', 'texto'),
      C('etiquetas', 'Etiquetas', 'texto', false, { ayuda: 'separadas por coma' }),
    ],
  },

  crear_servicio: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'servicio',
    modulo: 'servicios',
    verbo: 'Crear servicio',
    cuando: 'para agregar un servicio nuevo a la carta',
    ruta: '/api/servicios',
    metodoCrear: 'POST',
    metodoEditar: null,
    campos: [
      C('nombre', 'Nombre', 'texto', true),
      C('precio', 'Precio', 'numero', true),
      C('duracion', 'Duración', 'entero', false, { ayuda: 'minutos' }),
      C('descripcion', 'Descripción', 'texto'),
      C('iva', 'IVA', 'numero', false, { ayuda: 'porcentaje, ej 21' }),
    ],
  },
  editar_servicio: {
    nivel: NIVEL_CONFIRMAR_FUERTE,
    objetivo: 'servicio',
    modulo: 'servicios',
    edicion: true,
    guardaCompleto: true,
    verbo: 'Editar servicio',
    cuando:
      'para cambiar precio, duración o IVA de un servicio. Siempre se pide confirmación: el precio se usa en turnos y ventas ya tomados',
    ruta: '/api/servicios',
    metodoCrear: null,
    metodoEditar: 'PUT',
    campos: [
      refId('servicio', 'Servicio', 'servicio'),
      C('nombre', 'Nombre', 'texto'),
      C('precio', 'Precio', 'numero'),
      C('duracion', 'Duración', 'entero', false, { ayuda: 'minutos' }),
      C('descripcion', 'Descripción', 'texto'),
      C('iva', 'IVA', 'numero', false, { ayuda: 'porcentaje, ej 21' }),
    ],
  },

  crear_producto: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'producto',
    modulo: 'productos',
    verbo: 'Crear producto',
    cuando: 'para cargar un producto en el stock',
    ruta: '/api/productos',
    metodoCrear: 'POST',
    metodoEditar: null,
    campos: [
      C('nombre', 'Nombre', 'texto', true),
      C('precio', 'Precio', 'numero', true),
      C('stock', 'Stock', 'entero'),
      C('stockMinimo', 'Stock mínimo', 'entero'),
      C('unidad', 'Unidad', 'texto', false, { ayuda: 'unidad, kg, docena o pack' }),
    ],
  },
  editar_producto: {
    nivel: NIVEL_CONFIRMAR_FUERTE,
    objetivo: 'producto',
    modulo: 'productos',
    edicion: true,
    guardaCompleto: true,
    verbo: 'Editar producto',
    cuando:
      'para tocar precio o stock de un producto. Siempre se pide confirmación: el precio se usa en ventas y el stock se descuenta al vender',
    ruta: '/api/productos',
    metodoCrear: null,
    metodoEditar: 'PUT',
    campos: [
      refId('producto', 'Producto', 'producto'),
      C('nombre', 'Nombre', 'texto'),
      C('precio', 'Precio', 'numero'),
      C('stock', 'Stock', 'entero'),
      C('stockMinimo', 'Stock mínimo', 'entero'),
      C('unidad', 'Unidad', 'texto'),
    ],
  },

  crear_turno: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'turno',
    modulo: 'turnos',
    verbo: 'Agendar turno',
    cuando: 'para reservar un turno para un cliente',
    ruta: '/api/turnos',
    metodoCrear: 'POST',
    metodoEditar: null,
    campos: [
      ref('cliente', 'Cliente', 'cliente', true, 'clienteId', { aceptaNuevo: true }),
      ref('servicio', 'Servicio', 'servicio', true, 'servicioId'),
      C('fecha', 'Fecha y hora', 'fecha', true, { ayuda: 'formato YYYY-MM-DD HH:MM' }),
      C('duracionOverride', 'Duración', 'entero', false, { ayuda: 'minutos; si se omite usa la del servicio' }),
      C('profesionalId', 'Profesional', 'entero', false, { ayuda: 'id del profesional, si corresponde' }),
    ],
  },
  editar_turno: {
    nivel: NIVEL_CONFIRMAR_FUERTE,
    objetivo: 'turno',
    modulo: 'turnos',
    edicion: true,
    verbo: 'Modificar turno',
    cuando:
      'para mover, cambiar el estado o reasignar un turno ya reservado. Siempre se pide confirmación porque toca la agenda de un cliente',
    ruta: '/api/turnos',
    metodoCrear: null,
    metodoEditar: 'PATCH',
    campos: [
      refId('turno', 'Turno', 'turno'),
      C('fecha', 'Fecha y hora', 'fecha', false, { ayuda: 'formato YYYY-MM-DD HH:MM' }),
      C('estado', 'Estado', 'estado', false, { valores: ESTADOS_TURNO }),
      C('profesionalId', 'Profesional', 'entero'),
    ],
  },

  crear_gasto: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'gasto',
    modulo: null,
    soloAdmin: true,
    verbo: 'Registrar gasto',
    cuando: 'para cargar un gasto del negocio',
    ruta: '/api/gastos',
    metodoCrear: 'POST',
    metodoEditar: null,
    campos: [
      C('concepto', 'Concepto', 'texto', true),
      C('monto', 'Monto', 'numero', true),
      C('categoria', 'Categoría', 'texto', false, { ayuda: 'ej: Alquiler, Insumos, Servicios' }),
    ],
  },
  editar_gasto: {
    nivel: NIVEL_CONFIRMAR_FUERTE,
    objetivo: 'gasto',
    modulo: null,
    soloAdmin: true,
    edicion: true,
    verbo: 'Editar gasto',
    cuando: 'para corregir el monto, concepto o categoría de un gasto cargado',
    ruta: '/api/gastos',
    metodoCrear: null,
    metodoEditar: 'PUT',
    campos: [
      refId('gasto', 'Gasto', 'gasto'),
      C('concepto', 'Concepto', 'texto'),
      C('monto', 'Monto', 'numero'),
      C('categoria', 'Categoría', 'texto'),
    ],
  },

  // Plata: `preparar` hace las cuentas y arma la tarjeta (ver iaPlata.js). Ninguna
  // se deshace con un toque: se corrige desde su pantalla.
  cobrar: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'cobro',
    modulo: 'cobros',
    plata: true,
    verbo: 'Cobrar',
    ruta: '/api/cobros',
    metodoCrear: 'POST',
    campos: [
      ref('turno', 'Turno', 'turno', false, null),
      ref('cliente', 'Cliente', 'cliente', false, 'clienteId', { aceptaNuevo: true }),
      ref('servicio', 'Servicio', 'servicio', false, 'servicioId'),
      C('pagado', 'Pagado', 'numero', false, { ayuda: 'lo que pagó; si pagó todo, no lo mandes' }),
      C('resto', 'Diferencia', 'estado', false, { valores: RESTOS }),
      C('metodo', 'Medio de pago', 'estado', false, { valores: METODOS_PAGO }),
    ],
    preparar: prepararCobro,
  },
  vender: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'venta',
    modulo: 'ventas',
    plata: true,
    verbo: 'Vender',
    ruta: '/api/ventas',
    metodoCrear: 'POST',
    campos: [
      ref('producto', 'Producto', 'producto', true, null),
      C('cantidad', 'Cantidad', 'entero'),
      ref('cliente', 'Cliente', 'cliente', false, 'clienteId', { aceptaNuevo: true }),
      C('metodo', 'Medio de pago', 'estado', false, { valores: METODOS_PAGO }),
    ],
    preparar: prepararVenta,
  },
  anotar_fiado: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'fiado',
    modulo: 'cobros',
    plata: true,
    verbo: 'Anotar fiado',
    ruta: '/api/deudas',
    metodoCrear: 'POST',
    campos: [
      ref('cliente', 'Cliente', 'cliente', true, 'clienteId', { aceptaNuevo: true }),
      C('concepto', 'Concepto', 'texto', true),
      C('total', 'Total', 'numero', true),
    ],
    preparar: prepararFiado,
  },
  cobrar_fiado: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'fiado',
    modulo: 'cobros',
    plata: true,
    verbo: 'Cobrar fiado',
    ruta: '/api/deudas',
    metodoCrear: 'PATCH',
    campos: [
      ref('cliente', 'Cliente', 'cliente', true, 'clienteId'),
      C('monto', 'Monto', 'numero', false, { ayuda: 'si pagó todo, no lo mandes' }),
      C('metodo', 'Medio de pago', 'estado', false, { valores: METODOS_PAGO }),
    ],
    preparar: prepararPagoFiado,
  },
  guardar_caja: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'caja',
    modulo: null,
    soloAdmin: true,
    plata: true,
    verbo: 'Guardar caja',
    ruta: '/api/caja',
    metodoCrear: 'POST',
    campos: [
      C('apertura', 'Apertura', 'numero', false, { ayuda: 'plata con la que abre' }),
      C('conteoReal', 'Conteo', 'numero', false, { ayuda: 'plata contada al cerrar' }),
    ],
    preparar: prepararCaja,
  },

  // Agenda: no tocan plata. El bloqueo avisa si pisa turnos, pero no los cancela.
  bloquear_horario: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'bloqueo',
    modulo: 'turnos',
    verbo: 'Bloquear horario',
    ruta: '/api/bloqueos',
    metodoCrear: 'POST',
    campos: [
      C('dia', 'Día', 'fecha', true, { ayuda: "'AAAA-MM-DD'" }),
      C('desde', 'Desde', 'texto', false, { ayuda: "'HH:MM'; sin desde ni hasta es el día entero" }),
      C('hasta', 'Hasta', 'texto', false, { ayuda: "'HH:MM'" }),
      C('motivo', 'Motivo', 'texto'),
    ],
    preparar: prepararBloqueo,
  },
  anotar_espera: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'espera',
    modeloPrisma: 'listaEspera',
    modulo: 'turnos',
    verbo: 'Sumar a la lista de espera',
    ruta: '/api/espera',
    metodoCrear: 'POST',
    campos: [
      ref('cliente', 'Cliente', 'cliente', true, 'clienteId', { aceptaNuevo: true }),
      ref('servicio', 'Servicio', 'servicio', false, 'servicioId'),
      C('texto', 'Nota', 'texto', false, { ayuda: 'qué día u horario le sirve' }),
    ],
  },

  // Stock: una compra suma mercadería y actualiza el costo. Es plata: no se deshace con un toque.
  cargar_compra: {
    nivel: NIVEL_CONFIRMAR,
    objetivo: 'compra',
    modulo: null,
    soloAdmin: true,
    plata: true,
    verbo: 'Cargar compra',
    ruta: '/api/compras',
    metodoCrear: 'POST',
    campos: [
      ref('producto', 'Producto', 'producto', true, null),
      C('cantidad', 'Cantidad', 'entero', true),
      C('costo', 'Costo por unidad', 'numero', false, { ayuda: 'si no lo dijo, se usa el último costo' }),
      ref('proveedor', 'Proveedor', 'proveedor', false, 'proveedorId'),
    ],
    preparar: prepararCompra,
  },
};

export const NOMBRES_HERRAMIENTAS = Object.keys(HERRAMIENTAS);

// --- helpers de valor ---------------------------------------------------------

const esVacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

function textoLimpio(valor) {
  return String(valor ?? '').trim();
}

/** Deja la fecha en "YYYY-MM-DD HH:MM" para que la IA no se coma los segundos. */
function normalizarFecha(valor) {
  const crudo = textoLimpio(valor);
  if (!crudo) return null;
  // Acepta "2026-03-10 14:00", "2026-03-10T14:00", "10/03/2026 14:00", o ya un ISO.
  let iso = crudo;
  if (/^\d{2}\/\d{2}\/\d{4}/.test(crudo)) {
    const [d, m, y] = crudo.slice(0, 10).split('/');
    iso = `${y}-${m}-${d}${crudo.slice(10)}`;
  }
  iso = iso.replace('T', ' ');
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})[ ]?(\d{2})?:?(\d{2})?/);
  if (!match) return null;
  const [, y, mes, dia, hh = '00', mm = '00'] = match;
  const fecha = new Date(Number(y), Number(mes) - 1, Number(dia), Number(hh), Number(mm));
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha;
}

function formatearFechaParaIA(fecha) {
  const dosDig = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosDig(fecha.getMonth() + 1)}-${dosDig(fecha.getDate())} ${dosDig(fecha.getHours())}:${dosDig(fecha.getMinutes())}`;
}

// --- resolución de referencias ------------------------------------------------

const SELECTORES = {
  // Cada lista trae el id y todos los campos editables: sin el id la acción no
  // sabe a qué registro apunta, y sin los campos no puede mostrar el "antes".
  cliente: { modelo: 'cliente', campos: { id: true, nombre: true, telefono: true, email: true, etiquetas: true } },
  servicio: { modelo: 'servicio', campos: { id: true, nombre: true, precio: true, duracion: true, descripcion: true, iva: true } },
  producto: { modelo: 'producto', campos: { id: true, nombre: true, precio: true, stock: true, stockMinimo: true, unidad: true } },
  gasto: { modelo: 'gasto', campos: { id: true, concepto: true, monto: true, categoria: true } },
  proveedor: { modelo: 'proveedor', campos: { id: true, nombre: true } },
  turno: { modelo: 'turno', campos: { id: true, fecha: true, estado: true, profesionalId: true, cliente: { select: { nombre: true } }, servicio: { select: { nombre: true } } } },
};

const PLURAL = {
  cliente: 'clientes',
  servicio: 'servicios',
  producto: 'productos',
  gasto: 'gastos',
  turno: 'turnos',
  proveedor: 'proveedores',
};

async function buscarRegistros(negocioId, objetivo, termino) {
  const conf = SELECTORES[objetivo];
  if (!conf) return [];
  const tx = prisma[conf.modelo];
  const base = { where: { negocioId }, select: conf.campos };

  // un turno no tiene nombre: sin id no hay forma de desambiguar
  if (objetivo === 'turno') {
    if (!/^\d+$/.test(termino)) return [];
    const porId = await tx.findFirst({ ...base, where: { ...base.where, id: Number(termino) } });
    return porId ? [porId] : [];
  }

  if (/^\d+$/.test(termino)) {
    const porId = await tx.findFirst({ ...base, where: { ...base.where, id: Number(termino) } });
    return porId ? [porId] : [];
  }
  const campo = objetivo === 'gasto' ? 'concepto' : 'nombre';
  const parecidos = await tx.findMany({
    ...base,
    where: { ...base.where, [campo]: { contains: termino, mode: 'insensitive' } },
    take: 5,
  });
  // "Corte" es el corte, aunque también exista "Corte y barba".
  const exactos = parecidos.filter((r) => r[campo].trim().toLowerCase() === termino.toLowerCase());
  return exactos.length ? exactos : parecidos;
}

function etiquetaDeRegistro(objetivo, reg) {
  if (!reg) return '';
  if (reg.nuevo) return `${reg.nombre} (cliente nuevo)`;
  if (objetivo === 'gasto') return reg.concepto;
  if (objetivo === 'turno') {
    return `${reg.cliente?.nombre || 'Cliente'}: ${reg.servicio?.nombre || 'Servicio'} (${estadoDe(reg.estado)})`;
  }
  return reg.nombre;
}

const estadoDe = (e) => (e === 'CANCELADO' ? 'cancelado' : String(e || '').toLowerCase());

// Un cliente que se crea en la misma tarjeta: todavía no tiene id. La tarjeta lo
// muestra por nombre y /api/ia/accion lo cambia por el real cuando ya existe.
export const esNuevo = (valor) => !!valor && typeof valor === 'object' && typeof valor.nuevo === 'string' && !!valor.nuevo.trim();

async function resolver(negocioId, objetivo, valor, campo = {}) {
  if (esNuevo(valor)) {
    if (objetivo !== 'cliente' || !campo.aceptaNuevo) return { ok: false, error: `no encontré ${objetivo} «${valor.nuevo}»` };
    return { ok: true, registro: { id: null, nombre: valor.nuevo.trim(), nuevo: true } };
  }
  const termino = textoLimpio(valor);
  if (!termino) return { ok: false, error: `falta indicar ${objetivo}` };
  const encontrados = await buscarRegistros(negocioId, objetivo, termino);
  if (encontrados.length === 0) {
    return { ok: false, falta: { objetivo, termino }, error: `no encontré ${objetivo} «${termino}»` };
  }
  if (encontrados.length > 1) {
    const lista = encontrados.map((r) => `«${etiquetaDeRegistro(objetivo, r)}»`).join(', ');
    return { ok: false, error: `hay ${encontrados.length} ${PLURAL[objetivo] || objetivo} con ese nombre (${lista}). Dime cuál` };
  }
  return { ok: true, registro: encontrados[0] };
}

// --- validación ---------------------------------------------------------------

function validarCampo(campo, bruto, negocioId) {
  // referencias se resuelven aparte (pueden ser id o nombre)
  if (campo.tipo === 'referencia') return bruto;

  if (campo.tipo === 'numero' || campo.tipo === 'entero') {
    if (esVacio(bruto)) return campo.requerido ? { error: `falta ${campo.etiqueta.toLowerCase()}` } : null;
    let crudo = String(bruto).replace(/[$\s]/g, '');
    // "5.000" son cinco mil, no cinco.
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(crudo)) crudo = crudo.replace(/\./g, '');
    const n = Number(crudo.replace(',', '.'));
    if (!Number.isFinite(n)) return { error: `${campo.etiqueta} no es un número válido` };
    if (n < 0) return { error: `${campo.etiqueta} no puede ser negativo` };
    return campo.tipo === 'entero' ? Math.round(n) : n;
  }

  if (campo.tipo === 'fecha') {
    if (esVacio(bruto)) return campo.requerido ? { error: 'falta la fecha' } : null;
    const fecha = normalizarFecha(bruto);
    if (!fecha) return { error: `no entendí la fecha «${bruto}». Usá el formato YYYY-MM-DD HH:MM` };
    return fecha;
  }

  if (campo.tipo === 'estado') {
    if (esVacio(bruto)) return null;
    const v = textoLimpio(bruto).toUpperCase().replace(/\s+/g, '_');
    if (!campo.valores.includes(v)) {
      return { error: `${campo.etiqueta.toLowerCase()} no válido. Puede ser: ${campo.valores.join(', ')}` };
    }
    return v;
  }

  const texto = textoLimpio(bruto);
  if (esVacio(texto)) return campo.requerido ? { error: `falta ${campo.etiqueta.toLowerCase()}` } : null;
  if (campo.campo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) {
    return { error: 'el email no parece válido' };
  }
  if (campo.campo === 'telefono' && !/[\d]/.test(texto)) {
    return { error: 'el teléfono no tiene dígitos' };
  }
  return texto;
}

function valorActual(registro, campo) {
  if (!registro) return null;
  const v = registro[campo.campo];
  if (campo.tipo === 'fecha' && v) return formatearFechaParaIA(new Date(v));
  return v ?? null;
}

/**
 * Valida los argumentos que proposed el modelo y los deja listos para mandarse
 * al handler del módulo. No ejecuta nada: solo normaliza y chequea.
 */
export async function validarAccion({ negocioId, tool, args }) {
  const def = HERRAMIENTAS[tool];
  if (!def) return { ok: false, error: `no conozco la acción «${tool}»` };
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    return { ok: false, error: 'la acción no trae datos' };
  }

  const salida = {};
  const refsResueltas = {};
  const errores = [];
  let falta = null;

  for (const campo of def.campos) {
    const bruto = args[campo.campo];

    if (campo.tipo === 'referencia') {
      if (esVacio(bruto)) {
        if (campo.requerido) errores.push(`falta indicar ${campo.etiqueta.toLowerCase()}`);
        continue;
      }
      const r = await resolver(negocioId, campo.refObjetivo, bruto, campo);
      if (!r.ok) {
        errores.push(r.error);
        if (r.falta) falta = r.falta;
        continue;
      }
      refsResueltas[campo.refObjetivo] = { registro: r.registro, salida: campo.refSalida, soloIdentifica: !!campo.soloIdentifica };
      continue;
    }

    const resultado = validarCampo(campo, bruto, negocioId);
    if (resultado && resultado.error) {
      errores.push(resultado.error);
      continue;
    }
    if (resultado !== null && resultado !== undefined) salida[campo.campo] = resultado;
  }

  // en ediciones, la referencia que identifica el registro es obligatoria
  if (def.edicion) {
    const identificador = def.campos.find((c) => c.soloIdentifica);
    if (identificador && !refsResueltas[identificador.refObjetivo]) {
      errores.push(`no encontré el registro a modificar`);
    }
  }

  if (errores.length) return { ok: false, falta, error: errores.join('. ') };

  // las referencias que NO son identificador se inyectan en el cuerpo
  for (const [objetivo, info] of Object.entries(refsResueltas)) {
    if (info.soloIdentifica) continue;
    if (info.salida) salida[info.salida] = info.registro.id;
  }

  return { ok: true, args: salida, refs: refsResueltas, def };
}

/**
 * Arma la propuesta completa (incluye el diff) que se muestra en la tarjeta de
 * confirmación. Se corre al proponer Y al ejecutar: si el diff cambió entre
 * ambos momentos, significa que alguien editó el registro y hay que avisar.
 */
export async function prepararAccion({ negocioId, tool, args }) {
  const v = await validarAccion({ negocioId, tool, args });
  if (!v.ok) return v;
  const { def, args: cuerpo, refs } = v;

  const identificador = def.campos.find((c) => c.soloIdentifica);
  const entidad = identificador ? refs[identificador.refObjetivo]?.registro : null;

  if (def.preparar) {
    const r = await def.preparar({ negocioId, datos: cuerpo, refs });
    if (r.error) return { ok: false, error: r.error };
    const preparacion = {
      tool,
      nivel: def.nivel,
      verbo: def.verbo,
      objetivo: def.objetivo,
      plata: !!def.plata,
      entidadId: null,
      entidad: null,
      cuerpo: r.cuerpo,
      cambios: [],
      detalle: r.detalle,
      resumen: r.resumen,
    };
    preparacion.huella = huellaDe(preparacion);
    return { ok: true, preparacion };
  }

  // diff: para ediciones, qué cambia de verdad (y no lo que la IA pidió)
  let cambios = [];
  if (def.edicion && entidad) {
    cambios = def.campos
      .filter((c) => c.tipo !== 'referencia')
      .filter((c) => cuerpo[c.campo] !== undefined)
      .map((c) => ({
        etiqueta: c.etiqueta,
        antes: valorActual(entidad, c),
        despues: c.tipo === 'fecha' ? formatearFechaParaIA(cuerpo[c.campo]) : cuerpo[c.campo],
      }))
      .filter((c) => JSON.stringify(c.antes) !== JSON.stringify(c.despues));

    if (cambios.length === 0) {
      // Ojo: este camino también se dispara cuando la IA pidió un dato que la
      // herramienta no expone (por ejemplo las notas de un cliente, que en la app
      // viven en la ficha de deuda). Decir sólo "todo igual" deja al usuario sin
      // salida, así que se enlistan los campos que sí se pueden tocar.
      const editables = def.campos
        .filter((c) => c.tipo !== 'referencia' && !c.soloIdentifica)
        .map((c) => c.etiqueta)
        .join(', ');
      return {
        ok: false,
        error: `no hay nada que cambiar con esos datos. Los campos que puedo editar acá son: ${editables}`,
      };
    }
  }

  // el cuerpo ya trae las referencias resueltas (validarAccion las inyectó)
  const cuerpoFinal = { ...cuerpo };

  // Estas rutas guardan el registro entero y ponen un valor por defecto en lo que
  // no llega (el stock volvería a 0): se completa con lo que ya tiene guardado.
  if (def.guardaCompleto) {
    for (const c of def.campos) {
      if (c.tipo !== 'referencia' && cuerpoFinal[c.campo] === undefined) cuerpoFinal[c.campo] = entidad[c.campo];
    }
  }

  // para creaciones, pares etiqueta/valor listos para pintar: las referencias
  // se muestran por nombre, nunca por id crudo
  let detalle = [];
  if (!def.edicion) {
    detalle = def.campos
      .filter((c) => (c.tipo === 'referencia' ? refs[c.refObjetivo] : cuerpoFinal[c.campo] !== undefined))
      .map((c) => ({
        etiqueta: c.etiqueta,
        valor:
          c.tipo === 'referencia'
            ? etiquetaDeRegistro(c.refObjetivo, refs[c.refObjetivo]?.registro)
            : c.tipo === 'fecha'
              ? formatearFechaParaIA(cuerpoFinal[c.campo])
              : cuerpoFinal[c.campo],
      }));
  }

  const preparacion = {
    tool,
    nivel: def.nivel,
    verbo: def.verbo,
    objetivo: def.objetivo,
    entidadId: entidad ? entidad.id : null,
    entidad: entidad ? etiquetaDeRegistro(def.objetivo, entidad) : null,
    cuerpo: cuerpoFinal,
    cambios,
    detalle,
  };
  preparacion.huella = huellaDe(preparacion);
  return { ok: true, preparacion };
}

/**
 * Huella del contenido. Incluye el diff (valor actual + nuevo) y no sólo el
 * cuerpo: si alguien editó el registro entre que se propuso y que se aprobó,
 * el "valor actual" cambia, la huella no coincide y la acción se frena.
 */
export function huellaDe(preparacion) {
  return crypto
    .createHash('sha1')
    .update(
      JSON.stringify({
        tool: preparacion.tool,
        id: preparacion.entidadId,
        cuerpo: preparacion.cuerpo,
        cambios: preparacion.cambios,
      })
    )
    .digest('hex')
    .slice(0, 16);
}

export function metodoDe(def, esEdicion) {
  return esEdicion ? def.metodoEditar : def.metodoCrear;
}

// --- prompt -------------------------------------------------------------------

const TIPOS_PALABRA = {
  texto: 'texto',
  numero: 'número',
  entero: 'número entero',
  fecha: "fecha 'YYYY-MM-DD HH:MM'",
  estado: 'uno de',
  referencia: 'id o nombre',
};

function campoParaPrompt(campo) {
  const detalle = [TIPOS_PALABRA[campo.tipo] || campo.tipo];
  if (campo.valores) detalle.push(campo.valores.join('|'));
  if (campo.ayuda) detalle.push(campo.ayuda);
  return `${campo.campo}${campo.requerido ? '*' : ''} (${detalle.join(', ')})`;
}

/** Catálogo para el prompt, una línea por herramienta: se paga en cada consulta. */
export function catalogoParaPrompt() {
  return NOMBRES_HERRAMIENTAS.map(
    (nombre) => `- ${nombre}: ${HERRAMIENTAS[nombre].campos.map(campoParaPrompt).join('; ')}`
  ).join('\n');
}
