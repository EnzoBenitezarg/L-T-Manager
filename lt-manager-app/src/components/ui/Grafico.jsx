'use client';

import { useEffect, useId, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  ReferenceLine,
  LabelList,
} from 'recharts';
import styles from './Grafico.module.css';
import { serieCaja } from '@/lib/serieCaja';

const FUENTES = 'var(--font), system-ui, sans-serif';

const COMPACTO = (v) =>
  new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(v) || 0);

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

const fechaLegible = (l) => {
  if (typeof l !== 'string' || !FECHA_RE.test(l)) return l;
  return new Date(`${l}T12:00:00`).toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

const diaDelMes = (l) => (typeof l === 'string' && l.length >= 10 ? l.slice(8, 10) : l);

const PALETA = [
  'var(--c-accent)',
  'color-mix(in oklab, var(--c-accent) 66%, var(--c-surface))',
  'color-mix(in oklab, var(--c-accent) 48%, var(--c-surface))',
  'color-mix(in oklab, var(--c-accent) 34%, var(--c-surface))',
  'color-mix(in oklab, var(--c-accent) 24%, var(--c-surface))',
];

function leerTokens() {
  const cs = getComputedStyle(document.documentElement);
  const valor = (prop, fallback) => cs.getPropertyValue(prop).trim() || fallback;
  return {
    accent: valor('--c-accent', '#0f5b47'),
    borde: valor('--c-border', '#dbe5df'),
    superficie: valor('--c-surface', '#ffffff'),
    texto2: valor('--c-text-2', '#48594f'),
    texto3: valor('--c-text-3', '#5d6e65'),
  };
}

function hexRgba(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ContenidoTooltip({ active, payload, label, formato }) {
  if (!active || !payload?.length) return null;
  const dato = payload[0];
  const extra = dato?.payload?.meta;
  return (
    <div className={styles.tooltip}>
      <span className={styles.tooltipFecha}>{fechaLegible(label)}</span>
      <span className={styles.tooltipValor}>{formato(dato.value)}</span>
      {Array.isArray(extra) && extra.length > 0 && (
        <span className={styles.tooltipMeta}>{extra.join(' · ')}</span>
      )}
      {typeof dato?.payload?.pct === 'number' && (
        <span className={styles.tooltipMeta}>{Math.round(dato.payload.pct)}% del total</span>
      )}
    </div>
  );
}

// Plata como columnas de caja: una columna por día (o por semana en rangos
// largos), la de hoy en el color fuerte, los días sin cobros como una marca
// mínima y el promedio como línea punteada. Colores por variables CSS.

const fechaCorta = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });

const tituloSemana = (desde, hasta) => {
  const a = new Date(`${desde}T12:00:00`);
  const b = new Date(`${hasta}T12:00:00`);
  const mes = (d) => d.toLocaleDateString('es-AR', { month: 'short' });
  return a.getMonth() === b.getMonth()
    ? `Semana del ${a.getDate()} al ${b.getDate()} de ${mes(b)}`
    : `Semana del ${a.getDate()} de ${mes(a)} al ${b.getDate()} de ${mes(b)}`;
};
const COLUMNA = 'color-mix(in oklab, var(--c-accent) 55%, var(--c-surface))';

function TooltipCaja({ active, payload, label, formato, promedio }) {
  if (!active || !payload?.length) return null;
  const punto = payload[0].payload || {};
  const valor = Number(payload[0].value) || 0;
  const semana = Boolean(punto.hasta);
  // Una semana incompleta (la primera del rango) no se compara: saldría baja.
  let comparacion = 'Sin cobros';
  if (semana && punto.dias < 7) comparacion = `Solo ${punto.dias} días del rango`;
  else if (valor > 0 && promedio > 0) {
    const pct = Math.round(((valor - promedio) / promedio) * 100);
    const de = semana ? 'tu semana promedio' : 'tu promedio';
    comparacion = pct === 0 ? `Igual a ${de}` : `${pct > 0 ? '+' : ''}${pct}% contra ${de}`;
  }
  return (
    <div className={styles.tooltip}>
      <span className={styles.tooltipFecha}>{semana ? tituloSemana(label, punto.hasta) : fechaLegible(label)}</span>
      <span className={styles.tooltipValor}>{formato(valor)}</span>
      <span className={`${styles.tooltipMeta} ${valor > promedio ? styles.tooltipArriba : ''}`}>{comparacion}</span>
    </div>
  );
}

