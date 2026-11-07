// Cuenta de demostración: solo existe si el entorno la habilita.
// En producción queda apagada salvo que se ponga DEMO_ENABLED=1 a propósito.
export function demoHabilitada() {
  if (process.env.DEMO_ENABLED === '1') return true;
  if (process.env.DEMO_ENABLED === '0') return false;
  return process.env.NODE_ENV !== 'production';
}

export function emailDemo() {
  return process.env.DEMO_EMAIL || 'demo@ltmanager.com';
}

// Lo que ve el cliente para decidir si muestra el botón. Se inlinea en el build:
// con NEXT_PUBLIC_DEMO distinto de "1" el botón no se renderiza en producción.
export function demoVisibleEnCliente() {
  return process.env.NEXT_PUBLIC_DEMO === '1';
}
