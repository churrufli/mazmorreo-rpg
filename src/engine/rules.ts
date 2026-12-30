import type { ImgKey } from '../assets';
import {
  ABIL_NAME, Ability, CLASSES, CLASS_SKILLS, ClassId, EXPERTISE, HALF_SLOTS, ITEMS, ITEM_BY_NAME, MAX_LEVEL, SKILLS, SLOTS, Skill, Slots, SPECIES, SpeciesId, XP_LEVELS, WeaponDef, prof,
} from '../data/srd';
import { die, roll, Rng } from './rng';
import { ADVS, AdvId } from './aventuras';

/** basic: equipo inicial de la clase (de partidas antiguas; ya no tiene efecto). */
export interface Item { uid: string; id: string; charges?: number; basic?: boolean }

export interface Char {
  id: string;
  name: string;
  cls: ClassId;
  species: SpeciesId;
  img: ImgKey;
  isHero: boolean;
  level: number;
  xp: number;
  abil: Record<Ability, number>;
  maxHp: number;
  hp: number;
  hitDice: number;
  /** Espacios de conjuro de nivel 1, 2 y 3 (las partidas antiguas guardan solo dos). */
  slots: Slots;
  secondWind: number;
  actionSurge: number;
  channel: number;
  dead: boolean;
  stable: boolean;
  deathS: number;
  deathF: number;
  items: Item[];
  row: 'front' | 'back';
  /** Aventura de la que es el aliado (se queda en su pueblo cuando el héroe va a otra). */
  adv?: AdvId;
  /** Dotes elegidas al llegar al nivel 4 (Alerta, Atacante salvaje). */
  feats?: string[];
  /** Ha llegado al nivel 4 y aún no ha elegido entre +2 a su característica o una dote. */
  featPending?: boolean;
  /** Inspiración heroica (tras la tercera charla en la posada): repite una tirada fallida por aventura. */
  inspired?: boolean;
  /** Ingenioso (humano, SRD 5.2.1): Inspiración heroica que gana tras cada descanso largo. */
  restInsp?: boolean;
  /** Usos del rasgo de especie: Ataque de aliento (dracónido), Reprensión infernal (tiefling) o Descarga de adrenalina (orco). */
  racial?: number;
  /** Orco: ya ha usado Aguante incansable desde el último descanso largo. */
  relentless?: boolean;
  /** Brujo: ya ha usado Astucia mágica desde el último descanso largo. */
  cunning?: boolean;
  /** Mago: ya ha usado Recuperación arcana desde el último descanso largo. */
  arcaneRec?: boolean;
  /** Maldición de la momia: no recupera PG hasta que el templo se la quite. */
  cursed?: boolean;
  /** Petrificado por el basilisco: no puede luchar hasta que el templo le devuelva a la carne. */
  petrified?: boolean;
  /** Poción de fuerza de gigante bebida en el combate en curso. */
  giantStr?: number;
  /** Ya ha usado la Perla de poder desde el último descanso largo. */
  pearl?: boolean;
  /** Paladín de nivel 3: usos de Canalizar divinidad que le quedan (sin valor, todos). */
  divinity?: number;
  /** Brujo de nivel 6: usos de Suerte del oscuro que le quedan (sin valor, todos). */
  luck?: number;
}

export const MAX_ITEMS = 12;
export const mod = (score: number) => Math.floor((score - 10) / 2);
/** Puntuación efectiva: los guanteletes de fuerza de ogro dejan la Fuerza en 19 y la poción de fuerza de gigante, en 21; la diadema de intelecto, la Inteligencia en 19. */
export const score = (c: Char, a: Ability) =>
  a === 'int' ? Math.max(c.abil.int, c.items.some(i => i.id === 'headband_intellect') ? 19 : 0)
  : a !== 'str' ? c.abil[a] : Math.max(c.abil.str, c.giantStr ?? 0, c.items.some(i => i.id === 'gauntlets_ogre_power') ? 19 : 0);
export const abilMod = (c: Char, a: Ability) => mod(score(c, a));
const half = (cls: ClassId) => cls === 'ranger' || cls === 'paladin';
/** Magia del pacto del brujo (SRD 5.2.1): pocos espacios, todos del mismo nivel. */
const PACT: Record<number, Slots> = { 1: [1, 0, 0], 2: [2, 0, 0], 3: [0, 2, 0], 4: [0, 2, 0], 5: [0, 0, 2], 6: [0, 0, 2] };
/** Espacios de conjuro: guerrero y pícaro no lanzan conjuros (el autor, opiniones v0.58). */
export const slotsAt = (cls: ClassId, level: number): Slots => {
  if (cls === 'fighter' || cls === 'rogue' || cls === 'barbarian') return [0, 0, 0];
  const t = (cls === 'warlock' ? PACT : half(cls) ? HALF_SLOTS : SLOTS)[level];
  return [t[0], t[1], t[2]];
};
/** Usos de Ataque de aliento (bonificador de competencia) o de Reprensión infernal (una vez desde nivel 3). */
export const maxRacial = (c: { species: SpeciesId; level: number }) =>
  c.species === 'dragonborn' || c.species === 'orc' ? prof(c.level) : c.species === 'tiefling' && c.level >= 3 ? 1 : 0;
/** Espacios que le quedan en total (de cualquier nivel). */
export const slotsLeft = (c: Char) => c.slots[0] + c.slots[1] + (c.slots[2] ?? 0);
/** Usos de Canalizar divinidad, Enemigo predilecto, Furia (bárbaro) o la reserva de Imposición de manos (paladín). */
export const maxChannel = (c: { cls: ClassId; level: number }) =>
  c.cls === 'paladin' ? 5 * c.level : c.cls === 'barbarian' ? (c.level >= 6 ? 4 : c.level >= 3 ? 3 : 2)
    : (c.cls === 'cleric' && c.level >= 6) || (c.cls === 'ranger' && c.level >= 5) ? 3 : 2;
