import { newGame } from '../engine/game';
import { startCombat } from '../engine/combat';
import { enterZone } from '../engine/dungeon';
import { statesOf } from './estados';

// estados.tsx dibuja con kit.tsx, que carga el sonido y los ajustes guardados.
jest.mock('react-native-mmkv', () => ({ createMMKV: () => ({ set: () => {}, getString: () => undefined, remove: () => {} }) }));

test('la carta de quien mantiene Arma espiritual dice cuántos asaltos le quedan', () => {
  const g = newGame(7, 'Prueba', 'cleric', 'human');
  enterZone(g, 'z1');
  const cb = startCombat(g, 'z1_e01');
  const u = cb.units.find(x => x.side === 'party')!;
  expect(statesOf(cb, u).some(s => s.key === 'spiritual')).toBe(false);
  Object.assign(u, { spiritual: true, concentration: 'spiritual', spiritualUntil: cb.round + 10 });
  expect(statesOf(cb, u).find(s => s.key === 'spiritual')?.ends).toBe('Le quedan 10 asaltos; se pierde si pierde la concentración.');
  u.spiritualUntil = cb.round + 1;
  expect(statesOf(cb, u).find(s => s.key === 'spiritual')?.ends).toMatch(/^Le queda 1 asalto;/);
});
