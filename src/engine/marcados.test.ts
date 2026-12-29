// Dados marcados (el autor 2026-12-03): d20 de botín que se guardan con su número y cambian tiradas.
import { newGame, Game } from './game';
import { enterZone } from './dungeon';
import { actionsFor, Combat, devWin, enemyTurn, perform, startCombat, targetsFor, Unit, useMarked } from './combat';

function setup(seed = 7): { g: Game; cb: Combat; hero: Unit; foe: Unit } {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = seed;
  enterZone(g, 'z1');
  const cb = startCombat(g, 'z1_e02');
  for (const u of cb.units) u.hp = u.maxHp = 500;
  const hero = cb.units.find(u => u.side === 'party')!;
  const foe = cb.units.find(u => u.side === 'enemy')!;
  hero.row = foe.row = 'front';
  return { g, cb, hero, foe };
}
const turnOf = (cb: Combat, u: Unit) => { cb.turn = cb.order.indexOf(u.key); cb.acted = cb.bonus = cb.moved = false; };
const weaponAtk = (g: Game, cb: Combat) => actionsFor(g, cb).find(a => a.id.startsWith('atk:') && a.target === 'enemy-melee')!;

describe('Dados marcados', () => {
  it('al ganar se guarda como mucho un dado, alto o bajo, y nunca más de 2', () => {
    let kept = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { g, cb } = setup(seed);
      devWin(g, cb);
      for (const v of g.marked ?? []) expect(v >= 18 || v <= 3).toBe(true);
      expect((g.marked ?? []).length).toBeLessThanOrEqual(1);
      kept += g.marked?.length ?? 0;
    }
    // Un 30 % de las victorias, más o menos.
    expect(kept).toBeGreaterThan(8);
    expect(kept).toBeLessThan(30);
    const { g, cb } = setup();
    g.marked = [19, 2];
    devWin(g, cb);
    expect(g.marked).toEqual([19, 2]);
  });

  it('un dado alto cambia el d20 de un ataque fallado y se gasta', () => {
    const { g, cb, hero, foe } = setup();
    g.marked = [20];
    g.party[0].restInsp = undefined; // sin Inspiración heroica (Ingenioso del humano)
    turnOf(cb, hero);
    foe.ac = 99;
    perform(g, cb, weaponAtk(g, cb), foe.key);
    expect(cb.reroll?.mark).toBe(20);
    expect(cb.reroll?.insp).toBeUndefined();
    const hp = foe.hp;
    useMarked(g, cb);
    expect(g.marked).toEqual([]);
    // Un 20 natural siempre impacta, y es crítico.
    expect(foe.hp).toBeLessThan(hp);
    expect(cb.roll?.crit).toBe(true);
    expect(cb.roll?.marked).toBe(true);
  });

  it('un dado bajo se pone sobre un enemigo sin gastar la acción: su próximo ataque saca ese número', () => {
    const { g, cb, hero, foe } = setup();
    g.marked = [1];
    turnOf(cb, hero);
    const mark = actionsFor(g, cb).find(a => a.id === 'die')!;
    expect(mark.cost).toBe('free');
    perform(g, cb, mark, foe.key);
    expect(foe.doomed).toBe(1);
    expect(g.marked).toEqual([]);
    expect(cb.acted).toBe(false);
    expect(targetsFor(cb, mark).map(u => u.key)).not.toContain(foe.key);
    // Solo él puede actuar: su ataque saca el 1 y falla.
    for (const u of cb.units) if (u.side === 'enemy' && u !== foe) u.hp = 0;
    const hp = hero.hp;
    turnOf(cb, foe);
    enemyTurn(g, cb);
    expect(foe.doomed).toBeUndefined();
    expect(cb.log.some(l => l.t.includes('saca un 1'))).toBe(true);
    // En pantalla el dado sale ya fijo, marcado: no parece una tirada nueva.
    expect(cb.roll?.d20).toBe(1);
    expect(cb.roll?.marked).toBe(true);
    expect(hero.hp).toBe(hp);
  });

  it('sin dados bajos no se ofrece la acción', () => {
    const { g, cb, hero } = setup();
    g.marked = [19];
    turnOf(cb, hero);
    expect(actionsFor(g, cb).some(a => a.id === 'die')).toBe(false);
  });
});
