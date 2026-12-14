// "¿Estás seguro?" con el estilo de la app, en reemplazo del confirm() del navegador.
//   if (!(await confirmar('¿Eliminar este gasto?'))) return;
let pedir = null;

export function conectarConfirmar(fn) {
  pedir = fn;
}

export function confirmar(titulo, opciones = {}) {
  if (!pedir) return Promise.resolve(window.confirm(titulo));
  return new Promise((resolve) => pedir({ titulo, ...opciones, resolve }));
}
