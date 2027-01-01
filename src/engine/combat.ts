// Combate por turnos al estilo D&D 5e 2024, con dos filas por bando.
// Todo son funciones puras sobre el estado de la partida (se muta una copia).
import { applyEffect, canInspire, enemiesOf, inspire, maxFoesFor, sizeEncounter } from './escenas';
import type { ImgKey } from '../assets';
import { ABIL_NAME, Ability, CLASSES, DmgType, draconic, ITEMS, MONSTERS, MonsterAttack } from '../data/srd';
import B from '../data/corazon.json';
import { die, pick, rand, roll, tray } from './rng';
import {
  Char, abilMod, armorClass, d20Test, elvenBoots, elvenName, fortunaTxt, saveBonus, spellAttack, spellDc, weaponStat, weapons, newItem, MAX_ITEMS, gainXp, slotsLeft, slotsAt, score, skillBonus,
  divinityLeft, lifeBonus, luckLeft,
} from './rules';
import { prof } from '../data/srd';
import type { Game, Hechos } from './game';
import { rewardChoices, zoneGuardian } from './botin';
import { ADVS, advOf, levelWait, xpRatio, type AdvId } from './aventuras';
import { bossEncounter, dropKey, encounterById, encounterGroup, tally } from './dungeon';
import { GOALS, Goal, Piece } from '../data/objetivos';

export type Row = 'front' | 'back';
export type Side = 'party' | 'enemy';

export interface Unit {
  key: string;
  side: Side;
  charId?: string;
  mon?: string;
  name: string;
  img: ImgKey;
  hp: number;
  maxHp: number;
  ac: number;
  row: Row;
  init: number;
  initD20?: number;
  /** Sorprendido (SRD 5.2.1): el d20 de iniciativa que descartó por la desventaja, para enseñarlo apagado. */
  initLost?: number;
  encounter?: string;
  enemyIdx?: number;
  weapon?: string;
  drop?: string;
  dodge?: boolean;
  asleep?: boolean;
  paralyzed?: boolean;
  shield?: boolean;
  bless?: boolean;
  guided?: boolean;
  /** Dado marcado bajo puesto sobre este enemigo: su próxima tirada de ataque o de salvación saca este número. */
  doomed?: number;
  /** Escondido: el resultado de su Sigilo (lo que tiene que igualar la Percepción de quien le busque). */
  hidden?: number;
  /** Distraído con Ayudar: el próximo ataque de un aliado de quien ayuda contra él tiene ventaja (clave de quien ayuda). */
  helped?: string;
  /** Maestría Debilitar: su próximo ataque tiene desventaja (clave de quien le debilitó). */
  sapped?: string;
  /** Maestría Hostigar: ventaja en su próximo ataque contra esta unidad. */
  vex?: string;
  vexNew?: boolean;
  /** Derribado (maestría Derribar): ataca con desventaja; cuerpo a cuerpo contra él con ventaja, a distancia con desventaja. */
  prone?: boolean;
  spiritual?: boolean;
  lastHitBy?: string;
  fled?: boolean;
  dead?: boolean;
  deathS?: number;
  deathF?: number;
  stable?: boolean;
  recharge?: Record<string, boolean>;
  shieldSlots?: number;
  rays?: number;
  /** Hongo chillón que ya ha chillado, y asalto de su primer grito (su llamada llega al asalto siguiente). */
  shrieked?: boolean;
  shriekAt?: number;
  temp?: number;
  /** Apresado (red o telaraña): CD para soltarse. */
  restrained?: number;
  /** Usos gastados del ataque de área con límite por combate. */
  spent?: number;
  /** Turnos que le quedan ardiendo (fuego de alquimista). */
  burn?: number;
  resPoison?: boolean;
  /** Resistencias de pociones bebidas en este combate (fuego, necrótico, ácido). */
  res?: DmgType[];
  /** Poción de velocidad: +2 CA, ventaja en salvaciones de Destreza y un ataque más por turno. */
  haste?: boolean;
  /** Poción de heroísmo: +1d4 a ataques y salvaciones, como Bendición pero sin concentración. */
  heroism?: boolean;
  /** Poción de crecimiento: +1d4 al daño con armas. */
  grow?: boolean;
  /** Veneno básico untado: el próximo golpe cortante o perforante hace 1d4 de veneno más. */
  poisonBlade?: boolean;
  /** Poción de trepar: ventaja al trepar a la cornisa durante el combate. */
  climb?: boolean;
  /** Empapado de aceite: el próximo daño de fuego hace 5 más. */
  oiled?: boolean;
  /** Polvo de desaparición: invisible hasta que ataque, haga daño o lance un conjuro. */
  invisible?: boolean;
  /** Bebió la poción de resistencia al frío. */
  resCold?: boolean;
  /** Bárbaro en Furia: +2 al daño cuerpo a cuerpo y resiste el daño físico. */
  rage?: boolean;
  poisoned?: boolean;
  /** Quién le envenenó y en qué turno: el estado acaba al final del siguiente turno de esa criatura (Rayo nauseabundo). */
  poisonBy?: string; poisonTurn?: number;
  /** Objetivo de su Marca del cazador. */
  mark?: string;
  /** Objetivo de su Maleficio (brujo). */
  hex?: string;
  /** Asalto en que termina Arma espiritual. */
  spiritualUntil?: number;
  /** Conjuro que mantiene mediante concentración. */
  concentration?: 'mark' | 'bless' | 'spiritual' | 'hex';
  /** Lo que el enemigo ha anunciado que hará en su turno. */
  plan?: Plan;
  /** No muertos: la presa que persiguen hasta que cae. */
  prey?: string;
  /** Jefe: golpe grande anunciado para su próximo turno (nombre del ataque) y fila a la que apunta. */
  warn?: string;
  aim?: Row;
  /** Jefe que ya ha bajado a la mitad de sus PG (cambia de táctica una vez). */
  half?: boolean;
  /** La guardiana (hidra): cabezas despiertas, daño recibido en el turno en curso y cabezas perdidas y fuego desde su último turno. */
  heads?: number;
  headAt?: string;
  headHit?: number;
  headCut?: boolean;
  headsLost?: number;
  burned?: boolean;
  /** Ritual que canaliza (Morvan, la saga): asaltos hechos y necesarios. Se corta como la concentración. */
  ritual?: { n: number; of: number };
  /** Vharzûl en vuelo: cuerpo a cuerpo no le alcanza. `flown`: ya ha volado en este combate. */
  flying?: boolean;
  flown?: boolean;
  /** Vharzûl: el aliento está listo al aterrizar; `weakBreath`: el primero sale a mitad de daño (preparativo). */
  breathNow?: boolean;
  weakBreath?: boolean;
  /** Daño recibido de cada personaje (Xiximanter se centra en quien más le ha herido). */
  dmgBy?: Record<string, number>;
  /** Xiximanter acaba de lanzar su bola de fuego: no anuncia otra este turno. */
  cool?: boolean;
  /** Mirada del basilisco: apresado por la piedra; si falla otra salvación al acabar su turno, queda petrificado. */
  stoning?: boolean;
  petrified?: boolean;
  /** Maldito por la momia: no recupera PG. */
  cursed?: boolean;
  /** Asustado por la mirada espantosa de esa momia: ataca con desventaja y no se le acerca. */
  frightened?: string;
  /** Momias cuya mirada espantosa ya ha resistido: no le vuelve a afectar en este combate. */
  glareSafe?: string[];
  /** Forma corrosiva del pudin negro: penalizador a los ataques con cada arma (por nombre) en este combate. */
  corroded?: Record<string, number>;
  /** Veces que se ha dividido (gelatina ocre y pudin negro: cada mitad es un tamaño menor; las pequeñas ya no se dividen). */
  splits?: number;
  /** Asalto en que ya ha gastado su reacción (ataque de oportunidad o Vigilar). */
  reacted?: number;
  /** Destrabarse: hasta su siguiente turno, salir de la vanguardia no provoca ataques de oportunidad. */
  disengaged?: boolean;
  /** Agarrado por esa unidad: no cambia de fila ni huye hasta que se suelte. */
  grappled?: string;
  /** Vigilar (Preparar del SRD): si un enemigo ataca a ese aliado, le dispara con su reacción. */
  watch?: string;
  /** Proteger (el autor 2026-12-01): aliado de la retaguardia al que cubre desde la vanguardia hasta su próximo turno. */
  protects?: string;
  /** Ralentizar: no cambia de fila en su próximo turno. */
  slowed?: boolean;
  /** Ataque temerario (bárbaro): ventaja en sus golpes este turno; los ataques contra él, con ventaja hasta su siguiente turno. */
  reckless?: boolean;
  /** Arma sagrada (paladín de nivel 3): suma su Carisma a los ataques cuerpo a cuerpo hasta el final del combate. */
  sacred?: boolean;
  /** Puntería firme (pícaro): ventaja en su próximo ataque de este turno. */
  steady?: boolean;
  /** Golpe astuto (pícaro de nivel 5): cambia un d6 del ataque furtivo por derribar. */
  trip?: boolean;
  /** Expulsado por el clérigo: retrocede y pierde su turno hasta que le hagan daño. */
  turned?: boolean;
  /**
   * En el flanco (2026-11-27), junto a la pieza: fuera de las filas. Un personaje en el flanco solo alcanza cuerpo a cuerpo
   * a lo que hay allí (la pieza y el enemigo que corre a usarla), y la vanguardia enemiga le sigue alcanzando.
   * La pieza y el enemigo que corre a ella solo se alcanzan cuerpo a cuerpo desde el flanco; a distancia, siempre.
   */
  flank?: boolean;
  /** Lado del flanco al que ha ido un personaje (2026-11-30); sin él, el lado de la pieza (o el derecho). */
  flankAt?: FlankSide;
  /**
   * En la cornisa (2026-11-28; zona libre del grupo desde 2026-11-30): en alto, fuera de las filas. Los tiradores del sitio
   * especial empiezan allí; cualquier personaje puede trepar (Atletismo CD 12) y los enemigos cuerpo a cuerpo también.
   * Allí arriba solo se lucha cuerpo a cuerpo con quien también está arriba, y contra los de abajo hay media cobertura.
   */
  ledge?: boolean;
  /** En la espalda (2026-11-28): enemigo que ha llegado por detrás del grupo y lucha cuerpo a cuerpo con su retaguardia. */
  rear?: boolean;
}

export type FxKind = 'hit' | 'magic' | 'crit' | 'heal';
export interface Roll { id: number; d20: number; total: number; label: string; ok: boolean; crit?: boolean; enemy?: boolean; dice?: { f: number; v: number }[];
  /** Quién tira cuando no es el grupo (salvaciones y pruebas del enemigo): el resultado dice quién falla o supera. */
  who?: string; save?: boolean;
  /** Ventaja (1) o desventaja (-1): se ven los dos d20 y el descartado sale apagado. */
  adv?: number; other?: number;
  /** El d20 lo pone un dado marcado: se ve fijo, sin girar, para que no parezca otra tirada (el autor 2026-12-21). */
  marked?: boolean }
/** Línea del registro: texto, tono, ronda y quién tenía el turno (para agrupar el registro completo). */
export interface LogLine { t: string; c?: 'dmg' | 'heal' | 'info' | 'big' | 'miss'; r?: number; who?: string }

export interface Combat {
  units: Unit[];
  order: string[];
  turn: number;
  round: number;
  encounters: string[];
  pending: string[];
  /** Ya ha llegado una oleada de refuerzos (solo una por combate). */
  reinforced?: boolean;
  moved: boolean;
  acted: boolean;
  bonus: boolean;
  sneakUsed: boolean;
  /** Hendir y Mella: una vez por turno. */
  cleaveUsed?: boolean;
  nickUsed?: boolean;
  /** Último impacto cuerpo a cuerpo, válido para Castigo divino en este turno. */
  smiteHit?: { attacker: string; target: string; crit: boolean };
  /** Atacante salvaje ya usado en este turno. */
  savageUsed?: boolean;
  /** Azote de colosos (cazador) y Frenesí (berserker) ya usados en este turno. */
  colossusUsed?: boolean;
  frenzyUsed?: boolean;
  /** Ya ha hecho este turno el ataque de más de la poción de velocidad. */
  hasteUsed?: boolean;
  log: LogLine[];
  roll?: Roll;
  /** Último efecto visual por carta (golpe, conjuro, crítico, curación). */
  /** Efecto en cada carta; `type` es el daño mágico (fuego, frío…) para su efecto propio. */
  fx?: Record<string, { id: number; kind: FxKind; type?: DmgType }>;
  fxId?: number;
  /** Cifra de daño (o curación) sobre cada carta; los golpes del mismo paso se suman. */
  pops?: Record<string, { id: number; n: number; kind: 'dmg' | 'heal' | 'crit'; step: number }>;
  popStep?: number;
  /** Rótulo de la maestría que acaba de aplicarse sobre cada carta («Derribado», «Empujado»…). */
  notes?: Record<string, { id: number; t: string }>;
  /** Último ataque, para animarlo: embestida cuerpo a cuerpo o proyectil a distancia. */
  swing?: { id: number; from: string; to: string; kind: 'melee' | 'arrow' | 'magic'; type: DmgType };
  result?: 'win' | 'lose' | 'fled';
  bg: ImgKey;
  summary?: string[];
  /** Objetos ganados en la victoria, para enseñarlos con su dibujo. */
  loot?: string[];
  /** Al vencer al guardián de una zona: tres objetos para elegir uno (el autor 2026-12-22). */
  choice?: string[];
  /** Objetivo opcional de este combate. */
  goal?: { g: Goal; status: 'open' | 'ok' | 'fail' };
  /** Lo último que pasó antes de acabar (sale en un cartel grande). */
  endLine?: string;
  /** PX extra (arbustos que aparecen en el combate del Corazón Hueco). */
  bonusXp?: number;
  /** Lo que ha hecho cada personaje (por id): acción 1, acción adicional 0,5. Reparte parte de los PX. */
  deeds?: Record<string, number>;
  /** Hazañas de cada personaje en este combate (se suman a las de la aventura al acabar). */
  hechos?: Record<string, Hechos>;
  /**
   * Moral del grupo enemigo (0 a 3), solo en grupos con un líder que no sean no muertos, cienos, construcciones ni jefes.
   * Sube cuando cae el líder, cuando uno huye o con un crítico del grupo. A la tercera, los malheridos huyen.
   */
  morale?: number;
  /** Proteged a: PG que le quedan a la persona que hay que proteger. */
  ward?: number;
  /** La ola anunciada (quinta aventura): cada cuántos asaltos rompe, en qué asalto lo hará y contra qué fila. */
  waves?: { every: number; at: number; row: Row };
  /** Rasgo de la sala (afecta a los dos bandos): angosta (dos por fila), resbaladiza (cambiar de fila pide salvación de
   * Destreza) o con humo (desventaja al disparar a la otra fila; el fuego lo disipa). */
  terrain?: Terrain;
  /** Clima de las zonas exteriores (efectos ambientales del SRD 5.2.1), para los dos bandos. */
  weather?: Weather;
  /** El ruido: el grupo vecino que puede acudir si el combate se alarga o hace mucho ruido, y si ya hubo ruido o aviso. */
  neighbor?: string;
  noise?: boolean;
  noiseWarned?: boolean;
  /** Ataque fallado que se puede repetir con Inspiración heroica (decide el jugador). */
  reroll?: { a: string; t: string; o: AtkOpts; adv: number; total: number; d20: number; insp?: boolean; mark?: number };
  /** La pieza del flanco: el enemigo que corre a usarla, si ya se ha activado y los enemigos encerrados (la jaula). */
  runner?: string;
  fired?: boolean;
  caged?: Unit[];
  /**
   * Sitio especial del campo (2026-11-28), al azar en 1 de cada 3 combates normales con 3 personajes o más:
   * la cornisa (tiradores en alto, en la columna del lateral) o la espalda (enemigos que llegan por detrás en el asalto 2).
   */
  site?: Site;
  /** Los que llegarán por la espalda en el asalto 2. */
  behind?: Unit[];
}

const MAX_ROW = 3;
export type Site = 'ledge' | 'rear';
/** Frases de cada aventura para avisar del sitio especial al empezar el combate. */
const SITE_LINE: Record<AdvId, Record<Site, string>> = {
  hondaroca: { ledge: 'Hay tiradores en lo alto de la galería.', rear: 'Oís pasos en un túnel a vuestra espalda.' },
  corazon_hueco: { ledge: 'Hay tiradores en lo alto de un talud.', rear: 'Algo se mueve en la maleza, a vuestra espalda.' },
  montana: { ledge: 'Hay tiradores en un saliente de roca.', rear: 'Oís crujir la nieve a vuestra espalda.' },
  tumba: { ledge: 'Hay tiradores en una galería sobre la sala.', rear: 'Oís pasos en un pasadizo a vuestra espalda.' },
  isla: { ledge: 'Hay tiradores en lo alto de las rocas.', rear: 'Oís chapotear algo a vuestra espalda.' },
};
export const SITE: Record<Site, { name: string; desc: string }> = {
  ledge: { name: 'Cornisa', desc: 'Desde arriba disparan a cualquiera y tienen media cobertura (+2 CA). Cuerpo a cuerpo solo se les alcanza trepando (Atletismo CD 12).' },
  rear: { name: 'Espalda', desc: 'En el próximo asalto llegarán enemigos por detrás y lucharán cuerpo a cuerpo con vuestra retaguardia.' },
};
/** Zona de una unidad en el campo: su fila, la cornisa o la espalda. */
type Zone = Row | 'ledge' | 'rear';
const zoneOf = (cb: Combat, u: Unit): Zone => (u.rear ? 'rear' : u.ledge ? 'ledge' : u.row);
const sameZone = (cb: Combat, a: Unit, b: Unit) => zoneOf(cb, a) === zoneOf(cb, b);
const ZONE_NAME: Record<Zone, string> = { front: 'la fila delantera', back: 'la fila trasera', ledge: 'la cornisa', rear: 'la espalda' };
/** Atletismo para trepar a la cornisa: CD 12, y 15 con el suelo resbaladizo (el autor 2026-12-01). */
const ledgeDc = (cb: Combat) => (cb.terrain === 'slippery' ? 15 : 12);
/** En la cornisa caben como mucho dos personajes del grupo: no es un refugio para todos (el autor 2026-12-01). */
const LEDGE_CAP = 2;
/** Quienes siguen en pie en la cornisa, de un bando. */
const onLedge = (cb: Combat, s: Side) => cb.units.filter(u => u.side === s && u.ledge && conscious(u));
/** La cornisa como zona libre (el autor 2026-11-30): en todos los combates salvo en una sala angosta. */
const ledgeOpen = (cb: Combat) => cb.terrain !== 'narrow' || onLedge(cb, 'enemy').length > 0;
export type FlankSide = 'left' | 'right';
/** Lado del flanco en que está una unidad: el suyo o, para la pieza y el enemigo que corre a ella, el de la pieza. */
export const flankSideOf = (cb: Combat, u: Unit): FlankSide => u.flankAt ?? cb.goal?.g.piece?.side ?? 'right';
/** Personaje solo en su flanco: los enemigos le atacan con ventaja cuerpo a cuerpo (el autor 2026-12-02: el arquero del fondo, no). */
const aloneFlank = (cb: Combat, t: Unit) => t.side === 'party' && !!t.flank && !cb.units.some(x => x !== t && x.side === 'party' && x.flank && conscious(x) && flankSideOf(cb, x) === flankSideOf(cb, t));
/**
 * Línea de visión desde el flanco (el autor 2026-11-30): de cada fila enemiga, solo el del extremo de ese lado ve a quien
 * está en el flanco; los demás tienen a un compañero en medio y no le alcanzan cuerpo a cuerpo (a distancia, sí).
 */
function seesFlank(cb: Combat, e: Unit, t: Unit, row: Row = e.row, n = 1): boolean {
  if (!t.flank) return true;
  if (e.flank) return flankSideOf(cb, e) === flankSideOf(cb, t);
  const line = cb.units.filter(x => x.side === e.side && (x === e || (conscious(x) && x.row === row && !x.flank && !x.ledge && !x.rear)));
  if (flankSideOf(cb, t) === 'right') line.reverse();
  // n = 2 para quien tiene alcance (SRD: 3 m): llega también al segundo desde el extremo.
  return line.indexOf(e) < n;
}
/** En una fila, en tierra: ni en un flanco, ni en la cornisa, ni en la espalda. */
const inRow = (u: Unit) => !u.flank && !u.ledge && !u.rear;
/** Alguien de su bando en la vanguardia le tapa: sin eso no se puede esconder (el autor 2026-12-05). */
const covered = (cb: Combat, u: Unit) => cb.units.some(x => x !== u && x.side === u.side && conscious(x) && inRow(x) && x.row === 'front');
/**
 * ¿Están al lado (los 1,5 m del SRD)? Regla única de proximidad entre los dos bandos (el autor 2026-12-01): de aquí salen
 * los ataques de oportunidad, la desventaja al disparar, el Ataque furtivo, las tácticas de manada y el flanqueo.
 * Vanguardia con vanguardia; retaguardia con la espalda (y la vanguardia, si la retaguardia está vacía); cornisa con cornisa; el flanco, con el del extremo de cada fila
 * enemiga de ese lado (y con quien esté en ese mismo flanco). Quien vuela no está al lado de nadie.
 */
export function adjacent(cb: Combat, a: Unit, b: Unit): boolean {
  if (a.side === b.side || a.flying || b.flying) return false;
  if (a.ledge || b.ledge) return !!a.ledge && !!b.ledge;
  if (a.flank && b.flank) return flankSideOf(cb, a) === flankSideOf(cb, b);
  if (a.flank || b.flank) {
    const [f, o] = a.flank ? [a, b] : [b, a];
    return f.side === 'party' && o.side === 'enemy' && !o.rear && seesFlank(cb, o, f);
  }
  if (a.rear || b.rear) {
    const o = a.rear ? b : a;
    if (o.rear || o.side !== 'party' || !inRow(o)) return false;
    // Con vuestra retaguardia vacía, los de la espalda llegan a la vanguardia y la tienen al lado (el autor 2026-12-07).
    return o.row === 'back' || !cb.units.some(u => u.side === 'party' && conscious(u) && inRow(u) && u.row === 'back');
  }
  return a.row === 'front' && b.row === 'front';
}
/** Tiradores: atacan a distancia, sin conjuros de área ni alcance, y no son jefes ni líderes de su grupo. */
const shooter = (u: Unit) => { const m = MONSTERS[u.mon!]; return !!m && m.ai !== 'caster' && !m.reach && !m.piece && !isBoss(u) && !isLeader(u) && m.attacks.some(a => a.ranged) && !m.attacks.some(a => a.save); };
/** Cuerpo a cuerpo puro (los que llegan por la espalda). */
const brawler = (u: Unit) => { const m = MONSTERS[u.mon!]; return !!m && m.ai !== 'caster' && !m.reach && !m.piece && !m.knot && !isBoss(u) && u.mon !== 'Shrieker' && m.attacks.some(a => !a.ranged && !a.save) && !m.attacks.some(a => a.ranged || a.save); };

/**
 * Sitio especial al azar (el autor 2026-11-28): 1 de cada 3 combates normales, con 3 personajes o más, sin objetivo
 * (ni pieza), sin jefe y sin ser el combate de una escena. Siempre el mismo para ese encuentro en esa partida.
 */
