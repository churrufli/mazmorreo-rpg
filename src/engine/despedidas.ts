// Compañeros que caen para siempre (el autor 2026-12-23): tres a lo largo de la campaña, al vencer a los jefes de la
// Montaña, la Tumba y la isla. Solo cae quien tenga en el grupo o en la posada a otro de su misma clase, para que su
// pérdida no deje cojo al grupo. Su despedida se ve a pantalla completa: la ilustración se apaga a blanco y negro
// mientras dice sus últimas palabras.
import type { AdvId } from './aventuras';
import type { Game } from './game';
import type { Char } from './rules';
import { Ev, handOver } from './dungeon';
import { talksDone } from './posada';

export interface Despedida {
  /** Lo que pasa justo antes, contado por el narrador ({n} = su nombre corto). */
  pasa: string;
  /** Dónde cae, para la crónica del final. */
  donde: string;
  /** Candidatos por orden y sus últimas palabras en esta escena. En la isla, cualquier veterano (ULTIMAS). */
  quien?: Record<string, string>;
}

export const DESPEDIDAS: Partial<Record<AdvId, Despedida>> = {
  montana: {
    pasa: 'Vharzûl se desploma, pero aún le queda un último aliento. La ráfaga helada barre la cueva y {n} se pone delante de vosotros para pararla.',
    donde: 'en la cueva de Vharzûl',
    quien: {
      syrael: 'Escolté a los míos hasta aquí y no supe traerlos de vuelta. A vosotros sí. Decid en Cumbrenieve que Ghaldra cumplió.',
      durnok: 'Los que levantaron la fortaleza también murieron bajo el hielo. Me hacen sitio en su mesa. No lloréis: es un honor.',
      aldric: 'Me oriento por señales que nadie más ve… y esta la veo muy clara. Aquí acaba mi camino. El vuestro sigue.',
    },
  },
  tumba: {
    pasa: 'Xiximanter cae y la guarida empieza a hundirse. Una viga cede sobre la salida: {n} la sostiene con los hombros mientras pasáis.',
    donde: 'en la guarida de Xiximanter',
    quien: {
      hassim: 'Si veis a mi hermano Rashid, decidle que esta vez no llegué tarde. Id. Arriba os espera el sol.',
      yara: '¡Corred, esta viga es mía! Contad en la caravana que Iskarra gritó más fuerte que la tumba.',
      zeyna: 'Toda la vida saqueando tumbas, y me quedo en una. Cumplí el trato, ¿eh? Quedaos con mi parte.',
      teodor: 'La voz de mis sueños por fin se calla. Qué silencio tan bueno. Marchaos antes de que cambie de idea.',
    },
  },
  isla: {
    pasa: 'La guardiana se hunde con un último coletazo y una de sus cabezas arrastra a {n} al agua negra. Cuando conseguís sacarle, ya es tarde.',
    donde: 'en el monasterio del caparazón',
  },
};

/** Últimas palabras de cada veterano en la isla. Calixta no: habla en el final. */
export const ULTIMAS: Record<string, string> = {
  brunna: 'He apuntalado muchas galerías. Esta la cerráis vosotros. Y nada de llorar, que se me oxida el martillo.',
  tiko: 'Siempre encuentro una salida… Esta vez no la hay. No pasa nada. Quedaos con mi parte del botín.',
  edmund: 'Guardé a los muertos de la cripta toda mi vida. Ahora me toca descansar con ellos. Que la luz os guíe.',
  liss: 'Pasé años intentando reparar lo que hice con Orvane. Quiero pensar que ya está. Que ya basta.',
  maren: 'Desconfié de todos al principio. De vosotros no debí. Cuidad del bosque por mí.',
  anselmo: 'Ahora sí viene a cobrar mi pacto. Que se lleve lo que quede: lo mejor de mí os lo quedáis vosotros.',
  ivelle: 'Juré servir hasta el final. Este es el final, y lo cumplo con gusto.',
  telmo: 'Tanto estudiar, y no hay libro que explique esto. Escribidlo vosotros. Con buena letra.',
  vurka: 'Mi clan tendrá su canción. Cantadla fuerte, que se oiga desde la montaña.',
  durnok: 'Honré a los que construyeron. Ahora os toca a vosotros levantar algo que dure.',
  syrael: 'Los míos me esperan al otro lado. Por fin voy a ser yo quien los escolte.',
  aldric: 'Siempre supe volver a casa siguiendo señales. Ahora veo una que no conocía. Dejadme seguirla.',
  hassim: 'Rashid ya está a salvo. Decidle que su hermano llegó a tiempo.',
  yara: 'Siempre dije que no volvería sin los míos. Volved vosotros, que sois los míos.',
  zeyna: 'Un trato es un trato: os traje hasta aquí. El tesoro, para vosotros. Yo me quedo con el mar.',
  teodor: 'La voz de mis sueños por fin se calla. Qué silencio tan bueno.',
};

/** Nombre corto: «Hermano Edmund» → «Edmund». */
const corto = (c: Char) => c.name.replace(/^(Hermano|Hermana|Dama|Maese) /, '').split(' ')[0];

/** ¿Queda otro de su misma clase (el héroe, el grupo, la posada o el apresado)? Entonces su pérdida no deja cojo al grupo. */
const tieneDoble = (g: Game, c: Char) =>
  [...g.party, ...(g.bench ?? []), ...(g.captive ? [g.captive] : [])].some(x => x.id !== c.id && !x.dead && x.cls === c.cls);

/** Quién cae al vencer al jefe de esa aventura, si cae alguien. */
export function quienCae(g: Game, adv: AdvId): { c: Char; words: string } | undefined {
  const d = DESPEDIDAS[adv];
  if (!d || g.lost?.some(l => l.adv === adv)) return undefined;
  const vivos = g.party.filter(c => !c.isHero && !c.dead && tieneDoble(g, c));
  if (d.quien) {
    for (const [id, words] of Object.entries(d.quien)) {
      const c = vivos.find(x => x.id === id);
      if (c) return { c, words };
    }
    return undefined;
  }
  // Isla: uno de los veteranos, el de menos afinidad.
  const c = vivos.filter(x => ULTIMAS[x.id]).sort((a, b) => talksDone(g, a.id) - talksDone(g, b.id))[0];
  return c ? { c, words: ULTIMAS[c.id] } : undefined;
}

export type Farewell = Extract<Ev, { kind: 'farewell' }>;

/**
 * Cae para siempre: sale del grupo, lo que llevaba pasa a los demás (o al baúl) y queda en la memoria de la partida.
 * Devuelve la despedida para verla, o nada si no cae nadie.
 */
export function caer(g: Game, adv: AdvId): Farewell | undefined {
  const r = quienCae(g, adv);
  if (!r) return undefined;
  const { c, words } = r;
  g.party = g.party.filter(x => x !== c);
  const given = handOver(g, c);
  // Lo que llevaba puesto (armas y armaduras) va al baúl de la posada.
  if (c.items.length) g.chest = [...(g.chest ?? []), ...c.items];
  c.items = [];
  const d = DESPEDIDAS[adv]!;
  const pasa = d.pasa.replace('{n}', corto(c));
  g.lost = [...(g.lost ?? []), { id: c.id, name: c.name, img: c.img, adv, words, where: d.donde }];
  if (g.escort === c.id) delete g.escort;
  g.log.push(pasa, `${c.name}: «${words}»`, `${c.name} ha muerto.`);
  (g.diary ??= []).push({ a: adv, s: 'narrator', t: pasa }, { a: adv, s: c.id, t: words });
  return { kind: 'farewell', id: c.id, name: c.name, img: c.img, pasa, words, given };
}
