// Acertijos que abren la escalera de los sótanos.
import { ACERTIJOS } from '../data/acertijos';
import { newGame } from './game';
import { contentById, enterZone, hkey, neighbors, passable, plan, step, Hex } from './dungeon';
import { firstPiece, puzzleSolved, puzzleState, solution, stairsCell, touchPiece, wantDirs } from './acertijos';

const cell = (k: string) => k.split(',').map(Number) as Hex;
const reach = (pass: Set<string>, from: Hex) => {
  const seen = new Set([hkey(from)]);
  const q = [from];
  while (q.length) for (const n of neighbors(q.shift()!)) if (pass.has(hkey(n)) && !seen.has(hkey(n))) { seen.add(hkey(n)); q.push(n); }
  return seen;
};

describe.each(ACERTIJOS)('acertijo $id', p => {
  const game = () => {
    const g = newGame(1, 'Prueba', 'fighter', 'human');
    enterZone(g, p.zone);
    return g;
  };

  it('las piezas están en la sala del secreto, no se pisan y no cortan el paso', () => {
    const pl = plan(p.zone);
    const room = pl.rooms.indexOf(contentById(p.secret)!.room.id);
    for (const k of p.pieces) {
      expect(pl.cells.some(([q, r, i]) => `${q},${r}` === k && i === room)).toBe(true);
      expect(pl.marks.some(m => `${m.q},${m.r}` === k && m.kind !== 'prop')).toBe(false);
    }
    const g = game();
    g.found.push(...pl.marks.filter(m => m.kind === 'secret').map(m => m.id));
    const pass = passable(g, p.zone);
    for (const k of p.pieces) expect(pass.has(k)).toBe(false);
    // Las piezas no dejan sin paso nada de lo que se alcanzaba sin ellas, escalera incluida, y cada una se toca desde un lado.
    const seen = reach(pass, pl.start);
    const before = reach(new Set([...pass, ...p.pieces]), pl.start);
    expect([...before].filter(k => !seen.has(k) && !p.pieces.includes(k))).toEqual([]);
    expect(seen.has(stairsCell(p)!)).toBe(true);
    for (const k of p.pieces) expect(neighbors(cell(k)).some(n => seen.has(hkey(n)))).toBe(true);
  });

  it('empieza sin resolver y lo resuelve su solución; entonces se puede bajar', () => {
    const g = game();
    if (p.kind === 'girar') expect(puzzleState(g, p)).not.toEqual(wantDirs(p));
    const sol = solution(p, puzzleState(g, p));
    expect(sol.length).toBeGreaterThan(1);
    sol.forEach((i, n) => {
      const evs = touchPiece(g, p, i);
      expect(puzzleSolved(g, p)).toBe(n === sol.length - 1);
      if (n === sol.length - 1) expect(evs).toEqual([{ kind: 'look', id: p.secret }]);
    });
    expect(passable(g, p.zone).has(stairsCell(p)!)).toBe(true);
    expect(step(g, cell(stairsCell(p)!))).toContainEqual(expect.objectContaining({ kind: 'zone', down: true }));
  });

  it('la percepción no abre la escalera: marca la pieza por la que empezar', () => {
    const g = game();
    g.party[0].abil.wis = 30;
    const room = contentById(p.secret)!.room;
    g.done = g.done.filter(d => d !== room.id);
    const k = plan(p.zone).cells.filter(([q, r, i]) => i === plan(p.zone).rooms.indexOf(room.id) && passable(g, p.zone).has(`${q},${r}`)).map(([q, r]) => [q, r] as Hex)[0];
    g.pos = neighbors(k).find(n => passable(g, p.zone).has(hkey(n)) && hkey(n) !== hkey(k)) ?? k;
    step(g, k);
    expect(g.found).not.toContain(p.secret);
    expect(g.pistas).toContain(p.id);
    expect(p.pieces[firstPiece(p)]).toBeDefined();
    expect(solution(p, puzzleState(g, p))[0]).toBe(firstPiece(p));
  });
});

it('orden: equivocarse vuelve a empezar', () => {
  const p = ACERTIJOS.find(x => x.kind === 'orden')!;
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  touchPiece(g, p, p.order![0]);
  expect(puzzleState(g, p)).toEqual([1]);
  touchPiece(g, p, p.order![2]);
  expect(puzzleState(g, p)).toEqual([0]);
});
