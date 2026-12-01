// La cornisa y el flanco como zonas libres del campo (el autor 2026-11-30): el grupo puede mover allí a sus personajes.
import { newGame, Game } from './game';
import { enterZone, zoneById, bossEncounter } from './dungeon';
import { actionsFor, Combat, enemyTurn, flankSideOf, perform, planAll, preview, startCombat, targetsFor, Unit } from './combat';
import { createAlly } from './rules';
import { GOALS } from '../data/objetivos';
import { MONSTERS } from '../data/srd';

function party(zone: string, variant: number): Game {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 11;
  g.variant = variant;
  for (const a of ['tiko', 'brunna', 'edmund']) g.party.push(createAlly(a, 3, 900));
  enterZone(g, zone);
  return g;
}
const normal = (zone: string) => zoneById(zone).rooms.flatMap(r => r.contents as any[]).filter((c: any) => c.type === 'encounter').map((c: any) => c.id as string)
  .filter(id => id !== bossEncounter(zone) && !GOALS.some(x => x.enc === id));
const foes = (cb: Combat) => cb.units.filter(u => u.side === 'enemy' && u.hp > 0);
/** Un combate normal, sin sitio especial, con enemigos delante y detrás y alguien de delante que solo pega cuerpo a cuerpo. */
function find(): { g: Game; cb: Combat } {
  for (let v = 1; v < 50; v++) for (const z of ['z1', 'z2', 'b1', 'm1', 's1']) for (const id of normal(z)) {
    const g = party(z, v);
    const cb = startCombat(g, id);
    if (cb.site || cb.terrain === 'narrow') continue;
    const f = foes(cb);
    if (f.some(u => u.row === 'back') && f.some(u => u.row === 'front' && !MONSTERS[u.mon!].attacks.some(a => a.ranged || a.save) && MONSTERS[u.mon!].ai !== 'caster' && !MONSTERS[u.mon!].reach)) return { g, cb };
  }
  throw new Error('sin combate');
}
const hero = (cb: Combat) => cb.units.find(u => u.side === 'party')!;
const turnOf = (cb: Combat, u: Unit) => { cb.turn = cb.order.indexOf(u.key); cb.acted = cb.bonus = cb.moved = false; };
const act = (g: Game, cb: Combat, id: string) => actionsFor(g, cb).find(a => a.id === id || a.id.startsWith(`${id}:`));

