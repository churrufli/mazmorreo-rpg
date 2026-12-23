import { AppState, Vibration } from 'react-native';
import Sound from 'react-native-sound';
import * as storage from './storage';
import { useStore } from './store';
import type { Combat } from './engine/combat';
import type { Game } from './engine/game';
import { DmgType, ITEMS, MONSTERS } from './data/srd';
import { bossEncounter } from './engine/dungeon';
import { revealMs } from './ui/ritmos';

/** Efectos de sonido y ambiente. Los archivos están en android/app/src/main/res/raw (OGG). */

type Fx = 'dado' | 'arrow_shot' | 'chest_open' | 'click_soft' | 'coin_pickup' | 'coins_pouch' | 'confirm' | 'door_wood_open' | 'error'
  | 'explosion_big' | 'fireball' | 'heal' | 'ice_spell' | 'lightning' | 'monster_growl' | 'potion_drink' | 'punch' | 'slime'
  | 'sword_hit_shield' | 'sword_swing' | 'ui_nivel' | 'ui_victoria' | 'ui_victoria_corta' | 'ui_objeto' | 'ui_derrota'
  | 'unsheathe' | 'bite' | 'shade' | 'giant' | 'beast' | 'wolf' | 'spell';

/** Variantes de cada efecto: se elige una al azar para que no suene siempre igual. */
const VARIANTS: Partial<Record<Fx, string[]>> = {
  sword_swing: ['02'], dado: ['01'], wolf: ['01'], spell: ['01'],
  unsheathe: ['01', '02', '03', '04', '05'], bite: ['01', '02', '03'], shade: ['01', '02', '03', '04'], giant: ['01', '02', '03', '04'], beast: ['01', '02', '03', '04'],
};
const files = (k: Fx) => (k.startsWith('ui_') ? [k] : (VARIANTS[k] ?? ['01', '02']).map(v => `sfx_${k}_${v}`));

/** Volumen: los del mapa más bajos que los del combate. */
const MAP = 0.4;
const STEPS = 0.22;
const AMB = 0.18;
const AMB_COMBAT = 0.1;
/** Ambientes que deben sonar muy bajos: los pájaros del bosque y las olas de la isla (el autor 2026-12-21). */
const QUIET: Record<string, number> = { amb_forest_day: 0.25, amb_olas: 0.5 };

/** Efectos sonando ahora: cada uno usa su propio reproductor y se libera al acabar (sin cargar todos a la vez). */
let playing = 0;
const MAX_FX = 6;


const note = (_name: string, _err: unknown) => undefined;

const soundOn = () => storage.getFlag('sound');
/** Barras de Ajustes (0 a 10). Ambiente y efectos empiezan en 4. */
export const VOL_DEF = { musica: 10, ambiente: 4, efectos: 4 } as const;
export const level = (k: keyof typeof VOL_DEF) => storage.getLevel(k, VOL_DEF[k]) / 10;
const musicOn = () => storage.getFlag('music');
/** Vibración corta (golpes recibidos, críticos, trampas); se apaga en Ajustes. */
export const vibra = (ms: number) => { if (storage.getFlag('vibra')) Vibration.vibrate(ms); };

/** Un dado rodando. Cada dado que se tira llama a esto con su retraso, así varios dados suenan como varios. */
export function dado(delay = 0) {
  setTimeout(() => sfx('dado', 0.75 + Math.random() * 0.25), delay + Math.random() * 40);
}

export function sfx(k: Fx, vol = 1) {
  vol *= level('efectos');
  if (!soundOn() || playing >= MAX_FX || vol <= 0) return;
  const list = files(k);
  const name = list[Math.floor(Math.random() * list.length)];
  playing++;
  const s = new Sound(name, '', err => {
    if (err) { note(name, err); playing--; s.release(); return; }
    let over = false;
    const end = () => { if (over) return; over = true; playing--; s.release(); };
    s.setVolume(vol);
    s.play(end);
    setTimeout(end, 8000); // por si el aviso de fin no llega

  });
}