function rollSite(g: Game, cb: Combat, ids: string[]): Site | undefined {
  // Desde 2 personajes (el autor 2026-11-29: que se vean en cuanto llega el primer compañero).
  if (cb.goal || cb.units.filter(u => u.side === 'party').length < 2) return undefined;
  if (ids.includes(bossEncounter(g.zone)) || Object.values(g.scenes ?? {}).some(s => s.fight && ids.includes(s.fight))) return undefined;
  const foes = cb.units.filter(u => u.side === 'enemy');
  if (foes.length < 2 || foes.some(isBoss)) return undefined;
  let h = (g.variant ?? 0) | 0;
  for (const ch of `sitio:${ids[0]}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h >>>= 0;
  if (h % 3) return undefined;
  const can = (['ledge', 'rear'] as Site[]).filter(k => foes.some(k === 'ledge' ? shooter : brawler));
  return can.length ? can[(h >>> 8) % can.length] : undefined;
}

/** Coloca el sitio: los tiradores suben a la cornisa o los que vendrán por la espalda esperan fuera hasta el asalto 2. */
function startSite(g: Game, cb: Combat, site: Site) {
  const foes = cb.units.filter(u => u.side === 'enemy');
  const n = Math.min(foes.length >= 4 ? 2 : 1, foes.length - 1);
  // Los enemigos salen del mismo encuentro (no se añaden): así el escalado no cambia.
  const pick2 = foes.filter(site === 'ledge' ? shooter : brawler).sort((a, b) => (a.row === 'back' ? 0 : 1) - (b.row === 'back' ? 0 : 1)).slice(0, n);
  cb.site = site;
  if (site === 'ledge') for (const u of pick2) { u.ledge = true; u.row = 'back'; }
  else {
    cb.behind = pick2;
    cb.units = cb.units.filter(x => !pick2.includes(x));
    cb.order = cb.order.filter(k => !pick2.some(x => x.key === k));
  }
  say(cb, `${SITE_LINE[advOf(g.zone)][site]} ${SITE[site].desc}`, 'big');
}

/** Llegan los de la espalda: al empezar el asalto 2, o antes si ya no queda nadie más en pie. */
function arriveBehind(g: Game, cb: Combat) {
  const list = cb.behind;
  if (!list?.length) return;
  cb.behind = undefined;
  for (const u of list) { u.rear = true; u.row = 'front'; cb.units.push(u); if (!cb.order.includes(u.key)) cb.order.push(u.key); }
  say(cb, `¡Os atacan por la espalda: ${list.map(u => u.name).join(', ')}!`, 'big');
  planAll(g, cb);
}

/**
 * Ya no queda nadie del grupo en la cornisa: los enemigos que treparon a por él y no tienen con qué disparar
 * bajan a su vanguardia (o a su retaguardia si no caben). Los personajes se quedan arriba hasta que bajen ellos.
 */
function ledgeClear(cb: Combat) {
  if (onLedge(cb, 'party').length) return;
  for (const u of cb.units.filter(x => x.side === 'enemy' && x.ledge && conscious(x) && !MONSTERS[x.mon!].attacks.some(a => a.ranged))) {
    u.ledge = false;
    u.row = rowSpace(cb, 'enemy', 'front') ? 'front' : 'back';
    say(cb, `${u.name} baja de la cornisa.`, 'info');
  }
}
export type Terrain = 'narrow' | 'slippery' | 'smoke';
export const TERRAIN: Record<Terrain, { name: string; desc: string }> = {
  narrow: { name: 'Angosto', desc: 'La sala es estrecha: solo caben dos por fila, en los dos bandos.' },
  slippery: { name: 'Resbaladizo', desc: 'El suelo resbala: para cambiar de fila hay que superar una salvación de Destreza CD 10 o se cae al suelo.' },
  smoke: { name: 'Humo', desc: 'Humo denso: solo veis a quien tenéis al lado. Contra los demás, la ventaja y la desventaja se anulan; cualquiera puede esconderse y no se lanzan conjuros que piden ver al objetivo.' },
};
/** Clima (el autor 2026-12-29): solo en zonas exteriores, según la zona, y despejado la mitad de los combates. */
export type Weather = 'rain' | 'snow' | 'wind' | 'fog';
const PENUMBRA = 'Todo queda en penumbra: la Percepción tiene desventaja, así que cuesta más encontrar a quien se esconde.';
export const WEATHER: Record<Weather, { name: string; short: string; desc: string }> = {
  rain: { name: 'Lluvia intensa', short: 'Lluvia', desc: `${PENUMBRA} La lluvia apaga las llamas: el fuego de alquimista no prende.` },
  snow: { name: 'Nevada intensa', short: 'Nevada', desc: PENUMBRA },
  wind: { name: 'Viento fuerte', short: 'Viento', desc: 'Los ataques a distancia con armas tienen desventaja; los conjuros, no. El viento se lleva el humo y la niebla.' },
  fog: { name: 'Niebla', short: 'Niebla', desc: PENUMBRA },
};
/** Climas posibles de cada zona exterior. Las de interior (minas, criptas, fortalezas, cuevas, tumbas, monasterios) no tienen. */
export const ZONE_WEATHER: Record<string, Weather[]> = {
  b1: ['rain'], b2: ['rain', 'fog'], b3: ['fog', 'rain'], m1: ['snow', 'wind'], m2: ['snow'], c1: ['rain', 'fog'], c2: ['wind', 'rain'], c3: ['rain'],
};
/** Siempre el mismo para ese encuentro en esa partida, como los sitios especiales. */
export function rollWeather(g: Game, ids: string[]): Weather | undefined {
  const can = ZONE_WEATHER[g.zone];
  if (!can || !ids.length) return undefined;
  let h = (g.variant ?? 0) | 0;
  for (const ch of `clima:${ids[0]}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h >>>= 0;
  return h % 2 ? undefined : can[(h >>> 8) % can.length];
}
/** Penumbra (SRD 5.2.1, precipitaciones intensas y niebla: zona ligeramente oscura): desventaja en Percepción. */
const dim = (cb: Combat) => cb.weather === 'rain' || cb.weather === 'snow' || cb.weather === 'fog';

/** Jefe de la montaña: Vharzûl, el dragón blanco joven. */
const DRAGON = 'Young White Dragon';
/** El aliento del dragón sale en los asaltos 2, 5, 8... (diseño de la aventura). */
const breathRound = (cb: Combat) => cb.round >= 2 && (cb.round - 2) % 3 === 0;
/** Los cuatro jefes de las aventuras: anuncian su golpe grande y cambian de táctica a mitad de PG. */
export const BOSS_MONS = ['Orvane', 'Treant', 'Young White Dragon', 'Xiximanter', 'Hydra'];
const isBoss = (u: Unit) => !!u.mon && BOSS_MONS.includes(u.mon);
/** ¿Echa Vharzûl el aliento en este turno? En los asaltos fijos o al aterrizar. */
const breathNow = (cb: Combat, u: Unit) => breathRound(cb) || !!u.breathNow;
/** El Corazón Hueco tensa sus raíces bajo la retaguardia en los asaltos 3, 6, 9... */
const rootRound = (r: number) => r >= 3 && r % 3 === 0;
/** Frase de cada jefe al bajar a la mitad de sus PG. */
const HALF_LINE: Record<string, string> = {
  Orvane: 'Orvane retrocede hasta el cristal: «¡No acabaréis conmigo!». Ahora va a por el más débil.',
  Treant: 'El Corazón Hueco cruje de dolor. Deja de brotar arbustos, pero sus raíces ahora apresan.',
  'Young White Dragon': 'Vharzûl ruge, herido. Va a alzar el vuelo.',
  Xiximanter: 'Xiximanter escupe una maldición: se centra en quien más daño le ha hecho.',
  Hydra: 'La guardiana ruge de dolor y tira de sus cadenas.',
};
/** Clases con Ataque adicional desde el nivel 5. */
const EXTRA_ATTACK = ['fighter', 'ranger', 'paladin', 'barbarian'];
/** ¿Resiste el frío? (poción, anillo de calor o botas de las tierras invernales) */
const coldProof = (g: Game, u: Unit) => !!u.resCold || charOf(g, u).items.some(i => ITEMS[i.id]?.resistCold && ITEMS[i.id].kind !== 'potion');
/** Anillo de resistencia: resiste su tipo de daño mientras lo lleva. */
const wornResist = (g: Game, u: Unit, type: DmgType) => charOf(g, u).items.some(i => ITEMS[i.id]?.kind !== 'potion' && ITEMS[i.id]?.resist === type);
/** Aura de protección: un paladín de nivel 6 en pie suma su Carisma (mínimo +1) a las salvaciones del grupo. */
const aura = (g: Game, cb: Combat) => Math.max(0, ...cb.units.filter(u => u.side === 'party' && conscious(u)).map(u => charOf(g, u))
  .filter(c => c.cls === 'paladin' && c.level >= 6).map(c => Math.max(1, abilMod(c, 'cha'))));
/** Nombre corto en los botones de combate para los objetos de nombre muy largo. */
const SHORT: Record<string, string> = { potion_poison_resistance: 'Poción antiveneno', potion_greater_healing_1: 'Poción mayor' };
/** Maestría de armas (SRD 5.2.1): solo las que tienen efecto con dos filas. */
export type Mastery = 'sap' | 'vex' | 'topple' | 'push' | 'cleave' | 'graze' | 'nick' | 'slow';
export const MASTERY: Record<string, Mastery> = {
  // Las cuatro que faltaban (2026-11-27), adaptadas a las filas: Ralentizar impide cambiar de fila en su turno.
  greataxe: 'cleave', greataxe_plus1: 'cleave', halberd: 'cleave', greatsword: 'graze',
  rapier: 'vex', handaxe: 'vex', morningstar: 'sap', flail: 'sap', flame_tongue: 'sap', heavy_crossbow: 'push',
  dagger: 'nick', silver_dagger: 'nick', dagger_plus1: 'nick', scimitar: 'nick', longbow: 'slow', longbow_plus1: 'slow', light_crossbow: 'slow',
  longsword: 'sap', longsword_plus1: 'sap', longsword_plus2: 'sap', mace: 'sap', mace_plus1: 'sap', spear: 'sap', pick: 'sap',
  shortsword: 'vex', rapier_plus1: 'vex', rapier_plus2: 'vex', shortbow: 'vex',
  quarterstaff: 'topple', battleaxe: 'topple', battleaxe_plus_one: 'topple',
  warhammer: 'push', weapon_plus1_warhammer: 'push', trident: 'topple',
};
export const MASTERY_NAME: Record<Mastery, string> = { sap: 'Debilitar', vex: 'Hostigar', topple: 'Derribar', push: 'Empujar', cleave: 'Hendir', graze: 'Rozar', nick: 'Mella', slow: 'Ralentizar' };
/** Armas ligeras: con Mella, la otra que se lleve golpea también (sin sumar la característica al daño). */
const LIGHT = ['dagger', 'silver_dagger', 'dagger_plus1', 'scimitar', 'shortsword', 'handaxe'];
/** Clases con el rasgo Maestría de armas. */
const MASTERY_CLS = ['fighter', 'rogue', 'paladin', 'barbarian', 'ranger'];
export const masteryOf = (c: Char, weapon: string): Mastery | undefined => (MASTERY_CLS.includes(c.cls) ? MASTERY[weapon] : undefined);
/** Criaturas Enormes: no se las derriba ni se las empuja. */
const HUGE = ['Treant', 'Awakened Tree', 'Walking Tree', 'Hydra'];
const solo = (cb: Combat) => cb.units.filter(u => u.side === 'party').length === 1;

const PHYSICAL: DmgType[] = ['cortante', 'perforante', 'contundente'];
/** Poción de invulnerabilidad: resistencia a todo el daño. */
const ALL_DMG: DmgType[] = ['cortante', 'perforante', 'contundente', 'fuego', 'frío', 'radiante', 'fuerza', 'veneno', 'necrótico', 'trueno', 'ácido', 'relámpago', 'psíquico'];
const fx = (cb: Combat, u: Unit, kind: FxKind, type?: DmgType) => {
  cb.fxId = (cb.fxId ?? 0) + 1;
  cb.fx = { ...cb.fx, [u.key]: { id: cb.fxId, kind, ...(type && !PHYSICAL.includes(type) ? { type } : {}) } };
};
/** Rótulo sobre la carta: así se ve en pantalla qué ha hecho la maestría (el autor 2026-12-07). */
const note = (cb: Combat, u: Unit, t: string) => { cb.fxId = (cb.fxId ?? 0) + 1; cb.notes = { ...cb.notes, [u.key]: { id: cb.fxId, t } }; };
const pop = (cb: Combat, u: Unit, n: number, kind: 'dmg' | 'heal' | 'crit') => {
  if (n <= 0) return;
  const prev = cb.pops?.[u.key];
  const same = prev && prev.step === cb.popStep && (prev.kind === 'heal') === (kind === 'heal');
  cb.fxId = (cb.fxId ?? 0) + 1;
  cb.pops = { ...cb.pops, [u.key]: { id: cb.fxId, n: same ? prev!.n + n : n, kind: same && prev!.kind === 'crit' ? 'crit' : kind, step: cb.popStep ?? 0 } };
};
const swing = (cb: Combat, a: Unit, t: Unit, kind: 'melee' | 'arrow' | 'magic', type: DmgType) => {
  cb.swing = { id: (cb.swing?.id ?? 0) + 1, from: a.key, to: t.key, kind, type };
};
const pairOf = () => (lastPair ? { adv: lastPair.adv, other: lastPair.other } : {});
const setRoll = (cb: Combat, r: Omit<Roll, 'id'>) => { cb.roll = { id: (cb.roll?.id ?? 0) + 1, ...r }; };

const say = (cb: Combat, t: string, c?: LogLine['c']) => {
  cb.log.push({ t, c, r: cb.round, who: cb.units.find(u => u.key === cb.order[cb.turn])?.name });
  if (cb.log.length > 60) cb.log.shift();
};

export const current = (cb: Combat) => cb.units.find(u => u.key === cb.order[cb.turn])!;
export const charOf = (g: Game, u: Unit) => g.party.find(c => c.id === u.charId)!;
export const alive = (u: Unit) => !u.dead && !u.fled;
export const conscious = (u: Unit) => alive(u) && u.hp > 0;
const sideUnits = (cb: Combat, s: Side) => cb.units.filter(u => u.side === s && alive(u));

/** Fila delantera "ocupada": protege a la retaguardia mientras haya alguien en pie. */
const frontHeld = (cb: Combat, s: Side) => cb.units.some(u => u.side === s && u.row === 'front' && !u.flank && !u.ledge && !u.rear && conscious(u));
/** Alguien del grupo en pie en su retaguardia: los de la espalda chocan con él antes de llegar a la vanguardia. */
const backHeld = (cb: Combat) => cb.units.some(u => u.side === 'party' && u.row === 'back' && !u.ledge && conscious(u));

export function validTargets(cb: Combat, attacker: Unit, kind: 'melee' | 'ranged' | 'ally' | 'any'): Unit[] {
  if (kind === 'ally') return cb.units.filter(u => u.side === attacker.side && alive(u));
  const foe: Side = attacker.side === 'party' ? 'enemy' : 'party';
  const foes = sideUnits(cb, foe).filter(u => attacker.side === 'party' ? u.hp > 0 : true);
  if (kind === 'melee') {
    // La cornisa: desde arriba, cuerpo a cuerpo solo se alcanza a quien también está arriba.
    if (attacker.ledge) return foes.filter(u => u.ledge);
    // El flanco: lo que hay en el flanco y, para un personaje que ha rodeado la línea, el enemigo del extremo de cada
    // fila de ese lado, el mismo que le alcanza a él (el autor 2026-12-01: igual en los dos sentidos).
    if (attacker.flank) {
      const here = foes.filter(u => u.flank && flankSideOf(cb, u) === flankSideOf(cb, attacker));
      if (attacker.side !== 'party') return here;
      return [...here, ...foes.filter(u => !u.flank && !u.ledge && !u.rear && !u.flying && seesFlank(cb, u, attacker))];
    }
    // La espalda: desde la retaguardia se alcanza cuerpo a cuerpo a los que han llegado por detrás.
    if (attacker.row !== 'front') return attacker.side === 'party' ? foes.filter(u => u.rear) : [];
    // Vharzûl en vuelo: solo se le alcanza a distancia o con conjuros. A los de la espalda, solo si la retaguardia está vacía.
    const near = foes.filter(u => !u.flying && !u.flank && !u.ledge && (!u.rear || !backHeld(cb)));
    return frontHeld(cb, foe) ? near.filter(u => u.row === 'front') : near;
  }
  return foes;
}

function rollD20(g: Game, adv: number, c: Char | undefined): number {
  const r = d20Test(g.rng, c, adv);
  lastFortune = r.fortuna;
  lastPair = r.other === undefined ? undefined : { adv, other: r.other };
  return r.d20;
}
/** ¿La última tirada de rollD20 repitió un 1 por Fortuna (mediano)? Se anuncia con su nombre del SRD. */
let lastFortune = false;
/** El dado descartado de la última tirada con ventaja o desventaja (para enseñarlo). */
let lastPair: { adv: number; other: number } | undefined;

/** Personaje del grupo detrás de la unidad (para Fortuna del mediano); los enemigos no tienen. */
const partyChar = (g: Game, u: Unit) => (u.side === 'party' ? charOf(g, u) : undefined);

function endConcentration(cb: Combat, caster: Unit) {
  if (!caster.concentration) return;
  const spell = caster.concentration;
  caster.concentration = undefined;
  if (spell === 'mark') caster.mark = undefined;
  if (spell === 'hex') caster.hex = undefined;
  if (spell === 'bless') for (const ally of cb.units.filter(u => u.side === caster.side)) ally.bless = false;
  if (spell === 'spiritual') { caster.spiritual = false; caster.spiritualUntil = undefined; }
  say(cb, `${caster.name} pierde la concentración.`, 'info');
}

export function applyDamage(g: Game, cb: Combat, target: Unit, amount: number, type: DmgType, from: Unit, crit = false) {
  const m = target.mon ? MONSTERS[target.mon] : undefined;
  if (m?.immune?.includes(type)) {
    say(cb, `${target.name} es inmune al daño de ${type}.`, 'info');
    if (m.split && (type === 'cortante' || type === 'relámpago')) split(g, cb, target);
    return;
  }
  if (target.mon === HYDRA && (type === 'fuego' || (from.side === 'party' && g.flags?.includes('c4_llama')))) target.burned = true;
  if (type === 'trueno' && cb.neighbor && !cb.noise) { cb.noise = true; say(cb, 'El estruendo resuena por los pasillos. Alguien lo ha oído.', 'big'); }
  if (type === 'fuego' && target.oiled) { target.oiled = false; amount += 5; say(cb, `El aceite prende: ${target.name} recibe 5 de fuego más.`, 'info'); }
  if (m?.resist?.includes(type)) amount = Math.floor(amount / 2);
  if (target.res?.includes(type) || (target.side === 'party' && wornResist(g, target, type))) amount = Math.floor(amount / 2);
  if (m?.vuln?.includes(type)) amount *= 2;
  if (target.side === 'party' && type === 'veneno' && (charOf(g, target).species === 'dwarf' || target.resPoison)) amount = Math.floor(amount / 2);
  if (target.mon === 'Treant' && type !== 'psíquico' && knotsUp(cb)) amount = Math.floor(amount / 2);
  if (target.side === 'party' && ((target.rage && PHYSICAL.includes(type)) || (type === 'frío' && coldProof(g, target)) || speciesResist(charOf(g, target)) === type)) amount = Math.floor(amount / 2);
  target.lastHitBy = from.key;
  fx(cb, target, crit ? 'crit' : PHYSICAL.includes(type) ? 'hit' : 'magic', type);
  if (target.asleep) { target.asleep = false; say(cb, `${target.name} despierta.`, 'info'); }
  if (target.turned && amount > 0) { target.turned = undefined; say(cb, `${target.name} deja de huir de la luz.`, 'info'); }
  if (target.side === 'party' && target.hp <= 0) {
    target.deathF = (target.deathF ?? 0) + (crit ? 2 : 1);
    say(cb, `${target.name} recibe un golpe estando en el suelo.`, 'dmg');
    if ((target.deathF ?? 0) >= 3) kill(cb, target);
    return;
  }
  pop(cb, target, amount, crit ? 'crit' : 'dmg');
  if (target.temp) {
    const absorbed = Math.min(target.temp, amount);
    target.temp -= absorbed;
    amount -= absorbed;
    if (absorbed) say(cb, `${target.name} aguanta ${absorbed} de daño con sus PG temporales.`, 'info');
    if (!amount) return;
  }
  const before = target.hp;
  if (crit && target.side === 'enemy' && from.side === 'party') moraleHit(cb, 'un golpe crítico');
  target.hp = Math.max(0, target.hp - amount);
  if (target.side === 'enemy') { hecho(cb, from, 'dmg', before - target.hp); if (crit) hecho(cb, from, 'crits'); }
  say(cb, `${target.name} recibe ${amount} de daño (${type}).`, 'dmg');
  if (target.mon === HYDRA && target.hp > 0) hydraCut(cb, target, amount);
  if (isBoss(target) && from.side === 'party') target.dmgBy = { ...target.dmgBy, [from.key]: (target.dmgBy?.[from.key] ?? 0) + amount };
  // Jefe a la mitad de sus PG: una frase y un cambio de táctica (sin curarse ni ganar PG).
  if (isBoss(target) && !target.half && target.hp > 0 && target.hp <= target.maxHp / 2) {
    target.half = true;
    say(cb, HALF_LINE[target.mon!], 'big');
    if (target.mon === HYDRA) ritualStart(g, cb);
    if (target.mon === 'Orvane' && target.row === 'front' && rowSpace(cb, 'enemy', 'back')) target.row = 'back';
  }
  if (target.ritual && amount > 0 && target.hp > 0 && !saveRoll(g, cb, target, 'con', Math.max(10, Math.floor(amount / 2)), 'Constitución')) {
    target.ritual.n = 0;
    say(cb, `${target.name} pierde el hilo del ritual: tiene que empezar de nuevo.`, 'big');
  }
  if (target.concentration && amount > 0) {
    if (target.hp <= 0 || !saveRoll(g, cb, target, 'con', Math.max(10, Math.floor(amount / 2)), 'Concentración')) endConcentration(cb, target);
  }
  if (target.side === 'party' && from.side === 'enemy' && target.hp > 0 && amount > 0) rebuke(g, cb, target, from);
  const spare = goalOpen(cb, 'spare');
  if (spare && target.side === 'enemy' && goalUnits(cb, spare.who!).includes(target)) {
    if (target.hp > 0 && target.hp <= target.maxHp / 2) { target.fled = true; target.plan = undefined; say(cb, `${target.name} se rinde.`, 'big'); goalDone(cb, true); return; }
    if (target.hp <= 0) goalDone(cb, false);
  }
  if (target.hp > 0) return;
  // Morvan no muere en combate: a 0 PG cae rendido (quinta aventura).
  if (target.mon === 'Morvan') { target.fled = true; target.plan = target.ritual = undefined; say(cb, 'Morvan cae de rodillas, sin aliento, y se rinde.', 'big'); return; }
  if (target.side === 'enemy') {
    if (m?.undeadFortitude && type !== 'radiante' && !crit) {
      // Se enseña la tirada para que se entienda por qué no cae (el autor 2026-11-10).
      const d = die(g.rng, 20), s = d + (m.saves.con ?? 0), dc = 5 + amount;
      const tirada = `Fortaleza de muerto viviente: ${target.name} saca ${s} (d20 ${d}) contra CD ${dc}`;
      if (s >= dc) { target.hp = 1; say(cb, `${tirada} y se niega a caer.`, 'info'); return; }
      say(cb, `${tirada} y cae.`, 'info');
    }
    kill(cb, target);
    hecho(cb, from, 'kills');
    darkBlessing(g, cb, target, from);
  } else if (amount - before >= target.maxHp) kill(cb, target);
  else if (charOf(g, target).species === 'orc' && !charOf(g, target).relentless) {
    // Aguante incansable (orco): una vez por descanso largo se queda con 1 PG en vez de caer.
    charOf(g, target).relentless = true;
    target.hp = 1;
    say(cb, `Aguante incansable: ${target.name} se niega a caer y se queda con 1 PG.`, 'big');
  } else {
    Object.assign(target, { deathS: 0, deathF: 0, stable: false });
    say(cb, `${target.name} cae inconsciente.`, 'big');
    if (goalOpen(cb, 'nodown')) goalDone(cb, false);
    if (canHeal(g, target)) say(cb, `¡${target.name} ha caído! Cúralo antes de que falle tres tiradas de salvación.`, 'big');
  }
}

/** Resistencia de especie: el linaje del dracónido o el fuego del tiefling (legado infernal). */
const speciesResist = (c: Char): DmgType | undefined => (c.species === 'dragonborn' ? draconic(c).type : c.species === 'tiefling' ? 'fuego' : undefined);
/** CD de los rasgos de especie: 8 + competencia + Constitución (aliento) o Carisma (legado infernal). */
const speciesDc = (c: Char) => 8 + prof(c.level) + abilMod(c, c.species === 'dragonborn' ? 'con' : 'cha');
/** Ataque de conjuro del legado infernal (Carisma) o el del propio lanzador si es mejor. */
const infernalAttack = (c: Char) => Math.max(prof(c.level) + abilMod(c, 'cha'), CLASSES[c.cls].spell ? spellAttack(c) : -99);

/** Reprensión infernal (tiefling de nivel 3): una vez por descanso largo, quien le daña arde (2d10 de fuego, salvación de Destreza). */
function rebuke(g: Game, cb: Combat, t: Unit, from: Unit) {
  const c = charOf(g, t);
  if (c.species !== 'tiefling' || (c.racial ?? 0) <= 0 || !conscious(from)) return;
  c.racial!--;
  say(cb, `${t.name} responde con Reprensión infernal: llamas verdes envuelven a ${from.name}.`, 'big');
  const dmg = roll(g.rng, '2d10');
  applyDamage(g, cb, from, saveRoll(g, cb, from, 'dex', speciesDc(c), 'Destreza') ? Math.floor(dmg / 2) : dmg, 'fuego', t);
}

/** Bendición del oscuro (brujo infernal de nivel 3): PG temporales al caer un enemigo por su mano o delante de él. */
function darkBlessing(g: Game, cb: Combat, foe: Unit, from: Unit) {
  for (const u of cb.units.filter(x => x.side === 'party' && conscious(x))) {
    const c = charOf(g, u);
    if (c.cls !== 'warlock' || c.level < 3 || (u !== from && !(u.row === 'front' && foe.row === 'front'))) continue;
    const temp = Math.max(1, abilMod(c, 'cha') + c.level);
    if ((u.temp ?? 0) >= temp) continue;
    u.temp = temp;
    say(cb, `Bendición del oscuro: ${u.name} gana ${temp} PG temporales.`, 'info');
  }
}

/** ¿Hay alguien del grupo que pueda curar a este caído? (clérigo con espacio o poción de curación) */
function canHeal(g: Game, who: Unit): boolean {
  return g.party.some(c => c.id !== who.charId && !c.dead && c.hp > 0 && (
    (['cleric', 'ranger', 'paladin'].includes(c.cls) && slotsLeft(c) > 0) || (c.cls === 'paladin' && c.channel > 0) ||
    c.items.some(it => ITEMS[it.id]?.kind === 'potion' && ITEMS[it.id]?.heal)));
}

function kill(cb: Combat, u: Unit) {
  endConcentration(cb, u);
  u.dead = true;
  u.hp = 0;
  if (isPiece(u)) {
    say(cb, `${u.name} queda destrozado.`, 'big');
    if (goalOpen(cb, 'piece')) goalDone(cb, true);
    pieceGone(cb);
    return;
  }
  if (u.key === cb.runner) runnerDown(cb);
  if (u.side === 'enemy' && isLeader(u)) moraleHit(cb, `ha caído ${u.name}`);
  say(cb, u.side === 'enemy' ? `${u.name} cae derrotado.` : `${u.name} ha muerto.`, 'big');
  // Objetivo «primero»: se decide con el primer enemigo que cae.
  const first = goalOpen(cb, 'first');
  if (first && u.side === 'enemy') goalDone(cb, goalUnits(cb, first.who!).includes(u));
  if (u.side === 'party' && goalOpen(cb, 'nodown')) goalDone(cb, false);
  // Al caer el Corazón Hueco se secan sus raíces: nudos y arbustos caen con él.
  if (u.mon === 'Treant') for (const e of cb.units) if (e.side === 'enemy' && alive(e) && e !== u) { e.dead = true; e.hp = 0; }
  // Al caer Vharzûl, los kobolds que quedan huyen.
  if (u.mon === DRAGON) for (const e of cb.units) if (e.side === 'enemy' && alive(e) && e.mon === 'Kobold') { e.fled = true; e.plan = undefined; say(cb, `${e.name} huye despavorido.`, 'info'); }
}

const goalOpen = (cb: Combat, kind: Goal['kind']) => cb.goal?.status === 'open' && cb.goal.g.kind === kind ? cb.goal.g : undefined;
function goalDone(cb: Combat, ok: boolean) {
  if (!cb.goal || cb.goal.status !== 'open') return;
  cb.goal.status = ok ? 'ok' : 'fail';
  say(cb, ok ? '¡Objetivo cumplido!' : 'Objetivo fallado.', ok ? 'big' : 'info');
}
export const isPiece = (u: Unit) => !!u.mon && !!MONSTERS[u.mon].piece;
const goalUnits = (cb: Combat, who: string) => cb.units.filter(u => u.side === 'enemy' && (u.name === who || u.name.startsWith(`${who} `)));
/** Revisa el objetivo tras cada golpe y al empezar cada asalto. */
function goalCheck(cb: Combat, newRound = false, g?: Game) {
  const k = goalOpen(cb, 'kill');
  if (k && goalUnits(cb, k.who!).every(u => u.dead)) goalDone(cb, true);
  const open = cb.goal?.status === 'open' ? cb.goal.g : undefined;
  // «Antes del asalto N»: al empezar ese asalto ya no se puede cumplir (también «venced antes de…», para que se vea tachado ya).
  if (newRound && open?.by && cb.round >= open.by && open.kind !== 'piece') {
    if (open.leave) for (const u of goalUnits(cb, open.who!).filter(conscious)) { u.fled = true; u.plan = undefined; say(cb, `${u.name} ${open.leave}.`, 'big'); }
    goalDone(cb, false);
  }
  // Proteged a (2026-11-27): al empezar cada asalto, quien amenaza a la persona indefensa le hace daño si nadie le retiene.
  const w = goalOpen(cb, 'guard');
  if (w && newRound && g && cb.ward !== undefined) {
    const foe = goalUnits(cb, w.who!).find(u => conscious(u) && !u.grappled && !u.prone && !u.asleep && !u.restrained);
    if (foe) {
      cb.ward = Math.max(0, cb.ward - roll(g.rng, '1d4'));
      say(cb, cb.ward ? `${foe.name} ${w.ward!.hurt}: a ${w.ward!.name} le quedan ${cb.ward} PG.` : `${foe.name} ${w.ward!.hurt}. ${w.ward!.name} no aguanta más.`, cb.ward ? 'info' : 'big');
      if (!cb.ward) goalDone(cb, false);
    }
  }
}

// ---------- La pieza del flanco (2026-11-27) ----------

/** La pieza entera (sin romper ni gastada). */
const livePiece = (cb: Combat) => cb.units.find(u => isPiece(u) && conscious(u));

/** Coloca la pieza en el flanco, elige al enemigo que correrá a usarla y encierra a los de la jaula. */
function startPiece(cb: Combat, pc: Piece) {
  cb.units.push({ key: 'piece', side: 'enemy', mon: 'Object', name: pc.name, img: pc.img, hp: pc.hp, maxHp: pc.hp, ac: pc.ac, row: 'back', flank: true, init: 0, encounter: cb.goal!.g.enc, recharge: {} });
  if (pc.runner) {
    const can = goalUnits(cb, pc.runner).filter(conscious);
    cb.runner = (can.find(x => x.row === 'back') ?? can[can.length - 1])?.key;
  }
  if (pc.fx.cage) {
    const inside = goalUnits(cb, pc.fx.cage);
    if (inside.length) {
      cb.caged = inside;
      cb.units = cb.units.filter(x => !inside.includes(x));
      cb.order = cb.order.filter(k => !inside.some(x => x.key === k));
      say(cb, `${inside.map(x => x.name).join(', ')} espera encerrado en su jaula.`, 'info');
    }
  }
}

/**
 * Ya no hay pieza (rota, gastada o sin nadie que la use): el enemigo que corría a ella vuelve a su fila. Los personajes
 * siguen en el flanco, que ya es una zona libre (2026-11-30), desde donde alcanzan a la retaguardia enemiga.
 */
function pieceGone(cb: Combat) {
  for (const u of cb.units.filter(x => x.flank && x.side === 'enemy' && !isPiece(x))) u.flank = false;
}

/** Quita la pieza del campo sin romperla (ya se ha activado o ya nadie puede usarla). */
function dropPiece(cb: Combat) {
  cb.units = cb.units.filter(x => !isPiece(x));
  pieceGone(cb);
}

/** El enemigo que corría a la pieza ha caído o ha huido: ya nadie la usará. */
function runnerDown(cb: Combat) {
  const pc = cb.goal?.g.piece;
  if (!pc || !cb.runner || cb.fired || !livePiece(cb)) return;
  const r = cb.units.find(x => x.key === cb.runner);
  if (r && conscious(r)) return;
  say(cb, `Ya nadie ${pc.use ?? 'usará la pieza'}.`, 'big');
  if (goalOpen(cb, 'piece')) goalDone(cb, true);
  dropPiece(cb);
}

/** ¿Está el enemigo corriendo a la pieza en este asalto? (no planea otra cosa) */
const runsNow = (cb: Combat, u: Unit) => u.key === cb.runner && !cb.fired && !!livePiece(cb) && cb.round >= (cb.goal?.g.by ?? 3) - 1;

/** Al empezar cada asalto: la pieza sin enemigo que la use se activa en su asalto (la catapulta, en todos desde ahí). */
function pieceRound(g: Game, cb: Combat) {
  const pc = cb.goal?.g.piece;
  if (!pc || !livePiece(cb)) return;
  if (cb.runner) { runnerDown(cb); return; }
  const by = cb.goal!.g.by ?? 3;
  if (cb.round === by - 1) say(cb, `${pc.name} se activará al empezar el próximo asalto.`, 'big');
  if (cb.round >= by && (!cb.fired || pc.fx.repeat)) firePiece(g, cb);
}

/** Turno del enemigo que corre a la pieza: va al flanco el asalto anterior y la usa en su turno del asalto «by». */
function runnerTurn(g: Game, cb: Combat, u: Unit): boolean {
  const pc = cb.goal?.g.piece;
  const p = livePiece(cb);
  if (!pc || !p || cb.fired || u.key !== cb.runner) return false;
  const by = cb.goal!.g.by ?? 3;
  if (cb.round < by - 1) return false;
  const what = p.name.toLowerCase();
  if (!u.flank) {
    if (u.grappled) {
      const by2 = cb.units.find(x => x.key === u.grappled);
      const dc = by2?.side === 'party' ? grappleDc(charOf(g, by2)) : 10;
      const m = MONSTERS[u.mon!];
      const abil: Ability = (m.saves.str ?? 0) >= (m.saves.dex ?? 0) ? 'str' : 'dex';
      say(cb, `${u.name} intenta llegar a ${what}, pero está agarrado.`, 'info');
      if (saveRoll(g, cb, u, abil, dc, ABIL_NAME[abil])) { u.grappled = undefined; say(cb, `${u.name} se suelta.`, 'info'); }
      return true;
    }
    if (u.slowed) { say(cb, `${u.name} quiere correr hacia ${what}, pero va ralentizado.`, 'info'); return true; }
    if (u.row === 'front') {
      const opp = oppFoe(cb, u);
      if (opp) { opportunity(g, cb, opp, u); if (!conscious(u)) { runnerDown(cb); return true; } }
    }
    if (slip(g, cb, u)) return true;
    u.flank = true;
    u.plan = undefined;
    say(cb, `${u.name} corre hacia ${what}: lo usará en su próximo turno si nadie lo impide.`, 'big');
    return true;
  }
  if (cb.round < by) { say(cb, `${u.name} espera junto a ${what}.`, 'info'); return true; }
  say(cb, `${u.name} ${pc.use ?? 'usa la pieza'}.`, 'big');
  firePiece(g, cb);
  return true;
}

/** La pieza se activa: salvación contra la trampa, refuerzos o la jaula que se abre. */
function firePiece(g: Game, cb: Combat) {
  const pc = cb.goal!.g.piece!;
  const p = livePiece(cb)!;
  const eff = pc.fx;
  // La catapulta (repeat) pide cortar su cuerda, no impedir el primer disparo: se cumple si se corta, aunque sea tarde.
  if (goalOpen(cb, 'piece') && !eff.repeat) goalDone(cb, false);
  if (eff.spawn) {
    // Lo que anuncia la pieza se cumple siempre (el autor 2026-11-27: «suena el cuerno y no acude nadie»):
    // los refuerzos llegan aunque se pase el tope de enemigos del grupo; con las dos filas llenas, van atrás.
    const m = MONSTERS[eff.spawn.mon];
    for (let i = 0; i < eff.spawn.count; i++) {
      const row: Row = rowSpace(cb, 'enemy', 'front') ? 'front' : 'back';
      const u: Unit = {
        key: `e_pieza_${cb.round}_${i}`, side: 'enemy', mon: eff.spawn.mon, name: eff.spawn.count > 1 ? `${eff.spawn.name} ${i + 1}` : eff.spawn.name,
        img: m.img, hp: m.hp, maxHp: m.hp, ac: m.ac, row, init: die(g.rng, 20) + m.dexMod, recharge: {},
      };
      cb.units.push(u);
      cb.order.push(u.key);
      cb.bonusXp = (cb.bonusXp ?? 0) + m.xp;
    }
    say(cb, eff.text, 'big');
  } else if (eff.cage) {
    const out = cb.caged ?? [];
    cb.caged = undefined;
    for (const u of out) {
      u.init = die(g.rng, 20) + MONSTERS[u.mon!].dexMod;
      cb.units.push(u);
      cb.order.push(u.key);
    }
    if (out.length) say(cb, eff.text, 'big');
  } else say(cb, eff.text, 'big');
  if (eff.save) {
    const sv = eff.save;
    const up = cb.units.filter(x => x.side === 'party' && conscious(x));
    const targets = sv.one ? (up.length ? [pick(g.rng, up)] : []) : up.filter(x => x.row === 'front');
    for (const t of targets) {
      const dmg = roll(g.rng, sv.dice);
      const ok = saveRoll(g, cb, t, sv.abil, sv.dc, ABIL_NAME[sv.abil]);
      const n = ok ? (sv.half ? Math.floor(dmg / 2) : 0) : dmg;
      if (n > 0) applyDamage(g, cb, t, n, sv.type, p);
      else say(cb, `${t.name} se libra.`, 'miss');
    }
  }
  cb.fired = true;
  if (!eff.repeat) dropPiece(cb);
}

/** Lo que se ve al mantener pulsada la carta de la pieza. */
function pieceBehavior(cb: Combat): string[] {
  const pc = cb.goal?.g.piece;
  if (!pc) return ['Un objeto: no ataca ni tiene turno.'];
  const by = cb.goal!.g.by ?? 3;
  const eff = pc.fx;
  const what = eff.save
    ? `salvación de ${ABIL_NAME[eff.save.abil]} CD ${eff.save.dc} o ${eff.save.dice} de daño de ${eff.save.type} ${eff.save.one ? 'a un personaje al azar' : 'a toda la vanguardia'}${eff.save.half ? ' (la mitad si se supera)' : ''}`
    : eff.spawn ? 'llegan refuerzos' : eff.cage ? `sale ${eff.cage.toLowerCase()}` : 'algo pasa';
  const runner = cb.units.find(x => x.key === cb.runner && conscious(x));
  const when = cb.fired && eff.repeat ? `Ya ha empezado: cada asalto, ${what}.`
    : runner ? `Si ${runner.name} llega y ${pc.use} en el asalto ${by}: ${what}.`
      : `Se activa al empezar el asalto ${by}${eff.repeat ? ' y en cada asalto siguiente' : ''}: ${what}.`;
  return [when, 'Cuerpo a cuerpo solo desde el flanco (Ir al flanco); a distancia y con conjuros, desde cualquier fila.', 'No ataca ni tiene turno, y no hace falta romperlo para ganar.'];
}

// ---------- La quinta aventura: la guardiana, el ritual y la ola anunciada ----------
const HYDRA = 'Hydra';
/** Tope de cabezas de la guardiana: el SRD no pone ninguno; el juego, sí, para que el combate se pueda acabar. */
const HEAD_CAP = 8;
/** Combates con la ola anunciada desde el principio: cada cuántos asaltos rompe (la zona 3, la isla agitada, cada 3). */
const waveEvery = (id: string) => (id === 'c2_e03' ? 2 : id === 'c2_e07' || id.startsWith('c3_') ? 3 : 0);
const ROW_NAME: Record<Row, string> = { front: 'la vanguardia', back: 'la retaguardia' };

/** Al empezar el combate: cabezas despiertas, ventajas ganadas en la aventura, olas y rituales. */
function islaPrep(g: Game, cb: Combat) {
  const has = (f: string) => !!g.flags?.includes(f);
  const n = cb.units.filter(x => x.side === 'party').length;
  const hydra = cb.units.find(x => x.mon === HYDRA);
  if (hydra) {
    // Adaptación del juego: Morvan tiene encadenadas las cabezas que sobran (3 con uno o dos personajes, 4 con tres, 5 con cuatro).
    hydra.heads = Math.max(3, (n <= 2 ? 3 : n === 3 ? 4 : 5) - (has('c4_ancla') ? 1 : 0));
    say(cb, `La guardiana alza ${hydra.heads} cabezas despiertas; las demás siguen encadenadas al altar.`, 'big');
    if (has('c4_ancla')) say(cb, 'El ancla que liberasteis ya no la sujeta: una cadena menos tira de ella.', 'info');
    if (has('c2_capitana')) say(cb, 'Rasca os lo contó: el fuego impide que a la hidra le crezcan cabezas.', 'info');
    if (has('c4_llama')) say(cb, 'La Llama de los monjes arde en vuestras armas: cada golpe quema los muñones.', 'info');
    if (has('c3_pteranodon')) say(cb, 'El pteranodon que liberasteis baja en picado y distrae a una cabeza el primer asalto.', 'info');
  }
  const morvan = cb.units.find(x => x.mon === 'Morvan');
  if (morvan && has('c3_fingir') && rowSpace(cb, 'enemy', 'front')) { morvan.row = 'front'; say(cb, 'Os habéis acercado sin levantar sospechas: Morvan está a vuestro alcance.', 'info'); }
  const hag = cb.units.find(x => x.mon === 'Sea Hag');
  if (hag && cb.encounters.includes('c4_e04')) { hag.ritual = { n: 0, of: 3 }; say(cb, `${hag.name} empieza un ritual: si llega a 3/3, un espectro se alzará del agua.`, 'big'); }
  const every = Math.max(0, ...cb.encounters.map(waveEvery));
  if (every) nextWave(g, cb, every, 2);
}

/** Anuncia la próxima ola: en qué asalto y contra qué fila. */
function nextWave(g: Game, cb: Combat, every: number, at: number) {
  const row: Row = die(g.rng, 2) === 1 ? 'front' : 'back';
  cb.waves = { every, at, row };
  say(cb, `La próxima ola romperá contra ${ROW_NAME[row]} al empezar el asalto ${at}. Apartaos a la otra fila o al flanco.`, 'big');
}

/** Al empezar el asalto anunciado, la ola rompe contra su fila: salvación de Fuerza CD 13 o derribado y 2d6 contundente. */
function waveRound(g: Game, cb: Combat) {
  const w = cb.waves;
  if (!w || cb.round !== w.at) return;
  say(cb, `¡La ola rompe contra ${ROW_NAME[w.row]}!`, 'big');
  const sea: Unit = { key: 'ola', side: 'enemy', name: 'La ola', img: 'combate_costa', hp: 0, maxHp: 1, ac: 10, row: w.row, init: 0 };
  for (const u of cb.units.filter(x => conscious(x) && x.row === w.row && !x.flank && !x.ledge && !x.rear && !isPiece(x) && x.mon !== HYDRA)) {
    if (saveRoll(g, cb, u, 'str', 13, 'Fuerza')) continue;
    u.prone = true;
    applyDamage(g, cb, u, roll(g.rng, '2d6'), 'contundente', sea);
  }
  if (!checkEnd(g, cb)) nextWave(g, cb, w.every, cb.round + w.every);
}

/** 25 o más de daño en un mismo turno le cuestan una cabeza; sin cabezas, muere (SRD 5.2.1). */
function hydraCut(cb: Combat, u: Unit, amount: number) {
  const at = `${cb.round}:${cb.turn}`;
  if (u.headAt !== at) Object.assign(u, { headAt: at, headHit: 0, headCut: false });
  u.headHit = (u.headHit ?? 0) + amount;
  if (u.headCut || u.headHit < 25) return;
  u.headCut = true;
  u.heads = (u.heads ?? 1) - 1;
  u.headsLost = (u.headsLost ?? 0) + 1;
  if (u.heads <= 0) { u.hp = 0; say(cb, `¡Cae la última cabeza de ${u.name}!`, 'big'); return; }
  say(cb, `¡Cae una cabeza de ${u.name}! Le quedan ${u.heads}.`, 'big');
}

/** Al acabar su turno le crecen dos cabezas por cada una perdida (y recupera 20 PG), salvo que haya recibido fuego. */
function hydraGrow(cb: Combat, u: Unit) {
  const lost = u.headsLost ?? 0;
  if (lost && u.burned) say(cb, `El fuego cauteriza los muñones: a ${u.name} no le crecen cabezas.`, 'big');
  else if (lost) {
    const n = Math.min(2 * lost, HEAD_CAP - u.heads!);
    if (n > 0) { u.heads! += n; u.hp = Math.min(u.maxHp, u.hp + 20); say(cb, `A ${u.name} le crecen ${n} cabezas y recupera 20 PG. Ahora tiene ${u.heads}.`, 'big'); }
  }
  u.headsLost = 0;
  u.burned = false;
}

/** La guardiana baja de la mitad: Morvan empieza el ritual de las anclas (4 asaltos si leísteis las inscripciones). */
function ritualStart(g: Game, cb: Combat) {
  const mv = cb.units.find(x => x.mon === 'Morvan' && conscious(x));
  if (!mv || mv.ritual) return;
  // Sin sus notas (sótano de la isla), el ritual le cuesta dos asaltos más.
  mv.ritual = { n: 0, of: (g.flags?.includes('c3_inscripciones') ? 4 : 3) + (g.flags?.includes('cx_notas') ? 2 : 0) };
  mv.plan = undefined;
  say(cb, `Morvan alza las cuatro anclas y empieza el ritual: si llega a ${mv.ritual.of}/${mv.ritual.of}, la guardiana romperá otra cadena.`, 'big');
}

/** El turno de quien canaliza: avanza el contador y, si llega al final, pasa lo anunciado. */
function ritualTurn(g: Game, cb: Combat, u: Unit) {
  const r = u.ritual!;
  r.n++;
  say(cb, `${u.name} canaliza el ritual: ${r.n}/${r.of}.`, 'big');
  if (r.n < r.of) return;
  u.ritual = undefined;
  if (u.mon === 'Morvan') {
    const hy = cb.units.find(x => x.mon === HYDRA && conscious(x));
    if (hy) { hy.heads = Math.min(HEAD_CAP, (hy.heads ?? 1) + 1); say(cb, `¡Las anclas brillan y la guardiana rompe otra cadena! Ahora tiene ${hy.heads} cabezas.`, 'big'); }
    say(cb, 'El agua empieza a entrar en la cámara.', 'big');
    nextWave(g, cb, 2, cb.round + 2);
    return;
  }
  // La saga: se alza un espectro si hay sitio.
  const foes = cb.units.filter(x => x.side === 'enemy' && alive(x));
  const row: Row | undefined = rowSpace(cb, 'enemy', 'front') ? 'front' : rowSpace(cb, 'enemy', 'back') ? 'back' : undefined;
  if (!row || foes.length >= maxFoesFor(g.party.filter(c => !c.dead).length)) { say(cb, 'El ritual se completa, pero no hay sitio para nada más en la sala.', 'info'); return; }
  const m = MONSTERS.Specter;
  const s: Unit = { key: `e_ritual_${cb.round}`, side: 'enemy', mon: 'Specter', name: 'Espectro del ritual', img: m.img, hp: m.hp, maxHp: m.hp, ac: m.ac, row, init: die(g.rng, 20) + m.dexMod, recharge: {} };
  cb.units.push(s);
  cb.order.push(s.key);
  cb.bonusXp = (cb.bonusXp ?? 0) + m.xp;
  say(cb, '¡El ritual se completa y un espectro se alza del agua!', 'big');
}

const knotsUp = (cb: Combat) => cb.units.some(u => u.mon && MONSTERS[u.mon].knot && alive(u));

/** Principio de ronda en el combate del Corazón Hueco: se regenera y brotan arbustos. */
function bossRound(g: Game, cb: Combat) {
  const cap = maxFoesFor(g.party.filter(c => !c.dead).length);
  // Vharzûl: llega un kobold de refuerzo al principio de los asaltos 3 y 6 si hay sitio delante.
  // Sin la paga del almacén (sótano de la montaña), ningún kobold acude.
  if (cb.units.some(u => u.mon === DRAGON && alive(u)) && (cb.round === 3 || cb.round === 6) && !g.flags?.includes('mx_paga')) {
    const foes = cb.units.filter(u => u.side === 'enemy' && alive(u));
    if (foes.filter(u => u.row === 'front').length < MAX_ROW && foes.length < cap) {
      const m = MONSTERS.Kobold;
      const u: Unit = {
        key: `e_kobold_${cb.round}`, side: 'enemy', mon: 'Kobold', name: `Kobold de refresco ${cb.round === 3 ? 1 : 2}`, img: m.img, hp: m.hp, maxHp: m.hp,
        ac: m.ac, row: 'front', init: die(g.rng, 20) + m.dexMod, recharge: {},
      };
      cb.units.push(u);
      cb.order.push(u.key);
      cb.bonusXp = (cb.bonusXp ?? 0) + m.xp;
      say(cb, '¡Un kobold sale de entre el hielo para defender a su amo!', 'big');
    }
  }
  const boss = cb.units.find(u => u.mon === 'Treant' && alive(u));
  if (!boss) return;
  // Sin la savia negra de la bodega (sótano del bosque), los nudos ya no lo curan.
  if (knotsUp(cb) && boss.hp < boss.maxHp && !g.flags?.includes('bx_savia')) {
    const h = Math.min(5, boss.maxHp - boss.hp);
    boss.hp += h;
    say(cb, `Los nudos de raíz alimentan al Corazón: recupera ${h} PG.`, 'info');
  }
  const enemies = cb.units.filter(u => u.side === 'enemy' && alive(u));
  if (!boss.half && (cb.round === 2 || cb.round === 4) && enemies.filter(u => u.row === 'front').length < MAX_ROW && enemies.length < cap) {
    const m = MONSTERS['Awakened Shrub'];
    const u: Unit = {
      key: `e_brote_${cb.round}`, side: 'enemy', mon: 'Awakened Shrub', name: 'Arbusto despertado', img: m.img, hp: m.hp, maxHp: m.hp,
      ac: m.ac, row: 'front', init: die(g.rng, 20) + m.dexMod, recharge: {},
    };
    cb.units.push(u);
    cb.order.push(u.key);
    cb.bonusXp = (cb.bonusXp ?? 0) + 10;
    say(cb, '¡Del suelo brota un arbusto despertado!', 'big');
  }
}

/**
 * Hongo chillón: no ataca. Su reacción del SRD 5.2.1 (Chillar) es un grito que se oye a 90 m.
 * En el juego, su primer grito atrae a una criatura pequeña (rata o lagarto) al empezar el asalto siguiente
 * (el autor 2026-11-25). Llega aunque el grupo sea pequeño: el hongo no ataca, así que el combate no se endurece.
 */
function shriek(g: Game, cb: Combat, u: Unit) {
  if (goalOpen(cb, 'noshriek')) goalDone(cb, false);
  if (u.shrieked) { say(cb, `${u.name} sigue chillando.`, 'info'); return; }
  u.shrieked = true;
  u.shriekAt = cb.round;
  say(cb, `${u.name} lanza un chillido que retumba por los pasillos. Algo se acerca.`, 'big');
}

/** Principio de asalto: acude la criatura que llamó el hongo chillón en el asalto anterior. */
function shriekCall(g: Game, cb: Combat) {
  for (const u of cb.units.filter(x => x.mon === 'Shrieker' && x.shriekAt === cb.round - 1)) {
    const mon = pick(g.rng, ['Rat', 'Lizard']);
    const m = MONSTERS[mon];
    const front = cb.units.filter(x => x.side === 'enemy' && alive(x) && x.row === 'front').length < MAX_ROW;
    const v: Unit = {
      key: `e_grito_${u.key}`, side: 'enemy', mon, name: m.name, img: m.img, hp: m.hp, maxHp: m.hp,
      ac: m.ac, row: front ? 'front' : 'back', init: die(g.rng, 20) + m.dexMod, recharge: {},
    };
    cb.units.push(v);
    cb.order.push(v.key);
    cb.bonusXp = (cb.bonusXp ?? 0) + m.xp;
    say(cb, `Atraído por el chillido, acude otro enemigo: ${v.name}.`, 'big');
  }
}

/** Dividirse (gelatina ocre y pudin negro): con 10 PG o más se parte en dos, cada mitad con la mitad de los PG. */
function split(g: Game, cb: Combat, u: Unit) {
  if (u.hp < 10 || (u.splits ?? 0) >= 2) return;
  const foes = cb.units.filter(x => x.side === 'enemy' && alive(x));
  const row: Row | undefined = rowSpace(cb, 'enemy', u.row) ? u.row : rowSpace(cb, 'enemy', u.row === 'front' ? 'back' : 'front') ? (u.row === 'front' ? 'back' : 'front') : undefined;
  if (!row || foes.length >= MAX_ROW * 2) return;
  const half = Math.floor(u.hp / 2);
  u.hp = u.maxHp = half;
  u.splits = (u.splits ?? 0) + 1;
  // Cada mitad, con su carta de mitad.
  u.img = u.mon === 'Black Pudding' ? 'pudin_negro_mitad' : 'gelatina_ocre_mitad';
  const v: Unit = { ...u, key: `${u.key}_d${cb.units.length}`, row, plan: undefined, init: u.init - 0.01, recharge: {}, dmgBy: undefined };
  cb.units.push(v);
  cb.order.splice(cb.order.indexOf(u.key) + 1, 0, v.key);
  if (goalOpen(cb, 'nosplit')) goalDone(cb, false);
  say(cb, `¡${u.name} se divide en dos! Cada mitad tiene ${half} PG.`, 'big');
}

/**
 * Mirada espantosa de la momia (SRD 5.2.1), con su ataque múltiple: salvación de Sabiduría CD 11 de alguien a quien vea.
 * Si falla, queda asustado hasta el final del siguiente turno de la momia; si la supera, ya no le afecta la de esa momia.
 */
function dreadGlare(g: Game, cb: Combat, u: Unit) {
  for (const x of cb.units) if (x.frightened === u.key) x.frightened = undefined;
  const pool = cb.units.filter(x => x.side === 'party' && conscious(x) && !x.hidden && !x.invisible && !x.glareSafe?.includes(u.key) && !fearless(g, x));
  if (!pool.length) return;
  const t = pick(g.rng, pool);
  say(cb, `${u.name} clava en ${t.name} su mirada espantosa.`, 'info');
  // Valiente (mediano, SRD 5.2.1): ventaja en las salvaciones para evitar el estado de asustado.
  if (saveRoll(g, cb, t, 'wis', 11, 'Sabiduría', charOf(g, t).species === 'halfling' ? 'Valiente' : undefined)) {
    t.glareSafe = [...(t.glareSafe ?? []), u.key];
    say(cb, `${t.name} le aguanta la mirada: ya no le asusta esta momia.`, 'info');
    return;
  }
  t.frightened = u.key;
  say(cb, `${t.name} queda asustado: ataca con desventaja y no puede acercarse a la momia.`, 'big');
}

/** Furia irracional (berserker de nivel 6): en Furia no le pueden asustar. */
const fearless = (g: Game, u: Unit) => !!u.rage && u.side === 'party' && charOf(g, u).cls === 'barbarian' && charOf(g, u).level >= 6;

/** Al acabar su turno, quien se está volviendo de piedra repite la salvación: si falla, queda petrificado. */
function stoneSave(g: Game, cb: Combat, u: Unit) {
  if (saveRoll(g, cb, u, 'con', 12, 'Constitución')) { u.stoning = false; say(cb, `${u.name} se sacude la piedra y vuelve a moverse.`, 'info'); return; }
  u.stoning = false;
  u.petrified = u.dead = true;
  u.img = 'estatua_petrificada';
  u.hp = 0;
  u.plan = undefined;
  say(cb, `${u.name} queda petrificado. Solo el templo podrá devolverle a la carne.`, 'big');
  if (goalOpen(cb, 'nostone')) goalDone(cb, false);
  if (u.side === 'party' && goalOpen(cb, 'nodown')) goalDone(cb, false);
}

/** CD de Agarrar (SRD 5.2.1): 8 + Fuerza + competencia. */
const grappleDc = (c: Char) => 8 + abilMod(c, 'str') + prof(c.level);
/** Ataque cuerpo a cuerpo de un monstruo (el primero que no sea a distancia ni de área). */
const meleeOf = (u: Unit) => (u.mon ? MONSTERS[u.mon].attacks.find(a => !a.ranged && !a.save) : undefined);
const canReact = (cb: Combat, x: Unit) => conscious(x) && !x.asleep && !x.paralyzed && !x.restrained && x.reacted !== cb.round;
/** Quién del otro bando, en su vanguardia, puede dar un ataque de oportunidad a quien sale de la vanguardia. */
function oppFoe(cb: Combat, u: Unit): Unit | undefined {
  // Quien se aleja de alguien que tiene al lado (el autor 2026-12-01: desde cualquier zona, también el flanco y la cornisa).
  return cb.units.find(x => adjacent(cb, u, x) && !isPiece(x) && !x.fled && canReact(cb, x) && (x.side === 'enemy' ? !!meleeOf(x) && !MONSTERS[x.mon!].reach : true));
}
/** Arma cuerpo a cuerpo de un personaje, para sus reacciones. */
const meleeWeapon = (c: Char) => weapons(c).find(w => !ITEMS[w.id].weapon?.ranged);

/** Ataque de oportunidad (reacción): un solo ataque cuerpo a cuerpo contra quien se retira. */
function opportunity(g: Game, cb: Combat, by: Unit, t: Unit) {
  if (by.side === 'enemy') {
    const a = meleeOf(by);
    if (!a) return;
    by.reacted = cb.round;
    say(cb, `${by.name} aprovecha que ${t.name} se retira: ataque de oportunidad.`, 'big');
    attack(g, cb, by, t, toOpts(a));
    return;
  }
  const c = charOf(g, by);
  const w = meleeWeapon(c);
  if (!w) return;
  by.reacted = cb.round;
  const s = weaponStat(c, w.id), wd = ITEMS[w.id].weapon!;
  say(cb, `${by.name} aprovecha que ${t.name} se retira: ataque de oportunidad.`, 'big');
  attack(g, cb, by, t, { name: ITEMS[w.id].name, toHit: s.toHit, dice: wd.dice, bonus: s.dmgBonus, type: wd.type, ranged: false });
}

/**
 * Vigilar (Preparar del SRD): quien vigila a un aliado ataca a quien le ataque, una vez y con su reacción.
 * Salta con armas, conjuros y golpes en área. Cuerpo a cuerpo si el enemigo está a su lado; si no, dispara.
 */
function watchShot(g: Game, cb: Combat, foe: Unit, t: Unit) {
  const w = cb.units.find(x => x.side === 'party' && x.watch === t.key && canReact(cb, x));
  if (!w) return;
  const c = charOf(g, w);
  const bow = weapons(c).find(x => ITEMS[x.id].weapon?.ranged);
  const blade = weapons(c).find(x => !ITEMS[x.id].weapon?.ranged);
  const melee = blade && adjacent(cb, w, foe) ? blade : undefined;
  const wpn = melee ?? bow;
  w.watch = undefined;
  if (!wpn) { say(cb, `${w.name} vigilaba a ${t.name}, pero no alcanza a ${foe.name}.`, 'info'); return; }
  w.reacted = cb.round;
  const s = weaponStat(c, wpn.id), wd = ITEMS[wpn.id].weapon!;
  say(cb, `${w.name} vigilaba a ${t.name} y ${melee ? 'golpea' : 'dispara'} a ${foe.name}.`, 'big');
  attack(g, cb, w, foe, { name: ITEMS[wpn.id].name, toHit: s.toHit, dice: wd.dice, bonus: s.dmgBonus, type: wd.type, ranged: !melee, watch: !melee });
}

/** Quién tiene moral: goblins, sectarios y bestias de carne y hueso (no cienos ni construcciones). */
const moraleFoe = (x: Unit) => !!x.mon && !MONSTERS[x.mon].piece && ['goblin', 'cultist', 'beast'].includes(MONSTERS[x.mon].ai) && !MONSTERS[x.mon].noSleep && !MONSTERS[x.mon].knot;
/** La moral del grupo enemigo baja un paso; a la tercera, los que están por debajo de la mitad de sus PG huyen. */
function moraleHit(cb: Combat, why: string) {
  if (cb.morale === undefined || cb.morale >= 3) return;
  cb.morale++;
  say(cb, `La moral enemiga flaquea (${cb.morale}/3): ${why}.`, 'info');
  if (cb.morale < 3) return;
  const scared = cb.units.filter(x => x.side === 'enemy' && conscious(x) && !x.grappled && moraleFoe(x) && x.hp < x.maxHp / 2);
  for (const x of scared) { x.fled = true; x.plan = undefined; say(cb, `${x.name} pierde el valor y huye.`, 'big'); }
  if (scared.length && goalOpen(cb, 'noflee')) goalDone(cb, false);
  if (!scared.length) say(cb, 'Los enemigos dudan, pero ninguno está tan herido como para huir.', 'info');
}

function heal(cb: Combat, u: Unit, amount: number) {
  if (u.dead) return;
  // Maldición de la momia: toda curación se queda en la mitad hasta quitarla en el templo (ajuste de equilibrio del SRD, 2026-11-27).
  if (u.cursed) { amount = Math.max(1, Math.floor(amount / 2)); say(cb, `La maldición de la momia reduce a la mitad la curación de ${u.name}.`, 'info'); }
  const wasDown = u.hp <= 0;
  const before = Math.max(0, u.hp);
  u.hp = Math.min(u.maxHp, before + amount);
  const by = current(cb);
  hecho(cb, by, 'heal', u.hp - before);
  if (wasDown && by !== u) hecho(cb, by, 'saves');
  fx(cb, u, 'heal');
  pop(cb, u, u.hp - before, 'heal');
  if (wasDown) Object.assign(u, { deathS: 0, deathF: 0, stable: false });
  say(cb, `${u.name} recupera ${amount} PG${wasDown ? ' y se levanta' : ''}.`, 'heal');
}

interface AtkOpts { name: string; toHit: number; dice: string; bonus: number; type: DmgType; ranged: boolean; extra?: { dice: string; type: DmgType }; sneak?: boolean; spell?: boolean;
  /** Truco potente (evocador): al fallar, la mitad del daño; potentPaid, lo que ya hizo antes de repetir el dado. */
  potent?: boolean; potentPaid?: number;
  /** Disparo de Vigilar: el enemigo que tiene al lado no le da desventaja (el autor 2026-12-22). */
  watch?: boolean;
  mastery?: Mastery; masteryDc?: number;
  /** Modificador de característica del daño (Rozar lo hace al fallar; Hendir y Mella no lo suman). Con Mella, la otra arma ligera. */
  abilDmg?: number; offhand?: string;
  /** Repetición con Inspiración heroica: la misma ventaja o desventaja, sin volver a gastar estados. */
  rerollAdv?: number;
  /** Dado marcado: el d20 sale con este número. */
  forceD20?: number;
  /** Deja envenenado al objetivo (solo los ataques que lo dicen en el SRD, como Rayo nauseabundo). */
  poisons?: boolean }

/** Un enemigo grande en la vanguardia cubre a su tirador de detrás: media cobertura, +2 a la CA (SRD). */
const coverOf = (cb: Combat, a: Unit, t: Unit) =>
  a.side === 'party' && t.side === 'enemy' && t.row === 'back' && !t.flank && !t.ledge && cb.units.some(x => x.side === 'enemy' && conscious(x) && x.plan?.guard) ? 2
    // La cornisa: el parapeto da media cobertura (SRD) contra quien no ha trepado, a los dos bandos.
    : t.ledge && !a.ledge ? 2 : 0;
/**
 * Disparar con un enemigo encima da desventaja (SRD): en la vanguardia, en el flanco, en la cornisa o con los de la espalda.
 * Como en el SRD, no cuenta el enemigo incapacitado (dormido o paralizado).
 */
function engaged(cb: Combat, a: Unit, t: Unit): Unit | undefined {
  return t.side !== a.side ? cb.units.find(x => conscious(x) && !x.asleep && !x.paralyzed && !isPiece(x) && adjacent(cb, a, x)) : undefined;
}

/** Bárbaro de nivel 2 o más: Sentir el peligro (SRD 5.2.1). */
export const dangerSense = (c: Char) => c.cls === 'barbarian' && c.level >= 2;
/** Humo denso: solo se ve a quien está al lado. */
const hazed = (cb: Combat, a: Unit, t: Unit) => cb.terrain === 'smoke' && a.side !== t.side && !adjacent(cb, a, t);
/** Conjuros que piden ver al objetivo (SRD 5.2.1): con humo denso, solo contra quien está al lado. */
const SIGHT = ['sacred_flame', 'magic_missile', 'hex', 'hex_move', 'mark', 'mark_move'];
/** Pícaro de nivel 2 o más: Acción astuta (SRD 5.2.1). */
const cunning = (c: Char) => c.cls === 'rogue' && c.level >= 2;
/** Correr con la acción adicional: Acción astuta del pícaro o, en el orco, un uso de Descarga de adrenalina (el autor 2026-12-02). */
const adrenalineDash = (c: Char, cb: Combat) => !cb.bonus && !cunning(c) && c.species === 'orc' && (c.racial ?? 0) > 0;
const bonusDash = (c: Char, cb: Combat) => (cunning(c) && !cb.bonus) || adrenalineDash(c, cb);
/** Probabilidad (en %) de trepar a la cornisa con Atletismo. */
const climbPct = (c: Char, cb: Combat, u?: Unit) => {
  if (thief(c)) return 100;
  const p = Math.max(5, Math.min(100, (21 - (ledgeDc(cb) - skillBonus(c, 'athletics'))) * 5));
  return champion(c) || u?.climb ? Math.round(100 - (100 - p) ** 2 / 100) : p;
};
/** Escudo centinela embrazado (solo si su clase usa escudo). */
const sentinel = (c: Char) => CLASSES[c.cls].armor.includes('shield') && c.items.some(i => i.id === 'sentinel_shield');
/** Subclases (SRD 5.2.1, nivel 3): campeón, ladrón y evocador. */
const champion = (c: Char) => c.cls === 'fighter' && c.level >= 3;
const thief = (c: Char) => c.cls === 'rogue' && c.level >= 3;
const evoker = (c: Char) => c.cls === 'wizard' && c.level >= 3;
/** Aliados de la retaguardia que puede proteger quien está en la vanguardia. */
const protectable = (cb: Combat, u: Unit) => cb.units.filter(x => x !== u && x.side === u.side && conscious(x) && inRow(x) && x.row === 'back');
/** Quien protege a t de este ataque: sigue en la vanguardia, en pie y con la reacción. */
const guardOf = (cb: Combat, a: Unit, t: Unit) =>
  a.side !== t.side && inRow(t) && t.row === 'back' ? cb.units.find(x => x.protects === t.key && x.side === t.side && inRow(x) && x.row === 'front' && canReact(cb, x)) : undefined;

/**
 * Bonificadores tácticos a la tirada de ataque (el autor 2026-12-01), sin acumularse entre sí:
 * flanqueo (+2 cuerpo a cuerpo desde un flanco a quien también tiene al lado a un aliado de la vanguardia) y
 * altura (+2 a distancia desde la cornisa a los de abajo, si nadie te tiene encima; solo el grupo). Los conjuros de salvación no tiran ataque.
 */
function tacticBonus(cb: Combat, a: Unit, t: Unit, ranged: boolean): { n: number; why?: string } {
  if (!ranged && a.flank && cb.units.some(x => x !== a && x.side === a.side && conscious(x) && !x.flank && adjacent(cb, x, t))) return { n: 2, why: 'flanqueo: +2' };
  // La altura solo para el grupo: dada también a los tiradores enemigos de la cornisa, Hondaroca con 2 o 3 personajes
  // pasaba de 15 % a 5 % de zonas superadas en el estudio de estrategias (el autor 2026-12-01: sin castigos arbitrarios).
  if (ranged && a.side === 'party' && a.ledge && !t.ledge && !engaged(cb, a, t)) return { n: 2, why: 'altura: +2' };
  return { n: 0 };
}

/** Motivos de ventaja y de desventaja de un ataque, sin gastar nada: los usan la tirada y la previsión. */
export function advFor(cb: Combat, a: Unit, t: Unit, ranged: boolean, spell = false): { up: string[]; down: string[] } {
  const up: string[] = [], down: string[] = [];
  // Viento fuerte (SRD 5.2.1): desventaja en los ataques a distancia con armas.
  if (cb.weather === 'wind' && ranged && !spell) down.push('viento fuerte');
  if (t.dodge) down.push('esquiva');
  const guard = guardOf(cb, a, t);
  if (guard) down.push(`protegido por ${guard.name}`);
  // Dice quién da la desventaja (el autor 2026-12-07): si no, al disparar a la espalda parecía culpa del objetivo.
  const near = ranged ? engaged(cb, a, t) : undefined;
  if (near) down.push(`${near.name} a ${a.side === 'party' ? 'tu' : 'su'} lado`);
  if (t.guided) up.push('Saeta guía');
  if (t.restrained) up.push('objetivo apresado');
  if (a.restrained) down.push('apresado');
  if (a.poisoned) down.push('envenenado');
  if (fearOf(cb, a)) down.push('asustado');
  if (a.hidden) up.push('escondido');
  if (a.invisible) up.push('invisible');
  if (t.invisible) down.push('objetivo invisible');
  if (t.asleep || t.paralyzed || t.hp <= 0) up.push('objetivo indefenso');
  if (a.mon && MONSTERS[a.mon].packTactics && cb.units.some(u => u !== a && u.side === a.side && conscious(u) && adjacent(cb, u, t))) up.push('en manada');
  if (a.side === 'party' && t.helped && t.helped !== a.key) up.push('Ayudar');
  if (a.sapped) down.push('debilitado');
  if (a.reckless && !ranged) up.push('Ataque temerario');
  if (t.reckless && t.side !== a.side) up.push('objetivo temerario');
  if (a.side === 'enemy' && !ranged && aloneFlank(cb, t)) up.push('solo en el flanco');
  if (a.steady) up.push('Puntería firme');
  if (a.vex && a.vex === t.key) up.push('Hostigar');
  if (t.prone) { if (ranged) down.push('derribado'); else up.push('objetivo derribado'); }
  if (a.prone) down.push('en el suelo');
  // Humo denso (zona muy oscura del SRD 5.2.1): ni el atacante ve al objetivo ni el objetivo al atacante; se anulan.
  if (hazed(cb, a, t)) { up.push('humo: no te ve'); down.push('humo: no lo ves'); }
  return { up, down };
}

/** Momia que le tiene asustado, si sigue en pie. */
export const fearOf = (cb: Combat, u: Unit) => (u.frightened ? cb.units.find(x => x.key === u.frightened && conscious(x)) : undefined);

/** Penalizador de la forma corrosiva del pudin negro al arma de ese ataque. */
const rustOf = (a: Unit, name: string) => a.corroded?.[name.replace(' (Mella)', '')] ?? 0;

/** Tirada de ataque completa. Devuelve si impactó. */
function attack(g: Game, cb: Combat, a: Unit, t: Unit, o: AtkOpts): boolean {
  swing(cb, a, t, !o.ranged ? 'melee' : o.spell ? 'magic' : 'arrow', o.type);
  // Como en el SRD: si hay al menos una fuente de ventaja y una de desventaja, se anulan (no se suman).
  const why = o.rerollAdv === undefined ? advFor(cb, a, t, o.ranged, o.spell) : { up: [], down: [] };
  // Vigilar: el disparo estaba preparado, así que el enemigo de al lado no le estorba.
  const near = o.watch ? engaged(cb, a, t) : undefined;
  if (near) why.down = why.down.filter(x => x !== `${near.name} a tu lado`);
  if (o.rerollAdv === undefined) {
    // Lo que se gasta con este ataque.
    t.guided = false;
    a.hidden = undefined;
    a.invisible = undefined;
    if (a.side === 'party' && t.helped && t.helped !== a.key) t.helped = undefined;
    a.sapped = undefined;
    a.steady = undefined;
    if (a.vex === t.key) a.vex = undefined;
    // Proteger: gasta la reacción de quien protege con el primer ataque.
    const guard = guardOf(cb, a, t);
    if (guard) { guard.reacted = cb.round; guard.protects = undefined; }
  }
  const { up, down } = why;
  const adv = o.rerollAdv ?? (up.length && down.length ? 0 : up.length ? 1 : down.length ? -1 : 0);
  const cover = coverOf(cb, a, t);
  lastFortune = false;
  let d20 = o.forceD20 ?? a.doomed ?? rollD20(g, adv, partyChar(g, a));
  const marked = o.forceD20 !== undefined || a.doomed !== undefined;
  if (lastFortune) say(cb, fortunaTxt(a.name), 'info');
  if (marked) lastPair = undefined;
  if (a.doomed !== undefined) { say(cb, `El dado marcado pesa sobre ${a.name}: saca un ${a.doomed}.`, 'info'); a.doomed = undefined; }
  const bless = a.bless || a.heroism ? die(g.rng, 4) : 0;
  const tac = tacticBonus(cb, a, t, o.ranged);
  // Arma sagrada: el Carisma del paladín (mínimo +1) en sus ataques cuerpo a cuerpo con arma.
  const sacred = a.sacred && a.side === 'party' && !o.ranged && !o.spell ? Math.max(1, abilMod(charOf(g, a), 'cha')) : 0;
  const toHit = o.toHit - rustOf(a, o.name) + tac.n + sacred;
  let total = d20 + toHit + bless;
  const champ = a.side === 'party' && charOf(g, a).cls === 'fighter' && charOf(g, a).level >= 3 && !o.spell;
  const critOf = (d: number) => d === 20 || (champ && d === 19) || (!o.ranged && (t.paralyzed || t.asleep || t.hp <= 0) && d !== 1);
  let crit = critOf(d20);
  const ac = t.ac + (t.shield ? 5 : 0) + cover;
  let hit = d20 !== 1 && (crit || total >= ac);
  // Reacción Escudo (mago del grupo u Orvane).
  if (hit && !crit && !t.shield && total < ac + 5) {
    const c = t.side === 'party' ? charOf(g, t) : undefined;
    if (c && c.cls === 'wizard' && c.slots[0] > 0 && t.hp > 0) { c.slots[0]--; t.shield = true; hit = false; say(cb, `${t.name} lanza Escudo (+5 CA).`, 'info'); }
    else if ((t.shieldSlots ?? 0) > 0) { t.shieldSlots!--; t.shield = true; hit = false; say(cb, `${t.name} lanza Escudo (+5 CA).`, 'info'); }
  }
  setRoll(cb, { d20, total, label: a.side === 'party' ? `${o.name} contra CA ${ac}` : `${a.name}: ${o.name} contra CA ${ac}`, ok: hit, crit, enemy: a.side === 'enemy', ...pairOf(), ...(marked ? { marked } : {}) });
  // Se dice siempre por qué: así se aprende qué táctica ha funcionado.
  const advTxt = (adv > 0 ? ` con ventaja${up.length ? ` (${up.join(', ')})` : ''}` : adv < 0 ? ` con desventaja${down.length ? ` (${down.join(', ')})` : ''}`
    : up.length && down.length ? ` sin ventaja ni desventaja (${up[0]} contra ${down[0]})` : '') + (tac.why ? ` (${tac.why})` : '') + (cover ? ' (media cobertura: +2 CA)' : '');
  if (!hit) {
    say(cb, `${a.name} usa ${o.name}${advTxt}: ${d20}+${toHit + bless} = ${total}. Falla.`, 'miss');
    if (o.mastery === 'graze' && (o.abilDmg ?? 0) > 0) { say(cb, `Rozar: el filo le alcanza igualmente.`, 'info'); note(cb, t, 'Rozar'); applyDamage(g, cb, t, o.abilDmg!, o.type, a); }
    nick(g, cb, a, t, o);
    // Inspiración heroica: el jugador decide si repite el dado (SRD 5.2.1); se ofrece al acabar la acción.
    // Dado marcado alto (el autor 2026-12-03): también se ofrece cambiar el d20 por él.
    if (a.side === 'party' && o.rerollAdv === undefined) {
      // Solo si el dado marcado convierte el fallo en impacto (el autor 2026-12-16: preguntar siempre molestaba).
      const insp = canInspire(g, charOf(g, a)), best = highMark(g, d20);
      const mark = best !== undefined && (best === 20 || total - d20 + best >= ac) ? best : undefined;
      if (insp || mark) cb.reroll = { a: a.key, t: t.key, o, adv, total, d20, insp: insp || undefined, mark };
    }
    // Truco potente (SRD 5.2.1): el truco fallado hace la mitad del daño, sin sus otros efectos.
    if (o.potent && o.rerollAdv === undefined && alive(t)) {
      const h = Math.floor(roll(g.rng, o.dice) / 2);
      if (h > 0) {
        say(cb, `Truco potente: ${t.name} recibe igualmente ${h} de daño.`, 'info');
        applyDamage(g, cb, t, h, o.type, a);
        if (cb.reroll?.a === a.key) cb.reroll.o = { ...o, potentPaid: h };
      }
    }
    return false;
  }
  say(cb, `${a.name} usa ${o.name}${advTxt}: ${d20}+${toHit + bless} = ${total}. ${crit ? '¡CRÍTICO!' : 'Impacta.'}`, crit ? 'big' : undefined);
  if (a.side === 'party' && !o.spell && !o.ranged && charOf(g, a).cls === 'paladin') cb.smiteHit = { attacker: a.key, target: t.key, crit };
  let dice = roll(g.rng, o.dice, crit);
  // Dote Atacante salvaje: una vez por turno, con un arma se tiran los dados de daño dos veces y se elige el mejor.
  if (a.side === 'party' && !o.spell && !cb.savageUsed && charOf(g, a).feats?.includes('savage')) {
    const again = roll(g.rng, o.dice, crit);
    cb.savageUsed = true;
    // Con aviso en pantalla (el autor 2026-12-03): si no, la dote pasaba desapercibida.
    if (again > dice) { say(cb, `Atacante salvaje: ${a.name} repite el daño (${dice} → ${again}).`, 'big'); dice = again; }
  }
  // Si el dado se repitió tras un truco potente, lo que ya hizo se descuenta.
  let dmg = Math.max(1, dice + o.bonus) - (o.potentPaid ?? 0);
  if (a.rage && !o.ranged && !o.spell) dmg += 2;
  // Frenesí (berserker de nivel 3): en Furia y con Ataque temerario, el primer golpe del turno hace 2d6 más.
  if (a.rage && a.reckless && !o.ranged && !o.spell && !cb.frenzyUsed && a.side === 'party' && charOf(g, a).cls === 'barbarian' && charOf(g, a).level >= 3) {
    const x = roll(g.rng, '2d6', crit);
    cb.frenzyUsed = true;
    dmg += x;
    say(cb, `Frenesí: +${x}.`, 'info');
  }
  // Azote de colosos (cazador de nivel 3): una vez por turno, 1d8 más con un arma a quien ya esté herido.
  if (a.side === 'party' && !o.spell && !cb.colossusUsed && t.hp < t.maxHp && charOf(g, a).cls === 'ranger' && charOf(g, a).level >= 3) {
    const x = roll(g.rng, '1d8', crit);
    cb.colossusUsed = true;
    dmg += x;
    say(cb, `Azote de colosos: +${x}.`, 'info');
  }
  if (a.grow && !o.spell) dmg += roll(g.rng, '1d4', crit);
  if (o.sneak && !cb.sneakUsed && a.side === 'party') {
    const c = charOf(g, a);
    // Un aliado al lado del objetivo (SRD 5.2.1), esté en la zona que esté.
    const ally = cb.units.some(u => u !== a && u.side === 'party' && conscious(u) && adjacent(cb, u, t));
    if (c.cls === 'rogue' && (adv > 0 || ally)) {
      // Golpe astuto (nivel 5): un d6 menos a cambio de una salvación de Destreza o al suelo.
      const trip = a.trip && c.level >= 5 && !HUGE.includes(t.mon ?? '') && !t.prone;
      a.trip = undefined;
      const sa = roll(g.rng, trip ? '2d6' : c.level >= 5 ? '3d6' : c.level >= 3 ? '2d6' : '1d6', crit);
      if (trip) {
        const dc = 8 + abilMod(c, 'dex') + prof(c.level);
        if (!saveRoll(g, cb, t, 'dex', dc, 'Destreza')) { t.prone = true; say(cb, `Golpe astuto: ${t.name} cae al suelo.`, 'big'); }
      }
      dmg += sa;
      cb.sneakUsed = true;
      say(cb, `Ataque furtivo: +${sa}.`, 'info');
    }
  }
  // Arma sagrada: daño radiante si el objetivo resiste o ignora el del arma.
  const m = MONSTERS[t.mon ?? ''];
  const type = sacred && (m?.resist?.includes(o.type) || m?.immune?.includes(o.type)) && !m?.resist?.includes('radiante') && !m?.immune?.includes('radiante') ? 'radiante' : o.type;
  // Esquiva asombrosa (pícaro de nivel 5, SRD 5.2.1): con su reacción, recibe la mitad del daño del ataque.
  const uncanny = a.side === 'enemy' && t.side === 'party' && dmg > 0 && charOf(g, t).cls === 'rogue' && charOf(g, t).level >= 5 && canReact(cb, t);
  if (uncanny) { t.reacted = cb.round; note(cb, t, 'Esquiva asombrosa'); say(cb, `Esquiva asombrosa: ${t.name} recibe la mitad del daño.`, 'info'); }
  const halve = (n: number) => (uncanny ? Math.floor(n / 2) : n);
  applyDamage(g, cb, t, halve(Math.max(0, dmg)), type, a, crit);
  if (o.extra && alive(t)) applyDamage(g, cb, t, halve(Math.max(0, roll(g.rng, o.extra.dice, crit))), o.extra.type, a, crit);
  if (o.poisons) poison(cb, a, t);
  if (a.poisonBlade && !o.spell && (o.type === 'cortante' || o.type === 'perforante')) {
    a.poisonBlade = false;
    if (alive(t)) { say(cb, `Veneno básico: +1d4 de veneno.`, 'info'); applyDamage(g, cb, t, roll(g.rng, '1d4', crit), 'veneno', a, crit); }
  }
  if (a.concentration === 'mark' && a.mark === t.key && !o.spell) { const bonus = roll(g.rng, '1d6', crit); say(cb, `Marca del cazador: +${bonus} de fuerza.`, 'info'); if (alive(t)) applyDamage(g, cb, t, bonus, 'fuerza', a, crit); }
  if (a.concentration === 'hex' && a.hex === t.key && alive(t)) { const bonus = roll(g.rng, '1d6', crit); say(cb, `Maleficio: +${bonus} necrótico.`, 'info'); applyDamage(g, cb, t, bonus, 'necrótico', a, crit); }
  if (o.mastery && conscious(t)) masteryHit(g, cb, a, t, o.mastery, o.masteryDc ?? 10);
  if (o.mastery === 'cleave' && !cb.cleaveUsed) {
    // Hendir: una vez por turno, el golpe sigue hasta otro enemigo de la misma fila (sin sumar la característica).
    // A otro enemigo de la misma zona que también tenga al alcance (desde el flanco, solo los del extremo).
    const t2 = cb.units.find(x => x.side === t.side && x !== t && conscious(x) && sameZone(cb, x, t) && !x.flying && (a.side !== 'party' || validTargets(cb, a, 'melee').includes(x)));
    if (t2) { cb.cleaveUsed = true; say(cb, `Hendir: el golpe sigue hasta ${t2.name}.`, 'info'); note(cb, t2, 'Hendir'); attack(g, cb, a, t2, { ...o, mastery: undefined, bonus: o.bonus - Math.max(0, o.abilDmg ?? 0) }); }
  }
  if (t.mon === 'Black Pudding' && !o.ranged && !o.spell) corrode(g, cb, a, t, o);
  nick(g, cb, a, t, o);
  if (a.mon === 'Treant') say(cb, pick(g.rng, B.boss.visions), 'info');
  return true;
}

/**
 * Forma corrosiva del pudin negro (SRD 5.2.1): quien le acierta cuerpo a cuerpo recibe 1d8 de ácido, y el arma no mágica
 * se corroe: −1 acumulativo a los ataques con ella. Aquí dura el combate y se queda en −4 (el arma no llega a romperse).
 */
function corrode(g: Game, cb: Combat, a: Unit, t: Unit, o: AtkOpts) {
  const name = o.name.replace(' (Mella)', '');
  const w = Object.values(ITEMS).find(i => i.name === name && i.weapon);
  if (a.side === 'party' && w && !w.weapon!.bonus && rustOf(a, name) < 4) {
    const n = rustOf(a, name) + 1;
    a.corroded = { ...a.corroded, [name]: n };
    say(cb, `El ácido corroe ${name}: −${n} a los ataques con esa arma en este combate.`, 'info');
  }
  if (!alive(a)) return;
  say(cb, `La forma corrosiva de ${t.name} quema a ${a.name}.`, 'info');
  applyDamage(g, cb, a, roll(g.rng, '1d8'), 'ácido', t);
}

/** Mella: una vez por turno, la otra arma ligera golpea también (sin sumar la característica al daño). */
function nick(g: Game, cb: Combat, a: Unit, t: Unit, o: AtkOpts) {
  if (o.mastery !== 'nick' || !o.offhand || cb.nickUsed || cb.result) return;
  const t2 = conscious(t) ? t : validTargets(cb, a, 'melee')[0];
  if (!t2) return;
  cb.nickUsed = true;
  const c = charOf(g, a), w = ITEMS[o.offhand].weapon!, s = weaponStat(c, o.offhand);
  attack(g, cb, a, t2, { name: `${ITEMS[o.offhand].name} (Mella)`, toHit: s.toHit, dice: w.dice, bonus: s.dmgBonus - Math.max(0, abilMod(c, s.abil)), type: w.type, ranged: false, sneak: true });
}

/** Efecto de la maestría del arma tras un impacto. */
function masteryHit(g: Game, cb: Combat, a: Unit, t: Unit, m: Mastery, dc: number) {
  const huge = HUGE.includes(t.mon ?? '');
  if (m === 'sap') { t.sapped = a.key; note(cb, t, 'Debilitado'); say(cb, `Debilitar: ${t.name} atacará con desventaja en su próximo ataque.`, 'info'); }
  if (m === 'vex') { a.vex = t.key; a.vexNew = true; note(cb, t, 'Hostigado'); say(cb, `Hostigar: ${a.name} tendrá ventaja en su próximo ataque contra ${t.name}.`, 'info'); }
  if (m === 'topple' && !huge && !t.prone) {
    // Salvación de Constitución sin dado grande en pantalla: el d20 que se ve es el del ataque.
    const d20 = die(g.rng, 20), total = d20 + (MONSTERS[t.mon!]?.saves.con ?? 0);
    note(cb, t, total >= dc ? 'Resiste' : 'Derribado');
    if (total >= dc) say(cb, `Derribar: ${t.name} resiste (Constitución ${d20}${total - d20 >= 0 ? '+' : ''}${total - d20} = ${total} contra CD ${dc}).`, 'miss');
    else { t.prone = true; say(cb, `Derribar: ${t.name} cae al suelo (Constitución ${d20}${total - d20 >= 0 ? '+' : ''}${total - d20} = ${total} contra CD ${dc}).`, 'big'); }
  }
  if (m === 'slow' && t.side === 'enemy' && !isBoss(t)) { t.slowed = true; note(cb, t, 'Ralentizado'); say(cb, `Ralentizar: ${t.name} no podrá cambiar de fila en su próximo turno.`, 'info'); }
  if (m === 'push' && !huge && t.side === 'enemy' && t.row === 'front' && !t.rear && rowSpace(cb, 'enemy', 'back')) {
    t.row = 'back';
    t.plan = undefined;
    note(cb, t, 'Empujado');
    say(cb, `Empujar: ${t.name} sale despedido a la retaguardia.`, 'info');
  }
}

/** El jugador gasta la Inspiración heroica: repite el d20 del último ataque fallado y se queda con el nuevo. */
export function useInspiration(g: Game, cb: Combat) {
  const r = cb.reroll;
  cb.reroll = undefined;
  const a = cb.units.find(x => x.key === r?.a), t = cb.units.find(x => x.key === r?.t);
  if (!r || !a || !t || cb.result || !conscious(a) || !alive(t) || !inspire(g, charOf(g, a))) return;
  say(cb, `${a.name} gasta su Inspiración heroica y repite el dado.`, 'big');
  attack(g, cb, a, t, { ...r.o, rerollAdv: r.adv });
  if (!checkEnd(g, cb)) planAll(g, cb);
}

/** Dados marcados altos (18 o más) y bajos (3 o menos). */
export const HIGH_MARK = 18, LOW_MARK = 3, MAX_MARKED = 2;
/** El dado marcado alto más grande que mejora ese d20, si lo hay. */
const highMark = (g: Game, d20: number) => { const v = Math.max(0, ...(g.marked ?? []).filter(x => x >= HIGH_MARK)); return v > d20 ? v : undefined; };
/** El dado marcado bajo más pequeño, si lo hay. */
export const lowMark = (g: Game) => { const v = (g.marked ?? []).filter(x => x <= LOW_MARK); return v.length ? Math.min(...v) : undefined; };
const spendMark = (g: Game, v: number) => { const m = [...(g.marked ?? [])]; m.splice(m.indexOf(v), 1); g.marked = m; };

/** Recompensa elegida tras vencer al guardián de la zona: para el héroe o, si no cabe, para quien tenga sitio o el baúl. */
export function pickReward(g: Game, cb: Combat, id: string) {
  if (!cb.choice?.includes(id)) return;
  cb.choice = undefined;
  g.rewarded = [...(g.rewarded ?? []), g.zone];
  const who = [g.party.find(c => c.isHero), ...g.party].find(c => c && !c.dead && c.items.length < MAX_ITEMS);
  if (who) who.items.push(newItem(id)); else g.chest = [...(g.chest ?? []), newItem(id)];
  cb.summary = [...(cb.summary ?? []), `Recompensa: ${ITEMS[id].name}${who ? ` (para ${who.name.split(' ')[0]})` : ', al baúl de la posada'}.`];
}

/** El jugador gasta un dado marcado alto: el d20 del último ataque fallado pasa a ser ese número. */
export function useMarked(g: Game, cb: Combat) {
  const r = cb.reroll;
  cb.reroll = undefined;
  const a = cb.units.find(x => x.key === r?.a), t = cb.units.find(x => x.key === r?.t);
  if (!r?.mark || !a || !t || cb.result || !conscious(a) || !alive(t) || !g.marked?.includes(r.mark)) return;
  spendMark(g, r.mark);
  say(cb, `${a.name} gasta un dado marcado: el ${r.d20} pasa a ser un ${r.mark}.`, 'big');
  attack(g, cb, a, t, { ...r.o, rerollAdv: r.adv, forceD20: r.mark });
  if (!checkEnd(g, cb)) planAll(g, cb);
}

/** Tras ganar un combate se tira un d20 de botín: si sale 18 o más, o 3 o menos, se guarda con su número (2 como mucho). */
function lootMark(g: Game): string | undefined {
  if ((g.marked?.length ?? 0) >= MAX_MARKED) return undefined;
  const v = die(g.rng, 20);
  if (v > LOW_MARK && v < HIGH_MARK) return undefined;
  g.marked = [...(g.marked ?? []), v];
  return v >= HIGH_MARK ? `Dado marcado: guardáis un ${v}. Si falláis un ataque, podréis cambiar el dado por él.`
    : `Dado marcado: guardáis un ${v}. Ponedlo sobre un enemigo y su próxima tirada será ese ${v}.`;
}

/** El enemigo busca a quien se ha escondido: Percepción contra su Sigilo. Si iguala o supera, le encuentra. */
function spot(g: Game, cb: Combat, e: Unit, t: Unit): boolean {
  // Con lluvia, nevada o niebla busca con desventaja: dos d20 y el peor.
  const d20 = dim(cb) ? Math.min(die(g.rng, 20), die(g.rng, 20)) : die(g.rng, 20), total = d20 + (MONSTERS[e.mon!].saves.wis ?? 0), ok = total >= t.hidden!;
  setRoll(cb, { d20, total, label: `${e.name}: Percepción${dim(cb) ? ' con desventaja (penumbra)' : ''} contra el Sigilo de ${t.name} (${t.hidden})`, ok, enemy: true, who: e.name });
  if (ok) { say(cb, `${e.name} encuentra a ${t.name} (${total} contra ${t.hidden}): deja de estar escondido.`, 'info'); t.hidden = undefined; }
  else say(cb, `${e.name} busca a ${t.name}, pero no le encuentra (${total} contra ${t.hidden}).`, 'info');
  return ok;
}

/** `advWhy`: rasgo que da ventaja a esta salvación (Valiente, Resistencia enana…), con su nombre del SRD. */
function saveRoll(g: Game, cb: Combat, t: Unit, abil: Ability, dc: number, label: string, advWhy?: string): boolean {
  let bonus: number;
  let adv = 0;
  // Ventaja con su motivo a la vista (SRD 5.2.1: Esquivar y Acelerar dan ventaja en las salvaciones de Destreza).
  if (t.side === 'party') {
    bonus = saveBonus(charOf(g, t), abil);
    if (abil === 'dex' && (t.dodge || t.haste)) advWhy = t.dodge ? 'Esquivar' : 'Acelerar';
    // Sentir el peligro (bárbaro de nivel 2, SRD 5.2.1): ventaja en las salvaciones de Destreza si no está incapacitado.
    else if (abil === 'dex' && dangerSense(charOf(g, t)) && !t.asleep && !t.paralyzed) advWhy = 'Sentir el peligro';
  }
  else bonus = MONSTERS[t.mon!].saves[abil] ?? 0;
  if (advWhy) adv = 1;
  if (t.bless || t.heroism) bonus += die(g.rng, 4);
  if (t.side === 'party') bonus += aura(g, cb);
  lastFortune = false;
  const d20 = t.doomed ?? rollD20(g, adv, partyChar(g, t));
  if (lastFortune) say(cb, fortunaTxt(t.name), 'info');
  const marked = t.doomed !== undefined;
  if (marked) { lastPair = undefined; say(cb, `El dado marcado pesa sobre ${t.name}: saca un ${t.doomed}.`, 'info'); t.doomed = undefined; }
  let ok = d20 + bonus >= dc;
  // Suerte del oscuro (brujo infernal de nivel 6): suma 1d10 a la salvación fallida, solo si así la supera.
  if (!ok && t.side === 'party' && luckLeft(charOf(g, t)) > 0) {
    const x = die(g.rng, 10);
    if (d20 + bonus + x >= dc) {
      const c = charOf(g, t);
      c.luck = luckLeft(c) - 1;
      bonus += x;
      ok = true;
      say(cb, `Suerte del oscuro: ${t.name} suma ${x} a la salvación.`, 'info');
    }
  }
  setRoll(cb, { d20, total: d20 + bonus, label: `Salvación de ${label} de ${t.name}${advWhy && !marked ? ` (con ventaja: ${advWhy})` : ''} · CD ${dc}`, ok, enemy: t.side === 'enemy', who: t.name, save: true, ...pairOf(), ...(marked ? { marked } : {}) });
  say(cb, `Salvación de ${label} de ${t.name}: ${d20}${bonus >= 0 ? '+' : ''}${bonus} = ${d20 + bonus} contra CD ${dc}. ${ok ? `${t.name} la supera` : `${t.name} falla`}.`, ok ? 'miss' : undefined);
  return ok;
}

// ---------- Inicio y fin ----------

export function startCombat(g: Game, encounterId: string): Combat {
  const group = encounterGroup(g, encounterId);
  const units: Unit[] = [];
  g.party.forEach(c => {
    if (c.dead) return;
    units.push({
      key: `p_${c.id}`, side: 'party', charId: c.id, name: c.name, img: c.img, hp: c.hp, maxHp: c.maxHp,
      ac: armorClass(c), row: c.row, init: 0, deathS: c.deathS, deathF: c.deathF, stable: c.stable, cursed: c.cursed,
    });
  });
  const cb: Combat = {
    units, order: [], turn: 0, round: 1, encounters: [], pending: [], moved: false, acted: false, bonus: false,
    sneakUsed: false, log: [], bg: g.zoneBg ?? 'combate_mina',
    terrain: (encounterById(encounterId) as { terrain?: Terrain } | undefined)?.terrain,
  };
  // Sala angosta: si delante no caben todos, los que sobran empiezan detrás.
  if (cb.terrain === 'narrow') for (const u of units.filter(x => x.row === 'front').slice(2)) u.row = 'back';
  sizeEncounter(g, group.now, group.now.includes(bossEncounter(g.zone)));
  group.now.forEach(id => addEncounter(g, cb, id, true));
  // Sin refuerzos automáticos de grupos vecinos (el autor 2026-11-06): cada grupo lucha solo.
  // Solo «el ruido» (2026-11-27): si el combate se alarga o hay un estruendo, el vecino puede acudir (una vez y avisado).
  cb.pending = [];
  cb.neighbor = group.later.find(x => !g.done.includes(x) && x !== bossEncounter(g.zone) && !group.now.includes(bossEncounter(g.zone)));
  bossPrepFx(g, cb);
  islaPrep(g, cb);
  const goal = GOALS.find(x => cb.encounters.includes(x.enc) && !g.goals?.[x.enc]);
  // «Primero» pide que haya alguien más a quien dejar para después; «que no caiga nadie», compañeros a los que cuidar.
  const foes = cb.units.filter(x => x.side === 'enemy');
  const fits = goal && !(goal.kind === 'first' && foes.every(x => goalUnits(cb, goal.who!).includes(x))) && !(goal.kind === 'nodown' && solo(cb));
  if (goal && fits) { cb.goal = { g: goal, status: 'open' }; say(cb, `Objetivo: ${goal.text}`, 'big'); }
  for (const u of cb.units) {
    // Dote Alerta: suma el bonificador de competencia a la iniciativa.
    const dex = u.side === 'party' ? abilMod(charOf(g, u), 'dex') + (charOf(g, u).feats?.includes('alert') ? prof(charOf(g, u).level) : 0) : MONSTERS[u.mon!].dexMod;
    // Atleta sobresaliente (campeón de nivel 3): ventaja en la iniciativa.
    // Escudo centinela (SRD): también ventaja en la iniciativa.
    // La ventaja y Fortuna (mediano) se anuncian con su nombre del SRD.
    const c = partyChar(g, u);
    const champ = c && (c.cls === 'fighter' && c.level >= 3 ? 'Atleta sobresaliente' : sentinel(c) ? 'Escudo centinela' : undefined);
    const r = d20Test(g.rng, c, champ ? 1 : 0);
    u.initD20 = r.d20;
    if (champ) say(cb, `${u.name} tira la iniciativa con ventaja (${champ}).`, 'info');
    if (r.fortuna) say(cb, fortunaTxt(u.name), 'info');
    u.init = u.initD20 + dex + rand(g.rng) * 0.1;
  }
  // Sorpresa (SRD 5.2.1): los enemigos a los que os acercasteis sin ser vistos tiran la iniciativa con desventaja.
  if (g.surprise && group.now.includes(g.surprise)) {
    for (const u of cb.units.filter(x => x.side === 'enemy')) {
      const o = die(g.rng, 20), d = Math.min(u.initD20!, o);
      u.initLost = Math.max(u.initD20!, o);
      u.init += d - u.initD20!;
      u.initD20 = d;
    }
    say(cb, '¡Los habéis sorprendido! Tiran la iniciativa con desventaja.', 'big');
  }
  g.surprise = undefined;
  // Emboscada (sorpresa del SRD 5.2.1, al revés): los bichos del bosque os sorprendieron y sois vosotros quienes tiráis con desventaja.
  if (g.ambush && group.now.includes(g.ambush)) {
    for (const u of cb.units.filter(x => x.side === 'party')) {
      const r = d20Test(g.rng, charOf(g, u)), o = r.d20, d = Math.min(u.initD20!, o);
      if (r.fortuna) say(cb, fortunaTxt(u.name), 'info');
      u.initLost = Math.max(u.initD20!, o);
      u.init += d - u.initD20!;
      u.initD20 = d;
    }
    say(cb, '¡Os han emboscado! Tiráis la iniciativa con desventaja.', 'big');
  }
  g.ambush = undefined;
  if (cb.units.some(x => x.side === 'enemy' && isLeader(x)) && cb.units.filter(x => x.side === 'enemy' && moraleFoe(x)).length >= 2
    && !cb.units.some(x => x.side === 'enemy' && (isBoss(x) || !moraleFoe(x)))) cb.morale = 0;
  cb.order = [...cb.units].sort((a, b) => b.init - a.init).map(u => u.key);
  // La pieza (2026-11-27): un objeto en el flanco, sin ataques ni turno. Hay que romperlo antes de que se active.
  const pc = cb.goal?.g.piece;
  if (pc) startPiece(cb, pc);
  if (cb.goal?.g.kind === 'guard') cb.ward = cb.goal.g.ward!.hp;
  const site = rollSite(g, cb, group.now);
  if (site) startSite(g, cb, site);
  cb.weather = rollWeather(g, group.now);
  // El viento fuerte se lleva el humo (SRD 5.2.1).
  if (cb.weather === 'wind' && cb.terrain === 'smoke') { cb.terrain = undefined; say(cb, 'El viento fuerte se lleva el humo.', 'info'); }
  if (cb.terrain) say(cb, `${TERRAIN[cb.terrain].name}: ${TERRAIN[cb.terrain].desc}`, 'big');
  if (cb.weather) say(cb, `${WEATHER[cb.weather].name}: ${WEATHER[cb.weather].desc}`, 'big');
  say(cb, `¡Combate! Iniciativa: ${cb.order.map(k => cb.units.find(u => u.key === k)!.name).join(', ')}.`, 'info');
  startTurn(g, cb);
  return cb;
}

/** Preparativos ganados en la aventura (ver bossPrep en dungeon.ts): el jefe llega con algo menos. */
function bossPrepFx(g: Game, cb: Combat) {
  const has = (f: string) => !!g.flags?.includes(f);
  for (const u of cb.units.filter(x => x.side === 'enemy')) {
    if (u.mon === DRAGON && has('m3_valvulas')) u.weakBreath = true;
    if (u.mon === 'Xiximanter' && has('s4_libres')) u.spent = 1;
  }
  const knot = cb.units.find(x => x.mon && MONSTERS[x.mon].knot);
  if (knot && has('b4_promesa') && cb.units.some(x => x.mon === 'Treant')) {
    cb.units = cb.units.filter(x => x !== knot);
    say(cb, 'Una de las raíces que prometieron proteger no obedece: falta un nudo junto al Corazón.', 'info');
  }
  // Sin el vivero de hongos (sótano de la tumba), Xiximanter llega con un guardián menos.
  const sprout = cb.units.find(x => x.mon === 'Fungus Goblin' && x.side === 'enemy');
  if (sprout && has('sx_vivero') && cb.units.some(x => x.mon === 'Xiximanter')) {
    cb.units = cb.units.filter(x => x !== sprout);
    say(cb, 'El vivero ya no da brotes: falta uno de los guardianes de Xiximanter.', 'info');
  }
}

function addEncounter(g: Game, cb: Combat, id: string, force: boolean): boolean {
  const enc = encounterById(id);
  if (!enc) return false;
  const saved = g.enemyHp[id];
  const list: Unit[] = [];
  let n = 0;
  for (const e of enemiesOf(g, id)) for (let i = 0; i < e.count; i++, n++) {
    const m = MONSTERS[e.srd_creature];
    if (!m) continue;
    const hp = saved?.[n] ?? m.hp;
    if (hp <= 0) continue;
    list.push({
      key: `e_${id}_${n}`, side: 'enemy', mon: e.srd_creature, name: e.count > 1 ? `${e.name} ${i + 1}` : e.name,
      img: e.srd_creature === 'Goblin Warrior' && /arco|ballesta/i.test(e.weapon ?? '') ? 'goblin_arquero' : m.img, hp, maxHp: m.hp, ac: m.ac, row: e.row === 'back' ? 'back' : 'front', init: 0, encounter: id,
      enemyIdx: n, weapon: e.weapon, // Los enemigos ya no sueltan armas normales, solo oro (el autor 2026-11-03, punto 41).
      // Orvane: cortar el ritual (objetivo de z4_e03) le quita un rayo; cerrar las compuertas (z4_p01), un Escudo.
      shieldSlots: e.srd_creature === 'Orvane' && g.flags?.includes('z4_compuertas') ? m.shieldSlots! - 1 : m.shieldSlots,
      rays: e.srd_creature === 'Orvane' ? (g.goals?.z4_e03 === 'ok' ? 1 : 2) : 0, recharge: {},
    });
  }
  const count = (r: Row) => cb.units.filter(u => u.side === 'enemy' && alive(u) && u.row === r && !u.rear).length;
  const rowCap = cb.terrain === 'narrow' ? 2 : MAX_ROW;
  // Refuerzos proporcionados al grupo: como mucho 2 enemigos más que personajes (y 6 en total).
  const cap = Math.min(MAX_ROW * 2, cb.units.filter(u => u.side === 'party').length + 2);
  if (!force && list.length && (count('front') + count('back') + list.length > cap)) return false;
  for (const u of list) {
    if (count(u.row) >= rowCap) u.row = u.row === 'front' ? 'back' : 'front';
    if (count(u.row) >= rowCap) continue;
    cb.units.push(u);
  }
  cb.encounters.push(id);
  return true;
}

function startTurn(g: Game, cb: Combat) {
  const u = current(cb);
  planAll(g, cb);
  cb.moved = cb.acted = cb.bonus = cb.sneakUsed = cb.hasteUsed = cb.cleaveUsed = cb.nickUsed = false;
  cb.smiteHit = undefined;
  cb.reroll = undefined;
  // Ayudar y Debilitar duran hasta el principio del siguiente turno de quien los hizo; Hostigar, hasta el final.
  for (const x of cb.units) { if (x.helped === u.key) x.helped = undefined; if (x.sapped === u.key) x.sapped = undefined; }
  if (u.vexNew) u.vexNew = false; else u.vex = undefined;
  if (u.concentration === 'spiritual' && cb.round >= (u.spiritualUntil ?? Infinity)) endConcentration(cb, u);
  if (u.concentration === 'mark' && !cb.units.some(x => x.key === u.mark && conscious(x))) u.mark = undefined;
  if (u.concentration === 'hex' && !cb.units.some(x => x.key === u.hex && conscious(x))) u.hex = undefined;
  cb.savageUsed = cb.colossusUsed = cb.frenzyUsed = false;
  u.dodge = false;
  u.reckless = u.steady = u.trip = undefined;
  u.disengaged = false;
  u.watch = undefined;
  u.protects = undefined;
  if (u.shield) u.shield = false;
  if (u.side === 'party' && u.hp <= 0 && !u.dead && !u.stable && charOf(g, u).items.some(i => i.id === 'periapt_wound_closure')) {
    u.stable = true;
    say(cb, `El periapto cierra las heridas de ${u.name}: se estabiliza.`, 'info');
  }
  if (u.side === 'party' && u.hp <= 0 && !u.dead && !u.stable) {
    // Fortuna (mediano) también vale en la salvación contra muerte: es una prueba con d20.
    const r = d20Test(g.rng, charOf(g, u)), d = r.d20;
    if (r.fortuna) say(cb, fortunaTxt(u.name), 'info');
    if (d === 20) { u.hp = 1; say(cb, `${u.name} saca un 20 y se levanta con 1 PG.`, 'heal'); }
    else if (d === 1) u.deathF = (u.deathF ?? 0) + 2;
    else if (d >= 10) u.deathS = (u.deathS ?? 0) + 1;
    else u.deathF = (u.deathF ?? 0) + 1;
    setRoll(cb, { d20: d, total: d, label: `Salvación contra muerte (${u.name})`, ok: d >= 10 });
    if (u.hp <= 0) say(cb, `${u.name}: salvación contra muerte ${d} (éxitos ${u.deathS ?? 0}, fallos ${u.deathF ?? 0}).`, 'info');
    if ((u.deathF ?? 0) >= 3) kill(cb, u);
    else if ((u.deathS ?? 0) >= 3) { u.stable = true; say(cb, `${u.name} se estabiliza.`, 'info'); }
  }
}

/** ¿Le toca a alguien que no decide el jugador? (enemigos, caídos, dormidos) */
export const autoTurn = (cb: Combat) => {
  const u = current(cb);
  return u.side === 'enemy' || !conscious(u) || !!u.paralyzed;
};

export function endTurn(g: Game, cb: Combat) {
  const u = current(cb);
  if (u.side === 'enemy' && isBoss(u) && conscious(u)) bossWarn(g, cb, u);
  if (u.mon === HYDRA && conscious(u)) hydraGrow(cb, u);
  if (u.stoning && conscious(u)) stoneSave(g, cb, u);
  // Envenenado por Rayo nauseabundo: termina al final del siguiente turno de quien lo lanzó.
  for (const x of cb.units) if (x.poisoned && x.poisonBy === u.key && x.poisonTurn !== cb.turn) { Object.assign(x, { poisoned: false, poisonBy: undefined }); say(cb, `${x.name} ya no está envenenado.`, 'info'); }
  if (u.paralyzed && conscious(u)) {
    if (saveRoll(g, cb, u, 'con', 10, 'Constitución')) { u.paralyzed = false; say(cb, `${u.name} ya puede moverse.`, 'info'); }
  }
  if (checkEnd(g, cb)) return;
  for (let i = 0; i < cb.order.length + 1; i++) {
    cb.turn++;
    if (cb.turn >= cb.order.length) {
      cb.turn = 0;
      cb.round++;
      goalCheck(cb, true, g);
      // Si con el objetivo fallado huye el último enemigo, el combate acaba aquí.
      if (checkEnd(g, cb)) return;
      reinforce(g, cb);
      pieceRound(g, cb);
      waveRound(g, cb);
      if (checkEnd(g, cb)) return;
    }
    const n = current(cb);
    if (alive(n)) break;
  }
  startTurn(g, cb);
}

function reinforce(g: Game, cb: Combat) {
  if (cb.round >= 2) arriveBehind(g, cb);
  bossRound(g, cb);
  shriekCall(g, cb);
  // El ruido: al asalto 4 se oyen pasos; al 5 (o tras un estruendo) llega el grupo vecino.
  if (cb.neighbor && !cb.reinforced) {
    if (cb.round === 4 && !cb.noise) { cb.noiseWarned = true; say(cb, 'Se oyen pasos cerca: si el combate sigue, llegarán más.', 'big'); }
    if (cb.round >= 5 || cb.noise) { cb.pending = [cb.neighbor]; cb.neighbor = undefined; }
  }
  for (const id of [...cb.pending]) {
    if (cb.reinforced) break;
    if (g.done.includes(id)) { cb.pending = cb.pending.filter(x => x !== id); continue; }
    const before = cb.units.length;
    if (addEncounter(g, cb, id, false)) {
      cb.pending = cb.pending.filter(x => x !== id);
      cb.reinforced = true;
      const added = cb.units.slice(before);
      for (const u of added) {
        u.init = die(g.rng, 20) + MONSTERS[u.mon!].dexMod;
        cb.order.push(u.key);
      }
      if (added.length) say(cb, `¡Llegan refuerzos: ${added.map(u => u.name).join(', ')}!`, 'big');
    }
  }
}

export function checkEnd(g: Game, cb: Combat): boolean {
  if (cb.result) return true;
  goalCheck(cb);
  ledgeClear(cb);
  if (!cb.units.some(u => u.side === 'enemy' && conscious(u) && !isPiece(u)) && cb.behind?.length) arriveBehind(g, cb);
  if (!cb.units.some(u => u.side === 'enemy' && conscious(u) && !isPiece(u))) { finish(g, cb, 'win'); return true; }
  if (!cb.units.some(u => u.side === 'party' && conscious(u))) { finish(g, cb, 'lose'); return true; }
  return false;
}

function syncParty(g: Game, cb: Combat) {
  for (const u of cb.units) if (u.side === 'party') {
    const c = charOf(g, u);
    Object.assign(c, { hp: Math.max(0, u.hp), dead: !!u.dead, deathS: u.deathS ?? 0, deathF: u.deathF ?? 0, stable: !!u.stable, row: u.row });
    if (u.petrified) c.petrified = true;
    if (u.cursed) c.cursed = true;
  }
}

/** Modo desarrollador: da el combate por ganado. */
export function devWin(g: Game, cb: Combat) {
  if (!cb.result) finish(g, cb, 'win');
}

/** Suma una hazaña al personaje del grupo que la hace. */
function hecho(cb: Combat, u: Unit | undefined, k: keyof Hechos, n = 1) {
  if (!u || u.side !== 'party' || !u.charId || n <= 0) return;
  const h = ((cb.hechos ??= {})[u.charId] ??= { dmg: 0, kills: 0, crits: 0, heal: 0, saves: 0 });
  h[k] += n;
}

function finish(g: Game, cb: Combat, result: 'win' | 'lose' | 'fled') {
  const lastEvent = [...cb.log].reverse().find(l => l.c === 'big' || /huye|se rinde|se desvanece|cae /.test(l.t))?.t;
  cb.result = result;
  // Las hazañas del combate pasan al resumen de la aventura.
  const sumAdv = (g.hechos ??= {})[advOf(g.zone)] ??= {};
  for (const [id, h] of Object.entries(cb.hechos ?? {})) {
    const a = (sumAdv[id] ??= { dmg: 0, kills: 0, crits: 0, heal: 0, saves: 0 });
    for (const k of Object.keys(h) as (keyof Hechos)[]) a[k] += h[k];
  }
  syncParty(g, cb);
  // La poción de fuerza de gigante dura el combate.
  for (const c of g.party) c.giantStr = undefined;
  const msgs: string[] = [];
  const fledFoes = cb.units.filter(u => u.side === 'enemy' && u.fled).length;
  if (result === 'win') {
    const why = fledFoes === 1 && cb.units.filter(u => u.side === 'enemy' && u.dead).length === 0 ? 'El enemigo huyó.'
      : fledFoes === 1 ? 'El último enemigo huyó.' : fledFoes > 1 ? 'Los enemigos que quedaban huyeron.' : 'Todos los enemigos han caído.';
    msgs.push(why);
    cb.endLine = lastEvent?.replace(/[.!¡]+$/g, '') ?? why;
    const open = cb.goal?.status === 'open' ? cb.goal.g : undefined;
    const intact = open?.kind === 'piece' && open.piece?.fx.repeat && !!livePiece(cb);
    if (open) goalDone(cb, !intact && (['noflee', 'nodown', 'nosplit', 'noshriek', 'nostone', 'guard', 'piece'].includes(open.kind) || (open.kind === 'win' && cb.round < (open.by ?? 99))));
    let xp = cb.bonusXp ?? 0, gold = 0;
    // PX del SRD de los encuentros tal como están diseñados: llenan la barra con la proporción de la aventura (xpRatio).
    let srdXp = cb.bonusXp ?? 0;
    for (const id of cb.encounters) {
      const e = encounterById(id)!;
      srdXp += e.xp_total;
      // Los jefes siempre conceden su recompensa completa: Vharzûl y
      // el Corazón tienen PX=0 en MONSTERS y antes podían dar 0 PX
      // si sus acompañantes se reducían por el tamaño del grupo.
      const xpOf = (list: any[]) => list.reduce((n, x) => n + (MONSTERS[x.srd_creature]?.xp ?? 0) * x.count, 0);
      xp += id === bossEncounter(g.zone)
        ? e.xp_total
        : Math.round(e.xp_total * (xpOf(enemiesOf(g, id)) / Math.max(1, xpOf(e.enemies))));
      gold += e.gold_drop;
      g.done.push(id);
      // Quién cayó aquí (para el mapa): solo los que cayeron en este combate o en uno anterior; los que huyeron o no salieron no cuentan.
      const fell: Record<string, number> = {};
      let n = 0;
      for (const en of enemiesOf(g, id)) for (let i = 0; i < en.count; i++, n++) {
        const u = cb.units.find(x => x.key === `e_${id}_${n}`);
        if (u ? u.dead : (g.enemyHp[id]?.[n] ?? 1) <= 0) fell[en.name] = (fell[en.name] ?? 0) + 1;
      }
      g.fallen = { ...g.fallen, [id]: fell };
      // Las espadas van donde se luchó, no en la casilla de la que salió el grupo (el autor 2026-11-25).
      g.wonAt = { ...g.wonAt, [id]: `${g.pos[0]},${g.pos[1]}` };
      delete g.enemyHp[id];
    }
    const drops = cb.units.filter(u => u.side === 'enemy' && u.dead && u.drop).map(u => u.drop!);
    cb.loot = [...drops];
    // Guardián de la zona vencido: se elige una recompensa entre tres, una vez por zona.
    const guard = zoneGuardian(advOf(g.zone), g.zone);
    if (guard && cb.encounters.includes(guard) && !g.rewarded?.includes(g.zone)) cb.choice = rewardChoices(advOf(g.zone), () => rand(g.rng));
    // Como en el SRD, los caídos no se levantan solos ni se estabilizan al acabar el combate: en el mapa siguen
    // tirando salvaciones hasta que alguien los estabilice o los cure (el autor 2026-11-25; ver muerte.ts).
    // Héroe solo: tras cada victoria recupera el aliento (ajuste de equilibrio de la zona 1).
    g.gold += gold;
    const alive0 = g.party.filter(c => !c.dead).length;
    const adv = ADVS[advOf(g.zone)];
    xp = Math.round(xp * (adv.xpScale ?? 1));
    // Cada personaje gana los PX del SRD por la proporción de la aventura (con lo hecho en combate se reparten distinto).
    const each = Math.round(srdXp * xpRatio(adv.id));
    tally(g, { kills: cb.units.filter(u => u.side === 'enemy' && u.dead).length, gold, xp: each });
    const spare = { xp: 0 };
    msgs.push(...gainXp(g.party, each * alive0, adv.level, spare, cb.deeds, levelWait(g.zone)));
    // Con el nivel ya al tope, la experiencia de más se convierte en botín (1 mo por cada 10 PX) para que explorar compense.
    // El oro se cuenta como antes de la proporción (los PX de siempre por xpScale), para no cambiar la economía.
    const extra = Math.floor((spare.xp * (alive0 && each ? xp / (each * alive0) : 0)) / 10);
    if (extra) { g.gold += extra; msgs.push(`Lo que ya no os hace subir de nivel se queda en botín: ${extra} monedas de oro.`); }
    // Astucia mágica (brujo de nivel 2): tras el combate, un rito de un minuto devuelve la mitad de los espacios de pacto.
    for (const c of g.party.filter(x => !x.dead && x.hp > 0 && x.cls === 'warlock' && x.level >= 2 && !x.cunning)) {
      const full = slotsAt(c.cls, c.level), max = full[0] + full[1] + full[2];
      const back = Math.min(Math.ceil(max / 2), max - slotsLeft(c));
      if (back <= 0) continue;
      c.cunning = true;
      c.slots = full.map(n => (n ? slotsLeft(c) + back : 0)) as Char['slots'];
      msgs.push(`${c.name} usa Astucia mágica: recupera ${back} espacio${back > 1 ? 's' : ''} de pacto.`);
    }
    if (gold) msgs.push(`Botín: ${gold} monedas de oro.`);
    const mark = lootMark(g);
    if (mark) msgs.push(mark);
    const got = new Map<string, number>();
    const floor: string[] = [];
    for (const d of drops) {
      const holder = g.party.find(c => !c.dead && c.items.length < MAX_ITEMS);
      if (holder) { holder.items.push(newItem(d)); const k = `${holder.name}|${d}`; got.set(k, (got.get(k) ?? 0) + 1); }
      else { const k = dropKey(g); g.drops = { ...g.drops, [k]: [...(g.drops?.[k] ?? []), newItem(d)] }; floor.push(ITEMS[d].name); }
    }
    for (const [k, n] of got) { const [who, d] = k.split('|'); msgs.push(`${who} recoge: ${ITEMS[d].name}${n > 1 ? ` x${n}` : ''}.`); }
    // Objetivo opcional: se apunta y, si se cumplió, su premio.
    if (cb.goal) {
      const G = cb.goal.g;
      g.goals = { ...g.goals, [G.enc]: cb.goal.status === 'ok' ? 'ok' : 'fail' };
      if (cb.goal.status === 'ok') {
        msgs.push(`Objetivo cumplido. ${G.ok}`);
        g.gold += G.gold;
        for (const d of G.items) {
          const holder = g.party.find(c => !c.dead && c.items.length < MAX_ITEMS);
          if (holder) { holder.items.push(newItem(d)); msgs.push(`${holder.name} recoge: ${ITEMS[d].name}.`); }
          cb.loot.push(d);
        }
        if (G.gold) msgs.push(`Premio: ${G.gold} monedas de oro.`);
      } else msgs.push(`Objetivo fallado: ${G.text.replace(/\.$/, '')}.`);
      // Lo que cambia más adelante en la aventura por haberlo cumplido o fallado.
      const effect = cb.goal.status === 'ok' ? G.okFx : G.failFx;
      if (effect) msgs.push(...applyEffect(g, effect).lines);
    }
    if (floor.length) msgs.push(`No cabe en las mochilas y queda en el suelo: ${floor.join(', ')}.`);
  } else if (result === 'fled') {
    for (const id of cb.encounters) {
      g.enemyHp[id] = [];
      let n = 0;
      for (const en of enemiesOf(g, id)) for (let i = 0; i < en.count; i++, n++) {
        const u = cb.units.find(x => x.key === `e_${id}_${n}`);
        g.enemyHp[id][n] = u ? (u.dead || u.fled ? 0 : u.hp) : MONSTERS[en.srd_creature]?.hp ?? 0;
      }
      if (!g.fled.includes(id)) g.fled.push(id);
    }
    msgs.push('El grupo huye y retrocede una casilla.');
    cb.endLine = 'El grupo huye';
  } else { msgs.push('Todo el grupo ha caído.'); cb.endLine = 'Todo el grupo ha caído'; }
  cb.summary = msgs;
  g.log.push(...msgs);
  msgs.forEach(m => say(cb, m, 'big'));
}

// ---------- Acciones del jugador ----------

export type Target = 'enemy-melee' | 'enemy' | 'ally' | 'ally-down' | 'none';
export interface Action {
  id: string; label: string; cost: 'action' | 'bonus' | 'move' | 'free'; target: Target; detail?: string;
  /** Cura: solo se ofrece a quien le falta vida. */
  heal?: boolean;
  /** Correr (el autor 2026-12-01): además del movimiento gasta la acción, o la adicional con la Acción astuta del pícaro. */
  dash?: boolean;
  /** Si no sirve de nada ahora: el motivo (el botón sale apagado y lo explica). */
  off?: string;
}

/** Bendecir alcanza a tres aliados como mucho; con más en pie, el jugador los elige. */
export const BLESS_MAX = 3;
export const HEALS = ['cure', 'healing_word', 'spark', 'lay', 'mass_heal'];
const isHeal = (c: Char, a: Action) => HEALS.includes(a.id) || !!a.heal;
/** Aliados a los que les falta vida (también los caídos que aún no han muerto). */
const hurt = (cb: Combat) => cb.units.filter(u => u.side === 'party' && alive(u) && u.hp < u.maxHp);
/** Malheridos para Preservar vida: por debajo de la mitad de sus PG. */
const preservable = (cb: Combat) => cb.units.filter(u => u.side === 'party' && alive(u) && Math.max(0, u.hp) < Math.floor(u.maxHp / 2));

/** Motivo por el que una acción no tendría ningún efecto ahora mismo. */
function uselessWhy(g: Game, cb: Combat, a: Action): string | undefined {
  const u = current(cb);
  const c = charOf(g, u);
  if (isHeal(c, a) && !hurt(cb).length) return 'No es necesario: todos tenéis los PG al máximo.';
  if (a.id === 'second_wind' && u.hp >= u.maxHp) return 'No es necesario: tienes los PG al máximo.';
  if (a.id === 'bless' && cb.units.filter(x => x.side === 'party' && alive(x)).every(x => x.bless)) return 'No es necesario: el grupo ya está bendecido.';
  if (a.id === 'hide' && u.hidden) return 'No es necesario: ya estás escondido.';
  // Con humo denso, todo el campo es zona muy oscura: cualquiera se esconde desde donde esté.
  if (a.id === 'hide' && cb.terrain !== 'smoke' && u.row !== 'back') return 'Solo puedes esconderte desde la retaguardia.';
  if (SIGHT.includes(a.id) && !targetsFor(cb, a).length) return 'El humo no os deja ver a ningún enemigo.';
  if (a.id === 'hide' && cb.terrain !== 'smoke' && !covered(cb, u)) return 'No hay nadie en la vanguardia: estás a la vista de todos.';
  if (a.id === 'help' && !cb.units.some(x => x.side === 'party' && x !== u && conscious(x))) return 'No hay ningún aliado que pueda aprovechar la ayuda.';
  // Ir atrás se permite aunque la vanguardia quede vacía (el autor 2026-11-10): sin nadie delante, te alcanzan igual.
  if (a.detail === 'resiste veneno' && cb.units.filter(x => x.side === 'party' && alive(x)).every(x => x.resPoison)) return 'No es necesario: todos resistís ya el veneno.';
  if (a.detail === COLD && cb.units.filter(x => x.side === 'party' && alive(x)).every(x => coldProof(g, x))) return 'No es necesario: todos resistís ya el frío.';
  if (a.detail === CURE && !targetsFor(cb, a).length) return 'No es necesario: nadie está envenenado.';
  if (a.detail === ELIXIR && !targetsFor(cb, a).length) return 'No es necesario: nadie está envenenado ni paralizado.';
  if (a.id.startsWith('dust:') && cb.units.filter(x => x.side === 'party' && conscious(x)).every(x => x.invisible)) return 'No es necesario: ya sois invisibles.';
  if (a.target !== 'none' && !targetsFor(cb, a).length) {
    if (a.target === 'enemy-melee' && u.ledge) return 'Desde la cornisa solo alcanzas cuerpo a cuerpo a quien también esté arriba.';
    return a.target === 'enemy-melee' && u.row !== 'front' ? 'Desde la retaguardia no alcanzas cuerpo a cuerpo: pasa delante primero.' : 'No hay ningún objetivo a tu alcance.';
  }
  return undefined;
}

/**
 * Qué supone cada movimiento, en pocas palabras, para enseñarlo al pulsar MOVER (el autor 2026-12-01):
 * coste, probabilidad de la prueba, lo que se gana y se arriesga allí, y si provoca un ataque de oportunidad.
 */
export function moveInfo(g: Game, cb: Combat, a: Action): string {
  const u = current(cb);
  const c = charOf(g, u);
  const [k, arg] = a.id.split(':');
  const cost = a.dash ? `movimiento + ${bonusDash(c, cb) ? `adicional${adrenalineDash(c, cb) ? ', Descarga de adrenalina' : ''}` : 'acción'} (Correr)` : 'movimiento';
  const where = k === 'row' ? (u.row === 'front' ? 'back' : 'front') : k === 'flank' ? (arg ? 'flank' : 'front') : u.ledge ? u.row : 'ledge';
  // Quien dispara sabe antes de ir que, con un enemigo al lado, lo hará con desventaja (el autor 2026-12-02).
  const shoots = weapons(c).some(w => ITEMS[w.id].weapon!.ranged) || ['wizard', 'warlock'].includes(c.cls);
  const close = shoots ? '; disparar, con desventaja' : '';
  const what = {
    front: `cuerpo a cuerpo con su vanguardia; cubres a los de detrás${close}`,
    back: 'a salvo cuerpo a cuerpo si alguien aguanta delante',
    flank: `solo te alcanzan los del extremo; +2 con un aliado delante${close}${cb.units.some(x => x !== u && x.side === 'party' && x.flank && conscious(x) && flankSideOf(cb, x) === arg) ? '' : '; solo, ventaja cuerpo a cuerpo contra ti'}`,
    ledge: `Atletismo ${climbPct(c, cb, u)} %; +2 CA y +2 a distancia; sin cuerpo a cuerpo`,
  }[where];
  const foe = !u.disengaged ? oppFoe(cb, u) : undefined;
  return [cost, foe ? '⚠ ataque de oportunidad' : '', what].filter(Boolean).join(' · ');
}

/** ¿Le queda al personaje algo útil que hacer (cambiar de fila también cuenta)? Si no, su turno acaba solo. */
// Ir atrás no cuenta: si es lo único que queda, el turno acaba solo.
export const hasUseful = (g: Game, cb: Combat) => actionsFor(g, cb).some(a => !a.off && !a.id.startsWith('flank') && a.id !== 'ledge' && a.id !== 'disengage:bonus' && a.id !== 'die' && !(a.id === 'row' && current(cb).row === 'front'));

export function actionsFor(g: Game, cb: Combat): Action[] {
  const u = current(cb);
  if (u.side !== 'party' || !conscious(u)) return [];
  const c = charOf(g, u);
  const A: Action[] = [];
  const slots = slotsLeft(c);
  for (const w of weapons(c)) {
    const def = ITEMS[w.id];
    const s = weaponStat(c, w.id);
    const m = masteryOf(c, w.id);
    A.push({ id: `atk:${w.id}`, label: def.name, cost: 'action', target: def.weapon!.ranged ? 'enemy' : 'enemy-melee', detail: `+${s.toHit} · ${def.weapon!.dice}${s.dmgBonus >= 0 ? '+' : ''}${s.dmgBonus}${m ? ` · ${MASTERY_NAME[m]}` : ''}` });
    // Poción de velocidad: la acción de más solo sirve para un ataque (SRD 5.2.1, Acelerar).
    if (u.haste && cb.acted && !cb.hasteUsed) A.push({ id: `haste:${w.id}`, label: `${def.name} (velocidad)`, cost: 'free', target: def.weapon!.ranged ? 'enemy' : 'enemy-melee', detail: 'un ataque más' });
  }
  if (c.cls === 'cleric') {
    A.push({ id: 'sacred_flame', label: 'Llama sagrada', cost: 'action', target: 'enemy', detail: `DES CD ${spellDc(c)} · ${c.level >= 5 ? '2d8' : '1d8'}` });
    if (slotsLeft(c) > 0) {
      A.push({ id: 'cure', label: 'Curar heridas', cost: 'action', target: 'ally', detail: '2d8+SAB' });
      A.push({ id: 'healing_word', label: 'Palabra de curación', cost: 'bonus', target: 'ally', detail: '2d4+SAB' });
      A.push({ id: 'guiding_bolt', label: 'Saeta guía', cost: 'action', target: 'enemy', detail: '4d6' });
      A.push({ id: 'bless', label: 'Bendecir', cost: 'action', target: 'none', detail: '+1d4 a 3 aliados' });
    }
    if (c.level >= 2 && c.channel > 0 && cb.units.some(x => x.side === 'enemy' && conscious(x) && x.mon && MONSTERS[x.mon].ai === 'undead' && !isBoss(x) && !x.turned))
      A.push({ id: 'turn_undead', label: 'Expulsar muertos vivientes', cost: 'action', target: 'none', detail: `SAB CD ${spellDc(c)} (${c.channel})` });
    if (c.level >= 2 && c.channel > 0) A.push({ id: 'spark', label: 'Chispa divina', cost: 'action', target: 'ally', detail: `cura 1d8+SAB (${c.channel})` });
    if (c.level >= 3 && c.channel > 0) A.push({ id: 'preserve', label: 'Preservar vida', cost: 'action', target: 'none', heal: true, detail: `${5 * c.level} PG entre los malheridos (${c.channel})`,
      ...(!preservable(cb).length ? { off: 'Nadie está por debajo de la mitad de sus PG.' } : {}) });
    if (c.level >= 3 && (u.spiritual || c.slots[1] > 0)) A.push({ id: 'spiritual', label: 'Arma espiritual', cost: 'bonus', target: 'enemy', detail: '1d8+SAB' });
    if (c.level >= 5 && (c.slots[2] ?? 0) > 0) A.push({ id: 'mass_heal', label: 'Curación en masa', cost: 'bonus', target: 'none', detail: 'todo el grupo 2d4+SAB' });
  }
  if (c.cls === 'wizard') {
    A.push({ id: 'fire_bolt', label: 'Descarga de fuego', cost: 'action', target: 'enemy', detail: c.level >= 5 ? '2d10' : '1d10' });
    A.push({ id: 'ray_frost', label: 'Rayo de escarcha', cost: 'action', target: 'enemy', detail: c.level >= 5 ? '2d8' : '1d8' });
    if (slotsLeft(c) > 0) {
      A.push({ id: 'magic_missile', label: 'Proyectil mágico', cost: 'action', target: 'enemy', detail: '3×(1d4+1)' });
      A.push({ id: 'burning_hands', label: 'Manos ardientes', cost: 'action', target: 'none', detail: 'fila delantera 3d6' });
      A.push({ id: 'sleep', label: 'Dormir', cost: 'action', target: 'enemy', detail: 'una fila, SAB' });
    }
    if (c.level >= 3 && c.slots[1] > 0) A.push({ id: 'scorching', label: 'Rayo abrasador', cost: 'action', target: 'enemy', detail: '3×2d6' });
    if (c.level >= 5 && (c.slots[2] ?? 0) > 0) A.push({ id: 'fireball', label: 'Bola de fuego', cost: 'action', target: 'enemy', detail: 'una fila 8d6' });
  }
  if (c.cls === 'warlock') {
    const lvl = pactLevel(c);
    A.push({ id: 'eldritch', label: 'Descarga sobrenatural', cost: 'action', target: 'enemy', detail: `${c.level >= 5 ? '2×' : ''}1d10${c.level >= 2 ? `+${abilMod(c, 'cha')}` : ''} fuerza` });
    if (u.concentration === 'hex' && !u.hex) A.push({ id: 'hex_move', label: 'Mover Maleficio', cost: 'bonus', target: 'enemy', detail: 'Sin gastar conjuro' });
    else if (slots > 0) A.push({ id: 'hex', label: 'Maleficio', cost: 'bonus', target: 'enemy', detail: '+1d6 necrótico al impactar' });
    if (c.level >= 3 && slots > 0) {
      A.push({ id: 'burning_hands', label: 'Manos ardientes', cost: 'action', target: 'none', detail: `fila delantera ${lvl + 2}d6` });
      A.push({ id: 'scorching', label: 'Rayo abrasador', cost: 'action', target: 'enemy', detail: `${lvl + 1}×2d6` });
    }
    if (c.level >= 5 && slots > 0) A.push({ id: 'fireball', label: 'Bola de fuego', cost: 'action', target: 'enemy', detail: 'una fila 8d6' });
  }
  // Rasgos de especie: Ataque de aliento del dracónido y Descarga de fuego del tiefling (el mago ya la tiene).
  if (c.species === 'dragonborn' && (c.racial ?? 0) > 0) A.push({ id: 'breath', label: 'Ataque de aliento', cost: 'action', target: 'enemy', detail: `una fila ${c.level >= 5 ? '2d10' : '1d10'} ${draconic(c).type} (${c.racial})` });
  if (c.species === 'tiefling' && c.cls !== 'wizard') A.push({ id: 'infernal_bolt', label: 'Descarga de fuego', cost: 'action', target: 'enemy', detail: c.level >= 5 ? '2d10' : '1d10' });
  if (c.species === 'orc' && (c.racial ?? 0) > 0) A.push({ id: 'adrenaline', label: 'Descarga de adrenalina', cost: 'bonus', target: 'none', detail: `+${prof(c.level)} PG temporales (${c.racial})` });
  if (c.cls === 'barbarian' && c.level >= 2 && !cb.acted && !u.reckless) A.push({ id: 'reckless', label: 'Ataque temerario', cost: 'free', target: 'none', detail: 'ventaja, y contra ti' });
  if (c.cls === 'barbarian' && c.channel > 0 && !u.rage) A.push({ id: 'rage', label: 'Furia', cost: 'bonus', target: 'none', detail: `+2 daño, resiste golpes (${c.channel})` });
  if (c.cls === 'fighter') {
    if (c.secondWind > 0) A.push({ id: 'second_wind', label: 'Tomar aliento', cost: 'bonus', target: 'none', detail: `1d10+${c.level} (${c.secondWind})` });
    if (c.level >= 2 && c.actionSurge > 0 && cb.acted) A.push({ id: 'surge', label: 'Oleada de acción', cost: 'free', target: 'none', detail: 'otra acción' });
  }
  if (c.cls === 'rogue' && c.level >= 3 && !cb.moved && !u.steady) A.push({ id: 'steady', label: 'Puntería firme', cost: 'bonus', target: 'none', detail: 'ventaja, sin moverte' });
  if (c.cls === 'rogue' && c.level >= 5 && !cb.acted && !u.trip) A.push({ id: 'trip', label: 'Golpe astuto', cost: 'free', target: 'none', detail: 'furtivo −1d6: derribar' });
  // Esconderse (SRD 5.2.1): cualquiera, con la acción; el pícaro de nivel 2, con la adicional (Acción astuta).
  A.push({ id: 'hide', label: 'Esconderse', cost: cunning(c) ? 'bonus' : 'action', target: 'none', detail: 'Sigilo CD 15' });
  if (c.cls === 'ranger') {
    if (u.concentration === 'mark' && !u.mark) A.push({ id: 'mark_move', label: 'Mover Marca del cazador', cost: 'bonus', target: 'enemy', detail: 'Sin gastar conjuro' });
    else if (c.channel > 0 || slots > 0) A.push({ id: 'mark', label: 'Marca del cazador', cost: 'bonus', target: 'enemy', detail: `+1d6 al impactar${c.channel > 0 ? ` (${c.channel} gratis)` : ''}` });
    if (slots > 0) A.push({ id: 'cure', label: 'Curar heridas', cost: 'action', target: 'ally', detail: '2d8+SAB' });
  }
  if (c.cls === 'paladin') {
    if (divinityLeft(c) > 0 && !u.sacred && !cb.acted && weapons(c).some(w => !ITEMS[w.id].weapon?.ranged))
      A.push({ id: 'sacred', label: 'Arma sagrada', cost: 'free', target: 'none', detail: `+${Math.max(1, abilMod(c, 'cha'))} al ataque cuerpo a cuerpo (${divinityLeft(c)})` });
    if (c.channel > 0) A.push({ id: 'lay', label: 'Imposición de manos', cost: 'bonus', target: 'ally', detail: `reserva ${c.channel} PG` });
    if (slots > 0) {
      if (cb.smiteHit?.attacker === u.key && cb.units.some(x => x.key === cb.smiteHit!.target && alive(x)))
        A.push({ id: 'smite', label: 'Castigo divino', cost: 'bonus', target: 'none', detail: '+2d8 radiante al último impacto' });
      A.push({ id: 'bless', label: 'Bendecir', cost: 'action', target: 'none', detail: '+1d4 a 3 aliados' });
      A.push({ id: 'cure', label: 'Curar heridas', cost: 'action', target: 'ally', detail: '2d8+CAR' });
    }
  }
  // Un solo botón por objeto repetido: «Poción de curación ×2».
  const seen = new Set<string>();
  // Manos rápidas (ladrón de nivel 3): lanzar, esparcir o usar una varita con la acción adicional.
  const fast: Action['cost'] = thief(c) ? 'bonus' : 'action';
  for (const it of c.items) {
    const d = ITEMS[it.id];
    if ((d.kind === 'potion' || d.kind === 'throw') && seen.has(it.id)) continue;
    seen.add(it.id);
    const n = c.items.filter(x => x.id === it.id).length;
    const short = SHORT[it.id] ?? d.name;
    const name = n > 1 ? `${short} ×${n}` : short;
    if (d.kind === 'potion' && (d.heal || d.resistPoison || d.curePoison || d.resistCold)) A.push({ id: `potion:${it.uid}`, label: name, cost: 'bonus', target: 'ally', detail: d.heal ?? (d.curePoison ? CURE : d.resistCold ? COLD : 'resiste veneno'), heal: !!d.heal || undefined });
    if (d.kind === 'potion' && (d.resist || (d.effect && d.effect !== 'vanish'))) A.push({ id: `potion:${it.uid}`, label: name, cost: 'bonus', target: 'ally', detail: d.resist ? `resiste ${d.resist}` : EFFECT[d.effect!] });
    if (d.effect === 'vanish') A.push({ id: `dust:${it.uid}`, label: name, cost: fast, target: 'none', detail: 'el grupo, invisible' });
    // El agua bendita solo sale si hay algún no muerto en pie.
    if (d.kind === 'throw' && d.thrown?.undeadOnly && !cb.units.some(x => x.side === 'enemy' && alive(x) && MONSTERS[x.mon!]?.ai === 'undead')) continue;
    if (d.kind === 'throw') A.push({ id: `throw:${it.uid}`, label: name, cost: fast, target: 'enemy', detail: d.thrown!.dice ?? (d.thrown!.oil ? 'empapa: +5 de fuego' : 'apresa') });
    if (d.web && (it.charges ?? 0) > 0 && CLASSES[c.cls].spell) A.push({ id: `web:${it.uid}`, label: 'Varita de telarañas', cost: 'action', target: 'enemy', detail: `una fila · ${it.charges} cargas` });
    if (d.kind === 'wand' && !d.web && (it.charges ?? 0) > 0) A.push({ id: `wand:${it.uid}`, label: 'Varita', cost: fast, target: 'enemy', detail: `${it.charges} cargas` });
    if (d.kind === 'scroll' && d.spell && d.scrollFor?.includes(c.cls)) A.push({ id: `scroll:${it.uid}`, label: name, cost: 'action', ...SCROLL[d.spell], heal: d.spell === 'cure' || undefined });
    if (d.kind === 'scroll' && !d.spell && c.cls === 'wizard') A.push({ id: `scroll:${it.uid}`, label: 'Pergamino de escudo', cost: 'action', target: 'none', detail: '+5 CA' });
  }
  // El arpón de Calixta (quinta aventura): con su tridente y su red arrastra a la vanguardia a un enemigo de la retaguardia.
  if (c.id === 'calixta' && c.items.some(i => i.id === 'trident') && c.items.some(i => i.id === 'net'))
    A.push({ id: 'harpoon', label: 'Arpón', cost: 'action', target: 'enemy', detail: 'arrastra a la vanguardia',
      off: !harpoonable(cb).length ? 'No hay nadie en la retaguardia enemiga a quien arrastrar.' : !rowSpace(cb, 'enemy', 'front') ? 'No cabe nadie más en la vanguardia enemiga.' : undefined });
  A.push({ id: 'help', label: 'Ayudar', cost: 'action', target: 'enemy-melee', detail: 'ventaja a un aliado' });
  // Agarrar (SRD 5.2.1, golpe sin armas): el agarrado no cambia de fila ni huye hasta que se suelte.
  A.push({ id: 'grapple', label: 'Agarrar', cost: 'action', target: 'enemy-melee', detail: `FUE o DES CD ${grappleDc(c)}` });
  // Destrabarse: salir de la vanguardia este turno sin ataques de oportunidad.
  if (oppFoe(cb, u)) A.push({ id: 'disengage', label: 'Destrabarse', cost: 'action', target: 'none', detail: 'cambiar de zona sin ataque de oportunidad' });
  // Acción astuta del pícaro (SRD 5.2.1, nivel 2): Destrabarse con la acción adicional.
  if (cunning(c) && oppFoe(cb, u) && !u.disengaged) A.push({ id: 'disengage:bonus', label: 'Destrabarse (Acción astuta)', cost: 'bonus', target: 'none', detail: 'cambiar de zona sin ataque de oportunidad' });
  // Proteger (el autor 2026-12-01): desde la vanguardia, con la acción y guardando la reacción, a un aliado de la retaguardia.
  if (inRow(u) && u.row === 'front' && canReact(cb, u) && protectable(cb, u).length)
    A.push({ id: 'protect', label: 'Proteger', cost: 'action', target: 'ally', detail: 'desventaja al primer ataque contra él' });
  // Poner a salvo a un caído de la vanguardia: acción y movimiento.
  if (u.row === 'front' && !cb.moved && cb.units.some(x => x.side === 'party' && x !== u && alive(x) && x.hp <= 0 && x.row === 'front'))
    A.push({ id: 'rescue', label: 'Poner a salvo', cost: 'action', target: 'ally-down', detail: 'llevar a un caído a la retaguardia' });
  // Vigilar a un aliado: si le atacan, disparas con tu reacción (Preparar del SRD con un solo disparador).
  // Con arma cuerpo a cuerpo solo llega a quien tenga al lado; con arco o ballesta, a cualquiera.
  const guardW = weapons(c).find(w => ITEMS[w.id].weapon?.ranged) ?? weapons(c)[0];
  if (guardW) A.push({ id: `watch:${guardW.id}`, label: 'Vigilar', cost: 'action', target: 'ally', detail: 'ataca a quien le ataque' });
  A.push({ id: 'dodge', label: 'Esquivar', cost: 'action', target: 'none' });
  // Zonas libres (el autor 2026-11-30): el flanco, desde la vanguardia, y la cornisa, desde cualquier fila. Desde allí se vuelve.
  if (u.flank) A.push({ id: 'flank', label: 'Volver a la vanguardia', cost: 'move', target: 'none', detail: `deja el flanco ${flankSideOf(cb, u) === 'left' ? 'izquierdo' : 'derecho'}` });
  else if (u.ledge) A.push({ id: 'ledge', label: 'Bajar de la cornisa', cost: 'move', target: 'none', detail: `vuelve a la ${u.row === 'front' ? 'vanguardia' : 'retaguardia'}` });
  else {
    if (ledgeOpen(cb)) A.push({ id: 'ledge', label: 'Trepar a la cornisa', cost: 'move', target: 'none', detail: `Atletismo CD ${ledgeDc(cb)} (${climbPct(c, cb, u)} %)`,
      ...(onLedge(cb, 'party').length >= LEDGE_CAP ? { off: `La cornisa está llena: caben ${LEDGE_CAP}.` } : {}) });
    // Dos flancos (el autor 2026-11-30): primero el de la pieza, si la hay.
    const pieceSide = cb.goal?.g.piece?.side ?? 'right';
    // Desde la retaguardia el flanco queda lejos: hay que Correr (el autor 2026-12-01).
    const dash = u.row === 'back';
    for (const sd of [pieceSide, pieceSide === 'left' ? 'right' : 'left'] as FlankSide[])
      A.push({ id: `flank:${sd}`, label: `Ir al flanco ${sd === 'left' ? 'izquierdo' : 'derecho'}`, cost: 'move', target: 'none', dash: dash || undefined,
        detail: `${livePiece(cb) && sd === pieceSide ? `junto a ${livePiece(cb)!.name}` : 'ataca de costado'}${dash ? ` · Correr: gasta ${adrenalineDash(c, cb) ? 'la adicional y un uso de Descarga de adrenalina' : bonusDash(c, cb) ? 'la acción adicional' : 'la acción'}` : ''}` });
    // Asustado por una momia de la vanguardia: no puede acercarse a ella.
    if (u.row === 'front' || fearOf(cb, u)?.row !== 'front') A.push({ id: 'row', label: u.row === 'front' ? 'Ir atrás' : 'Ir delante', cost: 'move', target: 'none' });
  }
  // Dado marcado bajo (el autor 2026-12-03): sin gastar nada, sobre un enemigo; su próxima tirada saca ese número.
  const low = lowMark(g);
  if (low !== undefined) A.push({ id: 'die', label: `Dado marcado (${low})`, cost: 'free', target: 'enemy', detail: `su próxima tirada será ${low}` });
  A.push({ id: 'flee', label: 'Huir', cost: 'action', target: 'none' });
  // Quita lo que ya no se puede pagar este turno.
  return A.filter(a => (a.cost === 'action' ? !cb.acted : a.cost === 'bonus' ? !cb.bonus : a.cost === 'move' ? !cb.moved : true))
    .filter(a => !a.dash || !cb.acted || bonusDash(c, cb))
    .filter(a => a.id !== 'row' || rowSpace(cb, 'party', u.row === 'front' ? 'back' : 'front'))
    .map(a => { const off = uselessWhy(g, cb, a); return off ? { ...a, off } : a; });
}

// El grupo cabe entero en una fila (hasta 4); los enemigos, 3 por fila como mucho. En una sala angosta, dos.
const rowSpace = (cb: Combat, s: Side, r: Row) => cb.units.filter(u => u.side === s && alive(u) && u.row === r && !u.flank && !u.ledge && !u.rear).length < (cb.terrain === 'narrow' ? 2 : s === 'enemy' ? MAX_ROW : MAX_ROW + 1);
/** Suelo resbaladizo: cambiar de fila pide una salvación de Destreza CD 10; quien la falla cae al suelo y no se mueve. */
function slip(g: Game, cb: Combat, u: Unit): boolean {
  if (cb.terrain !== 'slippery' || saveRoll(g, cb, u, 'dex', 10, 'Destreza')) return false;
  u.prone = true;
  say(cb, `${u.name} resbala y cae al suelo.`, 'big');
  return true;
}

const KEEP_INVISIBLE = ['dodge', 'help', 'die', 'row', 'flank', 'ledge', 'potion', 'dust', 'surge', 'second_wind', 'rage', 'hide', 'adrenaline'];
const CURE = 'cura el veneno';
const COLD = 'resiste el frío';
const ELIXIR = 'quita veneno y parálisis';
const EFFECT: Record<string, string> = {
  invuln: 'resiste todo el daño', climb: 'ventaja al trepar', haste: '+2 CA y un ataque más', heroism: '10 PG temporales y +1d4', growth: '+1d4 al daño con armas', giant: 'Fuerza 21', elixir: ELIXIR, poison: '+1d4 de veneno al golpear',
};
/** Objetivo y resumen de cada conjuro que se lanza con pergamino. */
const SCROLL: Record<string, { target: Target; detail: string }> = {
  cure: { target: 'ally', detail: '2d8 + mod.' }, bless: { target: 'none', detail: '+1d4 a 3 aliados' }, guiding_bolt: { target: 'enemy', detail: '4d6' },
  magic_missile: { target: 'enemy', detail: '3×(1d4+1)' }, sleep: { target: 'enemy', detail: 'una fila, SAB' }, burning_hands: { target: 'none', detail: 'fila delantera 3d6' },
};

/** A quién puede arrastrar el arpón: enemigos en la retaguardia, en tierra y de tamaño Grande o menor. */
const harpoonable = (cb: Combat) => cb.units.filter(x => x.side === 'enemy' && conscious(x) && x.row === 'back' && !x.flank && !x.ledge && !x.rear && !isPiece(x) && !HUGE.includes(x.mon ?? ''));

export function targetsFor(cb: Combat, a: Action): Unit[] {
  const u = current(cb);
  if (a.target === 'enemy-melee') return validTargets(cb, u, 'melee');
  if (a.id === 'protect') return protectable(cb, u);
  if (a.id === 'harpoon') return harpoonable(cb);
  if (a.id === 'die') return cb.units.filter(x => x.side === 'enemy' && conscious(x) && !isPiece(x) && x.doomed === undefined);
  if (a.target === 'enemy') {
    if (a.id === 'sleep') return validTargets(cb, u, 'ranged');
    const ts = validTargets(cb, u, 'ranged');
    return SIGHT.includes(a.id) ? ts.filter(x => !hazed(cb, u, x)) : ts;
  }
  if (a.detail === CURE) return cb.units.filter(x => x.side === 'party' && alive(x) && x.poisoned);
  // Las curaciones solo se ofrecen a quien le falta vida.
  if (a.detail === ELIXIR) return cb.units.filter(x => x.side === 'party' && alive(x) && (x.poisoned || x.paralyzed));
  if (a.target === 'ally' && (HEALS.includes(a.id) || a.heal)) return hurt(cb);
  if (a.id === 'rescue') return cb.units.filter(x => x.side === 'party' && x !== u && alive(x) && x.hp <= 0 && x.row === 'front' && !x.ledge && !x.flank);
  if (a.id.startsWith('watch:')) return cb.units.filter(x => x.side === 'party' && x !== u && conscious(x));
  if (a.target === 'ally' || a.target === 'ally-down') return validTargets(cb, u, 'ally');
  return [];
}

/** Previsión de una acción contra un objetivo: probabilidad aproximada de que salga bien y por qué. */
export interface Preview { pct: number; adv: number; why: string[]; /** Depende de la salvación del objetivo, no de una tirada de ataque. */ save?: boolean }

/**
 * Calcula, sin tirar ni gastar nada, lo fácil que es acertar con una acción a un objetivo. Usa las mismas reglas
 * que la tirada real (ventaja, cobertura, CA); no cuenta las reacciones del enemigo ni Bendecir.
 */
export function preview(g: Game, cb: Combat, a: Action, t: Unit): Preview | undefined {
  const u = current(cb);
  if (u.side !== 'party' || t.side !== 'enemy') return undefined;
  const c = charOf(g, u);
  const [kind, arg] = a.id.split(':');
  const m = MONSTERS[t.mon!];
  // Conjuros y objetos que piden salvación: la probabilidad de que el objetivo la falle.
  const saveOf: Record<string, [Ability, number]> = {
    sacred_flame: ['dex', spellDc(c)], fireball: ['dex', spellDc(c)], sleep: ['wis', spellDc(c)], breath: ['dex', speciesDc(c)],
    throw: ['dex', 8 + abilMod(c, 'dex') + 2], web: ['dex', 13], harpoon: ['dex', 8 + prof(c.level) + abilMod(c, 'dex')],
  };
  if (saveOf[kind]) {
    const [abil, dc] = saveOf[kind];
    const item = kind === 'throw' ? ITEMS[c.items.find(i => i.uid === arg)?.id ?? ''] : undefined;
    if (kind === 'sleep' && m.noSleep) return { pct: 0, adv: 0, why: ['no puede dormir'], save: true };
    if (item?.thrown?.undeadOnly && m.ai !== 'undead') return { pct: 0, adv: 0, why: ['no es un no muerto'], save: true };
    const need = dc - (m.saves[abil] ?? 0);
    return { pct: Math.round(Math.max(0, Math.min(20, need - 1)) * 5), adv: 0, why: [`salvación de ${ABIL_NAME[abil]} CD ${dc}`], save: true };
  }
  if (kind === 'magic_missile' || kind === 'wand') return { pct: t.shield ? 0 : 100, adv: 0, why: ['impacta siempre'] };
  const spell = ['guiding_bolt', 'spiritual', 'fire_bolt', 'ray_frost', 'scorching', 'eldritch', 'infernal_bolt'].includes(kind);
  if (kind !== 'atk' && !spell) return undefined;
  const w = kind === 'atk' ? ITEMS[arg]?.weapon : undefined;
  if (kind === 'atk' && !w) return undefined;
  const ranged = spell || !!w!.ranged;
  const tac = tacticBonus(cb, u, t, ranged);
  const toHit = (kind === 'infernal_bolt' ? infernalAttack(c) : spell ? spellAttack(c) : weaponStat(c, arg).toHit - rustOf(u, ITEMS[arg].name)) + tac.n;
  const { up, down } = advFor(cb, u, t, ranged);
  const adv = up.length && down.length ? 0 : up.length ? 1 : down.length ? -1 : 0;
  const cover = coverOf(cb, u, t);
  const ac = t.ac + (t.shield ? 5 : 0) + cover;
  const champ = c.cls === 'fighter' && c.level >= 3 && !spell;
  const helpless = !ranged && (t.paralyzed || t.asleep);
  let hits = 0;
  for (let d = 2; d <= 20; d++) if (d === 20 || (champ && d === 19) || helpless || d + toHit >= ac) hits++;
  const one = hits / 20;
  const p = adv > 0 ? 1 - (1 - one) ** 2 : adv < 0 ? one ** 2 : one;
  const why = [
    ...(adv > 0 ? [`ventaja: ${up.join(', ')}`] : adv < 0 ? [`desventaja: ${down.join(', ')}`] : up.length ? ['ventaja y desventaja se anulan'] : []),
    ...(tac.why ? [tac.why] : []),
    ...(cover ? ['media cobertura: +2 CA'] : []),
  ];
  return { pct: Math.round(p * 100), adv, why };
}

/** Nivel de los espacios de pacto del brujo (todos iguales). */
const pactLevel = (c: Char) => slotsAt(c.cls, c.level).findIndex(n => n > 0) + 1;

/** Gasta el espacio más bajo que quede y devuelve su nivel (0 si no queda ninguno). */
function spendSlot(c: Char): number {
  if (c.slots[0] > 0) { c.slots[0]--; return 1; }
  if (c.slots[1] > 0) { c.slots[1]--; return 2; }
  if ((c.slots[2] ?? 0) > 0) { c.slots[2]--; return 3; }
  return 0;
}

/** Sanador bendito (clérigo de vida de nivel 6): al curar a otro con un espacio, él recupera 2 + el nivel. */
function blessedHealer(cb: Combat, u: Unit, c: Char, slot: number, others: boolean) {
  if (c.cls !== 'cleric' || c.level < 6 || !slot || !others || u.hp >= u.maxHp) return;
  say(cb, `Sanador bendito: ${u.name} también se cura.`, 'info');
  heal(cb, u, 2 + slot);
}

/** Ataque adicional (nivel 5): un segundo golpe con la misma arma, al mismo objetivo o, si ha caído, a otro a su alcance. */
function extraAttack(g: Game, cb: Combat, u: Unit, c: Char, t: Unit, weapon: string) {
  if (c.level < 5 || !EXTRA_ATTACK.includes(c.cls) || cb.result) return;
  const w = ITEMS[weapon].weapon!;
  const t2 = conscious(t) ? t : validTargets(cb, u, w.ranged ? 'ranged' : 'melee')[0];
  if (!t2) return;
  const s = weaponStat(c, weapon);
  attack(g, cb, u, t2, { name: ITEMS[weapon].name, toHit: s.toHit, dice: w.dice, bonus: s.dmgBonus, type: w.type, ranged: !!w.ranged, sneak: !!(w.finesse || w.ranged), ...masteryOpts(c, weapon) });
}

const masteryOpts = (c: Char, weapon: string) => ({
  // Daño adicional del arma (Lengua de fuego).
  extra: ITEMS[weapon].weapon?.extra,
  mastery: masteryOf(c, weapon), masteryDc: 8 + abilMod(c, weaponStat(c, weapon).abil) + prof(c.level), abilDmg: abilMod(c, weaponStat(c, weapon).abil),
  offhand: LIGHT.includes(weapon) || MASTERY[weapon] === 'nick' ? c.items.find(i => i.id !== weapon && LIGHT.includes(i.id) && !ITEMS[i.id].weapon?.ranged)?.id : undefined,
});

/** Ejecuta un paso de combate y pega a la última tirada los dados de daño o curación que se hayan tirado. */
export function withDice(cb: Combat, run: () => void) {
  tray.length = 0;
  cb.popStep = (cb.popStep ?? 0) + 1;
  const id = cb.roll?.id, enemy = current(cb).side === 'enemy';
  run();
  if (!tray.length) return;
  const dice = tray.slice(0, 8);
  if (cb.roll && cb.roll.id !== id) cb.roll.dice = dice;
  else setRoll(cb, { d20: 0, total: dice.reduce((s, d) => s + d.v, 0), label: '', ok: true, enemy, dice });
}

export function perform(g: Game, cb: Combat, a: Action, targetKey?: string) {
  const u = current(cb);
  const c = charOf(g, u);
  const t = cb.units.find(x => x.key === targetKey);
  const wis = abilMod(c, 'wis');
  const dst = t ?? u;
  const potion = a.id.startsWith('potion:') ? ITEMS[c.items.find(i => i.uid === a.id.slice(7))!.id] : undefined;
  if ((potion?.heal || a.id === 'lay') && dst.hp >= dst.maxHp) { say(cb, `${dst.name} tiene la vida llena: no hace falta curarle.`, 'info'); return; }
  cb.reroll = undefined;
  if (u.side === 'party' && (a.cost === 'action' || a.cost === 'bonus')) (cb.deeds ??= {})[c.id] = (cb.deeds[c.id] ?? 0) + (a.cost === 'action' ? 1 : 0.5);
  if (a.cost === 'action') cb.acted = true;
  if (a.cost === 'bonus') cb.bonus = true;
  if (a.cost === 'move') cb.moved = true;
  if (a.dash) {
    if (adrenalineDash(c, cb)) {
      // Descarga de adrenalina del SRD: Correr como acción adicional y PG temporales iguales a la competencia.
      cb.bonus = true;
      c.racial = (c.racial ?? 1) - 1;
      u.temp = Math.max(u.temp ?? 0, prof(c.level));
      say(cb, `${u.name} corre con Descarga de adrenalina: ${prof(c.level)} PG temporales.`, 'big');
    } else {
      if (cunning(c) && !cb.bonus) cb.bonus = true; else cb.acted = true;
      say(cb, `${u.name} corre${cunning(c) && cb.bonus && !cb.acted ? ' (Acción astuta)' : ''}.`, 'info');
    }
  }
  let [kind, arg] = a.id.split(':');
  // Pergamino de conjuro: se gasta y el conjuro sale sin gastar espacio (se presta uno para el cálculo de siempre).
  const scroll = kind === 'scroll' ? ITEMS[c.items.find(i => i.uid === arg)?.id ?? ''] : undefined;
  if (scroll?.spell) {
    c.items = c.items.filter(i => i.uid !== arg);
    c.slots[0]++;
    say(cb, `${u.name} lee ${scroll.name}.`, 'info');
    kind = scroll.spell;
  }
  switch (kind) {
    case 'atk': {
      const w = ITEMS[arg].weapon!;
      const s = weaponStat(c, arg);
      attack(g, cb, u, t!, { name: ITEMS[arg].name, toHit: s.toHit, dice: w.dice, bonus: s.dmgBonus, type: w.type, ranged: !!w.ranged, sneak: !!(w.finesse || w.ranged), ...masteryOpts(c, arg) });
      extraAttack(g, cb, u, c, t!, arg);
      break;
    }
    case 'haste': {
      const w = ITEMS[arg].weapon!;
      const s = weaponStat(c, arg);
      cb.hasteUsed = true;
      attack(g, cb, u, t!, { name: ITEMS[arg].name, toHit: s.toHit, dice: w.dice, bonus: s.dmgBonus, type: w.type, ranged: !!w.ranged, sneak: !!(w.finesse || w.ranged), ...masteryOpts(c, arg) });
      break;
    }
    case 'dust': {
      c.items = c.items.filter(i => i.uid !== arg);
      for (const x of cb.units.filter(y => y.side === 'party' && alive(y))) x.invisible = true;
      say(cb, `${u.name} esparce el polvo de desaparición: el grupo se vuelve invisible.`, 'big');
      break;
    }
    case 'sacred_flame':
      if (!saveRoll(g, cb, t!, 'dex', spellDc(c), 'Destreza')) applyDamage(g, cb, t!, roll(g.rng, c.level >= 5 ? '2d8' : '1d8'), 'radiante', u);
      break;
    case 'cure': {
      const lv = spendSlot(c);
      heal(cb, t!, roll(g.rng, '2d8') + abilMod(c, CLASSES[c.cls].spell ?? 'wis') + lifeBonus(c, lv));
      blessedHealer(cb, u, c, lv, t !== u);
      break;
    }
    case 'mark_move':
      if (u.concentration === 'mark' && !u.mark) { u.mark = t!.key; say(cb, `${u.name} traslada Marca del cazador a ${t!.name}.`, 'info'); }
      break;
    case 'mark':
      if (c.channel > 0) c.channel--; else spendSlot(c);
      endConcentration(cb, u);
      u.mark = t!.key;
      u.concentration = 'mark';
      say(cb, `${u.name} marca a ${t!.name} como su presa.`, 'info');
      // Sabiduría del cazador (nivel 3): sabe sus resistencias e inmunidades.
      if (c.level >= 3 && t!.mon) {
        const m = MONSTERS[t!.mon];
        const parts = [m.immune?.length ? `inmune a ${m.immune.join(', ')}` : '', m.resist?.length ? `resiste ${m.resist.join(', ')}` : ''].filter(Boolean);
        say(cb, `Sabiduría del cazador: ${t!.name} ${parts.length ? parts.join(' y ') : 'no resiste ningún daño'}.`, 'info');
      }
      break;
    case 'lay': {
      const h = Math.min(c.channel, dst.maxHp - Math.max(0, dst.hp));
      c.channel -= h;
      heal(cb, dst, h);
      break;
    }
    case 'smite': {
      const hit = cb.smiteHit;
      const victim = cb.units.find(x => x.key === hit?.target);
      if (!hit || hit.attacker !== u.key || !victim || !alive(victim)) break;
      spendSlot(c);
      const undead = MONSTERS[victim.mon!]?.ai === 'undead' || /fiend|devil|demon/i.test(victim.mon ?? '');
      const bonus = roll(g.rng, undead ? '3d8' : '2d8', hit.crit);
      say(cb, `Castigo divino: ${bonus} de daño radiante.`, 'big');
      applyDamage(g, cb, victim, bonus, 'radiante', u, hit.crit);
      cb.smiteHit = undefined;
      break;
    }
    case 'throw': {
      const it = c.items.find(i => i.uid === arg)!;
      const d = ITEMS[it.id].thrown!;
      c.items = c.items.filter(i => i.uid !== arg);
      swing(cb, u, t!, 'arrow', d.type ?? 'contundente');
      say(cb, `${u.name} lanza ${ITEMS[it.id].name} a ${t!.name}.`, 'info');
      if (d.undeadOnly && MONSTERS[t!.mon!]?.ai !== 'undead') { say(cb, `No le hace nada: ${t!.name} no es un no muerto.`, 'miss'); break; }
      if (saveRoll(g, cb, t!, 'dex', 8 + abilMod(c, 'dex') + 2, 'Destreza')) break;
      if (d.restrain) { t!.restrained = 10; say(cb, `${t!.name} queda apresado en la red.`, 'big'); }
      if (d.oil) { t!.oiled = true; say(cb, `${t!.name} queda empapado de aceite: el fuego le hará 5 más.`, 'info'); }
      if (d.dice) applyDamage(g, cb, t!, roll(g.rng, d.dice), d.type!, u);
      if (d.burn && alive(t!) && cb.weather === 'rain') say(cb, 'La lluvia apaga las llamas: no prende.', 'info');
      else if (d.burn && alive(t!)) { t!.burn = 2; say(cb, `${t!.name} arde.`, 'info'); }
      break;
    }
    case 'harpoon': {
      swing(cb, u, t!, 'arrow', 'perforante');
      say(cb, `${u.name} lanza el arpón con la red contra ${t!.name}.`, 'info');
      if (saveRoll(g, cb, t!, 'dex', 8 + prof(c.level) + abilMod(c, 'dex'), 'Destreza')) { say(cb, `${t!.name} esquiva el arpón.`, 'miss'); break; }
      if (rowSpace(cb, 'enemy', 'front')) t!.row = 'front';
      t!.restrained = 10;
      t!.plan = undefined;
      say(cb, `¡${u.name} arrastra a ${t!.name} hasta la vanguardia, enredado en la red!`, 'big');
      break;
    }
    case 'web': {
      const it = c.items.find(i => i.uid === arg)!;
      it.charges = (it.charges ?? 1) - 1;
      say(cb, `${u.name} lanza Telaraña sobre ${ZONE_NAME[zoneOf(cb, t!)]}.`, 'info');
      for (const e of cb.units.filter(x => x.side === 'enemy' && conscious(x) && sameZone(cb, x, t!)))
        if (!saveRoll(g, cb, e, 'dex', 13, 'Destreza')) { e.restrained = 13; say(cb, `${e.name} queda apresado en la telaraña.`, 'info'); }
      break;
    }
    case 'healing_word': {
      const lv = spendSlot(c);
      heal(cb, t!, roll(g.rng, '2d4') + wis + lifeBonus(c, lv));
      blessedHealer(cb, u, c, lv, t !== u);
      break;
    }
    case 'preserve': {
      // Preservar vida (SRD 5.2.1): 5 × nivel repartidos entre los malheridos, sin pasar de la mitad de sus PG.
      c.channel--;
      say(cb, `${u.name} muestra su símbolo sagrado: Preservar vida.`, 'big');
      let pool = 5 * c.level;
      for (const x of preservable(cb).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)) {
        const h = Math.min(pool, Math.floor(x.maxHp / 2) - Math.max(0, x.hp));
        if (h <= 0) continue;
        heal(cb, x, h);
        pool -= h;
        if (!pool) break;
      }
      break;
    }
    case 'sacred': {
      c.divinity = divinityLeft(c) - 1;
      u.sacred = true;
      say(cb, `${u.name} imbuye su arma de energía sagrada: +${Math.max(1, abilMod(c, 'cha'))} a sus ataques cuerpo a cuerpo.`, 'big');
      break;
    }
    case 'spark': c.channel--; heal(cb, t!, roll(g.rng, '1d8') + wis); break;
    case 'bless':
      spendSlot(c);
      endConcentration(cb, u);
      u.concentration = 'bless';
      {
        // Hasta tres aliados: los que eligió el jugador tocando sus cartas (claves separadas por comas) o, si no, los tres primeros.
        const party = cb.units.filter(x => x.side === 'party' && conscious(x));
        const picked = (targetKey ?? '').split(',').map(k => party.find(x => x.key === k)).filter((x): x is Unit => !!x);
        const blessed = (picked.length ? picked : party).slice(0, BLESS_MAX);
        blessed.forEach(x => (x.bless = true));
        say(cb, blessed.length < party.length ? `${u.name} bendice a ${blessed.map(x => x.name).join(', ').replace(/, ([^,]*)$/, ' y $1')} (+1d4 a ataques y salvaciones).` : `${u.name} bendice al grupo (+1d4 a ataques y salvaciones).`, 'info');
      }
      break;
    case 'guiding_bolt':
      spendSlot(c);
      if (attack(g, cb, u, t!, { name: 'Saeta guía', toHit: spellAttack(c), dice: '4d6', bonus: 0, type: 'radiante', ranged: true, spell: true }) && alive(t!)) t!.guided = true;
      break;
    case 'spiritual':
      if (!u.spiritual) { c.slots[1]--; endConcentration(cb, u); u.spiritual = true; u.concentration = 'spiritual'; u.spiritualUntil = cb.round + 10; }
      attack(g, cb, u, t!, { name: 'Arma espiritual', toHit: spellAttack(c), dice: '1d8', bonus: wis, type: 'fuerza', ranged: true, spell: true });
      break;
    case 'fire_bolt': attack(g, cb, u, t!, { name: 'Descarga de fuego', toHit: spellAttack(c), dice: c.level >= 5 ? '2d10' : '1d10', bonus: 0, type: 'fuego', ranged: true, spell: true, potent: evoker(c) }); break;
    case 'ray_frost':
      // SRD: el blanco golpeado pierde velocidad hasta tu siguiente turno; aquí, Ralentizado (no cambia de fila).
      if (attack(g, cb, u, t!, { name: 'Rayo de escarcha', toHit: spellAttack(c), dice: c.level >= 5 ? '2d8' : '1d8', bonus: 0, type: 'frío', ranged: true, spell: true, potent: evoker(c) }) && alive(t!) && !isBoss(t!)) {
        t!.slowed = true;
        say(cb, `${t!.name} queda ralentizado por la escarcha: no podrá cambiar de fila en su próximo turno.`, 'info');
      }
      break;
    case 'eldritch': {
      // Descarga sobrenatural: un rayo (dos desde nivel 5); Descarga agónica suma el Carisma desde nivel 2.
      const bonus = c.level >= 2 ? abilMod(c, 'cha') : 0;
      let tt: Unit | undefined = t;
      for (let i = 0; i < (c.level >= 5 ? 2 : 1) && tt; i++) {
        attack(g, cb, u, tt, { name: 'Descarga sobrenatural', toHit: spellAttack(c), dice: '1d10', bonus, type: 'fuerza', ranged: true, spell: true });
        if (!conscious(tt)) tt = validTargets(cb, u, 'ranged')[0];
      }
      break;
    }
    case 'hex_move':
      if (u.concentration === 'hex' && !u.hex) { u.hex = t!.key; say(cb, `${u.name} traslada Maleficio a ${t!.name}.`, 'info'); }
      break;
    case 'hex':
      spendSlot(c);
      endConcentration(cb, u);
      u.hex = t!.key;
      u.concentration = 'hex';
      say(cb, `${u.name} lanza Maleficio sobre ${t!.name}.`, 'info');
      break;
    case 'breath': {
      c.racial = (c.racial ?? 1) - 1;
      const type = draconic(c).type;
      say(cb, `${u.name} exhala su aliento de dragón ${draconic(c).dragon} sobre ${ZONE_NAME[zoneOf(cb, t!)]}.`, 'big');
      const dmg = roll(g.rng, c.level >= 5 ? '2d10' : '1d10');
      for (const e of cb.units.filter(x => x.side === 'enemy' && conscious(x) && sameZone(cb, x, t!)))
        applyDamage(g, cb, e, saveRoll(g, cb, e, 'dex', speciesDc(c), 'Destreza') ? Math.floor(dmg / 2) : dmg, type, u);
      break;
    }
    case 'infernal_bolt': attack(g, cb, u, t!, { name: 'Descarga de fuego', toHit: infernalAttack(c), dice: c.level >= 5 ? '2d10' : '1d10', bonus: 0, type: 'fuego', ranged: true, spell: true }); break;
    case 'fireball': {
      if (c.cls === 'warlock') spendSlot(c); else c.slots[2]--;
      const dc = spellDc(c);
      say(cb, `${u.name} lanza Bola de fuego sobre ${ZONE_NAME[zoneOf(cb, t!)]}.`, 'big');
      const dmg = roll(g.rng, '8d6');
      for (const e of cb.units.filter(x => x.side === 'enemy' && conscious(x) && sameZone(cb, x, t!)))
        applyDamage(g, cb, e, saveRoll(g, cb, e, 'dex', dc, 'Destreza') ? Math.floor(dmg / 2) : dmg, 'fuego', u);
      break;
    }
    case 'mass_heal': {
      c.slots[2]--;
      say(cb, `${u.name} lanza Palabra de curación en masa.`, 'info');
      const all = hurt(cb);
      for (const x of all) heal(cb, x, roll(g.rng, '2d4') + wis + lifeBonus(c, 3));
      blessedHealer(cb, u, c, 3, all.some(x => x !== u));
      break;
    }
    case 'adrenaline':
      c.racial = (c.racial ?? 1) - 1;
      u.temp = Math.max(u.temp ?? 0, prof(c.level));
      say(cb, `${u.name} usa Descarga de adrenalina: ${prof(c.level)} PG temporales.`, 'big');
      break;
    case 'rage':
      c.channel--;
      u.rage = true;
      say(cb, `${u.name} entra en Furia: +2 al daño cuerpo a cuerpo y resiste el daño físico.`, 'big');
      // Furia irracional (berserker de nivel 6): la Furia quita el miedo.
      if (c.level >= 6 && u.frightened) { u.frightened = undefined; say(cb, `Furia irracional: ${u.name} deja de estar asustado.`, 'info'); }
      break;
    case 'magic_missile': spendSlot(c); missiles(g, cb, u, t!); break;
    case 'wand': {
      const it = c.items.find(i => i.uid === arg)!;
      it.charges = (it.charges ?? 1) - 1;
      missiles(g, cb, u, t!);
      break;
    }
    case 'scroll':
      c.items = c.items.filter(i => i.uid !== arg);
      u.ac += 5;
      say(cb, `${u.name} lee el pergamino: +5 CA durante el combate.`, 'info');
      break;
    case 'burning_hands': {
      spendSlot(c);
      const dc = spellDc(c);
      say(cb, `${u.name} lanza Manos ardientes.`, 'info');
      // El brujo la lanza con su espacio de pacto: +1d6 por cada nivel por encima de 1.
      const dmg = roll(g.rng, c.cls === 'warlock' ? `${pactLevel(c) + 2}d6` : '3d6');
      for (const e of cb.units.filter(x => x.side === 'enemy' && conscious(x) && zoneOf(cb, x) === 'front'))
        applyDamage(g, cb, e, saveRoll(g, cb, e, 'dex', dc, 'Destreza') ? Math.floor(dmg / 2) : dmg, 'fuego', u);
      break;
    }
    case 'sleep': {
      spendSlot(c);
      const dc = spellDc(c);
      say(cb, `${u.name} lanza Dormir sobre ${ZONE_NAME[zoneOf(cb, t!)]}.`, 'info');
      for (const e of cb.units.filter(x => x.side === 'enemy' && conscious(x) && sameZone(cb, x, t!))) {
        if (MONSTERS[e.mon!].noSleep) { say(cb, `${e.name} no puede dormir.`, 'miss'); continue; }
        if (!saveRoll(g, cb, e, 'wis', dc, 'Sabiduría')) { e.asleep = true; say(cb, `${e.name} se duerme.`, 'info'); }
      }
      break;
    }
    case 'scorching':
      // El brujo con espacio de nivel 3 lanza un rayo más.
      if (c.cls === 'warlock') spendSlot(c); else c.slots[1]--;
    {
      // Los rayos que sobran al caer el objetivo van a otro enemigo (el autor 2026-12-22).
      let at: Unit | undefined = t!;
      for (let i = 0; i < (c.cls === 'warlock' ? pactLevel(c) + 1 : 3) && at; i++) {
        if (at.hp <= 0) { at = nextFoe(cb, u, at, 'ranged'); if (!at) break; say(cb, `El siguiente rayo busca a ${at.name}.`, 'info'); }
        attack(g, cb, u, at, { name: 'Rayo abrasador', toHit: spellAttack(c), dice: '2d6', bonus: 0, type: 'fuego', ranged: true, spell: true });
      }
      break;
    }
    case 'second_wind': c.secondWind--; heal(cb, u, roll(g.rng, '1d10') + c.level); break;
    case 'reckless': u.reckless = true; say(cb, `${u.name} ataca temerariamente: ventaja en sus golpes, pero se expone.`, 'info'); break;
    case 'steady': u.steady = true; cb.moved = true; say(cb, `${u.name} apunta con calma: su próximo ataque tendrá ventaja.`, 'info'); break;
    case 'trip': u.trip = true; say(cb, `${u.name} prepara un golpe astuto para derribar.`, 'info'); break;
    case 'turn_undead': {
      c.channel--;
      say(cb, `${u.name} alza el símbolo sagrado: ¡Expulsar muertos vivientes!`, 'big');
      for (const x of cb.units.filter(y => y.side === 'enemy' && conscious(y) && y.mon && MONSTERS[y.mon].ai === 'undead' && !isBoss(y))) {
        if (!saveRoll(g, cb, x, 'wis', spellDc(c), 'Sabiduría')) { x.turned = true; x.plan = undefined; say(cb, `${x.name} queda expulsado: huirá hasta que le hagan daño.`, 'info'); }
      }
      break;
    }
    case 'surge': c.actionSurge--; cb.acted = false; say(cb, `${u.name} usa Oleada de acción.`, 'info'); break;
    case 'hide': {
      // SRD 5.2.1: Sigilo CD 15; el resultado es lo que tendrá que igualar la Percepción de quien le busque.
      const r = d20Test(g.rng, c, elvenBoots(c) ? 1 : 0), d20 = r.d20, total = d20 + skillBonus(c, 'stealth'), ok = total >= 15;
      if (r.fortuna) say(cb, fortunaTxt(u.name), 'info');
      setRoll(cb, { d20, total, label: `Sigilo de ${u.name}${elvenBoots(c) ? ` (con ventaja: ${elvenName(c)})` : ''} · CD 15`, ok });
      if (ok) { u.hidden = total; say(cb, `${u.name} se esconde (Sigilo ${total}): ventaja en su próximo ataque.`, 'info'); }
      else say(cb, `${u.name} intenta esconderse, pero no lo consigue (Sigilo ${total} contra CD 15).`, 'info');
      break;
    }
    case 'potion': {
      const it = c.items.find(i => i.uid === arg)!;
      const d = ITEMS[it.id];
      // El ungüento tiene varias dosis; las pociones se gastan enteras.
      it.charges = (it.charges ?? 1) - 1;
      if (it.charges <= 0) c.items = c.items.filter(i => i.uid !== arg);
      if (dst !== u) say(cb, `${u.name} le da ${d.name} a ${dst.name}.`, 'info');
      if (d.heal) heal(cb, dst, roll(g.rng, d.heal));
      if (d.resistPoison) { dst.resPoison = true; say(cb, `${dst.name} resiste el veneno durante el combate.`, 'info'); }
      if (d.resistCold) { dst.resCold = true; say(cb, `${dst.name} resiste el frío durante el combate.`, 'info'); }
      if (d.curePoison) { dst.poisoned = false; say(cb, `${dst.name} ya no está envenenado.`, 'heal'); }
      if (d.resist) { dst.res = [...(dst.res ?? []), d.resist]; say(cb, `${dst.name} resiste el daño de ${d.resist} durante el combate.`, 'info'); }
      if (d.effect === 'invuln') { dst.res = [...ALL_DMG]; say(cb, `${dst.name} resiste todo el daño durante el combate.`, 'big'); }
      if (d.effect === 'climb') { dst.climb = true; say(cb, `${dst.name} trepará con ventaja durante el combate.`, 'info'); }
      if (d.effect === 'growth') { dst.grow = true; say(cb, `${dst.name} se agranda: sus armas hacen 1d4 de daño más.`, 'info'); }
      if (d.effect === 'giant') {
        const dc = charOf(g, dst);
        if (score(dc, 'str') >= 21) say(cb, `La poción no hace nada: ${dst.name} ya es igual de fuerte.`, 'info');
        else { dc.giantStr = 21; say(cb, `${dst.name} tiene la fuerza de un gigante de las colinas: Fuerza 21 durante el combate.`, 'info'); }
      }
      if (d.effect === 'heroism') { dst.temp = Math.max(dst.temp ?? 0, 10); dst.heroism = true; say(cb, `${dst.name} se siente heroico: 10 PG temporales y +1d4 a ataques y salvaciones.`, 'info'); }
      if (d.effect === 'haste' && !dst.haste) { dst.haste = true; dst.ac += 2; say(cb, `${dst.name} se acelera: +2 CA y un ataque más en cada turno.`, 'big'); }
      if (d.effect === 'elixir') { dst.poisoned = false; dst.paralyzed = false; say(cb, `${dst.name} ya no está envenenado ni paralizado.`, 'heal'); }
      if (d.effect === 'poison') { dst.poisonBlade = true; say(cb, `${dst.name} unta su arma con veneno.`, 'info'); }
      break;
    }
    case 'dodge': u.dodge = true; say(cb, `${u.name} se pone a la defensiva.`, 'info'); break;
    case 'protect': u.protects = t!.key; say(cb, `${u.name} protege a ${t!.name}: el primer ataque contra él tendrá desventaja.`, 'info'); break;
    case 'disengage': u.disengaged = true; say(cb, `${u.name} se destraba: puede retirarse sin que le golpeen.`, 'info'); break;
    case 'rescue':
      cb.moved = true;
      t!.row = 'back';
      say(cb, `${u.name} arrastra a ${t!.name} hasta la retaguardia.`, 'big');
      break;
    case 'watch': u.watch = t!.key; say(cb, `${u.name} vigila a ${t!.name}: atacará a quien le ataque.`, 'info'); break;
    case 'grapple': {
      const m = MONSTERS[t!.mon!];
      const abil: Ability = (m.saves.str ?? 0) >= (m.saves.dex ?? 0) ? 'str' : 'dex';
      if (saveRoll(g, cb, t!, abil, grappleDc(c), abil === 'str' ? 'Fuerza' : 'Destreza')) say(cb, `${t!.name} se zafa de ${u.name}.`, 'miss');
      else { t!.grappled = u.key; t!.plan = undefined; say(cb, `${u.name} agarra a ${t!.name}: no podrá cambiar de fila ni huir.`, 'big'); }
      break;
    }
    case 'die': {
      const low = lowMark(g);
      if (low === undefined || !t) break;
      spendMark(g, low);
      t.doomed = low;
      say(cb, `${u.name} pone un dado marcado sobre ${t.name}: su próxima tirada será un ${low}.`, 'big');
      break;
    }
    case 'help': t!.helped = u.key; say(cb, `${u.name} distrae a ${t!.name}: el próximo ataque de un aliado contra él tendrá ventaja.`, 'info'); break;
    case 'flank':
    case 'ledge':
      // Ir al flanco, trepar, volver o bajar es alejarse de quien se tiene al lado: ataque de oportunidad, salvo Destrabarse.
      if (!u.disengaged) {
        const foe = oppFoe(cb, u);
        if (foe) opportunity(g, cb, foe, u);
        if (!conscious(u) || checkEnd(g, cb)) break;
      }
      if (u.flank) { u.flank = false; u.flankAt = undefined; say(cb, `${u.name} vuelve a la vanguardia.`, 'info'); break; }
      if (u.ledge) {
        u.ledge = false;
        say(cb, `${u.name} baja de la cornisa a la ${u.row === 'front' ? 'vanguardia' : 'retaguardia'}.`, 'info');
        ledgeClear(cb);
        break;
      }
      for (const x of cb.units) if (x.grappled === u.key) { x.grappled = undefined; say(cb, `${u.name} suelta a ${x.name}.`, 'info'); }
      if (slip(g, cb, u)) break;
      if (kind === 'ledge' && thief(c)) {
        // Balconero (ladrón de nivel 3): trepa sin tirada.
        u.ledge = true;
        if (u.hidden) u.hidden = undefined;
        say(cb, `${u.name} trepa a la cornisa sin esfuerzo (Balconero).`, 'big');
        break;
      }
      if (kind === 'ledge') {
        // Trepar: prueba de Atletismo; si falla, se queda abajo (ha gastado el movimiento). El campeón, con ventaja.
        const climbWhy = champion(c) ? 'Atleta sobresaliente' : u.climb ? 'Poción de trepar' : undefined;
        const r = d20Test(g.rng, c, climbWhy ? 1 : 0), d = r.d20, b = skillBonus(c, 'athletics'), ok = d + b >= ledgeDc(cb);
        if (r.fortuna) say(cb, fortunaTxt(u.name), 'info');
        setRoll(cb, { d20: d, total: d + b, label: `Atletismo (${u.name})${climbWhy ? ` (con ventaja: ${climbWhy})` : ''}`, ok });
        if (!ok) { say(cb, `${u.name} intenta trepar a la cornisa y resbala (Atletismo ${d + b} contra CD ${ledgeDc(cb)}).`, 'miss'); break; }
        u.ledge = true;
        if (u.hidden) u.hidden = undefined;
        const foes = onLedge(cb, 'enemy');
        say(cb, `${u.name} trepa a la cornisa (Atletismo ${d + b} contra CD ${ledgeDc(cb)}): ${foes.length ? 'los tiradores le tienen encima' : 'desde arriba dispara con media cobertura'}.`, 'big');
        break;
      }
      u.flank = true;
      u.flankAt = arg === 'left' || arg === 'right' ? arg : undefined;
      // Desde cualquier fila: en el flanco está junto a la línea enemiga y, al volver, vuelve a la vanguardia.
      u.row = 'front';
      if (u.hidden) u.hidden = undefined;
      const lado = flankSideOf(cb, u) === 'left' ? 'izquierdo' : 'derecho';
      say(cb, livePiece(cb) && flankSideOf(cb, livePiece(cb)!) === flankSideOf(cb, u) ? `${u.name} corre al flanco ${lado}, junto a ${livePiece(cb)!.name}.`
        : `${u.name} rodea la línea enemiga por el flanco ${lado}: solo le alcanzan cuerpo a cuerpo los enemigos de ese extremo.`, 'info');
      break;
    case 'row':
      // Salir de la vanguardia con un enemigo cuerpo a cuerpo delante provoca un ataque de oportunidad (salvo Destrabarse).
      // Con la espalda, salir de la retaguardia también (os alejáis de los de detrás).
      if (!u.disengaged) {
        const foe = oppFoe(cb, u);
        if (foe) opportunity(g, cb, foe, u);
        if (!conscious(u) || checkEnd(g, cb)) break;
      }
      for (const x of cb.units) if (x.grappled === u.key) { x.grappled = undefined; say(cb, `${u.name} suelta a ${x.name}.`, 'info'); }
      if (slip(g, cb, u)) break;
      u.row = u.row === 'front' ? 'back' : 'front';
      say(cb, `${u.name} pasa a la fila ${u.row === 'front' ? 'delantera' : 'trasera'}.`, 'info');
      if (u.hidden && u.row === 'front') { u.hidden = undefined; say(cb, `${u.name} sale de su escondite.`, 'info'); }
      // Con las filas cambiadas, los enemigos vuelven a mirar quién queda delante y quién detrás (el autor 2026-11-10).
      {
        const before = new Map(cb.units.filter(e => e.side === 'enemy' && e.plan).map(e => [e.key, e.plan!.targets.join()]));
        for (const e of cb.units) if (e.side === 'enemy') e.plan = undefined;
        planAll(g, cb);
        // Se cuenta quién cambia de objetivo: así se ve que moverse ha servido.
        for (const e of cb.units.filter(x => x.side === 'enemy' && x.plan && before.has(x.key) && before.get(x.key) !== x.plan.targets.join())) {
          const names = [...new Set(e.plan!.targets)].map(k => cb.units.find(x => x.key === k)?.name).filter(Boolean);
          if (names.length) say(cb, `${e.name} cambia de objetivo: ahora va a por ${names.join(' y ')}.`, 'big');
        }
      }
      break;
    case 'flee':
      finish(g, cb, 'fled');
      return;
  }
  // Polvo de desaparición: lanzar un conjuro o hacer daño también acaba con la invisibilidad.
  if (u.invisible && !KEEP_INVISIBLE.includes(kind)) u.invisible = undefined;
  if (!checkEnd(g, cb)) planAll(g, cb);
}

