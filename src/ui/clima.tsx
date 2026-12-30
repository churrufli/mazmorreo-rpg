// Clima en combate (el autor 2026-12-29): lluvia, nevada, viento y niebla sobre el campo de batalla.
// Dos capas: la de fondo va detrás de las cartas (casi todo el efecto) y la de delante deja pasar solo unas pocas
// gotas, copos u hojas, para que las cartas se lean bien. Cada capa es una lámina fija (Svg) que se desliza en bucle
// (bucle.tsx: hilo nativo en Android, CSS en la web): no hay cálculos por fotograma en JavaScript.
// Efectos completos: todo en movimiento. Reducidos: solo el tono y la lámina quieta del fondo. Mínimos: nada.
import React, { memo, useMemo, useState } from 'react';
import { Image, ImageSourcePropType, LayoutChangeEvent, View } from 'react-native';
import { IMG } from '../assets';
import Svg, { Defs, Ellipse, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Weather } from '../engine/combat';
import { Desliza, Onda, Pulso } from './bucle';
import { useFxMode } from './movimiento';
import { useAmbientActive } from './ambiente';

const FILL = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0 };

/** Reparto fijo: la misma lámina cada vez. */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r: () => number, [a, b]: [number, number]) => a + r() * (b - a);

interface Caida { seed: number; n: number; tile: number; ms: number; len?: [number, number]; w?: number; r?: [number, number]; a: [number, number] }

/**
 * Lluvia o nieve que cae: una lámina de `tile` de alto que se repite y baja una vez su alto en `ms`.
 * El conjunto va girado `deg` grados para que caiga sesgado, como empujado por el viento.
 */
function Caen({ W, H, deg, on, c, snow, id }: { W: number; H: number; deg: number; on: boolean; c: Caida; snow?: boolean; id: string }) {
  const D = Math.ceil(Math.hypot(W, H)) + 40;
  const reps = Math.ceil(D / c.tile) + 1;
  const items = useMemo(() => {
    const r = rng(c.seed);
    return Array.from({ length: c.n }, () => ({ x: r() * D, y: r() * c.tile, l: c.len ? between(r, c.len) : 0, s: c.r ? between(r, c.r) : 0, o: between(r, c.a) }));
  }, [c, D]);
  const h = reps * c.tile;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (W - D) / 2, top: (H - D) / 2, width: D, height: D, transform: [{ rotate: `${deg}deg` }] }}>
      <Desliza on={on} ms={c.ms} dy={c.tile} style={{ position: 'absolute', left: 0, top: -c.tile, width: D, height: h }}>
        <Svg width={D} height={h}>
          {snow ? (
            <Defs>
              <RadialGradient id={id} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#ffffff" stopOpacity={1} />
                <Stop offset="0.35" stopColor="#f8fbff" stopOpacity={0.85} />
                <Stop offset="1" stopColor="#eef5ff" stopOpacity={0} />
              </RadialGradient>
            </Defs>
          ) : null}
          {Array.from({ length: reps }, (_, k) => items.map((p, i) => snow
            ? <Ellipse key={`${k}-${i}`} cx={p.x} cy={p.y + k * c.tile} rx={p.s} ry={p.s} fill={`url(#${id})`} opacity={p.o} />
            : <Line key={`${k}-${i}`} x1={p.x} y1={p.y + k * c.tile} x2={p.x} y2={p.y + k * c.tile + p.l} stroke="#dce8f8" strokeOpacity={p.o} strokeWidth={c.w} strokeLinecap="round" />))}
        </Svg>
      </Desliza>
    </View>
  );
}

/**
 * Lluvia con láminas pintadas (2026-12-30): cada gota con su estela que se apaga hacia arriba, como en la muestra en
 * vídeo. La lámina se repite en mosaico (`tile` × `tile` en pantalla) y baja su alto en `ms`, girada `deg` grados.
 */
function Lamina({ W, H, deg, on, src, tile, tileH = tile, ms, opacity = 1 }: { W: number; H: number; deg: number; on: boolean; src: ImageSourcePropType; tile: number; tileH?: number; ms: number; opacity?: number }) {
  const D = Math.ceil(Math.hypot(W, H)) + 40;
  const cols = Math.ceil(D / tile), rows = Math.ceil(D / tileH) + 1;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (W - D) / 2, top: (H - D) / 2, width: D, height: D, opacity, transform: [{ rotate: `${deg}deg` }] }}>
      <Desliza on={on} ms={ms} dy={tileH} style={{ position: 'absolute', left: 0, top: -tileH, width: cols * tile, height: rows * tileH }}>
        {Array.from({ length: rows * cols }, (_, i) => (
          <Image key={i} source={src} fadeDuration={0} style={{ position: 'absolute', left: (i % cols) * tile, top: Math.floor(i / cols) * tileH, width: tile, height: tileH }} />
        ))}
      </Desliza>
    </View>
  );
}

