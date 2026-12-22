// La posada: quién acompaña al héroe, charlas con los aliados (afinidad e Inspiración heroica)
// y aviso de la aventura siguiente.
import CH from '../data/charlas.json';
import { rumorsAfter } from '../data/hilo';
import type { AdvId } from './aventuras';
import { ADVS, ADV_LIST, wonAdv } from './aventuras';
import { DialogueLine, handOver } from './dungeon';
import type { Game } from './game';
import { Char, MAX_ITEMS, newItem } from './rules';

/** Héroe y hasta tres aliados. */
export const MAX_PARTY = 4;
/**
 * Compañeros que pueden salir del pueblo hacia esa aventura. Con la aventura a medias depende de la zona
 * en la que se dejó: la 1.ª permite uno, la 2.ª dos y de la 3.ª en adelante tres.
 */
export function allyCap(g: Game, adv: AdvId): number {
  // La isla se juega con cuatro desde el principio.
  if (ADVS[adv].veterans) return MAX_PARTY - 1;
  const back = g.backs?.[adv];
  if (!back) return MAX_PARTY - 1;
  const n = ADVS[adv].data.zones.findIndex(z => z.id === back.zone) + 1;
  return n > 0 ? Math.min(MAX_PARTY - 1, n) : MAX_PARTY - 1;
}
/** Nombre corto sin tratamiento: «Hermano Edmund» → «Edmund». */
export const short = (c: Char) => c.name.replace(/^(Hermano|Hermana|Dama|Maese) /, '').split(' ')[0];

const TALKS = CH as Record<string, { talks: DialogueLine[][]; insp: string }>;

/** Aventuras terminadas con ese aliado en el grupo (las partidas de antes cuentan la suya si se ganó). */
export const advsWith = (g: Game, c: Char) => g.bond?.[c.id]?.advs ?? (wonAdv(g, c.adv ?? 'hondaroca') ? 1 : 0);
export const talksDone = (g: Game, id: string) => g.bond?.[id]?.talks ?? 0;

/**
 * Charlas abiertas con él: una por cada dos zonas superadas juntos (acabar la aventura cuenta como superar su última
 * zona) y, como mínimo, una por aventura terminada juntos, como antes (el autor 2026-12-22).
 */
export const talksOpen = (g: Game, c: Char) => {
  const advs = advsWith(g, c);
  return Math.min(3, Math.max(advs, Math.floor(((g.zonesWith?.[c.id] ?? 0) + advs) / 2)));
};

/** Siguiente charla que se puede tener con él (0, 1 o 2), si la hay. */
export function nextTalk(g: Game, c: Char): number | undefined {
  if (c.isHero || !TALKS[c.id]) return undefined;
  const n = talksDone(g, c.id);
  return n < talksOpen(g, c) ? n : undefined;
}

export const talkLines = (id: string, n: number) => TALKS[id].talks[n];

/**
 * Termina una charla y da su premio (el autor 2026-12-22: antes solo la tercera daba algo).
 * 1.ª: Inspiración heroica una vez por aventura. 2.ª: un regalo, una poción de curación mayor (sin subir tiradas, el autor
 * 2026-12-22). 3.ª: la inspiración vuelve en cada zona.
 */
export function finishTalk(g: Game, id: string): string[] {
  const c = [...g.party, ...(g.bench ?? [])].find(x => x.id === id)!;
  const b = { talks: talksDone(g, id) + 1, advs: advsWith(g, c) };
  g.bond = { ...g.bond, [id]: b };
  const first = short(c);
  if (b.talks === 1) {
    c.inspired = true;
    return [`Afinidad con ${first}: 1 de 3.`, `${first} gana Inspiración heroica: una vez por aventura, si falla un ataque, podrá repetir el dado (en combate saldrá «Repetir dado»), y si falla una prueba, la repetirá solo.`];
  }
  if (b.talks === 2) {
    const gift = newItem('potion_greater_healing_1');
    const inChest = c.items.length >= MAX_ITEMS;
    if (inChest) g.chest = [...(g.chest ?? []), gift]; else c.items.push(gift);
    return [`Afinidad con ${first}: 2 de 3.`, `${first} os regala lo que guardaba para un mal día: una poción de curación mayor${inChest ? ', que va al baúl de la posada' : ''}.`];
  }
  return [`Afinidad con ${first}: 3 de 3.`, `«${TALKS[id].insp}.»`, `La Inspiración heroica de ${first} vuelve en cada zona, no solo una vez por aventura.`];
}

/** Al terminar una aventura: cuenta para la afinidad de los que fueron y avisa de la aventura siguiente. */
export function endAdventure(g: Game, adv: AdvId) {
  for (const c of g.party) {
    if (c.isHero || !TALKS[c.id]) continue;
    // Partidas de antes: su propia aventura, si ya estaba ganada, también cuenta.
    const before = g.bond?.[c.id]?.advs ?? ((c.adv ?? 'hondaroca') !== adv && wonAdv(g, c.adv ?? 'hondaroca') ? 1 : 0);
    g.bond = { ...g.bond, [c.id]: { talks: talksDone(g, c.id), advs: before + 1 } };
  }
  // Sin encargos (el autor 2026-11-06). Aviso de la aventura que se abre al vencer al jefe.
  const next = ADV_LIST.find(a => a.prev === adv);
  if (g.errands?.includes(adv)) return;
  g.errands = [...(g.errands ?? []), adv];
  const news: string[] = next ? [`Ya podéis viajar a la siguiente aventura, ${next.name}: id a la puerta del pueblo.`, ...rumorsAfter(adv, g.flags)] : [];
  if (news.length) g.news = [...(g.news ?? []), ...news];
}

/**
 * Manda a un aliado a esperar en la posada. Antes reparte lo que no lleva puesto entre los que siguen;
 * lo que no cabe va al baúl de la posada.
 */
export function sendToInn(g: Game, c: Char): string[] {
  g.party = g.party.filter(p => p !== c);
  g.bench = [...(g.bench ?? []), c];
  if (g.chosen) g.chosen = g.chosen.filter(x => x !== c.id);
  return [`${c.name} vuelve al pueblo y os esperará en la posada.`, ...handOver(g, c)];
}
