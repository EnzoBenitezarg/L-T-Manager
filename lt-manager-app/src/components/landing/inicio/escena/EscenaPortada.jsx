'use client';

// Decide qué escena mostrar y la carga tarde, cuando la página ya está quieta.
// - completa: la escena 3D en vivo (Escena3D.jsx, se baja aparte).
// - liviana:  la imagen de la misma escena con un movimiento suave en CSS.
// El cuadro tiene medidas fijas: nada salta cuando la escena aparece.
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { decidirEscena, medirAparato } from '@/lib/landing/capacidad';
import { FORMAS_PORTADA } from '@/lib/landing/voxelesMilo';
import barberia from './posters/milo-barberia.webp';
import estetica from './posters/milo-estetica.webp';
import gimnasio from './posters/milo-gimnasio.webp';
import comercio from './posters/milo-comercio.webp';
import x from './escena.module.css';

const POSTERS = { barberia, estetica, gimnasio, comercio };
const CADA = 4200; // ms entre formas mientras nadie toca nada

const enReposo = (fn) =>
  typeof window.requestIdleCallback === 'function'
    ? window.requestIdleCallback(fn, { timeout: 1500 })
    : window.setTimeout(fn, 400);

export default function EscenaPortada() {
  const caja = useRef(null);
  const [modo, setModo] = useState(null); // null mientras mide
  const [Escena, setEscena] = useState(null);
  const [lista, setLista] = useState(false);
  const [visible, setVisible] = useState(true);
  const [rubro, setRubro] = useState(FORMAS_PORTADA[0].id);
  const [tocado, setTocado] = useState(false);
  // En la liviana solo se bajan las imágenes de los rubros que se eligieron.
  const [vistos, setVistos] = useState(() => new Set([FORMAS_PORTADA[0].id]));
  const [calidad, setCalidad] = useState('alta');
  const forzada = useRef(false); // ?escena=completa|liviana, para probar y para sacar las imágenes

  // 1. Medir el aparato (una vez, ya en el navegador).
  useEffect(() => {
    const medido = medirAparato();
    const forzado = new URLSearchParams(window.location.search).get('escena');
    forzada.current = forzado === 'liviana' || forzado === 'completa';
    const elegido = forzada.current ? forzado : decidirEscena(medido);
    // Celulares que pasan el filtro igual dibujan a menos resolución.
    if (window.matchMedia('(max-width: 760px)').matches || (medido.memoria && medido.memoria < 8)) {
      setCalidad('media');
    }
    setModo(elegido);
  }, []);

  // 2. Bajar la escena 3D cuando el navegador está libre.
  useEffect(() => {
    if (modo !== 'completa') return undefined;
    let vivo = true;
    const id = enReposo(() => {
      import('./Escena3D')
        .then((m) => vivo && setEscena(() => m.default))
        .catch(() => vivo && setModo('liviana'));
    });
    return () => {
      vivo = false;
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [modo]);

  // 3. Pausar la escena cuando no se ve (ahorra batería y procesador).
  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    const alOcultar = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', alOcultar);
    };
  }, []);

  // 4. Mientras nadie toca nada, Milo va pasando por los rubros (solo en 3D).
  useEffect(() => {
    if (tocado || !lista || !visible) return undefined;
    const id = window.setInterval(() => {
      setRubro((r) => {
        const i = FORMAS_PORTADA.findIndex((f) => f.id === r);
        return FORMAS_PORTADA[(i + 1) % FORMAS_PORTADA.length].id;
      });
    }, CADA);
    return () => window.clearInterval(id);
  }, [tocado, lista, visible]);

  const elegir = (id) => {
    setTocado(true);
    setRubro(id);
    setVistos((v) => (v.has(id) ? v : new Set(v).add(id)));
  };

  const forma = FORMAS_PORTADA.find((f) => f.id === rubro);
  const liviana = modo === 'liviana';

  return (
    <div className={x.escena}>
      <div ref={caja} className={x.cuadro} data-modo={modo || 'midiendo'} data-lista={lista || undefined}>
        {liviana &&
          FORMAS_PORTADA.filter((f) => vistos.has(f.id)).map((f) => (
            <Image
              key={f.id}
              src={POSTERS[f.id]}
              alt=""
              className={x.poster}
              data-activo={f.id === rubro || undefined}
              sizes="(max-width: 960px) 92vw, 640px"
              priority={f.id === FORMAS_PORTADA[0].id}
            />
          ))}
        {Escena && !liviana && (
          <div className={x.lienzo}>
            <Escena
              forma={forma.forma}
              activa={visible}
              calidad={calidad}
              alLista={() => setLista(true)}
              alLenta={() => !forzada.current && setModo('liviana')}
            />
          </div>
        )}
      </div>

      <div className={x.control}>
        <p className={x.controlTexto} id="rubro-milo">
          Milo toma la forma de tu rubro
        </p>
        <div className={x.chips} role="group" aria-labelledby="rubro-milo">
          {FORMAS_PORTADA.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === rubro}
              className={x.chip}
              onClick={() => elegir(f.id)}
            >
              {f.nombre}
            </button>
          ))}
        </div>
      </div>
      <p className={x.oculto} aria-live="polite">
        {`Milo, el asistente, con forma de ${forma.nombre.toLowerCase()}, junto a una tarjeta para aprobar un cobro y la pantalla Hoy en el celular.`}
      </p>
    </div>
  );
}
