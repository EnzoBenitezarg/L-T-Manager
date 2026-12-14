// Cuerpos de Milo por rubro. Todos usan el mismo esqueleto (viewBox 96):
// cara en el centro (ojos en y=39, boca en y=52), hombros en y=33 a los
// costados (x=20 y x=76) y pies desde y=64. Cada forma dibuja el objeto del
// oficio para que la cara, los brazos y los pies calcen encima.
//
// detras:  lo que va atrás de brazos y piernas (asas, orejas, vapor).
// cuerpo:  el objeto; se anima entero (respira, salta, tiembla).
// delante: lo que va sobre la cara (sombreros, cascos).
// piel:    color del objeto si no es el amarillo de Milo.
// extremidades: color de brazos y pies si la piel es muy clara.
// birome:  si lleva la birome en la oreja (las formas con algo arriba, no).

const BASE = {
  birome: true,
  cuerpo: (s) => <rect className={s.piel} x="24" y="19" width="48" height="48" rx="18" />,
};

export const FORMAS = {
  base: BASE,

  poste: {
    cuerpo: (s, id) => (
      <>
        <clipPath id={id}>
          <rect x="26" y="16" width="44" height="50" rx="10" />
        </clipPath>
        <rect className={s.piel} x="26" y="16" width="44" height="50" rx="10" />
        <g clipPath={`url(#${id})`} className={s.acento} opacity="0.5">
          <path d="M14 30 L40 4 h10 L24 30 Z" />
          <path d="M14 48 L58 4 h10 L24 48 Z" />
          <path d="M14 66 L76 4 h10 L24 66 Z" />
          <path d="M30 70 L84 16 v10 L40 70 Z" />
          <path d="M48 70 L84 34 v10 L58 70 Z" />
          <path d="M66 70 L84 52 v10 L76 70 Z" />
        </g>
        <rect className={s.sombra} x="23" y="9" width="50" height="9" rx="4.5" />
        <circle className={s.sombra} cx="48" cy="7" r="4" />
        <rect className={s.sombra} x="23" y="63" width="50" height="7" rx="3.5" />
      </>
    ),
  },

  frasco: {
    cuerpo: (s) => (
      <>
        <rect className={s.sombra} x="38" y="15" width="20" height="13" rx="3" />
        <rect className={s.acento} x="34" y="5" width="28" height="13" rx="4" />
        <rect className={s.piel} x="24" y="25" width="48" height="42" rx="14" />
        <rect className={s.brillo} x="29" y="30" width="5" height="15" rx="2.5" />
      </>
    ),
  },

  maletinMedico: {
    detras: (s) => <path className={s.trazo} d="M38 27v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6" />,
    cuerpo: (s) => (
      <>
        <rect className={s.piel} x="22" y="25" width="52" height="42" rx="9" />
        <path className={s.claro} d="M62 54h4v4h4v4h-4v4h-4v-4h-4v-4h4z" />
      </>
    ),
  },

  maletin: {
    detras: (s) => <path className={s.trazo} d="M38 27v-6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v6" />,
    cuerpo: (s) => (
      <>
        <rect className={s.piel} x="22" y="25" width="52" height="42" rx="9" />
        <rect className={s.sombra} x="22" y="59" width="52" height="3" />
        <rect className={s.acento} x="43" y="24" width="10" height="7" rx="2" />
      </>
    ),
  },

  diente: {
    piel: '#f4f6f1',
    extremidades: '#d3dcd5',
    cuerpo: (s) => (
      <path
        className={`${s.piel} ${s.contorno}`}
        d="M36 18C28 14 22 22 24 34C26 46 29 54 31 64C32 69 38 69 39 64L42 56C43 52 53 52 54 56L57 64C58 69 64 69 65 64C67 54 70 46 72 34C74 22 68 14 60 18C54 21 42 21 36 18Z"
      />
    ),
  },

  capsula: {
    cuerpo: (s) => (
      <>
        <rect className={s.piel} x="26" y="15" width="44" height="54" rx="22" />
        <path className={s.acento} d="M26 45V37A22 22 0 0 1 70 37V45Z" />
        <rect className={s.brillo} x="31" y="22" width="4" height="12" rx="2" />
      </>
    ),
  },

  globo: {
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M30 58 L25 70 L42 60 Z" />
        <rect className={s.piel} x="22" y="18" width="52" height="44" rx="18" />
      </>
    ),
  },

  perro: {
    birome: false,
    cuerpo: (s) => (
      <>
        <rect className={s.piel} x="24" y="19" width="48" height="48" rx="18" />
        <path className={s.sombra} d="M31 20C20 18 13 29 15 43C16 50 23 51 25 45L31 27Z" />
        <path className={s.sombra} d="M65 20C76 18 83 29 81 43C80 50 73 51 71 45L65 27Z" />
        <ellipse className={s.tinta} cx="48" cy="47" rx="3.6" ry="2.6" />
      </>
    ),
  },

  pesa: {
    detras: (s) => <path className={s.asa} d="M33 34V22a15 12 0 0 1 30 0V34" />,
    cuerpo: (s) => (
      <>
        <ellipse className={s.piel} cx="48" cy="45" rx="27" ry="23" />
        <rect className={s.hierro} x="33" y="62" width="30" height="6" rx="3" />
        <rect className={s.hierro} x="38" y="56" width="20" height="8" rx="4" />
        <text className={s.kg} x="48" y="62.2">16 KG</text>
        <path className={s.brillo} d="M28 40a20 18 0 0 1 9-13" />
      </>
    ),
  },

  pelota: {
    cuerpo: (s) => (
      <>
        <circle className={s.piel} cx="48" cy="44" r="25" />
        <path className={s.costura} d="M26 33q13 11 0 23" />
        <path className={s.costura} d="M70 33q-13 11 0 23" />
      </>
    ),
  },

  pelotaPilates: {
    piel: '#8fd3b6',
    cuerpo: (s) => (
      <>
        <circle className={s.piel} cx="48" cy="44" r="25" />
        <path className={s.brillo} d="M30 36a19 19 0 0 1 12-14" />
      </>
    ),
  },

  taza: {
    detras: (s) => (
      <>
        <path className={s.trazoGrueso} d="M70 33h3a9 9 0 0 1 0 18h-3" />
        <g className={s.vapor}>
          <path d="M38 18q-4-5 0-9" />
          <path d="M48 17q-4-5 0-10" />
          <path d="M58 18q-4-5 0-9" />
        </g>
      </>
    ),
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M22 25H72V50Q72 67 55 67H39Q22 67 22 50Z" />
        <rect className={s.cafe} x="22" y="24" width="50" height="6" rx="3" />
      </>
    ),
  },

  pan: {
    piel: '#efb661',
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M22 46C22 26 36 18 48 18C60 18 74 26 74 46V59Q74 67 66 67H30Q22 67 22 59Z" />
        <g className={s.corte}>
          <path d="M34 28l5-6" />
          <path d="M45 25l5-6" />
          <path d="M56 27l5-6" />
        </g>
      </>
    ),
  },

  chef: {
    cuerpo: BASE.cuerpo,
    delante: (s) => (
      <g className={s.claro}>
        <circle className={s.contorno} cx="37" cy="14" r="8" />
        <circle className={s.contorno} cx="59" cy="14" r="8" />
        <circle className={s.contorno} cx="48" cy="10" r="10" />
        <rect className={s.contorno} x="33" y="14" width="30" height="10" rx="3" />
      </g>
    ),
  },

  bolsa: {
    detras: (s) => <path className={s.trazo} d="M38 25q10-15 20 0" />,
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M26 24H70L73 64Q73 67 70 67H26Q23 67 23 64Z" />
        <path className={s.sombra} d="M26 24H70L70.6 30H25.4Z" />
      </>
    ),
  },

  bolsaVerde: {
    detras: (s) => (
      <>
        <path className={s.hoja} d="M42 25q-9-9-3-17q6 7 3 17Z" />
        <path className={s.hoja} d="M53 25q4-12 13-12q-3 10-13 12Z" />
        <path className={s.zanahoria} d="M46 25l2-13l4 13Z" />
      </>
    ),
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M26 24H70L73 64Q73 67 70 67H26Q23 67 23 64Z" />
        <path className={s.sombra} d="M26 24H70L70.6 30H25.4Z" />
      </>
    ),
  },

  remera: {
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M35 18Q48 26 61 18L77 25L72 38L67 35V67H29V35L24 38L19 25Z" />
        <path className={s.costura} d="M38 19.5Q48 25 58 19.5" />
      </>
    ),
  },

  libro: {
    birome: false,
    cuerpo: (s) => (
      <>
        <rect className={s.claro} x="28" y="20" width="44" height="47" rx="4" />
        <rect className={s.piel} x="24" y="18" width="46" height="46" rx="5" />
        <rect className={s.sombra} x="24" y="18" width="7" height="46" rx="3" />
        <path className={s.acento} d="M58 16h8v16l-4-3l-4 3Z" />
      </>
    ),
  },

  tuerca: {
    piel: '#c9d2cc',
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M21 43L34.5 19.6H61.5L75 43L61.5 66.4H34.5Z" />
        <path className={s.bisel} d="M27 43L37.5 24.8H58.5L69 43L58.5 61.2H37.5Z" />
      </>
    ),
  },

  caja: {
    piel: '#d9a65f',
    cuerpo: (s) => (
      <>
        <rect className={s.piel} x="22" y="22" width="52" height="45" rx="4" />
        <path className={s.sombra} d="M22 22H74V27H22Z" />
        <rect className={s.cinta} x="43" y="22" width="10" height="12" />
        <path className={s.costura} d="M62 62v-6m-3 3l3-3l3 3" />
      </>
    ),
  },

  casa: {
    birome: false,
    cuerpo: (s) => (
      <>
        <rect className={s.sombra} x="61" y="15" width="7" height="14" rx="1.5" />
        <path className={s.piel} d="M48 14L72 33V64Q72 67 69 67H27Q24 67 24 64V33Z" />
        <path className={s.acento} d="M48 10L79 35L75 39L48 17L21 39L17 35Z" />
        <rect className={s.sombra} x="43" y="58" width="10" height="9" rx="2" />
      </>
    ),
  },

  casco: {
    birome: false,
    cuerpo: BASE.cuerpo,
    delante: (s) => (
      <g className={s.naranja}>
        <path d="M28 24Q28 4 48 4Q68 4 68 24Z" />
        <rect x="21" y="21" width="54" height="6" rx="3" />
        <rect className={s.brillo} x="45" y="6" width="6" height="15" rx="3" />
      </g>
    ),
  },

  lavarropas: {
    piel: '#eef1ee',
    extremidades: '#c3cdc6',
    cuerpo: (s) => (
      <>
        <rect className={`${s.piel} ${s.contorno}`} x="24" y="17" width="48" height="51" rx="8" />
        <path className={s.panel} d="M24 25V25a8 8 0 0 1 8-8H64a8 8 0 0 1 8 8V27H24Z" />
        <circle className={s.acento} cx="62" cy="22" r="2.2" />
        <circle className={s.acento} cx="55" cy="22" r="2.2" />
        <circle className={s.vidrio} cx="48" cy="46" r="18" />
      </>
    ),
  },

  balde: {
    birome: false,
    detras: (s) => (
      <>
        <path className={s.trazo} d="M27 28Q48 2 69 28" />
        <g className={s.burbuja}>
          <circle cx="66" cy="14" r="4" />
          <circle cx="74" cy="8" r="2.6" />
          <circle cx="28" cy="13" r="3" />
        </g>
      </>
    ),
    cuerpo: (s) => (
      <>
        <path className={s.piel} d="M25 29H71L66 64Q65.5 67 62.5 67H33.5Q30.5 67 30 64Z" />
        <rect className={s.sombra} x="22" y="25" width="52" height="7" rx="3.5" />
      </>
    ),
  },
};

export function formaMilo(nombre) {
  return FORMAS[nombre] || BASE;
}
