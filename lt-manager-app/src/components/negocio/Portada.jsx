'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import { OpcionesCuenta } from '@/components/layout/Sidebar';
import styles from './Portada.module.css';

export default function Portada({ grupos, ajustes, esEmpleado }) {
  const router = useRouter();
  async function salir() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }
  return (
    <div className={styles.portada}>
      {grupos.map((g) => (
        <section key={g.titulo}>
          <h2 className={styles.titulo}>{g.titulo}</h2>
          <ul className={styles.lista}>
            {g.filas.map((f) => (
              <li key={f.key}>
                <Link href={f.href} className={styles.fila}>
                  <span className={styles.texto}>
                    <strong>{f.label}</strong>
                    <span className={f.avisa ? styles.avisa : undefined}>{f.detalle}</span>
                  </span>
                  <Icono nombre="chevronRight" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {/* En la computadora la cuenta está abajo en la barra; en el celular, acá. */}
      <section className={styles.cuenta}>
        <h2 className={styles.titulo}>Tu cuenta</h2>
        <OpcionesCuenta ajustes={grupos.length ? null : ajustes} esEmpleado={esEmpleado} onSalir={salir} />
      </section>
    </div>
  );
}
