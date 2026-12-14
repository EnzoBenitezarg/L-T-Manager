// Cuentas y textos de la página pública. Puro: sin React ni navegador, con tests.
import { tramosDelDia, aHora } from '../../../lib/disponibilidad.js'; // relativo: lo importan los tests de node

export const GUARDADO = 'bt-reserva-datos';

export const SEMANA = [
  { dia: 1, nombre: 'Lunes' },
  { dia: 2, nombre: 'Martes' },
  { dia: 3, nombre: 'Miércoles' },
  { dia: 4, nombre: 'Jueves' },
  { dia: 5, nombre: 'Viernes' },
  { dia: 6, nombre: 'Sábado' },
  { dia: 0, nombre: 'Domingo' },
];

export const METODOS = [
  ['TRANSFERENCIA', 'Transferencia'],
  ['MERCADO_PAGO', 'Mercado Pago'],
  ['EFECTIVO', 'Efectivo en el local'],
];

export const pesos = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(Number(n) || 0);

export const aFecha = (f) => new Date(`${f}T12:00:00`);

export const hoyIso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function nombreDia(fecha, hoy = new Date()) {
  const base = new Date(hoy);
  base.setHours(12, 0, 0, 0);
  const diff = Math.round((aFecha(fecha) - base) / 86400000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  const s = aFecha(fecha).toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '');
  return s[0].toUpperCase() + s.slice(1);
}

export const fechaLarga = (f) => aFecha(f).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

export function cuandoCorto(fecha, hora, hoy = new Date()) {
  const n = nombreDia(fecha, hoy);
  const dia = aFecha(fecha).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${n === 'Hoy' || n === 'Mañana' ? n : `${n} ${dia}`} a las ${hora}`;
}

// Mañana, tarde y noche: más fácil de recorrer que 20 botones seguidos.
export function agrupar(slots) {
  const grupos = [
    { nombre: 'Mañana', horas: [] },
    { nombre: 'Tarde', horas: [] },
    { nombre: 'Noche', horas: [] },
  ];
  for (const h of slots) {
    const hh = Number(h.slice(0, 2));
    grupos[hh < 13 ? 0 : hh < 19 ? 1 : 2].horas.push(h);
  }
  return grupos.filter((g) => g.horas.length);
}

// ¿Está abierto ahora? Devuelve el texto corto que se ve debajo del nombre.
export function estadoAhora(horarios, reglas, ahora = new Date()) {
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const tramos = tramosDelDia(horarios, reglas, ahora.getDay());
  const actual = tramos.find(([a, b]) => min >= a && min < b);
  if (actual) return { abierto: true, texto: `Abierto ahora, hasta las ${aHora(actual[1])}` };
  const luego = tramos.find(([a]) => a > min);
  if (luego) return { abierto: false, texto: `Cerrado ahora, abre a las ${aHora(luego[0])}` };
  return { abierto: false, texto: 'Cerrado por hoy' };
}

// Letra legible sobre el color de marca que eligió el dueño.
export function tintaSobre(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#10201a' : '#ffffff';
}

// "Barbería Demo" -> "BD"; "Kiosco" -> "KI". Para la insignia cuando no hay logo.
export function iniciales(nombre) {
  const palabras = String(nombre || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((p) => p && !/^(de|del|la|las|el|los|y|e)$/i.test(p));
  if (!palabras.length) return '?';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return (palabras[0][0] + palabras[1][0]).toUpperCase();
}

// Fechas para el calendario: 20261211T103000 (hora local, sin zona).
const sello = (d) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

export function enlacesCalendario(r) {
  const ini = new Date(`${r.fecha}T${r.hora}:00`);
  const fin = new Date(ini.getTime() + (r.duracion || 30) * 60000);
  const titulo = `${r.servicio} en ${r.negocio}`;
  const detalle = r.confirmarUrl ? `Para confirmar o cancelar: ${r.confirmarUrl}` : '';
  const lugar = r.direccion ? `&location=${encodeURIComponent(r.direccion)}` : '';
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(titulo)}&dates=${sello(ini)}/${sello(fin)}&details=${encodeURIComponent(detalle)}${lugar}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BT Manager//Reservas//ES',
    'BEGIN:VEVENT',
    `UID:${r.token || sello(ini)}@btmanager`,
    `DTSTAMP:${sello(new Date())}`,
    `DTSTART:${sello(ini)}`,
    `DTEND:${sello(fin)}`,
    `SUMMARY:${titulo.replace(/[,;]/g, ' ')}`,
    `DESCRIPTION:${detalle.replace(/[,;]/g, ' ')}`,
    ...(r.direccion ? [`LOCATION:${r.direccion.replace(/[,;]/g, ' ')}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tenés un turno',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  return { google, ics };
}

// Horarios en formato schema.org ("Mo 09:00-20:00") para los buscadores.
const DIAS_SCHEMA = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export function horariosSchema(horarios, reglas) {
  const salida = [];
  for (let dia = 0; dia < 7; dia++) {
    for (const [a, b] of tramosDelDia(horarios, reglas, dia)) salida.push(`${DIAS_SCHEMA[dia]} ${aHora(a)}-${aHora(b)}`);
  }
  return salida;
}
