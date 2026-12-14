'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { DIAS_TRIAL } from '@/lib/planes';
import styles from './plan.module.css';

function PlanFormInner({ planes }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [seleccion, setSeleccion] = useState(planes.find((p) => p.destacado)?.key);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [estadoPago, setEstadoPago] = useState('');
  const [pagosConfigurados, setPagosConfigurados] = useState(true);
  const [puedeTrial, setPuedeTrial] = useState(false);
  const esperandoRetorno = useRef(false);

  useEffect(() => {
    const volvioDePago = searchParams.get('mp') === 'retorno';
    if (!volvioDePago) return;

    // Vuelta de MercadoPago: el webhook puede procesar con algunos segundos de
    // demora, así que se consulta el estado del plan hasta confirmarlo.
    esperandoRetorno.current = true;
    setEstadoPago('Esperando confirmación del pago...');

    const check = async () => {
      try {
        const res = await fetch('/api/auth/plan');
        const data = await res.json();
        if (data.planConfirmado) {
          router.push('/dashboard');
          return;
        }
        setTimeout(check, 2500);
      } catch {
        setTimeout(check, 2500);
      }
    };
    const timer = setTimeout(check, 2500);
    return () => clearTimeout(timer);
  }, [searchParams, router]);

  useEffect(() => {
    fetch('/api/auth/plan')
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.pagosConfigurados === 'boolean') setPagosConfigurados(d.pagosConfigurados);
        if (typeof d.puedeTrial === 'boolean') setPuedeTrial(d.puedeTrial);
      })
      .catch(() => {});
  }, []);

  async function elegirPlan(key) {
    setError('');
    setLoading(true);
    setEstadoPago('');
    try {
      const res = await fetch('/api/auth/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: key }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo guardar el plan');
        setLoading(false);
        return;
      }

      // Plan pago con MercadoPago: redirigir al checkout.
      if (data.requierePago && data.init_point) {
        // Buscá el init point de sandbox si el access token es de pruebas.
        const url = data.sandbox_init_point || data.init_point;
        setEstadoPago('Te llevamos al pago seguro...');
        window.location.href = url;
        return;
      }

      // Sin MercadoPago configurado (modo desarrollo): acceso directo.
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Error de conexión');
      setLoading(false);
    }
  }

  const planSeleccionado = planes.find((x) => x.key === seleccion);

  return (
    <div>
      {pagosConfigurados && (
        <p className={styles.pagoNota}>
          Los planes pagos se cobran con tarjeta vía <strong>MercadoPago</strong>. El panel se habilita
          cuando se confirma el pago.
        </p>
      )}

      <div className={styles.planes}>
        {planes.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setSeleccion(p.key)}
            aria-pressed={seleccion === p.key}
            className={`${styles.plan} ${seleccion === p.key ? styles.planActive : ''} ${
              p.destacado ? styles.planDestacado : ''
            }`}
          >
            {p.destacado && <span className={styles.planBadge}>Más elegido</span>}
            <div className={styles.planNombre}>{p.nombre}</div>
            <div className={styles.planPrecio}>
              {p.precio} <span className={styles.planPeriodo}>{p.periodo}</span>
            </div>
            <p className={styles.planTagline}>{p.tagline}</p>
            <ul className={styles.planList}>
              {p.features.map((f) => (
                <li key={f} className={styles.planItem}>
                  <span className={styles.planCheck}>✓</span>
                  {f}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}
      {estadoPago && <div className={styles.pagoEspera}>{estadoPago}</div>}

      {puedeTrial && !loading && !estadoPago && (
        <button type="button" className={styles.trialBtn} onClick={() => elegirPlan('TRIAL')}>
          O probá gratis {DIAS_TRIAL} días, sin tarjeta
        </button>
      )}

      <button
        type="button"
        className={styles.confirmar}
        disabled={loading}
        onClick={() => {
          if (planSeleccionado) elegirPlan(planSeleccionado.key);
        }}
      >
        {loading
          ? 'Procesando...'
          : pagosConfigurados
          ? `Pagar ${planSeleccionado?.precio} e ingresar`
          : `Elegir ${planSeleccionado?.nombre} y entrar`}
      </button>

      <p className={styles.hint}>Podés cambiar de plan más adelante desde la configuración.</p>
      <p className={styles.legalNota}>
        Al suscribirte aceptás los{' '}
        <Link href="/legal/terminos#suscripcion">Términos y Condiciones</Link>. Tenés derecho de
        arrepentimiento dentro de los 10 días (art. 34, Ley 24.240): escribinos a{' '}
        <a href="mailto:soporte@ltmanager.com">soporte@ltmanager.com</a> y te devolvemos el importe.
      </p>
      <Link href="/" className={styles.backLink}>
        Volver al inicio
      </Link>
    </div>
  );
}

export default function PlanForm(props) {
  return (
    <Suspense fallback={null}>
      <PlanFormInner {...props} />
    </Suspense>
  );
}