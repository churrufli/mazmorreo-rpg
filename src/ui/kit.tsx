import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Image, ImageSourcePropType, ImageStyle, Platform, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle, useWindowDimensions } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BTN_TONE, C, FRAME, FrameTier, HP_STOPS, P, P_CLARO, UI, tintTone, TYPE, TYPE_FIT } from '../theme';
import { IMG, ImgKey } from '../assets';
import { FACE } from '../data/caras';
import { MONSTERS } from '../data/srd';
import { hasPortraitFrame } from '../data/portraitFrames';
import { buttonLabelLayout } from './buttonLabel';
import { sfx } from '../sonido';
import { DUR, EASE, fxOn } from './movimiento';
import { useEscritorio } from './escritorio';

/** Fondo a pantalla completa: se amplía sin deformarse hasta llegar a todos los bordes (el autor 2026-11-02).
 * En la web apaisada (modo escritorio) la ilustración vertical se ajusta al alto, se amplía como mucho un 60 %
 * y se funde por los lados a negro con grano (opaco: no deja ver lo que hay debajo); el contenido va en una
 * columna centrada salvo con `full`. Con `wash`, a los lados va la misma ilustración estirada, desenfocada y muy
 * apagada en vez del negro con grano (decisiones, el autor 2026-11-25).
 * Con `entera`, en el móvil la ilustración se ve completa a lo ancho, arriba, sobre ella misma desenfocada: sin
 * recortar los lados (la cabeza de Aldamar se cortaba en el final, el autor 2026-12-22). */
export function Bg({ src, dim = 0.35, children, style, full, wash, entera }: { src: ImageSourcePropType; dim?: number; children?: React.ReactNode; style?: ViewStyle; full?: boolean; wash?: boolean; entera?: boolean }) {
  // Tamaño explícito: en Android, una Image solo con absoluteFill puede salir a su tamaño natural.
  const { width, height } = useWindowDimensions();
  const esc = useEscritorio();
  const ratio = useRatio(src, esc.on || !!entera);
  if (esc.on) {
    const iw = Math.min(width, height * ratio * BG_ZOOM), ih = iw / ratio;
    return (
      <View style={[s.fill, style]}>
        {wash ? <Image source={src} resizeMode="stretch" blurRadius={24} style={{ position: 'absolute', left: 0, top: 0, width, height }} /> : <Cuero />}
        {wash ? <Image source={IMG.grano} resizeMode="repeat" style={[StyleSheet.absoluteFill, { opacity: 0.25 }]} /> : null}
        {wash ? <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${WASH})` }]} /> : null}
        {/* Si no cabe en alto: con personas o criaturas se recorta solo por abajo, para que se vean las caras (el autor 2026-11-25);
            los paisajes y objetos se centran, recortando lo mismo arriba y abajo (el autor 2026-11-27). */}
        <Image source={src} style={[{ position: 'absolute', left: (width - iw) / 2, top: figure(src) ? Math.max(0, (height - ih) / 2) : (height - ih) / 2, width: iw, height: ih }, WASH_MASK]} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
        {full ? children : <View style={{ flex: 1, width: esc.col, alignSelf: 'center' }}>{children}</View>}
      </View>
    );
  }
  const box = { position: 'absolute' as const, left: 0, top: 0, width, height };
  if (entera) {
    const iw = Math.floor(Math.min(width, height * ratio)), ih = Math.floor(iw / ratio), fade = Math.round(ih * 0.22);
    return (
      <View style={[s.fill, style]}>
        <Image source={src} style={box} resizeMode="cover" blurRadius={24} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${WASH})` }]} />
        <Image source={src} style={{ position: 'absolute', left: (width - iw) / 2, top: 0, width: iw, height: ih }} resizeMode="cover" />
        {/* El pie de la ilustración se funde con el fondo desenfocado. */}
        <Svg width={iw} height={fade} style={{ position: 'absolute', left: (width - iw) / 2, top: ih - fade }}>
          <Defs><LinearGradient id="bgFade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.62} /></LinearGradient></Defs>
          <Rect width={iw} height={fade} fill="url(#bgFade)" />
        </Svg>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
        {children}
      </View>
    );
  }
  return (
    <View style={[s.fill, style]}>
      <Image source={src} style={box} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} />
      {children}
    </View>
  );
}
/** Fondo de cuero oscuro (el autor 2026-11-29: nada de fondos lisos). Tamaño explícito por Android. */
export function Cuero({ opacity = 1 }: { opacity?: number }) {
  const { width, height } = useWindowDimensions();
  return <Image source={IMG.fondo_cuero} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width, height, opacity }} />;
}
/** Escenas y finales sin cara medida en los que sale gente o una criatura. */
const FIGURE_SCENES: string[] = ['escena_baltoplat_atada', 'escena_basilisco_encadenado', 'escena_saqueador_tela', 'victoria_hondaroca', 'victoria_corazon', 'victoria_montana'];
const MONSTER_IMGS = new Set<string>(Object.values(MONSTERS).map(m => m.img));
let KEYS: Map<unknown, string> | undefined;
/** Si una ilustración muestra a una persona o criatura (héroes, aliados, enemigos y escenas con alguien): esas se anclan arriba. */
export function figure(src: ImageSourcePropType): boolean {
  KEYS ??= new Map(Object.entries(IMG).map(([k, v]) => [v, k]));
  const key = KEYS.get(src);
  return !!key && (hasPortraitFrame(key as ImgKey) || MONSTER_IMGS.has(key) || FIGURE_SCENES.includes(key));
}
/** Ampliación máxima de los fondos en escritorio, y proporción si aún no se conoce. */
const BG_ZOOM = 1.6;
const WASH = 0.6;
// Con wash, la ilustración nítida se desvanece por los lados sobre su propio fondo (máscara CSS: el escritorio solo existe en la web).
const WASH_MASK = { maskImage: 'linear-gradient(to right, transparent, #000 24%, #000 76%, transparent)' } as unknown as ImageStyle;
const BG_RATIO = 720 / 1279;
const ratios: Record<string, number> = {};
/** Proporción ancho/alto de una ilustración (en escritorio y en las ilustraciones enteras). */
function useRatio(src: ImageSourcePropType, on: boolean) {
  const uri = (src as { uri?: string })?.uri;
  // En Android las imágenes del paquete traen su tamaño.
  const local = typeof src === 'number' ? Image.resolveAssetSource?.(src) : undefined;
  const [r, setR] = useState(uri ? ratios[uri] ?? BG_RATIO : BG_RATIO);
  useEffect(() => {
    if (!on || !uri) return;
    if (ratios[uri]) { setR(ratios[uri]); return; }
    Image.getSize(uri, (w, h) => { ratios[uri] = w / h; setR(w / h); }, () => undefined);
  }, [on, uri]);
  return local?.width ? local.width / local.height : r;
}

