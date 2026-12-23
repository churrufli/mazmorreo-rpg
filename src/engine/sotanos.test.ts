// Sótanos secretos: un mapa pequeño por aventura, con escalera escondida, un combate y un cofre que debilita al jefe.
import { newGame, Game } from './game';
import { backToPrevious, bossEncounter, bossPrep, cellarParent, contentById, enterZone, hkey, objective, objectiveHints, passable, plan, previousZone, step, zoneArt, zoneById, Hex } from './dungeon';
import { applyDamage, current, endTurn, enemyTurn, startCombat } from './combat';
import { createAlly } from './rules';
import { foesNow } from './escenas';

const SOTANOS = [
  { zone: 'zx', up: 'z2', secret: 'z2_sot', chest: 'zx_c01', flag: 'zx_planos', boss: 'Orvane' },
  { zone: 'bx', up: 'b2', secret: 'b2_sot', chest: 'bx_c01', flag: 'bx_savia', boss: 'Treant' },
  { zone: 'mx', up: 'm3', secret: 'm3_sot', chest: 'mx_c01', flag: 'mx_paga', boss: 'Young White Dragon' },
  { zone: 'sx', up: 's2', secret: 's2_sot', chest: 'sx_c01', flag: 'sx_vivero', boss: 'Xiximanter' },
  { zone: 'cx', up: 'c3', secret: 'c3_sot', chest: 'cx_c01', flag: 'cx_notas', boss: 'Hydra' },
];
const cell = (k: string) => k.split(',').map(Number) as Hex;

describe.each(SOTANOS)('sótano $zone', s => {
  const stair = plan(s.up).marks.find(m => m.kind === 'cellar' && m.id === s.zone)!;
  const k = `${stair.q},${stair.r}`;

  it('cuelga de su zona, tiene tres salas conectadas y lo que necesita', () => {
    expect(cellarParent(s.zone)).toBe(s.up);
    expect(contentById(s.secret)?.c.reveals).toBe(`cellar:${s.zone}`);
    // La escalera está en una casilla de la sala del secreto.
    const room = contentById(s.secret)!.room.id;
    const idx = plan(s.up).rooms.indexOf(room);
    expect(plan(s.up).cells.some(([q, r, i]) => `${q},${r}` === k && i === idx)).toBe(true);
    const p = plan(s.zone);
    expect(p.rooms).toHaveLength(3);
    expect(p.cells.length).toBeGreaterThanOrEqual(30);
    expect(p.marks.some(m => m.kind === 'encounter')).toBe(true);
    expect(p.marks.some(m => m.kind === 'chest' && m.id === s.chest)).toBe(true);
    // Todo el sótano se puede recorrer desde la escalera.
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    const pass = passable(g, s.zone);
    const seen = new Set([hkey(p.start)]);
    const q = [p.start];
    while (q.length) {
      const [a, b] = q.shift()!;
      for (const [x, y] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) {
        const n = `${a + x},${b + y}`;
        if (pass.has(n) && !seen.has(n)) { seen.add(n); q.push(cell(n)); }
      }
    }
    expect(seen.size).toBe(pass.size);
  });

  it('la escalera no se ve ni se pisa hasta encontrar el secreto; luego baja y vuelve a la misma casilla', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, s.up);
    expect(passable(g, s.up).has(k)).toBe(false);
    g.found.push(s.secret);
    expect(passable(g, s.up).has(k)).toBe(true);
    const down = step(g, cell(k));
    expect(down).toContainEqual({ kind: 'zone', to: s.zone, down: true });
    enterZone(g, s.zone);
    expect(g.zone).toBe(s.zone);
    expect(previousZone(g)).toBe(s.up);
    expect(objective(g)).toBe('Explorad el sótano');
    backToPrevious(g);
    expect(g.zone).toBe(s.up);
    expect(hkey(g.pos)).toBe(k);
  });

  it('la pista sale en el objetivo hasta encontrar la escalera y después hasta vaciar el sótano', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, s.up);
    const room = contentById(s.secret)!.room.id;
    const pend = (zoneById(s.up) as any).pending as { from: string; until: string; text: string }[];
    const look = pend.find(p => p.from === room && p.until === s.secret)!.text;
    const go = pend.find(p => p.from === s.secret && p.until === s.flag)!.text;
    expect(objectiveHints(g)).not.toContain(look);
    g.done.push(room);
    expect(objectiveHints(g)).toContain(look);
    g.found.push(s.secret);
    expect(objectiveHints(g)).not.toContain(look);
    expect(objectiveHints(g)).toContain(go);
    g.flags = [...(g.flags ?? []), s.flag];
    expect(objectiveHints(g)).not.toContain(go);
  });

  it('el cofre deja la marca y el jefe sale debilitado', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, s.zone);
    const m = plan(s.zone).marks.find(x => x.id === s.chest)!;
    g.done.push(...plan(s.zone).marks.filter(x => x.kind === 'encounter').map(x => x.id));
    const evs = step(g, [m.q, m.r]);
    expect(g.flags).toContain(s.flag);
    expect(evs.some(e => e.kind === 'msg' && e.title === 'Cofre')).toBe(true);
    expect(bossPrep(g, s.boss)).toHaveLength(1);
  });
});

