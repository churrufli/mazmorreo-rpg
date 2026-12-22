import { createHero, gainXp, raiseTo } from './rules';
import { MAX_LEVEL } from '../data/srd';

test.each([
  ['fighter', 2, 'Oleada de acción'],
  ['fighter', 3, 'Crítico mejorado'],
  ['rogue', 2, 'Esconderse'],
  ['rogue', 3, '1d6 a 2d6'],
  ['cleric', 2, 'Chispa divina'],
  ['cleric', 3, 'Arma espiritual'],
  ['wizard', 3, 'Rayo abrasador'],
  ['ranger', 2, 'Tiro con arco'],
] as const)('%s anuncia su novedad de nivel %s', (cls, level, expected) => {
  const hero = createHero('Prueba', cls, 'human');
  raiseTo(hero, level - 1);
  const messages = raiseTo(hero, level);
  expect(messages.join(' ')).toContain(expected);
  expect(raiseTo(hero, level)).toEqual([]);
});

test('subida por PX: anuncia el nuevo conjuro y los espacios ganados', () => {
  const hero = createHero('Prueba', 'wizard', 'human');
  raiseTo(hero, 2);
  const messages = gainXp([hero], 600);
  expect(messages.join(' ')).toContain('Rayo abrasador');
  expect(messages.join(' ')).toContain('+2 de nivel 2');
  expect(hero.slots).toEqual([4, 2, 0]);
});

test('un hito que salta varios niveles anuncia cada desbloqueo en orden', () => {
  const hero = createHero('Prueba', 'fighter', 'human');
  const messages = raiseTo(hero, 6).join(' ');
  expect(messages).toContain('Oleada de acción');
  expect(messages).toContain('Crítico mejorado');
  expect(messages).toContain('Ataque adicional');
  expect(messages).toContain('Competencia: +2 → +3');
  expect(messages).toContain('mejora de característica o una dote');
  expect(messages.indexOf('Oleada de acción') < messages.indexOf('Crítico mejorado')).toBe(true);
});

test('nivel 6: informa de Furia y de la reserva de Imposición de manos', () => {
  const barbarian = createHero('Prueba', 'barbarian', 'human');
  const paladin = createHero('Prueba', 'paladin', 'human');
  raiseTo(barbarian, 5);
  raiseTo(paladin, 5);
  expect(raiseTo(barbarian, 6).join(' ')).toContain('Furia: +1 uso');
  const messages = raiseTo(paladin, 6).join(' ');
  expect(messages).toContain('Aura de protección');
  expect(messages).toContain('Imposición de manos: +5 PG');
});

// Nivel objetivo por aventura (el autor 2026-11-17): 2 en Hondaroca, 3 en el bosque y 4 en la montaña.
test('dentro de una aventura nadie pasa de su nivel objetivo y los PX de más se pierden', () => {
  const hero = createHero('Prueba', 'fighter', 'human');
  const messages = gainXp([hero], 5000, 2);
  expect(hero.level).toBe(2);
  expect(hero.xp).toBe(300);
  expect(messages.join(' ')).toContain('Nivel 2 es el máximo');
  gainXp([hero], 5000, 3);
  expect(hero.level).toBe(3);
  expect(hero.xp).toBe(900);
});

test('quien ya pasaba del objetivo (partidas antiguas) no baja ni pierde PX', () => {
  const hero = createHero('Prueba', 'fighter', 'human');
  raiseTo(hero, 5);
  const messages = gainXp([hero], 300, 3);
  expect(hero.level).toBe(5);
  expect(hero.xp).toBe(6500);
  expect(messages.join(' ')).not.toContain('máximo');
});

