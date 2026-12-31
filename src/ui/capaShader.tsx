// Capa del clima en Android: el shader de climaShader.ts dibujado con Skia en la GPU.
// La web usa capaShader.web.tsx (WebGL) con el mismo shader.
import React, { useEffect, useState } from 'react';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import type { SkRuntimeEffect } from '@shopify/react-native-skia';
import { SKSL } from './climaShader';

let effect: SkRuntimeEffect | null | undefined;
const getEffect = () => (effect === undefined ? (effect = Skia.RuntimeEffect.Make(SKSL)) : effect);

/** Ritmo del clima: más lento que el tiempo real para que no maree. */
export const LENTO = 0.7;

/** Segundos desde que se montó la capa, a unos 30 fotogramas por segundo mientras `on`; quieta si no. */
export function useTiempo(on: boolean) {
  const [t, setT] = useState(10);
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let last = 0;
    const t0 = Date.now() - 10000;
    const tick = () => {
      const now = Date.now();
      if (now - last >= 33) { last = now; setT(((now - t0) / 1000) * LENTO % 900); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return t;
}

export function CapaShader({ W, H, kind, front, on }: { W: number; H: number; kind: number; front: boolean; on: boolean }) {
  const t = useTiempo(on);
  const fx = getEffect();
  if (!fx) return null;
  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <Fill>
        <Shader source={fx} uniforms={{ res: [W, H], t, kind, front: front ? 1 : 0 }} />
      </Fill>
    </Canvas>
  );
}
