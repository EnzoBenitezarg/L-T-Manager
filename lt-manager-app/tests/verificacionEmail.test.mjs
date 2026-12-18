import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  firmaVerificacionEmail,
  verificarTokenEmail,
  firmaRefreshToken,
  verificarTokenReset,
  VIGENCIA_VERIFICACION_MS,
} from '../src/lib/tokens.js';
import { emailValido, emailVerificado, esAdmin, puedeConfirmar, cambiosPorGoogle } from '../src/lib/identidad.js';
import { fichaDelCliente } from '../src/lib/fichaReserva.js';
import { enviarVerificacion } from '../src/lib/verificacionEmail.js';

const HOY = new Date('2026-12-17T12:00:00');

test('el link de verificación vence, no se puede tocar y no sirve para otra cosa', () => {
  const token = firmaVerificacionEmail(7, 'a@b.com', 1000);
  assert.deepEqual(verificarTokenEmail(token, 2000), { usuarioId: 7, email: 'a@b.com' });
  assert.equal(verificarTokenEmail(token, 1001 + VIGENCIA_VERIFICACION_MS), null);
  const [cuerpo, firma] = token.split('.');
  const otro = Buffer.from(JSON.stringify([8, 'a@b.com', 9e15])).toString('base64url');
  assert.equal(verificarTokenEmail(`${otro}.${firma}`, 2000), null);
  assert.equal(verificarTokenEmail(cuerpo, 2000), null);
  assert.equal(verificarTokenEmail('basura', 2000), null);
  assert.equal(verificarTokenEmail(null), null);
  // Un link de verificación no cambia claves, ni al revés.
  assert.equal(verificarTokenReset(token), null);
  assert.equal(verificarTokenEmail(firmaRefreshToken('a@b.com', 0)), null);
});

test('confirmar exige la sesión de esa misma cuenta y ese mismo email', () => {
  const dato = { usuarioId: 7, email: 'a@b.com' };
  assert.equal(puedeConfirmar(null, { id: 7, email: 'a@b.com' }), 'INVALIDO');
  assert.equal(puedeConfirmar(dato, null), 'SIN_SESION');
  assert.equal(puedeConfirmar(dato, { id: 9, email: 'victima@b.com' }), 'OTRA_CUENTA');
  assert.equal(puedeConfirmar(dato, { id: 7, email: 'nuevo@b.com' }), 'INVALIDO');
  assert.equal(puedeConfirmar(dato, { id: 7, email: 'a@b.com' }), 'OK');
});

