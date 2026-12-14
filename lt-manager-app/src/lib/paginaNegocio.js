// La página pública del negocio: qué guarda el dueño y cómo se limpia.
// Puro (sin base ni archivos) para usarlo en el servidor, el panel y los tests.
// Se guarda en Negocio.config.pagina; la presentación y la zona siguen en
// config.branding porque ya las leían el buscador de negocios y la landing.

import { infoRubro } from './rubros.js';
import { limpiarSellos } from './sellos.js';

export const MAX_FOTOS = 12;
export const LARGO_DESCRIPCION = 600;
export const MAX_PREGUNTAS = 8;

// Paletas de la página. Cada una tiene versión clara y oscura en tonos.module.css,
// probadas para que el texto se lea en los dos modos. "marca" usa el color del
// panel (Configuración > Negocio); el resto no depende de lo que haya ahí.
export const TONOS = [
  { key: 'verde', label: 'Verde B&T', muestra: '#0f5b47' },
  { key: 'petroleo', label: 'Petróleo', muestra: '#0e5a6b' },
  { key: 'bordo', label: 'Bordó', muestra: '#7a1f33' },
  { key: 'ocre', label: 'Ocre', muestra: '#8a5a12' },
  { key: 'grafito', label: 'Grafito', muestra: '#2b3237' },
  { key: 'marca', label: 'Mi color de marca', muestra: null },
];
export const PORTADAS = [
  { key: 'carrusel', label: 'Carrusel', ayuda: 'Una foto grande por vez' },
  { key: 'mosaico', label: 'Mosaico', ayuda: 'Varias fotos juntas en la compu' },
];
export const INSIGNIAS = [
  { key: 'iniciales', label: 'Iniciales' },
  { key: 'dibujo', label: 'Dibujo del rubro' },
];
export const CONDICIONES_IVA = ['Responsable inscripto', 'Monotributo', 'Exento'];

const unoDe = (lista, v) => (lista.some((x) => x.key === v) ? v : lista[0].key);

const texto = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+\n/g, '\n').slice(0, max) : '');

// WhatsApp: solo dígitos. Un número argentino sin 54 se completa.
export function limpiarWhatsapp(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  if (!d.startsWith('54') && d.length === 10) d = `549${d}`;
  return d.length >= 8 && d.length <= 15 ? d : '';
}

export function limpiarInstagram(v) {
  const s = String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
  return /^[a-zA-Z0-9._]{1,30}$/.test(s) ? s : '';
}

export function limpiarWeb(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString().replace(/\/$/, '') : '';
  } catch {
    return '';
  }
}

export function limpiarEmail(v) {
  const s = String(v || '').trim().toLowerCase();
  return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(s) ? s : '';
}

export function limpiarTelefono(v) {
  const s = String(v || '').replace(/[^\d+()\s-]/g, '').trim();
  return s.replace(/\D/g, '').length >= 6 ? s.slice(0, 24) : '';
}

// CUIT: 11 dígitos con dígito verificador (módulo 11). Se guarda sin guiones.
export function cuitValido(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length !== 11) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((a, p, i) => a + p * Number(d[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(d[10]);
}

export const formatearCuit = (d) => (d && d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : d || '');

function limpiarEmpresa(v) {
  const e = v && typeof v === 'object' ? v : {};
  const cuit = String(e.cuit || '').replace(/\D/g, '');
  return {
    razonSocial: texto(e.razonSocial, 120),
    cuit: cuitValido(cuit) ? cuit : '',
    iva: CONDICIONES_IVA.includes(e.iva) ? e.iva : '',
  };
}

function limpiarPreguntas(v) {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => ({ p: texto(x?.p, 140), r: texto(x?.r, 600) }))
    .filter((x) => x.p && x.r)
    .slice(0, MAX_PREGUNTAS);
}

const fechaIso = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : '');

function limpiarAviso(v) {
  const a = v && typeof v === 'object' ? v : {};
  return { texto: texto(a.texto, 160), hasta: fechaIso(a.hasta) };
}

// El aviso se ve hasta el día "hasta" inclusive; sin fecha, hasta que lo borren.
// Página simple (plan Básico): se quedan datos, contacto y las primeras fotos.
// Lo guardado no se borra: al subir de plan vuelve solo.
export function simplificarPagina(p) {
  return {
    ...p,
    tono: 'verde',
    portada: 'carrusel',
    sellos: [],
    preguntas: [],
    aviso: null,
    empresa: { razonSocial: '', cuit: '', iva: '' },
  };
}

export function avisoVigente(aviso, hoyIso) {
  if (!aviso?.texto) return false;
  return !aviso.hasta || aviso.hasta >= hoyIso;
}

const listaIds = (v) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))] : []);

// Deja solo lo que corresponde al rubro, con largos razonables.
export function normalizarPagina(raw, rubro) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const campos = infoRubro(rubro).campos || [];
  const perfilCrudo = p.perfil && typeof p.perfil === 'object' ? p.perfil : {};
  const perfil = {};
  for (const c of campos) {
    const v = texto(perfilCrudo[c.key], c.largo ? 300 : 120);
    if (v) perfil[c.key] = v;
  }
  return {
    direccion: texto(p.direccion, 140),
    whatsapp: limpiarWhatsapp(p.whatsapp),
    instagram: limpiarInstagram(p.instagram),
    web: limpiarWeb(p.web),
    perfil,
    email: limpiarEmail(p.email),
    telefono: limpiarTelefono(p.telefono),
    serviciosOcultos: listaIds(p.serviciosOcultos),
    productosOcultos: listaIds(p.productosOcultos),
    tono: unoDe(TONOS, p.tono),
    portada: unoDe(PORTADAS, p.portada),
    insignia: unoDe(INSIGNIAS, p.insignia),
    sellos: limpiarSellos(p.sellos),
    preguntas: limpiarPreguntas(p.preguntas),
    aviso: limpiarAviso(p.aviso),
    empresa: limpiarEmpresa(p.empresa),
  };
}

