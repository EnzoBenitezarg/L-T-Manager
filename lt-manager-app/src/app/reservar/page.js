import Link from 'next/link';
import prisma from '@/lib/prisma';
import { parseConfig, zonaDe } from '@/lib/negocioConfig';
import NegociosHub from './NegociosHub';
import styles from './reservar.module.css';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Reservar turno online | B&T Manager',
  description: 'Elegí un negocio y reservá tu turno online en menos de un minuto.',
};

export default async function ReservarHubPage({ searchParams: searchParamsPromise }) {
  const searchParams = searchParamsPromise ? await searchParamsPromise : {};
  const rubroInicial = searchParams.rubro || '';

  const negocios = await prisma.negocio.findMany({
    where: { publico: true },
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, rubro: true, logo: true, config: true },
  });

  const hubNegocios = negocios.map((n) => {
    const config = parseConfig(n.config);
    return {
      id: n.id,
      nombre: n.nombre,
      rubro: n.rubro,
      logo: n.logo,
      zona: zonaDe(config),
      sobreTexto: config.branding.sobreTexto,
    };
  });

  return (
    <div className={styles.hub}>
      <header className={styles.hubHeader}>
        <Link href="/" className={styles.backHome}>← B&T Manager</Link>
        <h1>Reservá tu turno online</h1>
        <p>
          Elegí el negocio y reservá en menos de un minuto. Sin cuenta: solo te pedimos tu nombre y
          teléfono.
        </p>
      </header>

      {hubNegocios.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}>📭</span>
          <h2>Todavía no hay negocios disponibles</h2>
          <p>
            Estamos sumando negocios a las reservas online. ¡Volvé en unos días!
          </p>
        </div>
      ) : (
        <NegociosHub negocios={hubNegocios} rubroInicial={rubroInicial} />
      )}
    </div>
  );
}