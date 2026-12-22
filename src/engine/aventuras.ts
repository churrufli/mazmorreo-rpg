// Aventuras del juego y sus pueblos. Las zonas de Hondaroca son z1..z4, las del bosque b1..b4, las de la
// montaña m1..m4, las de la tumba s1..s4 y las de la isla c1..c4, así que un id de zona o de contenido basta para saber a qué aventura pertenece.
import H from '../data/hondaroca.json';
import B from '../data/corazon.json';
import M from '../data/montana.json';
import T from '../data/tumba.json';
import I from '../data/isla.json';
import P from '../data/plano.json';
import { XP_LEVELS } from '../data/srd';
import type { ImgKey } from '../assets';

export type AdvId = 'hondaroca' | 'corazon_hueco' | 'montana' | 'tumba' | 'isla';
export type TownId = 'valdescarcha' | 'vegahumbria' | 'cumbrenieve' | 'arenaroja' | 'puertosal';
export type Design = typeof H;
/** wallDim: oscurece las paredes (0-1) cuando se confunden con el suelo. */
/** plano: ilustración del suelo y las paredes de toda la zona (en píxeles del mapa, desde la casilla 0,0), en vez de las texturas por casilla. */
type Art = { bg: ImgKey; combat: ImgKey; floor: ImgKey; wall: ImgKey; wallDim?: number; plano?: { img: ImgKey; w: number; h: number } };

export interface Adv {
  id: AdvId;
  name: string;
  data: Design;
  town: TownId;
  /** Criatura del jefe final: su combate cierra la aventura. */
  boss: string;
  /** Aliado que sustituye al que comparte clase con el héroe. */
  sub: string;
  intro: ImgKey;
  victoryImg: ImgKey;
  defeatImg: ImgKey;
  victoryText: string;
  defeatText: string;
  reward: { gold: number; item?: string };
  art: Record<string, Art>;
  allyImg: Record<string, ImgKey>;
  speakers: Record<string, string>;
  /** Ilustración de cada personaje que habla (su retrato en los diálogos y en el diario). */
  faces: Record<string, ImgKey>;
  /** Aventura anterior: hay que vencerla para abrir esta, y uno de sus aliados puede acompañar al héroe al empezar. */
  prev?: AdvId;
  /**
   * Nivel objetivo (el autor 2026-11-17: 2, 3 y 4; la tumba, 5): dentro de la aventura nadie lo pasa, se alcanza
   * como tarde al entrar en la sala del jefe y es el mínimo con el que se sale de ella.
   */
  level: number;
  /**
   * Multiplicador de los PX de sus combates (por defecto 1): el nivel objetivo llega hacia la mitad de la aventura.
   * El autor 2026-12-02: se subía ya en la primera zona; ahora 2, 1, 2 y 4 (Hondaroca sigue en 2 porque su zona 1 es la más dura).
   * Desde 2026-12-22 los PX solo llenan la barra (ver `xpRatio`) y el nivel llega al cruzar a la zona `levelAt`;
   * este multiplicador ya solo cuenta para el oro de los PX sobrantes.
   */
  xpScale?: number;
  /**
   * Zona (índice, desde 0) en la que se sube al nivel objetivo al entrar (el autor 2026-12-22): antes, los PX llenan
   * la barra pero no suben de nivel. Hondaroca y el Corazón Hueco, en la segunda zona; las demás, en la tercera (por defecto).
   */
  levelAt?: number;
  /** Dónde acompaña el aliado de la aventura anterior («por la linde»). */
  escortWhere?: string;
  /**
   * Veteranos de las aventuras anteriores que salen con el héroe (la isla: dos). No vuelven al pueblo cuando se
   * une el aliado de la aventura: se lucha con cuatro desde el principio.
   */
  veterans?: number;
  /** Descanso del mapa (la imagen de su casilla). */
  restImg: ImgKey;
  /** Ilustración de las trampas de la aventura (aviso al caer y casilla desactivada). */
  trapImg: ImgKey;
}

