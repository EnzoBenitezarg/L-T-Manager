// Importar clientes: tablas de Excel, CSV, líneas de WhatsApp y repetidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerTabla, leerClientes, parsearLinea, clasificar, limpiarItem } from '../src/lib/importarClientes.js';

test('lee columnas pegadas de Excel con títulos, aunque estén en otro orden', () => {
  const texto = 'Teléfono\tNombre\tApellido\tMail\n11 2345 6789\tJuan\tGarcía\tjuan@mail.com\n351 555 1234\tCarla\tLópez\t';
  assert.deepEqual(leerTabla(texto), [
    { nombre: 'Juan García', telefono: '11 2345 6789', email: 'juan@mail.com' },
    { nombre: 'Carla López', telefono: '351 555 1234', email: null },
  ]);
});

test('sin títulos adivina qué columna es el teléfono', () => {
  const texto = 'Juan García;1123456789\nMaría Pérez;+54 9 11 9876 5432\nCarla López;351 555 1234';
  const filas = leerTabla(texto);
  assert.equal(filas.length, 3);
  assert.equal(filas[1].nombre, 'María Pérez');
  assert.equal(filas[1].telefono, '+54 9 11 9876 5432');
});

test('un CSV con comillas no parte el nombre', () => {
  const filas = leerTabla('nombre,telefono\n"Pérez, Juan",1123456789');
  assert.deepEqual(filas, [{ nombre: 'Pérez, Juan', telefono: '1123456789', email: null }]);
});

test('una lista de WhatsApp no es tabla: va línea por línea', () => {
  const texto = 'Juan García 11 2345 6789\n• María Pérez +54 9 11 9876 5432\nPedro';
  assert.equal(leerTabla(texto), null);
  const { origen, items } = leerClientes(texto);
  assert.equal(origen, 'lineas');
  assert.deepEqual(items.map((i) => i.nombre), ['Juan García', 'María Pérez', 'Pedro']);
  assert.equal(parsearLinea('12345678'), null);
});

test('el teléfono queda normalizado y un mail inválido se descarta', () => {
  assert.deepEqual(limpiarItem({ nombre: '  Ana   Ruiz ', telefono: '+54 9 11 5555-5555', email: 'no es mail' }), {
    nombre: 'Ana Ruiz',
    telefono: '91155555555',
    email: null,
  });
});

test('separa nuevos, repetidos (en la base o en la lista) y sin teléfono', () => {
  const existentes = [{ nombre: 'José Pérez', telefono: '1111111111' }];
  const items = [
    { nombre: 'jose perez', telefono: '1199999999' },
    { nombre: 'Lucía Gómez', telefono: '11 1111 1111' },
    { nombre: 'Martina Sosa', telefono: '351 555 1234' },
    { nombre: 'Martina Sosa', telefono: '351 555 1234' },
    { nombre: 'Pedro', telefono: null },
  ];
  const r = clasificar(items, existentes);
  assert.deepEqual(r.nuevos.map((c) => c.nombre), ['Martina Sosa']);
  assert.deepEqual(
    r.repetidos.map((c) => c.razon),
    ['Ya está en tus clientes', 'Ya está en tus clientes', 'Aparece dos veces en la lista'],
  );
  assert.deepEqual(r.sinTelefono.map((c) => c.nombre), ['Pedro']);
});
