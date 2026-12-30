import { newGame } from './game';
import { giveItem, newWeaponEv } from './dungeon';
import { ADVS, MEJORES } from './aventuras';
import { equipState, newItem, weapons } from './rules';
import { DESIGN_ITEM, ITEMS } from '../data/srd';

// Armas +1 (el autor 2026-12-23): solo en el cofre del sótano, y anuncio especial al conseguir un arma mejor.
test('ningún cofre ni escena fuera de los sótanos da un arma mágica', () => {
  for (const A of Object.values(ADVS)) {
    const chests = A.data.zones.flatMap(z => z.rooms.flatMap(r => r.contents as any[])).filter(c => c.type === 'chest');
    for (const c of chests) for (const it of [c.item, ...(c.more_items ?? [])].filter(Boolean)) {
      const id = DESIGN_ITEM[it.id] ?? it.id;
      expect(`${c.id}: ${ITEMS[id]?.weapon?.bonus ? id : 'ok'}`).toBe(`${c.id}: ok`);
    }
    // Escenas: ninguna opción da un arma +1.
    const scenes = A.data.zones.flatMap(z => z.rooms.flatMap(r => r.contents as any[])).filter(c => c.type === 'scene');
    for (const s of scenes) for (const o of s.options ?? []) for (const e of [o.ok, o.fail].filter(Boolean)) {
      expect(`${s.id}: ${ITEMS[e.item]?.weapon?.bonus ? e.item : 'ok'}`).toBe(`${s.id}: ok`);
    }
  }
  const cellar = (adv: string, id: string) => (ADVS[adv as 'hondaroca'].data as any).cellars.flatMap((z: any) => z.rooms.flatMap((r: any) => r.contents)).find((c: any) => c.id === id);
  expect(cellar('hondaroca', 'zx_c01').item.id).toBe('weapon_plus1_warhammer');
  expect(cellar('corazon_hueco', 'bx_c01').item.id).toBe('longbow_plus1');
  expect(cellar('montana', 'mx_c01').item.id).toBe('battleaxe_plus_one');
  expect(cellar('tumba', 'sx_c01').item.id).toBe('rapier_plus2');
  expect(cellar('isla', 'cx_c01').item.id).toBe('longsword_plus2');
  // Las +2 no se venden en la tienda.
  expect(MEJORES.some(id => (ITEMS[id].weapon?.bonus ?? 0) > 1)).toBe(false);
});

test('un arma mejor va a quien la usa, se equipa y se anuncia', () => {
  const g = newGame(1, 'Prueba', 'fighter', 'human');
  const h = g.party[0];
  const melee = weapons(h).find(i => !ITEMS[i.id].weapon!.ranged)!;
  const better = ITEMS[melee.id].weapon!.dice === '1d8' && !ITEMS[melee.id].weapon!.finesse ? 'longsword_plus1' : 'weapon_plus1_warhammer';
  const who = giveItem(g, better);
  expect(who).toBe(h);
  expect(weapons(h).some(i => i.id === better)).toBe(true);
  const ev = newWeaponEv(who, better);
  expect(ev?.kind).toBe('msg');
  expect(ev && ev.kind === 'msg' && ev.lines.join(' ')).toMatch(/se la equipa/);
  // La misma arma otra vez no es mejor: sin anuncio.
  expect(newWeaponEv(giveItem(g, better), better)).toBeUndefined();
  // Un objeto que no es arma, tampoco.
  expect(newWeaponEv(giveItem(g, 'potion_healing'), 'potion_healing')).toBeUndefined();
});

test('armadura, escudo y objetos mágicos van a quien más le sirven y se anuncian', () => {
  const g = newGame(1, 'Prueba', 'wizard', 'human');
  const fighter = { ...newGame(1, 'Brea', 'fighter', 'human').party[0], id: 'brea', isHero: false };
  g.party.push(fighter);
  // El mago no sabe usar escudo: el escudo +1 va a la guerrera, que lo lleva puesto.
  const who = giveItem(g, 'shield_plus1');
  expect(who).toBe(fighter);
  const ev = newWeaponEv(who, 'shield_plus1');
  expect(ev && ev.kind === 'msg' && ev.lines.join(' ')).toMatch(/CA pasa de/);
  // Los brazales de defensa solo sirven sin armadura ni escudo: al mago.
  expect(giveItem(g, 'bracers_defense')).toBe(g.party[0]);
  // La perla de poder no le sirve a quien no lanza conjuros.
  fighter.items.push(newItem('pearl_power'));
  expect(equipState(fighter, fighter.items[fighter.items.length - 1])?.on).toBe(false);
  // Una poción sigue yendo al primero, sin aviso.
  expect(giveItem(g, 'potion_healing')).toBe(g.party[0]);
});