/**
 * Recorte de una ilustración de personaje centrado en su cara.
 * zoom = alto de la imagen respecto al alto de la caja; fy = altura de la cara dentro de la caja (0-1).
 */
/** topShare: parte del sobrante que como mucho se recorta por arriba (el resto, por abajo). */
export function Crop({ img, w, h, zoom, fy, topShare = 1 }: { img: ImgKey; w: number; h: number; zoom: number; fy: number; topShare?: number }) {
  const face = FACE[img] ?? [0.5, 0.15]; // sin medir: la cabeza suele estar arriba; se recorta por los pies
  // Siempre cubre el hueco: en cartas bajas (p. ej. con fila de espacios de conjuro) el zoom dejaba la imagen
  // más estrecha que la carta y salía una franja negra a la derecha.
  const ih = Math.max(h * zoom, w * 1.5, h);
  const iw = ih * (2 / 3);
  const left = Math.min(0, Math.max(w - iw, w / 2 - face[0] * iw));
  const top = Math.min(0, Math.max(h - ih, -(ih - h) * topShare, h * fy - face[1] * ih));
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Image source={IMG[img]} style={{ position: 'absolute', left, top, width: iw, height: ih }} />
    </View>
  );
}

// Octógono: rectángulo con las esquinas cortadas en diagonal.
/**
 * Caja medida con onLayout redondeada hacia abajo. En Android `<Svg width>` se queda con la parte entera
 * (parseInt en react-native-svg) y el filo derecho, dibujado con el ancho decimal, salía recortado.
 */
const caja = ({ width, height }: { width: number; height: number }) => ({ width: Math.floor(width), height: Math.floor(height) });

const oct = (x: number, y: number, w: number, h: number, c: number) =>
  `M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z`;

/**
 * Botón con esquinas cortadas (sin rombos: el autor los quitó el 2026-11-01).
 * primary = relleno pergamino con texto oscuro; el resto, fondo oscuro con borde ocre.
 */
/** Largo de la línea más larga al partir el texto en dos por la palabra que más lo equilibra. */
function split2(t: string): [string, string] {
  const w = t.split(' ');
  let best: [string, string] = [t, ''];
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    if (Math.max(a.length, b.length) < Math.max(best[0].length, best[1].length)) best = [a, b];
  }
  return best;
}

/** Alto de referencia de las antiguas placas de cuero (720 × 168): mide el margen de la imagen incrustada en el botón. */
const PH = 168;

let SEAM = 0;
/**
 * Fondo de los botones del combate (segunda fase, 2026-11-30): degradado oscuro del color de su familia, filo fino algo
 * más claro, una luz arriba y una sombra abajo para el relieve, y el grano del cuero muy suave. El dorado, solo al elegirlo.
 */
/**
 * Pieza pintada que se estira sin deformar los bordes (2026-12-09): las esquinas a su medida, los cantos estirados
 * en un solo sentido y el centro en los dos. cx/cy son el corte en píxeles de la imagen; dx/dy, lo que miden en pantalla.
 * Con cy = 0 queda en tres trozos (puntas y centro), a todo el alto.
 */
