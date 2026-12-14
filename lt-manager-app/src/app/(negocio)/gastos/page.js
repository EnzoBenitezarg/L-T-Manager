'use client';

import MenuAcciones from '@/components/ui/MenuAcciones';
import { guardar } from '@/lib/guardar';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { METODO_ETIQUETA, formatearMonto } from '@/lib/formato';
import Icono from '@/components/ui/Icono';
import styles from './gastos.module.css';

const Grafico = dynamic(() => import('@/components/ui/Grafico'), { ssr: false });

function toDateString(date) {
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
}

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];

export default function GastosPage() {
  const [gastos, setGastos] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ concepto: '', monto: '', categoria: '' });
  const [inicial, setInicial] = useState(0);
  const [conteoReal, setConteoReal] = useState('');
  const [cajaHistorial, setCajaHistorial] = useState([]);
  const [cajaSaved, setCajaSaved] = useState('');
  const [tab, setTab] = useState('gastos');
  const [recs, setRecs] = useState([]);
  const [recMeta, setRecMeta] = useState(null);
  const [recForm, setRecForm] = useState({ concepto: '', monto: '', categoria: '', diaMes: '' });
  const [recSaving, setRecSaving] = useState(false);

  const fetchData = useCallback(async () => {
    const [gRes, pRes, cRes] = await Promise.all([fetch('/api/gastos'), fetch('/api/cobros'), fetch('/api/caja')]);
    setGastos(await gRes.json());
    setPagos(await pRes.json());
    const caja = await cRes.json();
    setResumen(caja.resumen || null);
    if (caja.caja) {
      setInicial(caja.caja.apertura || 0);
      setConteoReal(caja.caja.conteoReal != null ? String(caja.caja.conteoReal) : '');
    }
    setCajaHistorial(caja.historial || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const fetchRecs = useCallback(async () => {
    const r = await fetch('/api/gastos/recurrentes');
    const d = await r.json();
    setRecs(d.items || []);
    setRecMeta({ diaHoy: d.diaHoy, mesActual: d.mesActual, proximaAplicacion: d.proximaAplicacion });
  }, []);

  useEffect(() => { fetchRecs(); }, [fetchRecs]);

  const guardarCaja = async ({ apertura, conteoReal }) => {
    const payload = {};
    if (apertura != null) payload.apertura = apertura;
    if (conteoReal != null) payload.conteoReal = conteoReal;
    if (!(await guardar('/api/caja', 'POST', payload))) return;
    const cRes = await fetch('/api/caja');
    const caja = await cRes.json();
    setResumen(caja.resumen || null);
    setCajaHistorial(caja.historial || []);
    setCajaSaved('Guardado');
    setTimeout(() => setCajaSaved(''), 2500);
  };

  const hoy = toDateString(new Date());

  const gastosHoyLocal = gastos
    .filter((g) => toDateString(new Date(g.fecha)) === hoy)
    .reduce((acc, g) => acc + Number(g.monto), 0);

  const cobrosHoy = pagos
    .filter((p) => toDateString(new Date(p.fecha)) === hoy)
    .reduce((acc, p) => acc + Number(p.monto) + Number(p.propina || 0), 0);

  // El resumen del backend ya incluye turnos (cobros) + ventas de productos + propinas + gastos.
  const ingresosHoy = resumen != null ? resumen.totalIngresos : cobrosHoy;
  const gastosHoyFinal = resumen != null ? resumen.gastosHoy : gastosHoyLocal;

  const totalGastos = gastos.reduce((acc, g) => acc + Number(g.monto), 0);
  // Lo calcula el servidor con la apertura guardada; acá se suma lo que se está escribiendo.
  const esperadoCaja = resumen
    ? resumen.esperado - resumen.apertura + (Number(inicial) || 0)
    : (Number(inicial) || 0) + ingresosHoy - gastosHoyFinal;

  const porCategoria = gastos.reduce((acc, g) => {
    if (g.categoria) acc[g.categoria] = (acc[g.categoria] || 0) + Number(g.monto);
    return acc;
  }, {});
  const gastosPorCategoria = Object.entries(porCategoria)
    .map(([nombre, valor]) => ({ label: nombre, value: Math.round(valor * 100) / 100 }))
    .sort((a, b) => b.value - a.value);
  const totalPorCat = gastosPorCategoria.reduce((a, b) => a + b.value, 0);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const ok = await guardar('/api/gastos', 'POST', form);
    setSaving(false);
    if (!ok) return;
    await fetchData();
    setShowModal(false);
    setForm({ concepto: '', monto: '', categoria: '' });
  };

  const handleDelete = async (id) => {
    if (!(await confirmar('¿Eliminar este gasto?'))) return;
    if (await guardar(`/api/gastos/${id}`, 'DELETE')) await fetchData();
  };

  const handleSaveRec = async (e) => {
    e.preventDefault();
    setRecSaving(true);
    const ok = await guardar('/api/gastos/recurrentes', 'POST', { ...recForm, monto: Number(recForm.monto), diaMes: Number(recForm.diaMes) });
    setRecSaving(false);
    if (!ok) return;
    await fetchRecs();
    setRecForm({ concepto: '', monto: '', categoria: '', diaMes: '' });
  };

  const handleDeleteRec = async (id) => {
    if (!(await confirmar('¿Eliminar este gasto fijo?', { detalle: 'No se va a anotar más. Los que ya están anotados quedan.' }))) return;
    if (await guardar(`/api/gastos/recurrentes/${id}`, 'DELETE')) await fetchRecs();
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Gastos y caja"
        action={<Button onClick={() => setShowModal(true)}><Icono nombre="plus" size={18} /> Anotar gasto</Button>}
      />

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${tab === 'gastos' ? styles.tabActive : ''}`} onClick={() => setTab('gastos')}>
          Gastos
        </button>
        <button className={`${styles.tab} ${tab === 'recurrentes' ? styles.tabActive : ''}`} onClick={() => setTab('recurrentes')}>
          Gastos fijos
        </button>
      </div>

      {tab === 'gastos' && (
        <>
      {/* Caja diaria */}
      <Card className={styles.caja}>
        <div className={styles.cajaTitle}><Icono nombre="cash" size={16} /> Caja del día</div>
        <div className={styles.cajaGrid}>
          <div className={styles.cajaStat}>
            <div className={styles.cajaLabel}>Entró hoy</div>
            <div className={styles.cajaValue}>${ingresosHoy.toLocaleString('es-AR')}</div>
          </div>
          <div className={styles.cajaStat}>
            <div className={styles.cajaLabel}>Salió hoy</div>
            <div className={styles.cajaValue}>{gastosHoyFinal > 0 ? '-' : ''}${gastosHoyFinal.toLocaleString('es-AR')}</div>
          </div>
          <div className={styles.cajaStat}>
            <div className={styles.cajaLabel}>Con cuánto abriste</div>
            <div className={styles.cajaInputRow}>
              <Input type="number" value={inicial} onChange={(e) => setInicial(Number(e.target.value))} placeholder="¿Cuánto arrancaste?" />
              <Button size="sm" variant="secondary" onClick={() => guardarCaja({ apertura: inicial })}>Guardar</Button>
            </div>
          </div>
          <div className={styles.cajaStat}>
            <div className={styles.cajaLabel}>Tiene que haber en el cajón</div>
            <div className={`${styles.cajaValue} ${esperadoCaja < 0 ? styles.negativo : ''}`}>${esperadoCaja.toLocaleString('es-AR')}</div>
          </div>
        </div>

        {(resumen && (resumen.totalIngresos > 0 || resumen.propinas > 0)) && (
          <div className={styles.metodos}>
            <div className={styles.cajaLabel}>Cómo pagaron</div>
            <div className={styles.metodosRow}>
              {METODOS.map((m) => {
                const val = resumen.ingresosPorMetodo?.[m] || 0;
                return (
                  <span key={m} className={`${styles.metodoChip} ${val === 0 ? styles.metodoChipOff : ''}`}>
                    {METODO_ETIQUETA[m] || m} · ${val.toLocaleString('es-AR')}
                  </span>
                );
              })}
              {resumen.propinas > 0 && (
                <span className={styles.metodoChip}><Icono nombre="plus" size={14} /> Propinas · ${resumen.propinas.toLocaleString('es-AR')}</span>
              )}
            </div>
          </div>
        )}

        <div className={styles.cajaConteo}>
          <div className={styles.cajaLabel}>Contá los billetes al cerrar</div>
          <div className={styles.cajaInputRow}>
            <Input type="number" value={conteoReal} onChange={(e) => setConteoReal(e.target.value)} placeholder="¿Cuánto hay?" />
            <Button size="sm" variant="secondary" onClick={() => guardarCaja({ conteoReal: Number(conteoReal) })} disabled={conteoReal === ''}>Guardar</Button>
          </div>
          {conteoReal !== '' && (
            <div className={styles.diferencia}>
              {Math.round(Number(conteoReal) - esperadoCaja) === 0 ? (
                <strong>La caja cierra justo.</strong>
              ) : (
                <strong>
                  {Number(conteoReal) > esperadoCaja ? 'Sobran' : 'Faltan'} ${Math.abs(Number(conteoReal) - esperadoCaja).toLocaleString('es-AR')}
                </strong>
              )}
            </div>
          )}
          {cajaSaved && <div className={styles.cajaSaved}>{cajaSaved}</div>}
        </div>
      </Card>

      {cajaHistorial.length > 0 && (
        <Card className={styles.cajaHistorial}>
          <div className={styles.cajaTitle}><Icono nombre="calendar" size={16} /> Cajas anteriores</div>
          <div className={styles.cajaHistList}>
            {cajaHistorial.map((c) => (
              <div key={c.id} className={styles.cajaHistItem}>
                <span className={styles.cajaHistFecha}>{new Date(c.fecha).toLocaleDateString('es-AR')}</span>
                <span className={styles.cajaHistVal}>Abrió con ${Number(c.apertura).toLocaleString('es-AR')}</span>
                <span className={styles.cajaHistVal}>
                  Cerró con {c.conteoReal != null ? `$${Number(c.conteoReal).toLocaleString('es-AR')}` : '—'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className={styles.totalBar}>
        <span>Total de gastos anotados</span>
        <strong>${totalGastos.toLocaleString('es-AR')}</strong>
      </div>

      {gastosPorCategoria.length > 0 && (
        <Card className={styles.gastosDonut}>
          <div className={styles.cajaTitle}><Icono nombre="tag" size={16} /> Gastos por categoría</div>
          <Grafico
            type="donut"
            data={gastosPorCategoria}
            height={210}
            formatearValor={formatearMonto}
            centro={{ valor: formatearMonto(totalPorCat), etiqueta: 'Total' }}
          />
        </Card>
      )}

      {loading ? (
        <div className={styles.empty}>Cargando...</div>
      ) : gastos.length === 0 ? (
        <div className={styles.empty}>Todavía no anotaste ningún gasto.</div>
      ) : (
        <div className={styles.list}>
          {gastos.map((g) => (
            <Card key={g.id} className={styles.gastoCard}>
              <div className={styles.gastoInfo}>
                <div className={styles.gastoConcepto}>{g.concepto}</div>
                {g.categoria && <div className={styles.gastoCategoria}>{g.categoria}</div>}
              </div>
              <div className={styles.gastoRight}>
                <div className={styles.gastoMonto}>-${Number(g.monto).toLocaleString('es-AR')}</div>
                <div className={styles.gastoFecha}>{new Date(g.fecha).toLocaleDateString('es-AR')}</div>
                <MenuAcciones
                  label={`Opciones de ${g.concepto}`}
                  items={[{ id: 'eliminar', label: 'Eliminar', icono: 'trash', tono: 'danger', onClick: () => handleDelete(g.id) }]}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      {showModal && (
        <Modal title="Anotar gasto" onClose={() => setShowModal(false)}>
          <form onSubmit={handleSave} className={styles.form}>
            <Input label="Concepto *" value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} required placeholder="Ej: Compra de insumos" />
            <Input label="Monto ($) *" type="number" min="0" step="0.01" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} required />
            <Input label="Categoría (opcional)" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} placeholder="Ej: Insumos, Alquiler, Servicios" />
            <div className={styles.formActions}>
              <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar gasto'}</Button>
            </div>
          </form>
        </Modal>
      )}
        </>
      )}

      {tab === 'recurrentes' && (
        <div className={styles.recShell}>
          <Card className={styles.recCard}>
            <div className={styles.recTitle}><Icono nombre="refresh" size={16} /> Gastos fijos</div>
            <p className={styles.recHint}>
              Los cargás una vez y se anotan solos todos los meses, el día que elijas.
            </p>
            {recMeta && (
              <div className={styles.recMeta}>
                <span>Día de hoy: <strong>{recMeta.diaHoy}</strong></span>
                <span>Mes actual: <strong>{recMeta.mesActual}</strong></span>
                <span>Próxima aplicación: <strong>{recMeta.proximaAplicacion || '—'}</strong></span>
              </div>
            )}
            {recs.length === 0 ? (
              <div className={styles.empty}>Todavía no cargaste gastos fijos, como el alquiler o la luz.</div>
            ) : (
              <div className={styles.recList}>
                {recs.map((it) => (
                  <div key={it.id} className={styles.recItem}>
                    <div className={styles.recInfo}>
                      <div className={styles.recConcepto}>{it.concepto}</div>
                      <div className={styles.recSub}>
                        {it.categoria && <span>{it.categoria}</span>}
                        <span>Se registra el día {it.diaMes} de cada mes</span>
                      </div>
                    </div>
                    <div className={styles.recRight}>
                      <div className={styles.recMonto}>${Number(it.monto).toLocaleString('es-AR')}</div>
                      <button className={styles.recDelete} onClick={() => handleDeleteRec(it.id)} aria-label="Eliminar gasto fijo">
                        <Icono nombre="trash" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className={styles.recCard}>
            <div className={styles.recTitle}>Nuevo gasto fijo</div>
            <form onSubmit={handleSaveRec} className={styles.form}>
              <Input label="Concepto *" value={recForm.concepto} onChange={(e) => setRecForm({ ...recForm, concepto: e.target.value })} required placeholder="Ej: Alquiler local" />
              <Input label="Monto ($) *" type="number" min="0" step="0.01" value={recForm.monto} onChange={(e) => setRecForm({ ...recForm, monto: e.target.value })} required />
              <Input label="Categoría (opcional)" value={recForm.categoria} onChange={(e) => setRecForm({ ...recForm, categoria: e.target.value })} placeholder="Ej: Alquiler, Servicios" />
              <Input label="Día del mes (1-28) *" type="number" min="1" max="28" step="1" value={recForm.diaMes} onChange={(e) => setRecForm({ ...recForm, diaMes: e.target.value })} required />
              <div className={styles.formActions}>
                <Button type="submit" disabled={recSaving}>{recSaving ? 'Guardando...' : 'Guardar gasto fijo'}</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}