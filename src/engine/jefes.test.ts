// Jefes tácticos (diseño del 23-nov, aprobado el 27-nov): anuncio, mitad de PG y preparativos de los cuatro jefes.
import { newGame, Game } from './game';
import { enterZone, bossEncounter, bossPrep } from './dungeon';
import { actionsFor, applyDamage, behaviorOf, Combat, endTurn, enemyTurn, planAll, startCombat, Unit, validTargets, warnZone } from './combat';
import { createAlly } from './rules';

function boss(zone: string, flags: string[] = []): { g: Game; cb: Combat; b: Unit } {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 3;
  enterZone(g, zone);
  g.flags = [...(g.flags ?? []), ...flags];
  const cb = startCombat(g, bossEncounter(zone));
  const b = cb.units.filter(u => u.side === 'enemy').sort((x, y) => y.maxHp - x.maxHp)[0];
  return { g, cb, b };
}
const turnOf = (cb: Combat, u: Unit) => { cb.turn = cb.order.indexOf(u.key); };
const hero = (cb: Combat) => cb.units.find(u => u.side === 'party')!;

describe('jefes', () => {
  it('a mitad de PG dicen su frase una sola vez', () => {
    for (const z of ['z4', 'b4', 'm4', 's4']) {
      const { g, cb, b } = boss(z);
      applyDamage(g, cb, b, b.hp - Math.floor(b.maxHp / 2), 'psíquico', hero(cb));
      expect(b.half).toBe(true);
      const n = cb.log.filter(l => l.c === 'big').length;
      applyDamage(g, cb, b, 1, 'psíquico', hero(cb));
      expect(cb.log.filter(l => l.c === 'big').length).toBe(n);
    }
  });

  it('Xiximanter anuncia la bola de fuego antes de lanzarla', () => {
    const { g, cb, b } = boss('s4');
    turnOf(cb, b);
    endTurn(g, cb);
    expect(b.warn).toBe('Bola de fuego');
    expect(behaviorOf(g, cb, b)[0]).toContain('Bola de fuego');
  });

  it('Vharzûl en vuelo no se puede atacar cuerpo a cuerpo', () => {
    const { cb, b } = boss('m4');
    const h = hero(cb);
    h.row = 'front';
    b.row = 'front';
    for (const u of cb.units) if (u.side === 'enemy' && u !== b) u.dead = true;
    expect(validTargets(cb, h, 'melee')).toContain(b);
    b.flying = true;
    expect(validTargets(cb, h, 'melee')).not.toContain(b);
  });

  it('los preparativos se ven antes del jefe y cambian el combate', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    g.flags = ['b4_promesa', 'm3_valvulas', 's4_libres'];
    expect(bossPrep(g, 'Treant')).toHaveLength(1);
    expect(bossPrep(g, 'Young White Dragon')).toHaveLength(1);
    expect(bossPrep(g, 'Xiximanter')).toHaveLength(1);
    const knots = (cb: Combat) => cb.units.filter(u => u.mon === 'Awakened Tree').length;
    const a = boss('b4'), b = boss('b4', ['b4_promesa']);
    expect(knots(b.cb)).toBe(knots(a.cb) - 1);
    expect(boss('m4', ['m3_valvulas']).b.weakBreath).toBe(true);
    expect(boss('s4', ['s4_libres']).b.spent).toBe(1);
  });

  it('los nudos dicen que alimentan al Corazón', () => {
    const { g, cb } = boss('b4');
    const knot = cb.units.find(u => u.mon === 'Awakened Tree')!;
    expect(behaviorOf(g, cb, knot)[0]).toContain('Alimenta al Corazón');
  });

  it('con un compañero, el enemigo común explica cómo se comporta', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    g.party.push(createAlly('tiko', 2, 300));
    enterZone(g, 'z1');
    const cb = startCombat(g, 'z1_e01');
    const foe = cb.units.find(u => u.side === 'enemy')!;
    expect(behaviorOf(g, cb, foe).length).toBeGreaterThan(0);
  });

  // Golpes anunciados con el campo actual (el autor 2026-12-05): flanco = vanguardia; cornisa según el golpe.
  it('el aviso dice a qué zonas llega cada golpe', () => {
    expect(warnZone(boss('z4').cb, boss('z4').b)).toBe('la vanguardia y el flanco');
    const x = boss('s4');
    expect(warnZone(x.cb, x.b)).toBe('la vanguardia, el flanco y la cornisa');
    const c = boss('b4');
    expect(warnZone(c.cb, c.b)).toBe('la retaguardia y la cornisa');
  });

  const blast = (zone: string) => {
    const { g, cb, b } = boss(zone);
    turnOf(cb, b);
    endTurn(g, cb);
    expect(b.warn).toBeTruthy();
    const h = hero(cb);
    h.row = 'back'; h.ledge = true;
    turnOf(cb, b);
    b.plan = { kind: 'area', targets: [] };
    enemyTurn(g, cb);
    return h.hp < h.maxHp;
  };
  it('la bola de fuego llega a la cornisa y la Onda de Orvane no', () => {
    expect(blast('s4')).toBe(true);
    expect(blast('z4')).toBe(false);
  });

  it('las raíces anunciadas del Corazón llegan a la cornisa', () => {
    const { g, cb, b } = boss('b4');
    const h = hero(cb);
    h.row = 'front'; h.ledge = true; h.hp = h.maxHp = 500;
    b.warn = 'Raíz'; b.aim = 'back';
    b.plan = undefined;
    turnOf(cb, b);
    const n = cb.log.length;
    enemyTurn(g, cb);
    // Golpea al de la cornisa (media cobertura), no a la compañera de la vanguardia.
    expect(cb.log.slice(n).some(l => l.t.includes('Raíz (media cobertura'))).toBe(true);
  });

  it('sin nadie en la vanguardia no se puede esconder, y quien lo estaba queda a la vista', () => {
    const g = newGame(1, 'Prueba', 'rogue', 'human');
    g.party[0].level = 3;
    g.party.push(createAlly('tiko', 3, 900));
    enterZone(g, 'z1');
    const cb = startCombat(g, 'z1_e01');
    const [r, a] = cb.units.filter(u => u.side === 'party');
    r.row = 'back'; a.row = 'front';
    turnOf(cb, r);
    expect(actionsFor(g, cb).find(x => x.id === 'hide')!.off).toBeUndefined();
    a.row = 'back';
    expect(actionsFor(g, cb).find(x => x.id === 'hide')!.off).toContain('a la vista');
    r.hidden = 20;
    planAll(g, cb);
    expect(r.hidden).toBeUndefined();
  });
});
