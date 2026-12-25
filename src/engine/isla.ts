// La isla errante, última aventura: robo de los trofeos, charlas con Nerea, final elegido y crónica de las cinco aventuras.
import ID from '../data/isla.json';
import { ADVS, ADV_LIST, AdvId, wonAdv } from './aventuras';
import { DialogueLine, giveItem, reached } from './dungeon';
import type { Game } from './game';

type Lines = DialogueLine[];
const N = ID.narrativa as any;

/** Trofeos de las aventuras anteriores (los que Morvan se lleva del baúl). */
const PREV = ADV_LIST.filter(a => a.id !== 'isla' && a.reward.item);
const OLD = PREV.map(a => a.reward.item!);

/** ¿Toca el robo? La primera vez que se viaja a Puertosal tras la Tumba. */
export const robPending = (g: Game) => !g.flags?.includes('robo') && wonAdv(g, 'tumba') && !wonAdv(g, 'isla');
/** Lo que se cuenta del robo: el baúl forzado, la carta de Morvan y el camino a Puertosal. */
export const robLines = (): Lines => [...N.pueblo.intro_robo, ...N.pueblo.carta_morvan, ...N.pueblo.intro_viaje];

/** El baúl aparece forzado: faltan los trofeos y queda la carta náutica. */
export function rob(g: Game): boolean {
  if (!robPending(g)) return false;
  g.flags = [...(g.flags ?? []), 'robo'];
  g.trophies = (g.trophies ?? []).filter(t => !OLD.includes(t));
  giveItem(g, 'nautical_chart');
  return true;
}

/** Al terminar la isla vuelven los trofeos robados y se suma la Escama del Horizonte. */
export function giveBack(g: Game) {
  const back = PREV.filter(a => wonAdv(g, a.id)).map(a => a.reward.item!);
  g.trophies = [...new Set([...(g.trophies ?? []), ...back, ADVS.isla.reward.item!])];
}

/** Las cinco piezas de la concha de los monjes: las cuatro anclas y la Escama del Horizonte, en orden de aventura. */
export const PIEZAS = ADV_LIST.map(a => a.reward.item!).filter(Boolean);
/** Piezas que hay ahora en el baúl (tras el robo faltan hasta el final de la isla). */
export const piezasEnBaul = (g: Game) => PIEZAS.map(id => (g.trophies ?? []).includes(id));

/** Zona de la isla ya pisada. */
const seen = (g: Game, z: string) => !!g.saved?.[z] || g.zone === z;
/** Charlas con Nerea, en orden: al llegar, tras cada zona y antes del final. */
const NEREA: [string, (g: Game) => boolean][] = [
  ['llegada', () => true],
  ['tras_c1', g => seen(g, 'c2')],
  ['tras_c2', g => seen(g, 'c3')],
  ['tras_c3', g => seen(g, 'c4')],
  ['antes_final', g => seen(g, 'c4')],
];
/** La siguiente charla con Nerea que toca, si hay. */
export function nereaNext(g: Game): string | undefined {
  if (wonAdv(g, 'isla')) return undefined;
  const k = NEREA.find(([key]) => !g.flags?.includes(`nerea:${key}`));
  return k && k[1](g) ? k[0] : undefined;
}
export const nereaLines = (key: string): Lines => N.nerea[key];
/** Apunta la charla. Escuchar a Nerea tras las tres zonas da su confianza (abre el tercer final). */
export function nereaDone(g: Game, key: string) {
  const f = [...(g.flags ?? []), `nerea:${key}`];
  if (['tras_c1', 'tras_c2', 'tras_c3'].every(k => f.includes(`nerea:${k}`))) f.push('nerea_confianza');
  g.flags = [...new Set(f)];
}

/** Lo que se ve tras vencer a la guardiana, antes de las dos decisiones del final. */
export const finaleIntro = (): Lines => N.final.hidra_caida;
/** Palabras de Nerea antes de elegir el destino de Aldamar. */
export const finaleNerea = (): Lines => N.finales.escena.nerea;
/** ¿Se eligió ya el destino de Aldamar? Entonces la aventura termina. */
export const finaleOver = (g: Game) => g.done.includes('c4_fin_aldamar');

