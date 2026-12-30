import { pace } from '../ui/ritmos';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useEscritorio } from '../ui/escritorio';
import { useTeclas } from '../ui/teclado';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG, ImgKey } from '../assets';
import { C, P, UI, TYPE, TYPE_FIT } from '../theme';
import { WEB_BAR } from '../platform';
import { foeList } from '../ui/anuncio';
import { useStore } from '../store';
import { Action, BLESS_MAX, Combat as CombatState, FlankSide, HIGH_MARK, TERRAIN, Terrain, WEATHER, Weather, conscious, HEALS, MASTERY_NAME, Unit, actionsFor, flankSideOf, autoTurn, behaviorOf, current, hasUseful, masteryOf, moveInfo, preview, targetsFor } from '../engine/combat';
import { Card, CardInfo, CardModal, FIELD_RATIO, resetFx, slotsOf } from '../ui/Card';
import { Pieza } from '../ui/pieza';
import { statesOf } from '../ui/estados';
import { ADVS, TOWNS, advOf, levelWait } from '../engine/aventuras';
import { LogModal } from '../ui/LogModal';
import { Bg, Btn, sentence, heading } from '../ui/kit';
import { FaceImage } from '../ui/FaceImage';
import { fxFull, fxOn } from '../ui/movimiento';
import { sheetFor } from '../ui/Destello';
import { getDevOpt, getFlag, markAction, seenAction, setFlag } from '../storage';
import { D20, FadeIn, Message, MiniDie, revealMs, rollMs } from '../ui/Overlays';
import { FichaObjeto } from '../ui/FichaObjeto';
import { DadosMarcados } from '../ui/DadosMarcados';
import { CLASSES, DmgType, ITEMS } from '../data/srd';
import { setEndOpen } from '../sonido';
import { Settings } from '../ui/Settings';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BTN_IMG, Icon, NineSlice, Panel, Piel } from '../ui/kit';
import { mdiAutoFix, mdiShieldOutline, mdiShoePrint, mdiBookOpenPageVariantOutline, mdiFlaskRoundBottomOutline, mdiBowArrow, mdiBullseyeArrow, mdiCardsOutline, mdiCogOutline, mdiFire, mdiGestureTap, mdiInformationOutline, mdiShieldSword, mdiSword, mdiCircle, mdiRhombus, mdiSwapVertical, mdiLightningBolt, mdiRun, mdiScriptTextOutline, mdiSwordCross, mdiCreation, mdiChevronDown, mdiChevronUp, mdiChevronRight, mdiDotsVertical, mdiArrowLeftBold, mdiArrowRightBold, mdiStairsUp, mdiTrophyOutline, mdiHeartPlus, mdiBottleTonicPlus, mdiScriptOutline, mdiMagicStaff, mdiBomb, mdiSpiderWeb, mdiShimmer, mdiFullscreen, mdiKeyboardOutline, mdiArrowLeft, mdiStarFourPoints, mdiSkullOutline, mdiAccountArrowLeft, mdiDiceD20Outline, mdiArrowCollapseHorizontal, mdiWaves, mdiSmog, mdiTerrain, mdiWeatherPouring, mdiWeatherSnowyHeavy, mdiWeatherWindy, mdiWeatherFog } from '@mdi/js';
import { Clima } from '../ui/clima';
import { CombatGroup, groupOf, menuActionsFor, quickAttack } from '../ui/combatMenu';
import { Char, slotsLeft } from '../engine/rules';
import { canInspire } from '../engine/escenas';
import { XP_LEVELS } from '../data/srd';
import { ACTION_HELP as DESC, MASTERY_HELP } from '../data/actionHelp';
import { AYUDA_COMBATE, GESTOS_COMBATE, ZONAS_COMBATE } from '../data/ayuda';
import { BASIC, TUTO_IDS, TutoTarget, tutoKey, tutoStep } from '../ui/tutorial';

const COST: Record<Action['cost'], string> = { action: 'Acción', bonus: 'Acción adicional', move: 'Movimiento', free: 'Sin acción' };
/** El mismo símbolo en el indicador del turno y en cada botón: qué gasta. */
const COST_ICON: Record<Action['cost'], string> = { action: mdiCircle, bonus: mdiRhombus, move: mdiSwapVertical, free: mdiLightningBolt };
/** Lo que se gasta en cada turno, con el nombre que acompaña a su símbolo en la cabecera del registro. */
export const BUDGET = [['action', 'Acción'], ['bonus', 'Acción adicional'], ['move', 'Movimiento']] as const;
/** Nombre corto de cada recurso en la franja del turno. */
const CHIP: Record<string, string> = { action: 'Acción', bonus: 'Adicional', move: 'Mover' };
/** Gema de cada recurso del turno en la barra de abajo (maqueta v4). */
const GEM = { action: 'esfera_dorada', bonus: 'esfera_naranja', move: 'esfera_azul' } as const;
const CATEGORY_HELP: Record<string, string> = {
  attack: 'Armas y ataques. Cada opción indica su coste y su tirada. Tocar directamente un enemigo le ataca con un arma que le alcance; mantén pulsada su carta para ver su ficha sin atacar.',
  skills: 'Rasgos y conjuros disponibles. Con un único objetivo se usan al tocarlos; con varios, eliges la carta. Mantén pulsado un botón para leer qué hace sin usarlo.',
  items: 'Objetos consumibles del personaje. Con un único objetivo se usan al tocarlos; con varios, eliges la carta. Mantén pulsado un botón para leer qué hace sin gastarlo.',
};
/** Pestaña apagada: por qué no hay nada en ella ahora. */
const EMPTY_GROUP: Record<string, string> = {
  attack: 'Ahora no tienes ningún ataque disponible.',
  skills: 'Este personaje no tiene rasgos ni conjuros que usar ahora.',
  items: 'No lleváis objetos que se puedan usar en combate.',
};
type TipPart = { h?: string; t: string };
type Toast = { id: number; t: string; kind: 'goal' | 'down' | 'crit' | 'big' };
const TOAST_LOOK: Record<Toast['kind'], { icon: string; color: string }> = {
  goal: { icon: mdiBullseyeArrow, color: '#7fcf8f' },
  down: { icon: mdiSkullOutline, color: '#e8957a' },
  crit: { icon: mdiStarFourPoints, color: '#f1c97a' },
  big: { icon: mdiShimmer, color: '#e0b56e' },
};
type Tip = { title: string; text: string; parts?: TipPart[]; odds?: { title: string; rows: { name: string; pct: number; why: string }[] }; a?: Action };
/** Parte un texto de reglas en frases, una por línea, para leerlo mejor en el móvil. */
const bullets = (t: string) => t.split(/\.\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/).map((x, i, a) => (i < a.length - 1 ? `${x}.` : x)).filter(Boolean);
const CATEGORIES = [['attack', 'Atacar'], ['skills', 'Habilidades'], ['items', 'Objetos']] as const;
/** Color de cada familia de acciones: la pestaña y sus botones lo comparten. */
const GROUP_TINT: Record<string, string> = { attack: P.rojo, skills: P.azul, items: P.verde };
/** Icono de cada botón según lo que hace: arma cuerpo a cuerpo o a distancia, truco, curación, poción, pergamino… */
const typeIcon = (a: Action): string => {
  const [k, arg] = a.id.split(':');
  if (k === 'atk' || k === 'haste') return ITEMS[arg]?.weapon?.ranged ? mdiBowArrow : mdiSword;
  if (HEALS.includes(k) || a.heal) return mdiHeartPlus;
  const item: Record<string, string> = { potion: mdiBottleTonicPlus, scroll: mdiScriptOutline, wand: mdiMagicStaff, throw: mdiBomb, web: mdiSpiderWeb, dust: mdiShimmer };
  if (item[k]) return item[k];
  return groupOf(a) === 'attack' ? mdiFire : mdiCreation;
};

/** Ilustración de cada habilidad en su carta de la mano, por la primera parte del id de la acción. */
const ART: Record<string, ImgKey> = {
  sacred_flame: 'hab_llama_sagrada', cure: 'hab_curar_heridas', healing_word: 'hab_palabra_curacion', guiding_bolt: 'hab_saeta_guia',
  bless: 'hab_bendecir', turn_undead: 'hab_expulsar_muertos', spark: 'hab_chispa_divina', spiritual: 'hab_arma_espiritual', mass_heal: 'hab_curacion_masa',
  fire_bolt: 'hab_descarga_fuego', infernal_bolt: 'hab_descarga_fuego', ray_frost: 'hab_rayo_escarcha', magic_missile: 'hab_proyectil_magico',
  burning_hands: 'hab_manos_ardientes', sleep: 'hab_dormir', scorching: 'hab_rayo_abrasador', fireball: 'hab_bola_fuego',
  eldritch: 'hab_descarga_sobrenatural', hex: 'hab_maleficio', hex_move: 'hab_maleficio', hide: 'hab_esconderse', steady: 'hab_punteria_firme', trip: 'hab_golpe_astuto',
  second_wind: 'hab_tomar_aliento', surge: 'hab_oleada_accion', rage: 'hab_furia', reckless: 'hab_ataque_temerario',
  lay: 'hab_imposicion_manos', smite: 'hab_castigo_divino', mark: 'hab_marca_cazador', mark_move: 'hab_marca_cazador',
  breath: 'hab_aliento', adrenaline: 'hab_adrenalina', help: 'hab_ayudar', grapple: 'hab_agarrar', disengage: 'hab_destrabarse',
  protect: 'hab_proteger', rescue: 'hab_poner_salvo', watch: 'hab_vigilar', die: 'hab_dado_marcado',
  harpoon: 'hab_arpon', preserve: 'hab_curacion_masa', sacred: 'hab_castigo_divino',
};
const artOf = (a: Action) => { const k = ART[a.id.split(':')[0]]; return k ? IMG[k] : undefined; };

/** Alto de la franja de arriba con el engranaje de Ajustes. */
const GEAR_H = 36;
/** Alto de una fila vacía del grupo: una línea fina que se ilumina al pulsar Mover. */
// La carta del turno se amplía un 18 % y se dibuja por encima de las demás (2026-12-11).
const ACTIVE_GROW = 1.18;
const EMPTY_ROW = 20;
/** Alto del rótulo horizontal de cada zona (sin textos en vertical desde el rediseño del 2026-11-30). */
const LABEL_H = 13;
/** Carta de la mano (maqueta v4): fondo del color de su familia, marco dorado, icono grande y gema hexagonal con su coste. */
/**
 * Botones de familia (Atacar, Habilidades, Objetos, Esquivar) al estilo de la referencia de ChatGPT (2026-12-09):
 * misma altura, ancho según su nombre, icono y letra con serifa. Si no caben con el icono al lado, el icono va encima.
 */
const CAT_H = 40;
/** Filo de los botones pintados: se pinta más fino que en la imagen (el autor 2026-12-28: bordes más finos, más elegante). */
const RIM = 40, THIN = 0.6;
const HAND_RATIO = 1.30;
const catText = (t: string, fs: number) => t.length * fs * 0.46 + 4;
function catLayout(labels: string[], rowW: number) {
  const free = rowW - (labels.length - 1) * 4;
  for (const fs of TYPE_FIT.categorySizes) {
    const need = labels.map(t => catText(t, fs) + 21 + 12);
    if (need.reduce((a, b) => a + b, 0) <= free) return { side: true, fs, need };
  }
  const fs = TYPE_FIT.categoryStacked;
  return { side: false, fs, need: labels.map(t => catText(t, fs) + 14) };
}
function CatBtn({ tint, icon, label, fs, side, grow, primary, off, disabled, lit, onPress, onLongPress, onInfo }: {
  tint: string; icon: string; label: string; fs: number; side: boolean; grow: number; primary?: boolean; off?: boolean; disabled?: boolean; lit?: object;
  onPress: () => void; onLongPress: () => void; onInfo: () => void;
}) {
  const img = BTN_IMG[tint];
  const stone = !!img.cy;
  const cap = img.cx * CAT_H / img.sh;
  const up = label.toLocaleUpperCase('es-ES');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={up} accessibilityState={{ disabled, selected: primary }} disabled={disabled} onPress={onPress} onLongPress={onLongPress} delayLongPress={350}
      hitSlop={{ top: 2, bottom: 2, left: 0, right: 0 }} style={[st.cat, { flexGrow: grow, flexBasis: 0, maxWidth: grow + 50 }, lit]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, (off || disabled) && { opacity: 0.5 }]}>
        <NineSlice src={IMG[img.k]} sw={img.sw} sh={img.sh} cx={img.cx} cy={img.cy ?? RIM} dx={stone ? 7 : cap} dy={stone ? 7 : RIM * CAT_H / img.sh * THIN} />
        {primary ? <View style={[StyleSheet.absoluteFill, { borderRadius: stone ? 8 : CAT_H / 2, borderWidth: 1, borderColor: C.goldHi }]} /> : null}
      </View>
      <View pointerEvents="none" style={[side ? st.catRow : st.catCol, (off || disabled) && { opacity: 0.6 }]}>
        <View><Icon path={icon} size={side ? 17 : 14} color="#f6e7c8" rich /></View>
        <View><Text testID="combat-button-label" numberOfLines={1} style={[st.catTxt, { fontSize: fs, lineHeight: fs * (side ? TYPE_FIT.categoryLineSide : TYPE_FIT.categoryLineStacked) }]}>{label}</Text></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Información sobre ${up}`} onPress={e => { e.stopPropagation(); onInfo(); }} style={st.catInfo} />
    </Pressable>
  );
}

function AccionCarta({ w, tint, icon, art, cost, label, sel, off, disabled, badge, onPress, onLongPress }: {
  w: number; tint?: string; icon: string; art?: number; cost: Action['cost']; label: string; sel?: boolean; off?: boolean; disabled?: boolean;
  badge?: { text: string; color: string }; onPress: () => void; onLongPress?: () => void;
}) {
  const h = Math.round(w * HAND_RATIO), id = `ac${label.replace(/[^a-z]/gi, '')}`, c = tint ?? '#7a6a50';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label.toLocaleUpperCase('es-ES')} accessibilityState={{ disabled: !!disabled, selected: !!sel }} disabled={disabled} onPress={onPress} onLongPress={onLongPress} delayLongPress={350}
      style={({ pressed }) => [{ width: w, height: h, opacity: off ? 0.45 : 1, transform: [{ translateY: sel ? -6 : pressed ? -2 : 0 }] }, sel && st.handSel]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs><RadialGradient id={id} cx="50%" cy="38%" rx="85%" ry="70%"><Stop offset="0" stopColor={c} stopOpacity={0.6} /><Stop offset="0.55" stopColor={c} stopOpacity={0.2} /><Stop offset="1" stopColor="#0d0a08" stopOpacity={1} /></RadialGradient></Defs>
        <Rect x={w * 0.06} y={h * 0.04} width={w * 0.88} height={h * 0.92} rx={4} fill={`url(#${id})`} />
      </Svg>
      {art ? (
        // Carta ilustrada: la escena llena el hueco del marco y se oscurece abajo para leer el nombre.
        <View style={{ position: 'absolute', left: w * 0.06, top: h * 0.04, width: w * 0.88, height: h * 0.92, borderRadius: 4, overflow: 'hidden' }}>
          <Image source={art} style={{ position: 'absolute', left: 0, top: 0, width: w * 0.88, height: h * 0.92 }} resizeMode="cover" />
          <Svg width={w * 0.88} height={h * 0.92} style={StyleSheet.absoluteFill}>
            <Defs><LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.5" stopColor="#000" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.85} /></LinearGradient></Defs>
            <Rect x={0} y={0} width={w * 0.88} height={h * 0.92} fill={`url(#${id}s)`} />
          </Svg>
        </View>
      ) : null}
      {/* Ancho y alto explícitos: en Android, Image impone el tamaño del recurso y absoluteFill no lo estira. */}
      <Image source={IMG.marco_carta_v3} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} resizeMode="stretch" />
      {art ? null : <View style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, alignItems: 'center' }}><Icon path={icon} size={w * 0.5} color="#f0dfbd" rich /></View>}
      <Text numberOfLines={2} style={[st.handName, { fontSize: Math.max(TYPE_FIT.actionCardMin, w * 0.15), lineHeight: Math.max(TYPE_FIT.actionCardMin, w * 0.15) * TYPE_FIT.actionCardLine }]}>{sentence(label)}</Text>
      {badge ? <Text style={[st.handBadge, { color: badge.color }]}>{badge.text}</Text> : null}
      <Svg width={22} height={24} style={{ position: 'absolute', left: -5, top: -5 }}>
        <Defs><RadialGradient id={`${id}g`} cx="40%" cy="30%" rx="70%" ry="70%"><Stop offset="0" stopColor="#6fb0ff" /><Stop offset="0.6" stopColor="#1d4f9c" /><Stop offset="1" stopColor="#0d2a58" /></RadialGradient></Defs>
        <Path d="M11 1 L21 6.5 V17.5 L11 23 L1 17.5 V6.5 Z" fill={`url(#${id}g)`} stroke="#c9a25a" strokeWidth={1.4} />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', left: -5, top: -5, width: 22, height: 24, alignItems: 'center', justifyContent: 'center' }}><Icon path={COST_ICON[cost]} size={10} color="#fff" /></View>
    </Pressable>
  );
}
/** Losa vacía del campo: un trapecio en perspectiva con el filo de luz roja (enemigos) o azul (grupo), casi transparente. */
function Losa({ enemy, w }: { enemy: boolean; w: number }) {
  const h = w * 1.3, t = w * 0.16, c = enemy ? '#ff5a46' : '#4aa2ff';
  const pts = `${t},2 ${w - t},2 ${w - 2},${h - 2} 2,${h - 2}`;
  return (
    <Svg pointerEvents="none" width={w} height={h} style={{ marginHorizontal: 5, alignSelf: 'center' }}>
      <Defs><LinearGradient id={enemy ? 'losaE' : 'losaP'} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c} stopOpacity={0.03} /><Stop offset="1" stopColor={c} stopOpacity={0.14} /></LinearGradient></Defs>
      <Path d={`M${pts.split(' ').join(' L')} Z`} fill={`url(#${enemy ? 'losaE' : 'losaP'})`} />
      <Path d={`M${pts.split(' ').join(' L')} Z`} fill="none" stroke={c} strokeOpacity={0.3} strokeWidth={3.5} />
      <Path d={`M${pts.split(' ').join(' L')} Z`} fill="none" stroke={c} strokeOpacity={0.75} strokeWidth={1} />
    </Svg>
  );
}
/** Alto de la línea de combate entre los dos bandos. */
const DIVIDER = 26;
/** Alto de los separadores finos de zona y ancho del vertical del flanco. */
const ZONE_DIV = 14;
const FLANK_DIV = 26;

