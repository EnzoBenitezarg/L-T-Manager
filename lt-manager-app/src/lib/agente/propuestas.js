// Propuestas de Milo del lado del navegador. Lo usan la burbuja y la página:
// un solo camino para aprobar, así las dos hacen exactamente lo mismo.

const texto = (v) => (v === null || v === undefined || v === '' ? 'vacío' : String(v));

function resumen(accion) {
  if (accion.resumen) return accion.resumen;
  if (accion.cambios?.length) {
    const cambios = accion.cambios.map((c) => `${c.etiqueta}: ${texto(c.antes)} a ${texto(c.despues)}`).join(', ');
    return `${accion.entidad}. ${cambios}`;
  }
  return (accion.detalle || []).map((d) => texto(d.valor)).join(', ');
}

// Varias acciones se muestran en una sola tarjeta, con un solo botón de aprobar.
export function tarjetaDe(acciones) {
  if (acciones.length === 1) return acciones[0];
  return {
    verbo: `Aplicar ${acciones.length} cambios`,
    nivel: acciones.some((a) => a.nivel === 'CONFIRMAR_FUERTE') ? 'CONFIRMAR_FUERTE' : 'CONFIRMAR',
    detalle: acciones.map((a) => ({ etiqueta: a.verbo, valor: resumen(a) })),
  };
}

// Aplica de a una y en orden: si una falla, las demás siguen y se avisa cuál no salió.
export async function aplicarAcciones(acciones, pedir = fetch) {
  const errores = [];
  const creados = [];
  // Clientes creados en esta misma tarjeta: id de la propuesta -> id real.
  const nuevos = new Map();
  let hechas = 0;

  for (const { id, tool, args, huella, dependeDe } of acciones) {
    if (dependeDe && !nuevos.has(dependeDe)) {
      errores.push(`No se pudo hacer: primero había que crear a ${args?.cliente?.nuevo || 'ese cliente'}.`);
      continue;
    }
    try {
      const res = await pedir('/api/ia/accion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, tool, args, huella, ...(dependeDe ? { clienteNuevoId: nuevos.get(dependeDe) } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        hechas += 1;
        if (data.creado?.entidad === 'cliente') nuevos.set(id, data.creado.id);
        if (data.creado) creados.push(data.creado);
      } else {
        errores.push(data.error || 'No se pudo aplicar.');
      }
    } catch {
      errores.push('Se cortó la conexión.');
    }
  }

  const total = acciones.length;
  let mensaje = total === 1 ? 'Listo, quedó guardado.' : `Listo, quedaron guardados los ${total}.`;
  if (errores.length) mensaje = total === 1 ? errores[0] : `Se guardaron ${hechas} de ${total}. ${errores[0]}`;

  // Con plata de por medio no se ofrece deshacer: borrar el cliente recién creado
  // se llevaría también su fiado.
  return { hechas, errores, creados: acciones.some((a) => a.plata) ? [] : creados, mensaje };
}