const pick = (g: Game, m: Record<string, string>) => Object.entries(m).find(([f]) => reached(g, f))?.[1];

/** Una pantalla del recorrido final: ilustración, título y párrafos (los de `marcas`, en cursiva). */
export interface Etapa { img: string; title: string; lines: string[]; marcas?: string[] }

/** Recorrido final (el autor 2026-12-22): una pantalla por aventura con su imagen, y después el destino elegido, los trofeos y la despedida. */
export function recorrido(g: Game): Etapa[] {
  const C = N.cronica;
  const out: Etapa[] = [];
  for (const cap of C.capitulos as { adv: AdvId; img: string; resumen: string; marcas: Record<string, (string | null)[]> }[]) {
    if (cap.adv !== 'isla' && !wonAdv(g, cap.adv)) continue;
    const marks = Object.entries(cap.marcas).map(([f, [yes, no]]) => (reached(g, f) ? yes : no)).filter((m): m is string => !!m);
    // Con muchas marcas, el texto sigue en otra pantalla con la misma imagen para que quepa en el móvil.
    for (let i = 0; i === 0 || i < marks.length; i += 3) out.push({ img: cap.img, title: ADVS[cap.adv].name, lines: i ? [] : [cap.resumen], marcas: marks.slice(i, i + 3) });
  }
  const town = g.flags?.includes('final_sueno') ? 'A' : g.flags?.includes('final_libertad') ? 'B' : g.flags?.includes('final_viaje') ? 'C' : undefined;
  const fin = finaleShown(g);
  const eleccion = [pick(g, C.epilogo.aldamar), pick(g, C.epilogo.morvan), town && N.pueblo.tras_final[town]].filter((l): l is string => !!l);
  if (eleccion.length) out.push({ img: fin?.img ?? 'victoria_isla', title: 'Vuestra elección', lines: eleccion });
  const T = N.trofeos;
  out.push({ img: 'escena_altar_anclas', title: 'Los trofeos', lines: [T.recuperados, T.nuevos, T.sin_poder, T.baul] });
  const bye = g.party.filter(c => !c.dead && !c.isHero && N.despedidas[c.id]).map(c => `${c.name.split(' ')[0]}: «${N.despedidas[c.id]}»`);
  for (let i = 0; i < bye.length; i += 3) out.push({ img: 'victoria_isla', title: 'Despedidas', lines: [], marcas: bye.slice(i, i + 3) });
  // Los compañeros que cayeron por el camino (despedidas.ts), con sus últimas palabras.
  for (const l of g.lost ?? []) out.push({ img: l.img, title: 'En memoria', lines: [`${l.name} cayó ${l.where}.`], marcas: [`«${l.words}»`] });
  out.push({ img: 'victoria_isla', title: 'Junto al mar', lines: (C.epilogo.cierre as Lines).map(l => l.text) });
  return out;
}
/** Lo que se lee en la pantalla «Fin»: la frase final y el agradecimiento. */
export const finDelJuego = (): string[] => [N.finales.frase_final, ...(N.cronica.epilogo.fin as string[]).slice(1)];

/** El final elegido: su ilustración y lo que se cuenta, para verlo a pantalla completa. */
export function finaleShown(g: Game): { img: string; lines: Lines } | undefined {
  const k = (['A', 'B', 'C'] as const).find(x => g.flags?.includes(N.finales[x].flag));
  return k ? { img: N.finales[k].img, lines: N.finales[k].text } : undefined;
}
/** Fin de la partida: tras la isla ya no se vuelve a ningún sitio. */
export const gameOver = (g: Game) => wonAdv(g, 'isla');
/** Partida que abre «Continuar aventura»: la última guardada que no esté terminada (una terminada solo enseña el final). */
export const ultimaPartida = <T extends { g?: Game | null }>(saves: T[]) =>
  saves.filter(x => x.g && !gameOver(x.g)).sort((a, b) => (b.g!.savedAt ?? 0) - (a.g!.savedAt ?? 0))[0];
