// Validación de los pasos que devuelve el modelo. Puro: sin Next, sin DOM.
// Vive acá para poder testearlo y para que la ruta quede delgada.

export const MAX_PASOS = 8;
export const MAX_ITEMS = 30;
export const ENTIDADES = ['cliente', 'producto', 'servicio', 'gasto', 'turno'];

export function limpiarTexto(valor, max = 80) {
  return String(valor || '').trim().slice(0, max);
}

export function limpiarNumero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

export function extraerJson(texto) {
  if (typeof texto !== 'string') return null;
  const inicio = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (inicio === -1 || fin === -1 || fin < inicio) return null;
  try {
    return JSON.parse(texto.slice(inicio, fin + 1));
  } catch {
    return null;
  }
}

// Normaliza los items de un lote según la entidad. Descarta lo que no tiene
// los datos mínimos para guardarse.
export function sanitizarItems(entidad, items) {
  const lista = Array.isArray(items) ? items.slice(0, MAX_ITEMS) : [];

  return lista
    .map((item) => {
      if (entidad === 'cliente') {
        return { nombre: limpiarTexto(item?.nombre), telefono: limpiarTexto(item?.telefono, 30) };
      }
      if (entidad === 'producto') {
        return {
          nombre: limpiarTexto(item?.nombre),
          precio: limpiarNumero(item?.precio),
          stock: limpiarNumero(item?.stock) ?? 0,
        };
      }
      if (entidad === 'servicio') {
        return {
          nombre: limpiarTexto(item?.nombre),
          precio: limpiarNumero(item?.precio),
          duracion: limpiarNumero(item?.duracion) ?? 30,
        };
      }
      if (entidad === 'gasto') {
        return {
          concepto: limpiarTexto(item?.concepto),
          monto: limpiarNumero(item?.monto),
          categoria: limpiarTexto(item?.categoria, 40),
        };
      }
      if (entidad === 'turno') {
        return {
          cliente: limpiarTexto(item?.cliente),
          servicio: limpiarTexto(item?.servicio),
          fecha: limpiarTexto(item?.fecha, 10),
          hora: limpiarTexto(item?.hora, 5),
        };
      }
      return null;
    })
    .filter((item) => {
      if (!item) return false;
      if (entidad === 'cliente') return item.nombre.length >= 2;
      if (entidad === 'producto' || entidad === 'servicio') {
        return item.nombre.length >= 2 && item.precio !== null;
      }
      if (entidad === 'gasto') return item.concepto.length >= 2 && item.monto > 0;
      if (entidad === 'turno') {
        return item.cliente.length >= 2 && item.servicio.length >= 2 && item.fecha.length === 10;
      }
      return false;
    });
}

// Filtra los pasos contra el catálogo de señuelos de la pantalla.
// Todo lo que no existe en la pantalla se descarta: el modelo no puede inventar controles.
export function validarPasos(pasos, ids) {
  if (!Array.isArray(pasos)) return [];
  const limpios = [];

  for (const paso of pasos.slice(0, MAX_PASOS)) {
    if (!paso || typeof paso !== 'object') continue;
    const tipo = paso.tipo;

    if (tipo === 'decir') {
      const texto = limpiarTexto(paso.texto, 220);
      if (texto) limpios.push({ tipo: 'decir', texto });
      continue;
    }

    if (tipo === 'esperar') {
      limpios.push({ tipo: 'esperar', ms: Math.min(3000, Number(paso.ms) || 700) });
      continue;
    }

    if (tipo === 'ir' || tipo === 'tocar' || tipo === 'resaltar') {
      const senuelo = String(paso.senuelo || '');
      if (!ids.has(senuelo)) continue;
      const limpio = { tipo, senuelo };
      if (paso.decir) limpio.decir = limpiarTexto(paso.decir, 220);
      limpios.push(limpio);
      continue;
    }

    if (tipo === 'crear' && ENTIDADES.includes(paso.entidad)) {
      const items = sanitizarItems(paso.entidad, paso.items);
      if (items.length) limpios.push({ tipo: 'crear', entidad: paso.entidad, items });
    }
  }

  return limpios;
}
