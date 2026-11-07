// Guías fijas: funcionan sin modelo. Si Cloudflare está caído o sin cuota,
// el bichito igual puede explicar lo básico.

function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const GUIAS = [
  {
    claves: ['turno', 'agenda', 'cita', 'agendar'],
    destino: 'nav/turnos',
    pasos: [
      {
        senuelo: 'auto:nuevo-turno',
        decir:
          'Este botón abre el alta de un turno. Elegís el cliente, el servicio y el horario, y queda agendado.',
      },
      {
        senuelo: 'auto:bloqueo',
        decir:
          'Con este bloqueás un horario o un día entero. Sirve para el almuerzo, una reunión o vacaciones.',
      },
    ],
  },
  {
    claves: ['cobrar', 'cobro', 'plata', 'caja'],
    destino: 'nav/cobros',
    pasos: [
      {
        senuelo: 'auto:registrar-cobro',
        decir:
          'Acá registrás un cobro. Elegís el turno pendiente, el método y el monto, y queda en la caja del día.',
      },
      {
        senuelo: 'auto:nueva-deuda',
        decir:
          'Y este es para anotar un fiado. Ponés el cliente, el concepto y el total, y queda en la lista de deudas.',
      },
    ],
  },
  {
    claves: ['fiado', 'deuda', 'debe', 'deben'],
    destino: 'nav/cobros',
    pasos: [
      {
        senuelo: 'auto:nueva-deuda',
        decir:
          'Este abre una deuda nueva. Le ponés el cliente, qué se llevó y cuánto debe, y queda registrada.',
      },
      {
        senuelo: 'auto:te-deben',
        decir:
          'Desde esta pestaña ves todo lo que te deben. Cuando alguien paga, lo abrís y registrás el abono.',
      },
    ],
  },
];

export function guiaPara(texto) {
  const t = normalizar(texto);
  let mejor = null;
  let puntaje = 0;

  for (const guia of GUIAS) {
    const puntos = guia.claves.filter((clave) => t.includes(clave)).length;
    if (puntos > puntaje) {
      puntaje = puntos;
      mejor = guia;
    }
  }

  if (!mejor) return null;

  return {
    pasos: [
      { tipo: 'ir', senuelo: mejor.destino },
      { tipo: 'esperar', ms: 900 },
      ...mejor.pasos.map((p) => ({ tipo: 'resaltar', senuelo: p.senuelo, decir: p.decir })),
    ],
  };
}
