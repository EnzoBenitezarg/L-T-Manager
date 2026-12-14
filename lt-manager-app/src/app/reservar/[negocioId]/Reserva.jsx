'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Icono from '@/components/ui/Icono';
import { GUARDADO, METODOS, pesos, aFecha, nombreDia, fechaLarga, cuandoCorto, agrupar } from './utilidades';
import styles from './negocio.module.css';

// Un paso del recorrido: el número se vuelve tilde y muestra lo elegido.
function Paso({ n, id, titulo, valor, hecho, children, refPaso }) {
  return (
    <section ref={refPaso} className={`${styles.paso} ${hecho ? styles.pasoHecho : ''}`} aria-labelledby={id}>
      <span className={styles.pasoMarca} aria-hidden="true">
        {hecho ? <Icono nombre="check" size={16} /> : n}
      </span>
      <div className={styles.pasoCabeza}>
        <h2 className={styles.pasoTitulo} id={id}>{titulo}</h2>
        {hecho && valor && <span className={styles.pasoValor}>{valor}</span>}
      </div>
      <div className={styles.pasoCuerpo}>{children}</div>
    </section>
  );
}

const enCelular = () => window.innerWidth < 720;

// Reservar un turno en cuatro pasos: qué, con quién, cuándo y tus datos.
// Cuando el servidor confirma, avisa con onConfirmada y la página muestra el resumen.
export default function Reserva({ datos, onConfirmada, previa = false }) {
  const negocioId = datos.negocio.id;
  const formRef = useRef(null);
  const datosRef = useRef(null);
  const siguienteRef = useRef(null);

  const servicios = datos.servicios;
  const reglas = datos.reglas || {};
  const profesionales = datos.profesionales || [];

  const [servicioId, setServicioId] = useState(() => {
    const pedido = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('servicio') : null;
    const s = servicios.find((x) => String(x.id) === String(pedido));
    return s ? s.id : servicios.length === 1 ? servicios[0].id : null;
  });
  const [extras, setExtras] = useState([]);
  const [profesionalId, setProfesionalId] = useState('');
  const [dias, setDias] = useState(null);
  const [proximo, setProximo] = useState(null);
  const [fecha, setFecha] = useState(null);
  const [slots, setSlots] = useState([]);
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [slot, setSlot] = useState(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [recordar, setRecordar] = useState(true);
  const [conSenia, setConSenia] = useState(false);
  const [seniaMetodo, setSeniaMetodo] = useState('TRANSFERENCIA');
  const [respuestas, setRespuestas] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Si ya reservó antes en este celular, su nombre y teléfono.
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
      if (g?.nombre) setNombre(g.nombre);
      if (g?.telefono) setTelefono(g.telefono);
    } catch {
      /* sin datos guardados */
    }
  }, []);

  const seleccion = useMemo(() => (servicioId ? [servicioId, ...extras] : []), [servicioId, extras]);
  const clave = seleccion.join(',');

  // Días que se pueden reservar y el primer horario libre.
  const cargarDias = useCallback(async () => {
    if (!clave) return;
    const q = new URLSearchParams({ servicios: clave });
    if (profesionalId) q.set('profesionalId', profesionalId);
    const r = await fetch(`/api/publico/${negocioId}/dias?${q}`);
    const d = await r.json();
    if (!r.ok) return;
    setDias(d.dias);
    setProximo(d.proximo);
    setFecha((actual) => {
      const sigue = d.dias.find((x) => x.fecha === actual && x.estado === 'LIBRE');
      return sigue ? actual : d.proximo?.fecha || null;
    });
  }, [clave, profesionalId, negocioId]);

  useEffect(() => {
    let activo = true;
    if (!clave) {
      setDias(null);
      setProximo(null);
      setFecha(null);
      return undefined;
    }
    setDias(null);
    cargarDias().catch(() => activo && setDias([]));
    return () => {
      activo = false;
    };
  }, [clave, cargarDias]);

  const cargarSlots = useCallback(async () => {
    if (!clave || !fecha) return [];
    const q = new URLSearchParams({ servicios: clave, fecha });
    if (profesionalId) q.set('profesionalId', profesionalId);
    const r = await fetch(`/api/publico/${negocioId}/disponibilidad?${q}`);
    const d = await r.json();
    return d.slots || [];
  }, [clave, fecha, profesionalId, negocioId]);

  useEffect(() => {
    let activo = true;
    if (!clave || !fecha) {
      setSlots([]);
      return undefined;
    }
    setCargandoSlots(true);
    cargarSlots()
      .then((s) => {
        if (!activo) return;
        setSlots(s);
        setSlot((actual) => (s.includes(actual) ? actual : null));
      })
      .catch(() => activo && setSlots([]))
      .finally(() => activo && setCargandoSlots(false));
    return () => {
      activo = false;
    };
  }, [clave, fecha, cargarSlots]);

  const elegidos = servicios.filter((s) => seleccion.includes(s.id));
  const precioTotal = elegidos.reduce((a, s) => a + Number(s.precio || 0), 0);
  const duracionTotal = elegidos.reduce((a, s) => a + Number(s.duracion || 0), 0);
  const senia = reglas.senia?.activa ? Math.round((precioTotal * reglas.senia.porcentaje) / 100 / 100) * 100 : 0;
  const profesional = profesionales.find((p) => String(p.id) === String(profesionalId));
  const listo = !!(servicioId && fecha && slot);
  const datosOk = nombre.trim().length >= 2 && telefono.replace(/\D/g, '').length >= 6;
  const nPaso = (base) => (profesionales.length > 1 ? base : base - (base > 2 ? 1 : 0));

  function bajarA(ref, demora = 80) {
    setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), demora);
  }

  function elegirServicio(id) {
    setServicioId(id);
    setExtras([]);
    setSlot(null);
    // En el celular la lista de servicios es larga: se baja solo al paso siguiente.
    if (enCelular()) bajarA(siguienteRef);
  }

  function elegirProximo() {
    if (!proximo) return;
    setFecha(proximo.fecha);
    setSlot(proximo.hora);
    bajarA(datosRef, 50);
  }

  async function confirmar(e) {
    e.preventDefault();
    if (!listo) return;
    // En la vista previa del panel se puede probar todo, menos reservar de verdad.
    if (previa) {
      setError('Esto es una vista previa: así lo ve tu cliente, pero no se reserva nada.');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      const res = await fetch(`/api/publico/${negocioId}/reservar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          servicios: seleccion,
          fecha,
          hora: slot,
          nombre,
          telefono,
          profesionalId: profesionalId || null,
          conSenia: senia > 0 && conSenia,
          seniaMetodo,
          respuestas: (datos.formulario?.preguntas || [])
            .filter((p) => respuestas[p.id] !== undefined && respuestas[p.id] !== '')
            .map((p) => ({ preguntaId: p.id, valor: respuestas[p.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo reservar el turno.');
        if (data.codigo === 'SLOT_OCUPADO') {
          // Alguien ganó esa hora: se actualizan los horarios para elegir otro.
          setSlot(null);
          cargarSlots().then(setSlots).catch(() => {});
          cargarDias().catch(() => {});
        }
        return;
      }
      try {
        if (recordar) localStorage.setItem(GUARDADO, JSON.stringify({ nombre, telefono }));
        else localStorage.removeItem(GUARDADO);
      } catch {
        /* navegador sin almacenamiento */
      }
      onConfirmada({
        negocio: datos.negocio.nombre,
        servicio: elegidos.map((s) => s.nombre).join(' + '),
        precio: precioTotal,
        duracion: duracionTotal,
        fecha,
        hora: slot,
        profesional: data.profesional,
        senia: data.senia || 0,
        seniaMetodo: METODOS.find((m) => m[0] === seniaMetodo)?.[1],
        vinculado: data.vinculadoCuenta,
        token: data.tokenConfirmacion,
        confirmarUrl: data.tokenConfirmacion ? `${window.location.origin}/confirmar/${data.tokenConfirmacion}` : null,
      });
    } catch {
      setError('Error de conexión. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  if (servicios.length === 0) {
    return <p className={styles.vacio}>Este negocio todavía no cargó servicios para reservar. Escribile para coordinar.</p>;
  }

  return (
    <form ref={formRef} id="form-reserva" onSubmit={confirmar} className={styles.recorrido}>
      <Paso n={1} id="paso-servicio" titulo="¿Qué necesitás?" hecho={!!servicioId} valor={elegidos.map((s) => s.nombre).join(' + ')}>
        <div className={styles.servicios}>
          {servicios.map((s) => {
            const activo = servicioId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={activo}
                className={`${styles.servicio} ${activo ? styles.servicioActivo : ''}`}
                onClick={() => elegirServicio(s.id)}
              >
                <span className={styles.servicioCheck} aria-hidden="true">{activo && <Icono nombre="check" size={14} />}</span>
                <span className={styles.servicioInfo}>
                  <span className={styles.servicioNombre}>{s.nombre}</span>
                  {s.descripcion && <span className={styles.servicioDesc}>{s.descripcion}</span>}
                </span>
                <span className={styles.servicioLado}>
                  <span className={styles.servicioPrecio}>{pesos(s.precio)}</span>
                  <span className={styles.servicioDuracion}>{s.duracion} min</span>
                </span>
              </button>
            );
          })}
        </div>

        {servicioId && servicios.length > 1 && (
          <div className={styles.extras}>
            <p className={styles.extrasTitulo}>¿Sumás algo más en el mismo turno?</p>
            <div className={styles.chips}>
              {servicios
                .filter((s) => s.id !== servicioId)
                .map((s) => {
                  const activo = extras.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={activo}
                      className={`${styles.chip} ${activo ? styles.chipActivo : ''}`}
                      onClick={() => {
                        setExtras((prev) => (prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id].slice(0, 3)));
                        setSlot(null);
                      }}
                    >
                      <Icono nombre={activo ? 'check' : 'plus'} size={14} />
                      {s.nombre}
                      <span className={styles.chipExtra}>+{s.duracion} min</span>
                    </button>
                  );
                })}
            </div>
            {extras.length > 0 && (
              <p className={styles.extrasResumen}>
                En total: <b>{duracionTotal} min</b> y <b>{pesos(precioTotal)}</b>
              </p>
            )}
          </div>
        )}
      </Paso>

      {profesionales.length > 1 && (
        <Paso n={2} id="paso-quien" titulo="¿Con quién?" hecho={!!servicioId} valor={profesional?.nombre || 'Me da igual'} refPaso={siguienteRef}>
          <div className={styles.chips}>
            <button
              type="button"
              aria-pressed={!profesionalId}
              className={`${styles.chip} ${!profesionalId ? styles.chipActivo : ''}`}
              onClick={() => setProfesionalId('')}
            >
              Me da igual
              <span className={styles.chipExtra}>más horarios</span>
            </button>
            {profesionales.map((p) => {
              const activo = String(p.id) === String(profesionalId);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={activo}
                  className={`${styles.chip} ${activo ? styles.chipActivo : ''}`}
                  onClick={() => setProfesionalId(String(p.id))}
                >
                  <span className={styles.inicial} style={{ '--color': p.color || 'var(--c-text-3)' }} aria-hidden="true">
                    {p.nombre.slice(0, 1)}
                  </span>
                  {p.nombre}
                </button>
              );
            })}
          </div>
        </Paso>
      )}

      <Paso
        n={nPaso(3)}
        id="paso-cuando"
        titulo="¿Cuándo?"
        hecho={listo}
        valor={listo ? cuandoCorto(fecha, slot) : ''}
        refPaso={profesionales.length > 1 ? null : siguienteRef}
      >
        {!servicioId ? (
          <p className={styles.vacio}>Elegí qué necesitás y te mostramos los horarios libres.</p>
        ) : dias === null ? (
          <div className={styles.esqueletoDias} aria-label="Buscando horarios libres">
            {Array.from({ length: 6 }, (_, i) => <span key={i} />)}
          </div>
        ) : !proximo ? (
          <p className={styles.vacio}>
            No quedan horarios libres en los próximos {reglas.diasMax || 30} días
            {profesional ? ` con ${profesional.nombre}. Probá con "Me da igual".` : '. Escribile al negocio.'}
          </p>
        ) : (
          <>
            {!(fecha === proximo.fecha && slot === proximo.hora) && (
              <div className={styles.pronto}>
                <Icono nombre="zap" size={18} />
                <span className={styles.prontoTexto}>
                  Lo más pronto: <b>{cuandoCorto(proximo.fecha, proximo.hora)}</b>
                </span>
                <button type="button" className={styles.prontoBoton} onClick={elegirProximo}>Elegir</button>
              </div>
            )}

            <div className={styles.dias} role="listbox" aria-label="Día">
              {dias.map((d) => {
                const activo = fecha === d.fecha;
                const libre = d.estado === 'LIBRE';
                const etiqueta = libre
                  ? `${d.libres} libre${d.libres === 1 ? '' : 's'}`
                  : d.estado === 'LLENO'
                    ? 'Completo'
                    : d.estado === 'CERRADO'
                      ? 'Cerrado'
                      : 'Sin turnos';
                return (
                  <button
                    key={d.fecha}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    aria-label={`${fechaLarga(d.fecha)}: ${etiqueta}`}
                    className={`${styles.dia} ${activo ? styles.diaActivo : ''}`}
                    disabled={!libre}
                    onClick={() => {
                      setFecha(d.fecha);
                      setSlot(null);
                    }}
                  >
                    <span className={styles.diaSemana}>{nombreDia(d.fecha)}</span>
                    <span className={styles.diaNumero}>{aFecha(d.fecha).getDate()}</span>
                    <span className={`${styles.diaEstado} ${libre ? styles.diaLibre : ''}`}>{etiqueta}</span>
                  </button>
                );
              })}
            </div>

            {fecha && (
              <div className={styles.horas}>
                <p className={styles.horasTitulo}>{fechaLarga(fecha)}</p>
                {cargandoSlots ? (
                  <div className={styles.esqueletoHoras}>{Array.from({ length: 8 }, (_, i) => <span key={i} />)}</div>
                ) : slots.length === 0 ? (
                  <p className={styles.vacio}>Ese día ya no quedan horarios. Elegí otro.</p>
                ) : (
                  agrupar(slots).map((g) => (
                    <div key={g.nombre} className={styles.grupoHoras}>
                      <p className={styles.grupoNombre}>{g.nombre}</p>
                      <div className={styles.slots}>
                        {g.horas.map((hh) => (
                          <button
                            key={hh}
                            type="button"
                            aria-pressed={slot === hh}
                            className={`${styles.slot} ${slot === hh ? styles.slotActivo : ''}`}
                            onClick={() => {
                              setSlot(hh);
                              if (enCelular()) bajarA(datosRef);
                            }}
                          >
                            {hh}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </Paso>

      <Paso n={nPaso(4)} id="paso-datos" titulo="Tus datos" hecho={false} refPaso={datosRef}>
        {!listo ? (
          <p className={styles.vacio}>Elegí día y hora para seguir.</p>
        ) : (
          <div className={styles.formDatos}>
            <div className={styles.dosCampos}>
              <label className={styles.campo}>
                <span>Tu nombre</span>
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Juana Pérez" autoComplete="name" required minLength={2} maxLength={80} />
              </label>
              <label className={styles.campo}>
                <span>Celular</span>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="Ej: 11 5555 5555"
                  autoComplete="tel"
                  inputMode="tel"
                  pattern="[0-9 +()\-]{6,20}"
                  title="Escribí tu número con característica, solo números"
                  required
                />
              </label>
            </div>
            <label className={styles.recordar}>
              <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
              <span>Recordar mis datos en este celular</span>
            </label>

            {datos.formulario?.preguntas?.length > 0 && (
              <div className={styles.preguntas}>
                <p className={styles.preguntasTitulo}>{datos.formulario.nombre || 'Antes del turno'}</p>
                {datos.formulario.preguntas.map((p) => (
                  <label key={p.id} className={styles.campo}>
                    <span>
                      {p.texto}
                      {!p.obligatoria && <span className={styles.opcional}> (opcional)</span>}
                    </span>
                    {p.tipo === 'TEXTO' && (
                      <input
                        value={respuestas[p.id] || ''}
                        onChange={(e) => setRespuestas({ ...respuestas, [p.id]: e.target.value })}
                        placeholder="Escribí tu respuesta"
                        required={p.obligatoria}
                      />
                    )}
                    {p.tipo === 'SELECT' && (
                      <select value={respuestas[p.id] || ''} onChange={(e) => setRespuestas({ ...respuestas, [p.id]: e.target.value })} required={p.obligatoria}>
                        <option value="" disabled>Elegí una opción…</option>
                        {(p.opciones || []).map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    )}
                    {p.tipo === 'SI_NO' && (
                      <div className={styles.siNo}>
                        {['Sí', 'No'].map((op) => (
                          <button
                            key={op}
                            type="button"
                            className={`${styles.chip} ${respuestas[p.id] === op ? styles.chipActivo : ''}`}
                            onClick={() => setRespuestas({ ...respuestas, [p.id]: op })}
                            aria-pressed={respuestas[p.id] === op}
                          >
                            {op}
                          </button>
                        ))}
                      </div>
                    )}
                  </label>
                ))}
              </div>
            )}

            {senia > 0 && (
              <div className={styles.senia}>
                <label className={styles.recordar}>
                  <input type="checkbox" checked={conSenia} onChange={(e) => setConSenia(e.target.checked)} />
                  <span>
                    Dejar una seña de <b>{pesos(senia)}</b> para asegurar el turno
                  </span>
                </label>
                {conSenia && (
                  <label className={styles.campo}>
                    <span>¿Cómo la pagás?</span>
                    <select value={seniaMetodo} onChange={(e) => setSeniaMetodo(e.target.value)}>
                      {METODOS.map(([v, t]) => (
                        <option key={v} value={v}>{t}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {reglas.mensaje && (
              <p className={styles.mensajeNegocio}>
                <Icono nombre="info" size={16} /> <span>{reglas.mensaje}</span>
              </p>
            )}

            {datos.cancelaciones?.sePierdeSenia && (
              <p className={styles.aviso}>
                <Icono nombre="alert" size={16} /> Si cancelás con menos de {Number(datos.cancelaciones.horasLimite) || 6} h de anticipación, la seña no se devuelve.
              </p>
            )}

            {error && <div className={styles.error} role="alert">{error}</div>}

            <button type="submit" className={styles.botonPrincipal} disabled={enviando}>
              {enviando ? 'Reservando…' : 'Confirmar turno'}
            </button>
          </div>
        )}
      </Paso>

      {listo && (
        <div className={styles.barra} role="region" aria-label="Tu turno">
          <div className={styles.barraTexto}>
            <span className={styles.barraPrincipal}>{cuandoCorto(fecha, slot)}</span>
            <span className={styles.barraDetalle}>
              {elegidos.map((s) => s.nombre).join(' + ')}, {pesos(precioTotal)}
            </span>
          </div>
          <button
            type="button"
            className={styles.barraBoton}
            onClick={() => {
              const vacio = formRef.current?.querySelector('input:invalid, select:invalid');
              if (vacio) {
                datosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                setTimeout(() => vacio.focus({ preventScroll: true }), 300);
              } else {
                formRef.current?.requestSubmit();
              }
            }}
            disabled={enviando}
          >
            {enviando ? 'Reservando…' : datosOk ? 'Confirmar' : 'Completar datos'}
          </button>
        </div>
      )}
    </form>
  );
}
