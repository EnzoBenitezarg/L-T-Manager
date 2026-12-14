'use client';

import { planPorKey } from '@/lib/planes';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import { toast } from '@/components/ui/Toast';
import styles from './page.module.css';

const nombrePlan = (key) => planPorKey(key)?.nombre || (key === 'TRIAL' ? 'Prueba gratis' : key);

function fechaCorta(valor) {
  if (!valor) return null;
  return new Date(valor).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export default function PerfilPage() {
  const router = useRouter();
  const [cuenta, setCuenta] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [modalPlan, setModalPlan] = useState(false);
  const [cancelando, setCancelando] = useState(false);

  const [modalBaja, setModalBaja] = useState(false);
  const [pasoBaja, setPasoBaja] = useState(1);
  const [password, setPassword] = useState('');
  const [confirmarTexto, setConfirmarTexto] = useState('');
  const [eliminando, setEliminando] = useState(false);
  const [errorBaja, setErrorBaja] = useState('');

  useEffect(() => {
    fetch('/api/cuenta')
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setCuenta(d);
      })
      .catch(() => toast.error('No se pudo cargar la cuenta'))
      .finally(() => setCargando(false));
  }, []);

  async function cancelarPlan() {
    setCancelando(true);
    try {
      const res = await fetch('/api/cuenta/cancelar-plan', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'No se pudo cancelar el plan');
        return;
      }
      setCuenta((c) => ({
        ...c,
        plan: data.plan,
        planConfirmado: data.planConfirmado,
        planCanceladoEn: data.canceladoEn ?? null,
        planVence: data.efectivo ? c.planVence : null,
      }));
      setModalPlan(false);
      toast.success(
        data.efectivo
          ? `Tu plan sigue activo hasta el ${fechaCorta(data.efectivo)}`
          : 'Diste de baja el plan'
      );
    } catch {
      toast.error('Error de conexión');
    } finally {
      setCancelando(false);
    }
  }

  function abrirBaja() {
    setPasoBaja(1);
    setPassword('');
    setConfirmarTexto('');
    setErrorBaja('');
    setModalBaja(true);
  }

  async function eliminarCuenta() {
    setErrorBaja('');
    setEliminando(true);
    try {
      const res = await fetch('/api/cuenta/eliminar', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          cuenta?.tienePassword ? { password } : { confirmar: confirmarTexto }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBaja(data.error || 'No se pudo eliminar la cuenta');
        return;
      }
      router.push('/?deleted=1');
      router.refresh();
    } catch {
      setErrorBaja('Error de conexión');
    } finally {
      setEliminando(false);
    }
  }

  const vencido = Boolean(cuenta?.planVencido);
  const deBaja = Boolean(cuenta?.planCanceladoEn) && !vencido;
  const vence = fechaCorta(cuenta?.planVence);
  const puedeConfirmar = cuenta?.tienePassword ? password.length > 0 : confirmarTexto === 'ELIMINAR';

  return (
    <div>
      <PageHeader title="Mi cuenta" subtitle="Tu plan, tus datos y las opciones de privacidad." />

      <div className={styles.grid}>
        <Card className={styles.bloque}>
          <h2 className={styles.titulo}>Cuenta</h2>
          {cargando ? (
            <p className={styles.valor}>Cargando…</p>
          ) : (
            <dl className={styles.datos}>
              <div className={styles.fila}>
                <dt>Nombre</dt>
                <dd>{cuenta?.nombre || '—'}</dd>
              </div>
              <div className={styles.fila}>
                <dt>Email</dt>
                <dd>{cuenta?.email || '—'}</dd>
              </div>
              <div className={styles.fila}>
                <dt>Ingreso</dt>
                <dd>{cuenta?.tienePassword ? 'Email y contraseña' : 'Google'}</dd>
              </div>
            </dl>
          )}
        </Card>

        <Card className={styles.bloque}>
          <h2 className={styles.titulo}>Plan</h2>
          {cargando ? (
            <p className={styles.valor}>Cargando…</p>
          ) : (
            <>
              <div className={styles.planLinea}>
                <span className={styles.planNombre}>{nombrePlan(cuenta?.plan)}</span>
                {vencido ? (
                  <span className={`${styles.pill} ${styles.pillVencido}`}>Vencido</span>
                ) : deBaja ? (
                  <span className={`${styles.pill} ${styles.pillBaja}`}>Baja al vencer</span>
                ) : (
                  <span className={`${styles.pill} ${styles.pillActivo}`}>Activo</span>
                )}
              </div>
              {vence && <p className={styles.valor}>Vence el {vence}</p>}
              {deBaja && (
                <p className={styles.aviso}>
                  Diste de baja el plan: seguís con acceso hasta el vencimiento y después el panel
                  queda bloqueado. Tus datos se conservan.
                </p>
              )}
              {vencido && (
                <p className={styles.avisoVencido}>
                  El plan venció y el panel quedó bloqueado. Tus datos siguen guardados: elegí un
                  plan para volver a entrar.
                </p>
              )}
              <div className={styles.acciones}>
                <Link href="/plan?cambiar=1" className={styles.enlace}>
                  {vencido ? 'Contratar un plan' : 'Cambiar de plan'}
                </Link>
                {!deBaja && !vencido && (
                  <Button variant="ghostRed" size="sm" onClick={() => setModalPlan(true)}>
                    Cancelar plan
                  </Button>
                )}
              </div>
              <p className={styles.nota}>
                Al contratar aceptás los{' '}
                <Link href="/legal/terminos#suscripcion">Términos y Condiciones</Link>. Podés
                arrepentirte dentro de los 10 días (art. 34, Ley 24.240).
              </p>
            </>
          )}
        </Card>

        <Card className={styles.bloque}>
          <h2 className={styles.titulo}>Privacidad de datos</h2>
          <p className={styles.valor}>
            Manejamos tus datos según la normativa argentina (Ley 25.326) y, cuando corresponde,
            el RGPD. Podés consultar, rectificar, actualizar o suprimir tu información.
          </p>
          <ul className={styles.enlaces}>
            <li>
              <Link href="/legal/privacidad">Política de Privacidad</Link>
            </li>
            <li>
              <Link href="/legal/seguridad">Seguridad y retención</Link>
            </li>
            <li>
              <Link href="/legal/cookies">Política de Cookies</Link>
            </li>
          </ul>
          <p className={styles.valor}>
            Para ejercer tus derechos escribí a{' '}
            <a href="mailto:privacidad@ltmanager.com">privacidad@ltmanager.com</a>.
          </p>
        </Card>

        <Card className={`${styles.bloque} ${styles.bloquePeligro}`}>
          <h2 className={styles.titulo}>Eliminar cuenta</h2>
          <p className={styles.valor}>
            Borra tu cuenta y tus datos de forma permanente. Es irreversible: si tenés un plan pago
            vigente, primero considerá cancelarlo.
          </p>
          <div className={styles.acciones}>
            <Button variant="ghostRed" size="sm" onClick={abrirBaja}>
              Eliminar mi cuenta
            </Button>
          </div>
        </Card>
      </div>

      {modalPlan && (
        <Modal title="Cancelar plan" onClose={() => setModalPlan(false)}>
          <p className={styles.modalTexto}>
            ¿Confirmás que querés cancelar tu plan <strong>{nombrePlan(cuenta?.plan)}</strong>?
            {vence
              ? ` Conservás el acceso hasta el ${vence} y después no se renueva.`
              : ' El panel se bloquea al confirmar; tus datos se conservan.'}
          </p>
          <div className={styles.modalAcciones}>
            <Button variant="secondary" onClick={() => setModalPlan(false)} disabled={cancelando}>
              Volver
            </Button>
            <Button variant="ghostRed" onClick={cancelarPlan} disabled={cancelando}>
              {cancelando ? 'Cancelando…' : 'Sí, cancelar plan'}
            </Button>
          </div>
        </Modal>
      )}

      {modalBaja && (
        <Modal title="Eliminar cuenta" onClose={() => setModalBaja(false)}>
          {pasoBaja === 1 && (
            <>
              <p className={styles.modalTexto}>
                Esta acción <strong>borra tu cuenta y todos tus datos</strong> (negocios, clientes,
                turnos, ventas y mensajes) de forma permanente. No se puede deshacer.
              </p>
              <div className={styles.modalAcciones}>
                <Button variant="secondary" onClick={() => setModalBaja(false)}>
                  Cancelar
                </Button>
                <Button variant="ghostRed" onClick={() => setPasoBaja(2)}>
                  Entiendo, continuar
                </Button>
              </div>
            </>
          )}

          {pasoBaja === 2 && (
            <>
              <p className={styles.modalTexto}>
                {cuenta?.tienePassword
                  ? 'Confirmá tu identidad ingresando tu contraseña.'
                  : 'Para confirmar, escribí la palabra ELIMINAR.'}
              </p>
              {cuenta?.tienePassword ? (
                <Input
                  label="Contraseña"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  error={errorBaja}
                />
              ) : (
                <Input
                  label="Escribí ELIMINAR"
                  value={confirmarTexto}
                  onChange={(e) => setConfirmarTexto(e.target.value)}
                  placeholder="ELIMINAR"
                  error={errorBaja}
                />
              )}
              <div className={styles.modalAcciones}>
                <Button variant="secondary" onClick={() => setPasoBaja(1)} disabled={eliminando}>
                  Atrás
                </Button>
                <Button
                  variant="ghostRed"
                  onClick={eliminarCuenta}
                  disabled={eliminando || !puedeConfirmar}
                >
                  {eliminando ? 'Eliminando…' : 'Eliminar definitivamente'}
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
