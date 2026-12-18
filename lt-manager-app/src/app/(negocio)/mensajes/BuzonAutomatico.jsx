'use client';

import { useState, useEffect, useCallback } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icono from '@/components/ui/Icono';
import { parseConfig } from '@/lib/negocioConfig';
import styles from './BuzonAutomatico.module.css';

const TIPOS = {
  RECORDATORIO: { label: '🔔 Recordatorio', para: (m) => (m.turno ? `Turno del ${new Date(m.turno.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}hs` : '') },
  PARTE_DIARIO: { label: '📊 Parte diario', para: () => '' },
  CIERRE_CAJA: { label: 'Cierre de caja', para: () => '' },
  CUMPLEANOS: { label: '🎂 Cumpleaños', para: (m) => (m.cliente ? m.cliente.nombre : '') },
  REACTIVACION: { label: '💫 Reactivación', para: (m) => (m.cliente ? m.cliente.nombre : '') },
  OFERTA_SLOT: { label: '🎁 Turno liberado', para: (m) => (m.cliente ? m.cliente.nombre : '') },
};

function Switch({ on, onChange, label }) {
  return (
    <label className={styles.switch} title={label}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span className={styles.slider} />
    </label>
  );
}

export default function BuzonAutomatico() {
  const [cargando, setCargando] = useState(true);
  const [negocioId, setNegocioId] = useState(null);
  const [negocioNombre, setNegocioNombre] = useState('');
  const [automatizaciones, setAutomatizaciones] = useState(null);
  const [notificaciones, setNotificaciones] = useState({ telefono: '', horaParteDiario: '19:00', horaCierre: '21:00' });
  const [pendientes, setPendientes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [resultados, setResultados] = useState(null);
  const [verHistorial, setVerHistorial] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [generando, setGenerando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  const cargarTodo = useCallback(async () => {
    const [activo, buzOn] = await Promise.all([
      fetch('/api/negocios/activo').then((r) => r.json()).catch(() => ({})),
      fetch('/api/mensajes-programados').then((r) => r.json()).catch(() => ({})),
    ]);

    const cfg = parseConfig(activo?.negocio?.config);
    setNegocioId(activo?.negocio?.id ?? null);
    setNegocioNombre(activo?.negocio?.nombre || '');
    setAutomatizaciones(cfg.automatizaciones);
    setNotificaciones(cfg.notificaciones);

    if (buzOn?.ok) {
      setPendientes(buzOn.buzon?.pendientes || []);
      setHistorial(buzOn.buzon?.historial || []);
      setResultados(buzOn.resultados || null);
      if (buzOn.automatizaciones) setAutomatizaciones(buzOn.automatizaciones);
      if (buzOn.notificaciones) setNotificaciones(buzOn.notificaciones);
    }
    setCargando(false);
  }, []);

  useEffect(() => { cargarTodo(); }, [cargarTodo]);

  const actualizar = (clave, patch) => {
    setAutomatizaciones((prev) => ({
      ...prev,
      [clave]: typeof patch === 'object' ? { ...(prev?.[clave] || {}), ...patch } : patch,
    }));
  };

  const guardar = async () => {
    if (!negocioId) return;
    setGuardando(true);
    setAviso('');
    setError('');
    try {
      const res = await fetch(`/api/negocios/${negocioId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: { automatizaciones, notificaciones } }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || 'No se pudo guardar');
        setGuardando(false);
        return;
      }
      setAviso('Configuración guardada');
      setGuardando(false);
      setTimeout(() => setAviso(''), 2500);
    } catch {
      setError('Error de conexión');
      setGuardando(false);
    }
  };

  const generarAhora = async () => {
    setGenerando(true);
    setAviso('');
    try {
      const res = await fetch('/api/mensajes-programados', { method: 'POST' });
      const d = await res.json();
      if (d.ok) {
        setPendientes(d.buzon?.pendientes || []);
        setResultados(d.resultados || null);
        setAviso('Buzón actualizado');
        setTimeout(() => setAviso(''), 2500);
      } else {
        setError(d.error || 'No se pudo generar');
      }
    } catch {
      setError('Error de conexión');
    }
    setGenerando(false);
  };

  const marcar = async (id, estado) => {
    const res = await fetch(`/api/mensajes-programados/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    });
    if (!res.ok) return;
    cargarTodo();
  };

  const resumenJobs = (r) =>
    Object.entries(r || {})
      .filter(([k]) => k !== 'error' && typeof k === 'string')
      .filter(([k, v]) => v && typeof v === 'object' && v.generados > 0)
      .map(([k, v]) => {
        const label = TIPOS[k.toUpperCase()]?.label || k;
        const nombre = label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
        return `• ${nombre}: +${v.generados} mensaje${v.generados > 1 ? 's' : ''}`;
      })
      .join('\n');

  if (cargando || !automatizaciones) {
    return <div className={styles.empty}>Cargando automatizaciones...</div>;
  }

  const totalPendientes = pendientes.length;

  return (
    <div>
      <div className={styles.hint}>
        La app <strong>no envía mensajes</strong>: prepara el texto y arma el link de WhatsApp para que los envíes
        con un clic. Activá las automatizaciones y pasá por el buzón a despachar lo que se generó.
      </div>

      <div className={styles.autoGrid}>
        {/* Configuración */}
        <Card className={styles.panel}>
          <div className={styles.panelTitle}>⚙️ Automatizaciones</div>
          <div className={styles.hint}>Se generan solas según la hora o el plazo que elijas.</div>

          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <div className={styles.filaTitulo}>Recordatorio de turnos</div>
              <div className={styles.filaDetalle}>Prepara el aviso pendiente de cada turno próximo</div>
            </div>
            <Switch
              on={automatizaciones.recordatorios.activo}
              onChange={(v) => actualizar('recordatorios', { activo: v })}
              label="Recordatorios"
            />
          </div>

          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <div className={styles.filaTitulo}>Cumpleaños 🎂</div>
              <div className={styles.filaDetalle}>Saluda por WhatsApp a quienes cumplen hoy</div>
            </div>
            <Switch
              on={automatizaciones.cumpleanios.activo}
              onChange={(v) => actualizar('cumpleanios', { activo: v })}
              label="Cumpleaños"
            />
          </div>

          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <div className={styles.filaTitulo}>Parte diario 📊</div>
              <div className={styles.filaDetalle}>Resumen del día para el dueño un vez al día</div>
            </div>
            <Switch
              on={automatizaciones.parteDiario.activo}
              onChange={(v) => actualizar('parteDiario', { activo: v })}
              label="Parte diario"
            />
          </div>
          {automatizaciones.parteDiario.activo && (
            <div className={styles.opciones}>
              <span>A las</span>
              <input
                type="time"
                value={automatizaciones.parteDiario.hora || '19:00'}
                onChange={(e) => actualizar('parteDiario', { hora: e.target.value })}
              />
            </div>
          )}

          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <div className={styles.filaTitulo}>Cierre de caja</div>
              <div className={styles.filaDetalle}>Arma la caja del día con el esperado para contar</div>
            </div>
            <Switch
              on={automatizaciones.cierreCaja.activo}
              onChange={(v) => actualizar('cierreCaja', { activo: v })}
              label="Cierre de caja"
            />
          </div>
          {automatizaciones.cierreCaja.activo && (
            <div className={styles.opciones}>
              <span>A las</span>
              <input
                type="time"
                value={automatizaciones.cierreCaja.hora || '21:00'}
                onChange={(e) => actualizar('cierreCaja', { hora: e.target.value })}
              />
            </div>
          )}

          <div className={styles.fila}>
            <div className={styles.filaTexto}>
              <div className={styles.filaTitulo}>Reactivación 💫</div>
              <div className={styles.filaDetalle}>Contactá a quienes no vienen hace un tiempo</div>
            </div>
            <Switch
              on={automatizaciones.reactivacion.activo}
              onChange={(v) => actualizar('reactivacion', { activo: v })}
              label="Reactivación"
            />
          </div>
          {automatizaciones.reactivacion.activo && (
            <div className={styles.opciones}>
              <span>Sin turno hace</span>
              <input
                type="number"
                min="15"
                max="180"
                value={automatizaciones.reactivacion.dias || 30}
                onChange={(e) => actualizar('reactivacion', { dias: Number(e.target.value) })}
              />
              <span>días</span>
            </div>
          )}

          <div className={styles.telefonoRow}>
            <label className={styles.label}>📱 Teléfono del dueño (parte diario y cierre)</label>
            <input
              className={styles.telefonoInput}
              type="tel"
              placeholder="+54 9 11 5555 5555"
              value={notificaciones.telefono || ''}
              onChange={(e) => setNotificaciones((prev) => ({ ...prev, telefono: e.target.value }))}
            />
          </div>

          <div className={styles.guardarRow}>
            <Button variant="primary" onClick={guardar} disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </Button>
            {aviso && <span className={styles.aviso}>{aviso}</span>}
            {error && <span className={styles.error}>{error}</span>}
          </div>
        </Card>

        {/* Buzón */}
        <Card className={styles.panel}>
          <div className={styles.buzonHead}>
            <div className={styles.panelTitle}>
              Buzón <span className={styles.buzonCount}>{totalPendientes}</span>
            </div>
            <div className={styles.accionesBuzon}>
              <Button variant="secondary" onClick={generarAhora} disabled={generando}>
                <Icono nombre="zap" size={15} /> {generando ? 'Generando...' : 'Generar ahora'}
              </Button>
            </div>
          </div>
          <div className={styles.hint}>
            Mensajes listos para enviar. Tocá <strong>Abrir WhatsApp</strong> y marcá cómo quedó.
          </div>

          {resultados && (
            <div className={styles.resultados}>
              <strong>Última corrida:</strong>
              {'\n' + (resumenJobs(resultados) || 'Sin mensajes nuevos.')}
              {resultados.error && `\nError: ${resultados.error}`}
            </div>
          )}

          {pendientes.length === 0 ? (
            <div className={styles.empty}>
              No hay mensajes pendientes. Activá las automatizaciones y tocá «Generar ahora» para probar.
            </div>
          ) : (
            <div className={styles.lista}>
              {pendientes.map((m) => {
                const tipo = TIPOS[m.tipo] || { label: m.tipo, para: () => '' };
                return (
                  <div key={m.id} className={styles.msj}>
                    <div className={styles.msjHead}>
                      <span className={styles.msjTipo}>{tipo.label}</span>
                      {tipo.para(m) && <span className={styles.msjPara}>{tipo.para(m)}</span>}
                      <span className={styles.msjDestino}>{m.destino}</span>
                    </div>
                    <div className={styles.msjCuerpo}>{m.cuerpo}</div>
                    <div className={styles.msjAcciones}>
                      {m.linkWhatsApp ? (
                        <a className={styles.msjLink} href={m.linkWhatsApp} target="_blank" rel="noopener noreferrer">
                          <Icono nombre="message" size={15} /> Abrir WhatsApp
                        </a>
                      ) : (
                        <span className={styles.msjMini} title="Falta el teléfono del destinatario">Sin destino</span>
                      )}
                      <button type="button" className={styles.msjMini} onClick={() => marcar(m.id, 'ENVIADO')} title="Marcar como enviado">✓ Enviado</button>
                      <button type="button" className={styles.msjMini} onClick={() => marcar(m.id, 'DESCARTADO')} title="Descartar">✕</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.historial}>
            <button type="button" className={styles.historialToggle} onClick={() => setVerHistorial((v) => !v)}>
              {verHistorial ? 'Ocultar historial' : `Ver historial (${historial.length})`}
            </button>
            {verHistorial && (
              <div className={styles.historialLista}>
                {historial.map((m) => {
                  const tipo = TIPOS[m.tipo] || { label: m.tipo, para: () => '' };
                  return (
                    <div key={m.id} className={styles.hisRow}>
                      <span className={`${styles.hisEstado} ${m.estado === 'ENVIADO' ? styles.enviado : styles.descartado}`}>
                        {m.estado}
                      </span>
                      <span className={styles.hisCuerpo}>{tipo.label}</span>
                      <span className={styles.hisCuerpo}>{m.cuerpo}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}