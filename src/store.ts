import { caer } from './engine/despedidas';
import { RUSH_STEPS, ambush, approachable, rushed, sneak, study } from './engine/sorpresa';
import { create } from 'zustand';
import type { ImgKey } from './assets';
import type { Ability, ClassId, SpeciesId } from './data/srd';
import { afterDefeat, clone, Game, newGame } from './engine/game';
import { chooseOption, leaveScene, sceneSpent, spentMsg } from './engine/escenas';
import { allyCap, endAdventure, sendToInn } from './engine/posada';
import { migrateGame } from './engine/copia';
import { guide } from './engine/guia';
import { stabilize } from './engine/muerte';
import { finaleIntro, finaleNerea, finaleOver, gameOver, giveBack, rob, robLines } from './engine/isla';
import { plan, markReturn, react, atEntrance, atTownRest, backToPrevious, previousZone, rereadAt, bossEncounter, devPass, doRest, dropKey, hereKey, enterZone, Ev, findPath, giveItem, storeTrophies, Hex, hkey, neighbors, passable, pathToward, step, trap, logEvs, lastTime } from './engine/dungeon';
import { pieceAt, touchPiece } from './engine/acertijos';
import { ADVS, ADV_LIST, AdvId, TOWNS, TownId, advOf, firstZone, wonAdv } from './engine/aventuras';
import { ITEMS } from './data/srd';
import { Action, actionsFor, autoTurn, Combat, devWin, endTurn, enemyTurn, perform, startCombat, withDice, useInspiration, useMarked, pickReward } from './engine/combat';
import * as storage from './storage';
import { Char, MAX_ITEMS, longRest, raiseTo } from './engine/rules';
import { devSetup } from './engine/desarrollador';

export type Screen = 'title' | 'slots' | 'create' | 'intro' | 'game' | 'victory' | 'defeat';

interface State {
  screen: Screen;
  slotMode: 'new' | 'load';
  newSlot: number;
  game?: Game;
  combat?: Combat;
  queue: Ev[];
  /** Intro que se está mostrando: la de una aventura nueva o una repetida desde el diario. */
  intro?: { adv: AdvId; replay?: boolean };
  showIntro: (adv: AdvId) => void;
  closeIntro: () => void;
  /** Final de una aventura completada que se vuelve a ver desde el diario. */
  ending?: AdvId;
  showEnding: (adv?: AdvId) => void;
  walking: Hex[];
  /** Casilla lejana o sin explorar hacia la que se avanza solo. */
  goal?: Hex;
  /** Pasos seguidos hacia una casilla en la oscuridad: con RUSH_STEPS o más, se va deprisa (el autor 2026-12-04). */
  rush?: number;
  /** Pieza de un acertijo que se toca al llegar a su lado (se tocó estando lejos). */
  touch?: string;
  /** Se ha pisado la puerta de la mazmorra: se pregunta antes de volver al pueblo (el autor 2026-11-29). */
  leaveAsk?: boolean;
  leave: (go: boolean) => void;
  /** Zoom del mapa, se mantiene durante la exploración. */
  zoom: number;
  setZoom: (z: number) => void;
  go: (s: Screen) => void;
  pickSlot: (mode: 'new' | 'load') => void;
  chooseNewSlot: (slot: number) => void;
  create: (name: string, cls: ClassId, sp: SpeciesId, abil?: Record<Ability, number>, img?: ImgKey, hard?: boolean) => void;
  enterDungeon: () => void;
  loadSlot: (slot: number) => void;
  walkTo: (h: Hex) => void;
  walkStep: () => void;
  next: () => void;
  rest: (accept: boolean, dice?: Record<string, number>) => void;
  /** Trampa vista: quién la desactiva (id), 'pass' para pasar con cuidado o nada para volver atrás. */
  trapChoice: (choice?: string) => void;
  /** Cómo empieza el combate: acercarse en sigilo, atacar o estudiarlos. */
  approach: (choice: 'sneak' | 'attack' | 'study') => void;
  act: (a: Action, target?: string) => void;
  endTurn: () => void;
  /** Repetir el último ataque fallado gastando la Inspiración heroica, cambiar su d20 por un dado marcado ('mark') o descartarlo. */
  reroll: (use: boolean | 'mark') => void;
  pickReward: (id: string) => void;
  enemyStep: () => void;
  closeCombat: () => void;
  edit: (fn: (g: Game) => void, save?: boolean) => void;
  toTown: () => void;
  goBack: () => void;
  devWin: () => void;
  /** Modo desarrollador: supera el obstáculo o la salida cerrada del aviso que se está viendo. */
  devPass: () => void;
  goTown: () => void;
  /** Con un compañero de otra aventura que escolta al héroe o, en la isla, con los veteranos elegidos. */
  leaveTown: (escort?: string | string[]) => void;
  travel: (t: TownId) => void;
  drop: (charId: string, uid: string) => void;
  pickUp: () => void;
  /** Socorrer a un caído en el mapa: un compañero intenta estabilizarle (Medicina CD 10). */
  stabilize: (charId: string) => void;
  /** Escena con opciones: elegir una (y quién tira) o dejarla para luego. */
  sceneChoose: (i: number, charId?: string, force20?: boolean) => void;
  sceneLeave: () => void;
  /** Vuelve a mostrar lo que dio la escena o palanca de esta casilla, sin apuntarlo otra vez. */
  reread: () => void;
  /** Grupo lleno: este aliado vuelve a la posada. */
  swapOut: (charId: string) => void;
}

