import Image from 'next/image';
import milo from '../capturas/milo.webp';
import CaraMilo from '@/components/ui/CaraMilo';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// Lo que le escribís a Milo y la tarjeta que te devuelve. Mientras bajás, el
// mensaje se escribe, Milo lo toma y aparece la tarjeta para aprobar.
export default function Pedido() {
  return (
    <section className={`${s.seccion} ${x.pedido}`} id="como" aria-labelledby="pedido-titulo">
      <div className={`${s.contenedor} ${x.pedidoInt}`}>
        <div className={x.pedidoTexto}>
          <h2 className={`${s.titulo2} ${s.revelar}`} id="pedido-titulo">
            Le contás a Milo como a un empleado
          </h2>
          <p className={`${s.bajada} ${s.revelar}`}>
            Escribís lo que pasó, con tus palabras. Milo arma el cobro con el fiado ya calculado y te lo
            muestra. Nada se guarda hasta que tocás Aprobar.
          </p>
          <ol className={x.pedidoPasos}>
            <li className={s.revelar}>
              <strong>Vos escribís</strong>
              <span>Desde el celular o la compu, en el chat de Milo.</span>
            </li>
            <li className={s.revelar}>
              <strong>Milo propone</strong>
              <span>Busca al cliente, el servicio y el precio, y arma la tarjeta.</span>
            </li>
            <li className={s.revelar}>
              <strong>Vos aprobás</strong>
              <span>Recién ahí queda en la caja y en la libreta de fiado.</span>
            </li>
          </ol>
        </div>

        <div className={x.charla} aria-hidden="true">
          <div className={x.charlaMarco}>
            <p className={x.mensaje}>
              <span className={x.mensajeTexto}>Brian Sosa se cortó, pagó la mitad y el resto lo debe</span>
            </p>
            <div className={x.respuesta}>
              <CaraMilo size={36} className={x.respuestaCara} />
              <p>Te lo dejé armado. Revisalo y aprobalo.</p>
            </div>
            <Image
              className={x.charlaTarjeta}
              src={milo}
              alt=""
              sizes="(max-width: 860px) 92vw, 460px"
            />
          </div>
        </div>
        <p className={x.oculto}>
          Ejemplo: escribís «Brian Sosa se cortó, pagó la mitad y el resto lo debe» y Milo prepara una
          tarjeta que cobra 2.250 pesos en efectivo y deja 2.250 de fiado, para que la apruebes.
        </p>
      </div>
    </section>
  );
}
