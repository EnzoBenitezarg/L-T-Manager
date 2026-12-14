import Link from 'next/link';
import Marca from '@/components/ui/Marca';
import Menu from './Menu';
import { SECCIONES, REGISTRO_NEGOCIO } from './enlaces';
import s from '@/app/inicio.module.css';

// Con sesión abierta, la acción principal lleva al panel.
export default function Encabezado({ destino }) {
  return (
    <header className={s.barra}>
      <div className={`${s.contenedor} ${s.barraInt}`}>
        <Link href="/" className={s.marca} aria-label="B&T Manager, inicio">
          <Marca size={34} className={s.marcaCara} />
          B&amp;T Manager
        </Link>

        <nav className={s.nav} aria-label="Principal">
          {SECCIONES.map((l) => (
            <a key={l.href} className={s.navLink} href={l.href}>
              {l.texto}
            </a>
          ))}
        </nav>

        <div className={s.acciones}>
          {!destino && (
            <Link href="/login" className={s.ingresar}>
              Ingresar
            </Link>
          )}
          <Link href={destino || REGISTRO_NEGOCIO} className={s.boton}>
            {destino ? 'Ir a mi panel' : 'Probar gratis'}
          </Link>
        </div>

        <Menu destino={destino} />
      </div>
    </header>
  );
}