function GoldRule({ end, vertical, thin }: { end: 'left' | 'right'; vertical?: boolean; thin?: boolean }) {
  const left = end === 'left';
  const id = `combatGold-${end}-${vertical ? 'v' : 'h'}`;
  const g = vertical ? { x1: '0%', y1: left ? '0%' : '100%', x2: '0%', y2: left ? '100%' : '0%' } : { x1: left ? '0%' : '100%', y1: '0%', x2: left ? '100%' : '0%', y2: '0%' };
  return (
    <View style={vertical ? { flex: 1, width: 7, alignSelf: 'center' } : st.dividerRule}>
      <Svg width={vertical ? 7 : '100%'} height={vertical ? '100%' : 7} style={vertical ? StyleSheet.absoluteFill : undefined}>
        <Defs>
          <LinearGradient id={id} {...g}>
            <Stop offset="0" stopColor="#78532e" stopOpacity={0} />
            <Stop offset="0.35" stopColor="#9b713e" stopOpacity={0.76} />
            <Stop offset="1" stopColor="#dabe81" />
          </LinearGradient>
        </Defs>
        {vertical ? <Rect x={3} height="100%" width={1} fill={`url(#${id})`} /> : <Rect y={thin ? 3 : 2} width="100%" height={thin ? 1 : 1.5} fill={`url(#${id})`} />}
        {thin || vertical ? null : <Rect y={5} width="100%" height={1} fill={`url(#${id})`} opacity={0.5} />}
      </Svg>
    </View>
  );
}

