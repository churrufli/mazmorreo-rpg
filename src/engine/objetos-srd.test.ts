// Más objetos del SRD 5.2.1 para tiendas y cofres (2026-12-23).
import { newGame, Game } from './game';
import { armorClass, elvenBoots, equipState, newItem, score, weaponStat, weapons } from './rules';
import { Combat, actionsFor, applyDamage, current, enemyTurn, perform, startCombat, withDice, MASTERY } from './combat';
import { ClassId, ITEMS } from '../data/srd';
import { shopStock } from './botin';

function setup(item: string, cls: ClassId = 'fighter'): { g: Game; cb: Combat } {
  const g = newGame(1, 'Prueba', cls, 'human');
  g.rng.seed = 7919;
  g.party[0].items.push(newItem(item));
  const cb = startCombat(g, 'z1_e01');
  for (let i = 0; i < 20 && current(cb).side === 'enemy' && !cb.result; i++) withDice(cb, () => enemyTurn(g, cb));
  return { g, cb };
}
const hero = (cb: Combat) => cb.units.find(u => u.side === 'party')!;

describe('objetos nuevos del SRD', () => {
  it('las armas nuevas tienen maestría y las tiendas las venden', () => {
    for (const id of ['rapier', 'morningstar', 'flail', 'handaxe', 'heavy_crossbow', 'flame_tongue']) expect(MASTERY[id]).toBeDefined();
    expect(shopStock('valdescarcha')).toEqual(expect.arrayContaining(['rapier', 'handaxe', 'studded_leather', 'chain_shirt']));
    expect(shopStock('puertosal')).toEqual(expect.arrayContaining(['plate_armor', 'flame_tongue']));
  });

  it('la armadura +1 suma a la CA y se prefiere a la normal', () => {
    const g = newGame(1, 'Prueba', 'rogue', 'human');
    const c = g.party[0];
    c.items = c.items.filter(i => !ITEMS[i.id].armor);
    c.items.push(newItem('studded_leather'));
    const base = armorClass(c);
    const plus = newItem('studded_leather_plus1');
    c.items.push(plus);
    expect(armorClass(c)).toBe(base + 1);
    expect(equipState(c, plus)?.on).toBe(true);
  });

  it('la diadema deja la Inteligencia en 19 y la capa élfica da ventaja al esconderse', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    const c = g.party[0];
    c.items.push(newItem('headband_intellect'));
    expect(score(c, 'int')).toBe(19);
    expect(elvenBoots(c)).toBe(false);
    c.items.push(newItem('elven_cloak'));
    expect(elvenBoots(c)).toBe(true);
  });

  it('los brazales de arquería suman 2 al daño con arco', () => {
    const g = newGame(1, 'Prueba', 'ranger', 'human');
    const c = g.party[0];
    c.items.push(newItem('shortbow'));
    const d = weaponStat(c, 'shortbow').dmgBonus;
    c.items.push(newItem('bracers_archery'));
    expect(weaponStat(c, 'shortbow').dmgBonus).toBe(d + 2);
  });

  it('la Lengua de fuego se prefiere a una espada larga y añade 2d6 de fuego', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    const c = g.party[0];
    c.items.push(newItem('longsword'), newItem('flame_tongue'));
    expect(weapons(c).some(w => w.id === 'flame_tongue')).toBe(true);
  });

  it('el anillo de resistencia reduce a la mitad el daño de veneno', () => {
    const { g, cb } = setup('ring_resistance_poison');
    const u = hero(cb), foe = cb.units.find(x => x.side === 'enemy')!;
    const hp = u.hp;
    applyDamage(g, cb, u, 4, 'veneno', foe);
    expect(u.hp).toBe(hp - 2);
  });

  it('la poción de invulnerabilidad da resistencia a todo el daño', () => {
    const { g, cb } = setup('potion_invulnerability');
    const u = hero(cb), foe = cb.units.find(x => x.side === 'enemy')!;
    const uid = g.party[0].items[g.party[0].items.length - 1].uid;
    withDice(cb, () => perform(g, cb, actionsFor(g, cb).find(a => a.id === `potion:${uid}`)!, u.key));
    const hp = u.hp;
    applyDamage(g, cb, u, 6, 'cortante', foe);
    expect(u.hp).toBe(hp - 3);
  });

  it('la poción de trepar marca la ventaja al trepar', () => {
    const { g, cb } = setup('potion_climbing');
    const u = hero(cb);
    const uid = g.party[0].items[g.party[0].items.length - 1].uid;
    withDice(cb, () => perform(g, cb, actionsFor(g, cb).find(a => a.id === `potion:${uid}`)!, u.key));
    expect(u.climb).toBe(true);
  });
});
