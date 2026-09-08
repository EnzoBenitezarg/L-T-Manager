import React from 'react';
import Icono from './Icono';
import styles from './TabBar.module.css';

export default function TabBar({ tabs, activeKey, onChange, className = '' }) {
  return (
    <div className={`${styles.tabs} ${className}`} role="tablist">
      {tabs.map((t) => {
        const activo = activeKey === t.key;
        return (
          <button
            key={t.key}
            role="tab"
            aria-selected={activo}
            className={`${styles.tab} ${activo ? styles.active : ''}`}
            onClick={() => onChange(t.key)}
            type="button"
          >
            {t.icono && <Icono nombre={t.icono} size={16} />}
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}