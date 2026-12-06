// Combate táctico por posiciones (el autor 2026-12-01): regla única de «estar al lado», flanqueo, altura, Proteger,
// Correr hasta el flanco, Acción astuta, cornisa con sitio para dos y enemigos que rodean al grupo.
import { newGame, Game } from './game';
import { enterZone, zoneById, bossEncounter } from './dungeon';
import { actionsFor, adjacent, charOf, Combat, enemyTurn, moveInfo, perform, planAll, preview, startCombat, targetsFor, Unit } from './combat';
import { createAlly } from './rules';
import { GOALS } from '../data/objetivos';
import { MONSTERS } from '../data/srd';

function party(zone: string, variant: number, cls: 'fighter' | 'rogue' = 'fighter'): Game {
  const g = newGame(1, 'Prueba', cls, 'human');
  g.rng.seed = 11;
  g.variant = variant;
  for (const a of ['tiko', 'brunna', 'edmund']) g.party.push(createAlly(a, 3, 900));
  for (const c of g.party) c.level = Math.max(c.level, 3);
  enterZone(g, zone);
  return g;
}
const normal = (zone: string) => zoneById(zone).rooms.flatMap(r => r.contents as any[]).filter((c: any) => c.type === 'encounter').map((c: any) => c.id as string)
  .filter(id => id !== bossEncounter(zone) && !GOALS.some(x => x.enc === id));
const foes = (cb: Combat) => cb.units.filter(u => u.side === 'enemy' && u.hp > 0 && !u.dead);
const row = (cb: Combat, r: 'front' | 'back') => foes(cb).filter(u => u.row === r && !u.flank && !u.ledge && !u.rear);
/** Combate normal sin sitio especial, con dos enemigos delante y alguno detrás. */
function find(cls: 'fighter' | 'rogue' = 'fighter'): { g: Game; cb: Combat } {
  for (let v = 1; v < 60; v++) for (const z of ['z1', 'z2', 'b1', 'm1', 's1']) for (const id of normal(z)) {
    const g = party(z, v, cls);
    const cb = startCombat(g, id);
    if (cb.site || cb.terrain || cb.goal) continue;
    if (row(cb, 'front').length >= 2 && row(cb, 'back').length && row(cb, 'front').every(u => MONSTERS[u.mon!].attacks.some(a => !a.ranged && !a.save) && !MONSTERS[u.mon!].reach)) return { g, cb };
  }
  throw new Error('sin combate');
}
const hero = (cb: Combat) => cb.units.find(u => u.side === 'party')!;
const turnOf = (cb: Combat, u: Unit) => { cb.turn = cb.order.indexOf(u.key); cb.acted = cb.bonus = cb.moved = false; };
const act = (g: Game, cb: Combat, id: string) => actionsFor(g, cb).find(a => a.id === id || a.id.startsWith(`${id}:`));
const meleeAtk = (g: Game, cb: Combat) => actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;
const toFlank = (cb: Combat, u: Unit, sd: 'left' | 'right' = 'left') => { u.flank = true; u.flankAt = sd; u.row = 'front'; };

