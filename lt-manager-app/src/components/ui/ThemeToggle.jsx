'use client';

import { useState, useEffect } from 'react';
import { getTheme, toggleTheme } from '@/lib/theme';
import styles from './ThemeToggle.module.css';

export default function ThemeToggle({ variant = 'default', showLabel = false, className = '' }) {
  const [theme, setTheme] = useState('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(getTheme());
    setMounted(true);

    const handleThemeChange = (e) => {
      setTheme(e.detail.theme);
    };

    window.addEventListener('lt-theme-change', handleThemeChange);
    return () => window.removeEventListener('lt-theme-change', handleThemeChange);
  }, []);

  const handleToggle = () => {
    const next = toggleTheme();
    setTheme(next);
  };

  const isDark = mounted && theme === 'dark';

  const variantClass =
    variant === 'compact'
      ? styles.compact
      : variant === 'sidebar'
      ? styles.sidebarVariant
      : '';

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={`${styles.toggleBtn} ${variantClass} ${className}`}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
    >
      <span className={styles.icon} aria-hidden="true">
        {isDark ? (
          // Sol (para pasar a claro)
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41m14.14-14.14l-1.41 1.41"/>
          </svg>
        ) : (
          // Luna (para pasar a oscuro)
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
          </svg>
        )}
      </span>
      {showLabel && (
        <span>{isDark ? 'Modo claro' : 'Modo oscuro'}</span>
      )}
    </button>
  );
}
