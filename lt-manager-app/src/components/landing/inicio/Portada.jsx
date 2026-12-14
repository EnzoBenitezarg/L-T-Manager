import Image from 'next/image';
import Link from 'next/link';
import { DIAS_TRIAL } from '@/lib/planes';
import { REGISTRO_NEGOCIO, DEMO } from './enlaces';
import panel from '../capturas/panel.webp';
import panelMovil from '../capturas/panel-movil.webp';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// Primera pantalla: qué es, el botón y el panel real (compu y celular).
export default function Portada({ destino }) {
  return (
    <section className={x.portada} aria-labelledby="portada-titulo">
      <div className={`${s.contenedor} ${x.portadaTexto}`}>
        <p className={x.portadaPara}>Para barberías, peluquerías y estéticas</p>
        <h1 className={x.titulo} id="portada-titulo">
          Atendé tranquilo. Los turnos y la caja quedan anotados.
        </h1>
        <p className={x.portadaBajada}>
          Contale a Milo qué pasó en el local y te deja listos los turnos, la caja, el fiado y el
          stock. Vos revisás y aprobás con un toque.
        </p>
        <div className={x.portadaAcciones}>
          <Link href={destino || REGISTRO_NEGOCIO} className={s.boton}>
            {destino ? 'Ir a mi panel' : `Probar ${DIAS_TRIAL} días gratis`}
          </Link>
          {!destino && (
            <Link href={DEMO} className={`${s.boton} ${s.botonBorde}`}>
              Ver la demo
            </Link>
          )}
        </div>
        <p className={x.portadaNota}>Sin tarjeta, sin instalar nada y sin comisión por turno.</p>
      </div>

      <div className={x.escena}>
        <div className={`${s.contenedor} ${x.escenaInt}`}>
          <figure className={x.pantalla}>
            <Image
              src={panel}
              alt="Pantalla Hoy de B&T Manager: lo que entró en el mes, los próximos turnos y los avisos para mandar."
              sizes="(max-width: 1180px) 100vw, 1100px"
              preload
            />
          </figure>
          <figure className={`${x.celular} ${x.celularPortada}`}>
            <Image src={panelMovil} alt="La misma pantalla en el celular." sizes="240px" />
          </figure>
        </div>
        <p className={`${s.contenedor} ${x.leyenda}`}>Capturas de la cuenta de prueba, con datos de ejemplo.</p>
      </div>
    </section>
  );
}