/** Subclase del SRD 5.2.1: una por clase, desde el nivel 3 y sin elegir (el autor 2026-12-22). */
export const SUBCLASS: Record<ClassId, { name: string; blurb: string }> = {
  fighter: { name: 'Campeón', blurb: 'Aspira a la excelencia física en combate: críticos con 19 o 20 y ventaja en la iniciativa y en Atletismo.' },
  rogue: { name: 'Ladrón', blurb: 'Busca tesoros como los aventureros clásicos: usa objetos con la acción adicional y trepa sin esfuerzo.' },
  cleric: { name: 'Dominio de la vida', blurb: 'Alivia las penas del mundo: curaciones más fuertes y Preservar vida.' },
  wizard: { name: 'Evocador', blurb: 'Crea efectos elementales explosivos: sus trucos dañan aunque fallen.' },
  ranger: { name: 'Cazador', blurb: 'Protege la naturaleza y a la gente: más daño a los enemigos heridos y conoce los puntos débiles de su presa.' },
  paladin: { name: 'Juramento de entrega', blurb: 'Defiende los ideales de la justicia y el orden: Arma sagrada con Canalizar divinidad.' },
  barbarian: { name: 'Senda del berserker', blurb: 'Canaliza la furia en una violencia indómita: Frenesí con Ataque temerario.' },
  warlock: { name: 'Patrón infernal', blurb: 'Pacto con los Planos Inferiores: PG temporales al caer un enemigo y Suerte del oscuro.' },
};
export const subclassOf = (c: { cls: ClassId; level: number }) => (c.level >= 3 ? SUBCLASS[c.cls] : undefined);
/** Canalizar divinidad del paladín (SRD 5.2.1): dos usos desde el nivel 3. */
export const maxDivinity = (c: { cls: ClassId; level: number }) => (c.cls === 'paladin' && c.level >= 3 ? 2 : 0);
export const divinityLeft = (c: Char) => Math.min(c.divinity ?? maxDivinity(c), maxDivinity(c));
/** Suerte del oscuro (brujo infernal de nivel 6): tantos usos como su Carisma, mínimo uno, por descanso largo. */
export const maxLuck = (c: Char) => (c.cls === 'warlock' && c.level >= 6 ? Math.max(1, abilMod(c, 'cha')) : 0);
export const luckLeft = (c: Char) => Math.min(c.luck ?? maxLuck(c), maxLuck(c));
/** Discípulo de la vida (clérigo de nivel 3): una curación con un espacio de ese nivel suma 2 + el nivel. */
export const lifeBonus = (c: Char, slot: number) => (c.cls === 'cleric' && c.level >= 3 && slot > 0 ? 2 + slot : 0);
export const isDown = (c: Char) => c.dead || c.hp <= 0;

const CONSUMABLE = ['potion', 'throw', 'scroll'];
/** Objetos que no se venden ni se tiran: el equipo básico de clase y las llaves. */
/** Lo que no se vende ni se deja: las llaves (ya no hay equipo básico, el autor 2026-11-06). */
export const keeps = (it: Item) => !!ITEMS[it.id]?.key;
let uidN = 0;
export const newItem = (id: string): Item => ({
  uid: `${id}-${Date.now().toString(36)}-${(uidN++).toString(36)}`,
  id,
  charges: ITEMS[id]?.charges,
});

/** Existencias previas a la compra, incluidas las de compañeros que esperan en la posada. */
export function itemOwnership(party: Char[], id: string): string {
  const owners = party.map(c => ({ name: c.name, count: c.items.filter(it => it.id === id).length })).filter(c => c.count > 0);
  return owners.length ? `Ya lo tienen: ${owners.map(c => `${c.name} ×${c.count}`).join(', ')}.` : 'Ningún personaje tiene este objeto.';
}

const hpPerLevel = (cls: ClassId, species: SpeciesId, con: number) =>
  CLASSES[cls].hitDie / 2 + 1 + mod(con) + (species === 'dwarf' ? 1 : 0);

function hpAt(cls: ClassId, species: SpeciesId, con: number, level: number) {
  const first = CLASSES[cls].hitDie + mod(con) + (species === 'dwarf' ? 1 : 0);
  return first + (level - 1) * hpPerLevel(cls, species, con);
}

export const levelForXp = (xp: number) => XP_LEVELS.filter(t => xp >= t).length;

export function makeChar(o: {
  id: string; name: string; cls: ClassId; species: SpeciesId; img: ImgKey; isHero: boolean; level: number; xp: number; items: string[];
  abil?: Record<Ability, number>;
}): Char {
  const abil = { ...(o.abil ?? CLASSES[o.cls].abil) };
  const maxHp = hpAt(o.cls, o.species, abil.con, o.level);
  return {
    ...o,
    abil,
    maxHp,
    hp: maxHp,
    hitDice: o.level,
    slots: slotsAt(o.cls, o.level),
    secondWind: 2,
    actionSurge: 1,
    channel: maxChannel(o),
    racial: maxRacial(o),
    dead: false,
    stable: false,
    deathS: 0,
    deathF: 0,
    items: o.items.map(id => ({ ...newItem(id), basic: !CONSUMABLE.includes(ITEMS[id]?.kind) || undefined })),
    restInsp: o.species === 'human' || undefined,
    row: o.cls === 'wizard' || o.cls === 'ranger' || o.cls === 'warlock' ? 'back' : 'front',
  };
}

const CLASS_EN: Record<ClassId, string> = { fighter: 'Fighter', cleric: 'Cleric', rogue: 'Rogue', wizard: 'Wizard', ranger: 'Ranger', paladin: 'Paladin', barbarian: 'Barbarian', warlock: 'Warlock' };
const ALLY_CLASS: Record<string, ClassId> = { Fighter: 'fighter', Cleric: 'cleric', Rogue: 'rogue', Wizard: 'wizard', Ranger: 'ranger', Paladin: 'paladin', Barbarian: 'barbarian', Warlock: 'warlock' };
const ALLY_SPECIES: Record<string, SpeciesId> = { Enana: 'dwarf', Enano: 'dwarf', Mediano: 'halfling', Humano: 'human', Humana: 'human', Elfa: 'elf', Orca: 'orc', Dracónida: 'dragonborn', Tiefling: 'tiefling' };

