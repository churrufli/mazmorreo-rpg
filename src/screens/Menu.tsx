import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mdiAlertOutline, mdiDiceMultipleOutline, mdiPencilOutline, mdiShareVariantOutline, mdiTrashCanOutline } from '@mdi/js';
import { useEscritorio } from '../ui/escritorio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IMG } from '../assets';
import { C, F } from '../theme';
import { Bg, Btn, Crop, Icon, Panel, T } from '../ui/kit';
import { Sex, heroImg, randomName } from '../data/caras';
import { useStore } from '../store';
import * as storage from '../storage';
import { ABIL_NAME, Ability, CLASSES, ClassId, DRACONIC, HERO_CLASSES, SPECIES, SpeciesId } from '../data/srd';
import { assignRolls, rollAbilities } from '../engine/rules';
import { zoneById } from '../engine/dungeon';
import { ADVS, TOWNS, advOf } from '../engine/aventuras';
import { Dialogue, FadeIn, HOLD_MS, MiniDie, useHold } from '../ui/Overlays';
import { COLABORAR, Settings } from '../ui/Settings';
import { BUILD } from '../version';
import { CAMBIOS } from '../versionWeb';
import { useFxMode } from '../ui/movimiento';
import { exportGame, importGame } from '../engine/copia';
import { abrirCopia, compartirCopia } from '../platform';

/** Los dos faroles de la entrada de la mina en la imagen del título (fracción de su ancho y alto, 720×1279). */
const FAROLES = [[0.281, 0.466], [0.622, 0.497]];
/**
 * Halo cálido sobre cada farol que tiembla como una llama (el autor 2026-12-02: «parpadeo suave de los faroles»).
 * Solo en el móvil, donde la imagen cubre la pantalla y se sabe dónde caen; con efectos reducidos queda quieto y sin efectos no sale.
 */
function Faroles() {
  const { width, height } = useWindowDimensions();
  const esc = useEscritorio();
  const fx = useFxMode();
  const vs = useRef(FAROLES.map(() => new Animated.Value(0.7))).current;
  useEffect(() => {
    if (fx !== 'full') return;
    // Cada farol con su propio ritmo: subidas y bajadas cortas de duración desigual.
    const runs = vs.map((v, i) => Animated.loop(Animated.sequence(
      [0.95, 0.6, 0.85, 0.5, 1, 0.7, 0.9, 0.65].map((to, k) => Animated.timing(v, { toValue: to, duration: 90 + ((k * 7 + i * 13) % 5) * 70, easing: Easing.inOut(Easing.quad), useNativeDriver: true })),
    )));
    runs.forEach(r => r.start());
    return () => runs.forEach(r => r.stop());
  }, [fx, vs]);
  if (esc.on || fx === 'off') return null;
  const k = Math.max(width / 720, height / 1279), ox = (width - 720 * k) / 2, oy = (height - 1279 * k) / 2;
  const r = 70 * k;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {FAROLES.map(([fx0, fy0], i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: ox + fx0 * 720 * k - r, top: oy + fy0 * 1279 * k - r, width: r * 2, height: r * 2, opacity: vs[i] }}>
          <Svg width={r * 2} height={r * 2}>
            <Defs>
              <RadialGradient id={`farol${i}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#ffd27a" stopOpacity={0.55} />
                <Stop offset="0.35" stopColor="#ff9a3c" stopOpacity={0.22} />
                <Stop offset="1" stopColor="#ff8a2a" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={r} cy={r} r={r} fill={`url(#farol${i})`} />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

/** Motas de luz que suben despacio, como polvo o ascuas. */
function Particles({ n: n0 = 24, h }: { n?: number; h?: number }) {
  const win = useWindowDimensions();
  // Menos motas con efectos reducidos y ninguna con los mínimos.
  const fx = useFxMode();
  const n = fx === 'full' ? n0 : fx === 'reduced' ? Math.round(n0 / 3) : 0;
  const width = win.width, height = h ?? win.height;
  // Cada mota empieza ya a mitad de su recorrido: desde el primer momento hay motas por toda la pantalla.
  const motes = useMemo(() => Array.from({ length: n }, () => {
    const start = Math.random();
    return { x: Math.random() * width, size: 2 + Math.random() * 3, dur: 7000 + Math.random() * 7000, start, drift: (Math.random() - 0.5) * 60, v: new Animated.Value(start) };
  }), [n, width]);
  useEffect(() => {
    const runs = motes.map(m => Animated.sequence([
      Animated.timing(m.v, { toValue: 1, duration: m.dur * (1 - m.start), easing: Easing.linear, useNativeDriver: true }),
      Animated.loop(Animated.sequence([
        Animated.timing(m.v, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.timing(m.v, { toValue: 1, duration: m.dur, easing: Easing.linear, useNativeDriver: true }),
      ])),
    ]));
    runs.forEach(r => r.start());
    return () => runs.forEach(r => r.stop());
  }, [motes]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {motes.map((m, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: m.x, top: 0, width: m.size, height: m.size, borderRadius: m.size, backgroundColor: C.goldHi,
          shadowColor: C.goldHi, shadowOpacity: 1, shadowRadius: 4,
          opacity: m.v.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.9, 0.6, 0] }),
          transform: [
            { translateY: m.v.interpolate({ inputRange: [0, 1], outputRange: [height * 1.02, height * 0.15] }) },
            { translateX: m.v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, m.drift, m.drift * 0.3] }) },
          ],
        }} />
      ))}
    </View>
  );
}

