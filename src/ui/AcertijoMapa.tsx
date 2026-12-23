import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, G, Image as SvgImage, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { IMG, ImgKey } from '../assets';
import { dirAngle, firstPiece, puzzleIn, puzzleSolved, puzzleState, wantDirs } from '../engine/acertijos';
import type { Game } from '../engine/game';

/**
 * Runa dorada hacia donde mira una pieza que se gira (el autor 2026-12-23, en vez de la flecha amarilla):
 * un rombo largo grabado en oro, como los adornos de los muros, en el borde de la pieza y con la punta hacia fuera.
 * k = 1 el rombo de fuera; k < 1 el grabado de dentro.
 */
const rune = (x: number, y: number, a: number, s: number, k = 1) => {
  // Punta larga hacia fuera y cola corta: se lee hacia dónde mira sin dejar de ser un rombo.
  const c = 0.78, tip = 0.34 * k, tail = 0.14 * k, wide = 0.15 * k;
  const along = (d: number) => [x + Math.cos(a) * s * (c + d), y + Math.sin(a) * s * (c + d)];
  const [mx, my] = along(0);
  const side = (sg: number) => [mx + Math.cos(a + Math.PI / 2) * s * wide * sg, my + Math.sin(a + Math.PI / 2) * s * wide * sg];
  return [along(tip), side(1), along(-tail), side(-1)].map(p => p.join(',')).join(' ');
};

const AnimatedG = Animated.createAnimatedComponent(G);

/** Las runas laten despacio mientras el acertijo está por resolver. */
function useLatido(on: boolean) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on) { v.setValue(1); return; }
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.6, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    a.start();
    return () => a.stop();
  }, [on, v]);
  return v;
}

/** Piezas del acertijo de la zona: brillo de que se pueden tocar, flechas, vapor y el orden de las luces. */
export function AcertijoMapa({ g, vis, w, h, s, at }: { g: Game; vis: Set<string>; w: number; h: number; s: number; at: (k: string) => [number, number] }) {
  const p = puzzleIn(g.zone);
  const solved = !!p && puzzleSolved(g, p);
  const seen = !!p && p.pieces.some(k => vis.has(k));
  const latido = useLatido(p?.kind === 'girar' && seen && !solved);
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
  const pulse = latido;
  const demo = p.kind === 'orden' && !solved ? p.order![tick % (p.pieces.length + 2)] : undefined;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="runaOro" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff1b8" /><Stop offset="0.45" stopColor="#e9bf5a" /><Stop offset="1" stopColor="#8a5e1c" />
        </LinearGradient>
      </Defs>
      {p.pieces.map((k, i) => {
        if (!vis.has(k)) return null;
        const [x, y] = at(k);
        const lit = p.kind === 'orden' && (solved || p.order!.slice(0, st[0]).includes(i));
        return (
          <G key={k}>
            {!solved ? <Circle cx={x} cy={y} r={s * 0.8} fill="#f8d56c" fillOpacity={demo === i ? 0.75 : lit ? 0.45 : 0.14} stroke="#f8d56c" strokeOpacity={0.55} strokeWidth={1.5} /> : null}
            {i === hint ? <Circle cx={x} cy={y} r={s * 0.92} fill="none" stroke="#f8d56c" strokeWidth={2.5} /> : null}
            <SvgImage href={IMG[p.img as ImgKey]} x={x - s * 0.7} y={y - s * 0.7} width={s * 1.4} height={s * 1.4} />
            {p.kind === 'girar' && i === hint ? <Polygon points={rune(x, y, dirAngle(want[i]), s)} fill="url(#runaOro)" opacity={0.35} /> : null}
            {p.kind === 'girar' ? <Runa x={x} y={y} a={dirAngle(st[i])} s={s} pulse={pulse} /> : null}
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

/** Runa de una pieza: rombo de oro con su filo oscuro y una veta clara grabada dentro. */
function Runa({ x, y, a, s, pulse }: { x: number; y: number; a: number; s: number; pulse: Animated.Value }) {
  return (
    <AnimatedG opacity={pulse}>
      <Polygon points={rune(x, y, a, s, 1.25)} fill="#f8d56c" opacity={0.25} />
      <Polygon points={rune(x, y, a, s)} fill="url(#runaOro)" stroke="#3a2a10" strokeWidth={1.2} strokeLinejoin="round" />
      <Polygon points={rune(x, y, a, s, 0.45)} fill="none" stroke="#fff3c4" strokeWidth={0.9} opacity={0.8} />
    </AnimatedG>
  );
}
