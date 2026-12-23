// Los objetivos de combate se cumplen tal y como dicen (2026-12-23).
import { newGame, Game } from './game';
import { enterZone } from './dungeon';
import { applyDamage, checkEnd, Combat, endTurn, enemyTurn, startCombat } from './combat';
import { createAlly } from './rules';
import { GOALS } from '../data/objetivos';

function party(zone: string, level = 3): Game {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 11;
  for (const a of ['tiko', 'brunna', 'edmund']) g.party.push(createAlly(a, level, level >= 3 ? 900 : 300));
  enterZone(g, zone);
  return g;
}
const piece = (cb: Combat) => cb.units.find(u => u.key === 'piece');
/** Pasa turnos sin hacer nada (el grupo aguanta) hasta el asalto pedido. */
function untilRound(g: Game, cb: Combat, round: number) {
  for (let i = 0; i < 300 && cb.round < round && !cb.result; i++) {
    for (const u of cb.units) if (u.side === 'party') u.hp = 999;
    const u = cb.units.find(x => x.key === cb.order[cb.turn])!;
    if (u.side === 'enemy') enemyTurn(g, cb);
    else { cb.acted = true; endTurn(g, cb); }
  }
}
/** Gana el combate de golpe: todos los enemigos (no la pieza) caen sin daño que divida ni haga huir. */
function win(g: Game, cb: Combat) {
  for (const u of cb.units) if (u.side === 'enemy' && u.key !== 'piece' && !u.dead) { u.hp = 0; u.dead = true; }
  checkEnd(g, cb);
  expect(cb.result).toBe('win');
}

describe('objetivos de combate', () => {
  it('los que se juegan durante todo el combate dicen que hay que ganar', () => {
    for (const x of GOALS.filter(y => ['noflee', 'nodown', 'nosplit', 'noshriek', 'nostone'].includes(y.kind))) {
      expect(x.text).toMatch(/^(Venced|Ganad) /);
    }
  });

  it('pudin negro: aguantar sin dividirlo no lo cumple; vencerlo sin dividirlo sí', () => {
    const g = party('s2');
    const cb = startCombat(g, 's2_e06');
    expect(cb.goal?.g.kind).toBe('nosplit');
    untilRound(g, cb, 5);
    expect(cb.goal?.status).toBe('open');
    win(g, cb);
    expect(cb.goal?.status).toBe('ok');
  });

  it('pudin negro: un golpe cortante lo divide y el objetivo falla', () => {
    const g = party('s2');
    const cb = startCombat(g, 's2_e06');
    const foe = cb.units.find(u => u.side === 'enemy')!;
    applyDamage(g, cb, foe, 6, 'cortante', cb.units.find(u => u.side === 'party')!);
    expect(cb.units.filter(u => u.side === 'enemy' && !u.dead)).toHaveLength(2);
    expect(cb.goal?.status).toBe('fail');
  });

  it('«venced antes del asalto 4» se tacha al empezar el asalto 4, no al acabar', () => {
    const g = party('z3');
    const cb = startCombat(g, 'z3_e04');
    untilRound(g, cb, 3);
    expect(cb.goal?.status).toBe('open');
    untilRound(g, cb, 4);
    expect(cb.goal?.status).toBe('fail');
  });

  it('la catapulta: cortar la cuerda tras el primer disparo cumple el objetivo', () => {
    const g = party('b1', 2);
    const cb = startCombat(g, 'b1_e06');
    untilRound(g, cb, 3);
    expect(cb.goal?.status).toBe('open');
    applyDamage(g, cb, piece(cb)!, 99, 'cortante', cb.units[0]);
    expect(cb.goal?.status).toBe('ok');
  });

  it('la catapulta: ganar con la cuerda entera no cumple el objetivo', () => {
    const g = party('b1', 2);
    const cb = startCombat(g, 'b1_e06');
    untilRound(g, cb, 3);
    win(g, cb);
    expect(cb.goal?.status).toBe('fail');
  });
});
