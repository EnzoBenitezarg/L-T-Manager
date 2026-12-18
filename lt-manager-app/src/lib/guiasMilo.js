// "Te muestro cómo": Milo camina hasta el botón y lo señala. No toca nada.
export const GUIAS = {
  cobrar: { titulo: 'Cobrar un turno', requiere: 'nav/turnos', ruta: '/cobros', senuelo: 'auto:cobrar', texto: 'Tocá Cobrar en el turno que terminó. Si te equivocás, aparece Deshacer.' },
  turno: { titulo: 'Dar un turno', requiere: 'nav/turnos', senuelo: 'nuevo', texto: 'Tocá Nuevo y elegí "Dar un turno". Con el teclado es la letra T.' },
  gasto: { titulo: 'Anotar un gasto', requiere: 'nav/gastos', senuelo: 'nuevo', texto: 'Tocá Nuevo y elegí "Anotar un gasto". Con el teclado es la letra G.' },
  cliente: { titulo: 'Sumar un cliente', requiere: 'nav/clientes', senuelo: 'nuevo', texto: 'Tocá Nuevo y elegí "Sumar un cliente". Con el teclado es la letra U.' },
  dividir: { titulo: 'Ver dos pantallas', anchoMinimo: 1001, senuelo: 'dividir', texto: 'Con este botón ves dos pantallas juntas. También Alt + clic en cualquier enlace del menú.' },
};
