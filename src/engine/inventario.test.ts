import { compareItem, createHero, itemOwnership, newItem } from './rules';

test('la compra indica cuando ningún personaje tiene el objeto', () => {
  const hero = createHero('Brakka', 'fighter', 'human');
  expect(itemOwnership([hero], 'potion_healing')).toBe('Ningún personaje tiene este objeto.');
});

test('la compra identifica todos los propietarios y sus unidades sin modificar inventarios', () => {
  const hero = createHero('Brakka', 'fighter', 'human');
  const ally = createHero('Tiko Manosrápidas', 'rogue', 'halfling');
  hero.items.push(newItem('potion_healing'), newItem('potion_healing'));
  ally.items.push(newItem('potion_healing'));
  const party = [hero, ally];
  const before = JSON.stringify(party);
  expect(itemOwnership(party, 'potion_healing')).toBe('Ya lo tienen: Brakka ×2, Tiko Manosrápidas ×1.');
  expect(JSON.stringify(party)).toBe(before);
});

test('el aviso también cuenta equipo que un personaje ya lleva', () => {
  const hero = createHero('Brakka', 'fighter', 'human');
  expect(itemOwnership([hero], 'longsword')).toBe('Ya lo tienen: Brakka ×1.');
});

test('comparar equipo: la CA con y sin la armadura, y el arma frente a la que lleva', () => {
  const hero = createHero('Brakka', 'fighter', 'human');
  hero.items = [newItem('leather'), newItem('dagger')];
  const before = JSON.stringify(hero);
  expect(compareItem(hero, 'chain_mail')).toMatch(/^Su CA pasaría de \d+ a \d+\.$/);
  expect(compareItem(hero, 'leather')).toMatch(/^No le mejora la CA/);
  expect(compareItem(hero, 'longsword')).toMatch(/Ahora usa Daga/);
  expect(compareItem(hero, 'shortbow')).toMatch(/No lleva otra arma a distancia/);
  expect(compareItem(hero, 'leather', hero.items[0].uid)).toMatch(/^Le da CA/);
  expect(compareItem(hero, 'potion_healing')).toBeUndefined();
  expect(JSON.stringify(hero)).toBe(before);
});

test('la llave de zona no sale del grupo aunque las mochilas estén llenas al irse un aliado', () => {
  const { newGame } = require('./game');
  const { handOver } = require('./dungeon');
  const { MAX_ITEMS } = require('./rules');
  const g = newGame(7, 'Brakka', 'fighter', 'human');
  const hero = g.party[0];
  hero.items = [...hero.items.filter((i: any) => i.id === 'longsword'), ...Array.from({ length: MAX_ITEMS }, () => newItem('potion_healing'))].slice(0, MAX_ITEMS);
  const ally = createHero('Tiko Manosrápidas', 'rogue', 'halfling');
  ally.items = [newItem('bark_amulet')];
  const lines = handOver(g, ally);
  expect(hero.items.some((i: any) => i.id === 'bark_amulet')).toBe(true);
  expect(hero.items.length).toBeLessThanOrEqual(MAX_ITEMS);
  expect((g.chest ?? []).map((i: any) => i.id)).toEqual(['potion_healing']);
  expect(lines.join(' ')).toMatch(/Amuleto de corteza/);
});

test('el objetivo desplegado explica qué abre la salida sin decir dónde está', () => {
  const { newGame } = require('./game');
  const { enterZone, objectiveHints } = require('./dungeon');
  const g = newGame(7, 'Brakka', 'fighter', 'human');
  enterZone(g, 'b2');
  expect(objectiveHints(g)[0]).toMatch(/amuleto de corteza/);
  g.done.push('b2_key');
  expect(objectiveHints(g).join(' ')).not.toMatch(/amuleto/);
});
