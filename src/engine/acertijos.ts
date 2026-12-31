// Acertijos que abren la escalera de los sótanos (datos en src/data/acertijos.ts).
import { ACERTIJOS, type Acertijo } from '../data/acertijos';
import type { Game } from './game';
import type { Ev } from './dungeon';
import * as D from './dungeon';

export type { Acertijo };

export const puzzleIn = (zone: string) => ACERTIJOS.find(p => p.zone === zone);
export const puzzleFor = (secret: string) => ACERTIJOS.find(p => p.secret === secret);
/** Casillas de las piezas de la zona (no se pisan). */
export const pieceCells = (zone: string) => new Set(puzzleIn(zone)?.pieces ?? []);
export const pieceAt = (zone: string, k: string) => {
  const p = puzzleIn(zone);
  const i = p ? p.pieces.indexOf(k) : -1;
  return p && i >= 0 ? { p, i } : undefined;
};

const parse = (k: string) => k.split(',').map(Number) as D.Hex;
const px = ([q, r]: D.Hex): [number, number] => [Math.sqrt(3) * (q + r / 2), 1.5 * r];
/** Ángulo en pantalla (radianes, y hacia abajo) de cada dirección de DIRS. */
export const dirAngle = (d: number) => {
  const [x, y] = px(D.DIRS[d]);
  return Math.atan2(y, x);
};
/** Casilla de la escalera que abre el acertijo. */
export const stairsCell = (p: Acertijo) => D.plan(p.zone).marks.find(m => m.kind === 'secret' && m.id === p.secret)?.path?.[0];

/** Girar: dirección (de DIRS) en la que cada pieza mira a la escalera. */
export function wantDirs(p: Acertijo): number[] {
  const t = px(parse(stairsCell(p)!));
  return p.pieces.map(k => {
    const [x, y] = px(parse(k));
    const a = Math.atan2(t[1] - y, t[0] - x);
    const diff = (d: number) => Math.abs(Math.atan2(Math.sin(a - dirAngle(d)), Math.cos(a - dirAngle(d))));
    return [0, 1, 2, 3, 4, 5].reduce((b, d) => (diff(d) < diff(b) ? d : b), 0);
  });
}

const initial = (p: Acertijo) => (p.kind === 'orden' ? [0] : [...p.start!]);
/** Estado: girar = dirección de cada pieza; orden = [aciertos seguidos]; vapor = 1 si la válvula echa vapor. */
export const puzzleState = (g: Game, p: Acertijo): number[] => g.acertijos?.[p.id] ?? initial(p);
export const puzzleSolved = (g: Game, p: Acertijo) => g.found.includes(p.secret);

/** Giro de un toque (en el sentido de las agujas del reloj). */
const turn = (d: number) => (d + 5) % 6;

/** Toques que resuelven el acertijo desde un estado (índices de pieza, en orden). */
export function solution(p: Acertijo, st: number[]): number[] {
  if (p.kind === 'orden') return p.order!.slice(st[0]);
  if (p.kind === 'girar') {
    const want = wantDirs(p);
    return st.flatMap((d, i) => {
      const n = [0, 1, 2, 3, 4, 5].find(k => [...Array(k)].reduce(turn, d) === want[i])!;
      return Array(n).fill(i);
    });
  }
  // Vapor: con tres en fila, cada combinación tiene una sola solución (x2 = s0^s1, x1 = s2^x2, x0 = s0^x1).
  const x2 = st[0] ^ st[1];
  const x1 = st[2] ^ x2;
  const x0 = st[0] ^ x1;
  return [x0, x1, x2].flatMap((x, i) => (x ? [i] : []));
}

/** La pieza por la que empezar (la que marca la percepción). */
export const firstPiece = (p: Acertijo) => solution(p, initial(p))[0];

/** Tocar una pieza. Al resolverlo se abre la escalera. */
export function touchPiece(g: Game, p: Acertijo, i: number): Ev[] {
  if (puzzleSolved(g, p)) return [];
  const st = [...puzzleState(g, p)];
  let done = false;
  if (p.kind === 'girar') {
    st[i] = turn(st[i]);
    done = wantDirs(p).every((d, j) => st[j] === d);
  } else if (p.kind === 'orden') {
    const ok = p.order![st[0]] === i;
    // Equivocarse se nota: lo encendido se apaga y hay que empezar de nuevo.
    if (!ok && st[0] > 0) g.note = `${p.name[0].toUpperCase()}${p.name.slice(1)} se apagan: hay que empezar de nuevo.`;
    st[0] = ok ? st[0] + 1 : p.order![0] === i ? 1 : 0;
    done = st[0] === p.pieces.length;
  } else {
    for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < st.length) st[j] ^= 1;
    done = st.every(v => !v);
  }
  g.acertijos = { ...g.acertijos, [p.id]: st };
  if (!done) return [];
  g.found.push(p.secret);
  g.note = 'Se abre una trampilla: una escalera baja a un sótano.';
  return [{ kind: 'look', id: p.secret }];
}

/** Percepción en la sala del acertijo: no abre nada, marca la pieza por la que empezar. */
export function puzzleHint(g: Game, p: Acertijo) {
  if (g.pistas?.includes(p.id)) return;
  g.pistas = [...(g.pistas ?? []), p.id];
  g.note = `Os fijáis bien en ${p.name}: una brilla más que las otras.`;
}
