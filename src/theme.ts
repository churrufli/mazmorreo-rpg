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
  /** Títulos: Marcellus SC (solo tiene peso normal; titleBold usa la misma). */
  title: 'MarcellusSC-Regular',
  titleBold: 'MarcellusSC-Regular',
  /** Texto: Barlow Semi Condensed. */
  text: 'BarlowSemiCondensed-Regular',
  textBold: 'BarlowSemiCondensed-Bold',
  italic: 'BarlowSemiCondensed-Italic',
  /** Registro, reglas y explicaciones. */
  rules: 'BarlowSemiCondensed-Regular',
  rulesBold: 'BarlowSemiCondensed-SemiBold',
};

/**
 * Sistema visual del combate (segunda fase, 2026-11-30): radios, márgenes, líneas, superficies y estados comunes.
 * El dorado intenso queda para lo activo, lo seleccionado y lo importante; el resto va en líneas finas y apagadas.
 */
export const UI = {
  radius: { sm: 4, md: 6, lg: 10, pill: 99 },
  space: { xs: 2, sm: 4, md: 6, lg: 10 },
  /** Líneas: finas y de poco contraste; la fuerte solo para lo activo. */
  line: { hair: 'rgba(224,181,110,0.16)', soft: 'rgba(224,181,110,0.32)', strong: '#e0b56e' },
  /** Superficies translúcidas sobre la ilustración del fondo. */
  surface: { glass: 'rgba(9,7,5,0.66)', deep: 'rgba(8,6,4,0.9)', raised: '#1a1510' },
  /** Texto de la interfaz: claro, apagado y gastado. */
  ink: { hi: '#f2e6d0', mid: '#c9bca6', low: '#8d857a' },
  /** Colores con significado. */
  sem: { enemy: '#e0866f', ally: '#9cc9a4', target: '#e0533f', heal: '#5fbf72', support: '#6fa8dc', active: '#f1c97a' },
};

/** Barra de vida: de verde a rojo según lo que queda (también se distingue por la cifra, no solo por el color). */
export const HP_STOPS = { at: [0, 0.2, 0.4, 0.65, 1], color: ['#b8352a', '#c0392b', '#d9822f', '#c9b04a', '#5aa867'] };

/**
 * Botones del combate: fondo oscuro del color de su familia, con un filo fino algo más claro.
 * Atacar rojo, Habilidades azul, Objetos verde, Mover marrón, Esquivar neutro y Terminar turno en oro viejo.
 */
export const BTN_TONE: Record<string, { top: string; bottom: string; edge: string }> = {
  [P.rojo]: { top: '#5e2419', bottom: '#33120c', edge: '#b0563f' },
  [P.azul]: { top: '#20405e', bottom: '#0f2133', edge: '#5d8fb8' },
  [P.verde]: { top: '#24462c', bottom: '#112417', edge: '#62995f' },
  cobre: { top: '#4e3622', bottom: '#2a1c11', edge: '#97704a' },
  neutro: { top: '#48433b', bottom: '#27241f', edge: '#a0978a' },
  oro: { top: '#6a4f1e', bottom: '#3a2a0e', edge: '#c9a25a' },
  gris: { top: '#1f1e1c', bottom: '#141312', edge: '#3a3733' },
};

/** Oscurece un color «#rrggbb» mezclándolo con negro (k = 0 lo deja igual; k = 1, negro). */
const shade = (hex: string, k: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`;

/**
 * Lenguaje general de la interfaz (variante B, elegida por el autor el 2026-12-01): esquinas cortadas pequeñas,
 * filo fino de 1 px, cuero oscuro discreto y Cinzel sin mayúsculas forzadas. Tres pesos de botón:
 * principal (oro), secundario (filo dorado apagado) y menor (casi sin filo). El oro intenso, solo para lo principal.
 */
export const FRAME = {
  cut: { btn: 9, small: 7, panel: 10 },
  tier: {
    primary: { top: '#5c4419', bottom: '#2a1e0a', edge: '#d9ad5c', ink: '#fbe6b4', tex: 0.4 },
    secondary: { top: '#2a2016', bottom: '#100c08', edge: '#a88550', ink: '#f1c97a', tex: 0.5 },
    tertiary: { top: '#1a140e', bottom: '#0d0a07', edge: '#5f4b31', ink: '#dccfb6', tex: 0.45 },
    danger: { top: '#3a3c2a', bottom: '#1a1b11', edge: '#8f936b', ink: '#e4e6c6', tex: 0.5 },
    dim: { top: '#1f1e1c', bottom: '#121110', edge: '#3a3733', ink: '#a29c90', tex: 0.3 },
  },
  /** Paneles y ventanas: el mismo filo fino, sin marcos dobles. */
  panel: { edge: 'rgba(224,181,110,0.38)', shadow: '#0a0603' },
};
export type FrameTier = keyof typeof FRAME.tier;

/** Botón con color propio (lugares del pueblo, familias…): fondo oscuro de su color y filo de su color. */
export const tintTone = (tint: string) => ({ top: shade(tint, 0.62), bottom: shade(tint, 0.84), edge: tint, ink: P_CLARO[tint] ?? C.goldHi, tex: 0.45 });