export function Title() {
  const pick = useStore(s => s.pickSlot);
  const loadSlot = useStore(s => s.loadSlot);
  const ins = useSafeAreaInsets();
  // La última partida guardada: «Continuar aventura» la abre directamente.
  const last = storage.SLOTS.map(n => ({ n, g: storage.load(n) })).filter(x => x.g).sort((a, b) => (b.g!.savedAt ?? 0) - (a.g!.savedAt ?? 0))[0];
  const any = !!last;
  const hero = last?.g?.party.find(c => c.isHero);
  const [opts, setOpts] = useState(false);
  // Tamaño en píxeles: con ancho en porcentaje, Android dibujaba el logo ampliado y cortado.
  const lw = Math.min(useWindowDimensions().width * 0.9, 520);
  const logo = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(logo, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(); }, [logo]);
  const scale = logo.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] });
  return (
    <Bg src={IMG.titulo} dim={0.15} wash>
      <Faroles />
      <Particles />
      <View style={[st.titleWrap, { paddingTop: ins.top + 40 }]}>
        <Animated.View style={{ alignSelf: 'stretch', alignItems: 'center', opacity: logo, transform: [{ scale }] }}>
          <Image source={IMG.logo} style={{ width: lw, height: (lw * 340) / 1200 }} resizeMode="contain" accessibilityLabel="Mazmorreo" />
          <Text style={{ fontFamily: F.title, color: C.goldHi, fontSize: 14, letterSpacing: 1, marginTop: 4, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' }}>RPG con las reglas SRD 5.2</Text>
        </Animated.View>
      </View>
      <FadeIn delay={1600} style={{ ...st.bottom, paddingBottom: ins.bottom + 30 }}>
        {/* Jerarquía (el autor 2026-12-01): seguir jugando primero y destacado, con un resumen de la partida debajo;
            nueva partida en segundo plano; partidas, ajustes y colaborar, pequeños en una fila. */}
        {last && hero ? (
          <>
            <Btn primary label="Continuar aventura" onPress={() => loadSlot(last.n)} style={{ marginBottom: 4 }} />
            <View style={st.saveInfo}>
              <View style={st.saveImg}><Crop img={hero.img} w={36} h={36} zoom={2.6} fy={0.2} /></View>
              <View style={{ flex: 1 }}>
                <Text style={st.saveHero} numberOfLines={1}>{hero.name} · {CLASSES[hero.cls].name.toLowerCase()}, nivel {hero.level}</Text>
                <Text style={st.saveWhere} numberOfLines={2}>{ADVS[advOf(last.g!.zone)].name} · {last.g!.place === 'town' ? TOWNS[last.g!.town ?? 'valdescarcha'].name : zoneById(last.g!.zone).name}{last.g!.savedAt ? ` · ${hace(last.g!.savedAt)}` : ''}</Text>
              </View>
            </View>
          </>
        ) : null}
        <Btn primary={!any} label="Nueva partida" onPress={() => pick('new')} />
        <View style={{ flexDirection: 'row' }}>
          {any ? <Btn small label="Partidas" onPress={() => pick('load')} style={{ flex: 1 }} /> : null}
          <Btn small label="Ajustes" onPress={() => setOpts(true)} style={{ flex: 1 }} />
          {/* Mazmorreo es abierto: lleva a la guía para colaborar en GitHub. */}
          <Btn small label="Participa" onPress={() => Linking.openURL(COLABORAR)} style={{ flex: 1 }} />
        </View>
        <Text style={st.version}>{BUILD ? `v0.${BUILD}${CAMBIOS ? `+${CAMBIOS}` : ''} · ` : ''}Versión de prueba · Cuatro aventuras</Text>
        {/* Aviso legal breve; el completo está en Ajustes › Créditos (el autor 2026-11-19). */}
        <Text style={st.legal}>Proyecto de fans no oficial, sin relación con Wizards of the Coast. Dungeons & Dragons es marca de Wizards of the Coast LLC.</Text>
      </FadeIn>
      {opts ? <Settings onClose={() => setOpts(false)} /> : null}
    </Bg>
  );
}

/** «hace 5 min», «hace 2 h», «hace 3 días». */
const hace = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000)), h = Math.round(m / 60), d = Math.round(h / 24);
  return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : h < 24 ? `hace ${h} h` : d === 1 ? 'ayer' : `hace ${d} días`;
};