function missiles(g: Game, cb: Combat, u: Unit, t: Unit) {
  swing(cb, u, t, 'magic', 'fuerza');
  if (t.shield || (t.shieldSlots ?? 0) > 0) {
    if (!t.shield) { t.shieldSlots!--; t.shield = true; say(cb, `${t.name} lanza Escudo y anula los proyectiles.`, 'info'); }
    else say(cb, 'El escudo de fuerza anula los proyectiles.', 'miss');
    return;
  }
  say(cb, `${u.name} dispara tres proyectiles mágicos.`, 'info');
  // Los dardos que sobran al caer el objetivo van a otro enemigo (el autor 2026-12-22: no se desperdician).
  let dmg = 0, at = t;
  for (let i = 0; i < 3; i++) {
    if (at.hp - dmg <= 0) {
      if (dmg) applyDamage(g, cb, at, dmg, 'fuerza', u);
      dmg = 0;
      const next = nextFoe(cb, u, at, 'ranged');
      if (!next || next.shield || (next.shieldSlots ?? 0) > 0 || hazed(cb, u, next)) break;
      at = next;
      say(cb, `El resto de los proyectiles busca a ${at.name}.`, 'info');
    }
    dmg += roll(g.rng, '1d4+1');
  }
  if (dmg) applyDamage(g, cb, at, dmg, 'fuerza', u);
}

