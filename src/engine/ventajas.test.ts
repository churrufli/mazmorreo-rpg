// Ventajas y desventajas revisadas (el autor 2026-12-02).
import { newGame, Game } from './game';
import { enterZone, zoneById, bossEncounter } from './dungeon';
import { actionsFor, advFor, Combat, flankSideOf, moveInfo, startCombat, Unit } from './combat';
import { createAlly } from './rules';
import { GOALS } from '../data/objetivos';

function party(zone: string, variant: number): Game {
  const g = newGame(1, 'Prueba', 'ranger', 'human');
  g.rng.seed = 11;
  g.variant = variant;
  for (const a of ['tiko', 'brunna', 'edmund']) g.party.push(createAlly(a, 3, 900));
  enterZone(g, zone);
  return g;
}
const normal = (zone: string) => zoneById(zone).rooms.flatMap(r => r.contents as any[]).filter((c: any) => c.type === 'encounter').map((c: any) => c.id as string)
  .filter(id => id !== bossEncounter(zone) && !GOALS.some(x => x.enc === id));
const foes = (cb: Combat) => cb.units.filter(u => u.side === 'enemy' && u.hp > 0);
/** Un combate normal con enemigos delante y detrás. */
function find(): { g: Game; cb: Combat } {
  for (let v = 1; v < 50; v++) for (const z of ['z1', 'z2', 'b1']) for (const id of normal(z)) {
    const g = party(z, v);
    const cb = startCombat(g, id);
    if (cb.site || cb.terrain === 'narrow') continue;
    const f = foes(cb);
    if (f.some(u => u.row === 'back') && f.some(u => u.row === 'front')) return { g, cb };
  }
  throw new Error('sin combate');
}
const hero = (cb: Combat) => cb.units.find(u => u.side === 'party')!;
/** El hero solo en el flanco derecho; devuelve el del extremo de cada fila enemiga. */
function toFlank(cb: Combat): { h: Unit; front: Unit; back: Unit } {
  const h = hero(cb);
  h.flank = true;
  h.flankAt = 'right';
  for (const u of cb.units) if (u.side === 'party' && u !== h) { u.flank = false; u.ledge = false; }
  const edge = (r: string) => { const l = foes(cb).filter(u => u.row === r && !u.flank && !u.ledge && !u.rear); return flankSideOf(cb, h) === 'left' ? l[0] : l[l.length - 1]; };
  return { h, front: edge('front'), back: edge('back') };
}

describe('ventajas y desventajas', () => {
  it('desde el flanco se dispara con desventaja por el enemigo de al lado, salvo si duerme o está paralizado', () => {
    const { cb } = find();
    const { h, front, back } = toFlank(cb);
    expect(advFor(cb, h, back, true).down).toContain(`${back.name} a tu lado`);
    for (const u of [front, back]) u.asleep = true;
    expect(advFor(cb, h, back, true).down.some(w => w.endsWith(' a tu lado'))).toBe(false);
    for (const u of [front, back]) { u.asleep = false; u.paralyzed = true; }
    expect(advFor(cb, h, back, true).down.some(w => w.endsWith(' a tu lado'))).toBe(false);
  });

  it('solo en el flanco: ventaja para quien pega cuerpo a cuerpo, no para quien dispara', () => {
    const { cb } = find();
    const { h, front } = toFlank(cb);
    expect(advFor(cb, front, h, false).up).toContain('solo en el flanco');
    expect(advFor(cb, front, h, true).up).not.toContain('solo en el flanco');
  });

  it('MOVER avisa al tirador de que en el flanco y en la vanguardia disparará con desventaja', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'back';
    cb.turn = cb.order.indexOf(h.key);
    cb.acted = cb.bonus = cb.moved = false;
    const moves = actionsFor(g, cb).filter(a => a.id === 'row' || a.id.startsWith('flank'));
    expect(moves.length).toBeGreaterThan(0);
    for (const a of moves) expect(moveInfo(g, cb, a)).toContain('disparar, con desventaja');
  });

  it('con la retaguardia vacía, el de la espalda está al lado de la vanguardia', () => {
    const { cb } = find();
    const h = hero(cb);
    const party = cb.units.filter(u => u.side === 'party');
    for (const u of party) { u.flank = false; u.ledge = false; u.row = 'front'; }
    const f = foes(cb);
    const r = f[f.length - 1];
    r.rear = true;
    r.row = 'front';
    for (const u of f) if (u !== r) u.hp = 0;
    const t = f[0];
    t.hp = 1; t.asleep = true;
    expect(advFor(cb, h, t, true).down).toContain(`${r.name} a tu lado`);
    const other = party.find(u => u !== h)!;
    other.row = 'back';
    expect(advFor(cb, h, t, true).down.some(w => w.endsWith(' a tu lado'))).toBe(false);
  });
});
