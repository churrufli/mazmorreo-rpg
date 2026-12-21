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
  /** Títulos: Marcellus SC (sólo tiene peso regular; titleBold es un alias histórico). */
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

/** Tipografía de juego: mismos TTF locales y unidades lógicas en Android y web.
 * Marcellus SC tiene sólo peso regular. El énfasis de Barlow se consigue con el
 * archivo seminegrita/negrita; no se añade fontWeight ni fontStyle al alias.
 */
const face = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0) =>
  ({ fontFamily, fontSize, lineHeight, letterSpacing });
const bodyFace = face(F.text, 16, 22);
const readFace = face(F.text, 14, 20);
const captionFace = face(F.text, 13, 18);
const titleFace = face(F.title, 20, 26);
const sectionFace = face(F.title, 16, 21);

export const TYPE = {
  display: face(F.title, 38, 46, 2),
  heroName: face(F.title, 32, 40, 1),
  chapter: face(F.title, 28, 35),
  ending: face(F.title, 34, 42),
  screenTitle: face(F.title, 22, 28, 0.5),
  modalTitle: titleFace,
  sectionTitle: sectionFace,
  smallTitle: face(F.title, 14, 18),
  titleLabel: face(F.title, 13, 17),
  tagline: face(F.title, 14, 19, 1),
  body: bodyFace,
  reading: readFace,
  readingItalic: face(F.italic, 14, 20),
  narrative: face(F.text, 18, 24),
  narrativeItalic: face(F.italic, 18, 24),
  subtitle: face(F.italic, 16, 22),
  bodyEmphasis: face(F.rulesBold, 16, 22),
  bodyStrong: face(F.textBold, 16, 22),
  readingEmphasis: face(F.rulesBold, 14, 20),
  caption: captionFace,
  captionEmphasis: face(F.rulesBold, 13, 18),
  hint: face(F.italic, 13, 18),
  label: face(F.title, 13, 17, 0.5),
  micro: face(F.text, 11, 14),
  microEmphasis: face(F.rulesBold, 11, 14),
  microItalic: face(F.italic, 11, 14),
  microTitle: face(F.title, 11, 14, 0.5),
  eyebrow: face(F.rulesBold, 11, 14, 1),
  upperLabel: { ...face(F.rulesBold, 11, 14, 1), textTransform: 'uppercase' as const },
  chapterKicker: { ...face(F.title, 14, 18, 2), textTransform: 'uppercase' as const },
  button: face(F.title, 17, 22, 0.6),
  buttonSmall: face(F.title, 14, 18, 0.3),
  buttonCombat: { fontFamily: F.rulesBold, letterSpacing: 0.15 },
  buttonSub: face(F.text, 12, 16),
  // Campo de batalla: los rótulos viven en franjas de altura fija.
  hudText: face(F.text, 12, 15),
  hudEmphasis: face(F.rulesBold, 12, 15),
  hudLog: face(F.text, 13, 17),
  hudLogEmphasis: face(F.rulesBold, 13, 17),
  hudValue: face(F.rulesBold, 13, 17),
  hudTiny: face(F.text, 10, 12),
  roundLabel: face(F.text, 9, 11),
  roundValue: face(F.title, 16, 18),
  // Nombres de formaciones: tienen función de título ornamental, no de texto de HUD.
  divider: face(F.title, 11, 13, 0.4),
  dividerCompact: face(F.title, 9, 11, 0.35),
  handBadge: face(F.rulesBold, 8.5, 11),
  buttonBadge: face(F.text, 9.5, 12, 0.4),
  statValue: face(F.rulesBold, 18, 24),
  statLarge: face(F.rulesBold, 20, 26),
  statTitle: face(F.title, 20, 26),
  input: face(F.text, 18, 24),
  inputName: titleFace,
  inputHero: face(F.title, 26, 34),
  inputConfirm: face(F.title, 26, 34, 10),
  // Carteles animados y texto sobre ilustraciones, no texto de lectura.
  combatIntro: face(F.title, 46, 56, 3),
  combatRound: face(F.title, 40, 48, 6),
  combatResult: face(F.title, 26, 34),
  floatingNumber: face(F.title, 30, 38),
  // Seminegrita: más estrecha que la negrita, así los nombres caben en una línea (el autor 2026-12-21).
  cardName: { fontFamily: F.rulesBold, letterSpacing: 0 },
  cardData: { fontFamily: F.rulesBold, letterSpacing: 0 },
  cardSecondary: { fontFamily: F.text, letterSpacing: 0 },
  cardNumber: { fontFamily: F.title, letterSpacing: 0 },
  damageNumber: { fontFamily: F.title, letterSpacing: 0.1 },
  cardNote: { fontFamily: F.title, letterSpacing: 0.5 },
  cardMiss: { fontFamily: F.title, letterSpacing: 1 },
  inlineEmphasis: { fontFamily: F.rulesBold },
  inlineStrong: { fontFamily: F.textBold },
  symbol: { fontSize: 26, lineHeight: 32, fontWeight: 'bold' as const },
} as const;

/** Las medidas dependientes de la carta o del ancho conservan su cálculo:
 * cambiarlas todas por un tamaño fijo rompería el combate en móviles estrechos.
 */
export const TYPE_FIT = {
  combatBreakpoint: 350,
  combatButton: 13.5,
  combatButtonCompact: 12.5,
  combatTight: 11.5,
  combatTighter: 10.5,
  categorySizes: [16, 15, 14],
  categoryStacked: 13.5,
  categoryLineSide: 1.2,
  categoryLineStacked: 1.05,
  actionCardMin: 10,
  actionCardLine: 1.05,
  buttonLine: 1.3,
  buttonMin: 9,
  buttonSmallTwoLines: 11.5,
  buttonTwoLines: 14,
  cardMin: 9,
  cardMax: 17,
  cardStatMin: 8.5,
  cardStatLine: 1.45,
  cardNameSingle: 1.5,
  cardNameDouble: 1.12,
  cardPopMin: 14,
  cardPopLine: 1.25,
  cardMissMin: 12,
  cardNoteMin: 11,
  cardStatusMin: 14,
  slotFontRatio: 0.55,
  slotLineRatio: 0.7,
} as const;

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
 * filo fino de 1 px, cuero oscuro discreto y Marcellus SC sin mayúsculas forzadas. Tres pesos de botón:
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
