import { toast } from '@/lib/toast';

// Manda un cambio al servidor y avisa si no salió. Devuelve los datos, o null si falló:
// quien llama no cierra el formulario ni borra lo escrito hasta saber que quedó guardado.
export async function guardar(url, method, cuerpo) {
  try {
    const res = await fetch(url, {
      method,
      ...(cuerpo === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data ?? {};
    toast.error(data?.error || 'No se pudo guardar. Probá de nuevo.');
  } catch {
    toast.error('Se cortó la conexión. No se guardó nada.');
  }
  return null;
}
