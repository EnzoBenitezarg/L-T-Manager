// Menú del panel: pocas secciones, con nombres de mostrador.
// Una sección puede reunir varias pantallas; las demás se ven como pestañas arriba.
import { itemsDelNegocio, esRubroRetail } from './navegacion.js';
import { itemsDelNegocioFiltrados } from './permisos.js';

// Cinco secciones, una pregunta cada una (ver docs/PROPOSITO.md). Lo que no es de
// todos los días queda como pestaña dentro de su sección.
const HOY = { id: 'hoy', label: 'Hoy', pantallas: ['dashboard', 'ia'] };
const CAJA = { id: 'caja', label: 'Caja', pantallas: ['cobros', 'ventas', 'gastos'] };
const CLIENTES = { id: 'clientes', label: 'Clientes', pantallas: ['clientes', 'mensajes'] };

const SECCIONES = {
  // Negocios con turnos: ¿quién viene?
  turnos: [
    HOY,
    { id: 'agenda', label: 'Agenda', pantallas: ['mizona', 'turnos', 'clases'] },
    CAJA,
    CLIENTES,
    { id: 'negocio', label: 'Negocio', pantallas: ['servicios', 'productos', 'compras', 'presupuestos', 'panorama', 'pagina'] },
  ],
  // Comercios: en lugar de la agenda, el stock.
  venta: [
    HOY,
    { id: 'stock', label: 'Stock', pantallas: ['productos', 'compras'] },
    { ...CAJA, pantallas: ['ventas', 'cobros', 'gastos'] },
    CLIENTES,
    { id: 'negocio', label: 'Negocio', pantallas: ['servicios', 'presupuestos', 'panorama', 'pagina', 'turnos', 'clases'] },
  ],
};

// En las pestañas el fiado tiene que verse: es lo que más se busca.
const ETIQUETA_PESTANIA = { cobros: 'Cobros y fiado' };

export const enPantalla = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

export function armarMenu(negocio, miembro) {
  const items = itemsDelNegocioFiltrados(itemsDelNegocio(negocio), miembro);
  const porKey = new Map(items.map((i) => [i.key, i]));

  const retail = esRubroRetail(negocio?.rubro);
  const secciones = SECCIONES[retail ? 'venta' : 'turnos'].map((s) => {
    const pestanias = s.pantallas.map((k) => porKey.get(k)).filter(Boolean);
    if (!pestanias.length) return null;
    const principal = pestanias[0];
    // Los nombres de las secciones no cambian, así siempre se encuentran en el mismo
    // lugar. Única excepción: Clientes se llama como su pantalla ("Socios" en un gimnasio).
    const label = s.id === 'clientes' ? principal.label : s.label;
    return {
      id: s.id,
      label,
      corto: label,
      href: principal.href,
      icon: principal.icon,
      pestanias: pestanias.map(({ key, href, icon, label: l }) => ({ key, href, icon, label: ETIQUETA_PESTANIA[key] || l })),
    };
  }).filter(Boolean);

  const cobrar = porKey.has('cobros') && { label: 'Cobrar', detalle: 'Un turno, sin cambiar de pantalla', href: '/cobros', abre: 'cobro' };
  const vender = porKey.has('ventas') && { label: 'Vender', detalle: 'Un producto del local', href: '/ventas' };
  const acciones = (retail ? [vender, cobrar] : [cobrar, vender]).filter(Boolean);

  return {
    secciones,
    ajustes: porKey.get('configuracion') || null,
    // En un comercio casi todo es vender: el botón va directo. En el resto, se elige.
    accion: !acciones.length
      ? null
      : retail || acciones.length === 1
        ? { label: acciones[0].label, opciones: [acciones[0]] }
        : { label: 'Cobrar o vender', opciones: acciones },
    // Todas las pantallas, aunque no estén a la vista: Milo las necesita para llevarte.
    // La suya va como "Asistente": si no, decir "hola Milo" te cambiaría de pantalla.
    destinos: items.map((i) => ({ id: `nav${i.href}`, texto: i.key === 'ia' ? 'Asistente' : i.label })),
  };
}

export function seccionActiva(secciones, pathname) {
  return secciones.find((s) => s.pestanias.some((p) => enPantalla(pathname, p.href))) || null;
}

