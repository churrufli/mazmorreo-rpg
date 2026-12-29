import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Despedida } from '../ui/Despedida';
import { Animated, Easing, Image, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { mdiBullseyeArrow, mdiChevronDown, mdiChevronUp, mdiCogOutline, mdiInformationOutline, mdiSwordCross, mdiHomeVariant, mdiKeyVariant, mdiScriptTextOutline } from '@mdi/js';
import { LogModal } from '../ui/LogModal';
import { Settings } from '../ui/Settings';
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, Mask, Path, Pattern, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useRuedaZoom } from '../ui/rueda';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG, ImgKey } from '../assets';
import { C, TYPE } from '../theme';
import { WEB_BAR } from '../platform';
import { useStore } from '../store';
import { hasPortraitFrame } from '../data/portraitFrames';
import { SvgFaceImage } from '../ui/FaceImage';
import { Escena } from '../ui/Escena';
import { firstFoe, sceneById, sceneSpent } from '../engine/escenas';
import { dying, medic } from '../engine/muerte';
import { neighbors, townRest, rereadAt, sceneOn, sceneFight, wonCell, itemOutside, FLOOR_PROPS, OVER_PROPS, bossEncounter, contentById, npcSpots, pendingAllies, zoneProgress, objective, objectiveHints, Hex, KEY_ITEM, atTownRest, blockedCells, bridgedWater, keyCell, cellMap, hereKey, hkey, passable, disarmBonus, disarmAdv, plan, previousZone, visibleCells, zoneArt, zoneById, cellarParent } from '../engine/dungeon';
import { ADVS, TOWNS, advOf } from '../engine/aventuras';
import { CLASSES, ITEMS, SKILLS } from '../data/srd';
import { STUDY_DC, foeCount, knownTraits, sneakDc, studyWho, talked } from '../engine/sorpresa';
import { MONSTERS } from '../data/srd';
import { CardInfo, CardModal, Slots, charInfo } from '../ui/Card';
import { Dialogue, FadeIn, HOLD_MS, Message, Portrait, Recap } from '../ui/Overlays';
import { Bar, Btn, Icon, Panel, heading } from '../ui/kit';
import { fxFull, useFxMode } from '../ui/movimiento';
import { AmbienteAgua, AmbienteAire, AmbienteSuelo, Vineta, useAmbientActive } from '../ui/ambiente';
import { ElementoMapa } from '../ui/ElementoMapa';
import { AcertijoMapa } from '../ui/AcertijoMapa';
import { pieceCells } from '../engine/acertijos';
import { DadosMarcados } from '../ui/DadosMarcados';
import { elemBlocked, elemPasses, elemState, zoneElements } from '../engine/elementos';
import { getDevOpt } from '../storage';
import { Char, MAX_ITEMS, diceToHeal, skillBonus, isDown, needsRest, shortRestGain, sightRadius } from '../engine/rules';
import type { Game } from '../engine/game';
import { FeatPicker } from '../ui/FeatPicker';

const S = 30; // radio del hexágono en píxeles
const SQ3 = Math.sqrt(3);
const center = (q: number, r: number) => [S * SQ3 * (q + r / 2), S * 1.5 * r];
/** Casilla hexagonal bajo un punto del plano (redondeo cúbico). */
const hexAt = (x: number, y: number): Hex => {
  const r = y / (1.5 * S), q = x / (S * SQ3) - r / 2, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
};
const hexPts = (x: number, y: number, s = S) =>
  [0, 1, 2, 3, 4, 5].map(i => { const a = (Math.PI / 180) * (60 * i - 30); return `${x + s * Math.cos(a)},${y + s * Math.sin(a)}`; }).join(' ');

/** Lados del hexágono en el mismo orden que sus vértices (desde la derecha, en sentido horario). */
const EDGE_DIRS: Hex[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

/** Solo la frontera suelo–muro visible; no dibuja líneas entre casillas de suelo. */
function wallOutline(cells: Hex[], walls: Set<string>): string {
  const segments: string[] = [];
  for (const [q, r] of cells) {
    const [x, y] = center(q, r);
    EDGE_DIRS.forEach(([dq, dr], i) => {
      if (!walls.has(hkey([q + dq, r + dr]))) return;
      const a = (Math.PI / 180) * (60 * i - 30), b = a + Math.PI / 3;
      segments.push(`M${x + S * Math.cos(a)},${y + S * Math.sin(a)}L${x + S * Math.cos(b)},${y + S * Math.sin(b)}`);
    });
  }
  return segments.join(' ');
}

/** Objetos del mapa 5.97-5.192: su id es el nombre de su imagen. */
const OBJETOS: ImgKey[] = [
  'entibado_farol', 'vagoneta_volcada', 'herramientas_apoyadas', 'parapeto_vigia', 'montacargas_mina', 'roca_tiza', 'manantial_agua_negra',
  'banco_trabajo', 'tablero_avisos', 'campana_alarma', 'bolsa_suministros', 'poste_cadenas_grilletes', 'capullo_seda', 'rejilla_respiradero',
  'porton_enano', 'brasero', 'balanza_enana', 'estanteria_tablillas', 'mesa_piedra_bancos', 'velas_funerarias', 'nicho_funerario', 'cuenco_ofrendas',
  'urnas_funerarias', 'caja_pergaminos', 'asiento_guardia', 'columna_rota', 'monje_arrodillado', 'mesa_alquimia', 'libros_apilados',
  'fuente_serenidad', 'sello_umbria', 'compuerta_canal', 'sellos_rotos', 'trono_piedra', 'estandarte_raido', 'carromato_volcado', 'farol_poste',
  'surcos_raices', 'hoguera_apagada', 'helechos', 'roble_hueco', 'hacha_raiz', 'campanillas_hueso', 'petate_abandonado', 'poste_cintas',
  'poza_resina', 'tronco_sangrado', 'arbol_marcado', 'juncos_cienaga', 'nido_arpia', 'caseta_pilotes', 'dolmen_tumulo', 'estacas_camino',
  'cautivo_raices', 'pilar_raiz', 'pedestal_manos', 'rostro_corteza', 'losa_promesa', 'raiz_helada', 'ventisquero', 'hornacina', 'baliza',
  'esqueleto_sentado', 'cepo', 'trampas_kobold', 'yunque', 'carretilla_porteadores', 'puerta_escarcha', 'reloj_agua', 'valvulas', 'monedas_hielo',
  'arco_hielo', 'monton_arena', 'guardian_arcilla', 'tinajas', 'puerta_atrancada', 'pozo_seco', 'catre_piedra', 'escudos_bronce', 'cestas_tributo',
  'ataud_plomo', 'sarcofago_aplastado', 'abismo', 'ganchos_carne', 'cobra_bronce', 'estatua_destrozada', 'persona_petrificada', 'pertenencias',
  'setas_luminosas', 'trono_barro', 'pozo_engendro', 'jaula_cana', 'pepinos_azules', 'trono_reyes',
];

const PROP: Record<string, ImgKey> = {
  ...Object.fromEntries(OBJETOS.map(k => [k, k])),
  mine_cart: 'vagoneta', rails: 'railes', torch: 'antorcha', stairs: 'escaleras', rubble: 'escombros', column: 'columna',
  altar: 'altar', sarcophagus: 'sarcofago', crystal: 'cristal', water: 'agua_oscura',
  big_tree: 'arbol_grande', fallen_tree: 'arbol_caido', standing_stone: 'piedra_erguida', swamp_water: 'agua_cienaga',
  thorn_bush: 'arbusto_espinoso', mossy_rock: 'roca_musgo', web: 'tela_arana', mushrooms: 'setas', cabin: 'cabana',
  bridge: 'puente', druid_altar: 'altar_druidico', stump: 'tocon', totem: 'totem',
  pine: 'pino_nevado', fallen_pine: 'pino_caido', snow_rock: 'roca_nieve', ice_pillar: 'pilar_hielo', frozen_pool: 'charca_helada',
  crevasse: 'grieta_hielo', snow_cabin: 'cabana_tramperos', dwarf_statue: 'estatua_enano', forge: 'forja_enana',
  bone_pile: 'monton_huesos', dragon_hoard: 'tesoro_dragon',
  lectern: 'atril_libro', barrels: 'barriles_cajas', milestone: 'hito_piedra', gravestone: 'lapida', desk: 'mesa_papeles',
  walkway: 'pasarela', pedestal: 'pedestal', root_arch: 'raiz_arqueada', ore_sacks: 'sacos_mineral', cell_bars: 'celda_reja',
  serpent_statue: 'estatua_dios_serpiente', serpent_sarcophagus: 'sarcofago_serpiente', flame_pit: 'pozo_llama', barnacles: 'percebes',
};

/** Decorados planos del suelo, que se recortan como la casilla. */
const HEX_PROPS = new Set(['water', 'swamp_water', 'poza_resina', 'abismo']);

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);

/** Resplandor breve en las casillas de un camino descubierto mediante una decisión. */
function PathGlow({ points }: { points: string }) {
  const light = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.sequence([Animated.timing(light, { toValue: 0.75, duration: 300, useNativeDriver: false }), Animated.timing(light, { toValue: 0, duration: 500, useNativeDriver: false })]);
    Animated.loop(anim, { iterations: 3 }).start();
    return () => light.stopAnimation();
  }, [light]);
  return <AnimatedPolygon points={points} fill="#f8d56c" opacity={light} />;
}


const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Hoguera, escalera o entrada que ya trae el mapa pintado: en vez de repetirla con un icono encima,
 * un brillo dorado suave que late para que se vea que se puede usar (el autor 2026-12-23).
 */
