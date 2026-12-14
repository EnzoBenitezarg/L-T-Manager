import Icono from '@/components/ui/Icono';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import TurnoCard from '../../turno-card';
import styles from '../cuenta.module.css';

export const dynamic = 'force-dynamic';

export default async function ReservasPage() {
  const usuario = await getUsuario();
  if (!usuario) redirect('/login');
  if (usuario.tipo !== 'CLIENTE') redirect('/dashboard');

  const turnos = await prisma.turno.findMany({
    where: { cliente: { usuarioId: usuario.id } },
    include: {
      negocio: { select: { id: true, nombre: true, rubro: true } },
      servicio: { select: { id: true, nombre: true, precio: true } },
    },
    orderBy: { fecha: 'desc' },
  });

  return (
    <div>
      <Link href="/cuenta" className={styles.back}>Volver</Link>
      <div className={styles.welcome}>
        <h1>Historial de reservas</h1>
        <p>{turnos.length} reserva{turnos.length !== 1 ? 's' : ''} en total · podés cancelar las que están {`"Pendiente"`}.</p>
      </div>

      {turnos.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}><Icono nombre="calendar" size={36} /></span>
          <h2>Todavía no tenés reservas</h2>
          <p>Cuando reserves en un negocio, acá vas a tener todo tu historial.</p>
          <Link href="/reservar" className={styles.cta}>Explorar negocios</Link>
        </div>
      ) : (
        turnos.map((t) => <TurnoCard key={t.id} turno={t} verReagendar />)
      )}
    </div>
  );
}