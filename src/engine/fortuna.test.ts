import { d20Test, fortunaTxt } from './rules';
import type { Char } from './rules';
import { die } from './rng';

/** Primeros dados d20 que sacaría esa semilla (los tests tiran con semilla). */
const peek = (seed: number, n: number) => { const r = { seed }; return Array.from({ length: n }, () => die(r, 20)); };
const seedWith = (ok: (v: number[]) => boolean) => { for (let s = 1; s < 5000; s++) if (ok(peek(s, 2))) return s; throw new Error('sin semilla'); };

describe('Fortuna (mediano, SRD 5.2.1)', () => {
  const halfling = { species: 'halfling', name: 'Tiko' } as Char;
  const human = { species: 'human', name: 'Ana' } as Char;
  const s = seedWith(v => v[0] === 1 && v[1] > 1);
  it('repite el 1 y usa el nuevo resultado', () => {
    expect(d20Test({ seed: s }, halfling)).toEqual({ d20: peek(s, 2)[1], fortuna: true });
  });
  it('no repite a otras especies ni a los enemigos', () => {
    expect(d20Test({ seed: s }, human)).toEqual({ d20: 1, fortuna: false });
    expect(d20Test({ seed: s }, undefined)).toEqual({ d20: 1, fortuna: false });
  });
  it('con ventaja se queda el mayor y con desventaja el menor', () => {
    const t = seedWith(v => v[0] > 1 && v[1] > 1 && v[0] !== v[1]), [a, b] = peek(t, 2);
    expect(d20Test({ seed: t }, human, 1).d20).toBe(Math.max(a, b));
    expect(d20Test({ seed: t }, human, -1).d20).toBe(Math.min(a, b));
  });
  it('se anuncia con el nombre del rasgo', () => {
    expect(fortunaTxt('Tiko')).toBe('Fortuna: Tiko saca un 1 y repite la tirada.');
  });
});