/** Otro enemigo en pie al alcance para lo que sobra de un conjuro de varios proyectiles: el más débil. */
function nextFoe(cb: Combat, u: Unit, from: Unit, kind: 'ranged'): Unit | undefined {
  return validTargets(cb, u, kind).filter(x => x !== from && conscious(x) && x.side !== u.side && !isPiece(x)).sort((p, q) => p.hp - q.hp)[0];
}

// ---------- Turno enemigo ----------

export function enemyTurn(g: Game, cb: Combat) {
  const u = current(cb);
  if (u.side === 'party') {
    // Personaje caído o paralizado: su turno pasa solo.
    if (u.paralyzed && conscious(u)) say(cb, `${u.name} está paralizado.`, 'info');
    endTurn(g, cb);
    return;
  }
  if (!conscious(u)) { endTurn(g, cb); return; }
  if (u.asleep) { say(cb, `${u.name} duerme.`, 'info'); endTurn(g, cb); return; }
  if (u.turned) {
    if (u.row === 'front' && !u.rear && rowSpace(cb, 'enemy', 'back')) { u.row = 'back'; say(cb, `${u.name} huye de la luz sagrada a la retaguardia.`, 'info'); }
    else say(cb, `${u.name} se encoge ante el símbolo sagrado.`, 'info');
    endTurn(g, cb);
    return;
  }
  if (u.burn) {
    u.burn--;
    say(cb, `${u.name} sigue ardiendo.`, 'info');
    applyDamage(g, cb, u, roll(g.rng, '1d4'), 'fuego', u);
    if (checkEnd(g, cb)) return;
    if (!conscious(u)) { endTurn(g, cb); return; }
  }
  if (u.restrained) {
    if (saveRoll(g, cb, u, 'str', u.restrained, 'Fuerza')) { u.restrained = undefined; say(cb, `${u.name} se libera.`, 'info'); }
    else say(cb, `${u.name} forcejea, pero sigue apresado.`, 'info');
    endTurn(g, cb);
    return;
  }
  if (runnerTurn(g, cb, u)) {
    if (checkEnd(g, cb)) return;
    endTurn(g, cb);
    return;
  }
  if (u.prone) { u.prone = false; say(cb, `${u.name} se levanta del suelo.`, 'info'); }
  if (u.ritual) { ritualTurn(g, cb, u); if (!checkEnd(g, cb)) endTurn(g, cb); return; }
  // Agarre: se acaba si quien agarra cae o ya no está delante.
  if (u.grappled && !cb.units.some(x => x.key === u.grappled && conscious(x) && (x.row === 'front' || u.rear))) u.grappled = undefined;
  const m = MONSTERS[u.mon!];
  if (u.mon === 'Shrieker') { shriek(g, cb, u); if (!checkEnd(g, cb)) endTurn(g, cb); return; }
  // Goblins malheridos huyen; sin su jefe, antes (a la mitad de sus PG).
  const leaderless = leaderDown(cb, u);
  if (m.ai === 'goblin' && !u.grappled && u.hp < u.maxHp * (leaderless ? 0.5 : 0.25) && rand(g.rng) < 0.5) {
    // Huir desde la vanguardia también provoca un ataque de oportunidad.
    const opp = u.row === 'front' ? oppFoe(cb, u) : undefined;
    if (opp) { opportunity(g, cb, opp, u); if (checkEnd(g, cb)) return; if (!conscious(u)) { endTurn(g, cb); return; } }
    u.fled = true;
    u.plan = undefined;
    moraleHit(cb, `${u.name} huye`);
    say(cb, leaderless ? `${u.name} huye: sin su jefe, no piensa morir aquí.` : `${u.name} huye despavorido.`, 'info');
    if (goalOpen(cb, 'noflee')) goalDone(cb, false);
    if (checkEnd(g, cb)) return;
    endTurn(g, cb);
    return;
  }
  // Los jefes recargan al acabar su turno, para anunciar el golpe antes (ver bossWarn).
  if (!isBoss(u)) for (const a of m.attacks) if (a.save?.recharge && u.recharge![a.name] === false && die(g.rng, 6) >= a.save.recharge) u.recharge![a.name] = true;
  if (u.mon === 'Mummy') dreadGlare(g, cb, u);
  // Vharzûl a mitad de PG: alza el vuelo un asalto; al bajar, el aliento está listo.
  if (u.mon === DRAGON && u.flying) {
    u.flying = false;
    u.img = MONSTERS[DRAGON].img;
    u.breathNow = true;
    say(cb, `${u.name} desciende en picado.`, 'big');
  } else if (u.mon === DRAGON && u.half && !u.flown) {
    u.flying = u.flown = true;
    u.img = 'dragon_blanco_vuelo';
    u.plan = undefined;
    say(cb, `${u.name} alza el vuelo: cuerpo a cuerpo no le alcanzáis.`, 'big');
    endTurn(g, cb);
    return;
  }
  // Lo que había anunciado (si sigue valiendo) o una decisión nueva.
  let p = u.plan && planOk(cb, u, u.plan) ? u.plan : decide(g, cb, u);
  u.plan = undefined;
  if (!p && u.mon === DRAGON) say(cb, `${u.name} observa desde atrás, tras sus siervos.`, 'info');
  // Cuerpo a cuerpo detrás con la fila delantera llena: espera su hueco (y se dice, para que no parezca que no hace nada).
  else if (!p && u.row === 'back' && m.attacks.some(a => !a.ranged && !a.save)) say(cb, `${u.name} espera detrás a que se abra un hueco.`, 'info');
  if (!p) { endTurn(g, cb); return; }
  // Trepar a la cornisa: es su movimiento. Ralentizado o agarrado no puede; saliendo de la vanguardia, ataque de oportunidad.
  if (p.climb) {
    if (u.slowed || u.grappled) {
      u.slowed = undefined;
      say(cb, `${u.name} quiere trepar a la cornisa, pero no puede moverse.`, 'info');
      endTurn(g, cb);
      return;
    }
    if (u.row === 'front') {
      const opp = oppFoe(cb, u);
      if (opp) { opportunity(g, cb, opp, u); if (checkEnd(g, cb)) return; if (!conscious(u)) { endTurn(g, cb); return; } }
    }
    const d = die(g.rng, 20), b = m.saves.str ?? 0, ok = d + b >= ledgeDc(cb);
    setRoll(cb, { d20: d, total: d + b, label: `Atletismo (${u.name}) · CD ${ledgeDc(cb)}`, ok, enemy: true, who: u.name, save: true });
    if (!ok) { say(cb, `${u.name} intenta trepar a la cornisa y resbala (Atletismo ${d + b} contra CD ${ledgeDc(cb)}).`, 'miss'); endTurn(g, cb); return; }
    u.ledge = true;
    say(cb, `${u.name} trepa a la cornisa (Atletismo ${d + b} contra CD ${ledgeDc(cb)}).`, 'big');
  }
  // Rodear al grupo: corre (movimiento y acción) hasta vuestra espalda; atacará desde allí el asalto siguiente.
  if (p.around) {
    if (u.slowed || u.grappled) {
      u.slowed = undefined;
      say(cb, `${u.name} quiere rodear al grupo, pero no puede moverse.`, 'info');
      endTurn(g, cb);
      return;
    }
    const opp = oppFoe(cb, u);
    if (opp) { opportunity(g, cb, opp, u); if (checkEnd(g, cb)) return; if (!conscious(u)) { endTurn(g, cb); return; } }
    if (slip(g, cb, u)) { endTurn(g, cb); return; }
    u.rear = true;
    u.row = 'front';
    say(cb, `${u.name} rodea al grupo y se planta a vuestra espalda: el próximo asalto atacará a la retaguardia.`, 'big');
    planAll(g, cb);
    endTurn(g, cb);
    return;
  }
  if (u.slowed) {
    u.slowed = undefined;
    if (p.move && p.move !== u.row) {
      say(cb, `${u.name} va ralentizado: no cambia de fila.`, 'info');
      if (p.kind === 'melee' && u.row === 'back') { endTurn(g, cb); return; }
      p = { ...p, move: undefined, swap: undefined };
    }
  }
  // Agarrado: para cambiar de fila primero tiene que soltarse, y eso le cuesta el turno.
  if (p.move && p.move !== u.row && u.grappled) {
    const by = cb.units.find(x => x.key === u.grappled);
    const dc = by?.side === 'party' ? grappleDc(charOf(g, by)) : 10;
    const abil: Ability = (m.saves.str ?? 0) >= (m.saves.dex ?? 0) ? 'str' : 'dex';
    if (saveRoll(g, cb, u, abil, dc, abil === 'str' ? 'Fuerza' : 'Destreza')) { u.grappled = undefined; say(cb, `${u.name} se suelta.`, 'info'); }
    else say(cb, `${u.name} forcejea, pero sigue agarrado.`, 'info');
    endTurn(g, cb);
    return;
  }
  // Retirarse de la vanguardia con un personaje cuerpo a cuerpo delante provoca un ataque de oportunidad.
  if (p.move === 'back' && u.row === 'front') {
    const opp = oppFoe(cb, u);
    if (opp) { opportunity(g, cb, opp, u); if (checkEnd(g, cb)) return; if (!conscious(u)) { endTurn(g, cb); return; } }
  }
  if (p.move && p.move !== u.row && slip(g, cb, u)) { endTurn(g, cb); return; }
  if (p.move && p.move !== u.row) {
    const mate = p.swap ? cb.units.find(x => x.key === p.swap && conscious(x) && x.row === p.move && !x.grappled) : undefined;
    if (mate && !rowSpace(cb, 'enemy', p.move)) {
      mate.row = u.row;
      mate.plan = undefined;
      say(cb, `${mate.name} retrocede y deja su sitio a ${u.name}.`, 'info');
    }
    u.row = p.move;
    say(cb, p.move === 'back' ? `${u.name} retrocede a la retaguardia.` : `${u.name} avanza a la fila delantera.`, 'info');
  }
  if (p.kind === 'area') {
    const area = m.attacks.find(a => a.save)!;
    // Conjuros de X/día: se agota al gastar los usos; si no, espera la recarga.
    u.spent = (u.spent ?? 0) + 1;
    if (!area.save!.uses || u.spent >= area.save!.uses) u.recharge![area.name] = false;
    say(cb, `${u.name} usa ${area.name}.`, 'big');
    u.warn = u.aim = undefined;
    if (u.mon === DRAGON) u.breathNow = false;
    if (u.mon === 'Xiximanter') u.cool = true;
    let dmg = roll(g.rng, area.dice);
    if (u.mon === DRAGON && u.weakBreath) { u.weakBreath = false; dmg = Math.floor(dmg / 2); say(cb, 'El aire templado de las válvulas debilita el aliento: hace la mitad de daño.', 'info'); }
    // La bola de fuego de Xiximanter estalla también en la cornisa; la Onda de Orvane no llega allí (el autor 2026-12-05).
    const hit = u.mon === DRAGON ? cb.units.filter(x => p.targets.includes(x.key) && conscious(x))
      : cb.units.filter(x => x.side === 'party' && conscious(x) && (x.ledge ? u.mon === 'Xiximanter' : x.row === 'front'));
    // Vigilar también salta con los golpes en área sobre el aliado vigilado.
    for (const t of hit) {
      watchShot(g, cb, u, t);
      if (checkEnd(g, cb)) return;
      if (!conscious(u)) { endTurn(g, cb); return; }
    }
    if (!hit.length) say(cb, 'El golpe no alcanza a nadie: os habíais apartado a tiempo.', 'info');
    if (area.petrify) {
      for (const t of hit.filter(x => !x.stoning)) {
        let ok = saveRoll(g, cb, t, 'con', area.save!.dc, 'Constitución');
        // Espejo de acero: se le mira por el reflejo y la salvación se repite.
        if (!ok && t.side === 'party' && charOf(g, t).items.some(i => i.id === 'steel_mirror')) {
          say(cb, `${t.name} aparta la vista y mira al basilisco en el espejo de acero.`, 'info');
          ok = saveRoll(g, cb, t, 'con', area.save!.dc, 'Constitución');
        }
        if (!ok) { t.stoning = true; say(cb, `${t.name} empieza a volverse de piedra: queda apresado.`, 'big'); }
      }
      endTurn(g, cb);
      return;
    }
    for (const t of hit) {
      const ok = saveRoll(g, cb, t, area.save!.abil, area.save!.dc, area.save!.abil === 'con' ? 'Constitución' : 'Destreza');
      applyDamage(g, cb, t, ok ? Math.floor(dmg / 2) : dmg, area.type, u);
    }
    endTurn(g, cb);
    return;
  }
  if (p.kind === 'magic') {
    // Orvane: rayos abrasadores mientras le queden, luego descarga arcana.
    let t = cb.units.find(x => x.key === p.targets[0]);
    if (t?.hidden && !spot(g, cb, u, t)) t = chooseTarget(g, cb, u, cb.units.filter(x => x.side === 'party' && conscious(x) && !x.hidden), true);
    if (t) {
      watchShot(g, cb, u, t);
      if (checkEnd(g, cb)) return;
      if (!conscious(u)) { endTurn(g, cb); return; }
    }
    if (t) {
      if ((u.rays ?? 0) > 0) {
        u.rays!--;
        for (let i = 0; i < 3 && t.hp > 0 && !t.dead; i++) attack(g, cb, u, t, toOpts(m.attacks[0]));
      } else for (let i = 0; i < (m.multi ?? 1) && t.hp > 0 && !t.dead; i++) attack(g, cb, u, t, toOpts(m.attacks[2]));
    }
    endTurn(g, cb);
    return;
  }
  const ranged = p.kind === 'ranged';
  const atks = m.reach ? [m.attacks[0]] : m.attacks.filter(a => (ranged ? a.ranged : !a.ranged && !a.save));
  if (!atks.length) { endTurn(g, cb); return; }
  let told = false;
  const lost: string[] = [];
  // El Corazón Hueco había tensado las raíces bajo la retaguardia: esta vez llegan allí y trepan a la cornisa (el autor 2026-12-05).
  const roots = u.mon === 'Treant' && u.warn ? cb.units.filter(x => x.side === 'party' && conscious(x) && (x.row === 'back' || x.ledge)) : [];
  if (u.mon === 'Treant') u.warn = u.aim = undefined;
  for (let i = 0; i < p.targets.length; i++) {
    const pool = roots.length ? roots : reach(cb, u, ranged);
    let t = cb.units.find(x => x.key === p.targets[i] && pool.includes(x) && conscious(x));
    if (!t) t = chooseTarget(g, cb, u, pool.filter(x => !lost.includes(x.key)), ranged);
    // Jefe: a veces remata a un caído a su alcance (cuerpo a cuerpo contra un caído es crítico: dos fallos; el autor 2026-11-25).
    const down = !ranged && i === 0 && pool.length && bossUnit(g, cb, u)
      ? cb.units.find(x => x.side === 'party' && alive(x) && x.hp <= 0 && !x.ledge && (x.row === 'front' || !frontHeld(cb, 'party'))) : undefined;
    if (down && rand(g.rng) < 1 / 3) { t = down; say(cb, `${u.name} se vuelve hacia ${down.name}, que está en el suelo.`, 'big'); }
    if (!t) break;
    // Quien está escondido solo recibe el golpe si el enemigo le encuentra; si no, busca otro objetivo.
    if (t.hidden && !spot(g, cb, u, t)) {
      lost.push(t.key);
      t = chooseTarget(g, cb, u, pool.filter(x => !lost.includes(x.key) && !x.hidden), ranged);
      if (!t) continue;
    }
    // Cuerpo a cuerpo contra la retaguardia: se explica por qué llega.
    if (!ranged && !told && t.row === 'back' && !frontHeld(cb, 'party')) {
      told = true;
      say(cb, `No queda nadie delante: ${u.name} llega hasta ${t.name}.`, 'info');
    }
    const a = atks[i % atks.length];
    watchShot(g, cb, u, t);
    if (checkEnd(g, cb)) return;
    if (!conscious(u)) break;
    // Maltrecho (la mitad de sus PG o menos): algunos monstruos hacen menos daño (SRD 5.2.1).
    const hit = attack(g, cb, u, t, toOpts(a.bloodied && u.hp <= u.maxHp / 2 ? { ...a, dice: a.bloodied } : a));
    if (hit && a.curse && t.side === 'party' && !t.dead && !t.cursed) {
      t.cursed = true;
      say(cb, `${t.name} queda maldito por la momia: no podrá recuperar PG hasta que el templo le quite la maldición.`, 'big');
    }
    if (hit && u.mon === 'Treant' && u.half && conscious(t) && !t.restrained) {
      t.restrained = 13;
      say(cb, `Las raíces apresan a ${t.name} (Fuerza CD 13 para soltarse).`, 'big');
    }
    if (hit && a.paralyze && conscious(t) && !t.paralyzed && !saveRoll(g, cb, t, 'con', a.paralyze.dc, 'Constitución')) {
      // Basilisco: con el espejo de acero se le mira por el reflejo y la salvación se repite.
      const mirror = u.mon === 'Basilisk' && t.side === 'party' && charOf(g, t).items.some(it => it.id === 'steel_mirror');
      if (mirror) say(cb, `${t.name} aparta la vista y mira al basilisco en el espejo de acero.`, 'info');
      if (!mirror || !saveRoll(g, cb, t, 'con', a.paralyze.dc, 'Constitución')) {
        t.paralyzed = true;
        say(cb, u.mon === 'Basilisk' ? `${t.name} empieza a volverse de piedra y queda paralizado.` : `${t.name} queda paralizado.`, 'big');
      }
    }
    if (checkEnd(g, cb)) return;
  }
  endTurn(g, cb);
}

