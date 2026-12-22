// Resumen del final de la aventura con lo que hizo cada personaje (2026-12-22).
import { newGame } from './game';
import { enterZone } from './dungeon';
import { actionsFor, current, endTurn, perform, startCombat } from './combat';
import { resumen } from './hechos';

test('los golpes del grupo se cuentan para el resumen de la aventura', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'z1');
  const cb = startCombat(g, 'z1_e01');
  for (let i = 0; i < 200 && !cb.result; i++) {
    const u = current(cb);
    if (u.side === 'party') {
      const foe = cb.units.find(x => x.side === 'enemy' && x.hp > 0)!;
      foe.ac = 1;
      const a = actionsFor(g, cb).find(x => x.id.startsWith('atk:'));
      if (a) perform(g, cb, a, foe.key);
    }
    if (!cb.result) endTurn(g, cb);
  }
  expect(cb.result).toBe('win');
  const lines = resumen(g, 'hondaroca');
  expect(lines[0]).toMatch(/de daño/);
});
