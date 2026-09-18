// Tablas de retención por entidad (C6).
// Plazos de referencia para purga proactiva y para el Aviso de seguridad.
// NOTA: hoy la purga es manual; cuando exista un job programado, usar estos plazos.

export const RETENCION = [
  {
    entidad: 'Cuenta de usuario',
    plazo: 'Mientras la cuenta esté activa',
    detalle: 'Al eliminar la cuenta se borran los datos personales asociados (ver baja de cuenta).',
  },
  {
    entidad: 'Datos del negocio y de sus clientes',
    plazo: 'Mientras la cuenta esté activa',
    detalle: 'Se eliminan en cascada al borrar el negocio o la cuenta del responsable.',
  },
  {
    entidad: 'Sesiones y cookies de sesión',
    plazo: 'Hasta el cierre de sesión o vencimiento',
    detalle: 'La cookie de sesión se invalida al cerrar sesión.',
  },
  {
    entidad: 'Registros de auditoría',
    plazo: 'Hasta 24 meses',
    detalle: 'Se conservan para seguridad y trazabilidad, sin datos personales innecesarios.',
  },
  {
    entidad: 'Consentimiento de cookies',
    plazo: 'Hasta 24 meses',
    detalle: 'Prueba de la decisión del usuario (versión, fecha y opciones).',
  },
  {
    entidad: 'Emails transaccionales (logs del proveedor)',
    plazo: 'Según el proveedor (Resend)',
    detalle: 'Se mantienen por el tiempo necesario para entregar y auditar el envío.',
  },
  {
    entidad: 'Backups',
    plazo: 'Hasta 30 días',
    detalle: 'Copias de respaldo rotativas; los datos eliminados se purgan al rotar.',
  },
];

export const CANAL_SEGURIDAD = 'seguridad@ltmanager.com';
export const PLAZO_NOTIFICACION_BRECHAS = '72 horas';