/** Sonido que se repite mientras dure (pasos, ambiente). Con once, suena una sola vez (victoria, derrota). */
function loop(name: string | undefined, cur: { name?: string; s?: Sound }, vol: number, once = false) {
  if (cur.name !== name) {
    const old = cur.s;
    old?.stop(() => old.release());
    cur.name = name;
    cur.s = undefined;
    if (!name) return;
    const s = new Sound(name, '', err => {
      if (err) note(name, err);
      if (err || cur.name !== name) { s.release(); return; }
      cur.s = s;
      s.setNumberOfLoops(once ? 0 : -1);
      s.setVolume(vol);
      s.play();
    });
    return;
  }
  cur.s?.setVolume(vol);
}

const steps: { name?: string; s?: Sound } = {};
const amb: { name?: string; s?: Sound } = {};
const mus: { name?: string; s?: Sound } = {};
const MUSIC = 0.5;
/** El cuadro del final del combate ya está a la vista (lo avisa Combat.tsx): solo entonces suena la música de victoria o derrota. */
let endOpen = false;
export function setEndOpen(open: boolean) {
  if (endOpen === open) return;
  endOpen = open;
  refresh();
}
/** La música baja poco a poco mientras se despide un compañero que cae (despedidas.ts) y vuelve después. */
let duck = 1;
let duckTimer: ReturnType<typeof setInterval> | undefined;
function duckTo(to: number) {
  if (duckTimer) clearInterval(duckTimer);
  duckTimer = setInterval(() => {
    duck = to < duck ? Math.max(to, duck - 0.05) : Math.min(to, duck + 0.1);
    if (duck === to && duckTimer) { clearInterval(duckTimer); duckTimer = undefined; }
    refresh();
  }, 150);
}
/** Con el juego en segundo plano no suena nada. */
let away = false;

/** Al aire libre: el bosque y las dos primeras zonas de la montaña (paso nevado y pinos helados). */
const forest = (g: Game) => g.zone.startsWith('b') || g.zone === 'm1' || g.zone === 'm2';
/** La isla (quinta aventura): zonas c1 a c4. */
const isle = (g: Game) => g.zone.startsWith('c');
const AMBIENCE: Record<string, string> = { z1: 'amb_lava_cave', z2: 'amb_lava_cave', z3: 'amb_lava_cave', z4: 'amb_waterfall', m4: 'amb_waterfall',
  c1: 'amb_olas', c2: 'amb_olas', c3: 'amb_forest_day', c4: 'amb_olas' };

/** Ajusta el ambiente y los pasos a lo que se ve ahora (también al cambiar los interruptores de Ajustes). */
export function refresh() {
  const st = useStore.getState();
  const g = st.game;
  const inDungeon = !away && st.screen === 'game' && g && g.place !== 'town';
  // Música: título y menús; el pueblo; la de cada aventura en la mazmorra; combate; combate contra el jefe.
  let track: string | undefined;
  if (st.screen === 'game' && g) {
    // La tumba tiene música propia (de demostración) para Arenaroja, la exploración y los combates normales.
    const tomb = g.zone.startsWith('s');
    if (g.place === 'town') track = g.town === 'arenaroja' ? 'mus_arenaroja' : 'mus_pueblo';
    // Cuadro de Victoria: su música suena una vez; al cerrarlo vuelve la de la zona (el autor 2026-11-25).
    // No al dar el golpe final: espera a que se abra el cuadro de Victoria o Derrota (el autor 2026-11-26).
    else if (st.combat?.result === 'win' && endOpen) track = 'mus_victoria';
    else if (st.combat?.result === 'lose' && endOpen) track = 'mus_derrota';
    // Todas las batallas con la misma música salvo los jefes finales (el autor 2026-11-25).
    else if (st.combat) track = st.combat.encounters.includes(bossEncounter(g.zone)) ? 'mus_jefe' : 'mus_combate';
    else track = tomb ? 'mus_tumba' : isle(g) ? 'mus_isla' : g.zone.startsWith('m') ? 'mus_montana' : forest(g) ? 'mus_bosque' : 'mus_minas';
  } else if (st.screen === 'intro') {
    // Imagen de entrada de la aventura: ya suena la música de su primera zona (el autor 2026-11-06).
    const adv = st.intro?.adv ?? 'hondaroca';
    track = adv === 'hondaroca' ? 'mus_minas' : adv === 'tumba' ? 'mus_tumba' : adv === 'montana' ? 'mus_montana' : adv === 'isla' ? 'mus_isla' : 'mus_bosque';
  } else if (st.screen === 'victory') track = 'mus_pueblo'; // Final de la aventura: suena la música del pueblo.
  else if (st.screen === 'defeat') track = 'mus_derrota';
  else track = 'mus_principal';
  loop(!away && musicOn() && level('musica') > 0 ? track : undefined, mus, MUSIC * level('musica') * duck, track === 'mus_victoria' || track === 'mus_derrota');
  const ambName = inDungeon && musicOn() && level('ambiente') > 0 ? (forest(g!) ? 'amb_forest_day' : AMBIENCE[g!.zone] ?? 'amb_lava_cave') : undefined;
  loop(ambName, amb, (st.combat ? AMB_COMBAT : AMB) * (QUIET[ambName ?? ''] ?? 1) * level('ambiente'));
  const walking = inDungeon && !st.combat && st.walking.length > 0 && soundOn() && level('efectos') > 0;
  loop(walking ? (forest(g!) ? 'sfx_steps_grass_01' : 'sfx_steps_stone_01') : undefined, steps, STEPS * level('efectos'));
}

