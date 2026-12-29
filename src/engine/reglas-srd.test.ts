// Reglas ajustadas al SRD 5.2.1 (el autor 2026-12-29).
import { newGame, Game } from './game';
import { enterZone, disarmAdv, disarmBonus } from './dungeon';
import { actionsFor, advFor, Combat, enemyTurn, startCombat, targetsFor, Unit } from './combat';
import { armorClass, longRest, makeChar, maxChannel, shortRest } from './rules';
import { inspire } from './escenas';

function setup(cls: 'fighter' | 'rogue' | 'barbarian' = 'fighter', species: 'human' | 'dwarf' = 'human'): { g: Game; cb: Combat; hero: Unit; foe: Unit } {
  const g = newGame(1, 'Prueba', cls, species);
  g.rng.seed = 7;
  enterZone(g, 'z1');
  const cb = startCombat(g, 'z1_e02');
  for (const u of cb.units) u.hp = u.maxHp = 500;
  const hero = cb.units.find(u => u.side === 'party')!;
  const foe = cb.units.find(u => u.side === 'enemy')!;
  hero.row = foe.row = 'front';
  return { g, cb, hero, foe };
}
const turnOf = (cb: Combat, u: Unit) => { cb.turn = cb.order.indexOf(u.key); cb.acted = cb.bonus = cb.moved = false; };
const char = (cls: any, level: number, species: any = 'human') =>
  makeChar({ id: 'x', name: 'X', cls, species, img: 'hero_fighter_human' as any, isHero: false, level, xp: 0, items: [] });

describe('Reglas del SRD 5.2.1', () => {
  it('Furia: 2 usos en los niveles 1 y 2, 3 desde el 3 y 4 en el 6', () => {
    expect([1, 2, 3, 5, 6].map(level => maxChannel({ cls: 'barbarian', level }))).toEqual([2, 2, 3, 3, 4]);
  });

  it('Enemigo predilecto: 3 usos desde el nivel 5 y no vuelve con el descanso corto', () => {
    expect([1, 4, 5, 6].map(level => maxChannel({ cls: 'ranger', level }))).toEqual([2, 2, 3, 3]);
    const r = char('ranger', 3);
    r.channel = 0;
    shortRest(r, { seed: 1 });
    expect(r.channel).toBe(0);
    longRest(r);
    expect(r.channel).toBe(2);
  });

  it('Ingenioso: el humano tiene Inspiración heroica tras el descanso largo', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    const c = g.party[0];
    expect(inspire(g, c)).toBe(true);
    expect(inspire(g, c)).toBe(false);
    longRest(c);
    expect(inspire(g, c)).toBe(true);
    expect(char('fighter', 1, 'dwarf').restInsp).toBeUndefined();
  });

  it('el daño de veneno no envenena por sí solo', () => {
    const { g, cb, hero, foe } = setup();
    foe.mon = 'Spider';
    for (let i = 0; i < 20; i++) { turnOf(cb, foe); enemyTurn(g, cb); }
    expect(hero.poisoned).toBeFalsy();
  });

  it('cualquiera puede esconderse con su acción; el pícaro de nivel 2, con la adicional', () => {
    const { g, cb, hero } = setup('fighter');
    hero.row = 'back';
    turnOf(cb, hero);
    expect(actionsFor(g, cb).find(a => a.id === 'hide')?.cost).toBe('action');
    const r = setup('rogue');
    r.g.party[0].level = 2;
    turnOf(r.cb, r.hero);
    expect(actionsFor(r.g, r.cb).find(a => a.id === 'hide')?.cost).toBe('bonus');
  });

  it('herramientas de ladrón: el pícaro suma su competencia', () => {
    const r = char('rogue', 5);
    r.abil.dex = 16;
    r.items.push({ uid: 't', id: 'thieves_tools' });
    expect(disarmBonus(r)).toBe(3 + 3);
    const f = char('fighter', 5);
    f.abil.dex = 16;
    f.items.push({ uid: 't', id: 'thieves_tools' });
    expect(disarmBonus(f)).toBe(3);
    // Competente con la herramienta y con Juego de manos: ventaja (SRD 5.2.1).
    expect(disarmAdv(r)).toBe(true);
    expect(disarmAdv(f)).toBe(false);
    expect(disarmAdv(char('rogue', 5))).toBe(false);
  });

  it('Defensa del paladín desde el nivel 2', () => {
    const p1 = char('paladin', 1), p2 = char('paladin', 2);
    p1.items.push({ uid: 'a', id: 'chain_mail' });
    p2.items.push({ uid: 'a', id: 'chain_mail' });
    expect(armorClass(p2) - armorClass(p1)).toBe(1);
  });

  it('Esquiva asombrosa: el pícaro de nivel 5 recibe la mitad del daño con su reacción', () => {
    const { g, cb, hero, foe } = setup('rogue');
    g.party[0].level = 5;
    hero.ac = 1;
    const before = hero.hp;
    for (let i = 0; i < 10 && hero.hp === before; i++) { turnOf(cb, foe); cb.round++; enemyTurn(g, cb); }
    expect(cb.log.some(l => l.t.includes('Esquiva asombrosa'))).toBe(true);
  });

  it('humo denso: solo se ve a quien está al lado; se anulan ventaja y desventaja, y cualquiera se esconde', () => {
    const g = newGame(1, 'Prueba', 'cleric', 'human');
    enterZone(g, 'b1');
    const cb = startCombat(g, 'b1_e03');
    expect(cb.terrain).toBe('smoke');
    const hero = cb.units.find(u => u.side === 'party')!;
    hero.row = 'back';
    turnOf(cb, hero);
    const foe = cb.units.find(u => u.side === 'enemy' && u.row === 'front')!;
    const why = advFor(cb, hero, foe, true);
    expect(why.up).toContain('humo: no te ve');
    expect(why.down).toContain('humo: no lo ves');
    const flame = actionsFor(g, cb).find(a => a.id === 'sacred_flame')!;
    expect(targetsFor(cb, flame)).toEqual([]);
    expect(flame.off).toMatch(/humo/);
    hero.row = 'front';
    expect(targetsFor(cb, flame)).toContain(foe);
    expect(actionsFor(g, cb).find(a => a.id === 'hide')?.off).toBeUndefined();
  });
});
