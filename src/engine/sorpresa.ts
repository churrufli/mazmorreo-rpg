// Elegir cómo empieza el combate (2026-11-27): acercarse en sigilo, atacar o estudiar a los enemigos.
// Sorpresa del SRD 5.2.1: quien es sorprendido tira la iniciativa con desventaja, y nada más.
// Estudiar es la acción Estudio: una prueba de Inteligencia (Arcanos, Naturaleza o Religión) que desvela sus rasgos.
import { MONSTERS, SKILLS, Skill } from '../data/srd';
import { bossEncounter, contentById, encounterById, Ev, ShownRoll } from './dungeon';
import { foesNow } from './escenas';
import type { Game } from './game';
import { die } from './rng';
import { Char, d20Test, elvenBoots, elvenName, isDown, passivePerception, skillBonus } from './rules';

/** Texto de la tirada de Sigilo, con la ventaja y Fortuna (mediano) nombradas como en el SRD. */
const stealthTxt = (c: Char, fortuna: boolean) =>
  `Sigilo de ${c.name}${elvenBoots(c) ? ` (con ventaja: ${elvenName(c)})` : ''}${fortuna ? ' (Fortuna: repite un 1)' : ''}`;

/** ¿Se puede elegir cómo empezar este combate? No con el jefe ni con un grupo del que ya huisteis. */
export const approachable = (g: Game, id: string) =>
  !!encounterById(id) && id !== bossEncounter(g.zone) && !g.fled.includes(id) && !g.done.includes(id) && g.party.some(c => !isDown(c));

/**
 * ¿Habéis hablado ya con estos enemigos? Lo marca el diálogo de su sala con «talk» (y se ha visto al entrar).
 * Entonces saben que estáis ahí: no hay sigilo ni sorpresa (SRD 5.2.1), el autor 2026-12-01.
 */
export function talked(g: Game, id: string) {
  const room = contentById(id)?.room;
  return !!room && g.done.includes(room.id) && room.contents.some((c: any) => c.type === 'dialogue' && c.talk === id);
}

const mons = (g: Game, id: string) => foesNow(g, id).map(e => MONSTERS[e.srd_creature]).filter(Boolean);

/** CD de Sigilo: la Percepción pasiva del enemigo más atento (10 + su Sabiduría). */
export const sneakDc = (g: Game, id: string) => 10 + Math.max(0, ...mons(g, id).map(m => m.saves.wis ?? 0));

/** Quién estudia: el que mejor sabe de Arcanos, Naturaleza o Religión, con esa habilidad. */
export function studyWho(g: Game): { c: Char; skill: Skill } {
  const up = g.party.filter(c => !isDown(c));
  const opts = up.flatMap(c => (['arcana', 'nature', 'religion'] as Skill[]).map(skill => ({ c, skill, b: skillBonus(c, skill) })));
  const best = opts.sort((a, b) => b.b - a.b)[0];
  return { c: best.c, skill: best.skill };
}
export const STUDY_DC = 12;

/** Prueba de grupo de Sigilo (SRD 5.2.1): sale bien si al menos la mitad del grupo la supera. */
export function sneak(g: Game, id: string): { ok: boolean; rolls: ShownRoll[] } {
  if (talked(g, id)) return { ok: false, rolls: [] };
  const dc = sneakDc(g, id);
  const up = g.party.filter(c => !isDown(c));
  const rolls = up.map(c => {
    const r = d20Test(g.rng, c, elvenBoots(c) ? 1 : 0), d = r.d20, bonus = skillBonus(c, 'stealth');
    return { d20: d, bonus, dc, ok: d + bonus >= dc, text: stealthTxt(c, r.fortuna) };
  });
  const ok = rolls.filter(r => r.ok).length * 2 >= up.length;
  if (ok) g.surprise = id;
  return { ok, rolls };
}

/** Cuántos enemigos lucharán en este combate (para hablar de uno o de varios). */
export const foeCount = (g: Game, id: string) => foesNow(g, id).reduce((n, e) => n + e.count, 0);

/** Lo que se sabe de cada criatura al estudiarla: resistencias, vulnerabilidades y rasgos especiales. */
export function traitsOf(mon: string): string {
  const m = MONSTERS[mon];
  const t: string[] = [];
  if (m.vuln?.length) t.push(`vulnerable a ${m.vuln.join(', ')}`);
  if (m.resist?.length) t.push(`resiste ${m.resist.join(', ')}`);
  if (m.immune?.length) t.push(`inmune a ${m.immune.join(', ')}`);
  if (m.undeadFortitude) t.push('cuesta tumbarlo salvo con daño radiante o un crítico');
  if (m.packTactics) t.push('caza en manada');
  if (m.attacks.some(a => a.paralyze)) t.push('su ataque puede paralizar');
  if (m.attacks.some(a => a.save?.area)) t.push('tiene un ataque que alcanza a toda una fila');
  if (m.noSleep) t.push('no se le puede dormir');
  return `${m.name}: CA ${m.ac}${t.length ? `, ${t.join('; ')}` : ', sin rasgos especiales'}.`;
}

/** Criaturas que el grupo ya conoce: las estudiadas con éxito y las que ha derrotado alguna vez. */
export function knownKinds(g: Game): Set<string> {
  const k = new Set(g.known ?? []);
  for (const [id, fell] of Object.entries(g.fallen ?? {})) {
    const list = (encounterById(id)?.enemies ?? []).flatMap((e: any) => [e, ...(e.alt ?? [])]);
    for (const name of Object.keys(fell)) { const e = list.find((x: any) => x.name === name); if (e) k.add(e.srd_creature); }
  }
  return k;
}

