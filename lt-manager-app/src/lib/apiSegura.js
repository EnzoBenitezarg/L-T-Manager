import { NextResponse } from 'next/server';
import { getUsuario, getNegocioActivo, getMiembroActivo } from './auth';
import { esAdminDeNegocio, esDuenioDeNegocio, puedeModulo } from './permisos';
import { puedeEntrarAlPanel } from './planes';
import prisma from './prisma';

// El plan lo paga la cuenta dueña del negocio (negocio.usuarioId): si el que
// consulta es el dueño ya lo tenemos cargado; si es un miembro, hay que mirar
// al dueño. Devuelve true si el plan de esa cuenta está vigente.
async function planVigenteDelNegocio(usuario, negocio) {
  if (usuario.id === negocio.usuarioId) return puedeEntrarAlPanel(usuario);
  const duenio = await prisma.usuario.findUnique({
    where: { id: negocio.usuarioId },
    select: { planConfirmado: true, planVence: true, planTrial: true, planCanceladoEn: true },
  });
  return puedeEntrarAlPanel(duenio);
}

// Valida que haya sesión, negocio activo y plan vigente.
// Devuelve { usuario, negocio } o una NextResponse 401/403.
export async function exigirNegocio() {
  const [usuario, negocio] = await Promise.all([getUsuario(), getNegocioActivo()]);
  if (!usuario || !negocio) {
    return NextResponse.json({ error: 'No hay una sesión o negocio activo' }, { status: 401 });
  }
  if (!(await planVigenteDelNegocio(usuario, negocio))) {
    return NextResponse.json(
      { error: 'El plan del negocio está vencido o pausado', codigo: 'PLAN_VENCIDO' },
      { status: 403 }
    );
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
// Solo el dueño del negocio: el titular de la cuenta o un miembro con rol DUENIO.
// Uso en lo que define cómo trabaja el negocio (horarios y reglas de reserva).
export async function exigirDuenio() {
  const base = await exigirNegocio();
  if (base instanceof Response) return base;
  const miembro = await getMiembroActivo(base.negocio.id);
  if (!esDuenioDeNegocio(base.usuario, base.negocio, miembro)) {
    return NextResponse.json({ error: 'Solo el dueño puede cambiar esto' }, { status: 403 });
  }
  return { ...base, miembro };
}