/** Lo que va a hacer un enemigo en su turno: se anuncia sobre su carta. */
export interface Plan { kind: 'melee' | 'ranged' | 'area' | 'magic'; targets: string[]; move?: Row; guard?: boolean;
  /** Compañero de delante con arma a distancia que le cede el sitio. */
  swap?: string;
  /** Trepa a la cornisa (Atletismo CD 12): a por quien está arriba o, un tirador, a disparar desde lo alto. */
  climb?: boolean;
  /** Rodea al grupo (el autor 2026-12-01): gasta su turno en correr hasta la espalda; desde el siguiente, pega a la retaguardia. */
  around?: boolean }

/** A quién alcanza un enemigo (cuerpo a cuerpo o a distancia), en la fila en que está. */
function reach(cb: Combat, u: Unit, ranged: boolean, row: Row = u.row): Unit[] {
  const m = MONSTERS[u.mon!];
  const all = cb.units.filter(x => x.side === 'party' && conscious(x));
  if (ranged) return all;
  // La cornisa: cuerpo a cuerpo, desde arriba solo a quien está arriba, y desde abajo a nadie de arriba (salvo Vharzûl, que vuela).
  if (u.ledge) return all.filter(x => x.ledge);
  const up = u.mon === DRAGON ? all : all.filter(x => !x.ledge);
  // Con alcance (SRD: 3 m), a quien está en el flanco solo si es el del extremo o el siguiente (el autor 2026-12-01).
  if (m.reach) { const front = up.filter(x => x.row === 'front'); return (front.length ? front : up).filter(x => seesFlank(cb, u, x, row, 2)); }
  // La espalda: a la retaguardia y, si está vacía, a todos.
  if (u.rear) { const back = up.filter(x => x.row === 'back' && !x.flank); return back.length ? back : up; }
  // Desde su retaguardia solo alcanzan a quien les ha rodeado por el flanco, y solo el del extremo de ese lado.
  if (row !== 'front') return up.filter(x => x.flank && seesFlank(cb, u, x, row));
  return (frontHeld(cb, 'party') ? up.filter(x => x.row === 'front') : up).filter(x => seesFlank(cb, u, x, row));
}

