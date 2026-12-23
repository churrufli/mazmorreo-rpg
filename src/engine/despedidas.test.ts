// Compañeros que caen para siempre al vencer a los jefes de la Montaña, la Tumba y la isla (2026-12-23).
import { newGame } from './game';
import { caer, quienCae, ULTIMAS } from './despedidas';
import { createAlly } from './rules';

const grupo = (heroCls: 'wizard' | 'fighter' | 'cleric', ids: [string, string][], bench: [string, string][] = []) => {
  const g = newGame(1, 'Prueba', heroCls, 'human');
  g.party.push(...ids.map(([id, adv]) => createAlly(id, 5, 0, adv as any)));
  g.bench = bench.map(([id, adv]) => createAlly(id, 5, 0, adv as any));
  return g;
};

test('en la Montaña cae Ghaldra si hay otro guerrero', () => {
  const g = grupo('wizard', [['vurka', 'montana'], ['durnok', 'montana'], ['syrael', 'montana']], [['brunna', 'hondaroca']]);
  const f = caer(g, 'montana')!;
  expect(f.id).toBe('syrael');
  expect(f.words).toContain('Ghaldra cumplió');
  expect(g.party.some(c => c.id === 'syrael')).toBe(false);
  expect(g.lost?.[0]).toMatchObject({ id: 'syrael', adv: 'montana' });
  // Solo una vez por aventura.
  expect(caer(g, 'montana')).toBeUndefined();
});

test('sin otro de su clase no cae: pasa al siguiente parecido o a nadie', () => {
  // Sin otro guerrero (ni el héroe): Ghaldra se salva y cae Durnok, que tiene a Edmund en la posada.
  const g = grupo('wizard', [['vurka', 'montana'], ['durnok', 'montana'], ['syrael', 'montana']], [['edmund', 'hondaroca']]);
  expect(quienCae(g, 'montana')?.c.id).toBe('durnok');
  // Nadie repetido: no cae nadie.
  const h = grupo('wizard', [['vurka', 'montana'], ['durnok', 'montana'], ['syrael', 'montana']]);
  expect(caer(h, 'montana')).toBeUndefined();
  expect(h.party.length).toBe(4);
});

test('el héroe cuenta como otro de la misma clase, pero nunca cae', () => {
  const g = grupo('fighter', [['syrael', 'montana']]);
  expect(quienCae(g, 'montana')?.c.id).toBe('syrael');
  expect(caer(g, 'hondaroca')).toBeUndefined();
});

test('en la Tumba cae Hassim y lo que llevaba pasa al grupo o al baúl', () => {
  const g = grupo('wizard', [['zeyna', 'tumba'], ['hassim', 'tumba'], ['yara', 'tumba']], [['ivelle', 'corazon_hueco']]);
  const hassim = g.party.find(c => c.id === 'hassim')!;
  const items = hassim.items.length;
  const chest = g.chest?.length ?? 0;
  const f = caer(g, 'tumba')!;
  expect(f.id).toBe('hassim');
  expect(f.words).toContain('Rashid');
  expect(f.given.length + (g.chest?.length ?? 0) - chest).toBe(items);
  expect(hassim.items).toEqual([]);
});

test('en la isla cae un veterano repetido, nunca Calixta', () => {
  const g = grupo('wizard', [['tiko', 'hondaroca'], ['maren', 'corazon_hueco'], ['calixta', 'isla']], [['zeyna', 'tumba'], ['aldric', 'montana']]);
  const f = caer(g, 'isla')!;
  expect(['tiko', 'maren']).toContain(f.id);
  expect(f.words).toBe(ULTIMAS[f.id]);
  expect(g.party.some(c => c.id === 'calixta')).toBe(true);
});
