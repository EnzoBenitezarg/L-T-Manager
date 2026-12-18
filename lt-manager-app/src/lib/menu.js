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
    { id: 'negocio', label: 'Negocio', pantallas: ['servicios', 'productos', 'compras', 'presupuestos', 'panorama', 'pagina', 'configuracion'] },
  ],
  // Comercios: en lugar de la agenda, el stock.
  venta: [
    HOY,
    { id: 'stock', label: 'Stock', pantallas: ['productos', 'compras'] },
    { ...CAJA, pantallas: ['ventas', 'cobros', 'gastos'] },
    CLIENTES,
    { id: 'negocio', label: 'Negocio', pantallas: ['servicios', 'presupuestos', 'panorama', 'pagina', 'turnos', 'clases', 'configuracion'] },
  ],
};

// La portada de Negocio: sus pantallas agrupadas por lo que resuelven.
const GRUPOS_NEGOCIO = [
  { titulo: 'Lo que vendés', pantallas: ['servicios', 'productos', 'compras', 'presupuestos'] },
  { titulo: 'Tu agenda', pantallas: ['turnos', 'clases'] },
  { titulo: 'Cómo te va', pantallas: ['panorama'] },
  { titulo: 'Cómo te ven', pantallas: ['pagina'] },
  { titulo: 'Cómo funciona', pantallas: ['configuracion'] },
];

// En las pestañas el fiado tiene que verse: es lo que más se busca.
const ETIQUETA_PESTANIA = { cobros: 'Cobros y fiado' };

// Caja junta tres pantallas en una sola fila: cada pestaña es algo que se hace.
function vistasDeCaja(hay, retail) {
  const cobros = hay('cobros');
  const ventas = hay('ventas');
  const cobrar = cobros && hay('turnos') && { key: 'cobrar', label: 'Cobrar', href: '/cobros' };
  const vender = ventas && { key: 'vender', label: 'Vender', href: '/ventas' };
  return [
    ...(retail ? [vender, cobrar] : [cobrar, vender]),
    cobros && { key: 'fiado', label: 'Fiado', href: '/cobros?ver=fiado' },
    hay('gastos') && { key: 'gastos', label: 'Gastos', href: '/gastos' },
    (ventas || cobros) && { key: 'movimientos', label: 'Movimientos', href: ventas ? '/ventas?ver=movimientos' : '/cobros?ver=cobrados' },
  ].filter(Boolean);
}

export const enPantalla = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

export function armarMenu(negocio, miembro) {
  const items = itemsDelNegocioFiltrados(itemsDelNegocio(negocio), miembro);
  const porKey = new Map(items.map((i) => [i.key, i]));

  const retail = esRubroRetail(negocio?.rubro);
  const hay = (k) => porKey.has(k);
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
      // Negocio abre su portada; el resto, la pantalla de todos los días.
      href: s.id === 'negocio' ? '/negocio' : principal.href,
      icon: principal.icon,
      pestanias: pestanias.map(({ key, href, icon, label: l }) => ({ key, href, icon, label: ETIQUETA_PESTANIA[key] || l })),
      vistas: s.id === 'caja' ? vistasDeCaja(hay, retail) : null,
    };
  }).filter(Boolean);

  const turno = hay('turnos') && { id: 'turno', label: 'Dar un turno', icono: 'calendar', abre: 'turno' };
  const vender = hay('ventas') && { id: 'vender', label: 'Vender un producto', icono: 'package', href: '/ventas' };
  const cobrar = hay('cobros') && (hay('turnos')
    ? { id: 'cobrar', label: 'Cobrar un turno', icono: 'cash', abre: 'cobro' }
    : { id: 'cobrar', label: 'Cobrar un fiado', icono: 'cash', href: '/cobros?ver=fiado' });
  const gasto = hay('gastos') && { id: 'gasto', label: 'Anotar un gasto', icono: 'receipt', href: '/gastos?nuevo=1' };
  const cliente = hay('clientes') && { id: 'cliente', label: 'Sumar un cliente', icono: 'user', href: '/clientes?nuevo=1' };

  const negocioSec = secciones.find((s) => s.id === 'negocio');

  return {
    secciones,
    ajustes: porKey.get('configuracion') || null,
    // Lo que abre "+ Nuevo", primero lo que más se usa en ese rubro.
    acciones: (retail ? [vender, cobrar, gasto, cliente, turno] : [cobrar, turno, vender, gasto, cliente]).filter(Boolean),
    grupos: GRUPOS_NEGOCIO.map((g) => ({
      titulo: g.titulo,
      pantallas: g.pantallas.map((k) => negocioSec?.pestanias.find((p) => p.key === k)).filter(Boolean),
    })).filter((g) => g.pantallas.length),
    // Todas las pantallas, aunque no estén a la vista: Milo las necesita para llevarte.
    // La suya va como "Asistente": si no, decir "hola Milo" te cambiaría de pantalla.
    destinos: items.map((i) => ({ id: `nav${i.href}`, texto: i.key === 'ia' ? 'Asistente' : i.label })),
  };
}

export function seccionActiva(secciones, pathname) {
  if (pathname === '/negocio') return secciones.find((s) => s.id === 'negocio') || null;
  return secciones.find((s) => s.pestanias.some((p) => enPantalla(pathname, p.href))) || null;
}