export function NineSlice({ src, sw, sh, cx, cy, dx, dy, style }: { src: ImageSourcePropType; sw: number; sh: number; cx: number; cy: number; dx: number; dy: number; style?: StyleProp<ViewStyle> }) {
  const cols = [[0, cx], [cx, sw - cx], [sw - cx, sw]] as const, rows = [[0, cy], [cy, sh - cy], [sh - cy, sh]] as const;
  const cells: React.ReactNode[] = [];
  rows.forEach(([y0, y1], j) => cols.forEach(([x0, x1], i) => {
    if (x1 <= x0 || y1 <= y0) return;
    const box: ViewStyle = {
      position: 'absolute', overflow: 'hidden',
      ...(i === 0 ? { left: 0, width: dx } : i === 2 ? { right: 0, width: dx } : { left: dx, right: dx }),
      ...(j === 0 ? { top: 0, height: dy } : j === 2 ? { bottom: 0, height: dy } : { top: dy, bottom: dy }),
    };
    const pw = sw / (x1 - x0), ph = sh / (y1 - y0);
    cells.push(<View key={`${i}${j}`} style={box}><Image source={src} resizeMode="stretch" style={{ position: 'absolute', left: `${(-x0 / (x1 - x0)) * 100}%`, top: `${(-y0 / (y1 - y0)) * 100}%`, width: `${pw * 100}%`, height: `${ph * 100}%` }} /></View>);
  }));
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>{cells}</View>;
}

/** Botones del combate pintados (lote de ChatGPT, 2026-12-09): uno por familia de color. Tamaño de cada imagen y punta. */
export const BTN_IMG: Record<string, { k: ImgKey; sw: number; sh: number; cx: number; cy?: number }> = {
  [P.rojo]: { k: 'boton_ataque', sw: 600, sh: 195, cx: 110 },
  [P.azul]: { k: 'boton_habilidades', sw: 600, sh: 193, cx: 100 },
  [P.verde]: { k: 'boton_objetos', sw: 600, sh: 193, cx: 100 },
  neutro: { k: 'boton_neutro', sw: 600, sh: 437, cx: 100, cy: 100 },
  oro: { k: 'boton_terminar', sw: 600, sh: 192, cx: 80 },
};