const art = (bg: string, wall = bg): Art => ({
  bg: `ambiente_${bg}` as ImgKey, combat: `combate_${bg}` as ImgKey, floor: `suelo_${wall}` as ImgKey, wall: `pared_${wall}` as ImgKey,
});
const BD = B as unknown as Design & { traitor: { id: string; name: string } };
const MD = M as unknown as Design & { sage: { id: string; name: string } };
const TD = T as unknown as Design & { npc: { id: string; name: string } };
const ID = I as unknown as Design & { npc: { id: string; name: string } };

export const ADVS: Record<AdvId, Adv> = {
  hondaroca: {
    id: 'hondaroca', name: H.dungeon.name, data: H, town: 'valdescarcha', boss: 'Orvane', sub: 'brunna',
    intro: 'intro', victoryImg: 'victoria_hondaroca', defeatImg: 'derrota',
    victoryText: H.boss.victory_reward, defeatText: 'Todo el grupo ha caído en la oscuridad de Hondaroca.',
    reward: { gold: 150, item: 'hondaroca_shard' },
    art: { z1: { ...art('mina'), plano: { img: 'plano_z1', w: 1024, h: 1536 } }, z2: { ...art('ruinas'), plano: { img: 'plano_z2', w: 1024, h: 1536 } }, z3: { ...art('cripta'), plano: { img: 'plano_z3', w: 1024, h: 1536 } }, z4: { ...art('monasterio'), plano: { img: 'plano_z4', w: 1024, h: 1536 } }, zx: { ...art('ruinas'), plano: { img: 'plano_zx', w: 570, h: 855 } } },
    allyImg: { brunna: 'ally_brunna', tiko: 'ally_tiko', edmund: 'ally_edmund', liss: 'ally_liss' },
    speakers: { brunna: 'Brunna', tiko: 'Tiko', edmund: 'Hermano Edmund', liss: 'Liss', orvane: 'Maese Orvane' },
    faces: { brunna: 'ally_brunna', tiko: 'ally_tiko', edmund: 'ally_edmund', liss: 'ally_liss', orvane: 'orvane' },
    level: 2, xpScale: 2, levelAt: 1, restImg: 'punto_descanso', trapImg: 'trampa',
  },
  corazon_hueco: {
    id: 'corazon_hueco', name: BD.dungeon.name, data: BD, town: 'vegahumbria', boss: 'Treant', sub: 'telmo',
    intro: 'intro_bosque', victoryImg: 'victoria_corazon', defeatImg: 'derrota_generica',
    victoryText: 'El Corazón Hueco cae y sus raíces liberan a los desaparecidos. Los caminos vuelven a abrirse.\nLos cautivos despiertan y regresan a Vegaumbría. Sin Brezna, nadie volverá a alimentarse de ellos.\nEntre los restos encontráis 75 monedas de oro y la Astilla del Corazón.',
    defeatText: 'El Corazón Hueco derrota al grupo. Los desaparecidos siguen presos entre sus raíces.',
    reward: { gold: 75, item: 'heart_fragment' },
    art: { b1: { ...art('linde'), plano: { img: 'plano_b1', w: 1254, h: 1254 } }, b2: { ...art('bosque_profundo'), plano: { img: 'plano_b2', w: 1254, h: 1254 } }, b3: { ...art('cienaga'), plano: { img: 'plano_b3', w: 1240, h: 1269 } }, b4: { ...art('claro_maldito'), bg: 'ambiente_interior_corazon', combat: 'combate_interior_corazon', plano: { img: 'plano_b4', w: 1024, h: 1535 } }, bx: { ...art('bosque_profundo'), plano: { img: 'plano_bx', w: 624, h: 935 } } },
    allyImg: { maren: 'ally_maren', anselmo: 'ally_kallux', ivelle: 'ally_ivelle', telmo: 'ally_telmo' },
    speakers: {
      ...Object.fromEntries(BD.allies.map(a => [a.id, a.name])), [BD.traitor.id]: BD.traitor.name, corazon: BD.boss.name,
    },
    faces: { maren: 'ally_maren', anselmo: 'ally_kallux', ivelle: 'ally_ivelle', telmo: 'ally_telmo', ortiga: 'abuela_ortiga', corazon: 'corazon_hueco' },
    prev: 'hondaroca', level: 3, xpScale: 1, levelAt: 1, escortWhere: 'por la linde', restImg: 'campamento',
    trapImg: 'trampa_bosque',
  },
  montana: {
    id: 'montana', name: MD.dungeon.name, data: MD, town: 'cumbrenieve', boss: 'Young White Dragon', sub: 'aldric',
    intro: 'intro_montana', victoryImg: 'victoria_montana', defeatImg: 'derrota_generica',
    victoryText: 'Vharzûl cae sobre el oro del tributo. El hielo de la cumbre empieza a quebrarse y el paso podrá abrirse de nuevo.\nCumbrenieve ya no tendrá que pagar al dragón. Entre el botín hay 120 monedas de oro y el Sello del Deshielo.',
    defeatText: 'Todo el grupo ha caído en el hielo de la montaña.',
    reward: { gold: 120, item: 'relic_dwarf' },
    art: { m1: { ...art('paso_nevado'), plano: { img: 'plano_m1', w: 1024, h: 1536 } }, m2: { ...art('pinos_helados'), plano: { img: 'plano_m2', w: 1024, h: 1536 } }, m3: { ...art('fortaleza_enana'), plano: { img: 'plano_m3', w: 1024, h: 1536 } }, m4: { ...art('cueva_glaciar'), plano: { img: 'plano_m4', w: 1024, h: 1536 } }, mx: { ...art('fortaleza_enana'), plano: { img: 'plano_mx', w: 546, h: 819 } } },
    allyImg: { vurka: 'ally_vurka', durnok: 'ally_durnok', syrael: 'ally_ghaldra', aldric: 'ally_aldric' },
    speakers: { ...Object.fromEntries(MD.allies.map(a => [a.id, a.name])), sabio: MD.sage.name, dragon: MD.boss.name },
    faces: { vurka: 'ally_vurka', durnok: 'ally_durnok', syrael: 'ally_ghaldra', aldric: 'ally_aldric', sabio: 'ally_telmo', dragon: 'dragon_blanco_joven' },
    prev: 'corazon_hueco', level: 4, xpScale: 2, escortWhere: 'por el paso nevado', restImg: 'hoguera_nieve',
    trapImg: 'trampa_montana',
  },
  // Basada en «Tomb of the Serpent Kings», de Skerples (Coins and Scrolls), CC BY-NC-SA.
  tumba: {
    id: 'tumba', name: TD.dungeon.name, data: TD, town: 'arenaroja', boss: 'Xiximanter', sub: 'teodor',
    intro: 'intro_tumba', victoryImg: 'victoria_tumba', defeatImg: 'derrota_generica',
    victoryText: 'Xiximanter cae entre sus frascos. La luz morada se apaga y cesa la voz que siseaba en los sueños de Arenaroja.\nLos cautivos que habéis liberado pueden regresar a sus hogares. Encontráis 150 monedas de oro y la Corona de los Reyes Serpiente.',
    defeatText: 'Todo el grupo ha caído en la tumba. Xiximanter añade nuevos frascos a su colección.',
    reward: { gold: 150, item: 'serpent_crown' },
    // Paredes más oscuras en todas las zonas para distinguirlas del suelo (el autor 2026-11-19 y 2026-11-20).
    art: { s1: { ...art('tumba_falsa'), wallDim: 0.6, plano: { img: 'plano_s1', w: 1024, h: 1536 } }, s2: { ...art('tumba_superior'), wallDim: 0.45, plano: { img: 'plano_s2', w: 1024, h: 1536 } }, s3: { ...art('salas_sacrificio'), wallDim: 0.5, plano: { img: 'plano_s3', w: 1024, h: 1536 } }, s4: { ...art('madrigueras'), wallDim: 0.5, plano: { img: 'plano_s4', w: 1024, h: 1536 } }, sx: { ...art('tumba_superior'), wallDim: 0.45, plano: { img: 'plano_sx', w: 702, h: 1052 } } },
    allyImg: { zeyna: 'ally_zeyna', hassim: 'ally_hassim', yara: 'ally_iskarra', teodor: 'ally_teodor' },
    speakers: { ...Object.fromEntries(TD.allies.map(a => [a.id, a.name])), [TD.npc.id]: TD.npc.name, xiximanter: TD.boss.name },
    faces: { zeyna: 'ally_zeyna', hassim: 'ally_hassim', yara: 'ally_iskarra', teodor: 'ally_teodor', baltoplat: 'baltoplat', xiximanter: 'xiximanter' },
    prev: 'montana', level: 5, xpScale: 4, escortWhere: 'por la tumba falsa', restImg: 'campamento_tumba',
    trapImg: 'trampa_tumba',
  },
  // La quinta y última aventura: cierra el hilo de las cuatro anteriores.
  isla: {
    id: 'isla', name: ID.dungeon.name, data: ID, town: 'puertosal', boss: 'Hydra', sub: 'calixta',
    intro: 'ambiente_isla_intro', victoryImg: 'victoria_isla', defeatImg: 'derrota_generica',
    victoryText: 'La guardiana cae en el agua del altar y Morvan se rinde. Las anclas dejan de brillar y la isla se queda quieta.\nEntre las ofrendas encontráis 200 monedas de oro y una escama que se ha desprendido del caparazón: la Escama del Horizonte.',
    defeatText: 'Todo el grupo ha caído en el monasterio. Morvan termina el ritual y la isla se pone en marcha.',
    reward: { gold: 200, item: 'horizon_scale' },
    art: {
      c1: { ...art('costa'), plano: { img: 'plano_c1', w: 1536, h: 1024 } },
      c2: { ...art('acantilados'), plano: { img: 'plano_c2', w: 1024, h: 1536 } },
      c3: { ...art('selva'), plano: { img: 'plano_c3', w: 1254, h: 1254 } },
      c4: { ...art('monasterio_isla'), plano: { img: 'plano_c4', w: 1254, h: 1254 } },
      cx: { ...art('selva'), plano: { img: 'plano_cx', w: 728, h: 1091 } },
    },
    allyImg: { calixta: 'ally_calixta' },
    speakers: { calixta: 'Calixta', [ID.npc.id]: ID.npc.name, morvan: 'Morvan', rasca: 'Rasca Salmuera', monje: 'Monje', guardiana: ID.boss.name },
    faces: { calixta: 'ally_calixta', nerea: 'pnj_nerea', morvan: 'morvan', rasca: 'capitana_rasca', guardiana: 'hidra' },
    prev: 'tumba', level: 6, xpScale: 4, escortWhere: 'a la isla', veterans: 2, restImg: 'campamento_tumba',
    trapImg: 'trampa_tumba',
  },
};