const MAGIC: Partial<Record<DmgType, Fx>> = { fuego: 'fireball', frío: 'ice_spell', radiante: 'heal', relámpago: 'lightning', trueno: 'lightning' };
const SLIMY = ['Zombie', 'Shambling Mound', 'Ochre Jelly', 'Black Pudding'];
/** Bichos pequeños que muerden: su golpe suena a mordisco, no a puñetazo. */
const BITERS = ['Giant Rat', 'Rat', 'Bat', 'Giant Bat', 'Swarm of Bats', 'Spider', 'Giant Spider', 'Giant Fire Beetle', 'Scorpion', 'Lizard', 'Giant Weasel', 'Venomous Snake'];
/** Voz de cada criatura al empezar el combate (RPG Sound Pack de artisticdude). */
const BIG = ['Ogre', 'Brown Bear', 'Polar Bear', 'Treant', 'Walking Tree', 'Awakened Tree', 'Manticore', 'White Dragon Wyrmling', 'Giant Boar', 'Giant Constrictor Snake', 'Basilisk'];
const WOLVES = ['Wolf', 'Dire Wolf', 'Winter Wolf', 'Mastiff', 'Panther', 'Saber-Toothed Tiger'];
function voiceOf(cb: Combat): Fx | undefined {
  const foes = cb.units.filter(u => u.side === 'enemy' && u.mon);
  const mon = foes.map(u => u.mon!).find(m => BIG.includes(m)) ?? foes[0]?.mon;
  if (!mon) return undefined;
  if (MONSTERS[mon]?.ai === 'undead') return mon === 'Zombie' ? 'beast' : 'shade';
  if (BIG.includes(mon)) return 'giant';
  if (WOLVES.includes(mon)) return 'wolf';
  if (SLIMY.includes(mon)) return 'slime';
  if (BITERS.includes(mon)) return 'bite';
  return MONSTERS[mon]?.ai === 'beast' ? 'beast' : undefined;
}

/** Sonidos de un paso del combate: ataque, golpe o fallo, conjuro, curación, crítico, final. */
// El golpe de la carta espera a que se vea la tirada (Combat.tsx); su sonido, también.
let revealAt = 0;
const later = (f: () => void) => { const t = revealAt - Date.now(); if (t > 0) setTimeout(f, t); else f(); };

