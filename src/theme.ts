export const C = {
  bg: '#0d0b09',
  panel: '#1a1612',
  panelHi: '#262019',
  border: '#5a4630',
  gold: '#b8894a',
  goldHi: '#e0b56e',
  text: '#e8dcc8',
  textDim: '#a3957f',
  damage: '#c0392b',
  heal: '#4a9d5b',
  fog: '#000000',
};

/** Paleta de la imagen maestra (abajo): colores de acento además del dorado. */
export const P = {
  rojo: '#b0482e',
  verde: '#4f8a57',
  azul: '#3f7fae',
  turquesa: '#3d8a8c',
  ciruela: '#8a4f7f',
  piedra: '#6b6a60',
  morado: '#74508f',
  oliva: '#6d7052',
};

/** Versión clara de cada color de la paleta, para títulos y textos sobre fondo oscuro. */
export const P_CLARO: Record<string, string> = {
  [P.rojo]: '#e8957a', [P.verde]: '#94d39b', [P.azul]: '#8fc0e6', [P.turquesa]: '#86d0d0',
  [P.ciruela]: '#d39ac6', [P.piedra]: '#c4c1b2', [P.morado]: '#c0a2dc', [P.oliva]: '#c2c597',
};

export const F = {
  title: 'Cinzel-Regular',
  titleBold: 'Cinzel-Bold',
  text: 'CormorantGaramond-Medium',
  textBold: 'CormorantGaramond-Bold',
  italic: 'CormorantGaramond-Italic',
  /** Registro, reglas y explicaciones: Inter, más legible en el móvil. Lore, diálogos y botones siguen con las de arriba. */
  rules: 'Inter-Regular',
  rulesBold: 'Inter-SemiBold',
};
