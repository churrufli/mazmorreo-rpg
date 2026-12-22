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

/** Crónica final: lo que hicisteis en cada aventura, el destino de Morvan y de Aldamar, los trofeos y las despedidas. */
export function chronicle(g: Game): string {
  const C = N.cronica;
  const out: string[] = [C.titulo];
  for (const cap of C.capitulos as { adv: AdvId; resumen: string; marcas: Record<string, (string | null)[]> }[]) {
    if (cap.adv !== 'isla' && !wonAdv(g, cap.adv)) continue;
    const marks = Object.entries(cap.marcas).map(([f, [yes, no]]) => (reached(g, f) ? yes : no)).filter(Boolean);
    out.push([`${ADVS[cap.adv].name}. ${cap.resumen}`, ...marks].join(' '));
  }
  const morvan = pick(g, C.epilogo.morvan), aldamar = pick(g, C.epilogo.aldamar);
  if (morvan) out.push(morvan);
  if (aldamar) out.push(aldamar);
  const town = g.flags?.includes('final_sueno') ? 'A' : g.flags?.includes('final_libertad') ? 'B' : g.flags?.includes('final_viaje') ? 'C' : undefined;
  if (town) out.push(N.pueblo.tras_final[town]);
  const T = N.trofeos;
  out.push(`${T.recuperados} ${T.nuevos} ${T.sin_poder}`, T.baul);
  const bye = g.party.filter(c => !c.dead && !c.isHero && N.despedidas[c.id]).map(c => `${c.name.split(' ')[0]}: «${N.despedidas[c.id]}»`);
  if (bye.length) out.push(bye.join('\n'));
  out.push((C.epilogo.cierre as Lines).map(l => l.text).join(' '), N.finales.frase_final, ...C.epilogo.fin);
  return out.join('\n\n');
}

/** El final elegido: su ilustración y lo que se cuenta, para verlo a pantalla completa. */
export function finaleShown(g: Game): { img: string; lines: Lines } | undefined {
  const k = (['A', 'B', 'C'] as const).find(x => g.flags?.includes(N.finales[x].flag));
  return k ? { img: N.finales[k].img, lines: N.finales[k].text } : undefined;
}
/** Fin de la partida: tras la isla ya no se vuelve a ningún sitio. */
export const gameOver = (g: Game) => wonAdv(g, 'isla');
