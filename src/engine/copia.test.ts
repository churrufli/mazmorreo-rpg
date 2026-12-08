import { exportGame, importGame, migrateGame } from './copia';
import { Game, SAVE_FMT, clone, newGame } from './game';
import { enterZone, hkey, neighbors, passable, step } from './dungeon';

describe('copia de seguridad de partidas', () => {
  const g = newGame(1, 'Aldren', 'fighter', 'human');

  it('exporta y restaura la misma partida en otro archivo', () => {
    const r = importGame(exportGame(g, 150), 3, 150);
    expect('game' in r && r.game.slot).toBe(3);
    expect('game' in r && r.game.party[0].name).toBe('Aldren');
  });

  it('rechaza textos que no son copias', () => {
    expect(importGame('hola', 1, 150)).toHaveProperty('error');
    expect(importGame('{"mazmorreo":1}', 1, 150)).toHaveProperty('error');
    expect(importGame(JSON.stringify({ game: g }), 1, 150)).toHaveProperty('error');
  });

  it('no restaura copias de una versión más nueva', () => {
    const r = importGame(exportGame(g, 160), 1, 150);
    expect('error' in r && r.error).toMatch('v0.160');
  });

  it('en desarrollo (versión 0) acepta cualquier copia', () => {
    expect(importGame(exportGame(g, 160), 1, 0)).toHaveProperty('game');
  });

  it('rechaza con un mensaje claro una copia sin personajes', () => {
    const r = importGame(JSON.stringify({ mazmorreo: 1, build: 150, game: { ...g, party: [] } }), 1, 150);
    expect('error' in r && r.error).toMatch('ningún personaje');
  });
});

describe('partidas de versiones anteriores', () => {
  /** Partida en la zona 1 guardada sin ninguno de los campos opcionales de Game (como las más antiguas). */
  function oldGame(): Game {
    const g0 = newGame(1, 'Aldren', 'fighter', 'human');
    enterZone(g0, 'z1');
    const keep = ['slot', 'savedAt', 'rng', 'place', 'zone', 'pos', 'prev', 'visited', 'party', 'gold', 'done', 'found', 'enemyHp', 'fled', 'won'];
    return Object.fromEntries(Object.entries(clone(g0)).filter(([k]) => keep.includes(k))) as unknown as Game;
  }

  it('se restaura, queda al día y se puede seguir jugando', () => {
    const r = importGame(JSON.stringify({ mazmorreo: 1, build: 100, game: oldGame() }), 2, 150);
    if (!('game' in r)) throw new Error(r.error);
    const gg = r.game;
    expect(gg.fmt).toBe(SAVE_FMT);
    expect(gg.log).toEqual([]);
    expect(gg.elems).toBeDefined();
    const pass = passable(gg, gg.zone);
    const to = neighbors(gg.pos).find(n => pass.has(hkey(n)))!;
    expect(() => step(gg, to)).not.toThrow();
    expect(gg.pos).toEqual(to);
  });

  it('ponerla al día dos veces no cambia nada', () => {
    const gg = oldGame();
    migrateGame(gg);
    const once = JSON.stringify(gg);
    migrateGame(gg);
    expect(JSON.stringify(gg)).toBe(once);
  });

  it('las partidas nuevas ya nacen con el formato actual', () => {
    expect(newGame(1, 'Aldren', 'fighter', 'human').fmt).toBe(SAVE_FMT);
  });
});