export function createHero(name: string, cls: ClassId, species: SpeciesId, abil?: Record<Ability, number>, img?: ImgKey): Char {
  return makeChar({
    id: 'hero', name, cls, species, img: img ?? (`hero_${cls}_${species}` as ImgKey), isHero: true, level: 1, xp: 0,
    items: CLASSES[cls].items, abil,
  });
}

/** Qué aliado se une en una zona según la clase del héroe (el suplente sustituye al de su misma clase). */
export function allyFor(heroCls: ClassId, defaultAlly: string, adv: AdvId = 'hondaroca'): string {
  const a = ADVS[adv].data.allies.find(x => x.id === defaultAlly)!;
  return ALLY_CLASS[a.class] === heroCls ? ADVS[adv].sub : defaultAlly;
}

export function createAlly(allyId: string, level: number, xp: number, adv: AdvId = 'hondaroca'): Char {
  const a = ADVS[adv].data.allies.find(x => x.id === allyId)!;
  const c = makeChar({
    id: allyId, name: a.name, cls: ALLY_CLASS[a.class], species: ALLY_SPECIES[a.species] ?? 'human',
    img: ADVS[adv].allyImg[allyId], isHero: false, level, xp,
    items: a.starting_items.map(n => ITEM_BY_NAME[n]).filter(Boolean),
  });
  c.adv = adv;
  return c;
}
export { CLASS_EN };

export function armorClass(c: Char): number {
  const def = CLASSES[c.cls];
  const dex = abilMod(c, 'dex');
  let best = 10 + dex;
  for (const it of c.items) {
    const a = ITEMS[it.id]?.armor;
    if (a && def.armor.includes(a.type)) best = Math.max(best, a.base + Math.min(dex, a.dexMax ?? 99) + (a.bonus ?? 0));
  }
  const wearsArmor = best !== 10 + dex;
  const shield = def.armor.includes('shield') && c.items.some(i => ITEMS[i.id]?.kind === 'shield') ? (c.items.some(i => i.id === 'shield_plus1') ? 3 : 2) : 0;
  // Brazales de defensa (SRD): +2 sin armadura ni escudo.
  const bracers = !wearsArmor && !shield && c.items.some(i => i.id === 'bracers_defense') ? 2 : 0;
  // Estilo de combate Defensa (SRD 5.2.1): el guerrero desde el nivel 1; el paladín, desde el 2.
  const defense = (c.cls === 'fighter' || (c.cls === 'paladin' && c.level >= 2)) && wearsArmor ? 1 : 0;
  // Defensa sin armadura del bárbaro: 10 + Destreza + Constitución si es mejor que su armadura.
  if (c.cls === 'barbarian') best = Math.max(best, 10 + dex + abilMod(c, 'con'));
  // Invocación Armadura de sombras del brujo: armadura de mago a voluntad, 13 + Destreza.
  if (c.cls === 'warlock') best = Math.max(best, 13 + dex);
  return best + shield + defense + bracers + protection(c);
}

/**
 * ¿Lo lleva puesto o en la mano? La mejor armadura que sabe usar, el escudo si su clase lo usa
 * y cada arma distinta (todas salen en combate). Devuelve el motivo si no.
 */
export function equipState(c: Char, it: Item): { on: boolean; why?: string } | undefined {
  const d = ITEMS[it.id];
  if (!d) return undefined;
  const def = CLASSES[c.cls];
  if (d.armor) {
    if (!def.armor.includes(d.armor.type)) return { on: false, why: `${CLASSES[c.cls].name}: no sabe llevar esta armadura. Dásela a quien pueda.` };
    const dex = abilMod(c, 'dex');
    const ac = (x: Item) => { const a = ITEMS[x.id]?.armor; return a && def.armor.includes(a.type) ? a.base + Math.min(dex, a.dexMax ?? 99) + (a.bonus ?? 0) : -1; };
    const best = c.items.reduce<Item | undefined>((b, x) => (ac(x) > (b ? ac(b) : -1) ? x : b), undefined);
    return best?.uid === it.uid ? { on: true } : { on: false, why: 'Lleva puesta otra armadura mejor.' };
  }
  if (d.kind === 'shield') {
    if (!def.armor.includes('shield')) return { on: false, why: `${CLASSES[c.cls].name}: no sabe usar escudo.` };
    const worn = c.items.find(x => x.id === 'shield_plus1') ?? c.items.find(x => ITEMS[x.id]?.kind === 'shield');
    return worn?.uid === it.uid ? { on: true } : { on: false, why: 'Ya lleva otro escudo.' };
  }
  if (d.weapon) {
    if (!weapons(c).some(x => x.uid === it.uid)) return { on: false, why: d.weapon.ranged ? 'Lleva otra arma a distancia mejor.' : 'Lleva otra arma cuerpo a cuerpo mejor.' };
    return proficientWith(c, it.id) ? { on: true } : { on: true, why: 'La usa sin competencia: no suma su bonificador de competencia.' };
  }
  if (d.kind === 'wondrous') {
    const why = wondrousOff(c, it.id);
    return why ? { on: false, why } : { on: true, why: 'Funciona con solo llevarlo.' };
  }
  return undefined;
}

/** Por qué un objeto maravilloso no le sirve a c (el resto funciona con solo llevarlo). */
function wondrousOff(c: Char, id: string): string | undefined {
  if (id === 'bracers_defense' && armorClass(c) === armorClass({ ...c, items: c.items.filter(i => i.id !== id) }))
    return 'Solo protegen sin armadura ni escudo.';
  if ((id === 'pearl_power' || id === 'wand_war_mage') && !CLASSES[c.cls].spell) return 'No lanza conjuros: no le sirve.';
  if (id === 'bracers_archery' && !c.items.some(i => BOWS.includes(i.id))) return 'No lleva arco.';
  return undefined;
}

