// Proyectil mágico y Rayo abrasador no se desperdician: lo que sobra va a otro enemigo (2026-12-22).
import { newGame } from './game';
import { enterZone } from './dungeon';
import { actionsFor, Combat, perform, startCombat, Unit } from './combat';
import type { Game } from './game';
import { createAlly } from './rules';

function setup(seed = 3): { g: Game; cb: Combat; foes: Unit[] } {
  const g = newGame(1, 'Prueba', 'wizard', 'human');
  g.rng.seed = seed;
  const c = g.party[0];
  c.level = 3; c.slots = [4, 3, 0];
  g.party.push(createAlly('tiko', 2, 300), createAlly('brunna', 2, 300));
  enterZone(g, 'z1');
  let cb = startCombat(g, 'z1_e01');
  for (let v = 1; cb.site; v++) { g.variant = v; g.rng.seed = seed; cb = startCombat(g, 'z1_e01'); }
  const me = cb.units.find(u => u.charId === c.id)!;
  cb.turn = cb.order.indexOf(me.key);
  cb.acted = cb.bonus = cb.moved = false;
  const foes = cb.units.filter(u => u.side === 'enemy');
  for (const f of foes) { f.row = 'front'; f.hp = f.maxHp = 200; f.ac = 1; }
  return { g, cb, foes };
}

describe('reparto de proyectiles y rayos', () => {
  it('Proyectil mágico: si el objetivo cae, el resto va a otro enemigo', () => {
    const { g, cb, foes } = setup();
    expect(foes.length).toBeGreaterThan(1);
    foes[0].hp = 1;
    perform(g, cb, actionsFor(g, cb).find(a => a.id === 'magic_missile')!, foes[0].key);
    expect(foes[0].hp).toBeLessThanOrEqual(0);
    expect(foes.slice(1).some(f => f.hp < 200)).toBe(true);
  });

  it('Rayo abrasador: los rayos que sobran buscan a otro enemigo', () => {
    const { g, cb, foes } = setup();
    foes[0].hp = 1;
    perform(g, cb, actionsFor(g, cb).find(a => a.id === 'scorching')!, foes[0].key);
    expect(cb.log.some(l => l.t.includes('El siguiente rayo busca'))).toBe(true);
  });
});
