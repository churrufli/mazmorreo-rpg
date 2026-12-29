import React from 'react';
import { Image, View } from 'react-native';
import { mdiHandBackRight, mdiEye, mdiSkullCrossbones, mdiAlertDecagram, mdiFeather, mdiBottleTonicSkull, mdiCreation, mdiEyeOff, mdiArrowCollapseDown, mdiFire, mdiHandshake, mdiLinkVariant, mdiShieldOff, mdiLock, mdiRunFast, mdiSkull, mdiSleep, mdiStarFourPoints, mdiSword, mdiSwordCross, mdiTarget } from '@mdi/js';
import { ImgKey, IMG } from '../assets';
import { fearOf, warnZone, type Combat, type Unit } from '../engine/combat';
import { Icon } from './kit';

/** Estados que se ven en las cartas: cada uno con su esfera de color, su icono y una explicación corta. */
export type StateKey = 'dodge' | 'bless' | 'asleep' | 'paralyzed' | 'guided' | 'hidden' | 'restrained' | 'burn' | 'poisoned' | 'mark' | 'death' | 'helped' | 'sapped' | 'vexed' | 'prone' | 'warn' | 'flying' | 'cursed' | 'stoning' | 'frightened' | 'corroded' | 'grappled' | 'watch' | 'slowed' | 'reckless' | 'turned' | 'spiritual' | 'inspired';

export const STATES: Record<StateKey, { name: string; orb: ImgKey; icon: string; desc: string }> = {
  dodge: { name: 'Esquiva', orb: 'esfera_dorada', icon: mdiRunFast, desc: 'Los ataques contra él tienen desventaja hasta su siguiente turno.' },
  bless: { name: 'Bendito', orb: 'esfera_dorada', icon: mdiCreation, desc: 'Suma 1d4 a sus ataques y salvaciones.' },
  asleep: { name: 'Dormido', orb: 'esfera_celeste', icon: mdiSleep, desc: 'No actúa hasta que recibe daño.' },
  paralyzed: { name: 'Paralizado', orb: 'esfera_piedra', icon: mdiLock, desc: 'No puede moverse ni actuar; los golpes contra él aciertan con más facilidad.' },
  guided: { name: 'Marcado', orb: 'esfera_turquesa', icon: mdiStarFourPoints, desc: 'El siguiente ataque contra él tiene ventaja.' },
  hidden: { name: 'Oculto', orb: 'esfera_violeta', icon: mdiEyeOff, desc: 'Su siguiente ataque tiene ventaja. Quien quiera atacarle tiene que encontrarle con Percepción.' },
  restrained: { name: 'Apresado', orb: 'esfera_plata', icon: mdiLinkVariant, desc: 'Atrapado: ataca con desventaja y los ataques contra él tienen ventaja hasta que se libere.' },
  burn: { name: 'Ardiendo', orb: 'esfera_naranja', icon: mdiFire, desc: 'Recibe daño de fuego al empezar su turno.' },
  poisoned: { name: 'Envenenado', orb: 'esfera_verde', icon: mdiBottleTonicSkull, desc: 'Ataca con desventaja mientras dure el veneno.' },
  mark: { name: 'Marcado por', orb: 'esfera_roja', icon: mdiTarget, desc: 'Quien lo marcó le hace 1d6 de daño extra con cada golpe.' },
  helped: { name: 'Distraído', orb: 'esfera_turquesa', icon: mdiHandshake, desc: 'El próximo ataque de un aliado de quien le distrae tiene ventaja contra él.' },
  sapped: { name: 'Debilitado', orb: 'esfera_piedra', icon: mdiShieldOff, desc: 'Su próximo ataque tiene desventaja.' },
  vexed: { name: 'Hostigado', orb: 'esfera_roja', icon: mdiSwordCross, desc: 'Maestría Hostigar: el próximo ataque de quien le hostigó tiene ventaja contra él.' },
  prone: { name: 'Derribado', orb: 'esfera_plata', icon: mdiArrowCollapseDown, desc: 'En el suelo: ataca con desventaja; cuerpo a cuerpo contra él hay ventaja y a distancia, desventaja. Se levanta en su turno.' },
  warn: { name: 'Prepara un golpe', orb: 'esfera_dorada', icon: mdiAlertDecagram, desc: 'Lo usará en su próximo turno. Podéis apartaros, esquivar o esconderos a tiempo.' },
  flying: { name: 'En vuelo', orb: 'esfera_celeste', icon: mdiFeather, desc: 'Cuerpo a cuerpo no se le alcanza: solo a distancia o con conjuros.' },
  grappled: { name: 'Agarrado', orb: 'esfera_plata', icon: mdiHandBackRight, desc: 'No puede cambiar de fila ni huir. Para soltarse gasta su turno.' },
  slowed: { name: 'Ralentizado', orb: 'esfera_plata', icon: mdiLock, desc: 'No puede cambiar de fila en su próximo turno.' },
  reckless: { name: 'Temerario', orb: 'esfera_roja', icon: mdiFire, desc: 'Ataca con ventaja este turno, y los ataques contra él también la tienen hasta su siguiente turno.' },
  turned: { name: 'Expulsado', orb: 'esfera_dorada', icon: mdiRunFast, desc: 'Huye de la luz sagrada y pierde sus turnos hasta que le hagan daño.' },
  spiritual: { name: 'Arma espiritual', orb: 'esfera_dorada', icon: mdiSword, desc: 'Un arma de fuerza flota a su lado: como acción adicional ataca con ella (1d8 + Sabiduría) sin gastar otro espacio de conjuro.' },
  inspired: { name: 'Inspiración heroica', orb: 'esfera_dorada', icon: mdiStarFourPoints, desc: 'Charlas de la posada: si falla un ataque, puede repetir el dado (saldrá «Repetir dado»).' },
  watch: { name: 'Vigila', orb: 'esfera_turquesa', icon: mdiEye, desc: 'Si un enemigo ataca al aliado que vigila, le dispara con su reacción.' },
  cursed: { name: 'Maldito', orb: 'esfera_sombra', icon: mdiSkullCrossbones, desc: 'Maldición de la momia: toda curación se queda en la mitad. El templo del pueblo se la quita.' },
  stoning: { name: 'Volviéndose piedra', orb: 'esfera_piedra', icon: mdiLock, desc: 'Al acabar su turno repite la salvación de Constitución: si la falla, queda petrificado.' },
  frightened: { name: 'Asustado', orb: 'esfera_sombra', icon: mdiEye, desc: 'Mirada espantosa de la momia: ataca con desventaja y no puede acercarse a ella.' },
  corroded: { name: 'Arma corroída', orb: 'esfera_verde', icon: mdiShieldOff, desc: 'Forma corrosiva del pudin negro: el arma que le golpea pierde precisión en este combate.' },
  death: { name: 'Muerte', orb: 'esfera_sombra', icon: mdiSkull, desc: 'Caído: tira salvaciones de muerte. Tres éxitos lo estabilizan; tres fallos, muere.' },
};

