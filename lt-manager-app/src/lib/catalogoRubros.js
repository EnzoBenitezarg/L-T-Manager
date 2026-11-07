// Catálogo sugerido para el alta rápida de servicios y productos según el rubro.
// Precios orientativos en ARS; el negocio los puede editar después del alta.

export const CATALOGO_RUBRO = {
  BARBERIA: {
    servicios: [
      { nombre: 'Corte de cabello', descripcion: 'Corte tradicional o moderno', precio: 18000, duracion: 30 },
      { nombre: 'Corte + barba', descripcion: 'Corte y perfilado de barba', precio: 26000, duracion: 45 },
      { nombre: 'Arreglo de barba', descripcion: 'Perfilado y afeitado', precio: 12000, duracion: 20 },
      { nombre: 'Corte niños', descripcion: 'Menores de 12 años', precio: 15000, duracion: 30 },
      { nombre: 'Color / matiz', descripcion: 'Coloración completa', precio: 34000, duracion: 60 },
      { nombre: 'Arreglo de cejas', descripcion: 'Perfilado con pinza o cera', precio: 8000, duracion: 15 },
    ],
    productos: [
      { nombre: 'Pomada para peinar', precio: 9000, stock: 10, stockMinimo: 3 },
      { nombre: 'Aceite para barba', precio: 13000, stock: 10, stockMinimo: 3 },
      { nombre: 'Shampoo para barba', precio: 11000, stock: 8, stockMinimo: 2 },
      { nombre: 'Toalla descartable', precio: 4000, stock: 20, stockMinimo: 5 },
    ],
  },
  ESTETICA: {
    servicios: [
      { nombre: 'Manicuría completa', descripcion: 'Limpieza, cutícula y esmaltado', precio: 15000, duracion: 45 },
      { nombre: 'Manicuría + esmaltado semipermanente', descripcion: 'Con cabina o esmaltado semigel', precio: 22000, duracion: 60 },
      { nombre: 'Depilación', descripcion: 'Depilación completa o parcial', precio: 14000, duracion: 30 },
      { nombre: 'Limpieza facial profunda', descripcion: 'Piel del rostro con productos', precio: 28000, duracion: 50 },
      { nombre: 'Pestañas', descripcion: 'Lifting o extensión', precio: 26000, duracion: 60 },
      { nombre: 'Masaje descontracturante', descripcion: 'Espalda o cuerpo completo', precio: 24000, duracion: 50 },
    ],
    productos: [
      { nombre: 'Aceite para cutículas', precio: 8000, stock: 8, stockMinimo: 2 },
      { nombre: 'Crema hidratante manos', precio: 10000, stock: 10, stockMinimo: 3 },
      { nombre: 'Esmalte profesional', precio: 7500, stock: 15, stockMinimo: 4 },
      { nombre: 'Kit cejas', precio: 9000, stock: 6, stockMinimo: 2 },
    ],
  },
  GIMNASIO: {
    servicios: [
      { nombre: 'Mensual', descripcion: 'Abono mensual libre', precio: 45000, duracion: 30 },
      { nombre: 'Trimestral', descripcion: 'Abono trimestral con descuento', precio: 120000, duracion: 90 },
      { nombre: 'Anual', descripcion: 'Abono anual', precio: 420000, duracion: 365 },
      { nombre: 'Rutina personalizada', descripcion: 'Plan de entrenamiento', precio: 30000, duracion: 60 },
      { nombre: 'Evaluación física', descripcion: 'Mediciones y seguimiento', precio: 15000, duracion: 30 },
    ],
    productos: [
      { nombre: 'Proteína whey 1kg', precio: 55000, stock: 8, stockMinimo: 2 },
      { nombre: 'Shaker', precio: 12000, stock: 12, stockMinimo: 3 },
      { nombre: 'Bandas elásticas', precio: 18000, stock: 10, stockMinimo: 2 },
      { nombre: 'Toalla deportiva', precio: 15000, stock: 10, stockMinimo: 3 },
    ],
  },
  RESTAURANTE: {
    servicios: [
      { nombre: 'Milanesa con papas', descripcion: 'Milanesa de carne o pollo', precio: 16000, duracion: 30 },
      { nombre: 'Pizza familiar', descripcion: 'Pizza muzzarella 8 porciones', precio: 18000, duracion: 30 },
      { nombre: 'Hamburguesa completa', descripcion: 'Con papas y bebida', precio: 19000, duracion: 25 },
      { nombre: 'Ensalada', descripcion: 'Opción veggie', precio: 13000, duracion: 20 },
      { nombre: 'Menú del día', descripcion: 'Completo con bebida', precio: 14000, duracion: 30 },
    ],
    productos: [
      { nombre: 'Agua sin gas 500ml', precio: 1500, stock: 30, stockMinimo: 10 },
      { nombre: 'Gaseosa 500ml', precio: 2500, stock: 30, stockMinimo: 10 },
      { nombre: 'Postre casero', precio: 5000, stock: 15, stockMinimo: 5 },
    ],
  },
  LAVANDERIA: {
    servicios: [
      { nombre: 'Lavado', descripcion: 'Lavado y secado', precio: 8000, duracion: 1 },
      { nombre: 'Planchado', descripcion: 'Planchado por prenda', precio: 5000, duracion: 1 },
      { nombre: 'Lavado + planchado', descripcion: 'Servicio completo', precio: 12000, duracion: 1 },
      { nombre: 'Química / limpieza en seco', descripcion: 'Prendas delicadas', precio: 15000, duracion: 2 },
      { nombre: 'Acolchados y frazadas', descripcion: 'Artículos voluminosos', precio: 18000, duracion: 2 },
    ],
    productos: [
      { nombre: 'Bolsita para prendas', precio: 1500, stock: 50, stockMinimo: 20 },
      { nombre: 'Quitamanchas', precio: 7000, stock: 8, stockMinimo: 2 },
    ],
  },
  ALMACEN: {
    servicios: [
      { nombre: 'Envío a domicilio', descripcion: 'Dentro del radio del negocio', precio: 3000, duracion: 1 },
      { nombre: 'Pedido por encargo', descripcion: 'Reposición de mercadería', precio: 0, duracion: 2 },
    ],
    productos: [
      { nombre: 'Gaseosa 1.5l', precio: 3500, stock: 20, stockMinimo: 6 },
      { nombre: 'Harina 0000 1kg', precio: 1800, stock: 20, stockMinimo: 6 },
      { nombre: 'Arroz 1kg', precio: 2500, stock: 20, stockMinimo: 6 },
      { nombre: 'Leche larga vida', precio: 2400, stock: 24, stockMinimo: 8 },
      { nombre: 'Café molido 250g', precio: 6000, stock: 10, stockMinimo: 3 },
      { nombre: 'Galletitas dulces', precio: 2000, stock: 20, stockMinimo: 6 },
    ],
  },
  COMERCIO: {
    productos: [
      { nombre: 'Bebida energizante', precio: 4000, stock: 12, stockMinimo: 4 },
      { nombre: 'Alfajores', precio: 2500, stock: 30, stockMinimo: 8 },
      { nombre: 'Cigarrillos (atado)', precio: 6500, stock: 40, stockMinimo: 10 },
      { nombre: 'Golosinas', precio: 1500, stock: 50, stockMinimo: 15 },
    ],
  },
  CARNICERIA: {
    productos: [
      { nombre: 'Carne vacuna por kg', precio: 12000, stock: 30, stockMinimo: 8 },
      { nombre: 'Pollo entero por kg', precio: 5000, stock: 20, stockMinimo: 5 },
      { nombre: 'Cerdo por kg', precio: 10000, stock: 15, stockMinimo: 4 },
      { nombre: 'Milanesas (bandeja)', precio: 9000, stock: 10, stockMinimo: 3 },
      { nombre: 'Chorizo (por kg)', precio: 7000, stock: 12, stockMinimo: 3 },
    ],
  },
  VERDULERIA: {
    productos: [
      { nombre: 'Tomate por kg', precio: 3500, stock: 15, stockMinimo: 5 },
      { nombre: 'Papa por kg', precio: 2000, stock: 40, stockMinimo: 10 },
      { nombre: 'Banana por kg', precio: 3000, stock: 20, stockMinimo: 5 },
      { nombre: 'Lechuga (unidad)', precio: 1500, stock: 15, stockMinimo: 5 },
      { nombre: 'Cebolla por kg', precio: 2000, stock: 30, stockMinimo: 8 },
      { nombre: 'Naranja por kg', precio: 2500, stock: 25, stockMinimo: 6 },
    ],
  },
  FERRETERIA: {
    productos: [
      { nombre: 'Tornillos (bolsa)', precio: 2500, stock: 30, stockMinimo: 8 },
      { nombre: 'Pintura látex 4l', precio: 45000, stock: 8, stockMinimo: 2 },
      { nombre: 'Cemento 25kg', precio: 15000, stock: 12, stockMinimo: 4 },
      { nombre: 'Cinta aislar', precio: 3000, stock: 20, stockMinimo: 5 },
      { nombre: 'Guantes de trabajo', precio: 8000, stock: 10, stockMinimo: 3 },
    ],
  },
  FARMACIA: {
    servicios: [
      { nombre: 'Toma de presión', descripcion: 'Control rápido', precio: 0, duracion: 10 },
    ],
    productos: [
      { nombre: 'Analgésico (caja)', precio: 5000, stock: 20, stockMinimo: 5 },
      { nombre: 'Jabón de tocador', precio: 2500, stock: 20, stockMinimo: 6 },
      { nombre: 'Protector solar', precio: 15000, stock: 10, stockMinimo: 3 },
      { nombre: 'Alcohol en gel', precio: 3500, stock: 15, stockMinimo: 4 },
      { nombre: 'Vendas y gasas', precio: 4000, stock: 15, stockMinimo: 5 },
    ],
  },
};

export function catalogoPara(rubro) {
  return CATALOGO_RUBRO[rubro] || { servicios: [], productos: [] };
}