export const ADV_LIST = Object.values(ADVS);
const PREFIX: Record<string, AdvId> = { b: 'corazon_hueco', m: 'montana', s: 'tumba', c: 'isla' };
export const advOf = (zoneOrId: string): AdvId => PREFIX[zoneOrId[0]] ?? 'hondaroca';
/** ¿Ha terminado esa aventura? (Hondaroca guardaba antes la victoria en g.won) */
export const wonAdv = (g: { won: boolean; wins?: AdvId[] }, a: AdvId) => !!g.wins?.includes(a) || (a === 'hondaroca' && g.won);
export const firstZone = (a: AdvId) => ADVS[a].data.zones[0].id;
/** Zona de la que cuelga un sótano (la que tiene su escalera), o la propia zona si no es un sótano. */
const upZone = (zone: string) =>
  Object.entries(P.zones as Record<string, { marks: { kind: string; id: string }[] }>).find(([, p]) => p.marks.some(m => m.kind === 'cellar' && m.id === zone))?.[0] ?? zone;
/** Índice de la zona en su aventura (un sótano cuenta como la zona de su escalera) y zona en la que se sube de nivel (ver `levelAt`). */
const zoneIdx = (zone: string) => ADVS[advOf(zone)].data.zones.findIndex(z => z.id === upZone(zone));
export const levelZone = (a: AdvId) => ADVS[a].data.zones[ADVS[a].levelAt ?? 2];
/** Si aún no se ha llegado a la zona del nivel, su nombre (los PX esperan a la puerta); si no, undefined. */
export const levelWait = (zone: string): string | undefined => {
  const a = ADVS[advOf(zone)], at = a.levelAt ?? 2;
  return zoneIdx(zone) < at ? a.data.zones[at]?.name : undefined;
};
/**
 * Proporción de PX de la aventura (el autor 2026-12-22): cada victoria da a cada personaje los PX del SRD del encuentro
 * por esta cifra, para que los combates obligatorios hasta la zona del nivel llenen justo la barra. Obligatorios: los que
 * saltan al entrar o al ser vistos, fuera de salas secretas y sótanos (los de escenas son opcionales). Se calcula de los datos.
 */
