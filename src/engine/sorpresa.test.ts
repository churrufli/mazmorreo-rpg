// Elegir cómo empieza el combate (2026-11-27): sigilo, sorpresa y estudiar a los enemigos.
import { newGame } from './game';
import { bossEncounter, enterZone } from './dungeon';
import { startCombat } from './combat';
import { foesNow } from './escenas';
import type { Game } from './game';

const foesNowKind = (g: Game, id: string) => foesNow(g, id)[0].srd_creature as string;
import { approachable, foeCount, knownTraits, rushed, sneak, study, talked, traitsOf } from './sorpresa';

describe('sorpresa y estudio', () => {
  it('se puede elegir cómo empezar salvo con el jefe o con un grupo del que se huyó', () => {
    const g = newGame(1, 'Prueba', 'rogue', 'halfling');
    enterZone(g, 'z1');
    expect(approachable(g, 'z1_e01')).toBe(true);
    g.zone = 'z4';
    expect(approachable(g, bossEncounter('z4'))).toBe(false);
    g.fled.push('z1_e01');
    expect(approachable(g, 'z1_e01')).toBe(false);
  });

  it('con sorpresa, los enemigos tiran la iniciativa con desventaja', () => {
    let surprised = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = newGame(1, 'Prueba', 'rogue', 'halfling');
      g.rng.seed = seed;
      enterZone(g, 'z1');
      const r = sneak(g, 'z1_e01');
      expect(r.rolls).toHaveLength(1);
      if (!r.ok) { expect(g.surprise).toBeUndefined(); continue; }
      surprised++;
      const cb = startCombat(g, 'z1_e01');
      expect(cb.log.some(l => l.t.includes('sorprendido'))).toBe(true);
      // Se guarda el dado descartado para enseñarlo: es el mayor de los dos, y solo en los enemigos.
      for (const u of cb.units) {
        if (u.side === 'party') expect(u.initLost).toBeUndefined();
        else expect(u.initLost).toBeGreaterThanOrEqual(u.initD20!);
      }
      expect(g.surprise).toBeUndefined();
    }
    // El pícaro mediano tiene pericia en Sigilo: casi siempre lo consigue.
    expect(surprised).toBeGreaterThan(15);
  });

  it('tras hablar con ellos no hay sigilo ni sorpresa', () => {
    const g = newGame(1, 'Prueba', 'rogue', 'halfling');
    enterZone(g, 'b1');
    expect(talked(g, 'b1_e03')).toBe(false);
    g.done.push('b1_r07');
    expect(talked(g, 'b1_e03')).toBe(true);
    // El lobo que llega por el alboroto no ha hablado con nadie.
    expect(talked(g, 'b1_e04')).toBe(false);
    const r = sneak(g, 'b1_e03');
    expect(r.ok).toBe(false);
    expect(r.rolls).toHaveLength(0);
    expect(g.surprise).toBeUndefined();
  });

  it('estudiar cuenta los rasgos y solo se hace una vez', () => {
    const g = newGame(1, 'Prueba', 'wizard', 'human');
    enterZone(g, 'z1');
    const ev = study(g, 'z1_e01');
    expect(ev.kind).toBe('msg');
    expect(g.studied).toContain('z1_e01');
    expect(traitsOf('Zombie')).toContain('cuesta tumbarlo');
  });

  it('estudiar habla de los enemigos que lucharán, ya ajustados al grupo, sin fijar el combate', () => {
    const g = newGame(1, 'Prueba', 'wizard', 'human');
    enterZone(g, 'z1');
    // Dos ratas en el encuentro, pero el héroe solo de Hondaroca lucha contra una.
    expect(foeCount(g, 'z1_e01')).toBe(1);
    const ev = study(g, 'z1_e01');
    expect(ev.kind === 'msg' && ev.title).toBe('Estudiarlo');
    expect(g.encSize?.z1_e01).toBeUndefined();
  });

  it('con criaturas ya conocidas no se ofrece estudiar: salen sus datos', () => {
    const g = newGame(1, 'Prueba', 'wizard', 'human');
    enterZone(g, 'z1');
    const kind = foesNowKind(g, 'z1_e01');
    expect(knownTraits(g, 'z1_e01')).toBeUndefined();
    // Derrotadas en otro combate: ya se conocen.
    g.fallen = { z1_e02: { 'Rata de la galería': 1 } };
    expect(knownTraits(g, 'z1_e01')).toEqual(kind === 'Rat' ? [traitsOf('Rat')] : undefined);
    // Estudiadas con éxito: también.
    g.fallen = {};
    g.known = [kind];
    expect(knownTraits(g, 'z1_e01')).toEqual([traitsOf(kind)]);
    // Si una no se conoce, se puede estudiar el grupo.
    g.known = [];
    expect(knownTraits(g, 'z1_e01')).toBeUndefined();
  });

  it('estudiar con éxito deja conocidas sus criaturas', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = newGame(seed, 'Prueba', 'wizard', 'human');
      g.rng.seed = seed;
      enterZone(g, 'z1');
      const ev = study(g, 'z1_e01');
      const ok = ev.kind === 'msg' && !!ev.rolls?.[0].ok;
      expect(!!knownTraits(g, 'z1_e01')).toBe(ok);
    }
  });

  it('ir deprisa: si falla el Sigilo del grupo os sorprenden, y solo se tira una vez por grupo', () => {
    let caught = 0, free = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = newGame(seed, 'Prueba', 'fighter', 'human');
      enterZone(g, 'z1');
      const ev = rushed(g, 'z1_e01');
      if (ev) {
        caught++;
        expect(g.ambush).toBe('z1_e01');
        expect(ev.kind === 'msg' && ev.rolls?.length).toBe(1);
      } else {
        free++;
        expect(g.ambush).toBeUndefined();
      }
      expect(rushed(g, 'z1_e01')).toBeUndefined();
    }
    expect(caught).toBeGreaterThan(0);
    expect(free).toBeGreaterThan(0);
  });
});
