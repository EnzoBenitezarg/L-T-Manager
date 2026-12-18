import Link from 'next/link';
import { DIAS_TRIAL } from '@/lib/planes';
import Marca from '@/components/ui/Marca';
import { REGISTRO_NEGOCIO, DEMO } from './enlaces';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

export default function Cierre({ destino }) {
  return (
    <section className={x.cierre} aria-labelledby="cierre-titulo">
      <div className={`${s.contenedor} ${x.cierreInt}`}>
        <Marca size={56} className={x.cierreMarca} />
        <h2 className={`${x.cierreTitulo} ${s.revelar}`} id="cierre-titulo">
          Probalo {DIAS_TRIAL} días con tu negocio
        </h2>
        <p className={x.cierreTexto}>Sin tarjeta. Si no te sirve, no pagás nada.</p>
        <div className={x.cierreAcciones}>
          <Link href={destino || REGISTRO_NEGOCIO} className={`${s.boton} ${s.botonClaro}`}>
            {destino ? 'Ir a mi panel' : 'Crear mi cuenta'}
          </Link>
          {!destino && (
            <Link href={DEMO} className={`${s.enlace} ${x.cierreEnlace}`}>
              Ver la demo primero
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
