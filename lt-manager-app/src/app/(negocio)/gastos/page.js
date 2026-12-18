'use client';

import MenuAcciones from '@/components/ui/MenuAcciones';
import { guardar } from '@/lib/guardar';
import { confirmar } from '@/lib/confirmar';
import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { avisarCaja, useParametro } from '@/lib/accionesRapidas';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import { formatearMonto } from '@/lib/formato';
import Icono from '@/components/ui/Icono';
import styles from './gastos.module.css';

const Grafico = dynamic(() => import('@/components/ui/Grafico'), { ssr: false });

export default function GastosPage() {
  const [gastos, setGastos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  useParametro('nuevo', () => setShowModal(true));
  const [form, setForm] = useState({ concepto: '', monto: '', categoria: '' });
  const [recs, setRecs] = useState([]);
  const [recForm, setRecForm] = useState({ concepto: '', monto: '', categoria: '', diaMes: '' });
  const [recSaving, setRecSaving] = useState(false);

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/gastos');
    const data = await res.json().catch(() => []);
    setGastos(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const fetchRecs = useCallback(async () => {
    const r = await fetch('/api/gastos/recurrentes');
    const d = await r.json();
    setRecs(d.items || []);
  }, []);

  useEffect(() => { fetchRecs(); }, [fetchRecs]);

  const totalGastos = gastos.reduce((acc, g) => acc + Number(g.monto), 0);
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
    avisarCaja();
    await fetchData();
    setShowModal(false);
    setForm({ concepto: '', monto: '', categoria: '' });
  };

  const handleDelete = async (id) => {
    if (!(await confirmar('¿Eliminar este gasto?'))) return;
    if (await guardar(`/api/gastos/${id}`, 'DELETE')) {
      avisarCaja();
      await fetchData();
    }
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
      <div className={styles.barra}>
        <h2 className={styles.subtitulo}>Gastos</h2>
        <Button onClick={() => setShowModal(true)}><Icono nombre="plus" size={18} /> Anotar gasto</Button>
      </div>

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

      <details className={styles.fijos}>
        <summary>Gastos fijos{recs.length > 0 ? `: ${recs.length} por mes` : ''}</summary>
        <div className={styles.recShell}>
          <Card className={styles.recCard}>
            <div className={styles.recTitle}><Icono nombre="refresh" size={16} /> Gastos fijos</div>
            <p className={styles.recHint}>
              Los cargás una vez y se anotan solos todos los meses, el día que elijas.
            </p>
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
      </details>
    </div>
  );
}