/**
 * Cuánto le sirve a c un objeto que no es arma al encontrarlo (0 si nada): la CA que gana con armadura,
 * escudo, brazales, anillo o capa de protección; 1 si es otro objeto maravilloso que le sirve y no lleva ya.
 */
export function gearGain(c: Char, id: string): number {
  const d = ITEMS[id];
  if (!d || d.weapon) return 0;
  const withIt = { ...c, items: [...c.items, { uid: '_ganancia', id }] };
  const ca = armorClass(withIt) - armorClass(c);
  if (ca > 0 || d.armor || d.kind === 'shield') return ca;
  return d.kind === 'wondrous' && !c.items.some(i => i.id === id) && !wondrousOff(withIt, id) ? 1 : 0;
}

/** «+5 · 1d8+3 (media 7,5)»: lo que hace un arma en manos de c. */
const weaponLine = (c: Char, id: string) => {
  const w = ITEMS[id].weapon!, s = weaponStat(c, id);
  const [n, f] = w.dice.split('d').map(Number);
  const avg = n * (f + 1) / 2 + s.dmgBonus;
  const sg = (x: number) => (x >= 0 ? `+${x}` : `${x}`);
  const ex = w.extra ? ` + ${w.extra.dice} de ${w.extra.type}` : '';
  return `${sg(s.toHit)} · ${w.dice}${s.dmgBonus ? sg(s.dmgBonus) : ''}${ex} (media ${String(Math.max(1, avg + extraAvg(w))).replace('.', ',')})`;
};

/**
 * Comparación con lo que ya lleva, para decidir al comprar o repartir (el objeto `uid` si ya es suyo; si no, uno nuevo).
 * Armadura y escudo: la CA con y sin él. Armas: ataque y daño medio frente a la que lleva del mismo tipo.
 */
export function compareItem(c: Char, id: string, uid?: string): string | undefined {
  const d = ITEMS[id];
  if (!d) return undefined;
  const owned = !!uid && c.items.some(x => x.uid === uid);
  const without = owned ? c.items.filter(x => x.uid !== uid) : c.items;
  const withIt = owned ? c.items : [...c.items, { uid: '_comparar', id }];
  if (d.armor || d.kind === 'shield') {
    const a = armorClass({ ...c, items: without }), b = armorClass({ ...c, items: withIt });
    if (b <= a) return `No le mejora la CA (${a}).`;
    return owned ? `Le da CA ${b}; sin ello tendría ${a}.` : `Su CA pasaría de ${a} a ${b}.`;
  }
  if (d.weapon) {
    const cur = weapons({ ...c, items: without }).find(x => !!ITEMS[x.id].weapon!.ranged === !!d.weapon!.ranged);
    const line = `Con ${c.name.split(' ')[0]}: ${weaponLine(c, id)}`;
    if (!cur) return `${line}. No lleva otra arma ${d.weapon.ranged ? 'a distancia' : 'cuerpo a cuerpo'}.`;
    return owned ? `${line}. Sin ella usaría ${ITEMS[cur.id].name}: ${weaponLine(c, cur.id)}.` : `${line}. Ahora usa ${ITEMS[cur.id].name}: ${weaponLine(c, cur.id)}.`;
  }
  return undefined;
}

export function proficientWith(c: Char, itemId: string): boolean {
  const w = ITEMS[itemId]?.weapon;
  if (!w) return false;
  const m = CLASSES[c.cls].martial;
  if (!w.martial || m === true) return true;
  return m === 'finesse' && !!w.finesse;
}

const BOWS = ['shortbow', 'longbow', 'longbow_plus1'];

export function weaponStat(c: Char, itemId: string) {
  const w = ITEMS[itemId].weapon!;
  const abil: Ability = w.ranged ? 'dex' : w.finesse && abilMod(c, 'dex') > abilMod(c, 'str') ? 'dex' : 'str';
  const m = abilMod(c, abil);
  const archery = c.cls === 'ranger' && c.level >= 2 && w.ranged ? 2 : 0; // estilo de combate Tiro con arco
  // Brazales de arquería (SRD): +2 al daño con arcos cortos y largos.
  const bracers = BOWS.includes(itemId) && c.items.some(i => i.id === 'bracers_archery') ? 2 : 0;
  return {
    toHit: m + (proficientWith(c, itemId) ? prof(c.level) : 0) + (w.bonus ?? 0) + archery,
    dmgBonus: m + (w.bonus ?? 0) + bracers,
    abil,
  };
}

/** Daño medio del daño adicional de un arma (Lengua de fuego). */
const extraAvg = (w: WeaponDef) => { if (!w.extra) return 0; const [n, f] = w.extra.dice.split('d').map(Number); return n * (f + 1) / 2; };

/** Daño medio de un arma en manos de c (para elegir cuál lleva equipada). */
const weaponScore = (c: Char, id: string) => {
  const [n, f] = ITEMS[id].weapon!.dice.split('d').map(Number);
  const s = weaponStat(c, id);
  return n * (f + 1) / 2 + extraAvg(ITEMS[id].weapon!) + s.dmgBonus + s.toHit * 0.5;
};

/** Armas equipadas: la mejor cuerpo a cuerpo y la mejor a distancia (el autor 2026-11-06: solo se equipa una de cada). */
export const weapons = (c: Char) => {
  const best = (ranged: boolean) => c.items.filter(i => ITEMS[i.id]?.weapon && !!ITEMS[i.id].weapon!.ranged === ranged)
    .reduce<Item | undefined>((b, x) => (!b || weaponScore(c, x.id) > weaponScore(c, b.id) ? x : b), undefined);
  return [best(false), best(true)].filter((x): x is Item => !!x);
};

export function saveBonus(c: Char, a: Ability): number {
  return abilMod(c, a) + (CLASSES[c.cls].saves.includes(a) ? prof(c.level) : 0) + protection(c) + luck(c);
}
/** Capa y anillo de protección (SRD): +1 a la CA y a las salvaciones cada uno. */
const protection = (c: Char) => c.items.filter(i => i.id === 'cloak_protection' || i.id === 'ring_protection').length;

