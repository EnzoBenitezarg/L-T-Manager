// Borrado real (derecho de supresión, C5).
// SQLite aplica las claves foráneas, así que borramos en orden de dependencia:
// primero los hijos profundos, después las entidades con negocioId y al final el Negocio.
// Best-effort respecto de tablas nuevas: si aparece un modelo sin contemplar, el
// borrado falla de forma segura (no borra a medias) porque corre en transacción.

export async function eliminarNegocioCompleto(tx, negocioId) {
  const where = { negocioId };

  // Nivel 1: hijos de ventas / deudas / presupuestos / compras
  await tx.ventaItem.deleteMany({ where: { venta: { negocioId } } });
  await tx.deudaAbono.deleteMany({ where: { deuda: { negocioId } } });
  await tx.presupuestoItem.deleteMany({ where: { presupuesto: { negocioId } } });
  await tx.compraItem.deleteMany({ where: { compra: { negocioId } } });

  // Nivel 2: documentos con negocioId que referencian turnos/clientes
  await tx.presupuesto.deleteMany({ where });
  await tx.movimientoPuntos.deleteMany({ where });
  await tx.progresoSello.deleteMany({ where });
  await tx.checkIn.deleteMany({ where });
  await tx.tarjetaSello.deleteMany({ where });
  await tx.cierreComision.deleteMany({ where });
  await tx.mensajeProgramado.deleteMany({ where });

  // Nivel 3: pagos → turnos
  await tx.pago.deleteMany({ where });
  await tx.turno.deleteMany({ where });

  // Nivel 4: resto de entidades con negocioId
  await tx.caja.deleteMany({ where });
  await tx.gasto.deleteMany({ where });
  await tx.compra.deleteMany({ where });
  await tx.venta.deleteMany({ where });
  await tx.deuda.deleteMany({ where });
  await tx.listaEspera.deleteMany({ where });
  await tx.bloqueo.deleteMany({ where });
  await tx.movimientoStock.deleteMany({ where });
  await tx.combo.deleteMany({ where });
  await tx.producto.deleteMany({ where });
  await tx.proveedor.deleteMany({ where });
  await tx.servicio.deleteMany({ where });
  await tx.cliente.deleteMany({ where });

  // Nivel 5: metadata y equipo
  await tx.auditoria.deleteMany({ where });
  await tx.consentimiento.deleteMany({ where });
  await tx.miembro.deleteMany({ where });

  // Nivel 6: el negocio
  await tx.negocio.delete({ where: { id: negocioId } });
}

// Elimina la cuenta y todo lo asociado. Devuelve la cantidad de negocios borrados.
export async function eliminarCuentaUsuario(prisma, usuarioId) {
  return prisma.$transaction(async (tx) => {
    const negociosPropios = await tx.negocio.findMany({
      where: { usuarioId },
      select: { id: true },
    });

    for (const negocio of negociosPropios) {
      await eliminarNegocioCompleto(tx, negocio.id);
    }

    // Vínculos del usuario en negocios de terceros
    await tx.miembro.deleteMany({ where: { usuarioId } });
    await tx.cliente.deleteMany({ where: { usuarioId } });
    await tx.auditoria.deleteMany({ where: { usuarioId } });
    await tx.consentimiento.deleteMany({ where: { usuarioId } });
    // Feedback: FK RESTRICT (los tickets son historial de soporte), se limpia acá.
    await tx.feedback.deleteMany({ where: { usuarioId } });
    // PagoPlan cae por cascade desde Usuario (schema).

    await tx.usuario.delete({ where: { id: usuarioId } });

    return negociosPropios.length;
  });
}