/** Enemigo grande delante con un tirador suyo detrás: le cubre. */
const isGuard = (cb: Combat, u: Unit, row: Row) => row === 'front' && !u.rear && u.maxHp >= 30 && !MONSTERS[u.mon!].reach &&
  cb.units.some(x => x.side === 'enemy' && x !== u && conscious(x) && x.row === 'back' && !x.flank && !x.ledge && MONSTERS[x.mon!].attacks.some(a => a.ranged));

const planOk = (cb: Combat, u: Unit, p: Plan) => {
  if (u.mon === DRAGON && (p.kind === 'area') !== breathNow(cb, u)) return false;
  // El golpe anunciado de un jefe sale aunque ya no alcance a nadie (apartarse era la respuesta).
  if (p.kind === 'area' && isBoss(u) && u.warn) return true;
  if (p.kind === 'area') return cb.units.some(x => x.side === 'party' && conscious(x) && !x.ledge && (x.row === 'front' || u.mon === DRAGON));
  if (p.climb && p.kind === 'ranged') return !u.ledge && onLedge(cb, 'enemy').length < LEDGE_CAP && p.targets.every(k => cb.units.some(x => x.key === k && conscious(x)));
  if (p.climb) return !u.ledge && p.targets.length > 0 && p.targets.every(k => onLedge(cb, 'party').some(x => x.key === k));
  if (p.around) return !u.rear && !cb.units.some(x => x.rear && conscious(x)) && p.targets.every(k => cb.units.some(x => x.key === k && conscious(x) && inRow(x) && x.row === 'back'));
  if (p.move && p.move !== u.row && !rowSpace(cb, 'enemy', p.move) && !(p.swap && cb.units.some(x => x.key === p.swap && conscious(x) && x.row === p.move))) return false;
  const pool = p.kind === 'magic' ? cb.units.filter(x => x.side === 'party' && conscious(x)) : reach(cb, u, p.kind === 'ranged', p.move ?? u.row);
  return p.targets.length > 0 && p.targets.every(k => pool.some(x => x.key === k));
};