test('al entrar en la sala del jefe el grupo sube al nivel objetivo de la aventura', () => {
  const { newGame } = require('./game');
  const { cellMap, enterZone, step } = require('./dungeon');
  const { ADVS } = require('./aventuras');
  for (const [zone, level] of [['z4', 2], ['b4', 3], ['m4', 4]] as const) {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, zone);
    expect(g.party[0].level).toBe(1);
    const adv = Object.values(ADVS).find((a: any) => a.data.zones.some((z: any) => z.id === zone)) as any;
    const zd = adv.data.zones.find((z: any) => z.id === zone);
    const idx = zd.rooms.findIndex((r: any) => r.contents.some((c: any) => c.type === 'encounter' && c.enemies.some((e: any) => e.srd_creature === adv.boss)));
    const cell = [...(cellMap(zone) as Map<string, number>)].find(([, v]) => v === idx)![0];
    const evs = step(g, cell.split(',').map(Number) as [number, number], true);
    expect(g.party[0].level).toBe(level);
    expect(evs.some((e: any) => e.kind === 'msg' && e.title === `Nivel ${level}`)).toBe(true);
  }
});

test('con el nivel al tope, los PX de más se apuntan para pagarlos en oro', () => {
  const hero = createHero('Prueba', 'fighter', 'human');
  const spare = { xp: 0 };
  gainXp([hero], 5000, 2, spare);
  expect(spare.xp).toBe(4700);
});

test('PX por lo hecho: la mitad a partes iguales y la otra mitad según las acciones de cada uno', () => {
  const a = createHero('Ana', 'fighter', 'human'), b = createHero('Bea', 'wizard', 'human');
  b.id = 'b';
  const messages = gainXp([a, b], 200, MAX_LEVEL, undefined, { [a.id]: 3, b: 1 });
  expect(a.xp).toBe(125);
  expect(b.xp).toBe(75);
  expect(messages).toContain('Ana gana 125 PX.');
  expect(messages).toContain('Bea gana 75 PX.');
  // Sin acciones registradas, a partes iguales como antes.
  gainXp([a, b], 100, MAX_LEVEL, undefined, {});
  expect([a.xp, b.xp]).toEqual([175, 125]);
});

test('antes de la zona del nivel, los PX llenan la barra pero no suben; al cruzar, raiseTo sube', () => {
  const hero = createHero('Prueba', 'fighter', 'human');
  const spare = { xp: 0 };
  const messages = gainXp([hero], 500, 2, spare, undefined, 'Las ruinas enanas');
  expect(hero.level).toBe(1);
  expect(hero.xp).toBe(300);
  expect(spare.xp).toBe(200);
  expect(messages.join(' ')).toContain('subiréis al llegar a «Las ruinas enanas»');
  raiseTo(hero, 2);
  expect(hero.level).toBe(2);
  expect(hero.xp).toBe(300);
});

test('al cruzar por primera vez a la zona del nivel, el grupo sube al nivel de la aventura', () => {
  const { newGame } = require('./game');
  const { enterZone } = require('./dungeon');
  const { levelWait, levelZone } = require('./aventuras');
  const g = newGame(0, 'Prueba', 'fighter', 'human');
  expect(levelWait('z1')).toBe(levelZone('hondaroca').name);
  expect(levelWait('m3')).toBeUndefined();
  enterZone(g, 'z2');
  expect(g.party.find((c: any) => c.isHero)!.level).toBe(2);
});

test('proporción de PX: los combates obligatorios hasta la zona del nivel llenan justo la barra', () => {
  const { xpRatio, levelWait } = require('./aventuras');
  // Hondaroca: 335 PX del SRD en los combates obligatorios de la mina, 300 para el nivel 2.
  expect(xpRatio('hondaroca')).toBeCloseTo(300 / 335, 5);
  for (const a of ['corazon_hueco', 'montana', 'tumba', 'isla']) expect(xpRatio(a)).toBeGreaterThan(0);
  // Un sótano cuenta como la zona de su escalera: el de la tumba (s2) aún espera a la puerta; el de Hondaroca (z2), no.
  expect(levelWait('sx')).toBeDefined();
  expect(levelWait('zx')).toBeUndefined();
});
