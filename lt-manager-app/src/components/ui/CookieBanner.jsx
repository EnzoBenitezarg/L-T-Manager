'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import styles from './CookieBanner.module.css';
import {
  VERSION_COOKIES,
  consentimientoVigente,
  leerConsentimiento,
  guardarConsentimiento,
} from '@/lib/consentimiento';

export const EVENTO_ABRIR_COOKIES = 'lt:cookies-abrir';

export default function CookieBanner() {
  const [abierto, setAbierto] = useState(false);
  const [configurando, setConfigurando] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    if (!consentimientoVigente()) {
      setAbierto(true);
    } else {
      const previo = leerConsentimiento();
      setAnalytics(!!previo?.analytics);
    }
    const abrir = () => {
      setConfigurando(true);
      setAbierto(true);
    };
    window.addEventListener(EVENTO_ABRIR_COOKIES, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_COOKIES, abrir);
  }, []);

  async function registrar(decision) {
    const datos = guardarConsentimiento({ analytics: decision });
    setAbierto(false);
    setConfigurando(false);
    try {
      await fetch('/api/consentimiento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
    } catch {
      // best-effort
    }
  }

  if (!abierto) return null;

  return (
    <div className={styles.wrap} role="dialog" aria-modal="false" aria-label="Preferencias de cookies">
      <div className={styles.card}>
        <div className={styles.cabecera}>
          <strong className={styles.titulo}>Cookies</strong>
          <p className={styles.texto}>
            Usamos cookies necesarias para que la app funcione y, con tu permiso, cookies de
            analítica para mejorarla. Podés leer la{' '}
            <Link href="/legal/cookies" className={styles.link}>Política de Cookies</Link> y la{' '}
            <Link href="/legal/privacidad" className={styles.link}>Política de Privacidad</Link>.
          </p>
        </div>

        {configurando && (
          <div className={styles.opciones}>
            <label className={`${styles.opcion} ${styles.opcionFija}`}>
              <input type="checkbox" checked disabled />
              <span>
                <strong>Necesarias</strong>
                <small>Sesión, seguridad y preferencias. Siempre activas.</small>
              </span>
            </label>
            <label className={styles.opcion}>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
              />
              <span>
                <strong>Analítica</strong>
                <small>Nos ayudan a entender el uso para mejorar el producto.</small>
              </span>
            </label>
          </div>
        )}

        <div className={styles.acciones}>
          {configurando ? (
            <>
              <Button variant="secondary" size="sm" type="button" onClick={() => registrar(false)}>
                Solo necesarias
              </Button>
              <Button size="sm" type="button" onClick={() => registrar(analytics)}>
                Guardar preferencias
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" type="button" onClick={() => registrar(false)}>
                Rechazar
              </Button>
              <Button variant="ghost" size="sm" type="button" onClick={() => setConfigurando(true)}>
                Configurar
              </Button>
              <Button size="sm" type="button" onClick={() => registrar(true)}>
                Aceptar todo
              </Button>
            </>
          )}
        </div>
        <span className={styles.version}>Versión {VERSION_COOKIES}</span>
      </div>
    </div>
  );
}