function Brillo({ x, y }: { x: number; y: number }) {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.85, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 0.35, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    a.start();
    return () => a.stop();
  }, [v]);
  return <AnimatedCircle cx={x} cy={y} r={S * 0.95} fill="url(#brillo)" opacity={v} />;
}

/** Casilla que acaba de aparecer entre la niebla: un velo negro que se desvanece. */
function Reveal({ points, delay }: { points: string; delay: number }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => { Animated.timing(v, { toValue: 0, duration: 650, delay, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [v, delay]);
  return <AnimatedPolygon points={points} fill="#000" opacity={v} />;
}


/**
 * Suelo y paredes de la zona, con las casillas que se tocan para andar. Va en su propio lienzo y solo se
 * redibuja cuando cambia lo que se ve (niebla, puertas abiertas, casillas pisadas), no en cada paso del grupo.
 */
const Ground = memo(function Ground({ zone, box, art, vis, pass, blocked, rooms, visited, onTap }: {
  zone: string; box: { minX: number; minY: number; w: number; h: number }; art: ReturnType<typeof zoneArt>; vis: Set<string>; visKey: string;
  pass: Set<string>; blocked: Set<string>; rooms: Map<string, number>; visited: string[]; onTap: { current: (h: Hex) => void };
}) {
  const zp = plan(zone);
  const X = (x: number) => x - box.minX;
  const Y = (y: number) => y - box.minY;
  // Paredes: casillas visibles que no son suelo.
  const floor = (k: string) => pass.has(k) || blocked.has(k);
  const walls: string[] = [];
  for (const k of vis) if (!floor(k)) walls.push(k);
  const pintado = art.plano;
  const inPlan = new Set(zp.cells.map(([q, r]) => hkey([q, r])));
  // Las casillas del plano junto a lo visible también entran en el recorte (oscurecidas por la niebla): si no,
  // el margen de los muros de fuera deja un pico negro sobre el suelo aún no visto (el autor 2026-11-30).
  const clipCells = new Set(vis);
  if (pintado) for (const k of vis) for (const n of neighbors(k.split(',').map(Number) as Hex)) if (inPlan.has(hkey(n))) clipCells.add(hkey(n));
  // Pasadizo secreto sin descubrir (casilla del plano que no es suelo): se funde con una sombra en vez de taparlo con
  // una baldosa de muro que desentonaba con el mapa pintado (el autor 2026-12-06).
  const sombras = pintado ? [...clipCells].filter(k => inPlan.has(k) && !floor(k)) : [];
  const outline = wallOutline(zp.cells.filter(([q, r]) => vis.has(hkey([q, r])) && floor(hkey([q, r]))).map(([q, r]) => [q, r] as Hex), new Set(walls));
  return (
    <Svg width={box.w} height={box.h}>
      <Defs>
              <Pattern id="floor" patternUnits="userSpaceOnUse" width={128} height={128}>
                <SvgImage href={IMG[art.floor]} width={128} height={128} />
              </Pattern>
              <Pattern id="wall" patternUnits="userSpaceOnUse" width={128} height={128}>
                <SvgImage href={IMG[art.wall]} width={128} height={128} />
              </Pattern>
              {/* Lo de fuera del plano se recorta con más margen para no comerse el grosor de los muros pintados (el autor 2026-11-30). */}
              {pintado ? <ClipPath id="vista">{[...clipCells].map(k => { const [x, y] = center(...(k.split(',').map(Number) as Hex)); return <Polygon key={k} points={hexPts(X(x), Y(y), inPlan.has(k) ? S + 0.5 : S * 1.8)} />; })}</ClipPath> : null}
              {/* Niebla de la zona pintada (el autor 2026-11-30): luz difuminada alrededor de lo pisado; lo que solo se ve queda en penumbra. */}
              {pintado ? <RadialGradient id="sombra"><Stop offset="0" stopColor="#000" stopOpacity={1} /><Stop offset="0.5" stopColor="#000" stopOpacity={0.95} /><Stop offset="1" stopColor="#000" stopOpacity={0} /></RadialGradient> : null}
              {pintado ? <RadialGradient id="luz"><Stop offset="0" stopColor="#fff" stopOpacity={1} /><Stop offset="0.6" stopColor="#fff" stopOpacity={1} /><Stop offset="1" stopColor="#fff" stopOpacity={0} /></RadialGradient> : null}
              {pintado ? (
                <Mask id="niebla" maskUnits="userSpaceOnUse" x={0} y={0} width={box.w} height={box.h}>
                  <Rect x={0} y={0} width={box.w} height={box.h} fill="#000" />
                  {/* Lo que se ve sin pisar (también lo que desvela una decisión) queda en penumbra, para que sus objetos no floten en negro. */}
                  {[...vis].filter(k => floor(k) && !visited.includes(k)).map(k => { const [x, y] = center(...(k.split(',').map(Number) as Hex)); return <Circle key={`d${k}`} cx={X(x)} cy={Y(y)} r={S * 2.2} fill="url(#luz)" opacity={0.55} />; })}
                  {/* Los muros que ya se ven también se iluminan: en cualquier borde se nota que no se puede pasar (el autor 2026-12-03). */}
                  {walls.filter(k => !visited.includes(k)).map(k => { const [x, y] = center(...(k.split(',').map(Number) as Hex)); return <Circle key={`m${k}`} cx={X(x)} cy={Y(y)} r={S * 1.7} fill="url(#luz)" opacity={0.7} />; })}
                  {visited.map(k => { const [x, y] = center(...(k.split(',').map(Number) as Hex)); return <Circle key={k} cx={X(x)} cy={Y(y)} r={S * 3.2} fill="url(#luz)" />; })}
                </Mask>
              ) : null}
      </Defs>
            {/* Zona pintada (el autor 2026-11-29): la ilustración hace de suelo y paredes, recortada a lo que se ve.
                clipRule nonzero: en Android el recorte va por defecto en evenodd y los hexágonos solapados dejaban triángulos negros. */}
            {pintado ? <SvgImage href={IMG[pintado.img]} x={X(0)} y={Y(0)} width={pintado.w} height={pintado.h} preserveAspectRatio="none" clipPath="url(#vista)" clipRule="nonzero" mask="url(#niebla)" /> : null}
            {sombras.map(k => { const [x, y] = center(...(k.split(',').map(Number) as Hex)); return <Circle key={`s${k}`} cx={X(x)} cy={Y(y)} r={S * 1.6} fill="url(#sombra)" />; })}
            {walls.map(k => {
              // En la zona pintada no se dibujan baldosas de muro: la ilustración ya pinta las paredes.
              if (pintado) return null;
              const [q, r] = k.split(',').map(Number);
              const [x, y] = center(q, r);
              return (
                <G key={`w${k}`}>
                  <Polygon points={hexPts(X(x), Y(y))} fill="url(#wall)" stroke="#000" strokeWidth={1} />
                  {art.wallDim ? <Polygon points={hexPts(X(x), Y(y))} fill="#000" opacity={art.wallDim} /> : null}
                </G>
              );
            })}
            {zp.cells.map(([q, r]) => {
              const k = hkey([q, r]);
              if (!vis.has(k) || !floor(k)) return null;
              const [x, y] = center(q, r);
              const seen = visited.includes(k);
              return (
                <G key={k}>
                  <Polygon points={hexPts(X(x), Y(y))} fill={pintado ? 'none' : 'url(#floor)'} stroke="#1a120a" strokeOpacity={pintado ? (seen ? 0.45 : 0.15) : 1} strokeWidth={pintado ? 1 : 1.5} />
                  {!seen && !blocked.has(k) && !pintado ? <Polygon points={hexPts(X(x), Y(y))} fill="#000" opacity={0.5} /> : null}
                  {!pintado && rooms.get(k) === -1 ? <Polygon points={hexPts(X(x), Y(y))} fill="#000" opacity={0.18} /> : null}
                </G>
              );
            })}
            {/* Un relieve oscuro y fino en la unión con el muro, sin remarcar toda la cuadrícula. */}
            {pintado ? null : <Path d={outline} transform={`translate(${-box.minX},${-box.minY})`} fill="none" stroke="#080604" strokeOpacity={1} strokeWidth={3.5} strokeLinecap="round" pointerEvents="none" />}
            {zp.cells.map(([q, r]) => {
              const k = hkey([q, r]);
              if (!vis.has(k) || !pass.has(k)) return null;
              const [x, y] = center(q, r);
              return <Polygon key={`t${k}`} points={hexPts(X(x), Y(y))} fill="#000" fillOpacity={0.01} onPress={() => onTap.current([q, r] as Hex)} />;
            })}
    </Svg>
  );
}, (a, b) => a.visKey === b.visKey && a.box === b.box);

/**
 * Ficha compacta del grupo durante la exploración (el autor 2026-12-01): retrato, nombre, vida, CA y conjuros.
 * El escenario manda; tocarla abre la carta y la ficha. En combate siguen las cartas completas.
 * Solo se redibuja si cambia lo que enseña (no en cada paso).
 */
const PartyRow = memo(function PartyRow({ info, id, dead, onOpen }: { info: CardInfo; id: string; dead: boolean; onOpen: (id: string) => void }) {
  const down = !dead && info.hp <= 0;
  return (
    <Pressable onPress={() => onOpen(id)} onLongPress={() => onOpen(id)} accessibilityRole="button" accessibilityLabel={`${info.name}: ${dead ? 'muerto' : down ? 'caído' : `${info.hp} de ${info.maxHp} PG`}, CA ${info.ac}. Toca para ver su carta.`}
      style={({ pressed }) => [st.member, dead && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Portrait img={info.img} size={36} />
      <View style={{ flex: 1, marginLeft: 8, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={st.memberName} numberOfLines={1}>{info.name.split(' ')[0]}</Text>
          <View style={{ flex: 1 }} />
          {info.slots ? <Slots s={info.slots} size={15} /> : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
          <View style={{ flex: 1, marginRight: 6 }}><Bar value={dead ? 0 : Math.max(0, info.hp)} max={info.maxHp} height={4} /></View>
          {dead || down ? <Text style={[st.memberHp, { color: '#e0866f' }]}>{dead ? 'Muerto' : 'Caído'}</Text>
            : <Text style={st.memberHp}>{info.hp}<Text style={st.memberMax}>/{info.maxHp}</Text></Text>}
          <View style={st.memberAc}>
            <Image source={IMG.icono_defensa} style={{ width: 14, height: 14 }} />
            <Text style={st.memberHp}>{info.ac}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}, (a, b) => a.dead === b.dead && JSON.stringify(a.info) === JSON.stringify(b.info));

/** Zonas en las que el suelo tiembla al llegar (la isla que despierta). */
const TREMOR_ZONES = ['c3', 'c4'];

export function Explore() {
  const { game, queue, walking, walkTo, walkStep, next, rest, trapChoice, approach, edit, zoom, setZoom, goTown, drop, pickUp, sceneChoose, sceneLeave, swapOut, reread, devPass, stabilize, leaveAsk, leave } = useStore();
  const g = game!;
  const ins = useSafeAreaInsets();
  // El menú web cabe en el extremo de la primera fila; no necesita una fila vacía.
  const headerTop = Math.max(0, ins.top - WEB_BAR);
  const win = useWindowDimensions();
  // Daño fuera de combate (trampas): número rojo sobre la carta pequeña de quien lo recibe.
  const hpBefore = useRef<Record<string, number>>({});
  const [hits, setHits] = useState<Record<string, { n: number; k: number }>>({});
  useEffect(() => {
    const now: Record<string, { n: number; k: number }> = {};
    for (const c of g.party) {
      const was = hpBefore.current[c.id];
      if (was !== undefined && c.hp < was) now[c.id] = { n: was - c.hp, k: Date.now() };
      hpBefore.current[c.id] = c.hp;
    }
    if (Object.keys(now).length) setHits(h => ({ ...h, ...now }));
  }, [g.party]);
  const [view, setView] = useState({ w: win.width, h: win.height });
  const [sheet, setSheet] = useState<string>();
  const [showLog, setShowLog] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [showOpts, setShowOpts] = useState(false);
  const [restDice, setRestDice] = useState<Record<string, number>>({});
  const [showInfo, setShowInfo] = useState(false);
  const [roomTip, setRoomTip] = useState<{ n: number; text: string }>();
  useEffect(() => setRoomTip(undefined), [g.zone, hkey(g.pos)]); // eslint-disable-line react-hooks/exhaustive-deps
  const zp = plan(g.zone);
  const art = zoneArt(g.zone);

  const box = useMemo(() => {
    const pts = zp.cells.map(([q, r]) => center(q, r));
    const minX = Math.min(...pts.map(p => p[0])) - S * 3, minY = Math.min(...pts.map(p => p[1])) - S * 3;
    const maxX = Math.max(...pts.map(p => p[0])) + S * 3, maxY = Math.max(...pts.map(p => p[1])) + S * 3;
    return { minX, minY, w: maxX - minX, h: maxY - minY };
  }, [zp]);
  const X = (x: number) => x - box.minX;
  const Y = (y: number) => y - box.minY;

  const dev = getDevOpt('mapa');
  const vis = useMemo(() => visibleCells(g, dev), [g, dev]);
  const devPasar = getDevOpt('superar');
  const pass = useMemo(() => passable(g, g.zone), [g]);
  // Las rejas cerradas se dibujan como suelo con la reja encima, pero no se pisan.
  const blocked = useMemo(() => {
    const gates = plan(g.zone).marks.filter(m => m.kind === 'gate' && !g.done.includes(m.id)).map(m => `${m.q},${m.r}`);
    // Lo que hay tras un secreto sin descubrir no se dibuja (tampoco sin niebla): ni suelo ni decorados.
    const hidden = new Set(plan(g.zone).marks.filter(m => m.kind === 'secret' && !g.found.includes(m.id)).flatMap(m => m.path ?? []));
    // Elementos dinámicos cerrados (roca, verja...): también suelo con su elemento encima.
    return new Set([...blockedCells(g.zone), ...gates, ...elemBlocked(g, g.zone)].filter(k => !hidden.has(k)));
  }, [g]);
  const rooms = useMemo(() => cellMap(g.zone), [g.zone]);
  const pieces = pieceCells(g.zone);
  const elems = zoneElements(g.zone).map(el => ({ el, state: elemState(g, el) }));
  // Elemento que se abre (o se cierra): su casilla se ilumina como un pasadizo recién descubierto.
  const prevElems = useRef<{ zone: string; open: Record<string, boolean> } | undefined>(undefined);
  useEffect(() => {
    const before = prevElems.current;
    const open = Object.fromEntries(elems.map(({ el, state }) => [el.id, elemPasses(el, state)]));
    prevElems.current = { zone: g.zone, open };
    if (!before || before.zone !== g.zone) return;
    const changed = elems.filter(({ el }) => before.open[el.id] !== undefined && before.open[el.id] !== open[el.id]).map(({ el }) => el.at);
    if (changed.length) pendingPaths.current = [...pendingPaths.current, ...changed];
  }, [g]); // eslint-disable-line react-hooks/exhaustive-deps

  // Por casillas ya pisadas se anda más deprisa (volver por lo explorado); la marcha sigue parándose en cada evento.
  const quick = useRef(false);
  useEffect(() => {
    if (!walking.length) return;
    quick.current = g.visited.includes(hkey(walking[0]));
    const t = setTimeout(walkStep, quick.current ? 130 : 190); // Por lo ya visto, algo más despacio que antes (el autor 2026-11-25).
    return () => clearTimeout(t);
  }, [walking, walkStep]); // eslint-disable-line react-hooks/exhaustive-deps

  // Casillas que aparecen entre la niebla en este paso.
  const prevVis = useRef<{ zone: string; set: Set<string> } | undefined>(undefined);
  const [reveals, setReveals] = useState<{ k: string; n: number }[]>([]);
  const prevFound = useRef<{ zone: string; ids: string[] } | undefined>(undefined);
  const [newPaths, setNewPaths] = useState<{ k: string; n: number }[]>([]);
  const pendingPaths = useRef<string[]>([]);
  // También iluminar los accesos abiertos por palanca: se registran en done, no en found.
  const prevOpened = useRef<{ zone: string; ids: string[] } | undefined>(undefined);
  // Casillas que parpadean al descubrir un secreto: su pasadizo o, si solo guarda un cofre sin pasadizo
  // (casi todos los de la isla), la casilla del cofre (el autor 2026-12-16: allí no parpadeaba nada).
  const secretCells = (id: string): string[] => {
    const m = zp.marks.find(x => x.id === id && x.kind === 'secret');
    if (m) return m.path?.length ? m.path : [`${m.q},${m.r}`];
    const to = contentById(id)?.c.reveals;
    const chest = to?.startsWith('chest:') ? zp.marks.find(x => x.id === to.slice(6)) : undefined;
    return chest ? [`${chest.q},${chest.r}`] : [];
  };
  useEffect(() => {
    const before = prevOpened.current;
    prevOpened.current = { zone: g.zone, ids: [...g.done] };
    if (!before || before.zone !== g.zone) return;
    const opened = zp.marks.filter(m => m.kind === 'gate' && g.done.includes(m.id) && !before.ids.includes(m.id));
    if (opened.length) pendingPaths.current = [...pendingPaths.current, ...opened.map(m => `${m.q},${m.r}`)];
  }, [g.zone, g.done, zp]);
  useEffect(() => {
    const before = prevFound.current;
    prevFound.current = { zone: g.zone, ids: [...g.found] };
    if (!before || before.zone !== g.zone) return;
    const cells = g.found.filter(id => !before.ids.includes(id)).flatMap(secretCells);
    if (cells.length) pendingPaths.current = [...pendingPaths.current, ...cells];
  }, [g.zone, g.found, zp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const before = prevVis.current;
    prevVis.current = { zone: g.zone, set: vis };
    if (!before || before.zone !== g.zone) { setReveals([]); return; }
    const added = [...vis].filter(k => !before.set.has(k));
    if (added.length) setReveals(added.map((k, i) => ({ k, n: Date.now() + i })));
  }, [vis, g.zone]);

  // Cámara: sigue al héroe con suavidad; un dedo la desplaza y dos dedos acercan o alejan.
  const [px, py] = center(g.pos[0], g.pos[1]);
  const hx = useRef(new Animated.Value(X(px))).current;
  const hy = useRef(new Animated.Value(Y(py))).current;
  const scale = useRef(new Animated.Value(zoom)).current;
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  // Cada paso, la ficha del grupo se levanta un poco y vuelve a posarse (solo con efectos completos).
  const bob = useRef(new Animated.Value(0)).current;
  const lastPos = useRef({ x: X(px), y: Y(py) });
  // Si el jugador ha arrastrado el mapa, la cámara respeta ese desplazamiento mientras el grupo camina;
  // vuelve a centrarse en el héroe con la siguiente orden de movimiento.
  const dragged = useRef(false);
  const walkingNow = walking.length > 0;
  useEffect(() => {
    if (!walkingNow || !dragged.current) return;
    dragged.current = false;
    Animated.timing(pan, { toValue: { x: 0, y: 0 }, duration: 300, useNativeDriver: true }).start();
  }, [walkingNow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const to = { x: X(px), y: Y(py) };
    const far = Math.hypot(to.x - lastPos.current.x, to.y - lastPos.current.y) > S * 4;
    lastPos.current = to;
    if (far) { hx.setValue(to.x); hy.setValue(to.y); pan.setValue({ x: 0, y: 0 }); dragged.current = false; return; }
    if (fxFull()) { bob.setValue(0); Animated.timing(bob, { toValue: 1, duration: quick.current ? 155 : 235, easing: Easing.linear, useNativeDriver: true }).start(); }
    Animated.parallel([
      // En el hilo nativo: la cámara y la ficha se deslizan sin tirones aunque el mapa se esté redibujando.
      Animated.timing(hx, { toValue: to.x, duration: quick.current ? 155 : 235, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(hy, { toValue: to.y, duration: quick.current ? 155 : 235, easing: Easing.linear, useNativeDriver: true }),
      ...(dragged.current ? [] : [Animated.timing(pan, { toValue: { x: 0, y: 0 }, duration: 300, useNativeDriver: true })]),
    ]).start();
  }, [px, py, box]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomNow = useRef(zoom);
  useEffect(() => { const id = scale.addListener(v => { zoomNow.current = v.value; }); return () => scale.removeListener(id); }, [scale]);
  const gesture = useRef<{ s0: number; d0?: number; p0: { x: number; y: number } }>({ s0: 1, p0: { x: 0, y: 0 } });
  // Tocar en la oscuridad (donde ninguna casilla recoge el toque): el grupo avanza hacia allí hasta toparse con algo.
  const darkTap = useRef<(x: number, y: number) => void>(() => undefined);
  darkTap.current = (x, y) => {
    const z = zoomNow.current, p = { x: (pan.x as any)._value, y: (pan.y as any)._value };
    const lx = lastPos.current.x + (x - view.w / 2 - p.x) / z, ly = lastPos.current.y + (y - view.h * 0.42 - p.y) / z;
    walkTo(hexAt(lx + box.minX, ly + box.minY));
  };
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (e, gs) => e.nativeEvent.touches.length >= 2 || Math.abs(gs.dx) + Math.abs(gs.dy) > 12,
    onPanResponderGrant: () => {
      pan.stopAnimation();
      gesture.current = { s0: zoomNow.current, p0: { x: (pan.x as any)._value, y: (pan.y as any)._value } };
    },
    onPanResponderMove: (e, gs) => {
      const t = e.nativeEvent.touches;
      if (t.length >= 2) {
        const d = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
        if (!gesture.current.d0) gesture.current.d0 = d;
        scale.setValue(Math.max(0.5, Math.min(2.6, gesture.current.s0 * (d / gesture.current.d0))));
      } else if (!gesture.current.d0) { dragged.current = true; pan.setValue({ x: gesture.current.p0.x + gs.dx, y: gesture.current.p0.y + gs.dy }); }
    },
    onPanResponderRelease: (_e, gs) => {
      if (!gesture.current.d0 && Math.abs(gs.dx) + Math.abs(gs.dy) < 12) darkTap.current(gs.x0, gs.y0);
      setZoom(zoomNow.current);
    },
    onPanResponderTerminate: () => setZoom(zoomNow.current),
  }), [pan, scale, setZoom]);

  // Web en escritorio: la rueda del ratón acerca y aleja el mapa, con los mismos límites que el pellizco.
  const wheelSave = useRef<ReturnType<typeof setTimeout>>(undefined);
  useRuedaZoom('mazmorreo-map', f => {
    scale.setValue(Math.max(0.5, Math.min(2.6, zoomNow.current * f)));
    clearTimeout(wheelSave.current);
    wheelSave.current = setTimeout(() => setZoom(zoomNow.current), 300);
  });

  // Punto del mapa que queda en el centro de la vista: el héroe (más el desplazamiento del dedo).
  const sx = view.w / 2, sy = view.h * 0.42;
  const cx = box.w / 2, cy = box.h / 2;
  const tx = Animated.add(Animated.subtract(sx - cx, Animated.multiply(scale, Animated.add(hx, -cx))), pan.x);
  const ty = Animated.add(Animated.subtract(sy - cy, Animated.multiply(scale, Animated.add(hy, -cy))), pan.y);

  // Tocar una casilla: siempre la orden de ahora, aunque el suelo no se redibuje.
  const tapRef = useRef(walkTo);
  tapRef.current = walkTo;

  const head = queue[0];
  useEffect(() => {
    if (head || !pendingPaths.current.length) return;
    const n = Date.now();
    setNewPaths(pendingPaths.current.map(k => ({ k, n })));
    pendingPaths.current = [];
    const t = setTimeout(() => setNewPaths(current => current[0]?.n === n ? [] : current), 2700);
    return () => clearTimeout(t);
  }, [head, g.found, g.done]);
  // Secreto recién descubierto: el mapa se desplaza hasta él y lo ilumina; lo siguiente (un combate, por ejemplo) espera a que se vea (el autor 2026-11-13).
  useEffect(() => {
    if (head?.kind !== 'look') return;
    const cells = secretCells(head.id);
    pendingPaths.current = pendingPaths.current.filter(k => !cells.includes(k));
    if (!cells.length) { next(); return; }
    const n = Date.now();
    setNewPaths(cells.map(k => ({ k, n })));
    const pts = cells.map(k => { const [q, r] = k.split(',').map(Number); const [x, y] = center(q, r); return { x: X(x), y: Y(y) }; });
    const mx = pts.reduce((t, p) => t + p.x, 0) / pts.length, my = pts.reduce((t, p) => t + p.y, 0) / pts.length;
    const z = zoomNow.current;
    dragged.current = true;
    Animated.timing(pan, { toValue: { x: -(mx - lastPos.current.x) * z, y: -(my - lastPos.current.y) * z }, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    // El brillo se apaga solo aunque ya haya empezado lo siguiente.
    setTimeout(() => setNewPaths(c => (c[0]?.n === n ? [] : c)), 2700);
    const t = setTimeout(next, 2300);
    return () => clearTimeout(t);
  }, [head]); // eslint-disable-line react-hooks/exhaustive-deps
  const hero = g.party.find(c => c.isHero)!;
  const sheetChar = g.party.find(c => c.id === sheet);
  // Fichas del grupo: una por fila con uno o dos personajes; en dos columnas con tres o cuatro.
  const twoCols = g.party.length > 1;
  const partyH = Math.ceil(g.party.length / (twoCols ? 2 : 1)) * 50 + 14;
  const here = g.drops?.[hereKey(g)] ?? [];
  const restImg: ImgKey = ADVS[advOf(g.zone)].restImg;
  const townName = TOWNS[ADVS[advOf(g.zone)].town].name;
  // Ambientación (luces, bruma, motas, agua): decorativa, se para con una ventana encima o la app en segundo plano.
  const fx = useFxMode();
  // La isla se agita (zona 3) y despierta (zona 4): un temblor suave al llegar, salvo con los efectos reducidos.
  const quake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!TREMOR_ZONES.includes(g.zone) || !fxFull()) return;
    quake.setValue(0);
    Animated.sequence([6, -6, 5, -5, 3, -3, 0].map(v => Animated.timing(quake, { toValue: v, duration: 70, useNativeDriver: true }))).start();
  }, [g.zone, quake]);
  const ambOn = useAmbientActive(!head && !sheet && !showLog && !showOpts && !showInfo);
  const visKey = `${g.zone}:${vis.size}:${pass.size}:${g.visited.length}`;
  // Decorado que una decisión ha dejado inservible (la hoguera del vigía apagada): en gris y sin su luz (el autor 2026-12-23).
  const isOff = (m: { off?: string }) => !!m.off && !!g.flags?.includes(m.off);
  // Casillas donde el mapa pintado ya enseña la hoguera o la escalera: solo un brillo, sin icono repetido.
  const pint = new Set(art.plano ? zp.pintado ?? [] : []);
  const amb = {
    // Los decorados de las casillas con elemento no se dibujan: tampoco su luz ni su agua.
    zone: g.zone, marks: zp.marks.filter(m => !(m.kind === 'prop' && (elems.some(x => x.el.at === `${m.q},${m.r}`) || pieces.has(`${m.q},${m.r}`) || isOff(m)))), visKey, vis, floor: (k: string) => pass.has(k) || blocked.has(k), S, mode: fx, active: ambOn,
    toXY: (q: number, r: number): [number, number] => { const [x, y] = center(q, r); return [X(x), Y(y)]; },
    cells: zp.cells as unknown as [number, number][],
  };
  // La luz que lleva el grupo (antorcha o truco Luz), la misma que da dos casillas de visión.
  const heroLight = sightRadius(g.party) < 2 ? undefined : g.party.some(c => !c.dead && c.items.some(i => i.id === 'torch')) ? 'fire' as const : 'magic' as const;
  const viewRef = useRef(view);
  viewRef.current = view;
  const reach = useRef(() => ({ x: viewRef.current.w / 2 / zoomNow.current + S, y: viewRef.current.h / 2 / zoomNow.current + S })).current;

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      {/* Cuero de fuera del mapa casi negro (el autor 2026-11-29). */}
      <Animated.View nativeID="mazmorreo-map" style={{ flex: 1, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.85)', transform: [{ translateX: quake }] }} onLayout={e => setView({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...responder.panHandlers}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: box.w, height: box.h, transform: [{ translateX: tx }, { translateY: ty }, { scale }] }}>
          <Ground zone={g.zone} box={box} art={art} vis={vis} visKey={visKey} pass={pass} blocked={blocked} rooms={rooms} visited={g.visited} onTap={tapRef} />
          <AmbienteSuelo {...amb} heroLight={heroLight} hx={hx} hy={hy} />
          <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <ClipPath id="tok"><Circle cx={0} cy={0} r={S * 0.78} /></ClipPath>
              <ClipPath id="hex"><Polygon points={hexPts(0, 0)} /></ClipPath>
              <RadialGradient id="brillo"><Stop offset="0" stopColor="#ffe9a8" stopOpacity={0.9} /><Stop offset="0.55" stopColor="#f8d56c" stopOpacity={0.45} /><Stop offset="1" stopColor="#f8d56c" stopOpacity={0} /></RadialGradient>
            </Defs>
            {zp.marks.map((m, i) => {
              const k = `${m.q},${m.r}`;
              if (!vis.has(k)) return null;
              if (!pass.has(k) && !blocked.has(k) && m.kind !== 'gate') return null;
              // En la casilla de un elemento dinámico manda el elemento: el decorado de debajo no se dibuja.
              if (m.kind === 'prop' && (elems.some(x => x.el.at === k) || pieces.has(k))) return null;
              const [x, y] = center(m.q, m.r);
              let img: ImgKey | undefined;
              // Decorados bloqueantes y capas de suelo; el agua bajo una pasarela también se ve.
              if (m.kind === 'prop' && (blocked.has(k) || bridgedWater(g.zone, m) || (FLOOR_PROPS.has(m.id) && m.id !== 'stairs'))) img = PROP[m.id] === 'altar' && g.zone === 'z4' ? 'altar_orvane' : PROP[m.id];
              if (img && isOff(m) && `gris_${img}` in IMG) img = `gris_${img}` as ImgKey;
              if (m.kind === 'chest') img = g.done.includes(m.id) ? 'cofre_abierto' : chestHidden(g, m.id) ? undefined : (contentById(m.id)?.c as any)?.obstacle?.img ?? 'cofre_cerrado';
              if (m.kind === 'door') img = g.visited.includes(k) ? 'puerta_abierta' : 'puerta_cerrada';
              if (m.kind === 'secret') img = g.found.includes(m.id) ? 'losa_secreta' : undefined;
              if (m.kind === 'exit' || m.kind === 'cellar') img = 'escaleras';
              if (m.kind === 'thicket') img = m.id === 'b2_r06-b2_r08' ? 'muro_raices' : 'arbusto_espinoso';
              // Descanso desde el que se vuelve al pueblo: con una casita encima (el autor 2026-11-06).
              if (m.kind === 'rest' && m.id === townRest(g.zone)) {
                const sz = S * 1.5;
                return (
                  <G key={i}>
                    {pint.has(k) ? <Brillo x={X(x)} y={Y(y)} /> : <SvgImage href={IMG[restImg]} x={X(x) - sz / 2} y={Y(y) - sz / 2} width={sz} height={sz} />}
                    <G x={X(x) + S * 0.35} y={Y(y) - S * 0.95}>
                      <Circle r={S * 0.42} fill="#1a1a1a" stroke="#b9ad97" strokeWidth={1.5} />
                      <Path d={mdiHomeVariant} fill={C.goldHi} transform={`translate(${-S * 0.3} ${-S * 0.3}) scale(${(S * 0.6) / 24})`} />
                    </G>
                  </G>
                );
              }
              if (m.kind === 'rest') img = restImg;
              if (m.kind === 'trap') img = g.done.includes(m.id) || g.spotted?.includes(m.id) ? ADVS[advOf(g.zone)].trapImg : undefined;
              if (m.kind === 'gate') img = g.done.includes(m.id) ? undefined : m.id === 'b2_g01' ? 'verja_raices' : 'celda_reja';
              if (m.kind === 'lever') img = 'palanca';
              // Escena por hacer: ficha redonda con su ilustración (o una losa si es la pista de un secreto).
              // Hechas o agotadas: se quedan en gris (el autor 2026-11-06).
              if (m.kind === 'scene') {
                // Combate de la escena del que se huyó: sigue ahí, con la ficha del enemigo (el autor 2026-11-10).
                const fled = sceneFight(g, m.id);
                if (fled) return (
                  <G key={i} x={X(x)} y={Y(y)}>
                    <Circle r={S * 0.82} fill="#300" />
                    <SvgFaceImage img={MONSTERS[firstFoe(g, fled, false).srd_creature].img as ImgKey} radius={S * 0.78} clipPath="url(#tok)" />
                    <Ring img="aro_enemigo" r={S} />
                  </G>
                );
                const gone = g.done.includes(m.id) || sceneSpent(g, m.id);
                if (!gone && !sceneOn(g, m.id)) return null;
                const sc = sceneById(m.id);
                if (!sc) return null;
                return (
                  <G key={i} x={X(x)} y={Y(y)} opacity={gone ? 0.55 : 1}>
                    <Circle r={S * 0.82} fill="#1a1a1a" />
                    {sc.img && hasPortraitFrame(sc.img)
                      ? <SvgFaceImage img={sc.img} radius={S * 0.78} clipPath="url(#tok)" opacity={gone ? 0.5 : 1} />
                      : <SvgImage href={IMG[sc.img ?? 'losa_secreta']} x={-S * 0.8} y={-S * 1.2} width={S * 1.6} height={S * 2.4} clipPath="url(#tok)" clipRule="nonzero" preserveAspectRatio="xMidYMid slice" opacity={gone ? 0.5 : 1} />}
                    {gone ? <Circle r={S * 0.82} fill="#6b6b6b" opacity={0.55} /> : null}
                    <Ring img="aro_plata" r={S} />
                  </G>
                );
              }
              if (m.kind === 'encounter') {
                const boss = bossEncounter(g.zone) === m.id;
                const mon = MONSTERS[firstFoe(g, m.id, boss).srd_creature];
                // Vencidos: se quedan en el mapa en blanco y negro (al pisar la casilla se dice quién cayó allí).
                const won = g.done.includes(m.id);
                // Si todos huyeron (nadie cayó), la ficha desaparece.
                const fell = g.fallen?.[m.id];
                if (won && fell && !Object.keys(fell).length) return null;
                // Vencidos: espadas cruzadas, valga para el enemigo que sea (el autor 2026-11-05).
                // Vencidos: las espadas conservan la casilla del grupo enemigo (más abajo).
                if (won) return null;
                const pic = mon.img as ImgKey;
                return (
                  <G key={i} x={X(x)} y={Y(y)}>
                    <Circle r={S * 0.82} fill={won ? '#222' : '#300'} />
                    <SvgFaceImage img={pic} radius={S * 0.78} clipPath="url(#tok)" opacity={won ? 0.85 : 1} />
                    <G opacity={won ? 0.4 : 1}><Ring img={boss ? 'aro_jefe' : 'aro_enemigo'} r={boss ? S * 1.15 : S} /></G>
                  </G>
                );
              }
              if (!img) return null;
              if ((m.kind === 'rest' || m.kind === 'exit' || m.kind === 'cellar') && pint.has(k)) return <Brillo key={i} x={X(x)} y={Y(y)} />;
              // En los mapas pintados el agua, la ciénaga o el abismo ya están en la ilustración: sin parches de textura encima.
              if (m.kind === 'prop' && HEX_PROPS.has(m.id) && art.plano) return null;
              // Agua y demás decorados planos del suelo: recortados con la forma de la casilla (el autor 2026-11-05).
              if (m.kind === 'prop' && HEX_PROPS.has(m.id)) return (
                <G key={i} x={X(x)} y={Y(y)}>
                  <SvgImage href={IMG[img]} x={-S} y={-S} width={S * 2} height={S * 2} clipPath="url(#hex)" clipRule="nonzero" preserveAspectRatio="xMidYMid slice" />
                </G>
              );
              const sz = m.kind === 'prop' ? S * 1.4 : S * 1.5;
              return <SvgImage key={i} href={IMG[img]} x={X(x) - sz / 2} y={Y(y) - sz / 2} width={sz} height={sz} />;
            })}
            {/* Elementos dinámicos: forma provisional o su imagen definitiva, según el estado. */}
            {elems.map(({ el, state }) => {
              if (!vis.has(el.at)) return null;
              const [x, y] = center(...(el.at.split(',').map(Number) as [number, number]));
              return <ElementoMapa key={`x${el.id}`} type={el.type} state={state} x={X(x)} y={Y(y)} s={S} />;
            })}
            {/* Combates ganados: espadas cruzadas en la casilla donde se luchó (el autor 2026-11-25). */}
            {[...new Set(zp.marks.filter(m => m.kind === 'encounter').map(m => wonCell(g, m.id)).filter((k): k is string => !!k && vis.has(k)))].map(k => {
              const [x, y] = center(...(k.split(',').map(Number) as [number, number]));
              return (
                <G key={`won${k}`} x={X(x)} y={Y(y)} opacity={0.85}>
                  <Circle r={S * 0.6} fill="#222" />
                  <Path d={mdiSwordCross} fill="#b9ad97" transform={`translate(${-S * 0.45} ${-S * 0.45}) scale(${(S * 0.9) / 24})`} />
                </G>
              );
            })}
            {/* Entrada: escalera a la zona anterior o, en la primera zona, puerta al pueblo. Se pisa (o se toca estando encima). */}
            {vis.has(hkey(zp.start)) ? (() => {
              const [x, y] = center(zp.start[0], zp.start[1]);
              if (pint.has(hkey(zp.start))) return <Brillo x={X(x)} y={Y(y)} />;
              return <SvgImage href={IMG[previousZone(g) ? 'escaleras' : 'puerta_abierta']} x={X(x) - S * 0.75} y={Y(y) - S * 0.75} width={S * 1.5} height={S * 1.5} />;
            })() : null}
            {/* Aliados que esperan en la zona: círculo dorado (los enemigos, rojo). La niebla los oculta como a todo. */}
            {pendingAllies(g).map(a => {
              if (!vis.has(a.cell)) return null;
              const [x, y] = center(...(a.cell.split(',').map(Number) as [number, number]));
              return (
                <G key={`a${a.id}`} x={X(x)} y={Y(y)}>
                  <Circle r={S * 0.82} fill="#2a2010" />
                  <SvgFaceImage img={a.img} radius={S * 0.78} clipPath="url(#tok)" />
                  <Ring img="aro_oro" r={S} />
                </G>
              );
            })}
            {/* Personajes no jugadores (Brezna, el sabio): aro de plata donde os esperan para hablar. */}
            {npcSpots(g).map(a => {
              if (!vis.has(a.cell)) return null;
              const [x, y] = center(...(a.cell.split(',').map(Number) as [number, number]));
              return (
                <G key={`n${a.id}`} x={X(x)} y={Y(y)}>
                  <Circle r={S * 0.82} fill="#1a1a1a" />
                  <SvgFaceImage img={a.img} radius={S * 0.78} clipPath="url(#tok)" />
                  <Ring img="aro_plata" r={S} />
                </G>
              );
            })}
            {/* Llave (o amuleto) de la zona, hasta que se recoge. */}
            {(() => {
              const kc = keyCell(g.zone);
              if (!kc || g.done.includes(`${g.zone}_key`) || !vis.has(kc)) return null;
              const [x, y] = center(...(kc.split(',').map(Number) as [number, number]));
              return <SvgImage href={IMG[ITEMS[KEY_ITEM(g.zone)].img]} x={X(x) - S * 0.6} y={Y(y) - S * 0.6} width={S * 1.2} height={S * 1.2} />;
            })()}
            {/* Objetos tirados en el suelo. */}
            {Object.entries(g.drops ?? {}).map(([k, items]) => {
              const [z, c] = k.split(':');
              if (z !== g.zone || !items.length || !vis.has(c)) return null;
              const [x, y] = center(...(c.split(',').map(Number) as [number, number]));
              return <SvgImage key={`d${k}`} href={IMG[ITEMS[items[0].id].img]} x={X(x) - S * 0.6} y={Y(y) - S * 0.6} width={S * 1.2} height={S * 1.2} />;
            })}
          </Svg>
          <AmbienteAgua {...amb} />
          {/* La niebla que se aparta va en su propio lienzo: animarla no obliga a redibujar fichas ni suelo. */}
          <AcertijoMapa g={g} vis={vis} w={box.w} h={box.h} s={S} at={k => { const [x, y] = center(...(k.split(',').map(Number) as [number, number])); return [X(x), Y(y)]; }} />
          {reveals.length ? (
            <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none">
              {reveals.map(({ k, n }, i) => {
                const [q, r] = k.split(',').map(Number);
                const [x, y] = center(q, r);
                return <Reveal key={`${k}:${n}`} points={hexPts(X(x), Y(y), S + 1)} delay={120 + (i % 6) * 60} />;
              })}
            </Svg>
          ) : null}
          {newPaths.length ? <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none">
            {newPaths.map(({ k, n }) => {
              const [q, r] = k.split(',').map(Number);
              const [x, y] = center(q, r);
              return <PathGlow key={`${k}:${n}`} points={hexPts(X(x), Y(y), S + 1)} />;
            })}
          </Svg> : null}
          {/* Árboles: se cruzan por debajo; el personaje va encima y nunca se ve transparente (el autor 2026-11-20). */}
          <Svg width={box.w} height={box.h} style={StyleSheet.absoluteFill} pointerEvents="none">
            {zp.marks.map((m, i) => {
              const k = `${m.q},${m.r}`;
              if (m.kind !== 'prop' || !OVER_PROPS.has(m.id) || !vis.has(k)) return null;
              const [x, y] = center(m.q, m.r);
              const sz = S * 1.6;
              return <SvgImage key={i} href={IMG[PROP[m.id]]} x={X(x) - sz / 2} y={Y(y) - sz * 0.6} width={sz} height={sz} />;
            })}
          </Svg>
          {/* El personaje: la misma ficha que los aliados (fondo, encuadre y aro dorado). */}
          <Animated.View pointerEvents="none" style={[st.token, { transform: [{ translateX: Animated.add(hx, -S) }, { translateY: Animated.add(Animated.add(hy, -S), bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -S * 0.12, 0] })) }, { scale: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.05, 1] }) }] }]}>
            <Svg width={S * 2} height={S * 2}>
              <Defs><ClipPath id="heroTok"><Circle cx={0} cy={0} r={S * 0.78} /></ClipPath></Defs>
              <G x={S} y={S}>
                <Circle r={S * 0.82} fill="#2a2010" />
                <SvgFaceImage img={hero.img} radius={S * 0.78} clipPath="url(#heroTok)" />
                <Ring img="aro_oro" r={S} />
              </G>
            </Svg>
          </Animated.View>
          <AmbienteAire {...amb} focus={lastPos} reach={reach} />
        </Animated.View>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Vineta zone={g.zone} w={view.w} h={view.h} mode={fx} /></View>
      </Animated.View>

      {/* Cabecera compacta (el autor 2026-12-01): zona y botones en una línea; sala, nivel y progreso debajo;
          el objetivo en su franja, que se despliega entera al tocarla. */}
      <View testID="explore-header" style={[st.top, { paddingTop: headerTop + 3 }]}>
        {(() => {
          const p = zoneProgress(g);
          const hints = objectiveHints(g);
          const r = zoneById(g.zone).rooms[rooms.get(hkey(g.pos)) ?? -1];
          return (<>
            <View testID="explore-header-main" style={[st.topRow, Platform.OS === 'web' && { paddingRight: WEB_BAR - 6 }]}>
              <Text {...heading(1)} style={st.zone} numberOfLines={1}>{zoneById(g.zone).name}</Text>
              <View style={{ flex: 1 }} />
              <View style={st.chip}>
                <Image source={IMG.icono_oro} style={{ width: 15, height: 15 }} />
                <Text style={st.gold}>{g.gold} po</Text>
              </View>
              <Pressable onPress={() => setShowLog(true)} accessibilityRole="button" accessibilityLabel="Registro de la partida" style={st.logBtn} hitSlop={8}>
                <Icon path={mdiScriptTextOutline} size={20} />
              </Pressable>
              {/* En la web, los ajustes van en el menú único de arriba. */}
              {Platform.OS === 'web' ? null : (
                <Pressable onPress={() => setShowOpts(true)} accessibilityRole="button" accessibilityLabel="Ajustes" style={st.logBtn} hitSlop={8}>
                  <Icon path={mdiCogOutline} size={20} />
                </Pressable>
              )}
            </View>
            <View style={[st.topRow, { marginTop: 1 }]}>
              {/* Tocar el nombre de la sala vuelve a enseñar su descripción (el autor 2026-11-06). */}
              {r ? (
                <Pressable onPress={() => r.description && setRoomTip(t => ({ n: (t?.n ?? 0) + 1, text: r.description }))} accessibilityRole="button" accessibilityLabel={`Sala: ${r.name}. Toca para leer su descripción.`} hitSlop={6} style={{ flexShrink: 1 }}>
                  <Text style={st.room} numberOfLines={1}>{r.name}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => setShowInfo(true)} accessibilityRole="button" accessibilityLabel="Información del mapa" style={st.prog} hitSlop={8}>
                <Text style={st.progTxt} numberOfLines={1}>{r ? ' · ' : ''}{levelName(g.zone).toLowerCase()} · {p.seen}/{p.total} salas</Text>
                {p.key !== 'none' ? <Icon path={mdiKeyVariant} size={14} color={p.key === 'got' ? C.goldHi : '#6b6256'} /> : null}
                <Icon path={mdiInformationOutline} size={14} color={C.textDim} />
              </Pressable>
              {/* Dados marcados en la segunda línea: el nombre de la zona se lee entero (el autor 2026-12-04). */}
              <View style={{ flex: 1 }} />
              <DadosMarcados marked={g.marked} size={20} />
            </View>
            <Pressable onPress={() => setGoalOpen(o => !o)} accessibilityRole="button" accessibilityLabel={`Objetivo: ${objective(g)}`} style={[st.goalBar, goalOpen && { alignItems: 'flex-start' }]}>
              <Icon path={mdiBullseyeArrow} size={16} color="#f1c97a" />
              <View style={{ flex: 1 }}>
                <Text style={st.goal} numberOfLines={goalOpen ? undefined : 1}>{objective(g)}</Text>
                {goalOpen ? hints.map((t, i) => <Text key={i} style={st.goalHint}>{t}</Text>) : null}
              </View>
              {hints.length ? <Icon path={goalOpen ? mdiChevronUp : mdiChevronDown} size={16} color={C.textDim} /> : null}
            </Pressable>
          </>);
        })()}
      </View>
      {/* Avisos y botones apilados encima de las cartas, sin taparse entre sí. */}
      <View style={[st.stack, { bottom: ins.bottom + partyH + 10 }]} pointerEvents="box-none">
        {roomTip && !head ? <Toast key={`sala${roomTip.n}`} text={roomTip.text} onEnd={() => setRoomTip(undefined)} />
          : g.note && !head ? <Toast key={`${g.visited.length}:${g.pos}:${g.note}`} text={g.note} onReread={rereadAt(g, hkey(g.pos)).length ? reread : undefined} /> : null}
        {g.visited.length < 5 && !head && !g.note ? (
          <Text style={st.hint} pointerEvents="none">Toca una casilla para moverte (o la oscuridad para avanzar hacia allí). Pellizca para acercar o alejar el mapa. Toca a un personaje para ver su carta y su ficha.</Text>
        ) : null}
        {/* Caídos que se desangran: sus salvaciones y cómo socorrerles (el autor 2026-11-25). */}
        {!head ? g.party.filter(dying).map(c => (
          <View key={`dying${c.id}`} style={st.dying}>
            <Portrait img={c.img} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={st.dyingName}>{c.name.split(' ')[0]} se desangra</Text>
              <Text style={st.dyingTxt}>Éxitos <Text style={{ color: '#7fcf8f' }}>{'●'.repeat(c.deathS)}{'○'.repeat(3 - c.deathS)}</Text>  Fallos <Text style={{ color: '#e06b5b' }}>{'●'.repeat(Math.min(3, c.deathF))}{'○'.repeat(Math.max(0, 3 - c.deathF))}</Text></Text>
              <Text style={st.dyingTxt}>Una salvación por casilla. Cúrale con una poción desde su ficha o estabilízale.</Text>
            </View>
            {medic(g, c.id) ? <Btn small label="Estabilizar" sub="Medicina CD 10" disabled={!!walking.length} onPress={() => stabilize(c.id)} /> : null}
          </View>
        )) : null}
        {!head && !walking.length && (atTownRest(g) || here.length) ? (
          <View style={st.travel}>
            {here.length ? <Btn small label={`Recoger (${here.length})`} onPress={pickUp} /> : null}
            {atTownRest(g) ? <Btn small img={TOWNS[ADVS[advOf(g.zone)].town].bg.menu} label={`Ir a ${townName}`} onPress={goTown} /> : null}
          </View>
        ) : null}
      </View>
      <View style={[st.party, { paddingBottom: ins.bottom + 8 }]}>
        {g.party.map(c => (
          <View key={c.id} style={{ width: twoCols ? '50%' : '100%', padding: 3 }}>
            <PartyRow info={charInfo(c)} id={c.id} dead={!!c.dead} onOpen={setSheet} />
            {hits[c.id] ? <HitNum key={hits[c.id].k} n={hits[c.id].n} /> : null}
          </View>
        ))}
      </View>

      {head?.kind === 'dialogue' ? <Dialogue key={`d${queue.length}:${JSON.stringify(head.lines[0])}`} lines={head.lines} hero={{ name: hero.name, img: hero.img }} onDone={next} bottom={ins.bottom + partyH}
        met={g.met ?? []} onMeet={id => edit(gg => { if (!gg.met?.includes(id)) gg.met = [...(gg.met ?? []), id]; }, true)} /> : null}
      {head?.kind === 'farewell' ? <Despedida key={`f${head.id}`} ev={head} onDone={next} /> : null}
      {head?.kind === 'scene' ? <Escena key={`s${head.id}:${queue.length}`} g={g} id={head.id} onChoose={sceneChoose} onLeave={sceneLeave} /> : null}
      {head?.kind === 'swap' ? (
        <Message key={`w${head.ally}`} title="El grupo está completo" lines={['Solo pueden ir cuatro. ¿Quién vuelve a la posada a esperaros?', 'Allí seguirá subiendo de nivel con el grupo.']} onDone={() => undefined}>
          {g.party.filter(c => !c.isHero && c.id !== head.ally).map(c => <Btn key={c.id} small label={c.name} sub={`Nivel ${c.level} · ${c.hp}/${c.maxHp} PG`} onPress={() => swapOut(c.id)} />)}
        </Message>
      ) : null}
      {/* Resultado de una escena: su ilustración de fondo, entera, en vez de una imagen pequeña recortada (el autor 2026-11-06). */}
      {head?.kind === 'msg' && head.recap ? <Recap key={`rc${queue.length}`} recap={head.recap} party={g.party} bg={head.bg} onDone={next} /> : null}
      {head?.kind === 'msg' && !head.recap ? (
        <Message key={`m${queue.length}:${head.title}:${head.lines[0]}`} {...head} {...(head.img?.startsWith('escena_') && !head.img2 ? { img: undefined, bg: head.img, low: true } : {})} hold={head.bg ? HOLD_MS : 0} onDone={next}>
          {head.pass && devPasar ? <><Btn primary label="Continuar" onPress={next} /><Btn small label="Superar" sub="Modo desarrollador" onPress={devPass} /></> : undefined}
        </Message>
      ) : null}
      {head?.kind === 'trap' ? (
        <Message key={`t${head.id}`} title="¡Trampa!" img="trampa" lines={[`Estáis junto a la trampa: ${head.name}.`, 'Quien la desactive tira Destreza. Si falla, salta, pero con ventaja para esquivarla.']} onDone={() => undefined}>
          {g.party.filter(c => !isDown(c)).map(c => {
            const d = disarmBonus(c);
            return <Btn key={c.id} small label={`Desactiva ${c.name}`} sub={`Destreza ${d >= 0 ? '+' : ''}${d}${disarmAdv(c) ? ' · con ventaja' : ''}`} onPress={() => trapChoice(c.id)} />;
          })}
          <Btn small label="Pasar con cuidado" sub="Salvación con ventaja" onPress={() => trapChoice('pass')} />
          <Btn small label="Volver atrás" onPress={() => trapChoice()} />
        </Message>
      ) : null}
      {head?.kind === 'approach' ? (() => {
        const sw = studyWho(g);
        const studied = g.studied?.includes(head.id);
        // Si ya habéis hablado con ellos, saben que estáis ahí: no hay sigilo.
        const spoke = talked(g, head.id);
        // Uno o varios: se habla en singular si solo luchará uno (el autor 2026-12-04).
        const one = foeCount(g, head.id) === 1;
        // Si ya conocéis a todas sus criaturas, no se ofrece estudiarlos: salen sus datos (el autor 2026-12-23).
        const known = knownTraits(g, head.id);
        return (
          <Message key={`a${head.id}`} title={one ? 'Enemigo a la vista' : 'Enemigos a la vista'} foe img={MONSTERS[firstFoe(g, head.id, false)?.srd_creature]?.img ?? 'trampa'}
            lines={[spoke ? `Ya ${one ? 'sabe' : 'saben'} que estáis aquí. ¿Cómo empezáis?` : `Todavía no os ${one ? 'ha' : 'han'} visto. ¿Cómo empezáis?`, ...(known ? [`Ya ${one ? 'lo' : 'los'} conocéis:`, ...known] : [])]} onDone={() => undefined}>
            {spoke ? null : <Btn small label="Acercarse en sigilo" sub={`Sigilo del grupo contra CD ${sneakDc(g, head.id)}: si lo logra al menos la mitad, ${one ? 'lo' : 'los'} sorprendéis`} onPress={() => approach('sneak')} />}
            <Btn small primary label="Atacar" sub="Empieza el combate" onPress={() => approach('attack')} />
            {known ? null : <Btn small label={one ? 'Estudiarlo' : 'Estudiarlos'} off={studied} sub={studied ? `Ya ${one ? 'lo' : 'los'} habéis estudiado` : `${SKILLS[sw.skill].name} de ${sw.c.name.split(' ')[0]} (${skillBonus(sw.c, sw.skill) >= 0 ? '+' : ''}${skillBonus(sw.c, sw.skill)}) contra CD ${STUDY_DC}: desvela sus rasgos`}
              onPress={studied ? () => undefined : () => approach('study')} />}
          </Message>
        );
      })() : null}
      {head?.kind === 'rest' ? (
        <Message key={`r${head.id}`} title={head.name} img={restImg} lines={[head.text, head.long ? 'Descanso largo: recuperáis todos los PG y conjuros. Solo se puede usar una vez.' : 'Descanso corto: elegid cuántos dados de golpe gasta cada uno (tocad para cambiarlo). Solo se puede usar una vez.']}>
          {!head.long && needsRest(g.party, false) ? <RestDice g={g} dice={restDice} setDice={setRestDice} /> : null}
          {needsRest(g.party, head.long)
            ? <Btn primary label="Descansar" onPress={() => { rest(true, head.long ? undefined : restDice); setRestDice({}); }} />
            : <Btn off label="Descansar" sub="No es necesario: estáis descansados" onPress={() => undefined} />}
          <Btn label="Ahora no" onPress={() => rest(false)} />
        </Message>
      ) : null}

      {!head && !walking.length ? <FeatPicker /> : null}
      {showOpts ? <Settings onClose={() => setShowOpts(false)} /> : null}
      {showInfo ? <MapInfo g={g} onClose={() => setShowInfo(false)} /> : null}
      {showLog ? <LogModal lines={g.log} onClose={() => setShowLog(false)} /> : null}

      {sheetChar ? (
        <CardModal
          key={sheetChar.id}
          char={sheetChar}
          info={charInfo(sheetChar)}
          party={g.party}
          others={g.party.filter(c => c.id !== sheetChar.id).map(c => ({ key: c.id, info: charInfo(c) }))}
          onPick={setSheet}
          onClose={() => setSheet(undefined)}
          town={townName}
          onDrop={uid => { drop(sheetChar.id, uid); setSheet(undefined); }}
          onUse={(uid, to) => edit(gg => { gg.note = itemOutside(gg, sheetChar.id, uid, to); }, true)}
          onGive={(uid, to) => edit(gg => {
            const from = gg.party.find(c => c.id === sheetChar.id)!;
            const dest = gg.party.find(c => c.id === to)!;
            const it = from.items.find(i => i.uid === uid);
            if (it && dest.items.length < MAX_ITEMS) { from.items = from.items.filter(i => i.uid !== uid); dest.items.push(it); }
          }, false)}
        />
      ) : null}
      {leaveAsk ? (
        <View style={st.leaveBg}>
          <Panel style={st.leavePanel}>
            <Text style={st.leaveTxt}>{`¿Salir de la mazmorra y volver a ${townName}?`}</Text>
            <Btn label="Seguir explorando" primary onPress={() => leave(false)} />
            <Btn small img={TOWNS[ADVS[advOf(g.zone)].town].bg.menu} label={`Volver a ${townName}`} onPress={() => leave(true)} />
          </Panel>
        </View>
      ) : null}
    </View>
  );
}

/** Aviso breve que se va solo. */
function Toast({ text, onReread, onEnd }: { text: string; onReread?: () => void; onEnd?: () => void }) {
  const [on, setOn] = useState(true);
  // Los textos largos (descripción de una sala) se quedan más para que dé tiempo a leerlos.
  useEffect(() => { const t = setTimeout(() => { setOn(false); onEnd?.(); }, Math.max(onReread ? 6000 : 3200, text.length * 55)); return () => clearTimeout(t); }, [onReread]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return null;
  return (
    <FadeIn style={st.toastWrap}>
      <Text style={st.toast} pointerEvents="none">{text}</Text>
      {onReread ? <Btn small label="Releer" onPress={onReread} /> : null}
    </FadeIn>
  );
}

const ORD = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto'];
/** «Primer nivel», «Segundo nivel»…: lugar de la zona dentro de su aventura. */
const levelName = (zone: string) => cellarParent(zone) ? 'Sótano' : `${ORD[ADVS[advOf(zone)].data.zones.findIndex(z => z.id === zone)] ?? ''} nivel`;

/** Estadísticas del mapa en una tabla sin bordes. */
function MapInfo({ g, onClose }: { g: ReturnType<typeof useStore.getState>['game'] & object; onClose: () => void }) {
  const p = zoneProgress(g);
  const s = g.stats?.[g.zone] ?? { kills: 0, xp: 0, gold: 0, chests: 0, traps: 0 };
  const rows: [string, string][] = [
    ['Aventura', ADVS[advOf(g.zone)].name],
    ['Nivel', levelName(g.zone)],
    ['Zona', zoneById(g.zone).name],
    ['Salas exploradas', `${p.seen} de ${p.total}`],
    ...(p.key !== 'none' ? [[KEY_ITEM(g.zone) === 'bark_amulet' ? 'Amuleto' : 'Llave', p.key === 'got' ? 'Encontrada' : 'Sin encontrar'] as [string, string]] : []),
    ['Enemigos vencidos', `${s.kills}`],
    ['Experiencia', `${s.xp} PX`],
    ['Oro conseguido', `${s.gold} po`],
    ['Cofres abiertos', `${s.chests}`],
    ['Trampas', `${s.traps}`],
  ];
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={st.logBg} onPress={onClose}>
        <View style={[st.logPanel, st.infoPanel]}>
          <Text {...heading(1)} style={st.logTitle}>{zoneById(g.zone).name}</Text>
          {rows.map(([k, v]) => (
            <View key={k} style={st.infoRow}>
              <Text style={st.infoK}>{k}</Text>
              <Text style={st.infoV}>{v}</Text>
            </View>
          ))}
          <Btn label="Cerrar" onPress={onClose} style={{ marginTop: 10 }} />
        </View>
      </Pressable>
    </Modal>
  );
}

function chestHidden(g: ReturnType<typeof useStore.getState>['game'] & object, id: string) {
  return zoneById(g.zone).rooms.some(r => r.contents.some((c: any) => c.type === 'secret' && c.reveals === `chest:${id}` && !g.found.includes(c.id)));
}

const st = StyleSheet.create({
  leaveBg: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20, zIndex: 30 },
  leavePanel: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  leaveTxt: { ...TYPE.narrative, color: C.text, textAlign: 'center', marginBottom: 6 },
  logBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', padding: 16, paddingVertical: 50 },
  logPanel: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center',  backgroundColor: C.panel, borderColor: C.gold, borderWidth: 1, borderRadius: 8, padding: 14 },
  logTitle: { ...TYPE.modalTitle, color: C.goldHi, textAlign: 'center', marginBottom: 8 },
  // La caja de información crece con su contenido (con flex: 0 la web la dejaba a la altura del título).
  infoPanel: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
  hitNum: { ...TYPE.floatingNumber, position: 'absolute', top: '28%', alignSelf: 'center', color: C.damage, textShadowColor: '#000', textShadowRadius: 6 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 5, backgroundColor: 'rgba(8,6,4,0.82)', borderBottomWidth: 1, borderColor: 'rgba(224,181,110,0.12)' },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 9, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(224,181,110,0.18)', backgroundColor: 'rgba(9,7,5,0.72)' },
  goalBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(241,201,122,0.3)', backgroundColor: 'rgba(70,52,20,0.45)' },
  member: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 6, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(224,181,110,0.18)', backgroundColor: 'rgba(22,17,12,0.92)' },
  memberName: { ...TYPE.titleLabel, color: C.text, flexShrink: 1 },
  memberHp: { ...TYPE.hudValue, color: C.text },
  memberMax: { ...TYPE.hudText, color: '#8d857a' },
  memberAc: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  infoK: { ...TYPE.body, color: C.textDim },
  infoV: { ...TYPE.bodyEmphasis, color: C.text, flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  zone: { ...TYPE.sectionTitle, color: C.goldHi, flexShrink: 1 },
  prog: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  progTxt: { ...TYPE.hudText, color: C.textDim, flexShrink: 1 },
  goal: { ...TYPE.caption, color: C.text },
  goalHint: { ...TYPE.caption, color: C.textDim, marginTop: 4 },
  room: { ...TYPE.hint, color: C.text },
  logBtn: { marginLeft: 6, width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(224,181,110,0.22)', backgroundColor: 'rgba(9,7,5,0.72)' },
  stack: { position: 'absolute', left: 12, right: 12, alignItems: 'center', gap: 6 },
  travel: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8 },
  dying: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%', maxWidth: 520, padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#a4382c', backgroundColor: 'rgba(40,10,8,0.92)' },
  dyingName: { ...TYPE.smallTitle, color: '#f0a090' },
  dyingTxt: { ...TYPE.hudLog, color: C.text },
  token: { position: 'absolute', left: 0, top: 0, width: S * 2, height: S * 2 },
  toastWrap: { alignItems: 'center' },
  toast: { ...TYPE.subtitle, color: C.text, backgroundColor: 'rgba(20,17,13,0.92)', borderColor: C.border, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, textAlign: 'center' },
  hint: { ...TYPE.subtitle, textAlign: 'center', color: C.goldHi, backgroundColor: 'rgba(0,0,0,0.6)', padding: 6, borderRadius: 6 },
  gold: { ...TYPE.hudValue, color: C.text },
  party: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 9, paddingTop: 6, backgroundColor: 'rgba(8,6,4,0.8)' },
});

