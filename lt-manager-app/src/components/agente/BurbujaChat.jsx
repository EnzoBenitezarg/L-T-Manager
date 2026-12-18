'use client';

import { useEffect, useRef } from 'react';
import TarjetaAccion from '@/components/ia/TarjetaAccion';
import Icono from '@/components/ui/Icono';
import CaraMilo from '@/components/ui/CaraMilo';
import MenuAcciones from '@/components/ui/MenuAcciones';
import { atencionDe } from '@/lib/agente/arranques';
import { tarjetaDe } from '@/lib/agente/propuestas';
import { pedirGuia } from '@/lib/accionesRapidas';
import { GUIAS } from '@/lib/guiasMilo';
import { destinosDelMenu } from './senuelos';
import Escribir from './chat/Escribir';
import { Arranques, Mensaje, Pensando } from './chat/Mensaje';
import MensajesListos from './chat/MensajesListos';
import styles from './burbuja.module.css';

export default function BurbujaChat({
  mensajes,
  onEnviar,
  onCerrar,
  estilo,
  guiando = false,
  pensando = false,
  esperando = false,
  progreso = { actual: 0, total: 0 },
  onSiguiente,
  onTerminar,
  onNueva,
  onAgrandar,
  onReintentar,
  propuesta = null,
  onAprobar,
  onRechazar,
  deshacer = false,
  onDeshacer,
  arranques,
  ejemplos = false,
  cuota = null,
  pendientes = null,
  onIr,
}) {
  const escribir = useRef(null);
  const hilo = useRef(null);
  const siguienteRef = useRef(null);

  useEffect(() => {
    // En el celular no: abriría el teclado y taparía todo.
    if (window.matchMedia('(min-width: 769px)').matches) escribir.current?.enfocar();
  }, []);

  useEffect(() => {
    if (esperando) siguienteRef.current?.focus();
  }, [esperando]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onCerrar();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCerrar]);

  useEffect(() => {
    if (hilo.current && (mensajes.length || propuesta)) hilo.current.scrollTop = hilo.current.scrollHeight;
  }, [mensajes, propuesta, pensando, guiando]);

  // Mientras muestra algo en la pantalla, se achica para no taparlo.
  if (guiando) {
    const ultimo = mensajes.findLast((m) => m.de === 'agente');
    return (
      <section className={`${styles.panel} ${styles.guia}`} style={estilo} role="dialog" aria-label="Milo te muestra cómo">
        {ultimo && <p className={styles.guiaTexto} aria-live="polite">{ultimo.texto}</p>}
        <div className={styles.guiaPie}>
          {esperando && <span className={styles.guiaPaso}>{progreso.actual} de {progreso.total}</span>}
          <button type="button" className={styles.suave} onClick={onTerminar}>Terminar</button>
          {esperando && (
            <button type="button" className={styles.fuerte} onClick={onSiguiente} ref={siguienteRef}>
              {progreso.actual >= progreso.total ? 'Listo' : 'Siguiente'}
            </button>
          )}
        </div>
      </section>
    );
  }

  const vacio = mensajes.length === 0 && !propuesta;
  const atencion = atencionDe(pendientes);
  const destinos = vacio ? destinosDelMenu().map((d) => d.id) : [];
  const guias = Object.entries(GUIAS).filter(([, g]) => (!g.requiere || destinos.includes(g.requiere)) && (!g.anchoMinimo || window.innerWidth >= g.anchoMinimo));

  return (
    <section className={styles.panel} style={estilo} role="dialog" aria-label="Chat con Milo">
      <header className={styles.cabecera}>
        <span className={styles.cara}><CaraMilo size={40} /></span>
        <div className={styles.quien}>
          <strong>Milo</strong>
          <span>Tu asistente con IA</span>
        </div>
        <button type="button" className={styles.icono} onClick={onAgrandar} aria-label="Abrir en pantalla completa" title="Abrir en pantalla completa">
          <Icono nombre="expand" size={18} />
        </button>
        <MenuAcciones
          label="Más opciones del chat"
          items={[
            { id: 'nueva', label: 'Empezar de nuevo', icono: 'plus', onClick: onNueva, oculto: vacio },
          ]}
        />
        <button type="button" className={styles.icono} onClick={onCerrar} aria-label="Cerrar el chat" title="Cerrar">
          <Icono nombre="x" size={20} />
        </button>
      </header>

      <div className={styles.hilo} ref={hilo} aria-live="polite">
        {vacio && (
          <div className={styles.inicio}>
            <div>
              <h2 className={styles.hola}>¿Qué hacemos?</h2>
              <p className={styles.bajada}>Contame qué pasó y lo dejo listo para que lo apruebes.</p>
            </div>
            <Arranques arranques={arranques} onCompletar={(t) => escribir.current?.completar(t)} onEnviar={onEnviar} />
            {guias.length > 0 && (
              <div>
                <h3 className={styles.subtitulo}>Te muestro cómo</h3>
                <div className={styles.guias}>
                  {guias.map(([id, g]) => <button key={id} type="button" onClick={() => pedirGuia(id)}>{g.titulo}</button>)}
                </div>
              </div>
            )}
            {ejemplos && (
              <button type="button" className={styles.fila} onClick={() => onEnviar('Cargar datos de ejemplo')}>
                <Icono nombre="sparkles" size={20} />
                <span>Cargar datos de ejemplo</span>
                <Icono nombre="chevronRight" size={18} />
              </button>
            )}
            {atencion.length > 0 && (
              <div>
                <h3 className={styles.subtitulo}>Para mirar hoy</h3>
                {atencion.map((a) => (
                  <button key={a.ruta} type="button" className={styles.fila} onClick={() => onIr?.(`nav/${a.ruta}`)}>
                    <Icono nombre={a.icono} size={20} />
                    <span>{a.texto}</span>
                    <Icono nombre="chevronRight" size={18} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {mensajes.map((m, i) => (
          <Mensaje
            key={`${m.de}-${i}`}
            mio={m.de === 'usuario'}
            texto={m.texto}
            error={m.error}
            onReintentar={i === mensajes.length - 1 ? onReintentar : undefined}
          >
            <MensajesListos lista={m.listos} />
          </Mensaje>
        ))}
        {pensando && <Pensando />}
        {propuesta && (
          <TarjetaAccion
            key={propuesta.acciones[0].id}
            propuesta={tarjetaDe(propuesta.acciones)}
            estado={propuesta.estado}
            onAprobar={onAprobar}
            onRechazar={onRechazar}
          />
        )}
        {deshacer && !propuesta && (
          <button type="button" className={styles.suave} onClick={onDeshacer}>
            <Icono nombre="refresh" size={16} /> Deshacer lo último
          </button>
        )}
      </div>

      <footer className={styles.pie}>
        <Escribir ref={escribir} onEnviar={onEnviar} ocupado={pensando} />
        <p className={styles.aviso}>
          Es una IA y puede equivocarse.
          {cuota && cuota.restantes <= cuota.limite * 0.2 && ` Te quedan ${cuota.restantes} consultas este mes.`}
        </p>
      </footer>
    </section>
  );
}
