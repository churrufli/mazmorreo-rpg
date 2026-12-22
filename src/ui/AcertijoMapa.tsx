import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, G, Image as SvgImage, Polygon } from 'react-native-svg';
import { IMG, ImgKey } from '../assets';
import { dirAngle, firstPiece, puzzleIn, puzzleSolved, puzzleState, wantDirs } from '../engine/acertijos';
import type { Game } from '../engine/game';

/** Punta de flecha hacia donde mira una pieza que se gira. */
const arrow = (x: number, y: number, a: number, s: number) => {
  const tip = [x + Math.cos(a) * s * 0.95, y + Math.sin(a) * s * 0.95];
  const side = (k: number) => [x + Math.cos(a + k) * s * 0.62, y + Math.sin(a + k) * s * 0.62];
  return [tip, side(0.45), side(-0.45)].map(p => p.join(',')).join(' ');
};

/** Piezas del acertijo de la zona: brillo de que se pueden tocar, flechas, vapor y el orden de las luces. */
export function AcertijoMapa({ g, vis, w, h, s, at }: { g: Game; vis: Set<string>; w: number; h: number; s: number; at: (k: string) => [number, number] }) {
  const p = puzzleIn(g.zone);
  const solved = !!p && puzzleSolved(g, p);
  const seen = !!p && p.pieces.some(k => vis.has(k));
  // Orden: las piezas se encienden una tras otra y luego hay una pausa.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (p?.kind !== 'orden' || solved || !seen) return;
    const t = setInterval(() => setTick(n => n + 1), 650);
    return () => clearInterval(t);
  }, [p, solved, seen]);
  if (!p || !seen) return null;
  const st = puzzleState(g, p);
  const want = p.kind === 'girar' ? wantDirs(p) : [];
  const hint = !solved && g.pistas?.includes(p.id) ? firstPiece(p) : -1;
  const demo = p.kind === 'orden' && !solved ? p.order![tick % (p.pieces.length + 2)] : undefined;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      {p.pieces.map((k, i) => {
        if (!vis.has(k)) return null;
        const [x, y] = at(k);
        const lit = p.kind === 'orden' && (solved || p.order!.slice(0, st[0]).includes(i));
        return (
          <G key={k}>
            {!solved ? <Circle cx={x} cy={y} r={s * 0.8} fill="#f8d56c" fillOpacity={demo === i ? 0.75 : lit ? 0.45 : 0.14} stroke="#f8d56c" strokeOpacity={0.55} strokeWidth={1.5} /> : null}
            {i === hint ? <Circle cx={x} cy={y} r={s * 0.92} fill="none" stroke="#f8d56c" strokeWidth={2.5} /> : null}
            <SvgImage href={IMG[p.img as ImgKey]} x={x - s * 0.7} y={y - s * 0.7} width={s * 1.4} height={s * 1.4} />
            {p.kind === 'girar' && i === hint ? <Polygon points={arrow(x, y, dirAngle(want[i]), s)} fill="#f8d56c" opacity={0.4} /> : null}
            {p.kind === 'girar' ? <Polygon points={arrow(x, y, dirAngle(st[i]), s)} fill={solved ? '#f8d56c' : '#e8dcc0'} stroke="#2a2010" strokeWidth={1} /> : null}
            {p.kind === 'vapor' && st[i] && !solved ? (
              <G opacity={0.9}>
                <Circle cx={x + s * 0.3} cy={y - s * 0.35} r={s * 0.26} fill="#f4f7f9" stroke="#6f7f8c" strokeWidth={1} />
                <Circle cx={x + s * 0.55} cy={y - s * 0.6} r={s * 0.32} fill="#f4f7f9" stroke="#6f7f8c" strokeWidth={1} />
                <Circle cx={x + s * 0.3} cy={y - s * 0.85} r={s * 0.24} fill="#f4f7f9" stroke="#6f7f8c" strokeWidth={1} />
              </G>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}