describe('cornisa y flanco, zonas libres', () => {
  it('en un combate normal se puede trepar a la cornisa vacía desde cualquier fila, salvo en una sala angosta', () => {
    const { g, cb } = find();
    const back = cb.units.filter(u => u.side === 'party')[1];
    back.row = 'back';
    turnOf(cb, back);
    expect(act(g, cb, 'ledge')!.label).toBe('Trepar a la cornisa');
    cb.terrain = 'narrow';
    expect(act(g, cb, 'ledge')).toBeUndefined();
  });

  it('arriba: no pega cuerpo a cuerpo y no protege a nadie', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'front';
    for (const u of cb.units) if (u.side === 'party' && u !== h) u.row = 'back';
    g.party[0].abil.str = 30;
    turnOf(cb, h);
    perform(g, cb, act(g, cb, 'disengage')!);
    perform(g, cb, act(g, cb, 'ledge')!);
    expect(h.ledge).toBe(true);
    cb.acted = false;
    const melee = actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;
    expect(targetsFor(cb, melee)).toHaveLength(0);
    // Sin nadie delante, los enemigos llegan a la retaguardia, pero no a la cornisa.
    planAll(g, cb);
    for (const u of foes(cb).filter(x => x.plan?.kind === 'melee' && !x.plan.climb)) expect(u.plan!.targets).not.toContain(h.key);
  });

  it('los enemigos cuerpo a cuerpo sin nadie abajo trepan con Atletismo y luego bajan cuando el grupo deja la cornisa', () => {
    const { g, cb } = find();
    for (const u of cb.units.filter(x => x.side === 'party')) { u.ledge = true; u.hp = 999; }
    const brute = foes(cb).find(u => u.row === 'front' && !MONSTERS[u.mon!].attacks.some(a => a.ranged || a.save) && MONSTERS[u.mon!].ai !== 'caster' && !MONSTERS[u.mon!].reach)!;
    planAll(g, cb);
    expect(brute.plan?.climb).toBe(true);
    let up = false;
    for (let seed = 1; seed < 30 && !up; seed++) {
      g.rng.seed = seed;
      brute.ledge = false;
      brute.plan = undefined;
      cb.turn = cb.order.indexOf(brute.key);
      enemyTurn(g, cb);
      up = !!brute.ledge;
    }
    expect(up).toBe(true);
    expect(cb.log.some(l => l.t.includes('trepa a la cornisa'))).toBe(true);
    // Arriba ya alcanza a los personajes; y cuando el último baja, él también.
    const h = hero(cb);
    turnOf(cb, h);
    for (const u of cb.units.filter(x => x.side === 'party' && x !== h)) u.ledge = false;
    perform(g, cb, act(g, cb, 'ledge')!);
    expect(h.ledge).toBe(false);
    expect(brute.ledge).toBe(false);
  });

  it('el flanco: alcanza cuerpo a cuerpo al del extremo de cada fila enemiga, deja hueco y, solo, le atacan con ventaja', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'front';
    turnOf(cb, h);
    const melee = () => actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;
    expect(targetsFor(cb, melee()).some(u => u.row === 'back')).toBe(false);
    perform(g, cb, act(g, cb, 'disengage')!);
    perform(g, cb, act(g, cb, 'flank')!);
    expect(h.flank).toBe(true);
    cb.acted = false;
    // De cada fila, solo el del extremo de su lado: es el único al que pega y el único que le ve (el autor 2026-12-01).
    const edge = (r: string) => { const l = foes(cb).filter(u => u.row === r && !u.flank && !u.ledge && !u.rear); return flankSideOf(cb, h) === 'left' ? l[0] : l[l.length - 1]; };
    const t = targetsFor(cb, melee());
    expect(t).toHaveLength(2);
    expect(t).toEqual(expect.arrayContaining([edge('front'), edge('back')]));
    planAll(g, cb);
    const backEdge = edge('back');
    if (MONSTERS[backEdge.mon!].attacks.some(a => !a.ranged && !a.save) && MONSTERS[backEdge.mon!].ai !== 'caster' && !MONSTERS[backEdge.mon!].reach)
      expect(backEdge.plan?.targets).toEqual(Array(backEdge.plan!.targets.length).fill(h.key));
    // Un enemigo del extremo que le ataca lo hace con ventaja («solo en el flanco»).
    const brute = edge('front');
    brute.plan = { kind: 'melee', targets: [h.key] };
    h.hp = 999;
    cb.turn = cb.order.indexOf(brute.key);
    enemyTurn(g, cb);
    expect(cb.log.some(l => l.t.includes('solo en el flanco'))).toBe(true);
  });

  it('hay flanco izquierdo y derecho: cuerpo a cuerpo solo le alcanza el enemigo del extremo de cada fila', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'front';
    turnOf(cb, h);
    expect(actionsFor(g, cb).filter(a => a.id.startsWith('flank:')).map(a => a.id)).toEqual(expect.arrayContaining(['flank:left', 'flank:right']));
    perform(g, cb, act(g, cb, 'disengage')!);
    perform(g, cb, actionsFor(g, cb).find(a => a.id === 'flank:left')!);
    expect(flankSideOf(cb, h)).toBe('left');
    // Otro enemigo al final de la fila delantera: tapado por los de su izquierda, no le pega cuerpo a cuerpo.
    const front = foes(cb).filter(u => u.row === 'front' && !u.flank && !u.ledge && !u.rear);
    const blocked: Unit = { ...front[0], key: 'extra', name: 'Otro', plan: undefined };
    cb.units.push(blocked);
    for (const u of cb.units) if (u.side === 'party' && u !== h) { u.hp = 0; u.dead = true; }
    planAll(g, cb);
    expect(blocked.plan?.targets ?? []).not.toContain(h.key);
    // El del extremo izquierdo sí le alcanza.
    const first = foes(cb).find(u => u.row === 'front' && !u.flank && !u.ledge && !u.rear)!;
    expect(first.plan?.targets).toContain(h.key);
    // Y en los dos sentidos: él tampoco alcanza cuerpo a cuerpo al que está tapado (el autor 2026-12-01).
    turnOf(cb, h);
    const melee = actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;
    expect(targetsFor(cb, melee)).toContain(first);
    expect(targetsFor(cb, melee)).not.toContain(blocked);
  });

  it('un monstruo con alcance llega al flanco desde el extremo y el siguiente, no más allá', () => {
    const { g, cb } = find();
    const h = hero(cb);
    for (const u of cb.units) if (u.side === 'party' && u !== h) { u.hp = 0; u.dead = true; }
    for (const u of foes(cb)) { u.hp = 0; u.dead = true; }
    h.flank = true;
    h.flankAt = 'left';
    const base = cb.units.find(u => u.side === 'enemy')!;
    const long = (key: string): Unit => ({ ...base, key, name: key, mon: 'Treant', hp: 80, maxHp: 80, dead: false, row: 'front', flank: false, ledge: false, rear: false, plan: undefined });
    const a = long('a'), b = long('b'), c = long('c');
    cb.units.push(a, b, c);
    planAll(g, cb);
    expect(a.plan?.targets ?? []).toContain(h.key);
    expect(b.plan?.targets ?? []).toContain(h.key);
    expect(c.plan?.targets ?? []).not.toContain(h.key);
  });

  it('se va al flanco siempre, también desde la retaguardia; sin nadie detrás de su línea, se pega de costado a su vanguardia', () => {
    const { g, cb } = find();
    const h = hero(cb);
    h.row = 'back';
    for (const u of foes(cb)) if (u.row === 'back') { u.hp = 0; u.dead = true; }
    turnOf(cb, h);
    const fl = act(g, cb, 'flank')!;
    expect(fl.off).toBeFalsy();
    perform(g, cb, fl);
    expect(h.flank).toBe(true);
    expect(h.row).toBe('front');
    cb.acted = false;
    const melee = actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;
    const t = targetsFor(cb, melee);
    expect(t.length).toBeGreaterThan(0);
    expect(t.every(u => u.row === 'front')).toBe(true);
    // Volver le deja en la vanguardia.
    cb.moved = false;
    perform(g, cb, act(g, cb, 'flank')!);
    expect(h.flank).toBe(false);
    expect(h.row).toBe('front');
  });

  it('quien está en la cornisa tiene media cobertura contra los disparos de abajo', () => {
    const { g, cb } = find();
    const t = foes(cb)[0];
    const archer = cb.units.find(u => u.side === 'party' && (turnOf(cb, u), actionsFor(g, cb).some(a => a.id.startsWith('atk:') && a.target === 'enemy')))!;
    turnOf(cb, archer);
    const shot = actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy')!;
    const low = preview(g, cb, shot, t)!.pct;
    t.ledge = true;
    expect(preview(g, cb, shot, t)!.pct).toBeLessThan(low);
  });
});