function CombatPlate({ tone, width: w, height: h, selected, dim }: { tone: string; width: number; height: number; selected?: boolean; dim?: boolean }) {
  const id = useRef(`cp${SEAM++}`).current;
  const t = BTN_TONE[dim ? 'gris' : tone] ?? BTN_TONE.oro;
  const r = UI.radius.md;
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs>
      <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.top} /><Stop offset="1" stopColor={t.bottom} /></LinearGradient>
      <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#000" stopOpacity={0.05} /><Stop offset="1" stopColor="#000" stopOpacity={0.4} /></LinearGradient>
      <ClipPath id={`${id}c`}><Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r} /></ClipPath>
    </Defs>
    <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r} fill={`url(#${id}f)`} />
    <G clipPath={`url(#${id}c)`} clipRule="nonzero">
      {/* La piel de color de cada familia (texturas del autor), encima del degradado que la oscurece por abajo. */}
      <SvgImage href={IMG[PIEL[dim ? 'gris' : tone] ?? 'textura_ambar']} x={0} y={0} width={w} height={h} opacity={dim ? 0.35 : 0.7} preserveAspectRatio="xMidYMid slice" />
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}s)`} />
      {selected && !dim ? <Rect x={0} y={0} width={w} height={h} fill="#ffe2a0" fillOpacity={0.07} /> : null}
    </G>
    <Path d={`M${r} 1.5H${w - r}`} stroke="#ffffff" strokeOpacity={dim ? 0.03 : 0.11} strokeWidth={1} />
    <Path d={`M${r} ${h - 1.5}H${w - r}`} stroke="#000000" strokeOpacity={0.5} strokeWidth={1} />
    {selected && !dim ? <Rect x={2} y={2} width={w - 4} height={h - 4} rx={r - 1} fill="none" stroke={UI.sem.active} strokeOpacity={0.22} strokeWidth={3} /> : null}
    <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r} fill="none" stroke={selected && !dim ? UI.sem.active : t.edge} strokeOpacity={selected && !dim ? 1 : dim ? 0.55 : 0.75} strokeWidth={selected && !dim ? 1.3 : 1} />
  </Svg>;
}
/**
 * Placa de los botones fuera del combate (variante B, el autor 2026-12-01): esquinas cortadas pequeñas, degradado
 * oscuro con el grano del cuero y un filo de 1 px. El peso (principal, secundario, menor…) o el color propio deciden
 * el tono; el oro intenso queda para lo principal.
 */
function FramePlate({ tone, width: w, height: h, cut }: { tone: ReturnType<typeof tintTone>; width: number; height: number; cut: number }) {
  const id = useRef(`fp${SEAM++}`).current;
  const c = Math.min(cut, h * 0.28);
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs>
      <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={tone.top} />
        <Stop offset="1" stopColor={tone.bottom} />
      </LinearGradient>
      <ClipPath id={`${id}c`}><Path d={oct(0, 0, w, h, c)} /></ClipPath>
    </Defs>
    <G clipPath={`url(#${id}c)`} clipRule="nonzero">
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}f)`} />
      <SvgImage href={IMG.fondo_cuero} x={0} y={0} width={w} height={h} opacity={tone.tex} preserveAspectRatio="xMidYMid slice" />
      <Path d={`M${c} 1.5H${w - c}`} stroke="#ffe6b0" strokeOpacity={0.1} strokeWidth={1} />
    </G>
    <Path d={oct(0.5, 0.5, w - 1, h - 1, c - 0.2)} fill="none" stroke={tone.edge} strokeWidth={1} />
  </Svg>;
}
/** Piel de color de cada botón del combate: la textura de cuero de su familia (rediseño del 2026-11-30, a petición del autor). */
const PIEL: Record<string, ImgKey> = {
  [P.rojo]: 'textura_rojo', [P.azul]: 'textura_azul', [P.verde]: 'textura_verde', [P.oliva]: 'textura_oliva',
  cobre: 'textura_cobre', neutro: 'textura_gris', oro: 'textura_ambar', gris: 'textura_gris',
};
/** Texto de un botón del combate en minúsculas (salvo la primera): «ESPADA LARGA» → «Espada larga». */
export const sentence = (t: string) => (t === t.toLocaleUpperCase('es-ES') ? t.charAt(0) + t.slice(1).toLocaleLowerCase('es-ES') : t);
/** La letra del combate (Barlow Semi Condensed) en minúsculas ocupa menos de cuatro quintas partes de la tabla de avances en mayúsculas. */
const INTER_K = 0.8;
/**
 * Imagen de un lugar o un personaje dentro del botón, a la izquierda y fundiéndose hacia la derecha
 * (el autor 2026-11-29). Los retratos se centran en la cara; los paisajes, en el medio.
 */
function SideImage({ img, width, height }: { img: ImgKey; width: number; height: number }) {
  const id = useRef(`si${SEAM++}`).current;
  const k = height / PH, inset = Math.max(2, 7 * k);
  const h = height - inset * 2, w = Math.min(width * 0.45, h * 2.4);
  const face = FACE[img];
  const iw = w, ih = face ? iw * 1.5 : iw * (1279 / 720);
  const y = face ? Math.min(0, Math.max(h - ih, h * 0.45 - face[1] * ih)) : (h - ih) / 2;
  return <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs>
      <LinearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#fff" stopOpacity={0.95} />
        <Stop offset="0.45" stopColor="#fff" stopOpacity={0.8} />
        <Stop offset="1" stopColor="#fff" stopOpacity={0} />
      </LinearGradient>
      <Mask id={`${id}m`} x="0" y="0" width={width} height={height} maskUnits="userSpaceOnUse">
        <Rect x={inset} y={inset} width={w} height={h} fill={`url(#${id}g)`} />
      </Mask>
      <ClipPath id={`${id}c`}><Path d={oct(inset, inset, width - inset * 2, h, Math.max(0, 42 * k - inset * 0.6))} /></ClipPath>
    </Defs>
    <G clipPath={`url(#${id}c)`} clipRule="nonzero">
      <G mask={`url(#${id}m)`}>
        <SvgImage href={IMG[img]} x={inset} y={inset + y} width={iw} height={ih} preserveAspectRatio="none" />
      </G>
    </G>
  </Svg>;
}

