import Link from 'next/link';
import { PLANES, DIAS_TRIAL } from '@/lib/planes';
import { REGISTRO_NEGOCIO } from './enlaces';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

const miles = (n) => n.toLocaleString('es-AR', { useGrouping: 'always' });

// Lo que cambia entre planes sale de planes.js: si cambia la grilla, cambia esto.
function filas(p) {
  return [
    p.negocios === 1 ? '1 local' : `Hasta ${p.negocios} locales`,
    p.usuarios ? `${p.usuarios} usuarios` : 'Usuarios sin límite',
    `${miles(p.consultasIA)} pedidos a Milo por mes`,
    p.paginaCompleta ? 'Página de reservas completa' : 'Página de reservas simple',
  ];
}

const PARA = {
  STARTER: 'Para quien atiende solo o con una persona.',
  PYME: 'Para un local con equipo.',
  EMPRESA: 'Para quien maneja más de un local.',
};

export default function Precios() {
  return (
    <section className={s.seccion} id="precios" aria-labelledby="precios-titulo">
      <div className={s.contenedor}>
        <h2 className={`${s.titulo2} ${s.revelar}`} id="precios-titulo">
          Un precio por mes, sin comisiones
        </h2>
        <p className={`${s.bajada} ${s.revelar}`}>
          Los tres planes traen turnos, clientes, caja, fiado, stock y reservas online. Cambia cuántos
          locales, cuánta gente y cuánto le pedís a Milo.
        </p>

        <ul className={x.planes}>
          {PLANES.map((plan, i) => (
            <li key={plan.key} className={`${x.plan} ${s.revelar}`} style={{ '--i': i }} data-destacado={plan.key === 'PYME' || undefined}>
              <h3 className={x.planNombre}>{plan.nombre}</h3>
              <p className={x.planPara}>{PARA[plan.key] || plan.tagline}</p>
              <p className={x.planPrecio}>
                {plan.precio}
                <span>por mes</span>
              </p>
              <ul className={x.planFilas}>
                {filas(plan).map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <Link
                href={REGISTRO_NEGOCIO}
                className={`${s.boton} ${s.botonBorde} ${x.planBoton}`}
                aria-label={`Probar gratis con el plan ${plan.nombre}`}
              >
                Probar gratis
              </Link>
            </li>
          ))}
        </ul>

        <p className={x.preciosNota}>
          {DIAS_TRIAL} días gratis y sin tarjeta. Precios en pesos argentinos. La plata de tus clientes
          no pasa por nosotros.
        </p>
      </div>
    </section>
  );
}