describe('combate táctico por posiciones', () => {
  it('estar al lado: desde el flanco, solo el del extremo de cada fila; vanguardia con vanguardia; cornisa con cornisa', () => {
    const { cb } = find();
    const h = hero(cb);
    toFlank(cb, h);
    const [f0, f1] = row(cb, 'front');
    expect(adjacent(cb, h, f0)).toBe(true);
    expect(adjacent(cb, h, f1)).toBe(false);
    expect(adjacent(cb, h, row(cb, 'back')[0])).toBe(true);
    // Cae el del extremo: el siguiente queda expuesto.
    f0.hp = 0;
    expect(adjacent(cb, h, f1)).toBe(true);
    const other = cb.units.filter(u => u.side === 'party')[1];
    other.row = 'front';
    expect(adjacent(cb, other, f1)).toBe(true);
    other.ledge = true;
    expect(adjacent(cb, other, f1)).toBe(false);
  });

  it('volver del flanco con un enemigo al lado provoca su ataque de oportunidad (salvo Destrabarse)', () => {
    const { g, cb } = find();
    const h = hero(cb);
    toFlank(cb, h);
    h.hp = h.maxHp = 999;
    turnOf(cb, h);
    expect(moveInfo(g, cb, act(g, cb, 'flank')!)).toMatch(/ataque de oportunidad/);
    perform(g, cb, act(g, cb, 'flank')!);
    expect(cb.log.some(l => /ataque de oportunidad/.test(l.t))).toBe(true);
    expect(h.flank).toBe(false);
  });

  it('flanqueo: +2 cuerpo a cuerpo desde el flanco si un aliado de la vanguardia tiene al mismo enemigo; sin él, nada', () => {
    const { g, cb } = find();
    const h = hero(cb);
    const mates = cb.units.filter(u => u.side === 'party' && u !== h);
    toFlank(cb, h);
    mates[0].row = 'front';
    turnOf(cb, h);
    const edge = row(cb, 'front')[0];
    expect(preview(g, cb, meleeAtk(g, cb), edge)!.why).toContain('flanqueo: +2');
    // El de la retaguardia enemiga no tiene a nadie de la vanguardia al lado.
    expect(preview(g, cb, meleeAtk(g, cb), row(cb, 'back')[0])!.why).not.toContain('flanqueo: +2');
    for (const m of mates) m.row = 'back';
    expect(preview(g, cb, meleeAtk(g, cb), edge)!.why).not.toContain('flanqueo: +2');
  });

  it('altura: +2 a distancia desde la cornisa a los de abajo, no si alguien te tiene encima', () => {
    const { g, cb } = find();
    const archer = cb.units.find(u => u.side === 'party' && (turnOf(cb, u), actionsFor(g, cb).some(a => a.id.startsWith('atk:') && a.target === 'enemy')))!;
    archer.ledge = true;
    turnOf(cb, archer);
    const shot = actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy')!;
    const t = row(cb, 'back')[0];
    expect(preview(g, cb, shot, t)!.why).toContain('altura: +2');
    row(cb, 'front')[0].ledge = true;
    expect(preview(g, cb, shot, t)!.why).not.toContain('altura: +2');
  });

  it('en la cornisa caben dos personajes; con suelo resbaladizo se trepa con CD 15', () => {
    const { g, cb } = find();
    const [a, b, c] = cb.units.filter(u => u.side === 'party');
    a.ledge = b.ledge = true;
    turnOf(cb, c);
    expect(act(g, cb, 'ledge')!.off).toMatch(/llena/);
    a.ledge = false;
    cb.terrain = 'slippery';
    expect(act(g, cb, 'ledge')!.off).toBeFalsy();
    expect(act(g, cb, 'ledge')!.detail).toMatch(/CD 15/);
  });

  it('desde la retaguardia, ir al flanco es Correr: gasta también la acción', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'back';
    turnOf(cb, h);
    const fl = act(g, cb, 'flank')!;
    expect(fl.dash).toBe(true);
    perform(g, cb, fl);
    expect(h.flank).toBe(true);
    expect(cb.acted).toBe(true);
    // Sin acción no se puede.
    h.flank = false; h.row = 'back';
    cb.moved = false;
    expect(act(g, cb, 'flank')).toBeUndefined();
  });

  it('orco: Correr hasta el flanco gasta la adicional y un uso de Descarga de adrenalina, con sus PG temporales', () => {
    const { g, cb } = find();
    const h = hero(cb);
    const c = charOf(g, h);
    c.species = 'orc';
    c.racial = 1;
    h.row = 'back';
    h.temp = 0;
    turnOf(cb, h);
    const fl = act(g, cb, 'flank')!;
    expect(fl.detail).toMatch(/Descarga de adrenalina/);
    perform(g, cb, fl);
    expect([h.flank, cb.acted, cb.bonus, c.racial, h.temp]).toEqual([true, false, true, 0, 2]);
    // Sin usos, vuelve a gastar la acción.
    h.flank = false; h.row = 'back';
    turnOf(cb, h);
    perform(g, cb, act(g, cb, 'flank')!);
    expect(cb.acted).toBe(true);
  });

  it('Acción astuta del pícaro: Correr y Destrabarse con la acción adicional', () => {
    const { g, cb } = find('rogue');
    const h = hero(cb);
    expect(charOf(g, h).cls).toBe('rogue');
    charOf(g, h).level = 2;
    h.row = 'front';
    turnOf(cb, h);
    expect(act(g, cb, 'disengage:bonus')?.cost).toBe('bonus');
    h.row = 'back';
    perform(g, cb, act(g, cb, 'flank')!);
    expect(cb.bonus).toBe(true);
    expect(cb.acted).toBe(false);
  });

  it('Proteger: desde la vanguardia, el primer ataque contra el aliado protegido tiene desventaja y gasta la reacción', () => {
    const { g, cb } = find();
    const h = hero(cb);
    const ward = cb.units.filter(u => u.side === 'party' && u !== h)[0];
    h.row = 'front';
    ward.row = 'back';
    ward.hp = ward.maxHp = 999;
    turnOf(cb, h);
    const pr = act(g, cb, 'protect')!;
    expect(targetsFor(cb, pr)).toContain(ward);
    perform(g, cb, pr, ward.key);
    expect(h.protects).toBe(ward.key);
    // Un enemigo le ataca (aunque sea a distancia): sale con desventaja y Proteger se gasta.
    const e = row(cb, 'back')[0];
    for (const x of cb.units) if (x.side === 'party' && x !== ward && x !== h) { x.hp = 0; x.dead = true; }
    e.plan = { kind: MONSTERS[e.mon!].attacks.some(a => a.ranged) ? 'ranged' : 'magic', targets: [ward.key] };
    const before = cb.log.length;
    cb.turn = cb.order.indexOf(e.key);
    enemyTurn(g, cb);
    const lines = cb.log.slice(before).map(l => l.t).join('\n');
    expect(lines).toMatch(/protegido por/);
    expect(h.protects).toBeUndefined();
  });

  it('un lobo sin hueco delante rodea al grupo: un turno corriendo y luego ataca a la retaguardia desde la espalda', () => {
    const { g, cb } = find();
    const gob = row(cb, 'back')[0];
    Object.assign(gob, { mon: 'Wolf', weapon: undefined, plan: undefined });
    // Vanguardia enemiga llena.
    const base = row(cb, 'front')[0];
    while (row(cb, 'front').length < 3) cb.units.push({ ...base, key: `relleno_${row(cb, 'front').length}`, plan: undefined });
    const [p0, p1] = cb.units.filter(u => u.side === 'party');
    p0.row = 'front'; p1.row = 'back';
    planAll(g, cb);
    expect(gob.plan?.around).toBe(true);
    cb.turn = cb.order.indexOf(gob.key);
    enemyTurn(g, cb);
    expect(gob.rear).toBe(true);
    expect(cb.log.some(l => /rodea al grupo/.test(l.t))).toBe(true);
  });
});