// Lo que ve el cliente: arma la página pública desde lo guardado. La usan la
// ruta pública y la vista previa del panel, así las dos muestran lo mismo.
// `pagina` ya normalizada; `completa` según el plan; `fotos` ya recortadas.
export function paginaParaCliente({ pagina: normal, rubro, descripcion = '', zona = '', fotos = [], completa = true, hoyIso }) {
  const pagina = completa ? normal : simplificarPagina(normal);
  const campos = infoRubro(rubro).campos || [];
  return {
    descripcion,
    zona,
    direccion: pagina.direccion,
    whatsapp: pagina.whatsapp,
    instagram: pagina.instagram,
    web: pagina.web,
    // La ficha del rubro, en el orden en que la define rubros.js.
    ficha: campos.filter((c) => pagina.perfil[c.key]).map((c) => ({ key: c.key, label: c.label, valor: pagina.perfil[c.key] })),
    fotos: fotos.map((f) => ({ id: f.id, texto: f.texto, ancho: f.ancho, alto: f.alto })),
    telefono: pagina.telefono,
    email: pagina.email,
    tono: pagina.tono,
    portada: pagina.portada,
    insignia: pagina.insignia,
    sellos: pagina.sellos,
    preguntas: pagina.preguntas,
    // Un aviso vencido no viaja: el cliente nunca ve "Cerramos hasta el 10" el día 12.
    aviso: avisoVigente(pagina.aviso, hoyIso) ? { texto: pagina.aviso.texto } : null,
    empresa: pagina.empresa,
  };
}

// Servicios y productos que el cliente ve: sin los que el dueño ocultó.
export function serviciosParaCliente(servicios, ocultos = []) {
  const fuera = new Set(ocultos);
  return servicios
    .filter((s) => !fuera.has(s.id))
    .map((s) => ({ id: s.id, nombre: s.nombre, descripcion: s.descripcion, precio: s.precio, duracion: s.duracion }));
}

export function productosParaCliente(productos, ocultos = [], modo) {
  const fuera = new Set(ocultos);
  return productos
    .filter((p) => !fuera.has(p.id))
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      precio: modo === 'mayorista' && p.precioMayorista > 0 ? p.precioMayorista : p.precio,
      precioLista: p.precio,
      unidad: p.unidad || 'unidad',
      hay: p.stock > 0,
    }));
}

// Link para abrir un chat con el mensaje ya escrito. Sin API: lo abre el teléfono.
export function linkWhatsapp(numero, mensaje) {
  const n = limpiarWhatsapp(numero);
  if (!n) return '';
  return `https://wa.me/${n}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
}

// Preguntas típicas para arrancar, según cómo atiende el negocio.
export const PREGUNTAS_SUGERIDAS = {
  turnos: [
    { p: '¿Con cuánta anticipación tengo que reservar?', r: '' },
    { p: '¿Qué pasa si llego tarde?', r: '' },
    { p: '¿Cómo cancelo o cambio mi turno?', r: 'Desde el link que te llega al reservar, sin llamar.' },
  ],
  catalogo: [
    { p: '¿Hacen envíos? ¿Cuánto cuestan?', r: '' },
    { p: '¿Cuánto tarda un pedido?', r: '' },
    { p: '¿Cómo pago?', r: '' },
  ],
  mayorista: [
    { p: '¿Cuál es el pedido mínimo?', r: '' },
    { p: '¿Qué zonas cubre el reparto y qué días?', r: '' },
    { p: '¿Trabajan con cuenta corriente?', r: '' },
  ],
  consulta: [
    { p: '¿El presupuesto tiene costo?', r: '' },
    { p: '¿En cuánto tiempo responden?', r: '' },
    { p: '¿Los trabajos tienen garantía?', r: '' },
  ],
};

const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;

// Mensaje de un pedido armado en la página: el negocio lo recibe listo para leer.
export function mensajePedido({ negocio, items, total, mayorista, nombre, entrega, empresa, nota }) {
  const lineas = [`Hola ${negocio}, quiero hacer ${mayorista ? 'un pedido mayorista' : 'este pedido'}:`, ''];
  for (const it of items) {
    lineas.push(`- ${it.cantidad} ${it.unidad && it.unidad !== 'unidad' ? `${it.unidad} ` : 'x '}${it.nombre} (${pesos(it.precio)} c/u)`);
  }
  lineas.push('', `Total aproximado: ${pesos(total)}`);
  if (nombre) lineas.push(`A nombre de: ${nombre}`);
  if (empresa) lineas.push(`Razón social / CUIT: ${empresa}`);
  if (entrega) lineas.push(`Entrega: ${entrega}`);
  if (nota) lineas.push(`Nota: ${nota}`);
  return lineas.join('\n');
}

export function mensajePresupuesto({ negocio, servicios, detalle, nombre, zona, cuando }) {
  const lineas = [`Hola ${negocio}, quiero pedir un presupuesto.`];
  if (servicios?.length) lineas.push(`Para: ${servicios.join(', ')}`);
  if (detalle) lineas.push('', detalle, '');
  if (zona) lineas.push(`Zona: ${zona}`);
  if (cuando) lineas.push(`Para cuándo: ${cuando}`);
  if (nombre) lineas.push(`Soy ${nombre}.`);
  return lineas.join('\n');
}
