'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toDateString } from '@/lib/fecha';
import { RUBROS } from '@/lib/navegacion';
import Icono from '@/components/ui/Icono';
import styles from '../reservar.module.css';

const DIAS_A_MOSTRAR = 7;

function formatPrecio(precio) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number(precio) || 0);
}

function proximosDias() {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  return Array.from({ length: DIAS_A_MOSTRAR }, (_, i) => {
    const d = new Date(base.getTime() + i * 86400000);
    const semana = d.toLocaleDateString('es-AR', { weekday: 'short' });
    const etiqueta = d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
    const prefijo = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : semana[0].toUpperCase() + semana.slice(1);
    return {
      fecha: toDateString(d),
      etiqueta: `${prefijo} ${etiqueta}`,
      dia: d.getDate(),
      mes: d.toLocaleDateString('es-AR', { month: 'short' }),
    };
  });
}

export default function ReservarNegocioPage() {
  const { negocioId } = useParams();

  const [datos, setDatos] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [servicioId, setServicioId] = useState(null);
  // Servicios extra que se suman al principal (reserva encadenada).
  const [extras, setExtras] = useState([]);
  const [fecha, setFecha] = useState(null);
  const [slots, setSlots] = useState([]);
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [slot, setSlot] = useState(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmada, setConfirmada] = useState(null);
  const [usarSenia, setUsarSenia] = useState(false);
  const [seniaMonto, setSeniaMonto] = useState('');
  const [seniaMetodo, setSeniaMetodo] = useState('EFECTIVO');
  const [respuestas, setRespuestas] = useState({});

  const dias = proximosDias();

  useEffect(() => {
    let activo = true;
    const servicioPedido = (() => {
      try {
        const p = new URLSearchParams(window.location.search);
        return p.get('servicio');
      } catch {
        return null;
      }
    })();
    fetch(`/api/publico/${negocioId}/datos`)
      .then((r) => r.json())
      .then((d) => {
        if (!activo) return;
        if (d.error) {
          setErrorCarga(d.error);
          return;
        }
        setDatos(d);
        if (d.servicios?.length) {
          const pedido = d.servicios.find((s) => String(s.id) === String(servicioPedido));
          setServicioId(pedido ? pedido.id : d.servicios[0].id);
        }
      })
      .catch(() => activo && setErrorCarga('Error de conexión'));
    return () => {
      activo = false;
    };
  }, [negocioId]);

  // Cargar slots cuando cambia servicio o día
  useEffect(() => {
    if (!servicioId || !fecha) {
      setSlots([]);
      setSlot(null);
      return;
    }
    setCargandoSlots(true);
    setSlot(null);
    let activo = true;
    fetch(`/api/publico/${negocioId}/disponibilidad?servicioId=${servicioId}&fecha=${fecha}`)
      .then((r) => r.json())
      .then((d) => {
        if (!activo) return;
        setSlots(d.slots || []);
        setCargandoSlots(false);
      })
      .catch(() => activo && setSlots([]) && setCargandoSlots(false));
    return () => {
      activo = false;
    };
  }, [servicioId, fecha, negocioId]);

  const horariosAbiertos = new Set();
  if (datos?.horarios?.length) {
    for (const h of datos.horarios) {
      if (h.abierto && h.apertura && h.cierre) horariosAbiertos.add(h.diaSemana);
    }
  }
  const conHorarios = datos?.horarios?.length > 0;

  // Si el negocio configuró horarios, marcar días cerrados
  function diaHabilitado(f) {
    if (!conHorarios) return true;
    return horariosAbiertos.has(new Date(`${f}T12:00:00`).getDay());
  }

  const servicioSel = datos?.servicios?.find((s) => s.id === servicioId);
  const rubroInfo = RUBROS.find((r) => r.key === datos?.negocio?.rubro);
  const branding = datos?.negocio?.branding || {};
  const colorMarca = branding.color;
  const estiloMarca = colorMarca ? { '--c-accent': colorMarca } : undefined;

  function reiniciar() {
    setConfirmada(null);
    setFecha(null);
    setSlot(null);
    setNombre('');
    setTelefono('');
    setRespuestas({});
    setError('');
  }

  async function confirmar(e) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const multi = extras.length > 0;
      const res = await fetch(
        multi
          ? `/api/publico/${negocioId}/reservar-multiple`
          : `/api/publico/${negocioId}/reservar`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            multi
              ? {
                  servicios: [servicioId, ...extras],
                  fecha,
                  hora: slot,
                  nombre,
                  telefono,
                }
              : {
                  servicioId,
                  fecha,
                  hora: slot,
                  nombre,
                  telefono,
                  senia: usarSenia && seniaMonto ? Number(seniaMonto.replace(',', '.')) : 0,
                  seniaMetodo: usarSenia && seniaMonto ? seniaMetodo : null,
                  respuestas: datos?.formulario
                    ? datos.formulario.preguntas
                        .filter((p) => respuestas[p.id] !== undefined && respuestas[p.id] !== '')
                        .map((p) => ({ preguntaId: p.id, valor: respuestas[p.id] }))
                    : [],
                }
          ),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo reservar el turno');
        setEnviando(false);
        return;
      }
      const serviciosElegidos = datos.servicios?.filter((s) =>
        [servicioId, ...extras].includes(s.id)
      ) || [];
      const precioTotal = serviciosElegidos.reduce((acc, s) => acc + Number(s.precio || 0), 0);
      setConfirmada({
        negocio: datos.negocio.nombre,
        servicio: multi
          ? serviciosElegidos.map((s) => s.nombre).join(' + ')
          : servicioSel.nombre,
        precio: multi ? formatPrecio(precioTotal) : formatPrecio(servicioSel.precio),
        fecha,
        hora: slot,
        vinculado: data.vinculadoCuenta,
        confirmarUrl: (data.tokenConfirmacion || data.turnos?.[0]?.tokenConfirmacion)
          ? `${window.location.origin}/confirmar/${
              data.tokenConfirmacion || data.turnos?.[0]?.tokenConfirmacion
            }`
          : null,
        senia: multi ? 0 : usarSenia && seniaMonto ? Number(seniaMonto.replace(',', '.')) : 0,
      });
      setEnviando(false);
    } catch {
      setError('Error de conexión');
      setEnviando(false);
    }
  }

  if (errorCarga) {
    return (
      <div className={styles.page}>
        <Link href="/reservar" className={styles.backHome}>← Volver a negocios</Link>
        <div className={styles.sinSlots}>{errorCarga}</div>
      </div>
    );
  }

  if (!datos) {
    return <div className={styles.page}>Cargando...</div>;
  }

  if (confirmada) {
    const f = new Date(`${confirmada.fecha}T12:00:00`);
    const dia = f.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    return (
      <div className={styles.page} style={estiloMarca}>
        <div className={styles.success}>
          <span className={styles.successEmoji}>🎉</span>
          <h1>¡Reserva confirmada!</h1>
          <p>
            Tu turno quedó reservado en <b>{confirmada.negocio}</b>. Te van a
            confirmar por teléfono o WhatsApp.
          </p>
          <div className={styles.successDatos}>
            <span><b>Servicio:</b> {confirmada.servicio}</span>
            <span><b>Día:</b> {dia}</span>
            <span><b>Hora:</b> {confirmada.hora}</span>
            <span><b>Precio:</b> {confirmada.precio}</span>
            {confirmada.senia > 0 && (
              <span><b>Seña:</b> {formatPrecio(confirmada.senia)}</span>
            )}
          </div>
          <div className={styles.successLinkBox}>
            <div className={styles.successLinkLabel}>Guardá este link para confirmar o cancelar tu turno:</div>
            <a href={confirmada.confirmarUrl} className={styles.successLink}>
              {confirmada.confirmarUrl}
            </a>
          </div>
          {!confirmada.vinculado && (
            <p>
              ¿Querés ver tus citas online? Creá una cuenta gratuita de cliente y vas a poder ver y
              cancelar tus reservas desde un solo lugar.
            </p>
          )}
          <div className={styles.successCtas}>
            <Link href={confirmada.vinculado ? '/cuenta' : '/registro?tipo=CLIENTE'} className={styles.submit}>
              {confirmada.vinculado ? 'Ver mis reservas' : 'Crear cuenta de cliente'}
            </Link>
            <button type="button" className={styles.backHome} onClick={reiniciar}>
              Hacer otra reserva
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page} style={estiloMarca}>
      <Link href="/reservar" className={styles.backHome}>← Volver a negocios</Link>

      <div className={styles.negocioHead}>
        {datos.negocio.logo ? (
          <img src={datos.negocio.logo} alt={datos.negocio.nombre} className={styles.negocioLogoImg} />
        ) : (
          <span className={styles.negocioLogo}>{rubroInfo?.emoji || '🏪'}</span>
        )}
        <div>
          <div className={styles.negocioNombre}>{datos.negocio.nombre}</div>
          <div className={styles.negocioRubro}>
            {rubroInfo?.label || datos.negocio.rubro}
            {branding.zona ? ` · ${branding.zona}` : ''}
          </div>
        </div>
      </div>

      {branding.sobreTexto && <p className={styles.negocioSobre}>{branding.sobreTexto}</p>}

      <form onSubmit={confirmar}>
        {/* Paso 1: servicio */}
        <section className={styles.step}>
          <div className={styles.stepNum}>
            <span className={styles.stepNumbadge}>1</span> Elegí el servicio
          </div>
          <div className={styles.servicios}>
            {datos.servicios.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`${styles.servicioBtn} ${servicioId === s.id ? styles.servicioBtnActive : ''}`}
                onClick={() => {
                  setServicioId(s.id);
                  setExtras([]);
                  setFecha(null);
                  setSlot(null);
                }}
              >
                <span className={styles.servicioInfo}>
                  <span className={styles.servicioNombre}>{s.nombre}</span>
                  {s.descripcion && <span className={styles.servicioDesc}>{s.descripcion}</span>}
                </span>
                <span className={styles.servicioSide}>
                  <span className={styles.servicioPrecio}>{formatPrecio(s.precio)}</span>
                  <span className={styles.servicioDuracion}>{s.duracion} min</span>
                </span>
              </button>
            ))}
          </div>

          {servicioId && datos.servicios.length > 1 && (
            <div className={styles.extras}>
              <p className={styles.extrasTitulo}>¿Sumás otro servicio seguido?</p>
              <div className={styles.extrasLista}>
                {datos.servicios
                  .filter((s) => s.id !== servicioId)
                  .map((s) => {
                    const activo = extras.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        aria-pressed={activo}
                        className={`${styles.extraChip} ${activo ? styles.extraChipActive : ''}`}
                        onClick={() => {
                          setExtras((prev) =>
                            prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                          );
                          setSlot(null);
                        }}
                      >
                        {s.nombre} · +{s.duracion} min
                      </button>
                    );
                  })}
              </div>
              {extras.length > 0 && (
                <p className={styles.extrasResumen}>
                  Total: {datos.servicios.filter((s) => [servicioId, ...extras].includes(s.id)).reduce(
                    (acc, s) => acc + Number(s.duracion || 0),
                    0
                  )}{' '}
                  min
                </p>
              )}
            </div>
          )}
        </section>
        <section className={styles.step}>
          <div className={styles.stepNum}>
            <span className={styles.stepNumbadge}>2</span> Elegí el día
          </div>
          <div className={styles.dias}>
            {dias.map((d) => {
              const habilitado = diaHabilitado(d.fecha);
              const activo = fecha === d.fecha;
              return (
                <button
                  key={d.fecha}
                  type="button"
                  className={`${styles.diaBtn} ${activo ? styles.diaBtnActive : ''}`}
                  disabled={!habilitado}
                  onClick={() => {
                    setFecha(d.fecha);
                    setSlot(null);
                  }}
                  aria-pressed={activo}
                >
                  <span className={styles.diaSemana}>{d.etiqueta}</span>
                  <span className={styles.diaNumero}>{d.dia}</span>
                  {!habilitado && <span className={styles.diaCerrado}>Cerrado</span>}
                </button>
              );
            })}
          </div>
        </section>

        {/* Paso 3: hora */}
        <section className={styles.step}>
          <div className={styles.stepNum}>
            <span className={styles.stepNumbadge}>3</span> Elegí la hora
          </div>
          {!fecha ? (
            <div className={styles.sinSlots}>Primero elegí un día.</div>
          ) : cargandoSlots ? (
            <div className={styles.sinSlots}>Buscando horarios...</div>
          ) : slots.length === 0 ? (
            <div className={styles.sinSlots}>
              No hay horarios disponibles ese día para ese servicio. Probá con otro día.
            </div>
          ) : (
            <div className={styles.slots}>
              {slots.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`${styles.slotBtn} ${slot === h ? styles.slotBtnActive : ''}`}
                  onClick={() => setSlot(h)}
                  aria-pressed={slot === h}
                >
                  {h}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Paso 4: datos */}
        <section className={styles.step}>
          <div className={styles.stepNum}>
            <span className={styles.stepNumbadge}>4</span> Tus datos
          </div>
          {servicioSel && fecha && slot ? (
            <div className={styles.resumen}>
              <b>{servicioSel.nombre}</b> · {formatPrecio(servicioSel.precio)} · {new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })} a las <b>{slot}</b>
            </div>
          ) : (
            <div className={styles.sinSlots}>
              Completá los pasos anteriores para confirmar la reserva.
            </div>
          )}

          <div className={styles.form} hidden={!(servicioSel && fecha && slot)}>
            <label className={styles.label}>
              Tu nombre
              <input
                className={styles.input}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Juana"
                required
                minLength={2}
              />
            </label>
            <label className={styles.label}>
              Teléfono (para confirmarte)
              <input
                type="tel"
                className={styles.input}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: 11 5555 5555"
                required
                inputMode="tel"
              />
            </label>

            {datos?.formulario?.preguntas?.length > 0 && extras.length === 0 && (
              <div className={styles.preguntasBox}>
                <div className={styles.preguntasTitulo}>
                  {datos.formulario.nombre || 'Cuestionario previo'}
                </div>
                <p className={styles.preguntasHint}>El negocio te pide estos datos antes del turno.</p>
                {datos.formulario.preguntas.map((p) => (
                  <label key={p.id} className={styles.label}>
                    {p.texto}
                    {!p.obligatoria && <span className={styles.preguntaOpcional}> (opcional)</span>}
                    {p.tipo === 'TEXTO' && (
                      <input
                        className={styles.input}
                        value={respuestas[p.id] || ''}
                        onChange={(e) => setRespuestas({ ...respuestas, [p.id]: e.target.value })}
                        placeholder="Escribí tu respuesta"
                        required={p.obligatoria}
                      />
                    )}
                    {p.tipo === 'SELECT' && (
                      <select
                        className={styles.input}
                        value={respuestas[p.id] || ''}
                        onChange={(e) => setRespuestas({ ...respuestas, [p.id]: e.target.value })}
                        required={p.obligatoria}
                      >
                        <option value="" disabled>Elegí una opción...</option>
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
                            className={`${styles.siNoBtn} ${respuestas[p.id] === op ? styles.siNoBtnActive : ''}`}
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

            {extras.length === 0 ? (
              <label className={styles.señaCheck}>
                <input
                  type="checkbox"
                  checked={usarSenia}
                  onChange={(e) => setUsarSenia(e.target.checked)}
                />
                <span>Dejar una seña para asegurar el turno</span>
              </label>
            ) : (
              <p className={styles.notaMulti}>
                Las reservas con varios servicios se confirman sin seña y sin el cuestionario.
              </p>
            )}

            {usarSenia && (
              <div className={styles.señaFila}>
                <label className={styles.label}>
                  Seña
                  <input
                    type="number"
                    className={styles.input}
                    value={seniaMonto}
                    onChange={(e) => setSeniaMonto(e.target.value)}
                    placeholder="Ej: 5000"
                    min={1}
                    max={servicioSel.precio}
                    inputMode="decimal"
                    required
                  />
                </label>
                <label className={styles.label}>
                  Metodo
                  <select
                    className={styles.input}
                    value={seniaMetodo}
                    onChange={(e) => setSeniaMetodo(e.target.value)}
                  >
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="TRANSFERENCIA">Transferencia</option>
                    <option value="MERCADO_PAGO">Mercado Pago</option>
                    <option value="TARJETA">Tarjeta</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </label>
              </div>
            )}

            {datos?.cancelaciones?.sePierdeSenia && (
              <p className={styles.aviso}>
                <Icono nombre="alert" size={14} /> Las cancelaciones con menos de{' '}
                {Number(datos.cancelaciones.horasLimite) || 6}h de anticipación pierden la seña pagada.
              </p>
            )}

            {error && <div className={styles.error}>{error}</div>}

            <button type="submit" className={styles.submit} disabled={enviando}>
              {enviando ? 'Confirmando...' : 'Confirmar reserva'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}