const devOpt = storage.getDevOpt;

/** Sale al pueblo de la aventura; al volver se aparece en esta misma casilla. */
function enterTown(g: Game) {
  const adv = advOf(g.zone);
  g.back = { zone: g.zone, pos: g.pos };
  g.backs = { ...g.backs, [adv]: g.back };
  g.town = ADVS[adv].town;
  g.place = 'town';
  g.note = undefined;
  joinTown(g);
}

/** En el pueblo se junta todo el grupo, también los aliados de otras aventuras. */
function joinTown(g: Game) {
  storeTrophies(g);
  g.party.push(...(g.bench ?? []));
  g.bench = [];
}

/** Hito de nivel: tras terminar una aventura todo el grupo sube al menos al nivel que le toca (también las partidas antiguas). */
function milestone(g: Game) {
  const lv = Math.max(1, ...ADV_LIST.filter(a => wonAdv(g, a.id)).map(a => a.level));
  for (const c of [...g.party, ...(g.bench ?? [])]) g.log.push(...raiseTo(c, lv));
}

/** Al entrar en una aventura solo van el héroe, los aliados de esa aventura y, si lo hay, el que le escolta. */
function leaveFor(g: Game, adv: AdvId, escort?: string | string[]) {
  // Veteranos de la isla: no son escoltas (no se vuelven al unirse Calixta) y quedan elegidos para las próximas salidas.
  const vets = Array.isArray(escort) ? escort : [];
  if (vets.length) g.chosen = vets;
  g.escort = Array.isArray(escort) ? undefined : escort;
  // Al empezar el bosque o la montaña solo va un compañero de otra aventura, el que escolta (el autor 2026-11-06).
  const firstStart = !!ADVS[adv].prev && ![...g.party, ...(g.bench ?? [])].some(c => c.adv === adv);
  // Si no, los elegidos en la posada (hasta tres); si nunca se eligió, los aliados de la aventura.
  const cap = allyCap(g, adv);
  const picked = firstStart ? [] : g.party.filter(c => !c.isHero && c.id !== g.escort && (g.chosen ? g.chosen.includes(c.id) : (c.adv ?? 'hondaroca') === adv)).slice(0, cap).map(c => c.id);
  const goes = (c: Char) => c.isHero || c.id === g.escort || vets.includes(c.id) || picked.includes(c.id);
  g.bench = [...(g.bench ?? []), ...g.party.filter(c => !goes(c))];
  g.party = g.party.filter(goes);
}

