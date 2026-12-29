// Clima en combate (el autor 2026-12-29): solo en exteriores, según la zona, la mitad de las veces y con reglas del SRD 5.2.1.
import { newGame, Game } from './game';
import { enterZone, zoneById } from './dungeon';
import { advFor, rollWeather, startCombat, ZONE_WEATHER } from './combat';
import { createAlly } from './rules';

function party(zone: string, variant: number): Game {
  const g = newGame(1, 'Prueba', 'ranger', 'human');
  g.rng.seed = 11;
  g.variant = variant;
  for (const a of ['tiko', 'brunna', 'edmund']) g.party.push(createAlly(a, 3, 900));
  enterZone(g, zone);
  return g;
}
const encounters = (zone: string) => zoneById(zone).rooms.flatMap(r => r.contents as any[]).filter((c: any) => c.type === 'encounter').map((c: any) => c.id as string);

test('en interiores nunca hay clima', () => {
  for (const z of ['z1', 'z3', 'b4', 'm3', 'm4', 's1', 'c4']) for (let v = 1; v < 30; v++) {
    const g = party(z, v);
    for (const id of encounters(z)) expect(rollWeather(g, [id])).toBeUndefined();
  }
});

test('en exteriores sale el clima de la zona, más o menos la mitad de las veces', () => {
  for (const z of Object.keys(ZONE_WEATHER)) {
    let some = 0, total = 0;
    for (let v = 1; v < 40; v++) {
      const g = party(z, v);
      for (const id of encounters(z)) {
        const w = rollWeather(g, [id]);
        total++;
        if (w) { some++; expect(ZONE_WEATHER[z]).toContain(w); }
      }
    }
    expect(some / total).toBeGreaterThan(0.3);
    expect(some / total).toBeLessThan(0.7);
  }
});

test('el combate lleva su clima y lo anuncia', () => {
  for (let v = 1; v < 40; v++) {
    const g = party('m1', v);
    const id = encounters('m1')[0];
    const w = rollWeather(g, [id]);
    if (!w) continue;
    const cb = startCombat(g, id);
    expect(cb.weather).toBe(w);
    expect(cb.log.some(l => /Nevada intensa|Viento fuerte/.test(l.t))).toBe(true);
    return;
  }
  throw new Error('ningún combate con clima');
});

test('viento fuerte: desventaja a distancia con armas, no con conjuros ni cuerpo a cuerpo', () => {
  const g = party('m1', 1);
  const cb = startCombat(g, encounters('m1')[0]);
  const h = cb.units.find(u => u.side === 'party')!, t = cb.units.find(u => u.side === 'enemy')!;
  cb.weather = 'wind';
  expect(advFor(cb, h, t, true).down).toContain('viento fuerte');
  expect(advFor(cb, h, t, true, true).down).not.toContain('viento fuerte');
  expect(advFor(cb, h, t, false).down).not.toContain('viento fuerte');
  cb.weather = 'rain';
  expect(advFor(cb, h, t, true).down).not.toContain('viento fuerte');
});
