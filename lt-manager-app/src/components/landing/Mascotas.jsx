// Milo cambia de forma según el rubro. Glifos simples, trazo grueso, mismo lenguaje.

const ICONOS = {
  barberia: (
    <>
      <circle cx="12" cy="30" r="3.2" />
      <circle cx="12" cy="18" r="3.2" />
      <path d="M15 17 32 31M15 31 32 17" />
    </>
  ),
  gimnasio: (
    <>
      <path d="M14 20h20" />
      <rect x="7" y="14" width="6" height="12" rx="2" />
      <rect x="35" y="14" width="6" height="12" rx="2" />
      <rect x="12" y="17" width="3" height="6" rx="1" />
      <rect x="33" y="17" width="3" height="6" rx="1" />
    </>
  ),
  verduleria: (
    <>
      <path d="M24 20c-8 0-13 6-13 13l13 9 13-9c0-7-5-13-13-13Z" />
      <path d="M24 20v-6M24 14c-4-4-8-3-8-3M24 14c4-4 8-3 8-3" />
    </>
  ),
  farmacia: (
    <>
      <rect x="10" y="18" width="28" height="14" rx="7" />
      <path d="M24 18v14" />
    </>
  ),
  ferreteria: (
    <>
      <path d="M18 31 33 16" />
      <path d="M30 13a6 6 0 0 1 7 7l-4 4-7-7 4-4Z" />
      <rect x="12" y="29" width="8" height="8" rx="2" transform="rotate(-45 16 33)" />
    </>
  ),
  restaurante: (
    <>
      <path d="M18 12v10c0 2 1 3 3 3v13" />
      <path d="M14 12v7M22 12v7" />
      <path d="M32 12c3 0 5 3 5 7s-2 6-5 6v13" />
    </>
  ),
  estetica: (
    <>
      <rect x="21" y="10" width="6" height="18" rx="3" />
      <path d="M20 28h8l-4 10-4-10Z" />
    </>
  ),
  comercio: (
    <>
      <path d="M12 20h24l-2 16H14l-2-16Z" />
      <path d="M18 20v-4a6 6 0 0 1 12 0v4" />
    </>
  ),
};

export const MASCOTAS = [
  { rubro: 'Barbería', forma: 'Tijera con patas', icono: ICONOS.barberia },
  { rubro: 'Gimnasio', forma: 'Mancuerna con brazos', icono: ICONOS.gimnasio },
  { rubro: 'Verdulería', forma: 'Zanahoria con hojas', icono: ICONOS.verduleria },
  { rubro: 'Farmacia', forma: 'Cápsula con ojos', icono: ICONOS.farmacia },
  { rubro: 'Ferretería', forma: 'Llave inglesa', icono: ICONOS.ferreteria },
  { rubro: 'Restaurante', forma: 'Tenedor y cuchillo', icono: ICONOS.restaurante },
  { rubro: 'Estética', forma: 'Pincel con cara', icono: ICONOS.estetica },
  { rubro: 'Comercio', forma: 'Bolsa de compras', icono: ICONOS.comercio },
];

export function GlifoRubro({ icono }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icono}
    </svg>
  );
}

