import { Dimensions } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import type { Game } from './engine/game';

const kv = createMMKV({ id: 'mazmorreo' });
export const SLOTS = [1, 2, 3];

export function save(g: Game) {
  g.savedAt = Date.now();
  kv.set(`slot:${g.slot}`, JSON.stringify(g));
}

export function load(slot: number): Game | undefined {
  const s = kv.getString(`slot:${slot}`);
  if (!s) return undefined;
  try {
    const g = JSON.parse(s) as Game;
    g.log ??= []; // partidas guardadas antes de la v0.7
    return g;
  } catch {
    return undefined;
  }
}

export function remove(slot: number) {
  kv.remove(`slot:${slot}`);
  kv.remove(`slotname:${slot}`);
}

/** Nombre que el jugador le pone a cada archivo de guardado («Archivo 1» si no tiene). */
export const slotName = (slot: number) => kv.getString(`slotname:${slot}`) || `Archivo ${slot}`;
export const setSlotName = (slot: number, name: string) => (name.trim() ? kv.set(`slotname:${slot}`, name.trim()) : kv.remove(`slotname:${slot}`));

/** Ajustes sencillos (sonido, música), activados por defecto. */
export const getFlag = (k: string) => kv.getString(`opt:${k}`) !== 'off';
export const setFlag = (k: string, on: boolean) => kv.set(`opt:${k}`, on ? 'on' : 'off');

/** Modo desarrollador: desactivado salvo que se haya introducido la clave en Ajustes. */
/** Volumen de 0 a 10 (música, ambiente, efectos). */
export const getLevel = (k: string, def: number) => { const v = Number(kv.getString(`vol:${k}`)); return kv.getString(`vol:${k}`) != null && v >= 0 && v <= 10 ? v : def; };
export const setLevel = (k: string, v: number) => kv.set(`vol:${k}`, String(v));
/** Zoom del mapa: se conserva entre pantallas y al cerrar el juego. */
/** Zoom inicial del mapa según la pantalla: 1,4 en un móvil normal y más en las grandes, para que la sala la llene (el autor 2026-12-02). */
const zoomPorPantalla = () => { const { width, height } = Dimensions.get('window'); return Math.max(1.2, Math.min(2.2, Math.min(width, height) / 280)); };
export const getZoom = () => { const v = Number(kv.getString('opt:zoom')); return v >= 0.5 && v <= 2.6 ? v : zoomPorPantalla(); };
export const setZoom = (v: number) => kv.set('opt:zoom', String(v));
export const getDev = () => kv.getString('opt:dev') === 'on';
export const setDev = (on: boolean) => kv.set('opt:dev', on ? 'on' : 'off');
/** Cada efecto del modo desarrollador se puede apagar en Ajustes; sin tocar, todos encendidos. */
export const getDevOpt = (k: DevOpt) => getDev() && kv.getString(`opt:dev:${k}`) !== 'off';
export const setDevOpt = (k: DevOpt, on: boolean) => kv.set(`opt:dev:${k}`, on ? 'on' : 'off');
export type DevOpt = 'mapa' | 'salto' | 'superar' | 'escenas' | 'ganar' | 'oro' | 'viajar' | 'nivel' | 'cero';

/** Acciones de combate cuya explicación ya ha visto cada personaje (la primera vez sale sola). */
export const seenAction = (k: string) => kv.getString(`seen:${k}`) === '1';
export const markAction = (k: string) => kv.set(`seen:${k}`, '1');

/** Efectos visuales: completos, reducidos o desactivados. Sin valor guardado, se sigue la preferencia del sistema. */
/** Animaciones rápidas: apagado por defecto. */
export const getRapido = () => kv.getString('opt:rapido') === 'on';
export const setRapido = (on: boolean) => kv.set('opt:rapido', on ? 'on' : 'off');
export const getFxMode = () => kv.getString('opt:efectos') ?? undefined;
export const setFxMode = (v: string) => kv.set('opt:efectos', v);

/** Cómo se dejó la carta ampliada de cada personaje (girada o no, pestaña de la ficha y desplazamiento). */
export const getCardView = (id: string): unknown => { try { return JSON.parse(kv.getString(`card:${id}`) ?? 'null'); } catch { return null; } };
export const setCardView = (id: string, v: unknown) => kv.set(`card:${id}`, JSON.stringify(v));
