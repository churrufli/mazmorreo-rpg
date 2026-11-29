// Arranque de Hondaroca y ayudas de la auditoría de diseño (2026-11-29).
import { newGame } from './game';
import { enterZone, lastTime, objective, zoneById } from './dungeon';

describe('arranque de Hondaroca', () => {
  it('el primer compañero se une a mitad de la Boca de la mina', () => {
    const r05 = zoneById('z1').rooms.find(r => r.id === 'z1_r05')!;
    expect((r05.contents as any[]).some(c => c.type === 'ally')).toBe(true);
    expect(zoneById('z2').rooms.some(r => (r.contents as any[]).some(c => c.type === 'ally' && c.default_ally === 'tiko'))).toBe(false);
  });

  it('el objetivo de la zona dice hacia dónde seguir sin decir dónde está', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'z1');
    expect(objective(g)).toMatch(/^(Seguid hacia|Buscad)/);
    enterZone(g, 'z4');
    expect(objective(g)).toBe('Encontrad y derrotad al señor de este lugar');
  });

  it('«La última vez…» sale en la mazmorra con el objetivo y el estado del grupo', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, 'z1');
    const ev = lastTime(g) as any;
    expect(ev.title).toBe('La última vez…');
    expect(ev.lines.some((l: string) => l.startsWith('Objetivo:'))).toBe(true);
    expect(ev.table[0][0]).toBe('Prueba');
    g.place = 'town';
    expect(lastTime(g)).toBeUndefined();
  });
});
