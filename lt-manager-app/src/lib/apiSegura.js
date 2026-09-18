import { NextResponse } from 'next/server';
import { getUsuario, getNegocioActivo, getMiembroActivo } from './auth';
import { esAdminDeNegocio, puedeModulo } from './permisos';

// Valida que haya sesión y negocio activo.
// Devuelve { usuario, negocio } o una NextResponse 401.
export async function exigirNegocio() {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) {
    return NextResponse.json({ error: 'No hay una sesión o negocio activo' }, { status: 401 });
  }
  return { usuario, negocio };
}

// Valida además que quien consulta sea dueño o encargado del negocio.
// Uso en rutas financieras/administrativas (gastos, caja, horarios, reportes, equipo).
export async function exigirAdmin() {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;
  const miembro = await getMiembroActivo(base.negocio.id);
  if (!esAdminDeNegocio(base.usuario, base.negocio, miembro)) {
    return NextResponse.json({ error: 'No tenés permisos para esta acción' }, { status: 403 });
  }
  return { ...base, miembro };
}

// Valida que quien consulta tenga acceso al módulo indicado (según su rol/
// modulosPermititos, igual que la sidebar). Uso en rutas de operación diaria
// que los EMPLEADO sí pueden usar (cobros, ventas, productos...).
export async function exigirModulo(key) {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;
  const miembro = await getMiembroActivo(base.negocio.id);
  if (!puedeModulo(miembro, key)) {
    return NextResponse.json({ error: 'No tenés permisos para esta acción' }, { status: 403 });
  }
  return { ...base, miembro };
}