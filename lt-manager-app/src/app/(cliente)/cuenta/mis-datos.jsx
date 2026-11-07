'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { toast } from '@/lib/toast';
import styles from './mis-datos.module.css';

export default function MisDatos({ nombre, email }) {
  const router = useRouter();
  const [form, setForm] = useState({ nombre, email });
  const [guardando, setGuardando] = useState(false);
  const [abierto, setAbierto] = useState(false);

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await fetch('/api/cuenta/perfil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'No se pudieron guardar tus datos');
        return;
      }
      toast.success('Datos actualizados');
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error('Error de conexión');
    } finally {
      setGuardando(false);
    }
  };

  if (!abierto) {
    return (
      <div className={styles.resumen}>
        <span className={styles.dato}>{nombre}</span>
        <span className={styles.dato}>{email}</span>
        <button type="button" className={styles.editar} onClick={() => setAbierto(true)}>
          Editar mis datos
        </button>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={guardar}>
      <label className={styles.campo}>
        <span>Nombre</span>
        <Input
          value={form.nombre}
          onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          required
        />
      </label>
      <label className={styles.campo}>
        <span>Email</span>
        <Input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
      </label>
      <div className={styles.acciones}>
        <Button type="button" variant="ghost" onClick={() => setAbierto(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}
