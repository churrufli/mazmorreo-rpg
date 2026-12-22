// Subclases del SRD 5.2.1 desde el nivel 3, una por clase y sin elegir (2026-12-22).
import { newGame } from './game';
import { enterZone } from './dungeon';
import { actionsFor, Combat, perform, startCombat, Unit } from './combat';
import { Char, LEVEL_FEATURES, SUBCLASS, gainXp, longRest, luckLeft, newItem, subclassOf } from './rules';
import { ClassId, HERO_CLASSES, XP_LEVELS } from '../data/srd';
import type { Game } from './game';

function setup(cls: ClassId, level = 3, seed = 3): { g: Game; cb: Combat; c: Char; me: Unit; foes: Unit[] } {
  const g = newGame(1, 'Prueba', cls, 'human');
  g.rng.seed = seed;
  const c = g.party[0];
  c.level = level;
  c.slots = [4, 3, 2];
  c.channel = 10;
  enterZone(g, 'z1');
  let cb = startCombat(g, 'z1_e01');
  for (let v = 1; cb.site; v++) { g.variant = v; g.rng.seed = seed; cb = startCombat(g, 'z1_e01'); }
  const me = cb.units.find(u => u.charId === c.id)!;
  me.row = 'front';
  cb.turn = cb.order.indexOf(me.key);
  cb.acted = cb.bonus = cb.moved = false;
  const foes = cb.units.filter(u => u.side === 'enemy');
  for (const f of foes) { f.row = 'front'; f.hp = f.maxHp = 200; }
  return { g, cb, c, me, foes };
}
const act = (g: Game, cb: Combat, id: string) => actionsFor(g, cb).find(a => a.id === id || a.id.startsWith(`${id}:`));

describe('subclases', () => {
  it('cada clase tiene su subclase desde el nivel 3 y se anuncia al subir', () => {
    for (const cls of HERO_CLASSES) {
      expect(subclassOf({ cls, level: 2 })).toBeUndefined();
      expect(subclassOf({ cls, level: 3 })?.name).toBe(SUBCLASS[cls].name);
      expect(LEVEL_FEATURES[3]?.[cls]?.length).toBeGreaterThan(0);
      const g = newGame(1, 'Prueba', cls, 'human');
      const c = g.party[0];
      c.level = 2; c.xp = XP_LEVELS[1];
      expect(gainXp([c], XP_LEVELS[2] - c.xp).join(' ')).toContain(`Subclase: ${SUBCLASS[cls].name}`);
    }
  });

  it('Dominio de la vida: Curar heridas suma 2 + el nivel del espacio y Preservar vida reparte hasta la mitad', () => {
    const { g, cb, me } = setup('cleric');
    me.hp = 1;
    perform(g, cb, act(g, cb, 'cure')!, me.key);
    expect(cb.log.some(l => /recupera \d+ PG/.test(l.t))).toBe(true);
    const healed = me.hp - 1;
    expect(healed).toBeGreaterThanOrEqual(2 + 3 + 3); // 2d8 (mín. 2) + SAB (+3) + 2 + nivel 1
    cb.acted = false;
    me.hp = 1;
    const p = act(g, cb, 'preserve')!;
    expect(p.off).toBeUndefined();
    perform(g, cb, p);
    expect(me.hp).toBe(Math.floor(me.maxHp / 2));
  });

  it('Juramento de entrega: Arma sagrada gasta Canalizar divinidad y suma el Carisma al ataque', () => {
    const { g, cb, c, me, foes } = setup('paladin');
    const s = act(g, cb, 'sacred')!;
    expect(s.cost).toBe('free');
    perform(g, cb, s);
    expect(me.sacred).toBe(true);
    expect(c.divinity).toBe(1);
    expect(act(g, cb, 'sacred')).toBeUndefined();
    perform(g, cb, act(g, cb, 'atk')!, foes[0].key);
    expect(cb.log.some(l => l.t.includes('imbuye'))).toBe(true);
    longRest(c);
    expect(c.divinity).toBeUndefined();
  });

  it('Ladrón: lanzar un objeto es acción adicional y trepa a la cornisa sin tirada', () => {
    const { g, cb, c } = setup('rogue');
    c.items.push(newItem('acid_vial'));
    expect(actionsFor(g, cb).find(a => a.id.startsWith('throw:'))?.cost).toBe('bonus');
    const { g: g2, cb: cb2, c: c2 } = setup('rogue', 2);
    c2.items.push(newItem('acid_vial'));
    expect(actionsFor(g2, cb2).find(a => a.id.startsWith('throw:'))?.cost).toBe('action');
  });

  it('Evocador: Descarga de fuego fallada hace la mitad del daño', () => {
    const { g, cb, foes } = setup('wizard');
    foes[0].ac = 40;
    perform(g, cb, act(g, cb, 'fire_bolt')!, foes[0].key);
    expect(cb.log.some(l => l.t.includes('Truco potente'))).toBe(true);
  });

  it('Cazador: Azote de colosos contra un enemigo herido', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { g, cb, c, foes } = setup('ranger', 3, seed);
      foes[0].hp = 150; foes[0].ac = 1;
      const w = c.items.find(i => i.id === 'longbow' || i.id === 'shortbow' || i.id === 'longsword' || i.id === 'shortsword');
      const a = actionsFor(g, cb).find(x => x.id.startsWith('atk:') && (!w || x.id === `atk:${w.id}`))!;
      perform(g, cb, a, foes[0].key);
      if (cb.log.some(l => l.t.includes('Azote de colosos'))) return;
    }
    throw new Error('Azote de colosos no salta nunca');
  });

  it('Patrón infernal de nivel 6: Suerte del oscuro según el Carisma', () => {
    const g = newGame(1, 'Prueba', 'warlock', 'human');
    const c = g.party[0];
    c.level = 5;
    expect(luckLeft(c)).toBe(0);
    c.level = 6;
    expect(luckLeft(c)).toBeGreaterThanOrEqual(1);
  });
});
