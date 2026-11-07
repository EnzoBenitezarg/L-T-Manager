// Política de contraseñas: una sola función, usada por registro y por reset.
const COMUNES = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'contrasena',
  'contraseña',
  'qwertyui',
  'qwerty123',
  'abc12345',
  'iloveyou',
  'admin123',
  'welcome1',
  'barberia',
  'negocio1',
  '00000000',
  '11111111',
]);

export function validarPassword(password, { email } = {}) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'La contraseña tiene que tener al menos 8 caracteres.';
  }
  if (password.length > 72) {
    return 'La contraseña es demasiado larga (máximo 72).';
  }

  const limpia = password.trim().toLowerCase();

  if (COMUNES.has(limpia)) {
    return 'Esa contraseña está entre las más usadas. Elegí otra.';
  }
  if (/^(.)\1+$/.test(limpia)) {
    return 'La contraseña no puede ser el mismo carácter repetido.';
  }
  if (email && limpia === String(email).trim().toLowerCase()) {
    return 'La contraseña no puede ser tu email.';
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'La contraseña tiene que mezclar letras y números.';
  }

  return null;
}
