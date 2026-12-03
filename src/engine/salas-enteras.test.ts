import { newGame } from './game';
import { cellMap, enterZone, plan, visibleCells } from './dungeon';

// Al pisar una sala o una zona abierta se ve entera; un camino solo se ve al recorrerlo (el autor 2026-12-03).
const seen = (zone: string, room: string) => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, zone);
  const p = plan(zone);
  const i = p.rooms.indexOf(room);
  const secret = new Set(p.marks.filter(m => m.kind === 'secret').flatMap(m => m.path ?? []));
  const cells = [...cellMap(zone)].filter(([k, j]) => j === i && !secret.has(k)).map(([k]) => k);
  g.visited = [cells[0]];
  const vis = visibleCells(g);
  return cells.every(k => vis.has(k));
};

test('las salas y zonas abiertas se ven enteras al entrar', () => {
  expect(seen('m3', 'm3_r08')).toBe(true); // Portón del glaciar: ancho aunque esté marcado como pasillo
  expect(seen('m3', 'm3_r09')).toBe(true); // Atrio de los contrapesos
  expect(seen('m3', 'm3_r04')).toBe(true); // Forja extinguida
  expect(seen('z4', 'z4_r02')).toBe(true); // Claustro de los iniciados
});

test('los caminos estrechos solo se ven al recorrerlos', () => {
  expect(seen('b2', 'b2_r10')).toBe(false); // Pasaje de las raíces tensas
  expect(seen('z2', 'z2_r07')).toBe(false); // Galería de los tributos
  expect(seen('z1', 'z1_r06')).toBe(false); // Pozo de las profundidades
});
