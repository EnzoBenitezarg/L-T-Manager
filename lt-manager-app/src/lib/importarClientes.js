// Importar clientes de una lista pegada: columnas de Excel o Google Sheets, un CSV,
// o líneas sueltas copiadas de WhatsApp ("Juan García 11 2345 6789").
// Todo puro (sin base ni IA): la ruta /api/clientes/importar decide qué guardar.

import { normalizarTelefono } from './telefonos.js';

export const MAX_FILAS = 1000;

const sinAcentos = (x) =>
  String(x || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Clave para comparar nombres: "  José  PÉREZ " y "jose perez" son el mismo. */
export const claveNombre = (nombre) => sinAcentos(nombre);

const pareceTelefono = (x) => {
  const digitos = String(x || '').replace(/\D/g, '');
  return digitos.length >= 7 && digitos.length <= 15 && /^[\d\s+\-().]+$/.test(String(x).trim());
};
const pareceEmail = (x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x || '').trim());

// Títulos de columna que se reconocen (sin acentos, en minúscula).
const TITULOS = {
  nombre: /^(nombre|nombres|cliente|nombre y apellido|nombre completo|contacto)$/,
  apellido: /^(apellido|apellidos)$/,
  telefono: /^(telefono|tel|celular|cel|movil|whatsapp|wsp|numero|phone)$/,
  email: /^(email|e-mail|mail|correo|correo electronico)$/,
};

function columnaDeTitulo(titulo) {
  const t = sinAcentos(titulo);
  return Object.keys(TITULOS).find((k) => TITULOS[k].test(t)) || null;
}

/** Separa una fila de CSV respetando comillas ("Pérez, Juan"). */
function partirFila(linea, sep) {
  if (sep === '\t') return linea.split('\t').map((c) => c.trim());
  const celdas = [];
  let actual = '';
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (entreComillas && linea[i + 1] === '"') {
        actual += '"';
        i++;
      } else entreComillas = !entreComillas;
    } else if (ch === sep && !entreComillas) {
      celdas.push(actual.trim());
      actual = '';
    } else actual += ch;
  }
  celdas.push(actual.trim());
  return celdas;
}

/** El separador que divide casi todas las filas en la misma cantidad (2 o más) de columnas. */
function detectarSeparador(lineas) {
  for (const sep of ['\t', ';', ',']) {
    const cuentas = lineas.map((l) => partirFila(l, sep).length);
    const base = cuentas[0];
    if (base < 2) continue;
    const iguales = cuentas.filter((n) => n === base).length;
    if (iguales / cuentas.length >= 0.8) return sep;
  }
  return null;
}

/**
 * Lee una tabla (Excel pegado o CSV). Devuelve null si el texto no tiene columnas.
 * Con títulos usa esos; sin títulos adivina por el contenido: la columna con
 * teléfonos, la que tiene @ y el resto es el nombre.
 */
export function leerTabla(texto) {
  const lineas = String(texto || '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (lineas.length === 0) return null;
  const sep = detectarSeparador(lineas);
  if (!sep) return null;

  const filas = lineas.map((l) => partirFila(l, sep));
  const titulos = filas[0].map(columnaDeTitulo);
  const conTitulos = titulos.some(Boolean);
  const datos = conTitulos ? filas.slice(1) : filas;

  let mapa = titulos;
  if (!conTitulos) {
    const ancho = filas[0].length;
    mapa = Array.from({ length: ancho }, (_, i) => {
      const celdas = datos.map((f) => f[i]).filter(Boolean);
      if (!celdas.length) return null;
      if (celdas.filter(pareceTelefono).length / celdas.length >= 0.6) return 'telefono';
      if (celdas.filter(pareceEmail).length / celdas.length >= 0.6) return 'email';
      return 'nombre';
    });
  }
  // Una tabla sin columna de nombre no sirve como tabla: que la lea el parser de líneas.
  if (!mapa.includes('nombre')) return null;

  return datos.map((fila) => {
    const nombre = [];
    const apellido = [];
    const item = { nombre: '', telefono: null, email: null };
    fila.forEach((celda, i) => {
      if (!celda) return;
      const col = mapa[i];
      if (col === 'nombre') nombre.push(celda);
      else if (col === 'apellido') apellido.push(celda);
      else if (col === 'telefono' && !item.telefono) item.telefono = celda;
      else if (col === 'email' && !item.email) item.email = celda;
    });
    item.nombre = [...nombre, ...apellido].join(' ');
    return item;
  });
}

/** Una línea suelta: "Juan García 11 2345 6789" o "• María +54 9 11 9876 5432". */
export function parsearLinea(linea) {
  const limpia = String(linea || '').trim().replace(/^[•\-*\d.)]+\s+/, '');
  const numero = limpia.match(/(\+?\d[\d\s\-().]{6,}\d)/);
  let nombre = limpia;
  let telefono = null;
  if (numero) {
    nombre = limpia.replace(numero[0], ' ').replace(/[,;:\-|]+\s*$/, '').trim();
    telefono = numero[0];
  }
  if (!nombre || !/[a-záéíóúñü]/i.test(nombre)) return null;
  return { nombre, telefono, email: null };
}

/** Lee el texto como tabla o, si no tiene columnas, línea por línea. */
export function leerClientes(texto) {
  const tabla = leerTabla(texto);
  if (tabla) return { origen: 'tabla', items: tabla.slice(0, MAX_FILAS) };
  const items = String(texto || '')
    .split(/\r?\n/)
    .map(parsearLinea)
    .filter(Boolean)
    .slice(0, MAX_FILAS);
  return { origen: 'lineas', items };
}

/** Deja un cliente listo para guardar: espacios, teléfono normalizado, largo máximo. */
export function limpiarItem(item) {
  const nombre = String(item?.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const telefono = item?.telefono ? normalizarTelefono(String(item.telefono)) : null;
  const email = pareceEmail(item?.email) ? String(item.email).trim().toLowerCase().slice(0, 120) : null;
  return { nombre, telefono: telefono && telefono.length >= 7 ? telefono : null, email };
}

/**
 * Separa lo que se puede guardar de lo que no.
 * `existentes` son los clientes del negocio ({ nombre, telefono }).
 * Repetido = mismo teléfono o mismo nombre que uno que ya está (en la base o más arriba en la lista).
 */
export function clasificar(items, existentes = []) {
  const enBase = {
    telefonos: new Set(existentes.map((c) => c.telefono).filter(Boolean).map((t) => normalizarTelefono(t))),
    nombres: new Set(existentes.map((c) => claveNombre(c.nombre)).filter(Boolean)),
  };
  const enLista = { telefonos: new Set(), nombres: new Set() };
  const esta = (donde, item, clave) => (item.telefono && donde.telefonos.has(item.telefono)) || donde.nombres.has(clave);
  const nuevos = [];
  const repetidos = [];
  const sinTelefono = [];

  for (const crudo of items) {
    const item = limpiarItem(crudo);
    if (!item.nombre) continue;
    const clave = claveNombre(item.nombre);
    if (esta(enBase, item, clave)) {
      repetidos.push({ nombre: item.nombre, razon: 'Ya está en tus clientes' });
      continue;
    }
    if (esta(enLista, item, clave)) {
      repetidos.push({ nombre: item.nombre, razon: 'Aparece dos veces en la lista' });
      continue;
    }
    if (!item.telefono) {
      sinTelefono.push({ nombre: item.nombre, razon: 'Sin teléfono reconocible' });
      continue;
    }
    nuevos.push(item);
    enLista.telefonos.add(item.telefono);
    enLista.nombres.add(clave);
  }
  return { nuevos, repetidos, sinTelefono };
}
