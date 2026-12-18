// Celda de CSV. Un dato que arranca como fórmula (= + - @, tab o salto) se
// neutraliza: si no, Excel ejecuta lo que alguien escribió en su nombre al reservar.
export function celdaCsv(valor) {
  let s = valor == null ? '' : String(valor);
  const esNumero = /^-?\d+([.,]\d+)?$/.test(s);
  if (!esNumero && /^(\s*[=+@-]|[\t\r])/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
