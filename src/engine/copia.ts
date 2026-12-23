import { Game, SAVE_FMT } from './game';
import { fixBusyDrops, fixMovedCells } from './dungeon';
import { migrateElements } from './elementos';
import { wonAdv } from './aventuras';

/**
 * Copia de seguridad de una partida: un texto que se guarda fuera del juego (en Android con Compartir,
 * en la web como archivo) y se restaura en un archivo de guardado vacío. Sin cuentas ni servidores.
 */
export interface Copia { mazmorreo: 1; build: number; game: Game }

export const exportGame = (g: Game, build: number): string => JSON.stringify({ mazmorreo: 1, build, game: g } satisfies Copia);

/** Lee una copia y la prepara para el archivo `slot`. Devuelve la partida o el motivo por el que no vale. */
export function importGame(text: string, slot: number, build: number): { game: Game } | { error: string } {
  let c: Partial<Copia>;
  try {
    c = JSON.parse(text.trim());
  } catch {
    return { error: 'El texto no es una copia de Mazmorreo. Pégalo entero, sin cortar.' };
  }
  const g = c?.game as Game | undefined;
  if (c?.mazmorreo !== 1 || !g || typeof g !== 'object' || !Array.isArray(g.party) || !g.zone || !g.rng || !Array.isArray(g.visited)) {
    return { error: 'El texto no es una copia de Mazmorreo. Pégalo entero, sin cortar.' };
  }
  if (!g.party.length) return { error: 'La copia no tiene ningún personaje y no se puede restaurar.' };
  // Una copia de una versión más nueva puede traer datos que esta no entiende.
  if (build && typeof c.build === 'number' && c.build > build) {
    return { error: `La copia es de la versión v0.${c.build} y tienes la v0.${build}. Actualiza el juego antes de restaurarla.` };
  }
  g.slot = slot;
  migrateGame(g);
  return { game: g };
}

/**
 * Pone al día una partida guardada con una versión anterior. Todos los arreglos de partidas antiguas van aquí,
 * y se aplica al cargar un archivo, al volver al último guardado tras una derrota y al restaurar una copia.
 * Cada arreglo debe poder repetirse sin cambiar nada en una partida que ya está al día.
 */
export function migrateGame(g: Game) {
  g.log ??= []; // partidas guardadas antes de la v0.7
  fixMovedCells(g);
  fixBusyDrops(g);
  migrateElements(g);
  // Partidas de antes de que Hondaroca dejase la Esquirla: va al baúl si no se ha robado ya.
  if (wonAdv(g, 'hondaroca') && !g.flags?.includes('robo')) g.trophies = [...new Set([...(g.trophies ?? []), 'hondaroca_shard'])];
  // Charlas con premio en cada una (2026-12-22): quien ya las tuvo recibe lo que le toca.
  for (const c of [...g.party, ...(g.bench ?? [])]) {
    const n = g.bond?.[c.id]?.talks ?? 0;
    if (n >= 1) c.inspired = true;
  }
  g.fmt = SAVE_FMT;
}