export const spellDc = (c: Char) => 8 + prof(c.level) + abilMod(c, CLASSES[c.cls].spell ?? 'int');
export const spellAttack = (c: Char) => prof(c.level) + abilMod(c, CLASSES[c.cls].spell ?? 'int') + Math.max(0, ...c.items.map(i => ITEMS[i.id].spellBonus ?? 0));

export function passivePerception(c: Char): number {
  const p = CLASSES[c.cls].perception || c.species === 'elf' || c.species === 'human';
  return 10 + abilMod(c, 'wis') + (p ? prof(c.level) : 0);
}

/** Veces que suma la competencia en una habilidad: 0 (sin competencia), 1 o 2 (pericia del pícaro). */
export function skillProf(c: Char, s: Skill): 0 | 1 | 2 {
  if (EXPERTISE[c.cls]?.includes(s)) return 2;
  if (s === 'perception') return CLASSES[c.cls].perception || c.species === 'elf' || c.species === 'human' ? 1 : 0;
  return CLASS_SKILLS[c.cls].includes(s) ? 1 : 0;
}
/** Bonificador de una prueba de habilidad: su característica más la competencia (doble con pericia). */
export const skillBonus = (c: Char, s: Skill) => abilMod(c, SKILLS[s].abil) + skillProf(c, s) * prof(c.level) + luck(c);
/** Piedra de la suerte (SRD): +1 a las pruebas de característica y a las salvaciones. */
const luck = (c: Char) => (c.items.some(i => i.id === 'luckstone') ? 1 : 0);
/**
 * Prueba con d20 (SRD 5.2.1) con ventaja (adv > 0) o desventaja (adv < 0). Fortuna (mediano): al sacar un 1, repite
 * la tirada y usa el nuevo resultado. `fortuna` dice si se ha repetido algún 1, para anunciarlo.
 */
export function d20Test(r: Rng, c: Char | undefined, adv = 0): { d20: number; other?: number; fortuna: boolean } {
  let fortuna = false;
  const one = () => { let v = die(r, 20); if (v === 1 && c?.species === 'halfling') { fortuna = true; v = die(r, 20); } return v; };
  const a = one();
  if (!adv) return { d20: a, fortuna };
  const b = one(), keep = adv > 0 ? Math.max(a, b) : Math.min(a, b);
  return { d20: keep, other: keep === a ? b : a, fortuna };
}
/** Texto del aviso de Fortuna, con el nombre del rasgo del SRD. */
export const fortunaTxt = (name: string) => `Fortuna: ${name} saca un 1 y repite la tirada.`;
/** Botas élficas y capa élfica (SRD): ventaja en las pruebas de Sigilo. */
export const elvenBoots = (c: Char) => c.items.some(i => i.id === 'elven_boots' || i.id === 'elven_cloak');
/** Nombre del objeto que da ventaja en Sigilo, para anunciarlo. */
export const elvenName = (c: Char) => (c.items.some(i => i.id === 'elven_boots') ? 'Botas élficas' : 'Capa élfica');

/** La niebla se ve a 2 casillas si alguien lleva antorcha o sabe el truco Luz (clérigo o mago). */
export const sightRadius = (party: Char[]) =>
  party.some(c => !c.dead && (c.cls === 'cleric' || c.cls === 'wizard' || c.items.some(i => i.id === 'torch'))) ? 2 : 1;

/**
 * Reparte PX entre los vivos y sube de nivel. Devuelve los mensajes.
 * `cap` es el nivel objetivo de la aventura: dentro de ella nadie lo pasa y los PX sobrantes se pierden.
 */
/** `spare` recoge los PX que se pierden por el tope de la aventura (se pagan en oro al ganar un combate). */
/**
 * `deeds`: lo que ha hecho cada personaje en el combate (por id). Con ellos, la mitad de los PX se reparte a partes
 * iguales y la otra mitad según lo hecho, para que cada uno suba a su ritmo (el autor 2026-12-09).
 */
/**
 * `wait`: nombre de la zona en la que se sube (el autor 2026-12-22). Hasta llegar, los PX llenan la barra hasta el
 * umbral del nivel objetivo, pero no suben de nivel; lo que sobra va al botín como con el tope.
 */
export function gainXp(party: Char[], total: number, cap = MAX_LEVEL, spare?: { xp: number }, deeds?: Record<string, number>, wait?: string): string[] {
  const alive = party.filter(c => !c.dead);
  if (!alive.length || !total) return [];
  const sum = alive.reduce((n, c) => n + (deeds?.[c.id] ?? 0), 0);
  const share = (c: Char) => (deeds && sum > 0 && alive.length > 1 ? Math.floor(total / 2 / alive.length + (total / 2) * ((deeds[c.id] ?? 0) / sum)) : Math.floor(total / alive.length));
  const gains = alive.map(share);
  const same = gains.every(n => n === gains[0]);
  const msgs = alive.length === 1 ? [`${alive[0].name} gana ${gains[0]} PX.`] : same ? [`Cada miembro del grupo gana ${gains[0]} PX.`] : alive.map((c, i) => `${c.name} gana ${gains[i]} PX.`);
  const top = cap < MAX_LEVEL ? XP_LEVELS[cap - 1] : Infinity;
  let capped = false;
  alive.forEach((c, i) => {
    const each = gains[i];
    const n = Math.max(0, Math.min(each, top - c.xp));
    if (n < each && c.level <= cap) { capped = true; if (spare) spare.xp += each - n; }
    msgs.push(...addXp(c, n, !!wait));
  });
  if (capped) msgs.push(wait ? `Ya tenéis los PX del nivel ${cap}: subiréis al llegar a «${wait}».` : `Nivel ${cap} es el máximo en esta aventura: los PX de más no cuentan.`);
  return msgs;
}

/** Mejora de característica o dote: nivel 4 para todos y también nivel 6 para el guerrero (SRD). */
const featAt = (c: Char) => c.level === 4 || (c.level === 6 && c.cls === 'fighter');

