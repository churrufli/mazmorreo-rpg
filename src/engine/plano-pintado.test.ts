import { newGame } from './game';
import { cellMap, enterZone, fixMovedCells, hkey, plan, zoneById } from './dungeon';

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
