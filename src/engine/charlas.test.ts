// Charlas de la posada con premio en cada una y abiertas por zonas superadas juntos (2026-12-22).
import { newGame } from './game';
import { enterZone } from './dungeon';
import { canInspire, inspire } from './escenas';
import { finishTalk, nextTalk } from './posada';
import { createAlly } from './rules';

test('cada dos zonas superadas juntos se abre una charla', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'z1');
  const tiko = createAlly('tiko', 1, 0, 'hondaroca');
  g.party.push(tiko);
  expect(nextTalk(g, tiko)).toBeUndefined();
  enterZone(g, 'z2');
  expect(nextTalk(g, tiko)).toBeUndefined();
  enterZone(g, 'z3');
  expect(nextTalk(g, tiko)).toBe(0);
});

test('premios: inspiración, regalo y la inspiración vuelve en cada zona', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'z1');
  const tiko = createAlly('tiko', 1, 0, 'hondaroca');
  g.party.push(tiko);
  g.zonesWith = { tiko: 6 };
  finishTalk(g, 'tiko');
  expect(tiko.inspired).toBe(true);
  const before = tiko.items.length;
  expect(finishTalk(g, 'tiko').join(' ')).toContain('poción de curación mayor');
  expect(tiko.items.length).toBe(before + 1);
  expect(inspire(g, tiko)).toBe(true);
  expect(canInspire(g, tiko)).toBe(false);
  finishTalk(g, 'tiko');
  // Con la tercera, la inspiración se cuenta por zona: en la zona siguiente vuelve.
  enterZone(g, 'z2');
  expect(canInspire(g, tiko)).toBe(true);
});