/** Suma PX a un personaje y le sube los niveles que toquen. */
function addXp(c: Char, n: number, hold = false): string[] {
  const msgs: string[] = [];
  c.xp += n;
  while (!hold && c.level < MAX_LEVEL && levelForXp(c.xp) > c.level) {
    c.level++;
    // El jugador elige entre +2 a la característica principal o una dote (ver chooseFeat).
    if (featAt(c)) c.featPending = true;
    const gain = hpPerLevel(c.cls, c.species, c.abil.con);
    c.maxHp += gain;
    if (c.hp > 0) c.hp += gain;
    c.hitDice++;
    const s = slotsAt(c.cls, c.level), p = slotsAt(c.cls, c.level - 1);
    if (c.cls === 'warlock') {
      // Los espacios de pacto cambian de nivel: se conservan los gastados y el resto pasa al nivel nuevo.
      const spent = Math.max(0, p[0] + p[1] + p[2] - slotsLeft(c));
      const left = Math.max(0, s[0] + s[1] + s[2] - spent);
      c.slots = s.map(x => (x ? left : 0)) as Slots;
    } else c.slots = [c.slots[0] + s[0] - p[0], c.slots[1] + s[1] - p[1], (c.slots[2] ?? 0) + s[2] - p[2]];
    c.channel += maxChannel(c) - maxChannel({ cls: c.cls, level: c.level - 1 });
    const racialUp = maxRacial(c) - maxRacial({ species: c.species, level: c.level - 1 });
    c.racial = (c.racial ?? 0) + racialUp;
    msgs.push(`¡${c.name} sube a nivel ${c.level}! (+${gain} PG)${featAt(c) ? ' Puede elegir una mejora de característica o una dote.' : ''}`);
    if (c.level === 3) msgs.push(`Subclase: ${SUBCLASS[c.cls].name}. ${SUBCLASS[c.cls].blurb}`);
    msgs.push(...(LEVEL_FEATURES[c.level]?.[c.cls] ?? []));
    const extraSlots = c.cls === 'warlock' ? [] : s.map((slots, i) => slots - p[i] > 0 ? `+${slots - p[i]} de nivel ${i + 1}` : '').filter(Boolean);
    if (c.cls === 'warlock' && s.join() !== p.join()) msgs.push(`Magia del pacto: ${s.find(x => x)} espacios de nivel ${s.findIndex(x => x) + 1}.`);
    if (extraSlots.length) msgs.push(`Espacios de conjuro: ${extraSlots.join(', ')}.`);
    const extraChannel = maxChannel(c) - maxChannel({ cls: c.cls, level: c.level - 1 });
    if (extraChannel > 0 && c.cls === 'paladin') msgs.push(`Imposición de manos: +${extraChannel} PG en la reserva de curación.`);
    if (extraChannel > 0 && c.cls === 'cleric') msgs.push(`Chispa divina: +${extraChannel} uso.`);
    if (extraChannel > 0 && c.cls === 'barbarian') msgs.push(`Furia: +${extraChannel} uso.`);
    if (extraChannel > 0 && c.cls === 'ranger') msgs.push(`Enemigo predilecto: +${extraChannel} Marca del cazador sin gastar espacio.`);
    if (racialUp > 0 && c.species === 'dragonborn') msgs.push(`Ataque de aliento: +${racialUp} uso.`);
    if (racialUp > 0 && c.species === 'orc') msgs.push(`Descarga de adrenalina: +${racialUp} uso.`);
    if (racialUp > 0 && c.species === 'tiefling') msgs.push('Nueva habilidad de tiefling: Reprensión infernal. Una vez por descanso largo, quien te dañe sufre 2d10 de fuego (salvación de Destreza).');
    if (c.level === 5 && c.species === 'dragonborn') msgs.push('Mejora de Ataque de aliento: inflige 2d10.');
    if (c.level === 5 && c.species === 'tiefling') msgs.push('Mejora de truco: Descarga de fuego inflige 2d10.');
    if (prof(c.level) > prof(c.level - 1)) msgs.push(`Competencia: +${prof(c.level - 1)} → +${prof(c.level)} en las tiradas que la usan.`);
  }
  return msgs;
}

