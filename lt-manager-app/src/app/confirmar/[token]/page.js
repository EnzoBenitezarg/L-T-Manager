'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Icono from '@/components/ui/Icono';
import styles from './confirmar.module.css';

export default function ConfirmarTurno() {
  const params = useParams();

  const [turno, setTurno] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [resuelto, setResuelto] = useState(null);
  const [editorCancel, setEditorCancel] = useState(false);
  const [telefonoCheck, setTelefonoCheck] = useState('');
  const [editorReagendar, setEditorReagendar] = useState(false);
  const [fechaIngreso, setFechaIngreso] = useState('');
  const [slotDia, setSlotDia] = useState([]);
  const [slotSel, setSlotSel] = useState('');
  const [cargandoSlots, setCargandoSlots] = useState(false);
  const [errorRg, setErrorRg] = useState('');

  const token = params?.token;

  useEffect(() => {
    if (!token) return;
    let activo = true;
    fetch(`/api/confirmar/${token}`)
      .then(async (r) => {
        const d = await r.json();
        if (!activo) return;
        if (!r.ok) {
          setError(d.error || 'No se pudo cargar el turno');
          setCargando(false);
          return;
        }
        setTurno(d.turno);
        setCargando(false);
      })
      .catch(() => {
        if (activo) { setError('Error de conexión'); setCargando(false); }
      });
    return () => { activo = false; };
  }, [token]);

  const accion = async (tipo) => {
    if (tipo === 'cancelar' && !editorCancel) { setEditorCancel(true); return; }
    setProcesando(true);
    try {
      const r = await fetch(`/api/confirmar/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: tipo, telefono: tipo === 'cancelar' ? telefonoCheck : undefined }),
      });
      const d = await r.json();
      if (!r.ok) {
        setError(d.error || 'No se pudo procesar');
        setProcesando(false);
        return;
      }
      setTurno((t) => ({ ...t, confirmado: tipo === 'confirmar' ? true : t.confirmado, estado: tipo === 'cancelar' ? 'CANCELADO' : t.estado }));
      setResuelto(tipo);
      setProcesando(false);
    } catch {
      setError('Error de conexión');
      setProcesando(false);
    }
  };

  const fecha = turno ? new Date(turno.fecha) : null;
  const dia = fecha ? fecha.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const hora = fecha ? fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : '';
  const hoy = new Date().toLocaleDateString('en-CA');

  const abrirReagendar = () => {
    setFechaIngreso(hoy);
    setSlotDia([]);
    setSlotSel('');
    setErrorRg('');
    setEditorReagendar(true);
  };

  const buscarSlots = async () => {
    if (!fechaIngreso) { setErrorRg('Elegí un día'); return; }
    setCargandoSlots(true);
    setSlotDia([]);
    setSlotSel('');
    setErrorRg('');
    try {
      const r = await fetch(`/api/confirmar/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'reagendar', etapa: 'slots', fecha: fechaIngreso }),
      });
      const d = await r.json();
      if (!r.ok) { setErrorRg(d.error || 'No se pudieron cargar los horarios'); setCargandoSlots(false); return; }
      setSlotDia(d.slots || []);
      setCargandoSlots(false);
    } catch {
      setErrorRg('Error de conexión');
      setCargandoSlots(false);
    }
  };

  const confirmarReagendar = async () => {
    if (!slotSel) { setErrorRg('Elegí una hora'); return; }
    setProcesando(true);
    setErrorRg('');
    try {
      const r = await fetch(`/api/confirmar/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: 'reagendar', etapa: 'confirmar', nuevaFecha: `${fechaIngreso}T${slotSel}` }),
      });
      const d = await r.json();
      if (!r.ok) { setErrorRg(d.error || 'No se pudo reagendar'); setProcesando(false); return; }
      setTurno((t) => ({ ...t, fecha: d.nuevaFecha }));
      setResuelto('reagendar');
      setProcesando(false);
    } catch {
      setErrorRg('Error de conexión');
      setProcesando(false);
    }
  };

  if (cargando) return <div className={styles.page}><div className={styles.card}>Cargando...</div></div>;

  if (error && !turno) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="link" size={34} /></span>
          <h1>Link inválido</h1>
          <p>{error}</p>
          <Link href="/reservar" className={styles.btn}>Buscar negocios</Link>
        </div>
      </div>
    );
  }

  if (resuelto === 'cancelar') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="calendar" size={34} /></span>
          <h1>Turno cancelado</h1>
          <p>Tu turno en <b>{turno.negocio}</b> fue cancelado. Si querés volver a reservar, entrá a la página del negocio.</p>
          <Link href="/reservar" className={styles.btn}>Reservar de nuevo</Link>
        </div>
      </div>
    );
  }

  if (resuelto === 'confirmar') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="check" size={34} /></span>
          <h1>Turno confirmado</h1>
          <p>¡Gracias <b>{turno.cliente}</b>! Te esperamos en <b>{turno.negocio}</b>.</p>
          <div className={styles.datos}>
            <span><b>Servicio:</b> {turno.servicio}</span>
            <span><b>Día:</b> {dia}</span>
            <span><b>Hora:</b> {hora}</span>
          </div>
          <Link href="/reservar" className={styles.btn}>Volver a B&T Manager</Link>
        </div>
      </div>
    );
  }

  if (resuelto === 'reagendar') {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <span className={styles.emoji}><Icono nombre="calendar" size={34} /></span>
          <h1>Turno reagendado</h1>
          <p>¡Listo <b>{turno.cliente}</b>! Tu turno en <b>{turno.negocio}</b> quedó así:</p>
          <div className={styles.datos}>
            <span><b>Servicio:</b> {turno.servicio}</span>
            <span><b>Día:</b> {dia}</span>
            <span><b>Hora:</b> {hora}</span>
          </div>
          <Link href="/reservar" className={styles.btn}>Volver a B&T Manager</Link>
        </div>
      </div>
    );
  }

  const cancelado = turno.estado === 'CANCELADO' || turno.estado === 'NO_SHOW' || turno.estado === 'COMPLETADO';

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <span className={styles.emoji}><Icono nombre="calendar" size={34} /></span>
        <h1>{turno.negocio}</h1>
        {cancelado ? (
          <p>Este turno ya fue {turno.estado === 'COMPLETADO' ? 'atendido' : 'cancelado'}. Si necesitás ayuda, escribile al negocio.</p>
        ) : (
          <>
            <p>Hola <b>{turno.cliente}</b>! Tenés un turno reservado:</p>
            <div className={styles.datos}>
              <span><b>Servicio:</b> {turno.servicio}</span>
              <span><b>Día:</b> {dia}</span>
              <span><b>Hora:</b> {hora}</span>
              <span><b>Precio:</b> ${Number(turno.precio || 0).toLocaleString('es-AR')}</span>
              {turno.senia > 0 && <span><b>Seña pagada:</b> ${Number(turno.senia).toLocaleString('es-AR')}</span>}
            </div>
            {turno.confirmado ? (
              <>
                <p className={styles.ok}>Vas a asistir. ¡Te esperamos!</p>
                {editorReagendar ? (
                  <div className={styles.botones}>
                    <label htmlFor="fechaNueva" className={styles.rotulo}>Elegí el nuevo día:</label>
                    <input
                      id="fechaNueva"
                      type="date"
                      className={styles.input}
                      min={hoy}
                      value={fechaIngreso}
                      onChange={(e) => setFechaIngreso(e.target.value)}
                      disabled={procesando || cargandoSlots}
                    />
                    <button className={styles.btn} onClick={buscarSlots} disabled={procesando || cargandoSlots || !fechaIngreso}>
                      {cargandoSlots ? 'Buscando...' : 'Ver horarios disponibles'}
                    </button>
                    {slotDia.length > 0 && (
                      <>
                        <label className={styles.rotulo}>Elegí la hora:</label>
                        <div className={styles.slots}>
                          {slotDia.map((s) => (
                            <button key={s} className={slotSel === s ? styles.slotSel : styles.slot} onClick={() => setSlotSel(s)} disabled={procesando}>
                              {s}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {slotDia.length === 0 && !cargandoSlots && fechaIngreso && (
                      <p className={styles.hint}>Ese día no tiene horarios libres. Probá con otro.</p>
                    )}
                    {errorRg && <p className={styles.error} role="alert">{errorRg}</p>}
                    <button className={styles.btn} onClick={confirmarReagendar} disabled={procesando || !slotSel}>
                      {procesando ? '...' : 'Confirmar nuevo turno'}
                    </button>
                    <button className={styles.btnSecundario} onClick={() => { setEditorReagendar(false); setErrorRg(''); }} disabled={procesando}>
                      Volver
                    </button>
                  </div>
                ) : (
                  <div className={styles.botones}>
                    {error && <p className={styles.error} role="alert">{error}</p>}
                    <button className={styles.btnTercero} onClick={abrirReagendar} disabled={procesando}>
                      Reagendar
                    </button>
                  </div>
                )}
              </>
            ) : editorCancel ? (
              <div className={styles.botones}>
                <label htmlFor="telefonoCheck" className={styles.rotulo}>Para cancelar, escribí los últimos 4 dígitos del teléfono con el que reservaste:</label>
                <input
                  id="telefonoCheck"
                  className={styles.input}
                  type="tel"
                  inputMode="numeric"
                  maxLength={4}
                  value={telefonoCheck}
                  onChange={(e) => setTelefonoCheck(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  disabled={procesando}
                  placeholder="Ej: 1234"
                />
                {error && <p className={styles.error} role="alert">{error}</p>}
                <button className={styles.btn} onClick={() => accion('cancelar')} disabled={procesando || telefonoCheck.length < 4}>
                  {procesando ? '...' : 'Confirmar cancelación'}
                </button>
                <button className={styles.btnSecundario} onClick={() => { setEditorCancel(false); setTelefonoCheck(''); setError(''); }} disabled={procesando}>
                  Volver
                </button>
              </div>
            ) : editorReagendar ? (
              <div className={styles.botones}>
                <label htmlFor="fechaNueva" className={styles.rotulo}>Elegí el nuevo día:</label>
                <input
                  id="fechaNueva"
                  type="date"
                  className={styles.input}
                  min={hoy}
                  value={fechaIngreso}
                  onChange={(e) => setFechaIngreso(e.target.value)}
                  disabled={procesando || cargandoSlots}
                />
                <button className={styles.btn} onClick={buscarSlots} disabled={procesando || cargandoSlots || !fechaIngreso}>
                  {cargandoSlots ? 'Buscando...' : 'Ver horarios disponibles'}
                </button>
                {slotDia.length > 0 && (
                  <>
                    <label className={styles.rotulo}>Elegí la hora:</label>
                    <div className={styles.slots}>
                      {slotDia.map((s) => (
                        <button key={s} className={slotSel === s ? styles.slotSel : styles.slot} onClick={() => setSlotSel(s)} disabled={procesando}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {slotDia.length === 0 && !cargandoSlots && fechaIngreso && (
                  <p className={styles.hint}>Ese día no tiene horarios libres. Probá con otro.</p>
                )}
                {errorRg && <p className={styles.error} role="alert">{errorRg}</p>}
                <button className={styles.btn} onClick={confirmarReagendar} disabled={procesando || !slotSel}>
                  {procesando ? '...' : 'Confirmar nuevo turno'}
                </button>
                <button className={styles.btnSecundario} onClick={() => { setEditorReagendar(false); setErrorRg(''); }} disabled={procesando}>
                  Volver
                </button>
              </div>
            ) : (
              <div className={styles.botones}>
                {error && <p className={styles.error} role="alert">{error}</p>}
                <button className={styles.btn} onClick={() => accion('confirmar')} disabled={procesando}>
                  {procesando ? '...' : '✓ Voy a asistir'}
                </button>
                <button className={styles.btnSecundario} onClick={() => accion('cancelar')} disabled={procesando}>
                  Cancelar turno
                </button>
              </div>
            )}
          </>
        )}
        <Link href="/reservar" className={styles.linkVolver}>← Volver a B&T Manager</Link>
      </div>
    </div>
  );
}