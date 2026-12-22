// El despertar de la isla errante: salida con veteranos, Calixta, Morvan y los objetos nuevos.
import { newGame } from './game';
import { enterZone } from './dungeon';
import { actionsFor, applyDamage, endTurn, enemyTurn, perform, startCombat } from './combat';
import { doRest, objectiveHints, passable, visibleCells } from './dungeon';
import { elemById, elemState } from './elementos';
import type { Game } from './game';
import { armorClass, createAlly, longRest, newItem, saveBonus, shortRest } from './rules';
import { devSetup } from './desarrollador';
import { ADVS, advOf } from './aventuras';
import { finDelJuego, finaleOver, finaleShown, gameOver, giveBack, nereaDone, nereaNext, piezasEnBaul, recorrido, rob, robPending } from './isla';
import { migrateGame } from './copia';
import { chooseOption, optionShown, sceneById } from './escenas';
import { sceneOn } from './dungeon';

test('la isla es la quinta aventura: zonas c, Puertosal y nivel 6', () => {
  expect(advOf('c3')).toBe('isla');
  expect(ADVS.isla.prev).toBe('tumba');
  expect(ADVS.isla.town).toBe('puertosal');
  expect(ADVS.isla.level).toBe(6);
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  expect(g.party.every(c => c.level === 5)).toBe(true);
  expect(g.trophies).toEqual(['hondaroca_shard', 'heart_fragment', 'relic_dwarf', 'serpent_crown']);
});

test('Calixta se une en la costa y los dos veteranos se quedan: se lucha con cuatro', () => {
  const g = newGame(1, 'Prueba', 'ranger', 'human');
  g.party.push(createAlly('brunna', 5, 6500), createAlly('zeyna', 5, 6500, 'tumba'));
  enterZone(g, 'c1');
  expect(g.party.map(c => c.id)).toEqual(['hero', 'brunna', 'zeyna', 'calixta']);
  // Con el héroe explorador, Calixta (exploradora) no se sustituye por nadie.
  const calixta = g.party.find(c => c.id === 'calixta')!;
  expect(calixta.items.map(i => i.id)).toEqual(expect.arrayContaining(['trident', 'net']));
});

test('Morvan ataca desde atrás con dos llamas radiantes', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 3;
  g.party.push(createAlly('brunna', 6, 14000), createAlly('zeyna', 6, 14000, 'tumba'), createAlly('calixta', 6, 14000, 'isla'));
  enterZone(g, 'c4');
  const cb = startCombat(g, 'c4_e06');
  expect(cb.units.some(u => u.mon === 'Hydra')).toBe(true);
  const mo = cb.units.find(u => u.mon === 'Morvan')!;
  for (const u of cb.units) if (u.side === 'party') u.hp = u.maxHp = 500;
  cb.turn = cb.order.indexOf(mo.key);
  cb.acted = cb.bonus = cb.moved = false;
  enemyTurn(g, cb);
  expect(cb.log.filter(l => l.t.includes('Llama radiante')).length).toBeGreaterThan(0);
});

test('anillo de protección, escudo +1, brazales de defensa y perla de poder', () => {
  const g = newGame(1, 'Prueba', 'wizard', 'human');
  const c = g.party[0];
  const ac = armorClass(c), wis = saveBonus(c, 'wis');
  c.items.push(newItem('bracers_defense'));
  expect(armorClass(c)).toBe(ac + 2);
  c.items.push(newItem('ring_protection'));
  expect(armorClass(c)).toBe(ac + 3);
  expect(saveBonus(c, 'wis')).toBe(wis + 1);

  const f = newGame(1, 'Prueba', 'fighter', 'human').party[0];
  const fac = armorClass(f);
  f.items = f.items.filter(i => i.id !== 'shield');
  f.items.push(newItem('shield_plus1'));
  expect(armorClass(f)).toBe(fac + 1);

  const cl = newGame(1, 'Prueba', 'cleric', 'human').party[0];
  cl.level = 5;
  cl.slots = [0, 0, 0];
  cl.items.push(newItem('pearl_power'));
  shortRest(cl, g.rng, 0);
  expect(cl.slots).toEqual([0, 0, 1]);
  shortRest(cl, g.rng, 0);
  expect(cl.slots).toEqual([0, 0, 1]);
  longRest(cl);
  expect(cl.pearl).toBe(false);
});

