'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import TarjetaAccion from '@/components/ia/TarjetaAccion';
import Escribir from '@/components/agente/chat/Escribir';
import { Arranques, Mensaje, Pensando } from '@/components/agente/chat/Mensaje';
import MensajesListos from '@/components/agente/chat/MensajesListos';
import { leerEnVozAlta } from '@/components/agente/chat/useDictado';
import Icono from '@/components/ui/Icono';
import CaraMilo from '@/components/ui/CaraMilo';
import MenuAcciones from '@/components/ui/MenuAcciones';
import { arranquesPara, atencionDe } from '@/lib/agente/arranques';
import { HISTORIAL, guardar, horaActual, leer, nuevoId, tituloDe } from '@/lib/agente/memoria';
import { aplicarAcciones, tarjetaDe } from '@/lib/agente/propuestas';
import { TEXTO_IA_LARGO } from '@/lib/iaTransparencia';
import styles from './page.module.css';

const MAX_CHARLAS = 30;
const BLOQUE_WA = /\[MENSAJE WHATSAPP\]\s*([\s\S]*?)\s*\[\/MENSAJE WHATSAPP\]/;

const charlaNueva = () => ({ id: nuevoId(), titulo: 'Charla nueva', creado: Date.now(), mensajes: [] });

// Las charlas viejas traen el aviso de IA pegado a la primera respuesta.
function separar(contenido) {
  const texto = contenido.replace(TEXTO_IA_LARGO, '');
  return { texto: texto.replace(BLOQUE_WA, '').trim(), whatsapp: texto.match(BLOQUE_WA)?.[1] || null };
}

function cuando(ts) {
  const dia = new Date(ts).toDateString();
  if (dia === new Date().toDateString()) return 'Hoy';
  if (dia === new Date(Date.now() - 864e5).toDateString()) return 'Ayer';
  return new Date(ts).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
}

