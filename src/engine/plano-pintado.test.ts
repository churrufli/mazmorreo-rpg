import { newGame } from './game';
import { Hex, cellMap, enterZone, fixMovedCells, hkey, neighbors, passable, plan, zoneById } from './dungeon';

describe('zona 1 de Hondaroca redibujada desde la ilustración', () => {
  test('una partida guardada con el plano antiguo vuelve a la entrada y conserva las salas vistas', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'z1');
    g.pos = [-5, 1];
    g.prev = [-5, 1];
    g.visited = ['-2,-1', '-5,1', hkey(plan('z1').start)];
    g.done.push('z1_r01');
    g.saved = { z1: { visited: ['-3,0'], pos: [-3, 0], prev: [-3, 0] } };
    fixMovedCells(g);
    const cells = cellMap('z1');
    expect(g.pos).toEqual(plan('z1').start);
    expect(g.visited.every(k => cells.has(k))).toBe(true);
    const boca = zoneById('z1').rooms.findIndex(r => r.id === 'z1_r01');
    expect([...cells].filter(([, i]) => i === boca).every(([k]) => g.visited.includes(k))).toBe(true);
    expect(g.saved.z1.pos).toEqual(plan('z1').start);
  });

  test('quien estaba en una casilla que ahora es pasadizo secreto vuelve a la entrada, y lo que dejó en el suelo también', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'z1');
    g.pos = [-5, 16];
    g.visited = ['-5,16', hkey(plan('z1').start)];
    g.drops = { 'z1:1,11': [{ id: 'potion_healing' } as any] };
    g.wonAt = { z1_e01: '-5,1' };
    fixMovedCells(g);
    const start = hkey(plan('z1').start);
    expect(hkey(g.pos)).toBe(start);
    expect(g.visited).not.toContain('-5,16');
    expect(g.drops).toEqual({ [`z1:${start}`]: [{ id: 'potion_healing' }] });
    expect(g.wonAt).toEqual({});
  });

  test('una partida con casillas que siguen existiendo no cambia', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'z1');
    const before = JSON.stringify(g);
    fixMovedCells(g);
    expect(JSON.stringify(g)).toBe(before);
  });
});

describe('pasillos de la Fortaleza enana como en la ilustración', () => {
  // Los dos tramos de cada pasillo solo se tocaban por una esquina y no se podía pasar de uno a otro.
  test.each([
    [[2, 15], [3, 15], [3, 16]],
    [[-4, 27], [-3, 27], [-3, 28]],
  ] as Hex[][])('%j, %j y %j quedan seguidas', (a, mid, b) => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'm3');
    const pass = passable(g, 'm3');
    expect(pass.has(hkey(mid))).toBe(true);
    const near = (x: Hex, y: Hex) => neighbors(x).some(n => hkey(n) === hkey(y));
    expect(near(a, mid) && near(mid, b)).toBe(true);
  });
});

describe('tumba falsa como en la ilustración', () => {
  // El pasillo de la despensa acababa una casilla antes del de la cámara del arquitecto y no se podía pasar de uno a otro.
  test('[-4,28], [-3,28] y [-2,28] quedan seguidas', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 's1');
    const pass = passable(g, 's1');
    expect(pass.has('-3,28')).toBe(true);
    const near = (x: Hex, y: Hex) => neighbors(x).some(n => hkey(n) === hkey(y));
    expect(near([-4, 28], [-3, 28]) && near([-3, 28], [-2, 28])).toBe(true);
  });
});

describe('pasillos sin salida como en la ilustración', () => {
  // Pasillos que acababan en una casilla suelta aunque la ilustración los pinta abiertos hasta el siguiente tramo.
  test.each([
    ['m2', [2, 13], [3, 12], [4, 12]],
    ['s4', [-5, 28], [-5, 27], [-4, 26]],
  ] as [string, Hex, Hex, Hex][])('%s: %j, %j y %j quedan seguidas', (zone, a, mid, b) => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, zone);
    const pass = passable(g, zone);
    expect(pass.has(hkey(mid))).toBe(true);
    const near = (x: Hex, y: Hex) => neighbors(x).some(n => hkey(n) === hkey(y));
    expect(near(a, mid) && near(mid, b)).toBe(true);
  });
});
