import { redirect } from 'next/navigation';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { getUsuario } from '@/lib/auth';
import TurnoCard from '../turno-card';
import styles from './cuenta.module.css';

export const dynamic = 'force-dynamic';

export default async function CuentaPage() {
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

  // Fecha fija para clasificar "próximas" (evita llamar Date.now en render)
  const FIN_DE_HOY = new Date().setHours(23, 59, 59, 999);
  const proximos = turnos.filter((t) => {
    if (t.estado !== 'PENDIENTE') return false;
    return new Date(t.fecha).getTime() >= FIN_DE_HOY;
  });
  const historial = turnos.filter((t) => !proximos.includes(t)).slice(0, 5);

  return (
    <div>
      <div className={styles.welcome}>
        <h1>Hola, {usuario.nombre.split(' ')[0]} 👋</h1>
        <p>Acá vas a ver tus próximas citas y podés cancelar si algo cambió.</p>
      </div>

      {turnos.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}>📅</span>
          <h2>Todavía no tenés reservas</h2>
          <p>
            Explorá los negocios que ya están conectados y reservá tu turno online en menos de un minuto.
          </p>
          <Link href="/reservar" className={styles.cta}>Explorar negocios</Link>
        </div>
      )}

      {turnos.length > 0 && (
        <>
          <div className={styles.sectionTitle}>
            <h2>Próximas citas</h2>
            <Link href="/cuenta/reservas" className={styles.verTodas}>Ver todas →</Link>
          </div>

          {proximos.length === 0 ? (
            <p className={styles.emptyStatic}>No tenés citas pendientes por ahora.</p>
          ) : (
            proximos.map((t) => <TurnoCard key={t.id} turno={t} />)
          )}

          {historial.length > 0 && (
            <>
              <div className={styles.sectionTitle}>
                <h2>Últimas reservas</h2>
              </div>
              {historial.map((t) => <TurnoCard key={t.id} turno={t} verReagendar />)}
            </>
          )}
        </>
      )}
    </div>
  );
}