/** Juega turnos (el grupo pasa, los enemigos actúan) hasta llegar a ese asalto. */
function untilRound(g: Game, cb: ReturnType<typeof startCombat>, round: number) {
  for (const u of cb.units) if (u.side === 'party') u.hp = u.maxHp = 500;
  for (let i = 0; i < 200 && cb.round < round && !cb.result; i++) {
    const u = current(cb);
    if (u.side === 'enemy') enemyTurn(g, cb); else endTurn(g, cb);
  }
}

const ALLIES = ['brunna', 'tiko', 'edmund'];
function bossFight(zone: string, flags: string[], allies: string[] = []): { g: Game; cb: ReturnType<typeof startCombat> } {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 3;
  for (const a of allies) g.party.push(createAlly(a, 6, 14000));
  enterZone(g, zone);
  g.flags = [...(g.flags ?? []), ...flags];
  return { g, cb: startCombat(g, bossEncounter(zone)) };
}

describe('efectos de los sótanos en los jefes', () => {
  it('Xiximanter llega con un guardián menos', () => {
    const n = (f: string[]) => bossFight('s4', f, ALLIES).cb.units.filter(u => u.mon === 'Fungus Goblin').length;
    expect(n(['sx_vivero'])).toBe(n([]) - 1);
  });

  it('sin paga, ningún kobold acude a Vharzûl', () => {
    const kobolds = (f: string[]) => {
      const { g, cb } = bossFight('m4', f, ALLIES);
      untilRound(g, cb, 4);
      return cb.units.filter(u => u.name.startsWith('Kobold de refresco')).length;
    };
    expect(kobolds([])).toBe(1);
    expect(kobolds(['mx_paga'])).toBe(0);
  });

  it('sin la savia de la bodega el Corazón no se regenera', () => {
    const healed = (f: string[]) => {
      const { g, cb } = bossFight('b4', f, ALLIES);
      const b = cb.units.find(u => u.mon === 'Treant')!;
      b.hp = b.maxHp - 20;
      untilRound(g, cb, 2);
      return cb.log.some(l => l.t.includes('alimentan al Corazón'));
    };
    expect(healed([])).toBe(true);
    expect(healed(['bx_savia'])).toBe(false);
  });

  it('sin los planos Orvane no recarga la Onda', () => {
    const { g, cb } = bossFight('z4', ['zx_planos'], ALLIES);
    const o = cb.units.find(u => u.mon === 'Orvane')!;
    o.recharge!['Onda atronadora'] = false;
    for (let i = 0; i < 30; i++) { o.warn = undefined; cb.turn = cb.order.indexOf(o.key); endTurn(g, cb); }
    expect(o.recharge!['Onda atronadora']).toBe(false);
  });

  it('con las notas destruidas el ritual de Morvan dura dos asaltos más', () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    g.rng.seed = 5;
    g.party.push(createAlly('brunna', 6, 14000), createAlly('zeyna', 6, 14000, 'tumba'), createAlly('calixta', 6, 14000, 'isla'));
    enterZone(g, 'c4');
    g.flags = [...(g.flags ?? []), 'cx_notas'];
    const cb = startCombat(g, 'c4_e06');
    const hy = cb.units.find(u => u.mon === 'Hydra')!;
    const mo = cb.units.find(u => u.mon === 'Morvan')!;
    const hero = cb.units.find(u => u.charId === 'hero')!;
    hy.hp = Math.floor(hy.maxHp / 2) + 1;
    applyDamage(g, cb, hy, 2, 'fuego', hero);
    expect(mo.ritual?.of).toBe(5);
  });
});

describe('arte de los sótanos', () => {
  it('sin mapa propio usan las texturas de su zona, no el mapa pintado de arriba', () => {
    for (const s of SOTANOS) {
      const art = zoneArt(s.zone);
      expect(art.floor).toBe(zoneArt(s.up).floor);
      expect(art.plano?.img).not.toBe(zoneArt(s.up).plano?.img);
    }
  });
});

describe('enemigos de los sótanos', () => {
  const ENC: Record<string, string> = { zx: 'zx_e01', bx: 'bx_e01', mx: 'mx_e01', sx: 'sx_e01', cx: 'cx_e01' };
  const total = (g: Game, id: string) => foesNow(g, id).reduce((n, e) => n + e.count, 0);
  it.each(Object.keys(ENC))('%s: 2 con el héroe solo y 3 con grupo', z => {
    const solo = newGame(1, 'Prueba', 'fighter', 'human');
    expect(total(solo, ENC[z])).toBe(2);
    const grupo = newGame(1, 'Prueba', 'fighter', 'human');
    grupo.party.push(createAlly('brunna', 2, 300));
    expect(total(grupo, ENC[z])).toBe(3);
    grupo.party.push(createAlly('tiko', 2, 300));
    expect(total(grupo, ENC[z])).toBe(3);
  });
});
