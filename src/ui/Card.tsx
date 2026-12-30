import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { IMG, ImgKey } from '../assets';
import { C, F, UI, TYPE, TYPE_FIT } from '../theme';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Bar, Btn, Crop, Icon, heading } from './kit';
import { mdiBagPersonalOutline, mdiCardAccountDetailsOutline, mdiCheck, mdiChevronDown, mdiChevronUp, mdiStarShooting } from '@mdi/js';
import { PopIn, Portrait } from './Overlays';
import { FichaObjeto } from './FichaObjeto';
import { FACE } from '../data/caras';
import type { FxKind } from '../engine/combat';
import { ABIL_NAME, ABIL_SHORT, Ability, CLASSES, DmgType, ITEMS, MONSTERS, SKILLS, SPECIES, Skill, prof } from '../data/srd';
import { usableOutside } from '../engine/dungeon';
import { Char, Item, LEVEL_FEATURES, MAX_ITEMS, compareItem, divinityLeft, luckLeft, subclassOf, equipState, keeps, abilMod, armorClass, passivePerception, saveBonus, score, skillBonus, skillProf, spellAttack, spellDc } from '../engine/rules';
import { XP_LEVELS } from '../data/srd';
import { StateOrb, StateTag, STATES } from './estados';
import { ElementFx, FlashFx, GOOD_STATES, HealFx, ImpactFx, ShardsFx, StateFx, elementOf } from './efectos';
import { DUR, EASE, fxFull, fxOn, useFxMode } from './movimiento';
import { Destello, VfxSheet, sheetFor } from './Destello';
import { slotsAt } from '../engine/rules';
import { getCardView, setCardView } from '../storage';

/** Alto de la carta del campo respecto a su ancho (ficha con la cara en primer plano). */
export const FIELD_RATIO = 1.25;

export interface CardInfo {
  name: string;
  img: ImgKey;
  hp: number;
  maxHp: number;
  ac: number;
  temp?: number;
  /** Muerto de verdad (tres salvaciones fallidas o derrotado): la carta lo dice en vez de "CAÍDO". */
  dead?: boolean;
  /** Espacios de conjuro que quedan y los máximos (nivel 1 y nivel 2). */
  slots?: { have: number[]; max: number[] };
  /** Estados con su esfera (abajo de la carta). */
  states?: StateTag[];
  /** Clase del personaje: su medallón sale en la carta para reconocerlo de un vistazo. */
  cls?: Char['cls'];
  /** En el campo: marco pintado rojo (enemigo) o azul (grupo), con franja para el nombre y otra para las cifras. */
  frame?: 'enemy' | 'party';
}

// Grietas de la carta rota (coordenadas en una carta de 100x150).
const CRACKS = [
  'M50 70 L38 52 L42 38 L30 18 L34 4', 'M50 70 L66 58 L72 40 L88 30 L97 12', 'M50 70 L58 88 L52 104 L64 124 L60 146',
  'M50 70 L34 80 L22 76 L10 92 L2 90', 'M50 70 L72 82 L86 104 L98 108', 'M50 70 L44 94 L30 110 L26 134', 'M42 38 L56 30', 'M58 88 L74 96',
];

const FX_IMG: Record<FxKind, ImgKey> = { hit: 'golpe_fisico', magic: 'hechizo_arcano', crit: 'impacto_critico', heal: 'curacion' };

// Efectos ya vistos por carta: al cambiar de fila la carta se vuelve a montar y no debe repetir el golpe anterior.
const PLAYED = new Map<string, number>();
export const resetFx = () => PLAYED.clear();

/**
 * Carta: ilustración bajo el marco, nombre en la franja de arriba y PG/CA en la de abajo.
 * Los personajes se ven de la cabeza a la cintura; con full, la ilustración entera.
 */