export default function CharlaMilo({ rubro }) {
  const [charlas, setCharlas] = useState([]);
  const [idActiva, setIdActiva] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);
  const [copiado, setCopiado] = useState(null);
  const [pendientes, setPendientes] = useState(null);
  const [cuota, setCuota] = useState(null);
  const [hayVoz, setHayVoz] = useState(false);
  const escribir = useRef(null);
  const hilo = useRef(null);

  const activa = charlas.find((c) => c.id === idActiva);
  const mensajes = activa?.mensajes || [];
  const vacio = mensajes.length === 0 && !cargando;
  const arranques = arranquesPara(rubro);
  const guardadas = charlas.filter((c) => c.mensajes?.length).sort((a, b) => b.creado - a.creado);

  useEffect(() => {
    const previas = leer(HISTORIAL).filter((c) => c?.mensajes?.length);
    // Se retoma la charla de hoy; si no hay, se empieza de cero.
    const deHoy = previas.find((c) => cuando(c.creado) === 'Hoy');
    const lista = deHoy ? previas : [charlaNueva(), ...previas];
    setCharlas(lista);
    setIdActiva(deHoy?.id || lista[0].id);
    setHayVoz('speechSynthesis' in window);
    if (window.matchMedia('(min-width: 769px)').matches) escribir.current?.enfocar();

    let vivo = true;
    fetch('/api/agente/estado')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!vivo || !d) return;
        setPendientes(d.pendientes);
        setCuota(d.cuota);
      })
      .catch(() => null);
    return () => {
      vivo = false;
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (hilo.current && (mensajes.length || cargando)) hilo.current.scrollTop = hilo.current.scrollHeight;
  }, [mensajes.length, idActiva, cargando]);

  useEffect(() => {
    if (!verHistorial) return undefined;
    const onKey = (e) => e.key === 'Escape' && !e.defaultPrevented && setVerHistorial(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [verHistorial]);

  const cambiar = useCallback((fn) => {
    setCharlas((prev) => {
      const lista = fn(prev).slice(0, MAX_CHARLAS);
      guardar(HISTORIAL, lista.filter((c) => c.mensajes.length));
      return lista;
    });
  }, []);

  const cambiarMensajes = (idCharla, fn) =>
    cambiar((lista) =>
      lista.map((c) => {
        if (c.id !== idCharla) return c;
        const nuevos = fn(c.mensajes);
        return { ...c, mensajes: nuevos, titulo: tituloDe(nuevos) };
      })
    );

  function empezar() {
    const nueva = charlaNueva();
    cambiar((lista) => [nueva, ...lista.filter((c) => c.mensajes.length)]);
    setIdActiva(nueva.id);
    setVerHistorial(false);
    escribir.current?.enfocar();
  }

  function borrar(id) {
    if (id === idActiva) empezar();
    cambiar((lista) => lista.filter((c) => c.id !== id));
  }

  async function enviar(texto, { porVoz = false } = {}) {
    if (!activa || cargando) return;
    const { id } = activa;
    const previos = mensajes;
    cambiarMensajes(id, (m) => [...m, { id: nuevoId(), role: 'user', content: texto, hora: horaActual() }]);
    cambiar((lista) => lista.map((c) => (c.id === id ? { ...c, creado: Date.now() } : c)));
    setCargando(true);

    const responder = (extra) =>
      cambiarMensajes(id, (m) => [...m, { id: nuevoId(), role: 'assistant', hora: horaActual(), ...extra }]);

    try {
      const res = await fetch('/api/agente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: texto,
          ruta: '/ia',
          estilo: porVoz ? 'voz' : 'pagina',
          historial: previos
            .slice(-6)
            .map((m) => ({ de: m.role === 'user' ? 'usuario' : 'agente', texto: m.content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      const listos = Array.isArray(data.mensajes) && data.mensajes.length ? data.mensajes : null;
      if (!res.ok || !(data.decir || listos)) {
        responder({ content: data.error || 'No pude responderte.', esError: true });
        return;
      }
      responder({
        content: data.decir || 'Te dejé los mensajes listos. Ábrelos y envíalos.',
        ...(listos ? { listos } : {}),
        ...(data.acciones?.length ? { acciones: data.acciones, accionEstado: { fase: 'pendiente' } } : {}),
      });
      if (porVoz) leerEnVozAlta(data.decir);
    } catch {
      responder({ content: 'Se cortó la conexión.', esError: true });
    } finally {
      setCargando(false);
    }
  }

  function reintentar() {
    const i = mensajes.findLastIndex((m) => m.role === 'user');
    if (i < 0) return;
    cambiarMensajes(idActiva, (m) => m.slice(0, i));
    enviar(mensajes[i].content);
  }

  async function aprobar(m) {
    const marcar = (accionEstado) =>
      cambiarMensajes(idActiva, (lista) => lista.map((x) => (x.id === m.id ? { ...x, accionEstado } : x)));
    marcar({ fase: 'ejecutando' });
    const r = await aplicarAcciones(m.acciones);
    marcar({ fase: r.errores.length ? 'error' : 'aplicada', mensaje: r.mensaje });
  }

  function rechazar(m) {
    cambiarMensajes(idActiva, (lista) =>
      lista.map((x) => (x.id === m.id ? { ...x, accionEstado: { fase: 'rechazada' } } : x))
    );
  }

  async function copiar(id, texto) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(id);
      setTimeout(() => setCopiado(null), 1500);
    } catch {
      // sin permiso para copiar
    }
  }

  const cajaEscribir = (
    <div className={styles.pie}>
      <Escribir ref={escribir} onEnviar={enviar} ocupado={cargando} grande />
      <p className={styles.aviso}>
        Es una IA y puede equivocarse. Nada se guarda sin tu aprobación.
        {cuota && cuota.restantes <= cuota.limite * 0.2 && ` Te quedan ${cuota.restantes} consultas este mes.`}
      </p>
    </div>
  );

  return (
    <div className={styles.pagina}>
      <section className={styles.charla} aria-label="Charla con Milo">
        <header className={styles.cabecera}>
          <span className={styles.cara}><CaraMilo size={44} /></span>
          <div className={styles.quien}>
            <h1>Milo</h1>
            <p>Tu asistente con IA</p>
          </div>
          <button type="button" className={`${styles.boton} ${styles.soloAngosto}`} onClick={() => setVerHistorial(true)} aria-label="Charlas anteriores">
            <Icono nombre="clock" size={20} />
            <span>Charlas</span>
          </button>
          {!vacio && (
            <button type="button" className={styles.boton} onClick={empezar} aria-label="Empezar charla nueva">
              <Icono nombre="plus" size={20} />
              <span>Nueva</span>
            </button>
          )}
        </header>

        <div className={`${styles.hilo} ${vacio ? styles.hiloVacio : ''}`} ref={hilo} aria-live="polite">
          <div className={styles.columna}>
            {vacio && (
              <div className={styles.inicio}>
                <div>
                  <h2>¿Qué hacemos?</h2>
                  <p>Contame qué pasó, escribiendo o hablando, y lo dejo listo para que lo apruebes.</p>
                </div>
                <Arranques arranques={arranques} onCompletar={(t) => escribir.current?.completar(t)} onEnviar={enviar} />
                {atencionDe(pendientes).length > 0 && (
                  <div>
                    <h3>Para mirar hoy</h3>
                    {atencionDe(pendientes).map((a) => (
                      <Link key={a.ruta} href={`/${a.ruta}`} className={styles.fila}>
                        <Icono nombre={a.icono} size={20} />
                        <span>{a.texto}</span>
                        <Icono nombre="chevronRight" size={18} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mensajes.map((m, i) => {
              if (m.role === 'user') return <Mensaje key={m.id} mio texto={m.content} />;
              const { texto, whatsapp } = separar(m.content);
              return (
                <Mensaje
                  key={m.id}
                  texto={texto}
                  error={m.esError}
                  onReintentar={i === mensajes.length - 1 ? reintentar : undefined}
                >
                  <MensajesListos lista={m.listos} />
                  {m.acciones?.length > 0 && (
                    <div className={styles.tarjeta}>
                      <TarjetaAccion
                        propuesta={tarjetaDe(m.acciones)}
                        estado={m.accionEstado}
                        onAprobar={() => aprobar(m)}
                        onRechazar={() => rechazar(m)}
                      />
                    </div>
                  )}
                  {whatsapp && (
                    <div className={styles.whatsapp}>
                      <p>{whatsapp}</p>
                      <a href={`https://wa.me/?text=${encodeURIComponent(whatsapp)}`} target="_blank" rel="noreferrer">
                        <Icono nombre="whatsapp" size={20} /> Abrir en WhatsApp
                      </a>
                    </div>
                  )}
                  {!m.esError && (
                    <div className={styles.utiles}>
                      <button type="button" onClick={() => copiar(m.id, whatsapp || texto)}>
                        <Icono nombre={copiado === m.id ? 'check' : 'copy'} size={16} />
                        {copiado === m.id ? 'Copiado' : 'Copiar'}
                      </button>
                      {hayVoz && (
                        <button type="button" onClick={() => leerEnVozAlta(texto)}>
                          <Icono nombre="volume" size={16} /> Escuchar
                        </button>
                      )}
                    </div>
                  )}
                </Mensaje>
              );
            })}
            {cargando && <Pensando />}
          </div>
        </div>

        {cajaEscribir}
      </section>

      {verHistorial && <div className={styles.velo} onClick={() => setVerHistorial(false)} />}
      <aside className={`${styles.historial} ${verHistorial ? styles.historialAbierto : ''}`} aria-label="Charlas anteriores">
        <div className={styles.historialCabecera}>
          <h2>Charlas</h2>
          <button type="button" className={`${styles.boton} ${styles.soloAngosto}`} onClick={() => setVerHistorial(false)} aria-label="Cerrar charlas">
            <Icono nombre="x" size={20} />
          </button>
        </div>
        {guardadas.length === 0 && <p className={styles.sinCharlas}>Acá van a quedar tus charlas con Milo.</p>}
        {guardadas.map((c, i) => {
          const dia = cuando(c.creado);
          const encabezado = i === 0 || dia !== cuando(guardadas[i - 1].creado) ? dia : null;
          return (
            <div key={c.id}>
              {encabezado && <h3>{encabezado}</h3>}
              <div className={`${styles.item} ${c.id === idActiva ? styles.itemActivo : ''}`}>
                <button
                  type="button"
                  onClick={() => {
                    setIdActiva(c.id);
                    setVerHistorial(false);
                  }}
                  aria-current={c.id === idActiva || undefined}
                >
                  {c.titulo}
                </button>
                <MenuAcciones
                  label={`Opciones de ${c.titulo}`}
                  items={[{ id: 'borrar', label: 'Borrar charla', icono: 'trash', tono: 'danger', onClick: () => borrar(c.id) }]}
                />
              </div>
            </div>
          );
        })}
      </aside>
    </div>
  );
}