/** Cortinas de lluvia: bandas claras que cruzan con las rachas. */
function Cortinas({ W, H, on }: { W: number; H: number; on: boolean }) {
  const T = 400;
  const n = Math.ceil(W / T) + 1;
  return (
    <Desliza on={on} ms={3200} dx={T} style={{ position: 'absolute', left: -T, top: 0, width: (n + 1) * T, height: H }}>
      {Array.from({ length: n + 1 }, (_, i) => <Image key={i} source={IMG.lluvia_cortina} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: i * T, top: 0, width: T, height: H }} />)}
    </Desliza>
  );
}

/** Corrientes de aire, polvo y hojas que cruzan de izquierda a derecha. */
function Cruzan({ W, H, on, seed, n, ms, kind }: { W: number; H: number; on: boolean; seed: number; n: number; ms: number; kind: 'streak' | 'dust' | 'leaf' }) {
  const items = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, () => ({ x: r() * W, y: r() * H, l: 80 + r() * 150, amp: 3 + r() * 9, o: kind === 'streak' ? 0.16 + r() * 0.26 : kind === 'dust' ? 0.3 + r() * 0.45 : 0.8, s: 0.6 + r(), rot: r() * 180 }));
  }, [W, H, seed, n, kind]);
  return (
    <Desliza on={on} ms={ms} dx={W} style={{ position: 'absolute', left: -W, top: 0, width: 2 * W, height: H }}>
      <Svg width={2 * W} height={H}>
        {[0, W].map(off => items.map((p, i) => {
          const x = p.x + off;
          if (kind === 'streak') return <Path key={`${off}-${i}`} d={`M${x - p.l} ${p.y} Q${x - p.l / 2} ${p.y - p.amp} ${x} ${p.y}`} stroke="#f0f4f8" strokeOpacity={p.o} strokeWidth={0.7 + p.s * 0.6} fill="none" strokeLinecap="round" />;
          if (kind === 'dust') return <Ellipse key={`${off}-${i}`} cx={x} cy={p.y} rx={1 + p.s * 1.6} ry={0.6 + p.s * 0.3} fill="#eef0f2" opacity={p.o} />;
          return <Ellipse key={`${off}-${i}`} cx={x} cy={p.y} rx={4 + p.s * 2} ry={1.8} fill="#7a6a3c" opacity={p.o} transform={`rotate(${p.rot} ${x} ${p.y})`} />;
        }))}
      </Svg>
    </Desliza>
  );
}

/** Bancos de niebla: manchas suaves que derivan despacio hacia la izquierda. */
function Bancos({ W, H, on, seed, n, ms, a, id, low }: { W: number; H: number; on: boolean; seed: number; n: number; ms: number; a: number; id: string; low?: boolean }) {
  const T = Math.round(W * 1.6);
  const items = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, () => {
      const rx = 50 + r() * 110;
      return { x: r() * T, y: low ? H * (0.45 + r() * 0.55) : r() * H, rx, ry: rx * (0.45 + r() * 0.25), o: a * (0.6 + r() * 0.4) };
    });
  }, [H, seed, n, a, T, low]);
  return (
    <Desliza on={on} ms={ms} dx={-T} style={{ position: 'absolute', left: 0, top: 0, width: 2 * T, height: H }}>
      <Svg width={2 * T} height={H}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#cfdac8" stopOpacity={1} />
            <Stop offset="0.5" stopColor="#cfdac8" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#cfdac8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {[-T, 0, T, 2 * T].map(off => items.map((p, i) => <Ellipse key={`${off}-${i}`} cx={p.x + off} cy={p.y} rx={p.rx} ry={p.ry} fill={`url(#${id})`} opacity={p.o} />))}
      </Svg>
    </Desliza>
  );
}

/** Salpicaduras de la lluvia en el suelo: un anillo que se abre y unas gotitas que saltan. */
function Salpicaduras({ W, H, on }: { W: number; H: number; on: boolean }) {
  const items = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: 14 }, () => ({ x: r() * W, y: H * (0.12 + r() * 0.85), wait: 500 + Math.round(r() * 1900) }));
  }, [W, H]);
  return <>{items.map((p, i) => (
    <Onda key={i} on={on} d={420} wait={p.wait} style={{ position: 'absolute', left: p.x - 12, top: p.y - 10, width: 24, height: 14 }}>
      <Svg width={24} height={14}>
        <Ellipse cx={12} cy={10} rx={10} ry={3.2} stroke="#e2ecfa" strokeWidth={0.9} fill="none" />
        <Ellipse cx={6} cy={4} rx={0.9} ry={0.9} fill="#e8f0fc" />
        <Ellipse cx={12} cy={1.6} rx={0.9} ry={0.9} fill="#e8f0fc" />
        <Ellipse cx={18} cy={4} rx={0.9} ry={0.9} fill="#e8f0fc" />
      </Svg>
    </Onda>
  ))}</>;
}

