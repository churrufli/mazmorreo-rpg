// Estudio de estrategias (solo informativo, el autor 2026-12-01): cada combate normal de las cuatro aventuras, desde PG
// llenos al empezar cada zona y sin descansar dentro de ella, con grupos de 1 a 4 personajes y cinco formas de jugar. Mide victorias y PG perdidos.
// Ejecutar con: ESTRATEGIAS=1 npx jest estrategias --runInBand (N = semillas por zona, 3 por defecto; ONLY=tumba para una sola).
import { newGame, Game } from './game';
import { bossEncounter, enterZone, zoneById } from './dungeon';
import { Action, actionsFor, autoTurn, charOf, Combat, current, endTurn, enemyTurn, perform, startCombat, targetsFor, Unit } from './combat';
import { createAlly, raiseTo } from './rules';
import { ClassId } from '../data/srd';
import { ADV_LIST } from './aventuras';
declare const process: { env: Record<string, string | undefined> };

const run = process.env.ESTRATEGIAS ? test : test.skip;
const N = Number(process.env.N ?? 3);
type Strat = 'estatica' | 'flanco' | 'cornisa' | 'defensa' | 'agresiva';
const STRATS: Strat[] = ['estatica', 'flanco', 'cornisa', 'defensa', 'agresiva'];
const MELEE: ClassId[] = ['fighter', 'paladin', 'barbarian', 'rogue'] as ClassId[];
const ADVS: [string, 'hondaroca' | 'corazon_hueco' | 'montana' | 'tumba', number][] = [['z', 'hondaroca', 2], ['b', 'corazon_hueco', 3], ['m', 'montana', 4], ['s', 'tumba', 5]];

function party(adv: (typeof ADVS)[number], size: number, seed: number, zone: string): Game {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = seed;
  g.variant = seed;
  raiseTo(g.party[0], adv[2]);
  const allies = ADV_LIST.find(a => a.id === adv[1])!.data.allies.map((a: any) => a.id as string);
  for (const id of allies.slice(0, size - 1)) g.party.push(createAlly(id, adv[2], 0, adv[1]));
  enterZone(g, zone);
  return g;
}

const has = (g: Game, cb: Combat, id: string) => actionsFor(g, cb).find(a => (a.id === id || a.id.startsWith(`${id}:`)) && !a.off);
const go = (g: Game, cb: Combat, a?: Action, t?: Unit) => { if (a && !cb.result) perform(g, cb, a, t?.key); };

function turn(g: Game, cb: Combat, s: Strat) {
  const u = current(cb);
  const c = charOf(g, u);
  const melee = MELEE.includes(c.cls);
  const mates = cb.units.filter(x => x.side === 'party' && x !== u && x.hp > 0 && !x.dead);
  const foes = cb.units.filter(x => x.side === 'enemy' && x.hp > 0 && !x.dead && !x.fled);
  if (s !== 'estatica' && !cb.moved && !u.flank && !u.ledge) {
    const wantFront = s === 'agresiva' || melee;
    if (wantFront !== (u.row === 'front')) go(g, cb, has(g, cb, 'row'));
    if (s === 'flanco' && melee && u.hp > u.maxHp * 0.5 && mates.some(x => x.row === 'front' && !x.flank && !x.ledge) && !mates.some(x => x.flank) && foes.length >= 2) go(g, cb, has(g, cb, 'flank'));
    if (s === 'cornisa' && !melee) go(g, cb, has(g, cb, 'ledge'));
  }
  // Curarse a tiempo y levantar a los caídos.
  const pot = actionsFor(g, cb).find(a => a.id.startsWith('potion') && a.heal && !a.off);
  if (pot && u.hp < u.maxHp / 3) go(g, cb, pot, u);
  const down = cb.units.find(x => x.side === 'party' && x.hp <= 0 && !x.dead);
  const hw = has(g, cb, 'healing_word') ?? has(g, cb, 'cure');
  if (down && hw && !cb.acted) go(g, cb, hw, down);
  // Defensa: quien está delante protege a un aliado de la retaguardia malherido.
  if (s === 'defensa' && !cb.acted) {
    const pr = has(g, cb, 'protect');
    // Solo cuando no tiene a nadie a quien pegar cuerpo a cuerpo: Proteger cuesta la acción.
    const idle = !actionsFor(g, cb).some(a => a.target === 'enemy-melee' && a.id.startsWith('atk:') && targetsFor(cb, a).length);
    const weak = pr && targetsFor(cb, pr).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
    if (pr && weak && idle) go(g, cb, pr, weak);
  }
  if (!cb.acted && !cb.result) {
    const PRI = ['fireball', 'magic_missile', 'guiding_bolt', 'scorching', 'eldritch', 'infernal_bolt', 'fire_bolt', 'sacred_flame', 'ray_frost'];
    const atks = actionsFor(g, cb).filter(a => !a.off && a.cost === 'action' && (a.id.startsWith('atk:') || PRI.includes(a.id)) && targetsFor(cb, a).length);
    const rank = (a: Action) => (PRI.includes(a.id) ? PRI.indexOf(a.id) : a.target === 'enemy-melee' ? 20 : 30);
    const a = atks.sort((x, y) => rank(x) - rank(y))[0];
    if (a) go(g, cb, a, [...targetsFor(cb, a)].sort((x, y) => x.hp - y.hp)[0]);
  }
  if (!cb.result) endTurn(g, cb);
}