export function Card({ info, width, active, target, help, support, tagColor, dim, onPress, onLongPress, tag, fx, fxKey, fxDelay = 0, full, onBroken, pop, intent, minTouchSize = 0, selecting, interactionHint, miss, boss, note }: {
  /** Un ataque contra esta carta acaba de fallar: se aparta y sale «Fallo». */
  miss?: number;
  /** Maestría de arma que acaba de aplicarse: sale su rótulo en dorado («Derribado», «Empujado»…). */
  note?: { id: number; t: string };
  /** Jefe: al romperse, más esquirlas y una onda. */
  boss?: boolean;
  info: CardInfo; width: number; active?: boolean; target?: boolean; dim?: boolean; tag?: string; fxDelay?: number; fxKey?: string;
  /** Objetivo de una curación: borde verde en vez de rojo. */
  help?: boolean;
  /** Objetivo de otra ayuda (vigilar, pociones de resistencia…): borde azul. */
  support?: boolean;
  /** Color de la etiqueta (verde con ventaja, rojo con desventaja). */
  tagColor?: string;
  onPress?: () => void; onLongPress?: () => void; fx?: { id: number; kind: FxKind; type?: DmgType }; full?: boolean;
  /** Cifra del daño o la curación que acaba de recibir: aparece un momento y se va. */
  pop?: { id: number; n: number; kind: 'dmg' | 'heal' | 'crit' };
  /** Lo que prepara un enemigo: icono de la acción y retratos de a quién apunta. */
  intent?: { icon: string; faces: ImgKey[] };
  minTouchSize?: number; selecting?: boolean; interactionHint?: string;
  /** Si se pasa, la carta se agrieta, se rompe y avisa al terminar (enemigo derrotado). */
  onBroken?: () => void;
}) {
  const w = width;
  // En el campo (con filo de bando) la carta es más baja, como una ficha: cara en primer plano (maqueta v4, 2026-12-09).
  const framed = !full && !!info.frame;
  // Cartas del campo casi rectas: esquina mínima (el autor 2026-12-29). La ampliada y las demás conservan la suya.
  const R = framed ? 2 : 8;
  const h = w * (framed ? FIELD_RATIO : 1.5);
  // En la carta ampliada (full) los textos e iconos pueden llegar al doble de tamaño.
  const grow = full ? 2 : 1;
  const fs = Math.max(TYPE_FIT.cardMin, Math.min(TYPE_FIT.cardMax * grow, w * 0.11));
  // En combate los PG cambian cuando llega el golpe (fxDelay), no antes: primero se ve el dado y luego baja la vida.
  const [hpLate, setHpLate] = useState(info.hp);
  useEffect(() => {
    if (!fxDelay) return;
    const t = setTimeout(() => setHpLate(info.hp), fxDelay);
    return () => clearTimeout(t);
  }, [info.hp]); // eslint-disable-line react-hooks/exhaustive-deps
  const hp = fxDelay ? hpLate : info.hp;
  const down = hp <= 0;
  // Hueco de la ilustración. Ampliada, medido sobre el marco v3 (512x768): entra un poco bajo el borde.
  // En el campo la carta no lleva marco, solo un filo gris fino, y la ilustración llega al borde (2026-12-09).
  const medal = Math.max(12, Math.min(36 * grow, w * 0.26));
  const fieldStatH = Math.max(h * 0.19, 13);
  // Los espacios de conjuro van en la misma línea que PG y CA, entre los dos (el autor 2026-12-21).
  const FRAMED_PLATE = fieldStatH;
  const orb = Math.max(12, Math.min(30 * grow, w * 0.2));
  const person = !!FACE[info.img] && !['corazon_hueco', 'dragon_blanco_joven'].includes(info.img);
  // Tamaño del nombre calculado (adjustsFontSizeToFit hacía temblar los nombres de cartas vecinas). Si en una línea
  // quedaría demasiado pequeño («Rata de las profundidades 2»), va en dos líneas con letra mayor (segunda fase, 2026-11-30).
  // Con filo de bando el nombre va en su franja de arriba, junto al medallón de la clase.
  const stripMedal = framed && info.cls ? Math.max(10, h * 0.1) : 0;
  // Con medallón, el nombre ocupa todo el hueco a su derecha (antes reservaba otro igual al otro lado).
  const nameRoom = framed ? w * 0.9 - stripMedal - 4 : w * 0.88;
  const nameCap = Math.min(full ? fs * 0.62 : framed ? fs * 0.85 : fs * 1.05, framed ? h * 0.085 : h * 0.08);
  const oneFs = Math.min(nameCap, nameRoom / nameEm(info.name));
  const halves = splitName(info.name);
  const twoFs = halves ? Math.min(nameCap * 0.92, nameRoom / Math.max(nameEm(halves[0]), nameEm(halves[1]))) : 0;
  // Una sola línea siempre que la letra no quede demasiado pequeña (el autor 2026-12-21: «Hermano Edmund» en una línea).
  const twoLines = !full && !!halves && oneFs < nameCap * 0.8 && twoFs > oneFs * 1.15;
  const nameFs = twoLines ? twoFs : oneFs;
  const nameLines = twoLines ? 2 : 1;
  const stripH = framed ? Math.max(h * 0.13, nameLines === 2 ? nameFs * 2.3 + 2 : nameFs * TYPE_FIT.cardNameSingle) : 0;
  const ax = full ? w * 0.03 : 0, ay = full ? h * 0.013 : framed ? stripH : 0;
  const aw = full ? w * 0.94 : w, ah = full ? h * 0.974 : framed ? h - stripH - FRAMED_PLATE : h;
  // Franja de PG y CA dentro de la ilustración, abajo, sobre un degradado (como el nombre arriba): así los números
  // nunca tocan el borde de la carta. Con filo de bando, en su propia franja oscura.
  const plateH = framed ? FRAMED_PLATE : fs * 1.7, plateTop = framed ? h - FRAMED_PLATE : h * 0.975 - plateH;
  // Cifras (PG y CA): letra sans de interfaz, algo menor que la de título para que quepa «28/28».
  const numFs = Math.max(TYPE_FIT.cardStatMin, fs * 0.88);
  const statIconSize = framed ? Math.min(fs * 1.1, w * 0.115) : fs * 1.1;
  const statTextSize = { fontSize: numFs, lineHeight: numFs * TYPE_FIT.cardStatLine, height: numFs * TYPE_FIT.cardStatLine };
  const anim = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const turnGlow = useRef(new Animated.Value(0)).current;
  const fxm = useFxMode();
  useEffect(() => {
    if (!active) { turnGlow.stopAnimation(); turnGlow.setValue(0); return; }
    // Con efectos reducidos el borde se queda encendido, sin latir.
    if (fxm !== 'full') { turnGlow.setValue(1); return; }
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(turnGlow, { toValue: 1, duration: 850, easing: EASE.inOut, useNativeDriver: true }),
      Animated.timing(turnGlow, { toValue: 0, duration: 850, easing: EASE.inOut, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [active, fxm]); // eslint-disable-line react-hooks/exhaustive-deps
  const aiming = (target || help || support) && !down;
  const targetColor = target ? '#ffb095' : help ? '#a9e7ae' : support ? '#a7d6ff' : undefined;
  const aimGlow = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!aiming || fxm !== 'full') { aimGlow.setValue(1); return; }
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(aimGlow, { toValue: 0.35, duration: 650, easing: EASE.inOut, useNativeDriver: true }),
      Animated.timing(aimGlow, { toValue: 1, duration: 650, easing: EASE.inOut, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [aiming, fxm]); // eslint-disable-line react-hooks/exhaustive-deps
  // Los objetivos válidos se elevan apenas (la carta del turno la amplía Pieza). El cambio se anima en vez de saltar.
  const liftTo = active ? 1 : (target || help || support) && !down ? 1.025 : 1;
  const lift = useRef(new Animated.Value(liftTo)).current;
  useEffect(() => {
    if (!fxOn()) { lift.setValue(liftTo); return; }
    const a = Animated.spring(lift, { toValue: liftTo, friction: 7, tension: 140, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [liftTo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Animación por fotogramas (Effekseer y RPG VFX Pack) de la magia, la curación y los críticos.
  const [sprite, setSprite] = useState<{ id: number; sheet: VfxSheet }>();
  useEffect(() => {
    if (!fx) return;
    if (fxKey) { if (PLAYED.get(fxKey) === fx.id) return; PLAYED.set(fxKey, fx.id); }
    const sheet = fxFull() ? sheetFor(fx.kind, fx.type) : undefined;
    setSprite(sheet ? { id: fx.id, sheet } : undefined);
    anim.setValue(0);
    // Los daños mágicos con efecto propio duran algo más para que se aprecien.
    Animated.timing(anim, { toValue: 1, duration: elementOf(fx.type) && fxOn() ? 950 : 700, delay: fxDelay, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    if (fx.kind !== 'heal' && fxFull()) {
      // Los golpes fuertes (crítico o un cuarto de la vida de una vez) sacuden algo más, siempre en menos de un tercio de segundo.
      shake.setValue(0);
      const steps = isStrong(fx, pop, info.maxHp) ? [10, -9, 6, -4, 2, 0] : [6, -6, 4, -3, 0];
      Animated.sequence([Animated.delay(fxDelay), ...steps.map(v => Animated.timing(shake, { toValue: v * Math.min(1.4, w / 80), duration: 48, useNativeDriver: true }))]).start();
    }
  }, [fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ataque fallado: la carta se aparta un instante y sale «Fallo» en gris.
  const missV = useRef(new Animated.Value(0)).current;
  const [missShown, setMissShown] = useState<number>();
  useEffect(() => {
    if (!miss) return;
    if (fxKey) { if (PLAYED.get(`${fxKey}:miss`) === miss) return; PLAYED.set(`${fxKey}:miss`, miss); }
    setMissShown(miss);
    missV.setValue(0);
    Animated.timing(missV, { toValue: 1, duration: 900, delay: fxDelay, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    const t = setTimeout(() => setMissShown(undefined), fxDelay + 950);
    return () => clearTimeout(t);
  }, [miss]); // eslint-disable-line react-hooks/exhaustive-deps
  // Maestría aplicada: rótulo dorado que sube y se desvanece, algo más lento que «Fallo» para que dé tiempo a leerlo.
  const noteV = useRef(new Animated.Value(0)).current;
  const [noteShown, setNoteShown] = useState<string>();
  useEffect(() => {
    if (!note) return;
    if (fxKey) { if (PLAYED.get(`${fxKey}:note`) === note.id) return; PLAYED.set(`${fxKey}:note`, note.id); }
    setNoteShown(note.t);
    noteV.setValue(0);
    Animated.timing(noteV, { toValue: 1, duration: 1400, delay: fxDelay, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    const t = setTimeout(() => setNoteShown(undefined), fxDelay + 1450);
    return () => clearTimeout(t);
  }, [note?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dodgeX = missV.interpolate({ inputRange: [0, 0.12, 0.35, 1], outputRange: [0, -w * 0.09, 0, 0], extrapolate: 'clamp' });
  // Estados que llegan o se van: los nuevos aparecen con un aro (dorado si ayudan) y los que se van se desvanecen.
  const stateKeys = (info.states ?? []).map(t => t.key).join(',');
  const prevStates = useRef(info.states ?? []);
  const stV = useRef(new Animated.Value(0)).current;
  const [stFx, setStFx] = useState<{ n: number; good: boolean }>();
  const [leaving, setLeaving] = useState<StateTag[]>([]);
  const [arrived, setArrived] = useState<string[]>([]);
  useEffect(() => {
    const before = prevStates.current, now = info.states ?? [];
    prevStates.current = now;
    if (!fxOn()) return;
    const added = now.filter(t => !before.some(b => b.key === t.key));
    const gone = before.filter(b => !now.some(t => t.key === b.key) && b.key !== 'death');
    if (added.length) {
      setArrived(added.map(t => t.key));
      setStFx(f => ({ n: (f?.n ?? 0) + 1, good: added.every(t => GOOD_STATES.has(t.key)) }));
      stV.setValue(0);
      // El estado que deja un golpe (Derribar, Debilitar…) aparece cuando llega el golpe, no antes.
      Animated.timing(stV, { toValue: 1, duration: DUR.state * 2, delay: fxDelay, easing: EASE.out, useNativeDriver: true }).start();
    }
    if (gone.length) setLeaving(gone);
    const t = setTimeout(() => { setLeaving([]); setArrived([]); }, fxDelay + DUR.state * 2);
    return () => clearTimeout(t);
  }, [stateKeys]); // eslint-disable-line react-hooks/exhaustive-deps
  // Caer o morir oscurece la carta poco a poco, no de golpe.
  const downV = useRef(new Animated.Value(down ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(downV, { toValue: down ? 1 : 0, duration: fxOn() ? 450 : 0, easing: EASE.out, useNativeDriver: true }).start();
  }, [down]); // eslint-disable-line react-hooks/exhaustive-deps
  const popV = useRef(new Animated.Value(0)).current;
  // Sin cifra al montar: al cambiar de fila la carta se vuelve a montar y no debe repetir la del turno anterior.
  const [popShown, setPopShown] = useState<typeof pop>();
  useEffect(() => {
    if (!pop) return;
    if (fxKey) { if (PLAYED.get(`${fxKey}:pop`) === pop.id) return; PLAYED.set(`${fxKey}:pop`, pop.id); }
    setPopShown(pop);
    popV.setValue(0);
    Animated.sequence([
      Animated.delay(fxDelay),
      Animated.spring(popV, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }),
      ...(pop.kind === 'crit' ? [Animated.timing(popV, { toValue: 1.15, duration: 140, useNativeDriver: true }), Animated.timing(popV, { toValue: 1, duration: 160, useNativeDriver: true })] : []),
      Animated.delay(900),
      Animated.timing(popV, { toValue: 2, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => setPopShown(undefined), fxDelay + 1900);
    return () => clearTimeout(t);
  }, [pop?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const crack = useRef(new Animated.Value(0)).current;
  const breaking = !!onBroken;
  useEffect(() => {
    if (!onBroken) return;
    Animated.sequence([
      Animated.delay(Math.max(500, fxDelay + 200)),
      Animated.timing(crack, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(crack, { toValue: 2, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => onBroken());
  }, [breaking]); // eslint-disable-line react-hooks/exhaustive-deps
  const fxScale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.25] });
  const fxOpacity = anim.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 1, 0.9, 0] });
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={350} style={minTouchSize ? { width: Math.max(w, minTouchSize), height: Math.max(h, minTouchSize), alignItems: 'center', justifyContent: 'center' } : undefined} accessibilityHint={selecting ? target || help || support ? 'Objetivo válido: toca para seleccionarlo.' : 'No es un objetivo válido para esta acción.' : interactionHint ?? 'Toca para ver la ficha.'} accessibilityLabel={`${info.name}, ${info.hp} de ${info.maxHp} puntos de golpe, CA ${info.ac}${selecting && (target || help || support) ? ', objetivo válido' : ''}`}>
      <View style={{ width: w, height: h }}>
      {/* Halo del turno: aros dorados difuminados alrededor de la carta, que crecen y se apagan con la respiración. */}
      {active ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { opacity: turnGlow.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }), transform: [{ scale: lift }] }]}>
        {[3, 6, 9].map((d, i) => <View key={d} style={{ position: 'absolute', left: -d, top: -d, right: -d, bottom: -d, borderRadius: R + d, borderWidth: 2, borderColor: `rgba(241,201,122,${[0.32, 0.16, 0.07][i]})` }} />)}
      </Animated.View> : null}
      {/* Objetivo elegible: el contorno de su color late despacio por fuera de la carta. */}
      {(target || help || support) && !down ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { opacity: aimGlow, transform: [{ scale: lift }] }]}>
        <View style={{ position: 'absolute', left: -3, top: -3, right: -3, bottom: -3, borderRadius: R + 3, borderWidth: 2.5, borderColor: target ? 'rgba(224,83,63,0.45)' : help ? 'rgba(95,191,114,0.45)' : 'rgba(111,168,220,0.45)' }} />
      </Animated.View> : null}
      {framed && selecting && targetColor ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { zIndex: 5, transform: [{ scale: lift }] }]}>
          <Svg width={w} height={h}>
            <Path
              d={`
                M2 12 V2 H12
                M${w - 12} 2 H${w - 2} V12
                M2 ${h - 12} V${h - 2} H12
                M${w - 12} ${h - 2} H${w - 2} V${h - 12}
              `}
              fill="none"
              stroke={targetColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      ) : null}
      <Animated.View style={[st.card, { borderRadius: R, width: w, height: h, transform: [{ translateX: Animated.add(shake, dodgeX) }, { scale: lift }] }, (dim || down) && !breaking && { opacity: info.dead ? 0.45 : down ? 0.62 : 0.45 },
        breaking && { opacity: crack.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1, 0] }), transform: [{ scale: crack.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [1, 1, 1.04, 0.8] }) }, { rotate: crack.interpolate({ inputRange: [0, 1, 2], outputRange: ['0deg', '0deg', '8deg'] }) }] }]}>
        {/* Turno activo: un filo dorado fino que respira; el halo va por fuera de la carta y no tapa la ilustración. */}
        {active ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { borderRadius: R, borderWidth: 1, borderColor: UI.sem.active, opacity: turnGlow.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }), zIndex: 3 }]} /> : null}
        <View style={{ position: 'absolute', left: ax, top: ay }}>
          {person
            ? <Crop img={info.img} w={aw} h={ah} zoom={full ? (aw * 1.5) / ah : framed ? 2.1 : 1.85} fy={full ? 0.1 : framed ? 0.2 : 0.26} topShare={0.25} />
            : <Crop img={info.img} w={aw} h={ah} zoom={(aw * 1.5) / ah} fy={0.15} topShare={0.25} />}
        </View>
        {full ? <Image source={IMG.marco_carta_v3} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} resizeMode="stretch" /> : null}
        {framed ? <View pointerEvents="none" style={[st.strip, { top: 0, height: stripH }]} /> : null}
        {/* Sin línea bajo el nombre: la franja se funde en la ilustración con un degradado a su negro. */}
        {framed ? <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, top: stripH - 0.5 }} width={w} height={stripH * 0.7}>
          <Defs><LinearGradient id="stripFade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#13100c" stopOpacity={1} /><Stop offset="0.45" stopColor="#13100c" stopOpacity={0.55} /><Stop offset="1" stopColor="#13100c" stopOpacity={0} /></LinearGradient></Defs>
          <Rect width={w} height={stripH * 0.7} fill="url(#stripFade)" />
        </Svg> : null}
        {framed ? <View pointerEvents="none" style={[st.strip, st.statsPlate, { height: FRAMED_PLATE }]} /> : null}
        {/* Nombre sobre una franja translúcida encima de la ilustración. */}
        {framed ? null : <Svg pointerEvents="none" style={{ position: 'absolute', left: ax, top: ay }} width={aw} height={nameFs * (1.2 * nameLines + 1.2)}>
          <Defs><LinearGradient id="nameG" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#0a0806" stopOpacity={0.88} /><Stop offset="0.6" stopColor="#0a0806" stopOpacity={0.6} /><Stop offset="1" stopColor="#0a0806" stopOpacity={0} /></LinearGradient></Defs>
          <Rect width={aw} height={nameFs * (1.2 * nameLines + 1.2)} fill="url(#nameG)" />
        </Svg>}
        <View style={[st.nameBand, framed ? { top: 0, height: stripH, left: w * 0.05 + stripMedal + 2, right: w * 0.05 } : { top: ay + h * 0.004, height: nameFs * (nameLines === 2 ? 2.3 : 1.5), left: ax, width: aw }]}>
          <Text style={[st.name, { fontSize: nameFs, lineHeight: nameFs * (nameLines === 2 ? TYPE_FIT.cardNameDouble : TYPE_FIT.cardNameSingle) }]} numberOfLines={nameLines}>{twoLines ? `${halves![0]}\n${halves![1]}` : info.name}</Text>
        </View>
        {/* Medallón de la clase: arriba a la izquierda, bajo el nombre, para saber de un vistazo quién es quién. */}
        {info.cls && framed ? (
          <View pointerEvents="none" style={[st.medal, { left: w * 0.04, top: (stripH - stripMedal) / 2, width: stripMedal, height: stripMedal, borderRadius: stripMedal / 2 }]}>
            <Image source={IMG[`medalla_${info.cls}` as ImgKey]} style={{ width: stripMedal, height: stripMedal }} accessibilityIgnoresInvertColors />
          </View>
        ) : info.cls ? (
          <View pointerEvents="none" style={[st.medal, { left: ax + w * 0.035, top: ay + nameFs * (nameLines === 2 ? 2.4 : 1.6), width: medal, height: medal, borderRadius: medal / 2 }]}>
            <Image source={IMG[`medalla_${info.cls}` as ImgKey]} style={{ width: medal, height: medal }} accessibilityIgnoresInvertColors />
          </View>
        ) : null}
        {framed ? null : <Svg pointerEvents="none" style={{ position: 'absolute', left: ax, top: plateTop - plateH * 0.6 }} width={aw} height={plateH * 1.6}>
          <Defs><LinearGradient id="plate" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#0a0806" stopOpacity={0.85} /><Stop offset="0.62" stopColor="#0a0806" stopOpacity={0.6} /><Stop offset="1" stopColor="#0a0806" stopOpacity={0} /></LinearGradient></Defs>
          <Rect width={aw} height={plateH * 1.6} fill="url(#plate)" />
        </Svg>}
        {/* Estados abajo de la ilustración, sin tapar la cara: una esfera con su icono por estado. */}
        {info.states?.length ? (
          <View pointerEvents="none" style={[st.orbs, { left: ax, width: aw, top: plateTop - orb - h * 0.012 - (framed ? 3 : 0) }]}>
            {info.states.slice(0, 4).map(t => arrived.includes(t.key) ? <OrbIn key={t.key + t.label} k={t.key} size={orb} delay={fxDelay} /> : <StateOrb key={t.key + t.label} k={t.key} size={orb} />)}
            {leaving.slice(0, 2).map(t => <OrbOut key={`out${t.key}`} k={t.key} size={orb} />)}
          </View>
        ) : leaving.length ? (
          <View pointerEvents="none" style={[st.orbs, { left: ax, width: aw, top: plateTop - orb - h * 0.012 - (framed ? 3 : 0) }]}>
            {leaving.slice(0, 2).map(t => <OrbOut key={`out${t.key}`} k={t.key} size={orb} />)}
          </View>
        ) : null}
        {/* Barra de vida justo encima de la placa. */}
        <View style={{ position: 'absolute', left: framed ? 0 : ax + 1, width: framed ? w : aw - 2, top: framed ? plateTop - 3 : plateTop - (w < 100 ? 4 : 6) }}>
          <Bar value={hp} max={info.maxHp} height={w < 100 ? 4 : 5} />
        </View>
        <View style={[st.band, st.stats, framed ? { bottom: 0, height: fieldStatH, left: w * 0.045, right: w * 0.045 } : { top: plateTop, height: plateH, left: ax + w * 0.03, right: w - ax - aw + w * 0.03 }]}>
          <View style={st.stat}>
            <Image source={IMG.icono_puntos_golpe} style={{ width: statIconSize, height: statIconSize }} />
            <Text style={[st.statTxt, statTextSize, framed && st.fieldHealth]} numberOfLines={1}>{Math.max(0, hp)}{w >= 64 ? <Text style={[st.statMax, framed && st.fieldHealthMax, { fontSize: numFs * 0.8 }]}>{`/${info.maxHp}`}</Text> : null}{info.temp ? <Text style={{ color: C.goldHi }}>+{info.temp}</Text> : null}</Text>
          </View>
          {info.slots ? <Slots s={info.slots} size={framed ? Math.min(fieldStatH * 0.78, statIconSize * 1.05) : Math.min(plateH * 0.9, fs * 1.4)} /> : null}
          <View style={st.stat}>
            <Image source={IMG.icono_defensa} style={{ width: statIconSize, height: statIconSize }} />
            <Text style={[st.statTxt, statTextSize, framed && st.fieldArmor]}>{info.ac}</Text>
          </View>
        </View>
        {/* En el campo: un brillo muy leve que entra por la esquina de arriba y un filo gris fino, como una carta de verdad. */}
        {!full && !framed ? (
          <>
            <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={w} height={h}>
              <Defs><LinearGradient id="gloss" x1="0" y1="0" x2="1" y2="0.75"><Stop offset="0" stopColor="#fff" stopOpacity={0.2} /><Stop offset="0.28" stopColor="#fff" stopOpacity={0.04} /><Stop offset="0.45" stopColor="#fff" stopOpacity={0} /></LinearGradient></Defs>
              <Rect width={w} height={h} fill="url(#gloss)" />
            </Svg>
            <View pointerEvents="none" style={st.edgeThin} />
          </>
        ) : null}
        {framed ? <View pointerEvents="none" style={[st.sideEdge, { borderRadius: R }, info.frame === 'enemy' ? st.sideEnemy : st.sideParty]} /> : null}
        {/* Caído o muerto: un velo que se va oscureciendo (rojizo si aún puede salvarse). */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: info.dead ? 'rgba(0,0,0,0.55)' : 'rgba(50,6,6,0.4)', opacity: downV }]} />
        {stFx && fxOn() ? <StateFx key={stFx.n} w={w} h={h} t={stV} good={stFx.good} /> : null}
        {fx && fxFull() && fx.kind !== 'heal' ? <FlashFx key={`fl${fx.id}`} t={anim} crit={fx.kind === 'crit'} /> : null}
        {/* Con animación por fotogramas no se pinta además la imagen fija del golpe. */}
        {fx && fxOn() && !(fxFull() && sheetFor(fx.kind, fx.type)) ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: w * 0.1, top: h * 0.2, opacity: fxOpacity, transform: [{ scale: fxScale }] }}>
            <Image source={IMG[FX_IMG[fx.kind]]} style={{ width: w * 0.8, height: w * 0.8 }} />
          </Animated.View>
        ) : null}
        {fx?.kind === 'heal' && fxOn() ? <HealFx key={`h${fx.id}`} w={w} h={h} t={anim} uid={`${fxKey ?? info.name}_${fx.id}`} /> : null}
        {fx?.type && fxOn() ? <ElementFx key={fx.id} type={fx.type} w={w} h={h} t={anim} uid={`${fxKey ?? info.name}_${fx.id}`} /> : null}
        {breaking ? (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: crack.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 1] }) }]}>
            <Svg width={w} height={h} viewBox="0 0 100 150">
              {CRACKS.map((d, i) => <Path key={i} d={d} stroke="#000" strokeWidth={2.2} fill="none" />)}
              {CRACKS.map((d, i) => <Path key={`l${i}`} d={d} stroke="#e8dcc8" strokeWidth={0.7} fill="none" opacity={0.8} />)}
            </Svg>
          </Animated.View>
        ) : null}
        {popShown ? (() => {
          const big = popShown.kind === 'crit' ? 1.3 : 1;
          const pfs = Math.max(TYPE_FIT.cardPopMin, w * 0.2) * big;
          const col = popShown.kind === 'heal' ? { bg: '#1f5e2b', bd: '#7fcf8f' } : popShown.kind === 'crit' ? { bg: '#7a1414', bd: C.goldHi } : { bg: '#7a1414', bd: '#e0705f' };
          return (
            <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.16, alignItems: 'center',
              opacity: popV.interpolate({ inputRange: [0, 0.2, 1, 1.15, 2], outputRange: [0, 1, 1, 1, 0] }),
              transform: [{ scale: popV.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [0.3, 1, 1.15, 1.05] }) }, { translateY: popV.interpolate({ inputRange: [0, 1, 1.15, 2], outputRange: [10, 0, 0, -h * 0.08] }) }] }}>
              <View style={[st.pop, { backgroundColor: col.bg, borderColor: col.bd, borderWidth: popShown.kind === 'crit' ? 3 : 2, paddingHorizontal: pfs * 0.45, borderRadius: pfs }]}>
                <Text testID="combat-damage-number" style={[st.popTxt, { fontSize: pfs, lineHeight: pfs * TYPE_FIT.cardPopLine }]}>{popShown.kind === 'heal' ? '+' : '−'}{popShown.n}</Text>
              </View>
            </Animated.View>
          );
        })() : null}
        {missShown ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, alignItems: 'center',
            opacity: missV.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: missV.interpolate({ inputRange: [0, 1], outputRange: [6, -h * 0.08] }) }] }}>
            <Text style={[st.missTxt, { fontSize: Math.max(TYPE_FIT.cardMissMin, w * 0.15) }]}>Fallo</Text>
          </Animated.View>
        ) : null}
        {noteShown ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 2, right: 2, top: h * 0.4, alignItems: 'center',
            opacity: noteV.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: noteV.interpolate({ inputRange: [0, 1], outputRange: [8, -h * 0.06] }) }, { scale: noteV.interpolate({ inputRange: [0, 0.1, 0.2, 1], outputRange: [0.6, 1.15, 1, 1] }) }] }}>
            <Text style={[st.noteTxt, { fontSize: Math.max(TYPE_FIT.cardNoteMin, w * 0.13) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{noteShown}</Text>
          </Animated.View>
        ) : null}
        {tag ? <Text style={[st.tag, { top: Math.max(h * 0.12, ay + nameFs * (nameLines === 2 ? 2.3 : 1.5) + 3), width: w - 12 }, tagColor ? { color: tagColor } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{tag}</Text> : null}
        {down ? <Text style={[st.downTxt, { fontSize: Math.max(TYPE_FIT.cardStatusMin, w * 0.14) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{info.dead ? 'MUERTO' : 'CAÍDO'}</Text> : null}
        {intent ? (
          // Intención del enemigo abajo de la ilustración, encima de los estados (si los hay) y de la barra de vida.
          <View pointerEvents="none" style={[st.intent, { top: plateTop - h * 0.012 - (info.states?.length ? orb + h * 0.008 : 0) - w * 0.24, height: w * 0.24 }]}>
            <View style={[st.intentIcon, { width: w * 0.24, height: w * 0.24, borderRadius: w * 0.12 }]}><Icon path={intent.icon} size={w * 0.17} color={C.text} outline /></View>
            {intent.faces.slice(0, 3).map((f, i) => <View key={i} style={{ marginLeft: -w * 0.03 }}><Portrait img={f} size={w * 0.24} /></View>)}
          </View>
        ) : null}
        {/* El borde va encima: si fuese de la propia carta, el marco (w x h) quedaría recortado a la derecha y abajo. */}
        <View pointerEvents="none" style={[st.edge, active && st.active, target && st.target, help && st.help, support && st.support]} />
      </Animated.View>
      {/* Animación por fotogramas fuera del recorte de la carta: es más grande que ella y sobresale. */}
      {sprite ? <Destello key={`sp${sprite.id}`} sheet={sprite.sheet} w={w} h={h} delay={fxDelay} onEnd={() => setSprite(undefined)} /> : null}
      {/* Chispas y esquirlas por fuera de la carta: no tapan la ilustración ni los números. */}
      {fx && fx.kind !== 'heal' && fx.kind !== 'magic' && fxFull() ? <ImpactFx key={`i${fx.id}`} w={w} h={h} t={anim} crit={fx.kind === 'crit'} strong={isStrong(fx, pop, info.maxHp)} /> : null}
      {breaking && fxFull() ? <ShardsFx w={w} h={h} v={crack} boss={boss} /> : null}
      </View>
    </Pressable>
  );
}

/** Nombre partido en dos líneas por la palabra que más lo equilibra (sin partir palabras). */
/** Ancho aproximado de un nombre en em (Barlow Semi Condensed seminegrita): estrechas, anchas y mayúsculas aparte. */
function nameEm(t: string) {
  let em = 0;
  for (const ch of t) em += ch === ' ' ? 0.22 : /[iljtfrí'.,1]/.test(ch) ? 0.3 : /[mwMW]/.test(ch) ? 0.78 : ch !== ch.toLowerCase() ? 0.58 : 0.48;
  // Marcellus SC (versalitas) es más ancha que Barlow: medido sobre los nombres del juego (2026-12-28).
  return (em + 0.3) * 1.18;
}

function splitName(t: string): [string, string] | undefined {
  const w = t.split(' ');
  let best: [string, string] | undefined;
  for (let i = 1; i < w.length; i++) {
    const pair: [string, string] = [w.slice(0, i).join(' '), w.slice(i).join(' ')];
    if (!best || Math.max(pair[0].length, pair[1].length) < Math.max(best[0].length, best[1].length)) best = pair;
  }
  return best;
}

/** Golpe fuerte: crítico o al menos un cuarto de la vida máxima de una vez. */
const isStrong = (fx: { kind: FxKind }, pop: { n: number; kind: string } | undefined, maxHp: number) =>
  fx.kind === 'crit' || (!!pop && pop.kind !== 'heal' && pop.n >= maxHp * 0.25);

/** Esfera de un estado que acaba de llegar: crece con un pequeño rebote. */
function OrbIn({ k, size, delay = 0 }: { k: StateTag['key']; size: number; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 5, tension: 170, useNativeDriver: true })]).start(); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}><StateOrb k={k} size={size} /></Animated.View>;
}

/** Esfera de un estado que se acaba: se hincha un poco y se desvanece. */
function OrbOut({ k, size }: { k: StateTag['key']; size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: DUR.state * 2, easing: EASE.out, useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }}><StateOrb k={k} size={size} /></Animated.View>;
}

