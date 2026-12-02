import { newGame } from './game';
import { plan, step } from './dungeon';

// El rodeo largo del Bosque profundo hasta la palanca guarda un cofre con dos pociones de curación (el autor 2026-12-02).
test('el cofre del rodeo del Bosque profundo da dos pociones de curación', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.zone = 'b2';
  g.party.forEach(c => (c.items = []));
  const m = plan('b2').marks.find(x => x.kind === 'chest' && x.id === 'b2_c07')!;
  expect(m).toBeDefined();
  step(g, [m.q, m.r], true);
  expect(g.done).toContain('b2_c07');
  expect(g.party.flatMap(c => c.items).filter(i => i.id === 'potion_healing')).toHaveLength(2);
});