test('ADMIN_EMAILS solo cuenta con el email verificado; el flag de la base sí', () => {
  const antes = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = 'jefa@b.com';
  try {
    assert.equal(esAdmin({ email: 'jefa@b.com' }), false);
    assert.equal(esAdmin({ email: 'jefa@b.com', emailVerificadoEn: HOY }), true);
    assert.equal(esAdmin({ email: 'otra@b.com', emailVerificadoEn: HOY }), false);
    assert.equal(esAdmin({ email: 'otra@b.com', esAdmin: true }), true);
    assert.equal(esAdmin(null), false);
  } finally {
    if (antes === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = antes;
  }
});

test('formato de email', () => {
  assert.equal(emailValido('a@b.com'), true);
  assert.equal(emailValido('a@b'), false);
  assert.equal(emailValido('a b@c.com'), false);
  assert.equal(emailVerificado({ emailVerificadoEn: null }), false);
});

test('Google acredita el correo, y no deja adentro a quien lo ocupó sin verificar', () => {
  const claims = { email: 'v@b.com', sub: 'sub-victima' };
  // Cuenta con clave sin verificar o verificada, todavía sin Google: se vincula y se anula la clave.
  const vinculo = cambiosPorGoogle({ email: 'v@b.com', googleSub: null }, claims, HOY);
  assert.equal(vinculo.googleSub, 'sub-victima');
  assert.equal(vinculo.password, null);
  assert.equal(vinculo.emailVerificadoEn, HOY);
  assert.deepEqual(vinculo.sesionVersion, { increment: 1 });
  // Alguien puso ese email en SU cuenta de Google: pasa al dueño del correo.
  const ocupada = cambiosPorGoogle({ email: 'v@b.com', googleSub: 'sub-atacante' }, claims, HOY);
  assert.equal(ocupada.googleSub, 'sub-victima');
  assert.deepEqual(ocupada.sesionVersion, { increment: 1 });
  // Misma cuenta de Google: solo se marca verificada si faltaba.
  assert.deepEqual(cambiosPorGoogle({ email: 'v@b.com', googleSub: 'sub-victima' }, claims, HOY), { emailVerificadoEn: HOY });
  assert.equal(cambiosPorGoogle({ email: 'v@b.com', googleSub: 'sub-victima', emailVerificadoEn: HOY }, claims, HOY), null);
  // Entró por googleSub pero su email en la app es otro: Google no lo acredita.
  assert.equal(cambiosPorGoogle({ email: 'otro@b.com', googleSub: 'sub-victima' }, claims, HOY), null);
});

function txFalsa(fichas) {
  const escritos = [];
  return {
    escritos,
    cliente: {
      findUnique: async () => null,
      findFirst: async ({ where }) => fichas.find((f) => f.telefono === where.telefono) || null,
      update: async (args) => (escritos.push(['update', args]), args.data),
      create: async (args) => (escritos.push(['create', args]), args.data),
    },
  };
}

const ficha = { id: 1, telefono: '1155', nombre: 'Ana Pérez', email: 'ana@b.com', usuarioId: null };
const pedido = (usuario) => ({ negocioId: 3, usuario, nombre: 'Ana Pérez', telefono: '1155' });
const cuenta = { id: 9, tipo: 'CLIENTE', nombre: 'Ana Pérez', email: 'ana@b.com' };

test('sin verificar no se reclama una ficha ajena ni se guarda el email', async () => {
  const tx = txFalsa([ficha]);
  await fichaDelCliente(tx, pedido(cuenta));
  assert.deepEqual(tx.escritos.map(([op]) => op), ['create']);
  assert.equal(tx.escritos[0][1].data.email, null);
  assert.equal(tx.escritos[0][1].data.usuarioId, 9);
});

test('verificada, la cuenta reclama su ficha', async () => {
  const tx = txFalsa([ficha]);
  await fichaDelCliente(tx, pedido({ ...cuenta, emailVerificadoEn: HOY }));
  assert.deepEqual(tx.escritos, [['update', { where: { id: 1 }, data: { email: 'ana@b.com', usuarioId: 9 } }]]);
});

test('una reserva anónima sigue usando la ficha por teléfono', async () => {
  const tx = txFalsa([ficha]);
  assert.equal((await fichaDelCliente(tx, pedido(null))).id, 1);
  assert.equal(tx.escritos.length, 0);
});

test('sin Resend el link se muestra solo fuera de producción', async () => {
  const usuario = { id: 7, email: 'a@b.com' };
  const sinResend = { configurado: false, enviar: async () => assert.fail('no debía enviar') };
  const local = await enviarVerificacion(usuario, { ...sinResend, produccion: false });
  assert.equal(local.enviado, false);
  assert.deepEqual(verificarTokenEmail(local.link.split('/verificar/')[1]), { usuarioId: 7, email: 'a@b.com' });
  assert.deepEqual(await enviarVerificacion(usuario, { ...sinResend, produccion: true }), { enviado: false });
});

test('el mail va al email de la cuenta, sin texto que haya escrito el usuario, y un fallo no rompe', async () => {
  let mensaje;
  const usuario = { id: 7, email: 'a@b.com', nombre: '<a href="http://malo">premio</a>' };
  const ok = await enviarVerificacion(usuario, {
    configurado: true,
    produccion: true,
    enviar: async (m) => ((mensaje = m), { enviado: true }),
  });
  assert.deepEqual(ok, { enviado: true });
  assert.equal(mensaje.to, 'a@b.com');
  assert.ok(!`${mensaje.html}${mensaje.text || ''}`.includes('//malo'));
  const caido = await enviarVerificacion(usuario, {
    configurado: true,
    produccion: true,
    enviar: async () => {
      throw new Error('sin red');
    },
  });
  assert.deepEqual(caido, { enviado: false });
});