/** Solo habilidades y mejoras que ya están implementadas en las reglas y el combate. */
export const LEVEL_FEATURES: Partial<Record<number, Partial<Record<ClassId, string[]>>>> = {
  2: {
    paladin: ['Nuevo estilo de combate: Defensa. +1 a la CA mientras lleves armadura.'],
    barbarian: ['Nueva habilidad: Sentir el peligro. Ventaja en las salvaciones de Destreza.'],
    fighter: ['Nueva habilidad: Oleada de acción. Permite realizar otra acción en el turno.'],
    rogue: ['Nueva habilidad: Esconderse como acción adicional.'],
    cleric: ['Nueva habilidad: Chispa divina. Cura 1d8 + Sabiduría a un aliado.'],
    ranger: ['Nuevo estilo: Tiro con arco. +2 a las tiradas de ataque con armas a distancia.'],
    warlock: ['Nueva invocación: Descarga agónica. Descarga sobrenatural suma tu Carisma al daño.', 'Nueva habilidad: Astucia mágica. Una vez por descanso largo, tras un combate recuperas la mitad de tus espacios de pacto.'],
  },
  3: {
    fighter: ['Crítico mejorado. Los ataques con armas son críticos con 19 o 20.', 'Atleta sobresaliente. Ventaja en la iniciativa y en las pruebas de Atletismo, también al trepar a la cornisa.'],
    rogue: ['Mejora de habilidad: Ataque furtivo aumenta de 1d6 a 2d6.', 'Manos rápidas. Lanzar un objeto, esparcir un polvo o usar una varita con la acción adicional.', 'Balconero. Trepas a la cornisa sin tirada.'],
    cleric: ['Nuevo conjuro: Arma espiritual. Ataque como acción adicional por 1d8 + Sabiduría.', 'Discípulo de la vida. Tus curaciones con un espacio de conjuro suman 2 + el nivel del espacio.', 'Preservar vida. Con Canalizar divinidad, repartes 5 × tu nivel en PG entre los aliados malheridos, hasta la mitad de sus PG.'],
    wizard: ['Nuevo conjuro: Rayo abrasador. Lanza tres rayos de 2d6.', 'Truco potente. Si fallas con Descarga de fuego o Rayo de escarcha, el objetivo recibe igualmente la mitad del daño.'],
    ranger: ['Azote de colosos. Una vez por turno, +1d8 al acertar con un arma a un enemigo que ya esté herido.', 'Sabiduría del cazador. Al marcar a tu presa sabes sus resistencias e inmunidades.'],
    paladin: ['Arma sagrada. Con Canalizar divinidad (2 usos), sumas tu Carisma a los ataques cuerpo a cuerpo hasta el final del combate, y el arma hace daño radiante si así hiere más.'],
    barbarian: ['Frenesí. En Furia y con Ataque temerario, el primer golpe que aciertes en tu turno hace 2d6 más.'],
    warlock: ['Conjuros del infernal: Manos ardientes y Rayo abrasador, con espacios de nivel 2.', 'Bendición del oscuro. Al caer un enemigo por tu mano o delante de ti, ganas PG temporales.'],
  },
  5: {
    fighter: ['Nueva habilidad: Ataque adicional. Ataca dos veces con tu arma.'],
    ranger: ['Nueva habilidad: Ataque adicional. Ataca dos veces con tu arma.'],
    paladin: ['Nueva habilidad: Ataque adicional. Ataca dos veces con tu arma.'],
    barbarian: ['Nueva habilidad: Ataque adicional. Ataca dos veces con tu arma.'],
    rogue: ['Mejora de habilidad: Ataque furtivo aumenta de 2d6 a 3d6.', 'Esquiva asombrosa. Con tu reacción, recibes la mitad del daño de un ataque que te alcance.'],
    wizard: ['Nuevo conjuro: Bola de fuego. Inflige 8d6 de daño a una fila.', 'Mejora de trucos: Descarga de fuego inflige 2d10 y Rayo de escarcha, 2d8.'],
    cleric: ['Nuevo conjuro: Curación en masa. Cura 2d4 + Sabiduría a todo el grupo.', 'Mejora de truco: Llama sagrada inflige 2d8.'],
    warlock: ['Nuevo conjuro: Bola de fuego. Inflige 8d6 de daño a una fila.', 'Mejora de truco: Descarga sobrenatural lanza dos rayos.'],
  },
  6: {
    paladin: ['Nueva habilidad: Aura de protección. El grupo suma tu modificador de Carisma (mínimo +1) a las salvaciones mientras sigues en pie.'],
    cleric: ['Sanador bendito. Al curar a otro con un espacio de conjuro, tú recuperas 2 + el nivel del espacio.'],
    barbarian: ['Furia irracional. En Furia no te pueden asustar, y entrar en Furia te quita el miedo.'],
    warlock: ['Suerte del oscuro. Tantas veces como tu Carisma (mínimo una) por descanso largo, sumas 1d10 a una prueba o salvación fallida si así la superas.'],
  },
};

/** Hito al terminar una aventura: todo el grupo sube como mínimo a ese nivel (el autor 2026-11-04, subida mixta). */
export function raiseTo(c: Char, level: number): string[] {
  if (c.dead || c.level >= level) return [];
  return addXp(c, XP_LEVELS[level - 1] - c.xp);
}

/** Característica principal de la clase (la que sube con la mejora del nivel 4). */
export const mainAbil = (c: Char): Ability =>
  (Object.keys(CLASSES[c.cls].abil) as Ability[]).sort((a, b) => CLASSES[c.cls].abil[b] - CLASSES[c.cls].abil[a])[0];

/** Mejoras del nivel 4 (y 6 del guerrero, SRD 5.2): mejora de característica o una dote sin requisitos. */
export const FEATS = {
  asi: { name: 'Mejora de característica', desc: (c: Char) => `+2 a ${ABIL_NAME[mainAbil(c)]} (${c.abil[mainAbil(c)]} → ${Math.min(20, c.abil[mainAbil(c)] + 2)}).` },
  alert: { name: 'Alerta', desc: () => 'Sumas tu bonificador de competencia (+2) a la iniciativa: sueles actuar antes.' },
  savage: { name: 'Atacante salvaje', desc: () => 'Una vez por turno, al dañar con un arma tiras los dados de daño dos veces y te quedas con el mejor.' },
} as const;
export type FeatId = keyof typeof FEATS;

export function chooseFeat(c: Char, f: FeatId) {
  if (!c.featPending) return;
  c.featPending = false;
  if (f === 'asi') { const m = mainAbil(c); c.abil[m] = Math.min(20, c.abil[m] + 2); }
  else c.feats = [...(c.feats ?? []), f];
}

/** ¿Sirve de algo descansar? Corto: alguien herido. Largo: además, conjuros o usos gastados. */
export function needsRest(party: Char[], long: boolean): boolean {
  return party.some(c => !c.dead && (c.hp < c.maxHp || c.secondWind < 2 || ((c.cls === 'warlock' || (c.cls === 'wizard' && !c.arcaneRec)) && slotsLeft(c) < slotsAt(c.cls, c.level).reduce((a, b) => a + b, 0)) || (long && (
    (c.racial ?? 0) < maxRacial(c) || !!c.cunning || divinityLeft(c) < maxDivinity(c) || luckLeft(c) < maxLuck(c) ||
    slotsLeft(c) < slotsAt(c.cls, c.level).reduce((a, b) => a + b, 0) || c.hitDice < c.level || c.channel < maxChannel(c) || c.actionSurge < 1))));
}

/** Dados de golpe que harían falta, de media, para curarse del todo (como mucho, los que le quedan). */
export function diceToHeal(c: Char): number {
  if (c.dead || c.hp >= c.maxHp) return 0;
  const avg = Math.max(1, CLASSES[c.cls].hitDie / 2 + 1 + abilMod(c, 'con')) * (c.items.some(i => i.id === 'periapt_wound_closure') ? 2 : 1);
  return Math.min(c.hitDice, Math.ceil((c.maxHp - c.hp) / avg));
}

