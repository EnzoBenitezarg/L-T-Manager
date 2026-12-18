import Image from 'next/image';
import panel from '../capturas/panel.webp';
import panelMovil from '../capturas/panel-movil.webp';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// El panel real. Entra inclinado y se endereza mientras bajás (animación ligada
// al scroll, solo transform: no frena el celular). Sin soporte, queda derecho.
export default function Pantalla() {
  return (
    <section className={x.pantallaSeccion} aria-label="El panel de B&T Manager">
      <div className={`${s.contenedor} ${x.pantallaMarco}`}>
        <figure className={x.pantalla}>
          <Image
            src={panel}
            alt="Pantalla Hoy de B&T Manager: lo que entró en el mes, los próximos turnos y los avisos para mandar."
            sizes="(max-width: 1180px) 100vw, 1100px"
          />
        </figure>
        <figure className={`${x.celular} ${x.celularPantalla}`}>
          <Image src={panelMovil} alt="La misma pantalla en el celular." sizes="240px" />
        </figure>
      </div>
      <p className={`${s.contenedor} ${x.leyenda}`}>Capturas de la cuenta de prueba, con datos de ejemplo.</p>
    </section>
  );
}