export const useStore = create<State>((set, get) => {
  /** Aplica fn sobre una copia de la partida y del combate, y guarda el resultado. */
  const mutate = (fn: (g: Game, cb?: Combat) => Partial<State> | void, save = false) => {
    const g = clone(get().game!);
    const cb = get().combat ? clone(get().combat!) : undefined;
    const extra = fn(g, cb) ?? {};
    if (save) storage.save(g);
    set({ game: g, combat: cb, ...extra });
  };

  /** Resuelve los eventos automáticos (combate, cambio de zona) de la cola. */
  const advance = (g: Game, queue: Ev[], rush = false): Partial<State> => {
    const q = guide(g, queue);
    while (q.length) {
      const ev = q[0];
      if (ev.kind === 'back') {
        // Puerta de entrada de la primera zona: al pueblo. En las demás, escalera a la zona anterior.
        if (!previousZone(g)) return { queue: [], walking: [], goal: undefined, leaveAsk: true };
        q.shift();
        backToPrevious(g);
        markReturn(g);
        storage.save(g);
        continue;
      }
      if (ev.kind === 'zone') {
        q.shift();
        q.unshift(...enterZone(g, ev.to));
        storage.save(g);
        continue;
      }
      // Combate al acercarse por el mapa: antes se elige cómo empieza (sigilo, atacar o estudiarlos).
      if (ev.kind === 'combat' && ev.walk && approachable(g, ev.id)) {
        // Los bichos del bosque pueden emboscaros antes de que los veáis: entonces no se elige cómo empezar.
        const hit = ambush(g, ev.id);
        // Ir deprisa por la oscuridad: os pueden oír llegar antes de que los veáis (el autor 2026-12-04).
        const heard = hit ?? (rush ? rushed(g, ev.id) : undefined);
        if (heard) { q.splice(0, 1, heard, { kind: 'combat', id: ev.id }); storage.save(g); break; }
        q[0] = { kind: 'approach', id: ev.id };
        break;
      }
      if (ev.kind === 'combat') {
        q.shift();
        return { queue: q, combat: startCombat(g, ev.id), walking: [] };
      }
      // Prueba con todas las vías falladas: solo un aviso hasta el próximo descanso largo en la posada.
      if (ev.kind === 'scene' && sceneSpent(g, ev.id)) { q[0] = spentMsg(ev.id); continue; }
      break;
    }
    // Isla: elegido el destino de Aldamar, la aventura termina.
    // El final se cuenta a pantalla completa en la victoria: lo que quedaba en la cola se deja.
    if (finaleOver(g) && !g.wins?.includes('isla')) {
      g.wins = [...(g.wins ?? []), 'isla'];
      g.restReady = true;
      giveBack(g);
      storage.save(g);
      return { queue: [], screen: 'victory' };
    }
    return { queue: q };
  };

  return {
    screen: 'title',
    slotMode: 'new',
    newSlot: 1,
    queue: [],
    walking: [],
    zoom: storage.getZoom(),
    setZoom: zoom => { storage.setZoom(zoom); set({ zoom }); },
    go: screen => set({ screen }),
    showIntro: adv => set({ screen: 'intro', intro: { adv, replay: true } }),
    showEnding: adv => set(adv ? { screen: 'victory', ending: adv } : { screen: 'game', ending: undefined }),
    closeIntro: () => (get().intro ? set({ screen: 'game', intro: undefined }) : get().enterDungeon()),
    pickSlot: slotMode => set({ slotMode, screen: 'slots' }),
    chooseNewSlot: newSlot => set({ newSlot, screen: 'create' }),
    create: (name, cls, sp, abil, img, hard) => {
      const g = newGame(get().newSlot, name, cls, sp, abil, img, hard);
      set({ game: g, combat: undefined, queue: [], screen: 'intro', intro: undefined });
    },
    // Partida nueva: tras la imagen de entrada se empieza en el pueblo (el autor 2026-11-06); a la mina se va desde allí.
    enterDungeon: () => {
      const g = clone(get().game!);
      g.place = 'town';
      g.town = ADVS.hondaroca.town;
      storage.save(g);
      set({ game: g, screen: 'game', queue: [] });
    },
    loadSlot: slot => {
      const g = storage.load(slot);
      if (!g) return;
      migrateGame(g);
      // Partida terminada (tras la isla): solo se puede ver el final.
      if (gameOver(g)) { set({ game: g, combat: undefined, queue: [], walking: [], screen: 'victory', ending: undefined }); return; }
      const recap = lastTime(g);
      set({ game: g, combat: undefined, queue: recap ? [recap] : [], walking: [], screen: 'game' });
    },
    walkTo: h => {
      const { game, queue, combat } = get();
      if (!game || queue.length || combat) return;
      // Tocar la escalera de entrada estando encima: se vuelve a la zona anterior.
      if (hkey(h) === hkey(game.pos)) {
        if (atEntrance(game)) { if (previousZone(game)) get().goBack(); else set({ leaveAsk: true }); }
        // Sobre la escalera de un sótano (al volver de él se queda encima): tocarla otra vez baja.
        const down = plan(game.zone).marks.find(m => m.kind === 'cellar' && hkey([m.q, m.r]) === hkey(h) && passable(game, game.zone).has(hkey(h)));
        if (down) mutate(g => advance(g, [{ kind: 'zone', to: down.id, down: true }]), true);
        return;
      }
      // Pieza de un acertijo: se toca desde una casilla de al lado; si está lejos, el grupo se acerca.
      const piece = pieceAt(game.zone, hkey(h));
      if (piece) {
        if (neighbors(game.pos).some(n => hkey(n) === hkey(h))) { mutate(g => advance(g, touchPiece(g, piece.p, piece.i)), true); return; }
        const near = neighbors(h).map(n => findPath(game, n, devOpt('mapa'))).filter((x): x is Hex[] => !!x?.length).sort((x, y) => x.length - y.length)[0];
        if (near) set({ walking: near, goal: undefined, rush: undefined, touch: hkey(h) });
        return;
      }
      // Modo desarrollador: salto directo; solo cuenta lo que haya en la casilla de destino.
      if (devOpt('salto')) {
        if (passable(game, game.zone).has(hkey(h))) mutate(g => ({ walking: [], goal: undefined, ...advance(g, step(g, h, true)) }), true);
        return;
      }
      const p = findPath(game, h, devOpt('mapa'));
      if (p?.length) { set({ walking: p, goal: undefined, rush: undefined, touch: undefined }); return; }
      // Casilla en la oscuridad: se avanza hacia ella hasta llegar, encontrar algo o no poder seguir.
      const t = pathToward(game, h, devOpt('mapa'));
      if (t?.length) set({ walking: t, goal: h, rush: 0, touch: undefined });
    },
    walkStep: () => {
      const [h, ...rest] = get().walking;
      if (!h) return;
      mutate(g => {
        const goal0 = get().goal;
        // La escalera de la entrada solo devuelve a la zona anterior si era el destino, no al pasar por encima.
        // Igual con los puntos de descanso: solo se ofrecen si es la casilla de destino,
        // salvo el primero de la partida, que se ofrece aunque solo se pase por encima.
        const dest = !rest.length && (!goal0 || hkey(goal0) === hkey(h));
        // La escalera de un sótano, igual: solo baja si era el destino.
        const evs = step(g, h).filter(e => e.kind === 'back' || (e.kind === 'zone' && e.down) ? dest : e.kind === 'rest' ? dest || !g.restSeen : true);
        if (evs.some(e => e.kind === 'rest')) g.restSeen = true;
        // Abrir un cofre o coger la llave guarda la partida: no se pierde aunque caiga el grupo después.
        if (evs.some(e => e.kind === 'msg' && e.save)) storage.save(g);
        const rush = get().rush === undefined ? undefined : get().rush! + 1;
        if (evs.length) return { walking: [], goal: undefined, rush: undefined, touch: undefined, ...advance(g, evs, (rush ?? 0) >= RUSH_STEPS) };
        // Topó con un elemento cerrado (solo un aviso) o un portal lo llevó a otro sitio: la marcha se para ahí.
        if (hkey(g.pos) !== hkey(h)) return { walking: [], goal: undefined, rush: undefined, touch: undefined };
        const goal = get().goal;
        // Se tocó una pieza de acertijo desde lejos: al llegar a su lado, se toca.
        const touch = get().touch;
        if (!rest.length && touch) {
          const piece = pieceAt(g.zone, touch);
          const near = neighbors(g.pos).some(n => hkey(n) === touch);
          return { walking: [], goal: undefined, rush: undefined, touch: undefined, ...(piece && near ? advance(g, touchPiece(g, piece.p, piece.i)) : {}) };
        }
        if (!goal || hkey(goal) === hkey(g.pos)) return { walking: rest, goal: rest.length ? goal : undefined, rush: rest.length ? rush : undefined };
        const p = pathToward(g, goal, devOpt('mapa'));
        return p?.length ? { walking: p, rush } : { walking: [], goal: undefined, rush: undefined };
      });
    },
    next: () => {
      // Tras la despedida del compañero que cae al vencer al jefe, la victoria.
      const ev = get().queue[0];
      if (ev?.kind === 'farewell' && ev.win) { set({ queue: [], screen: 'victory' }); return; }
      mutate(g => advance(g, get().queue.slice(1)));
    },
    rest: (accept, dice) => {
      const ev = get().queue[0];
      if (ev?.kind !== 'rest') return;
      mutate(g => {
        const q = get().queue.slice(1);
        if (!accept) { g.note = 'Puedes volver a este punto a descansar más tarde.'; return advance(g, q); }
        const lines = doRest(g, ev.id, ev.long, dice);
        return advance(g, [{ kind: 'msg', title: ev.long ? 'Descanso largo' : 'Descanso corto', lines }, ...q]);
      }, accept);
    },
    approach: choice => {
      const ev = get().queue[0];
      if (ev?.kind !== 'approach') return;
      mutate(g => {
        const q = get().queue.slice(1);
        const fight: Ev = { kind: 'combat', id: ev.id };
        if (choice === 'attack') return advance(g, [fight, ...q]);
        if (choice === 'study') return advance(g, [study(g, ev.id), ev, ...q]);
        const r = sneak(g, ev.id);
        const msg: Ev = { kind: 'msg', title: r.ok ? 'No os han visto' : 'Os han oído', rolls: r.rolls,
          lines: [r.ok ? 'Os acercáis sin que lo noten: los sorprendéis.' : 'Un ruido os delata: ya os esperan.'] };
        return advance(g, [msg, fight, ...q]);
      }, true);
    },
    trapChoice: choice => {
      const ev = get().queue[0];
      if (ev?.kind !== 'trap') return;
      mutate(g => {
        const q = get().queue.slice(1);
        if (!choice) { g.pos = g.prev; g.note = 'Volvéis atrás. La trampa sigue ahí.'; return advance(g, q); }
        const out = trap(g, ev.id, choice);
        logEvs(g, [out]);
        return advance(g, [out, ...q]);
      }, true);
    },
    act: (a, target) => mutate((g, cb) => { withDice(cb!, () => perform(g, cb!, a, target)); }),
    endTurn: () => mutate((g, cb) => { if (!cb!.result) endTurn(g, cb!); }),
    reroll: use => mutate((g, cb) => { if (!cb) return; if (use === 'mark') withDice(cb, () => useMarked(g, cb)); else if (use) withDice(cb, () => useInspiration(g, cb)); else cb.reroll = undefined; }),
    pickReward: id => mutate((g, cb) => { if (cb) pickReward(g, cb, id); }, true),
    enemyStep: () => mutate((g, cb) => { if (cb && !cb.result && autoTurn(cb)) withDice(cb, () => enemyTurn(g, cb)); }),
    closeCombat: () => {
      const cb = get().combat;
      if (!cb?.result) return;
      if (cb.result === 'lose') {
        // Una derrota devuelve al último guardado: 10 % menos de oro, PG llenos y una poción más.
        const last = storage.load(get().game!.slot);
        if (last) { migrateGame(last); afterDefeat(last); storage.save(last); }
        set({ screen: 'defeat' });
        return;
      }
      mutate(g => {
        if (cb.result === 'fled') { g.pos = g.prev; return { combat: undefined, queue: [] }; }
        const adv = advOf(g.zone);
        // Isla: tras la guardiana se decide el destino de Morvan y de Aldamar; la victoria llega al elegir el segundo.
        if (adv === 'isla' && g.done.includes(bossEncounter(g.zone)) && !finaleOver(g) && !g.done.includes('c4_fin_morvan')) {
          const fall = caer(g, 'isla');
          return { combat: undefined, ...advance(g, [...(fall ? [fall] : []), { kind: 'dialogue', lines: finaleIntro() }, { kind: 'scene', id: 'c4_fin_morvan' }, { kind: 'dialogue', lines: finaleNerea() }, { kind: 'scene', id: 'c4_fin_aldamar' }]) };
        }
        if (g.done.includes(bossEncounter(g.zone)) && !g.wins?.includes(adv) && !(adv === 'hondaroca' && g.won)) {
          g.wins = [...(g.wins ?? []), adv];
          g.restReady = true;
          if (adv === 'hondaroca') g.won = true;
          // Montaña y Tumba: un compañero paga la victoria con su vida (despedidas.ts) y después llega la victoria.
          const fall = caer(g, adv);
          if (fall) return { combat: undefined, queue: [{ ...fall, win: true }], walking: [] };
          return { combat: undefined, queue: [], screen: 'victory' as Screen };
        }
        // Si alguien cayó inconsciente, un compañero lo comenta al acabar.
        const close = cb.result === 'win' && cb.log.some(l => /cae inconsciente/.test(l.t)) ? react(g, 'close') : undefined;
        if (close) g.log.push(`${close.kind === 'dialogue' ? close.lines[0].text : ''}`);
        return { combat: undefined, ...advance(g, close ? [close, ...get().queue] : get().queue) };
      }, cb.result === 'win');
    },
    edit: (fn, save = false) => mutate(g => { fn(g); }, save),
    devWin: () => mutate((g, cb) => { if (cb && devOpt('ganar')) devWin(g, cb); }),
    devPass: () => {
      const ev = get().queue[0];
      if (ev?.kind !== 'msg' || !ev.pass || !devOpt('superar')) return;
      mutate(g => advance(g, [...devPass(g, ev.pass!), ...get().queue.slice(1)]), true);
    },
    goBack: () => {
      const { game, queue, combat, walking } = get();
      if (!game || queue.length || combat || walking.length) return;
      mutate(g => {
        if (previousZone(g)) { const evs = backToPrevious(g); markReturn(g); return advance(g, evs); }
        enterTown(g);
      }, true);
    },
    leave: go => {
      set({ leaveAsk: false });
      if (go) mutate(g => { enterTown(g); return { goal: undefined }; }, true);
    },
    goTown: () => {
      const { game, queue, combat, walking } = get();
      if (!game || queue.length || combat || walking.length || !atTownRest(game)) return;
      mutate(g => { enterTown(g); return { goal: undefined }; }, true);
    },
    leaveTown: escort => mutate(g => {
      const adv = TOWNS[g.town ?? 'valdescarcha'].adv;
      // Punto de vuelta: el descanso desde el que se salió; si no lo hay (partida cargada en el pueblo,
      // aventura ya terminada), donde se dejó la aventura; y si nunca se entró, su comienzo.
      const b = g.backs?.[adv] ?? (g.back && advOf(g.back.zone) === adv ? g.back : undefined);
      milestone(g);
      leaveFor(g, adv, escort);
      g.place = 'dungeon';
      delete g.back;
      const target = b?.zone ?? (advOf(g.zone) === adv ? g.zone : firstZone(adv));
      // Partida nueva: aún no se ha pisado la primera zona.
      const first = target === g.zone && !g.visited.length;
      const fresh = (target !== g.zone || first) && !g.saved?.[target];
      const evs: Ev[] = target === g.zone && !first ? [] : enterZone(g, target);
      if (b) { g.pos = b.pos; g.prev = b.pos; }
      if (!fresh) { markReturn(g); g.log.push('— Volvéis a la mazmorra —'); return { queue: [] }; }
      // La imagen de entrada de una partida nueva ya se vio al crearla.
      if (first) return advance(g, evs);
      return { ...advance(g, evs), screen: 'intro' as Screen, intro: { adv } };
    }, true),
    toTown: () => mutate(g => {
      const A = ADVS[advOf(g.zone)];
      g.backs = { ...g.backs, [A.id]: { zone: g.zone, pos: g.pos } };
      g.town = A.town;
      g.place = 'town';
      g.gold += A.reward.gold; // recompensa del jefe según el diseño
      endAdventure(g, A.id);
      if (A.reward.item) {
        // El cofre del final (Astilla del Corazón) se entrega aquí. Sin cofre (Esquirla de Hondaroca), va directa al baúl.
        const all: any[] = A.data.zones.flatMap(z => z.rooms.flatMap(r => r.contents as any[]));
        const chest = all.find(c => c.type === 'chest' && c.item?.id === A.reward.item);
        if (!chest) giveItem(g, A.reward.item);
        else if (!g.done.includes(chest.id)) { g.done.push(chest.id); giveItem(g, A.reward.item); }
      }
      joinTown(g);
      milestone(g);
      g.party.forEach(longRest);
      return { screen: 'game' as Screen, queue: [] };
    }, true),
    travel: t => mutate(g => {
      g.town = t;
      g.log.push(`— Viajáis a ${TOWNS[t].name} —`);
      // Modo desarrollador: nivel, compañeros y equipo como se llegaría jugando a esa aventura (también hacia atrás).
      if (devOpt('nivel') || devOpt('cero')) g.log.push(...devSetup(g, TOWNS[t].adv, devOpt('nivel'), devOpt('cero')));
      // Camino de Puertosal: el baúl forzado y la carta de Morvan.
      if (t === 'puertosal' && rob(g)) logEvs(g, [{ kind: 'dialogue', lines: robLines() }]);
    }, true),
    drop: (charId, uid) => mutate(g => {
      const c = g.party.find(x => x.id === charId)!;
      const it = c.items.find(i => i.uid === uid);
      if (!it) return;
      c.items = c.items.filter(i => i.uid !== uid);
      const k = dropKey(g);
      g.drops = { ...g.drops, [k]: [...(g.drops?.[k] ?? []), it] };
      g.note = `${c.name} deja ${ITEMS[it.id].name} en el suelo${k === hereKey(g) ? '' : ', justo al lado'}. Seguirá aquí cuando vuelvas.`;
    }, true),
    sceneChoose: (i, charId, force20) => {
      const ev = get().queue[0];
      if (ev?.kind !== 'scene') return;
      mutate(g => advance(g, [...chooseOption(g, ev.id, i, charId, devOpt('escenas') && force20), ...get().queue.slice(1)]), true);
    },
    sceneLeave: () => {
      const ev = get().queue[0];
      if (ev?.kind !== 'scene') return;
      mutate(g => { g.note = leaveScene(g, ev.id); return advance(g, get().queue.slice(1)); });
    },
    reread: () => mutate(g => { g.note = undefined; return advance(g, rereadAt(g, hkey(g.pos))); }),
    swapOut: charId => {
      const ev = get().queue[0];
      if (ev?.kind !== 'swap') return;
      mutate(g => {
        const c = g.party.find(x => x.id === charId);
        if (!c || c.isHero || c.id === ev.ally) return;
        const lines = sendToInn(g, c);
        g.log.push(...lines);
        return advance(g, [{ kind: 'msg', title: 'Vuelve a la posada', portrait: c.img, lines }, ...get().queue.slice(1)]);
      }, true);
    },
    stabilize: charId => mutate(g => {
      const ev = stabilize(g, charId);
      return ev ? advance(g, [ev, ...get().queue]) : undefined;
    }, true),
    pickUp: () => mutate(g => {
      const k = hereKey(g);
      const left = [];
      const got: string[] = [];
      for (const it of g.drops?.[k] ?? []) {
        const who = g.party.find(c => !c.dead && c.items.length < MAX_ITEMS);
        if (who) { who.items.push(it); got.push(`${who.name.split(' ')[0]}: ${ITEMS[it.id].name}`); }
        else left.push(it);
      }
      g.drops = { ...g.drops, [k]: left };
      g.note = got.length ? `Recogéis ${got.join(', ')}.` + (left.length ? ' No cabe todo.' : '') : 'No hay sitio en las mochilas.';
    }, true),
  };
});

export const canAct = (g: Game, cb: Combat) => !cb.result && !autoTurn(cb) && actionsFor(g, cb).length > 0;