/** Lo que recupera cada clase con un descanso corto, además de los dados de golpe (SRD 5.2.1). */
export function shortRestGain(c: Char): string | undefined {
  if (c.cls === 'warlock') return 'recupera todos sus espacios de conjuro';
  if (c.cls === 'fighter') return 'recupera Tomar aliento y Acción súbita';
  if (c.cls === 'cleric') return 'recupera Canalizar divinidad';
  if (c.cls === 'wizard' && !c.arcaneRec && slotsLeft(c) < slotsAt(c.cls, c.level).reduce((a, b) => a + b, 0)) return 'recupera espacios con Recuperación arcana';
  if (pearlSlot(c) >= 0) return 'recupera un espacio de conjuro con la Perla de poder';
  if (c.species === 'orc') return 'recupera Descarga de adrenalina';
  return undefined;
}

/**
 * Descanso corto: gasta hasta `dice` dados de golpe (SRD 5.2.1: el jugador elige cuántos; por defecto, los que
 * hagan falta para curarse del todo).
 */
export function shortRest(c: Char, rng: Rng, dice = c.hitDice): number {
  if (c.dead) return 0;
  let healed = 0;
  let left = dice;
  while (left > 0 && c.hitDice > 0 && c.hp < c.maxHp) {
    left--;
    c.hitDice--;
    const periapt = c.items.some(i => i.id === 'periapt_wound_closure') ? 2 : 1;
    const h0 = Math.max(1, roll(rng, `1d${CLASSES[c.cls].hitDie}`) + abilMod(c, 'con')) * periapt;
    // Maldición de la momia: la curación se queda en la mitad hasta quitarla en el templo.
    const h = c.cursed ? Math.max(1, Math.floor(h0 / 2)) : h0;
    healed += Math.min(h, c.maxHp - c.hp);
    c.hp = Math.min(c.maxHp, c.hp + h);
  }
  if (c.hp > 0) Object.assign(c, { stable: false, deathS: 0, deathF: 0 });
  c.secondWind = Math.min(2, c.secondWind + 1);
  c.actionSurge = 1;
  // Canalizar divinidad y Furia: un uso con el descanso corto. Enemigo predilecto (explorador), solo con el largo (SRD 5.2.1).
  if (c.cls !== 'paladin' && c.cls !== 'ranger') c.channel = Math.min(maxChannel(c), c.channel + 1);
  // Canalizar divinidad del paladín: un uso con el descanso corto.
  if (c.divinity !== undefined) c.divinity = Math.min(maxDivinity(c), c.divinity + 1);
  // Magia del pacto: el brujo recupera todos sus espacios con un descanso corto.
  if (c.cls === 'warlock') c.slots = slotsAt(c.cls, c.level);
  // Recuperación arcana del mago: una vez por descanso largo, espacios gastados que sumen la mitad de su nivel (redondeando arriba).
  if (c.cls === 'wizard' && !c.arcaneRec) {
    const max = slotsAt(c.cls, c.level);
    let budget = Math.ceil(c.level / 2);
    const s: Slots = [c.slots[0], c.slots[1], c.slots[2] ?? 0];
    for (let lv = 3; lv >= 1; lv--) while (budget >= lv && s[lv - 1] < max[lv - 1]) { s[lv - 1]++; budget -= lv; }
    if (budget < Math.ceil(c.level / 2)) { c.slots = s; c.arcaneRec = true; }
  }
  // Perla de poder: un espacio gastado (el de mayor nivel), una vez entre descansos largos.
  const lv = pearlSlot(c);
  if (lv >= 0) { const s: Slots = [c.slots[0], c.slots[1], c.slots[2] ?? 0]; s[lv]++; c.slots = s; c.pearl = true; }
  // Descarga de adrenalina del orco: vuelve con el descanso corto.
  if (c.species === 'orc') c.racial = maxRacial(c);
  return healed;
}

/** Espacio (0-2) que recuperaría la Perla de poder: el gastado de mayor nivel; -1 si no hay o ya se usó. */
function pearlSlot(c: Char): number {
  if (c.pearl || !c.items.some(i => i.id === 'pearl_power')) return -1;
  const max = slotsAt(c.cls, c.level);
  for (let lv = 2; lv >= 0; lv--) if ((c.slots[lv] ?? 0) < max[lv]) return lv;
  return -1;
}

export function longRest(c: Char) {
  if (c.dead) return;
  Object.assign(c, {
    hp: c.cursed ? Math.max(c.hp, c.hp + Math.floor((c.maxHp - c.hp) / 2)) : c.maxHp, hitDice: c.level, slots: slotsAt(c.cls, c.level), secondWind: 2, actionSurge: 1, channel: maxChannel(c),
    racial: maxRacial(c), cunning: false, arcaneRec: false, pearl: false, relentless: false, stable: false, deathS: 0, deathF: 0, divinity: undefined, luck: undefined,
    restInsp: c.species === 'human' || undefined,
  });
}

export const speciesName = (s: SpeciesId) => SPECIES[s].name;

/** 4d6 quitando el menor, seis veces. Devuelve los dados de cada tirada (el menor, el último). */
export function rollAbilities(rand = Math.random): number[][] {
  return Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => 1 + Math.floor(rand() * 6)).sort((a, b) => b - a));
}

/** Reparte las tiradas (de mayor a menor) en el orden de prioridad del reparto recomendado de la clase. */
export function assignRolls(cls: ClassId, rolls: number[][]) {
  const rec = CLASSES[cls].abil;
  const order = (Object.keys(rec) as Ability[]).sort((x, y) => rec[y] - rec[x]);
  const sorted = [...rolls].sort((x, y) => sum3(y) - sum3(x));
  const abil = {} as Record<Ability, number>, dice = {} as Record<Ability, number[]>;
  order.forEach((k, i) => { dice[k] = sorted[i]; abil[k] = sum3(sorted[i]); });
  return { abil, dice };
}
const sum3 = (d: number[]) => d[0] + d[1] + d[2]; // los dados vienen ordenados: el último es el que se quita