/** El combate final con un grupo de cuatro (o menos) y las marcas indicadas. */
function final(flags: string[] = [], allies = 3) {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 5;
  const vets = [createAlly('brunna', 6, 14000), createAlly('zeyna', 6, 14000, 'tumba'), createAlly('calixta', 6, 14000, 'isla')];
  g.party.push(...vets.slice(0, allies));
  enterZone(g, 'c4');
  g.flags = [...(g.flags ?? []), ...flags];
  const cb = startCombat(g, 'c4_e06');
  for (const u of cb.units) if (u.side === 'party') u.hp = u.maxHp = 500;
  const hy = cb.units.find(u => u.mon === 'Hydra')!;
  const mo = cb.units.find(u => u.mon === 'Morvan');
  const hero = cb.units.find(u => u.charId === 'hero')!;
  return { g, cb, hy, mo, hero };
}
const turnOf = (g: Game, cb: ReturnType<typeof startCombat>, key: string) => { cb.turn = cb.order.indexOf(key); cb.acted = cb.bonus = cb.moved = false; void g; };

test('la guardiana: cabezas según el grupo y una menos con el ancla liberada', () => {
  expect(final().hy.heads).toBe(5);
  expect(final([], 2).hy.heads).toBe(4);
  expect(final([], 1).hy.heads).toBe(3);
  expect(final(['c4_ancla']).hy.heads).toBe(4);
  expect(final(['c4_ancla'], 1).hy.heads).toBe(3);
});

test('la guardiana pierde una cabeza con 25 de daño en un turno y le crecen dos sin fuego', () => {
  const { g, cb, hy, hero } = final();
  turnOf(g, cb, hero.key);
  applyDamage(g, cb, hy, 15, 'cortante', hero);
  expect(hy.heads).toBe(5);
  applyDamage(g, cb, hy, 15, 'cortante', hero);
  expect(hy.heads).toBe(4);
  // Una sola cabeza por turno.
  applyDamage(g, cb, hy, 30, 'cortante', hero);
  expect(hy.heads).toBe(4);
  const hp = hy.hp;
  turnOf(g, cb, hy.key);
  endTurn(g, cb);
  expect(hy.heads).toBe(6);
  expect(hy.hp).toBe(hp + 20);
});

test('con fuego no le crecen cabezas', () => {
  const { g, cb, hy, hero } = final();
  turnOf(g, cb, hero.key);
  applyDamage(g, cb, hy, 30, 'fuego', hero);
  expect(hy.heads).toBe(4);
  turnOf(g, cb, hy.key);
  endTurn(g, cb);
  expect(hy.heads).toBe(4);
});

test('la Llama de los monjes hace que cualquier golpe del grupo cuente como fuego', () => {
  const { g, cb, hy, hero } = final(['c4_llama']);
  turnOf(g, cb, hero.key);
  applyDamage(g, cb, hy, 30, 'cortante', hero);
  turnOf(g, cb, hy.key);
  endTurn(g, cb);
  expect(hy.heads).toBe(4);
});

test('a mitad de la guardiana Morvan empieza el ritual; si lo acaba, una cabeza más y olas', () => {
  const { g, cb, hy, mo, hero } = final();
  turnOf(g, cb, hero.key);
  applyDamage(g, cb, hy, 20, 'fuego', hero);
  hy.hp = Math.floor(hy.maxHp / 2) + 1;
  applyDamage(g, cb, hy, 2, 'fuego', hero);
  expect(mo!.ritual).toEqual({ n: 0, of: 3 });
  const heads = hy.heads!;
  for (let i = 0; i < 3; i++) { turnOf(g, cb, mo!.key); enemyTurn(g, cb); }
  expect(mo!.ritual).toBeUndefined();
  expect(hy.heads).toBe(heads + 1);
  expect(cb.waves?.every).toBe(2);
});

test('con las inscripciones el ritual dura 4 y el daño puede cortarlo', () => {
  const { g, cb, hy, mo, hero } = final(['c3_inscripciones']);
  turnOf(g, cb, hero.key);
  hy.hp = Math.floor(hy.maxHp / 2) + 1;
  applyDamage(g, cb, hy, 2, 'fuego', hero);
  expect(mo!.ritual?.of).toBe(4);
  mo!.ritual!.n = 2;
  g.rng.seed = 1;
  let cut = false;
  for (let i = 0; i < 20 && !cut; i++) { mo!.hp = mo!.maxHp; mo!.ritual = { n: 2, of: 4 }; applyDamage(g, cb, mo!, 1, 'cortante', hero); cut = mo!.ritual?.n === 0; }
  expect(cut).toBe(true);
});

