import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Image, ImageSourcePropType, ImageStyle, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle, useWindowDimensions } from 'react-native';
import Svg, { ClipPath, Defs, G, Image as SvgImage, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BTN_TONE, C, F, HP_STOPS, P, UI } from '../theme';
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
 * apagada en vez del negro con grano (decisiones, el autor 2026-11-25). */
export function Bg({ src, dim = 0.35, children, style, full, wash }: { src: ImageSourcePropType; dim?: number; children?: React.ReactNode; style?: ViewStyle; full?: boolean; wash?: boolean }) {
  // Tamaño explícito: en Android, una Image solo con absoluteFill puede salir a su tamaño natural.
  const { width, height } = useWindowDimensions();
  const esc = useEscritorio();
  const ratio = useRatio(src, esc.on);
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
/** Proporción ancho/alto de una ilustración (solo hace falta en escritorio). */
function useRatio(src: ImageSourcePropType, on: boolean) {
  const uri = (src as { uri?: string })?.uri;
  const [r, setR] = useState(uri ? ratios[uri] ?? BG_RATIO : BG_RATIO);
  useEffect(() => {
    if (!on || !uri) return;
    if (ratios[uri]) { setR(ratios[uri]); return; }
    Image.getSize(uri, (w, h) => { ratios[uri] = w / h; setR(w / h); }, () => undefined);
  }, [on, uri]);
  return r;
}

/**
 * Recorte de una ilustración de personaje centrado en su cara.
 * zoom = alto de la imagen respecto al alto de la caja; fy = altura de la cara dentro de la caja (0-1).
 */
/** topShare: parte del sobrante que como mucho se recorta por arriba (el resto, por abajo). */
export function Crop({ img, w, h, zoom, fy, topShare = 1 }: { img: ImgKey; w: number; h: number; zoom: number; fy: number; topShare?: number }) {
  const face = FACE[img] ?? [0.5, 0.15]; // sin medir: la cabeza suele estar arriba; se recorta por los pies
  const ih = h * zoom;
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

/** Placas de cuero con marco dorado fino (720 × 168, esquinas cortadas de 42 px): una por color de la paleta. */
const PLATE: Record<string, ImgKey> = {
  [P.rojo]: 'cuero_rojo', [P.verde]: 'cuero_verde', [P.azul]: 'cuero_azul', [P.turquesa]: 'cuero_turquesa',
  [P.ciruela]: 'cuero_ciruela', [P.piedra]: 'cuero_gris', [P.morado]: 'cuero_morado', [P.oliva]: 'cuero_oliva',
  // Marrón para moverse y defenderse en combate (rediseño del 2026-11-30).
  cobre: 'cuero_cobre',
};
const PW = 720, PH = 168, CAP = 60;

/** Fondo de cuero en tres recortes: las puntas conservan su forma y solo se estira el tramo central. */
function LeatherSkin({ plate, width, height, selected, dim }: { plate: ImgKey; width: number; height: number; selected?: boolean; dim?: boolean }) {
  const k = height / PH, cap = Math.min(CAP * k, width / 2);
  const parts: [number, number, number, number][] = [[0, cap, 0, CAP], [cap, width - cap, CAP, PW - CAP], [width - cap, width, PW - CAP, PW]];
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {parts.map(([x0, x1, s0, s1], i) => {
      const sx = (x1 - x0) / (s1 - s0);
      return <View key={i} style={{ position: 'absolute', left: x0, top: 0, width: x1 - x0, height, overflow: 'hidden' }}>
        <Image source={IMG[plate]} resizeMode="stretch" style={{ position: 'absolute', width: PW * sx, height, left: -s0 * sx, top: 0 }} />
      </View>;
    })}
    {dim || selected ? <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {dim ? <Path d={oct(0, 0, width, height, 42 * k)} fill="#0c0a08" fillOpacity={0.55} /> : null}
      {selected && !dim ? <>
        <Path d={oct(2, 2, width - 4, height - 4, 42 * k - 1)} fill="none" stroke="#ffca5a" strokeWidth={6} strokeOpacity={0.18} />
        <Path d={oct(2, 2, width - 4, height - 4, 42 * k - 1)} fill="none" stroke="#ffe6a0" strokeWidth={1.6} strokeOpacity={0.9} />
      </> : null}
    </Svg> : null}
  </View>;
}

let SEAM = 0;
/**
 * Fondo de los botones del combate (segunda fase, 2026-11-30): degradado oscuro del color de su familia, filo fino algo
 * más claro, una luz arriba y una sombra abajo para el relieve, y el grano del cuero muy suave. El dorado, solo al elegirlo.
 */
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
    <G clipPath={`url(#${id}c)`}>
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
/** Placa de oro bruñido de los botones generales: degradado dorado, textura ámbar suave, filo oscuro y brillo interior. */
/**
 * Botones generales (sin color propio): cuero casi negro con filo y letra de oro, el de más contraste
 * (el autor 2026-12-01, tras ver que el oro bruñido no se leía bien).
 */
const GOLD_BTN = { stops: ['#2a2016', '#1a130d', '#100c08'], tex: 'fondo_cuero' as ImgKey, texOp: 0.5, edge: '#d9ad5c', inner: '#e0b56e', innerOp: 0.35, ink: '#f1c97a', inkShadow: '#000000e0', sub: '#e4d6bb' };
/** Placa de los botones generales: degradado oscuro, grano de cuero, filo de oro y brillo interior. */
function GoldPlate({ width: w, height: h }: { width: number; height: number }) {
  const id = useRef(`gp${SEAM++}`).current;
  const c = Math.min(14, h * 0.28);
  const g = GOLD_BTN;
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs>
      <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={g.stops[0]} />
        <Stop offset="0.45" stopColor={g.stops[1]} />
        <Stop offset="1" stopColor={g.stops[2]} />
      </LinearGradient>
      <ClipPath id={`${id}c`}><Path d={oct(0, 0, w, h, c)} /></ClipPath>
    </Defs>
    <G clipPath={`url(#${id}c)`}>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}f)`} />
      <SvgImage href={IMG[g.tex]} x={0} y={0} width={w} height={h} opacity={g.texOp} preserveAspectRatio="xMidYMid slice" />
    </G>
    <Path d={oct(0.75, 0.75, w - 1.5, h - 1.5, c - 0.3)} fill="none" stroke={g.edge} strokeWidth={1.5} />
    <Path d={oct(3.5, 3.5, w - 7, h - 7, c - 1.4)} fill="none" stroke={g.inner} strokeOpacity={g.innerOp} strokeWidth={0.8} />
  </Svg>;
}
/** Piel de color de cada botón del combate: la textura de cuero de su familia (rediseño del 2026-11-30, a petición del autor). */
const PIEL: Record<string, ImgKey> = {
  [P.rojo]: 'textura_rojo', [P.azul]: 'textura_azul', [P.verde]: 'textura_verde', [P.oliva]: 'textura_oliva',
  cobre: 'textura_cobre', neutro: 'textura_gris', oro: 'textura_ambar', gris: 'textura_gris',
};
/** Texto de un botón del combate en minúsculas (salvo la primera): «ESPADA LARGA» → «Espada larga». */
export const sentence = (t: string) => (t === t.toLocaleUpperCase('es-ES') ? t.charAt(0) + t.slice(1).toLocaleLowerCase('es-ES') : t);
/** Inter en minúsculas ocupa unas cuatro quintas partes de lo que ocupa Cinzel en mayúsculas (medido en la web). */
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
    <G clipPath={`url(#${id}c)`}>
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
  // Combate (segunda fase): letra sans legible (Inter) en minúsculas, algo mayor que la de título en mayúsculas.
  const combatFont = screenWidth < 350 ? 12.5 : 13.5;
  const caption = label.toLocaleUpperCase('es-ES');
  const shown = combatTone ? sentence(label) : caption;
  const k = combatTone ? INTER_K : 1;
  const dim = disabled || off;
  const [box, setBox] = useState<{ width: number; height: number }>();
  const showIcon = !!icon && !!combatTone && !tight;
  // Margen simétrico para el icono (izquierda) y la zona de información (derecha): deja sitio a «HABILIDADES» o «ESCONDERSE» en una línea.
  const combatPadding = onInfo || showIcon ? 34 : 10;
  // Con imagen dentro, el texto se aparta de ella hacia la derecha.
  const imgPad = img && box ? Math.min(box.width * 0.45, box.height * 2.2) * 0.6 : 0;
  const textInset = (combatTone ? (tight ? 36 : combatPadding * 2) : small ? 24 : 44) + imgPad;
  let labelLayout = box && combatTone ? buttonLabelLayout(caption, box.width - textInset, combatFont * fontScale * k) : undefined;
  // Tres en una fila: antes de partir la palabra se prueba con letra algo menor.
  if (box && tight && labelLayout && labelLayout.lines.length > 1) {
    const small1 = buttonLabelLayout(caption, box.width - textInset, 11.5 * fontScale * k);
    if (small1.lines.length === 1) labelLayout = small1;
  }
  const c = small ? 9 : 12;
  // Las líneas en minúsculas, cortadas por los mismos sitios que las calculadas en mayúsculas.
  let at = 0;
  const shownLines = labelLayout?.lines.map(l => { const i = caption.indexOf(l, at); const part = shown.slice(i, i + l.length); at = i + l.length; return part; });
  const labelFs = labelLayout ? labelLayout.fontSize / k / fontScale : combatFont;
  // Placa: la del color del botón; peligro en oliva, desactivado en gris, combate sin color en ámbar y el resto,
  // principal incluido, en cobre (el autor 2026-11-29: botones generales de un solo color, como antes).
  const plate: ImgKey = dim ? 'cuero_gris' : danger ? 'cuero_oliva' : tint && PLATE[tint] ? PLATE[tint] : combatTone ? 'cuero_ambar' : 'cuero_cobre';
  // Texto claro en todas las placas: con letra oscura el ámbar no se leía en el móvil (el autor 2026-11-29).
  const light = false;
  // Botones generales (sin color propio): placa de oro bruñido con letra oscura (el autor 2026-11-30, en vez del cobre).
  const gold = !combatTone && !dim && !danger && !(tint && PLATE[tint]);
  const gs = GOLD_BTN;
  const shade: TextStyle = gold ? { textShadowColor: gs.inkShadow, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 } : light ? {} : { textShadowColor: '#000000d0', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };
  const ink = combatTone ? (dim ? UI.ink.low : UI.ink.hi) : gold ? gs.ink : dim ? '#a29c90' : light ? '#1f1408' : C.goldHi;
  // Texto largo: en dos líneas con letra algo menor, sin que el botón crezca. Interlineado 1,3: con menos, Android
  // recortaba por abajo la segunda línea de la fuente de título.
  const fs = combatTone ? combatFont : small ? 13 : 17;
  // Ancho medio de una mayúscula de la fuente de título con su espaciado: con menos, «CALCULAR CÓMO DESPLAZAR LA LOSA» se cortaba con «…».
  const two = !!box && caption.length * fs * (small ? 0.72 : 0.66) > box.width - textInset;
  const room = box ? box.width - textInset : 1;
  const halves = split2(caption);
  const fs2 = combatTone ? combatFont : Math.max(9, Math.min(small ? 11.5 : 14, room / (Math.max(halves[0].length, halves[1].length) * 0.64)));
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
      onLayout={e => setBox(e.nativeEvent.layout)}
      style={({ pressed }) => [s.btn, small && s.btnSmall, combatTone && { marginVertical: 1, marginHorizontal: 1, paddingHorizontal: combatPadding, minHeight: 36, paddingVertical: 1 }, combatTone && tight && { paddingHorizontal: 18 }, imgPad ? { paddingLeft: imgPad } : null, two && { paddingVertical: small ? 4 : 8 }, pressed && (combatTone ? s.btnPressedCombat : s.btnPressed), dim && !combatTone && s.btnOff, style]}>
      {() => (
        <>
          {box && gold ? <GoldPlate width={box.width} height={box.height} /> : box && combatTone ? <CombatPlate tone={danger ? P.oliva : tint ?? 'oro'} width={box.width} height={box.height} selected={primary} dim={!!dim} /> : box ? <LeatherSkin plate={plate} width={box.width} height={box.height} dim={!!dim} /> : null}
          {box && img ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, dim && { opacity: 0.45 }]}><SideImage img={img} width={box.width} height={box.height} /></View> : null}
          {/* Esquina doblada en dorado: este botón tiene más detalles manteniéndolo pulsado. */}
          {box && !combatTone && (onInfo || onLongPress) && !dim ? <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill} pointerEvents="none"><Path d={`M${box.width - c - 9} 3H${box.width - c - 2}L${box.width - 3} ${c + 7}V${c + 14}Z`} fill={gold ? '#4a3010' : C.goldHi} /></Svg> : null}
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
                : <Path d={oct(1.5, 1.5, box.width - 3, box.height - 3, c - 0.6)} fill={`url(#btnGlow${primary ? 1 : 0})`} stroke="#ffe6a0" strokeOpacity={0.7} strokeWidth={1.2} />}
            </Svg>
          </Animated.View> : null}
          {showIcon ? <View pointerEvents="none" style={{ position: 'absolute', left: 10, top: 0, bottom: 0, justifyContent: 'center', opacity: dim ? 0.6 : 0.92 }}><Icon path={icon!} size={17} color={ink} /></View> : null}
          {corner && combatTone && !tight ? <View pointerEvents="none" style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center', opacity: dim ? 0.45 : 0.7 }}><Icon path={corner} size={11} color={ink} /></View> : null}
          {combatTone ? <Text testID="combat-button-label" style={[s.btnText, s.btnTextCombat, { ...shade, color: ink, fontSize: labelFs, lineHeight: labelFs * 1.3, textAlign: 'center', width: '100%' }]} numberOfLines={2} ellipsizeMode="clip">{shownLines?.join('\n') ?? shown}</Text> : two
            ? <Text style={[s.btnText, { ...shade, color: ink, fontSize: fs2, lineHeight: fs2 * 1.3, letterSpacing: 0, textAlign: 'center' }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={combatTone ? 1 : 0.75}>{halves[1] ? `${halves[0]}\n${halves[1]}` : caption}</Text>
            : <Text style={[s.btnText, small && s.btnTextSmall, { ...shade, color: ink, ...(combatTone ? { fontSize: combatFont, letterSpacing: 0 } : {}) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={combatTone ? 1 : 0.7}>{caption}</Text>}
          {onInfo ? <Pressable accessibilityRole="button" accessibilityLabel={`Información sobre ${label}`} onPress={e => { e.stopPropagation(); onInfo(); }} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: tight ? 28 : 36, minHeight: combatTone ? 36 : 40 }} /> : null}
          {sub ? <Text style={[s.btnSub, light && { color: '#3a2410', textShadowColor: 'transparent' }, gold && { fontFamily: F.rulesBold, fontSize: 12, color: gs.sub, textShadowColor: gs.inkShadow }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{sub}</Text> : null}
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

/** Marco de los paneles y ventanas: el mismo dorado fino de esquinas cortadas que los botones de cuero (el autor 2026-11-29). */
const GOLD = '#c99a45';
function PanelFrame({ width: w, height: h, fill, tex, color }: { width: number; height: number; fill: string; tex?: ImgKey; color?: string }) {
  const id = useRef(`pf${SEAM++}`).current;
  const c = Math.min(12, w / 4, h / 4);
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs><ClipPath id={id}><Path d={oct(0, 0, w, h, c)} /></ClipPath></Defs>
    <G clipPath={`url(#${id})`}>
      <Rect x={0} y={0} width={w} height={h} fill={fill} />
      <SvgImage href={IMG[tex ?? 'fondo_cuero']} x={0} y={0} width={w} height={h} opacity={tex ? 0.2 : 0.55} preserveAspectRatio="xMidYMid slice" />
    </G>
    <Path d={oct(1.25, 1.25, w - 2.5, h - 2.5, c - 0.5)} fill="none" stroke="#1c0f05" strokeWidth={2.5} />
    <Path d={oct(1.75, 1.75, w - 3.5, h - 3.5, c - 0.7)} fill="none" stroke={color ?? GOLD} strokeWidth={1.8} />
    <Path d={oct(1.6, 1.6, w - 3.2, h - 3.2, c - 0.65)} fill="none" stroke="#f6dc98" strokeWidth={0.5} strokeOpacity={color ? 0.25 : 0.6} />
    <Path d={oct(3.4, 3.4, w - 6.8, h - 6.8, c - 1.4)} fill="none" stroke="#120904" strokeWidth={1} strokeOpacity={0.8} />
  </Svg>;
}

export function Panel({ children, style, tono }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tono?: string }) {
  const ctx = useContext(Tono);
  const t = tono ?? ctx;
  const [box, setBox] = useState<{ width: number; height: number }>();
  const flat = StyleSheet.flatten(style) ?? {};
  // Un borde de aviso propio (rojo al borrar una partida) tiñe el marco; el resto va en dorado.
  const warn = flat.borderColor && flat.borderColor !== C.border && flat.borderColor !== C.gold ? String(flat.borderColor) : undefined;
  return <View onLayout={e => setBox(e.nativeEvent.layout)} style={[s.panel, style, s.panelBare]}>
    {box ? <PanelFrame width={box.width} height={box.height} fill={String(flat.backgroundColor ?? s.panel.backgroundColor)} tex={t ? TEXTURA[t] : undefined} color={warn} /> : null}
    {children}
  </View>;
}

export const T = ({ children, style, h }: { children: React.ReactNode; style?: TextStyle | TextStyle[]; h?: 1 | 2 | 3 }) => (
  <Text style={[h === 1 ? s.h1 : h === 2 ? s.h2 : h === 3 ? s.h3 : s.p, style]}>{children}</Text>
);

/** Icono MDI. Con `outline`, lleva borde oscuro y sombra (crecen con el icono) para verse sobre fondos de color. */
export function Icon({ path, size = 20, color = C.gold, outline }: { path: string; size?: number; color?: string; outline?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox={outline ? '-2 -2 28 28' : '0 0 24 24'}>
      {outline ? <Path d={path} fill="#000" fillOpacity={0.55} stroke="#000" strokeOpacity={0.55} strokeWidth={2.4} strokeLinejoin="round" transform="translate(0.7 1.1)" /> : null}
      {outline ? <Path d={path} fill={color} stroke="#1a0f05" strokeWidth={2.2} strokeLinejoin="round" /> : null}
      <Path d={path} fill={color} />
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
  btnTextCombat: { fontFamily: F.rulesBold, letterSpacing: 0.15 },
  btnOff: { opacity: 0.55 },
  btnText: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 17, letterSpacing: 1 },
  btnTextSmall: { fontSize: 13, letterSpacing: 0.5 },
  badge: { position: 'absolute', bottom: -7, alignSelf: 'center', paddingHorizontal: 6, borderWidth: 1, borderRadius: 7, backgroundColor: '#1a1612', zIndex: 2 },
  badgeTxt: { fontFamily: F.rules, fontSize: 9.5, lineHeight: 12, letterSpacing: 0.4 },
  btnSub: { fontFamily: F.text, color: '#e6d6b8', fontSize: 13, marginTop: 1, textShadowColor: '#000000d0', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  panel: { backgroundColor: 'rgba(20,17,13,0.94)', borderColor: C.border, borderWidth: 1, borderRadius: 8, padding: 14, overflow: 'hidden' },
  panelBare: { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, overflow: 'visible' },
  panelSkin: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: 0.55 },
  h1: { fontFamily: F.titleBold, color: C.gold, fontSize: 38, textAlign: 'center', letterSpacing: 2 },
  h2: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 22, marginBottom: 6 },
  h3: { fontFamily: F.title, color: C.gold, fontSize: 16, marginBottom: 4 },
  p: { fontFamily: F.text, color: C.text, fontSize: 18, lineHeight: 24 },
});
