// Normaliza un teléfono a formato local argentino (sin prefijo de país salvo necesidad).
// Ej: "+54 9 11 5555-5555" → "91155555555", "011 15 5555 5555" → "1155555555".
export function normalizarTelefono(raw) {
  let t = (raw || '').replace(/\s+/g, '').replace(/[-._]/g, '');
  t = t.replace(/[^\d+]/g, '');
  if (t.startsWith('+')) t = t.slice(1);
  if (t.startsWith('549') && t.length >= 12) t = t.replace(/^549/, '9');
  if (t.startsWith('54') && t.length >= 12) t = t.replace(/^54/, '');
  if (t.startsWith('011')) t = t.replace(/^011/, '11');
  if (t.startsWith('0')) t = t.slice(1);
  return t || null;
}

// Solo dígitos (para armar el link wa.me)
export function limpiarNumeros(tel) {
  return (tel || '').replace(/[^\d]/g, '');
}

// Solo dígitos, para validar y armar links wa.me (alias reutilizable de limpiarNumeros)
export function limpiarTelefono(raw) {
  return (raw || '').replace(/[^\d]/g, '');
}

// ¿El teléfono sirve para armar un link wa.me? (formato internacional, 8 a 15 dígitos)
export function telefonoValido(raw) {
  const t = limpiarTelefono(raw);
  return t.length >= 8 && t.length <= 15;
}