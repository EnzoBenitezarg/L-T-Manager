import Link from 'next/link';
import { DIAS_TRIAL } from '@/lib/planes';
import { REGISTRO_NEGOCIO, DEMO } from './enlaces';
import EscenaPortada from './escena/EscenaPortada';
import s from '@/app/inicio.module.css';
import x from './landing.module.css';

// Primera pantalla: qué es, el botón y Milo en 3D (o su imagen en celulares chicos).
// El texto se pinta en el servidor: la escena llega después y no lo frena.
export default function Portada({ destino }) {
  return (
    <section className={x.portada} aria-labelledby="portada-titulo">
      <div className={`${s.contenedor} ${x.portadaInt}`}>
        <div className={x.portadaTexto}>
          <p className={`${x.portadaPara} ${x.entra}`} style={{ '--i': 0 }}>
            Para barberías, estéticas, gimnasios y comercios
          </p>
          <h1 className={`${x.titulo} ${x.entra}`} id="portada-titulo" style={{ '--i': 1 }}>
            Atendé tranquilo. Los turnos y la caja quedan <span className={x.subrayado}>anotados</span>.
          </h1>
          <p className={`${x.portadaBajada} ${x.entra}`} style={{ '--i': 2 }}>
            Contale a Milo qué pasó en el local y te deja listos los turnos, la caja, el fiado y el
            stock. Vos revisás y aprobás con un toque.
          </p>
          <div className={`${x.portadaAcciones} ${x.entra}`} style={{ '--i': 3 }}>
            <Link href={destino || REGISTRO_NEGOCIO} className={`${s.boton} ${s.botonMilo}`}>
              {destino ? 'Ir a mi panel' : `Probar ${DIAS_TRIAL} días gratis`}
            </Link>
            {!destino && (
              <Link href={DEMO} className={`${s.boton} ${s.botonOscuro}`}>
                Ver la demo
              </Link>
            )}
          </div>
          <p className={`${x.portadaNota} ${x.entra}`} style={{ '--i': 4 }}>
            Sin tarjeta, sin instalar nada y sin comisión por turno.
          </p>
        </div>

        <div className={`${x.portadaEscena} ${x.entra}`} style={{ '--i': 2 }}>
          <EscenaPortada />
        </div>
      </div>
    </section>
  );
}