/** `ends`: cuánto le dura o cómo se le pasa, cuando depende de la partida. */
export interface StateTag { key: StateKey; label: string; ends?: string }

/** Estados de una unidad en combate, en el orden en que se muestran. */
export function statesOf(cb: Combat, u: Unit): StateTag[] {
  const out: StateTag[] = [];
  const add = (key: StateKey, label = STATES[key].name, ends?: string) => out.push({ key, label, ends });
  const first = (k?: string) => cb.units.find(x => x.key === k)?.name.split(' ')[0];
  const blesser = cb.units.find(x => x.side === u.side && x.concentration === 'bless' && !x.dead && x.hp > 0);
  if (u.hp <= 0 && u.side === 'party' && !u.dead) add('death', `Muerte ${u.deathS ?? 0}✓ ${u.deathF ?? 0}✗`);
  if (u.asleep) add('asleep');
  if (u.paralyzed) add('paralyzed', undefined, 'Al acabar cada turno suyo, salvación de Constitución CD 10 para librarse.');
  if (u.restrained) add('restrained', undefined, `En su turno intenta soltarse: Fuerza CD ${u.restrained}. Mientras, no hace nada más.`);
  if (u.poisoned) add('poisoned', undefined, 'Hasta el final del siguiente turno de quien le envenenó, o hasta curarse con un antídoto.');
  if (u.burn) add('burn', undefined, u.burn === 1 ? 'Le queda 1 turno ardiendo.' : `Le quedan ${u.burn} turnos ardiendo.`);
  const marker = cb.units.find(x => x.mark === u.key && !x.dead && !x.fled && x.hp > 0);
  if (marker) add('mark', `Marcado por ${marker.name.split(' ')[0]}`, marker.concentration === 'mark' ? `Mientras ${marker.name.split(' ')[0]} mantenga la concentración.` : undefined);
  if (u.stoning) add('stoning');
  if (fearOf(cb, u)) add('frightened', undefined, 'Hasta el final del siguiente turno de la momia.');
  for (const [w, n] of Object.entries(u.corroded ?? {})) add('corroded', `${w} −${n}`, 'Hasta que acabe el combate.');
  if (u.grappled) add('grappled', `Agarrado por ${first(u.grappled) ?? 'alguien'}`);
  if (u.watch) add('watch', `Vigila a ${first(u.watch) ?? 'un aliado'}`);
  if (u.cursed) add('cursed');
  if (u.slowed) add('slowed');
  if (u.reckless) add('reckless');
  if (u.turned) add('turned');
  if (u.warn) add('warn', `Prepara: ${u.mon === 'Treant' ? 'raíces bajo la retaguardia' : u.warn}`, `Contra ${warnZone(cb, u)}.`);
  if (u.flying) add('flying');
  if (u.prone) add('prone');
  if (u.sapped) add('sapped', undefined, first(u.sapped) ? `Hasta su próximo ataque o el turno de ${first(u.sapped)}.` : undefined);
  const vexer = cb.units.find(x => x.vex === u.key && !x.dead && x.hp > 0);
  if (vexer) add('vexed', undefined, `Hasta el próximo ataque de ${vexer.name.split(' ')[0]} o el final de su siguiente turno.`);
  if (u.helped) add('helped', undefined, first(u.helped) ? `Hasta el próximo turno de ${first(u.helped)}.` : undefined);
  if (u.guided) add('guided');
  if (u.hidden) add('hidden');
  if (u.dodge) add('dodge');
  if (u.concentration === 'spiritual' && u.spiritualUntil) {
    const n = Math.max(1, u.spiritualUntil - cb.round);
    add('spiritual', undefined, `Le ${n === 1 ? 'queda 1 asalto' : `quedan ${n} asaltos`}; se pierde si pierde la concentración.`);
  }
  if (u.bless) add('bless', undefined, blesser ? `Mientras ${blesser.name.split(' ')[0]} mantenga la concentración.` : undefined);
  return out;
}

/** Esfera del estado con su icono encima. */
export function StateOrb({ k, size }: { k: StateKey; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={IMG[STATES[k].orb]} style={{ position: 'absolute', width: size, height: size }} />
      <View style={{ position: 'absolute', zIndex: 1, left: size * 0.19, top: size * 0.19 }}>
        <Icon path={STATES[k].icon} size={size * 0.62} color="#fff4dc" outline />
      </View>
    </View>
  );
}
