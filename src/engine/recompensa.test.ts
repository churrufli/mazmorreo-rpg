// Al vencer al guardián de una zona se elige una recompensa entre tres (2026-12-22).
import { newGame } from './game';
import { enterZone } from './dungeon';
import { devWin, pickReward, startCombat } from './combat';
import { rewardChoices, zoneGuardian } from './botin';
import { ADV_LIST } from './aventuras';
import { ITEMS } from '../data/srd';

test('cada zona tiene guardián y tres recompensas distintas que existen', () => {
  for (const a of ADV_LIST) {
    for (const z of a.data.zones) expect(zoneGuardian(a.id, z.id)).toBeTruthy();
    const r = rewardChoices(a.id, Math.random);
    expect(new Set(r).size).toBe(3);
    for (const id of r) expect(ITEMS[id]).toBeTruthy();
  }
});

test('vencer al guardián ofrece la elección una sola vez y el objeto va al grupo', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'z1');
  const id = zoneGuardian('hondaroca', 'z1')!;
  const cb = startCombat(g, id);
  devWin(g, cb);
  expect(cb.choice?.length).toBe(3);
  const pick = cb.choice![1];
  const before = g.party[0].items.filter(i => i.id === pick).length;
  pickReward(g, cb, pick);
  expect(g.party[0].items.filter(i => i.id === pick).length).toBe(before + 1);
  expect(cb.choice).toBeUndefined();
  const cb2 = startCombat(g, id);
  devWin(g, cb2);
  expect(cb2.choice).toBeUndefined();
});
