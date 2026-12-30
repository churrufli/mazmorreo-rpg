import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { IMG } from '../assets';
import type { DmgType } from '../data/srd';
import type { FxKind } from '../engine/combat';

/**
 * Animaciones por fotogramas sobre la carta golpeada: efectos de muestra de Effekseer (CC0) y, para veneno,
 * ácido y psíquico, el RPG VFX Pack (System G6 / Qoma, CC0). Cada hoja tiene 8 columnas; `n` es el número de fotogramas.
 */
const SHEETS = {
  fuego: { src: IMG.vfx_fuego, n: 24 },
  frio: { src: IMG.vfx_frio, n: 24 },
  relampago: { src: IMG.vfx_relampago, n: 24 },
  trueno: { src: IMG.vfx_trueno, n: 24 },
  radiante: { src: IMG.vfx_radiante, n: 24 },
  necrotico: { src: IMG.vfx_necrotico, n: 24 },
  veneno: { src: IMG.vfx_veneno, n: 32 },
  acido: { src: IMG.vfx_acido, n: 16 },
  fuerza: { src: IMG.vfx_fuerza, n: 24 },
  psiquico: { src: IMG.vfx_psiquico, n: 64 },
  curacion: { src: IMG.vfx_curacion, n: 24 },
  critico: { src: IMG.vfx_critico, n: 24 },
};
export type VfxSheet = keyof typeof SHEETS;

const BY_TYPE: Partial<Record<DmgType, VfxSheet>> = {
  fuego: 'fuego', frío: 'frio', relámpago: 'relampago', trueno: 'trueno', radiante: 'radiante',
  necrótico: 'necrotico', veneno: 'veneno', ácido: 'acido', fuerza: 'fuerza', psíquico: 'psiquico',
};

/** Hoja que toca a un efecto: curación, daño mágico por tipo o crítico físico. Los golpes normales no llevan. */
export function sheetFor(kind: FxKind, type?: DmgType): VfxSheet | undefined {
  if (kind === 'heal') return 'curacion';
  if (type && BY_TYPE[type]) return BY_TYPE[type];
  return kind === 'crit' ? 'critico' : undefined;
}

const TICK = 40;
/** Tamaño del efecto respecto al ancho de la carta: más grande que ella para que sobresalga. */
export const GROW = 2.2;

/** Reproduce la hoja una vez, centrada en la carta y unas dos veces más grande: se sale del marco. Al acabar llama a onEnd. */
export function Destello({ sheet, w, h, delay = 0, onEnd }: { sheet: VfxSheet; w: number; h: number; delay?: number; onEnd: () => void }) {
  const { src, n } = SHEETS[sheet];
  // Unos 24 pasos como mucho, para que ninguna dure más de un segundo.
  const step = Math.max(1, Math.round(n / 24));
  const [f, setF] = useState(-1);
  useEffect(() => {
    let i = -step, id: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      id = setInterval(() => {
        i += step;
        if (i >= n) { clearInterval(id); onEnd(); return; }
        setF(i);
      }, TICK);
    }, delay);
    return () => { clearTimeout(t); if (id) clearInterval(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (f < 0) return null;
  const s = w * GROW, rows = n / 8;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (w - s) / 2, top: (h - s) / 2, width: s, height: s, overflow: 'hidden' }}>
      <Image source={src} style={{ position: 'absolute', width: s * 8, height: s * rows, left: -(f % 8) * s, top: -Math.floor(f / 8) * s }} />
    </View>
  );
}
