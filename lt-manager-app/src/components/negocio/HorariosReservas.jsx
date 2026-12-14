'use client';

import { useEffect, useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import Icono from '@/components/ui/Icono';
import QRReserva from '@/components/negocio/QRReserva';
import { toast } from '@/lib/toast';
import { confirmar } from '@/lib/confirmar';
import {
  INTERVALOS,
  MARGENES,
  ANTICIPACIONES,
  DIAS_MAXIMOS,
  PORCENTAJES_SENIA,
  tramosDelDia,
  textoTramos,
  aMin,
} from '@/lib/disponibilidad';
import styles from './HorariosReservas.module.css';

// Lunes primero: así piensa la semana un negocio.
const SEMANA = [
  { dia: 1, nombre: 'Lunes' },
  { dia: 2, nombre: 'Martes' },
  { dia: 3, nombre: 'Miércoles' },
  { dia: 4, nombre: 'Jueves' },
  { dia: 5, nombre: 'Viernes' },
  { dia: 6, nombre: 'Sábado' },
  { dia: 0, nombre: 'Domingo' },
];

const ATAJOS = [
  { id: 'lv', nombre: 'Lunes a viernes, 9 a 18', dias: [1, 2, 3, 4, 5], desde: '09:00', hasta: '18:00' },
  { id: 'ls', nombre: 'Lunes a sábado, 9 a 20', dias: [1, 2, 3, 4, 5, 6], desde: '09:00', hasta: '20:00' },
  { id: 'corte', nombre: 'Con corte: 9 a 13 y 16 a 20', dias: [1, 2, 3, 4, 5, 6], desde: '09:00', hasta: '20:00', pausa: { desde: '13:00', hasta: '16:00' } },
];

const minutos = (m) => (m === 0 ? 'Sin descanso' : `${m} minutos`);
const anticipacion = (m) => {
  if (m === 0) return 'Sin mínimo';
  if (m < 60) return `${m} minutos antes`;
  if (m < 1440) return `${m / 60} ${m === 60 ? 'hora' : 'horas'} antes`;
  return `${m / 1440} ${m === 1440 ? 'día' : 'días'} antes`;
};

function armarBorrador(datos) {
  const horarios = SEMANA.map(({ dia }) => {
    const h = datos.horarios.find((x) => x.diaSemana === dia);
    // Sin horarios cargados: se propone lunes a sábado de 9 a 20 (igual que lo que ve el cliente hoy).
    if (!datos.horarios.length) return { diaSemana: dia, abierto: dia !== 0, apertura: '09:00', cierre: '20:00' };
    return {
      diaSemana: dia,
      abierto: !!h?.abierto,
      apertura: h?.apertura || '09:00',
      cierre: h?.cierre || '20:00',
    };
  });
  return { publico: !!datos.publico, horarios, reglas: datos.reglas };
}

function Interruptor({ activo, onChange, etiqueta, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={disabled}
      className={`${styles.switch} ${activo ? styles.switchOn : ''}`}
      onClick={() => onChange(!activo)}
    >
      <span className={styles.switchKnob} />
    </button>
  );
}

function Opcion({ titulo, ayuda, children }) {
  return (
    <label className={styles.opcion}>
      <span className={styles.opcionTexto}>
        <span className={styles.opcionTitulo}>{titulo}</span>
        {ayuda && <span className={styles.opcionAyuda}>{ayuda}</span>}
      </span>
      {children}
    </label>
  );
}

export default function HorariosReservas() {
  const [datos, setDatos] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [verQr, setVerQr] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let activo = true;
    fetch('/api/reservas')
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!activo) return;
        if (!ok) return setError(d.error || 'No se pudieron cargar los horarios');
        setDatos(d);
        setBorrador(armarBorrador(d));
      })
      .catch(() => activo && setError('Error de conexión'));
    return () => {
      activo = false;
    };
  }, []);

  const original = useMemo(() => (datos ? JSON.stringify(armarBorrador(datos)) : ''), [datos]);
  const hayCambios = !!borrador && JSON.stringify(borrador) !== original;
  const editable = !!datos?.puedeEditar;

  // Avisar antes de salir con cambios sin guardar.
  useEffect(() => {
    if (!hayCambios) return undefined;
    const aviso = (e) => e.preventDefault();
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [hayCambios]);

  if (error && !datos) return <div className={styles.vacio}>{error}</div>;
  if (!borrador) return <div className={styles.vacio}>Cargando horarios...</div>;

  const { reglas } = borrador;
  const setReglas = (cambio) => setBorrador((b) => ({ ...b, reglas: { ...b.reglas, ...cambio } }));
  const setDia = (dia, cambio) =>
    setBorrador((b) => ({ ...b, horarios: b.horarios.map((h) => (h.diaSemana === dia ? { ...h, ...cambio } : h)) }));
  const setPausa = (dia, pausa) =>
    setBorrador((b) => {
      const pausas = { ...b.reglas.pausas };
      if (pausa) pausas[dia] = pausa;
      else delete pausas[dia];
      return { ...b, reglas: { ...b.reglas, pausas } };
    });

  function aplicarAtajo(a) {
    setBorrador((b) => {
      const pausas = {};
      const horarios = b.horarios.map((h) => {
        const abierto = a.dias.includes(h.diaSemana);
        if (abierto && a.pausa) pausas[h.diaSemana] = a.pausa;
        return { ...h, abierto, apertura: a.desde, cierre: a.hasta };
      });
      return { ...b, horarios, reglas: { ...b.reglas, pausas } };
    });
  }

  function copiarLunes() {
    const lunes = borrador.horarios.find((h) => h.diaSemana === 1);
    const pausa = reglas.pausas[1];
    setBorrador((b) => {
      const pausas = { ...b.reglas.pausas };
      const horarios = b.horarios.map((h) => {
        if (!h.abierto || h.diaSemana === 1) return h;
        if (pausa) pausas[h.diaSemana] = pausa;
        else delete pausas[h.diaSemana];
        return { ...h, apertura: lunes.apertura, cierre: lunes.cierre };
      });
      return { ...b, horarios, reglas: { ...b.reglas, pausas } };
    });
  }

  // Errores que se ven al lado del día, antes de guardar.
  function problemaDelDia(h) {
    if (!h.abierto) return '';
    const a = aMin(h.apertura);
    const c = aMin(h.cierre);
    if (a == null || c == null || c <= a) return 'El cierre tiene que ser después de la apertura.';
    const p = reglas.pausas[h.diaSemana];
    if (p && (aMin(p.desde) <= a || aMin(p.hasta) >= c || aMin(p.hasta) <= aMin(p.desde))) {
      return 'La pausa tiene que quedar dentro del horario.';
    }
    return '';
  }
  const conProblemas = borrador.horarios.some((h) => problemaDelDia(h));
  const ningunDia = !borrador.horarios.some((h) => h.abierto);

  const profesionalesOnline = reglas.profesionales ?? datos.miembros.map((m) => m.id);
  const toggleProfesional = (id) => {
    const set = new Set(profesionalesOnline);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    const lista = datos.miembros.map((m) => m.id).filter((x) => set.has(x));
    setReglas({ profesionales: lista.length === datos.miembros.length ? null : lista });
  };

  async function guardar() {
    if (conProblemas) return toast.error('Hay un día con el horario mal cargado. Está marcado en rojo.');
    if (ningunDia && borrador.publico) {
      const ok = await confirmar('¿Guardar sin días abiertos?', {
        boton: 'Guardar igual',
        detalle: 'Tus clientes no van a poder reservar ningún día.',
      });
      if (!ok) return;
    }
    setGuardando(true);
    try {
      const res = await fetch('/api/reservas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(borrador),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || 'No se pudieron guardar los horarios');
        return;
      }
      setDatos(d);
      setBorrador(armarBorrador(d));
      toast.success('Horarios guardados. Tus clientes ya ven los cambios.');
    } catch {
      toast.error('Error de conexión. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  const link = typeof window !== 'undefined' ? `${window.location.origin}/reservar/${datos.negocioId}` : '';
  const semanaCliente = SEMANA.map(({ dia, nombre }) => {
    const h = borrador.horarios.find((x) => x.diaSemana === dia);
    return { nombre, texto: textoTramos(tramosDelDia([h], reglas, dia)) };
  });

  return (
    <div className={styles.raiz}>
      {!editable && (
        <div className={styles.soloLectura} role="note">
          <Icono nombre="lock" size={16} />
          <span>Solo el dueño puede cambiar los horarios y las reglas para reservar. Vos los podés ver.</span>
        </div>
      )}

      <fieldset className={styles.campos} disabled={!editable}>
        {/* 1. Página de reservas */}
        <section className={styles.bloque}>
          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <h2 className={styles.titulo}>Reservas online</h2>
              <p className={styles.ayuda}>
                {borrador.publico
                  ? 'Tus clientes reservan solos desde el link, en los horarios de abajo.'
                  : 'Apagadas. Prendelas para que tus clientes reserven solos, sin llamarte.'}
              </p>
            </div>
            <Interruptor
              activo={borrador.publico}
              etiqueta="Reservas online"
              onChange={(v) => setBorrador((b) => ({ ...b, publico: v }))}
            />
          </div>
          {datos.publico && (
            <div className={styles.link}>
              <code className={styles.linkTexto}>{link.replace(/^https?:\/\//, '')}</code>
              <div className={styles.linkAcciones}>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    navigator.clipboard.writeText(link);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 1800);
                  }}
                >
                  <Icono nombre={copiado ? 'check' : 'copy'} size={16} /> {copiado ? 'Copiado' : 'Copiar link'}
                </Button>
                <a className={styles.linkBoton} href={link} target="_blank" rel="noreferrer">
                  <Icono nombre="eye" size={16} /> Ver como cliente
                </a>
                <Button type="button" size="sm" variant="ghost" onClick={() => setVerQr((v) => !v)} aria-expanded={verQr}>
                  {verQr ? 'Ocultar QR' : 'QR para el local'}
                </Button>
              </div>
              {verQr && <QRReserva />}
            </div>
          )}
        </section>

        {/* 2. Horario de atención */}
        <section className={styles.bloque}>
          <h2 className={styles.titulo}>¿Cuándo atendés?</h2>
          <p className={styles.ayuda}>Fuera de este horario nadie puede reservar, ni desde el link ni desde el panel.</p>

          <div className={styles.atajos} aria-label="Cargar un horario común">
            <span className={styles.atajosTitulo}>Cargar rápido:</span>
            {ATAJOS.map((a) => (
              <button key={a.id} type="button" className={styles.atajo} onClick={() => aplicarAtajo(a)}>
                {a.nombre}
              </button>
            ))}
          </div>

          <ul className={styles.semana}>
            {borrador.horarios.map((h) => {
              const { nombre } = SEMANA.find((s) => s.dia === h.diaSemana);
              const pausa = reglas.pausas[h.diaSemana];
              const problema = problemaDelDia(h);
              return (
                <li key={h.diaSemana} className={`${styles.dia} ${h.abierto ? '' : styles.diaCerrado} ${problema ? styles.diaMal : ''}`}>
                  <div className={styles.diaCabeza}>
                    <Interruptor
                      activo={h.abierto}
                      etiqueta={`${nombre}: ${h.abierto ? 'abierto' : 'cerrado'}`}
                      onChange={(v) => setDia(h.diaSemana, { abierto: v })}
                    />
                    <span className={styles.diaNombre}>{nombre}</span>
                  </div>
                  {h.abierto ? (
                    <div className={styles.diaHoras}>
                      <span className={styles.rango}>
                        <input type="time" step={300} className={styles.hora} value={h.apertura} aria-label={`${nombre}, abre`} onChange={(e) => setDia(h.diaSemana, { apertura: e.target.value })} />
                        <span className={styles.a}>a</span>
                        <input type="time" step={300} className={styles.hora} value={h.cierre} aria-label={`${nombre}, cierra`} onChange={(e) => setDia(h.diaSemana, { cierre: e.target.value })} />
                      </span>
                      {pausa ? (
                        <span className={styles.rango}>
                          <span className={styles.pausaEtiqueta}>Pausa</span>
                          <input type="time" step={300} className={styles.hora} value={pausa.desde} aria-label={`${nombre}, empieza la pausa`} onChange={(e) => setPausa(h.diaSemana, { ...pausa, desde: e.target.value })} />
                          <span className={styles.a}>a</span>
                          <input type="time" step={300} className={styles.hora} value={pausa.hasta} aria-label={`${nombre}, termina la pausa`} onChange={(e) => setPausa(h.diaSemana, { ...pausa, hasta: e.target.value })} />
                          <button type="button" className={styles.quitar} aria-label={`Quitar la pausa del ${nombre}`} onClick={() => setPausa(h.diaSemana, null)}>
                            <Icono nombre="x" size={16} />
                          </button>
                        </span>
                      ) : (
                        <button type="button" className={styles.agregarPausa} onClick={() => setPausa(h.diaSemana, { desde: '13:00', hasta: '14:00' })}>
                          <Icono nombre="plus" size={14} /> Pausa
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className={styles.cerradoTexto}>Cerrado</span>
                  )}
                  {problema && <p className={styles.problema}>{problema}</p>}
                </li>
              );
            })}
          </ul>
          <button type="button" className={styles.copiar} onClick={copiarLunes}>
            <Icono nombre="copy" size={14} /> Copiar el horario del lunes a los otros días abiertos
          </button>
        </section>

        {/* 3. Reglas */}
        <section className={styles.bloque}>
          <h2 className={styles.titulo}>Reglas para reservar</h2>
          <p className={styles.ayuda}>Valen para el link de reservas. Desde el panel podés anotar turnos igual.</p>
          <div className={styles.opciones}>
            <Opcion titulo="Ofrecer turnos cada" ayuda="Si un servicio dura 40 minutos, el siguiente arranca justo cuando termina.">
              <select className={styles.select} value={reglas.intervalo} onChange={(e) => setReglas({ intervalo: Number(e.target.value) })}>
                {INTERVALOS.map((v) => <option key={v} value={v}>{v} minutos</option>)}
              </select>
            </Opcion>
            <Opcion titulo="Descanso entre turnos" ayuda="Para limpiar, ordenar o tomar algo.">
              <select className={styles.select} value={reglas.margen} onChange={(e) => setReglas({ margen: Number(e.target.value) })}>
                {MARGENES.map((v) => <option key={v} value={v}>{minutos(v)}</option>)}
              </select>
            </Opcion>
            <Opcion titulo="Reservar como mínimo" ayuda="Para que no te caiga un turno a los cinco minutos.">
              <select className={styles.select} value={reglas.anticipacionMin} onChange={(e) => setReglas({ anticipacionMin: Number(e.target.value) })}>
                {ANTICIPACIONES.map((v) => <option key={v} value={v}>{anticipacion(v)}</option>)}
              </select>
            </Opcion>
            <Opcion titulo="Reservar hasta" ayuda="Cuántos días adelante se ve la agenda.">
              <select className={styles.select} value={reglas.diasMax} onChange={(e) => setReglas({ diasMax: Number(e.target.value) })}>
                {DIAS_MAXIMOS.map((v) => <option key={v} value={v}>{v} días adelante</option>)}
              </select>
            </Opcion>
          </div>
        </section>

        {/* 4. Quién atiende */}
        {datos.miembros.length > 0 && (
          <section className={styles.bloque}>
            <h2 className={styles.titulo}>¿Quién recibe reservas?</h2>
            <p className={styles.ayuda}>
              Si dos personas atienden a la vez, se pueden reservar dos turnos a la misma hora.
            </p>
            <ul className={styles.equipo}>
              {datos.miembros.map((m) => (
                <li key={m.id}>
                  <label className={styles.persona}>
                    <input type="checkbox" checked={profesionalesOnline.includes(m.id)} onChange={() => toggleProfesional(m.id)} />
                    <span className={styles.puntoColor} style={{ background: m.color }} aria-hidden="true" />
                    <span>{m.nombre}</span>
                  </label>
                </li>
              ))}
            </ul>
            {profesionalesOnline.length === 0 && (
              <p className={styles.problema}>Nadie recibe reservas: tus clientes no van a ver horarios.</p>
            )}
            {datos.miembros.length > 1 && (
              <div className={styles.fila}>
                <div className={styles.filaTexto}>
                  <span className={styles.opcionTitulo}>Que el cliente elija con quién</span>
                  <span className={styles.opcionAyuda}>Si no elige, el turno va a quien tenga menos ese día.</span>
                </div>
                <Interruptor activo={reglas.elegirProfesional} etiqueta="Que el cliente elija con quién" onChange={(v) => setReglas({ elegirProfesional: v })} />
              </div>
            )}
          </section>
        )}

        {/* 5. Seña y mensaje */}
        <section className={styles.bloque}>
          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <h2 className={styles.titulo}>Pedir seña</h2>
              <p className={styles.ayuda}>
                El cliente puede dejar seña al reservar. Si no la confirmás en 1 hora desde Turnos, el horario se libera solo.
              </p>
            </div>
            <Interruptor activo={reglas.senia.activa} etiqueta="Pedir seña" onChange={(v) => setReglas({ senia: { ...reglas.senia, activa: v } })} />
          </div>
          {reglas.senia.activa && (
            <div className={styles.opciones}>
              <Opcion titulo="Porcentaje del precio">
                <select className={styles.select} value={reglas.senia.porcentaje} onChange={(e) => setReglas({ senia: { ...reglas.senia, porcentaje: Number(e.target.value) } })}>
                  {PORCENTAJES_SENIA.map((v) => <option key={v} value={v}>{v}%</option>)}
                </select>
              </Opcion>
            </div>
          )}

          <label className={styles.mensaje}>
            <span className={styles.opcionTitulo}>Mensaje para tus clientes</span>
            <span className={styles.opcionAyuda}>Lo leen antes de confirmar. Ejemplo: &quot;Llegá 5 minutos antes. Tocá timbre 2.&quot;</span>
            <textarea
              className={styles.textarea}
              rows={2}
              maxLength={240}
              value={reglas.mensaje}
              onChange={(e) => setReglas({ mensaje: e.target.value })}
              placeholder="Opcional"
            />
          </label>
        </section>

        {/* 6. Vista del cliente */}
        <section className={`${styles.bloque} ${styles.vista}`}>
          <h2 className={styles.titulo}>Así lo ve tu cliente</h2>
          <dl className={styles.vistaSemana}>
            {semanaCliente.map((d) => (
              <div key={d.nombre} className={styles.vistaDia}>
                <dt>{d.nombre}</dt>
                <dd className={d.texto === 'cerrado' ? styles.vistaCerrado : ''}>{d.texto === 'cerrado' ? 'Cerrado' : d.texto}</dd>
              </div>
            ))}
          </dl>
        </section>
      </fieldset>

      {editable && hayCambios && (
        <div className={styles.barra} role="region" aria-label="Cambios sin guardar">
          <span className={styles.barraTexto}>Tenés cambios sin guardar</span>
          <div className={styles.barraAcciones}>
            <Button type="button" size="sm" variant="ghost" onClick={() => setBorrador(armarBorrador(datos))} disabled={guardando}>
              Descartar
            </Button>
            <Button type="button" size="sm" onClick={guardar} disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
