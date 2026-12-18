// Una figura ya rasterizada: colores, luz, sombra y contorno.
export default function Sprite({ capa }) {
  return (
    <>
      {capa.capas.map((c) => <path key={c.color} d={c.d} style={{ fill: c.color }} />)}
      <path d={capa.luz} fill="#fff" opacity="0.35" />
      <path d={capa.sombra} fill="#4a2500" opacity="0.22" />
      <path d={capa.borde} fill="#2b2118" />
    </>
  );
}