/** Emblema del separador: rombo dorado con el icono de la zona; `small` para los separadores finos de cada zona. */
function Crest({ icon, enemy, small }: { icon: string; enemy?: boolean; small?: boolean }) {
  const [w, h] = small ? [26, 16] : [42, 26];
  return (
    <View style={{ width: w, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={w} height={h} viewBox="0 0 42 26" style={StyleSheet.absoluteFill}>
        <Path d="M1 13 L5 10 L9 13 L5 16 Z M33 13 L37 10 L41 13 L37 16 Z" fill="#382518" stroke="#b48b51" />
        <Path d="M21 1 L33 13 L21 25 L9 13 Z" fill="#17100b" stroke="#dfbd79" strokeWidth={1.2} />
        <Path d="M21 4 L30 13 L21 22 L12 13 Z" fill={enemy ? '#4a2017' : '#422d1a'} stroke="#896438" />
        <Path d={icon} transform="translate(14.5 6.5) scale(0.54)" fill={enemy ? '#f0bba4' : '#f0d7a2'} />
      </Svg>
    </View>
  );
}

/** Terreno y clima del combate (el autor 2026-12-29): placa junto a la línea de combate, ficha al empezar y consulta. */
type FieldItem = { k: string; icon: string; label: string; short: string; desc: string };
const TERRAIN_ICON: Record<Terrain, string> = { narrow: mdiArrowCollapseHorizontal, slippery: mdiWaves, smoke: mdiSmog };
const WEATHER_ICON: Record<Weather, string> = { rain: mdiWeatherPouring, snow: mdiWeatherSnowyHeavy, wind: mdiWeatherWindy, fog: mdiWeatherFog };
function fieldItems(cb: CombatState): FieldItem[] {
  const t = cb.terrain, w = cb.weather;
  return [
    t ? { k: 'terrain', icon: TERRAIN_ICON[t], label: `Terreno · ${TERRAIN[t].name}`, short: TERRAIN[t].name, desc: TERRAIN[t].desc }
      : { k: 'terrain', icon: mdiTerrain, label: 'Terreno normal', short: 'Terreno normal', desc: 'Nada especial: os movéis y atacáis como siempre.' },
    ...(w ? [{ k: 'weather', icon: WEATHER_ICON[w], label: `Clima · ${WEATHER[w].name}`, short: WEATHER[w].short, desc: WEATHER[w].desc }] : []),
  ];
}
function FieldList({ items }: { items: FieldItem[] }) {
  return <>{items.map((it, i) => (
    <View key={it.k} style={[st.fieldRow, i > 0 && st.fieldRowSep]}>
      <Icon path={it.icon} size={30} color={C.goldHi} />
      <View style={{ flex: 1 }}>
        <Text style={st.fieldHead}>{it.label}</Text>
        <Text style={st.fieldTxt}>{it.desc}</Text>
      </View>
    </View>
  ))}</>;
}

// Línea de combate entre los dos bandos: también marca vuestra vanguardia.
function BattleDivider() {
  return (
    <View style={st.divider} pointerEvents="none" testID="combat-divider">
      <GoldRule end="left" />
      <Crest icon={mdiSwordCross} />
      <GoldRule end="right" />
      <Text style={[st.dividerLabel, st.dividerEnemies]}>Enemigos</Text>
      <Text style={[st.dividerLabel, st.dividerParty]}>Vanguardia</Text>
    </View>
  );
}
// Separador fino de cada zona (2026-12-12), con el estilo de la línea de combate: retaguardia siempre; cornisa y espalda si hay alguien.
function ZoneDivider({ icon, text, enemy }: { icon: string; text: string; enemy?: boolean }) {
  return (
    <View style={st.zoneDivider} pointerEvents="none" testID={`combat-divider-${text.toLowerCase()}`}>
      <GoldRule end="left" thin />
      <Crest icon={icon} enemy={enemy} small />
      <GoldRule end="right" thin />
      <Text style={[st.zoneDividerLabel, enemy ? st.dividerEnemies : st.dividerParty]}>{text}</Text>
    </View>
  );
}
// El flanco ocupado se separa de los enemigos con el mismo separador fino, en vertical, y su rótulo arriba
// con la letra de Vanguardia y Retaguardia (el autor 2026-12-16).
function FlankDivider({ sd }: { sd: FlankSide }) {
  return (
    <View pointerEvents="none" testID={`combat-divider-flanco-${sd}`} style={{ width: FLANK_DIV, alignItems: 'center', paddingTop: LABEL_H + 2, paddingBottom: 4 }}>
      <View style={st.flankLabelBox}><Text style={[st.zoneDividerLabel, st.dividerParty, st.flankLabel]}>Flanco</Text></View>
      <GoldRule end="left" vertical />
      <Crest icon={sd === 'left' ? mdiArrowLeftBold : mdiArrowRightBold} small />
      <GoldRule end="right" vertical />
    </View>
  );
}

function BattleTint({ enemy }: { enemy?: boolean }) {
  const id = enemy ? 'battleTintEnemy' : 'battleTintParty';
  return (
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy={enemy ? '70%' : '30%'} rx="55%" ry="74%">
          <Stop offset="0" stopColor={enemy ? '#8b3c2b' : '#a98349'} stopOpacity={enemy ? 0.23 : 0.14} />
          <Stop offset="1" stopColor={enemy ? '#8b3c2b' : '#a98349'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
/** Las filas normales no tienen rótulo encima: sólo padding (6 + 2), borde (2) y margen (2).
 * Los separadores se descuentan aparte; no reservar dos veces la altura de sus nombres. */
const BAND_PAD = 12;
/** Zonas del campo a las que lleva cada opción de movimiento. */
type Zone = 'party-front' | 'party-back' | 'flank-left' | 'flank-right' | 'ledge';
const MOVE_IDS = ['row', 'flank', 'ledge'];
const moveZone = (a: Action, u: Unit): Zone => {
  const [k, arg] = a.id.split(':');
  if (k === 'row') return u.row === 'front' ? 'party-back' : 'party-front';
  // «flank:left» o «flank:right» llevan a ese flanco; «flank» a secas es volver a la vanguardia.
  if (k === 'flank') return arg === 'left' || arg === 'right' ? `flank-${arg}` : 'party-front';
  return u.ledge ? (u.row === 'front' ? 'party-front' : 'party-back') : 'ledge';
};
const ZONE_NAME: Record<Zone, string> = { 'party-front': 'Vanguardia', 'party-back': 'Retaguardia', 'flank-left': 'Flanco izquierdo', 'flank-right': 'Flanco derecho', ledge: 'Cornisa' };
const SIDES: FlankSide[] = ['left', 'right'];

export function Combat() {
  const { game, combat, act, endTurn, enemyStep, closeCombat, devWin, reroll, edit, pickReward } = useStore();
  const g = game!;
  const cb = combat!;
  const ins = useSafeAreaInsets();
  // En la web, el menú ☰ se oculta en combate (sus opciones van en el ⋮): no hace falta reservarle sitio arriba.
  const top = Math.max(0, ins.top - WEB_BAR);
  const { width, height } = useWindowDimensions();
  // Escritorio (web apaisada ancha): tablero ancho arriba y botones abajo en la columna central.
  const esc = useEscritorio();
  const landscape = width >= 700 && width > height && !esc.on;
  // En escritorio los botones van en tres columnas para que quepan más sin desplazar.
  // En escritorio, los botones de abajo miden lo mismo que las cajas del campo (tablero menos su margen de 6 px por lado).
  const deskBoard = Math.min(width, Math.max(esc.col, height * 1.25));
  const controlsWidth = esc.on ? deskBoard - 12 : landscape ? Math.min(420, width * 0.48) : width;
  const boardWidth = esc.on ? deskBoard : landscape ? width - controlsWidth : width;
  const lastCommit = useRef(0);
  // Acción seleccionada: el primer toque la explica (y marca objetivos); el segundo, o tocar un objetivo, la ejecuta.
  const [sel, setSel] = useState<Action>();
  const [actionGroup, setActionGroup] = useState<CombatGroup>('attack');
  // Última categoría abierta por cada personaje.
  const lastGroup = useRef<Record<string, CombatGroup>>({});
  const [askFlee, setAskFlee] = useState(false);
  const [askEnd, setAskEnd] = useState(false);
  const [sheet, setSheet] = useState<Unit>();
  const [help, setHelp] = useState(false);
  const [showLog, setShowLog] = useState(false);
  // Registro en dos líneas; se despliega con la flecha para leer más sin abrir el registro completo (el autor 2026-11-20).
  const [logOpen, setLogOpen] = useState(false);
  // Mover (rediseño 2026-11-30): un solo botón; el campo resalta las zonas a las que se puede ir y se toca una.
  const [moveMode, setMoveMode] = useState(false);
  // Menú del combate en la cabecera: huir, registro, ayuda y ajustes.
  const [menuOpen, setMenuOpen] = useState(false);
  // Cuadro de explicación superpuesto a los botones (pulsación prolongada, como en las primeras versiones).
  const [tip, setTip] = useState<Tip>();
  const [catW, setCatW] = useState(0);
  const [targetFeedback, setTargetFeedback] = useState<string>();
  // Conjuros de varios aliados (Bendecir, el autor 2026-12-16): las cartas que se van eligiendo antes de lanzarlo.
  const [picks, setPicks] = useState<string[]>();
  // Ajustes encima del combate: mientras están abiertos, el combate se para (el autor 2026-11-05).
  const [opts, setOpts] = useState(false);
  // Enemigos derrotados cuya carta ya se ha roto y desaparecido.
  const [gone, setGone] = useState<string[]>([]);
  // Carta que parpadea al tocar su cara en la barra de turnos (para distinguir enemigos iguales).
  const [flash, setFlash] = useState<{ key: string; n: number }>();
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(f => (f?.n === flash.n ? undefined : f)), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  const me = current(cb);
  // La barra de iniciativa se desliza sola hasta quien juega.
  const turnsRef = useRef<ScrollView>(null);
  useEffect(() => { turnsRef.current?.scrollTo({ x: Math.max(0, cb.turn * 31 - 70), animated: fxOn() }); }, [cb.turn]);
  const auto = !cb.result && autoTurn(cb);
  // Presentación del encuentro con la iniciativa; nadie actúa hasta cerrarla.
  const [ready, setReady] = useState(false);
  // Tutorial del campo de batalla: lo visto se guarda en la partida (una vez por partida, el autor 2026-11-19).
  const tutoSeen = (k: string) => !!g.guide?.includes(k);
  const tutoMark = (ids: string[]) => edit(gg => { gg.guide = [...new Set([...(gg.guide ?? []), ...ids.map(tutoKey)])]; });
  const tuto = ready && !auto && !cb.result ? tutoStep(g, cb, me, tutoSeen) : undefined;
  const lit = (t: TutoTarget) => (tuto?.target === t ? st.tutoLit : undefined);
  const tutoNext = () => tutoMark(tuto ? [tuto.id] : []);
  // Omitir el tutorial (con confirmación): no vuelve a salir ningún paso ni aviso en esta partida.
  const [askSkip, setAskSkip] = useState(false);
  // Atacar se da por aprendido en cuanto se usa la acción.
  useEffect(() => { if (cb.acted && !tutoSeen(tutoKey('atacar'))) tutoMark(['atacar']); }, [cb.acted]); // eslint-disable-line react-hooks/exhaustive-deps
  // La ventana del final espera a que se vea la última tirada.
  const [endShown, setEndShown] = useState(false);
  const logRef = useRef<ScrollView>(null);
  const [area, setArea] = useState(0);
  // Animación de cada ataque: la carta embiste a su objetivo o un proyectil vuela hasta él.
  const rootRef = useRef<View>(null);
  const cardRefs = useRef<Record<string, View | null>>({});
  const lunge = useRef(new Animated.ValueXY()).current;
  const fly = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  // Peso de la embestida: la carta se encoge al tomar impulso y se ensancha al golpear.
  const punch = useRef(new Animated.Value(1)).current;
  // Ataques fallados: el objetivo no recibe efecto. Se compara con el último efecto visto de cada carta.
  const fxSeen = useRef<Record<string, number | undefined>>(Object.fromEntries(Object.entries(cb.fx ?? {}).map(([k, v]) => [k, v.id])));
  const [misses, setMisses] = useState<Record<string, number>>({});
  const rot = tilt.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] });
  const [lungeKey, setLungeKey] = useState<string>();
  const [shot, setShot] = useState<{ x: number; y: number; dx: number; dy: number; kind: 'arrow' | 'magic'; color: string }>();
  // Cada ataque se anima una sola vez: al volver a montar la pantalla no se repite el último (el autor 2026-11-10).
  const playedSwing = useRef(cb.swing?.id);
  // Orden de cada ataque: primero se ve el resultado del dado, luego la embestida y al final baja la vida.
  // Se calcula al pintar (no en un efecto) para que las cartas reciban ya la espera de esta tirada.
  const reveal = useRef<{ id?: number; at: number }>({ at: 0 });
  if (cb.roll && reveal.current.id !== cb.roll.id) reveal.current = { id: cb.roll.id, at: Date.now() + revealMs(cb.roll) };
  const revealLeft = () => Math.max(0, reveal.current.at - Date.now());
  const fxWait = IMPACT + revealLeft();
  // Orden de un golpe que desplaza (Empujar): primero el impacto, la sacudida y el daño; después cambia de zona.
  // Quien cambia de sitio por el golpe que acaba de recibir se sigue pintando donde estaba hasta que se ve el golpe.
  const placeOf = (u: Unit): Place => ({ row: u.row, flank: u.flank, ledge: u.ledge, rear: u.rear });
  const samePlace = (a: Place, b: Place) => a.row === b.row && !!a.flank === !!b.flank && !!a.ledge === !!b.ledge && !!a.rear === !!b.rear;
  const hitSeen = useRef<Record<string, number | undefined>>(Object.fromEntries(cb.units.map(u => [u.key, cb.fx?.[u.key]?.id])));
  const placed = useRef<Record<string, Place>>({});
  const held = useRef<Record<string, { at: Place; until: number }>>({});
  const [, setReleased] = useState(0);
  const now = Date.now();
  const units = cb.units.map(u => {
    const k = u.key, hitId = cb.fx?.[k]?.id, last = placed.current[k];
    if (hitId !== hitSeen.current[k]) {
      hitSeen.current[k] = hitId;
      if (hitId !== undefined && last && !samePlace(last, placeOf(u))) held.current[k] = { at: last, until: now + fxWait + pace(HIT_SETTLE) };
    }
    const h = held.current[k];
    if (h && now >= h.until) delete held.current[k];
    if (held.current[k]) return { ...u, ...held.current[k].at };
    placed.current[k] = placeOf(u);
    return u;
  });
  const heldUntil = Math.min(...Object.values(held.current).map(h => h.until));
  useEffect(() => {
    if (!isFinite(heldUntil)) return;
    const t = setTimeout(() => setReleased(n => n + 1), Math.max(0, heldUntil - Date.now()) + 20);
    return () => clearTimeout(t);
  }, [heldUntil]);
  // Las líneas nuevas del registro salen cuando se ve el dado, no antes («¡Impacto!» con el d20 aún girando).
  const [logN, setLogN] = useState(cb.log.length);
  useEffect(() => {
    if (cb.log.length <= logN) { setLogN(cb.log.length); return; }
    const t = setTimeout(() => setLogN(cb.log.length), revealLeft());
    return () => clearTimeout(t);
  }, [cb.log.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Avisos breves (segunda fase, 2026-11-30): lo importante que acaba de pasar flota un momento sobre el campo,
  // cuando ya se ha visto el dado. El registro lo sigue guardando todo.
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const toastSeen = useRef(cb.log.length);
  const pushToast = (items: Omit<Toast, 'id'>[]) => setToasts(q => [...q, ...items.map(x => ({ ...x, id: ++toastId.current }))].slice(-3));
  useEffect(() => {
    const fresh = cb.log.slice(toastSeen.current, logN).filter(l => l.c === 'big');
    toastSeen.current = Math.max(toastSeen.current, logN);
    if (fresh.length) pushToast(fresh.map(l => ({ t: l.t, kind: /bjetivo/.test(l.t) ? 'goal' : /derrotad|destrozad|muerto|inconsciente|ha caído/.test(l.t) ? 'down' : 'big' })));
  }, [logN]); // eslint-disable-line react-hooks/exhaustive-deps
  const critSeen = useRef(new Set(Object.values(cb.pops ?? {}).filter(p => p.kind === 'crit').map(p => p.id)));
  useEffect(() => {
    const crit = Object.entries(cb.pops ?? {}).find(([, p]) => p.kind === 'crit' && !critSeen.current.has(p.id));
    if (!crit) return;
    critSeen.current.add(crit[1].id);
    const name = cb.units.find(u => u.key === crit[0])?.name;
    const t = setTimeout(() => pushToast([{ t: `¡Golpe crítico${name ? ` a ${name}` : ''}!`, kind: 'crit' }]), revealLeft());
    return () => clearTimeout(t);
  }, [cb.pops]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sw = cb.swing;
    if (!sw || playedSwing.current === sw.id) return;
    playedSwing.current = sw.id;
    const t = setTimeout(() => playSwing(sw), revealLeft());
    return () => clearTimeout(t);
  }, [cb.swing?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  function playSwing(sw: NonNullable<typeof cb.swing>) {
    const a = cardRefs.current[sw.from], b = cardRefs.current[sw.to], root = rootRef.current;
    if (!a || !b || !root) return;
    if (cb.fx?.[sw.to]?.id === fxSeen.current[sw.to] && cb.log.slice(-3).some(l => l.c === 'miss')) setMisses(m => ({ ...m, [sw.to]: sw.id }));
    root.measureInWindow((rx, ry) => a.measureInWindow((ax, ay, aw, ah) => b.measureInWindow((bx, by, bw, bh) => {
      const dx = bx + bw / 2 - (ax + aw / 2), dy = by + bh / 2 - (ay + ah / 2);
      if (sw.kind === 'melee') {
        // Se echa atrás, se lanza girada hacia el lado del objetivo y golpea con la esquina; luego vuelve.
        // Girada hacia el objetivo para que entre por la esquina más cercana (arriba o abajo según el bando).
        const side = (dx === 0 ? 1 : Math.sign(dx)) * (dy > 0 ? -1 : 1);
        setLungeKey(sw.from);
        lunge.setValue({ x: 0, y: 0 });
        tilt.setValue(0);
        Animated.parallel([
          Animated.sequence([
            Animated.timing(lunge, { toValue: { x: -dx * 0.08, y: -dy * 0.08 }, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(lunge, { toValue: { x: dx * 0.8, y: dy * 0.8 }, duration: IMPACT - 120, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
            Animated.timing(lunge, { toValue: { x: 0, y: 0 }, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(tilt, { toValue: -0.4 * side, duration: 120, useNativeDriver: true }),
            Animated.timing(tilt, { toValue: side, duration: IMPACT - 120, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(tilt, { toValue: 0, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(punch, { toValue: fxFull() ? 0.95 : 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(punch, { toValue: fxFull() ? 1.07 : 1, duration: IMPACT - 120, easing: Easing.in(Easing.quad), useNativeDriver: true }),
            Animated.timing(punch, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
          ]),
        ]).start(() => setLungeKey(undefined));
      } else {
        setShot({ x: ax + aw / 2 - rx, y: ay + ah / 2 - ry, dx, dy, kind: sw.kind, color: SPELL_COLOR[sw.type] ?? '#b48cff' });
        fly.setValue(0);
        Animated.timing(fly, { toValue: 1, duration: IMPACT, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => setShot(undefined));
      }
    })));
  }
  // Movimiento de las cartas: al cambiar de zona, la carta sale de donde estaba y se desliza hasta su nuevo sitio.
  const slides = useRef<Record<string, Animated.ValueXY>>({});
  const slideOf = (k: string) => (slides.current[k] ??= new Animated.ValueXY());
  const lastPos = useRef<Record<string, { x: number; y: number; zone: string }>>({});
  const sliding = useRef(new Set<string>());
  // Mientras se mide la nueva posición la carta no se pinta: si no, asomaba un instante en su nuevo sitio,
  // volvía de golpe al anterior y solo entonces se deslizaba.
  const hides = useRef<Record<string, Animated.Value>>({});
  const hideOf = (k: string) => (hides.current[k] ??= new Animated.Value(1));
  useLayoutEffect(() => {
    units.forEach(u => {
      const r = cardRefs.current[u.key];
      if (!r) return;
      const zone = `${u.side}${u.row}${u.flank ? 'f' : ''}${u.ledge ? 'l' : ''}${u.rear ? 'r' : ''}`;
      const prev = lastPos.current[u.key];
      if (prev && prev.zone !== zone && fxOn() && !sliding.current.has(u.key)) hideOf(u.key).setValue(0);
      r.measureInWindow((x, y) => {
        const old = lastPos.current[u.key];
        if (sliding.current.has(u.key)) return;
        lastPos.current[u.key] = { x, y, zone };
        if (!old || old.zone === zone || !fxOn() || (old.x === x && old.y === y)) { hideOf(u.key).setValue(1); return; }
        const v = slideOf(u.key);
        sliding.current.add(u.key);
        v.setValue({ x: old.x - x, y: old.y - y });
        hideOf(u.key).setValue(1);
        Animated.spring(v, { toValue: { x: 0, y: 0 }, friction: 9, tension: 70, useNativeDriver: true }).start(() => sliding.current.delete(u.key));
      });
    });
  });
  useEffect(() => { fxSeen.current = Object.fromEntries(Object.entries(cb.fx ?? {}).map(([k, v]) => [k, v.id])); }, [cb.fxId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cuándo se quita de la pantalla la última tirada: los carteles esperan a que se vea entera.
  const rollEnd = useRef(0);
  useEffect(() => { if (cb.roll) rollEnd.current = Date.now() + rollMs(cb.roll); }, [cb.roll?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const rollLeft = () => Math.max(0, rollEnd.current - Date.now());
  // Cartel del asalto: sale cuando acaba la última tirada y, mientras se ve, nadie tira dados.
  const [banner, setBanner] = useState<{ round: number; delay: number }>();
  useEffect(() => {
    if (!ready || cb.result) return;
    setBanner({ round: cb.round, delay: rollLeft() });
  }, [ready, cb.round]); // eslint-disable-line react-hooks/exhaustive-deps
  // El cartel del asalto no bloquea al jugador; los enemigos sí esperan a que acabe (el autor 2026-11-10).
  const busy = opts || help || !!sheet || showLog;
  const paused = busy || !!banner || !!sel || !!tip || askFlee || askEnd || moveMode || menuOpen;

  useEffect(() => {
    if (!auto || !ready || paused) return;
    // Ritmo ágil (Ajustes): los enemigos no esperan a que se vaya el dado, solo a que se lea.
    const fast = !getFlag('pausado');
    const t = setTimeout(enemyStep, fast ? Math.max(Math.min(rollLeft(), pace(700)), pace(me.side === 'enemy' ? 650 : 400)) : Math.max(rollLeft(), pace(me.side === 'enemy' ? 1400 : 700)));
    return () => clearTimeout(t);
  }, [auto, ready, paused, cb, enemyStep, me.side]);

  // Al acabar: se espera a la última tirada, sale un cartel con lo último que pasó y luego la ventana del final.
  const [endBanner, setEndBanner] = useState<{ text: string; delay: number }>();
  useEffect(() => {
    if (!cb.result) { setEndShown(false); setEndBanner(undefined); return; }
    const delay = rollLeft();
    if (cb.endLine) setEndBanner({ text: cb.endLine, delay });
    const t = setTimeout(() => setEndShown(true), delay + pace(cb.endLine ? END_MS : 300));
    return () => clearTimeout(t);
  }, [cb.result]); // eslint-disable-line react-hooks/exhaustive-deps
  // La música de victoria o derrota empieza con el cuadro, no con el golpe final.
  useEffect(() => { setEndOpen(endShown); return () => setEndOpen(false); }, [endShown]);

  useLayoutEffect(() => {
    setTargetFeedback(undefined);
    setTip(undefined);
    // Nunca reutilizar un objetivo ni una acción de otro personaje sin su elección.
    setSel(undefined);
    setPicks(undefined);
    setAskFlee(false);
    setMoveMode(false);
    setMenuOpen(false);
    setActionGroup(lastGroup.current[me.key] ?? 'attack');
  }, [cb.turn, cb.round, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  useState(resetFx); // antes de montar las cartas

  const menu = !auto && !cb.result ? menuActionsFor(g, cb) : [];
  const fleeAct = menu.find(a => a.id === 'flee');
  const rowAct = menu.find(a => a.id === 'row');
  const dodgeAct = menu.find(a => a.id === 'dodge');
  // Las tres familias se ven siempre, aunque alguna esté vacía: así los botones no saltan de sitio.
  const groups = CATEGORIES.map(([id]) => id).filter(id => menu.some(a => groupOf(a) === id));
  const activeGroup = groups.includes(actionGroup as typeof groups[number]) ? actionGroup : groups[0];
  const grouped = menu.filter(a => groupOf(a) === activeGroup);
  // Al cambiar de pestaña los botones aparecen con un fundido corto, sin saltos de alto.
  const groupFade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!fxOn()) return;
    groupFade.setValue(0);
    Animated.timing(groupFade, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [activeGroup, me.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const meChar = me.side === 'party' ? g.party.find(c => c.id === me.charId) : undefined;
  const slots = meChar && CLASSES[meChar.cls].spell ? slotsLeft(meChar) : undefined;
  const pending = sel && !sel.off && sel.target !== 'none' ? sel : undefined;
  // Si ya no queda nada útil que hacer (solo cambiar de fila o acciones que no sirven), el turno acaba solo.
  // Ataque fallado que se puede repetir con Inspiración heroica: decide el jugador.
  // Interruptor del menú (el autor 2026-12-16): sin él, el dado marcado no se ofrece; la Inspiración heroica, sí.
  const [markAsk, setMarkAsk] = useState(() => getFlag('dado_marcado'));
  const askable = cb.reroll && (markAsk || !cb.reroll.mark ? cb.reroll : cb.reroll.insp ? { ...cb.reroll, mark: undefined } : undefined);
  const rerollAsk = !auto && !cb.result && ready && askable ? askable : undefined;
  const idle = ready && !paused && !rerollAsk && !auto && !cb.result && !sel && !tip && !askFlee && !hasUseful(g, cb) && (!rowAct || !!rowAct.off);
  useEffect(() => {
    if (!idle) return;
    const t = setTimeout(endTurn, pace(1100));
    return () => clearTimeout(t);
  }, [idle, cb, endTurn]);
  const partyUp = cb.units.filter(u => u.side === 'party' && conscious(u));
  // Bendecir (también su pergamino) llega a tres aliados: si hay más en pie, se eligen tocando sus cartas.
  const blessLike = (a: Action) => {
    const [k, arg] = a.id.split(':');
    return k === 'bless' || (k === 'scroll' && ITEMS[g.party.flatMap(c => c.items).find(i => i.uid === arg)?.id ?? '']?.spell === 'bless');
  };
  const pickMax = (a: Action) => blessLike(a) && partyUp.length > BLESS_MAX ? BLESS_MAX : 0;
  const multi = pending && picks ? pickMax(pending) : 0;
  const targets = multi ? partyUp.map(u => u.key) : pending ? targetsFor(cb, pending).map(u => u.key) : [];
  // Curar en verde y el resto de ayudas (bendecir, vigilar, pociones de resistencia) en azul.
  const healing = !!pending && (HEALS.includes(pending.id) || !!pending.heal);
  const shown = (u: Unit) => !u.fled && !(u.side === 'enemy' && u.dead && gone.includes(u.key));
  const rowOf = (side: Unit['side'], row: Unit['row']) => units.filter(u => u.side === side && u.row === row && !u.flank && !u.ledge && !u.rear && shown(u));
  // El flanco (2026-11-27), una columna a cada lado de las filas enemigas, y la cornisa (2026-11-28), una fila por encima.
  // Desde el 2026-11-30 son zonas libres: vacías no ocupan sitio y solo se ven al pulsar Mover.
  const flankUs = units.filter(u => u.flank && shown(u));
  const flankOf = (sd: FlankSide) => flankUs.filter(u => flankSideOf(cb, u) === sd);
  const ledgeUs = units.filter(u => u.ledge && shown(u));
  const ledgeZone = cb.terrain !== 'narrow' || ledgeUs.length > 0;
  // La espalda (2026-11-28): los que llegan por detrás, en una fila debajo de vuestra retaguardia.
  const rearUs = units.filter(u => u.rear && shown(u));

  // Movimiento: cada opción del motor (cambiar de fila, flanco, cornisa) lleva a una zona del campo.
  const moves = menu.filter(a => MOVE_IDS.includes(a.id.split(':')[0])).map(a => ({ a, zone: moveZone(a, me) }));
  const moveLive = moves.filter(m => !m.a.off);
  const moveTo = (z: Zone) => (moveMode ? moves.find(m => m.zone === z) : undefined);
  const moveOff = !moves.length ? 'No puedes moverte ahora.' : !moveLive.length ? moves[0].a.off : undefined;

  // Tamaño de las cartas: el campo entero se reparte entre las filas ocupadas; las vacías apenas ocupan una línea.
  const partyEmpty = (['front', 'back'] as const).filter(r => !rowOf('party', r).length).length;
  const counts = [...(['enemy', 'party'] as const).flatMap(sd => (['front', 'back'] as const).map(r => rowOf(sd, r).length)), rearUs.length, ledgeUs.length].filter(n => n > 0);
  // La ampliación de la carta activa también ocupa alto (18 % y 4 unidades de elevación).
  const activeExtra = !cb.result && !me.dead ? ACTIVE_GROW - 1 : 0;
  const base = (area || height - top - ins.bottom - 280) - DIVIDER - ZONE_DIV * (1 + (ledgeUs.length ? 1 : 0) + (rearUs.length ? 1 : 0)) - partyEmpty * EMPTY_ROW - counts.length * BAND_PAD - (activeExtra ? 6 : 0);
  // En la columna de una zona lateral pueden ir más cartas que filas enemigas haya: la pieza y quien esté junto a ella.
  const enemiesFirst = (l: Unit[]) => [...l].sort((a, b) => (a.side === 'enemy' ? 0 : 1) - (b.side === 'enemy' ? 0 : 1));
  const ledgeNear = enemiesFirst(ledgeUs);
  const enemyRows = (['front', 'back'] as const).filter(r => rowOf('enemy', r).length).length + (ledgeUs.length ? 1 : 0);
  const sideCols = SIDES.filter(sd => flankOf(sd).length).length;
  const flankRows = Math.max(...SIDES.map(sd => flankOf(sd).length));
  // Con un flanco ocupado, el otro lado guarda el mismo hueco: las cartas quedan centradas.
  const activeInFlank = activeExtra > 0 && flankUs.some(u => u.key === me.key);
  const byWidth = (boardWidth - 12 - (sideCols ? 2 : 0) * (8 + FLANK_DIV)) / (Math.max(1.7, ...counts) + (sideCols ? 2 : 0) + (activeInFlank ? 2 : 1) * activeExtra) - 7;
  const rowsEq = Math.max(2, counts.length + Math.max(0, flankRows - Math.max(1, enemyRows))) + activeExtra;
  // El mínimo táctil se respeta incluso si un combate excepcional necesita desplazar el tablero.
  const cardW = Math.max(44, Math.min(esc.on ? 190 : 170, byWidth, base / rowsEq / FIELD_RATIO));
  const sideWidth = cardW + 14 + (activeInFlank ? Math.ceil(cardW * activeExtra) + 2 : 0);
  // Cinco acciones a lo ancho, con el alto del panel ajustado a las cartas que contiene.
  const handW = Math.min(84, Math.floor((controlsWidth - 24) / 5) - 4);
  const mobileControlsH = Math.round(handW * HAND_RATIO) + CAT_H + 46 + 22;

  const close = () => { setTip(undefined); setTargetFeedback(undefined); setSel(undefined); setPicks(undefined); setMoveMode(false); };
  const startPicks = (a: Action) => { if (sel?.id === a.id) return close(); setTip(undefined); setPicks([]); setSel({ ...a, target: 'ally' }); };
  const togglePick = (key: string) => {
    const next = picks!.includes(key) ? picks!.filter(k => k !== key) : [...picks!, key];
    if (next.length < multi) return setPicks(next);
    go(sel!, next.join(','));
  };
  const go = (a: Action, t?: string) => {
    if (busy || Date.now() - lastCommit.current < 300) return;
    const live = useStore.getState();
    if (!live.game || !live.combat || live.combat.result || autoTurn(live.combat) || live.combat.turn !== cb.turn || live.combat.round !== cb.round || current(live.combat).key !== me.key) return;
    const allowed = actionsFor(live.game, live.combat).find(x => x.id === a.id);
    if (!allowed || allowed.off || (allowed.target !== 'none' && !targetsFor(live.combat, allowed).some(x => x.key === t))) return;
    lastCommit.current = Date.now();
    act(allowed, t);
    close();
  };
  const finishTurn = (sure = false) => {
    if (busy || Date.now() - lastCommit.current < 300) return;
    const live = useStore.getState().combat;
    if (!live || live.result || autoTurn(live) || live.turn !== cb.turn || live.round !== cb.round || current(live).key !== me.key) return;
    // Sin haber gastado nada del turno y con algo útil por hacer, seguramente es un error: se pregunta (el autor 2026-11-20).
    if (!sure && !live.acted && !live.bonus && !live.moved && hasUseful(g, live)) { close(); return setAskEnd(true); }
    setAskEnd(false);
    lastCommit.current = Date.now();
    close();
    endTurn();
  };
  // Probabilidad aproximada contra cada objetivo, con las mismas reglas que la tirada (no la cambia).
  // Va arriba del cuadro y destacada (el autor 2026-11-19).
  const odds = (a: Action): Tip['odds'] => {
    if (a.off || (a.target !== 'enemy' && a.target !== 'enemy-melee')) return undefined;
    const rows = targetsFor(cb, a).map(t => ({ t, p: preview(g, cb, a, t) })).filter(x => x.p);
    if (!rows.length) return undefined;
    const title = rows[0].p!.save ? 'Probabilidad de que falle la salvación' : 'Probabilidad aproximada de impactar';
    return { title, rows: rows.map(({ t, p }) => ({ name: t.name, pct: p!.pct, why: p!.why.join('; ') })) };
  };
  // Ventaja o desventaja contra todos los objetivos posibles: se avisa en el botón (el autor 2026-11-25).
  const advTag = (a: Action): { adv: number; melee: boolean } => {
    if (a.off || (a.target !== 'enemy' && a.target !== 'enemy-melee')) return { adv: 0, melee: false };
    const ps = targetsFor(cb, a).map(t => preview(g, cb, a, t)).filter((p): p is NonNullable<typeof p> => !!p && !p.save);
    if (!ps.length) return { adv: 0, melee: false };
    const adv = ps.every(p => p.adv < 0) ? -1 : ps.every(p => p.adv > 0) ? 1 : 0;
    return { adv, melee: adv < 0 && ps.every(p => p.why.some(w => w.endsWith(' a tu lado'))) };
  };
  const explain = (a: Action) => { setSel(undefined); setTip({ title: a.label.toLocaleUpperCase('es-ES'), text: '', parts: descOf(a), odds: odds(a), a }); };
  // Imagen del objeto del que depende la acción (arma, poción, arrojadizo, varita o pergamino).
  const imgOf = (a: Action) => {
    const [k, arg] = a.id.split(':');
    const id = k === 'atk' ? arg : g.party.flatMap(c => c.items).find(i => i.uid === arg)?.id;
    return id && ITEMS[id]?.img ? IMG[ITEMS[id].img] : undefined;
  };
  // Carta montada del arma, arrojadizo, varita, poción o pergamino (scripts/montar-cartas-objetos.py).
  const cardOf = (a: Action) => {
    const [k, arg] = a.id.split(':');
    if (!['atk', 'throw', 'wand', 'web', 'potion', 'scroll', 'dust'].includes(k)) return undefined;
    const id = k === 'atk' ? arg : g.party.flatMap(c => c.items).find(i => i.uid === arg)?.id;
    const key = id && ITEMS[id]?.img ? `carta_${ITEMS[id].img}` : '';
    return key in IMG ? IMG[key as ImgKey] : undefined;
  };
  // Mantener pulsado (o la pestaña) abre el cuadro de explicación sin usar nada.
  // Toque corto: un único objetivo se usa directamente; con varios se marcan las cartas;
  // sin objetivo sale el cuadro con USAR (o se usa tocando el botón otra vez); apagada, explica el motivo.
  const choose = (a: Action, infoOnly = false) => {
    setTargetFeedback(undefined);
    setMoveMode(false);
    if (infoOnly || a.off) return explain(a);
    if (busy) return;
    // Sin objetivo: la explicación sale solo la primera vez; luego se usa al tocar (el autor 2026-11-10).
    // Siempre se puede releer con la pestaña de la derecha o manteniendo pulsado.
    if (a.target === 'none' && pickMax(a)) {
      const k = a.id.split(':')[0];
      if (tip?.a?.id === a.id || seenAction(k)) return startPicks(a);
      markAction(k);
      return explain(a);
    }
    if (a.target === 'none') {
      const k = a.id.split(':')[0];
      if (tip?.a?.id === a.id || seenAction(k)) return go(a);
      markAction(k);
      return explain(a);
    }
    // La primera vez que se dispara con un enemigo encima, se explica por qué va con desventaja.
    if (advTag(a).melee && !seenAction('desventaja_cac')) {
      markAction('desventaja_cac');
      setSel(undefined);
      return setTip({ title: a.label.toLocaleUpperCase('es-ES'), text: 'Disparar con un enemigo a tu lado da desventaja: se tiran dos d20 y se queda el peor. Pasa en la vanguardia y en el flanco. Retrocede a la retaguardia, sube a la cornisa o usa un arma cuerpo a cuerpo.', parts: descOf(a), odds: odds(a), a });
    }
    const ts = targetsFor(cb, a);
    if (ts.length === 1) return go(a, ts[0].key); // Con varios, elige el jugador aunque tengan los mismos PG (el autor 2026-11-20).
    if (sel?.id === a.id) return close();
    setTip(undefined);
    setSel(a);
  };
  // Web: 1-9 usan las acciones de la categoría abierta (como tocarlas) y Esc cancela la acción elegida.
  useTeclas(key => {
    if (key === 'Escape') { close(); return; }
    const n = Number(key);
    if (!ready || auto || cb.result || !n) return;
    const a = grouped[n - 1];
    if (a) choose(a);
  });
  const showCategory = (id: string) => { setSel(undefined); setTip({ title: (CATEGORIES.find(c => c[0] === id)?.[1] ?? '').toLocaleUpperCase('es-ES'), text: CATEGORY_HELP[id] }); };
  const useTip = () => {
    const a = tip?.a;
    if (!a || a.off) return;
    if (a.target === 'none' && pickMax(a)) return startPicks(a);
    if (a.target === 'none') return go(a);
    const ts = targetsFor(cb, a);
    if (ts.length === 1) return go(a, ts[0].key);
    setTip(undefined);
    setSel(a);
  };
  // Mantener pulsado Mover (o tocarlo sin poder moverse): adónde se puede ir y qué cuesta cada opción.
  const explainMove = () => {
    setSel(undefined);
    setMoveMode(false);
    setTip({
      title: 'MOVER',
      text: moveOff ? '' : 'Toca MOVER y luego la zona resaltada a la que quieras ir. Gasta el movimiento del turno.',
      parts: moves.length
        ? moves.map(m => ({ h: `${m.a.label}${m.a.detail ? ` (${m.a.detail})` : ''}`, t: m.a.off ?? DESC[m.a.id.split(':')[0]] ?? '' }))
        : [{ t: 'No puedes moverte ahora.' }],
    });
  };
  const tryFlee = () => {
    if (!fleeAct || busy) return;
    if (fleeAct.off) return explain(fleeAct);
    setSel(undefined);
    setAskFlee(true);
  };
  // Los objetos se explican con su propia ficha (antídoto, pociones, arrojadizos…).
  // Por apartados (arma, ataque, maestría…) para que no sea un solo párrafo (el autor 2026-11-19).
  const descOf = (a: Action): TipPart[] => {
    const [k, arg] = a.id.split(':');
    const it = ['potion', 'throw', 'web', 'wand', 'scroll'].includes(k) ? g.party.flatMap(c => c.items).find(i => i.uid === arg) : undefined;
    const mastery = k === 'atk' && meChar ? masteryOf(meChar, arg) : undefined;
    const parts: TipPart[] = k === 'atk'
      ? [{ h: ITEMS[arg]?.name ?? 'Arma', t: ITEMS[arg]?.desc ?? '' }, { h: 'Ataque', t: DESC.atk }, ...(mastery ? [{ h: `Maestría: ${MASTERY_NAME[mastery]}`, t: `${MASTERY_HELP[mastery]} ${MASTERY_HELP.all}` }] : [])]
      : it ? [{ h: ITEMS[it.id].name, t: ITEMS[it.id].desc }, { h: 'Uso', t: DESC[k] ?? '' }] : [{ t: DESC[k] ?? '' }];
    return parts.filter(p => p.t);
  };

  const info = (u: Unit): CardInfo => {
    const c = u.side === 'party' ? g.party.find(x => x.id === u.charId) : undefined;
    return { name: u.name, img: u.img, hp: u.hp, maxHp: u.maxHp, ac: u.ac + (u.shield ? 5 : 0), temp: u.temp, dead: !!u.dead, states: [...statesOf(cb, u), ...(c && conscious(u) && canInspire(g, c) ? [{ key: 'inspired' as const, label: 'Inspiración heroica', ends: (g.bond?.[c.id]?.talks ?? 0) >= 3 ? 'Vuelve en cada zona.' : 'Una vez por aventura.' }] : [])], slots: c ? slotsOf(c) : undefined, cls: c?.cls, frame: u.side === 'enemy' ? 'enemy' : 'party' };
  };

  // Lo que prepara cada enemigo: icono de la acción y retratos de sus objetivos.
  const intentOf = (u: Unit) => {
    const p = u.side === 'enemy' && !cb.result && ready && !u.dead ? u.plan : undefined;
    if (!p) return undefined;
    const icon = p.guard ? mdiShieldSword : { melee: mdiSword, ranged: mdiBowArrow, magic: mdiAutoFix, area: mdiFire }[p.kind];
    const faces = [...new Set(p.targets)].map(k => cb.units.find(x => x.key === k)?.img).filter((x): x is Unit['img'] => !!x);
    return { icon, faces };
  };

  // Lo que queda del turno, junto al nombre de quien juega. Se toca para leer qué significa cada símbolo.
  const budget = !auto && !cb.result && me.side === 'party' ? (
    <Pressable testID="combat-budget" onPress={() => showBudget()} accessibilityRole="button" accessibilityLabel="Lo que te queda en este turno" hitSlop={6} style={[st.budget, lit('budget')]}>
      <NineSlice src={IMG.panel_info} sw={900} sh={156} cx={60} cy={45} dx={10} dy={7} />
      {BUDGET.map(([k, label]) => {
        const used = { action: cb.acted, bonus: cb.bonus, move: cb.moved }[k];
        // Cada recurso con su símbolo y un nombre corto; gastado se apaga y se tacha (no solo cambia el color).
        return (
          <View key={k} testID={`budget-${k}`} style={[st.budgetItem, used && st.budgetUsed]} accessible accessibilityLabel={`${label}: ${used ? 'gastada' : 'disponible'}`}>
            <Image source={IMG[GEM[k]]} style={{ width: 22, height: 22 }} />
            <Text style={[st.budgetTxt, used && st.budgetTxtUsed]}>{CHIP[k]}</Text>
          </View>
        );
      })}
      {slots !== undefined ? <View style={st.budgetItem} accessible accessibilityLabel={`Espacios de conjuro: ${slots}`}><Image source={IMG.esfera_violeta} style={{ width: 22, height: 22 }} /><Text style={st.budgetTxt}>{`Conjuros ${slots}`}</Text></View> : null}
    </Pressable>
  ) : null;
  const showBudget = () => {
    const left = (k: 'action' | 'bonus' | 'move') => (!{ action: cb.acted, bonus: cb.bonus, move: cb.moved }[k]);
    setSel(undefined);
    setMoveMode(false);
    setTip({
      title: 'LO QUE TE QUEDA',
      text: '',
      parts: [
        { h: `● Acción: ${left('action') ? 'disponible' : 'gastada'}`, t: 'Atacar, lanzar un conjuro, esquivar o huir.' },
        { h: `◆ Acción adicional: ${left('bonus') ? 'disponible' : 'gastada'}`, t: 'Pociones y algunos rasgos y conjuros rápidos.' },
        { h: `⇅ Movimiento: ${left('move') ? 'disponible' : 'gastado'}`, t: 'Cambiar de fila, ir al flanco o trepar a la cornisa con MOVER.' },
        ...(slots !== undefined ? [{ h: `Espacios de conjuro (esfera violeta): ${slots}`, t: 'Los conjuros que no son trucos gastan uno.' }] : []),
      ],
    });
  };

  const pressZone = (z?: Zone) => {
    const m = z ? moveTo(z) : undefined;
    if (!m) { setTargetFeedback('elige una zona resaltada'); return; }
    if (m.a.off) { setTargetFeedback(m.a.off); return; }
    go(m.a);
  };

  // La carta que recibe un efecto por fotogramas (sobresale de ella) va por encima de las demás, y su zona también.
  const fxUp = (k: string) => { const f = cb.fx?.[k]; return !!f && fxFull() && !!sheetFor(f.kind, f.type); };
  const renderUnit = (u: Unit, w: number, tag?: string, zone?: Zone) => {
    const isT = targets.includes(u.key);
    const p = isT && pending && u.side === 'enemy' ? preview(g, cb, pending, u) : undefined;
    const slideV = slideOf(u.key);
    const active = u.key === me.key && activeExtra > 0;
    const activeMargin = active ? { marginHorizontal: 3 + Math.ceil(w * activeExtra / 2), marginTop: 4 + Math.ceil(w * FIELD_RATIO * activeExtra / 2), marginBottom: Math.ceil(w * FIELD_RATIO * activeExtra / 2) } : null;
    return (
      <Animated.View testID={`combat-unit-${u.key}`} key={u.key} ref={(r: View | null) => { cardRefs.current[u.key] = r; }} collapsable={false}
        style={[st.cardWrap, activeMargin, { zIndex: fxUp(u.key) ? 6 : lungeKey === u.key ? 5 : u.key === me.key ? 4 : 0, opacity: hideOf(u.key), transform: lungeKey === u.key ? [...lunge.getTranslateTransform(), { rotate: rot }, { scale: punch }] : slideV.getTranslateTransform() }]}>
        {flash?.key === u.key ? <Blink key={flash.n} onActive={u.key === me.key && !cb.result} /> : null}
        <Pieza lift={u.key === me.key && !cb.result && !u.dead ? 4 : 0} grow={u.key === me.key && !cb.result && !u.dead ? ACTIVE_GROW : 1} w={Math.max(w, 44)} h={Math.max(w * FIELD_RATIO, 46)}>
        {/* Volcado 3D leve: la ficha se inclina hacia atrás, con un halo del color de su bando. */}
        <View style={[st.tilt, u.side === 'enemy' ? st.glowEnemy : st.glowParty]}>
        <Card
          info={info(u)}
          // 46: el volcado 3D acorta un poco la altura visible; así el toque sigue siendo ≥ 44.
          minTouchSize={46}
          selecting={!!pending}
          // Probabilidad real de la tirada (la misma cuenta que el motor), con ventaja ▲ o desventaja ▼.
          tag={p ? `${p.pct} %${p.adv > 0 ? ' ▲' : p.adv < 0 ? ' ▼' : ''}` : multi && picks?.includes(u.key) ? '✓' : tag}
          tagColor={p ? (p.adv > 0 ? '#9be0a6' : p.adv < 0 ? '#f0907f' : undefined) : undefined}
          interactionHint={!auto && u.side === 'enemy' ? 'Toca para atacar si hay un arma disponible que le alcance. Mantén pulsado para consultar la ficha sin atacar.' : 'Toca para consultar la ficha.'}
          width={w}
          active={u.key === me.key && !cb.result}
          target={isT && pending?.target !== 'ally'}
          help={isT && pending?.target === 'ally' && healing}
          support={isT && pending?.target === 'ally' && !healing}
          dim={u.dead || (!!pending && !pending.off && pending.target !== 'none' && !isT && u.key !== me.key) || (moveMode && u.key !== me.key && !(zone && moveTo(zone)))}
          fx={cb.fx?.[u.key]}
          pop={cb.pops?.[u.key]}
          miss={misses[u.key]}
          note={cb.notes?.[u.key]}
          boss={u.side === 'enemy' && u.mon === ADVS[advOf(g.zone)].boss}
          intent={intentOf(u)}
          fxKey={u.key}
          fxDelay={fxWait}
          onBroken={u.side === 'enemy' && u.dead ? () => setGone(x => [...x, u.key]) : undefined}
          // Tocar: si se está eligiendo objetivo, lo elige; moviéndose, va a la zona de la carta; si no, amplía la carta.
          // En tu turno, tocar a un enemigo le ataca con tu arma (si está a tu alcance). Mantener pulsado abre su ficha.
          onPress={() => {
            if (moveMode) return pressZone(zone);
            if (pending) {
              if (isT && multi) togglePick(u.key);
              else if (isT) go(pending, u.key);
              else setTargetFeedback(pending.target === 'ally' ? 'elige un aliado resaltado' : pending.target === 'enemy-melee' && u.side === 'enemy' ? `${u.name} no está a tu alcance cuerpo a cuerpo` : 'elige un objetivo resaltado');
              return;
            }
            const quick = !auto && !busy && ready && u.side === 'enemy' && !u.dead ? quickAttack(g, cb, u.key) : undefined;
            if (quick) go(quick, u.key); else setSheet(u);
          }}
          onLongPress={() => setSheet(u)}
        />
        </View>
        </Pieza>
      </Animated.View>
    );
  };

  // Banda de una zona: se ilumina si se puede ir allí con Mover y se apaga si no.
  // La zona que lleva la carta del turno va por encima de las demás: la carta ampliada no queda tapada.
  const up = (us: Unit[]) => (us.some(u => fxUp(u.key)) ? { zIndex: 4 } : us.some(u => u.key === me.key) ? { zIndex: 3 } : null);
  const enemyHalf = [...ledgeUs, ...flankOf('left'), ...flankOf('right'), ...rowOf('enemy', 'back'), ...rowOf('enemy', 'front')];

  const zoneStyle = (z?: Zone) => {
    if (!moveMode || !z) return null;
    const m = moveTo(z);
    return m ? (m.a.off ? st.zoneOff : st.zoneLive) : st.zoneOff;
  };

  // Un flanco ocupado (izquierdo o derecho): la pieza arriba, con el asalto en que se activa, y quien esté junto a ella.
  const renderFlank = (sd: FlankSide) => {
    const us = flankOf(sd);
    if (!us.length) return null;
    const z: Zone = `flank-${sd}`;
    const pc = us.find(u => u.key === 'piece');
    const by = cb.goal?.g.by;
    const tag = pc && !pc.dead && by ? (cb.fired ? '¡Activa!' : `⌛ ${by}`) : undefined;
    return (
      <Pressable testID={`combat-flank-${sd}`} disabled={!moveMode} onPress={() => pressZone(z)} style={[st.band, st.side, { width: sideWidth, paddingTop: 2 }, zoneStyle(z), lit('enemies'), lit('flank'), up(us)]}>
        {pc ? renderUnit(pc, cardW, tag) : null}
        {enemiesFirst(us.filter(u => u !== pc)).map(u => renderUnit(u, cardW, undefined, z))}
      </Pressable>
    );
  };
  // La cornisa ocupada: una fila por encima de los enemigos.
  const renderLedge = () => {
    if (!ledgeUs.length) return null;
    return (
      <Pressable testID="combat-ledge" disabled={!moveMode} onPress={() => pressZone('ledge')} style={[st.band, { paddingTop: 2 }, zoneStyle('ledge'), lit('enemies'), lit('ledge'), up(ledgeUs)]}>
        <View style={[st.row, { minHeight: cardW * FIELD_RATIO }]}>{ledgeNear.map(u => renderUnit(u, cardW, undefined, 'ledge'))}</View>
        <ZoneDivider icon={mdiStairsUp} text="Cornisa" />
      </Pressable>
    );
  };
  // Zona especial vacía: no ocupa sitio. Al pulsar Mover (o mientras el tutorial la explica) aparece encima del campo para tocarla.
  const renderGhost = (z: Zone) => {
    const m = moveTo(z);
    const empty = z === 'ledge' ? !ledgeUs.length : !flankOf(z === 'flank-left' ? 'left' : 'right').length;
    const taught = tuto?.target === (z === 'ledge' ? 'ledge' : 'flank');
    if (!empty || (!m && !taught)) return null;
    const off = !m || !!m.a.off;
    const pos = z === 'ledge' ? { top: 0, left: 0, right: 0, height: Math.max(46, cardW * 0.55) } : { top: 0, bottom: 0, [z === 'flank-left' ? 'left' : 'right']: 0, width: Math.max(74, cardW * 0.85) };
    return (
      <Pressable key={z} testID={`combat-${z}-move`} disabled={!m} onPress={() => pressZone(z)} accessibilityRole="button" accessibilityLabel={m?.a.label ?? ZONE_NAME[z]}
        style={[st.ghost, pos, z === 'ledge' && { flexDirection: 'row', gap: 8 }, off && !taught ? st.ghostOff : null]}>
        {z === 'ledge' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.ghostBand]} /> : <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><Losa enemy={false} w={Math.max(74, cardW * 0.85)} /></View>}
        <Icon path={z === 'ledge' ? mdiStairsUp : z === 'flank-left' ? mdiArrowLeftBold : mdiArrowRightBold} size={20} color={off && !taught ? C.textDim : C.goldHi} />
        <Text style={[st.ghostTxt, off && !taught && { color: C.textDim }]}>{z === 'ledge' ? 'Cornisa' : 'Flanco'}</Text>
        {m?.a.detail ? <Text numberOfLines={2} style={st.ghostSub}>{m.a.detail}</Text> : null}
      </Pressable>
    );
  };

  const renderRow = (side: Unit['side'], row: Unit['row']) => {
    const us = rowOf(side, row);
    const enemy = side === 'enemy';
    const z: Zone | undefined = enemy ? undefined : row === 'front' ? 'party-front' : 'party-back';
    const name = row === 'front' ? 'Vanguardia' : 'Retaguardia';
    if (enemy && !us.length) return null;
    const live = !!z && !!moveTo(z) && !moveTo(z)!.a.off;
    const text = enemy ? `${name} enemiga` : name;
    if (!us.length) {
      return (
        <Pressable testID={`combat-row-${row}`} disabled={!moveMode} onPress={() => pressZone(z)} accessibilityRole={live ? 'button' : undefined} accessibilityLabel={live ? moveTo(z!)!.a.label : `${name} vacía`}
          style={[st.band, st.emptyRow, zoneStyle(z), live && { height: EMPTY_ROW + 14 }]}>
          <View style={[st.zoneRule, live && st.zoneRuleLive]} />
          <Text style={[st.emptyRowTxt, live && { color: C.goldHi }]}>{live ? `${moveTo(z!)!.a.label}` : `${name} vacía`}</Text>
          <View style={[st.zoneRule, live && st.zoneRuleLive]} />
        </Pressable>
      );
    }
    return (
      <Pressable testID={`combat-zone-${side}-${row}`} disabled={!moveMode || enemy} onPress={() => pressZone(z)}
        accessibilityLabel={text}
        style={[st.band, st.bandBare, zoneStyle(z), lit(enemy ? 'enemies' : 'partyRows'), up(us)]}>
        {/* Sin rótulo (maqueta v4): cada bando se reconoce por su filo. */}
        <View style={[st.row, { minHeight: cardW * FIELD_RATIO }]}>{us.map(u => renderUnit(u, cardW, undefined, z))}</View>
      </Pressable>
    );
  };

  const renderRear = () => (
    <View testID="combat-rear" style={[st.band, { paddingTop: 0 }, lit('enemies'), up(rearUs)]}>
      <ZoneDivider icon={mdiAccountArrowLeft} text="Espalda" enemy />
      <View style={[st.row, { minHeight: cardW * FIELD_RATIO }]}>{rearUs.map(u => renderUnit(u, cardW))}</View>
    </View>
  );

  // Último acontecimiento: la línea más reciente que ya se ha visto en el dado.
  const lastLine = cb.log.slice(0, logN).slice(-1)[0];
  const lineColor = (c?: string) => (c === 'dmg' ? '#e8796b' : c === 'heal' ? '#7fcf8f' : c === 'big' ? C.goldHi : c === 'miss' ? C.textDim : C.text);
  const prompt = moveMode ? `Mover: ${targetFeedback ?? 'toca una zona'}` : sel && multi ? `${sel.label}: elige ${multi} aliados (${picks!.length}/${multi})` : sel ? `${sel.label}: ${targetFeedback ?? `toca ${sel.target === 'ally' ? 'un aliado' : 'un objetivo'}`}` : undefined;

  // Menú del combate: huir (con sus restricciones), registro, ayuda, ajustes y, en modo desarrollador, ganar.
  const showField = () => { setSel(undefined); setTip({ title: 'CAMPO DE BATALLA', text: '', parts: fieldItems(cb).map(i => ({ h: i.label, t: i.desc })) }); };
  const menuItem = (labelTxt: string, icon: string, onPress: () => void, off?: boolean) => (
    <Pressable key={labelTxt} accessibilityRole="menuitem" accessibilityLabel={labelTxt} onPress={() => { setMenuOpen(false); onPress(); }} style={({ pressed }) => [st.menuItem, pressed && { backgroundColor: 'rgba(224,181,110,0.12)' }]}>
      <Icon path={icon} size={18} color={off ? C.textDim : C.goldHi} />
      <Text style={[st.menuTxt, off && { color: C.textDim }]}>{sentence(labelTxt)}</Text>
    </Pressable>
  );

  const field = (
    <>
      {/* Cabecera compacta: asalto, retratos por iniciativa (el activo en dorado) y menú. */}
      <View testID="combat-initiative" style={[st.turns, lit('turns')]}>
        <View style={st.roundBox}><NineSlice src={IMG.placa_asalto} sw={240} sh={82} cx={22} cy={22} dx={5} dy={5} /><Text style={st.roundSmall}>Asalto</Text><Text style={st.roundNum}>{cb.round}</Text></View>
        {/* Dados marcados guardados (el autor 2026-12-03): d20 dibujados, altos en oro y bajos en rojo; al tocarlos, el apartado (2026-12-04). */}
        {g.marked?.length ? <View testID="combat-marked" style={{ justifyContent: 'center' }}><DadosMarcados marked={g.marked} size={22} /></View> : null}
        <ScrollView ref={turnsRef} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', gap: 7, paddingHorizontal: 7, paddingVertical: 2 }}>
          {cb.order.map((k, i) => {
            const u = cb.units.find(x => x.key === k);
            if (!u) return null;
            return <TurnFace key={k} u={u} now={i === cb.turn} past={i < cb.turn} onPress={() => setFlash(f => ({ key: k, n: (f?.n ?? 0) + 1 }))} />;
          })}
        </ScrollView>
        <Pressable testID="combat-menu" onPress={() => setMenuOpen(o => !o)} accessibilityRole="button" accessibilityLabel="Menú del combate" hitSlop={8} style={[st.menuBtn, lit('flee')]}>
          <NineSlice src={IMG.boton_cuadrado} sw={128} sh={127} cx={30} cy={30} dx={6} dy={6} />
          <View><Icon path={mdiDotsVertical} size={22} color={C.goldHi} /></View>
        </Pressable>
      </View>
      {/* Campo de batalla: enemigos arriba, línea de combate y vuestro grupo abajo, sin paneles de texto en medio. */}
      <View style={{ flex: 1, minHeight: 0 }} onLayout={e => setArea(e.nativeEvent.layout.height)}>
        <Clima weather={cb.weather} layer="back" />
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-evenly' }}>
          <View style={up(enemyHalf)}>
            <BattleTint enemy />
            {ledgeZone ? renderLedge() : null}
            <View style={[{ flexDirection: 'row', alignItems: 'stretch' }, up([...flankOf('left'), ...flankOf('right'), ...rowOf('enemy', 'back'), ...rowOf('enemy', 'front')])]}>
              {renderFlank('left') ?? (flankOf('right').length ? <View style={{ width: sideWidth }} /> : null)}
              {flankOf('left').length ? <FlankDivider sd="left" /> : flankOf('right').length ? <View style={{ width: FLANK_DIV }} /> : null}
              <View style={[{ flex: 1, minWidth: 0, justifyContent: 'center' }, up([...rowOf('enemy', 'back'), ...rowOf('enemy', 'front')])]}>
                {renderRow('enemy', 'back')}
                {renderRow('enemy', 'front')}
              </View>
              {flankOf('right').length ? <FlankDivider sd="right" /> : flankOf('left').length ? <View style={{ width: FLANK_DIV }} /> : null}
              {renderFlank('right') ?? (flankOf('left').length ? <View style={{ width: sideWidth }} /> : null)}
            </View>
            {/* Las zonas especiales vacías no se ven hasta pulsar Mover (segunda fase: sin pistas fijas). */}
            {SIDES.map(sd => renderGhost(`flank-${sd}`))}
            {ledgeZone ? renderGhost('ledge') : null}
          </View>
          <View>
            <BattleDivider />
            <Pressable testID="combat-field-info" onPress={showField} accessibilityRole="button" accessibilityLabel={`Campo de batalla: ${fieldItems(cb).map(i => i.short).join(', ')}`} hitSlop={6} style={st.fieldPlaque}>
              {fieldItems(cb).map(i => (
                // Con clima y terreno normal, «Normal» a secas para que la placa no pise el escudo central.
                <View key={i.k} style={st.fieldChip}><Icon path={i.icon} size={13} color={C.goldHi} /><Text style={st.fieldChipTxt}>{cb.weather && !cb.terrain && i.k === 'terrain' ? 'Normal' : i.short}</Text></View>
              ))}
            </Pressable>
          </View>
          <View style={up([...rowOf('party', 'front'), ...rowOf('party', 'back'), ...rearUs])}>
            <BattleTint />
            {renderRow('party', 'front')}
            <ZoneDivider icon={mdiShieldOutline} text="Retaguardia" />
            {renderRow('party', 'back')}
            {rearUs.length ? renderRear() : null}
          </View>
        </ScrollView>
        <Clima weather={cb.weather} layer="front" />
      </View>
    </>
  );

  const helpButton = (
    <Pressable onPress={() => setHelp(true)} accessibilityRole="button" accessibilityLabel="Cómo funciona el combate" hitSlop={8} style={st.infoHelp}>
      <Icon path={mdiInformationOutline} size={19} />
    </Pressable>
  );

  // Franja compacta: el nombre del turno ya está en la carta y en iniciativa; el objetivo y el registro siguen visibles.
  // Al elegir una acción o mover, se añade su instrucción y Cancelar sin ocultar ningún control.
  const infoStrip = (
    <View testID="combat-info" style={st.info}>
      {logOpen ? (
        <View style={[st.logPanel, landscape && st.logPanelDown]}>
          <ScrollView ref={logRef} style={{ maxHeight: 190 }} nestedScrollEnabled onContentSizeChange={() => logRef.current?.scrollToEnd({ animated: false })}>
            {cb.log.slice(0, logN).map((l, i) => <Text key={i} style={[st.logLine, { color: lineColor(l.c) }]}>{l.t}</Text>)}
          </ScrollView>
          <Pressable onPress={() => { setLogOpen(false); setShowLog(true); }} accessibilityRole="button" accessibilityLabel="Registro del combate" style={st.logFull}>
            <Icon path={mdiScriptTextOutline} size={16} />
            <Text style={st.logFullTxt}>REGISTRO COMPLETO</Text>
          </Pressable>
        </View>
      ) : null}
      {prompt ? (
        <View style={st.infoRow}>
          <Text accessibilityLiveRegion="polite" style={st.who} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{prompt}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="CANCELAR ACCIÓN" onPress={close} hitSlop={8} style={st.cancel}><Text style={st.cancelTxt}>Cancelar</Text></Pressable>
          {helpButton}
        </View>
      ) : null}
      {moveMode && !logOpen && moveLive.length ? (
        // Al mover (el autor 2026-12-01): qué cuesta, qué se gana y qué se arriesga en cada zona, antes de tocarla.
        <View testID="combat-move-info" style={st.moveInfo}>
          {moveLive.map(m => (
            <Text key={m.a.id} style={st.moveInfoTxt} numberOfLines={2}>
              <Text style={st.moveInfoName}>{ZONE_NAME[m.zone]}: </Text>{moveInfo(g, cb, m.a)}
            </Text>
          ))}
        </View>
      ) : null}
      {cb.goal ? (
        // El objetivo en una línea; tocándolo se lee entero.
        <View style={st.infoRow}>
          <Pressable onPress={() => { setSel(undefined); setMoveMode(false); setTip({ title: 'OBJETIVO DEL COMBATE', text: `${cb.goal!.status === 'ok' ? 'Cumplido. ' : cb.goal!.status === 'fail' ? 'Ya no se puede cumplir. ' : ''}${cb.goal!.g.text}` }); }}
            accessibilityRole="button" accessibilityLabel={`Objetivo: ${cb.goal.g.text}`} style={[st.goal, lit('goal')]}>
            <Icon path={mdiBullseyeArrow} size={14} color={cb.goal.status === 'ok' ? '#7fcf8f' : cb.goal.status === 'fail' ? C.textDim : C.goldHi} />
            <Text style={[st.goalTxt, cb.goal.status === 'ok' && { color: '#7fcf8f' }, cb.goal.status === 'fail' && { color: C.textDim, textDecorationLine: 'line-through' }]} numberOfLines={1}>
              {cb.goal.status === 'ok' ? '✓ ' : ''}{cb.goal.g.text}
            </Text>
            <Icon path={mdiInformationOutline} size={13} color={C.textDim} />
          </Pressable>
          {!prompt ? helpButton : null}
        </View>
      ) : null}
      <View style={[st.lastRow, (prompt || cb.goal) && st.lastDivider]}>
        <Pressable onPress={() => setLogOpen(o => !o)} accessibilityRole="button" accessibilityLabel={logOpen ? 'Plegar el registro' : 'Desplegar el registro'} style={st.logSummary}>
          <Text style={[st.lastTxt, { color: lineColor(lastLine?.c) }]} numberOfLines={1}>{lastLine?.t ?? ''}</Text>
          <Icon path={logOpen ? mdiChevronDown : mdiChevronUp} size={18} />
        </Pressable>
        {!prompt && !cb.goal ? helpButton : null}
      </View>
    </View>
  );

  return (
    <Bg src={IMG[cb.bg]} dim={0.45} full wash>
      <View style={{ flex: 1, flexDirection: landscape ? 'row' : 'column' }}>
      <View testID="combat-field" ref={rootRef} collapsable={false} style={[{ flex: 1, minHeight: 0, overflow: 'visible', paddingTop: top, paddingHorizontal: 6 }, esc.on && { width: boardWidth, alignSelf: 'center' }]}>
        {field}
        {esc.on ? infoStrip : null}
        {shot ? <Projectile {...shot} t={fly} /> : null}
        {toasts[0] && !(cb.result && endShown) ? (
          <View pointerEvents="none" style={[st.toastBox, { top: top + GEAR_H + 8 }]}>
            <ToastPill key={toasts[0].id} toast={toasts[0]} onDone={() => setToasts(q => q.slice(1))} />
          </View>
        ) : null}
        {tuto && !tip && !sel ? (
          <View testID="combat-tutorial" style={[st.tuto, ['turns', 'enemies', 'flee', 'ledge', 'flank'].includes(tuto.target) ? { bottom: 6 } : { top: top + GEAR_H + 8 }]}>
            <Piel />
            <Text style={st.stripTitle}>{tuto.title}</Text>
            <Text style={st.stripTxt}>{tuto.text}</Text>
            <View style={st.stripBtns}>
              <Pressable accessibilityRole="button" accessibilityLabel="Omitir tutorial" onPress={() => setAskSkip(true)} style={st.stripClose}><Text style={st.stripCloseTxt}>Omitir tutorial</Text></Pressable>
              <Btn small primary label={tuto.basic && tuto.id !== BASIC[BASIC.length - 1].id ? 'Siguiente' : 'Entendido'} onPress={() => tutoNext()} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}
      </View>
      {landscape || esc.on ? null : <View style={{ paddingHorizontal: 6 }}>{infoStrip}</View>}
      <View testID="combat-controls" style={[st.actions, esc.on && { alignSelf: 'center', borderWidth: 1, borderTopLeftRadius: 8, borderTopRightRadius: 8 }, { height: landscape ? height : esc.on ? 252 : mobileControlsH + ins.bottom, width: controlsWidth, flexGrow: 0, flexShrink: 0, paddingTop: landscape ? top + 4 : 4, paddingBottom: ins.bottom + 4 }, (tip || rerollAsk) && !cb.result && { overflow: 'visible' }]}>
        {/* El panel toma el cuero de la pestaña abierta: Atacar rojo, Habilidades azul, Objetos verde. */}
        <Piel tono={GROUP_TINT[activeGroup]} opacity={GROUP_TINT[activeGroup] ? 0.2 : 0.7} />
        {/* Móvil apaisado: la franja del turno va arriba de la columna de botones y el campo gana alto para las cartas. */}
        {landscape ? infoStrip : null}
        {auto ? (
          <Text style={st.wait}>{me.side === 'enemy' ? `${me.name} actúa…` : me.paralyzed ? `${me.name} está paralizado y no puede actuar…` : `${me.name} no puede actuar…`}</Text>
        ) : !cb.result ? (
          <>
            {/* Las tres familias siempre en el mismo sitio; una vacía sale apagada en vez de desaparecer. */}
            <View testID="combat-categories" onLayout={e => setCatW(e.nativeEvent.layout.width)} style={[st.categoryRow, lit('categories')]}>
              {(() => {
                const items = [...CATEGORIES.map(([id, labelTxt]) => ({ id, labelTxt })), ...(dodgeAct ? [{ id: 'dodge' as const, labelTxt: 'Esquivar' }] : [])];
                const lay = catLayout(items.map(i => i.labelTxt), catW || controlsWidth - 12);
                return items.map(({ id, labelTxt }, i) => {
                  if (id === 'dodge') {
                    return <CatBtn key="dodge" tint="neutro" icon={mdiShieldOutline} label="Esquivar" fs={lay.fs} side={lay.side} grow={lay.need[i]} disabled={!ready} off={!!dodgeAct!.off} primary={tip?.a?.id === dodgeAct!.id}
                      onPress={() => choose(dodgeAct!)} onLongPress={() => choose(dodgeAct!, true)} onInfo={() => choose(dodgeAct!, true)} />;
                  }
                  const has = groups.includes(id);
                  return (
                    <CatBtn key={id} tint={GROUP_TINT[id]!} icon={{ attack: mdiSwordCross, skills: mdiBookOpenPageVariantOutline, items: mdiFlaskRoundBottomOutline }[id]} label={labelTxt} fs={lay.fs} side={lay.side} grow={lay.need[i]}
                      disabled={!ready} primary={activeGroup === id} off={!has || menu.filter(a => groupOf(a) === id).every(a => !!a.off)}
                      lit={tuto?.target === 'items' && id === 'items' ? st.tutoLit : undefined}
                      onInfo={() => showCategory(id)} onLongPress={() => showCategory(id)}
                      onPress={() => { if (!has) { setSel(undefined); setTip({ title: labelTxt.toLocaleUpperCase('es-ES'), text: EMPTY_GROUP[id] }); return; } lastGroup.current[me.key] = id; setActionGroup(id); close(); }} />
                  );
                });
              })()}
            </View>
            {/* Mano de acciones (maqueta v4): una carta por acción, con su icono y la gema de su coste; Mover, la última. */}
            <Animated.View style={{ flex: 1, opacity: groupFade, transform: [{ translateY: groupFade.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }] }}>
            <ScrollView testID="combat-action-scroll" horizontal style={{ flex: 1 }} showsHorizontalScrollIndicator={false} contentContainerStyle={st.hand} nestedScrollEnabled>
              {grouped.map(a => { const t = advTag(a); return <AccionCarta key={a.id} w={handW} tint={GROUP_TINT[activeGroup]} icon={typeIcon(a)} art={artOf(a) ?? cardOf(a)} cost={a.cost} badge={t.adv < 0 ? { text: 'Desventaja', color: '#e0705f' } : t.adv > 0 ? { text: 'Ventaja', color: '#7fcf8f' } : undefined} disabled={!ready} onLongPress={() => choose(a, true)} sel={sel?.id === a.id || tip?.a?.id === a.id} label={a.label} off={!!a.off} onPress={() => choose(a)} />; })}
              <AccionCarta w={handW} tint="#3a8a7c" icon={mdiShoePrint} art={IMG.hab_mover} cost="move" disabled={!ready} label="Mover" off={!!moveOff} sel={moveMode} onLongPress={() => explainMove()}
                onPress={() => { if (moveOff) return explainMove(); if (moveMode) return close(); close(); setMoveMode(true); }} />
            </ScrollView>
            </Animated.View>
            <View style={[st.fixedRow, lit('fixed')]}>
              {budget ?? <View style={{ flex: 1 }} />}
              <Btn small combatTone="child" tint="oro" icon={mdiChevronRight} label="TERMINAR TURNO" tight disabled={!ready} onPress={() => finishTurn()} style={{ ...st.fixedBtn, flex: 0, flexBasis: 'auto', width: Math.min(170, controlsWidth * 0.42), minHeight: 46, ...(tuto?.target === 'end' ? st.tutoLit : null) }} />
            </View>
          </>
        ) : null}
        {/* Cuadro de explicación encima de los botones: no mueve ni encoge las cartas. */}
        {tip && !cb.result ? (
          <View testID="combat-tip" style={[st.strip, { bottom: ins.bottom + 4 }]}>
            <Piel />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {tip.a && imgOf(tip.a) ? <Image source={imgOf(tip.a)!} style={st.stripImg} /> : null}
              <Text style={[st.stripTitle, { flex: 1 }]}>{tip.title}{tip.a ? <Text style={st.stripCost}>{[COST[tip.a.cost], tip.a.detail].filter(Boolean).map(x => `  ·  ${x}`).join('')}</Text> : null}</Text>
            </View>
            {tip.odds ? (
              <View testID="combat-odds" style={st.odds}>
                <Text style={st.oddsTitle}>{tip.odds.title}</Text>
                {tip.odds.rows.map((r, i) => (
                  <Text key={i} style={st.oddsRow}><Text style={st.oddsPct}>{r.pct} %</Text>  {r.name}{r.why ? <Text style={st.oddsWhy}>  ({r.why})</Text> : null}</Text>
                ))}
              </View>
            ) : null}
            {/* El cuadro sube por encima del pie si hace falta; el texto largo se desplaza dentro (nunca queda cortado). */}
            <ScrollView style={{ maxHeight: Math.max(tip.odds ? 110 : 150, Math.round(height * (tip.odds ? 0.26 : 0.36))), flexGrow: 0 }} nestedScrollEnabled persistentScrollbar>
              {tip.a?.off ? <Text style={st.stripOff}>{tip.a.off}</Text> : null}
              {tip.text ? <Text style={st.stripTxt}>{tip.text}</Text> : null}
              {tip.parts?.map((p, i) => (
                <View key={i} style={{ marginTop: i ? 6 : 2 }}>
                  {p.h ? <Text style={st.stripHead}>{p.h}</Text> : null}
                  {bullets(p.t).map((l, j, all) => <Text key={j} style={st.stripTxt}>{all.length > 1 ? `•  ${l}` : l}</Text>)}
                </View>
              ))}
            </ScrollView>
            <View style={st.stripBtns}>
              {tip.a && !tip.a.off && !auto ? <Btn small combatTone="child" tint="oro" primary label="Usar" onPress={useTip} style={{ flex: 1, minHeight: 40 }} /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel="CANCELAR ACCIÓN" onPress={close} style={st.stripClose}><Text style={st.stripCloseTxt}>Cerrar</Text></Pressable>
            </View>
          </View>
        ) : null}
        {/* Inspiración heroica y dado marcado alto: tras fallar, el jugador decide si repite o cambia el dado. */}
        {rerollAsk && !tip ? (
          <View testID="combat-reroll" style={[st.strip, { bottom: ins.bottom + 4 }]}>
            <Piel />
            <Text style={st.stripTitle}>{rerollAsk.insp ? (rerollAsk.mark ? 'INSPIRACIÓN O DADO MARCADO' : 'INSPIRACIÓN HEROICA') : 'DADO MARCADO'}</Text>
            <Text style={st.stripTxt}>{rerollAsk.insp ? `${me.name} ha fallado (${rerollAsk.total}). ¿Repites el dado? Te quedas con el nuevo resultado y la inspiración se gasta hasta la próxima aventura.${rerollAsk.mark ? ` O cambia el ${rerollAsk.d20} del dado por tu dado marcado: un ${rerollAsk.mark}.` : ''}`
              : `${me.name} ha fallado con un ${rerollAsk.d20} en el dado. ¿Lo cambias por tu dado marcado, un ${rerollAsk.mark}?`}</Text>
            <View style={st.stripBtns}>
              {rerollAsk.insp ? <Btn small combatTone="child" tint="oro" primary label="Repetir dado" onPress={() => reroll(true)} style={{ flex: 1, minHeight: 40 }} /> : null}
              {rerollAsk.mark ? <Btn small combatTone="child" tint="oro" primary label={`Usar el ${rerollAsk.mark}`} onPress={() => reroll('mark')} style={{ flex: 1, minHeight: 40 }} /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Conservar resultado" onPress={() => reroll(false)} style={st.stripClose}><Text style={st.stripCloseTxt}>Conservar</Text></Pressable>
            </View>
          </View>
        ) : null}
      </View>
      </View>
      {menuOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} accessibilityRole="button" accessibilityLabel="Cerrar el menú" />
          <View testID="combat-menu-panel" style={[st.menuPanel, { top: top + GEAR_H + 4 }, esc.on && { right: Math.max(6, (width - boardWidth) / 2 + 6) }]}>
            <Piel />
            {g.marked?.some(v => v >= HIGH_MARK) ? menuItem(`Ofrecer dado marcado: ${markAsk ? 'sí' : 'no'}`, mdiDiceD20Outline, () => { setFlag('dado_marcado', !markAsk); setMarkAsk(!markAsk); }, !markAsk) : null}
            {fleeAct ? menuItem('HUIR', mdiRun, tryFlee, !!fleeAct.off) : null}
            {menuItem('Campo de batalla', mdiTerrain, showField)}
            {menuItem('Registro del combate', mdiScriptTextOutline, () => setShowLog(true))}
            {menuItem('Cómo funciona el combate', mdiInformationOutline, () => setHelp(true))}
            {menuItem('Ajustes', mdiCogOutline, () => setOpts(true))}
            {/* En la web, lo del menú ☰ (que se oculta en combate) también va aquí. */}
            {Platform.OS === 'web' ? menuItem('Pantalla completa', mdiFullscreen, () => window.dispatchEvent(new Event('mazmorreo:pantalla'))) : null}
            {Platform.OS === 'web' ? menuItem('Atajos de teclado', mdiKeyboardOutline, () => { setSel(undefined); setTip({ title: 'Atajos de teclado', text: '', parts: [{ t: 'Del 1 al 9 usan las acciones de la pestaña abierta, en el orden de los botones.' }, { t: 'Esc cancela la acción elegida.' }] }); }) : null}
            {Platform.OS === 'web' ? menuItem('Volver al menú', mdiArrowLeft, () => window.dispatchEvent(new Event('mazmorreo:back'))) : null}
            {!auto && !cb.result && getDevOpt('ganar') ? menuItem('GANAR COMBATE', mdiTrophyOutline, devWin) : null}
          </View>
        </View>
      ) : null}
      <D20 roll={cb.roll} />
      {cb.result && endShown ? (
        <Message
          title={cb.result === 'win' ? 'Victoria' : cb.result === 'fled' ? 'Huida' : 'Derrota'}
          bg={cb.result === 'win' ? 'victoria' : cb.result === 'lose' ? 'derrota' : undefined}
          // La barra de PX ya dice cuándo se llega al nivel máximo de la aventura: esa línea no se repite.
          lines={(cb.summary ?? []).filter(l => cb.result !== 'win' || !/^Nivel \d+ es el máximo/.test(l))}
          celebrate={cb.result === 'win'}
          items={cb.result === 'win' ? cb.loot : undefined}
          onDone={cb.choice ? () => undefined : closeCombat}
          scrollChildren={!!cb.choice}
        >
          {cb.result === 'win' ? <View style={{ marginTop: 6 }}><XpBar xp={g.party[0].xp} level={g.party[0].level} cap={ADVS[advOf(g.zone)].level} wait={levelWait(g.zone)} />
            {/* Guardián de la zona vencido: se elige una recompensa entre tres antes de seguir (el autor 2026-12-22). */}
            {cb.choice ? <>
              <Text style={[st.stripTxt, { textAlign: 'center', marginVertical: 6 }]}>Habéis vencido al guardián de la zona. Elegid una recompensa:</Text>
              <RewardPick ids={cb.choice} party={g.party} onPick={pickReward} />
            </> : <Btn primary label="Continuar" onPress={closeCombat} />}
          </View> : undefined}
        </Message>
      ) : null}
      {banner && !cb.result ? <RoundBanner key={banner.round} round={banner.round} delay={banner.delay} onEnd={() => setBanner(b => (b?.round === banner.round ? undefined : b))} /> : null}
      {endBanner && !endShown ? <RoundBanner key="fin" text={endBanner.text} delay={endBanner.delay} hold={END_MS - 900} /> : null}
      {!ready ? <EncounterIntro cb={cb} onDone={() => setReady(true)} /> : null}
      {showLog ? <LogModal title="Registro del combate" lines={cb.log.map(line => line.t)} combat={cb.log} onClose={() => setShowLog(false)} /> : null}
      {help ? <CombatHelp onClose={() => setHelp(false)} /> : null}
      {opts ? <Settings onClose={() => setOpts(false)} /> : null}
      {askSkip && tuto ? (
        <View style={st.confirmBg}>
          <Panel style={{ width: '86%' }}>
            <Text {...heading(1)} style={st.initTitle}>¿Omitir el tutorial?</Text>
            <Text style={[st.stripTxt, { textAlign: 'center', marginBottom: 10 }]}>No volverá a salir en esta partida. Siempre podéis consultar «Cómo funciona el combate» en el botón de información.</Text>
            <Btn label="Seguir con el tutorial" primary onPress={() => setAskSkip(false)} />
            <Btn label="Omitir" danger onPress={() => { setAskSkip(false); tutoMark(TUTO_IDS); }} style={{ marginTop: 6 }} />
          </Panel>
        </View>
      ) : null}
      {askEnd && !cb.result && !auto ? (
        <View style={st.confirmBg}>
          <Panel style={{ width: '86%' }}>
            <Text {...heading(1)} style={st.initTitle}>¿Terminar el turno?</Text>
            <Text style={[st.stripTxt, { textAlign: 'center', marginBottom: 10 }]}>{`${me.name} aún no ha usado su acción, su acción adicional ni su movimiento.`}</Text>
            <Btn label="Seguir con el turno" primary onPress={() => setAskEnd(false)} />
            <Btn label="Terminar turno" danger onPress={() => finishTurn(true)} style={{ marginTop: 6 }} />
          </Panel>
        </View>
      ) : null}
      {askFlee && fleeAct && !cb.result ? (
        <View style={st.confirmBg}>
            <Panel style={{ width: '86%' }}>
              <Text {...heading(1)} style={st.initTitle}>¿Huir del combate?</Text>
              <Text style={[st.stripTxt, { textAlign: 'center', marginBottom: 10 }]}>El grupo retrocede una casilla. Los enemigos se quedan como estaban y seguirán ahí.</Text>
              <Btn label="Seguir luchando" primary onPress={() => setAskFlee(false)} />
              <Btn label="Huir" danger onPress={() => { setAskFlee(false); go(fleeAct); }} style={{ marginTop: 6 }} />
            </Panel>
        </View>
      ) : null}
      {sheet ? (() => {
        // En el orden del campo de batalla, de arriba abajo y de izquierda a derecha.
        const order = [...rowOf('enemy', 'back'), ...rowOf('enemy', 'front'), ...flankUs, ...ledgeUs, ...rowOf('party', 'front'), ...rowOf('party', 'back')];
        const others = order.filter(u => u.key !== sheet.key && u.side === sheet.side).map(u => ({ key: u.key, info: info(u) }));
        const pick = (key: string) => setSheet(cb.units.find(u => u.key === key));
        return sheet.side === 'party'
          ? <CardModal key={sheet.key} char={g.party.find(c => c.id === sheet.charId)} town={TOWNS[ADVS[advOf(g.zone)].town].name} info={info(cb.units.find(u => u.key === sheet.key)!)} others={others} onPick={pick} onClose={() => setSheet(undefined)} />
          : <CardModal key={sheet.key} monster={sheet.mon} info={info(cb.units.find(u => u.key === sheet.key)!)} intent={intentOf(cb.units.find(u => u.key === sheet.key)!)} notes={behaviorOf(g, cb, cb.units.find(u => u.key === sheet.key)!)} others={others} onPick={pick} onClose={() => setSheet(undefined)} />;
      })() : null}
    </Bg>
  );
}

/** Aviso breve: entra deslizándose, se queda un par de segundos y se desvanece. Con efectos reducidos, sin movimiento. */
function ToastPill({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const v = useRef(new Animated.Value(fxOn() ? 0 : 1)).current;
  useEffect(() => {
    const hold = Math.min(3200, 1600 + toast.t.length * 25);
    if (!fxOn()) { const t = setTimeout(onDone, hold + 300); return () => clearTimeout(t); }
    const a = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(hold),
      Animated.timing(v, { toValue: 2, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    a.start(({ finished }) => { if (finished) onDone(); });
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const look = TOAST_LOOK[toast.kind];
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[st.toast, { borderColor: look.color, opacity: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1, 2], outputRange: [-10, 0, -6] }) }, { scale: v.interpolate({ inputRange: [0, 1, 2], outputRange: [0.96, 1, 0.98] }) }] }]}>
      <Icon path={look.icon} size={15} color={look.color} />
      <Text style={st.toastTxt} numberOfLines={2}>{toast.t}</Text>
    </Animated.View>
  );
}

/**
 * Retrato de la barra de iniciativa. Quien juega crece con un halo dorado; los que ya han actuado se apagan y los caídos,
 * más. El cambio de turno se anima (escala y opacidad) en vez de saltar.
 */
function TurnFace({ u, now, past, onPress }: { u: Unit; now: boolean; past: boolean; onPress: () => void }) {
  const down = !!u.dead || u.hp <= 0;
  const v = useRef(new Animated.Value(now ? 1 : 0)).current;
  useEffect(() => {
    if (!fxOn()) { v.setValue(now ? 1 : 0); return; }
    Animated.spring(v, { toValue: now ? 1 : 0, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const sz = 30;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Ver la carta de ${u.name}`} hitSlop={4}>
      <Animated.View style={[{ width: sz, height: sz, borderRadius: sz / 2, overflow: 'hidden', borderWidth: now ? 2 : 1, backgroundColor: '#000',
        borderColor: down ? '#555' : now ? UI.sem.active : u.side === 'enemy' ? 'rgba(224,134,111,0.75)' : 'rgba(130,180,230,0.7)',
        opacity: down ? 0.3 : past ? 0.45 : 1, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) }] }, now && st.turnNow]}>
        <FaceImage img={u.img} size={sz - (now ? 4 : 2)} />
      </Animated.View>
    </Pressable>
  );
}

/** Número y carta en miniatura del esquema de la guía del combate. */
const Num = ({ n }: { n: number }) => <View style={st.num}><Text style={st.numTxt}>{n}</Text></View>;
const Mini = ({ n, red, lit }: { n?: number; red?: boolean; lit?: boolean }) => (
  <View style={[st.miniCard, red && { borderColor: '#b5483a' }, lit && { borderColor: C.goldHi, transform: [{ scale: 1.08 }] }]}>{n ? <Num n={n} /> : null}</View>
);

/** Guía del combate, superpuesta: esquema numerado de la pantalla, gestos y reglas básicas. */
function CombatHelp({ onClose }: { onClose: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={[st.helpBg, { paddingTop: ins.top + 16, paddingBottom: ins.bottom + 16 }]}>
        <View style={st.helpPanel}>
          <Text {...heading(1)} style={st.helpTitle}>Cómo funciona el combate</Text>
          <ScrollView style={{ flex: 1 }}>
            {/* Esquema de la pantalla con sus zonas numeradas. */}
            <View style={st.scheme}>
              <View style={st.schemeRow}><Mini red /><Mini red n={1} /><Mini red /></View>
              <View style={st.schemeLine}><View style={st.schemeRule} /><Icon path={mdiSwordCross} size={12} /><View style={st.schemeRule} /></View>
              <View style={st.schemeRow}><Mini lit n={2} /><Mini /></View>
              <View style={st.schemeLog}><Num n={3} /><Text style={st.schemeTxt}>Kaelor · ● ◆ ⇅</Text><Icon path={mdiInformationOutline} size={14} /></View>
              <View style={st.schemeBtns}>
                <View style={st.schemeBtn}><Num n={4} /><Text style={st.schemeTxt}>Atacar</Text></View>
                <View style={st.schemeBtn}><Text style={st.schemeTxt}>Habilidades</Text></View>
                <View style={st.schemeBtn}><Text style={st.schemeTxt}>Objetos</Text></View>
              </View>
              <View style={st.schemeBtns}>
                <View style={st.schemeBtn}><Num n={5} /><Text style={st.schemeTxt}>Esquivar</Text></View>
                <View style={st.schemeBtn}><Text style={st.schemeTxt}>Mover</Text></View>
                <View style={st.schemeBtn}><Text style={st.schemeTxt}>Terminar</Text></View>
              </View>
            </View>
            {ZONAS_COMBATE.map((h, i) => (
              <View key={h.title} style={st.helpRow}>
                <Num n={i + 1} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={st.stripTitle}>{h.title}</Text>
                  <Text style={st.stripTxt}>{h.text}</Text>
                </View>
              </View>
            ))}
            <Text {...heading(2)} style={st.helpSub}>Gestos</Text>
            {GESTOS_COMBATE.map((h, i) => (
              <View key={h.title} style={st.helpRow}>
                <Icon path={[mdiGestureTap, mdiGestureTap, mdiCardsOutline][i]} size={26} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={st.stripTitle}>{h.title}</Text>
                  <Text style={st.stripTxt}>{h.text}</Text>
                </View>
              </View>
            ))}
            <Text {...heading(2)} style={st.helpSub}>Reglas</Text>
            {AYUDA_COMBATE.map(h => (
              <View key={h.title} style={{ marginBottom: 10 }}>
                <Text style={st.stripTitle}>{h.title}</Text>
                <Text style={st.stripTxt}>{h.text}</Text>
              </View>
            ))}
          </ScrollView>
          <Btn label="Cerrar" onPress={onClose} style={{ marginTop: 8 }} />
        </View>
      </View>
    </Modal>
  );
}

/** Pantalla de entrada al combate: título animado, enemigos y tirada de iniciativa de cada uno. */
function EncounterIntro({ cb, onDone }: { cb: ReturnType<typeof useStore.getState>['combat'] & object; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start(); }, [v]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] });
  const order = cb.order.map(k => cb.units.find(u => u.key === k)!).filter(u => !u.dead);
  const foes = cb.units.filter(u => u.side === 'enemy');
  // Con los mismos nombres que las cartas, y los repetidos agrupados («dos enjambres de murciélagos»).
  const foeText = foeList(foes.map(f => f.name));
  // Bando sorprendido, si lo hay: los enemigos (os acercasteis en sigilo) o el grupo (emboscada).
  const surprised = cb.units.find(u => u.initLost != null)?.side;
  // Escritorio: cuadros estrechos, como los avisos.
  const esc = useEscritorio();
  const boxW = esc.on ? Math.min(480, esc.col * 0.88) : '86%';
  // Con terreno o clima especial, primero la ficha del campo de batalla y después la iniciativa.
  const [field, setField] = useState(!!(cb.terrain || cb.weather));
  if (field) return (
    <View style={st.introBg}>
      <Animated.Text style={[st.introTitle, { opacity: v, transform: [{ scale }] }]}>¡Combate!</Animated.Text>
      <FadeIn delay={500}><Text style={st.introSub}>{foeText}</Text></FadeIn>
      <FadeIn delay={700} style={{ width: boxW }}>
        <Panel>
          <Text {...heading(1)} style={st.initTitle}>El campo de batalla</Text>
          <FieldList items={fieldItems(cb)} />
          <Text style={st.fieldNote}>Afecta igual a los dos bandos. Podéis consultarlo tocando la placa junto a la línea de combate.</Text>
          <Btn primary label="Ver iniciativa" onPress={() => setField(false)} style={{ marginTop: 10 }} />
        </Panel>
      </FadeIn>
    </View>
  );
  return (
    <View style={st.introBg}>
      <Animated.Text style={[st.introTitle, { opacity: v, transform: [{ scale }] }]}>¡Combate!</Animated.Text>
      <FadeIn delay={500}><Text style={st.introSub}>{foeText}</Text></FadeIn>
      {cb.goal ? (
        <FadeIn delay={700} style={{ width: boxW, marginBottom: 10 }}>
          {cb.goal.g.img ? <Image source={IMG[cb.goal.g.img]} style={{ width: '100%', height: 170, borderRadius: 6, marginBottom: 6 }} resizeMode="cover" /> : null}
          <View style={st.goalIntro}>
            <Icon path={mdiBullseyeArrow} size={22} color={C.goldHi} />
            <Text style={st.goalIntroTxt}>Objetivo opcional: {cb.goal.g.text}</Text>
          </View>
        </FadeIn>
      ) : null}
      <FadeIn delay={900} style={{ width: boxW }}>
        <Panel>
          <Text {...heading(1)} style={st.initTitle}>Iniciativa</Text>
          {/* Sorpresa (SRD 5.2.1): quien la sufre tira dos d20 y se queda con el peor; el otro se ve apagado. */}
          {surprised ? <Text style={st.initSurprise}>{surprised === 'enemy' ? '¡Los habéis sorprendido! Tiran con desventaja.' : '¡Os han sorprendido! Tiráis con desventaja.'}</Text> : null}
          {order.map((u, i) => {
            const total = Math.floor(u.init);
            const d = u.initD20 ?? total;
            const mod = total - d;
            const col = u.side === 'enemy' ? '#e8796b' : C.goldHi;
            return (
              <View key={u.key} style={st.initRow}>
                {surprised ? (u.initLost != null ? <View style={{ opacity: 0.35, marginRight: 4 }}><MiniDie value={u.initLost} delay={900 + i * 250} size={26} plain color={col} /></View> : <View style={{ width: 30 }} />) : null}
                <MiniDie value={d} delay={900 + i * 250} size={34} plain color={col} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[st.initName, { marginLeft: 0 }, u.side === 'enemy' && { color: '#e8796b' }]}>{i + 1}. {u.name}</Text>
                  {u.initLost != null ? <Text style={st.initTag}>Sorprendido</Text> : null}
                </View>
                <Text style={st.initVal}>{mod >= 0 ? '+' : '−'} {Math.abs(mod)} = {total}</Text>
              </View>
            );
          })}
          <Btn primary label="¡A luchar!" onPress={onDone} style={{ marginTop: 10 }} />
        </Panel>
      </FadeIn>
    </View>
  );
}

/**
 * Cartel de ronda (estilo cartas digitales): la franja se abre desde el centro, el texto entra rápido por la
 * izquierda, frena con un rebote, un destello lo recorre y sale acelerando por la derecha. No bloquea los toques.
 */
function RoundBanner({ round, text, delay = 0, hold = 0, onEnd }: { round?: number; text?: string; delay?: number; hold?: number; onEnd?: () => void }) {
  const { width } = useWindowDimensions();
  const band = useRef(new Animated.Value(0)).current;
  const x = useRef(new Animated.Value(-width)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const [on, setOn] = useState(true);
  useEffect(() => {
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(band, { toValue: 1, duration: 100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(x, { toValue: 0, friction: 9, tension: 180, useNativeDriver: true }),
      Animated.timing(shine, { toValue: 1, duration: 200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(hold),
      Animated.timing(x, { toValue: width, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(band, { toValue: 0, duration: 100, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    anim.start(() => { setOn(false); onEnd?.(); });
    // Por si Android no llega a terminar la animación: el cartel nunca bloquea el combate más de la cuenta.
    const t = setTimeout(() => { setOn(false); onEnd?.(); }, delay + hold + 1200);
    return () => { anim.stop(); clearTimeout(t); };
  }, [band, x, shine, width]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null;
  return (
    <View pointerEvents="none" style={[st.bannerWrap, text ? { height: 96 } : null]}>
      <Animated.View style={[st.bannerBand, { transform: [{ scaleX: band }] }]} />
      <Animated.View style={{ transform: [{ translateX: x }], alignItems: 'center', paddingHorizontal: 16 }}>
        {text ? <Text style={st.endTxt} numberOfLines={2} adjustsFontSizeToFit>{text}</Text> : <Text style={st.bannerTxt}>ASALTO {round}</Text>}
      </Animated.View>
    </View>
  );
}

/**
 * Borde que parpadea alrededor de una carta. Sobre la carta activa, que ya
 * lleva un borde dorado grueso y está algo ampliada, el parpadeo es blanco y
 * queda por fuera para que se note.
 */
function Blink({ onActive }: { onActive?: boolean }) {
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pulse = Animated.sequence([Animated.timing(o, { toValue: 1, duration: 180, useNativeDriver: true }), Animated.timing(o, { toValue: 0.15, duration: 180, useNativeDriver: true })]);
    Animated.sequence([pulse, pulse, pulse, Animated.timing(o, { toValue: 0, duration: 200, useNativeDriver: true })]).start();
  }, [o]);
  return <Animated.View pointerEvents="none" style={[st.blink, onActive && st.blinkActive, { opacity: o }]} />;
}

// Lo que se ve el cartel del final del combate antes de la ventana de victoria o derrota.
const END_MS = 1500;
// Lo que tarda un ataque en llegar: el golpe y su efecto en la carta se ven justo entonces.
const IMPACT = 300;
/** Tras el impacto, lo que tardan la sacudida y la cifra de daño antes de que la carta golpeada cambie de zona. */
const HIT_SETTLE = 350;
type Place = Pick<Unit, 'row' | 'flank' | 'ledge' | 'rear'>;
const SPELL_COLOR: Partial<Record<DmgType, string>> = { fuego: '#ff8a3d', 'frío': '#8fd8ff', radiante: '#ffe08a', fuerza: '#c49bff', necrótico: '#9ad17a', 'trueno': '#d0e4ff', 'relámpago': '#bcd6ff', veneno: '#a6e05a', 'ácido': '#c8e64a', 'psíquico': '#ff8ad8' };

/** Flecha pintada: asta de madera, plumas rojas y punta de acero; con estela clara si hay efectos completos. Ocupa x 0..72 del viewBox. */
function Arrow({ trail }: { trail: boolean }) {
  return (
    <>
      <Defs>
        <LinearGradient id="arS" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#5a3a1e" /><Stop offset="0.4" stopColor="#c9a066" /><Stop offset="1" stopColor="#6a4422" /></LinearGradient>
        <LinearGradient id="arH" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#f2f4f5" /><Stop offset="0.5" stopColor="#b9c0c6" /><Stop offset="0.5" stopColor="#7c848b" /><Stop offset="1" stopColor="#4b5157" /></LinearGradient>
        <LinearGradient id="arF" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#6e1a12" /><Stop offset="1" stopColor="#c4553a" /></LinearGradient>
        <LinearGradient id="arT" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#fff2d0" stopOpacity={0} /><Stop offset="1" stopColor="#fff2d0" stopOpacity={0.55} /></LinearGradient>
      </Defs>
      {trail ? <Path d="M-34 36 L8 34 L8 38 Z" fill="url(#arT)" /> : null}
      <Path d="M3 34.2 L8 35 L8 37 L3 37.8 Z" fill="#2a1a10" />
      <Rect x="7" y="34.9" width="50" height="2.2" rx="1.1" fill="url(#arS)" />
      <Path d="M8 35 L10.5 30.5 Q19 29.8 28 35 Z" fill="url(#arF)" />
      <Path d="M8 37 L10.5 41.5 Q19 42.2 28 37 Z" fill="url(#arF)" opacity={0.85} />
      <Path d="M12.5 31.5 L15 35 M16.5 30.8 L19 35 M20.5 31.2 L23 35 M12.5 40.5 L15 37 M16.5 41.2 L19 37 M20.5 40.8 L23 37" stroke="#2a0c08" strokeWidth={0.6} opacity={0.55} />
      <Rect x="9" y="35.4" width="18" height="1.2" fill="#e8dcc4" />
      <Rect x="27" y="34.6" width="2.2" height="2.8" rx="0.5" fill="#2b1d12" />
      <Rect x="54" y="34.5" width="3" height="3" rx="0.6" fill="#2b1d12" />
      <Path d="M69 36 L56 29.5 L58.5 36 L56 42.5 Z" fill="url(#arH)" stroke="#2f3438" strokeWidth={0.5} />
      <Path d="M68 36 L58.5 36" stroke="#ffffff" strokeWidth={0.6} opacity={0.7} />
    </>
  );
}

/** Flecha o destello mágico que viaja de una carta a otra. */
function Projectile({ x, y, dx, dy, kind, color, t }: { x: number; y: number; dx: number; dy: number; kind: 'arrow' | 'magic'; color: string; t: Animated.Value }) {
  const S = 56;
  const angle = `${(Math.atan2(dy, dx) * 180) / Math.PI}deg`;
  const tx = t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] });
  const ty = t.interpolate({ inputRange: [0, 1], outputRange: [0, dy] });
  if (kind === 'arrow') {
    // Caja el doble de ancha que alta para que quepa la estela; la flecha queda centrada.
    const A = 72;
    return (
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - A, top: y - A / 2, width: A * 2, height: A, transform: [{ translateX: tx }, { translateY: ty }, { rotate: angle }] }}>
        <Svg width={A * 2} height={A} viewBox="-36 0 144 72">
          <Arrow trail={fxFull()} />
        </Svg>
      </Animated.View>
    );
  }
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] });
  // Estela: dos copias tenues que siguen al proyectil un poco por detrás (solo con efectos completos).
  const ghost = (lag: number, o: number) => (
    <Animated.View key={lag} pointerEvents="none" style={{ position: 'absolute', left: x - S / 2, top: y - S / 2, width: S, height: S,
      opacity: t.interpolate({ inputRange: [0, lag, lag + 0.05, 1], outputRange: [0, 0, o, o * 0.6], extrapolate: 'clamp' }),
      transform: [{ translateX: t.interpolate({ inputRange: [0, lag, 1], outputRange: [0, 0, dx * (1 - lag)], extrapolate: 'clamp' }) }, { translateY: t.interpolate({ inputRange: [0, lag, 1], outputRange: [0, 0, dy * (1 - lag)], extrapolate: 'clamp' }) }, { rotate: angle }, { scale: 0.85 }] }}>
      <Svg width={S} height={S} viewBox="0 0 36 36">
        <Circle cx="18" cy="18" r="8" fill={color} />
      </Svg>
    </Animated.View>
  );
  return (
    <>
    {fxFull() ? [ghost(0.12, 0.35), ghost(0.24, 0.18)] : null}
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - S / 2, top: y - S / 2, width: S, height: S, transform: [{ translateX: tx }, { translateY: ty }, { rotate: angle }, { scale }] }}>
      <Svg width={S} height={S} viewBox="0 0 36 36">
        <Circle cx="18" cy="18" r="14" fill={color} opacity={0.25} />
        <Circle cx="18" cy="18" r="9" fill={color} opacity={0.55} />
        <Circle cx="20" cy="18" r="5" fill="#fff" />
      </Svg>
    </Animated.View>
    </>
  );
}

const st = StyleSheet.create({
  rewardRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 6 },
  rewardBox: { width: 92, alignItems: 'center', padding: 4, borderRadius: 6, borderWidth: 1.5, borderColor: 'transparent' },
  rewardSel: { borderColor: C.gold, backgroundColor: 'rgba(0,0,0,0.35)' },
  rewardImg: { width: 64, height: 64 },
  rewardName: { ...TYPE.caption, color: C.text, textAlign: 'center', marginTop: 2 },
  rewardInfo: { borderWidth: 1, borderColor: C.border, borderRadius: 6, padding: 8, marginBottom: 8, backgroundColor: 'rgba(0,0,0,0.35)' },
  rewardHint: { ...TYPE.hint, color: C.textDim, textAlign: 'center', marginTop: 2 },
  toastBox: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 12 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: 360, paddingVertical: 6, paddingHorizontal: 12, borderRadius: UI.radius.pill, borderWidth: 1, backgroundColor: 'rgba(12,9,6,0.92)', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  toastTxt: { ...TYPE.hudLogEmphasis, flexShrink: 1, color: UI.ink.hi },
  turns: { height: GEAR_H, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: UI.line.hair, borderRadius: UI.radius.lg, backgroundColor: UI.surface.glass, paddingHorizontal: 4 },
  roundBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginRight: 2, height: 30, paddingHorizontal: 9 },
  roundSmall: { ...TYPE.roundLabel, color: UI.ink.mid },
  roundNum: { ...TYPE.roundValue, color: C.goldHi },
  turnNow: { shadowColor: UI.sem.active, shadowOpacity: 0.85, shadowRadius: 7, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  menuBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  menuPanel: { position: 'absolute', right: 6, width: 256, overflow: 'hidden', borderWidth: 1, borderColor: UI.line.soft, borderRadius: UI.radius.lg, backgroundColor: UI.surface.raised, paddingVertical: 4, zIndex: 30, elevation: 12, shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12 },
  menuTxt: { ...TYPE.readingEmphasis, color: UI.ink.hi },
  // Zonas del campo: sin paneles; un rótulo pequeño centrado entre dos líneas finas, y la zona se ilumina al mover.
  band: { borderRadius: UI.radius.lg, paddingTop: LABEL_H + 7, paddingBottom: 2, marginVertical: 1, borderWidth: 1, borderColor: 'transparent' },
  side: { alignItems: 'center', marginHorizontal: 2, gap: 4 },
  zoneRule: { width: 22, height: StyleSheet.hairlineWidth, backgroundColor: UI.line.soft },
  zoneRuleLive: { backgroundColor: C.goldHi, width: 30 },
  zoneLive: { borderColor: 'rgba(130,185,240,0.8)', backgroundColor: 'rgba(40,80,130,0.22)', shadowColor: '#6fa8dc', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  zoneOff: { opacity: 0.45 },
  // Zona libre al pulsar Mover: una losa azulada sobre el suelo, como las casillas del grupo.
  ghost: { position: 'absolute', top: 0, bottom: 0, zIndex: 8, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 10 },
  ghostOff: { opacity: 0.55 },
  ghostBand: { borderRadius: UI.radius.lg, borderWidth: 1, borderColor: 'rgba(74,162,255,0.75)', backgroundColor: 'rgba(40,90,150,0.18)' },
  ghostTxt: { ...TYPE.titleLabel, color: C.goldHi },
  ghostSub: { ...TYPE.hudTiny, color: C.text, textAlign: 'center' },
  divider: { height: DIVIDER, width: '100%', maxWidth: 820, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  dividerRule: { flex: 1 },
  dividerLabel: { ...TYPE.divider, position: 'absolute', left: 16, includeFontPadding: false, textShadowColor: '#100b08', textShadowRadius: 4, paddingHorizontal: 4, backgroundColor: 'rgba(20,14,10,0.78)', borderRadius: 2, overflow: 'hidden' },
  zoneDivider: { height: ZONE_DIV, width: '100%', maxWidth: 820, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  zoneDividerLabel: { ...TYPE.dividerCompact, position: 'absolute', left: 16, includeFontPadding: false, textShadowColor: '#100b08', textShadowRadius: 3, paddingHorizontal: 3, backgroundColor: 'rgba(20,14,10,0.7)', borderRadius: 2, overflow: 'hidden' },
  dividerEnemies: { top: 0, color: '#f0bba4' },
  dividerParty: { bottom: 0, color: '#f0dbad' },
  flankLabelBox: { position: 'absolute', top: 0, left: -40, right: -40, alignItems: 'center' },
  flankLabel: { position: 'relative', left: 0, bottom: undefined },
  // Sombra suave bajo cada carta: se separan del fondo sin marcos de más.
  // La sombra la pone la pieza (sombra de contacto en el suelo), no la caja.
  cardWrap: { marginHorizontal: 3, borderRadius: 8 },
  tilt: { borderRadius: 8, transform: [{ perspective: 420 }, { rotateX: '9deg' }], shadowOpacity: 0.55, shadowRadius: 7, shadowOffset: { width: 0, height: 0 } },
  glowEnemy: { shadowColor: '#ff4632' },
  glowParty: { shadowColor: '#4696ff' },
  bandBare: { paddingTop: 6 },
  cat: { height: CAT_H, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  catCol: { alignItems: 'center', gap: 1 },
  catTxt: { ...TYPE.cardName, color: '#f6e7c8', textShadowColor: '#000', textShadowRadius: 3, textAlign: 'center' },
  catInfo: { position: 'absolute', right: 0, top: 0, width: 18, height: 18 },
  handSel: { shadowColor: '#ffb84a', shadowOpacity: 0.85, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  handName: { ...TYPE.cardName, position: 'absolute', left: 6, right: 6, bottom: 9, textAlign: 'center', color: '#efe2c8', textShadowColor: '#000', textShadowRadius: 3 },
  handBadge: { ...TYPE.handBadge, position: 'absolute', left: 0, right: 0, bottom: '30%', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 3 },
  // Franja del turno: quién juega y lo que le queda, el objetivo y lo último que ha pasado.
  info: { paddingHorizontal: 8, paddingVertical: 2, marginVertical: 2, borderWidth: 1, borderColor: UI.line.soft, borderRadius: 5, backgroundColor: 'rgba(10,8,6,0.86)' },
  infoRow: { flexDirection: 'row', alignItems: 'center', minHeight: 22 },
  infoHelp: { width: 23, minHeight: 22, justifyContent: 'center', alignItems: 'center', marginLeft: 4 },
  who: { ...TYPE.smallTitle, flex: 1, color: C.goldHi },
  budgetUsed: { opacity: 0.38 },
  cancel: { minHeight: 28, paddingHorizontal: 10, justifyContent: 'center', borderWidth: 1, borderColor: UI.line.soft, borderRadius: UI.radius.md, backgroundColor: 'rgba(75,55,32,0.6)' },
  cancelTxt: { ...TYPE.hudEmphasis, color: UI.ink.hi },
  lastRow: { flexDirection: 'row', alignItems: 'center', minHeight: 22 },
  lastDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: UI.line.hair },
  logSummary: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 22 },
  lastTxt: { ...TYPE.hudLog, flex: 1 },
  logPanel: { position: 'absolute', left: -1, right: -1, bottom: '100%', marginBottom: 2, backgroundColor: 'rgba(10,8,6,0.96)', borderWidth: 1, borderColor: UI.line.soft, borderRadius: UI.radius.lg, padding: 8, zIndex: 15 },
  logPanelDown: { bottom: undefined, top: '100%', marginBottom: 0, marginTop: 2 },
  logFull: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 34, marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderColor: UI.line.soft },
  logFullTxt: { ...TYPE.hudLogEmphasis, color: UI.ink.hi },
  helpBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 16 },
  helpPanel: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center',  backgroundColor: C.panel, borderColor: C.gold, borderWidth: 1, borderRadius: 8, padding: 14 },
  helpSub: { ...TYPE.sectionTitle, color: C.goldHi, marginTop: 6, marginBottom: 8, borderBottomWidth: 1, borderColor: C.border, paddingBottom: 2 },
  helpRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.goldHi, alignItems: 'center', justifyContent: 'center' },
  numTxt: { ...TYPE.titleLabel, color: '#1a130b' },
  scheme: { backgroundColor: '#0008', borderRadius: 8, padding: 8, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  schemeRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 4 },
  miniCard: { width: 38, height: 54, borderRadius: 4, borderWidth: 2, borderColor: C.border, backgroundColor: '#2a2119', alignItems: 'center', justifyContent: 'center' },
  schemeLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginHorizontal: 30, marginVertical: 2 },
  schemeRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: '#b48b51' },
  schemeLog: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#000a', borderRadius: 4, padding: 4, marginVertical: 2 },
  schemeTxt: { ...TYPE.caption, color: C.text, flex: 1, marginLeft: 4 },
  schemeBtns: { flexDirection: 'row', gap: 4, marginTop: 6 },
  schemeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.gold, borderRadius: 4, padding: 4 },
  helpTitle: { ...TYPE.modalTitle, color: C.goldHi, textAlign: 'center', marginBottom: 10 },
  fieldPlaque: { position: 'absolute', right: 8, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  fieldChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(18,14,10,0.86)', borderWidth: 1, borderColor: '#a8864d' },
  fieldChipTxt: { ...TYPE.captionEmphasis, color: '#f0e2c2', includeFontPadding: false },
  fieldRow: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  fieldRowSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(168,134,77,0.5)' },
  fieldHead: { ...TYPE.smallTitle, fontSize: 17, lineHeight: 22, color: C.goldHi, marginBottom: 2 },
  fieldTxt: { ...TYPE.reading, color: C.text },
  fieldNote: { ...TYPE.hint, color: C.textDim, marginTop: 4 },
  introBg: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center' },
  introTitle: { ...TYPE.combatIntro, color: C.damage, textShadowColor: '#000', textShadowRadius: 12 },
  introSub: { ...TYPE.narrativeItalic, color: C.text, textAlign: 'center', marginTop: 4, marginBottom: 16, paddingHorizontal: 20 },
  initTitle: { ...TYPE.modalTitle, color: C.goldHi, textAlign: 'center', marginBottom: 6 },
  initRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, borderBottomWidth: 1, borderColor: '#ffffff12' },
  initName: { ...TYPE.bodyEmphasis, color: C.text, flex: 1, marginLeft: 8 },
  initVal: { ...TYPE.body, color: C.textDim },
  initSurprise: { ...TYPE.reading, color: C.text, textAlign: 'center', marginBottom: 6 },
  initTag: { ...TYPE.caption, color: C.textDim },
  btn: { width: '31.5%' },
  // Botones fijos en una sola fila (el autor 2026-11-20).
  fixedRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, marginTop: 3, gap: 6 },
  hand: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 4, paddingHorizontal: 4, paddingTop: 6 },
  fixedBtn: { flex: 1, flexBasis: 0, minWidth: 0, marginHorizontal: 0, marginVertical: 0 },
  devText: { ...TYPE.microTitle, color: C.textDim },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  emptyRow: { height: EMPTY_ROW, paddingTop: 0, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  emptyRowTxt: { ...TYPE.microTitle, color: UI.ink.low },
  confirmBg: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  // Tutorial: lo que se explica brilla en dorado y el bocadillo flota sobre el campo.
  tutoLit: { borderWidth: 1, borderColor: C.goldHi, borderRadius: 8, shadowColor: C.goldHi, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  tuto: { position: 'absolute', left: 10, right: 10, zIndex: 20, backgroundColor: '#1b140d', overflow: 'hidden', borderWidth: 1, borderColor: C.goldHi, borderRadius: 10, padding: 10 },
  budget: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 12, height: 50 },
  budgetItem: { alignItems: 'center', gap: 1 },
  budgetTxt: { ...TYPE.hudTiny, color: UI.ink.mid },
  budgetTxtUsed: { color: UI.ink.low, textDecorationLine: 'line-through' },
  actionGrid: { flexGrow: 1, alignContent: 'center', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 5, paddingHorizontal: 2, paddingVertical: 3 },
  gridBtn: { width: '49.4%', flexGrow: 0, flexShrink: 0, minWidth: 0, marginHorizontal: 0, marginVertical: 0 },
  goal: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 22 },
  moveInfo: { gap: 2, paddingVertical: 2 },
  moveInfoTxt: { ...TYPE.hudText, color: C.text },
  moveInfoName: { ...TYPE.inlineEmphasis, color: C.goldHi },
  goalTxt: { ...TYPE.hudLogEmphasis, flex: 1, color: C.goldHi },
  goalIntro: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#000a', borderColor: C.gold, borderWidth: 1, borderRadius: 6, padding: 8 },
  goalIntroTxt: { ...TYPE.readingEmphasis, flex: 1, color: C.goldHi },
  logLine: { ...TYPE.hudLog, color: C.text },
  actions: { backgroundColor: 'rgba(10,9,7,0.94)', overflow: 'hidden', paddingTop: 6, paddingHorizontal: 6, borderTopWidth: 1, borderColor: UI.line.hair },
  btns: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  actionFamily: { borderWidth: 1, borderColor: '#6e5431', borderRadius: 3, padding: 2, marginBottom: 2 },
  // Atacar, Habilidades y Objetos en una sola fila; sin objetos, las otras dos se reparten la fila (el autor 2026-11-13).
  categoryRow: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginBottom: 3 },
  categoryOrnate: { flex: 1, flexBasis: 0, minWidth: 0, marginHorizontal: 0, marginVertical: 0 },
  scrollerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 0, borderTopWidth: 1, borderColor: '#5f4a2d', paddingTop: 2 },
  arrowSlot: { width: 20, alignItems: 'center', justifyContent: 'center' },
  scrollArrow: { ...TYPE.symbol, color: C.goldHi },
  categoryButton: { flexGrow: 1, flexBasis: '46%', minHeight: 40, paddingHorizontal: 6, flexDirection: 'row', gap: 6, borderWidth: 1, borderColor: C.border, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(75,55,32,0.85)' },
  categorySelected: { borderColor: C.goldHi, backgroundColor: 'rgba(110,80,35,0.45)' },
  categoryText: { ...TYPE.hudEmphasis, color: C.text, textAlign: 'center' },
  categorySingle: { backgroundColor: 'rgba(50,39,24,0.92)', borderColor: C.gold },
  actionScroller: { maxHeight: 48, flex: 1 },
  actionChoices: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  wait: { ...TYPE.subtitle, color: C.textDim, textAlign: 'center', paddingVertical: 14 },
  strip: { position: 'absolute', left: 6, right: 6, backgroundColor: 'rgba(18,15,12,0.98)', overflow: 'hidden', borderColor: UI.line.soft, borderWidth: 1, borderRadius: UI.radius.lg, padding: 10 },
  stripTitle: { ...TYPE.sectionTitle, color: C.goldHi },
  stripImg: { width: 40, height: 40 },
  blink: { position: 'absolute', left: -3, right: -3, top: -3, bottom: -3, borderRadius: 10, borderWidth: 3, borderColor: C.goldHi, zIndex: 3 },
  blinkActive: { left: -7, right: -7, top: -7, bottom: -7, borderRadius: 12, borderColor: '#ffffff', zIndex: 6 },
  stripCost: { ...TYPE.hudText, color: C.textDim },
  stripHead: { ...TYPE.captionEmphasis, color: C.goldHi, marginTop: 2 },
  odds: { marginTop: 6, marginBottom: 4, paddingVertical: 6, paddingHorizontal: 8, borderWidth: 1, borderColor: C.gold, borderRadius: 6, backgroundColor: 'rgba(201,162,74,0.14)' },
  oddsTitle: { ...TYPE.captionEmphasis, color: C.goldHi, marginBottom: 2 },
  oddsRow: { ...TYPE.reading, color: C.text },
  oddsPct: { ...TYPE.statTitle, color: C.goldHi },
  oddsWhy: { ...TYPE.hudText, color: C.textDim },
  stripTxt: { ...TYPE.reading, color: C.text, marginTop: 2 },
  stripAsk: { ...TYPE.subtitle, color: C.goldHi, marginTop: 4 },
  stripOff: { ...TYPE.readingEmphasis, color: '#e8796b', marginTop: 4 },
  stripBtns: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6, marginTop: 6 },
  stripClose: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderWidth: 1, borderColor: UI.line.soft, borderRadius: UI.radius.md },
  stripCloseTxt: { ...TYPE.captionEmphasis, color: UI.ink.hi },
  bannerWrap: { position: 'absolute', left: 0, right: 0, top: '38%', height: 74, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bannerBand: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.72)', borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.gold },
  endTxt: { ...TYPE.combatResult, color: '#fff', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 8 },
  bannerTxt: { ...TYPE.combatRound, color: '#fff', textShadowColor: '#000', textShadowRadius: 8 },
  shine: { position: 'absolute', top: 4, bottom: 4, width: 26, backgroundColor: 'rgba(255,240,200,0.45)' },
});

/** Barra de experiencia del héroe hasta el siguiente nivel (o el tope de la aventura). */
function XpBar({ xp, level, cap, wait }: { xp: number; level: number; cap: number; wait?: string }) {
  const top = level >= cap || level >= XP_LEVELS.length;
  const from = XP_LEVELS[level - 1], to = XP_LEVELS[level] ?? from;
  const pct = top ? 1 : Math.max(0, Math.min(1, (xp - from) / (to - from)));
  // Con la barra llena se sube al llegar a la zona del nivel (el autor 2026-12-22).
  const ready = !top && wait && xp >= to;
  return (
    <View style={xb.box}>
      <Text style={xb.txt}>{top ? `Nivel ${level}: el máximo en esta aventura` : ready ? `Barra llena: nivel ${level + 1} al llegar a «${wait}»` : `${xp} / ${to} PX para el nivel ${level + 1}`}</Text>
      <View style={xb.bar}><View style={[xb.fill, { width: `${pct * 100}%` }]} /></View>
    </View>
  );
}
const xb = StyleSheet.create({
  box: { marginBottom: 10 },
  txt: { ...TYPE.hudText, color: C.text, textAlign: 'center', marginBottom: 4 },
  bar: { height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  fill: { height: '100%', backgroundColor: UI.sem.heal },
});

/**
 * Recompensa del guardián (el autor 2026-12-23): los objetos enteros, sin recortar; al tocar uno se ve su ficha
 * completa, como en el inventario, y desde ahí se elige.
 */
function RewardPick({ ids, party, onPick }: { ids: string[]; party: Char[]; onPick: (id: string) => void }) {
  const [look, setLook] = useState<string>();
  return (
    <View>
      <View style={st.rewardRow}>
        {ids.map(id => (
          <Pressable key={id} onPress={() => setLook(x => (x === id ? undefined : id))} accessibilityRole="button" accessibilityLabel={`Ver ${ITEMS[id].name}`} style={[st.rewardBox, look === id && st.rewardSel]}>
            <Image source={IMG[ITEMS[id].img as ImgKey]} style={st.rewardImg} resizeMode="contain" />
            <Text style={st.rewardName}>{ITEMS[id].name}</Text>
          </Pressable>
        ))}
      </View>
      {look ? <>
        <View style={st.rewardInfo}><FichaObjeto id={look} party={party} /></View>
        <Btn primary label={`Elegir: ${ITEMS[look].name}`} onPress={() => onPick(look)} />
      </> : <Text style={st.rewardHint}>Toca un objeto para ver qué hace y elegirlo.</Text>}
    </View>
  );
}
