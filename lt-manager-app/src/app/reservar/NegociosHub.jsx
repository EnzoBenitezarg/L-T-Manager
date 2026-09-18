'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { RUBROS } from '@/lib/navegacion';
import Icono from '@/components/ui/Icono';
import styles from './reservar.module.css';

export default function NegociosHub({ negocios, rubroInicial = '' }) {
  const [busqueda, setBusqueda] = useState('');
  const [rubroFiltro, setRubroFiltro] = useState(rubroInicial);
  const [zonaFiltro, setZonaFiltro] = useState('');

  const zonas = useMemo(() => {
    const unicas = new Set();
    for (const n of negocios) if (n.zona) unicas.add(n.zona);
    return [...unicas].sort((a, b) => a.localeCompare(b, 'es'));
  }, [negocios]);

  const filtrados = negocios.filter((n) => {
    const texto = busqueda.trim().toLowerCase();
    const porTexto = !texto || n.nombre.toLowerCase().includes(texto);
    const porRubro = !rubroFiltro || n.rubro === rubroFiltro;
    const porZona = !zonaFiltro || n.zona === zonaFiltro;
    return porTexto && porRubro && porZona;
  });

  return (
    <>
      <div className={styles.filtros}>
        <input
          type="search"
          className={styles.filtroInput}
          placeholder="Buscá por nombre..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar negocio por nombre"
        />
        <select
          className={styles.filtroSelect}
          value={rubroFiltro}
          onChange={(e) => setRubroFiltro(e.target.value)}
          aria-label="Filtrar por rubro"
        >
          <option value="">Todos los rubros</option>
          {RUBROS.map((r) => (
            <option key={r.key} value={r.key}>{r.emoji} {r.label}</option>
          ))}
        </select>
        <select
          className={styles.filtroSelect}
          value={zonaFiltro}
          onChange={(e) => setZonaFiltro(e.target.value)}
          aria-label="Filtrar por zona"
        >
          <option value="">Todas las zonas</option>
          {zonas.map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>
      </div>

      {filtrados.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyEmoji}><Icono nombre="search" size={28} /></span>
          <h2>No hay resultados</h2>
          <p>Probá con otra búsqueda u otro filtro.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {filtrados.map((n) => {
            const rubro = RUBROS.find((r) => r.key === n.rubro);
            return (
              <Link key={n.id} href={`/reservar/${n.id}`} className={styles.card}>
                {n.logo ? (
                  <img src={n.logo} alt={n.nombre} className={styles.cardImg} />
                ) : (
                  <span className={styles.cardEmoji}><Icono nombre={rubro?.icono || 'store'} size={22} /></span>
                )}
                <div className={styles.cardInfo}>
                  <div className={styles.cardNombre}>{n.nombre}</div>
                  <div className={styles.cardRubro}>
                    {rubro?.label || n.rubro}
                    {n.zona ? ` · ${n.zona}` : ''}
                  </div>
                </div>
                <span className={styles.cardCta}>Elegir día y hora →</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}