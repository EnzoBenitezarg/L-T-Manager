'use client';

import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Icono from '@/components/ui/Icono';
import { MODULOS } from '@/lib/navegacion';
import { esAdmin, ROL_ETIQUETA } from '@/lib/permisos';
import styles from './EquipoPanel.module.css';

const COLORES = ['#c97b2f', '#2a9d6f', '#3b82c4', '#8b5cf6', '#d4861a', '#c0392b', '#0e9aab'];

function parsePermisos(str) {
  if (!str) return null;
  try {
    const arr = JSON.parse(str);
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
}

const ROLES_OPCIONES = [
  { key: 'EMPLEADO', label: 'Empleado', desc: 'Opera agenda, cobros y clientes' },
  { key: 'ADMIN', label: 'Encargado', desc: 'Además administra config y reportes' },
];

export default function EquipoPanel() {
  const [miembros, setMiembros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    nombre: '', email: '', password: '', rol: 'EMPLEADO', porcentajeComision: '0', color: COLORES[0],
  });
  const [permisosPara, setPermisosPara] = useState(null);
  const [seleccionados, setSeleccionados] = useState([]);
  const [recesos, setRecesos] = useState([]);
  const [recesosPara, setRecesosPara] = useState(null);
  const [recesoForm, setRecesoForm] = useState({ fechaInicio: '', fechaFin: '', motivo: '' });
  const [guardandoReceso, setGuardandoReceso] = useState(false);

  const fetchMiembros = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/miembros');
    setMiembros(await res.json());
    setLoading(false);
  }, []);

  const fetchRecesos = useCallback(async () => {
    try {
      const res = await fetch('/api/recesos');
      setRecesos(await res.json());
    } catch {
      setRecesos([]);
    }
  }, []);

  useEffect(() => { fetchMiembros(); fetchRecesos(); }, [fetchMiembros, fetchRecesos]);

  const showMsg = (t) => {
    setMsg(t);
    setTimeout(() => setMsg(''), 2500);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.nombre.trim() || !form.email.trim() || form.password.length < 8) {
      setError('Completá nombre, email y una contraseña de al menos 8 caracteres');
      return;
    }
    setError('');
    try {
      const res = await fetch('/api/miembros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: form.nombre.trim(),
          email: form.email.trim(),
          password: form.password,
          rol: form.rol,
          porcentajeComision: Number(form.porcentajeComision) || 0,
          color: form.color,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo agregar');
        return;
      }
      setMiembros((prev) => [...prev, data].sort((a, b) => (a.activo === b.activo ? 0 : a.activo ? -1 : 1)));
      setAdding(false);
      setForm({ nombre: '', email: '', password: '', rol: 'EMPLEADO', porcentajeComision: '0', color: COLORES[0] });
      showMsg(`${data.nombre} se sumó al equipo`);
    } catch {
      setError('Error de conexión');
    }
  };

  const handlePatch = async (id, data) => {
    const res = await fetch(`/api/miembros/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.error || 'No se pudo actualizar');
      return;
    }
    const actualizado = await res.json();
    setMiembros((prev) => prev.map((m) => (m.id === id ? actualizado : m)));
  };

  const handleDelete = async (id, nombre) => {
    if (!(await confirmar(`¿Quitar a ${nombre} del equipo?`, { boton: 'Quitar', detalle: 'Sus turnos quedan, pero ya no va a poder entrar.' }))) return;
    const res = await fetch(`/api/miembros/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'No se pudo quitar');
      return;
    }
    setMiembros((prev) => prev.filter((m) => m.id !== id));
    showMsg('Miembro quitado');
  };

  const recesosDelMiembro = (id) => recesos.filter((r) => r.profesionalId === id);

  const toggleRecesos = (id) => {
    setRecesosPara((prev) => (prev === id ? null : id));
    setRecesoForm({ fechaInicio: '', fechaFin: '', motivo: '' });
  };

  const handleAddReceso = async (e, profesionalId) => {
    e.preventDefault();
    if (!recesoForm.fechaInicio || !recesoForm.fechaFin) {
      setError('Completá las fechas del receso');
      return;
    }
    setError('');
    setGuardandoReceso(true);
    try {
      const res = await fetch('/api/recesos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profesionalId,
          fechaInicio: recesoForm.fechaInicio,
          fechaFin: recesoForm.fechaFin,
          motivo: recesoForm.motivo.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo agregar el receso');
        return;
      }
      await fetchRecesos();
      setRecesoForm({ fechaInicio: '', fechaFin: '', motivo: '' });
      showMsg(data.turnosAfectados ? `Días libres cargados. Afecta a ${data.turnosAfectados} turno${data.turnosAfectados === 1 ? '' : 's'}` : 'Días libres cargados');
    } catch {
      setError('Error de conexión');
    } finally {
      setGuardandoReceso(false);
    }
  };

  const handleDeleteReceso = async (r) => {
    if (!(await confirmar('¿Quitar estos días libres?', { boton: 'Quitar', detalle: 'Los turnos ya dados no cambian.' }))) return;
    try {
      const res = await fetch(`/api/recesos/${r.id}`, { method: 'DELETE' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error || 'No se pudo quitar');
        return;
      }
      await fetchRecesos();
      showMsg('Días libres quitados');
    } catch {
      setError('Error de conexión');
    }
  };

  const setPct = (m, value) => {
    const pct = Math.max(0, Math.min(100, Number(value) || 0));
    handlePatch(m.id, { porcentajeComision: pct });
    setMiembros((prev) => prev.map((x) => (x.id === m.id ? { ...x, porcentajeComision: pct } : x)));
  };

  const abrirPermisos = (m) => {
    const actuales = parsePermisos(m.modulosPermitidos);
    setSeleccionados(actuales || MODULOS.map((x) => x.key));
    setPermisosPara(m);
  };

  const togglePermiso = (key) => {
    setSeleccionados((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const guardarPermisos = async () => {
    const todos = MODULOS.map((x) => x.key);
    const esTodo = seleccionados.length === todos.length;
    const esNada = seleccionados.length === 0;
    await handlePatch(permisosPara.id, { modulosPermitidos: esTodo || esNada ? null : seleccionados });
    setPermisosPara(null);
  };

  return (
    <div className={styles.panel}>
      <p className={styles.hint}>
        Cada profesional puede entrar con su propio usuario. Su color y comisión se usan en la agenda y los reportes.
      </p>

      {msg && <div className={styles.msg}>{msg}</div>}
      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.list}>
        {loading ? (
          <div className={styles.empty}>Cargando equipo...</div>
        ) : miembros.length === 0 ? (
          <div className={styles.empty}>Todavía no hay equipo. Agregá a tus profesionales para ver la agenda por columna.</div>
        ) : (
          miembros.map((m) => (
            <div key={m.id} className={styles.miembro}>
              <div className={`${styles.row} ${m.activo ? '' : styles.inactivo}`}>
              <span className={styles.dot} style={{ background: m.color }} />
              <div className={styles.info}>
                <div className={styles.nombre}>{m.nombre}</div>
                <div className={styles.email}>{m.email}</div>
                <div className={styles.alcance}>
                  {parsePermisos(m.modulosPermitidos)
                    ? `Alcance: ${parsePermisos(m.modulosPermitidos).length} módulos`
                    : esAdmin(m)
                      ? 'Acceso total'
                      : 'Default según rol'}
                </div>
              </div>

              {m.rol !== 'DUENIO' ? (
                <select
                  className={styles.select}
                  value={m.rol}
                  onChange={(e) => handlePatch(m.id, { rol: e.target.value })}
                >
                  {ROLES_OPCIONES.map((r) => (
                    <option key={r.key} value={r.key}>{r.label}</option>
                  ))}
                </select>
              ) : (
                <span className={styles.duenio}>Dueño</span>
              )}

              <div className={styles.comision}>
                <label className={styles.comisionLabel}>% comisión</label>
                <div className={styles.comisionInput}>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={m.porcentajeComision ?? 0}
                    onChange={(e) => setPct(m, e.target.value)}
                    className={styles.pct}
                    disabled={!m.activo}
                  />
                  <span>%</span>
                </div>
              </div>

              <div className={styles.actions}>
                <Button variant="ghostAccent" size="sm" className={styles.permisosBtn} title="Qué módulos puede ver" onClick={() => abrirPermisos(m)}>Permisos</Button>
                <Button variant="ghostAccent" size="sm" className={styles.permisosBtn} title="Días libres del profesional" onClick={() => toggleRecesos(m.id)}>
                  Días libres{recesosDelMiembro(m.id).length > 0 ? ` (${recesosDelMiembro(m.id).length})` : ''}
                </Button>
                <select
                  className={styles.selectColor}
                  value={m.color}
                  onChange={(e) => handlePatch(m.id, { color: e.target.value })}
                  title="Color en la agenda"
                >
                  {COLORES.map((c) => (
                    <option key={c} value={c}>● {c}</option>
                  ))}
                </select>
                {m.rol !== 'DUENIO' ? (
                  <>
                    <button
                      className={styles.toggle}
                      title={m.activo ? 'Desactivar (no podrá entrar)' : 'Activar'}
                      onClick={() => handlePatch(m.id, { activo: !m.activo })}
                    >
                      {m.activo ? <Icono nombre="check" size={14} /> : <Icono nombre="x" size={14} />}
                    </button>
                    <Button variant="ghostRed" size="iconSm" className={styles.delete} title="Quitar del equipo" onClick={() => handleDelete(m.id, m.nombre)}><Icono nombre="trash" size={15} /></Button>
                  </>
                ) : null}
              </div>
              </div>

              {recesosPara === m.id && (
                <div className={styles.recesoSection}>
                  <div className={styles.recesoTitulo}>
                    <Icono nombre="calendarRange" size={15} /> Días libres de {m.nombre}
                  </div>
                  {recesosDelMiembro(m.id).length === 0 ? (
                    <p className={styles.recesoVacio}>No tiene días libres cargados. Agregá un rango para que no se le agenden turnos.</p>
                  ) : (
                    <ul className={styles.recesoLista}>
                      {recesosDelMiembro(m.id).map((r) => (
                        <li key={r.id} className={styles.recesoItem}>
                          <span className={styles.recesoRango}>
                            {r.fechaInicio} → {r.fechaFin}
                            {r.motivo ? ` · ${r.motivo}` : ''}
                          </span>
                          <span className={`${styles.recesoAfecta} ${r.turnosAfectados > 0 ? styles.recesoAfectaOn : ''}`}>
                            Afecta {r.turnosAfectados} turno{r.turnosAfectados === 1 ? '' : 's'}
                          </span>
                          <button
                            type="button"
                            className={styles.recesoDelete}
                            title="Quitar días libres"
                            aria-label={`Quitar días libres del ${r.fechaInicio} al ${r.fechaFin}`}
                            onClick={() => handleDeleteReceso(r)}
                          >
                            <Icono nombre="trash" size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form onSubmit={(e) => handleAddReceso(e, m.id)} className={styles.recesoForm}>
                    <input
                      type="date"
                      className={styles.recesoInput}
                      value={recesoForm.fechaInicio}
                      onChange={(e) => setRecesoForm({ ...recesoForm, fechaInicio: e.target.value })}
                      aria-label="Desde"
                    />
                    <input
                      type="date"
                      className={styles.recesoInput}
                      value={recesoForm.fechaFin}
                      onChange={(e) => setRecesoForm({ ...recesoForm, fechaFin: e.target.value })}
                      aria-label="Hasta"
                    />
                    <input
                      type="text"
                      className={styles.recesoInput}
                      value={recesoForm.motivo}
                      onChange={(e) => setRecesoForm({ ...recesoForm, motivo: e.target.value })}
                      placeholder="Motivo (opcional)"
                      aria-label="Motivo"
                    />
                    <Button type="submit" size="sm" disabled={guardandoReceso}>
                      {guardandoReceso ? 'Guardando...' : 'Agregar días libres'}
                    </Button>
                  </form>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {!adding ? (
        <Button variant="secondary" onClick={() => setAdding(true)}>+ Agregar profesional</Button>
      ) : (
        <form onSubmit={handleAdd} className={styles.form}>
          <div className={styles.formGrid}>
            <Input label="Nombre *" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Juan Pérez" />
            <Input label="Email (para entrar) *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value.toLowerCase() })} placeholder="ejemplo@mail.com" />
            <Input label="Contraseña *" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Mínimo 8 caracteres" />
            <div>
              <label className={styles.label}>Rol</label>
              <select className={styles.selectFull} value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
                {ROLES_OPCIONES.map((r) => (
                  <option key={r.key} value={r.key}>{r.label}</option>
                ))}
              </select>
              <p className={styles.rolDesc}>{ROLES_OPCIONES.find((r) => r.key === form.rol)?.desc}</p>
            </div>
            <div className={styles.formColor}>
              <label className={styles.label}>Color en la agenda</label>
              <div className={styles.colorPicker}>
                {COLORES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`${styles.colorBtn} ${form.color === c ? styles.colorOn : ''}`}
                    style={{ background: c }}
                    onClick={() => setForm({ ...form, color: c })}
                  />
                ))}
              </div>
            </div>
            <Input label="% de comisión (0 a 100)" type="number" min="0" max="100" value={form.porcentajeComision} onChange={(e) => setForm({ ...form, porcentajeComision: e.target.value })} />
          </div>
          <div className={styles.formActions}>
            <Button type="submit" size="sm">Guardar profesional</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      {permisosPara && (
        <Modal title={`Permisos de ${permisosPara.nombre}`} onClose={() => setPermisosPara(null)}>
          <p className={styles.permisosHint}>
            Rol: {ROL_ETIQUETA[permisosPara.rol] || permisosPara.rol}. Marcá solo los módulos que puede ver.
            Si quedan todos marcados (o ninguno), se usa el default según su rol.
          </p>
          <div className={styles.permisosList}>
            {MODULOS.map((mod) => (
              <label key={mod.key} className={styles.permisoItem}>
                <input
                  type="checkbox"
                  checked={seleccionados.includes(mod.key)}
                  onChange={() => togglePermiso(mod.key)}
                />
                <span>{mod.label}</span>
              </label>
            ))}
          </div>
          <div className={styles.permisosActions}>
            <Button variant="ghost" size="sm" onClick={() => setPermisosPara(null)}>Cancelar</Button>
            <Button size="sm" onClick={guardarPermisos}>Guardar permisos</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}