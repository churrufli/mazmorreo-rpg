// Objetos contra una amenaza concreta (veneno, fuego, no muertos, basilisco...): solo se ofrecen en las
// tiendas y se guardan en los cofres de las aventuras donde algún enemigo la trae (el autor 2026-11-20).
import { ITEMS, MONSTERS } from '../data/srd';
import { ADVS, AdvId, TOWNS, TownId } from './aventuras';

/** Amenaza de la que protege cada objeto: un tipo de daño, los no muertos o una criatura concreta. */
export const COUNTERS: Record<string, string> = {
  antidote: 'veneno',
  potion_poison_resistance: 'veneno',
  potion_resistance_fire: 'fuego',
  potion_resistance_necrotic: 'necrótico',
  potion_resistance_acid: 'ácido',
  cold_resistance_potion: 'frío',
  holy_water: 'undead',
  steel_mirror: 'Basilisk',
};

const THREATS = new Map<AdvId, Set<string>>();
/** Lo que traen los enemigos de una aventura (también sus variantes): tipos de daño, «undead» y sus nombres del SRD. */
export function threats(adv: AdvId): Set<string> {
  const cached = THREATS.get(adv);
  if (cached) return cached;
  const out = new Set<string>();
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    const c = (o as { srd_creature?: string }).srd_creature;
    const m = c ? MONSTERS[c] : undefined;
    if (c && m) {
      out.add(c);
      if (m.ai === 'undead') out.add('undead');
      for (const a of m.attacks) { out.add(a.type); if (a.extra) out.add(a.extra.type); }
    }
    Object.values(o).forEach(walk);
  };
  walk(ADVS[adv].data.zones);
  THREATS.set(adv, out);
  return out;
}

/** Si un objeto sirve en una aventura: los generales siempre; los de una amenaza, solo si está allí. */
export const usefulIn = (id: string, adv: AdvId) => !COUNTERS[id] || threats(adv).has(COUNTERS[id]);

/** Lo que vende la tienda de un pueblo: lo suyo que sirva en su aventura y los remedios de lo que hay allí. */
export function shopStock(town: TownId): string[] {
  const adv = TOWNS[town].adv;
  const base = TOWNS[town].stock.filter(id => usefulIn(id, adv));
  const extra = Object.keys(COUNTERS).filter(id => usefulIn(id, adv) && !base.includes(id));
  return [...base, ...extra];
}

/** Guardián de cada zona: su encuentro con más PX (en la última, el jefe de la aventura). */
const GUARDS = new Map<string, string>();
export function zoneGuardian(adv: AdvId, zone: string): string | undefined {
  if (GUARDS.has(zone)) return GUARDS.get(zone);
  const z = ADVS[adv].data.zones.find(x => x.id === zone);
  const encs = (z?.rooms ?? []).flatMap(r => r.contents as { type: string; id: string; trigger?: string; xp_total?: number }[])
    .filter(c => c.type === 'encounter' && c.trigger !== 'scene');
  const best = encs.sort((a, b) => (b.xp_total ?? 0) - (a.xp_total ?? 0))[0]?.id;
  if (best) GUARDS.set(zone, best);
  return best;
}

/** Consumibles que se pueden elegir al vencer al guardián de una zona, por su valor según el nivel de la aventura. */
const REWARDS = [
  'potion_healing', 'potion_greater_healing_1', 'antidote', 'restorative_ointment', 'potion_poison_resistance', 'cold_resistance_potion',
  'potion_resistance_fire', 'potion_resistance_necrotic', 'potion_resistance_acid', 'potion_growth', 'potion_giant_strength', 'potion_heroism',
  'potion_speed', 'elixir_health', 'dust_disappearance', 'potion_climbing', 'potion_invulnerability', 'alchemists_fire', 'acid_vial', 'holy_water',
  'scroll_cure_wounds', 'scroll_bless', 'scroll_guiding_bolt', 'scroll_magic_missile', 'scroll_sleep', 'scroll_burning_hands',
];
const CAP: Record<number, number> = { 2: 150, 3: 200, 4: 300, 5: 500, 6: 500 };

/** Tres objetos para elegir uno (el autor 2026-12-22): siempre una poción de curación y dos más distintos que sirvan allí. */
export function rewardChoices(adv: AdvId, rand: () => number): string[] {
  const lvl = ADVS[adv].level;
  const heal = lvl >= 4 ? 'potion_greater_healing_1' : 'potion_healing';
  const pool = REWARDS.filter(id => id !== heal && ITEMS[id] && ITEMS[id].value <= (CAP[lvl] ?? 500) && usefulIn(id, adv));
  const out = [heal];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}