function combatSounds(a: Combat | undefined, b: Combat) {
  // Al empezar: el grupo desenvaina y la criatura gruñe, chilla o muerde según lo que sea.
  if (!a) { sfx('unsheathe', 0.7); const v = voiceOf(b); setTimeout(() => sfx(v ?? 'monster_growl', 0.7), 250); return; }
  if (b.roll && b.roll.id !== a.roll?.id) revealAt = Date.now() + revealMs(b.roll);
  const sw = b.swing;
  if (sw && sw.id !== a.swing?.id) later(() => {
    const from = b.units.find(u => u.key === sw.from);
    const hit = b.pops?.[sw.to] && b.pops[sw.to].id !== a.pops?.[sw.to]?.id;
    if (hit && from?.side === 'enemy') vibra(40);
    if (sw.kind === 'arrow') sfx('arrow_shot');
    else if (sw.kind === 'magic') sfx(MAGIC[sw.type] ?? 'spell');
    else if (!hit) sfx('sword_hit_shield');
    else if (from?.side === 'enemy' && !from.weapon) sfx(SLIMY.includes(from.mon ?? '') ? 'slime' : BITERS.includes(from.mon ?? '') ? 'bite' : 'punch');
    else sfx('sword_swing');
  });
  for (const [k, f] of Object.entries(b.fx ?? {})) {
    if (a.fx?.[k]?.id === f.id) continue;
    if (f.kind === 'heal') later(() => sfx('heal'));
    else if (f.kind === 'crit') later(() => { sfx('explosion_big', 0.35); vibra(90); });
  }
  if (b.goal?.status === 'ok' && a.goal?.status !== 'ok') sfx('confirm');
  // Ganar y perder ya tienen música propia; huir sigue con su aviso.
  if (b.result === 'fled' && !a.result) sfx('error');
}

const potions = (g: Game) => g.party.reduce((n, c) => n + c.items.filter(i => /^potion|antidote/.test(i.id)).length, 0);
const levels = (g: Game) => g.party.reduce((n, c) => n + c.level, 0);

const hpOf = (g: Game) => g.party.reduce((n, c) => n + (c.dead ? 0 : c.hp), 0);

/** Escucha los cambios de la partida y suena lo que toque. Se llama una vez al arrancar. */
export function startSound() {
  // Que la música y los efectos suenen a la vez sin quitarse el foco de audio entre ellos.
  try { Sound.setCategory('Playback', true); } catch {}
  useStore.subscribe((s, p) => {
    if (s.screen !== p.screen && s.screen === 'victory') sfx('ui_victoria');
    if (s.combat && s.combat !== p.combat) combatSounds(p.combat, s.combat);
    const g = s.game, h = p.game;
    if (g && h && g !== h && g.slot === h.slot) {
      const town = g.place === 'town';
      if (g.gold > h.gold) sfx(town ? 'coins_pouch' : 'coin_pickup', town ? 1 : MAP);
      else if (g.gold < h.gold) sfx('coins_pouch');
      if (potions(g) < potions(h) && g.gold === h.gold && g.drops === h.drops) sfx('potion_drink', s.combat ? 1 : MAP);
      if (levels(g) > levels(h)) sfx('ui_nivel');
      // Curarse descansando (o con un objeto fuera de combate) suena (el autor 2026-11-06).
      else if (!s.combat && !p.combat && g.savedAt >= h.savedAt && hpOf(g) > hpOf(h)) sfx('heal', town ? 1 : MAP);
    }
    const ev = s.queue[0];
    const fw = ev?.kind === 'farewell', pfw = p.queue[0]?.kind === 'farewell';
    if (fw !== pfw) duckTo(fw ? 0.15 : 1);
    if (ev && ev !== p.queue[0] && ev.kind === 'msg') {
      const opened = ev.img && ev.title !== 'Cofre' && (ev.save || ev.lines.includes('¡Lo consigue!'));
      const burn = ev.items?.some(i => i === ITEMS.torch.img || i === ITEMS.alchemists_fire.img);
      if (ev.title === 'Cofre') sfx('chest_open', MAP);
      else if (ev.title === '¡Trampa!') { sfx('explosion_big', MAP * 0.6); vibra(120); }
      else if (opened) sfx(burn ? 'fireball' : /cofre|arc/.test(ev.img!) ? 'chest_open' : 'door_wood_open', MAP);
      else if (ev.title === 'Paso abierto') sfx('door_wood_open', MAP);
      else if (ev.items?.length) sfx('ui_objeto', MAP);
    }
    refresh();
  });
  AppState.addEventListener('change', a => { away = a !== 'active'; refresh(); });
  refresh();
}
