// Nada encima de lo que se usa (hogueras, escaleras, entradas, salidas, cofres...): ni objetos en el suelo ni espadas de combate.
import { newGame } from './game';
import { busyCells, dropKey, fixBusyDrops, freeCellNear, hereKey, plan, passable, secretPotions, ZONE_IDS } from './dungeon';
import { migrateGame } from './copia';
import { newItem } from './rules';

describe('casillas que se usan', () => {
  it('la poción del sótano del archivo no cae en la trampilla', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    g.zone = 'z2';
    g.found.push('z2_sot');
    secretPotions(g);
    const keys = Object.keys(g.drops ?? {}).filter(k => k.startsWith('z2:'));
    expect(keys).toHaveLength(1);
    expect(keys[0]).not.toBe('z2:9,17');
    expect(busyCells('z2').has(keys[0].slice(3))).toBe(false);
    expect(passable(g, 'z2').has(keys[0].slice(3))).toBe(true);
  });

  it('lo que se deja en una hoguera o una escalera va a la casilla libre de al lado', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    for (const zone of ZONE_IDS) {
      for (const k of busyCells(zone)) {
        const to = freeCellNear(g, zone, k);
        if (to !== k) expect(busyCells(zone).has(to)).toBe(false);
      }
    }
    g.zone = 'z2';
    g.pos = plan('z2').start;
    expect(dropKey(g)).not.toBe(hereKey(g));
  });

  it('las partidas con algo en una casilla que se usa lo encuentran al lado', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    g.drops = { 'z2:9,17': [newItem('potion_healing')] };
    fixBusyDrops(g);
    expect(g.drops['z2:9,17']).toBeUndefined();
    expect(Object.values(g.drops).flat()).toHaveLength(1);
    migrateGame(g);
    expect(Object.values(g.drops).flat()).toHaveLength(1);
  });

  it('los decorados que se apagan y las casillas pintadas existen en el plano', () => {
    for (const zone of ZONE_IDS) {
      const p = plan(zone) as ReturnType<typeof plan> & { pintado?: string[] };
      const cells = new Set(p.cells.map(([q, r]) => `${q},${r}`));
      for (const k of p.pintado ?? []) expect(cells.has(k)).toBe(true);
      for (const m of p.marks) if (m.off) expect(m.kind).toBe('prop');
    }
  });
});
