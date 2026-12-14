import Image from 'next/image';
import reserva from '../capturas/reserva-movil.webp';
import milo from '../capturas/milo.webp';
import caja from '../capturas/caja.webp';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// Un día en el local, en tres momentos. Cada uno con su pantalla real.
export default function UnDia() {
  return (
    <section className={s.seccion} id="como" aria-labelledby="como-titulo">
      <div className={s.contenedor}>
        <h2 className={s.titulo2} id="como-titulo">
          Así queda un día en el local
        </h2>
        <p className={s.bajada}>
          Sin planillas ni cuaderno. Lo que pasa en el mostrador queda anotado, y si preferís los
          botones, cada cosa tiene su pantalla.
        </p>

        <div className={x.momentos}>
          <article className={x.momento}>
            <div className={x.momentoTexto}>
              <h3 className={x.momentoTitulo}>Te reservan solos, a cualquier hora</h3>
              <p>
                Tu página de reservas va en la bio de Instagram o en el estado de WhatsApp. El cliente
                elige servicio, día y horario, y el turno aparece en tu agenda.
              </p>
              <ul className={x.datos}>
                <li>Dos clientes nunca quedan en el mismo horario.</li>
                <li>Ves quién confirmó y quién falta avisar.</li>
              </ul>
            </div>
            <figure className={x.momentoImagen}>
              <div className={x.celular}>
                <Image
                  src={reserva}
                  alt="Página de reservas de una barbería en el celular, con la lista de servicios y precios."
                  sizes="280px"
                />
              </div>
            </figure>
          </article>

          <article className={`${x.momento} ${x.momentoInvertido}`}>
            <div className={x.momentoTexto}>
              <h3 className={x.momentoTitulo}>Le contás a Milo y queda anotado</h3>
              <p>Escribís como le hablarías a un empleado:</p>
              <blockquote className={x.dicho}>
                «Brian Sosa se cortó, pagó la mitad y el resto lo debe»
              </blockquote>
              <p>
                Milo arma el cobro con el fiado ya calculado. Nada se guarda hasta que tocás Aprobar.
                Las cuentas las hace la app, no la inteligencia artificial.
              </p>
            </div>
            <figure className={x.momentoImagen}>
              <Image
                className={x.tarjeta}
                src={milo}
                alt="Tarjeta de Milo para aprobar: cobra 2.250 pesos en efectivo y quedan 2.250 de fiado."
                sizes="(max-width: 860px) 100vw, 480px"
              />
            </figure>
          </article>

          <article className={x.momento}>
            <div className={x.momentoTexto}>
              <h3 className={x.momentoTitulo}>Al cerrar, sabés cuánto entró y quién te debe</h3>
              <p>
                Efectivo, transferencia y tarjeta separados. Lo que falta cobrar y la libreta de fiado
                en la misma pantalla.
              </p>
              <ul className={x.datos}>
                <li>Cobrás un turno con un toque, entero o una parte.</li>
                <li>Cerrás la caja con lo que contaste y queda guardado el cierre del día.</li>
              </ul>
            </div>
            <figure className={`${x.momentoImagen} ${x.momentoAncho}`}>
              <Image
                className={x.pantallaChica}
                src={caja}
                alt="Pantalla de Cobros: cobrado hoy, por cobrar y lo que te deben, con la lista de turnos sin cobrar."
                sizes="(max-width: 860px) 100vw, 640px"
              />
            </figure>
          </article>
        </div>
      </div>
    </section>
  );
}