test('Morvan no muere: a 0 PG se rinde', () => {
  const { g, cb, mo, hero } = final();
  turnOf(g, cb, hero.key);
  applyDamage(g, cb, mo!, 999, 'cortante', hero);
  expect(mo!.dead).toBeFalsy();
  expect(mo!.fled).toBe(true);
  expect(cb.log.some(l => l.t.includes('se rinde'))).toBe(true);
});

test('la ola anunciada rompe contra su fila al empezar el asalto', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.rng.seed = 2;
  g.party.push(createAlly('brunna', 5, 6500), createAlly('zeyna', 5, 6500, 'tumba'));
  enterZone(g, 'c2');
  const cb = startCombat(g, 'c2_e03');
  expect(cb.waves).toMatchObject({ every: 2, at: 2 });
  const row = cb.waves!.row;
  for (const u of cb.units) if (u.side === 'party') { u.hp = u.maxHp = 500; u.row = row; }
  // Se pasa al asalto 2 terminando los turnos que faltan.
  for (let i = 0; i < 40 && cb.round < 2; i++) { cb.acted = true; endTurn(g, cb); }
  expect(cb.log.some(l => l.t.includes('La ola rompe'))).toBe(true);
  expect(cb.waves!.at).toBe(4);
});

test('el arpón de Calixta arrastra a la vanguardia a un enemigo de la retaguardia', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.party.push(createAlly('brunna', 5, 6500), createAlly('zeyna', 5, 6500, 'tumba'));
  enterZone(g, 'c1');
  g.rng.seed = 4;
  let pulled = false;
  for (let i = 0; i < 15 && !pulled; i++) {
    const cb = startCombat(g, 'c1_e02');
    const cal = cb.units.find(u => u.charId === 'calixta')!;
    const back = cb.units.find(u => u.side === 'enemy' && u.row === 'back')!;
    cb.turn = cb.order.indexOf(cal.key);
    cb.acted = cb.bonus = cb.moved = false;
    const a = actionsFor(g, cb).find(x => x.id === 'harpoon')!;
    expect(a.off).toBeUndefined();
    perform(g, cb, a, back.key);
    pulled = back.row === 'front' && !!back.restrained;
  }
  expect(pulled).toBe(true);
});

test('en la niebla de la costa se ve una casilla menos: la luz del clérigo no alcanza más', () => {
  const seen = (cls: 'cleric' | 'fighter') => {
    const g = newGame(1, 'Prueba', cls, 'human');
    g.party[0].items = g.party[0].items.filter(i => i.id !== 'torch');
    enterZone(g, 'c1');
    return visibleCells(g).size;
  };
  expect(seen('cleric')).toBe(seen('fighter'));
});

test('la marea sube y baja con cada descanso', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'c1');
  const el = elemById('c1_x01')!.el;
  expect(elemState(g, el)).toBe('bajamar');
  const lines = doRest(g, 'prueba', false);
  expect(elemState(g, el)).toBe('pleamar');
  expect(lines.some(l => l.includes('pleamar'))).toBe(true);
  doRest(g, 'prueba2', false);
  expect(elemState(g, el)).toBe('bajamar');
});

test('el robo: al ir a Puertosal tras la Tumba faltan los trofeos y queda la carta náutica; al final vuelven', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  expect(robPending(g)).toBe(true);
  expect(rob(g)).toBe(true);
  expect(g.trophies).toEqual([]);
  expect(g.party.some(c => c.items.some(i => i.id === 'nautical_chart'))).toBe(true);
  expect(rob(g)).toBe(false);
  g.wins = [...(g.wins ?? []), 'isla'];
  giveBack(g);
  expect(g.trophies).toEqual(expect.arrayContaining(['heart_fragment', 'relic_dwarf', 'serpent_crown', 'hondaroca_shard', 'horizon_scale']));
  expect(piezasEnBaul(g).every(Boolean)).toBe(true);
});

test('partidas de antes: Hondaroca ganada sin Esquirla la recibe al cargar, salvo tras el robo', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  g.wins = ['hondaroca'];
  migrateGame(g);
  expect(g.trophies).toEqual(['hondaroca_shard']);
  const r = newGame(1, 'Prueba', 'fighter', 'human');
  r.wins = ['hondaroca']; r.flags = ['robo'];
  migrateGame(r);
  expect(r.trophies ?? []).toEqual([]);
});