/** Carta en grande: tocar la ilustración la gira a la ficha; tocar la ficha (fuera de los objetos) vuelve. */
export function CardModal({ char, monster, info, onClose, party, onGive, onDrop, onUse, town = 'Valdescarcha', intent, others, onPick, notes }: {
  /** Cómo se comporta el enemigo (una frase por línea). */
  notes?: string[];
  /** Las demás cartas (en pequeño, abajo): tocar una amplía esa sin cerrar esta. */
  others?: { key: string; info: CardInfo }[]; onPick?: (key: string) => void;
  char?: Char; monster?: string; info: CardInfo; onClose: () => void; intent?: { icon: string; faces: ImgKey[] }; party?: Char[]; onGive?: (uid: string, to: string) => void;
  /** Dejar el objeto en el suelo de la casilla del mapa. */
  onDrop?: (uid: string) => void;
  /** Usar fuera de combate un objeto que cura con un compañero. */
  onUse?: (uid: string, to: string) => void;
  town?: string;
}) {
  // Al abrirla (o al cambiar de personaje) sale ya en el lado y la pestaña guardados, sin giros (el autor 2026-12-16): solo gira al darle la vuelta a mano.
  const startBack = !!char && cardView(char.id).back;
  const rot = useRef(new Animated.Value(startBack ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(startBack ? 1 : 0)).current;
  const [back, setBack] = useState(startBack);
  const flipByHand = useRef(false);
  const turn = (v: boolean | ((b: boolean) => boolean)) => { flipByHand.current = true; setBack(v); };
  useEffect(() => { const b = !!char && cardView(char.id).back; flipByHand.current = false; rot.setValue(b ? 1 : 0); setBack(b); }, [char?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (char) saveCardView(char.id, { back }); }, [back]); // eslint-disable-line react-hooks/exhaustive-deps
  // Arte a pantalla completa: tocar la carta ampliada la enseña entera (el autor 2026-11-19).
  const [art, setArt] = useState(false);
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    if (!flipByHand.current) { rot.setValue(back ? 1 : 0); return; }
    Animated.timing(rot, { toValue: back ? 1 : 0, duration: 380, useNativeDriver: true }).start();
  }, [back, rot]);
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 7, useNativeDriver: true }).start(); }, [pop]);
  const front = rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const rear = rot.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_event, gs) =>
      gs.numberActiveTouches === 1 && Math.abs(gs.dx) > 12 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5,
    onPanResponderRelease: (_event, gs) => {
      if (Math.abs(gs.dx) >= 40 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5) turn(value => !value);
    },
  }), []);
  const sts = info.states ?? [];
  const strip = others && others.length > 0 && onPick ? others : undefined;
  // Cambiar de personaje (el autor 2026-12-01): botones con su retrato y nombre en vez de cartas en miniatura.
  const stripRows = strip ? Math.ceil(strip.length / 4) : 0;
  const stripH = stripRows * 50;
  // Lo más grande que quepa: 4 px de margen a cada lado y el alto justo para los botones (el autor 2026-11-25).
  const W = Math.min(width - 8, (height - 118 - stripH - sts.length * 46 - (notes?.length ?? 0) * 22) / 1.5);
  return (
    <Modal transparent animationType="fade" onRequestClose={art ? () => setArt(false) : onClose}>
      <View style={st.modalBg}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar" />
        <Animated.View nativeID="character-card-flip" {...swipe.panHandlers} style={{ width: W, height: W * 1.5, transform: [{ scale }] }}>
          <Animated.View style={[st.face, { transform: [{ perspective: 1000 }, { rotateY: front }] }]} pointerEvents={back ? 'none' : 'auto'}>
            <Card info={info} width={W} full intent={intent} onPress={() => setArt(true)} interactionHint="Toca para ver el arte a pantalla completa." />
          </Animated.View>
          <Animated.View style={[st.face, st.backFace, { transform: [{ perspective: 1000 }, { rotateY: rear }] }]} pointerEvents={back ? 'auto' : 'none'}>
            {char ? <Sheet c={char} party={party} onGive={onGive} onDrop={onDrop} onUse={onUse} onFlip={() => turn(false)} /> : <MonsterSheet id={monster!} info={info} onFlip={() => turn(false)} />}
          </Animated.View>
        </Animated.View>
        {/* Cómo se comporta (enemigos): sale de la misma IA que decide su turno. */}
        {notes?.length ? (
          <View style={{ width: Math.max(W, Math.min(width - 24, 360)), marginTop: 8 }}>
            {notes.map(t => <Text key={t} style={st.stateDesc}>• {t}</Text>)}
          </View>
        ) : null}
        {/* Estados explicados: su esfera, el nombre y qué hace. */}
        {sts.length ? (
          <View style={{ width: Math.max(W, Math.min(width - 24, 360)), marginTop: 8 }}>
            {sts.map(t => (
              <View key={t.key + t.label} style={st.stateRow}>
                <StateOrb k={t.key} size={36} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={st.stateName}>{t.label}</Text>
                  <Text style={st.stateDesc}>{STATES[t.key].desc}</Text>
                  {t.ends ? <Text style={[st.stateDesc, { color: C.goldHi }]}>{t.ends}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {info.dead ? <Text style={[st.deadNote, { width: W }]}>{`${info.name} ha muerto. Solo el templo de ${town} puede devolverle la vida. Para volver al pueblo, usa el último punto de descanso del mapa.`}</Text> : null}
        <View style={{ flexDirection: 'row', marginTop: 4, width: W }}>
          <Btn small style={st.modalBtn} label={back ? 'Ver carta' : 'Ver ficha'} onPress={() => turn(!back)} />
          <Btn small style={st.modalBtn} label="Cerrar" onPress={onClose} />
        </View>
        {strip ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4, width: W }}>
            {strip.map(o => (
              <Btn key={o.key} small img={o.info.img} label={o.info.name.split(' ')[0]} onPress={() => onPick!(o.key)} style={{ flexGrow: 1, flexBasis: '23%', minHeight: 40, marginHorizontal: 2, marginVertical: 2, paddingHorizontal: 6 }} />
            ))}
          </View>
        ) : null}
        {art ? (
          <Pressable testID="card-art" style={st.artBg} onPress={() => setArt(false)} accessibilityRole="button" accessibilityLabel={`Arte de ${info.name}. Toca para volver a la carta.`}>
            <Image source={IMG[info.img]} style={{ width: width - 16, height: height - 90 }} resizeMode="contain" />
            <Text style={st.artName}>{info.name}</Text>
            <Text style={st.artHint}>Toca para volver a la carta</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

/** Tamaño del texto de las pestañas de la ficha; sus iconos miden lo mismo. */
const TAB_FS = 16;

const ABILS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ABIL_ICON: Record<Ability, ImgKey> = {
  str: 'icono_fuerza', dex: 'icono_destreza', con: 'icono_constitucion', int: 'icono_inteligencia', wis: 'icono_sabiduria', cha: 'icono_carisma',
};
const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

// Resumen de conjuros realmente implementados en el motor de combate.
// No añade conjuros nuevos ni cambia sus tiradas o costes.
/** `from`: nivel de personaje desde el que lo tiene (brujo: sus espacios de pacto cambian de nivel). */
const SPELL_CARDS: Partial<Record<Char['cls'], { name: string; level: number; cost: string; desc: string; from?: number }[]>> = {
  cleric: [
    { name: 'Llama sagrada', level: 0, cost: 'Acción', desc: 'Truco. Salvación de Destreza del enemigo; 1d8 de daño radiante.' },
    { name: 'Curar heridas', level: 1, cost: 'Acción', desc: 'Gasta un espacio de conjuro; cura 2d8 + Sabiduría a un aliado.' },
    { name: 'Palabra de curación', level: 1, cost: 'Acción adicional', desc: 'Gasta un espacio; cura 2d4 + Sabiduría a un aliado.' },
    { name: 'Saeta guía', level: 1, cost: 'Acción', desc: 'Ataque de conjuro, 4d6 radiante; el siguiente ataque tiene ventaja.' },
    { name: 'Bendecir', level: 1, cost: 'Acción', desc: 'Hasta tres aliados suman 1d4 a ataques y salvaciones durante el combate.' },
    { name: 'Arma espiritual', level: 2, cost: 'Acción adicional', desc: 'Arma mágica que inflige 1d8 + Sabiduría y puede volver a usarse.' },
    { name: 'Curación en masa', level: 3, cost: 'Acción adicional', desc: 'Cura 2d4 + Sabiduría a todo el grupo.' },
  ],
  wizard: [
    { name: 'Descarga de fuego', level: 0, cost: 'Acción', desc: 'Truco. Ataque de conjuro, 1d10 de fuego.' },
    { name: 'Rayo de escarcha', level: 0, cost: 'Acción', desc: 'Truco. Ataque de conjuro, 1d8 de frío.' },
    { name: 'Proyectil mágico', level: 1, cost: 'Acción', desc: 'Tres dardos que impactan automáticamente: 1d4+1 cada uno.' },
    { name: 'Manos ardientes', level: 1, cost: 'Acción', desc: 'Salvación de Destreza de la fila delantera enemiga; 3d6 de fuego, mitad con éxito.' },
    { name: 'Dormir', level: 1, cost: 'Acción', desc: 'Salvación de Sabiduría de una fila enemiga; duerme hasta recibir daño.' },
    { name: 'Rayo abrasador', level: 2, cost: 'Acción', desc: 'Tres rayos de 2d6 de fuego con tiradas de ataque independientes.' },
    { name: 'Bola de fuego', level: 3, cost: 'Acción', desc: 'Explosión sobre una fila enemiga, 8d6 de fuego.' },
  ],
  ranger: [
    { name: 'Marca del cazador', level: 1, cost: 'Acción adicional', desc: 'Marca a un enemigo; +1d6 al impactar. Puede cambiarse de objetivo.' },
    { name: 'Curar heridas', level: 1, cost: 'Acción', desc: 'Gasta un espacio; cura 2d8 + Sabiduría a un aliado.' },
  ],
  paladin: [
    { name: 'Bendecir', level: 1, cost: 'Acción', desc: 'Hasta tres aliados suman 1d4 a ataques y salvaciones.' },
    { name: 'Curar heridas', level: 1, cost: 'Acción', desc: 'Gasta un espacio; cura 2d8 + Carisma a un aliado.' },
    { name: 'Castigo divino', level: 1, cost: 'Acción adicional', desc: 'Tras impactar, gasta un espacio para añadir 2d8 de daño radiante.' },
  ],
  warlock: [
    { name: 'Descarga sobrenatural', level: 0, cost: 'Acción', desc: 'Truco. Ataque de conjuro, 1d10 de fuerza (+Carisma desde nivel 2). Dos rayos desde nivel 5.' },
    { name: 'Maleficio', level: 1, cost: 'Acción adicional', desc: 'Maldice a un enemigo; +1d6 necrótico cada vez que le impactas. Si cae, puedes pasarlo a otro sin gastar espacio.', from: 1 },
    { name: 'Manos ardientes', level: 1, cost: 'Acción', desc: 'Salvación de Destreza de la fila delantera enemiga; fuego, mitad con éxito. +1d6 por cada nivel del espacio por encima de 1.', from: 3 },
    { name: 'Rayo abrasador', level: 2, cost: 'Acción', desc: 'Rayos de 2d6 de fuego con tiradas de ataque independientes; uno más con espacio de nivel 3.', from: 3 },
    { name: 'Bola de fuego', level: 3, cost: 'Acción', desc: 'Explosión sobre una fila enemiga, 8d6 de fuego.', from: 5 },
  ],
};

type SheetTab = 'ficha' | 'habilidades' | 'inventario';
type CardView = { back: boolean; tab: SheetTab; offsets: Record<SheetTab, number> };
// La carta ampliada sale como se dejó la última vez, también tras cerrar el juego (el autor 2026-12-03).
const cardView = (id: string): CardView => {
  const v = getCardView(id) as Partial<CardView> | null;
  const tab = v?.tab === 'habilidades' || v?.tab === 'inventario' ? v.tab : 'ficha';
  return { back: v?.back === true, tab, offsets: { ficha: 0, habilidades: 0, inventario: 0, ...v?.offsets } };
};
const saveCardView = (id: string, change: Partial<CardView>) => setCardView(id, { ...cardView(id), ...change });
const initialSheet = cardView;

// En la ficha, tocar la parte de arriba (fuera de los objetos) vuelve a la carta; deslizar solo desplaza.
function Sheet({ c, party, onGive, onDrop, onUse, onFlip }: { c: Char; party?: Char[]; onGive?: (uid: string, to: string) => void; onDrop?: (uid: string) => void; onUse?: (uid: string, to: string) => void; onFlip: () => void }) {
  const [sel, setSel] = useState<string | undefined>();
  // Tocar un icono explica qué es, en una ventanita (el autor 2026-11-06); la ficha ya no se gira al tocarla.
  const [tip, setTip] = useState<string>();
  const [expanded, setExpanded] = useState<string>();
  const [tab, setTab] = useState<SheetTab>(() => initialSheet(c.id).tab);
  useEffect(() => { setTab(initialSheet(c.id).tab); offsets.current = { ...initialSheet(c.id).offsets }; setSel(undefined); setTip(undefined); }, [c.id]);
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef(initialSheet(c.id).offsets);
  const changeTab = (nextTab: SheetTab) => {
    saveCardView(c.id, { tab: nextTab, offsets: offsets.current });
    setTab(nextTab);
  };
  const restoreScroll = () => scroll.current?.scrollTo({ y: offsets.current[tab], animated: false });
  const it = c.items.find(i => i.uid === sel);
  const next = XP_LEVELS[c.level] ?? XP_LEVELS[XP_LEVELS.length - 1];
  void onFlip;
  // Ficha (el autor 2026-12-01): cabecera fija con retrato y estados; pestañas en un selector; secciones compactas.
  const lvl = slotsAt(c.cls, c.level);
  const prevXp = XP_LEVELS[c.level - 1] ?? 0;
  const xpPct = Math.max(0, Math.min(1, (c.xp - prevXp) / Math.max(1, next - prevXp)));
  const chips: [string, string][] = [
    ...(c.dead ? [['Muerto', '#e0866f'] as [string, string]] : c.hp <= 0 ? [[c.stable ? 'Caído, estable' : 'Caído', '#e0866f'] as [string, string]] : []),
    ...(c.petrified ? [['Petrificado', '#c4c1b2'] as [string, string]] : []),
    ...(c.cursed ? [['Maldito', '#d39ac6'] as [string, string]] : []),
    ...(c.inspired || c.restInsp ? [['Inspiración heroica', '#f1c97a'] as [string, string]] : []),
  ];
  const skills = (Object.keys(SKILLS) as Skill[]).filter(k => skillProf(c, k) > 0);
  // Recursos de clase y especie que ya enseñaba la ficha, ahora como etiquetas.
  const res: [string, string][] = [
    ...(c.cls === 'fighter' ? [['Tomar aliento', `${c.secondWind}`] as [string, string]] : []),
    ...(c.cls === 'paladin' ? [['Imposición de manos', `${c.channel} PG`] as [string, string]] : []),
    ...(c.cls === 'barbarian' ? [['Furia', `${c.channel}`] as [string, string]] : []),
    ...(c.cls === 'paladin' && c.level >= 3 ? [['Canalizar divinidad', `${divinityLeft(c)}`] as [string, string]] : []),
    ...(c.cls === 'warlock' && c.level >= 6 ? [['Suerte del oscuro', `${luckLeft(c)}`] as [string, string]] : []),
    ...(c.species === 'dragonborn' ? [['Ataque de aliento', `${c.racial ?? 0}`] as [string, string]] : []),
    ...(c.species === 'tiefling' && c.level >= 3 ? [['Reprensión infernal', `${c.racial ?? 0}`] as [string, string]] : []),
  ];
  const section = (t: string) => <Text {...heading(2)} style={st.section}>{t}</Text>;
  const row = ({ id, title, tag, desc }: { id: string; title: string; tag?: string; desc: string }) => (
    <Pressable key={id} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded: expanded === id }} onPress={() => setExpanded(expanded === id ? undefined : id)} style={st.feat}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={st.featName} numberOfLines={expanded === id ? undefined : 1}>{title}</Text>
        {tag ? <Text style={st.featTag}>{tag}</Text> : null}
        <Icon path={expanded === id ? mdiChevronUp : mdiChevronDown} size={16} color={C.textDim} />
      </View>
      {expanded === id ? <Text style={[st.small, { marginTop: 4 }]}>{desc}</Text> : null}
    </Pressable>
  );
  const equipped = c.items.filter(i => equipState(c, i)?.on);
  const slotName = (i: Item) => { const d = ITEMS[i.id]; return d.armor ? 'Armadura' : d.kind === 'shield' ? 'Escudo' : d.kind === 'wondrous' ? 'Objeto mágico' : d.weapon?.ranged ? 'A distancia' : 'Cuerpo a cuerpo'; };
  // Objetos iguales sin equipar en una sola casilla con su cantidad (el autor 2026-12-02); cada uno sigue ocupando su hueco.
  const stacks: { item: Item; n: number }[] = [];
  for (const item of c.items) {
    const same = !equipState(c, item)?.on && stacks.find(x => x.item.id === item.id && !equipState(c, x.item)?.on);
    if (same) same.n++; else stacks.push({ item, n: 1 });
  }
  const cells = [...stacks, ...Array.from({ length: Math.max(0, MAX_ITEMS - c.items.length) }, () => undefined)];
  const itemCell = (item: Item | undefined, i: number, n = 1) => (
    <Pressable key={item ? item.uid : `v${i}`} accessibilityRole={item ? 'button' : undefined} accessibilityLabel={item ? `${ITEMS[item.id].name}${n > 1 ? ` ×${n}` : ''}` : undefined}
      style={[st.slot, item && equipState(c, item)?.on && st.slotOn, item && sel === item.uid && st.slotSel]} onPress={() => item && setSel(item.uid === sel ? undefined : item.uid)}>
      {/* Al seleccionarlo, el objeto da un pequeño salto; la marca de equipado aparece con rebote. */}
      {item ? <PopIn key={`${item.uid}:${sel === item.uid}`} skip={sel !== item.uid} from={0.82}><Image source={IMG[ITEMS[item.id].img]} style={{ width: 46, height: 46 }} /></PopIn> : null}
      {item && equipState(c, item)?.on ? <View style={st.onMark}><Icon path={mdiCheck} size={11} color={C.bg} /></View> : null}
      {n > 1 ? <Text style={st.stackN}>×{n}</Text> : null}
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.panel }}>
    <View style={st.sheetHead}>
      <View style={st.sheetPortrait}><Crop img={c.img} w={58} h={72} zoom={1.9} fy={0.18} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text {...heading(1)} style={st.sheetName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{c.name}</Text>
        <Text style={st.sheetSub} numberOfLines={1}>{CLASSES[c.cls].name} {SPECIES[c.species].name.toLowerCase()} · nivel {c.level}</Text>
        {chips.length ? <View style={st.chips}>{chips.map(([t, col]) => <Text key={t} style={[st.chip, { color: col, borderColor: col }]}>{t}</Text>)}</View> : null}
      </View>
    </View>
    <View style={st.sheetTabs}>
      {([['ficha', 'Ficha', mdiCardAccountDetailsOutline], ['habilidades', 'Habilidades', mdiStarShooting], ['inventario', 'Inventario', mdiBagPersonalOutline]] as const).map(([id, label, icon]) => (
        <Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: tab === id }} onPress={() => changeTab(id)} style={[st.sheetTab, tab === id && st.sheetTabActive]}>
          <Icon path={icon} size={TAB_FS} color={tab === id ? C.goldHi : C.textDim} />
          <Text style={[st.sheetTabText, tab === id && { color: C.goldHi }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
        </Pressable>
      ))}
    </View>
    <ScrollView ref={scroll} key={`${c.id}:${tab}`} style={st.sheet} contentContainerStyle={{ padding: 10, paddingTop: 8 }}
      contentOffset={{ x: 0, y: offsets.current[tab] }} onContentSizeChange={restoreScroll} scrollEventThrottle={100}
      onScroll={e => { offsets.current[tab] = e.nativeEvent.contentOffset.y; saveCardView(c.id, { tab, offsets: offsets.current }); }}>
      <View>
      {tab === 'ficha' ? (<>
      <View style={st.row}>
        <Stat icon="icono_puntos_golpe" label="Puntos de golpe" value={`${Math.max(0, c.hp)}`} max={`/${c.maxHp}`} onPress={() => setTip('Puntos de golpe: la vida del personaje. Si llegan a 0 cae y tira salvaciones contra muerte hasta que lo curan o se estabiliza.')} />
        <Stat icon="icono_defensa" label="Clase de armadura" value={`${armorClass(c)}`} onPress={() => setTip('Clase de armadura: lo que tiene que sacar un ataque enemigo (d20 + su bonificador) para acertarle. Sube con armadura y escudo.')} />
        <Stat icon="icono_nivel" label="Competencia" value={sign(prof(c.level))} onPress={() => setTip(`Bonificador de competencia: se suma a los ataques con armas que sabe usar, a sus conjuros, a sus salvaciones de clase (${CLASSES[c.cls].saves.map(a => ABIL_SHORT[a]).join(' y ')}) y a sus habilidades. Sube con el nivel.`)} />
      </View>
      <Pressable onPress={() => setTip(`Puntos de experiencia: se ganan venciendo combates. Con ${next} PX sube al nivel ${c.level + 1}.`)} accessibilityRole="button" accessibilityLabel={`Experiencia ${c.xp} de ${next}`} style={{ marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={st.kvKey}>Experiencia</Text>
          <Text style={st.kvVal}>{c.xp}<Text style={st.kvKey}> / {next} · nivel {c.level + 1}</Text></Text>
        </View>
        <Bar value={xpPct * 100} max={100} color={UI.sem.heal} height={6} />
      </Pressable>
      {section('Características')}
      <View style={st.abilGrid}>
        {ABILS.map(a => {
          const pro = CLASSES[c.cls].saves.includes(a);
          return (
            <Pressable key={a} style={st.abil} accessibilityRole="button" accessibilityLabel={`${ABIL_NAME[a]} ${score(c, a)}`} onPress={() => setTip(`${ABIL_NAME[a]} ${score(c, a)}: suma ${sign(abilMod(c, a))} a las pruebas de ${ABIL_NAME[a].toLowerCase()} y ${sign(saveBonus(c, a))} a sus salvaciones${pro ? ' (competente)' : ''}.`)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Image source={IMG[ABIL_ICON[a]]} style={{ width: 20, height: 20 }} />
                <Text style={st.abilName}>{ABIL_SHORT[a]}</Text>
              </View>
              <Text style={st.abilVal}>{sign(abilMod(c, a))}</Text>
              <Text style={st.abilSave}>{score(c, a)} · salv. <Text style={pro ? { ...TYPE.inlineEmphasis, color: C.goldHi } : undefined}>{sign(saveBonus(c, a))}{pro ? ' ●' : ''}</Text></Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[st.abilSave, { marginBottom: 10 }]}>● competente en esa salvación · toca una característica para ver qué hace</Text>
      {section('Más datos')}
      <View style={st.kv}><Text style={st.kvKey}>Percepción pasiva</Text><Text style={st.kvVal}>{passivePerception(c)}</Text></View>
      <View style={st.kv}><Text style={st.kvKey}>Dados de golpe</Text><Text style={st.kvVal}>{c.hitDice} / {c.level} · d{CLASSES[c.cls].hitDie}</Text></View>
      {CLASSES[c.cls].spell ? <View style={st.kv}><Text style={st.kvKey}>Conjuros</Text><Text style={st.kvVal}>CD {spellDc(c)} · ataque {sign(spellAttack(c))}</Text></View> : null}
      {skills.length ? <View style={[st.kv, { alignItems: 'flex-start' }]}><Text style={st.kvKey}>Competencias</Text><Text style={[st.kvVal, { flex: 1, textAlign: 'right', marginLeft: 12 }]}>{skills.map(k => `${SKILLS[k].name} ${sign(skillBonus(c, k))}`).join(' · ')}</Text></View> : null}
      </>) : null}
      {tab === 'inventario' ? (<>
      {equipped.length ? (<>
        {section('Equipado')}
        <View style={st.equipRow}>
          {equipped.map(e => (
            <Pressable key={e.uid} onPress={() => setSel(e.uid === sel ? undefined : e.uid)} accessibilityRole="button" accessibilityLabel={`${slotName(e)}: ${ITEMS[e.id].name}`} style={[st.equip, sel === e.uid && st.slotSel]}>
              <Image source={IMG[ITEMS[e.id].img]} style={{ width: 40, height: 40 }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.equipSlot}>{slotName(e)}</Text>
                <Text style={st.equipName} numberOfLines={2}>{ITEMS[e.id].name}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </>) : null}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        {section('Mochila')}
        <Text style={st.abilSave}>{c.items.length} / {MAX_ITEMS} huecos</Text>
      </View>
      <View style={st.grid}>
        {cells.map((x, i) => itemCell(x?.item, i, x?.n))}
      </View>
      {it ? (
        <View style={st.itemBox}>
          <FichaObjeto id={it.id} owner={c} item={it} />
          {onUse && party && usableOutside(it.id) ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
              {party.filter(p => (!p.dead && p.hp < p.maxHp) || (p.petrified && ITEMS[it.id].unstone)).map(p => (
                <Btn key={p.id} small primary label={p.petrified ? `Devolver a ${p.name.split(' ')[0]} a la carne` : `Curar a ${p.name.split(' ')[0]}`} onPress={() => { onUse(it.uid, p.id); setSel(undefined); }} />
              ))}
            </View>
          ) : null}
          {onGive && party ? party.filter(p => p.id !== c.id && !p.dead && compareItem(p, it.id)).map(p => (
            <Text key={p.id} style={st.small}>{p.name.split(' ')[0]}: {compareItem(p, it.id)}</Text>
          )) : null}
          {onGive && party ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
              {party.filter(p => p.id !== c.id && !p.dead && p.items.length < MAX_ITEMS).map(p => (
                <Btn key={p.id} small label={`Dar a ${p.name.split(' ')[0]}`} onPress={() => { onGive(it.uid, p.id); setSel(undefined); }} />
              ))}
              {onDrop && !keeps(it) ? <Btn small label="Dejar en el suelo" onPress={() => { onDrop(it.uid); setSel(undefined); }} /> : null}
            </View>
          ) : null}
        </View>
      ) : <Text style={[st.abilSave, { marginTop: 8 }]}>Cada personaje se equipa solo con la mejor armadura y las mejores armas que sabe usar. Los objetos mágicos funcionan con solo llevarlos. Para que otro use algo, toca el objeto y dáselo.</Text>}
      </>) : null}
      {tab === 'habilidades' ? (<>
      {/* Recursos: cada espacio de conjuro y cada dado de golpe es una marca, llena si queda y vacía si se gastó. */}
      {section('Recursos')}
      {[0, 1, 2].filter(i => lvl[i] > 0).map(i => (
        <Pressable key={`sl${i}`} style={st.res} onPress={() => setTip(`Espacios de conjuro de nivel ${i + 1}: quedan ${c.slots[i] ?? 0} de ${lvl[i]}. Los trucos no gastan espacios. ${c.cls === 'warlock' ? 'Magia del pacto: se recuperan con un descanso corto o largo.' : 'Se recuperan con un descanso largo.'}`)} accessibilityRole="button" accessibilityLabel={`Espacios de nivel ${i + 1}: ${c.slots[i] ?? 0} de ${lvl[i]}`}>
          <Text style={st.resName}>Conjuros de nivel {i + 1}</Text>
          <View style={st.pips}>{Array.from({ length: lvl[i] }, (_, k) => <Image key={k} source={IMG[k < (c.slots[i] ?? 0) ? ORB[i] : 'esfera_gastada']} style={{ width: 18, height: 18 }} />)}</View>
        </Pressable>
      ))}
      <Pressable style={st.res} onPress={() => setTip(`Dados de golpe (d${CLASSES[c.cls].hitDie}): se gastan en un descanso corto para recuperar puntos de golpe. Quedan ${c.hitDice} de ${c.level}.`)} accessibilityRole="button" accessibilityLabel={`Dados de golpe: ${c.hitDice} de ${c.level}`}>
        <Text style={st.resName}>Dados de golpe · d{CLASSES[c.cls].hitDie}</Text>
        <View style={st.pips}>{Array.from({ length: c.level }, (_, k) => <View key={k} style={[st.pip, k < c.hitDice && st.pipOn]} />)}</View>
      </Pressable>
      {res.map(([n, v]) => <View key={n} style={st.res}><Text style={st.resName}>{n}</Text><Text style={st.kvVal}>{v}</Text></View>)}
      {SPELL_CARDS[c.cls]?.length ? (<>
        {section('Conjuros y trucos')}
        {SPELL_CARDS[c.cls]!.filter(sp => sp.from !== undefined ? c.level >= sp.from : sp.level === 0 || (sp.level === 1 && lvl[0] > 0) || (sp.level === 2 && lvl[1] > 0) || (sp.level === 3 && lvl[2] > 0)).map(sp => (
          row({ id: `spell-${sp.name}`, title: sp.name, tag: `${sp.level === 0 ? 'Truco' : `Nv. ${sp.level}`} · ${sp.cost}`, desc: sp.desc })
        ))}
      </>) : null}
      {section('Rasgos')}
      {row({ id: 'clase', title: CLASSES[c.cls].name, tag: 'Clase', desc: CLASSES[c.cls].blurb })}
      {subclassOf(c) ? row({ id: 'subclase', title: subclassOf(c)!.name, tag: 'Subclase', desc: subclassOf(c)!.blurb }) : null}
      {row({ id: 'especie', title: SPECIES[c.species].name, tag: 'Especie', desc: SPECIES[c.species].blurb })}
      {Array.from({ length: c.level }, (_, i) => i + 1).flatMap(level => (LEVEL_FEATURES[level]?.[c.cls] ?? []).map((desc, i) => {
        const name = desc.split(/[:.]/)[0];
        return row({ id: `nivel-${level}-${i}`, title: name.length < 40 ? name : `Rasgo de nivel ${level}`, tag: `Nivel ${level}`, desc });
      }))}
      {(c.feats ?? []).map(feat => row({ id: `feat-${feat}`, title: feat === 'alert' ? 'Alerta' : feat === 'savage' ? 'Atacante salvaje' : feat, tag: 'Dote', desc: feat === 'alert' ? 'Alerta: añade competencia a la iniciativa.' : feat === 'savage' ? 'Atacante salvaje: mejora el daño de un arma una vez por turno.' : feat }))}
      </>) : null}
      </View>
    </ScrollView>
    {tip ? (
      <Pressable style={st.tip} onPress={() => setTip(undefined)} accessibilityLabel="Cerrar explicación">
        <Text style={st.small}>{tip}</Text>
      </Pressable>
    ) : null}
    </View>
  );
}

function MonsterSheet({ id, info, onFlip }: { id: string; info: CardInfo; onFlip: () => void }) {
  const m = MONSTERS[id];
  return (
    <Pressable style={[st.sheet, { padding: 12 }]} onPress={onFlip} accessibilityLabel="Volver a la carta">
      <Text {...heading(1)} style={st.sheetName}>{info.name}</Text>
      <Text style={st.sheetSub}>{m.name} · {m.xp} PX</Text>
      <View style={st.row}>
        <Stat icon="icono_puntos_golpe" label="PG" value={`${Math.max(0, info.hp)}/${info.maxHp}`} />
        <Stat icon="icono_defensa" label="CA" value={`${info.ac}`} />
      </View>
      {m.attacks.map(a => (
        <Text key={a.name} style={st.small}>• {a.name}: {a.save ? `salvación ${a.save.abil.toUpperCase()} CD ${a.save.dc}` : `+${a.bonus} al ataque`}, {a.dice}{a.extra ? ` + ${a.extra.dice} ${a.extra.type}` : ''} {a.type}{a.ranged ? ' (distancia)' : ''}</Text>
      ))}
      {m.resist ? <Text style={st.small}>Resistente a: {m.resist.join(', ')}</Text> : null}
      {m.vuln ? <Text style={st.small}>Vulnerable a: {m.vuln.join(', ')}</Text> : null}
      {m.immune ? <Text style={st.small}>Inmune a: {m.immune.join(', ')}</Text> : null}
    </Pressable>
  );
}

function Stat({ icon, label, value, max, onPress }: { icon: ImgKey; label: string; value: string; max?: string; onPress?: () => void }) {
  return (
    <Pressable style={st.statBox} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${label}: ${value}${max ?? ''}`}>
      <Image source={IMG[icon]} style={{ width: 26, height: 26 }} />
      <Text style={st.statVal}>{value}{max ? <Text style={st.statMax2}>{max}</Text> : null}</Text>
      <Text style={st.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
    </Pressable>
  );
}

/** Espacios de conjuro de un personaje para su carta (solo si tiene alguno). */
export const slotsOf = (c: Char): CardInfo['slots'] => {
  const max = slotsAt(c.cls, c.level);
  return max[0] + max[1] + max[2] > 0 ? { have: [c.slots[0], c.slots[1], c.slots[2] ?? 0], max } : undefined;
};

export const charInfo = (c: Char): CardInfo => ({ name: c.name, img: c.img, hp: c.hp, maxHp: c.maxHp, ac: armorClass(c), dead: !!c.dead, slots: slotsOf(c) });

/** Una esfera por nivel de conjuro (violeta nivel 1, azul nivel 2, dorada nivel 3; gastada si no quedan), con los que quedan encima. */
const ORB: ImgKey[] = ['esfera_violeta', 'esfera_azul', 'esfera_dorada'];
export function Slots({ s, size }: { s: NonNullable<CardInfo['slots']>; size: number }) {
  const lv = [0, 1, 2].filter(i => (s.max[i] ?? 0) > 0);
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {lv.map(i => (
        <View key={i} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={IMG[s.have[i] > 0 ? ORB[i] : 'esfera_gastada']} style={{ position: 'absolute', width: size, height: size }} />
          <Text style={[st.slotNum, { fontSize: size * TYPE_FIT.slotFontRatio, lineHeight: size * TYPE_FIT.slotLineRatio, textShadowRadius: Math.max(2, size * 0.14), textShadowOffset: { width: 0, height: size * 0.04 } }]}>{s.have[i]}</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  tip: { position: 'absolute', left: 10, right: 10, top: 70, backgroundColor: '#1b140d', borderWidth: 1, borderColor: C.goldHi, borderRadius: 8, padding: 10 },
  pop: { minWidth: 30, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 6, elevation: 6 },
  popTxt: { ...TYPE.damageNumber, color: '#fff', textShadowColor: '#000', textShadowRadius: 4 },
  intent: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', zIndex: 4 },
  intentIcon: { backgroundColor: '#7a1414', borderWidth: 2, borderColor: '#e0705f', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  // Sin elevation ni sombra: en Android, al quitarlas la carta podía quedarse en negro.
  card: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#000' },
  strip: { position: 'absolute', left: 0, right: 0, backgroundColor: '#13100c', borderColor: 'rgba(214,180,120,0.45)' },
  sideEdge: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 1 },
  sideEnemy: { borderColor: '#c4473a' },
  sideParty: { borderColor: '#4f8fd6' },
  edge: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 1.5, borderColor: 'transparent' },
  edgeThin: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(176,176,170,0.7)', borderTopColor: 'rgba(214,214,206,0.85)' },
  medal: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(232,206,150,0.55)', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.8, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  band: { position: 'absolute', justifyContent: 'center' },
  // Nombre con la letra de título (Marcellus SC), como los rótulos del campo (el autor 2026-12-28).
  name: { ...TYPE.cardName, fontFamily: F.title, color: '#f0d9a8', textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center', textShadowColor: '#000', textShadowRadius: 3 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statsPlate: { bottom: 0, borderTopWidth: 1, backgroundColor: '#0e0b08' },
  stat: { flexDirection: 'row', alignItems: 'center' },
  statTxt: { ...TYPE.cardData, color: UI.ink.hi, marginLeft: 2, includeFontPadding: false, textAlignVertical: 'center', textShadowColor: '#000', textShadowRadius: 2 },
  statMax: { ...TYPE.cardSecondary, color: UI.ink.mid },
  fieldHealth: { color: '#fff3df', marginLeft: 1 },
  fieldHealthMax: { color: '#d8c6ae' },
  fieldArmor: { color: '#f6d69a', marginLeft: 1 },
  active: { borderColor: 'transparent' },
  target: { borderColor: C.damage },
  help: { borderColor: '#5fbf72' },
  support: { borderColor: '#6fa8dc' },
  stateRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  stateName: { ...TYPE.sectionTitle, color: C.goldHi },
  stateDesc: { ...TYPE.hudLog, color: C.text },
  slotNum: { ...TYPE.cardNumber, color: '#fff4dc', textShadowColor: '#000', textShadowRadius: 3, includeFontPadding: false },
  nameBand: { position: 'absolute', justifyContent: 'center' },
  orbs: { position: 'absolute', flexDirection: 'row', justifyContent: 'center', gap: 2 },
  tag: { ...TYPE.microEmphasis, position: 'absolute', alignSelf: 'center', textAlign: 'center', color: C.goldHi, backgroundColor: 'rgba(0,0,0,0.72)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 99, overflow: 'hidden' },
  deadNote: { ...TYPE.reading, color: C.textDim, textAlign: 'center', marginTop: 8, paddingHorizontal: 6 },
  noteTxt: { ...TYPE.cardNote, color: C.goldHi, textShadowColor: '#000', textShadowRadius: 6 },
  missTxt: { ...TYPE.cardMiss, color: '#d8d2c4', textShadowColor: '#000', textShadowRadius: 5 },
  downTxt: { ...TYPE.cardNumber, position: 'absolute', top: '40%', alignSelf: 'center', maxWidth: '90%', textAlign: 'center', color: C.damage },
  modalBtn: { flex: 1, minHeight: 32, paddingVertical: 2, paddingHorizontal: 10, marginVertical: 2 },
  artBg: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  artName: { ...TYPE.sectionTitle, color: C.goldHi, marginTop: 4 },
  artHint: { ...TYPE.hint, color: C.textDim },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center' },
  face: { position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden' },
  backFace: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(224,181,110,0.45)' },
  sheet: { flex: 1, backgroundColor: C.panel },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingBottom: 8, backgroundColor: '#15110c' },
  sheetPortrait: { width: 58, height: 72, borderRadius: 6, overflow: 'hidden', borderWidth: 1, borderColor: '#c9a25a' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  chip: { ...TYPE.micro, paddingHorizontal: 7, paddingVertical: 1, borderWidth: 1, borderRadius: 99, overflow: 'hidden' },
  sheetTabs: { flexDirection: 'row', gap: 3, padding: 3, marginHorizontal: 8, marginBottom: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(224,181,110,0.12)' },
  sheetTab: { flex: 1, flexDirection: 'row', gap: 4, paddingHorizontal: 2, paddingVertical: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  sheetTabActive: { backgroundColor: 'rgba(224,181,110,0.14)', borderWidth: 1, borderColor: 'rgba(224,181,110,0.35)' },
  sheetTabText: { ...TYPE.caption, color: C.textDim, flexShrink: 1 },
  sheetName: { ...TYPE.modalTitle, color: C.goldHi },
  sheetSub: { ...TYPE.subtitle, color: C.textDim },
  section: { ...TYPE.upperLabel, color: '#b8894a', marginTop: 6, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  abilGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginBottom: 6 },
  abil: { width: '31.5%', alignItems: 'center', paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(224,181,110,0.14)', backgroundColor: 'rgba(255,255,255,0.025)' },
  abilName: { ...TYPE.microEmphasis, color: '#b8894a' },
  abilVal: { ...TYPE.statLarge, color: C.text, marginVertical: 1 },
  abilSave: { ...TYPE.micro, color: '#8d857a' },
  statBox: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(224,181,110,0.14)', backgroundColor: 'rgba(255,255,255,0.025)' },
  statVal: { ...TYPE.statValue, color: C.text },
  statMax2: { ...TYPE.caption, color: '#8d857a' },
  statLabel: { ...TYPE.micro, color: '#8d857a' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderColor: 'rgba(224,181,110,0.1)' },
  kvKey: { ...TYPE.caption, color: '#c9bca6' },
  kvVal: { ...TYPE.captionEmphasis, color: C.text },
  res: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: 'rgba(224,181,110,0.1)' },
  resName: { ...TYPE.caption, color: '#c9bca6' },
  pips: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, justifyContent: 'flex-end', maxWidth: '55%' },
  pip: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: '#8a6a2c', transform: [{ rotate: '45deg' }], margin: 2 },
  pipOn: { backgroundColor: C.goldHi, borderColor: C.goldHi },
  feat: { paddingVertical: 9, borderBottomWidth: 1, borderColor: 'rgba(224,181,110,0.1)' },
  featName: { ...TYPE.smallTitle, color: C.goldHi, flex: 1 },
  featTag: { ...TYPE.micro, color: '#8d857a', marginHorizontal: 6 },
  small: { ...TYPE.reading, color: C.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 6 },
  slot: { width: 58, height: 58, borderWidth: 1, borderColor: 'rgba(224,181,110,0.16)', borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  slotSel: { borderColor: C.goldHi, borderWidth: 1.5, backgroundColor: 'rgba(224,181,110,0.12)' },
  slotOn: { borderColor: 'rgba(224,181,110,0.5)' },
  stackN: { ...TYPE.hudEmphasis, position: 'absolute', right: 3, bottom: 1, color: C.goldHi, textShadowColor: '#000', textShadowRadius: 3 },
  onMark: { position: 'absolute', right: 3, top: 3, width: 14, height: 14, borderRadius: 7, backgroundColor: C.goldHi, alignItems: 'center', justifyContent: 'center' },
  equipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  equip: { flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(224,181,110,0.3)', backgroundColor: 'rgba(224,181,110,0.06)' },
  equipSlot: { ...TYPE.micro, color: '#8d857a' },
  equipName: { ...TYPE.hudLogEmphasis, color: C.text },
  itemBox: { marginTop: 10, padding: 10, borderWidth: 1, borderColor: 'rgba(224,181,110,0.3)', borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.3)' },
  itemName: { ...TYPE.smallTitle, color: C.goldHi, marginBottom: 2 },
  featureCard: { borderWidth: 1, borderColor: C.border, borderRadius: 7, backgroundColor: '#211f1a', padding: 8, marginBottom: 5 },
  featureTitle: { ...TYPE.sectionTitle, color: C.goldHi },
});