/** Degradado a lo ancho de la parte de abajo (bruma a ras de suelo) o de los bordes (escarcha). */
function Velo({ W, H, color, a, id, edge }: { W: number; H: number; color: string; a: number; id: string; edge?: boolean }) {
  return (
    <Svg width={W} height={H} style={FILL}>
      <Defs>
        {edge ? (
          <RadialGradient id={id} cx="50%" cy="50%" r="75%">
            <Stop offset="0.55" stopColor={color} stopOpacity={0} />
            <Stop offset="1" stopColor={color} stopOpacity={a} />
          </RadialGradient>
        ) : (
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.45" stopColor={color} stopOpacity={0} />
            <Stop offset="1" stopColor={color} stopOpacity={a} />
          </LinearGradient>
        )}
      </Defs>
      <Rect x={0} y={0} width={W} height={H} fill={`url(#${id})`} />
    </Svg>
  );
}

const TONO: Record<Weather, string> = { rain: 'rgba(16,26,42,0.32)', snow: 'rgba(170,190,220,0.10)', wind: 'rgba(205,210,210,0.04)', fog: 'rgba(60,75,65,0.12)' };

/** `layer`: «back» va detrás de las cartas y «front» por delante. */
export const Clima = memo(function Clima({ weather, layer }: { weather?: Weather; layer: 'back' | 'front' }) {
  const mode = useFxMode();
  const active = useAmbientActive(true);
  const [box, setBox] = useState<{ W: number; H: number }>();
  if (!weather || mode === 'off') return null;
  if (layer === 'front' && mode !== 'full') return null;
  const on = mode === 'full' && active;
  const onLayout = (e: LayoutChangeEvent) => { const { width, height } = e.nativeEvent.layout; if (!box || Math.abs(box.W - width) > 1 || Math.abs(box.H - height) > 1) setBox({ W: Math.round(width), H: Math.round(height) }); };
  const W = box?.W ?? 0, H = box?.H ?? 0;
  const ready = W > 0 && H > 0;
  const body = !ready ? null : layer === 'back' ? (
    <>
      <View style={[FILL, { backgroundColor: TONO[weather] }]} />
      {weather === 'rain' ? <>
        <Cortinas W={W} H={H} on={on} />
        <Lamina W={W} H={H} deg={-12} on={on} src={IMG.lluvia_lejos} tile={300} ms={380} />
        <Lamina W={W} H={H} deg={-12} on={on} src={IMG.lluvia_media} tile={300} ms={270} />
        <Salpicaduras W={W} H={H} on={on} />
        <Velo W={W} H={H} color="#aab9cd" a={0.18} id="llv" />
        {on ? <Pulso k="relampago" on={on} style={[FILL, { backgroundColor: '#e1ebff' }]} /> : null}
      </> : null}
      {weather === 'snow' ? <>
        <Caen W={W} H={H} deg={-8} on={on} snow id="nvf" c={{ seed: 7, n: 150, tile: 300, ms: 9000, r: [1, 1.8], a: [0.55, 0.8] }} />
        <Caen W={W} H={H} deg={-10} on={on} snow id="nvm" c={{ seed: 9, n: 50, tile: 300, ms: 5600, r: [2, 3.2], a: [0.8, 1] }} />
      </> : null}
      {weather === 'wind' ? <>
        <Cruzan W={W} H={H} on={on} seed={11} n={12} ms={Math.round(W / 0.65)} kind="streak" />
        <Cruzan W={W} H={H} on={on} seed={13} n={40} ms={Math.round(W / 0.9)} kind="dust" />
      </> : null}
      {weather === 'fog' ? <>
        <Bancos W={W} H={H} on={on} seed={19} n={20} ms={70000} a={0.5} id="nbf" />
        <Bancos W={W} H={H} on={on} seed={23} n={14} ms={42000} a={0.42} id="nbm" />
        <Velo W={W} H={H} color="#c8d6c4" a={0.3} id="nbv" />
      </> : null}
    </>
  ) : (
    <>
      {weather === 'rain' ? <Lamina W={W} H={H} deg={-12} on={on} src={IMG.lluvia_cerca} tile={300} tileH={420} ms={250} /> : null}
      {weather === 'snow' ? <>
        <Caen W={W} H={H} deg={-12} on={on} snow id="nvc" c={{ seed: 31, n: 7, tile: 420, ms: 5000, r: [3.5, 5], a: [0.85, 1] }} />
        <Velo W={W} H={H} color="#ebf4ff" a={0.26} id="nve" edge />
      </> : null}
      {weather === 'wind' ? <>
        <Cruzan W={W} H={H} on={on} seed={37} n={3} ms={Math.round(W / 0.6)} kind="streak" />
        <Cruzan W={W} H={H} on={on} seed={41} n={4} ms={Math.round(W / 0.8)} kind="leaf" />
      </> : null}
      {weather === 'fog' ? <Bancos W={W} H={H} on={on} seed={43} n={8} ms={30000} a={0.18} id="nbc" low /> : null}
    </>
  );
  return <View pointerEvents="none" onLayout={onLayout} style={[FILL, { overflow: 'hidden' }]}>{body}</View>;
});