/** Número rojo de daño que sube y se desvanece sobre una carta. */
function HitNum({ n }: { n: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); }, [v]);
  return (
    <Animated.Text pointerEvents="none" style={[st.hitNum, {
      opacity: v.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -28] }) }, { scale: v.interpolate({ inputRange: [0, 0.12, 0.25, 1], outputRange: [0.6, 1.3, 1, 1] }) }],
    }]}>-{n}</Animated.Text>
  );
}

/** Aro de la ficha del mapa: oro (aliados), plata (PNJ), rojo (enemigos) o de jefe. */
function Ring({ img, r }: { img: ImgKey; r: number }) {
  return <SvgImage href={IMG[img]} x={-r} y={-r} width={r * 2} height={r * 2} />;
}

/**
 * Descanso corto (SRD 5.2.1): cada uno elige cuántos dados de golpe gasta. Se propone lo que haría falta para curarse
 * del todo; tocar el botón suma uno más hasta los que le quedan y vuelve a cero.
 */
function RestDice({ g, dice, setDice }: { g: Game; dice: Record<string, number>; setDice: (d: Record<string, number>) => void }) {
  const n = (c: Char) => dice[c.id] ?? diceToHeal(c);
  return <>
    {g.party.filter(c => !c.dead).map(c => {
      const gain = shortRestGain(c);
      const sub = `${c.hp}/${c.maxHp} PG · le quedan ${c.hitDice} d${CLASSES[c.cls].hitDie}${gain ? ` · ${gain}` : ''}`;
      return <Btn key={c.id} small label={`${c.name.split(' ')[0]}: ${n(c)} ${n(c) === 1 ? 'dado' : 'dados'}`} sub={sub} off={!c.hitDice}
        onPress={() => setDice({ ...dice, [c.id]: n(c) >= c.hitDice ? 0 : n(c) + 1 })} />;
    })}
  </>;
}
