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

  const TABS = [
    { key: 'negocio', label: 'Negocio', icon: 'store' },
    { key: 'horarios', label: 'Horarios', icon: 'clock' },
    { key: 'equipo', label: 'Equipo', icon: 'users' },
    { key: 'secciones', label: 'Secciones', icon: 'settings' },
    { key: 'auditoria', label: 'Auditoría', icon: 'receipt' },
    { key: 'datos', label: 'Datos', icon: 'save' },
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
      const branding = parseConfig(d.negocio.config).branding;
      setColorMarca(branding.color);
      setZona(branding.zona);
      setSobreTexto(branding.sobreTexto);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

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
          config: { branding: { color: colorMarca, zona, sobreTexto } },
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

          {tab === 'datos' && (
            <Card className={styles.seccion}>
              <h2 className={styles.seccionTitle}>Respaldo y exportación</h2>
              <p className={styles.hint}>
                Descargá tus datos en archivos CSV (compatibles con Excel) para guardar respaldo o analizar fuera de la app.
              </p>
              <div className={styles.exportGrid}>
                {[
                  { sec: 'clientes', label: 'Clientes' },
                  { sec: 'turnos', label: 'Turnos' },
                  { sec: 'pagos', label: 'Pagos / Cobros' },
                  { sec: 'servicios', label: 'Servicios' },
                  { sec: 'productos', label: 'Productos' },
                  { sec: 'gastos', label: 'Gastos' },
                  { sec: 'ventas', label: 'Ventas' },
                  { sec: 'todo', label: 'Todo (completo)' },
                ].map((e) => (
                  <a key={e.sec} className={styles.exportBtn} href={`/api/exportar?seccion=${e.sec}`} download>
                    <span className={styles.exportIcon}><Icono nombre="download" size={16} /></span>
                    <span>{e.label}</span>
                  </a>
                ))}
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
          </Card>
        </aside>
      </div>
    </div>
  );
}