export const xpRatio = (a: AdvId) => {
  const adv = ADVS[a];
  const need = XP_LEVELS[adv.level - 1] - XP_LEVELS[adv.level - 2];
  const path = adv.data.zones.slice(0, adv.levelAt ?? 2).flatMap(z => z.rooms.filter(r => !/_s\d/.test(r.id)).flatMap(r => r.contents as any[]))
    .filter(c => c.type === 'encounter' && (c.trigger === 'enter' || c.trigger === 'seen'))
    .reduce((n, c) => n + (c.xp_total ?? 0), 0);
  return path ? need / path : 1;
};

export interface Town { name: string; adv: AdvId; bg: Record<'menu' | 'tienda' | 'templo' | 'posada' | 'puerta', ImgKey>; stock: string[] }
const COMUNES = B.shops.comunes;
/** Armas mejores (+1) en los dos pueblos, a la venta tras completar la primera aventura (el autor 2026-11-03). */
export const MEJORES = ['longsword_plus1', 'mace_plus1', 'rapier_plus1', 'wand_war_mage', 'longbow_plus1', 'weapon_plus1_warhammer', 'greataxe_plus1'];
export const TOWNS: Record<TownId, Town> = {
  valdescarcha: {
    name: 'Valdescarcha', adv: 'hondaroca',
    bg: { menu: 'valdescarcha', tienda: 'pueblo_tienda', templo: 'pueblo_templo', posada: 'pueblo_posada', puerta: 'pueblo_puerta' },
    stock: [...COMUNES, ...B.shops.valdescarcha, 'greataxe', 'greatsword', 'halberd'],
  },
  vegahumbria: {
    name: 'Vegaumbría', adv: 'corazon_hueco',
    bg: { menu: 'vegahumbria', tienda: 'vegahumbria_tienda', templo: 'vegahumbria_templo', posada: 'vegahumbria_posada', puerta: 'vegahumbria_puerta' },
    stock: [...COMUNES, ...B.shops.vegahumbria],
  },
  cumbrenieve: {
    name: 'Cumbrenieve', adv: 'montana',
    bg: { menu: 'cumbrenieve', tienda: 'cumbrenieve_tienda', templo: 'cumbrenieve_templo', posada: 'cumbrenieve_posada', puerta: 'cumbrenieve_puerta' },
    stock: [...COMUNES, ...M.shops.cumbrenieve],
  },
  arenaroja: {
    name: 'Arenaroja', adv: 'tumba',
    bg: { menu: 'arenaroja', tienda: 'arenaroja_tienda', templo: 'arenaroja_templo', posada: 'arenaroja_posada', puerta: 'arenaroja_puerta' },
    stock: [...COMUNES, ...T.shops.arenaroja],
  },
  puertosal: {
    name: 'Puertosal', adv: 'isla',
    bg: { menu: 'puertosal', tienda: 'puertosal_tienda', templo: 'puertosal_templo', posada: 'puertosal_posada', puerta: 'puertosal_puerta' },
    stock: [...COMUNES, ...I.shops.puertosal],
  },
};

/** Nombre y retrato de quien habla, sea de la aventura que sea. */
export function speaker(id: string): { name: string; img?: ImgKey } {
  const a = ADV_LIST.find(x => x.speakers[id]);
  return a ? { name: a.speakers[id], img: a.faces[id] } : { name: id === 'narrator' ? '' : id };
}
