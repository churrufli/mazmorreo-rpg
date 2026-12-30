// Clima en combate (el autor 2026-12-29): lluvia, nevada, viento y niebla sobre el campo de batalla.
// Dos capas: la de fondo va detrás de las cartas (casi todo el efecto) y la de delante deja pasar solo unas pocas
// gotas, copos u hojas, para que las cartas se lean bien. Cada capa es un shader en la GPU (climaShader.ts):
// Skia en Android (capaShader.tsx) y WebGL en la web (capaShader.web.tsx).
// Efectos completos: todo en movimiento. Reducidos: solo el tono y un fotograma quieto del fondo. Mínimos: nada.
import React, { memo, useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import type { Weather } from '../engine/combat';
import { Pulso } from './bucle';
import { CapaShader } from './capaShader';
import { KIND } from './climaShader';
import { useFxMode } from './movimiento';
import { useAmbientActive } from './ambiente';

const FILL = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0 };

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
  return (
    <View pointerEvents="none" onLayout={onLayout} style={[FILL, { overflow: 'hidden' }]}>
      {layer === 'back' ? <View style={[FILL, { backgroundColor: TONO[weather] }]} /> : null}
      {ready ? <CapaShader W={W} H={H} kind={KIND[weather]} front={layer === 'front'} on={on} /> : null}
      {layer === 'back' && weather === 'rain' && on ? <Pulso k="relampago" on={on} style={[FILL, { backgroundColor: '#e1ebff' }]} /> : null}
    </View>
  );
});