/**
 * Lo que ya se sabe de un grupo si se conocen todas sus criaturas (el autor 2026-12-23): entonces no se
 * ofrece estudiarlos, se enseñan sus datos. Si falta alguna por conocer, no devuelve nada.
 */
export function knownTraits(g: Game, id: string): string[] | undefined {
  const k = knownKinds(g);
  const kinds = [...new Set(foesNow(g, id).map(e => e.srd_creature))];
  return kinds.length && kinds.every(x => k.has(x)) ? kinds.map(traitsOf) : undefined;
}

/** Estudiar a los enemigos: con éxito, se cuenta lo que tienen de especial. Solo una vez por grupo. */
export function study(g: Game, id: string): Ev {
  const { c, skill } = studyWho(g);
  const r = d20Test(g.rng, c), d = r.d20, bonus = skillBonus(c, skill);
  const ok = d + bonus >= STUDY_DC;
  g.studied = [...(g.studied ?? []), id];
  // Los mismos que lucharán: antes salían los del encuentro sin ajustar al grupo (el autor 2026-12-04).
  const foes = foesNow(g, id);
  const one = foeCount(g, id) === 1;
  const kinds = [...new Set(foes.map(e => e.srd_creature))];
  if (ok) g.known = [...new Set([...(g.known ?? []), ...kinds])];
  return {
    kind: 'msg', title: one ? 'Estudiarlo' : 'Estudiarlos',
    rolls: [{ d20: d, bonus, dc: STUDY_DC, ok, text: `${SKILLS[skill].name} de ${c.name}${r.fortuna ? ' (Fortuna: repite un 1)' : ''}` }],
    lines: ok ? [one ? `${c.name} lo observa con calma y reconoce lo que es.` : `${c.name} los observa con calma y reconoce lo que son.`, ...kinds.map(traitsOf)] : [`${c.name} no saca nada en claro desde aquí.`],
  };
}

/** Pasos seguidos hacia la oscuridad a partir de los cuales se va deprisa (el autor 2026-12-04). */
export const RUSH_STEPS = 3;

/**
 * Ir deprisa por zonas sin ver (el autor 2026-12-04): si el grupo llega a unos enemigos tras avanzar
 * hacia la oscuridad, tira Sigilo como al acercarse en sigilo. Si no lo logra al menos la mitad, os oyen
 * llegar y os sorprenden (tiráis la iniciativa con desventaja). Nunca con quien ya sabe que estáis ahí
 * ni con quien ya intentó emboscaros. Solo una vez por grupo de enemigos.
 */
export function rushed(g: Game, id: string): Ev | undefined {
  if (talked(g, id) || g.lurked?.includes(id)) return undefined;
  g.lurked = [...(g.lurked ?? []), id];
  const dc = sneakDc(g, id);
  const up = g.party.filter(c => !isDown(c));
  if (!up.length) return undefined;
  const rolls: ShownRoll[] = up.map(c => {
    const r = d20Test(g.rng, c, elvenBoots(c) ? 1 : 0), d = r.d20, bonus = skillBonus(c, 'stealth');
    return { d20: d, bonus, dc, ok: d + bonus >= dc, text: stealthTxt(c, r.fortuna) };
  });
  if (rolls.filter(r => r.ok).length * 2 >= up.length) return undefined;
  g.ambush = id;
  const one = foeCount(g, id) === 1;
  return {
    kind: 'msg', title: one ? '¡Os ha oído llegar!' : '¡Os han oído llegar!', rolls,
    img: MONSTERS[foesNow(g, id)[0]?.srd_creature]?.img,
    lines: [`Entrabais deprisa en la oscuridad y ${one ? 'os ha visto' : 'os han visto'} antes que vosotros.`, 'Os han sorprendido: tiráis la iniciativa con desventaja.'],
  };
}

/**
 * Criaturas que acechan y pueden emboscar al grupo, con su Sigilo del SRD 5.2.1 (sin la habilidad, su Destreza).
 * Solo los bichos del bosque: arañas, lobos, jabalíes y serpientes (el autor 2026-11-27).
 */
export const LURKERS: Record<string, number> = {
  Spider: 4, 'Giant Spider': 7, Wolf: 4, 'Dire Wolf': 4, 'Winter Wolf': 5,
  Boar: 0, 'Giant Boar': 0, 'Venomous Snake': 2, 'Giant Constrictor Snake': 2,
};

/**
 * Emboscada: si todo el grupo enemigo son criaturas que acechan, el más sigiloso tira Sigilo contra la
 * Percepción pasiva más alta del grupo. Si gana, no hay cuadro de elegir: el grupo queda sorprendido
 * (tira la iniciativa con desventaja). Solo se intenta una vez por grupo de enemigos.
 */
export function ambush(g: Game, id: string): Ev | undefined {
  if (g.lurked?.includes(id)) return undefined;
  const foes = foesNow(g, id);
  if (!foes.length || !foes.every(e => e.srd_creature in LURKERS)) return undefined;
  g.lurked = [...(g.lurked ?? []), id];
  const up = g.party.filter(c => !isDown(c));
  if (!up.length) return undefined;
  const lead = [...foes].sort((a, b) => LURKERS[b.srd_creature] - LURKERS[a.srd_creature])[0];
  const pp = Math.max(...up.map(passivePerception));
  if (die(g.rng, 20) + LURKERS[lead.srd_creature] < pp) return undefined;
  g.ambush = id;
  return {
    kind: 'msg', title: '¡Emboscada!', img: MONSTERS[lead.srd_creature].img,
    lines: [foeCount(g, id) === 1 ? 'Sale de su escondite antes de que lo veáis.' : 'Salen de su escondite antes de que los veáis.', 'Os han sorprendido: tiráis la iniciativa con desventaja.'],
  };
}