/** off = se ve apagado pero se puede tocar (para explicar por qué no sirve ahora). */
export function Btn({ img, tint, label, onPress, onLongPress, disabled, off, small, sub, badge, style, danger, primary, combatTone, onInfo, icon, tight, corner }: {
  /** Combate: símbolo pequeño a la derecha (lo que gasta la acción); tocarlo explica la acción. */
  corner?: string;
  /** Botón de combate estrecho (tres en una fila): sin icono y con la zona de información más estrecha. */
  tight?: boolean;
  /** Etiqueta pequeña sobre el borde de abajo (por ejemplo, «Desventaja» en rojo); no ocupa alto. */
  badge?: { text: string; color: string };
  /** Lugar o personaje del que habla el botón: su imagen va dentro, a la izquierda, fundiéndose. */
  img?: ImgKey;
  tint?: string; label: string; onPress?: () => void; onLongPress?: () => void; disabled?: boolean; off?: boolean; small?: boolean; sub?: string; style?: ViewStyle; danger?: boolean; primary?: boolean; combatTone?: 'parent' | 'child'; onInfo?: () => void; icon?: string;
}) {
  const { width: screenWidth, fontScale } = useWindowDimensions();
  // Combate (segunda fase): letra sans legible (Barlow Semi Condensed) en minúsculas, algo mayor que la de título en mayúsculas.
  const combatFont = screenWidth < TYPE_FIT.combatBreakpoint ? TYPE_FIT.combatButtonCompact : TYPE_FIT.combatButton;
  const caption = label.toLocaleUpperCase('es-ES');
  // Fuera del combate, la letra de título tal cual se escribe (sin mayúsculas forzadas: variante B, el autor 2026-12-01).
  const shown = sentence(label);
  const k = combatTone ? INTER_K : 1;
  const dim = disabled || off;
  const [box, setBox] = useState<{ width: number; height: number }>();
  const showIcon = !!icon && !!combatTone && !tight;
  // Botón pintado de su familia (las placas de «Usar» y las tiradas siguen con la piel de cuero).
  const pinta = combatTone && !danger && !(label === 'Usar' || label.startsWith('Repetir') || label.startsWith('Usar el')) ? BTN_IMG[tint ?? 'oro'] : undefined;
  // Margen simétrico para el icono (izquierda) y la zona de información (derecha): deja sitio a «HABILIDADES» o «ESCONDERSE» en una línea.
  const combatPadding = onInfo || showIcon ? 34 : 10;
  // Con imagen dentro, el texto se aparta de ella hacia la derecha.
  const imgPad = img && box ? Math.min(box.width * 0.45, box.height * 2.2) * 0.6 : 0;
  const textInset = (combatTone ? (tight ? 36 : combatPadding * 2) : small ? 24 : 44) + imgPad;
  // Botones estrechos del combate: el icono va justo delante del texto centrado, si le queda hueco (campo rediseñado, 2026-12-09).
  const [tw, setTw] = useState(0);
  const iconLeft = box && tw ? (box.width - tw) / 2 - 22 : 0;
  const inline = !!icon && !!combatTone && !!tight && iconLeft >= 4;
  let labelLayout = box && combatTone ? buttonLabelLayout(caption, box.width - textInset, combatFont * fontScale * k) : undefined;
  // Tres en una fila: antes de partir la palabra se prueba con letra algo menor.
  if (box && tight && labelLayout && labelLayout.lines.length > 1) {
    const small1 = buttonLabelLayout(caption, box.width - textInset, TYPE_FIT.combatTight * fontScale * k);
    if (small1.lines.length === 1) labelLayout = small1;
    // Cuatro en una fila (categorías y Esquivar, maqueta v4): un paso más pequeño antes de partir.
    else if (pinta) { const small2 = buttonLabelLayout(caption, box.width - textInset + 10, TYPE_FIT.combatTighter * fontScale * k); if (small2.lines.length === 1) labelLayout = small2; }
  }
  const c = small ? FRAME.cut.small : FRAME.cut.btn;
  // Las líneas en minúsculas, cortadas por los mismos sitios que las calculadas en mayúsculas.
  let at = 0;
  const shownLines = labelLayout?.lines.map(l => { const i = caption.indexOf(l, at); const part = shown.slice(i, i + l.length); at = i + l.length; return part; });
  const labelFs = labelLayout ? labelLayout.fontSize / k / fontScale : combatFont;
  // Peso del botón: desactivado, peligro, color propio, principal, menor (pequeño) o secundario.
  const tier: FrameTier = dim ? 'dim' : danger ? 'danger' : primary ? 'primary' : small ? 'tertiary' : 'secondary';
  const tone = !dim && !danger && tint && P_CLARO[tint] ? tintTone(tint) : FRAME.tier[tier];
  const shade: TextStyle = { textShadowColor: '#000000d0', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 };
  const ink = combatTone ? (dim ? UI.ink.low : UI.ink.hi) : tone.ink;
  // Texto largo: en dos líneas con letra algo menor, sin que el botón crezca. Interlineado 1,3: con menos, Android
  // recortaba por abajo la segunda línea de la fuente de título.
  const fs = combatTone ? combatFont : small ? TYPE.buttonSmall.fontSize : TYPE.button.fontSize;
  // Ancho medio de una mayúscula de la fuente de título con su espaciado: con menos, «CALCULAR CÓMO DESPLAZAR LA LOSA» se cortaba con «…».
  const two = !!box && caption.length * fs * (small ? 0.72 : 0.66) > box.width - textInset;
  const room = box ? box.width - textInset : 1;
  const halves = split2(shown);
  const fs2 = combatTone ? combatFont : Math.max(TYPE_FIT.buttonMin, Math.min(small ? TYPE_FIT.buttonSmallTwoLines : TYPE_FIT.buttonTwoLines, room / (Math.max(halves[0].length, halves[1].length) * 0.64)));
  // Respuesta al tocar: un brillo cálido que se enciende al instante y se apaga suave al soltar.
  const glow = useRef(new Animated.Value(0)).current;
  const lightTo = (v: number, ms: number) => { if (fxOn()) Animated.timing(glow, { toValue: v, duration: ms, easing: EASE.out, useNativeDriver: true }).start(); };
  return (
    <Pressable
      onPressIn={() => lightTo(1, DUR.press)}
      onPressOut={() => lightTo(0, DUR.release)}
      onPress={onPress && (e => { if (combatTone && ((e.nativeEvent as unknown as { detail?: number }).detail ?? 0) > 1) return; sfx(off ? 'error' : 'click_soft', 0.5); onPress(); })}
      onLongPress={onLongPress}
      delayLongPress={350}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!primary }}
      aria-pressed={combatTone ? !!primary : undefined}
      onLayout={e => setBox(caja(e.nativeEvent.layout))}
      style={({ pressed }) => [s.btn, small && s.btnSmall, combatTone && { marginVertical: 1, marginHorizontal: 1, paddingHorizontal: combatPadding, minHeight: 36, paddingVertical: 1 }, combatTone && tight && { paddingHorizontal: 18 }, imgPad ? { paddingLeft: imgPad } : null, two && { paddingVertical: small ? 4 : 8 }, pressed && (combatTone ? s.btnPressedCombat : s.btnPressed), dim && !combatTone && s.btnOff, style]}>
      {() => (
        <>
          {box && combatTone && pinta ? <><NineSlice src={IMG[pinta.k]} sw={pinta.sw} sh={pinta.sh} cx={pinta.cx} cy={pinta.cy ?? 40} dx={pinta.cx * box.height / pinta.sh * (pinta.cy ? 0.45 : 1)} dy={(pinta.cy ?? 40) * box.height / pinta.sh * (pinta.cy ? 0.45 : 0.6)} style={dim && { opacity: 0.5 }} />{primary ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: box.height / 2, borderWidth: 1, borderColor: C.goldHi }]} /> : null}</> : box && combatTone ? <CombatPlate tone={danger ? P.oliva : tint ?? 'oro'} width={box.width} height={box.height} selected={primary} dim={!!dim} /> : box ? <FramePlate tone={tone} cut={c} width={box.width} height={box.height} /> : null}
          {box && img ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, dim && { opacity: 0.45 }]}><SideImage img={img} width={box.width} height={box.height} /></View> : null}
          {/* Esquina doblada en dorado: este botón tiene más detalles manteniéndolo pulsado. */}
          {box && !combatTone && (onInfo || onLongPress) && !dim ? <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill} pointerEvents="none"><Path d={`M${box.width - c - 9} 3H${box.width - c - 2}L${box.width - 3} ${c + 7}V${c + 14}Z`} fill={tone.edge} /></Svg> : null}
          {box && !dim ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: glow }]}>
            <Svg width={box.width} height={box.height}>
              <Defs>
                <RadialGradient id={`btnGlow${primary && !combatTone ? 1 : 0}`} cx="50%" cy="50%" rx="60%" ry="80%">
                  <Stop offset="0" stopColor="#ffe2a0" stopOpacity={primary && !combatTone ? 0.45 : 0.28} />
                  <Stop offset="1" stopColor="#ffe2a0" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              {combatTone
                ? <Rect x={1} y={1} width={box.width - 2} height={box.height - 2} rx={UI.radius.md} fill="url(#btnGlow0)" stroke="#ffe6a0" strokeOpacity={0.55} strokeWidth={1} />
                : <Path d={oct(1.5, 1.5, box.width - 3, box.height - 3, c - 0.6)} fill={`url(#btnGlow${primary ? 1 : 0})`} stroke="#ffe6a0" strokeOpacity={0.7} strokeWidth={0.8} />}
            </Svg>
          </Animated.View> : null}
          {showIcon ? <View pointerEvents="none" style={{ position: 'absolute', left: 10, top: 0, bottom: 0, justifyContent: 'center', opacity: dim ? 0.6 : 0.92 }}><Icon path={icon!} size={17} color={ink} /></View> : null}
          {corner && combatTone && !tight ? <View pointerEvents="none" style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center', opacity: dim ? 0.45 : 0.7 }}><Icon path={corner} size={11} color={ink} /></View> : null}
          {combatTone && tight && icon && (shownLines?.length ?? 1) === 1 ? <View pointerEvents="none" style={{ position: 'absolute', opacity: 0, flexDirection: 'row' }}><Text onLayout={e => setTw(e.nativeEvent.layout.width)} style={[s.btnText, s.btnTextCombat, { fontSize: labelFs, lineHeight: labelFs * TYPE_FIT.buttonLine }]} numberOfLines={1}>{shown}</Text></View> : null}
          {inline ? <View pointerEvents="none" style={{ position: 'absolute', left: iconLeft, top: 0, bottom: 0, justifyContent: 'center', opacity: dim ? 0.6 : 0.95 }}><Icon path={icon!} size={19} color="#f1dfb8" rich={!dim} /></View> : null}
          {combatTone ? <Text testID="combat-button-label" style={[s.btnText, s.btnTextCombat, { ...shade, color: ink, fontSize: labelFs, lineHeight: labelFs * TYPE_FIT.buttonLine, textAlign: 'center', width: '100%' }]} numberOfLines={2} ellipsizeMode="clip">{shownLines?.join('\n') ?? shown}</Text> : two
            ? <Text style={[s.btnText, { ...shade, color: ink, fontSize: fs2, lineHeight: fs2 * TYPE_FIT.buttonLine, letterSpacing: 0, textAlign: 'center' }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={combatTone ? 1 : 0.75}>{halves[1] ? `${halves[0]}\n${halves[1]}` : shown}</Text>
            : <Text style={[s.btnText, small && s.btnTextSmall, { ...shade, color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={combatTone ? 1 : 0.7}>{shown}</Text>}
          {onInfo ? <Pressable accessibilityRole="button" accessibilityLabel={`Información sobre ${label}`} onPress={e => { e.stopPropagation(); onInfo(); }} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: tight ? 28 : 36, minHeight: combatTone ? 36 : 40 }} /> : null}
          {sub ? <Text style={[s.btnSub, { color: dim ? '#a29c90' : '#e4d6bb' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{sub}</Text> : null}
          {badge ? <View pointerEvents="none" style={[s.badge, { borderColor: badge.color }]}><Text style={[s.badgeTxt, { color: badge.color }]} numberOfLines={1}>{badge.text}</Text></View> : null}
        </>
      )}
    </Pressable>
  );
}

/** Textura de cuero de cada color de la paleta. */
const TEXTURA: Record<string, ImgKey> = {
  [P.rojo]: 'textura_rojo', [P.verde]: 'textura_verde', [P.azul]: 'textura_azul', [P.turquesa]: 'textura_turquesa',
  [P.ciruela]: 'textura_ciruela', [P.piedra]: 'textura_gris', [P.morado]: 'textura_morado', [P.oliva]: 'textura_oliva',
};
/** Color de la sección (tienda roja, templo azul…): los paneles de dentro toman su cuero y su borde. */
export const Tono = createContext<string | undefined>(undefined);

/** Cuero que rellena la caja que lo contiene (la caja necesita overflow: 'hidden'): oscuro o del color dado. */
export function Piel({ opacity, tono }: { opacity?: number; tono?: string }) {
  const tex = tono ? TEXTURA[tono] : undefined;
  return <Image source={IMG[tex ?? 'fondo_cuero']} resizeMode="cover" style={[s.panelSkin, { opacity: opacity ?? (tex ? 0.2 : 0.55) }]} />;
}

/** Marco de los paneles y ventanas: esquinas cortadas y un solo filo fino, como los botones (variante B, el autor 2026-12-01). */
function PanelFrame({ width: w, height: h, fill, tex, color }: { width: number; height: number; fill: string; tex?: ImgKey; color?: string }) {
  const id = useRef(`pf${SEAM++}`).current;
  const c = Math.min(FRAME.cut.panel, w / 4, h / 4);
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs><ClipPath id={id}><Path d={oct(0, 0, w, h, c)} /></ClipPath></Defs>
    <G clipPath={`url(#${id})`} clipRule="nonzero">
      <Rect x={0} y={0} width={w} height={h} fill={fill} />
      <SvgImage href={IMG[tex ?? 'fondo_cuero']} x={0} y={0} width={w} height={h} opacity={tex ? 0.2 : 0.45} preserveAspectRatio="xMidYMid slice" />
    </G>
    <Path d={oct(0.5, 0.5, w - 1, h - 1, c - 0.2)} fill="none" stroke={color ?? FRAME.panel.edge} strokeWidth={1} />
  </Svg>;
}

export function Panel({ children, style, tono }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tono?: string }) {
  const ctx = useContext(Tono);
  const t = tono ?? ctx;
  const [box, setBox] = useState<{ width: number; height: number }>();
  const flat = StyleSheet.flatten(style) ?? {};
  // Un borde de aviso propio (rojo al borrar una partida) tiñe el marco; el resto va en dorado.
  const warn = flat.borderColor && flat.borderColor !== C.border && flat.borderColor !== C.gold ? String(flat.borderColor) : undefined;
  return <View onLayout={e => setBox(caja(e.nativeEvent.layout))} style={[s.panel, style, s.panelBare]}>
    {box ? <PanelFrame width={box.width} height={box.height} fill={String(flat.backgroundColor ?? s.panel.backgroundColor)} tex={t ? TEXTURA[t] : undefined} color={warn} /> : null}
    {children}
  </View>;
}

/** Mantiene el encabezado nativo y el nivel HTML real en React Native Web. */
export function heading(level: 1 | 2 | 3) {
  const role = { accessibilityRole: 'header' as const };
  return Platform.OS === 'web' ? { ...role, 'aria-level': level } : role;
}

export const T = ({ children, style, h }: { children: React.ReactNode; style?: TextStyle | TextStyle[]; h?: 1 | 2 | 3 }) => (
  <Text {...(h ? heading(h === 3 ? 2 : 1) : {})} style={[h === 1 ? s.h1 : h === 2 ? s.h2 : h === 3 ? s.h3 : s.p, style]}>{children}</Text>
);

/** Icono MDI. Con `outline`, lleva borde oscuro y sombra (crecen con el icono) para verse sobre fondos de color. */
/**
 * `rich`: trazo crema con un halo cálido alrededor y sombra debajo, como los iconos de la guía del campo
 * (el autor 2026-12-09); el color se aclara hacia arriba.
 */
export function Icon({ path, size = 20, color = C.gold, outline, rich }: { path: string; size?: number; color?: string; outline?: boolean; rich?: boolean }) {
  const gid = `ic${color.replace(/[^0-9a-z]/gi, '')}`;
  return (
    <Svg width={size} height={size} viewBox={outline || rich ? '-2 -2 28 28' : '0 0 24 24'}>
      {rich ? <Defs><LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fffaea" /><Stop offset="1" stopColor={color} /></LinearGradient></Defs> : null}
      {rich ? <Path d={path} fill="#ffcf7a" fillOpacity={0.35} stroke="#ffcf7a" strokeOpacity={0.3} strokeWidth={2.6} strokeLinejoin="round" /> : null}
      {rich ? <Path d={path} fill="#000" fillOpacity={0.6} transform="translate(0.5 0.9)" /> : null}
      {outline ? <Path d={path} fill="#000" fillOpacity={0.55} stroke="#000" strokeOpacity={0.55} strokeWidth={2.4} strokeLinejoin="round" transform="translate(0.7 1.1)" /> : null}
      {outline ? <Path d={path} fill={color} stroke="#1a0f05" strokeWidth={2.2} strokeLinejoin="round" /> : null}
      <Path d={path} fill={rich ? `url(#${gid})` : color} />
    </Svg>
  );
}

/**
 * Barra de vida. Al recibir daño, la barra baja enseguida y deja un rastro claro que se recoge después;
 * al curarse, crece despacio sobre un rastro verde. `delay`: espera al impacto antes de moverse.
 * Sin `color`, cambia suave de verde a amarillo, naranja y rojo según lo que queda, y por debajo de un cuarto late
 * despacio en rojo (segunda fase, 2026-11-30). La cifra de PG sigue al lado: no depende solo del color.
 */
export function Bar({ value, max, color, height = 5, delay = 0 }: { value: number; max: number; color?: string; height?: number; delay?: number }) {
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const front = useRef(new Animated.Value(pct)).current;
  const trail = useRef(new Animated.Value(pct)).current;
  const prev = useRef(pct);
  const [heal, setHeal] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = pct;
    if (was === pct) return;
    front.stopAnimation();
    trail.stopAnimation();
    if (!fxOn()) { front.setValue(pct); trail.setValue(pct); return; }
    const up = pct > was;
    setHeal(up);
    if (up) {
      trail.setValue(pct);
      Animated.timing(front, { toValue: pct, duration: DUR.bar, delay, easing: EASE.out, useNativeDriver: false }).start();
    } else {
      Animated.timing(front, { toValue: pct, duration: 140, delay, easing: EASE.out, useNativeDriver: false }).start();
      Animated.timing(trail, { toValue: pct, duration: DUR.bar, delay: delay + DUR.barLag, easing: EASE.inOut, useNativeDriver: false }).start();
    }
  }, [pct]); // eslint-disable-line react-hooks/exhaustive-deps
  // Malherido: un latido lento y suave del relleno.
  const low = !color && pct > 0 && pct <= 0.25;
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!low || !fxOn()) { beat.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 0.55, duration: 700, easing: EASE.inOut, useNativeDriver: false }),
      Animated.timing(beat, { toValue: 1, duration: 700, easing: EASE.inOut, useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [low]); // eslint-disable-line react-hooks/exhaustive-deps
  const wOf = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  const fill = color ?? front.interpolate({ inputRange: HP_STOPS.at, outputRange: HP_STOPS.color, extrapolate: 'clamp' });
  return (
    <View style={{ height, backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: height, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.9)' }}>
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: wOf(trail), height, backgroundColor: heal ? '#a8e6b4' : '#f0d9a0', opacity: 0.7, borderRadius: height }} />
      <Animated.View style={{ width: wOf(front), height, backgroundColor: fill, opacity: beat, borderRadius: height }}>
        {/* Brillo fino arriba: da volumen sin textura. */}
        <View style={{ position: 'absolute', left: 1, right: 1, top: 0, height: Math.max(1, height * 0.35), backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: height }} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  btn: { paddingVertical: 12, paddingHorizontal: 22, alignItems: 'center', marginVertical: 7, minHeight: 50, justifyContent: 'center' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 12, minHeight: 44, marginVertical: 5, marginHorizontal: 3 },
  btnPressed: { transform: [{ translateY: 1 }, { scale: 0.985 }] },
  btnPressedCombat: { transform: [{ translateY: 1 }, { scale: 0.965 }] },
  btnTextCombat: { ...TYPE.buttonCombat },
  btnOff: { opacity: 0.55 },
  btnText: { ...TYPE.button, color: C.goldHi },
  btnTextSmall: { ...TYPE.buttonSmall },
  badge: { position: 'absolute', bottom: -7, alignSelf: 'center', paddingHorizontal: 6, borderWidth: 1, borderRadius: 7, backgroundColor: '#1a1612', zIndex: 2 },
  badgeTxt: { ...TYPE.buttonBadge },
  btnSub: { ...TYPE.buttonSub, color: '#e6d6b8', marginTop: 1, textShadowColor: '#000000d0', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  panel: { backgroundColor: 'rgba(20,17,13,0.94)', borderColor: C.border, borderWidth: 1, borderRadius: 8, padding: 14, overflow: 'hidden' },
  panelBare: { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, overflow: 'visible' },
  panelSkin: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: 0.55 },
  h1: { ...TYPE.display, color: C.gold, textAlign: 'center' },
  h2: { ...TYPE.screenTitle, color: C.goldHi, marginBottom: 6 },
  h3: { ...TYPE.sectionTitle, color: C.gold, marginBottom: 4 },
  p: { ...TYPE.narrative, color: C.text },
});
