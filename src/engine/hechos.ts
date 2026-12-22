// Resumen del final de cada aventura: quién hizo qué (el autor 2026-12-22).
import type { AdvId } from './aventuras';
import type { Game, Hechos } from './game';

const first = (name: string) => name.replace(/^(Hermano|Hermana|Dama|Maese) /, '').split(' ')[0];

/** Líneas del resumen: una por personaje y, al final, quién destacó. Vacío si no hay nada que contar. */
export function resumen(g: Game, adv: AdvId): string[] {
  const all = g.hechos?.[adv];
  if (!all) return [];
  const chars = [...g.party, ...(g.bench ?? [])];
  const rows = Object.entries(all)
    .map(([id, h]) => ({ c: chars.find(x => x.id === id), h }))
    .filter((r): r is { c: NonNullable<typeof r.c>; h: Hechos } => !!r.c && (r.h.dmg > 0 || r.h.heal > 0));
  if (!rows.length) return [];
  const lines = rows.map(({ c, h }) => {
    const bits = [
      h.dmg ? `${h.dmg} de daño` : '',
      h.kills ? `${h.kills} ${h.kills === 1 ? 'enemigo abatido' : 'enemigos abatidos'}` : '',
      h.crits ? `${h.crits} ${h.crits === 1 ? 'crítico' : 'críticos'}` : '',
      h.heal ? `${h.heal} PG curados` : '',
    ].filter(Boolean);
    return `${first(c.name)}: ${bits.join(', ')}.`;
  });
  const top = (k: keyof Hechos) => rows.reduce((a, b) => (b.h[k] > a.h[k] ? b : a));
  const best = top('dmg'), healer = top('heal'), saver = top('saves');
  if (rows.length > 1 && best.h.dmg > 0) lines.push(`Más daño: ${first(best.c.name)}.`);
  if (rows.length > 1 && healer.h.heal > 0) lines.push(`Más curación: ${first(healer.c.name)}.`);
  if (saver.h.saves > 0) lines.push(`${first(saver.c.name)} levantó a ${saver.h.saves === 1 ? 'un compañero caído' : `compañeros caídos ${saver.h.saves} veces`}.`);
  return lines;
}
