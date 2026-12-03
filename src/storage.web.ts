import type { Game } from './engine/game';

// Almacenamiento independiente del Android: nunca se sincronizan partidas entre dispositivos.
const prefix = 'mazmorreo:';
const get = (key: string) => { try { return window.localStorage.getItem(prefix + key); } catch { return null; } };
const set = (key: string, value: string) => { try { window.localStorage.setItem(prefix + key, value); } catch {} };
const del = (key: string) => { try { window.localStorage.removeItem(prefix + key); } catch {} };
export const SLOTS = [1, 2, 3];
export function save(g: Game) { g.savedAt = Date.now(); set('slot:' + g.slot, JSON.stringify(g)); }
export function load(slot: number): Game | undefined {
  const raw = get('slot:' + slot);
  if (!raw) return undefined;
  try { const g = JSON.parse(raw) as Game; g.log ??= []; return g; } catch { return undefined; }
}
export function remove(slot: number) { del('slot:' + slot); del('slotname:' + slot); }
export const slotName = (slot: number) => get('slotname:' + slot) || 'Archivo ' + slot;
export const setSlotName = (slot: number, name: string) => name.trim() ? set('slotname:' + slot, name.trim()) : del('slotname:' + slot);
export const getFlag = (k: string) => get('opt:' + k) !== 'off';
export const setFlag = (k: string, on: boolean) => set('opt:' + k, on ? 'on' : 'off');
export const getLevel = (k: string, def: number) => { const v = Number(get('vol:' + k)); return get('vol:' + k) !== null && v >= 0 && v <= 10 ? v : def; };
export const setLevel = (k: string, v: number) => set('vol:' + k, String(v));
export const getZoom = () => { const v = Number(get('opt:zoom')); return v >= 0.5 && v <= 2.6 ? v : escritorio() ? 1.9 : typeof window === 'undefined' ? 1.4 : Math.max(1.2, Math.min(2.2, Math.min(window.innerWidth, window.innerHeight) / 280)); };
/** Web apaisada y ancha: el mapa empieza más ampliado (mismo criterio que useEscritorio). */
const escritorio = () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerWidth >= 900;
export const setZoom = (v: number) => set('opt:zoom', String(v));
/** Animaciones rápidas: apagado por defecto. */
export const getRapido = () => get('opt:rapido') === 'on';
export const setRapido = (on: boolean) => set('opt:rapido', on ? 'on' : 'off');
export const getDev = () => get('opt:dev') === 'on';
export const setDev = (on: boolean) => set('opt:dev', on ? 'on' : 'off');
export type DevOpt = 'mapa' | 'salto' | 'superar' | 'escenas' | 'ganar' | 'oro' | 'viajar' | 'nivel' | 'cero';
export const getDevOpt = (k: DevOpt) => getDev() && get('opt:dev:' + k) !== 'off';
export const setDevOpt = (k: DevOpt, on: boolean) => set('opt:dev:' + k, on ? 'on' : 'off');
export const seenAction = (k: string) => get('seen:' + k) === '1';
export const markAction = (k: string) => set('seen:' + k, '1');

/** Efectos visuales: completos, reducidos o desactivados. Sin valor guardado, se sigue la preferencia del sistema. */
export const getFxMode = () => get('opt:efectos') ?? undefined;
export const setFxMode = (v: string) => set('opt:efectos', v);

/** Cómo se dejó la carta ampliada de cada personaje (girada o no, pestaña de la ficha y desplazamiento). */
export const getCardView = (id: string): unknown => { try { return JSON.parse(get('card:' + id) ?? 'null'); } catch { return null; } };
export const setCardView = (id: string, v: unknown) => set('card:' + id, JSON.stringify(v));
