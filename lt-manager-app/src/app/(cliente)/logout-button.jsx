'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './layout.module.css';

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  function logout() {
    setLoading(true);
    fetch('/api/auth/logout', { method: 'POST' }).then(() => router.push('/login'));
  }

  return (
    <button
      type="button"
      className={styles.logout}
      onClick={logout}
      disabled={loading}
    >
      {loading ? '...' : 'Salir'}
    </button>
  );
}