/** Decide la siguiente acción de un enemigo según su tipo y las filas. */
function decide(g: Game, cb: Combat, u: Unit): Plan | undefined {
  const m = MONSTERS[u.mon!];
  const up = cb.units.filter(x => x.side === 'party' && conscious(x));
  if (!up.length) return undefined;
  const times = Math.max(1, (u.heads ?? m.multi ?? 1) - (u.mon === HYDRA && cb.round === 1 && g.flags?.includes('c3_pteranodon') ? 1 : 0));
  const picks = (pool: Unit[], ranged: boolean) => {
    const out: string[] = [];
    // Un conjuro aparte del Ataque múltiple (Rayo nauseabundo de la saga cetrina) se lanza una sola vez.
    const n = ranged && m.attacks.filter(a => a.ranged).every(a => a.single) ? 1 : times;
    for (let i = 0; i < n; i++) { const t = chooseTarget(g, cb, u, pool, ranged); if (t) out.push(t.key); }
    return out;
  };
  if (m.reach) {
    // Raíces bajo la retaguardia (anunciadas): con todos los nudos rotos, solo un golpe.
    const back = u.warn ? up.filter(x => x.row === 'back' || x.ledge) : [];
    if (back.length) {
      const n = knotsUp(cb) ? times : 1;
      return { kind: 'melee', targets: Array.from({ length: n }, () => chooseTarget(g, cb, u, back)!.key) };
    }
    return { kind: 'melee', targets: picks(reach(cb, u, false), false) };
  }
  if (u.mon === DRAGON) {
    if (u.flying) return undefined;
    // Aliento en asaltos fijos (o al aterrizar) contra la fila anunciada; quien está escondido no es objetivo.
    if (breathNow(cb, u)) {
      const row = u.aim ?? breathAim(cb);
      // El aliento en cono también barre la cornisa (Vharzûl vuela: allí arriba nadie se libra).
      return { kind: 'area', targets: up.filter(x => (x.row === row || x.ledge) && !x.hidden).slice(0, 3).map(x => x.key) };
    }
    // Mientras su vanguardia aguante, espera detrás; cuando cae, avanza.
    if (u.row === 'back' && cb.units.some(x => x.side === 'enemy' && x !== u && conscious(x) && x.row === 'front')) return undefined;
    const targets = picks(reach(cb, u, false, 'front'), false);
    return targets.length ? { kind: 'melee', targets, move: u.row === 'back' ? 'front' : undefined } : undefined;
  }
  const area = m.attacks.find(a => a.save);
  const partyFront = up.filter(x => x.row === 'front' && !x.ledge);
  // Los jefes solo usan su golpe grande después de anunciarlo (ver bossWarn).
  if (area && isBoss(u)) { if (u.warn === area.name) return { kind: 'area', targets: partyFront.map(x => x.key) }; }
  else if (area && u.recharge![area.name] !== false && (partyFront.length >= 2 || m.ai !== 'caster') && partyFront.length)
    return { kind: 'area', targets: partyFront.map(x => x.key) };
  // Lanzador delante con alguien que le cubra: se retira a la retaguardia y lanza desde allí.
  const cover = cb.units.some(x => x.side === 'enemy' && x !== u && conscious(x) && x.row === 'front');
  if (m.ai === 'caster') {
    const t = chooseTarget(g, cb, u, up, true);
    if (!t) return undefined;
    return { kind: 'magic', targets: [t.key], move: u.row === 'front' && cover && rowSpace(cb, 'enemy', 'back') ? 'back' : undefined };
  }
  const melee = m.attacks.filter(a => !a.ranged && !a.save);
  const ranged = m.attacks.filter(a => a.ranged);
  // Cornisa y espalda: no cambian de fila. En la cornisa disparan, salvo que alguien haya trepado y tengan con qué pegarle.
  if (u.ledge || u.rear) {
    const climbers = u.ledge ? reach(cb, u, false) : [];
    const useRanged = u.ledge ? !(climbers.length && melee.length) && !!ranged.length : !melee.length && !!ranged.length;
    const targets = picks(reach(cb, u, useRanged), useRanged);
    return targets.length ? { kind: useRanged ? 'ranged' : 'melee', targets } : undefined;
  }
  // Alguien del grupo les ha rodeado por el flanco: los de la retaguardia con arma cuerpo a cuerpo se vuelven contra él.
  const flankers = u.row === 'back' ? reach(cb, u, false) : [];
  if (flankers.length && melee.length) return { kind: 'melee', targets: picks(flankers, false) };
  // Trepar a la cornisa (2026-11-30): cuerpo a cuerpo sin nadie a quien llegar abajo (o esperando hueco detrás).
  const upLedge = onLedge(cb, 'party');
  const climb = (): Plan | undefined => (upLedge.length && melee.length && u.mon !== DRAGON ? { kind: 'melee', targets: picks(upLedge, false), climb: true } : undefined);
  // Oportunistas (goblins y manadas) sin hueco delante: rodean al grupo para llegar a su retaguardia (uno cada vez, y avisando).
  const around = (): Plan | undefined => {
    if (!(m.ai === 'goblin' || m.packTactics) || cb.terrain === 'narrow' || isLeader(u) || cb.units.some(x => x.rear && conscious(x))) return undefined;
    const back = up.filter(x => inRow(x) && x.row === 'back' && !x.hidden && !x.invisible);
    const t = back.length ? chooseTarget(g, cb, u, back) : undefined;
    return t ? { kind: 'melee', targets: [t.key], around: true } : undefined;
  };
  // Tirador listo (goblins y sectarios) atrapado en la vanguardia sin sitio detrás: trepa a la cornisa a disparar desde lo alto.
  if (u.row === 'front' && ranged.length && (!melee.length || /arco|ballesta|bow/i.test(u.weapon ?? '')) && ['goblin', 'cultist'].includes(m.ai) && !isLeader(u) && ledgeOpen(cb) && onLedge(cb, 'enemy').length < LEDGE_CAP
    && !rowSpace(cb, 'enemy', 'back') && engaged(cb, u, up[0])) {
    const targets = picks(up, true);
    if (targets.length) return { kind: 'ranged', targets, climb: true };
  }
  let row = u.row;
  // Tirador malherido: se retira detrás si otro aguanta delante.
  const holds = cb.units.some(x => x.side === 'enemy' && x !== u && conscious(x) && x.row === 'front');
  if (row === 'front' && ranged.length && u.hp < u.maxHp / 2 && holds && rowSpace(cb, 'enemy', 'back')) row = 'back';
  const bow = !!u.weapon && /arco|ballesta|bow/i.test(u.weapon);
  const prefersRanged = !!ranged.length && (row === 'back' || bow);
  // Los de cuerpo a cuerpo que están detrás avanzan a buscar el hueco; si no lo hay, un tirador de delante se lo cede.
  let swap: string | undefined;
  if (!prefersRanged && row === 'back' && melee.length) {
    if (rowSpace(cb, 'enemy', 'front')) row = 'front';
    else {
      swap = cb.units.find(x => x.side === 'enemy' && x !== u && conscious(x) && x.row === 'front' && !x.rear && !x.ledge && x.mon !== DRAGON && !MONSTERS[x.mon!].reach && MONSTERS[x.mon!].attacks.some(a => a.ranged))?.key;
      if (swap) row = 'front';
      else { const c = climb() ?? around(); if (c) return c; }
    }
  }
  const useRanged = prefersRanged || row === 'back';
  if (useRanged ? !ranged.length : !melee.length) return undefined;
  const targets = picks(reach(cb, u, useRanged, row), useRanged);
  if (!targets.length) return climb();
  return { kind: useRanged ? 'ranged' : 'melee', targets, move: row !== u.row ? row : undefined, guard: isGuard(cb, u, row), swap: row !== u.row ? swap : undefined };
}