test('Nerea: una charla por zona; escucharla tras las tres zonas da su confianza y abre el tercer final', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  g.zone = 'c1';
  expect(nereaNext(g)).toBe('llegada');
  nereaDone(g, 'llegada');
  expect(nereaNext(g)).toBeUndefined();
  for (const [z, k] of [['c2', 'tras_c1'], ['c3', 'tras_c2'], ['c4', 'tras_c3']]) {
    g.zone = z;
    expect(nereaNext(g)).toBe(k);
    nereaDone(g, k);
  }
  expect(g.flags).toContain('nerea_confianza');
  const s = sceneById('c4_fin_aldamar')!;
  expect(optionShown(g, s, 2)).toBe(true);
  g.flags = g.flags!.filter(f => f !== 'nerea_confianza');
  expect(optionShown(g, s, 2)).toBe(false);
  g.flags.push('c3_inscripciones');
  expect(optionShown(g, s, 2)).toBe(true);
});

test('el final: destino de Morvan y de Aldamar, y la crónica recoge lo que hicisteis', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  g.party.push(createAlly('calixta', 6, 14000, 'isla'));
  g.zone = 'c4';
  g.done.push('c4_e06');
  expect(sceneOn(g, 'c4_fin_morvan')).toBe(true);
  expect(sceneOn(g, 'c4_fin_aldamar')).toBe(false);
  chooseOption(g, 'c4_fin_morvan', 1);
  expect(g.flags).toContain('morvan_faro');
  expect(finaleOver(g)).toBe(false);
  const evs = chooseOption(g, 'c4_fin_aldamar', 1);
  expect(g.flags).toContain('final_libertad');
  expect(finaleOver(g)).toBe(true);
  expect(evs.some(e => e.kind === 'msg' && e.img === 'final_b_libertad')).toBe(true);
  expect(evs.some(e => e.kind === 'dialogue' && e.lines.some(l => l.speaker === 'nerea'))).toBe(true);
  g.flags!.push('c4_llama');
  const etapas = recorrido(g);
  const text = JSON.stringify(etapas) + finDelJuego().join(' ');
  // Una pantalla por aventura jugada con su imagen, luego el destino elegido con la del final.
  expect(etapas.map(e => e.img).slice(0, 5)).toEqual(['victoria_hondaroca', 'victoria_corazon', 'victoria_montana', 'victoria_tumba', 'escena_revelacion_aldamar']);
  expect(etapas.find(e => e.title === 'Vuestra elección')!.img).toBe('final_b_libertad');
  expect(etapas.every(e => e.lines.length + (e.marcas?.length ?? 0) <= 4)).toBe(true);
  expect(text).toContain('Recuperasteis la Llama de los monjes.');
  expect(text).toContain('Morvan puso su saber');
  expect(text).toContain('Aldamar recuperó su libertad');
  expect(text).toContain('Calixta');
  expect(text).toContain('Gracias por recorrer los caminos de Mazmorreo.');
});

test('umbral sumergido: el hueco junto a la entrada es una reja que se abre desde el descanso', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  enterZone(g, 'c4');
  expect(passable(g, 'c4').has('0,24')).toBe(true);
  expect(passable(g, 'c4').has('1,23')).toBe(false);
  g.done.push('c4_g01');
  expect(passable(g, 'c4').has('1,23')).toBe(true);
});

test('umbral sumergido: al entrar se avisa de la reja y la pista sigue hasta abrirla', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  const evs = enterZone(g, 'c4');
  expect(JSON.stringify(evs)).toContain('reja de coral');
  expect(objectiveHints(g).join(' ')).toContain('reja de coral');
  g.done.push('c4_g01');
  expect(objectiveHints(g).join(' ')).not.toContain('reja de coral');
});

test('el final elegido se ve con su ilustración y, tras la isla, la partida termina', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  devSetup(g, 'isla');
  expect(gameOver(g)).toBe(false);
  g.flags = [...(g.flags ?? []), 'final_viaje'];
  expect(finaleShown(g)!.img).toBe('final_c_viaje');
  expect(finaleShown(g)!.lines.some(l => l.speaker === 'nerea')).toBe(true);
  g.wins = [...(g.wins ?? []), 'isla'];
  expect(gameOver(g)).toBe(true);
});
