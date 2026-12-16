// El despertar de la isla errante: salida con veteranos, Calixta, Morvan y los objetos nuevos.
import { newGame } from './game';
import { enterZone } from './dungeon';
import { enemyTurn, startCombat } from './combat';
import { armorClass, createAlly, longRest, newItem, saveBonus, shortRest } from './rules';
import { devSetup } from './desarrollador';
import { ADVS, advOf } from './aventuras';

test('la isla es la quinta aventura: zonas c, Puertosal y nivel 6', () => {
  expect(advOf('c3')).toBe('isla');
  expect(ADVS.isla.prev).toBe('tumba');
  expect(ADVS.isla.town).toBe('puertosal');
  expect(ADVS.isla.level).toBe(6);
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  expect(g.party.every(c => c.level === 5)).toBe(true);
  expect(g.trophies).toEqual(['heart_fragment', 'relic_dwarf', 'serpent_crown']);
});

test('Calixta se une en la costa y los dos veteranos se quedan: se lucha con cuatro', () => {
  const g = newGame(1, 'Prueba', 'ranger', 'human');
  g.party.push(createAlly('brunna', 5, 6500), createAlly('zeyna', 5, 6500, 'tumba'));
  enterZone(g, 'c1');
  expect(g.party.map(c => c.id)).toEqual(['hero', 'brunna', 'zeyna', 'calixta']);
  // Con el héroe explorador, Calixta (exploradora) no se sustituye por nadie.
  const calixta = g.party.find(c => c.id === 'calixta')!;
  expect(calixta.items.map(i => i.id)).toEqual(expect.arrayContaining(['trident', 'net']));
});

test('Morvan ataca desde atrás con dos llamas radiantes', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 3;
  g.party.push(createAlly('brunna', 6, 14000), createAlly('zeyna', 6, 14000, 'tumba'), createAlly('calixta', 6, 14000, 'isla'));
  enterZone(g, 'c4');
  const cb = startCombat(g, 'c4_e06');
  expect(cb.units.some(u => u.mon === 'Hydra')).toBe(true);
  const mo = cb.units.find(u => u.mon === 'Morvan')!;
  for (const u of cb.units) if (u.side === 'party') u.hp = u.maxHp = 500;
  cb.turn = cb.order.indexOf(mo.key);
  cb.acted = cb.bonus = cb.moved = false;
  enemyTurn(g, cb);
  expect(cb.log.filter(l => l.t.includes('Llama radiante')).length).toBeGreaterThan(0);
});

test('anillo de protección, escudo +1, brazales de defensa y perla de poder', () => {
  const g = newGame(1, 'Prueba', 'wizard', 'human');
  const c = g.party[0];
  const ac = armorClass(c), wis = saveBonus(c, 'wis');
  c.items.push(newItem('bracers_defense'));
  expect(armorClass(c)).toBe(ac + 2);
  c.items.push(newItem('ring_protection'));
  expect(armorClass(c)).toBe(ac + 3);
  expect(saveBonus(c, 'wis')).toBe(wis + 1);

  const f = newGame(1, 'Prueba', 'fighter', 'human').party[0];
  const fac = armorClass(f);
  f.items = f.items.filter(i => i.id !== 'shield');
  f.items.push(newItem('shield_plus1'));
  expect(armorClass(f)).toBe(fac + 1);

  const cl = newGame(1, 'Prueba', 'cleric', 'human').party[0];
  cl.level = 5;
  cl.slots = [0, 0, 0];
  cl.items.push(newItem('pearl_power'));
  shortRest(cl, g.rng, 0);
  expect(cl.slots).toEqual([0, 0, 1]);
  shortRest(cl, g.rng, 0);
  expect(cl.slots).toEqual([0, 0, 1]);
  longRest(cl);
  expect(cl.pearl).toBe(false);
});
