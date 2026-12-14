import { esRubroRetail } from '../navegacion.js';

// Para empezar sin pensar qué escribir: "empieza" deja la frase lista para completar,
// "pregunta" se manda directo.
export function arranquesPara(rubro) {
  const conTurnos = !esRubroRetail(rubro);
  return {
    empieza: [
      { icono: 'cash', label: 'Cobrar', texto: conTurnos ? 'Cobré el turno de ' : 'Cobré el fiado de ' },
      { icono: 'package', label: 'Vender', texto: 'Vendí ' },
      conTurnos
        ? { icono: 'calendar', label: 'Dar turno', texto: 'Agendá un turno para ' }
        : { icono: 'book', label: 'Anotar fiado', texto: 'Anotá un fiado de ' },
      { icono: 'receipt', label: 'Anotar gasto', texto: 'Pagué ' },
    ],
    pregunta: ['¿Cómo viene el mes?', '¿Quién me debe?', '¿Qué tengo que reponer?'],
  };
}

const cuenta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Lo que pide atención hoy, cada cosa con su pantalla.
export function atencionDe(p) {
  if (!p) return [];
  return [
    p.turnos > 0 && { ruta: 'turnos', icono: 'calendar', texto: cuenta(p.turnos, 'turno hoy', 'turnos hoy') },
    p.deudas > 0 && { ruta: 'cobros', icono: 'book', texto: cuenta(p.deudas, 'fiado sin cobrar', 'fiados sin cobrar') },
    p.stock > 0 && { ruta: 'productos', icono: 'package', texto: cuenta(p.stock, 'producto por reponer', 'productos por reponer') },
  ].filter(Boolean);
}
