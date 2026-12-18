import { MINUTOS_PARA_DESHACER } from '@/lib/anulaciones';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// Lo que Milo no hace solo. Cada punto sale de cómo funciona la app hoy.
const PUNTOS = [
  {
    titulo: 'Nada se guarda sin tu aprobación',
    texto: 'Milo arma la tarjeta y espera. Borrar o anular pide confirmación siempre, y cada acción queda registrada.',
  },
  {
    titulo: 'Las cuentas las hace la app',
    texto: 'El fiado, los descuentos y las propinas salen de reglas fijas, no de la inteligencia artificial.',
  },
  {
    titulo: 'No escribe por vos',
    texto: 'Prepara el mensaje de WhatsApp con el link y lo mandás vos, desde tu número.',
  },
  {
    titulo: 'Si te equivocás, se deshace',
    texto: `Un cobro o una venta mal cargada se anula en los ${MINUTOS_PARA_DESHACER} minutos siguientes, sin dejar nada suelto.`,
  },
];

export default function Confianza() {
  return (
    <section className={`${s.seccion} ${x.confianza}`} aria-labelledby="confianza-titulo">
      <div className={`${s.contenedor} ${x.confianzaInt}`}>
        <h2 className={`${s.titulo2} ${s.revelar}`} id="confianza-titulo">
          Milo propone. Vos decidís.
        </h2>
        <ul className={x.puntos}>
          {PUNTOS.map((p, i) => (
            <li key={p.titulo} className={`${x.punto} ${s.revelar}`} style={{ '--i': i }}>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