function GraficoCaja({ datos: dias, height, fmt, formatearEje, reduceMotion, className }) {
  const [activo, setActivo] = useState(null);
  const { semanal, serie: datos, total, promedio } = serieCaja(dias);

  if (total === 0) {
    return (
      <div className={`${styles.cajaVacia} ${className}`} style={{ height: `${height}px` }}>
        <strong>Todavía no entró plata en estos días.</strong>
        <span>Cuando cobres, cada día aparece como una columna.</span>
      </div>
    );
  }

  // "Hoy" solo si el rango termina hoy (un rango elegido puede ser del pasado).
  const ahora = new Date();
  const hoyIso = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
  const ultimo = datos[datos.length - 1];
  const hoyIdx = (ultimo?.hasta || ultimo?.etiqueta) === hoyIso ? datos.length - 1 : -1;
  const EtiquetaHoy = ({ x, y, width, index }) =>
    index === hoyIdx ? (
      <text x={x + width / 2} y={y - 6} textAnchor="middle" className={styles.etiquetaHoy}>
        Hoy
      </text>
    ) : null;

  return (
    <div
      className={`${styles.wrap} ${styles.wrapCaja} ${className}`}
      style={{ height: `${height}px` }}
      role="img"
      aria-label={`Plata por ${semanal ? 'semana' : 'día'}. Total ${fmt(total)}, promedio ${semanal ? 'semanal' : 'diario'} ${fmt(promedio)}.`}
    >
      {/* Leyenda de la línea punteada: fuera del dibujo para no pisar columnas. */}
      <span className={styles.leyendaPromedio} aria-hidden="true">
        <span className={styles.leyendaPromedioLinea} />
        {semanal ? 'Semana promedio' : 'Promedio'} {fmt(promedio)}
      </span>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={datos}
          margin={{ top: 32, right: 4, left: 0, bottom: 0 }}
          barCategoryGap={semanal ? '28%' : '24%'}
          onMouseMove={(e) => setActivo(Number.isInteger(e?.activeTooltipIndex) ? e.activeTooltipIndex : null)}
          onMouseLeave={() => setActivo(null)}
        >
          <XAxis
            dataKey="etiqueta"
            tickFormatter={semanal ? fechaCorta : formatearEje}
            height={28}
            tickMargin={8}
            minTickGap={semanal ? 24 : 18}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--c-text-3)', fontSize: 12, fontWeight: 500, fontFamily: FUENTES }}
          />
          <YAxis
            width={44}
            tickCount={3}
            tickFormatter={COMPACTO}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--c-text-3)', fontSize: 12, fontFamily: FUENTES }}
          />
          <Tooltip content={<TooltipCaja formato={fmt} promedio={promedio} />} cursor={false} />
          <ReferenceLine
            y={promedio}
            stroke="var(--c-text-3)"
            strokeDasharray="2 5"
            strokeWidth={1.5}
            ifOverflow="extendDomain"
          />
          <Bar
            dataKey="valor"
            radius={[5, 5, 2, 2]}
            maxBarSize={semanal ? 34 : 26}
            minPointSize={3}
            isAnimationActive={!reduceMotion}
            animationDuration={520}
            animationEasing="ease-out"
          >
            {datos.map((d, i) => (
              <Cell
                key={d.etiqueta || i}
                fill={i === hoyIdx ? 'var(--c-accent)' : d.valor === 0 ? 'var(--c-border)' : COLUMNA}
                fillOpacity={activo === null || activo === i ? 1 : 0.4}
                style={{ transition: 'fill-opacity 140ms ease-out' }}
              />
            ))}
            <LabelList dataKey="valor" content={EtiquetaHoy} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Grafico({
  type = 'bar',
  data = [],
  height = 220,
  formatearValor,
  formatearEje = diaDelMes,
  horizontal = false,
  centro = null,
  className = '',
}) {
  const gradId = useId().replace(/[:]/g, '');
  const [temaRev, setTemaRev] = useState(0);
  const [hoverIdx, setHoverIdx] = useState(null);
  const [reduceMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const obs = new MutationObserver(() => setTemaRev((n) => n + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  if (!data.length) return null;

  const { accent, borde, superficie, texto2, texto3 } =
    typeof window === 'undefined'
      ? { accent: '#0f5b47', borde: '#dbe5df', superficie: '#ffffff', texto2: '#48594f', texto3: '#5d6e65' }
      : leerTokens();
  const fmt = formatearValor || COMPACTO;
  const esTendencia = type === 'area' || type === 'line';
  const esDonut = type === 'donut' || type === 'pie';

  const ejes = {
    axisLine: false,
    tickLine: false,
    style: { fontFamily: FUENTES },
    tick: { fill: texto3, fontSize: 13, fontWeight: 500 },
  };

  const mapeado = data.map((d) => {
    const punto = { etiqueta: d.label || '', valor: Number(d.value) || 0 };
    if (Array.isArray(d.meta) && d.meta.length > 0) punto.meta = d.meta;
    return punto;
  });

  if (type === 'caja') {
    return (
      <GraficoCaja
        datos={mapeado}
        height={height}
        fmt={fmt}
        formatearEje={formatearEje}
        reduceMotion={reduceMotion}
        className={className}
      />
    );
  }

  if (esDonut) {
    const total = mapeado.reduce((acc, d) => acc + d.valor, 0);
    const conPct = mapeado.map((d) => ({ ...d, pct: total > 0 ? (d.valor / total) * 100 : 0 }));
    const activo = hoverIdx !== null ? conPct[hoverIdx] : null;
    return (
      <div className={`${styles.donutBox} ${className}`} role="img" aria-label="Distribución">
        <div className={styles.donutArea} style={{ height: `${height}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={conPct}
                dataKey="valor"
                nameKey="etiqueta"
                sort={false}
                startAngle={90}
                endAngle={-270}
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={2}
                minAngle={3}
                cornerRadius={4}
                stroke={superficie}
                strokeWidth={3}
                onMouseEnter={(_, i) => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                isAnimationActive={!reduceMotion}
                animationDuration={420}
              >
                {conPct.map((d, i) => (
                  <Cell
                    key={d.etiqueta || i}
                    fill={PALETA[i % PALETA.length]}
                    style={{
                      transition: 'opacity var(--t-fast)',
                      opacity: hoverIdx === null || hoverIdx === i ? 1 : 0.32,
                    }}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          {(activo || centro) && (
            <div className={styles.donutCentro} aria-hidden="true">
              <span className={styles.donutCentroValor}>{activo ? fmt(activo.valor) : centro.valor}</span>
              <span className={styles.donutCentroEtiqueta}>
                {activo ? `${activo.etiqueta} · ${Math.round(activo.pct)}%` : centro.etiqueta}
              </span>
            </div>
          )}
        </div>
        <div className={styles.leyenda}>
          {conPct.map((d, i) => (
            <div key={d.etiqueta || i} className={`${styles.leyendaRow} ${hoverIdx === i ? styles.leyendaRowActiva : ''}`}>
              <div className={styles.leyendaFila}>
                <span className={styles.leyendaDot} style={{ background: PALETA[i % PALETA.length] }} />
                <span className={styles.leyendaTexto}>{d.etiqueta}</span>
                <span className={styles.leyendaValor}>{fmt(d.valor)}</span>
                <span className={styles.leyendaPct}>{Math.round(d.pct)}%</span>
              </div>
              <div className={styles.leyendaTrack}>
                <span className={styles.leyendaTrackFill} style={{ width: `${Math.max(2, d.pct)}%`, backgroundColor: PALETA[i % PALETA.length] }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const area = esTendencia ? (
    <defs>
      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={accent} stopOpacity={0.32} />
        <stop offset="50%" stopColor={accent} stopOpacity={0.1} />
        <stop offset="100%" stopColor={accent} stopOpacity={0.02} />
      </linearGradient>
    </defs>
  ) : null;

  const ultimoIdx = mapeado.length - 1;
  const ultimo = mapeado[ultimoIdx];
  let mejorIdx = 0;
  mapeado.forEach((d, i) => {
    if (d.valor > mapeado[mejorIdx].valor) mejorIdx = i;
  });
  const mejor = mapeado[mejorIdx];

  const puntoHoy = esTendencia && ultimo?.valor > 0 ? (
    <ReferenceDot x={ultimo.etiqueta} y={ultimo.valor} r={5} fill={accent} stroke={superficie} strokeWidth={2} ifOverflow="extendDomain" />
  ) : null;

  const puntoMejor = esTendencia && mejor.valor > 0 && mejorIdx !== ultimoIdx ? (
    <ReferenceDot
      x={mejor.etiqueta}
      y={mejor.valor}
      r={3.5}
      fill={accent}
      fillOpacity={0.45}
      ifOverflow="extendDomain"
    />
  ) : null;

  const EtiquetaBarraRanking = ({ x, y, width, value }) => {
    const ancho = Number(width) || 0;
    const dentro = ancho > 60;
    return (
      <text
        x={dentro ? x + ancho - 8 : x + ancho + 6}
        y={y + 9}
        textAnchor={dentro ? 'end' : 'start'}
        dominantBaseline="central"
        fill={dentro ? 'var(--c-on-accent)' : texto2}
        fontFamily={FUENTES}
        fontSize={13}
        fontWeight={700}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {fmt(value)}
      </text>
    );
  };

  if (horizontal) {
    const graficoApaisado = (
      <BarChart data={mapeado} layout="vertical" margin={{ top: 2, right: 44, left: 0, bottom: 0 }} barCategoryGap="14%">
        <XAxis type="number" hide domain={[0, 'dataMax']} />
        <CartesianGrid horizontal={false} strokeDasharray="4 4" stroke={borde} />
        <YAxis
          type="category"
          dataKey="etiqueta"
          reversed
          axisLine={false}
          tickLine={false}
          width={104}
          interval={0}
          tickFormatter={(l) => (typeof l === 'string' && l.length > 22 ? `${l.slice(0, 22)}…` : l)}
          style={{ fontFamily: FUENTES }}
          tick={{ fill: texto2, fontSize: 13, fontWeight: 500 }}
        />
        <Tooltip content={<ContenidoTooltip formato={fmt} />} cursor={{ fill: hexRgba(accent, 0.06) }} />
        <Bar
          dataKey="valor"
          radius={[0, 7, 7, 0]}
          barSize={18}
          background={{ fill: hexRgba(accent, 0.07), radius: 7 }}
          isAnimationActive={!reduceMotion}
          animationDuration={420}
        >
          {mapeado.map((_, i) => (
            <Cell key={i} fill={i === 0 ? 'var(--c-accent-hover)' : accent} />
          ))}
          <LabelList dataKey="valor" content={EtiquetaBarraRanking} />
        </Bar>
      </BarChart>
    );
    return (
      <div className={`${styles.wrap} ${className}`} style={{ height: `${height}px` }} role="img" aria-label="Ranking">
        <ResponsiveContainer width="100%" height="100%">
          {graficoApaisado}
        </ResponsiveContainer>
      </div>
    );
  }

  const grafico = esTendencia ? (
    <AreaChart data={mapeado} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
      {area}
      <CartesianGrid strokeDasharray="4 4" vertical={false} stroke={borde} />
      <XAxis dataKey="etiqueta" tickFormatter={formatearEje} height={28} tickMargin={8} minTickGap={16} {...ejes} />
      <YAxis width={42} tickFormatter={COMPACTO} domain={[0, 'auto']} {...ejes} />
      <Tooltip content={<ContenidoTooltip formato={fmt} />} cursor={{ stroke: hexRgba(accent, 0.25), strokeDasharray: '4 4' }} />
      <Area
        type="monotone"
        dataKey="valor"
        stroke={accent}
        strokeWidth={3}
        fill={`url(#${gradId})`}
        isAnimationActive={!reduceMotion}
        animationDuration={420}
      />
      {puntoMejor}
      {puntoHoy}
    </AreaChart>
  ) : (
    <BarChart data={mapeado} margin={{ top: 6, right: 8, left: 0, bottom: 0 }} barCategoryGap="18%">
      <CartesianGrid strokeDasharray="4 4" vertical={false} stroke={borde} />
      <XAxis dataKey="etiqueta" tickFormatter={formatearEje} height={28} tickMargin={8} minTickGap={20} interval="preserveStartEnd" {...ejes} />
      <YAxis width={42} tickFormatter={COMPACTO} domain={[0, 'auto']} {...ejes} />
      <Tooltip content={<ContenidoTooltip formato={fmt} />} cursor={{ fill: hexRgba(accent, 0.07) }} />
      <Bar
        dataKey="valor"
        fill={accent}
        radius={[6, 6, 0, 0]}
        maxBarSize={30}
        isAnimationActive={!reduceMotion}
        animationDuration={420}
      />
    </BarChart>
  );

  return (
    <div className={`${styles.wrap} ${className}`} style={{ height: `${height}px` }} role="img" aria-label="Gráfico">
      <ResponsiveContainer width="100%" height="100%">
        {grafico}
      </ResponsiveContainer>
    </div>
  );
}