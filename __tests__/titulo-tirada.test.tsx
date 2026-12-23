import { rollTitle } from '../src/ui/Overlays';

jest.mock('react-native-mmkv', () => {
  const m = new Map<string, string>();
  return { createMMKV: () => ({ set: (k: string, v: string) => m.set(k, v), getString: (k: string) => m.get(k), remove: (k: string) => m.delete(k) }) };
});
jest.mock('react-native-svg', () => {
  const R = require('react');
  const C = (name: string) => (p: any) => R.createElement(name, p, p.children);
  const mod: any = { __esModule: true, default: C('Svg') };
  ['Circle', 'Line', 'Polygon', 'Text', 'ClipPath', 'Defs', 'G', 'Image', 'Pattern', 'Rect', 'Path', 'LinearGradient', 'Stop'].forEach(n => (mod[n] = C(n)));
  return mod;
});
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const t = (text: string) => rollTitle({ d20: 3, bonus: 1, dc: 10, ok: false, text });

test('mientras rueda el dado el título no desvela el resultado', () => {
  expect(t('Sigilo de Jessamy')).toBe('Tirada de sigilo');
  expect(t('Percepción de Jessamy (con desventaja por la poca luz)')).toBe('Tirada de percepción');
  expect(t('Salvación de Hermano Edmund (con ventaja)')).toBe('Tirada de salvación');
  expect(t('Juego de manos de Jessamy')).toBe('Tirada de juego de manos');
  expect(t('Jessamy: Medicina')).toBe('Tirada de medicina');
  expect(t('Jessamy intenta desactivarla (con ventaja)')).toBe('Tirada para desactivar');
});