/** «3 h 12 min» o «25 min». */
const jugado = (ms: number) => { const m = Math.floor(ms / 60000), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };

export function Slots() {
  const { slotMode, chooseNewSlot, loadSlot, go } = useStore();
  const [confirm, setConfirm] = useState<number>();
  const [del, setDel] = useState<number>();
  const [ren, setRen] = useState<number>();
  const [restore, setRestore] = useState(false);
  const [, refresh] = useState(0);
  const ins = useSafeAreaInsets();
  return (
    <Bg src={IMG.titulo} dim={0.6} wash>
      <Particles n={18} />
      <View style={{ flex: 1, padding: 16, paddingTop: ins.top + 20, justifyContent: 'center' }}>
        <T h={2} style={{ textAlign: 'center' }}>{slotMode === 'new' ? 'Selecciona archivo de guardado' : 'Cargar partida'}</T>
        {storage.SLOTS.map(n => {
          const g = storage.load(n);
          const hero = g?.party.find(c => c.isHero);
          return (
            <Pressable key={n} accessibilityRole="button" onPress={() => {
              if (slotMode === 'load') { if (g) loadSlot(n); return; }
              // Un archivo ocupado no se puede usar para empezar: hay que borrarlo antes con la papelera.
              if (g) { setConfirm(n); return; }
              chooseNewSlot(n);
            }}>
              <Panel style={[st.slot, confirm === n && { borderColor: C.damage }]}>
                {hero ? <View style={st.slotImg}><Crop img={hero.img} w={54} h={82} zoom={2.2} fy={0.25} /></View> : <View style={st.slotImg} />}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[st.slotTitle, { flexShrink: 1 }]} numberOfLines={1}>{storage.slotName(n)}</Text>
                    <Pressable onPress={() => setRen(n)} accessibilityRole="button" accessibilityLabel={`Cambiar el nombre de ${storage.slotName(n)}`} hitSlop={12} style={{ marginLeft: 8 }}>
                      <Icon path={mdiPencilOutline} size={18} color={C.textDim} />
                    </Pressable>
                  </View>
                  {g && hero ? (
                    <>
                      <Text style={st.slotLine}>{hero.name} · {CLASSES[hero.cls].name} nivel {hero.level}</Text>
                      <Text style={st.slotLine}>{g.place === 'town' ? TOWNS[g.town ?? 'valdescarcha'].name : zoneById(g.zone).name}</Text>
                      <Text style={st.slotDate}>{new Date(g.savedAt).toLocaleString('es-ES')}{g.playMs ? ` · Jugado: ${jugado(g.playMs)}` : ''}</Text>
                    </>
                  ) : <Text style={st.slotLine}>Vacío</Text>}
                  {confirm === n ? <Text style={[st.slotLine, { color: C.damage }]}>Archivo ocupado. Para empezar aquí, bórralo antes con la papelera.</Text> : null}
                </View>
                {g ? (
                  // Copia de seguridad fuera del juego, para no perder la partida al reinstalar o cambiar de móvil.
                  <Pressable onPress={() => compartirCopia(exportGame(g, BUILD), `Mazmorreo - ${storage.slotName(n)}`).catch(() => {})} accessibilityRole="button" accessibilityLabel={`Guardar una copia de ${storage.slotName(n)}`} hitSlop={12} style={st.trash}>
                    <Icon path={mdiShareVariantOutline} size={22} color={C.textDim} />
                  </Pressable>
                ) : null}
                {g ? (
                  <Pressable onPress={() => setDel(n)} accessibilityRole="button" accessibilityLabel={`Borrar la partida de ${storage.slotName(n)}`} hitSlop={12} style={st.trash}>
                    <Icon path={mdiTrashCanOutline} size={22} color={C.textDim} />
                  </Pressable>
                ) : null}
              </Panel>
            </Pressable>
          );
        })}
        <Btn small label="Restaurar una copia" onPress={() => setRestore(true)} />
        <Btn label="Volver" onPress={() => { setConfirm(undefined); refresh(x => x + 1); go('title'); }} />
      </View>
      {restore ? <RestoreCopy onClose={() => { setRestore(false); refresh(x => x + 1); }} /> : null}
      {ren ? <RenameSlot slot={ren} onClose={() => { setRen(undefined); refresh(x => x + 1); }} /> : null}
      {del ? <DeleteSlot slot={del} onClose={deleted => { setDel(undefined); if (deleted) { storage.remove(del); setConfirm(undefined); refresh(x => x + 1); } }} /> : null}
    </Bg>
  );
}

