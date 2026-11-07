'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Icono from '@/components/ui/Icono';
import styles from './configuracion.module.css';
import { MODULOS_FIJOS, RUBRO_DESC } from '@/lib/navegacion';
import { parseConfig } from '@/lib/negocioConfig';
import EquipoPanel from '@/components/negocio/EquipoPanel';
import QRReserva from '@/components/negocio/QRReserva';
import { getTema, alternarTema } from '@/lib/tema';
import FormularioPanel from '@/components/negocio/FormularioPanel';
import FeedbackBtn from '@/components/negocio/FeedbackBtn';

const DIAS_EDIT = [
  { label: 'Lunes', dia: 1 },
  { label: 'Martes', dia: 2 },
  { label: 'Miércoles', dia: 3 },
  { label: 'Jueves', dia: 4 },
  { label: 'Viernes', dia: 5 },
  { label: 'Sábado', dia: 6 },
  { label: 'Domingo', dia: 0 },
];

const ACCIONES_AUDITORIA = {
  ALTA_MIEMBRO: 'Alta de miembro',
  BAJA_MIEMBRO: 'Baja de miembro',
  CAMBIO_PERMISOS: 'Cambio de permisos',
};

export default function ConfiguracionPage() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('BARBERIA');
  const [publico, setPublico] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [modulos, setModulos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [horarios, setHorarios] = useState(null);
  const [horariosLoading, setHorariosLoading] = useState(true);
  const [horariosSaving, setHorariosSaving] = useState(false);
  const [horariosMsg, setHorariosMsg] = useState('');
  const [horariosError, setHorariosError] = useState('');
  const [tab, setTab] = useState('negocio');
  const [auditoria, setAuditoria] = useState([]);
  const [auditoriaLoading, setAuditoriaLoading] = useState(false);
  const [colorMarca, setColorMarca] = useState('#7c5cff');
  const [zona, setZona] = useState('');
  const [sobreTexto, setSobreTexto] = useState('');
  const [recordatorioHoras, setRecordatorioHoras] = useState(24);
  const [tema, setTema] = useState(() => getTema());
  const [fidelizacionActiva, setFidelizacionActiva] = useState(true);
  const [puntosPorPeso, setPuntosPorPeso] = useState(100);
  const [valorPunto, setValorPunto] = useState(0.5);
  const [tierPlata, setTierPlata] = useState(500);
  const [tierOro, setTierOro] = useState(2000);
  const [sellos, setSellos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [selloForm, setSelloForm] = useState({ nombre: '', servicioId: '', cantidadSellos: 8, recompensa: '' });
  const [selloSaving, setSelloSaving] = useState(false);
  const [selloMsg, setSelloMsg] = useState('');
  const [fiadosTope, setFiadosTope] = useState('');
  const [fiadosRecargo, setFiadosRecargo] = useState(0);
  const [fiadosDiasGracia, setFiadosDiasGracia] = useState(0);
  const [cancelSena, setCancelSena] = useState(false);
  const [cancelHoras, setCancelHoras] = useState(6);
  const [respaldando, setRespaldando] = useState(false);
  const [respaldoMsg, setRespaldoMsg] = useState('');

  const TABS = [
    { key: 'negocio', label: 'Negocio', icon: 'store' },
    { key: 'horarios', label: 'Horarios', icon: 'clock' },
    { key: 'equipo', label: 'Equipo', icon: 'users' },
    { key: 'fidelizacion', label: 'Fidelización', icon: 'crown' },
    { key: 'fiados', label: 'Fiados', icon: 'wallet' },
    { key: 'cancelaciones', label: 'Cancelaciones', icon: 'alert' },
    { key: 'formulario', label: 'Formulario', icon: 'fileText' },
    { key: 'secciones', label: 'Secciones', icon: 'settings' },
    { key: 'auditoria', label: 'Auditoría', icon: 'receipt' },
    { key: 'datos', label: 'Datos', icon: 'save' },
    { key: 'ayuda', label: 'Ayuda', icon: 'info' },
    { key: 'apariencia', label: 'Apariencia', icon: 'moon' },
  ];

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/negocios/activo');
    const d = await res.json();
    if (res.ok) {
      setData(d);
      setNombre(d.negocio.nombre);
      setRubro(d.negocio.rubro);
      setPublico(!!d.negocio.publico);
      setModulos(d.negocio.modulos || []);
      const configNegocio = parseConfig(d.negocio.config);
      const branding = configNegocio.branding;
      setColorMarca(branding.color);
      setZona(branding.zona);
      setSobreTexto(branding.sobreTexto);
      setRecordatorioHoras(configNegocio.recordatorioHorasAntes);
      setFidelizacionActiva(configNegocio.fidelizacionActiva);
      setPuntosPorPeso(configNegocio.puntosPorPeso);
      setValorPunto(configNegocio.valorPunto);
      setTierPlata(configNegocio.tierPlata);
      setTierOro(configNegocio.tierOro);
      setFiadosTope(
        configNegocio.fiados?.topeDefault !== null && configNegocio.fiados?.topeDefault !== undefined
          ? configNegocio.fiados.topeDefault
          : ''
      );
      setFiadosRecargo(configNegocio.fiados?.recargoMoraPorciento ?? 0);
      setFiadosDiasGracia(configNegocio.fiados?.diasGracia ?? 0);
      setCancelSena(!!configNegocio.cancelaciones?.sePierdeSenia);
      setCancelHoras(Number(configNegocio.cancelaciones?.horasLimite) || 6);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const recargarSellos = useCallback(async () => {
    const r = await fetch('/api/sellos');
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d)) setSellos(d);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'fidelizacion') return;
    recargarSellos();
    fetch('/api/servicios')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (Array.isArray(d)) setServicios(d); })
      .catch(() => {});
  }, [tab, recargarSellos]);

  async function crearSello() {
    if (!selloForm.nombre.trim() || !selloForm.recompensa.trim()) {
      setSelloMsg('❌ Completá nombre y recompensa');
      return;
    }
    setSelloSaving(true);
    setSelloMsg('');
    try {
      const res = await fetch('/api/sellos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...selloForm,
          servicioId: selloForm.servicioId || null,
          cantidadSellos: Number(selloForm.cantidadSellos),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setSelloMsg('❌ ' + (d.error || 'No se pudo crear'));
      } else {
        setSelloMsg('✅ Tarjeta creada');
        setSelloForm({ nombre: '', servicioId: '', cantidadSellos: 8, recompensa: '' });
        await recargarSellos();
      }
    } catch {
      setSelloMsg('❌ Error de conexión');
    } finally {
      setSelloSaving(false);
    }
  }

  async function toggleSello(t) {
    await fetch('/api/sellos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: t.id, activa: !t.activa }),
    });
    await recargarSellos();
  }

  async function eliminarSello(t) {
    if (!confirm(`¿Eliminar la tarjeta "${t.nombre}"? Se pierde el progreso de los clientes.`)) return;
    await fetch(`/api/sellos?id=${t.id}`, { method: 'DELETE' });
    await recargarSellos();
  }

  useEffect(() => {
    setTema(getTema());
  }, []);

  useEffect(() => {
    if (tab !== 'auditoria') return;
    setAuditoriaLoading(true);
    fetch('/api/auditoria')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) setAuditoria(rows);
        setAuditoriaLoading(false);
      })
      .catch(() => setAuditoriaLoading(false));
  }, [tab]);

  useEffect(() => {
    fetch('/api/horarios')
      .then((r) => r.json())
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        setHorarios(
          DIAS_EDIT.map((d) => {
            const encontrado = rows.find((h) => h.diaSemana === d.dia);
            return encontrado
              ? {
                  diaSemana: d.dia,
                  abierto: encontrado.abierto,
                  apertura: encontrado.apertura || '09:00',
                  cierre: encontrado.cierre || '20:00',
                }
              : { diaSemana: d.dia, abierto: true, apertura: '09:00', cierre: '20:00' };
          })
        );
      })
      .finally(() => setHorariosLoading(false));
  }, []);

  function setHorario(dia, nuevo) {
    setHorarios((prev) => (prev || []).map((h) => (h.diaSemana === dia ? nuevo : h)));
  }

  function toggleModulo(key) {
    setModulos((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function saveHorarios() {
    if (!horarios) return;
    const editable = horarios.filter((h) => h.abierto);
    const invalido = editable.find((h) => !h.apertura || !h.cierre || h.cierre <= h.apertura);
    if (invalido) {
      const d = DIAS_EDIT.find((x) => x.dia === invalido.diaSemana);
      setHorariosError(`Revisá el horario de ${d?.label || 'ese día'}`);
      return;
    }
    setHorariosSaving(true);
    setHorariosMsg('');
    setHorariosError('');
    try {
      const res = await fetch('/api/horarios', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(horarios),
      });
      if (!res.ok) {
        const d = await res.json();
        setHorariosError(d.error || 'No se pudo guardar los horarios');
        setHorariosSaving(false);
        return;
      }
      setHorariosMsg('✅ Horarios guardados');
      setHorariosSaving(false);
      setTimeout(() => setHorariosMsg(''), 2500);
    } catch {
      setHorariosError('Error de conexión');
      setHorariosSaving(false);
    }
  }

  async function limpiarHorarios() {
    if (!confirm('¿Quitar todos los horarios? El negocio quedará marcado como abierto todo el día.')) return;
    setHorariosSaving(true);
    setHorariosMsg('');
    setHorariosError('');
    try {
      await fetch('/api/horarios', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([]),
      });
      setHorarios(DIAS_EDIT.map((d) => ({ diaSemana: d.dia, abierto: true, apertura: '09:00', cierre: '20:00' })));
      setHorariosMsg('✅ Horarios quitados (abierto todo el día)');
      setHorariosSaving(false);
      setTimeout(() => setHorariosMsg(''), 3000);
    } catch {
      setHorariosError('Error de conexión');
      setHorariosSaving(false);
    }
  }

  async function guardarCambios() {
    setSaving(true);
    setMsg('');
    setError('');
    try {
      const res = await fetch(`/api/negocios/${data.negocio.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          rubro,
          modulos,
          publico,
          config: {
            branding: { color: colorMarca, zona, sobreTexto },
            recordatorioHorasAntes: Number(recordatorioHoras),
            fidelizacionActiva,
            puntosPorPeso: Number(puntosPorPeso) || 100,
            valorPunto: Number(valorPunto) || 0.5,
            tierPlata: Number(tierPlata) || 500,
            tierOro: Number(tierOro) || 2000,
            fiados: {
              topeDefault:
                fiadosTope === '' || fiadosTope === null ? null : Math.round(Number(fiadosTope) * 100) / 100,
              recargoMoraPorciento: Number(fiadosRecargo) || 0,
              diasGracia: Number(fiadosDiasGracia) || 0,
            },
            cancelaciones: {
              sePierdeSenia: cancelSena,
              horasLimite: Number(cancelHoras) || 6,
            },
          },
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || 'No se pudo guardar');
        setSaving(false);
        return;
      }
      setMsg('Cambios guardados');
      setSaving(false);
      router.refresh();
    } catch {
      setError('Error de conexión');
      setSaving(false);
    }
  }

  function handleSave(e) {
    e.preventDefault();
    guardarCambios();
  }

  function handleSaveManual() {
    guardarCambios();
  }

  async function descargarRespaldo() {
    setRespaldando(true);
    setRespaldoMsg('');
    try {
      const res = await fetch('/api/exportar/todo');
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'No se pudo generar el respaldo');
      const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `respaldo-${(d.negocio?.nombre || 'negocio').replace(/[^a-z0-9]/gi, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setRespaldoMsg(String(error.message || 'Error de conexión'));
    } finally {
      setRespaldando(false);
    }
  }

  function toggleTema() {
    setTema(alternarTema());
  }

  if (!data) return <div className={styles.page}>Cargando...</div>;

  const rubroInfo = data.rubros.find((r) => r.key === rubro);

  return (
    <div className={styles.page}>
      <PageHeader title="Configuración" subtitle={data.negocio.nombre} />

      <nav className={styles.tabs} role="tablist" aria-label="Secciones de configuración">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`${styles.tabBtn} ${tab === t.key ? styles.tabActive : ''}`}
            onClick={() => setTab(t.key)}
          >
            <span className={styles.tabIcon}><Icono nombre={t.icon} size={16} /></span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className={styles.shell}>
        <div className={styles.main}>
          {tab === 'negocio' && (
            <form className={styles.form} onSubmit={handleSave}>
              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Datos del negocio</h2>
                <Input label="Nombre del negocio" value={nombre} onChange={(e) => setNombre(e.target.value)} required />

                <span className={styles.fieldLabel}>Color de marca</span>
                <div className={styles.brandingRow}>
                  <input
                    type="color"
                    className={styles.colorInput}
                    value={colorMarca}
                    onChange={(e) => setColorMarca(e.target.value)}
                    aria-label="Color de marca"
                  />
                  <span className={styles.colorPreview}>{colorMarca}</span>
                </div>

                <span className={styles.fieldLabel}>Zona / barrio</span>
                <input
                  className={styles.textInput}
                  value={zona}
                  onChange={(e) => setZona(e.target.value)}
                  placeholder="Ej: Palermo, Recoleta, Villa Crespo"
                />

                <span className={styles.fieldLabel}>Presentación pública (página de reservas)</span>
                <textarea
                  className={styles.textarea}
                  value={sobreTexto}
                  onChange={(e) => setSobreTexto(e.target.value)}
                  rows={3}
                  placeholder="Una breve presentación que ven tus clientes al reservar."
                />

                <span className={styles.fieldLabel}>Rubro</span>
                <div className={styles.rubros}>
                  {data.rubros.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      className={`${styles.rubroBtn} ${rubro === r.key ? styles.rubroBtnActive : ''}`}
                      onClick={() => setRubro(r.key)}
                    >
                      <span className={styles.rubroEmoji}>{r.emoji}</span>
                      <span className={styles.rubroText}>
                        <span className={styles.rubroLabel}>{r.label}</span>
                        <span className={styles.rubroDesc}>{RUBRO_DESC[r.key]}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className={styles.hint}>El rubro cambia cómo se muestran los servicios y el flujo de ventas.</p>
              </Card>

              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Reservas online</h2>
                <div className={styles.publicoRow}>
                  <div className={styles.publicoInfo}>
                    <span className={styles.publicoLabel}>Activar página pública</span>
                    <span className={styles.publicoDesc}>
                      Redirigí a tus clientes a un link donde reservan turnos solos, sin cuenta.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publico}
                    className={`${styles.switch} ${publico ? styles.switchOn : ''}`}
                    onClick={() => setPublico(!publico)}
                  >
                    <span className={styles.switchKnob} />
                  </button>
                </div>

                {publico && (
                  <div className={styles.publicoLinkBox}>
                    <span className={styles.publicoDesc}>Compartí este link con tus clientes:</span>
                    <div className={styles.publicoLinkRow}>
                      <code className={styles.publicoLink}>
                        /reservar/{data.negocio.id}
                      </code>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const url = `${window.location.origin}/reservar/${data.negocio.id}`;
                          navigator.clipboard.writeText(url);
                          setCopiado(true);
                          setTimeout(() => setCopiado(false), 1800);
                        }}
                      >
                        {copiado ? '✓ Copiado' : 'Copiar'}
                      </Button>
                    </div>
                  </div>
                )}

                <div className={styles.recordatorioRow}>
                  <div className={styles.publicoInfo}>
                    <span className={styles.publicoLabel}>Recordatorio automático</span>
                    <span className={styles.publicoDesc}>
                      Aparece en el panel y podés enviarlo por WhatsApp un click. Elegí cuánto
                      antes querés avisarle a tus clientes.
                    </span>
                  </div>
                  <select
                    className={styles.recordatorioSelect}
                    value={recordatorioHoras}
                    onChange={(e) => setRecordatorioHoras(Number(e.target.value))}
                    aria-label="Con cuántas horas de anticipación recordar"
                  >
                    {[2, 6, 12, 24, 48, 72].includes(recordatorioHoras) ? null : (
                      <option value={recordatorioHoras}>{recordatorioHoras} horas antes</option>
                    )}
                    <option value={2}>2 horas antes</option>
                    <option value={6}>6 horas antes</option>
                    <option value={12}>12 horas antes</option>
                    <option value={24}>24 horas antes</option>
                    <option value={48}>2 días antes</option>
                    <option value={72}>3 días antes</option>
                  </select>
                </div>
              </Card>

              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>QR para reservar</h2>
                <p className={styles.hint}>
                  Pegalo en el local o compartilo para que tus clientes reserven solos desde el celular.
                </p>
                {publico ? (
                  <QRReserva />
                ) : (
                  <div className={styles.hint}>
                    Activá la página pública (arriba) para generar el QR de reservas.
                  </div>
                )}
              </Card>

              <div className={styles.actions}>
                <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
              </div>
              {error && <div className={styles.error}>{error}</div>}
              {msg && <div className={styles.msg}>{msg}</div>}
            </form>
          )}

          {tab === 'horarios' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Horarios de atención</h2>
              <p className={styles.hint}>
                Los turnos nuevos se validan contra este horario. Si no configurás nada, tu negocio figura
                &quot;abierto todo el día&quot;.
              </p>
              {horariosLoading ? (
                <div className={styles.hint}>Cargando horarios...</div>
              ) : (
                <div className={styles.horarios}>
                  {horarios.map((h) => {
                    const d = DIAS_EDIT.find((x) => x.dia === h.diaSemana);
                    return (
                      <div key={h.diaSemana} className={styles.horarioRow}>
                        <span className={styles.horarioDia}>{d.label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={h.abierto}
                          className={`${styles.switch} ${h.abierto ? styles.switchOn : ''}`}
                          onClick={() => setHorario(h.diaSemana, { ...h, abierto: !h.abierto })}
                        >
                          <span className={styles.switchKnob} />
                        </button>
                        <span className={`${styles.horarioEstado} ${h.abierto ? styles.horarioEstadoOn : styles.horarioEstadoOff}`}>
                          {h.abierto ? 'Abierto' : 'Cerrado'}
                        </span>
                        {h.abierto && (
                          <div className={styles.horarioTimes}>
                            <input
                              type="time"
                              className={styles.horarioTime}
                              value={h.apertura}
                              onChange={(e) => setHorario(h.diaSemana, { ...h, apertura: e.target.value })}
                            />
                            <span className={styles.horarioSep}>a</span>
                            <input
                              type="time"
                              className={styles.horarioTime}
                              value={h.cierre}
                              onChange={(e) => setHorario(h.diaSemana, { ...h, cierre: e.target.value })}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {horariosError && <div className={styles.error}>{horariosError}</div>}
              {horariosMsg && <div className={styles.msg}>{horariosMsg}</div>}
              <div className={styles.horarioActions}>
                <Button type="button" size="sm" variant="ghost" onClick={limpiarHorarios} disabled={horariosSaving || horariosLoading}>
                  Quitar todos
                </Button>
                <Button type="button" size="sm" onClick={saveHorarios} disabled={horariosSaving || horariosLoading}>
                  {horariosSaving ? 'Guardando...' : 'Guardar horarios'}
                </Button>
              </div>
            </Card>
          )}

          {tab === 'equipo' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Equipo y profesionales</h2>
              <EquipoPanel />
            </Card>
          )}

          {tab === 'fidelizacion' && (
            <form className={styles.form} onSubmit={handleSave}>
              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Programa de puntos</h2>
                <p className={styles.hint}>
                  Tus clientes acumulan puntos al pagar y los pueden canjear como descuento en su
                  próximo turno desde la ficha o al registrar un cobro.
                </p>

                <div className={styles.publicoRow}>
                  <div className={styles.publicoInfo}>
                    <span className={styles.publicoLabel}>Activar fidelización</span>
                    <span className={styles.publicoDesc}>
                      Si la desactivás, dejan de acumularse y canjearse puntos.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fidelizacionActiva}
                    className={`${styles.switch} ${fidelizacionActiva ? styles.switchOn : ''}`}
                    onClick={() => setFidelizacionActiva(!fidelizacionActiva)}
                  >
                    <span className={styles.switchKnob} />
                  </button>
                </div>

                {fidelizacionActiva && (
                  <>
                    <div className={styles.fidelGrid}>
                      <Input
                        label="1 punto cada $"
                        name="puntosPorPeso"
                        type="number"
                        min="1"
                        step="1"
                        value={puntosPorPeso}
                        onChange={(e) => setPuntosPorPeso(e.target.value)}
                      />
                      <Input
                        label="Vale cada punto ($)"
                        name="valorPunto"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={valorPunto}
                        onChange={(e) => setValorPunto(e.target.value)}
                      />
                    </div>
                    <div className={styles.fidelGrid}>
                      <Input
                        label="Puntos para Plata"
                        name="tierPlata"
                        type="number"
                        min="0"
                        step="1"
                        value={tierPlata}
                        onChange={(e) => setTierPlata(e.target.value)}
                      />
                      <Input
                        label="Puntos para Oro"
                        name="tierOro"
                        type="number"
                        min="0"
                        step="1"
                        value={tierOro}
                        onChange={(e) => setTierOro(e.target.value)}
                      />
                    </div>
                    <p className={styles.hint}>
                      Ejemplo: con &quot;1 punto cada ${puntosPorPeso || 100}&quot; y un valor de
                      ${Number(valorPunto) || 0.5} por punto, una compra de ${(Number(puntosPorPeso) || 100) * 10}
                      {' '}suma 10 puntos y equivale a ${((Number(puntosPorPeso) || 100) * 10 * (Number(valorPunto) || 0.5)).toLocaleString('es-AR')} de descuento.
                    </p>
                  </>
                )}

                <div className={styles.actions}>
                  <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
                </div>
                {error && <div className={styles.error}>{error}</div>}
                {msg && <div className={styles.msg}>{msg}</div>}
              </Card>

              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Tarjetas de sellos</h2>
                <p className={styles.hint}>
                  &quot;Completá X servicios y llevá uno gratis&quot;. Se suma un sello al cobrar y el
                  sistema avisa cuando se completa.
                </p>

                {sellos.length === 0 ? (
                  <div className={styles.hint}>Todavía no creaste ninguna tarjeta.</div>
                ) : (
                  <div className={styles.selloList}>
                    {sellos.map((t) => (
                      <div key={t.id} className={styles.selloRow}>
                        <div className={styles.selloInfo}>
                          <span className={styles.selloNombre}>{t.nombre}</span>
                          <span className={styles.selloMeta}>
                            {t.cantidadSellos} sellos · {t.servicio?.nombre || 'Todos los servicios'} · {t.recompensa}
                            {t._count?.progresos ? ` · ${t._count.progresos} cliente${t._count.progresos !== 1 ? 's' : ''}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={t.activa}
                          aria-label={`Activar ${t.nombre}`}
                          className={`${styles.switch} ${t.activa ? styles.switchOn : ''}`}
                          onClick={() => toggleSello(t)}
                        >
                          <span className={styles.switchKnob} />
                        </button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => eliminarSello(t)}>
                          Eliminar
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className={styles.selloForm}>
                  <div className={styles.fidelGrid}>
                    <Input
                      label="Nombre"
                      name="selloNombre"
                      value={selloForm.nombre}
                      onChange={(e) => setSelloForm({ ...selloForm, nombre: e.target.value })}
                      placeholder="Ej: Tarjeta de cortes"
                    />
                    <Input
                      label="Sellos para completar"
                      name="selloCantidad"
                      type="number"
                      min="2"
                      step="1"
                      value={selloForm.cantidadSellos}
                      onChange={(e) => setSelloForm({ ...selloForm, cantidadSellos: e.target.value })}
                    />
                  </div>
                  <div className={styles.fidelGrid}>
                    <Input
                      label="Recompensa"
                      name="selloRecompensa"
                      value={selloForm.recompensa}
                      onChange={(e) => setSelloForm({ ...selloForm, recompensa: e.target.value })}
                      placeholder="Ej: 1 corte gratis"
                    />
                    <div className={styles.formGroup}>
                      <label className={styles.fieldLabel} htmlFor="selloServicio">Servicio (opcional)</label>
                      <select
                        id="selloServicio"
                        className={styles.textInput}
                        value={selloForm.servicioId}
                        onChange={(e) => setSelloForm({ ...selloForm, servicioId: e.target.value })}
                      >
                        <option value="">Todos los servicios</option>
                        {servicios.map((s) => (
                          <option key={s.id} value={s.id}>{s.nombre}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <Button type="button" variant="secondary" disabled={selloSaving} onClick={crearSello}>
                      {selloSaving ? 'Creando...' : 'Crear tarjeta'}
                    </Button>
                  </div>
                </div>
                {selloMsg && <div className={styles.msg}>{selloMsg}</div>}
              </Card>
            </form>
          )}

          {tab === 'fiados' && (
            <form className={styles.form} onSubmit={handleSave}>
              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Fiado y mora</h2>
                <p className={styles.hint}>
                  Controlá el crédito que les das a tus clientes. Si un cliente supera su tope, no se le
                  pueden anotar más deudas hasta que pague.
                </p>

                <Input
                  label="Tope por defecto ($)"
                  name="fiadosTope"
                  type="number"
                  min="0"
                  step="0.01"
                  value={fiadosTope}
                  onChange={(e) => setFiadosTope(e.target.value)}
                  placeholder="Ej: 5000 — vacío = sin límite"
                />
                <p className={styles.hint}>
                  Aplica a los clientes nuevos. Después podés ajustar el tope de cada cliente desde su ficha.
                </p>

                <div className={styles.fidelGrid}>
                  <Input
                    label="Recargo por mora (%)"
                    name="fiadosRecargo"
                    type="number"
                    min="0"
                    step="0.01"
                    value={fiadosRecargo}
                    onChange={(e) => setFiadosRecargo(e.target.value)}
                    placeholder="Ej: 5"
                  />
                  <Input
                    label="Días de gracia"
                    name="fiadosDiasGracia"
                    type="number"
                    min="0"
                    step="1"
                    value={fiadosDiasGracia}
                    onChange={(e) => setFiadosDiasGracia(e.target.value)}
                    placeholder="Ej: 7"
                  />
                </div>
                <p className={styles.hint}>
                  Con {fiadosRecargo || 0}% y {fiadosDiasGracia || 0} día{fiadosDiasGracia === 1 ? '' : 's'} de gracia,
                  una deuda de $1000 pasa a $1000 + ${((1000 * Number(fiadosRecargo || 0)) / 100).toLocaleString('es-AR')}
                  {' '}de recargo si se paga después de esos días.
                </p>

                <div className={styles.actions}>
                  <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
                </div>
                {error && <div className={styles.error}>{error}</div>}
                {msg && <div className={styles.msg}>{msg}</div>}
              </Card>
            </form>
          )}

          {tab === 'cancelaciones' && (
            <form className={styles.form} onSubmit={handleSave}>
              <Card className={styles.seccion}>
                <h2 className={styles.seccionTitle}>Política de cancelación</h2>
                <p className={styles.hint}>
                  Definí qué pasa cuando un cliente cancela con poca anticipación. La regla se muestra en la
                  página pública de reservas y avisa al cancelar cuando hay una seña en juego.
                </p>

                <label className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={cancelSena}
                    onChange={(e) => setCancelSena(e.target.checked)}
                  />
                  <span>Perder la seña si se cancela sobre hora</span>
                </label>

                <Input
                  label="Horas de anticipación mínimas"
                  name="cancelHoras"
                  type="number"
                  min="0"
                  step="1"
                  value={cancelHoras}
                  onChange={(e) => setCancelHoras(e.target.value)}
                  placeholder="Ej: 6"
                />
                <p className={styles.hint}>
                  {cancelSena
                    ? `Las cancelaciones con menos de ${cancelHoras || 0}h de anticipación pierden la seña pagada.`
                    : 'No se retiene la seña al cancelar. Activá la opción para cobrarla si cancelan sobre hora.'}
                </p>

                <div className={styles.actions}>
                  <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
                </div>
                {error && <div className={styles.error}>{error}</div>}
                {msg && <div className={styles.msg}>{msg}</div>}
              </Card>
            </form>
          )}

          {tab === 'formulario' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Formulario de reserva</h2>
              <p className={styles.hint}>
                Un cuestionario previo al turno: las preguntas se muestran a tus clientes al reservar
                online y las respuestas quedan guardadas en la ficha de cada cliente.
              </p>
              <FormularioPanel />
            </Card>
          )}

          {tab === 'secciones' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Qué secciones mostrar</h2>
              <p className={styles.hint}>
                Activá o desactivá las secciones de la barra lateral. Por ejemplo, un gimnasio que vende creatina puede
                habilitar &quot;Productos&quot;.
              </p>
              <div className={styles.modulos}>
                {data.todosLosModulos.map((m) => {
                  const fijo = MODULOS_FIJOS.includes(m.key);
                  const activo = modulos.includes(m.key);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      role="switch"
                      aria-checked={activo}
                      onClick={() => !fijo && toggleModulo(m.key)}
                      className={`${styles.modulo} ${activo ? styles.moduloOn : styles.moduloOff} ${fijo ? styles.moduloFijo : ''}`}
                    >
                      <span className={styles.moduloIcon}>{activo ? '✓' : '○'}</span>
                      <span className={styles.moduloLabel}>{m.label}</span>
                      {fijo ? <span className={styles.moduloLock}>Siempre visible</span> : null}
                    </button>
                  );
                })}
              </div>
              <div className={styles.actions}>
                <Button type="button" disabled={saving} onClick={handleSaveManual}>{saving ? 'Guardando...' : 'Guardar cambios'}</Button>
              </div>
              {error && <div className={styles.error}>{error}</div>}
              {msg && <div className={styles.msg}>{msg}</div>}
            </Card>
          )}

          {tab === 'auditoria' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Auditoría del negocio</h2>
              <p className={styles.hint}>
                Registro de los últimos movimientos del equipo: altas, bajas y cambios de permisos.
              </p>
              {auditoriaLoading ? (
                <div className={styles.hint}>Cargando...</div>
              ) : auditoria.length === 0 ? (
                <div className={styles.empty}>Todavía no hay eventos registrados.</div>
              ) : (
                <div className={styles.auditoria}>
                  {auditoria.map((a) => (
                    <div key={a.id} className={styles.auditoriaRow}>
                      <div className={styles.auditoriaMeta}>
                        <span className={styles.auditoriaAccion}>{ACCIONES_AUDITORIA[a.accion] || a.accion}</span>
                        <span className={styles.auditoriaFecha}>{new Date(a.creadoEn).toLocaleString('es-AR')}</span>
                      </div>
                      {a.detalle && <div className={styles.auditoriaDetalle}>{a.detalle}</div>}
                      <div className={styles.auditoriaUsuario}>{a.usuario?.email || 'Sistema'}</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === 'ayuda' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Ayuda y soporte</h2>
              <p className={styles.hint}>
                ¿Encontraste una duda o algo no funciona bien? Contanos: el mensaje llega directo al
                creador y sirve para mejorar la app.
              </p>
              <div className={styles.ayudaBox}>
                <FeedbackBtn variant="link" negocioNombre={data.negocio.nombre} />
              </div>
              <div className={styles.ayudaEnlaces}>
                <a className={styles.externalLink} href="/legal/privacidad">Política de Privacidad</a>
                <a className={styles.externalLink} href="/legal/seguridad">Seguridad y retención</a>
                <a className={styles.externalLink} href="/legal/cookies">Política de Cookies</a>
                <a className={styles.externalLink} href="/legal/terminos">Términos y Condiciones</a>
              </div>
            </Card>
          )}

          {tab === 'datos' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Respaldo y exportación</h2>
              <p className={styles.hint}>
                Descargá tus datos en CSV (compatibles con Excel) o un respaldo completo en JSON con todo
                el negocio para guardar una copia.
              </p>
              <div className={styles.exportGrid}>
                {[
                  { sec: 'clientes', label: 'Clientes' },
                  { sec: 'turnos', label: 'Turnos' },
                  { sec: 'pagos', label: 'Pagos / Cobros' },
                  { sec: 'servicios', label: 'Servicios' },
                  { sec: 'productos', label: 'Productos' },
                  { sec: 'combos', label: 'Combos' },
                  { sec: 'gastos', label: 'Gastos' },
                  { sec: 'ventas', label: 'Ventas' },
                  { sec: 'todo', label: 'Todo (completo)' },
                ].map((e) => (
                  <a key={e.sec} className={styles.exportBtn} href={`/api/exportar?seccion=${e.sec}`} download>
                    <span className={styles.exportIcon}><Icono nombre="download" size={16} /></span>
                    <span>{e.label}</span>
                  </a>
                ))}
                <Button
                  type="button"
                  variant="secondary"
                  className={styles.exportBtn}
                  onClick={descargarRespaldo}
                  disabled={respaldando}
                >
                  <span className={styles.exportIcon}><Icono nombre="download" size={16} /></span>
                  <span>{respaldando ? 'Generando respaldo...' : 'Respaldo completo (JSON)'}</span>
                </Button>
              </div>
              {respaldoMsg && <div className={styles.error}>{respaldoMsg}</div>}
            </Card>
          )}

          {tab === 'apariencia' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Apariencia</h2>
              <p className={styles.hint}>
                Elegí cómo se ve la app. La preferencia se guarda en este dispositivo y se aplica en toda la cuenta.
              </p>
              <div className={styles.publicoRow}>
                <div className={styles.publicoInfo}>
                  <span className={styles.publicoLabel}>Modo oscuro</span>
                  <span className={styles.publicoDesc}>
                    Reduce el brillo de la pantalla y el cansancio visual en ambientes con poca luz.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={tema === 'oscuro'}
                  className={`${styles.switch} ${tema === 'oscuro' ? styles.switchOn : ''}`}
                  onClick={toggleTema}
                >
                  <span className={styles.switchKnob} />
                </button>
              </div>
            </Card>
          )}
        </div>

        <aside className={styles.rail}>
          <Card className={styles.planCard}>
            <h2 className={styles.seccionTitle}>Tu cuenta</h2>
            <div className={styles.planRow}>
              <span className={styles.planLabel}>Plan</span>
              <span className={styles.planValue}>{data.usuario.plan}</span>
            </div>
            <div className={styles.planRow}>
              <span className={styles.planLabel}>Email</span>
              <span className={styles.planValue}>{data.usuario.email}</span>
            </div>
            <div className={styles.planRow}>
              <span className={styles.planLabel}>Rubro</span>
              <span className={styles.planValue}>{rubroInfo?.emoji} {rubroInfo?.label}</span>
            </div>
            <a className={styles.planCta} href="/plan?cambiar=1">
              Cambiar mi plan
            </a>
            <a className={styles.planLink} href="/perfil">
              Mi cuenta y privacidad
            </a>
          </Card>
        </aside>
      </div>
    </div>
  );
}