/**
 * Cómo se comporta un enemigo, en una o dos frases para su carta (sale de la misma IA que decide su turno).
 * Así se juega contra un plan y no contra un dado oculto.
 */
export function behaviorOf(g: Game, cb: Combat, u: Unit): string[] {
  if (u.side !== 'enemy' || !u.mon) return [];
  const m = MONSTERS[u.mon];
  const out: string[] = [];
  const first = (k?: string) => cb.units.find(x => x.key === k)?.name.split(' ')[0];
  if (m.piece) return pieceBehavior(cb);
  if (u.key === cb.runner && !cb.fired && livePiece(cb)) out.push(`Corre a ${cb.goal!.g.piece!.use ?? 'usar la pieza'}: tumbadlo o romped ${livePiece(cb)!.name.toLowerCase()} antes.`);
  if (m.knot) return ['Alimenta al Corazón: mientras quede algún nudo, el Corazón se cura y resiste el daño.'];
  if (u.mon === 'Shrieker') return ['No ataca: si chilla, atrae a otra criatura.'];
  if (cb.morale !== undefined && moraleFoe(u)) out.push(`Moral del grupo: ${cb.morale}/3. A la tercera, los malheridos huyen.`);
  if (u.warn) out.push(`Prepara ${u.mon === 'Treant' ? 'un golpe de raíz' : m.attacks.find(a => a.name === u.warn)?.name ?? u.warn} contra ${warnZone(cb, u)}.`);
  if (u.ritual) out.push(`Canaliza un ritual: ${u.ritual.n}/${u.ritual.of}. Si le dañáis, puede perder el hilo (salvación de Constitución).`);
  if (u.flying) out.push('En vuelo: solo se le alcanza a distancia o con conjuros.');
  if (u.ledge) out.push(`En la cornisa: media cobertura (+2 CA) contra disparos. Cuerpo a cuerpo hay que trepar (Atletismo CD ${ledgeDc(cb)}).`);
  if (u.rear) out.push('Ha llegado por la espalda: lucha cuerpo a cuerpo con vuestra retaguardia.');
  if (isBoss(u)) {
    if (u.mon === 'Treant') out.push(u.half ? 'Sus raíces apresan a quien golpean.' : 'Cada pocos asaltos brota un arbusto despertado.');
    else if (u.mon === 'Orvane') out.push(u.half ? 'Va a por el más débil.' : 'Se protege con Escudo y ataca al de menor CA.');
    else if (u.mon === 'Xiximanter') out.push(u.half ? 'Se centra en quien más daño le ha hecho.' : 'Ataca al de menor CA desde detrás de sus siervos.');
    else if (u.mon === DRAGON) out.push('Espera detrás mientras le cubren; su aliento sale cada pocos asaltos.');
    else if (u.mon === HYDRA) out.push(`${u.heads} cabezas: un mordisco por cabeza. Con 25 de daño en un mismo turno pierde una. Al acabar su turno le crecen dos por cada una perdida (y recupera 20 PG), salvo que haya recibido fuego.`);
    out.push('Puede rematar a un caído que tenga a su alcance.');
    return out;
  }
  if (m.ai === 'goblin') {
    const lead = cb.units.some(x => x.side === 'enemy' && conscious(x) && isLeader(x) && MONSTERS[x.mon!].ai === 'goblin' && x !== u);
    out.push(isLeader(u) ? 'Jefe de su grupo: si cae, los demás huyen antes.' : lead ? 'Huye si cae su jefe o si queda malherido.' : 'Va a por el más débil y huye si queda malherido.');
  } else if (m.ai === 'undead') out.push(first(u.prey) ? `No suelta a ${first(u.prey)} hasta que caiga.` : 'Elige a alguien de delante y no lo suelta hasta que cae.');
  else if (m.ai === 'caster') out.push('Se retira detrás si alguien le cubre y ataca al de menor CA.');
  else if (m.ai === 'cultist') out.push(isLeader(u) ? 'Sus seguidores le defienden.' : 'Defiende a su líder: va a por quien le hiera.');
  else if (m.packTactics) out.push('Caza en manada: va a por el más débil.');
  else out.push(first(u.lastHitBy) ? `Se revuelve contra ${first(u.lastHitBy)}, que le ha herido.` : 'Se revuelve contra quien le hiera.');
  if (m.attacks.some(a => a.ranged) && !m.attacks.every(a => a.ranged)) out.push('Si queda malherido y alguien le cubre, se retira a disparar desde atrás.');
  return out;
}

/** Fila a la que apunta el aliento de Vharzûl: la que tenga más personajes a la vista (si empatan, la delantera). */
function breathAim(cb: Combat): Row {
  const n = (r: Row) => cb.units.filter(x => x.side === 'party' && conscious(x) && x.row === r && !x.hidden).length;
  return n('back') > n('front') ? 'back' : 'front';
}

/**
 * Zonas a las que llega el golpe anunciado de un jefe (el autor 2026-12-05): el flanco cuenta como vanguardia;
 * la bola de fuego, el aliento y las raíces llegan también a la cornisa; la Onda de Orvane, no.
 */
export function warnZone(cb: Combat, u: Unit): string {
  const parts = u.mon === 'Treant' || u.aim === 'back' ? ['la retaguardia'] : ['la vanguardia', 'el flanco'];
  if (u.mon !== 'Orvane' && ledgeOpen(cb)) parts.push('la cornisa');
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0];
}

/**
 * Al acabar su turno, cada jefe anuncia el golpe grande del turno siguiente (diseño de jefes del 23-nov):
 * Orvane recarga la Onda, el Corazón tensa raíces bajo la retaguardia, Vharzûl toma aire y Xiximanter traza runas.
 */
function bossWarn(g: Game, cb: Combat, u: Unit) {
  const m = MONSTERS[u.mon!];
  const area = m.attacks.find(a => a.save);
  if (u.warn) return;
  if (u.mon === 'Orvane' && area) {
    // Sin los planos de la cisterna (sótano de Hondaroca) no recarga la Onda: solo la usa una vez.
    if (u.recharge![area.name] === false && !g.flags?.includes('zx_planos') && die(g.rng, 6) >= area.save!.recharge!) u.recharge![area.name] = true;
    if (u.recharge![area.name] !== false) { u.warn = area.name; say(cb, `Orvane reúne energía: el próximo turno estallará contra ${warnZone(cb, u)}.`, 'big'); }
  } else if (u.mon === 'Xiximanter' && area) {
    // Una bola de fuego anunciada cada dos turnos, mientras le queden.
    if (u.cool) u.cool = false;
    else if ((u.spent ?? 0) < (area.save!.uses ?? 1) && u.recharge![area.name] !== false) {
      u.warn = area.name;
      say(cb, `Xiximanter traza runas de fuego: el próximo turno, bola de fuego contra ${warnZone(cb, u)}.`, 'big');
    }
  } else if (u.mon === DRAGON && !u.flying) {
    if (breathRound({ ...cb, round: cb.round + 1 })) { u.warn = area!.name; u.aim = breathAim(cb); say(cb, `Vharzûl toma aire: su aliento irá contra ${warnZone(cb, u)}.`, 'big'); }
  } else if (u.mon === DRAGON && u.flying) {
    u.warn = area!.name; u.aim = breathAim(cb);
    say(cb, `Vharzûl vuela en círculos y toma aire: al bajar, su aliento irá contra ${warnZone(cb, u)}.`, 'big');
  } else if (u.mon === 'Treant' && rootRound(cb.round + 1)) {
    u.warn = 'Raíz'; u.aim = 'back';
    say(cb, `Las raíces se tensan bajo la retaguardia: el próximo turno el Corazón golpeará ${warnZone(cb, u)}.`, 'big');
  }
}

/** Anuncia (o corrige) lo que harán los enemigos: se llama al empezar cada turno y tras cada acción. */
export function planAll(g: Game, cb: Combat) {
  // Sin nadie delante que le tape, quien estaba escondido queda a la vista (el autor 2026-12-05).
  for (const u of cb.units) if (u.side === 'party' && u.hidden && conscious(u) && cb.terrain !== 'smoke' && !covered(cb, u)) { u.hidden = undefined; say(cb, `Ya no queda nadie en la vanguardia: ${u.name} queda a la vista.`, 'info'); }
  for (const u of cb.units) {
    if (u.side !== 'enemy' || !conscious(u) || u.asleep || u.paralyzed || u.restrained || u.flank || u.ritual || runsNow(cb, u)) { u.plan = undefined; continue; }
    if (!u.plan || !planOk(cb, u, u.plan)) u.plan = decide(g, cb, u);
    else if (u.plan.kind === 'melee' || u.plan.kind === 'ranged') u.plan.guard = isGuard(cb, u, u.plan.move ?? u.row);
  }
}

/** Jefe de su grupo (jefe goblin, Orvane, la bruja…): varios ataques o conjuros. */
/** El jefe de la zona: el enemigo de más PX en el combate del jefe. */
const bossUnit = (g: Game, cb: Combat, u: Unit) => cb.encounters.includes(bossEncounter(g.zone)) &&
  u === cb.units.filter(x => x.side === 'enemy' && x.mon).sort((a, b) => MONSTERS[b.mon!].xp - MONSTERS[a.mon!].xp)[0];
const isLeader = (x: Unit) => !!x.mon && (MONSTERS[x.mon].ai === 'caster' || (MONSTERS[x.mon].multi ?? 1) >= 2);
/** Ha caído el jefe de su misma familia (y él no es jefe). */
const leaderDown = (cb: Combat, u: Unit) => !isLeader(u) && cb.units.some(x => x.side === 'enemy' && x.dead && isLeader(x) && MONSTERS[x.mon!].ai === MONSTERS[u.mon!].ai);

const toOpts = (a: MonsterAttack): AtkOpts => {
  const m = a.dice.match(/^(.*?)([+-]\d+)?$/)!;
  return { name: a.name, toHit: a.bonus, dice: m[1], bonus: m[2] ? +m[2] : 0, type: a.type, ranged: !!a.ranged, extra: a.extra, poisons: a.poisons };
};

/**
 * Envenenado (SRD 5.2.1): solo lo dejan los ataques que lo dicen, como Rayo nauseabundo, y dura hasta el final del
 * siguiente turno de quien lo lanzó (o hasta curarse con un antídoto). El daño de veneno, por sí solo, no envenena.
 */
function poison(cb: Combat, by: Unit, t: Unit) {
  if (t.side !== 'party' || t.hp <= 0) return;
  Object.assign(t, { poisoned: true, poisonBy: by.key, poisonTurn: cb.turn });
  say(cb, `${t.name} queda envenenado: ataca con desventaja hasta el final del siguiente turno de ${by.name}.`, 'big');
}

function chooseTarget(g: Game, cb: Combat, u: Unit, opts: Unit[], ranged = false): Unit | undefined {
  const up = opts.filter(conscious);
  let pool = up.length ? up : opts;
  if (!pool.length) return undefined;
  const ai = MONSTERS[u.mon!].ai;
  // Oportunistas (goblins, sectarios y manadas): si alguien se ha quedado solo en un flanco a su alcance, van a por él.
  if (!ranged && (ai === 'goblin' || ai === 'cultist' || MONSTERS[u.mon!].packTactics)) { const lone = pool.filter(x => aloneFlank(cb, x)); if (lone.length) pool = lone; }
  const weakest = (l: Unit[]) => [...l].sort((a, b) => a.hp - b.hp)[0];
  // Los tiradores apuntan a la retaguardia (magos y clérigos primero) si hay alguien allí.
  if (ranged && ai !== 'caster') {
    const back = pool.filter(x => x.row === 'back');
    if (back.length) {
      const soft = back.filter(x => x.side === 'party' && ['wizard', 'cleric'].includes(charOf(g, x).cls));
      pool = soft.length ? soft : back;
    }
  }
  if (ai === 'goblin') return weakest(pool);
  // Manadas (ratas, lobos) y cualquiera que ya no tenga a nadie delante: a por el más débil.
  if (MONSTERS[u.mon!].packTactics || (!ranged && !frontHeld(cb, 'party'))) return weakest(pool);
  if (ai === 'beast') return pool.find(x => x.key === u.lastHitBy) ?? pick(g.rng, pool);
  if (u.half && u.mon === 'Orvane') return weakest(pool);
  if (u.half && u.mon === 'Xiximanter') return [...pool].sort((a, b) => (u.dmgBy?.[b.key] ?? 0) - (u.dmgBy?.[a.key] ?? 0) || a.hp - b.hp)[0];
  if (ai === 'caster') return [...pool].sort((a, b) => a.ac - b.ac || a.hp - b.hp)[0];
  // Sectarios: defienden a su líder y van a por quien le ha herido.
  if (ai === 'cultist') {
    const lead = cb.units.find(x => x.side === 'enemy' && x !== u && alive(x) && isLeader(x) && x.lastHitBy);
    const foe = lead && pool.find(x => x.key === lead.lastHitBy);
    if (foe) return foe;
  }
  // No muertos: eligen al más cercano y no lo sueltan hasta que cae.
  if (ai === 'undead') {
    const prey = pool.find(x => x.key === u.prey);
    if (prey) return prey;
    const front = pool.filter(x => x.row === 'front');
    const t = pick(g.rng, front.length ? front : pool);
    u.prey = t.key;
    return t;
  }
  return pick(g.rng, pool);
}
