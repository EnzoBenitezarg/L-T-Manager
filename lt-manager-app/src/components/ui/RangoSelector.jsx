'use client';

import { useState } from 'react';
import DatePicker from '@/components/ui/DatePicker';
import { toDateString } from '@/lib/fecha';
import styles from './RangoSelector.module.css';

const PRESETS = [7, 30, 90];

// Selector de rango de fechas: presets 7/30/90 días o rango custom (desde/hasta).
// value: { tipo: 'preset', dias } | { tipo: 'custom', desde, hasta }
export default function RangoSelector({ value, onChange }) {
  const esCustom = value?.tipo === 'custom';
  const [desde, setDesde] = useState(esCustom ? value.desde : null);
  const [hasta, setHasta] = useState(esCustom ? value.hasta : null);

  const entrarCustom = () => {
    const hoy = new Date();
    const d = desde || toDateString(new Date(hoy.getTime() - 29 * 86400000));
    const h = hasta || toDateString(hoy);
    setDesde(d);
    setHasta(h);
    onChange({ tipo: 'custom', desde: d, hasta: h });
  };

  const cambiarDesde = (v) => {
    setDesde(v);
    if (v && hasta && v <= hasta) onChange({ tipo: 'custom', desde: v, hasta });
  };

  const cambiarHasta = (v) => {
    setHasta(v);
    if (v && desde && desde <= v) onChange({ tipo: 'custom', desde, hasta: v });
  };

  return (
    <div className={styles.row}>
      {PRESETS.map((d) => (
        <button
          key={d}
          type="button"
          className={`${styles.btn} ${value?.tipo === 'preset' && value.dias === d ? styles.activo : ''}`}
          onClick={() => onChange({ tipo: 'preset', dias: d })}
          aria-pressed={value?.tipo === 'preset' && value.dias === d}
        >
          {d} días
        </button>
      ))}
      <button
        type="button"
        className={`${styles.btn} ${esCustom ? styles.activo : ''}`}
        onClick={entrarCustom}
        aria-pressed={esCustom}
      >
        Rango
      </button>
      {esCustom && (
        <div className={styles.custom}>
          <DatePicker value={desde} onSelect={cambiarDesde} placeholder="Desde" />
          <span className={styles.sep}>al</span>
          <DatePicker value={hasta} onSelect={cambiarHasta} placeholder="Hasta" />
        </div>
      )}
    </div>
  );
}