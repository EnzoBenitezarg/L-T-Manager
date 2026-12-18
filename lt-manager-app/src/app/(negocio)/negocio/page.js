import prisma from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { getMiembroActivo, getNegocioActivo, getUsuario } from '@/lib/auth';
import { armarMenu } from '@/lib/menu';
import { necesitaReponer } from '@/lib/hoy/propuestas';
import PageHeader from '@/components/ui/PageHeader';
import Portada from '@/components/negocio/Portada';

export const metadata = { title: 'Negocio' };

const DETALLE = {
  compras: 'Lo que les comprás a tus proveedores',
  presupuestos: 'Cotizaciones para mandar por PDF o WhatsApp',
  turnos: 'La agenda del día',
  clases: 'Horarios y cupos',
  panorama: 'Cuánto entró, qué días rinden más y comisiones',
  pagina: 'Lo que ve la gente cuando reserva',
  configuracion: 'Tu local, el equipo, las reglas y tus datos',
};

// Negocio: lo que se arma una vez y se mira cada tanto, en una sola lista.
export default async function NegocioPage() {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) redirect('/login');
  const miembro = await getMiembroActivo(negocio.id);
  const { grupos, ajustes } = armarMenu(negocio, miembro);
  const ve = (k) => grupos.some((g) => g.pantallas.some((p) => p.key === k));

  const [servicios, productos] = await Promise.all([
    ve('servicios') ? prisma.servicio.count({ where: { negocioId: negocio.id } }) : null,
    ve('productos')
      ? prisma.producto.findMany({ where: { negocioId: negocio.id }, select: { stock: true, stockMinimo: true } })
      : null,
  ]);
  const reponer = productos?.filter(necesitaReponer).length || 0;
  const detalle = {
    ...DETALLE,
    servicios: servicios ? `${servicios} en tu lista` : 'Cargá lo que ofrecés y cuánto sale',
    productos: !productos?.length ? 'Cargá lo que vendés en el local' : reponer ? `${reponer} para reponer` : `${productos.length} en tu lista`,
  };

  return (
    <>
      <PageHeader title={grupos.length ? 'Negocio' : 'Tu cuenta'} />
      <Portada
        grupos={grupos.map((g) => ({
          titulo: g.titulo,
          filas: g.pantallas.map((p) => ({ ...p, detalle: detalle[p.key], avisa: p.key === 'productos' && reponer > 0 })),
        }))}
        ajustes={ajustes && { href: ajustes.href }}
        esEmpleado={!!miembro && miembro.rol === 'EMPLEADO'}
      />
    </>
  );
}