/** Restaurar una copia de seguridad en el primer archivo vacío. */
function RestoreCopy({ onClose }: { onClose: () => void }) {
  const [txt, setTxt] = useState('');
  const [msg, setMsg] = useState<string>();
  const free = storage.SLOTS.find(n => !storage.load(n));
  const restore = (text: string) => {
    if (!free) return;
    const r = importGame(text, free, BUILD);
    if ('error' in r) { setMsg(r.error); return; }
    storage.save(r.game);
    onClose();
  };
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.delBg}>
        <Panel style={st.delPanel}>
          <Text style={[st.slotTitle, { textAlign: 'center', fontSize: 18, marginBottom: 6 }]}>Restaurar una copia</Text>
          {free ? (
            <>
              <Text style={[st.slotLine, { textAlign: 'center' }]}>
                {abrirCopia ? `Elige el archivo de la copia o pega su texto. Irá a ${storage.slotName(free)}.` : `Pega el texto de la copia que guardaste. Irá a ${storage.slotName(free)}.`}
              </Text>
              {abrirCopia ? <Btn small label="Elegir archivo" onPress={() => abrirCopia!().then(t => t && restore(t))} /> : null}
              <TextInput value={txt} onChangeText={t => { setTxt(t); setMsg(undefined); }} multiline autoCorrect={false} placeholder="Pega aquí la copia" placeholderTextColor="#5a4a36" style={[st.delInput, { fontFamily: F.text, fontWeight: 'normal', letterSpacing: 0, fontSize: 13, height: 90, textAlignVertical: 'top' }]} accessibilityLabel="Texto de la copia" />
              {msg ? <Text style={[st.slotLine, { color: C.damage, textAlign: 'center' }]}>{msg}</Text> : null}
            </>
          ) : <Text style={[st.slotLine, { textAlign: 'center' }]}>Los tres archivos están ocupados. Borra uno antes con la papelera.</Text>}
          <View style={{ flexDirection: 'row' }}>
            <Btn small label="Cancelar" onPress={onClose} style={{ flex: 1 }} />
            {free ? <Btn small primary label="Restaurar" disabled={!txt.trim()} onPress={() => restore(txt)} style={{ flex: 1 }} /> : null}
          </View>
        </Panel>
      </View>
    </Modal>
  );
}

/** Cambiar el nombre de un archivo de guardado. */
function RenameSlot({ slot, onClose }: { slot: number; onClose: () => void }) {
  const [txt, setTxt] = useState(storage.slotName(slot));
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.delBg}>
        <Panel style={st.delPanel}>
          <Text style={[st.slotTitle, { textAlign: 'center', fontSize: 18, marginBottom: 6 }]}>Nombre del archivo</Text>
          <TextInput value={txt} onChangeText={setTxt} autoFocus selectTextOnFocus maxLength={24} placeholder={`Archivo ${slot}`} placeholderTextColor="#5a4a36" style={[st.delInput, { letterSpacing: 0, fontSize: 20 }]} accessibilityLabel="Nombre del archivo de guardado" />
          <View style={{ flexDirection: 'row' }}>
            <Btn small label="Cancelar" onPress={onClose} style={{ flex: 1 }} />
            <Btn small primary label="Guardar" onPress={() => { storage.setSlotName(slot, txt); onClose(); }} style={{ flex: 1 }} />
          </View>
        </Panel>
      </View>
    </Modal>
  );
}