function fight(g: Game, id: string, s: Strat): { win: boolean; lost: number } {
  const cb = startCombat(g, id);
  const max0 = cb.units.filter(u => u.side === 'party').reduce((a, u) => a + u.maxHp, 0);
  const hp0 = cb.units.filter(u => u.side === 'party').reduce((a, u) => a + Math.max(0, u.hp), 0);
  for (let i = 0; i < 1500 && !cb.result; i++) {
    if (autoTurn(cb)) enemyTurn(g, cb);
    else turn(g, cb, s);
  }
  const hp1 = cb.units.filter(u => u.side === 'party' && !u.dead).reduce((a, u) => a + Math.max(0, u.hp), 0);
  return { win: cb.result === 'win', lost: (hp0 - hp1) / max0 };
}

/** Una zona entera, combate tras combate y sin descansar: hasta dónde llega el grupo. */
function streak(adv: (typeof ADVS)[number], size: number, seed: number, z: string, ids: string[], s: Strat) {
  const g = party(adv, size, seed, z);
  let won = 0, lost = 0;
  for (const id of ids) {
    const r = fight(g, id, s);
    lost += r.lost;
    if (!r.win || !g.party.some(c => !c.dead && c.hp > 0)) break;
    won++;
  }
  return { won, all: won === ids.length, lost: lost / Math.max(1, won) };
}

run('estrategias', () => {
  const out: string[] = [];
  for (const adv of ADVS.filter(a => !process.env.ONLY || process.env.ONLY.includes(a[1]))) {
    const zones = zoneById ? ['1', '2', '3', '4'].map(n => `${adv[0]}${n}`).filter(z => { try { return !!zoneById(z); } catch { return false; } }) : [];
    const encs = zones.flatMap(z => zoneById(z).rooms.flatMap(r => r.contents as any[]).filter((c: any) => c.type === 'encounter' && c.id !== bossEncounter(z)).map((c: any) => [z, c.id as string] as const));
    for (let size = 1; size <= 4; size++) {
      const row: string[] = [];
      for (const s of STRATS) {
        let zonesOk = 0, n = 0, won = 0, lost = 0;
        for (const z of zones) {
          const ids = encs.filter(e => e[0] === z).map(e => e[1]);
          for (let k = 1; k <= N; k++) {
            const r = streak(adv, size, k * 7919, z, ids, s);
            n++; if (r.all) zonesOk++; won += r.won; lost += r.lost;
          }
        }
        row.push(`${s} ${Math.round((zonesOk / n) * 100)}% zonas, ${(won / n).toFixed(1)} combates, −${Math.round((lost / n) * 100)}% PG/combate`);
      }
      out.push(`${adv[1]} · ${size} pj · ${row.join(' · ')}`);
    }
  }
  console.log(out.join('\n'));
});