/** Confirmación de borrado: hay que escribir OK. */
function DeleteSlot({ slot, onClose }: { slot: number; onClose: (deleted: boolean) => void }) {
  const [txt, setTxt] = useState('');
  const ok = txt.trim().toUpperCase() === 'OK';
  return (
    <Modal transparent animationType="fade" onRequestClose={() => onClose(false)}>
      <View style={st.delBg}>
        <Panel style={[st.delPanel, { borderColor: C.damage }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
            <Icon path={mdiAlertOutline} size={24} color={C.damage} />
            <Text style={[st.slotTitle, { marginLeft: 8, fontSize: 18 }]}>Borrar {storage.slotName(slot)}</Text>
          </View>
          <Text style={[st.slotLine, { textAlign: 'center' }]}>La partida se perderá para siempre. Escribe OK para confirmarlo.</Text>
          <TextInput value={txt} onChangeText={setTxt} autoCapitalize="characters" autoCorrect={false} maxLength={4} placeholder="OK" placeholderTextColor="#5a4a36" style={st.delInput} accessibilityLabel="Escribe OK para borrar" />
          <View style={{ flexDirection: 'row' }}>
            <Btn small label="Cancelar" onPress={() => onClose(false)} style={{ flex: 1 }} />
            <Btn small danger label="Borrar" disabled={!ok} onPress={() => onClose(true)} style={{ flex: 1 }} />
          </View>
        </Panel>
      </View>
    </Modal>
  );
}

const CLS: ClassId[] = HERO_CLASSES;
const SPS: SpeciesId[] = ['human', 'elf', 'dwarf', 'halfling', 'dragonborn', 'tiefling', 'orc'];

const STEPS = ['Sexo', 'Especie', 'Clase', 'Atributos', 'Nombre'];
const NEXT = ['Elegir especie', 'Elegir clase', 'Elegir atributos', 'Poner nombre', 'Empezar la aventura'];
// Lo que se sugiere a quien no conoce D&D: humano (versátil) y guerrero (aguanta solo la primera zona).
const REC_SP: SpeciesId = 'human';
const REC_CLS: ClassId = 'fighter';
const ABILS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const fmtMod = (v: number) => { const m = Math.floor((v - 10) / 2); return m >= 0 ? `+${m}` : `${m}`; };

export function Create() {
  const { create, go } = useStore();
  const [step, setStep] = useState(0);
  const [cls, setCls] = useState<ClassId>(REC_CLS);
  const [sp, setSp] = useState<SpeciesId>(REC_SP);
  const [name, setName] = useState(() => randomName(REC_SP));
  const [custom, setCustom] = useState(false);
  const [editing, setEditing] = useState(false);
  const [abil, setAbil] = useState<Record<Ability, number>>(CLASSES[REC_CLS].abil);
  const [dice, setDice] = useState<Record<Ability, number[]>>();
  const [hard, setHard] = useState(false);
  const [rolls, setRolls] = useState(0); // 0 = recomendados; 1 = tirada; 2 = ya repetida
  const [sel, setSel] = useState<Ability>();
  const ins = useSafeAreaInsets();
  const { col: width, height, on: esc } = useEscritorio();
  const gid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const [sex, setSex] = useState<Sex>('man');
  // Primero hombre o mujer, con el guerrero o la guerrera (el autor 2026-11-05).
  const img = step === 0 ? heroImg('fighter', 'human', sex) : heroImg(cls, sp, sex);
  const ok = name.trim().length > 0;
  const artH = Math.round(height * (esc ? 0.62 : 0.4));
  // En escritorio la ilustración se funde por los cuatro lados al negro que la rodea.
  const edge = esc ? '#010101' : '#0d0b09';
  // Si el nombre es de los sorteados, cambia con la especie.
  const pickHero = (c: ClassId, s: SpeciesId) => {
    setCls(c); setSp(s);
    if (!custom && s !== sp) setName(randomName(s));
    if (c !== cls) { setAbil(CLASSES[c].abil); setDice(undefined); setRolls(0); setSel(undefined); }
  };
  const roll = () => {
    const r = assignRolls(cls, rollAbilities());
    setAbil(r.abil); setDice(r.dice); setRolls(rolls + 1); setSel(undefined);
  };
  const tapAbil = (k: Ability) => {
    if (!sel || sel === k) return setSel(sel === k ? undefined : k);
    setAbil({ ...abil, [k]: abil[sel], [sel]: abil[k] });
    if (dice) setDice({ ...dice, [k]: dice[sel], [sel]: dice[k] });
    setSel(undefined);
  };
  const forward = () => (step < 4 ? setStep(step + 1) : create(name.trim(), cls, sp, abil, img, hard));
  const head = (
      <>
        <Text style={st.createTitle}>Crea a tu héroe</Text>
        <View style={st.steps}>
          {STEPS.map((t, i) => (
            <Pressable key={t} onPress={() => i < step && setStep(i)} disabled={i >= step} accessibilityRole="button" accessibilityLabel={`Paso ${i + 1}: ${t}`} style={st.stepItem}>
              {i > 0 ? <View style={[st.stepLine, i <= step && { backgroundColor: C.gold }]} /> : null}
              <View style={[st.rombo, i < step && st.romboDone, i === step && st.romboNow]} />
              <Text style={[st.stepTxt, i === step && { color: C.goldHi }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </>
  );
  const art = (
        <View style={{ height: artH, overflow: 'hidden' }}>
          <FadeIn key={img} from={0}><Crop img={img} w={width} h={artH} zoom={Math.max(1.75, (width * 1.5) / artH)} fy={0.2} /></FadeIn>
          <Svg width={width} height={artH} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Defs>
              <LinearGradient id={`fade${gid}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={edge} stopOpacity={esc ? 1 : 0} />
                <Stop offset={esc ? 0.18 : 0} stopColor={edge} stopOpacity="0" />
                <Stop offset={esc ? 0.78 : 0.62} stopColor={edge} stopOpacity="0" />
                <Stop offset="1" stopColor={edge} stopOpacity="1" />
              </LinearGradient>
              {/* En escritorio, la ilustración se funde del todo por los lados para no verse cortada. */}
              <LinearGradient id={`sides${gid}`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={edge} stopOpacity={esc ? 1 : 0.9} />
                <Stop offset={esc ? 0.24 : 0.14} stopColor={edge} stopOpacity="0" />
                <Stop offset={esc ? 0.76 : 0.86} stopColor={edge} stopOpacity="0" />
                <Stop offset="1" stopColor={edge} stopOpacity={esc ? 1 : 0.9} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={width} height={artH} fill={`url(#sides${gid})`} />
            <Rect x="0" y="0" width={width} height={artH} fill={`url(#fade${gid})`} />
          </Svg>
          {/* Motas también sobre el héroe. */}
          <Particles n={10} h={artH} />
          {step === 4 ? (
            <View style={st.nameBox}>
              {editing ? (
                <TextInput value={name} onChangeText={t => { setName(t); setCustom(true); }} autoFocus onBlur={() => setEditing(false)} onSubmitEditing={() => setEditing(false)}
                  maxLength={16} style={st.nameInput} placeholder="Escribe un nombre" placeholderTextColor={C.textDim} />
              ) : (
                <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={`Nombre: ${name}. Toca para escribir otro`} style={st.nameRow}>
                  <Text style={st.nameBig} numberOfLines={1} adjustsFontSizeToFit>{name || 'Sin nombre'}</Text>
                  <Icon path={mdiPencilOutline} size={18} color={C.textDim} />
                </Pressable>
              )}
              <Pressable onPress={() => { setName(randomName(sp, name)); setCustom(false); setEditing(false); }} accessibilityRole="button" accessibilityLabel="Otro nombre" style={st.dice} hitSlop={8}>
                <Icon path={mdiDiceMultipleOutline} size={30} color={C.goldHi} />
              </Pressable>
            </View>
          ) : null}
          <Text style={st.heroSub}>{step === 0 ? (sex === 'man' ? 'Hombre' : 'Mujer') : `${step > 1 ? `${CLASSES[cls].name} · ` : ''}${SPECIES[sp].name}`}</Text>
        </View>
  );
  const controls = (
        <View style={{ paddingHorizontal: 16 }}>
          {step === 0 ? (
            <View style={st.chips}>{(['man', 'woman'] as const).map(x => <Chip key={x} label={x === 'man' ? 'Hombre' : 'Mujer'} on={sex === x} onPress={() => setSex(x)} />)}</View>
          ) : null}
          {step === 1 ? (
            <>
              <View style={st.chips}>{SPS.map(x => <Chip key={x} label={SPECIES[x].name} rec={x === REC_SP} on={sp === x} onPress={() => pickHero(cls, x)} />)}</View>
              <Panel style={{ marginTop: 10 }}>
                <Text style={st.blurbT}>{SPECIES[sp].name}</Text>
                <Text style={st.blurb}>{SPECIES[sp].blurb}</Text>
              </Panel>
            </>
          ) : null}
          {step === 2 ? (
            <>
              <View style={st.chips}>{CLS.map(c => <Chip key={c} label={CLASSES[c].name} rec={c === REC_CLS} on={cls === c} onPress={() => pickHero(c, sp)} />)}</View>
              <Panel style={{ marginTop: 10 }}>
                <Text style={st.blurbT}>{CLASSES[cls].name}</Text>
                <Text style={st.blurb}>{CLASSES[cls].blurb}</Text>
                {sp === 'dragonborn' ? <Text style={st.blurb}>{`Linaje: dragón ${DRACONIC[cls].dragon}, aliento de ${DRACONIC[cls].type}.`}</Text> : null}
                <Text style={st.blurbSmall}>Los aliados serán de otras clases.</Text>
              </Panel>
            </>
          ) : null}
          {step === 3 ? (
            <Panel>
              {rolls === 0 ? <Text style={st.recTag}>Recomendado para {CLASSES[cls].name.toLowerCase()}</Text> : null}
              {ABILS.map((k, row) => (
                <Pressable key={k} onPress={() => tapAbil(k)} accessibilityRole="button" accessibilityLabel={`${ABIL_NAME[k]} ${abil[k]}. Toca dos atributos para intercambiarlos`} style={[st.abRow, sel === k && st.abSel]}>
                  <Text style={st.abName}>{ABIL_NAME[k]}</Text>
                  <View style={st.abDice}>
                    {dice ? dice[k].map((d, i) => (
                      <View key={`${rolls}${i}`} style={{ opacity: i === 3 ? 0.35 : 1, marginLeft: 2 }}>
                        <MiniDie value={d} faces={6} size={24} delay={row * 120} />
                      </View>
                    )) : null}
                  </View>
                  <Text style={st.abVal}>{abil[k]}</Text>
                  <Text style={st.abMod}>{fmtMod(abil[k])}</Text>
                </Pressable>
              ))}
              <Text style={st.blurbSmall}>{sel ? `Toca otro atributo para cambiarlo por ${ABIL_NAME[sel]}.` : 'Toca dos atributos para intercambiar sus valores.'}{dice ? ' Se tiran 4 dados y se quita el menor.' : ''}</Text>
              <View style={{ flexDirection: 'row' }}>
                <Btn small label={rolls === 0 ? 'Tirar dados' : rolls === 1 ? 'Repetir (1 vez)' : 'Ya repetida'} disabled={rolls >= 2} onPress={roll} style={{ flex: 1 }} />
                <Btn small label="Recomendados" disabled={rolls === 0} onPress={() => { setAbil(CLASSES[cls].abil); setDice(undefined); setSel(undefined); setRolls(rolls ? 2 : 0); }} style={{ flex: 1 }} />
              </View>
            </Panel>
          ) : null}
          {step === 4 ? <Text style={st.blurbSmall}>Toca el nombre para escribir uno propio, o el dado para otro al azar.</Text> : null}
          {step === 4 ? (
            <Btn small label={hard ? 'Modo desafío: sí' : 'Modo desafío: no'} onPress={() => setHard(!hard)} style={{ marginTop: 8 }} />
          ) : null}
          {step === 4 ? <Text style={st.blurbSmall}>{hard ? 'Sin poción inicial ni ayudas en la primera zona, combates más duros y sin poción de regalo tras una derrota.' : 'Modo desafío: sin poción inicial ni ayudas en la primera zona y con combates más duros. Tócalo para activarlo.'}</Text> : null}
          <Btn primary label={NEXT[step]} disabled={step === 4 && !ok} onPress={forward} style={{ marginTop: 12 }} />
          <Btn label={step ? 'Atrás' : 'Volver'} onPress={() => (step ? setStep(step - 1) : go('slots'))} />
        </View>
  );
  return (
    <Bg src={IMG.titulo} dim={esc ? 0.94 : 0.82} full={esc}>
      {/* Detrás del contenido: solo se ven sobre el fondo, no sobre botones ni textos. */}
      <Particles n={18} />
      <ScrollView contentContainerStyle={[{ paddingTop: ins.top + 8, paddingBottom: ins.bottom + 20 }, esc && { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        {esc ? (
          // Escritorio: el héroe a la izquierda y las opciones a la derecha, sin desplazar la pantalla.
          <View style={{ width: width * 2 + 32, alignSelf: 'center' }}>
            {head}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 32 }}>
              <View style={{ width }}>{art}</View>
              <View style={{ width }}>{controls}</View>
            </View>
          </View>
        ) : <>{head}{art}{controls}</>}
      </ScrollView>
    </Bg>
  );
}

function Chip({ label, on, rec, onPress }: { label: string; on: boolean; rec?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={rec ? `${label}, recomendado` : label} style={[st.chip, on && st.chipOn]}>
      <Text style={[st.chipText, on && { color: C.bg }]}>{label}</Text>
      {rec ? <Text style={[st.chipRec, on && { color: C.bg }]}>Recomendado</Text> : null}
    </Pressable>
  );
}

export function Intro() {
  const { game, intro, closeIntro } = useStore();
  const ins = useSafeAreaInsets();
  const hero = game!.party.find(c => c.isHero) ?? game!.party[0];
  const A = ADVS[intro?.adv ?? 'hondaroca'];
  const lines = useMemo(() => [
    { speaker: 'narrator', text: A.data.dungeon.summary },
    { speaker: 'narrator', text: A.data.zones[0].description },
  ], [A]);
  // Primero se ve la ilustración; el texto llega a los dos segundos (o al tocar).
  const [shown, show] = useHold(HOLD_MS);
  return (
    <Bg src={IMG[A.intro]} dim={0.1} wash>
      {shown ? <><View style={{ flex: 1 }} /><Dialogue lines={lines} hero={{ name: hero.name, img: hero.img }} onDone={closeIntro} /></>
        : <Pressable style={{ flex: 1 }} onPress={show} accessibilityLabel="Continuar" />}
      {/* Saltar la introducción (se puede volver a ver en el Diario). */}
      <View style={[st.skip, { top: ins.top + 8 }]}><Btn small label="Saltar" onPress={closeIntro} /></View>
    </Bg>
  );
}

const st = StyleSheet.create({
  titleWrap: { alignItems: 'center' },
  skip: { position: 'absolute', left: 12 },
  bottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 28 },
  version: { fontFamily: F.italic, color: C.textDim, textAlign: 'center', marginTop: 10, fontSize: 13 },
  saveInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 6, backgroundColor: 'rgba(9,7,5,0.66)', borderTopWidth: 1, borderBottomWidth: 1, borderColor: 'rgba(224,181,110,0.16)' },
  saveImg: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#c9a25a' },
  saveHero: { fontFamily: F.title, color: '#f1c97a', fontSize: 13 },
  saveWhere: { fontFamily: F.rules, color: '#c9bca6', fontSize: 12, marginTop: 1 },
  legal: { fontFamily: F.italic, color: C.textDim, textAlign: 'center', marginTop: 4, fontSize: 11, paddingHorizontal: 16 },
  trash: { padding: 6, alignSelf: 'flex-start' },
  delPanel: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  delBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  delInput: { fontFamily: F.titleBold, fontWeight: 'bold', color: C.goldHi, fontSize: 26, letterSpacing: 10, textAlign: 'center', borderWidth: 1, borderColor: C.border, borderRadius: 6, marginVertical: 12, paddingVertical: 8, backgroundColor: '#0008' },
  slot: { flexDirection: 'row', marginVertical: 6, alignItems: 'center' },
  slotImg: { width: 56, height: 84, borderRadius: 4, marginRight: 12, backgroundColor: '#0008', borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  createTitle: { textAlign: 'center', marginBottom: 8, fontFamily: F.titleBold, color: C.goldHi, fontSize: 20, letterSpacing: 2, textShadowColor: '#000', textShadowRadius: 8 },
  nameBox: { position: 'absolute', left: 16, right: 16, bottom: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, borderBottomWidth: 1, borderColor: C.gold, paddingHorizontal: 6 },
  nameBig: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 32, letterSpacing: 1, marginRight: 6, textShadowColor: '#000', textShadowRadius: 10, flexShrink: 1 },
  nameInput: { flex: 1, fontFamily: F.titleBold, color: C.goldHi, fontSize: 26, borderBottomWidth: 1, borderColor: C.goldHi, paddingVertical: 2, textAlign: 'center' },
  dice: { marginLeft: 12, borderWidth: 1, borderColor: C.gold, borderRadius: 24, padding: 6, backgroundColor: '#000a' },
  heroSub: { position: 'absolute', left: 0, right: 0, bottom: 6, textAlign: 'center', fontFamily: F.italic, color: C.text, fontSize: 17 },
  slotTitle: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 16 },
  slotLine: { fontFamily: F.text, color: C.text, fontSize: 16 },
  slotDate: { fontFamily: F.italic, color: C.textDim, fontSize: 14 },
  hint: { fontFamily: F.italic, color: C.textDim, textAlign: 'center', marginVertical: 6 },
  label: { fontFamily: F.title, color: C.gold, fontSize: 13, marginTop: 8, marginBottom: 4, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  chip: { borderWidth: 1, borderColor: C.gold, backgroundColor: 'rgba(13,11,9,0.9)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, margin: 4, minHeight: 44, minWidth: '42%', alignItems: 'center', justifyContent: 'center' },
  chipRec: { fontFamily: F.title, color: C.goldHi, fontSize: 10, letterSpacing: 1 },
  steps: { flexDirection: 'row', justifyContent: 'center', marginBottom: 8, paddingHorizontal: 12 },
  stepItem: { flex: 1, alignItems: 'center' },
  stepLine: { position: 'absolute', top: 7, right: '50%', width: '100%', height: 1, backgroundColor: C.border },
  rombo: { width: 14, height: 14, transform: [{ rotate: '45deg' }], borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  romboDone: { backgroundColor: C.gold, borderColor: C.gold },
  romboNow: { borderColor: C.goldHi, backgroundColor: C.goldHi, width: 16, height: 16 },
  stepTxt: { fontFamily: F.title, color: C.textDim, fontSize: 11, marginTop: 6 },
  recTag: { fontFamily: F.title, color: C.goldHi, fontSize: 12, textAlign: 'center', marginBottom: 4, letterSpacing: 1 },
  abRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 6, borderWidth: 1, borderColor: 'transparent', minHeight: 40 },
  abSel: { borderColor: C.goldHi, backgroundColor: '#e0b56e22' },
  abName: { fontFamily: F.textBold, color: C.text, fontSize: 17, flex: 1 },
  abDice: { flexDirection: 'row', marginRight: 8 },
  abVal: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 20, width: 34, textAlign: 'right' },
  abMod: { fontFamily: F.text, color: C.textDim, fontSize: 16, width: 34, textAlign: 'right' },
  chipOn: { backgroundColor: C.gold },
  chipText: { fontFamily: F.textBold, color: C.goldHi, fontSize: 15 },
  blurbT: { fontFamily: F.titleBold, color: C.goldHi, fontSize: 15 },
  blurb: { fontFamily: F.text, color: C.text, fontSize: 16, lineHeight: 21 },
  blurbSmall: { fontFamily: F.italic, color: C.textDim, fontSize: 14, marginTop: 8 },
});
